// The backpack, the pockets, what is worn, and the ground.
//
// A character's slots are one row of numbers: the backpack's own slots first, then one run of
// slots per pocket (rules.pockets). A pocket is open only while something worn opens it (a
// pack on the back, a belt), and only as many of its slots as that thing has. Some pockets
// take only some families of things (a belt's: food and medicine).
//
// Items stack or do not, by kind. A thing dropped lies on the ground until its "gone at" tick.

import { S, NOTE, GOAL, WEAR, WEAR_PLACES } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { addRow, removeRow } from '../table.js';
import { schedule, DUE, chunkKeyAt, chunkOfPlayer } from '../world.js';
import { levelOf } from '../content.js';
import { inReach, motionOf, STANDING, STOPPING } from './move.js';
import { questHave } from './quest.js';

const WORN_N = WEAR_PLACES.length;

// ---------------------------------------------------------------- slots and pockets

export function slotCount(world) { return world.content.rules.slots; }

// The pocket a slot belongs to, or null for the backpack's own.
function pocketOf(world, slot) {
  for (const k of world.content.rules.pockets) if (slot >= k.base && slot < k.base + k.max) return k;
  return null;
}

// What is worn where a pocket comes from, as an item (or null).
function opener(world, p, k) {
  const it = world.players.cols.worn[p * WORN_N + k.wear];
  return it ? world.content.items[it] : null;
}

// Whether this slot is there to use at all, and whether it takes this item (0: anything).
export function slotTakes(world, p, slot, item = 0) {
  if (!(slot >= 0 && slot < slotCount(world))) return false;
  const k = pocketOf(world, slot);
  if (!k) return true;
  const bag = opener(world, p, k);
  if (!bag || slot - k.base >= bag.pocket) return false;
  return !item || !bag.holds || bag.holds.has(world.content.items[item].family);
}

// Slots in the order things go into them: pockets made for this kind of thing first, then the
// backpack, then pockets that take anything.
function order(world, p, item) {
  const out = [];
  const pockets = world.content.rules.pockets;
  for (const k of pockets) {
    const bag = opener(world, p, k);
    if (bag?.holds && item && slotTakes(world, p, k.base, item)) for (let i = 0; i < bag.pocket; i++) out.push(k.base + i);
  }
  for (let i = 0; i < world.content.rules.packSlots; i++) out.push(i);
  for (const k of pockets) {
    const bag = opener(world, p, k);
    if (bag && !bag.holds) for (let i = 0; i < bag.pocket; i++) out.push(k.base + i);
  }
  return out;
}

function setSlot(ch, P, p, n, slot, item, amt) {
  P.packItem[p * n + slot] = item; P.packAmt[p * n + slot] = item ? amt : 0;
  tell(ch, p, [S.PACK, slot, item, item ? amt : 0]);
}

// A free slot this item may go into, or -1. `but` is a slot to leave out.
function freeSlot(world, p, item, but = -1) {
  const P = world.players.cols, n = slotCount(world);
  for (const i of order(world, p, item)) if (i !== but && !P.packItem[p * n + i]) return i;
  return -1;
}

export function addItem(world, ch, p, item, amt) {
  const P = world.players.cols;
  const n = slotCount(world);
  const base = p * n;
  let slot = -1;
  if (world.content.items[item].stack) {
    for (const i of order(world, p, item)) if (P.packItem[base + i] === item) { slot = i; break; }
  }
  if (slot < 0) slot = freeSlot(world, p, item);
  if (slot < 0) return false;
  P.packItem[base + slot] = item;
  P.packAmt[base + slot] += amt;
  tell(ch, p, [S.PACK, slot, item, P.packAmt[base + slot]]);
  questHave(world, ch, p, item); // a quest step may ask only that they carry it
  return true;
}

export function packFull(world, p, item) {
  const P = world.players.cols;
  const n = slotCount(world);
  for (const i of order(world, p, item)) {
    const it = P.packItem[p * n + i];
    if (!it) return false;
    if (item && it === item && world.content.items[item].stack) return false;
  }
  return true;
}

// Swap two slots, if each thing may go where it is going.
export function moveSlots(world, ch, p, a, b) {
  const n = slotCount(world);
  if (!(a >= 0 && b >= 0 && a < n && b < n) || a === b) return false;
  const P = world.players.cols;
  const ia = p * n + a, ib = p * n + b;
  const ti = P.packItem[ia], ta = P.packAmt[ia];
  if (!slotTakes(world, p, b, ti) || !slotTakes(world, p, a, P.packItem[ib])) { tell(ch, p, [S.NOTE, NOTE.WONT_FIT]); return true; }
  // the same stackable thing: one stack
  if (ti && ti === P.packItem[ib] && world.content.items[ti].stack) {
    setSlot(ch, P, p, n, b, ti, ta + P.packAmt[ib]);
    setSlot(ch, P, p, n, a, 0, 0);
    return true;
  }
  P.packItem[ia] = P.packItem[ib]; P.packAmt[ia] = P.packAmt[ib];
  P.packItem[ib] = ti; P.packAmt[ib] = ta;
  tell(ch, p, [S.PACK, a, P.packItem[ia], P.packAmt[ia]]);
  tell(ch, p, [S.PACK, b, P.packItem[ib], P.packAmt[ib]]);
  return true;
}

export function dropSlot(world, ch, p, slot, tick) {
  const n = slotCount(world);
  if (!(slot >= 0 && slot < n)) return false;
  const P = world.players.cols;
  const i = p * n + slot;
  if (!P.packItem[i]) return false;
  putOnGround(world, ch, P.place[p], P.x[p], P.y[p], P.level[p], P.packItem[i], P.packAmt[i], tick);
  setSlot(ch, P, p, n, slot, 0, 0);
  return true;
}

// ---------------------------------------------------------------- what is worn

export function wornItem(world, p, place) { return world.players.cols.worn[p * WORN_N + place]; }

// All the armour worn, and the plain attack of what is held.
export function armourOf(world, p) {
  let a = 0;
  for (let w = 0; w < WORN_N; w++) { const it = wornItem(world, p, w); if (it) a += world.content.items[it].armour; }
  return a;
}
export function hitOf(world, p) {
  const it = wornItem(world, p, WEAR.MAIN);
  return it ? world.content.items[it].hit : 0;
}

export function wornMessage(world, p, place) { return [S.WORN, p, place, wornItem(world, p, place)]; }

function setWorn(world, ch, p, place, item) {
  world.players.cols.worn[p * WORN_N + place] = item;
  if (world.players.cols.here[p]) emit(ch, chunkOfPlayer(world, p), wornMessage(world, p, place));
  else tell(ch, p, wornMessage(world, p, place));
}

function meetsNeeds(world, p, def) {
  const w = world.content.skills.length;
  for (const [s, l] of def.needs) if (levelOf(world.content.levels, world.players.cols.xp[p * w + s]) < l) return false;
  return true;
}

// The things in a pocket, as [slot, item, amount], and whether another bag's pocket (of so many
// slots, taking those families) could hold them all.
function pocketThings(world, p, k) {
  const P = world.players.cols, n = slotCount(world), out = [];
  for (let i = 0; i < k.max; i++) { const s = k.base + i; if (P.packItem[p * n + s]) out.push([s, P.packItem[p * n + s], P.packAmt[p * n + s]]); }
  return out;
}
function fits(world, things, bag) {
  if (!bag || things.length > bag.pocket) return false;
  return things.every(([, it]) => !bag.holds || bag.holds.has(world.content.items[it].family));
}

// Wear or hold what is in that slot. What was worn there goes back into that slot. A thing for
// both hands sends what the other hand holds into the backpack, and so does the other way round.
// A new bag takes over what the old one's pocket held, or it is refused.
export function equip(world, ch, p, slot) {
  const P = world.players.cols, n = slotCount(world);
  if (!(slot >= 0 && slot < n)) return false;
  const item = P.packItem[p * n + slot];
  if (!item) return false;
  const def = world.content.items[item];
  if (def.wear < 0) { tell(ch, p, [S.NOTE, NOTE.CANNOT_WEAR]); return true; }
  if (!meetsNeeds(world, p, def)) { tell(ch, p, [S.NOTE, NOTE.LEVEL]); return true; }
  const place = def.wear;
  const old = wornItem(world, p, place);
  // the other hand, if one of the two things needs both
  let freeHand = -1;
  if (place === WEAR.MAIN && def.twoHands && wornItem(world, p, WEAR.OFF)) freeHand = WEAR.OFF;
  if (place === WEAR.OFF) { const m = wornItem(world, p, WEAR.MAIN); if (m && world.content.items[m].twoHands) freeHand = WEAR.MAIN; }
  // a bag: its pocket must take over the old one's things
  const k = def.pocket || (old && world.content.items[old].pocket) ? world.content.rules.pockets.find((x) => x.wear === place) : null;
  const moving = k ? pocketThings(world, p, k).filter(([s]) => s !== slot) : [];
  if (moving.length && !fits(world, moving, def.pocket ? def : null)) { tell(ch, p, [S.NOTE, NOTE.POCKET_FULL]); return true; }
  // what the other hand held needs a slot of its own when the old thing takes this one
  if (freeHand >= 0 && old && freeSlot(world, p, wornItem(world, p, freeHand), slot) < 0) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); return true; }
  // the slot the bag comes from may be in its own pocket: it is emptied before the bag is worn
  setSlot(ch, P, p, n, slot, 0, 0);
  if (k) {
    for (const [s] of moving) setSlot(ch, P, p, n, s, 0, 0);
    setWorn(world, ch, p, place, item);
    moving.forEach(([, it, amt], i) => setSlot(ch, P, p, n, k.base + i, it, amt));
  } else setWorn(world, ch, p, place, item);
  if (old) {
    if (slotTakes(world, p, slot, old) && !P.packItem[p * n + slot]) setSlot(ch, P, p, n, slot, old, 1);
    else if (!addItem(world, ch, p, old, 1)) giveBack(world, ch, p, old);
  }
  if (freeHand >= 0) {
    const other = wornItem(world, p, freeHand);
    setWorn(world, ch, p, freeHand, 0);
    if (!addItem(world, ch, p, other, 1)) giveBack(world, ch, p, other);
  }
  return true;
}

// Nowhere to put it: it falls at their feet. (Only when a swap leaves no room.)
function giveBack(world, ch, p, item) {
  const P = world.players.cols;
  putOnGround(world, ch, P.place[p], P.x[p], P.y[p], P.level[p], item, 1, world.tick);
  tell(ch, p, [S.NOTE, NOTE.PACK_FULL]);
}

// Take off what is worn there, into that slot or (to = -1) the first free one. A bag whose
// pocket still holds something stays on.
export function unequip(world, ch, p, place, to = -1) {
  if (!(place >= 0 && place < WORN_N)) return false;
  const item = wornItem(world, p, place);
  if (!item) return false;
  const P = world.players.cols, n = slotCount(world);
  const def = world.content.items[item];
  const k = def.pocket ? world.content.rules.pockets.find((x) => x.wear === place) : null;
  if (k && pocketThings(world, p, k).length) { tell(ch, p, [S.NOTE, NOTE.POCKET_FULL]); return true; }
  const inOwnPocket = (s) => k && s >= k.base && s < k.base + k.max;
  if (to >= 0 && (!slotTakes(world, p, to, item) || inOwnPocket(to))) { tell(ch, p, [S.NOTE, NOTE.WONT_FIT]); return true; }
  if (to >= 0 && P.packItem[p * n + to]) {
    // onto something: if that can be worn here, the two change places
    const there = P.packItem[p * n + to];
    if (world.content.items[there].wear === place) return equip(world, ch, p, to);
    to = -1;
  }
  if (to < 0) {
    to = -1;
    for (const s of order(world, p, item)) if (!inOwnPocket(s) && !P.packItem[p * n + s]) { to = s; break; }
  }
  if (to < 0) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); return true; }
  setWorn(world, ch, p, place, 0);
  setSlot(ch, P, p, n, to, item, 1);
  return true;
}

// A new character's clothes and first things.
export function giveKit(world, p) {
  const P = world.players.cols, n = slotCount(world);
  for (const it of world.content.rules.kit.worn) P.worn[p * WORN_N + world.content.items[it].wear] = it;
  world.content.rules.kit.pack.forEach(([it, amt], i) => { P.packItem[p * n + i] = it; P.packAmt[p * n + i] = amt; });
}

// ---------------------------------------------------------------- the ground

export function putOnGround(world, ch, place, x, y, level, item, amt, tick, lasts = world.content.rules.groundTicks) {
  const G = world.ground.cols;
  const g = addRow(world.ground);
  G.place[g] = place; G.x[g] = x; G.y[g] = y; G.level[g] = level;
  G.item[g] = item; G.amt[g] = amt;
  G.goneAt[g] = tick + lasts;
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
  const n = slotCount(world);
  let c = 0;
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i] === item) c += P.packAmt[p * n + i];
  return c;
}

// Take so many of an item out of the backpack, last slots first. Assumes there are enough.
export function removeItems(world, ch, p, item, amt) {
  const P = world.players.cols;
  const n = slotCount(world);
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
