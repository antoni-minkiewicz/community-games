// Marks on the old camp (test/maps/camp.map.txt, with camp.marks.json), quests that send you to one, what a quest's reward may set, and
// a creature's heavy blow (the wreck of part 1: plans/story/part-1-the-camp.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campContent as content, landContent } from './helpers.js';
import { mapRawContentFromDisk } from '../src/node-content.js';
import { compileContent, STEP } from '../src/sim/content.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, C, S, NPC_BASE } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { hits, dist, norm, UNIT } from '../src/sim/motion.js';
import { walkable } from '../src/sim/map.js';
import { startFight } from '../src/sim/systems/npc.js';
import { createTrail } from '../src/client/trail.js';

const raw = await mapRawContentFromDisk('camp');
const MARKS = ['start.fire', 'start.landing', 'wreck.door', 'wreck.store', 'wreck.heart', 'ferry.quay'];

// The game's content with a few things of the tests' own: a brute with a heavy blow and three
// nippers at the store, and a quest that walks you to the wreck and back to Olun.
function testContent(more = {}) {
  return compileContent({
    ...raw,
    npcs: {
      ...raw.npcs,
      kinds: {
        ...raw.npcs.kinds,
        brute: { hp: 200, hit: 2, accuracy: 60000, leash: 10, every: 1, boss: true, heavy: { every: 2, windup: 2, times: 2.5 }, group: 0.5 },
        nipper: { hp: 5, hit: 1, accuracy: 20000, leash: 4 },
      },
      spawns: [['olun', 29, 45], ['brute', 'wreck.store'], ['nipper', 'wreck.store'], ['nipper', 'wreck.store'], ['nipper', 'wreck.store']],
    },
    quests: {
      ...raw.quests,
      'to-the-wreck': {
        giver: 'olun',
        steps: [{ go: 'wreck.door' }, { go: 'wreck.store', near: 1 }, { talk: 'olun' }],
        reward: { xp: { fight: 10 }, classXp: 400, sets: 'went-to-the-wreck' },
      },
    },
    ...more,
  });
}
const tc = testContent();
const Q = tc.quests.length, walk = tc.questId['to-the-wreck'];
const mid = (t) => t * UNIT + UNIT / 2;
const kindAt = (c, kind, n = 0) => c.spawns.map((s, i) => (s.kind === c.npcKindId[kind] ? i : -1)).filter((i) => i >= 0)[n];

function putAt(world, p, x, y) {
  const P = world.players.cols;
  P.x[p] = x; P.y[p] = y;
  rebuild(world);
}
const run = (world, ticks, intents = () => [], until = null) => {
  const out = [];
  for (let i = 0; i < ticks && !(until && until()); i++) out.push(step(world, intents(world.tick)));
  return out;
};
const all = (chs, kind) => chs.flatMap((ch) => [...ch.chunk.values()].flat().filter((m) => m[0] === kind));
const stage = (world, p) => world.players.cols.quest[p * Q + walk];

// A bonded warden on the to-the-wreck quest, at its first step.
function walker(seed = 5) {
  const world = createWorld(tc, seed);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level: 3 });
  world.players.cols.quest[p * Q + walk] = 1;
  return { world, p };
}

test('the old camp has the marks the land has, on open ground the camp can walk to', () => {
  const map = content.map;
  const [sx, sy] = content.rules.start;
  for (const m of MARKS) {
    const at = map.marks[m];
    assert.ok(at, `no mark "${m}" on the old start map`);
    assert.ok(walkable(map, at[0], at[1]), `${m} is on open ground`);
    assert.equal(map.areaAt(at[0], at[1]), map.areaAt(sx, sy), `${m} can be walked to from the camp`);
    assert.ok(landContent.map.marks[m] || landContent.raw.land.marks[m], `the land has "${m}" too`);
  }
  assert.ok(landContent.map.marks['wreck.store'], 'the store is inside the land\'s window');
});

test('several spawns at one mark stand apart, near it, the same every time', () => {
  const at = tc.map.marks['wreck.store'];
  const homes = tc.spawns.filter((s) => ['brute', 'nipper'].includes(tc.npcKinds[s.kind].id)).map((s) => [s.x, s.y]);
  assert.equal(homes.length, 4);
  assert.deepEqual(homes[0], at, 'the first stands on the mark');
  assert.equal(new Set(homes.map(String)).size, 4, 'no two on one tile');
  for (const [x, y] of homes) assert.ok(Math.max(Math.abs(x - at[0]), Math.abs(y - at[1])) <= 3 && walkable(tc.map, x, y));
  assert.deepEqual(testContent().spawns, tc.spawns);
});

test('a mark no map has is an error; one of the land outside the window is not', () => {
  const bad = { ...raw.quests, lost: { giver: 'olun', steps: [{ go: 'nowhere' }] } };
  assert.throws(() => testContent({ quests: bad }), /mark "nowhere"/);
  assert.throws(() => testContent({ npcs: { ...raw.npcs, spawns: [['olun', 'nowhere']] } }), /mark "nowhere"/);
  const out = Object.keys(landContent.raw.land.marks).find((m) => !landContent.map.marks[m]);
  if (out) {
    const lc = compileContent({ ...landContent.raw, quests: { ...raw.quests, far: { giver: 'olun', steps: [{ go: out }] } } });
    assert.equal(lc.quests[lc.questId.far].steps[0].at, null, 'it waits for a window that has it');
  }
});

test('a go step to a mark is done on walking near it, for any quest', () => {
  const { world, p } = walker();
  const P = world.players.cols;
  const [dx, dy] = tc.map.marks['wreck.door'];
  assert.deepEqual(tc.quests[walk].steps[0], { type: STEP.GO, npc: -1, count: 1, mark: 'wreck.door', at: [dx, dy], near: 3 * UNIT, gives: [], takes: [], keep: null });
  putAt(world, p, mid(dx - 5), mid(dy));
  run(world, 10);
  assert.equal(stage(world, p), 1, 'standing far off does nothing');
  const t0 = world.tick;
  const chs = run(world, 200, (t) => (t === t0 ? [[p, C.GO, 0, P.x[p], P.y[p], 0, 1024, 0]] : []), () => stage(world, p) === 2);
  assert.equal(stage(world, p), 2, 'arrived at the door');
  assert.ok(dist(P.x[p], P.y[p], mid(dx), mid(dy)) <= 3 * UNIT);
  assert.ok(chs.some((ch) => (ch.player.get(p) || []).some((m) => m[0] === S.QUEST && m[1] === walk && m[2] === 2)), 'and told so');
  // the store asks you to come within a tile of it
  const [sx, sy] = tc.map.marks['wreck.store'];
  putAt(world, p, mid(sx) + 2 * UNIT, mid(sy));
  const t1 = world.tick;
  run(world, 100, (t) => (t === t1 ? [[p, C.GO, 0, P.x[p], P.y[p], 0, -1024, 0]] : []), () => stage(world, p) === 3);
  assert.equal(stage(world, p), 3);
  // a step to your spirit's spot is still the opening's: the opening quest's go is unchanged
  const go = tc.quests[tc.questId.opening].steps.find((s) => s.type === STEP.GO);
  assert.equal(go.mark, undefined);
});

test('a quest\'s reward can give class experience and set something people remember', () => {
  const { world, p } = walker();
  const P = world.players.cols;
  P.quest[p * Q + walk] = 3; // on the last step: talk to Olun
  const olun = kindAt(tc, 'olun');
  putAt(world, p, world.npcs.cols.x[olun] + 200, world.npcs.cols.y[olun]);
  const before = P.cxp[p];
  run(world, 1, () => [[p, C.TALK, NPC_BASE + olun]]);
  assert.equal(stage(world, p), 4, 'done');
  assert.equal(P.cxp[p], before + 400, 'class experience');
  const f = tc.flagId['went-to-the-wreck'];
  assert.ok(f >= 0, 'the flag is known to the conversations');
  assert.equal(P.flag[p * tc.flags.length + f], 1, 'and set');
  // the flags of the conversations keep their places: the reward's come after
  assert.deepEqual(tc.flags.slice(0, content.flags.length), content.flags);
  // and it is all in the save (the conversation open with Olun is not, by design)
  const w2 = fromSave(tc, unpackSave(packSave(toSave(world))));
  const q = w2.playerByKey.get('tess'), Q2 = w2.players.cols;
  assert.equal(Q2.flag[q * tc.flags.length + f], 1);
  assert.equal(Q2.cxp[q], P.cxp[p]);
  assert.equal(Q2.quest[q * Q + walk], 4);
});

test('the trail leads to the mark a go step names', () => {
  const trail = createTrail(tc);
  const words = { npc: () => '', item: () => '', node: () => '', spot: 'spot', vat: 'vat' };
  const t = trail.where(walk, 1, { ents: [], words, have: () => 0, spot: [1, 1], vat: [2, 2] });
  const [dx, dy] = tc.map.marks['wreck.door'];
  assert.deepEqual([t.kind, t.name, t.x, t.y], ['spot', 'wreck.door', dx + 0.5, dy + 0.5]);
  assert.equal(trail.where(walk, 1, { ents: [], words: { ...words, mark: () => 'The door' }, have: () => 0 }).name, 'The door');
  assert.equal(trail.where(walk, 3, { ents: [], words, have: () => 0 }).kind, 'person', 'Olun, from her home when out of sight');
});

// ---------------------------------------------------------------- the heavy blow

// A warden beside the brute, which turns on them; run until it winds up.
function windingUp(seed = 5, others = 0) {
  const world = createWorld(tc, seed);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls: 'warden', level: 8 });
  const more = [];
  for (let i = 0; i < others; i++) more.push(enterWorld(world, newChanges(), 'o' + i, 'O' + i, { cls: 'warden', level: 8 }));
  const n = kindAt(tc, 'brute'), N = world.npcs.cols;
  const spot = (d) => {
    for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = N.x[n] + ex * d, y = N.y[n] + ey * d;
      if (!hits(tc.map, x, y, tc.rules.radius)) return [x, y];
    }
    throw new Error('no room by the brute');
  };
  putAt(world, p, ...spot(250));
  more.forEach((q, i) => putAt(world, q, ...spot(600 + 100 * i)));
  startFight(world, newChanges(), n, p, world.tick);
  const chs = run(world, 200, () => [], () => world.npcs.cols.heavyAt[n] > 0);
  const w = all(chs, S.WINDUP);
  assert.equal(w.length, 1, 'it winds up, and says so');
  assert.deepEqual(w[0].slice(1, 3), [NPC_BASE + n, p]);
  assert.equal(w[0][3], world.tick - 1 + 2 * tc.rules.beat, 'for two beats');
  return { world, p, n, at: w[0][3] };
}
// Run to the tick it lands, and what it did then.
function landing(world, n, p, at, intents = () => []) {
  const N = world.npcs.cols, x = N.x[n], y = N.y[n];
  const chs = run(world, at - world.tick + 1, intents);
  assert.deepEqual([N.x[n], N.y[n]], [x, y], 'it holds still while it winds up');
  const blows = all([chs[chs.length - 1]], S.HIT).filter((m) => m[1] === NPC_BASE + n && m[2] === p);
  assert.equal(blows.length, 1, 'the blow comes down on the tick it said');
  assert.equal(all(chs.slice(0, -1), S.HIT).filter((m) => m[1] === NPC_BASE + n).length, 0, 'and nothing before it');
  return blows[0][3];
}

test('a heavy blow: wound up for two beats, then times its hit on whoever stays in front', () => {
  const { world, p, n, at } = windingUp();
  const hurt = world.players.cols.hurt[p];
  assert.equal(landing(world, n, p, at), 5, '2 x 2.5');
  assert.equal(world.players.cols.hurt[p], hurt + 5);
});

test('stepping back out of reach, or aside out of its front, dodges it', () => {
  {
    const { world, p, n, at } = windingUp();
    const N = world.npcs.cols, P = world.players.cols;
    const [fx, fy] = norm(P.x[p] - N.x[n], P.y[p] - N.y[n]);
    putAt(world, p, N.x[n] + ((fx * 3 * UNIT) >> 10), N.y[n] + ((fy * 3 * UNIT) >> 10));
    assert.equal(landing(world, n, p, at), 0, 'back out of reach');
  }
  {
    const { world, p, n, at } = windingUp();
    const N = world.npcs.cols;
    const side = [[N.fy[n], -N.fx[n]], [-N.fy[n], N.fx[n]]].map(([sx, sy]) => [N.x[n] + ((sx * 300) >> 10), N.y[n] + ((sy * 300) >> 10)]).find(([x, y]) => !hits(tc.map, x, y, tc.rules.radius));
    putAt(world, p, ...side);
    assert.ok(dist(world.players.cols.x[p], world.players.cols.y[p], N.x[n], N.y[n]) <= tc.rules.reach, 'still in reach');
    assert.equal(landing(world, n, p, at), 0, 'aside');
  }
});

test('Brace softens a heavy blow; another player near makes it heavier', () => {
  const { world, p, n, at } = windingUp();
  const brace = tc.classes[tc.classId.warden].abilities.findIndex((a) => a.id === 'brace');
  const dmg = landing(world, n, p, at, (t) => (t === at - 1 ? [[p, C.CAST, brace, -1]] : []));
  assert.ok(dmg > 0 && dmg < 5, `braced: ${dmg}`);
  const two = windingUp(5, 1);
  assert.equal(landing(two.world, two.n, two.p, two.at), 8, '2 x 2.5 x 1.5, rounded');
});

test('a save in the middle of a wind-up loads and lands the same', () => {
  const { world, p, n, at } = windingUp();
  const copy = fromSave(tc, unpackSave(packSave(toSave(world))));
  assert.equal(hashWorld(copy), hashWorld(world));
  assert.equal(landing(copy, n, p, at), landing(world, n, p, at));
  assert.equal(hashWorld(copy), hashWorld(world));
});
