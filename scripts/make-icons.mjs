// Membuat ikon PWA (PNG) tanpa dependensi: kotak biru dengan huruf K putih.
// Jalankan: node scripts/make-icons.mjs
import { deflateSync, crc32 } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const BLUE = [37, 99, 235]; // #2563EB
const WHITE = [255, 255, 255];

function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// huruf K dalam koordinat 0..1
function inGlyph(x, y, s) {
  const gx = (x - 0.5) / s + 0.5, gy = (y - 0.5) / s + 0.5;
  const w = 0.066;
  return (
    distSeg(gx, gy, 0.36, 0.26, 0.36, 0.74) <= w ||
    distSeg(gx, gy, 0.40, 0.52, 0.66, 0.26) <= w ||
    distSeg(gx, gy, 0.46, 0.44, 0.68, 0.74) <= w
  );
}

function inRoundRect(x, y, r) {
  const cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r);
  return Math.hypot(x - cx, y - cy) <= r;
}

function render(size, { radius, glyph }) {
  const SS = 3;
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let a = 0, g = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (i + (sx + 0.5) / SS) / size, y = (j + (sy + 0.5) / SS) / size;
          if (radius === 0 || inRoundRect(x, y, radius)) {
            a++;
            if (inGlyph(x, y, glyph)) g++;
          }
        }
      }
      const n = SS * SS, o = (j * size + i) * 4;
      const cov = a / n;
      const mix = a ? g / a : 0;
      px[o] = Math.round(BLUE[0] * (1 - mix) + WHITE[0] * mix);
      px[o + 1] = Math.round(BLUE[1] * (1 - mix) + WHITE[1] * mix);
      px[o + 2] = Math.round(BLUE[2] * (1 - mix) + WHITE[2] * mix);
      px[o + 3] = Math.round(cov * 255);
    }
  }
  return px;
}

function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public/icons", { recursive: true });
const targets = [
  ["icon-192.png", 192, { radius: 0.22, glyph: 1 }],
  ["icon-512.png", 512, { radius: 0.22, glyph: 1 }],
  // maskable: penuh sampai tepi, huruf dikecilkan agar masuk zona aman 80%
  ["icon-maskable-512.png", 512, { radius: 0, glyph: 0.78 }],
];
for (const [name, size, opt] of targets) {
  writeFileSync(`public/icons/${name}`, png(size, render(size, opt)));
  console.log("dibuat", name);
}
