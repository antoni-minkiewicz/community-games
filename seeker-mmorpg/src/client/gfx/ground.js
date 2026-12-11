import * as THREE from 'three';
import { U, COMMON } from './materials.js';
import { CANOPY_U, CANOPY_GLSL } from './canopy.js';

// The ground's own two materials, in the world's light, fog and dither (materials.js):
//
// groundMaterial(): the land, vertex-colored, with rock wherever it is steep or is cliff (the
// `rock` attribute). Rock is drawn in the face's own plane (along the face and up it), so a
// sheer face never smears: beds of stone in bands of their own tone, a dark joint under each
// ledge and a pale lip on it, cracks down the beds, and dark crevices. The crowns towards the
// sun take the sun off it (gfx/canopy.js).
//
// waterMaterial(): the sea, the lakes and the rivers. Attributes per corner: `shore`, tiles to
// the nearest land (0 on the bank), and `river`: (metres along the river, downstream; metres
// across it; how much it is river, 0 to 1; its speed in m/s). The sea darkens away from the
// shore, swells come in to it in broken lines and foam laps at its edge; a river runs, in
// streaks drawn along it, with foam at its banks. Time on the 12 fps grid, as everything moves.

const GROUND_VERT = /* glsl */ `
attribute float rock;
varying vec3 vColor;
varying vec3 vWorld;
varying float vRock;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vColor = color;
  vRock = rock;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const GROUND_FRAG = /* glsl */ `
${COMMON}
${CANOPY_GLSL}
varying vec3 vColor;
varying vec3 vWorld;
varying float vRock;

// Where a point is on its face: u along it (level) and up it; on a flat top, the ground's x
// and z. Drawn this way a sheer face never smears.
vec2 faceCoords(vec3 p, vec3 n, float up) {
  vec2 h = n.xz;
  float hl = length(h);
  vec2 t = hl > 1e-3 ? vec2(-h.y, h.x) / hl : vec2(1.0, 0.0);
  return mix(vec2(dot(p.xz, t), p.y), p.xz, up);
}
// Stone at face coordinates q (fq: how fast they change across a pixel): a tone to multiply
// the ground's color by.
float stone(vec2 q, vec2 fq, float up) {
  // beds of stone: thick beds of their own tone, thinner layers within, the lines wandering
  float wob = (vnoise(vec2(q.x * 0.045, q.y * 0.03)) - 0.5) * 4.0 + (vnoise(q * vec2(0.21, 0.4)) - 0.5) * 0.7;
  float sy = q.y + wob;
  float bed = floor(sy / 5.6), lay = sy / 1.6, li = floor(lay), lf = lay - li;
  // detail finer than a pixel or two fades to its mean, so far and grazing faces do not fizz
  float aL = 1.0 - smoothstep(0.25, 0.6, fq.y / 1.6), aB = 1.0 - smoothstep(0.25, 0.6, fq.y / 5.6);
  float aC = 1.0 - smoothstep(0.08, 0.2, fq.x * 0.7);
  float k = 0.95 + aB * 0.7 * (h21(vec2(bed, 17.0)) - 0.5) + aL * 0.2 * (h21(vec2(li, 3.0)) - 0.5);
  // under each ledge a dark joint, on it a pale lip (faces only)
  float face = 1.0 - up;
  k *= 1.0 - face * (aL * step(0.78, lf) * 0.55 + aB * step(0.9, fract(sy / 5.6)) * 0.3);
  k *= 1.0 + face * aL * step(lf, 0.14) * (0.7 + 0.6 * step(0.45, vnoise(vec2(q.x * 0.3, li))));
  // cracks down the layers, shifted layer to layer; across the tops, a net of them
  float cx = vnoise(vec2(q.x * 0.7, li * 1.7));
  float crack = face * aL * aC * step(abs(cx - 0.5), 0.035) + up * aC * step(abs(vnoise(q * 0.45) - 0.5), 0.03);
  k *= 1.0 - min(crack, 1.0) * 0.6;
  // crevices: deep dark clefts, long up the face
  float cv = vnoise(vec2(q.x * 0.11, q.y * 0.035)) * 0.7 + vnoise(q * vec2(0.37, 0.12)) * 0.3;
  k *= mix(1.0, 0.3, smoothstep(0.63, 0.7, cv));
  return k;
}

void main() {
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float cl = length(cr);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = cl > 1e-12 ? cr / cl : v;
  if (dot(n, v) < 0.0) n = -n;
  vec3 base = vColor;
  // rock where the ground is cliff, or steeper than a rock can hold soil
  float r = max(vRock, smoothstep(0.62, 0.48, n.y));
  float up = smoothstep(0.55, 0.85, n.y); // how much it is a top rather than a face
  vec2 q = faceCoords(vWorld, n, up), fq = fwidth(q); // outside the branch: derivatives
  if (r > 0.01) base = mix(base, mix(base, vec3(0.4, 0.45, 0.537), 0.6) * stone(q, fq, up), r);
  vec3 light = lightAt(vWorld, n, v);
  // in a crown's shadow the sun's part of the light is gone, and some of the sky's
  float nd = max(dot(n, uSunDir), 0.0), shade = shadeAt(vWorld);
  light -= uSunColor * (smoothstep(0.02, 0.12, nd) * 0.55 + smoothstep(0.45, 0.6, nd) * 0.45) * shade;
  light *= 1.0 - 0.25 * shade;
  vec3 col = base * light;
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;

export function groundMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...CANOPY_U },
    vertexShader: GROUND_VERT,
    fragmentShader: GROUND_FRAG,
    vertexColors: true,
  });
}

const WATER_VERT = /* glsl */ `
attribute float shore;
attribute vec4 river;
varying vec3 vColor;
varying vec3 vWorld;
varying float vShore;
varying vec4 vRiver;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vColor = color;
  vShore = shore;
  vRiver = river;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const WATER_FRAG = /* glsl */ `
${COMMON}
varying vec3 vColor;
varying vec3 vWorld;
varying float vShore;
varying vec4 vRiver;
uniform float uOpacity;
uniform vec3 uDeep, uFoam;
void main() {
  vec3 v = normalize(uCamPos - vWorld);
  vec3 n = vec3(0.0, 1.0, 0.0);
  float tq = floor(uTime * 12.0) / 12.0;
  vec2 p = vWorld.xz;
  float s = vShore, rv = clamp(vRiver.z, 0.0, 1.0);
  // darker further out
  vec3 base = mix(vColor * 1.12, uDeep, smoothstep(0.5, 7.0, s) * (1.0 - rv * 0.6));
  float foam = 0.0, glint = 0.0;

  // the sea and the lakes: swells coming in to the shore in broken lines, a slow glitter
  {
    float sea = 1.0 - rv;
    float wave = s * 0.42 + tq * 0.16 + vnoise(p * 0.035) * 1.3;
    float crest = fract(wave);
    float broken = step(0.45, vnoise(p * 0.16 + vec2(tq * 0.05, 0.0)));
    float near = 1.0 - smoothstep(3.0, 9.0, s);
    foam += sea * near * broken * step(0.94 - near * 0.06, crest) * (0.35 + near * 0.35);
    base *= 1.0 - sea * near * smoothstep(0.55, 0.92, crest) * 0.12; // the trough before it
    // the edge: foam that comes up the shore and goes back
    float lap = 0.45 + 0.3 * sin(tq * 0.9 + vnoise(p * 0.08) * 6.283) + 0.3 * (vnoise(p * 0.45 + tq * 0.2) - 0.5);
    foam += sea * (1.0 - step(lap, s));
    foam += sea * step(abs(s - lap - 0.35), 0.06) * step(0.5, vnoise(p * 0.6 - tq * 0.3)) * 0.6;
    glint += sea * step(0.8, vnoise(p * 0.55 + vec2(tq * 0.12, -tq * 0.07))) * smoothstep(2.0, 6.0, s) * 0.08;
  }
  // a river: streaks drawn along it, carried downstream, and foam at its banks
  if (rv > 0.01) {
    float along = vRiver.x - vRiver.w * tq, across = vRiver.y;
    float st = vnoise(vec2(along * 0.16, across * 1.5)) * 0.65 + vnoise(vec2(along * 0.5, across * 3.2 + 7.0)) * 0.35;
    glint += rv * (step(0.7, st) * 0.16 - step(st, 0.3) * 0.07);
    float bank = 0.08 + 0.4 * vnoise(vec2(along * 0.3, across * 0.2));
    foam += rv * (1.0 - step(bank, s)) * 0.85;
    foam += rv * step(0.82, vnoise(vec2(along * 0.9, across * 4.0))) * (1.0 - smoothstep(0.6, 1.6, s)) * 0.6;
  }
  foam = clamp(foam, 0.0, 1.0);
  vec3 col = (base * (1.0 + glint)) * lightAt(vWorld, n, v);
  col = mix(col, uFoam * (lightAt(vWorld, n, v) * 0.7 + 0.25), foam);
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finalize(col), mix(uOpacity, 1.0, foam));
}
`;

export function waterMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uOpacity: { value: opts.opacity ?? 0.86 }, uDeep: { value: new THREE.Color(opts.deep ?? 0x2a3c46) }, uFoam: { value: new THREE.Color(opts.foam ?? 0xc4ced4) } },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
}
