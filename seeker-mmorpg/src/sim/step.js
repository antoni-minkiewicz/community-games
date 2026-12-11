// step(world, intents) -> changes. One tick of the rules.
//
// 1. Take each player's intent and check it. A bad intent is dropped and the player told;
//    it never throws.
// 2. Run what is due this tick, and only that.
// 3. Return the changes.
//
// intents: [[player, kind, ...args]]. One main intent per player (the last wins) plus a few
// free ones (say, move, drop). The order players are handled in rotates with the tick.

import { C, S, GOAL, NOTE, ACT } from './kinds.js';
import { newChanges, emit, tell } from './changes.js';
import { rows } from './table.js';
import { DUE, chunkOfPlayer, indexPlayer, unindexPlayer, addPlayer } from './world.js';
import { inMap } from './map.js';
import { pathTo } from './path.js';
import { startPath, stepWalker, stopHere, pathMessage } from './systems/walk.js';
import { useNode, begin, attempt, stopAct } from './systems/gather.js';
import { moveSlots, dropSlot, pickUp, groundAt, removeGround, groundMessage } from './systems/pack.js';
import { say } from './systems/talk.js';

const FREE = new Set([C.SAY, C.MOVE, C.DROP]);
const MAX_FREE = 4;

export function step(world, intents, ch = newChanges()) {
  const T = world.tick;
  const P = world.players.cols;

  // 1. intents, sorted by player, then rotated so nobody always goes first
  if (intents.length) {
    const byPlayer = new Map();
    for (const it of intents) {
      if (!Array.isArray(it) || !Number.isInteger(it[0])) continue;
      const p = it[0];
      if (p < 0 || p >= world.players.count || !world.players.alive[p] || !P.here[p]) continue;
      let e = byPlayer.get(p);
      if (!e) byPlayer.set(p, (e = { main: null, free: [] }));
      if (FREE.has(it[1])) { if (e.free.length < MAX_FREE) e.free.push(it); }
      else e.main = it;
    }
    const order = [...byPlayer.keys()].sort((a, b) => a - b);
    const start = order.length ? T % order.length : 0;
    for (let k = 0; k < order.length; k++) {
      const p = order[(start + k) % order.length];
      const e = byPlayer.get(p);
      for (const it of e.free) handle(world, ch, p, it, T);
      if (e.main) handle(world, ch, p, e.main, T);
    }
  }

  // 2. what is due
  const list = world.due.get(T);
  if (list) {
    world.due.delete(T);
    const pairs = [];
    for (let i = 0; i < list.length; i += 2) pairs.push(list[i] * 0x1000000 + list[i + 1]);
    pairs.sort((a, b) => a - b);
    const uniq = pairs.filter((v, i) => i === 0 || v !== pairs[i - 1]);
    const n = uniq.length;
    const start = n ? T % n : 0;
    for (let k = 0; k < n; k++) {
      const v = uniq[(start + k) % n];
      const kind = Math.floor(v / 0x1000000), id = v % 0x1000000;
      if (kind === DUE.PLAYER) duePlayer(world, ch, id, T);
      else if (kind === DUE.GROUND) dueGround(world, ch, id, T);
    }
  }

  world.tick = T + 1;
  return ch;
}

function duePlayer(world, ch, p, T) {
  const P = world.players.cols;
  if (!world.players.alive[p] || P.nextAt[p] !== T || !P.here[p]) return;
  if (P.pathLen[p]) {
    if (stepWalker(world, ch, p, T)) arrive(world, ch, p, T);
  } else if (P.act[p] === ACT.GATHER) {
    attempt(world, ch, p, T);
  }
}

function dueGround(world, ch, g, T) {
  if (!world.ground.alive[g] || world.ground.cols.goneAt[g] !== T) return;
  removeGround(world, ch, g);
}

function arrive(world, ch, p, T) {
  const P = world.players.cols;
  const goal = P.goal[p];
  const gx = P.goalX[p], gy = P.goalY[p];
  P.goal[p] = 0; P.goalX[p] = 0; P.goalY[p] = 0;
  if (goal === GOAL.GATHER) {
    const n = world.content.map.nodeAt[gy * world.content.map.w + gx];
    if (n >= 0 && Math.max(Math.abs(P.x[p] - gx), Math.abs(P.y[p] - gy)) === 1) begin(world, ch, p, n, T);
  } else if (goal === GOAL.PICKUP) {
    if (P.x[p] === gx && P.y[p] === gy) pickUp(world, ch, p);
  }
}

function okInt(v) { return Number.isInteger(v) && v >= -0x40000000 && v <= 0x40000000; }

function bad(ch, p) { tell(ch, p, [S.NOTE, NOTE.BAD]); }

function handle(world, ch, p, it, T) {
  const P = world.players.cols;
  const map = world.content.map;
  const kind = it[1];
  switch (kind) {
    case C.WALK:
    case C.USE: {
      const [, , place, x, y, level] = it;
      if (![place, x, y, level].every(okInt) || place !== P.place[p] || level !== P.level[p] || !inMap(map, x, y)) return bad(ch, p);
      if (kind === C.USE) {
        const n = map.nodeAt[y * map.w + x];
        if (n >= 0) { stopAct(world, ch, p); return useNode(world, ch, p, n, T); }
        const g = groundAt(world, place, x, y, level);
        if (g >= 0) {
          stopAct(world, ch, p);
          if (P.x[p] === x && P.y[p] === y) { stopHere(world, ch, p); pickUp(world, ch, p); return; }
          const path = pathTo(map, P.x[p], P.y[p], x, y, world.content.rules.maxPath);
          if (!path || path[path.length - 2] !== x || path[path.length - 1] !== y) {
            stopHere(world, ch, p); tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return;
          }
          startPath(world, ch, p, path, T);
          P.goal[p] = GOAL.PICKUP; P.goalX[p] = x; P.goalY[p] = y;
          return;
        }
      }
      stopAct(world, ch, p);
      const path = pathTo(map, P.x[p], P.y[p], x, y, world.content.rules.maxPath);
      if (!path) { stopHere(world, ch, p); tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return; }
      P.goal[p] = 0; P.goalX[p] = 0; P.goalY[p] = 0;
      if (!startPath(world, ch, p, path, T)) stopHere(world, ch, p);
      return;
    }
    case C.MOVE: {
      const [, , a, b] = it;
      if (!okInt(a) || !okInt(b) || !moveSlots(world, ch, p, a, b)) bad(ch, p);
      return;
    }
    case C.DROP: {
      const [, , slot] = it;
      if (!okInt(slot) || !dropSlot(world, ch, p, slot, T)) bad(ch, p);
      return;
    }
    case C.SAY: {
      say(world, ch, p, it[2]);
      return;
    }
    default:
      bad(ch, p);
  }
}

// ---------------------------------------------------------------- coming and going

export function enterWorld(world, ch, key, name) {
  const p = addPlayer(world, key);
  const P = world.players.cols;
  world.names[p] = name || key;
  if (!P.here[p]) {
    P.here[p] = 1;
    indexPlayer(world, p, chunkOfPlayer(world, p));
    for (const m of describePlayer(world, p)) emit(ch, chunkOfPlayer(world, p), m);
  }
  return p;
}

export function leaveWorld(world, ch, p) {
  const P = world.players.cols;
  if (!P.here[p]) return;
  stopAct(world, ch, p);
  stopHere(world, ch, p);
  P.nextAt[p] = 0;
  const key = chunkOfPlayer(world, p);
  unindexPlayer(world, p, key);
  P.here[p] = 0;
  emit(ch, key, [S.LEAVE, p]);
}

// ---------------------------------------------------------------- snapshots
// A snapshot is just events: the same messages as if you had watched it all arrive.

export function describePlayer(world, p) {
  const P = world.players.cols;
  const out = [[S.ENTER, p, P.place[p], P.x[p], P.y[p], P.level[p], P.rides[p], P.facing[p], world.names[p] || world.keys[p]]];
  if (P.pathLen[p]) out.push(pathMessage(world, p));
  if (P.act[p]) {
    const n = P.actTarget[p];
    const kind = world.content.nodeKinds[world.content.map.nodes.kind[n]];
    out.push([S.ACT, p, P.act[p], n, P.actSince[p], kind.every, P.facing[p]]);
  }
  return out;
}

export function describeChunk(world, key) {
  const out = [];
  const set = world.inChunk.get(key);
  if (set) for (const p of [...set].sort((a, b) => a - b)) out.push(...describePlayer(world, p));
  const c = world.content.rules.chunk;
  const place = Math.floor(key / 65536), cy = (key >> 8) & 255, cx = key & 255;
  const G = world.ground.cols;
  for (const g of rows(world.ground)) {
    if (G.place[g] === place && ((G.x[g] / c) | 0) === cx && ((G.y[g] / c) | 0) === cy) out.push(groundMessage(world, g));
  }
  for (const n of nodesInChunk(world, key)) {
    if (world.nodeReady[n] > world.tick) out.push([S.NODE, n, world.nodeReady[n]]);
  }
  return out;
}

export function nodesInChunk(world, key) {
  const map = world.content.map;
  if (!map.nodesByChunk) {
    map.nodesByChunk = new Map();
    const c = world.content.rules.chunk;
    for (let n = 0; n < map.nodes.x.length; n++) {
      const k = ((map.nodes.y[n] / c) | 0) * 256 + ((map.nodes.x[n] / c) | 0);
      if (!map.nodesByChunk.has(k)) map.nodesByChunk.set(k, []);
      map.nodesByChunk.get(k).push(n);
    }
  }
  return (key >>> 16) === 0 ? map.nodesByChunk.get(key) || [] : [];
}

// Everything owed to a player only: the backpack and experience. Sent on joining.
export function describeSelf(world, p) {
  const P = world.players.cols;
  const out = [];
  const n = world.content.rules.packSlots;
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i]) out.push([S.PACK, i, P.packItem[p * n + i], P.packAmt[p * n + i]]);
  const w = world.content.skills.length;
  for (let s = 0; s < w; s++) if (P.xp[p * w + s]) out.push([S.XP, s, P.xp[p * w + s]]);
  return out;
}

