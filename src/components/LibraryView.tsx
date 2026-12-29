import React from 'react';

interface Track {
  track_id: string;
  title: string;
  album: string;
  artist: string;
  genre: string;
  duration_ms: number;
  canonical_path: string;
  is_favourite: number;
}

interface LibraryViewProps {
  tracks: Track[];
  onImport: () => void | Promise<void>;
  onPlay: (t: Track) => void;
  onToggleFavourite: (trackId: string) => void;
  isFavourite: (trackId: string) => boolean;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function LibraryView({ tracks, onImport, onPlay, onToggleFavourite, isFavourite }: LibraryViewProps) {
  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflowY: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Library</h2>
        <button
          onClick={onImport}
          style={{
            padding: '8px 14px',
            border: 'none',
            borderRadius: 8,
            background: '#3b82f6',
            color: '#fff',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: 13
          }}
        >
          Import Folder
        </button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        {tracks.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', color: '#6b7280', textAlign: 'center', paddingTop: 40 }}>
            No tracks yet. Import a folder to scan your music library.
          </div>
        ) : (
          tracks.map((t) => (
            <TrackCard key={t.track_id} track={t} onPlay={onPlay} onToggleFavourite={onToggleFavourite} isFavourite={isFavourite} />
          ))
        )}
      </div>
    </div>
  );
}

interface TrackCardProps {
  track: Track;
  onPlay: (t: Track) => void;
  onToggleFavourite: (trackId: string) => void;
  isFavourite: (trackId: string) => boolean;
}

function TrackCard({ track, onPlay, onToggleFavourite, isFavourite }: TrackCardProps) {
  const fav = isFavourite(track.track_id);
  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: 10,
        padding: 12,
        cursor: 'pointer',
        transition: 'background 0.2s, border 0.2s'
      }}
      onMouseEnter={(e) => { (e.currentTarget as any).style.background = 'rgba(255,255,255,0.08)'; (e.currentTarget as any).style.borderColor = 'rgba(59,130,246,0.4)'; }}
      onMouseLeave={(e) => { (e.currentTarget as any).style.background = 'rgba(255,255,255,0.04)'; (e.currentTarget as any).style.borderColor = 'rgba(255,255,255,0.06)'; }}
      onClick={() => onPlay(track)}
    >
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, color: '#94a3b8', marginBottom: 4 }}>{track.artist}</div>
      <div style={{ fontSize: 14, fontWeight: 600, color: '#fff', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</div>
      <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 6 }}>{track.album}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#6b7280' }}>{fmtMs(track.duration_ms)}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: fav ? '#f472b6' : '#6b7280', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onToggleFavourite(track.track_id); }}>
            {fav ? '★' : '☆'}
          </span>
          <span style={{ fontSize: 11, color: '#3b82f6', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onPlay(track); }}>
            ▶
          </span>
        </div>
      </div>
    </div>
  );
}

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]