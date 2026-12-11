// The people and creatures of the world. Each is a row with a "next at" tick, like everything
// else: one standing about costs nothing until that tick comes. Then it thinks once:
//
//   idle    -> stroll to a spot near home, say something, or (if it hunts) look for a player
//   wander  -> walk the stroll a tick at a time, then idle a while
//   fight   -> close in on its foe and strike once a beat, until the foe is gone or it has
//              strayed too far from home
//   return  -> walk home, and be whole again on arriving
//   dead    -> come back at home when the respawn tick comes
//
// A walk is a course like a player's (from here to that point, from this tick), so watchers
// are told once per course and work out the rest with the same movement code.

import { S, NPC, NPC_BASE } from '../kinds.js';
import { emit } from '../changes.js';
import { schedule, DUE, chunkOfNpc, indexNpc, unindexNpc, npcHome } from '../world.js';
import { advance, dist, norm, hits, UNIT, RESTING } from '../motion.js';
import { walkable } from '../map.js';
import { rand, roll, between } from '../rng.js';
import { fightLevel, hurtPlayer, maxHp } from './fight.js';
import { putOnGround, armourOf } from './pack.js';
import { questKill } from './quest.js';
import { blowChance, softenBlow, addClassXp, poison } from './class.js';

const WHAT_WANDER = 30, WHAT_PAUSE = 31, WHAT_BARK = 32, WHAT_HIT = 33, WHAT_DMG = 34, WHAT_DROP = 35, WHAT_GO = 36;

const m = { x: 0, y: 0, fx: 0, fy: 0, hx: 0, hy: 0, wOn: 0, wx: 0, wy: 0 };

export const kindOf = (world, n) => world.content.npcKinds[world.content.spawns[n].kind];
export const npcAlive = (world, n) => n >= 0 && n < world.npcs.count && world.npcs.alive[n] && world.npcs.cols.state[n] !== NPC.DEAD;
export const npcHpLeft = (world, n) => Math.max(0, kindOf(world, n).hp - world.npcs.cols.hurt[n]);

export function npcMessage(world, n) {
  const N = world.npcs.cols;
  return [S.NPC, NPC_BASE + n, world.content.spawns[n].kind, N.x[n], N.y[n], N.fx[n], N.fy[n], npcHpLeft(world, n), N.state[n]];
}

// The same shape as a player's: [MOVE, who, tick, place, level, x, y, heading x, heading y,
// has a point, point x, point y]. An NPC never holds a heading, only a point.
export function npcMoveMessage(world, n, tick) {
  const N = world.npcs.cols;
  return [S.MOVE, NPC_BASE + n, tick, 0, 0, N.x[n], N.y[n], 0, 0, N.wOn[n], N.wx[n], N.wy[n]];
}

export function describeNpc(world, n) {
  if (!npcAlive(world, n)) return [];
  const out = [npcMessage(world, n)];
  if (world.npcs.cols.wOn[n]) out.push(npcMoveMessage(world, n, world.tick));
  return out;
}

function wake(world, n, at) {
  world.npcs.cols.nextAt[n] = at;
  schedule(world, at, DUE.NPC, n);
}

function face(N, n, x, y) {
  const f = norm(x - N.x[n], y - N.y[n]);
  if (f[0] || f[1]) { N.fx[n] = f[0]; N.fy[n] = f[1]; }
}

function setCourse(world, ch, n, x, y, tick) {
  const N = world.npcs.cols;
  N.wOn[n] = 1; N.wx[n] = x; N.wy[n] = y;
  face(N, n, x, y);
  emit(ch, chunkOfNpc(world, n), npcMoveMessage(world, n, tick));
}

function stand(world, ch, n, tick) {
  const N = world.npcs.cols;
  if (!N.wOn[n]) return;
  N.wOn[n] = 0; N.wx[n] = 0; N.wy[n] = 0;
  emit(ch, chunkOfNpc(world, n), npcMoveMessage(world, n, tick));
}

// One tick of walking. True when it has come to rest.
function walk(world, ch, n) {
  const N = world.npcs.cols;
  const k = kindOf(world, n);
  const rules = world.content.rules;
  m.x = N.x[n]; m.y = N.y[n]; m.fx = N.fx[n]; m.fy = N.fy[n];
  m.hx = 0; m.hy = 0; m.wOn = N.wOn[n]; m.wx = N.wx[n]; m.wy = N.wy[n];
  const before = chunkOfNpc(world, n);
  const out = advance(world.content.map, k.speed || rules.speed, rules.radius, m);
  N.x[n] = m.x; N.y[n] = m.y; N.wOn[n] = m.wOn; N.wx[n] = m.wx; N.wy[n] = m.wy;
  const after = chunkOfNpc(world, n);
  if (before !== after) {
    unindexNpc(world, n, before);
    indexNpc(world, n, after);
    ch.moved.push(NPC_BASE + n, before, after);
    ch.any = true;
  }
  return (out & RESTING) !== 0;
}

// Put it somewhere at once (back home after getting stuck, or hauled).
export function placeNpc(world, ch, n, x, y) {
  const N = world.npcs.cols;
  const before = chunkOfNpc(world, n);
  N.x[n] = x; N.y[n] = y; N.wOn[n] = 0; N.wx[n] = 0; N.wy[n] = 0;
  const after = chunkOfNpc(world, n);
  if (before !== after) {
    unindexNpc(world, n, before);
    indexNpc(world, n, after);
    ch.moved.push(NPC_BASE + n, before, after);
    ch.any = true;
  }
  emit(ch, after, npcMessage(world, n));
}

// A spot to stroll to: a free tile near home, in the same open area.
function strollSpot(world, n, tick) {
  const k = kindOf(world, n);
  const map = world.content.map;
  const sp = world.content.spawns[n];
  const home = map.label[sp.y * map.w + sp.x];
  const who = NPC_BASE + n;
  for (let i = 0; i < 4; i++) {
    const r = rand(world.seed, tick, who, WHAT_WANDER * 16 + i);
    const tx = sp.x + ((r & 0xff) % (2 * k.wander + 1)) - k.wander;
    const ty = sp.y + (((r >>> 8) & 0xff) % (2 * k.wander + 1)) - k.wander;
    if (!walkable(map, tx, ty) || map.label[ty * map.w + tx] !== home) continue;
    const x = tx * UNIT + 64 + ((r >>> 16) & 127), y = ty * UNIT + 64 + ((r >>> 24) & 127);
    if (hits(map, x, y, world.content.rules.radius)) continue;
    return [x, y];
  }
  return null;
}

function validFoe(world, p) {
  return p >= 0 && p < world.players.count && world.players.alive[p] && world.players.cols.here[p] === 1 && !world.players.cols.aboard[p];
}

// The nearest player within its hunting range, or -1.
function lookForPrey(world, n) {
  const N = world.npcs.cols, P = world.players.cols;
  const range = kindOf(world, n).aggro * UNIT;
  const key = chunkOfNpc(world, n);
  const cy = (key >> 8) & 255, cx = key & 255;
  let best = -1, bd = range + 1;
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (x < 0 || y < 0) continue;
    const set = world.inChunk.get(y * 256 + x);
    if (!set) continue;
    for (const p of set) {
      const d = dist(N.x[n], N.y[n], P.x[p], P.y[p]);
      if (d < bd || (d === bd && p < best)) { bd = d; best = p; }
    }
  }
  return best;
}

export function startFight(world, ch, n, p, tick) {
  const N = world.npcs.cols;
  N.state[n] = NPC.FIGHT;
  N.target[n] = p + 1;
  if (N.swingAt[n] < tick + 2) N.swingAt[n] = tick + 2;
  emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
  wake(world, n, tick + 1);
}

// Struck by a player: it turns on them, unless it is already fighting someone still there.
export function provoke(world, ch, n, p, tick) {
  const N = world.npcs.cols;
  if (!npcAlive(world, n) || !kindOf(world, n).hit) return;
  if (N.state[n] === NPC.FIGHT && validFoe(world, N.target[n] - 1)) return;
  startFight(world, ch, n, p, tick);
}

// A player spoke to it: it stops, turns to them and waits a while.
export function listen(world, ch, n, p, tick) {
  const N = world.npcs.cols, P = world.players.cols;
  if (N.state[n] !== NPC.IDLE && N.state[n] !== NPC.WANDER) return;
  stand(world, ch, n, tick);
  N.state[n] = NPC.IDLE;
  face(N, n, P.x[p], P.y[p]);
  emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
  wake(world, n, tick + 40);
}

function goHome(world, ch, n, tick) {
  const N = world.npcs.cols;
  N.state[n] = NPC.RETURN;
  N.target[n] = 0;
  const [hx, hy] = npcHome(world, n);
  setCourse(world, ch, n, hx, hy, tick);
  walk(world, ch, n); // a course from this tick includes this tick's step
  wake(world, n, tick + 1);
}

function strike(world, ch, n, p, tick) {
  const k = kindOf(world, n);
  const who = NPC_BASE + n;
  // armour turns blows aside: each point of it is a little less chance to be hit
  const chance = blowChance(world, n, p, Math.max(4000, Math.min(60000, k.accuracy - fightLevel(world, p) * 600 - armourOf(world, p) * 1500)), tick);
  let dmg = 0;
  if (roll(world.seed, tick, who, WHAT_HIT, chance)) dmg = softenBlow(world, ch, p, n, between(world.seed, tick, who, WHAT_DMG, 1, k.hit), tick);
  emit(ch, chunkOfNpc(world, n), [S.HIT, who, p, dmg, Math.max(0, maxHp(world, p) - world.players.cols.hurt[p] - dmg)]);
  if (dmg && k.poison) poison(world, p, k.poison, tick);
  if (dmg) hurtPlayer(world, ch, p, dmg, tick);
}

function fightTick(world, ch, n, tick) {
  const N = world.npcs.cols, P = world.players.cols;
  const k = kindOf(world, n);
  const p = N.target[n] - 1;
  const [hx, hy] = npcHome(world, n);
  const reach = world.content.rules.reach;
  // the foe is gone, has left its ground, or it has strayed too far chasing them
  if (!validFoe(world, p) || dist(N.x[n], N.y[n], hx, hy) > k.leash * UNIT || dist(P.x[p], P.y[p], hx, hy) > k.leash * UNIT + reach) {
    goHome(world, ch, n, tick);
    return;
  }
  const d = dist(N.x[n], N.y[n], P.x[p], P.y[p]);
  if (d <= reach) {
    stand(world, ch, n, tick);
    face(N, n, P.x[p], P.y[p]);
    if (tick >= N.swingAt[n]) { strike(world, ch, n, p, tick); N.swingAt[n] = tick + world.content.rules.beat * k.every; }
    if (N.state[n] === NPC.FIGHT) wake(world, n, tick + 1);
    return;
  }
  // close in: aim at a spot just short of them, again each beat while they move
  if (!N.wOn[n] || (tick + n) % world.content.rules.beat === 0) {
    const f = norm(N.x[n] - P.x[p], N.y[n] - P.y[p]);
    const back = (reach * 3) >> 2;
    setCourse(world, ch, n, P.x[p] + ((f[0] * back) >> 10), P.y[p] + ((f[1] * back) >> 10), tick);
  }
  walk(world, ch, n);
  wake(world, n, tick + 1);
}

function think(world, ch, n, tick) {
  const N = world.npcs.cols;
  const k = kindOf(world, n);
  const who = NPC_BASE + n;
  if (k.aggro && k.hit) {
    const p = lookForPrey(world, n);
    if (p >= 0) { startFight(world, ch, n, p, tick); return; }
  }
  if (k.barks && roll(world.seed, tick, who, WHAT_BARK, 9000)) {
    emit(ch, chunkOfNpc(world, n), [S.BARK, who, rand(world.seed, tick, who, WHAT_BARK + 1) % k.barks]);
  }
  if (k.wander && roll(world.seed, tick, who, WHAT_GO, k.aggro ? 14000 : 40000)) {
    const spot = strollSpot(world, n, tick);
    if (spot) {
      N.state[n] = NPC.WANDER;
      setCourse(world, ch, n, spot[0], spot[1], tick);
      walk(world, ch, n);
      wake(world, n, tick + 1);
      return;
    }
  }
  wake(world, n, tick + (k.aggro ? 6 : between(world.seed, tick, who, WHAT_PAUSE, 20, 70)));
}

export function dueNpc(world, ch, n, tick) {
  const N = world.npcs.cols;
  if (!world.npcs.alive[n] || N.nextAt[n] !== tick) return;
  N.nextAt[n] = 0;
  switch (N.state[n]) {
    case NPC.DEAD: return world.content.spawns[n].trial ? undefined : respawn(world, ch, n, tick);
    case NPC.FIGHT: return fightTick(world, ch, n, tick);
    case NPC.RETURN: {
      if (!walk(world, ch, n)) { wake(world, n, tick + 1); return; }
      const [hx, hy] = npcHome(world, n);
      if (dist(N.x[n], N.y[n], hx, hy) > UNIT) placeNpc(world, ch, n, hx, hy); // stuck on the way: home at once
      N.state[n] = NPC.IDLE; N.hurt[n] = 0;
      emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
      wake(world, n, tick + 20);
      return;
    }
    case NPC.WANDER: {
      if (!walk(world, ch, n)) { wake(world, n, tick + 1); return; }
      N.state[n] = NPC.IDLE;
      wake(world, n, tick + between(world.seed, tick, NPC_BASE + n, WHAT_PAUSE, 12, 60));
      return;
    }
    default: think(world, ch, n, tick);
  }
}

// Felled by player p: it drops what it drops where it fell, and comes back at home later.
export function killNpc(world, ch, n, p, tick) {
  const N = world.npcs.cols;
  const k = kindOf(world, n);
  const who = NPC_BASE + n;
  const key = chunkOfNpc(world, n);
  emit(ch, key, [S.DOWN, who]);
  k.drops.forEach((d, i) => {
    if (roll(world.seed, tick, who, WHAT_DROP * 16 + i, d.chance)) putOnGround(world, ch, 0, N.x[n], N.y[n], 0, d.item, d.amt, tick);
  });
  unindexNpc(world, n, key);
  N.state[n] = NPC.DEAD; N.target[n] = 0; N.hurt[n] = 0; N.wOn[n] = 0; N.wx[n] = 0; N.wy[n] = 0;
  if (!world.content.spawns[n].trial) wake(world, n, tick + Math.max(1, k.respawn));
  questKill(world, ch, p, world.content.spawns[n].kind);
  addClassXp(world, ch, p, k.xp);
}

function respawn(world, ch, n, tick) {
  const N = world.npcs.cols;
  const [hx, hy] = npcHome(world, n);
  N.x[n] = hx; N.y[n] = hy; N.state[n] = NPC.IDLE; N.hurt[n] = 0; N.swingAt[n] = 0;
  const key = chunkOfNpc(world, n);
  indexNpc(world, n, key);
  emit(ch, key, npcMessage(world, n));
  wake(world, n, tick + 10);
}


