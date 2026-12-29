// One thing under the cutter: the picture comes close, there are lines on it, and the beam goes where one aims. The rules are craft/cut.js.
//
//   start(o)              o: game/work.js `on`. What has been begun before goes on where it was
//   update(dt, o) -> null | { f, more }      once it is through: which way it stood, and what the pieces are multiplied by
//   stop()                the hand has let go: what is cut stays      again() -> bool: this line once more (R), also while it rests
//   zoom                  null | { eye }: where the eye wants to be, for seeker/camera.js. Null at once when nothing is being cut, so that it can never stay there
//   hud(s, dt)            s.cut for ui/cutting.js
// On the bus: cut { pos, seam, on, k, spec } every frame, cut-grade { grade, i, n, pos } after every line
import { linesOf, Cut, worth } from '../craft/cut.js';
import { clamp, norm, len, dot, cross } from '../core/math.js';
import { hash2 } from '../core/hash.js';
import * as THREE from '../three.js';

const TURN = new THREE.Vector3(), off = (p, a, x, b, y, c, z) => [0, 1, 2].map((i) => p[i] + a[i] * x + b[i] * y + c[i] * z), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export class Cutting {
  constructor(work) { this.w = work; this.g = work.g; this.kept = new Map(); this.on = null; this.said = null; const bus = this.g.bus; for (const k of ['fight-hurt', 'fight-armed']) bus?.on?.(k, () => { if (this.on) work.stop(); }); }
  clear() { this.kept.clear(); this.on = null; this.said = null; }
  get zoom() { const g = this.g; return this.on && g.mode === 'foot' && !g.walker.inside && !g.ui?.busy ? this.on : null; }
  start(o) {
    const g = this.g, w = g.walker, T = o.T, h = T.hit, u = norm(h.pos), to = [0, 1, 2].map((i) => w.pos[i] - h.pos[i]), up = dot(to, u), flat = to.map((c, i) => c - u[i] * up), d = len(flat) || 1, f = flat.map((c) => c / d), X = cross(u, f);
    let c = this.kept.get(h.id); if (!c) { c = new Cut(linesOf({ role: T.spec.role, loose: !!T.spec.loose, band: T.band, tall: T.tall, R: T.R }, hash2(T.spec.id, h.i + 7))); this.kept.set(h.id, c); if (this.kept.size > 40) this.kept.delete(this.kept.keys().next().value); }
    // what is low is looked at from above, what is tall from the front. C: the middle of the lines, X, Y and N: across, up and out of the flat they lie in
    const { W, H } = c.shape, high = clamp(T.tall * 0.5, 0.14, 1.35), e = high < 0.8 ? 0.62 : 0.1, O = [0, 0, 0], N = off(O, f, Math.cos(e), u, Math.sin(e), X, 0), Y = off(O, u, Math.cos(e), f, -Math.sin(e), X, 0), C = off(h.pos, u, high, f, Math.min(T.R * 0.8, Math.max(0.05, d - 0.4)), X, 0);
    const wide = (g.canvas.clientWidth || innerWidth) / (g.canvas.clientHeight || innerHeight), D = clamp(Math.max(H / 0.3, W / (0.3 * Math.min(wide, 1.5))), 0.95, 3); this.on = { o, c, C, X, Y, N, D, f, eye: off(C, N, D, X, 0, Y, 0), from: w.pos.slice(), t: 0, turn: 0.45, spark: 0 }; this.said = null;
  }
  stop() { this.on = null; }
  again() { if (this.w.simple) return false; const id = this.on?.o.T.hit.id ?? this.rest?.hit.id, c = this.kept.get(id); if (!c || !c.again()) return false; if (this.on) this.on.turn = 0.3; this.said = { text: 'From the start', t: 1 }; this.w.half.set(id, c.k); this.g.bus.emit('ui-move', {}); return true; }
  // what one has begun and looks at, with the hand off it
  get rest() { const g = this.g, T = g.acts?.target; return !this.on && !this.w.simple && g.mode === 'foot' && !g.build?.on && !g.input.armed && T?.type === 'cut' && this.kept.get(T.hit.id)?.k > 0 ? T : null; }
  update(dt, o) {
    const q = this.on, g = this.g, w = g.walker, I = g.input; if (!q || g.ui?.busy || w.stun > 0 || far(w.pos, q.from) > 1.3) { this.w.stop(); return null; } q.t += dt; const { c, C, X, Y, N, D } = q, E = g.stage.eye, L = g._look, T = o.T, k = [0, 1, 2].map((i) => C[i] - E[i]), b = L.x * N[0] + L.y * N[1] + L.z * N[2];
    this._turn(dt, q, I); let x = 9, y = 9; if (b < -0.05) { const s = dot(k, N) / b, p = [L.x * s - k[0], L.y * s - k[1], L.z * s - k[2]]; x = dot(p, X); y = dot(p, Y); }
    const tol = D * (I.last === 'keys' ? 0.055 : 0.075), was = c.i, out = c.step(dt, x, y, { rate: this.rate(o), tol, ahead: 0.16 * D, most: 0.75 * D }), on = c.on && !c.waits, at = c.done ? [x, y] : c.at(), seam = off(C, X, at[0], Y, at[1], N, 0), m = D * 0.5, aim = off(C, X, clamp(x, -m, m), Y, clamp(y, -m, m), N, 0);
    const hand = g.eye.nk > 0.45 ? off(E, X, 0.34, Y, -0.36, N, -0.3) : off(w.pos, norm(w.pos), 1.15, q.f, -0.35, X, 0); this.w.view?.beam?.({ from: hand, to: aim, seam, on, k: c.k, spec: T.spec, hit: T.hit, close: true, eye: E }); g.bus.emit('cut', { pos: aim, seam, on, k: c.k, spec: T.spec });
    if (!c.on && !c.waits && !out && (q.spark -= dt) < 0) { q.spark = 0.28; this.w.view?.glance?.(aim); }
    if (out) { this.said = { grade: out.grade, last: out.last, t: out.last ? 2.2 : 1.5 }; q.turn = 0.35; g.bus.emit('cut-grade', { grade: out.grade, i: was, n: c.lines.length, pos: seam }); if (out.last) { this.kept.delete(T.hit.id); return { f: q.f, more: worth(c.grades) }; } }
    return null;
  }
  // how much of the whole a second, at a middling hand: what the thing is and what the cutter can do
  rate(o) { const W = this.w, T = o.T, need = (T.spec.role === 'stone' && T.spec.loose ? 0.9 : 1.5) + 0.7 * Math.min(4, T.band) + 0.25 * Math.max(0, T.band - 4) + (T.spec.role === 'giant' ? 6 : Math.min(2, T.tall * 0.05)); return W.C.stat('cutter', 'speed', 1) * W.fed.cut * W.perk.cut * (1 + 0.25 * (W.band - T.band)) / need; }
  // the view comes round to where the line begins, by itself: at the start, and between two lines unless the hand is already on its way there
  _turn(dt, q, I) {
    if (q.turn <= 0 || q.c.done) return; q.turn -= dt; if (q.t > 0.5 && Math.abs(I.look[0]) + Math.abs(I.look[1]) > 0.003) { q.turn = 0; return; } const w = this.g.walker, u = w.up, v = w.view, p = q.c.at(), d = off(q.C, q.X, p[0], q.Y, p[1], q.N, 0).map((n, i) => n - q.eye[i]), h = d[0] * u.x + d[1] * u.y + d[2] * u.z, rx = v.y * u.z - v.z * u.y, ry = v.z * u.x - v.x * u.z, rz = v.x * u.y - v.y * u.x, f = d[0] * v.x + d[1] * v.y + d[2] * v.z, r = d[0] * rx + d[1] * ry + d[2] * rz, k = 1 - Math.exp(-dt * 12);
    TURN.copy(u); v.applyAxisAngle(TURN, -Math.atan2(r, f) * k); w.pitch += (Math.atan2(h, Math.hypot(f, r)) - w.pitch) * k;
  }
  // ---- what the screen says
  hud(s, dt) {
    s.cut = null; if (this.said && (this.said.t -= dt) <= 0) this.said = null; const g = this.g, q = this.zoom, T = q ? (q.o.dull ? null : q.o.T) : this.rest, m = this._m || (this._m = { pts: [] }), pad = g.input.last === 'pad'; if (g.scene || g.ui?.busy || (!T && !this.said?.last)) return; const c = T && this.kept.get(T.hit.id);
    m.said = this.said; m.live = !!q; m.n = c?.lines.length || 0; m.i = c?.i || 0; m.grades = c?.grades || []; m.fine = c?.fine ?? 1; m.on = !!c?.on; m.waits = !!c?.waits; m.begun = !!c && (c.s > 0 || c.i > 0); m.learn = (g.face._learnt?.().seam || 0) < 3; m.use = pad ? 'X' : 'E'; m.redo = pad ? 'left' : 'R'; m.pts.length = 0; s.cut = m; if (T) s.touch = null; if (!q || !c) return;
    s.mark = null; const L = c.line; m.k = c.s / L.len; m.a = clamp((g.eye.nk - 0.3) * 2.5, 0, 1); for (const p of L.pts) { const at = g.face.screen(off(q.C, q.X, p[0], q.Y, p[1], q.N, 0)); if (!at) { m.pts.length = 0; break; } m.pts.push([at.x, at.y]); } const h = c.at(), p = g.face.screen(off(q.C, q.X, h[0], q.Y, h[1], q.N, 0)); m.head = p && [p.x, p.y];
  }
}
