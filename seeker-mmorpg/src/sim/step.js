// step(world, intents) -> changes. One tick of the rules.
//
// 1. Take each player's intent and check it. A bad intent is dropped and the player told;
//    it never throws.
// 2. Run what is due this tick, and only that.
// 3. Return the changes.
//
// intents: [[player, kind, ...args]]. Per player: the latest "go", one main intent (the last
// wins) and a few free ones (say, move, drop, jump). The order players are handled in rotates with the tick.

import { C, S, GOAL, NOTE, ACT, NPC_BASE, WEAR_PLACES } from './kinds.js';
import { newChanges, emit, tell } from './changes.js';
import { rows } from './table.js';
import { DUE, chunkOfPlayer, indexPlayer, unindexPlayer, addPlayer } from './world.js';
import { inMap } from './map.js';
import { SHIFT, UNIT } from './motion.js';
import { go, stepMover, moving, forgetMotion, moveMessage } from './systems/move.js';
import { useNode, nodeInReach, begin, attempt, stopAct } from './systems/gather.js';
import { moveSlots, dropSlot, take, pickUp, removeGround, groundMessage, equip, unequip, wornMessage, slotCount, addItem } from './systems/pack.js';
import { say, jump } from './systems/talk.js';
import { attack, beginFight, swing, dueHeal, eat, hpMessage } from './systems/fight.js';
import { dueNpc, describeNpc } from './systems/npc.js';
import { questMessage, questMoved } from './systems/quest.js';
import { talk, choose } from './systems/dialogue.js';
import { shipIntent, shipMessage, hangarMessage, settleShip } from './systems/ship.js';
import { cast, dueBeat, rooted, classMessage, metersMessage, makeLevel, nextPiece } from './systems/class.js';
import { beginOpening, openingMoved, trialLeave, grow } from './systems/trial.js';
import { rest, offer } from './systems/camp.js';
import { createSeen, markSeen, packSeen, sightAt } from './seen.js';

const FREE = new Set([C.SAY, C.MOVE, C.DROP, C.EAT, C.JUMP, C.EQUIP, C.UNEQUIP]);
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
      if (!e) byPlayer.set(p, (e = { go: null, main: null, free: [] }));
      if (FREE.has(it[1])) { if (e.free.length < MAX_FREE) e.free.push(it); }
      else if (it[1] === C.GO) e.go = it;
      else e.main = it;
    }
    const order = [...byPlayer.keys()].sort((a, b) => a - b);
    const start = order.length ? T % order.length : 0;
    for (let k = 0; k < order.length; k++) {
      const p = order[(start + k) % order.length];
      const e = byPlayer.get(p);
      for (const it of e.free) handle(world, ch, p, it, T);
      if (e.go) handle(world, ch, p, e.go, T);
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
      else if (kind === DUE.NPC) dueNpc(world, ch, id, T);
      else if (kind === DUE.HEAL) dueHeal(world, ch, id, T);
      else if (kind === DUE.BEAT) dueBeat(world, ch, id, T);
    }
  }

  // then what each player has now seen of the map (only the save and the map screen read it)
  for (const p of rows(world.players)) if (P.here[p] && !P.place[p]) see(world, p);

  world.tick = T + 1;
  return ch;
}

function see(world, p) {
  const P = world.players.cols, map = world.content.map;
  const s = world.seen[p] || (world.seen[p] = createSeen(map.w, map.h));
  const x = P.x[p] / UNIT, y = P.y[p] / UNIT;
  markSeen(s, x, y, sightAt(map, x, y));
}

function duePlayer(world, ch, p, T) {
  const P = world.players.cols;
  if (!world.players.alive[p] || P.nextAt[p] !== T || !P.here[p]) return;
  if (moving(P, p)) {
    if (stepMover(world, ch, p, T)) arrive(world, ch, p, T);
    openingMoved(world, ch, p, T);
    questMoved(world, ch, p, T);
  } else if (P.act[p] === ACT.GATHER) {
    attempt(world, ch, p, T);
  } else if (P.act[p] === ACT.FIGHT) {
    swing(world, ch, p, T);
  }
}

function dueGround(world, ch, g, T) {
  if (!world.ground.alive[g] || world.ground.cols.goneAt[g] !== T) return;
  removeGround(world, ch, g);
}

function arrive(world, ch, p, T) {
  const P = world.players.cols;
  const goal = P.goal[p];
  const t = P.goalT[p];
  P.goal[p] = 0; P.goalT[p] = 0;
  if (goal === GOAL.GATHER) {
    if (nodeInReach(world, p, t)) begin(world, ch, p, t, T);
    else tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]);
  } else if (goal === GOAL.PICKUP) {
    pickUp(world, ch, p, t);
  } else if (goal === GOAL.FIGHT) {
    beginFight(world, ch, p, t, T);
  }
}

function okInt(v) { return Number.isInteger(v) && v >= -0x40000000 && v <= 0x40000000; }

function bad(ch, p) { tell(ch, p, [S.NOTE, NOTE.BAD]); }

function handle(world, ch, p, it, T) {
  const P = world.players.cols;
  const map = world.content.map;
  const kind = it[1];
  // aboard a ship one does nothing on the land but leave it
  if (P.aboard[p] && kind !== C.SHIP && kind !== C.SAY && kind !== C.MOVE && kind !== C.DROP && kind !== C.EAT) return kind === C.GO ? undefined : bad(ch, p);
  switch (kind) {
    case C.GO: {
      const [, , place, x, y, level, hx, hy] = it;
      if (![place, x, y, level, hx, hy].every(okInt) || place !== P.place[p] || level !== P.level[p]
        || Math.abs(hx) > 4096 || Math.abs(hy) > 4096) return bad(ch, p);
      // anchored or set: you stay where you are
      if (rooted(world, p, T)) { if (hx || hy) { tell(ch, p, [S.FIX, P.x[p], P.y[p]]); tell(ch, p, [S.NOTE, NOTE.ROOTED]); } return; }
      go(world, ch, p, x, y, hx, hy, T);
      return;
    }
    case C.USE: {
      const [, , place, x, y, level] = it;
      if (![place, x, y, level].every(okInt) || place !== P.place[p] || level !== P.level[p] || !inMap(map, x, y)) return bad(ch, p);
      const n = map.nodeIdAt(x, y);
      if (n < 0) return bad(ch, p);
      stopAct(world, ch, p);
      useNode(world, ch, p, n, T);
      return;
    }
    case C.TAKE: {
      take(world, ch, p, it[2]);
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
    case C.JUMP: {
      jump(world, ch, p);
      return;
    }
    case C.TALK: {
      talk(world, ch, p, it[2], T);
      return;
    }
    case C.CHOOSE: {
      choose(world, ch, p, it[2], it[3], T);
      return;
    }
    case C.ATTACK: {
      attack(world, ch, p, it[2], T);
      return;
    }
    case C.EAT: {
      const [, , slot] = it;
      if (!okInt(slot) || !eat(world, ch, p, slot)) bad(ch, p);
      return;
    }
    case C.SHIP: {
      const [, , op, a, b, c, d, e] = it;
      if (!okInt(op) || !shipIntent(world, ch, p, op, a | 0, b | 0, c | 0, d | 0, T, e | 0)) bad(ch, p);
      return;
    }
    case C.CAST: {
      const [, , a, who] = it;
      if (!okInt(a) || !okInt(who ?? -1) || !cast(world, ch, p, a, who ?? -1, T)) bad(ch, p);
      return;
    }
    case C.GROW: {
      grow(world, ch, p, T);
      return;
    }
    case C.REST: {
      rest(world, ch, p);
      return;
    }
    case C.OFFER: {
      const [, , slot] = it;
      if (!okInt(slot) || !offer(world, ch, p, slot, T)) bad(ch, p);
      return;
    }
    case C.EQUIP: {
      const [, , slot] = it;
      if (!okInt(slot) || !equip(world, ch, p, slot)) bad(ch, p);
      return;
    }
    case C.UNEQUIP: {
      const [, , place, to] = it;
      if (!okInt(place) || !okInt(to ?? -1) || !unequip(world, ch, p, place, to ?? -1)) bad(ch, p);
      return;
    }
    default:
      bad(ch, p);
  }
}

// ---------------------------------------------------------------- coming and going

// opts: { cls: a class id, story: true for a new Story character (the opening), level: for a
// Test character (bonded at that level, every piece grown) }.
export function enterWorld(world, ch, key, name, opts = {}) {
  const fresh = !world.playerByKey.has(key);
  const p = addPlayer(world, key);
  const P = world.players.cols;
  world.names[p] = name || key;
  const cls = opts.cls ? world.content.classId?.[opts.cls] : undefined;
  if (cls !== undefined && !P.cls[p]) {
    P.cls[p] = cls + 1;
    if (opts.level) {
      makeLevel(world, p, Math.max(1, Math.min(50, opts.level | 0)));
      for (let i = 0, ab = nextPiece(world, p); ab && i < 8 && addItem(world, ch, p, ab.piece, 1); i++) ab = nextPiece(world, p);
    } else if (!fresh || !opts.story) P.bonded[p] = 1; // a character from before classes: bonded, no opening
  }
  if (fresh && opts.story && !opts.level) beginOpening(world, ch, p);
  settleShip(world, p);
  if (!P.here[p]) {
    P.here[p] = 1;
    indexPlayer(world, p, chunkOfPlayer(world, p));
    for (const m of describePlayer(world, p)) emit(ch, chunkOfPlayer(world, p), m);
  }
  P.trial[p] = 0; // a trial left half done begins again from its start
  openingMoved(world, ch, p, world.tick);
  questMoved(world, ch, p, world.tick);
  return p;
}

export function leaveWorld(world, ch, p) {
  const P = world.players.cols;
  if (!P.here[p]) return;
  trialLeave(world, ch, p);
  stopAct(world, ch, p);
  forgetMotion(world, p);
  P.nextAt[p] = 0;
  const key = chunkOfPlayer(world, p);
  unindexPlayer(world, p, key);
  P.here[p] = 0;
  emit(ch, key, [S.LEAVE, p]);
}

// Coming back to a character that was saved in the middle of a run: they stand.
export function standStill(world, ch, p) {
  const P = world.players.cols;
  if (!moving(P, p)) return;
  forgetMotion(world, p);
  if (!P.act[p]) P.nextAt[p] = 0;
  emit(ch, chunkOfPlayer(world, p), moveMessage(world, p, world.tick));
}

// ---------------------------------------------------------------- snapshots
// A snapshot is just events: the same messages as if you had watched it all arrive.

export function describePlayer(world, p) {
  const P = world.players.cols;
  const out = [[S.ENTER, p, P.place[p], P.x[p], P.y[p], P.level[p], P.rides[p], P.fx[p], P.fy[p], world.names[p] || world.keys[p]]];
  for (let w = 0; w < WEAR_PLACES.length; w++) if (P.worn[p * WEAR_PLACES.length + w]) out.push(wornMessage(world, p, w));
  if (moving(P, p)) out.push(moveMessage(world, p, world.tick));
  if (P.act[p] === ACT.GATHER) {
    const n = P.actTarget[p];
    const kind = world.content.nodeKinds[world.content.map.nodes.kind[n]];
    out.push([S.ACT, p, P.act[p], n, P.actSince[p], kind.every]);
  } else if (P.act[p] === ACT.FIGHT) {
    out.push([S.ACT, p, P.act[p], NPC_BASE + P.actTarget[p], P.actSince[p], world.content.rules.beat]);
  }
  if (P.ship[p]) out.push(shipMessage(world, p));
  return out;
}

// A player or one of the world's people and creatures, by the one number that names either.
export function describeWho(world, who) {
  return who >= NPC_BASE ? describeNpc(world, who - NPC_BASE) : describePlayer(world, who);
}

export function describeChunk(world, key) {
  const out = [];
  const set = world.inChunk.get(key);
  if (set) for (const p of [...set].sort((a, b) => a - b)) out.push(...describePlayer(world, p));
  const npcs = world.npcInChunk.get(key);
  if (npcs) for (const n of [...npcs].sort((a, b) => a - b)) out.push(...describeNpc(world, n));
  const c = world.content.rules.chunk;
  const place = Math.floor(key / 65536), cy = (key >> 8) & 255, cx = key & 255;
  const G = world.ground.cols;
  for (const g of rows(world.ground)) {
    if (G.place[g] === place && (((G.x[g] >> SHIFT) / c) | 0) === cx && (((G.y[g] >> SHIFT) / c) | 0) === cy) out.push(groundMessage(world, g));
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

// Everything owed to a player only: the backpack, experience, health and quests. Sent on joining.
export function describeSelf(world, p) {
  const P = world.players.cols;
  const out = [];
  const n = slotCount(world);
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i]) out.push([S.PACK, i, P.packItem[p * n + i], P.packAmt[p * n + i]]);
  const w = world.content.skills.length;
  for (let s = 0; s < w; s++) if (P.xp[p * w + s]) out.push([S.XP, s, P.xp[p * w + s]]);
  for (let w = 0; w < WEAR_PLACES.length; w++) if (P.worn[p * WEAR_PLACES.length + w]) out.push(wornMessage(world, p, w));
  out.push(hpMessage(world, p));
  const q = Math.max(1, world.content.quests.length);
  for (let i = 0; i < world.content.quests.length; i++) if (P.quest[p * q + i]) out.push(questMessage(world, p, i));
  if (world.content.ships) out.push(hangarMessage(world, p));
  if (P.cls[p]) {
    out.push(classMessage(world, p), metersMessage(world, p, world.tick));
    const A = world.content.abilityMax;
    for (let a = 0; a < A; a++) if (P.ready[p * A + a] > world.tick) out.push([S.WAIT, a, P.ready[p * A + a]]);
  }
  if (world.seen[p]) out.push([S.SEEN, packSeen(world.seen[p])]);
  return out;
}

