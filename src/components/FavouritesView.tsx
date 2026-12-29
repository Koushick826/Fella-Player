import React, { useState, useEffect, useCallback } from 'react';

interface FavTrack {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  is_favourite: number;
  duration_ms: number;
}

interface FavouritesViewProps {
  onPlay: (t: FavTrack) => void;
  onToggleFavourite: (trackId: string) => void;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function FavouritesView({ onPlay, onToggleFavourite }: FavouritesViewProps) {
  const fella = (window as any).fellaAPI;
  const [favourites, setFavourites] = useState<FavTrack[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFavourites = useCallback(async () => {
    if (!fella?.favouriteGetAll) return;
    try {
      const data = (await fella.favouriteGetAll()) || [];
      setFavourites(data);
    } catch (err) {
      console.error('Failed to load favourites', err);
    } finally {
      setLoading(false);
    }
  }, [fella]);

  useEffect(() => {
    loadFavourites();
  }, [loadFavourites]);

  if (loading) {
    return (
      <div style={{ padding: 24, color: '#9ca3af', textAlign: 'center', paddingTop: 60 }}>
        Loading favourites…
      </div>
    );
  }

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflowY: 'auto' }}>
      <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Favourites</h2>

      {favourites.length === 0 ? (
        <div style={{ color: '#6b7280', textAlign: 'center', paddingTop: 60, fontSize: 13 }}>
          No favourites yet. ★ a track in the library to add it here.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {favourites.map((t) => (
            <div
              key={t.track_id}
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
                <span style={{ fontSize: 11, color: '#6b7280' }}>{fmtMs(t.duration_ms)}</span>
                <span style={{ fontSize: 12, color: '#f472b6', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onToggleFavourite(t.track_id); }}>★</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}