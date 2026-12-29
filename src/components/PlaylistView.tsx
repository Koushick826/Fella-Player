import React, { useState, useEffect, useCallback } from 'react';

interface Playlist {
  playlist_id: string;
  name: string;
  created_at: number;
  updated_at: number;
}

interface PlaylistItem {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  position: number;
}

interface PlaylistViewProps {
  tracks: PlaylistItem[];
  onPlay: (t: PlaylistItem) => void;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function PlaylistView({ tracks, onPlay }: PlaylistViewProps) {
  const fella = (window as any).fellaAPI;
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [loading, setLoading] = useState(true);

  const loadPlaylists = useCallback(async () => {
    if (!fella?.playlistGetAll) return;
    try {
      const data = (await fella.playlistGetAll()) || [];
      setPlaylists(data);
      if (data.length > 0 && !selectedPlaylistId) setSelectedPlaylistId(data[0].playlist_id);
    } catch (err) {
      console.error('Failed to load playlists', err);
    } finally {
      setLoading(false);
    }
  }, [fella, selectedPlaylistId]);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  const playlistItems = tracks.filter((t) => true); // tracks passed in are already filtered

  const handleCreatePlaylist = async () => {
    if (!newPlaylistName.trim() || !fella?.playlistCreate) return;
    await fella.playlistCreate(newPlaylistName.trim());
    setNewPlaylistName('');
    await loadPlaylists();
  };

  const selectedPlaylist = playlists.find((p) => p.playlist_id === selectedPlaylistId) || null;

  if (loading) {
    return (
      <div style={{ padding: 24, color: '#9ca3af', textAlign: 'center', paddingTop: 60 }}>
        Loading playlists…
      </div>
    );
  }

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflowY: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Playlists</h2>
      </header>

      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
        <input
          type="text"
          placeholder="New playlist name"
          value={newPlaylistName}
          onChange={(e) => setNewPlaylistName(e.target.value)}
          style={{
            flex: 1, padding: '8px 12px', borderRadius: 8, border: 'none',
            background: 'rgba(255,255,255,0.06)', color: '#eaeaea', fontSize: 13
          }}
        />
        <button
          onClick={handleCreatePlaylist}
          disabled={!newPlaylistName.trim() || !fella?.playlistCreate}
          style={{
            padding: '8px 14px', border: 'none', borderRadius: 8,
            background: !newPlaylistName.trim() ? 'rgba(255,255,255,0.08)' : '#3b82f6',
            color: '#fff', cursor: !newPlaylistName.trim() ? 'not-allowed' : 'pointer', fontSize: 13
          }}
        >
          Create
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16, height: 'calc(100% - 140px)' }}>
        {/* Playlist list sidebar */}
        <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 12, overflowY: 'auto' }}>
          {playlists.length === 0 ? (
            <div style={{ color: '#6b7280', textAlign: 'center', paddingTop: 40, fontSize: 13 }}>
              No playlists yet. Create your first playlist above.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {playlists.map((p) => {
                const active = p.playlist_id === selectedPlaylistId;
                return (
                  <button
                    key={p.playlist_id}
                    onClick={() => setSelectedPlaylistId(p.playlist_id)}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 8,
                      padding: '8px 10px', border: 'none', borderRadius: 6,
                      background: active ? 'rgba(59,130,246,0.15)' : 'transparent',
                      color: active ? '#3b82f6' : '#cbd5e1',
                      cursor: 'pointer', fontSize: 13, textAlign: 'left'
                    }}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Playlist content */}
        <div style={{ borderRadius: 10, padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {!selectedPlaylist ? (
            <div style={{ color: '#6b7280', textAlign: 'center', marginTop: 60, fontSize: 13 }}>
              Select a playlist to view its tracks.
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: 8, background: 'linear-gradient(135deg,#3b82f6,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>{selectedPlaylist.name.charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: '#fff' }}>{selectedPlaylist.name}</div>
                  <div style={{ fontSize: 12, color: '#9ca3af' }}>{playlistItems.length} tracks</div>
                </div>
              </div>

              {playlistItems.length === 0 ? (
                <div style={{ color: '#6b7280', textAlign: 'center', paddingTop: 60, fontSize: 13 }}>
                  This playlist is empty. Add tracks from the library.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                  {playlistItems.map((t) => (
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
                      <div style={{ marginTop: 6, fontSize: 11, color: '#6b7280' }}>{fmtMs(t.duration_ms || 0)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}