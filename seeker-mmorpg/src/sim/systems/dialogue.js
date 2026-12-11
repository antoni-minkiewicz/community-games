// Talking with the world's people. The host keeps the conversation: who you are talking to
// and where in their tree you are. The client is told a code (what kind of reply, which
// line, which answers it may offer); the words are the client's (strings.json).
//
// Speaking to someone, in this order:
//   1. a step of yours that is theirs: "talk to me" is done at once, "bring me" when you have it
//   2. a quest they give that you may begin: they offer it, and you take it on or not
//   3. a quest they gave you that is under way: a reminder
//   4. their tree, opened at its hub (or, with no tree, a line of small talk)
// After 1 to 3 the answers of the hub are offered too, so a conversation can always go on;
// but a quest taken on or finished ends the talk (what it brings is shown after, not in it).
//
// What they remember of you (flags) and what you carry decide which lines they say and which
// answers you have. An answer can change both.

import { S, NOTE, DIALOG, NPC_BASE } from '../kinds.js';
import { tell } from '../changes.js';
import { dist } from '../motion.js';
import { STEP } from '../content.js';
import { rand } from '../rng.js';
import { kindOf, npcAlive, listen } from './npc.js';
import { countItem, removeItems, give } from './pack.js';
import { addXp, skillLevel } from './fight.js';
import { stageOf, advanceQuest, acceptQuest, questToOffer } from './quest.js';

const WHAT_CHAT = 40;
const OFFERED = -2, NO_NODE = -1;

const flagWidth = (world) => Math.max(1, world.content.flags.length);
export const hasFlag = (world, p, f) => world.players.cols.flag[p * flagWidth(world) + f] === 1;

// Does every condition hold for player p?
export function holds(world, p, cond) {
  if (!cond) return true;
  for (const c of cond) {
    if (c.flag !== undefined) { if ((hasFlag(world, p, c.flag) ? 1 : 0) !== c.want) return false; }
    else if (c.quest !== undefined) { const st = stageOf(world, p, c.quest); if (st < c.lo || st > c.hi) return false; }
    else if (c.item !== undefined) { if (countItem(world, p, c.item) < c.count) return false; }
    else if (c.skill !== undefined) { if (skillLevel(world, p, c.skill) < c.level) return false; }
  }
  return true;
}

// Can it all happen? Only taking can fail.
function canDo(world, p, does) {
  return !does || does.take.every(([item, n]) => countItem(world, p, item) >= n);
}

function apply(world, ch, p, does, tick) {
  if (!does) return;
  const P = world.players.cols, w = flagWidth(world);
  for (const f of does.set) P.flag[p * w + f] = 1;
  for (const f of does.clear) P.flag[p * w + f] = 0;
  for (const [item, n] of does.take) removeItems(world, ch, p, item, n);
  for (const [item, n] of does.give) give(world, ch, p, item, n, tick);
  for (const [skill, n] of does.xp) addXp(world, ch, p, skill, n);
}

function setTalk(world, p, n, node, q = -1) {
  const P = world.players.cols;
  P.talkN[p] = n + 1; P.talkNode[p] = node + 1; P.talkQ[p] = q + 1;
}

export function endTalk(world, p) {
  const P = world.players.cols;
  P.talkN[p] = 0; P.talkNode[p] = 0; P.talkQ[p] = 0;
}

// The answers of a node that player p may give now, by their place in the node.
function answers(world, p, node) {
  const out = [];
  node.options.forEach((o, i) => { if (holds(world, p, o.cond) && canDo(world, p, o.does)) out.push(i); });
  return out;
}

// A reply, with the hub's answers after it (or only goodbye, if they have no tree).
function reply(world, ch, p, n, what, q = -1, s = -1, line = 0) {
  const tree = kindOf(world, n).tree;
  if (!tree) { endTalk(world, p); tell(ch, p, [S.DIALOG, NPC_BASE + n, what, q, s, line, NO_NODE]); return; }
  setTalk(world, p, n, tree.hub);
  tell(ch, p, [S.DIALOG, NPC_BASE + n, what, q, s, line, tree.hub, ...answers(world, p, tree.nodes[tree.hub])]);
}

// A last word: they say it and the talk is over.
function farewell(world, ch, p, n, what, q, s) {
  endTalk(world, p);
  tell(ch, p, [S.DIALOG, NPC_BASE + n, what, q, s, 0, NO_NODE]);
}

// Go to a node: they say the first of its lines that fits, and it happens.
function enter(world, ch, p, n, at, tick) {
  const node = kindOf(world, n).tree.nodes[at];
  let line = node.lines.findIndex((l) => holds(world, p, l.cond));
  if (line < 0) line = node.lines.length - 1;
  apply(world, ch, p, node.lines[line].does, tick);
  setTalk(world, p, n, at);
  tell(ch, p, [S.DIALOG, NPC_BASE + n, DIALOG.NODE, -1, -1, line, at, ...answers(world, p, node)]);
}

function reachable(world, ch, p, who) {
  const P = world.players.cols, N = world.npcs.cols;
  const n = Number.isInteger(who) ? who - NPC_BASE : -1;
  if (!npcAlive(world, n) || !kindOf(world, n).talk) { tell(ch, p, [S.NOTE, NOTE.BAD]); return -1; }
  if (dist(P.x[p], P.y[p], N.x[n], N.y[n]) > world.content.rules.talkReach) { tell(ch, p, [S.NOTE, NOTE.TOO_FAR]); return -1; }
  return n;
}

export function talk(world, ch, p, who, tick) {
  const n = reachable(world, ch, p, who);
  if (n < 0) return;
  listen(world, ch, n, p, tick);
  const kind = world.content.spawns[n].kind;
  const quests = world.content.quests;

  for (let q = 0; q < quests.length; q++) {
    const st = stageOf(world, p, q);
    if (st < 1 || st > quests[q].steps.length) continue;
    const step = quests[q].steps[st - 1];
    if (step.npc !== kind || step.type === STEP.KILL) continue;
    if (step.type === STEP.BRING) {
      if (countItem(world, p, step.item) < step.count) { reply(world, ch, p, n, DIALOG.REMIND, q, st - 1); return; }
      removeItems(world, ch, p, step.item, step.count);
    }
    if (advanceQuest(world, ch, p, q, tick)) farewell(world, ch, p, n, DIALOG.DONE, q, st - 1);
    else reply(world, ch, p, n, DIALOG.STEP, q, st - 1);
    return;
  }
  const offer = questToOffer(world, p, kind);
  if (offer >= 0) {
    setTalk(world, p, n, -1, offer);
    tell(ch, p, [S.DIALOG, who, DIALOG.OFFER, offer, 0, 0, OFFERED, 0, 1]);
    return;
  }
  for (const q of kindOf(world, n).gives) {
    const st = stageOf(world, p, q);
    if (st >= 1 && st <= quests[q].steps.length) { reply(world, ch, p, n, DIALOG.REMIND, q, st - 1); return; }
  }
  const tree = kindOf(world, n).tree;
  if (tree) { enter(world, ch, p, n, tree.hub, tick); return; }
  reply(world, ch, p, n, DIALOG.CHAT, -1, -1, rand(world.seed, tick, p, WHAT_CHAT) & 0xffff);
}

// An answer, by its place among the options of where the conversation is.
export function choose(world, ch, p, who, opt, tick) {
  const P = world.players.cols;
  const n = reachable(world, ch, p, who);
  if (n < 0) { endTalk(world, p); return; }
  if (P.talkN[p] !== n + 1 || !Number.isInteger(opt)) { tell(ch, p, [S.NOTE, NOTE.BAD]); return; }
  listen(world, ch, n, p, tick);

  if (P.talkQ[p]) {
    const q = P.talkQ[p] - 1;
    if (opt === 0 && questToOffer(world, p, world.content.spawns[n].kind) === q) {
      acceptQuest(world, ch, p, q, tick);
      farewell(world, ch, p, n, DIALOG.ACCEPT, q, 0);
    } else if (opt === 1) {
      reply(world, ch, p, n, DIALOG.DECLINE, q, 0);
    } else tell(ch, p, [S.NOTE, NOTE.BAD]);
    return;
  }
  const tree = kindOf(world, n).tree;
  const node = tree && P.talkNode[p] ? tree.nodes[P.talkNode[p] - 1] : null;
  const o = node?.options[opt];
  if (!o || !holds(world, p, o.cond) || !canDo(world, p, o.does)) { tell(ch, p, [S.NOTE, NOTE.BAD]); return; }
  apply(world, ch, p, o.does, tick);
  if (o.to >= 0) enter(world, ch, p, n, o.to, tick);
  else { endTalk(world, p); tell(ch, p, [S.DIALOG, who, DIALOG.END, -1, -1, 0, NO_NODE]); }
}
