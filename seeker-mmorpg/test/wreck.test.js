// The wreck of part 1 (plans/story/part-1-the-camp.md, "Counting crates"): the inspectors'
// tins and the things to read in the store, a quest step that asks only that you carry
// something, what a giver hands over on taking a quest on, and the Lodger's hard front, its
// dive at half health and the crabs that wake with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campContent as content, landContent } from './helpers.js';
import { STEP } from '../src/sim/content.js';
import { createWorld, step, enterWorld, newChanges, toSave, fromSave, packSave, unpackSave, hashWorld, C, S, NPC, NPC_BASE, UNIT } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { dist, hits } from '../src/sim/motion.js';
import { startFight, throughFront, kindOf } from '../src/sim/systems/npc.js';
import { hurtNpc } from '../src/sim/systems/class.js';
import { give, countItem } from '../src/sim/systems/pack.js';
import { createTrail } from '../src/client/trail.js';

const c = content;
const Q = c.quests.length;
const crates = c.questId['counting-crates'], boat = c.questId['last-boat'];
const kindAt = (kind, n = 0) => c.spawns.map((s, i) => (s.kind === c.npcKindId[kind] ? i : -1)).filter((i) => i >= 0)[n];
const all = (chs, kind) => chs.flatMap((ch) => [...ch.chunk.values()].flat().filter((m) => m[0] === kind));
const run = (world, ticks, intents = () => []) => { const out = []; for (let i = 0; i < ticks; i++) out.push(step(world, intents(world.tick))); return out; };
function putAt(world, p, x, y) { const P = world.players.cols; P.x[p] = x; P.y[p] = y; rebuild(world); }
function player(seed = 3, level = 4) {
  const world = createWorld(c, seed);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level });
  return { world, p, P: world.players.cols };
}
const nodesOf = (cc, kind) => cc.map.nodes.kind.map((k, n) => (k === cc.nodeKindId[kind] ? n : -1)).filter((n) => n >= 0);

test('the store holds three heaps of tins and three things to read, on the old map and the land', () => {
  for (const cc of [c, landContent]) {
    const [sx, sy] = cc.map.marks['wreck.store'];
    const tins = nodesOf(cc, 'tins');
    assert.equal(tins.length, 3);
    for (const n of tins) assert.ok(Math.hypot(cc.map.nodes.x[n] - sx, cc.map.nodes.y[n] - sy) <= 8, 'near the store');
    for (const k of ['page', 'ledger', 'husk']) {
      assert.equal(nodesOf(cc, k).length, 1, k);
      assert.ok(cc.nodeKinds[cc.nodeKindId[k]].read);
      assert.ok(cc.raw.strings.nodes[k].read.length, `${k} has words`);
    }
  }
});

test('counting crates: the tins are salvaged, the light is spoken to, the tins go to Fen', () => {
  const steps = c.quests[crates].steps;
  assert.deepEqual(steps.map((s) => s.type), [STEP.GO, STEP.GO, STEP.KILL, STEP.HAVE, STEP.TALK, STEP.BRING]);
  assert.equal(c.raw.strings.quests['counting-crates'].steps.length, steps.length, 'each step has its words');
  const tins = c.itemId['store-tins'];
  assert.equal(steps[3].item, tins);
  assert.equal(steps[5].item, tins);
  assert.equal(c.nodeKinds[c.nodeKindId.tins].item, tins);
});

test('a step to carry something is done when it comes into the pack, or at once if it is there', () => {
  const tins = c.itemId['store-tins'];
  {
    const { world, p, P } = player();
    P.quest[p * Q + crates] = 4; // salvage the store
    const ch = newChanges();
    give(world, ch, p, tins, 2, world.tick);
    assert.equal(P.quest[p * Q + crates], 4, 'two is not three');
    give(world, ch, p, tins, 1, world.tick);
    assert.equal(P.quest[p * Q + crates], 5, 'three: on to the light');
    assert.ok((ch.player.get(p) || []).some((m) => m[0] === S.QUEST && m[1] === crates && m[2] === 5), 'and told so');
  }
  {
    const { world, p, P } = player();
    P.quest[p * Q + crates] = 3; // the Lodger
    give(world, newChanges(), p, tins, 3, world.tick);
    const lodger = kindAt('lodger');
    world.npcs.cols.hurt[lodger] = kindOf(world, lodger).hp - 1;
    hurtNpc(world, newChanges(), p, lodger, 5, world.tick);
    assert.equal(P.quest[p * Q + crates], 5, 'the Lodger falls with the tins already carried: the salvage step is done as it begins');
  }
});

test('salvaging a heap of tins: one lot each, then it is picked over', () => {
  const { world, p, P } = player(11);
  const n = nodesOf(c, 'tins')[0], map = c.map;
  // stand beside the heap, on open ground
  const x0 = map.nodes.x[n] * UNIT + UNIT / 2, y0 = map.nodes.y[n] * UNIT + UNIT / 2;
  const at = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x0 + dx * 200, y0 + dy * 200]).find(([x, y]) => !hits(map, x, y, c.rules.radius));
  putAt(world, p, ...at);
  const tins = c.itemId['store-tins'];
  run(world, 200, (t) => (t % 10 === 0 && !countItem(world, p, tins) ? [[p, C.USE, 0, map.nodes.x[n], map.nodes.y[n], 0]] : []));
  assert.equal(countItem(world, p, tins), 1);
  assert.ok(world.nodeReady[n] > world.tick, 'picked over for a while');
  assert.equal(P.act[p], 0);
});

test('a thing to read gives nothing and starts nothing', () => {
  const { world, p, P } = player();
  const n = nodesOf(c, 'page')[0], map = c.map;
  putAt(world, p, map.nodes.x[n] * UNIT + UNIT / 2 + 230, map.nodes.y[n] * UNIT + UNIT / 2);
  const chs = run(world, 1, () => [[p, C.USE, 0, map.nodes.x[n], map.nodes.y[n], 0]]);
  assert.equal(P.act[p], 0);
  assert.equal(all(chs, S.ACT).length, 0);
  assert.ok(!(chs[0].player.get(p) || []).some((m) => m[0] === S.PACK), 'nothing comes into the pack');
});

test('the last boat: Olun hands over his rain hat as you take it on', () => {
  const { world, p, P } = player();
  P.quest[p * Q + crates] = c.quests[crates].steps.length + 1;
  P.quest[p * Q + c.questId.opening] = c.quests[c.questId.opening].steps.length + 1;
  const olun = kindAt('olun'), hat = c.itemId['rain-hat'];
  putAt(world, p, world.npcs.cols.x[olun] + 200, world.npcs.cols.y[olun]);
  const chs = run(world, 1, () => [[p, C.TALK, NPC_BASE + olun]]);
  assert.ok((chs[0].player.get(p) || []).some((m) => m[0] === S.DIALOG && m[3] === boat), 'he offers it');
  run(world, 1, () => [[p, C.CHOOSE, NPC_BASE + olun, 0]]);
  assert.equal(P.quest[p * Q + boat], 1, 'taken on');
  assert.equal(countItem(world, p, hat), 1, 'the hat, at once');
  assert.deepEqual(c.quests[boat].items, [], 'and not again at the end');
});

// ---------------------------------------------------------------- the Lodger

// A warden in front of the Lodger, which has turned on them.
function facing(seed = 7) {
  const { world, p, P } = player(seed, 6);
  const n = kindAt('lodger'), N = world.npcs.cols;
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [N.x[n] + dx * 220, N.y[n] + dy * 220]).find(([x, y]) => !hits(c.map, x, y, c.rules.radius));
  putAt(world, p, ...spot);
  startFight(world, newChanges(), n, p, world.tick);
  N.fx[n] = Math.round(((P.x[p] - N.x[n]) * 1024) / dist(N.x[n], N.y[n], P.x[p], P.y[p]));
  N.fy[n] = Math.round(((P.y[p] - N.y[n]) * 1024) / dist(N.x[n], N.y[n], P.x[p], P.y[p]));
  return { world, p, P, n, N };
}

test('its shell turns most of a blow from in front, none from the side', () => {
  const { world, p, P, n, N } = facing();
  assert.equal(throughFront(world, n, p, 10), 5, 'in front: half');
  // to its side
  P.x[p] = N.x[n] - ((N.fy[n] * 220) >> 10); P.y[p] = N.y[n] + ((N.fx[n] * 220) >> 10);
  assert.equal(throughFront(world, n, p, 10), 10, 'from the side, all of it');
  const crab = kindAt('slate-crab');
  assert.equal(throughFront(world, crab, p, 10), 10, 'a crab has no hard front');
});

test('the crabs of the store wake when the Lodger does, and come for the same player', () => {
  const { world, p } = facing();
  const N = world.npcs.cols;
  for (let i = 0; i < 4; i++) {
    const k = kindAt('slate-crab', i);
    assert.equal(N.state[k], NPC.FIGHT, `crab ${i + 1}`);
    assert.equal(N.target[k], p + 1);
  }
  // and a crab struck first does not wake the Lodger
  const { world: w2, p: p2 } = player(9);
  startFight(w2, newChanges(), kindAt('slate-crab'), p2, w2.tick);
  assert.notEqual(w2.npcs.cols.state[kindAt('lodger')], NPC.FIGHT);
});

test('at half health it goes under once and comes up elsewhere in the store', () => {
  const { world, p, n, N } = facing();
  const hp = kindOf(world, n).hp;
  const x = N.x[n], y = N.y[n];
  const ch = newChanges();
  hurtNpc(world, ch, p, n, Math.ceil(hp / 2) + 2, world.tick); // a hard front: more than half is asked for
  if (N.hurt[n] * 2 < hp) hurtNpc(world, ch, p, n, hp, world.tick); // still not: anything more
  assert.ok(N.hurt[n] * 2 >= hp && N.hurt[n] < hp, 'hurt to half, still standing');
  assert.equal(N.dived[n], 1);
  assert.ok(x !== N.x[n] || y !== N.y[n], 'somewhere else');
  const [sx, sy] = [c.spawns[n].x, c.spawns[n].y];
  assert.ok(Math.max(Math.abs((N.x[n] >> 8) - sx), Math.abs((N.y[n] >> 8) - sy)) <= 4, 'near home');
  const dives = all([ch], S.DIVE);
  assert.equal(dives.length, 1);
  assert.deepEqual(dives[0], [S.DIVE, NPC_BASE + n, N.x[n], N.y[n]]);
  // a save while it is under loads the same
  const copy = fromSave(c, unpackSave(packSave(toSave(world))));
  assert.equal(hashWorld(copy), hashWorld(world));
  // once a life
  const ch2 = newChanges();
  hurtNpc(world, ch2, p, n, 1, world.tick);
  assert.equal(all([ch2], S.DIVE).length, 0);
});

test('the trail leads to the heaps for a carry step', () => {
  const trail = createTrail(c);
  const words = { npc: () => 'npc', item: () => 'tins', node: () => 'heap', spot: 'spot', vat: 'vat' };
  const t = trail.where(crates, 4, { ents: [], words, have: () => 0 });
  assert.equal(t.kind, 'area');
  assert.equal(t.name, 'tins · heap');
  const [sx, sy] = c.map.marks['wreck.store'];
  assert.ok(Math.hypot(t.x - sx, t.y - sy) < 8);
});
