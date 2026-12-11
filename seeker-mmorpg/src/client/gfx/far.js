import * as THREE from 'three';
import { U, COMMON, worldMaterial, paint } from './materials.js';
import { PAL } from './palette.js';
import { treeGeometries } from './trees.js';

// Far trees, one draw for any number of them of any kinds. Every kind's far shape (lod 2 of
// gfx/trees.js) is written into one small texture, and each tree is drawn as instances of a
// handful of corners that look their own up there (gl_VertexID): a spruce is one instance, a
// fir three, an old pine five. So a whole chunk, or a block of sixteen, is one buffer and one
// draw call, whatever grows in it. The trees stand still (no sway) and are lit, fogged and
// dithered as everything else is (materials.js, COMMON).
//
// The near land hands over to the far land across a band (rule 4 of plans/far-sight.md):
// inside it the near chunks are drawn, outside it the far blocks, and in it each pixel is one
// or the other by the dither, the two exactly complementary, so nothing pops at a line.
//
//   FAR_U.uCut      (near, band, far, band): metres from the camera, along the ground
//   cutNear(material)  the near land's own materials drop what lies past the near band
//   treeShapes()    -> { texture, per, counts }: the far shapes, and corners per instance
//   farTreeMaterial({ near })   near: drawn by the near land (cut past the near band); else
//                   by the far land (cut inside it, and past the far band)
//   treeMesh(packed, material)  a mesh of packTrees' arrays (gfx/grove.js)

export const FAR_U = {
  uCut: { value: new THREE.Vector4(1e9, 1, 1e9, 1) },
};

// The dither of the hand-over: the near side keeps d < near + band * bayer, the far side
// exactly the other pixels up to far + band * bayer, and the wood shell (gfx/shell.js) the
// rest past that.
const CUT = /* glsl */ `
uniform vec4 uCut;
float cutAt(vec3 w) { return length(w.xz - uCamPos.xz) - uCut.x - uCut.y * bayer4(gl_FragCoord.xy); }
bool farCut(vec3 w) { float d = length(w.xz - uCamPos.xz), b = bayer4(gl_FragCoord.xy); return d < uCut.x + uCut.y * b || d >= uCut.z + uCut.w * b; }
`;
export const CUT_GLSL = CUT;

// The near land's materials (the ground, the water: not ours to change) drop what lies past
// the near band, by a few lines put in front of their main().
export function cutNear(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCut = FAR_U.uCut;
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${CUT}\nvoid main() {\n  if (cutAt(vWorld) > 0.0) discard;`);
  };
  material.customProgramCacheKey = () => 'cutNear';
  return material;
}

let shapes = null;
export function treeShapes() {
  if (shapes) return shapes;
  const geos = treeGeometries().map((l) => (l[2].index ? l[2].toNonIndexed() : l[2]));
  const counts = geos.map((g) => g.getAttribute('position').count);
  // corners per instance: as few wasted as can be, the common kinds (spruce, fir) counted most
  const weight = counts.map((_, k) => (k <= 6 ? 1 : 0.1));
  let per = 0, best = Infinity;
  for (const p of [9, 12, 15, 18, 21, 24, 30]) {
    const cost = counts.reduce((s, c, k) => s + weight[k] * Math.ceil(c / p) * (p + 8), 0);
    if (cost < best) { best = cost; per = p; }
  }
  const W = Math.max(...counts.map((c) => Math.ceil(c / per) * per)), data = new Float32Array(W * geos.length * 2 * 4);
  geos.forEach((g, k) => {
    const p = g.getAttribute('position'), c = g.getAttribute('color');
    for (let i = 0; i < p.count; i++) {
      const a = ((k * 2) * W + i) * 4, b = ((k * 2 + 1) * W + i) * 4;
      data[a] = p.getX(i); data[a + 1] = p.getY(i); data[a + 2] = p.getZ(i); data[a + 3] = counts[k];
      data[b] = c ? c.getX(i) : 1; data[b + 1] = c ? c.getY(i) : 1; data[b + 2] = c ? c.getZ(i) : 1; data[b + 3] = 1;
    }
    data[((k * 2) * W) * 4 + 3] = counts[k];
  });
  const texture = new THREE.DataTexture(data, W, geos.length * 2, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  shapes = { texture, per, counts, counts16: Array.from({ length: 16 }, (_, k) => counts[k] || 0) };
  return shapes;
}

const TREE_VERT = /* glsl */ `
uniform sampler2D uShape;
uniform int uPer;
uniform float uCount[16];
attribute vec3 aAt;
attribute vec4 aSize;
attribute vec4 aTone;
attribute vec2 aKind;
varying vec3 vColor;
varying vec3 vWorld;
varying float vLocalY;
void main() {
  int kind = int(aKind.x + 0.5), vid = int(aKind.y + 0.5) * uPer + gl_VertexID;
  if (float(vid) >= uCount[kind]) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vColor = vec3(0.0); vWorld = vec3(0.0); vLocalY = 0.0; return; }
  vec4 p = texelFetch(uShape, ivec2(vid, kind * 2), 0);
  float ht = aSize.x * 0.01, wd = aSize.y * 0.0001;
  float turn = aSize.z * (6.2831853 / 65535.0), lt = aSize.w * (6.2831853 / 65535.0), lean = aTone.w * 0.4;
  vec3 q = vec3(p.x * ht * wd, p.y * ht, p.z * ht * wd);
  float c = cos(turn), s = sin(turn);
  q = vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z);
  // leaning its own way, about a level line
  vec3 ax = vec3(cos(lt), 0.0, sin(lt));
  float cl = cos(lean), sl = sin(lean);
  q = q * cl + cross(ax, q) * sl + ax * dot(ax, q) * (1.0 - cl);
  vec4 w = modelMatrix * vec4(aAt + q, 1.0);
  vWorld = w.xyz;
  vLocalY = p.y;
  vColor = texelFetch(uShape, ivec2(vid, kind * 2 + 1), 0).rgb * aTone.rgb * 2.0;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const TREE_FRAG = /* glsl */ `
${COMMON}
${CUT}
uniform float uFade;
varying vec3 vColor;
varying vec3 vWorld;
varying float vLocalY;
void main() {
#ifdef NEAR
  if (cutAt(vWorld) > 0.0) discard;
#else
  if (farCut(vWorld) || uFade <= bayer4(gl_FragCoord.yx + 1.0)) discard;
#endif
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  // rime on the boughs that face the sky, and on the top of the crown whichever way it faces,
  // so a far tree is a pale top over a dark foot (rule 2: a wood is pale dots on a dark floor)
  float r = smoothstep(0.35, 0.8, n.y) * smoothstep(0.25, 0.9, vLocalY);
  r = max(r, smoothstep(0.45, 0.95, vLocalY) * 0.7) * (0.55 + 0.45 * h21(floor(vWorld.xz * 2.0)));
  vec3 base = mix(vColor, vec3(0.62, 0.68, 0.72), r * 0.45);
  base *= mix(0.55, 1.0, smoothstep(0.0, 0.25, vLocalY));
  vec3 col = base * lightAt(vWorld, n, v);
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;

// The material of far trees. fade: a uniform of its own, 0 to 1 as a block comes in.
export function farTreeMaterial({ near = false, fade = null } = {}) {
  const s = treeShapes();
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...FAR_U, uShape: { value: s.texture }, uPer: { value: s.per }, uCount: { value: s.counts16 }, uFade: fade || { value: 1 } },
    defines: near ? { NEAR: '' } : {},
    vertexShader: TREE_VERT,
    fragmentShader: TREE_FRAG,
  });
}

// packed: { at, size, tone, kind, count } (gfx/grove.js, packTrees); sphere: [x, y, z, r] in
// metres, to cull it by (worked out from the trees when left out).
export function treeMesh(packed, material, sphere = null) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(treeShapes().per * 3), 3));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(packed.at, 3));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(packed.size, 4));
  g.setAttribute('aTone', new THREE.InstancedBufferAttribute(packed.tone, 4, true));
  g.setAttribute('aKind', new THREE.InstancedBufferAttribute(packed.kind, 2));
  g.instanceCount = packed.count;
  if (!sphere) {
    const a = packed.at, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[i + k]); hi[k] = Math.max(hi[k], a[i + k]); }
    hi[1] += 55;
    sphere = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 10];
  }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(sphere[0], sphere[1], sphere[2]), sphere[3]);
  return new THREE.Mesh(g, material);
}

// ---------------------------------------------------------------- the far land
// How far you see (the menu's video settings): near is the game as it was, the near land
// alone (for phones); far and farthest add the far blocks out to this many metres.
export const SIGHT = { near: 0, far: 1600, farthest: 2400 };
export const SIGHTS = ['near', 'far', 'farthest'];
const BLOCK = 128; // tiles a side of a far block (4 x 4 chunks)
// the near land hands over here (it reaches 432 m at least); aloft, sooner, as its detail is
// wasted there and its draw calls are many
const NEAR_CUT = 370, NEAR_CUT_ALOFT = 330, NEAR_BAND = 50;
const FAR_BAND = 160; // and the far blocks fade out over this, to the wood shell (gfx/shell.js)
const FADE_MS = 700; // a block comes in over this, in the dither
const TAKE_MS = 1; // page time a frame may spend taking blocks in
const LINES = 2048, LINE_M = 6.25; // the lines' texture: texels a side, metres a texel

// The rivers, roads and the shore, drawn into the colour of the far ground and the wood shell
// from one texture round the camera (lineTexture): FAR_U.uLines, and where it lies on the
// ground, (x, z, width, depth) in metres.
FAR_U.uLines = { value: null };
FAR_U.uLineBox = { value: new THREE.Vector4(0, 0, 1, 1) };
export const LINES_GLSL = /* glsl */ `
uniform sampler2D uLines;
uniform vec4 uLineBox;
vec3 withLines(vec3 base, vec3 w) {
  vec2 lu = (w.xz - uLineBox.xy) / uLineBox.zw;
  if (lu.x <= 0.0 || lu.y <= 0.0 || lu.x >= 1.0 || lu.y >= 1.0) return base;
  vec4 l = texture2D(uLines, lu);
  return mix(base, l.rgb, l.a);
}
`;

const GROUND_VERT = /* glsl */ `
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vColor = color.rgb;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const GROUND_FRAG = /* glsl */ `
${COMMON}
${CUT}
${LINES_GLSL}
uniform float uFade;
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  if (farCut(vWorld) || uFade <= bayer4(gl_FragCoord.yx + 1.0)) discard;
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  // bare stone where it is too steep to hold soil, as the near ground has it
  vec3 base = mix(vColor, vec3(0.4, 0.45, 0.537) * 0.8, smoothstep(0.62, 0.48, n.y));
  base = withLines(base, vWorld);
  vec3 col = base * lightAt(vWorld, n, v);
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;
const groundMaterial = (fade) => new THREE.ShaderMaterial({ uniforms: { ...U, ...FAR_U, uFade: fade }, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, vertexColors: true });

// The lines' texture: (centre x, z) in metres, the land's lines and its shore, drawn on a
// canvas. Rivers in the water's colour, roads pale, the shore a thin pale line where the land
// meets the sea.
export function lineTexture(land, ox, oy, M, cx, cz) {
  const size = LINES * LINE_M, x0 = cx - size / 2, z0 = cz - size / 2, k = 1 / LINE_M;
  const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(LINES, LINES) : Object.assign(document.createElement('canvas'), { width: LINES, height: LINES });
  const g = cv.getContext('2d');
  const at = (x, y) => [((x - ox) * M - x0) * k, ((y - oy) * M - z0) * k];
  g.lineCap = g.lineJoin = 'round';
  const stroke = (lines, colour, width, alpha) => {
    g.strokeStyle = colour; g.globalAlpha = alpha;
    for (const l of lines) {
      g.lineWidth = Math.max(1.2, width(l) * M * k);
      g.beginPath();
      l.pts.forEach(([x, y], i) => (i ? g.lineTo(...at(x, y)) : g.moveTo(...at(x, y))));
      g.stroke();
    }
  };
  // the shore: where a cell's corner heights cross the sea, a short stroke between the crossings
  const N = land.N, T = land.T, h = (i, j) => land.height[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))] / 16 - 512;
  const i0 = Math.max(0, Math.floor((x0 / M + ox) / T)), i1 = Math.min(N - 1, Math.ceil(((x0 + size) / M + ox) / T));
  const j0 = Math.max(0, Math.floor((z0 / M + oy) / T)), j1 = Math.min(N - 1, Math.ceil(((z0 + size) / M + oy) / T));
  g.strokeStyle = '#97acb0'; g.globalAlpha = 0.75; g.lineWidth = 1.2;
  g.beginPath();
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const c = [h(i, j), h(i + 1, j), h(i + 1, j + 1), h(i, j + 1)], p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cross = [];
    for (let e = 0; e < 4; e++) {
      const a = c[e], b = c[(e + 1) % 4];
      if ((a < 0) !== (b < 0)) { const t = a / (a - b), q = p[e], r = p[(e + 1) % 4]; cross.push(at((q[0] + (r[0] - q[0]) * t + 0.5) * T, (q[1] + (r[1] - q[1]) * t + 0.5) * T)); }
    }
    if (cross.length >= 2) { g.moveTo(...cross[0]); g.lineTo(...cross[1]); }
    if (cross.length === 4) { g.moveTo(...cross[2]); g.lineTo(...cross[3]); }
  }
  g.stroke();
  stroke(land.lines.roads, '#6b6258', () => 3, 0.7);
  stroke(land.lines.rivers, '#4f6a73', (l) => Math.max(2, l.w | 0), 0.9);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return { texture: t, box: [x0, z0, size, size] };
}

// The big things seen from far: each kind of legend.json with a "seen" (props, and the hull
// tile), a plain shape of its size, drawn past the near band out to how far it is seen, and
// never thinner than two pixels.
const BIG_SHAPE = {
  pylon: (c) => paint(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), c),
  tower: (c) => paint(new THREE.CylinderGeometry(0.42, 0.5, 1, 6).translate(0, 0.5, 0), c),
  rib: (c) => paint(new THREE.TorusGeometry(0.5, 0.08, 3, 8, Math.PI), c), // an arch, half as high as wide
  hull: (c) => paint(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), c),
};
const BIG_CUT = /* glsl */ `
uniform float uSeen;
`;
function bigMaterial(seen) {
  const m = worldMaterial();
  m.uniforms.uSeen = { value: seen };
  m.uniforms.uCut = FAR_U.uCut;
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${CUT}${BIG_CUT}\nvoid main() {\n  { float d = length(vWorld.xz - uCamPos.xz), b = bayer4(gl_FragCoord.xy); if (d < uCut.x + uCut.y * b || d > uSeen * (0.9 + 0.1 * b)) discard; }`);
  };
  m.customProgramCacheKey = () => 'farBig';
  return m;
}

// The far blocks round the camera, made by workers (gfx/far.worker.js) and only taken in here.
//   const far = createFar({ map, scene, M })    map: the land's map (map.land, map.legend)
//   far.setSight(name)  'near', 'far' or 'farthest' (SIGHT)
//   far.update(cam, look)  ask for the blocks in reach, nearest and ahead first; take in what
//                       has come, fade blocks in, drop those out of reach. cam in metres.
//   far.reach           metres seen now (0 on near)
//   far.covered()       metres round the camera that are wholly drawn (reach when all are)
//   far.shellHole()     [start, band]: where the wood shell (gfx/shell.js) takes over
//   far.lights()        the lit things the blocks carry, [{ x, y, z, reach, cold }], when they
//                       have changed since last asked (else null), for gfx/lights.js
//   far.stats           { blocks, waiting, made, takeMs: [...], workMs: [...] } for the bench
//   far.stands(cb)      the stands' cast over the land, for the wood shell: cb(rgba, n)
export function createFar({ map, scene, M, workers = 2 }) {
  const ox = map.ox || 0, oy = map.oy || 0, legend = map.legend || null;
  const s = treeShapes(), BS = BLOCK * M;
  const blocks = new Map(), outer = new Map(), arrived = [], keyOf = (bx, by) => by * 100000 + bx;
  const stats = { blocks: 0, waiting: 0, made: 0, takeMs: [], workMs: [] };
  let reach = 0, ready = 0, pool = null, last = { x: Infinity, z: Infinity, t: 0 };
  const heading = { x: 0, z: 0, px: NaN, pz: NaN };
  let missing = [], listed = false, onStands = null, lit = true, bigDirty = true, lines = null;

  // the big kinds, from the legend's "seen"
  const big = [];
  if (legend) {
    for (const [name, d] of Object.entries(legend.props || {})) if (d.seen) big.push({ name, seen: d.seen, w: d.w, h: d.h, colour: PAL[d.color] ?? PAL.stone2 });
    const hull = legend.tiles?.hull;
    if (hull?.seen) big.push({ name: 'hull', seen: hull.seen, w: 12, h: hull.h || 8, colour: PAL[hull.color] ?? PAL.stone1 });
  }
  const BIG_REACH = Math.max(0, ...big.map((b) => b.seen));
  for (const b of big) {
    b.mesh = null; b.material = bigMaterial(b.seen);
    b.geo = (BIG_SHAPE[b.name] || BIG_SHAPE.pylon)(b.colour);
  }

  function start() {
    if (pool || !map.land) return;
    const base = new URL('../../../content/', import.meta.url).href;
    pool = Array.from({ length: workers }, () => {
      const w = new Worker(new URL('./far.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => {
        if (e.data.ready) { ready++; last.t = 0; return; }
        if (e.data.stands) { onStands?.(e.data.stands, e.data.n); return; }
        if (e.data.block) { arrived.push(e.data.block); stats.workMs.push(e.data.block.ms); }
      };
      w.onerror = (e) => console.warn('far land worker:', e.message);
      w.postMessage({ init: { base, ox, oy, M, per: s.per, counts: s.counts, big: big.map((b) => b.name) } });
      return w;
    });
    if (onStands) pool[0].postMessage({ stands: 512 });
  }
  // the stands' cast for the wood shell, made by a worker: cb(rgba, n) when it comes
  function stands(cb) { onStands = cb; if (pool) pool[0].postMessage({ stands: 512 }); }

  function setSight(name) {
    reach = SIGHT[name] ?? 0;
    FAR_U.uCut.value.set(reach ? NEAR_CUT : 1e9, NEAR_BAND, reach ? reach - FAR_BAND : 1e9, FAR_BAND);
    if (reach) start();
    if (!reach) {
      for (const b of blocks.values()) drop(b);
      blocks.clear(); outer.clear();
      lit = bigDirty = true;
    }
    for (const b of big) if (b.mesh) b.mesh.visible = !!reach;
    last.t = 0;
  }

  // metres from (x, z) to the nearest and the farthest of a block
  function span(bx, by, x, z) {
    const x0 = bx * BS, z0 = by * BS, dx = Math.max(x0 - x, 0, x - x0 - BS), dz = Math.max(z0 - z, 0, z - z0 - BS);
    const fx = Math.max(Math.abs(x - x0), Math.abs(x - x0 - BS)), fz = Math.max(Math.abs(z - z0), Math.abs(z - z0 - BS));
    return [Math.hypot(dx, dz), Math.hypot(fx, fz)];
  }

  function take(b) {
    const t0 = performance.now(), k = keyOf(b.bx, b.by);
    lit = bigDirty = true;
    if (b.only) { outer.set(k, { bx: b.bx, by: b.by, big: b.big, lights: b.lights }); return; }
    const fade = { value: 0 };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.ground.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(b.ground.col, 4, true));
    const cx = (b.bx + 0.5) * BS, cz = (b.by + 0.5) * BS, cy = (b.lo + b.hi) / 2 + 25;
    const sphere = [cx, cy, cz, Math.hypot(BS * 0.71, (b.hi - b.lo) / 2 + 35)];
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), sphere[3]);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(g, groundMaterial(fade)));
    if (b.trees.count) group.add(treeMesh(b.trees, farTreeMaterial({ fade }), sphere));
    group.matrixAutoUpdate = false;
    scene.add(group);
    blocks.set(k, { bx: b.bx, by: b.by, group, fade, born: performance.now(), big: b.big, lights: b.lights });
    outer.delete(k);
    stats.made++;
    stats.takeMs.push(performance.now() - t0);
  }
  function drop(b) {
    scene.remove(b.group);
    b.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // the big things of every block held, one instanced mesh a kind, each never thinner than two
  // pixels at the standard picture (300 tall, 52 degrees: a pixel is 1/300 of a metre a metre)
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function placeBig(cam) {
    const lists = big.map(() => []);
    for (const b of [...blocks.values(), ...outer.values()]) for (let i = 0; i < b.big.length; i += 6) lists[b.big[i]]?.push(i, b.big);
    big.forEach((kind, n) => {
      const list = lists[n], count = list.length / 2;
      if (!kind.mesh || kind.mesh.instanceMatrix.count < count) {
        if (kind.mesh) { scene.remove(kind.mesh); kind.mesh.dispose(); }
        kind.mesh = new THREE.InstancedMesh(kind.geo, kind.material, Math.max(16, count * 2));
        kind.mesh.frustumCulled = false;
        scene.add(kind.mesh);
      }
      kind.mesh.count = count;
      for (let j = 0; j < count; j++) {
        const i = list[j * 2], a = list[j * 2 + 1], d = Math.hypot(a[i + 1] - cam.x, a[i + 3] - cam.z);
        const least = d * 0.0065; // two pixels
        const w = Math.max(kind.w, least) * a[i + 5], h = Math.max(kind.h, least) * a[i + 5];
        P.set(a[i + 1], a[i + 2] - 0.3, a[i + 3]);
        Q.setFromAxisAngle(UP, a[i + 4]);
        S.set(w, kind.name === 'rib' ? h * 2 : h, w);
        kind.mesh.setMatrixAt(j, M4.compose(P, Q, S));
      }
      kind.mesh.instanceMatrix.needsUpdate = true;
      kind.mesh.visible = !!reach;
    });
  }

  function update(cam, look = null) {
    if (!reach) return;
    const now = performance.now();
    // how high over the land (its height field, coarsely): the near land hands over sooner
    if (map.land) {
      const L = map.land, i = Math.floor((cam.x / M + ox) / L.T), j = Math.floor((cam.z / M + oy) / L.T);
      const ground = Math.max(0, L.height[Math.max(0, Math.min(L.N - 1, j)) * L.N + Math.max(0, Math.min(L.N - 1, i))] / 16 - 512);
      const k = Math.max(0, Math.min(1, (cam.y - ground - 30) / 60));
      FAR_U.uCut.value.x = NEAR_CUT + (NEAR_CUT_ALOFT - NEAR_CUT) * k * k * (3 - 2 * k);
    }
    const nearCut = FAR_U.uCut.value.x;
    if (!Number.isNaN(heading.px)) {
      const mx = cam.x - heading.px, mz = cam.z - heading.pz;
      if (Math.hypot(mx, mz) < 50) { heading.x += (mx - heading.x) * 0.1; heading.z += (mz - heading.z) * 0.1; }
    }
    heading.px = cam.x; heading.pz = cam.z;
    // take in what has come, as time allows, if it is still wanted
    while (arrived.length && performance.now() - now < TAKE_MS) {
      const b = arrived.shift(), k = keyOf(b.bx, b.by), dn = span(b.bx, b.by, cam.x, cam.z)[0];
      if (blocks.has(k) || (b.only ? outer.has(k) || dn > BIG_REACH + BS : dn > reach + BS)) continue;
      take(b);
    }
    for (const b of blocks.values()) if (b.fade.value < 1) b.fade.value = Math.min(1, (now - b.born) / FADE_MS);
    // the lines round the camera, drawn again when it has gone a good way from their middle
    if (map.land && (!lines || Math.hypot(cam.x - lines.cx, cam.z - lines.cz) > 1500)) {
      lines?.texture.dispose();
      lines = { ...lineTexture(map.land, ox, oy, M, cam.x, cam.z), cx: cam.x, cz: cam.z };
      FAR_U.uLines.value = lines.texture;
      FAR_U.uLineBox.value.set(...lines.box);
    }
    // what to ask for: again when the camera has moved a little, or now and then
    if (ready < (pool?.length || 1) || (Math.hypot(cam.x - last.x, cam.z - last.z) < 24 && now - last.t < 1000)) {
      if (bigDirty) { bigDirty = false; placeBig(cam); }
      return;
    }
    last.x = cam.x; last.z = cam.z; last.t = now;
    // a block once made is kept a good way past reach (two blocks), so turning back finds it
    for (const [k, b] of blocks) if (span(b.bx, b.by, cam.x, cam.z)[0] > reach + 2 * BS) { drop(b); blocks.delete(k); lit = true; }
    for (const [k, b] of outer) if (span(b.bx, b.by, cam.x, cam.z)[0] > BIG_REACH + BS) { outer.delete(k); lit = true; }
    placeBig(cam);
    let hx = heading.x, hz = heading.z, hl = Math.hypot(hx, hz), ahead = Math.min(1, hl / 0.3);
    if (hl < 0.05 && look) { hx = look.x; hz = look.z; hl = Math.hypot(hx, hz); ahead = 0.6; }
    if (hl > 1e-6) { hx /= hl; hz /= hl; } else ahead = 0;
    const r = Math.ceil(Math.max(reach, BIG_REACH) / BS) + 1, cbx = Math.floor(cam.x / BS), cby = Math.floor(cam.z / BS);
    missing = [];
    const far = [];
    for (let by = cby - r; by <= cby + r; by++) for (let bx = cbx - r; bx <= cbx + r; bx++) {
      const [dn, df] = span(bx, by, cam.x, cam.z), k = keyOf(bx, by);
      if (df < nearCut || blocks.has(k)) continue;
      if (dn > reach) { if (dn <= BIG_REACH && !outer.has(k)) far.push([dn, bx, by, dn, 1]); continue; }
      const ox2 = (bx + 0.5) * BS - cam.x, oz2 = (by + 0.5) * BS - cam.z, d = Math.hypot(ox2, oz2) || 1;
      const along = Math.max(0, (ox2 * hx + oz2 * hz) / d);
      missing.push([dn * (1 - 0.5 * ahead * along), bx, by, dn, 0]);
    }
    missing.sort((a, b) => a[0] - b[0]);
    far.sort((a, b) => a[0] - b[0]);
    listed = true;
    // the list shared out between the workers, every other block to each; the big things
    // past the trees' reach after all the trees
    const all = [...missing, ...far];
    pool.forEach((w, i) => w.postMessage({ want: all.filter((_, j) => j % pool.length === i).map((m) => [m[1], m[2], m[4]]) }));
    stats.blocks = blocks.size; stats.waiting = missing.length;
  }

  // metres round the camera wholly drawn: to the nearest block still missing
  function covered() {
    if (!reach || !listed) return 0;
    let c = reach;
    for (const m of missing) if (!blocks.has(keyOf(m[1], m[2]))) c = Math.min(c, m[3]);
    return c;
  }

  // where the wood shell's hole ends (gfx/shell.js, hole): against the far blocks' outer
  // band when they are all made; against the near land's band before any are; between, at
  // the nearest still missing (the blocks past it are drawn over the shell)
  function shellHole() {
    const cut = FAR_U.uCut.value, c = covered();
    if (!reach) return [0, 1];
    if (c >= reach) return [cut.z, cut.w];
    if (c <= cut.x + cut.y) return [cut.x, cut.y];
    return [Math.min(c, cut.z), cut.w];
  }

  function lights() {
    if (!lit) return null;
    lit = false;
    const out = [];
    for (const b of [...blocks.values(), ...outer.values()]) for (let i = 0; i < b.lights.length; i += 5) out.push({ x: b.lights[i], y: b.lights[i + 1], z: b.lights[i + 2], reach: b.lights[i + 3], cold: b.lights[i + 4] > 0.5 });
    return out;
  }

  return { setSight, update, covered, shellHole, lights, stands, stats, blocks, get reach() { return reach; } };
}
