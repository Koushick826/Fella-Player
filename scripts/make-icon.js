#!/usr/bin/env node
/**
 * Generates a simple .ico app icon for Fella Player.
 * Creates a 256x256 PNG (blue square with white music note) wrapped in ICO format.
 * No external dependencies — pure Node.js.
 */

const fs = require('fs');
const path = require('path');

const SIZE = 256;
const BG_COLOR = [59, 130, 246]; // blue #3b82f6
const NOTE_COLOR = [255, 255, 255]; // white

// Create RGBA pixel data
const width = SIZE;
const height = SIZE;
const stride = width * 4;
const pixels = Buffer.alloc(stride * height);

// Fill background
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const idx = (y * stride) + (x * 4);
    pixels[idx] = BG_COLOR[0];     // R
    pixels[idx + 1] = BG_COLOR[1]; // G
    pixels[idx + 2] = BG_COLOR[2]; // B
    pixels[idx + 3] = 255;         // A
  }
}

// Draw a simple music note (eighth note) in white
// Note head: oval, stem: vertical line, flag: curved line
const cx = Math.floor(width / 2);
const cy = Math.floor(height / 2);

function setPixel(x, y, color) {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const idx = (y * stride) + (x * 4);
  pixels[idx] = color[0];
  pixels[idx + 1] = color[1];
  pixels[idx + 2] = color[2];
  pixels[idx + 3] = 255;
}

// Draw note head (oval around cx-30, cy)
const noteHeadRx = 24;
const noteHeadRy = 20;
for (let y = -noteHeadRy; y <= noteHeadRy; y++) {
  for (let x = -noteHeadRx; x <= noteHeadRx; x++) {
    const d = (x * x) / (noteHeadRx * noteHeadRx) + (y * y) / (noteHeadRy * noteHeadRy);
    if (d <= 1) {
      setPixel(cx + x - 15, cy + y, NOTE_COLOR);
    }
  }
}

// Draw stem (vertical line from note head)
for (let y = cy - noteHeadRy; y <= cy + noteHeadRy + 80; y++) {
  for (let dx = -2; dx <= 2; dx++) {
    setPixel(cx + 10 + dx, y, NOTE_COLOR);
  }
}

// Draw flag (curved line at top of stem)
for (let t = 0; t <= 60; t++) {
  const angle = (t / 60) * Math.PI;
  const flagX = cx + 10 + 10 * Math.sin(angle);
  const flagY = cy - noteHeadRy + t * 0.8;
  for (let dx = -2; dx <= 2; dx++) {
    setPixel(Math.floor(flagX + dx), Math.floor(flagY), NOTE_COLOR);
  }
}

// Encode as PNG (minimal PNG encoder)
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function writePNG(pixels, w, h) {
  const stride = w * 4;
  const rowBytes = stride + 1; // +1 for filter byte
  const idat = Buffer.alloc(h * rowBytes);
  for (let y = 0; y < h; y++) {
    idat[y * rowBytes] = 0; // filter: none
    pixels.copy(idat, y * rowBytes + 1, y * stride, y * stride + stride);
  }

  // Compress with raw deflate (no compression, stored blocks)
  // PNG stored blocks: 00 00 00 FF FF for each 65535 bytes, then final block
  const rawBlocks = [];
  const maxBlock = 65535;
  let offset = 0;
  while (offset < idat.length) {
    const blockLen = Math.min(maxBlock, idat.length - offset);
    const isFinal = offset + blockLen >= idat.length ? 1 : 0;
    const block = Buffer.alloc(5 + blockLen);
    block[0] = isFinal; // BFINAL
    block[1] = 0;       // BTYPE = 00 (no compression)
    block[2] = blockLen & 0xFF;
    block[3] = (blockLen >>> 8) & 0xFF;
    block[4] = (~blockLen & 0xFFFF) & 0xFF;
    block[5] = (~(blockLen >>> 8) & 0xFF);
    idat.copy(block, 6, offset, offset + blockLen);
    rawBlocks.push(block);
    offset += blockLen;
  }

  const idatData = Buffer.concat(rawBlocks);
  const idatLen = idatData.length;

  // Build PNG
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const ihdrLen = Buffer.alloc(4); ihdrLen.writeUInt32BE(13, 0);
  const ihdrType = Buffer.from('IHDR');
  const ihdrCrc = Buffer.alloc(4); ihdrCrc.writeUInt32BE(crc32(Buffer.concat([ihdrType, ihdr])) >>> 0, 0);

  // IDAT
  const idatLenBuf = Buffer.alloc(4); idatLenBuf.writeUInt32BE(idatLen, 0);
  const idatType = Buffer.from('IDAT');
  const idatCrc = Buffer.alloc(4); idatCrc.writeUInt32BE(crc32(Buffer.concat([idatType, idatData])) >>> 0, 0);

  // IEND
  const iendLen = Buffer.alloc(4); iendLen.writeUInt32BE(0, 0);
  const iendType = Buffer.from('IEND');
  const iendCrc = Buffer.alloc(4); iendCrc.writeUInt32BE(crc32(iendType) >>> 0, 0);

  return Buffer.concat([sig, ihdrLen, ihdrType, ihdr, ihdrCrc, idatLenBuf, idatType, idatData, idatCrc, iendLen, iendType, iendCrc]);
}

const pngData = writePNG(pixels, width, height);

// Build ICO
const ico = Buffer.alloc(6 + 16 + pngData.length);
// Header
ico.writeUInt16LE(0, 0);        // reserved
ico.writeUInt16LE(1, 2);        // type = 1 (ICO)
ico.writeUInt16LE(1, 4);        // count = 1 image

// Directory entry (16 bytes)
ico[6] = width >= 256 ? 0 : width;      // width (0 = 256)
ico[7] = height >= 256 ? 0 : height;    // height (0 = 256)
ico[8] = 0;                             // color count
ico[9] = 0;                             // reserved
ico.writeUInt16LE(0, 10);               // planes
ico.writeUInt16LE(32, 12);              // bit count = 32
ico.writeUInt32LE(pngData.length, 14);  // bytes in resource
ico.writeUInt32LE(6 + 16, 18);          // offset to image data

// Copy PNG data
pngData.copy(ico, 6 + 16);

const outDir = path.join(__dirname, 'assets');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'icon.ico');
fs.writeFileSync(outPath, ico);
console.log('Created icon:', outPath, `(${ico.length} bytes)`);

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]