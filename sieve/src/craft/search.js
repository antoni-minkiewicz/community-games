// What one has put on the search list: parts of things one wants to make, and single materials. The scanner points at them, and the corner of the
// screen says how far one is. Pure; the list itself is kept by Craft (bench.js) and goes into the save.
//
//   an entry     { plan, slot } a part of a thing, or { species } one material          keyOf(entry) -> its name in the list
//   clean(list)  what of a saved list still means something        MOST: how long it may get
//   toggle(list, entry) -> true: on it now, false: taken off, null: there is no room
//   wants(entry, item)   would this piece do for it      lead(entry, items, spare) -> the material to go for: what one has begun with, else the best of spare
//   findIn(entry, items, first) -> of what lies about, the material to point at: `first` (a species) if it is there, else the best
import { PLANS } from './plans.js';
import { takes, reserved } from './types.js';
import { rank } from './rank.js';

export const MOST = 8;
export const keyOf = (e) => (e.plan ? `${e.plan} ${e.slot}` : `m${e.species}`);
const place = (e) => PLANS[e.plan]?.slots.findIndex((s) => s.id === e.slot) ?? -1;
export const slotOf = (e) => PLANS[e.plan]?.slots[place(e)] || null;
export function clean(list) { const had = new Set(); return (Array.isArray(list) ? list : []).filter((e) => { if (!e || !(e.plan ? slotOf(e) : e.species !== undefined && e.species !== null) || had.has(keyOf(e))) return false; had.add(keyOf(e)); return true; }).slice(0, MOST); }
export const has = (list, e) => list.some((x) => keyOf(x) === keyOf(e));
export function toggle(list, e) { const i = list.findIndex((x) => keyOf(x) === keyOf(e)); if (i >= 0) { list.splice(i, 1); return false; } if (list.length >= MOST) return null; list.push(e.plan ? { plan: e.plan, slot: e.slot } : { species: e.species }); return true; }
export const wants = (e, it) => (e.plan ? !!slotOf(e) && takes(slotOf(e), it) && !reserved(it) : String(it.species ?? it.seed) === String(e.species));
const best = (e, items) => { const L = items.filter((x) => wants(e, x)); return L.length && e.plan ? rank(e.plan, place(e), L)[0].item : L[0] || null; };
export const lead = (e, begun, spare) => begun || best(e, spare);
export const findIn = (e, items, first = null) => (first !== null && items.find((x) => x.species === first && wants(e, x))) || best(e, items);
