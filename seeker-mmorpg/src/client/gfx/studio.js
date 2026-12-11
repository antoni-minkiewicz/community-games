// The character menus' own room (front.js): not the world, but a dark, quiet place set apart
// from it, where the character stands alone on a round stone in their spirit's cold light.
// A dome of dusk overhead, a floor that fades into it, and a faint column of the spirit's
// light behind. It hangs far above the land, past the fog's top, so the world's own fog and
// haze leave it alone; the figure keeps its own material and light (materials.js).

import * as THREE from 'three';
import { U, COMMON, worldMaterial, paint } from './materials.js';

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
// The dome: darkest overhead, a little lighter at the horizon, and the spirit's light rising
// behind the figure as a soft column.
const DOME_FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vLocal;
uniform vec3 uTop, uLow, uLight;
uniform float uGlow;
void main() {
  vec3 d = normalize(vLocal);
  vec3 col = mix(uLow, uTop, smoothstep(-0.05, 0.6, d.y));
  // the column, behind the figure as the camera sees it
  // (the room stands at x = 0, z = 0, so the camera's own x and z point away from it)
  float a = max(dot(normalize(d.xz + 1e-4), normalize(-uCamPos.xz + 1e-4)), 0.0);
  float column = pow(a, 60.0) * (1.0 - smoothstep(0.0, 0.9, d.y));
  col += uLight * column * uGlow * (0.85 + 0.15 * sin(uTime * 0.7));
  gl_FragColor = vec4(finalize(col), 1.0);
}
`;
// The floor: the horizon's colour far off, coming up to a lit pool round the stone, and a
// thin ring of the spirit's light at its edge.
const FLOOR_FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vLocal;
uniform vec3 uLow, uNear, uLight;
uniform float uGlow;
void main() {
  float r = length(vLocal.xy);
  vec3 col = mix(uNear, uLow, smoothstep(1.2, 9.0, r));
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
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { ...U, uTop: { value: new THREE.Color(0x0b0d13) }, uLow: { value: low }, uLight: { value: light }, uGlow: glow },
      vertexShader: VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false,
    }),
  );
  dome.position.y = STUDIO_Y;
  dome.renderOrder = -2;
  scene.add(dome);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(58, 48),
    new THREE.ShaderMaterial({
      uniforms: { ...U, uLow: { value: low }, uNear: { value: new THREE.Color(0x2b313d) }, uLight: { value: light }, uGlow: glow },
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

  return {
    scene,
    top: 0.08, // the stone's top, over STUDIO_Y
    // the spirit's light, or the Seeker's pale one when none is chosen
    setLight(hex) { light.setHex(hex ?? 0xd6edf5); glow.value = hex == null ? 0.25 : 0.55; },
    light,
  };
}
