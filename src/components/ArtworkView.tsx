import React, { useState, useEffect, useCallback } from 'react';

interface ArtworkViewProps {
  trackId: string | null;
  onSetArtwork: (trackId: string, localPath: string, source: string) => void;
  onExtractArtwork: (trackId: string, filePath: string) => void;
}

export default function ArtworkView({ trackId, onSetArtwork, onExtractArtwork }: ArtworkViewProps) {
  const fella = (window as any).fellaAPI;
  const [artwork, setArtwork] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const loadArtwork = useCallback(async () => {
    if (!trackId || !fella?.artworkGet) return;
    try {
      const art = await fella.artworkGet(trackId);
      setArtwork(art || null);
    } catch (e) {
      setArtwork(null);
    } finally {
      setLoading(false);
    }
  }, [trackId, fella]);

  useEffect(() => {
    loadArtwork();
  }, [loadArtwork]);

  const localPath = artwork?.local_path;
  const imageUrl = localPath ? `file:///${localPath}` : null;

  if (loading) {
    return (
      <div style={{ padding: 24, color: '#9ca3af', textAlign: 'center', paddingTop: 60 }}>
        Loading artwork…
      </div>
    );
  }

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, height: '100%', overflowY: 'auto' }}>
      <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Artwork</h2>

      <div style={{ width: 260, height: 260, borderRadius: 24, background: imageUrl ? `url('${imageUrl}') center/cover no-repeat` : 'linear-gradient(135deg,#1e293b,#0f172a)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {!imageUrl && <span style={{ fontSize: 80, opacity: 0.4 }}>♪</span>}
      </div>

      {artwork ? (
        <div style={{ textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>
          <div>Source: {artwork.source}</div>
          <div>{artwork.local_path || 'No local path'}</div>
          <div>{artwork.width && artwork.height ? `${artwork.width}×${artwork.height}` : 'Unknown size'}</div>
        </div>
      ) : (
        <div style={{ color: '#6b7280', textAlign: 'center' }}>
          No artwork found for this track.
        </div>
      )}

      {trackId && (
        <div style={{ display: 'flex', gap: 10, flexDirection: 'column' }}>
          <button
            onClick={() => {
              const path = prompt('Enter local artwork image path:');
              if (path && onSetArtwork) onSetArtwork(trackId, path, 'folder');
            }}
            style={{
              padding: '8px 14px', border: 'none', borderRadius: 8,
              background: '#3b82f6', color: '#fff', cursor: 'pointer', fontSize: 13
            }}
          >
            Set folder image
          </button>
          <button
            onClick={() => {
              const path = prompt('Enter audio file path to extract embedded artwork:');
              if (path && onExtractArtwork) onExtractArtwork(trackId, path);
            }}
            style={{
              padding: '8px 14px', border: 'none', borderRadius: 8,
              background: 'rgba(255,255,255,0.08)', color: '#eaeaea', cursor: 'pointer', fontSize: 13
            }}
          >
            Extract embedded artwork
          </button>
        </div>
      )}
    </div>
  );
}