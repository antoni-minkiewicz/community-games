import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { content, campContent, landContent } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, C } from '../src/sim/index.js';
import { rows } from '../src/sim/table.js';
import { parseMap } from '../src/sim/map.js';
import { hits, advance, travel, norm, isqrt, UNIT } from '../src/sim/motion.js';
import { makeBot, toIntent } from '../tools/bot.mjs';
import { WEAR, WEAR_PLACES } from '../src/sim/kinds.js';
import { slotTakes } from '../src/sim/systems/pack.js';

function setup(nBots, seed = 3, c = content) {
  const world = createWorld(c, seed);
  const ch = newChanges();
  const ps = [];
  for (let i = 0; i < nBots; i++) ps.push(enterWorld(world, ch, 'bot' + i, 'Bot ' + i));
  const bots = ps.map((p, i) => makeBot(c, seed * 1000 + i));
  return { world, ps, bots };
}

function run(world, ps, bots, ticks, every = 7, check = null) {
  for (let t = 0; t < ticks; t++) {
    const intents = [];
    ps.forEach((p, i) => { if ((world.tick + i) % every === 0) intents.push(toIntent(p, bots[i](world, p))); });
    step(world, intents);
    if (check) check(world);
  }
}

test('the same intents give the same world (recorded fixture)', () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/recording-1.json', import.meta.url), 'utf8'));
  const world = createWorld(content, fx.seed);
  const ch = newChanges();
  for (const key of fx.players) enterWorld(world, ch, key, key);
  const byTick = new Map(fx.intents.map(([t, its]) => [t, its]));
  while (world.tick <= fx.ticks) step(world, byTick.get(world.tick) || []);
  assert.equal(hashWorld(world), fx.hash, 'the rules changed: if on purpose, update the hash in the fixture');
});

function randomPlay(content, ticks, fights) {
  const items = new Map(); // item -> total ever made is bounded by what was gathered
  const check = (world) => {
    const P = world.players.cols, n = content.rules.slots, map = content.map, W = WEAR_PLACES.length;
    for (const p of rows(world.players)) {
      assert.ok(!hits(map.swim, P.x[p], P.y[p], content.rules.radius), 'nobody stands inside anything solid (open water is swum)');
      for (let w = 0; w < W; w++) {
        const it = P.worn[p * W + w];
        if (it) assert.equal(content.items[it].wear, w, 'everything worn is worn where it belongs');
      }
      const main = P.worn[p * W + WEAR.MAIN];
      if (main && content.items[main].twoHands) assert.equal(P.worn[p * W + WEAR.OFF], 0, 'a thing for both hands leaves no hand free');
      for (let i = 0; i < n; i++) {
        if (P.packItem[p * n + i]) assert.ok(slotTakes(world, p, i, P.packItem[p * n + i]), 'nothing sits in a pocket that is closed or not for it');
        if (P.packItem[p * n + i]) assert.ok(P.packAmt[p * n + i] > 0, 'no slot holds zero or less');
        else assert.equal(P.packAmt[p * n + i], 0);
        if (P.packItem[p * n + i] && !content.items[P.packItem[p * n + i]].stack) assert.equal(P.packAmt[p * n + i], 1);
      }
      const w = content.skills.length;
      for (let k = 0; k < w; k++) {
        const prev = items.get(p * w + k) ?? 0;
        assert.ok(P.xp[p * w + k] >= prev, 'experience never falls');
        items.set(p * w + k, P.xp[p * w + k]);
      }
      assert.ok(P.hurt[p] >= 0 && P.hurt[p] < 20 + 2 * 98, 'health stays between none and whole');
    }
  };
  const a = setup(6, 11, content);
  run(a.world, a.ps, a.bots, ticks, 5, (w) => { if (w.tick % 10 === 0) check(w); });
  const total = (w) => { let s = 0; const P = w.players.cols; for (let i = 0; i < P.packAmt.length; i++) s += P.packAmt[i]; for (const g of rows(w.ground)) s += w.ground.cols.amt[g]; return s; };
  const w = content.skills.length, forage = content.skillId.forage;
  const xpSum = [...rows(a.world.players)].reduce((s, p) => s + a.world.players.cols.xp[p * w + forage], 0);
  // every item was gathered, dropped by a creature, or given for a quest
  assert.ok(total(a.world) <= xpSum / 25 * 2 + 2000, 'no item exists that was not gathered or earned');
  assert.ok(xpSum > 0, 'somebody gathered something');
  const fought = [...rows(a.world.players)].reduce((s, p) => s + a.world.players.cols.xp[p * w + content.skillId.fight], 0);
  if (fights) assert.ok(fought > 0, 'somebody fought something');
  const b = setup(6, 11, content);
  run(b.world, b.ps, b.bots, ticks, 5);
  assert.equal(hashWorld(a.world), hashWorld(b.world));
}

// The old map has creatures by its start to fight; the land's window is checked too, shorter.
test('random play keeps the invariants for 50 000 ticks, and repeats (the old map)', () => randomPlay(campContent, 50000, true));
test('random play keeps the invariants on the land\'s window, and repeats', () => randomPlay(content, 8000, false));

test('stop and carry on: save and reload mid-run gives the same world', () => {
  const a = setup(4, 5);
  run(a.world, a.ps, a.bots, 3000, 3);
  const b = setup(4, 5);
  // stop when nobody is mid-conversation: a talk is not saved (a loaded character talks to nobody)
  let at = 1517;
  run(b.world, b.ps, b.bots, at, 3);
  const talking = () => b.ps.some((p) => b.world.players.cols.talkN[p]);
  while (talking()) { run(b.world, b.ps, b.bots, 1, 3); at++; }
  const text = packSave(toSave(b.world));
  const reloaded = fromSave(content, unpackSave(text));
  assert.equal(hashWorld(reloaded), hashWorld(b.world), 'nothing lost in the save');
  assert.equal(packSave(toSave(reloaded)), text, 'the save is stable');
  run(reloaded, b.ps, b.bots, 3000 - at, 3);
  assert.equal(hashWorld(reloaded), hashWorld(a.world));
});

test('an old save (format 1) still loads', () => {
  const text = readFileSync(new URL('./fixtures/save-format-1.txt', import.meta.url), 'utf8');
  const world = fromSave(campContent, unpackSave(text)); // on the map it was made on
  const p = world.playerByKey.get('solo');
  assert.ok(p !== undefined);
  const P = world.players.cols;
  assert.equal(P.packAmt[p * 28], 3);
  assert.deepEqual([P.x[p], P.y[p]], [33 * 256 + 128, 44 * 256 + 128], 'a tile became the middle of that tile');
  assert.deepEqual([P.fx[p], P.fy[p]], [0, -1024], 'facing north became a heading');
  assert.equal(world.ground.cols.x[0], 30 * 256 + 128);
});

test('a save from the old start map, or another land, wakes at the landing and starts the world fresh', () => {
  const content = landContent; // played with ?land
  const text = readFileSync(new URL('./fixtures/save-format-1.txt', import.meta.url), 'utf8');
  const world = fromSave(content, unpackSave(text));
  const p = world.playerByKey.get('solo'), P = world.players.cols;
  const [sx, sy] = content.rules.start;
  assert.deepEqual([P.x[p], P.y[p]], [sx * 256 + 128, sy * 256 + 128], 'at start.landing');
  assert.equal(P.packAmt[p * 28], 3, 'with what they carried');
  assert.equal(world.ground.count, 0, 'what lay on the old ground is gone');
  // a save of this land keeps its place
  const again = fromSave(content, unpackSave(packSave(toSave(world))));
  assert.match(packSave(toSave(world)), new RegExp(`"land":"${content.landId}"`));
  assert.equal(hashWorld(again), hashWorld(world));
});

test('a save from a newer game is refused', () => {
  assert.throws(() => fromSave(content, { world: '{"format":999,"seed":1,"tick":1}\n', players: {} }), /newer/);
});

test('a bad intent is dropped and never throws', () => {
  const { world, ps } = setup(1);
  for (const junk of [[ps[0], C.GO], [ps[0], C.GO, 0, NaN, 1, 0, 0, 0], [ps[0], C.GO, 0, 1e15, 1e15, 0, 1, 1], [ps[0], 999], [77, C.GO, 0, 1, 1, 0, 0, 0], ['x'], [ps[0], C.SAY, null], [ps[0], C.MOVE, 0, 1e12], [ps[0], C.TAKE, {}], [ps[0], C.USE, 0, 1, 1]]) {
    const ch = step(world, [junk]);
    assert.ok(ch);
  }
});

// ---------------------------------------------------------------- free movement

const R = content.rules.radius, SPEED = content.rules.speed;
const mid = (t) => t * UNIT + UNIT / 2;
const mover = (x, y, hx = 0, hy = 0) => ({ x, y, fx: 0, fy: 0, hx, hy, wOn: 0, wx: 0, wy: 0 });

test('a mover never ends inside anything, from any start, in any direction', () => {
  const map = content.map;
  let s = 7;
  const r = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  let tried = 0;
  while (tried < 3000) {
    const x = (r() * map.w * UNIT) | 0, y = (r() * map.h * UNIT) | 0;
    if (hits(map, x, y, R)) continue;
    tried++;
    const m = mover(x, y);
    for (let k = 0; k < 12; k++) {
      travel(map, m, ((r() * 2 - 1) * 400) | 0, ((r() * 2 - 1) * 400) | 0, R);
      assert.ok(!hits(map, m.x, m.y, R), `inside something at ${m.x},${m.y}`);
    }
  }
});

test('a heading is held, a wall is slid along, a tree is walked around', () => {
  const map = content.map;
  const [sx, sy] = content.rules.start;
  // open ground: a tick moves exactly the speed (north, up the pier from the landing)
  const a = mover(mid(sx), mid(sy), ...norm(0, -1));
  advance(map, SPEED, R, a);
  assert.ok(Math.abs(isqrt((a.x - mid(sx)) ** 2 + (a.y - mid(sy)) ** 2) - SPEED) <= 2);
  // a small room with a tree in it
  const room = parseMap(['#########', '#.......#', '#.......#', '#...T...#', '#.......#', '#.......#', '#########'].join('\n'),
    { tiles: { g: {}, w: {} }, chars: { '.': { tile: 'g' }, '#': { tile: 'w', blocked: true }, T: { tile: 'g', blocked: true, round: 70 } } });
  // north-west from the bottom right: along the wall into the corner, and at rest there
  const b = mover(mid(7), mid(5), ...norm(-1, -1));
  for (let t = 0; t < 60; t++) advance(room, SPEED, R, b);
  assert.deepEqual([b.x, b.y], [UNIT + R, UNIT + R], 'slid along the wall into the corner');
  // east, a little off the middle of the tree: around it and on to the far wall
  const c = mover(mid(1), mid(3) + 9, ...norm(1, 0));
  for (let t = 0; t < 60; t++) advance(room, SPEED, R, c);
  assert.equal(c.x, 8 * UNIT - R, 'walked around the tree');
  assert.ok(!hits(room, c.x, c.y, R));
});

test('the host walks to where the page says it is, and no faster', () => {
  const { world, ps } = setup(1);
  const p = ps[0], P = world.players.cols;
  const x0 = P.x[p], y0 = P.y[p];
  // the page is already 300 units north and heading north, up the pier from the landing
  step(world, [[p, C.GO, 0, x0, y0 - 300, 0, 0, -5]]);
  assert.equal(P.y[p], y0 - SPEED, 'one tick of walking, not a jump');
  step(world, []);
  assert.equal(P.y[p], y0 - 2 * SPEED, 'through the point and on along the heading');
  // stop a little ahead: it walks there and stands
  step(world, [[p, C.GO, 0, x0, P.y[p] - 100, 0, 0, 0]]);
  const stopAt = P.y[p];
  for (let t = 0; t < 5; t++) step(world, []);
  assert.equal(P.y[p], stopAt);
  assert.equal(P.nextAt[p], 0, 'a standing player is not visited');
  // a point too far away, or inside a cliff, is refused and the player is told where they are
  for (const claim of [[p, C.GO, 0, x0, P.y[p] - 5000, 0, 0, -1], [p, C.GO, 0, 10, 10, 0, 1, 0]]) {
    const ch = step(world, [claim]);
    assert.ok(ch.player.get(p).some((m) => m[0] === 105), 'told where the host has them');
    assert.equal(P.y[p], stopAt);
  }
});

test('gathering needs reach, waits for the last steps, and ends on moving', () => {
  const { world, ps } = setup(1);
  const p = ps[0], P = world.players.cols, map = content.map;
  const n = 0, nx = map.nodes.x[n], ny = map.nodes.y[n];
  let ch = step(world, [[p, C.USE, 0, nx, ny, 0]]);
  assert.ok(ch.player.get(p).some((m) => m[0] === 113 && m[1] === 1), 'too far: cannot reach');
  // put them on a free spot beside the node, a short walk from where they will stop
  let spot = null;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
    const x = mid(nx + dx), y = mid(ny + dy);
    if (!hits(map, x, y, R) && !hits(map, x + dx * 100, y + dy * 100, R)) spot = [x, y, dx, dy];
  }
  assert.ok(spot, 'the first node has open ground beside it');
  P.x[p] = spot[0] + spot[2] * 100; P.y[p] = spot[1] + spot[3] * 100;
  // stop at the spot and use the node in the same tick: the use waits for the arrival
  ch = step(world, [[p, C.GO, 0, spot[0], spot[1], 0, 0, 0], [p, C.USE, 0, nx, ny, 0]]);
  assert.equal(P.act[p], 1, 'arrived within the tick and began');
  for (let t = 0; t < 200 && !P.xp[p]; t++) step(world, []);
  assert.ok(P.xp[p] > 0, 'gathered');
  P.act[p] || step(world, [[p, C.USE, 0, nx, ny, 0]]);
  step(world, [[p, C.GO, 0, P.x[p], P.y[p], 0, spot[2], spot[3]]]);
  assert.equal(P.act[p], 0, 'moving ends gathering');
});

export { setup, run };
