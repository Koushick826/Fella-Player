/**
 * Playback spike runner.
 * Loads playback-spike.html in a hidden Electron window, then runs the
 * format test via executeJavaScript and collects the returned results.
 * Throwaway spike script (not part of the shipped app).
 */

const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

let win = null;

app.whenReady().then(async () => {
  console.log('[runner] app ready');
  win = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: false, nodeIntegration: false }
  });

  const wc = win.webContents;

  wc.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('[runner] did-fail-load', errorCode, errorDescription, validatedURL);
    if (win && !win.isDestroyed()) win.close();
    app.quit();
  });

  wc.loadFile(path.join(__dirname, 'playback-spike.html'));

  // Wait for the page to finish loading, then run the test via executeJavaScript
  await new Promise((res) => wc.once('did-stop-loading', res));
  console.log('[runner] page loaded, running test via executeJavaScript');

  const audioBase = 'file:///' + path.join(__dirname, 'audio').replace(/\\/g, '/') + '/';
  const testCode = `
    (async () => {
      const base = '${audioBase}';
      const formats = ['mp3','flac','wav','ogg','opus','m4a'];
      const results = [];
      for (const fmt of formats) {
        const audio = new Audio();
        let resolved = false;
        const promise = new Promise((resolve) => {
          const onMeta = () => {
            audio.play().then(() => {
              audio.currentTime = Math.min(1.0, (audio.duration || 1) * 0.5);
              setTimeout(() => {
                audio.pause();
                resolve({ format: fmt, play: true, note: 'duration=' + audio.duration + 's decodedOK' });
              }, 250);
            }).catch(e => resolve({ format: fmt, play: false, note: 'play failed: ' + e.message }));
          };
          const onError = () => resolve({ format: fmt, play: false, note: 'error: ' + (audio.error ? audio.error.message : 'unknown') });
          const tmr = setTimeout(() => resolve({ format: fmt, play: false, note: 'timeout' }), 12000);
          audio.addEventListener('error', onError);
          audio.addEventListener('loadedmetadata', onMeta);
          audio.src = base + 'test.' + fmt;
        });
        results.push(await promise);
      }
      return results;
    })()
  `;

  try {
    const results = await wc.executeJavaScript(testCode);
    console.log('[runner] test results:', JSON.stringify(results, null, 2));
    const out = path.join(__dirname, 'playback-spike-results.json');
    fs.writeFileSync(out, JSON.stringify(results, null, 2));
    console.log('[runner] RESULTS WRITTEN ->', out);
  } catch (e) {
    console.error('[runner] executeJavaScript failed', e);
  }

  if (win && !win.isDestroyed()) win.close();
  app.quit();
});

app.on('window-all-closed', () => { /* keep running until we quit */ });