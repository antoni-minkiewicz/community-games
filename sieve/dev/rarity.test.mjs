// node dev/rarity.test.mjs: how rare a material is said to be, and the cutter it is said to take
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js'; import { makeWorld } from '../src/universe/world.js'; import { ecologyOf } from '../src/essence/ecology.js';
import { RARITY, rarityOf, mineLevel, levelWords, isMatter } from '../src/craft/rarity.js';
import { bandOf, kindOf, propsOf } from '../src/craft/matter.js'; import { findItem, GRADES, VEINS } from '../src/craft/finds.js'; import { beastItem, partItem, BEASTLY } from '../src/beasts/matter.js'; import { scrapItem, SCRAP } from '../src/craft/scrap.js'; 
import { bare } from '../src/game/build.js';
const name = (it) => RARITY[rarityOf(it)].name, of = (...v) => ({ kind: 'metal', species: 1, props: Object.fromEntries(['hard', 'light', 'springy', 'live', 'clear'].map((p, i) => [p, v[i] || 0])) });
assert.deepEqual([of(4, 4), of(5, 4), of(5, 5, 2), of(5, 5, 5), of(5, 5, 5, 2)].map(name), RARITY.map((r) => r.name), 'by the sum of its properties');
for (const k of VEINS) { assert.ok(rarityOf(findItem(k)) >= 2, k); assert.equal(mineLevel(findItem(k)), 4, k); }
for (const [g, k] of Object.entries(GRADES)) { assert.ok(rarityOf(findItem(k)) >= (g >= 9 ? 4 : 3), k); assert.equal(levelWords(findItem(k)), `Cutter level ${g}`); }
for (const h of Object.keys(BEASTLY)) { assert.ok(rarityOf(beastItem(h, true)) >= 2, `what is called rare is rare: ${h}`); assert.ok(rarityOf(beastItem(h)) >= 1); assert.equal(levelWords(beastItem(h)), ''); }
for (const p of Object.keys(SCRAP)) assert.ok(rarityOf(scrapItem(p)) >= 1); assert.ok(isMatter(partItem('fire'))); assert.ok(!isMatter({ kind: 'weapon', props: { hard: 4 } })); assert.ok(!isMatter({ kind: 'water', props: { light: 2 } })); assert.ok(!isMatter({ kind: 'note' }));
// real worlds: the level said is the one the cutter is asked for, also after a machine of the base has held it; most of what lies about is ordinary
Num.build(); const n = [0, 0, 0, 0, 0]; for (const w of [19557, 19110, 321, 1000, 4500].map((q) => makeWorld(q, Num.sunOf(q)))) { const e = ecologyOf(w); for (const s of [...e.flora, ...e.minerals]) { const it = { kind: kindOf(s), species: s.id, seed: s.seed, chord: s.chord, props: propsOf(s), band: bandOf(s) }; assert.equal(mineLevel(bare(it)), bandOf(s), `${s.role} ${s.id}`); n[rarityOf(it)]++; } }
assert.ok(n[0] + n[1] > n[2] + n[3] + n[4], `common things are common: ${n}`); console.log('ok', n.join(' '));
