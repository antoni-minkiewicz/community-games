// Water cuts the land. Each step every cell sends its rain to its lowest neighbour, and the
// ground wears down faster where more water passes (the stream-power rule).
//
// The method is the implicit stream-power solver of Braun and Willett (2013, "A very
// efficient O(n), implicit and parallel method to solve the stream power equation", the
// idea behind FastScape), with hollows filled by priority-flood plus epsilon (Barnes,
// Lehman and Mulla 2014). Both written here from the papers, in our own few lines.

import { Heap, DX, DY, DL, hash, smooth } from './grid.js';

// Route water over the land. Sea cells (below `sea`) and the edge of the land are where it
// leaves. Returns the cells from the outlets upwards (`order`, `count` of them), each
// cell's receiver (-1 where water leaves), and the surface with hollows filled.
// `wander` (from wandering()) leans each cell's choice of receiver a little, the same way
// every time, so water on a long even slope drifts sideways and joins up instead of running
// down in straight rows side by side.
export function route(h, N, sea, wander = null) {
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
      let s = (filled[i] - Math.max(filled[j], h[j] < sea ? sea : filled[j])) / DL[d];
      if (wander && s > 0) s *= wander[i * 8 + d];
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

// Per cell and direction, a weight from 1 to 1 + `amount`, from the seed: [amount, low, high]
// leans only on ground the sketch puts over `low` metres, fully over `high`, so the low land
// by the sea drains as it always did.
export function wandering(N, seed, opt, base) {
  if (!opt) return null;
  const [amount, low, high] = opt;
  const w = new Float32Array(N * N * 8);
  for (let i = 0; i < N * N; i++) {
    const a = amount * smooth(low, high, base[i]);
    for (let d = 0; d < 8; d++) w[i * 8 + d] = 1 + a * hash(seed + 601, i, d);
  }
  return w;
}

// `creep` [rate, low, high]: soil creeps downhill each step, so the ground between streams
// rounds off and one stream takes the water of its neighbours, instead of every cell
// cutting its own gully. Only over `low` metres of the sketch, fully over `high`.
export function erode(h, N, rain, opt, sea, log = () => {}, wander = null, base = null) {
  const { steps, k, m, talus, uplift } = opt;
  let creep = null;
  if (opt.creep && base) {
    const [rate, low, high] = opt.creep;
    creep = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) creep[i] = rate * smooth(low, high, base[i]);
  }
  const lap = creep ? new Float64Array(N * N) : null;
  for (let s = 0; s < steps; s++) {
    if (creep) {
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        lap[i] = creep[i] > 0 && h[i] >= sea ? creep[i] * (h[i - 1] + h[i + 1] + h[i - N] + h[i + N] - 4 * h[i]) : 0;
      }
      for (let i = 0; i < N * N; i++) if (lap[i]) h[i] = Math.max(h[i] + lap[i], sea);
    }
    const r = route(h, N, sea, wander);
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
