import React, { useEffect, useState, useCallback } from 'react';
import { fellaAPI } from '../lib/api';

interface EQBandControl {
  name: string;
  frequency: number;
  index: number;
}

const EQ_BANDS: EQBandControl[] = [
  { name: 'Low', frequency: 60, index: 0 },
  { name: 'Low-Mid', frequency: 250, index: 1 },
  { name: 'Mid', frequency: 1000, index: 2 },
  { name: 'High-Mid', frequency: 4000, index: 3 },
  { name: 'High', frequency: 10000, index: 4 },
];

const EQ_PRESETS: { name: string; gains: number[] }[] = [
  { name: 'Flat', gains: [0, 0, 0, 0, 0] },
  { name: 'Bass Boost', gains: [6, 3, 0, -2, -2] },
  { name: 'Vocal', gains: [-2, 0, 4, 2, 0] },
  { name: 'Classical', gains: [-2, -2, 0, 3, 4] },
];

interface EQControlsProps {
  onPresetChange?: (preset: string) => void;
}

export default function EQControls({ onPresetChange }: EQControlsProps) {
  const [gains, setGains] = useState<number[]>([0, 0, 0, 0, 0]);
  const [preset, setPreset] = useState<string>('Flat');
  const [loading, setLoading] = useState(true);

  // Note: EQ state is managed in the audio process. We send changes via IPC
  // but don't read back current values (simplified for Phase 3).

  const handleBandChange = (index: number, value: number) => {
    const next = [...gains];
    next[index] = value;
    setGains(next);
    setPreset('Custom');
    fellaAPI.audioSetEQBand(index, value).catch(() => {});
  };

  const handlePresetChange = (name: string) => {
    const p = EQ_PRESETS.find((p) => p.name === name);
    if (!p) return;
    setGains([...p.gains]);
    setPreset(name);
    fellaAPI.audioSetEQPreset(name).catch(() => {});
    if (onPresetChange) onPresetChange(name);
  };

  useEffect(() => {
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div style={{ padding: 16, color: '#9ca3af', textAlign: 'center' }}>
        Loading EQ…
      </div>
    );
  }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ fontWeight: 600, color: '#fff', fontSize: 14 }}>Equalizer</div>
        <select
          value={preset}
          onChange={(e) => handlePresetChange(e.target.value)}
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.12)',
            background: 'rgba(255,255,255,0.06)',
            color: '#eaeaea',
            fontSize: 12,
          }}
        >
          {EQ_PRESETS.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {EQ_BANDS.map((band) => (
          <div
            key={band.index}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div style={{ width: 70, fontSize: 12, color: '#9ca3af' }}>
              {band.name} ({band.frequency}Hz)
            </div>
            <input
              type="range"
              min="-12"
              max="12"
              value={gains[band.index]}
              onChange={(e) => handleBandChange(band.index, Number(e.target.value))}
              style={{
                flex: 1,
                accentColor: '#3b82f6',
              }}
            />
            <span style={{ width: 30, fontSize: 12, fontFamily: 'mono', color: '#eaeaea' }}>
              {gains[band.index] >= 0 ? '+' : ''}{gains[band.index]} dB
            </span>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 11, color: '#6b7280', fontStyle: 'italic' }}>
        EQ applied via Web Audio API in the audio process.
      </div>
    </div>
  );
}