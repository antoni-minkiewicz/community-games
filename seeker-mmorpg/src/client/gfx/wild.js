import * as THREE from 'three';
import { Builder, mat, roughen } from './build.js';
import { C, rng, rgb, mixHex, ring, skin, stem, lump } from './standins.js';
import { facing, bough } from './trees.js';

// What lies about in the wild, between the places: boulders, a fallen pine, the old
// machines' pylons standing and fallen, a dead machine, a lamp that is still lit. Made from
// code in the pines' manner, a few dozen flat facets each in the Codex palette, but in
// metres as they stand (gfx/models.js places them), since a trunk on the ground or a mast
// forty metres high is not a thing to stretch from a unit shape. Each is made once.

const BARK = 0x353b44;
export const count = (B) => B.pos.length / 9; // triangles so far
// Colours the faces a Builder has had since `from` (a count of triangles) by which way they
// face: fn(up, y, r) gives a colour, or nothing to leave the face as it is. up: 1 to the
// sky, -1 to the ground; y: the face's height; r: a random number.
export function weather(B, from, fn, seed) {
  const R = rng(seed), p = B.pos, c = B.col;
  for (let i = from * 9; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const h = fn(ny / (Math.hypot(nx, ny, nz) || 1), (p[i + 1] + p[i + 4] + p[i + 7]) / 3, R());
    if (h == null) continue;
    const q = rgb(h);
    for (let k = 0; k < 9; k++) c[i + k] = q[k % 3];
  }
}
export function done(B) {
  const g = B.build();
  g.deleteAttribute('emissive');
  return g;
}
// a face over the points round the end of a limb
export function close(B, from, round, color) {
  for (let k = 1; k < round.length - 1; k++) facing(B, from, round[0], round[k], round[k + 1], color);
}

// A boulder, about a metre through (the instance sizes it): moss or rime where it faces the
// sky, dark underneath. Three of them: a rounded one, a blocky one, and one that has split.
function boulder(form) {
  const B = new Builder();
  const rock = (geo, m, seed, rough) => {
    const n = count(B);
    B.add(roughen(geo, rough, seed), m, C.stone);
    weather(B, n, (up, y, r) => (up > 0.5 ? (r < 0.4 ? C.moss : r < 0.55 ? C.sea : r < 0.75 ? C.pale : C.grey)
      : up > -0.3 ? (r < 0.4 ? C.stone : r < 0.7 ? mixHex(C.stone, C.slate, 0.5) : mixHex(C.stone, C.grey, 0.5)) : C.slate), seed);
  };
  if (form === 0) rock(new THREE.IcosahedronGeometry(0.5, 0), mat(0, 0.28, 0, 0, 0, 0, 1, 0.8, 0.9), 3, 0.3);
  else if (form === 1) rock(new THREE.DodecahedronGeometry(0.5, 0), mat(0, 0.32, 0, 0.2, 0.4, 0.1, 0.85, 1.05, 0.8), 7, 0.2);
  else {
    rock(new THREE.IcosahedronGeometry(0.42, 0), mat(-0.12, 0.24, 0, 0, 0.8, 0, 1, 0.85, 0.9), 11, 0.26);
    rock(new THREE.OctahedronGeometry(0.26, 0), mat(0.36, 0.1, 0.14, 0.3, 0.5, 0.2), 12, 0.18);
    rock(new THREE.OctahedronGeometry(0.16, 0), mat(0.08, 0.05, -0.44, 0.1, 1.2, 0.4), 13, 0.12);
  }
  return done(B);
}

// A pine long down, ten metres of it along x: the trunk a little off the ground at the root
// end and thin where its top broke away, the root plate torn up and stood on edge with its
// roots out past the rim, a few stubs of branches, moss along its upper side.
function fallenPine() {
  const B = new Builder(), S = 6, R = rng(105);
  const hoop = (x, y, r) => Array.from({ length: S }, (_, k) => { const a = (k / S) * Math.PI * 2 + 0.3; return [x, y + Math.sin(a) * r, Math.cos(a) * r * 1.05]; });
  const line = [[-5, 0.6, 0.5], [-2, 0.5, 0.42], [1.5, 0.38, 0.32], [5, 0.22, 0.18]];
  for (let i = 0; i < line.length - 1; i++) {
    const lo = hoop(...line[i]), hi = hoop(...line[i + 1]), mid = [(line[i][0] + line[i + 1][0]) / 2, (line[i][1] + line[i + 1][1]) / 2, 0];
    for (let k = 0; k < S; k++) { const k1 = (k + 1) % S; facing(B, mid, lo[k], hi[k], hi[k1], BARK); facing(B, mid, lo[k], hi[k1], lo[k1], BARK); }
  }
  weather(B, 0, (up, y, r) => (up > 0.4 ? (r < 0.5 ? C.moss : r < 0.8 ? C.sea : C.teal) : up < -0.3 ? C.char : r < 0.5 ? BARK : C.soot), 103);
  // where the top broke off: pale splintered wood
  const end = hoop(5, 0.22, 0.18);
  for (let k = 0; k < S; k++) facing(B, [4, 0.22, 0], end[k], [5.35, 0.25, 0.02], end[(k + 1) % S], k % 2 ? C.pale : C.grey);
  // the root plate: earth and stones on its face, dark behind
  const rim = Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * Math.PI * 2, r = 0.7 + R() * 0.35; return [-5.05 + (R() - 0.5) * 0.25, 0.6 + Math.sin(a) * r, Math.cos(a) * r]; });
  for (let k = 0; k < 7; k++) {
    facing(B, [-4, 0.6, 0], rim[k], [-5.3, 0.6, 0], rim[(k + 1) % 7], [C.earth, C.soot, C.char, C.earth, C.slate][k % 5]);
    facing(B, [-6, 0.6, 0], rim[k], [-4.85, 0.6, 0], rim[(k + 1) % 7], k % 2 ? C.char : C.soot);
  }
  for (const k of [0, 2, 3, 5]) { const p = rim[k]; bough(B, p, [p[0] - 0.4, 0.6 + (p[1] - 0.6) * 1.55, p[2] * 1.55], 0.09, 0, 3, C.soot); }
  // the stubs of its branches
  for (const [x, a, len] of [[-2.6, 1.2, 0.9], [-0.8, 2.3, 0.6], [0.9, 0.7, 1.1], [2.4, 1.9, 0.7], [3.7, 1.1, 0.5]]) {
    const t = (x + 5) / 10, y = 0.6 - 0.38 * t, r = 0.5 - 0.32 * t, dy = Math.sin(a), dz = Math.cos(a);
    bough(B, [x, y + dy * r * 0.6, dz * r * 0.6], [x + 0.25, y + dy * (r + len), dz * (r + len)], 0.09, 0, 3, (k) => (k ? C.grey : C.pale));
  }
  return done(B);
}

// A pylon of the old machines' line, forty-two metres: a three-sided mast of dark courses
// narrowing to a top cut on the slant, on a low three-sided foot; near the top a plain bar
// through it, far longer to one side than the other, a weight hung from each end, and a
// short bar under it set square to the first. Nothing on it says what it carried.
function pylon() {
  const B = new Builder();
  const three = (y, r, turn = 0.2) => ring(0, y, 0, r, 3, turn);
  const top = three(41, 0.72).map((p, k) => [p[0], 41 + [1, 0.1, -0.5][k], p[2]]);
  skin(B, [three(-1.5, 1.5), three(13, 1.25), three(13.3, 1.18), three(27, 0.98), three(27.3, 0.92), top], (i, k) => (i % 2 ? C.black : [C.char, C.soot, C.black][(i / 2 + k) % 3]));
  facing(B, [0, 30, 0], top[0], top[1], top[2], C.slate);
  B.box(11.5, 0.9, 0.8, mat(1.9, 35, 0, 0, 0, 0.012), C.char);
  B.box(0.45, 2.8, 0.45, mat(7.2, 33.5, 0), C.black);
  B.box(0.45, 1.7, 0.45, mat(-3.4, 33.9, 0), C.black);
  B.box(0.5, 0.5, 4.6, mat(0, 30.6, 0.5), C.soot);
  const foot = three(0.5, 2.3, 1.25);
  skin(B, [three(-1.5, 2.7, 1.25), foot], (i, k) => (k ? C.slate : C.stone));
  facing(B, [0, -5, 0], foot[0], foot[1], foot[2], C.stone);
  // rime on what faces the sky up there; moss on the foot
  weather(B, 0, (up, y, r) => (up < 0.6 ? null : y < 2 ? (r < 0.6 ? C.moss : C.sea) : r < 0.6 ? C.blue : C.stone), 121);
  return done(B);
}

// The same, down: twenty metres of it along x, broken in two where it struck and half sunk
// in the ground, the far length skewed and going under; its bar torn off and standing out
// of the earth beside it, one weight lying loose. Moss on what faces the sky.
function fallenPylon() {
  const B = new Builder(), flat = -Math.PI / 2; // one face down
  const shade = (k) => [C.char, C.soot, C.black][k];
  let ends = bough(B, [-10, 0.45, 0], [1.2, -0.05, 0.3], 1.3, 1.05, 3, shade, flat);
  close(B, [0, 0, 0], ends[0], C.black);
  close(B, [-5, 0, 0], ends[1], C.black);
  ends = bough(B, [3.2, 0.1, 0.9], [10, -0.55, 2.6], 1.0, 0.8, 3, shade, flat + 0.5);
  close(B, [7, 0, 2], ends[0], C.black);
  close(B, [5, 0, 1], ends[1], C.black);
  B.box(0.7, 0.7, 8, mat(6.4, 1.5, -1.7, 0.95, 0.4, 0), C.char);
  B.box(2.4, 0.45, 0.45, mat(-3, 0.12, 2.3, 0, 0.7, 0.1), C.black);
  weather(B, 0, (up, y, r) => (up < 0.45 ? null : r < 0.5 ? C.moss : r < 0.7 ? C.sea : r < 0.85 ? C.slate : null), 131);
  return done(B);
}

// A machine of the old works, dead where it stopped, five metres to the top of it: a canted
// block of a body sunk in the ground, a tall slab at its back, a drum on its side, an arm
// up and out ending in a block, a dark socket on its face where something looked out, a
// plate fallen off it. Moss and rime on top, stains low down.
function machine() {
  const B = new Builder();
  B.box(2.8, 2.3, 2.2, mat(0, 0.75, 0, -0.05, 0.1, 0.09), C.slate);
  B.box(0.55, 4.9, 1.7, mat(-1.0, 2.5, -0.1, 0, 0.1, 0.1), C.soot);
  B.cyl(0.85, 0.85, 1.9, 6, mat(1.55, 0.35, 0.2, Math.PI / 2, 0.25, 0), C.teal);
  B.box(3.3, 0.36, 0.36, mat(0.9, 2.9, -0.5, 0, 0.25, 0.55), C.char);
  B.box(0.7, 0.9, 0.7, mat(2.2, 3.5, -0.85, 0.2, 0.25, 0.3), C.soot);
  weather(B, 0, (up, y, r) => (up > 0.6 ? (r < 0.45 ? C.moss : r < 0.6 ? C.sea : r < 0.8 ? C.blue : null) : up > -0.3 && y < 0.8 && r < 0.5 ? C.char : null), 141);
  B.box(1.1, 0.8, 0.08, mat(0.15, 1.25, 1.12, -0.05, 0.1, 0.09), C.black);
  B.box(1.5, 0.08, 1.1, mat(-0.3, 0.28, 1.9, 0.5, -0.3, 0), C.stone);
  return done(B);
}

// An old lamp, still lit: a thin dark post on a stone, a little bent, a collar and a low
// roof, and between them the light (the core and the air round it are their own parts,
// unlit and steady).
function lamp() {
  const B = new Builder();
  lump(B, 0, 0.05, 0, 0.2, 0.12, 0.17, 0.4, 111, (up, r) => (up > 0.3 ? (r < 0.5 ? C.moss : C.stone) : C.slate), 0.3, true);
  stem(B, [[0, 0, 0], [0.014, 0.55, 0.008], [0, 1.02, 0]], (t) => 0.06 - 0.02 * t, 4, (i, k) => (k % 2 ? C.char : C.black), 0.3);
  B.box(0.26, 0.05, 0.26, mat(0, 1.035, 0), C.soot);
  const n = count(B);
  B.cone(0.21, 0.13, 4, mat(0, 1.385, 0, 0, Math.PI / 4, 0), C.char);
  weather(B, n, (up, y, r) => (up > 0.3 && r < 0.5 ? C.blue : null), 151);
  return done(B);
}

let made = null;
// { boulders: [three shapes], fallenPine, pylon, fallenPylon, machine, lamp, lampCore, lampAir }
export function wildGeometries() {
  if (!made) {
    made = {
      boulders: [boulder(0), boulder(1), boulder(2)],
      fallenPine: fallenPine(), pylon: pylon(), fallenPylon: fallenPylon(), machine: machine(), lamp: lamp(),
      lampCore: new THREE.BoxGeometry(0.15, 0.25, 0.15).translate(0, 1.185, 0),
      lampAir: new THREE.IcosahedronGeometry(0.36, 0).translate(0, 1.19, 0),
    };
  }
  return made;
}
