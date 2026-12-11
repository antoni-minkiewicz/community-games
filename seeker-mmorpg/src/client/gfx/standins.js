import * as THREE from 'three';
import { PAL } from './palette.js';
import { worldMaterial } from './materials.js';

// Stand-ins: every prop the scene has no model for, drawn as a plain shape of the right
// size and colour until it gets one (gfx/terrain.js places them). The sizes come from
// legend.props:
//   { "<prop>": { "h": meters, "w": meters, "shape": "conifer" | "broadleaf" | "stump" |
//                 "bush" | "tuft" | "rock" | "thing", "color": a palette name } }
// A prop missing there is drawn as a grey thing a metre high. One instanced mesh per prop,
// each tile's copy a little taller or shorter, wider or narrower, and turned, always the
// same way for the same tile.

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The shapes, one unit tall and one unit wide, standing on y = 0. Crowns are white (the
// instance's colour shows as it is); trunks are a darker share of it.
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
  broadleaf: () => join([trunk(0.06, 0.45), [new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.62, 1).translate(0, 0.66, 0), 1]]),
  stump: () => join([[new THREE.CylinderGeometry(0.4, 0.5, 1, 6).translate(0, 0.5, 0), 1]]),
  bush: () => join([[new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.5, 0), 1]]),
  tuft: () => join([0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.3, dx = Math.cos(a) * 0.3, dz = Math.sin(a) * 0.3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.06 * dz, 0, 0.06 * dx, 0.06 * dz, 0, -0.06 * dx, dx, 1 - i * 0.08, dz, 0.06 * dz, 0, -0.06 * dx, -0.06 * dz, 0, 0.06 * dx, dx, 1 - i * 0.08, dz], 3));
    return [g, 0.85 + i * 0.05];
  })),
  rock: () => join([[new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.42, 0), 1]]),
  thing: () => join([[new THREE.BoxGeometry(0.8, 1, 0.8).translate(0, 0.5, 0), 1]]),
};
const UNKNOWN = { h: 1, w: 0.8, shape: 'thing', color: 'stone4' };

// The shared geometry of a shape, made once.
const made = {};
export const standinGeometry = (shape) => made[shape] || (made[shape] = (SHAPES[shape] || SHAPES.thing)());
// A prop's size, shape and colour from legend.props, or a grey thing a metre high.
export function standinDef(props = {}, name) {
  const def = { ...UNKNOWN, ...props[name] };
  if (!SHAPES[def.shape]) def.shape = 'thing';
  return def;
}
