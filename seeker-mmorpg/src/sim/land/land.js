// The land, loaded: the plan, the fields (decoded PNGs, one value per 16-tile cell), the
// lines, the sites with their stamps, and the growth, finds and creature tables, in one object that
// chunk.js reads. Whatever reads the files is handed in, so the same code runs in Node (fs
// and zlib) and in a page or worker (fetch and inflateBrowser).
//
//   loadLand(read, readBytes, inflate) -> land
//     read(f):      text of a content file, f relative to content/ ("land/plan.json")
//     readBytes(f): its bytes, a Uint8Array
//     inflate:      as png.js wants it
//
// Some things are worked out once here so a chunk stays cheap: the distance to the sea per
// cell, which cells stand above their neighbours, the line segments sorted into buckets, the
// stamps placed, every mark's land tile, and the cairns of the fog road.

import { decodePng } from './png.js';
import { parseStamp } from './stamp.js';

export const BUCKET = 256; // tiles a side of a bucket of line segments
const FIELDS = ['height', 'ground', 'region', 'wet', 'heat', 'fog'];

// How far past a line a chunk may ask about it, in tiles (growth.json's and ranges.json's
// largest "near" for that kind of line).
export const REACH = { river: 64, road: 44, scar: 224, hull: 44 };

export async function loadLand(read, readBytes, inflate) {
  const json = async (f) => JSON.parse(await read(f));
  const [plan, fields, lines, sites, growth, ranges, finds] = await Promise.all(
    ['land/plan.json', 'land/world/fields.json', 'land/world/lines.json', 'land/world/sites.json', 'land/growth.json', 'land/ranges.json', 'land/finds.json'].map(json));
  const pngs = await Promise.all(FIELDS.map(async (f) => decodePng(await readBytes(`land/world/${f}.png`), inflate)));
  const stampNames = [...new Set(sites.map((s) => s.stamp).filter(Boolean))];
  const stampText = await Promise.all(stampNames.map((n) => read(`places/${n}.map.txt`)));
  const stamps = Object.fromEntries(stampNames.map((n, i) => [n, parseStamp(stampText[i], n)]));
  const f = Object.fromEntries(FIELDS.map((n, i) => [n, pngs[i].data]));
  const land = prepareLand({ plan, fields, lines, sites, growth, ranges, finds, stamps, ...f });
  // the strip's index (landmap.js), when it has been made
  land.index = await read('land/world/strip.json').then(JSON.parse, () => null);
  return land;
}

// A short digest of everything a chunk is made from, so an index made from another land is
// known to be stale.
function digest(raw) {
  let h = 0x811c9dc5;
  const mix = (v) => { h = Math.imul(h ^ v, 0x01000193) >>> 0; };
  const text = JSON.stringify([raw.plan, raw.fields, raw.lines, raw.sites, raw.growth, raw.ranges, raw.finds || null, Object.values(raw.stamps).map((s) => [s.rows, s.marks, s.anchor])]);
  for (let i = 0; i < text.length; i++) mix(text.charCodeAt(i));
  for (const f of FIELDS) { const a = raw[f]; for (let i = 0; i < a.length; i += 5) mix(a[i]); }
  return h.toString(16);
}

// Everything worked out once. Exported so a tool can hand in files it read itself.
export function prepareLand(raw) {
  const { plan, fields, lines, sites, stamps } = raw;
  const N = fields.size, T = fields.cell;
  const land = {
    ...raw, N, T, size: N * T,
    seed: plan.seed | 0,
    seaRaw: (plan.sea + 512) * 16, // height.png's value at sea level
    groundId: Object.fromEntries(fields.ground.map((g, i) => [g, i])),
  };
  land.seaDist = seaDistance(raw.height, N, land.seaRaw, T);
  land.ridge = ridges(raw.height, N);
  [land.slopeX, land.slopeY] = slopes(raw.height, N);

  // line segments: [ax, ay, bx, by, w] per segment, bucketed by what each could reach
  land.segs = {};
  const add = (kind, list) => {
    const s = [];
    for (const l of list) for (let i = 1; i < l.pts.length; i++) s.push(l.pts[i - 1][0], l.pts[i - 1][1], l.pts[i][0], l.pts[i][1], l.w | 0);
    land.segs[kind] = bucket(s, REACH[kind], N * T);
  };
  add('river', lines.rivers);
  add('road', lines.roads);
  add('scar', [lines.scar]);
  // hull pieces as lines along their heading; the stamped ones (the wreck, the hull field) by
  // their site
  const hulls = lines.hulls.map((u) => {
    const a = (u.dir * Math.PI) / 180, dx = Math.round((Math.cos(a) * u.len) / 2), dy = Math.round((Math.sin(a) * u.len) / 2);
    return { w: 8, pts: [[u.x - dx, u.y - dy], [u.x + dx, u.y + dy]] };
  });
  for (const s of sites) if (s.stamp === 'wreck' || s.stamp === 'hullfield') hulls.push({ w: 16, pts: [[s.x, s.y], [s.x, s.y]] });
  add('hull', hulls);
  land.site = Object.fromEntries(sites.map((s) => [s.name, s]));

  // the stamps where they lie, and every mark's land tile
  land.placed = [];
  land.marks = {};
  for (const s of sites) {
    const st = stamps[s.stamp];
    if (!st) continue;
    const x0 = s.x - st.anchor[0], y0 = s.y - st.anchor[1];
    land.placed.push({ name: s.stamp, x0, y0, w: st.w, h: st.h, rows: st.rows });
    for (const [m, [mx, my]] of Object.entries(st.marks)) {
      if (land.marks[m]) throw new Error(`mark "${m}" is named twice in the land`);
      land.marks[m] = [x0 + mx, y0 + my];
    }
  }
  land.cairns = fogCairns(land);
  land.version = `${plan.seed}.${plan.version}`;
  land.digest = digest(raw);
  return land;
}

// Segments into buckets of BUCKET tiles, each segment in every bucket its box (grown by its
// width and the reach) touches. Returns { s: Int32Array of segments, at: Map(bucket -> [i]) }.
function bucket(list, reach, size) {
  const s = Int32Array.from(list), at = new Map(), B = size / BUCKET;
  for (let i = 0; i < s.length; i += 5) {
    const g = reach + s[i + 4];
    const x0 = Math.max(0, Math.floor((Math.min(s[i], s[i + 2]) - g) / BUCKET)), x1 = Math.min(B - 1, Math.floor((Math.max(s[i], s[i + 2]) + g) / BUCKET));
    const y0 = Math.max(0, Math.floor((Math.min(s[i + 1], s[i + 3]) - g) / BUCKET)), y1 = Math.min(B - 1, Math.floor((Math.max(s[i + 1], s[i + 3]) + g) / BUCKET));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * B + x;
      if (!at.has(k)) at.set(k, []);
      at.get(k).push(i);
    }
  }
  return { s, at, B };
}

// Tiles from each cell to the nearest cell under the sea, by a two-pass chamfer (16 a step
// across, 23 a step corner to corner, then scaled to tiles). Capped at 65 535.
function seaDistance(height, N, seaRaw, T) {
  const d = new Uint32Array(N * N).fill(1 << 24);
  for (let i = 0; i < N * N; i++) if (height[i] < seaRaw) d[i] = 0;
  const pass = (y0, y1, dy, x0, x1, dx) => {
    for (let y = y0; y !== y1; y += dy) for (let x = x0; x !== x1; x += dx) {
      const i = y * N + x;
      let v = d[i];
      const px = x - dx, py = y - dy;
      if (px >= 0 && px < N) v = Math.min(v, d[i - dx] + 16);
      if (py >= 0 && py < N) {
        v = Math.min(v, d[i - dy * N] + 16);
        if (px >= 0 && px < N) v = Math.min(v, d[i - dy * N - dx] + 23);
        const qx = x + dx;
        if (qx >= 0 && qx < N) v = Math.min(v, d[i - dy * N + dx] + 23);
      }
      d[i] = v;
    }
  };
  pass(0, N, 1, 0, N, 1);
  pass(N - 1, -1, -1, N - 1, -1, -1);
  const out = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) out[i] = Math.min(65535, (d[i] * T) >> 4);
  return out;
}

// Each cell's slope east and south, in height.png units per cell, from its two neighbours.
function slopes(h, N) {
  const sx = new Int32Array(N * N), sy = new Int32Array(N * N);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    sx[i] = (h[i + 1] - h[i - 1]) >> 1; sy[i] = (h[i + N] - h[i - N]) >> 1;
  }
  return [sx, sy];
}

// 1 where a cell stands more than 2 m over the mean of the eight round it.
function ridges(h, N) {
  const r = new Uint8Array(N * N);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    const s = h[i - N - 1] + h[i - N] + h[i - N + 1] + h[i - 1] + h[i + 1] + h[i + N - 1] + h[i + N] + h[i + N + 1];
    if (h[i] * 8 - s > 32 * 8) r[i] = 1;
  }
  return r;
}

// How far one sees, in tiles, for a fog value 0 to 255: 250 in clear air, 60 in the thickest.
export const sight = (fog) => 250 - ((fog * 190) >> 8);

// The fog road's cairns between the fogroad and village sites: along the road, each at seven
// tenths of how far one sees where the last one stands, a tile off the road's side.
function fogCairns(land) {
  const road = land.lines.roads.find((r) => r.name === 'the fog road');
  const a = land.site.fogroad, b = land.site.village;
  if (!road || !a || !b) return [];
  const near = (s) => {
    let best = 0, bd = Infinity;
    road.pts.forEach(([x, y], i) => { const d = (x - s.x) ** 2 + (y - s.y) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  };
  let i0 = near(a), i1 = near(b);
  const step = i1 >= i0 ? 1 : -1;
  const out = [], side = (road.w >> 1) + 2;
  let gap = 0, need = spacing(land, road.pts[i0]);
  for (let i = i0; i !== i1; i += step) {
    const [ax, ay] = road.pts[i], [bx, by] = road.pts[i + step];
    const len = Math.round(Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2));
    for (let t = 1; t <= len; t++) {
      if (++gap < need) continue;
      const x = ax + Math.round(((bx - ax) * t) / len), y = ay + Math.round(((by - ay) * t) / len);
      if ((x - b.x) ** 2 + (y - b.y) ** 2 < (need >> 1) ** 2) return out; // the village is in sight
      // to the right of the way, as one walks from the hut
      const nx = len ? -Math.round(((by - ay) * side) / len) : side, ny = len ? Math.round(((bx - ax) * side) / len) : 0;
      out.push([x + nx, y + ny]);
      gap = 0; need = spacing(land, [x, y]);
    }
  }
  return out;
}
const spacing = (land, [x, y]) => (sight(land.fog[Math.floor(y / land.T) * land.N + Math.floor(x / land.T)]) * 7) / 10 | 0;
