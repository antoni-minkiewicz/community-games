// Fighting, health and food. A player strikes the creature they chose once a beat while it
// stays within reach; it strikes back on its own beat (npc.js). Health that is lost comes back
// a point at a time on a stored tick. At no health you wake by the camp fire with all of it,
// and keep what you carry: what death should cost is still an open question in IDEAS.md.

import { S, ACT, GOAL, NOTE, NPC_BASE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { schedule, DUE, chunkOfPlayer, chunkOfNpc, indexPlayer, unindexPlayer } from '../world.js';
import { dist, norm, UNIT } from '../motion.js';
import { roll, between } from '../rng.js';
import { levelOf } from '../content.js';
import { motionOf, forgetMotion, moveMessage, STANDING, STOPPING } from './move.js';
import { stopAct } from './gather.js';
import { kindOf, npcAlive, provoke, killNpc, npcHpLeft } from './npc.js';
import { hitOf, slotCount } from './pack.js';

const WHAT_HIT = 20, WHAT_DMG = 21;

export function skillLevel(world, p, skill) {
  const w = world.content.skills.length;
  return levelOf(world.content.levels, world.players.cols.xp[p * w + skill]);
}

export function fightLevel(world, p) {
  const s = world.content.skillId.fight;
  return s === undefined ? 1 : skillLevel(world, p, s);
}

export function maxHp(world, p) {
  const r = world.content.rules;
  return r.hp + r.hpPerLevel * (fightLevel(world, p) - 1);
}

export function hpMessage(world, p) {
  const most = maxHp(world, p);
  return [S.HP, Math.max(0, most - world.players.cols.hurt[p]), most];
}

// Experience in a skill, told to the player. A fighter who goes up a level is told their new health.
export function addXp(world, ch, p, skill, amt) {
  if (skill === undefined || amt <= 0) return;
  const P = world.players.cols;
  const w = world.content.skills.length;
  const before = maxHp(world, p);
  P.xp[p * w + skill] += amt;
  tell(ch, p, [S.XP, skill, P.xp[p * w + skill]]);
  if (maxHp(world, p) !== before) tell(ch, p, hpMessage(world, p));
}

function npcOf(world, who) {
  if (!Number.isInteger(who)) return -1;
  const n = who - NPC_BASE;
  return n >= 0 && n < world.npcs.count && world.npcs.alive[n] ? n : -1;
}

function npcInReach(world, p, n, slack = 0) {
  const P = world.players.cols, N = world.npcs.cols;
  return dist(P.x[p], P.y[p], N.x[n], N.y[n]) <= world.content.rules.reach + slack;
}

// "Fight that." At once if they stand within reach, on arriving if they are still walking the
// last steps to where they stopped.
export function attack(world, ch, p, who, tick) {
  const P = world.players.cols;
  const n = npcOf(world, who);
  if (n < 0 || !npcAlive(world, n) || !kindOf(world, n).hp) { tell(ch, p, [S.NOTE, NOTE.BAD]); return; }
  const how = motionOf(P, p);
  if (how === STOPPING) { stopAct(world, ch, p); P.goal[p] = GOAL.FIGHT; P.goalT[p] = n; return; }
  if (how !== STANDING || !npcInReach(world, p, n, 128)) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return; }
  beginFight(world, ch, p, n, tick);
}

export function beginFight(world, ch, p, n, tick) {
  const P = world.players.cols;
  if (!npcAlive(world, n) || !npcInReach(world, p, n, 128)) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return; }
  stopAct(world, ch, p);
  const beat = world.content.rules.beat;
  P.act[p] = ACT.FIGHT;
  P.actTarget[p] = n;
  P.actSince[p] = tick;
  P.nextAt[p] = tick + 1;
  schedule(world, P.nextAt[p], DUE.PLAYER, p);
  emit(ch, chunkOfPlayer(world, p), [S.ACT, p, ACT.FIGHT, NPC_BASE + n, tick, beat]);
  provoke(world, ch, n, p, tick);
}

// A player's beat in a fight: strike, or stop if it is over.
export function swing(world, ch, p, tick) {
  const P = world.players.cols, N = world.npcs.cols;
  const n = P.actTarget[p];
  if (!npcAlive(world, n)) { stopAct(world, ch, p); return; }
  if (!npcInReach(world, p, n, 192)) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); stopAct(world, ch, p); return; }
  const k = kindOf(world, n);
  const f = norm(N.x[n] - P.x[p], N.y[n] - P.y[p]);
  if (f[0] || f[1]) { P.fx[p] = f[0]; P.fy[p] = f[1]; }
  const lvl = fightLevel(world, p);
  // what is held sets the plain attack: a better weapon lands more often and harder
  const held = hitOf(world, p);
  const chance = Math.max(8000, Math.min(60000, 30000 + (lvl - k.defence) * 2500 + held * 1200));
  let dmg = 0;
  if (roll(world.seed, tick, p, WHAT_HIT, chance)) dmg = Math.min(npcHpLeft(world, n), between(world.seed, tick, p, WHAT_DMG, 1, 2 + ((lvl / 4) | 0) + held));
  N.hurt[n] += dmg;
  const left = npcHpLeft(world, n);
  emit(ch, chunkOfNpc(world, n), [S.HIT, p, NPC_BASE + n, dmg, left]);
  const fight = world.content.skillId.fight;
  addXp(world, ch, p, fight, dmg * 8);
  provoke(world, ch, n, p, tick);
  if (left <= 0) {
    addXp(world, ch, p, fight, k.xp);
    killNpc(world, ch, n, p, tick);
    stopAct(world, ch, p);
    return;
  }
  P.nextAt[p] = tick + world.content.rules.beat;
  schedule(world, P.nextAt[p], DUE.PLAYER, p);
}

export function hurtPlayer(world, ch, p, dmg, tick) {
  const P = world.players.cols;
  P.hurt[p] += dmg;
  if (!P.healAt[p]) { P.healAt[p] = tick + world.content.rules.regen; schedule(world, P.healAt[p], DUE.HEAL, p); }
  if (P.hurt[p] >= maxHp(world, p)) { knockDown(world, ch, p, tick); return; }
  tell(ch, p, hpMessage(world, p));
}

// Out of health: they fall where they stand and wake by the camp fire, whole.
export function knockDown(world, ch, p, tick) {
  const P = world.players.cols;
  stopAct(world, ch, p);
  forgetMotion(world, p);
  P.nextAt[p] = 0;
  P.hurt[p] = 0; P.healAt[p] = 0;
  const before = chunkOfPlayer(world, p);
  emit(ch, before, [S.DOWN, p]);
  const [sx, sy] = world.content.rules.start;
  P.x[p] = sx * UNIT + UNIT / 2; P.y[p] = sy * UNIT + UNIT / 2;
  const after = chunkOfPlayer(world, p);
  if (before !== after) {
    unindexPlayer(world, p, before);
    indexPlayer(world, p, after);
    ch.moved.push(p, before, after);
  }
  emit(ch, after, moveMessage(world, p, tick));
  tell(ch, p, [S.FIX, P.x[p], P.y[p]]);
  tell(ch, p, [S.NOTE, NOTE.DOWN]);
  tell(ch, p, hpMessage(world, p));
}

export function dueHeal(world, ch, p, tick) {
  const P = world.players.cols;
  if (!world.players.alive[p] || P.healAt[p] !== tick) return;
  P.healAt[p] = 0;
  if (P.hurt[p] <= 0) return;
  P.hurt[p]--;
  tell(ch, p, hpMessage(world, p));
  if (P.hurt[p] > 0) { P.healAt[p] = tick + world.content.rules.regen; schedule(world, P.healAt[p], DUE.HEAL, p); }
}

// Eat one of what is in that slot.
export function eat(world, ch, p, slot) {
  const n = slotCount(world);
  if (!(slot >= 0 && slot < n)) return false;
  const P = world.players.cols;
  const i = p * n + slot;
  const item = world.content.items[P.packItem[i]];
  if (!item || !item.heal) { tell(ch, p, [S.NOTE, NOTE.CANNOT_EAT]); return true; }
  if (!P.hurt[p]) { tell(ch, p, [S.NOTE, NOTE.NOT_HURT]); return true; }
  P.hurt[p] = Math.max(0, P.hurt[p] - item.heal);
  if (--P.packAmt[i] <= 0) { P.packItem[i] = 0; P.packAmt[i] = 0; }
  tell(ch, p, [S.PACK, slot, P.packItem[i], P.packAmt[i]]);
  tell(ch, p, hpMessage(world, p));
  return true;
}


