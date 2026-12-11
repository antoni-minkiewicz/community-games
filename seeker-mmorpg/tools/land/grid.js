// Small helpers over square fields of N x N cells: noise, blur, distances, a heap.
// Floats are fine here: the committed files are the truth, and nothing here is random.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function mix(h, v) {
  h = Math.imul(h ^ (v | 0), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca77);
  return h ^ (h >>> 13);
}
export function hash(seed, a, b, c = 0) {
  let h = mix(mix(mix(mix(0x2545f491, seed), a), b), c);
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Value noise on a lattice, smoothly joined, in -1..1.
export function noise(seed, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(seed, x0, y0), b = hash(seed, x0 + 1, y0), c = hash(seed, x0, y0 + 1), d = hash(seed, x0 + 1, y0 + 1);
  return 2 * lerp(lerp(a, b, sx), lerp(c, d, sx), sy) - 1;
}
// Layers of noise, the first with features about `scale` cells across.
export function fbm(seed, x, y, scale, octaves = 5, ridged = false) {
  let sum = 0, amp = 1, norm = 0, f = 1 / scale;
  for (let o = 0; o < octaves; o++) {
    let n = noise(seed + o * 1013, x * f + o * 17.3, y * f - o * 9.1);
    if (ridged) n = 1 - 2 * Math.abs(n);
    sum += n * amp; norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

// A box blur of radius r, three times over, which is close to a Gaussian.
export function blur(src, N, r, passes = 3) {
  let a = Float64Array.from(src), b = new Float64Array(N * N);
  const w = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[y * N + clamp(k, 0, N - 1)];
      for (let x = 0; x < N; x++) {
        b[y * N + x] = s / w;
        s += a[y * N + Math.min(x + r + 1, N - 1)] - a[y * N + Math.max(x - r, 0)];
      }
    }
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += b[clamp(k, 0, N - 1) * N + x];
      for (let y = 0; y < N; y++) {
        a[y * N + x] = s / w;
        s += b[Math.min(y + r + 1, N - 1) * N + x] - b[Math.max(y - r, 0) * N + x];
      }
    }
  }
  return a;
}

// Distance in cells to the nearest cell where `inside` is true (a two-pass chamfer).
export function distanceTo(inside, N) {
  const d = new Float64Array(N * N);
  const BIG = 1e9, D = Math.SQRT2;
  for (let i = 0; i < N * N; i++) d[i] = inside[i] ? 0 : BIG;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) {
      v = Math.min(v, d[i - N] + 1);
      if (x > 0) v = Math.min(v, d[i - N - 1] + D);
      if (x < N - 1) v = Math.min(v, d[i - N + 1] + D);
    }
    d[i] = v;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x;
    let v = d[i];
    if (x < N - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < N - 1) {
      v = Math.min(v, d[i + N] + 1);
      if (x < N - 1) v = Math.min(v, d[i + N + 1] + D);
      if (x > 0) v = Math.min(v, d[i + N - 1] + D);
    }
    d[i] = v;
  }
  return d;
}

// Distance from a point to a polyline, and how far along it the nearest point is (0..1).
export function toLine(pts, x, y) {
  let best = Infinity, at = 0, run = 0, total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
    const t = len2 ? clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1) : 0;
    const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (d < best) { best = d; at = (run + t * len) / total; }
    run += len;
  }
  return { d: best, t: at };
}

// A binary min-heap of cell numbers keyed by a float.
export class Heap {
  constructor(n) { this.k = new Float64Array(n); this.v = new Int32Array(n); this.n = 0; }
  push(key, val) {
    let i = this.n++;
    const k = this.k, v = this.v;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = v[0];
    this.topKey = k[0];
    const n = --this.n, key = k[n], val = v[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && k[c + 1] < k[c]) c++;
      if (k[c] >= key) break;
      k[i] = k[c]; v[i] = v[c]; i = c;
    }
    k[i] = key; v[i] = val;
    return top;
  }
}

// Eight neighbours: west, east, north, south, then the diagonals.
export const DX = [-1, 1, 0, 0, -1, 1, -1, 1];
export const DY = [0, 0, -1, 1, -1, -1, 1, 1];
export const DL = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
