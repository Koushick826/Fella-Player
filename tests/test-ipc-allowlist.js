/**
 * IPC allow-list test (standalone, no Electron).
 * Validates the allow-list logic used in:
 *   - electron/preload.js (generic invoke allow-list)
 *   - src/lib/api.ts (ALLOWED_CHANNELS enforcement)
 * Throwaway test script (not part of the shipped app).
 */

// Mirror of the allow-list from electron/preload.js + src/lib/api.ts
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
  'logs:get', 'logs:clear'
]);

function invoke(channel, ...args) {
  if (!ALLOWED_CHANNELS.has(channel)) {
    throw new Error(`IPC channel not allowed: ${channel}`);
  }
  return { ok: true, channel };
}

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.error('  FAIL:', msg); }
}

// 1. All documented channels are allowed
const expected = [
  'app:get-version', 'library:get-tracks', 'playback:play-track', 'playback:pause',
  'playback:play', 'playback:stop', 'playback:seek', 'playback:set-volume',
  'playback:toggle-mute', 'playback:previous', 'playback:toggle',
  'queue:get', 'queue:add', 'queue:remove', 'queue:clear', 'queue:next', 'queue:reorder',
  'playlist:get-all', 'playlist:get-items', 'playlist:create', 'playlist:add-track',
  'playlist:remove-track', 'playlist:delete', 'playlist:reorder',
  'favourite:toggle', 'favourite:get-all',
  'history:get',
  'lyrics:get', 'lyrics:set-offset',
  'artwork:get', 'artwork:set', 'artwork:extract',
  'track:update',
  'logs:get', 'logs:clear'
];
for (const ch of expected) {
  assert(ALLOWED_CHANNELS.has(ch), `Channel allowed: ${ch}`);
}

// 2. Disallowed channels are rejected
const disallowed = [
  'fs:readFile', 'child_process:exec', 'shell:openExternal',
  'app:quit-force', 'library:delete-all', 'playback:play-track-arbitrary',
  'settings:write-secret', 'debug:eval', '__proto__:pollute'
];
for (const ch of disallowed) {
  assert(!ALLOWED_CHANNELS.has(ch), `Channel blocked: ${ch}`);
}

// 3. invoke() throws on disallowed channel
let threw = false;
try { invoke('fs:readFile', '/etc/passwd'); } catch (e) { threw = true; }
assert(threw, 'invoke() throws on disallowed channel');

// 4. invoke() succeeds on allowed channel
const res = invoke('library:get-tracks');
assert(res.ok === true && res.channel === 'library:get-tracks', 'invoke() succeeds on allowed channel');

console.log(`\nIPC allow-list test: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);