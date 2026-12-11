// The skate's form: see index.js. A ray, as glides over a sea floor. Its body is flat, and
// its wing is not one sheet but a row of long blades either side, root to rim, each rising
// and falling a little after the one ahead of it, so a slow wave runs back along the wing
// as it does along a ray's; the gaps between the blades open and close with it. Its belly
// is pale, with five slits of cold light each side, where a ray's gills are. A whip of a
// tail trails behind, its dark stone at the end of it.

export function build(H, look, kit) {
  const { Builder, mat, mixHex, v3 } = kit;
  const PI = Math.PI;
  const floats = [], still = new Builder();
  const zF = H.zOf(10.2), zR = H.zOf(-9.6), N = 11;
  // how far out the rim is at z: a ray's disc, broad behind the head, coming to a point
  // forward and closing in behind
  const zc = H.zOf(-0.5);
  const span = (z) => {
    const t = z > zc ? (z - zc) / (zF - zc) : (zc - z) / (zc - zR);
    return 5 + 11 * Math.pow(Math.max(0, 1 - t), z > zc ? 0.75 : 1.1);
  };
  const back = mixHex(look.top, look.fin, 0.4), back2 = mixHex(look.top, 0xa8aca4, 0.12);
  for (const s of [1, -1]) {
    for (let k = 0; k < N; k++) {
      const z0 = zF + (k / N) * (zR - zF), z1 = zF + ((k + 0.92) / N) * (zR - zF), zmid = (z0 + z1) / 2;
      const [w, , yc] = H.section(zmid);
      const root = [s * w * 0.92, yc - 0.25, zmid];
      const b = new Builder();
      // the blade, drawn about its root: out to the rim, drooping a little at it
      const NS = 6;
      const P = (f, z) => {
        const r = w * 0.92 + f * (span(z) - w * 0.92);
        return [s * r - root[0], -0.6 * f * f + 0.15 * Math.sin(f * PI), z - zmid - f * 0.8];
      };
      const Q = (A, B, C, D, col, em = 0) => (s > 0 ? b.quad(A, B, C, D, col, em) : b.quad(A, D, C, B, col, em));
      for (let i = 0; i < NS; i++) {
        const f0 = i / NS, f1 = (i + 1) / NS;
        Q(P(f0, z1), P(f1, z1), P(f1, z0), P(f0, z0), i % 2 ? back : back2);
        Q(P(f0, z0), P(f1, z0), P(f1, z1), P(f0, z1), mixHex(look.belly, look.side, 0.2));
      }
      // a few pale speckles on top, as on a skate's back
      for (let d = 0; d < 3; d++) {
        const f = 0.2 + ((k * 7 + d * 13) % 10) / 14, z = z0 + (z1 - z0) * (((k + d * 3) % 5) / 5 + 0.1), p = P(f, z);
        b.box(0.32, 0.05, 0.32, mat(p[0], p[1] + 0.06, p[2]), mixHex(back2, 0xd8dcd0, 0.4));
      }
      // its rim lit, cold
      b.tube([v3(P(1, z0)), v3(P(1, z1))], 0.07, 3, look.rim, 0.75);
      // the wave runs back along the wing: each blade a little after the one ahead
      floats.push({ geo: b.build(), at: root, bob: 0, swing: s * 0.2, tilt: s * 0.03, swingAxis: 'z', swingRate: 0.42, phase: -k * 0.62 });
    }
  }

  // ---- the gills: five slits of cold light either side of the pale belly ----
  for (const s of [1, -1]) for (let g = 0; g < 5; g++) {
    const z = H.zOf(5.6 - g * 1.1), a = -PI / 2 + s * 0.42;
    const p0 = H.hullPoint(z, a, 1.01), p1 = H.hullPoint(z - 0.2, a + s * 0.38, 1.01);
    still.tube([v3(p0), v3(p1)], 0.07, 3, look.core, 1.8);
  }
  // ---- the spiracles: two lit hollows behind the eyes, on top ----
  for (const s of [1, -1]) {
    const p = H.hullPoint(H.zOf(6.4), PI / 2 - s * 0.45, 1.0);
    still.torus(0.36, 0.1, 3, 10, mat(p[0], p[1] + 0.02, p[2], PI / 2, 0, 0), look.core, 1.2);
  }

  // ---- the tail: a whip of short blades, each swaying after the one before, the stone at
  // its end ----
  const ty = H.section(H.zMin)[2];
  let z = H.zMin + 0.4;
  for (let k = 0; k < 9; k++) {
    const len = 2.1 - k * 0.1, w = 0.42 - k * 0.035, b = new Builder();
    b.box(w, w * 0.7, len, mat(0, 0, -len / 2), k % 2 ? look.rib : mixHex(look.rib, look.top, 0.5));
    b.box(w * 0.4, w * 0.3, len * 0.9, mat(0, w * 0.45, -len / 2), look.rim, 0.5);
    floats.push({ geo: b.build(), at: [0, ty - 0.1, z], bob: 0.05 + k * 0.03, rate: 0.42, phase: -k * 0.5, swing: 0.1 + k * 0.025, swingAxis: 'y', swingRate: 0.42 });
    z -= len * 0.98;
  }
  const stone = new Builder();
  kit.eclipse(stone, 1.0, [0, 0, 0], look.core, { face: [0, 0.2, -1] });
  floats.push({ geo: stone.build(), at: [0, ty - 0.1, z - 1.0], bob: 0.35, rate: 0.42, phase: -9 * 0.5 });
  // two small fins where the tail leaves the body
  for (const s of [1, -1]) {
    const p = H.hullPoint(H.zOf(-9.0), PI / 2 - s * 0.3, 1);
    still.tri([p[0], p[1], p[2] + 1.0], [p[0] + s * 0.2, p[1] + 1.4, p[2] - 1.4], [p[0], p[1], p[2] - 1.8], look.fin);
    still.tri([p[0], p[1], p[2] + 1.0], [p[0], p[1], p[2] - 1.8], [p[0] + s * 0.2, p[1] + 1.4, p[2] - 1.4], look.fin);
  }

  // (the wing tips rise and fall, so the lights are on the tail fins, which do not)
  const fin = (s) => { const p = H.hullPoint(H.zOf(-9.0), Math.PI / 2 - s * 0.3, 1); return [p[0] + s * 0.2, p[1] + 1.45, p[2] - 1.4]; };
  return { still: still.build(), floats, nav: [fin(1), fin(-1)], core: false };
}
