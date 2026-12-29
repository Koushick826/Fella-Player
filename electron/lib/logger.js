'use strict';

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const LOG_DIR = path.join(app.getPath('userData'), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');
const MAX_LOG_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_LOG_FILES = 3;

let initialized = false;

function ensureInitialized() {
  if (initialized) return;
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  } catch (e) {
    // directory may already exist
  }
  initialized = true;
}

function rotateIfNeeded() {
  try {
    const stat = fs.statSync(LOG_FILE);
    if (stat.size < MAX_LOG_SIZE) return;
    // Rotate: shift existing backups, remove oldest
    for (let i = MAX_LOG_FILES - 1; i >= 1; i--) {
      const src = path.join(LOG_DIR, `app.log.${i}`);
      const dst = path.join(LOG_DIR, `app.log.${i + 1}`);
      try { fs.renameSync(src, dst); } catch (e) { /* ignore */ }
    }
    try { fs.renameSync(LOG_FILE, path.join(LOG_DIR, 'app.log.1')); } catch (e) { /* ignore */ }
  } catch (e) {
    // no log file yet — nothing to rotate
  }
}

function formatEntry(level, message, context, source) {
  const ts = new Date().toISOString();
  const entry = { level, message, context, source, timestamp: Date.now() };
  return `${ts} [${level}] ${JSON.stringify(entry)}\n`;
}

function write(level, message, context, source) {
  ensureInitialized();
  rotateIfNeeded();
  try {
    fs.appendFileSync(LOG_FILE, formatEntry(level, message, context, source));
  } catch (e) {
    // logging must never throw
  }
}

function info(message, context, source) {
  write('info', message, context, source);
}

function warn(message, context, source) {
  write('warn', message, context, source);
}

function error(message, context, source) {
  write('error', message, context, source);
}

function getLogs(limit = 50) {
  ensureInitialized();
  try {
    if (!fs.existsSync(LOG_FILE)) return [];
    const content = fs.readFileSync(LOG_FILE, 'utf8');
    const lines = content.trim().split('\n').filter(Boolean);
    return lines.slice(-limit).map((line) => {
      try { return JSON.parse(line.split('] ')[1]); } catch (e) { return { message: line, level: 'info', timestamp: Date.now() }; }
    });
  } catch (e) {
    return [];
  }
}

function clearLogs() {
  ensureInitialized();
  try {
    if (fs.existsSync(LOG_FILE)) fs.unlinkSync(LOG_FILE);
  } catch (e) {
    // ignore
  }
}

module.exports = { info, warn, error, getLogs, clearLogs, LOG_FILE, LOG_DIR };