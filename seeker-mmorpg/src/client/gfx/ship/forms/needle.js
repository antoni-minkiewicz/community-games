// The needle's form: see index.js. A dart of dark steel, long and thin, and its stone is
// threaded through it: at the tail the needle opens into an eye, the stone sits in the eye,
// and out of the stone runs the thread, a long filament of pale light trailing behind,
// rippling as it goes. Round its waist two thin rings turn, canted, one each way, as a
// gyroscope's do: what keeps so thin a thing steady and lets it turn so sharp.

export function build(H, look, kit) {
  const { Builder, mat, mixHex, v3, THREE } = kit;
  const PI = Math.PI;
  const floats = [], still = new Builder();
  const steel = mixHex(look.top, look.rim, 0.15);

  // ---- the eye: the hull runs back into a flat tang, and the tang opens round the stone ----
  const zt = H.zMin + 0.6, yc = H.section(zt)[2];
  const ez = zt - 2.6, R = 1.55;
  // the tang's two cheeks, either side of the eye
  for (const s of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 20; k++) {
      const a = (k / 20) * PI * 2;
      pts.push(new THREE.Vector3(s * 0.05, yc + Math.sin(a) * R * 1.35, ez + Math.cos(a) * R));
    }
    still.tube(pts, 0.32, 4, s > 0 ? steel : look.top);
  }
  // joined to the hull above and below the eye
  still.box(0.36, 0.5, 2.6, mat(0, yc + R * 1.35, zt - 0.9, -0.12, 0, 0), steel);
  still.box(0.36, 0.5, 2.6, mat(0, yc - R * 1.35, zt - 0.9, 0.12, 0, 0), steel);
  // and a point behind it
  still.tube([v3([0, yc, ez - R - 0.1]), v3([0, yc, ez - R - 2.4])], (t) => 0.34 * (1 - t) + 0.02, 4, steel);

  // ---- the stone, threaded in the eye ----
  const stone = new Builder();
  kit.eclipse(stone, 1.05, [0, 0, 0], look.core, { face: [1, 0, -0.35] });
  floats.push({ geo: stone.build(), at: [0, yc, ez], bob: 0.12, rate: 0.35, phase: 0 });

  // ---- the thread: from the point behind the eye, away behind, a ripple running down it ----
  const T = 16, SEG = 1.55;
  for (let k = 0; k < T; k++) {
    const b = new Builder(), z0 = 0, z1 = -SEG;
    const x = Math.sin(k * 0.55) * 0.25 * (k / T);
    b.tube([v3([0, 0, z0 + 0.12]), v3([x, 0, z1 - 0.12])], 0.06 - k * 0.0025, 3, look.plasma?.[0] ?? look.core, 2.0 - k * 0.07);
    floats.push({ geo: b.build(), at: [0, yc, ez - R - 2.3 - k * SEG], bob: 0.06 + k * 0.035, rate: 0.55, phase: -k * 0.42 });
  }

  // ---- the gyroscope: two thin rings round the waist, canted, turning opposite ways ----
  const zg = H.zOf(-1.2);
  const [w, hh, yg] = H.section(zg);
  for (const [r, cant, spin, col] of [[Math.max(w, hh) + 1.4, 0.42, 0.7, steel], [Math.max(w, hh) + 0.85, -0.5, -1.0, mixHex(steel, look.rim, 0.3)]]) {
    const b = new Builder();
    b.torus(r, 0.11, 4, 40, mat(0, 0, 0, cant, 0, 0), col);
    // beads of light round it, so its turning shows
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2, p = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0).applyEuler(new THREE.Euler(cant, 0, 0, 'YXZ'));
      b.box(0.28, 0.28, 0.28, mat(p.x, p.y, p.z), look.rim, 2.0);
    }
    floats.push({ geo: b.build(), at: [0, yg, zg], bob: 0.03, rate: 0.3, spin, axis: 'z', phase: 0 });
  }
  // the bearing they turn about: a collar round the hull
  const collar = [];
  for (let k = 0; k <= 30; k++) collar.push(v3(H.hullPoint(zg, (k / 30) * PI * 2, 1.04)));
  still.tube(collar, 0.16, 4, look.rib);

  // ---- the point: a fine lit tip ----
  const tip = H.hullPoint(H.zMax, 0, 1);
  still.tube([v3([0, tip[1], H.zMax - 1.4]), v3([0, tip[1], H.zMax + 2.6])], (t) => 0.22 * (1 - t) + 0.015, 4, steel);
  still.box(0.1, 0.1, 0.5, mat(0, tip[1], H.zMax + 2.4), look.rim, 2.4);

  return { still: still.build(), floats, nav: [[0, tip[1], H.zMax + 2.65]], core: false };
}
