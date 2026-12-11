import * as THREE from 'three';

// A large map drawn in square blocks, so that what is behind the camera is not drawn and
// what is far is drawn in less detail, in few draw calls.

export const BLOCK = 128; // tiles a side, for the ground
const FAR_BLOCK = 128; // and for the far trees
const STEP = 6; // meters the camera moves before the near trees are sorted again
// how far (meters, from the camera to the block's nearest edge) each level of detail reaches
const LOD_FAR = [50, 130];

// Cuts a triangle soup (position and color, 9 floats a triangle) into one mesh per block of
// `size` meters, by where each triangle's first corner is.
export function blockMeshes(pos, col, material, size) {
  const group = new THREE.Group(), n = pos.length / 9;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let o = 0; o < pos.length; o += 9) { const x = pos[o], z = pos[o + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const nx = Math.floor((x1 - x0) / size) + 1, nz = Math.floor((z1 - z0) / size) + 1;
  const key = new Int32Array(n), count = new Int32Array(nx * nz);
  for (let t = 0; t < n; t++) {
    const k = Math.floor((pos[t * 9 + 2] - z0) / size) * nx + Math.floor((pos[t * 9] - x0) / size);
    key[t] = k; count[k]++;
  }
  const parts = Array.from(count, (c) => (c ? { p: new Float32Array(c * 9), c: new Float32Array(c * 9), at: 0 } : null));
  for (let t = 0; t < n; t++) {
    const b = parts[key[t]], o = t * 9, bp = b.p, bc = b.c;
    for (let i = 0; i < 9; i++) { bp[b.at + i] = pos[o + i]; bc[b.at + i] = col[o + i]; }
    b.at += 9;
  }
  for (const b of parts) {
    if (!b) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(b.c, 3));
    g.computeBoundingSphere();
    group.add(new THREE.Mesh(g, material));
  }
  return group;
}

// The trees. lists: "kind/lod" -> [{ x, z (tiles), ht, wd, seed }], where lod is the least
// detail the tree is ever drawn in; geos[kind][lod]; matrix(t, m4) and color(t, c) place one.
// Far away, every tree is a spire, in one instanced mesh per big block and kind, which is
// static. Near the camera those blocks open, and their trees go into one mesh per kind and
// level of detail, each tree at the level its own distance asks for, refilled as you walk.
// update(camera position) does that.
export function forestBlocks(lists, geos, material, M, matrix, color) {
  const group = new THREE.Group(), S = FAR_BLOCK * M;
  const all = [], kinds = new Map(), cells = new Map(), M4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const [key, list] of lists) {
    const [kind, lod] = key.split('/').map(Number);
    for (const t of list) {
      const bx = Math.floor(t.x / FAR_BLOCK), bz = Math.floor(t.z / FAR_BLOCK), k = bx + '/' + bz;
      if (!cells.has(k)) cells.set(k, { bx, bz, x0: bx * S, z0: bz * S, trees: [], meshes: [], open: false });
      cells.get(k).trees.push({ t, kind, lod, at: all.length });
      kinds.set(kind, (kinds.get(kind) || 0) + 1);
      all.push(t);
    }
  }
  // every tree's matrix and color, worked out once
  const mats = new Float32Array(all.length * 16), cols = new Float32Array(all.length * 3);
  all.forEach((t, i) => { matrix(t, M4).toArray(mats, i * 16); color(t, c).toArray(cols, i * 3); });
  function fill(mesh, list) {
    const m = mesh.instanceMatrix.array, cc = mesh.instanceColor.array;
    list.forEach((e, i) => { m.set(mats.subarray(e.at * 16, e.at * 16 + 16), i * 16); cc.set(cols.subarray(e.at * 3, e.at * 3 + 3), i * 3); });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
  const blank = (geo, n) => { const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, n)); mesh.setColorAt(0, c.setRGB(1, 1, 1)); return mesh; };
  for (const b of cells.values()) {
    const byKind = new Map();
    for (const e of b.trees) { if (!byKind.has(e.kind)) byKind.set(e.kind, []); byKind.get(e.kind).push(e); }
    for (const [kind, list] of byKind) {
      const mesh = blank(geos[kind][2], list.length);
      fill(mesh, list);
      mesh.computeBoundingSphere();
      b.meshes.push(mesh);
      group.add(mesh);
    }
  }
  // the near meshes: [kind][lod], as large as all the trees of that kind
  const near = new Map();
  for (const [kind, n] of kinds) {
    const row = [0, 1, 2].map((l) => { const m = blank(geos[kind][l], n); m.count = 0; m.frustumCulled = false; group.add(m); return m; });
    near.set(kind, row);
  }
  const last = new THREE.Vector3(1e9, 0, 0), buckets = new Map();
  function update(cam) {
    if (last.distanceToSquared(cam) < STEP * STEP) return;
    last.copy(cam);
    for (const [kind] of near) buckets.set(kind, [[], [], []]);
    for (const b of cells.values()) {
      const dx = Math.max(b.x0 - cam.x, 0, cam.x - b.x0 - S), dz = Math.max(b.z0 - cam.z, 0, cam.z - b.z0 - S);
      b.open = Math.hypot(dx, dz) < LOD_FAR[1] + STEP;
      for (const m of b.meshes) m.visible = !b.open;
      if (!b.open) continue;
      for (const e of b.trees) {
        const d = Math.hypot(e.t.x * M - cam.x, e.t.z * M - cam.z);
        buckets.get(e.kind)[Math.max(e.lod, d < LOD_FAR[0] ? 0 : d < LOD_FAR[1] ? 1 : 2)].push(e);
      }
    }
    for (const [kind, row] of near) row.forEach((m, l) => fill(m, buckets.get(kind)[l]));
  }
  return { group, update };
}
