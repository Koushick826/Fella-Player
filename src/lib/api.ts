/**
 * Typed API client wrapper around window.fellaAPI.
 * Provides null-safety and TypeScript types for every IPC channel.
 * Single import point for renderers.
 */

import type {
  Track,
  QueueItem,
  Playlist,
  PlaylistItem,
  Lyrics,
  Artwork,
  HistoryItem,
  EqBand,
  EqPreset,
  AudioDevice,
  PerfMode,
  AppSettings,
  LogEntry
} from './types';

declare global {
  interface Window {
    fellaAPI?: FellaAPI;
    fellaEnv?: { isDev: boolean };
  }
}

export interface FellaAPI {
  getVersion: () => Promise<string>;
  quit: () => Promise<void>;
  // Library
  getTracks: () => Promise<Track[]>;
  importFolder: () => Promise<{ imported: number; folders: string[] }>;
  getSetting: (key: string) => Promise<string | undefined>;
  setSetting: (key: string, value: string) => Promise<{ ok: boolean }>;
  // Playback
  playTrack: (src: string) => Promise<{ ok: boolean }>;
  pause: () => Promise<{ ok: boolean }>;
  play: () => Promise<{ ok: boolean }>;
  stop: () => Promise<{ ok: boolean }>;
  seek: (t: number) => Promise<{ ok: boolean }>;
  setVolume: (v: number) => Promise<{ ok: boolean }>;
  toggleMute: () => Promise<{ ok: boolean }>;
  previous: () => Promise<{ ok: boolean; track?: any }>;
  toggle: () => Promise<{ ok: boolean; state?: string }>;
  onPlaybackEvent: (cb: (name: string, payload: any) => void) => () => void;
  // Queue
  queueGet: () => Promise<QueueItem[]>;
  queueAdd: (trackId: string) => Promise<{ ok: boolean; position?: number }>;
  queueRemove: (queueId: number) => Promise<{ ok: boolean }>;
  queueClear: () => Promise<{ ok: boolean }>;
  queueNext: () => Promise<{ ok: boolean; track?: any }>;
  queueReorder: (items: { queueId: number; position: number }[]) => Promise<{ ok: boolean }>;
  // Playlists
  playlistGetAll: () => Promise<Playlist[]>;
  playlistGetItems: (playlistId: string) => Promise<PlaylistItem[]>;
  playlistCreate: (name: string) => Promise<{ ok: boolean; playlistId?: string }>;
  playlistAddTrack: (playlistId: string, trackId: string) => Promise<{ ok: boolean }>;
  playlistRemoveTrack: (playlistId: string, trackId: string) => Promise<{ ok: boolean }>;
  playlistDelete: (playlistId: string) => Promise<{ ok: boolean }>;
  playlistReorder: (playlistId: string, items: { trackId: string; position: number }[]) => Promise<{ ok: boolean }>;
  // Favourites
  favouriteToggle: (trackId: string) => Promise<{ ok: boolean; favourited?: boolean }>;
  favouriteGetAll: () => Promise<Track[]>;
  // History
  historyGet: (limit?: number) => Promise<HistoryItem[]>;
  // Lyrics
  lyricsGet: (trackId: string) => Promise<Lyrics | null>;
  lyricsSetOffset: (trackId: string, offsetMs: number) => Promise<{ ok: boolean }>;
  // Artwork
  artworkGet: (trackId: string) => Promise<Artwork | null>;
  artworkSet: (trackId: string, localPath: string, source: string) => Promise<{ ok: boolean; artworkId?: string }>;
  artworkExtract: (trackId: string, filePath: string) => Promise<{ ok: boolean; artworkId?: string; status?: string }>;
  // Track metadata
  trackUpdate: (trackId: string, updates: Record<string, any>) => Promise<{ ok: boolean }>;
  // Logs
  logsGet: (limit?: number) => Promise<LogEntry[]>;
  // Analyser (visualizer)
  analyserGet: () => Promise<{ frequency: number[]; timeDomain: number[]; timestamp: number }>;
  // Audio devices + EQ (Phase 3)
  audioGetDevices: () => Promise<{ deviceId: string; label: string; kind: string }[] | { error: string }>;
  audioSetOutputDevice: (deviceId: string) => Promise<{ ok: boolean }>;
  audioSetEQBand: (band: number, gain: number) => Promise<{ ok: boolean }>;
  audioSetEQPreset: (preset: string) => Promise<{ ok: boolean }>;
  // Mic / karaoke (Phase 4)
  micGetUserMedia: () => Promise<{ deviceId: string; label: string }>;
  micStart: () => Promise<void>;
  micStop: () => Promise<void>;
  onMicPitch: (cb: (pitch: { frequency: number; volume: number }) => void) => () => void;
  // Generic
  invoke: (channel: string, ...args: any[]) => Promise<any>;
}

const ALLOWED_CHANNELS = new Set([
  'app:get-version', 'app:quit',
  'library:get-tracks', 'library:import-folder', 'library:get-setting', 'library:set-setting',
  'playback:play-track', 'playback:pause', 'playback:play', 'playback:stop',
  'playback:seek', 'playback:set-volume', 'playback:toggle-mute',
  'playback:previous', 'playback:toggle',
  'queue:get', 'queue:add', 'queue:remove', 'queue:clear', 'queue:next', 'queue:reorder',
  'playlist:get-all', 'playlist:get-items', 'playlist:create', 'playlist:add-track',
  'playlist:remove-track', 'playlist:delete', 'playlist:reorder',
  'favourite:toggle', 'favourite:get-all',
  'history:get',
  'lyrics:get', 'lyrics:set-offset',
  'artwork:get', 'artwork:set', 'artwork:extract',
  'track:update',
  'logs:get',
  'logs:clear',
  'analyser:get'
]);

function fella(): FellaAPI | null {
  return (window as any).fellaAPI || null;
}

export const fellaAPI: FellaAPI = {
  getVersion: () => fella()?.getVersion?.() ?? Promise.resolve('1.0.0'),
  quit: () => fella()?.quit?.() ?? Promise.resolve(),
  getTracks: () => fella()?.getTracks?.() ?? Promise.resolve([]),
  importFolder: () => fella()?.importFolder?.() ?? Promise.resolve({ imported: 0, folders: [] }),
  getSetting: (key) => fella()?.getSetting?.(key) ?? Promise.resolve(undefined),
  setSetting: (key, value) => fella()?.setSetting?.(key, value) ?? Promise.resolve({ ok: true }),
  playTrack: (src) => fella()?.playTrack?.(src) ?? Promise.resolve({ ok: false }),
  pause: () => fella()?.pause?.() ?? Promise.resolve({ ok: false }),
  play: () => fella()?.play?.() ?? Promise.resolve({ ok: false }),
  stop: () => fella()?.stop?.() ?? Promise.resolve({ ok: false }),
  seek: (t) => fella()?.seek?.(t) ?? Promise.resolve({ ok: false }),
  setVolume: (v) => fella()?.setVolume?.(v) ?? Promise.resolve({ ok: false }),
  toggleMute: () => fella()?.toggleMute?.() ?? Promise.resolve({ ok: false }),
  previous: () => fella()?.playbackPrevious?.() ?? Promise.resolve({ ok: false }),
  toggle: () => fella()?.playbackToggle?.() ?? Promise.resolve({ ok: false }),
  onPlaybackEvent: (cb) => {
    const sub = fella()?.onPlaybackEvent?.(cb);
    return () => sub?.();
  },
  queueGet: () => fella()?.queueGet?.() ?? Promise.resolve([]),
  queueAdd: (trackId) => fella()?.queueAdd?.(trackId) ?? Promise.resolve({ ok: false }),
  queueRemove: (queueId) => fella()?.queueRemove?.(queueId) ?? Promise.resolve({ ok: false }),
  queueClear: () => fella()?.queueClear?.() ?? Promise.resolve({ ok: false }),
  queueNext: () => fella()?.queueNext?.() ?? Promise.resolve({ ok: false }),
  queueReorder: (items) => fella()?.queueReorder?.(items) ?? Promise.resolve({ ok: false }),
  playlistGetAll: () => fella()?.playlistGetAll?.() ?? Promise.resolve([]),
  playlistGetItems: (playlistId) => fella()?.playlistGetItems?.(playlistId) ?? Promise.resolve([]),
  playlistCreate: (name) => fella()?.playlistCreate?.(name) ?? Promise.resolve({ ok: false }),
  playlistAddTrack: (playlistId, trackId) => fella()?.playlistAddTrack?.(playlistId, trackId) ?? Promise.resolve({ ok: false }),
  playlistRemoveTrack: (playlistId, trackId) => fella()?.playlistRemoveTrack?.(playlistId, trackId) ?? Promise.resolve({ ok: false }),
  playlistDelete: (playlistId) => fella()?.playlistDelete?.(playlistId) ?? Promise.resolve({ ok: false }),
  playlistReorder: (playlistId, items) => fella()?.playlistReorder?.(playlistId, items) ?? Promise.resolve({ ok: false }),
  favouriteToggle: (trackId) => fella()?.favouriteToggle?.(trackId) ?? Promise.resolve({ ok: false }),
  favouriteGetAll: () => fella()?.favouriteGetAll?.() ?? Promise.resolve([]),
  historyGet: (limit) => fella()?.historyGet?.(limit) ?? Promise.resolve([]),
  lyricsGet: (trackId) => fella()?.lyricsGet?.(trackId) ?? Promise.resolve(null),
  lyricsSetOffset: (trackId, offsetMs) => fella()?.lyricsSetOffset?.(trackId, offsetMs) ?? Promise.resolve({ ok: false }),
  artworkGet: (trackId) => fella()?.artworkGet?.(trackId) ?? Promise.resolve(null),
  artworkSet: (trackId, localPath, source) => fella()?.artworkSet?.(trackId, localPath, source) ?? Promise.resolve({ ok: false }),
  artworkExtract: (trackId, filePath) => fella()?.artworkExtract?.(trackId, filePath) ?? Promise.resolve({ ok: false }),
  trackUpdate: (trackId, updates) => fella()?.trackUpdate?.(trackId, updates) ?? Promise.resolve({ ok: false }),
  logsGet: (limit) => fella()?.logsGet?.(limit) ?? Promise.resolve([]),
  analyserGet: () => fella()?.analyserGet?.() ?? Promise.resolve({ frequency: [], timeDomain: [], timestamp: 0 }),
  audioGetDevices: () => fella()?.audioGetDevices?.() ?? Promise.resolve([]),
  audioSetOutputDevice: (deviceId) => fella()?.audioSetOutputDevice?.(deviceId) ?? Promise.resolve({ ok: false }),
  audioSetEQBand: (band, gain) => fella()?.audioSetEQBand?.(band, gain) ?? Promise.resolve({ ok: false }),
  audioSetEQPreset: (preset) => fella()?.audioSetEQPreset?.(preset) ?? Promise.resolve({ ok: false }),
  micGetUserMedia: () => fella()?.micGetUserMedia?.() ?? Promise.resolve({ deviceId: '', label: '' }),
  micStart: () => fella()?.micStart?.() ?? Promise.resolve(),
  micStop: () => fella()?.micStop?.() ?? Promise.resolve(),
  onMicPitch: (cb) => {
    const sub = fella()?.onMicPitch?.(cb);
    return () => sub?.();
  },
  invoke: (channel, ...args) => {
    if (!ALLOWED_CHANNELS.has(channel)) {
      throw new Error(`IPC channel not allowed: ${channel}`);
    }
    return fella()?.invoke?.(channel, ...args) ?? Promise.reject(new Error('fellaAPI not available'));
  }
};

export default fellaAPI;