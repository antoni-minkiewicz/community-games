import * as THREE from 'three';
import { U, COMMON } from './materials.js';
import { PAL } from './palette.js';

// The horizon: the whole land, coarse, past the fog. One mesh from the small height file
// (one corner every 64 tiles), sunk where the playable map and the near land around it are
// drawn, and a sea at 0 m out past the land's edges. It is drawn in its own pass before the
// rest (pixel.js), with its own depth range, so 25 km of land costs the near world no depth
// precision.
//
// Giants: land higher than GIANT_H shows through the fog as pale flat shapes, a little paler
// for each kilometre, that never vanish (land.md, "Feeling small"). Whether the fog should
// take the mountains as it takes everything else is undecided: it is the menu's "Mountains
// in the fog" setting (video), and GIANTS is its default.
export const GIANTS = true;
export const GIANT_H = 350; // meters above the sea
// the shapes are the sky behind them taken this far towards a pale haze: near, and far away
const GIANT_NEAR = 0.22, GIANT_FAR = 0.42, GIANT_TONE = PAL.sky;
const SKY_MID = 0x353d4f; // the sky's uMid (materials.js, skyMesh)
const SINK = -300; // where the land under the near world goes
const M = 1.5;

const VERT = /* glsl */ `
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vColor = color;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FRAG = /* glsl */ `
${COMMON}
uniform float uGiants, uGiantH;
uniform float uGiantNear, uGiantFar;
uniform vec3 uGiantTone, uSkyMid;
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  // in the fog, the land takes the sky's own colour along the same line (as skyMesh draws it
  // near the horizon), so that where the fog has it all, it is not there
  vec3 d = -v;
  vec3 sky = mix(uFogColor, uSkyMid, smoothstep(0.04, 0.38, d.y));
  float sd = max(dot(d, uSunDir), 0.0);
  sky += uSunColor * (pow(sd, 10.0) * 0.28 + pow(sd, 80.0) * 0.35);
  vec3 col = mix(vColor * lightAt(vWorld, n, v), sky, fogAmount(vWorld));
  if (uGiants > 0.5) {
    // over the line, the land is a pale shape, dithered in across a band of 80 m
    float over = clamp((vWorld.y - uGiantH) / 80.0 + 0.5, 0.0, 1.0);
    float km = length(vWorld.xz - uCamPos.xz) / 1000.0;
    vec3 pale = mix(sky, uGiantTone, mix(uGiantNear, uGiantFar, 1.0 - exp(-km * 0.09)));
    pale *= 0.95 + 0.07 * smoothstep(0.1, 0.5, dot(n, uSunDir)); // only a hint of its facets
    if (over > bayer4(gl_FragCoord.xy)) col = pale;
  }
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;

function landColor(h, slope) {
  if (h < 0) return PAL.tundra2;
  if (h > 900 + slope * 300) return PAL.snow2;
  if (slope > 0.5 || h > 500) return PAL.stone3;
  return h < 30 ? PAL.tundra3 : PAL.tundra1;
}

// heights: Float32Array of size * size, meters, sea level 0, row by row from the north-west,
// one per cellTiles land tiles (the value of the cell's middle). originX, originY: the land
// tile where the playable map's (0, 0) is. hole: [x0, z0, x1, z1] in map tiles, the near land
// that the scene draws itself (the map and its padding); the horizon sinks under it.
// Returns a THREE.Group for the far pass, with setGiants(on).
export function createHorizon({ heights, size, cellTiles = 64, originX = 0, originY = 0, giants = GIANTS, hole = null }) {
  const group = new THREE.Group();
  const toX = (tile) => (tile - originX) * M, toZ = (tile) => (tile - originY) * M;
  const inHole = (tx, ty) => hole && tx - originX > hole[0] && ty - originY > hole[1] && tx - originX < hole[2] && ty - originY < hole[3];
  const pos = new Float32Array(size * size * 3), col = new Float32Array(size * size * 3), c = new THREE.Color();
  const at = (i, j) => heights[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * size + i, tx = i * cellTiles + cellTiles / 2, ty = j * cellTiles + cellTiles / 2;
    const h = heights[k], slope = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (4 * cellTiles * M);
    pos[k * 3] = toX(tx); pos[k * 3 + 1] = inHole(tx, ty) ? SINK : h; pos[k * 3 + 2] = toZ(ty);
    c.setHex(landColor(h, slope)).toArray(col, k * 3);
  }
  const index = [];
  for (let j = 0; j < size - 1; j++) for (let i = 0; i < size - 1; i++) {
    const a = j * size + i, b = a + 1, d = a + size, e = d + 1;
    index.push(a, d, e, a, e, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uGiants: { value: giants ? 1 : 0 }, uGiantH: { value: GIANT_H }, uGiantNear: { value: GIANT_NEAR }, uGiantFar: { value: GIANT_FAR }, uGiantTone: { value: new THREE.Color(GIANT_TONE) }, uSkyMid: { value: new THREE.Color(SKY_MID) } },
    vertexShader: VERT, fragmentShader: FRAG, vertexColors: true,
  });
  const land = new THREE.Mesh(g, mat);
  land.frustumCulled = false;
  group.add(land);

  // The sea, at 0 m, from 8 km past the land's edges to the hole's edges (four pieces round it).
  const far = 8000, L = toX(0) - far, R = toX(size * cellTiles) + far, T = toZ(0) - far, B = toZ(size * cellTiles) + far;
  const hx0 = hole ? hole[0] * M : 0, hz0 = hole ? hole[1] * M : 0, hx1 = hole ? hole[2] * M : 0, hz1 = hole ? hole[3] * M : 0;
  const rects = hole ? [[L, T, R, hz0], [L, hz1, R, B], [L, hz0, hx0, hz1], [hx1, hz0, R, hz1]] : [[L, T, R, B]];
  const sp = [], sc = [], sea = new THREE.Color(0x3e545b);
  for (const [x0, z0, x1, z1] of rects) {
    sp.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
    for (let i = 0; i < 6; i++) sc.push(sea.r, sea.g, sea.b);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const seaMesh = new THREE.Mesh(sg, mat);
  seaMesh.frustumCulled = false;
  group.add(seaMesh);

  group.setGiants = (on) => { mat.uniforms.uGiants.value = on ? 1 : 0; };
  return group;
}

// Reads a 16-bit grey PNG height file (the format of content/land/world/small/height.png:
// meters = value / 16 - 512) into { heights, size }. Our own decoder, with the browser's
// inflate, so nothing can change a value on the way.
export async function loadHeights(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('could not load ' + url);
  const b = new Uint8Array(await r.arrayBuffer()), dv = new DataView(b.buffer);
  let o = 8, w = 0, h = 0;
  const idat = [];
  while (o < b.length) {
    const len = dv.getUint32(o), type = String.fromCharCode(...b.subarray(o + 4, o + 8));
    if (type === 'IHDR') { w = dv.getUint32(o + 8); h = dv.getUint32(o + 12); if (b[o + 16] !== 16 || b[o + 17] !== 0 || b[o + 20]) throw new Error('not a plain 16-bit grey PNG'); }
    if (type === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const row = w * 2, out = new Uint8Array(row * h), heights = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], src = y * (row + 1) + 1, dst = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= 2 ? out[dst + x - 2] : 0, up = y ? out[dst - row + x] : 0, ul = y && x >= 2 ? out[dst - row + x - 2] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - ul, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - ul); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : ul; }
      out[dst + x] = v & 255;
    }
    for (let x = 0; x < w; x++) heights[y * w + x] = ((out[dst + x * 2] << 8) | out[dst + x * 2 + 1]) / 16 - 512;
  }
  return { heights, size: w };
}
