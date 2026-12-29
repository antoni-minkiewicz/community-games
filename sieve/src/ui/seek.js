// The search list while one is out: in the lower right corner, or under the goal on a phone. Every thing one wants to make with the parts it still lacks,
// each with how much there is of it and what to look for, and the single materials one has put there. After a scan it says how far off the nearest is.
//   state.seek: null | { open, rows: [{ key, head, name, have, n, done, look, near, tint }], ready: [heads] }      game/work.js _seek
//   high: how much room it takes at the foot of the screen, in interface pixels (feed.js and the sign of what can be built stand above it)
import { el, clear, key } from './dom.js';
import { cap } from './text.js';
import { fade } from './signs.js';
import { PLANS } from '../craft/plans.js';

const PHONE = 3;
export class SeekList {
  constructor(hud) { this.hud = hud; this.root = el('div', 'seek', hud.root); this.root.setAttribute('role', 'status'); this.root.addEventListener('pointerdown', () => hud.ui.bus.emit('seek-press', {})); this.k = ''; this.high = 0; }
  update(s) {
    const { ui } = this.hud, on = !!s?.open && s.rows.length > 0, glass = ui.touchscreen; fade(this.root, on); if (!on) { this._room(0); this.k = ''; return; }
    const pad = ui.input?.last === 'pad', k = `${s.rows.map((r) => [r.key, r.have, r.n, r.done, r.look, r.near].join()).join('|')}|${s.ready}|${glass}|${pad}|${ui.W}|${ui.H}`; if (k !== this.k) { this.k = k; this._draw(s, glass, pad); this.tall = Math.ceil(this.root.offsetHeight / ui.u); }
    // on a phone held upright, what is said stands above it
    if (glass) { const g = this.hud.goal.root, note = this.hud.note, y = Math.max(g._on ? g.offsetTop + g.offsetHeight + 8 * ui.u : 18 * ui.u, ui.tall ? note.offsetTop + 26 * ui.u : 0); if (y !== this.y) { this.y = y; this.root.style.top = `${y}px`; } } else if (this.y) { this.y = 0; this.root.style.top = ''; } this._room(glass ? 0 : this.tall + 6);
  }
  _room(n) { if (n === this.high) return; this.high = n; this.hud.root.style.setProperty('--seek', `calc(var(--u) * ${n})`); }
  _draw(s, glass, pad) {
    const r = clear(this.root); let head = null; const todo = s.rows.filter((x) => !x.done), L = glass ? todo.slice(0, PHONE) : s.rows, h = el('div', 'seekhead', r); el('span', '', h, 'Looking for'); const q = el('span', 'seekkey', h); key(q, glass ? 'tap' : pad ? 'LB + Y' : 'O'); el('span', '', q, 'hide');
    for (const x of L) {
      if (x.head !== head) { head = x.head; if (head) { const t = el('div', `seekthing ${s.ready.includes(head) ? 'good' : ''}`, r); el('span', '', t, cap(head)); if (s.ready.includes(head)) el('span', '', t, 'ready to make'); } }
      const q = el('div', `seekrow ${x.done ? 'done' : ''} ${x.head ? '' : 'alone'}`, r); el('b', '', q, cap(x.name)); el('u', '', q, x.done ? '\u2713' : x.n ? `${x.have} / ${x.n}` : `have ${x.have}`); if (!x.done && x.look) el('span', '', q, cap(x.look)); if (!x.done && x.near) el('em', '', q, x.near);
    }
    if (glass && todo.length > PHONE) el('div', 'seekmore', r, `and ${todo.length - PHONE} more`); if (glass && !todo.length) el('div', 'seekthing good', r, 'You have it all. Go to the workshop');
  }
}
// What to make next, in one small line in the corner, and under it the key that tells what it still wants. s: null | { plan, ready, owned, a }
export class PlanAsk {
  constructor(hud) { this.hud = hud; this.root = el('div', 'planname', hud.root); this.root.setAttribute('role', 'status'); this.what = el('div', '', this.root); this.ask = el('div', 'planask', this.root); this.root.addEventListener('pointerdown', () => hud.ui.bus.emit('seek-press', {})); this.k = ''; }
  get high() { return this.root._on ? 30 : 0; }
  update(s, seek) {
    const { ui } = this.hud, on = !!s && s.a > 0.02; fade(this.root, on); if (!on) return; const by = ui.touchscreen ? 'tap' : ui.input?.last === 'pad' ? 'LB + Y' : 'O', say = s.ready || seek?.open ? '' : seek ? 'show your search list' : 'see what you need', k = `${s.plan}|${s.ready}|${s.owned}|${by}|${say}`;
    if (k !== this.k) { this.k = k; this.what.textContent = `${s.ready ? (s.owned ? 'Can be improved' : 'Can be built') : s.owned ? 'To improve' : 'To build'}: ${PLANS[s.plan]?.name || s.plan}`; clear(this.ask); if (say) { key(this.ask, by); el('span', '', this.ask, say); } } const o = Math.min(1, s.a).toFixed(2); if (o !== this.o) this.root.style.opacity = this.o = o;
  }
}
