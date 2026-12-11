import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, toSave, fromSave, C, S, NOTE, SHIP_DO, SHIP_STATE, UNIT } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { addItem } from '../src/sim/systems/pack.js';
import { rampFoot, canLand, crashSite, wearNow, partWear, mendCost, giveShips, spawnShip, setWear, TICKS_PER_MINUTE } from '../src/sim/systems/ship.js';
import { PARTS, ENGINE } from '../src/sim/content.js';

const mid = (t) => t * UNIT + UNIT / 2;
const map = content.map;
const [START_X, START_Y] = content.rules.start;
// the bench, at the west end of the pad
const BENCH = (() => {
  const [px, py] = map.marks['settle.pad'];
  for (let y = py - 20; y <= py + 20; y++) for (let x = px - 20; x <= px + 20; x++) if (map.propNames[map.propAt(x, y)] === 'bench') return [x, y];
  throw new Error('no bench by the pad');
})();
// the trees that ring the hollow: forest no ship comes down on
const FOREST = [map.marks['hollow.nw'][0] - 2, map.marks['hollow.nw'][1] - 2];
// open ground near the camp, away from the pad, where a ship facing east comes down
let OPEN = null;
const told = (ch, p, kind) => (ch.player.get(p) || []).filter((m) => m[0] === kind);
const notes = (ch, p) => told(ch, p, S.NOTE).map((m) => m[1]);
const item = (id) => content.itemId[id];

function setup() {
  const world = createWorld(content, 3);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  // by the bench, at the west end of the pad
  const P = world.players.cols;
  P.x[p] = mid(BENCH[0]); P.y[p] = mid(BENCH[1] + 1);
  rebuild(world);
  if (!OPEN) {
    const [px, py] = map.marks['settle.pad'];
    for (let r = 4; r < 80 && !OPEN; r++) for (let y = START_Y - r; y <= START_Y + r && !OPEN; y++) for (let x = START_X - r; x <= START_X + r; x++) {
      if (Math.max(Math.abs(x - START_X), Math.abs(y - START_Y)) !== r || Math.hypot(x - px, y - py) < 20) continue;
      if (canLand(world, mid(x), mid(y), 1024, 0)) { OPEN = [x, y]; break; }
    }
  }
  return { world, p, P };
}
const give = (world, p, stuff) => { for (const [id, n] of Object.entries(stuff)) addItem(world, newChanges(), p, item(id), n); };
const ship = (world, p, op, a = 0, b = 0, c = 0, d = 0, e = 0) => step(world, [[p, C.SHIP, op, a, b, c, d, e]]);
// each part's wear, as stored
const parts = (P, p) => Array.from(P.wear.subarray(p * PARTS.length, (p + 1) * PARTS.length));
const LEFT = PARTS.indexOf('left');

const SEED = content.ships.designId.seed, SKIFF = content.ships.designId.skiff;

test('a ship is built at the bench from salvage, and stands on the pad', () => {
  const { world, p, P } = setup();
  assert.deepEqual(notes(ship(world, p, SHIP_DO.BUILD, SEED), p), [NOTE.NEED_MORE]);
  give(world, p, { plate: 6, wire: 4, cell: 1 });
  const ch = ship(world, p, SHIP_DO.BUILD, SEED);
  assert.deepEqual(notes(ch, p), [NOTE.BUILT]);
  assert.equal(P.ship[p], SEED + 1);
  assert.equal(P.sx[p], content.ships.pad.x);
  assert.equal(told(ch, p, S.HANGAR)[0][1], 1 << SEED, 'the seed is owned');
  assert.ok([...ch.chunk.values()].flat().some((m) => m[0] === S.SHIP), 'those nearby see it');
  // the backpack paid for it
  assert.equal(told(ch, p, S.PACK).every((m) => m[3] === 0), true);
});

test('the skiff, a first ship, is built from a handful of salvage and flies', () => {
  const { world, p, P } = setup();
  give(world, p, { plate: 3, wire: 2 });
  assert.deepEqual(notes(ship(world, p, SHIP_DO.BUILD, SKIFF), p), [NOTE.BUILT]);
  assert.equal(P.ship[p], SKIFF + 1);
  [P.x[p], P.y[p]] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p]); rebuild(world);
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
});

test('away from the bench nothing is built', () => {
  const { world, p, P } = setup();
  give(world, p, { plate: 6, wire: 4, cell: 1 });
  P.x[p] = mid(START_X); P.y[p] = mid(START_Y); rebuild(world);
  assert.deepEqual(notes(ship(world, p, SHIP_DO.BUILD, SEED), p), [NOTE.NOT_HERE]);
});

function withShip() {
  const s = setup();
  give(s.world, s.p, { plate: 6, wire: 4, cell: 1 });
  ship(s.world, s.p, SHIP_DO.BUILD, SEED);
  // walked to the foot of its ramp
  const P = s.P;
  [P.x[s.p], P.y[s.p]] = rampFoot(P.sx[s.p], P.sy[s.p], P.sfx[s.p], P.sfy[s.p]);
  rebuild(s.world);
  return s;
}

test('boarding, flying, landing elsewhere: the hull wears with the minutes flown', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
  for (let i = 0; i < TICKS_PER_MINUTE * 2; i++) step(world, []);
  // the forest will not take it
  assert.deepEqual(notes(ship(world, p, SHIP_DO.LAND, mid(FOREST[0]), mid(FOREST[1]), 1024, 0), p), [NOTE.CANNOT_LAND]);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
  // the camp's open ground will
  const x = mid(OPEN[0]), y = mid(OPEN[1]);
  assert.ok(canLand(world, x, y, 1024, 0));
  ship(world, p, SHIP_DO.LAND, x, y, 1024, 0);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  assert.equal(P.sx[p], x);
  const eng = parts(P, p)[ENGINE];
  assert.ok(eng >= 240 && eng <= 260, `two minutes wore the engine about a quarter: ${eng}`);
  assert.deepEqual(parts(P, p).filter((w, k) => k !== ENGINE), [0, 0, 0], 'and nothing else');
  ship(world, p, SHIP_DO.LEAVE);
  assert.equal(P.aboard[p], 0);
  assert.deepEqual([P.x[p], P.y[p]], rampFoot(x, y, 1024, 0));
});

test('a broken part is mended on its own, for what that part takes, and a ship with one broken will not fly', () => {
  const { world, p, P } = withShip();
  P.wear[p * PARTS.length + LEFT] = content.ships.most;
  P.wear[p * PARTS.length + ENGINE] = content.ships.most / 4;
  ship(world, p, SHIP_DO.BOARD);
  assert.deepEqual(notes(ship(world, p, SHIP_DO.TAKEOFF), p), [NOTE.WORN]);
  // the left side, broken: all its cost (2 plate, 1 wire)
  assert.deepEqual(mendCost(world, p, LEFT), [[item('plate'), 2], [item('wire'), 1]]);
  // a part that is whole needs nothing
  assert.deepEqual(notes(ship(world, p, SHIP_DO.REPAIR, PARTS.indexOf('nose')), p), [NOTE.WHOLE]);
  assert.deepEqual(notes(ship(world, p, SHIP_DO.REPAIR, LEFT), p), [NOTE.NEED_MORE]);
  give(world, p, { plate: 2, wire: 1 });
  assert.deepEqual(notes(ship(world, p, SHIP_DO.REPAIR, LEFT), p), [NOTE.MENDED]);
  assert.deepEqual(parts(P, p), [0, 0, 0, content.ships.most / 4], 'the left side whole, the engine as it was');
  // a quarter worn costs less: one of each
  assert.deepEqual(mendCost(world, p, ENGINE), [[item('wire'), 1], [item('sealant'), 1]]);
  ship(world, p, SHIP_DO.TAKEOFF);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
});

test('upgrades go up a level at a time, and the hull upgrade slows the wear', () => {
  const { world, p, P } = withShip();
  give(world, p, { plate: 4, sealant: 2 });
  assert.deepEqual(notes(ship(world, p, SHIP_DO.UPGRADE, 2), p), [NOTE.UPGRADED]);
  assert.equal(P.shipUp[p * 3 + 2], 1);
  assert.deepEqual(notes(ship(world, p, SHIP_DO.UPGRADE, 2), p), [NOTE.NEED_MORE]);
  P.aboard[p] = SHIP_STATE.FLYING; P.flewAt[p] = world.tick - TICKS_PER_MINUTE;
  assert.equal(wearNow(world, p, world.tick), Math.floor((100 * 125) / 150));
});

test('a ship flying when the world was saved has come down when its owner returns', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  const back = fromSave(content, toSave(world));
  enterWorld(back, newChanges(), 'ana', 'Ana');
  const Q = back.players.cols;
  assert.equal(Q.aboard[p], SHIP_STATE.ABOARD);
  assert.equal(Q.ship[p], SEED + 1);
  assert.equal(Q.sx[p], P.sx[p]);
});

test('aboard, one cannot walk off over the land', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  const ch = step(world, [[p, C.USE, 0, 0, 0, 0]]);
  assert.deepEqual(notes(ch, p), [NOTE.BAD]);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
});

test('Fly from the title: every ship owned, the one chosen upgraded, its pilot aboard and able to take off', () => {
  const { world, p, P } = setup();
  const ch = newChanges();
  assert.equal(giveShips(world, ch, p, 3, 99, world.tick), true);
  assert.equal(P.shipOwn[p], (1 << content.ships.designs.length) - 1);
  assert.equal(P.ship[p], 4);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  const h = told(ch, p, S.HANGAR).at(-1);
  assert.deepEqual(h.slice(4, 7), content.ships.upgrades.map((t) => t.length), 'upgrades clamped to the top');
  assert.equal(giveShips(world, newChanges(), p, 99, 0, world.tick), false, 'no such design');
  ship(world, p, SHIP_DO.TAKEOFF);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
});

test('Dev: a ship spawned beside you stands on clear ground; you board, fly, land, leave it', () => {
  const { world, p, P } = setup();
  P.x[p] = mid(START_X); P.y[p] = mid(START_Y); rebuild(world); // away from the pad
  const ch = newChanges();
  assert.equal(spawnShip(world, ch, p, 2, 1, world.tick), true);
  assert.deepEqual(notes(ch, p), [NOTE.SPAWNED]);
  assert.equal(P.ship[p], 3);
  assert.equal(P.aboard[p], 0, 'still on foot');
  assert.ok(canLand(world, P.sx[p], P.sy[p], P.sfx[p], P.sfy[p]));
  assert.ok(Math.hypot(P.sx[p] - P.x[p], P.sy[p] - P.y[p]) < 41 * UNIT, 'near you');
  assert.deepEqual(told(ch, p, S.HANGAR).at(-1).slice(4, 7), [1, 1, 1]);
  [P.x[p], P.y[p]] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p]); rebuild(world);
  ship(world, p, SHIP_DO.BOARD);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  assert.equal(spawnShip(world, newChanges(), p, 0, 0, world.tick), false, 'not while aboard');
  ship(world, p, SHIP_DO.TAKEOFF);
  ship(world, p, SHIP_DO.LAND, P.sx[p], P.sy[p], P.sfx[p], P.sfy[p]);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  ship(world, p, SHIP_DO.LEAVE);
  assert.equal(P.aboard[p], 0);
});

test('Dev: the hull set worn out grounds the ship; mended, it flies again', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  setWear(world, newChanges(), p, 1);
  assert.deepEqual(parts(P, p), PARTS.map(() => content.ships.most));
  assert.deepEqual(notes(ship(world, p, SHIP_DO.TAKEOFF), p), [NOTE.WORN]);
  setWear(world, newChanges(), p, 0);
  ship(world, p, SHIP_DO.TAKEOFF);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
  // set in the air, it counts from now
  setWear(world, newChanges(), p, 0.5);
  assert.equal(wearNow(world, p, world.tick), content.ships.most / 2);
});

test('scraping the trees wears the hull, but never brings the ship down by itself', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  // the left side met the trees
  ship(world, p, SHIP_DO.STRIKE, 80, LEFT);
  assert.deepEqual(parts(P, p), [0, 80, 0, 0]);
  // one strike wears at most so much, and the part is left a breath short of broken
  for (let i = 0; i < 10; i++) ship(world, p, SHIP_DO.STRIKE, 9999, LEFT);
  assert.equal(parts(P, p)[LEFT], content.ships.most - 1);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
  // only in the air
  ship(world, p, SHIP_DO.LAND, mid(OPEN[0]), mid(OPEN[1]), 1024, 0);
  const before = parts(P, p);
  ship(world, p, SHIP_DO.STRIKE, 50, 0);
  assert.deepEqual(parts(P, p), before);
});

test('a crash out over the forest sets the ship down on the nearest open ground, worn out', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  // far out past the map's west edge, heading west
  const site = crashSite(world, mid(-60), mid(START_Y), -1024, 0);
  assert.ok(canLand(world, ...site));
  assert.ok(site[0] > 0, 'on the map');
  // where it went down, there is no ground to come down on
  assert.deepEqual(notes(ship(world, p, SHIP_DO.CRASH, mid(FOREST[0]), mid(FOREST[1]), 1024, 0), p), [NOTE.CANNOT_LAND]);
  ship(world, p, SHIP_DO.CRASH, ...site, LEFT);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  // the left side, which it came down on, broken; the rest shaken
  assert.equal(partWear(world, p, LEFT, world.tick), content.ships.most);
  assert.equal(wearNow(world, p, world.tick), content.ships.most);
  for (let k = 0; k < PARTS.length; k++) if (k !== LEFT) assert.ok(parts(P, p)[k] >= content.ships.crashSpread && parts(P, p)[k] < content.ships.most, PARTS[k]);
  assert.deepEqual([P.sx[p], P.sy[p]], [site[0], site[1]]);
  assert.deepEqual(notes(ship(world, p, SHIP_DO.TAKEOFF), p), [NOTE.WORN], 'stranded until mended');
  // mended where it lies, the broken side only, it flies again
  ship(world, p, SHIP_DO.LEAVE);
  give(world, p, { plate: 2, wire: 1 });
  assert.deepEqual(notes(ship(world, p, SHIP_DO.REPAIR, LEFT), p), [NOTE.MENDED]);
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
  // over the clearing, it comes down about where it was
  const near = crashSite(world, mid(OPEN[0]), mid(OPEN[1]), 1024, 0);
  assert.deepEqual(near, [mid(OPEN[0]), mid(OPEN[1]), 1024, 0]);
});

// a gap in the woods: room for a small craft's short keel, none for a big ship's, whichever way
function smallGap(world) {
  const [cx, cy] = FOREST, heads = [[1024, 0], [0, 1024], [-1024, 0], [0, -1024]];
  for (let r = 0; r < 60; r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
    if (heads.some(([fx, fy]) => canLand(world, mid(x), mid(y), fx, fy))) continue;
    const h = heads.find(([fx, fy]) => canLand(world, mid(x), mid(y), fx, fy, true));
    if (h) return [mid(x), mid(y), ...h];
  }
  return null;
}

test('a small craft sets down in a gap in the woods no big ship fits, and its pilot steps out beside it', () => {
  const { world, p, P } = setup();
  const NEEDLE = content.ships.designId.needle;
  assert.ok(content.ships.designs[NEEDLE].small);
  give(world, p, { plate: 6, wire: 8, cell: 4, spine: 2 });
  assert.deepEqual(notes(ship(world, p, SHIP_DO.BUILD, NEEDLE), p), [NOTE.BUILT]);
  [P.x[p], P.y[p]] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p], true); rebuild(world);
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  const gap = smallGap(world);
  assert.ok(gap, 'a gap near the hollow');
  ship(world, p, SHIP_DO.LAND, ...gap);
  assert.equal(P.aboard[p], SHIP_STATE.ABOARD);
  assert.equal(P.sx[p], gap[0]);
  ship(world, p, SHIP_DO.LEAVE);
  assert.deepEqual([P.x[p], P.y[p]], rampFoot(gap[0], gap[1], gap[2], gap[3], true));
  // a big ship chosen in its place stands on the pad: there is no room for it in the gap
  P.x[p] = mid(BENCH[0]); P.y[p] = mid(BENCH[1] + 1); rebuild(world);
  give(world, p, { plate: 6, wire: 4, cell: 1 });
  assert.deepEqual(notes(ship(world, p, SHIP_DO.BUILD, SEED), p), [NOTE.BUILT]);
  assert.deepEqual([P.sx[p], P.sy[p]], [content.ships.pad.x, content.ships.pad.y]);
});

test('a big ship still will not come down in that gap', () => {
  const { world, p, P } = withShip();
  ship(world, p, SHIP_DO.BOARD);
  ship(world, p, SHIP_DO.TAKEOFF);
  const gap = smallGap(world);
  assert.deepEqual(notes(ship(world, p, SHIP_DO.LAND, ...gap), p), [NOTE.CANNOT_LAND]);
  assert.equal(P.aboard[p], SHIP_STATE.FLYING);
});

test('a save from before the parts: its one hull wear goes on every part', () => {
  const { world, p, P } = withShip();
  P.wear[p * PARTS.length + LEFT] = 300;
  const save = toSave(world);
  const [key] = Object.keys(save.players);
  assert.match(save.players[key], /"wear":\[0,300\]/, 'saved part by part');
  save.players[key] = save.players[key].replace(/"wear":\[[^\]]*\]/, '"wear":420');
  const back = fromSave(content, save), q = back.keys.indexOf(key);
  assert.deepEqual(Array.from(back.players.cols.wear.subarray(q * PARTS.length, (q + 1) * PARTS.length)), [420, 420, 420, 420]);
});
