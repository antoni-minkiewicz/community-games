import * as THREE from 'three';
import { standinGeometry } from '../standins.js';

// Built raised tiles (legend tiles with "h" > 0 that are not cliff: hull, wall), drawn per
// chunk by tile name. Each maker gets the chunk's tiles of that kind and a view of the land
// round them, and returns a THREE.Object3D (or null to fall back to the plain boxes).
//
//   makers[tileName](list, ctx) -> Object3D | null
//     list: [[x, y], ...] map tiles of this kind in the chunk
//     ctx.tileAt(x, y)   the legend tile name at any map tile, across chunk edges ('' if none)
//     ctx.groundY(x, z)  the ground's height (metres) under a point given in tiles
//     ctx.M              metres a tile (1.5); a tile x, y spans x*M..(x+1)*M, y*M..(y+1)*M
//     ctx.height         the tile's legend height in metres
//     ctx.colour         the tile's legend colour (hex)
//     ctx.material       the world material (vertex colours, flat facets): use with a
//                        Builder's geometry (build.js), coordinates in metres, world space
//     ctx.hash(x, y)     a stable 0..1 hash
//
// Geometry must be the same each time for the same tiles (seed from the tile, never
// Math.random), and must not leave seams where a run crosses a chunk edge.
const makers = {};
export function addBuilt(tileName, maker) { makers[tileName] = maker; }

export function builtMesh(tileName, list, ctx) {
  const make = makers[tileName];
  if (make) { const o = make(list, ctx); if (o) return o; }
  return plainBoxes(list, ctx);
}

// The old look: a box a tile wide on each, its top a little uneven.
const geo = standinGeometry('thing');
const Pv = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), col = new THREE.Color();
function plainBoxes(list, { groundY, M, height, hash, material }) {
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach(([x, y], i) => {
    Pv.set((x + 0.5) * M, groundY(x + 0.5, y + 0.5) - 0.2, (y + 0.5) * M);
    S.set(M / 0.8, height * (0.94 + 0.12 * hash(x * 7 + 3, y * 3 - 1)) + 0.2, M / 0.8);
    mesh.setMatrixAt(i, M4.compose(Pv, Q, S));
    const s = 0.9 + 0.18 * hash(x + 2, y + 9);
    mesh.setColorAt(i, col.setRGB(s, s, s));
  });
  mesh.computeBoundingSphere();
  return mesh;
}
