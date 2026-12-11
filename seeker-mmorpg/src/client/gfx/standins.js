import * as THREE from 'three';
import { PAL } from './palette.js';
import { worldMaterial } from './materials.js';

// Stand-ins: every prop the scene has no model for, drawn as a plain shape of the right
// size and colour until it gets one. The sizes come from legend.props:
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

// map: the parsed map; props: legend.props; skip: prop names the scene draws itself;
// groundY(x, z): the ground's height in meters under a point in tiles; M: meters in a tile.
export function createStandins(map, props = {}, skip = [], groundY, M) {
  const group = new THREE.Group(), spots = new Map();
  for (let i = 0; i < map.w * map.h; i++) {
    const name = map.propNames[map.prop[i]];
    if (!name || skip.includes(name)) continue;
    if (!spots.has(name)) spots.set(name, []);
    spots.get(name).push(i);
  }
  const geos = {}, solid = worldMaterial(), tall = worldMaterial({ sway: true, rime: 0.3 });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const [name, list] of spots) {
    const def = { ...UNKNOWN, ...props[name] }, shape = SHAPES[def.shape] ? def.shape : 'thing';
    const geo = geos[shape] || (geos[shape] = SHAPES[shape]());
    const mesh = new THREE.InstancedMesh(geo, shape === 'conifer' || shape === 'broadleaf' ? tall : solid, list.length);
    const base = PAL[def.color] ?? PAL[UNKNOWN.color];
    list.forEach((i, n) => {
      const x = i % map.w, y = (i / map.w) | 0, r = hash(x * 3 + 1, y * 5 + 2), r2 = hash(y + 11, x - 7);
      const px = x + 0.5 + (r - 0.5) * 0.3, pz = y + 0.5 + (r2 - 0.5) * 0.3;
      P.set(px * M, groundY(px, pz) - (def.h > 4 ? 0.3 : 0.05), pz * M);
      Q.setFromAxisAngle(UP, r * 6.283);
      const w = def.w * (0.85 + 0.3 * r2);
      S.set(w, def.h * (0.85 + 0.3 * hash(x, y + 3)), w);
      mesh.setMatrixAt(n, M4.compose(P, Q, S));
      mesh.setColorAt(n, c.setHex(base).multiplyScalar(0.88 + 0.22 * hash(x + 5, y)));
    });
    mesh.computeBoundingSphere();
    mesh.name = 'standin:' + name;
    group.add(mesh);
  }
  return group;
}

// Raised tiles that are built, not rock (hull, wall: h > 0 and not wild): one box a tile wide
// and h meters tall on each, its top a little uneven, one instanced mesh per kind of tile.
// tileDefs: legend.tiles by the map's tile ids; wildTile: which of them the scene draws as
// rising wild ground instead.
export function createBlocks(map, tileDefs, wildTile, groundY, M) {
  const group = new THREE.Group(), spots = new Map();
  for (let i = 0; i < map.w * map.h; i++) {
    const t = map.tile[i];
    if (wildTile[t] || !((tileDefs[t].h || 0) > 0)) continue;
    if (!spots.has(t)) spots.set(t, []);
    spots.get(t).push(i);
  }
  if (!spots.size) return group;
  const geo = join([[new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), 1]]), mat = worldMaterial();
  const M4 = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), c = new THREE.Color();
  for (const [t, list] of spots) {
    const def = tileDefs[t], mesh = new THREE.InstancedMesh(geo, mat, list.length), base = PAL[def.color] ?? PAL.stone2;
    list.forEach((i, n) => {
      const x = i % map.w, y = (i / map.w) | 0;
      P.set((x + 0.5) * M, groundY(x + 0.5, y + 0.5) - 0.2, (y + 0.5) * M);
      S.set(M, def.h * (0.94 + 0.12 * hash(x * 7 + 3, y * 3 - 1)) + 0.2, M);
      mesh.setMatrixAt(n, M4.compose(P, Q, S));
      mesh.setColorAt(n, c.setHex(base).multiplyScalar(0.9 + 0.18 * hash(x + 2, y + 9)));
    });
    mesh.computeBoundingSphere();
    mesh.name = 'block:' + map.tileNames[t];
    group.add(mesh);
  }
  return group;
}
