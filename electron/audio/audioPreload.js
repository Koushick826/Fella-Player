'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Hidden audio window preload: context-isolated bridge between the <audio>
// element and the main process. The renderer never touches Node/fs directly.

window.addEventListener('DOMContentLoaded', () => {
  const audio = document.getElementById('audio');
  if (!audio) return;
  const forward = (eventName, payload) =>
    ipcRenderer.send('audio:event', eventName, payload);
  audio.addEventListener('play', () => forward('play', null));
  audio.addEventListener('pause', () => forward('pause', null));
  audio.addEventListener('timeupdate', () =>
    forward('timeupdate', { currentTime: audio.currentTime, duration: audio.duration })
  );
  audio.addEventListener('durationchange', () =>
    forward('durationchange', { duration: audio.duration })
  );
  audio.addEventListener('ended', () => forward('ended', null));
  audio.addEventListener('error', () =>
    forward('error', audio.error ? audio.error.message : null)
  );
  audio.addEventListener('volumechange', () =>
    forward('volumechange', { volume: audio.volume, muted: audio.muted })
  );
  audio.addEventListener('seeked', () =>
    forward('seeked', { currentTime: audio.currentTime })
  );
});

contextBridge.exposeInMainWorld('audioAPI', {
  play: () => {
    const a = document.getElementById('audio');
    if (a) a.play();
  },
  pause: () => {
    const a = document.getElementById('audio');
    if (a) a.pause();
  },
  setSource: (src) => {
    const a = document.getElementById('audio');
    if (a) a.src = src;
  },
  setCurrentTime: (t) => {
    const a = document.getElementById('audio');
    if (a) a.currentTime = t;
  },
  setVolume: (v) => {
    const a = document.getElementById('audio');
    if (a) a.volume = v;
  },
  toggleMute: () => {
    const a = document.getElementById('audio');
    if (a) a.muted = !a.muted;
  },
  // page -> main events
  emit: (channel, ...args) => ipcRenderer.send(channel, ...args),
  // main -> page commands
  on: (channel, cb) => ipcRenderer.on(channel, (event, ...args) => cb(...args))
});