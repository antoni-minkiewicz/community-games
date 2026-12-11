// The playable map as a rectangle of the land (plan.json's strip), made a chunk at a time as
// something asks about it, and never held whole: a chunk is 1 KB of legend characters, and
// every other answer (blocked, solid, the tile, the prop) is a table lookup on the character.
// The least recently used chunks are dropped past a limit; making one again gives the same
// bytes (chunk.js), so dropping it changes nothing the rules can see.
//
// It answers the calls every map answers (see ../map.js), in map tiles: map tile (0, 0) is
// land tile (ox, oy). Outside the rectangle is blocked solid ground.
//
// What the rules must number up front comes from the strip's index (world/strip.json, made
// by tools/strip-index.mjs from the same chunk function): every gatherable node, in a fixed
// order, so a node's number is the same on every machine, and every creature home.
//
//   buildLandMap(land, legend, nodeKindId, rect) -> map
//     map.ox, map.oy   the rectangle's land origin (whole chunks)
//     map.marks        { name: [x, y] } in map tiles, for each mark inside
//     map.homes        [{ kind, x, y, id }] in map tiles, every creature home inside
//     map.land, map.legend   for drawing past the rectangle (makeChunk in land tiles)

import { makeChunk, CHUNK, CHUNK_VERSION } from './chunk.js';
import { hashString } from '../table.js';
import { withSwim } from '../map.js';

export const KEEP_CHUNKS = 4096; // about 4 MB of chunks held at most

// The index's key: if the land, the chunk function or the legend changes, the index is stale.
export function stripKey(land, legend, rect) {
  return `${land.version}.${land.digest}.${CHUNK_VERSION}.${(hashString(0x811c9dc5, JSON.stringify(legend.chars)) >>> 0).toString(16)}.${rect.x},${rect.y},${rect.w},${rect.h}`;
}

export function buildLandMap(land, legend, nodeKindId, rect = land.plan.strip) {
  const { x: ox, y: oy, w, h } = rect;
  if (ox % CHUNK || oy % CHUNK) throw new Error('the map\'s rectangle must start on a whole chunk');
  const index = land.index;
  const key = stripKey(land, legend, rect);
  if (!index || index.key !== key) throw new Error(`the strip's index (content/land/world/strip.json) is ${index ? 'stale' : 'missing'}: run node tools/strip-index.mjs`);

  // per character: tile id, blocked, solid, round, prop id
  const tileNames = Object.keys(legend.tiles);
  const tileId = Object.fromEntries(tileNames.map((n, i) => [n, i]));
  const propNames = [''];
  const T = new Uint8Array(128), B = new Uint8Array(128).fill(1), S = new Uint8Array(128).fill(1), R = new Uint16Array(128), PR = new Uint8Array(128);
  for (const [c, d] of Object.entries(legend.chars)) {
    const i = c.charCodeAt(0);
    T[i] = tileId[d.tile] | 0;
    B[i] = d.blocked ? 1 : 0;
    S[i] = d.blocked ? (d.round ? 2 : 1) : 0;
    R[i] = d.blocked ? d.round | 0 : 0;
    if (d.prop) {
      if (!propNames.includes(d.prop)) propNames.push(d.prop);
      PR[i] = propNames.indexOf(d.prop);
    }
  }

  // the chunks: map chunk (cx, cy) is land chunk (cx + ox / 32, cy + oy / 32)
  const CW = Math.ceil(w / CHUNK), CH = Math.ceil(h / CHUNK), cx0 = ox / CHUNK, cy0 = oy / CHUNK;
  const held = new Map();
  let lastKey = -1, last = null, made = 0;
  const ROCK = '#'.charCodeAt(0);
  const OUT = new Uint8Array(CHUNK * CHUNK).fill(ROCK);
  function chunk(cx, cy) {
    const k = cy * CW + cx;
    if (k === lastKey) return last;
    let c = held.get(k);
    if (c) { held.delete(k); held.set(k, c); } // the most recently used goes to the end
    else {
      c = makeChunk(land, legend, cx + cx0, cy + cy0);
      // the rectangle's own edge, where it cuts a chunk, is outside
      if ((cx + 1) * CHUNK > w || (cy + 1) * CHUNK > h) {
        c = c.slice();
        for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) if (cx * CHUNK + tx >= w || cy * CHUNK + ty >= h) c[ty * CHUNK + tx] = ROCK;
      }
      held.set(k, c);
      made++;
      if (held.size > KEEP_CHUNKS) held.delete(held.keys().next().value);
    }
    lastKey = k; last = c;
    return c;
  }
  const ch = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? chunk(x >> 5, y >> 5)[((y & 31) << 5) | (x & 31)] : ROCK);

  // the nodes, numbered by the index
  const nodes = { x: [], y: [], kind: [], kindName: Object.fromEntries(Object.entries(nodeKindId).map(([n, k]) => [k, n])) };
  const nodeAt = new Map();
  for (const [x, y, c] of index.nodes) {
    const def = legend.chars[c];
    const k = nodeKindId[def?.node];
    if (!k) throw new Error(`the strip's index has a node "${c}" at ${x},${y} that the legend or nodes.json does not know`);
    nodeAt.set(y * w + x, nodes.x.length);
    nodes.x.push(x); nodes.y.push(y); nodes.kind.push(k);
  }

  const marks = {};
  for (const [name, [x, y]] of Object.entries(land.marks)) if (x >= ox && y >= oy && x < ox + w && y < oy + h) marks[name] = [x - ox, y - oy];

  return withSwim({
    w, h, ox, oy, tileNames, propNames, nodes, marks, land, legend,
    homes: index.homes.map(([kind, x, y, id]) => ({ kind, x, y, id })),
    blockedAt: (x, y) => B[ch(x, y)],
    solidAt: (x, y) => S[ch(x, y)],
    roundAt: (x, y) => R[ch(x, y)],
    tileAt: (x, y) => T[ch(Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y)))],
    propAt: (x, y) => PR[ch(x, y)],
    charAt: ch,
    nodeIdAt: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? nodeAt.get(y * w + x) ?? -1 : -1),
    areaAt: (x, y) => (B[ch(x, y)] ? 0 : 1),
    chars: (cx, cy) => (cx >= 0 && cy >= 0 && cx < CW && cy < CH ? chunk(cx, cy) : OUT),
    held: () => ({ held: held.size, made }),
  }, legend);
}

// The index: every node in the rectangle, and every creature home that can be walked to from
// `from` (a land tile: the landing), from the chunk function. Slow (every chunk once, some
// seconds), so a tool makes it and it is committed. Also says how much of the strip can be
// walked to, and how far each mark is by the shortest walk (four ways), for the tool to print.
export function makeStripIndex(land, legend, rect, kinds, chunkAndHomes, from) {
  const { x: ox, y: oy, w, h } = rect;
  const nodeChar = new Set(Object.entries(legend.chars).filter(([, d]) => d.node).map(([c]) => c.charCodeAt(0)));
  const blocks = new Uint8Array(128);
  for (const [c, d] of Object.entries(legend.chars)) if (d.blocked) blocks[c.charCodeAt(0)] = 1;
  const blocked = new Uint8Array(w * h);
  const nodes = [], found = [];
  for (let cy = oy / CHUNK; cy * CHUNK < oy + h; cy++) for (let cx = ox / CHUNK; cx * CHUNK < ox + w; cx++) {
    const { ch, homes: hs } = chunkAndHomes(land, legend, cx, cy, kinds);
    for (let t = 0; t < CHUNK * CHUNK; t++) {
      const x = cx * CHUNK + (t & 31) - ox, y = cy * CHUNK + (t >> 5) - oy;
      if (x >= w || y >= h) continue;
      blocked[y * w + x] = blocks[ch[t]];
      if (nodeChar.has(ch[t])) nodes.push([x, y, String.fromCharCode(ch[t])]);
    }
    for (const o of hs) if (o.x - ox < w && o.y - oy < h) found.push([o.kind, o.x - ox, o.y - oy, o.id]);
  }
  // how far each tile is from `from`, walking four ways (-1: cannot be walked to)
  const far = new Int32Array(w * h).fill(-1), queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const s = (from[1] - oy) * w + (from[0] - ox);
  far[s] = 0; queue[tail++] = s;
  while (head < tail) {
    const i = queue[head++], x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= w * h || blocked[j] || far[j] >= 0) continue;
      far[j] = far[i] + 1; queue[tail++] = j;
    }
  }
  const homes = found.filter(([, x, y]) => far[y * w + x] >= 0);
  let open = 0;
  for (let i = 0; i < w * h; i++) if (!blocked[i]) open++;
  const walks = {};
  for (const [name, [x, y]] of Object.entries(land.marks)) if (x >= ox && y >= oy && x < ox + w && y < oy + h) walks[name] = far[(y - oy) * w + (x - ox)];
  return { index: { key: stripKey(land, legend, rect), nodes, homes }, dropped: found.length - homes.length, open, reached: tail, walks };
}
