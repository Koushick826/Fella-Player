import React, { useState, useEffect, useCallback } from 'react';

interface Track {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  artwork_local_path?: string;
  lyrics_content?: string;
  lyrics_offset_ms?: number;
}

interface NowPlayingProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
}

export default function NowPlaying({ track, isPlaying, currentTime, duration }: NowPlayingProps) {
  const fella = (window as any).fellaAPI;
  const [lyrics, setLyrics] = useState<{ content: string; offset_ms: number } | null>(null);
  const [artwork, setArtwork] = useState<string | null>(null);

  const loadMetadata = useCallback(async () => {
    if (!track || !fella) return;
    try {
      const art = await fella.artworkGet?.(track.track_id);
      if (art?.local_path) setArtwork(art.local_path);
    } catch (e) {
      // artwork not available — fine
    }
    try {
      const lyr = await fella.lyricsGet?.(track.track_id);
      if (lyr?.content_ref) {
        setLyrics({ content: lyr.content_ref, offset_ms: lyr.offset_ms || 0 });
      }
    } catch (e) {
      // lyrics not available — fine
    }
  }, [track, fella]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  if (!track) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#6b7280' }}>
        <div style={{ fontSize: 48, marginBottom: 10 }}>♪</div>
        <div>No track playing</div>
      </div>
    );
  }

  // Compute current lyric line based on time + offset
  const currentLine = lyrics ? getCurrentLyricLine(lyrics.content, currentTime, lyrics.offset_ms) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, padding: 32 }}>
      <div
        style={{
          width: 220,
          height: 220,
          borderRadius: 20,
          background: artwork ? `url('file:///${artwork}') center/cover no-repeat` : 'linear-gradient(135deg,#1e293b,#0f172a)',
          border: '1px solid rgba(255,255,255,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: artwork ? 'none' : '0 0 0',
          filter: artwork ? 'none' : 'blur(0)'
        }}
      >
        {!artwork && <span style={{ fontSize: 80, opacity: 0.4 }}>♪</span>}
      </div>

      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 22, fontWeight: 600, color: '#fff' }}>{track.title}</div>
        <div style={{ fontSize: 15, color: '#9ca3af' }}>{track.artist}</div>
        <div style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>{track.album}</div>
        <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.4, color: '#3b82f6', marginTop: 10 }}>
          {isPlaying ? 'Playing' : 'Paused'}
        </div>
      </div>

      {/* Lyrics panel */}
      {lyrics && (
        <div
          style={{
            marginTop: 24,
            padding: 20,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.06)',
            borderRadius: 12,
            width: 'min(600px, 80%)',
            textAlign: 'center',
            color: '#cbd5e1',
            fontSize: 15,
            lineHeight: 1.8,
            whiteSpace: 'pre-wrap',
            overflowY: 'auto',
            maxHeight: 200
          }}
        >
          {currentLine || '♪'}
        </div>
      )}

      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.4, color: '#6b7280' }}>
        {fmtMs(currentTime)} / {fmtMs(duration)}
      </div>
    </div>
  );
}

function getCurrentLyricLine(content: string, currentTimeSec: number, offsetMs: number): string | null {
  const lines = content.split('\n');
  const currentMs = currentTimeSec * 1000 + offsetMs;
  let lastLine: string | null = null;
  for (const line of lines) {
    const match = line.match(/^\[(\d+):(\d+\.?\d*)\]/);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseFloat(match[2]);
      const lineMs = minutes * 60 * 1000 + seconds * 1000;
      if (lineMs <= currentMs) {
        lastLine = line.replace(/^\[[\d:\.]+\]\s*/, '');
      } else {
        break;
      }
    }
  }
  return lastLine;
}

function fmtMs(ms: number) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}