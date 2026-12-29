const { contextBridge, ipcRenderer } = require('electron');

// Minimal, typed preload API. Renderer never gets unrestricted Node/fs access.
contextBridge.exposeInMainWorld('fellaAPI', {
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  quit: () => ipcRenderer.invoke('app:quit'),
  // Library
  getTracks: () => ipcRenderer.invoke('library:get-tracks'),
  importFolder: () => ipcRenderer.invoke('library:import-folder'),
  getSetting: (key) => ipcRenderer.invoke('library:get-setting', key),
  setSetting: (key, value) => ipcRenderer.invoke('library:set-setting', key, value),
  // Playback
  playTrack: (src) => ipcRenderer.invoke('playback:play-track', { src }),
  pause: () => ipcRenderer.invoke('playback:pause'),
  play: () => ipcRenderer.invoke('playback:play'),
  stop: () => ipcRenderer.invoke('playback:stop'),
  seek: (t) => ipcRenderer.invoke('playback:seek', t),
  setVolume: (v) => ipcRenderer.invoke('playback:set-volume', v),
  toggleMute: () => ipcRenderer.invoke('playback:toggle-mute'),
  // Subscribe to playback events broadcast from the audio window
  onPlaybackEvent: (cb) => {
    const sub = ipcRenderer.on('playback:event', (_event, name, payload) =>
      cb(name, payload)
    );
    return () => sub.remove();
  },
  // Queue
  queueGet: () => ipcRenderer.invoke('queue:get'),
  queueAdd: (trackId) => ipcRenderer.invoke('queue:add', { trackId }),
  queueRemove: (queueId) => ipcRenderer.invoke('queue:remove', { queueId }),
  queueClear: () => ipcRenderer.invoke('queue:clear'),
  queueNext: () => ipcRenderer.invoke('queue:next'),
  // Playlists
  playlistGetAll: () => ipcRenderer.invoke('playlist:get-all'),
  playlistGetItems: (playlistId) => ipcRenderer.invoke('playlist:get-items', { playlistId }),
  playlistCreate: (name) => ipcRenderer.invoke('playlist:create', { name }),
  playlistAddTrack: (playlistId, trackId) => ipcRenderer.invoke('playlist:add-track', { playlistId, trackId }),
  playlistRemoveTrack: (playlistId, trackId) => ipcRenderer.invoke('playlist:remove-track', { playlistId, trackId }),
  playlistDelete: (playlistId) => ipcRenderer.invoke('playlist:delete', { playlistId }),
  // Favourites
  favouriteToggle: (trackId) => ipcRenderer.invoke('favourite:toggle', { trackId }),
  favouriteGetAll: () => ipcRenderer.invoke('favourite:get-all'),
  // History
  historyGet: (limit) => ipcRenderer.invoke('history:get', { limit }),
  // Lyrics
  lyricsGet: (trackId) => ipcRenderer.invoke('lyrics:get', { trackId }),
  // Artwork
  artworkGet: (trackId) => ipcRenderer.invoke('artwork:get', { trackId }),
  artworkSet: (trackId, localPath, source) => ipcRenderer.invoke('artwork:set', { trackId, localPath, source }),
  artworkExtract: (trackId, filePath) => ipcRenderer.invoke('artwork:extract', { trackId, filePath }),
  // Track metadata
  trackUpdate: (trackId, updates) => ipcRenderer.invoke('track:update', { trackId, updates }),
  // Lyrics offset
  lyricsSetOffset: (trackId, offsetMs) => ipcRenderer.invoke('lyrics:set-offset', { trackId, offsetMs }),
  // Queue reorder
  queueReorder: (items) => ipcRenderer.invoke('queue:reorder', { items }),
  // Playlist reorder
  playlistReorder: (playlistId, items) => ipcRenderer.invoke('playlist:reorder', { playlistId, items }),
  // Playback previous / toggle
  playbackPrevious: () => ipcRenderer.invoke('playback:previous'),
  playbackToggle: () => ipcRenderer.invoke('playback:toggle'),
  // Logs
  logsGet: (limit) => ipcRenderer.invoke('logs:get', { limit }),
  logsClear: () => ipcRenderer.invoke('logs:clear'),
  // Analyser (visualizer)
  analyserGet: () => ipcRenderer.invoke('analyser:get'),
  // Audio devices + EQ (Phase 3)
  audioGetDevices: () => ipcRenderer.invoke('audio:get-devices'),
  audioSetOutputDevice: (deviceId) => ipcRenderer.invoke('audio:set-output-device', { deviceId }),
  audioSetEQBand: (band, gain) => ipcRenderer.invoke('audio:eq-set-band', { band, gain }),
  audioSetEQPreset: (preset) => ipcRenderer.invoke('audio:eq-set-preset', { preset }),
  // Mic / karaoke (Phase 4)
  let micStream = null;
  let micCtx = null;
  let micAnalyser = null;
  let micSource = null;
  let micInterval = null;
  let micPitchCb = null;

  micGetUserMedia: async () => {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const track = micStream.getAudioTracks()[0];
    return { deviceId: track?.deviceId || '', label: track?.label || '' };
  },
  micStart: () => {
    if (!micStream) return;
    micCtx = new (window.AudioContext || window.webkitAudioContext)();
    micAnalyser = micCtx.createAnalyser();
    micAnalyser.fftSize = 2048;
    micSource = micCtx.createMediaStreamSource(micStream);
    micSource.connect(micAnalyser);
    micInterval = setInterval(() => {
      if (!micPitchCb) return;
      const data = new Uint8Array(micAnalyser.frequencyBinCount);
      micAnalyser.getByteFrequencyData(data);
      let maxIdx = 0, maxVal = 0;
      for (let i = 0; i < data.length; i++) {
        if (data[i] > maxVal) { maxVal = data[i]; maxIdx = i; }
      }
      const freq = (maxIdx * micCtx.sampleRate) / micAnalyser.fftSize;
      micPitchCb({ frequency: freq, volume: maxVal / 255 });
    }, 100);
  },
  micStop: () => {
    if (micInterval) { clearInterval(micInterval); micInterval = null; }
    if (micSource) { micSource.disconnect(); micSource = null; }
    if (micAnalyser) { micAnalyser.disconnect(); micAnalyser = null; }
    if (micCtx) { try { micCtx.close(); } catch (e) {} micCtx = null; }
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
  },
  onMicPitch: (cb) => {
    micPitchCb = cb;
  },
  // Generic invoke with an allow-list
  invoke: (channel, ...args) => {
    const allowed = [
      'app:get-version',
      'library:get-tracks',
      'library:import-folder',
      'library:get-setting',
      'library:set-setting',
      'playback:play-track',
      'playback:pause',
      'playback:play',
      'playback:stop',
      'playback:seek',
      'playback:set-volume',
      'playback:toggle-mute',
      'playback:previous',
      'playback:toggle',
      'queue:get',
      'queue:add',
      'queue:remove',
      'queue:clear',
      'queue:next',
      'queue:reorder',
      'playlist:get-all',
      'playlist:get-items',
      'playlist:create',
      'playlist:add-track',
      'playlist:remove-track',
      'playlist:delete',
      'playlist:reorder',
      'favourite:toggle',
      'favourite:get-all',
      'history:get',
      'lyrics:get',
      'lyrics:set-offset',
      'artwork:get',
      'artwork:set',
      'artwork:extract',
      'track:update',
      'logs:get',
      'logs:clear',
      'analyser:get',
      'audio:get-devices',
      'audio:set-output-device',
      'audio:eq-set-band',
      'audio:eq-set-preset'
    ];
    if (!allowed.includes(channel)) {
      throw new Error(`IPC channel not allowed: ${channel}`);
    }
    return ipcRenderer.invoke(channel, ...args);
  }
});

// Expose read-only environment hint so the renderer can adapt (dev vs prod).
contextBridge.exposeInMainWorld('fellaEnv', {
  isDev: process.env.NODE_ENV === 'development'
});