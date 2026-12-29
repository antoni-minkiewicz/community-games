// A box: on the left what one carries, without end, on the right what the box holds. One press moves a whole heap across.
// ui.open('storage', { mine: [items], kept: [items], store, onMove(item, toShip) -> bool })
import { el } from './dom.js';
import { heading, footing } from './frame.js';
import { Shelf } from './shelf.js';
import { cap, nameOfItem } from './text.js';

export class Storage {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Storage'); heading(ui, r, d.title || 'Storage'); const body = el('div', 'body stores', r), tall = ui.tall, width = tall ? ui.W - 48 : Math.floor((Math.min(ui.W, 700) - 76) / 2), height = tall ? Math.floor((ui.H - 170) / 2) : ui.H - 124;
    this.g = [[d.mine, 0, 'With you'], [d.kept, d.store, d.name || 'In the box']].map(([items, max, name], i) => { const c = el('div', 'store', body), h = el('div', 'sname', c); el('span', '', h, name); if (max) el('span', items.length >= max ? 'full' : '', h, `${items.length} of ${max}`); const g = new Shelf(ui, c, { width, height, says: false, quick: true, items, sel: keep?.sel?.[i], onSelect: (it) => this.about(it), onChoose: (it) => { if (it && this.d.onMove?.(it, i === 0)) ui.refresh(); else ui.bus.emit('ui-no', {}); }, onHover: (it) => this.about(it) }); if (!items.length) el('p', 'empty', c, 'Empty'); return g; });
    this.line = el('div', 'about', body); footing(ui, r, [['E', 'move']]);  this.about((d.mine[this.g[0].sel]) || d.kept[0]);
  }
  dark = (x, y) => 0.84 + 0.12 * Math.abs(x - 0.5) + 0.05 * Math.abs(y - 0.5);
  keep() { return { sel: this.g.map((g) => g.sel) }; }
  about(it) { if (this.line && it) this.line.textContent = cap(nameOfItem(it)); }
}
