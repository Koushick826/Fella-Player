import React from 'react';

interface Track {
  title: string;
  artist: string;
}

interface PlayerDockProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  onPlayPause: () => void;
  onStop: () => void;
  onSeek: (t: number) => void;
  onSetVolume: (v: number) => void;
  onQueueAdd?: () => void;
  onQueueNext?: () => void;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function PlayerDock({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  onPlayPause,
  onStop,
  onSeek,
  onSetVolume,
  onQueueAdd,
  onQueueNext
}: PlayerDockProps) {
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      style={{
        height: 108,
        background: 'linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(10px)',
        padding: '10px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        color: '#eaeaea'
      }}
    >
      {track && (
        <div
          style={{
            width: 56, height: 56, borderRadius: 8,
            background: 'linear-gradient(135deg,#1e293b,#0f172a)',
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <span style={{ fontSize: 28, opacity: 0.5 }}>♪</span>
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {track ? track.title : 'No track'}
        </div>
        <div style={{ fontSize: 11, color: '#9ca3af', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {track ? track.artist : ''}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <button
          onClick={onStop}
          title="Stop"
          style={{ width: 32, height: 32, borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.08)', color: '#eaeaea', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}
        >■</button>
        <button
          onClick={onQueueNext}
          title="Next"
          style={{ width: 32, height: 32, borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.08)', color: '#eaeaea', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}
        >››</button>
        <button
          onClick={onPlayPause}
          title={isPlaying ? 'Pause' : 'Play'}
          style={{ width: 36, height: 36, borderRadius: 8, border: 'none', background: '#3b82f6', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}
        >
          {isPlaying ? '❚❚' : '▶'}
        </button>
        {track && onQueueAdd && (
          <button
            onClick={onQueueAdd}
            title="Add to queue"
            style={{ width: 32, height: 32, borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.08)', color: '#eaeaea', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}
          >⊕</button>
        )}
        <div style={{ width: 120, display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#9ca3af' }}>{fmtMs(currentTime)}</span>
          <input
            type="range"
            min="0"
            max={Math.max(duration, 1)}
            value={currentTime}
            onChange={(e) => onSeek(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#3b82f6', cursor: 'pointer' }}
          />
          <span style={{ fontSize: 11, color: '#9ca3af' }}>{fmtMs(duration)}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#9ca3af' }}>Vol</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onSetVolume(Number(e.target.value))}
            style={{ width: 80, accentColor: '#3b82f6', cursor: 'pointer' }}
          />
        </div>
      </div>
    </div>
  );
}