// The world: content, the tick, the seed, and a few tables. Only the tables, the tick and the
// seed are the truth. Everything else here (who stands in which chunk, what is due when) is
// derived and rebuilt on load.

import { createTable, addRow, rows, hashTable, hashInt, copyTable } from './table.js';
import { walkable } from './map.js';
import { nearestInArea } from './path.js';

export const PATH_MAX = 128;
export const PATH_W = (PATH_MAX + 1) * 2; // numbers per player in the path field

export function playerFields(content) {
  return [
    ['here'], // 1 while the character is in the world
    ['place'], ['x'], ['y'], ['level'], ['rides'], ['facing'],
    ['pathLen'], ['pathPos'], ['pathStart'], ['tpt'], ['path', PATH_W],
    ['goal'], ['goalX'], ['goalY'],
    ['act'], ['actTarget'], ['actSince'],
    ['nextAt'], // the tick something is next due for this player, 0 for nothing
    ['xp', Math.max(1, content.skills.length)],
    ['packItem', content.rules.packSlots], ['packAmt', content.rules.packSlots],
  ];
}

export const GROUND_FIELDS = [['place'], ['x'], ['y'], ['level'], ['item'], ['amt'], ['goneAt']];

export function createWorld(content, seed = 1) {
  const n = content.map.nodes.x.length;
  const world = {
    content,
    seed: seed | 0,
    tick: 1,
    players: createTable(playerFields(content), 8),
    keys: [], // row -> the character's key (a name for the save)
    names: [], // row -> the name shown to others
    ground: createTable(GROUND_FIELDS, 16),
    nodeReady: new Int32Array(n), // tick the node is ready again, 0 if it is
    nodeLeft: new Int32Array(n), // successes left before it is used up, 0 meaning "full"
    // derived
    due: new Map(),
    inChunk: new Map(),
    playerByKey: new Map(),
  };
  return world;
}

export function chunkKey(content, place, x, y) {
  const c = content.rules.chunk;
  return place * 65536 + ((y / c) | 0) * 256 + ((x / c) | 0);
}

export function chunkOfPlayer(world, p) {
  const P = world.players.cols;
  return chunkKey(world.content, P.place[p], P.x[p], P.y[p]);
}

export function schedule(world, tick, kind, id) {
  let list = world.due.get(tick);
  if (!list) world.due.set(tick, (list = []));
  list.push(kind, id);
}

export const DUE = { PLAYER: 1, GROUND: 2 };

// Rebuild everything derived from the tables. Run after a load.
export function rebuild(world) {
  world.due.clear();
  world.inChunk.clear();
  world.playerByKey.clear();
  const P = world.players.cols;
  for (const p of rows(world.players)) {
    world.playerByKey.set(world.keys[p], p);
    if (P.here[p]) indexPlayer(world, p, chunkOfPlayer(world, p));
    if (P.nextAt[p]) schedule(world, P.nextAt[p], DUE.PLAYER, p);
  }
  const G = world.ground.cols;
  for (const g of rows(world.ground)) schedule(world, G.goneAt[g], DUE.GROUND, g);
}

export function indexPlayer(world, p, key) {
  let set = world.inChunk.get(key);
  if (!set) world.inChunk.set(key, (set = new Set()));
  set.add(p);
}

export function unindexPlayer(world, p, key) {
  const set = world.inChunk.get(key);
  if (set) { set.delete(p); if (!set.size) world.inChunk.delete(key); }
}

// A character comes into the world: made if new, placed where they were if not.
export function addPlayer(world, key) {
  let p = world.playerByKey.get(key);
  if (p === undefined) {
    p = addRow(world.players);
    world.keys[p] = key;
    world.playerByKey.set(key, p);
    const [sx, sy] = world.content.rules.start;
    const P = world.players.cols;
    P.x[p] = sx; P.y[p] = sy; P.facing[p] = 2;
  }
  return p;
}

// After a load: anyone standing where the map no longer lets them stand is moved to the
// nearest free tile.
export function settle(world) {
  const map = world.content.map;
  const P = world.players.cols;
  for (const p of rows(world.players)) {
    if (walkable(map, P.x[p], P.y[p])) continue;
    const [sx, sy] = world.content.rules.start;
    const label = map.label[sy * map.w + sx];
    const near = nearestInArea(map, label, P.x[p], P.y[p], 48) || [sx, sy];
    P.x[p] = near[0]; P.y[p] = near[1];
    P.pathLen[p] = 0; P.pathPos[p] = 0; P.goal[p] = 0; P.act[p] = 0; P.nextAt[p] = 0;
  }
}

export function hashWorld(world) {
  let h = hashInt(0x811c9dc5, world.seed);
  h = hashInt(h, world.tick);
  h = hashTable(world.players, h);
  h = hashTable(world.ground, h);
  // a node whose ready tick has passed is the same as one never used
  for (let n = 0; n < world.nodeReady.length; n++) {
    h = hashInt(h, world.nodeReady[n] > world.tick ? world.nodeReady[n] : 0);
    h = hashInt(h, world.nodeLeft[n]);
  }
  return h >>> 0;
}

export function copyWorld(world) {
  const c = {
    ...world,
    players: copyTable(world.players),
    keys: world.keys.slice(),
    names: world.names.slice(),
    ground: copyTable(world.ground),
    nodeReady: world.nodeReady.slice(),
    nodeLeft: world.nodeLeft.slice(),
    due: new Map(), inChunk: new Map(), playerByKey: new Map(),
  };
  rebuild(c);
  return c;
}
