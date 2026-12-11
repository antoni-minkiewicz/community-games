import * as THREE from 'three';
import { KIND, hash } from './stands.js';

// Copied from Low Pass (community-games/lowpass/src/world/trees.js, MIT OR Apache-2.0),
// without its birches (their gold belongs to the Seeker here).
//
// The forest's trees, each in three levels of detail, one unit tall (the instance scales
// them). Spruces are tiers of star-shaped cones, their tips drooping under the rime;
// firs are broader, darker and rounder; dead snags stand pale and bare. Colors from the
// codex's tundra stone and moss ramps; the shader adds the rime and the shade at the foot.
//
// Made here, in the same manner: the old pine, one great tree with a thick bare trunk, dead
// limbs and a broad crown of heavy plates; and this coast's birches, thin white stems, one
// or a clump, under a few loose pale grey-green clumps of leaf, or bare (never gold).

function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

const TRUNK = 0x2d2e33;
const BARK = 0x353b44;

class Geo {
  constructor() { this.pos = []; this.col = []; }
  tri(a, b, c, ca, cb = ca, cc = ca) {
    this.pos.push(...a, ...b, ...c);
    for (const h of [ca, cb, cc]) this.col.push(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

function trunk(G, r0, r1, y0, y1, seg, color) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const p = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    G.tri(p(r0, a0, y0), p(r1, a0, y1), p(r1, a1, y1), color);
    G.tri(p(r0, a0, y0), p(r1, a1, y1), p(r0, a1, y0), color);
  }
}

// One tier: an apex, a ring alternating branch tips (low, out) and notches (high, in),
// and an underside to a center.
function tier(G, yb, yt, r, spokes, droop, top, tip, under, phase, ox = 0, oz = 0, notch = 0.52) {
  const ring = [];
  for (let i = 0; i < spokes * 2; i++) {
    const a = phase + (i / (spokes * 2)) * Math.PI * 2;
    const isTip = i % 2 === 0;
    const rr = isTip ? r : r * notch;
    const y = isTip ? yb - droop : yb + (yt - yb) * 0.22;
    ring.push([ox + Math.cos(a) * rr, y, oz + Math.sin(a) * rr, isTip]);
  }
  const apex = [ox, yt, oz];
  const center = [ox, yb + (yt - yb) * 0.18, oz];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    G.tri(apex, [b[0], b[1], b[2]], [a[0], a[1], a[2]], top, b[3] ? tip : top, a[3] ? tip : top);
    if (under) G.tri(center, [a[0], a[1], a[2]], [b[0], b[1], b[2]], under);
  }
}

// The far tree: cones stacked one over the next, [foot, tip, radius, turn] each, coloured
// [skirt, tier's tip, cap's skirt, cap's tip], so the whole runs from dark at the foot to
// pale at the top. The cones are open beneath: from the air nobody sees under them.
function farTiers(G, cones, [lo, mid, capLo, hi], sides) {
  cones.forEach(([yb, yt, r, turn], c) => {
    const top = c === cones.length - 1, foot = top ? capLo : lo, tip = top ? hi : mid;
    for (let i = 0; i < sides; i++) {
      const a0 = turn + (i / sides) * Math.PI * 2, a1 = turn + ((i + 1) / sides) * Math.PI * 2;
      G.tri([0, yt, 0], [Math.cos(a1) * r, yb, Math.sin(a1) * r], [Math.cos(a0) * r, yb, Math.sin(a0) * r], tip, foot, foot);
    }
  });
}

function spruce(lod) {
  const G = new Geo();
  if (lod === 2) {
    // far: two stacked tiers of four faces, dark at the skirt and pale at the tip, the upper
    // turned against the lower, so from above it is a pale middle in a dark ring
    farTiers(G, [[0.08, 0.56, 0.25, 0], [0.42, 1, 0.15, 0.785]], [0x1c1d22, 0x3e545b, 0x2a2f32, 0x94a6b1], 4);
    return G.build();
  }
  const tiers = lod === 0 ? 6 : 3;
  const spokes = lod === 0 ? 5 : 4;
  trunk(G, 0.03, 0.016, 0, 0.32, lod === 0 ? 5 : 4, TRUNK);
  const y0 = 0.1, y1 = 1.0;
  const step = (y1 - y0 - 0.1) / tiers;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1 || 1);
    const yb = y0 + i * step;
    const yt = yb + step * (lod === 0 ? 2.1 : 1.9);
    const r = 0.25 * (1 - k * 0.82) + 0.02;
    const top = mixHex(0x21252c, 0x3e545b, 0.25 + k * 0.6);
    const tip = mixHex(0x3e545b, 0x4f7368, k * 0.8);
    tier(G, yb, Math.min(yt, 1.0), r, spokes, 0.035 + 0.02 * (1 - k), top, tip, lod === 0 && i < 2 ? 0x1c1d22 : 0, i * 0.7);
  }
  return G.build();
}

function fir(lod) {
  const G = new Geo();
  if (lod === 2) {
    // far: a broad low tier and a round cap, five faces each
    farTiers(G, [[0.18, 0.62, 0.31, 0], [0.5, 1, 0.2, 0.63]], [0x181c20, 0x353e50, 0x21252c, 0x667389], 5);
    return G.build();
  }
  const tiers = lod === 0 ? 5 : 3;
  const spokes = lod === 0 ? 6 : 4;
  trunk(G, 0.04, 0.02, 0, 0.4, lod === 0 ? 5 : 4, BARK);
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1 || 1);
    const yb = 0.16 + i * 0.16;
    const yt = Math.min(1, yb + 0.34);
    const r = 0.34 * Math.sin((1 - k * 0.85) * 1.45) + 0.03;
    const top = mixHex(0x1c1d22, 0x353e50, 0.3 + k * 0.5);
    const tip = mixHex(0x2a2f32, 0x49573d, 0.4 + k * 0.5);
    tier(G, yb, yt, r, spokes, 0.02, top, tip, lod === 0 && i < 2 ? 0x181c20 : 0, i * 1.3);
  }
  return G.build();
}

function snag(lod) {
  const G = new Geo();
  const pale = 0x6c7983, mid = 0x5d666d;
  trunk(G, 0.032, 0.008, 0, 1.0, lod === 0 ? 5 : 4, pale);
  if (lod === 0) {
    // broken limbs
    const limbs = [[0.42, 0.4, 0.13, -0.3], [0.58, 2.2, 0.1, 0.35], [0.7, 4.1, 0.08, -0.2], [0.33, 5.3, 0.09, 0.5]];
    for (const [y, a, len, tilt] of limbs) {
      const dx = Math.cos(a), dz = Math.sin(a);
      const p0 = [dx * 0.01, y, dz * 0.01], p1 = [dx * len, y + tilt * len, dz * len];
      const w = 0.008;
      G.tri(p0, p1, [p0[0], p0[1] + w * 2, p0[2]], mid);
      G.tri([p0[0] + dz * w, p0[1], p0[2] - dx * w], p1, p0, mid);
    }
  }
  return G.build();
}

// ---------------------------------------------------------------- limbs and stems
// (for anything with a tri(a, b, c, color): the trees here, a Builder in gfx/wild.js)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// A triangle, turned to face away from a point inside the shape.
export function facing(G, from, a, b, c, color) {
  const n = cross(sub(b, a), sub(c, a)), m = sub([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], from);
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) G.tri(a, b, c, color); else G.tri(a, c, b, color);
}
// A limb from p0 to p1, round its own line: r0 thick at p0, r1 at p1 (0: a point).
// color: a hex, or (side) -> hex. Returns the points round each end, for closing them.
export function bough(G, p0, p1, r0, r1, sides, color, phase = 0) {
  const d = unit(sub(p1, p0));
  let u = cross(d, [0, 1, 0]);
  if (Math.hypot(u[0], u[1], u[2]) < 1e-3) u = [1, 0, 0];
  u = unit(u);
  const v = cross(d, u);
  const at = (p, r, k) => { const a = phase + (k / sides) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]; };
  const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
  for (let k = 0; k < sides; k++) {
    const col = typeof color === 'function' ? color(k) : color;
    if (r1 <= 0) { facing(G, mid, at(p0, r0, k), p1, at(p0, r0, k + 1), col); continue; }
    facing(G, mid, at(p0, r0, k), at(p1, r1, k), at(p1, r1, k + 1), col);
    facing(G, mid, at(p0, r0, k), at(p1, r1, k + 1), at(p0, r0, k + 1), col);
  }
  const round = (p, r) => Array.from({ length: sides }, (_, k) => at(p, r, k));
  return [round(p0, r0), round(p1, r1)];
}
// A standing stem through [x, y, z, radius] from the foot up, its rings level, closed to a
// tip where the radius is 0. color: a hex, or (ring, side) -> hex.
export function column(G, line, sides, color, phase = 0) {
  const ringAt = ([x, y, z, r]) => (r <= 0 ? [[x, y, z]] : Array.from({ length: sides }, (_, k) => { const a = phase + (k / sides) * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }));
  for (let i = 0; i < line.length - 1; i++) {
    const lo = ringAt(line[i]), hi = ringAt(line[i + 1]);
    const mid = [(line[i][0] + line[i + 1][0]) / 2, (line[i][1] + line[i + 1][1]) / 2, (line[i][2] + line[i + 1][2]) / 2];
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides, col = typeof color === 'function' ? color(i, k) : color;
      if (hi.length === 1) { facing(G, mid, lo[k], hi[0], lo[k1], col); continue; }
      facing(G, mid, lo[k], hi[k], hi[k1], col);
      facing(G, mid, lo[k], hi[k1], lo[k1], col);
    }
  }
}

// An old pine, three or four hundred years of it: a thick trunk flared at the foot and bare
// for the first twenty metres but for a few dead limbs, then a broad open crown of flat
// heavy pads, each held out to its own side on a limb with the trunk showing between them,
// the top blunt. Nothing like the spires round it. Far off: a trunk under one wide lump.
function oldPine(lod) {
  const G = new Geo();
  const dead = 0x5d666d, bone = 0x6c7983, plate = mixHex(BARK, 0x4f5d73, 0.3);
  const p = (a, r, y, ox = 0, oz = 0) => [ox + Math.cos(a) * r, y, oz + Math.sin(a) * r];
  if (lod === 2) {
    column(G, [[0, 0, 0, 0.024], [0, 0.5, 0, 0.014]], 3, TRUNK);
    const s = 6, ox = 0.015, oz = -0.01, apex = [0.005, 1, 0], foot = [0, 0.44, 0];
    for (let i = 0; i < s; i++) {
      const a0 = (i / s) * Math.PI * 2, a1 = ((i + 1) / s) * Math.PI * 2, wide = 0.19 + 0.03 * (i % 2);
      // pale on its blunt top, dark at the rim and beneath
      G.tri(apex, p(a1, 0.12, 0.85, ox, oz), p(a0, 0.12, 0.85, ox, oz), 0x94a6b1, 0x4f5d73, 0x4f5d73);
      G.tri(p(a0, 0.12, 0.85, ox, oz), p(a1, 0.12, 0.85, ox, oz), p(a1, wide, 0.6, ox, oz), 0x4f5d73, 0x4f5d73, 0x21252c);
      G.tri(p(a0, 0.12, 0.85, ox, oz), p(a1, wide, 0.6, ox, oz), p(a0, wide, 0.6, ox, oz), 0x4f5d73, 0x21252c, 0x21252c);
      G.tri(foot, p(a0, wide, 0.6, ox, oz), p(a1, wide, 0.6, ox, oz), 0x181c20);
    }
    return G.build();
  }
  const near = lod === 0;
  // the trunk: flared at the foot, a slow bend in it, going on up through the crown
  const line = near ? [[0, -0.012, 0, 0.036], [0, 0.03, 0, 0.024], [0.007, 0.3, -0.004, 0.019], [-0.004, 0.62, 0.006, 0.013], [0.004, 0.92, 0, 0.004]]
    : [[0, -0.012, 0, 0.03], [0.004, 0.45, 0, 0.017], [0, 0.9, 0, 0.004]];
  column(G, line, near ? 6 : 4, (i, k) => ((k + i) % 3 === 0 ? plate : k % 2 ? BARK : TRUNK), 0.2);
  if (near) {
    // its roots, four ridges running out over the ground
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + 0.5 + (j % 2) * 0.3, len = 0.06 + 0.012 * (j % 3), side = [-Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012];
      const foot = p(a, 0.022, 0.04), tip = p(a, len, -0.012), under = p(a, 0.03, -0.03);
      facing(G, under, [foot[0] * 1.2 + side[0], -0.012, foot[2] * 1.2 + side[2]], tip, foot, TRUNK);
      facing(G, under, [foot[0] * 1.2 - side[0], -0.012, foot[2] * 1.2 - side[2]], foot, tip, BARK);
    }
  }
  // dead limbs low on the trunk: pale, bare, broken short
  const limbs = [[0.2, 0.7, 0.07, -0.25], [0.27, 2.9, 0.1, 0.2], [0.33, 4.6, 0.06, 0.45], [0.39, 1.6, 0.085, 0.1]];
  for (const [y, a, len, tilt] of near ? limbs : limbs.slice(1, 3)) {
    const dx = Math.cos(a), dz = Math.sin(a);
    bough(G, [dx * 0.012, y, dz * 0.012], [dx * len, y + tilt * len, dz * len], 0.0065, 0, 3, (k) => (k ? dead : bone));
  }
  // the crown's pads: [off-center x, z, foot, thickness, radius]
  const pads = near ? [[0.065, 0.02, 0.45, 0.07, 0.115], [-0.07, -0.035, 0.53, 0.08, 0.135], [0.025, 0.075, 0.61, 0.08, 0.145], [-0.025, -0.065, 0.7, 0.09, 0.15], [0.045, -0.012, 0.79, 0.09, 0.135], [-0.012, 0.012, 0.87, 0.13, 0.115]]
    : [[0.05, 0.02, 0.47, 0.09, 0.135], [-0.045, -0.045, 0.62, 0.1, 0.16], [0.025, 0.025, 0.76, 0.11, 0.15], [-0.01, 0.01, 0.87, 0.13, 0.115]];
  pads.forEach(([ox, oz, yb, thick, r], i) => {
    const k = i / (pads.length - 1);
    const top = mixHex(0x1c1d22, 0x353e50, 0.3 + k * 0.5), tip = mixHex(0x2a2f32, 0x49573d, 0.35 + k * 0.5);
    tier(G, yb, yb + thick, r, near ? 5 : 4, 0.012, top, tip, near || i < 2 ? 0x181c20 : 0, i * 1.1, ox, oz, 0.74);
    // the limb that holds it out from the trunk
    if (near) bough(G, [0, yb - 0.09, 0], [ox * 0.9, yb + 0.01, oz * 0.9], 0.0085, 0.004, 3, (s) => (s ? BARK : plate));
  });
  return G.build();
}

// A loose clump of leaves round a point: ten facets, a ragged ring of five with a point over
// it and one under, pale above and dark beneath.
function clump(G, c, rx, ry, rz, seed, top, mid, under) {
  const j = (n) => hash(seed, n), a0 = j(0) * 6.283;
  const rim = Array.from({ length: 5 }, (_, k) => { const a = a0 + (k / 5) * Math.PI * 2, r = 0.75 + 0.45 * j(k + 1); return [c[0] + Math.cos(a) * rx * r, c[1] + (j(k + 7) - 0.5) * ry * 0.9, c[2] + Math.sin(a) * rz * r]; });
  const up = [c[0] + (j(13) - 0.5) * rx * 0.5, c[1] + ry, c[2] + (j(14) - 0.5) * rz * 0.5], down = [c[0] + (j(15) - 0.5) * rx * 0.4, c[1] - ry * 0.85, c[2]];
  for (let k = 0; k < 5; k++) {
    facing(G, c, rim[k], up, rim[(k + 1) % 5], j(k + 20) < 0.5 ? top : mid);
    facing(G, c, rim[k], down, rim[(k + 1) % 5], under);
  }
}

// A birch of this coast (form 0: one stem; 1: a clump of three; 2: two stems, bare). Thin
// white stems flecked with black, dark at the foot, leaning apart as they rise; high up a
// few small loose clumps of pale grey-green leaf on twigs, with air between them.
function birch(lod, form) {
  const G = new Geo();
  const white = 0xedf0f1, snow = 0xc4ced4, pale = 0x94a6b1, fleck = 0x20242a, foot = 0x353e50, twig = 0x4f5d73;
  const sage = 0x8ca893, mist = 0x6a7972, sea = 0x4f7368;
  // each stem: where it stands, where its tip is, how tall, how thick
  const stems = [
    [[0, 0, 0.025, -0.012, 1, 0.014]],
    [[0.012, 0, 0.075, 0.025, 1, 0.012], [-0.012, 0.01, -0.1, 0.05, 0.84, 0.01], [0, -0.014, -0.02, -0.11, 0.7, 0.009]],
    [[0.008, 0, 0.05, 0.01, 1, 0.012], [-0.01, 0.004, -0.085, 0.04, 0.78, 0.009]],
  ][form];
  const tips = [];
  stems.forEach(([x0, z0, x1, z1, h, r], s) => {
    const at = (t, rr) => [x0 + (x1 - x0) * t * t + Math.sin(t * 3 + s) * 0.006 * (1 - t), h * t, z0 + (z1 - z0) * t * t, rr];
    const bark = (i, k) => (lod === 0 && i === 0 ? (k % 2 ? foot : mixHex(foot, pale, 0.4)) : k === 0 ? white : k === 1 ? snow : hash(i * 7 + s, k + form) < 0.3 ? fleck : pale);
    if (lod === 2) column(G, [at(0, r * 1.2), at(1, 0)], 3, bark, s);
    else if (lod === 1) column(G, [at(0, r * 1.2), at(0.5, r * 0.7), at(1, 0)], 3, bark, s);
    else column(G, [[x0, -0.012, z0, r * 1.5], at(0.1, r), at(0.5, r * 0.7), at(0.8, r * 0.4), at(1, 0)], s === 0 ? 4 : 3, bark, s);
    tips.push(at(1, 0));
    if (lod === 2) return;
    // what the stem carries: [how far up it, how far out, which way, size]
    const hold = form === 2
      ? (lod === 0 ? [[0.55, 0.11, 0.6, 0], [0.68, 0.1, 2.9, 0], [0.78, 0.085, 4.4, 0], [0.88, 0.06, 1.7, 0]] : [[0.6, 0.11, 0.6, 0], [0.78, 0.085, 3.4, 0]])
      : lod === 0 ? (s === 0 ? (form === 0 ? [[0.66, 0.07, 0.9, 0.075], [0.76, 0.06, 3.9, 0.085], [0.86, 0.05, 1.6, 0.085], [0.93, 0.04, 4.6, 0.075], [0.995, 0.01, 0, 0.06]] : [[0.72, 0.065, 0.9, 0.08], [0.86, 0.05, 3.6, 0.085], [0.98, 0.015, 0, 0.065]])
        : [[0.8, 0.045, 2.2 + s, 0.075], [0.95, 0.03, 5 + s, 0.075]])
        : [[0.88, 0.04, 1 + s * 2, s === 0 ? 0.13 : 0.11]];
    for (const [t, out, turn, size] of hold) {
      const from = at(t - 0.12, 0), a = turn + s * 2.1, c = [at(t, 0)[0] + Math.cos(a) * out, at(t, 0)[1] + out * (form === 2 ? 1.3 : 0.3), at(t, 0)[2] + Math.sin(a) * out];
      if (form === 2 || (lod === 0 && out > 0.048)) bough(G, from, c, form === 2 ? 0.0055 : 0.004, 0, 3, form === 2 ? (k) => (k ? twig : pale) : twig);
      if (size) clump(G, c, size * 0.9, size * 0.85, size * 0.8, s * 13 + Math.round(t * 100) + form, sage, mist, sea);
    }
  });
  if (lod === 2 && form !== 2) {
    // far: one pale clump over the stems
    const c = [0, 0.84, 0];
    for (const t of tips) { c[0] += t[0] / tips.length; c[2] += t[2] / tips.length; }
    clump(G, c, 0.12 + 0.03 * form, 0.13, 0.11 + 0.03 * form, 5 + form, sage, mist, sea);
  }
  return G.build();
}

// A spruce or fir for walking among (where the ship has landed): the same tree, its crown
// lifted up its trunk, so its lowest boughs hang high overhead and the trunks stand clear
// (crownBase: where the crown now begins, of the tree's height; the trunk lengthened to
// meet it). The trunk is told from the crown by its radius.
function walkify(geo, crownBase, trunkMax) {
  const g = geo.clone(), p = g.attributes.position;
  const stretch = (crownBase + 0.2) / trunkMax;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i)), y = p.getY(i);
    const isTrunk = r > 0.001 && r <= 0.045;
    p.setY(i, isTrunk ? y * stretch : crownBase + y * (1 - crownBase));
    // (here, half as thick: the trunk must match what you bump into)
    if (isTrunk) { p.setX(i, p.getX(i) * 0.5); p.setZ(i, p.getZ(i) * 0.5); }
  }
  g.computeBoundingSphere();
  return g;
}

let _geos = null;
// [kind][lod] -> geometry, the kinds as KIND of gfx/stands.js names them: spruce, fir, snag;
// the spruce and fir to walk among (their crowns lifted high, so the trunks stand clear
// around you), and the same young, lifted further for being lower; the old pine; the birches.
export function treeGeometries() {
  if (!_geos) {
    const lods = (f) => [f(0), f(1), f(2)];
    const s = lods(spruce), f = lods(fir);
    _geos = [];
    _geos[KIND.spruce] = s;
    _geos[KIND.fir] = f;
    _geos[KIND.snag] = [snag(0), snag(1), snag(1)];
    _geos[KIND.walkSpruce] = s.map((g) => walkify(g, 0.32, 0.32));
    _geos[KIND.walkFir] = f.map((g) => walkify(g, 0.3, 0.4));
    _geos[KIND.youngSpruce] = s.map((g) => walkify(g, 0.42, 0.32));
    _geos[KIND.youngFir] = f.map((g) => walkify(g, 0.42, 0.4));
    _geos[KIND.oldPine] = lods(oldPine);
    _geos[KIND.birch] = lods((l) => birch(l, 0));
    _geos[KIND.birchClump] = lods((l) => birch(l, 1));
    _geos[KIND.birchBare] = lods((l) => birch(l, 2));
  }
  return _geos;
}
