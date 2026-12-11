// The world on the screen, with three.js, in the look of the other Seeker games here
// (Soundings, Low Pass): drawn at a low resolution and scaled up by whole pixels, flat
// faceted shapes in the Codex's palette, posterized with ordered dithering, and a drifting
// fog that swallows the distance.
//
// Scale: the game counts in tiles; the picture counts in meters, as the other games do. One
// tile is 1.5 m, a Seeker stands 1.6 m, and the spruces around them 20 to 35 m: you are
// small in a tall forest. The land is drawn round the camera a chunk at a time, at its own
// height (gfx/terrain.js); past the fog, the whole land coarsely (gfx/horizon.js).
//
// The API takes x and z in tiles (x east, z south: the map's y); heights are in meters.

import * as THREE from 'three';
import { PAL } from './palette.js';
import { markFigure, wrapFigure } from './marks.js';
import { U, worldMaterial, glowMaterial, figureMaterial, skyMesh, paint, MAX_LIGHTS, EXPOSURE, EXPOSURE_AIR } from './materials.js';
import { createPixelRenderer } from './pixel.js';
import { Seeker, GOLD, NEUTRAL, CLOAKS, pose as pose0, mixPose, walkPose, pickPose, hopPose, fightPose, blowPose } from './seeker.js';
import { dress, groundMesh } from './gear/index.js';
import { WEAR } from '../../sim/kinds.js';
import { createTerrain } from './terrain.js';
import { LAMP_LIGHT } from './models.js';
import { createPerf } from './perf.js';
import { createHorizon, GIANTS } from './horizon.js';
import { setFogTop, createGroundFog } from './fog.js';
import { createCanopy } from './canopy.js';
import { createFar, SIGHTS } from './far.js';
import { createShell, SHELL_REACH } from './shell.js';
import { createStudio, STUDIO_Y } from './studio.js';

const UP = new THREE.Vector3(0, 1, 0); // the camera's up, put back by look() and the menu view

export const M = 1.5; // meters in a tile
const HOLE_M = 400; // the horizon sinks within this many metres of the camera, where the near land is drawn

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function createScene(canvas, content) {
  const t0 = performance.now(), laps = [];
  const lap = (name) => laps.push(name + ' ' + Math.round(performance.now() - t0));
  const map = content.map, legend = content.raw.legend, W = map.w, H = map.h;
  // the fog's top is the land's own line (plan.json, climate.fogTop), when there is a land
  if (map.land?.plan?.climate?.fogTop) setFogTop(map.land.plan.climate.fogTop);
  canvas.style.imageRendering = 'pixelated';
  const pixel = createPixelRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2500);
  // the sky and the horizon, drawn first with their own depth range (pixel.js)
  const back = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(52, 1, 50, 60000) };
  pixel.onResize = (w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); };
  pixel.resize();
  const sky = skyMesh();
  back.scene.add(sky);

  // ------------------------------------------------------------ the land
  // drawn a chunk at a time round the camera, at the land's own height (gfx/terrain.js)
  const terrain = createTerrain({ map, legend, nodeKinds: content.nodeKinds, scene, M });
  const { groundY, setNode, fires } = terrain;
  // the ground fog's depth and the crowns' heights, in textures round the camera (fog.js, canopy.js)
  const groundFog = createGroundFog({ land: map.land, ox: map.ox, oy: map.oy, M });
  const crowns = createCanopy({ terrain, M });
  const flames = { material: terrain.flames };
  const solid = worldMaterial();
  lap('terrain');
  // past it, as far as the menu's "how far you see" says, the far land (gfx/far.js), and
  // under all of it the wood shell to 6 km (gfx/shell.js), there from the first frame
  const far = createFar({ map, scene, M });
  const shell = map.land ? createShell({ land: map.land, legend, ox: map.ox, oy: map.oy, M }) : null;
  if (shell) { shell.visible = false; back.scene.add(shell); far.stands((rgba, n) => shell.setStands(rgba, n)); }
  lap('shell');
  let sightWant = 'near';
  // the sight chosen, stepped back as many steps as auto has stepped it (pixel.js, adapt)
  function applySight() {
    const i = SIGHTS.indexOf(sightWant), now = SIGHTS[Math.max(0, i - (pixel.pixels === 'auto' ? pixel.back || 0 : 0))];
    far.setSight(now);
    if (shell) shell.visible = now !== 'near';
    horizonMesh?.sink(shell?.visible ? SHELL_REACH - 100 : HOLE_M);
    camera.far = Math.max(2500, far.reach + 400);
    camera.updateProjectionMatrix();
  }
  pixel.onSight = applySight;
  console.log(`scene for a ${W} x ${H} map set up in ms: ${laps.join(', ')}`);
  // A faint ring on the ground under what E would use.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 24).rotateX(-Math.PI / 2), glowMaterial(0xd6edf5, { transparent: true, opacity: 0.6, depthWrite: false, fog: 0.3 }));
  ring.visible = false;
  scene.add(ring);
  function mark(x, z, r = 0.55) {
    ring.visible = x !== null;
    if (x !== null) { ring.position.set(x * M, groundY(x, z) + 0.06, z * M); ring.scale.setScalar(r * M); }
  }

  // A warmer, doubled ring under the creature you are locked on to; it turns slowly.
  const lockRing = new THREE.Group();
  const lockMat = glowMaterial(0xf0a080, { transparent: true, opacity: 0.75, depthWrite: false, fog: 0.3 });
  lockRing.add(new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 6).rotateX(-Math.PI / 2), lockMat));
  lockRing.add(new THREE.Mesh(new THREE.RingGeometry(1.12, 1.16, 6, 1, 0, Math.PI / 3).rotateX(-Math.PI / 2), lockMat));
  lockRing.add(new THREE.Mesh(new THREE.RingGeometry(1.12, 1.16, 6, 1, Math.PI, Math.PI / 3).rotateX(-Math.PI / 2), lockMat));
  lockRing.visible = false;
  scene.add(lockRing);
  function lockOn(x, z, r = 0.6, now = 0) {
    lockRing.visible = x !== null;
    if (x !== null) { lockRing.position.set(x * M, groundY(x, z) + 0.07, z * M); lockRing.scale.setScalar(r * M); lockRing.rotation.y = now * 0.0004; }
  }

  // A pale column of light over where the opening sends you next.
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 14, 6, 1, true).translate(0, 7, 0), glowMaterial(0xd6edf5, { transparent: true, opacity: 0.28, depthWrite: false, fog: 0.15 }));
  beam.visible = false;
  scene.add(beam);
  function beacon(x, z) {
    beam.visible = x !== null;
    if (x !== null) beam.position.set(x * M, groundY(x, z), z * M);
  }
  // A wider, fainter column over your spirit's place while it has a task for you (Quest 7).
  const calling = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 24, 8, 1, true).translate(0, 12, 0), glowMaterial(0xe6f2f5, { transparent: true, opacity: 0.16, depthWrite: false, fog: 0.1 }));
  calling.visible = false;
  scene.add(calling);
  function spiritLight(x, z) {
    calling.visible = x !== null;
    if (x !== null) calling.position.set(x * M, groundY(x, z), z * M);
  }

  // ------------------------------------------------------------ figures (1.6 m)
  // Low Pass's Seeker (gfx/seeker.js): yours in the muted gold, the only yellowish thing
  // in view; others in the Codex's neutral figure, and the camp's people in their own
  // cloth. Posed on the 12 fps grid, as the Seeker's own animations are; only where it
  // stands moves every frame.
  const SCALE = 1.6 / 1.75, STEP = 1000 / 12, HOP_MS = 620, HOP_M = 0.62, CYCLE = 1.9; // meters per two steps
  const shadowGeom = paint(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2), 0x05060a);
  const shadowMat = worldMaterial({ transparent: true, opacity: 0.45, depthWrite: false, see: false });
  // look: for you, { height, build, cloak } from content/looks.json (the cloak is always the
  // gold, new, worn or faded, so it stays the one yellowish thing in view); for others, a key
  // into LOOKS below.
  const HEIGHT = { short: 0.94, middling: 1, tall: 1.06 }, BUILD = { slight: 0.9, even: 1, broad: 1.12 };
  const box = (w, h, d, color, x, y, z, glow) => {
    const m = new THREE.Mesh(glow ? new THREE.BoxGeometry(w, h, d) : paint(new THREE.BoxGeometry(w, h, d), color), glow ? glowMaterial(color, { fog: 0.5 }) : solid);
    m.position.set(x, y, z);
    return m;
  };
  // The camp's people: the Seeker's figure in their own cloth, each with one thing to tell
  // them apart from far off.
  const LOOKS = {
    keeper: { cloth: 0x6b6258, shadow: 0x353e50, sheen: 0x94a6b1, lift: 0.1 },
    warden: { cloth: 0x4f5d73, shadow: 0x20242a, sheen: 0x8fb4e8, lift: 0.3, spear: 0x181c20 },
    surveyor: { cloth: 0x557c70, shadow: 0x2a2f32, sheen: 0xd6edf5, lift: 0.3, pack: 0x796e58 },
    hand: { cloth: 0x796e58, shadow: 0x353e50, sheen: 0x94a6b1, lift: 0.1, pack: 0x61554c },
  };
  // cls: your class id, whose marks you carry (gfx/marks.js).
  function figure(self, look = null, cls = null) {
    const L = !self && LOOKS[look];
    const g = new THREE.Group();
    const rig = new Seeker(g, self ? (CLOAKS[look?.cloak] || GOLD) : L || NEUTRAL, self ? 0.4 : L ? L.lift : 0.15);
    const h = (self && HEIGHT[look?.height]) || 1, b = (self && BUILD[look?.build]) || 1;
    rig.root.scale.set(SCALE * b, SCALE * h, SCALE * (1 + (b - 1) * 0.6));
    if (L?.spear) { const s = box(0.05, 2.1, 0.05, L.spear, 0.36, 1.0, 0.1); rig.root.add(s); }
    if (L?.pack) { const p = box(0.32, 0.4, 0.16, L.pack, 0, 1.2, -0.22); rig.root.add(p); }
    if (self && cls) markFigure(rig, cls);
    if (self && look?.wrap) wrapFigure(rig, look.wrap);
    const shadow = new THREE.Mesh(shadowGeom, shadowMat);
    shadow.position.y = 0.04;
    g.add(shadow);
    scene.add(g);
    return { g, rig, shadow, o: pose0(), phase: 0, turn: 0, stride: 0, stepped: false, acc: STEP, hopAt: -1e9, landed: false, tall: 2.15, ...struck() };
  }

  // Creatures on four legs. The back legs swing as a walker's legs and the front legs as
  // its arms; in a fight the front legs strike.
  const CRITTERS = {
    hare: { size: 0.42, coat: 0xedf0f1, dark: 0xc4ced4, eye: 0x010202, ears: true },
    marten: { size: 0.55, coat: 0x667389, dark: 0x353e50, eye: 0xd6edf5, glow: true, tail: 0x4f5d73, long: 1.5 },
    thornback: { size: 1.0, coat: 0x353e50, dark: 0x20242a, eye: PAL.ember, glow: true, spines: 0xc4ced4, long: 1.2 },
    // stand-ins for the road's creatures (plans/strip.md) until each has its own model
    crab: { size: 0.3, coat: 0xc4ced4, dark: 0x94a6b1, eye: 0x010202, long: 0.6 },
    heron: { size: 0.7, coat: 0x94a6b1, dark: 0x4f5d73, eye: 0x010202, long: 0.9 },
    gull: { size: 0.38, coat: 0xedf0f1, dark: 0x94a6b1, eye: 0x010202, tail: 0xc4ced4 },
    crow: { size: 0.36, coat: 0x20242a, dark: 0x010202, eye: 0x2a2f32, tail: 0x20242a },
    fox: { size: 0.55, coat: 0x796e58, dark: 0x353e50, eye: 0x010202, ears: true, tail: 0x796e58, long: 1.3 },
    salamander: { size: 0.3, coat: 0x20242a, dark: 0x010202, eye: PAL.ember, glow: true, tail: PAL.ember, long: 1.6 },
    marmot: { size: 0.45, coat: 0x6b6258, dark: 0x353e50, eye: 0x010202, long: 1.1 },
    grouse: { size: 0.36, coat: 0x6b6258, dark: 0x2a2f32, eye: 0x010202, tail: 0x353e50 },
    goat: { size: 0.75, coat: 0xc4ced4, dark: 0x6b6258, eye: 0x010202, ears: true, long: 1.1 },
    adder: { size: 0.35, coat: 0x94a6b1, dark: 0x667389, eye: PAL.ember, glow: true, tail: 0x94a6b1, long: 2.2 },
    boar: { size: 0.85, coat: 0x2a2f32, dark: 0x20242a, eye: 0x010202, spines: 0x353e50, long: 1.3 },
    ram: { size: 1.0, coat: 0x94a6b1, dark: 0x4f5d73, eye: 0x010202, ears: true, long: 1.15 },
    wolf: { size: 0.95, coat: 0xd6edf5, dark: 0x94a6b1, eye: 0x8fb4e8, glow: true, tail: 0xc4ced4, long: 1.5 },
  };
  function critter(look) {
    const C = CRITTERS[look] || CRITTERS.marten;
    const L = C.long || 1;
    const g = new THREE.Group(), body = new THREE.Group();
    body.add(box(0.36, 0.3, 0.6 * L, C.coat, 0, 0.42, 0));
    const head = box(0.26, 0.24, 0.28, C.coat, 0, 0.58, 0.3 * L + 0.12);
    head.add(box(0.05, 0.05, 0.02, C.eye, -0.07, 0.04, 0.145, !!C.glow));
    head.add(box(0.05, 0.05, 0.02, C.eye, 0.07, 0.04, 0.145, !!C.glow));
    if (C.ears) { head.add(box(0.06, 0.28, 0.04, C.coat, -0.06, 0.24, -0.06)); head.add(box(0.06, 0.28, 0.04, C.coat, 0.06, 0.24, -0.06)); }
    body.add(head);
    if (C.tail) { const t = box(0.1, 0.1, 0.5, C.tail, 0, 0.48, -0.3 * L - 0.22); t.rotation.x = 0.4; body.add(t); }
    if (C.spines) for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(paint(new THREE.ConeGeometry(0.06, 0.34, 4), C.spines), solid);
      sp.position.set(((i % 2) - 0.5) * 0.14, 0.66, (i / 4 - 0.5) * 0.5 * L);
      sp.rotation.x = -0.35;
      body.add(sp);
    }
    const limb = (x, z) => { const p = new THREE.Group(); p.position.set(x, 0.3, z); p.add(box(0.09, 0.3, 0.09, C.dark, 0, -0.15, 0)); body.add(p); return p; };
    const legs = [limb(-0.12, -0.22 * L), limb(0.12, -0.22 * L)];
    const arms = [limb(-0.12, 0.22 * L), limb(0.12, 0.22 * L)];
    body.scale.setScalar(C.size);
    // its own copy of the world's material, so a flash when struck shows on it alone
    const mat = worldMaterial({ see: false });
    body.traverse((o) => { if (o.material === solid) o.material = mat; });
    // turn first, then pitch about its own length: a lunge or a crouch whichever way it faces
    body.rotation.order = 'YXZ';
    const shadow = new THREE.Mesh(shadowGeom, shadowMat);
    shadow.position.y = 0.04;
    shadow.scale.setScalar(C.size * 1.2);
    g.add(body, shadow);
    scene.add(g);
    return { g, body, legs, arms, head, mat, size: C.size, phase: 0, turn: 0, stride: 0, stepped: false, hopAt: -1e9, tall: 0.9 * C.size + 0.35, critter: true, ...struck() };
  }

  // Falling over, t from 0 to 1.
  function fall(f, t) {
    const o = f.critter ? f.body : f.g;
    o.rotation.z = Math.min(1, t * 2.2) * 1.45;
    o.position.y -= Math.max(0, t - 0.6) * 0.8;
  }
  // Put on, or take off (id ''), what a figure wears or holds in one place.
  // The character for the character panel: your figure standing still, not in the world.
  function portraitFigure() {
    const g = new THREE.Group();
    const rig = new Seeker(g, GOLD, 0.4);
    rig.root.scale.setScalar(SCALE);
    rig.root.rotation.y = 0.35;
    const o = pose0();
    rig.apply(o, 1);
    return { g, rig, armed: false, carries: false, pose(armed, carries) {
      const p = pose0();
      if (armed) { p.rEl = -0.75; p.rSh = -0.12; }
      if (carries) { p.lEl = -0.55; p.lSh = -0.08; }
      rig.apply(p, 1);
    } };
  }
  function wear(f, place, id) { dress(f.rig, place, id); if (place === WEAR.MAIN) f.armed = !!id; if (place === WEAR.OFF) f.carries = !!id; }
  const tmpPose = pose0(), tmpWalk = pose0(), GUARD = ['lSh', 'lShZ', 'lEl', 'rSh', 'rShZ', 'rEl'];
  function hop(f, time) { if (time - f.hopAt > HOP_MS) f.hopAt = time; }
  // How high a figure is off the ground at this moment, in meters.
  const hopHeight = (f, time) => { const t = (time - f.hopAt) / HOP_MS; return t > 0 && t < 1 ? 4 * HOP_M * t * (1 - t) : 0; };
  // Blows and being struck: one-shots, like a hop, started by scene.strike and scene.hurt.
  // kind: 'swing' (melee), 'cast' (a shot or a spell thrown at someone), 'call' (on yourself).
  const BLOW_MS = { chop: 440, sweep: 460, cast: 500, call: 620, lunge: 420 }, HURT_MS = 300;
  const struck = () => ({ blow: 'chop', blowAt: -1e9, blowN: 0, side: 1, amp: 1, hurtAt: -1e9, hurtSide: 1 });
  function strike(f, time, kind) {
    // one blow at a time: an ability's use and its hit arrive together
    if (time - f.blowAt < BLOW_MS[f.blow] * 0.7) return;
    f.blowN++;
    f.blow = f.critter ? 'lunge' : kind === 'swing' ? (f.blowN % 3 === 2 ? 'sweep' : 'chop') : kind === 'cast' ? 'cast' : 'call';
    // empty hands take turns; a weapon stays in the right
    f.side = f.armed || f.critter ? 1 : f.blowN % 2 ? 1 : -1;
    f.amp = 0.85 + Math.random() * 0.3;
    f.blowAt = time;
  }
  function hurt(f, time) { f.hurtAt = time; f.hurtSide = Math.random() < 0.5 ? -1 : 1; }
  // How far into a one-shot, 0 to 1, or -1 when not in one.
  const into = (at, ms, time) => { const k = (time - at) / ms; return k > 0 && k < 1 ? k : -1; };
  // The recoil: up fast, then easing back down.
  const recoil = (k) => (k < 0 ? 0 : k < 0.25 ? k / 0.25 : (1 - k) / 0.75);

  function critterPose(f, moved, acting, time) {
    f.body.rotation.y = f.turn;
    const before = Math.floor(f.phase / Math.PI);
    f.phase += moved * M * 3.4;
    f.stepped = f.stride > 0.5 && Math.floor(f.phase / Math.PI) !== before;
    const sw = Math.sin(f.phase) * 0.75 * f.stride;
    f.legs[0].rotation.x = sw; f.legs[1].rotation.x = -sw;
    // fighting and standing its ground: crouched, head low, the front legs set wide
    const crouch = acting ? 1 - f.stride : 0;
    const tq = Math.floor(time / STEP) * STEP; // the one-shots keep to the 12 fps grid
    const sway = Math.sin(tq * 0.006) * 0.12 * crouch;
    // the lunge: drawn back and reared, then the bite forward, then back to its feet
    const kl = into(f.blowAt, BLOW_MS.lunge, tq);
    let d = 0, pitch = 0, bite = 0, paw = 0;
    if (kl >= 0) {
      const u = kl < 0.4 ? kl / 0.4 : kl < 0.55 ? 1 : 1 - (kl - 0.55) / 0.45;
      if (kl < 0.4) { d = -0.12 * u; pitch = -0.3 * u; paw = -0.7 * u; }
      else { d = 0.34 * u; pitch = 0.32 * u; bite = 0.5 * u; paw = -1.3 * u; }
      d *= f.amp; pitch *= f.amp;
    }
    // struck: knocked back and twisted, and a flash
    const kh = into(f.hurtAt, HURT_MS, tq), r = recoil(kh);
    d -= 0.18 * r; pitch -= 0.3 * r;
    f.arms[0].rotation.x = -sw * 0.8 * (1 - crouch) + (-0.45 + sway) * crouch + paw;
    f.arms[1].rotation.x = sw * 0.8 * (1 - crouch) + (-0.45 - sway) * crouch + paw * 0.8;
    f.head.rotation.x = bite + 0.15 * crouch - 0.3 * r;
    f.body.rotation.x = 0.14 * crouch + pitch;
    f.body.rotation.z = 0.15 * r * f.hurtSide;
    d *= f.size;
    f.body.position.set(Math.sin(f.turn) * d, Math.abs(Math.sin(f.phase)) * 0.05 * f.stride - 0.05 * f.size * crouch, Math.cos(f.turn) * d);
    const fl = kh >= 0 && kh < 0.4 ? 2.4 : 1;
    f.mat.uniforms.uTint.value.setRGB(fl, fl * 0.94, fl * 0.9);
  }
  // x, z in tiles. face: the direction it looks, in radians. moved: tiles covered this frame.
  // acting: 'gather' (knelt to pick), 'fight' (on guard) or false.
  function pose(f, x, z, face, moved, acting, time, dt) {
    let d = face - f.turn;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.turn += d * Math.min(1, dt * 0.014);
    const going = moved > 0.0005 ? 1 : 0;
    f.stride += (going - f.stride) * Math.min(1, dt * 0.012);
    if (f.critter) { f.g.position.set(x * M, groundY(x, z), z * M); critterPose(f, moved, acting, time); return; }
    const ht = hopHeight(f, time), ground = groundY(x, z);
    f.g.position.set(x * M, ground, z * M);
    f.g.rotation.z = 0;
    f.rig.root.position.y = ht;
    f.shadow.scale.setScalar(1 - ht * 0.6);
    f.rig.root.rotation.y = f.turn;
    const before = Math.floor(f.phase * 2);
    f.phase += (moved * M) / CYCLE;
    f.stepped = f.stride > 0.5 && ht === 0 && Math.floor(f.phase * 2) !== before;
    const t = (time - f.hopAt) / HOP_MS;
    f.landed = !f.inAir ? false : t >= 1;
    f.inAir = t > 0 && t < 1;
    f.acc += dt;
    if (f.acc < STEP) return;
    f.acc %= STEP;
    // the pose, on the 12 fps grid
    const o = Object.assign(tmpPose, pose0());
    const breathe = Math.sin(time * 0.0021);
    o.chestRx += breathe * 0.015; o.hipY += breathe * 0.004;
    if (acting === 'gather') pickPose(o, time / 1000);
    else {
      if (acting === 'fight') fightPose(o, time / 1000);
      if (f.stride > 0.02) {
        walkPose(Object.assign(tmpWalk, pose0()), f.phase % 1);
        const w = mixPose(o, tmpWalk, f.stride);
        // fighting on the move: the legs walk, but the guard stays up
        if (acting === 'fight') for (const k of GUARD) w[k] = o[k] + (tmpWalk[k] - o[k]) * f.stride * 0.25;
        Object.assign(o, w);
      }
    }
    if (f.inAir) Object.assign(o, mixPose(o, hopPose(Object.assign(tmpWalk, o), t), 0.85));
    // something held: the arm bent to carry it, not swinging free
    if (!acting && f.armed) { o.rEl = Math.min(o.rEl, -0.75); o.rSh = o.rSh * 0.5 - 0.12; }
    if (!acting && f.carries) { o.lEl = Math.min(o.lEl, -0.55); o.lSh = o.lSh * 0.5 - 0.08; }
    const kb = into(f.blowAt, BLOW_MS[f.blow], time);
    if (kb >= 0) blowPose(o, f.blow, kb, f.side, f.amp);
    // struck: thrown back from the waist, arms flung, knocked a little way back, and a flash
    const kh = into(f.hurtAt, HURT_MS, time), r = recoil(kh);
    if (r) {
      o.chestRx -= 0.42 * r; o.headRx -= 0.35 * r; o.hipY -= 0.05 * r; o.chestRz += 0.12 * r * f.hurtSide;
      o.lSh += 0.3 * r; o.rSh += 0.3 * r; o.lShZ += 0.3 * r; o.rShZ -= 0.3 * r;
    }
    f.rig.root.position.x = -Math.sin(f.turn) * 0.14 * r;
    f.rig.root.position.z = -Math.cos(f.turn) * 0.14 * r;
    f.rig.material.uniforms.uFlash.value = kh >= 0 && kh < 0.4 ? 0.6 : 0;
    f.rig.apply(o, STEP / 1000);
  }
  function drop(f) { f.g.removeFromParent(); f.mat?.dispose(); }

  // ------------------------------------------------------------ the character menus' room
  // (gfx/studio.js) A figure is moved into it; on a frame it is on, the world is not drawn at all.
  const room = createStudio();
  let inRoom = false;
  const roomAt = new THREE.Vector3();
  const studio = {
    on(v) { inRoom = !!v; },
    get isOn() { return inRoom; },
    take(f) { room.scene.add(f.g); },
    light(hex) { room.setLight(hex); },
    // the figure on its stone, facing `face`
    pose(f, face, time, dt) {
      pose(f, 0, 0, face, 0, false, time, dt);
      f.g.position.set(0, STUDIO_Y + room.top, 0);
    },
    // the camera about the figure: yaw and pitch as aim() takes them, dist in metres; side
    // slides what it looks at sideways (metres), so the figure stands off the middle
    aim(yaw, pitch, dist, side = 0) {
      const cp = Math.cos(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
      const ty = STUDIO_Y + room.top + 1.0, ox = cy * side, oz = -sy * side;
      camera.up.copy(UP);
      if (camera.fov !== menuFov) { camera.fov = menuFov; camera.updateProjectionMatrix(); }
      camera.position.set(ox + sy * cp * dist, ty + Math.sin(pitch) * dist, oz + cy * cp * dist);
      camera.lookAt(roomAt.set(ox, ty, oz));
    },
  };
  function renderRoom(time, dt) {
    U.uCamPos.value.copy(camera.position);
    U.uSee.value.w = 0;
    U.uExposure.value = EXPOSURE;
    // one light, the spirit's, high and to the front; no fires here
    for (let i = 0; i < MAX_LIGHTS; i++) U.uPointPos.value[i].set(0, -999, 0, 0);
    U.uPointPos.value[0].set(camera.position.x * 0.5, STUDIO_Y + 2.6, camera.position.z * 0.5, 12);
    U.uPointColor.value[0].copy(room.light).multiplyScalar(1.1);
    perf.begin(camera);
    pixel.render(room.scene, camera);
    perf.end(dt, pixel.width + ' x ' + pixel.height);
    pixel.adapt(dt, time);
  }

  // ------------------------------------------------------------ things on the ground
  const gemGeom = new THREE.OctahedronGeometry(0.2, 0);
  const itemColor = (id) => ({ berries: 0x91cbde, shard: 0xd6edf5, pelt: 0x94a6b1, spine: 0xedf0f1, token: 0x8fb4e8 }[id] ?? PAL.snow3);
  // Things lying about: the item's own shape on the ground, turned any which way. An item
  // without a shape is a small glowing gem that turns in the air.
  function thing(itemId, x, z) {
    const seed = hash(Math.round(x * 64), Math.round(z * 64)) * 6;
    let m = groundMesh(itemId);
    if (m) {
      m.userData = { still: true };
      m.position.set(x * M, groundY(x, z) + 0.02, z * M);
      m.rotation.y = seed;
    } else {
      m = new THREE.Mesh(gemGeom, glowMaterial(itemColor(itemId), { fog: 0.5 }));
      m.userData = { y: groundY(x, z) + 0.4, seed };
      m.position.set(x * M, m.userData.y, z * M);
    }
    scene.add(m);
    return m;
  }
  function removeThing(m) { scene.remove(m); if (!m.userData.still) m.material.dispose(); }

  // ------------------------------------------------------------ the camera
  // It turns about the player at a distance (meters). Pulled all the way in it is the player's eyes.
  let camDist = 7;
  const UNDER = 5.5; // the lowest boughs hang higher than this
  // lift: how high the player is off the ground (a hop); the camera follows half of it
  function aim(x, z, yaw, pitch, dist, dt, lift = 0) {
    const px = x * M, pz = z * M, ty = groundY(x, z) + 1.45 + lift * (dist < 0.7 ? 1 : 0.5);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    U.uSee.value.set(px, ty, pz, dist < 0.7 ? 0 : 1);
    if (dist < 0.7) {
      camera.position.set(px, ty + 0.1, pz);
      camera.lookAt(px - sy * cp, ty + 0.1 - sp, pz - cy * cp);
      return true;
    }
    // stay under the crowns, and come closer only when the land itself is in the way: walls,
    // trunks and the rest between are cut away instead (seeThrough in materials.js)
    if (sp > 0.05) dist = Math.min(dist, (UNDER - 1.45) / sp);
    let want = dist;
    for (let i = 1; i <= 20; i++) {
      const d = (dist * i) / 20, sx = x + (sy * cp * d) / M, sz = z + (cy * cp * d) / M;
      if (groundY(sx, sz) + 0.3 > ty + sp * d) { want = Math.max(1, (dist * (i - 1)) / 20); break; }
    }
    camDist += (want - camDist) * (want < camDist ? 1 : Math.min(1, dt * 0.008));
    camera.position.set(px + sy * cp * camDist, ty + sp * camDist, pz + cy * cp * camDist);
    camera.lookAt(px, ty, pz);
    return false;
  }

  // A conversation's close shot: through your eyes on to their face, a step nearer them when
  // you stand off, so they fill the view. s blends it over the camera aim() left (0 to 1).
  const shotEye = new THREE.Vector3(), shotFace = new THREE.Vector3(), shotWas = new THREE.Vector3(), shotLook = new THREE.Vector3();
  // The view narrows a little too, and comes back when s is 0 again.
  let shotFov = null;
  function talkShot(x, z, nx, nz, tall, s) {
    if (s <= 0) {
      if (shotFov !== null) { camera.fov = shotFov; camera.updateProjectionMatrix(); shotFov = null; }
      return;
    }
    if (shotFov === null) shotFov = camera.fov;
    camera.fov = shotFov * (1 - 0.25 * s); camera.updateProjectionMatrix();
    const dx = (nx - x) * M, dz = (nz - z) * M, d = Math.hypot(dx, dz) || 1;
    const k = Math.max(0, d - 1.5) / d; // come within 1.5 m of them
    const ex = x + (dx * k) / M, ez = z + (dz * k) / M;
    // their face (tall is where the name hangs, a hand over the head), a little under it so
    // the face sits just above the middle
    const face = groundY(nx, nz) + tall * 0.63;
    shotFace.set(nx * M, face - 0.12, nz * M);
    // eyes level with theirs, but never under the ground between
    shotEye.set(ex * M, Math.max(groundY(ex, ez) + 0.6, face + 0.08), ez * M);
    // where the camera looked, as far off as the face is from it
    camera.getWorldDirection(shotLook);
    shotWas.copy(camera.position).addScaledVector(shotLook, camera.position.distanceTo(shotFace));
    // they stand a touch left of the middle (the words beside them, on the right), and the view drifts a very
    // little, as a held head does: a few centimetres, slowly, never the same twice
    const fx = shotFace.x - shotEye.x, fz = shotFace.z - shotEye.z, fl = Math.hypot(fx, fz) || 1;
    const rx = -fz / fl, rz = fx / fl, wide = camera.aspect > 1.2 ? 0.12 : 0;
    const t = performance.now() / 1000;
    const swayX = Math.sin(t * 0.37) * 0.018 + Math.sin(t * 0.91 + 1.3) * 0.007;
    const swayY = Math.sin(t * 0.53 + 0.6) * 0.012 + Math.sin(t * 1.27) * 0.004;
    shotEye.x += rx * swayX; shotEye.z += rz * swayX; shotEye.y += swayY;
    shotFace.x += rx * (wide + swayX * 0.4); shotFace.z += rz * (wide + swayX * 0.4); shotFace.y += swayY * 0.5;
    camera.position.lerp(shotEye, s);
    shotWas.lerp(shotFace, s);
    camera.up.copy(UP);
    camera.lookAt(shotWas);
    if (s > 0.5) U.uSee.value.w = 0;
  }

  const v = new THREE.Vector3();
  // Where a point (x, z in tiles, y in meters) is on the screen, or null when it is behind the camera.
  function toScreen(x, y, z) {
    v.set(x * M, y, z * M).project(camera);
    if (v.z > 1 || v.z < -1) return null;
    return [(v.x * 0.5 + 0.5) * canvas.clientWidth, (-v.y * 0.5 + 0.5) * canvas.clientHeight];
  }

  let air = 0, airWant = false; // flying (fleet.js says so each frame)
  const setAir = (on) => { airWant = !!on; };
  const perf = createPerf(pixel.renderer, t0);
  let lastTime = 0;
  const facing = new THREE.Vector3();
  function render(time, things) {
    const dt = lastTime ? time - lastTime : 16;
    lastTime = time;
    U.uTime.value = time / 1000;
    // the menus ask for the room each frame (front.js), so it can never be left on in play
    if (inRoom) { inRoom = false; renderRoom(time, dt); return; }
    U.uCamPos.value.copy(camera.position);
    // high over the land (flying), the picture is lifted a little more, eased in and out
    const above = camera.position.y - groundY(camera.position.x / M, camera.position.z / M);
    const k = Math.min(1, Math.max(0, (above - 8) / 30)), want = EXPOSURE + (EXPOSURE_AIR - EXPOSURE) * k * k * (3 - 2 * k);
    U.uExposure.value += (want - U.uExposure.value) * Math.min(1, dt / 600);
    // flying, the fog thins and lifts off the horizon (fog.js, AIR_THIN), eased in and out
    air += ((airWant ? 1 : 0) - air) * Math.min(1, dt / 900);
    groundFog.update(camera.position, camera.position.y - above, air * air * (3 - 2 * air));
    sky.position.copy(camera.position);
    camera.getWorldDirection(facing);
    terrain.update(camera.position, facing);
    crowns.update(camera.position);
    far.update(camera.position, facing);
    if (shell?.visible) { shell.follow(camera.position); shell.hole(...far.shellHole()); }
    horizonMesh?.follow(camera.position);
    const flick = 1 + 0.18 * Math.sin(time * 0.013) + 0.1 * Math.sin(time * 0.031);
    if (flames) flames.material.uniforms.uTint.value.setHex(PAL.ember).multiplyScalar(flick);
    const near = fires.slice().sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position));
    for (let i = 0; i < MAX_LIGHTS; i++) {
      const p = near[i];
      // a lamp's light is small, cold and steady
      if (p && p.cold) { U.uPointPos.value[i].set(p.x, p.y, p.z, 11); U.uPointColor.value[i].setHex(LAMP_LIGHT).multiplyScalar(1.3); }
      else if (p) { U.uPointPos.value[i].set(p.x, p.y, p.z, 15); U.uPointColor.value[i].setHex(PAL.ember).multiplyScalar(1.1 * flick); }
      else U.uPointPos.value[i].set(0, -999, 0, 0);
    }
    for (const m of things) { if (m.userData.still) continue; m.rotation.y = time * 0.0016 + m.userData.seed; m.position.y = m.userData.y + Math.sin(time * 0.003 + m.userData.seed) * 0.08; }
    perf.begin(camera);
    pixel.render(scene, camera, back);
    perf.end(dt, pixel.width + ' x ' + pixel.height);
    pixel.adapt(dt, time);
  }

  // the menu's video settings: { pixels, hud, cap } for the pixel renderer, fov in degrees,
  // sight: how far you see (gfx/far.js, SIGHTS)
  function settings({ fov, giants, sight, ...px }) {
    if (fov) menuFov = fov;
    if (fov && fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (giants !== undefined) { showGiants = giants; horizonMesh?.setGiants(giants); }
    pixel.set(px);
    if (sight && SIGHTS.includes(sight)) { sightWant = sight; pixel.sights = SIGHTS.indexOf(sight); pixel.back = Math.min(pixel.back || 0, pixel.sights); }
    applySight();
  }

  // Looking from a point at a point (meters), for the ships; fov in degrees (null: the menu's).
  let menuFov = camera.fov;
  function look(from, to, fov = null, up = null) {
    U.uSee.value.w = 0;
    camera.position.copy(from);
    camera.up.copy(up || UP);
    camera.lookAt(to);
    const f = fov ?? menuFov;
    if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  }
  function onFoot() {
    camera.up.copy(UP);
    if (camera.fov !== menuFov) { camera.fov = menuFov; camera.updateProjectionMatrix(); }
  }
  // The treetops (or the bare ground) under a point, in meters, for a ship flying over.
  function canopy(xm, zm) {
    return terrain.canopy(xm / M, zm / M);
  }
  // and the bare ground, for a ship flown by hand (gfx/ship/ship.js, fly)
  canopy.ground = (xm, zm) => terrain.groundY(xm / M, zm / M);
  // The land past the fog (gfx/horizon.js): { heights, size, cellTiles, originX, originY }.
  let horizonMesh = null, showGiants = GIANTS;
  function horizon(land) {
    if (horizonMesh) back.scene.remove(horizonMesh);
    horizonMesh = createHorizon({ ...land, giants: showGiants, hole: shell?.visible ? SHELL_REACH - 100 : HOLE_M });
    back.scene.add(horizonMesh);
  }
  const isCritter = (look) => !!CRITTERS[look];
  return { terrain, groundY, setNode, mark, lockOn, beacon, spiritLight, figure, wear, portraitFigure, critter, isCritter, fall, pose, hop, hopHeight, strike, hurt, drop, thing, removeThing, aim, talkShot, toScreen, render, settings, look, onFoot, setAir, canopy, horizon, studio, three: scene, camera, M };
}
