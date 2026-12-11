import * as THREE from 'three';
import { U } from './materials.js';

// A thin pale line between a crown and what stands behind it (plans/far-sight.md, "Telling
// trees apart"). The picture is drawn into a target that keeps its depth; then one pass over
// it: where the depth jumps between a pixel and its neighbour, the nearer pixel is taken a
// step towards the fog colour. Near at hand the trees are told apart by their own light, so
// the line comes in only past START metres, over a band.

const START = [50, 90]; // metres: no line nearer than the first, the full line past the second
const STEP = 0.3; // how far towards the fog colour an edge pixel goes
const JUMP = 1.1; // a neighbour this many times farther (and a few metres more) is behind

const VERT = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FRAG = /* glsl */ `
uniform sampler2D tColor, tDepth;
uniform vec2 uSize;
uniform float uNear, uFar, uLevels, uExposure;
uniform vec3 uFogColor;
// metres from the eye (the sky and the far scene, behind a cleared depth: very far)
float dist(vec2 p) {
  float d = texture2D(tDepth, p / uSize).x;
  return d >= 1.0 ? 1e6 : uNear * uFar / (uFar - d * (uFar - uNear));
}
void main() {
  vec2 p = gl_FragCoord.xy;
  vec3 c = texture2D(tColor, p / uSize).rgb;
  float z = dist(p);
  float behind = max(max(dist(p + vec2(1.0, 0.0)), dist(p - vec2(1.0, 0.0))), max(dist(p + vec2(0.0, 1.0)), dist(p - vec2(0.0, 1.0))));
  float edge = step(z * ${JUMP} + 3.0, behind) * smoothstep(${START[0]}.0, ${START[1]}.0, z);
  c = mix(c, uFogColor * uExposure, edge * ${STEP});
  // back onto the picture's own steps of colour
  gl_FragColor = vec4(floor(c * uLevels + 0.5) / uLevels, 1.0);
}
`;

export function createEdge() {
  const depth = new THREE.DepthTexture(1, 1);
  const target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, depthTexture: depth });
  const mat = new THREE.ShaderMaterial({
    uniforms: { tColor: { value: target.texture }, tDepth: { value: depth }, uSize: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uLevels: U.uLevels, uExposure: U.uExposure, uFogColor: U.uFogColor },
    vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene().add(quad), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    target,
    resize(w, h) { target.setSize(w, h); mat.uniforms.uSize.value.set(w, h); },
    // the target, drawn, onto the canvas with its edges
    draw(renderer, camera) {
      mat.uniforms.uNear.value = camera.near;
      mat.uniforms.uFar.value = camera.far;
      renderer.setRenderTarget(null);
      renderer.render(scene, eye);
    },
  };
}
