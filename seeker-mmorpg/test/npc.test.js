import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content, campContent } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, advance, C, S, NPC, NPC_BASE, DIALOG } from '../src/sim/index.js';
import { rebuild, npcHome } from '../src/sim/world.js';
import { hits, dist, UNIT } from '../src/sim/motion.js';
import { walkable } from '../src/sim/map.js';
import { SPIRIT } from '../src/sim/content.js';
import { createHost } from '../src/host/host.js';

const spawnOf = (id, c = content) => c.spawns.findIndex((s) => s.id === id);
// the n-th (from 0) spawn of a kind: creatures are named by where they live, not numbered
const kindAt = (kind, n = 0, c = content) => c.spawns.map((s, i) => (s.kind === c.npcKindId[kind] ? i : -1)).filter((i) => i >= 0)[n];
const mid = (t) => t * UNIT + UNIT / 2;

// A player set down at a spot (in units), with the world's indexes made to match.
function putAt(world, p, x, y) {
  const P = world.players.cols;
  P.x[p] = x; P.y[p] = y;
  rebuild(world);
}

// A free spot beside an npc, within reach.
function besideNpc(world, n) {
  const N = world.npcs.cols;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const x = N.x[n] + dx * 200, y = N.y[n] + dy * 200;
    if (!hits(world.content.map, x, y, world.content.rules.radius)) return [x, y];
  }
  throw new Error('no room beside npc ' + n);
}

function setup(seed = 7, c = content) {
  const world = createWorld(c, seed);
  const ch = newChanges();
  const p = enterWorld(world, ch, 'ana', 'Ana');
  return { world, p };
}

const run = (world, ticks, intents = () => [], until = null) => {
  const out = [];
  for (let i = 0; i < ticks && !(until && until()); i++) out.push(step(world, intents(world.tick)));
  return out;
};
const told = (chs, p, kind) => chs.flatMap((ch) => (ch.player.get(p) || []).filter((m) => m[0] === kind));

// (That every creature's home can be walked to from the landing is made sure of when the
// strip's index is made: tools/strip-index.mjs leaves out the homes it cannot reach.)
test('every spawn stands on open ground, and the people stand near the camp', () => {
  const map = content.map;
  const [sx, sy] = content.rules.start;
  for (const sp of content.spawns) {
    if (sp.trial) continue;
    assert.ok(walkable(map, sp.x, sp.y), `${sp.id} stands on open ground`);
    assert.ok(!hits(map, mid(sp.x), mid(sp.y), content.rules.radius), `${sp.id} is not inside anything`);
  }
  for (const id of ['olun', 'ise', 'maro', 'fen', 'tam']) {
    const sp = content.spawns[spawnOf(id)];
    assert.ok(Math.hypot(sp.x - sx, sp.y - sy) < 40, `${id} stands near the camp`);
  }
  for (const q of content.quests) assert.ok(q.giver === SPIRIT || content.npcKinds[q.giver].talk, `${q.id}'s giver can be talked to`);
});

test('people and creatures wander near home, never into anything, and a watcher can follow them', () => {
  const world = createWorld(content, 3);
  const host = createHost({ world });
  const s = host.join('ana');
  const got = [];
  s.onNews((t) => got.push(...JSON.parse(t)));
  const N = world.npcs.cols;
  for (let t = 0; t < 4000; t++) {
    host.tick();
    for (let n = 0; n < world.npcs.count; n++) {
      if (N.state[n] === NPC.DEAD) continue;
      assert.ok(!hits(content.map, N.x[n], N.y[n], content.rules.radius), 'nobody stands inside anything');
      const k = content.npcKinds[content.spawns[n].kind];
      const [hx, hy] = npcHome(world, n);
      assert.ok(dist(N.x[n], N.y[n], hx, hy) <= (k.wander * 1.5 + Math.max(k.leash, 2)) * UNIT, `${content.spawns[n].id} stays near home`);
    }
  }
  const moved = new Set();
  for (let n = 0; n < world.npcs.count; n++) { const [hx, hy] = npcHome(world, n); if (N.x[n] !== hx || N.y[n] !== hy) moved.add(n); }
  assert.ok(moved.size >= 5, 'the wanderers have wandered');
  // from the last course the watcher heard of, each one in view is exactly where the host has it
  const last = new Map();
  for (const m of got) {
    if (m[0] === S.MOVE && m[1] >= NPC_BASE) last.set(m[1], m);
    else if (m[0] === S.NPC) last.set(m[1], [S.MOVE, m[1], world.tick, 0, 0, m[3], m[4], 0, 0, 0, 0, 0]); // standing there
    else if (m[0] === S.LEAVE) last.delete(m[1]);
  }
  let checked = 0;
  for (const [who, mv] of last) {
    const n = who - NPC_BASE;
    if (!s.chunks.has(Math.floor(N.y[n] / UNIT / content.rules.chunk) * 256 + Math.floor(N.x[n] / UNIT / content.rules.chunk))) continue;
    const k = content.npcKinds[content.spawns[n].kind];
    const m = { x: mv[5], y: mv[6], fx: 0, fy: 0, hx: 0, hy: 0, wOn: mv[9], wx: mv[10], wy: mv[11] };
    for (let t = mv[2]; t < world.tick; t++) advance(content.map, k.speed || content.rules.speed, content.rules.radius, m);
    assert.deepEqual([m.x, m.y], [N.x[n], N.y[n]], `the watcher agrees where ${content.spawns[n].id} is`);
    checked++;
  }
  assert.ok(checked >= 3);
});

test('a marten fought to the end drops its pelt, gives experience, and comes back at home', () => {
  const { world, p } = setup();
  const n = kindAt('marten');
  const N = world.npcs.cols, P = world.players.cols;
  // level the fighter a little so the test is not a coin toss
  P.xp[p * content.skills.length + content.skillId.fight] = content.levels[6];
  putAt(world, p, ...besideNpc(world, n));
  const chs = run(world, 1, () => [[p, C.ATTACK, NPC_BASE + n]]);
  assert.equal(N.state[n], NPC.FIGHT, 'struck, it fights back');
  chs.push(...run(world, 400, undefined, () => N.state[n] === NPC.DEAD));
  assert.equal(N.state[n], NPC.DEAD, 'the marten fell');
  const hits = chs.flatMap((ch) => [...ch.chunk.values()].flat()).filter((m) => m[0] === S.HIT);
  assert.ok(hits.some((m) => m[0] === S.HIT && m[1] === p && m[3] > 0), 'Ana landed blows');
  const pelt = content.itemId.pelt;
  const G = world.ground.cols;
  assert.ok([...Array(world.ground.count).keys()].some((g) => world.ground.alive[g] && G.item[g] === pelt), 'a pelt lies on the ground');
  assert.ok(told(chs, p, S.XP).length > 0, 'experience was told');
  run(world, content.npcKinds[content.npcKindId.marten].respawn + 5);
  assert.equal(N.state[n], NPC.DEAD, 'not while Ana stands by its home');
  putAt(world, p, P.x[p] + 40 * UNIT, P.y[p]);
  run(world, 25);
  assert.equal(N.state[n] === NPC.DEAD, false, 'it came back once she left');
  assert.equal(N.hurt[n], 0, 'whole again');
});

// Thornbacks live on the burn of the scar, in the hot ground; this one is the nearest.
test('a thornback comes for whoever is near; standing still against it, you wake by the fire', () => {
  const { world, p } = setup(11, content);
  const [sx0, sy0] = content.rules.start;
  const n = content.spawns.map((s, i) => [i, s]).filter(([, s]) => s.kind === content.npcKindId.thornback)
    .sort((a, b) => Math.hypot(a[1].x - sx0, a[1].y - sy0) - Math.hypot(b[1].x - sx0, b[1].y - sy0))[0][0];
  const P = world.players.cols;
  putAt(world, p, ...besideNpc(world, n));
  const chs = run(world, 600);
  const down = told(chs, p, S.NOTE).some((m) => m[1] === 6);
  assert.ok(down, 'Ana was knocked down');
  const [sx, sy] = content.rules.start;
  assert.equal(P.hurt[p] <= 2, true, 'and woke nearly whole');
  assert.ok(dist(P.x[p], P.y[p], mid(sx), mid(sy)) < UNIT * 2, 'by the camp fire');
  run(world, 400);
  const N = world.npcs.cols;
  assert.notEqual(N.state[n], NPC.FIGHT, 'the thornback gave up and went home');
});

test('eating berries heals, and health comes back by itself', () => {
  const { world, p } = setup();
  const P = world.players.cols;
  P.hurt[p] = 10; P.healAt[p] = world.tick + content.rules.regen;
  rebuild(world);
  P.packItem[p * content.rules.packSlots] = content.itemId.berries; P.packAmt[p * content.rules.packSlots] = 2;
  run(world, 1, () => [[p, C.EAT, 0]]);
  assert.equal(P.hurt[p], 10 - content.raw.items.berries.heal);
  assert.equal(P.packAmt[p * content.rules.packSlots], 1);
  run(world, content.rules.regen * 3 + 2);
  assert.equal(P.hurt[p], 10 - content.raw.items.berries.heal - 3);
});

test('the first quest, from Warden Ise to the end, then the next one opens', () => {
  const { world, p } = setup();
  const P = world.players.cols, N = world.npcs.cols;
  const q = content.questId['first-watch'];
  const Q = content.quests.length;
  const ise = spawnOf('ise'), olun = spawnOf('olun');
  const talkTo = (n) => { putAt(world, p, ...besideNpc(world, n)); return told(run(world, 1, () => [[p, C.TALK, NPC_BASE + n]]), p, S.DIALOG)[0]; };

  let d = talkTo(olun);
  assert.equal(d[2], DIALOG.NODE, 'Olun has nothing for you yet, only talk');
  d = talkTo(ise);
  assert.equal(d[2], DIALOG.OFFER);
  assert.equal(P.quest[p * Q + q], 0, 'offered, not yet taken on');
  assert.equal(N.state[ise], NPC.IDLE, 'she stopped to talk');
  d = told(run(world, 1, () => [[p, C.CHOOSE, NPC_BASE + ise, 0]]), p, S.DIALOG)[0];
  assert.equal(d[2], DIALOG.ACCEPT);
  assert.equal(P.quest[p * Q + q], 1, 'on the first step');

  d = talkTo(olun);
  assert.equal(d[2], DIALOG.REMIND, 'no berries yet');
  P.packItem[p * content.rules.packSlots + 3] = content.itemId.berries; P.packAmt[p * content.rules.packSlots + 3] = 7;
  d = talkTo(olun);
  assert.equal(d[2], DIALOG.STEP);
  assert.equal(P.packAmt[p * content.rules.packSlots + 3], 2, 'five berries handed over');
  assert.equal(P.quest[p * Q + q], 2);

  // three martens
  P.xp[p * content.skills.length + content.skillId.fight] = content.levels[10];
  const martens = content.spawns.map((s, i) => (s.id.startsWith('marten') ? i : -1)).filter((i) => i >= 0).slice(0, 3);
  for (const m of martens) {
    putAt(world, p, ...besideNpc(world, m));
    run(world, 1, () => [[p, C.ATTACK, NPC_BASE + m]]);
    run(world, 300, undefined, () => N.state[m] === NPC.DEAD);
    assert.equal(N.state[m], NPC.DEAD);
  }
  assert.equal(P.quest[p * Q + q], 3, 'three felled: back to Ise');

  d = talkTo(ise);
  assert.equal(d[2], DIALOG.DONE);
  assert.equal(P.quest[p * Q + q], content.quests[q].steps.length + 1, 'done');
  const has = (item) => { for (let i = 0; i < content.rules.packSlots; i++) if (P.packItem[p * content.rules.packSlots + i] === item) return true; return false; };
  assert.ok(has(content.itemId.token), 'the reward is in the backpack');

  d = talkTo(ise);
  assert.notEqual(d[2], DIALOG.OFFER, 'the thornbacks are too far to walk to: nothing yet without a ship');
  P.ship[p] = 1;
  d = talkTo(ise);
  assert.equal(d[2], DIALOG.OFFER, 'with a ship, she has more work');
  assert.equal(d[3], content.questId.thorns);
});

test('people, creatures, health and quests survive a save mid-fight, and the world carries on the same', () => {
  const a = setup(5), b = setup(5);
  for (const w of [a, b]) {
    const n = kindAt('marten', 1);
    w.world.players.cols.hurt[w.p] = 4;
    w.world.players.cols.quest[w.p * content.quests.length + content.questId['first-watch']] = 2;
    w.world.players.cols.healAt[w.p] = w.world.tick + 3;
    putAt(w.world, w.p, ...besideNpc(w.world, n));
    run(w.world, 1, () => [[w.p, C.ATTACK, NPC_BASE + n]]);
    run(w.world, 13);
  }
  const text = packSave(toSave(b.world));
  assert.ok(text.includes(`"npc":"${content.spawns[kindAt('marten', 1)].id}"`));
  assert.match(text, /"first-watch":\[2,0\]/);
  const c = fromSave(content, unpackSave(text));
  assert.equal(hashWorld(c), hashWorld(b.world), 'nothing lost in the save');
  assert.equal(packSave(toSave(c)), text, 'the save is stable');
  run(a.world, 900); run(c, 900);
  assert.equal(hashWorld(c), hashWorld(a.world));
});
