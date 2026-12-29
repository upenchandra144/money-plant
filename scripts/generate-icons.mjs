import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// Exact brand palette matching AGENTS.md and public/brand/money-plant-icon.svg
const BG_FOREST = [0x1b, 0x43, 0x32]; // #1B4332
const CHARTREUSE = [0xc8, 0xf1, 0x6b]; // #C8F16B
const OFF_WHITE = [0xfa, 0xf9, 0xf6]; // #FAF9F6

// Canonical 48x48 geometry (1:1 parity with public/brand/money-plant-icon.svg)
const VIEWBOX = 48;

function buildLens(p0x, p0y, p1x, p1y, halfWidth) {
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const len = Math.hypot(dx, dy);
  const halfLen = len / 2;
  const radius = (halfLen * halfLen + halfWidth * halfWidth) / (2 * halfWidth);
  const d = radius - halfWidth;
  const mx = (p0x + p1x) / 2;
  const my = (p0y + p1y) / 2;
  const nx = -dy / len;
  const ny = dx / len;
  return {
    c1x: mx + d * nx,
    c1y: my + d * ny,
    c2x: mx - d * nx,
    c2y: my - d * ny,
    r: radius,
  };
}

const LEFT_LEAF = buildLens(23.2, 29.2, 10.8, 19.0, 4.6);
const RIGHT_LEAF = buildLens(26.2, 26.4, 37.8, 11.2, 5.4);

function sdfRoundedRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdfSegment(x, y, ax, ay, bx, by, radius) {
  const pax = x - ax;
  const pay = y - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom > 0 ? Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom)) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h) - radius;
}

function sdfLens(x, y, lens) {
  const d1 = Math.hypot(x - lens.c1x, y - lens.c1y) - lens.r;
  const d2 = Math.hypot(x - lens.c2x, y - lens.c2y) - lens.r;
  return Math.max(d1, d2);
}

function blendOver(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    dst[0] * (1 - a) + src[0] * a,
    dst[1] * (1 - a) + src[1] * a,
    dst[2] * (1 - a) + src[2] * a,
  ];
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(size, rgbaBuffer) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter type None
    rgbaBuffer.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Render the canonical 48x48 Money Plant mark to an RGBA buffer with
 * supersampled anti-aliasing for sharp geometry at every icon size.
 *
 * @param {number} size Pixel width/height
 * @param {{ shape?: "rounded" | "square"; innerScale?: number; showMidrib?: boolean }} opts
 */
function renderIconPNG(size, opts = {}) {
  const { shape = "rounded", innerScale = 1.0, showMidrib = true } = opts;
  const samples = size <= 48 ? 6 : 4;
  const totalSamples = samples * samples;
  const buf = Buffer.alloc(size * size * 4);

  // Subtle stroke thickening at 16px for crisp browser-tab readability
  const baseRadius = size <= 16 ? 1.6 : 1.3;
  const stemRadius = size <= 16 ? 1.6 : 1.3;
  const midribRadius = size <= 24 ? 0.75 : 0.8;

  const aaWidth = VIEWBOX / size / innerScale; // 1 pixel in canonical units

  function samplePoint(px, py) {
    // Map pixel coordinate [0..size] to canonical [0..48]
    const cx = (px / size) * VIEWBOX;
    const cy = (py / size) * VIEWBOX;

    // Container mask
    let containerAlpha = 1;
    if (shape === "rounded") {
      const dBox = sdfRoundedRect(cx, cy, 24, 24, 24, 24, 11);
      containerAlpha = Math.max(0, Math.min(1, 0.5 - dBox / (VIEWBOX / size)));
      if (containerAlpha <= 0) return [0, 0, 0, 0];
    }

    // Apply inner motif scale around center (24, 24)
    const mx = 24 + (cx - 24) / innerScale;
    const my = 24 + (cy - 24) / innerScale;

    let col = BG_FOREST;

    // Base bar & central stem (#FAF9F6)
    const dBase = sdfSegment(mx, my, 16, 36.8, 32, 36.8, baseRadius);
    const dStem = sdfSegment(mx, my, 24, 36.8, 24, 22.8, stemRadius);
    const dTrunk = Math.min(dBase, dStem);
    const aTrunk = Math.max(0, Math.min(1, 0.5 - dTrunk / aaWidth));
    if (aTrunk > 0) col = blendOver(col, OFF_WHITE, aTrunk);

    // Left geometric leaf (#FAF9F6)
    const dLeft = sdfLens(mx, my, LEFT_LEAF);
    const aLeft = Math.max(0, Math.min(1, 0.5 - dLeft / aaWidth));
    if (aLeft > 0) col = blendOver(col, OFF_WHITE, aLeft);

    // Right ascending geometric leaf (#C8F16B)
    const dRight = sdfLens(mx, my, RIGHT_LEAF);
    const aRight = Math.max(0, Math.min(1, 0.5 - dRight / aaWidth));
    if (aRight > 0) col = blendOver(col, CHARTREUSE, aRight);

    // Ascending botanical vein / growth line cutout (#1B4332) anchored at leaf base
    if (showMidrib) {
      const dMid = sdfSegment(mx, my, 26.2, 26.4, 34.0, 16.2, midribRadius);
      const aMid = Math.max(0, Math.min(1, 0.5 - dMid / aaWidth)) * aRight;
      if (aMid > 0) col = blendOver(col, BG_FOREST, aMid);
    }

    return [col[0], col[1], col[2], containerAlpha];
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const [r, g, b, a] = samplePoint(px, py);
          rSum += r * a;
          gSum += g * a;
          bSum += b * a;
          aSum += a;
        }
      }

      const avgA = aSum / totalSamples;
      const idx = (y * size + x) * 4;
      if (avgA > 0) {
        buf[idx] = Math.round(Math.min(255, Math.max(0, rSum / aSum)));
        buf[idx + 1] = Math.round(Math.min(255, Math.max(0, gSum / aSum)));
        buf[idx + 2] = Math.round(Math.min(255, Math.max(0, bSum / aSum)));
        buf[idx + 3] = Math.round(Math.min(255, Math.max(0, avgA * 255)));
      } else {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
      }
    }
  }

  return encodePNG(size, buf);
}

/**
 * Pack multiple PNG frames into a standard multi-resolution ICO file
 * (supported by all modern browsers and Windows).
 */
function buildICO(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // image type: icon
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;

  entries.forEach(({ size, png }, i) => {
    const base = i * 16;
    dir[base] = size >= 256 ? 0 : size;
    dir[base + 1] = size >= 256 ? 0 : size;
    dir[base + 2] = 0; // palette colors
    dir[base + 3] = 0; // reserved
    dir.writeUInt16LE(1, base + 4); // color planes
    dir.writeUInt16LE(32, base + 6); // bits per pixel
    dir.writeUInt32LE(png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += png.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

const iconsDir = path.join(process.cwd(), "public", "icons");
const appDir = path.join(process.cwd(), "src", "app");
fs.mkdirSync(iconsDir, { recursive: true });

// Browser favicons (omit fine midrib cutout at 16px so the chartreuse leaf stays bold & legible)
const fav16 = renderIconPNG(16, { shape: "rounded", innerScale: 1.06, showMidrib: false });
const fav32 = renderIconPNG(32, { shape: "rounded", innerScale: 1.02, showMidrib: true });
const fav48 = renderIconPNG(48, { shape: "rounded", innerScale: 1.0, showMidrib: true });

fs.writeFileSync(path.join(iconsDir, "favicon-16x16.png"), fav16);
fs.writeFileSync(path.join(iconsDir, "favicon-32x32.png"), fav32);
fs.writeFileSync(path.join(iconsDir, "favicon-48x48.png"), fav48);

// Multi-size favicon.ico replacing default Next.js icon in src/app/favicon.ico
const ico = buildICO([
  { size: 16, png: fav16 },
  { size: 32, png: fav32 },
  { size: 48, png: fav48 },
]);
fs.writeFileSync(path.join(appDir, "favicon.ico"), ico);

// Apple touch icon (full-bleed square; iOS applies its own squircle mask)
fs.writeFileSync(
  path.join(iconsDir, "apple-touch-icon.png"),
  renderIconPNG(180, { shape: "square", innerScale: 0.9, showMidrib: true })
);

// Standard PWA icons (rounded badge, transparent outer corners)
fs.writeFileSync(
  path.join(iconsDir, "icon-192.png"),
  renderIconPNG(192, { shape: "rounded", innerScale: 1.0, showMidrib: true })
);
fs.writeFileSync(
  path.join(iconsDir, "icon-512.png"),
  renderIconPNG(512, { shape: "rounded", innerScale: 1.0, showMidrib: true })
);

// Maskable PWA icon (full-bleed #1B4332 with motif safely within 62% center zone)
fs.writeFileSync(
  path.join(iconsDir, "icon-maskable-512.png"),
  renderIconPNG(512, { shape: "square", innerScale: 0.62, showMidrib: true })
);

console.log(
  `Left leaf R=${LEFT_LEAF.r.toFixed(3)}, Right leaf R=${RIGHT_LEAF.r.toFixed(3)}`
);
console.log("Generated favicon.ico and all PNG brand assets successfully.");
