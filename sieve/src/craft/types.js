// The families of matter. A place of a plan asks for a type and nothing else; what the piece is like only decides how good the thing gets. Pure.
//
//   TYPES                 [{ id, name, says, ink }] in the order they are shown      TYPE[id]
//   typeOf(item)          -> id. Everything has exactly one; what is none of them is 'other'
//   takes(slot, item)     slot.takes: [ids] or 'any'      typeWords(slot) -> 'metal or crystal'      fromWhere(slot) -> where to look for it, in words
//   mineLevel(item)       the cutter it takes: 0 by hand, 1..12, null where that is not known or has no meaning      levelWords(item)
//   rarityOf(item)        0..4: how good it is overall, one measure for every type      RARITY[n] -> { name, ink }
//   reserved(item)        matter the levels ask for (craft/grades.js): it is never put anywhere without being asked to
import { propsOf } from './matter.js';
import { gradeOf } from './finds.js';

export const TYPES = [
  { id: 'wood', name: 'Wood', says: 'Springy. Giant trees are hard too', where: 'cut trees', ink: [214, 158, 104] },
  { id: 'fibre', name: 'Fibre', says: 'Light and springy', where: 'pick reeds and shrubs', ink: [168, 208, 112] },
  { id: 'plant', name: 'Plants', says: 'Light. Best for potions', where: 'pick flowers and mushrooms', ink: [240, 150, 184] },
  { id: 'stone', name: 'Stone', says: 'Hard, and easy to find', where: 'cut loose stones', ink: [184, 188, 194] },
  { id: 'metal', name: 'Metal', says: 'Hard and electric', where: 'cut ore in the mountains', ink: [255, 178, 92] },
  { id: 'crystal', name: 'Crystal', says: 'Clear, often electric', where: 'cut crystals', ink: [128, 218, 244] },
  { id: 'sea', name: 'Sea', says: 'Springy. Good for potions', where: 'fish, or dive for water plants', ink: [104, 160, 246] },
  { id: 'beast', name: 'Creature parts', says: 'For weapons, armour and levels', where: 'fight creatures', ink: [236, 116, 100] },
  { id: 'fuel', name: 'Fuel', says: 'Burns. Nothing takes it yet', where: 'on worlds that have some', ink: [196, 128, 40] },
  { id: 'other', name: 'Other', says: 'Fits only where anything fits', where: '', ink: [170, 160, 200] },
];
export const TYPE = Object.fromEntries(TYPES.map((t) => [t.id, t]));
const OF = { wood: 'wood', heart: 'wood', fibre: 'fibre', flower: 'plant', fungus: 'plant', stone: 'stone', metal: 'metal', crystal: 'crystal', kelp: 'sea', fish: 'sea', residue: 'fuel', ice: 'fuel' };
const LEFT = { 'old foil': 'fibre', 'glass wool': 'fibre', 'old lens': 'crystal', 'storm glass': 'crystal' }, PARTS = /^(fine|beast) (plate|sinew|splinter|membrane|dark tissue)$/;
export function typeOf(it) { if (it.kind !== 'scrap') return OF[it.kind] || 'other'; return it.beast || PARTS.test(it.name || '') ? 'beast' : LEFT[it.name] || 'metal'; }          // what others left goes with what it is like
export const takes = (slot, it) => !!it && it.kind !== 'water' && it.kind !== 'brew' && (slot.takes === 'any' ? typeOf(it) !== 'fuel' : slot.takes.includes(typeOf(it)));
const either = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} or ${L[L.length - 1]}`);
export const typeWords = (slot) => (slot.takes === 'any' ? 'anything' : either(slot.takes.map((t) => TYPE[t].name.toLowerCase())));
export const fromWhere = (slot) => (slot.takes === 'any' ? 'anything you can gather' : either(slot.takes.map((t) => TYPE[t].where)));

export function mineLevel(it) {
  const g = gradeOf(it); if (g > 4) return g; if (typeof it.band === 'number') return it.band; if (g) return g; const h = propsOf(it).hard - (it.up?.hard || 0);          // kept from before the band was written down: what its kind tells
  switch (it.kind) { case 'wood': return h >= 3 ? 2 : 1; case 'heart': return 4; case 'metal': return 2; case 'crystal': return h >= 4 ? 3 : 2; case 'fibre': case 'flower': case 'fungus': case 'kelp': return 0; default: return null; }
}
export const levelWords = (it) => { const n = it.kind === 'scrap' || it.kind === 'fish' ? null : mineLevel(it); return n === null ? '' : n ? `Level ${n}` : 'By hand'; };
export const RARITY = [{ name: 'Common', ink: '#a9b0b8' }, { name: 'Uncommon', ink: '#8fdc8a' }, { name: 'Rare', ink: '#7fb6ff' }, { name: 'Epic', ink: '#cf9cff' }, { name: 'Legendary', ink: '#ffc04d' }];
export function rarityOf(it) {
  const n = Object.values(propsOf(it)).reduce((a, v) => a + v, 0), own = n >= 17 ? 4 : n >= 15 ? 3 : n >= 12 ? 2 : n >= 9 ? 1 : 0, g = gradeOf(it), least = g >= 9 ? 4 : g >= 5 ? 3 : g >= 4 ? 2 : it.kind === 'scrap' ? (/^fine /.test(it.name || '') ? 2 : 1) : 0; return Math.max(own, least);
}
export const reserved = (it) => it.kind !== 'fungus' && gradeOf(it) >= 4;
