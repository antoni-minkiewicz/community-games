// A map is a grid of characters with a legend. Loaded, it is flat arrays: the kind of each
// tile, whether it blocks, which node stands on it, and the label of the connected area each
// walkable tile belongs to. "Can I get there at all" is then a comparison of two labels.
//
// Every map, this one or the land's (land/landmap.js, made a chunk at a time), is read
// through the same calls, in tiles, with anything outside the map blocked solid ground:
//   blockedAt solidAt roundAt tileAt propAt charAt (x, y)
//   nodeIdAt (x, y)  the node standing there, or -1
//   areaAt (x, y)    0 when blocked; else the connected area's label (1 everywhere on the land,
//                    which is too big to label: a path search finds out instead)
//   chars (cx, cy)   one chunk of the map as legend character codes, 32 x 32, for drawing
//
// For movers a blocked tile is solid: a square, or with "round" in the legend a circle of
// that radius (in 1/256 of a tile) in the middle of the tile, so a tree is walked around.
//
// Players swim: map.swim is the same map with open water (a tile marked "swim" in the legend,
// with no prop on it) not solid, for the players' own movement only. Creatures, paths and
// spawns keep to the plain map, so nothing follows you in. map.wetAt (x, y) says if a tile
// is swimming water.

export function parseMap(text, legend, nodeKindId = {}) {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.length > 0);
  const h = lines.length;
  const w = lines[0].length;
  const tileNames = Object.keys(legend.tiles);
  const tileId = Object.fromEntries(tileNames.map((n, i) => [n, i]));
  const propNames = [''];
  const n = w * h;
  const tile = new Uint8Array(n);
  const blocked = new Uint8Array(n);
  const prop = new Uint8Array(n);
  const solid = new Uint8Array(n); // 0 open, 1 a square, 2 a circle
  const round = new Uint16Array(n); // the circle's radius
  const nodeAt = new Int32Array(n).fill(-1);
  const nodes = { x: [], y: [], kind: [], kindName: Object.fromEntries(Object.entries(nodeKindId).map(([n, k]) => [k, n])) };
  for (let y = 0; y < h; y++) {
    const line = lines[y];
    if (line.length !== w) throw new Error(`map line ${y + 1} is ${line.length} long, not ${w}`);
    for (let x = 0; x < w; x++) {
      const ch = line[x];
      const def = legend.chars[ch];
      if (!def) throw new Error(`map character "${ch}" at ${x},${y} is not in the legend`);
      const i = y * w + x;
      tile[i] = tileId[def.tile];
      blocked[i] = def.blocked ? 1 : 0;
      if (def.blocked) { solid[i] = def.round ? 2 : 1; round[i] = def.round | 0; }
      if (def.prop) {
        let p = propNames.indexOf(def.prop);
        if (p < 0) { p = propNames.length; propNames.push(def.prop); }
        prop[i] = p;
      }
      if (def.node) {
        const k = nodeKindId[def.node];
        if (!k) throw new Error(`node kind "${def.node}" is not in nodes.json`);
        nodeAt[i] = nodes.x.length;
        nodes.x.push(x); nodes.y.push(y); nodes.kind.push(k);
      }
    }
  }
  const map = { w, h, tile, blocked, solid, round, prop, nodeAt, nodes, tileNames, propNames, lines, label: null };
  map.label = labelAreas(map);
  return withSwim(flatCalls(map), legend);
}

export function withSwim(map, legend) {
  const wet = new Uint8Array(128);
  for (const [c, d] of Object.entries(legend.chars)) if (legend.tiles[d.tile]?.swim && !d.prop) wet[c.charCodeAt(0)] = 1;
  map.wetAt = (x, y) => wet[map.charAt(x, y)];
  const swim = Object.create(map);
  swim.solidAt = (x, y) => (wet[map.charAt(x, y)] ? 0 : map.solidAt(x, y));
  map.swim = swim;
  return map;
}

export const CHUNK_TILES = 32;

// The calls every map answers, over flat arrays.
function flatCalls(map) {
  const { w, h } = map;
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1);
  const BLANK = '#'.charCodeAt(0);
  map.blockedAt = (x, y) => { const i = at(x, y); return i < 0 ? 1 : map.blocked[i]; };
  map.solidAt = (x, y) => { const i = at(x, y); return i < 0 ? 1 : map.solid[i]; };
  map.roundAt = (x, y) => { const i = at(x, y); return i < 0 ? 0 : map.round[i]; };
  map.tileAt = (x, y) => map.tile[at(Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y)))];
  map.propAt = (x, y) => { const i = at(x, y); return i < 0 ? 0 : map.prop[i]; };
  map.nodeIdAt = (x, y) => { const i = at(x, y); return i < 0 ? -1 : map.nodeAt[i]; };
  map.areaAt = (x, y) => { const i = at(x, y); return i < 0 || map.blocked[i] ? 0 : map.label[i]; };
  map.charAt = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? map.lines[y].charCodeAt(x) : BLANK);
  map.chars = (cx, cy) => {
    const out = new Uint8Array(CHUNK_TILES * CHUNK_TILES);
    for (let ty = 0; ty < CHUNK_TILES; ty++) for (let tx = 0; tx < CHUNK_TILES; tx++) out[ty * CHUNK_TILES + tx] = map.charAt(cx * CHUNK_TILES + tx, cy * CHUNK_TILES + ty);
    return out;
  };
  return map;
}

// Moving in eight directions without cutting corners joins exactly the tiles that moving in
// four directions joins, so the areas are found with a four-way fill.
function labelAreas(map) {
  const { w, h, blocked } = map;
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  let next = 1;
  for (let s = 0; s < w * h; s++) {
    if (blocked[s] || label[s]) continue;
    let top = 0;
    stack[top++] = s;
    label[s] = next;
    while (top) {
      const i = stack[--top];
      const x = i % w, y = (i / w) | 0;
      if (x > 0 && !blocked[i - 1] && !label[i - 1]) { label[i - 1] = next; stack[top++] = i - 1; }
      if (x < w - 1 && !blocked[i + 1] && !label[i + 1]) { label[i + 1] = next; stack[top++] = i + 1; }
      if (y > 0 && !blocked[i - w] && !label[i - w]) { label[i - w] = next; stack[top++] = i - w; }
      if (y < h - 1 && !blocked[i + w] && !label[i + w]) { label[i + w] = next; stack[top++] = i + w; }
    }
    next++;
  }
  return label;
}

export function inMap(map, x, y) {
  return x >= 0 && y >= 0 && x < map.w && y < map.h;
}

export function walkable(map, x, y) {
  return !map.blockedAt(x, y);
}

// The map printed back from its arrays, for the test that it loaded right.
export function printMap(map, legend) {
  const out = [];
  for (let y = 0; y < map.h; y++) {
    let line = '';
    for (let x = 0; x < map.w; x++) {
      const i = y * map.w + x;
      const tileName = map.tileNames[map.tile[i]];
      const propName = map.propNames[map.prop[i]];
      const node = map.nodeAt[i] >= 0 ? map.nodes.kindName[map.nodes.kind[map.nodeAt[i]]] : '';
      for (const [ch, d] of Object.entries(legend.chars)) {
        if (d.tile === tileName && !!d.blocked === !!map.blocked[i] && (d.prop || '') === propName && (d.node || '') === node) { line += ch; break; }
      }
    }
    out.push(line);
  }
  return out.join('\n');
}
