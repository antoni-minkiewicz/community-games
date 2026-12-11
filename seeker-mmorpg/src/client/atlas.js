// The maps: the small one in the corner, which follows you, and the large one (M, or a click
// on the small one), which lies over the world almost to its edges, as a traveller's chart
// would. Both are drawn in the world's pixel: one pixel of either is one --u on screen, and the
// ground is baked a chunk at a time per zoom (tiles of half a pixel to 8 pixels), shaded by the
// lie of the land, with the trees, stones and shrubs as small shapes; far out, the land's own
// fields draw the whole strip at once, with its rivers and roads, and its places are named. Over it: you, the people, the creatures, and
// the quest trail (trail.js), with the followed quest in gold and an arrow at the small map's
// edge when it is out of sight. Ground you have not seen is greyed out and hatched, and fills
// in as you walk (sim/seen.js); a place's name shows once you have seen it. On the large map a click sets your own mark, which the arrow
// then follows; a click on a quest's place follows that quest.
//
// In the air the small map has its own zooms, far out (1/8 of a pixel a tile and nearer), the
// way ahead is dotted from you, the north is marked, the places are marked as you have seen
// them, and the large map opens far out and follows the ship until you drag it. Under the small
// map a line says where you are: by a place, or how far and which way from the nearest.
//
// update(state) each frame with { x, y, yaw, ents, quests, tracked, givers, mark, flying }; setSeen(text)
// with what the host says you have seen (S.SEEN), resetSeen() for another character:
//   quests: [{ q, name, goal, target, done }]   finished: [{ q, name }], listed under the quests   tracked: a quest, or -1 for your mark
//   givers: [{ x, y }] who has a quest for you    mark: [x, y] or null

import { PAL, css } from './gfx/palette.js';
import { createSeen, markSeen, sightAt, unpackSeen, joinSeen, isSeen, SEEN_CELL } from '../sim/seen.js';

const DARK = '#04060a', GOLD = '#b9a87b', GOLD_HI = '#e6d6a6', GLOW = '#91cbde', GLOW2 = '#d6edf5';
const MINI = 60; // the small map's pixels a side
const MINI_ZOOM = [1, 2, 3, 4]; // pixels a tile
// The wheel, made calm: a trackpad sends dozens of small events a gesture and a mouse one big one a
// notch, so the scroll is gathered and spent a zoom step at a time, and no faster than a step in 180 ms.
// Returns a function of a wheel event: +1 to come closer, -1 to go out, 0 for nothing yet.
function wheelSteps(per = 120, gap = 180) {
  let sum = 0, last = 0, quiet = 0;
  return (e) => {
    const now = performance.now();
    if (now - quiet > 300) sum = 0; // a new gesture starts from nothing
    quiet = now;
    sum += e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
    if (Math.abs(sum) < per || now - last < gap) return 0;
    const d = sum < 0 ? 1 : -1;
    sum = 0; last = now;
    return d;
  };
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// A triangle filled pixel by pixel (no soft edges): a pixel is in if its middle is.
function tri(g, p, color) {
  const [a, b, c] = p;
  const x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0]));
  const y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
  const side = (p1, p2, x, y) => (p2[0] - p1[0]) * (y - p1[1]) - (p2[1] - p1[1]) * (x - p1[0]);
  g.fillStyle = color;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s1 = side(a, b, x + 0.5, y + 0.5), s2 = side(b, c, x + 0.5, y + 0.5), s3 = side(c, a, x + 0.5, y + 0.5);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) g.fillRect(x, y, 1, 1);
  }
}
// An arrow at (x, y) pointing along angle (radians, 0 is up the screen), `size` pixels long.
function arrow(g, x, y, angle, size, color, edge = DARK) {
  const pts = (s) => {
    const f = [Math.sin(angle), -Math.cos(angle)], r = [-f[1], f[0]];
    return [[x + f[0] * s, y + f[1] * s], [x - f[0] * s * 0.7 + r[0] * s * 0.75, y - f[1] * s * 0.7 + r[1] * s * 0.75], [x - f[0] * s * 0.7 - r[0] * s * 0.75, y - f[1] * s * 0.7 - r[1] * s * 0.75]];
  };
  tri(g, pts(size + 1.2), edge);
  tri(g, pts(size), color);
}
// The quest arrow beside the followed quest: a 9 x 9 picture, pointing along angle.
export function arrowIcon(c, angle, color = GOLD_HI) {
  c.width = 9; c.height = 9;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 9, 9);
  arrow(g, 4.5, 4.5, angle, 3.2, color);
}

// The strip's places, by their marks, with the names the maps give them (also the flying strip's, bearing.js).
export const PLACES = [
  ['start.fire', 'The settlement'], ['wreck.door', 'The wreck'], ['ferry.quay', 'Ferry'], ['ford.cairn', 'The ford'],
  ['fogroad.hut', 'The fog road'], ['village.well', 'The empty village'], ['hull.camp', 'The hull field'], ['kiln.gate', 'Kiln'],
  ['hut.door', 'The last hut'], ['fogtop.cairn', 'The fog top'], ['watch.gate', 'The Watch'],
];

export function createAtlas({ content, heightAt, words, tileM = 1.5, onTrack, onMark, onOpen }) {
  const $ = (id) => document.getElementById(id);
  const map = content.map, W = map.w, H = map.h;
  const legend = content.raw.legend;
  let state = { x: W / 2, y: H / 2, yaw: 0, ents: [], quests: [], finished: [], tracked: -1, givers: [], mark: null, flying: false };
  // The places named on the maps: a mark each (words.places may give other names), in tiles.
  const places = (words.places || PLACES).filter(([m]) => map.marks?.[m]).map(([m, name]) => ({ name, x: map.marks[m][0] + 0.5, y: map.marks[m][1] + 0.5 }));

  // ---------------------------------------------------------------- the ground, baked
  // The map is never drawn whole (the land's strip is 2 000 x 6 000 tiles): it is baked a chunk
  // of 32 x 32 tiles at a time, per zoom, as a view asks for it, and the least recently used
  // bakes are dropped past a budget of pixels. Far out (under half a pixel a tile) the land's
  // own fields stand in, one picture of the whole strip at a pixel per 4 tiles, with its rivers,
  // roads and the scar drawn over; nearer in, that picture lies under the chunks until each is
  // baked, a few a frame.
  const CH = 32, CW = Math.ceil(W / CH), CHH = Math.ceil(H / CH);
  const land = map.land || null;
  const rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255];
  const tileRgb = map.tileNames.map((n) => rgb(PAL[legend.tiles[n]?.color] ?? 0x808080));
  const tileIdOf = Object.fromEntries(map.tileNames.map((n, i) => [n, i]));
  // per legend character: its tile, its prop, and the kind of node on it
  const charTile = new Uint8Array(128), charProp = new Array(128).fill(''), charNode = new Array(128).fill('');
  for (const [c, d] of Object.entries(legend.chars)) {
    const i = c.charCodeAt(0);
    charTile[i] = tileIdOf[d.tile] | 0; charProp[i] = d.prop || ''; charNode[i] = d.node || '';
  }
  const isWater = map.tileNames.map((n) => n === 'water' || n === 'shallows');
  // the ground's height in metres under tile (x, y): from the land's field, or the page's own
  const T = land ? land.T : 16;
  function landHeight(x, y) {
    const fx = (x + map.ox) / T - 0.5, fy = (y + map.oy) / T - 0.5, N = land.N;
    const ix = Math.max(0, Math.min(N - 2, Math.floor(fx))), iy = Math.max(0, Math.min(N - 2, Math.floor(fy)));
    const u = Math.max(0, Math.min(1, fx - ix)), v = Math.max(0, Math.min(1, fy - iy)), h = land.height;
    const a = h[iy * N + ix], b = h[iy * N + ix + 1], c = h[(iy + 1) * N + ix], d = h[(iy + 1) * N + ix + 1];
    return ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v) / 16 - 512;
  }
  const hAt = land ? landHeight : (x, y) => heightAt(Math.max(0, Math.min(W - 1, x)) + 0.5, Math.max(0, Math.min(H - 1, y)) + 0.5);
  // the Codex's muted look: a little toward the night, a little greyer
  const shade = (d, o, [r, gg, b], f) => {
    const l = (r + gg + b) / 3;
    d[o] = (r * 0.75 + l * 0.25) * 0.72 * f; d[o + 1] = (gg * 0.75 + l * 0.25) * 0.72 * f; d[o + 2] = (b * 0.75 + l * 0.25) * 0.76 * f; d[o + 3] = 255;
  };
  // light from the north west: a slope facing it is brighter. Real land is steep, so the
  // difference is taken over a span of tiles that grows as the picture shrinks.
  const lit = (x, y, span) => Math.max(0.55, Math.min(1.35, 1 + ((hAt(x - span, y - span) - hAt(x + span, y + span)) * 0.06) / Math.max(1, span * (land ? 1.5 : 1))));

  // One chunk at k pixels a tile (k of 1/2 takes every other tile, a tree among the four darkening it).
  function bakeChunk(cx, cy, k) {
    const ch = map.chars(cx, cy), x0 = cx * CH, y0 = cy * CH;
    const step = k < 1 ? Math.round(1 / k) : 1, px = k < 1 ? 1 : k, S = (CH / step) * px;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
    const put = (x, y, col, f) => { if (x >= 0 && y >= 0 && x < S && y < S) shade(d, (y * S + x) * 4, col, f); };
    for (let ty = 0; ty < CH; ty += step) for (let tx = 0; tx < CH; tx += step) {
      const t = ch[ty * CH + tx], tile = charTile[t], f0 = lit(x0 + tx, y0 + ty, step);
      let base = tileRgb[tile], dark = false;
      if (step > 1) for (let j = 0; j < step; j++) for (let a = 0; a < step; a++) if (charProp[ch[(ty + j) * CH + tx + a]] === 'pine') dark = true;
      if (dark) base = rgb(PAL.moss2);
      for (let j = 0; j < px; j++) for (let a = 0; a < px; a++) {
        const X = (tx / step) * px + a, Y = (ty / step) * px + j, gx = x0 * k + X, gy = y0 * k + Y, n = hash(gx, gy);
        let f = f0 * (0.94 + n * 0.12) * (dark ? 0.85 : 1);
        if (isWater[tile] && px >= 2 && hash(gx >> 1, gy) < 0.05) f *= 1.25; // a ripple
        put(X, Y, base, f);
      }
    }
    if (k >= 1) {
      // what stands on the ground, over it
      const disc = (cx2, cy2, r, color, f = 1) => {
        for (let y = Math.floor(cy2 - r); y <= cy2 + r; y++) for (let x = Math.floor(cx2 - r); x <= cx2 + r; x++) {
          if ((x + 0.5 - cx2) ** 2 + (y + 0.5 - cy2) ** 2 <= r * r) put(x, y, color, f * (0.95 + hash(x + x0 * k, y + y0 * k) * 0.1));
        }
      };
      for (let i = 0; i < CH * CH; i++) {
        const t = ch[i], p = charProp[t], node = charNode[t];
        if (!p && !node) continue;
        const cx2 = ((i & 31) + 0.5) * k, cy2 = ((i >> 5) + 0.5) * k;
        if (node) disc(cx2, cy2, Math.max(0.6, k * 0.3), rgb(node !== 'shrub' ? PAL.stone5 : PAL.berry), 1.25);
        else if (p === 'pine') {
          const r = Math.max(0.6, k * 0.55);
          if (k >= 3) disc(cx2 + 1, cy2 + 1, r, rgb(PAL.stone0), 1); // its shadow
          disc(cx2, cy2, r, rgb(PAL.moss2), 0.85);
          if (k >= 3) put(Math.floor(cx2 - r / 2), Math.floor(cy2 - r / 2), rgb(PAL.moss6), 0.9);
        } else if (p === 'boulder') disc(cx2, cy2, Math.max(0.6, k * 0.4), rgb(PAL.stone4), 1.1);
        else if (p === 'fire') disc(cx2, cy2, Math.max(0.6, k * 0.3), rgb(PAL.ember), 1.5);
        else disc(cx2, cy2, Math.max(0.6, k * 0.38), rgb(PAL.stone2), 1.2);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  const bakes = new Map(); // `${k} ${cx},${cy}` -> canvas, the most recently used last
  let baked = 0; // pixels held
  const BUDGET = 12e6;
  function chunkAt(cx, cy, k, make) {
    const key = `${k} ${cx},${cy}`;
    let c = bakes.get(key);
    if (c) { bakes.delete(key); bakes.set(key, c); return c; }
    if (!make) return null;
    c = bakeChunk(cx, cy, k);
    bakes.set(key, c); baked += c.width * c.height;
    for (const [old, oc] of bakes) { if (baked <= BUDGET) break; bakes.delete(old); baked -= oc.width * oc.height; }
    return c;
  }
  // The ground of a view where tile (x, y) is at (ox + x * k, oy + y * k), on a w x h canvas.
  // Chunks not yet baked are baked until `ms` is spent; true if any are still missing.
  function drawGround(g, ox, oy, k, w, h, ms) {
    const until = performance.now() + ms;
    const a = Math.max(0, Math.floor(-ox / k / CH)), b = Math.min(CW - 1, Math.floor((w - ox) / k / CH));
    const c0 = Math.max(0, Math.floor(-oy / k / CH)), c1 = Math.min(CHH - 1, Math.floor((h - oy) / k / CH));
    const s = CH * k;
    let missing = false;
    // nearest the middle first, so the place looked at fills in first
    const mx = (w / 2 - ox) / k / CH, my = (h / 2 - oy) / k / CH, list = [];
    for (let cy = c0; cy <= c1; cy++) for (let cx = a; cx <= b; cx++) list.push([cx, cy, (cx - mx) ** 2 + (cy - my) ** 2]);
    list.sort((p, q) => p[2] - q[2]);
    for (const [cx, cy] of list) {
      const c = chunkAt(cx, cy, k, performance.now() < until);
      if (c) g.drawImage(c, Math.round(ox + cx * s), Math.round(oy + cy * s), Math.round(s), Math.round(s));
      else missing = true;
    }
    return missing;
  }

  // The whole strip from the land's fields: a pixel per OV tiles. Only on the land.
  const OV = 4;
  // the ground classes as the chunk function draws them (src/sim/land/chunk.js, GROUND_CHAR)
  const GROUND_CHAR = {
    'deep sea': '~', sea: '~', sand: ':', 'tidal flat': ';', marsh: '%', moss: ',', 'fog pines': '.',
    'open pines': '.', burn: 'a', 'burn edge': '.', 'hot ground': 'h', heather: 'e', 'tree line': 'e',
    scree: 'x', snow: 's', rock: '#', river: ',', lake: '~', ash: 'a', salt: '$', ice: 'i',
  };
  const WOODS = { 'fog pines': 0.55, 'open pines': 0.3, 'burn edge': 0.15, 'tree line': 0.15 };
  let overview = null;
  function makeOverview() {
    if (overview || !land) return overview;
    const w = Math.ceil(W / OV), h = Math.ceil(H / OV), N = land.N;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const cls = land.fields.ground.map((name) => {
      const def = legend.chars[GROUND_CHAR[name] || '.'];
      return { col: tileRgb[tileIdOf[def?.tile] | 0], wood: WOODS[name] || 0 };
    });
    const tree = rgb(PAL.moss2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const tx = x * OV + OV / 2, ty = y * OV + OV / 2;
      const ix = Math.max(0, Math.min(N - 1, Math.floor((tx + map.ox) / T))), iy = Math.max(0, Math.min(N - 1, Math.floor((ty + map.oy) / T)));
      const k = cls[land.ground[iy * N + ix]] || cls[0], wood = hash(x, y) < k.wood;
      shade(d, (y * w + x) * 4, wood ? tree : k.col, lit(tx, ty, OV) * (0.94 + hash(x * 7, y * 3) * 0.12) * (wood ? 0.85 : 1));
    }
    g.putImageData(img, 0, 0);
    // the lines: rivers, the scar, the roads, in map pixels of the picture
    const line = (pts, wTiles, color) => {
      g.strokeStyle = color; g.lineWidth = Math.max(1, wTiles / OV); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([lx, ly], i) => { const X = (lx - map.ox) / OV, Y = (ly - map.oy) / OV; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
      g.stroke();
    };
    const L = land.lines || {};
    if (L.scar?.pts) line(L.scar.pts, L.scar.w, css(PAL[legend.tiles.ash?.color] ?? 0x8a8a8a));
    for (const r of L.rivers || []) line(r.pts, Math.max(r.w, OV), css(PAL[legend.tiles.water?.color] ?? 0x3a4a6a));
    for (const r of L.roads || []) line(r.pts, Math.max(r.w, OV * 0.75), css(PAL[legend.tiles.road?.color ?? legend.tiles.path?.color] ?? 0x8a7a5a));
    overview = c;
    return c;
  }
  // The ground at any zoom: the overview far out, chunks nearer in (over the overview until baked).
  // Past the map's edge nothing is drawn. True while chunks are still to bake.
  function ground(g, ox, oy, k, w, h, ms) {
    g.save();
    g.beginPath(); g.rect(ox, oy, W * k, H * k); g.clip();
    const ov = makeOverview();
    if (ov) g.drawImage(ov, ox, oy, ov.width * OV * k, ov.height * OV * k);
    const missing = k >= 0.5 ? drawGround(g, ox, oy, k, w, h, ms) : false;
    g.restore();
    return missing;
  }

  // ---------------------------------------------------------------- what you have seen
  // The cells you have seen, joined from the host's record and your own steps. Over the ground,
  // the rest is greyed and hatched, in the view's own pixels: the seen cells' edge is blended
  // across a cell and dithered, so the known ground has a ragged, drawn edge and not squares.
  let seen = createSeen(W, H);
  const UNSEEN = [13, 16, 22, 222], HATCH = [27, 32, 42, 222];
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const veils = new Map(); // a canvas per view, kept while nothing changes
  function veil(g, name, ox, oy, k, w, h) {
    let v = veils.get(name);
    const key = `${ox},${oy},${k},${w},${h},${seen.count}`;
    if (!v || v.key !== key) {
      if (!v || v.c.width !== w || v.c.height !== h) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        v = { c, g: c.getContext('2d'), key: '' };
        veils.set(name, v);
      }
      const img = v.g.createImageData(w, h), d = img.data, { cols, rows, bits } = seen;
      const cell = (i, j) => { i = i < 0 ? 0 : i >= cols ? cols - 1 : i; j = j < 0 ? 0 : j >= rows ? rows - 1 : j; const n = j * cols + i; return (bits[n >> 3] >> (n & 7)) & 1; };
      const X0 = Math.max(0, Math.floor(ox)), X1 = Math.min(w, Math.ceil(ox + W * k)), Y0 = Math.max(0, Math.floor(oy)), Y1 = Math.min(h, Math.ceil(oy + H * k));
      for (let Y = Y0; Y < Y1; Y++) {
        const v0 = ((Y + 0.5 - oy) / k) / SEEN_CELL - 0.5, j = Math.floor(v0), fv = v0 - j;
        for (let X = X0; X < X1; X++) {
          const u0 = ((X + 0.5 - ox) / k) / SEEN_CELL - 0.5, i = Math.floor(u0), fu = u0 - i;
          const a = cell(i, j), b = cell(i + 1, j), c = cell(i, j + 1), e = cell(i + 1, j + 1);
          let t = a + b + c + e;
          if (t === 4) continue;
          if (t) { t = (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + e * fu) * fv; t = (t - 0.5) * 2.2 + 0.5; }
          if (t > (B4[(Y & 3) * 4 + (X & 3)] + 0.5) / 16) continue;
          const col = (X - Y) & 3 ? UNSEEN : HATCH, o = (Y * w + X) * 4;
          d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = col[3];
        }
      }
      v.g.putImageData(img, 0, 0);
      v.key = key;
    }
    g.drawImage(v.c, 0, 0);
  }
  const seenAt = (x, y) => isSeen(seen, x, y);

  // ---------------------------------------------------------------- drawing, in pixels
  // small pictures: '#' the dark edge, 'o' the colour, '.' nothing
  const DIAMOND = ['...#...', '..#o#..', '.#ooo#.', '#ooooo#', '.#ooo#.', '..#o#..', '...#...'];
  const BANG = ['###', '#o#', '#o#', '#o#', '###', '#o#', '###'];
  const PIN = ['.#####.', '#ooooo#', '#ooooo#', '.#ooo#.', '..#o#..', '...#...'];
  const PLACE = ['.###.', '#ooo#', '#o#o#', '#ooo#', '.###.'];
  const NORTH = ['######', '#o##o#', '#oo#o#', '#o#oo#', '#o##o#', '######'];
  function sprite(g, rows, x, y, fill, edge = DARK) {
    const x0 = Math.round(x) - (rows[0].length >> 1), y0 = Math.round(y) - (rows.length >> 1);
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      g.fillStyle = ch === 'o' ? fill : edge;
      g.fillRect(x0 + i, y0 + j, 1, 1);
    }));
  }
  // A quest's ground: its areas as one shape, a dither of gold inside a dotted edge, as a
  // surveyor would hatch it. circles: [[x, y, r], ...] in the view's pixels.
  function area(g, circles, bright) {
    if (!circles.length) return;
    const x0 = Math.floor(Math.min(...circles.map((c) => c[0] - c[2]))) - 1, x1 = Math.ceil(Math.max(...circles.map((c) => c[0] + c[2]))) + 1;
    const y0 = Math.floor(Math.min(...circles.map((c) => c[1] - c[2]))) - 1, y1 = Math.ceil(Math.max(...circles.map((c) => c[1] + c[2]))) + 1;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, inside = new Uint8Array(w * h);
    for (const [cx, cy, r] of circles) {
      for (let y = Math.max(y0, Math.floor(cy - r)); y <= Math.min(y1, cy + r); y++) for (let x = Math.max(x0, Math.floor(cx - r)); x <= Math.min(x1, cx + r); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) inside[(y - y0) * w + (x - x0)] = 1;
      }
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : inside[y * w + x]);
    const edge = bright ? GOLD_HI : GOLD, fill = bright ? 'rgba(230,214,166,0.55)' : 'rgba(185,168,123,0.35)';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!inside[y * w + x]) continue;
      const X = x + x0, Y = y + y0;
      const rim = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      if (rim) { if ((X + Y) % 2 === 0) { g.fillStyle = edge; g.fillRect(X, Y, 1, 1); } }
      else if ((X + Y) % 2 === 0 && Y % 2 === 0) { g.fillStyle = fill; g.fillRect(X, Y, 1, 1); }
    }
  }
  const entColor = (e) => {
    const k = e.npc ? content.npcKinds[e.npc.kind] : null;
    return !k ? css(PAL.moss7) : k.talk ? '#d8c58f' : k.hit ? (k.aggro ? '#e0623a' : '#d9a07a') : '#c4ced4';
  };
  const trackedTarget = () => (state.tracked === -1 ? (state.mark && { kind: 'spot', x: state.mark[0], y: state.mark[1], name: words.mark }) : state.quests.find((q) => q.q === state.tracked)?.target) || null;

  // Everything over the ground, for a view where tile (x, y) is at (ox + x * k, oy + y * k).
  function overlay(g, ox, oy, k, big) {
    const at = (x, y) => [ox + x * k, oy + y * k];
    const tracked = trackedTarget();
    // the quest areas, the followed one last and brighter
    const qs = state.quests.filter((q) => q.target?.areas && !q.done);
    const circles = (t) => t.areas.map((a) => [...at(a.x, a.y), a.r * k]);
    for (const q of qs) if (q.target !== tracked && big) area(g, circles(q.target), false);
    if (tracked?.areas) area(g, circles(tracked), true);
    // people and creatures
    for (const e of state.ents) {
      if (e.downAt) continue;
      const [x, y] = at(e.rx, e.ry), s = big ? 1 : 0;
      g.fillStyle = DARK; g.fillRect(Math.round(x) - 1 - s, Math.round(y) - 1 - s, 3 + s * 2, 3 + s * 2);
      g.fillStyle = entColor(e); g.fillRect(Math.round(x) - s, Math.round(y) - s, 1 + s * 2, 1 + s * 2);
    }
    // who has a quest for you
    for (const gv of state.givers) { const [x, y] = at(gv.x, gv.y); sprite(g, BANG, x, y - 5, GOLD_HI); }
    // the other quests' people and spots, then the followed one, which blinks slowly
    for (const q of state.quests) {
      const t = q.target;
      if (!t || t === tracked || t.areas || q.done) continue;
      const [x, y] = at(t.x, t.y); sprite(g, DIAMOND, x, y, GOLD);
    }
    // the places you have seen
    for (const p of places) if (seenAt(p.x, p.y)) { const [x, y] = at(p.x, p.y); sprite(g, PLACE, x, y, '#cfc8b2'); }
    if (state.mark) { const [x, y] = at(state.mark[0], state.mark[1]); sprite(g, PIN, x, y - 2, tracked?.name === words.mark ? GLOW2 : GLOW); }
    if (tracked && !tracked.areas && tracked.name !== words.mark) {
      const [x, y] = at(tracked.x, tracked.y);
      sprite(g, DIAMOND, x, y, Math.floor(performance.now() / 500) % 2 ? GOLD_HI : GOLD);
    }
    // you, last; in the air, the way ahead dotted, fading
    const [x, y] = at(state.x, state.y);
    if (state.flying) {
      const h = state.yaw - Math.PI, fx = Math.sin(h), fy = Math.cos(h), len = big ? 90 : MINI * 0.75;
      g.fillStyle = GLOW2;
      for (let s = 6; s < len; s += 3) {
        g.globalAlpha = 0.85 * (1 - s / len);
        g.fillRect(Math.round(x + fx * s), Math.round(y + fy * s), 1, 1);
      }
      g.globalAlpha = 1;
    }
    arrow(g, x, y, -state.yaw, big ? 4 : 3, '#ffffff');
  }

  // ---------------------------------------------------------------- the small map
  const mini = $('mini'), mg = mini.getContext('2d');
  mini.width = MINI; mini.height = MINI;
  // on foot and in the air, each its own zoom, kept
  const MINI_AIR = land ? [1 / 8, 1 / 4, 1 / 2, 1] : [1 / 2, 1, 2];
  const zoomOf = (key, list, d) => { const i = Number(localStorage.getItem(key) ?? d); return i >= 0 && i < list.length ? i : d; };
  let zoomI = zoomOf('seeker-mmorpg-minizoom', MINI_ZOOM, 1), zoomA = zoomOf('seeker-mmorpg-minizoom-air', MINI_AIR, 0);
  const zoomMini = (d) => {
    if (state.flying) { zoomA = Math.max(0, Math.min(MINI_AIR.length - 1, zoomA + d)); localStorage.setItem('seeker-mmorpg-minizoom-air', zoomA); }
    else { zoomI = Math.max(0, Math.min(MINI_ZOOM.length - 1, zoomI + d)); localStorage.setItem('seeker-mmorpg-minizoom', zoomI); }
    drawMini();
  };
  // Where you are, in words: by a place you have seen, or how far and which way from the nearest.
  const far = (m) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m / 10) * 10} m`);
  function whereText() {
    let best = null, bd = Infinity;
    for (const p of places) {
      if (!seenAt(p.x, p.y)) continue;
      const d = Math.hypot(p.x - state.x, p.y - state.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best || !words.where) return '';
    const m = bd * tileM;
    if (m < 90) return words.where.at.replace('{place}', best.name);
    // the way from the place to you, north up the map
    const a = Math.atan2(state.x - best.x, -(state.y - best.y)), dir = words.where.compass[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
    return words.where.from.replace('{d}', far(m)).replace('{dir}', dir).replace('{place}', best.name.replace(/^The /, 'the '));
  }
  const whereEl = $('miniWhere');
  function drawMini() {
    const k = state.flying ? MINI_AIR[zoomA] : MINI_ZOOM[zoomI], g = mg;
    g.imageSmoothingEnabled = false;
    g.fillStyle = DARK; g.fillRect(0, 0, MINI, MINI);
    const ox = Math.round(MINI / 2 - state.x * k), oy = Math.round(MINI / 2 - state.y * k);
    ground(g, ox, oy, k, MINI, MINI, 30);
    veil(g, 'mini', ox, oy, k, MINI, MINI);
    overlay(g, ox, oy, k, false);
    // the followed place, when it is out of sight: an arrow at the edge, pointing to it
    const t = trackedTarget();
    if (t) {
      const dx = (t.x - state.x) * k, dy = (t.y - state.y) * k, edge = MINI / 2 - 5;
      if (Math.abs(dx) > edge || Math.abs(dy) > edge) {
        const s = edge / Math.max(Math.abs(dx), Math.abs(dy));
        arrow(g, MINI / 2 + dx * s, MINI / 2 + dy * s, Math.atan2(dx, -dy), 3, t.name === words.mark ? GLOW2 : GOLD_HI);
      }
    }
    // the north, at the top
    sprite(g, NORTH, MINI / 2, 3, '#e8e4d6');
    if (whereEl) { const w = whereText(); if (whereEl.textContent !== w) whereEl.textContent = w; }
  }
  mini.addEventListener('click', () => open());
  const miniWheel = wheelSteps();
  mini.addEventListener('wheel', (e) => { e.preventDefault(); const d = miniWheel(e); if (d) zoomMini(d); }, { passive: false });
  $('miniIn').onclick = (e) => { e.stopPropagation(); zoomMini(1); };
  $('miniOut').onclick = (e) => { e.stopPropagation(); zoomMini(-1); };
  $('miniKey').hidden = !!words.touch; $('miniWord').textContent = words.map;
  $('miniOpen').onclick = () => open();


  // ---------------------------------------------------------------- the large map
  const box = $('atlas'), big = $('atlasMap'), bg = big.getContext('2d'), wrap = $('atlasWrap'), tags = $('atlasTags'), side = $('atlasQuests');
  $('atlasTitle').textContent = words.map; $('atlasPlace').textContent = words.place;
  $('atlasClose').textContent = words.close;
  $('atlasQuestsTitle').textContent = words.quests;
  // the legend, each with its own small picture
  const LEGEND = {
    you: (g) => arrow(g, 4.5, 4.5, 0, 3, '#ffffff'),
    people: (g) => dot(g, '#d8c58f'), beast: (g) => dot(g, '#d9a07a'), foe: (g) => dot(g, '#e0623a'),
    giver: (g) => sprite(g, BANG, 4.5, 4.5, GOLD_HI), goal: (g) => sprite(g, DIAMOND, 4.5, 4.5, GOLD_HI),
    area: (g) => area(g, [[4.5, 4.5, 4.5]], true), mark: (g) => sprite(g, PIN, 4.5, 4.5, GLOW2),
  };
  function dot(g, c) { g.fillStyle = DARK; g.fillRect(2, 2, 5, 5); g.fillStyle = c; g.fillRect(3, 3, 3, 3); }
  $('atlasLegend').replaceChildren(...(words.legend || []).flatMap(([id, text]) => {
    const c = document.createElement('canvas'); c.width = 9; c.height = 9;
    LEGEND[id]?.(c.getContext('2d'));
    const t = document.createElement('span'); t.textContent = text;
    return [c, t];
  }));
  // the zooms, in pixels a tile: far out only on the land, whose fields draw the whole strip
  const ZOOMS = (land ? [1 / 16, 1 / 8, 1 / 4] : []).concat([1 / 2, 1, 2, 3, 4, 6, 8]);
  const zoomStep = (k, d) => ZOOMS[Math.max(ZOOMS.indexOf(fit), Math.min(ZOOMS.length - 1, ZOOMS.indexOf(k) + d))];
  let view = { x: W / 2, y: H / 2, k: 3 }, fit = 3, isOpen = false, drag = null, hover = null, pending = false;
  let follow = false; // in the air the view keeps the ship in the middle, until dragged
  const unit = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 3;
  function size() {
    const u = unit();
    big.width = Math.max(40, Math.floor(wrap.clientWidth / u)); big.height = Math.max(40, Math.floor(wrap.clientHeight / u));
    big.style.width = big.width * u + 'px'; big.style.height = big.height * u + 'px';
    // the nearest zoom at which the whole map fits, or the farthest there is
    const whole = Math.min(big.width / W, big.height / H);
    fit = ZOOMS.filter((k) => k <= whole).pop() ?? ZOOMS[0];
  }
  function open() {
    if (isOpen) return;
    isOpen = true; box.hidden = false;
    size();
    // a small map opens a step past whole; the land opens on the country round you
    // in the air, far out, following the ship
    follow = !!state.flying;
    view = { x: state.x, y: state.y, k: state.flying ? (land ? Math.max(fit, 1 / 4) : fit) : land ? Math.max(fit, 2) : zoomStep(fit, 1) };
    clampView(); drawBig(); drawSide();
    onOpen?.(true);
  }
  function close() { if (!isOpen) return false; isOpen = false; box.hidden = true; onOpen?.(false); return true; }
  const toggle = () => (isOpen ? close() : open());
  function clampView() {
    const hw = big.width / 2 / view.k, hh = big.height / 2 / view.k;
    view.x = hw * 2 >= W ? W / 2 : Math.max(hw, Math.min(W - hw, view.x));
    view.y = hh * 2 >= H ? H / 2 : Math.max(hh, Math.min(H - hh, view.y));
  }
  const origin = () => [Math.round(big.width / 2 - view.x * view.k), Math.round(big.height / 2 - view.y * view.k)];
  function drawBig() {
    if (!isOpen) return;
    const g = bg, k = view.k, [ox, oy] = origin();
    g.imageSmoothingEnabled = false;
    g.fillStyle = DARK; g.fillRect(0, 0, big.width, big.height);
    // the fog past the land's edge, hatched
    g.fillStyle = '#0b0d13';
    for (let y = 0; y < big.height; y += 2) for (let x = (y >> 1) % 2 * 2; x < big.width; x += 4) g.fillRect(x, y, 1, 1);
    pending = ground(g, ox, oy, k, big.width, big.height, 8);
    veil(g, 'big', ox, oy, k, big.width, big.height);
    g.strokeStyle = '#29303e'; g.lineWidth = 1; g.strokeRect(ox - 0.5, oy - 0.5, W * k + 1, H * k + 1);
    overlay(g, ox, oy, k, true);
    drawTags(ox, oy, k);
  }
  // Names over the large map, in the interface's pixel font: the people, the followed place.
  function drawTags(ox, oy, k) {
    const u = unit(), list = [];
    const tracked = trackedTarget();
    for (const e of state.ents) {
      const kk = e.npc ? content.npcKinds[e.npc.kind] : null;
      if (e.downAt || !kk?.talk) continue;
      list.push(['npc', e.name, e.rx, e.ry]);
    }
    // the strip's places, by their marks, once the map is far enough out to want them
    if (k <= 1) for (const p of places) if (seenAt(p.x, p.y)) list.push(['place', p.name, p.x, p.y - 1 / k]);
    if (tracked) list.unshift(['goal', tracked.name, tracked.x, tracked.y]);
    if (hover) list.unshift(['hover', hover.name, hover.x, hover.y]);
    const key = list.map((t) => t.join(',')).join('|') + ox + ',' + oy + ',' + k + ',' + seen.count;
    if (tags.dataset.k === key) return;
    tags.dataset.k = key;
    // a name that would lie over one already placed is left out (the hover and the goal first)
    const placed = [], out = [];
    for (const [cls, name, x, y] of list) {
      const cx = ox + x * k, cy = oy + y * k - (cls === 'goal' ? 4 : 2), w = name.length * 3 + 4, h = 12;
      if (placed.some((p) => Math.abs(p[0] - cx) < (p[2] + w) / 2 && Math.abs(p[1] - cy) < h)) continue;
      placed.push([cx, cy, w]);
      const d = document.createElement('div');
      d.className = cls; d.textContent = name;
      d.style.left = cx * u + 'px'; d.style.top = cy * u + 'px';
      out.push(d);
    }
    tags.replaceChildren(...out);
  }
  // The quests beside the map: a click follows one, and shows where it leads.
  function drawSide() {
    const key = state.tracked + '|' + state.quests.map((q) => q.q + q.goal + (q.done ? 'd' : '')).join('|') + (state.mark ? 'm' : '') + '|' + (state.finished || []).map((q) => q.q).join(',');
    if (side.dataset.k === key) return;
    side.dataset.k = key;
    const rows = state.quests.filter((q) => !q.done).map((q) => {
      const d = document.createElement('button');
      d.className = 'aq' + (q.q === state.tracked ? ' on' : '') + (q.target ? '' : ' nowhere');
      const b = document.createElement('b'); b.textContent = q.name;
      const s = document.createElement('span'); s.textContent = q.goal;
      d.append(b, s);
      d.onclick = () => { onTrack(q.q); if (q.target) { view.x = q.target.x; view.y = q.target.y; clampView(); } drawBig(); drawSide(); };
      return d;
    });
    if (state.mark) {
      const d = document.createElement('button');
      d.className = 'aq mark' + (state.tracked === -1 ? ' on' : '');
      const b = document.createElement('b'); b.textContent = words.mark;
      const s = document.createElement('span'); s.textContent = words.markHelp;
      d.append(b, s);
      d.onclick = () => { onTrack(-1); drawSide(); };
      rows.push(d);
    }
    if (!rows.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = words.noQuests; rows.push(p); }
    // what is finished, under the rest: only to look back on
    if (state.finished?.length) {
      const h = document.createElement('h3'); h.className = 'aqhead'; h.textContent = words.finished || 'Finished';
      rows.push(h);
      for (const q of state.finished) { const d = document.createElement('div'); d.className = 'aq done'; const b = document.createElement('b'); b.textContent = q.name; d.append(b); rows.push(d); }
    }
    side.replaceChildren(...rows);
  }
  const toTile = (e) => {
    const r = big.getBoundingClientRect(), u = r.width / big.width, [ox, oy] = origin();
    return [((e.clientX - r.left) / u - ox) / view.k, ((e.clientY - r.top) / u - oy) / view.k];
  };
  // what is under the pointer, for its name: a person, a creature, a quest's place
  function under([x, y]) {
    const near = 1.6 + 4 / view.k;
    let best = null, bd = near;
    for (const e of state.ents) {
      if (e.downAt) continue;
      const d = Math.hypot(e.rx - x, e.ry - y);
      if (d < bd) { bd = d; best = { name: e.name, x: e.rx, y: e.ry }; }
    }
    if (best) return best;
    for (const q of state.quests) {
      const t = q.target;
      if (!t || q.done) continue;
      if (t.areas) { for (const a of t.areas) if (Math.hypot(a.x - x, a.y - y) < a.r) return { name: t.name, x: a.x, y: a.y - a.r, q: q.q }; }
      else if (Math.hypot(t.x - x, t.y - y) < near) return { name: t.name, x: t.x, y: t.y, q: q.q };
    }
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx >= 0 && ty >= 0 && tx < W && ty < H) {
      const n = map.nodeIdAt(tx, ty);
      if (n >= 0) return { name: words.node(map.nodes.kind[n]), x: tx + 0.5, y: ty + 0.5 };
    }
    return null;
  }
  big.addEventListener('pointerdown', (e) => {
    big.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, button: e.button };
  });
  big.addEventListener('pointermove', (e) => {
    if (drag) {
      const u = big.getBoundingClientRect().width / big.width;
      const dx = (e.clientX - drag.x) / u / view.k, dy = (e.clientY - drag.y) / u / view.k;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
      if (drag.moved) { follow = false; view.x = drag.vx - dx; view.y = drag.vy - dy; clampView(); drawBig(); }
      return;
    }
    const h = under(toTile(e));
    if ((h?.name || '') !== (hover?.name || '') || h?.x !== hover?.x) { hover = h; drawBig(); }
    big.style.cursor = h?.q !== undefined ? 'pointer' : 'crosshair';
  });
  big.addEventListener('pointerleave', () => { if (hover) { hover = null; drawBig(); } });
  big.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const p = toTile(e);
    if (d.button === 2) { onMark(null); drawBig(); drawSide(); return; }
    const h = under(p);
    if (h?.q !== undefined) { onTrack(h.q); drawBig(); drawSide(); return; }
    if (state.mark && Math.hypot(state.mark[0] - p[0], state.mark[1] - p[1]) < 1.5 + 3 / view.k) onMark(null);
    else if (p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H) onMark([p[0], p[1]]);
    drawBig(); drawSide();
  });
  big.addEventListener('contextmenu', (e) => e.preventDefault());
  // one zoom step, keeping the tile at p (or the middle) where it is
  function zoomBig(d, p = [view.x, view.y]) {
    const k0 = view.k;
    view.k = zoomStep(view.k, d);
    if (view.k === k0) return;
    view.x = p[0] - (p[0] - view.x) * k0 / view.k; view.y = p[1] - (p[1] - view.y) * k0 / view.k;
    clampView(); drawBig();
  }
  const bigWheel = wheelSteps();
  big.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = bigWheel(e);
    if (d) zoomBig(d, toTile(e));
  }, { passive: false });
  $('atlasIn').onclick = () => zoomBig(1);
  $('atlasOut').onclick = () => zoomBig(-1);
  $('atlasClose').onclick = close;
  $('atlasHere').textContent = words.here;
  $('atlasHere').onclick = () => { follow = !!state.flying; view.x = state.x; view.y = state.y; clampView(); drawBig(); };
  box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
  window.addEventListener('resize', () => { if (isOpen) { size(); view.k = Math.max(fit, view.k); clampView(); drawBig(); } });
  const keysEl = $('atlasKeys');
  keysEl.replaceChildren(...words.keys.map(([k, w]) => { const s = document.createElement('span'); const c = document.createElement('span'); c.className = 'kc'; c.textContent = k; s.append(c, w); return s; }));

  let frames = 0;
  return {
    update(s) {
      state = s;
      markSeen(seen, s.x, s.y, sightAt(map, s.x, s.y));
      if (frames++ % 6 === 0) drawMini();
      if (isOpen && follow) { view.x = state.x; view.y = state.y; clampView(); }
      if (isOpen && (frames % 2 === 0 || pending)) { drawBig(); drawSide(); }
    },
    // what the host has kept of what you have seen (S.SEEN), joined to your own
    setSeen(text) { const got = unpackSeen(text, W, H); if (got) joinSeen(seen, got); },
    resetSeen() { seen = createSeen(W, H); },
    get seen() { return seen; },
    open, close, toggle, drawMini,
    get isOpen() { return isOpen; },
  };
}
