// Gathering: "use that node" walks you beside it and starts. An attempt every few ticks, a
// chance that grows with level, the node used up after a few successes and ready again at a
// stored tick. Nothing ticks down: "ready at 48210" is the whole state of a used-up node.

import { S, ACT, GOAL, NOTE } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { schedule, DUE, chunkOfPlayer, chunkKey } from '../world.js';
import { pathBeside, facingOf } from '../path.js';
import { roll, rand } from '../rng.js';
import { levelOf } from '../content.js';
import { startPath, stopHere } from './walk.js';
import { addItem, packFull } from './pack.js';

const WHAT_ROLL = 1, WHAT_RARE = 2;

export function nodeReady(world, n, tick) {
  return world.nodeReady[n] <= tick;
}

export function useNode(world, ch, p, n, tick) {
  const P = world.players.cols;
  const map = world.content.map;
  const kind = world.content.nodeKinds[map.nodes.kind[n]];
  const lvl = levelOf(world.content.levels, P.xp[p * world.players.fields.find((f) => f[0] === 'xp')[1] + kind.skill]);
  if (lvl < kind.level) { stopHere(world, ch, p); tell(ch, p, [S.NOTE, NOTE.LEVEL]); return; }
  const nx = map.nodes.x[n], ny = map.nodes.y[n];
  if (Math.max(Math.abs(P.x[p] - nx), Math.abs(P.y[p] - ny)) === 1) {
    stopHere(world, ch, p);
    begin(world, ch, p, n, tick);
    return;
  }
  const path = pathBeside(map, P.x[p], P.y[p], nx, ny, world.content.rules.maxPath);
  if (!path) { stopHere(world, ch, p); tell(ch, p, [S.NOTE, NOTE.CANNOT_REACH]); return; }
  startPath(world, ch, p, path, tick);
  P.goal[p] = GOAL.GATHER; P.goalX[p] = nx; P.goalY[p] = ny;
}

export function begin(world, ch, p, n, tick) {
  const P = world.players.cols;
  const map = world.content.map;
  const kind = world.content.nodeKinds[map.nodes.kind[n]];
  P.goal[p] = 0; P.goalX[p] = 0; P.goalY[p] = 0;
  P.facing[p] = facingOf(map.nodes.x[n] - P.x[p], map.nodes.y[n] - P.y[p]);
  if (!nodeReady(world, n, tick)) { tell(ch, p, [S.NOTE, NOTE.NOTHING_LEFT]); stopAct(world, ch, p); return; }
  if (packFull(world, p, kind.item)) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); stopAct(world, ch, p); return; }
  P.act[p] = ACT.GATHER;
  P.actTarget[p] = n;
  P.actSince[p] = tick;
  P.nextAt[p] = tick + kind.every;
  schedule(world, P.nextAt[p], DUE.PLAYER, p);
  emit(ch, chunkOfPlayer(world, p), [S.ACT, p, ACT.GATHER, n, tick, kind.every, P.facing[p]]);
}

export function stopAct(world, ch, p) {
  const P = world.players.cols;
  const was = P.act[p];
  P.act[p] = 0; P.actTarget[p] = 0; P.actSince[p] = 0;
  if (!P.pathLen[p]) P.nextAt[p] = 0;
  if (was) emit(ch, chunkOfPlayer(world, p), [S.ACT, p, 0, 0, 0, 0, P.facing[p]]);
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
    if (!addItem(world, ch, p, kind.item, 1)) { tell(ch, p, [S.NOTE, NOTE.PACK_FULL]); stopAct(world, ch, p); return; }
    if (kind.rareItem && rand(world.seed, tick, p, WHAT_RARE * 65536 + n) % kind.rareIn === 0) {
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
