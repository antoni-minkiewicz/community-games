// The playable map as a window of the land: the chunks under a rectangle, made into a map of
// exactly the shape parseMap gives, plus
//   ox, oy   the window's land origin (window tile 0, 0 is land tile ox, oy)
//   marks    { name: [x, y] } in window tiles, for every stamp mark inside
//   homes    [{ kind, x, y, id }] in window tiles: creature homes from ranges.json, for the
//            kinds in `kinds` only (those npcs.json has)
// The outermost ring of tiles is made blocked (water stays water, the rest a tree or a
// boulder), so nobody walks off the window.

import { parseMap } from '../map.js';
import { chunkAndHomes, CHUNK } from './chunk.js';

const EDGE_ROCK = new Set([':', ';', 'w', 'x', 's', 'i', '$', 'h', 'a', '-', '+', '=', 'd'].map((c) => c.charCodeAt(0)));

export function buildWindow(land, legend, nodeKindId = {}, rect = land.plan.window, kinds = []) {
  const { x: ox, y: oy, w, h } = rect;
  const kindSet = new Set(kinds);
  const grid = new Uint8Array(w * h);
  const homes = [];
  for (let cy = Math.floor(oy / CHUNK); cy * CHUNK < oy + h; cy++) for (let cx = Math.floor(ox / CHUNK); cx * CHUNK < ox + w; cx++) {
    const { ch, homes: hs } = chunkAndHomes(land, legend, cx, cy, kindSet);
    const x0 = cx * CHUNK, y0 = cy * CHUNK;
    for (let ty = 0; ty < CHUNK; ty++) {
      const y = y0 + ty - oy;
      if (y < 0 || y >= h) continue;
      for (let tx = 0; tx < CHUNK; tx++) {
        const x = x0 + tx - ox;
        if (x >= 0 && x < w) grid[y * w + x] = ch[ty * CHUNK + tx];
      }
    }
    for (const o of hs) if (o.x > ox && o.y > oy && o.x < ox + w - 1 && o.y < oy + h - 1) homes.push({ ...o, x: o.x - ox, y: o.y - oy });
  }
  // the edge
  const blocked = (c) => legend.chars[String.fromCharCode(c)]?.blocked;
  const TREE = 'T'.charCodeAt(0), ROCK = 'r'.charCodeAt(0);
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = (i / w) | 0;
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) continue;
    if (!blocked(grid[i])) grid[i] = EDGE_ROCK.has(grid[i]) ? ROCK : TREE;
  }
  const rows = [];
  for (let y = 0; y < h; y++) rows.push(String.fromCharCode.apply(null, grid.subarray(y * w, (y + 1) * w)));
  const map = parseMap(rows.join('\n'), legend, nodeKindId);
  map.ox = ox; map.oy = oy;
  map.marks = {};
  for (const [name, [x, y]] of Object.entries(land.marks)) if (x >= ox && y >= oy && x < ox + w && y < oy + h) map.marks[name] = [x - ox, y - oy];
  map.homes = homes;
  return map;
}
