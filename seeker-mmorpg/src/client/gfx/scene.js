// The world on the screen, with three.js: the land as one mesh made from the map, trees and
// rocks as instances, figures, things on the ground, and a camera that follows from behind.
// One tile is one unit. x is east, z is south (the map's y), y is up.

import * as THREE from 'three';
import { PAL } from './palette.js';

const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function createScene(canvas, content) {
  const map = content.map, legend = content.raw.legend, W = map.w, H = map.h;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAL.sky);
  scene.fog = new THREE.Fog(PAL.sky, 28, 92);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
  scene.add(new THREE.HemisphereLight(0xdfe8ef, 0x3e545b, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1e0, 2.2);
  sun.position.set(-0.6, 1, 0.45);
  scene.add(sun);

  // ------------------------------------------------------------ the land
  // A tile's own height: flat ground at 0, water a little below, cliffs higher the deeper
  // into the rock they are, so the edge of the world rises like hills.
  const tileDefs = map.tileNames.map((n) => legend.tiles[n]);
  const depth = new Uint8Array(W * H);
  const isHigh = (i) => (tileDefs[map.tile[i]].h || 0) > 0;
  for (let pass = 1; pass <= 6; pass++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!isHigh(i) || depth[i] !== pass - 1) continue;
      let inner = true;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (!isHigh(j) || depth[j] < pass - 1) inner = false;
      }
      if (inner) depth[i] = pass;
    }
  }
  const tileH = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = tileDefs[map.tile[i]];
    const h = (d.h || 0) / 16;
    tileH[i] = h > 0 ? h * (0.9 + depth[i] * 1.15) + ((d.rough || 0) / 16) * hash(x, y) * (1 + depth[i] * 0.5) : h;
  }
  const at = (x, y) => tileH[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
  // A corner is as low as the lowest tile around it, so every slope lies inside the higher tile.
  const cornerH = new Float32Array((W + 1) * (H + 1));
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) cornerH[y * (W + 1) + x] = Math.min(at(x - 1, y - 1), at(x, y - 1), at(x - 1, y), at(x, y));

  function groundY(x, z) {
    const tx = Math.max(0, Math.min(W - 1, Math.floor(x))), tz = Math.max(0, Math.min(H - 1, Math.floor(z)));
    const u = Math.max(0, Math.min(1, x - tx)), v = Math.max(0, Math.min(1, z - tz));
    const r = tz * (W + 1) + tx;
    const a = cornerH[r], b = cornerH[r + 1], c = cornerH[r + W + 1], d = cornerH[r + W + 2], m = tileH[tz * W + tx];
    if (v <= u && v <= 1 - u) return a + (b - a) * u + (m - (a + b) / 2) * 2 * v;
    if (v >= u && v >= 1 - u) return c + (d - c) * u + (m - (c + d) / 2) * 2 * (1 - v);
    if (u <= v) return a + (c - a) * v + (m - (a + c) / 2) * 2 * u;
    return b + (d - b) * v + (m - (b + d) / 2) * 2 * (1 - u);
  }

  {
    const pos = new Float32Array(W * H * 36), col = new Float32Array(W * H * 36);
    const c = new THREE.Color(), snow = new THREE.Color(PAL.snow3);
    let k = 0;
    const put = (x, y, z) => { pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; k += 3; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = tileDefs[map.tile[i]];
      const r = y * (W + 1) + x;
      const a = cornerH[r], b = cornerH[r + 1], cc = cornerH[r + W + 1], dd = cornerH[r + W + 2], m = tileH[i];
      const tri = [[x, a, y, x + 1, b, y], [x + 1, b, y, x + 1, dd, y + 1], [x + 1, dd, y + 1, x, cc, y + 1], [x, cc, y + 1, x, a, y]];
      for (let t = 0; t < 4; t++) {
        c.setHex(PAL[d.color] ?? 0x808080);
        if (m > 2.2) c.lerp(snow, Math.min(1, (m - 2.2) / 2.5));
        c.multiplyScalar(0.9 + 0.2 * hash(x * 4 + t, y * 4 + 1));
        const q = tri[t];
        put(x + 0.5, m, y + 0.5); put(q[3], q[4], q[5]); put(q[0], q[1], q[2]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const water = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ color: PAL.shell2, transparent: true, opacity: 0.82 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(W / 2, -0.1, H / 2);
    scene.add(water);
  }

  // ------------------------------------------------------------ trees, rocks, shrubs
  const flat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const spots = { pine: [], boulder: [], fire: [], post: [], crate: [] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const name = map.propNames[map.prop[y * W + x]];
    if (name && spots[name]) spots[name].push([x, y]);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  function instances(geom, mat, list, place) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geom, mat, list.length);
    list.forEach((s, i) => {
      const o = place(s, i);
      Pv.set(s[0] + 0.5, groundY(s[0] + 0.5, s[1] + 0.5) + (o.y || 0), s[1] + 0.5);
      Q.setFromAxisAngle(UP, o.turn || 0);
      S.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sx ?? o.s ?? 1);
      mesh.setMatrixAt(i, M.compose(Pv, Q, S));
      if (o.color !== undefined) mesh.setColorAt(i, col.setHex(o.color).multiplyScalar(o.shade ?? 1));
    });
    scene.add(mesh);
    return mesh;
  }
  const size = (s) => 0.85 + 0.75 * hash(s[0], s[1] + 7);
  const greens = [PAL.tundra3, PAL.tundra4, PAL.moss2, PAL.tundra3];
  instances(new THREE.CylinderGeometry(0.07, 0.13, 0.9, 5).translate(0, 0.45, 0), flat(PAL.moss3), spots.pine, (s) => ({ s: size(s) }));
  instances(new THREE.ConeGeometry(0.62, 1.5, 6).translate(0, 1.35, 0), flat(0xffffff), spots.pine, (s) => ({ s: size(s), turn: hash(s[0], s[1]) * 6, color: greens[(hash(s[1], s[0]) * 4) | 0], shade: 0.85 + 0.3 * hash(s[0] + 3, s[1]) }));
  instances(new THREE.ConeGeometry(0.42, 1.1, 6).translate(0, 2.15, 0), flat(0xffffff), spots.pine, (s) => ({ s: size(s), turn: hash(s[0], s[1]) * 6 + 0.5, color: greens[(hash(s[1], s[0]) * 4) | 0], shade: 1 + 0.25 * hash(s[0] + 3, s[1]) }));
  instances(new THREE.ConeGeometry(0.2, 0.45, 6).translate(0, 2.62, 0), flat(PAL.snow3), spots.pine, (s) => ({ s: size(s), turn: hash(s[0], s[1]) * 6 + 0.5 }));
  instances(new THREE.IcosahedronGeometry(0.46, 0).translate(0, 0.2, 0), flat(0xffffff), spots.boulder, (s) => ({ sx: 0.9 + 0.3 * hash(s[0], s[1]), sy: 0.6 + 0.5 * hash(s[1], s[0]), turn: hash(s[0], s[1] + 1) * 6, color: PAL.stone4, shade: 0.8 + 0.35 * hash(s[0] + 9, s[1]) }));
  instances(new THREE.BoxGeometry(0.72, 0.6, 0.72).translate(0, 0.3, 0), flat(PAL.moss4), spots.crate, (s) => ({ turn: hash(s[0], s[1]) * 0.6 - 0.3 }));
  instances(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 5).translate(0, 0.75, 0), flat(PAL.moss3), spots.post, () => ({}));
  instances(new THREE.BoxGeometry(0.2, 0.24, 0.2).translate(0, 1.55, 0), new THREE.MeshBasicMaterial({ color: 0xdff2ff }), spots.post, () => ({}));
  instances(new THREE.CylinderGeometry(0.34, 0.4, 0.14, 7).translate(0, 0.07, 0), flat(PAL.stone2), spots.fire, () => ({}));
  const flames = instances(new THREE.ConeGeometry(0.2, 0.6, 5).translate(0, 0.42, 0), new THREE.MeshBasicMaterial({ color: PAL.ember }), spots.fire, () => ({}));
  const fireLights = spots.fire.slice(0, 4).map((s) => {
    const l = new THREE.PointLight(PAL.ember, 6, 9, 1.6);
    l.position.set(s[0] + 0.5, groundY(s[0] + 0.5, s[1] + 0.5) + 0.8, s[1] + 0.5);
    scene.add(l);
    return l;
  });

  // Shrubs: the bush is always there, the berries only while there is something to pick.
  const nodeSpots = map.nodes.x.map((x, n) => [x, map.nodes.y[n]]);
  const bushes = instances(new THREE.IcosahedronGeometry(0.4, 0).translate(0, 0.28, 0), flat(0xffffff), nodeSpots, (s) => ({ sy: 0.8, turn: hash(s[0], s[1]) * 6, color: PAL.moss6 }));
  const berryGeom = (() => {
    const parts = [[0.2, 0.5, 0.18], [-0.24, 0.42, 0.1], [0.05, 0.58, -0.22], [-0.1, 0.3, 0.3], [0.28, 0.3, -0.12], [-0.2, 0.52, -0.18]];
    const out = [];
    for (const p of parts) { const g = new THREE.OctahedronGeometry(0.075, 0).translate(p[0], p[1], p[2]); out.push(...g.getAttribute('position').array); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
    g.computeVertexNormals();
    return g;
  })();
  const berries = instances(berryGeom, new THREE.MeshBasicMaterial({ color: PAL.berry }), nodeSpots, (s) => ({ turn: hash(s[0], s[1]) * 6 }));
  const nodeReady = new Uint8Array(nodeSpots.length).fill(1);
  function setNode(n, ready) {
    if (!bushes || nodeReady[n] === (ready ? 1 : 0)) return;
    nodeReady[n] = ready ? 1 : 0;
    const s = nodeSpots[n];
    Pv.set(s[0] + 0.5, groundY(s[0] + 0.5, s[1] + 0.5), s[1] + 0.5);
    Q.setFromAxisAngle(UP, hash(s[0], s[1]) * 6);
    berries.setMatrixAt(n, M.compose(Pv, Q, S.setScalar(ready ? 1 : 0.0001)));
    berries.instanceMatrix.needsUpdate = true;
    bushes.setColorAt(n, col.setHex(ready ? PAL.moss6 : PAL.moss5));
    bushes.instanceColor.needsUpdate = true;
  }

  // A ring on the ground under what E would use.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
  ring.visible = false;
  scene.add(ring);
  function mark(x, z, r = 0.55) {
    ring.visible = x !== null;
    if (x !== null) { ring.position.set(x, groundY(x, z) + 0.06, z); ring.scale.setScalar(r / 0.55); }
  }

  // ------------------------------------------------------------ figures
  const box = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color)); m.position.set(x, y, z); return m; };
  const shadowGeom = new THREE.CircleGeometry(0.32, 12).rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0c1014, transparent: true, opacity: 0.28, depthWrite: false });
  function figure(self) {
    const g = new THREE.Group(), body = new THREE.Group();
    const cloak = self ? PAL.shell1 : PAL.moss4;
    body.add(box(0.4, 0.52, 0.24, cloak, 0, 0.8, 0));
    body.add(box(0.44, 0.16, 0.28, self ? PAL.stone2 : PAL.moss3, 0, 0.6, 0));
    const head = box(0.26, 0.26, 0.26, PAL.snow3, 0, 1.2, 0);
    head.add(box(0.3, 0.12, 0.3, cloak, 0, 0.12, -0.01));
    head.add(box(0.16, 0.05, 0.02, PAL.stone0, 0, 0, 0.135)); // the eyes, so the front is the front
    body.add(head);
    const limb = (w, h, color, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(box(w, h, w, color, 0, -h / 2, 0)); body.add(p); return p; };
    const legs = [limb(0.15, 0.52, PAL.stone2, -0.1, 0.54), limb(0.15, 0.52, PAL.stone2, 0.1, 0.54)];
    const arms = [limb(0.12, 0.46, cloak, -0.27, 1.04), limb(0.12, 0.46, cloak, 0.27, 1.04)];
    const shadow = new THREE.Mesh(shadowGeom, shadowMat);
    shadow.position.y = 0.04;
    g.add(body, shadow);
    scene.add(g);
    return { g, body, legs, arms, head, phase: 0, turn: 0, stride: 0 };
  }
  // x, z in tiles. face: the direction it looks, in radians. moved: tiles covered this frame.
  function pose(f, x, z, face, moved, acting, time, dt) {
    f.g.position.set(x, groundY(x, z), z);
    let d = face - f.turn;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.turn += d * Math.min(1, dt * 0.014);
    f.body.rotation.y = f.turn;
    const going = moved > 0.0005 ? 1 : 0;
    f.stride += (going - f.stride) * Math.min(1, dt * 0.012);
    f.phase += moved * 5.2;
    const sw = Math.sin(f.phase) * 0.75 * f.stride;
    f.legs[0].rotation.x = sw; f.legs[1].rotation.x = -sw;
    const pick = acting ? Math.sin(time * 0.009) : 0;
    f.arms[0].rotation.x = acting ? -1.15 + pick * 0.35 : -sw * 0.8;
    f.arms[1].rotation.x = acting ? -1.15 - pick * 0.35 : sw * 0.8;
    f.body.rotation.x = acting ? 0.32 : 0.1 * f.stride;
    f.body.position.y = Math.abs(Math.sin(f.phase)) * 0.05 * f.stride;
  }
  function drop(f) { scene.remove(f.g); }

  // ------------------------------------------------------------ things on the ground
  const gemGeom = new THREE.OctahedronGeometry(0.16, 0);
  const itemColor = (id) => ({ berries: PAL.berry, shard: 0xdff2ff }[id] ?? PAL.snow3);
  function thing(itemId, x, z) {
    const m = new THREE.Mesh(gemGeom, new THREE.MeshBasicMaterial({ color: itemColor(itemId) }));
    m.userData = { x, z, y: groundY(x, z) + 0.32, seed: hash(Math.round(x * 64), Math.round(z * 64)) * 6 };
    m.position.set(x, m.userData.y, z);
    scene.add(m);
    return m;
  }
  function removeThing(m) { scene.remove(m); m.material.dispose(); }

  // ------------------------------------------------------------ the camera
  // It turns about the player at a distance. Pulled all the way in it is the player's eyes.
  let camDist = 7;
  function aim(x, z, yaw, pitch, dist, dt) {
    const ty = groundY(x, z) + 1.25;
    const first = dist < 0.7;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    if (first) {
      camera.position.set(x, ty + 0.05, z);
      camera.lookAt(x - sy * cp, ty + 0.05 - sp, z - cy * cp);
      return true;
    }
    // come closer when the land is in the way
    let want = dist;
    for (let i = 1; i <= 10; i++) {
      const d = (dist * i) / 10;
      if (groundY(x + sy * cp * d, z + cy * cp * d) + 0.25 > ty + sp * d) { want = Math.max(0.8, (dist * (i - 1)) / 10); break; }
    }
    camDist += (want - camDist) * (want < camDist ? 1 : Math.min(1, dt * 0.008));
    camera.position.set(x + sy * cp * camDist, ty + sp * camDist, z + cy * cp * camDist);
    camera.lookAt(x, ty, z);
    return false;
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const v = new THREE.Vector3();
  // Where a point in the world is on the screen, or null when it is behind the camera.
  function toScreen(x, y, z) {
    v.set(x, y, z).project(camera);
    if (v.z > 1 || v.z < -1) return null;
    return [(v.x * 0.5 + 0.5) * canvas.clientWidth, (-v.y * 0.5 + 0.5) * canvas.clientHeight];
  }

  function render(time, things) {
    if (flames) {
      const s = 1 + 0.18 * Math.sin(time * 0.013) + 0.1 * Math.sin(time * 0.031);
      flames.material.color.setHex(PAL.ember).multiplyScalar(s);
      for (const l of fireLights) l.intensity = 6 * s;
    }
    for (const m of things) { m.rotation.y = time * 0.0016 + m.userData.seed; m.position.y = m.userData.y + Math.sin(time * 0.003 + m.userData.seed) * 0.06; }
    renderer.render(scene, camera);
  }

  return { groundY, setNode, mark, figure, pose, drop, thing, removeThing, aim, toScreen, render, tileH };
}
