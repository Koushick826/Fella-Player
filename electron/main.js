const { app, BrowserWindow, Tray, nativeImage, ipcMain, dialog } = require('electron');
const path = require('path');
const { openDatabase, closeDatabase, getDatabase } = require('./lib/db');
const isDev = process.env.NODE_ENV === 'development';

let mainWindow = null;
let tray = null;
let audioWindow = null;
let latestAnalyserData = null;
const pendingDeviceRequests = new Map();
let deviceRequestCounter = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Fella Player',
    frame: false, // custom chrome (glass UI controls)
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '..', 'assets', 'icon.ico')
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.on('close', (event) => {
    // Default: hide to tray instead of quitting, keep playback alive
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      return;
    }
    destroyTray();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const icon = nativeImage.createFromPath(
    path.join(__dirname, '..', 'assets', 'icon.ico')
  );
  tray = new Tray(icon);
  tray.setToolTip('Fella Player');
  tray.on('click', () => {
    if (mainWindow) mainWindow.show();
  });
}

function destroyTray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}

function createAudioWindow() {
  audioWindow = new BrowserWindow({
    show: false, // hidden: owns audio lifecycle independently of the main window
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'audio', 'audioPreload.js')
    }
  });
  audioWindow.loadFile(path.join(__dirname, 'audio', 'audio.html'));

  // Forward <audio> element events from the audio window to the main window
  // (renderer) so the UI can reflect playback state.
  audioWindow.webContents.on('ipc-message', (event, channel, ...args) => {
    if (channel === 'audio:event') {
      const [eventName, payload] = args;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('playback:event', eventName, payload);
      }
      return;
    }
    if (channel === 'analyser:data') {
      const [payload] = args;
      latestAnalyserData = payload;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('analyser:data', payload);
      }
      return;
    }
    if (channel === 'devices:list') {
      const [devices] = args;
      // Resolve the first pending device:get request
      for (const [, { resolve }] of pendingDeviceRequests) {
        resolve(devices);
        pendingDeviceRequests.clear();
        break;
      }
      return;
    }
  });
}

app.whenReady().then(() => {
  openDatabase();
  createWindow();
  createTray();
  createAudioWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  // Keep running in tray; quit only via tray/menu or explicit quit
  if (process.platform !== 'darwin') return;
});

app.on('before-quit', () => {
  app.isQuitting = true;
  closeDatabase();
  destroyTray();
});

// Minimal preflight IPC allow-list (expanded in later phases)
ipcMain.handle('app:get-version', () => app.getVersion());
ipcMain.handle('app:quit', () => {
  app.isQuitting = true;
  app.quit();
});

// ---- Library IPC (allow-listed channels) ----
ipcMain.handle('library:get-tracks', () => {
  const database = getDatabase();
  return database
    .prepare(
      `SELECT t.*, tf.canonical_path, tf.codec, tf.duration_ms, tf.scan_state
       FROM track t JOIN track_file tf ON t.file_id = tf.file_id
       ORDER BY t.updated_at DESC`
    )
    .all();
});

ipcMain.handle('library:import-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'multiSelections']
  });
  if (result.canceled || !result.filePaths.length) return { imported: 0 };
  const database = getDatabase();
  const insertFile = database.prepare(
    `INSERT OR IGNORE INTO track_file(file_id, canonical_path, scan_state, scanned_at)
     VALUES (?, ?, 'scanned', ?)`
  );
  const now = Date.now();
  let imported = 0;
  for (const folder of result.filePaths) {
    // Shallow scan: register audio files directly in the folder
    const files = listAudioFiles(folder);
    for (const file of files) {
      const fileId = require('crypto').createHash('sha1').update(file).digest('hex');
      try {
        insertFile.run(fileId, file, now);
        imported += 1;
      } catch (e) {
        // duplicate path -> ignore
      }
    }
  }
  return { imported, folders: result.filePaths };
});

ipcMain.handle('library:get-setting', (_, key) => {
  const row = getDatabase()
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(key);
  return row ? row.value : undefined;
});

ipcMain.handle('library:set-setting', (_, key, value) => {
  const now = Date.now();
  getDatabase()
    .prepare(
      `INSERT INTO app_settings(key, value, updated_at) VALUES(?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`
    )
    .run(key, value, now);
  return { ok: true };
});

// ---- Playback IPC (commands forwarded to the hidden audio window) ----
function sendAudioCmd(cmd, payload) {
  if (!audioWindow || audioWindow.isDestroyed() || !audioWindow.webContents) return false;
  audioWindow.webContents.send('audio:cmd', cmd, payload);
  return true;
}

ipcMain.handle('playback:play-track', (_, { src }) => {
  sendAudioCmd('set-source', { src });
  sendAudioCmd('play');
  return { ok: true };
});

ipcMain.handle('playback:pause', () => {
  sendAudioCmd('pause');
  return { ok: true };
});

ipcMain.handle('playback:play', () => {
  sendAudioCmd('play');
  return { ok: true };
});

ipcMain.handle('playback:stop', () => {
  sendAudioCmd('stop');
  return { ok: true };
});

ipcMain.handle('playback:seek', (_, t) => {
  sendAudioCmd('set-current-time', { t });
  return { ok: true };
});

ipcMain.handle('playback:set-volume', (_, v) => {
  sendAudioCmd('set-volume', { v });
  return { ok: true };
});

ipcMain.handle('playback:toggle-mute', () => {
  sendAudioCmd('toggle-mute');
  return { ok: true };
});

// ---- Queue IPC ----
ipcMain.handle('queue:get', () => {
  const database = getDatabase();
  return database
    .prepare(
      `SELECT qi.*, t.title, t.artist, t.album, tf.canonical_path
       FROM queue_item qi
       JOIN track t ON qi.track_id = t.track_id
       JOIN track_file tf ON t.file_id = tf.file_id
       ORDER BY qi.position ASC`
    )
    .all();
});

ipcMain.handle('queue:add', (_, { trackId }) => {
  const database = getDatabase();
  const maxPos = database.prepare('SELECT COALESCE(MAX(position), 0) AS m FROM queue_item').get().m;
  const now = Date.now();
  const insert = database.prepare(
    `INSERT INTO queue_item(track_id, position, origin, state, added_at)
     VALUES (?, ?, 'library', 'pending', ?)`
  );
  insert.run(trackId, maxPos + 1, now);
  return { ok: true, position: maxPos + 1 };
});

ipcMain.handle('queue:remove', (_, { queueId }) => {
  const database = getDatabase();
  database.prepare('DELETE FROM queue_item WHERE queue_id = ?').run(queueId);
  // Recompact positions
  const items = database.prepare('SELECT queue_id FROM queue_item ORDER BY position ASC').all();
  items.forEach((it, i) => {
    database.prepare('UPDATE queue_item SET position = ? WHERE queue_id = ?').run(i + 1, it.queue_id);
  });
  return { ok: true };
});

ipcMain.handle('queue:clear', () => {
  const database = getDatabase();
  database.prepare('DELETE FROM queue_item').run();
  return { ok: true };
});

ipcMain.handle('queue:next', () => {
  const database = getDatabase();
  const current = database.prepare("SELECT * FROM queue_item WHERE state = 'playing' LIMIT 1").get();
  if (!current) return { ok: false };
  database.prepare("UPDATE queue_item SET state = 'played' WHERE queue_id = ?").run(current.queue_id);
  const next = database.prepare("SELECT * FROM queue_item WHERE state = 'pending' ORDER BY position ASC LIMIT 1").get();
  if (next) {
    database.prepare("UPDATE queue_item SET state = 'playing' WHERE queue_id = ?").run(next.queue_id);
    const track = database.prepare('SELECT t.*, tf.canonical_path FROM track t JOIN track_file tf ON t.file_id = tf.file_id WHERE t.track_id = ?').get(next.track_id);
    // Record playback history
    const now = Date.now();
    database.prepare(
      `INSERT INTO playback_history(track_id, file_id, play_start, completed) VALUES (?, ?, ?, 0)`
    ).run(next.track_id, track.file_id, now);
    return { ok: true, track };
  }
  return { ok: false };
});

// ---- Playlist IPC ----
ipcMain.handle('playlist:get-all', () => {
  const database = getDatabase();
  return database.prepare('SELECT * FROM playlist ORDER BY updated_at DESC').all();
});

ipcMain.handle('playlist:get-items', (_, { playlistId }) => {
  const database = getDatabase();
  return database.prepare(
    `SELECT pi.*, t.title, t.artist, t.album, tf.canonical_path
     FROM playlist_item pi
     JOIN track t ON pi.track_id = t.track_id
     JOIN track_file tf ON t.file_id = tf.file_id
     WHERE pi.playlist_id = ?
     ORDER BY pi.position ASC`
  ).all(playlistId);
});

ipcMain.handle('playlist:create', (_, { name }) => {
  const database = getDatabase();
  const playlistId = require('crypto').createHash('sha1').update(name + Date.now()).digest('hex');
  const now = Date.now();
  database.prepare('INSERT INTO playlist(playlist_id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(playlistId, name, now, now);
  return { ok: true, playlistId };
});

ipcMain.handle('playlist:add-track', (_, { playlistId, trackId }) => {
  const database = getDatabase();
  const maxPos = database.prepare("SELECT COALESCE(MAX(position), 0) AS m FROM playlist_item WHERE playlist_id = ?").get(playlistId).m;
  const now = Date.now();
  database.prepare('INSERT INTO playlist_item(playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)').run(playlistId, trackId, maxPos + 1, now);
  database.prepare('UPDATE playlist SET updated_at = ? WHERE playlist_id = ?').run(now, playlistId);
  return { ok: true };
});

ipcMain.handle('playlist:remove-track', (_, { playlistId, trackId }) => {
  const database = getDatabase();
  database.prepare('DELETE FROM playlist_item WHERE playlist_id = ? AND track_id = ?').run(playlistId, trackId);
  const items = database.prepare('SELECT track_id FROM playlist_item WHERE playlist_id = ? ORDER BY position ASC').all(playlistId);
  items.forEach((it, i) => {
    database.prepare('UPDATE playlist_item SET position = ? WHERE playlist_id = ? AND track_id = ?').run(i + 1, playlistId, it.track_id);
  });
  return { ok: true };
});

ipcMain.handle('playlist:delete', (_, { playlistId }) => {
  const database = getDatabase();
  database.prepare('DELETE FROM playlist WHERE playlist_id = ?').run(playlistId);
  return { ok: true };
});

// ---- Favourite IPC ----
ipcMain.handle('favourite:toggle', (_, { trackId }) => {
  const database = getDatabase();
  const existing = database.prepare('SELECT track_id FROM favourite WHERE track_id = ?').get(trackId);
  if (existing) {
    database.prepare('DELETE FROM favourite WHERE track_id = ?').run(trackId);
    database.prepare('UPDATE track SET is_favourite = 0 WHERE track_id = ?').run(trackId);
    return { ok: true, favourited: false };
  }
  const now = Date.now();
  database.prepare('INSERT INTO favourite(track_id, created_at) VALUES (?, ?)').run(trackId, now);
  database.prepare('UPDATE track SET is_favourite = 1 WHERE track_id = ?').run(trackId);
  return { ok: true, favourited: true };
});

ipcMain.handle('favourite:get-all', () => {
  const database = getDatabase();
  return database.prepare(
    `SELECT f.*, t.title, t.artist, t.album, tf.canonical_path
     FROM favourite f
     JOIN track t ON f.track_id = t.track_id
     JOIN track_file tf ON t.file_id = tf.file_id
     ORDER BY f.created_at DESC`
  ).all();
});

// ---- History IPC ----
ipcMain.handle('history:get', (_, { limit = 50 }) => {
  const database = getDatabase();
  return database.prepare(
    `SELECT h.*, t.title, t.artist, t.album, tf.canonical_path
     FROM playback_history h
     JOIN track t ON h.track_id = t.track_id
     JOIN track_file tf ON t.file_id = tf.file_id
     ORDER BY h.play_start DESC
     LIMIT ?`
  ).all(limit);
});

// ---- Lyrics IPC ----
ipcMain.handle('lyrics:get', (_, { trackId }) => {
  const database = getDatabase();
  return database.prepare('SELECT * FROM lyrics WHERE track_id = ? ORDER BY last_checked DESC LIMIT 1').get(trackId);
});

// ---- Artwork IPC ----
ipcMain.handle('artwork:get', (_, { trackId }) => {
  const database = getDatabase();
  return database.prepare('SELECT * FROM artwork WHERE track_id = ? ORDER BY created_at DESC LIMIT 1').get(trackId);
});

ipcMain.handle('artwork:set', (_, { trackId, localPath, source }) => {
  const database = getDatabase();
  const artworkId = require('crypto').createHash('sha1').update(trackId + Date.now()).digest('hex');
  const now = Date.now();
  database.prepare(
    `INSERT OR REPLACE INTO artwork(artwork_id, track_id, source, local_path, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(artworkId, trackId, source, localPath, now);
  return { ok: true, artworkId };
});

ipcMain.handle('artwork:extract', (_, { trackId, filePath }) => {
  const fs = require('fs');
  const database = getDatabase();
  const crypto = require('crypto');
  const artworkId = crypto.createHash('sha1').update(trackId + 'extract').digest('hex');
  const now = Date.now();
  // Placeholder: real embedded-art extraction requires a native metadata library
  // (e.g., music-metadata or ffprobe). Until rights/dependencies are confirmed,
  // record the intent as pending and leave extraction to a future dependency.
  try {
    database.prepare(
      `INSERT OR REPLACE INTO artwork(artwork_id, track_id, source, local_path, extraction_status, created_at)
       VALUES (?, ?, 'embedded', ?, 'pending', ?)`
    ).run(artworkId, trackId, filePath, now);
    return { ok: true, artworkId, status: 'pending', note: 'embedded extraction pending native metadata dependency' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// ---- Track metadata update IPC ----
ipcMain.handle('track:update', (_, { trackId, updates }) => {
  const database = getDatabase();
  const allowed = ['title', 'artist', 'album', 'genre', 'user_title', 'user_artist', 'user_album', 'user_genre', 'rating', 'year', 'track_number'];
  const now = Date.now();
  const sets = [];
  const values = [];
  for (const [key, val] of Object.entries(updates || {})) {
    if (!allowed.includes(key)) continue;
    sets.push(`${key} = ?`);
    values.push(val);
  }
  if (sets.length === 0) return { ok: false, error: 'No valid fields to update' };
  values.push(now, trackId);
  database.prepare(
    `UPDATE track SET ${sets.join(', ')}, updated_at = ? WHERE track_id = ?`
  ).run(...values);
  return { ok: true };
});

// ---- Lyrics offset IPC ----
ipcMain.handle('lyrics:set-offset', (_, { trackId, offsetMs }) => {
  const database = getDatabase();
  const now = Date.now();
  const existing = database.prepare('SELECT lyrics_id FROM lyrics WHERE track_id = ?').get(trackId);
  if (existing) {
    database.prepare('UPDATE lyrics SET offset_ms = ?, last_checked = ? WHERE track_id = ?').run(offsetMs, now, trackId);
  } else {
    const lyricsId = require('crypto').createHash('sha1').update(trackId + 'offset').digest('hex');
    database.prepare(
      `INSERT INTO lyrics(lyrics_id, track_id, source, format, offset_ms, last_checked)
       VALUES (?, ?, 'local-lrc', 'plain', ?, ?)`
    ).run(lyricsId, trackId, offsetMs, now);
  }
  return { ok: true };
});

// ---- Queue reorder IPC ----
ipcMain.handle('queue:reorder', (_, { items }) => {
  const database = getDatabase();
  const tx = database.transaction(() => {
    items.forEach(({ queueId, position }) => {
      database.prepare('UPDATE queue_item SET position = ? WHERE queue_id = ?').run(position, queueId);
    });
  });
  tx();
  return { ok: true };
});

// ---- Playlist reorder IPC ----
ipcMain.handle('playlist:reorder', (_, { playlistId, items }) => {
  const database = getDatabase();
  const tx = database.transaction(() => {
    items.forEach(({ trackId, position }) => {
      database.prepare('UPDATE playlist_item SET position = ? WHERE playlist_id = ? AND track_id = ?').run(position, playlistId, trackId);
    });
  });
  tx();
  return { ok: true };
});

// ---- Playback previous IPC ----
ipcMain.handle('playback:previous', () => {
  const database = getDatabase();
  const current = database.prepare("SELECT * FROM queue_item WHERE state = 'playing' LIMIT 1").get();
  if (!current) return { ok: false };
  database.prepare("UPDATE queue_item SET state = 'played' WHERE queue_id = ?").run(current.queue_id);
  const prev = database.prepare("SELECT * FROM queue_item WHERE state IN ('pending','played') ORDER BY position DESC LIMIT 1 OFFSET 1").get();
  if (prev) {
    database.prepare("UPDATE queue_item SET state = 'playing' WHERE queue_id = ?").run(prev.queue_id);
    const track = database.prepare('SELECT t.*, tf.canonical_path FROM track t JOIN track_file tf ON t.file_id = tf.file_id WHERE t.track_id = ?').get(prev.track_id);
    const now = Date.now();
    database.prepare(
      `INSERT INTO playback_history(track_id, file_id, play_start, completed) VALUES (?, ?, ?, 0)`
    ).run(prev.track_id, track.file_id, now);
    return { ok: true, track };
  }
  return { ok: false };
});

// ---- Playback toggle IPC ----
ipcMain.handle('playback:toggle', () => {
  const database = getDatabase();
  const current = database.prepare("SELECT * FROM queue_item WHERE state = 'playing' LIMIT 1").get();
  if (current) {
    sendAudioCmd('pause');
    database.prepare("UPDATE queue_item SET state = 'paused' WHERE queue_id = ?").run(current.queue_id);
    return { ok: true, state: 'paused' };
  }
  const next = database.prepare("SELECT * FROM queue_item WHERE state = 'pending' ORDER BY position ASC LIMIT 1").get();
  if (next) {
    sendAudioCmd('play');
    database.prepare("UPDATE queue_item SET state = 'playing' WHERE queue_id = ?").run(next.queue_id);
    return { ok: true, state: 'playing' };
  }
  return { ok: false };
});

// ---- Logs IPC ----
const logger = require('./lib/logger');

ipcMain.handle('logs:get', (_, { limit = 50 }) => {
  return logger.getLogs(limit);
});

ipcMain.handle('logs:clear', () => {
  logger.clearLogs();
  return { ok: true };
});

// ---- Analyser IPC (visualizer frequency data) ----
ipcMain.handle('analyser:get', () => {
  return latestAnalyserData || { frequency: [], timeDomain: [], timestamp: 0 };
});

// ---- Audio device + EQ IPC (Phase 3: Fella Connect / Audio Studio) ----
function sendAudioCmd(cmd, payload) {
  if (!audioWindow || audioWindow.isDestroyed() || !audioWindow.webContents) return false;
  audioWindow.webContents.send('audio:cmd', cmd, payload);
  return true;
}

ipcMain.handle('audio:get-devices', async () => {
  const id = ++deviceRequestCounter;
  sendAudioCmd('device:get', null);
  return new Promise((resolve) => {
    pendingDeviceRequests.set(id, { resolve });
    setTimeout(() => {
      if (pendingDeviceRequests.has(id)) {
        resolve({ error: 'device enumeration timeout' });
        pendingDeviceRequests.delete(id);
      }
    }, 5000);
  });
});

ipcMain.handle('audio:set-output-device', (_, { deviceId }) => {
  sendAudioCmd('device:set-output', { deviceId });
  return { ok: true };
});

ipcMain.handle('audio:eq-set-band', (_, { band, gain }) => {
  sendAudioCmd('eq:set-band', { band, gain });
  return { ok: true };
});

ipcMain.handle('audio:eq-set-preset', (_, { preset }) => {
  sendAudioCmd('eq:set-preset', { preset });
  return { ok: true };
});

function listAudioFiles(dir) {
  const fs = require('fs');
  const audioExt = new Set(['.mp3', '.flac', '.wav', '.ogg', '.opus', '.m4a', '.aac']);
  let results = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) continue;
    if (audioExt.has(path.extname(entry.name).toLowerCase())) results.push(full);
  }
  return results;
}
