// The chunk function and the window (src/sim/land/): the same land always gives the same
// tiles and homes, every promised mark exists and can be walked to, attackers keep off the
// roads, nobody walks off the window, and a chunk is quick to make.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landContent as content } from './helpers.js';
import { landFromDisk } from '../src/node-content.js';
import { makeChunk, chunkHomes, CHUNK } from '../src/sim/land/chunk.js';
import { buildWindow } from '../src/sim/land/window.js';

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
const HASH = 2226470911;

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
  const w = buildWindow(again, legend, content.nodeKindId, again.plan.window, kinds);
  assert.deepEqual(w.homes, map.homes, 'the window has the same homes');
  assert.deepEqual(w.chars, map.chars);
  assert.ok(map.homes.every((o) => kinds.includes(o.kind)), 'homes only for kinds npcs.json has');
});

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
  const home = map.label[sy * map.w + sx];
  assert.ok(home > 0);
  for (const [m, [x, y]] of Object.entries(map.marks)) {
    assert.equal(map.label[y * map.w + x], home, `"${m}" cannot be walked to from the landing`);
  }
  for (const id of ['olun', 'ise', 'maro', 'fen', 'tam']) {
    const s = content.spawns.find((sp) => sp.id === id);
    assert.deepEqual([s.x, s.y], map.marks['start.' + id], `${id} stands at start.${id}`);
  }
});

// Walking the roads: from one mark to another, four ways over open tiles, keeping within
// three tiles of a road's line or inside a place's stamp. Outside the window too.
test('the roads can be walked: the wreck to the hull field, the landing to Kiln and Ferry, Kiln to the Watch', () => {
  const blocked = new Uint8Array(128);
  for (const [c, d] of Object.entries(legend.chars)) if (d.blocked) blocked[c.charCodeAt(0)] = 1;
  const lane = new Set(), key = (x, y) => y * 65536 + x;
  for (const r of land.lines.roads) for (let i = 1; i < r.pts.length; i++) {
    const [ax, ay] = r.pts[i - 1], [bx, by] = r.pts[i], n = Math.ceil(Math.hypot(bx - ax, by - ay)) || 1;
    for (let t = 0; t <= n; t++) {
      const x = Math.round(ax + ((bx - ax) * t) / n), y = Math.round(ay + ((by - ay) * t) / n);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) lane.add(key(x + dx, y + dy));
    }
  }
  for (const s of land.placed) for (let y = s.y0; y < s.y0 + s.h; y++) for (let x = s.x0; x < s.x0 + s.w; x++) lane.add(key(x, y));
  const chunks = new Map();
  const open = (x, y) => {
    if (!lane.has(key(x, y))) return false;
    const ck = key(x >> 5, y >> 5);
    if (!chunks.has(ck)) chunks.set(ck, makeChunk(land, legend, x >> 5, y >> 5));
    return !blocked[chunks.get(ck)[(y & 31) * CHUNK + (x & 31)]];
  };
  for (const [a, b] of [['wreck.door', 'hull.camp'], ['start.landing', 'kiln.gate'], ['kiln.gate', 'watch.gate'], ['start.landing', 'ferry.quay']]) {
    const [ax, ay] = land.marks[a], [bx, by] = land.marks[b];
    const seen = new Set([key(ax, ay)]);
    let front = [[ax, ay]], steps = -1;
    for (let d = 1; front.length && steps < 0; d++) {
      const next = [];
      for (const [x, y] of front) for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const k = key(nx, ny);
        if (seen.has(k)) continue;
        if (nx === bx && ny === by) { steps = d; break; }
        if (!open(nx, ny)) continue;
        seen.add(k); next.push([nx, ny]);
      }
      front = next;
    }
    assert.ok(steps > 0, `no walk by road from ${a} to ${b}`);
    console.log(`by road ${a} to ${b}: ${steps} tiles`);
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

test('the window\'s edges are blocked or water, so nobody walks out', () => {
  for (let x = 0; x < map.w; x++) for (const y of [0, map.h - 1]) assert.ok(map.blocked[y * map.w + x], `open at ${x}, ${y}`);
  for (let y = 0; y < map.h; y++) for (const x of [0, map.w - 1]) assert.ok(map.blocked[y * map.w + x], `open at ${x}, ${y}`);
  assert.deepEqual([map.ox, map.oy, map.w, map.h], [land.plan.window.x, land.plan.window.y, land.plan.window.w, land.plan.window.h]);
});

test('a chunk is made in under about a millisecond', () => {
  for (const [cx, cy] of SAMPLES.slice(0, 20)) makeChunk(land, legend, cx, cy); // warm up
  const t0 = performance.now();
  for (const [cx, cy] of SAMPLES) makeChunk(land, legend, cx, cy);
  const ms = (performance.now() - t0) / SAMPLES.length;
  console.log(`makeChunk: ${ms.toFixed(3)} ms a chunk over ${SAMPLES.length} chunks`);
  assert.ok(ms < 1.5, `${ms.toFixed(3)} ms a chunk`);
});
