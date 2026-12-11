// The far land's maker (gfx/far.js asks, the page only uploads): in a worker, so the page's
// cost per frame does not grow with how far you see (rule 5 of plans/far-sight.md). It loads
// the land itself and runs the same chunk and tree functions the near land does
// (src/sim/land/chunk.js, gfx/grove.js), and sends back, for each block of 4 x 4 chunks
// (192 m), finished typed arrays:
//
//   ground  a mesh at eight tiles a quad: pos (Float32 x, y, z, metres), col (Uint8 r, g, b, 0)
//   trees   every tree of the block, packed for one draw (gfx/grove.js, packTrees)
//   big     the big things seen from far (legend.json props' "seen"): Float32 per thing
//           kind, x, y, z, turn, size (kinds in the order init gave)
//   lights  the lit ones among them, and the fires: Float32 x, y, z, reach, kind (0 fire,
//           1 cold light)
//
// Messages in: { init: { base, ox, oy, M, per, counts, big } }, then { want: [[bx, by, only],
// ...] } nearest first, which replaces what was waiting (only: past the trees' reach, the big
// things alone, from the land's finds without making a chunk: no ground, no trees). Out: { ready }, then one { block } a time.
// And { stands: n }: the stands' cast over the whole land, n x n, for the wood shell
// (gfx/shell.js), answered with { stands: Uint8Array of r, g, b, a, n }.
// No three.js here.

import { loadLand } from '../../sim/land/land.js';
import { inflateBrowser } from '../../sim/land/png.js';
import { makeChunk } from '../../sim/land/chunk.js';
import { findsIn } from '../../sim/land/finds.js';
import { chunkTrees, treeProps, packTrees } from './grove.js';
import { shadesGround, hash, standAt } from './stands.js';
import { PAL } from './palette.js';

const CHUNK = 32, BLOCK = 4, TILES = CHUNK * BLOCK, STEP = 8, Q = TILES / STEP, V = Q + 1;
let land = null, legend = null, cfg = null, want = [], busy = false, standsAsked = 0;
const T = { colour: new Int32Array(128), water: new Uint8Array(128), shade: new Uint8Array(128), big: new Int8Array(128).fill(-1), lit: new Uint8Array(128), hull: new Uint8Array(128) };
let TREE_OF = null;
const WATER = [0x3e, 0x54, 0x5b];

self.onmessage = async (e) => {
  const m = e.data;
  if (m.init) {
    cfg = m.init;
    const get = async (f) => { const r = await fetch(new URL(f, cfg.base)); if (!r.ok) throw new Error(f); return r; };
    [legend, land] = await Promise.all([
      get('legend.json').then((r) => r.json()),
      loadLand(async (f) => (await get(f)).text(), async (f) => new Uint8Array(await (await get(f)).arrayBuffer()), inflateBrowser),
    ]);
    TREE_OF = treeProps(legend);
    for (const [c, d] of Object.entries(legend.chars)) {
      const i = c.charCodeAt(0), t = legend.tiles[d.tile] || {};
      T.colour[i] = PAL[t.color] ?? 0x808080;
      T.water[i] = (t.h || 0) < 0 ? 1 : 0;
      T.shade[i] = shadesGround(d.prop) ? 1 : 0;
      T.big[i] = d.prop ? cfg.big.indexOf(d.prop) : -1;
      if (d.tile === 'hull') T.big[i] = cfg.big.indexOf('hull');
      T.lit[i] = d.prop === 'fire' ? 1 : d.prop === 'lamp' ? 2 : 0;
    }
    self.postMessage({ ready: true });
    if (standsAsked) answerStands(standsAsked);
    if (want.length && !busy) next();
    return;
  }
  if (m.want) { want = m.want; if (!busy && land) next(); }
  if (m.stands) { if (land) answerStands(m.stands); else standsAsked = m.stands; }
};

function next() {
  const w = want.shift();
  if (!w) { busy = false; return; }
  busy = true;
  const out = w[2] ? bigBlock(w[0], w[1]) : makeBlock(w[0], w[1]);
  self.postMessage({ block: out }, [out.ground.pos.buffer, out.ground.col.buffer, out.trees.at.buffer, out.trees.size.buffer, out.trees.tone.buffer, out.trees.kind.buffer, out.big.buffer, out.lights.buffer]);
  setTimeout(next, 0); // let a new list in between blocks
}

// The land's height (metres) at a point in map tiles, blended between cells' middles.
function landH(x, z) {
  const N = land.N, C = land.T, hf = land.height;
  const at = (i, j) => hf[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))] / 16 - 512;
  const u = (x + cfg.ox) / C - 0.5, v = (z + cfg.oy) / C - 0.5;
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
  return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
}

function makeBlock(bx, by) {
  const t0 = performance.now(), M = cfg.M, x0 = bx * TILES, z0 = by * TILES;
  const L = land.size / CHUNK, ROCK = 35;
  // the block's 16 chunks, as the near land would have them
  const chunks = [];
  for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) {
    const lx = bx * BLOCK + i + cfg.ox / CHUNK, ly = by * BLOCK + j + cfg.oy / CHUNK;
    chunks.push(lx < 0 || ly < 0 || lx >= L || ly >= L ? new Uint8Array(CHUNK * CHUNK).fill(ROCK) : makeChunk(land, legend, lx, ly));
  }
  const charAt = (x, z) => {
    const i = Math.max(0, Math.min(TILES - 1, x - x0)), j = Math.max(0, Math.min(TILES - 1, z - z0));
    return chunks[(j >> 5) * BLOCK + (i >> 5)][((j & 31) << 5) | (i & 31)];
  };
  // the ground: corners at the land's height, the water's at its surface
  const hv = new Float32Array(V * V);
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, h = landH(x, z);
    hv[j * V + i] = T.water[charAt(x, z)] ? Math.max(-0.4, h - 0.4) : Math.max(h, 0.3);
  }
  const pos = new Float32Array(Q * Q * 18), col = new Uint8Array(Q * Q * 24);
  let k = 0;
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
    // the quad's colour: four of its tiles, each as the near land colours it, mixed
    let r = 0, g = 0, b = 0;
    for (let s = 0; s < 4; s++) {
      const c = charAt(x0 + i * STEP + 1 + (s & 1) * 4 + (hash(i + bx * 31, j + s) * 3 | 0), z0 + j * STEP + 1 + (s >> 1) * 4 + (hash(j + by * 17, i + s) * 3 | 0));
      let cr, cg, cb;
      if (T.water[c]) [cr, cg, cb] = WATER;
      else { const h = T.colour[c]; cr = (h >> 16) & 255; cg = (h >> 8) & 255; cb = h & 255; }
      // needles and shade under the trees
      if (T.shade[c]) { cr += (0x2a - cr) * 0.35; cg += (0x2f - cg) * 0.35; cb += (0x32 - cb) * 0.35; }
      r += cr; g += cg; b += cb;
    }
    const a = hv[j * V + i], bb = hv[j * V + i + 1], c = hv[(j + 1) * V + i], d = hv[(j + 1) * V + i + 1];
    const X = (x0 + i * STEP) * M, Z = (z0 + j * STEP) * M, S = STEP * M;
    const corners = [[X, a, Z], [X + S, d, Z + S], [X + S, bb, Z], [X, a, Z], [X, c, Z + S], [X + S, d, Z + S]];
    for (const p of corners) {
      pos.set(p, k * 3);
      col[k * 4] = r / 4; col[k * 4 + 1] = g / 4; col[k * 4 + 2] = b / 4;
      k++;
    }
  }
  // the trees, every one, and the big things and lights
  const all = [], ys = [], big = [], lights = [];
  let lo = Infinity, hi = -Infinity;
  for (const h of hv) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  for (let n = 0; n < chunks.length; n++) {
    const cx0 = x0 + (n % BLOCK) * CHUNK, cz0 = z0 + Math.floor(n / BLOCK) * CHUNK, chars = chunks[n];
    for (const t of chunkTrees(chars, cx0, cz0, TREE_OF)) { all.push(t); ys.push(groundAt(hv, x0, z0, t.x, t.z)); }
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i], kb = T.big[c], lit = T.lit[c];
      if (kb < 0 && !lit) continue;
      const x = cx0 + (i & 31), z = cz0 + (i >> 5), y = groundAt(hv, x0, z0, x + 0.5, z + 0.5);
      // a wreck's hull tiles are many: one shape for each 8 x 8 of them
      if (kb >= 0 && cfg.big[kb] === 'hull' && ((x & 7) || (z & 7))) continue;
      if (kb >= 0) big.push(kb, (x + 0.5) * M, y, (z + 0.5) * M, hash(x, z + 1) * 6.283, 0.92 + 0.16 * hash(x + 9, z));
      if (lit) lights.push((x + 0.5) * M, y + (lit === 1 ? 1.1 : 1.3), (z + 0.5) * M, lit === 1 ? 2200 : 1200, lit - 1);
      // one tower in three has a cold light still in a slit (gfx/models.js)
      if (kb >= 0 && cfg.big[kb] === 'tower' && hash(x - 7, z + 29) < 1 / 3) lights.push((x + 0.5) * M, y + 16, (z + 0.5) * M, 3000, 1);
    }
  }
  const trees = packTrees(all, ys, cfg.per, cfg.counts, M);
  const ms = performance.now() - t0;
  return { bx, by, lo, hi, ground: { pos, col }, trees, big: new Float32Array(big), lights: new Float32Array(lights), ms };
}

// the far ground's height under a point (map tiles), on the block's own triangles
function groundAt(hv, x0, z0, x, z) {
  const u = Math.max(0, Math.min(Q - 1e-4, (x - x0) / STEP)), v = Math.max(0, Math.min(Q - 1e-4, (z - z0) / STEP));
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = hv[j * V + i], b = hv[j * V + i + 1], c = hv[(j + 1) * V + i], d = hv[(j + 1) * V + i + 1];
  return fu >= fv ? a + (b - a) * fu + (d - b) * fv : a + (c - a) * fv + (d - c) * fu;
}

function answerStands(n) { const rgba = stands(n); self.postMessage({ stands: rgba, n }, [rgba.buffer]); }

// The stands' cast (gfx/stands.js: a pine's tint), in thirds of 2 so a tint over 1 fits.
function stands(n) {
  const out = new Uint8Array(n * n * 4), step = land.size / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const s = standAt(Math.floor((i + 0.5) * step) - cfg.ox, Math.floor((j + 0.5) * step) - cfg.oy);
    const v = 1.04 - 0.1 * s.fir + 0.07 * (1 - s.age), c = s.hue, k = (j * n + i) * 4;
    out[k] = Math.min(255, v * (0.9 + 0.16 * c) * 170); out[k + 1] = Math.min(255, v * (0.97 + 0.07 * c) * 170); out[k + 2] = Math.min(255, v * (1.1 - 0.2 * c) * 170); out[k + 3] = 255;
  }
  return out;
}

// Past the trees' reach: a block's big things alone, from the land's finds (src/sim/land/
// finds.js), which are worked out whole without making the chunks they fall in.
function bigBlock(bx, by) {
  const t0 = performance.now(), M = cfg.M, x0 = bx * TILES, z0 = by * TILES, big = [], lights = [];
  for (const p of findsIn(land, x0 + cfg.ox, z0 + cfg.oy, x0 + TILES + cfg.ox, z0 + TILES + cfg.oy)) for (const [lx, ly, c] of p.tiles) {
    const x = lx - cfg.ox, z = ly - cfg.oy, kb = T.big[c], lit = T.lit[c];
    if (kb < 0 && !lit) continue;
    const y = Math.max(0.3, landH(x + 0.5, z + 0.5));
    if (kb >= 0) big.push(kb, (x + 0.5) * M, y, (z + 0.5) * M, hash(x, z + 1) * 6.283, 0.92 + 0.16 * hash(x + 9, z));
    if (lit) lights.push((x + 0.5) * M, y + 1.3, (z + 0.5) * M, lit === 1 ? 2200 : 1200, lit - 1);
    if (kb >= 0 && cfg.big[kb] === 'tower' && hash(x - 7, z + 29) < 1 / 3) lights.push((x + 0.5) * M, y + 16, (z + 0.5) * M, 3000, 1);
  }
  const none = new Float32Array(0), u16 = new Uint16Array(0), u8 = new Uint8Array(0);
  return { bx, by, only: true, lo: 0, hi: 0, ground: { pos: none, col: u8 }, trees: { at: new Float32Array(0), size: u16, tone: new Uint8Array(0), kind: new Uint8Array(0), count: 0 }, big: new Float32Array(big), lights: new Float32Array(lights), ms: performance.now() - t0 };
}
