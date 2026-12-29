import React, { useState, useEffect, useCallback } from 'react';
import { parseLrc, getHighlightIndex } from '../lib/lrc-parser';

interface LyricsViewProps {
  trackId: string | null;
  currentTime: number;
  isPlaying: boolean;
  onSetOffset: (trackId: string, offsetMs: number) => void;
  onPlay?: (t: any) => void;
}

export default function LyricsView({ trackId, currentTime, isPlaying, onSetOffset, onPlay }: LyricsViewProps) {
  const fella = (window as any).fellaAPI;
  const [lyrics, setLyrics] = useState<{ content: string; offset_ms: number } | null>(null);
  const [parsed, setParsed] = useState<{ lines: { startMs: number; endMs: number; text: string }[]; durationMs: number } | null>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const [highlightIdx, setHighlightIdx] = useState(-1);

  const loadLyrics = useCallback(async () => {
    if (!trackId || !fella?.lyricsGet) return;
    try {
      const lyr = await fella.lyricsGet(trackId);
      if (lyr?.content_ref) {
        setLyrics({ content: lyr.content_ref, offset_ms: lyr.offset_ms || 0 });
        setOffsetMs(lyr.offset_ms || 0);
        const parsed = parseLrc(lyr.content_ref, lyr.offset_ms || 0);
        setParsed(parsed);
      } else {
        setLyrics(null);
        setParsed(null);
      }
    } catch (e) {
      setLyrics(null);
      setParsed(null);
    }
  }, [trackId, fella]);

  useEffect(() => {
    loadLyrics();
  }, [loadLyrics]);

  // Update highlight on timeupdate while playing
  useEffect(() => {
    if (!parsed?.lines) return;
    const idx = getHighlightIndex(parsed.lines, currentTime, offsetMs);
    setHighlightIdx(idx);
  }, [currentTime, parsed, offsetMs]);

  const handleOffsetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setOffsetMs(v);
    if (trackId && fella?.lyricsSetOffset) {
      fella.lyricsSetOffset(trackId, v);
    }
    const reparsed = parseLrc(lyrics?.content || '', v);
    setParsed(reparsed);
  };

  if (!lyrics || !parsed) {
    return (
      <div style={{ padding: 24, color: '#6b7280', textAlign: 'center', paddingTop: 60 }}>
        No lyrics for this track.
      </div>
    );
  }

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Lyrics</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#9ca3af' }}>Offset (ms)</span>
          <input
            type="number"
            value={offsetMs}
            onChange={handleOffsetChange}
            style={{ width: 70, padding: '4px 8px', borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.06)', color: '#eaeaea', fontSize: 12 }}
          />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', paddingRight: 8, scrollBehavior: 'smooth' }}>
        {parsed.lines.map((line, i) => (
          <div
            key={i}
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              color: highlightIdx === i ? '#fff' : '#6b7280',
              fontSize: highlightIdx === i ? 17 : 14,
              fontWeight: highlightIdx === i ? 600 : 400,
              background: highlightIdx === i ? 'rgba(59,130,246,0.2)' : 'transparent',
              marginBottom: 6,
              textAlign: 'center',
              transition: 'all 0.15s'
            }}
          >
            {line.text || '♪'}
          </div>
        ))}
        {parsed.lines.length === 0 && (
          <div style={{ color: '#9ca3af', textAlign: 'center', paddingTop: 40 }}>No timed lyrics found.</div>
        )}
      </div>

      <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', marginBottom: 12 }}>
        Source: {lyrics.source === 'local-lrc' ? 'Local LRC (manual offset)' : lyrics.source}
      </div>
    </div>
  );
}