// The hollow: a clearing in the pines that only a ship reaches, with a locker in it, and the
// Dev page's jump to a place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, C, S, NOTE, SHIP_DO, SHIP_STATE, UNIT } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { addItem } from '../src/sim/systems/pack.js';
import { rampFoot, canLand, devGo } from '../src/sim/systems/ship.js';
import { hollowOf } from '../src/client/tasks.js';

const mid = (t) => t * UNIT + UNIT / 2;
const map = content.map;
const HOLLOW = hollowOf(map);
const inHollow = (x, y) => x >= HOLLOW.x0 && x <= HOLLOW.x1 && y >= HOLLOW.y0 && y <= HOLLOW.y1;
// the first tile with this prop within r tiles of (x, y)
function propNear(name, [x0, y0], r = 40) {
  for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) if (map.propNames[map.propAt(x, y)] === name) return [x, y];
  throw new Error(`no ${name} near ${x0}, ${y0}`);
}

test('the hollow cannot be walked into from the camp', () => {
  const [hx, hy] = HOLLOW.at;
  assert.ok(!map.blockedAt(hx, hy), 'its middle is open ground');
  // everything that can be walked to from its middle is inside it
  const seen = new Set([`${hx},${hy}`]), queue = [[hx, hy]];
  while (queue.length) {
    const [x, y] = queue.pop();
    assert.ok(inHollow(x, y), `${x},${y} is open and outside the hollow`);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (map.blockedAt(nx, ny) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`); queue.push([nx, ny]);
    }
  }
  assert.ok(seen.size > 100, 'a clearing, not a gap');
});

test('a ship lands in the hollow, and its pilot opens the locker there', () => {
  const world = createWorld(content, 5);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  const P = world.players.cols;
  const [bx, by] = propNear('bench', map.marks['settle.pad']);
  P.x[p] = mid(bx); P.y[p] = mid(by + 1); rebuild(world); // beside the bench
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
  const [fx, fy] = propNear('vat', content.rules.start); // the vat itself is solid
  const ch = newChanges();
  assert.ok(devGo(world, ch, p, fx, fy, world.tick));
  assert.ok(map.blockedAt(fx, fy));
  assert.ok(!map.blockedAt(P.x[p] >> 8, P.y[p] >> 8));
  assert.ok(Math.abs((P.x[p] >> 8) - fx) <= 1 && Math.abs((P.y[p] >> 8) - fy) <= 1);
  assert.ok((ch.player.get(p) || []).some((m) => m[0] === S.FIX));
  P.aboard[p] = SHIP_STATE.ABOARD;
  const ch2 = newChanges();
  assert.equal(devGo(world, ch2, p, ...content.rules.start, world.tick), false);
  assert.deepEqual((ch2.player.get(p) || []).filter((m) => m[0] === S.NOTE).map((m) => m[1]), [NOTE.NOT_HERE]);
});
