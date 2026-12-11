// Quests. Per player and quest, two numbers: the stage (0 not begun, s + 1 on step s,
// steps + 1 done) and a count for steps that count (creatures felled; 1 while a gap is held).
// Talking to a person is where most of it happens (systems/dialogue.js); this is the
// bookkeeping, and the steps that are not talk: going, carrying, using an ability.
//
// A quest your spirit gives begins by itself when you come to its place at the class level
// it waits for. A step that is held or kept up (standing braced in a gap, keeping a stone warm
// with Mend) is looked at each beat, from questAt: the tick it began or was last kept.

import { S } from '../kinds.js';
import { tell } from '../changes.js';
import { STEP, SPIRIT, FACE_DEG } from '../content.js';
import { dist, UNIT } from '../motion.js';
import { give, countItem, removeItems } from './pack.js';
import { addXp } from './fight.js';
import { addClassXp, classLevel, keepBeat } from './class.js';

const width = (world) => Math.max(1, world.content.quests.length);
export const stageOf = (world, p, q) => world.players.cols.quest[p * width(world) + q];
export const questDone = (world, p, q) => stageOf(world, p, q) > world.content.quests[q].steps.length;
const FACE_COS = Math.cos((FACE_DEG * Math.PI) / 180);

export function questMessage(world, p, q) {
  const i = p * width(world) + q;
  return [S.QUEST, q, world.players.cols.quest[i], world.players.cols.questN[i]];
}

// The step of quest q that player p is on, or null.
function stepOf(world, p, q) {
  const st = stageOf(world, p, q), quest = world.content.quests[q];
  return st >= 1 && st <= quest.steps.length ? quest.steps[st - 1] : null;
}

// On to the next step (from 0: the quest begins), or the end and the reward. True when done.
export function advanceQuest(world, ch, p, q, tick) {
  const P = world.players.cols;
  const i = p * width(world) + q;
  const quest = world.content.quests[q];
  const was = P.quest[i] >= 1 ? quest.steps[P.quest[i] - 1] : null;
  if (was) {
    for (const [item, n] of was.takes) removeItems(world, ch, p, item, n);
    for (const [item, n] of was.gives) give(world, ch, p, item, n, tick);
  }
  P.quest[i]++; P.questN[i] = 0;
  const finished = P.quest[i] > quest.steps.length;
  if (finished) {
    for (const [skill, amt] of quest.xp) addXp(world, ch, p, skill, amt);
    for (const [item, amt] of quest.items) give(world, ch, p, item, amt, tick);
    addClassXp(world, ch, p, quest.classXp);
    const w = Math.max(1, world.content.flags.length);
    for (const f of quest.sets) P.flag[p * w + f] = 1; // what the people will remember of it
  }
  tell(ch, p, questMessage(world, p, q));
  if (!finished) {
    const step = quest.steps[P.quest[i] - 1];
    P.questAt[p] = tick;
    if (step.keep) keepBeat(world, p, tick);
    // a step to carry something that is already in the pack is done as soon as it begins
    if (step.type === STEP.HAVE && countItem(world, p, step.item) >= step.count) return advanceQuest(world, ch, p, q, tick);
    // and one to have a ship of your own, when you have one
    if (step.type === STEP.SHIP && P.ship[p]) return advanceQuest(world, ch, p, q, tick);
  }
  return finished;
}

// Player p took the quest on: it begins, and the giver hands over what they hand over then.
export function acceptQuest(world, ch, p, q, tick) {
  if (world.content.quests[q].repeat && questDone(world, p, q)) world.players.cols.quest[p * width(world) + q] = 0; // once more
  for (const [item, amt] of world.content.quests[q].acceptItems) give(world, ch, p, item, amt, tick);
  advanceQuest(world, ch, p, q, tick);
}

// Something came into player p's pack: a step asking them to carry that much of it is done.
export function questHave(world, ch, p, item) {
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    const step = stepOf(world, p, q);
    if (step?.type === STEP.HAVE && step.item === item && countItem(world, p, item) >= step.count) advanceQuest(world, ch, p, q, world.tick);
  }
}

// Player p has a ship of their own now (built, or given): a step waiting for one is done.
export function questShip(world, ch, p, tick) {
  if (!world.players.cols.ship[p]) return;
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) if (stepOf(world, p, q)?.type === STEP.SHIP) advanceQuest(world, ch, p, q, tick);
}

// While the opening runs, nobody hands out other work.
const busy = (world, p) => world.content.quests.some((x, q) => x.auto && stageOf(world, p, q) >= 1 && !questDone(world, p, q));

// Could player p begin quest q now, wherever they stand? (Not one a person offers: see
// questToOffer.) For a quest of your spirit: your class, bonded, at its level, after what it needs.
export function spiritReady(world, p, q) {
  const quest = world.content.quests[q], P = world.players.cols;
  if (quest.giver !== SPIRIT || !quest.where || stageOf(world, p, q) !== 0 || busy(world, p)) return false;
  if (P.cls[p] !== quest.cls || !P.bonded[p] || classLevel(world, p) < quest.level) return false;
  return quest.needs < 0 || questDone(world, p, quest.needs);
}

// A quest this person gives that the player may begin now, or -1.
export function questToOffer(world, p, kind) {
  const quests = world.content.quests;
  if (busy(world, p)) return -1;
  for (const q of world.content.npcKinds[kind].gives) {
    if (quests[q].auto || (stageOf(world, p, q) !== 0 && !(quests[q].repeat && questDone(world, p, q)))) continue;
    if (quests[q].cls && quests[q].cls !== world.players.cols.cls[p]) continue;
    if (quests[q].needs >= 0 && !questDone(world, p, quests[q].needs)) continue;
    if (quests[q].ship && !world.players.cols.ship[p]) continue;
    return q;
  }
  return -1;
}

// Does player p still need this item for a step they are on (to bring someone, or to carry)?
// What they need turns up more often for them (npc.js drops, gather.js rare finds).
// What a quest of yours asks you to bring turns up more often for you: a rare find from a
// node one in WANTED_IN at worst (systems/gather.js), a creature's drop WANTED_DROP of 65536 at
// least (systems/npc.js).
export const WANTED_IN = 4;
export const WANTED_DROP = 22000;

// Where an item turns up, and how often while a quest wants it: [{ npc | node: kind, inN }],
// one in inN finds or kills, the likeliest first. The page tells you when it takes a search.
export function wantedOdds(content, item) {
  const out = [];
  content.nodeKinds.forEach((k, kind) => {
    if (!k || k.read) return;
    if (k.item === item) out.push({ node: kind, inN: 1 });
    else if (k.loot.length) { const w = k.loot.filter((l) => l[0] === item).reduce((a, l) => a + l[1], 0); if (w) out.push({ node: kind, inN: Math.max(1, Math.round(k.lootTotal / w)) }); }
    if (k.rareItem === item) out.push({ node: kind, inN: Math.min(k.rareIn, WANTED_IN) });
  });
  content.npcKinds.forEach((k, kind) => {
    const d = k?.drops?.find((x) => x.item === item);
    if (d) out.push({ npc: kind, inN: Math.max(1, Math.round(65536 / Math.max(d.chance, WANTED_DROP))) });
  });
  return out.sort((a, b) => a.inN - b.inN);
}

export function questWants(world, p, item) {
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    const step = stepOf(world, p, q);
    if ((step?.type === STEP.BRING || step?.type === STEP.HAVE) && step.item === item && countItem(world, p, item) < step.count) return true;
  }
  return false;
}

// Player p felled a creature of this kind: it counts toward any step asking for that.
export function questKill(world, ch, p, kind) {
  const P = world.players.cols;
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    const step = stepOf(world, p, q);
    if (step?.type !== STEP.KILL || step.npc !== kind) continue;
    const i = p * width(world) + q;
    if (++P.questN[i] >= step.count) advanceQuest(world, ch, p, q, world.tick);
    else tell(ch, p, questMessage(world, p, q));
  }
}

const centre = (at) => [at[0] * UNIT + UNIT / 2, at[1] * UNIT + UNIT / 2];
const from = (world, p, at) => { const P = world.players.cols, [x, y] = centre(at); return dist(P.x[p], P.y[p], x, y); };
const carries = (world, p, step) => step.takes.every(([item, n]) => countItem(world, p, item) >= n);

// Player p moved (or came into the world): a step asking them to go to a mark is done once
// they stand near enough to it (and carry what it takes), one asking them to go away from a
// mark once they are far enough, and a quest of their spirit begins at its place. (The
// opening's spot is the trial's, systems/trial.js.)
export function questMoved(world, ch, p, T) {
  const P = world.players.cols;
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    if (spiritReady(world, p, q) && from(world, p, quests[q].where) <= (world.content.opening?.near ?? 4 * UNIT)) { acceptQuest(world, ch, p, q, T); continue; }
    const step = stepOf(world, p, q);
    if (step?.type === STEP.SHIP) { if (P.ship[p]) advanceQuest(world, ch, p, q, T); continue; } // a ship had before the step was
    if (!step?.at) continue;
    if (step.type === STEP.GO && from(world, p, step.at) <= step.near && carries(world, p, step)) advanceQuest(world, ch, p, q, T);
    else if (step.type === STEP.AWAY && from(world, p, step.at) >= step.far) advanceQuest(world, ch, p, q, T);
    else if (step.type === STEP.USE && step.hold && P.questN[p * width(world) + q] && from(world, p, step.at) > step.near) {
      P.questN[p * width(world) + q] = 0; // walked off: use it again
      tell(ch, p, questMessage(world, p, q));
    }
  }
}

// Is p where a step to use an ability wants them, facing what it wants?
function usedRight(world, p, step) {
  if (step.at && from(world, p, step.at) > step.near) return false;
  if (step.away && from(world, p, step.away) < step.far) return false;
  if (step.face) {
    const P = world.players.cols, [x, y] = centre(step.face);
    const dx = x - P.x[p], dy = y - P.y[p], d = Math.hypot(dx, dy), f = Math.hypot(P.fx[p], P.fy[p]);
    if (d && (!f || (P.fx[p] * dx + P.fy[p] * dy) / (f * d) < FACE_COS)) return false;
  }
  return true;
}

// Player p used ability a (systems/class.js): a step that asks for it, and one it keeps up.
export function questUsed(world, ch, p, a, T) {
  const P = world.players.cols;
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    if (quests[q].cls !== P.cls[p]) continue;
    const step = stepOf(world, p, q);
    if (!step) continue;
    if (step.keep?.ability === a) P.questAt[p] = T;
    const i = p * width(world) + q;
    if (step.type !== STEP.USE || step.ability !== a || P.questN[i] || !usedRight(world, p, step)) continue;
    if (!step.hold) { advanceQuest(world, ch, p, q, T); continue; }
    P.questN[i] = 1; P.questAt[p] = T;
    keepBeat(world, p, T);
    tell(ch, p, questMessage(world, p, q));
  }
}

// A beat of p's lasting things (systems/class.js): a gap held long enough, a stone gone cold.
// True while a step still wants beats.
export function questBeat(world, ch, p, T) {
  const P = world.players.cols, beat = world.content.rules.beat;
  const quests = world.content.quests;
  let again = false;
  for (let q = 0; q < quests.length; q++) {
    const step = stepOf(world, p, q);
    const i = p * width(world) + q;
    if (!step || !(step.keep || (step.hold && P.questN[i]))) continue;
    if (!P.questAt[p] || P.questAt[p] > T) P.questAt[p] = T; // a save from before the column
    if (step.type === STEP.USE && step.hold && P.questN[i]) {
      if (step.at && from(world, p, step.at) > step.near) { P.questN[i] = 0; tell(ch, p, questMessage(world, p, q)); continue; }
      if (T - P.questAt[p] >= step.hold * beat) { advanceQuest(world, ch, p, q, T); again ||= P.beatAt[p] > T; continue; }
      again = true;
    }
    if (step.keep) {
      if (T - P.questAt[p] <= step.keep.every * beat) { again = true; continue; }
      // gone cold: what the step before gave is lost, and that step is to do again
      const before = quests[q].steps[P.quest[i] - 2];
      for (const [item, n] of before.gives) removeItems(world, ch, p, item, Math.min(n, countItem(world, p, item)));
      P.quest[i]--; P.questN[i] = 0;
      tell(ch, p, questMessage(world, p, q));
    }
  }
  return again;
}
