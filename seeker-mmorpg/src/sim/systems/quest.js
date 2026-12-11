// Quests. Per player and quest, two numbers: the stage (0 not begun, s + 1 on step s,
// steps + 1 done) and a count for steps that count (creatures felled). Talking to a person
// is where most of it happens (systems/dialogue.js); this is the bookkeeping.

import { S } from '../kinds.js';
import { tell } from '../changes.js';
import { STEP } from '../content.js';
import { give } from './pack.js';
import { addXp } from './fight.js';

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
  }
  tell(ch, p, questMessage(world, p, q));
  return finished;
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
