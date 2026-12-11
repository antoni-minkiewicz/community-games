// The quest trail (src/client/trail.js): each step of the real quests leads somewhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createTrail, areasOf, nearestArea } from '../src/client/trail.js';

const words = { npc: (k) => content.npcKinds[k].id, item: (i) => content.items[i].id, node: (k) => content.nodeKinds[k].id, spot: 'spot', vat: 'vat' };
const ctx = (have = 0) => ({ ents: [], words, have: () => have, spot: [10, 10], vat: [20, 20] });
const trail = createTrail(content);
const q = (id) => content.questId[id];

test('areas: points close together make one, far ones another', () => {
  const a = areasOf([[0, 0], [2, 0], [40, 40]]);
  assert.equal(a.length, 2);
  const near = nearestArea(a, 1, 0);
  assert.equal(near.d, 0); // inside it
  assert.ok(nearestArea(a, 30, 30).area.x > 20);
});

test('the opening leads to Olun, the spot, the vat, then Ise', () => {
  const o = q('opening');
  assert.equal(trail.where(o, 1, ctx()).name, 'olun');
  assert.equal(trail.where(o, 1, ctx()).kind, 'person');
  assert.deepEqual([trail.where(o, 2, ctx()).x, trail.where(o, 2, ctx()).y], [10, 10]);
  assert.equal(trail.where(o, 4, ctx()).name, 'vat');
  assert.equal(trail.where(o, 5, ctx()).name, 'ise');
  assert.equal(trail.where(o, 6, ctx()), null); // done
});

test('bringing: where it grows until you have enough, then the one to bring it to', () => {
  const w = q('first-watch');
  const t = trail.where(w, 1, ctx(0));
  assert.equal(t.kind, 'area');
  assert.ok(t.areas.length >= 1);
  assert.match(t.name, /berries · shrub/);
  assert.equal(trail.where(w, 1, ctx(5)).name, 'olun');
});

test('fighting: where the creatures live', () => {
  const t = trail.where(q('first-watch'), 2, ctx());
  assert.equal(t.kind, 'area');
  assert.equal(t.name, 'marten');
  // a creature dropping what is asked for counts as where it comes from
  const p = trail.where(q('old-pelts'), 1, ctx());
  assert.equal(p.kind, 'area');
  assert.match(p.name, /pelt · marten/);
});
