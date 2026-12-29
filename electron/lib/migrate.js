'use strict';

/**
 * Versioned SQLite migration runner for Fella Player.
 *
 * Each migration runs inside a transaction, checks meta.schema_version before
 * applying, uses ALTER TABLE for column additions and CREATE TABLE IF NOT EXISTS
 * for new tables, then updates meta.schema_version to the new version. Migrations
 * are idempotent and run on openDatabase().
 *
 * Schema versions:
 *   v1 — baseline (already in electron/lib/db.js initSchema)
 *   v2 — user metadata overrides + play tracking on track table
 *   v3 — EQ presets, device selection flags, visual settings defaults
 *   v4 — karaoke sessions + pitch/timing analysis tables
 *   v5 — cloud sync + account + leaderboard scaffolding (disabled adapters)
 *   v6 — AI features scaffolding (disabled adapters)
 */

const MIGRATIONS = [
  {
    version: 2,
    description: 'Add user metadata overrides + play tracking to track table',
    up: (db) => {
      db.exec(`
        ALTER TABLE track ADD COLUMN user_title TEXT;
        ALTER TABLE track ADD COLUMN user_artist TEXT;
        ALTER TABLE track ADD COLUMN user_album TEXT;
        ALTER TABLE track ADD COLUMN user_genre TEXT;
        ALTER TABLE track ADD COLUMN play_count INTEGER DEFAULT 0;
        ALTER TABLE track ADD COLUMN last_played INTEGER;
        CREATE INDEX IF NOT EXISTS idx_track_play_count ON track(play_count);
        CREATE INDEX IF NOT EXISTS idx_track_last_played ON track(last_played);
        UPDATE meta SET value = '2' WHERE key = 'schema_version';
      `);
    }
  },
  {
    version: 3,
    description: 'EQ presets, device selection flags, visual settings defaults',
    up: (db) => {
      const now = Date.now();
      db.exec(`
        CREATE TABLE IF NOT EXISTS eq_preset (
          preset_id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          bands TEXT NOT NULL,
          is_builtin INTEGER DEFAULT 0,
          created_at INTEGER
        );
        ALTER TABLE audio_device_preference ADD COLUMN is_selected_output INTEGER DEFAULT 0;
        ALTER TABLE audio_device_preference ADD COLUMN is_selected_input INTEGER DEFAULT 0;
        INSERT OR IGNORE INTO eq_preset(preset_id, name, bands, is_builtin, created_at) VALUES
          ('flat', 'Flat', '[{"f":100,"g":0,"q":1}]', 1, ${now});
        INSERT OR IGNORE INTO eq_preset(preset_id, name, bands, is_builtin, created_at) VALUES
          ('bass', 'Bass Boost', '[{"f":60,"g":6,"q":1},{"f":250,"g":4,"q":1}]', 1, ${now});
        INSERT OR IGNORE INTO eq_preset(preset_id, name, bands, is_builtin, created_at) VALUES
          ('vocal', 'Vocal', '[{"f":1000,"g":3,"q":1},{"f":3000,"g":2,"q":1}]', 1, ${now});
        INSERT OR IGNORE INTO eq_preset(preset_id, name, bands, is_builtin, created_at) VALUES
          ('classical', 'Classical', '[{"f":250,"g":-2,"q":1},{"f":4000,"g":2,"q":1}]', 1, ${now});
        INSERT OR IGNORE INTO app_settings(key, value, updated_at) VALUES
          ('visual.perf_mode', 'balanced', ${now}),
          ('visual.visualizer', 'spectrum', ${now});
        UPDATE meta SET value = '3' WHERE key = 'schema_version';
      `);
    }
  },
  {
    version: 4,
    description: 'Karaoke sessions + pitch/timing analysis tables',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS karaoke_session (
          session_id TEXT PRIMARY KEY,
          track_id TEXT REFERENCES track(track_id),
          started_at INTEGER,
          ended_at INTEGER,
          score INTEGER,
          accuracy REAL,
          created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS pitch_analysis (
          analysis_id TEXT PRIMARY KEY,
          track_id TEXT REFERENCES track(track_id),
          detected_key TEXT,
          bpm REAL,
          confidence REAL,
          created_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_karaoke_track ON karaoke_session(track_id);
        CREATE INDEX IF NOT EXISTS idx_pitch_track ON pitch_analysis(track_id);
        UPDATE meta SET value = '4' WHERE key = 'schema_version';
      `);
    }
  },
  {
    version: 5,
    description: 'Cloud sync + account + leaderboard scaffolding (disabled adapters)',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS cloud_sync (
          sync_id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          last_sync INTEGER,
          status TEXT DEFAULT 'pending',
          updated_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS account (
          account_id TEXT PRIMARY KEY,
          provider TEXT NOT NULL,
          encrypted_token TEXT,
          created_at INTEGER,
          updated_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS leaderboard_entry (
          entry_id TEXT PRIMARY KEY,
          competition_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          score INTEGER NOT NULL,
          rank INTEGER,
          created_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_cloud_sync_entity ON cloud_sync(entity_type, entity_id);
        CREATE INDEX IF NOT EXISTS idx_leaderboard_comp ON leaderboard_entry(competition_id, score DESC);
        UPDATE meta SET value = '5' WHERE key = 'schema_version';
      `);
    }
  },
  {
    version: 6,
    description: 'AI features scaffolding (disabled adapters)',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS ai_generation (
          generation_id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          prompt TEXT,
          result_ref TEXT,
          created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS embedding_cache (
          cache_id TEXT PRIMARY KEY,
          content_hash TEXT NOT NULL UNIQUE,
          vector_ref TEXT,
          created_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_ai_type ON ai_generation(type);
        UPDATE meta SET value = '6' WHERE key = 'schema_version';
      `);
    }
  }
];

const TARGET_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/**
 * Apply all pending migrations to the given database in order.
 * Runs inside a transaction per migration. Throws on failure so the caller
 * can roll back. Idempotent — already-applied migrations are skipped.
 */
function runMigrations(database) {
  const current = getSchemaVersion(database);
  if (current >= TARGET_VERSION) return { applied: [], current };

  const applied = [];
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    const done = database.prepare(
      `SELECT 1 FROM meta WHERE key = 'schema_version' AND value = ?`
    ).get(String(migration.version));
    if (done) continue;

    const tx = database.transaction(() => {
      migration.up(database);
      database.prepare(
        `UPDATE meta SET value = ? WHERE key = 'schema_version'`
      ).run(String(migration.version));
    });
    tx();
    applied.push({ version: migration.version, description: migration.description });
  }

  return { applied, current: getSchemaVersion(database) };
}

/**
 * Read the current schema version from meta.
 */
function getSchemaVersion(database) {
  const row = database.prepare('SELECT value FROM meta WHERE key = ?').get('schema_version');
  return row ? Number(row.value) : 0;
}

/**
 * Rollback: not supported for SQLite ALTER-based migrations. Provided for
 * API compatibility; returns a clear message.
 */
function rollback() {
  return { ok: false, reason: 'SQLite ALTER-based migrations are not rollback-able; restore from backup instead.' };
}

module.exports = {
  runMigrations,
  getSchemaVersion,
  rollback,
  MIGRATIONS,
  TARGET_VERSION
};