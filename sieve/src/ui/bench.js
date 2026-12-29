// The workshop, one thing at a time: first what to make, then its parts one after another, each with what one has for it, the best on top, and last the whole
// thing with its numbers before and after.
//   ui.open('bench', { craft, items, plan (to open at), step: 'choose' | 'part', model: toolGeometry, matter(item) -> { where }, tabs, onTab(id), onMake(plan, picks), onPlan(plan), onClose })
//     craft: craft/bench.js. onMake makes it and may hand back what craft.make() does; without it the page makes it itself. picks: { slotId: item }
// What fits is craft/types.js, what is best craft/rank.js, words and numbers craft/uses.js. Says `bench-put` { kind, slot }, `bench-make` { plan }, `ui-no` {} on the bus.
import { el, clear, button, holdButton, key as cap1 } from './dom.js';
import { heading, footing } from './frame.js';
import { Pix, bayer, canvas, css } from './pix.js';
import { painter } from './art.js';
import { propMark, typeMark } from './signs.js';
import { ABOUT, UPGRADE, ROWS, GROUPS, groupOf, wanted, betterBy } from '../craft/uses.js';
import { nameOfItem, cap } from './text.js';
import { PLANS } from '../craft/plans.js';
import { takes } from '../craft/types.js';
import { rank, bestPicks } from '../craft/rank.js';
import { toolGeometry } from '../craft/tool-model.js';
import { formOf, Table, inkOf, plate, LEAN, yawOf } from './form.js';
import { chips, picture, typeTag, inView } from './shelf.js';
import { MOST } from '../craft/search.js';

const MORE = { hard: 'Harder', light: 'Lighter', springy: 'Springier', live: 'More electric', clear: 'Clearer' }, ORDER = Object.keys(PLANS), COLD = [104, 118, 138], plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export class Bench {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.model = d.model || toolGeometry; this.craft = d.craft; this.items = (d.items || []).filter((x) => x.kind !== 'water' && x.kind !== 'brew'); this.turn = 0.5; this.k = 0; this.over = null; this.done = null;
    this.shapes = this.craft.shapes(this.items); const sign = this.craft.sign?.(this.items), first = [keep?.plan, d.plan, this.craft.basic ? 'cutter' : null, sign?.plan, this.shapes[0]?.plan].find((p) => this.shapes.some((s) => s.plan === p));
    this.plan = first || null; this.i = keep?.i || 0; this.step = keep?.step || (first && d.step === 'part' ? 'part' : 'choose'); this.picks = {}; for (const s of this.slots) { const x = keep?.picks?.[s.id]; this.picks[s.id] = x && this.items.includes(x) ? x : null; } this.edit = !!keep?.edit; if (!keep && this.step === 'part') d.onPlan?.(this.plan);
    const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Workshop'); this._tabs(heading(ui, r, 'Workshop')); this.body = el('div', 'body workshop', r); this._show(true);
  }
  dark = (x, y) => 0.92 - 0.12 * Math.max(0, 1 - Math.hypot((x - 0.18) * 2.4, (y - 0.45) * 1.7) * 1.7) + 0.05 * Math.abs(y - 0.5);
  get slots() { return PLANS[this.plan]?.slots || []; }
  get slot() { return this.slots[this.i]; }
  shape(plan = this.plan) { return this.shapes.find((s) => s.plan === plan); }
  keep() { return { plan: this.plan, step: this.done ? 'choose' : this.step, i: this.i, picks: this.picks, edit: this.edit }; }
  _tabs(top) {
    const { ui, d } = this, group = groupOf(this.plan), G = GROUPS.filter(([id]) => this.shapes.some((s) => groupOf(s.plan) === id)).map(([id, name]) => [id, name, () => { this.plan = this._list(id)[0].plan; this.step = 'choose'; ui.reopen(); }]); if (d.tabs) for (const [id, name] of d.tabs) if (!GROUPS.some(([g]) => g === id)) G.push([id, name, () => d.onTab?.(id)]);
    const go = (g) => { if (this.done || (g[0] === group && this.step === 'choose')) return; ui.pick(); if (g[0] === group) this._go('choose'); else g[2](); }; if (G.length > 1) for (const g of G) { const b = button(top, `tab ${g[0] === group ? 'here' : ''}`, g[1], () => go(g)); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(g[0] === group)); } if (G.length > 1 && !ui.touchscreen) cap1(top, 'Tab');
    this.page = (n) => { const i = G.findIndex(([id]) => id === group), g = G[(i + n + G.length) % G.length]; if (g && g[0] !== group) go(g); };
  }
  _list(group) { const at = (s) => (s.ready && s.better ? 0 : s.owned ? 2 : 1); return this.shapes.filter((s) => groupOf(s.plan) === group).sort((a, b) => at(a) - at(b) || ORDER.indexOf(a.plan) - ORDER.indexOf(b.plan)); }

  // ---- from step to step
  _go(step, i = 0) { this.step = step; this.i = i; this._show(); }
  _foot(list) { this.foot?.remove(); this.foot = footing(this.ui, this.root, list, this.step === 'choose' ? 'back' : this.step === 'part' && !this.i || this.done ? 'all things' : 'step back'); }
  _show(first = false) {
    clear(this.body); this.over = null; this.go = null; this.cards = this.rows = null; this.side = null; this.body.className = `body workshop at-${this.done ? 'done' : this.step}`; if (this.step === 'choose') this._choose(); else { this._side(); this.right = el('div', 'bench-right', this.body); if (this.step === 'part') this._part(); else this._review(); } this.drawn = false;
    if (!first) (this.root.querySelector('[data-first]') || this.root.querySelector('.workshop button:not([disabled])'))?.focus({ preventScroll: false });
  }
  back() {
    if (this.done) { this.next(); return true; } if (this.step === 'choose') return false; this.ui.bus.emit('ui-move', {});
    if (this.step === 'review') this._go('part', this.slots.length - 1); else if (this.edit) { this.edit = false; this._go('review'); } else if (this.i) this._go('part', this.i - 1); else this._go('choose'); return true;
  }
  main() { if (this.done) this.next(); else if (this.step === 'part') this.useBest(); else if (this.step === 'choose') { const a = document.activeElement; if (this.body.contains(a)) a.click(); } else this._no(); }          // Space
  key(c, e) { if (c === 'KeyF' && this.step === 'part' && !this.done) { if (!e.repeat) this.seekB?.click(); return true; } if (c !== 'Space' || this.done || this.step !== 'review' || !this.can) return false; if (!e.repeat) { this.go.press(); this.ui.nav.held = this.go; } return true; }
  _no(why = '') { this.ui.bus.emit('ui-no', {}); if (why && this.note) { this.note.textContent = why; this.said = 3; } }

  // ---- 1: what to make
  _choose() {
    const { ui, craft: C } = this, L = this._list(groupOf(this.plan)), box = el('div', 'w-cards', this.body); if (!L.length) { el('p', 'empty', box, 'Gather something and look again'); this._foot([]); return; } this.small = new Table(52); this._listed(box);
    this.cards = L.map((s) => {
      const b = button(box, `w-card ${s.ready && s.better ? 'w-can' : ''}`, null, () => { ui.pick(); this.start(s.plan); }); b._plan = s.plan; b._cv = canvas(54); b._P = new Pix(54); b.append(b._cv); const w = el('span', 'w-cardtext', b); el('b', '', w, cap(PLANS[s.plan].name)); el('span', 'w-does', w, ABOUT[s.plan] || ''); const basic = s.plan === 'cutter' && C.basic;
      const st = el('span', 'w-state', w), miss = s.slots.filter((q) => !q.full); if (s.ready && s.better) st.textContent = s.owned ? 'Ready to improve' : 'Ready to make'; else if (s.ready) st.textContent = 'You have it. Nothing better at hand'; else { st.textContent = `${s.owned ? (basic ? 'Basic version. ' : 'You have it. ') : ''}Still needs ${plural(miss.length, 'part')}`; const N = el('span', 'w-lacks', w); for (const q of s.slots) { const r = el('span', `w-lack ${q.full ? 'w-ok' : ''}`, N); el('i', '', r, cap(q.slot)); el('b', '', r, q.full ? '\u2713' : `${q.have} / ${q.n}`); if (q.full) continue; const t = el('span', 'w-of2', r); if (q.takes !== 'any') for (const id of q.takes) t.append(typeMark(id)); el('span', '', t, cap(wanted(q).text)); } }
      const fresh = s.fresh ? el('em', 'w-new', w, 'new') : null; if (fresh) this.craft.seen.add(s.plan); if (s.plan === this.plan) b.setAttribute('data-first', ''); b.setAttribute('aria-label', `${PLANS[s.plan].name}. ${st.textContent}${s.ready ? '' : `: ${miss.map((q) => `${q.slot}, ${q.n - q.have} ${wanted(q).text}`).join('; ')}`}`); inView(b); return b;
    });
    this._foot([['E', 'choose']]);
  }
  start(plan) { if (!this.shape(plan)) return; this.plan = plan; this.picks = Object.fromEntries(this.slots.map((s) => [s.id, null])); this.edit = false; this.d.onPlan?.(plan); this._go('part', 0); }
  select(plan) { this.start(plan); }

  // ---- the thing itself, at the side, and how far one is with it
  _side() {
    const { ui } = this, tall = ui.tall, s = this.side = el('div', 'bench-side', this.body), S = this.S = (tall ? 81 : ui.H < 330 ? 91 : 131) | 1; this.mw = tall ? S + 10 : 150; this.mh = S + 12; el('h3', 'w-plan', s, cap(PLANS[this.plan].name)); this.cv = canvas(this.mw, this.mh); s.append(this.cv); this.P = new Pix(this.mw, this.mh); this.table = new Table(S);
    const L = this.track = el('ol', 'w-track', s); this.slots.forEach((q, i) => { const x = this.picks[q.id], here = this.step === 'part' && i === this.i, li = el('li', `${here ? 'w-here' : ''} ${x ? 'w-full' : ''}`, L), b = button(li, 'w-trackb', null, () => { if (this.done || here) return; ui.pick(); this.edit = this.step === 'review' || this.edit; this._go('part', i); }); b.tabIndex = -1; el('i', 'w-dot', b, x ? '\u2713' : String(i + 1)); const w = el('span', '', b); el('b', '', w, cap(q.id)); el('span', '', w, x ? nameOfItem(x) : `${q.n} ${wanted(q).text}`); }); this._form();
  }
  _form() { const picks = { ...this.picks }; if (this.step === 'part' && this.over) picks[this.slot.id] = this.over; this.form = formOf(this.model, this.plan, picks, this.craft.gear[this.plan]?.stats); this.R = this.slots.map((s) => (picks[s.id] ? inkOf(picks[s.id]) : null)); this.drawn = false; }

  // ---- 2: one part
  _part() {
    const { ui, plan, right: R, slot: s } = this, L = this.L = rank(plan, this.i, this.items, this.picks), best = L.find((r) => r.best), h = el('header', 'w-need', R); el('div', 'w-of', h, `Part ${this.i + 1} of ${this.slots.length}`); el('h2', '', h, cap(s.id));
    const n = el('div', 'w-wants', h); el('span', '', n, 'You need'); el('b', 'w-count', n, String(s.n)); if (s.takes === 'any') el('span', 'typetag w-any', n, 'Any one material'); else s.takes.forEach((t, k) => { if (k) el('span', 'w-or', n, 'or'); typeTag(n, t); });
    const B = betterBy(plan, s.id), tip = el('div', 'w-tip', h); if (s.takes === 'any') el('span', '', tip, 'What it has most of decides the damage, and whom it hurts most'); else if (!B.length) el('span', '', tip, 'Any of them works just as well'); else for (const q of B.slice(0, 2)) { const t = el('span', '', tip); t.append(propMark(q.prop)); el('span', '', t, `${MORE[q.prop]}: better ${q.labels.slice(0, 2).join(' and ').toLowerCase()}`); }
    const have = L.filter((r) => !r.reserved).reduce((a, r) => (!a || r.have > a.have ? r : a), null), hunt = el('div', `w-hunt ${best ? '' : 'w-lack1'}`, R); if (!best) { el('b', '', hunt, have?.have ? `Look for ${s.n - have.have} more ${nameOfItem(have.item)}` : `Look for ${s.n} ${wanted(s).text}`); el('span', '', hunt, `${have?.have ? `Or ${s.n} of another ${wanted(s).text}. ` : ''}${cap(wanted(s).from)}. One kind for the whole part.`); }
    this.seekB = this._seekButton(hunt, { plan, slot: s.id }, best ? '+ search for a better one' : '+ add to search list', true);
    const list = el('div', 'w-options', R); this.rows = []; const part = (name, X, cls = '') => { if (!X.length) return; el('h4', cls, list, name); for (const r of X) this._row(list, r, cls); };
    const far = this._known(L, best); part('Best from what you have', L.filter((r) => r.best), 'w-top'); part('Also works', L.filter((r) => r.enough && !r.best && !r.reserved)); part(best ? 'Good, but you need more' : 'You need more of these', [...L.filter((r) => !r.enough && !r.reserved), ...far].sort((a, b) => b.score - a.score), 'w-short'); part('Keep for levels', L.filter((r) => r.reserved), 'w-saved');
    if (this.rows[0]) { const b = this.rows.find((x) => x._r.item === this.picks[s.id]) || this.rows[0]; b.setAttribute('data-first', ''); this._look(b._r.item); } this.note = el('p', 'w-note', R); this.note.setAttribute('role', 'status'); const all = bestPicks(plan, this.items), whole = this.slots.every((q) => all[q.id]);
    if (whole && !this.edit) { const b = button(R, 'act main w-allbest', null, () => this.useBest()); if (!ui.touchscreen) cap1(b, 'Space'); el('span', '', b, 'use the best for every part'); } else if (!best && this.i < this.slots.length - 1) { const b = button(R, 'act main w-allbest', 'look at the next part', () => { ui.pick(); this._go('part', this.i + 1); }); if (!this.rows.length) b.setAttribute('data-first', ''); } this._foot([...(best ? [['E', 'use this']] : []), ['F', 'search list']]);
  }
  // what one has met before, has none of now, and would be better than the best at hand
  _known(L, best) { const had = new Set(this.items.map((x) => String(x.species ?? x.seed))), K = Object.entries(this.craft.known).filter(([id, q]) => q.props && !had.has(id)).map(([id, q]) => ({ ...q, species: Number(id), seed: Number(id), chord: [1, 0, 0, 0, 0, 0, 0, 0], count: 0 })).filter((x) => takes(this.slot, x)); return rank(this.plan, this.i, K, this.picks).filter((r) => !r.reserved && (!best || r.score > best.score + 0.05)).slice(0, 3); }
  // the one or two numbers this part changes most, as they would be with that material
  _gives(r) { const B = betterBy(this.plan, this.slot.id), names = [...new Set(B.flatMap((q) => q.labels))], rows = ROWS[this.plan].filter((q) => names.includes(q.label)).slice(0, 2); if (this.slot.takes === 'any') rows.splice(1, 1, ROWS[this.plan].find((q) => q.key === 'good')); return rows.map((q) => [q.label, q.say(r.stats[q.key])]); }
  _row(list, r, cls) {
    if (!r.enough) list = el('div', 'w-line', list); const { ui, slot: s } = this, it = r.item, b = button(list, `w-option ${cls}${r.enough ? '' : ' w-few'}${this.picks[s.id] === it ? ' w-chosen' : ''}`, null, () => { this._look(it); this.put(r); }); b._r = r; const p = el('span', 'w-art', b); p.append(picture(ui, it, cls === 'w-top' ? 2 : 1)); const w = el('span', 'w-who', b); el('b', '', w, cap(nameOfItem(it))); chips(w, it);
    const g = el('span', 'w-gives', b); for (const [k, v] of this._gives(r)) { const q = el('span', '', g); el('i', '', q, k); el('b', '', q, v); } const m = el('span', 'w-have', b), c = el('span', 'w-nums', m); el('b', '', c, String(r.have)); el('i', '', c, `/ ${s.n}`); const bar = el('i', 'w-meter', m); el('i', '', bar).style.width = `${Math.min(1, r.have / s.n) * 100}%`; el('span', '', m, r.enough ? 'enough' : `${s.n - r.have} more`);
    if (!r.have) { const at = this.d.matter?.(it)?.where; if (at) el('i', 'w-where', w, cap(at)); } b.setAttribute('aria-label', `${nameOfItem(it)}, have ${r.have}, need ${s.n}. ${this._gives(r).map((x) => x.join(' ')).join(', ')}`); inView(b); b._sel = () => this._look(it); b.addEventListener('focus', b._sel); b.addEventListener('pointerenter', () => this._look(it)); this.rows.push(b); if (!r.enough) this._seekButton(list, { species: it.species ?? it.seed }, '+ search');
  }
  // ---- the search list: a button that puts something on it and takes it off again
  _seekButton(at, e, text, cap = false) {
    const { ui, craft: C } = this, b = button(at, 'w-seek', null, () => { const r = C.seek(e); if (r === null) this._no(`The search list is full: ${MOST} at most`); else { ui.pick(); draw(); this.note.textContent = r ? 'On your search list. Press F outside to scan for it' : 'Off your search list'; if (ui.touchscreen && r) this.note.textContent = 'On your search list. Scan outside to find it'; this.said = 4; if (r) C.showing = true; } }), draw = () => { const on = C.seeks(e); clear(b); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); if (cap && !ui.touchscreen) cap1(b, 'F'); el('span', '', b, on ? '\u2713 on search list' : text); }; draw(); inView(b); return b;
  }
  // what is on it, over the things one can make: a press takes it off
  _listed(box) {
    const C = this.craft; if (!C.search.length) return; const r = el('div', 'w-listed', box); el('span', 'w-soft', r, 'Search list'); for (const e of [...C.search]) { const name = e.plan ? `${PLANS[e.plan].name} ${e.slot}` : C.known[e.species]?.name || 'material', b = button(r, 'w-seek on', null, () => { C.seek(e); this.ui.pick(); b.remove(); if (!C.search.length) r.remove(); (this.cards.find((c) => c._plan === this.plan) || this.cards[0])?.focus(); }); el('span', '', b, cap(name)); el('i', '', b, '\u00d7'); b.setAttribute('aria-label', `${name}, take off the search list`); }
  }
  _look(it) { if (this.over === it) return; this.over = it; this._form(); }
  put(r) {
    if (!r || this.done) return; const s = this.slot; if (!r.enough) { this._no(`${s.n - r.have} more ${nameOfItem(r.item)} needed`); return; } this.picks[s.id] = r.item; this.ui.bus.emit('bench-put', { kind: r.item.kind, slot: s.id }); this.ui.pick(); if (this.edit || this.i >= this.slots.length - 1) { this.edit = false; this._go('review'); } else this._go('part', this.i + 1);
  }
  useBest() { const all = bestPicks(this.plan, this.items); if (!this.slots.every((q) => all[q.id])) { this._no('Not enough for every part yet'); return; } this.picks = all; this.edit = false; this.ui.bus.emit('bench-put', { kind: Object.values(all)[0].kind, slot: this.slots[0].id }); this._go('review'); }

  // ---- 3: the whole of it
  _review() {
    const { ui, plan, craft: C, right: R } = this, S = this.slots; this.can = !this.done && C.can(plan, this.picks); if (!this.done) { this.was = C.full(plan) || null; this.then = S.every((s) => this.picks[s.id]) ? C.preview(plan, this.picks) : null; } const a = this.was, b = this.then, K = a && b ? Object.keys(b) : [], up = K.some((k) => b[k] > (a[k] ?? 0) + 1e-6 || (k === 'good' && b[k] !== a[k])), down = K.some((k) => b[k] < (a[k] ?? 0) - 1e-6), why = this.done || !this.can || !a || up ? '' : down ? 'Yours is better. Try other materials' : 'You already have this one. Try other materials'; if (why) this.can = false;
    const h = el('header', 'w-need', R); el('div', 'w-of', h, this.done ? 'Made' : 'Ready?'); el('h2', '', h, cap(PLANS[plan].name)); el('p', 'w-soft', h, (ABOUT[plan] || '') + (plan === 'cutter' && C.basic ? ` ${UPGRADE}` : ''));
    const box = el('div', 'w-whole', R); if (!this.done) { const P = el('div', 'w-parts', box); S.forEach((s, i) => { const x = this.picks[s.id], q = button(P, 'w-option', null, () => { ui.pick(); this.edit = true; this._go('part', i); }), p = el('span', 'w-art', q); if (x) p.append(picture(ui, x, 1)); const w = el('span', 'w-who', q); el('b', '', w, x ? cap(nameOfItem(x)) : 'Nothing yet'); el('i', '', w, `${cap(s.id)}, ${s.n} of ${x ? x.count || 1 : 0}`); el('span', 'w-change', q, 'change'); inView(q); }); }
    const T = el('div', 'rows', box); for (const q of ROWS[plan] || []) { const va = a ? a[q.key] : null, vb = b ? b[q.key] : null, x = a ? q.say(va) : '', y = b ? q.say(vb) : '', r = el('div', 'stat', T), l = el('span', 'what', r); el('span', '', l, q.label); const v = el('span', `val ${Math.max(x.length, y.length) > 14 ? 'long' : ''}`, r); if (!y || x === y) el('b', '', v, x || '-'); else { if (x) { el('i', '', v, x); el('i', 'to', v, '\u2192'); } el('b', va === null || q.key === 'good' ? '' : vb > va ? 'up' : 'dn', v, y); } }
    const acts = el('div', 'acts', R); this.note = el('p', 'w-note', R); this.note.setAttribute('role', 'status'); if (this.done) { const e = button(acts, 'act main', null, () => this.next()); if (!ui.touchscreen) cap1(e, 'E'); el('span', '', e, 'done'); e.setAttribute('data-first', ''); this._foot([]); return; }
    this.go = holdButton(acts, 'act main', null, 1.5, () => this.make(), ui.bus); this.bar = this.go.querySelector('.bar'); if (!ui.touchscreen) { el('span', '', this.go, 'hold'); cap1(this.go, 'Space'); } el('span', '', this.go, `${ui.touchscreen ? 'hold to ' : ''}${a ? 'improve' : 'make'}`); this.go.append(this.bar); this.go.disabled = !this.can; this.go.classList.toggle('off', !this.can); if (this.can) this.go.setAttribute('data-first', ''); else this.note.textContent = why || 'There is not enough for every part. Choose another material'; this._foot([['E', 'change a part']]);
  }
  make() {
    const { plan, picks, d, craft: C } = this; if (this.done || !this.can || !C.can(plan, picks)) return; const was = C.gear[plan] ? { ...C.full(plan) } : null; this.done = { t: 0 }; this.ui.bus.emit('bench-make', { plan }); const form = this.form, ink = this.R; if (d.onMake) d.onMake(plan, { ...picks }); else C.make(plan, picks, d.items); if (this.ui.win !== this) return;          // whoever made it has closed the page
    this.was = was; this.then = C.full(plan) || this.then; this._show(); this.form = form; this.R = ink;
  }
  next() { if (!this.done) return; this.done = null; this.step = 'choose'; this.picks = {}; this.ui.pick(); this.ui.reopen(); }
  refresh(d) { this.d = d; if (!this.done) this.ui.reopen(); }

  // ---- every frame
  update(dt, t) {
    if (!this.plan) return; const calm = this.ui.calm; this.k = this.done ? 1 : (parseFloat(this.bar?.style.width) || 0) / 100; if (!calm) this.turn += dt * (this.done ? 0.8 : 0.45 + this.k * 3); if (this.said > 0 && (this.said -= dt) <= 0) this.note.textContent = ''; if (this.done) this.done.t += dt; const f = Math.floor(t * 24); if (f === this.frame || (calm && this.drawn && !this.k)) return; this.frame = f; if (this.step === 'choose') this._small(calm ? 0 : t); else this._field(calm ? 0 : t); this.drawn = true;
  }
  // in the drawn look: the thing itself, as it will be, on glass and light. What is missing of it is only an outline
  _drawn(A, t) {
    const { S, mw, mh } = this, cx = mw / 2, whole = !!this.done || this.slots.every((s) => this.picks[s.id]), glow = this.R.find(Boolean)?.[3] || COLD, hot = this.done ? Math.exp(-this.done.t * 3) : 0, k = this.done ? 0 : this.k, pc = whole ? glow : COLD;
    this.P.clear().vec((c) => {
      const R = S * (0.58 + hot * 0.3), q = (whole ? 0.2 + 0.05 * Math.sin(t * 2) + k * 0.2 : 0.09) + hot * 0.6, h = c.createRadialGradient(cx, S / 2, 0, cx, S / 2, R); h.addColorStop(0, css(pc, Math.min(1, q))); h.addColorStop(0.5, css(pc, q * 0.35)); h.addColorStop(1, css(pc, 0)); c.fillStyle = h; c.fillRect(0, 0, mw, mh);
      const r = S * 0.36; c.save(); c.translate(cx, mh - 9); c.scale(1, 0.2); c.lineWidth = 1.4; c.strokeStyle = css(pc, whole ? 0.75 : 0.4); c.setLineDash([r * 0.105, r * 0.052]); c.lineDashOffset = -t * 4; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, css(pc, whole ? 0.34 : 0.14)); g.addColorStop(1, css(pc, 0)); c.fillStyle = g; c.fill(); c.restore();
      A.tool(c, this.form, cx - S / 2, 0, S, { yaw: yawOf(this.plan, this.turn), lean: LEAN[this.plan] || 0, has: this.slots.map((_, i) => !!this.R[i]), lit: this.slots.map((_, i) => !this.done && this.step === 'part' && i === this.i), whole, solid: k, hot, t: this.ui.calm ? 0 : t });
    }).into(this.cv);
  }
  _field(t) {
    const A = painter(); if (A) return this._drawn(A, t);
    const P = this.P.clear(), { S, mw, mh, table: T } = this, cx = mw >> 1, ox = cx - (S >> 1), whole = !!this.done || this.slots.every((s) => this.picks[s.id]), glow = this.R.find(Boolean)?.[3] || COLD, hot = this.done ? Math.exp(-this.done.t * 3) : 0, lit = this.slots.map((_, i) => this.step === 'part' && i === this.i); plate(P, cx, mh - 9, S * 0.36, whole ? glow : COLD, whole ? 1 : 0.5, t);
    if (whole) { const R = S * (0.5 + hot * 0.3), k = 0.3 + 0.08 * Math.sin(t * 2) + this.k * 0.2 + hot; for (let y = 0; y < mh; y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(mw, cx + R); x++) { const d = Math.hypot(x - cx, y - S / 2) / R; if (d < 1 && (1 - d) * (1 - d) * k * 1.5 > bayer(x & 63, y & 63)) P.set(x, y, glow, 0.5); } }
    T.cast(this.form, yawOf(this.plan, this.turn), LEAN[this.plan] || 0); T.draw(P, ox, 0, { R: this.R, lit, solid: this.k, whole: this.step === 'review' && whole, t, calm: this.ui.calm }); P.into(this.cv);
  }
  // the one under the hand turns, the others wait
  _small(t) {
    const a = document.activeElement; for (const b of this.cards || []) { const on = b === a; if (this.drawn && !on) continue; const p = b._plan, s = this.shape(p), P = b._P.clear(), n = this.small.n, picks = Object.fromEntries(s.slots.map((q) => [q.slot, q.best])), form = formOf(this.model, p, picks, this.craft.gear[p]?.stats), yaw = yawOf(p, on ? t * 0.7 + 0.5 : 0.7), A = painter(); if (A) { P.vec((c) => A.tool(c, form, 1, 1, n, { yaw, lean: LEAN[p] || 0, room: 0.98, has: s.slots.map((q) => !!q.have), whole: s.ready })).into(b._cv); continue; } this.small.cast(form, yaw, LEAN[p] || 0, 0.98); this.small.draw(P, 1, 1, { R: s.slots.map((q) => (q.have ? inkOf(q.best) : null)), whole: s.ready, calm: true, plain: true }); P.into(b._cv); }
  }
}
