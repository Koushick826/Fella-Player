import React, { useEffect, useState, useCallback } from 'react';
import { fellaAPI } from '../lib/api';

interface AudioDevice {
  deviceId: string;
  label: string;
  kind: 'audiooutput' | 'audioinput';
}

interface AudioDeviceSelectorProps {
  kind: 'audiooutput' | 'audioinput';
  label: string;
}

export default function AudioDeviceSelector({ kind, label }: AudioDeviceSelectorProps) {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fellaAPI.audioGetDevices();
      if ('error' in result) {
        setError(result.error);
        setDevices([]);
      } else {
        const filtered = result.filter((d) => d.kind === kind);
        setDevices(filtered);
        // Select the first device as default
        if (filtered.length > 0 && !selected) {
          setSelected(filtered[0].deviceId);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [kind, selected]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  const handleSelect = (deviceId: string) => {
    setSelected(deviceId);
    if (kind === 'audiooutput') {
      fellaAPI.audioSetOutputDevice(deviceId).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 16, color: '#9ca3af', textAlign: 'center' }}>
        Loading {label}…
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 16, color: '#ef4444', textAlign: 'center' }}>
        Error loading {label}: {error}
      </div>
    );
  }

  if (devices.length === 0) {
    return (
      <div style={{ padding: 16, color: '#9ca3af', textAlign: 'center' }}>
        No {label} devices found.
      </div>
    );
  }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontWeight: 600, color: '#fff', fontSize: 14 }}>{label}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {devices.map((d) => (
          <button
            key={d.deviceId}
            onClick={() => handleSelect(d.deviceId)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              border: selected === d.deviceId ? '1px solid #3b82f6' : '1px solid rgba(255,255,255,0.08)',
              background: selected === d.deviceId ? 'rgba(59,130,246,0.15)' : 'transparent',
              color: '#eaeaea',
              borderRadius: 8,
              cursor: 'pointer',
              fontSize: 13,
              textAlign: 'left',
              transition: 'all 0.15s',
            }}
          >
            <span style={{ width: 16, textAlign: 'center' }}>
              {selected === d.deviceId ? '●' : '○'}
            </span>
            <span style={{ flex: 1 }}>{d.label || 'Unknown device'}</span>
            <span style={{ fontSize: 11, color: '#6b7280' }}>{d.kind}</span>
          </button>
        ))}
      </div>
    </div>
  );
}