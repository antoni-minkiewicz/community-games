import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { startContent } from './helpers.js';
import { createTable, addRow, removeRow, saveTable, loadTable, hashTable, copyTable } from '../src/sim/table.js';
import { rand } from '../src/sim/rng.js';
import { parseMap, printMap } from '../src/sim/map.js';
import { flood, pathTo, canStep } from '../src/sim/path.js';

test('a table saved and loaded hashes the same', () => {
  const t = createTable([['a'], ['b'], ['v', 4]], 2);
  for (let i = 0; i < 10; i++) { const r = addRow(t); t.cols.a[r] = i * 7; t.cols.v[r * 4 + 2] = -i; }
  removeRow(t, 3); removeRow(t, 9);
  const u = loadTable(createTable([['a'], ['b'], ['v', 4]]), JSON.parse(JSON.stringify(saveTable(t))));
  assert.equal(hashTable(u), hashTable(t));
  assert.equal(hashTable(copyTable(t)), hashTable(t));
  assert.equal(addRow(u), 3, 'the lowest free row is reused');
});

test('dice have no memory', () => {
  assert.equal(rand(1, 2, 3, 4), rand(1, 2, 3, 4));
  assert.notEqual(rand(1, 2, 3, 4), rand(1, 2, 3, 5));
});

test('the map prints back to the same characters', () => {
  const text = readFileSync(new URL('../content/maps/start.map.txt', import.meta.url), 'utf8');
  assert.equal(printMap(startContent.map, startContent.raw.legend), text.trimEnd());
});

// The slow, obviously correct search: breadth first on objects and text keys.
function slowPath(map, sx, sy, tx, ty) {
  const seen = new Map([[`${sx},${sy}`, 0]]);
  let frontier = [[sx, sy]];
  while (frontier.length) {
    const next = [];
    for (const [x, y] of frontier) {
      if (x === tx && y === ty) return seen.get(`${x},${y}`);
      for (let d = 0; d < 8; d++) {
        if (!canStep(map, x, y, d)) continue;
        const nx = x + [-1, 1, 0, 0, -1, 1, -1, 1][d], ny = y + [0, 0, 1, -1, 1, 1, -1, -1][d];
        const k = `${nx},${ny}`;
        if (seen.has(k)) continue;
        seen.set(k, seen.get(`${x},${y}`) + 1);
        next.push([nx, ny]);
      }
    }
    frontier = next;
  }
  return -1;
}

test('paths match the slow search on 1 000 random maps', () => {
  let s = 99;
  const r = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  const legend = { tiles: { g: {}, w: {} }, chars: { '.': { tile: 'g' }, '#': { tile: 'w', blocked: true } } };
  for (let m = 0; m < 1000; m++) {
    const w = 8 + ((r() * 20) | 0), h = 8 + ((r() * 20) | 0), dens = r() * 0.45;
    const lines = [];
    for (let y = 0; y < h; y++) { let l = ''; for (let x = 0; x < w; x++) l += r() < dens ? '#' : '.'; lines.push(l); }
    const map = parseMap(lines.join('\n'), legend);
    const sx = (r() * w) | 0, sy = (r() * h) | 0, tx = (r() * w) | 0, ty = (r() * h) | 0;
    if (map.blocked[sy * w + sx] || map.blocked[ty * w + tx]) continue;
    const fast = flood(map, sx, sy, tx, ty, 0);
    const slow = slowPath(map, sx, sy, tx, ty);
    assert.equal(fast ? fast.length / 2 - 1 : -1, slow, `map ${m}`);
    const sameArea = map.label[sy * w + sx] === map.label[ty * w + tx];
    assert.equal(sameArea, slow >= 0, `labels agree on map ${m}`);
    if (fast) for (let i = 2; i < fast.length; i += 2) {
      assert.ok(Math.max(Math.abs(fast[i] - fast[i - 2]), Math.abs(fast[i + 1] - fast[i - 1])) === 1);
    }
  }
});

test('a click on water snaps to the nearest reachable tile', () => {
  const map = startContent.map; // the old map's lake
  const [sx, sy] = startContent.rules.start;
  const lake = map.chars.findIndex((l) => l.includes('~~~~~~~~~~'));
  const tx = map.chars[lake].indexOf('~~~~~~~~~~') + 5;
  const p = pathTo(map, sx, sy, tx, lake);
  assert.ok(p, 'a path to the shore');
  const ex = p[p.length - 2], ey = p[p.length - 1];
  assert.equal(map.blocked[ey * map.w + ex], 0);
});

test('the simulation is pure', () => {
  const dir = new URL('../src/sim/', import.meta.url);
  const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));
  // (a property or a file of the same name, plan.window or land/window.js, is not the browser's global)
  const forbidden = /Math\.random|\bDate\b|performance|setTimeout|setInterval|(?<![./])\bwindow\b|\bdocument\b|\bprocess\b|\bfetch\b/;
  for (const f of files) {
    const src = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!forbidden.test(src), `${f} uses something outside the rules: ${src.match(forbidden)}`);
    for (const m of src.matchAll(/from\s+'([^']+)'/g)) {
      const depth = f.split('/').length - 1;
      const up = (m[1].match(/\.\.\//g) || []).length;
      assert.ok(m[1].startsWith('.') && up <= depth, `${f} imports from outside src/sim: ${m[1]}`);
    }
  }
});
