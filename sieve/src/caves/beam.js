// Daylight that falls through one crack in the ceiling of a hall: a blade of light that follows the real sun. One beam at a time, in the cave one is in.
//   BEAM: what the walls ask (look.js, only where a row wants it)      const B = new Beam(hollow, plan.beam)      B.mesh, for LAYER.FX, at B.at      B.update(dt, E)      B.lamp: the light it throws back from the floor, for the shared lamps, or null at night
//   plan.beam { x, y, z (in the crack), yaw (which way it runs), long, wide (half of each, m) }
import * as THREE from '../three.js';
import { U, LAYER } from '../gfx/materials.js';
import { clamp, damp, dot, norm, smooth } from '../core/math.js';
const V3 = () => ({ value: new THREE.Vector3() });
export const BEAM = { uBeamP: V3(), uBeamU: V3(), uBeamV: V3(), uBeamD: V3(), uBeamCol: V3(), uBeamS: { value: new THREE.Vector4(1, 1, 1, 0) } };      // S: half long, half wide, how far down
export const BEAM_GLSL = `uniform vec3 uBeamP, uBeamU, uBeamV, uBeamD, uBeamCol; uniform vec4 uBeamS;
  vec3 beamLight(vec3 P, vec3 N){ vec3 o = P - uBeamP; float s = dot(o, uBeamD); if (s < 0.0 || s > uBeamS.z + 1.2) return vec3(0.0); o -= uBeamD * s; float a = abs(dot(o, uBeamU)), b = abs(dot(o, uBeamV)), e = 0.03 + s * 0.012; return uBeamCol * (smoothstep(uBeamS.x + e, uBeamS.x - e * 2.0, a) * smoothstep(uBeamS.y + e, uBeamS.y - e, b) * max(0.0, -dot(N, uBeamD))); }`;
const D = [0, 0, 0], X = [0, 0, 0];
export class Beam {
  constructor(H, o) {
    this.H = H; this.o = o; this.at = H.F.out(o.x, o.y, o.z); this.up = norm(this.at); this.k = 0; this.t = 0; this.far = 8; this.lamp = { pos: [0, 0, 0], radius: 15, color: [0, 0, 0], d: 0 }; const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0); this.u = [0, 1, 2].map((i) => H.F.X[i] * s + H.F.Z[i] * c);
    const g = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0), m = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'cave-beam', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...BEAM, tNoise: U.tNoise, uTime: U.uTime },
      vertexShader: 'uniform vec3 uBeamP, uBeamU, uBeamV, uBeamD; uniform vec4 uBeamS; varying vec3 q, w; void main(){ q = position; vec3 p = uBeamP + uBeamU * (position.x * uBeamS.x) + uBeamV * (position.z * uBeamS.y) + uBeamD * (position.y * uBeamS.z); w = p - uBeamP; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform vec3 uBeamCol; uniform float uTime; varying vec3 q, w; void main(){ float n = texture(tNoise, w * 0.045 + vec3(0.0, uTime * 0.004, uTime * 0.002)).r, e = smoothstep(1.0, 0.55, abs(q.x)); gl_FragColor = vec4(uBeamCol * (0.012 * e * (0.35 + 1.3 * smoothstep(0.3, 0.7, n)) * (1.0 - 0.45 * q.y)), 0.0); }' }));
    m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = 4;
  }
  update(dt, E) {
    const S = U.uSunDir.value, u = this.up, H = this.H, h = S.x * u[0] + S.y * u[1] + S.z * u[2], flat = Math.sqrt(Math.max(1e-6, 1 - h * h)), t = Math.min(Math.tan(0.62), flat / Math.max(0.05, h)); D[0] = -u[0] - (S.x - u[0] * h) / flat * t; D[1] = -u[1] - (S.y - u[1] * h) / flat * t; D[2] = -u[2] - (S.z - u[2] * h) / flat * t; const l = Math.hypot(D[0], D[1], D[2]); for (let i = 0; i < 3; i++) D[i] /= l;      // a low sun still finds its way in, as down a chimney
    if ((this.t -= dt) <= 0) { this.t = 0.2; let s = 0.6; const p = X; for (; s < 60; s += 0.4) { for (let i = 0; i < 3; i++) p[i] = this.at[i] + D[i] * s; if (H.room(p) < 0.05) break; } this.want = s; } this.far = this.k ? damp(this.far, this.want, 4, dt) : this.want; this.k = 1; const C = U.uSunCol.value, on = smooth(-0.02, 0.22, h);
    BEAM.uBeamP.value.set(this.at[0] - E[0], this.at[1] - E[1], this.at[2] - E[2]); BEAM.uBeamD.value.set(D[0], D[1], D[2]); const k = dot(this.u, D), q = BEAM.uBeamU.value.set(this.u[0] - D[0] * k, this.u[1] - D[1] * k, this.u[2] - D[2] * k).normalize(); BEAM.uBeamV.value.crossVectors(q, BEAM.uBeamD.value); BEAM.uBeamS.value.set(this.o.long || 2.6, this.o.wide || 0.28, this.far, 0); BEAM.uBeamCol.value.copy(C).multiplyScalar(on);
    const L = this.lamp; for (let i = 0; i < 3; i++) L.pos[i] = this.at[i] + D[i] * (this.far - 0.9); const g = on * 0.1 * clamp((this.o.long || 2.6) * (this.o.wide || 0.28), 0.3, 3); L.color[0] = C.x * g; L.color[1] = C.y * g; L.color[2] = C.z * g; this.mesh.visible = on > 0.01; return on > 0.01 ? L : null;
  }
}
