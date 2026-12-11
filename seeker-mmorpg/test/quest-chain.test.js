// The story has no holes: whatever you have done, if you are on no quest, someone is offering
// you one. Quests your spirit gives are left out (they wait for a level, and for one class);
// what people offer has to carry you on its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content as c } from './helpers.js';
import { SPIRIT, STEP } from '../src/sim/content.js';
import { createWorld, enterWorld, newChanges } from '../src/sim/index.js';
import { questToOffer, acceptQuest, advanceQuest, stageOf, questDone, questShip } from '../src/sim/systems/quest.js';
import { spawnShip } from '../src/sim/systems/ship.js';

const people = c.quests.map((q, i) => i).filter((q) => c.quests[q].giver !== SPIRIT && !c.quests[q].auto);
const opening = c.quests.findIndex((q) => q.auto);
const shipQuest = c.questId['plate-and-wire'];

// Who would offer what, having done the quests in `done`, with a ship or not (questToOffer, by
// the content alone).
const offered = (done, ship) => people.filter((q) => {
  const x = c.quests[q];
  if (done.has(q) && !x.repeat) return false;
  if (x.ship && !ship) return false;
  return x.needs < 0 || done.has(x.needs);
});

test('whatever you have done, someone offers you work', () => {
  // Offers only grow as quests are done, so a hole would be a set of done quests that offers
  // nothing new; the least such set is what doing every offer in turn comes to. Taken at its
  // worst: you build no ship until a quest makes you.
  const done = new Set([opening]);
  for (;;) {
    const ship = done.has(shipQuest);
    const now = offered(done, ship).filter((q) => !done.has(q));
    if (!now.length) break;
    for (const q of now) done.add(q);
  }
  const left = people.filter((q) => !done.has(q)).map((q) => c.quests[q].id);
  assert.deepEqual(left, [], 'quests nobody ever comes to offer');
  assert.ok(offered(done, true).length, 'with everything done, someone still has work: the story does not just stop');
});

test('the quest that has you build a ship cannot be done without one, and it comes before every quest that waits for one', () => {
  assert.ok(c.quests[shipQuest].steps.some((s) => s.type === STEP.SHIP));
  const before = (q, a) => { for (let x = c.quests[q].needs; x >= 0; x = c.quests[x].needs) if (x === a) return true; return false; };
  const firstWatch = c.questId['first-watch'];
  assert.ok(before(shipQuest, firstWatch) && !c.quests[shipQuest].ship);
  for (const q of people) if (c.quests[q].ship) assert.ok(before(q, firstWatch), `${c.quests[q].id} comes after first-watch, as the ship's quest does`);
});

test('building a ship does the step that waits for one; having one already does it at once', () => {
  const world = createWorld(c, 3), ch = newChanges();
  const p = enterWorld(world, ch, 'ana', 'Ana');
  const P = world.players.cols, w = c.quests.length;
  const q = shipQuest, at = c.quests[q].steps.findIndex((s) => s.type === STEP.SHIP);
  P.quest[p * w + q] = at + 1; // on the step
  questShip(world, ch, p, world.tick);
  assert.equal(stageOf(world, p, q), at + 1, 'no ship, no step');
  spawnShip(world, ch, p, c.ships.designId.skiff, 0, world.tick);
  assert.equal(stageOf(world, p, q), at + 2, 'the ship does it');
  P.quest[p * w + q] = at; // the step before it, done with a ship already had: it is done as it begins
  advanceQuest(world, ch, p, q, world.tick);
  assert.equal(stageOf(world, p, q), at + 2);
});

test('the work at the end is offered again each time it is done', () => {
  const world = createWorld(c, 3), ch = newChanges();
  const p = enterWorld(world, ch, 'ana', 'Ana');
  const P = world.players.cols, w = c.quests.length;
  const end = people.find((q) => c.quests[q].repeat);
  assert.ok(end !== undefined, 'a quest repeats');
  for (let q = 0; q < w; q++) if (q !== end) P.quest[p * w + q] = c.quests[q].steps.length + 1; // all else done
  const kind = c.quests[end].giver;
  assert.equal(questToOffer(world, p, kind), end);
  acceptQuest(world, ch, p, end, world.tick);
  assert.equal(stageOf(world, p, end), 1);
  assert.equal(questToOffer(world, p, kind), -1, 'not while it is under way');
  P.quest[p * w + end] = c.quests[end].steps.length + 1;
  assert.ok(questDone(world, p, end));
  assert.equal(questToOffer(world, p, kind), end, 'and again');
  acceptQuest(world, ch, p, end, world.tick);
  assert.equal(stageOf(world, p, end), 1, 'begun again from the start');
});
