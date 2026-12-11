import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, C } from '../src/sim/index.js';
import { rows } from '../src/sim/table.js';
import { makeBot, toIntent } from '../tools/bot.mjs';

function setup(nBots, seed = 3) {
  const world = createWorld(content, seed);
  const ch = newChanges();
  const ps = [];
  for (let i = 0; i < nBots; i++) ps.push(enterWorld(world, ch, 'bot' + i, 'Bot ' + i));
  const bots = ps.map((p, i) => makeBot(content, seed * 1000 + i));
  return { world, ps, bots };
}

function run(world, ps, bots, ticks, every = 7, check = null) {
  for (let t = 0; t < ticks; t++) {
    const intents = [];
    ps.forEach((p, i) => { if ((world.tick + i) % every === 0) intents.push(toIntent(p, bots[i]())); });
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

test('random play keeps the invariants for 50 000 ticks, and repeats', () => {
  const items = new Map(); // item -> total ever made is bounded by what was gathered
  const check = (world) => {
    const P = world.players.cols, n = content.rules.packSlots, map = content.map;
    for (const p of rows(world.players)) {
      assert.equal(map.blocked[P.y[p] * map.w + P.x[p]], 0, 'nobody stands on a blocked tile');
      for (let i = 0; i < n; i++) {
        if (P.packItem[p * n + i]) assert.ok(P.packAmt[p * n + i] > 0, 'no slot holds zero or less');
        else assert.equal(P.packAmt[p * n + i], 0);
        if (P.packItem[p * n + i] && !content.items[P.packItem[p * n + i]].stack) assert.equal(P.packAmt[p * n + i], 1);
      }
      const prev = items.get(p) ?? 0;
      assert.ok(P.xp[p] >= prev, 'experience never falls');
      items.set(p, P.xp[p]);
    }
  };
  const a = setup(6, 11);
  run(a.world, a.ps, a.bots, 50000, 5, (w) => { if (w.tick % 10 === 0) check(w); });
  const total = (w) => { let s = 0; const P = w.players.cols; for (let i = 0; i < P.packAmt.length; i++) s += P.packAmt[i]; for (const g of rows(w.ground)) s += w.ground.cols.amt[g]; return s; };
  const xpSum = [...rows(a.world.players)].reduce((s, p) => s + a.world.players.cols.xp[p], 0);
  assert.ok(total(a.world) <= xpSum / 25 * 2, 'no item exists that was not gathered');
  assert.ok(xpSum > 0, 'somebody gathered something');
  const b = setup(6, 11);
  run(b.world, b.ps, b.bots, 50000, 5);
  assert.equal(hashWorld(a.world), hashWorld(b.world));
});

test('stop and carry on: save and reload mid-run gives the same world', () => {
  const a = setup(4, 5);
  run(a.world, a.ps, a.bots, 3000, 3);
  const b = setup(4, 5);
  run(b.world, b.ps, b.bots, 1517, 3);
  const text = packSave(toSave(b.world));
  const reloaded = fromSave(content, unpackSave(text));
  assert.equal(hashWorld(reloaded), hashWorld(b.world), 'nothing lost in the save');
  assert.equal(packSave(toSave(reloaded)), text, 'the save is stable');
  run(reloaded, b.ps, b.bots, 3000 - 1517, 3);
  assert.equal(hashWorld(reloaded), hashWorld(a.world));
});

test('an old save (format 1) still loads', () => {
  const text = readFileSync(new URL('./fixtures/save-format-1.txt', import.meta.url), 'utf8');
  const world = fromSave(content, unpackSave(text));
  const p = world.playerByKey.get('solo');
  assert.ok(p !== undefined);
  assert.equal(world.players.cols.packAmt[p * 28], 3);
});

test('a save from a newer game is refused', () => {
  assert.throws(() => fromSave(content, { world: '{"format":999,"seed":1,"tick":1}\n', players: {} }), /newer/);
});

test('a bad intent is dropped and never throws', () => {
  const { world, ps } = setup(1);
  for (const junk of [[ps[0], C.WALK], [ps[0], C.WALK, 0, NaN, 1, 0], [ps[0], 999], [77, C.WALK, 0, 1, 1, 0], ['x'], [ps[0], C.SAY, null], [ps[0], C.MOVE, 0, 1e12]]) {
    const ch = step(world, [junk]);
    assert.ok(ch);
  }
});

export { setup, run };
