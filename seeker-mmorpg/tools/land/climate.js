// The second age: the weather. Wet air comes off the warm sea from the south and rains
// where it has to climb, so the far side of the mountains is dry. Heat comes up along the
// faults. Fog is thick where warm water or warm ground meets cold air, and pools low.

import { blur, fbm, smooth, toLine, clamp } from './grid.js';
import { box } from './shape.js';

// Rain, 0..1, and how much wet air is left over each cell (`air`, 0..1).
export function weather(h, N, plan) {
  const c = plan.climate, sea = plan.sea;
  const hs = blur(h, N, 6);
  const rain = new Float64Array(N * N), air = new Float64Array(N * N);
  for (let x = 0; x < N; x++) {
    let m = 1;
    for (let y = N - 1; y >= 0; y--) {
      const i = y * N + x;
      if (h[i] < sea) { m = Math.min(1, m + 0.05); air[i] = m; continue; }
      const rise = y < N - 1 ? Math.max(0, hs[i] - hs[i + N]) : 0;
      const fall = Math.min(m, m * (c.rainBase + c.rainLift * rise));
      m -= fall;
      rain[i] = fall;
      air[i] = m;
    }
  }
  const r = blur(rain, N, 4), a = blur(air, N, 4);
  let top = 0;
  for (let i = 0; i < N * N; i++) top = Math.max(top, r[i]);
  for (let i = 0; i < N * N; i++) r[i] = h[i] < sea ? 1 : 0.08 + 0.92 * r[i] / top;
  return { rain: r, air: a };
}

// Ground heat, 0..1: the faults as bands broken by noise, and the hot spots as rounds.
export function heatField(h, N, plan) {
  const T = plan.cell, out = new Float64Array(N * N);
  for (const f of plan.faults) {
    const pts = f.pts.map(([x, y]) => [x / T, y / T]), w = f.w / T;
    box(pts, w * 2.5, N, (x, y) => {
      const { d } = toLine(pts, x + 0.5, y + 0.5);
      const patch = smooth(-0.1, 0.6, fbm(plan.seed + 301, x, y, 10, 3));
      const v = f.heat * Math.exp(-((d / w) ** 2)) * patch;
      const i = y * N + x;
      out[i] = Math.max(out[i], v);
    });
  }
  for (const s of plan.vents) {
    const cx = s.x / T, cy = s.y / T, r = s.r / T;
    box([[cx, cy]], r * 1.6, N, (x, y) => {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      const ragged = 1 + 0.35 * fbm(plan.seed + 302, x, y, 4, 3);
      const v = s.heat * smooth(1.25, 0.35, d * ragged);
      const i = y * N + x;
      out[i] = Math.max(out[i], v);
    });
  }
  return out;
}

// Fog, 0..1. `sea` is the distance to the sea in cells.
export function fogField(h, N, plan, { seaDist, heat, air }) {
  const T = plan.cell, c = plan.climate, top = c.fogTop;
  const wide = blur(h, N, 20), near = blur(h, N, 3);
  const out = new Float64Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (h[i] < plan.sea) { out[i] = clamp(0.92 * air[i] + 0.05 * fbm(plan.seed + 401, x, y, 30, 3), 0, 1); continue; }
    const fromSea = Math.exp(-(seaDist[i] * T) / c.fogReach);
    const valley = clamp((wide[i] - near[i]) / 250, -1, 1); // low among its neighbours
    const west = smooth(c.fogWest, 0, x * T);
    let f = 0.55 * fromSea + 0.45 * air[i] + 0.35 * heat[i] + 0.3 * valley + 0.35 * west;
    f += 0.08 * fbm(plan.seed + 402, x, y, 24, 4);
    f *= clamp((top - h[i]) / 300 + 0.5, 0, 1); // the top of the fog
    out[i] = clamp(f, 0, 1);
  }
  return out;
}
