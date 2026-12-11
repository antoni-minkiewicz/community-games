import * as THREE from 'three';
import { U, COMMON } from './materials.js';
import { PAL } from './palette.js';
import { GROUND_CHAR } from '../../sim/land/chunk.js';
import { FAR_U, LINES_GLSL } from './far.js';

// The wood shell: the land to 6 km round the camera, from the land's own height field (one
// value per cell, 24 m) and its ground kinds, so the land is never empty, even before a
// single chunk is made (plans/far-sight.md, "Woods to 6 km"). One mesh, drawn in the far pass
// (pixel.js) with the sky and the horizon. No trees: a wood is the ground raised to crown
// height (so a clearing is a step down) and speckled by the shader with dots the size of
// crowns, pale tops on a dark floor, in the colours of the stands (gfx/stands.js, standAt).
// The rivers, roads and the shore are drawn into its colour from the land's lines (lines).
//
// The grid is fine near the middle and coarser out (24, 48, 96 m), and moves with the camera
// in whole steps of the coarsest, so every corner stays where it is on the land and nothing
// swims; its heights are read in the vertex shader from a texture of the height field.
//
// Round the camera, where the near land and the far blocks are drawn (gfx/terrain.js,
// gfx/far.js), it is not drawn: the hole's edge is dithered exactly against theirs.
//
//   const shell = createShell({ land, legend, ox, oy, M })   a THREE.Mesh for the far pass
//   shell.follow(cam)          move with the camera (metres)
//   shell.hole(start, band)    not drawn nearer than start + band * dither (metres)
//   shell.setStands(rgba, n)   the stands' colours: n x n over the whole land
// The lines are gfx/far.js's (lineTexture), round the camera.

export const SHELL_REACH = 6000; // metres
const BAND = 240; // it fades out over this past its reach, over the horizon (gfx/horizon.js)
const CROWN = 22; // metres a close wood stands over its floor

// how much of each ground kind is wood: the close fog pine wood, the open pines, the dead
// pines at a burn's edge, the low pines at the tree line
const WOOD = { 'fog pines': 1, 'open pines': 0.45, 'burn edge': 0.3, 'tree line': 0.25 };

const VERT = /* glsl */ `
uniform sampler2D uHeight, uKind;
uniform vec2 uOrigin;
uniform float uCell, uM, uN;
uniform float uWood[32];
varying vec3 vWorld;
varying float vWood;
float cellH(vec2 c) { return texelFetch(uHeight, ivec2(clamp(c, vec2(0.0), vec2(uN - 1.0))), 0).r; }
float cellW(vec2 c) { return uWood[int(texelFetch(uKind, ivec2(clamp(c, vec2(0.0), vec2(uN - 1.0))), 0).r * 255.0 + 0.5)]; }
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec2 u = (w.xz / uM + uOrigin) / uCell - 0.5, i = floor(u), f = u - i;
  float h = mix(mix(cellH(i), cellH(i + vec2(1, 0)), f.x), mix(cellH(i + vec2(0, 1)), cellH(i + vec2(1, 1)), f.x), f.y);
  float wd = mix(mix(cellW(i), cellW(i + vec2(1, 0)), f.x), mix(cellW(i + vec2(0, 1)), cellW(i + vec2(1, 1)), f.x), f.y);
  // the sea at 0; a wood's crowns over its floor
  wd *= smoothstep(0.0, 2.0, h);
  w.y = max(h, 0.0) + ${CROWN.toFixed(1)} * wd;
  vWorld = w.xyz;
  vWood = wd;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FRAG = /* glsl */ `
${COMMON}
${LINES_GLSL}
uniform sampler2D uKind, uStand;
uniform vec2 uOrigin, uHole;
uniform float uCell, uM, uN, uStandN, uReach;
uniform vec3 uColour[32];
varying vec3 vWorld;
varying float vWood;
void main() {
  float d = length(vWorld.xz - uCamPos.xz), b = bayer4(gl_FragCoord.xy);
  if (d < uHole.x + uHole.y * b || d > uReach + ${BAND.toFixed(1)} * b) discard;
  vec2 tile = vWorld.xz / uM + uOrigin;
  vec2 c = clamp(floor(tile / uCell), vec2(0.0), vec2(uN - 1.0));
  vec3 ground = uColour[int(texelFetch(uKind, ivec2(c), 0).r * 255.0 + 0.5)];
  // the stand's cast, and the wood: a dark floor and pale crowns, a crown every few metres
  vec3 tint = texture2D(uStand, tile / (uCell * uN)).rgb * 1.5;
  vec3 floorC = mix(ground, vec3(0.165, 0.184, 0.196), 0.5 * smoothstep(0.1, 0.5, vWood));
  vec2 q = vWorld.xz / 4.6, id = floor(q), off = vec2(h21(id + 7.1), h21(id + 3.3)) - 0.5;
  float has = step(h21(id), vWood * 0.95);
  float dotIn = has * step(length(fract(q) - 0.5 + off * 0.3), 0.36);
  vec3 crown = mix(vec3(0.24, 0.29, 0.3) * tint, vec3(0.62, 0.68, 0.72), 0.4 * (0.6 + 0.4 * h21(id + 1.7)));
  // finer than a pixel or two, the dots go to their mean, so the far wood does not fizz
  float px = fwidth(q.x) + fwidth(q.y);
  float mean = vWood * 0.95 * 0.4;
  vec3 base = mix(mix(floorC, crown, dotIn), mix(floorC, crown, mean), smoothstep(0.4, 1.0, px));
  // the rivers, the roads and the shore (gfx/far.js, lineTexture)
  base = withLines(base, vWorld);
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  vec3 col = base * lightAt(vWorld, n, v);
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;

// The grid's lines along one axis, metres from its middle: 24 m apart to 2 016 m, then 48 m,
// then 96 m, out past the reach and its band.
function lines() {
  const out = [0];
  for (let x = 0; x < SHELL_REACH + BAND + 96;) { x += x < 2016 ? 24 : x < 4032 ? 48 : 96; out.push(x); }
  return [...out.slice(1).reverse().map((x) => -x), ...out];
}

export function createShell({ land, legend, ox = 0, oy = 0, M = 1.5 }) {
  const N = land.N;
  const heights = new Float32Array(N * N);
  for (let i = 0; i < heights.length; i++) heights[i] = land.height[i] / 16 - 512;
  const tex = (data, format, type) => { const t = new THREE.DataTexture(data, N, N, format, type); t.needsUpdate = true; return t; };
  // each ground kind's colour, as the near land colours its tiles, and how much of it is wood
  const colour = Array.from({ length: 32 }, () => new THREE.Color(0x808080)), wood = new Array(32).fill(0);
  land.fields.ground.forEach((g, i) => {
    const d = legend.chars[GROUND_CHAR[g] || '.'];
    colour[i].setHex(PAL[legend.tiles[d?.tile]?.color] ?? 0x808080);
    if (g === 'deep sea' || g === 'sea' || g === 'lake') colour[i].setHex(0x3e545b);
    wood[i] = WOOD[g] || 0;
  });
  const xs = lines(), n = xs.length, pos = new Float32Array(n * n * 3), index = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.set([xs[i], 0, xs[j]], (j * n + i) * 3);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    index.push(a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  const blank = new THREE.DataTexture(new Uint8Array([170, 170, 170, 255]), 1, 1);
  blank.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uHeight: { value: tex(heights, THREE.RedFormat, THREE.FloatType) },
      uKind: { value: tex(land.ground, THREE.RedFormat, THREE.UnsignedByteType) },
      uStand: { value: blank }, uStandN: { value: 1 },
      uLines: FAR_U.uLines, uLineBox: FAR_U.uLineBox,
      uOrigin: { value: new THREE.Vector2(ox, oy) }, uCell: { value: land.T }, uM: { value: M }, uN: { value: N },
      uWood: { value: wood }, uColour: { value: colour },
      uHole: { value: new THREE.Vector2(0, 1) }, uReach: { value: SHELL_REACH },
    },
    vertexShader: VERT, fragmentShader: FRAG,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.follow = (cam) => { mesh.position.set(Math.round(cam.x / 96) * 96, 0, Math.round(cam.z / 96) * 96); };
  mesh.hole = (start, band) => { mat.uniforms.uHole.value.set(start, band); };
  mesh.setStands = (rgba, size) => {
    const t = new THREE.DataTexture(rgba, size, size);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    mat.uniforms.uStand.value = t;
  };
  return mesh;
}
