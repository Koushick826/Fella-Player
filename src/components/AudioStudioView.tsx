import React from 'react';
import AudioDeviceSelector from './AudioDeviceSelector';
import EQControls from './EQControls';

export default function AudioStudioView() {
  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24, height: '100%', overflowY: 'auto' }}>
      <div>
        <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Audio Studio</h2>
        <p style={{ color: '#9ca3af', marginTop: 4 }}>
          Configure audio output devices and equalizer settings.
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 24,
        alignItems: 'start',
      }}>
        <div style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: 12,
          padding: 16,
        }}>
          <AudioDeviceSelector kind="audiooutput" label="Output Device" />
        </div>
        <div style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: 12,
          padding: 16,
        }}>
          <AudioDeviceSelector kind="audioinput" label="Input Device" />
        </div>
      </div>

      <div style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: 12,
        padding: 16,
      }}>
        <EQControls />
      </div>

      <div style={{
        background: 'rgba(239,68,68,0.08)',
        border: '1px solid rgba(239,68,68,0.15)',
        borderRadius: 12,
        padding: 16,
      }}>
        <div style={{ fontWeight: 600, color: '#fca5a5', fontSize: 14, marginBottom: 8 }}>Bluetooth (Fella Connect)</div>
        <p style={{ color: '#9ca3af', fontSize: 13, margin: 0 }}>
          Bluetooth audio device support is a gated integration. Requires owner rights/credentials
          approval before enabling. Independent work continues on local playback and EQ.
        </p>
      </div>
    </div>
  );
}

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]