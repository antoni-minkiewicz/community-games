// The quest list tells you when a thing to bring takes a search: wantedOdds says how often
// it turns up while a quest wants it, and from what.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content as c } from './helpers.js';
import { wantedOdds } from '../src/sim/systems/quest.js';

const item = (id) => c.items.findIndex((x) => x?.id === id);
const named = (o) => (o.npc ? c.npcKinds[o.npc].id : c.nodeKinds[o.node].id);

test('the rime shard is a search: about 1 in 3 from thornbacks and wolves, 1 in 4 from shrubs', () => {
  const odds = wantedOdds(c, item('shard')).map((o) => [named(o), o.inN]);
  assert.deepEqual(odds.find((o) => o[0] === 'thornback'), ['thornback', 3]);
  assert.deepEqual(odds.find((o) => o[0] === 'shrub'), ['shrub', 4]);
  assert.ok(odds[0][1] >= 2);
});

test('a pelt comes with every kill: no search', () => {
  assert.equal(wantedOdds(c, item('pelt'))[0].inN, 1);
});
