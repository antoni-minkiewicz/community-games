import * as THREE from 'three';
import { U, COMMON, glowMaterial, worldMaterial, paint } from './materials.js';
import { PAL } from './palette.js';

// What abilities and blows look like: bolts that fly, sparks where they land, rings on the
// ground, shells around a body, spikes, a lamp, a censer. Nothing here changes the game; the
// host has already decided. Spirit (S) things are cold light; tech (T) things are hot, grown,
// metal. A few cheap pieces, shared by every ability (the table EFFECTS at the bottom):
//   motes: one instanced mesh of tiny diamonds, a fixed pool, shrinking as they die
//   bolts: a head drawn into that same mesh, trailing motes, a callback where it lands
//   rings, shells: a small pool of meshes, each with its own material for its fade
//   spikes, lamp, censer: built once on first use and reused
//   lingers: anything that lasts (an aura dripping water, a lamp's ring), ticked each frame
// Positions come in tiles from main.js and are turned into meters here (M a tile).

const C = {
  cold: 0xd6edf5, glow: 0x91cbde, water: PAL.berry, deep: PAL.shell2, ember: PAL.ember, hot: 0xe8a07a,
  ash: PAL.shell5, metal: PAL.shell3, stone: PAL.stone4, dust: PAL.moss4, fog: PAL.snow2, dark: PAL.stone3,
  hurt: 0x9c3f2c, salt: 0xe9d6c8,
};

const MAXP = 360; // live motes, at most; more are dropped, not the old ones cut short
const F = 14; // per mote: x y z, vx vy vz, age, life, size, gravity, drag, r g b
const HEADS = 24; // bolts in the air at once
const RINGS = 14, SHELLS = 8;

const PARTICLE_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vCol;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vCol = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const PARTICLE_FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vCol;
void main() {
  gl_FragColor = vec4(finalize(mix(vCol, applyFog(vCol, vWorld), 0.3)), 1.0);
}
`;

// helpers: { groundY(x, z), M, ent(who), tall(who), you(), beatMs(), plain(who), shield(),
// rooted(), planted() }: the world as main.js knows it.
export function createFx(scene, h) {
  const M = h.M;
  const rgb = new Map();
  const colOf = (hex) => { let c = rgb.get(hex); if (!c) { c = new THREE.Color(hex); rgb.set(hex, c); } return c; };

  // ------------------------------------------------------------ motes and bolt heads
  const P = new Float32Array(MAXP * F);
  let np = 0;
  const motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG }), MAXP + HEADS);
  motes.setColorAt(0, colOf(C.cold)); // makes the colour attribute, so the shader is built with it
  motes.frustumCulled = false;
  motes.count = 0;
  scene.add(motes);
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), dv = new THREE.Vector3();
  const ZAXIS = new THREE.Vector3(0, 0, 1);

  function mote(x, y, z, vx, vy, vz, life, size, g, drag, hex) {
    if (np >= MAXP) return;
    const o = np++ * F, c = colOf(hex);
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz;
    P[o + 6] = 0; P[o + 7] = life; P[o + 8] = size; P[o + 9] = g; P[o + 10] = drag;
    P[o + 11] = c.r; P[o + 12] = c.g; P[o + 13] = c.b;
  }
  // n motes from a point (meters): o = { sp speed m/s, up, life ms, size, g, drag, r spawn
  // radius, dx dy dz a direction to lean toward, lean }
  function spray(x, y, z, n, hex, o) {
    const sp = o.sp ?? 2, r = o.r ?? 0, lean = o.lean ?? 0;
    for (let i = 0; i < n; i++) {
      let ax = Math.random() - 0.5, ay = Math.random() - 0.5, az = Math.random() - 0.5;
      const l = Math.hypot(ax, ay, az) || 1;
      ax /= l; ay /= l; az /= l;
      const s = sp * (0.45 + Math.random() * 0.55);
      mote(x + ax * r, y + ay * r * (o.flat ? 0.2 : 1), z + az * r,
        (ax + (o.dx || 0) * lean) * s, (ay * (o.flat ? 0.15 : 1) + (o.dy || 0) * lean) * s + (o.up || 0), (az + (o.dz || 0) * lean) * s,
        (o.life ?? 500) * (0.6 + Math.random() * 0.4), (o.size ?? 0.12) * (0.7 + Math.random() * 0.5), o.g ?? 0, o.drag ?? 1.5, hex);
    }
  }

  // ------------------------------------------------------------ where people are
  let myX = 0, myZ = 0;
  // Fill v with the ground under w (a person, or [x, z] in tiles), in meters; their height,
  // or 0 if they are gone.
  function at(w, v) {
    let x, z, tall;
    if (Array.isArray(w)) { x = w[0]; z = w[1]; tall = 2; }
    else if (w === h.you()) { x = myX; z = myZ; tall = 2.15; }
    else { const e = h.ent(w); if (!e) return 0; x = e.rx; z = e.ry; tall = h.tall(w); }
    v.set(x * M, h.groundY(x, z), z * M);
    return tall;
  }
  const spot = (w) => { const v = new THREE.Vector3(); return at(w, v) ? [v.x / M, v.z / M] : null; };
  const beats = (n) => n * h.beatMs();
  // set down a little beside whoever set it, not inside their feet (the rules hold it where they stood)
  const aside = (w) => [w[0] + 0.55, w[1] + 0.55];
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // ------------------------------------------------------------ lingers: what lasts
  const lingers = [];
  const linger = (tick) => { lingers.push(tick); };
  const later = (ms, fn) => { let t = 0; linger((dt) => { t += dt; if (t < ms) return true; fn(); return false; }); };
  // motes given off by someone for a while: fn(v ground, tall) each `every` ms
  function aura(w, ms, every, fn, keep) {
    let t = 0, acc = every;
    const v = new THREE.Vector3();
    linger((dt) => {
      t += dt; acc += dt;
      const tall = at(w, v);
      if (!tall || t > ms || (keep && !keep())) return false;
      while (acc >= every) { acc -= every; fn(v, tall); }
      return true;
    });
  }

  // ------------------------------------------------------------ rings on the ground
  const thinRing = new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2);
  const wideRing = new THREE.RingGeometry(0.72, 1, 32).rotateX(-Math.PI / 2);
  const ringPool = [];
  for (let i = 0; i < RINGS; i++) {
    const m = new THREE.Mesh(thinRing, glowMaterial(C.cold, { transparent: true, opacity: 1, depthWrite: false, fog: 0.3 }));
    m.visible = false; m.renderOrder = 2; m.frustumCulled = false;
    scene.add(m); ringPool.push(m);
  }
  // o = { r0, r1 (tiles), ms, col, op, y (meters up), wide, steady (holds, then fades), keep }
  function ring(w, o) {
    const m = ringPool.find((r) => !r.visible);
    if (!m) return;
    m.geometry = o.wide ? wideRing : thinRing;
    m.material.uniforms.uTint.value.setHex(o.col ?? C.cold);
    m.visible = true;
    let t = 0;
    const v = new THREE.Vector3();
    const tick = (dt) => {
      t += dt;
      const k = Math.min(1, t / o.ms);
      if (k >= 1 || !at(w, v) || (o.keep && !o.keep())) { m.visible = false; return false; }
      const e = o.steady ? Math.min(1, t / 250) : 1 - (1 - k) * (1 - k);
      const r = o.steady ? o.r1 * (0.92 + 0.08 * e) : o.r0 + (o.r1 - o.r0) * e;
      m.position.set(v.x, v.y + (o.y ?? 0.08), v.z);
      m.scale.setScalar(Math.max(0.01, r * M));
      const fade = o.steady ? Math.min(e, (o.ms - t) / 400) * (0.85 + 0.15 * Math.sin(t * 0.004)) : 1 - k;
      m.material.uniforms.uOpacity.value = (o.op ?? 0.7) * Math.max(0, fade);
      return true;
    };
    tick(0);
    linger(tick);
  }

  // ------------------------------------------------------------ shells around a body
  const shellGeom = new THREE.IcosahedronGeometry(1, 1);
  const shellPool = [];
  for (let i = 0; i < SHELLS; i++) {
    const m = new THREE.Mesh(shellGeom, glowMaterial(C.cold, { transparent: true, opacity: 1, depthWrite: false, fog: 0.3 }));
    m.visible = false; m.renderOrder = 3; m.frustumCulled = false;
    scene.add(m); shellPool.push(m);
  }
  // o = { ms, col, op, s0, s1 (scale, 1 a body's size), pulse, keep }
  function shell(w, o) {
    const m = shellPool.find((s) => !s.visible);
    if (!m) return;
    m.material.uniforms.uTint.value.setHex(o.col ?? C.cold);
    m.visible = true;
    let t = 0;
    const v = new THREE.Vector3();
    const tick = (dt) => {
      t += dt;
      const k = Math.min(1, t / o.ms), tall = at(w, v);
      if (k >= 1 || !tall || (o.keep && t > 200 && !o.keep())) { m.visible = false; return false; }
      const e = 1 - (1 - Math.min(1, t / Math.min(o.ms, 300))) ** 2;
      const s = (o.s0 ?? 1) + ((o.s1 ?? 1) - (o.s0 ?? 1)) * e;
      const w0 = Math.max(0.45, tall * 0.3);
      m.position.set(v.x, v.y + tall * 0.45, v.z);
      m.scale.set(w0 * s, tall * 0.55 * s, w0 * s);
      m.rotation.y = o.pulse ? Math.floor(t / 83) * 0.05 : 0; // the plates turn on the 12 fps grid
      const fade = o.pulse ? Math.min(1, (o.ms - t) / 300) * (0.75 + 0.25 * Math.sin(t * 0.006)) : 1 - k * k;
      m.material.uniforms.uOpacity.value = (o.op ?? 0.4) * Math.max(0, fade);
      return true;
    };
    tick(0);
    linger(tick);
  }

  // ------------------------------------------------------------ spikes, lamp, censer
  const solid = worldMaterial();
  const glowCache = new Map();
  const glowOf = (hex) => { let g = glowCache.get(hex); if (!g) { g = glowMaterial(hex, { fog: 0.35 }); glowCache.set(hex, g); } return g; };
  const spikeGeom = paint(new THREE.ConeGeometry(0.09, 0.8, 4).translate(0, 0.4, 0), PAL.stone3);
  const props = { spikes: [], lamp: [], censer: [] };
  const build = {
    spikes() {
      const g = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(spikeGeom, solid);
        const a = (i / 6) * Math.PI * 2 + 0.4;
        s.position.set(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
        s.rotation.set(Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45); // leaning out, driven in
        g.add(s);
      }
      return g;
    },
    lamp() {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(paint(new THREE.CylinderGeometry(0.12, 0.17, 0.22, 6).translate(0, 0.11, 0), PAL.stone2), solid));
      g.add(new THREE.Mesh(paint(new THREE.BoxGeometry(0.03, 0.5, 0.03).translate(0.1, 0.42, 0), PAL.shell2), solid));
      g.add(new THREE.Mesh(paint(new THREE.BoxGeometry(0.03, 0.5, 0.03).translate(-0.1, 0.42, 0), PAL.shell2), solid));
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0).scale(1, 1.5, 1).translate(0, 0.45, 0), glowOf(C.salt));
      core.name = 'core';
      g.add(core);
      return g;
    },
    censer() {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(paint(new THREE.BoxGeometry(0.035, 1.0, 0.035).translate(0, 0.5, 0), PAL.stone2), solid);
        leg.position.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
        leg.rotation.set(-Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28);
        g.add(leg);
      }
      g.add(new THREE.Mesh(paint(new THREE.CylinderGeometry(0.14, 0.08, 0.18, 6).translate(0, 0.62, 0), PAL.shell1), solid));
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.12).translate(0, 0.72, 0), glowOf(C.ember));
      core.name = 'core';
      g.add(core);
      return g;
    },
  };
  // one of a kind set at w for ms: at most two of each in the world, the oldest moved
  function prop(kind, w, ms, o = {}) {
    const list = props[kind];
    let p = list.find((x) => !x.g.visible);
    if (!p && list.length < 2) { p = { g: build[kind](), n: 0 }; p.g.visible = false; scene.add(p.g); list.push(p); }
    if (!p) p = list.reduce((a, b) => (a.n < b.n ? a : b));
    const id = (p.n = performance.now());
    const g = p.g, v = new THREE.Vector3();
    g.visible = true;
    let t = 0;
    linger((dt) => {
      if (p.n !== id) return false; // taken for a newer one
      t += dt;
      if (t > ms || !at(w, v) || (o.keep && t > 200 && !o.keep())) { g.visible = false; return false; }
      // rises out of the ground, and sinks back at the end, on the 12 fps grid
      const k = Math.min(1, Math.floor(Math.min(t, ms - t) / 83) * 83 / (o.rise ?? 160));
      g.position.set(v.x, v.y - (1 - k) * (o.sink ?? 0.8), v.z);
      g.scale.setScalar(o.scale ?? 1);
      if (o.tick) o.tick(v, t, dt);
      return true;
    });
  }

  // ------------------------------------------------------------ bolts
  // A style: head colour, size and length; trail; speed (m/s); arc (m); what it does on landing.
  const STYLES = {
    water: { col: C.water, size: 0.2, len: 1.6, speed: 34, arc: 0.5, trail: C.glow, every: 22, tr: { sp: 0.4, g: 6, life: 380, size: 0.08 } },
    slug: { col: C.ash, size: 0.06, len: 7, speed: 70, trail: C.ash, every: 30, tr: { sp: 0.1, life: 120, size: 0.05 }, muzzle: C.hot },
    lance: { col: C.hot, size: 0.1, len: 9, speed: 80, trail: C.ember, every: 10, tr: { sp: 0.3, up: 0.3, life: 420, size: 0.08 }, muzzle: C.ember },
    pierce: { col: C.cold, size: 0.08, len: 12, speed: 90, trail: C.hot, every: 8, tr: { sp: 0.2, life: 300, size: 0.07 }, muzzle: C.hot },
    flare: { col: C.ember, size: 0.2, len: 1.3, speed: 22, arc: 7, trail: C.hot, every: 14, tr: { sp: 0.5, g: 3, life: 600, size: 0.09 }, muzzle: C.ember },
    thread: { col: C.cold, size: 0.07, len: 3, speed: 30, wave: 0.35, trail: C.glow, every: 16, tr: { sp: 0.1, life: 260, size: 0.05 } },
    omen: { col: C.dark, size: 0.24, len: 1, speed: 13, arc: 1.2, wave: 0.2, trail: C.fog, every: 20, tr: { sp: 0.3, up: 0.3, life: 700, size: 0.12, drag: 3 } },
    sight: { col: C.cold, size: 0.12, len: 2.5, speed: 40, trail: C.cold, every: 24, tr: { sp: 0.1, life: 220, size: 0.05 } },
    hollow: { col: C.fog, size: 0.2, len: 1.2, speed: 18, arc: 0.6, trail: C.dark, every: 18, tr: { sp: 0.3, g: -0.5, life: 600, size: 0.1 } },
    mend: { col: C.cold, size: 0.16, len: 1, speed: 16, arc: 1.6, trail: C.glow, every: 18, tr: { sp: 0.25, up: 0.4, life: 600, size: 0.07 } },
    puff: { col: C.metal, size: 0.14, len: 1, speed: 18, arc: 1, trail: C.ash, every: 24, tr: { sp: 0.3, up: 0.3, life: 500, size: 0.1 } },
    shot: { col: C.glow, size: 0.1, len: 2.5, speed: 40, trail: C.glow, every: 24, tr: { sp: 0.1, life: 200, size: 0.05 } },
  };
  const bolts = [];
  // From someone's chest to someone's (followed while it flies), or to a point [x, z] in tiles
  // past them; land(v, tall) where it lands.
  function bolt(from, to, style, land, beyond = 0) {
    const st = STYLES[style];
    if (!st || bolts.length >= HEADS) { if (land) { const tall = at(to, tmp); if (tall) land(tmp, tall); } return; }
    const fromTall = at(from, tmp);
    if (!fromTall) return;
    const toTall = at(to, tmp2);
    if (!toTall) return;
    const b = { st, to, land, sx: tmp.x, sy: tmp.y + fromTall * 0.55, sz: tmp.z, tx: 0, ty: 0, tz: 0, t: 0, dur: 0, acc: 0, beyond, x: 0, y: 0, z: 0 };
    b.x = b.sx; b.y = b.sy; b.z = b.sz;
    let d = Math.hypot(tmp2.x - b.sx, tmp2.z - b.sz);
    if (beyond) d += beyond * M;
    b.dur = Math.max(90, Math.min(700, (d / st.speed) * 1000));
    if (st.muzzle) {
      dv.set(tmp2.x - b.sx, 0, tmp2.z - b.sz).normalize();
      spray(b.sx + dv.x * 0.5, b.sy, b.sz + dv.z * 0.5, style === 'lance' ? 12 : 5, st.muzzle, { sp: 2.5, dx: dv.x, dz: dv.z, lean: 1.4, life: 160, size: 0.09, drag: 6 });
    }
    bolts.push(b);
  }
  function stepBolt(b, dt) {
    b.t += dt;
    const tall = at(b.to, tmp);
    if (tall) { b.tx = tmp.x; b.ty = tmp.y + tall * 0.55; b.tz = tmp.z; } // follows them while it flies
    let tx = b.tx, ty = b.ty, tz = b.tz;
    if (b.beyond) { // a piercing round goes on past them, the way it was going
      dv.set(tx - b.sx, 0, tz - b.sz).normalize().multiplyScalar(b.beyond * M);
      tx += dv.x; tz += dv.z; ty = b.ty - 0.3;
    }
    const k = Math.min(1, b.t / b.dur), st = b.st;
    const px = b.x, py = b.y, pz = b.z;
    b.x = b.sx + (tx - b.sx) * k; b.y = b.sy + (ty - b.sy) * k + (st.arc || 0) * 4 * k * (1 - k); b.z = b.sz + (tz - b.sz) * k;
    if (st.wave) { const s = Math.sin(k * 18) * st.wave * (1 - k); dv.set(tz - b.sz, 0, b.sx - tx).normalize(); b.x += dv.x * s; b.z += dv.z * s; }
    if (b.beyond && !b.landed && Math.hypot(b.x - b.tx, b.z - b.tz) < 0.6) { b.landed = true; b.land?.(tmp.set(b.tx, b.ty - (tall || 2) * 0.55, b.tz), tall || 2); }
    b.acc += dt;
    while (b.acc >= st.every) { b.acc -= st.every; spray(b.x, b.y, b.z, 1, st.trail, st.tr); }
    b.dx = b.x - px; b.dy = b.y - py; b.dz = b.z - pz;
    if (k < 1) return true;
    if (!b.beyond && b.land) b.land(tmp.set(b.tx, b.ty - (tall || 2) * 0.55, b.tz), tall || 2);
    return false;
  }

  // ------------------------------------------------------------ what lands
  const chips = { sp: 3, up: 1.5, g: 9, life: 450, size: 0.1, drag: 1 };
  const embers = { sp: 4, up: 1, g: 6, life: 380, size: 0.08, drag: 2 };
  const splashO = { sp: 2.6, up: 2.2, g: 9, life: 520, size: 0.1, drag: 1 };
  const smoke = { sp: 0.6, up: 0.6, life: 900, size: 0.2, drag: 2, r: 0.2 };
  const fogPuff = { sp: 1.2, up: 0.3, life: 1100, size: 0.32, drag: 2.5, r: 0.5 };
  const motesUp = { sp: 0.35, up: 1.1, life: 1000, size: 0.08, drag: 0.5, r: 0.5, flat: true };
  const drip = { sp: 0.1, g: 7, life: 420, size: 0.07, drag: 0, r: 0.35 };

  // a blow landing on someone: x y z of the body's middle
  function blow(v, tall, hex, n = 8, o = embers) {
    spray(v.x, v.y + tall * 0.5, v.z, n, hex, o);
    spray(v.x, v.y + tall * 0.5, v.z, Math.ceil(n / 3), C.ash, o);
  }
  // a jolt: a sharp flat ring at the waist, and sparks flung sideways
  function jolt(w, hex) {
    const tall = at(w, tmp);
    if (!tall) return;
    ring(w, { r0: 0.15, r1: 1.1, ms: 220, col: hex, op: 0.9, y: tall * 0.5, wide: true });
    spray(tmp.x, tmp.y + tall * 0.5, tmp.z, 8, hex, { sp: 5, life: 220, size: 0.08, drag: 4, flat: true });
  }
  function soak(w, ms) {
    aura(w, ms, 170, (v, tall) => spray(v.x, v.y + tall * 0.75, v.z, 1, C.water, drip));
  }
  function heal(w) {
    const tall = at(w, tmp);
    if (!tall) return;
    ring(w, { r0: 0.3, r1: 1.1, ms: 700, col: C.glow, op: 0.8 });
    spray(tmp.x, tmp.y + 0.2, tmp.z, 14, C.cold, motesUp);
    aura(w, 700, 90, (v) => spray(v.x, v.y + 0.3, v.z, 1, C.glow, motesUp));
  }
  function splash(v, tall) {
    spray(v.x, v.y + tall * 0.55, v.z, 12, C.water, splashO);
    spray(v.x, v.y + tall * 0.55, v.z, 4, C.cold, splashO);
  }

  // ------------------------------------------------------------ the table
  // Each ability's look: (caster, target, its numbers from classes.json). Plain attacks are drawn
  // from the blow itself (hit), by `plain`.
  const EFFECTS = {
    // Warden: stone and grown plate
    brace: (c) => {
      shell(c, { col: C.stone, op: 0.65, s0: 1.45, s1: 0.95, ms: 420 });
      ring(c, { r0: 1.2, r1: 0.4, ms: 300, col: C.stone, op: 0.8, wide: true });
      const tall = at(c, tmp); if (tall) spray(tmp.x, tmp.y + tall * 0.6, tmp.z, 10, C.stone, chips);
    },
    plate: (c, t, ab) => {
      const tall = at(c, tmp); if (tall) spray(tmp.x, tmp.y + tall * 0.55, tmp.z, 14, C.hot, embers);
      const mine = c === h.you();
      shell(c, { col: C.metal, op: 0.34, s0: 0.5, s1: 1.08, ms: beats(ab?.shield?.[1] ?? 6), pulse: true, keep: mine ? () => h.shield() > 0 : null });
    },
    grind: (c, t, ab) => {
      const r = ab?.taunt ?? 6;
      ring(c, { r0: 0.4, r1: r, ms: 600, col: C.stone, op: 0.9, wide: true });
      later(160, () => ring(c, { r0: 0.3, r1: r * 0.75, ms: 520, col: C.glow, op: 0.5 }));
      const tall = at(c, tmp); if (tall) spray(tmp.x, tmp.y + 0.1, tmp.z, 20, C.dust, { sp: 4, up: 0.8, g: 4, life: 600, size: 0.14, drag: 2, flat: true, r: 0.4 });
    },
    'hammer-arm': (c, t) => {
      const tall = at(t, tmp);
      if (tall) { blow(tmp, tall, C.ember, 18, { sp: 5.5, up: 1.6, g: 8, life: 420, size: 0.11, drag: 1.5 }); spray(tmp.x, tmp.y + tall * 0.5, tmp.z, 5, C.dark, smoke); }
      shell(t, { col: C.hot, op: 0.55, s0: 1, s1: 1.35, ms: 180 });
      jolt(t, C.hot);
    },
    anchor: (c, t, ab) => {
      const mine = c === h.you(), where = spot(c);
      if (!where) return;
      prop('spikes', where, beats(ab?.root ?? 8), { keep: mine ? h.rooted : null, rise: 120, sink: 0.8 });
      ring(where, { r0: 0.3, r1: 1.6, ms: 400, col: C.dust, op: 0.8, wide: true });
      at(where, tmp); spray(tmp.x, tmp.y + 0.05, tmp.z, 12, C.hot, { ...embers, r: 0.45, flat: true });
    },
    // Cantor: warm water and the tide's pale light
    mend: (c, t) => (t === c ? heal(t) : bolt(c, t, 'mend', () => heal(t))),
    'salt-lamp': (c, t, ab) => {
      const where = spot(c);
      if (!where) return;
      const [, b, r] = ab?.lamp ?? [4, 10, 5], ms = beats(b);
      prop('lamp', aside(where), ms, { scale: 1.6, tick: (v) => { if (Math.random() < 0.08) spray(v.x + (Math.random() - 0.5) * r * M * 1.2, v.y + 0.1, v.z + (Math.random() - 0.5) * r * M * 1.2, 1, C.glow, motesUp); if (Math.random() < 0.15) spray(v.x, v.y + 0.75, v.z, 1, C.salt, { sp: 0.2, up: 0.5, life: 700, size: 0.05 }); } });
      ring(where, { r1: r, ms, col: C.salt, op: 0.35, steady: true });
      ring(where, { r0: 0.2, r1: r, ms: 700, col: C.glow, op: 0.6 });
      at(where, tmp); spray(tmp.x, tmp.y + 0.4, tmp.z, 10, C.hot, embers);
    },
    ebb: (c, t) => {
      const go = () => {
        const tall = at(t, tmp); if (!tall) return;
        ring(t, { r0: 1.4, r1: 0.15, ms: 450, col: C.water, op: 0.8 });
        spray(tmp.x, tmp.y + tall * 0.6, tmp.z, 10, C.deep, { sp: 1.6, g: 5, life: 600, size: 0.09, r: 0.3 });
        later(300, () => heal(t));
      };
      if (t === c) go(); else bolt(c, t, 'water', go);
    },
    haul: (c, t, ab) => bolt(c, t, 'water', (v, tall) => {
      splash(v, tall);
      // a rope of water drawn back toward the one who hauls
      const fromTall = at(c, tmp2);
      if (fromTall) { dv.set(tmp2.x - v.x, 0, tmp2.z - v.z).normalize(); spray(v.x, v.y + tall * 0.5, v.z, 16, C.water, { sp: 6, dx: dv.x, dz: dv.z, lean: 2.5, life: 380, size: 0.09, drag: 3 }); }
      soak(t, beats(ab?.soak ?? 6));
    }),
    rebreather: (c, t, ab) => {
      const go = () => {
        const ms = beats(ab?.cover?.[1] ?? 8);
        shell(t, { col: C.fog, op: 0.28, s0: 0.6, s1: 1.05, ms, pulse: true });
        aura(t, ms, 260, (v, tall) => spray(v.x, v.y + tall * 0.85, v.z, 1, C.ash, { sp: 0.15, up: 0.7, life: 700, size: 0.06 }));
        const tall = at(t, tmp); if (tall) spray(tmp.x, tmp.y + tall * 0.8, tmp.z, 8, C.hot, embers);
      };
      if (t === c) go(); else bolt(c, t, 'puff', go);
    },
    // Lancer: the gun's hot metal, and the reckoner's cold sums
    reckon: (c) => {
      const tall = at(c, tmp); if (!tall) return;
      ring(c, { r0: 1.8, r1: 0.2, ms: 450, col: C.cold, op: 0.9, y: tall * 0.95 });
      later(120, () => ring(c, { r0: 1.2, r1: 0.15, ms: 350, col: C.glow, op: 0.7, y: tall * 0.95 }));
      spray(tmp.x, tmp.y + tall * 0.95, tmp.z, 6, C.cold, { sp: 1.5, life: 300, size: 0.06, flat: true, drag: 4 });
    },
    lance: (c, t) => bolt(c, t, 'lance', (v, tall) => { blow(v, tall, C.ember, 16, { sp: 5, up: 1.2, g: 6, life: 450, size: 0.1, drag: 1.5 }); spray(v.x, v.y + tall * 0.5, v.z, 5, C.dark, smoke); }),
    set: (c, t) => {
      const mine = c === h.you(), where = spot(c);
      if (!where) return;
      prop('spikes', where, mine ? 60000 : 4000, { keep: mine ? h.planted : null, scale: 0.65 });
      ring(where, { r0: 0.3, r1: 1.2, ms: 350, col: C.dust, op: 0.8, wide: true });
      at(where, tmp); spray(tmp.x, tmp.y + 0.6, tmp.z, 8, C.hot, embers);
    },
    'piercing-round': (c, t) => bolt(c, t, 'pierce', (v, tall) => blow(v, tall, C.hot, 10), 7),
    flare: (c, t, ab) => {
      const where = spot(t);
      if (!where) return;
      const [b, r] = ab?.mark ?? [6, 5], ms = beats(b);
      bolt(c, t, 'flare', (v) => {
        spray(v.x, v.y + 4, v.z, 24, C.ember, { sp: 4, g: 3, life: 700, size: 0.1, drag: 1.5 });
        spray(v.x, v.y + 4, v.z, 8, C.hot, { sp: 2, g: 2, life: 900, size: 0.08, drag: 1.5 });
        ring(where, { r1: r, ms, col: C.ember, op: 0.32, steady: true });
        // the flare hangs and sinks over the marked ground, dropping sparks
        let t0 = 0;
        linger((dt) => { t0 += dt; if (t0 > ms) return false; const k = t0 / ms; spray(v.x, v.y + 4 - k * 3, v.z, 1, (t0 / 100) % 2 < 1 ? C.ember : C.hot, { sp: 0.3, g: 1.5, life: 500, size: 0.11 }); return true; });
      });
    },
    // Augur: fog, threads, the pale light of what will happen
    omen: (c, t, ab) => bolt(c, t, 'omen', () => {
      const ms = beats(ab?.dot?.[1] ?? 10);
      aura(t, ms, 140, (v, tall) => {
        const a = Math.random() * Math.PI * 2;
        spray(v.x + Math.sin(a) * 0.5, v.y + tall * (0.3 + Math.random() * 0.7), v.z + Math.cos(a) * 0.5, 1, Math.random() < 0.7 ? C.dark : C.glow, { sp: 0.2, g: -0.4, life: 800, size: 0.09 });
      });
    }),
    censer: (c, t, ab) => {
      const where = spot(c);
      if (!where) return;
      const [, b, r] = ab?.censer ?? [20, 8, 4], ms = beats(b);
      prop('censer', aside(where), ms, { scale: 1.3, tick: (v) => { if (Math.random() < 0.18) spray(v.x, v.y + 1.0, v.z, 1, C.fog, { sp: 0.3, up: 0.5, life: 1500, size: 0.15, drag: 0.6, r: 0.1 }); if (Math.random() < 0.04) spray(v.x, v.y + 0.95, v.z, 1, C.ember, { sp: 0.2, up: 0.6, life: 500, size: 0.05 }); } });
      ring(where, { r1: r, ms, col: C.fog, op: 0.3, steady: true });
      ring(where, { r0: 0.3, r1: r, ms: 650, col: C.fog, op: 0.6, wide: true });
    },
    withdraw: (c) => {
      const tall = at(c, tmp); if (!tall) return;
      spray(tmp.x, tmp.y + tall * 0.5, tmp.z, 22, C.fog, fogPuff); // where you were
      later(250, () => { const t2 = at(c, tmp2); if (t2) spray(tmp2.x, tmp2.y + t2 * 0.5, tmp2.z, 12, C.fog, fogPuff); }); // where you come out
    },
    foresight: (c, t, ab) => bolt(c, t, 'sight', (v, tall) => {
      const ms = beats(ab?.foresee ?? 4);
      ring(t, { r1: 0.45, ms, col: C.cold, op: 0.8, steady: true, y: tall + 0.25 });
      ring(t, { r0: 1.2, r1: 0.3, ms: 400, col: C.cold, op: 0.8, y: tall + 0.25 });
      spray(v.x, v.y + tall + 0.25, v.z, 6, C.cold, { sp: 1, life: 400, size: 0.06, flat: true });
    }),
    hollow: (c, t, ab) => bolt(c, t, 'hollow', (v, tall) => {
      shell(t, { col: C.dark, op: 0.5, s0: 1.5, s1: 0.8, ms: 450 });
      // the strength drawn out of it, toward whoever said it
      if (at(c, tmp2)) { dv.set(tmp2.x - v.x, 0, tmp2.z - v.z).normalize(); spray(v.x, v.y + tall * 0.6, v.z, 10, C.fog, { sp: 2.5, dx: dv.x, dz: dv.z, lean: 1.5, life: 600, size: 0.1, drag: 2 }); }
      aura(t, beats(ab?.weaken?.[1] ?? 8), 200, (w, tl) => spray(w.x, w.y + tl * 0.9, w.z, 1, C.dark, { sp: 0.15, g: 1.5, life: 700, size: 0.08, r: 0.3 }));
    }),
  };
  // Plain attacks: how a blow from afar flies, and how it lands.
  const PLAIN = {
    strike: { land: (v, tall) => blow(v, tall, C.stone, 8, chips) },
    splash: { bolt: 'water', land: (v, tall, to, ab) => { splash(v, tall); soak(to, beats(ab?.soak ?? 6)); } },
    sidearm: { bolt: 'slug', land: (v, tall) => blow(v, tall, C.hot, 6) },
    unravel: { bolt: 'thread', land: (v, tall, to, ab, from) => {
      // threads pulled out of it, toward the one who pulled
      if (at(from, tmp2)) { dv.set(tmp2.x - v.x, 0, tmp2.z - v.z).normalize(); spray(v.x, v.y + tall * 0.55, v.z, 9, C.glow, { sp: 3, dx: dv.x, dz: dv.z, lean: 1.2, dy: 0.3, life: 500, size: 0.06, drag: 2.5 }); }
    } },
  };

  // ------------------------------------------------------------ the news
  const castAt = new Map(), castOn = new Map(); // who -> when they last used an ability, and on whom
  // Someone used ability ab (from classes.json; null if their class is not known here) on target.
  function used(who, ab, target) {
    castAt.set(who, performance.now()); castOn.set(who, target);
    const e = ab && EFFECTS[ab.id];
    if (e) { e(who, target, ab); return; }
    if (ab?.kind === 'plain') return;
    // someone else's ability: a small flash of light where they stand
    const tall = at(who, tmp);
    if (tall) { ring(who, { r0: 0.2, r1: 1, ms: 350, col: C.glow, op: 0.6 }); spray(tmp.x, tmp.y + tall * 0.6, tmp.z, 6, C.cold, motesUp); }
  }
  // A creature winding up a heavy blow, landing in ms: a dark ring grows under it until then.
  function windup(who, ms) {
    ring(who, { r0: 0.4, r1: 1.6, ms, col: C.hurt, op: 0.8, wide: true });
    shell(who, { ms, col: C.hurt, op: 0.3, s0: 0.9, s1: 1.25, pulse: true });
  }
  // A blow from one to another (dmg 0: a miss).
  function hit(from, to, dmg) {
    const tall = at(to, tmp);
    if (!tall) return;
    // the ability that made this blow already drew it (the news comes in the same breath)
    if (performance.now() - (castAt.get(from) ?? -1e9) < 120) {
      if (castOn.get(from) !== to) blow(tmp, tall, C.hot, 6); // a piercing round's others
      return;
    }
    if (from === to) { blow(tmp, tall, C.hurt, 6); return; }
    const ab = h.plain(from), pl = ab && PLAIN[ab.id];
    const fromTall = at(from, tmp2);
    const far = fromTall && Math.hypot(tmp.x - tmp2.x, tmp.z - tmp2.z) > 2.6 * M;
    const land = (v, tl) => {
      if (!dmg) { spray(v.x, v.y + tl * 0.5, v.z, 5, C.fog, { sp: 1, life: 400, size: 0.12, drag: 3 }); return; }
      if (pl?.land) pl.land(v, tl, to, ab, from);
      else blow(v, tl, from === h.you() ? C.ash : C.hurt, 7);
    };
    if (pl?.bolt || (far && !pl)) bolt(from, to, pl?.bolt || 'shot', land);
    else land(tmp, tall);
  }

  // Someone went up a level: the spirit's light rises through them. A ring opens on the
  // ground, a shell swells and lets go, and for a breath and a half motes climb from their
  // feet past their head, cold light with a little of the gold in it; then a last ring.
  function rise(w) {
    const tall = at(w, tmp);
    if (!tall) return;
    ring(w, { r0: 0.3, r1: 2.6, ms: 900, col: C.glow, op: 0.8, wide: true });
    later(260, () => ring(w, { r0: 0.2, r1: 1.6, ms: 1100, col: C.salt, op: 0.6 }));
    shell(w, { ms: 700, col: C.cold, op: 0.16, s0: 0.5, s1: 1.15 });
    spray(tmp.x, tmp.y + tall * 0.5, tmp.z, 26, C.cold, { sp: 2.6, life: 900, size: 0.14, drag: 2.5, up: 1 });
    aura(w, 1500, 35, (v, tl) => {
      const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.35;
      const hex = Math.random() < 0.25 ? C.salt : Math.random() < 0.5 ? C.glow : C.cold;
      mote(v.x + Math.cos(a) * r * M * 0.5, v.y + Math.random() * 0.3, v.z + Math.sin(a) * r * M * 0.5,
        -Math.cos(a) * 0.15, 1.2 + Math.random() * 1.4, -Math.sin(a) * 0.15,
        1100 + Math.random() * 500, 0.1 + Math.random() * 0.08, -1.8, 0.4, hex);
    });
    later(1500, () => ring(w, { r0: 1.4, r1: 0.4, ms: 700, col: C.glow, op: 0.5 }));
  }

  // ------------------------------------------------------------ each frame
  const arr = motes.instanceMatrix.array, carr = motes.instanceColor.array;
  // dt in ms; where you stand, in tiles
  function update(dt, px, pz) {
    myX = px; myZ = pz;
    for (let i = lingers.length - 1; i >= 0; i--) if (!lingers[i](dt)) { lingers[i] = lingers[lingers.length - 1]; lingers.pop(); }
    for (let i = bolts.length - 1; i >= 0; i--) if (!stepBolt(bolts[i], dt)) { bolts[i] = bolts[bolts.length - 1]; bolts.pop(); }
    const s = dt / 1000;
    let n = 0;
    for (let i = 0; i < np; ) {
      const o = i * F;
      P[o + 6] += dt;
      if (P[o + 6] >= P[o + 7]) { np--; if (i < np) P.copyWithin(o, np * F, np * F + F); continue; }
      const drag = Math.max(0, 1 - P[o + 10] * s);
      P[o + 4] -= P[o + 9] * s;
      P[o + 3] *= drag; P[o + 4] *= drag; P[o + 5] *= drag;
      P[o] += P[o + 3] * s; P[o + 1] += P[o + 4] * s; P[o + 2] += P[o + 5] * s;
      const k = P[o + 6] / P[o + 7], size = P[o + 8] * (1 - k * k);
      mat4.makeScale(size, size, size).setPosition(P[o], P[o + 1], P[o + 2]);
      mat4.toArray(arr, n * 16);
      carr[n * 3] = P[o + 11]; carr[n * 3 + 1] = P[o + 12]; carr[n * 3 + 2] = P[o + 13];
      n++; i++;
    }
    for (const b of bolts) {
      const st = b.st;
      dv.set(b.dx || 0, b.dy || 0, b.dz || 1e-3);
      if (dv.lengthSq() < 1e-8) dv.set(b.tx - b.sx, b.ty - b.sy, b.tz - b.sz);
      q.setFromUnitVectors(ZAXIS, dv.normalize());
      // the head stretches along its way, more for the fast ones
      sv.set(st.size, st.size, st.size * st.len);
      mat4.compose(pv.set(b.x, b.y, b.z), q, sv).toArray(arr, n * 16);
      const c = colOf(st.col);
      carr[n * 3] = c.r; carr[n * 3 + 1] = c.g; carr[n * 3 + 2] = c.b;
      n++;
    }
    motes.count = n;
    motes.visible = n > 0;
    motes.instanceMatrix.needsUpdate = true;
    motes.instanceColor.needsUpdate = true;
  }

  return { used, hit, windup, rise, update, bolt, ring, shell, spray, EFFECTS };
}
