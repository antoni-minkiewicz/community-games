// Things to come across between places: small set pieces the land is given by dice, on what
// growth left. Called by chunk.js after growth and before the stamps. The table of what is
// placed, where and how often is content/land/finds.json.
//
//   placeFinds(k, land, X0, Y0)   k: the chunk's scratch (chunk.js), X0, Y0: its first land tile
//   findsIn(land, x0, y0, x1, y1) -> [{ kind, x, y, tiles: [[x, y, char code]] }] the pieces
//                                    whose middle lies in the box, for tests and tools
//
// A piece is worked out whole, once, from things that are the same whichever chunk asks: the
// land's fields a cell at a time, its lines, its stamps and dice. It is only kept if every
// tile of it can stand (no sea, cliff, river, road, scar or stamp under it or too near), so a
// piece is never cut by what lies under it, and a chunk only writes the tiles that fall in it.
// Three sorts: the old lines of pylons, between end points; pieces by the way, set out by
// walking each road, so the road has a rhythm; and pieces off the road, one a cell at most of
// a coarse grid, the rarer the further off.

import { dice, CHUNK, M, G } from './chunk.js';
import { BUCKET } from './land.js';

const code = (c) => c.charCodeAt(0);
const WATER = code('~'), CLIFF = code('#'), ROAD = code('-');
const P = { CELL: 9000, TRY: 9100, SHAPE: 9200, WAY: 9300, LINE: 9400 }; // purposes for dice
const REACH = 12; // no piece reaches further from its middle than this, clearing and all
const EDGE = 12; // and a piece off the road keeps its middle this far inside its grid cell
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const BESIDE = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// The tiles of a ring of radius 3 and of 4, in order round it.
const RING = {
  3: [[3, 0], [3, 1], [2, 2], [1, 3], [0, 3], [-1, 3], [-2, 2], [-3, 1], [-3, 0], [-3, -1], [-2, -2], [-1, -3], [0, -3], [1, -3], [2, -2], [3, -1]],
  4: [[4, 0], [4, 1], [4, 2], [3, 3], [2, 4], [1, 4], [0, 4], [-1, 4], [-2, 4], [-3, 3], [-4, 2], [-4, 1], [-4, 0], [-4, -1], [-4, -2], [-3, -3], [-2, -4], [-1, -4], [0, -4], [1, -4], [2, -4], [3, -3], [4, -2], [4, -1]],
};
const between = (h, [lo, hi]) => lo + (h % (hi - lo + 1));

// ---------------------------------------------------------------- the same from every chunk

// Squared distance from a point to a segment, in half tiles, as chunk.js has it.
function segDist2(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
  const t = wx * vx + wy * vy;
  if (t <= 0) return wx * wx + wy * wy;
  const L = vx * vx + vy * vy;
  if (t >= L) return (px - bx) * (px - bx) + (py - by) * (py - by);
  const c = wx * vy - wy * vx;
  return (c * c) / L;
}

// Tiles from tile (x, y) to the edge of the nearest line of a kind, counted as chunk.js counts
// them. Roads and the scar are few, so all are asked; rivers and hulls by their bucket, which
// only knows of those near (far past anything kept from here).
function edge(land, kind, x, y) {
  const { s, at, B } = land.segs[kind];
  const list = kind === 'river' || kind === 'hull' ? at.get(Math.floor(y / BUCKET) * B + Math.floor(x / BUCKET)) : null;
  if ((kind === 'river' || kind === 'hull') && !list) return 9999;
  let best = 9999;
  const n = list ? list.length : s.length / 5;
  for (let j = 0; j < n; j++) {
    const i = list ? list[j] : j * 5, w = s[i + 4], odd = w & 1;
    const d2 = segDist2(2 * x + 1, 2 * y + 1, 2 * s[i] + odd, 2 * s[i + 1] + odd, 2 * s[i + 2] + odd, 2 * s[i + 3] + odd);
    const d = d2 <= w * w ? 0 : (Math.floor(Math.sqrt(d2)) - w) >> 1;
    if (d < best) best = d;
  }
  return best;
}

// Can a tile of a piece stand here: every cell its ground is blended from is land, not steep
// and of a class pieces stand on, and it keeps its distances. Stricter than the chunk's own
// tile, so what passes here is open ground in the chunk whatever the dice at its edges say.
function stands(F, land, x, y) {
  const { N } = land, c0 = (x - 8) >> 4, r0 = (y - 8) >> 4;
  if (c0 < 0 || r0 < 0 || c0 + 1 >= N || r0 + 1 >= N) return false;
  for (let r = r0; r <= r0 + 1; r++) for (let c = c0; c <= c0 + 1; c++) {
    const i = r * N + c, sx = land.slopeX[i], sy = land.slopeY[i];
    if ((F.avoid >> land.ground[i]) & 1 || land.height[i] < land.seaRaw + 8 || sx * sx + sy * sy > 260 * 260) return false;
  }
  const keep = F.keep;
  for (const s of land.placed) if (x >= s.x0 - keep.stamp && y >= s.y0 - keep.stamp && x < s.x0 + s.w + keep.stamp && y < s.y0 + s.h + keep.stamp) return false;
  return edge(land, 'road', x, y) >= keep.road && edge(land, 'river', x, y) >= keep.river && edge(land, 'scar', x, y) >= keep.scar && edge(land, 'hull', x, y) >= keep.hull;
}

const regionAt = (land, x, y) => land.region[(y >> 4) * land.N + (x >> 4)];

// ---------------------------------------------------------------- the shapes

// The tiles of one piece of a kind with its middle at (x, y): [[x, y, char code]].
function shape(land, name, row, x, y) {
  const seed = land.seed, h = dice(seed, x, y, P.SHAPE), h2 = dice(seed, x, y, P.SHAPE + 1);
  const ch = code(row.char), out = [];
  const put = (dx, dy, c) => out.push([x + dx, y + dy, c]);
  switch (name) {
    case 'ring': { // standing stones evenly round, the offering stone in the middle
      const ring = RING[between(h, row.radius) === 3 ? 3 : 4], n = between(h >>> 4, row.stones), turn = (h >>> 8) % ring.length;
      for (let i = 0; i < n; i++) put(...ring[(Math.floor((i * ring.length) / n) + turn) % ring.length], ch);
      put(0, 0, code(row.middle));
      break;
    }
    case 'vigil': { // three lamps round an offering stone
      const s = h & 1 ? 1 : -1;
      put(0, 0, code(row.middle)); put(0, -2 * s, ch); put(2, s, ch); put(-2, s, ch);
      break;
    }
    case 'machine': { // the hulk, a few posts round it, sometimes a lamp at its side
      put(0, 0, ch);
      const ring = RING[3], n = between(h, row.posts), turn = (h >>> 4) % ring.length;
      for (let i = 0; i < n; i++) put(...ring[(Math.floor((i * ring.length) / n) + turn + (i & 1)) % ring.length], code(row.post));
      if ((h >>> 12) % row.lamp === 0) { const [dx, dy] = BESIDE[(h >>> 16) & 3]; put(dx * 2, dy * 2, code(row.light)); }
      break;
    }
    case 'shard': { // a broken line of hull, its ends always there
      const [dx, dy] = DIRS[h & 3], n = between(h >>> 4, row.count);
      for (let i = 0; i < n; i++) if (i === 0 || i === n - 1 || (dice(seed, x + i, y, P.SHAPE + 2) % row.broken)) put((i - (n >> 1)) * dx, (i - (n >> 1)) * dy, ch);
      break;
    }
    case 'markers': { // graves in a row
      const [dx, dy] = DIRS[h & 3], n = between(h >>> 4, row.count), gap = between(h >>> 8, row.gap);
      for (let i = 0; i < n; i++) put(Math.floor(((2 * i - n + 1) * gap) / 2) * dx, Math.floor(((2 * i - n + 1) * gap) / 2) * dy, ch);
      break;
    }
    case 'ruin': { // the walls of a hut, a doorway two tiles wide in one, more fallen, something left inside
      const w = between(h, row.w), d = between(h >>> 4, row.h), x0 = -(w >> 1), y0 = -(d >> 1), side = (h >>> 8) & 3;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        if (i > 0 && j > 0 && i < w - 1 && j < d - 1) continue;
        const door = side === 0 ? j === 0 : side === 1 ? i === w - 1 : side === 2 ? j === d - 1 : i === 0;
        const along = side & 1 ? j : i, mid = (side & 1 ? d : w) >> 1;
        if (door && (along === mid || along === mid - 1)) continue;
        if (dice(seed, x + i, y + j, P.SHAPE + 2) % row.broken === 0) continue;
        put(x0 + i, y0 + j, ch);
      }
      put(x0 + 1 + (h2 % (w - 2)), y0 + 1 + ((h2 >>> 8) % (d - 2)), code(row.inside[(h2 >>> 16) % row.inside.length]));
      break;
    }
    case 'bones': { // a row of ribs along x or y, the head two tiles past the last
      const [dx, dy] = DIRS[h & 1], n = between(h >>> 4, row.ribs), back = (h >>> 8) & 1 ? 1 : -1;
      for (let i = 0; i < n; i++) put((i - (n >> 1)) * dx * back, (i - (n >> 1)) * dy * back, ch);
      put((n - (n >> 1) + 1) * dx * back, (n - (n >> 1) + 1) * dy * back, code(row.head));
      break;
    }
    case 'tower': { // the tower, and what fell from it lying a few tiles off
      put(0, 0, ch);
      const ring = RING[3], n = between(h >>> 4, row.stones), turn = (h >>> 8) % ring.length;
      for (let i = 0; i < n; i++) put(...ring[(turn + i * 3) % ring.length], code(row.rubble));
      break;
    }
    case 'camp': { // a cold fire, the shelter two tiles off it, sometimes a crate left
      put(0, 0, ch);
      const [dx, dy] = BESIDE[h & 3];
      put(2 * dx, 2 * dy, code(row.shelter));
      if ((h >>> 4) % row.crates === 0) put(-dy - dx, dx - dy, code(row.crate));
      break;
    }
    case 'cairn': case 'waystone': case 'tied pine': { // one stone; an offering at its foot, always or sometimes
      put(0, 0, ch);
      if (row.with && (!row.offering || (h >>> 4) % row.offering === 0)) put(...BESIDE[h & 3], code(row.with));
      break;
    }
    default: put(0, 0, ch); // a lamp
  }
  return out;
}

function piece(F, land, name, x, y) {
  const row = F.kinds[name], tiles = shape(land, name, row, x, y);
  for (const [tx, ty] of tiles) if (!stands(F, land, tx, ty)) return null;
  return { kind: name, x, y, tiles, clear: row.clear | 0 };
}

// ---------------------------------------------------------------- prepared once per land

function prepared(land) {
  const table = land.finds;
  if (land._finds && land._finds.table === table) return land._finds;
  const gid = land.groundId;
  const F = land._finds = {
    table, kinds: table.kinds, keep: table.keep, cell: table.cell | 0, density: table.density | 0,
    avoid: (table.avoid || []).reduce((m, n) => (gid[n] === undefined ? m : m | (1 << gid[n])), 0),
    fixed: [], byChunk: new Map(), cells: new Map(),
    // the kinds off the road, the rarest first so the commoner do not take their cells
    far: Object.entries(table.kinds).filter(([, r]) => r.far).sort((a, b) => b[1].far.one_in - a[1].far.one_in).map(([name, r], n) => ({ name, n, ...r.far })),
    way: Object.entries(table.kinds).filter(([, r]) => r.way).map(([name, r]) => ({ name, ...r.way })),
  };
  pylons(F, land);
  wayside(F, land);
  for (const p of F.fixed) {
    const r = Math.max(p.clear, ...p.tiles.map(([x, y]) => Math.max(Math.abs(x - p.x), Math.abs(y - p.y))));
    for (let cy = Math.floor((p.y - r) / CHUNK); cy <= Math.floor((p.y + r) / CHUNK); cy++) for (let cx = Math.floor((p.x - r) / CHUNK); cx <= Math.floor((p.x + r) / CHUNK); cx++) {
      const key = cy * 65536 + cx;
      if (!F.byChunk.has(key)) F.byChunk.set(key, []);
      F.byChunk.get(key).push(p);
    }
  }
  return F;
}

// The old lines: a pylon every step along each, some fallen, some gone, here and there a lamp
// still lit at one's foot. Where one cannot stand it is moved a little along the line.
function pylons(F, land) {
  const t = F.table.line, seed = land.seed;
  (F.table.lines || []).forEach((line, n) => {
    const [ax, ay] = line.from, [bx, by] = line.to, L = Math.round(Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2));
    const at = (d) => [ax + Math.floor(((bx - ax) * d * 2 + L) / (2 * L)), ay + Math.floor(((by - ay) * d * 2 + L) / (2 * L))];
    for (let i = 0; i * t.step <= L; i++) {
      const h = dice(seed, n, i, P.LINE);
      if (h % t.missing === 0) continue;
      for (const o of [0, 1, -1, 2, -2]) {
        const [x, y] = at(i * t.step + o * t.nudge);
        if (!stands(F, land, x, y)) continue;
        const tiles = [[x, y, code((h >>> 8) % t.fallen === 0 ? t.down : t.pylon)]];
        const [dx, dy] = BESIDE[(h >>> 16) & 3];
        if ((h >>> 20) % t.lamp === 0 && stands(F, land, x + 2 * dx, y + 2 * dy)) tiles.push([x + 2 * dx, y + 2 * dy, code(t.light)]);
        F.fixed.push({ kind: 'pylon', line: line.name, x, y, tiles, clear: 1 });
        break;
      }
    }
    if (t.road) oldRoad(F, land, line, n, at, L);
  });
}

// The old road beside a line: dead straight, as wide as the table says and a few tiles to one
// side of the pylons, in stretches with gaps between where it has gone under. Each stretch is
// a piece laid under what grows (under: only where nothing stands), so the wood that closed
// over the road keeps it.
function oldRoad(F, land, line, n, at, L) {
  const r = F.table.line.road, seed = land.seed, c = code(r.char);
  const [ax, ay] = line.from, [bx, by] = line.to;
  // the side step, a whole tile across the line
  const sx = -Math.round((by - ay) / L), sy = Math.round((bx - ax) / L);
  const nx = sx || (Math.abs(by - ay) > Math.abs(bx - ax) ? 1 : 0), ny = sy || (nx ? 0 : 1);
  let d = between(dice(seed, n, 0, P.LINE + 2), r.gap), k = 1;
  while (d < L) {
    const on = between(dice(seed, n, k, P.LINE + 3), r.on), tiles = [];
    for (let i = 0; i < on && d + i < L; i++) {
      const [x, y] = at(d + i);
      for (let w = 0; w < r.width; w++) {
        const tx = x + nx * (r.off + w), ty = y + ny * (r.off + w);
        if (dice(seed, tx, ty, P.LINE + 4) % r.worn === 0 || !stands(F, land, tx, ty)) continue;
        if (!tiles.some(([px, py]) => px === tx && py === ty)) tiles.push([tx, ty, c]);
      }
    }
    if (tiles.length) {
      const [mx, my] = tiles[tiles.length >> 1];
      F.fixed.push({ kind: 'old road', line: line.name, x: mx, y: my, tiles, clear: 0, under: true });
    }
    d += on + between(dice(seed, n, k, P.LINE + 5), r.gap);
    k++;
  }
}

// Pieces by the way: walking each road from its start, one is due after so many tiles (dice
// between the table's least and most, further apart in region 3), on one side or the other, as
// far off as its kind says. Where none can stand it is tried again every 8 tiles on.
function wayside(F, land) {
  const t = F.table.way, seed = land.seed, mine = [];
  if (!t || !F.way.length || F.density <= 0) return;
  const total = F.way.reduce((s, k) => s + k.share, 0);
  land.lines.roads.forEach((road, rn) => {
    let gap = 0, count = 0, need = 0, prev = null;
    const due = (x, y) => {
      const span = regionAt(land, x, y) === 1 || regionAt(land, x, y) === 2 ? t.every : t.every_high;
      return Math.floor((between(dice(seed, rn, count, P.WAY), span) * 100) / F.density);
    };
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, ay] = road.pts[i - 1], [bx, by] = road.pts[i];
      const len = Math.round(Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2));
      for (let s = 0; s < len; s++) {
        const x = ax + Math.round(((bx - ax) * s) / len), y = ay + Math.round(((by - ay) * s) / len);
        if (!need) need = due(x, y) >> 1; // the first comes sooner: a road starts at a place
        if (++gap < need || (gap - need) % 8) continue;
        const h = dice(seed, x, y, P.WAY + 1);
        // never the kind this road had last
        let u = h % (total - (prev ? prev.share : 0)), kind = F.way[0];
        for (const k of F.way) { if (k === prev) continue; if (u < k.share) { kind = k; break; } u -= k.share; }
        const far = F.kinds[kind.name].far;
        if (far && far.scar && edge(land, 'scar', x, y) > far.scar) kind = F.way[0]; // hull only by the scar; elsewhere the table's first kind
        const off = (road.w >> 1) + 1 + between(h >>> 8, kind.off);
        for (const side of (h >>> 16) & 1 ? [1, -1] : [-1, 1]) {
          const px = x - Math.round(((by - ay) * off * side) / len), py = y + Math.round(((bx - ax) * off * side) / len);
          const d = edge(land, 'road', px, py);
          if (d < kind.off[0] || d > kind.off[1] + 2) continue;
          if (mine.some((p) => (p.x - px) ** 2 + (p.y - py) ** 2 < t.apart * t.apart)) continue;
          if (F.fixed.some((p) => (p.x - px) ** 2 + (p.y - py) ** 2 < 100)) continue;
          const p = piece(F, land, kind.name, px, py);
          if (!p) continue;
          p.way = road.name;
          mine.push(p);
          gap = 0; count++; need = due(x, y); prev = kind;
          break;
        }
      }
    }
  });
  F.fixed.push(...mine);
}

// The piece of a grid cell off the road, or null: each kind throws for the cell, the rarest
// first, and the first whose place fits has it. Worked out when first asked for, then kept.
function cellPiece(F, land, gx, gy) {
  const key = gy * 4096 + gx;
  let p = F.cells.get(key);
  if (p !== undefined) return p;
  p = null;
  const seed = land.seed, S = F.cell, edgeMost = Math.floor(land.size / S);
  if (gx >= 0 && gy >= 0 && gx < edgeMost && gy < edgeMost) {
    for (const k of F.far) {
      if (dice(seed, gx, gy, P.CELL + k.n) % (k.one_in * 100) >= F.density) continue;
      p = farPiece(F, land, k, gx, gy);
      if (p) break;
    }
  }
  F.cells.set(key, p);
  return p;
}

function farPiece(F, land, k, gx, gy) {
  const seed = land.seed, S = F.cell, tries = [];
  if (k.rise) {
    // the cells of the fields that stand above the land round them, from a start the dice pick
    const n = S >> 4, from = dice(seed, gx, gy, P.TRY + k.n) % (n * n);
    for (let j = 0; j < n * n && tries.length < 3; j++) {
      const c = (from + j) % (n * n), cx = ((gx * S) >> 4) + (c % n), cy = ((gy * S) >> 4) + ((c / n) | 0);
      if (land.ridge[cy * land.N + cx]) tries.push([cx * 16 + (dice(seed, cx, cy, P.TRY + 50) & 15), cy * 16 + ((dice(seed, cx, cy, P.TRY + 50) >>> 4) & 15)]);
    }
  } else {
    for (let j = 0; j < 3; j++) { const h = dice(seed, gx * 3 + j, gy, P.TRY + k.n); tries.push([gx * S + (h % S), gy * S + ((h >>> 12) % S)]); }
  }
  for (const [x, y] of tries) {
    // a margin inside the cell, so the pieces of two cells never meet
    if (x % S < EDGE || y % S < EDGE || x % S >= S - EDGE || y % S >= S - EDGE) continue;
    const reg = regionAt(land, x, y);
    if (!reg || (k.regions && !k.regions.includes(reg))) continue;
    if (reg !== 1 && reg !== 2 && dice(seed, x, y, P.TRY + 60) % 100 >= F.table.high) continue;
    const d = edge(land, 'road', x, y);
    if (d < k.road[0] || d > k.road[1]) continue;
    if (k.scar) { const sd = edge(land, 'scar', x, y); if (sd > k.scar || dice(seed, x, y, P.TRY + 61) % k.scar < sd) continue; }
    if (F.fixed.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 24 * 24)) continue;
    const p = piece(F, land, k.name, x, y);
    if (p) return p;
  }
  return null;
}

// ---------------------------------------------------------------- the chunk

const HERE = [];

export function placeFinds(k, land, X0, Y0) {
  if (!land.finds) return;
  const F = prepared(land), S = F.cell;
  let n = 0;
  const fixed = F.byChunk.get(Math.floor(Y0 / CHUNK) * 65536 + Math.floor(X0 / CHUNK));
  if (fixed) for (const p of fixed) HERE[n++] = p;
  const gx1 = Math.floor((X0 + CHUNK - 1 + REACH) / S), gy1 = Math.floor((Y0 + CHUNK - 1 + REACH) / S);
  for (let gy = Math.floor((Y0 - REACH) / S); gy <= gy1; gy++) for (let gx = Math.floor((X0 - REACH) / S); gx <= gx1; gx++) {
    const p = cellPiece(F, land, gx, gy);
    if (p && p.x + REACH >= X0 && p.y + REACH >= Y0 && p.x - REACH < X0 + CHUNK && p.y - REACH < Y0 + CHUNK) HERE[n++] = p;
  }
  if (!n) return;
  const ch = k.ch;
  // growth cleared round the pieces that ask for it, back to the ground under it
  for (let i = 0; i < n; i++) {
    const p = HERE[i], r = p.clear;
    if (!r) continue;
    for (let y = Math.max(Y0, p.y - r); y <= Math.min(Y0 + CHUNK - 1, p.y + r); y++) for (let x = Math.max(X0, p.x - r); x <= Math.min(X0 + CHUNK - 1, p.x + r); x++) {
      if ((x - p.x) ** 2 + (y - p.y) ** 2 > r * r + r) continue;
      const t = (y - Y0) * CHUNK + x - X0, v = ch[t], base = k.gch[k.cls[(y - Y0 + M) * G + x - X0 + M]];
      if (k.blocked[v] && v !== WATER && v !== CLIFF && base !== WATER && base !== CLIFF && !k.onLine[t]) ch[t] = base;
    }
  }
  // then each piece's tiles that fall here, on open ground only and never by a road
  for (let i = 0; i < n; i++) for (const [x, y, c] of HERE[i].tiles) {
    if (x < X0 || y < Y0 || x >= X0 + CHUNK || y >= Y0 + CHUNK) continue;
    const t = (y - Y0) * CHUNK + x - X0, v = ch[t];
    if (v === WATER || v === CLIFF || v === ROAD || (k.onLine[t] & 7) || k.road[t] < F.keep.road) continue;
    if (HERE[i].under && k.blocked[v]) continue; // the old road, under the wood that closed over it
    ch[t] = c;
  }
  HERE.length = 0;
}

// The pieces whose middle lies in a box of land tiles (x1, y1 not included).
export function findsIn(land, x0, y0, x1, y1) {
  if (!land.finds) return [];
  const F = prepared(land), S = F.cell, out = [];
  const inside = (p) => p.x >= x0 && p.y >= y0 && p.x < x1 && p.y < y1;
  for (const p of F.fixed) if (inside(p)) out.push(p);
  for (let gy = Math.floor(y0 / S); gy <= Math.floor((y1 - 1) / S); gy++) for (let gx = Math.floor(x0 / S); gx <= Math.floor((x1 - 1) / S); gx++) {
    const p = cellPiece(F, land, gx, gy);
    if (p && inside(p)) out.push(p);
  }
  return out;
}
