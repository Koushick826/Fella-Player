'use strict';

const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');
const { runMigrations, getSchemaVersion: getSchemaVersionFromDb } = require('./migrate');

const DB_NAME = 'library.db';
const SCHEMA_VERSION = 6;

let db = null;

function getDbPath() {
  return path.join(app.getPath('userData'), DB_NAME);
}

function openDatabase() {
  if (db) return db;
  db = new Database(getDbPath());
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema(db);
  runMigrations(db);
  return db;
}

function getDatabase() {
  if (!db) throw new Error('Database not opened. Call openDatabase() first.');
  return db;
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

function initSchema(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    INSERT OR IGNORE INTO meta(key, value) VALUES ('schema_version', '1');

    -- TrackFile: the scanned file on disk
    CREATE TABLE IF NOT EXISTS track_file (
      file_id TEXT PRIMARY KEY,
      canonical_path TEXT NOT NULL UNIQUE,
      size INTEGER,
      modified_at INTEGER,
      duration_ms INTEGER,
      codec TEXT,
      bitrate INTEGER,
      sample_rate INTEGER,
      channels INTEGER,
      file_hash TEXT,
      scan_state TEXT DEFAULT 'scanned', -- scanned, error, skipped
      error_message TEXT,
      scanned_at INTEGER
    );

    -- Track: user-visible metadata (may override file metadata)
    CREATE TABLE IF NOT EXISTS track (
      track_id TEXT PRIMARY KEY,
      file_id TEXT NOT NULL REFERENCES track_file(file_id) ON DELETE CASCADE,
      title TEXT,
      album TEXT,
      artist TEXT,
      album_artist TEXT,
      genre TEXT,
      year INTEGER,
      track_number INTEGER,
      disc_number INTEGER,
      rating INTEGER,
      is_favourite INTEGER DEFAULT 0,
      user_edited INTEGER DEFAULT 0, -- 1 if user manually overridden metadata
      canonical_recording_id TEXT,
      updated_at INTEGER,
      created_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_track_file ON track(file_id);
    CREATE INDEX IF NOT EXISTS idx_track_artist ON track(artist);
    CREATE INDEX IF NOT EXISTS idx_track_album ON track(album);
    CREATE INDEX IF NOT EXISTS idx_track_genre ON track(genre);

    -- Artist / Album / Genre (normalized entities)
    CREATE TABLE IF NOT EXISTS artist (
      artist_id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS album (
      album_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      artist_id TEXT REFERENCES artist(artist_id)
    );
    CREATE TABLE IF NOT EXISTS genre (
      genre_id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );

    -- Artwork
    CREATE TABLE IF NOT EXISTS artwork (
      artwork_id TEXT PRIMARY KEY,
      track_id TEXT REFERENCES track(track_id),
      album_id TEXT REFERENCES album(album_id),
      source TEXT, -- embedded, folder, provider
      local_path TEXT,
      width INTEGER,
      height INTEGER,
      checksum TEXT,
      provenance TEXT,
      created_at INTEGER
    );

    -- Lyrics
    CREATE TABLE IF NOT EXISTS lyrics (
      lyrics_id TEXT PRIMARY KEY,
      track_id TEXT REFERENCES track(track_id),
      source TEXT, -- embedded, local-lrc, online-provider, user-edited
      language TEXT,
      format TEXT, -- plain, lrc, word-timed
      content_ref TEXT, -- inline text or cache reference
      offset_ms INTEGER DEFAULT 0,
      licence TEXT,
      last_checked INTEGER
    );

    -- Playlist
    CREATE TABLE IF NOT EXISTS playlist (
      playlist_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at INTEGER,
      updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS playlist_item (
      playlist_id TEXT NOT NULL REFERENCES playlist(playlist_id) ON DELETE CASCADE,
      track_id TEXT NOT NULL REFERENCES track(track_id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      added_at INTEGER,
      PRIMARY KEY (playlist_id, position)
    );
    CREATE INDEX IF NOT EXISTS idx_playlist_item_track ON playlist_item(track_id);

    -- Queue
    CREATE TABLE IF NOT EXISTS queue_item (
      queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
      track_id TEXT NOT NULL REFERENCES track(track_id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      origin TEXT, -- library, playlist, import
      state TEXT DEFAULT 'pending', -- pending, playing, played, skipped
      added_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_queue_position ON queue_item(position);

    -- Playback history
    CREATE TABLE IF NOT EXISTS playback_history (
      history_id INTEGER PRIMARY KEY AUTOINCREMENT,
      track_id TEXT REFERENCES track(track_id),
      file_id TEXT REFERENCES track_file(file_id),
      play_start INTEGER,
      play_end INTEGER,
      listened_duration_ms INTEGER,
      completed INTEGER DEFAULT 0
    );

    -- Favourites / ratings / user overrides
    CREATE TABLE IF NOT EXISTS favourite (
      track_id TEXT PRIMARY KEY REFERENCES track(track_id) ON DELETE CASCADE,
      created_at INTEGER
    );

    -- Audio device preferences
    CREATE TABLE IF NOT EXISTS audio_device_preference (
      device_id TEXT PRIMARY KEY,
      label TEXT,
      kind TEXT, -- output, input
      is_default INTEGER DEFAULT 0
    );

    -- App settings (versioned key/value)
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at INTEGER
    );

    -- Provider cache entries
    CREATE TABLE IF NOT EXISTS cache_entry (
      cache_key TEXT PRIMARY KEY,
      provider TEXT,
      resource_type TEXT,
      expiry INTEGER,
      size INTEGER,
      rights_policy TEXT,
      created_at INTEGER
    );
  `);
}

// ---- Migration helpers ----
function getMeta(key) {
  const row = getDatabase().prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? row.value : null;
}

function setMeta(key, value) {
  getDatabase()
    .prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run(key, value);
}

function getSchemaVersion() {
  return Number(getMeta('schema_version') || 0);
}

function setSchemaVersion(version) {
  setMeta('schema_version', String(version));
}

module.exports = {
  openDatabase,
  getDatabase,
  closeDatabase,
  getDbPath,
  getSchemaVersion,
  setSchemaVersion,
  runMigrations,
  SCHEMA_VERSION
};

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]