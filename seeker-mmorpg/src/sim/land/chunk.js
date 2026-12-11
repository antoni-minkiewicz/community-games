// One chunk of the land as tiles: 32 x 32 legend characters, worked out from the fields, the
// lines, the growth table, the stamps and dice. Nothing is stored; the same land and chunk
// number always give the same tiles. Whole numbers wherever a choice is made, and dice from
// a hash of (seed, x, y, purpose), never Math.random.
//
//   makeChunk(land, legend, cx, cy)  -> Uint8Array(1024) of legend character codes, row by row
//   chunkHomes(land, legend, cx, cy, kinds) -> [{ kind, x, y, id }] creature homes in land tiles
//
// In order: ground from the fields (each tile takes the class of the cell under a position
// pushed about by smooth dice, so cell edges wander), the sea by height with a beach, steep
// ground and rock as cliff, the scar as ash, rivers, roads, then growth.json's rows, the
// stamps on top, and the fog road's cairns. When this changes on purpose, CHUNK_VERSION goes
// up, and so does the land's version a save carries.

import { REACH, BUCKET } from './land.js';
import { placeFinds } from './finds.js';

export const CHUNK = 32;
export const CHUNK_VERSION = 3; // 2: the legend's renamed letters (cairn o, deck t); 3: woods that change, and finds
export const M = 4, G = CHUNK + 2 * M; // a margin of tiles round the chunk for looking at neighbours
const FAR = 255;

export const GROUND_CHAR = {
  'deep sea': '~', sea: '~', sand: ':', 'tidal flat': ';', marsh: '%', moss: ',', 'fog pines': '.',
  'open pines': '.', burn: 'a', 'burn edge': '.', 'hot ground': 'h', heather: 'e', 'tree line': 'e',
  scree: 'x', snow: 's', rock: '#', river: ',', lake: '~', ash: 'a', salt: '$', ice: 'i',
};
const code = (c) => c.charCodeAt(0);
const WATER = code('~'), SAND = code(':'), CLIFF = code('#'), ASH = code('a'), ROAD = code('-'), CAIRN = code('o'), KEEP = code('_');

// ---------------------------------------------------------------- dice

export function dice(seed, x, y, p) {
  let h = Math.imul(seed ^ 0x2545f491, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15) ^ x, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ y, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ p, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
}
const P = { JX: 1, JY: 2, JIT: 3, CLIFF: 4, BAND: 5, LINE: 6, HOME: 7, NORTH: 8, RIVER: 9, STAND: 11 }; // purposes; growth rows use 100 +

// Smooth dice: 0 to 255, from corners every `s` tiles, blended in whole numbers.
export function smoothDice(seed, x, y, s, p) {
  const gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x - gx * s, fy = y - gy * s;
  const a = dice(seed, gx, gy, p) & 255, b = dice(seed, gx + 1, gy, p) & 255;
  const c = dice(seed, gx, gy + 1, p) & 255, d = dice(seed, gx + 1, gy + 1, p) & 255;
  return (((a * (s - fx) + b * fx) * (s - fy) + (c * (s - fx) + d * fx) * fy) / (s * s)) | 0;
}

// ---------------------------------------------------------------- prepared once per land

function prepared(land, legend) {
  if (land._chunk && land._chunk.legend === legend) return land._chunk;
  const gid = land.groundId, bit = (names) => (names || []).reduce((m, n) => (gid[n] === undefined ? m : m | (1 << gid[n])), 0);
  const rbit = (ids) => (ids || []).reduce((m, r) => m | (1 << r), 0);
  const gch = new Uint8Array(32);
  land.fields.ground.forEach((g, i) => { gch[i] = code(GROUND_CHAR[g] || '.'); });
  const blocked = new Uint8Array(128);
  for (const [c, d] of Object.entries(legend.chars)) if (d.blocked) blocked[code(c)] = 1;
  const g = land.growth, rows = [];
  (g._order || Object.keys(g).filter((k) => !k.startsWith('_'))).forEach((name, n) => {
    const r = g[name];
    if (!r || !legend.chars[r.char]) return;
    rows.push({
      name, p: 100 + n, ch: code(r.char), cover: !!r.tile, clears: !!r.clears,
      regions: rbit(r.regions), ground: bit(r.ground),
      near: Object.entries(r.near || {}).map(([w, [lo, hi]]) => [w, lo, hi]),
      anyNear: !!r.any_near,
      stands: !!r.stands, standMin: r.stand_min ?? -1, standMax: r.stand_max ?? 256, onRidge: !!r.ridge,
      every: r.every | 0, thin: r.thin, thinBand: r.thin && typeof r.thin === 'object' ? [Object.keys(r.thin)[0], ...Object.values(r.thin)[0]] : null, byGround: Object.entries(r.every_ground || {}).map(([n, e]) => [gid[n], e | 0]), everyThin: r.every_thin | 0,
      fogMin: r.fog_min ?? -1, fogMax: r.fog_max ?? 256, wetMin: r.wet_min ?? -1, wetMax: r.wet_max ?? 256, heatMin: r.heat_min ?? -1, heatMax: r.heat_max ?? 256,
      under: r.under, north: !!r.north_face, band: r.band, line: r.line, patch: r.patch, patchEvery: r.patch_every | 0,
    });
  });
  const fogpine = rows.find((r) => r.name === 'fogpine');
  const kiln = land.site.kiln;
  const c = land.plan.climate || {};
  // the stands: how many eighths of a row's `every` each value of the stand field asks for (0: nothing grows)
  const st = g._stands || {}, times = new Uint8Array(256).fill(8);
  let from = 0;
  for (const [upto, eighths] of st.bands || []) { times.fill(eighths, from, upto + 1); from = upto + 1; }
  land._chunk = {
    legend, gch, blocked, rows, fogpine, kiln, rowsFor: new Map(),
    stands: { size: st.size || 48, fine: st.fine || 13, wet: st.wet ?? 0, pull: st.pull | 0, times }, stand: new Uint8Array(G * G), rock: gid.rock,
    treeLine: ((c.treeLine ?? 1000) + 512) * 16, snowLine: ((c.snow ?? 1450) + 512) * 16,
    pine: bit(['fog pines', 'open pines']), lake: gid.lake, river: gid.river,
    flatKeep: bit(['tidal flat', 'marsh', 'lake', 'hot ground', 'river']), seaBits: bit(['sea', 'deep sea']),
    shut: land.plan.roadCost?.shutWidth || 6,
    // scratch, reused chunk to chunk
    cls: new Uint8Array(G * G), hgt: new Int32Array(G * G), wet: new Uint8Array(G * G), heat: new Uint8Array(G * G),
    fog: new Uint8Array(G * G), reg: new Uint8Array(G * G), ridge: new Uint8Array(G * G), north: new Uint8Array(G * G),
    steep: new Uint8Array(G * G), sea: new Uint16Array(G * G),
    ch: new Uint8Array(CHUNK * CHUNK), stamped: new Uint8Array(CHUNK * CHUNK),
    river: new Uint8Array(CHUNK * CHUNK), riverW: new Uint8Array(CHUNK * CHUNK), road: new Uint8Array(CHUNK * CHUNK),
    scar: new Uint8Array(CHUNK * CHUNK), hull: new Uint8Array(CHUNK * CHUNK), onLine: new Uint8Array(CHUNK * CHUNK),
    vent: new Uint16Array(CHUNK * CHUNK),
  };
  return land._chunk;
}

// ---------------------------------------------------------------- the chunk

export function makeChunk(land, legend, cx, cy) {
  return work(land, legend, cx, cy).ch.slice();
}

function work(land, legend, cx, cy) {
  const k = prepared(land, legend), { N, seed } = land;
  const X0 = cx * CHUNK, Y0 = cy * CHUNK, GX = X0 - M, GY = Y0 - M;
  k.X0 = X0; k.Y0 = Y0;
  const SX = land.slopeX, SY = land.slopeY, H = land.height, GR = land.ground, WT = land.wet, HT = land.heat, FG = land.fog, RG = land.region, SD = land.seaDist, RD = land.ridge;
  const cell = (v) => (v < 0 ? 0 : v >= N ? N - 1 : v);

  // 1. the fields under every tile of the chunk and its margin
  for (let gy = 0; gy < G; gy++) {
    const y = GY + gy, vy = y - 8, cy0 = vy >> 4, wy = 2 * (vy & 15) + 1;
    const r0 = cell(cy0) * N, r1 = cell(cy0 + 1) * N;
    for (let gx = 0; gx < G; gx++) {
      const x = GX + gx, vx = x - 8, cx0 = vx >> 4, wx = 2 * (vx & 15) + 1;
      const c0 = cell(cx0), c1 = cell(cx0 + 1);
      const i00 = r0 + c0, i10 = r0 + c1, i01 = r1 + c0, i11 = r1 + c1;
      const w00 = (32 - wx) * (32 - wy), w10 = wx * (32 - wy), w01 = (32 - wx) * wy, w11 = wx * wy;
      const g = gy * G + gx;
      k.hgt[g] = (H[i00] * w00 + H[i10] * w10 + H[i01] * w01 + H[i11] * w11) >> 10;
      k.wet[g] = (WT[i00] * w00 + WT[i10] * w10 + WT[i01] * w01 + WT[i11] * w11) >> 10;
      k.heat[g] = (HT[i00] * w00 + HT[i10] * w10 + HT[i01] * w01 + HT[i11] * w11) >> 10;
      k.fog[g] = (FG[i00] * w00 + FG[i10] * w10 + FG[i01] * w01 + FG[i11] * w11) >> 10;
      k.sea[g] = (SD[i00] * w00 + SD[i10] * w10 + SD[i01] * w01 + SD[i11] * w11) >> 10;
      // the slope, in height.png units per cell (24 m), blended from the cells' own
      const sx = (SX[i00] * w00 + SX[i10] * w10 + SX[i01] * w01 + SX[i11] * w11) >> 10;
      const sy = (SY[i00] * w00 + SY[i10] * w10 + SY[i01] * w01 + SY[i11] * w11) >> 10;
      k.north[g] = sy > 8 + (smoothDice(seed, x, y, 8, P.NORTH) >> 3) ? 1 : 0; // higher to the south: the ground faces north
      // cliff where it is steeper than about 0.9, the edge wandering with smooth dice
      const lim = 345 * (200 + (smoothDice(seed, x, y, 8, P.CLIFF) >> 1)) >> 8;
      k.steep[g] = sx * sx + sy * sy > lim * lim ? 1 : 0;
      // the ground class: the cell under a position pushed up to 6 tiles by smooth dice
      const jx = x + ((smoothDice(seed, x, y, 8, P.JX) * 13) >> 8) - 6 + (dice(seed, x, y, P.JIT) % 3) - 1;
      const jy = y + ((smoothDice(seed, x, y, 8, P.JY) * 13) >> 8) - 6 + ((dice(seed, x, y, P.JIT) >>> 8) % 3) - 1;
      const ci = cell(jy >> 4) * N + cell(jx >> 4);
      k.cls[g] = GR[ci];
      const ri = cell(y >> 4) * N + cell(x >> 4);
      k.reg[g] = RG[ri];
      k.ridge[g] = RD[ri];
    }
  }

  // 2. the lines near the chunk: distance from each tile to their edge, and whether on one
  lineDistances(k, land, X0, Y0);
  ventDistances(k, land, X0, Y0);

  // stamps near enough that their water should meet the land's
  const wet = [];
  for (const s of land.placed) if (s.x0 - SHORE < X0 + CHUNK && s.y0 - SHORE < Y0 + CHUNK && s.x0 + s.w + SHORE > X0 && s.y0 + s.h + SHORE > Y0) wet.push(s);

  // 3. ground, sea, cliff, the scar, rivers, roads
  const ch = k.ch, sea = land.seaRaw;
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const t = ty * CHUNK + tx, g = (ty + M) * G + tx + M, c = k.cls[g], h = k.hgt[g];
    let v = k.gch[c];
    if (h < sea || (wet.length && stampWater(wet, X0 + tx, Y0 + ty, h - sea))) v = WATER;
    else if ((k.seaBits >> c) & 1) v = SAND;
    else if (h < sea + 24 && !((k.flatKeep >> c) & 1) && k.sea[g] < 48) v = SAND; // the beach: under 1.5 m by the sea
    else if (k.steep[g]) v = CLIFF;
    const on = k.onLine[t];
    if (h >= sea) {
      if (on & 4) v = ASH;
      if (on & 1) v = WATER;
      if ((on & 2) && (!(on & 1) || k.riverW[t] < k.shut)) v = ROAD;
    }
    ch[t] = v;
    k.stamped[t] = 0;
  }

  // 4. growth
  grow(k, land, X0, Y0);

  // 4b. things to come across (finds.js), on what growth left
  placeFinds(k, land, X0, Y0);

  // 5. stamps, then the fog road's cairns
  for (const s of land.placed) {
    if (s.x0 >= X0 + CHUNK || s.y0 >= Y0 + CHUNK || s.x0 + s.w <= X0 || s.y0 + s.h <= Y0) continue;
    const ya = Math.max(Y0, s.y0), yb = Math.min(Y0 + CHUNK, s.y0 + s.h), xa = Math.max(X0, s.x0), xb = Math.min(X0 + CHUNK, s.x0 + s.w);
    for (let y = ya; y < yb; y++) {
      const row = s.rows[y - s.y0];
      for (let x = xa; x < xb; x++) {
        const v = row.charCodeAt(x - s.x0), t = (y - Y0) * CHUNK + x - X0;
        k.stamped[t] = 1;
        if (v !== KEEP) ch[t] = v;
      }
    }
  }
  for (const [x, y] of land.cairns) {
    if (x < X0 || y < Y0 || x >= X0 + CHUNK || y >= Y0 + CHUNK) continue;
    const t = (y - Y0) * CHUNK + x - X0;
    if (ch[t] !== WATER && !k.stamped[t]) ch[t] = CAIRN;
  }
  return k;
}

// Low land just south of a stamp, below the stamp's own water on its last row, is water too,
// less of it the further out: so a hand-drawn shore meets the land's (the sea is south).
const SHORE = 12;
function stampWater(list, x, y, above) {
  if (above >= SHORE * 6) return false;
  for (const s of list) {
    const cy = s.y0 + s.h - 1;
    if (y <= cy) continue;
    const cx = x < s.x0 ? s.x0 : x >= s.x0 + s.w ? s.x0 + s.w - 1 : x;
    const d = Math.max(Math.abs(x - cx), y - cy);
    if (d < SHORE && above < (SHORE - d) * 6 && s.rows[cy - s.y0].charCodeAt(cx - s.x0) === WATER) return true;
  }
  return false;
}

// Squared distance from a point to a segment, all in half tiles.
function segDist2(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
  const t = wx * vx + wy * vy;
  if (t <= 0) return wx * wx + wy * wy;
  const L = vx * vx + vy * vy;
  if (t >= L) return (px - bx) * (px - bx) + (py - by) * (py - by);
  const c = wx * vy - wy * vx;
  return (c * c) / L;
}

const LINES = [['river', 1, 'river'], ['road', 2, 'road'], ['scar', 4, 'scar'], ['hull', 8, 'hull']];
// For each tile of the chunk: tiles from the edge of the nearest river, road, scar and hull
// piece (0 on it, 255 for far), and in onLine a bit for each it lies on.
function lineDistances(k, land, X0, Y0) {
  k.onLine.fill(0); k.riverW.fill(0);
  for (const [kind, flag, arr] of LINES) {
    const dist = k[arr];
    dist.fill(FAR);
    const { s, at, B } = land.segs[kind];
    const list = at.get(Math.floor(Y0 / BUCKET) * B + Math.floor(X0 / BUCKET));
    if (!list) continue;
    const reach = REACH[kind];
    for (const i of list) {
      const w = s[i + 4], g = reach + (w >> 1) + 1, odd = w & 1;
      const xa = Math.max(X0, Math.min(s[i], s[i + 2]) - g - 2), xb = Math.min(X0 + CHUNK - 1, Math.max(s[i], s[i + 2]) + g + 2);
      const ya = Math.max(Y0, Math.min(s[i + 1], s[i + 3]) - g - 2), yb = Math.min(Y0 + CHUNK - 1, Math.max(s[i + 1], s[i + 3]) + g + 2);
      if (xa > xb || ya > yb) continue;
      // in half tiles: a tile's middle is 2x + 1; an odd-width line runs through tile middles
      const ax = 2 * s[i] + odd, ay = 2 * s[i + 1] + odd, bx = 2 * s[i + 2] + odd, by = 2 * s[i + 3] + odd;
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        // a river's banks wander up to two tiles either way, slowly
        const wx = flag === 1 ? ((smoothDice(land.seed, x, y, 24, P.RIVER) * 9) >> 8) - 4 : 0;
        const wy = flag === 1 ? ((smoothDice(land.seed, x, y, 24, P.RIVER + 1) * 9) >> 8) - 4 : 0;
        const d2 = segDist2(2 * x + 1 + wx, 2 * y + 1 + wy, ax, ay, bx, by);
        const t = (y - Y0) * CHUNK + x - X0;
        if (d2 <= w * w) {
          dist[t] = 0; k.onLine[t] |= flag;
          if (flag === 1 && w > k.riverW[t]) k.riverW[t] = w;
          continue;
        }
        const d = (Math.floor(Math.sqrt(d2)) - w) >> 1;
        if (d < dist[t]) dist[t] = d > FAR ? FAR : d;
      }
    }
  }
}

// Tiles from the edge of each warm patch of plan.json's vents.
function ventDistances(k, land, X0, Y0) {
  k.vent.fill(9999);
  for (const v of land.plan.vents || []) {
    const r = v.r + 48;
    if (v.x + r < X0 || v.x - r > X0 + CHUNK || v.y + r < Y0 || v.y - r > Y0 + CHUNK) continue;
    for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
      const dx = X0 + tx - v.x, dy = Y0 + ty - v.y, d = Math.floor(Math.sqrt(dx * dx + dy * dy)) - v.r, t = ty * CHUNK + tx;
      const e = d < 0 ? 0 : d;
      if (e < k.vent[t]) k.vent[t] = e;
    }
  }
}

// ---------------------------------------------------------------- growth

// Tiles from tile (tx, ty) of the chunk to the nearest thing of a kind growth.json names.
function near(k, land, what, tx, ty) {
  const t = ty * CHUNK + tx, g = (ty + M) * G + tx + M, sea = land.seaRaw;
  switch (what) {
    case 'sea': return k.hgt[g] < sea ? 0 : k.sea[g];
    case 'high water': {
      if (k.hgt[g] < sea) return FAR;
      for (let r = 1; r <= 2; r++) if (k.hgt[g - r] < sea || k.hgt[g + r] < sea || k.hgt[g - r * G] < sea || k.hgt[g + r * G] < sea) return r - 1;
      return FAR;
    }
    case 'river': return k.river[t];
    case 'still water': {
      for (let r = 1; r <= M; r++) for (const o of [-r, r, -r * G, r * G]) if (k.cls[g + o] === k.lake) return r - 1;
      return FAR;
    }
    case 'cliff': {
      for (let r = 1; r <= M; r++) for (const o of [-r, r, -r * G, r * G, -r * G - r, -r * G + r, r * G - r, r * G + r]) if (k.steep[g + o] || k.cls[g + o] === k.rock) return r - 1;
      return FAR;
    }
    case 'scar': return k.scar[t];
    case 'road': return k.road[t];
    case 'hull': return k.hull[t];
    case 'vent': return k.vent[t];
    case 'kiln': {
      if (!k.kiln) return 9999;
      const dx = k.X0 + tx - k.kiln.x, dy = k.Y0 + ty - k.kiln.y;
      return Math.floor(Math.sqrt(dx * dx + dy * dy));
    }
    case 'tree line': return (Math.abs(k.hgt[g] - k.treeLine) * 8 / 3 / 16) | 0; // a metre of height is about 2.7 tiles of slope
    case 'snow line': return (Math.abs(k.hgt[g] - k.snowLine) * 8 / 3 / 16) | 0;
    case 'pine edge': {
      const pine = (k.pine >> k.cls[g]) & 1;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (((k.pine >> k.cls[g + dy * G + dx]) & 1) !== pine) return Math.max(Math.abs(dx), Math.abs(dy)) - 1;
      }
      return FAR;
    }
    default: return FAR;
  }
}

// The rows that can grow in a region on a ground class, in order: worked out once for each pair.
function rowsFor(k, reg, cls) {
  let rows = k.rowsFor.get(reg * 32 + cls);
  if (!rows) k.rowsFor.set(reg * 32 + cls, rows = k.rows.filter((r) => ((r.regions >> reg) & 1) && ((r.ground >> cls) & 1)));
  return rows;
}

// Whether a row of growth.json fits a tile of its region and ground, before its density.
function fits(k, land, r, tx, ty, g) {
  if (k.fog[g] < r.fogMin || k.fog[g] > r.fogMax || k.wet[g] < r.wetMin || k.wet[g] > r.wetMax || k.heat[g] < r.heatMin || k.heat[g] > r.heatMax) return false;
  if (k.stand[g] < r.standMin || k.stand[g] > r.standMax || (r.onRidge && !k.ridge[g])) return false;
  if (r.near.length) {
    let any = false, all = true;
    for (const [w, lo, hi] of r.near) {
      let lim = hi;
      if (r.band) lim = Math.min(hi, r.band[0] + (smoothDice(land.seed, X(k, tx), Y(k, ty), 8, P.BAND) % (r.band[1] - r.band[0] + 1)));
      const d = near(k, land, w, tx, ty);
      if (d >= lo && d <= lim) any = true; else all = false;
    }
    if (r.anyNear ? !any : !all) return false;
  }
  return true;
}
const X = (k, tx) => k.X0 + tx, Y = (k, ty) => k.Y0 + ty;

// The stand field under every tile of the chunk and its margin, 0 to 255: smooth dice at two
// sizes, from the tile's place in the land alone, pulled up a little on wet ground and down
// on dry. Low is a glade, high a thicket; growth.json's _stands says where each begins.
function stands(k, land) {
  const { size, fine, wet, pull } = k.stands, seed = land.seed, GX = k.X0 - M, GY = k.Y0 - M;
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const g = gy * G + gx, x = GX + gx, y = GY + gy;
    let v = (smoothDice(seed, x, y, size, P.STAND) * 3 + smoothDice(seed, x, y, fine, P.STAND + 1)) >> 2;
    if (pull) v += Math.max(-pull, Math.min(pull, k.wet[g] - wet));
    k.stand[g] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
}

// One tile in how many gets a row's plant here (margin included), before any band it thins
// over: by ground, thinner on a ridge, then by the stand it is in. 0: none.
function everyAt(k, r, g) {
  let every = r.every;
  for (const [gi, e] of r.byGround) if (k.cls[g] === gi) every = e;
  if (r.thin === 'ridge' && k.ridge[g]) every = r.everyThin;
  return r.stands ? standEvery(k, every, g) : every;
}
const standEvery = (k, every, g) => { const e = k.stands.times[k.stand[g]]; return e && every ? Math.max(1, (every * e + 4) >> 3) : 0; };

// Is there a fog pine on this tile (margin included), by its own row alone.
function fogPineAt(k, land, gx, gy) {
  const r = k.fogpine, g = gy * G + gx;
  if (!r || !((r.regions >> k.reg[g]) & 1) || !((r.ground >> k.cls[g]) & 1)) return false;
  if (k.fog[g] < r.fogMin || k.wet[g] < r.wetMin || k.wet[g] > r.wetMax || k.hgt[g] < land.seaRaw) return false;
  const every = everyAt(k, r, g);
  return every > 0 && dice(land.seed, k.X0 - M + gx, k.Y0 - M + gy, r.p) % every === 0;
}

// Is the tile in one of a row's patches: one patch to a square of side S, its middle and its
// area by dice. Only the squares a patch could reach the tile from are looked at.
function inPatch(seed, x, y, r) {
  const S = Math.max(4, Math.round(Math.sqrt(r.patchEvery))), px = Math.floor(x / S), py = Math.floor(y / S);
  const far = r.patch[1] * 113, fx = x - px * S, fy = y - py * S; // a patch of the largest area reaches sqrt(far / 355) tiles
  const x0 = fx * fx * 355 <= far ? px - 1 : px, x1 = (S - fx) * (S - fx) * 355 <= far ? px + 1 : px;
  const y0 = fy * fy * 355 <= far ? py - 1 : py, y1 = (S - fy) * (S - fy) * 355 <= far ? py + 1 : py;
  for (let qy = y0; qy <= y1; qy++) for (let qx = x0; qx <= x1; qx++) {
    const d = dice(seed, qx, qy, r.p);
    const mx = qx * S + (d & 0xffff) % S, my = qy * S + (d >>> 16) % S, d2 = ((x - mx) ** 2 + (y - my) ** 2) * 355;
    if (d2 > far) continue;
    const area = r.patch[0] + (dice(seed, qx, qy, r.p + 50) % (r.patch[1] - r.patch[0] + 1));
    if (d2 <= area * 113) return true;
  }
  return false;
}

const OPEN = new Set([':', ';', '%', ',', '.', 'a', 'h', 'e', 'x', 's', '$', 'i'].map(code));
function grow(k, land, X0, Y0) {
  const seed = land.seed, ch = k.ch;
  stands(k, land);
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const t = ty * CHUNK + tx, g = (ty + M) * G + tx + M;
    if (!OPEN.has(ch[t]) || k.onLine[t] & 4) continue; // not on water, roads, cliffs or in the scar
    const x = X0 + tx, y = Y0 + ty;
    let plant = 0, cover = 0;
    for (const r of rowsFor(k, k.reg[g], k.cls[g])) {
      if (r.cover ? cover : plant) continue;
      if (!fits(k, land, r, tx, ty, g)) continue;
      if (r.clears) { plant = -1; cover = r.ch; break; }
      let ok;
      if (r.patch) ok = (!r.every || dice(seed, x, y, r.p) % r.every === 0) && inPatch(seed, x, y, r); // a patch, and with every, a scatter inside it
      else if (r.line) ok = smoothDice(seed, x, y, 6, P.LINE) >= 112;
      else if (r.under || r.north) {
        let under = false;
        if (r.under === 'fogpine') for (let dy = -1; dy <= 1 && !under; dy++) for (let dx = -1; dx <= 1; dx++) if (fogPineAt(k, land, tx + M + dx, ty + M + dy)) { under = true; break; }
        ok = under || (r.north && k.north[g]);
      } else if (r.every) {
        let every = everyAt(k, r, g);
        if (r.thinBand) {
          const [w, lo, hi] = r.thinBand, d = near(k, land, w, tx, ty);
          every = r.every + (((r.everyThin - r.every) * Math.min(hi - lo, Math.max(0, d - lo))) / (hi - lo) | 0);
          if (r.stands) every = standEvery(k, every, g);
        }
        ok = every > 0 && dice(seed, x, y, r.p) % every === 0;
      } else ok = true;
      if (!ok) continue;
      if (r.cover) cover = r.ch; else plant = r.ch;
      if (plant && cover) break;
    }
    if (plant > 0) ch[t] = plant;
    else if (cover) ch[t] = cover;
  }
}

// ---------------------------------------------------------------- creature homes

// Homes from ranges.json for the kinds named in `kinds` (a Set), in this chunk: each tile that
// fits a row is a home on one throw in (area x area / count). Not on blocked tiles, not under
// a stamp, never nearer a road than the row says.
export function chunkHomes(land, legend, cx, cy, kinds) {
  const k = work(land, legend, cx, cy);
  return homesOf(k, land, cx, cy, kinds);
}

export function homesOf(k, land, cx, cy, kinds) {
  const out = [], X0 = cx * CHUNK, Y0 = cy * CHUNK, gid = land.groundId, taken = new Set();
  for (const [name, r] of Object.entries(land.ranges)) {
    if (name.startsWith('_') || !kinds.has(r.kind)) continue;
    const regions = (r.regions || []).reduce((m, v) => m | (1 << v), 0);
    const ground = (r.ground || []).reduce((m, n) => (gid[n] === undefined ? m : m | (1 << gid[n])), 0);
    const also = Object.entries(r.also_near || {});
    const odds = (r.area | 0) * (r.area | 0), count = r.count | 0, p = P.HOME * 1000 + hashName(name);
    for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
      const t = ty * CHUNK + tx, g = (ty + M) * G + tx + M, x = X0 + tx, y = Y0 + ty;
      if (dice(land.seed, x, y, p) % odds >= count) continue;
      if (k.blocked[k.ch[t]] || k.stamped[t] || !((regions >> k.reg[g]) & 1)) continue;
      if (k.road[t] < (r.road | 0) || (r.road_max !== undefined && k.road[t] > r.road_max)) continue;
      if (r.heat_min !== undefined && k.heat[g] < r.heat_min) continue;
      let ok = (ground >> k.cls[g]) & 1;
      for (const [w, [lo, hi]] of also) { const d = near(k, land, w, tx, ty); if (d >= lo && d <= hi) ok = 1; }
      if (!ok) continue;
      // two rows of one kind (a hare, and a hare by the road) on one tile: one home
      if (taken.has(`${r.kind}@${x},${y}`)) continue;
      taken.add(`${r.kind}@${x},${y}`);
      for (let n = 0; n < (r.group || 1); n++) out.push({ kind: r.kind, x, y, id: `${r.kind}@${x},${y}` + (n ? `#${n + 1}` : '') });
    }
  }
  return out;
}

function hashName(s) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) & 0x3ff;
  return h;
}

// For the window: the chunk's tiles and homes from one working.
export function chunkAndHomes(land, legend, cx, cy, kinds) {
  const k = work(land, legend, cx, cy);
  return { ch: k.ch, homes: kinds && kinds.size ? homesOf(k, land, cx, cy, kinds) : [] };
}
