// The character menus' own room (front.js): not the world, but a dark, quiet place set apart
// from it, where the character stands alone on a round stone in their spirit's cold light.
// A dome of dusk overhead with the first stars, the far mountains standing over a sea of fog
// all round (as the giants do in the world, gfx/horizon.js), a floor that fades into that fog,
// a ring of old waymark stones, and a faint column of the spirit's light behind. It hangs far above the land, past the fog's top, so the world's own fog and
// haze leave it alone; the figure keeps its own material and light (materials.js).

import * as THREE from 'three';
import { U, COMMON, worldMaterial, paint } from './materials.js';
import { PAL } from './palette.js';

export const STUDIO_Y = 4000; // metres: the room's floor, far over the fog's top

const VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vLocal;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
// The dome: darkest overhead with a few stars, an afterglow low on one side, two ridges of
// mountains drawn flat-faceted all the way round, and the fog sea at their feet. Behind the
// figure, the spirit's light rises as a soft column.
const DOME_FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vLocal;
uniform vec3 uTop, uLow, uMist, uFar, uNear, uGlowCol, uLight;
uniform float uGlow;
const float TAU = 6.2831853;
const float SEGS = 96.0; // the ridges are straight lines between this many points round
// a ridge's height at an angle: noise on the circle (so it meets itself), joined by straight
// lines, as the world's own flat-faceted hills are
float ridgeAt(float a, float f, float seed) {
  vec2 r = vec2(cos(a), sin(a)) * f + seed;
  return vnoise(r) * 0.65 + vnoise(r * 2.7 + 5.0) * 0.35;
}
float ridge(float a, float f, float seed) {
  float s = TAU / SEGS, i = floor(a / s);
  return mix(ridgeAt(i * s, f, seed), ridgeAt((i + 1.0) * s, f, seed), a / s - i);
}
void main() {
  vec3 d = normalize(vLocal);
  float a = atan(d.z, d.x) + 3.14159265;
  // the sky: dusk, a cold blue going dark overhead, warm low on one side
  vec3 col = mix(uLow, uTop, smoothstep(0.0, 0.55, d.y));
  float warm = pow(max(dot(normalize(d.xz + 1e-4), vec2(0.8, -0.6)), 0.0), 3.0);
  col += uGlowCol * warm * (1.0 - smoothstep(0.0, 0.3, d.y)) * 0.55;
  // the first stars, high up, on a grid of directions so each is one steady point
  vec2 sg = floor(vec2(a * 140.0, d.y * 140.0));
  float star = step(0.993, h21(sg)) * smoothstep(0.22, 0.5, d.y);
  col += vec3(0.75, 0.8, 0.9) * star * (0.55 + 0.45 * sin(uTime * (1.0 + h21(sg + 7.0) * 2.0) + h21(sg) * 30.0));
  // the far ridge: high, pale with distance
  float hf = 0.03 + 0.15 * ridge(a, 2.2, 3.1);
  if (d.y < hf) col = mix(uFar, uMist, smoothstep(hf, 0.0, d.y) * 0.45);
  // the near ridge: lower, darker
  float hn = 0.012 + 0.07 * ridge(a, 3.6, 11.7);
  if (d.y < hn) col = mix(uNear, uMist, smoothstep(hn, 0.0, d.y) * 0.35);
  // the fog sea over their feet, its top drifting a little
  float top = 0.018 + 0.008 * vnoise(vec2(a * 9.0 + uTime * 0.05, 0.0));
  col = mix(col, uMist, smoothstep(top, top - 0.02, d.y) * 0.9);
  // the column, behind the figure as the camera sees it
  // (the room stands at x = 0, z = 0, so the camera's own x and z point away from it)
  float c = max(dot(normalize(d.xz + 1e-4), normalize(-uCamPos.xz + 1e-4)), 0.0);
  float column = pow(c, 60.0) * (1.0 - smoothstep(0.0, 0.9, d.y));
  col += uLight * column * uGlow * (0.85 + 0.15 * sin(uTime * 0.7));
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;
// The floor: a lit pool round the stone, darkening, then the fog sea far off, so the floor
// and the dome's fog meet without a seam; a thin ring of the spirit's light at its edge.
const FLOOR_FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vLocal;
uniform vec3 uLow, uNear, uMist, uLight;
uniform float uGlow;
void main() {
  float r = length(vLocal.xy);
  vec3 col = mix(uNear, uLow, smoothstep(1.2, 9.0, r));
  col = mix(col, uMist, smoothstep(16.0, 50.0, r));
  float ring = 1.0 - smoothstep(0.0, 0.05, abs(r - 1.32));
  col += uLight * ring * 0.5 * uGlow;
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;

export function createStudio() {
  const scene = new THREE.Scene();
  const light = new THREE.Color(0xd6edf5);
  const glow = { value: 0.35 };
  const low = new THREE.Color(0x1a1f2a);
  const mist = new THREE.Color(0x3a4354); // the fog sea, as the giants stand over it
  const sky = {
    uTop: { value: new THREE.Color(0x0b0d13) }, uLow: { value: new THREE.Color(0x2b3344) }, uMist: { value: mist },
    uFar: { value: new THREE.Color(PAL.stone2) }, uNear: { value: new THREE.Color(0x1d222b) },
    uGlowCol: { value: new THREE.Color(PAL.ember).multiplyScalar(0.35) },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { ...U, ...sky, uLight: { value: light }, uGlow: glow },
      vertexShader: VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false,
    }),
  );
  dome.position.y = STUDIO_Y;
  dome.renderOrder = -2;
  scene.add(dome);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(58, 48),
    new THREE.ShaderMaterial({
      uniforms: { ...U, uLow: { value: low }, uNear: { value: new THREE.Color(0x2b313d) }, uMist: { value: mist }, uLight: { value: light }, uGlow: glow },
      vertexShader: VERT, fragmentShader: FLOOR_FRAG,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = STUDIO_Y;
  floor.renderOrder = -1;
  scene.add(floor);
  // the stone the figure stands on: low, many-sided, flat-faceted
  const stone = new THREE.Mesh(paint(new THREE.CylinderGeometry(1.05, 1.15, 0.16, 9), 0x59606e), worldMaterial());
  stone.position.y = STUDIO_Y; // its top at STUDIO_Y + top
  scene.add(stone);
  // a ring of old waymarks round it, far enough off that the camera stays inside: leaning
  // standing stones of different heights, a gap where the camera looks in
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2 + 0.3, r = 11 + ((i * 7) % 5) * 0.8;
    const h = 1.4 + ((i * 5) % 4) * 0.55, w = 0.35 + ((i * 3) % 3) * 0.08;
    const g = paint(new THREE.CylinderGeometry(w * 0.7, w, h, 5), i % 3 ? PAL.stone3 : PAL.stone4);
    g.translate(0, h / 2 - 0.1, 0);
    const m = new THREE.Mesh(g, worldMaterial());
    m.position.set(Math.cos(t) * r, STUDIO_Y, Math.sin(t) * r);
    m.rotation.set(((i * 13) % 7 - 3) * 0.03, t * 3.1, ((i * 11) % 5 - 2) * 0.04);
    scene.add(m);
  }

  return {
    scene,
    top: 0.08, // the stone's top, over STUDIO_Y
    // the spirit's light, or the Seeker's pale one when none is chosen
    setLight(hex) { light.setHex(hex ?? 0xd6edf5); glow.value = hex == null ? 0.25 : 0.55; },
    light,
  };
}
