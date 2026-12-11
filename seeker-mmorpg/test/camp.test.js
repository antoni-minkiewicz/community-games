// Camps on the road (content/camps.json): resting by a fire makes it where you wake, the
// save keeps it, and the offering stone beside it takes what is left there. And the road
// itself: something to meet along every stretch of it, and the shy creatures move off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content, campContent } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, toSave, fromSave, packSave, unpackSave, C, S, NPC, NOTE, UNIT, dist, hits } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { walkable } from '../src/sim/map.js';
import { knockDown } from '../src/sim/systems/fight.js';
import { addItem, countItem } from '../src/sim/systems/pack.js';

const mid = (t) => t * UNIT + UNIT / 2;
const camps = content.camps.list;
const campOf = (id) => camps.findIndex((k) => k.id === id);

function setup(seed = 7, c = content) {
  const world = createWorld(c, seed);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  return { world, p };
}
function putAt(world, p, x, y) {
  const P = world.players.cols;
  P.x[p] = x; P.y[p] = y;
  rebuild(world);
}
const atCamp = (world, p, c) => putAt(world, p, mid(camps[c].wake[0]), mid(camps[c].wake[1]));
const run = (world, ticks, intents = () => []) => {
  const out = [];
  for (let i = 0; i < ticks; i++) out.push(step(world, intents(world.tick)));
  return out;
};
const notes = (chs, p) => chs.flatMap((ch) => (ch.player.get(p) || []).filter((m) => m[0] === S.NOTE).map((m) => m[1]));

test('a camp stands at each mark strip.md names, with a fire, open ground to wake on and an offering stone', () => {
  assert.deepEqual(camps.map((k) => k.mark), ['start.fire', 'ferry.fire', 'fogroad.hut', 'hull.camp', 'kiln.yard', 'hut.door', 'watch.gate']);
  const map = content.map;
  for (const k of camps) {
    assert.equal(map.propNames[map.propAt(k.x >> 8, k.y >> 8)], 'fire', `${k.id}: a fire`);
    assert.ok(walkable(map, ...k.wake) && !hits(map, mid(k.wake[0]), mid(k.wake[1]), content.rules.radius), `${k.id}: open ground to wake on`);
    assert.ok(k.stone && map.propNames[map.propAt(...k.stone)] === 'offering stone', `${k.id}: an offering stone`);
    assert.ok(dist(mid(k.wake[0]), mid(k.wake[1]), k.x, k.y) <= content.camps.reach, `${k.id}: you wake by the fire, near enough to rest`);
  }
  // a test map has camps only at the marks it names: the old camp has its start fire, and the
  // marks the quests name stand round it, the camps among them sharing its one fire
  assert.deepEqual(campContent.camps.list.map((k) => k.mark), ['start.fire', 'fogroad.hut', 'hull.camp', 'kiln.yard', 'hut.door', 'watch.gate']);
});

test('resting by a fire makes it where you wake, and mends you; away from one, or mid-fight, it does not', () => {
  const { world, p } = setup();
  const P = world.players.cols;
  const ferry = campOf('ferry');
  // nowhere near a fire
  putAt(world, p, mid(content.rules.start[0]), mid(content.rules.start[1]) + 40 * UNIT);
  let chs = run(world, 1, () => [[p, C.REST, 0]]);
  assert.deepEqual(notes(chs, p), [NOTE.NO_CAMP]);
  assert.equal(P.camp[p], 0);
  // by Ferry's fire, hurt
  atCamp(world, p, ferry);
  P.hurt[p] = 5;
  chs = run(world, 1, () => [[p, C.REST, 0]]);
  assert.ok(notes(chs, p).includes(NOTE.RESTED));
  assert.equal(P.camp[p], ferry + 1, 'Ferry is where Ana wakes now');
  assert.equal(P.hurt[p], 0, 'and she is whole');
});

test('knocked down, you wake by the fire you last rested at; never having rested, at the start', () => {
  const { world, p } = setup();
  const P = world.players.cols;
  // never rested: the start
  putAt(world, p, mid(camps[campOf('kiln')].wake[0]), mid(camps[campOf('kiln')].wake[1]) + 20 * UNIT);
  knockDown(world, newChanges(), p, world.tick);
  assert.ok(dist(P.x[p], P.y[p], mid(content.rules.start[0]), mid(content.rules.start[1])) < UNIT, 'at the start');
  // rest at the hull field, then fall to a thornback near it
  const hull = campOf('hullfield');
  atCamp(world, p, hull);
  run(world, 1, () => [[p, C.REST, 0]]);
  const k = camps[hull];
  const n = content.spawns.map((s, i) => [i, s]).filter(([, s]) => s.kind === content.npcKindId.thornback)
    .sort((a, b) => Math.hypot(a[1].x - k.wake[0], a[1].y - k.wake[1]) - Math.hypot(b[1].x - k.wake[0], b[1].y - k.wake[1]))[0][0];
  const N = world.npcs.cols;
  let spot = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const x = N.x[n] + dx * 200, y = N.y[n] + dy * 200;
    if (!hits(content.map, x, y, content.rules.radius)) { spot = [x, y]; break; }
  }
  putAt(world, p, ...spot);
  const chs = run(world, 800);
  assert.ok(notes(chs, p).includes(NOTE.DOWN), 'Ana was knocked down');
  assert.ok(dist(P.x[p], P.y[p], mid(k.wake[0]), mid(k.wake[1])) < UNIT, 'and woke at the hull field camp');
});

test('the save keeps the camp you rested at, by its name, and a camp that is gone is forgotten', () => {
  const { world, p } = setup();
  const P = world.players.cols;
  const watch = campOf('watch');
  atCamp(world, p, watch);
  run(world, 1, () => [[p, C.REST, 0]]);
  const save = toSave(world);
  assert.match(save.players.ana, /"camp":"watch"/);
  const again = fromSave(content, unpackSave(packSave(save)));
  const q = again.playerByKey.get('ana');
  assert.equal(again.players.cols.camp[q], watch + 1);
  // and waking from the loaded world goes there
  putAt(again, q, mid(content.rules.start[0]), mid(content.rules.start[1]));
  knockDown(again, newChanges(), q, again.tick);
  assert.ok(dist(again.players.cols.x[q], again.players.cols.y[q], mid(camps[watch].wake[0]), mid(camps[watch].wake[1])) < UNIT);
  // a save made on another land: you wake by your camp's fire, not where you stood
  const moved = { ...save, world: save.world.replace(/"land":"[^"]*"/, '"land":"elsewhere"') };
  const there = fromSave(content, moved);
  const r = there.playerByKey.get('ana');
  assert.ok(dist(there.players.cols.x[r], there.players.cols.y[r], mid(camps[watch].wake[0]), mid(camps[watch].wake[1])) < UNIT);
  // a camp no longer in the content
  const gone = { ...save, players: { ana: save.players.ana.replace('"camp":"watch"', '"camp":"nowhere"') } };
  const back = fromSave(content, gone);
  assert.equal(back.players.cols.camp[back.playerByKey.get('ana')], 0);
  assert.equal(P.camp[p], watch + 1);
});

test('what is left on the offering stone lies there a while, and then it is gone', () => {
  const { world, p } = setup();
  const c = campOf('fogroad');
  atCamp(world, p, c);
  const ch = newChanges();
  const berries = content.itemId.berries;
  const n = content.rules.slots;
  const P = world.players.cols;
  let slot = -1;
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i] === berries) slot = i;
  if (slot < 0) { addItem(world, ch, p, berries, 2); for (let i = 0; i < n; i++) if (P.packItem[p * n + i] === berries) slot = i; }
  const had = countItem(world, p, berries);
  const chs = run(world, 1, () => [[p, C.OFFER, 0, slot]]);
  assert.ok(notes(chs, p).includes(NOTE.OFFERED));
  assert.equal(countItem(world, p, berries), 0, 'the berries are out of the pack');
  const G = world.ground.cols;
  const g = [...Array(world.ground.count).keys()].find((i) => world.ground.alive[i] && G.item[i] === berries);
  const [sx, sy] = camps[c].stone;
  assert.equal(G.x[g] >> 8, sx); assert.equal(G.y[g] >> 8, sy);
  assert.equal(G.amt[g], had);
  run(world, content.camps.offer + 1);
  assert.ok(!world.ground.alive[g], 'gone');
  // away from a camp there is no stone to leave it on
  putAt(world, p, mid(content.rules.start[0]), mid(content.rules.start[1]) + 40 * UNIT);
  addItem(world, ch, p, berries, 1);
  assert.ok(notes(run(world, 1, () => [[p, C.OFFER, 0, 0]]), p).includes(NOTE.NO_CAMP));
});

test('a shy creature moves off from a player who comes close', () => {
  const { world, p } = setup(3);
  const N = world.npcs.cols;
  // the hare nearest the landing that has open ground all round it to run on (one hemmed in
  // by trees or rock can only shift a step, which says nothing about whether it is shy)
  const [sx, sy] = content.rules.start;
  const k = content.npcKinds[content.npcKindId.hare];
  assert.ok(k.shy > 1);
  const open = (i) => {
    for (let a = 0; a < 16; a++) for (let r = 1; r <= k.shy + 3; r++) {
      const x = (N.x[i] + Math.cos(a / 16 * 2 * Math.PI) * r * UNIT) | 0, y = (N.y[i] + Math.sin(a / 16 * 2 * Math.PI) * r * UNIT) | 0;
      if (hits(content.map, x, y, content.rules.radius)) return false;
    }
    return true;
  };
  const n = content.spawns.map((s, i) => [i, s]).filter(([, s]) => s.kind === content.npcKindId.hare)
    .sort((a, b) => Math.hypot(a[1].x - sx, a[1].y - sy) - Math.hypot(b[1].x - sx, b[1].y - sy))
    .find(([i]) => open(i))[0];
  let spot = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const x = N.x[n] + dx * 300, y = N.y[n] + dy * 300;
    if (!hits(content.map, x, y, content.rules.radius)) { spot = [x, y]; break; }
  }
  putAt(world, p, ...spot);
  const P = world.players.cols;
  const before = dist(N.x[n], N.y[n], P.x[p], P.y[p]);
  // it bolts, then strolls back once it is past how near it lets anyone come: look at how far
  // it got, not where it happens to be when the clock stops
  let most = before;
  for (let i = 0; i < 120; i++) {
    run(world, 1);
    assert.notEqual(N.state[n], NPC.FIGHT);
    most = Math.max(most, dist(N.x[n], N.y[n], P.x[p], P.y[p]));
  }
  assert.ok(most > before + UNIT * 3, 'the hare ran off');
});

// Walking any road, something to meet comes along at least every 200 tiles (a little over a
// minute at a walk): a creature, or a person, within 30 tiles of the road.
test('no stretch of road is long and empty', () => {
  const map = content.map, R = 30, MOST = 200;
  const grid = new Map();
  for (const s of content.spawns) {
    if (s.trial) continue;
    const x = s.x + map.ox, y = s.y + map.oy, key = (y >> 5) * 65536 + (x >> 5);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push([x, y]);
  }
  const near = (x, y) => {
    for (let gy = (y >> 5) - 1; gy <= (y >> 5) + 1; gy++) for (let gx = (x >> 5) - 1; gx <= (x >> 5) + 1; gx++) {
      for (const [a, b] of grid.get(gy * 65536 + gx) || []) if ((a - x) ** 2 + (b - y) ** 2 <= R * R) return true;
    }
    return false;
  };
  for (const road of map.land.lines.roads) {
    let gap = 0, worst = 0, at = null;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, ay] = road.pts[i - 1], [bx, by] = road.pts[i], d = Math.hypot(bx - ax, by - ay);
      for (let s = 0; s < d; s++) {
        const x = Math.round(ax + ((bx - ax) * s) / d), y = Math.round(ay + ((by - ay) * s) / d);
        if (near(x, y)) gap = 0;
        else if (++gap > worst) { worst = gap; at = [x, y]; }
      }
    }
    assert.ok(worst <= MOST, `${road.name}: ${worst} tiles with nothing near, ending at ${at}`);
  }
});

test('the road keeps to its rules: nothing that attacks first is put by it, and every creature kind the ranges name lives', () => {
  for (const [name, r] of Object.entries(content.map.land.ranges)) {
    if (name.startsWith('_')) continue;
    assert.ok(content.npcKindId[r.kind], `${name}: "${r.kind}" is in npcs.json`);
    if (r.road_max !== undefined) assert.ok(!r.attacks && !content.npcKinds[content.npcKindId[r.kind]].aggro, `${name} is put by the road, so it must not attack first`);
  }
  const live = new Set(content.spawns.filter((s) => !s.trial).map((s) => content.npcKinds[s.kind].id));
  for (const k of ['crab', 'gull', 'crow', 'fox', 'salamander', 'marmot', 'grouse', 'goat', 'adder', 'boar', 'ram', 'wolf']) assert.ok(live.has(k), `${k} lives on the strip`);
});
