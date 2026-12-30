// Below the suns: one star with its worlds, and one of them as a turning globe. The chart (chart.js) goes on into this
// without a step; here is what is there, where one may rest, and which way one looks. The picture is SystemView's, the
// same as in flight, set into the chart's scene.
//
//   dive.set(p)                the system of sun p (0: none);  dive.S, dive.at: it, and where its sun is (lattice)
//   dive.shown -> [{ body, step, real }]      what may be drawn of it, in order
//   dive.zs, dive.zg(body)     how far off one rests: all orbits in view; a globe
//   dive.near5                 the five nearest stars: [{ p, d, at, family }]
//   dive.update(dt, { eye, chosen, k, u, z })  k: 0 at the suns .. 1 at the system; u: 0 at the system .. 1 at the globe
import { makeSystem, toBody } from '../universe/system.js';
import { smooth } from '../core/math.js';
import { SystemView } from './system.js';
import { Surfaces, keyOf } from './surfaces.js';
import { SunList } from './stars.js';
import { sunAt, latticeToScene } from './lattice.js';
import { veilOf, makeVeil, VEIL_R } from './veil.js';

export const UNIT = 2e7, GLOBE = 3.2, CLOSEST = 1.6;            // meters to a light year; in radii: where a globe rests, how near one may come
const WIDE = 1.5e6, NONE = [];
export class Dive {
  constructor({ pipe, scene, stars }) {
    this.pipe = pipe; this.stars = stars; this.stage = { scene, eye: [0, 0, 0] }; this.surfaces = new Surfaces(pipe.renderer); this.view = new SystemView({ stage: this.stage, pipe, surfaces: this.surfaces }); this.p = 0; this.S = null; this.at = [0, 0, 0]; this.shown = NONE; this.near5 = NONE; this.buf = new SunList(2048); this.f = { swell: 1, lines: 1, chosen: null, close: false }; this.view.root.visible = false; const V = makeVeil(this.view.farZ); V.visible = false; scene.add(V);      // so that its shader is made while the game loads
  }
  // known(world) -> { step 0..4, real };  been(p): has one been to this sun
  open({ known, been, hint, now }) { this.known = known; this.been = been; this.hint = hint; this.now = now; this.set(0); }
  // a world stands here if one has been to its sun, or knows at least a hint of it. Of an unknown star one sees the sun, no more
  look(b) { const k = this.known(b.world); if (!k.real && k.step < 1 && !this.been(this.p)) return null; return { real: k.real, step: k.step, veil: k.real ? { family: null, hash: 0 } : veilOf(b.world, k.step) }; }
  set(p) {
    if (p === this.p) return; this.p = p; if (!p) { this.S = null; this.shown = this.near5 = NONE; this.view.set(null); this.view.root.visible = false; return; }
    const S = this.S = makeSystem(p); sunAt(p, this.at); this.view.set(S, (b) => this.look(b)); this.view.loops = 0; this._shown();
    const L = this.buf, h = this.at; let n = 0; for (const r of [12, 24, 60]) { n = this.stars.gather(h, r, L); if (n > 5) break; } const q = []; for (let i = 0; i < n; i++) if (L.n[i] !== p) q.push({ p: L.n[i], d: Math.hypot(L.at[i * 3] - h[0], L.at[i * 3 + 1] - h[1], L.at[i * 3 + 2] - h[2]) }); this.near5 = q.sort((a, b) => a.d - b.d).slice(0, 5); for (const x of this.near5) { x.at = sunAt(x.p); x.family = this.hint?.(x.p) || null; }
  }
  _shown() { this.shown = this.S.bodies.map((body) => { const k = this.look(body); return k && { body, step: k.step, real: k.real }; }).filter(Boolean); let r = 0; for (const { body: b } of this.shown) if (!b.parent) r = Math.max(r, Math.hypot(b.pos[0], b.pos[1], b.pos[2])); this.wide = r ? r * 1.08 : WIDE; }
  learn() { if (this.p) { this.view.learn(); this._shown(); } }
  has(body) { return this.shown.find((x) => x.body === body) || null; }
  find(key) { return this.shown.find((x) => keyOf(x.body.world) === key)?.body || null; }
  // the world one would mean without pointing: the living one if it is known, else the first
  main() { const L = this.shown; return (L.find((x) => x.real && x.body.world.kind === 'land') || L.find((x) => x.step > 0 && !x.body.parent) || L.find((x) => !x.body.parent) || L[0])?.body || null; }
  R(body) { return this.has(body)?.real ? body.world.radius : body.parent ? VEIL_R.moon : VEIL_R.planet; }
  zg(body) { return GLOBE * Math.max(1, 0.88 / this.pipe.camera.aspect) * this.R(body) / UNIT; }
  get zs() { return this.wide / UNIT * Math.max(1.95, 1.4 / (0.6 * this.pipe.camera.aspect)); }

  update(dt, { eye, chosen, k, u }) {
    this.surfaces.update(this.still); const V = this.view; V.root.visible = !!this.S && k > 0; if (!V.root.visible) return; const o = latticeToScene([eye[0] - this.at[0], eye[1] - this.at[1], eye[2] - this.at[2]]), E = this.stage.eye; for (let i = 0; i < 3; i++) E[i] = o[i] * UNIT;
    const f = this.f; f.swell = 1 + 1.5 * (1 - smooth(0.15, 0.85, u)); f.lines = smooth(0.35, 1, k) * (1 - 0.75 * smooth(0.5, 1, u)) * 1.5; f.chosen = chosen; f.close = u > 0.6; V.update(dt, this.now(), f);
  }
  // which way from the middle of a body its lit side is, as an angle about the axis of the orbits
  litSide(b) { return Math.atan2(-b.pos[0], -b.pos[2]); }
  // the place of the ground under the eye, in the body's own frame
  under(body, dir) { return toBody(body, dir, this.now()); }
}
