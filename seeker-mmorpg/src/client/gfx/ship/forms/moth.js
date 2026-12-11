// The shroud's form (its id is still 'moth'): see index.js. The Seeker's own shape, as a
// ship: a tall cut hull with a ridge, a cowl over the nose standing off it on nothing, dark
// inside, the visor's pale slit under it; and a cloak, long dark panels hung from its
// shoulders, streaming out behind past the tail and torn into tatters at the
// hem, each lifting and falling on its own, as cloth does in a slow wind. Only the ends of
// the tatters catch the light.

// A panel of the cloak for side s (1 left, -1 right): a ribbon from its root
// (drawn about the root, at the origin) back along -z for `len`, out by `out` and down by
// `drop`, `w0` wide at the root and `w1` at the hem, the hem torn. `tilt` leans its width
// from upright (0) toward flat (1).
function panel(kit, s, len, out, drop, w0, w1, tilt, look, seed) {
  const { Builder, THREE, mixHex } = kit;
  const b = new Builder();
  const NU = 14, NV = 6;
  const r = (k) => { const x = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  // the centerline: back, out and down, sagging, with a slow fold along it
  const C = (u) => new THREE.Vector3(
    s * out * Math.pow(u, 1.2) + Math.sin(u * 5 + seed) * 0.25 * u,
    -drop * Math.pow(u, 0.85) + Math.sin(u * 4.2 + seed * 2) * 0.35 * u,
    -len * u,
  );
  // across it: upright at the root, leaning out as it goes
  const W = (u) => new THREE.Vector3(s * (tilt + 0.25 * u), 1 - tilt * 0.6, 0.15).normalize();
  const dark = mixHex(look.fin, look.belly, 0.45), mid = look.fin, glint = mixHex(look.core, look.fin, 0.3);
  // the cloth splits into tatters toward the hem: NV strips, each its own length, the gaps
  // between them opening as they go
  const ends = Array.from({ length: NV }, (_, k) => 0.82 + r(k) * 0.3);
  const SPLIT = 0.6;
  const P = (u, v, k) => {
    const w = w0 + (w1 - w0) * u;
    // pull each strip toward its own middle past the split, so gaps open between them
    const vm = (k + 0.5) / NV, g = Math.max(0, (u - SPLIT) / (1 - SPLIT)) * 0.32;
    const vv = v + (vm - v) * g;
    const c = C(u), d = W(u);
    return c.addScaledVector(d, (vv - 0.5) * w);
  };
  for (let k = 0; k < NV; k++) {
    const v0 = k / NV, v1 = (k + 1) / NV, end = ends[k];
    for (let i = 0; i < NU; i++) {
      const u0 = (i / NU) * end, u1 = ((i + 1) / NU) * end;
      // folds: every other strip a shade darker, so the flat light reads the cloth's pleats
      const col = k % 2 ? dark : mid;
      const A = P(u0, v0, k), B = P(u0, v1, k), Cc = P(u1, v1, k), D = P(u1, v0, k);
      b.quad([A.x, A.y, A.z], [B.x, B.y, B.z], [Cc.x, Cc.y, Cc.z], [D.x, D.y, D.z], col);
    }
    // a glint where the tatter ends, as if its edge were threaded with light
    const t = P(end, (v0 + v1) / 2, k);
    b.box(0.09, 0.09, 0.09, kit.mat(t.x, t.y, t.z), glint, 1.4);
  }
  return b.build();
}

export function build(H, look, kit) {
  const { Builder, v3, mixHex } = kit;
  const b = new Builder();
  const PI = Math.PI;

  // ---- the cowl: a shell over the nose, a hand's width off the hull, reaching past the
  // tip; its sides come down lower at the back, its peak reaches furthest at the top ----
  const zH0 = H.zOf(1.2), zKeep = H.zOf(7.0), zH1 = H.zMax + 0.6;
  const NA = 18, NZ = 20, SC = 1.13;
  const aLo = (u) => -0.05 + u * 0.35; // its lower edge, rising toward the front
  const zEnd = (a) => zH1 + 1.6 * Math.pow(Math.max(0, Math.sin(a)), 3);
  // a point on the cowl: u along it (0 at the back), t across it (0 right edge, 1 left)
  const P = (u, t, off = 0) => {
    const lo = aLo(u), a = PI - lo - t * (PI - 2 * lo);
    const z = zH0 + u * (zEnd(a) - zH0);
    // forward of zKeep it keeps that section and does not narrow with the nose
    const p = H.hullPoint(Math.min(z, zKeep), a, SC + off + 0.08 * u);
    return [p[0], p[1] + 0.25 * u, z];
  };
  const outer = look.top, inner = mixHex(look.belly, 0x050508, 0.5);
  for (let i = 0; i < NZ; i++) {
    for (let k = 0; k < NA; k++) {
      const u0 = i / NZ, u1 = (i + 1) / NZ, t0 = k / NA, t1 = (k + 1) / NA;
      b.quad(P(u0, t0), P(u0, t1), P(u1, t1), P(u1, t0), k % 3 === 1 ? look.seam : outer);
      b.quad(P(u0, t0, -0.07), P(u1, t0, -0.07), P(u1, t1, -0.07), P(u0, t1, -0.07), inner);
    }
  }
  // its rim: a pale edge round the opening, and down each lower edge
  const rim = [];
  for (let k = 0; k <= 30; k++) rim.push(v3(P(1, k / 30, -0.03)));
  b.tube(rim, 0.07, 4, mixHex(look.rim, look.top, 0.3));
  for (const t of [0, 1]) {
    const e = [];
    for (let k = 0; k <= 16; k++) e.push(v3(P(k / 16, t, -0.03)));
    b.tube(e, 0.06, 4, mixHex(look.rim, look.top, 0.55));
  }

  // ---- the cloak: from the shoulders, streaming out behind and down (none off the back:
  // the chase camera looks along it) ----
  const floats = [];
  const tailLen = (z) => z - H.zMin; // how far from here to the tail
  const SH = [
    // [side, z on the Seed, angle up the side, length past the tail, out, drop, w0, w1, tilt]
    [1, 1.0, 0.5, 8.0, 3.2, 4.6, 1.9, 2.8, 0.2],
    [1, -2.6, 0.72, 10.0, 2.4, 3.6, 1.8, 2.6, 0.25],
    [1, -6.4, 0.95, 12.0, 1.4, 2.6, 1.6, 2.4, 0.3],
  ];
  let seed = 1;
  for (const [, zb, a, past, out, drop, w0, w1, tilt] of SH) {
    for (const s of [1, -1]) {
      const z = H.zOf(zb), root = H.hullPoint(z, s > 0 ? a : PI - a, 1.04);
      const len = tailLen(z) + past;
      const geo = panel(kit, s, len, out, drop, w0, w1, tilt, look, seed++);
      floats.push({ geo, at: root, bob: 0.14 + 0.05 * (seed % 3), rate: 0.1 + 0.025 * (seed % 4), phase: seed * 1.3 });
    }
  }
  // nav lights at the cowl's peak and either side of the opening
  const nav = [P(1, 0.5, 0.06), P(1, 0.02, 0.06), P(1, 0.98, 0.06)];
  return { still: b.build(), floats, nav };
}
