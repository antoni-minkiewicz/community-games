// The whole land's skeleton: our PNG reader and writer, the tool giving the same bytes each
// run, and the places and lines it writes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync, deflateSync } from 'node:zlib';
import { decodePng, encodePng, inflateBrowser } from '../src/sim/land/png.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const world = join(root, 'content/land/world');
const plan = JSON.parse(readFileSync(join(root, 'content/land/plan.json'), 'utf8'));

// A field with smooth runs, steps and noise, so rows take every filter type.
function field(w, h, max, seed) {
  const d = max > 255 ? new Uint16Array(w * h) : new Uint8Array(w * h);
  let s = seed;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const kind = y % 4;
    d[y * w + x] = kind === 0 ? x * 7 % (max + 1) : kind === 1 ? (y * 13) % (max + 1) : kind === 2 ? s % (max + 1) : (x * y) % (max + 1);
  }
  return d;
}

for (const depth of [8, 16]) {
  test(`png: ${depth}-bit grey goes out and comes back the same`, async () => {
    const w = 37, h = 23, data = field(w, h, depth === 16 ? 65535 : 255, depth);
    const bytes = encodePng({ w, h, depth, channels: 1, data }, deflateSync);
    const back = decodePng(bytes, inflateSync);
    assert.deepEqual([back.w, back.h, back.depth, back.channels], [w, h, depth, 1]);
    assert.deepEqual(Array.from(back.data), Array.from(data));
    // the browser's way, through DecompressionStream
    const again = await decodePng(bytes, inflateBrowser);
    assert.deepEqual(Array.from(again.data), Array.from(data));
    const filters = new Set();
    const raw = inflateSync(bytes.subarray(33 + 8, bytes.length - 12 - 4));
    for (let y = 0; y < h; y++) filters.add(raw[y * (w * depth / 8 + 1)]);
    assert.ok(filters.size >= 3, `rows used filters ${[...filters]}`);
  });
}

test('png: the committed fields read back at the sizes the contract gives', () => {
  for (const [f, size, depth] of [['height.png', 1024, 16], ['ground.png', 1024, 8], ['region.png', 1024, 8],
    ['wet.png', 1024, 8], ['heat.png', 1024, 8], ['fog.png', 1024, 8], ['small/height.png', 256, 16]]) {
    const p = decodePng(readFileSync(join(world, f)), inflateSync);
    assert.deepEqual([p.w, p.h, p.depth, p.channels], [size, size, depth, 1], f);
  }
});

const files = (dir, at = '') => readdirSync(join(dir, at)).sort().flatMap((f) =>
  statSync(join(dir, at, f)).isDirectory() ? files(dir, join(at, f)) : [join(at, f)]);

test('the tool run twice gives the same bytes, and the same as what is committed', { timeout: 120000 }, async () => {
  const run = promisify(execFile);
  const dirs = [mkdtempSync(join(tmpdir(), 'land-a-')), mkdtempSync(join(tmpdir(), 'land-b-'))];
  try {
    await Promise.all(dirs.map((d) => run(process.execPath, ['tools/land.mjs', '--no-previews', '--out', d], { cwd: root })));
    // tools/marks.mjs and tools/strip-index.mjs make these
    const names = files(world).filter((f) => f !== 'marks.json' && f !== 'strip.json');
    assert.deepEqual(files(dirs[0]), names);
    assert.deepEqual(files(dirs[1]), names);
    for (const f of names) {
      const a = readFileSync(join(dirs[0], f));
      assert.ok(a.equals(readFileSync(join(dirs[1], f))), `${f} differs between two runs`);
      assert.ok(a.equals(readFileSync(join(world, f))), `${f} differs from the committed file: run node tools/land.mjs`);
    }
  } finally {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  }
});

test('every site is inside the strip and on land', () => {
  const sites = JSON.parse(readFileSync(join(world, 'sites.json'), 'utf8'));
  const h = decodePng(readFileSync(join(world, 'height.png')), inflateSync).data;
  const s = plan.strip, T = plan.cell, N = plan.size / T;
  const pins = JSON.parse(readFileSync(join(root, 'content/land/pins.json'), 'utf8')).pins;
  assert.deepEqual(sites.map((p) => p.name), pins.map((p) => p.name));
  for (const p of sites) {
    assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y), p.name);
    assert.ok(p.x >= s.x && p.x < s.x + s.w && p.y >= s.y && p.y < s.y + s.h, `${p.name} at ${p.x}, ${p.y} is outside the strip`);
    const m = h[Math.floor(p.y / T) * N + Math.floor(p.x / T)] / 16 - 512;
    assert.ok(m >= plan.sea, `${p.name} is under the sea (${m} m)`);
    assert.ok(p.region >= 1 && p.region <= 3, `${p.name} is in no region of the strip`);
  }
});

test('lines: every point is a whole tile on the land, every width a whole number', () => {
  const lines = JSON.parse(readFileSync(join(world, 'lines.json'), 'utf8'));
  const check = (pts, what) => {
    assert.ok(pts.length >= 2, what);
    for (const [x, y] of pts) assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < plan.size && y < plan.size, `${what}: ${x}, ${y}`);
  };
  for (const r of lines.rivers) { check(r.pts, 'river'); assert.ok(Number.isInteger(r.w)); }
  for (const r of lines.roads) {
    check(r.pts, r.name);
    assert.ok(Number.isInteger(r.w) && r.rank >= 1 && r.rank <= 5, r.name);
  }
  check(lines.scar.pts, 'the scar');
  assert.equal(lines.scar.w, 40);
  for (const u of lines.hulls) assert.ok([u.x, u.y, u.len, u.dir].every(Number.isInteger), 'hull');
  assert.ok(lines.rivers.some((r) => r.name === 'the river'));
});

test('the window is 512 x 512, chunk-aligned, and holds the settlement', () => {
  const w = plan.window, sites = JSON.parse(readFileSync(join(world, 'sites.json'), 'utf8'));
  assert.deepEqual([w.w, w.h, w.x % 32, w.y % 32], [512, 512, 0, 0]);
  const s = sites.find((p) => p.name === 'settlement');
  assert.ok(s.x >= w.x && s.x < w.x + w.w && s.y >= w.y && s.y < w.y + w.h);
});
