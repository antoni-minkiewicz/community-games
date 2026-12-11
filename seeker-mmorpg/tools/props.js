import * as THREE from 'three';
import { PAL } from '../src/client/gfx/palette.js';
import { worldMaterial, glowMaterial, paint, U } from '../src/client/gfx/materials.js';
import { createPixelRenderer } from '../src/client/gfx/pixel.js';
import { standinGeometry, standinDef } from '../src/client/gfx/standins.js';
import { treeGeometries } from '../src/client/gfx/trees.js';
import { treeAt, treeNames } from '../src/client/gfx/stands.js';
import { createModels, placeInstance } from '../src/client/gfx/models.js';

// The props page (props.html): each prop, five of it, placed and tinted as gfx/terrain.js
// places and tints them, on flat tundra, each in its own frame. With nothing asked for, the
// props that are still stand-ins (gfx/standins.js).
//   ?only=birch,fern   just those: a tree (gfx/stands.js), a model (gfx/models.js) or a stand-in
//   ?all               every prop of the legend
//   ?lod=1             the trees simpler (1) or as far off (2)
//   ?at=400,120        the tiles the five stand on, moved (a pine is of the stand it grows in)
//   ?clear             almost no fog, to see a model's own colours
//   ?far               the camera three times as far
//   ?near              the camera close in, to see a model's making
//   ?studio            a bright grey light, to see a model's shape (not the game's dusk)
const M = 1.5;
const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const q = new URLSearchParams(location.search);
const solid = worldMaterial();
const tallMat = worldMaterial({ sway: true, rime: 0.3 });
const treeMat = worldMaterial({ rime: 0.45, sway: true });
// the trees and the things with models of their own, from the tables the land draws from;
// the rest are stand-ins
// (the map's characters a model looks round at: the ribs set out in a row, a rib beside each skull)
const chars = new Map();
const MODELS = createModels({ solid, treeMat, glow: (c, o) => glowMaterial(c, { fog: 0.4, ...o }), flameMat: glowMaterial(PAL.ember, { fog: 0.3 }), charAt: (x, y) => chars.get(x + ',' + y) || '' });
const MODELLED = new Set([...treeNames, ...Object.keys(MODELS)]);

const legend = await (await fetch('../content/legend.json')).json();
const names = q.get('only') ? q.get('only').split(',') : Object.keys(legend.props).filter((n) => q.has('all') || !MODELLED.has(n));
const LOD = Math.max(0, Math.min(2, Number(q.get('lod')) || 0));
const [AX, AY] = (q.get('at') || '0,0').split(',').map(Number);

const canvas = document.getElementById('world');
const pixel = createPixelRenderer(canvas);
const renderer = pixel.renderer;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2500);
pixel.resize();
if (q.has('clear') || q.has('studio')) U.uFogDensity.value = 0.004;
if (q.has('studio')) { U.uSkyColor.value.setHex(0xc8ccd4); U.uGroundColor.value.setHex(0x70747c); U.uSunColor.value.setHex(0x9a96a0); }

scene.add(new THREE.Mesh(paint(new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2), PAL.tundra4), solid));
const sky = new THREE.Color(U.uFogColor.value);

// five of each, far apart from the next prop, each copy placed as terrain.js places a stand-in
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const spots = [[0, 0], [1, 0.6], [-1, 0.8], [0.6, -1], [-0.7, -0.9]];
const cells = [];
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
names.forEach((name, i) => {
  const def = standinDef(legend.props, name), shape = def.shape;
  const cx = i * 120; // tiles
  const cell = { name, x: (cx + 0.5) * M, z: 0.5 * M, h: def.h, w: def.w, tris: 0 };
  cells.push(cell);
  if (treeNames.includes(name)) {
    // a tree: as terrain.js sets one, at the level of detail asked for
    const gap = Math.max(2, (def.h * 0.5) / M), list = new Map();
    for (const [dx, dz] of spots) {
      const x = Math.round(cx + dx * gap) + 37 + AX, y = Math.round(dz * gap) + 11 + AY, t = treeAt(name, x, y);
      t.px = cx + dx * gap + 0.5; t.pz = dz * gap + 0.5; t.seed = hash(x, y + 7);
      if (!list.has(t.kind)) list.set(t.kind, []);
      list.get(t.kind).push(t);
      cell.h = Math.max(cell.h, t.ht);
    }
    cell.w = Math.max(cell.w, gap * M * 1.2);
    const counts = [];
    for (const [kind, ts] of list) {
      const geo = treeGeometries()[kind][LOD], mesh = new THREE.InstancedMesh(geo, treeMat, ts.length);
      ts.forEach((t, n) => {
        Q.setFromAxisAngle(UP, t.seed * 40).premultiply(Q2.setFromAxisAngle(P.set(Math.cos(t.leanTurn), 0, Math.sin(t.leanTurn)), t.lean));
        P.set(t.px * M, -t.sink, t.pz * M);
        S.set(t.ht * t.wd, t.ht, t.ht * t.wd);
        mesh.setMatrixAt(n, M4.compose(P, Q, S));
        const v = 0.82 + 0.3 * ((t.seed * 7.13) % 1);
        mesh.setColorAt(n, col.setRGB(v * 0.97 * t.tint[0], v * t.tint[1], v * 1.02 * t.tint[2]));
      });
      scene.add(mesh);
      counts.push(tris(geo));
    }
    cell.tris = counts.join(', ');
    return;
  }
  if (MODELS[name]) {
    // a thing with a model: its parts, each on the tiles that part is for
    const gap = Math.max(1.6, (def.w * 1.7) / M, (def.h * 0.3) / M, name === 'fallen pine' ? 6 : name === 'fallen pylon' ? 10 : 0);
    // the ribs stand in a row going away from the camera, one a tile; each skull has a rib beside it, a different side each
    const tiles = name === 'rib' ? [-2, -1, 0, 1, 2].map((d) => [cx, d]) : spots.map(([dx, dz]) => [Math.round(cx + dx * gap), Math.round(dz * gap)]);
    if (name === 'rib') for (const [x, y] of tiles) chars.set(x + AX + ',' + (y + AY), '0');
    if (name === 'skull') tiles.forEach(([x, y], n) => { const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1], [2, 0]][n]; chars.set(x + dx + AX + ',' + (y + dy + AY), '0'); });
    const counts = [];
    for (const [geo, material, place, only] of MODELS[name]) {
      const mine = only ? tiles.filter(([x, y]) => only(x + AX, y + AY)) : tiles;
      counts.push(tris(geo));
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(geo, material, mine.length);
      mine.forEach(([x, y], n) => {
        placeInstance(mesh, n, place(x + AX, y + AY), x + AX, y + AY, () => 0, M);
        mesh.getMatrixAt(n, M4); M4.elements[12] -= AX * M; M4.elements[14] -= AY * M; mesh.setMatrixAt(n, M4);
      });
      scene.add(mesh);
    }
    cell.tris = counts.join(' + ');
    cell.w = Math.max(cell.w, gap * M * 1.2);
    return;
  }
  const base = PAL[def.color] ?? PAL.stone4;
  const gap = Math.max(1.6, def.w / M + 0.6);
  const mesh = new THREE.InstancedMesh(standinGeometry(shape), shape === 'conifer' || shape === 'broadleaf' ? tallMat : solid, spots.length);
  spots.forEach(([dx, dz], n) => {
    const x = Math.round(cx + dx * gap) + 37, y = Math.round(dz * gap) + 11;
    const r = hash(x * 3 + 1, y * 5 + 2), r2 = hash(y + 11, x - 7);
    const px = cx + dx * gap + 0.5 + (r - 0.5) * 0.3, pz = dz * gap + 0.5 + (r2 - 0.5) * 0.3;
    P.set(px * M, -(def.h > 4 ? 0.3 : 0.05), pz * M);
    Q.setFromAxisAngle(UP, r * 6.283);
    const w = def.w * (0.85 + 0.3 * r2);
    S.set(w, def.h * (0.85 + 0.3 * hash(x, y + 3)), w);
    mesh.setMatrixAt(n, M4.compose(P, Q, S));
    mesh.setColorAt(n, col.setHex(base).multiplyScalar(0.88 + 0.22 * hash(x + 5, y)));
  });
  scene.add(mesh);
  cell.tris = tris(standinGeometry(shape));
});

// the frames: a grid as square as fits
const n = cells.length, cols = Math.ceil(Math.sqrt(n * 1.5)), rows = Math.ceil(n / cols);
const labels = document.getElementById('names');
labels.style.cssText = 'position:absolute;inset:0;pointer-events:none;color:#c8ccd0;font:12px Georgia,serif';
for (const [i, c] of cells.entries()) {
  const d = document.createElement('div');
  d.textContent = `${c.name} (${c.tris} triangles)`;
  d.style.cssText = `position:absolute;left:${(i % cols) / cols * 100}%;top:${Math.floor(i / cols) / rows * 100}%;padding:4px 6px`;
  labels.append(d);
}

function frame(t) {
  if (pixel.dirty) pixel.resize();
  U.uTime.value = t / 1000;
  const W = pixel.width, H = pixel.height, cw = Math.floor(W / cols), chh = Math.floor(H / rows);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, W, H); renderer.setClearColor(0x000000); renderer.clear();
  cells.forEach((c, i) => {
    const x = (i % cols) * cw, y = H - (Math.floor(i / cols) + 1) * chh;
    renderer.setViewport(x + 1, y + 1, cw - 2, chh - 2);
    renderer.setScissor(x + 1, y + 1, cw - 2, chh - 2);
    renderer.setClearColor(sky);
    camera.aspect = (cw - 2) / (chh - 2);
    camera.updateProjectionMatrix();
    const size = Math.max(c.h, c.w * 2.2, 2.4) * (q.has('far') ? 3 : q.has('near') ? 0.4 : 1);
    camera.position.set(c.x - size * 0.35, c.h * 0.45 + size * 0.28, c.z + size * 1.35);
    camera.lookAt(c.x, c.h * 0.42, c.z);
    U.uCamPos.value.copy(camera.position);
    renderer.render(scene, camera);
  });
  renderer.setScissorTest(false);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
