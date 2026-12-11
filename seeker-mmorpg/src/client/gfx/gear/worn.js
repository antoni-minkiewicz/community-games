import * as THREE from 'three';
import { Builder, mat, mul } from '../build.js';

// Worn gear: clothing, armour, packs and belts drawn over the Seeker's rig (gfx/seeker.js),
// each part in the space of the group it follows, plus how the item lies on the ground
// (also its inventory icon). Hand-made from felt, wool, hide and oilskin, or cut from the
// wreck's hull. Flat colours and plain silhouettes, a few hundred triangles at most.
//   head()   head space        chest()  chest space (coats, plates, packs on the back)
//   hips()   hips space        fore(s)  forearm space, s +1 left / -1 right
//   thigh(s) hip joint space   shin(s)  knee space
//   ground() lying on y = 0, centred on x = z = 0, at true size

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const SUIT = 0x22272e, PLATE = 0x3a434d, PLATE_HI = 0x5d6b78, COAT2 = 0x33373e, LINING = 0x4a4540;
const VISOR = 0x9fe3ec;
const FELT = 0x7e8991, FELT2 = 0x5a636b, WOOL = 0x8a8578, WOOL2 = 0x716d63;
const HIDE = 0x61554c, HIDE2 = 0x796e58, OIL = 0x2f3a38, OIL2 = 0x3e4a45, OIL3 = 0x263030;
const ROPE = 0x8a7d63, ROPE2 = 0x6f6450, WOOD = 0x5e5246;
const HULL = 0x4f5d73, HULL2 = 0x667389, EDGE = 0x94a6b1, RUST = 0x6e4a3a;

// A fixed pseudo-random value per (i, j, k), for worn patches.
const hash = (i, j, k = 0) => {
  const s = Math.sin(i * 12.9898 + j * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const at = (m, x, y, z) => {
  const v = new THREE.Vector3(x, y, z);
  if (m) v.applyMatrix4(m);
  return [v.x, v.y, v.z];
};

// A skin through horizontal ellipses, bottom to top: each ring [cx, y, cz, rx, rz].
// o: seg, phi0, phi1 (phi 0 at +Z, phi pi/2 at +X), color (hex or (i, j, phi) -> hex),
// em, m (matrix), warp(p, phi, j) -> p, capTop, capBottom, two (both faces).
function loft(b, rings, o = {}) {
  const seg = o.seg ?? 10, phi0 = o.phi0 ?? 0, phi1 = o.phi1 ?? TAU, m = o.m || null, em = o.em ?? 0;
  const grid = rings.map((r, j) =>
    Array.from({ length: seg + 1 }, (_, i) => {
      const phi = phi0 + ((phi1 - phi0) * i) / seg;
      let p = [r[0] + Math.sin(phi) * r[3], r[1], r[2] + Math.cos(phi) * r[4]];
      if (o.warp) p = o.warp(p, phi, j);
      return at(m, p[0], p[1], p[2]);
    }));
  const col = (i, j) => (typeof o.color === 'function' ? o.color(i, j, phi0 + ((phi1 - phi0) * (i + 0.5)) / seg) : o.color);
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < seg; i++) {
      const A = grid[j][i], B = grid[j][i + 1], C = grid[j + 1][i + 1], D = grid[j + 1][i], c = col(i, j);
      b.quad(A, B, C, D, c, em);
      if (o.two) b.quad(A, D, C, B, c, em);
    }
  }
  const cap = (j, up, c) => {
    const r = rings[j];
    const ctr = at(m, r[0], r[1], r[2]);
    for (let i = 0; i < seg; i++) {
      if (up) b.tri(ctr, grid[j][i], grid[j][i + 1], c, em);
      else b.tri(ctr, grid[j][i + 1], grid[j][i], c, em);
    }
  };
  if (o.capTop) cap(rings.length - 1, true, o.capColor ?? col(0, rings.length - 2));
  if (o.capBottom) cap(0, false, o.capColor ?? col(0, 0));
  return b;
}

// A flat strap along a polyline: width w across, thickness t along the normal hint.
function strap(b, pts, normal, w, t, color, m = null) {
  const n = pts.length;
  const P = pts.map((p) => new THREE.Vector3(...p));
  const rings = [];
  for (let i = 0; i < n; i++) {
    const T = new THREE.Vector3().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    const N = new THREE.Vector3(...(typeof normal === 'function' ? normal(pts[i], i) : normal)).normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    N.crossVectors(B, T).normalize();
    const c = (sn, sb) => {
      const v = P[i].clone().addScaledVector(N, (sn * t) / 2).addScaledVector(B, (sb * w) / 2);
      if (m) v.applyMatrix4(m);
      return [v.x, v.y, v.z];
    };
    rings.push([c(1, -1), c(1, 1), c(-1, 1), c(-1, -1)]);
  }
  for (let i = 0; i < n - 1; i++) {
    const cc = typeof color === 'function' ? color(i) : color;
    for (let k = 0; k < 4; k++) {
      const a = rings[i][k], bb = rings[i][(k + 1) % 4], c = rings[i + 1][(k + 1) % 4], d = rings[i + 1][k];
      b.quad(a, d, c, bb, cc);
    }
  }
  return b;
}

// The hood's cross-section at head-space height y, as a ring [0, y, cz, rx, rz]
// (from the hood's profile and warp in gfx/seeker.js), grown by a factor and a margin.
const HOOD = [[0.182, -0.2], [0.192, -0.12], [0.195, -0.03], [0.188, 0.05], [0.17, 0.12], [0.14, 0.18], [0.1, 0.225], [0.055, 0.258], [0.0, 0.28]];
function hoodRing(y, grow = 1, add = 0) {
  let r = 0;
  for (let i = 0; i < HOOD.length - 1; i++) {
    const [r0, y0] = HOOD[i], [r1, y1] = HOOD[i + 1];
    if (y <= y1 || i === HOOD.length - 2) { r = r0 + (r1 - r0) * clamp((y - y0) / (y1 - y0), 0, 1); break; }
  }
  r *= 1.03; // the cloth's folds
  const k = clamp((y - 0.02) / 0.26, 0, 1);
  const ridge = (1 - 0.42 * Math.pow(k, 1.4)) * 0.9;
  const brim = 0.05 * clamp((y + 0.04) / 0.12, 0, 1) * clamp((0.24 - y) / 0.12, 0, 1);
  const fall = y < 0.06 ? 1.14 : 1;
  const shift = Math.pow(k, 1.8) * 0.24;
  const front = r + brim - shift, back = -r * fall - shift;
  const yy = y + Math.pow(k, 3) * 0.02 - Math.pow(k, 4) * 0.03;
  return [0, yy, (front + back) / 2, r * ridge * grow + add, ((front - back) / 2) * grow + add];
}

// Lay a built part flat: resting on y = 0, centred on x = z = 0.
function settle(b) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < b.pos.length; i += 3) {
    x0 = Math.min(x0, b.pos[i]); x1 = Math.max(x1, b.pos[i]);
    y0 = Math.min(y0, b.pos[i + 1]);
    z0 = Math.min(z0, b.pos[i + 2]); z1 = Math.max(z1, b.pos[i + 2]);
  }
  const dx = (x0 + x1) / 2, dz = (z0 + z1) / 2;
  for (let i = 0; i < b.pos.length; i += 3) { b.pos[i] -= dx; b.pos[i + 1] -= y0; b.pos[i + 2] -= dz; }
  return b;
}
const make = (fn) => (...a) => { const b = new Builder(); fn(b, ...a); return b.build(); };
const sub = (fn, ...a) => { const s = new Builder(); fn(s, ...a); return s; };
const lay = (fn) => () => { const b = new Builder(); fn(b); return settle(b).build(); };

// A small pouch hanging from its top centre (local: down -Y, front +Z).
function pouch(b, m, w, h, d, body, flap, stud = EDGE) {
  b.box(w, h, d, mul(m, mat(0, -h / 2, 0)), body);
  b.box(w + 0.008, h * 0.42, 0.008, mul(m, mat(0, -h * 0.2, d / 2 + 0.003, -0.05, 0, 0)), flap);
  b.box(w + 0.006, 0.008, d + 0.006, mul(m, mat(0, 0.002, 0)), flap);
  b.box(0.012, 0.012, 0.008, mul(m, mat(0, -h * 0.38, d / 2 + 0.009)), stud);
}

// ---------------------------------------------------------------- head

function rainHat(b) {
  const tilt = (p, phi) => [p[0], p[1] + 0.016 * Math.cos(phi), p[2]];
  // crown: over the hood's swept point, leaning back
  const base = hoodRing(0.1, 1.08, 0.022);
  const crown = [base, hoodRing(0.17, 1.12, 0.03), hoodRing(0.225, 1.2, 0.03), hoodRing(0.262, 1.3, 0.03)];
  crown.push([0, crown[3][1] + 0.035, crown[3][2] - 0.01, 0.035, 0.045]);
  loft(b, crown, {
    seg: 12, warp: (p, phi, j) => (j === 0 ? tilt(p, phi) : p), capTop: 1,
    color: (i, j) => (j === 0 ? OIL2 : i % 6 === 0 ? OIL3 : OIL),
  });
  // a band at the crown's foot
  loft(b, [base, [0, base[1] + 0.03, base[2] - 0.004, base[3] + 0.004, base[4] + 0.004]].map((r, j) => (j ? r : [r[0], r[1] - 0.004, r[2], r[3] + 0.006, r[4] + 0.006])), { seg: 12, warp: tilt, color: OIL3 });
  // the brim: wide, drooping, longer at the back
  const inner = [0, base[1], base[2], base[3], base[4]];
  const outer = [0, base[1] - 0.03, base[2] - 0.035, 0.265, 0.285];
  const warp = (p, phi) => tilt(p, phi);
  loft(b, [outer, inner], { seg: 14, warp, color: (i) => (i % 7 === 3 ? OIL2 : OIL) });
  loft(b, [[...inner.slice(0, 1), inner[1] - 0.012, ...inner.slice(2)], [outer[0], outer[1] - 0.012, ...outer.slice(2)]], { seg: 14, warp, color: OIL3 });
  loft(b, [[outer[0], outer[1] - 0.012, ...outer.slice(2)], outer], { seg: 14, warp, color: OIL2 });
}

function goggles(b, m = null) {
  // strap round the hood at eye height, open over the face
  const lo = hoodRing(-0.005, 1.02, 0.01), hi = hoodRing(0.037, 1.02, 0.01);
  const ph = 0.78;
  loft(b, [lo, hi], { seg: 10, phi0: ph, phi1: TAU - ph, m, color: (i) => (i === 5 ? PLATE : SUIT) });
  const mid = hoodRing(0.016, 1.02, 0.012);
  for (const s of [-1, 1]) {
    const lx = s * 0.052, M = (x, y, z, rx = 0, ry = 0, rz = 0) => (m ? mul(m, mat(x, y, z, rx, ry, rz)) : mat(x, y, z, rx, ry, rz));
    b.cyl(0.037, 0.04, 0.04, 8, M(lx, 0.016, 0.18, Math.PI / 2), PLATE);
    b.cyl(0.041, 0.041, 0.008, 8, M(lx, 0.016, 0.198, Math.PI / 2), PLATE_HI);
    b.cyl(0.029, 0.029, 0.006, 8, M(lx, 0.016, 0.202, Math.PI / 2), VISOR, 0.6);
    // from the lens to the strap's end
    const ex = s * Math.sin(ph) * mid[3], ez = mid[2] + Math.cos(ph) * mid[4];
    strap(b, [[s * 0.088, 0.016, 0.178], [(s * 0.088 + ex) / 2, 0.016, (0.178 + ez) / 2 + 0.012], [ex, 0.016, ez]], [s, 0, 0.4], 0.034, 0.008, SUIT, m);
  }
  b.box(0.034, 0.014, 0.014, m ? mul(m, mat(0, 0.026, 0.186)) : mat(0, 0.026, 0.186), PLATE_HI);
}

function quarryCap(b) {
  const ys = [0.095, 0.14, 0.18, 0.212, 0.24, 0.262];
  const rings = ys.map((y, j) => hoodRing(y, 1.07 + j * 0.02, 0.014));
  rings.push([0, rings[5][1] + 0.028, rings[5][2] - 0.012, 0.02, 0.026]);
  loft(b, rings, {
    seg: 8, capTop: 1,
    color: (i, j) => (j === 0 ? FELT2 : (i + (j % 2)) % 2 ? FELT : PLATE_HI),
  });
  // a lip at the cap's edge and a short rim over the brow
  const r0 = rings[0];
  loft(b, [[0, r0[1] - 0.012, r0[2], r0[3] + 0.006, r0[4] + 0.006], [0, r0[1] + 0.008, r0[2], r0[3] + 0.006, r0[4] + 0.006]], { seg: 8, color: FELT2 });
  const rim = [0, r0[1] - 0.004, r0[2], r0[3] + 0.03, r0[4] + 0.045];
  loft(b, [rim, [0, r0[1] + 0.006, r0[2], r0[3], r0[4]]], { seg: 6, phi0: -0.85, phi1: 0.85, color: (i) => (i % 2 ? FELT : PLATE_HI) });
  loft(b, [[0, rim[1] - 0.01, ...rim.slice(2)], rim], { seg: 6, phi0: -0.85, phi1: 0.85, color: EDGE });
  // ridge plate along the crown
  strap(b, ys.slice(1).map((y) => { const r = hoodRing(y, 1.1, 0.02); return [0, r[1], r[2] - r[4] * 0.2]; }), [0, 1, 0], 0.03, 0.012, FELT2);
}

// ---------------------------------------------------------------- chest

function feltWrap(b) {
  // the band: diagonally across the chest, over the left shoulder, round the back
  const pts = [], nrm = [];
  const N = 22;
  for (let k = 0; k <= N; k++) {
    const phi = -Math.PI / 2 + (k / N) * TAU;
    const s = Math.sin(phi), c = Math.cos(phi), up = Math.pow(Math.max(0, s), 4);
    pts.push([s * (0.212 - 0.06 * up), 0.27 + 0.19 * s + 0.04 * up, c * (0.176 - 0.02 * up)]);
    nrm.push([s * (1 - up), up * 1.5, c]);
  }
  strap(b, pts, (p, i) => nrm[i], 0.1, 0.018, (i) => (i % 4 === 1 ? FELT2 : FELT));
  // a waist band
  loft(b, [[0, -0.005, 0, 0.207, 0.19], [0, 0.04, 0, 0.21, 0.192], [0, 0.09, 0, 0.206, 0.186]], { seg: 14, color: (i, j) => (j ? FELT2 : 0x4d555c) });
  // the tucked end hanging at the right front
  b.box(0.07, 0.11, 0.016, mat(-0.12, 0.04, 0.175, 0.05, -0.55, 0.12), FELT);
  b.box(0.07, 0.012, 0.018, mat(-0.12, 0.09, 0.176, 0.05, -0.55, 0.12), WOOL);
  // a short collar, over the hood's foot and the cloak's top
  const H = (y, g) => { const r = hoodRing(y - 0.59, 1, g); r[1] += 0.59; return r; };
  const col = [H(0.43, 0.03), H(0.48, 0.038), H(0.53, 0.04)];
  loft(b, col, { seg: 12, warp: (p, phi, j) => (j === 2 ? [p[0], p[1] - 0.03 * Math.max(0, Math.cos(phi)), p[2]] : p), color: (i, j) => (j ? FELT : FELT2) });
}

function oilskinCoat(b) {
  // the body: two panels closing over the chest
  const body = [[0, -0.07, 0, 0.214, 0.186], [0, 0.1, 0, 0.212, 0.182], [0, 0.26, 0, 0.208, 0.178], [0, 0.38, 0, 0.2, 0.17], [0, 0.44, 0, 0.176, 0.152], [0, 0.49, 0, 0.13, 0.12]];
  loft(b, body, { seg: 14, color: (i, j, phi) => (j === 0 ? OIL2 : Math.abs(phi - 0.18) < 0.24 ? OIL3 : OIL) });
  // the overlapping front edge and its toggles
  b.box(0.05, 0.42, 0.012, mat(0.04, 0.14, 0.187, -0.02, 0, 0), OIL2);
  for (const y of [0.04, 0.15, 0.26]) {
    b.box(0.05, 0.014, 0.016, mat(0.03, y, 0.198, 0, 0, 0.1), HIDE2);
    b.box(0.022, 0.03, 0.01, mat(0.065, y, 0.195), LINING);
  }
  // pocket flaps
  for (const s of [-1, 1]) b.box(0.08, 0.035, 0.014, mat(s * 0.11, 0.06, 0.168, -0.12, s * 0.55, 0), OIL2);
  // the high collar, outside the hood, open at the front
  const H = (y, g, a) => { const r = hoodRing(y - 0.59, g, a); r[1] += 0.59; return r; };
  loft(b, [H(0.42, 1, 0.025), H(0.5, 1.04, 0.03), H(0.58, 1.1, 0.035)], {
    seg: 12, phi0: 0.36, phi1: TAU - 0.36, color: (i, j) => (j ? OIL2 : OIL),
  });
  // the shoulder cape, over the cloak's shoulders
  const cape = [[0, 0.3, -0.01, 0.322, 0.29], [0, 0.4, -0.01, 0.296, 0.264], [0, 0.47, -0.01, 0.254, 0.23], [0, 0.52, -0.01, 0.195, 0.185], [0, 0.55, -0.01, 0.15, 0.16]];
  loft(b, cape, { seg: 16, phi0: 0.5, phi1: TAU - 0.5, color: (i, j) => (j === 0 ? OIL3 : (i % 4 === 0 && j === 1) ? OIL2 : OIL) });
}

function hullPlate(b) {
  const rings = [[0, 0.08, 0, 0.206, 0.192], [0, 0.18, 0, 0.215, 0.215], [0, 0.3, 0, 0.213, 0.214], [0, 0.4, 0, 0.192, 0.196], [0, 0.45, 0, 0.158, 0.168]];
  const P0 = -1.05, P1 = 1.05, seg = 8;
  loft(b, rings, {
    seg, phi0: P0, phi1: P1,
    color: (i, j) => (j === 0 || j === rings.length - 2 || i === 0 || i === seg - 1 ? EDGE : hash(i, j, 3) > 0.84 ? RUST : i === 3 || i === 4 ? (j % 2 ? HULL2 : HULL) : HULL),
  });
  // rivets along the top and bottom
  for (const [j, dy] of [[0, 0.02], [3, -0.01]]) {
    const r = rings[j];
    for (const phi of [-0.75, -0.38, 0, 0.38, 0.75]) {
      b.box(0.014, 0.014, 0.012, mat(Math.sin(phi) * (r[3] + 0.004), r[1] + dy, Math.cos(phi) * (r[4] + 0.004), 0, phi, 0), PLATE_HI);
    }
  }
  // pauldrons, outside the cloak
  for (const s of [-1, 1]) {
    const m = mat(s * 0.19, 0.43, -0.005, 0, 0, -s * 0.5);
    const rimCol = (x, y) => (y < 0.035 ? EDGE : HULL2);
    b.add(new THREE.SphereGeometry(0.135, 8, 4, 0, TAU, 0, 1.45), mul(m, mat(0, 0, 0, 0, 0, 0, 1.08, 0.78, 1.04)), rimCol, 0, { flat: true });
    b.add(new THREE.SphereGeometry(0.15, 8, 1, 0, TAU, 1.2, 0.42), mul(m, mat(0, -0.02, 0, 0, 0, 0, 1.08, 0.78, 1.04)), (x, y) => (y < -0.005 ? EDGE : HULL), 0, { flat: true });
    for (const a of [-0.6, 0, 0.6]) b.box(0.014, 0.012, 0.014, mul(m, mat(Math.cos(a) * 0.1, 0.075, Math.sin(a) * 0.1, 0, 0, s * 0.3)), PLATE_HI);
  }
}

// Two straps from the back, over the shoulders, down the front (outside the cloak).
function shoulderStraps(b, backY, backZ, color) {
  for (const s of [-1, 1]) {
    const pts = [[s * 0.13, backY, backZ + 0.01], [s * 0.15, 0.47, -0.275], [s * 0.165, 0.53, -0.18], [s * 0.172, 0.555, -0.06], [s * 0.17, 0.548, 0.06], [s * 0.155, 0.5, 0.165], [s * 0.14, 0.4, 0.205], [s * 0.135, 0.28, 0.21], [s * 0.18, 0.2, 0.17]];
    strap(b, pts, (p) => [p[0] * 0.3, p[1] - 0.3, p[2]], 0.045, 0.012, color);
    b.box(0.03, 0.036, 0.008, mat(s * 0.137, 0.34, 0.214, 0, s * 0.1, 0), EDGE);
  }
}

function satchel(b, straps = true) {
  const z = -0.4;
  b.box(0.34, 0.2, 0.11, mat(0, 0.26, z), WOOL);
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8), mat(0, 0.16, z, 0, 0, Math.PI / 2), WOOL2);
  b.box(0.34, 0.012, 0.11, mat(0, 0.11, z), WOOL2);
  // the hide flap over the top and down the outer face, a buckle
  b.box(0.352, 0.014, 0.12, mat(0, 0.366, z - 0.004), HIDE);
  b.box(0.352, 0.15, 0.014, mat(0, 0.295, z - 0.062, 0.04, 0, 0), HIDE);
  b.box(0.04, 0.12, 0.01, mat(0, 0.2, z - 0.066), HIDE2);
  b.box(0.05, 0.04, 0.012, mat(0, 0.235, z - 0.072), EDGE);
  b.box(0.026, 0.018, 0.014, mat(0, 0.235, z - 0.075), HIDE);
  // the side seams
  for (const s of [-1, 1]) b.box(0.012, 0.22, 0.1, mat(s * 0.171, 0.25, z), HIDE2);
  if (straps) shoulderStraps(b, 0.35, -0.345, HIDE);
}

function framePack(b, straps = true) {
  const zf = -0.36;
  // the frame: two rails, crossbars, a shelf at the foot
  for (const s of [-1, 1]) {
    b.box(0.034, 0.84, 0.034, mat(s * 0.235, 0.36, zf), WOOD);
    b.box(0.044, 0.03, 0.044, mat(s * 0.235, 0.79, zf), ROPE2);
  }
  for (const y of [0.04, 0.34, 0.62]) b.box(0.5, 0.03, 0.026, mat(0, y, zf), WOOD);
  b.box(0.48, 0.026, 0.22, mat(0, -0.03, zf - 0.11), WOOD);
  b.box(0.026, 0.07, 0.026, mat(0.22, -0.0, zf - 0.21), WOOD);
  b.box(0.026, 0.07, 0.026, mat(-0.22, -0.0, zf - 0.21), WOOD);
  // the lashed bundle
  const bz = zf - 0.13;
  loft(b, [[0, -0.015, bz, 0.22, 0.1], [0, 0.08, bz - 0.005, 0.235, 0.115], [0, 0.32, bz - 0.01, 0.23, 0.12], [0, 0.5, bz, 0.2, 0.1]], {
    seg: 8, phi0: Math.PI / 8, phi1: TAU + Math.PI / 8, capTop: 1,
    color: (i, j) => (j === 0 ? OIL3 : hash(i, j) > 0.7 ? OIL : OIL2),
  });
  // rope lashings round the bundle
  for (const y of [0.13, 0.37]) {
    loft(b, [[0, y - 0.012, bz - 0.006, 0.243, 0.128], [0, y + 0.012, bz - 0.006, 0.243, 0.128]], { seg: 8, phi0: Math.PI / 8, phi1: TAU + Math.PI / 8, color: ROPE });
  }
  strap(b, [[0, 0.5, bz - 0.06], [0, 0.42, bz - 0.12], [0, 0.25, bz - 0.135], [0, 0.04, bz - 0.12], [0, -0.01, bz - 0.06]], [0, 0, -1], 0.022, 0.012, ROPE);
  // the bedroll on top
  b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.56, 8), mat(0, 0.655, zf - 0.1, 0, 0, Math.PI / 2), (x, y) => (Math.abs(y) > 0.27 ? LINING : FELT), 0, { flat: true });
  for (const x of [-0.17, 0.17]) b.add(new THREE.CylinderGeometry(0.091, 0.091, 0.025, 8), mat(x, 0.655, zf - 0.1, 0, 0, Math.PI / 2), ROPE);
  if (straps) shoulderStraps(b, 0.5, -0.345, HIDE);
}

// ---------------------------------------------------------------- hips

function ropeBelt(b) {
  const pts = [];
  const N = 24;
  for (let k = 0; k <= N; k++) {
    const phi = (k / N) * TAU;
    pts.push(new THREE.Vector3(Math.sin(phi) * 0.214, 0.032 + 0.006 * Math.sin(phi * 3), Math.cos(phi) * 0.19));
  }
  b.tube(pts, 0.014, 5, (t) => (Math.round(t * N) % 2 ? ROPE : ROPE2));
  // the knot at the front left and its hanging ends
  const kx = 0.07, kz = 0.19;
  b.ico(0.024, 0, mat(kx, 0.03, kz + 0.008), ROPE);
  b.tube([new THREE.Vector3(kx - 0.01, 0.02, kz + 0.012), new THREE.Vector3(kx - 0.016, -0.06, kz + 0.022), new THREE.Vector3(kx - 0.012, -0.14, kz + 0.03)], 0.011, 4, ROPE);
  b.tube([new THREE.Vector3(kx + 0.012, 0.02, kz + 0.01), new THREE.Vector3(kx + 0.026, -0.05, kz + 0.016), new THREE.Vector3(kx + 0.034, -0.1, kz + 0.02)], 0.011, 4, ROPE2);
  b.ico(0.014, 0, mat(kx - 0.012, -0.145, kz + 0.03), ROPE2);
  // two small cloth pouches at the front sides
  for (const s of [-1, 1]) {
    const phi = s * 0.85;
    pouch(b, mat(Math.sin(phi) * 0.232, 0.02, Math.cos(phi) * 0.208, 0, phi, 0), 0.07, 0.085, 0.04, s > 0 ? WOOL : FELT2, s > 0 ? WOOL2 : 0x4d555c, ROPE);
  }
}

function pouchBelt(b) {
  const R = [0, 0, 0, 0.212, 0.188];
  loft(b, [[0, 0.008, 0, R[3], R[4]], [0, 0.058, 0, R[3], R[4]]], { seg: 16, color: (i) => (i === 8 ? HIDE2 : HIDE) });
  loft(b, [[0, 0.016, 0, R[3] + 0.003, R[4] + 0.003], [0, 0.02, 0, R[3] + 0.003, R[4] + 0.003]], { seg: 16, color: 0x504640 });
  // the buckle
  b.box(0.056, 0.06, 0.012, mat(0, 0.033, R[4] + 0.008), EDGE);
  b.box(0.034, 0.038, 0.014, mat(0, 0.033, R[4] + 0.01), HIDE);
  b.box(0.008, 0.044, 0.016, mat(0.004, 0.033, R[4] + 0.012), PLATE_HI);
  // four pouches round it
  [[0.62, 0.08, 0.1, 0.045], [-0.62, 0.08, 0.1, 0.045], [1.3, 0.075, 0.09, 0.05], [-1.3, 0.075, 0.09, 0.05]].forEach(([phi, w, h, d], k) => {
    pouch(b, mat(Math.sin(phi) * (R[3] + d / 2), 0.06, Math.cos(phi) * (R[4] + d / 2), 0, phi, 0), w, h, d, k < 2 ? HIDE2 : HIDE, k < 2 ? HIDE : HIDE2);
  });
}

// ---------------------------------------------------------------- hands

function woolGlove(b, side) {
  const rib = (i, j) => (j === 0 ? WOOL2 : (i + j) % 2 ? WOOL : 0x7f7a6e);
  loft(b, [[0, -0.215, 0.002, 0.064, 0.066], [0, -0.26, 0.006, 0.06, 0.064], [0, -0.29, 0.012, 0.061, 0.067], [0, -0.33, 0.016, 0.056, 0.064], [0, -0.36, 0.016, 0.044, 0.052], [0, -0.372, 0.014, 0.024, 0.03]], {
    seg: 9, color: rib, capTop: 0, capBottom: 1, capColor: WOOL2,
  });
  // the rolled cuff
  loft(b, [[0, -0.222, 0, 0.068, 0.07], [0, -0.212, 0, 0.087, 0.089], [0, -0.178, 0, 0.088, 0.09], [0, -0.162, 0, 0.074, 0.076]], { seg: 9, color: (i, j) => (j === 1 ? WOOL : WOOL2) });
  // the thumb, on the inside
  b.box(0.032, 0.07, 0.034, mat(-side * 0.042, -0.285, 0.04, 0.25, 0, side * 0.35), WOOL);
}

function gauntlet(b, side) {
  // the leather glove
  loft(b, [[0, -0.215, 0.002, 0.062, 0.064], [0, -0.26, 0.006, 0.057, 0.061], [0, -0.29, 0.012, 0.058, 0.064], [0, -0.33, 0.016, 0.053, 0.062], [0, -0.36, 0.016, 0.042, 0.05], [0, -0.372, 0.014, 0.022, 0.028]], {
    seg: 8, color: (i, j) => (j > 2 ? HIDE : 0x564b43), capBottom: 1, capColor: HIDE,
  });
  b.box(0.03, 0.065, 0.032, mat(-side * 0.04, -0.285, 0.04, 0.25, 0, side * 0.35), HIDE);
  // the steel over the back of the hand, the knuckle ridge
  const bx = side * 0.058;
  b.box(0.012, 0.08, 0.07, mat(bx, -0.29, 0.012, 0, 0, side * 0.08), HULL2);
  b.box(0.016, 0.018, 0.074, mat(bx + side * 0.004, -0.33, 0.014, 0, 0, side * 0.12), EDGE);
  // the flared steel cuff up the forearm
  loft(b, [[0, -0.235, 0, 0.068, 0.07], [0, -0.2, 0, 0.078, 0.08], [0, -0.13, 0, 0.084, 0.086], [0, -0.07, 0, 0.1, 0.1]], {
    seg: 9, color: (i, j) => (j === 2 ? EDGE : hash(i, j, side) > 0.85 ? RUST : j === 0 ? HULL2 : HULL),
  });
  for (const a of [0.0, 1.4, -1.4]) b.box(0.012, 0.012, 0.01, mat(Math.sin(a + (side < 0 ? Math.PI : 0)) * 0.083, -0.17, Math.cos(a) * 0.085, 0, a, 0), PLATE_HI);
  b.box(0.02, 0.1, 0.012, mat(-side * 0.08, -0.15, 0.0, 0, side * Math.PI / 2, 0), HIDE2);
}

// ---------------------------------------------------------------- legs

function hideThigh(b, side) {
  loft(b, [[0, -0.425, 0.002, 0.068, 0.072], [0, -0.34, 0, 0.072, 0.076], [0, -0.22, 0, 0.077, 0.079], [0, -0.1, 0, 0.08, 0.082], [0, -0.035, 0, 0.08, 0.082]], {
    seg: 9, phi0: side * 0.4, phi1: side * 0.4 + TAU, color: (i, j) => (j === 3 ? HIDE2 : hash(i, j, side) > 0.78 ? HIDE2 : HIDE),
  });
  // cords wound round it
  for (const y of [-0.1, -0.21, -0.32]) {
    loft(b, [[0, y - 0.006, 0, 0.0, 0.0], [0, y + 0.006, 0, 0, 0]].map((r) => {
      const t = clamp(-y / 0.43, 0, 1), rx = 0.081 - 0.009 * t, rz = 0.083 - 0.007 * t;
      return [r[0], r[1], r[2], rx + 0.003, rz + 0.003];
    }), { seg: 9, warp: (p, phi) => [p[0], p[1] + 0.02 * Math.sin(phi), p[2]], color: ROPE });
  }
}
function hideShin(b, side) {
  loft(b, [[0, -0.14, 0.004, 0.062, 0.066], [0, -0.07, 0.012, 0.066, 0.08], [0, 0.0, 0.012, 0.07, 0.082], [0, 0.03, 0.005, 0.07, 0.076]], {
    seg: 9, phi0: side * 0.4, phi1: side * 0.4 + TAU, color: (i, j) => (j === 0 ? HIDE2 : HIDE),
  });
  loft(b, [[0, -0.105, 0.006, 0.066, 0.075], [0, -0.093, 0.008, 0.067, 0.077]], { seg: 9, warp: (p, phi) => [p[0], p[1] + 0.012 * Math.sin(phi), p[2]], color: ROPE });
  b.box(0.012, 0.05, 0.008, mat(side * 0.06, -0.125, 0.03, 0, side * 1.2, 0.1), ROPE);
}

function kneePad(b, side, straps = true, m = null) {
  const M = (x, y, z, rx = 0, ry = 0, rz = 0) => (m ? mul(m, mat(x, y, z, rx, ry, rz)) : mat(x, y, z, rx, ry, rz));
  loft(b, [[0, -0.11, 0.0, 0.068, 0.082], [0, -0.05, 0.0, 0.078, 0.092], [0, 0.015, 0.0, 0.08, 0.094], [0, 0.07, -0.01, 0.068, 0.082]], {
    seg: 6, phi0: -1.1, phi1: 1.1, m, two: !!m,
    color: (i, j) => (j === 0 || j === 2 || i === 0 || i === 5 ? EDGE : (i === 2 || i === 3) && j === 1 ? HULL2 : HULL),
  });
  b.box(0.022, 0.022, 0.012, M(0, -0.02, 0.096), PLATE_HI);
  if (straps) {
    for (const y of [-0.075, 0.035]) loft(b, [[0, y - 0.01, 0, 0.068, 0.07], [0, y + 0.01, 0, 0.068, 0.07]], { seg: 8, phi0: 1.1, phi1: TAU - 1.1, color: HIDE, m });
    for (const s of [-1, 1]) for (const y of [-0.075, 0.035]) b.box(0.016, 0.022, 0.012, M(s * 0.07, y, 0.042, 0, s * 1.1, 0), PLATE_HI);
  }
}

// ---------------------------------------------------------------- feet

// The boot's shaft (must enclose the figure's own boot box: x 0.055, z 0.065, y -0.425..-0.275).
function bootShaft(b, top, rings, color) {
  loft(b, [[0, -0.43, 0.002, 0.083, 0.094], [0, -0.27, 0.002, 0.083, 0.094], [0, -0.245, 0.0, 0.07, 0.074], [0, top, 0.0, 0.066, 0.07], ...rings], { seg: 10, color });
}

function softBoot(b, side) {
  bootShaft(b, -0.2, [], (i, j) => (j === 0 ? FELT2 : (i + j) % 3 === 0 ? 0x4d555c : FELT2));
  // the felt lining turned over at the top
  loft(b, [[0, -0.215, 0, 0.072, 0.076], [0, -0.2, 0, 0.078, 0.082], [0, -0.18, 0, 0.074, 0.078]], { seg: 10, color: FELT });
  // the soft foot and a rounded toe
  b.box(0.13, 0.095, 0.17, mat(0, -0.396, 0.03), FELT2);
  b.add(new THREE.CylinderGeometry(0.048, 0.048, 0.126, 7), mat(0, -0.398, 0.11, 0, 0, Math.PI / 2), FELT2);
  b.box(0.134, 0.016, 0.24, mat(0, -0.443, 0.042), 0x4d555c);
  // hide wraps up the shaft and over the instep
  for (const [y, tw] of [[-0.24, 0.02], [-0.29, -0.02], [-0.34, 0.02]]) {
    const r = y > -0.26 ? [0.073, 0.077] : [0.086, 0.097];
    loft(b, [[0, y - 0.009, 0, r[0], r[1]], [0, y + 0.009, 0, r[0], r[1]]], { seg: 10, warp: (p, phi) => [p[0], p[1] + tw * Math.sin(phi), p[2]], color: HIDE2 });
  }
  b.box(0.136, 0.016, 0.03, mat(0, -0.35, 0.08, -0.5, 0, 0.25), HIDE2);
  b.box(0.136, 0.016, 0.03, mat(0, -0.355, 0.08, -0.5, 0, -0.25), HIDE);
}

function hobnailBoot(b, side) {
  bootShaft(b, -0.19, [[0, -0.18, 0.0, 0.07, 0.074]], (i, j) => (j === 3 ? HIDE2 : j === 0 ? 0x564b43 : HIDE));
  // the foot, a hard toe cap
  b.box(0.13, 0.09, 0.2, mat(0, -0.39, 0.04), HIDE);
  b.box(0.13, 0.062, 0.05, mat(0, -0.402, 0.145, 0.25, 0, 0), 0x564b43);
  // a thick sole and its studs
  b.box(0.138, 0.04, 0.26, mat(0, -0.432, 0.045), LINING);
  b.box(0.13, 0.012, 0.075, mat(0, -0.448, -0.04), SUIT);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box(0.012, 0.012, 0.012, mat(s * 0.07, -0.443, -0.05 + k * 0.08), EDGE);
  b.box(0.012, 0.012, 0.012, mat(0, -0.443, 0.177), EDGE);
  // the ankle strap and buckle, laces up the front
  loft(b, [[0, -0.345, 0.002, 0.088, 0.099], [0, -0.32, 0.002, 0.088, 0.099]], { seg: 10, color: HIDE2 });
  b.box(0.012, 0.03, 0.03, mat(side * 0.09, -0.332, 0.03), EDGE);
  b.box(0.05, 0.16, 0.012, mat(0, -0.27, 0.083, 0.08, 0, 0), 0x564b43);
  for (const y of [-0.21, -0.25, -0.29]) b.box(0.056, 0.008, 0.016, mat(0, y, 0.088 + (y + 0.21) * -0.08), ROPE);
}

// ---------------------------------------------------------------- ground

const pairOf = (fn, pose) => (b) => {
  for (const s of [1, -1]) b.merge(sub(fn, s), pose(s));
};

export const WORN = {
  'rain-hat': {
    head: make(rainHat),
    ground: lay((b) => b.merge(sub(rainHat), mat(0, 0, 0, -0.08, 0.5, 0.05))),
  },
  goggles: {
    head: make((b) => goggles(b)),
    // lenses up, the strap a loose loop behind
    ground: lay((b) => {
      for (const s of [-1, 1]) {
        b.cyl(0.04, 0.037, 0.04, 8, mat(s * 0.052, 0.02, 0), PLATE);
        b.cyl(0.041, 0.041, 0.008, 8, mat(s * 0.052, 0.038, 0), PLATE_HI);
        b.cyl(0.029, 0.029, 0.006, 8, mat(s * 0.052, 0.042, 0), VISOR, 0.6);
      }
      b.box(0.034, 0.014, 0.014, mat(0, 0.03, 0), PLATE_HI);
      const loop = [];
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI * 0.12 + (k / 12) * Math.PI * 1.76;
        loop.push([Math.cos(a) * 0.1, 0.005, -0.1 + Math.sin(a) * -0.11 + 0.11 * 0]);
      }
      const pts = [[0.088, 0.012, 0], ...loop.map(([x, y, z]) => [x, y, z - 0.03]).reverse(), [-0.088, 0.012, 0]];
      strap(b, pts, [0, 1, 0], 0.03, 0.008, SUIT);
    }),
  },
  'quarry-cap': {
    head: make(quarryCap),
    ground: lay((b) => b.merge(sub(quarryCap), mat(0, 0, 0, 0.12, -0.6, 0))),
  },
  'felt-wrap': {
    chest: make(feltWrap),
    // folded: a stack of felt with the collar rolled on top
    ground: lay((b) => {
      b.box(0.34, 0.035, 0.24, mat(0, 0.018, 0), FELT2);
      b.box(0.32, 0.035, 0.22, mat(0.01, 0.052, -0.005, 0, 0.04, 0), FELT);
      b.box(0.3, 0.03, 0.2, mat(-0.005, 0.084, 0.004, 0, -0.05, 0), FELT2);
      b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 7), mat(0, 0.123, -0.06, 0, -0.05, Math.PI / 2), FELT);
      b.box(0.12, 0.008, 0.22, mat(0.09, 0.1, 0.0, 0, -0.05, 0), WOOL);
    }),
  },
  'oilskin-coat': {
    chest: make(oilskinCoat),
    ground: lay((b) => {
      b.box(0.4, 0.04, 0.3, mat(0, 0.02, 0), OIL);
      b.box(0.38, 0.035, 0.27, mat(0.01, 0.057, 0.01, 0, 0.03, 0), OIL);
      b.box(0.36, 0.02, 0.12, mat(0.0, 0.082, -0.07, 0, 0.03, 0), OIL2);
      b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 8), mat(0, 0.1, -0.12, 0, 0.03, Math.PI / 2), OIL2);
      b.box(0.04, 0.008, 0.25, mat(0.03, 0.078, 0.02, 0, 0.03, 0), OIL3);
      for (const z of [-0.02, 0.05, 0.12]) b.box(0.05, 0.014, 0.016, mat(0.03, 0.084, z, 0, 0.03, 0), HIDE2);
    }),
  },
  'hull-plate': {
    chest: make(hullPlate),
    // the breastplate on its back, the pauldrons beside it
    ground: lay((b) => {
      const s = sub(hullPlate);
      b.merge(s, mat(0, 0, 0.1, -Math.PI / 2 + 0.05, 0, 0));
    }),
  },
  'wool-gloves': {
    fore: make(woolGlove),
    ground: lay(pairOf(woolGlove, (s) => mul(mat(s * 0.04, 0.045 + (s > 0 ? 0.03 : 0), s * 0.03, 0, s * 0.35, Math.PI / 2), mat(0, 0.27, 0)))),
  },
  gauntlets: {
    fore: make(gauntlet),
    ground: lay(pairOf(gauntlet, (s) => mul(mat(s * 0.06, 0.06 + (s > 0 ? 0.04 : 0), s * 0.03, 0, s * 0.35, Math.PI / 2), mat(0, 0.22, 0)))),
  },
  'hide-leggings': {
    thigh: make(hideThigh),
    shin: make(hideShin),
    // folded flat, side by side, the cords on top
    ground: lay(pairOf((b, s) => { hideThigh(b, s); b.merge(sub(hideShin, s), mat(0, -0.43, 0)); },
      (s) => mul(mat(s * 0.09, 0.02, 0, -Math.PI / 2, s * 0.06, 0, 1, 1, 0.3), mat(0, 0.25, 0)))),
  },
  'knee-pads': {
    shin: make((b, side) => kneePad(b, side)),
    ground: lay((b) => {
      for (const s of [-1, 1]) {
        kneePad(b, s, false, mat(s * 0.1, -0.05, 0.0, -Math.PI / 2, s * 0.25, 0));
        strap(b, [[s * 0.1 - 0.08, 0.004, -0.03], [s * 0.1, 0.004, -0.06], [s * 0.1 + 0.08, 0.004, -0.03]], [0, 1, 0], 0.02, 0.006, HIDE);
        strap(b, [[s * 0.1 - 0.08, 0.004, 0.05], [s * 0.1, 0.004, 0.08], [s * 0.1 + 0.07, 0.004, 0.06]], [0, 1, 0], 0.02, 0.006, HIDE);
      }
    }),
  },
  'soft-boots': {
    shin: make(softBoot),
    ground: lay(pairOf(softBoot, (s) => mat(s * 0.085, 0.45, s * 0.02, 0, s * 0.12, 0))),
  },
  'hobnail-boots': {
    shin: make(hobnailBoot),
    // one standing, one fallen on its side
    ground: lay((b) => {
      b.merge(sub(hobnailBoot, 1), mat(0.08, 0.45, 0, 0, 0.15, 0));
      b.merge(sub(hobnailBoot, -1), mul(mat(-0.12, 0.069, 0.02, 0, -0.5, -Math.PI / 2), mat(0, 0.3, 0)));
    }),
  },
  satchel: {
    chest: make((b) => satchel(b)),
    // on its back, the flap up, the straps loose beside it
    ground: lay((b) => {
      b.merge(sub(satchel, false), mul(mat(0, 0, 0, Math.PI / 2, 0, 0), mat(0, -0.25, 0.4)));
      for (const s of [-1, 1]) strap(b, [[s * 0.12, -0.05, 0.13], [s * 0.2, -0.05, 0.22], [s * 0.15, -0.05, 0.3], [s * 0.05, -0.05, 0.27]], [0, 1, 0], 0.045, 0.01, HIDE);
    }),
  },
  'frame-pack': {
    chest: make((b) => framePack(b)),
    // laid on its frame, bundle and bedroll up
    ground: lay((b) => b.merge(sub(framePack, false), mul(mat(0, 0, 0, Math.PI / 2, 0, 0), mat(0, -0.37, 0.36)))),
  },
  'rope-belt': {
    hips: make(ropeBelt),
    // coiled, the pouches beside
    ground: lay((b) => {
      const pts = [];
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * TAU * 2.2, r = 0.13 - k * 0.0022;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.014 + (k > 18 ? 0.012 : 0), Math.sin(a) * r));
      }
      b.tube(pts, 0.014, 5, (t) => (Math.round(t * 36) % 2 ? ROPE : ROPE2));
      b.ico(0.024, 0, mat(0.13, 0.02, 0), ROPE);
      pouch(b, mat(0.2, 0.025, 0.06, -Math.PI / 2, 0.4, 0), 0.07, 0.085, 0.04, WOOL, WOOL2, ROPE);
      pouch(b, mat(-0.06, 0.07, 0.0, -Math.PI / 2, -0.3, 0), 0.07, 0.085, 0.04, FELT2, 0x4d555c, ROPE);
    }),
  },
  'pouch-belt': {
    hips: make(pouchBelt),
    // laid out in a loop, the pouches lying on their backs
    ground: lay((b) => {
      loft(b, [[0, 0, 0, 0.2, 0.13], [0, 0.05, 0, 0.2, 0.13]], { seg: 14, color: HIDE, two: true });
      b.box(0.012, 0.06, 0.056, mat(0.205, 0.03, 0), EDGE);
      [0.45, -0.45, 2.5, -2.5].forEach((a, k) => {
        pouch(b, mat(Math.sin(a) * 0.205, 0.024, Math.cos(a) * 0.135, -Math.PI / 2, a, 0), 0.08, 0.1, 0.045, k % 2 ? HIDE2 : HIDE, k % 2 ? HIDE : HIDE2);
      });
    }),
  },
};
