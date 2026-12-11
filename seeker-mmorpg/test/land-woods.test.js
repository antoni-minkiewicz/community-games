// The woods between places (growth.json's stands and the rows that keep to them): the walk
// from the ford to the village and on to Kiln passes through glades and thickets, meets more
// than one kind of thing, and stays open enough to cross on foot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landFromDisk } from '../src/node-content.js';
import { makeChunk, CHUNK } from '../src/sim/land/chunk.js';

const land = await landFromDisk();
const legend = JSON.parse(readFileSync(new URL('../content/legend.json', import.meta.url), 'utf8'));
const code = (c) => c.charCodeAt(0);

// The legs of the road, as boxes of land tiles: x0, y0, x1, y1.
const LEGS = { 'the ford to the village': [7700, 12160, 7900, 13250], 'the village to Kiln': [7800, 10480, 8200, 12160] };
const TREES = new Set(['T', '1', '4', 'P', 'S', 'B', 'L'].map(code)); // anything standing

const made = new Map();
const chunk = (cx, cy) => { const key = cx * 4096 + cy; if (!made.has(key)) made.set(key, makeChunk(land, legend, cx, cy)); return made.get(key); };
const chunksOf = ([xa, ya, xb, yb]) => {
  const out = [];
  for (let cy = Math.floor(ya / CHUNK); cy <= Math.floor(yb / CHUNK); cy++) for (let cx = Math.floor(xa / CHUNK); cx <= Math.floor(xb / CHUNK); cx++) out.push([cx, cy]);
  return out;
};

// Every 64 x 64 window of a leg (two chunks a side, stepping one chunk) whose ground is fog
// pine wood throughout, with the share of its tiles that hold a tree, in hundredths of a percent.
function windows(box) {
  const fog = land.groundId['fog pines'], N = land.N, out = [];
  const cs = chunksOf(box), cx0 = cs[0][0], cy0 = cs[0][1], cx1 = cs[cs.length - 1][0], cy1 = cs[cs.length - 1][1];
  for (let cy = cy0; cy < cy1; cy++) for (let cx = cx0; cx < cx1; cx++) {
    let wood = true;
    for (let y = cy * 2; y < cy * 2 + 4 && wood; y++) for (let x = cx * 2; x < cx * 2 + 4; x++) if (land.ground[y * N + x] !== fog) { wood = false; break; }
    if (!wood) continue;
    let trees = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const v of chunk(cx + dx, cy + dy)) if (TREES.has(v)) trees++;
    out.push(Math.round((trees * 10000) / (4 * CHUNK * CHUNK)));
  }
  return out.sort((a, b) => a - b);
}

function census(box) {
  const count = {};
  let total = 0, blocked = 0;
  for (const [cx, cy] of chunksOf(box)) for (const v of chunk(cx, cy)) {
    const c = String.fromCharCode(v);
    count[c] = (count[c] || 0) + 1;
    total++;
    if (legend.chars[c].blocked) blocked++;
  }
  return { count, total, blocked };
}

for (const [name, box] of Object.entries(LEGS)) {
  test(`${name}: the wood opens and closes`, () => {
    const w = windows(box);
    console.log(`${name}: ${w.length} windows of pine wood, trees on ${(w[0] / 100).toFixed(1)}% to ${(w[w.length - 1] / 100).toFixed(1)}% of their tiles, the middle one ${(w[w.length >> 1] / 100).toFixed(1)}%`);
    assert.ok(w.length >= 10, `only ${w.length} windows of pine wood`);
    assert.ok(w[0] < 200, `the most open window has trees on ${w[0] / 100}% of its tiles: no glade`);
    assert.ok(w[w.length - 1] > 1800, `the closest window has trees on ${w[w.length - 1] / 100}% of its tiles: no thicket`);
  });

  test(`${name}: more than one kind of thing, and room to walk`, () => {
    const { count, total, blocked } = census(box);
    const share = (c) => ((count[c] || 0) * 100) / total;
    const kinds = Object.keys(count).filter((c) => legend.chars[c].prop && share(c) > 0.05);
    console.log(`${name}: ${kinds.map((c) => `${legend.chars[c].prop} ${share(c).toFixed(2)}%`).join(', ')}; blocked ${((blocked * 100) / total).toFixed(1)}%`);
    assert.ok(kinds.length >= 6, `only ${kinds.length} kinds of plant or prop over 0.05% of tiles: ${kinds.join(' ')}`);
    assert.ok(blocked * 100 < total * 16, `${((blocked * 100) / total).toFixed(1)}% of tiles are blocked`);
  });
}

test('a thicket can be crossed: few open tiles in the woods are shut in', () => {
  // Four ways over whole tiles from the rim of the ford to village leg, which is harsher than
  // a mover is: a mover slips between two trees that touch only at their corners.
  const [xa, ya, xb, yb] = LEGS['the ford to the village'];
  const blocked = (x, y) => legend.chars[String.fromCharCode(chunk(x >> 5, y >> 5)[(y & 31) * CHUNK + (x & 31)])].blocked;
  const W = xb - xa, H = yb - ya, seen = new Uint8Array(W * H), stack = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && !blocked(xa + x, ya + y)) { seen[y * W + x] = 1; stack.push(y * W + x); }
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || blocked(xa + nx, ya + ny)) continue;
      seen[ny * W + nx] = 1; stack.push(ny * W + nx);
    }
  }
  let open = 0, shut = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!blocked(xa + x, ya + y)) { open++; if (!seen[y * W + x]) shut++; }
  console.log(`the ford to the village: ${shut} of ${open} open tiles shut in by trees`);
  assert.ok(shut * 100 < open, `${shut} of ${open} open tiles cannot be walked out of`);
});

test('a tile grows the same whichever chunk asks: moss lies under a pine across a chunk\'s edge as it does inside', () => {
  // the moss row looks one tile over the edge for its pine, so both chunks must agree where the pines are:
  // bare ground beside a pine (only where the leg leaves the warm shore) is as rare across an edge
  // (columns 31 | 0) as in the middle of a chunk (15 | 16)
  const T = code('T'), BARE = code('.'), edge = [0, 0], mid = [0, 0];
  for (const [cx, cy] of chunksOf(LEGS['the ford to the village'])) {
    const a = chunk(cx, cy), b = chunk(cx + 1, cy);
    for (let ty = 0; ty < CHUNK; ty++) {
      if (b[ty * CHUNK] === T) { edge[0]++; if (a[ty * CHUNK + CHUNK - 1] === BARE) edge[1]++; }
      if (a[ty * CHUNK + 16] === T) { mid[0]++; if (a[ty * CHUNK + 15] === BARE) mid[1]++; }
    }
  }
  console.log(`bare ground beside a pine: ${edge[1]} of ${edge[0]} across an edge, ${mid[1]} of ${mid[0]} inside`);
  assert.ok(edge[0] > 200 && mid[0] > 200);
  assert.ok(edge[1] * 12 <= edge[0] && mid[1] * 12 <= mid[0], 'moss is missing under pines');
  assert.ok(Math.abs(edge[1] * mid[0] - mid[1] * edge[0]) * 33 <= edge[0] * mid[0], 'a chunk\'s edge does not see the pines its neighbour grows');
});
