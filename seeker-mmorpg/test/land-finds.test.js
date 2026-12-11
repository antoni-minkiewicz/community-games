// Things to come across (src/sim/land/finds.js, content/land/finds.json): a chunk's finds are
// the same whatever was made before it, a piece that lies over a chunk border is whole,
// nothing stands on or by a road or in a place, each kind is neither missing nor everywhere,
// and the roads of regions 1 and 2 never go long without something near.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landFromDisk } from '../src/node-content.js';
import { makeChunk, CHUNK } from '../src/sim/land/chunk.js';
import { findsIn } from '../src/sim/land/finds.js';

const land = await landFromDisk();
const legend = JSON.parse(readFileSync(new URL('../content/legend.json', import.meta.url), 'utf8'));
const table = land.finds, strip = land.plan.strip;
const all = findsIn(land, strip.x, strip.y, strip.x + strip.w, strip.y + strip.h);
const name = (p) => (p.way ? `${p.kind} by the way` : p.kind);
const count = (list) => { const c = {}; for (const p of list) c[name(p)] = (c[name(p)] || 0) + 1; return c; };
const chunkOf = (v) => Math.floor(v / CHUNK);

const made = new Map();
function tileAt(x, y, from = land, keep = made) {
  const key = chunkOf(y) * 65536 + chunkOf(x);
  if (!keep.has(key)) keep.set(key, makeChunk(from, legend, chunkOf(x), chunkOf(y)));
  return keep.get(key)[(y - chunkOf(y) * CHUNK) * CHUNK + x - chunkOf(x) * CHUNK];
}

// Tiles from a tile's middle to the edge of the nearest road, worked out plainly.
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
const byPlace = (x, y, by) => land.placed.some((s) => x >= s.x0 - by && y >= s.y0 - by && x < s.x0 + s.w + by && y < s.y0 + s.h + by);

test('finds.json: every character is in the legend and blocks, and the numbers are whole', () => {
  const chars = [];
  // the ribs one walks through, and the old road one walks on
  assert.ok(legend.chars[table.kinds.bones.char] && !legend.chars[table.kinds.bones.char].blocked, 'the ribs do not block');
  assert.ok(legend.chars[table.line.road.char] && !legend.chars[table.line.road.char].blocked, 'the old road does not block');
  for (const [n, r] of Object.entries(table.kinds)) {
    for (const key of ['char', 'with', 'middle', 'light', 'post', 'head', 'shelter', 'crate', 'rubble']) if (r[key] && !(n === 'bones' && key === 'char')) chars.push([n, r[key]]);
    for (const c of r.inside || []) chars.push([n, c]);
    assert.ok(r.way || r.far, `${n} is placed neither by the way nor off it`);
  }
  for (const key of ['pylon', 'down', 'light']) chars.push(['line', table.line[key]]);
  for (const [n, c] of chars) assert.ok(legend.chars[c]?.blocked, `${n}: "${c}" is not a blocking legend character`);
  assert.equal(table.cell % 16, 0, 'the grid is whole cells of the fields');
  assert.ok(Number.isInteger(table.density) && table.density > 0);
  assert.ok(table.lines.length >= 1 && table.lines.length <= 2, 'one or two old lines');
});

test('the same chunk made twice, and made after its neighbours, has the same tiles', async () => {
  const picked = all.filter((_, i) => i % 9 === 0);
  assert.ok(picked.length >= 15);
  const other = await landFromDisk();
  for (const p of picked) {
    const cx = chunkOf(p.x), cy = chunkOf(p.y);
    const first = makeChunk(land, legend, cx, cy);
    // on a land that has made nothing yet: the neighbours first, then the chunk
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) makeChunk(other, legend, cx + dx, cy + dy);
    assert.deepEqual(makeChunk(other, legend, cx, cy), first, `chunk ${cx}, ${cy} with a ${p.kind}`);
    assert.deepEqual(makeChunk(land, legend, cx, cy), first);
  }
});

test('every piece is whole in the chunks, those that lie over a chunk border too', () => {
  const over = all.filter((p) => new Set(p.tiles.map(([x, y]) => chunkOf(y) * 65536 + chunkOf(x))).size > 1);
  console.log(`pieces over a chunk border: ${JSON.stringify(count(over))}`);
  assert.ok(over.length >= 8, 'some pieces lie over a border');
  assert.ok(over.some((p) => p.tiles.length >= 5), 'a large piece among them');
  // one known piece, its four chunks made on a land that has made nothing else
  const p = over.find((q) => q.tiles.length >= 5 && !q.under), fresh = new Map();
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) tileAt(p.x - 16 + cx * 32, p.y - 16 + cy * 32, land, fresh);
  for (const [x, y, c] of p.tiles) assert.equal(tileAt(x, y, land, fresh), c, `the ${p.kind} at ${p.x}, ${p.y} lacks its tile at ${x}, ${y}`);
  // (the old road only where the wood has not closed over it)
  const closed = new Set(Object.entries(legend.chars).filter(([, v]) => v.blocked).map(([k]) => k.charCodeAt(0)));
  for (const q of all) for (const [x, y, c] of q.tiles) if (!q.under || !closed.has(tileAt(x, y))) assert.equal(tileAt(x, y), c, `the ${q.kind} at ${q.x}, ${q.y} lacks its tile at ${x}, ${y}`);
});

test('nothing stands on a road, within 2 tiles of one, or in or by a place', () => {
  for (const p of all) for (const [x, y] of p.tiles) {
    assert.ok(roadEdge(x, y) > 2, `the ${p.kind} at ${p.x}, ${p.y}: a tile ${roadEdge(x, y).toFixed(1)} from a road`);
    assert.ok(!byPlace(x, y, table.keep.stamp), `the ${p.kind} at ${p.x}, ${p.y} is by a place`);
  }
  // and looking at the chunks along the roads themselves: no pylon, machine or lamp by the road
  // that the list above does not know of
  const only = new Set([table.line.pylon, table.line.down, table.kinds.machine.char, table.kinds.lamp.char, table.kinds.camp.char, table.kinds.camp.shelter].map((c) => c.charCodeAt(0)));
  const known = new Set(all.flatMap((p) => p.tiles.map(([x, y]) => y * 65536 + x)));
  const seen = new Set();
  let found = 0;
  for (const r of land.lines.roads) for (const [px, py] of r.pts) {
    const cx = chunkOf(px), cy = chunkOf(py);
    if (seen.has(cy * 65536 + cx)) continue;
    seen.add(cy * 65536 + cx);
    for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
      const x = cx * CHUNK + tx, y = cy * CHUNK + ty;
      if (!only.has(tileAt(x, y)) || byPlace(x, y, 0)) continue;
      found++;
      assert.ok(known.has(y * 65536 + x), `a find at ${x}, ${y} that no piece owns`);
      assert.ok(roadEdge(x, y) > 2, `a find at ${x}, ${y} by the road`);
    }
  }
  assert.ok(found > 10, 'some finds stand in the chunks the roads pass through');
});

test('each kind over the strip: there, and not everywhere; fewer on the high ground', () => {
  const c = count(all);
  console.log(`finds over the strip (${all.length}): ${JSON.stringify(c)}`);
  const BOUNDS = {
    pylon: [50, 90], ring: [5, 25], vigil: [2, 12], machine: [6, 40], ruin: [6, 40], shard: [12, 70], cairn: [8, 50], markers: [5, 40],
    'lamp by the way': [15, 45], 'waystone by the way': [2, 15], 'markers by the way': [2, 15], 'machine by the way': [2, 15],
    'ruin by the way': [2, 15], 'shard by the way': [1, 15],
    'old road': [40, 140], bones: [5, 30], tower: [5, 25], camp: [8, 40], 'camp by the way': [0, 10], 'tied pine': [6, 35],
  };
  for (const [k, [lo, hi]] of Object.entries(BOUNDS)) assert.ok((c[k] | 0) >= lo && (c[k] | 0) <= hi, `${k}: ${c[k] | 0}, outside ${lo} to ${hi}`);
  for (const k of Object.keys(c)) assert.ok(BOUNDS[k], `${k} has no bounds here`);
  const region = (p) => land.region[(p.y >> 4) * land.N + (p.x >> 4)];
  const per = [1, 2, 3].map((r) => all.filter((p) => p.kind !== 'old road' && region(p) === r).length);
  console.log(`by region: ${per.join(', ')}`);
  assert.ok(per[2] * 2 < per[0] && per[2] * 2 < per[1], 'the climb is the quiet one');
  // the old line: fallen about one in four, and a line long enough to run out of sight
  const pylons = all.filter((p) => p.kind === 'pylon'), down = pylons.filter((p) => p.tiles[0][2] === table.line.down.charCodeAt(0)).length;
  assert.ok(down * 8 > pylons.length && down * 2 < pylons.length, `${down} of ${pylons.length} pylons fallen`);
  // a ring is five to seven stones round an offering stone, well off the road
  for (const p of all.filter((q) => q.kind === 'ring')) {
    assert.ok(p.tiles.length >= 6 && p.tiles.length <= 8);
    assert.ok(roadEdge(p.x, p.y) >= table.kinds.ring.far.road[0] - 1, 'a ring is well off the road');
  }
});

// Walking each road tile by tile: the longest stretch, in regions 1 and 2, with no find within
// 25 tiles and no place within 25.
const LONGEST = 320;
test(`by the roads of regions 1 and 2, never more than ${LONGEST} tiles with nothing within 25`, () => {
  const tiles = all.flatMap((p) => p.tiles);
  for (const road of land.lines.roads) {
    let gap = 0, worst = 0, where = null, met = 0, was = false, len = 0;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, ay] = road.pts[i - 1], [bx, by] = road.pts[i], L = Math.round(Math.hypot(bx - ax, by - ay));
      for (let t = 0; t < L; t++) {
        const x = ax + Math.round(((bx - ax) * t) / L), y = ay + Math.round(((by - ay) * t) / L);
        const r = land.region[(y >> 4) * land.N + (x >> 4)];
        const hit = tiles.some(([tx, ty]) => (tx - x) ** 2 + (ty - y) ** 2 <= 25 * 25);
        if (r === 1 || r === 2) { len++; if (hit && !was) met++; }
        was = hit;
        if (hit || (r !== 1 && r !== 2) || byPlace(x, y, 25)) gap = 0;
        else if (++gap > worst) { worst = gap; where = [x, y]; }
      }
    }
    console.log(`${road.name}: ${len} tiles in regions 1 and 2, something near ${met} times, the longest stretch with nothing ${worst}${where ? ` (ending at ${where})` : ''}`);
    assert.ok(worst < LONGEST, `${road.name}: ${worst} tiles with nothing, ending at ${where}`);
    if (len > 1000) assert.ok(len / met >= 100 && len / met <= 300, `${road.name}: something every ${Math.round(len / met)} tiles`);
  }
});

test('working out every piece of the strip is quick, and most chunks have none', () => {
  const t0 = performance.now();
  land._finds = null;
  findsIn(land, strip.x, strip.y, strip.x + strip.w, strip.y + strip.h);
  const ms = performance.now() - t0;
  console.log(`every piece of the strip: ${ms.toFixed(0)} ms`);
  assert.ok(ms < 1500);
  const chunks = new Set();
  for (const p of all) for (const [x, y] of p.tiles) chunks.add(chunkOf(y) * 65536 + chunkOf(x));
  assert.ok(chunks.size * 20 < (strip.w / CHUNK) * (strip.h / CHUNK), `${chunks.size} chunks hold a find`);
});
