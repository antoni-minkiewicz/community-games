// The chunk function and the land's map (src/sim/land/): the same land always gives the same
// tiles and homes, the strip's index agrees with the chunks, every promised mark exists and
// can be walked to from the landing, attackers keep off the roads, nobody walks off the
// strip, and a chunk is quick to make.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landContent as content } from './helpers.js';
import { landFromDisk } from '../src/node-content.js';
import { makeChunk, chunkHomes, chunkAndHomes, CHUNK } from '../src/sim/land/chunk.js';
import { stripKey } from '../src/sim/land/landmap.js';

const land = await landFromDisk();
const legend = content.raw.legend;
const map = content.map;

// About 300 chunks spread over the strip, the same every run.
const strip = land.plan.strip;
const SAMPLES = [];
for (let j = 0; j < 30; j++) for (let i = 0; i < 10; i++) {
  SAMPLES.push([Math.floor((strip.x + (i * (strip.w - CHUNK)) / 9) / CHUNK), Math.floor((strip.y + (j * (strip.h - CHUNK)) / 29) / CHUNK)]);
}
const fnv = (h, bytes) => { for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0; return h; };

// When the chunk function or the land changes on purpose, this changes: update it here, and
// raise CHUNK_VERSION in chunk.js (or the land's version in plan.json) so saves know.
const HASH = 807372642;

test('a fixed hash over 300 chunks across the strip', () => {
  let h = 2166136261;
  for (const [cx, cy] of SAMPLES) h = fnv(h, makeChunk(land, legend, cx, cy));
  assert.equal(h, HASH, 'the chunk function or the land changed');
});

test('the same land gives the same chunk and the same homes, whatever was made before', async () => {
  const again = await landFromDisk();
  const all = new Set(Object.values(land.ranges).map((r) => r.kind));
  for (const [cx, cy] of SAMPLES.slice(0, 40)) {
    const a = makeChunk(land, legend, cx, cy);
    makeChunk(land, legend, cx + 7, cy - 3); // something else in between
    assert.deepEqual(makeChunk(again, legend, cx, cy), a);
    assert.deepEqual(chunkHomes(again, legend, cx, cy, all), chunkHomes(land, legend, cx, cy, all));
  }
  const kinds = Object.keys(content.raw.npcs.kinds);
  const lands = content.spawns.filter((s) => s.id.includes('@'));
  assert.ok(lands.length > 100 && lands.every((s) => kinds.includes(content.npcKinds[s.kind].id)), 'creatures only of kinds npcs.json has');
});

test('the strip\'s index agrees with the chunks it was made from', () => {
  assert.equal(land.index.key, stripKey(land, legend, strip), 'the index is stale: run node tools/strip-index.mjs');
  const all = new Set(Object.values(land.ranges).map((r) => r.kind));
  const inside = SAMPLES.filter(([cx, cy]) => cx * CHUNK >= strip.x && cy * CHUNK >= strip.y);
  for (const [cx, cy] of inside) {
    const { ch, homes } = chunkAndHomes(land, legend, cx, cy, all);
    const x0 = cx * CHUNK - strip.x, y0 = cy * CHUNK - strip.y;
    const inChunk = ([x, y]) => x >= x0 && y >= y0 && x < x0 + CHUNK && y < y0 + CHUNK;
    const nodes = [];
    for (let t = 0; t < CHUNK * CHUNK; t++) if (legend.chars[String.fromCharCode(ch[t])]?.node) nodes.push([x0 + (t & 31), y0 + (t >> 5), String.fromCharCode(ch[t])]);
    assert.deepEqual(land.index.nodes.filter(inChunk), nodes, `chunk ${cx}, ${cy}'s nodes`);
    // the index leaves out the homes that cannot be walked to from the landing
    const made = homes.map((o) => JSON.stringify([o.kind, o.x - strip.x, o.y - strip.y, o.id]));
    for (const h of land.index.homes.filter(([, x, y]) => inChunk([x, y]))) assert.ok(made.includes(JSON.stringify(h)), `chunk ${cx}, ${cy}'s home ${h[3]}`);
  }
  // and the map hands the same tiles
  for (const [cx, cy] of inside.slice(0, 30)) assert.deepEqual(map.chars(cx - strip.x / CHUNK, cy - strip.y / CHUNK), makeChunk(land, legend, cx, cy));
});

// Every tile that can be walked to from (sx, sy), four ways, over the whole strip.
function reach(sx, sy) {
  const { w, h } = map, seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  seen[sy * w + sx] = 1; queue[tail++] = sy * w + sx;
  while (head < tail) {
    const i = queue[head++], x = i % w, y = (i / w) | 0;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (map.blockedAt(nx, ny)) continue;
      const j = ny * w + nx;
      if (!seen[j]) { seen[j] = 1; queue[tail++] = j; }
    }
  }
  return seen;
}
const fromLanding = (() => { let r = null; return () => (r ||= reach(...map.marks['start.landing'])); })();

const PLACES = ['start.olun', 'start.ise', 'start.maro', 'start.fen', 'start.tam', 'start.landing', 'start.fire',
  'wreck.door', 'wreck.heart', 'ferry.quay', 'ferry.nets', 'ferry.fire', 'ford.cairn', 'village.well', 'fogroad.hut',
  'hull.camp', 'hull.heart', 'kiln.gate', 'kiln.furnace', 'kiln.yard', 'kiln.stone', 'hut.door', 'fogtop.cairn',
  'watch.gate', 'watch.beacon', 'watch.far'];

test('every mark of strip.md\'s places is in the window or marks.json, and the window\'s can be walked to', () => {
  const marks = JSON.parse(readFileSync(new URL('../content/land/world/marks.json', import.meta.url), 'utf8'));
  for (const m of PLACES) assert.ok(map.marks[m] || marks[m], `no mark "${m}"`);
  for (const [m, p] of Object.entries(land.marks)) assert.deepEqual([marks[m].x, marks[m].y], p, `marks.json is stale at "${m}": run node tools/marks.mjs`);
  const [sx, sy] = map.marks['start.landing'];
  assert.deepEqual(content.rules.start, [sx, sy], 'the start is the landing');
  const seen = fromLanding();
  // all but the hollow's, which only a ship reaches
  const cannot = Object.entries(map.marks).filter(([m, [x, y]]) => !seen[y * map.w + x] && !m.startsWith('hollow.')).map(([m]) => m);
  assert.deepEqual(cannot, [], 'marks that cannot be walked to from the landing');
  for (const m of ['hollow.middle', 'hollow.nw', 'hollow.se']) assert.ok(!seen[map.marks[m][1] * map.w + map.marks[m][0]], `${m} cannot be walked to`);
  for (const id of ['olun', 'ise', 'maro', 'fen', 'tam']) {
    const s = content.spawns.find((sp) => sp.id === id);
    assert.deepEqual([s.x, s.y], map.marks['start.' + id], `${id} stands at start.${id}`);
  }
});

// The distance from a tile's middle to the edge of the nearest road, worked out plainly.
function roadEdge(x, y) {
  let best = Infinity;
  for (const r of land.lines.roads) for (let i = 1; i < r.pts.length; i++) {
    const o = r.w % 2 ? 0.5 : 0, [ax, ay] = r.pts[i - 1].map((v) => v + o), [bx, by] = r.pts[i].map((v) => v + o);
    const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, px = x + 0.5, py = y + 0.5;
    const t = L ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0;
    best = Math.min(best, Math.hypot(px - ax - t * vx, py - ay - t * vy) - r.w / 2);
  }
  return best;
}

test('no creature that attacks first has a home nearer a road than its row says', () => {
  const attackers = Object.values(land.ranges).filter((r) => r.attacks);
  const kinds = new Set(attackers.map((r) => r.kind));
  let homes = 0;
  // every chunk along the roads of the strip, and the samples
  const seen = new Set();
  const chunks = [...SAMPLES];
  for (const r of land.lines.roads) for (const [x, y] of r.pts) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) chunks.push([(x >> 5) + dx, (y >> 5) + dy]);
  for (const [cx, cy] of chunks) {
    if (seen.has(cx * 1000 + cy)) continue;
    seen.add(cx * 1000 + cy);
    for (const o of chunkHomes(land, legend, cx, cy, kinds)) {
      const row = attackers.find((r) => r.kind === o.kind);
      assert.ok(roadEdge(o.x, o.y) >= row.road - 1e-9, `${o.id} is ${roadEdge(o.x, o.y).toFixed(1)} tiles from a road, under ${row.road}`);
      homes++;
    }
  }
  assert.ok(homes > 0, 'some attackers have homes to check');
});

test('the map is the strip, and past its edges is blocked, so nobody walks out', () => {
  assert.deepEqual([map.ox, map.oy, map.w, map.h], [strip.x, strip.y, strip.w, strip.h]);
  for (const [x, y] of [[-1, 10], [10, -1], [map.w, 10], [10, map.h], [-5, -5]]) {
    assert.equal(map.blockedAt(x, y), 1, `open at ${x}, ${y}`);
    assert.equal(map.solidAt(x, y), 1);
    assert.equal(map.nodeIdAt(x, y), -1);
  }
});

test('a chunk is made in under about a millisecond', () => {
  for (const [cx, cy] of SAMPLES.slice(0, 20)) makeChunk(land, legend, cx, cy); // warm up
  const t0 = performance.now();
  for (const [cx, cy] of SAMPLES) makeChunk(land, legend, cx, cy);
  const ms = (performance.now() - t0) / SAMPLES.length;
  console.log(`makeChunk: ${ms.toFixed(3)} ms a chunk over ${SAMPLES.length} chunks`);
  assert.ok(ms < 1.5, `${ms.toFixed(3)} ms a chunk`);
});
