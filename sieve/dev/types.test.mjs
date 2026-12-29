// node dev/types.test.mjs: every material is of one type, a place asks for nothing but the type, no material makes a thing worse than none, and the best is the best
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { PROPS, propsOf, kindOf, bandOf } from '../src/craft/matter.js';
import { PLANS } from '../src/craft/plans.js';
import { ROWS, none, betterBy, wanted } from '../src/craft/uses.js';
import { TYPES, TYPE, typeOf, takes, typeWords, mineLevel, levelWords, rarityOf, reserved, RARITY } from '../src/craft/types.js';
import { rank, bestPicks } from '../src/craft/rank.js';
import { Craft } from '../src/craft/bench.js';
import { matterOf, GRADES, VEINS } from '../src/craft/finds.js';
import { SCRAP, scrapItem } from '../src/craft/scrap.js';
import { GIFTS, giftItem } from '../src/craft/asks.js';
import { BEASTLY, beastItem } from '../src/beasts/matter.js';
import { refine } from '../src/craft/refine.js';
N.build();
let id = 1; const thing = (kind, props = {}, count = 9, o = {}) => ({ kind, species: ++id, name: `${kind} ${id}`, count, props: { hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...props }, ...o }), of = (m, n = 9) => ({ kind: kindOf(m), species: m.id, name: m.name, count: n, props: propsOf(m), band: m.band, find: true });
const wild = []; for (let i = 0; i < 60; i++) { const n = 300 + i * 37, E = ecologyOf(makeWorld(n, N.sunOf(n))); for (const s of [...E.flora, ...E.minerals, ...(E.fish || [])]) if (s.role !== 'tuft' && s.veil < 0) wild.push({ kind: kindOf(s), species: s.id, seed: s.seed, chord: s.chord, count: 9, band: bandOf(s) }); }
const left = [...Object.keys(SCRAP).map((p) => scrapItem(p, 9)), ...GIFTS.map((_, i) => giftItem(i, 9))], parts = Object.keys(BEASTLY).flatMap((h) => [beastItem(h, false, 9), beastItem(h, true, 9)]), finds = [...VEINS, 'star', 'pearl', 'black', ...Object.values(GRADES)].map((k) => of(matterOf(k))), every = [...wild, ...left, ...parts, ...finds];
{ // types
  for (const x of every) { const t = typeOf(x); assert(TYPE[t] && t !== 'other', `${x.name || x.kind}: ${t}`); } assert(left.every((x) => ['metal', 'crystal', 'fibre'].includes(typeOf(x)))); assert(parts.every((x) => typeOf(x) === 'beast')); assert.equal(typeOf({ kind: 'scrap', name: 'fine sinew' }), 'beast', 'also when only its name was kept'); assert.equal(typeOf({ kind: 'heart' }), 'wood'); assert.equal(typeOf({ kind: 'note' }), 'other');
  for (const P of Object.values(PLANS)) for (const s of P.slots) { assert(s.takes === 'any' || s.takes.every((t) => TYPE[t]), `${P.id} ${s.id}`); assert(!('needs' in s) && !('not' in s) && PROPS.includes(s.by) && s.n > 0); for (const x of every) assert.equal(takes(s, x), s.takes === 'any' || s.takes.includes(typeOf(x))); assert(wanted(s).text && wanted(s).from); }
  assert.equal(typeWords(PLANS.cutter.slots[0]), 'stone, metal or crystal'); assert(!takes(PLANS.blade.slots[0], { kind: 'water' })); assert.equal(new Set(TYPES.map((t) => t.ink.join())).size, TYPES.length);
}
{ // level and rarity
  for (const x of wild) { assert.equal(mineLevel(x), bandOf({ band: x.band })); const old = mineLevel({ ...x, band: undefined }); assert(old === null || old === x.band || x.kind === 'fish', `${x.kind}: a heap from before is told its level (${old}, ${x.band})`); }
  for (const g in GRADES) { assert.equal(mineLevel(of(matterOf(GRADES[g]))), +g); assert(rarityOf(of(matterOf(GRADES[g]))) >= 3 && reserved(of(matterOf(GRADES[g])))); } for (const v of VEINS) assert(rarityOf(of(matterOf(v))) >= 2 && mineLevel(of(matterOf(v))) === 4); assert.equal(levelWords({ kind: 'flower' }), 'By hand'); assert.equal(levelWords(parts[0]), '');
  const a = thing('metal', { hard: 4, live: 3, light: 1 }), b = thing('crystal', { live: 5 }), c = refine(a, b); assert(rarityOf(c) >= rarityOf(a)); assert.equal(rarityOf(thing('metal', { hard: 5, live: 5, clear: 5, light: 2 })), 4); const n = RARITY.map((_, r) => wild.filter((x) => rarityOf(x) === r).length / wild.length); console.log('of what grows and lies about:', n.map((v, i) => `${RARITY[i].name} ${(v * 100).toFixed(1)}%`).join(', ')); assert(n[0] > n[2] && n[2] > n[3] && n[3] > n[4], 'the better, the fewer');
}
{ // nothing of the right type breaks a thing
  for (const P of Object.values(PLANS)) for (let k = 0; k < 400; k++) { const picks = {}; P.slots.forEach((s, i) => { const F = every.filter((x) => takes(s, x)); picks[s.id] = F[(k * 7919 + i * 104729) % F.length]; }); const st = P.does(P.slots.map((s) => ({ slot: s.id, props: propsOf(picks[s.id]), species: 1 }))); for (const q in st) assert(Number.isFinite(st[q]), `${P.id} ${q}`); if (P.group !== 'weapons' || P.id === 'plating') for (const q of ROWS[P.id]) assert(st[q.key] >= none(P.id, q.key) - 1e-9, `${P.id} ${q.key} ${st[q.key]} is worse than none`); if (P.id === 'cutter') assert(st.band >= 1 && st.band <= 4); }
  for (const P of Object.values(PLANS)) for (const s of P.slots) assert(betterBy(P.id, s.id).length || ['ring', 'filter'].includes(s.id) || s.takes !== 'any', `${P.id} ${s.id}`);
}
{ // the best
  const lo = thing('metal', { hard: 4, live: 2 }), hi = thing('metal', { hard: 4, live: 4 }), few = thing('crystal', { live: 5 }, 1), rare = of(matterOf('storm ore')), wood = thing('wood', { live: 5 }), L = [lo, few, rare, hi, wood], R = rank('bike', 1, L); assert.deepEqual(R.map((r) => r.item), [hi, lo, few, rare]); assert.deepEqual(R.map((r) => r.best), [true, false, false, false]); assert(R[2].score > R[0].score && !R[2].enough, 'what would be better is known, and that there is too little');
  assert.equal(rank('bike', 1, [rare])[0].best, false, 'what the levels need is never the best'); assert.equal(rank('bike', 1, [wood]).length, 0);
  { const m = thing('metal', { hard: 4, light: 1, springy: 2, live: 2 }), c = thing('crystal', { hard: 3, light: 1, springy: 1, live: 3, clear: 3 }); assert.equal(rank('cutter', 0, [c, m])[0].item, m, 'what cuts harder things comes before what cuts faster'); }
  const one = thing('metal', { hard: 4, live: 5 }, 7), two = thing('metal', { hard: 4, live: 3 }, 9), r = rank('bike', 1, [one, two], { frame: one }); assert.equal(r[0].item, two); assert.equal(r.find((x) => x.item === one).have, 2, 'what the frame takes is not there twice');
  const C = new Craft(), items = [one, two, thing('fibre', { springy: 4, light: 4 })]; C.ideas.push('bike'); const picks = bestPicks('bike', items); assert(C.can('bike', picks)); assert(C.shapes(items).find((s) => s.plan === 'bike').ready); assert(C.make('bike', picks, items)); assert(items.every((x) => x.count >= 0));
  // against trying them all, one place at a time
  const pool = wild.filter((_, i) => i % 9 === 0).map((x) => ({ ...x, count: 99 })); for (const P of Object.values(PLANS)) P.slots.forEach((s, i) => { const Q = rank(P.id, i, pool), k = (ROWS[P.id][0]).key; if (Q.length > 1) { const best = Q[0].stats[k], most = Math.max(...Q.map((x) => x.stats[k])); assert(Q[0].best && best >= most - 1e-9, `${P.id} ${s.id}: ${best} of ${most}`); } });
  console.log('ok');
}
