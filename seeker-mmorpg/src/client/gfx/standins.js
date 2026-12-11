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
// waymark (marker), the furnace, lit and cold, the beacon, the well, the vent, the nets,
// the cut stump, the standing stone and the offering stone. A prop with neither is still a
// plain stand-in shape: tuft, rock, thing, conifer. (The birch of the land is a tree now,
// gfx/trees.js; things measured in metres, long or lit, are in gfx/wild.js.)
//
// The instance is tinted with the prop's legend colour, so each model is coloured against
// the colour it was made for (its DESIGN): with that legend colour it shows its palette
// colours exactly, with another it is tinted by the difference.
//
// The camp's things are made here too, in the same manner, but drawn by terrain.js (its
// MODELS) in metres and in their own colours, untinted, some beside a lit part and some
// turned to face the way they stand (campGeometry): the crate, the post, the fire and its
// flames, the bench, the vat, the cairn, the boat, the boulder, the wreck's gun, locker,
// shelf and tins, and the Watch's gate.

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

// ---------------------------------------------------------------- more building blocks
// A slab: a flat outline (points [u, v], u across and v up) given a thickness, its middle
// at z = 0.
function slab(pts, depth) {
  const s = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, steps: 1, curveSegments: 1 }).translate(0, 0, -depth / 2);
}
// A ring squashed to an oval: rx across x, rz across z.
const oval = (x, y, z, rx, rz, sides, phase = 0, wobble = null) =>
  ring(0, 0, 0, 1, sides, phase, wobble).map(([px, , pz]) => [x + px * rx, y, z + pz * rz]);
// A lid over a ring: a fan to a point, facing up (or down, the ring run the other way).
function cap(B, rg, mid, color) {
  for (let k = 0; k < rg.length; k++) tri(B, rg[k], mid, rg[(k + 1) % rg.length], typeof color === 'function' ? color(k) : color);
}
// A triangle facing away from a point inside (out), and, seen from that side, the same
// triangle in another colour (inn): a hull's planks, a basket's iron.
function shell(B, a, b, c, inside, out, inn) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const away = n[0] * (a[0] - inside[0]) + n[1] * (a[1] - inside[1]) + n[2] * (a[2] - inside[2]) >= 0;
  if (!away) [b, c] = [c, b];
  tri(B, a, b, c, out);
  if (inn != null) tri(B, a, c, b, inn);
}
// A box coloured face by face: color(x, y, z) at the middle of each face, in the box's own
// frame before it is placed.
const facets = (B, w, h, d, m, color) => B.add(new THREE.BoxGeometry(w, h, d), m, color, 0, { flat: true });
// A cylinder from a to b (the points as [x, y, z]), its radius ra at a and rb at b.
function rod(B, a, b, ra, rb, sides, color) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1));
  B.add(new THREE.CylinderGeometry(rb, ra, l, sides, 1), m, color, 0, { flat: true });
}

// ---------------------------------------------------------------- the places' things
// Drawn as stand-ins (one unit tall and wide, tinted by their legend colour).

// The Watch's beacon, long unlit: a square stone foot in courses, snow on its top, and on it
// four iron legs drawn in to an iron basket, braced, the basket full of old ash and the
// black ends of the last logs.
function beacon() {
  const B = new Builder(), Q4 = Math.PI / 4;
  const foot = [[0.54, 0], [0.52, 0.1], [0.5, 0.2], [0.48, 0.3]].map(([r, y]) => ring(0, y, 0, r, 4, Q4));
  skin(B, foot, (i, k) => ((i + k) % 2 ? C.slate : mixHex(C.slate, C.stone, 0.5)));
  cap(B, foot[3], [0, 0.3, 0], (k) => (k % 2 ? C.snow : C.pale));
  // the legs, and the bracing between them at two heights, crossed in the lower bay
  const R = (y) => 0.36 + (0.13 - 0.36) * (y - 0.3) / 0.56;
  const at = (k, y) => { const a = Q4 + (k * Math.PI) / 2; return [Math.cos(a) * R(y), y, Math.sin(a) * R(y)]; };
  for (let k = 0; k < 4; k++) {
    rod(B, at(k, 0.3), at(k, 0.87), 0.035, 0.025, 4, C.black);
    for (const y of [0.52, 0.72]) rod(B, at(k, y), at(k + 1, y), 0.018, 0.018, 3, C.char);
    rod(B, at(k, 0.32), at(k + 1, 0.52), 0.016, 0.016, 3, C.soot);
  }
  // the basket: iron outside, soot within, the ash in it grey
  const bowl = [ring(0, 0.86, 0, 0.12, 8, 0.2), ring(0, 0.94, 0, 0.21, 8, 0.2), ring(0, 1.0, 0, 0.25, 8, 0.2)];
  for (let i = 0; i < 2; i++) for (let k = 0; k < 8; k++) {
    const a = bowl[i][k], b = bowl[i][(k + 1) % 8], c = bowl[i + 1][(k + 1) % 8], d = bowl[i + 1][k];
    const o = k % 2 ? C.black : C.char;
    shell(B, a, b, c, [0, 0.95, 0], o, C.soot);
    shell(B, a, c, d, [0, 0.95, 0], o, C.soot);
  }
  cap(B, ring(0, 0.93, 0, 0.2, 8, 0.2), [0.02, 0.95, -0.01], (k) => (k % 3 ? C.grey : C.stone));
  rod(B, [-0.12, 0.93, 0.05], [0.1, 0.99, -0.06], 0.03, 0.025, 4, C.black);
  rod(B, [0.02, 0.93, 0.13], [-0.04, 0.98, -0.12], 0.025, 0.02, 4, C.char);
  return finish(B, C.slate);
}

// The well of the empty village: a ring of stone courses round dark water, its rim worn
// pale, and over it two crooked posts and a beam with the stub of a rope, nothing on it.
function well() {
  const B = new Builder(), S = 10;
  const wob = (k) => (hash(k, 4) - 0.5) * 0.05;
  const wall = [[0.48, 0], [0.47, 0.12], [0.46, 0.22], [0.45, 0.3]].map(([r, y]) => ring(0, y, 0, r, S, 0, wob));
  skin(B, wall, (i, k) => (hash(i, k) < 0.3 ? C.stone : (i + k) % 2 ? C.grey : mixHex(C.grey, C.blue, 0.5)));
  // the rim, and the inside down to the water
  const lip = ring(0, 0.3, 0, 0.34, S, 0, wob), deep = ring(0, 0.14, 0, 0.33, S, 0, wob);
  skin(B, [wall[3], lip], (i, k) => (k % 3 ? C.pale : C.snow));
  skin(B, [lip, deep], (i, k) => (k % 2 ? C.slate : C.soot));
  cap(B, deep, [0, 0.14, 0], C.black);
  // the frame: two posts leaning a little, the beam across, the rope cut short
  rod(B, [-0.4, 0.26, 0.02], [-0.37, 0.86, 0], 0.035, 0.028, 4, C.earth);
  rod(B, [0.41, 0.26, -0.02], [0.38, 0.84, 0.01], 0.035, 0.028, 4, mixHex(C.earth, C.soot, 0.3));
  rod(B, [-0.45, 0.85, 0], [0.44, 0.83, 0.01], 0.03, 0.03, 4, C.earth);
  rod(B, [0.02, 0.83, 0], [0.03, 0.66, 0.01], 0.01, 0.008, 3, C.straw);
  return finish(B, C.grey);
}

// A steam vent on the hot ground: a low crusted mound of pale sinter, ridged, with a dark
// throat, and a second smaller mouth beside it.
function vent() {
  const B = new Builder(), S = 9;
  const wob = (k) => (hash(k, 8) - 0.5) * 0.18;
  const rings = [[0.5, 0], [0.42, 0.45], [0.27, 0.85], [0.2, 1.0], [0.12, 0.92], [0.09, 0.5]].map(([r, y], i) => ring(0.04, y, 0, r, S, 0.3, i < 3 ? wob : null));
  skin(B, rings, (i, k) => {
    if (i >= 3) return i === 3 ? C.soot : C.black; // the throat
    if (i === 2) return k % 2 ? C.white : C.snow; // the rim, crusted white
    return hash(k, i + 2) < 0.35 ? C.sage : i ? C.pale : mixHex(C.pale, C.mist, 0.6);
  });
  cap(B, rings[5], [0.04, 0.4, 0], C.black);
  // the small mouth
  const small = [ring(-0.3, -0.02, 0.22, 0.16, 6), ring(-0.3, 0.45, 0.22, 0.08, 6), ring(-0.3, 0.3, 0.22, 0.04, 6)];
  skin(B, small, (i, k) => (i ? C.black : k % 2 ? C.snow : C.pale));
  cap(B, small[2], [-0.3, 0.25, 0.22], C.black);
  return finish(B, C.white);
}

// Nets hung to dry at the quay: two poles and a bar, the net hanging from it in folds,
// ragged at the foot, pale floats along its head, and more of it heaped on the ground.
function nets() {
  const B = new Builder();
  rod(B, [-0.44, -0.02, 0], [-0.42, 1.0, 0.02], 0.03, 0.025, 4, C.soot);
  rod(B, [0.44, -0.02, 0.02], [0.43, 0.98, 0], 0.03, 0.025, 4, C.soot);
  rod(B, [-0.48, 0.93, 0.02], [0.48, 0.92, 0.01], 0.022, 0.022, 4, C.earth);
  // the net: columns folded in and out, three rows down, each row shorter where it is torn
  const cols = 7, top = 0.91, foot = [0.3, 0.2, 0.34, 0.24, 0.38, 0.26, 0.32];
  const P = (c, r) => {
    const x = -0.4 + (c / (cols - 1)) * 0.8, z = (c % 2 ? 0.06 : -0.03) * (0.5 + r), y = top - (top - foot[c]) * (r / 3);
    return [x, y, z + r * 0.02];
  };
  for (let r = 0; r < 3; r++) for (let c = 0; c < cols - 1; c++) {
    const shade = (c + r) % 2 ? C.earth : mixHex(C.earth, C.soot, 0.5), low = r === 2 ? mixHex(C.earth, C.straw, 0.4) : shade;
    both(B, P(c, r), P(c, r + 1), P(c + 1, r + 1), shade, low, low);
    both(B, P(c, r), P(c + 1, r + 1), P(c + 1, r), shade, low, shade);
  }
  for (let c = 0; c < cols; c += 2) {
    const [x, y, z] = P(c, 0);
    B.add(new THREE.OctahedronGeometry(1, 0), mat(x, y - 0.03, z + 0.02, 0, c, 0, 0.035, 0.05, 0.035), C.pale, 0, { flat: true });
  }
  lump(B, 0.18, 0.05, 0.3, 0.26, 0.1, 0.16, 0.6, 81, (up, r) => (up > 0.3 ? (r < 0.5 ? C.earth : mixHex(C.earth, C.straw, 0.4)) : C.soot), 0.4);
  return finish(B, C.earth);
}

// A standing stone: a tall slab, thicker one way than the other, leaning a little, its top
// broken off at a slant, grey lichen on its lower faces and the foot dark with the wet.
function standingStone() {
  const B = new Builder(), S = 6;
  const wob = (k) => (hash(k, 13) - 0.5) * 0.14;
  const rings = [[0, 0.36, 0.22, 0], [0.3, 0.33, 0.2, 0.02], [0.62, 0.3, 0.18, 0.045], [0.86, 0.26, 0.16, 0.07]]
    .map(([y, rx, rz, lean]) => oval(lean, y, 0, rx, rz, S, 0.25, wob));
  // the top: each point a little lower toward one side
  const top = rings[3].map((p) => [p[0], 0.9 + 0.1 * (0.5 + p[0] / 0.6) - hash(p[2] * 100 | 0, 3) * 0.02, p[2]]);
  rings[3] = top;
  skin(B, rings, (i, k) => {
    if (i === 0) return k % 2 ? C.slate : C.soot;
    if (hash(i, k + 20) < 0.3) return i === 1 ? C.sage : mixHex(C.sage, C.stone, 0.5); // lichen
    return (i + k) % 2 ? C.stone : mixHex(C.stone, C.grey, 0.5);
  });
  cap(B, top, [0.08, 0.97, 0], (k) => (k % 2 ? C.grey : C.pale));
  lump(B, 0.36, 0.03, 0.18, 0.1, 0.05, 0.08, 0.4, 91, (up) => (up > 0 ? C.grey : C.slate), 0.3, true);
  lump(B, -0.3, 0.02, -0.2, 0.08, 0.04, 0.07, 1.3, 92, (up) => (up > 0 ? C.stone : C.slate), 0.3, true);
  return finish(B, C.stone);
}

// The offering stone by each fire: a low flat stone, its top worn into a shallow hollow
// paler than the rest by the hands and the things left on it, and two pebbles at its foot.
function offeringStone() {
  const B = new Builder(), S = 7;
  const wob = (k) => (hash(k, 17) - 0.5) * 0.12;
  const rings = [[0, 0.5, 0.42], [0.55, 0.5, 0.42], [0.9, 0.44, 0.37], [1.0, 0.32, 0.27], [0.82, 0.18, 0.15]]
    .map(([y, rx, rz]) => oval(0, y, 0, rx, rz, S, 0.4, wob));
  skin(B, rings, (i, k) => {
    if (i === 0) return k % 2 ? C.stone : C.slate;
    if (i === 1) return (k % 2 ? C.grey : mixHex(C.grey, C.stone, 0.5));
    return i === 2 ? C.pale : mixHex(C.pale, C.snow, 0.5); // the hollow, worn pale
  });
  cap(B, rings[4], [0.02, 0.78, 0], C.snow);
  lump(B, 0.5, 0.1, 0.22, 0.07, 0.12, 0.06, 0.3, 101, (up) => (up > 0 ? C.grey : C.stone), 0.3, true);
  lump(B, 0.43, 0.08, 0.34, 0.05, 0.1, 0.05, 1.1, 102, (up) => (up > 0 ? C.pale : C.grey), 0.3, true);
  return finish(B, C.grey);
}

// ---------------------------------------------------------------- the camp's things
// Drawn by gfx/terrain.js (its MODELS), in metres and in their own colours, not tinted:
// some have a lit part beside them there, and some are turned to face the way they stand.

// A crate of the camp's stores: planks in rows, dark battens at its corners, its lid set
// back on a little askew, a pale tag on one side.
function crate() {
  const B = new Builder();
  const plank = (r) => (r % 2 ? C.earth : mixHex(C.earth, C.soot, 0.35));
  B.add(new THREE.BoxGeometry(0.92, 0.72, 0.92, 1, 3, 1), mat(0, 0.38, 0), (x, y) => plank(Math.floor((y + 0.36) / 0.24)), 0, { flat: true });
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(0.1, 0.76, 0.1, mat(x * 0.44, 0.38, z * 0.44), C.char);
  facets(B, 0.98, 0.07, 0.98, mat(0.02, 0.78, -0.01, 0.03, 0.09, 0), (x, y) => (y > 0 ? mixHex(C.earth, C.grey, 0.35) : C.soot));
  B.box(0.22, 0.14, 0.02, mat(0.12, 0.5, 0.47), C.pale);
  return finish(B, 0xffffff);
}

// The camp's posts: Seeker technology, a dark six-sided shaft on a foot plate, its head
// split in two prongs round the pale core of light (gfx/terrain.js draws the core).
function post() {
  const B = new Builder(), S = 6;
  cap(B, ring(0, 0.06, 0, 0.24, S), [0, 0.06, 0], C.char);
  skin(B, [ring(0, -0.02, 0, 0.24, S), ring(0, 0.06, 0, 0.24, S)], () => C.soot);
  skin(B, [ring(0, 0.06, 0, 0.13, S, 0.5), ring(0, 1.0, 0, 0.11, S, 0.5), ring(0, 1.78, 0, 0.09, S, 0.5), ring(0, 1.84, 0, 0.12, S, 0.5)],
    (i, k) => (k === 1 ? C.slate : i === 2 ? C.char : C.black));
  cap(B, ring(0, 1.84, 0, 0.12, S, 0.5), [0, 1.84, 0], C.char);
  for (const s of [-1, 1]) facets(B, 0.06, 0.48, 0.16, mat(s * 0.12, 2.06, 0, 0, 0, s * -0.08), (x) => (x * s > 0 ? C.black : C.slate));
  facets(B, 0.3, 0.05, 0.18, mat(0, 2.3, 0), (x, y) => (y > 0 ? C.slate : C.black));
  return finish(B, 0xffffff);
}

// The camp fire: a ring of stones round a bed of ash, the logs leant together, burnt black,
// and embers at their foot (the flames are fireFlames, drawn by terrain.js in their light).
function fire() {
  const B = new Builder();
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + hash(i, 1) * 0.3, r = 0.5 + hash(i, 2) * 0.06, s = 0.12 + hash(i, 3) * 0.06;
    lump(B, Math.cos(a) * r, 0.06, Math.sin(a) * r, s * 1.2, s * 0.8, s, a, 110 + i, (up) => (up > 0.3 ? (i % 2 ? C.grey : C.stone) : up > -0.3 ? C.slate : C.soot), 0.35, true);
  }
  cap(B, ring(0, 0.03, 0, 0.44, 7), [0, 0.05, 0], (k) => (k % 2 ? C.soot : C.char));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.4, ca = Math.cos(a), sa = Math.sin(a);
    rod(B, [ca * 0.4, 0.04, sa * 0.4], [ca * 0.05, 0.42, sa * 0.05], 0.05, 0.04, 4, (x, y) => (y < 0 ? C.black : i % 2 ? C.soot : C.char));
  }
  for (let i = 0; i < 3; i++) B.add(new THREE.OctahedronGeometry(1, 0), mat(Math.cos(i * 2.1) * 0.15, 0.05, Math.sin(i * 2.1) * 0.15, 0, i, 0, 0.09, 0.05, 0.09), GLOW, 0, { flat: true });
  return finish(B, 0xffffff);
}
// Its flames: a tall tongue and a smaller one leaning off it.
function fireFlames() {
  const B = new Builder();
  B.cone(0.26, 0.8, 5, mat(0, 0.5, 0), 0xffffff);
  B.cone(0.14, 0.5, 4, mat(0.12, 0.38, -0.06, 0, 0.5, -0.25), 0xffffff);
  B.cone(0.1, 0.36, 4, mat(-0.1, 0.32, 0.1, 0.3, 1.2, 0.15), 0xffffff);
  return B.build();
}

// The ship's bench by the landing pad: a dark slab on four legs with a shelf under it and
// drawers to one side, a panel behind it with tools hung on it, and a case left on top
// (terrain.js draws the pale lit edge along its front).
function bench() {
  const B = new Builder();
  facets(B, 1.5, 0.1, 0.8, mat(0, 0.95, 0), (x, y, z) => (y > 0 ? C.soot : z > 0.3 ? C.slate : C.black));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(0.08, 0.9, 0.08, mat(x * 0.68, 0.45, z * 0.33), C.black);
  B.box(1.4, 0.05, 0.66, mat(0, 0.22, 0), C.char);
  facets(B, 0.5, 0.36, 0.7, mat(0.4, 0.71, 0), (x, y, z) => (z > 0.3 ? C.slate : C.char));
  B.box(0.04, 0.02, 0.02, mat(0.4, 0.71, 0.36), C.pale);
  B.box(0.22, 0.03, 0.02, mat(0.4, 0.78, 0.36), C.grey);
  // the panel and its tools
  facets(B, 1.5, 1.3, 0.06, mat(0, 1.65, -0.4), (x, y, z) => (z > 0 ? C.slate : C.char));
  B.box(1.56, 0.06, 0.1, mat(0, 2.31, -0.38), C.black);
  B.box(0.04, 0.55, 0.03, mat(-0.52, 1.66, -0.35, 0, 0, 0.05), C.grey);
  B.box(0.05, 0.42, 0.03, mat(-0.3, 1.7, -0.35), C.pale);
  B.box(0.16, 0.06, 0.03, mat(-0.3, 1.92, -0.35), C.pale);
  B.torus(0.13, 0.025, 3, 6, mat(0.42, 1.74, -0.35), C.teal);
  facets(B, 0.36, 0.14, 0.26, mat(-0.34, 1.07, 0.04, 0, 0.2, 0), (x, y) => (y > 0 ? C.sea : C.teal));
  return finish(B, 0xffffff);
}

// The growing vat: a dark stone tub on a stepped foot, an iron band round it, its lip worn
// pale (terrain.js draws the cold glow of what grows in it).
function vat() {
  const B = new Builder(), S = 8;
  const P = [[0.48, 0], [0.56, 0.1], [0.6, 0.28], [0.64, 0.3], [0.64, 0.38], [0.61, 0.4], [0.62, 0.78], [0.66, 0.8], [0.66, 0.88], [0.55, 0.88], [0.53, 0.72]];
  const rings = P.map(([r, y]) => ring(0, y, 0, r, S, 0.2));
  skin(B, rings, (i, k) => {
    if (i <= 1) return C.soot;
    if (i >= 2 && i <= 4) return i === 3 ? C.black : C.char; // the band
    if (i === 5) return (k % 2 ? C.slate : mixHex(C.slate, C.stone, 0.5));
    if (i <= 7) return k % 2 ? C.grey : C.pale; // the lip
    return C.black;
  });
  cap(B, rings[10], [0, 0.72, 0], C.black);
  return finish(B, 0xffffff);
}

// A spirit's cairn: stones heaped and stacked, each smaller and turned, and on top one pale
// stone stood on its edge.
function cairn() {
  const B = new Builder();
  const shade = (c) => (up, r) => (up > 0.4 ? mixHex(c, C.pale, 0.2 + r * 0.2) : up < -0.4 ? C.slate : c);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4;
    lump(B, Math.cos(a) * 0.25, 0.13, Math.sin(a) * 0.25, 0.24, 0.17, 0.2, a, 120 + i, shade(i % 2 ? C.stone : C.grey), 0.25);
  }
  const stack = [[0.36, 0.34, 0.2, C.stone], [0.64, 0.28, 0.15, C.grey], [0.88, 0.22, 0.13, C.blue], [1.08, 0.17, 0.1, C.grey]];
  stack.forEach(([y, r, h, c], i) => lump(B, (hash(i, 5) - 0.5) * 0.08, y, (hash(i, 6) - 0.5) * 0.08, r, h, r * 0.85, i * 1.7, 125 + i, shade(c), 0.25));
  facets(B, 0.22, 0.32, 0.08, mat(0.02, 1.3, 0, 0, 0.6, 0.12), (x, y) => (y > 0.05 ? C.white : C.snow));
  return finish(B, 0xffffff);
}

// The small boat you came in on, tied at the landing: an open hull of dark planks, pointed
// at the bow and square at the stern, two thwarts across it and the oars laid inside.
function boat() {
  const B = new Builder();
  // stations from the stern to the bow: [z, half width, gunwale height, keel height]
  const ST = [[-1.1, 0.32, 0.46, 0.06], [-0.7, 0.44, 0.4, -0.04], [0, 0.46, 0.38, -0.06], [0.6, 0.36, 0.42, -0.02], [1.15, 0, 0.58, 0.18]];
  const sec = ([z, hw, top, keel]) => [[-hw, top, z], [-hw * 0.92, keel + (top - keel) * 0.45, z], [0, keel, z], [hw * 0.92, keel + (top - keel) * 0.45, z], [hw, top, z]];
  const P = ST.map(sec);
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 4; j++) {
    const a = P[i][j], b = P[i][j + 1], c = P[i + 1][j + 1], d = P[i + 1][j], mid = [0, 0.3, (a[2] + d[2]) / 2];
    const out = j === 0 || j === 3 ? (i % 2 ? C.slate : mixHex(C.slate, C.grey, 0.4)) : (i + j) % 2 ? C.soot : mixHex(C.earth, C.soot, 0.5);
    shell(B, a, b, c, mid, out, C.char);
    shell(B, a, c, d, mid, out, C.char);
  }
  // the transom
  const t = P[0], tm = [0, 0.26, -1.1];
  for (let j = 0; j < 4; j++) shell(B, t[j], t[j + 1], tm, [0, 0.3, 0], C.soot, C.char);
  shell(B, t[4], t[0], tm, [0, 0.3, 0], C.soot, C.char);
  for (const z of [-0.45, 0.3]) B.box(0.84, 0.05, 0.18, mat(0, 0.3, z), mixHex(C.earth, C.grey, 0.3));
  for (const s of [-1, 1]) B.box(0.05, 0.04, 1.7, mat(s * 0.16, 0.1, -0.05, 0, s * 0.06, 0), mixHex(C.straw, C.grey, 0.4));
  return finish(B, 0xffffff);
}

// A boulder: a rough lump, paler where it faces the sky, dark at its foot.
function boulder() {
  const B = new Builder();
  lump(B, 0, 0.3, 0, 0.75, 0.75, 0.75, 0, 131, (up, r) => (up > 0.45 ? (r < 0.5 ? C.grey : mixHex(C.stone, C.grey, 0.5)) : up > -0.3 ? (r < 0.3 ? C.slate : C.stone) : C.soot), 0.28);
  return finish(B, 0xffffff);
}

// The wreck's gun, on its deck looking out to sea, long dead: an eight-sided mount bolted
// down, two cheeks holding the breech, the barrel raised a little, a torn shield before it
// and a cable from the mount to the breech. Points along +z.
function gun() {
  const B = new Builder(), E = 0.5, py = 0.9, pz = -0.28;
  const mount = [[0.62, 0], [0.62, 0.12], [0.56, 0.16], [0.5, 0.3], [0.44, 0.34]].map(([r, y]) => ring(0, y, 0, r, 8, 0.39));
  skin(B, mount, (i, k) => (i === 0 ? (k % 2 ? C.black : C.char) : i === 1 ? C.slate : i === 2 ? C.char : C.soot));
  cap(B, mount[4], [0, 0.34, 0], C.black);
  const cheek = [[-0.45, 0.32], [0.28, 0.32], [0.2, 0.95], [0.0, 1.1], [-0.32, 1.0], [-0.46, 0.62]];
  for (const s of [-1, 1]) B.add(slab(cheek, 0.1), mat(s * 0.27, 0, 0, 0, -Math.PI / 2, 0), (x, y) => (y > 0.98 ? C.slate : x > 0.15 ? C.soot : C.char), 0, { flat: true });
  rod(B, [-0.32, py, pz], [0.32, py, pz], 0.1, 0.1, 6, C.black);
  // the breech, the sleeve and the barrel, along the raised line
  const along = (d) => [0, py + Math.sin(E) * d, pz + Math.cos(E) * d];
  facets(B, 0.36, 0.34, 0.6, mat(...along(-0.12), -E, 0, 0), (x, y) => (y > 0.1 ? C.char : C.black));
  rod(B, along(0.15), along(0.5), 0.13, 0.12, 6, (x, y) => (y > 0 ? C.soot : C.char));
  rod(B, along(0.5), along(1.08), 0.085, 0.07, 6, (x, y, z) => (x > 0.03 ? C.slate : C.char));
  rod(B, along(1.04), along(1.14), 0.1, 0.1, 6, (x, y) => (y > 0.04 ? C.black : C.grey));
  // the shield, torn at one corner, leant back against the cheeks
  B.add(slab([[-0.52, 0], [0.52, 0], [0.46, 0.36], [0.3, 0.5], [-0.44, 0.54]], 0.06), mat(0, 0.36, 0.36, -0.32, 0, 0),
    (x, y, z) => (z > 0 ? (y > 0.4 ? C.slate : C.char) : C.black), 0, { flat: true });
  B.tube([[0.38, 0.3, -0.34], [0.5, 0.62, -0.46], [0.28, 0.86, -0.58], [0.08, 0.84, -0.5]].map((p) => new THREE.Vector3(...p)), 0.035, 4, C.black);
  return finish(B, 0xffffff);
}

// A leaf of the Watch's gate, shut: dark planks bound with two iron bands and braced
// across, under a stone lintel with snow on it, on a stone sill. Spans x, a tile wide.
function gate() {
  const B = new Builder();
  for (let i = 0; i < 6; i++) {
    const h = 3.5 + hash(i, 31) * 0.1;
    B.box(0.24, h, 0.16, mat(-0.625 + i * 0.25, 0.1 + h / 2, (hash(i, 32) - 0.5) * 0.03), i % 2 ? C.char : mixHex(C.earth, C.char, 0.55));
  }
  for (const y of [0.8, 2.9]) facets(B, 1.5, 0.14, 0.22, mat(0, y, 0), (x, yy) => (yy > 0 ? C.slate : C.black));
  B.box(0.14, 2.4, 0.2, mat(0, 1.85, 0, 0, 0, Math.atan2(1.3, 2.0)), C.soot);
  facets(B, 1.5, 0.12, 0.6, mat(0, 0.04, 0), (x, y) => (y > 0 ? C.stone : C.slate));
  facets(B, 1.5, 0.4, 0.5, mat(0, 3.85, 0), (x, y, z) => (y > 0.1 ? C.stone : C.slate));
  facets(B, 1.56, 0.14, 0.7, mat(0, 4.12, 0), (x, y) => (y > 0 ? C.grey : C.slate));
  B.box(1.5, 0.07, 0.6, mat(0, 4.22, 0.02), C.snow);
  return finish(B, 0xffffff);
}

// A ship's locker in the wreck: a tall dark cabinet on a black plinth, its door standing a
// hand's width open on the dark inside, slots in its upper half, a pale handle and a faded
// stripe. Its back to the hull, its door along +z.
function locker() {
  const B = new Builder();
  B.box(0.8, 0.1, 0.5, mat(0, 0.05, 0), C.black);
  facets(B, 0.86, 1.78, 0.56, mat(0, 0.98, 0), (x, y, z) => (z > 0.2 ? C.black : y > 0.8 ? C.slate : C.char));
  facets(B, 0.92, 0.06, 0.62, mat(0, 1.89, 0), (x, y) => (y > 0 ? C.stone : C.slate));
  // the door, turned on its hinge at the left front edge
  const door = mat(-0.41, 0, 0.29, 0, -0.32, 0), on = (x, y, z) => new THREE.Matrix4().multiplyMatrices(door, mat(x, y, z));
  facets(B, 0.8, 1.64, 0.04, on(0.41, 0.98, 0.02), (x, y, z) => (z > 0 ? C.char : C.black));
  for (let i = 0; i < 3; i++) B.box(0.42, 0.03, 0.02, on(0.41, 1.5 + i * 0.09, 0.05), C.black);
  B.box(0.04, 0.16, 0.04, on(0.74, 1.0, 0.06), C.pale);
  B.box(0.8, 0.06, 0.01, on(0.41, 0.42, 0.045), C.teal);
  return finish(B, 0xffffff);
}

// A shelf in the wreck's store: two dark uprights and a back, three shelves (the middle one
// come off its bracket at one end), tins on them, a case on top, one tin fallen to the
// floor. Its back to the hull, open along +z.
function shelf() {
  const B = new Builder();
  for (const s of [-1, 1]) facets(B, 0.06, 1.1, 0.42, mat(s * 0.57, 0.55, 0), (x, y, z) => (z > 0.15 ? C.slate : C.char));
  B.box(1.14, 1.04, 0.03, mat(0, 0.55, -0.2), C.black);
  for (const y of [0.06, 1.08]) facets(B, 1.16, 0.04, 0.42, mat(0, y, 0), (x, yy) => (yy > 0 ? C.slate : C.char));
  facets(B, 1.12, 0.04, 0.42, mat(0, 0.64, 0, 0, 0, -0.14), (x, yy) => (yy > 0 ? C.slate : C.char));
  const tin = (x, y, z, c, lying = 0) => rod(B, [x, y, z], lying ? [x + 0.15 * Math.cos(lying), y, z + 0.15 * Math.sin(lying)] : [x, y + 0.15, z], 0.065, 0.065, 6, (xx, yy) => (yy > 0.07 ? C.pale : c));
  tin(-0.38, 0.08, 0.02, C.teal);
  tin(-0.22, 0.08, -0.06, C.grey);
  tin(0.3, 0.08, 0.04, C.teal);
  tin(0.32, 0.6, 0.02, C.grey, 0.2);
  tin(0.25, 0.02, 0.44, C.teal, 2.4);
  facets(B, 0.34, 0.16, 0.26, mat(-0.2, 1.18, 0, 0, 0.15, 0), (x, y) => (y > 0 ? mixHex(C.earth, C.grey, 0.3) : C.earth));
  return finish(B, 0xffffff);
}

// The inspectors' tins in the wreck: a few of them standing together, two fallen against
// them and a lid on the deck.
function tins() {
  const B = new Builder();
  const tin = (a, b, c) => rod(B, a, b, 0.11, 0.11, 7, (x, y) => (y > 0.1 ? C.pale : c));
  tin([0, 0, 0], [0, 0.26, 0], C.teal);
  tin([0.23, 0, 0.05], [0.23, 0.26, 0.05], C.slate);
  tin([0.1, 0, -0.2], [0.1, 0.26, -0.2], C.grey);
  tin([0.1, 0.26, -0.05], [0.12, 0.52, -0.08], C.teal);
  tin([-0.34, 0.11, 0.08], [-0.12, 0.13, 0.22], C.slate);
  tin([0.32, 0.11, -0.3], [0.5, 0.11, -0.12], C.teal);
  rod(B, [-0.2, 0, -0.3], [-0.2, 0.02, -0.3], 0.12, 0.12, 7, C.pale);
  return finish(B, 0xffffff);
}

const CAMP = { crate, post, fire, fireFlames, bench, vat, cairn, boat, boulder, gun, gate, locker, shelf, tins };
// The geometry of one of the camp's things, made once (its own colours, in metres).
const campMade = {};
export const campGeometry = (name) => campMade[name] || (campMade[name] = CAMP[name]());
export const CAMP_THINGS = Object.keys(CAMP);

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
  beacon, well, vent, nets,
  'cut stump': stump,
  'standing stone': standingStone,
  'offering stone': offeringStone,
};
// Props whose shape is shared with others but which have a model of their own.
const NAMED = {
  reed: 'reed', fern: 'fern', marker: 'waymark', furnace: 'furnace', 'cold furnace': 'cold furnace', stump: 'cut stump',
  beacon: 'beacon', well: 'well', vent: 'vent', nets: 'nets', 'standing stone': 'standing stone', 'offering stone': 'offering stone',
};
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
