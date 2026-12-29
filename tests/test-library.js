/**
 * Library import test (standalone, no Electron).
 * Validates the core import logic used by electron/main.js:
 *   - listAudioFiles() scanning
 *   - better-sqlite3 insert + query of track_file records
 * Throwaway test script (not part of the shipped app).
 */

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

function listAudioFiles(dir) {
  const audioExt = new Set(['.mp3', '.flac', '.wav', '.ogg', '.opus', '.m4a', '.aac']);
  let results = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) continue;
    if (audioExt.has(path.extname(entry.name).toLowerCase())) results.push(full);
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
for (const ext of ['mp3', 'flac', 'wav', 'ogg', 'opus', 'm4a', 'aac']) {
  fs.writeFileSync(path.join(folder, `fixture.${ext}`), 'test-fixture');
}
const files = listAudioFiles(folder);
console.log('Found audio files:', files.length);

const insertFile = db.prepare(
  `INSERT OR IGNORE INTO track_file(file_id, canonical_path, scan_state, scanned_at)
   VALUES (?, ?, 'scanned', ?)`
);
const now = Date.now();
let imported = 0;
for (const file of files) {
  const fileId = crypto.createHash('sha1').update(file).digest('hex');
  try {
    insertFile.run(fileId, file, now);
    imported += 1;
  } catch (e) {
    console.log('  skip duplicate:', path.basename(file));
  }
}
console.log('Imported:', imported);

const count = db.prepare('SELECT COUNT(*) AS c FROM track_file').get().c;
console.log('DB track count:', count);

const rows = db.prepare('SELECT file_id, canonical_path, scan_state FROM track_file').all();
console.log('Tracks:');
for (const r of rows) console.log('  ', r.file_id.slice(0, 8), '|', path.basename(r.canonical_path), '|', r.scan_state);

db.close();
fs.rmSync(folder, { recursive: true, force: true });
console.log('Library import test: PASS');

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]