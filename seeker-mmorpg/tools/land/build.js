// Makes the skeleton of the whole land from content/land/plan.json, sketch.txt and pins.json,
// in the order things happened: the ground, the water, the fall, the weather, what grows,
// the places and the roads between them. See plans/land.md and plans/strip-build.md.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { encodePng } from '../../src/sim/land/png.js';
import { parseStamp } from '../../src/sim/land/stamp.js';
import { blur, distanceTo, toLine, clamp, smooth } from './grid.js';
import { shapeGround, box, terrace } from './shape.js';
import { route, gather, erode, wandering } from './erode.js';
import { weather, heatField, fogField } from './climate.js';
import { classify, slopeField } from './ground.js';
import { traceRivers, rasterLine, settle, scarLine, findRoad, smoothRoad } from './lines.js';

export const GROUND = ['deep sea', 'sea', 'sand', 'tidal flat', 'marsh', 'moss', 'fog pines', 'open pines',
  'burn', 'burn edge', 'hot ground', 'heather', 'tree line', 'scree', 'snow', 'rock',
  'river', 'lake', 'ash', 'salt', 'ice'];

export function buildLand(root, log = () => {}) {
  const read = (f) => readFileSync(join(root, 'content/land', f), 'utf8');
  const plan = JSON.parse(read('plan.json'));
  const pins = JSON.parse(read('pins.json')).pins;
  plan.groundNames = GROUND;
  const T = plan.cell, sea = plan.sea;

  // 1. the ground, worn by water
  const land = shapeGround(plan, read('sketch.txt'));
  const { N, h } = land;
  log('ground shaped');
  const first = weather(h, N, plan);
  const wander = wandering(N, plan.seed, plan.erosion.wander, land.base);
  erode(h, N, first.rain, plan.erosion, sea, log, wander, land.base);
  if (plan.shape.terraces) terrace(h, land.base, N, plan.seed, plan.shape.terraces, T * plan.tileMetres);
  log('ground worn');

  // 2. the water as it runs now
  const { rain, air } = weather(h, N, plan);
  const r = route(h, N, sea, wander);
  const q = gather(r, rain, N);
  const rivers = traceRivers(r, q, h, N, plan);
  land.river = new Uint8Array(N * N);
  land.shut = new Uint8Array(N * N);
  for (const v of rivers) rasterLine(v.pts, v.w, N, T, (i) => {
    if (h[i] < sea) return;
    land.river[i] = 1;
    if (v.w >= plan.roadCost.shutWidth) land.shut[i] = 1;
  });
  log(`${rivers.length} river lines`);

  // the regions are rectangles of the strip
  land.region = new Uint8Array(N * N);
  for (const g of plan.regions)
    for (let y = g.y / T; y < (g.y + g.h) / T; y++) for (let x = g.x / T; x < (g.x + g.w) / T; x++) land.region[y * N + x] = g.id;

  // 3. the places, settled onto the ground
  const sites = settle(pins, land, plan);
  const site = Object.fromEntries(sites.map((s) => [s.name, s]));
  const fall = scarLine(plan, sites);
  for (const p of pins) if (p.snap === 'scar') onScar(site[p.name], fall.scar.pts, land.region, N, T);
  const main = nearestMouth(rivers, site[plan.rivers.mainAt]);
  const valley = plan.shape.valleys.find((v) => v.name === plan.rivers.main);
  for (const v of rivers) if (sameStem(v, main, rivers, valley)) v.name = plan.rivers.main;
  for (const p of pins) if (p.flat) {
    const st = parseStamp(readFileSync(join(root, 'content/places', p.stamp + '.map.txt'), 'utf8'), p.stamp);
    level(h, N, T, site[p.name], st, p.flat, land.river, sea, plan.shape.flatten.blend);
  }

  // 4. the fall: a furrow cut straight to the bay, burnt either side
  const sp = fall.scar.pts.map(([x, y]) => [x / T, y / T]);
  land.scarDist = new Float64Array(N * N).fill(1e9);
  box(sp, plan.scar.edge / T + 2, N, (x, y) => {
    const i = y * N + x, d = toLine(sp, x + 0.5, y + 0.5).d;
    land.scarDist[i] = d;
    if (h[i] >= sea + 1 && !land.river[i]) h[i] = Math.max(sea + 1, h[i] - plan.scar.depth * smooth(plan.scar.w / 2 / T + 1, plan.scar.w / 4 / T, d));
  });

  // 5. the weather
  land.seaDist = distanceTo(h.map((v) => (v < sea ? 1 : 0)), N);
  land.air = air;
  land.heat = heatField(h, N, plan);
  land.fog = fogField(h, N, plan, land);
  // the water gathered, spread over a few cells: on long even slopes (the low coast most of
  // all) it runs down in rows one cell apart, and taken cell by cell those rows would stripe
  // the wet, and the pines that follow it
  const qMax = Math.log(1 + q.reduce((a, b) => Math.max(a, b), 0));
  const runoff = blur(Float64Array.from(q, (v) => Math.log(1 + v) / qMax), N, 2);
  const near = blur(land.river, N, 2);
  land.wet = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++)
    land.wet[i] = h[i] < sea ? 1 : clamp(0.55 * rain[i] + 0.35 * runoff[i] + 0.6 * near[i] + 0.15 * land.fog[i], 0, 1);
  land.slope = slopeField(h, N, T * plan.tileMetres);

  // 6. what grows; the fog pines where growth.json's fog pine row lets them grow
  const ground = classify(land, plan, JSON.parse(read('growth.json')).fogpine);
  land.ground = ground;
  log('ground classed');

  // 7. roads: the cheapest walk between the places, in the plan's order
  const walked = new Uint8Array(N * N), follow = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) if (land.scarDist[i] * T < plan.scar.w / 2 + T) follow[i] = 1;
  const roads = [], problems = [];
  for (const road of plan.roads) {
    const crossing = new Set();
    for (const name of road.via) {
      if (!pins.find((p) => p.name === name)?.crossing) continue;
      const s = site[name], cx = Math.floor(s.x / T), cy = Math.floor(s.y / T);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) crossing.add((cy + dy) * N + cx + dx);
    }
    let pts = [];
    // a place whose stamp has its own way in from one side (a pin's "door", in tiles from
    // the site) is met there, and the stamp's own road leads on inside
    const at = (name) => {
      const s = site[name], door = pins.find((p) => p.name === name)?.door;
      return door ? { ...s, x: s.x + door[0], y: s.y + door[1] } : s;
    };
    for (let k = 1; k < road.via.length; k++) {
      const a = at(road.via[k - 1]), b = at(road.via[k]);
      const cells = findRoad({ ...land, river: land.shut }, plan, a, b, { walked, crossing, follow: road.follow ? follow : null });
      if (!cells) { problems.push(`no road from ${a.name} to ${b.name}`); continue; }
      for (const c of cells) walked[c] = 1;
      const part = smoothRoad(cells, a, b, N, T);
      pts = pts.concat(k > 1 ? part.slice(1) : part);
    }
    roads.push({ name: road.name, rank: road.rank, w: road.w, pts });
  }
  log('roads found');

  const lines = {
    rivers: rivers.map((v) => ({ name: v.name, w: v.w, pts: v.pts })),
    roads,
    scar: fall.scar,
    hulls: fall.hulls,
  };
  return { plan, land, sites, lines, q, problems };
}

// The river line that reaches the sea nearest a place, and every line upstream of it on
// the same main stem is named with it.
function nearestMouth(rivers, at) {
  let best = null, bd = Infinity;
  for (const v of rivers) {
    const [x, y] = v.pts[v.pts.length - 1], d = Math.hypot(x - at.x, y - at.y);
    if (d < bd && v.w >= 3) { bd = d; best = v; }
  }
  return best;
}
// Pieces join end to start: follow up the stem from the mouth piece while the piece above
// ends where this one starts and is the widest such piece, or, given the planned valley,
// the one that keeps nearest to it.
function sameStem(v, main, rivers, valley) {
  if (!main.chain) {
    main.chain = new Set([main]);
    let cur = main;
    for (;;) {
      const [sx, sy] = cur.pts[0];
      const up = rivers.filter((u) => !main.chain.has(u) && u.pts[u.pts.length - 1][0] === sx && u.pts[u.pts.length - 1][1] === sy);
      if (!up.length) break;
      const off = (u) => (valley ? toLine(valley.pts, ...u.pts[0]).d : 0);
      if (valley && !up.some((u) => off(u) < valley.w * 1.5)) break;
      up.sort((a, b) => off(a) - off(b) || b.w - a.w || b.cells.length - a.cells.length);
      cur = up[0]; main.chain.add(cur);
    }
  }
  return main.chain.has(v);
}

// A place moved east or west onto the middle of the scar at its own y.
function onScar(s, pts, region, N, T) {
  const [[ax, ay], [bx, by]] = pts;
  s.x = Math.round(ax + (bx - ax) * (s.y - ay) / (by - ay));
  s.region = region[Math.floor(s.y / T) * N + Math.floor(s.x / T)];
}

// A place on level ground: its stamp's rectangle and `r` tiles round it are drawn to one
// height, the mean of the land under the stamp, and past that the ground eases back into
// the lie of the land over `blend` tiles, so the place sits on a small shelf of its own
// size and not on a table.
function level(h, N, T, s, st, r, river, sea, blend) {
  const x0 = (s.x - st.anchor[0] - r) / T, y0 = (s.y - st.anchor[1] - r) / T;
  const x1 = (s.x - st.anchor[0] + st.w + r) / T, y1 = (s.y - st.anchor[1] + st.h + r) / T;
  const out = blend / T;
  let sum = 0, n = 0;
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
    const i = y * N + x;
    if (h[i] >= sea && !river[i]) { sum += h[i]; n++; }
  }
  const to = Math.max(n ? sum / n : h[Math.floor(s.y / T) * N + Math.floor(s.x / T)], sea + 1);
  box([[x0, y0], [x1, y1]], out, N, (x, y) => {
    const i = y * N + x;
    if (h[i] < sea || river[i]) return;
    const d = Math.hypot(Math.max(x0 - x - 0.5, 0, x + 0.5 - x1), Math.max(y0 - y - 0.5, 0, y + 0.5 - y1));
    const k = smooth(out, 0, d);
    h[i] = Math.max(sea + 0.5, h[i] + (to - h[i]) * k);
  });
}

// ---- writing ----

const byte = (v) => clamp(Math.round(v * 255), 0, 255);

export function writeLand(built, root, out = join(root, 'content/land/world')) {
  const { plan, land, sites, lines } = built, N = land.N, h = land.h;
  mkdirSync(join(out, 'small'), { recursive: true });
  const png = (name, data, depth = 8, w = N) => writeFileSync(join(out, name), encodePng({ w, h: w, depth, channels: 1, data }, deflateSync));
  const metres = (m) => clamp(Math.round((m + 512) * 16), 0, 65535);
  png('height.png', Uint16Array.from(h, metres), 16);
  png('ground.png', land.ground);
  png('region.png', land.region);
  png('wet.png', Uint8Array.from(land.wet, byte));
  png('heat.png', Uint8Array.from(land.heat, byte));
  png('fog.png', Uint8Array.from(land.fog, byte));
  const S = N / 4, small = new Uint16Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let s = 0;
    for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) s += h[(y * 4 + dy) * N + x * 4 + dx];
    small[y * S + x] = metres(s / 16);
  }
  png('small/height.png', small, 16, S);
  const fields = {
    version: 1, cell: plan.cell, size: N, ground: GROUND,
    regions: ['', ...plan.regions.map((g) => g.name)],
    sea: plan.sea,
    scale: {
      'height.png': 'metres = value / 16 - 512, 16-bit',
      'small/height.png': 'metres = value / 16 - 512, 16-bit, one per 4 cells (64 tiles)',
      'ground.png': 'ground class id', 'region.png': 'region id, 0 none',
      'wet.png': '0 dry to 255 wet', 'heat.png': '0 cold to 255 hot ground', 'fog.png': '0 clear to 255 thickest',
    },
    hullDir: 'degrees, atan2(dy, dx) in tiles: 0 east, 90 south',
  };
  writeFileSync(join(out, 'fields.json'), JSON.stringify(fields, null, 2) + '\n');
  writeFileSync(join(out, 'lines.json'), linesJson(lines));
  writeFileSync(join(out, 'sites.json'), '[\n' + sites.map((s) => '  ' + JSON.stringify(s)).join(',\n') + '\n]\n');
}

// One line per river and road, so a change reads in a diff.
function linesJson(l) {
  const list = (a) => '[\n' + a.map((o) => '    ' + JSON.stringify(o)).join(',\n') + '\n  ]';
  return `{\n  "rivers": ${list(l.rivers)},\n  "roads": ${list(l.roads)},\n  "scar": ${JSON.stringify(l.scar)},\n  "hulls": ${list(l.hulls)}\n}\n`;
}
