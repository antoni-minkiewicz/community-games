import * as THREE from 'three';
import { PAL } from './palette.js';
import { wildGeometries } from './wild.js';
import { campGeometry } from './standins.js';

// The props with a model of their own, by name: the camp's things, and what lies about in
// the wild (gfx/wild.js). Each is a list of parts, one instanced mesh a part for all of that
// prop in a chunk:
//   [geometry, material, place(x, y) -> how the copy on that tile is set, only(x, y)]
// only, where given, says which tiles' copies this part is for (a prop in several shapes).
// place gives any of: s, sx, sy, sz (size), turn (radians about upright), lean and leanTurn
// (off upright, and which way), along (it lies along x: half its length in metres, and it is
// pitched to the ground under its two ends), y (metres up), ground (the height it stands
// on, where that is not the land's), shade (lighter or darker).
// Everything from the tile's place, so a thing is the same each visit.
//
//   createModels({ solid, glow, flameMat, raisedAt })   the table; glow(colour, options) makes a
//   light's material; raisedAt(x, y), a built tile there (things set back to a wall)

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The lamps' light: pale and blue-white beside the fires' ember, and steady.
export const LAMP_LIGHT = PAL.berry;

export function createModels({ solid, glow, flameMat, raisedAt = () => false }) {
  const W = wildGeometries();
  // the camp's things are made in gfx/standins.js, in metres and their own colours; their lit
  // parts are here
  const camp = campGeometry;
  // Which way a thing stands: its back to the built tiles (hull, wall) beside it, its front
  // along +z turned to face the open side; by itself, a quarter turn of its own.
  // raisedAt(x, y): a built tile there.
  function backTo(x, y) {
    const n = raisedAt(x, y - 1), s = raisedAt(x, y + 1), w = raisedAt(x - 1, y), e = raisedAt(x + 1, y);
    if (n && !s) return 0;
    if (s && !n) return Math.PI;
    if (w && !e) return Math.PI / 2;
    if (e && !w) return -Math.PI / 2;
    return Math.floor(hash(x, y) * 4) * (Math.PI / 2);
  }
  // a boulder's size is its own: most are small, a few as tall as you, squat or tall
  const boulder = (x, y) => {
    const s = 0.6 + 2.4 * hash(x + 9, y) ** 1.8, tall = 0.65 + 0.85 * hash(y, x);
    return { sx: s * (0.9 + 0.3 * hash(x, y)), sy: s * tall, sz: s * (0.9 + 0.3 * hash(y + 4, x)), turn: hash(x, y + 1) * 6.283, y: -0.08 * s, shade: 0.85 + 0.3 * hash(x + 9, y + 2) };
  };
  const shapeOf = (x, y) => Math.floor(hash(x + 31, y - 17) * 3);
  const lampAt = (x, y) => ({ turn: hash(x, y) * 6.283, lean: 0.07 * hash(y, x), leanTurn: hash(x + 2, y) * 6.283, y: -0.03 });
  return {
    boulder: W.boulders.map((geo, i) => [geo, solid, boulder, (x, y) => shapeOf(x, y) === i]),
    crate: [[camp('crate'), solid, (x, y) => ({ turn: hash(x, y) * 0.6 - 0.3 + Math.floor(hash(y, x + 2) * 4) * (Math.PI / 2), shade: 0.9 + 0.2 * hash(y, x) })]],
    // the camp's posts: Seeker technology, dark with a pale core of light
    post: [[camp('post'), solid, (x, y) => ({ turn: hash(x, y) * 6 })],
      [new THREE.BoxGeometry(0.16, 0.3, 0.16).translate(0, 2.0, 0), glow(0xd6edf5), () => ({})]],
    fire: [[camp('fire'), solid, (x, y) => ({ turn: hash(x, y) * 6 })],
      [camp('fireFlames'), flameMat, (x, y) => ({ turn: hash(y, x) * 6 })]],
    // the ship's bench by the landing pad, its pale lit edge along the front
    bench: [[camp('bench'), solid, () => ({})],
      [new THREE.BoxGeometry(1.52, 0.03, 0.04).translate(0, 1.01, 0.41), glow(0x91cbde), () => ({})]],
    // the growing vat, with the pale glow of what grows in it
    vat: [[camp('vat'), solid, (x, y) => ({ turn: hash(x, y) * 6 })],
      [new THREE.CylinderGeometry(0.53, 0.53, 0.06, 8).translate(0, 0.78, 0), glow(0x91cbde), () => ({})]],
    // a spirit's cairn
    cairn: [[camp('cairn'), solid, (x, y) => ({ turn: hash(x, y) * 6, s: 0.92 + 0.16 * hash(y, x) })]],
    // the small boat you came in on, tied at the landing
    boat: [[camp('boat'), solid, () => ({ y: 0.05 })]],
    // the wreck's gun, looking out to sea (south)
    gun: [[camp('gun'), solid, () => ({})]],
    // the Watch's gate, a leaf a tile, across the gap in its wall
    gate: [[camp('gate'), solid, (x, y) => ({ turn: raisedAt(x - 1, y) || raisedAt(x + 1, y) ? 0 : Math.PI / 2 })]],
    // the wreck's locker and shelf, their backs to the hull
    locker: [[camp('locker'), solid, (x, y) => ({ turn: backTo(x, y) })]],
    shelf: [[camp('shelf'), solid, (x, y) => ({ turn: backTo(x, y) })]],

    // a pine down, eight to twelve metres of it, any way round, lying to the ground it fell on
    'fallen pine': [[W.fallenPine, solid, (x, y) => { const l = 0.8 + 0.4 * hash(x + 9, y), g = 0.85 + 0.4 * hash(y, x + 9); return { sx: l, sy: g, sz: g, turn: hash(x, y + 1) * 6.283, along: 4 * l, y: -0.05, shade: 0.88 + 0.24 * hash(x + 5, y) }; }]],
    // the old machines' line: every one faces the same way, and none stands quite true
    pylon: [[W.pylon, solid, (x, y) => ({ sy: 0.96 + 0.08 * hash(x + 9, y), turn: 0.4 + (hash(x, y + 1) - 0.5) * 0.2, lean: 0.012 + 0.025 * hash(y, x), leanTurn: hash(x + 2, y) * 6.283, shade: 0.9 + 0.2 * hash(x + 5, y) })]],
    'fallen pylon': [[W.fallenPylon, solid, (x, y) => ({ turn: hash(x, y + 1) * 6.283, along: 8, y: -0.1, shade: 0.9 + 0.2 * hash(x + 5, y) })]],
    'old machine': [[W.machine, solid, (x, y) => ({ s: 0.9 + 0.2 * hash(x + 9, y), turn: hash(x, y + 1) * 6.283, lean: 0.05 * hash(y, x), leanTurn: hash(x + 2, y) * 6.283, y: -0.15, shade: 0.88 + 0.24 * hash(x + 5, y) })]],
    // a lamp of the old works that is still lit, where a spirit lives: a cold steady light
    lamp: [[W.lamp, solid, lampAt],
      [W.lampCore, glow(PAL.snow4, { fog: 0.3 }), lampAt],
      [W.lampAir, glow(LAMP_LIGHT, { fog: 0.3, transparent: true, opacity: 0.3 }), lampAt]],
  };
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), A = new THREE.Vector3(), col = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(0, 0, 1);
// Sets copy i of a part's mesh on tile x, y as its place says. groundY(x, z): the land's
// height at a point in tiles; M: metres a tile.
export function placeInstance(mesh, i, o, x, y, groundY, M) {
  const turn = o.turn || 0;
  let g = o.ground ?? groundY(x + 0.5, y + 0.5);
  Q.setFromAxisAngle(UP, turn);
  if (o.along && o.ground == null) {
    // lying along its own x: pitched to the ground under its two ends
    const dx = (Math.cos(turn) * o.along) / M, dz = (-Math.sin(turn) * o.along) / M;
    const a = groundY(x + 0.5 + dx, y + 0.5 + dz), b = groundY(x + 0.5 - dx, y + 0.5 - dz);
    Q.multiply(Q2.setFromAxisAngle(ACROSS, Math.atan2(a - b, 2 * o.along)));
    g = (g + a + b) / 3;
  }
  if (o.lean) Q.premultiply(Q2.setFromAxisAngle(A.set(Math.cos(o.leanTurn || 0), 0, Math.sin(o.leanTurn || 0)), o.lean));
  P.set((x + 0.5) * M, g + (o.y || 0), (y + 0.5) * M);
  S.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.sx ?? o.s ?? 1);
  mesh.setMatrixAt(i, M4.compose(P, Q, S));
  mesh.setColorAt(i, col.setRGB(o.shade ?? 1, o.shade ?? 1, o.shade ?? 1));
}
