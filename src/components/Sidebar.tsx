import React from 'react';

type View = 'library' | 'nowplaying' | 'playlists' | 'favourites' | 'history' | 'queue' | 'lyrics' | 'artwork' | 'visualizer' | 'coverflow' | 'karaoke' | 'settings';

const NAV: { key: View; label: string }[] = [
  { key: 'library', label: 'Library' },
  { key: 'nowplaying', label: 'Now Playing' },
  { key: 'queue', label: 'Queue' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'favourites', label: 'Favourites' },
  { key: 'history', label: 'History' },
  { key: 'visualizer', label: 'Visualizer' },
  { key: 'coverflow', label: 'Coverflow' },
  { key: 'karaoke', label: 'Karaoke' },
  { key: 'settings', label: 'Settings' }
];

interface SidebarProps {
  view: View;
  onSelect: (v: View) => void;
}

export default function Sidebar({ view, onSelect }: SidebarProps) {
  return (
    <aside
      style={{
        width: 220,
        background: '#0f1117',
        borderRight: '1px solid #1f222a',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        paddingTop: 12
      }}
    >
      <div style={{ padding: '0 16px 12px 16px' }}>
        <div style={{ width: 30, height: 30, borderRadius: 6, background: 'linear-gradient(135deg,#3b82f6,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
          <span style={{ fontWeight: 700, color: '#fff', fontSize: 13 }}>F</span>
        </div>
        <div style={{ fontSize: 10, letterSpacing: 1.6, textTransform: 'uppercase', color: '#6b7280', marginBottom: 16 }}>Navigation</div>
      </div>
      <nav style={{ flex: 1, padding: '0 12px' }}>
        {NAV.map((item) => {
          const active = view === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onSelect(item.key)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 12px',
                border: 'none',
                background: active ? 'rgba(59,130,246,0.15)' : 'transparent',
                color: active ? '#3b82f6' : '#cbd5e1',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 13,
                textAlign: 'left',
                transition: 'background 0.15s, color 0.15s'
              }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
      <div style={{ padding: 16, borderTop: '1px solid #1f222a' }}>
        <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 8 }}>Fella Player</div>
        <div style={{ fontSize: 11, color: '#9ca3af' }}>Phase 1 · Local MVP</div>
      </div>
    </aside>
  );
}