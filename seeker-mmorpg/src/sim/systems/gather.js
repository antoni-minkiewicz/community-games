// Gathering: "use that node" starts if you stand within reach of it. Moving ends it. An attempt every few ticks, a
// chance that grows with level, the node used up after a few successes and ready again at a
// stored tick. Nothing ticks down: "ready at 48210" is the whole state of a used-up node.

import { S, ACT, GOAL, NOTE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { schedule, DUE, chunkOfPlayer, chunkKey } from '../world.js';
import { norm, UNIT } from '../motion.js';
import { roll, rand } from '../rng.js';
import { levelOf } from '../content.js';
import { inReach, motionOf, moving, STANDING, STOPPING } from './move.js';
import { addItem, packFull } from './pack.js';
import { questWants } from './quest.js';

// A rare find a quest of yours asks for: one in this many at most.
const WANTED_IN = 4;

const WHAT_ROLL = 1, WHAT_RARE = 2, WHAT_LOOT = 3;

// What one success gives: the node's item, or a pick from its loot list by weight.
function yieldOf(world, kind, p, n, tick) {
  if (!kind.loot.length) return kind.item;
  let r = rand(world.seed, tick, p, WHAT_LOOT * 65536 + n) % kind.lootTotal;
  for (const [item, w] of kind.loot) { if (r < w) return item; r -= w; }
  return kind.loot[0][0];
}

export function nodeReady(world, n, tick) {
  return world.nodeReady[n] <= tick;
}

export function useNode(world, ch, p, n, tick) {
  const P = world.players.cols;
  const map = world.content.map;
  const kind = world.content.nodeKinds[map.nodes.kind[n]];
  if (kind.read) return; // a thing to read: the page shows its words, there is nothing to take
  const lvl = levelOf(world.content.levels, P.xp[p * world.players.fields.find((f) => f[0] === 'xp')[1] + kind.skill]);
  if (lvl < kind.level) { tell(ch, p, [S.NOTE, NOTE.LEVEL]); return; }
  const how = motionOf(P, p);
  // still walking the last steps to where they stopped: it waits until they are there
  if (how === STOPPING) { P.goal[p] = GOAL.GATHER; P.goalT[p] = n; return; }
  if (how !== STANDING || !nodeInReach(world, p, n)) { tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return; }
  begin(world, ch, p, n, tick);
}

export function nodeInReach(world, p, n) {
  const map = world.content.map;
  return inReach(world, p, map.nodes.x[n] * UNIT + UNIT / 2, map.nodes.y[n] * UNIT + UNIT / 2);
}

export function begin(world, ch, p, n, tick) {
  const P = world.players.cols;
  const map = world.content.map;
  const kind = world.content.nodeKinds[map.nodes.kind[n]];
  P.goal[p] = 0; P.goalT[p] = 0;
  const f = norm(map.nodes.x[n] * UNIT + UNIT / 2 - P.x[p], map.nodes.y[n] * UNIT + UNIT / 2 - P.y[p]);
  if (f[0] || f[1]) { P.fx[p] = f[0]; P.fy[p] = f[1]; }
  if (!nodeReady(world, n, tick)) { tell(ch, p, [S.NOTE, NOTE.NOTHING_LEFT]); stopAct(world, ch, p); return; }
  if (packFull(world, p, kind.item)) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); stopAct(world, ch, p); return; }
  P.act[p] = ACT.GATHER;
  P.actTarget[p] = n;
  P.actSince[p] = tick;
  P.nextAt[p] = tick + kind.every;
  schedule(world, P.nextAt[p], DUE.PLAYER, p);
  emit(ch, chunkOfPlayer(world, p), [S.ACT, p, ACT.GATHER, n, tick, kind.every]);
}

export function stopAct(world, ch, p) {
  const P = world.players.cols;
  const was = P.act[p];
  P.act[p] = 0; P.actTarget[p] = 0; P.actSince[p] = 0;
  if (!moving(P, p)) P.nextAt[p] = 0;
  if (was) emit(ch, chunkOfPlayer(world, p), [S.ACT, p, 0, 0, 0, 0]);
}

export function attempt(world, ch, p, tick) {
  const P = world.players.cols;
  const n = P.actTarget[p];
  const map = world.content.map;
  const kind = world.content.nodeKinds[map.nodes.kind[n]];
  if (!nodeReady(world, n, tick)) { stopAct(world, ch, p); return; }
  const xpW = world.players.fields.find((f) => f[0] === 'xp')[1];
  const xi = p * xpW + kind.skill;
  const lvl = levelOf(world.content.levels, P.xp[xi]);
  const chance = Math.min(62000, kind.chance + kind.chancePerLevel * (lvl - 1));
  if (roll(world.seed, tick, p, WHAT_ROLL * 65536 + n, chance)) {
    if (!addItem(world, ch, p, yieldOf(world, kind, p, n, tick), 1)) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); stopAct(world, ch, p); return; }
    const rareIn = kind.rareItem && questWants(world, p, kind.rareItem) ? Math.min(kind.rareIn, WANTED_IN) : kind.rareIn;
    if (kind.rareItem && rand(world.seed, tick, p, WHAT_RARE * 65536 + n) % rareIn === 0) {
      if (!addItem(world, ch, p, kind.rareItem, 1)) tell(ch, p, [S.NOTE, NOTE.PACK_FULL]);
    }
    P.xp[xi] += kind.xp;
    tell(ch, p, [S.XP, kind.skill, P.xp[xi]]);
    const left = (world.nodeLeft[n] || kind.uses) - 1;
    if (left <= 0) {
      world.nodeLeft[n] = 0;
      world.nodeReady[n] = tick + kind.respawn;
      emit(ch, chunkKey(world.content, 0, map.nodes.x[n], map.nodes.y[n]), [S.NODE, n, world.nodeReady[n]]);
      stopAct(world, ch, p);
      return;
    }
    world.nodeLeft[n] = left;
    if (packFull(world, p, kind.item)) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); stopAct(world, ch, p); return; }
  }
  P.nextAt[p] = tick + kind.every;
  schedule(world, P.nextAt[p], DUE.PLAYER, p);
}
