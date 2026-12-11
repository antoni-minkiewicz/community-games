// Walking: a path is stored once with its starting tick, and the walker is moved one tile at
// a time when each tile is due. On the wire the whole walk is one message.

import { S } from '../kinds.js';
import { emit } from '../changes.js';
import { schedule, DUE, chunkOfPlayer, indexPlayer, unindexPlayer, PATH_W } from '../world.js';
import { facingOf } from '../path.js';

// path: [x0, y0, x1, y1, ...] starting where the player stands.
export function startPath(world, ch, p, path, tick) {
  const P = world.players.cols;
  const W = PATH_W;
  const n = path.length >> 1;
  P.tpt[p] = world.content.rules.ticksPerTile;
  P.act[p] = 0;
  P.actTarget[p] = 0;
  P.actSince[p] = 0;
  if (n < 2) { stopHere(world, ch, p); return false; }
  P.pathStart[p] = tick;
  P.pathPos[p] = 0;
  P.pathLen[p] = n;
  for (let i = 0; i < path.length; i++) P.path[p * W + i] = path[i];
  P.nextAt[p] = tick + P.tpt[p];
  schedule(world, P.nextAt[p], DUE.PLAYER, p);
  emit(ch, chunkOfPlayer(world, p), pathMessage(world, p));
  return true;
}

export function pathMessage(world, p) {
  const P = world.players.cols;
  const W = PATH_W;
  const n = P.pathLen[p];
  const msg = [S.PATH, p, P.pathStart[p], P.tpt[p], P.place[p], P.level[p]];
  for (let i = 0; i < n * 2; i++) msg.push(P.path[p * W + i]);
  return msg;
}

// Called when the next tile is due. Returns true when the walk has just ended.
export function stepWalker(world, ch, p, tick) {
  const P = world.players.cols;
  const W = PATH_W;
  const i = ++P.pathPos[p];
  const nx = P.path[p * W + i * 2], ny = P.path[p * W + i * 2 + 1];
  const before = chunkOfPlayer(world, p);
  P.facing[p] = facingOf(nx - P.x[p], ny - P.y[p]);
  P.x[p] = nx; P.y[p] = ny;
  const after = chunkOfPlayer(world, p);
  if (before !== after) {
    unindexPlayer(world, p, before);
    indexPlayer(world, p, after);
    ch.moved.push(p, before, after);
    ch.any = true;
  }
  if (i < P.pathLen[p] - 1) {
    P.nextAt[p] = tick + P.tpt[p];
    schedule(world, P.nextAt[p], DUE.PLAYER, p);
    return false;
  }
  clearPath(world, p);
  return true;
}

export function clearPath(world, p) {
  const P = world.players.cols;
  P.pathLen[p] = 0; P.pathPos[p] = 0; P.pathStart[p] = 0; P.tpt[p] = 0;
  P.nextAt[p] = 0;
  const W = PATH_W;
  P.path.fill(0, p * W, p * W + W);
}

// Stop where they stand, telling watchers (used when a walk is cut short without a new one).
export function stopHere(world, ch, p) {
  const P = world.players.cols;
  const walking = P.pathLen[p] > 0;
  clearPath(world, p);
  P.goal[p] = 0; P.goalX[p] = 0; P.goalY[p] = 0;
  if (walking) emit(ch, chunkOfPlayer(world, p), [S.STOP, p, P.place[p], P.x[p], P.y[p], P.level[p], P.facing[p]]);
}
