// Your spirit's first task (plans/story/part-1-the-camp.md, Quest 7): one per class, given by
// the spirit at its place from class level 5, each an ability used outside a fight. On the land.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { STEP, SPIRIT } from '../src/sim/content.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, S, NPC, UNIT } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { cast } from '../src/sim/systems/class.js';
import { questMoved } from '../src/sim/systems/quest.js';
import { countItem } from '../src/sim/systems/pack.js';
import { createTrail } from '../src/client/trail.js';

const c = content;
const Q = c.quests.length, beat = c.rules.beat;
const opening = c.questId.opening;
const marks = c.map.marks;
const mid = (t) => t * UNIT + UNIT / 2;
const abilityOf = (cls, id) => c.classes[c.classId[cls]].abilities.findIndex((a) => a.id === id);

// A bonded character of this class and level, the opening behind them, standing at a mark.
function seeker(cls, level = 5, seed = 4) {
  const world = createWorld(c, seed);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls, level });
  const P = world.players.cols;
  P.quest[p * Q + opening] = c.quests[opening].steps.length + 1;
  return { world, p, P };
}
// Stand at a mark (plus tiles), and let the quests see it.
function standAt(world, p, mark, dx = 0, dy = 0) {
  const P = world.players.cols, [x, y] = marks[mark];
  P.x[p] = mid(x + dx); P.y[p] = mid(y + dy);
  rebuild(world);
  const ch = newChanges();
  questMoved(world, ch, p, world.tick);
  return ch;
}
const stage = (world, p, id) => world.players.cols.quest[p * Q + c.questId[id]];
const run = (world, ticks) => { for (let i = 0; i < ticks; i++) step(world, []); };
const use = (world, p, cls, id) => { const ch = newChanges(); cast(world, ch, p, abilityOf(cls, id), -1, world.tick); return ch; };
const face = (world, p, mark) => {
  const P = world.players.cols, [x, y] = marks[mark];
  const dx = mid(x) - P.x[p], dy = mid(y) - P.y[p], d = Math.hypot(dx, dy);
  P.fx[p] = Math.round((dx * 1024) / d); P.fy[p] = Math.round((dy * 1024) / d);
};

test('each spirit gives one task, at its place, from level 5, to its own Seeker only', () => {
  for (const [id, cls, where] of [['three-posts', 'warden', 'spirit.rocks'], ['a-warm-stone', 'cantor', 'spirit.shore'], ['three-ranges', 'lancer', 'spirit.gundeck'], ['the-camp-gone', 'augur', 'spirit.fogline']]) {
    const q = c.quests[c.questId[id]];
    assert.equal(q.giver, SPIRIT);
    assert.deepEqual(q.where, marks[where], `${id} is given at ${where}`);
    assert.equal(q.classXp, 400);
    assert.deepEqual(q.items, [[c.itemId.substrate, 3]]);
    assert.ok(c.raw.strings.quests[id].offer && c.raw.strings.quests[id].done, `${id} has the spirit's words`);
    // too low a level: nothing
    let s = seeker(cls, 4);
    standAt(s.world, s.p, where);
    assert.equal(stage(s.world, s.p, id), 0, `${id} waits for level 5`);
    // at level 5, coming to the place begins it, and says so
    s = seeker(cls, 5);
    standAt(s.world, s.p, where, 12, 0);
    assert.equal(stage(s.world, s.p, id), 0, 'not from afar');
    const ch = standAt(s.world, s.p, where, 1, 0);
    assert.equal(stage(s.world, s.p, id), 1, `${id} begins at its place`);
    assert.ok((ch.player.get(s.p) || []).some((m) => m[0] === S.QUEST && m[1] === c.questId[id] && m[2] === 1));
    // no other class's task begins for it
    for (const other of ['three-posts', 'a-warm-stone', 'three-ranges', 'the-camp-gone']) if (other !== id) assert.equal(stage(s.world, s.p, other), 0);
  }
  // not while the opening runs
  const s = seeker('warden', 5);
  s.P.quest[s.p * Q + opening] = 2;
  standAt(s.world, s.p, 'spirit.rocks');
  assert.equal(stage(s.world, s.p, 'three-posts'), 0, 'the opening first');
});

test('the Stone: Brace in each gap of the ring, and stand there eight beats; walking off begins it again', () => {
  const { world, p, P } = seeker('warden');
  standAt(world, p, 'spirit.rocks');
  assert.equal(stage(world, p, 'three-posts'), 1);
  // Brace away from the gap does nothing
  standAt(world, p, 'ring.post1', 4, 0);
  use(world, p, 'warden', 'brace');
  run(world, 10 * beat);
  assert.equal(stage(world, p, 'three-posts'), 1, 'not in the gap');
  // in the gap: braced, then standing
  standAt(world, p, 'ring.post1');
  use(world, p, 'warden', 'brace');
  assert.equal(P.questN[p * Q + c.questId['three-posts']], 1, 'holding');
  run(world, 4 * beat);
  standAt(world, p, 'ring.post1', 3, 0); // walked off
  assert.equal(P.questN[p * Q + c.questId['three-posts']], 0, 'let go');
  run(world, 6 * beat);
  assert.equal(stage(world, p, 'three-posts'), 1, 'not held long enough');
  standAt(world, p, 'ring.post1');
  run(world, 4 * beat); // Brace's wait
  use(world, p, 'warden', 'brace');
  run(world, 8 * beat + 1);
  assert.equal(stage(world, p, 'three-posts'), 2, 'the first post is up');
  for (const [post, st] of [['ring.post2', 3], ['ring.post3', 4]]) {
    standAt(world, p, post);
    run(world, 4 * beat);
    use(world, p, 'warden', 'brace');
    run(world, 8 * beat + 1);
    assert.equal(stage(world, p, 'three-posts'), st, `${post} is up`);
  }
  assert.equal(countItem(world, p, c.itemId.substrate) >= 3, true, 'three substrate, and nothing else');
  assert.equal(P.flag[p * c.flags.length + c.flagId['first-task']], 1, 'the camp can remember it');
});

test('the Tide: a stone from the pool to where the three slept, kept warm with Mend, or it goes cold', () => {
  const { world, p, P } = seeker('cantor');
  const stone = c.itemId['warm-stone'], q = c.questId['a-warm-stone'];
  standAt(world, p, 'spirit.shore');
  standAt(world, p, 'tide.pool');
  assert.equal(stage(world, p, 'a-warm-stone'), 2, 'the stone taken');
  assert.equal(countItem(world, p, stone), 1);
  // no Mend: after four beats it is cold, gone, and the pool is the step again
  run(world, 6 * beat);
  assert.equal(stage(world, p, 'a-warm-stone'), 1, 'gone cold');
  assert.equal(countItem(world, p, stone), 0, 'the cold stone is gone');
  // again, and this time mended every two beats on the way
  standAt(world, p, 'tide.pool');
  assert.equal(stage(world, p, 'a-warm-stone'), 2);
  for (let i = 0; i < 4; i++) { run(world, 2 * beat); use(world, p, 'cantor', 'mend'); }
  assert.equal(stage(world, p, 'a-warm-stone'), 2, 'still warm');
  // arriving without it does nothing
  P.packItem.fill(0); P.packAmt.fill(0);
  standAt(world, p, 'camp.travellers');
  assert.equal(stage(world, p, 'a-warm-stone'), 2, 'nothing to leave');
  run(world, 6 * beat); // cold, back to the pool
  standAt(world, p, 'tide.pool');
  use(world, p, 'cantor', 'mend');
  standAt(world, p, 'camp.travellers');
  assert.equal(stage(world, p, 'a-warm-stone'), 3, 'left in the ash: done');
  assert.equal(countItem(world, p, stone), 0, 'it stays there');
  assert.equal(c.quests[q].steps[1].keep.every, 4);
});

// The gun deck is beside the store: its crabs and the Lodger, felled long ago, for these tests.
function storeEmpty(world) {
  const N = world.npcs.cols;
  c.spawns.forEach((s, n) => { if (s.kind === c.npcKindId['slate-crab'] || s.kind === c.npcKindId.lodger) N.state[n] = NPC.DEAD; });
  rebuild(world);
}

test('the gun: from the gun deck, Reckon facing each of three marks, in order; nothing is fired', () => {
  const { world, p, P } = seeker('lancer');
  storeEmpty(world);
  standAt(world, p, 'spirit.gundeck');
  assert.equal(stage(world, p, 'three-ranges'), 1);
  // facing the wrong way
  face(world, p, 'ferry.quay');
  [P.fx[p], P.fy[p]] = [-P.fx[p], -P.fy[p]];
  use(world, p, 'lancer', 'reckon');
  assert.equal(stage(world, p, 'three-ranges'), 1, 'that is not Ferry');
  for (const [mark, st] of [['ferry.quay', 2], ['fogroad.cairn', 3], ['wreck.bow', 4]]) {
    run(world, 5 * beat); // Reckon's wait
    face(world, p, mark);
    use(world, p, 'lancer', 'reckon');
    assert.equal(stage(world, p, 'three-ranges'), st, `the range of ${mark}`);
  }
  // off the gun deck it would not have counted
  const s = seeker('lancer');
  standAt(s.world, s.p, 'spirit.gundeck');
  standAt(s.world, s.p, 'spirit.gundeck', 8, 0);
  face(s.world, s.p, 'ferry.quay');
  use(s.world, s.p, 'lancer', 'reckon');
  assert.equal(stage(s.world, s.p, 'three-ranges'), 1, 'from the gun deck only');
});

test('the Fog: walk in until the camp is gone, Withdraw there, and come back to the fire', () => {
  const { world, p } = seeker('augur');
  standAt(world, p, 'spirit.fogline');
  assert.equal(stage(world, p, 'the-camp-gone'), 1);
  const [fx, fy] = marks['start.fire'];
  const [lx, ly] = marks['spirit.fogline'];
  // out along the line from the fire through the fog line, to 44 tiles
  const d = Math.hypot(lx - fx, ly - fy), out = (k) => [Math.round(fx + ((lx - fx) * k) / d), Math.round(fy + ((ly - fy) * k) / d)];
  use(world, p, 'augur', 'withdraw');
  assert.equal(stage(world, p, 'the-camp-gone'), 1, 'Withdraw near the camp is not the task');
  const [ax, ay] = out(44);
  standAt(world, p, 'start.fire', ax - fx, ay - fy);
  assert.equal(stage(world, p, 'the-camp-gone'), 2, 'the camp is gone');
  run(world, 9 * beat);
  use(world, p, 'augur', 'withdraw');
  assert.equal(stage(world, p, 'the-camp-gone'), 3, 'withdrawn');
  standAt(world, p, 'start.fire', 2, 0);
  assert.equal(stage(world, p, 'the-camp-gone'), 4, 'back by the fire: done');
});

test('a save while a gap is held loads and goes on the same', () => {
  const { world, p } = seeker('warden');
  standAt(world, p, 'spirit.rocks');
  standAt(world, p, 'ring.post1');
  use(world, p, 'warden', 'brace');
  run(world, 3 * beat);
  const w2 = fromSave(c, unpackSave(packSave(toSave(world))));
  for (let i = 0; i < 7 * beat; i++) { step(world, []); step(w2, []); }
  assert.equal(stage(world, p, 'three-posts'), 2);
  assert.equal(stage(w2, p, 'three-posts'), 2);
  assert.equal(hashWorld(w2), hashWorld(world));
  assert.equal(c.quests[c.questId['three-posts']].steps[0].type, STEP.USE);
});

test('the quest helper leads to where an ability is to be used, then to what to face, and out from the camp', () => {
  const trail = createTrail(c);
  const words = { mark: () => 'x', npc: () => '', item: () => '', node: () => '', spot: '', vat: '' };
  const ctx = (me) => ({ ents: [], words, have: () => 0, vat: null, spot: null, me });
  const ranges = c.questId['three-ranges'], [gx, gy] = marks['spirit.gundeck'];
  let t = trail.where(ranges, 1, ctx([gx + 20, gy]));
  assert.deepEqual([t.x, t.y], [gx + 0.5, gy + 0.5], 'first to the gun deck');
  t = trail.where(ranges, 1, ctx([gx + 0.5, gy + 0.5]));
  assert.deepEqual([t.x, t.y], marks['ferry.quay'].map((v) => v + 0.5), 'then toward Ferry');
  const fog = c.questId['the-camp-gone'], [fx, fy] = marks['start.fire'];
  t = trail.where(fog, 1, ctx([fx, fy]));
  assert.ok(Math.hypot(t.x - fx, t.y - fy) > 42, 'out past where the camp is gone');
  const [lx, ly] = marks['spirit.fogline'];
  assert.ok(Math.hypot(t.x - lx, t.y - ly) < Math.hypot(t.x - fx, t.y - fy), 'on the fog line\'s side');
});
