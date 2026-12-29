import React, { useState, useEffect, useCallback } from 'react';

interface HistoryItem {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  play_start: number;
  listened_duration_ms: number;
  completed: number;
}

interface HistoryViewProps {
  onPlay: (t: HistoryItem) => void;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function fmtDate(ts: number) {
  return new Date(ts || 0).toLocaleString();
}

export default function HistoryView({ onPlay }: HistoryViewProps) {
  const fella = (window as any).fellaAPI;
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    if (!fella?.historyGet) return;
    try {
      const data = (await fella.historyGet(50)) || [];
      setHistory(data);
    } catch (err) {
      console.error('Failed to load history', err);
    } finally {
      setLoading(false);
    }
  }, [fella]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (loading) {
    return (
      <div style={{ padding: 24, color: '#9ca3af', textAlign: 'center', paddingTop: 60 }}>
        Loading history…
      </div>
    );
  }

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflowY: 'auto' }}>
      <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Playback History</h2>

      {history.length === 0 ? (
        <div style={{ color: '#6b7280', textAlign: 'center', paddingTop: 60, fontSize: 13 }}>
          No playback history yet. Play some tracks to see them here.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {history.map((t) => (
            <div
              key={t.track_id + '-' + t.play_start}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: 10,
                padding: 12,
                cursor: 'pointer',
                transition: 'background 0.2s'
              }}
              onClick={() => onPlay(t)}
            >
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, color: '#94a3b8', marginBottom: 2 }}>{t.artist}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#fff', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
              <div style={{ fontSize: 12, color: '#9ca3af' }}>{t.album}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <span style={{ fontSize: 11, color: '#6b7280' }}>{fmtMs(t.duration_ms || 0)}</span>
                <span style={{ fontSize: 10, color: '#9ca3af' }}>{fmtDate(t.play_start)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}