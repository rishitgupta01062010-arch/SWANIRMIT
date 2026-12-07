/**
 * Generates and verifies the print-ready SWANIRMIT QR poster.
 *
 * Run: node scripts/make-qr-poster.mjs
 *
 * The QR matrix comes from `toQR` (the project's encoder). The PNG is then
 * decoded with jsqr — a real decoder — and the decoded text is compared
 * character-by-character with the exact Production URL. The script exits
 * non-zero unless decoding succeeds and matches exactly, so the poster can
 * never ship unverified.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { toQR } from 'toqr';
import jsQRModule from 'jsqr';

const jsQR = jsQRModule.default ?? jsQRModule;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL_TEXT = 'https://kitchencare-ai-de1ceg.freebuff.site';
const OUT = resolve(root, 'release', 'materials', 'swanirmit-qr-poster.png');

// Brand palette (src/constants/design.ts)
const FOREST = [31, 77, 51];
const FOREST_DARK = [18, 51, 34];
const LEAF = [68, 107, 41];
const SAGE_DEEP = [185, 207, 159];
const SAGE = [232, 239, 218];
const CREAM = [250, 246, 236];

const PX = 2; // super-sample factor on output
const QUIET = 4; // quiet-zone modules

const W = 1240;
const H = 1754;
const canvas = new PNG({ width: W, height: H });

const set = (x, y, rgb) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const idx = (y * W + x) * 4;
  canvas.data[idx] = rgb[0];
  canvas.data[idx + 1] = rgb[1];
  canvas.data[idx + 2] = rgb[2];
  canvas.data[idx + 3] = 255;
};

const fill = (x0, y0, x1, y1, rgb) => {
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y += 1)
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x += 1) set(x, y, rgb);
};

const rect = (x, y, w, h, rgb) => fill(x, y, x + w - 1, y + h - 1, rgb);

// 5x7 font: each glyph is 7 rows of 5 chars ('#'=ink, '.'=blank).
const GLYPHS = {
  A: ['.###.','#...#','#...#','#####','#...#','#...#','#...#'],
  B: ['####.','#...#','#...#','####.','#...#','#...#','####.'],
  C: ['.###.','#....','#....','#....','#....','#....','.###.'],
  D: ['####.','#...#','#...#','#...#','#...#','#...#','####.'],
  E: ['#####','#....','#....','####.','#....','#....','#####'],
  F: ['#####','#....','#....','####.','#....','#....','#....'],
  G: ['.###.','#....','#....','#.###','#...#','#...#','.###.'],
  H: ['#...#','#...#','#...#','#####','#...#','#...#','#...#'],
  I: ['#####','..#..','..#..','..#..','..#..','..#..','#####'],
  J: ['..###','...#.','...#.','...#.','...#.','#..#.','.##..'],
  K: ['#...#','#..#.','#.#..','##...','#.#..','#..#.','#...#'],
  L: ['#....','#....','#....','#....','#....','#....','#####'],
  M: ['#...#','##.##','#.#.#','#...#','#...#','#...#','#...#'],
  N: ['#...#','##..#','#.#.#','#..##','#...#','#...#','#...#'],
  O: ['.###.','#...#','#...#','#...#','#...#','#...#','.###.'],
  P: ['####.','#...#','#...#','####.','#....','#....','#....'],
  Q: ['.###.','#...#','#...#','#...#','#.#.#','#..#.','.##.#'],
  R: ['####.','#...#','#...#','####.','#.#..','#..#.','#...#'],
  S: ['.####','#....','#....','.###.','....#','....#','####.'],
  T: ['#####','..#..','..#..','..#..','..#..','..#..','..#..'],
  U: ['#...#','#...#','#...#','#...#','#...#','#...#','.###.'],
  V: ['#...#','#...#','#...#','#...#','#...#','.#.#.','..#..'],
  W: ['#...#','#...#','#...#','#.#.#','#.#.#','##.##','#...#'],
  X: ['#...#','#...#','.#.#.','..#..','.#.#.','#...#','#...#'],
  Y: ['#...#','#...#','.#.#.','..#..','..#..','..#..','..#..'],
  Z: ['#####','....#','...#.','..#..','.#...','#....','#####'],
  ' ': ['.....','.....','.....','.....','.....','.....','.....'],
  '.': ['.....','.....','.....','.....','.....','.##..','.##..'],
  ':': ['.....','.##..','.##..','.....','.##..','.##..','.....'],
  '-': ['.....','.....','.....','#####','.....','.....','.....'],
  '/': ['....#','....#','...#.','..#..','.#...','#....','#....'],
  '!': ['..#..','..#..','..#..','..#..','..#..','.....','..#..'],
  '?': ['.###.','#...#','....#','...#.','..#..','.....','..#..'],
  '&': ['.##..','#..#.','.#...','#.#.#','#..#.','.#..#','..##.'],
  '#': ['.#.#.','.#.#.','#####','.#.#.','#####','.#.#.','.#.#.'],
  '+': ['.....','..#..','..#..','#####','..#..','..#..','.....'],
  '=': ['.....','.....','#####','.....','#####','.....','.....'],
  '%': ['##..#','##..#','...#.','..#..','.#...','#..##','#..##'],
  '@': ['.###.','#...#','#.###','#.#.#','#....','#....','#....'],
  '(': ['...#.','..#..','.#...','.#...','.#...','..#..','...#.'],
  ')': ['.#...','..#..','...#.','...#.','...#.','..#..','.#...'],
  "'": ['..#..','..#..','.....','.....','.....','.....','.....'],
  '"': ['.#.#.','.#.#.','.....','.....','.....','.....','.....'],
  ',': ['.....','.....','.....','.....','..#..','.#...','#....'],
  ';': ['.....','..#..','.....','.....','..#..','.#...','#....'],
  '<': ['...#.','..#..','.#...','#....','.#...','..#..','...#.'],
  '>': ['.#...','..#..','...#.','....#','...#.','..#..','.#...'],
  '_': ['.....','.....','.....','.....','.....','.....','#####'],
};

const glyphW = (ch) => (GLYPHS[ch] ? 6 : 4);

function drawText(str, x, y, scale, rgb) {
  let cx = x;
  for (const ch of String(str)) {
    const glyph = GLYPHS[ch] || GLYPHS[' '];
    for (let row = 0; row < 7; row += 1)
      for (let col = 0; col < 5; col += 1)
        if (glyph[row][col] === '#') rect(cx + col * scale, y + row * scale, scale, scale, rgb);
    cx += glyphW(ch) * scale;
  }
}

const textW = (str, scale) => [...String(str)].reduce((acc, ch) => acc + glyphW(ch) * scale, 0);
const drawCentred = (str, y, scale, rgb) => drawText(str, Math.round((W - textW(str, scale)) / 2), y, scale, rgb);

// ── Background ─────────────────────────────────────────────────────────────
rect(0, 0, W, H, CREAM);
rect(0, 0, W, 260, FOREST);
rect(0, 252, W, 8, LEAF);
rect(60, 330, W - 120, 300, SAGE);
rect(74, 344, W - 148, 272, [246, 242, 228]);

// Logo: forest disc with a leaf motif. The app logo is WebP and is not decoded
// here; the mark is drawn in the brand colours so it prints cleanly at any size.
const cx = W / 2;
const cy = 490;
const r = 140;
// Solid forest disc, clipped to a true circle.
const inDisc = (x, y) => {
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= r * r;
};
for (let y = cy - r; y <= cy + r; y += 1)
  for (let x = cx - r; x <= cx + r; x += 1) if (inDisc(x, y)) set(x, y, FOREST);
// One cream leaf: two mirrored pointed lobes, drawn inside the disc.
const leaf = (y, half, col) => {
  for (let x = -half; x <= half; x += 1) {
    if (!inDisc(cx + x, y)) continue;
    // taper to a point at the top and bottom of the leaf
    const t = 1 - Math.abs(x) / half;
    const yy = y + Math.round((1 - t) * 18);
    set(cx + x, yy, col);
  }
};
for (let y = cy - 60; y <= cy + 60; y += 1) {
  const half = Math.round(60 * (1 - Math.abs(y - cy) / 80));
  if (half > 2) {
    leaf(y, half, [150, 190, 110]);
  }
}
// Stem
for (let y = cy - 90; y <= cy + 90; y += 1)
  for (let x = cx - 5; x <= cx + 5; x += 1) if (inDisc(x, y)) set(x, y, [232, 239, 218]);

// Title and tagline
drawCentred('SWANIRMIT', 720, 46, FOREST_DARK);
drawCentred('KITCHEN WELLNESS GUIDE', 812, 26, LEAF);
drawCentred('Traditional kitchen comfort, with evidence and honest limits', 872, 22, [70, 80, 60]);
drawCentred('Wellness education — not a diagnosis or a substitute for care', 908, 22, [70, 80, 60]);

rect(470, 950, W - 940, 6, SAGE_DEEP);

// ── QR code ────────────────────────────────────────────────────────────────
// Level Q (25%) is a good balance of size and damage tolerance for a poster.
const qrMatrix = toQR(URL_TEXT, 3);
const dim = Math.sqrt(qrMatrix.length);
if (!Number.isInteger(dim)) throw new Error(`QR matrix is not square: ${qrMatrix.length}`);

const scale = 14; // px per module at design size
const qrSize = dim * scale;
const qrX = Math.round((W - qrSize) / 2);
const qrY = 980;
const cardPad = 28;

rect(
  qrX - QUIET * scale - cardPad,
  qrY - QUIET * scale - cardPad,
  qrSize + 2 * (QUIET * scale + cardPad),
  qrSize + 2 * (QUIET * scale + cardPad),
  [255, 255, 255],
);
for (let row = 0; row < dim; row += 1)
  for (let col = 0; col < dim; col += 1)
    if (qrMatrix[row * dim + col] === 1) rect(qrX + col * scale, qrY + row * scale, scale, scale, FOREST_DARK);

// ── Caption below the QR ───────────────────────────────────────────────────
const urlY = qrY + qrSize + 90;
drawCentred('Scan to open SWANIRMIT', urlY, 28, FOREST_DARK);
drawCentred(URL_TEXT, urlY + 54, 19, LEAF);
drawCentred('No account. No installation. Any phone with a browser.', urlY + 98, 22, [70, 80, 60]);

// Footer
rect(0, H - 180, W, 180, FOREST);
drawCentred('kitchencare-ai-de1ceg.freebuff.site', H - 118, 26, [232, 239, 218]);
drawCentred('Build 2026.12.07-5  ·  Release v1.0.2', H - 74, 22, [185, 207, 159]);

// ── Super-sample and write ─────────────────────────────────────────────────
const big = new PNG({ width: W * PX, height: H * PX });
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const src = (y * W + x) * 4;
    const rgb = [canvas.data[src], canvas.data[src + 1], canvas.data[src + 2], canvas.data[src + 3]];
    for (let dy = 0; dy < PX; dy += 1)
      for (let dx = 0; dx < PX; dx += 1) {
        const dst = ((y * PX + dy) * (W * PX) + (x * PX + dx)) * 4;
        big.data[dst] = rgb[0];
        big.data[dst + 1] = rgb[1];
        big.data[dst + 2] = rgb[2];
        big.data[dst + 3] = 255;
      }
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, PNG.sync.write(big));
console.log('Wrote', OUT);

// ── Verify by decoding with a real decoder ─────────────────────────────────
const decoded = jsQR(new Uint8Array(big.data), big.width, big.height);
if (!decoded) {
  console.error('FAIL: jsQR could not decode the generated poster.');
  process.exit(1);
}
const decodedText = decoded.data;
const exact = decodedText === URL_TEXT;
console.log('Decoded  :', JSON.stringify(decodedText));
console.log('Expected :', JSON.stringify(URL_TEXT));
console.log('Exact    :', exact);
if (!exact) {
  const n = Math.min(decodedText.length, URL_TEXT.length);
  let firstDiff = -1;
  for (let i = 0; i < n; i += 1) if (decodedText[i] !== URL_TEXT[i]) { firstDiff = i; break; }
  console.error('First difference at index', firstDiff);
  process.exit(1);
}
console.log('QR VERIFIED: decoded URL matches the exact Production URL.');