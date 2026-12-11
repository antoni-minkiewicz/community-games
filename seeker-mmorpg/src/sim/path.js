// Paths: a breadth-first flood in eight directions, without cutting corners, over a 128 x 128
// window around the walker, on flat arrays that are reused and never cleared (a generation
// number says which entries are from this search). The client runs the same code to start
// your walk on the click.

import { walkable } from './map.js';

const WIN = 128, HALF = 64;
const seen = new Int32Array(WIN * WIN);
const from = new Int8Array(WIN * WIN);
const queue = new Int32Array(WIN * WIN);
let gen = 0;

// West, east, south, north, then the diagonals. The order is fixed, so the path is too.
const DX = [-1, 1, 0, 0, -1, 1, -1, 1];
const DY = [0, 0, 1, -1, 1, 1, -1, -1];

export function canStep(map, x, y, d) {
  const nx = x + DX[d], ny = y + DY[d];
  if (!walkable(map, nx, ny)) return false;
  if (d >= 4) return walkable(map, nx, y) && walkable(map, x, ny);
  return true;
}

// The shortest path from (sx, sy) to the first tile at Chebyshev distance r from (tx, ty):
// r = 0 is that tile, r = 1 is beside it. Returns [x0, y0, x1, y1, ...] starting with the
// start tile, or null; with `closest`, a goal it cannot reach gives the path to the tile it
// found nearest the goal instead (across a river, to the near bank). Written plainly for
// speed: it runs for every click.
export function flood(map, sx, sy, tx, ty, r = 0, maxLen = 128, closest = false) {
  const goal = (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty)) === r;
  if (goal(sx, sy)) return [sx, sy];
  if (++gen > 0x7ffffff0) { seen.fill(0); gen = 1; }
  const B = map.blockedAt;
  const ox = sx - HALF, oy = sy - HALF;
  let best = -1, bestD = (sx - tx) * (sx - tx) + (sy - ty) * (sy - ty);
  let head = 0, tail = 0;
  const s = HALF + HALF * WIN;
  seen[s] = gen;
  from[s] = -1;
  queue[tail++] = s;
  while (head < tail) {
    const li = queue[head++];
    const lx = li & (WIN - 1), ly = li >> 7;
    const x = lx + ox, y = ly + oy;
    if (closest) { const d = (x - tx) * (x - tx) + (y - ty) * (y - ty); if (d < bestD) { bestD = d; best = li; } }
    // which of the four straight neighbours are open
    const w = !B(x - 1, y), e = !B(x + 1, y);
    const n = !B(x, y - 1), so = !B(x, y + 1);
    for (let d = 0; d < 8; d++) {
      const dx = DX[d], dy = DY[d];
      let open;
      switch (d) {
        case 0: open = w; break;
        case 1: open = e; break;
        case 2: open = so; break;
        case 3: open = n; break;
        case 4: open = so && w && !B(x - 1, y + 1); break;
        case 5: open = so && e && !B(x + 1, y + 1); break;
        case 6: open = n && w && !B(x - 1, y - 1); break;
        default: open = n && e && !B(x + 1, y - 1);
      }
      if (!open) continue;
      const nlx = lx + dx, nly = ly + dy;
      if (nlx < 0 || nly < 0 || nlx >= WIN || nly >= WIN) continue;
      const ni = nlx + nly * WIN;
      if (seen[ni] === gen) continue;
      seen[ni] = gen;
      from[ni] = d;
      const nx = x + dx, ny = y + dy;
      if (Math.max(Math.abs(nx - tx), Math.abs(ny - ty)) === r) return trace(ni, ox, oy, maxLen);
      queue[tail++] = ni;
    }
  }
  return best >= 0 ? trace(best, ox, oy, maxLen) : null;
}

function trace(li, ox, oy, maxLen) {
  const rev = [];
  while (from[li] >= 0) {
    const lx = li & (WIN - 1), ly = li >> 7;
    rev.push(ly + oy, lx + ox);
    const d = from[li];
    li = (lx - DX[d]) + (ly - DY[d]) * WIN;
  }
  const lx = li % WIN, ly = (li / WIN) | 0;
  rev.push(ly + oy, lx + ox);
  rev.reverse();
  return rev.length > (maxLen + 1) * 2 ? rev.slice(0, (maxLen + 1) * 2) : rev;
}

// The nearest tile to (tx, ty) in the given area, by straight distance, or null.
export function nearestInArea(map, label, tx, ty, radius = 16) {
  let best = null, bestD = Infinity;
  for (let r = 0; r <= radius; r++) {
    if (best && r * r > bestD) break;
    for (let y = ty - r; y <= ty + r; y++) {
      for (let x = tx - r; x <= tx + r; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
        if (map.areaAt(x, y) !== label || !label) continue;
        const d = (x - tx) * (x - tx) + (y - ty) * (y - ty);
        if (d < bestD) { bestD = d; best = [x, y]; }
      }
    }
  }
  return best;
}

// Walking to a clicked tile: snapped to the nearest tile that can be reached.
export function pathTo(map, sx, sy, tx, ty, maxLen = 128) {
  const label = map.areaAt(sx, sy);
  let gx = tx, gy = ty;
  if (map.areaAt(tx, ty) !== label || !label) {
    const near = label ? nearestInArea(map, label, tx, ty) : null;
    if (!near) return null;
    [gx, gy] = near;
  }
  return flood(map, sx, sy, gx, gy, 0, maxLen, true);
}

// Walking to stand next to something (a node): any tile one step from it.
export function pathBeside(map, sx, sy, tx, ty, maxLen = 128) {
  return flood(map, sx, sy, tx, ty, 1, maxLen);
}

export function facingOf(dx, dy) {
  for (let d = 0; d < 8; d++) if (DX[d] === Math.sign(dx) && DY[d] === Math.sign(dy)) return d;
  return 2;
}

export const DIRS = { DX, DY };
