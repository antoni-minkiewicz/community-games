// Ships: built at the bench by the landing pad out of what the old wreck left (hull plate,
// wire, sealant, cells), upgraded there, mended there or beside the ship, boarded by its
// ramp, flown, and landed wherever the ground is clear. Flown too low it scrapes the trees,
// and a hard strike, or an engine worn out in the air, brings it down: it comes to rest on the
// nearest open ground, the part it came down on broken, and flies again only once that is mended.
//
// A ship wears part by part (content.js, PARTS: nose, left side, right side, engine): a scrape
// wears the part that met the trees (the page says which), the minutes in the air the engine,
// and a crash breaks the part it struck and wears the others. Each is mended on its own,
// beside the ship or at the bench, for what that part takes (less for less wear).
//
// The rules never fly a ship. While it flies its owner's page moves it, and the rules only
// know that it is up and since which tick: the hull wears by the minute in the air, counted
// when it lands. Landing is checked here: the ground under the hull must be open and the
// foot of the ramp somewhere one can stand. Its owner walks out there. A small craft (one
// seat, flown among the trunks) needs only a short keel's length of open ground, clear of
// the trunks either side, so it may set down in a gap in the woods; its pilot steps out
// close beside it.
//
// A ship's place: x, y in units, like a person's; its facing a heading of length 1024.
// Its ramp is on its right, a little forward of the middle.

import { S, NOTE, SHIP_DO, SHIP_STATE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { chunkOfPlayer, chunkKeyAt, indexPlayer, unindexPlayer } from '../world.js';
import { walkable, inMap } from '../map.js';
import { hits, dist, norm, UNIT, SHIFT } from '../motion.js';
import { stopAct } from './gather.js';
import { forgetMotion, moveMessage } from './move.js';
import { questShip } from './quest.js';
import { PARTS, ENGINE } from '../content.js';

export const TICKS_PER_MINUTE = 240;
// (the drawn hull is 0.72 of its design's size: client/gfx/ship/ship.js, SHIP_SCALE)
const DOOR_FORWARD = 362; // the ramp's foot: this far forward of the middle (2.1 m)
const DOOR_OUT = 565; // and this far out to the right (3.3 m)
const HALF_LENGTH = 1106; // the hull's keel, each way from the middle, that must be over open ground (6.5 m)
// a small craft: its keel each way (2.6 m), how far clear of a trunk along it (0.5 m), and
// where its pilot steps out: beside the middle, this far out to the right (1.4 m)
const SMALL_HALF = 443, SMALL_CLEAR = 85, SMALL_OUT = 240;

// Is player p's ship a small craft?
export const smallShip = (world, p) => !!world.content.ships.designs[world.players.cols.ship[p] - 1]?.small;

const ups = (world) => world.players.fields.find((f) => f[0] === 'shipUp')[1];
export const upgradeLevel = (world, p, track) => world.players.cols.shipUp[p * ups(world) + track];

// Where the ramp comes down, for a ship at (x, y) facing (fx, fy) (small: a small craft's step-out).
export function rampFoot(x, y, fx, fy, small = false) {
  const [ux, uy] = norm(fx, fy);
  const fwd = small ? 0 : DOOR_FORWARD, out = small ? SMALL_OUT : DOOR_OUT;
  // right of the way it faces (x east, y south): (-fy, fx)
  return [x + ((ux * fwd - uy * out) / 1024 | 0), y + ((uy * fwd + ux * out) / 1024 | 0)];
}

export function shipMessage(world, p) {
  const P = world.players.cols;
  return [S.SHIP, p, P.ship[p] - 1, P.sx[p], P.sy[p], P.sfx[p], P.sfy[p], shipState(world, p)];
}

export function shipState(world, p) {
  const P = world.players.cols;
  if (!P.ship[p]) return SHIP_STATE.NONE;
  return P.aboard[p] || SHIP_STATE.LANDED;
}

// (then each part's wear as last set, the engine's not counting the flight it is on: the page
// counts that on from `flying since`)
export function hangarMessage(world, p) {
  const P = world.players.cols;
  return [S.HANGAR, P.shipOwn[p], P.ship[p] - 1, wearNow(world, p, world.tick), upgradeLevel(world, p, 0), upgradeLevel(world, p, 1), upgradeLevel(world, p, 2), P.aboard[p] === SHIP_STATE.FLYING ? P.flewAt[p] : 0, P.aboard[p],
    ...PARTS.map((t, k) => P.wear[p * PARTS.length + k])];
}

// How worn one part is at this tick (PARTS), the engine counting the flight it is on.
export function partWear(world, p, k, tick) {
  const P = world.players.cols, sh = world.content.ships, w = P.wear[p * PARTS.length + k];
  if (k !== ENGINE || P.aboard[p] !== SHIP_STATE.FLYING) return w;
  const minutes100 = ((tick - P.flewAt[p]) * 100) / TICKS_PER_MINUTE;
  const add = (minutes100 * sh.perMinute) / (100 + sh.hullEases * upgradeLevel(world, p, 2)) | 0;
  return Math.min(sh.most, w + add);
}
// How worn the ship is at this tick: its most worn part.
export function wearNow(world, p, tick) {
  let w = 0;
  for (let k = 0; k < PARTS.length; k++) w = Math.max(w, partWear(world, p, k, tick));
  return w;
}
const setPart = (world, p, k, v) => { world.players.cols.wear[p * PARTS.length + k] = v; };
const setAllParts = (world, p, v) => { for (let k = 0; k < PARTS.length; k++) setPart(world, p, k, v); };
// The engine's wear in this flight, kept (on landing, or coming down).
const foldFlight = (world, p, tick) => setPart(world, p, ENGINE, partWear(world, p, ENGINE, tick));

// What mending part k takes now: its cost, scaled by how worn it is (at least one of each).
export function mendCost(world, p, k) {
  const sh = world.content.ships, w = partWear(world, p, k, world.tick);
  return sh.parts[k].map(([item, n]) => [item, Math.max(1, Math.ceil((n * w) / sh.most))]);
}

// ---------------------------------------------------------------- what costs what

function count(world, p, item) {
  const P = world.players.cols, n = world.content.rules.packSlots;
  let c = 0;
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i] === item) c += P.packAmt[p * n + i];
  return c;
}

export function canPay(world, p, cost) {
  return cost.every(([item, n]) => count(world, p, item) >= n);
}

function pay(world, ch, p, cost) {
  const P = world.players.cols, n = world.content.rules.packSlots;
  for (const [item, need] of cost) {
    let left = need;
    for (let i = 0; i < n && left > 0; i++) {
      const k = p * n + i;
      if (P.packItem[k] !== item) continue;
      const take = Math.min(left, P.packAmt[k]);
      P.packAmt[k] -= take; left -= take;
      if (!P.packAmt[k]) P.packItem[k] = 0;
      tell(ch, p, [S.PACK, i, P.packItem[k], P.packAmt[k]]);
    }
  }
}

// ---------------------------------------------------------------- where one stands

function nearBench(world, p) {
  const map = world.content.map, P = world.players.cols, r = world.content.ships.benchReach;
  const tx = P.x[p] >> SHIFT, ty = P.y[p] >> SHIFT, k = Math.ceil(r / UNIT) + 1;
  for (let b = ty - k; b <= ty + k; b++) for (let a = tx - k; a <= tx + k; a++) {
    if (map.propNames[map.propAt(a, b)] !== 'bench') continue;
    if (dist(P.x[p], P.y[p], a * UNIT + UNIT / 2, b * UNIT + UNIT / 2) <= r) return true;
  }
  return false;
}

function nearShip(world, p) {
  const P = world.players.cols;
  if (!P.ship[p]) return false;
  if (P.aboard[p] === SHIP_STATE.ABOARD) return true;
  return !P.aboard[p] && dist(P.x[p], P.y[p], P.sx[p], P.sy[p]) <= world.content.ships.shipReach;
}

// Put the player at (x, y), standing, and tell everyone who can see either place.
function place(world, ch, p, x, y, tick) {
  const P = world.players.cols;
  stopAct(world, ch, p);
  forgetMotion(world, p);
  if (!P.act[p]) P.nextAt[p] = 0;
  const before = chunkOfPlayer(world, p);
  P.x[p] = x; P.y[p] = y;
  const after = chunkOfPlayer(world, p);
  if (before !== after) {
    unindexPlayer(world, p, before);
    indexPlayer(world, p, after);
    ch.moved.push(p, before, after);
  }
  emit(ch, after, moveMessage(world, p, tick));
  tell(ch, p, [S.FIX, P.x[p], P.y[p]]);
}

// A ship taking the place of a smaller one (left in a gap in the woods) where there is no room
// for it: it stands on the pad instead, and the ones by the gap see the small one gone.
function toPadIfNoRoom(world, ch, p) {
  const P = world.players.cols, pad = world.content.ships.pad;
  if (canLand(world, P.sx[p], P.sy[p], P.sfx[p], P.sfy[p], smallShip(world, p))) return;
  const before = chunkKeyAt(world.content, 0, P.sx[p], P.sy[p]);
  P.sx[p] = pad.x; P.sy[p] = pad.y; P.sfx[p] = pad.f[0]; P.sfy[p] = pad.f[1];
  if (before !== chunkKeyAt(world.content, 0, pad.x, pad.y)) emit(ch, before, [S.SHIP, p, P.ship[p] - 1, pad.x, pad.y, pad.f[0], pad.f[1], SHIP_STATE.NONE]);
}

function told(world, ch, p) {
  emit(ch, chunkKeyAt(world.content, 0, world.players.cols.sx[p], world.players.cols.sy[p]), shipMessage(world, p));
  tell(ch, p, hangarMessage(world, p));
}

// May a ship come down at (x, y) facing (fx, fy)? The keel over open ground, and the foot of
// the ramp somewhere to stand. A small craft's keel is short, and kept clear of the trunks.
export function canLand(world, x, y, fx, fy, small = false) {
  const map = world.content.map;
  const [ux, uy] = norm(fx, fy);
  if (!ux && !uy) return false;
  const half = small ? SMALL_HALF : HALF_LENGTH;
  for (let d = -half; d <= half; d += 128) {
    const px = x + ((ux * d) / 1024 | 0), py = y + ((uy * d) / 1024 | 0);
    if (!walkable(map, px >> SHIFT, py >> SHIFT)) return false;
    if (small && hits(map, px, py, SMALL_CLEAR)) return false;
  }
  // and room for its wings, either side of the middle
  if (small && (hits(map, x - ((uy * SMALL_OUT) / 1024 | 0), y + ((ux * SMALL_OUT) / 1024 | 0), SMALL_CLEAR) || hits(map, x + ((uy * SMALL_OUT) / 1024 | 0), y - ((ux * SMALL_OUT) / 1024 | 0), SMALL_CLEAR))) return false;
  const [rx, ry] = rampFoot(x, y, ux, uy, small);
  return inMap(map, rx >> SHIFT, ry >> SHIFT) && !hits(map, rx, ry, world.content.rules.radius);
}

// ---------------------------------------------------------------- what one can ask

export function shipIntent(world, ch, p, op, a, b, c, d, tick, e = 0) {
  const P = world.players.cols, sh = world.content.ships;
  if (!sh) return false;
  const bad = (code) => { tell(ch, p, [S.NOTE, code]); return true; };
  switch (op) {
    case SHIP_DO.BUILD: {
      const des = sh.designs[a];
      if (!des) return false;
      if (P.aboard[p]) return bad(NOTE.NOT_HERE);
      if (!nearBench(world, p)) return bad(NOTE.NOT_HERE);
      if (P.shipOwn[p] & (1 << a)) return bad(NOTE.OWNED);
      if (!canPay(world, p, des.cost)) return bad(NOTE.NEED_MORE);
      pay(world, ch, p, des.cost);
      P.shipOwn[p] |= 1 << a;
      const first = !P.ship[p];
      P.ship[p] = a + 1;
      // a first ship stands on the pad; a later one takes the place of the one flown
      if (first) { P.sx[p] = sh.pad.x; P.sy[p] = sh.pad.y; P.sfx[p] = sh.pad.f[0]; P.sfy[p] = sh.pad.f[1]; }
      else toPadIfNoRoom(world, ch, p);
      told(world, ch, p);
      questShip(world, ch, p, tick);
      return bad(NOTE.BUILT);
    }
    case SHIP_DO.CHOOSE: {
      if (!sh.designs[a] || !(P.shipOwn[p] & (1 << a))) return false;
      if (P.aboard[p] || !nearBench(world, p)) return bad(NOTE.NOT_HERE);
      P.ship[p] = a + 1;
      toPadIfNoRoom(world, ch, p);
      told(world, ch, p);
      return true;
    }
    case SHIP_DO.UPGRADE: {
      const track = sh.upgrades[a];
      if (!track) return false;
      if (!P.ship[p]) return bad(NOTE.NO_SHIP);
      if (!nearBench(world, p) && !nearShip(world, p)) return bad(NOTE.NOT_HERE);
      const lvl = upgradeLevel(world, p, a);
      if (lvl >= track.length) return bad(NOTE.TOP);
      if (!canPay(world, p, track[lvl])) return bad(NOTE.NEED_MORE);
      pay(world, ch, p, track[lvl]);
      P.shipUp[p * ups(world) + a] = lvl + 1;
      told(world, ch, p);
      return bad(NOTE.UPGRADED);
    }
    case SHIP_DO.REPAIR: {
      // a: the part (PARTS)
      if (!P.ship[p]) return bad(NOTE.NO_SHIP);
      if (!(a >= 0 && a < PARTS.length)) return false;
      if (P.aboard[p] === SHIP_STATE.FLYING || (!nearBench(world, p) && !nearShip(world, p))) return bad(NOTE.NOT_HERE);
      if (!partWear(world, p, a, tick)) return bad(NOTE.WHOLE);
      const cost = mendCost(world, p, a);
      if (!canPay(world, p, cost)) return bad(NOTE.NEED_MORE);
      pay(world, ch, p, cost);
      setPart(world, p, a, 0);
      told(world, ch, p);
      return bad(NOTE.MENDED);
    }
    case SHIP_DO.BOARD: {
      if (!P.ship[p]) return bad(NOTE.NO_SHIP);
      if (P.aboard[p]) return true;
      const [rx, ry] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p], smallShip(world, p));
      if (dist(P.x[p], P.y[p], rx, ry) > world.content.rules.reach * 2 && !nearShip(world, p)) return bad(NOTE.CANNOT_REACH);
      place(world, ch, p, rx, ry, tick);
      P.aboard[p] = SHIP_STATE.ABOARD;
      told(world, ch, p);
      return true;
    }
    case SHIP_DO.LEAVE: {
      if (P.aboard[p] !== SHIP_STATE.ABOARD) return false;
      P.aboard[p] = 0;
      const [rx, ry] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p], smallShip(world, p));
      place(world, ch, p, rx, ry, tick);
      told(world, ch, p);
      return true;
    }
    case SHIP_DO.TAKEOFF: {
      if (P.aboard[p] !== SHIP_STATE.ABOARD) return false;
      if (wearNow(world, p, tick) >= sh.most) return bad(NOTE.WORN);
      P.aboard[p] = SHIP_STATE.FLYING;
      P.flewAt[p] = tick;
      told(world, ch, p);
      return true;
    }
    case SHIP_DO.STRIKE: {
      // the page felt the trees: part b (PARTS) wears by a (a strike never brings it down
      // here: the page asks CRASH for that)
      if (P.aboard[p] !== SHIP_STATE.FLYING || !Number.isInteger(a) || a <= 0 || !(b >= 0 && b < PARTS.length)) return false;
      // (the engine's wear in this flight is counted on top, from flewAt)
      setPart(world, p, b, Math.min(sh.most - 1, P.wear[p * PARTS.length + b] + Math.min(a, sh.strikeMost)));
      told(world, ch, p);
      return true;
    }
    case SHIP_DO.LAND:
    case SHIP_DO.CRASH: {
      if (P.aboard[p] !== SHIP_STATE.FLYING) return false;
      if (![a, b, c, d].every((v) => Number.isInteger(v) && Math.abs(v) < 0x1000000)) return false;
      if (!canLand(world, a, b, c, d, smallShip(world, p))) return bad(NOTE.CANNOT_LAND);
      foldFlight(world, p, tick);
      if (op === SHIP_DO.CRASH) {
        // e: the part it came down on (PARTS), broken; the others shaken
        const hit = e >= 0 && e < PARTS.length ? e : 0;
        for (let k = 0; k < PARTS.length; k++) setPart(world, p, k, k === hit ? sh.most : Math.min(sh.most - 1, partWear(world, p, k, tick) + sh.crashSpread));
      }
      P.aboard[p] = SHIP_STATE.ABOARD;
      P.flewAt[p] = 0;
      const before = chunkKeyAt(world.content, 0, P.sx[p], P.sy[p]);
      const [ux, uy] = norm(c, d);
      P.sx[p] = a; P.sy[p] = b; P.sfx[p] = ux; P.sfy[p] = uy;
      // the ones by the place it left see it gone
      if (before !== chunkKeyAt(world.content, 0, a, b)) emit(ch, before, [S.SHIP, p, P.ship[p] - 1, a, b, ux, uy, SHIP_STATE.NONE]);
      const [rx, ry] = rampFoot(a, b, ux, uy, smallShip(world, p));
      place(world, ch, p, rx, ry, tick);
      told(world, ch, p);
      return true;
    }
    default:
      return false;
  }
}

// The open ground nearest (x, y) where a ship may stand, between r0 and r1 units out: the
// ship's own facing (fx, fy) tried first, then the four ways (small: room for a small craft).
// [x, y, fx, fy], or null.
const HEADS = [[1024, 0], [0, 1024], [-1024, 0], [0, -1024]];
export function clearSpotNear(world, x, y, r0, r1, fx = 0, fy = 0, small = false) {
  const own = fx || fy ? [norm(fx, fy)] : [];
  for (let r = r0; r <= r1; r += UNIT) {
    const n = Math.max(1, Math.min(96, Math.round((r / UNIT) * 3)));
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const px = x + Math.round(Math.cos(t) * r), py = y + Math.round(Math.sin(t) * r);
      for (const [hx, hy] of [...own, ...HEADS]) if (canLand(world, px, py, hx, hy, small)) return [px, py, hx, hy];
    }
  }
  return null;
}

// Where a ship brought down at (x, y), facing (fx, fy), comes to rest: the nearest open ground,
// however far (the pad if nothing nearer).
export function crashSite(world, x, y, fx, fy, small = false) {
  const map = world.content.map, pad = world.content.ships.pad;
  return clearSpotNear(world, x, y, 0, Math.min(map.w + map.h, 320) * UNIT, fx, fy, small) || [pad.x, pad.y, pad.f[0], pad.f[1]];
}

// Joining while aboard a ship that was flying when the world was saved: it came down where
// it stood, and its owner is inside.
export function settleShip(world, p) {
  const P = world.players.cols;
  if (P.aboard[p] === SHIP_STATE.FLYING) {
    foldFlight(world, p, world.tick);
    P.aboard[p] = SHIP_STATE.ABOARD;
    P.flewAt[p] = 0;
  }
}


// For trying the ships out (the title's Fly, never a played world): every design owned, this
// one chosen, each upgrade track at `level` (clamped to its length), the hull whole, the ship on
// the pad, and its owner inside it.
export function giveShips(world, ch, p, design, level, tick) {
  const P = world.players.cols, sh = world.content.ships;
  if (!sh || !sh.designs[design]) return false;
  P.shipOwn[p] = (1 << sh.designs.length) - 1;
  P.ship[p] = design + 1;
  sh.upgrades.forEach((track, t) => { P.shipUp[p * ups(world) + t] = Math.max(0, Math.min(track.length, level | 0)); });
  setAllParts(world, p, 0); P.flewAt[p] = 0;
  P.sx[p] = sh.pad.x; P.sy[p] = sh.pad.y; P.sfx[p] = sh.pad.f[0]; P.sfy[p] = sh.pad.f[1];
  const [rx, ry] = rampFoot(P.sx[p], P.sy[p], P.sfx[p], P.sfy[p], smallShip(world, p));
  place(world, ch, p, rx, ry, tick);
  P.aboard[p] = SHIP_STATE.ABOARD;
  told(world, ch, p);
  questShip(world, ch, p, tick);
  return true;
}

// ---------------------------------------------------------------- dev cheats (the Esc menu's Dev page)

// A ship of this design set down on clear ground near the player, owned, chosen, each upgrade
// track at `level`, the hull whole; the player stays on foot beside it. Not while aboard.
export function spawnShip(world, ch, p, design, level, tick) {
  const P = world.players.cols, sh = world.content.ships;
  const bad = (code) => { tell(ch, p, [S.NOTE, code]); return false; };
  if (!sh || !sh.designs[design]) return false;
  if (P.aboard[p]) return bad(NOTE.NOT_HERE);
  const at = clearSpotNear(world, P.x[p], P.y[p], 6 * UNIT, 40 * UNIT, 0, 0, !!sh.designs[design].small);
  if (!at) return bad(NOTE.CANNOT_LAND);
  const before = P.ship[p] ? chunkKeyAt(world.content, 0, P.sx[p], P.sy[p]) : null;
  P.shipOwn[p] |= 1 << design;
  P.ship[p] = design + 1;
  sh.upgrades.forEach((track, t) => { P.shipUp[p * ups(world) + t] = Math.max(0, Math.min(track.length, level | 0)); });
  setAllParts(world, p, 0); P.flewAt[p] = 0;
  [P.sx[p], P.sy[p], P.sfx[p], P.sfy[p]] = at;
  if (before !== null && before !== chunkKeyAt(world.content, 0, at[0], at[1])) emit(ch, before, [S.SHIP, p, P.ship[p] - 1, at[0], at[1], at[2], at[3], SHIP_STATE.NONE]);
  told(world, ch, p);
  questShip(world, ch, p, tick);
  tell(ch, p, [S.NOTE, NOTE.SPAWNED]);
  return true;
}

// The Esc menu's Dev page: set the player down on the open tile nearest (tx, ty), in tiles.
// Not aboard a ship: its owner would be left in the air.
export function devGo(world, ch, p, tx, ty, tick) {
  const P = world.players.cols, map = world.content.map, R = world.content.rules.radius;
  if (P.aboard[p]) { tell(ch, p, [S.NOTE, NOTE.NOT_HERE]); return false; }
  for (let r = 0; r <= 8; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx + dx, y = ty + dy;
        const ux = x * UNIT + UNIT / 2, uy = y * UNIT + UNIT / 2;
        if (!walkable(map, x, y) || hits(map, ux, uy, R)) continue;
        place(world, ch, p, ux, uy, tick);
        return true;
      }
    }
  }
  tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]);
  return false;
}

// Set every part's wear to `part` of the most (0 whole, 1 broken), in the air or on the ground.
export function setWear(world, ch, p, part) {
  const P = world.players.cols, sh = world.content.ships;
  if (!sh || !P.ship[p]) { tell(ch, p, [S.NOTE, NOTE.NO_SHIP]); return false; }
  setAllParts(world, p, Math.max(0, Math.min(sh.most, Math.round(sh.most * part))));
  if (P.aboard[p] === SHIP_STATE.FLYING) P.flewAt[p] = world.tick;
  told(world, ch, p);
  tell(ch, p, [S.NOTE, NOTE.HULL_SET]);
  return true;
}
