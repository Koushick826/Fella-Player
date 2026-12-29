import React, { useState, useEffect, useRef, useCallback } from 'react';
import { fellaAPI } from '../lib/api';
import { parseLrc } from '../lib/lrc-parser';

interface KaraokeViewProps {
  trackId: string | null;
  trackTitle: string | null;
  trackArtist: string | null;
  currentTime: number;
  isPlaying: boolean;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function freqToNote(freq: number): string | null {
  if (!freq || freq < 20 || freq > 4000) return null;
  const midi = Math.round(12 * Math.log2(freq / 440) + 69);
  const octave = Math.floor(midi / 12) - 1;
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  return `${note}${octave}`;
}

export default function KaraokeView({ trackId, trackTitle, trackArtist, currentTime, isPlaying }: KaraokeViewProps) {
  const [micAvailable, setMicAvailable] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [pitch, setPitch] = useState<{ frequency: number; volume: number } | null>(null);
  const [segments, setSegments] = useState<any[]>([]);
  const [activeLine, setActiveLine] = useState(-1);
  const [score, setScore] = useState(0);
  const micUnsubscribe = useRef(() => {});
  const rafRef = useRef<number | null>(null);

  // Load lyrics for the track
  useEffect(() => {
    if (!trackId) return;
    fellaAPI.lyricsGet(trackId).then((lrc: any) => {
      if (lrc?.content_ref) {
        try {
          setSegments(parseLrc(lrc.content_ref).segments);
        } catch (e) {
          setSegments([]);
        }
      } else {
        setSegments([]);
      }
    });
  }, [trackId]);

  // Highlight lyrics by current playback time
  useEffect(() => {
    if (!segments.length) {
      setActiveLine(-1);
      return;
    }
    let idx = -1;
    for (let i = 0; i < segments.length; i++) {
      const startMs = segments[i].startMs || 0;
      const endMs = segments[i + 1]?.startMs || startMs + 5000;
      if (currentTime * 1000 >= startMs && currentTime * 1000 < endMs) {
        idx = i;
        break;
      }
    }
    setActiveLine(idx);
  }, [currentTime, segments]);

  // Simple scoring: award points when mic volume is present during an active line
  useEffect(() => {
    if (!micActive || !pitch || activeLine < 0) return;
    const vol = pitch.volume;
    if (vol > 0.15) {
      setScore((s) => s + 1);
    }
  }, [micActive, pitch, activeLine]);

  const handleToggleMic = useCallback(async () => {
    if (micActive) {
      await fellaAPI.micStop();
      micUnsubscribe.current();
      setMicActive(false);
      setPitch(null);
      return;
    }
    try {
      await fellaAPI.micGetUserMedia();
      await fellaAPI.micStart();
      setMicActive(true);
      micUnsubscribe.current = fellaAPI.onMicPitch((p) => {
        setPitch(p);
      });
    } catch (e) {
      console.error('Mic access failed:', e);
      setMicAvailable(false);
    }
  }, [micActive]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      micUnsubscribe.current();
    };
  }, []);

  const note = pitch ? freqToNote(pitch.frequency) : null;
  const barWidth = Math.min(pitch ? pitch.volume * 100 : 0, 1);

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20, height: '100%', overflowY: 'auto', color: '#eaeaea' }}>
      <div>
        <h1 style={{ fontSize: 24, margin: '0 0 8px 0', color: '#fff' }}>Fella Stage — Karaoke</h1>
        <div style={{ color: '#9ca3af', fontSize: 14 }}>
          {trackTitle ? trackTitle : 'No track selected'} · {trackArtist ? trackArtist : ''}
        </div>
      </div>

      {/* Mic control */}
      <div style={{
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${micActive ? 'rgba(34,197,94,0.5)' : 'rgba(255,255,255,0.06)'}`,
        borderRadius: 12,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={handleToggleMic}
            style={{
              padding: '10px 20px',
              borderRadius: 8,
              border: 'none',
              background: micActive ? '#ef4444' : '#22c55e',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 14
            }}
          >
            {micActive ? 'Stop Mic' : 'Start Mic'}
          </button>
          <span style={{ fontSize: 12, color: micActive ? '#86efac' : '#9ca3af' }}>
            {micActive ? 'Listening…' : 'Click to sing along'}
          </span>
        </div>

        {/* Pitch display */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ fontSize: 12, color: '#6b7280', width: 60 }}>Note</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: note ? '#22c55e' : '#9ca3af', minWidth: 60 }}>
            {note || '—'}
          </div>
          <div style={{ fontSize: 12, color: '#6b7280', width: 60 }}>Freq</div>
          <div style={{ fontSize: 16, fontFamily: 'mono', color: '#cbd5e1', minWidth: 60 }}>
            {pitch ? Math.round(pitch.frequency) + ' Hz' : '—'}
          </div>
        </div>

        {/* Volume meter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ fontSize: 12, color: '#6b7280', width: 60 }}>Level</div>
          <div style={{ flex: 1, height: 8, background: 'rgba(255,255,255,0.08)', borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: barWidth * 100 + '%',
                background: `linear-gradient(90deg, #22c55e, #a3e635)`,
                borderRadius: 4,
                transition: 'width 0.1s'
              }}
            />
          </div>
          <div style={{ fontSize: 12, fontFamily: 'mono', color: '#cbd5e1', minWidth: 40 }}>
            {(pitch ? Math.round(pitch.volume * 100) : 0)}%
          </div>
        </div>
      </div>

      {/* Score */}
      <div style={{
        background: 'rgba(59,130,246,0.08)',
        border: '1px solid rgba(59,130,246,0.2)',
        borderRadius: 12,
        padding: 16,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, color: '#6b7280' }}>Karaoke Score</div>
          <div style={{ fontSize: 36, fontWeight: 800, color: '#3b82f6' }}>{score}</div>
        </div>
        <div style={{ fontSize: 12, color: '#9ca3af' }}>Sing during highlighted lines to score</div>
      </div>

      {/* Lyrics */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 8 }}>
        {segments.length === 0 ? (
          <div style={{ padding: 24, color: '#9ca3af', textAlign: 'center' }}>
            No lyrics available for this track. Import a track with an .lrc file or add lyrics first.
          </div>
        ) : (
          segments.map((seg, i) => {
            const isActive = i === activeLine;
            return (
              <div
                key={i}
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: isActive ? 'rgba(59,130,246,0.2)' : 'transparent',
                  color: isActive ? '#3b82f6' : '#9ca3af',
                  fontSize: isActive ? 18 : 15,
                  fontWeight: isActive ? 600 : 400,
                  borderLeft: `4px solid ${isActive ? '#3b82f6' : 'transparent'}`,
                  marginBottom: 4,
                  transition: 'all 0.15s'
                }}
              >
                {seg.text}
              </div>
            );
          })
        )}
      </div>

      <div style={{ fontSize: 11, color: '#6b7280', fontStyle: 'italic' }}>
        Mic input analyzed via Web Audio API in the renderer. Pitch detection is a basic FFT peak —
        for reference only, not a professional scoring system.
      </div>
    </div>
  );
}