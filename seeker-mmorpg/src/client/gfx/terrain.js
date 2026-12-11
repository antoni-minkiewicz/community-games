import * as THREE from 'three';
import { PAL } from './palette.js';
import { worldMaterial, glowMaterial, figureMaterial, paint } from './materials.js';
import { groundMaterial, waterMaterial } from './ground.js';
import { treeGeometries } from './trees.js';
import { treeAt, isTree, treeTop, shadesGround } from './stands.js';
import { chunkTrees, treeProps, packTrees } from './grove.js';
import { farTreeMaterial, treeMesh, treeShapes, cutNear, FAR_U } from './far.js';
import { createModels, placeInstance } from './models.js';
import { Builder, mat } from './build.js';
import { standinGeometry, standinDef, campGeometry } from './standins.js';
import { nodeShape } from './gear/index.js';
import { makeChunk } from '../../sim/land/chunk.js';
import { builtMesh } from './built/index.js';
import './built/hull.js';
import './built/wall.js';

// The land near the camera, drawn a chunk (32 x 32 tiles) at a time from the same tiles the
// rules walk on: the ground at the land's real height, the water, the trees and the other
// plants, the camp's things, the salvage and the shrubs. Chunks are made nearest first, a
// few a frame, as the camera moves, and dropped behind it; far ones are drawn coarser. Past
// the map's edge the land goes on, from the same chunk function, so there is no end to see.
// A test map (no land) is drawn flat, with rock past its edges.
//
// In tiles: x east, z south (the map's y). Heights in metres, the sea at 0.
//
//   const t = createTerrain({ map, legend, nodeKinds, scene, M })
//   t.groundY(x, z)     the ground's height under a point
//   t.update(cam, look) make and drop chunks round the camera (a THREE.Vector3 in metres);
//                       look, where it faces (optional): with the way it moves, the chunks
//                       ahead are made first
//   t.setNode(n, ready) a shrub's berries, a heap's glint
//   t.trunkAt(x, z)     a trunk the camera should keep out of
//   t.trunkNear(x, z, r) the nearest trunk within r metres of a point, or null
//   t.canopy(x, z)      the treetops (or the ground) under a point
//   t.fires             the camp fires of the chunks made, for the lights (metres), and the
//                       lit lamps (those marked .cold)
//   t.flames            their flames' material, to flicker

const CHUNK = 32;
const RADIUS = 9; // chunks each way that are drawn (288 tiles: past the fog's 380 m)
const KEEP = RADIUS + 5; // and kept, so going back and forth (or turning a ship) does not make them again
const BUILD_MS = 7; // time a frame may spend making chunks
// how far (metres from the eye to the nearest of the chunk, its height and its trees'
// included) the ground is drawn a tile a quad, two, four
const GROUND_LOD = [110, 230];
// and the trees in full, simpler, and far (one draw for the chunk's trees, gfx/far.js)
const TREE_LOD = [85, 260];
// and the small things on the ground: past this they are under a pixel or two
const SMALL_M = 200;
// Once drawn in more detail, a thing keeps it until it is this much past the line (a fifth
// again, and 15 m more): what has come in stays, and nothing flickers at a line.
const STAY = (d, line) => d > line * 1.2 + 15;
// the level of detail for distance d against lines, from the level it has now (held)
function lodOf(d, lines, held) {
  let lod = 0;
  while (lod < lines.length && d >= lines[lod]) lod++;
  if (held == null || held < 0 || lod <= held) return lod;
  // coarser than now: only as far as the lines it is well past
  let keep = held;
  while (keep < lines.length && STAY(d, lines[keep])) keep++;
  return Math.max(held, Math.min(lod, keep));
}
const TALL_PROPS = new Set(['pylon', 'tower', 'beacon', 'rib', 'tied pine']);

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The trees the land grows, and which tree stands on a tile, are gfx/stands.js; the props
// with a model of their own, gfx/models.js.

export function createTerrain({ map, legend, nodeKinds, scene, M }) {
  const land = map.land || null;
  const OX = map.ox || 0, OY = map.oy || 0; // the map's land origin
  const W = map.w, H = map.h;

  // ---------------------------------------------------------------- what each character is
  const tileNames = Object.keys(legend.tiles);
  const T = { name: [], water: new Uint8Array(128), shallow: new Uint8Array(128), rough: new Float32Array(128), raised: new Float32Array(128), colour: new Int32Array(128), prop: [], tree: [], shade: new Uint8Array(128), top: new Float32Array(128), node: [] };
  for (const [c, d] of Object.entries(legend.chars)) {
    const i = c.charCodeAt(0), t = legend.tiles[d.tile] || {};
    T.water[i] = (t.h || 0) <= -2 ? 1 : 0;
    T.shallow[i] = (t.h || 0) < 0 && (t.h || 0) > -2 ? 1 : 0;
    T.rough[i] = d.tile === 'cliff' ? (t.rough || 10) : 0;
    T.raised[i] = d.tile !== 'cliff' && (t.h || 0) > 0 ? t.h : 0; // hull, wall: built, drawn as blocks
    T.colour[i] = PAL[t.color] ?? 0x808080;
    T.name[i] = d.tile;
    T.prop[i] = d.prop || '';
    T.tree[i] = d.prop && isTree(d.prop) ? d.prop : '';
    T.shade[i] = shadesGround(d.prop) ? 1 : 0;
    // how high it stands, for what flies over: the trees, and anything else over 8 m (a pylon)
    const tall = d.prop && !T.tree[i] ? legend.props?.[d.prop]?.h || 0 : 0;
    T.top[i] = T.tree[i] ? treeTop(d.prop) : tall > 8 ? tall + 2 : 0;
    T.node[i] = d.node || '';
  }
  void tileNames;

  // ---------------------------------------------------------------- tiles, in map tiles
  // inside the map, the map's own chunks (the rules' cache); past it, the land's, made here
  const ROCK = '#'.charCodeAt(0);
  const FILL = new Uint8Array(CHUNK * CHUNK).fill(ROCK);
  const outside = new Map();
  const LAND_CHUNKS = land ? land.size / CHUNK : 0;
  function charsOf(cx, cy) {
    if (cx >= 0 && cy >= 0 && cx * CHUNK < W && cy * CHUNK < H) return map.chars(cx, cy);
    if (!land) return FILL;
    const lx = cx + OX / CHUNK, ly = cy + OY / CHUNK;
    if (lx < 0 || ly < 0 || lx >= LAND_CHUNKS || ly >= LAND_CHUNKS) return FILL;
    const k = ly * 65536 + lx;
    let c = outside.get(k);
    if (!c) {
      c = makeChunk(land, legend, lx, ly);
      outside.set(k, c);
      if (outside.size > 2048) outside.delete(outside.keys().next().value);
    }
    return c;
  }
  let lastK = NaN, lastC = null;
  function charAt(x, y) {
    const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK), k = cy * 100000 + cx;
    if (k !== lastK) { lastK = k; lastC = charsOf(cx, cy); }
    return lastC[(y - cy * CHUNK) * CHUNK + (x - cx * CHUNK)];
  }

  const tileAt = (x, y) => T.name[charAt(x, y)] || '';

  // ---------------------------------------------------------------- heights
  // The land's height field, one value per cell (16 tiles) at the cell's middle, blended.
  const N = land ? land.N : 0, CELL = land ? land.T : 16, hf = land ? land.height : null;
  const cellH = (i, j) => hf[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))] / 16 - 512;
  function landH(x, z) { // x, z in map tiles
    if (!land) return 0;
    const u = (x + OX) / CELL - 0.5, v = (z + OY) / CELL - 0.5;
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const a = cellH(i, j), b = cellH(i + 1, j), c = cellH(i, j + 1), d = cellH(i + 1, j + 1);
    return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
  }
  // A corner's height (corner i, j is the north-west corner of tile i, j). Under water and at
  // its edge, the bed; beside the sea, never below the beach; rock is rough.
  function cornerH(i, j) {
    const base = landH(i, j);
    const a = charAt(i - 1, j - 1), b = charAt(i, j - 1), c = charAt(i - 1, j), d = charAt(i, j);
    if (T.water[a] | T.water[b] | T.water[c] | T.water[d]) return Math.max(-0.4, base - 0.4) - 0.8;
    let h = Math.max(base, 0.3);
    if (T.shallow[a] | T.shallow[b] | T.shallow[c] | T.shallow[d]) h -= 0.35;
    const r = T.rough[a] + T.rough[b] + T.rough[c] + T.rough[d];
    if (r) h += (r / 40) * (T.rough[a] && T.rough[b] && T.rough[c] && T.rough[d] ? 0.35 : 0.1) * (0.3 + hash(i * 7 + 1, j * 3 - 5) * 0.7) * 2.5;
    return h;
  }
  // The water's surface at a corner: at sea, just under 0; on a river, just under the land.
  const surfaceH = (i, j) => Math.max(-0.4, landH(i, j) - 0.4);
  // The ground under a point, on the same two triangles a tile is drawn with.
  function groundY(x, z) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
    const a = cornerH(i, j), b = cornerH(i + 1, j), c = cornerH(i, j + 1), d = cornerH(i + 1, j + 1);
    return u >= v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u;
  }

  // ---------------------------------------------------------------- rivers and shores
  // The land's rivers as segments in map tiles, each with how far down its river it starts
  // (the lines run from the source down) and the river's speed, from its fall; sorted by the
  // chunks they could reach, so a river's water knows which way it runs.
  const rivSegs = [], rivAt = new Map();
  if (land) {
    for (const r of land.lines.rivers) {
      const pts = r.pts.map(([x, y]) => [x - OX, y - OY]);
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const fall = landH(...pts[0]) - landH(...pts[pts.length - 1]);
      const speed = Math.min(3.2, Math.max(0.9, 0.9 + (fall / Math.max(1, len * M)) * 120));
      let arc = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az);
        if (l < 1e-6) continue;
        const s = rivSegs.length, g = (r.w | 0) / 2 + 8;
        rivSegs.push({ ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, l, arc, w: r.w | 0, speed });
        arc += l;
        for (let cy = Math.floor((Math.min(az, bz) - g) / CHUNK); cy <= Math.floor((Math.max(az, bz) + g) / CHUNK); cy++)
          for (let cx = Math.floor((Math.min(ax, bx) - g) / CHUNK); cx <= Math.floor((Math.max(ax, bx) + g) / CHUNK); cx++) {
            const k = cy * 100000 + cx;
            if (!rivAt.has(k)) rivAt.set(k, []);
            rivAt.get(k).push(s);
          }
      }
    }
  }
  // The river at a corner: [metres along it, metres across it, how much it is river, speed].
  const RIV = [0, 0, 0, 0];
  function riverAt(x, z) {
    RIV[0] = RIV[1] = RIV[2] = RIV[3] = 0;
    const list = rivAt.get(Math.floor(z / CHUNK) * 100000 + Math.floor(x / CHUNK));
    if (!list) return RIV;
    let best = Infinity;
    for (const i of list) {
      const s = rivSegs[i], px = x - s.ax, pz = z - s.az;
      const t = Math.max(0, Math.min(s.l, px * s.dx + pz * s.dz));
      const ex = px - s.dx * t, ez = pz - s.dz * t, d = ex * ex + ez * ez;
      if (d < best) { best = d; RIV[0] = (s.arc + t) * M; RIV[1] = (ex * -s.dz + ez * s.dx) * M; RIV[3] = s.speed; RIV[2] = s.w / 2 + 4.5; }
    }
    // a river while near its line and above the sea; at its mouth, the sea's
    RIV[2] = Math.sqrt(best) <= RIV[2] ? Math.max(0, Math.min(1, landH(x, z) / 1.5)) : 0;
    return RIV;
  }
  // Tiles from each tile of a chunk (and a margin round it) to the nearest tile of the other
  // kind, water or not: how far out to sea, how far up the beach. 1 beside, capped.
  const MG = 8, GW = CHUNK + 2 * MG;
  function shoreField(cx, cy) {
    const x0 = cx * CHUNK - MG, z0 = cy * CHUNK - MG, wet = new Uint8Array(GW * GW), d = new Float32Array(GW * GW);
    let any = 0;
    for (let j = 0; j < GW; j++) for (let i = 0; i < GW; i++) any += wet[j * GW + i] = T.water[charAt(x0 + i, z0 + j)];
    if (!any) return null;
    for (let j = 0; j < GW; j++) for (let i = 0; i < GW; i++) {
      const w = wet[j * GW + i];
      let v = 12;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const ii = i + a, jj = j + b;
        if ((a || b) && ii >= 0 && jj >= 0 && ii < GW && jj < GW && wet[jj * GW + ii] !== w) v = Math.min(v, a && b ? 1.414 : 1);
      }
      d[j * GW + i] = v;
    }
    const pass = (j0, j1, s) => {
      for (let j = j0; j !== j1; j += s) for (let i = s > 0 ? 0 : GW - 1; i >= 0 && i < GW; i += s) {
        const t = j * GW + i, w = wet[t];
        let v = d[t];
        const step = (ii, jj, c) => { if (ii >= 0 && jj >= 0 && ii < GW && jj < GW && wet[jj * GW + ii] === w) v = Math.min(v, d[jj * GW + ii] + c); };
        step(i - s, j, 1); step(i, j - s, 1); step(i - s, j - s, 1.414); step(i + s, j - s, 1.414);
        d[t] = v;
      }
    };
    pass(0, GW, 1); pass(GW - 1, -1, -1);
    return { x0, z0, wet, d };
  }
  // tiles from a tile to the nearest of the other kind (12: none near), from a chunk's field
  const fieldAt = (f, x, z) => (f ? f.d[(z - f.z0) * GW + x - f.x0] : 12);

  // ---------------------------------------------------------------- shared things
  // the ground and the water drop what lies past the near band when the far land is drawn
  const groundMat = cutNear(groundMaterial());
  const waterMat = cutNear(waterMaterial({ opacity: 0.86 }));
  const farMat = farTreeMaterial({ near: true }), SHAPES = treeShapes(), TREE_OF = treeProps(legend);
  const solid = worldMaterial();
  const treeMat = worldMaterial({ rime: 0.45, sway: true });
  const tallMat = worldMaterial({ sway: true, rime: 0.3 });
  const geos = treeGeometries();
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), col = new THREE.Color(), tmp = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  const WATER = new THREE.Color(0x3e545b);

  // The camp's things, each a list of parts: [geometry, material, place(x, y) -> {...}]. Their
  // models are made in gfx/standins.js (campGeometry), in metres and their own colours; the
  // lit parts (the posts' cores, the bench's edge, the vat's growth, the flames) are here.
  const glow = (c, o) => glowMaterial(c, { fog: 0.4, ...o });
  const flameMat = glowMaterial(PAL.ember, { fog: 0.3 });
  const raisedAt = (x, y) => T.raised[charAt(x, y)] > 0;
  const MODELS = createModels({ solid, glow, flameMat, raisedAt, treeMat, charAt: (x, y) => String.fromCharCode(charAt(x, y)) });
  // a boat on the water floats on it
  const boatY = (x, y) => (T.water[charAt(x, y)] ? surfaceH(x + 0.5, y + 0.5) : groundY(x + 0.5, y + 0.5));

  // Salvage and shrubs, by node kind. Salvage from the old ship, long fallen: heaps of hull
  // plate, tangles of wire, drums of sealant, each with a cold glint while something is left.
  const kindName = (n) => nodeKinds[map.nodes.kind[n]].id;
  const SALVAGE = {};
  {
    const plates = new Builder();
    for (let i = 0; i < 5; i++) plates.box(1.0 - i * 0.12, 0.08, 0.7 - i * 0.06, mat((i % 2) * 0.12 - 0.06, 0.08 + i * 0.16, (i % 3) * 0.08 - 0.08, 0.15 * (i % 2 ? 1 : -1), i * 0.7, 0.2 * (i % 2 ? -1 : 1)), i % 2 ? 0x353e50 : 0x20242a);
    plates.box(0.12, 0.6, 0.5, mat(0.5, 0.3, 0.1, 0, 0.4, 0.5), 0x313c43);
    SALVAGE.heap = plates.build();
    const wire = new Builder();
    for (let i = 0; i < 3; i++) wire.torus(0.32 - i * 0.05, 0.05, 4, 10, mat(0, 0.08 + i * 0.1, 0, Math.PI / 2 + i * 0.2, 0, i * 0.3), i === 1 ? 0x627594 : 0x2a2f32);
    wire.box(0.5, 0.3, 0.4, mat(0.35, 0.15, -0.2, 0, 0.5, 0), 0x20242a);
    SALVAGE.cable = wire.build();
    const drum = new Builder();
    drum.cyl(0.32, 0.32, 0.85, 8, mat(0, 0.43, 0), 0x3e545b);
    drum.torus(0.33, 0.03, 3, 10, mat(0, 0.2, 0, Math.PI / 2, 0, 0), 0x181c20);
    drum.torus(0.33, 0.03, 3, 10, mat(0, 0.66, 0, Math.PI / 2, 0, 0), 0x181c20);
    drum.cyl(0.28, 0.28, 0.6, 8, mat(0.55, 0.28, 0.2, 0, 0, Math.PI / 2), 0x353e50);
    SALVAGE.drum = drum.build();
    SALVAGE.tins = campGeometry('tins'); // the inspectors' tins in the wreck
  }
  const glintGeo = new THREE.OctahedronGeometry(0.09, 0).translate(0.15, 0.95, 0.1), glintMat = glow(0xd6edf5);
  const bushGeo = paint(new THREE.IcosahedronGeometry(0.6, 0).translate(0, 0.4, 0), 0xffffff).scale(1, 0.8, 1);
  const bushReady = worldMaterial({ tint: 0x4f7368 }), bushBare = worldMaterial({ tint: new THREE.Color(PAL.moss5).multiplyScalar(0.8).getHex() });
  const berryGeo = (() => {
    const parts = [[0.3, 0.72, 0.26], [-0.34, 0.6, 0.15], [0.07, 0.84, -0.32], [-0.15, 0.44, 0.44], [0.4, 0.44, -0.18], [-0.3, 0.75, -0.26]];
    const out = [];
    for (const p of parts) { const g = new THREE.OctahedronGeometry(0.1, 0).translate(p[0], p[1], p[2]); out.push(...g.getAttribute('position').array); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
    return g;
  })();
  const berryMat = glowMaterial(0x91cbde, { fog: 0.5 });
  const heapMat = figureMaterial(0.15), shapedGlintMat = figureMaterial(0.6);
  const nodeReady = new Uint8Array(map.nodes.x.length).fill(1);
  const nodeShows = new Map(); // node -> { show: [meshes seen while ready], bush }

  // ---------------------------------------------------------------- one chunk
  const chunks = new Map(); // key -> chunk
  const keyOf = (cx, cy) => cy * 100000 + cx;

  const SAND = ':'.charCodeAt(0), WET_SAND = new THREE.Color(0x4f5d73), WET = new THREE.Color(0x2a2f32);
  function groundMesh(cx, cy, step, field) {
    const x0 = cx * CHUNK, z0 = cy * CHUNK, n = CHUNK / step, V = n + 1;
    const hv = new Float32Array(V * V);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) hv[j * V + i] = cornerH(x0 + i * step, z0 + j * step);
    const skirt = step > 1 ? 4 * n : 0; // a curtain down the edges, over the cracks against finer neighbours
    const tris = n * n * 2 + skirt * 2;
    const pos = new Float32Array(tris * 9), cc = new Float32Array(tris * 9), rk = new Float32Array(tris * 3);
    let k = 0, rock = 0;
    const put = (x, y, z) => { pos[k] = x * M; pos[k + 1] = y; pos[k + 2] = z * M; cc[k] = col.r; cc[k + 1] = col.g; cc[k + 2] = col.b; rk[k / 3] = rock; k += 3; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const tx = x0 + i * step, tz = z0 + j * step;
      const ch = charAt(tx + (step >> 1), tz + (step >> 1));
      const a = hv[j * V + i], b = hv[j * V + i + 1], c = hv[(j + 1) * V + i], d = hv[(j + 1) * V + i + 1];
      rock = T.rough[ch] ? 1 : 0;
      // the beach wet where the sea last reached, darker nearer it; damp banks by a river
      const near = T.water[ch] ? 12 : fieldAt(field, tx + (step >> 1), tz + (step >> 1));
      const wet = near > 3.5 ? 0 : ch === SAND ? [0, 0.62, 0.4, 0.18][Math.round(near)] : [0, 0.3, 0.12, 0][Math.round(near)];
      for (let t = 0; t < 2; t++) {
        col.setHex(T.colour[ch]).multiplyScalar(0.92 + 0.12 * hash(tx * 2 + t, tz));
        // needles and shade under the trees, darker than the crowns over them; the open
        // ground a step paler than both, so from the air a wood is pale tops on a dark floor
        if (T.shade[ch]) col.lerp(tmp.setHex(0x20242a), 0.45);
        else if (!T.water[ch]) col.lerp(tmp.setHex(PAL.snow2), 0.14);
        // rock in the steep and the high
        const slope = Math.max(Math.abs(d - a), Math.abs(b - c)) / (step * M * 1.41);
        if (slope > 0.75 && !T.water[ch]) col.lerp(tmp.setHex(PAL.stone3), Math.min(0.7, (slope - 0.75) * 1.5));
        if (wet) col.lerp(ch === SAND ? WET_SAND : WET, wet);
        if (t === 0) { put(tx, a, tz); put(tx + step, d, tz + step); put(tx + step, b, tz); } else { put(tx, a, tz); put(tx, c, tz + step); put(tx + step, d, tz + step); }
      }
    }
    if (skirt) {
      col.setHex(0x20242a);
      rock = 0;
      const edge = (xa, za, ha, xb, zb, hb) => { put(xa, ha, za); put(xb, hb - 6, zb); put(xb, hb, zb); put(xa, ha, za); put(xa, ha - 6, za); put(xb, hb - 6, zb); };
      for (let i = 0; i < n; i++) {
        edge(x0 + i * step, z0, hv[i], x0 + (i + 1) * step, z0, hv[i + 1]);
        edge(x0 + (i + 1) * step, z0 + CHUNK, hv[n * V + i + 1], x0 + i * step, z0 + CHUNK, hv[n * V + i]);
        edge(x0, z0 + (i + 1) * step, hv[(i + 1) * V], x0, z0 + i * step, hv[i * V]);
        edge(x0 + CHUNK, z0 + i * step, hv[i * V + n], x0 + CHUNK, z0 + (i + 1) * step, hv[(i + 1) * V + n]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k), 3));
    g.setAttribute('color', new THREE.BufferAttribute(cc.subarray(0, k), 3));
    g.setAttribute('rock', new THREE.BufferAttribute(rk.subarray(0, k / 3), 1));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, groundMat);
  }

  function waterMesh(cx, cy, chars, f) {
    const x0 = cx * CHUNK, z0 = cy * CHUNK, p = [], sh = [], rv = [];
    // per corner of the chunk: tiles to the shore (0 where it touches land), and the river
    const V = CHUNK + 1, cs0 = new Float32Array(V * V), cr = new Float32Array(V * V * 4);
    for (let j = 0; j <= CHUNK; j++) for (let i = 0; i <= CHUNK; i++) {
      const t = j * V + i;
      let s = 12;
      for (let b = -1; b <= 0; b++) for (let a = -1; a <= 0; a++) {
        const q = (j + b + MG) * GW + i + a + MG;
        s = Math.min(s, f.wet[q] ? f.d[q] : 0);
      }
      cs0[t] = s;
      if (s < 12) { const r = riverAt(x0 + i, z0 + j); cr.set(r, t * 4); }
    }
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      if (!T.water[chars[j * CHUNK + i]]) continue;
      const x = x0 + i, z = z0 + j;
      const a = surfaceH(x, z), b = surfaceH(x + 1, z), c = surfaceH(x, z + 1), d = surfaceH(x + 1, z + 1);
      p.push(x * M, a, z * M, (x + 1) * M, d, (z + 1) * M, (x + 1) * M, b, z * M, x * M, a, z * M, x * M, c, (z + 1) * M, (x + 1) * M, d, (z + 1) * M);
      for (const [u, w] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
        const t = (j + w) * V + i + u;
        sh.push(cs0[t]);
        rv.push(cr[t * 4], cr[t * 4 + 1], cr[t * 4 + 2], cr[t * 4 + 3]);
      }
    }
    if (!p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('shore', new THREE.Float32BufferAttribute(sh, 1));
    g.setAttribute('river', new THREE.Float32BufferAttribute(rv, 4));
    const cs = new Float32Array(p.length);
    for (let i = 0; i < cs.length; i += 3) { cs[i] = WATER.r; cs[i + 1] = WATER.g; cs[i + 2] = WATER.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, waterMat);
  }

  function instanced(geo, material, list, place) {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([x, y], i) => placeInstance(mesh, i, place(x, y), x, y, groundY, M));
    mesh.computeBoundingSphere();
    return mesh;
  }
  // a trunk (or a mast) the camera keeps out of, in every 4-tile cell it reaches
  function addTrunk(ch, x, z, r) {
    const reach = r / M;
    for (let j = Math.floor((z - reach) / 4); j <= Math.floor((z + reach) / 4); j++) for (let i = Math.floor((x - reach) / 4); i <= Math.floor((x + reach) / 4); i++) {
      const k = i + ',' + j;
      if (!ch.trunks.has(k)) ch.trunks.set(k, []);
      ch.trunks.get(k).push({ x, z, r });
    }
  }

  function makeChunkGroup(cx, cy) {
    const chars = charsOf(cx, cy), x0 = cx * CHUNK, z0 = cy * CHUNK;
    const group = new THREE.Group();
    const field = shoreField(cx, cy);
    // the small things (props under 8 m, shrubs and salvage), not drawn past SMALL_M
    const small = new THREE.Group();
    group.add(small);
    const ch = { cx, cy, group, small, field, ground: null, groundStep: 0, trees: [], far: null, treeLod: -1, trunks: new Map(), fires: [], nodes: [], tall: new Uint8Array(CHUNK * CHUNK), lo: 0, hi: 0 };
    // how high the chunk's ground lies, for how far it is from an eye over it
    ch.lo = Infinity; ch.hi = -Infinity;
    for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const h = Math.max(-1, landH(x0 + i * 8, z0 + j * 8)); ch.lo = Math.min(ch.lo, h); ch.hi = Math.max(ch.hi, h); }
    const water = field && waterMesh(cx, cy, chars, field);
    if (water) group.add(water);
    // what stands on each tile
    const trees = new Map(), models = new Map(), standins = new Map(), blocks = new Map();
    const inMap = cx >= 0 && cy >= 0 && x0 < W && z0 < H;
    // the trees, listed as the far land lists them (gfx/grove.js)
    for (const t of chunkTrees(chars, x0, z0, TREE_OF)) {
      if (!trees.has(t.kind)) trees.set(t.kind, []);
      trees.get(t.kind).push(t);
      ch.tall[t.i] = t.ht > 10 ? 2 : 1;
    }
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const c = chars[j * CHUNK + i], x = x0 + i, y = z0 + j;
      if (T.raised[c]) { if (!blocks.has(c)) blocks.set(c, []); blocks.get(c).push([x, y]); }
      const prop = T.tree[c] ? '' : T.prop[c]; // the trees are listed above
      if (prop && MODELS[prop]) {
        if (!models.has(prop)) models.set(prop, []);
        models.get(prop).push([x, y]);
      } else if (prop) {
        if (!standins.has(prop)) standins.set(prop, []);
        standins.get(prop).push([x, y]);
      }
      if (T.node[c] && inMap) { const n = map.nodeIdAt(x, y); if (n >= 0) ch.nodes.push(n); }
    }
    // the trees near, one instanced mesh per kind; far, all of them in one (gfx/far.js), in
    // the same colours; which is shown is set by update()
    const all = [], ys = [], tones = [];
    for (const [kind, list] of trees) {
      const mesh = new THREE.InstancedMesh(geos[kind][1], treeMat, list.length);
      list.forEach((t, i) => {
        // turned its own way, then leaning its own way; the stand's cast over its colours
        Q.setFromAxisAngle(UP, t.seed * 40).premultiply(Q2.setFromAxisAngle(Pv.set(Math.cos(t.leanTurn), 0, Math.sin(t.leanTurn)), t.lean));
        Pv.set(t.x * M, groundY(t.x, t.z) - t.sink, t.z * M);
        S.set(t.ht * t.wd, t.ht, t.ht * t.wd);
        mesh.setMatrixAt(i, M4.compose(Pv, Q, S));
        const v = 0.82 + 0.3 * ((t.seed * 7.13) % 1);
        mesh.setColorAt(i, col.setRGB(v * 0.97 * t.tint[0], v * t.tint[1], v * 1.02 * t.tint[2]));
        if (t.trunk) addTrunk(ch, t.x, t.z, t.trunk + 0.45);
        all.push(t); ys.push(Pv.y + t.sink); tones.push([col.r, col.g, col.b]);
      });
      mesh.computeBoundingSphere();
      mesh.userData.kind = kind;
      mesh.visible = false;
      ch.trees.push(mesh);
      group.add(mesh);
    }
    if (all.length) {
      ch.far = treeMesh(packTrees(all, ys, SHAPES.per, SHAPES.counts, M, tones), farMat);
      ch.far.visible = false;
      group.add(ch.far);
    }
    // the camp's things
    for (const [prop, list] of models) {
      for (const [geo, material, place, only] of MODELS[prop]) {
        const mine = only ? list.filter(([x, y]) => only(x, y)) : list;
        if (mine.length) (TALL_PROPS.has(prop) ? group : small).add(instanced(geo, material, mine, prop === 'boat' ? (x, y) => ({ ...place(x, y), ground: boatY(x, y) }) : place));
      }
      if (prop === 'fire') for (const [x, y] of list) ch.fires.push(new THREE.Vector3((x + 0.5) * M, groundY(x + 0.5, y + 0.5) + 1.1, (y + 0.5) * M));
      // a lit lamp gives a little cold light of its own
      if (prop === 'lamp') for (const [x, y] of list) { const v = new THREE.Vector3((x + 0.5) * M, groundY(x + 0.5, y + 0.5) + 1.3, (y + 0.5) * M); v.cold = true; ch.fires.push(v); }
      if (prop === 'pylon') for (const [x, y] of list) addTrunk(ch, x + 0.5, y + 0.5, 1.6);
      if (prop === 'tower') for (const [x, y] of list) addTrunk(ch, x + 0.5, y + 0.5, 2.5);
      if (prop === 'tied pine') for (const [x, y] of list) addTrunk(ch, x + 0.5, y + 0.5, 0.9);
    }
    // every other prop, as a plain stand-in of its size (legend.props) until it has a model
    for (const [prop, list] of standins) {
      const def = standinDef(legend.props, prop), shape = def.shape;
      const base = PAL[def.color] ?? PAL.stone4;
      const mesh = new THREE.InstancedMesh(standinGeometry(shape), shape === 'conifer' || shape === 'broadleaf' ? tallMat : solid, list.length);
      list.forEach(([x, y], n) => {
        const r = hash(x * 3 + 1, y * 5 + 2), r2 = hash(y + 11, x - 7);
        const px = x + 0.5 + (r - 0.5) * 0.3, pz = y + 0.5 + (r2 - 0.5) * 0.3;
        Pv.set(px * M, groundY(px, pz) - (def.h > 4 ? 0.3 : 0.05), pz * M);
        Q.setFromAxisAngle(UP, r * 6.283);
        const w = def.w * (0.85 + 0.3 * r2);
        S.set(w, def.h * (0.85 + 0.3 * hash(x, y + 3)), w);
        mesh.setMatrixAt(n, M4.compose(Pv, Q, S));
        mesh.setColorAt(n, col.setHex(base).multiplyScalar(0.88 + 0.22 * hash(x + 5, y)));
      });
      mesh.computeBoundingSphere();
      (def.h > 8 ? group : small).add(mesh);
    }
    // built raised tiles (hull, wall): a box a tile wide on each, its top a little uneven
    // (gfx/built/: each kind of tile its own maker, plain boxes for one without)
    for (const [c, list] of blocks) {
      const o = builtMesh(T.name[c], list, { tileAt, groundY, M, height: T.raised[c], colour: T.colour[c], material: solid, hash });
      o.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) m.userData.built = true; }); // its own geometry, freed with the chunk
      group.add(o);
    }
    // shrubs and salvage
    for (const n of ch.nodes) {
      const x = map.nodes.x[n], y = map.nodes.y[n], kind = kindName(n), turn = hash(x, y) * 6;
      const at = (m, dy = 0) => { m.position.set((x + 0.5) * M, groundY(x + 0.5, y + 0.5) + dy, (y + 0.5) * M); m.rotation.y = turn; small.add(m); return m; };
      const shows = [];
      let bush = null;
      if (kind === 'shrub') {
        bush = at(new THREE.Mesh(bushGeo, nodeReady[n] ? bushReady : bushBare));
        shows.push(at(new THREE.Mesh(berryGeo, berryMat)));
      } else if (SALVAGE[kind]) {
        at(new THREE.Mesh(SALVAGE[kind], solid));
        shows.push(at(new THREE.Mesh(glintGeo, glintMat)));
      } else {
        const heap = nodeShape(kind), gl = nodeShape(kind + 'Glint');
        if (heap) { const m = at(new THREE.Mesh(heap, heapMat), -0.05); m.scale.setScalar(1.15); }
        if (gl) { const m = at(new THREE.Mesh(gl, shapedGlintMat), -0.05); m.scale.setScalar(1.15); shows.push(m); }
      }
      for (const m of shows) m.visible = !!nodeReady[n];
      nodeShows.set(n, { shows, bush });
    }
    scene.add(group);
    return ch;
  }

  function dropChunk(ch) {
    scene.remove(ch.group);
    ch.group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh && (o === ch.ground || o === ch.far || o.material === waterMat || o.userData.built)) o.geometry.dispose();
    });
    for (const n of ch.nodes) nodeShows.delete(n);
  }

  // ---------------------------------------------------------------- following the camera
  const cam = { x: 0, y: 0, z: 0 };
  // metres from the eye to the nearest of the chunk: across the ground to its nearest edge,
  // and up or down to its ground (lo to hi) and, for the trees, to their tops
  const across = (ch) => {
    const x0 = ch.cx * CHUNK * M, z0 = ch.cy * CHUNK * M, s = CHUNK * M;
    return Math.hypot(Math.max(x0 - cam.x, 0, cam.x - x0 - s), Math.max(z0 - cam.z, 0, cam.z - z0 - s));
  };
  const distTo = (ch, top = 0) => Math.hypot(across(ch), Math.max(ch.lo - cam.y, 0, cam.y - ch.hi - top));
  function setLod(ch) {
    // wholly past where the far land takes over (gfx/far.js): not drawn at all
    const cut = FAR_U.uCut.value;
    ch.group.visible = ch.group.visible ? !STAY(across(ch), cut.x + cut.y) : across(ch) < cut.x + cut.y;
    const d = distTo(ch);
    const step = [1, 2, 4][lodOf(d, GROUND_LOD, ch.groundStep ? [1, 2, 4].indexOf(ch.groundStep) : null)];
    if (step !== ch.groundStep) {
      if (ch.ground) { ch.group.remove(ch.ground); ch.ground.geometry.dispose(); }
      ch.ground = groundMesh(ch.cx, ch.cy, step, ch.field);
      ch.groundStep = step;
      ch.group.add(ch.ground);
    }
    ch.small.visible = ch.small.visible ? !STAY(d, SMALL_M) : d < SMALL_M;
    const dt = distTo(ch, 30);
    const lod = lodOf(dt, TREE_LOD, ch.treeLod);
    if (lod !== ch.treeLod) {
      ch.treeLod = lod;
      for (const m of ch.trees) { m.visible = lod < 2; if (lod < 2) m.geometry = geos[m.userData.kind][lod]; }
      if (ch.far) ch.far.visible = lod === 2;
    }
  }
  const fires = [];
  function refreshFires() {
    fires.length = 0;
    for (const ch of chunks.values()) fires.push(...ch.fires);
  }
  let lastX = Infinity, lastY = Infinity, lastZ = Infinity;
  // the way the camera goes (smoothed, metres a frame) and how fast
  const heading = { x: 0, z: 0, px: NaN, pz: NaN };
  function update(camera, look = null) {
    if (!Number.isNaN(heading.px)) {
      const mx = camera.x - heading.px, mz = camera.z - heading.pz;
      if (Math.hypot(mx, mz) < 50) { heading.x += (mx - heading.x) * 0.1; heading.z += (mz - heading.z) * 0.1; }
    }
    heading.px = camera.x; heading.pz = camera.z;
    cam.x = camera.x; cam.y = camera.y; cam.z = camera.z;
    const ccx = Math.floor(cam.x / M / CHUNK), ccy = Math.floor(cam.z / M / CHUNK);
    const t0 = performance.now();
    // the missing chunks in reach, nearest first, but those ahead (the way it goes, or else
    // the way it looks) sooner: up to half as far again as they are
    let hx = heading.x, hz = heading.z, hl = Math.hypot(hx, hz), ahead = Math.min(1, hl / 0.3);
    if (hl < 0.05 && look) { hx = look.x; hz = look.z; hl = Math.hypot(hx, hz); ahead = 0.6; }
    if (hl > 1e-6) { hx /= hl; hz /= hl; } else ahead = 0;
    const fx = cam.x / M / CHUNK - 0.5, fz = cam.z / M / CHUNK - 0.5;
    const want = [];
    for (let dy = -RADIUS; dy <= RADIUS; dy++) for (let dx = -RADIUS; dx <= RADIUS; dx++) {
      const k = keyOf(ccx + dx, ccy + dy);
      if (chunks.has(k)) continue;
      const ox = ccx + dx - fx, oz = ccy + dy - fz, d = Math.hypot(ox, oz);
      const along = d > 1.5 ? Math.max(0, (ox * hx + oz * hz) / d) : 0;
      want.push([d * (1 - 0.5 * ahead * along), ccx + dx, ccy + dy, k]);
    }
    if (want.length) {
      want.sort((a, b) => a[0] - b[0]);
      let made = false;
      for (const [, cx, cy, k] of want) {
        const ch = makeChunkGroup(cx, cy);
        chunks.set(k, ch);
        setLod(ch);
        made = true;
        if (performance.now() - t0 > BUILD_MS) break;
      }
      if (made) refreshFires();
    }
    // detail by distance, again when the camera has moved a little
    if (Math.hypot(cam.x - lastX, cam.y - lastY, cam.z - lastZ) > 6) {
      lastX = cam.x; lastY = cam.y; lastZ = cam.z;
      let dropped = false;
      for (const [k, ch] of chunks) {
        if (Math.max(Math.abs(ch.cx - ccx), Math.abs(ch.cy - ccy)) > KEEP) { dropChunk(ch); chunks.delete(k); dropped = true; continue; }
        setLod(ch);
      }
      if (dropped) refreshFires();
    }
  }
  // how much is waiting to be made round a point (metres), for a loading screen
  function pending(x, z) {
    const ccx = Math.floor(x / M / CHUNK), ccy = Math.floor(z / M / CHUNK);
    let n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!chunks.has(keyOf(ccx + dx, ccy + dy))) n++;
    return n;
  }

  function setNode(n, ready) {
    if (nodeReady[n] === (ready ? 1 : 0)) return;
    nodeReady[n] = ready ? 1 : 0;
    const s = nodeShows.get(n);
    if (!s) return;
    for (const m of s.shows) m.visible = ready;
    if (s.bush) s.bush.material = ready ? bushReady : bushBare;
  }

  function trunkAt(x, z) {
    const ch = chunks.get(keyOf(Math.floor(x / CHUNK), Math.floor(z / CHUNK)));
    const list = ch?.trunks.get(Math.floor(x / 4) + ',' + Math.floor(z / 4));
    if (list) for (const t of list) if (Math.hypot(x - t.x, z - t.z) * M < t.r) return true;
    return false;
  }
  // the nearest trunk (or mast) whose edge is within `reach` metres of a point, or null:
  // { x, z (tiles), r (metres) }; for the small craft that fly among them (gfx/ship/ship.js)
  function trunkNear(x, z, reach) {
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
    let best = null, bd = Infinity;
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const ch = chunks.get(keyOf(Math.floor((i * 4) / CHUNK), Math.floor((j * 4) / CHUNK)));
      const list = ch?.trunks.get(i + ',' + j);
      if (list) for (const t of list) {
        const d = Math.hypot(x - t.x, z - t.z) * M - t.r;
        if (d < reach && d < bd) { bd = d; best = t; }
      }
    }
    return best;
  }
  // the treetops, or the bare ground, under a point: tall trees within a tile or two
  function canopy(x, z) {
    const g = groundY(x, z), tx = Math.floor(x), tz = Math.floor(z);
    let top = 2;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) top = Math.max(top, T.top[charAt(tx + dx, tz + dz)]);
    return g + top;
  }
  // the tree on a tile (stands.js, treeAt), or null: for the crowns' shadows (gfx/canopy.js)
  const treeOn = (x, z) => { const p = T.tree[charAt(x, z)]; return p ? treeAt(p, x, z) : null; };

  return { groundY, update, pending, setNode, trunkAt, trunkNear, canopy, fires, flames: flameMat, charAt, treeOn };
}
