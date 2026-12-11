// The opening (content/opening.json, plans/modes.md): the quest every new Story character
// starts with. Its steps that are not talking are here: walking to your spirit's spot, the
// trial there, and growing your first piece at the vat.
//
// A trial is waves of creatures that sleep at the spot until it is their turn (they are spawns
// like any other, kept asleep: content.js adds them). A wave may bring the tide, which costs
// health each beat for a while. When a wave is down and the tide gone, the next wakes after a
// pause. It cannot be lost: at no health the spirit holds you up and it begins again. Walking
// away puts it back to sleep until you return, and so does leaving the game.

import { S, NOTE, NPC, TRIAL_IS } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { chunkOfNpc, chunkOfPlayer, indexNpc, unindexNpc } from '../world.js';
import { dist, UNIT } from '../motion.js';
import { STEP } from '../content.js';
import { kindOf, npcAlive, npcMessage, startFight } from './npc.js';
import { hurtPlayer, hpMessage, maxHp } from './fight.js';
import { give, countItem, removeItems } from './pack.js';
import { stageOf, advanceQuest } from './quest.js';
import { addClassXp, classMessage, keepBeat, nextPiece, growCost, fromDesign } from './class.js';

const openingQuest = (world) => world.content.quests.findIndex((q) => q.auto);
const spotOf = (world, p) => {
  const c = world.players.cols.cls[p];
  return c && world.content.opening ? world.content.opening.spots[c - 1] : null;
};
// The step of the opening p is on, or 0 when not on one.
function openingStep(world, p) {
  const q = openingQuest(world);
  if (q < 0) return 0;
  const st = stageOf(world, p, q);
  if (st < 1 || st > world.content.quests[q].steps.length) return 0;
  const step = world.content.quests[q].steps[st - 1];
  return step.mark ? 0 : step.type; // going to a mark is any quest's (quest.js)
}
const trialMsg = (world, p, what) => [S.TRIAL, world.players.cols.cls[p], world.players.cols.wave[p], what];

// A new Story character: ashore at the landing, with the opening begun.
export function beginOpening(world, ch, p) {
  const o = world.content.opening, q = openingQuest(world);
  if (!o || q < 0) return;
  const P = world.players.cols;
  [P.x[p], P.y[p]] = o.arrive;
  P.fx[p] = -1024; P.fy[p] = 0; // looking inland
  if (!stageOf(world, p, q)) advanceQuest(world, ch, p, q, world.tick);
}

// Called as p moves (and on joining): arriving at the spot, and walking off during the trial.
export function openingMoved(world, ch, p, T) {
  const step = openingStep(world, p);
  if (step !== STEP.GO && step !== STEP.TRIAL) return;
  const spot = spotOf(world, p);
  if (!spot) return;
  const P = world.players.cols, o = world.content.opening;
  const d = dist(P.x[p], P.y[p], spot.x, spot.y);
  if (step === STEP.GO && d <= o.near) { advanceQuest(world, ch, p, openingQuest(world), T); startTrial(world, ch, p, T); return; }
  if (step === STEP.TRIAL && !P.trial[p] && d <= o.near) startTrial(world, ch, p, T);
  else if (step === STEP.TRIAL && P.trial[p] && d > o.leave) { sleepTrial(world, ch, p); P.trial[p] = 0; tell(ch, p, trialMsg(world, p, TRIAL_IS.WAITS)); }
}

function startTrial(world, ch, p, T) {
  const P = world.players.cols;
  sleepTrial(world, ch, p);
  P.trial[p] = P.cls[p]; P.wave[p] = 0; P.tideUntil[p] = 0;
  P.waveAt[p] = T + world.content.opening.pause * world.content.rules.beat;
  tell(ch, p, trialMsg(world, p, TRIAL_IS.WAVE));
  tell(ch, p, classMessage(world, p));
  keepBeat(world, p, T);
}

// Every creature of p's trial back to sleep, unseen.
function sleepTrial(world, ch, p) {
  const spot = spotOf(world, p);
  if (!spot) return;
  const N = world.npcs.cols;
  for (const w of spot.waves) for (let n = w.first; n < w.last; n++) {
    if (N.state[n] === NPC.DEAD) continue;
    const key = chunkOfNpc(world, n);
    unindexNpc(world, n, key);
    emit(ch, key, [S.LEAVE, 100000 + n]);
    N.state[n] = NPC.DEAD; N.target[n] = 0; N.hurt[n] = 0; N.wOn[n] = 0; N.nextAt[n] = 0;
    N.soakUntil[n] = 0; N.markUntil[n] = 0; N.weakUntil[n] = 0; N.foreseeBy[n] = 0; N.foreseeUntil[n] = 0;
  }
}

function wakeWave(world, ch, p, T) {
  const P = world.players.cols, N = world.npcs.cols;
  const spot = spotOf(world, p), w = spot.waves[P.wave[p]];
  P.wave[p]++;
  P.waveAt[p] = 0;
  for (let n = w.first; n < w.last; n++) {
    const sp = world.content.spawns[n];
    N.x[n] = sp.x * UNIT + UNIT / 2; N.y[n] = sp.y * UNIT + UNIT / 2;
    N.state[n] = NPC.IDLE; N.hurt[n] = 0; N.swingAt[n] = 0; N.wOn[n] = 0;
    indexNpc(world, n, chunkOfNpc(world, n));
    emit(ch, chunkOfNpc(world, n), npcMessage(world, n));
    if (kindOf(world, n).hit) startFight(world, ch, n, p, T);
  }
  if (w.tide) {
    P.tideUntil[p] = T + w.tide[1] * world.content.rules.beat;
    P.tideAmt[p] = w.tide[0];
  }
  tell(ch, p, trialMsg(world, p, TRIAL_IS.WAVE));
  tell(ch, p, classMessage(world, p));
}

// A beat of the trial. True while it goes on.
export function trialBeat(world, ch, p, T) {
  const P = world.players.cols;
  if (!P.trial[p]) return false;
  const spot = spotOf(world, p);
  if (!spot) { P.trial[p] = 0; return false; }
  if (P.waveAt[p]) {
    if (T >= P.waveAt[p]) wakeWave(world, ch, p, T);
    return true;
  }
  if (P.tideUntil[p] >= T && P.tideAmt[p]) {
    const dmg = fromDesign(world, p, P.tideAmt[p], T, 40);
    if (dmg) {
      emit(ch, chunkOfPlayer(world, p), [S.HIT, p, p, dmg, Math.max(0, maxHp(world, p) - P.hurt[p] - dmg)]);
      hurtPlayer(world, ch, p, dmg, T);
      if (!P.trial[p]) return true; // it held you up and began again
    }
  }
  const w = spot.waves[P.wave[p] - 1];
  let left = 0;
  for (let n = w.first; n < w.last; n++) if (npcAlive(world, n)) left++;
  if (left || P.tideUntil[p] > T) return true;
  if (P.wave[p] < spot.waves.length) { P.waveAt[p] = T + world.content.opening.pause * world.content.rules.beat; return true; }
  win(world, ch, p, T);
  return false;
}

function win(world, ch, p, T) {
  const P = world.players.cols, o = world.content.opening;
  P.trial[p] = 0; P.tideUntil[p] = 0;
  P.bonded[p] = 1;
  P.hurt[p] = 0;
  tell(ch, p, trialMsg(world, p, TRIAL_IS.WON));
  addClassXp(world, ch, p, o.bondXp);
  tell(ch, p, classMessage(world, p));
  tell(ch, p, hpMessage(world, p));
  for (const [item, n] of o.bondItems) give(world, ch, p, item, n, T);
  if (openingStep(world, p) === STEP.TRIAL) advanceQuest(world, ch, p, openingQuest(world), T);
}

// Out of health in a trial: held up, whole, and it begins again. True if that happened.
export function trialHeld(world, ch, p, T) {
  const P = world.players.cols;
  if (!P.trial[p]) return false;
  P.hurt[p] = 0;
  tell(ch, p, hpMessage(world, p));
  tell(ch, p, [S.NOTE, NOTE.HELD]);
  startTrial(world, ch, p, T);
  tell(ch, p, trialMsg(world, p, TRIAL_IS.AGAIN));
  return true;
}

export function trialLeave(world, ch, p) {
  const P = world.players.cols;
  if (!P.trial[p]) return;
  sleepTrial(world, ch, p);
  P.trial[p] = 0;
}

// What the spirit has handed you so far in your trial.
export function trialGives(world, p, a) {
  const P = world.players.cols;
  if (!P.trial[p]) return false;
  const spot = spotOf(world, p);
  return !!spot && spot.waves.some((w, i) => w.gives === a && P.wave[p] >= i + 1);
}

// Striking a false shape: it is gone, and what was real strikes you first. True if it was one.
export function trialStruck(world, ch, p, n, T) {
  const k = kindOf(world, n);
  if (!k.sting) return false;
  const N = world.npcs.cols, P = world.players.cols, key = chunkOfNpc(world, n);
  emit(ch, key, [S.DOWN, 100000 + n]);
  unindexNpc(world, n, key);
  N.state[n] = NPC.DEAD; N.target[n] = 0; N.hurt[n] = 0; N.wOn[n] = 0; N.nextAt[n] = 0;
  emit(ch, chunkOfPlayer(world, p), [S.HIT, p, p, k.sting, Math.max(0, maxHp(world, p) - P.hurt[p] - k.sting)]);
  hurtPlayer(world, ch, p, k.sting, T);
  return true;
}

// ---------------------------------------------------------------- the vat

export function grow(world, ch, p, T) {
  const P = world.players.cols, o = world.content.opening, map = world.content.map;
  if (!o) return false;
  // a vat within reach
  const tx = P.x[p] >> 8, ty = P.y[p] >> 8;
  let at = false;
  for (let b = ty - 3; b <= ty + 3 && !at; b++) for (let a = tx - 3; a <= tx + 3; a++) {
    if (a < 0 || b < 0 || a >= map.w || b >= map.h) continue;
    if (map.propNames[map.prop[b * map.w + a]] === o.vat && dist(P.x[p], P.y[p], a * UNIT + 128, b * UNIT + 128) <= o.vatReach) { at = true; break; }
  }
  if (!at) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return true; }
  if (!P.bonded[p]) { tell(ch, p, [S.NOTE, NOTE.NOT_BONDED]); return true; }
  const ab = nextPiece(world, p);
  if (!ab) { tell(ch, p, [S.NOTE, NOTE.NOTHING_TO_GROW]); return true; }
  const sub = world.content.itemId.substrate, cost = growCost(ab);
  if (!sub || countItem(world, p, sub) < cost) { tell(ch, p, [S.NOTE, NOTE.NEED_SUBSTRATE]); return true; }
  removeItems(world, ch, p, sub, cost);
  give(world, ch, p, ab.piece, 1, T);
  tell(ch, p, [S.NOTE, NOTE.GREW]);
  if (openingStep(world, p) === STEP.GROW) advanceQuest(world, ch, p, openingQuest(world), T);
  return true;
}

