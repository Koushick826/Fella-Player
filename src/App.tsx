import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import LibraryView from './components/LibraryView';
import NowPlaying from './components/NowPlaying';
import PlayerDock from './components/PlayerDock';
import SettingsView from './components/SettingsView';
import QueueView from './components/QueueView';
import PlaylistView from './components/PlaylistView';
import FavouritesView from './components/FavouritesView';
import HistoryView from './components/HistoryView';
import LyricsView from './components/LyricsView';
import ArtworkView from './components/ArtworkView';
import Visualizer from './components/Visualizer';
import Coverflow from './components/Coverflow';
import AlbumArt3D from './components/AlbumArt3D';
import PerfModeToggle from './components/PerfModeToggle';
import KaraokeView from './components/KaraokeView';
import type { PerfMode } from './lib/types';

type View = 'library' | 'nowplaying' | 'playlists' | 'favourites' | 'history' | 'queue' | 'lyrics' | 'artwork' | 'visualizer' | 'coverflow' | 'karaoke' | 'settings';

interface Track {
  track_id: string;
  file_id: string;
  title: string;
  album: string;
  artist: string;
  genre: string;
  duration_ms: number;
  canonical_path: string;
  is_favourite: number;
}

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

function App() {
  const fella = (window as any).fellaAPI;

  const [view, setView] = useState<View>('library');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  const [lyricsTrackId, setLyricsTrackId] = useState<string | null>(null);
  const [artworkTrackId, setArtworkTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
const [perfMode, setPerfMode] = useState<PerfMode>('Balanced');

  const loadTracks = useCallback(async () => {
    if (!fella?.getTracks) return;
    try {
      const data = (await fella.getTracks()) || [];
      setTracks(data);
    } catch (err) {
      console.error('Failed to load tracks', err);
    }
  }, [fella]);

  const loadQueue = useCallback(async () => {
    if (!fella?.queueGet) return;
    try {
      const data = (await fella.queueGet()) || [];
      setQueue(data);
    } catch (err) {
      console.error('Failed to load queue', err);
    }
  }, [fella]);

  const loadFavourites = useCallback(async () => {
    if (!fella?.favouriteGetAll) return;
    try {
      const data = (await fella.favouriteGetAll()) || [];
      setFavouriteIds(new Set(data.map((d: any) => d.track_id)));
    } catch (err) {
      console.error('Failed to load favourites', err);
    }
  }, [fella]);

  useEffect(() => {
    loadTracks();
    loadQueue();
    loadFavourites();
  }, [loadTracks, loadQueue, loadFavourites]);

  useEffect(() => {
    let cancelled = false;
    fella?.getSetting?.('visual.perf_mode').then((val: string | undefined) => {
      if (!cancelled && val && ['Ultra', 'Balanced', 'Performance', 'Reduced Motion'].includes(val)) {
        setPerfMode(val as PerfMode);
      }
    });
    return () => { cancelled = true; };
  }, [fella]);

  useEffect(() => {
    if (!fella?.onPlaybackEvent) return;
    const unsub = fella.onPlaybackEvent((name: string, payload: any) => {
      if (name === 'timeupdate') setCurrentTime((payload && payload.currentTime) || 0);
      if (name === 'durationchange') setDuration((payload && payload.duration) || 0);
      if (name === 'play') setIsPlaying(true);
      if (name === 'pause') setIsPlaying(false);
      if (name === 'ended') {
        setIsPlaying(false);
        fella?.queueNext?.().then((res: any) => {
          if (res?.ok && res.track) {
            const t: Track = {
              track_id: res.track.track_id,
              file_id: res.track.file_id,
              title: res.track.title,
              album: res.track.album,
              artist: res.track.artist,
              genre: res.track.genre,
              duration_ms: res.track.duration_ms,
              canonical_path: res.track.canonical_path,
              is_favourite: res.track.is_favourite
            };
            setCurrentTrack(t);
            setIsPlaying(true);
            loadTracks();
            loadQueue();
            loadFavourites();
          }
        });
      }
      if (name === 'error') console.error('Audio error:', payload);
    });
    return () => unsub?.();
  }, [fella, loadTracks, loadQueue, loadFavourites]);

  const handleImport = async () => {
    await fella?.importFolder?.();
    await loadTracks();
  };

  const handlePlay = (t: Track) => {
    setCurrentTrack(t);
    setIsPlaying(true);
    fella?.playTrack(t.canonical_path);
    // Add to queue if not already
    if (!queue.some((q) => q.track_id === t.track_id)) {
      fella?.queueAdd(t.track_id);
      loadQueue();
    }
  };

  const handleQueueAdd = (trackId: string) => {
    fella?.queueAdd(trackId);
    loadQueue();
  };

  const handleQueueRemove = (queueId: number) => {
    fella?.queueRemove(queueId);
    loadQueue();
  };

  const handleQueueClear = () => {
    fella?.queueClear();
    setQueue([]);
  };

  const handleQueueNext = () => {
    fella?.queueNext?.().then((res: any) => {
      if (res?.ok && res.track) {
        const t: Track = {
          track_id: res.track.track_id,
          file_id: res.track.file_id,
          title: res.track.title,
          album: res.track.album,
          artist: res.track.artist,
          genre: res.track.genre,
          duration_ms: res.track.duration_ms,
          canonical_path: res.track.canonical_path,
          is_favourite: res.track.is_favourite
        };
        setCurrentTrack(t);
        setIsPlaying(true);
        loadTracks();
        loadQueue();
        loadFavourites();
      }
    });
  };

  const handlePlayPause = () => {
    if (isPlaying) fella?.pause(); else fella?.play();
    setIsPlaying(!isPlaying);
  };

  const handleStop = () => {
    fella?.stop();
    setIsPlaying(false);
  };

  const handleSeek = (t: number) => {
    fella?.seek(t);
    setCurrentTime(t);
  };

  const handleSetVolume = (v: number) => {
    fella?.setVolume(v);
    setVolume(v);
  };

  const handleToggleMute = () => {
    fella?.toggleMute();
  };

  const handleToggleFavourite = (trackId: string) => {
    fella?.favouriteToggle?.(trackId);
    setFavouriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId); else next.add(trackId);
      return next;
    });
    loadTracks();
    loadFavourites();
  };

  const handleSetArtwork = (trackId: string, localPath: string, source: string) => {
    fella?.artworkSet?.(trackId, localPath, source);
    loadTracks();
  };

  const handleExtractArtwork = (trackId: string, filePath: string) => {
    fella?.artworkExtract?.(trackId, filePath);
    loadTracks();
  };

  const handleSetLyricsOffset = (trackId: string, offsetMs: number) => {
    fella?.lyricsSetOffset?.(trackId, offsetMs);
    loadTracks();
  };

  const openLyrics = (trackId: string) => {
    setLyricsTrackId(trackId);
    setView('lyrics');
  };

  const openArtwork = (trackId: string) => {
    setArtworkTrackId(trackId);
    setView('artwork');
  };

  const isFavourite = (trackId: string) => favouriteIds.has(trackId);

  const nowPlayingTrack = currentTrack ? { ...currentTrack, is_favourite: isFavourite(currentTrack.track_id) ? 1 : 0 } : null;

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', height: '100vh', background: '#0b0c10', color: '#eaeaea', display: 'flex', overflow: 'hidden' }}>
      <Sidebar view={view} onSelect={setView} />
      <main style={{ flex: 1, overflowY: 'auto', position: 'relative' }}>
        {view === 'library' && (
          <LibraryView
            tracks={tracks}
            onImport={handleImport}
            onPlay={handlePlay}
            onToggleFavourite={handleToggleFavourite}
            isFavourite={isFavourite}
          />
        )}
        {view === 'nowplaying' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 24 }}>
            <NowPlaying
              track={nowPlayingTrack}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
            />
            <div style={{ display: 'flex', gap: 16, justifyContent: 'center', alignItems: 'center', flex: 1, minHeight: 300 }}>
              <AlbumArt3D trackId={currentTrack?.track_id || null} perfMode={perfMode} />
              <PerfModeToggle mode={perfMode} onChange={setPerfMode} />
            </div>
          </div>
        )}
        {view === 'playlists' && (
          <PlaylistView tracks={tracks} onPlay={handlePlay} />
        )}
        {view === 'favourites' && (
          <FavouritesView
            onPlay={handlePlay}
            onToggleFavourite={handleToggleFavourite}
          />
        )}
        {view === 'history' && <HistoryView onPlay={handlePlay} />}
        {view === 'queue' && (
          <QueueView
            currentTrackId={currentTrack?.track_id || null}
            isPlaying={isPlaying}
            onPlay={(item) => {
              const t = tracks.find((tr) => tr.track_id === item.track_id);
              if (t) handlePlay(t);
            }}
            onRemove={handleQueueRemove}
            onClear={handleQueueClear}
            onNext={handleQueueNext}
          />
        )}
        {view === 'visualizer' && (
          <Visualizer perfMode={perfMode} onPerfModeChange={setPerfMode} />
        )}
        {view === 'coverflow' && (
          <Coverflow perfMode={perfMode} />
        )}
        {view === 'karaoke' && (
          <KaraokeView
            trackId={currentTrack?.track_id || null}
            trackTitle={currentTrack?.title || null}
            trackArtist={currentTrack?.artist || null}
            currentTime={currentTime}
            isPlaying={isPlaying}
          />
        )}
        {view === 'settings' && <SettingsView />}
      </main>
      <PlayerDock
        track={nowPlayingTrack ? { title: nowPlayingTrack.title, artist: nowPlayingTrack.artist } : null}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        onPlayPause={handlePlayPause}
        onStop={handleStop}
        onSeek={handleSeek}
        onSetVolume={handleSetVolume}
        onQueueAdd={() => currentTrack && handleQueueAdd(currentTrack.track_id)}
        onQueueNext={handleQueueNext}
      />
    </div>
  );
}

export default App;