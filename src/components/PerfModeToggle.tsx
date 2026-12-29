import React, { useState, useEffect, useCallback } from 'react';
import { fellaAPI } from '../lib/api';
import type { PerfMode } from '../lib/types';

const MODES: PerfMode[] = ['Ultra', 'Balanced', 'Performance', 'Reduced Motion'];

const MODE_LABELS: Record<PerfMode, string> = {
  Ultra: 'Ultra',
  Balanced: 'Balanced',
  Performance: 'Performance',
  'Reduced Motion': 'Reduced Motion',
};

interface PerfModeToggleProps {
  mode: PerfMode;
  onChange: (mode: PerfMode) => void;
}

export default function PerfModeToggle({ mode, onChange }: PerfModeToggleProps) {
  const [stored, setStored] = useState<PerfMode | null>(null);

  // Load persisted mode on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const val = await fellaAPI.getSetting('visual.perf_mode');
        if (val && !cancelled && MODES.includes(val as PerfMode)) {
          setStored(val as PerfMode);
        }
      } catch (e) {
        // ignore
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const currentMode = stored || mode;

  const handleSelect = useCallback((m: PerfMode) => {
    setStored(m);
    onChange(m);
    fellaAPI.setSetting('visual.perf_mode', m).catch(() => {});
  }, [onChange]);

  return (
    <div style={{
      display: 'flex',
      gap: 8,
      padding: 16,
      background: 'rgba(255,255,255,0.04)',
      borderRadius: 12,
      border: '1px solid rgba(255,255,255,0.06)',
    }}>
      {MODES.map((m) => (
        <button
          key={m}
          onClick={() => handleSelect(m)}
          style={{
            flex: 1,
            padding: '8px 12px',
            border: 'none',
            borderRadius: 8,
            background: currentMode === m ? '#3b82f6' : 'transparent',
            color: currentMode === m ? '#fff' : '#9ca3af',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          {MODE_LABELS[m]}
        </button>
      ))}
    </div>
  );
}