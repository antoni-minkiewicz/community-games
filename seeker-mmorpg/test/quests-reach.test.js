// Every quest can be done on the land as it is: what it asks you to fell lives there, what it
// asks you to bring can be found, and what is too far to walk to waits until you have a ship.
// And creatures come back in a way that makes sense: not in front of you, and the store's
// slate crabs only with their Lodger.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { content as c } from './helpers.js';
import { STEP, SPIRIT } from '../src/sim/content.js';
import { createWorld, step, enterWorld, newChanges, NPC, UNIT } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { killNpc, npcAlive, kindOf } from '../src/sim/systems/npc.js';
import { questToOffer, questWants } from '../src/sim/systems/quest.js';

const FAR = 500; // tiles from where a quest is given: past this, it is for those with a ship
const Q = c.quests.length;
const kindAt = (kind, n = 0) => c.spawns.map((s, i) => (s.kind === c.npcKindId[kind] ? i : -1)).filter((i) => i >= 0)[n];
const run = (world, ticks) => { for (let i = 0; i < ticks; i++) step(world, []); };
function putAt(world, p, x, y) { const P = world.players.cols; P.x[p] = x; P.y[p] = y; rebuild(world); }

// Duplicate keys in a JSON object are silently dropped by JSON.parse: the last one wins. That
// is how the wreck's crab once took the place of the shore crab.
function duplicateKeys(text) {
  const found = [];
  const stack = [];
  let i = 0;
  const str = () => { let s = ''; i++; while (text[i] !== '"') { if (text[i] === '\\') s += text[i++]; s += text[i++]; } i++; return s; };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      const s = str();
      let j = i; while (/\s/.test(text[j])) j++;
      const top = stack[stack.length - 1];
      if (text[j] === ':' && top instanceof Set) { if (top.has(s)) found.push(s); top.add(s); }
    } else if (ch === '{') { stack.push(new Set()); i++; } else if (ch === '[') { stack.push(null); i++; } else if (ch === '}' || ch === ']') { stack.pop(); i++; } else i++;
  }
  return found;
}

test('no content file names the same key twice in one object', () => {
  for (const f of readdirSync(new URL('../content/', import.meta.url)).filter((f) => f.endsWith('.json'))) {
    assert.deepEqual(duplicateKeys(readFileSync(new URL(`../content/${f}`, import.meta.url), 'utf8')), [], f);
  }
});

test('the shore crabs are crabs, and the store keeps its own slate crabs', () => {
  assert.equal(kindOf({ content: c }, kindAt('crab')).hp, 0, 'a shore crab cannot be fought');
  assert.ok(c.spawns.filter((s) => s.kind === c.npcKindId.crab).length >= 10, 'they live on the shore');
  assert.equal(c.spawns.filter((s) => s.kind === c.npcKindId['slate-crab']).length, 4);
});

// Where a quest is given: its giver's home (a spirit's quest, its place).
const giverAt = (q) => (q.giver === SPIRIT ? q.where : (() => { const s = c.spawns.find((x) => x.kind === q.giver); return s && [s.x, s.y]; })());
const nearest = (from, pts) => Math.min(Infinity, ...pts.map(([x, y]) => Math.hypot(x - from[0], y - from[1])));
const homesOf = (kind) => c.spawns.filter((s) => s.kind === kind && !s.trial).map((s) => [s.x, s.y]);
function sourcesOf(item) {
  const pts = [];
  const map = c.map;
  for (let n = 0; n < map.nodes.x.length; n++) {
    const k = c.nodeKinds[map.nodes.kind[n]];
    if (k.item === item || k.rareItem === item || k.loot.some(([i]) => i === item)) pts.push([map.nodes.x[n], map.nodes.y[n]]);
  }
  for (const s of c.spawns) if (!s.trial && c.npcKinds[s.kind].drops.some((d) => d.item === item && d.chance > 0)) pts.push([s.x, s.y]);
  return pts;
}

test('every quest can be done: what it asks you to fell lives here, what it asks you to bring can be found', () => {
  for (const q of c.quests) {
    for (const [si, s] of q.steps.entries()) {
      if (s.type === STEP.KILL) assert.ok(homesOf(s.npc).length, `${q.id} step ${si + 1}: ${c.npcKinds[s.npc].id} lives somewhere`);
      if (s.type === STEP.BRING || s.type === STEP.HAVE) {
        const given = q.acceptItems.some(([i]) => i === s.item) || q.steps.slice(0, si).some((x) => x.gives.some(([i]) => i === s.item));
        assert.ok(given || sourcesOf(s.item).length, `${q.id} step ${si + 1}: ${c.items[s.item].id} can be found`);
      }
    }
  }
});

test('a quest that does not wait for a ship keeps its work within a walk of where it is given', () => {
  for (const q of c.quests) {
    const from = giverAt(q);
    if (!from || q.ship) continue;
    for (const [si, s] of q.steps.entries()) {
      const what = `${q.id} step ${si + 1}`;
      let d = 0;
      if (s.at) d = nearest(from, [s.at]);
      if (s.type === STEP.KILL) d = nearest(from, homesOf(s.npc));
      if (s.type === STEP.TALK || s.type === STEP.BRING) d = Math.max(d, nearest(from, homesOf(s.npc)));
      if ((s.type === STEP.BRING || s.type === STEP.HAVE) && !q.steps.slice(0, si).some((x) => x.gives.some(([i]) => i === s.item))) {
        d = Math.max(d, nearest(from, sourcesOf(s.item)));
      }
      assert.ok(d <= FAR, `${what} is ${Math.round(d)} tiles away: too far to walk, so the quest should wait for a ship ("ship": true)`);
    }
  }
});

test('a quest that waits for a ship is offered only once you have one', () => {
  const thorns = c.questId.thorns;
  assert.ok(c.quests[thorns].ship);
  const world = createWorld(c, 3);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level: 4 });
  const P = world.players.cols;
  P.quest.fill(0);
  for (const id of ['opening', 'first-watch']) P.quest[p * Q + c.questId[id]] = c.quests[c.questId[id]].steps.length + 1;
  assert.notEqual(questToOffer(world, p, c.npcKindId.ise), thorns, 'no ship: Ise does not send you up the scar');
  P.ship[p] = 1;
  assert.equal(questToOffer(world, p, c.npcKindId.ise), thorns, 'a ship: now she does');
});

test('what a quest asks you to bring turns up more often for you', () => {
  const world = createWorld(c, 3);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level: 4 });
  const P = world.players.cols, pelts = c.questId['old-pelts'], shard = c.itemId.shard;
  assert.ok(!questWants(world, p, shard));
  P.quest[p * Q + pelts] = 3; // bring a rime shard to Maro
  assert.ok(questWants(world, p, shard));
  const N = world.npcs.cols, tb = kindAt('thornback');
  for (let t = 0; t < 200; t++) { N.state[tb] = NPC.IDLE; killNpc(world, newChanges(), tb, p, world.tick + t); }
  let shards = 0;
  for (let g = 0; g < world.ground.count; g++) if (world.ground.alive[g] && world.ground.cols.item[g] === shard) shards++;
  assert.ok(shards > 40, `a thornback drops a rime shard about one time in three for someone who needs it (${shards} of 200)`);
});

test('a creature does not come back in front of you, but does once you leave', () => {
  const world = createWorld(c, 3);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level: 4 });
  const m = kindAt('marten');
  const [hx, hy] = [c.spawns[m].x * UNIT + UNIT / 2, c.spawns[m].y * UNIT + UNIT / 2];
  putAt(world, p, hx + 2 * UNIT, hy);
  killNpc(world, newChanges(), m, p, world.tick);
  const k = kindOf(world, m);
  run(world, k.respawn + 40);
  assert.ok(!npcAlive(world, m), 'you are standing by its home: it waits');
  putAt(world, p, hx + 40 * UNIT, hy);
  run(world, 40);
  assert.ok(npcAlive(world, m), 'you walked off: it is back');
});

test('the store stays clear of slate crabs while the Lodger is down, and they come back with it', () => {
  const world = createWorld(c, 3);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level: 4 });
  putAt(world, p, 10 * UNIT, 10 * UNIT); // far from the wreck
  const lodger = kindAt('lodger'), crabs = [0, 1, 2, 3].map((i) => kindAt('slate-crab', i));
  for (const n of crabs) killNpc(world, newChanges(), n, p, world.tick);
  killNpc(world, newChanges(), lodger, p, world.tick);
  const crabBack = kindOf(world, crabs[0]).respawn, lodgerBack = kindOf(world, lodger).respawn;
  assert.ok(lodgerBack > crabBack);
  run(world, crabBack + 40);
  for (const n of crabs) assert.ok(!npcAlive(world, n), 'the crabs wait for the Lodger');
  run(world, lodgerBack - crabBack);
  assert.ok(npcAlive(world, lodger), 'the Lodger is back');
  for (const n of crabs) assert.ok(npcAlive(world, n), 'and its crabs with it');
});
