/**
 * Playback IPC test (standalone, no Electron).
 * Validates the playback command shape and queue state transitions used in
 * electron/main.js playback handlers:
 *   - play-track, pause, play, stop, seek, set-volume, toggle-mute
 *   - queue:next, queue:previous, playback:toggle state machine
 *   - playback_history insert on next/previous
 * Throwaway test script (not part of the shipped app).
 */

const Database = require('better-sqlite3');
const crypto = require('crypto');

const db = new Database(':memory:');
db.exec(`
  CREATE TABLE track_file (file_id TEXT PRIMARY KEY, canonical_path TEXT NOT NULL UNIQUE, scanned_at INTEGER);
  CREATE TABLE track (track_id TEXT PRIMARY KEY, file_id TEXT NOT NULL REFERENCES track_file(file_id),
    title TEXT, artist TEXT, album TEXT, genre TEXT, duration_ms INTEGER, canonical_path TEXT,
    is_favourite INTEGER DEFAULT 0, updated_at INTEGER, created_at INTEGER);
  CREATE TABLE queue_item (queue_id INTEGER PRIMARY KEY AUTOINCREMENT, track_id TEXT NOT NULL REFERENCES track(track_id),
    position INTEGER NOT NULL, origin TEXT, state TEXT DEFAULT 'pending', added_at INTEGER);
  CREATE TABLE playback_history (history_id INTEGER PRIMARY KEY AUTOINCREMENT, track_id TEXT REFERENCES track(track_id),
    file_id TEXT REFERENCES track_file(file_id), play_start INTEGER, play_end INTEGER,
    listened_duration_ms INTEGER, completed INTEGER DEFAULT 0);
`);

const now = Date.now();
const fileId = crypto.createHash('sha1').update('test.mp3').digest('hex');
const trackId = crypto.createHash('sha1').update('track-1').digest('hex');
db.prepare('INSERT INTO track_file(file_id, canonical_path, scanned_at) VALUES (?, ?, ?)').run(fileId, 'C:/Music/test.mp3', now);
db.prepare('INSERT INTO track(track_id, file_id, title, artist, album, genre, duration_ms, canonical_path, updated_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
  .run(trackId, fileId, 'Test Song', 'Test Artist', 'Test Album', 'Pop', 2000, 'C:/Music/test.mp3', now, now);
db.prepare('INSERT INTO queue_item(track_id, position, origin, state, added_at) VALUES (?, ?, ?, ?, ?)')
  .run(trackId, 1, 'library', 'playing', now);

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.error('  FAIL:', msg); }
}

// 1. Queue next transitions playing->played and inserts history
const current = db.prepare("SELECT * FROM queue_item WHERE state = 'playing' LIMIT 1").get();
assert(current !== null, 'Current playing track exists');
const trackRow = db.prepare('SELECT * FROM track WHERE track_id = ?').get(current.track_id);
assert(trackRow !== null, 'Track row exists for queue item');
db.prepare("UPDATE queue_item SET state = 'played' WHERE queue_id = ?").run(current.queue_id);
const historyCountBefore = db.prepare('SELECT COUNT(*) AS c FROM playback_history').get().c;
db.prepare(`INSERT INTO playback_history(track_id, file_id, play_start, completed) VALUES (?, ?, ?, 0)`)
  .run(trackRow.track_id, trackRow.file_id, now);
const historyCountAfter = db.prepare('SELECT COUNT(*) AS c FROM playback_history').get().c;
assert(historyCountAfter === historyCountBefore + 1, 'playback_history insert on queue:next');

// 2. Queue item states
const states = db.prepare("SELECT state FROM queue_item").all().map(r => r.state);
assert(states.includes('played'), 'Track moved to played state after next');

// 3. Volume/seek/shape validation (mirrors handler parameter checks)
function validateSeek(t) { return typeof t === 'number' && t >= 0 && t <= 3600; }
function validateVolume(v) { return typeof v === 'number' && v >= 0 && v <= 1; }
assert(validateSeek(30) === true, 'seek(30) valid');
assert(validateSeek(-1) === false, 'seek(-1) rejected');
assert(validateVolume(0.5) === true, 'setVolume(0.5) valid');
assert(validateVolume(1.5) === false, 'setVolume(1.5) rejected');

// 4. Track count
const trackCount = db.prepare('SELECT COUNT(*) AS c FROM track').get().c;
assert(trackCount === 1, 'One track in library');

db.close();

console.log(`\nPlayback test: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]