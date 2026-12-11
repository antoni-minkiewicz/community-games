// Quests. Per player and quest, two numbers: the stage (0 not begun, s + 1 on step s,
// steps + 1 done) and a count for steps that count (creatures felled). Talking to a person
// is where most of it happens; the reply is a code, and the words are the client's (strings.json).
//
// What a person says, in this order:
//   1. a step of yours that is theirs: "talk to me" is done at once, "bring me" when you have it
//   2. a quest they give that you can begin: they offer it, and it has begun
//   3. a quest they gave you that is under way: a reminder
//   4. otherwise, small talk

import { S, NOTE, DIALOG, NPC_BASE } from '../kinds.js';
import { tell } from '../changes.js';
import { dist } from '../motion.js';
import { STEP } from '../content.js';
import { rand } from '../rng.js';
import { kindOf, npcAlive, listen } from './npc.js';
import { countItem, removeItems, give } from './pack.js';
import { addXp } from './fight.js';

const WHAT_CHAT = 40;

const width = (world) => Math.max(1, world.content.quests.length);
export const stageOf = (world, p, q) => world.players.cols.quest[p * width(world) + q];
const done = (world, p, q) => stageOf(world, p, q) > world.content.quests[q].steps.length;

export function questMessage(world, p, q) {
  const i = p * width(world) + q;
  return [S.QUEST, q, world.players.cols.quest[i], world.players.cols.questN[i]];
}

function reply(ch, p, who, what, q = -1, s = -1, line = 0) {
  tell(ch, p, [S.DIALOG, who, what, q, s, line]);
}

// On to the next step, or the end and the reward. Returns true when the quest is done.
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

export function talk(world, ch, p, who, tick) {
  const P = world.players.cols, N = world.npcs.cols;
  const n = Number.isInteger(who) ? who - NPC_BASE : -1;
  if (!npcAlive(world, n) || !kindOf(world, n).talk) { tell(ch, p, [S.NOTE, NOTE.BAD]); return; }
  if (dist(P.x[p], P.y[p], N.x[n], N.y[n]) > world.content.rules.talkReach) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return; }
  listen(world, ch, n, p, tick);
  const kind = world.content.spawns[n].kind;
  const quests = world.content.quests;

  for (let q = 0; q < quests.length; q++) {
    const st = stageOf(world, p, q);
    if (st < 1 || st > quests[q].steps.length) continue;
    const step = quests[q].steps[st - 1];
    if (step.npc !== kind || step.type === STEP.KILL) continue;
    if (step.type === STEP.BRING) {
      if (countItem(world, p, step.item) < step.count) { reply(ch, p, who, DIALOG.REMIND, q, st - 1); return; }
      removeItems(world, ch, p, step.item, step.count);
    }
    reply(ch, p, who, advanceQuest(world, ch, p, q, tick) ? DIALOG.DONE : DIALOG.STEP, q, st - 1);
    return;
  }
  const gives = kindOf(world, n).gives;
  // while the opening runs, nobody hands out other work
  const busy = quests.some((x, q) => x.auto && stageOf(world, p, q) >= 1 && !done(world, p, q));
  for (const q of gives) {
    if (busy || quests[q].auto || stageOf(world, p, q) !== 0) continue;
    if (quests[q].needs >= 0 && !done(world, p, quests[q].needs)) continue;
    advanceQuest(world, ch, p, q, tick);
    reply(ch, p, who, DIALOG.OFFER, q, 0);
    return;
  }
  for (const q of gives) {
    const st = stageOf(world, p, q);
    if (st >= 1 && st <= quests[q].steps.length) { reply(ch, p, who, DIALOG.REMIND, q, st - 1); return; }
  }
  reply(ch, p, who, DIALOG.CHAT, -1, -1, rand(world.seed, tick, p, WHAT_CHAT) & 0xffff);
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
