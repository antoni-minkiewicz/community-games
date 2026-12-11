import * as THREE from 'three';
import { U, COMMON } from './materials.js';
import { PAL } from './palette.js';
import { LAMP_LIGHT } from './models.js';

// Lights seen from far (plans/far-sight.md, "Things that show from far"): fires, lit lamps and
// the cold lights left in the old towers, each a point two pixels across with a reach of its
// own, seen through the fog further than any surface, so the camp shows from across the bay.
// Close to, a light is its own model and its light on the ground (gfx/terrain.js, scene.js);
// the point comes in past a few tens of metres, in the dither.
//
// Two lists: the near one, in the near scene (the fires and lamps of the chunks made, and
// the lit things the far blocks carry); the far one, in the far pass behind everything, from
// the land's marks (a fire, a furnace, a beacon), seen as far as their reach.
//
//   const lights = createLights()
//   lights.near / lights.far        THREE.Points to add to the near scene and the far pass
//   lights.setNear(list)            [{ x, y, z, reach, cold }] in metres
//   lights.setFar(list)             the same
//   lights.flicker(k)               the fires' brightness now (scene.js flickers them)

const VERT = /* glsl */ `
attribute vec2 aLight; // reach in metres, 1 for a cold light
varying vec3 vWorld;
varying float vCold, vSeen;
uniform vec3 uCamPos;
uniform float uLeast;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vCold = aLight.y;
  float d = length(w.xyz - uCamPos);
  // in from uLeast (its own model and light are nearer), out at its reach
  vSeen = smoothstep(uLeast, uLeast * 2.0, d) * (1.0 - smoothstep(aLight.x * 0.8, aLight.x, d));
  gl_PointSize = vSeen > 0.0 ? 2.0 : 0.0;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FRAG = /* glsl */ `
${COMMON}
uniform vec3 uFire, uCold;
uniform float uFlicker;
varying vec3 vWorld;
varying float vCold, vSeen;
void main() {
  // the fog takes a light as it would a surface a quarter as far away along the same line
  float f = fogAmount(uCamPos + (vWorld - uCamPos) * 0.25);
  float a = vSeen * (1.0 - f);
  if (a <= bayer4(gl_FragCoord.xy)) discard;
  vec3 c = vCold > 0.5 ? uCold : uFire * uFlicker;
  gl_FragColor = vec4(finalize(mix(fogColor(vWorld), c * 1.6, 1.0 - f * 0.5)), 1.0);
}
`;

function points(least) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  g.setAttribute('aLight', new THREE.BufferAttribute(new Float32Array(2), 2));
  g.setDrawRange(0, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uFire: { value: new THREE.Color(PAL.ember) }, uCold: { value: new THREE.Color(LAMP_LIGHT) }, uFlicker: { value: 1 }, uLeast: { value: least } },
    vertexShader: VERT, fragmentShader: FRAG,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.set = (list) => {
    const pos = new Float32Array(Math.max(1, list.length) * 3), li = new Float32Array(Math.max(1, list.length) * 2);
    list.forEach((l, i) => { pos[i * 3] = l.x; pos[i * 3 + 1] = l.y; pos[i * 3 + 2] = l.z; li[i * 2] = l.reach; li[i * 2 + 1] = l.cold ? 1 : 0; });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aLight', new THREE.BufferAttribute(li, 2));
    g.setDrawRange(0, list.length);
  };
  return p;
}

export function createLights() {
  const near = points(40), far = points(1500);
  return {
    near, far,
    setNear: (list) => near.set(list),
    setFar: (list) => far.set(list),
    flicker(k) { near.material.uniforms.uFlicker.value = k; far.material.uniforms.uFlicker.value = k; },
  };
}

// The lit marks of a land (a fire, a furnace, a beacon), in metres: for the far list.
export function markLights(land, ox, oy, M) {
  const out = [];
  const H = (x, y) => land.height[Math.max(0, Math.min(land.N - 1, Math.floor(y / land.T))) * land.N + Math.max(0, Math.min(land.N - 1, Math.floor(x / land.T)))] / 16 - 512;
  for (const [name, [x, y]] of Object.entries(land.marks || {})) {
    if (!/fire|furnace|beacon/.test(name)) continue;
    const beacon = /beacon/.test(name);
    out.push({ x: (x - ox + 0.5) * M, y: Math.max(0, H(x, y)) + (beacon ? 12 : 2), z: (y - oy + 0.5) * M, reach: beacon ? 9000 : 5000, cold: false });
  }
  return out;
}
