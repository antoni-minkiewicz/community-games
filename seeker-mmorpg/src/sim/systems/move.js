// Moving: the player's own page moves them at once and says where it is and which way it is
// heading whenever that changes. The host does not jump there. It walks the character to that
// point at walking speed and then holds the heading, so it follows a moment behind and nobody
// can go faster than the rules allow. On the wire a run of any length is one message.

import { S } from '../kinds.js';
import { emit, tell } from '../changes.js';
import { schedule, DUE, chunkOfPlayer, indexPlayer, unindexPlayer } from '../world.js';
import { advance, norm, hits, dist, GAVE_UP, RESTING, SHIFT } from '../motion.js';
import { stopAct } from './gather.js';

const m = { x: 0, y: 0, fx: 0, fy: 0, hx: 0, hy: 0, wOn: 0, wx: 0, wy: 0 };

export function moving(P, p) {
  return P.wOn[p] !== 0 || P.hx[p] !== 0 || P.hy[p] !== 0;
}

// [who, tick, place, level, x, y, heading x, heading y, has a point, point x, point y]:
// the state before that tick's movement. Run advance() from it and you are where the host is.
export function moveMessage(world, p, tick) {
  const P = world.players.cols;
  return [S.MOVE, p, tick, P.place[p], P.level[p], P.x[p], P.y[p], P.hx[p], P.hy[p], P.wOn[p], P.wx[p], P.wy[p]];
}

function clearGoal(P, p) { P.goal[p] = 0; P.goalT[p] = 0; }

function still(P, p) {
  P.hx[p] = 0; P.hy[p] = 0; P.wOn[p] = 0; P.wx[p] = 0; P.wy[p] = 0;
}

// Stop where they stand and tell the watchers. The player is told too, so their page puts
// them where the host has them.
export function halt(world, ch, p, tick) {
  const P = world.players.cols;
  const was = moving(P, p);
  still(P, p);
  clearGoal(P, p);
  if (!P.act[p]) P.nextAt[p] = 0;
  if (was) emit(ch, chunkOfPlayer(world, p), moveMessage(world, p, tick));
  tell(ch, p, [S.FIX, P.x[p], P.y[p]]);
}

// Leaving: no news, the leave message says it all.
export function forgetMotion(world, p) {
  const P = world.players.cols;
  still(P, p);
  clearGoal(P, p);
}

// "I am at (x, y), heading (hx, hy)", (0, 0) for standing. Refused if the point is not near
// where the host has them, or is inside something.
export function go(world, ch, p, x, y, hx, hy, tick) {
  const P = world.players.cols;
  const rules = world.content.rules;
  const dx = x - P.x[p], dy = y - P.y[p];
  if (Math.abs(dx) > rules.moveSlack || Math.abs(dy) > rules.moveSlack || dx * dx + dy * dy > rules.moveSlack * rules.moveSlack
    || hits(world.content.map.swim, x, y, rules.radius)) {
    halt(world, ch, p, tick);
    return false;
  }
  stopAct(world, ch, p);
  clearGoal(P, p);
  const [nx, ny] = norm(hx, hy);
  P.hx[p] = nx; P.hy[p] = ny;
  if (dx || dy) {
    P.wOn[p] = 1; P.wx[p] = x; P.wy[p] = y;
    if (dx * dx + dy * dy > 256) { const f = norm(dx, dy); P.fx[p] = f[0]; P.fy[p] = f[1]; }
  } else {
    P.wOn[p] = 0; P.wx[p] = 0; P.wy[p] = 0;
    if (nx || ny) { P.fx[p] = nx; P.fy[p] = ny; }
  }
  if (moving(P, p)) {
    P.nextAt[p] = tick;
    schedule(world, tick, DUE.PLAYER, p);
  } else P.nextAt[p] = 0;
  emit(ch, chunkOfPlayer(world, p), moveMessage(world, p, tick));
  return true;
}

// Called each tick for a player in motion. Returns true when they have just come to rest.
export function stepMover(world, ch, p, tick) {
  const P = world.players.cols;
  const rules = world.content.rules;
  m.x = P.x[p]; m.y = P.y[p]; m.fx = P.fx[p]; m.fy = P.fy[p];
  m.hx = P.hx[p]; m.hy = P.hy[p]; m.wOn = P.wOn[p]; m.wx = P.wx[p]; m.wy = P.wy[p];
  const before = chunkOfPlayer(world, p);
  const map = world.content.map;
  const speed = map.wetAt(m.x >> SHIFT, m.y >> SHIFT) ? rules.swimSpeed : rules.speed;
  const out = advance(map.swim, speed, rules.radius, m);
  P.x[p] = m.x; P.y[p] = m.y; P.fx[p] = m.fx; P.fy[p] = m.fy;
  P.hx[p] = m.hx; P.hy[p] = m.hy; P.wOn[p] = m.wOn; P.wx[p] = m.wx; P.wy[p] = m.wy;
  const after = chunkOfPlayer(world, p);
  if (before !== after) {
    unindexPlayer(world, p, before);
    indexPlayer(world, p, after);
    ch.moved.push(p, before, after);
    ch.any = true;
  }
  if (out & GAVE_UP) { clearGoal(P, p); tell(ch, p, [S.FIX, P.x[p], P.y[p]]); }
  if (out & RESTING) { P.nextAt[p] = 0; return true; }
  P.nextAt[p] = tick + 1;
  schedule(world, tick + 1, DUE.PLAYER, p);
  return false;
}

// Is the player close enough to (x, y) to use what is there?
export function inReach(world, p, x, y) {
  const P = world.players.cols;
  return dist(P.x[p], P.y[p], x, y) <= world.content.rules.reach;
}

// Standing, or walking the last steps to where they stopped (then what they asked for waits).
export const STANDING = 0, STOPPING = 1, RUNNING = 2;
export function motionOf(P, p) {
  if (P.hx[p] || P.hy[p]) return RUNNING;
  return P.wOn[p] ? STOPPING : STANDING;
}
