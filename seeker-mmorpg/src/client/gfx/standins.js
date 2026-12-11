import * as THREE from 'three';
import { Builder, mat, roughen } from './build.js';

// The props the scene has no hand-placed model for (gfx/terrain.js places them), each drawn
// from its size in legend.props:
//   { "<prop>": { "h": meters, "w": meters, "shape": "conifer" | "broadleaf" | "stump" |
//                 "bush" | "tuft" | "rock" | "thing", "color": a palette name } }
// One instanced mesh per prop, each tile's copy a little taller or shorter, wider or
// narrower, turned, and lighter or darker, always the same way for the same tile.
//
// Most have a model now, made here from code in the pines' manner (gfx/trees.js): a few
// dozen flat facets in the Codex palette, one unit tall and one unit wide, standing on
// y = 0, never the same from two sides so the turn of each copy shows. By shape: the
// broadleaf is a young birch, the stump a burnt pine snapped off, the bush a juniper (the
// props that use those shapes). By name, where the shape is shared: reed, fern, the
// waymark (marker), the furnace, lit and cold, the cut stump, the standing stone and the
// offering stone. A prop with neither is still a plain stand-in shape: tuft, rock, thing,
// conifer. (The birch of the land is a tree now, gfx/trees.js; things measured in metres,
// long or lit, are in gfx/wild.js.)
//
// The instance is tinted with the prop's legend colour, so each model is coloured against
// the colour it was made for (its DESIGN): with that legend colour it shows its palette
// colours exactly, with another it is tinted by the difference.

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// a seeded random sequence, so every model is made the same each time
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rgb = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

// The palette colours the models use (gfx/palette.js), by what they are here.
const C = {
  black: 0x181c20, char: 0x20242a, soot: 0x2a2f32, slate: 0x353e50, stone: 0x4f5d73, grey: 0x667389, pale: 0x94a6b1,
  snow: 0xc4ced4, white: 0xedf0f1, blue: 0x758399,
  dark: 0x2a2f32, deep: 0x353e50, teal: 0x3e545b, sea: 0x4f7368, sage: 0x8ca893, mist: 0x6a7972,
  moss: 0x49573d, fern: 0x779051, earth: 0x61554c, straw: 0x796e58, ember: 0xd9673a,
};

// ---------------------------------------------------------------- building blocks
// A triangle with a colour at each corner, straight into a Builder.
function tri(B, a, b, c, ca, cb = ca, cc = ca) {
  B.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (const h of [ca, cb, cc]) B.col.push(...rgb(h));
  B.emi.push(0, 0, 0);
}
// A leaf or a blade: seen from both sides.
function both(B, a, b, c, ca, cb = ca, cc = ca) { tri(B, a, b, c, ca, cb, cc); tri(B, a, c, b, ca, cc, cb); }
// A skin over rings of points (each ring the same count, its angle growing from x toward z,
// as ring() makes them; from the bottom up), facing out; color(ring, side) gives each facet.
// A ring of one point closes the skin to a tip.
function skin(B, rings, color) {
  for (let i = 0; i < rings.length - 1; i++) {
    const lo = rings[i], hi = rings[i + 1], n = lo.length;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n, c = color(i, k);
      if (hi.length === 1) { tri(B, lo[k], hi[0], lo[k1], c); continue; }
      tri(B, lo[k], hi[k], hi[k1], c);
      tri(B, lo[k], hi[k1], lo[k1], c);
    }
  }
}
// A ring round a point: sides points at radius r, turned by phase.
const ring = (x, y, z, r, sides, phase = 0, wobble = null) => Array.from({ length: sides }, (_, k) => {
  const a = phase + (k / sides) * Math.PI * 2, rr = wobble ? r * (1 + wobble(k)) : r;
  return [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr];
});
// A stem through points, its radius from rad(t) along it, its tip closed when rad is 0.
function stem(B, pts, rad, sides, color, phase = 0) {
  const n = pts.length - 1;
  skin(B, pts.map((p, i) => (rad(i / n) <= 0 ? [p] : ring(p[0], p[1], p[2], rad(i / n), sides, phase))), color);
}
// A lump of rock or foliage: a roughened icosahedron (20 facets; small: an octahedron, 8),
// coloured face by face from the height of the face in the lump (-1 underneath to 1 on top)
// and a random number.
function lump(B, x, y, z, rx, ry, rz, turn, seed, color, rough = 0.32, small = false) {
  const g = roughen(small ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0), rough, seed), R = rng(seed);
  B.add(g, mat(x, y, z, 0, turn, 0, rx, ry, rz), (cx, cy) => color(cy / (small ? 0.34 : 0.8), R()), 0, { flat: true });
}
// Stands for fire (a colour no model uses): finish() makes it the ember, over-bright, so it
// reads as light at dusk.
const GLOW = 0xff00ff;
const FIRE = rgb(C.ember).map((v, i) => v * [1.7, 1.25, 1.1][i]);
// The finished geometry, its colours set against the colour it was made for.
function finish(B, design) {
  const g = B.build();
  g.deleteAttribute('emissive');
  const d = rgb(design), c = g.attributes.color.array;
  for (let i = 0; i < c.length; i += 3) {
    if (c[i] === 1 && c[i + 1] === 0 && c[i + 2] === 1) { c[i] = FIRE[0]; c[i + 1] = FIRE[1]; c[i + 2] = FIRE[2]; }
    c[i] /= d[0]; c[i + 1] /= d[1]; c[i + 2] /= d[2];
  }
  return g;
}

// ---------------------------------------------------------------- the models
// The burn's three are everywhere there (tens of thousands of each on the strip) and are
// drawn at one level of detail near and far, so they are kept to a few dozen facets each.

// A young birch of the burn: a thin white trunk, a little bent, flecked with black, dark at
// the foot, and a small pale crown of two loose clumps high up. Sways.
function birch() {
  const B = new Builder(), R = rng(7);
  const pts = [[0, -0.02, 0], [0.004, 0.07, 0], [0.014, 0.52, -0.006], [0.004, 1.0, 0.004]];
  stem(B, pts, (t) => (t >= 1 ? 0 : 0.03 * (1 - t) + 0.007), 4, (i, k) => {
    if (i === 0) return k % 2 ? C.slate : mixHex(C.slate, C.pale, 0.4);
    return k === 0 ? C.white : k === 1 ? C.snow : k === 2 && R() < 0.3 ? C.char : C.pale;
  }, 0.4);
  // the crown: two small loose clumps up the top of the trunk, turned each its own way
  const leaf = (up, r) => (up > 0.45 ? (r < 0.55 ? C.sage : mixHex(C.sage, C.snow, 0.3)) : up > -0.25 ? (r < 0.5 ? C.mist : C.sage) : C.sea);
  lump(B, 0.08, 0.68, 0.04, 0.19, 0.12, 0.16, 1.7, 12, leaf);
  lump(B, -0.03, 0.85, -0.03, 0.2, 0.15, 0.18, 0.3, 11, leaf);
  return finish(B, C.snow);
}

// A burnt pine, snapped: a charred trunk on a spread of roots, its top a ragged break of
// pale splintered wood, a scar where the bark fell away, one stub of a branch.
function burntStump() {
  const B = new Builder(), R = rng(21), S = 5;
  const wob = (k) => (hash(k, 3) - 0.5) * 0.12;
  // the break: ragged, each point of it at its own height, a little higher on one side
  const tear = [0.14, 0.04, 0.09, 0.0, 0.17];
  const top = ring(0.015, 0, 0, 0.3, S, 0, wob).map((p, k) => [p[0], 0.74 + tear[k], p[2]]);
  skin(B, [ring(0, -0.02, 0, 0.46, S, 0, wob), ring(0, 0.1, 0, 0.35, S, 0, wob), top], (i, k) => {
    if (k === 2 && i === 1) return C.stone; // the scar
    return R() < 0.5 ? C.black : C.char;
  });
  const mid = [0.02, 0.78, 0];
  for (let k = 0; k < S; k++) tri(B, top[k], mid, top[(k + 1) % S], C.char, k % 2 ? C.grey : C.stone, C.char);
  // splinters left standing on the high side
  for (const [k, h, r] of [[4, 0.11, 0.07], [0, 0.07, 0.06]]) {
    const p = top[k], bx = p[0] * 0.8, bz = p[2] * 0.8;
    stem(B, [[bx, p[1] - 0.04, bz], [bx * 0.95, p[1] + h, bz * 0.95]], (t) => r * (1 - t), 3, (i, kk) => (kk ? C.grey : C.pale));
  }
  stem(B, [[0.22, 0.42, -0.1], [0.42, 0.48, -0.18]], (t) => 0.05 * (1 - t), 3, () => C.char);
  // the roots, three ridges spread over the ground
  for (let j = 0; j < 3; j++) {
    const a = j * 2.2 + 0.9, ca = Math.cos(a), sa = Math.sin(a), sx = -sa * 0.08, sz = ca * 0.08;
    const foot = [ca * 0.36, 0.15, sa * 0.36], tip = [ca * 0.74, -0.01, sa * 0.74];
    tri(B, [ca * 0.36 + sx, -0.01, sa * 0.36 + sz], tip, foot, C.char, C.black, C.soot);
    tri(B, [ca * 0.36 - sx, -0.01, sa * 0.36 - sz], foot, tip, C.black, C.soot, C.char);
  }
  return finish(B, C.black);
}

// A juniper on the scree: a dark low mound of two bristling lumps, its top a little paler where the
// light finds it, and a dead silver twig poking out of it.
function juniper() {
  const B = new Builder();
  const shade = (up, r) => (up > 0.5 ? (r < 0.35 ? C.sea : C.teal) : up > -0.2 ? (r < 0.5 ? C.deep : C.teal) : C.dark);
  lump(B, -0.06, 0.42, 0.02, 0.42, 0.56, 0.38, 0.2, 31, shade, 0.6);
  lump(B, 0.26, 0.24, -0.06, 0.34, 0.36, 0.34, 1.1, 32, shade, 0.5, true);
  stem(B, [[0.18, 0.42, 0.12], [0.44, 0.8, 0.3]], (t) => 0.025 * (1 - t), 3, (i, k) => (k ? C.grey : C.pale));
  return finish(B, C.deep);
}

// Reeds: a clump of pale stalks leaning out from one root, green at the foot, some with a
// dark seed head, and long blades bending over.
function reed() {
  const B = new Builder(), R = rng(41);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4 + R() * 0.6, d = 0.04 + R() * 0.2, h = 0.55 + R() * 0.45, lean = 0.08 + R() * 0.14;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d, tx = Math.cos(a) * (d + lean), tz = Math.sin(a) * (d + lean);
    const base = ring(bx, -0.02, bz, 0.032, 3, a), tip = [tx, h, tz];
    const top = i % 3 === 0 ? C.white : C.snow;
    for (let k = 0; k < 3; k++) tri(B, base[k], tip, base[(k + 1) % 3], C.sea, top, k ? C.mist : C.sea);
    if (i % 3 === 0) {
      // the head: a narrow spindle just under the tip, nodding
      const hy = h * 0.86, hx = bx + (tx - bx) * 0.86, hz = bz + (tz - bz) * 0.86;
      B.add(new THREE.OctahedronGeometry(1, 0), mat(hx, hy, hz, 0.3 * Math.sin(a), a, 0.3 * Math.cos(a), 0.035, 0.08, 0.035), (x, y) => (y > 0 ? C.straw : C.earth), 0, { flat: true });
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.5 + R() * 0.4, out = 0.32 + R() * 0.16, up = 0.42 + R() * 0.2;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * 0.028, sz = dx * 0.028;
    const p0 = [dx * 0.03, -0.01, dz * 0.03], p1 = [dx * out * 0.45, up, dz * out * 0.45], p2 = [dx * out, up * 0.72, dz * out];
    both(B, [p0[0] + sx, p0[1], p0[2] + sz], [p0[0] - sx, p0[1], p0[2] - sz], [p1[0] - sx * 0.6, p1[1], p1[2] - sz * 0.6], C.sea, C.sea, C.mist);
    both(B, [p0[0] + sx, p0[1], p0[2] + sz], [p1[0] - sx * 0.6, p1[1], p1[2] - sz * 0.6], [p1[0] + sx * 0.6, p1[1], p1[2] + sz * 0.6], C.sea, C.mist, C.mist);
    both(B, [p1[0] + sx * 0.6, p1[1], p1[2] + sz * 0.6], [p1[0] - sx * 0.6, p1[1], p1[2] - sz * 0.6], p2, C.mist, C.mist, C.pale);
  }
  return finish(B, C.pale);
}

// A fern by the warm pools: seven fronds rising from the root and arching over, their
// leaflets in pairs, smaller toward the tip, dark at the rachis and bright at the edge.
function fern() {
  const B = new Builder(), R = rng(51), SEG = 5;
  for (let f = 0; f < 7; f++) {
    const a = f * 0.898 + R() * 0.4, len = 0.44 + R() * 0.06, ht = 0.72 + R() * 0.28;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
    const at = (s) => {
      const y = s < 0.5 ? ht * Math.sin((s / 0.5) * Math.PI * 0.5) : ht * (1 - 0.75 * ((s - 0.5) / 0.5) ** 2);
      return [dx * len * s, y, dz * len * s];
    };
    for (let i = 0; i < SEG; i++) {
      const s0 = i / SEG, s1 = (i + 1) / SEG, p0 = at(s0), p1 = at(s1);
      const lf = 0.2 * Math.sin(Math.PI * (0.18 + 0.82 * (s0 + s1) / 2)) * (1 - s0 * 0.35);
      const inner = mixHex(C.moss, C.fern, 0.45 + s0 * 0.5), edge = s0 > 0.55 ? mixHex(C.fern, C.sage, 0.2) : C.fern;
      for (const side of [1, -1]) {
        const tip = [(p0[0] + p1[0]) / 2 + sx * lf * side + dx * lf * 0.5, (p0[1] + p1[1]) / 2 - lf * 0.35, (p0[2] + p1[2]) / 2 + sz * lf * side + dz * lf * 0.5];
        both(B, p0, p1, tip, inner, inner, edge);
      }
    }
  }
  // a fiddlehead, still curled, in the middle
  B.add(new THREE.OctahedronGeometry(1, 0), mat(0.02, 0.36, 0.0, 0.4, 0.5, 0, 0.04, 0.05, 0.04), C.sage, 0, { flat: true });
  stem(B, [[0, 0, 0], [0.02, 0.33, 0]], (t) => 0.014 * (1 - t * 0.6), 3, () => C.moss);
  return finish(B, C.fern);
}

// A waymark: flat stones stacked on one another, each a little smaller and turned, and on
// top one pale stone set on its edge, pointing the way.
function waymark() {
  const B = new Builder();
  const stones = [[0.08, 0.5, 0.09, C.stone], [0.25, 0.43, 0.08, C.grey], [0.4, 0.37, 0.075, C.blue], [0.54, 0.31, 0.07, C.grey], [0.67, 0.26, 0.065, C.blue]];
  stones.forEach(([y, r, h, c], i) => {
    const off = (hash(i, 9) - 0.5) * 0.08;
    lump(B, off, y, -off * 0.6, r, h, r * 0.86, i * 1.9, 61 + i, (up, rr) => (up > 0.4 ? mixHex(c, C.pale, 0.25 + rr * 0.2) : up < -0.4 ? C.slate : c));
  });
  B.add(roughen(new THREE.BoxGeometry(0.34, 0.3, 0.1, 1, 1, 1).toNonIndexed(), 0.04, 66), mat(0.03, 0.84, 0, 0, 0.3, 0.18),
    (x, y) => (y > 0.1 ? C.white : C.snow), 0, { flat: true });
  return finish(B, C.blue);
}

// A furnace of Kiln: a bottle of dark stone courses on a pale plinth, black with soot toward
// its chimney, a dark iron band round its belly, and three stoking mouths round its foot. A
// lit one glows at the mouths and in the chimney's throat; a cold one is black there, its
// chimney broken.
function furnace(lit) {
  const B = new Builder(), R = rng(lit ? 71 : 72), S = 8;
  const wob = (k) => (hash(k, lit ? 5 : 6) - 0.5) * 0.04;
  const profile = [[0.5, -0.06], [0.5, 0.1], [0.45, 0.12], [0.45, 0.28], [0.465, 0.28], [0.465, 0.33], [0.45, 0.33], [0.44, 0.44], [0.39, 0.56], [0.27, 0.68], [0.17, 0.76], [0.15, 0.93], [0.175, 0.94], [0.175, 1.0], [0.12, 1.0], [0.12, 0.9]];
  const rings = profile.map(([r, y], i) => {
    const rr = ring(0, y, 0, r, S, 0.2, wob);
    // the cold one's chimney: broken off, ragged
    if (!lit && i >= 11) for (const [k, p] of rr.entries()) p[1] = 0.8 + (y - 0.8) * 0.6 - hash(k, i) * 0.05;
    return rr;
  });
  skin(B, rings, (i, k) => {
    if (i === 0) return C.grey; // the plinth
    if (i === 1) return C.stone;
    if (i >= 3 && i <= 5) return C.black; // the iron band
    if (i === 14) return lit ? GLOW : C.black; // the chimney's throat
    if (i >= 10) return R() < 0.5 ? C.black : C.char; // soot
    const course = (i + (k % 2)) % 2 ? C.slate : mixHex(C.slate, C.stone, 0.55);
    return i >= 8 ? mixHex(course, C.char, 0.5) : R() < 0.15 ? C.soot : course;
  });
  if (lit) { // the fire inside, seen from above
    const throat = ring(0, 0.9, 0, 0.12, S, 0.2);
    for (let k = 0; k < S; k++) tri(B, throat[k], [0, 0.9, 0], throat[(k + 1) % S], GLOW);
  }
  // the mouths: a dark frame of stone, its arch filled with fire or with black
  for (let m = 0; m < 3; m++) {
    const a = 0.5 + m * 2.094, ca = Math.cos(a), sa = Math.sin(a), ry = Math.PI / 2 - a;
    B.box(0.2, 0.2, 0.08, mat(ca * 0.455, 0.2, sa * 0.455, 0, ry, 0), C.char);
    B.box(0.26, 0.04, 0.1, mat(ca * 0.46, 0.32, sa * 0.46, 0, ry, 0), C.grey);
    const r = 0.497, t = [-sa, 0, ca], c = [ca * r, 0.19, sa * r], hw = 0.055, hh = 0.06;
    const P = (u, v) => [c[0] + t[0] * u, c[1] + v, c[2] + t[2] * u];
    const fire = lit ? GLOW : C.black;
    tri(B, P(-hw, -hh), P(-hw, hh), P(hw, hh), fire);
    tri(B, P(-hw, -hh), P(hw, hh), P(hw, -hh), fire);
    tri(B, P(-hw, hh), P(0, hh + 0.035), P(hw, hh), fire);
  }
  return finish(B, lit ? C.ember : C.slate);
}

// A pine stump, snapped off under a metre long ago: grey bark flared into three roots, the
// break pale old wood with a dark heart, a hinge of splinters left standing along one edge,
// moss up one side.
function stump() {
  const B = new Builder(), R = rng(81), S = 6;
  const wob = (k) => (hash(k, 8) - 0.5) * 0.14;
  const rise = [0, 0.03, 0.06, 0.02, 0, -0.03];
  const top = ring(0.01, 0, 0, 0.27, S, 0.3, wob).map((p, k) => [p[0], 0.62 + rise[k], p[2]]);
  skin(B, [ring(0, -0.03, 0, 0.4, S, 0.3, wob), ring(0, 0.14, 0, 0.3, S, 0.3, wob), top], (i, k) => {
    if (k === 4 || (k === 3 && i === 0)) return i ? C.moss : C.sea; // the mossed side
    return R() < 0.5 ? C.slate : C.soot;
  });
  const mid = [0.02, 0.63, 0.01];
  for (let k = 0; k < S; k++) tri(B, top[k], mid, top[(k + 1) % S], k % 2 ? C.straw : C.mist, C.earth, C.straw);
  for (const [k, h, r] of [[2, 0.3, 0.09], [1, 0.16, 0.08]]) {
    const p = top[k], bx = p[0] * 0.82, bz = p[2] * 0.82;
    stem(B, [[bx, p[1] - 0.05, bz], [bx * 0.9, p[1] + h, bz * 0.9]], (t) => r * (1 - t), 3, (i, kk) => (kk ? C.grey : C.pale));
  }
  for (let j = 0; j < 3; j++) {
    const a = j * 2.1 + 0.4, ca = Math.cos(a), sa = Math.sin(a), sx = -sa * 0.09, sz = ca * 0.09;
    const foot = [ca * 0.3, 0.16, sa * 0.3], tip = [ca * 0.5, -0.01, sa * 0.5];
    tri(B, [ca * 0.3 + sx, -0.01, sa * 0.3 + sz], tip, foot, C.soot, C.char, j === 1 ? C.moss : C.slate);
    tri(B, [ca * 0.3 - sx, -0.01, sa * 0.3 - sz], foot, tip, C.char, C.slate, C.soot);
  }
  return finish(B, C.char);
}

// A standing stone: a tall slab set on end by somebody, wider than it is deep, narrowing to
// a slanted top; a little off upright, one worked band round it, moss at the foot and rime
// on its head.
function standingStone() {
  const B = new Builder(), R = rng(91), S = 5;
  const wob = (k) => (hash(k, 12) - 0.5) * 0.16;
  const slab = (y, r, lean) => ring(lean, y, 0, r, S, 0.5, wob).map((p) => [p[0], p[1], p[2] * 0.56]);
  const top = slab(0, 0.22, 0.05).map((p, k) => [p[0], 0.92 + [0.08, 0.05, 0, -0.02, 0.04][k], p[2]]);
  skin(B, [slab(-0.04, 0.5, 0), slab(0.1, 0.45, 0.005), slab(0.6, 0.41, 0.03), slab(0.635, 0.4, 0.032), slab(0.85, 0.33, 0.045), top], (i, k) => {
    if (i === 0) return k % 2 ? C.moss : C.slate;
    if (i === 2) return C.soot; // the band
    if (i === 4) return R() < 0.5 ? C.grey : C.blue;
    return R() < 0.3 ? C.slate : R() < 0.6 ? C.stone : mixHex(C.stone, C.grey, 0.5);
  });
  const mid = [0.05, 0.96, 0];
  for (let k = 0; k < S; k++) tri(B, top[k], mid, top[(k + 1) % S], k % 2 ? C.pale : C.snow);
  return finish(B, C.stone);
}

// An offering stone: a low flat table of rock, its top worn into a shallow bowl, dark where
// the wet stands in it, and one small pale thing left there.
function offeringStone() {
  const B = new Builder(), R = rng(95), S = 7;
  const wob = (k) => (hash(k, 14) - 0.5) * 0.14;
  const lip = ring(0, 1, 0, 0.44, S, 0.2, wob).map((p, k) => [p[0], 0.92 + hash(k, 15) * 0.1, p[2]]);
  skin(B, [ring(0, -0.12, 0, 0.4, S, 0.2, wob), ring(0, 0.3, 0, 0.5, S, 0.2, wob), ring(0, 0.8, 0, 0.5, S, 0.2, wob), lip,
    ring(0.02, 0.97, 0, 0.26, S, 0.2, wob), ring(0.02, 0.84, 0, 0.17, S, 0.2), [[0.02, 0.8, 0]]], (i, k) => {
    if (i === 0) return k === 2 ? C.moss : C.slate;
    if (i === 3) return R() < 0.5 ? C.pale : C.blue; // the worn rim
    if (i >= 4) return i === 4 ? C.stone : C.char; // the bowl
    return k === 3 && i === 1 ? C.moss : R() < 0.5 ? C.stone : C.grey;
  });
  B.add(new THREE.OctahedronGeometry(1, 0), mat(0.05, 0.92, 0.03, 0.3, 0.7, 0, 0.05, 0.14, 0.045), (x, y) => (y > 0 ? C.white : C.snow), 0, { flat: true });
  return finish(B, C.grey);
}

// ---------------------------------------------------------------- the plain stand-ins
// For props with no model yet: one unit tall and one unit wide, crowns white (the instance's
// colour shows as it is), trunks a darker share of it.
function join(parts) {
  const pos = [], col = [];
  for (const [g, shade] of parts) {
    const p = (g.index ? g.toNonIndexed() : g).attributes.position.array;
    pos.push(...p);
    for (let i = 0; i < p.length; i += 3) col.push(shade, shade, shade);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
const trunk = (r, h) => [new THREE.CylinderGeometry(r * 0.6, r, h, 5).translate(0, h / 2, 0), 0.45];
const SHAPES = {
  conifer: () => join([trunk(0.05, 0.3), [new THREE.ConeGeometry(0.5, 0.55, 6).translate(0, 0.42, 0), 1], [new THREE.ConeGeometry(0.36, 0.45, 6).translate(0, 0.77, 0), 1.08]]),
  broadleaf: birch,
  stump: burntStump,
  bush: juniper,
  tuft: () => join([0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.3, dx = Math.cos(a) * 0.3, dz = Math.sin(a) * 0.3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.06 * dz, 0, 0.06 * dx, 0.06 * dz, 0, -0.06 * dx, dx, 1 - i * 0.08, dz, 0.06 * dz, 0, -0.06 * dx, -0.06 * dz, 0, 0.06 * dx, dx, 1 - i * 0.08, dz], 3));
    return [g, 0.85 + i * 0.05];
  })),
  rock: () => join([[new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.42, 0), 1]]),
  thing: () => join([[new THREE.BoxGeometry(0.8, 1, 0.8).translate(0, 0.5, 0), 1]]),
  // by name (see NAMED)
  reed, fern, waymark,
  furnace: () => furnace(true),
  'cold furnace': () => furnace(false),
  'cut stump': stump,
  'standing stone': standingStone,
  'offering stone': offeringStone,
};
// Props whose shape is shared with others but which have a model of their own.
const NAMED = { reed: 'reed', fern: 'fern', marker: 'waymark', furnace: 'furnace', 'cold furnace': 'cold furnace', stump: 'cut stump', 'standing stone': 'standing stone', 'offering stone': 'offering stone' };
// the makers' own tools, for the models in metres (gfx/wild.js)
export { C, rng, rgb, mixHex, tri, skin, ring, stem, lump };
const UNKNOWN = { h: 1, w: 0.8, shape: 'thing', color: 'stone4' };

// The shared geometry of a shape, made once.
const made = {};
export const standinGeometry = (shape) => made[shape] || (made[shape] = (SHAPES[shape] || SHAPES.thing)());
// A prop's size, shape and colour from legend.props (its own model's shape, if it has one),
// or a grey thing a metre high.
export function standinDef(props = {}, name) {
  const def = { ...UNKNOWN, ...props[name] };
  if (NAMED[name]) def.shape = NAMED[name];
  if (!SHAPES[def.shape]) def.shape = 'thing';
  return def;
}
