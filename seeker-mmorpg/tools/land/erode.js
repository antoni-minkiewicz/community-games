// Water cuts the land. Each step every cell sends its rain to its lowest neighbour, and the
// ground wears down faster where more water passes (the stream-power rule).
//
// The method is the implicit stream-power solver of Braun and Willett (2013, "A very
// efficient O(n), implicit and parallel method to solve the stream power equation", the
// idea behind FastScape), with hollows filled by priority-flood plus epsilon (Barnes,
// Lehman and Mulla 2014). Both written here from the papers, in our own few lines.

import { Heap, DX, DY, DL } from './grid.js';

// Route water over the land. Sea cells (below `sea`) and the edge of the land are where it
// leaves. Returns the cells from the outlets upwards (`order`, `count` of them), each
// cell's receiver (-1 where water leaves), and the surface with hollows filled.
export function route(h, N, sea) {
  const filled = Float64Array.from(h);
  const rec = new Int32Array(N * N).fill(-1);
  const done = new Uint8Array(N * N);
  const order = new Int32Array(N * N);
  const heap = new Heap(N * N);
  let count = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (h[i] < sea) { done[i] = 1; continue; }
    let edge = x === 0 || y === 0 || x === N - 1 || y === N - 1;
    for (let d = 0; d < 4 && !edge; d++) if (h[i + DX[d] + DY[d] * N] < sea) edge = true;
    if (edge) { done[i] = 1; heap.push(h[i], i); }
  }
  while (heap.n > 0) {
    const i = heap.pop(), x = i % N, y = (i - x) / N;
    order[count++] = i;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx;
      if (done[j]) continue;
      done[j] = 1;
      filled[j] = Math.max(filled[j], filled[i] + 1e-3);
      heap.push(filled[j], j);
    }
  }
  // each land cell drains to its steepest lower neighbour on the filled surface
  for (let k = 0; k < count; k++) {
    const i = order[k], x = i % N, y = (i - x) / N;
    let best = 0, to = -1;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx;
      const s = (filled[i] - Math.max(filled[j], h[j] < sea ? sea : filled[j])) / DL[d];
      if (s > best) { best = s; to = j; }
    }
    rec[i] = to;
  }
  return { order, count, rec, filled };
}

// Water gathered at each cell: its own rain plus all that drains into it.
export function gather(r, rain, N) {
  const q = Float64Array.from(rain);
  for (let k = r.count - 1; k >= 0; k--) { const i = r.order[k], j = r.rec[i]; if (j >= 0) q[j] += q[i]; }
  return q;
}

export function erode(h, N, rain, opt, sea, log = () => {}) {
  const { steps, k, m, talus, uplift } = opt;
  for (let s = 0; s < steps; s++) {
    const r = route(h, N, sea);
    for (let i = 0; i < N * N; i++) if (h[i] >= sea) h[i] = r.filled[i]; // hollows fill with silt
    const q = gather(r, rain, N);
    for (let t = 0; t < r.count; t++) {
      const i = r.order[t], j = r.rec[i];
      if (uplift) h[i] += uplift[i];
      if (j < 0) continue;
      const base = h[j] < sea ? sea : h[j];
      const dx = (i % N) !== (j % N) && Math.abs(i - j) > 1 ? Math.SQRT2 : 1;
      const f = k * Math.pow(q[i], m) / dx;
      const nh = (h[i] + f * base) / (1 + f);
      if (nh < h[i]) h[i] = Math.max(nh, base + 1e-3);
    }
    if (talus) slump(h, N, talus, sea);
    if (s % 10 === 9) log(`erosion step ${s + 1}`);
  }
}

// Loose rock slides off slopes steeper than `talus` metres a cell, half the excess a pass.
function slump(h, N, talus, sea) {
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    if (h[i] < sea) continue;
    let lo = i, drop = 0;
    for (let d = 0; d < 8; d++) {
      const j = i + DX[d] + DY[d] * N, e = (h[i] - h[j]) / DL[d];
      if (e > drop) { drop = e; lo = j; }
    }
    if (drop > talus) {
      const move = (drop - talus) * 0.25;
      h[i] -= move; h[lo] += move;
    }
  }
}
