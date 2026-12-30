// The map of the suns, their systems and their worlds, in play: opens and closes space/chart.js, reads the hands for it,
// and says what stands beside the picture (ui/chart.js). The ground of a world is ui/map.js, opened from here and back.
//
//   map.open(depth, at)     depth: null what suits the place, 0 suns, 1 the system, 2 a globe; at: { body, seen: direction } to open over one place
//   map.keys(dt)            every frame while it is open          map.close()
//   map.known(world) -> { step 0..4, real }     the one place that says what one knows: steps as in game/atlas.js; real: its true surface may be seen
//   map.leave(to)           the one way to set off from here: a sun's number, an artefact (below 0), or a body of this system
import { fromBody } from '../universe/system.js';
import { keyOf } from '../space/surfaces.js';
import { north } from '../ui/map.js';
import { far, span } from '../ui/text.js';

const DOUBLE = 380, MOVED = 0.012, DEPTHS = ['Stars'], LOOKS = { counted: 'Looks barren.', hollow: 'Looks hollow.', harsh: 'Looks harsh.', living: 'Looks living.' };
export class StarMap {
  constructor(g, face) { this.g = g; this.face = face; this.c = { pan: [0, 0], turn: [0, 0], zoom: 0, hold: 0, pointer: [0, 0], near: 26 }; this.kn = { step: 0, real: false }; this.tags = []; this.pool = []; this.press = null; this.last = 0; this.view = { pick: null, tags: this.tags, crumbs: [], note: '', depth: 0, onFold: () => this.leave(this.what()), onCourse: () => this.mark(), onBack: () => this.close(), onArt: (i) => this.leave(-1 - i), onTag: (t) => this.take(t.p, t.body), onDepth: (d) => this.out(d) };
    // a finger: a short touch is a click
    let t = null; globalThis.addEventListener?.('pointerdown', (e) => { t = g.charting && e.pointerType === 'touch' && !e.target?.closest?.('button') ? [e.clientX, e.clientY, performance.now()] : null; }, true); globalThis.addEventListener?.('pointerup', (e) => { if (!t || e.pointerType !== 'touch' || !g.charting) return; if (Math.hypot(e.clientX - t[0], e.clientY - t[1]) < 10 && performance.now() - t[2] < 320) { g.input.pointer[0] = e.clientX; g.input.pointer[1] = e.clientY; this.tap = true; } t = null; }, true); }
  known(w) {
    const g = this.g, k = this.kn; k.step = g.atlas.step(w); k.real = g.atlas.clear(w); return k;
  }
  here() { const g = this.g; return g.sys?.p || (g.deep.nearD < 40 && g.deep.near) || g.deep.from; }
  open(depth = null, at = null) {
    const g = this.g, F = this.face; if (!g.chart) return; F.did('map'); const here = this.here(), folds = g.ledger.events.filter((e) => e.type === 'fold'), b = g.body; F.seen = new Set(Object.values(g.worlds).filter((m) => m.visits || m.seen).map((m) => m.sun)); if (g.sys) F.seen.add(here); g.charting = true; this.press = null; g.acts.zoom = false; g.input.unlock(); g.ui?.set({ touch: null, flight: null, ring: null, compass: null });
    g.chart.calm = !!(g.calm || g.ui?.calm); g.chart.wide(0.2); const d = depth ?? (g.sys ? 1 : 0);
    g.chart.open({ p: here, visited: F.seen, path: folds.length ? [folds[0].from, ...folds.map((e) => e.to)] : [here], reachOf: (p) => F.reachOf(p), dist: (p) => g.deep.distTo(p), here: !!g.sys, known: (w) => this.known(w), hint: (p) => g.hintOf?.(p) || null, now: () => g.sky.now(), depth: d, body: d > 1 ? keyOf((at?.body || b).world) : null, seen: at?.seen || null, again: depth === null }); g.bus.emit('ui-open', { name: 'chart' });
  }
  close() { const g = this.g; if (!g.charting) return; g.charting = false; g.chart.close(); g.ui?.set({ chart: null }); g.bus.emit('ui-close', { name: 'chart' }); }
  // what E would go to
  what() { const o = this.g.chart.out; return o.p ? (o.body && o.sys === this.g.sys?.p ? o.body : o.p) : 0; }
  leave(to) {
    const g = this.g; if (!to) return; const b = typeof to === 'object' && g.sys?.bodies.find((x) => x.id === to.id); if (typeof to === 'object' && !b) return; if (to === g.sys?.p) return;
    if (g.acts.ask) return g.acts.ask(b || to, 'map'); if (!b) return this.face.foldTo(to); this.close(); this.face.courseTo(b.world.n, 'world', g.sys.p, b.world.moonOf);
  }
  mark() { this.face.mark(this.g.chart.out.p); }
  take(p, body = null) { const C = this.g.chart; if (p !== C.sel.p || body !== C.sel.body) { this.g.ui?.pick(); C.choose(p, body); } else C.go(1); }
  out(d) { const C = this.g.chart; this.g.ui?.pick(); if (C.depth > d) { if (d === 0 && C.depth === 2) C.go(-1); C.go(-1); if (d === 0) C._to(24); } }

  keys(dt) {
    const g = this.g, C = g.chart, I = g.input, c = this.c, H = g.canvas.clientHeight || innerHeight, W = g.canvas.clientWidth || innerWidth, d = I.down, dx = I.all[0] / H, dy = I.all[1] / H, turn = !d.has('run'), X = I.ax, deep = C.deep, pad = I.last === 'pad', mx = (d.has('lft') ? 1 : 0) - (d.has('rgt') ? 1 : 0) - I.tm[0] - X[0], my = (d.has('fwd') ? 1 : 0) - (d.has('bwd') ? 1 : 0) + I.tm[1] - X[1];
    // among the suns one moves along the wall, near a world one goes round it
    c.pan[0] = (turn || deep ? 0 : dx) + (deep ? 0 : mx * dt * 0.7); c.pan[1] = (turn || deep ? 0 : dy) + (deep ? 0 : my * dt * 0.7); c.turn[0] = (turn || deep ? dx : 0) + X[2] * dt * 0.6 + (deep ? mx * dt * 0.55 : 0); c.turn[1] = (turn || deep ? dy : 0) + X[3] * dt * 0.6 + (deep ? my * dt * 0.45 : 0);
    c.zoom = I.all[2] * 0.8; c.hold = ((d.has('down') ? 1 : 0) - ((d.has('jump') && !pad) || d.has('fwdT') ? 1 : 0)) * dt * 5; const drag = Math.abs(dx) + Math.abs(dy); c.near = g.ui?.touchscreen ? 40 : 26; if (pad || !(I.pointer[0] || I.pointer[1])) c.pointer = null; else { c.pointer = c.pointer || [0, 0]; c.pointer[0] = I.pointer[0] / W; c.pointer[1] = I.pointer[1] / H; }
    // a click chooses the nearest thing, and it stays chosen. Another click on it, or a double one, goes in to it. A click on nothing lets go
    if (I.dragging) { if (this.press) this.press.far += drag; else this.press = { far: 0 }; } else if (this.press) { const far = this.press.far; this.press = null; if (far < MOVED && !I.locked) this.click(C.out.over); }
    const pan = c.pan; if (!pan[0] && !pan[1]) c.pan = null; const o = C.update(dt, c); c.pan = pan; this.face.picked = o; if (this.tap) { this.tap = false; this.click(o.over); } if (o.ground) { o.ground = false; this.ground(o.body); }
    if (pad && I.raw('jump')) C.go(1); if (I.raw('map') && C.depth) { C.go(-1); return this.say(W, H); } if (I.raw('esc') || I.raw('back') || I.raw('map')) return this.close(); if (I.raw('use') && o.p) return this.leave(this.what()); for (let i = 0; i < 3; i++) if (I.raw(`n${i}`) && g.guild) return this.leave(-1 - i);
    if (pad && I.raw('ring') && g.guild) return this.leave(-1 - this.face._arts(W, H).reduce((a, b) => (b.far < a.far ? b : a)).i); if (I.raw('sit')) this.mark(); this.say(W, H);
  }
  click(v) { const C = this.g.chart, now = performance.now(), twice = now - this.last < DOUBLE; this.last = twice ? 0 : now; if (twice && C.sel.p) return void C.go(1); if (v.p) this.take(v.p, v.body); else if (C.depth === 0) C.choose(0); else if (C.depth === 1) C.choose(C.sel.p, null); }
  // from the globe on into its ground, where there is a map of it: the same middle, and north up
  ground(body) {
    const g = this.g, b = g.body, C = g.chart; if (!body || !b || keyOf(b.world) !== keyOf(body.world) || C.leaving) return; const c = C.under(); C.leaving = true;
    C.cut = { t: 0, done: false, f: () => { C.leaving = false; this.close(); this.face.openMap({ c, n: north(c), z: 2 }); } };
  }
  // and back: the globe over the middle of the map
  globe(c) { const g = this.g, b = g.body; this.open(b ? 2 : null, b && c ? { body: b, seen: fromBody(b, c, g.sky.now()) } : null); }

  // ---- what is written over the picture
  tag(i) { return this.pool[i] || (this.pool[i] = { kind: '', name: '', sub: '', p: 0, body: null, x: 0, y: 0, r: 0, rim: false, on: false, tone: 0 }); }
  say(W, H) {
    const g = this.g, C = g.chart, D = C.dive, o = C.out, v = this.view, T = this.tags, u = C.u; let n = 0; T.length = 0; const add = (kind, name, sub, p, body, a, rim = false, on = false) => { const t = this.tag(n++); t.kind = kind; t.name = name; t.sub = sub; t.p = p; t.body = body; t.x = a[0] * (rim ? 1 : W); t.y = a[1] * (rim ? 1 : H); t.r = (a[2] || 0) * H; t.rim = rim; t.on = on; T.push(t); };
    const inside = (a) => a && a[0] > 0.01 && a[0] < 0.99 && a[1] > 0.01 && a[1] < 0.95;
    if (D.S && C.k > 0.6) {
      const S = D.shown, sel = C.sel.body; for (let pass = 0; pass < 3; pass++) for (const { body: b } of S) { const k = b === sel ? 0 : b.parent ? 2 : 1; if (k !== pass || (k === 2 && u < 0.25 && o.over.body !== b)) continue; const a = C.place(b); if (inside(a) && !this._behind(b, a)) (b !== sel || u < 0.45) && add(b.parent ? 'moon' : 'world', b.world.name, '', D.p, b, a, false, b === sel); }
      if (g.sys?.p === D.p || g.deep.on) { const w = g.deep.where(this._w || (this._w = [0, 0, 0])), a = C.spot(w); if (inside(a) && !this._hides(w, a)) add('you', 'You', '', 0, null, a); }
      if (u < 0.35) for (const x of D.near5) { const a = C.spot(x.at), on = inside(a) && (W < H ? a[1] < 0.64 : a[0] < 0.94) && a[1] < 0.88; add('star', this.name(x.p), `~${Math.max(1, Math.round(x.d))} ly`, x.p, null, on ? a : C.spot(x.at, true), !on, false); T[T.length - 1].tone = x.p > 2 ? ((x.p % 16) - 1) >> 1 : 0; }
    } else if (!D.S && o.over.p && o.over.p !== C.sel.p && C.sel.p && !((o.over.x - o.x) * W > -40 && (o.over.x - o.x) * W < 300 && Math.abs((o.over.y - o.y) * H - 30) < 70)) { add('star', this.name(o.over.p), '', o.over.p, null, [o.over.x, o.over.y]); T[0].tone = o.over.p % 16 >> 1; }
    v.depth = o.depth; v.deep = C.k > 0.5; const R = v.crumbs; R.length = 0; R.push(DEPTHS[0]); if (D.S && C.deep) { R.push(this.name(D.p)); if (o.depth === 2 && C.sel.body) R.push(C.sel.body.world.name); }
    v.note = o.faint < 2.6 ? 'Too faint to see the ground' : o.depth === 1 && C.k > 0.8 ? 'Sizes not to scale' : ''; v.pick = o.p ? (v.deep ? this.beside(o, W, H) : this.plain(this.face.sunInfo(o, W, H))) : null; v.arts = v.deep || C.deep ? [] : this.face._arts(W, H); g.ui?.set({ chart: v });
  }
  plain(i) { i.side = false; i.body = i.lines = null; return i; }
  name(p) { return this.g.deep.name(p); }
  // behind the globe in the middle?
  _behind(b, a) { const C = this.g.chart, s = C.sel.body; if (!s || s === b || C.u < 0.5) return false; const c = C.place(s), H = 1 / C.cam.aspect; return !!c && Math.hypot(a[0] - c[0], (a[1] - c[1]) * H) < c[2] * H && this._far(b.pos) > this._far(s.pos); }
  _far(p) { const E = this.g.chart.dive.stage.eye; return Math.hypot(p[0] - E[0], p[1] - E[1], p[2] - E[2]); }
  _hides(w, a) { const C = this.g.chart, D = C.dive, s = C.sel.body; if (!s || C.u < 0.5) return false; const c = C.place(s), H = 1 / C.cam.aspect, l = [w[0] - D.at[0], w[1] - D.at[1], w[2] - D.at[2]]; return !!c && Math.hypot(a[0] - c[0], (a[1] - c[1]) * H) < c[2] * H && this._far([l[0] * 2e7, -l[2] * 2e7, l[1] * 2e7]) > this._far(s.pos); }
  // one star or world in words, at the side. Only what one knows
  beside(o, W, H) {
    const g = this.g, i = this.face.sunInfo(o, W, H), b = o.body, D = g.chart.dive; i.side = true; i.body = null; i.lines = null; if (o.sys !== o.p) return i; const x = i.body = b ? this._b || (this._b = {}) : null; if (b) {
      const k = this.known(b.world), at = o.sys === g.sys?.p; x.name = b.world.name; x.of = b.parent ? `A moon of ${b.parent.world.name}` : `A world of ${i.sun.name}`; x.say = k.step >= 3 ? 'You have landed here.' : k.step === 2 ? 'Scanned.' : k.real ? 'Seen from the window.' : k.step === 1 && LOOKS[b.world.family] ? LOOKS[b.world.family] : 'Not known.'; x.known = k.real; const l = at && g.deep.local(), m = l ? Math.max(0, Math.hypot(l[0] - b.pos[0], l[1] - b.pos[1], l[2] - b.pos[2]) - (k.real ? b.world.radius : 0)) : 0; x.far = at ? (g.body && keyOf(g.body.world) === keyOf(b.world) ? 'You are here.' : `${far(m)} away`) : `${span(o.dist)} away`; x.go = at;
    } else { const S = D.shown, p = S.filter((q) => !q.body.parent).length, m = S.length - p, some = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`; i.lines = S.length ? [`${some(p, 'world')}${m ? `, ${some(m, 'moon')}` : ''}`] : ['Its worlds are not known.']; }
    return i;
  }
}
