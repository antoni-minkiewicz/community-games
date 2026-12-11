// Who watches which chunk. A player hears about the 3 x 3 chunks around them. Each chunk's
// news is written once a tick and joined for whoever watches it.

import { S } from '../sim/kinds.js';
import { NPC_BASE } from '../sim/kinds.js';
import { chunkOfPlayer, describeChunk, describeWho } from '../sim/index.js';
import { rows } from '../sim/table.js';
import { SHIFT } from '../sim/motion.js';

export function viewOf(world, p) {
  const key = chunkOfPlayer(world, p);
  const place = Math.floor(key / 65536), cy = (key >> 8) & 255, cx = key & 255;
  const c = world.content.rules.chunk;
  const map = world.content.map;
  const maxX = Math.ceil(map.w / c) - 1, maxY = Math.ceil(map.h / c) - 1;
  const set = new Set();
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x > maxX || y > maxY) continue;
      set.add(place * 65536 + y * 256 + x);
    }
  }
  return set;
}

// What someone who stops watching a chunk should forget.
export function forgetChunk(world, key, self) {
  const out = [];
  const set = world.inChunk.get(key);
  if (set) for (const p of set) if (p !== self) out.push([S.LEAVE, p]);
  const npcs = world.npcInChunk.get(key);
  if (npcs) for (const n of npcs) out.push([S.LEAVE, NPC_BASE + n]);
  const c = world.content.rules.chunk;
  const place = Math.floor(key / 65536), cy = (key >> 8) & 255, cx = key & 255;
  const G = world.ground.cols;
  for (const g of rows(world.ground)) {
    if (G.place[g] === place && (((G.x[g] >> SHIFT) / c) | 0) === cx && (((G.y[g] >> SHIFT) / c) | 0) === cy) out.push([S.GROUND_GONE, g]);
  }
  return out;
}

// Sort one tick's changes into each session's outbox. Returns nothing: calls session.out.
export function distribute(world, sessions, ch, tick) {
  const texts = new Map();
  const textOf = (key) => {
    let t = texts.get(key);
    if (t === undefined) {
      const msgs = ch.chunk.get(key);
      t = msgs ? msgs.map((m) => JSON.stringify(m)).join(',') : '';
      texts.set(key, t);
    }
    return t;
  };
  // players who watch the same chunks share one joined text
  const joined = new Map();
  const joinedFor = (now, before) => {
    let key = '';
    for (const k of now) key += (before.has(k) ? k : -1 - k) + ',';
    let t = joined.get(key);
    if (t === undefined) {
      t = '';
      for (const k of now) {
        if (!before.has(k)) continue;
        const c = textOf(k);
        if (c) t = t ? t + ',' + c : c;
      }
      joined.set(key, t);
    }
    return t;
  };
  for (const s of sessions) {
    let text = '';
    const add = (m) => { text = text ? text + ',' + m : m; };
    const now = viewOf(world, s.p);
    const before = s.chunks;
    for (const key of before) if (!now.has(key)) for (const m of forgetChunk(world, key, s.p)) add(JSON.stringify(m));
    for (const key of now) if (!before.has(key)) for (const m of describeChunk(world, key)) add(JSON.stringify(m));
    for (let i = 0; i < ch.moved.length; i += 3) {
      const p = ch.moved[i], from = ch.moved[i + 1], to = ch.moved[i + 2];
      if (p === s.p) continue;
      if (now.has(to) && before.has(to) && !before.has(from)) for (const m of describeWho(world, p)) add(JSON.stringify(m));
      else if (!now.has(to) && before.has(from)) add(JSON.stringify([S.LEAVE, p]));
    }
    const shared = joinedFor(now, before);
    if (shared) add(shared);
    const mine = ch.player.get(s.p);
    if (mine) for (const m of mine) add(JSON.stringify(m));
    s.chunks = now;
    if (text || s.ack !== s.ackSent) {
      s.ackSent = s.ack;
      s.out(`[[${S.TICK},${tick},${s.ack}]${text ? ',' + text : ''}]`);
    }
  }
}
