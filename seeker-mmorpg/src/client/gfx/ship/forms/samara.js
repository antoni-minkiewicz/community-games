// The samara's form: see index.js. A maple key. The pod is the seed's nut, small, round and
// cut, a calyx of dark husk curled back round its tail; and its one wing grows out of the
// dark stone on its back: a long veined blade, broad at the tip and narrow at the root, that
// turns slowly round over the pod as a key turns coming down from the tree. It does not
// fly so much as fall, slowly, and never land.
//
// One wing, never two: a samara is lopsided, and turns because it is.

export function build(H, look, kit) {
  const { Builder, mat, mixHex } = kit;
  const PI = Math.PI;
  const zm = H.zOf(-0.5);
  const back = H.hullPoint(zm, PI / 2, 1)[1];
  // (high over the pod: the pilot sits in its nose and sees under it, the blade turning
  // overhead, not across the way ahead)
  const hub = [0, back + 6.0, zm];
  const still = new Builder();
  const floats = [];

  // ---- the stalk and the stone on it: the seed itself ----
  still.cyl(0.3, 0.7, 6.3, 7, mat(0, back + 2.75, zm), look.rib);
  still.torus(0.75, 0.12, 4, 14, mat(0, back + 0.05, zm, PI / 2, 0, 0), mixHex(look.rib, look.rim, 0.3));
  const stone = new Builder();
  kit.eclipse(stone, 1.15, [0, 0, 0], look.core, { face: [0, 0.6, -1] });
  floats.push({ geo: stone.build(), at: [hub[0], hub[1] + 0.4, hub[2]], bob: 0.05, rate: 0.21, phase: 0 });

  // ---- the blade: out along +x from the hub, drawn about it, turned about y ----
  // u from the root (0) to the tip (1): the leading edge a long straight vein, the trailing
  // edge bellied out behind it and closing round at the tip
  const R0 = 1.1, R1 = 18;
  const NU = 30, NV = 5;
  const lead = (u) => [R0 + u * (R1 - R0), 0.9 * u + 0.6 * u * u, 0.7 * Math.sin(u * PI * 0.5)];
  const chord = (u) => 0.45 + 4.1 * Math.pow(Math.sin(PI * Math.pow(u, 0.72)), 0.85);
  // a point on the blade: v across it from the leading edge (0) to the trailing edge (1); the
  // blade is pitched, its trailing edge lower, and cupped a little
  const P = (u, v) => {
    const [x, y, z] = lead(u), c = chord(u);
    return [x - 0.25 * v * c * u, y - 0.32 * v * c + 0.18 * Math.sin(v * PI) * c * 0.3, z - v * c];
  };
  const blade = new Builder();
  const skin = mixHex(look.fin, look.top, 0.25), skin2 = mixHex(look.fin, look.rim, 0.22);
  for (let i = 0; i < NU; i++) {
    const u0 = i / NU, u1 = (i + 1) / NU;
    for (let k = 0; k < NV; k++) {
      const v0 = k / NV, v1 = (k + 1) / NV;
      // the membrane in long bands, lighter toward its trailing edge, where it is thinnest
      const col = mixHex(k % 2 ? skin : skin2, look.rim, v0 * 0.25);
      blade.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), col);
    }
  }
  // the leading vein: a dark rib, thick at the root
  const rib = [];
  for (let k = 0; k <= 20; k++) rib.push(kit.v3(P(k / 20, 0)));
  blade.tube(rib, (t) => 0.26 * (1 - t * 0.75), 4, look.rib);
  // the veins: fanned out from the leading edge back to the trailing one, a faint light in
  // them, as if the stone's light ran out along them
  for (let j = 1; j <= 11; j++) {
    const u = j / 12, pts = [];
    for (let k = 0; k <= 6; k++) {
      const v = k / 6;
      pts.push(kit.v3(P(Math.min(1, u + v * 0.12 * (1 - u)), v * 0.94)));
    }
    blade.tube(pts, 0.05, 3, mixHex(look.core, look.fin, 0.35), 1.1);
  }
  // the trailing edge: a fine lit hem
  const hem = [];
  for (let k = 0; k <= 24; k++) hem.push(kit.v3(P(k / 24, 1)));
  blade.tube(hem, 0.045, 3, look.rim, 0.8);
  floats.push({ geo: blade.build(), at: hub, bob: 0.1, rate: 0.13, spin: -0.55, axis: 'y', phase: 0.4 });

  // ---- the calyx: dark husk petals curled back round the tail ----
  const zt = H.zMin + 1.4;
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * PI * 2 + 0.3, pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, q = H.hullPoint(zt + 2.6 - t * 1.2, a, 1.04 + t * 0.5);
      pts.push(kit.v3([q[0], q[1], q[2] - t * t * 3.2]));
    }
    still.tube(pts, (t) => 0.55 * Math.sin(Math.min(1, t * 1.2 + 0.15) * PI) + 0.04, 4, p % 2 ? look.rib : mixHex(look.rib, look.top, 0.4));
  }
  // and the hilum: a lit eye at the very tail, where the seed came away from its tree
  still.torus(0.7, 0.14, 4, 12, mat(0, H.section(H.zMin)[2], H.zMin - 0.2), look.core, 1.8);

  return { still: still.build(), floats, nav: [[0, hub[1] + 2.0, hub[2]]], core: false };
}
