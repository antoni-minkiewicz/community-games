// The land's hand-made content: stamps with their marks, the legend's plants, and the
// growth and creature tables, checked against each other and the contract (strip-build.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { parseStamp } from '../src/sim/land/stamp.js';
import { PAL } from '../src/client/gfx/palette.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const legend = JSON.parse(read('content/legend.json'));
const growth = JSON.parse(read('content/land/growth.json'));
const ranges = JSON.parse(read('content/land/ranges.json'));

// The ground classes and regions, from fields.json once the tool has made it, else the contract.
const FIELDS = new URL('../content/land/world/fields.json', import.meta.url);
const fields = existsSync(FIELDS) ? JSON.parse(readFileSync(FIELDS, 'utf8')) : {
  ground: ['deep sea', 'sea', 'sand', 'tidal flat', 'marsh', 'moss', 'fog pines', 'open pines',
    'burn', 'burn edge', 'hot ground', 'heather', 'tree line', 'scree', 'snow', 'rock',
    'river', 'lake', 'ash', 'salt', 'ice'],
  regions: ['', 'the warm shore', 'the hot ground', 'the climb'],
};
const NEAR = ['sea', 'high water', 'river', 'still water', 'scar', 'road', 'vent', 'hull', 'kiln', 'tree line', 'snow line', 'pine edge', 'cliff'];

const STAMPS = ['settlement', 'wreck', 'ferry', 'ford', 'village', 'fogroad', 'hullfield', 'kiln', 'lasthut', 'fogtop', 'watch'];
const PROMISED = [
  'start.olun', 'start.ise', 'start.maro', 'start.fen', 'start.tam', 'start.landing', 'start.fire',
  'wreck.door', 'wreck.heart', 'ferry.quay', 'ferry.nets', 'ferry.fire', 'ford.cairn', 'village.well',
  'fogroad.hut', 'hull.camp', 'hull.heart', 'kiln.gate', 'kiln.furnace', 'kiln.yard', 'kiln.stone',
  'hut.door', 'fogtop.cairn', 'watch.gate', 'watch.beacon', 'watch.far',
  // the outdoor spots of the class spirits (classes.md)
  'spirit.fogline', 'spirit.pines', 'spirit.shore', 'spirit.headland', 'spirit.rocks', 'spirit.vents',
];

const dir = new URL('../content/places/', import.meta.url);
const stamps = readdirSync(dir).filter((f) => f.endsWith('.map.txt')).map((f) => {
  const name = f.replace('.map.txt', '');
  return parseStamp(readFileSync(new URL(f, dir), 'utf8'), name);
});

test('every stamp the land pins exists and parses', () => {
  const names = stamps.map((s) => s.name);
  for (const n of STAMPS) assert.ok(names.includes(n), `no stamp "${n}"`);
  for (const s of stamps) assert.ok(s.w > 0 && s.h > 0 && s.w <= 100 && s.h <= 120, `${s.name} is ${s.w} x ${s.h}`);
});

test('every character in every stamp is "_" or in the legend', () => {
  for (const s of stamps) s.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    assert.ok(ch === '_' || legend.chars[ch], `${s.name}: "${ch}" at ${x},${y} is not in the legend`);
  }));
});

test('every mark is named once in the whole land, and stands on open ground', () => {
  const seen = {};
  for (const s of stamps) for (const [m, [x, y]] of Object.entries(s.marks)) {
    assert.ok(!seen[m], `mark "${m}" is in both ${seen[m]} and ${s.name}`);
    seen[m] = s.name;
    const ch = s.rows[y][x];
    assert.ok(ch !== '_' && !legend.chars[ch].blocked, `${s.name}: mark "${m}" stands on "${ch}"`);
  }
  for (const m of PROMISED) assert.ok(seen[m], `the promised mark "${m}" is missing`);
});

test('the stamp parser says what is wrong', () => {
  assert.throws(() => parseStamp('@anchor 0 0\n---\n...\n..\n', 't'), /row 1 is 2 long/);
  assert.throws(() => parseStamp('@spot 1 1\n@anchor 0 0\n---\n..\n', 't'), /unknown directive "@spot"/);
  assert.throws(() => parseStamp('@anchor 0 0\n@mark a.b 5 0\n---\n..\n', 't'), /mark "a.b" at 5,0 is outside/);
  assert.throws(() => parseStamp('@anchor 0 0\n..\n', 't'), /no "---"/);
  const s = parseStamp('# hi\n@anchor 1 0\n@mark a.b 0 1\n---\n_#\n..\n', 't');
  assert.deepEqual(s, { name: 't', w: 2, h: 2, anchor: [1, 0], marks: { 'a.b': [0, 1] }, rows: ['_#', '..'] });
});

test('the legend: colours exist, and every prop has a drawing entry', () => {
  for (const [n, t] of Object.entries(legend.tiles)) assert.ok(PAL[t.color] !== undefined, `tile ${n}: no colour "${t.color}"`);
  for (const [ch, d] of Object.entries(legend.chars)) {
    assert.ok(legend.tiles[d.tile], `char "${ch}": no tile "${d.tile}"`);
    if (d.prop) assert.ok(legend.props[d.prop], `char "${ch}": prop "${d.prop}" has no entry in legend.props`);
  }
  const shapes = ['conifer', 'broadleaf', 'stump', 'bush', 'tuft', 'rock', 'thing'];
  for (const [n, p] of Object.entries(legend.props)) {
    assert.ok(p.h > 0 && p.w > 0, `prop ${n}: needs h and w`);
    assert.ok(shapes.includes(p.shape), `prop ${n}: shape "${p.shape}"`);
    assert.ok(PAL[p.color] !== undefined, `prop ${n}: no colour "${p.color}"`);
  }
});

const whole = (v) => Number.isInteger(v) && v >= 0;
function checkWhere(name, e) {
  assert.ok(Array.isArray(e.regions) && e.regions.length, `${name}: no regions`);
  for (const r of e.regions) assert.ok(r >= 1 && r < fields.regions.length, `${name}: region ${r}`);
  if (e.ground) for (const g of e.ground) assert.ok(fields.ground.includes(g), `${name}: ground "${g}" is not a ground class`);
  for (const key of ['near', 'also_near']) for (const [what, band] of Object.entries(e[key] || {})) {
    assert.ok(NEAR.includes(what), `${name}: unknown ${key} "${what}"`);
    assert.ok(band.length === 2 && whole(band[0]) && whole(band[1]) && band[0] <= band[1], `${name}: ${key} ${what} ${band}`);
  }
}

// strip.md's sixteen rows, and the rows that make the woods change as you walk (old pines,
// birch and snags on wet ground, windfall and stumps in thickets, stones, ferns, glade cover)
const GROWTH = ['fogpine', 'shorepine', 'reed', 'shrub', 'moss', 'kelp', 'birch', 'blackstump', 'deadpine', 'fern', 'lichen', 'bare',
  'lowpine', 'juniper', 'heather', 'cushionmoss',
  'oldpine', 'oldfogpine', 'mossbirch', 'bogbirch', 'bogsnag', 'snag', 'windfall', 'stump', 'ridgestone', 'cliffstone', 'drystone',
  'climbpine', 'screestone', 'cragstone', 'woodfern', 'hollow', 'gladeheather', 'woodlichen'];

test('growth.json: one rule per row of the growth table, in whole numbers', () => {
  const rows = Object.keys(growth).filter((k) => !k.startsWith('_'));
  assert.deepEqual([...rows].sort(), [...GROWTH].sort(), 'the rows of the growth table');
  assert.deepEqual([...growth._order].sort(), [...rows].sort(), '_order names every row once');
  for (const k of rows) {
    const e = growth[k];
    checkWhere(k, e);
    assert.ok(e.ground && e.ground.length, `${k}: no ground`);
    assert.ok(legend.chars[e.char], `${k}: char "${e.char}" is not in the legend`);
    if (e.tile) assert.equal(legend.chars[e.char].tile, e.tile, `${k}: char and tile disagree`);
    if (e.node) assert.equal(legend.chars[e.char].node, e.node, `${k}: char and node disagree`);
    if (legend.chars[e.char].prop) assert.equal(!!legend.chars[e.char].blocked, !!e.blocks, `${k}: blocks disagrees with the legend`);
    for (const n of ['every', 'every_thin', 'patch_every', 'round', 'fog_min', 'fog_max', 'wet_min', 'wet_max', 'heat_min', 'heat_max', 'stand_min', 'stand_max']) {
      if (n in e) assert.ok(whole(e[n]) && (n.startsWith('every') || n === 'patch_every' ? e[n] > 0 : true), `${k}: ${n} = ${e[n]}`);
    }
  }
});

test('growth.json: the stands rise in order, in whole numbers', () => {
  const s = growth._stands;
  assert.ok(whole(s.size) && s.size > 0 && whole(s.fine) && s.fine > 0 && whole(s.wet) && whole(s.pull), 'size, fine, wet, pull');
  let last = -1;
  for (const [upto, eighths] of s.bands) {
    assert.ok(whole(upto) && upto > last && upto <= 255 && whole(eighths), `band ${upto}, ${eighths}`);
    last = upto;
  }
  assert.equal(last, 255, 'the bands cover the whole field');
  assert.equal(s.bands[0][1], 0, 'the lowest band is a glade');
  for (const k of Object.keys(growth).filter((n) => !n.startsWith('_'))) {
    for (const n of ['stand_min', 'stand_max']) if (n in growth[k]) assert.ok(growth[k][n] <= 255, `${k}: ${n}`);
    if (growth[k].patch) assert.ok(growth[k].patch_every > 0, `${k}: a patch needs patch_every`);
  }
});

test('ranges.json: one range per creature row, in whole numbers', () => {
  const rows = Object.keys(ranges).filter((k) => !k.startsWith('_'));
  // strip.md's creature table, the creatures taken from "More to choose from", and rows that
  // put more of a kind by the road (road_max), so no stretch of it is long and empty
  assert.deepEqual(rows.sort(), ['adder', 'boar', 'crab', 'crow', 'fox', 'grouse', 'grouse by the road', 'gull', 'hare', 'hare by the road', 'heron',
    'marmot', 'marten', 'marten by the road', 'ram', 'salamander', 'thornback', 'wolf']);
  const npcs = JSON.parse(read('content/npcs.json')).kinds;
  for (const k of rows) {
    const e = ranges[k];
    checkWhere(k, e);
    assert.ok(e.ground && e.ground.length, `${k}: no ground`);
    assert.ok(whole(e.count) && e.count > 0 && whole(e.area) && e.area > 0 && whole(e.road), `${k}: count, area, road`);
    if ('road_max' in e) assert.ok(whole(e.road_max) && e.road_max > e.road && e.road_max <= 44, `${k}: road_max (a chunk sees a road 44 tiles off)`);
    if (e.attacks) assert.ok(!('road_max' in e), `${k}: nothing that attacks first is put by the road`);
    if (e.exists) assert.ok(npcs[e.kind], `${k}: says it exists but npcs.json has no "${e.kind}"`);
  }
  assert.equal(ranges.wolf.group, 2);
  checkWhere('motes', ranges._motes);
  assert.ok(whole(ranges._motes.per_hull) && ranges._motes.per_hull > 0);
});
