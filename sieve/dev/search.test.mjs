// node dev/search.test.mjs: the search list keeps what one puts there, forgets what was made, and knows which piece is worth pointing at
import assert from 'node:assert/strict';
import { Craft } from '../src/craft/bench.js';
import { PLANS } from '../src/craft/plans.js';
import { MOST, clean, toggle, has, wants, findIn, lead, keyOf } from '../src/craft/search.js';
let id = 1; const thing = (kind, props = {}, count = 9, o = {}) => ({ kind, species: ++id, name: `${kind} ${id}`, count, band: 1, props: { hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...props }, ...o });
const engine = { plan: 'bike', slot: 'engine' }, frame = { plan: 'bike', slot: 'frame' }, poor = thing('metal', { live: 1 }), fine = thing('metal', { live: 4 }), wood = thing('wood', { live: 5 });
{ // on it, off it, and full
  const L = []; assert.equal(toggle(L, engine), true); assert(has(L, { ...engine })); assert.equal(toggle(L, engine), false); assert.equal(L.length, 0); for (let i = 0; i < MOST; i++) toggle(L, { species: i }); assert.equal(toggle(L, engine), null); assert.equal(L.length, MOST);
  assert.deepEqual(clean([engine, engine, { plan: 'nothing', slot: 'x' }, { plan: 'bike', slot: 'wheel' }, null, { species: 7 }]), [engine, { species: 7 }]); assert.deepEqual(clean(undefined), []); assert.notEqual(keyOf(engine), keyOf(frame));
}
{ // what fits, and what to point at
  assert(wants(engine, fine) && !wants(engine, wood) && wants({ species: wood.species }, wood)); assert.equal(findIn(engine, [poor, wood, fine]), fine, 'the best'); assert.equal(findIn(engine, [poor, fine], poor.species), poor, 'or what one has begun with'); assert.equal(findIn(engine, [wood]), null); assert.equal(lead(engine, poor, [fine]), poor); assert.equal(lead(engine, null, [poor, fine]), fine); assert.equal(findIn({ species: poor.species }, [fine, poor]), poor);
}
{ // the list lives with the craft: saved, taken over from the one material there was before, and cleared by making the thing
  const old = new Craft({ track: 42 }); assert.deepEqual(old.search, [{ species: 42 }]); const C = new Craft(); C.ideas.push('bike'); assert.equal(C.seekPlan('bike', [thing('fibre', { springy: 3 })]), 2, 'only what is missing'); assert(C.seeks(engine) && C.seeks(frame) && !C.seeks({ plan: 'bike', slot: 'seat' })); C.seekPlan('bike', []); assert.equal(C.search.length, 3); C.seek({ species: 5 });
  const again = new Craft(JSON.parse(JSON.stringify(C.save()))); assert.deepEqual(again.search, C.search); const items = [thing('metal', { hard: 4, live: 2 }, 20), thing('fibre', { springy: 3 })], q = C.places('bike', items); assert(q.every((s) => s.full)); assert(C.make('bike', Object.fromEntries(q.map((s) => [s.slot, s.best])), items)); assert.deepEqual(C.search, [{ species: 5 }], 'what is made is no longer looked for');
  const few = C.places('bike', [thing('metal', { live: 3 }, 6)]); assert.equal(few[0].have, 5); assert.equal(few[1].have, 1, 'one heap is not counted twice'); assert(Object.keys(PLANS).every((p) => C.places(p, []).every((s) => !s.full && s.have === 0)));
}
console.log('ok');
