// The seed's form: see index.js. The hull is a husk split along its back: two dark shell
// halves grown round the cabin a hand's width off it, parted a little down the spine with
// cold light in the split, and vines across the split holding them closed. Its dark stone
// sits half sunk in the tail, like the germ of a seed, and black roots grow out of it
// forward over the husk, gripping it.

export function build(H, look, kit) {
  const { Builder, mat, v3, mixHex } = kit;
  const PI = Math.PI, HALF = PI / 2;
  // the cold light: deep enough that it stays blue when it glows
  const cold = mixHex(look.core, 0x3a6a9a, 0.35);
  const zA = H.zOf(-10.3), zB = H.zOf(10.0); // where the husk ends, at the tail and the nose
  const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  // along the husk: how far it stands off the hull, how wide the split, where its lower lip
  // is (angles on the left half, x > 0; the right half is mirrored)
  const tOf = (z) => (z - zA) / (zB - zA);
  const scaleAt = (z) => { const t = tOf(z); return 1.11 + 0.05 * Math.sin(PI * t) + 0.04 * sm(0.25, 0, t); };
  const gapAt = (z) => { const t = tOf(z); return 0.02 + 0.085 * Math.pow(Math.sin(PI * Math.min(1, t * 1.15)), 2); };
  const lipAt = (z, sd) => {
    const t = tOf(z), w = Math.pow(Math.sin(PI * t), 0.55);
    // a leaf: the lower lip rises to meet the split at both ends, scalloped between
    let lo = HALF - gapAt(z) - 0.04 - w * (HALF + 0.2 - 0.04) + 0.05 * Math.sin(z * 1.1 + sd);
    // over the door (right side) the lip lifts clear of it
    if (sd < 0) lo = Math.max(lo, 0.42 * sm(1.4, 2.2, z) * sm(4.5, 3.7, z));
    return lo;
  };
  // a point on the husk, side sd (+1 left, -1 right), u from the lower lip (0) to the split (1)
  const P = (z, u, sd, off = 0) => {
    const lo = lipAt(z, sd), hi = HALF - gapAt(z), a = lo + u * (hi - lo);
    return H.hullPoint(z, sd > 0 ? a : PI - a, scaleAt(z) + off);
  };

  const shell = new Builder();
  const NZ = 40, NU = 9, TH = -0.07;
  const zs = [];
  for (let i = 0; i <= NZ; i++) zs.push(zA + (i / NZ) * (zB - zA));
  const dark = mixHex(look.top, look.rim, 0.12), groove = mixHex(look.top, look.rib, 0.7), inner = look.belly, lip = mixHex(look.rim, look.top, 0.35);
  for (const sd of [1, -1]) {
    // quads facing out on the left read inside-out on the right: wind them by side
    const Q = (A, B, C, D, col, em = 0) => (sd > 0 ? shell.quad(A, B, C, D, col, em) : shell.quad(A, D, C, B, col, em));
    for (let i = 0; i < NZ; i++) {
      const z0 = zs[i], z1 = zs[i + 1];
      for (let k = 0; k < NU; k++) {
        const u0 = k / NU, u1 = (k + 1) / NU;
        // the outside: dark, grooved lengthwise like a husk
        Q(P(z0, u0, sd), P(z1, u0, sd), P(z1, u1, sd), P(z0, u1, sd), k % 3 === 1 ? groove : dark);
        // the inside: the cold light shows on it near the split, fading down
        const glow = Math.max(0, (u0 - 0.45) / 0.55);
        Q(P(z0, u1, sd, TH), P(z1, u1, sd, TH), P(z1, u0, sd, TH), P(z0, u0, sd, TH), mixHex(inner, cold, glow * 0.6), glow * glow * 0.8);
      }
      // the lip along the split, lit, and the lower lip, dark
      Q(P(z0, 1, sd), P(z1, 1, sd), P(z1, 1, sd, TH), P(z0, 1, sd, TH), cold, 1.1);
      Q(P(z0, 0, sd, TH), P(z1, 0, sd, TH), P(z1, 0, sd), P(z0, 0, sd), lip);
    }
  }

  // the light in the split: a seam of it down the spine, under the husk
  const still = new Builder();
  for (let i = 0; i < NZ; i++) {
    const z0 = zs[i], z1 = zs[i + 1], g0 = gapAt(z0) * 1.1, g1 = gapAt(z1) * 1.1;
    still.quad(H.hullPoint(z0, HALF - g0, 1.012), H.hullPoint(z1, HALF - g1, 1.012), H.hullPoint(z1, HALF + g1, 1.012), H.hullPoint(z0, HALF + g0, 1.012), cold, 1.4);
  }

  // the vines that hold the halves closed: over the split from one half to the other,
  // each crossing a little aslant, curling down onto the husk at its ends
  const vines = [[-7.6, 0.7], [-4.4, -0.5], [-1.2, 0.9], [1.9, -0.6], [5.0, 0.6], [7.6, -0.3]];
  vines.forEach(([zb, lean], j) => {
    const z = H.zOf(zb), pts = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14, sd = t < 0.5 ? 1 : -1, u = 1 - Math.abs(t - 0.5) * 2 * (0.55 + (j % 2) * 0.2);
      const zt = z + (t - 0.5) * lean * 2;
      const p = t === 0.5 ? H.hullPoint(zt, HALF, scaleAt(zt) + 0.05) : P(zt, u, sd, 0.03 + 0.04 * Math.sin(t * PI));
      pts.push(v3(p));
    }
    shell.tube(pts, (t) => 0.13 * (1 - Math.abs(t - 0.5) * 1.1), 5, look.rib);
  });

  // the roots: black, out of the stone and forward over the husk, gripping it, as the vine
  // on a tether node roots into rock; each wanders, thins and forks once
  const rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const root = (z0, a0, len, r0, seed) => {
    const pts = [];
    let a = a0, z = z0;
    for (let k = 0; k <= 22; k++) {
      pts.push(v3(H.hullPoint(z, a, scaleAt(Math.max(zA, Math.min(zB, z))) + 0.05)));
      z += len / 22;
      a += (rnd(seed * 31 + k) - 0.5) * 0.22;
    }
    shell.tube(pts, (t) => r0 * (1 - t * 0.85), 5, look.rib);
    return pts;
  };
  [[0.35, 9, 0.2], [1.2, 12, 0.24], [2.0, 7.5, 0.18], [2.7, 11, 0.22], [-0.45, 6.5, 0.16], [3.5, 8, 0.17]].forEach(([a, len, r0], j) => {
    const pts = root(zA + 0.2, a, len, r0, j + 1);
    // a fork from a third of the way along, off to one side
    const p = pts[7], back = Math.atan2(p.y - 1.45, p.x);
    root(p.z, back + (j % 2 ? 0.3 : -0.3), len * 0.45, r0 * 0.55, j + 11);
  });

  // the stone, half sunk in the tail: the germ of the seed
  const R = 1.6;
  kit.eclipse(still, R, [0, 1.45, H.zMin - 0.1], look.core, { detail: 2, bright: 1.5 });
  // a lit ring where the hull meets it
  still.torus(R * 0.93, 0.05, 3, 32, mat(0, 1.45, H.zMin + 0.55), mixHex(cold, look.belly, 0.3), 1.2);

  return {
    still: still.build(),
    // the husk drifts very slightly on the hull, as if it breathed
    floats: [{ geo: shell.build(), at: [0, 0, 0], bob: 0.05, rate: 0.09, phase: 0 }],
    core: false,
  };
}
