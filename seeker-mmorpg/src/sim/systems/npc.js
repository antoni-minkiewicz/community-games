// The people and creatures of the world. Each is a row with a "next at" tick, like everything
// else: one standing about costs nothing until that tick comes. Then it thinks once:
//
//   idle    -> stroll to a spot near home, say something, or (if it hunts) look for a player.
//              A shy creature moves off from a player who comes close, and strolls back later
//              A person who talks turns to watch a player close by and greets them, and
//              stops for a few words with someone they know when they stand near
//   wander  -> walk the stroll a tick at a time, then idle a while
//   fight   -> close in on its foe and strike once a beat, until the foe is gone or it has
//              strayed too far from home. One with a heavy blow winds it up every so many
//              blows: it stands still for some beats, then strikes hard at what is in front
//   return  -> walk home, and be whole again on arriving
//   dead    -> come back at home when the respawn tick comes
//
// A walk is a course like a player's (from here to that point, from this tick), so watchers
// are told once per course and work out the rest with the same movement code.

import { S, NPC, NPC_BASE, BARK } from '../kinds.js';
import { emit } from '../changes.js';
import { schedule, DUE, chunkOfNpc, chunkKeyAt, indexNpc, unindexNpc, npcHome } from '../world.js';
import { advance, dist, norm, hits, UNIT, RESTING } from '../motion.js';
import { walkable } from '../map.js';
import { rand, roll, between } from '../rng.js';
import { fightLevel, hurtPlayer, maxHp } from './fight.js';
import { putOnGround, armourOf } from './pack.js';
import { questKill, questWants } from './quest.js';
import { blowChance, softenBlow, addClassXp, poison } from './class.js';

const WHAT_WANDER = 30, WHAT_PAUSE = 31, WHAT_BARK = 32, WHAT_HIT = 33, WHAT_DMG = 34, WHAT_DROP = 35, WHAT_GO = 36;
const WHAT_GREET = 37, WHAT_CHAT = 38, WHAT_FLEE = 39;
const NOTICE = 3 * UNIT; // a person turns to a player this close
const GREET_EVERY = 240; // ticks between greetings from one person
const CHAT_NEAR = 7 * UNIT; // two people this close may stop to talk
const CHAT_GAP = 12; // ticks between the lines of an exchange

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
  const home = map.areaAt(sp.x, sp.y);
  const who = NPC_BASE + n;
  for (let i = 0; i < 4; i++) {
    const r = rand(world.seed, tick, who, WHAT_WANDER * 16 + i);
    const tx = sp.x + ((r & 0xff) % (2 * k.wander + 1)) - k.wander;
    const ty = sp.y + (((r >>> 8) & 0xff) % (2 * k.wander + 1)) - k.wander;
    if (map.areaAt(tx, ty) !== home || !home) continue;
    const x = tx * UNIT + 64 + ((r >>> 16) & 127), y = ty * UNIT + 64 + ((r >>> 24) & 127);
    if (hits(map, x, y, world.content.rules.radius)) continue;
    return [x, y];
  }
  return null;
}

// A spot away from player p: straight away from them, or off to one side, a few tiles past
// how near it lets anyone come, and never far from home.
function fleeSpot(world, n, p, tick) {
  const N = world.npcs.cols, P = world.players.cols;
  const k = kindOf(world, n);
  const map = world.content.map;
  const [hx, hy] = npcHome(world, n);
  let [ax, ay] = norm(N.x[n] - P.x[p], N.y[n] - P.y[p]);
  if (!ax && !ay) ax = 1024;
  const far = (k.shy + 3) * UNIT, most = Math.max(k.wander * 2, k.shy + 4) * UNIT;
  const side = rand(world.seed, tick, NPC_BASE + n, WHAT_FLEE) & 1 ? 1 : -1;
  // straight away, then half turned to one side and the other, then square to it
  for (const [c, s] of [[1024, 0], [724, 724 * side], [724, -724 * side], [0, 1024 * side], [0, -1024 * side]]) {
    const dx = (ax * c - ay * s) >> 10, dy = (ax * s + ay * c) >> 10;
    const x = N.x[n] + ((dx * far) >> 10), y = N.y[n] + ((dy * far) >> 10);
    if (dist(x, y, hx, hy) > most || hits(map, x, y, world.content.rules.radius)) continue;
    return [x, y];
  }
  return null;
}

function validFoe(world, p) {
  return p >= 0 && p < world.players.count && world.players.alive[p] && world.players.cols.here[p] === 1 && !world.players.cols.aboard[p];
}

// The nearest player within range (in units), or -1.
function nearestPlayer(world, n, range) {
  const N = world.npcs.cols, P = world.players.cols;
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
  const was = N.state[n];
  N.state[n] = NPC.FIGHT;
  N.target[n] = p + 1;
  if (N.swingAt[n] < tick + 2) N.swingAt[n] = tick + 2;
  emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
  wake(world, n, tick + 1);
  if (was !== NPC.FIGHT) rouse(world, ch, n, p, tick);
}

const ROUSE = 8 * UNIT; // those that wake with it, this close, wake when it does

// It woke to fight: those of its home that wake with its kind come for the same player.
function rouse(world, ch, n, p, tick) {
  const N = world.npcs.cols;
  const kind = world.content.spawns[n].kind;
  for (let i = 0; i < world.content.spawns.length; i++) {
    if (i === n || !npcAlive(world, i) || kindOf(world, i).wakesWith !== kind) continue;
    if (N.state[i] !== NPC.IDLE && N.state[i] !== NPC.WANDER) continue;
    if (dist(N.x[n], N.y[n], N.x[i], N.y[i]) > ROUSE) continue;
    stand(world, ch, i, tick);
    startFight(world, ch, i, p, tick);
  }
}

// A blow from player p, softened by a hard front: a creature with one takes only part of
// what lands from in front of it (its shell turns it); from the side or behind, all of it.
export function throughFront(world, n, p, dmg) {
  const k = kindOf(world, n);
  if (!k.front || dmg <= 0) return dmg;
  const N = world.npcs.cols, P = world.players.cols;
  const d = dist(N.x[n], N.y[n], P.x[p], P.y[p]);
  if (d && ((P.x[p] - N.x[n]) * N.fx[n] + (P.y[p] - N.y[n]) * N.fy[n]) / d < FRONT) return dmg;
  return Math.max(1, Math.round((dmg * k.front) / 100));
}

const WHAT_DIVE = 39;

// Struck and still standing. One that dives goes under at half its health, once a life, and
// comes up somewhere else near home, out of reach for two beats.
export function struck(world, ch, n, p, tick) {
  const N = world.npcs.cols, P = world.players.cols, k = kindOf(world, n);
  if (!k.dive || N.dived[n] || N.hurt[n] * 2 < k.hp) return;
  const map = world.content.map, sp = world.content.spawns[n];
  const area = map.areaAt(sp.x, sp.y);
  let to = null;
  for (let i = 0; i < 16 && !to; i++) {
    const r = rand(world.seed, tick, NPC_BASE + n, WHAT_DIVE * 16 + i);
    const tx = sp.x + ((r & 0xff) % 9) - 4, ty = sp.y + (((r >>> 8) & 0xff) % 9) - 4;
    if (!walkable(map, tx, ty) || map.areaAt(tx, ty) !== area) continue;
    const x = tx * UNIT + UNIT / 2, y = ty * UNIT + UNIT / 2;
    if (hits(map, x, y, world.content.rules.radius)) continue;
    if (i < 12 && dist(x, y, P.x[p], P.y[p]) < 3 * UNIT) continue; // somewhere else, not underfoot
    to = [x, y];
  }
  if (!to) return;
  N.dived[n] = 1; N.heavyAt[n] = 0; N.blows[n] = 0;
  placeNpc(world, ch, n, to[0], to[1]);
  face(N, n, P.x[p], P.y[p]);
  emit(ch, chunkOfNpc(world, n), [S.DIVE, NPC_BASE + n, to[0], to[1]]);
  emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
  const back = tick + 2 * world.content.rules.beat;
  N.swingAt[n] = back;
  wake(world, n, back);
}

// Struck by a player: it turns on them, unless it is already fighting someone still there.
export function provoke(world, ch, n, p, tick) {
  const N = world.npcs.cols;
  if (!npcAlive(world, n) || !kindOf(world, n).hit) return;
  if (N.state[n] === NPC.FIGHT && validFoe(world, N.target[n] - 1)) return;
  startFight(world, ch, n, p, tick);
}

// A player spoke to it: it stops whatever it was saying to anyone else, turns to them and
// waits a while.
export function listen(world, ch, n, p, tick) {
  const N = world.npcs.cols, P = world.players.cols;
  if (N.state[n] !== NPC.IDLE && N.state[n] !== NPC.WANDER) return;
  if (N.chat[n]) endChat(world, n);
  else if (N.chatWith[n]) endChat(world, N.chatWith[n] - 1);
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

// ---------------------------------------------------------------- the heavy blow

const FRONT = 870; // of 1024: in front is within about 30 degrees of where it faces

// Other players this close to it, to make the heavy blow grow with a crowd.
function othersNear(world, n, p, range) {
  const N = world.npcs.cols, P = world.players.cols;
  const key = chunkOfNpc(world, n);
  const cy = (key >> 8) & 255, cx = key & 255;
  let count = 0;
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (x < 0 || y < 0) continue;
    for (const q of world.inChunk.get(y * 256 + x) || []) if (q !== p && validFoe(world, q) && dist(N.x[n], N.y[n], P.x[q], P.y[q]) <= range) count++;
  }
  return count;
}

// Nothing solid between two points (a crate, a wall): a step of a quarter tile at a time.
function clearBetween(map, ax, ay, bx, by) {
  const steps = Math.ceil(dist(ax, ay, bx, by) / (UNIT / 4));
  for (let i = 1; i < steps; i++) {
    const tx = (ax + (((bx - ax) * i) / steps | 0)) >> 8, ty = (ay + (((by - ay) * i) / steps | 0)) >> 8;
    if (!walkable(map, tx, ty)) return false;
  }
  return true;
}

// It raises the blow: it stops where it is, facing its foe, and everyone near is told when it lands.
function windUp(world, ch, n, p, tick) {
  const N = world.npcs.cols, k = kindOf(world, n);
  N.heavyAt[n] = tick + k.heavy.windup * world.content.rules.beat;
  emit(ch, chunkOfNpc(world, n), [S.WINDUP, NPC_BASE + n, p, N.heavyAt[n]]);
  wake(world, n, N.heavyAt[n]);
}

// It comes down: on whoever is still in reach, in front, with nothing in the way. Brace and
// the rest soften it as they do any blow.
function heavyBlow(world, ch, n, p, tick) {
  const N = world.npcs.cols, P = world.players.cols, k = kindOf(world, n);
  N.heavyAt[n] = 0;
  const d = dist(N.x[n], N.y[n], P.x[p], P.y[p]);
  const ahead = d === 0 || ((P.x[p] - N.x[n]) * N.fx[n] + (P.y[p] - N.y[n]) * N.fy[n]) / d >= FRONT;
  let dmg = 0;
  if (d <= world.content.rules.reach && ahead && clearBetween(world.content.map, N.x[n], N.y[n], P.x[p], P.y[p])) {
    const crowd = k.group ? othersNear(world, n, p, 8 * UNIT) : 0;
    dmg = Math.max(1, Math.round((k.hit * k.heavy.times * (100 + k.group * crowd)) / 10000));
    dmg = softenBlow(world, ch, p, n, dmg, tick);
  }
  emit(ch, chunkOfNpc(world, n), [S.HIT, NPC_BASE + n, p, dmg, Math.max(0, maxHp(world, p) - P.hurt[p] - dmg)]);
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
    N.heavyAt[n] = 0;
    goHome(world, ch, n, tick);
    return;
  }
  // winding up a heavy blow: it holds still until it lands
  if (N.heavyAt[n]) {
    if (tick < N.heavyAt[n]) { wake(world, n, N.heavyAt[n]); return; }
    heavyBlow(world, ch, n, p, tick);
    N.swingAt[n] = tick + world.content.rules.beat * k.every;
    if (N.state[n] === NPC.FIGHT) wake(world, n, tick + 1);
    return;
  }
  const d = dist(N.x[n], N.y[n], P.x[p], P.y[p]);
  if (d <= reach) {
    stand(world, ch, n, tick);
    face(N, n, P.x[p], P.y[p]);
    if (tick >= N.swingAt[n]) {
      if (k.heavy && ++N.blows[n] >= k.heavy.every) { N.blows[n] = 0; windUp(world, ch, n, p, tick); return; }
      strike(world, ch, n, p, tick);
      N.swingAt[n] = tick + world.content.rules.beat * k.every;
    }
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

// ---------------------------------------------------------------- people among people

// Turn to face a spot, and let watchers know if that is a real turn.
function turnTo(world, ch, n, x, y) {
  const N = world.npcs.cols;
  const fx = N.fx[n], fy = N.fy[n];
  face(N, n, x, y);
  if (Math.abs(N.fx[n] - fx) + Math.abs(N.fy[n] - fy) > 200) emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
}

export function endChat(world, n) {
  const N = world.npcs.cols;
  const m = N.chatWith[n] - 1;
  if (m >= 0 && N.chatWith[m] === n + 1) N.chatWith[m] = 0;
  N.chat[n] = 0; N.chatLine[n] = 0; N.chatWith[n] = 0;
}

// Someone they share an exchange with, standing near and free: they stop and talk.
function startChat(world, ch, n, tick) {
  const N = world.npcs.cols;
  const kind = world.content.spawns[n].kind;
  const who = NPC_BASE + n;
  const mine = [];
  world.content.exchanges.forEach((e, i) => { if (e.a === kind) mine.push(i); });
  if (!mine.length || !roll(world.seed, tick, who, WHAT_CHAT, 2500)) return false;
  const e = mine[rand(world.seed, tick, who, WHAT_CHAT + 1) % mine.length];
  const ex = world.content.exchanges[e];
  let m = -1;
  for (let i = 0; i < world.content.spawns.length && m < 0; i++) {
    if (world.content.spawns[i].kind !== ex.b || !npcAlive(world, i)) continue;
    if (N.state[i] !== NPC.IDLE && N.state[i] !== NPC.WANDER) continue;
    if (N.chat[i] || N.chatWith[i] || dist(N.x[n], N.y[n], N.x[i], N.y[i]) > CHAT_NEAR) continue;
    m = i;
  }
  if (m < 0) return false;
  stand(world, ch, m, tick);
  N.state[m] = NPC.IDLE;
  turnTo(world, ch, n, N.x[m], N.y[m]);
  turnTo(world, ch, m, N.x[n], N.y[n]);
  N.chat[n] = e + 1; N.chatLine[n] = 0; N.chatWith[n] = m + 1; N.chatWith[m] = n + 1;
  emit(ch, chunkOfNpc(world, n), [S.BARK, who, 0, BARK.EXCHANGE, e]);
  wake(world, n, tick + CHAT_GAP);
  wake(world, m, tick + CHAT_GAP * ex.lines.length + 8);
  return true;
}

// The next line of the exchange it leads, by whichever of the two says it.
function chatOn(world, ch, n, tick) {
  const N = world.npcs.cols;
  const e = N.chat[n] - 1, m = N.chatWith[n] - 1;
  const ex = world.content.exchanges[e];
  const line = ++N.chatLine[n];
  if (!ex || line >= ex.lines.length || !npcAlive(world, m) || N.chatWith[m] !== n + 1
    || dist(N.x[n], N.y[n], N.x[m], N.y[m]) > CHAT_NEAR) {
    endChat(world, n);
    wake(world, n, tick + 20);
    return;
  }
  const speaker = ex.lines[line] === 0 ? n : m;
  emit(ch, chunkOfNpc(world, speaker), [S.BARK, NPC_BASE + speaker, line, BARK.EXCHANGE, e]);
  wake(world, n, tick + CHAT_GAP);
}

// A person with nothing to do: busy talking, watching a player near, or about to stop for a
// word with someone. True if it did one of those (and will think again soon).
function sociable(world, ch, n, tick) {
  const N = world.npcs.cols, P = world.players.cols;
  const k = kindOf(world, n);
  const who = NPC_BASE + n;
  if (N.chat[n]) { chatOn(world, ch, n, tick); return true; }
  if (N.chatWith[n]) { wake(world, n, tick + 8); return true; } // listening to the one who leads
  const p = nearestPlayer(world, n, NOTICE);
  if (p >= 0) {
    turnTo(world, ch, n, P.x[p], P.y[p]);
    if (k.greets && tick >= N.greetAt[n]) {
      emit(ch, chunkOfNpc(world, n), [S.BARK, who, rand(world.seed, tick, who, WHAT_GREET) % k.greets, BARK.GREET, -1]);
      N.greetAt[n] = tick + GREET_EVERY;
    }
    wake(world, n, tick + 8);
    return true;
  }
  return startChat(world, ch, n, tick);
}

// Is any player within AWAKE chunks of it? A creature with nobody near stands still: on the
// land it would otherwise walk ground nobody has made yet (land/landmap.js makes chunks as
// asked). The people, who are few and live by the camp, go about their day regardless.
const AWAKE = 4;
function anyoneNear(world, n) {
  const key = chunkOfNpc(world, n);
  const cy = (key >> 8) & 255, cx = key & 255;
  for (let y = cy - AWAKE; y <= cy + AWAKE; y++) for (let x = cx - AWAKE; x <= cx + AWAKE; x++) {
    if (x < 0 || y < 0 || x > 255 || y > 255) continue;
    if (world.inChunk.get(y * 256 + x)?.size) return true;
  }
  return false;
}

function think(world, ch, n, tick) {
  const N = world.npcs.cols;
  const k = kindOf(world, n);
  const who = NPC_BASE + n;
  if (k.aggro && k.hit) {
    const p = nearestPlayer(world, n, k.aggro * UNIT);
    if (p >= 0) { startFight(world, ch, n, p, tick); return; }
  }
  const watchful = k.shy && anyoneNear(world, n);
  if (watchful) {
    const p = nearestPlayer(world, n, k.shy * UNIT);
    const spot = p >= 0 ? fleeSpot(world, n, p, tick) : null;
    if (spot) {
      N.state[n] = NPC.WANDER;
      setCourse(world, ch, n, spot[0], spot[1], tick);
      walk(world, ch, n);
      wake(world, n, tick + 1);
      return;
    }
  }
  if (k.talk && sociable(world, ch, n, tick)) return;
  if (k.barks && roll(world.seed, tick, who, WHAT_BARK, k.talk ? 5000 : 9000)) {
    emit(ch, chunkOfNpc(world, n), [S.BARK, who, rand(world.seed, tick, who, WHAT_BARK + 1) % k.barks, BARK.SELF, -1]);
  }
  if (k.wander && roll(world.seed, tick, who, WHAT_GO, k.aggro ? 14000 : k.talk ? 24000 : 40000) && (k.talk || anyoneNear(world, n))) {
    const spot = strollSpot(world, n, tick);
    if (spot) {
      N.state[n] = NPC.WANDER;
      setCourse(world, ch, n, spot[0], spot[1], tick);
      walk(world, ch, n);
      wake(world, n, tick + 1);
      return;
    }
  }
  wake(world, n, tick + (k.aggro || watchful ? 6 : k.talk ? between(world.seed, tick, who, WHAT_PAUSE, 10, 36) : between(world.seed, tick, who, WHAT_PAUSE, 20, 70)));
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
      N.state[n] = NPC.IDLE; N.hurt[n] = 0; N.dived[n] = 0;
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
    // what a quest of the one who felled it asks for drops more often (a rime shard, for Maro)
    const chance = p >= 0 && questWants(world, p, d.item) ? Math.max(d.chance, WANTED_DROP) : d.chance;
    if (roll(world.seed, tick, who, WHAT_DROP * 16 + i, chance)) putOnGround(world, ch, 0, N.x[n], N.y[n], 0, d.item, d.amt, tick);
  });
  unindexNpc(world, n, key);
  N.state[n] = NPC.DEAD; N.target[n] = 0; N.hurt[n] = 0; N.wOn[n] = 0; N.wx[n] = 0; N.wy[n] = 0;
  N.blows[n] = 0; N.heavyAt[n] = 0; N.dived[n] = 0; N.diedAt[n] = tick;
  if (!world.content.spawns[n].trial) wake(world, n, tick + Math.max(1, k.respawn));
  questKill(world, ch, p, world.content.spawns[n].kind);
  addClassXp(world, ch, p, k.xp);
}

// ---------------------------------------------------------------- coming back
//
// A creature comes back at home once its respawn has passed, but not in front of anyone: while
// a player stands near its home it waits, up to twice its respawn, so a place you have cleared
// stays clear while you are in it. One that wakes with another (the store's slate crabs with
// the Lodger) stays gone while that one is down, and comes back with it.

const WANTED_DROP = 22000; // of 65536: the least chance of a drop a quest of yours asks for
const SIGHT = 10 * UNIT; // a player this close to its home keeps it from coming back
const RETRY = 20; // ticks before it tries again

function playerNear(world, x, y, range) {
  const P = world.players.cols;
  const key = chunkKeyAt(world.content, 0, x, y);
  const cy = (key >> 8) & 255, cx = key & 255;
  for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
    if (xx < 0 || yy < 0) continue;
    for (const p of world.inChunk.get(yy * 256 + xx) || []) if (validFoe(world, p) && dist(x, y, P.x[p], P.y[p]) <= range) return true;
  }
  return false;
}

// The one it wakes with, near its home and down, or -1.
function leaderDown(world, n) {
  const lead = kindOf(world, n).wakesWith;
  if (!lead) return -1;
  const [hx, hy] = npcHome(world, n);
  for (let i = 0; i < world.content.spawns.length; i++) {
    if (world.content.spawns[i].kind !== lead || npcAlive(world, i) || world.content.spawns[i].trial) continue;
    const [lx, ly] = npcHome(world, i);
    if (dist(hx, hy, lx, ly) <= ROUSE) return i;
  }
  return -1;
}

function rise(world, ch, n, tick) {
  const N = world.npcs.cols;
  const [hx, hy] = npcHome(world, n);
  N.x[n] = hx; N.y[n] = hy; N.state[n] = NPC.IDLE; N.hurt[n] = 0; N.swingAt[n] = 0;
  const key = chunkOfNpc(world, n);
  indexNpc(world, n, key);
  emit(ch, key, npcMessage(world, n));
  wake(world, n, tick + 10);
}

function respawn(world, ch, n, tick) {
  const N = world.npcs.cols, k = kindOf(world, n);
  if (leaderDown(world, n) >= 0) return; // asleep: its leader brings it back
  const [hx, hy] = npcHome(world, n);
  if (tick - N.diedAt[n] < 2 * k.respawn && playerNear(world, hx, hy, SIGHT)) { wake(world, n, tick + RETRY); return; }
  rise(world, ch, n, tick);
  // those that wake with it and lie dead near its home come back with it
  const kind = world.content.spawns[n].kind;
  for (let i = 0; i < world.content.spawns.length; i++) {
    if (i === n || world.content.spawns[i].trial || !world.npcs.alive[i] || N.state[i] !== NPC.DEAD || kindOf(world, i).wakesWith !== kind) continue;
    const [fx, fy] = npcHome(world, i);
    if (dist(hx, hy, fx, fy) <= ROUSE) rise(world, ch, i, tick);
  }
}


