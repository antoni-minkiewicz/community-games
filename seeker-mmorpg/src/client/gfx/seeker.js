import * as THREE from 'three';
import { figureMaterial } from './materials.js';
import { Builder, mat } from './build.js';

// The Seeker: a lone explorer in a long, weathered, sand-gold cloak and a pointed cowl
// with nothing inside but darkness and one white glint of the visor, as in The Seeker's
// own sprites. The only yellowish thing in view. A small rig (hips, chest, head, arms,
// legs, the cloak's panels) posed on the 12 fps grid.
// Copied from Low Pass (lowpass/src/ship/seeker.js), whose geometry and poses were adapted
// from Soundings (TheSeekerGame/community-games, soundings/src/actors/player.js), MIT OR
// Apache-2.0. Changed here: a choice of cloth (others wear the Codex's neutral figure),
// this game's material, and poses for picking, for a hop and for a fight.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
export function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

// The cloth: the Seeker's gold, or the Codex's neutral figure for everyone else.
export const GOLD = { cloth: 0xb9a87b, shadow: 0x6b6258, sheen: 0xd6c79a };
export const NEUTRAL = { cloth: 0x7e8991, shadow: 0x282e3c, sheen: 0xc2c9c9 };
// The gold in three weathers, for the look you choose. All three stay in the gold's own
// family (toward its shadow #6B6258 or its sheen), never another hue.
export const CLOAKS = {
  new: { cloth: mixHex(0xb9a87b, 0xd6c79a, 0.3), shadow: 0x6b6258, sheen: 0xe2d6ae },
  worn: GOLD,
  faded: { cloth: mixHex(0xb9a87b, 0x8a8170, 0.35), shadow: 0x5e574f, sheen: 0xc9bd98 },
};
const VOID = 0x0f0e16;
const HIP = 0.86;
const THIGH = 0.43, SHIN = 0.39;
const SHOULDER = 0.42;
const UPPER = 0.28, FORE = 0.3;     // shoulder to elbow, elbow to the hand's grip

let CLOTH, FOLD, DEEP, SHADE, SHEEN;
function wear(c) {
  CLOTH = c.cloth; FOLD = mixHex(c.cloth, c.shadow, 0.3); DEEP = mixHex(c.cloth, c.shadow, 0.62); SHADE = c.shadow; SHEEN = c.sheen;
}
const SUIT = 0x22272e, PLATE = 0x3a434d, PLATE_HI = 0x5d6b78, VISOR = 0x9fe3ec, CORE = 0x91cbde;
const COAT = 0x26292f, COAT2 = 0x33373e, GLOVE = 0x8f979c, LINING = 0x4a4540;

function revolve(b, prof, seg, o = {}) {
  const phi0 = o.phi0 ?? 0, phi1 = o.phi1 ?? TAU;
  const g = new THREE.BufferGeometry();
  const pos = [], crease = [];
  const ymin = prof[0][1], ymax = prof[prof.length - 1][1];
  const v = (i, j) => {
    const phi = phi0 + ((phi1 - phi0) * i) / seg;
    const [r0, y0] = prof[j];
    const fm = o.foldMask ? o.foldMask(y0) : 1;
    const n = o.folds || 0;
    const f = n ? Math.sin(phi * n + (o.foldPhase || 0) + y0 * 2.3) * 0.62 + Math.sin(phi * n * 1.7 + 2.1 - y0 * 1.4) * 0.38 : 0;
    const r = r0 * (1 + (o.fold || 0) * f * fm);
    let y = y0;
    if (o.hem && j === 0) y += (Math.sin(phi * 5 + 1.3) * 0.6 + Math.sin(phi * 11 + 0.4) * 0.4) * o.hem;
    let p = [Math.sin(phi) * r, y, Math.cos(phi) * r];
    if (o.warp) p = o.warp(p[0], p[1], p[2]);
    v.c = f * fm;
    return p;
  };
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < prof.length - 1; j++) {
      const A = v(i, j), ca = v.c, B = v(i + 1, j), cb = v.c, D = v(i, j + 1), cd = v.c, C = v(i + 1, j + 1), cc = v.c;
      pos.push(...A, ...B, ...D, ...C, ...D, ...B);
      crease.push(ca, cb, cd, cc, cd, cb);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const col = typeof o.color === 'function' ? (x, y, z, i) => o.color(x, y, z, crease[i] || 0, (y - ymin) / (ymax - ymin || 1)) : o.color;
  b.add(g, o.matrix || null, col, o.emissive || 0, { smooth: o.smooth !== false, sway: o.sway, keep: o.keep, flat: o.flat });
}

function clothColor(base, fold, deep) {
  return (x, y, z, c, t) => (t < 0.06 ? deep : c < -0.5 ? fold : c > 0.62 ? mixHex(base, SHEEN, 0.18) : base);
}

function hoodGeometry() {
  const b = new Builder();
  const prof = [[0.182, -0.2], [0.192, -0.12], [0.195, -0.03], [0.188, 0.05], [0.17, 0.12], [0.14, 0.18], [0.1, 0.225], [0.055, 0.258], [0.0, 0.28]];
  const face = (x, y, z) => z > 0.045 && Math.abs(x) < 0.112 - Math.max(0, y - 0.07) * 0.7 && y > -0.16 && y < 0.13;
  revolve(b, prof, 20, {
    warp: (x, y, z) => {
      const k = clamp((y - 0.02) / 0.26, 0, 1);
      const ridge = 1 - 0.42 * Math.pow(k, 1.4);
      const brim = z > 0 ? 0.05 * clamp((y + 0.04) / 0.12, 0, 1) * clamp((0.24 - y) / 0.12, 0, 1) : 0;
      const fall = z < 0 && y < 0.06 ? 1.14 : 1;
      return [x * ridge * 0.9, y + Math.pow(k, 3) * 0.02 - Math.pow(k, 4) * 0.03, z * fall + brim - Math.pow(k, 1.8) * 0.24];
    },
    folds: 5, fold: 0.03, foldPhase: 1.1, foldMask: (y) => clamp((0.2 - Math.abs(y - 0.02)) / 0.2, 0, 1),
    color: (x, y, z, c) => (Math.abs(x) < 0.014 && y > 0.12 ? FOLD : c < -0.45 || (z < -0.13 && y < -0.02) ? FOLD : CLOTH),
    keep: (x, y, z) => !face(x, y, z),
  });
  b.sphere(0.16, 10, 8, mat(0, -0.01, -0.005, 0, 0, 0, 0.92, 1.05, 1.0), VOID);
  b.sphere(0.12, 10, 6, mat(0, -0.03, 0.06, 0, 0, 0, 0.9, 0.8, 0.62), 0x15181d);
  b.box(0.13, 0.022, 0.02, mat(0, 0.016, 0.138), 0x2e5d66, 0.6);
  b.box(0.042, 0.034, 0.022, mat(0.04, 0.016, 0.142), 0xffffff, 1.5);
  b.box(0.02, 0.016, 0.022, mat(-0.036, 0.016, 0.14), VISOR, 0.7);
  b.add(new THREE.TorusGeometry(0.12, 0.024, 5, 14), mat(0, -0.014, 0.153, -0.16, 0, 0, 0.94, 1.14, 1), LINING, 0, { smooth: true });
  return b.build();
}

function chestGeometry() {
  const b = new Builder();
  revolve(b, [[0.19, -0.02], [0.186, 0.1], [0.182, 0.26], [0.178, 0.4], [0.13, 0.46], [0.0, 0.48]], 14, {
    matrix: mat(0, 0, 0, 0, 0, 0, 1, 1, 0.8), color: (x, y, z) => (z > 0.13 && Math.abs(x) < 0.02 ? COAT2 : COAT),
  });
  for (let k = 0; k < 4; k++) {
    const y = 0.17 + k * 0.075;
    b.box(0.11, 0.022, 0.03, mat(0, y, 0.146, -0.06, 0, 0), FOLD);
    b.box(0.022, 0.028, 0.034, mat(0.012, y, 0.15, -0.06, 0, 0), SHADE);
  }
  b.cyl(0.1, 0.12, 0.1, 10, mat(0, 0.49, 0.0), COAT2);
  b.box(0.045, 0.022, 0.02, mat(0.045, 0.5, 0.105), CORE, 0.9);
  b.cyl(0.196, 0.2, 0.05, 14, mat(0, 0.045, 0, 0, 0, 0, 1, 1, 0.82), FOLD);
  b.cyl(0.188, 0.19, 0.035, 14, mat(0, 0.12, 0, 0, 0, 0, 1, 1, 0.82), DEEP);
  b.box(0.07, 0.05, 0.03, mat(0.0, 0.045, 0.165), PLATE_HI);
  b.box(0.034, 0.018, 0.032, mat(0.0, 0.045, 0.17), CORE, 1.0);
  for (const s of [-1, 1]) {
    b.cyl(0.032, 0.032, 0.11, 8, mat(s * 0.19, -0.02, 0.06), PLATE);
    b.cyl(0.034, 0.034, 0.025, 8, mat(s * 0.19, 0.04, 0.06), PLATE_HI);
  }
  return b.build();
}

function capeGeometry() {
  const b = new Builder();
  const prof = [[0.31, -0.8], [0.304, -0.62], [0.295, -0.42], [0.285, -0.24], [0.278, -0.12], [0.255, -0.03], [0.18, 0.03], [0.09, 0.055]];
  revolve(b, prof, 22, {
    phi0: 0.62, phi1: TAU - 0.62, folds: 8, fold: 0.04, foldMask: (y) => clamp(-(y + 0.12) / 0.4, 0, 1),
    warp: (x, y, z) => {
      const back = clamp(-z / 0.4, 0, 1);
      const lop = y < -0.2 ? ((-y - 0.2) / 0.6) * (0.04 * Math.max(0, x / 0.3)) : 0;
      return [x * 0.96, y - (y < -0.2 ? back * 0.12 * ((-y - 0.2) / 0.6) : 0) - lop, z * 0.84];
    },
    hem: 0.03,
    color: clothColor(CLOTH, FOLD, DEEP),
    sway: (x, y) => clamp(-y / 0.8, 0, 1),
  });
  return b.build();
}

function panelGeometry(phi0, phi1, len, flare) {
  const b = new Builder();
  const prof = [[0.225 + flare, -len], [0.222 + flare, -len * 0.9], [0.212 + flare * 0.5, -len * 0.5], [0.198, 0]];
  revolve(b, prof, Math.max(4, Math.round((phi1 - phi0) * 3.5)), {
    phi0, phi1, folds: 6, fold: 0.04, foldMask: (y) => Math.min(1, -y / (len * 0.6)),
    hem: 0.015,
    color: (x, y, z, c, t) => (t < 0.08 ? COAT2 : c < -0.5 ? 0x1d2025 : COAT),
    sway: (x, y) => clamp(-y / len, 0, 1) * 0.6,
  });
  return b.build();
}

function thighGeometry() {
  const b = new Builder();
  b.cyl(0.068, 0.058, THIGH, 8, mat(0, -THIGH / 2, 0), SUIT);
  b.cyl(0.07, 0.066, 0.03, 8, mat(0, -THIGH * 0.42, 0), FOLD);
  return b.build();
}
function shinGeometry() {
  const b = new Builder();
  b.cyl(0.056, 0.05, SHIN, 8, mat(0, -SHIN / 2, 0), SUIT);
  b.box(0.085, 0.085, 0.045, mat(0, -0.03, 0.048), PLATE);
  b.box(0.11, 0.15, 0.13, mat(0, -SHIN + 0.04, 0.0), 0x1a1e24);
  b.box(0.105, 0.085, 0.22, mat(0, -SHIN - 0.005, 0.04), 0x1a1e24);
  b.box(0.11, 0.03, 0.23, mat(0, -SHIN - 0.04, 0.04), PLATE_HI);
  b.box(0.012, 0.02, 0.11, mat(0.056, -SHIN + 0.0, 0.04), CORE, 0.9);
  return b.build();
}
function upperArmGeometry() {
  const b = new Builder();
  revolve(b, [[0.064, -0.29], [0.06, -0.15], [0.058, 0]], 9, { color: COAT });
  return b.build();
}
function foreArmGeometry(left) {
  const b = new Builder();
  revolve(b, [[0.07, -0.2], [0.065, -0.1], [0.06, 0]], 9, { color: COAT });
  b.cyl(0.072, 0.072, 0.035, 8, mat(0, -0.19, 0), FOLD);
  b.cyl(0.05, 0.047, 0.08, 8, mat(0, -0.24, 0), GLOVE);
  if (left) {
    b.box(0.07, 0.012, 0.05, mat(0, -0.235, 0.056), 0x101418);
    b.box(0.05, 0.014, 0.034, mat(0, -0.235, 0.06), CORE, 1.1);
  }
  b.sphere(0.044, 6, 4, mat(0, -0.3, 0.012, 0, 0, 0, 1, 1.15, 1.1), GLOVE);
  return b.build();
}

// Smoothed normals: the average of the faces meeting at each position (cloth shading).
export function smoothNormals(geo) {
  const p = geo.attributes.position;
  const acc = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    f.subVectors(c, b).cross(a.clone().sub(b));
    const len = f.length();
    if (len < 1e-12) continue;
    f.divideScalar(len);
    for (const k of [i, i + 1, i + 2]) {
      const kk = key(k);
      const v = acc.get(kk);
      if (v) v.add(f); else acc.set(kk, f.clone());
    }
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = acc.get(key(i));
    if (v) { const l = v.length() || 1; out[i * 3] = v.x / l; out[i * 3 + 1] = v.y / l; out[i * 3 + 2] = v.z / l; }
  }
  geo.setAttribute('onormal', new THREE.BufferAttribute(out, 3));
  if (!geo.attributes.cloth) geo.setAttribute('cloth', new THREE.BufferAttribute(new Float32Array(p.count), 1));
  if (!geo.attributes.sway) geo.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(p.count), 1));
}

export function pose() {
  return {
    hipY: 0, hipRx: 0, hipRy: 0, hipRz: 0, chestRx: 0.03, chestRy: 0, chestRz: 0, headRx: 0, headRy: 0, headRz: 0,
    lHip: 0, lHipZ: 0.02, lKnee: 0.08, rHip: 0, rHipZ: -0.02, rKnee: 0.08,
    lSh: 0.05, lShZ: 0.14, lShY: 0, lEl: -0.18, rSh: 0.05, rShZ: -0.14, rShY: 0, rEl: -0.18,
    back: 0.04, cape: 0.03, flutter: 0,
  };
}
export function mixPose(a, b, t) {
  const o = {};
  for (const k of Object.keys(a)) o[k] = lerp(a[k], b[k] ?? a[k], t);
  return o;
}

// A relaxed walk, one cycle per two steps (from Soundings).
export function walkPose(o, p) {
  const c = Math.cos(p * TAU), s = Math.sin(p * TAU);
  const step = 0.5 + 0.5 * Math.cos(p * TAU * 2);
  const lag = (k) => Math.cos(p * TAU - k);
  o.lHip = -0.36 * c - 0.05; o.rHip = 0.36 * c - 0.05;
  o.lKnee = 0.16 + Math.max(0, -s) * 0.72 + Math.max(0, c) * 0.1;
  o.rKnee = 0.16 + Math.max(0, s) * 0.72 + Math.max(0, -c) * 0.1;
  o.lHipZ = 0.03; o.rHipZ = -0.03;
  o.hipY = -0.032 * step + 0.012;
  o.hipRz = 0.045 * s; o.hipRy = -0.09 * c;
  o.chestRx = 0.1 + 0.025 * step; o.chestRy = 0.13 * c; o.chestRz = -0.03 * s;
  o.lSh = 0.24 * lag(0.4); o.rSh = -0.24 * lag(0.4);
  o.lEl = -0.32 - 0.16 * Math.max(0, -lag(0.7)); o.rEl = -0.32 - 0.16 * Math.max(0, lag(0.7));
  o.lShZ = 0.15 + 0.02 * s; o.rShZ = -0.15 + 0.02 * s;
  o.headRx = -0.03 - 0.02 * step; o.headRy = -0.07 * c; o.headRz = 0.02 * s;
  o.back = 0.08 + 0.05 * Math.abs(s); o.cape = 0.11 + 0.06 * step; o.flutter = 0.7;
  return o;
}

// Each cloth's parts are built once and shared by every figure that wears it.
const kits = new Map();
function kit(c) {
  if (!kits.has(c)) {
    wear(c);
    const k = {
      hood: hoodGeometry(), chest: chestGeometry(), cape: capeGeometry(), upper: upperArmGeometry(),
      foreL: foreArmGeometry(true), foreR: foreArmGeometry(false), thigh: thighGeometry(), shin: shinGeometry(),
      panelL: panelGeometry(0.05, 1.15, 0.44, 0.02), panelR: panelGeometry(-1.15, -0.05, 0.44, 0.02), back: panelGeometry(1.0, TAU - 1.0, 0.46, 0.04),
    };
    for (const g of Object.values(k)) smoothNormals(g);
    kits.set(c, k);
  }
  return kits.get(c);
}

// Kneeling to pick: down on one knee, both hands forward and low, the head bowed.
export function pickPose(o, t) {
  const w = Math.sin(t * 5.2);
  o.hipY = -0.3; o.hipRx = 0.08;
  o.lHip = -1.35; o.lKnee = 1.5; o.rHip = 0.35; o.rKnee = 1.9; o.lHipZ = 0.08; o.rHipZ = -0.06;
  o.chestRx = 0.42; o.chestRy = 0; o.chestRz = 0;
  o.lSh = -0.95 + w * 0.18; o.rSh = -0.95 - w * 0.18; o.lShZ = 0.12; o.rShZ = -0.12; o.lEl = -0.45; o.rEl = -0.45;
  o.headRx = 0.25; o.headRy = 0; o.headRz = 0;
  o.back = 0.5; o.cape = 0.35; o.flutter = 0.2;
  return o;
}
// In the air: legs drawn up, arms out a little, the cloak lifting. t: 0 at the take-off, 1 at the landing.
export function hopPose(o, t) {
  const up = Math.sin(t * Math.PI);
  o.lHip = -0.55 * up - 0.1; o.rHip = -0.2 * up + 0.15; o.lKnee = 0.3 + 1.0 * up; o.rKnee = 0.3 + 0.7 * up;
  o.lSh = -0.25 * up; o.rSh = -0.25 * up; o.lShZ = 0.15 + 0.35 * up; o.rShZ = -0.15 - 0.35 * up; o.lEl = -0.5; o.rEl = -0.5;
  o.chestRx = 0.05; o.headRx = -0.08 * up; o.back = 0.1 + 0.4 * up; o.cape = 0.2 + 0.5 * up; o.flutter = 1;
  return o;
}

// Ready to fight: weight low and feet apart, the left foot leading, turned a little side-on,
// both hands up before the chest. t in seconds, for a slow sway on the balls of the feet.
export function fightPose(o, t) {
  const b = Math.sin(t * 4.2);
  o.hipY = -0.1 + b * 0.012; o.hipRx = 0.05; o.hipRy = -0.12;
  o.lHip = -0.42; o.lKnee = 0.55; o.rHip = 0.22; o.rKnee = 0.5; o.lHipZ = 0.12; o.rHipZ = -0.12;
  o.chestRx = 0.2; o.chestRy = -0.1 + b * 0.03; o.chestRz = 0;
  o.lSh = -0.85; o.lShZ = 0.2; o.lEl = -1.45; o.rSh = -0.55; o.rShZ = -0.25; o.rEl = -1.2;
  o.headRx = -0.08; o.headRy = 0.18; o.headRz = 0;
  o.back = 0.16; o.cape = 0.12; o.flutter = 0.4;
  return o;
}

// One-shot blows, as keyframes for the right arm (mirrored for the left): each key is the
// moment (0 to 1) and the fields it sets; the first and last are empty, so a blow starts
// from and settles back into whatever pose is under it. Wind-up slow, the blow in a frame
// or two, then a follow-through: chunky on the 12 fps grid, as the rest of the figure is.
const BLOWS = {
  // overhand: the arm cocked high behind the head, brought down across the body
  chop: [[0, {}],
    [0.34, { rSh: -2.6, rShZ: -0.35, rEl: -1.5, chestRy: -0.45, chestRx: -0.05, hipY: -0.06, headRx: -0.12 }],
    [0.5, { rSh: -0.7, rShZ: 0.05, rEl: -0.12, chestRy: 0.45, chestRx: 0.38, hipY: -0.16, lKnee: 0.8, headRx: 0.12 }],
    [0.68, { rSh: -0.15, rShZ: 0.15, rEl: -0.3, chestRy: 0.55, chestRx: 0.32, hipY: -0.15 }],
    [1, {}]],
  // sideways: the arm drawn out wide, swept flat across the front
  sweep: [[0, {}],
    [0.32, { rSh: -1.1, rShZ: -1.25, rShY: -0.4, rEl: -0.6, chestRy: -0.6, hipRy: -0.2, hipY: -0.08 }],
    [0.5, { rSh: -1.45, rShZ: -0.1, rShY: 0.5, rEl: -0.1, chestRy: 0.5, hipRy: 0.15, chestRx: 0.25, hipY: -0.14 }],
    [0.7, { rSh: -1.0, rShZ: 0.25, rShY: 0.7, rEl: -0.35, chestRy: 0.6, hipRy: 0.18, chestRx: 0.2, hipY: -0.12 }],
    [1, {}]],
  // a cast or a shot: the hand drawn back to the chest, then thrust out at the foe and held
  cast: [[0, {}],
    [0.28, { rSh: -0.75, rShZ: -0.1, rEl: -1.9, chestRy: -0.3, chestRx: 0.05, headRx: -0.05 }],
    [0.42, { rSh: -1.55, rShZ: 0.12, rEl: -0.05, chestRy: 0.3, chestRx: 0.22, hipY: -0.1, lKnee: 0.75, headRx: 0.02 }],
    [0.72, { rSh: -1.5, rShZ: 0.1, rEl: -0.1, chestRy: 0.25, chestRx: 0.2, hipY: -0.09 }],
    [1, {}]],
  // on yourself: both arms opened up and out, the head lifted
  call: [[0, {}],
    [0.3, { rSh: -1.9, rShZ: -0.55, rEl: -0.3, lSh: -1.9, lShZ: 0.55, lEl: -0.3, chestRx: -0.15, headRx: -0.3, hipY: 0.02, cape: 0.3 }],
    [0.7, { rSh: -2.05, rShZ: -0.6, rEl: -0.2, lSh: -2.05, lShZ: 0.6, lEl: -0.2, chestRx: -0.18, headRx: -0.32, hipY: 0.02, cape: 0.3 }],
    [1, {}]],
};
// The left arm's names, and the turns that change sign when a blow is mirrored.
const FLIP = { rSh: 'lSh', rShZ: 'lShZ', rShY: 'lShY', rEl: 'lEl', lSh: 'rSh', lShZ: 'rShZ', lShY: 'rShY', lEl: 'rEl', lKnee: 'rKnee', rKnee: 'lKnee' };
const NEG = new Set(['rShZ', 'rShY', 'lShZ', 'lShY', 'chestRy', 'chestRz', 'hipRy', 'hipRz', 'headRy']);
// k: 0 to 1 through the blow. side: 1 the right arm, -1 the left. amp: a little more or less
// each time, so a run of blows does not repeat exactly.
export function blowPose(o, kind, k, side = 1, amp = 1) {
  const keys = BLOWS[kind] || BLOWS.chop;
  let i = 0;
  while (i < keys.length - 2 && k > keys[i + 1][0]) i++;
  const [ta, A] = keys[i], [tb, B] = keys[i + 1];
  const u = clamp((k - ta) / (tb - ta), 0, 1);
  const base = { ...o };
  for (const f of new Set([...Object.keys(A), ...Object.keys(B)])) {
    // mirrored: the left arm's field, its sign turned, measured in the right arm's terms
    const to = side < 0 ? FLIP[f] || f : f, sg = side < 0 && NEG.has(f) ? -1 : 1;
    const b0 = base[to] * sg, a = A[f] ?? b0, b = B[f] ?? b0;
    o[to] = (b0 + (lerp(a, b, u) - b0) * amp) * sg;
  }
  return o;
}

export class Seeker {
  constructor(parent, cloth = GOLD, lift = 0.35) {
    const m = figureMaterial(lift);
    const K = kit(cloth);
    this.material = m;
    const mesh = (geo) => new THREE.Mesh(geo, m);
    this.root = new THREE.Group();
    this.hips = new THREE.Group();
    this.hips.position.y = HIP;
    this.root.add(this.hips);
    this.chest = new THREE.Group();
    this.hips.add(this.chest);
    this.chest.add(mesh(K.chest));
    this.head = new THREE.Group();
    this.head.position.set(0, SHOULDER + 0.17, 0.0);
    this.chest.add(this.head);
    this.head.add(mesh(K.hood));
    const arm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.205, SHOULDER - 0.03, 0.0);
      sh.add(mesh(K.upper));
      const el = new THREE.Group();
      el.position.y = -UPPER;
      sh.add(el);
      el.add(mesh(side > 0 ? K.foreL : K.foreR));
      const hand = new THREE.Group();
      hand.position.set(0, -FORE, 0.02);
      el.add(hand);
      this.chest.add(sh);
      return { sh, el, hand, side };
    };
    this.armL = arm(1);
    this.armR = arm(-1);
    const leg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.085, 0, 0);
      hip.add(mesh(K.thigh));
      const knee = new THREE.Group();
      knee.position.y = -THIGH;
      hip.add(knee);
      knee.add(mesh(K.shin));
      const panel = mesh(side > 0 ? K.panelL : K.panelR);
      panel.position.x = -side * 0.085;
      hip.add(panel);
      this.hips.add(hip);
      return { hip, knee, panel };
    };
    this.legL = leg(1);
    this.legR = leg(-1);
    this.back = new THREE.Group();
    this.hips.add(this.back);
    this.back.add(mesh(K.back));
    this.cape = new THREE.Group();
    this.cape.position.y = SHOULDER + 0.06;
    this.chest.add(this.cape);
    this.cape.add(mesh(K.cape));
    parent.add(this.root);
    this._flutter = 0;
  }

  apply(o, dt = 1 / 60) {
    this.hips.position.y = HIP + o.hipY;
    this.hips.rotation.set(o.hipRx, o.hipRy, o.hipRz);
    this.chest.rotation.set(o.chestRx, o.chestRy, o.chestRz);
    this.head.rotation.set(o.headRx, o.headRy, o.headRz);
    this.legL.hip.rotation.set(o.lHip, 0, o.lHipZ);
    this.legR.hip.rotation.set(o.rHip, 0, o.rHipZ);
    this.legL.knee.rotation.set(o.lKnee, 0, 0);
    this.legR.knee.rotation.set(o.rKnee, 0, 0);
    this.armL.sh.rotation.set(o.lSh, o.lShY, o.lShZ, 'YXZ');
    this.armR.sh.rotation.set(o.rSh, o.rShY, o.rShZ, 'YXZ');
    this.armL.el.rotation.set(o.lEl, 0, 0);
    this.armR.el.rotation.set(o.rEl, 0, 0);
    this.back.rotation.set(o.back, 0, 0);
    this.cape.rotation.set(o.cape, 0, 0);
    this._flutter = damp(this._flutter, o.flutter, 6, dt);
    this.material.uniforms.uFlutter.value = this._flutter;
  }
}
