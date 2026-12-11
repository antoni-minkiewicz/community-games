import * as THREE from 'three';
import { Builder, mat } from '../build.js';
import { shipMaterial } from '../materials.js';
import { damp, clamp, smoothstep, TAU, mixHex, angleDelta } from './math.js';
import { Hull, DOOR } from './hull.js';
import { formParts } from './forms/index.js';

// A ship's outside, from Low Pass (ship/ship.js, MIT OR Apache-2.0): Seeker technology as the
// Codex describes it, dark and minimal, grown over like a vine. The Seed is a long black hull,
// ribs like a vine around it, two swept fins and a pale core of light at its tail; the others
// are its hull changed, with wings, ribs and a core of their own. Each lands on legs that
// come down from its belly, and a ramp folds down from its door, on the right.
//
// Ship space: +z forward, +y up, the cabin floor at y = 0. The world is in meters (a tile is
// 1.5 m), x east, z south; a heading of 0 faces +z (south), and grows toward +x.

const LEG = 1.5; // landed, its belly stands this high over the ground

const v3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);
const lift = (c, k) => mixHex(c, 0xffffff, k);

function hullGeometry(H, look) {
  const b = new Builder();
  const SEG = 28;
  const zs = [];
  for (let z = H.zMin; z < H.zMax; z += 0.72) zs.push(z);
  zs.push(H.zMax);
  const win = look.window ?? mixHex(0xcfdde4, 0xaf634b, 0.28);
  const ring = H.ring(SEG);
  for (let i = 0; i < zs.length - 1; i++) {
    for (let k = 0; k < ring.length - 1; k++) {
      const a0 = ring[k], a1 = ring[k + 1];
      const z0 = zs[i], z1 = zs[i + 1];
      const p00 = H.hullPoint(z0, a0), p01 = H.hullPoint(z0, a1), p10 = H.hullPoint(z1, a0), p11 = H.hullPoint(z1, a1);
      const am = (a0 + a1) / 2, zm = (z0 + z1) / 2;
      const s = Math.sin(am);
      const w = H.isWindow(zm, am);
      let col = s > 0.55 ? look.top : s > -0.2 ? look.side : look.belly;
      if (i % 4 === 0 && !w) col = look.seam;
      // the chine: a rim where side meets belly
      const rim = Math.abs(s + 0.22) < 0.09;
      if (rim) col = look.rim;
      let em = rim && !w ? look.rimGlow || 0 : 0;
      // the windows, from outside: near black, as the inside of a hood is; the side panes
      // keep a little of the cabin's warmth
      if (w) { col = w === 'front' ? mixHex(look.belly, 0x050508, 0.6) : mixHex(mixHex(win, 0x6c7983, 0.25), 0x181c20, 0.66); em = w === 'front' ? 0 : 0.18; }
      // the door: a panel, its edges pale
      if (H.isDoor(zm, am)) col = H.isDoor(zm - 0.4, am) && H.isDoor(zm + 0.4, am) && H.isDoor(zm, am + 0.25) && H.isDoor(zm, am - 0.25) ? mixHex(look.side, look.belly, 0.5) : look.edge;
      b.quad(p00, p01, p11, p10, col, em);
    }
  }
  visor(b, H, look);
  return b.build();
}

// The visor: one pale slit of light across the dark glass of the nose, as in the Seeker's
// hood (the Codex: darkness inside the cowl and a single pale slit). It is where a level
// plane cuts the glass: down the right side, round the tip, back up the left.
export function visorLine(H, y) {
  const side = [];
  for (let z = H.zOf(5.6); z < H.zMax; z += 0.25) {
    // the angle on the left where the hull is at height y (the hull's side, its upper half
    // or its lower, whichever the plane meets)
    let lo = -Math.PI / 2, hi = Math.PI / 2;
    const top = H.hullPoint(z, hi, 1)[1], bot = H.hullPoint(z, lo, 1)[1];
    if (y >= top || y <= bot) break;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (H.hullPoint(z, m, 1)[1] < y) lo = m; else hi = m; }
    side.push(H.hullPoint(z, lo, 1.012));
  }
  const left = side.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const right = left.map((v) => new THREE.Vector3(-v.x, v.y, v.z)).reverse();
  return [...right, ...left];
}
function visor(b, H, look) {
  const pts = visorLine(H, look.visorY ?? 1.15);
  if (pts.length > 3) b.tube(pts, 0.07, 4, look.visor ?? 0xe8f1f4, 2.4);
}

// The ribs: dark vines grown over the hull (the Seed's), flat bands, or plates and a crest.
function ribGeometry(H, look) {
  const b = new Builder();
  const spine = (z0, z1, n, f) => { const sp = []; for (let k = 0; k <= n; k++) sp.push(f(z0 + (k / n) * (z1 - z0), k)); return sp; };
  if (look.ribs === 'vine') {
    for (const rz of H.ribs) {
      const pts = [];
      for (let k = 0; k <= 30; k++) {
        const a = -0.35 + (k / 30) * (Math.PI + 0.7);
        pts.push(v3(H.hullPoint(rz + Math.sin(k * 0.9 + rz) * 0.12, a, 1.03)));
      }
      b.tube(pts, (t) => 0.16 + Math.sin(t * 9 + rz) * 0.03, 5, look.rib);
    }
    // a vine along the spine, wrapping a little side to side, and vertebrae on it
    const sp = spine(H.zOf(-10.4), 5.1, 40, (z, k) => { const p = H.hullPoint(z, Math.PI / 2 + Math.sin(k * 0.55) * 0.12, 1.04); return new THREE.Vector3(p[0], p[1] + 0.05, p[2]); });
    b.tube(sp, (t) => 0.2 * (1 - t * 0.6), 5, look.rib);
    const z0 = H.zOf(-9.2), n = Math.floor((2.8 - z0) / 1.5) + 1;
    for (let k = 0; k < n; k++) {
      const p = H.hullPoint(z0 + k * 1.5, Math.PI / 2, 1.04), s = 1 - (k / n) * 0.6;
      b.box(0.34 * s, 0.32 * s, 0.6 * s, mat(p[0], p[1] + 0.22 * s, p[2], 0.2, 0, 0), mixHex(look.rib, look.belly, 0.6));
    }
  } else if (look.ribs === 'bands') {
    // flat bands right round the hull, and a keel line under it
    for (const rz of H.ribs) {
      for (let k = 0; k < 36; k++) {
        const a0 = (k / 36) * TAU, a1 = ((k + 1) / 36) * TAU;
        const A = H.hullPoint(rz - 0.08, a0, 1.02), B = H.hullPoint(rz - 0.08, a1, 1.02), C = H.hullPoint(rz + 0.08, a1, 1.02), D = H.hullPoint(rz + 0.08, a0, 1.02);
        b.quad(A, B, C, D, look.rib);
      }
    }
    b.tube(spine(H.zOf(-10.6), H.zOf(11.2), 30, (z) => v3(H.hullPoint(z, -Math.PI / 2, 1.02))), 0.12, 5, look.rib);
    b.tube(spine(H.zOf(-10.6), H.zOf(9.5), 30, (z) => v3(H.hullPoint(z, Math.PI / 2, 1.02))), 0.1, 5, look.rib);
  } else if (look.ribs === 'plates') {
    // plates: a sawtooth crest down the spine, angled plates at the chines
    const z0 = H.zOf(-9.4);
    for (let z = z0; z < 3.2; z += 1.15) {
      const p = H.hullPoint(z, Math.PI / 2, 1.0), h = 0.5 + 0.5 * Math.sin(((z - z0) / (3.2 - z0)) * Math.PI);
      b.tri([p[0] - 0.08, p[1], p[2] - 0.5], [p[0] - 0.08, p[1] + 0.7 * h, p[2] - 0.65], [p[0] - 0.08, p[1], p[2] + 0.45], look.rib);
      b.tri([p[0] + 0.08, p[1], p[2] - 0.5], [p[0] + 0.08, p[1], p[2] + 0.45], [p[0] + 0.08, p[1] + 0.7 * h, p[2] - 0.65], look.rib);
    }
    for (const rz of H.ribs) for (const sd of [-1, 1]) {
      const a = sd > 0 ? -0.05 : Math.PI + 0.05;
      const p = H.hullPoint(rz, a, 1.02);
      b.box(0.12, 0.9, 1.6, mat(p[0], p[1], p[2], 0, 0, sd * 0.25), look.rib);
    }
  }
  return b.build();
}

// a swept blade: two root points on the hull, two tip points
function blade(b, root0, root1, tip, tip2, thick, col, edge) {
  const n = new THREE.Vector3();
  const A = v3(root0), B = v3(root1), Cc = v3(tip), D = v3(tip2);
  n.subVectors(B, A).cross(new THREE.Vector3().subVectors(Cc, A)).normalize().multiplyScalar(thick / 2);
  const up = (v) => [v.x + n.x, v.y + n.y, v.z + n.z], dn = (v) => [v.x - n.x, v.y - n.y, v.z - n.z];
  b.quad(up(A), up(B), up(Cc), up(D), col);
  b.quad(dn(A), dn(D), dn(Cc), dn(B), col);
  b.quad(up(D), up(Cc), dn(Cc), dn(D), edge);
  b.quad(up(B), dn(B), dn(Cc), up(Cc), edge);
}

// The wings, by kind, and where their lights are.
function finGeometry(H, look, withCore = true) {
  const b = new Builder();
  const nav = [];
  const Z = (z) => H.zOf(z);
  const side = (sd, a) => (sd > 0 ? a : Math.PI - a);
  if (look.fins === 'swept') {
    for (const s of [-1, 1]) {
      blade(b, H.hullPoint(Z(-3), side(s, -0.35)), H.hullPoint(Z(-9.2), side(s, -0.35)), [s * 7.9, -1.6, Z(-10.6)], [s * 6.2, -1.0, Z(-6.4)], 0.22, look.fin, look.edge);
      nav.push([s * 7.9, -1.6, Z(-10.6)]);
    }
    blade(b, H.hullPoint(Z(-6.2), Math.PI / 2), H.hullPoint(Z(-10.2), Math.PI / 2), [0, 6.6, Z(-12.2)], [0, 5.0, Z(-9.6)], 0.2, look.fin, look.edge);
    nav.push([0, 6.6, Z(-12.2)]);
  } else if (look.fins === 'long') {
    // a heron's: long and narrow, swept far back, a tall thin tail
    for (const s of [-1, 1]) {
      blade(b, H.hullPoint(Z(1.4), side(s, -0.15)), H.hullPoint(Z(-5.5), side(s, -0.15)), [s * 12.6, -0.2, Z(-11.4)], [s * 11.4, 0.0, Z(-8.6)], 0.18, look.fin, look.edge);
      nav.push([s * 12.6, -0.2, Z(-11.4)]);
    }
    blade(b, H.hullPoint(Z(-7.4), Math.PI / 2), H.hullPoint(Z(-10.6), Math.PI / 2), [0, 6.2, Z(-13.4)], [0, 5.3, Z(-11.6)], 0.16, look.fin, look.edge);
    nav.push([0, 6.2, Z(-13.4)]);
  } else if (look.fins === 'delta') {
    // a kestrel's: a sharp delta, two tail fins canted out
    for (const s of [-1, 1]) {
      blade(b, H.hullPoint(Z(3.6), side(s, -0.3)), H.hullPoint(Z(-9.6), side(s, -0.3)), [s * 9.8, -1.3, Z(-11.0)], [s * 9.2, -1.2, Z(-9.4)], 0.2, look.fin, look.edge);
      blade(b, H.hullPoint(Z(-6.8), side(s, 1.15)), H.hullPoint(Z(-10.4), side(s, 1.15)), [s * 3.6, 5.3, Z(-12.4)], [s * 2.9, 4.4, Z(-10.0)], 0.16, look.fin, look.edge);
      nav.push([s * 9.8, -1.3, Z(-11.0)], [s * 3.6, 5.3, Z(-12.4)]);
      // a lit edge along each wing
      b.box(0.1, 0.06, 6.6, mat(s * 6.9, -0.95, Z(-6.9), 0, s * 0.62, 0), look.rim, 1.6);
    }
  } else if (look.fins === 'ring') {
    // an ark's: a ring wing round the tail on four struts, small stabilizers
    const zr = Z(-8.6), Rr = 5.4;
    for (let k = 0; k < 40; k++) {
      const a0 = (k / 40) * TAU, a1 = ((k + 1) / 40) * TAU, y0 = 1.45;
      const P = (a, r, z) => [Math.cos(a) * r, y0 + Math.sin(a) * r, z];
      b.quad(P(a0, Rr, zr - 1.4), P(a1, Rr, zr - 1.4), P(a1, Rr, zr + 1.4), P(a0, Rr, zr + 1.4), look.fin);
      b.quad(P(a0, Rr - 0.2, zr + 1.4), P(a1, Rr - 0.2, zr + 1.4), P(a1, Rr - 0.2, zr - 1.4), P(a0, Rr - 0.2, zr - 1.4), look.fin);
      b.quad(P(a0, Rr - 0.2, zr + 1.4), P(a0, Rr, zr + 1.4), P(a1, Rr, zr + 1.4), P(a1, Rr - 0.2, zr + 1.4), look.edge);
    }
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      const h = H.hullPoint(zr, a, 0.95);
      b.tube([v3(h), new THREE.Vector3(Math.cos(a) * Rr, 1.45 + Math.sin(a) * Rr, zr)], 0.16, 5, look.rib);
    }
    nav.push([Rr, 1.45, zr - 1.4], [-Rr, 1.45, zr - 1.4], [0, 1.45 + Rr, zr - 1.4]);
  }
  // the tail housing around the core (unless the form puts its own stone there)
  if (withCore) {
    b.torus(1.05, 0.32, 6, 14, mat(0, 1.55, H.coreZ + 0.15), 0x0f0e16);
    b.cyl(1.25, 1.25, 0.6, 14, mat(0, 1.55, H.coreZ + 0.4, Math.PI / 2, 0, 0), look.belly, 0, true);
  }
  // the scanner eye at the nose, under the chin
  const chin = H.hullPoint(H.zOf(11.2), -Math.PI / 2);
  b.sphere(0.42, 8, 6, mat(0, chin[1] + 0.25, chin[2]), 0x0f0e16);
  // a lit seam along the belly: the core's light running forward
  for (let z = H.zOf(-9.8); z < 6.5; z += 1.1) {
    const p = H.hullPoint(z, -Math.PI / 2, 1.005);
    b.box(0.14, 0.05, 0.7, mat(p[0], p[1] - 0.01, p[2]), look.core, 2.2);
  }
  // lanterns hung under the belly, swinging a little in the wind of it (they do not)
  if (look.lanterns) {
    for (let z = H.zOf(-7); z < 4; z += 3) {
      const p = H.hullPoint(z + 1.5, -Math.PI / 2, 1);
      b.cyl(0.02, 0.02, 0.9, 4, mat(0, p[1] - 0.45, p[2]), look.rib);
      b.box(0.36, 0.5, 0.36, mat(0, p[1] - 1.1, p[2]), look.rib);
      b.box(0.26, 0.38, 0.26, mat(0, p[1] - 1.1, p[2]), look.window, 2.2);
    }
  }
  // an observation dome, warm inside
  if (look.dome) {
    const t = H.hullPoint(H.room[0] + 1.5, Math.PI / 2, 0.98);
    b.sphere(1.9, 14, 8, mat(0, t[1] - 0.2, t[2], 0, 0, 0, 1, 0.8, 1.3), look.window, 0.7, 0, TAU, 0, Math.PI / 2);
    b.torus(1.9, 0.12, 4, 20, mat(0, t[1] - 0.2, t[2], Math.PI / 2, 0, 0, 1, 1.3, 1), look.rib);
  }
  return { geo: b.build(), nav, lens: [0, chin[1] + 0.23, chin[2] + 0.35] };
}

function coreGeometry(H, look, withCore = true) {
  const b = new Builder();
  if (withCore) b.ico(0.82, 1, mat(0, 1.55, H.coreZ), lift(look.core, 0.6), 3.0);
  else b.box(0.01, 0.01, 0.01, mat(0, 1.55, H.coreZ), 0, 0);
  return b.build();
}

function lensGeometry(at, look) {
  const b = new Builder();
  b.sphere(0.2, 8, 6, mat(...at), look.core, 1);
  return b.build();
}

function navGeometry(nav) {
  const b = new Builder();
  for (const p of nav) b.box(0.22, 0.22, 0.22, mat(...p), 0xd6edf5, 2.5);
  return b.build();
}

// The legs it lands on and the ramp from its door, for a hull whose belly is `low` below
// its floor: the legs (each its own group, hinged at the belly, drawn down to the ground)
// and the ramp (hinged at the door's foot, folded up into the hull, down to the ground)
function landingGeometry(H, look, low) {
  const rest = low + LEG;
  const legs = [];
  const leg = (z, a) => {
    const top = H.hullPoint(z, a, 0.98), len = top[1] + rest;
    const b = new Builder();
    b.cyl(0.13, 0.16, len, 6, mat(0, -len / 2, 0), look.rib);
    b.cyl(0.24, 0.24, len * 0.35, 6, mat(0, -len * 0.25, 0), look.belly);
    b.cyl(0.55, 0.65, 0.16, 10, mat(0, -len + 0.08, 0), look.rib);
    b.torus(0.6, 0.05, 4, 16, mat(0, -len + 0.18, 0, Math.PI / 2, 0, 0), look.core, 1.6);
    legs.push({ geo: b.build(), at: top });
  };
  leg(Math.min(H.zOf(7.2), 7.5), -Math.PI / 2);
  for (const s of [-1, 1]) leg(H.zOf(-6.8), -Math.PI / 2 + s * 0.75);
  // the ramp's hinge: where the hull meets the floor, on the right
  const zm = (DOOR.z0 + DOOR.z1) / 2;
  let hinge = H.hullPoint(zm, Math.PI);
  for (let a = Math.PI; a < Math.PI * 1.5; a += 0.01) { const p = H.hullPoint(zm, a); if (p[1] <= 0.05) { hinge = p; break; } }
  const L = DOOR.top + 0.1, W = DOOR.z1 - DOOR.z0 - 0.1;
  const b = new Builder();
  b.box(0.14, L, W, mat(0, L / 2, 0), look.belly);
  b.box(0.16, L, 0.08, mat(0, L / 2, W / 2 - 0.04), look.edge);
  b.box(0.16, L, 0.08, mat(0, L / 2, -W / 2 + 0.04), look.edge);
  // steps, lit at their edges
  for (let y = 0.3; y < L - 0.1; y += 0.36) {
    b.box(0.22, 0.08, W - 0.2, mat(0.1, y, 0), look.rib);
    b.box(0.04, 0.03, W - 0.3, mat(0.2, y + 0.05, 0), look.core, 1.4);
  }
  // the door's light, when it is open: the door's panel again, a little proud, lit
  const lit = new Builder(), warm = mixHex(0xe6c9a0, look.core, 0.2);
  for (let z = DOOR.z0 + 0.06; z < DOOR.z1 - 0.07; z += 0.2) for (let a = Math.PI * 0.55; a < Math.PI * 1.45; a += 0.05) {
    const z1 = Math.min(z + 0.2, DOOR.z1 - 0.06), a1 = a + 0.05;
    if (!H.isDoor(z, a) || !H.isDoor(z1, a1)) continue;
    lit.quad(H.hullPoint(z, a, 1.01), H.hullPoint(z, a1, 1.01), H.hullPoint(z1, a1, 1.01), H.hullPoint(z1, a, 1.01), warm, 1.4);
  }
  // how steep the ramp lies: its foot on the ground
  const tilt = Math.asin(clamp(rest / L, 0.2, 0.97));
  return { legs, rest, ramp: b.build(), light: lit.build(), hinge: new THREE.Vector3(hinge[0], 0, zm), tilt, L };
}

// every part of a design's outside, for the ship and for its portrait in the SHOP
export function exteriorParts(design) {
  const H = new Hull(design.hull), look = design.look;
  const form = formParts(design, H);
  const fins = finGeometry(H, look, form.core);
  return {
    H, hull: hullGeometry(H, look), ribs: ribGeometry(H, look), fins: fins.geo, core: coreGeometry(H, look, form.core),
    nav: navGeometry([...fins.nav, ...form.nav]), lens: lensGeometry(fins.lens, look), form: form.still, floats: form.floats,
  };
}


const CLEARANCE = 9; // over the treetops ahead
const CLIMB = 0.45; // the steepest it climbs (a ridge ahead is seen this far off)
const LOW = 6; // how far under its usual height the pilot may take it (3 m over the trees)
const HIGH = 70; // and how far over (a design may say otherwise: content/ships.json, high)
// how fast Space and Shift move it up and down (m/s): quicker the higher it is, so a big ship
// reaches its ceiling, hundreds of meters up, in a few breaths
const climbRate = (over) => 9 + clamp(over, 0, 320) * 0.08;
const KEEL = 1.5; // the hull's underside, under its middle: lower and it is in the trees
const SINK = 2.5; // m/s: a hull worn out in the air cannot hold its height
// The hull seen from outside, at this size of the drawn design (the cabin inside keeps its
// own size: one walks about it at full scale). The rules' ramp and keel are scaled to match
// (sim/systems/ship.js, DOOR_*, HALF_LENGTH).
export const SHIP_SCALE = 0.72;
// The small craft (designs.js, `under`) fly among the trunks: their belly this far over the
// ground, looking this far ahead for a rise; they feel for the trunks ahead (whiskers) and
// lean away from them, and a trunk they touch knocks them aside.
const HOVER = 1.6;
const WHISKERS = [4, 7, 11, 15];
const UNDER_LIFT = 1.0; // how far under its usual height the pilot may take a small craft

export class Ship {
  constructor(scene, design) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.exterior = new THREE.Group();
    this.root.add(this.exterior);
    this.hullMat = shipMaterial({ lift: 0.1 });
    this.sideMat = shipMaterial({ lift: 0.1, side: THREE.DoubleSide });
    this.gearMat = shipMaterial({ lift: 0.1, side: THREE.DoubleSide });
    this.coreMat = shipMaterial({ lift: 0.3, fog: 0.5 });
    this.navMat = shipMaterial({ lift: 0.3, fog: 0.4 });
    scene.add(this.root);
    // flight, in meters: where it is, which way it faces (0 is +z), how it moves
    this.x = 0; this.z = 0; this.y = 0; this.vy = 0;
    this.heading = 0; this.yawRate = 0; this.bank = 0; this.pitch = 0;
    this.speed = 0; this.boost = 0; this.lift = 12; this._t = 0;
    // assisted: it keeps itself over the treetops ahead; off (manual): it holds the height the
    // pilot gives it (hold, metres), and what stands higher is the pilot's to fly round or over
    this.assist = true; this.hold = 0;
    this.setDesign(design);
  }

  // build the ship of a design (the old one's meshes go)
  setDesign(design) {
    if (this.design === design) return;
    this.design = design;
    for (const m of this._parts || []) { m.parent.remove(m); m.geometry.dispose(); }
    for (const f of this.floats || []) this.exterior.remove(f.g);
    for (const g of this._landing || []) { this.exterior.remove(g); g.traverse((o) => o.geometry && o.geometry.dispose()); }
    const P = exteriorParts(design);
    this.H = P.H;
    this.span = P.fins.boundingBox.max.x;
    // the outside's size: a small craft's its own, every other ship's SHIP_SCALE
    this.scale = design.size ?? SHIP_SCALE;
    this.under = !!design.under;
    this.exterior.scale.setScalar(this.scale);
    const mesh = (g, m, parent = this.exterior) => { const x = new THREE.Mesh(g, m); parent.add(x); return x; };
    this._parts = [mesh(P.hull, this.hullMat), mesh(P.ribs, this.sideMat), mesh(P.fins, this.sideMat), mesh(P.nav, this.navMat), mesh(P.lens, this.coreMat), mesh(P.core, this.coreMat)];
    if (P.form) this._parts.push(mesh(P.form, this.sideMat));
    // the form's floating parts: each in its own group, placed at its rest and moved in sync()
    this.floats = P.floats.map((f, i) => {
      const g = new THREE.Group();
      g.position.set(f.at[0], f.at[1], f.at[2]);
      this.exterior.add(g);
      this._parts.push(mesh(f.geo, this.sideMat, g));
      return {
        g, at: f.at, bob: f.bob ?? 0.15, rate: f.rate ?? 0.25, spin: f.spin ?? 0, axis: f.axis || 'y', phase: f.phase ?? i * 1.7,
        swing: f.swing ?? 0, tilt: f.tilt ?? 0, swingAxis: f.swingAxis || 'z', swingRate: f.swingRate ?? f.rate ?? 0.25,
      };
    });
    const Lg = landingGeometry(this.H, design.look, -P.hull.boundingBox.min.y);
    // the root keeps the cabin floor where the full-size hull had it; the smaller outside is
    // lowered so its legs still meet the ground
    this.rest = Lg.rest;
    this.exterior.position.y = -Lg.rest * (1 - this.scale);
    // how far its belly is under the root, and how wide it is (meters, as drawn)
    this.keel = Lg.rest - LEG * this.scale;
    // (a small craft's body, for the trunks: its pod, not its wings, which brush past them)
    this.radius = Math.min(0.4, this.H.section(0)[0] * this.scale * 0.8);
    // a small craft's pilot rides on its back, low over the nose (designs.js, perch: how far
    // over the hull's back, and where along it, in the drawn ship's space)
    this.perch = null;
    if (design.perch) {
      const [up, z] = design.perch, y = this.H.hullPoint(z, Math.PI / 2, 1)[1] + up;
      this.perch = new THREE.Vector3(0, y * this.scale + this.exterior.position.y, z * this.scale);
    }
    this.legs = Lg.legs.map(({ geo, at }) => { const g = new THREE.Group(); g.position.set(at[0], at[1], at[2]); g.add(new THREE.Mesh(geo, this.gearMat)); return g; });
    this.ramp = new THREE.Group();
    this.ramp.position.copy(Lg.hinge);
    this.ramp.add(new THREE.Mesh(Lg.ramp, this.gearMat));
    this.doorLight = new THREE.Mesh(Lg.light, this.gearMat);
    this._landing = [...this.legs, this.ramp, this.doorLight];
    for (const g of this._landing) this.exterior.add(g);
    this.rampTilt = Lg.tilt;
    this.rampLen = Lg.L;
    this.setGear(this.gear ?? 1);
    this.setRamp(this.rampOpen ?? 0);
  }

  // how worn the hull looks, 0 whole to 1 worn out
  setWear(k) { this.hullMat.uniforms.uWear.value = k; this.sideMat.uniforms.uWear.value = k * 0.8; }

  // the legs: 0 folded away, 1 down to the ground
  setGear(k) {
    this.gear = k;
    for (const g of this.legs) { g.visible = k > 0.01; g.scale.set(1, Math.max(0.01, k), 1); }
  }

  // the ramp: 0 shut, 1 down on the ground
  setRamp(k) {
    this.rampOpen = k;
    const e = k * k * (3 - 2 * k);
    this.ramp.visible = k > 0.01;
    this.ramp.rotation.z = e * (Math.PI / 2 + this.rampTilt);
    this.doorLight.visible = k > 0.05;
  }

  // standing on the ground at (x, z) meters, ground height g
  stand(x, z, heading, g) {
    this.x = x; this.z = z; this.heading = heading; this.y = g + this.rest;
    this.vy = 0; this.yawRate = 0; this.bank = 0; this.pitch = 0; this.speed = 0; this.boost = 0; this.roof = undefined;
  }

  forward() { return [Math.sin(this.heading), Math.cos(this.heading)]; }

  // The height it keeps: over the canopy ahead (canopy(x, z) in meters), climbing a ridge
  // early, plus the height the pilot asked for. Taken under its usual height the ship looks
  // less far ahead (at the lowest, a quarter as far): the pilot flies it by eye down there,
  // and a ridge or the forest's edge comes up fast.
  // A small craft (this.under) keeps its height over the ground instead, among the trunks:
  // land.ground(x, z), meters.
  target(canopy, land) {
    const [fx, fz] = this.forward();
    if (this.under && land) {
      let g = -Infinity;
      for (const d of [0, 3, 6, 10, 15]) g = Math.max(g, land.ground(this.x + fx * d, this.z + fz * d) - d * 0.35);
      return g + this.keel + HOVER + this.lift;
    }
    const reach = this.lift >= 0 ? 1 : 0.25 + 0.75 * Math.max(0, 1 + this.lift / LOW);
    let top = -Infinity;
    for (const step of [0, 20, 40, 70, 110, 160, 220]) {
      const d = step * reach;
      const w = 1 - d / 300, c = canopy(this.x + fx * d, this.z + fz * d);
      top = Math.max(top, c - (1 - w) * 14, c - d * CLIMB);
    }
    return top + CLEARANCE + this.lift;
  }

  // Turn the height assist on or off (canopy as for fly). Off, it holds where it is; on, it
  // takes up its usual height over the trees again from there, as near as it may.
  setAssist(on, canopy, high = HIGH) {
    if (on === this.assist) return;
    this.assist = on;
    if (!on) { this.hold = this.y; return; }
    this.lift = 0;
    this.lift = clamp(this.y - this.target(canopy), -LOW, high);
  }

  // Fly for dt seconds. steer -1 (left) to 1 (right); boosting: W held; climb: -1, 0, 1.
  // fly: { speed, boost, turn, high, failing, throttle } (upgrades counted; high: how far over its
  // usual height it may climb, HIGH if not given; failing: the hull is worn out; throttle: 0 to 1,
  // how much of its speed the pilot asks for, 0 a hover, 1 if not given);
  // canopy(x, z): the treetops, in meters. Returns how deep it went into the trees (meters,
  // 0 if it did not touch them); it is put back on top of them.
  // A small craft flies by flyUnder, given land: { ground(x, z), trunk(x, z, reach) }.
  fly(dt, steer, boosting, climb, fly, canopy, land) {
    if (this.under && land) return this.flyUnder(dt, steer, boosting, climb, fly, canopy, land);
    this.hit = 'trees';
    this._t += dt;
    this.boost = damp(this.boost, boosting ? 1 : 0, boosting ? 1.4 : 0.9, dt);
    const want = fly.speed * (fly.throttle ?? 1) * (1 + fly.boost * this.boost);
    this.speed = damp(this.speed, want, 1.2, dt);
    // a failing hull sinks whatever the pilot asks; holding Space only slows it
    const high = fly.high ?? HIGH;
    const rate = climbRate(this.assist ? this.lift : this.y - canopy(this.x, this.z));
    if (this.assist) {
      if (fly.failing) this.lift -= dt * SINK * (climb > 0 ? 0.4 : 1) + Math.max(0, -climb) * dt * rate;
      else this.lift = clamp(this.lift + climb * dt * rate, -LOW, Math.max(high, this.lift));
      // over a low ceiling (a ship flown higher before it), it eases down to it
      if (this.lift > high) this.lift = Math.max(high, this.lift - dt * 9);
    } else {
      // by hand: Space and Shift move the height it holds, as low as just over the ground and as high
      // as its ceiling over the trees under it
      const ground = canopy.ground ? canopy.ground(this.x, this.z) : -Infinity;
      if (fly.failing) this.hold -= dt * SINK * (climb > 0 ? 0.4 : 1) + Math.max(0, -climb) * dt * Math.max(12, rate);
      else this.hold += climb * dt * Math.max(12, rate);
      const roof = canopy(this.x, this.z) + CLEARANCE + high;
      if (this.hold > roof) this.hold = Math.max(roof, this.hold - dt * 9);
      // (open ground counts as 2 m of brush under the keel: see terrain.js, canopy)
      this.hold = Math.max(this.hold, ground + 2 + KEEL + 0.5);
    }
    // at its ceiling (for the page: a word when the pilot asks for more)
    this.atCeiling = this.assist ? this.lift >= high - 0.5 : this.hold >= canopy(this.x, this.z) + CLEARANCE + high - 0.5;
    // heading grows toward +x, which is to the left when facing +z: steering right turns it down
    this.yawRate = damp(this.yawRate, -clamp(steer, -1, 1) * fly.turn, 2.0, dt);
    this.heading += this.yawRate * dt;
    this.bank = damp(this.bank, clamp(-this.yawRate * 1.05, -0.55, 0.55), 2.6, dt);
    const [fx, fz] = this.forward();
    this.x += fx * this.speed * dt;
    this.z += fz * this.speed * dt;
    // height follows the canopy ahead: a spring, quicker to climb than to sink
    // (by hand: the height held, met more quickly)
    const t = this.assist ? this.target(canopy) + Math.sin(this._t * 0.37) * 0.8 : this.hold + Math.sin(this._t * 0.37) * 0.3;
    const err = t - this.y, k = this.assist ? (err > 0 ? 1.4 : 0.8) : 1.8;
    this.vy += (err * k * k - 2 * k * this.vy) * dt;
    this.vy = clamp(this.vy, -Math.max(9, rate), Math.max(12, this.speed * 0.6, rate * 1.15));
    this.y += this.vy * dt;
    // into the trees under it? Then back on top of them, bounced up
    const floor = canopy(this.x, this.z) + KEEL;
    let depth = 0;
    if (this.y < floor) { depth = floor - this.y; this.y = floor; this.vy = Math.max(this.vy, 0) + Math.min(6, depth * 2); }
    // which part met them (this.side: -1 the left side, 1 the right, 0 the nose): banked, the
    // low wing; level, the nose (turning right, it banks right: bank > 0, the right side low)
    if (depth > 0) this.side = this.bank > 0.12 ? 1 : this.bank < -0.12 ? -1 : 0;
    // by hand, put back on top of them it holds there, not sinking back in
    if (depth > 0 && !this.assist) this.hold = Math.max(this.hold, floor + 1);
    this.pitch = damp(this.pitch, clamp(-this.vy / Math.max(6, this.speed), -0.25, 0.3), 1.6, dt);
    return depth;
  }

  // Flying a small craft: down among the trunks, its belly HOVER over the ground (the pilot
  // may lift it up and over the crowns, to fly.overTrees meters over the treetops ahead, and
  // no higher: the open sky is for the big ships). Under the crowns it feels ahead for
  // the trunks and leans away from them, and a trunk it touches all the same knocks it aside
  // and slows it, as hard as it was going into it. Returns, as fly does, how hard it hit
  // (this.hit says what: 'trunk' or 'ground').
  flyUnder(dt, steer, boosting, climb, fly, canopy, land) {
    this._t += dt;
    this.boost = damp(this.boost, boosting ? 1 : 0, boosting ? 1.6 : 1.0, dt);
    // (it eases off by itself where the trunks crowd ahead: this.wary, from the whiskers)
    this.wary = this.wary || 0;
    this.speed = damp(this.speed, fly.speed * (fly.throttle ?? 1) * (1 + fly.boost * this.boost) * (1 - 0.35 * this.wary), 1.5, dt);
    // its ceiling: just over the tallest crowns about it and ahead, let down only slowly where
    // the woods thin, so it is not pulled down and up again over every gap
    let [fx, fz] = this.forward();
    let roof = -Infinity;
    for (const d of [0, 8, 16, 26, 40]) roof = Math.max(roof, canopy(this.x + fx * d, this.z + fz * d));
    roof += fly.overTrees ?? 9;
    this.roof = Math.max(roof, (this.roof ?? roof) - dt * 3);
    roof = this.roof;
    const high = fly.overTrees === undefined && fly.high !== undefined ? fly.high : roof - (this.target(canopy, land) - this.lift);
    if (fly.failing) this.lift -= dt * SINK * (climb > 0 ? 0.4 : 1) + Math.max(0, -climb) * dt * 10;
    else this.lift = clamp(this.lift + climb * dt * 13, -UNDER_LIFT, Math.max(high, this.lift));
    this.lift = Math.max(this.lift, -UNDER_LIFT);
    if (this.lift > high) this.lift = Math.max(high, this.lift - dt * 7);
    this.atCeiling = this.lift >= high - 0.5;
    const amid = () => this.y - this.keel < canopy(this.x, this.z) - 3;
    // the whiskers: the nearest trunk ahead, and away from it (right is (-fz, fx))
    let lean = 0, near = 0;
    if (amid()) {
      for (const d of WHISKERS) {
        const t = land.trunk(this.x + fx * d, this.z + fz * d, this.radius + 0.25);
        if (!t) continue;
        const lat = (t.x - this.x) * -fz + (t.z - this.z) * fx;
        // dead ahead: the way the pilot is already turning
        const side = lat > 0.1 ? 1 : lat < -0.1 ? -1 : steer > 0 ? -1 : 1;
        lean = -side * (1 - d / 18);
        near = 1 - d / 18;
        break;
      }
    }
    this.wary = damp(this.wary, near, near > this.wary ? 6 : 1.5, dt);
    this.yawRate = damp(this.yawRate, -clamp(steer + lean * 0.9, -1, 1) * fly.turn, 3.0, dt);
    this.heading += this.yawRate * dt;
    this.bank = damp(this.bank, clamp(-this.yawRate * 0.8, -0.7, 0.7), 3.4, dt);
    [fx, fz] = this.forward();
    this.x += fx * this.speed * dt;
    this.z += fz * this.speed * dt;
    // its height: a stiffer spring than a big ship's, it hugs the ground
    const t = this.target(canopy, land) + Math.sin(this._t * 0.9) * 0.12;
    const err = t - this.y, k = err > 0 ? 2.6 : 1.9;
    this.vy += (err * k * k - 2 * k * this.vy) * dt;
    this.vy = clamp(this.vy, -8, Math.max(10, this.speed * 0.5));
    this.y += this.vy * dt;
    let depth = 0;
    this.hit = 'ground';
    const floor = land.ground(this.x, this.z) + this.keel + 0.2;
    if (this.y < floor) { depth = floor - this.y; this.y = floor; this.vy = Math.max(this.vy, 0) + Math.min(4, depth * 2); this.side = 0; }
    // a trunk: pushed out of it, slowed, and turned along it
    if (amid()) {
      const tr = land.trunk(this.x, this.z, this.radius);
      if (tr) {
        const dx = this.x - tr.x, dz = this.z - tr.z, d = Math.hypot(dx, dz) || 0.01, nx = dx / d, nz = dz / d;
        const over = tr.r + this.radius - d;
        if (over > 0) { this.x += nx * over; this.z += nz * over; }
        const into = -(fx * nx + fz * nz) * this.speed;
        if (into > 0) {
          this.speed -= into * 0.5;
          // along the trunk, whichever way is nearer the way it was going
          let tx = -nz, tz = nx;
          if (tx * fx + tz * fz < 0) { tx = -tx; tz = -tz; }
          this.heading += angleDelta(this.heading, Math.atan2(tx, tz)) * 0.6;
          this.yawRate *= 0.3;
          this.bank += (Math.random() - 0.5) * 0.5;
          if (into / 10 > depth) {
            depth = into / 10; this.hit = 'trunk';
            // head on, the nose; else the side the trunk was on (right of the way it goes: (-fz, fx))
            const lat = -nx * -fz + -nz * fx;
            this.side = -(fx * nx + fz * nz) > 0.85 ? 0 : lat > 0 ? 1 : -1;
          }
        }
      }
    }
    this.pitch = damp(this.pitch, clamp(-this.vy / Math.max(5, this.speed), -0.3, 0.3), 2.2, dt);
    return depth;
  }

  // Place the model; time in seconds.
  sync(time) {
    const r = this.root;
    r.position.set(this.x, this.y, this.z);
    r.rotation.set(this.pitch, this.heading, this.bank, 'YXZ');
    r.updateMatrixWorld(true);
    const beat = time / 1.6;
    const pulse = 0.85 + 0.15 * Math.cos(beat * TAU);
    this.coreMat.uniforms.uPulse.value = pulse;
    this.coreMat.uniforms.uEmisBoost.value = 1 + this.boost * 1.6;
    this.navMat.uniforms.uPulse.value = (beat % 2) < 0.25 ? 1.0 : 0.15;
    // the floating parts drift on nothing, and the turning ones turn
    for (const f of this.floats) {
      f.g.position.y = f.at[1] + Math.sin(time * f.rate * TAU + f.phase) * f.bob;
      if (f.spin) f.g.rotation[f.axis] = time * f.spin;
      if (f.swing || f.tilt) f.g.rotation[f.swingAxis] = f.tilt + Math.sin(time * f.swingRate * TAU + f.phase) * f.swing;
    }
  }

  // a point in ship space, into the world (meters)
  toWorld(v) { return v.applyMatrix4(this.root.matrixWorld); }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((o) => o.geometry && o.geometry.dispose());
  }
}

export { DOOR, smoothstep };
