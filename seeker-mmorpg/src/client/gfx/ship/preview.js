import * as THREE from 'three';
import { U, skyMesh, MAX_LIGHTS } from '../materials.js';
import { Ship } from './ship.js';
import { Interior } from './interior.js';
import { clamp, damp } from './math.js';

// A ship on a stand, to turn round and look at: the bench's panel shows the ship one picks
// there (fleet.js), and tools/ships.html every ship, outside and in. Its own small renderer
// and scene, drawn in the world's pixels, with the world's light but no fog and no fires.

// The roof cut: every ship shader knows where its fragment is in the world (vWorld). Above
// cut.value it is dropped, so the cabin shows from outside like a model with its lid off.
export function cutAbove(root, cut) {
  root.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (!m.isShaderMaterial || m.userData.cut || !/varying vec3 vWorld;/.test(m.fragmentShader)) continue;
      m.userData.cut = true;
      m.uniforms.uCutY = cut;
      m.fragmentShader = m.fragmentShader.replace(/void main\(\)\s*\{/, 'uniform float uCutY;\nvoid main() {\n  if (vWorld.y > uCutY) discard;');
      m.needsUpdate = true;
    }
  });
}

// the hull's extent in the ship's own space
export function shipBox(ship) {
  ship.exterior.updateMatrixWorld(true);
  const box = new THREE.Box3();
  ship.exterior.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  return box;
}

// Draw with the world's light, but no fog and no fires (they are elsewhere in the world).
export function renderClear(renderer, scene, camera) {
  const fog = U.uFogDensity.value, cam = U.uCamPos.value.clone();
  const fires = U.uPointPos.value.map((p) => p.w);
  U.uFogDensity.value = 0;
  for (let i = 0; i < MAX_LIGHTS; i++) U.uPointPos.value[i].w = 0;
  U.uCamPos.value.copy(camera.position);
  renderer.render(scene, camera);
  U.uFogDensity.value = fog;
  U.uCamPos.value.copy(cam);
  for (let i = 0; i < MAX_LIGHTS; i++) U.uPointPos.value[i].w = fires[i];
}

// The bench's picture: one ship on the ground, turning slowly; drag to turn it, the wheel
// to come closer. view 'outside', or 'cabin' (the roof cut off, seen from above).
// px: how many screen pixels make one of its pixels (the world's --u).
export function createShipPreview(canvas, { px = 3 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(skyMesh());
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x272b33 }));
  scene.add(ground);
  const ring = new THREE.Mesh(new THREE.RingGeometry(9.6, 9.75, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a414d }));
  ring.position.y = 0.01;
  scene.add(ring);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 2500);
  const cut = { value: 1e9 };
  const orbit = { theta: 0.8, phi: 1.2, dist: 20, zoom: 1, target: new THREE.Vector3(), held: false, idle: 0 };
  let ship = null, interior = null, box = null, view = 'outside', raf = 0, last = 0, w = 0, h = 0;

  function frameView() {
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    // (a small craft has no cabin to look into: it is shown from outside)
    if (view === 'cabin' && !ship.under) { orbit.target.set(0, ship.y + 0.6, c.z); orbit.dist = s.z * 0.8 + 1.5; orbit.phi = 0.62; }
    else { orbit.target.copy(c); orbit.dist = Math.max(s.x, s.z) * 1.05 + 2; orbit.phi = 1.2; }
  }

  function show(design, name = design.name) {
    if (!ship) { ship = new Ship(scene, design); interior = new Interior(ship); }
    else { ship.setDesign(design); interior.setDesign(design); }
    interior.drawScreen(name, 1, [0, 0, 0], false);
    ship.stand(0, 0, 0, 0);
    ship.setGear(1); ship.setRamp(0); ship.setWear(0);
    ship.sync(performance.now() / 1000);
    cutAbove(ship.root, cut);
    box = shipBox(ship);
    orbit.zoom = 1;
    frameView();
  }

  function setView(v) { view = v; if (ship) frameView(); }

  // input: drag turns it, the wheel comes closer
  let px0 = 0, py0 = 0;
  const down = (e) => { orbit.held = true; px0 = e.clientX; py0 = e.clientY; canvas.setPointerCapture(e.pointerId); };
  const move = (e) => {
    if (!orbit.held) return;
    orbit.theta -= (e.clientX - px0) * 0.01;
    orbit.phi = clamp(orbit.phi - (e.clientY - py0) * 0.008, 0.15, 1.65);
    px0 = e.clientX; py0 = e.clientY; orbit.idle = 0;
  };
  const up = () => { orbit.held = false; };
  const wheel = (e) => { e.preventDefault(); orbit.zoom = clamp(orbit.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 1.8); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });

  function draw(now) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch || !ship) return;
    const bw = Math.max(1, Math.round(cw / px)), bh = Math.max(1, Math.round(ch / px));
    if (bw !== w || bh !== h) { w = bw; h = bh; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    // left alone a moment, it turns by itself
    orbit.idle += dt;
    if (!orbit.held && orbit.idle > 1.5) orbit.theta += dt * 0.3 * Math.min(1, orbit.idle - 1.5);
    const d = damp(orbit.cur ?? orbit.dist * orbit.zoom, orbit.dist * orbit.zoom, 8, dt);
    orbit.cur = d;
    const s = Math.sin(orbit.phi);
    camera.position.set(s * Math.sin(orbit.theta), Math.cos(orbit.phi), s * Math.cos(orbit.theta)).multiplyScalar(d).add(orbit.target);
    camera.lookAt(orbit.target);
    const cabin = view === 'cabin' && !ship.under;
    interior.group.visible = cabin;
    cut.value = cabin ? ship.y + 1.9 : 1e9;
    ship.sync(now / 1000);
    renderClear(renderer, scene, camera);
  }

  return {
    show,
    setView,
    get view() { return view; },
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(draw); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}
