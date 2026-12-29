/**
 * Standalone library scanner test. Uses temporary placeholder files so the
 * test is reproducible without checking binary audio samples into the repo.
 * This verifies extension scanning and SQLite persistence, not audio decoding.
 */
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

function listAudioFiles(dir) {
  const audioExt = new Set(['.mp3', '.flac', '.wav', '.ogg', '.opus', '.m4a', '.aac']);
  let results = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (!entry.isDirectory() && audioExt.has(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

const db = new Database(':memory:');
db.exec(`
  CREATE TABLE track_file (
    file_id TEXT PRIMARY KEY,
    canonical_path TEXT NOT NULL UNIQUE,
    scan_state TEXT DEFAULT 'scanned',
    scanned_at INTEGER
  );
`);

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fella-player-audio-fixtures-'));
try {
  for (const ext of ['mp3', 'flac', 'wav', 'ogg', 'opus', 'm4a', 'aac']) {
    fs.writeFileSync(path.join(folder, `fixture.${ext}`), 'test-fixture');
  }

  const files = listAudioFiles(folder);
  console.log('Found audio files:', files.length);
  if (files.length !== 7) throw new Error(`Expected 7 audio files, found ${files.length}`);

  const insertFile = db.prepare(
    `INSERT OR IGNORE INTO track_file(file_id, canonical_path, scan_state, scanned_at)
     VALUES (?, ?, 'scanned', ?)`
  );
  const now = Date.now();
  for (const file of files) {
    const fileId = crypto.createHash('sha1').update(file).digest('hex');
    insertFile.run(fileId, file, now);
  }

  const count = db.prepare('SELECT COUNT(*) AS c FROM track_file').get().c;
  console.log('Imported:', count);
  if (count !== 7) throw new Error(`Expected 7 imported rows, found ${count}`);
  console.log('Library scanner + SQLite test: PASS');
} finally {
  db.close();
  fs.rmSync(folder, { recursive: true, force: true });
}
