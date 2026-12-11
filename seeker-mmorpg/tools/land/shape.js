// The first age: the ground as the sketch draws it, roughened, with the valleys and the
// level places the plan asks for pressed in before the water starts to cut.

import { blur, fbm, smooth, toLine, lerp, clamp } from './grid.js';

export function readSketch(text, levels, S) {
  const rows = text.replace(/\r/g, '').split('\n').filter((l) => l.length > 0);
  if (rows.length !== S) throw new Error(`sketch has ${rows.length} rows, not ${S}`);
  const h = new Float64Array(S * S), ice = new Uint8Array(S * S);
  rows.forEach((row, y) => {
    if (row.length !== S) throw new Error(`sketch row ${y + 1} is ${row.length} long, not ${S}`);
    for (let x = 0; x < S; x++) {
      const v = levels[row[x]];
      if (v === undefined) throw new Error(`sketch character "${row[x]}" at ${x},${y} is not in plan.json`);
      h[y * S + x] = typeof v === 'number' ? v : v.h;
      if (typeof v === 'object' && v.ice) ice[y * S + x] = 1;
    }
  });
  return { h, ice };
}

// Sketch cells to land cells: bilinear between the centres of the sketch's characters.
function upsample(src, S, N) {
  const out = new Float64Array(N * N), k = S / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = clamp((x + 0.5) * k - 0.5, 0, S - 1), fy = clamp((y + 0.5) * k - 0.5, 0, S - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, S - 1), y1 = Math.min(y0 + 1, S - 1);
    const tx = fx - x0, ty = fy - y0;
    out[y * N + x] = lerp(lerp(src[y0 * S + x0], src[y0 * S + x1], tx), lerp(src[y1 * S + x0], src[y1 * S + x1], tx), ty);
  }
  return out;
}

export function shapeGround(plan, sketchText) {
  const N = plan.size / plan.cell, S = plan.sketch.size, T = plan.cell, seed = plan.seed;
  const sk = readSketch(sketchText, plan.sketch.levels, S);
  const base = blur(upsample(sk.h, S, N), N, plan.shape.blur);
  const ice = upsample(Float64Array.from(sk.ice), S, N).map((v) => (v > 0.5 ? 1 : 0));
  const h = new Float64Array(N * N);
  const nz = plan.shape.noise;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, b = base[i];
    // rough in proportion to height: the shore is smooth, the mountains broken
    const amp = b <= 0 ? nz.sea : nz.low + nz.rise * b;
    let v = b + amp * fbm(seed, x, y, nz.scale, 6);
    // a fine roughness, so water on a long even slope wanders and joins instead of running in rows
    if (b > 0 && nz.fine) v += nz.fine * fbm(seed + 31, x, y, nz.fineScale, 3);
    // ridges grow in from the foothills, sharp-crested
    const up = clamp((b - nz.ridgeFrom) / 1000, 0, 1);
    if (up > 0) v += up * b * nz.ridge * fbm(seed + 77, x, y, nz.ridgeScale, 6, true);
    // the highest peaks are worn back, and stay inside what height.png can hold (3 583 m)
    h[i] = v > 2900 ? 2900 + (v - 2900) * 0.35 : v;
  }
  // the valleys of the plan: a groove for the water to find
  for (const v of plan.shape.valleys) {
    const pts = v.pts.map(([x, y]) => [x / T, y / T]), w = v.w / T;
    box(pts, w * 3, N, (x, y) => {
      const { d, t } = toLine(pts, x + 0.5, y + 0.5);
      const depth = lerp(v.depth[0], v.depth[1], t);
      const i = y * N + x, cut = depth * Math.exp(-((d / w) ** 2));
      // the groove never lets the sea in where there was land
      h[i] = h[i] > 2 ? Math.max(h[i] - cut, Math.min(h[i], 2)) : h[i];
    });
  }
  // level places: towns want gentle ground. The land round a place is drawn towards its
  // height `h`, most near the middle (`core`, a share of `r`), but keeps `tilt` of the lie
  // of the land round it and `rough` of its own small ups and downs, so it is a gentle
  // shelf on the hillside and not a table.
  const fl = plan.shape.flatten || {};
  for (const f of plan.shape.flats) {
    const cx = f.x / T, cy = f.y / T, r = f.r / T, sq = f.ry ? f.r / f.ry : 1; // ry: an oval
    const core = f.core ?? fl.core ?? 0.45, tilt = f.tilt ?? fl.tilt ?? 0, rough = f.rough ?? fl.rough ?? 0;
    const lie = tilt || rough ? blur(h, N, Math.max(2, Math.round(r / 2))) : h;
    const mid = lie[Math.floor(cy) * N + Math.floor(cx)];
    box([[cx, cy]], r, N, (x, y) => {
      const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * sq);
      const k = smooth(r, r * core, d);
      const i = y * N + x;
      h[i] = lerp(h[i], f.h + tilt * (lie[i] - mid) + rough * (h[i] - lie[i]), k);
    });
  }
  return { N, h, base, ice };
}

// Hard beds in the mountains. Where the ground is steeper than `bench` (metres up per metre
// across, over a few cells), part of the height in each `step` metres is gathered into one
// riser, so a long steep slope becomes benches, which can be walked, broken by bands of
// cliff along the contours. No riser is taller than `face` metres, so a band of cliff stays
// narrow, unless the ground is so steep that it must be. The beds dip and wander (`wander`
// steps, by noise `scale` cells across), and where `fade` noise is low a band thins to a
// ramp, so there are ways up; but on ground too steep to walk a riser keeps at least enough
// of each step that the ground between the faces is no steeper than `walk`, so a
// mountainside is faces and ledges, not one cliff. Only on ground the sketch puts over
// `from` metres, fully from `full`. At any one cell the new height rises with the old, so
// hardly a hollow is made, and the water's routing fills what is.
export function terrace(h, base, N, seed, o, cellMetres) {
  const sm = blur(h, N, o.reach || 3);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x, a = smooth(o.from, o.full, base[i]);
    if (a <= 0) continue;
    const grade = Math.hypot(sm[i + 1] - sm[i - 1], sm[i + N] - sm[i - N]) / (2 * cellMetres);
    if (grade <= o.bench) continue;
    const fade = clamp(0.5 + o.fade * fbm(seed + 702, x, y, o.scale * 0.6, 3), 0, 1);
    const want = Math.min(o.most, 1 - o.bench / grade, (o.face || Infinity) / o.step);
    const least = o.walk ? clamp(1 - o.walk / grade, 0, o.most) : 0;
    const c = Math.max(least, want * fade) * a; // the share of each step in its riser
    if (c <= 0) continue;
    const w = clamp((o.riser * cellMetres * grade) / o.step, 0.04, 0.5); // the riser, as a share of the step
    const phase = o.wander * fbm(seed + 701, x, y, o.scale, 3);
    const u = h[i] / o.step + phase, n = Math.floor(u), t = u - n;
    const g = (1 - c) * t + c * smooth(0.5 - w / 2, 0.5 + w / 2, t);
    h[i] = (n + g - phase) * o.step;
  }
}

// Calls fn(x, y) for every cell within `m` cells of a set of points' bounding box.
export function box(pts, m, N, fn) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const ax = Math.max(0, Math.floor(x0 - m)), bx = Math.min(N - 1, Math.ceil(x1 + m));
  const ay = Math.max(0, Math.floor(y0 - m)), by = Math.min(N - 1, Math.ceil(y1 + m));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) fn(x, y);
}
