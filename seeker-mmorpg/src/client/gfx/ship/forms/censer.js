// The censer's form: see index.js. A thurible, as is swung in a nave: the pod hangs on three
// chains from its dark stone, which floats over it on nothing and carries it. The pod is
// bound in pierced bands, a lattice a hand's width off the hull, and between the bands the
// hull is studded with embers; behind it goes a slow curl of smoke, puffs lifting and
// falling out of step. It is the slowest thing that flies, and the quietest.

export function build(H, look, kit) {
  const { Builder, THREE, mat, mixHex, v3 } = kit;
  const PI = Math.PI, TAU = PI * 2;
  const still = new Builder();
  const floats = [];
  const zm = H.zOf(0);
  const back = H.hullPoint(zm, PI / 2, 1)[1];
  const band = mixHex(look.rim, look.top, 0.45), dark = look.rib;

  // ---- the lattice: rings round the hull, and straps winding both ways between them ----
  const z0 = H.zOf(-8.4), z1 = H.zOf(8.6), OFF = 1.07;
  const ringAt = (z, w = 0.13, col = band) => {
    const pts = [];
    for (let k = 0; k <= 40; k++) pts.push(v3(H.hullPoint(z, (k / 40) * TAU, OFF)));
    still.tube(pts, w, 4, col);
  };
  for (let i = 0; i <= 4; i++) ringAt(z0 + (i / 4) * (z1 - z0), i === 0 || i === 4 ? 0.2 : 0.12);
  for (const dir of [1, -1]) for (let s = 0; s < 8; s++) {
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24, z = z0 + t * (z1 - z0), a = (s / 8) * TAU + dir * t * PI * 0.75;
      pts.push(v3(H.hullPoint(z, a, OFF)));
    }
    still.tube(pts, 0.07, 3, mixHex(band, dark, 0.35));
  }
  // the embers: in the hull between the bands, each its own heat
  let n = 0;
  for (let i = 0; i < 4; i++) for (let s = 0; s < 16; s++) {
    const z = z0 + ((i + 0.5) / 4) * (z1 - z0) + (s % 2 ? 0.8 : -0.8), a = (s / 16) * TAU + (i % 2) * 0.2;
    const p = H.hullPoint(z, a, 1.005);
    if (Math.sin(a) < -0.5) continue; // the belly is closed
    // some smouldering deep red, some near catching
    const h = (Math.sin(n++ * 7.31) + 1) / 2;
    still.box(0.36, 0.36, 0.36, mat(p[0], p[1], p[2], a, 0.6, 0), mixHex(0x8a2a10, look.core, 0.35 + 0.65 * h), 0.5 + 0.7 * h);
  }

  // ---- the lid's finial: a short stem on the crown, a ring for the chains ----
  const crown = H.hullPoint(zm, PI / 2, OFF);
  still.cyl(0.22, 0.45, 1.0, 6, mat(0, crown[1] + 0.4, zm), dark);
  still.torus(0.4, 0.09, 4, 10, mat(0, crown[1] + 1.05, zm), band);

  // ---- the stone and its chains: one float, so the chains go where the stone goes ----
  const top = [0, back + 6.8, zm];
  const hang = new Builder();
  kit.eclipse(hang, 1.6, [0, 0, 0], look.core, { face: [0, -0.35, -1] });
  // a cap under the stone, where the chains meet
  hang.cyl(0.5, 0.25, 0.5, 6, mat(0, -1.75, 0), dark);
  const meet = new THREE.Vector3(0, -1.95, 0);
  // the chains run to three eyes on the hull: over the nose, and either side behind
  const eyes = [H.hullPoint(H.zOf(6.6), PI / 2, OFF), H.hullPoint(H.zOf(-5.8), 0.95, OFF), H.hullPoint(H.zOf(-5.8), PI - 0.95, OFF)];
  const Y = new THREE.Vector3(0, 1, 0);
  for (const e of eyes) {
    still.torus(0.32, 0.08, 4, 10, mat(e[0], e[1] + 0.25, e[2], 0, 0, 0), band);
    const end = new THREE.Vector3(e[0] - top[0], e[1] + 0.4 - top[1], e[2] - top[2]);
    const dir = end.clone().sub(meet), len = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, dir);
    const turn = new THREE.Quaternion().setFromAxisAngle(Y, PI / 2);
    const LINK = 0.5, N = Math.floor(len / LINK);
    for (let k = 0; k < N; k++) {
      const p = meet.clone().addScaledVector(dir, (k + 0.5) * (len / N));
      const qk = k % 2 ? q.clone().multiply(turn) : q;
      const eu = new THREE.Euler().setFromQuaternion(qk, 'YXZ');
      // a link: a ring stood along the chain, every other one turned a quarter
      hang.torus(0.15, 0.045, 3, 8, mat(p.x, p.y, p.z, eu.x, eu.y, eu.z, 1, 1.7, 1), k % 2 ? band : mixHex(band, dark, 0.4));
    }
  }
  floats.push({ geo: hang.build(), at: top, bob: 0.06, rate: 0.12, phase: 0 });

  // ---- the smoke: puffs behind, rising, each drifting on its own ----
  const tail = H.hullPoint(H.zMin + 1.5, PI / 2, 1);
  for (let k = 0; k < 10; k++) {
    const puff = new Builder(), r = 0.55 + k * 0.13;
    puff.ico(r, 0, mat(0, 0, 0, k, k * 2, 0), mixHex(0x8a8a86, look.core, 0.12 - k * 0.01), 0.35 - k * 0.025);
    floats.push({
      geo: puff.build(),
      at: [Math.sin(k * 0.9) * (0.5 + k * 0.25), tail[1] + 0.6 + k * 0.45, H.zMin - 0.8 - k * 1.7],
      bob: 0.18 + k * 0.05, rate: 0.16, phase: k * 0.75, spin: 0.15 + (k % 3) * 0.05, axis: 'y',
    });
  }

  return { still: still.build(), floats, nav: [[0, top[1] + 1.9, zm]], core: false };
}
