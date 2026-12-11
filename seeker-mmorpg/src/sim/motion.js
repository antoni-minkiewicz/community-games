// Free movement, in whole numbers. A position is in units of 1/256 of a tile. A heading is a
// vector of length 1024, in any direction. A mover is a circle that slides along whatever is
// solid: a blocked tile is a square, a tree or a rock is a smaller circle in its tile.
//
// The host, every client and the tests run this same code, so a course (where from, which
// heading, from which tick) is all anybody needs to be told.
//
// A mover's state is { x, y, fx, fy, hx, hy, wOn, wx, wy }: where it is, which way it faces,
// the heading it holds (0, 0 for none), and an optional point to go to first.

export const UNIT = 256; // units in a tile
export const SHIFT = 8; // unit >> SHIFT is the tile
export const HEAD = 1024; // the length of a heading
const SUB = 64; // the longest piece a move is cut into, so nothing is skipped over

export const GAVE_UP = 1; // the point to go to could not be reached; the mover stands
export const RESTING = 2; // nothing left to do: no point, no heading

// The whole-number square root, rounded down. Math.sqrt is exact enough to start from on
// every machine, and the two loops make the answer certain.
export function isqrt(n) {
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

// a / b rounded away from zero, for b > 0: a push out of a wall must never fall short.
function away(a, b) {
  return a >= 0 ? Math.floor((a + b - 1) / b) : -Math.floor((b - 1 - a) / b);
}

// A direction of any length made into a heading. [0, 0] stays "none".
export function norm(hx, hy) {
  if (!hx && !hy) return [0, 0];
  const len = isqrt(hx * hx + hy * hy);
  return [Math.trunc((hx * HEAD) / len), Math.trunc((hy * HEAD) / len)];
}

export function dist(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return isqrt(dx * dx + dy * dy);
}

// Does a circle of radius R at (x, y) overlap anything solid? Outside the map is solid.
export function hits(map, x, y, R) {
  const W = map.w, H = map.h;
  const x0 = (x - R) >> SHIFT, x1 = (x + R) >> SHIFT, y0 = (y - R) >> SHIFT, y1 = (y + R) >> SHIFT;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      let kind = 1, cr = 0;
      if (tx >= 0 && ty >= 0 && tx < W && ty < H) { kind = map.solid[ty * W + tx]; cr = map.round[ty * W + tx]; }
      if (!kind) continue;
      const left = tx * UNIT, top = ty * UNIT;
      if (kind === 1) {
        const dx = x - (x < left ? left : x > left + UNIT ? left + UNIT : x);
        const dy = y - (y < top ? top : y > top + UNIT ? top + UNIT : y);
        if (dx * dx + dy * dy < R * R) return true;
      } else {
        const dx = x - (left + UNIT / 2), dy = y - (top + UNIT / 2), rr = R + cr;
        if (dx * dx + dy * dy < rr * rr) return true;
      }
    }
  }
  return false;
}

// Push the mover out of whatever it overlaps. Returns true if it was pushed.
function push(map, m, R) {
  const W = map.w, H = map.h;
  const x0 = (m.x - R) >> SHIFT, x1 = (m.x + R) >> SHIFT, y0 = (m.y - R) >> SHIFT, y1 = (m.y + R) >> SHIFT;
  let pushed = false;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      let kind = 1, cr = 0;
      if (tx >= 0 && ty >= 0 && tx < W && ty < H) { kind = map.solid[ty * W + tx]; cr = map.round[ty * W + tx]; }
      if (!kind) continue;
      const left = tx * UNIT, top = ty * UNIT;
      if (kind === 1) {
        const cx = m.x < left ? left : m.x > left + UNIT ? left + UNIT : m.x;
        const cy = m.y < top ? top : m.y > top + UNIT ? top + UNIT : m.y;
        const dx = m.x - cx, dy = m.y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        if (d2 === 0) { // inside the square: out through the nearest side
          const l = m.x - left, r = left + UNIT - m.x, u = m.y - top, d = top + UNIT - m.y;
          const least = Math.min(l, r, u, d);
          if (least === l) m.x = left - R;
          else if (least === r) m.x = left + UNIT + R;
          else if (least === u) m.y = top - R;
          else m.y = top + UNIT + R;
        } else {
          const d = isqrt(d2);
          m.x = cx + away(dx * R, d);
          m.y = cy + away(dy * R, d);
        }
        pushed = true;
      } else {
        const cx = left + UNIT / 2, cy = top + UNIT / 2, rr = R + cr;
        const dx = m.x - cx, dy = m.y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        if (d2 === 0) m.x = cx + rr;
        else {
          const d = isqrt(d2);
          m.x = cx + away(dx * rr, d);
          m.y = cy + away(dy * rr, d);
        }
        pushed = true;
      }
    }
  }
  return pushed;
}

// Move by (vx, vy), sliding along what is solid. Returns true if anything was in the way.
// A mover that starts free ends free: a piece of the move that cannot be made is not made.
export function travel(map, m, vx, vy, R) {
  const big = Math.max(Math.abs(vx), Math.abs(vy));
  if (!big) return false;
  const n = Math.ceil(big / SUB);
  let slid = false, px = 0, py = 0;
  for (let i = 1; i <= n; i++) {
    const cx = Math.trunc((vx * i) / n), cy = Math.trunc((vy * i) / n);
    const bx = m.x, by = m.y;
    m.x += cx - px; m.y += cy - py;
    px = cx; py = cy;
    if (push(map, m, R)) {
      slid = true;
      push(map, m, R);
      if (hits(map, m.x, m.y, R)) { m.x = bx; m.y = by; }
    }
  }
  return slid;
}

// One tick of a mover: to its point first if it has one, then along its heading with what is
// left of the tick's distance. Returns GAVE_UP and RESTING as bits.
export function advance(map, speed, R, m) {
  let rem = speed, out = 0;
  if (m.wOn) {
    const vx = m.wx - m.x, vy = m.wy - m.y;
    const d = isqrt(vx * vx + vy * vy);
    const go = d <= rem ? d : rem;
    if (d <= rem) travel(map, m, vx, vy, R);
    else travel(map, m, Math.trunc((vx * rem) / d), Math.trunc((vy * rem) / d), R);
    if (m.x === m.wx && m.y === m.wy) { m.wOn = 0; rem -= d; }
    else {
      const left = dist(m.x, m.y, m.wx, m.wy);
      rem = 0;
      // less than a quarter of the way it should have gone: something is in the way
      if ((d - left) * 4 < go) { m.wOn = 0; m.hx = 0; m.hy = 0; out |= GAVE_UP; }
    }
    if (!m.wOn) { m.wx = 0; m.wy = 0; }
  }
  if (rem > 0 && !m.wOn && (m.hx || m.hy)) {
    travel(map, m, Math.trunc((m.hx * rem) / HEAD), Math.trunc((m.hy * rem) / HEAD), R);
    m.fx = m.hx; m.fy = m.hy;
  }
  if (!m.wOn && !m.hx && !m.hy) out |= RESTING;
  return out;
}
