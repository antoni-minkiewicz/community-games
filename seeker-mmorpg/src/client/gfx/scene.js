// The world on the screen, with three.js, in the look of the other Seeker games here
// (Soundings, Low Pass): drawn at a low resolution and scaled up by whole pixels, flat
// faceted shapes in the Codex's palette, posterized with ordered dithering, and a drifting
// fog that swallows the distance.
//
// Scale: the game counts in tiles; the picture counts in meters, as the other games do. One
// tile is 1.5 m, a Seeker stands 1.6 m, and the spruces around them 20 to 35 m: you are
// small in a tall forest. The playable map is a clearing; past its edges the land goes on
// as procedural forest and hills until the fog takes it, so there is no end to see.
//
// The API takes x and z in tiles (x east, z south: the map's y); heights are in meters.

import * as THREE from 'three';
import { PAL } from './palette.js';
import { U, worldMaterial, glowMaterial, figureMaterial, skyMesh, paint, MAX_LIGHTS } from './materials.js';
import { createPixelRenderer } from './pixel.js';
import { treeGeometries } from './trees.js';
<<<<<<< HEAD
import { Builder, mat } from './build.js';
import { Seeker, GOLD, NEUTRAL, CLOAKS, pose as pose0, mixPose, walkPose, pickPose, hopPose, fightPose, blowPose } from './seeker.js';
import { dress, groundMesh, nodeShape } from './gear/index.js';
import { WEAR } from '../../sim/kinds.js';
=======
import { BLOCK, blockMeshes, forestBlocks } from './blocks.js';
import { createStandins, createBlocks } from './standins.js';
import { createPerf } from './perf.js';
import { createHorizon, GIANTS } from './horizon.js';
import { Seeker, GOLD, NEUTRAL, pose as pose0, mixPose, walkPose, pickPose, hopPose } from './seeker.js';
>>>>>>> map

export const M = 1.5; // meters in a tile
const PAD = 270; // how far the land goes past the map, in tiles (about 405 m: past the fog)

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.03 + 17, y * 2.03 - 5) * 0.3 + vnoise(x * 4.1 - 9, y * 4.1 + 3) * 0.15;

export function createScene(canvas, content) {
  const t0 = performance.now(), laps = [];
  const lap = (name) => laps.push(name + ' ' + Math.round(performance.now() - t0));
  const map = content.map, legend = content.raw.legend, W = map.w, H = map.h;
  canvas.style.imageRendering = 'pixelated';
  const pixel = createPixelRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2500);
  // the sky and the horizon, drawn first with their own depth range (pixel.js)
  const back = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(52, 1, 50, 60000) };
  pixel.onResize = (w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); };
  pixel.resize();
  const sky = skyMesh();
  back.scene.add(sky);

  // ------------------------------------------------------------ the land
  const tileDefs = map.tileNames.map((n) => legend.tiles[n]);
  // the map's rock (cliff): now forest you cannot enter; other raised tiles (hull, wall) are
  // built things, drawn as blocks on open ground (gfx/standins.js)
  const wildTile = map.tileNames.map((n, k) => (tileDefs[k].h || 0) > 0 && (n === 'cliff' || !!tileDefs[k].rough));
  const wild = (i) => wildTile[map.tile[i]];
  const tileHeight = (i) => ((tileDefs[map.tile[i]].h || 0) < 0 ? -1.1 : 0);
  // how far each wild tile is from open ground, in tiles
  const far = new Float32Array(W * H).fill(1e9);
  const queue = [];
  for (let i = 0; i < W * H; i++) if (!wild(i)) { far[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (far[j] > far[i] + 1) { far[j] = far[i] + 1; queue.push(j); }
    }
  }
  for (let i = 0; i < W * H; i++) if (far[i] > 1e8) far[i] = 8;
  const tileAt = (x, y) => Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x));
  // a corner's distance into the wild: its four tiles, averaged; past the map, plus the way out
  function wildness(cx, cz) {
    const x = Math.max(0, Math.min(W, cx)), z = Math.max(0, Math.min(H, cz));
    const ix = Math.round(x), iz = Math.round(z);
    const d = (far[tileAt(ix - 1, iz - 1)] + far[tileAt(ix, iz - 1)] + far[tileAt(ix - 1, iz)] + far[tileAt(ix, iz)]) / 4;
    return d + Math.hypot(cx - x, cz - z);
  }
  // the wild land's height in meters: it rises slowly from the clearing into hills
  function wildH(x, z, d) {
    const mx = x * M, mz = z * M;
    const hill = fbm(mx / 140 + 40, mz / 140 - 12);
    const rise = smooth(1, 45, d) * (2 + 34 * hill * hill) + smooth(30, 220, d) * 22 * fbm(mx / 420, mz / 420);
    const bump = (fbm(mx / 16, mz / 16) - 0.5) * 2.4 * smooth(0, 4, d);
    return Math.max(0.05, rise + bump);
  }
  function cornerHeight(cx, cz) {
    if (cx >= 0 && cz >= 0 && cx <= W && cz <= H) {
      let open = Infinity;
      for (const [a, b] of [[cx - 1, cz - 1], [cx, cz - 1], [cx - 1, cz], [cx, cz]]) {
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const i = b * W + a;
        if (!wild(i)) open = Math.min(open, tileHeight(i));
      }
      if (open !== Infinity) return open;
    }
    // past the map, the sea goes on where the map's edge is water
    else if (tileHeight(tileAt(Math.floor(cx), Math.floor(cz))) < 0) return -1.1;
    return wildH(cx, cz, wildness(cx, cz));
  }

  // The grid's lines: one per tile on the map and a little past it, then wider and wider.
  function axis(n) {
    const out = [];
    for (let i = 0; i <= n; i++) out.push(i);
    let s = 1, p = 0;
    const lo = [], hi = [];
    while (p < PAD) { if (p >= 24) s = Math.min(16, s * 1.16); p += s; lo.push(-Math.round(p * 4) / 4); hi.push(n + Math.round(p * 4) / 4); }
    return [...lo.reverse(), ...out, ...hi];
  }
  const xs = axis(W), zs = axis(H), NX = xs.length, NZ = zs.length;
  const x0 = xs.indexOf(0), z0 = zs.indexOf(0);
  const hv = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) hv[j * NX + i] = cornerHeight(xs[i], zs[j]);

  const find = (arr, v, base, n) => {
    if (v >= 0 && v < n) return base + Math.floor(v);
    let lo = 0, hi = arr.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; }
    return lo;
  };
  // The ground's height in meters under a point given in tiles.
  function groundY(x, z) {
    x = Math.max(xs[0], Math.min(xs[NX - 1] - 1e-6, x));
    z = Math.max(zs[0], Math.min(zs[NZ - 1] - 1e-6, z));
    const i = find(xs, x, x0, W), j = find(zs, z, z0, H);
    const u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (z - zs[j]) / (zs[j + 1] - zs[j]);
    const a = hv[j * NX + i], b = hv[j * NX + i + 1], c = hv[(j + 1) * NX + i], d = hv[(j + 1) * NX + i + 1];
    return u >= v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u;
  }

  lap('heights');
  {
    const cells = (NX - 1) * (NZ - 1);
    const pos = new Float32Array(cells * 18), col = new Float32Array(cells * 18);
    const c = new THREE.Color(), tmp = new THREE.Color();
    const floor = [0x1c1d22, 0x2a2f32, 0x353e50, 0x3e545b, 0x49573d];
    let k = 0;
    const put = (i, j) => { pos[k] = xs[i] * M; pos[k + 1] = hv[j * NX + i]; pos[k + 2] = zs[j] * M; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; k += 3; };
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
      for (let t = 0; t < 2; t++) {
        const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
        const inMap = cx >= 0 && cz >= 0 && cx < W && cz < H;
        const ti = inMap ? tileAt(Math.floor(cx), Math.floor(cz)) : -1;
        const a = hv[j * NX + i], b = hv[j * NX + i + 1], cc = hv[(j + 1) * NX + i], d = hv[(j + 1) * NX + i + 1];
        const hgt = (a + b + cc + d) / 4;
        if (ti >= 0 && !wild(ti)) {
          c.setHex(PAL[tileDefs[map.tile[ti]].color] ?? 0x808080).multiplyScalar(0.92 + 0.12 * hash(Math.floor(cx) * 2 + t, Math.floor(cz)));
          // needles spill out from under the trees onto the open ground
          const tx = Math.floor(cx), tz = Math.floor(cz);
          let near = 0;
          for (let b2 = -2; b2 <= 2; b2++) for (let a2 = -2; a2 <= 2; a2++) if (wild(tileAt(tx + a2, tz + b2))) near += Math.abs(a2) + Math.abs(b2) <= 2 ? 1 : 0.5;
          if (near) c.lerp(tmp.setHex(0x2a2f32), Math.min(0.6, near * 0.06 + 0.15 * hash(tx + 5, tz - 3)));
        } else {
          // the forest floor: dark needles and moss, rock and snow up on the hills
          const n = fbm(cx * M / 30, cz * M / 30);
          c.setHex(hgt < -0.5 ? PAL.shell2 : floor[Math.min(4, Math.floor(n * 5.5))]);
          const dd = wildness(cx, cz);
          if (dd < 3) c.lerp(tmp.setHex(PAL.tundra4), (1 - dd / 3) * 0.35 * hash(i + 11, j - 4));
          const slope = Math.abs(d - a) / ((xs[i + 1] - xs[i]) * M);
          if (slope > 0.7) c.lerp(tmp.setHex(PAL.stone3), 0.6);
          if (hgt > 16) c.lerp(tmp.setHex(PAL.snow2), smooth(16, 40, hgt + n * 10) * 0.85);
          c.multiplyScalar(0.9 + 0.16 * hash(i * 2 + t, j));
        }
        if (t === 0) { put(i, j); put(i + 1, j + 1); put(i + 1, j); } else { put(i, j); put(i, j + 1); put(i + 1, j + 1); }
      }
    }
    lap('ground mesh');
    scene.add(blockMeshes(pos, col, worldMaterial(), BLOCK * M));
    const water = new THREE.Mesh(paint(new THREE.PlaneGeometry((W + 2 * PAD) * M, (H + 2 * PAD) * M), 0x3e545b), worldMaterial({ transparent: true, opacity: 0.86 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set((W * M) / 2, -0.4, (H * M) / 2);
    scene.add(water);
  }

  lap('ground');
  // ------------------------------------------------------------ the forest
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), E = new THREE.Euler(), col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  const geos = treeGeometries();
  const treeMat = worldMaterial({ rime: 0.45, sway: true });
  const lists = new Map(); // "kind/lod" -> trees
  const plant = (kind, lod, x, z, ht, wd, seed) => {
    const key = kind + '/' + lod;
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push({ x, z, ht, wd, seed });
  };
  // the map's own trees, where they block the way: tall, their crowns high overhead
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (map.propNames[map.prop[y * W + x]] !== 'pine') continue;
    const r = hash(x, y + 7);
    plant(r < 0.62 ? 3 : 4, 0, x + 0.5, y + 0.5, 20 + 15 * hash(x + 3, y), 0.75 + 0.25 * hash(y, x), r);
  }
  // the wild forest, on jittered grids: close ones in full, far ones as spires in the fog
  function grow(step, lo, hi, skip, lodOf) {
    for (let gz = Math.floor(lo[1] / step); gz * step < hi[1]; gz++) for (let gx = Math.floor(lo[0] / step); gx * step < hi[0]; gx++) {
      const x = (gx + 0.15 + 0.7 * hash(gx + 917, gz - 331)) * step, z = (gz + 0.15 + 0.7 * hash(gx - 71, gz + 1201)) * step;
      if (skip && x > skip[0] && z > skip[1] && x < skip[2] && z < skip[3]) continue;
      if (x >= 0 && z >= 0 && x < W && z < H && !wild(tileAt(Math.floor(x), Math.floor(z)))) continue;
      const d = wildness(x, z);
      if (d < 0.7 || groundY(x, z) < -0.5) continue;
      const dens = 0.45 + 0.6 * fbm(x * M / 60 + 7, z * M / 60) - smooth(14, 40, groundY(x, z)) * 0.5;
      if (hash(gx * 3 + 7, gz * 5 - 3) > dens) continue;
      const r = hash(gx * 13 + 5, gz * 7 - 11);
      const kind = r < 0.07 ? 2 : r < 0.6 ? 0 : 1;
      const lod = lodOf(d);
      const ht = (kind === 2 ? 10 + 12 * r : 20 + 16 * hash(gx, gz + 3)) * (0.85 + 0.3 * fbm(x / 9, z / 9));
      plant(kind === 2 ? 2 : lod < 2 ? kind + 3 : kind, kind === 2 ? Math.min(lod, 1) : lod, x, z, ht, 0.75 + 0.3 * hash(gz, gx), r);
    }
  }
  const NEAR = 70;
  grow(3.2, [-NEAR, -NEAR], [W + NEAR, H + NEAR], null, (d) => (d < 22 ? 0 : 1));
  grow(7, [-PAD + 20, -PAD + 20], [W + PAD - 20, H + PAD - 20], [-NEAR, -NEAR, W + NEAR, H + NEAR], () => 2);
  // the near trunks, by 4-tile cell, for the camera to keep out of
  const trunks = new Map();
  for (const [key, list] of lists) {
    if (key.endsWith('/2')) continue;
    const walk = Number(key.split('/')[0]) >= 3;
    for (const t of list) {
      const k = Math.floor(t.x / 4) + ',' + Math.floor(t.z / 4);
      if (!trunks.has(k)) trunks.set(k, []);
      trunks.get(k).push({ x: t.x, z: t.z, r: 0.03 * t.ht * t.wd * (walk ? 0.5 : 1) + 0.45 });
    }
  }
  const forest = forestBlocks(lists, geos, treeMat, M, (t, m) => {
    E.set((t.seed - 0.5) * 0.06, t.seed * 40, (t.seed - 0.5) * 0.04);
    Q.setFromEuler(E);
    Pv.set(t.x * M, groundY(t.x, t.z) - 0.5, t.z * M);
    S.set(t.ht * t.wd, t.ht, t.ht * t.wd);
    return m.compose(Pv, Q, S);
  }, (t, c) => { const v = 0.82 + 0.3 * ((t.seed * 7.13) % 1); return c.setRGB(v * 0.97, v, v * 1.02); });
  scene.add(forest.group);
  lap('forest');
  // ------------------------------------------------------------ rocks, shrubs, the camp
  const spots = { boulder: [], fire: [], post: [], crate: [], bench: [], vat: [], cairn: [], boat: [] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const name = map.propNames[map.prop[y * W + x]];
    if (name && spots[name]) spots[name].push([x, y]);
  }
  function instances(geom, mat, list, place) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geom, mat, list.length);
    list.forEach((s, i) => {
      const o = place(s, i);
      Pv.set((s[0] + 0.5) * M, groundY(s[0] + 0.5, s[1] + 0.5) + (o.y || 0), (s[1] + 0.5) * M);
      Q.setFromAxisAngle(UP, o.turn || 0);
      S.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sx ?? o.s ?? 1);
      mesh.setMatrixAt(i, M4.compose(Pv, Q, S));
      mesh.setColorAt(i, col.setRGB(o.shade ?? 1, o.shade ?? 1, o.shade ?? 1));
    });
    scene.add(mesh);
    return mesh;
  }
  const solid = worldMaterial();
  instances(paint(new THREE.IcosahedronGeometry(0.75, 0).translate(0, 0.3, 0), PAL.stone3), solid, spots.boulder, (s) => ({ sx: 0.9 + 0.4 * hash(s[0], s[1]), sy: 0.6 + 0.6 * hash(s[1], s[0]), turn: hash(s[0], s[1] + 1) * 6, shade: 0.8 + 0.4 * hash(s[0] + 9, s[1]) }));
  instances(paint(new THREE.BoxGeometry(1, 0.8, 1).translate(0, 0.4, 0), PAL.moss4), solid, spots.crate, (s) => ({ turn: hash(s[0], s[1]) * 0.6 - 0.3, shade: 0.85 + 0.2 * hash(s[1], s[0]) }));
  // the camp's posts: Seeker technology, dark with a pale core of light
  instances(paint(new THREE.CylinderGeometry(0.08, 0.12, 2.3, 5).translate(0, 1.15, 0), 0x181c20), solid, spots.post, () => ({}));
  instances(new THREE.BoxGeometry(0.16, 0.3, 0.16).translate(0, 2.0, 0), glowMaterial(0xd6edf5, { fog: 0.4 }), spots.post, () => ({}));
  instances(paint(new THREE.CylinderGeometry(0.5, 0.6, 0.2, 7).translate(0, 0.1, 0), PAL.stone2), solid, spots.fire, () => ({}));
  const flames = instances(new THREE.ConeGeometry(0.28, 0.85, 5).translate(0, 0.55, 0), glowMaterial(PAL.ember, { fog: 0.3 }), spots.fire, () => ({}));
  // the ship's bench by the landing pad: a dark slab on two legs, a pale lit edge, a rack of tools
  instances(paint(new THREE.BoxGeometry(1.5, 0.12, 0.8).translate(0, 0.95, 0), 0x2a2f32), solid, spots.bench, () => ({}));
  instances(paint(new THREE.BoxGeometry(1.3, 0.9, 0.6).translate(0, 0.45, 0), 0x181c20), solid, spots.bench, () => ({}));
  instances(paint(new THREE.BoxGeometry(1.5, 1.4, 0.1).translate(0, 1.7, -0.4), 0x353e50), solid, spots.bench, () => ({}));
  instances(new THREE.BoxGeometry(1.52, 0.03, 0.04).translate(0, 1.02, 0.4), glowMaterial(0x91cbde, { fog: 0.4 }), spots.bench, () => ({}));
  // the growing vat: a dark stone tub with the pale glow of what grows in it
  instances(paint(new THREE.CylinderGeometry(0.62, 0.5, 0.85, 8).translate(0, 0.42, 0), PAL.stone2), solid, spots.vat, () => ({}));
  instances(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 8).translate(0, 0.84, 0), glowMaterial(0x91cbde, { fog: 0.4 }), spots.vat, () => ({}));
  // a spirit's cairn: three stones, the top one pale
  instances(paint(new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.35, 0), PAL.stone3), solid, spots.cairn, (s) => ({ turn: hash(s[0], s[1]) * 6 }));
  instances(paint(new THREE.IcosahedronGeometry(0.36, 0).translate(0, 0.95, 0), PAL.stone4), solid, spots.cairn, (s) => ({ turn: hash(s[1], s[0]) * 6 }));
  instances(paint(new THREE.IcosahedronGeometry(0.22, 0).translate(0, 1.38, 0), PAL.snow3), solid, spots.cairn, () => ({}));
  // the small boat you came in on, tied at the landing
  instances(paint(new THREE.BoxGeometry(0.9, 0.36, 2.3).translate(0, 0.22, 0), PAL.moss3), solid, spots.boat, () => ({ y: 0.1 }));
  instances(paint(new THREE.BoxGeometry(0.7, 0.08, 0.5).translate(0, 0.42, 0.2), PAL.moss4), solid, spots.boat, () => ({ y: 0.1 }));
  const fires = spots.fire.map((s) => new THREE.Vector3((s[0] + 0.5) * M, groundY(s[0] + 0.5, s[1] + 0.5) + 1.1, (s[1] + 0.5) * M));
  // every other prop, as a plain stand-in of its size (legend.props) until it has a model
  scene.add(createStandins(map, legend.props, ['pine', ...Object.keys(spots)], groundY, M));
  scene.add(createBlocks(map, tileDefs, wildTile, groundY, M));

  // Shrubs: the bush is always there, the berries (a cold glow) only while there is something to pick.
  const kindName = (n) => content.nodeKinds[map.nodes.kind[n]].id;
  const allSpots = map.nodes.x.map((x, n) => [x, map.nodes.y[n]]);
  const nodeSpots = allSpots.map((s, n) => (kindName(n) === 'shrub' ? s : [-999, -999]));
  // Salvage from the old ship, long fallen: heaps of hull plate, tangles of wire, drums of
  // sealant. Each shows a cold glint while there is something left to take.
  const debris = { heap: [], cable: [], drum: [] };
  allSpots.forEach((s, n) => { if (debris[kindName(n)]) debris[kindName(n)].push(s); });
  {
    const plates = new Builder();
    for (let i = 0; i < 5; i++) plates.box(1.0 - i * 0.12, 0.08, 0.7 - i * 0.06, mat((i % 2) * 0.12 - 0.06, 0.08 + i * 0.16, (i % 3) * 0.08 - 0.08, 0.15 * (i % 2 ? 1 : -1), i * 0.7, 0.2 * (i % 2 ? -1 : 1)), i % 2 ? 0x353e50 : 0x20242a);
    plates.box(0.12, 0.6, 0.5, mat(0.5, 0.3, 0.1, 0, 0.4, 0.5), 0x313c43);
    instances(plates.build(), solid, debris.heap, (s) => ({ turn: hash(s[0], s[1]) * 6 }));
    const wire = new Builder();
    for (let i = 0; i < 3; i++) wire.torus(0.32 - i * 0.05, 0.05, 4, 10, mat(0, 0.08 + i * 0.1, 0, Math.PI / 2 + i * 0.2, 0, i * 0.3), i === 1 ? 0x627594 : 0x2a2f32);
    wire.box(0.5, 0.3, 0.4, mat(0.35, 0.15, -0.2, 0, 0.5, 0), 0x20242a);
    instances(wire.build(), solid, debris.cable, (s) => ({ turn: hash(s[0], s[1]) * 6 }));
    const drum = new Builder();
    drum.cyl(0.32, 0.32, 0.85, 8, mat(0, 0.43, 0), 0x3e545b);
    drum.torus(0.33, 0.03, 3, 10, mat(0, 0.2, 0, Math.PI / 2, 0, 0), 0x181c20);
    drum.torus(0.33, 0.03, 3, 10, mat(0, 0.66, 0, Math.PI / 2, 0, 0), 0x181c20);
    drum.cyl(0.28, 0.28, 0.6, 8, mat(0.55, 0.28, 0.2, 0, 0, Math.PI / 2), 0x353e50);
    instances(drum.build(), solid, debris.drum, (s) => ({ turn: hash(s[0], s[1]) * 6 }));
  }
  // Wreck debris with a shape of its own (gear/index.js): the heap always there, a few glints in
  // it while something is left to find.
  const shaped = new Map(); // node -> its glints
  {
    const heapMat = figureMaterial(0.15), glintMat = figureMaterial(0.6);
    allSpots.forEach((s, n) => {
      if (kindName(n) === 'shrub' || debris[kindName(n)]) return;
      const heap = nodeShape(kindName(n)), glint = nodeShape(kindName(n) + 'Glint');
      if (!heap) return;
      const turn = hash(s[0], s[1]) * 6;
      for (const [g, m2] of [[heap, heapMat], [glint, glintMat]]) {
        if (!g) continue;
        const m = new THREE.Mesh(g, m2);
        m.position.set((s[0] + 0.5) * M, groundY(s[0] + 0.5, s[1] + 0.5) - 0.05, (s[1] + 0.5) * M);
        m.rotation.y = turn; m.scale.setScalar(1.15);
        scene.add(m);
        if (g === glint) shaped.set(n, m);
      }
    });
  }
  const glints = instances(new THREE.OctahedronGeometry(0.09, 0).translate(0.15, 0.95, 0.1), glowMaterial(0xd6edf5, { fog: 0.4 }), allSpots, (s, n) => ({ s: debris[kindName(n)] ? 1 : 0.0001 }));
  const bushes = instances(paint(new THREE.IcosahedronGeometry(0.6, 0).translate(0, 0.4, 0), 0xffffff), solid, nodeSpots, (s) => (s[0] < 0 ? { s: 0.0001 } : { sy: 0.8, turn: hash(s[0], s[1]) * 6 }));
  const bushColor = (ready) => col.setHex(ready ? 0x4f7368 : PAL.moss5).multiplyScalar(ready ? 1 : 0.8);
  if (bushes) { nodeSpots.forEach((s, n) => bushes.setColorAt(n, bushColor(true))); bushes.instanceColor.needsUpdate = true; }
  const berryGeom = (() => {
    const parts = [[0.3, 0.72, 0.26], [-0.34, 0.6, 0.15], [0.07, 0.84, -0.32], [-0.15, 0.44, 0.44], [0.4, 0.44, -0.18], [-0.3, 0.75, -0.26]];
    const out = [];
    for (const p of parts) { const g = new THREE.OctahedronGeometry(0.1, 0).translate(p[0], p[1], p[2]); out.push(...g.getAttribute('position').array); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
    return g;
  })();
  const berries = instances(berryGeom, glowMaterial(0x91cbde, { fog: 0.5 }), nodeSpots, (s) => (s[0] < 0 ? { s: 0.0001 } : { turn: hash(s[0], s[1]) * 6 }));
  const nodeReady = new Uint8Array(nodeSpots.length).fill(1);
  function setNode(n, ready) {
    if (!bushes || nodeReady[n] === (ready ? 1 : 0)) return;
    nodeReady[n] = ready ? 1 : 0;
    if (shaped.has(n)) { shaped.get(n).visible = ready; return; }
    const s = allSpots[n];
    Pv.set((s[0] + 0.5) * M, groundY(s[0] + 0.5, s[1] + 0.5), (s[1] + 0.5) * M);
    if (kindName(n) !== 'shrub') {
      if (glints) { glints.setMatrixAt(n, M4.compose(Pv, Q.identity(), S.setScalar(ready ? 1 : 0.0001))); glints.instanceMatrix.needsUpdate = true; }
      return;
    }
    Q.setFromAxisAngle(UP, hash(s[0], s[1]) * 6);
    berries.setMatrixAt(n, M4.compose(Pv, Q, S.setScalar(ready ? 1 : 0.0001)));
    berries.instanceMatrix.needsUpdate = true;
    bushes.setColorAt(n, bushColor(ready));
    bushes.instanceColor.needsUpdate = true;
  }

  lap('props');
  console.log(`scene ${W} x ${H} built in ms: ${laps.join(', ')}`);
  // A faint ring on the ground under what E would use.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 24).rotateX(-Math.PI / 2), glowMaterial(0xd6edf5, { transparent: true, opacity: 0.6, depthWrite: false, fog: 0.3 }));
  ring.visible = false;
  scene.add(ring);
  function mark(x, z, r = 0.55) {
    ring.visible = x !== null;
    if (x !== null) { ring.position.set(x * M, groundY(x, z) + 0.06, z * M); ring.scale.setScalar(r * M); }
  }

  // A pale column of light over where the opening sends you next.
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 14, 6, 1, true).translate(0, 7, 0), glowMaterial(0xd6edf5, { transparent: true, opacity: 0.28, depthWrite: false, fog: 0.15 }));
  beam.visible = false;
  scene.add(beam);
  function beacon(x, z) {
    beam.visible = x !== null;
    if (x !== null) beam.position.set(x * M, groundY(x, z), z * M);
  }

  // ------------------------------------------------------------ figures (1.6 m)
  // Low Pass's Seeker (gfx/seeker.js): yours in the muted gold, the only yellowish thing
  // in view; others in the Codex's neutral figure, and the camp's people in their own
  // cloth. Posed on the 12 fps grid, as the Seeker's own animations are; only where it
  // stands moves every frame.
  const SCALE = 1.6 / 1.75, STEP = 1000 / 12, HOP_MS = 620, HOP_M = 0.62, CYCLE = 1.9; // meters per two steps
  const shadowGeom = paint(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2), 0x05060a);
  const shadowMat = worldMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  // look: for you, { height, build, cloak } from content/looks.json (the cloak is always the
  // gold, new, worn or faded, so it stays the one yellowish thing in view); for others, a key
  // into LOOKS below.
  const HEIGHT = { short: 0.94, middling: 1, tall: 1.06 }, BUILD = { slight: 0.9, even: 1, broad: 1.12 };
  const box = (w, h, d, color, x, y, z, glow) => {
    const m = new THREE.Mesh(glow ? new THREE.BoxGeometry(w, h, d) : paint(new THREE.BoxGeometry(w, h, d), color), glow ? glowMaterial(color, { fog: 0.5 }) : solid);
    m.position.set(x, y, z);
    return m;
  };
  // The camp's people: the Seeker's figure in their own cloth, each with one thing to tell
  // them apart from far off.
  const LOOKS = {
    keeper: { cloth: 0x6b6258, shadow: 0x353e50, sheen: 0x94a6b1, lift: 0.1 },
    warden: { cloth: 0x4f5d73, shadow: 0x20242a, sheen: 0x8fb4e8, lift: 0.3, spear: 0x181c20 },
    surveyor: { cloth: 0x557c70, shadow: 0x2a2f32, sheen: 0xd6edf5, lift: 0.3, pack: 0x796e58 },
    hand: { cloth: 0x796e58, shadow: 0x353e50, sheen: 0x94a6b1, lift: 0.1, pack: 0x61554c },
  };
  function figure(self, look = null) {
    const L = !self && LOOKS[look];
    const g = new THREE.Group();
    const rig = new Seeker(g, self ? (CLOAKS[look?.cloak] || GOLD) : L || NEUTRAL, self ? 0.4 : L ? L.lift : 0.15);
    const h = (self && HEIGHT[look?.height]) || 1, b = (self && BUILD[look?.build]) || 1;
    rig.root.scale.set(SCALE * b, SCALE * h, SCALE * (1 + (b - 1) * 0.6));
    if (L?.spear) { const s = box(0.05, 2.1, 0.05, L.spear, 0.36, 1.0, 0.1); rig.root.add(s); }
    if (L?.pack) { const p = box(0.32, 0.4, 0.16, L.pack, 0, 1.2, -0.22); rig.root.add(p); }
    const shadow = new THREE.Mesh(shadowGeom, shadowMat);
    shadow.position.y = 0.04;
    g.add(shadow);
    scene.add(g);
    return { g, rig, shadow, o: pose0(), phase: 0, turn: 0, stride: 0, stepped: false, acc: STEP, hopAt: -1e9, landed: false, tall: 2.15, ...struck() };
  }

  // Creatures on four legs. The back legs swing as a walker's legs and the front legs as
  // its arms; in a fight the front legs strike.
  const CRITTERS = {
    hare: { size: 0.42, coat: 0xedf0f1, dark: 0xc4ced4, eye: 0x010202, ears: true },
    marten: { size: 0.55, coat: 0x667389, dark: 0x353e50, eye: 0xd6edf5, glow: true, tail: 0x4f5d73, long: 1.5 },
    thornback: { size: 1.0, coat: 0x353e50, dark: 0x20242a, eye: PAL.ember, glow: true, spines: 0xc4ced4, long: 1.2 },
  };
  function critter(look) {
    const C = CRITTERS[look] || CRITTERS.marten;
    const L = C.long || 1;
    const g = new THREE.Group(), body = new THREE.Group();
    body.add(box(0.36, 0.3, 0.6 * L, C.coat, 0, 0.42, 0));
    const head = box(0.26, 0.24, 0.28, C.coat, 0, 0.58, 0.3 * L + 0.12);
    head.add(box(0.05, 0.05, 0.02, C.eye, -0.07, 0.04, 0.145, !!C.glow));
    head.add(box(0.05, 0.05, 0.02, C.eye, 0.07, 0.04, 0.145, !!C.glow));
    if (C.ears) { head.add(box(0.06, 0.28, 0.04, C.coat, -0.06, 0.24, -0.06)); head.add(box(0.06, 0.28, 0.04, C.coat, 0.06, 0.24, -0.06)); }
    body.add(head);
    if (C.tail) { const t = box(0.1, 0.1, 0.5, C.tail, 0, 0.48, -0.3 * L - 0.22); t.rotation.x = 0.4; body.add(t); }
    if (C.spines) for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(paint(new THREE.ConeGeometry(0.06, 0.34, 4), C.spines), solid);
      sp.position.set(((i % 2) - 0.5) * 0.14, 0.66, (i / 4 - 0.5) * 0.5 * L);
      sp.rotation.x = -0.35;
      body.add(sp);
    }
    const limb = (x, z) => { const p = new THREE.Group(); p.position.set(x, 0.3, z); p.add(box(0.09, 0.3, 0.09, C.dark, 0, -0.15, 0)); body.add(p); return p; };
    const legs = [limb(-0.12, -0.22 * L), limb(0.12, -0.22 * L)];
    const arms = [limb(-0.12, 0.22 * L), limb(0.12, 0.22 * L)];
    body.scale.setScalar(C.size);
    // its own copy of the world's material, so a flash when struck shows on it alone
    const mat = worldMaterial();
    body.traverse((o) => { if (o.material === solid) o.material = mat; });
    // turn first, then pitch about its own length: a lunge or a crouch whichever way it faces
    body.rotation.order = 'YXZ';
    const shadow = new THREE.Mesh(shadowGeom, shadowMat);
    shadow.position.y = 0.04;
    shadow.scale.setScalar(C.size * 1.2);
    g.add(body, shadow);
    scene.add(g);
    return { g, body, legs, arms, head, mat, size: C.size, phase: 0, turn: 0, stride: 0, stepped: false, hopAt: -1e9, tall: 0.9 * C.size + 0.35, critter: true, ...struck() };
  }

  // Falling over, t from 0 to 1.
  function fall(f, t) {
    const o = f.critter ? f.body : f.g;
    o.rotation.z = Math.min(1, t * 2.2) * 1.45;
    o.position.y -= Math.max(0, t - 0.6) * 0.8;
  }
  // Put on, or take off (id ''), what a figure wears or holds in one place.
  // The character for the character panel: your figure standing still, not in the world.
  function portraitFigure() {
    const g = new THREE.Group();
    const rig = new Seeker(g, GOLD, 0.4);
    rig.root.scale.setScalar(SCALE);
    rig.root.rotation.y = 0.35;
    const o = pose0();
    rig.apply(o, 1);
    return { g, rig, armed: false, carries: false, pose(armed, carries) {
      const p = pose0();
      if (armed) { p.rEl = -0.75; p.rSh = -0.12; }
      if (carries) { p.lEl = -0.55; p.lSh = -0.08; }
      rig.apply(p, 1);
    } };
  }
  function wear(f, place, id) { dress(f.rig, place, id); if (place === WEAR.MAIN) f.armed = !!id; if (place === WEAR.OFF) f.carries = !!id; }
  const tmpPose = pose0(), tmpWalk = pose0(), GUARD = ['lSh', 'lShZ', 'lEl', 'rSh', 'rShZ', 'rEl'];
  function hop(f, time) { if (time - f.hopAt > HOP_MS) f.hopAt = time; }
  // How high a figure is off the ground at this moment, in meters.
  const hopHeight = (f, time) => { const t = (time - f.hopAt) / HOP_MS; return t > 0 && t < 1 ? 4 * HOP_M * t * (1 - t) : 0; };
  // Blows and being struck: one-shots, like a hop, started by scene.strike and scene.hurt.
  // kind: 'swing' (melee), 'cast' (a shot or a spell thrown at someone), 'call' (on yourself).
  const BLOW_MS = { chop: 440, sweep: 460, cast: 500, call: 620, lunge: 420 }, HURT_MS = 300;
  const struck = () => ({ blow: 'chop', blowAt: -1e9, blowN: 0, side: 1, amp: 1, hurtAt: -1e9, hurtSide: 1 });
  function strike(f, time, kind) {
    // one blow at a time: an ability's use and its hit arrive together
    if (time - f.blowAt < BLOW_MS[f.blow] * 0.7) return;
    f.blowN++;
    f.blow = f.critter ? 'lunge' : kind === 'swing' ? (f.blowN % 3 === 2 ? 'sweep' : 'chop') : kind === 'cast' ? 'cast' : 'call';
    // empty hands take turns; a weapon stays in the right
    f.side = f.armed || f.critter ? 1 : f.blowN % 2 ? 1 : -1;
    f.amp = 0.85 + Math.random() * 0.3;
    f.blowAt = time;
  }
  function hurt(f, time) { f.hurtAt = time; f.hurtSide = Math.random() < 0.5 ? -1 : 1; }
  // How far into a one-shot, 0 to 1, or -1 when not in one.
  const into = (at, ms, time) => { const k = (time - at) / ms; return k > 0 && k < 1 ? k : -1; };
  // The recoil: up fast, then easing back down.
  const recoil = (k) => (k < 0 ? 0 : k < 0.25 ? k / 0.25 : (1 - k) / 0.75);

  function critterPose(f, moved, acting, time) {
    f.body.rotation.y = f.turn;
    const before = Math.floor(f.phase / Math.PI);
    f.phase += moved * M * 3.4;
    f.stepped = f.stride > 0.5 && Math.floor(f.phase / Math.PI) !== before;
    const sw = Math.sin(f.phase) * 0.75 * f.stride;
    f.legs[0].rotation.x = sw; f.legs[1].rotation.x = -sw;
    // fighting and standing its ground: crouched, head low, the front legs set wide
    const crouch = acting ? 1 - f.stride : 0;
    const tq = Math.floor(time / STEP) * STEP; // the one-shots keep to the 12 fps grid
    const sway = Math.sin(tq * 0.006) * 0.12 * crouch;
    // the lunge: drawn back and reared, then the bite forward, then back to its feet
    const kl = into(f.blowAt, BLOW_MS.lunge, tq);
    let d = 0, pitch = 0, bite = 0, paw = 0;
    if (kl >= 0) {
      const u = kl < 0.4 ? kl / 0.4 : kl < 0.55 ? 1 : 1 - (kl - 0.55) / 0.45;
      if (kl < 0.4) { d = -0.12 * u; pitch = -0.3 * u; paw = -0.7 * u; }
      else { d = 0.34 * u; pitch = 0.32 * u; bite = 0.5 * u; paw = -1.3 * u; }
      d *= f.amp; pitch *= f.amp;
    }
    // struck: knocked back and twisted, and a flash
    const kh = into(f.hurtAt, HURT_MS, tq), r = recoil(kh);
    d -= 0.18 * r; pitch -= 0.3 * r;
    f.arms[0].rotation.x = -sw * 0.8 * (1 - crouch) + (-0.45 + sway) * crouch + paw;
    f.arms[1].rotation.x = sw * 0.8 * (1 - crouch) + (-0.45 - sway) * crouch + paw * 0.8;
    f.head.rotation.x = bite + 0.15 * crouch - 0.3 * r;
    f.body.rotation.x = 0.14 * crouch + pitch;
    f.body.rotation.z = 0.15 * r * f.hurtSide;
    d *= f.size;
    f.body.position.set(Math.sin(f.turn) * d, Math.abs(Math.sin(f.phase)) * 0.05 * f.stride - 0.05 * f.size * crouch, Math.cos(f.turn) * d);
    const fl = kh >= 0 && kh < 0.4 ? 2.4 : 1;
    f.mat.uniforms.uTint.value.setRGB(fl, fl * 0.94, fl * 0.9);
  }
  // x, z in tiles. face: the direction it looks, in radians. moved: tiles covered this frame.
  // acting: 'gather' (knelt to pick), 'fight' (on guard) or false.
  function pose(f, x, z, face, moved, acting, time, dt) {
    let d = face - f.turn;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.turn += d * Math.min(1, dt * 0.014);
    const going = moved > 0.0005 ? 1 : 0;
    f.stride += (going - f.stride) * Math.min(1, dt * 0.012);
    if (f.critter) { f.g.position.set(x * M, groundY(x, z), z * M); critterPose(f, moved, acting, time); return; }
    const ht = hopHeight(f, time), ground = groundY(x, z);
    f.g.position.set(x * M, ground, z * M);
    f.g.rotation.z = 0;
    f.rig.root.position.y = ht;
    f.shadow.scale.setScalar(1 - ht * 0.6);
    f.rig.root.rotation.y = f.turn;
    const before = Math.floor(f.phase * 2);
    f.phase += (moved * M) / CYCLE;
    f.stepped = f.stride > 0.5 && ht === 0 && Math.floor(f.phase * 2) !== before;
    const t = (time - f.hopAt) / HOP_MS;
    f.landed = !f.inAir ? false : t >= 1;
    f.inAir = t > 0 && t < 1;
    f.acc += dt;
    if (f.acc < STEP) return;
    f.acc %= STEP;
    // the pose, on the 12 fps grid
    const o = Object.assign(tmpPose, pose0());
    const breathe = Math.sin(time * 0.0021);
    o.chestRx += breathe * 0.015; o.hipY += breathe * 0.004;
    if (acting === 'gather') pickPose(o, time / 1000);
    else {
      if (acting === 'fight') fightPose(o, time / 1000);
      if (f.stride > 0.02) {
        walkPose(Object.assign(tmpWalk, pose0()), f.phase % 1);
        const w = mixPose(o, tmpWalk, f.stride);
        // fighting on the move: the legs walk, but the guard stays up
        if (acting === 'fight') for (const k of GUARD) w[k] = o[k] + (tmpWalk[k] - o[k]) * f.stride * 0.25;
        Object.assign(o, w);
      }
    }
    if (f.inAir) Object.assign(o, mixPose(o, hopPose(Object.assign(tmpWalk, o), t), 0.85));
    // something held: the arm bent to carry it, not swinging free
    if (!acting && f.armed) { o.rEl = Math.min(o.rEl, -0.75); o.rSh = o.rSh * 0.5 - 0.12; }
    if (!acting && f.carries) { o.lEl = Math.min(o.lEl, -0.55); o.lSh = o.lSh * 0.5 - 0.08; }
    const kb = into(f.blowAt, BLOW_MS[f.blow], time);
    if (kb >= 0) blowPose(o, f.blow, kb, f.side, f.amp);
    // struck: thrown back from the waist, arms flung, knocked a little way back, and a flash
    const kh = into(f.hurtAt, HURT_MS, time), r = recoil(kh);
    if (r) {
      o.chestRx -= 0.42 * r; o.headRx -= 0.35 * r; o.hipY -= 0.05 * r; o.chestRz += 0.12 * r * f.hurtSide;
      o.lSh += 0.3 * r; o.rSh += 0.3 * r; o.lShZ += 0.3 * r; o.rShZ -= 0.3 * r;
    }
    f.rig.root.position.x = -Math.sin(f.turn) * 0.14 * r;
    f.rig.root.position.z = -Math.cos(f.turn) * 0.14 * r;
    f.rig.material.uniforms.uFlash.value = kh >= 0 && kh < 0.4 ? 0.6 : 0;
    f.rig.apply(o, STEP / 1000);
  }
  function drop(f) { scene.remove(f.g); f.mat?.dispose(); }

  // ------------------------------------------------------------ things on the ground
  const gemGeom = new THREE.OctahedronGeometry(0.2, 0);
  const itemColor = (id) => ({ berries: 0x91cbde, shard: 0xd6edf5, pelt: 0x94a6b1, spine: 0xedf0f1, token: 0x8fb4e8 }[id] ?? PAL.snow3);
  // Things lying about: the item's own shape on the ground, turned any which way. An item
  // without a shape is a small glowing gem that turns in the air.
  function thing(itemId, x, z) {
    const seed = hash(Math.round(x * 64), Math.round(z * 64)) * 6;
    let m = groundMesh(itemId);
    if (m) {
      m.userData = { still: true };
      m.position.set(x * M, groundY(x, z) + 0.02, z * M);
      m.rotation.y = seed;
    } else {
      m = new THREE.Mesh(gemGeom, glowMaterial(itemColor(itemId), { fog: 0.5 }));
      m.userData = { y: groundY(x, z) + 0.4, seed };
      m.position.set(x * M, m.userData.y, z * M);
    }
    scene.add(m);
    return m;
  }
  function removeThing(m) { scene.remove(m); if (!m.userData.still) m.material.dispose(); }

  // ------------------------------------------------------------ the camera
  // It turns about the player at a distance (meters). Pulled all the way in it is the player's eyes.
  let camDist = 7;
  const UNDER = 5.5; // the lowest boughs hang higher than this
  const trunkAt = (x, z) => {
    const list = trunks.get(Math.floor(x / 4) + ',' + Math.floor(z / 4));
    if (list) for (const t of list) if (Math.hypot(x - t.x, z - t.z) * M < t.r) return true;
    return false;
  };
  // lift: how high the player is off the ground (a hop); the camera follows half of it
  function aim(x, z, yaw, pitch, dist, dt, lift = 0) {
    const px = x * M, pz = z * M, ty = groundY(x, z) + 1.45 + lift * (dist < 0.7 ? 1 : 0.5);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    if (dist < 0.7) {
      camera.position.set(px, ty + 0.1, pz);
      camera.lookAt(px - sy * cp, ty + 0.1 - sp, pz - cy * cp);
      return true;
    }
    // stay under the crowns, and come closer when the land or a trunk is in the way
    if (sp > 0.05) dist = Math.min(dist, (UNDER - 1.45) / sp);
    let want = dist;
    for (let i = 1; i <= 20; i++) {
      const d = (dist * i) / 20, sx = x + (sy * cp * d) / M, sz = z + (cy * cp * d) / M;
      if (groundY(sx, sz) + 0.3 > ty + sp * d || trunkAt(sx, sz)) { want = Math.max(1, (dist * (i - 1)) / 20); break; }
    }
    camDist += (want - camDist) * (want < camDist ? 1 : Math.min(1, dt * 0.008));
    camera.position.set(px + sy * cp * camDist, ty + sp * camDist, pz + cy * cp * camDist);
    camera.lookAt(px, ty, pz);
    return false;
  }

  const v = new THREE.Vector3();
  // Where a point (x, z in tiles, y in meters) is on the screen, or null when it is behind the camera.
  function toScreen(x, y, z) {
    v.set(x * M, y, z * M).project(camera);
    if (v.z > 1 || v.z < -1) return null;
    return [(v.x * 0.5 + 0.5) * canvas.clientWidth, (-v.y * 0.5 + 0.5) * canvas.clientHeight];
  }

  const perf = createPerf(pixel.renderer, t0);
  let lastTime = 0;
  function render(time, things) {
    const dt = lastTime ? time - lastTime : 16;
    lastTime = time;
    U.uTime.value = time / 1000;
    U.uCamPos.value.copy(camera.position);
    sky.position.copy(camera.position);
    forest.update(camera.position);
    const flick = 1 + 0.18 * Math.sin(time * 0.013) + 0.1 * Math.sin(time * 0.031);
    if (flames) flames.material.uniforms.uTint.value.setHex(PAL.ember).multiplyScalar(flick);
    const near = fires.slice().sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position));
    for (let i = 0; i < MAX_LIGHTS; i++) {
      const p = near[i];
      if (p) { U.uPointPos.value[i].set(p.x, p.y, p.z, 15); U.uPointColor.value[i].setHex(PAL.ember).multiplyScalar(1.1 * flick); }
      else U.uPointPos.value[i].set(0, -999, 0, 0);
    }
<<<<<<< HEAD
    for (const m of things) { if (m.userData.still) continue; m.rotation.y = time * 0.0016 + m.userData.seed; m.position.y = m.userData.y + Math.sin(time * 0.003 + m.userData.seed) * 0.08; }
    pixel.render(scene, camera);
=======
    for (const m of things) { m.rotation.y = time * 0.0016 + m.userData.seed; m.position.y = m.userData.y + Math.sin(time * 0.003 + m.userData.seed) * 0.08; }
    perf.begin(camera);
    pixel.render(scene, camera, back);
    perf.end(dt, pixel.width + ' x ' + pixel.height);
>>>>>>> map
    pixel.adapt(dt, time);
  }

  // the menu's video settings: { pixels, hud, cap } for the pixel renderer, fov in degrees
<<<<<<< HEAD
  function settings({ fov, ...px }) {
    if (fov) menuFov = fov;
=======
  function settings({ fov, giants, ...px }) {
>>>>>>> map
    if (fov && fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (giants !== undefined) { showGiants = giants; horizonMesh?.setGiants(giants); }
    pixel.set(px);
  }

<<<<<<< HEAD
  // Looking from a point at a point (meters), for the ships; fov in degrees (null: the menu's).
  let menuFov = camera.fov;
  function look(from, to, fov = null, up = null) {
    camera.position.copy(from);
    camera.up.copy(up || UP);
    camera.lookAt(to);
    const f = fov ?? menuFov;
    if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  }
  function onFoot() {
    camera.up.copy(UP);
    if (camera.fov !== menuFov) { camera.fov = menuFov; camera.updateProjectionMatrix(); }
  }
  // The treetops (or the bare ground) under a point, in meters, for a ship flying over.
  function canopy(xm, zm) {
    const x = xm / M, z = zm / M, g = groundY(x, z);
    return g + (wildness(x, z) > 1.2 ? 36 : 2);
  }
  const isCritter = (look) => !!CRITTERS[look];
  return { groundY, setNode, mark, beacon, figure, wear, portraitFigure, critter, isCritter, fall, pose, hop, hopHeight, strike, hurt, drop, thing, removeThing, aim, toScreen, render, settings, look, onFoot, canopy, three: scene, camera, M };
=======
  // The land past the fog (gfx/horizon.js): { heights, size, cellTiles, originX, originY }.
  let horizonMesh = null, showGiants = GIANTS;
  function horizon(land) {
    if (horizonMesh) back.scene.remove(horizonMesh);
    horizonMesh = createHorizon({ ...land, giants: showGiants, hole: [-PAD, -PAD, W + PAD, H + PAD] });
    back.scene.add(horizonMesh);
  }

  return { groundY, setNode, mark, figure, pose, hop, hopHeight, drop, thing, removeThing, aim, toScreen, render, settings, horizon };
>>>>>>> map
}
