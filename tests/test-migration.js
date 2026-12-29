/**
 * Migration test (standalone, no Electron).
 * Validates the versioned migration runner in electron/lib/migrate.js:
 *   - Schema starts at v1 (baseline in db.js initSchema)
 *   - Migrations 2->6 apply in order
 *   - Idempotent: re-running does not re-apply
 *   - Rollback returns clear "not supported" message
 * Throwaway test script (not part of the shipped app).
 */

const path = require('path');
const { runMigrations, getSchemaVersion, rollback, MIGRATIONS, TARGET_VERSION } = require('../electron/lib/migrate');
const Database = require('better-sqlite3');

// Build a fresh in-memory DB with the v1 baseline schema (same as db.js initSchema)
const db = new Database(':memory:');
db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  INSERT OR IGNORE INTO meta(key, value) VALUES ('schema_version', '1');
  CREATE TABLE IF NOT EXISTS track_file (
    file_id TEXT PRIMARY KEY,
    canonical_path TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS track (
    track_id TEXT PRIMARY KEY,
    file_id TEXT NOT NULL REFERENCES track_file(file_id),
    title TEXT,
    artist TEXT,
    album TEXT,
    genre TEXT,
    duration_ms INTEGER,
    canonical_path TEXT,
    is_favourite INTEGER DEFAULT 0,
    updated_at INTEGER,
    created_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS artwork (
    artwork_id TEXT PRIMARY KEY,
    track_id TEXT REFERENCES track(track_id),
    source TEXT,
    local_path TEXT,
    created_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS lyrics (
    lyrics_id TEXT PRIMARY KEY,
    track_id TEXT REFERENCES track(track_id),
    source TEXT,
    format TEXT,
    content_ref TEXT,
    offset_ms INTEGER DEFAULT 0,
    last_checked INTEGER
  );
  CREATE TABLE IF NOT EXISTS playlist (
    playlist_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at INTEGER,
    updated_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS playlist_item (
    playlist_id TEXT NOT NULL REFERENCES playlist(playlist_id),
    track_id TEXT NOT NULL REFERENCES track(track_id),
    position INTEGER NOT NULL,
    added_at INTEGER,
    PRIMARY KEY (playlist_id, position)
  );
  CREATE TABLE IF NOT EXISTS queue_item (
    queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id TEXT NOT NULL REFERENCES track(track_id),
    position INTEGER NOT NULL,
    origin TEXT,
    state TEXT DEFAULT 'pending',
    added_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS playback_history (
    history_id INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id TEXT REFERENCES track(track_id),
    file_id TEXT REFERENCES track_file(file_id),
    play_start INTEGER,
    play_end INTEGER,
    listened_duration_ms INTEGER,
    completed INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS favourite (
    track_id TEXT PRIMARY KEY REFERENCES track(track_id),
    created_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS audio_device_preference (
    device_id TEXT PRIMARY KEY,
    label TEXT,
    kind TEXT,
    is_default INTEGER DEFAULT 0
  );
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

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
    console.log('  PASS:', msg);
  } else {
    failed++;
    console.error('  FAIL:', msg);
  }
}

// 1. Initial schema version is 1
const v1 = getSchemaVersion(db);
assert(v1 === 1, `Initial schema version is 1 (got ${v1})`);

// 2. Run migrations -> should apply v2..v6
const result = runMigrations(db);
assert(result.applied.length === 5, `Applied 5 migrations (got ${result.applied.length})`);
assert(result.current === TARGET_VERSION, `Final version is ${TARGET_VERSION} (got ${result.current})`);

// 3. Verify each migration version applied
for (const m of result.applied) {
  assert(m.version >= 2 && m.version <= 6, `Migration v${m.version} applied: ${m.description}`);
}

// 4. Idempotent: re-running applies nothing
const result2 = runMigrations(db);
assert(result2.applied.length === 0, 'Re-run applies 0 migrations (idempotent)');
assert(result2.current === TARGET_VERSION, `Version still ${TARGET_VERSION} after re-run`);

// 5. Verify v2 columns exist
const v2cols = db.prepare(`PRAGMA table_info(track)`).all().map(r => r.name);
assert(v2cols.includes('user_title'), 'v2: track.user_title column exists');
assert(v2cols.includes('user_artist'), 'v2: track.user_artist column exists');
assert(v2cols.includes('play_count'), 'v2: track.play_count column exists');
assert(v2cols.includes('last_played'), 'v2: track.last_played column exists');

// 6. Verify v3 tables exist
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='eq_preset'`).get() !== undefined, 'v3: eq_preset table exists');

// 7. Verify v4 tables exist
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='karaoke_session'`).get() !== undefined, 'v4: karaoke_session table exists');
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='pitch_analysis'`).get() !== undefined, 'v4: pitch_analysis table exists');

// 8. Verify v5 tables exist
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='cloud_sync'`).get() !== undefined, 'v5: cloud_sync table exists');
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='account'`).get() !== undefined, 'v5: account table exists');
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='leaderboard_entry'`).get() !== undefined, 'v5: leaderboard_entry table exists');

// 9. Verify v6 tables exist
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='ai_generation'`).get() !== undefined, 'v6: ai_generation table exists');
assert(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='embedding_cache'`).get() !== undefined, 'v6: embedding_cache table exists');

// 10. Rollback returns not-supported message
const rb = rollback();
assert(rb.ok === false && rb.reason && rb.reason.includes('not rollback-able'), 'rollback: returns clear not-supported message');

// 11. TARGET_VERSION is 6
assert(TARGET_VERSION === 6, `TARGET_VERSION is 6 (got ${TARGET_VERSION})`);
assert(MIGRATIONS.length === 5, `5 migration entries (got ${MIGRATIONS.length})`);

db.close();

console.log(`\nMigration test: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);