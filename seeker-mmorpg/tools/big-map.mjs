// Writes a large made-up map for trying the renderer: node tools/big-map.mjs [size]
// test/maps/big.map.txt   512 x 512: open ground, pine stands (about 30 000 T), cliffs, a coast
//                         with the sea in the south, a hull piece and a wall, and props the
//                         client has no model for
// test/maps/big.json      merged into the legend in test mode: one more char, and where the
//                         map lies in a made-up land
// test/maps/big.height.png  that land's heights, 256 x 256, one per 64 tiles, 16-bit grey,
//                         metres = value / 16 - 512 (the format of content/land/world/small/height.png)
// Play it with ?map=test/maps/big (the game's own save is neither read nor written).
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const N = Number(process.argv[2]) || 512;
const out = new URL('../test/maps/', import.meta.url);
mkdirSync(out, { recursive: true });

const hash = (x, y, s = 0) => { let h = Math.imul(x * 374761393 + y * 668265263 + s * 1442695041, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s = 0) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.03, y * 2.03, s + 1) * 0.3 + vnoise(x * 4.1, y * 4.1, s + 2) * 0.15;

// ---------------------------------------------------------------- the map
const START = [31, 47];
const keep = [START, [29, 45], [33, 44], [46, 41], [24, 41], [35, 52], [8, 42], [12, 35], [70, 86], [80, 12], [30, 22], [36, 26], [26, 28]];
const coast = (x) => Math.round(N * 0.84 + 14 * Math.sin(x / 37) + 22 * (fbm(x / 60, 3) - 0.5));
// a broken hull piece lying across the open ground, and a ruined wall
const hull = (x, y) => Math.abs((y - 140) - (x - 200) * 0.35) < 6 && x > 200 && x < 290 && hash(x >> 2, y >> 2, 4) > 0.12;
const wall = (x, y) => (y === 90 && x > 100 && x < 160 && hash(x >> 1, 3, 5) > 0.2) || (x === 100 && y > 90 && y < 130);
const rows = [];
let trees = 0;
for (let y = 0; y < N; y++) {
  let row = '';
  for (let x = 0; x < N; x++) {
    const c = coast(x);
    const clear = keep.some(([a, b]) => Math.hypot(x - a, y - b) < 7);
    let ch = '.';
    const f = fbm(x / 45, y / 45, 7), r = hash(x, y, 9);
    if (y > c) ch = '~';
    else if (y > c - 3) ch = r < 0.5 ? ':' : r < 0.53 ? 'S' : '.';
    else if (clear) ch = r < 0.3 ? ',' : '.';
    else if (hull(x, y)) ch = 'H';
    else if (wall(x, y)) ch = 'W';
    else if (fbm(x / 30, y / 30, 21) > 0.74) ch = '#';
    else if (f > 0.5) ch = r < 0.2 + (f - 0.5) ? 'T' : r < 0.25 ? 'F' : r < 0.27 ? 'L' : r < 0.28 ? 'D' : ',';
    else if (f > 0.42) ch = r < 0.06 ? 'T' : r < 0.075 ? 'B' : r < 0.09 ? 'J' : r < 0.1 ? '*' : ',';
    else ch = r < 0.006 ? 'r' : r < 0.009 ? 'o' : r < 0.0105 ? 'A' : r < 0.012 ? 'q' : r < 0.04 ? 'e' : r < 0.05 ? 'R' : r < 0.25 ? ',' : '.';
    if (ch === 'T') trees++;
    row += ch;
  }
  rows.push(row);
}
writeFileSync(new URL('big.map.txt', out), rows.join('\n') + '\n');

// ---------------------------------------------------------------- where it lies, and the land
const SIZE = 256, CELL = 64, OX = 8000, OY = 13600;
// The real legend has every char used here but one: q, a prop it has no size for, to try the
// stand-ins' grey fallback.
const legend = {
  chars: { q: { tile: 'tundra', blocked: true, prop: 'old pylon foot' } },
  land: { height: 'test/maps/big.height.png', ox: OX, oy: OY },
};
writeFileSync(new URL('big.json', out), JSON.stringify(legend, null, 1) + '\n');

// Heights: a coast where the map's is, low hills behind it, and ranges to the north, east and west.
const px = new Uint16Array(SIZE * SIZE);
for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
  const tx = i * CELL + CELL / 2, ty = j * CELL + CELL / 2;
  const lx = tx - OX, ly = ty - OY; // map tiles
  const shore = N * 0.84 + 30 * (fbm(tx / 900, 1, 3) - 0.5) * 8;
  let m = (shore - ly) * 0.03 + 60 * fbm(tx / 700, ty / 700, 4); // rises slowly from the sea
  const ridge = (a) => 1 - Math.abs(2 * a - 1);
  const north = Math.max(0, Math.min(1, (OY - 2500 - ty) / 2500));
  const sides = Math.max(0, Math.min(1, (Math.abs(lx - 256) - 3500) / 2500));
  m += (north + sides * 0.7) * 2400 * ridge(fbm(tx / 1800, ty / 1800, 5)) ** 2;
  if (Math.hypot(tx - 8192, ty - 8192) > 7600) m = Math.min(m, -60 - (Math.hypot(tx - 8192, ty - 8192) - 7600) * 0.1); // sea around the land
  px[j * SIZE + i] = Math.max(0, Math.min(65535, Math.round((m + 512) * 16)));
}
writeFileSync(new URL('big.height.png', out), png16(px, SIZE, SIZE));
console.log(`test/maps/big.map.txt: ${N} x ${N}, ${trees} pines; big.height.png ${SIZE} x ${SIZE}`);

function png16(data, w, h) {
  const raw = Buffer.alloc((w * 2 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.writeUInt16BE(data[y * w + x], y * (w * 2 + 1) + 1 + x * 2);
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, body) => {
    const t = Buffer.concat([Buffer.from(type), body]), len = Buffer.alloc(4), c = Buffer.alloc(4);
    len.writeUInt32BE(body.length); c.writeUInt32BE(crc(t));
    return Buffer.concat([len, t, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 16; ihdr[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
