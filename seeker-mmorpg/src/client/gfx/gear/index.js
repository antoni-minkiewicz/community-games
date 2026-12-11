// Items in the picture: worn on a figure, held in a hand, lying on the ground, and drawn as
// the little pictures in the backpack. The shapes themselves are in held.js (things held,
// small things, the wreck's debris) and worn.js (clothes, armour, packs, belts), made from
// code like the figure they go on.
//
// An item's look is its id in items.json. Each shape is built once and shared.

import * as THREE from 'three';
import { HELD, THINGS, NODES } from './held.js';
import { WORN } from './worn.js';
import { smoothNormals } from '../seeker.js';
import { figureMaterial, U } from '../materials.js';
import { WEAR } from '../../../sim/kinds.js';

const cache = new Map();
function shape(key, make) {
  if (!cache.has(key)) {
    const g = make();
    if (g) smoothNormals(g);
    cache.set(key, g || null);
  }
  return cache.get(key);
}

export const nodeShape = (id) => (NODES[id] ? shape('node/' + id, NODES[id]) : null);

// How an item lies on the ground: resting on y = 0, centred. Things held are laid on their side.
export function groundShape(id) {
  return shape('ground/' + id, () => {
    if (WORN[id]?.ground) return WORN[id].ground();
    if (THINGS[id]) return THINGS[id]();
    if (!HELD[id]) return null;
    const g = HELD[id]();
    if (id === 'hatch-lid') g.rotateX(-Math.PI / 2); // face up
    else g.rotateZ(Math.PI / 2).rotateY(0.6);
    g.computeBoundingBox();
    const b = g.boundingBox;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  });
}

// ------------------------------------------------------------ on a figure
// How a held thing sits in the fist: the shapes point up from the grip (+Y); in the hand's
// space the arm hangs down, so the thing is tipped forward. A shield faces out from the arm;
// a lamp hangs as it is.
const GRIP = {
  default: [1.8, 0, 0],
  'boat-hook': [1.6, 0, 0],
  maul: [1.7, 0, 0],
  'hatch-lid': [0, Math.PI / 2, 0],
  'hand-lamp': [0, 0, 0],
};

// The figure's groups a worn part belongs to: [rig group, part name, side].
function mounts(rig, place, id) {
  const w = WORN[id];
  if (place === WEAR.MAIN || place === WEAR.OFF) {
    if (!HELD[id]) return [];
    return [[place === WEAR.MAIN ? rig.armR.hand : rig.armL.hand, 'held', 0]];
  }
  if (!w) return [];
  const out = [];
  if (w.head) out.push([rig.head, 'head', 0]);
  if (w.chest) out.push([rig.chest, 'chest', 0]);
  if (w.hips) out.push([rig.hips, 'hips', 0]);
  for (const [side, arm, leg] of [[1, rig.armL, rig.legL], [-1, rig.armR, rig.legR]]) {
    if (w.fore) out.push([arm.el, 'fore', side]);
    if (w.thigh) out.push([leg.hip, 'thigh', side]);
    if (w.shin) out.push([leg.knee, 'shin', side]);
  }
  return out;
}

function partShape(id, part, side) {
  if (part === 'held') return shape('held/' + id, HELD[id]);
  const f = WORN[id][part];
  return shape(`worn/${id}/${part}/${side}`, () => f(side));
}

// Put on (or take off, item id '') what a figure wears in one place. Keeps the meshes on the
// rig so the next change can take them away.
export function dress(rig, place, id) {
  rig.gear ??= [];
  for (const m of rig.gear[place] || []) m.parent?.remove(m);
  rig.gear[place] = [];
  if (!id) return;
  for (const [group, part, side] of mounts(rig, place, id)) {
    const g = partShape(id, part, side);
    if (!g) continue;
    const m = new THREE.Mesh(g, rig.material);
    if (part === 'held') m.rotation.set(...(GRIP[id] || GRIP.default), 'YXZ');
    group.add(m);
    rig.gear[place].push(m);
  }
}

// ------------------------------------------------------------ lying on the ground
const groundMat = figureMaterial(0.35);
export function groundMesh(id) {
  const g = groundShape(id);
  return g ? new THREE.Mesh(g, groundMat) : null;
}

// ------------------------------------------------------------ the little pictures
// Each item drawn once, small, from above at an angle, in the same look as the world: a
// picture a few dozen pixels across, scaled up by whole pixels in the page.
const ICON = 40;
let iconRenderer = null;
const icons = new Map();
export function iconOf(id) {
  if (icons.has(id)) return icons.get(id);
  const g = groundShape(id);
  if (!g) { icons.set(id, null); return null; }
  if (!iconRenderer) {
    iconRenderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    iconRenderer.setPixelRatio(1);
    iconRenderer.setSize(ICON, ICON, false);
    iconRenderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    iconRenderer.setClearColor(0x000000, 0);
  }
  const scene = new THREE.Scene();
  const m = new THREE.Mesh(g, iconMat);
  scene.add(m);
  g.computeBoundingSphere();
  const s = g.boundingSphere;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const d = s.radius / Math.sin((15 * Math.PI) / 180) * 0.8;
  const dir = new THREE.Vector3(0.55, 0.95, 0.75).normalize();
  cam.position.copy(s.center).addScaledVector(dir, d);
  cam.lookAt(s.center);
  const url = renderAlone(scene, cam, ICON, ICON);
  icons.set(id, url);
  return url;
}
const iconMat = figureMaterial(0.75);

// Render with this game's materials into a picture, without disturbing the world's camera.
function renderAlone(scene, cam, w, h) {
  const keep = U.uCamPos.value.clone();
  U.uCamPos.value.copy(cam.position);
  iconRenderer.setSize(w, h, false);
  iconRenderer.render(scene, cam);
  U.uCamPos.value.copy(keep);
  return iconRenderer.domElement.toDataURL();
}

// The character as the character panel shows them: a figure with what they wear, turned a
// little toward the viewer. `figure` is made by the caller (scene.figure-like, from seeker.js).
export function portrait(group, w, h) {
  if (!iconRenderer) iconOf('flint-knife');
  const scene = new THREE.Scene();
  const parent = group.parent;
  scene.add(group);
  const cam = new THREE.PerspectiveCamera(24, w / h, 0.05, 50);
  cam.position.set(1.1, 1.25, 4.3);
  cam.lookAt(0, 0.82, 0);
  const url = renderAlone(scene, cam, w, h);
  if (parent) parent.add(group); else scene.remove(group);
  return url;
}
