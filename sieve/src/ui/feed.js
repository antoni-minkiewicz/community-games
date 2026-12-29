// What one gathers, as it comes: small rows that slide in at the right, one after another, the newest lowest: the thing itself, its name, how many.
// More of the same adds to the row that is still there. The things are drawn by gfx/showcase.js (ui.show), as sharp as the screen is.
// A material also tells its type, how rare it is, how many one has now and all it is good at; met for the first time, in words and for longer. What is on
// the search list says so.
//   feed.put({ key, item, name, sub, n, good, told, first, now, help, full })      good: sub in the colour of good news      feed.update(dt)
//     told: it is a material      now: how many there are now      help, full: what it is for by the search list, and is that enough
import { el, clear } from './dom.js';
import { cap } from './text.js';
import { pieceOf } from '../craft/pieces.js';
import { propMark } from './signs.js';
import { typeTag, rareTag } from './shelf.js';
import { typeOf } from '../craft/types.js';
import { PROPS, propsOf, word } from '../craft/matter.js';

const HIGH = 30, STAY = 4.6, LONG = 8, GAP = 0.13, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class Feed {
  constructor(ui) { this.ui = ui; this.root = el('div', 'feed', ui.root); this.root.setAttribute('role', 'log'); this.L = []; this.q = []; this.t = 0; }
  put(o) { const k = o.key, r = this.L.find((x) => x.key === k && x.t < x.stay) || this.q.find((x) => x.key === k); if (r) { if (o.n) { r.n = (r.n || 0) + o.n; } if (o.sub) { r.sub = o.sub; r.good = o.good; } r.item = o.item || r.item; r.now = o.now; r.help = o.help; r.full = o.full; r.first = r.first || o.first; r.bump = 1; if (r.e) { r.t = Math.min(r.t, 0.4); this._words(r); } return; } this.q.push({ ...o, stay: o.first && o.told ? LONG : STAY, t: 0, x: 1, y: 0, bump: 0.6, spin: 0 }); if (this.q.length > 24) this.q.shift(); }
  clear() { for (const r of this.L) r.e.remove(); this.L = []; this.q = []; }
  _words(r) { r.nameE.textContent = cap(r.name || ''); r.subE.textContent = cap(r.sub || ''); r.subE.hidden = !r.sub; r.subE.className = r.good ? 'good' : ''; r.numE.textContent = r.n ? `+${r.n}` : ''; if (r.told) this._told(r); r.h = Math.max(HIGH, Math.ceil(r.e.offsetHeight / this.ui.u)); }
  _told(r) {
    const b = clear(r.more), P = propsOf(r.item), m = el('div', 'fmeta', b); if (r.first) el('span', 'fnew', m, 'New'); typeTag(m, typeOf(r.item)); rareTag(m, r.item); const S = el('div', `fstats ${r.first ? 'words' : ''}`, b); for (const p of PROPS.filter((q) => P[q] > 0).sort((x, y) => P[y] - P[x])) { const q = el('span', '', S); q.append(propMark(p)); if (r.first) el('i', '', q, cap(word(p))); el('b', '', q, String(P[p])); }
    r.nowE.textContent = r.now > r.n ? `${r.now} now` : ''; if (r.help) el('div', `fhelp ${r.full ? 'good' : ''}`, b, `${r.full ? '\u2713 ' : ''}${cap(r.help)}`);
  }
  update(dt) {
    const ui = this.ui, away = ui.busy || !!ui.state.chart || ui.tally.on; if (this._a !== away) { this._a = away; this.root.classList.toggle('away', away); } if (away && ui.tally.on) { if (this.L.length || this.q.length) this.clear(); return; }
    const high = (ui.hud?.seek?.high || 0) + (ui.hud?.plansign?.cv._on ? 92 : 0), glass = ui.touchscreen, W = ui.W, most = glass ? (ui.tall ? 3 : 2) : high > 60 ? 3 : 5, foot = glass ? (ui.tall ? ui.H * 0.4 : Math.ceil(170 / ui.u)) : Math.max(Math.round(ui.H * 0.2), high + 12), wide = W < 560 || ui.tall ? 150 : 190, side = glass && !ui.tall, right = side ? Math.ceil(126 / ui.u) : 8; this.t -= dt;      // on a phone lying down it stands beside the round buttons, and comes and goes in place
    if (this.q.length && this.t <= 0 && !away) { const r = this.q.shift(); r.e = el('div', 'frow', this.root); r.e.style.width = `calc(var(--u) * ${wide})`; el('i', '', r.e); const w = el('span', 'fw', r.e); r.nameE = el('b', '', w); r.subE = el('em', '', w); r.more = el('div', 'fmore', w); const c = el('span', 'fcount', r.e); r.numE = el('u', '', c); r.nowE = el('em', '', c); if (r.told) r.e.classList.add('told'); this._words(r); this.L.push(r); this.t = GAP; if (this.L.length > most) { const o = this.L.find((x) => x.t < x.stay); if (o) o.t = o.stay; } ui.bus.emit('gained', { n: this.L.length }); }
    let at = 0; for (let i = this.L.length - 1; i >= 0; i--) {
      const r = this.L[i]; if (!away) r.t += dt; const out = r.t > r.stay, H = r.h || HIGH, big = r.told ? 1.25 : 1; r.x = ease(r.x, out ? 1.15 : 0, out ? 9 : 13, dt); r.y = r.placed ? ease(r.y, at, 14, dt) : at; r.placed = true; r.bump = Math.max(0, r.bump - dt * 3.2); r.spin += dt * (0.9 + r.bump * 5); if (!out) at += H + 3; if (out && r.x > 1.05) { r.e.remove(); this.L.splice(i, 1); continue; }
      const x = W - right - wide + r.x * (side ? 26 : wide + 14), see = side ? Math.max(0, 1 - r.x) : 1, y = ui.H - foot - H - r.y; r.e.style.transform = `translate(calc(var(--u) * ${x.toFixed(2)}), calc(var(--u) * ${y.toFixed(2)}))`; r.e.style.setProperty('--b', r.bump.toFixed(2)); if (side) r.e.style.opacity = see.toFixed(2); if (!away) ui.show?.plate(ui.left + x * ui.u, y * ui.u, wide * ui.u, H * ui.u, 0.72 * see); if (r.item && !away) ui.show?.put(pieceOf(r.item), { x: ui.left + (x + 17 * big + 1) * ui.u, y: (y + H / 2) * ui.u, size: (34 * big + r.bump * 9) * ui.u, spin: r.spin, hot: r.bump * 0.6, a: see });
    }
  }
}
