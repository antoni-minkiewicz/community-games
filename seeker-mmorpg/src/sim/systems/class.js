// Classes: the spirit you bond with, its level, the bar, Bond and Heat, and what each ability
// does (plans/classes.md, content/classes.json). Levels 1 to 9 for now; the trees come later.
//
// Bond is kept as what has been spent and Heat as what has been made, each with the tick it was
// last set. What came back or cooled since is the number of beats gone by times the class's
// rate, worked out when asked, so a character standing about costs nothing.
//
// Numbers in classes.json are the design's: health, damage and healing at level 1, growing 8%
// a level. rules.measure of them make one of the world's (a plain creature of 80 there is a
// marten of 8 here). What is left over after dividing is a chance of one more, so a 2.6 is a
// 3 six times in ten, and the design's numbers hold on average.

import { S, NOTE, ACT, NPC, NPC_BASE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { schedule, DUE, chunkOfPlayer, chunkOfNpc, indexPlayer, unindexPlayer } from '../world.js';
import { dist, norm, hits, UNIT } from '../motion.js';
import { roll } from '../rng.js';
import { AB, classLevelOf } from '../content.js';
import { addXp, hurtPlayer, maxHp, hpMessage, fightLevel, beginFight } from './fight.js';
import { kindOf, npcAlive, npcHpLeft, killNpc, provoke, startFight, placeNpc, throughFront, struck } from './npc.js';
import { countItem } from './pack.js';
import { forgetMotion, moveMessage, moving, motionOf, STANDING } from './move.js';
import { stopAct } from './gather.js';
import { trialGives, trialBeat, trialStruck } from './trial.js';
import { questUsed, questBeat } from './quest.js';

const WHAT_HIT = 60, WHAT_FULL = 61, WHAT_FRAC = 62;
const BOND_MOST = 100, HEAT_MOST = 100, HEAT_UNLOCK = 50;

// ---------------------------------------------------------------- who you are

export const classOf = (world, p) => {
  const c = world.players.cols.cls[p];
  return c ? world.content.classes[c - 1] : null;
};
export const classLevel = (world, p) => classLevelOf(world.players.cols.cxp[p]);
// Bonded, or in the middle of a trial, where the spirit lends you its first things.
export const active = (world, p) => {
  const c = classOf(world, p);
  return !!c?.answers && (world.players.cols.bonded[p] === 1 || world.players.cols.trial[p] > 0);
};
const growth = (level) => 100 + 8 * (level - 1); // in hundredths

export function classMessage(world, p) {
  const P = world.players.cols;
  return [S.CLASS, P.cls[p], P.bonded[p], P.cxp[p]];
}

// Class experience: from fights, the spirit's tasks and the trial. A new level may open a slot
// and an ability, and always raises health.
export function addClassXp(world, ch, p, amt) {
  const P = world.players.cols;
  if (amt <= 0 || !P.bonded[p] || !classOf(world, p)?.answers) return;
  const before = maxHp(world, p);
  P.cxp[p] += amt;
  tell(ch, p, classMessage(world, p));
  if (maxHp(world, p) !== before) tell(ch, p, hpMessage(world, p));
}

// Most health a bonded character has: the class's share of the world's measure, growing with
// the class level, and a little more for each fighting level as before.
export function classMaxHp(world, p) {
  const c = classOf(world, p), r = world.content.rules;
  if (!c?.answers || !world.players.cols.bonded[p]) return 0;
  return Math.round((r.hp * c.health * growth(classLevel(world, p))) / (r.classHealth * 100)) + r.hpPerLevel * (fightLevel(world, p) - 1);
}

// ---------------------------------------------------------------- the bar

// What you can use: every ability learned by your level, as far as the bar's open slots of its
// kind go, in the class's order. In a trial before bonding, only what the spirit has given.
export function bar(world, p) {
  const c = classOf(world, p);
  if (!c?.answers) return [];
  const P = world.players.cols;
  if (!P.bonded[p]) return c.abilities.map((_, a) => a).filter((a) => trialGives(world, p, a));
  const L = classLevel(world, p);
  const open = [0, 0, 0];
  for (const [l, k] of c.slots) if (l <= L) open[k]++;
  const out = [];
  c.abilities.forEach((ab, a) => { if (ab.level <= L && open[ab.kind] > 0) { open[ab.kind]--; out.push(a); } });
  return out;
}

// ---------------------------------------------------------------- Bond and Heat

const beatsSince = (world, at, T) => Math.floor((T - at) / world.content.rules.beat);
export function bondNow(world, p, T) {
  const P = world.players.cols, c = classOf(world, p);
  const lost = Math.max(0, P.bondLost[p] - beatsSince(world, P.bondAt[p], T) * (c?.bondBack || 0));
  return BOND_MOST - lost;
}
export function heatNow(world, p, T) {
  const P = world.players.cols, c = classOf(world, p);
  return Math.max(0, P.heat[p] - beatsSince(world, P.heatAt[p], T) * (c?.cool || 0));
}
export const hot = (world, p, T) => world.players.cols.heatLock[p] === 1 && heatNow(world, p, T) > HEAT_UNLOCK;
function spendBond(world, p, n, T) {
  const P = world.players.cols;
  P.bondLost[p] = BOND_MOST - bondNow(world, p, T) + n; P.bondAt[p] = T;
}
function makeHeat(world, p, n, T) {
  const P = world.players.cols;
  if (!hot(world, p, T)) P.heatLock[p] = 0;
  const h = heatNow(world, p, T) + n;
  P.heat[p] = Math.min(HEAT_MOST, h); P.heatAt[p] = T;
  if (h >= HEAT_MOST) P.heatLock[p] = 1;
}
function gainBond(world, p, n, T) {
  const P = world.players.cols;
  P.bondLost[p] = Math.max(0, BOND_MOST - bondNow(world, p, T) - n); P.bondAt[p] = T;
}

export const rooted = (world, p, T) => world.players.cols.rootUntil[p] > T || world.players.cols.planted[p] === 1;

export function metersMessage(world, p, T) {
  const P = world.players.cols;
  const shield = P.shieldUntil[p] > T ? P.shield[p] : 0;
  return [S.METERS, BOND_MOST - Math.max(0, P.bondLost[p]), P.bondAt[p], P.heat[p], P.heatAt[p], P.heatLock[p], shield, P.rootUntil[p], P.planted[p]];
}
const waitMessage = (world, p, a) => [S.WAIT, a, world.players.cols.ready[p * world.content.abilityMax + a]];

// ---------------------------------------------------------------- numbers

// The design's number at your level, times pct/100, as the world's whole number: what does not
// divide is a chance of one more.
function worldAmount(world, p, design, pct, T, what) {
  const milli = Math.floor((design * growth(classLevel(world, p)) * pct * 10) / (100 * world.content.rules.measure));
  return fracRoll(world, p, milli, T, what);
}
function fracRoll(world, p, milli, T, what) {
  const whole = Math.floor(milli / 1000), part = milli - whole * 1000;
  return whole + (part && roll(world.seed, T, p, WHAT_FRAC * 64 + what, Math.floor((part * 65536) / 1000)) ? 1 : 0);
}
export const scale = (world, p, amt, pct, T, what) => fracRoll(world, p, amt * pct * 10, T, what);
// A number in the design's measure as the world's, without growing with level (the tide).
export const fromDesign = (world, p, design, T, what) => fracRoll(world, p, Math.floor((design * 1000) / world.content.rules.measure), T, what);

// ---------------------------------------------------------------- using an ability

const isNpc = (world, who) => Number.isInteger(who) && who >= NPC_BASE && npcAlive(world, who - NPC_BASE);
const isPlayer = (world, who) => Number.isInteger(who) && who >= 0 && who < world.players.count && world.players.alive[who] && world.players.cols.here[who] === 1;
export const plainReach = (world, p) => {
  const c = classOf(world, p), P = world.players.cols;
  if (!active(world, p)) return world.content.rules.reach;
  return Math.max(world.content.rules.reach, c.plain.reach + (P.planted[p] ? plantOf(c).plant[0] * UNIT : 0));
};
const plantOf = (c) => c.abilities.find((a) => a.plant) || { plant: [0, 100] };
const reachOf = (world, p, ab) => ab.reach + (world.players.cols.planted[p] && ab.kind === AB.TECH && ab.reach ? plantOf(classOf(world, p)).plant[0] * UNIT : 0);
const wantsNpc = (ab) => ab.reach > 0 && !ab.ally;

// "Use that, on them." Checked now; done now if it takes no beat or nothing is going on,
// otherwise on the next beat of the fight you are in.
export function cast(world, ch, p, a, who, T) {
  const P = world.players.cols, c = classOf(world, p);
  if (!active(world, p)) { tell(ch, p, [S.NOTE, NOTE.NOT_BONDED]); return true; }
  if (!Number.isInteger(a) || a < 0 || a >= c.abilities.length) return false;
  const ab = c.abilities[a];
  if (!bar(world, p).includes(a)) { tell(ch, p, [S.NOTE, NOTE.NOT_YET]); return true; }
  // lifting what is planted costs nothing and is always allowed
  if (ab.root && P.rootUntil[p] > T) { P.rootUntil[p] = 0; tell(ch, p, metersMessage(world, p, T)); return true; }
  if (ab.plant && P.planted[p]) { P.planted[p] = 0; tell(ch, p, metersMessage(world, p, T)); return true; }
  const why = cannot(world, p, a, T);
  if (why) { tell(ch, p, [S.NOTE, why]); return true; }
  const target = targetOf(world, p, ab, who);
  if (target === null) { tell(ch, p, [S.NOTE, NOTE.NO_TARGET]); return true; }
  if (!inReach(world, p, ab, target)) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return true; }
  if (ab.takes === 0) { resolve(world, ch, p, a, target, T); return true; }
  if (P.act[p] === ACT.FIGHT) { P.queued[p] = a + 1; P.queuedWho[p] = target; return true; }
  if (P.castAt[p] && T < P.castAt[p] + world.content.rules.beat) { tell(ch, p, [S.NOTE, NOTE.NOT_READY]); return true; }
  resolve(world, ch, p, a, target, T);
  // on a creature, standing within reach of your plain attack: the fight goes on from here
  const n = target - NPC_BASE;
  if (n >= 0 && npcAlive(world, n) && P.act[p] !== ACT.FIGHT && motionOf(P, p) === STANDING && dist(P.x[p], P.y[p], world.npcs.cols.x[n], world.npcs.cols.y[n]) <= plainReach(world, p) + 128) {
    beginFight(world, ch, p, n, T);
    P.nextAt[p] = T + world.content.rules.beat;
    schedule(world, P.nextAt[p], DUE.PLAYER, p);
  }
  return true;
}

function cannot(world, p, a, T) {
  const P = world.players.cols, ab = classOf(world, p).abilities[a];
  if (ab.kind === AB.TECH && !countItem(world, p, ab.piece)) return NOTE.NO_PIECE;
  if (P.ready[p * world.content.abilityMax + a] > T) return NOTE.NOT_READY;
  if (ab.bond && bondNow(world, p, T) < ab.bond) return NOTE.NO_BOND;
  if (ab.kind === AB.TECH && hot(world, p, T)) return NOTE.TOO_HOT;
  return 0;
}

// Self, an ally, or a creature; null if there is nobody fit to aim it at.
function targetOf(world, p, ab, who) {
  const P = world.players.cols;
  if (!ab.reach) return p;
  if (ab.ally) return isPlayer(world, who) ? who : p;
  if (isNpc(world, who) && kindOf(world, who - NPC_BASE).hp) return who;
  if (P.act[p] === ACT.FIGHT && npcAlive(world, P.actTarget[p])) return NPC_BASE + P.actTarget[p];
  return null;
}
function inReach(world, p, ab, target) {
  const P = world.players.cols;
  if (target === p) return true;
  const [x, y] = posOf(world, target);
  return dist(P.x[p], P.y[p], x, y) <= reachOf(world, p, ab) + 128;
}
function posOf(world, who) {
  if (who >= NPC_BASE) { const N = world.npcs.cols; return [N.x[who - NPC_BASE], N.y[who - NPC_BASE]]; }
  const P = world.players.cols;
  return [P.x[who], P.y[who]];
}

// The beat of a fight: a waiting ability goes instead of the plain attack. True if one went.
export function queuedBeat(world, ch, p, T) {
  const P = world.players.cols;
  if (!P.queued[p]) return false;
  const a = P.queued[p] - 1, who = P.queuedWho[p];
  P.queued[p] = 0; P.queuedWho[p] = 0;
  if (!active(world, p)) return false;
  const ab = classOf(world, p).abilities[a];
  const why = cannot(world, p, a, T);
  if (why) { tell(ch, p, [S.NOTE, why]); return false; }
  const target = targetOf(world, p, ab, who);
  if (target === null || !inReach(world, p, ab, target)) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return false; }
  resolve(world, ch, p, a, target, T);
  return true;
}

function resolve(world, ch, p, a, target, T) {
  const P = world.players.cols, N = world.npcs.cols;
  const c = classOf(world, p), ab = c.abilities[a], beat = world.content.rules.beat;
  if (ab.bond) spendBond(world, p, ab.bond, T);
  if (ab.heat) makeHeat(world, p, P.planted[p] && !ab.plant ? Math.ceil((ab.heat * plantOf(c).plant[1]) / 100) : ab.heat, T);
  P.ready[p * world.content.abilityMax + a] = T + Math.max(1, ab.wait) * beat;
  if (ab.takes) P.castAt[p] = T;
  emit(ch, chunkOfPlayer(world, p), [S.USED, p, a, target]);
  const n = target >= NPC_BASE ? target - NPC_BASE : -1;
  const until = (beats) => T + beats * beat;

  if (n >= 0 && ab.dmg) {
    strikeWith(world, ch, p, n, ab.dmg, T, 1);
    if (ab.pierce) for (const m of onLine(world, p, n, reachOf(world, p, ab))) strikeWith(world, ch, p, m, ab.dmg, T, 2 + m);
  }
  if (n >= 0 && npcAlive(world, n)) {
    if (ab.stagger) N.swingAt[n] = Math.max(N.swingAt[n], T) + beat;
    if (ab.soak) N.soakUntil[n] = until(ab.soak);
    if (ab.foresee) { N.foreseeBy[n] = p + 1; N.foreseeUntil[n] = until(ab.foresee); }
    if (ab.weaken) N.weakUntil[n] = until(ab.weaken[1]);
    if (ab.pull) pull(world, ch, p, n, ab.pull);
    if (ab.dot) { P.dotN[p] = n + 1; P.dotUntil[p] = until(ab.dot[1]); P.dotAmt[p] = Math.floor((ab.dot[0] * growth(classLevel(world, p)) * 10) / world.content.rules.measure); keepBeat(world, p, T); }
    if (!ab.dmg) provoke(world, ch, n, p, T);
  }
  if (ab.mark && n >= 0) for (const m of near(world, N.x[n], N.y[n], ab.mark[1] * UNIT)) N.markUntil[m] = until(ab.mark[0]);
  if (ab.heal && target < NPC_BASE) {
    P.hurt[target] = Math.max(0, P.hurt[target] - worldAmount(world, p, ab.heal, 100, T, 3));
    tell(ch, target, hpMessage(world, target));
  }
  if (ab.cleanse && target < NPC_BASE) P.poisonUntil[target] = 0;
  if (ab.cover && target < NPC_BASE) { P.cover[target] = ab.cover[0]; P.coverUntil[target] = until(ab.cover[1]); }
  if (ab.brace) { P.braceUntil[p] = T + beat; P.braceBond[p] = ab.brace[1]; }
  if (ab.shield) { P.shield[p] = worldAmount(world, p, ab.shield[0], 100, T, 4); P.shieldUntil[p] = until(ab.shield[1]); }
  if (ab.taunt) for (const m of near(world, P.x[p], P.y[p], ab.taunt * UNIT)) if (kindOf(world, m).hit) startFight(world, ch, m, p, T);
  if (ab.root) { P.rootUntil[p] = until(ab.root); stand(world, ch, p); }
  if (ab.plant) { P.planted[p] = 1; stand(world, ch, p); }
  if (ab.sure) P.sureUntil[p] = until(ab.sure[0]);
  if (ab.lamp) { P.lampX[p] = P.x[p]; P.lampY[p] = P.y[p]; P.lampUntil[p] = until(ab.lamp[1]); P.lampAmt[p] = Math.floor((ab.lamp[0] * growth(classLevel(world, p)) * 10) / world.content.rules.measure); keepBeat(world, p, T); }
  if (ab.censer) { P.censerX[p] = P.x[p]; P.censerY[p] = P.y[p]; P.censerUntil[p] = until(ab.censer[1]); }
  if (ab.retreat) retreat(world, ch, p, ab.retreat, T);
  tell(ch, p, metersMessage(world, p, T));
  tell(ch, p, waitMessage(world, p, a));
  questUsed(world, ch, p, a, T); // a quest may have asked for it (your spirit's first task)
}

// A blow from an ability on creature n: 95 in 100 land (all, after Reckon), 5 in 100 for full
// effect (all, after Foresight), more on what is Marked.
function strikeWith(world, ch, p, n, design, T, k) {
  const P = world.players.cols, N = world.npcs.cols;
  if (!npcAlive(world, n)) return;
  if (trialStruck(world, ch, p, n, T)) return;
  const sure = P.sureUntil[p] > T;
  let pct = 100;
  if (sure) { pct += classOf(world, p).abilities.find((a) => a.sure)?.sure[1] || 0; P.sureUntil[p] = 0; }
  const seen = Math.abs(N.foreseeBy[n]) === p + 1 && N.foreseeUntil[n] > T;
  if (seen || roll(world.seed, T, p, WHAT_FULL * 16 + k, 3277)) { pct = (pct * 3) / 2; if (seen) { N.foreseeBy[n] = 0; N.foreseeUntil[n] = 0; } }
  if (N.markUntil[n] > T) pct = (pct * 11) / 10;
  const lands = sure || roll(world.seed, T, p, WHAT_HIT * 16 + k, 62259);
  hurtNpc(world, ch, p, n, lands ? Math.max(1, worldAmount(world, p, design, pct, T, 5 + k)) : 0, T);
}

// Damage to a creature from player p: told to those watching, experience for fighting, and the
// end of it if that was the last of its health.
export function hurtNpc(world, ch, p, n, dmg, T) {
  const N = world.npcs.cols;
  const k = kindOf(world, n);
  dmg = Math.min(npcHpLeft(world, n), throughFront(world, n, p, dmg));
  N.hurt[n] += dmg;
  const left = npcHpLeft(world, n);
  emit(ch, chunkOfNpc(world, n), [S.HIT, p, NPC_BASE + n, dmg, left]);
  addXp(world, ch, p, world.content.skillId.fight, dmg * 8);
  if (left <= 0) {
    addXp(world, ch, p, world.content.skillId.fight, k.xp);
    killNpc(world, ch, n, p, T);
    const P = world.players.cols;
    if (P.act[p] === ACT.FIGHT && P.actTarget[p] === n) stopAct(world, ch, p);
    return;
  }
  provoke(world, ch, n, p, T);
  struck(world, ch, n, p, T);
}

// Creatures within r of a point.
function near(world, x, y, r) {
  const N = world.npcs.cols, out = [];
  for (let n = 0; n < world.npcs.count; n++) if (npcAlive(world, n) && kindOf(world, n).hp && dist(N.x[n], N.y[n], x, y) <= r) out.push(n);
  return out;
}
// Creatures other than n on the line from p through n, out to reach.
function onLine(world, p, n, reach) {
  const P = world.players.cols, N = world.npcs.cols;
  const [dx, dy] = norm(N.x[n] - P.x[p], N.y[n] - P.y[p]);
  const out = [];
  for (let m = 0; m < world.npcs.count; m++) {
    if (m === n || !npcAlive(world, m) || !kindOf(world, m).hp) continue;
    const rx = N.x[m] - P.x[p], ry = N.y[m] - P.y[p];
    const along = (rx * dx + ry * dy) / 1024, across = Math.abs(rx * dy - ry * dx) / 1024;
    if (along > 0 && along <= reach && across <= UNIT) out.push(m);
  }
  return out;
}

function stand(world, ch, p) {
  if (!moving(world.players.cols, p)) return;
  forgetMotion(world, p);
  emit(ch, chunkOfPlayer(world, p), moveMessage(world, p, world.tick));
  tell(ch, p, [S.FIX, world.players.cols.x[p], world.players.cols.y[p]]);
}

// Haul: drag creature n toward you, up to so many paces, never closer than a pace and a half.
function pull(world, ch, p, n, paces) {
  const P = world.players.cols, N = world.npcs.cols, map = world.content.map, R = world.content.rules.radius;
  const d = dist(P.x[p], P.y[p], N.x[n], N.y[n]);
  const go = Math.min(paces * UNIT, d - (UNIT * 3) / 2);
  if (go <= 0) return;
  const [dx, dy] = norm(P.x[p] - N.x[n], P.y[p] - N.y[n]);
  let x = N.x[n], y = N.y[n];
  for (let s = 32; s <= go; s += 32) {
    const nx = N.x[n] + ((dx * s) >> 10), ny = N.y[n] + ((dy * s) >> 10);
    if (hits(map, nx, ny, R)) break;
    x = nx; y = ny;
  }
  placeNpc(world, ch, n, x, y);
}

// Withdraw: back away from whatever you face or fight, as far as the ground allows.
function retreat(world, ch, p, paces, T) {
  const P = world.players.cols, N = world.npcs.cols, map = world.content.map, R = world.content.rules.radius;
  let fx = -P.fx[p], fy = -P.fy[p];
  const n = P.act[p] === ACT.FIGHT ? P.actTarget[p] : -1;
  if (n >= 0 && npcAlive(world, n)) [fx, fy] = norm(P.x[p] - N.x[n], P.y[p] - N.y[n]);
  if (!fx && !fy) fy = 1024;
  let x = P.x[p], y = P.y[p];
  for (let s = 32; s <= paces * UNIT; s += 32) {
    const nx = P.x[p] + ((fx * s) >> 10), ny = P.y[p] + ((fy * s) >> 10);
    if (hits(map.swim, nx, ny, R)) break;
    x = nx; y = ny;
  }
  stopAct(world, ch, p);
  forgetMotion(world, p);
  const before = chunkOfPlayer(world, p);
  P.x[p] = x; P.y[p] = y;
  const after = chunkOfPlayer(world, p);
  if (before !== after) { unindexPlayer(world, p, before); indexPlayer(world, p, after); ch.moved.push(p, before, after); }
  emit(ch, after, moveMessage(world, p, T));
  tell(ch, p, [S.FIX, x, y]);
  // creatures on you lose you for a beat
  for (let m = 0; m < world.npcs.count; m++) if (npcAlive(world, m) && N.state[m] === NPC.FIGHT && N.target[m] === p + 1) N.swingAt[m] = Math.max(N.swingAt[m], T) + world.content.rules.beat;
}

// ---------------------------------------------------------------- being hit

// A creature's blow on p: how likely it lands, after a Censer near it and Foresight on it.
export function blowChance(world, n, p, chance, T) {
  const P = world.players.cols, N = world.npcs.cols;
  if (N.foreseeBy[n] === p + 1 && N.foreseeUntil[n] > T) { N.foreseeBy[n] = -(p + 1); return 0; }
  for (let q = 0; q < world.players.count; q++) {
    if (!world.players.alive[q] || P.censerUntil[q] <= T) continue;
    const c = classOf(world, q)?.abilities.find((a) => a.censer);
    if (c && dist(P.censerX[q], P.censerY[q], N.x[n], N.y[n]) <= c.censer[2] * UNIT) { chance = Math.max(0, chance - Math.floor((c.censer[0] * 65536) / 100)); break; }
  }
  return chance;
}

// What reaches p of a blow: less from a creature that is Hollowed, less while braced or covered,
// and a shield takes what it can first. Bracing turns each blow into Bond.
export function softenBlow(world, ch, p, n, dmg, T) {
  const P = world.players.cols, N = world.npcs.cols;
  if (!dmg) return 0;
  if (n >= 0 && N.weakUntil[n] > T) dmg = scale(world, p, dmg, 100 - weakenPct(world), T, 20);
  if (P.braceUntil[p] > T) {
    const brace = classOf(world, p)?.abilities.find((a) => a.brace);
    dmg = scale(world, p, dmg, 100 - (brace?.brace[0] || 60), T, 21);
    if (P.braceBond[p]) gainBond(world, p, P.braceBond[p], T);
  }
  if (P.coverUntil[p] > T) dmg = scale(world, p, dmg, 100 - P.cover[p], T, 22);
  if (P.shieldUntil[p] > T && P.shield[p] > 0) {
    const took = Math.min(P.shield[p], dmg);
    P.shield[p] -= took; dmg -= took;
  }
  if (P.braceUntil[p] > T || P.shieldUntil[p] > T) tell(ch, p, metersMessage(world, p, T));
  return dmg;
}
// How much less a Hollowed creature deals (Hollow is the one ability that does it).
function weakenPct(world) {
  for (const c of world.content.classes) for (const a of c.abilities) if (a.weaken) return a.weaken[0];
  return 0;
}

// ---------------------------------------------------------------- lasting things, a beat at a time

export function keepBeat(world, p, T) {
  const P = world.players.cols;
  if (P.beatAt[p] > T) return;
  P.beatAt[p] = T + world.content.rules.beat;
  schedule(world, P.beatAt[p], DUE.BEAT, p);
}

export function dueBeat(world, ch, p, T) {
  const P = world.players.cols;
  if (!world.players.alive[p] || P.beatAt[p] !== T) return;
  P.beatAt[p] = 0;
  if (!P.here[p]) return;
  let again = false;
  if (P.dotN[p] && P.dotUntil[p] >= T) {
    const n = P.dotN[p] - 1;
    if (npcAlive(world, n)) { hurtNpc(world, ch, p, n, Math.max(0, fracRoll(world, p, P.dotAmt[p], T, 30)), T); again = P.dotUntil[p] > T && npcAlive(world, n); }
    if (!again) { P.dotN[p] = 0; P.dotUntil[p] = 0; }
  }
  if (P.lampUntil[p] >= T) {
    const ab = classOf(world, p)?.abilities.find((a) => a.lamp);
    if (ab && P.hurt[p] > 0 && dist(P.x[p], P.y[p], P.lampX[p], P.lampY[p]) <= ab.lamp[2] * UNIT) {
      P.hurt[p] = Math.max(0, P.hurt[p] - fracRoll(world, p, P.lampAmt[p], T, 31));
      tell(ch, p, hpMessage(world, p));
    }
    again ||= P.lampUntil[p] > T;
  }
  if (P.poisonUntil[p] >= T) {
    const d = fracRoll(world, p, Math.floor((3 * 1000) / world.content.rules.measure), T, 32);
    if (d) { emit(ch, chunkOfPlayer(world, p), [S.HIT, p, p, d, Math.max(0, maxHp(world, p) - P.hurt[p] - d)]); hurtPlayer(world, ch, p, d, T); }
    again ||= P.poisonUntil[p] > T;
  }
  if (trialBeat(world, ch, p, T)) again = true;
  if (questBeat(world, ch, p, T)) again = true;
  if (again) keepBeat(world, p, T);
}

export function poison(world, p, beats, T) {
  world.players.cols.poisonUntil[p] = T + beats * world.content.rules.beat;
  keepBeat(world, p, T);
}

// ---------------------------------------------------------------- the vat

// Grow the first piece your learned tech asks for and you do not have, from substrate: two for
// a level 2 piece, three up to level 6, four after.
export function growCost(ab) { return ab.level <= 2 ? 2 : ab.level <= 6 ? 3 : 4; }
export function nextPiece(world, p) {
  const c = classOf(world, p);
  if (!c?.answers || !world.players.cols.bonded[p]) return null;
  const L = classLevel(world, p);
  return c.abilities.find((ab) => ab.kind === AB.TECH && ab.level <= L && !countItem(world, p, ab.piece)) || null;
}

// For the Test roll: a bonded character of this level with every piece it can use.
export function makeLevel(world, p, level) {
  const P = world.players.cols;
  P.bonded[p] = 1;
  P.cxp[p] = Math.floor((50 * (level - 1) * level * (level + 1)) / 3);
}

