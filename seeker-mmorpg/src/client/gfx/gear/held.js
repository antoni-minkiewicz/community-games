import * as THREE from 'three';
import { Builder, mat, roughen } from '../build.js';

// Gear that is held, small things that lie on the ground, and the searchable wreck heaps.
// Low-poly, 2 to 4 flat colours each, in the Seeker's palette (see seeker.js).
//
// HELD: things held in a hand. Each function returns a BufferGeometry (Builder.build()).
// The grip is at the origin, where the fist closes. The thing points along +Y (a blade or a
// shaft goes up from the fist, as a sword held upright); the front of the thing (a blade's
// edge, a hook's open side, a lamp's face) faces +Z. The part below the fist (a pommel, the
// rest of a long pole) goes to -Y. The scene rotates it into the hand.
// THINGS: small things that are never held or worn, as they lie on the ground. Resting on
// y = 0 (nothing below it), centred on x = 0, z = 0, at true size.
// NODES: the world's searchable things. Resting on y = 0, centred on the origin.

const PI = Math.PI;

// The Seeker's palette and the salvage colours.
const SUIT = 0x22272e, PLATE = 0x3a434d, PLATE_HI = 0x5d6b78, LINING = 0x4a4540;
const CORE = 0x91cbde;
const WOOD = 0x6b5a48, WOOD_DK = 0x4e4236, CORD = 0x8a7d63;
const FLINT = 0x3b3f46, FLINT_HI = 0x59606b, RUST = 0x6e4a3a;
const HULL_DK = 0x353e50, HULL = 0x4f5d73, HULL_HI = 0x667389, EDGE = 0x94a6b1;
const BONE = 0xc2c9c9, BONE_DK = 0x8f979c;
const IRON = 0x3b3f46, RUST_STEEL = 0x48403d;

// A triangle turned to face away from the point c (so the front face is outside).
function otri(b, p, q, r, c, color, em = 0) {
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
  const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const dx = (p[0] + q[0] + r[0]) / 3 - c[0], dy = (p[1] + q[1] + r[1]) / 3 - c[1], dz = (p[2] + q[2] + r[2]) / 3 - c[2];
  if (nx * dx + ny * dy + nz * dz < 0) b.tri(p, r, q, color, em);
  else b.tri(p, q, r, color, em);
}
const centre = (ring) => {
  const c = [0, 0, 0];
  for (const p of ring) { c[0] += p[0] / ring.length; c[1] += p[1] / ring.length; c[2] += p[2] / ring.length; }
  return c;
};
// A faceted solid through a list of rings (each a list of [x, y, z], all the same length),
// optionally closed at the start and drawn to a point at the end. color(i, k) -> hex for the
// facet between ring i and i + 1, side k.
function loft(b, rings, color, em = 0, opt = {}) {
  const n = rings.length, m = rings[0].length;
  const cs = rings.map(centre);
  for (let i = 0; i < n - 1; i++) {
    const c = cs[i].map((v, j) => (v + cs[i + 1][j]) / 2);
    for (let k = 0; k < m; k++) {
      const a = rings[i][k], bb = rings[i][(k + 1) % m], cc = rings[i + 1][(k + 1) % m], d = rings[i + 1][k];
      const col = color(i, k);
      otri(b, a, bb, cc, c, col, em);
      otri(b, a, cc, d, c, col, em);
    }
  }
  if (opt.capStart) {
    for (let k = 0; k < m; k++) otri(b, cs[0], rings[0][k], rings[0][(k + 1) % m], cs[1], color(0, k), em);
  }
  if (opt.tip) {
    for (let k = 0; k < m; k++) otri(b, rings[n - 1][k], rings[n - 1][(k + 1) % m], opt.tip, cs[n - 1], color(n - 1, k), em);
  }
}

// Move a finished geometry so it rests on y = 0, centred on x = 0, z = 0.
function ground(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------- HELD

function flintKnife() {
  const b = new Builder();
  // Handle, wood, a knob below the fist.
  b.cyl(0.017, 0.015, 0.11, 7, mat(0, -0.01, 0), WOOD);
  b.ico(0.02, 0, mat(0, -0.068, 0, 0, 0.3, 0, 1, 0.75, 1), WOOD_DK);
  // Cord wound where the blade sits in the handle, and once near the butt.
  b.cyl(0.0195, 0.0195, 0.013, 7, mat(0, 0.03, 0), CORD);
  b.cyl(0.019, 0.019, 0.011, 7, mat(0, 0.045, 0, 0.12, 0, 0), CORD);
  b.cyl(0.018, 0.018, 0.01, 7, mat(0, -0.045, 0), CORD);
  // Knapped blade: a lens cross-section (thin in x), the edge toward +Z, faceted.
  const st = [
    // y, half width (z), thickness (x), centre z
    [0.035, 0.013, 0.006, 0.0],
    [0.075, 0.019, 0.008, 0.002],
    [0.115, 0.017, 0.007, 0.002],
    [0.155, 0.011, 0.005, 0.0],
  ];
  const jit = [0.002, -0.0015, 0.001, -0.002, 0.0015, -0.001];
  const rings = st.map(([y, w, t, zc], i) => [
    [0, y + jit[i % 6] * 0.5, zc + w],
    [t, y + jit[(i + 1) % 6], zc + jit[(i + 2) % 6]],
    [0, y - jit[i % 6] * 0.5, zc - w * 0.9],
    [-t, y + jit[(i + 3) % 6], zc - jit[(i + 4) % 6]],
  ]);
  loft(b, rings, (i, k) => ((i + k) % 2 ? FLINT : FLINT_HI), 0, { tip: [0, 0.19, -0.003] });
  return b.build();
}

function ironBar() {
  const b = new Builder();
  // Shaft, hexagonal, bending toward +Z at the top.
  b.tube([new THREE.Vector3(0, -0.165, 0), new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0, 0.42, 0),
    new THREE.Vector3(0, 0.47, 0.012), new THREE.Vector3(0, 0.505, 0.035)], 0.012, 6, RUST_STEEL);
  // Flat chisel end below the fist.
  b.box(0.024, 0.045, 0.007, mat(0, -0.185, 0.001, 0.1, 0, 0), RUST_STEEL);
  // Flattened claw: a paddle, then two prongs split by a notch, bent forward.
  const a = 1.0, dy = Math.cos(a), dz = Math.sin(a);
  const p0 = [0, 0.505, 0.035];
  b.box(0.032, 0.045, 0.009, mat(0, p0[1] + dy * 0.02, p0[2] + dz * 0.02, a, 0, 0), RUST_STEEL);
  for (const s of [-1, 1]) {
    b.box(0.012, 0.035, 0.007, mat(s * 0.01, p0[1] + dy * 0.055, p0[2] + dz * 0.055, a + 0.12, 0, -s * 0.12), RUST);
  }
  // Rust patches along the shaft.
  b.cyl(0.0135, 0.0135, 0.05, 6, mat(0, 0.24, 0), RUST);
  b.cyl(0.0135, 0.0135, 0.025, 6, mat(0, 0.38, 0), RUST);
  // Cloth grip wrap, with its windings.
  b.cyl(0.018, 0.018, 0.16, 6, mat(0, 0.0, 0), LINING);
  for (const y of [-0.06, 0.0, 0.06]) b.cyl(0.0195, 0.0195, 0.012, 6, mat(0, y, 0, 0.15, 0, 0), 0x6b6258);
  return b.build();
}

function wrench() {
  const b = new Builder();
  const H = 0.23;
  // Handle, a flat bar, worn pale on its front edge; a flared end.
  b.box(0.026, 0.3, 0.016, mat(0, H - 0.15, 0), IRON);
  b.box(0.02, 0.3, 0.004, mat(0, H - 0.15, 0.009), EDGE);
  b.box(0.032, 0.035, 0.02, mat(0, -0.075, 0), HULL_DK);
  // Head: housing, fixed lower jaw, knurled nut, the hook jaw on its shank.
  b.box(0.036, 0.06, 0.034, mat(0, H + 0.03, 0), HULL_DK);
  b.box(0.034, 0.024, 0.07, mat(0, H + 0.055, 0.03), IRON);
  b.box(0.035, 0.005, 0.045, mat(0, H + 0.0675, 0.042), EDGE);
  b.cyl(0.022, 0.022, 0.026, 8, mat(0, H + 0.085, -0.004), HULL_HI);
  b.box(0.022, 0.11, 0.022, mat(0, H + 0.115, -0.006), IRON);
  b.box(0.034, 0.03, 0.08, mat(0, H + 0.155, 0.03), IRON);
  b.box(0.035, 0.005, 0.05, mat(0, H + 0.1375, 0.045), EDGE);
  return b.build();
}

function boatHook() {
  const b = new Builder();
  // Pole, from 0.5 m below the fist to 1 m above it.
  b.cyl(0.017, 0.019, 1.5, 7, mat(0, 0.25, 0), WOOD);
  b.cyl(0.021, 0.021, 0.03, 7, mat(0, -0.485, 0), IRON);
  // Grip wraps at both hands.
  b.cyl(0.0195, 0.0195, 0.08, 7, mat(0, 0.0, 0), WOOD_DK);
  b.cyl(0.0205, 0.0205, 0.07, 7, mat(0, -0.32, 0), WOOD_DK);
  // Iron socket, spike and hook (the hook reaches forward, +Z, and curls down).
  b.cyl(0.016, 0.022, 0.12, 7, mat(0, 1.04, 0), IRON);
  b.cone(0.014, 0.12, 6, mat(0, 1.16, 0), IRON);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  b.tube([V(0, 1.07, 0.012), V(0, 1.09, 0.06), V(0, 1.075, 0.105), V(0, 1.035, 0.118), V(0, 0.995, 0.1)],
    (t) => 0.011 * (1 - t * 0.55), 5, IRON);
  // Cord binding below the socket.
  b.cyl(0.021, 0.021, 0.012, 7, mat(0, 0.955, 0), CORD);
  b.cyl(0.0205, 0.0205, 0.012, 7, mat(0, 0.935, 0, 0.1, 0, 0), CORD);
  b.cyl(0.02, 0.02, 0.012, 7, mat(0, 0.915, 0), CORD);
  return b.build();
}

function maul() {
  const b = new Builder();
  // Haft and butt.
  b.cyl(0.02, 0.024, 0.86, 7, mat(0, 0.31, 0), WOOD);
  b.cyl(0.026, 0.023, 0.035, 7, mat(0, -0.115, 0), WOOD_DK);
  b.cyl(0.0255, 0.0255, 0.1, 7, mat(0, 0.0, 0), LINING);
  // Iron langets running down the haft from the head.
  for (const s of [-1, 1]) b.box(0.008, 0.16, 0.026, mat(s * 0.022, 0.66, 0), IRON);
  // Head: a hewn stone block, its long axis along Z, iron caps on both striking faces and two bands.
  const stone = roughen(new THREE.BoxGeometry(0.12, 0.12, 0.2, 1, 1, 2), 0.012, 3);
  b.add(stone, mat(0, 0.78, 0), FLINT_HI);
  for (const s of [-1, 1]) {
    b.box(0.13, 0.13, 0.025, mat(0, 0.78, s * 0.11), IRON);
    b.box(0.09, 0.09, 0.008, mat(0, 0.78, s * 0.125), HULL_HI);
    b.box(0.132, 0.132, 0.018, mat(0, 0.78, s * 0.045), RUST);
  }
  b.box(0.03, 0.012, 0.03, mat(0, 0.845, 0), WOOD_DK);
  return b.build();
}

function sabre() {
  const b = new Builder();
  // Grip, wound with cord; pommel; a simple guard in the blade's plane.
  b.cyl(0.015, 0.016, 0.13, 6, mat(0, 0.005, 0), SUIT);
  for (const y of [-0.045, -0.015, 0.015, 0.045]) b.cyl(0.0172, 0.0172, 0.013, 6, mat(0, y, 0, 0.12, 0, 0), CORD);
  b.ico(0.02, 0, mat(0, -0.073, 0, 0, 0, 0, 0.8, 1, 1), PLATE);
  b.box(0.024, 0.018, 0.11, mat(0, 0.08, 0.008), HULL);
  b.box(0.026, 0.006, 0.112, mat(0, 0.089, 0.008), EDGE);
  // Blade, curving back (the spine bows toward -Z), single edge toward +Z.
  const N = 8, y0 = 0.085, y1 = 0.8;
  const rings = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = y0 + (y1 - y0) * t;
    const zc = -0.07 * t * t;
    const w = 0.034 - 0.014 * t;
    const zf = zc + w * 0.5, zb = zf - w;
    rings.push([
      [0, y, zf],
      [0.0045, y, zf - w * 0.35],
      [0.0035, y, zb],
      [-0.0035, y, zb],
      [-0.0045, y, zf - w * 0.35],
    ]);
  }
  const col = (i, k) => (k === 0 || k === 4 ? EDGE : k === 2 ? HULL_DK : HULL);
  loft(b, rings, col, 0, { tip: [0, 0.84, -0.07 - 0.008] });
  return b.build();
}

function hatchLid() {
  const b = new Builder();
  const R = PI / 2;
  // The plate: back face at z = 0.025, outside face at z = 0.065.
  b.cyl(0.275, 0.275, 0.04, 16, mat(0, 0, 0.045, R, 0, 0), HULL_DK);
  // Raised rim and bolts on the outside face.
  b.torus(0.255, 0.02, 4, 16, mat(0, 0, 0.068), HULL);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    b.cyl(0.011, 0.011, 0.014, 5, mat(Math.cos(a) * 0.215, Math.sin(a) * 0.215, 0.07, R, 0, 0), EDGE);
  }
  // The wheel: hub, three spokes, ring.
  b.cyl(0.024, 0.024, 0.05, 6, mat(0, 0, 0.09, R, 0, 0), PLATE);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + PI / 2;
    b.box(0.012, 0.095, 0.01, mat(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.105, 0, 0, a - PI / 2), HULL_HI);
  }
  b.torus(0.095, 0.011, 4, 12, mat(0, 0, 0.108), HULL_HI);
  // Hinge lugs on one edge, a dog latch on the other.
  for (const s of [-1, 1]) b.box(0.05, 0.04, 0.034, mat(-0.27, s * 0.08, 0.045), PLATE);
  b.box(0.04, 0.05, 0.03, mat(0.27, 0, 0.055), PLATE);
  b.box(0.012, 0.06, 0.008, mat(0.27, 0, 0.073), RUST);
  // The handle on the back: a bar along Y at the origin, on two posts.
  b.cyl(0.012, 0.012, 0.13, 6, mat(0, 0, 0), IRON);
  for (const s of [-1, 1]) b.box(0.018, 0.016, 0.032, mat(0, s * 0.065, 0.011), IRON);
  return b.build();
}

function handLamp() {
  const b = new Builder();
  // The carrying loop the fist holds; the lamp hangs below it.
  b.torus(0.03, 0.006, 4, 10, mat(0, -0.015, 0), PLATE_HI);
  // Cap, glowing core in a cage of four bars and two bands, base.
  b.cyl(0.028, 0.045, 0.032, 8, mat(0, -0.06, 0), PLATE);
  b.cyl(0.032, 0.032, 0.09, 8, mat(0, -0.125, 0), 0xd6edf5, 1.0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    b.cyl(0.005, 0.005, 0.1, 4, mat(Math.sin(a) * 0.043, -0.125, Math.cos(a) * 0.043), PLATE_HI);
  }
  for (const y of [-0.1, -0.15]) b.torus(0.043, 0.005, 3, 10, mat(0, y, 0, PI / 2, 0, 0), PLATE_HI);
  b.cyl(0.048, 0.04, 0.03, 8, mat(0, -0.185, 0), PLATE);
  b.cyl(0.03, 0.03, 0.015, 8, mat(0, -0.2055, 0), SUIT);
  // A reflector behind the core: the lamp's face is +Z.
  b.box(0.06, 0.08, 0.006, mat(0, -0.125, -0.036), PLATE);
  return b.build();
}

// ---------------------------------------------------------------- THINGS

function berries() {
  const b = new Builder();
  const leafCols = [0x2e3a34, 0x3a4a40, 0x283330];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    b.add(new THREE.OctahedronGeometry(1, 0),
      mat(Math.cos(a) * 0.04, 0.006, -Math.sin(a) * 0.04, 0, a, 0, 0.07, 0.006, 0.03), leafCols[i]);
  }
  const pts = [[0, 0.022, 0]];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; pts.push([Math.cos(a) * 0.026, 0.02, Math.sin(a) * 0.026]); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; pts.push([Math.cos(a) * 0.013, 0.042, Math.sin(a) * 0.013]); }
  pts.forEach((p, i) => b.ico(0.013, 0, mat(p[0], p[1], p[2], 0, i, 0), i % 2 ? 0x8fb4e8 : CORE, 0.4));
  return ground(b.build());
}

function shard() {
  const b = new Builder();
  const facets = (c1, c2) => (x, y, z, i) => ((i / 3) % 2 ? c1 : c2);
  const main = roughen(new THREE.OctahedronGeometry(1, 0), 0.08, 5);
  b.add(main, mat(0, 0.13, 0, 0.1, 0.3, 0.33, 0.035, 0.14, 0.02), facets(0xd6edf5, 0xc4ced4), 0.5, { flat: true });
  b.add(new THREE.OctahedronGeometry(1, 0), mat(-0.07, 0.016, 0.03, 0, 0.6, 1.45, 0.022, 0.08, 0.014),
    facets(0xc4ced4, 0xd6edf5), 0.5, { flat: true });
  b.add(new THREE.OctahedronGeometry(1, 0), mat(0.06, 0.01, -0.03, 0.3, 1.2, 1.5, 0.012, 0.03, 0.01), 0xc4ced4, 0.5);
  return ground(b.build());
}

function pelt() {
  const b = new Builder();
  const OUT = 0x61554c, IN = 0x796e58, DARK = 0x3f3832;
  const roll = roughen(new THREE.CylinderGeometry(0.065, 0.065, 0.3, 9, 1), 0.008, 7);
  b.add(roll, mat(0, 0.065, 0, 0, 0, PI / 2), (x, y, z) => (Math.abs(y) > 0.14 ? IN : OUT), 0, { flat: true });
  b.cyl(0.026, 0.026, 0.304, 6, mat(0, 0.065, 0, 0, 0, PI / 2), DARK);
  // The loose outer edge, unrolled a little onto the ground.
  b.box(0.24, 0.01, 0.07, mat(0.01, 0.006, 0.08, 0, 0.06, 0), IN);
  b.box(0.2, 0.012, 0.03, mat(0.0, 0.014, 0.05, 0.3, 0.06, 0), OUT);
  // Two cord ties.
  for (const x of [-0.085, 0.085]) b.torus(0.069, 0.008, 4, 10, mat(x, 0.065, 0, 0, PI / 2, 0), CORD);
  return ground(b.build());
}

function spine() {
  const b = new Builder();
  const pts = [], n = 8;
  const r = (t) => 0.02 * (1 - t) + 0.0015;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts.push(new THREE.Vector3(-0.17 + 0.34 * t, r(t) + 0.012 * t * t, 0.05 * Math.sin(PI * t) - 0.03 * t));
  }
  b.tube(pts, r, 5, (t) => (t < 0.15 ? BONE_DK : BONE));
  b.ico(0.026, 0, mat(-0.172, 0.022, 0, 0.3, 0.5, 0, 1, 0.85, 1), BONE_DK);
  return ground(b.build());
}

function token() {
  const b = new Builder();
  b.cyl(0.032, 0.032, 0.007, 8, mat(0, 0.0035, 0), PLATE);
  b.torus(0.032, 0.004, 3, 10, mat(0, 0.004, 0, PI / 2, 0, 0), PLATE_HI);
  b.ico(0.011, 0, mat(0, 0.008, 0, 0, 0, 0, 1, 0.5, 1), CORE, 0.9);
  b.torus(0.008, 0.003, 3, 6, mat(0, 0.004, -0.038, PI / 2, 0, 0), PLATE_HI);
  // The cord, a loose loop lying beside it.
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const a = -PI / 2 + (i / 12) * PI * 1.9;
    pts.push(new THREE.Vector3(Math.cos(a) * 0.055 + 0.008, 0.003, Math.sin(a) * 0.045 - 0.09));
  }
  pts[0].set(0, 0.003, -0.044);
  b.tube(pts, 0.003, 3, CORD);
  return ground(b.build());
}

function crewTag() {
  const b = new Builder();
  b.box(0.118, 0.004, 0.068, mat(0, 0.002, 0), EDGE, 0.3);
  b.box(0.108, 0.004, 0.058, mat(0, 0.005, 0), HULL);
  for (const [z, w] of [[-0.014, 0.06], [0, 0.07], [0.014, 0.045]]) b.box(w, 0.002, 0.006, mat(0.008 - (0.07 - w) / 2, 0.0075, z), HULL_DK);
  b.torus(0.006, 0.002, 3, 6, mat(-0.046, 0.007, 0, PI / 2, 0, 0), SUIT);
  // A broken chain trailing off.
  const links = [[-0.066, 0.0], [-0.082, 0.006], [-0.097, 0.016], [-0.11, 0.028], [-0.12, 0.043]];
  links.forEach(([x, z], i) => {
    const ry = 0.5 + i * 0.15;
    if (i % 2 === 0) b.torus(0.008, 0.002, 3, 6, mat(x, 0.002, z, PI / 2, 0, ry), EDGE);
    else b.torus(0.008, 0.002, 3, 6, mat(x, 0.01, z, 0, -ry, 0), EDGE);
  });
  return ground(b.build());
}

function rationTin() {
  const b = new Builder();
  const can = roughen(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 10, 2), 0.005, 11);
  const m = mat(0, 0.042, 0, 0, 0.4, PI / 2, 1, 1, 0.92);
  b.add(can, m, 0x7d858a);
  b.add(new THREE.CylinderGeometry(0.0405, 0.0405, 0.05, 10), m, 0x6f6a5e);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.042, 0.042, 0.008, 10), mat(0, 0.042, 0, 0, 0.4, PI / 2).multiply(mat(0, s * 0.052, 0, 0, 0, 0, 1, 1, 0.92)), BONE_DK);
  }
  return ground(b.build());
}

// ---------------------------------------------------------------- NODES

// The wreck heap, before it is moved to rest on y = 0 (see debrisOffset).
function debrisBuilder() {
  const b = new Builder();
  // A big plate lying low, bent up along one edge.
  b.box(0.75, 0.03, 0.6, mat(-0.1, 0.05, 0, 0.05, 0, 0.06), HULL_DK);
  b.box(0.4, 0.03, 0.58, mat(0.43, 0.2, 0, 0.05, 0, 0.7), HULL);
  b.box(0.03, 0.04, 0.58, mat(0.578, 0.33, 0.01, 0.05, 0, 0.7), HULL_HI);
  // A plate standing, leaning over the back.
  b.box(0.55, 0.025, 0.42, mat(-0.25, 0.2, -0.3, -1.05, 0.35, 0), HULL);
  b.box(0.55, 0.03, 0.03, mat(-0.32, 0.38, -0.2, -1.05, 0.35, 0), HULL_HI);
  // A broken rib arching up out of it, the snapped end jagged.
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  b.tube([V(0.35, 0.0, -0.35), V(0.25, 0.35, -0.32), V(0.08, 0.62, -0.22), V(-0.08, 0.76, -0.12)], 0.032, 4, HULL_HI);
  b.cone(0.034, 0.07, 4, mat(-0.11, 0.78, -0.1, 0.6, 0, 0.9), HULL_HI);
  b.box(0.05, 0.3, 0.05, mat(0.1, 0.03, -0.38, 0, 0.6, 1.5), HULL_DK);
  // A cable spilling out onto the ground.
  b.tube([V(-0.2, 0.09, 0.1), V(-0.26, 0.09, 0.25), V(-0.35, 0.05, 0.36), V(-0.47, 0.013, 0.4), V(-0.55, 0.013, 0.3), V(-0.58, 0.013, 0.16)],
    0.013, 4, 0x1d2025);
  // A cracked panel, two halves leaning against the front.
  b.box(0.18, 0.02, 0.26, mat(0.04, 0.1, 0.42, 0.55, 0.15, 0), PLATE);
  b.box(0.17, 0.02, 0.25, mat(0.24, 0.085, 0.44, 0.45, 0.3, 0.06), PLATE);
  b.box(0.12, 0.024, 0.02, mat(0.05, 0.16, 0.34, 0.55, 0.15, 0), HULL_HI);
  // Loose chunks.
  for (const [x, z, ry, c] of [[0.53, -0.1, 0.4, HULL_DK], [-0.55, -0.22, 1.1, PLATE], [-0.05, -0.5, 2.2, HULL_DK]]) {
    b.add(roughen(new THREE.BoxGeometry(0.13, 0.06, 0.09), 0.02, Math.round(x * 100 + 50)), mat(x, 0.03, z, 0, ry, 0.1), c);
  }
  return b;
}

// The shift that sets the heap on y = 0 and centres it on x, z (shared by debris and its glint).
function debrisOffset(b) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < b.pos.length; i += 3) {
    const x = b.pos[i], y = b.pos[i + 1], z = b.pos[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return mat(-(x0 + x1) / 2, -y0, -(z0 + z1) / 2);
}

function debris() {
  const b = debrisBuilder();
  const out = new Builder();
  out.merge(b, debrisOffset(b));
  return out.build();
}

function debrisGlint() {
  const off = debrisOffset(debrisBuilder());
  const b = new Builder();
  const bits = [
    [-0.3, 0.1, -0.24, 0.3],
    [0.25, 0.1, 0.12, 1.1],
    [0.29, 0.045, -0.42, 2.0],
    [0.14, 0.13, 0.48, 0.7],
  ];
  for (const [x, y, z, ry] of bits) {
    b.add(new THREE.OctahedronGeometry(1, 0), mat(x, y, z, 0.4, ry, 0.3, 0.012, 0.02, 0.012), CORE, 1.2);
  }
  const out = new Builder();
  out.merge(b, off);
  return out.build();
}

// The sealed locker in the hollow: a crew chest off the old ship, banded, its lid sprung a
// little, half sunk in the moss. Built on y = 0.
function locker() {
  const b = new Builder();
  b.box(0.9, 0.5, 0.55, mat(0, 0.22, 0, 0, 0, 0.04), HULL_DK);
  b.box(0.94, 0.1, 0.59, mat(0, 0.52, -0.02, -0.12, 0, 0.04), HULL);
  for (const x of [-0.3, 0.3]) b.box(0.06, 0.54, 0.6, mat(x, 0.25, 0, 0, 0, 0.04), HULL_HI);
  b.box(0.14, 0.1, 0.04, mat(0, 0.4, 0.29, 0, 0, 0), PLATE);
  b.box(0.3, 0.04, 0.22, mat(-0.62, 0.02, 0.2, 0, 0.6, 0), HULL_DK);
  return b.build();
}

function lockerGlint() {
  const b = new Builder();
  for (const [x, y, z, ry] of [[-0.12, 0.5, 0.27, 0.3], [0.18, 0.49, 0.26, 1.1], [0.02, 0.5, 0.28, 2.0]]) {
    b.add(new THREE.OctahedronGeometry(1, 0), mat(x, y, z, 0.4, ry, 0.3, 0.014, 0.024, 0.014), CORE, 1.2);
  }
  return b.build();
}

export const HELD = {
  'flint-knife': flintKnife,
  'iron-bar': ironBar,
  wrench,
  'boat-hook': boatHook,
  maul,
  sabre,
  'hatch-lid': hatchLid,
  'hand-lamp': handLamp,
};

export const THINGS = {
  berries,
  shard,
  pelt,
  spine,
  token,
  'crew-tag': crewTag,
  'ration-tin': rationTin,
};

export const NODES = { debris, debrisGlint, locker, lockerGlint };
