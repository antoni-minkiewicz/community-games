// What one has, by type: a heading for every family of matter with its sign and what it is good for, and under it the things themselves, large, each with
// its type's sign, its name, how many there are and how rare it is. It scrolls; keys go from thing to thing, whatever the heading.
//   new Shelf(ui, parent, o)    o: { items, of(x) -> item (x itself), width, height (interface pixels, or null for all of it), sel, count(x), dim(x), says (default true: a line under each heading),
//                                    quick (one tap acts), onSelect(x, i), onChoose(x, i), onHover(x | null) }        cells[k]._i: its number in items, as in grid.js
//   chips(parent, item)         type, rarity and level in words       badge(type)  the sign alone, in its box
import { el, clear, button } from './dom.js';
import { typeMark } from './signs.js';
import { artIcon } from './art.js';
import { nameOfItem, cap } from './text.js';
import { TYPES, TYPE, typeOf, RARITY, rarityOf, levelWords } from '../craft/types.js';

const rgb = (c) => `rgb(${c.join()})`;
export function badge(type, k = 1) { const b = el('span', `badge${k > 1 ? ' large' : ''}`); b.style.setProperty('--ink', rgb(TYPE[type].ink)); b.append(typeMark(type, k)); return b; }
export function typeTag(parent, type) { const t = el('span', 'typetag', parent); t.style.setProperty('--ink', rgb(TYPE[type].ink)); t.append(typeMark(type)); el('span', '', t, TYPE[type].name); return t; }
export function rareTag(parent, it) { const r = rarityOf(it), t = el('span', 'raretag', parent); t.style.setProperty('--ink', RARITY[r].ink); const d = el('i', 'stars', t); for (let i = 0; i < 5; i++) el('i', i <= r ? 'on' : '', d); el('span', '', t, RARITY[r].name); return t; }
export function chips(parent, it) { const c = el('div', 'chips', parent); typeTag(c, typeOf(it)); rareTag(c, it); const l = levelWords(it); if (l) el('span', 'leveltag', c, l); return c; }
// a thing's picture, k times as large as elsewhere
export function picture(ui, it, k = 2) { const c = (k > 1 && artIcon(it, 24 * k)) || ui.icon(it); c.style.width = c.style.height = `calc(var(--u) * ${24 * k})`; return c; }
// a button one comes to by key is brought into view
export const inView = (b) => b.addEventListener('focus', () => b.scrollIntoView({ block: 'nearest' }));

export const CELL = 58;
export class Shelf {
  constructor(ui, parent, o) { this.ui = ui; this.o = { of: (x) => x, ...o }; this.root = el('div', 'shelf', parent); this.root.style.width = `${o.width / 10}rem`; if (o.height) this.root.style.height = `${o.height / 10}rem`; this.sel = Math.max(0, Math.min(o.items.length - 1, o.sel ?? -1)); this.cols = Math.max(1, Math.floor((o.width - 6) / CELL)); this.fill(o.sel === undefined || o.sel === null); }
  get item() { return this.o.items[this.sel]; }
  fill(first = false) {
    const { items, of } = this.o, by = new Map(), top = this.root.scrollTop; items.forEach((x, i) => { const t = typeOf(of(x)); if (!by.has(t)) by.set(t, []); by.get(t).push(i); }); clear(this.root); this.cells = []; this.root.hidden = !items.length;
    for (const T of TYPES) {
      const L = by.get(T.id); if (!L) continue; const box = el('section', 'family', this.root), h = el('header', '', box); box.style.setProperty('--ink', rgb(T.ink)); h.append(badge(T.id)); el('h4', '', h, T.name); el('span', 'many', h, String(L.length)); if (this.o.says !== false) el('p', '', h, T.says); const g = el('div', 'things', box); g.style.gridTemplateColumns = `repeat(${this.cols}, ${CELL / 10}rem)`;
      for (const i of L) this._cell(g, items[i], i, T);
    }
    if (first && this.cells[0]) this.sel = this.cells[0]._i; for (const c of this.cells) if (c._i === this.sel) { c.classList.add('sel'); c.setAttribute('data-first', ''); } this.root.scrollTop = top;
  }
  _cell(g, x, i, T) {
    const o = this.o, it = o.of(x), n = o.count ? o.count(x) : it.count, r = rarityOf(it), b = button(g, 'thingcell', null, () => { const was = this.touched === i; this.pick(i); if (!this.ui.touchscreen || was || o.quick) { this.ui.pick(); o.onChoose?.(x, i); } this.touched = i; }); b._i = i; b.style.setProperty('--rare', RARITY[r].ink);
    const p = el('span', 'art', b); p.append(picture(this.ui, it)); p.append(badge(T.id)); if (n !== undefined && n !== null) el('b', 'n', p, String(n)); el('span', 'what', b, cap(nameOfItem(it))); const s = el('span', 'stars', b); for (let k = 0; k < 5; k++) el('i', k <= r ? 'on' : '', s);
    b.setAttribute('aria-label', [nameOfItem(it), T.name, RARITY[r].name, levelWords(it), n ? `${n}` : ''].filter(Boolean).join(', ')); if (o.dim?.(x)) b.classList.add('dim'); b._sel = () => this.pick(i); b.addEventListener('focus', b._sel); inView(b); if (o.onHover) { b.addEventListener('pointerenter', () => o.onHover(x)); b.addEventListener('pointerleave', () => o.onHover(null)); } this.cells.push(b);
  }
  pick(i) { if (i === this.sel && this.told) return; this.sel = i; this.told = true; for (const c of this.cells) c.classList.toggle('sel', c._i === i); this.o.onSelect?.(this.o.items[i], i); }
  move() { return false; }                                        // the arrows find the nearest by themselves (nav.js)
  update(items, sel = this.sel) { const had = this.root.contains(document.activeElement); this.o.items = items; this.sel = Math.max(0, Math.min(items.length - 1, sel)); this.told = false; this.fill(); if (had) (this.cells.find((c) => c._i === this.sel) || this.cells[0])?.focus({ preventScroll: true }); if (items.length) this.pick(this.sel); }
}
