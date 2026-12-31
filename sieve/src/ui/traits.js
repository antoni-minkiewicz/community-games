// What a material is like, in signs and words: how rare it is, the cutter it takes, and what it is good at. For the bag and for what one picks up.
//   rareTag(parent, item)      five small squares and the word, in its colour      traits(parent, item, words)      its properties, the strongest first; words: with their names
import { el } from './dom.js';
import { propMark } from './signs.js';
import { cap } from './text.js';
import { PROPS, propsOf, word } from '../craft/matter.js';
import { RARITY, rarityOf } from '../craft/rarity.js';

export function rareTag(parent, it) { const r = rarityOf(it), t = el('span', 'raretag', parent); t.style.setProperty('--ink', RARITY[r].ink); const d = el('i', 'stars', t); for (let i = 0; i < 5; i++) el('i', i <= r ? 'on' : '', d); el('span', '', t, RARITY[r].name); return t; }
export function traits(parent, it, words = true) {
  const P = propsOf(it), S = el('div', 'traits', parent); for (const p of PROPS.filter((q) => P[q] > 0).sort((x, y) => P[y] - P[x])) { const q = el('span', '', S); q.append(propMark(p)); if (words) el('i', '', q, cap(word(p))); el('b', '', q, String(P[p])); } return S;
}
