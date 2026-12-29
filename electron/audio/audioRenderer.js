/**
 * Audio worker window (hidden). Bridges main-process IPC commands to the
 * <audio> element, and forwards <audio> element events back to the main
 * process. Runs in an isolated renderer; all main-process reach goes through
 * the contextBridge-exposed `audioAPI`.
 *
 * Also runs a Web Audio API AnalyserNode on the <audio> element so the
 * renderer can visualize frequency / waveform data. Emits `analyser:data`
 * ~20 times/sec while audio is playing.
 *
 * Phase 3 additions:
 * - EQ: 5-band parametric equalizer (lowshelf, 3x peaking, highshelf)
 *   inserted between the media source and the analyser.
 * - Output device selection via HTMLMediaElement.setSinkId().
 * - Audio device enumeration via navigator.mediaDevices.enumerateDevices().
 */

const audio = document.getElementById('audio');

let audioCtx = null;
let analyser = null;
let source = null;
let analyserInterval = null;
let eqFilters = null; // Array of BiquadFilterNode, or null if not set up

// EQ band definitions: [type, frequency, default Q]
const EQ_BANDS = [
  { type: 'lowshelf', frequency: 60 },
  { type: 'peaking', frequency: 250 },
  { type: 'peaking', frequency: 1000 },
  { type: 'peaking', frequency: 4000 },
  { type: 'highshelf', frequency: 10000 },
];

// EQ presets (name -> gains per band)
const EQ_PRESETS = {
  flat: [0, 0, 0, 0, 0],
  bass: [6, 3, 0, -2, -2],
  vocal: [-2, 0, 4, 2, 0],
  classical: [-2, -2, 0, 3, 4],
};

function ensureAudioContext() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audioCtx = new Ctx();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256; // 128 frequency bins
  source = audioCtx.createMediaElementSource(audio);

  // Build EQ chain: source -> eq filters -> analyser -> destination
  eqFilters = EQ_BANDS.map(({ type, frequency }) => {
    const f = audioCtx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.gain.value = 0;
    f.Q.value = 1;
    return f;
  });

  let node = source;
  eqFilters.forEach((f) => { node.connect(f); node = f; });
  node.connect(analyser);
  analyser.connect(audioCtx.destination);

  return audioCtx;
}

function startAnalyserStream() {
  if (analyserInterval) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const freqData = new Uint8Array(analyser.frequencyBinCount);
  const timeData = new Uint8Array(analyser.frequencyBinCount);
  analyserInterval = setInterval(() => {
    try {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);
      window.audioAPI.emit('analyser:data', {
        frequency: Array.from(freqData),
        timeDomain: Array.from(timeData),
        timestamp: Date.now()
      });
    } catch (e) {
      // analyser may be invalid if audio was destroyed
    }
  }, 50);
}

function stopAnalyserStream() {
  if (analyserInterval) {
    clearInterval(analyserInterval);
    analyserInterval = null;
  }
}

function setEQBand(bandIndex, gain) {
  if (!eqFilters || bandIndex < 0 || bandIndex >= eqFilters.length) return;
  eqFilters[bandIndex].gain.value = gain;
}

function setEQPreset(presetName) {
  const gains = EQ_PRESETS[presetName];
  if (!gains || !eqFilters) return;
  gains.forEach((gain, i) => { eqFilters[i].gain.value = gain; });
}

async function getDevices() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audiooutput' || d.kind === 'audioinput')
      .map((d) => ({ deviceId: d.deviceId, label: d.label, kind: d.kind }));
  } catch (e) {
    return { error: e.message };
  }
}

async function setOutputDevice(deviceId) {
  try {
    if (audio.setSinkId) {
      await audio.setSinkId(deviceId);
      return { ok: true };
    }
    return { ok: false, error: 'setSinkId not supported' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

audio.addEventListener('play', () => startAnalyserStream());
audio.addEventListener('pause', () => stopAnalyserStream());
audio.addEventListener('ended', () => stopAnalyserStream());

window.audioAPI.on('audio:cmd', async (cmd, payload) => {
  if (!audio) return;
  try {
    switch (cmd) {
      case 'play':
        audio.play();
        break;
      case 'pause':
        audio.pause();
        break;
      case 'set-source':
        audio.src = payload.src;
        break;
      case 'set-current-time':
        audio.currentTime = payload.t;
        break;
      case 'set-volume':
        audio.volume = payload.v;
        break;
      case 'toggle-mute':
        audio.muted = !audio.muted;
        break;
      case 'stop':
        audio.pause();
        audio.currentTime = 0;
        break;
      case 'eq:set-band':
        setEQBand(payload.band, payload.gain);
        break;
      case 'eq:set-preset':
        setEQPreset(payload.preset);
        break;
      case 'device:set-output':
        const result = await setOutputDevice(payload.deviceId);
        if (!result.ok) {
          window.audioAPI.emit('audio:error', `device:set-output: ${result.error}`);
        }
        break;
      case 'device:get':
        const devices = await getDevices();
        window.audioAPI.emit('devices:list', devices);
        break;
      default:
        // ignore unknown commands
    }
  } catch (err) {
    window.audioAPI.emit('audio:error', `cmd ${cmd}: ${err.message}`);
  }
});