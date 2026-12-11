// Quests. Per player and quest, two numbers: the stage (0 not begun, s + 1 on step s,
// steps + 1 done) and a count for steps that count (creatures felled). Talking to a person
// is where most of it happens (systems/dialogue.js); this is the bookkeeping.

import { S } from '../kinds.js';
import { tell } from '../changes.js';
import { STEP } from '../content.js';
import { dist, UNIT } from '../motion.js';
import { give, countItem } from './pack.js';
import { addXp } from './fight.js';
import { addClassXp } from './class.js';

const width = (world) => Math.max(1, world.content.quests.length);
export const stageOf = (world, p, q) => world.players.cols.quest[p * width(world) + q];
export const questDone = (world, p, q) => stageOf(world, p, q) > world.content.quests[q].steps.length;

export function questMessage(world, p, q) {
  const i = p * width(world) + q;
  return [S.QUEST, q, world.players.cols.quest[i], world.players.cols.questN[i]];
}

// On to the next step (from 0: the quest begins), or the end and the reward. True when done.
export function advanceQuest(world, ch, p, q, tick) {
  const P = world.players.cols;
  const i = p * width(world) + q;
  const quest = world.content.quests[q];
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
  // a step to carry something that is already in the pack is done as soon as it begins
  if (!finished) {
    const step = quest.steps[P.quest[i] - 1];
    if (step.type === STEP.HAVE && countItem(world, p, step.item) >= step.count) return advanceQuest(world, ch, p, q, tick);
  }
  return finished;
}

// Player p took the quest on: it begins, and the giver hands over what they hand over then.
export function acceptQuest(world, ch, p, q, tick) {
  for (const [item, amt] of world.content.quests[q].acceptItems) give(world, ch, p, item, amt, tick);
  advanceQuest(world, ch, p, q, tick);
}

// Something came into player p's pack: a step asking them to carry that much of it is done.
export function questHave(world, ch, p, item) {
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    const st = stageOf(world, p, q);
    if (st < 1 || st > quests[q].steps.length) continue;
    const step = quests[q].steps[st - 1];
    if (step.type === STEP.HAVE && step.item === item && countItem(world, p, item) >= step.count) advanceQuest(world, ch, p, q, world.tick);
  }
}

// A quest this person gives that the player may begin now, or -1.
export function questToOffer(world, p, kind) {
  const quests = world.content.quests;
  // while the opening runs, nobody hands out other work
  const busy = quests.some((x, q) => x.auto && stageOf(world, p, q) >= 1 && !questDone(world, p, q));
  if (busy) return -1;
  for (const q of world.content.npcKinds[kind].gives) {
    if (quests[q].auto || stageOf(world, p, q) !== 0) continue;
    if (quests[q].needs >= 0 && !questDone(world, p, quests[q].needs)) continue;
    return q;
  }
  return -1;
}

// Player p felled a creature of this kind: it counts toward any step asking for that.
export function questKill(world, ch, p, kind) {
  const P = world.players.cols;
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    const st = stageOf(world, p, q);
    if (st < 1 || st > quests[q].steps.length) continue;
    const step = quests[q].steps[st - 1];
    if (step.type !== STEP.KILL || step.npc !== kind) continue;
    const i = p * width(world) + q;
    if (++P.questN[i] >= step.count) advanceQuest(world, ch, p, q, world.tick);
    else tell(ch, p, questMessage(world, p, q));
  }
}

// Player p moved (or came into the world): a step asking them to go to a mark is done once
// they stand near enough to it. (The opening's spot is the trial's, systems/trial.js.)
export function questMoved(world, ch, p, T) {
  const P = world.players.cols;
  const quests = world.content.quests;
  for (let q = 0; q < quests.length; q++) {
    const st = stageOf(world, p, q);
    if (st < 1 || st > quests[q].steps.length) continue;
    const step = quests[q].steps[st - 1];
    if (step.type !== STEP.GO || !step.at) continue;
    if (dist(P.x[p], P.y[p], step.at[0] * UNIT + UNIT / 2, step.at[1] * UNIT + UNIT / 2) <= step.near) advanceQuest(world, ch, p, q, T);
  }
}
