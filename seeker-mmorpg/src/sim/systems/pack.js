// The backpack and the ground. Items stack or do not, by kind. A thing dropped lies on the
// ground until its "gone at" tick.

import { S, NOTE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { addRow, removeRow, rows } from '../table.js';
import { schedule, DUE, chunkKeyAt } from '../world.js';
import { inReach, motionOf, STANDING, STOPPING } from './move.js';
import { GOAL } from '../kinds.js';

export function addItem(world, ch, p, item, amt) {
  const P = world.players.cols;
  const n = world.content.rules.packSlots;
  const base = p * n;
  let slot = -1;
  if (world.content.items[item].stack) {
    for (let i = 0; i < n; i++) if (P.packItem[base + i] === item) { slot = i; break; }
  }
  if (slot < 0) for (let i = 0; i < n; i++) if (!P.packItem[base + i]) { slot = i; break; }
  if (slot < 0) return false;
  if (!world.content.items[item].stack && P.packItem[base + slot]) return false;
  P.packItem[base + slot] = item;
  P.packAmt[base + slot] += amt;
  tell(ch, p, [S.PACK, slot, item, P.packAmt[base + slot]]);
  return true;
}

export function packFull(world, p, item) {
  const P = world.players.cols;
  const n = world.content.rules.packSlots;
  for (let i = 0; i < n; i++) {
    const it = P.packItem[p * n + i];
    if (!it) return false;
    if (it === item && world.content.items[item].stack) return false;
  }
  return true;
}

export function moveSlots(world, ch, p, a, b) {
  const n = world.content.rules.packSlots;
  if (!(a >= 0 && b >= 0 && a < n && b < n) || a === b) return false;
  const P = world.players.cols;
  const ia = p * n + a, ib = p * n + b;
  const ti = P.packItem[ia], ta = P.packAmt[ia];
  P.packItem[ia] = P.packItem[ib]; P.packAmt[ia] = P.packAmt[ib];
  P.packItem[ib] = ti; P.packAmt[ib] = ta;
  tell(ch, p, [S.PACK, a, P.packItem[ia], P.packAmt[ia]]);
  tell(ch, p, [S.PACK, b, P.packItem[ib], P.packAmt[ib]]);
  return true;
}

export function dropSlot(world, ch, p, slot, tick) {
  const n = world.content.rules.packSlots;
  if (!(slot >= 0 && slot < n)) return false;
  const P = world.players.cols;
  const i = p * n + slot;
  if (!P.packItem[i]) return false;
  putOnGround(world, ch, P.place[p], P.x[p], P.y[p], P.level[p], P.packItem[i], P.packAmt[i], tick);
  P.packItem[i] = 0; P.packAmt[i] = 0;
  tell(ch, p, [S.PACK, slot, 0, 0]);
  return true;
}

export function putOnGround(world, ch, place, x, y, level, item, amt, tick) {
  const G = world.ground.cols;
  const g = addRow(world.ground);
  G.place[g] = place; G.x[g] = x; G.y[g] = y; G.level[g] = level;
  G.item[g] = item; G.amt[g] = amt;
  G.goneAt[g] = tick + world.content.rules.groundTicks;
  schedule(world, G.goneAt[g], DUE.GROUND, g);
  emit(ch, chunkKeyAt(world.content, place, x, y), groundMessage(world, g));
  return g;
}

// Into the backpack, or onto the ground at their feet if it is full.
export function give(world, ch, p, item, amt, tick) {
  const P = world.players.cols;
  if (world.content.items[item].stack) { if (addItem(world, ch, p, item, amt)) return; }
  else { while (amt > 0 && addItem(world, ch, p, item, 1)) amt--; if (!amt) return; }
  putOnGround(world, ch, P.place[p], P.x[p], P.y[p], P.level[p], item, amt, tick);
  tell(ch, p, [S.NOTE, NOTE.PACK_FULL]);
}

export function countItem(world, p, item) {
  const P = world.players.cols;
  const n = world.content.rules.packSlots;
  let c = 0;
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i] === item) c += P.packAmt[p * n + i];
  return c;
}

// Take so many of an item out of the backpack, last slots first. Assumes there are enough.
export function removeItems(world, ch, p, item, amt) {
  const P = world.players.cols;
  const n = world.content.rules.packSlots;
  for (let i = n - 1; i >= 0 && amt > 0; i--) {
    const s = p * n + i;
    if (P.packItem[s] !== item) continue;
    const take = Math.min(amt, P.packAmt[s]);
    P.packAmt[s] -= take; amt -= take;
    if (!P.packAmt[s]) P.packItem[s] = 0;
    tell(ch, p, [S.PACK, i, P.packItem[s], P.packAmt[s]]);
  }
}

export function groundMessage(world, g) {
  const G = world.ground.cols;
  return [S.GROUND, g, G.place[g], G.x[g], G.y[g], G.level[g], G.item[g], G.amt[g]];
}

function onGround(world, p, g) {
  const P = world.players.cols, G = world.ground.cols;
  return Number.isInteger(g) && g >= 0 && g < world.ground.count && world.ground.alive[g]
    && G.place[g] === P.place[p] && G.level[g] === P.level[p];
}

// "Take that": at once if they stand within reach, on arriving if they are still walking the
// last steps to where they stopped.
export function take(world, ch, p, g) {
  const P = world.players.cols;
  if (!onGround(world, p, g)) { tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return false; }
  const how = motionOf(P, p);
  if (how === STOPPING) { P.goal[p] = GOAL.PICKUP; P.goalT[p] = g; return false; }
  if (how !== STANDING) { tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return false; }
  return pickUp(world, ch, p, g);
}

export function pickUp(world, ch, p, g) {
  const G = world.ground.cols;
  if (!onGround(world, p, g) || !inReach(world, p, G.x[g], G.y[g])) { tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return false; }
  if (!addItem(world, ch, p, G.item[g], G.amt[g])) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); return false; }
  removeGround(world, ch, g);
  return true;
}

export function removeGround(world, ch, g) {
  const G = world.ground.cols;
  emit(ch, chunkKeyAt(world.content, G.place[g], G.x[g], G.y[g]), [S.GROUND_GONE, g]);
  removeRow(world.ground, g);
}
