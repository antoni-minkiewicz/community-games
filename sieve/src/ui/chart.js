// Words over the chart of suns (the suns themselves are drawn by the game).
// state.chart: { pick: null | { x, y (CSS pixels), sun:{ name, tone, worlds:[{ name, visited, n }] | null }, dist, reachable, why, visited, course, here },
//                tags: [{ kind: 'world'|'moon'|'star'|'you', name, sub, x, y (CSS pixels, or with rim a direction from the middle), r, rim, on, tone, p, body }],
//                crumbs: [names of the depths one is in], depth, deep: inside a system, note: a line at the foot, onTag(tag), onDepth(i),
//                onCourse(), onFold(), onBack() }        the same choices are said on the bus: chart-course chart-fold chart-back
import { el, clear, button, key } from './dom.js';
import { natureMark } from './glyph.js';
import { NAME, TINT } from '../essence/tones.js';
import { shift, toHex } from '../core/color.js';
import { span } from './text.js';
import { clamp } from '../core/math.js';
import { signIcon } from './guild.js';

const an = (w) => `${/^[AEIOU]/.test(w) ? 'an' : 'a'} ${w}`;
export class ChartLabels {
  constructor(hud) { this.hud = hud; this.ui = hud.ui; this.root = el('div', 'chart', hud.root); this.tie = el('i', 'tie', this.root); this.card = el('div', 'ccard', this.root); this.foot = el('footer', 'foot', this.root); this.where = el('div', 'cwhere', this.root); this.note = el('div', 'cnote', this.root); this.note.setAttribute('aria-live', 'polite'); this.T = []; this.k = null; }
  _act(name) { const s = this.ui.state.chart; if (!s) return; this.ui.pick(); this.ui.bus.emit(`chart-${name}`, { pick: s.pick }); s[{ course: 'onCourse', fold: 'onFold', back: 'onBack' }[name]]?.(s.pick); }
  resize() { this.k = null; this.fk = null; this.wk = null; for (const e of this.T) e._k = null; }
  // the artefacts: a sign and a name each where they hang, and a short list, since they mostly hang behind one's back. A press or its number goes there
  arts(L) {
    const u = this.ui.u, face = (e, a) => { if (a.sign === null || a.sign === undefined) el('i', 'gfree', e); else e.append(signIcon(a.sign, a.tint, 2)); }, k = JSON.stringify(L.map((a) => [a.name, a.sign, a.tint, Math.round(a.far)])) + this.ui.touchscreen + (this.ui.input?.last === 'pad'), pad = this.ui.input?.last === 'pad', near = L.reduce((a, b) => (!a || b.far < a.far ? b : a), null);
    if (k !== this.ak) { this.ak = k; if (!this.AL) this.AL = el('div', 'carts', this.root); clear(this.AL); for (const e of this.A || []) e.remove(); this.A = L.map((a) => { const e = el('div', 'cart', this.root); face(e, a); el('span', '', e, a.name); return e; }); for (const a of L) { const b = button(this.AL, '', null, () => { this.ui.pick(); this.ui.state.chart?.onArt?.(a.i); }); b.tabIndex = -1; if (pad ? a === near : !this.ui.touchscreen) key(b, pad ? 'Y' : String(a.i + 1)); face(b, a); el('span', '', b, a.name); el('i', '', b, span(a.far)); } }
    L.forEach((a, i) => { const e = this.A[i]; e.hidden = !a.see; if (a.see) e.style.transform = `translate(${Math.round(a.x / u - 7) * u}px,${Math.round(a.y / u - 7) * u}px)`; });
  }
  update(dt, s) {
    const on = !!s; if (on !== this.on) { this.on = on; this.root.classList.toggle('on', on); } if (!s) return; const p = s.pick, ts = this.ui.touchscreen, pad = this.ui.input?.last === 'pad', fk = `${pad}|${!!p}|${p?.reachable}|${p?.here}|${p?.course}|${ts}|${s.depth}|${!!p?.body}|${p?.body?.go}`;
    if (fk !== this.fk) {
      this.fk = fk; clear(this.foot); const hint = (k, t, act) => { const b = button(this.foot, 'hint', null, act); b.tabIndex = -1; if (!act) b.disabled = true; if (!act && ts) { b.remove(); return; } key(b, k); el('span', '', b, t); };
      if (ts) { /* the round buttons say it */ } else if (pad) { if (p && !p.here) { hint('X', 'go there'); hint('R3', p.course ? 'unmark it' : 'mark it for later'); } hint('Left', 'move'); hint('Right', 'turn'); hint('RT', 'nearer'); hint('LT', 'further'); hint('B', 'back'); } else {
      if (p && (!p.here || p.body)) { hint('E', p.body?.go ? 'fly there' : 'go there', () => this._act('fold')); if (!p.here) hint('C', p.course ? 'unmark it' : 'mark it for later', () => this._act('course')); } hint('Mouse', 'turn'); if (!s.depth) hint('W A S D', 'move'); hint('Space', 'nearer'); hint('X', 'further'); if (s.depth) hint('M', s.depth > 1 ? 'the system' : 'the stars', () => s.onDepth?.(s.depth - 1)); hint('Q', 'back', () => this._act('back')); }
    }
    this.arts(s.arts || []); this.AL?.classList.toggle('off', !s.arts?.length); this._where(s); this._tags(s.tags || [], s);
    this.card.classList.toggle('on', !!p); this.tie.classList.toggle('on', !!p); if (!p) return;
    this.card.classList.toggle('side', !!p.side); this.tie.classList.toggle('on', !p.side); if (p.side) { this.k = null; this._beside(p); return; } this.sk = null;
    const k = `${p.sun.name}|${p.reachable}|${p.visited}|${p.course}|${p.why}|${Math.round(p.dist)}`; if (k !== this.k) {
      this.k = k; const c = clear(this.card); const h = el('div', 'cname', c); el('span', '', h, p.sun.name); const n = el('div', 'cof', c); n.append(natureMark(p.sun.tone, 9)); el('span', '', n, `${an(NAME[p.sun.tone])} sun${p.here ? ', here' : `, ${span(p.dist)} away`}`);
      if (p.sun.worlds?.length) { const w = el('div', 'cworlds', c); p.sun.worlds.slice(0, 6).forEach((x) => { const r = el('div', x.visited ? 'been' : '', w); el('i', '', r); el('span', '', r, x.name || 'a world'); }); } else if (!p.visited) el('div', 'cdim', c, 'Nobody aboard has been here.');
      if (!p.here) el('div', p.reachable ? 'cyes' : 'cdim', c, `About ${Math.max(5, Math.round((p.eta || 5) / 5) * 5)} seconds from here.`); if (p.course) el('div', 'cyes', c, 'Marked.');
      this.cw = Math.ceil(c.offsetWidth / this.ui.u); this.ch = Math.ceil(c.offsetHeight / this.ui.u);
    }
    const u = this.ui.u, W = this.ui.W, H = this.ui.H, x = p.x / u, y = p.y / u, right = x + 26 + this.cw < W - 12, tx = Math.round(clamp(right ? x + 26 : x - 26 - this.cw, 12, W - this.cw - 12)), ty = Math.round(clamp(y - 8, 14, H - this.ch - 34)); this.card.style.transform = `translate(${tx * u}px,${ty * u}px)`;
    this.tie.style.transform = `translate(${Math.round(right ? x + 8 : x - 21) * u}px,${Math.round(y) * u}px)`;
  }  // in a system: what is chosen, at the side, where its panel will be
  _beside(p) {
    const b = p.body, k = `${p.sun.name}|${b?.name}|${b?.say}|${b?.far}|${p.visited}|${p.course}|${p.lines?.join()}|${Math.round(p.dist * 10)}`; if (k === this.sk) return; this.sk = k; const c = clear(this.card); c.style.transform = ''; const h = el('div', 'cname', c); el('span', '', h, b ? b.name : p.sun.name);
    if (b) { el('div', '', c, b.of); el('div', b.known ? '' : 'cdim', c, b.say); el('div', 'cdim', c, b.far); return; }
    const n = el('div', 'cof', c); n.append(natureMark(p.sun.tone, 9)); el('span', '', n, `${an(NAME[p.sun.tone])} sun`); el('div', 'cdim', c, p.here ? 'You are here.' : `${span(p.dist)} away`); for (const l of p.lines || []) el('div', '', c, l); if (!p.visited) el('div', 'cdim', c, 'Nobody aboard has been here.'); if (p.course) el('div', 'cyes', c, 'Marked.');
  }
  _where(s) {
    const L = s.crumbs || [], k = L.join('|'); if (k !== this.wk) { this.wk = k; clear(this.where); L.forEach((w, i) => { if (i) el('i', '', this.where, '>'); const b = button(this.where, i === L.length - 1 ? 'now' : '', w, () => this.ui.state.chart?.onDepth?.(i)); b.tabIndex = -1; b.disabled = i === L.length - 1; }); }
    if (s.note !== this.nk) { this.nk = s.note; if (s.note) this.note.textContent = s.note; this.note.classList.toggle('on', !!s.note); }
  }
  // names, each where its thing is; where two would lie on each other the later one waits. The nearest stars stand at the rim, on the side where they are
  _tags(L, s) {
    const u = this.ui.u, W = this.ui.W, H = this.ui.H, T = this.T, R = this.R || (this.R = []), tall = this.ui.tall, x0 = 20, x1 = W - 20, y0 = 34, y1 = tall ? H * 0.68 : H - 62; let n = 0, c = 0; if (s.pick?.side) { const q = this.box || (this.box = [0, 0, 0, 0]); q[0] = this.card.offsetLeft / u; q[1] = this.card.offsetTop / u; q[2] = this.card.offsetWidth / u; q[3] = this.card.offsetHeight / u; R[c++] = q; }
    for (const t of L) {
      if (n >= 40) break; let e = T[n]; if (!e) { e = T[n] = button(this.root, 'ctag', null, () => { const q = e._t; if (q && q.kind !== 'you') this.ui.state.chart?.onTag?.(q); }); e.tabIndex = -1; e._i = el('i', '', e); e._s = el('small', '', e); e._n = el('span', '', e); } n++;
      const k = `${t.kind}|${t.name}|${t.sub}|${t.on}|${t.tone}`; e._t = t; if (e._k !== k) { e._k = k; e.className = `b ctag ${t.kind}${t.on ? ' sel' : ''}`; e._n.textContent = t.name; e._s.textContent = t.sub; e._i.style.background = t.kind === 'star' ? toHex(shift(TINT[t.tone] || TINT[0], { l: 0.12 })) : ''; e._w = Math.ceil(e.offsetWidth / u); }
      const w = e._w, h = 13; let x, y; if (t.rim) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ex = (x1 - x0) / 2 - 2, ey = (y1 - y0) / 2, m = Math.min(ex / Math.max(1e-3, Math.abs(t.x)), ey / Math.max(1e-3, Math.abs(t.y))); x = cx + t.x * m; y = cy + t.y * m - h / 2; x = clamp(t.x > 0.2 ? x - w : t.x < -0.2 ? x : x - w / 2, x0, x1 - w); y = clamp(y, y0, y1 - h); } else { const r = t.r / u; x = t.x / u + Math.min(r * 0.74, 60) + 6; y = t.y / u - Math.min(r * 0.74, 60) - 10; if (t.on && r > 40) { x = t.x / u - w / 2; y = t.y / u + r + 7; } if (t.kind === 'star') { x = t.x / u + 8; y = t.y / u - 6; } if (x + w > W - 6) x = t.x / u - w - 8; if (tall ? y > y1 : false) y = y1; }
      let ok = true; for (let go = 0; go < 6; go++) { ok = true; for (let i = 0; i < c; i++) { const q = R[i]; if (x < q[0] + q[2] + 4 && x + w + 4 > q[0] && y < q[1] + q[3] && y + h > q[1]) { ok = false; if (t.rim || t.kind === 'star') y = y > (y0 + y1) / 2 ? q[1] - h - 1 : q[1] + q[3] + 1; break; } } if (ok || !(t.rim || t.kind === 'star')) break; }
      e.classList.toggle('on', ok); if (!ok) continue; const q = R[c] && R[c] !== this.box ? R[c] : (R[c] = [0, 0, 0, h]); c++; q[0] = x; q[1] = y; q[2] = w; e.style.transform = `translate(${Math.round(x * u)}px,${Math.round(y * u)}px)`;
    }
    for (; n < T.length; n++) T[n].classList.remove('on');
  }
}
