/**
 * Membuat ikon PWA di public/icons/ dari geometri KinaraMark (PR #159).
 * Pakai: node scripts/generate-pwa-icons.mjs
 * `sharp` datang sebagai dependensi opsional Next.js, bukan dependensi langsung repo.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sharp = createRequire(path.join(root, 'package.json'))('sharp');
const out = path.join(root, 'public/icons');
const NAVY = '#182f4e', AMBER = '#f79c1d', WHITE = '#ffffff';
// Geometri KinaraMark dari PR #159 (viewBox 128).
const mark = `<g transform="translate(0 2.1)">
<path fill="${WHITE}" d="M16 11.68H36V112H16Z"/>
<path fill="${WHITE}" d="M44 112A108 108 0 0 1 112 11.68L112.00 33.62A88 88 0 0 0 64 112Z"/>
<path fill="${AMBER}" d="M72 112A80 80 0 0 1 112 42.72L112.00 67.28A60 60 0 0 0 92 112Z"/></g>`;
// scale = porsi kanvas yang diisi simbol; radius sudut untuk ikon "any".
function svg(scale, radius) {
  const size = 128 / scale; const off = (size - 128) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-off} ${-off} ${size} ${size}">
<rect x="${-off}" y="${-off}" width="${size}" height="${size}" rx="${size*radius}" fill="${NAVY}"/>${mark}</svg>`;
}
const jobs = [
  ['kinara-192.png', 192, svg(0.68, 0.18)],
  ['kinara-512.png', 512, svg(0.68, 0.18)],
  ['kinara-maskable-512.png', 512, svg(0.52, 0)],
  ['apple-touch-icon.png', 180, svg(0.64, 0)],
];
for (const [name, px, s] of jobs) {
  await sharp(Buffer.from(s)).resize(px, px).png({ compressionLevel: 9 }).toFile(`${out}/${name}`);
}
