import * as THREE from 'three';
import { PAL } from '../src/client/gfx/palette.js';
import { worldMaterial, paint, U } from '../src/client/gfx/materials.js';
import { createPixelRenderer } from '../src/client/gfx/pixel.js';
import { standinGeometry, standinDef, campGeometry, CAMP_THINGS } from '../src/client/gfx/standins.js';

// The props page (props.html): each stand-in prop, five of it, placed and tinted as
// gfx/terrain.js places and tints them, on flat tundra, each in its own frame; and each of
// the camp's things (its MODELS, made in standins.js), in its own colours, without its lit
// parts.
//   ?only=birch,fern   just those
//   ?clear             almost no fog, to see a model's own colours
//   ?far               the camera three times as far
//   ?studio            a bright grey light, to see a model's shape (not the game's dusk)
const M = 1.5;
const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const q = new URLSearchParams(location.search);
// the trees have models in terrain.js, the camp's things in standins.js; the rest are stand-ins
const TREES = new Set(['pine', 'shore pine', 'dead pine', 'low pine']);
const CAMP = new Set(CAMP_THINGS);

const legend = await (await fetch('../content/legend.json')).json();
const names = q.get('only') ? q.get('only').split(',') : [...Object.keys(legend.props).filter((n) => !TREES.has(n) && !CAMP.has(n)), ...CAMP_THINGS];

const canvas = document.getElementById('world');
const pixel = createPixelRenderer(canvas);
const renderer = pixel.renderer;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2500);
pixel.resize();
if (q.has('clear') || q.has('studio')) U.uFogDensity.value = 0.004;
if (q.has('studio')) { U.uSkyColor.value.setHex(0xc8ccd4); U.uGroundColor.value.setHex(0x70747c); U.uSunColor.value.setHex(0x9a96a0); }

const solid = worldMaterial();
const tallMat = worldMaterial({ sway: true, rime: 0.3 });
scene.add(new THREE.Mesh(paint(new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2), PAL.tundra4), solid));
const sky = new THREE.Color(U.uFogColor.value);

// five of each, far apart from the next prop, each copy placed as terrain.js places a stand-in
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const spots = [[0, 0], [1, 0.6], [-1, 0.8], [0.6, -1], [-0.7, -0.9]];
const cells = [];
names.forEach((name, i) => {
  if (CAMP.has(name)) { // a camp thing: as it is, turned a little each copy
    const geo = campGeometry(name), cx = i * 120;
    geo.computeBoundingBox();
    const bb = geo.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), h = bb.max.y, gap = Math.max(1.6, w / M + 0.6);
    const mesh = new THREE.InstancedMesh(geo, solid, spots.length);
    spots.forEach(([dx, dz], n) => {
      P.set((cx + dx * gap + 0.5) * M, 0, (dz * gap + 0.5) * M);
      Q.setFromAxisAngle(UP, n * 1.3);
      mesh.setMatrixAt(n, M4.compose(P, Q, S.set(1, 1, 1)));
      mesh.setColorAt(n, col.setRGB(1, 1, 1));
    });
    scene.add(mesh);
    cells.push({ name, x: (cx + 0.5) * M, z: 0.5 * M, h, w, tris: geo.attributes.position.count / 3 });
    return;
  }
  const def = standinDef(legend.props, name), shape = def.shape;
  const base = PAL[def.color] ?? PAL.stone4;
  const gap = Math.max(1.6, def.w / M + 0.6);
  const cx = i * 120; // tiles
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
  cells.push({ name, x: (cx + 0.5) * M, z: 0.5 * M, h: def.h, w: def.w, tris: standinGeometry(shape).attributes.position.count / 3 });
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
    const size = Math.max(c.h, c.w * 2.2, 2.4) * (q.has('far') ? 3 : 1);
    camera.position.set(c.x - size * 0.35, c.h * 0.45 + size * 0.28, c.z + size * 1.35);
    camera.lookAt(c.x, c.h * 0.42, c.z);
    U.uCamPos.value.copy(camera.position);
    renderer.render(scene, camera);
  });
  renderer.setScissorTest(false);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
