// The save: the world and each character as text. JSON with sorted keys, one record per line,
// so a diff shows exactly what changed and an unchanged world gives the same text.
//
// A save holds only what differs from the content: the map is not saved, a node that is
// ready is not saved. Things are remembered by where they are, so editing the map does not
// shift them. Every file carries a format number; loading runs the migrations from it.
//
// The world's first line also names the land the map was cut from (content.landId). A save
// made on another land, or on the old start map (no name), cannot trust its positions: the
// characters wake at the start, and the people, creatures, used nodes and things on the
// ground start fresh, except that a character who rested at a camp that is still there wakes
// by its fire.
//
//   toSave(world)         -> { world: text, players: { key: text } }
//   fromSave(content, s)  -> world

import { saveTable, loadTable } from './table.js';
import { createWorld, rebuild, settle, NPC_FIELDS } from './world.js';
import { WEAR_PLACES, NPC } from './kinds.js';
import { UNIT } from './motion.js';
import { packSeen, unpackSeen } from './seen.js';

export const FORMAT = 7;

// Each migration turns a parsed save of format n into one of format n + 1.
// { world: [records], players: { key: [records] } }
const MIGRATIONS = {
  // 1 -> 2: free movement. Positions were whole tiles and become 1/256 of a tile (the middle
  // of the tile they were on). A walk in progress is dropped: the walker stands. Facing was
  // one of eight directions and becomes a heading.
  1: (s) => {
    const DX = [-1, 1, 0, 0, -1, 1, -1, 1], DY = [0, 0, 1, -1, 1, 1, -1, -1];
    const mid = (v) => (v | 0) * 256 + 128;
    const each = (recs) => {
      for (const r of recs) {
        if (r.format) r.format = 2;
        if (r.ground) { r.ground.x = mid(r.ground.x); r.ground.y = mid(r.ground.y); }
        if (!r.player) continue;
        const o = r.player, n = {};
        for (const k of ['row', 'here', 'place', 'level', 'rides', 'xp', 'packItem', 'packAmt']) if (o[k] !== undefined) n[k] = o[k];
        n.x = mid(o.x); n.y = mid(o.y);
        const d = o.facing | 0, len = d >= 4 ? 724 : 1024;
        if (DX[d]) n.fx = DX[d] * len;
        if (DY[d]) n.fy = DY[d] * len;
        if (o.act && !o.pathLen) for (const k of ['act', 'actTarget', 'actSince', 'nextAt']) if (o[k] !== undefined) n[k] = o[k];
        r.player = n;
      }
    };
    each(s.world);
    for (const recs of Object.values(s.players)) each(recs);
    return s;
  },
  // 2 -> 3: people and creatures, health, quests. All new; nothing old changes shape.
  2: (s) => s,
  // 3 -> 4: ships. All new; nothing old changes shape.
  3: (s) => s,
  // 4 -> 5: what is worn, and pockets after the backpack's slots. A character from before
  // wore nothing, so they are given what a new one starts in (the backpack is left alone).
  4: (s, content) => {
    for (const recs of Object.values(s.players)) {
      for (const r of recs) {
        if (r.format) r.format = 5;
        if (r.player && !r.player.worn) {
          const worn = new Array(WEAR_PLACES.length).fill(0);
          for (const id of content.raw.rules.kit?.worn || []) {
            const it = content.items[content.itemId[id]];
            if (it && it.wear >= 0) worn[it.wear] = id;
          }
          r.player.worn = worn;
        }
      }
    }
    return s;
  },
  // 5 -> 6: conversations. What people remember of you, and who stops to chat. All new.
  5: (s) => s,
  // 6 -> 7: camps. The camp a character last rested at, by its id. All new.
  6: (s) => s,
};

export function stableStringify(v) {
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}

const lines = (recs) => recs.map(stableStringify).join('\n') + '\n';

export function toSave(world) {
  const recs = [{ format: FORMAT, seed: world.seed, tick: world.tick }];
  if (world.content.landId) recs[0].land = world.content.landId;
  const map = world.content.map;
  for (let n = 0; n < world.nodeReady.length; n++) {
    const ready = world.nodeReady[n] > world.tick ? world.nodeReady[n] : 0;
    const left = world.nodeLeft[n];
    if (!ready && !left) continue;
    const rec = { node: [map.nodes.x[n], map.nodes.y[n]], kind: world.content.nodeKinds[map.nodes.kind[n]].id };
    if (ready) rec.ready = ready;
    if (left) rec.left = left;
    recs.push(rec);
  }
  // the people and creatures, by their spawn's name, so the save survives a reordered list
  for (const rec of saveTable(world.npcs)) {
    const id = world.content.spawns[rec.row].id;
    delete rec.row;
    recs.push({ npc: id, ...rec });
  }
  for (const g of saveTable(world.ground)) {
    g.item = world.content.items[g.item].id;
    recs.push({ ground: g });
  }
  const players = {};
  const saved = saveTable(world.players);
  for (const rec of saved) {
    const key = world.keys[rec.row];
    if (rec.packItem) rec.packItem = rec.packItem.map((i) => (i ? world.content.items[i].id : 0));
    if (rec.worn) rec.worn = rec.worn.map((i) => (i ? world.content.items[i].id : 0));
    if (rec.xp) rec.xp = Object.fromEntries(rec.xp.map((v, i) => [world.content.skills[i].id, v]).filter(([, v]) => v));
    if (rec.quest || rec.questN) {
      const st = rec.quest || [], c = rec.questN || [];
      rec.quest = Object.fromEntries(world.content.quests.map((q, i) => [q.id, [st[i] | 0, c[i] | 0]]).filter(([, v]) => v[0] || v[1]));
      delete rec.questN;
    }
    if (rec.flag) rec.flag = world.content.flags.filter((f, i) => rec.flag[i]);
    if (rec.camp) rec.camp = world.content.camps.list[rec.camp - 1]?.id || 0;
    if (!rec.camp) delete rec.camp;
    delete rec.talkN; delete rec.talkNode; delete rec.talkQ;
    // what they have seen of the map (seen.js), as a line of its own
    const seen = world.seen[rec.row]?.count ? [{ seen: packSeen(world.seen[rec.row]) }] : [];
    players[key] = lines([{ format: FORMAT, key, name: world.names[rec.row] || key }, { player: rec }, ...seen]);
  }
  return { world: lines(recs), players };
}

function parseLines(text) {
  return text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

export function fromSave(content, save) {
  let worldRecs = parseLines(save.world);
  const head = worldRecs[0];
  if (!head || typeof head.format !== 'number') throw new Error('this is not a save');
  if (head.format > FORMAT) throw new Error('this save is from a newer version of the game: update the game');
  let players = {};
  for (const [key, text] of Object.entries(save.players || {})) players[key] = parseLines(text);
  let s = { world: worldRecs, players };
  for (let f = head.format; f < FORMAT; f++) s = MIGRATIONS[f](s, content);
  worldRecs = s.world; players = s.players;

  const world = createWorld(content, worldRecs[0].seed);
  world.tick = worldRecs[0].tick;
  const map = content.map;
  const moved = (worldRecs[0].land || '') !== (content.landId || '');
  const groundRecs = [];
  const N = world.npcs.cols;
  const spawnRow = Object.fromEntries(content.spawns.map((sp, i) => [sp.id, i]));
  const loadedNpc = new Set();
  for (const r of moved ? [] : worldRecs.slice(1)) {
    if (r.npc !== undefined) {
      const n = spawnRow[r.npc];
      if (n === undefined) continue; // no longer in the world
      for (const [f] of NPC_FIELDS) N[f][n] = r[f] | 0;
      loadedNpc.add(n);
      continue;
    }
    if (r.node) {
      const [x, y] = r.node;
      const n = map.nodeIdAt(x, y);
      // a used node that is no longer that node is forgotten
      if (n < 0 || content.nodeKinds[map.nodes.kind[n]].id !== r.kind) continue;
      world.nodeReady[n] = r.ready | 0;
      world.nodeLeft[n] = r.left | 0;
    } else if (r.ground) {
      const item = content.itemId[r.ground.item];
      if (!item) continue;
      groundRecs.push({ ...r.ground, item });
    }
  }
  loadTable(world.ground, groundRecs);
  // someone new in the content, or a save from before there were any: they start now
  for (let n = 0; n < content.spawns.length; n++) {
    if (content.spawns[n].trial && N.state[n] === NPC.DEAD) { N.nextAt[n] = 0; continue; } // asleep until its trial
    if (!loadedNpc.has(n) || N.nextAt[n] < world.tick) N.nextAt[n] = world.tick + 2 + ((n * 7) % 40);
  }

  const P = world.players;
  for (const [key, recs] of Object.entries(players).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const head = recs[0];
    if (head.format > FORMAT) throw new Error('this save is from a newer version of the game: update the game');
    const rec = { ...recs.find((r) => r.player).player };
    if (rec.packItem) rec.packItem = rec.packItem.map((id) => (id ? content.itemId[id] || 0 : 0));
    if (rec.worn) rec.worn = rec.worn.map((id, w) => { const i = id ? content.itemId[id] || 0 : 0; return i && content.items[i].wear === w ? i : 0; });
    // from before a ship's parts wore apart: the one hull's wear, on every part
    if (typeof rec.wear === 'number') rec.wear = [rec.wear, rec.wear, rec.wear, rec.wear];
    if (rec.packItem && rec.packAmt) rec.packAmt = rec.packAmt.map((a, i) => (rec.packItem[i] ? a : 0));
    if (rec.xp) rec.xp = content.skills.map((s) => rec.xp[s.id] | 0);
    if (rec.quest) {
      const q = rec.quest;
      rec.quest = content.quests.map((x) => (q[x.id] ? Math.min(q[x.id][0] | 0, x.steps.length + 1) : 0));
      rec.questN = content.quests.map((x) => (q[x.id] ? q[x.id][1] | 0 : 0));
    }
    if (rec.flag) {
      const known = new Set(rec.flag);
      rec.flag = content.flags.map((f) => (known.has(f) ? 1 : 0));
    }
    // the camp they rested at, by its id: one no longer in the content is forgotten
    if (rec.camp !== undefined) rec.camp = typeof rec.camp === 'string' && content.camps?.campId[rec.camp] !== undefined ? content.camps.campId[rec.camp] + 1 : 0;
    if (rec.healAt && rec.healAt < world.tick) rec.healAt = world.tick;
    if (rec.beatAt && rec.beatAt < world.tick) rec.beatAt = world.tick;
    if (moved) { // another land: wake by the fire they rested at, or at the start, standing
      const [sx, sy] = content.camps?.list[(rec.camp | 0) - 1]?.wake || content.rules.start;
      Object.assign(rec, { x: sx * UNIT + UNIT / 2, y: sy * UNIT + UNIT / 2, place: 0, rides: 0, hx: 0, hy: 0, wOn: 0, wx: 0, wy: 0, goal: 0, goalT: 0, act: 0, actTarget: 0, actSince: 0, nextAt: 0 });
    }
    if (rec.row < P.count && P.alive[rec.row]) rec.row = firstFree(P);
    loadTable(P, [rec]);
    world.keys[rec.row] = key;
    // what they had seen, unless the land is another one or the map another size
    const seen = recs.find((r) => r.seen !== undefined)?.seen;
    world.seen[rec.row] = (!moved && seen && unpackSeen(seen, map.w, map.h)) || null;
    world.names[rec.row] = head.name || key;
  }
  settle(world);
  rebuild(world);
  return world;
}

function firstFree(t) {
  let r = 0;
  while (r < t.count && t.alive[r]) r++;
  return r;
}

// One text for a solo save or a file to export: both parts with a marker between.
export function packSave(save) {
  const parts = ['#world', save.world.trimEnd()];
  for (const key of Object.keys(save.players).sort()) parts.push('#player ' + key, save.players[key].trimEnd());
  return parts.join('\n') + '\n';
}

export function unpackSave(text) {
  const save = { world: '', players: {} };
  let cur = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('#world')) { cur = (l) => { save.world += l + '\n'; }; continue; }
    if (line.startsWith('#player ')) {
      const key = line.slice(8);
      save.players[key] = '';
      cur = (l) => { save.players[key] += l + '\n'; };
      continue;
    }
    if (cur && line.trim()) cur(line);
  }
  if (!save.world) throw new Error('this is not a save');
  return save;
}

