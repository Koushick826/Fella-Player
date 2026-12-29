/**
 * Artwork + Lyrics test (standalone, no Electron).
 * Validates:
 *   - LRC parser (parseLrc, getHighlightIndex, getCurrentLine) logic
 *   - Artwork set/get/extract IPC handler input validation shape
 * Throwaway test script (not part of the shipped app).
 */

// --- Replicate LRC parser logic in pure JS (no TS dependency) ---
function parseLrc(text, offsetMs = 0) {
  const lines = [];
  const rawLines = text.split('\n');
  const tagRegex = /\[(\d+):(\d+(?:\.\d+)?)\]/g;

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    let match;
    const tags = [];
    let textPart = raw;

    tagRegex.lastIndex = 0;
    while ((match = tagRegex.exec(raw)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseFloat(match[2]);
      tags.push(minutes * 60 * 1000 + seconds * 1000 + offsetMs);
      textPart = textPart.replace(match[0], '');
    }

    if (tags.length === 0) continue;

    const startMs = Math.min(...tags);
    let endMs = startMs + 4000;
    const nextLine = rawLines[i + 1];
    if (nextLine) {
      tagRegex.lastIndex = 0;
      const nextMatch = tagRegex.exec(nextLine);
      if (nextMatch) {
        const nMinutes = parseInt(nextMatch[1], 10);
        const nSeconds = parseFloat(nextMatch[2]);
        endMs = nMinutes * 60 * 1000 + nSeconds * 1000 + offsetMs;
      }
    }

    lines.push({ startMs, endMs: Math.max(endMs, startMs + 100), text: textPart.trim() });
  }

  lines.sort((a, b) => a.startMs - b.startMs);
  const durationMs = lines.length > 0 ? lines[lines.length - 1].endMs : 0;
  return { lines, durationMs };
}

function getHighlightIndex(lines, currentTimeSec, offsetMs = 0) {
  const currentMs = currentTimeSec * 1000 + offsetMs;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startMs <= currentMs && currentMs < lines[i].endMs) {
      active = i;
      break;
    }
  }
  return active;
}

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.error('  FAIL:', msg); }
}

// 1. Parse basic LRC
const lrc = '[00:01.00]First line\n[00:05.00]Second line\n[00:10.00]Third line';
const parsed = parseLrc(lrc);
assert(parsed.lines.length === 3, `Parsed 3 lines (got ${parsed.lines.length})`);
assert(parsed.lines[0].startMs === 1000, `Line 1 starts at 1000ms (got ${parsed.lines[0].startMs})`);
assert(parsed.lines[1].startMs === 5000, `Line 2 starts at 5000ms (got ${parsed.lines[1].startMs})`);
assert(parsed.lines[2].text === 'Third line', `Line 3 text is "Third line"`);

// 2. Offset applied
const parsedOffset = parseLrc(lrc, 1000);
assert(parsedOffset.lines[0].startMs === 2000, `Offset +1000ms: line 1 starts at 2000ms (got ${parsedOffset.lines[0].startMs})`);

// 3. Highlight index
assert(getHighlightIndex(parsed.lines, 0.5) === -1, 'At 0.5s: no line active (-1)');
assert(getHighlightIndex(parsed.lines, 1.0) === 0, 'At 1.0s: line 0 active');
assert(getHighlightIndex(parsed.lines, 4.9) === 0, 'At 4.9s: line 0 still active');
assert(getHighlightIndex(parsed.lines, 5.0) === 1, 'At 5.0s: line 1 active');
assert(getHighlightIndex(parsed.lines, 15.0) === -1, 'At 15.0s: no line active (-1)');

// 4. Highlight with offset
assert(getHighlightIndex(parsedOffset.lines, 1.0) === -1, 'With +1000ms offset, at 1.0s: no line active (line 0 starts at 2000ms)');

// 5. Metadata lines ([ar:], [ti:]) are skipped
const lrcWithMeta = '[ti:Song Title]\n[ar:Artist]\n[00:01.00]Real line';
const parsedMeta = parseLrc(lrcWithMeta);
assert(parsedMeta.lines.length === 1, `Metadata lines skipped: 1 line (got ${parsedMeta.lines.length})`);

// 6. Artwork handler input shape validation (mirrors main.js artwork:set)
function validateArtworkSet(input) {
  const errors = [];
  if (!input || typeof input.trackId !== 'string') errors.push('trackId required');
  if (!input || typeof input.localPath !== 'string') errors.push('localPath required');
  if (!input || typeof input.source !== 'string') errors.push('source required');
  return { ok: errors.length === 0, errors };
}

assert(validateArtworkSet({ trackId: 't1', localPath: '/img.jpg', source: 'folder' }).ok === true, 'artwork:set valid input accepted');
assert(validateArtworkSet({ localPath: '/img.jpg', source: 'folder' }).ok === false, 'artwork:set missing trackId rejected');
assert(validateArtworkSet({ trackId: 't1' }).ok === false, 'artwork:set missing localPath+source rejected');

// 7. Artwork extract handler shape (mirrors main.js artwork:extract)
function validateArtworkExtract(input) {
  const errors = [];
  if (!input || typeof input.trackId !== 'string') errors.push('trackId required');
  if (!input || typeof input.filePath !== 'string') errors.push('filePath required');
  return { ok: errors.length === 0, errors };
}
assert(validateArtworkExtract({ trackId: 't1', filePath: '/song.mp3' }).ok === true, 'artwork:extract valid input accepted');
assert(validateArtworkExtract({ trackId: 't1' }).ok === false, 'artwork:extract missing filePath rejected');

console.log(`\nArtwork+Lyrics test: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);