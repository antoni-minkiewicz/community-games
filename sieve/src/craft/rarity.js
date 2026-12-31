// How good a material is, for the eye: it is shown on what one picks up (ui/feed.js) and in the bag (ui/bag.js). Prices never ask for it: they go by craft/heaps.js. Pure.
//   isMatter(item)        has properties worth telling: no water, no notes, no parts of weapons
//   rarityOf(item)        0..4, by the sum of its five properties, the same measure for everything; what is hard to get is never called common      RARITY[n] -> { name, ink }
//   mineLevel(item)       the cutter it takes: 0 by hand, 1..12, null where that is not known or has no meaning      levelWords(item) -> 'Cutter level 4' | 'By hand' | ''
import { propsOf } from './matter.js';
import { gradeOf } from './finds.js';
import { star, heapOf } from './heaps.js';

export const RARITY = [{ name: 'Common', ink: '#a9b0b8' }, { name: 'Uncommon', ink: '#8fdc8a' }, { name: 'Rare', ink: '#7fb6ff' }, { name: 'Epic', ink: '#cf9cff' }, { name: 'Legendary', ink: '#ffc04d' }];
export const isMatter = (it) => !!it && !['water', 'brew', 'weapon', 'note', 'answer'].includes(it.kind) && (!!heapOf(it) || Object.values(it.props || {}).some((v) => v > 0));
export function rarityOf(it) {
  const n = Object.values(propsOf(it)).reduce((a, v) => a + v, 0), own = n >= 17 ? 4 : n >= 15 ? 3 : n >= 12 ? 2 : n >= 9 ? 1 : 0, g = gradeOf(it); return Math.max(own, g >= 9 ? 4 : g >= 5 ? 3 : g >= 4 || star(it) ? 2 : it.kind === 'scrap' ? 1 : 0);
}
export function mineLevel(it) {
  if (it.kind === 'scrap' || it.kind === 'fish') return null; const g = gradeOf(it); if (g > 4) return g; if (typeof it.band === 'number') return it.band; if (g) return g;
  switch (it.kind) { case 'wood': return propsOf(it).hard >= 3 ? 2 : 1; case 'heart': return 4; case 'metal': return 2; case 'crystal': return propsOf(it).hard >= 4 ? 3 : 2; case 'fibre': case 'flower': case 'fungus': case 'kelp': return 0; default: return null; }          // picked up before the band was written down: what its kind tells
}
export const levelWords = (it) => { const n = mineLevel(it); return n === null ? '' : n ? `Cutter level ${n}` : 'By hand'; };
