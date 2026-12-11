// The far land's trees are the near land's trees (plans/far-sight.md, "How we know it works"):
// the worker that makes the far blocks (gfx/far.worker.js) lists a chunk's trees from the land's
// own chunk function, the near land (gfx/terrain.js) from the map's chunks, and both through
// gfx/grove.js, so the two can never disagree about where a tree stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { content } from './helpers.js';
import { makeChunk, CHUNK } from '../src/sim/land/chunk.js';
import { chunkTrees, treeProps, packTrees } from '../src/client/gfx/grove.js';
import { treeAt } from '../src/client/gfx/stands.js';

const map = content.map, land = map.land, legend = content.raw.legend, M = 1.5;
const TREE_OF = treeProps(legend);
const src = (f) => readFileSync(new URL('../src/client/gfx/' + f, import.meta.url), 'utf8');

// chunks round the landing, and a few further off in the map
const [sx, sy] = content.rules.start;
const CHUNKS = [];
for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) CHUNKS.push([Math.floor(sx / CHUNK) + dx * 3, Math.floor(sy / CHUNK) + dy * 3]);
CHUNKS.push([10, 10], [30, 150], [50, 60]);

test('both sides list their trees through grove.js', () => {
  assert.match(src('terrain.js'), /chunkTrees\(chars, x0, z0, TREE_OF\)/);
  assert.match(src('far.worker.js'), /chunkTrees\(chars, cx0, cz0, TREE_OF\)/);
  assert.match(src('far.worker.js'), /makeChunk\(land, legend, lx, ly\)/);
});

test('the far list for a chunk is the trees the near land draws', () => {
  let trees = 0;
  for (const [cx, cy] of CHUNKS) {
    if (cx < 0 || cy < 0 || (cx + 1) * CHUNK > map.w || (cy + 1) * CHUNK > map.h) continue;
    const x0 = cx * CHUNK, z0 = cy * CHUNK;
    const near = chunkTrees(map.chars(cx, cy), x0, z0, TREE_OF);
    const far = chunkTrees(makeChunk(land, legend, cx + map.ox / CHUNK, cy + map.oy / CHUNK), x0, z0, TREE_OF);
    assert.deepEqual(far, near, `chunk ${cx}, ${cy}`);
    // every tree tile of the chunk, once, as stands.js has it
    const chars = map.chars(cx, cy);
    const tiles = [...chars].map((c, i) => [c, i]).filter(([c]) => TREE_OF[c]).map(([, i]) => i);
    assert.deepEqual(near.map((t) => t.i), tiles);
    for (const t of near) {
      const x = x0 + (t.i % CHUNK), y = z0 + Math.floor(t.i / CHUNK), want = treeAt(TREE_OF[chars[t.i]], x, y);
      assert.equal(t.kind, want.kind); assert.equal(t.ht, want.ht);
      assert.ok(Math.abs(t.x - x - 0.5) <= 0.2 && Math.abs(t.z - y - 0.5) <= 0.2, 'near the middle of its tile');
    }
    trees += near.length;
  }
  assert.ok(trees > 300, `enough trees to mean something (${trees})`);
});

test('packed for one draw, each tree keeps its place, height and kind', () => {
  const [cx, cy] = [Math.floor(sx / CHUNK), Math.floor(sy / CHUNK) - 6];
  const list = chunkTrees(map.chars(cx, cy), cx * CHUNK, cy * CHUNK, TREE_OF);
  const counts = Array.from({ length: 11 }, (_, k) => [15, 54, 24, 15, 54, 15, 54, 90, 39, 57, 18][k]), per = 18;
  const p = packTrees(list, list.map(() => 10), per, counts, M);
  let k = 0;
  for (const t of list) {
    const parts = Math.ceil(counts[t.kind] / per);
    for (let n = 0; n < parts; n++, k++) {
      assert.equal(p.kind[k * 2], t.kind); assert.equal(p.kind[k * 2 + 1], n);
      assert.ok(Math.abs(p.at[k * 3] - t.x * M) < 1e-3 && Math.abs(p.at[k * 3 + 2] - t.z * M) < 1e-3);
      assert.ok(Math.abs(p.at[k * 3 + 1] - (10 - t.sink)) < 1e-4);
      assert.ok(Math.abs(p.size[k * 4] / 100 - t.ht) <= 0.005);
    }
  }
  assert.equal(k, p.count);
});
