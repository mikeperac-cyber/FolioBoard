import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const assetsDir = path.join(rootDir, 'src-tauri', 'msix', 'Assets');

fs.mkdirSync(assetsDir, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function renderAtelierAsset(width, height, isSplashOrWide = false) {
  const rgba = Buffer.alloc(width * height * 4);
  const badgeSize = Math.round(Math.min(width, height) * (isSplashOrWide ? 0.54 : 0.82));
  const cx = width / 2;
  const cy = height / 2;
  const half = badgeSize / 2;
  const radius = badgeSize * 0.24;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;

      // Subtle dark slate background for splash / wide tiles, transparent outside rounded badge for icons
      let r = 11;
      let g = 11;
      let b = 14;
      let a = isSplashOrWide ? 255 : 0;

      // Signed distance to rounded square badge
      const dx = Math.abs(x + 0.5 - cx) - (half - radius);
      const dy = Math.abs(y + 0.5 - cy) - (half - radius);
      const dist =
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
        Math.min(Math.max(dx, dy), 0) -
        radius;

      if (dist <= 0.75) {
        const cov = clamp(0.75 - dist, 0, 1);
        const u = clamp((x - (cx - half)) / badgeSize, 0, 1);
        const v = clamp((y - (cy - half)) / badgeSize, 0, 1);
        const t = clamp(u * 0.55 + v * 0.45, 0, 1);

        // Indigo (#6366f1) -> Violet (#8b5cf6) -> Fuchsia (#d946ef) gradient
        let br, bg, bb;
        if (t < 0.5) {
          const k = t * 2;
          br = lerp(99, 139, k);
          bg = lerp(102, 92, k);
          bb = lerp(241, 246, k);
        } else {
          const k = (t - 0.5) * 2;
          br = lerp(139, 217, k);
          bg = lerp(92, 70, k);
          bb = lerp(246, 239, k);
        }

        // White geometric FolioBoard 'F' + canvas folio spark mark inside badge
        const nx = (x + 0.5 - cx) / half; // -1..1
        const ny = (y + 0.5 - cy) / half; // -1..1
        const onStem = nx >= -0.44 && nx <= -0.18 && ny >= -0.50 && ny <= 0.52;
        const onTopBar = ny >= -0.50 && ny <= -0.26 && nx >= -0.44 && nx <= 0.44;
        const onMidBar = ny >= -0.08 && ny <= 0.14 && nx >= -0.44 && nx <= 0.24;
        // Folio accent dot in lower-right canvas space
        const onSpark = Math.hypot(nx - 0.34, ny - 0.36) < 0.14;

        if (onStem || onTopBar || onMidBar || onSpark) {
          br = 255;
          bg = 255;
          bb = 255;
        }

        if (isSplashOrWide) {
          r = Math.round(lerp(r, br, cov));
          g = Math.round(lerp(g, bg, cov));
          b = Math.round(lerp(b, bb, cov));
          a = 255;
        } else {
          r = Math.round(br);
          g = Math.round(bg);
          b = Math.round(bb);
          a = Math.round(cov * 255);
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }

  return encodePng(width, height, rgba);
}

const REQUIRED_STORE_ASSETS = [
  { file: 'StoreLogo.png', w: 50, h: 50, wide: false },
  { file: 'StoreLogo.scale-200.png', w: 100, h: 100, wide: false },
  { file: 'Square44x44Logo.png', w: 44, h: 44, wide: false },
  { file: 'Square44x44Logo.scale-200.png', w: 88, h: 88, wide: false },
  { file: 'Square44x44Logo.targetsize-24_altform-unplated.png', w: 24, h: 24, wide: false },
  { file: 'Square44x44Logo.targetsize-48_altform-unplated.png', w: 48, h: 48, wide: false },
  { file: 'Square44x44Logo.targetsize-256_altform-unplated.png', w: 256, h: 256, wide: false },
  { file: 'Square71x71Logo.png', w: 71, h: 71, wide: false },
  { file: 'Square71x71Logo.scale-200.png', w: 142, h: 142, wide: false },
  { file: 'Square150x150Logo.png', w: 150, h: 150, wide: false },
  { file: 'Square150x150Logo.scale-200.png', w: 300, h: 300, wide: false },
  { file: 'Wide310x150Logo.png', w: 310, h: 150, wide: true },
  { file: 'Wide310x150Logo.scale-200.png', w: 620, h: 300, wide: true },
  { file: 'Square310x310Logo.png', w: 310, h: 310, wide: false },
  { file: 'SplashScreen.png', w: 620, h: 300, wide: true },
];

for (const asset of REQUIRED_STORE_ASSETS) {
  const png = renderAtelierAsset(asset.w, asset.h, asset.wide);
  fs.writeFileSync(path.join(assetsDir, asset.file), png);
}

// Also sync Tauri desktop PNG & ICO icons to the FolioBoard mark
function encodeIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(entries.length, 4);

  let offset = 6 + entries.length * 16;
  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirBuffers.push(dir);
    dataBuffers.push(png);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

const tauriIconsDir = path.join(rootDir, 'src-tauri', 'icons');
const png32 = renderAtelierAsset(32, 32, false);
const png48 = renderAtelierAsset(48, 48, false);
const png128 = renderAtelierAsset(128, 128, false);
const png256 = renderAtelierAsset(256, 256, false);
fs.writeFileSync(path.join(tauriIconsDir, '32x32.png'), png32);
fs.writeFileSync(path.join(tauriIconsDir, '128x128.png'), png128);
fs.writeFileSync(path.join(tauriIconsDir, '128x128@2x.png'), png256);
fs.writeFileSync(
  path.join(tauriIconsDir, 'icon.ico'),
  encodeIcoFromPngs([
    { size: 32, png: png32 },
    { size: 48, png: png48 },
    { size: 256, png: png256 },
  ])
);

console.log(`Generated ${REQUIRED_STORE_ASSETS.length} FolioBoard Microsoft Store MSIX assets + Tauri PNG/ICO icons`);
