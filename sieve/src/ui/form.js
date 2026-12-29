// A thing one can make, drawn in light on the workshop's table: its model taken apart into triangles that know their place, and those drawn small.
//   formOf(model, plan, picks, stats) -> triangles      new Table(n).cast(form, yaw, lean).draw(P, x, y, { R, lit, solid, whole, .. })
//   inkOf(item) -> its colours, dark to light      plate(P, ..) the ring of light under it      LEAN, yawOf: how each thing lies
import { bayer, ramp } from './pix.js';
import { PLANS } from '../craft/plans.js';
import { propsOf } from '../craft/matter.js';
import { upOf } from '../craft/refine.js';
import { shift, toLab } from '../core/color.js';
import { hash2, hashStr } from '../core/hash.js';
import { clamp } from '../core/math.js';

const TAU = Math.PI * 2, PALE = [240, 242, 232], VOID = [7, 8, 12], COLD = [104, 118, 138], MINT = [171, 227, 217], RED = [224, 112, 92], BEAM = [0.32, 0.55, 0.66];
export const LEAN = { rod: 0.62, cutter: 0.32, scanner: 0.2, bike: 0.08, scooter: 0.12, drive: 0.1 };          // long things lie across the picture
const FLAT = { cutter: 0.75, scanner: 0.8, rod: 0.9, wing: 0.7 };
export const yawOf = (plan, a) => (FLAT[plan] ? Math.sin(a) * FLAT[plan] : a);          // flat ones swing to and fro, so that they are never a mere edge
const px = [0, 0, 0], mixed = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const lift = (c) => { const l = toLab(c)[0]; return shift(c, { l: l < 0.58 ? 0.58 - l : 0, c: 1.45 }); }, inks = new Map();
export const inkOf = (it) => { const c = it?.tint || [0.4, 0.42, 0.45], k = c.join(); if (!inks.has(k)) inks.set(k, ramp(lift(c), { hi: 0.7 })); return inks.get(k); };

// ---- a model taken apart into triangles that know which place they belong to: it is built once more for every
// place with another colour there, and whatever changed colour is that place's
const forms = new Map();
export function formOf(model, plan, picks, stats) {
  const S = PLANS[plan].slots, parts = S.map((s) => { const x = picks[s.id]; return x ? { slot: s.id, kind: x.kind, species: x.species ?? x.seed, tint: x.tint || [0.4, 0.42, 0.45], props: propsOf(x), up: upOf(x) } : { slot: s.id, kind: 'none', species: 0, tint: [0.2, 0.22, 0.25], props: {} }; });
  const id = `${plan}|${parts.map((p) => `${p.kind}${p.species}`).join('|')}|${stats?.band || 0}`; if (forms.has(id)) return forms.get(id);
  const seed = parts.reduce((h, p) => hash2(h, p.species), hashStr(plan)), make = (n) => model({ id: plan, seed, stats: stats || {}, parts: parts.map((p, i) => (i === n ? { ...p, tint: p.tint[0] > p.tint[2] ? [0.05, 0.08, 0.7] : [0.7, 0.08, 0.05] } : p)) }).geometry, f = take(make(-1));
  S.forEach((_, i) => { const g = make(i), q = g.index.array, c = g.attributes.color.array; for (let k = 0; k < q.length && k < f.n * 3; k++) { const a = q[k] * 3; if (Math.abs(c[a] - f.col[k * 3]) + Math.abs(c[a + 1] - f.col[k * 3 + 1]) + Math.abs(c[a + 2] - f.col[k * 3 + 2]) > 0.004) f.slot[(k / 3) | 0] = i; } g.dispose?.(); }); if (forms.size > 60) forms.clear(); forms.set(id, f); return f;
}
function take(g) {
  const I = g.index.array, n = I.length / 3, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, M = g.attributes.mat.array, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], f = { n, pos: new Float32Array(n * 9), nor: new Float32Array(n * 9), col: new Float32Array(n * 9), glow: new Float32Array(n * 3), slot: new Int8Array(n).fill(-1), r: 0, h: 0 };
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], P[i + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], P[i + k]); } const c = [0, 1, 2].map((k) => (b[k * 2] + b[k * 2 + 1]) / 2); f.h = (b[3] - b[2]) / 2;
  for (let k = 0; k < I.length; k++) { const a = I[k] * 3, o = k * 3; for (let j = 0; j < 3; j++) { f.pos[o + j] = P[a + j] - c[j]; f.nor[o + j] = N[a + j] / 127; f.col[o + j] = C[a + j]; } f.glow[k] = M[I[k] * 4] / 64; f.r = Math.max(f.r, Math.hypot(f.pos[o], f.pos[o + 2])); } g.dispose?.(); return f;
}
// ---- the light table: triangles into a small picture, and that picture as light, as matter, or something between
export class Table {
  constructor(n) { this.n = n; const q = n * n; this.z = new Float32Array(q); this.s = new Int8Array(q); this.nz = new Float32Array(q); this.l = new Float32Array(q); this.c = new Float32Array(q * 3); this.g = new Float32Array(q); this.t = new Float32Array(18); this.mid = [0, 1, 2, 3].map(() => [0, 0, 0]); }
  cast(f, yaw, lean, room = 0.94, tip = 0.16) {
    const { n, z, s, nz, l, c, g, t: T } = this, cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(tip), st = Math.sin(tip), H = f.h * ct + f.r * st, k = n / 2 * room / Math.max(f.r * cl + H * Math.abs(sl), H * cl + f.r * Math.abs(sl)); z.fill(-1e9); s.fill(-2);
    for (let i = 0; i < f.n; i++) {
      for (let v = 0; v < 3; v++) { const o = i * 9 + v * 3, x = f.pos[o] * cy + f.pos[o + 2] * sy, w = -f.pos[o] * sy + f.pos[o + 2] * cy, y = f.pos[o + 1] * ct - w * st, d = f.pos[o + 1] * st + w * ct, p = f.nor[o] * cy + f.nor[o + 2] * sy, q = -f.nor[o] * sy + f.nor[o + 2] * cy, r = f.nor[o + 1] * ct - q * st; T[v * 6] = n / 2 + (x * cl + y * sl) * k; T[v * 6 + 1] = n / 2 - (y * cl - x * sl) * k; T[v * 6 + 2] = d * k; T[v * 6 + 3] = p * cl + r * sl; T[v * 6 + 4] = r * cl - p * sl; T[v * 6 + 5] = f.nor[o + 1] * st + q * ct; }
      const ax = T[0], ay = T[1], bx = T[6], by = T[7], ex = T[12], ey = T[13], area = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (area >= -1e-6) continue; const o = i * 9, x0 = Math.max(0, Math.floor(Math.min(ax, bx, ex))), x1 = Math.min(n - 1, Math.ceil(Math.max(ax, bx, ex))), y0 = Math.max(0, Math.floor(Math.min(ay, by, ey))), y1 = Math.min(n - 1, Math.ceil(Math.max(ay, by, ey)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = x + 0.5, Y = y + 0.5, a = ((bx - X) * (ey - Y) - (by - Y) * (ex - X)) / area, b = ((ex - X) * (ay - Y) - (ey - Y) * (ax - X)) / area, e = 1 - a - b; if (a < -0.001 || b < -0.001 || e < -0.001) continue; const d = a * T[2] + b * T[8] + e * T[14], q = y * n + x; if (d <= z[q]) continue; z[q] = d; s[q] = f.slot[i];
        const N0 = a * T[3] + b * T[9] + e * T[15], N1 = a * T[4] + b * T[10] + e * T[16], N2 = a * T[5] + b * T[11] + e * T[17], L = Math.hypot(N0, N1, N2) || 1; nz[q] = Math.abs(N2 / L); l[q] = Math.max(0, (-0.5 * N0 + 0.68 * N1 + 0.54 * N2) / L); g[q] = a * f.glow[i * 3] + b * f.glow[i * 3 + 1] + e * f.glow[i * 3 + 2]; for (let m = 0; m < 3; m++) c[q * 3 + m] = a * f.col[o + m] + b * f.col[o + 3 + m] + e * f.col[o + 6 + m];
      }
    }
    const M = this.mid; for (const m of M) m.fill(0); for (let i = 0; i < n * n; i++) if (s[i] >= 0) { const m = M[s[i]]; m[0] += i % n; m[1] += (i / n) | 0; m[2]++; } for (let j = 0; j < 4; j++) { const m = M[j]; if (!m[2]) continue; const Y = Math.round(m[1] / m[2]); m[1] = Y; let a = n, b = -1; for (let y = Math.max(0, Y - 4); y <= Math.min(n - 1, Y + 4); y++) for (let x = 0; x < n; x++) if (s[y * n + x] === j) { a = Math.min(a, x); b = Math.max(b, x); } m[0] = b < 0 ? m[0] / m[2] : j % 2 ? b - 3 : a + 3; }          // where the thread from its place takes hold: on the near side of it
  }
  // R: for every place its colours, or null while it is empty; lit: which places are called for; solid: 0 light .. 1 matter; whole: all of it is there
  draw(P, ox, oy, { R, lit = [], solid = 0, whole = false, t = 0, a = 1, calm = false, plain = false }) {
    const { n, z, s, nz, l, c, g } = this, own = whole ? inkOf({ tint: BEAM }) : null, sweep = calm ? -99 : ((t * 0.32) % 1.5) * n, half = n / 2, shut = (1 - solid) * half;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const q = s[i]; if (q < -1) continue; const X = ox + x, Y = oy + y, h = bayer(X & 63, Y & 63), far = Math.abs(y + 0.5 - half);
      if (solid > 0 && far >= shut) { const k = Math.floor((0.2 + l[i] * 0.95 + Math.pow(1 - nz[i], 3) * 0.25) * 7 + h) / 7 + g[i] * 1.1, hot = solid < 1 && far - shut < 2; for (let m = 0; m < 3; m++) px[m] = hot ? 255 : Math.min(255, 255 * Math.pow(c[i * 3 + m] * k * 1.35 + 0.004, 0.4545)); P.set(X, Y, px, a); continue; }
      const up = y ? s[i - n] : -2, dn = y < n - 1 ? s[i + n] : -2, lf = x ? s[i - 1] : -2, rt = x < n - 1 ? s[i + 1] : -2, rim = up < -1 || dn < -1 || lf < -1 || rt < -1, fold = !rim && (up !== q || lf !== q || z[i] - z[i - 1] > 3 || z[i] - z[i - n] > 3), r = q < 0 ? own : R[q], on = lit[q] ? 0.5 + 0.5 * Math.sin(t * 5) : 0, band = Math.abs(y - sweep) < 1.2;
      if (!r) { if (rim || fold) { if (on || plain || ((x + y) & 1)) P.set(X, Y, on ? mixed(COLD, PALE, on) : COLD, (rim ? 0.95 : 0.6) * a); } else P.set(X, Y, band ? COLD : VOID, 0.5 * a); continue; }
      const v = rim ? 1 : fold ? 0.85 : 0.2 + (1 - nz[i]) * 0.55 + l[i] * 0.22 + g[i] * 0.4 + (band ? 0.35 : 0) + on * 0.2 - (y & 1 ? 0.1 : 0); P.set(X, Y, r[clamp(Math.floor(v * 4.2 + h * 0.9 - 0.2), 0, 4)], (rim || fold ? 1 : 0.86) * a);
    }
  }
}
// where the shape hangs: a ring of light on the plate under it, turning
export function plate(P, cx, y, r, c, k, t) {
  for (let j = Math.floor(-r * 0.2); j <= r * 0.2; j++) for (let i = Math.floor(-r); i <= r; i++) { const d = Math.hypot(i / r, j / (r * 0.2)); if (d < 1 && (1 - d) * 0.5 * k > bayer((cx + i) & 63, (y + j) & 63)) P.set(cx + i, y + j, c, 0.5); }
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + t * 0.2; if (i % 3 === 0) P.set(cx + Math.cos(a) * r, y + Math.sin(a) * r * 0.2, c, i % 15 ? 0.45 : 1); }
}
