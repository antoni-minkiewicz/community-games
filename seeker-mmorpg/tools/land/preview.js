// Coloured pictures of the land for tools/out/, to look at while trying a plan. Not committed.

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { encodePng } from '../../src/sim/land/png.js';
import { COLOURS, HEIGHT, ramp, shade } from './colours.js';

export function writePreviews(built, root) {
  const { plan, land, sites, lines } = built, N = land.N, h = land.h, T = plan.cell;
  const dir = join(root, 'tools/out');
  mkdirSync(dir, { recursive: true });
  const img = (fn) => { const d = new Uint8Array(N * N * 3); for (let i = 0; i < N * N; i++) d.set(fn(i).map((c) => Math.max(0, Math.min(255, Math.round(c)))), i * 3); return d; };
  const save = (name, w, hh, data) => writeFileSync(join(dir, name), encodePng({ w, h: hh, depth: 8, channels: 3, data }, deflateSync));

  const ground = img((i) => COLOURS[plan.groundNames[land.ground[i]]].map((c) => c * (h[i] < 0 ? 1 : shade(h, N, i))));
  const relief = img((i) => ramp(h[i], HEIGHT).map((c) => c * (h[i] < 0 ? 1 : shade(h, N, i))));
  const grey = (f, tint) => img((i) => tint.map((c) => c * f[i]));
  for (const [name, data] of [['ground', ground], ['relief', relief]]) {
    overlay(data, N, N, 1 / T, 0, 0, plan, sites, lines);
    save(name + '.png', N, N, data);
  }
  save('fog.png', N, N, grey(land.fog, [255, 255, 255]));
  save('heat.png', N, N, grey(land.heat, [255, 140, 60]));
  save('wet.png', N, N, grey(land.wet, [120, 180, 255]));

  // the strip, close: two pixels a cell
  const s = plan.strip, Z = 2, W = (s.w / T) * Z + 40, H = (s.h / T) * Z + 40;
  const ox = s.x - 20 * T / Z, oy = s.y - 20 * T / Z;
  for (const [name, src] of [['strip-ground', ground], ['strip-relief', relief]]) {
    const d = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = Math.floor((ox + x * T / Z) / T), cy = Math.floor((oy + y * T / Z) / T);
      if (cx < 0 || cy < 0 || cx >= N || cy >= N) continue;
      d.set(src.subarray((cy * N + cx) * 3, (cy * N + cx) * 3 + 3), (y * W + x) * 3);
    }
    overlay(d, W, H, Z / T, ox, oy, plan, sites, lines);
    save(name + '.png', W, H, d);
  }
  // round the window, closer: eight pixels a cell
  const wn = plan.window, Q = 8, M = 512, WW = ((wn.w + 2 * M) / T) * Q;
  const wx = wn.x - M, wy = wn.y - M;
  for (const [name, src] of [['window-ground', ground], ['window-relief', relief]]) {
    const d = new Uint8Array(WW * WW * 3);
    for (let y = 0; y < WW; y++) for (let x = 0; x < WW; x++) {
      const cx = Math.floor((wx + x * T / Q) / T), cy = Math.floor((wy + y * T / Q) / T);
      if (cx < 0 || cy < 0 || cx >= N || cy >= N) continue;
      d.set(src.subarray((cy * N + cx) * 3, (cy * N + cx) * 3 + 3), (y * WW + x) * 3);
    }
    overlay(d, WW, WW, Q / T, wx, wy, plan, sites, lines);
    save(name + '.png', WW, WW, d);
  }
}

// Lines, places and outlines drawn over a picture; k is pixels per tile.
function overlay(d, W, H, k, ox, oy, plan, sites, lines) {
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) d.set(c, (y * W + x) * 3); };
  const seg = (a, b, c, r = 0) => {
    const ax = (a[0] - ox) * k, ay = (a[1] - oy) * k, bx = (b[0] - ox) * k, by = (b[1] - oy) * k;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let t = 0; t <= n; t++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) put(ax + (bx - ax) * t / n + dx, ay + (by - ay) * t / n + dy, c);
  };
  const poly = (pts, c, r) => { for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i], c, r); };
  const rect = (g, c) => poly([[g.x, g.y], [g.x + g.w, g.y], [g.x + g.w, g.y + g.h], [g.x, g.y + g.h], [g.x, g.y]], c, 0);
  for (const v of lines.rivers) poly(v.pts, v.name ? [120, 200, 255] : [80, 150, 200], 0);
  poly(lines.scar.pts, [20, 10, 10], k > 0.1 ? 1 : 0);
  for (const r of lines.roads) poly(r.pts, r.rank >= 5 ? [200, 160, 110] : [250, 220, 120], 0);
  for (const g of plan.regions) rect(g, [200, 200, 200]);
  rect(plan.strip, [255, 255, 255]);
  rect(plan.window, [255, 80, 200]);
  for (const u of lines.hulls) { const a = (u.dir * Math.PI) / 180, dx = Math.cos(a) * u.len / 2, dy = Math.sin(a) * u.len / 2; seg([u.x - dx, u.y - dy], [u.x + dx, u.y + dy], [230, 230, 240], 1); }
  for (const s of sites) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) put((s.x - ox) * k + dx, (s.y - oy) * k + dy, [255, 40, 40]);
}
