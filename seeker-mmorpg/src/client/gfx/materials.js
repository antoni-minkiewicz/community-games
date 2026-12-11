import * as THREE from 'three';
import { FOG_U, FOG_GLSL } from './fog.js';

// One lighting model for the whole world, shared by every material through the same
// uniform objects: a sky and ground hemisphere, a low sun, a few point lights (fires),
// pale rims, a drifting height fog that swallows the distance, and a final posterize with
// ordered dithering, the way the Seeker does its gradients and atmosphere. Adapted from
// Soundings (community-games/soundings/src/render/materials.js, MIT OR Apache-2.0); the
// colors are Low Pass's fog belt at dusk, between its twilight and its low day, without
// the warm glow (the Seeker's gold stays the only warm-yellow thing in view).

export const MAX_LIGHTS = 4;
export const EXPOSURE = 1.22, EXPOSURE_AIR = 1.4;

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.45, 0.22, -0.62).normalize() },
  uSunColor: { value: new THREE.Color(0x5e5a62) },
  uSkyColor: { value: new THREE.Color(0x6a7486) },
  uGroundColor: { value: new THREE.Color(0x30353f) },
  uRimColor: { value: new THREE.Color(0x343e4e) },
  ...FOG_U, // the fog (gfx/fog.js)
  uCamPos: { value: new THREE.Vector3() },
  uPointPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uPointColor: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Color(0, 0, 0)) },
  uLevels: { value: 40 },
  // the whole picture a little lifted: the dusk is kept, but one can see by it (scene.js
  // lifts it a little more in the air, where the land is far below and the fog between)
  uExposure: { value: EXPOSURE },
  // see-through: xyz what the camera follows (the player's chest, metres), w 1 to cut away
  // what stands between the camera and it, 0 not (scene.js aim() sets it)
  uSee: { value: new THREE.Vector4(0, 0, 0, 0) },
  uViewH: { value: 300 }, // the picture's height in art pixels (pixel.js keeps it)
};

export const COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir, uSunColor, uSkyColor, uGroundColor, uRimColor, uCamPos;
uniform float uLevels, uExposure;
uniform vec4 uPointPos[${MAX_LIGHTS}];
uniform vec3 uPointColor[${MAX_LIGHTS}];
uniform vec4 uSee;

float bayer4(vec2 p) {
  ivec2 q = ivec2(mod(p, 4.0));
  int i = q.x + q.y * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[i]) + 0.5) / 16.0;
}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}

vec3 lightAt(vec3 pos, vec3 n, vec3 v) {
  vec3 c = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5);
  // the sun in two steps, as pixel art draws light
  float nd = max(dot(n, uSunDir), 0.0);
  c += uSunColor * (smoothstep(0.02, 0.12, nd) * 0.55 + smoothstep(0.45, 0.6, nd) * 0.45);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    vec4 L = uPointPos[i];
    if (L.w <= 0.0) continue;
    vec3 d = L.xyz - pos;
    float dist = length(d);
    float att = clamp(1.0 - dist / L.w, 0.0, 1.0);
    att *= att;
    c += uPointColor[i] * att * (max(dot(n, d / max(dist, 1e-3)), 0.0) * 0.7 + 0.3);
  }
  c += uRimColor * pow(1.0 - max(dot(n, v), 0.0), 3.0);
  return c;
}

// See-through: anything built or grown between the camera and the player is cut away in a
// cone that widens toward the player (with a dithered edge), so from behind you see all the
// player can see, walls and trunks included. Only what is nearer the camera than the player.
void seeThrough(vec3 p) {
  if (uSee.w <= 0.0) return;
  vec3 ray = uSee.xyz - uCamPos;
  float len = length(ray);
  if (len < 0.5) return;
  vec3 dir = ray / len;
  float s = dot(p - uCamPos, dir);
  if (s <= 0.0 || s > len - 0.45) return;
  // the player's own spot (their shadow, what lies at their feet) is left alone
  if (length(p.xz - uSee.xz) < 0.55 && p.y < uSee.y + 0.8) return;
  float off = length(p - uCamPos - dir * s);
  float r = mix(0.5, 1.7, s / len);
  float fade = 1.0 - smoothstep(len - 1.0, len - 0.45, s); // softer just in front of the player
  if ((r - off) / 0.45 * fade > bayer4(gl_FragCoord.xy)) discard;
}

// the fog, a layer with a top (gfx/fog.js): fogAmount, fogColor, applyFog
${FOG_GLSL}
vec3 finalize(vec3 col) {
  col = clamp(col * uExposure, 0.0, 4.0);
  float d = bayer4(gl_FragCoord.xy) - 0.5;
  return floor(col * uLevels + 0.5 + d * 0.9) / uLevels;
}
`;

const WORLD_VERT = /* glsl */ `
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vTint;
varying float vLocalY;
#ifdef SWAY
uniform float uTime;
#endif
#ifdef LEAST
uniform float uViewH;
#endif
void main() {
  vec4 p = vec4(position, 1.0);
  vLocalY = position.y;
#ifdef USE_INSTANCING
#ifdef LEAST
  // a far tree is never thinner than a pixel and a half: widened round its own stem (the
  // tree is about half a unit across, before the instance scales it)
  mat4 im = modelMatrix * instanceMatrix;
  float px = 2.0 * distance(im[3].xyz, cameraPosition) / (projectionMatrix[1][1] * uViewH);
  p.xz *= max(1.0, 1.5 * px / (length(im[0].xyz) * 0.5));
#endif
  p = instanceMatrix * p;
#endif
  vec4 w = modelMatrix * p;
#ifdef SWAY
  // the crowns move a little in the wind, on the 12 fps grid
  float tq = floor(uTime * 12.0) / 12.0;
  float k = position.y * position.y;
  w.x += k * sin(tq * 0.9 + w.z * 0.05) * 0.35;
  w.z += k * cos(tq * 0.7 + w.x * 0.05) * 0.25;
#endif
  vWorld = w.xyz;
  vColor = color;
  vTint = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const WORLD_FRAG = /* glsl */ `
${COMMON}
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vTint;
varying float vLocalY;
uniform float uOpacity, uRime;
uniform vec3 uTint;
void main() {
#ifndef NO_SEE
  seeThrough(vWorld);
#endif
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  vec3 base = vColor * vTint * uTint;
  vec3 ln = n; // the normal the light sees
  if (uRime > 0.0) {
    // far off a tree takes more of its stand's cast (the instance's colour) and less of its
    // own, and the cast is drawn wider, so one stand is told from the next from the air
    float far = smoothstep(60.0, 320.0, length(uCamPos - vWorld));
    vec3 stand = max(mix(vec3(dot(vTint, vec3(0.3333))), vTint, 1.0 + 1.2 * far), 0.0);
    vec3 own = mix(vColor, vec3(dot(vColor, vec3(0.3333))), far * 0.6);
    base = own * stand * uTint;
    // rime on the boughs that face the sky, more of it higher up, and on the top of the
    // crown whichever way it faces, so the far tree's steep faces get it too; the foot in shade
    float up = smoothstep(0.35, 0.8, n.y) * smoothstep(0.25, 0.9, vLocalY);
    float top = smoothstep(0.4, 0.95, vLocalY) * (0.6 + 0.4 * far);
    float r = max(up, top) * (0.55 + 0.45 * h21(floor(vWorld.xz * 2.0)));
    float rime = min(0.85, r * uRime * (1.3 + 0.7 * far));
    base = mix(base, vec3(0.62, 0.68, 0.72) * mix(vec3(1.0), stand, far), rime);
    // the rime lies on top of the boughs and takes the sky's light, whichever way they face
    ln = normalize(mix(n, vec3(0.0, 1.0, 0.0), rime));
    base *= mix(0.55, 1.0, smoothstep(0.0, 0.25, vLocalY));
  }
  vec3 col = base * lightAt(vWorld, ln, v);
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), uOpacity);
}
`;

// Vertex-colored (every geometry carries a color attribute: see paint), flat-faceted,
// lit and fogged. Options: transparent, opacity, tint, rime, sway, least, depthWrite, side.
// least: instances are widened far off so none is thinner than a pixel and a half (on by
// default for what wears rime: the trees).
export function worldMaterial(opts = {}) {
  const defines = {};
  if (opts.sway) defines.SWAY = '';
  if (opts.least ?? opts.rime > 0) defines.LEAST = '';
  if (opts.see === false) defines.NO_SEE = '';
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uOpacity: { value: opts.opacity ?? 1 }, uTint: { value: new THREE.Color(opts.tint ?? 0xffffff) }, uRime: { value: opts.rime ?? 0 } },
    // see: false for what is never cut away between the camera and the player (creatures, shadows)
    defines,
    vertexShader: WORLD_VERT,
    fragmentShader: WORLD_FRAG,
    vertexColors: true,
    transparent: !!opts.transparent,
    depthWrite: opts.depthWrite ?? !opts.transparent,
    side: opts.side ?? THREE.FrontSide,
  });
}

// The Seeker's own material (gfx/seeker.js, from Low Pass): the same light, fog and
// dither, plus what the rig carries: an emissive value per vertex (the visor's glint, the
// suit's cores), smoothed normals on the cloth, and the cloak's flutter on the 12 fps grid.
const FIGURE_VERT = /* glsl */ `
attribute float emissive;
attribute vec3 onormal;
attribute float cloth;
attribute float sway;
uniform float uTime, uFlutter;
varying vec3 vColor;
varying vec3 vWorld;
varying float vEmis;
varying vec3 vN;
varying float vSm;
void main() {
  vec4 p = vec4(position, 1.0);
  float tq = floor(uTime * 12.0) / 12.0;
  float cw = sway * sway;
  p.x += cw * (sin(tq * 4.7 + position.y * 7.0 + position.z * 5.0) * 0.014 + sin(tq * 1.9 + position.y * 3.0) * 0.008) * (0.6 + uFlutter);
  p.z += cw * (cos(tq * 4.1 + position.y * 6.0 + position.x * 5.0) * 0.012 - uFlutter * 0.07);
  vec4 w = modelMatrix * p;
  vWorld = w.xyz;
  vColor = color;
  vEmis = emissive;
  vN = mat3(modelMatrix) * onormal;
  vSm = cloth;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FIGURE_FRAG = /* glsl */ `
${COMMON}
varying vec3 vColor;
varying vec3 vWorld;
varying float vEmis;
varying vec3 vN;
varying float vSm;
uniform float uLift, uFlash;
void main() {
  vec3 v = normalize(uCamPos - vWorld);
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  if (vSm > 0.5) {
    float sl = length(vN);
    vec3 sn = sl > 1e-6 ? vN / sl : n;
    if (dot(sn, v) < 0.0) sn = -sn;
    n = normalize(mix(n, sn, 0.7));
  }
  // drawn fully lit, as the Codex asks of the subject: the dusk never muddies the gold
  vec3 col = vColor * (lightAt(vWorld, n, v) * (1.0 - uLift) + uLift) + vColor * vEmis * 1.6;
  // struck: a frame or two washed pale (each figure has its own material, so only it)
  col = mix(col, vec3(0.95, 0.9, 0.86), uFlash);
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;
export function figureMaterial(lift = 0.35) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uFlutter: { value: 0 }, uLift: { value: lift }, uFlash: { value: 0 } },
    vertexShader: FIGURE_VERT,
    fragmentShader: FIGURE_FRAG,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
}

// Unlit light: flames, cores, berries that glow. Fogged only partly, so lights carry.
const GLOW_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  vec4 w = modelMatrix * p;
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const GLOW_FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
uniform float uOpacity, uFogAmount;
uniform vec3 uTint;
void main() {
  vec3 col = mix(uTint, applyFog(uTint, vWorld), uFogAmount);
  gl_FragColor = vec4(finalize(col), uOpacity);
}
`;
export function glowMaterial(color, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uOpacity: { value: opts.opacity ?? 1 }, uTint: { value: new THREE.Color(color) }, uFogAmount: { value: opts.fog ?? 0.6 } },
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: !!opts.transparent,
    depthWrite: opts.depthWrite ?? !opts.transparent,
  });
}

// The sky: Low Pass's and Soundings' surface sky, which sinks into the fog toward the
// horizon, so the land never shows an end.
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;
const SKY_FRAG = /* glsl */ `
${COMMON}
uniform vec3 uZen, uMid;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uFogColor, uMid, smoothstep(0.04, 0.38, h));
  col = mix(col, uZen, smoothstep(0.35, 1.0, h));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 10.0) * 0.28 + pow(sd, 80.0) * 0.35);
  float az = atan(d.z, d.x);
  float n = vnoise(vec2(az * 2.5 + uTime * 0.004, h * 24.0)) * 0.7 + vnoise(vec2(az * 9.0 - uTime * 0.006, h * 48.0)) * 0.3;
  float streak = smoothstep(0.6, 0.74, n) * smoothstep(0.08, 0.16, h) * (1.0 - smoothstep(0.45, 0.85, h));
  col = mix(col, col * 0.84 + uZen * 0.08, streak * 0.6);
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;
export function skyMesh() {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uZen: { value: new THREE.Color(0x1c2333) }, uMid: { value: new THREE.Color(0x353d4f) } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 16), m);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

// Give a geometry one flat color (the world material reads colors from the vertices).
export function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// The ships' material (gfx/ship/): the world's light, fog and dither, plus an emissive value
// per vertex (the cores, the windows, the guide lights), how far it is lit from within (lift:
// the cabin is lit well, whatever the dusk outside), how much fog it takes (none inside), and
// the hull's wear, as scorched plates that spread as it wears.
const SHIP_VERT = /* glsl */ `
attribute float emissive;
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vLocal;
varying float vEmis;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vLocal = position;
  vColor = color;
  vEmis = emissive;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const SHIP_FRAG = /* glsl */ `
${COMMON}
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vLocal;
varying float vEmis;
uniform float uLift, uFogAmount, uEmisBoost, uPulse, uWear, uOpacity;
void main() {
  seeThrough(vWorld);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  vec3 base = vColor;
  if (uWear > 0.0 && vEmis < 0.01) {
    vec3 cell = floor(vLocal * vec3(1.1, 1.4, 0.8));
    float k = h21(cell.xz + cell.y * 7.13);
    if (k < uWear * 0.55) base *= 0.45 + 0.2 * h21(cell.zx);
  }
  vec3 col = base * (lightAt(vWorld, n, v) * (1.0 - uLift) + uLift) + vColor * vEmis * 1.6 * uEmisBoost * uPulse;
  col = mix(col, applyFog(col, vWorld), uFogAmount);
  gl_FragColor = vec4(finalize(col), uOpacity);
}
`;
export function shipMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uLift: { value: opts.lift ?? 0.12 }, uFogAmount: { value: opts.fog ?? 1 }, uEmisBoost: { value: 1 }, uPulse: { value: 1 }, uWear: { value: 0 }, uOpacity: { value: opts.opacity ?? 1 } },
    vertexShader: SHIP_VERT,
    fragmentShader: SHIP_FRAG,
    vertexColors: true,
    transparent: !!opts.transparent,
    depthWrite: opts.depthWrite ?? !opts.transparent,
    side: opts.side ?? THREE.FrontSide,
  });
}
