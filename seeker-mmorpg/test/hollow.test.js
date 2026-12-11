// The hollow: a clearing in the pines that only a ship reaches, with a locker in it, and the
// Dev page's jump to a place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, C, S, NOTE, SHIP_DO, SHIP_STATE, UNIT } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { addItem } from '../src/sim/systems/pack.js';
import { rampFoot, canLand, devGo } from '../src/sim/systems/ship.js';
import { HOLLOW } from '../src/client/tasks.js';

const mid = (t) => t * UNIT + UNIT / 2;
const map = content.map;
const at = (x, y) => y * map.w + x;
const inHollow = (x, y) => x >= HOLLOW.x0 && x <= HOLLOW.x1 && y >= HOLLOW.y0 && y <= HOLLOW.y1;

test('the hollow cannot be walked into from the camp', () => {
  const [sx, sy] = content.rules.start;
  const camp = map.label[at(sx, sy)];
  const [hx, hy] = HOLLOW.at;
  assert.ok(map.label[at(hx, hy)], 'its middle is open ground');
  assert.notEqual(map.label[at(hx, hy)], camp);
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) if (map.label[at(x, y)] === map.label[at(hx, hy)]) assert.ok(inHollow(x, y), `${x},${y} is open and outside the hollow`);
  }
});

test('a ship lands in the hollow, and its pilot opens the locker there', () => {
  const world = createWorld(content, 5);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  const P = world.players.cols;
  P.x[p] = mid(5); P.y[p] = mid(65); rebuild(world);
  for (const [id, n] of Object.entries({ plate: 6, wire: 4, cell: 1 })) addItem(world, newChanges(), p, content.itemId[id], n);
  step(world, [[p, C.SHIP, SHIP_DO.BUILD, 0, 0, 0, 0]]);
  [P.x[p], P.y[p]] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p]); rebuild(world);
  step(world, [[p, C.SHIP, SHIP_DO.BOARD, 0, 0, 0, 0]]);
  step(world, [[p, C.SHIP, SHIP_DO.TAKEOFF, 0, 0, 0, 0]]);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);

  const x = mid(HOLLOW.at[0]), y = mid(HOLLOW.at[1]);
  assert.ok(canLand(world, x, y, 1024, 0), 'facing east, the keel fits');
  step(world, [[p, C.SHIP, SHIP_DO.LAND, x, y, 1024, 0]]);
  step(world, [[p, C.SHIP, SHIP_DO.LEAVE, 0, 0, 0, 0]]);
  assert.equal(P.aboard[p], 0);
  assert.ok(inHollow(P.x[p] >> 8, P.y[p] >> 8), 'the ramp lets out into the hollow');

  const n = map.nodes.kind.findIndex((k) => content.nodeKinds[k].id === 'locker');
  assert.ok(n >= 0, 'there is a locker');
  assert.ok(inHollow(map.nodes.x[n], map.nodes.y[n]));
  const loot = new Set(content.nodeKinds[map.nodes.kind[n]].loot.map((l) => l[0]));
  P.x[p] = mid(map.nodes.x[n]); P.y[p] = mid(map.nodes.y[n] + 1); rebuild(world); // walked up to it
  step(world, [[p, C.USE, 0, map.nodes.x[n], map.nodes.y[n], 0]]);
  let got = null;
  for (let i = 0; i < 400 && !got; i++) {
    const ch = step(world, []);
    const pk = (ch.player.get(p) || []).find((m) => m[0] === S.PACK && loot.has(m[2]));
    if (pk) got = pk[2];
  }
  assert.ok(got, 'the locker gave something from its list');
});

test('the Dev page sets you down on open ground nearest a place, but not from aboard', () => {
  const world = createWorld(content, 5);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  const P = world.players.cols;
  const vat = map.prop.indexOf(map.propNames.indexOf('vat'));
  const fx = vat % map.w, fy = Math.floor(vat / map.w); // the vat itself is solid
  const ch = newChanges();
  assert.ok(devGo(world, ch, p, fx, fy, world.tick));
  assert.ok(map.blocked[at(fx, fy)]);
  assert.ok(!map.blocked[at(P.x[p] >> 8, P.y[p] >> 8)]);
  assert.ok(Math.abs((P.x[p] >> 8) - fx) <= 1 && Math.abs((P.y[p] >> 8) - fy) <= 1);
  assert.ok((ch.player.get(p) || []).some((m) => m[0] === S.FIX));
  P.aboard[p] = SHIP_STATE.ABOARD;
  const ch2 = newChanges();
  assert.equal(devGo(world, ch2, p, 40, 67, world.tick), false);
  assert.deepEqual((ch2.player.get(p) || []).filter((m) => m[0] === S.NOTE).map((m) => m[1]), [NOTE.NOT_HERE]);
});
