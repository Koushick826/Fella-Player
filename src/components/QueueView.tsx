import React, { useState, useEffect, useCallback } from 'react';

interface QueueItem {
  queue_id: number;
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  position: number;
  state: string;
}

interface QueueViewProps {
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlay: (t: QueueItem) => void;
  onRemove: (queueId: number) => void;
  onClear: () => void;
  onNext: () => void;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function QueueView({ currentTrackId, isPlaying, onPlay, onRemove, onClear, onNext }: QueueViewProps) {
  const fella = (window as any).fellaAPI;
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadQueue = useCallback(async () => {
    if (!fella?.queueGet) return;
    try {
      const data = (await fella.queueGet()) || [];
      setQueue(data);
    } catch (err) {
      console.error('Failed to load queue', err);
    } finally {
      setLoading(false);
    }
  }, [fella]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleAddToQueue = (track: QueueItem) => {
    if (!fella?.queueAdd) return;
    fella.queueAdd(track.track_id);
    setQueue((prev) => [...prev, { ...track, position: prev.length + 1, state: 'pending' }]);
  };

  if (loading) {
    return (
      <div style={{ padding: 24, color: '#9ca3af', textAlign: 'center', paddingTop: 60 }}>
        Loading queue…
      </div>
    );
  }

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflowY: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Queue</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={onNext}
            disabled={queue.length === 0}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: 6,
              background: queue.length === 0 ? 'rgba(255,255,255,0.08)' : '#3b82f6',
              color: '#fff',
              cursor: queue.length === 0 ? 'not-allowed' : 'pointer',
              fontSize: 12
            }}
          >
            Next
          </button>
          <button
            onClick={onClear}
            disabled={queue.length === 0}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: 6,
              background: queue.length === 0 ? 'rgba(255,255,255,0.08)' : '#ef4444',
              color: '#fff',
              cursor: queue.length === 0 ? 'not-allowed' : 'pointer',
              fontSize: 12
            }}
          >
            Clear
          </button>
        </div>
      </header>

      {queue.length === 0 ? (
        <div style={{ gridColumn: '1 / -1', color: '#6b7280', textAlign: 'center', paddingTop: 60 }}>
          Queue is empty. Add tracks from the library to queue them up.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {queue.map((item) => {
            const playing = item.track_id === currentTrackId && isPlaying;
            return (
              <div
                key={item.queue_id}
                style={{
                  background: playing ? 'rgba(59,130,246,0.15)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${playing ? 'rgba(59,130,246,0.4)' : 'rgba(255,255,255,0.06)'}`,
                  borderRadius: 10,
                  padding: 12,
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
                onClick={() => onPlay(item)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, color: '#94a3b8', marginBottom: 2 }}>{item.artist}</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#fff', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: '#9ca3af' }}>{item.album}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    <span style={{ fontSize: 10, color: playing ? '#3b82f6' : '#6b7280', fontWeight: 600 }}>{playing ? '▶ Now' : `#${item.position}`}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); onRemove(item.queue_id); }}
                      style={{
                        width: 20, height: 20, borderRadius: 4, border: 'none',
                        background: 'rgba(239,68,68,0.2)', color: '#ef4444',
                        cursor: 'pointer', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]