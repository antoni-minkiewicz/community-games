// The scarab's form: see index.js. The beetle that rolls the sun up the sky each morning:
// here it carries its dark stone over its head, held up between two curved forelegs, and
// the stone's ring of light faces the way it goes. Its back is two hard wing cases split down
// the spine and lifted a little, breathing open and shut; under them two long smoky wings
// stand out and beat, fast and shallow. Six legs are folded under its belly.

// A float's swing (ship.js): rotation about `swingAxis` of tilt + swing * sin(rate * t).

export function build(H, look, kit) {
  const { Builder, mat, mixHex, v3 } = kit;
  const PI = Math.PI, HALF = PI / 2;
  const floats = [], still = new Builder();
  const zA = H.zOf(-10.4), zB = H.zOf(4.2); // the wing cases' back and front

  // ---- the wing cases: each a shell over its half of the back, hinged at the front ----
  const shine = mixHex(look.top, 0x2f6a6a, 0.35), deep = look.top, gold = look.rim;
  for (const s of [1, -1]) {
    const hinge = H.hullPoint(zB, HALF, 1.1);
    hinge[0] = s * 0.12;
    const b = new Builder();
    const NZ = 18, NA = 8;
    // a point on the case: u from the front (0) to its rounded back (1), t from the spine (0)
    // to its outer edge (1); the outer edge comes up to the spine at the back
    const P = (u, t, off = 0) => {
      const z = zB + u * (zA - zB), lo = 0.12 + 1.05 * Math.pow(u, 3);
      const a = HALF - 0.035 - t * (HALF - 0.035 - lo);
      const p = H.hullPoint(z, s > 0 ? a : PI - a, 1.11 + off + 0.05 * Math.sin(u * PI));
      return [p[0] - hinge[0], p[1] - hinge[1], p[2] - hinge[2]];
    };
    const Q = (A, B, C, D, col, em = 0) => (s > 0 ? b.quad(A, B, C, D, col, em) : b.quad(A, D, C, B, col, em));
    for (let i = 0; i < NZ; i++) for (let k = 0; k < NA; k++) {
      const u0 = i / NZ, u1 = (i + 1) / NZ, t0 = k / NA, t1 = (k + 1) / NA;
      // grooved lengthwise, the grooves catching a cold sheen
      Q(P(u0, t0), P(u1, t0), P(u1, t1), P(u0, t1), k % 2 ? shine : deep);
      Q(P(u0, t1, -0.06), P(u1, t1, -0.06), P(u1, t0, -0.06), P(u0, t0, -0.06), look.belly);
    }
    // a gold hem down the split and round the outer edge
    const edge = (t) => { const pts = []; for (let i = 0; i <= NZ; i++) pts.push(v3(P(i / NZ, t, -0.02))); return pts; };
    b.tube(edge(0), 0.08, 3, gold, 0.6);
    b.tube(edge(1), 0.1, 3, mixHex(gold, deep, 0.4));
    floats.push({ geo: b.build(), at: hinge, bob: 0, swing: s * 0.035, tilt: s * 0.07, swingAxis: 'z', swingRate: 0.18, phase: s > 0 ? 0 : 0.6 });

    // ---- a wing: long and smoky under the case, out and back, beating ----
    const root = H.hullPoint(H.zOf(0.5), s > 0 ? 0.55 : PI - 0.55, 1.02);
    const w = new Builder();
    const L = 15, C0 = 3.6;
    // along it (u) out and back, across it (v) from its leading edge; rounded at the tip
    const W = (u, v) => {
      const c = C0 * (1 - 0.35 * u) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, u - 0.8) / 0.2, 2)));
      return [s * (u * L), 0.6 * u - 0.15 * v, -u * 6.5 - v * c - 0.3];
    };
    const smoke = mixHex(look.fin, 0x7d8a90, 0.3), smoke2 = mixHex(look.fin, 0x5d6a70, 0.3);
    for (let i = 0; i < 14; i++) for (let k = 0; k < 3; k++) {
      const u0 = i / 14, u1 = (i + 1) / 14, v0 = k / 3, v1 = (k + 1) / 3;
      w.quad(W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1), (i + k) % 2 ? smoke : smoke2);
    }
    // its veins: a stiff dark one at the front, and fine ones out to the hem, faintly lit
    const vein = (v) => { const pts = []; for (let i = 0; i <= 14; i++) pts.push(v3(W(i / 14, v))); return pts; };
    w.tube(vein(0), (t) => 0.14 * (1 - 0.7 * t), 3, look.rib);
    for (const v of [0.4, 0.75]) w.tube(vein(v), 0.035, 3, mixHex(gold, smoke, 0.4), 0.7);
    floats.push({ geo: w.build(), at: root, bob: 0, swing: s * 0.2, tilt: s * 0.05, swingAxis: 'z', swingRate: 1.4, phase: 0 });
  }

  // ---- the sun: the dark stone held up ahead of the head, between two forelegs ----
  const head = H.hullPoint(H.zOf(9.0), HALF, 1);
  const sun = [0, head[1] + 2.6, H.zOf(10.6)], R = 1.75;
  const orb = new Builder();
  kit.eclipse(orb, R, [0, 0, 0], look.core, { face: [0, 0.3, 1], bright: 2.8 });
  floats.push({ geo: orb.build(), at: sun, bob: 0.07, rate: 0.17, phase: 0 });
  for (const s of [1, -1]) {
    // from the shoulder, up and forward, curling in under and round the stone's side
    const sh = H.hullPoint(H.zOf(6.8), s > 0 ? 0.9 : PI - 0.9, 1.0);
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, a = -0.9 + t * 2.4;
      const cup = [s * (R + 0.45) * Math.cos(a) * 0.95, sun[1] + (R + 0.45) * Math.sin(a) * 0.8, sun[2] - 0.3 + t * 0.6];
      const lerp = Math.min(1, t * 2.2);
      pts.push(v3([sh[0] + (cup[0] - sh[0]) * lerp, sh[1] + (cup[1] - sh[1]) * lerp, sh[2] + (cup[2] - sh[2]) * lerp]));
    }
    still.tube(pts, (t) => 0.3 * (1 - 0.6 * t) + 0.05, 4, mixHex(look.rib, deep, 0.4));
    // and its tines, gold, where it holds the stone
    still.tube(pts.slice(8), 0.06, 3, gold, 1.0);
  }

  // ---- six legs folded under the belly ----
  for (const s of [1, -1]) for (const [zb, reach] of [[5.0, 1.2], [-0.8, 1.5], [-6.2, 1.3]]) {
    const z = H.zOf(zb), hip = H.hullPoint(z, s > 0 ? -0.55 : PI + 0.55, 0.98);
    const knee = [hip[0] + s * 1.6 * reach, hip[1] - 0.5, z + 0.6];
    const foot = [hip[0] + s * 0.9 * reach, hip[1] - 1.3, z - 1.6 * reach];
    still.tube([v3(hip), v3(knee), v3(foot)], (t) => 0.2 * (1 - 0.6 * t), 3, look.rib);
  }

  // ---- the eyes: two dark lenses either side of the head, a thread of gold round each ----
  for (const s of [1, -1]) {
    const e = H.hullPoint(H.zOf(9.6), s > 0 ? 0.35 : PI - 0.35, 1.0);
    still.sphere(0.55, 8, 6, mat(e[0], e[1], e[2]), 0x07070b);
    still.torus(0.56, 0.05, 3, 12, mat(e[0], e[1], e[2], 0, s * 1.2, 0), gold, 1.2);
  }

  return { still: still.build(), floats, nav: [[0, sun[1] + R + 0.4, sun[2]]], core: false };
}
