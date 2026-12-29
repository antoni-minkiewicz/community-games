// The page of materials in the book: everything one has taken or made, the newest first, what it is like and where to find it again.
// ui.open('materials', { list: [{ item, where, uses, of, gives, here: bool }], craft (its search list, craft/search.js), onSeek() })
// Pressing one puts it on the search list: after a scan the nearest pieces of it wear a sign (game/work.js _look)
import { el, clear, button, key } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { Shelf } from './shelf.js';
import { propMark } from './signs.js';
import { tellMatter } from './matter.js';
import { PROPS, propsOf, word } from '../craft/matter.js';

export class Materials {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.by = keep?.by || null; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Materials'); heading(ui, r, 'materials'); this.page = pages(ui, 'materials'); const body = el('div', 'body two', r), left = el('div', 'left', body); this.right = el('div', 'right', body); this.told = el('div', 'told', this.right); this.acts = el('div', 'acts', this.right);
    const width = ui.tall ? ui.W - 48 : Math.min(420, Math.floor(Math.min(ui.W, 700) * 0.54 - 24)), height = ui.tall ? Math.floor(ui.H * 0.4 - 40) : ui.H - 112; const all = d.list || [];
    if (all.length) { const f = el('div', 'props', left); for (const p of PROPS) { const b = button(f, `pick ${this.by === p ? 'here' : ''}`, null, () => { ui.pick(); this.by = this.by === p ? null : p; ui.reopen(); }); b.append(propMark(p)); el('span', '', b, word(p)); b.setAttribute('aria-pressed', String(this.by === p)); } } else el('p', 'empty', left, 'Nothing yet');
    this.list = this.by ? all.filter((x) => propsOf(x.item)[this.by] > 0).sort((a, b) => propsOf(b.item)[this.by] - propsOf(a.item)[this.by]) : all; this.grid = new Shelf(ui, left, { width, height, items: this.list, of: (x) => x.item, count: () => null, sel: keep?.sel, dim: (x) => !x.here, onSelect: (x) => this.show(x), onChoose: (x) => this.seek(x) });
    this._mark(); footing(ui, r, []); if (this.list.length) this.grid.pick(this.grid.sel);
  }
  dark = (x, y) => 0.82 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return { sel: this.grid.sel, by: this.by }; }
  _mark() { for (const c of this.grid.cells) c.classList.toggle('used', !!this.d.craft?.seeks({ species: this.list[c._i]?.item.species })); }
  show(x) {
    this.x = x; clear(this.acts); tellMatter(this.ui, this.told, x?.item, x); if (!x) return; const on = this.d.craft?.seeks({ species: x.item.species }), b = button(this.acts, 'act', null, () => this.seek(x)); b.tabIndex = -1; if (!this.ui.touchscreen) key(b, 'E'); el('span', '', b, on ? 'take off the search list' : '+ add to search list'); if (this.full) { this.full = false; el('p', 'warm', this.acts, 'The search list is full'); }
  }
  seek(x) { const r = this.d.craft?.seek({ species: x.item.species }); this.full = r === null; if (this.full) this.ui.bus.emit('ui-no', {}); else this.d.onSeek?.(); this._mark(); this.show(x); }
}
