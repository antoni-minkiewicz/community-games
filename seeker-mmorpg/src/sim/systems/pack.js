// The backpack and the ground. Items stack or do not, by kind. A thing dropped lies on the
// ground until its "gone at" tick.

import { S, NOTE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { addRow, removeRow, rows } from '../table.js';
import { schedule, DUE, chunkKey } from '../world.js';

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
  const G = world.ground.cols;
  const g = addRow(world.ground);
  G.place[g] = P.place[p]; G.x[g] = P.x[p]; G.y[g] = P.y[p]; G.level[g] = P.level[p];
  G.item[g] = P.packItem[i]; G.amt[g] = P.packAmt[i];
  G.goneAt[g] = tick + world.content.rules.groundTicks;
  schedule(world, G.goneAt[g], DUE.GROUND, g);
  P.packItem[i] = 0; P.packAmt[i] = 0;
  tell(ch, p, [S.PACK, slot, 0, 0]);
  emit(ch, chunkKey(world.content, G.place[g], G.x[g], G.y[g]), groundMessage(world, g));
  return true;
}

export function groundMessage(world, g) {
  const G = world.ground.cols;
  return [S.GROUND, g, G.place[g], G.x[g], G.y[g], G.level[g], G.item[g], G.amt[g]];
}

// The newest thing lying on a tile, or -1.
export function groundAt(world, place, x, y, level) {
  const G = world.ground.cols;
  let best = -1;
  for (const g of rows(world.ground)) {
    if (G.place[g] === place && G.x[g] === x && G.y[g] === y && G.level[g] === level) {
      if (best < 0 || G.goneAt[g] > G.goneAt[best] || (G.goneAt[g] === G.goneAt[best] && g > best)) best = g;
    }
  }
  return best;
}

export function pickUp(world, ch, p) {
  const P = world.players.cols;
  const g = groundAt(world, P.place[p], P.x[p], P.y[p], P.level[p]);
  if (g < 0) return false;
  const G = world.ground.cols;
  if (!addItem(world, ch, p, G.item[g], G.amt[g])) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); return false; }
  removeGround(world, ch, g);
  return true;
}

export function removeGround(world, ch, g) {
  const G = world.ground.cols;
  emit(ch, chunkKey(world.content, G.place[g], G.x[g], G.y[g]), [S.GROUND_GONE, g]);
  removeRow(world.ground, g);
}
