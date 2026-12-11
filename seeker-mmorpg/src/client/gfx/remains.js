import * as THREE from 'three';
import { Builder, mat, roughen } from './build.js';
import { C, rng, rgb, tri, skin, ring, lump } from './standins.js';
import { facing, bough } from './trees.js';
import { count, weather, done, close } from './wild.js';

// What is left of things, out in the wild: the bones of a great beast long dead, a rib to a
// tile and its skull at the end of them; a camp fire gone cold; a shelter left to fall; a
// tower of the old works, broken off; and a lone old pine with cloth tied in it. Made in the
// manner of gfx/wild.js, a few dozen to a couple of hundred flat facets each, in metres as
// they stand (gfx/models.js places them). Each is made once.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
// A thin face seen from both sides (cloth, a hide).
function both(B, a, b, c, color) { tri(B, a, b, c, color); tri(B, a, c, b, color); }

// A bone along a curve of points, its rings square to the curve: rad(t) gives [thin, wide],
// thin in the plane the curve bends in and wide across it (a rib is a flat band). Closed at
// its tip; returns the ring there, for a break. color: (segment, side) -> hex.
function bone(B, pts, rad, sides, color, shut = true) {
  const n = pts.length, rings = [];
  for (let i = 0; i < n; i++) {
    const t = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    let u = cross(t, [0, 0, 1]);
    u = Math.hypot(...u) < 1e-3 ? [1, 0, 0] : unit(u);
    const v = unit(cross(u, t)), [r0, r1] = rad(i / (n - 1)), p = pts[i];
    rings.push(Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2 + 0.3, c = Math.cos(a) * r0, s = Math.sin(a) * r1;
      return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
    }));
  }
  for (let i = 0; i < n - 1; i++) {
    const m = mid(pts[i], pts[i + 1]), lo = rings[i], hi = rings[i + 1];
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides, c = color(i, k);
      facing(B, m, lo[k], hi[k], hi[k1], c);
      facing(B, m, lo[k], hi[k1], lo[k1], c);
    }
  }
  if (shut) close(B, pts[n - 2], rings[n - 1], color(n - 2, 0));
  return rings[n - 1];
}

// Old bone in the weather: lichen and snow where it faces the sky, pale on its sides, grey
// and stained low down where the wet stands, blue-grey under.
const BONE = (up, y, r) => (up > 0.55 ? (r < 0.25 ? C.moss : r < 0.42 ? C.sage : r < 0.7 ? C.white : C.snow)
  : up < -0.45 ? (r < 0.5 ? C.blue : C.grey)
  : y < 0.6 ? (r < 0.5 ? C.stone : C.grey) : y < 1.7 ? (r < 0.35 ? C.grey : r < 0.5 ? C.mist : C.pale)
  : r < 0.1 ? C.mist : r < 0.55 ? C.snow : C.pale);

// One pair of ribs of a beast long dead, standing out of the ground over where its spine
// lies: two curved bones six and a half metres high, their feet near six metres apart
// across x, bending in over the middle, their tips not meeting, swept back a little along
// +z (toward the tail); a vertebra half sunk between their feet. Form 1 has its right rib
// snapped at two thirds, the broken end splintered and the rest of it lying at its foot.
function rib(form) {
  const B = new Builder();
  const side = (sgn, b, end, seed) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const s = i / 8, th = -0.15 + (end + 0.15) * s;
      pts.push([sgn * 2.85 * Math.cos(th), b * Math.sin(th), 0.6 * s * s * (end / 1.3)]);
    }
    const n = count(B);
    const tip = bone(B, pts, (t) => [0.2 - 0.07 * t, 0.4 - 0.15 * t], 6, () => C.snow, end > 1);
    weather(B, n, BONE, seed);
    return { tip, pts };
  };
  side(-1, 6.5, 1.32, 201);
  if (form === 0) side(1, 6.3, 1.26, 202);
  else {
    // the break: pale splinters round a raw end
    const { tip, pts } = side(1, 6.3, 0.72, 203), end = pts[pts.length - 1], d = unit(sub(end, pts[pts.length - 2]));
    for (let k = 0; k < tip.length; k++) {
      const out = [end[0] + d[0] * (0.1 + 0.25 * (k % 3 === 0)), end[1] + d[1] * (0.1 + 0.25 * (k % 3 === 0)), end[2] + d[2] * 0.2];
      facing(B, pts[pts.length - 2], tip[k], out, tip[(k + 1) % tip.length], k % 2 ? C.white : C.pale);
    }
    // what broke off, lying on its side at the foot, half in the ground
    const n = count(B), lie = [];
    for (let i = 0; i <= 5; i++) { const s = i / 5; lie.push([2.3 + 1.6 * s, 0.05 + 0.08 * Math.sin(s * 3), 0.25 + 0.6 * s - 0.25 * s * s]); }
    bone(B, lie, (t) => [0.15 - 0.05 * t, 0.3 - 0.1 * t], 5, () => C.snow);
    weather(B, n, BONE, 204);
  }
  // the vertebra between their feet, and the stub of its spine standing from it
  lump(B, 0, 0.02, 0, 0.55, 0.32, 0.42, 0.4, 205 + form, (up, r) => (up > 0.4 ? (r < 0.4 ? C.moss : C.snow) : up > -0.2 ? (r < 0.5 ? C.pale : C.grey) : C.stone), 0.25);
  const n = count(B);
  bone(B, [[0, 0.2, 0], [0.03, 0.65, -0.12], [0.05, 1.05, -0.3]], (t) => [0.07 - 0.03 * t, 0.2 - 0.08 * t], 4, () => C.pale);
  weather(B, n, BONE, 206);
  return done(B);
}

// The beast's skull, three and a half metres long along x, its snout to +x, sunk to the
// cheeks in the ground: a high domed back, the eyes' two empty sockets where it narrows,
// a long snout with a dark nostril slit and a row of pale teeth along its lip, and the long
// lower jaw fallen from it, lying a little askew under the snout.
function skull() {
  const B = new Builder(), S = 8, phase = Math.PI / 8;
  // [x, centre's height, half width, half height]
  const line = [[-1.7, 0.85, 0.35, 0.4], [-1.42, 0.95, 0.9, 1.0], [-0.75, 1.0, 1.15, 1.2], [-0.05, 0.9, 1.0, 1.02], [0.5, 0.76, 0.72, 0.72], [1.2, 0.58, 0.48, 0.46], [1.8, 0.44, 0.32, 0.3]];
  const hoop = ([x, y, w, h]) => Array.from({ length: S }, (_, k) => { const a = phase + (k / S) * Math.PI * 2; return [x, y + Math.sin(a) * h, Math.cos(a) * w]; });
  const rings = line.map(hoop);
  for (let i = 0; i < rings.length - 1; i++) {
    const m = [(line[i][0] + line[i + 1][0]) / 2, (line[i][1] + line[i + 1][1]) / 2, 0], lo = rings[i], hi = rings[i + 1];
    for (let k = 0; k < S; k++) {
      // the sockets (on each side, high, where the skull narrows) and the nostril slit
      const hole = (i === 3 && (k === 0 || k === 2)) || (i === 5 && k === 1);
      const c = hole ? C.black : C.snow, k1 = (k + 1) % S;
      facing(B, m, lo[k], hi[k], hi[k1], c);
      facing(B, m, lo[k], hi[k1], lo[k1], c);
    }
  }
  close(B, [-1.2, 0.9, 0], rings[0], C.snow);
  const snout = rings[rings.length - 1];
  for (let k = 0; k < S; k++) facing(B, [1.6, 0.44, 0], snout[k], [2.02, 0.4, 0], snout[(k + 1) % S], C.snow);
  weather(B, 0, BONE, 211);
  // redo the holes dark, which the weather painted over
  const p = B.pos, col = B.col, DARK = rgb(C.black);
  for (let i = 0; i < p.length; i += 9) {
    const x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
    const socket = x > -0.05 && x < 0.5 && y > 1.15 && Math.abs(z) > 0.45, slit = x > 1.2 && x < 1.8 && Math.abs(z) < 0.25 && y > 0.6;
    if (socket || slit) for (let k = 0; k < 9; k++) col[i + k] = DARK[k % 3];
  }
  // the brows over the sockets
  for (const z of [-0.8, 0.8]) lump(B, 0.25, 1.62, z, 0.5, 0.18, 0.26, 0.1, z > 0 ? 212 : 214, (up, r) => (up > 0.3 ? (r < 0.4 ? C.sage : C.white) : C.pale), 0.2, true);
  // teeth along the snout's lip, a few gone
  for (let j = 0; j < 7; j++) {
    if (j === 2 || j === 5) continue;
    const x = 0.55 + j * 0.2, t = (x - 0.5) / 1.3, w = 0.68 - 0.36 * t, y = 0.72 - 0.3 * t - 0.3;
    for (const z of [-w * 0.86, w * 0.86]) bough(B, [x, y + 0.08, z], [x + 0.04, y - 0.22, z * 0.95], 0.06, 0, 3, (k) => (k ? C.white : C.snow));
  }
  // the lower jaw, fallen: its two long bones meeting under the snout's tip
  const n = count(B);
  for (const z of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 5; i++) { const s = i / 5; pts.push([-0.7 + 2.85 * s, 0.22 + 0.25 * Math.sin(s * Math.PI) * (1 - s), 0.25 + z * (0.88 - 0.72 * s)]); }
    bone(B, pts, (t) => [0.3 - 0.12 * t, 0.12 - 0.03 * t], 5, () => C.snow);
  }
  weather(B, n, BONE, 213);
  return done(B);
}

// A camp fire long cold, a metre and a third across: a ring of eight stones blackened on
// their inner sides, a low bed of grey ash, sticks burnt to charcoal lying across it and one
// still leant up, a stick nobody burnt beside it, rime on top of the stones.
function coldFire() {
  const B = new Builder();
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.3 * Math.sin(i * 2.3), r = 0.52 + 0.05 * Math.sin(i * 1.7), s = 0.12 + 0.05 * ((i * 5) % 3) / 2;
    lump(B, Math.cos(a) * r, 0.05, Math.sin(a) * r, s * 1.25, s * 0.8, s, a, 220 + i,
      (up, rr) => (up > 0.45 ? (rr < 0.15 ? C.snow : rr < 0.5 ? C.stone : C.slate) : up > -0.3 ? (rr < 0.45 ? C.soot : rr < 0.75 ? C.char : C.slate) : C.black), 0.3);
  }
  // the ash: a low mound, pale and grey, soot at its rim
  const rim = ring(0, 0.02, 0, 0.44, 7, 0.2, (k) => 0.12 * Math.sin(k * 2.1)), top = ring(0.03, 0.08, -0.02, 0.22, 7, 0.5);
  skin(B, [rim, top], (i, k) => (k % 3 === 0 ? C.soot : k % 2 ? C.grey : C.stone));
  for (let k = 0; k < 7; k++) facing(B, [0, -0.5, 0], top[k], [0.02, 0.1, 0], top[(k + 1) % 7], k % 2 ? C.pale : C.grey);
  // the sticks, burnt through: black, with grey ash on their ends
  const charred = (k) => (k ? C.black : C.char);
  for (const [a, b, r] of [[[-0.38, 0.06, -0.12], [0.3, 0.1, 0.16], 0.045], [[0.05, 0.05, -0.36], [-0.12, 0.12, 0.3], 0.04], [[0.3, 0.05, -0.25], [-0.05, 0.11, 0.05], 0.035], [[-0.25, 0.05, 0.28], [0.05, 0.38, 0.02], 0.04]]) {
    const ends = bough(B, a, b, r, r * 0.7, 4, charred);
    close(B, mid(a, b), ends[1], C.grey);
  }
  // one not burnt, dropped beside it, grey with the weather
  bough(B, [0.62, 0.03, 0.42], [1.05, 0.04, -0.05], 0.035, 0.025, 4, (k) => (k % 2 ? C.grey : C.stone));
  return done(B);
}

// A shelter left to fall, three metres along x and two high: two forked poles stood up
// along its front (+z), the right one sunk and leaning out, so the ridge pole across their
// forks slopes down that way; sticks leant from the ridge back to the ground behind it, a
// few gone; over the left of them a hide, torn and holed, held down at its foot by stones,
// a flap of it hanging off the ridge. Grey with the weather.
function leanTo() {
  const B = new Builder(), R = rng(231);
  const wood = (k) => [C.grey, C.stone, C.pale, C.stone][k % 4];
  const ridgeY = (x) => 1.9 - 0.5 * Math.max(0, (x + 1.5) / 3.2);
  // the forked poles
  for (const [x0, top, lean] of [[-1.4, 1.9, 0], [1.45, 1.45, 0.25]]) {
    const foot = [x0, -0.05, 0.5], head = [x0 + lean, top, 0.52];
    bough(B, foot, head, 0.09, 0.07, 4, wood);
    const fork = [head[0] - 0.05 + lean * 0.2, head[1] - 0.3, 0.5];
    bough(B, fork, [fork[0] + 0.25 + lean * 0.3, fork[1] + 0.45, 0.48], 0.04, 0.02, 3, wood);
    bough(B, fork, [fork[0] - 0.2, fork[1] + 0.42, 0.53], 0.035, 0.02, 3, wood);
  }
  // the ridge, running past its forks
  bough(B, [-1.75, ridgeY(-1.75) + 0.04, 0.5], [1.85, ridgeY(1.85) + 0.02, 0.52], 0.06, 0.045, 4, wood);
  // the sticks leant on it, from the ridge down to the ground behind
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue;
    const x = -1.5 + i * 0.4 + (R() - 0.5) * 0.15;
    bough(B, [x, ridgeY(x) + 0.08, 0.56], [x + (R() - 0.5) * 0.3, -0.05, -1.25 - R() * 0.2], 0.05, 0.04, 3, wood);
  }
  // one fallen, lying in front
  bough(B, [0.7, 0.04, 0.9], [2.2, 0.05, 0.1], 0.05, 0.04, 3, wood);
  // the hide over the left of it: a grid between the ridge and the ground, a few holes torn
  // in it and its foot ragged; dark earth inside, pale straw outside where the weather is
  const hole = new Set(['3,1', '4,2']), cols = 5, rows = 3;
  const at = (c, r) => {
    const x = -1.4 + c * 0.42, v = r / rows * (r === rows ? 0.78 + 0.22 * Math.sin(c * 2.7) ** 2 : 1), sag = 0.07 * Math.sin(v * Math.PI);
    return [x, (ridgeY(x) + 0.12) * (1 - v) + 0.03 * v - sag, 0.58 * (1 - v) - 1.27 * v - sag * 0.5];
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (hole.has(c + ',' + r)) continue;
    const a = at(c, r), b = at(c + 1, r), d = at(c, r + 1), e = at(c + 1, r + 1), out = (r + c) % 3 ? C.straw : C.earth;
    tri(B, a, d, b, out); tri(B, b, d, e, out);
    tri(B, a, b, d, C.earth); tri(B, b, e, d, C.soot);
  }
  // the flap off the ridge, hanging
  const f0 = at(cols, 0), f1 = [f0[0] + 0.35, ridgeY(f0[0]) + 0.1, 0.6];
  both(B, f0, f1, [f0[0] + 0.3, f0[1] - 0.95, 0.75], C.straw);
  both(B, f0, [f0[0] + 0.3, f0[1] - 0.95, 0.75], [f0[0] + 0.05, f0[1] - 0.6, 0.7], C.earth);
  // stones on its foot
  for (let c = 0; c < 4; c++) { const p = at(c + 0.5, rows); lump(B, p[0], 0.04, p[2] - 0.05, 0.16, 0.11, 0.14, c, 232 + c, (up) => (up > 0.3 ? C.grey : C.slate), 0.3, true); }
  weather(B, 0, (up, y, r) => (up > 0.7 && r < 0.25 ? C.snow : up > 0.5 && r < 0.4 ? C.moss : null), 233);
  return done(B);
}

// A tower of the old works, its foot four metres across, broken off between fifteen and
// nineteen metres up: a square shaft of dark panels narrowing as it rises, banded every four
// and a half metres, on a broad low foot; its top a jagged hollow edge with a beam bent out
// of it, two slits high up and a dark door half buried at its foot, its fallen pieces about
// it. Rime and moss on all that faces the sky. (lit: one of the slits up there, its cold
// light a part of its own; the tower is the same.)
const SQ = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
// (and with a point between each two, for the broken top, which needs more of them)
const SQ2 = SQ.flatMap(([a, b], k) => [[a, b], [(a + SQ[(k + 1) % 8][0]) / 2, (b + SQ[(k + 1) % 8][1]) / 2]]);
const square = (y, hw, hs = null, sq = hs ? SQ2 : SQ) => sq.map(([a, b], k) => [a * hw, hs ? hs[k] : y, b * hw]);
const wide = (y) => 2.1 - 0.034 * y; // the shaft's half width
function tower() {
  const B = new Builder();
  const panel = (i, k) => (k === 3 && i === 2 ? C.slate : k % 2 ? C.char : i % 2 ? C.soot : C.black);
  // the foot
  skin(B, [square(-1.2, 2.9), square(0.6, 2.7), square(0.9, wide(0.9))], (i, k) => (i ? C.slate : k % 2 ? C.stone : C.slate));
  // the shaft, broken: each point of its top at its own height
  const jag = [17.2, 18.6, 20.4, 18.1, 16.9, 17.8, 16.2, 16.8, 15.6, 14.9, 15.3, 14.8, 16.1, 15.4, 16.6, 17.9];
  const top = square(0, wide(17), jag);
  skin(B, [square(0.9, wide(0.9)), square(5, wide(5)), square(9.5, wide(9.5)), square(14, wide(14))], panel);
  skin(B, [square(14, wide(14), null, SQ2), top], (i, k) => panel(3, k >> 1));
  // the bands round it, standing out a hand
  for (const y of [5, 9.5, 14]) { const w = wide(y) + 0.1; skin(B, [square(y - 0.2, wide(y - 0.2)), square(y - 0.2, w), square(y + 0.2, w), square(y + 0.2, wide(y + 0.2))], () => C.black); }
  // the broken edge: the wall's thickness, and the dark hollow inside
  const inner = square(0, wide(17) - 0.35, jag.map((h) => h - 0.08));
  for (let k = 0; k < 16; k++) {
    const k1 = (k + 1) % 16, m = [(top[k][0] + top[k1][0]) * 0.46, Math.min(jag[k], jag[k1]) - 1.5, (top[k][2] + top[k1][2]) * 0.46];
    facing(B, m, top[k], top[k1], inner[k1], C.slate);
    facing(B, m, top[k], inner[k1], inner[k], C.slate);
  }
  const floor = square(13.5, wide(17) - 0.35, null, SQ2);
  skin(B, [[...floor].reverse(), [...inner].reverse()], () => C.black);
  for (let k = 0; k < 16; k++) facing(B, [0, 12, 0], [0, 13.5, 0], floor[k], floor[(k + 1) % 16], C.black);
  // a beam of its frame, bent out over the edge
  B.box(0.24, 3.2, 0.24, mat(1.3, 19.2, 0.9, 0.35, 0, -0.45), C.char);
  B.box(0.06, 1.6, 0.9, mat(wide(18) + 0.1, 18.3, -0.6, 0, 0, -0.18), C.soot);
  // the slits, and the door
  B.box(0.14, 1.5, 0.24, mat(wide(12.5) + 0.02, 12.5, 0.55, 0, 0, 0.034), C.black);
  B.box(0.24, 1.3, 0.14, mat(-0.6, 14.4, -wide(14.4) - 0.02, 0.034, 0, 0), C.black);
  B.box(1.2, 1.8, 0.14, mat(0.2, 1.2, wide(1.2) + 0.03, -0.034, 0, 0), C.black);
  // what has fallen from it: blocks and a plate of its panelling
  const R = rng(241);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + R() * 0.5, d = 2.8 + R() * 1.6, s = 0.25 + R() * 0.45;
    B.add(roughen(new THREE.BoxGeometry(s * 1.6, s, s * 1.1), 0.08, 242 + i), mat(Math.cos(a) * d, s * 0.25, Math.sin(a) * d, R() * 0.6, R() * 3, R() * 0.5), i % 2 ? C.soot : C.char);
  }
  B.box(2.0, 0.12, 1.3, mat(2.3, 0.6, 1.6, 0.15, 0.5, 0.55), C.soot);
  weather(B, 0, (up, y, r) => (up > 0.5 ? (y < 2 ? (r < 0.6 ? C.moss : C.sea) : r < 0.45 ? C.blue : r < 0.7 ? C.stone : C.pale)
    : up > -0.3 && y < 1.2 && r < 0.6 ? (r < 0.3 ? C.char : C.teal) : null), 243);
  return done(B);
}

// The pine's cloth, in metres, for the old pine of gfx/trees.js drawn about thirty metres
// high with its trunk some seventy centimetres through at a man's height: four dead limbs
// low on the trunk, two to five metres up and broken short, and strips of pale cloth tied
// along them and hanging, some long and some short, drifting a little one way; a band tied
// round the trunk itself; a few stones and one pale one laid at its foot. glowing: just the
// three strips that hold a faint light of their own.
function tiedCloth(glowing) {
  const B = new Builder(), R = rng(251);
  const limbs = [[2.7, 0.4, 1.9, 0.12], [3.5, 2.5, 1.6, 0.25], [4.2, 4.3, 2.1, 0.08], [4.8, 1.4, 1.4, 0.3]];
  let n = 0;
  const strip = (p, len, w, c, show = true) => {
    // three rows of points down it, twisting and drifting as it hangs
    const turn = R() * 3, drift = 0.12 + R() * 0.12;
    if (!show) return;
    const row = (t) => { const a = turn + t * 1.2, y = p[1] - len * t, dx = drift * t * t + 0.04 * Math.sin(t * 5); return [[p[0] + dx + Math.cos(a) * w, y, p[2] + Math.sin(a) * w + dx * 0.4], [p[0] + dx - Math.cos(a) * w, y - 0.04, p[2] - Math.sin(a) * w + dx * 0.4]]; };
    const rows = [row(0), row(0.5), row(1)];
    for (let i = 0; i < 2; i++) {
      const [a, b] = rows[i], [d, e] = rows[i + 1], col = i ? c[1] : c[0];
      both(B, a, b, d, col); both(B, b, e, d, col);
    }
  };
  const PALE = [[C.white, C.snow], [C.snow, C.pale], [C.snow, C.snow], [C.pale, C.mist], [C.white, C.white]];
  for (const [y, a, len, tilt] of limbs) {
    const dx = Math.cos(a), dz = Math.sin(a), p0 = [dx * 0.4, y, dz * 0.4], p1 = [dx * len, y + tilt * len, dz * len];
    if (!glowing) bough(B, p0, p1, 0.09, 0.03, 4, (k) => (k % 2 ? C.grey : C.pale));
    for (let t = 0.3; t < 0.98; t += 0.12 + R() * 0.08) {
      const p = [dx * (0.4 + (len - 0.4) * t), y + tilt * (len - 0.4) * t - 0.04, dz * (0.4 + (len - 0.4) * t)];
      n++;
      strip(p, 0.8 + R() * 1.1, 0.08 + R() * 0.06, PALE[n % PALE.length], (n === 4 || n === 9 || n === 15) === glowing);
    }
  }
  if (glowing) return done(B);
  // the band round the trunk, and its loose ends
  const band = (y, r) => ring(0, y, 0, r, 7, 0.2);
  skin(B, [band(1.75, 0.79), band(1.95, 0.78)], (i, k) => (k % 2 ? C.snow : C.white));
  strip([0.72, 1.85, 0.36], 0.7, 0.05, [C.snow, C.pale]);
  strip([0.78, 1.82, 0.2], 0.5, 0.045, [C.white, C.snow]);
  // the stones at its foot
  for (let i = 0; i < 3; i++) lump(B, 1.15 + 0.22 * i, 0.08, -0.5 + 0.3 * i, 0.2 - 0.03 * i, 0.12, 0.17, i, 255 + i, (up) => (up > 0.3 ? C.grey : C.slate), 0.3, true);
  lump(B, 1.4, 0.2, -0.1, 0.12, 0.2, 0.08, 0.4, 259, (up) => (up > 0 ? C.white : C.snow), 0.2, true);
  return done(B);
}

let made = null;
// { ribs: [whole, broken], skull, coldFire, leanTo, tower, clothes, clothLight }
export function remainsGeometries() {
  if (!made) {
    made = {
      ribs: [rib(0), rib(1)], skull: skull(), coldFire: coldFire(), leanTo: leanTo(), tower: tower(),
      towerLight: new THREE.BoxGeometry(0.14, 0.9, 0.1).translate(-0.6, 14.4, -wide(14.4) - 0.07),
      cloth: tiedCloth(false), clothLight: tiedCloth(true),
    };
  }
  return made;
}
