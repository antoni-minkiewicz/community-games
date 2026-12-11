// Lines over the land: rivers from the water that gathers, the scar of the fall, the pinned
// places settled onto the ground, and roads as the cheapest walk between them.

import { Heap, DX, DY, DL, clamp } from './grid.js';

const cellPt = (i, N, T) => [(i % N) * T + T / 2, Math.floor(i / N) * T + T / 2];

// ---- rivers ----

// Every cell gathering at least `min` water is river. Each river is followed up from its
// mouth along the larger branch; side branches become their own lines that end where they
// join. A line is cut where its width changes, so each piece has one width.
export function traceRivers(r, q, h, N, plan) {
  const T = plan.cell, { min, widthPer, maxW } = plan.rivers;
  const isRiver = (i) => i >= 0 && h[i] >= plan.sea && q[i] >= min;
  const main = new Int32Array(N * N).fill(-1); // the largest river cell draining into each cell
  const mouths = [];
  for (let k = 0; k < r.count; k++) {
    const i = r.order[k];
    if (!isRiver(i)) continue;
    const j = r.rec[i];
    if (isRiver(j)) { if (main[j] < 0 || q[i] > q[main[j]] || (q[i] === q[main[j]] && i < main[j])) main[j] = i; }
    else mouths.push(i);
  }
  const width = (i) => clamp(Math.round(Math.sqrt(q[i]) * widthPer), 2, maxW);
  const out = [];
  const starts = mouths.map((i) => [i, r.rec[i]]);
  while (starts.length) {
    const [first, below] = starts.shift();
    const cells = below >= 0 ? [below, first] : [first];
    for (let i = main[first]; i >= 0; i = main[i]) cells.push(i);
    // side branches of this stem start later
    for (const c of cells.slice(below >= 0 ? 1 : 0)) {
      const x = c % N, y = (c - x) / N;
      for (let d = 0; d < 8; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (r.rec[j] === c && isRiver(j) && main[c] !== j) starts.push([j, c]);
      }
    }
    // downstream first in the file reads oddly; lines run from source to mouth
    cells.reverse();
    let piece = [cells[0]], w = width(cells[Math.min(1, cells.length - 1)]);
    for (let k = 1; k < cells.length; k++) {
      piece.push(cells[k]);
      const nw = width(cells[k]);
      if (nw !== w && piece.length > 6) {
        out.push({ w, cells: piece });
        piece = [cells[k]]; w = nw;
      }
    }
    if (piece.length > 1) out.push({ w, cells: piece });
  }
  return out.map((p) => ({ name: '', w: p.w, cells: p.cells, pts: simplify(p.cells.map((c) => cellPt(c, N, T)), 6) }));
}

// ---- drawing lines onto cells ----

// Every cell a line of points (in tiles) passes through, edge to edge so it cannot be
// slipped through diagonally, widened to `w` tiles.
export function rasterLine(pts, w, N, T, fn) {
  const rad = Math.max(0, Math.floor(w / 2 / T));
  for (let k = 1; k < pts.length; k++) {
    let x0 = Math.floor(pts[k - 1][0] / T), y0 = Math.floor(pts[k - 1][1] / T);
    const x1 = Math.floor(pts[k][0] / T), y1 = Math.floor(pts[k][1] / T);
    const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    // one straight step at a time (walking the grid)
    for (let ix = 0, iy = 0; ; ) {
      for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
        const x = x0 + ox, y = y0 + oy;
        if (x >= 0 && y >= 0 && x < N && y < N) fn(y * N + x);
      }
      if (ix === dx && iy === dy) break;
      if (iy === dy || (ix < dx && (1 + 2 * ix) * dy < (1 + 2 * iy) * dx)) { x0 += sx; ix++; }
      else { y0 += sy; iy++; }
    }
  }
}

// ---- placing the pins ----

export function settle(pins, land, plan) {
  const { N, h, river } = land, T = plan.cell, sea = plan.sea;
  const wet = (i) => h[i] < sea;
  const near = (i, test) => {
    const x = i % N, y = (i - x) / N;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx >= 0 && ny >= 0 && nx < N && ny < N && test(ny * N + nx)) return true;
    }
    return false;
  };
  const tests = {
    coast: (i) => !wet(i) && !river[i] && near(i, wet),
    bank: (i) => !wet(i) && !river[i] && near(i, (j) => river[j]),
    // on the river's east or west bank: the river is the next cell west or east
    east: (i) => !wet(i) && !river[i] && river[i - 1] === 1,
    west: (i) => !wet(i) && !river[i] && river[i + 1] === 1,
    river: (i) => river[i] === 1 && !wet(i),
  };
  return pins.map((p) => {
    let x = p.x, y = p.y;
    if (p.snap && p.snap !== 'scar') { // onto the scar is done once the scar is drawn
      const test = tests[p.snap];
      if (!test) throw new Error(`pin ${p.name}: no snap "${p.snap}"`);
      const cx = Math.floor(p.x / T), cy = Math.floor(p.y / T);
      let best = -1, bd = Infinity;
      for (let r = 0; r <= 40 && best < 0; r++)
        for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) {
          if (Math.max(Math.abs(xx - cx), Math.abs(yy - cy)) !== r || xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
          const i = yy * N + xx;
          const d = Math.hypot(xx * T + T / 2 - p.x, yy * T + T / 2 - p.y);
          if (test(i) && d < bd) { bd = d; best = i; }
        }
      if (best < 0) throw new Error(`pin ${p.name}: nothing to snap to (${p.snap})`);
      [x, y] = cellPt(best, N, T);
    }
    const i = Math.floor(y / T) * N + Math.floor(x / T);
    return { name: p.name, x, y, stamp: p.stamp, region: land.region[i] };
  });
}

// ---- the scar ----

export function scarLine(plan, sites) {
  const s = plan.scar, end = sites.find((p) => p.name === s.to);
  const pts = [s.from, [end.x, end.y]];
  const [ax, ay] = pts[0], [bx, by] = pts[1];
  const dir = Math.round(Math.atan2(by - ay, bx - ax) * 180 / Math.PI);
  // a piece drawn in a stamp ("stamped") is not listed again
  const hulls = s.hulls.filter((u) => !u.stamped).map((u) => {
    const t = (u.y - ay) / (by - ay);
    return { x: Math.round(ax + (bx - ax) * t), y: u.y, len: u.len, dir };
  });
  return { scar: { w: s.w, pts }, hulls };
}

// ---- roads ----

// The cheapest walk over cells between two places. Steeper costs more, uphill more than
// downhill. The sea and the river are shut except at the crossings. Ground already walked
// by an earlier road is cheaper, so roads join.
export function findRoad(land, plan, a, b, opt) {
  const { N, h, ground, river } = land, T = plan.cell, c = plan.roadCost, sea = plan.sea;
  const m = c.margin;
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) / T) - m), x1 = Math.min(N - 1, Math.floor(Math.max(a.x, b.x) / T) + m);
  const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) / T) - m), y1 = Math.min(N - 1, Math.floor(Math.max(a.y, b.y) / T) + m);
  const W = x1 - x0 + 1, H = y1 - y0 + 1;
  const local = (x, y) => (y - y0) * W + (x - x0);
  const cost = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  const closed = new Uint8Array(W * H);
  const ground1 = plan.groundNames;
  const shut = (i) => h[i] < sea || (river[i] && !opt.crossing.has(i));
  const sa = Math.floor(a.y / T) * N + Math.floor(a.x / T), sb = Math.floor(b.y / T) * N + Math.floor(b.x / T);
  const bx = sb % N, by = (sb - bx) / N;
  const heap = new Heap(W * H * 8);
  const est = (x, y) => { const dx = Math.abs(x - bx), dy = Math.abs(y - by); return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * c.floor; };
  const s0 = local(sa % N, Math.floor(sa / N));
  cost[s0] = 0;
  heap.push(est(sa % N, Math.floor(sa / N)), s0);
  while (heap.n > 0) {
    const li = heap.pop();
    if (closed[li]) continue;
    closed[li] = 1;
    const x = (li % W) + x0, y = Math.floor(li / W) + y0, i = y * N + x;
    if (i === sb) break;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
      const j = ny * N + nx;
      if (shut(j) && j !== sb) continue;
      if (d >= 4 && (shut(y * N + nx) || shut(ny * N + x))) continue; // no cutting corners
      const g = (Math.max(h[j], sea) - Math.max(h[i], sea)) / (DL[d] * T * plan.tileMetres);
      let step = DL[d] * (1 + (c.ground[ground1[ground[j]]] || 0) + (g > 0 ? c.up : c.down) * g * g);
      if (Math.abs(g) > c.steep) step *= c.steepTimes;
      if (opt.walked[j]) step *= c.join;
      if (opt.follow && opt.follow[j]) step *= c.follow;
      const lj = local(nx, ny), nc = cost[li] + step;
      if (nc < cost[lj]) { cost[lj] = nc; from[lj] = li; heap.push(nc + est(nx, ny), lj); }
    }
  }
  const lb = local(bx, by);
  if (from[lb] < 0 && lb !== s0) return null;
  const cells = [];
  for (let li = lb; li >= 0; li = from[li]) cells.push(((Math.floor(li / W) + y0) * N) + (li % W) + x0);
  return cells.reverse();
}

// Cell centres to a smooth line of whole tiles, starting and ending on the places.
export function smoothRoad(cells, a, b, N, T) {
  let pts = cells.map((i) => cellPt(i, N, T));
  pts[0] = [a.x, a.y]; pts[pts.length - 1] = [b.x, b.y];
  for (let k = 0; k < 2; k++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [px, py] = pts[i], [qx, qy] = pts[i + 1];
      if (i > 0) out.push([0.75 * px + 0.25 * qx, 0.75 * py + 0.25 * qy]);
      if (i < pts.length - 2) out.push([0.25 * px + 0.75 * qx, 0.25 * py + 0.75 * qy]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return simplify(pts, 3);
}

// Douglas-Peucker, then whole tiles with no point repeated.
export function simplify(pts, tol) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = -1, fd = tol;
    const [ax, ay] = pts[a], [bx, by] = pts[b], len = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > fd) { fd = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (!keep[i]) continue;
    const p = [Math.round(pts[i][0]), Math.round(pts[i][1])];
    const l = out[out.length - 1];
    if (!l || l[0] !== p[0] || l[1] !== p[1]) out.push(p);
  }
  return out;
}
