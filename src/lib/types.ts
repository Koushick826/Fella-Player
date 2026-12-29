/**
 * Shared TypeScript types for Fella Player.
 * Centralizes interfaces used across renderer components.
 */

export interface Track {
  track_id: string;
  file_id: string;
  title: string;
  album: string;
  artist: string;
  genre: string;
  duration_ms: number;
  canonical_path: string;
  is_favourite: number;
  play_count?: number;
  last_played?: number;
  user_title?: string;
  user_artist?: string;
  user_album?: string;
  user_genre?: string;
}

export interface QueueItem {
  queue_id: number;
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  position: number;
  state: string;
}

export interface Playlist {
  playlist_id: string;
  name: string;
  created_at: number;
  updated_at: number;
}

export interface PlaylistItem {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  position: number;
}

export interface Lyrics {
  lyrics_id: string;
  track_id: string;
  source: string;
  language: string;
  format: string;
  content_ref: string;
  offset_ms: number;
  last_checked: number;
}

export interface Artwork {
  artwork_id: string;
  track_id: string;
  album_id: string | null;
  source: string;
  local_path: string | null;
  width: number | null;
  height: number | null;
  checksum: string | null;
  provenance: string | null;
  created_at: number;
}

export interface HistoryItem {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  canonical_path: string;
  play_start: number;
  listened_duration_ms: number;
  completed: number;
}

export interface EqBand {
  f: number;
  g: number;
  q: number;
}

export interface EqPreset {
  preset_id: string;
  name: string;
  bands: EqBand[];
  is_builtin: number;
}

export interface AudioDevice {
  device_id: string;
  label: string;
  kind: 'output' | 'input';
  is_selected?: boolean;
}

export type PerfMode = 'Ultra' | 'Balanced' | 'Performance' | 'Reduced Motion';

export interface AppSettings {
  [key: string]: string | number | boolean;
}

export interface LogEntry {
  level: 'info' | 'warn' | 'error';
  message: string;
  context?: string;
  source?: string;
  timestamp: number;
}

export type View =
  | 'library'
  | 'nowplaying'
  | 'playlists'
  | 'favourites'
  | 'history'
  | 'queue'
  | 'lyrics'
  | 'artwork'
  | 'visualizer'
  | 'coverflow'
  | 'karaoke'
  | 'settings';