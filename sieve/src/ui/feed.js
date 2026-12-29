// What one gathers, as it comes: small rows in the lower right corner, one after another, the newest lowest: its name, how many, and the thing itself in a round glass.
// More of the same adds to the row that is still there. The things are drawn by gfx/showcase.js (ui.show), as sharp as the screen is.
// A material also tells its type, how rare it is, how many one has now and all it is good at; met for the first time, in words and for longer. What is on
// the search list says so.
//   feed.put({ key, item, name, sub, n, good, told, first, now, help, full })      good: sub in the colour of good news      feed.update(dt)
//     told: it is a material      now: how many there are now      help, full: what it is for by the search list, and is that enough
import { el, clear } from './dom.js';
import { cap } from './text.js';
import { pieceOf } from '../craft/pieces.js';
import { upOf } from '../craft/refine.js';
import { coloursOf, lighter } from './icons.js';
import { propMark } from './signs.js';
import { typeTag, rareTag } from './shelf.js';
import { typeOf } from '../craft/types.js';
import { PROPS, propsOf, word } from '../craft/matter.js';

const HIGH = 26, STAY = 4.6, LONG = 8, GAP = 0.13, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tintOf = (it) => { let c = it?.shot?.tint || it?.tint; if (!c && it) try { c = coloursOf(it).a; } catch { c = null; } c = lighter(c || [0.5, 0.6, 0.6]); const m = Math.max(...c, 1e-3); return c.map((v) => Math.min(1, v / m * 0.62 + 0.14)); };
export class Feed {
  constructor(ui) { this.ui = ui; this.root = el('div', 'feed', ui.root); this.root.setAttribute('role', 'log'); this.L = []; this.q = []; this.t = 0; }
  put(o) { const k = o.key, r = this.L.find((x) => x.key === k && x.t < x.stay) || this.q.find((x) => x.key === k); if (r) { if (o.n) { r.n = (r.n || 0) + o.n; } if (o.sub) { r.sub = o.sub; r.good = o.good; } r.item = o.item || r.item; r.now = o.now; r.help = o.help; r.full = o.full; r.first = r.first || o.first; r.bump = 1; if (r.e) { r.t = Math.min(r.t, 0.4); this._words(r); } return; } this.q.push({ ...o, stay: o.first && o.told ? LONG : STAY, t: 0, x: 1, y: 0, bump: 0.6, spin: 0 }); if (this.q.length > 24) this.q.shift(); }
  clear() { for (const r of this.L) r.e.remove(); this.L = []; this.q = []; }
  _words(r) { r.nameE.textContent = cap(r.name || ''); r.subE.textContent = cap(r.sub || ''); r.subE.hidden = !r.sub; r.subE.className = r.good ? 'good' : ''; r.numE.textContent = r.n ? `+${r.n}` : ''; if (r.told) this._told(r); r.h = Math.max(HIGH, Math.ceil(r.e.offsetHeight / this.ui.u)); r.wide = Math.ceil(r.e.offsetWidth / this.ui.u); }
  _told(r) {
    const b = clear(r.more), P = propsOf(r.item), m = el('div', 'fmeta', b); if (r.first) el('span', 'fnew', m, 'New'); typeTag(m, typeOf(r.item)); rareTag(m, r.item); const S = el('div', `fstats ${r.first ? 'words' : ''}`, b); for (const p of PROPS.filter((q) => P[q] > 0).sort((x, y) => P[y] - P[x])) { const q = el('span', '', S); q.append(propMark(p)); if (r.first) el('i', '', q, cap(word(p))); el('b', '', q, String(P[p])); }
    r.nowE.textContent = r.now > r.n ? `${r.now} now` : ''; if (r.help) el('div', `fhelp ${r.full ? 'good' : ''}`, b, `${r.full ? '\u2713 ' : ''}${cap(r.help)}`);
  }
  update(dt) {
    const ui = this.ui, away = ui.busy || !!ui.state.chart || ui.tally.on; if (this._a !== away) { this._a = away; this.root.classList.toggle('away', away); } if (away && ui.tally.on) { if (this.L.length || this.q.length) this.clear(); return; }
    const high = (ui.hud?.seek?.high || 0) + (ui.hud?.planask?.high || 0), glass = ui.touchscreen, side = glass && !ui.tall, most = glass ? (ui.tall ? 3 : 2) : high > 60 ? 3 : 5, foot = side ? Math.ceil(170 / ui.u) : glass ? ui.H * 0.4 : 12 + high, right = side ? Math.ceil(126 / ui.u) : 12; this.t -= dt;      // on a phone lying down it stands beside the round buttons
    if (this.q.length && this.t <= 0 && !away) { const r = this.q.shift(); r.e = el('div', `frow ${r.told ? 'told' : ''}`, this.root); const w = el('span', 'fw', r.e), h = el('span', 'fhead', w); r.nameE = el('b', '', h); r.numE = el('u', '', h); r.nowE = el('em', '', h); r.subE = el('em', '', w); r.more = el('div', 'fmore', w); r.tint = tintOf(r.item); this._words(r); this.L.push(r); this.t = GAP; if (this.L.length > most) { const o = this.L.find((x) => x.t < x.stay); if (o) o.t = o.stay; } ui.bus.emit('gained', { n: this.L.length }); }
    let at = 0; for (let i = this.L.length - 1; i >= 0; i--) {
      const r = this.L[i]; if (!away) r.t += dt; const out = r.t > r.stay, H = r.h || HIGH; r.x = ease(r.x, out ? 1.1 : 0, out ? 7 : 12, dt); r.y = r.placed ? ease(r.y, at, 14, dt) : at; r.placed = true; r.bump = Math.max(0, r.bump - dt * 2.6); r.spin += dt * (0.9 + r.bump * 5); if (!out) at += H + 3; if (out && r.x > 1.02) { r.e.remove(); this.L.splice(i, 1); continue; }
      const u = ui.u, end = ui.W - right + r.x * 30, y = ui.H - foot - H - r.y, see = Math.max(0, 1 - r.x), wide = r.told ? HIGH * 1.6 : r.wide + 30, top = y + (H - HIGH) / 2; r.e.style.transform = `translate(calc(var(--u) * ${(end - r.wide).toFixed(2)}), calc(var(--u) * ${y.toFixed(2)}))`; r.e.style.opacity = see.toFixed(2); r.numE.style.transform = r.bump > 0 ? `scale(${(1 + r.bump * r.bump * 0.3).toFixed(3)})` : ''; if (away) continue;
      ui.show?.plate(ui.left + (end - wide) * u, top * u, wide * u, HIGH * u, see, r.tint, r.bump); if (r.item) ui.show?.put(pieceOf(r.item), { up: upOf(r.item), x: ui.left + (end - HIGH / 2) * u, y: (top + HIGH / 2) * u, size: (25 + r.bump * 7) * u, spin: r.spin, hot: r.bump * 0.6, a: see });
    }
  }
}
