// The world: content, the tick, the seed, and a few tables. Only the tables, the tick and the
// seed are the truth. Everything else here (who stands in which chunk, what is due when) is
// derived and rebuilt on load.

import { copySeen } from './seen.js';
import { createTable, addRow, rows, hashTable, hashInt, copyTable } from './table.js';
import { nearestInArea } from './path.js';
import { hits, UNIT, SHIFT, HEAD } from './motion.js';
import { NPC, WEAR_PLACES } from './kinds.js';
import { giveKit } from './systems/pack.js';

export function playerFields(content) {
  return [
    ['here'], // 1 while the character is in the world
    ['place'], ['x'], ['y'], ['level'], ['rides'], // x and y in 1/256 of a tile
    ['fx'], ['fy'], // which way they face, as a heading
    ['hx'], ['hy'], // the heading they hold, 0 0 for none
    ['wOn'], ['wx'], ['wy'], // a point to go to first
    ['goal'], ['goalT'], // what to do on coming to rest, and to what
    ['act'], ['actTarget'], ['actSince'],
    ['nextAt'], // the tick something is next due for this player, 0 for nothing
    ['xp', Math.max(1, content.skills.length)],
    ['packItem', content.rules.slots], ['packAmt', content.rules.slots], // the backpack, then the pockets
    ['worn', WEAR_PLACES.length], // per place on the body (WEAR): the item worn or held there
    ['hurt'], // health lost: 0 is whole, so a new character and an old save start well
    ['healAt'], // the tick the next point of health comes back, 0 for none due
    ['quest', Math.max(1, content.quests.length)], // per quest: 0 not begun, s + 1 on step s, steps + 1 done
    ['questN', Math.max(1, content.quests.length)], // per quest: how far into a step that counts
    ['questAt'], // the tick the step being held or kept up last began or was kept (systems/quest.js)
    // the ship (systems/ship.js): 0 for none, else the design flown + 1; the designs built,
    // a bit each; where it stands and which way it faces; how worn each of its parts is
    // (content.js, PARTS: nose, left, right, engine); its upgrades;
    // where its owner is (SHIP_STATE: 2 aboard, 3 flying); the tick it took off
    ['ship'], ['shipOwn'], ['sx'], ['sy'], ['sfx'], ['sfy'], ['wear', 4], ['shipUp', 3], ['aboard'], ['flewAt'],
    // the class (systems/class.js): which spirit (index + 1), bonded to it yet, class experience
    ['cls'], ['bonded'], ['cxp'],
    // Bond spent and Heat made, each with the tick it was last set: what has come back or cooled
    // since is worked out from the beats gone by, so nothing ticks while nothing happens
    ['bondLost'], ['bondAt'], ['heat'], ['heatAt'], ['heatLock'],
    ['ready', Math.max(1, content.abilityMax || 1)], // per ability: the tick it may be used again
    ['castAt'], // the tick of the last ability that took a beat
    ['queued'], ['queuedWho'], // an ability (index + 1) waiting for the next beat of a fight, and on whom
    ['shield'], ['shieldUntil'], ['braceUntil'], ['braceBond'], ['coverUntil'], ['cover'], ['rootUntil'], ['planted'], ['sureUntil'],
    ['dotN'], ['dotUntil'], ['dotAmt'], // Omen: on which creature (+ 1), until when, how much a beat (in 1/1000)
    ['lampX'], ['lampY'], ['lampUntil'], ['lampAmt'],
    ['censerX'], ['censerY'], ['censerUntil'],
    ['poisonUntil'],
    // the trial (systems/trial.js): whose (class + 1) while one runs, the wave, the tick the next
    // wave wakes (0 while one is on), the tide's end
    ['trial'], ['wave'], ['waveAt'], ['tideUntil'], ['tideAmt'],
    ['beatAt'], // the tick of this player's next beat of lasting things (Omen, the lamp, poison, the trial)
    ['flag', Math.max(1, content.flags.length)], // per flag: 1 if the world's people remember it of you
    ['camp'], // the camp last rested at (systems/camp.js), its index + 1: where they wake. 0: the start
    // the conversation open now: with whom (npc + 1), at which node of their tree (+ 1), or
    // which quest they offered (+ 1). Not saved: a loaded character is talking to nobody.
    ['talkN'], ['talkNode'], ['talkQ'],
  ];
}

// One row per spawn in the content, for life: row n is spawn n. Home is in the content, so
// only where it is now and what it is doing are kept.
export const NPC_FIELDS = [
  ['x'], ['y'], ['fx'], ['fy'], ['wOn'], ['wx'], ['wy'],
  ['hurt'], // health lost
  ['state'], // NPC in kinds.js
  ['target'], // the player it is fighting, + 1 (0: nobody)
  ['nextAt'], // the tick it next does something
  ['swingAt'], // the tick it may next strike
  // what abilities left on it, each until a tick (systems/class.js)
  ['soakUntil'], ['markUntil'], ['weakUntil'], ['foreseeBy'], ['foreseeUntil'],
  ['greetAt'], // the tick it may next greet someone passing
  ['chat'], ['chatLine'], ['chatWith'], // an exchange it leads (+ 1), the line it is on, with whom (+ 1)
  ['blows'], ['heavyAt'], // a heavy blow (npc.js): blows struck since the last, and the tick one being wound up lands
  ['dived'], // it has gone under once this life (npc.js), 1
  ['diedAt'], // the tick it last fell (npc.js: how long it may wait to come back)
];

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
    npcs: createTable(NPC_FIELDS, Math.max(1, content.spawns.length)),
    nodeReady: new Int32Array(n), // tick the node is ready again, 0 if it is
    nodeLeft: new Int32Array(n), // successes left before it is used up, 0 meaning "full"
    // derived
    due: new Map(),
    inChunk: new Map(),
    playerByKey: new Map(),
    jumpedAt: new Map(), // row -> the tick of the last hop (not saved: only for the picture)
    seen: [], // row -> what that character has seen of the map (seen.js), saved with them
    npcInChunk: new Map(),
  };
  spawnAll(world);
  return world;
}

// Everyone the content says lives here, at home, each starting to think on a different tick.
function spawnAll(world) {
  const N = world.npcs.cols;
  world.content.spawns.forEach((sp, i) => {
    const n = addRow(world.npcs);
    if (sp.trial) { // asleep until its trial wakes it
      N.x[n] = sp.x * UNIT + UNIT / 2; N.y[n] = sp.y * UNIT + UNIT / 2; N.fy[n] = HEAD; N.state[n] = NPC.DEAD;
      return;
    }
    N.x[n] = sp.x * UNIT + UNIT / 2; N.y[n] = sp.y * UNIT + UNIT / 2; N.fy[n] = HEAD;
    N.nextAt[n] = 2 + (i * 7) % 40;
    schedule(world, N.nextAt[n], DUE.NPC, n);
    indexNpc(world, n, chunkOfNpc(world, n));
  });
}

export function npcHome(world, n) {
  const sp = world.content.spawns[n];
  return [sp.x * UNIT + UNIT / 2, sp.y * UNIT + UNIT / 2];
}

export function chunkOfNpc(world, n) {
  const N = world.npcs.cols;
  return chunkKeyAt(world.content, 0, N.x[n], N.y[n]);
}

export function indexNpc(world, n, key) {
  let set = world.npcInChunk.get(key);
  if (!set) world.npcInChunk.set(key, (set = new Set()));
  set.add(n);
}

export function unindexNpc(world, n, key) {
  const set = world.npcInChunk.get(key);
  if (set) { set.delete(n); if (!set.size) world.npcInChunk.delete(key); }
}

// The chunk of a tile, and of a position in units.
export function chunkKey(content, place, x, y) {
  const c = content.rules.chunk;
  return place * 65536 + ((y / c) | 0) * 256 + ((x / c) | 0);
}

export function chunkKeyAt(content, place, x, y) {
  return chunkKey(content, place, x >> SHIFT, y >> SHIFT);
}

export function chunkOfPlayer(world, p) {
  const P = world.players.cols;
  return chunkKeyAt(world.content, P.place[p], P.x[p], P.y[p]);
}

export function schedule(world, tick, kind, id) {
  let list = world.due.get(tick);
  if (!list) world.due.set(tick, (list = []));
  list.push(kind, id);
}

export const DUE = { PLAYER: 1, GROUND: 2, NPC: 3, HEAL: 4, BEAT: 5 };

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
    if (P.healAt[p]) schedule(world, P.healAt[p], DUE.HEAL, p);
    if (P.beatAt[p]) schedule(world, P.beatAt[p], DUE.BEAT, p);
  }
  world.npcInChunk.clear();
  const N = world.npcs.cols;
  for (const n of rows(world.npcs)) {
    if (N.state[n] !== NPC.DEAD) indexNpc(world, n, chunkOfNpc(world, n));
    if (N.nextAt[n]) schedule(world, N.nextAt[n], DUE.NPC, n);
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
    world.seen[p] = null;
    const [sx, sy] = world.content.rules.start;
    const P = world.players.cols;
    P.x[p] = sx * UNIT + UNIT / 2; P.y[p] = sy * UNIT + UNIT / 2; P.fy[p] = HEAD;
    giveKit(world, p);
  }
  return p;
}

// After a load: anyone standing where the map no longer lets them stand is moved to the
// middle of the nearest free tile.
export function settle(world) {
  const map = world.content.map;
  const P = world.players.cols;
  for (const p of rows(world.players)) {
    if (!hits(map.swim, P.x[p], P.y[p], world.content.rules.radius)) continue;
    const [sx, sy] = world.content.rules.start;
    const label = map.areaAt(sx, sy);
    const near = nearestInArea(map, label, P.x[p] >> SHIFT, P.y[p] >> SHIFT, 48) || [sx, sy];
    P.x[p] = near[0] * UNIT + UNIT / 2; P.y[p] = near[1] * UNIT + UNIT / 2;
    P.hx[p] = 0; P.hy[p] = 0; P.wOn[p] = 0; P.wx[p] = 0; P.wy[p] = 0;
    P.goal[p] = 0; P.goalT[p] = 0; P.act[p] = 0; P.actTarget[p] = 0; P.actSince[p] = 0; P.nextAt[p] = 0;
  }
  // the same for the people and creatures: home, and start again
  const N = world.npcs.cols;
  for (const n of rows(world.npcs)) {
    const [hx, hy] = npcHome(world, n);
    // at home is where it was made to stand (and on the land, a home far off is left unmade)
    if ((N.x[n] === hx && N.y[n] === hy) || !hits(map, N.x[n], N.y[n], world.content.rules.radius)) continue;
    [N.x[n], N.y[n]] = [hx, hy];
    N.wOn[n] = 0; N.wx[n] = 0; N.wy[n] = 0; N.state[n] = N.state[n] === NPC.DEAD ? NPC.DEAD : NPC.IDLE; N.target[n] = 0;
  }
}

export function hashWorld(world) {
  let h = hashInt(0x811c9dc5, world.seed);
  h = hashInt(h, world.tick);
  h = hashTable(world.players, h);
  h = hashTable(world.ground, h);
  h = hashTable(world.npcs, h);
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
    npcs: copyTable(world.npcs),
    nodeReady: world.nodeReady.slice(),
    nodeLeft: world.nodeLeft.slice(),
    seen: world.seen.map((s) => s && copySeen(s)),
    due: new Map(), inChunk: new Map(), playerByKey: new Map(), jumpedAt: new Map(), npcInChunk: new Map(),
  };
  rebuild(c);
  return c;
}
