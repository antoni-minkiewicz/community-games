// The heron's form: see index.js. A pale lance runs through the hull, far out past the nose
// and the tail, three dark stones strung on it like beads; the tail's is the largest, and
// stands where the old core was. Its wings are two long thin blades held off its sides on
// nothing, each split down its length by a seam its light leaks through, bobbing slowly,
// the two out of step. A thin crest floats over the tail, leaning a little to the left.

// A flat plate of thickness `thick` through four points (a quad, wound either way), its two
// faces `col`; its four edges `edge`, except the edge from p[i] to p[i+1] listed in `lit`,
// which glows `glow` (light out of the gap between the plate and what it stands off).
function plate(b, kit, p, thick, col, edge, lit = {}) {
  const { v3 } = kit;
  const A = v3(p[0]), B = v3(p[1]), C = v3(p[2]);
  const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize().multiplyScalar(thick / 2);
  const up = p.map((q) => [q[0] + n.x, q[1] + n.y, q[2] + n.z]);
  const dn = p.map((q) => [q[0] - n.x, q[1] - n.y, q[2] - n.z]);
  b.quad(up[0], up[1], up[2], up[3], col);
  b.quad(dn[0], dn[3], dn[2], dn[1], col);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, l = lit[i];
    b.quad(up[j], up[i], dn[i], dn[j], l ? l[0] : edge, l ? l[1] : 0);
  }
}

// A wing for side s (1 left, -1 right), drawn about its own middle: a long blade swept back,
// its root a hand's width off the hull, its tip lifted. It is two plates, the leading one
// narrow, with a seam of light between them all down its length.
function wing(kit, s, look, glow) {
  const { Builder } = kit;
  const b = new Builder();
  // the planform in (out, along): out from the root, along +z forward; y lifts toward the tip
  const P = (o, z) => [s * o, o * 0.09, z];
  // the leading plate and the trailing one, a narrow seam between
  const lead = [[-4.6, 2.6], [6.8, -6.4], [6.6, -6.9], [-4.6, 1.5]];
  const trail = [[-4.6, 1.15], [6.4, -7.15], [5.9, -7.9], [-4.6, -1.0]];
  const wind = (q) => (s > 0 ? q : [q[0], q[3], q[2], q[1]]);
  // the root edges (facing the hull) glow faintly: light out of the gap
  const rootLit = s > 0 ? { 3: [glow, 0.9] } : { 0: [glow, 0.9] };
  plate(b, kit, wind(lead.map(([o, z]) => P(o, z))), 0.16, look.fin, look.edge, rootLit);
  plate(b, kit, wind(trail.map(([o, z]) => P(o, z))), 0.16, look.fin, look.edge, rootLit);
  // the seam: a lit ribbon in the gap between the plates
  b.quad(P(-4.55, 1.5), P(6.6, -6.9), P(6.4, -7.15), P(-4.55, 1.15), glow, 2.0);
  // a dark claw at the tip, where the two plates meet
  b.cone(0.16, 1.4, 4, kit.mat(s * 6.7, 0.6, -7.6, -Math.PI / 2 - 0.2, 0, 0), look.rim);
  return b.build();
}

export function build(H, look, kit) {
  const { Builder, mat, v3, eclipse, mixHex } = kit;
  const b = new Builder();
  const glow = mixHex(look.core, look.plasma[1], 0.45);
  const pale = mixHex(look.top, 0xffffff, 0.15);

  // the lance: a straight line through the middle of the nose and the middle of the tail
  const y0 = H.section(H.zMin)[2], y1 = H.section(H.zMax)[2];
  const lanceY = (z) => y0 + ((z - H.zMin) / (H.zMax - H.zMin)) * (y1 - y0);
  const L = (z, dx = 0) => [dx, lanceY(z), z];
  const FORE = 10.5, AFT = 12.5;
  // forward of the nose and aft of the tail (inside the hull there is the cabin, so it is
  // drawn only where it shows): thick where it comes out, thinning to a point
  const shaft = (z0, z1) => {
    const pts = [];
    for (let k = 0; k <= 10; k++) pts.push(v3(L(z0 + (k / 10) * (z1 - z0))));
    b.tube(pts, (t) => 0.3 * (1 - t * 0.85) + (t > 0.97 ? -0.03 : 0), 6, pale);
  };
  shaft(H.zMax - 1.2, H.zMax + FORE);
  shaft(H.zMin + 1.2, H.zMin - AFT);
  // knuckles along it, and where it comes out of the hull a dark collar with light in it
  for (const [z, r] of [[H.zMax + 2.4, 0.26], [H.zMax + 6.6, 0.2], [H.zMin - 4.4, 0.27], [H.zMin - 8.6, 0.21]]) {
    b.cyl(r, r, 0.22, 6, mat(...L(z), Math.PI / 2, 0, 0), look.rib);
  }
  for (const z of [H.zMax - 0.35, H.zMin + 0.3]) {
    const r = H.section(z)[0] * 0.9;
    b.torus(r * 0.55, 0.09, 4, 12, mat(...L(z)), look.rib);
    b.torus(r * 0.55 - 0.1, 0.04, 3, 12, mat(...L(z)), glow, 2.2);
  }

  // the beads: three dark stones on the lance, the tail's the largest; they turn slowly
  // about it, and stay on it
  const floats = [];
  const bead = (z, r, face, spin) => {
    const g = new Builder();
    eclipse(g, r, [0, 0, 0], glow, { face, detail: 1, bright: 2.6 });
    // a narrow lit band where the lance passes into it
    for (const d of [-1, 1]) g.torus(0.3, 0.04, 3, 10, mat(0, 0, d * r * 0.93), glow, 0.9);
    floats.push({ geo: g.build(), at: L(z), bob: 0, spin, axis: 'z' });
  };
  bead(H.zMin - 2.7, 1.15, [0, 0, -1], 0.18);
  bead(H.zMin - 6.6, 0.72, [0, 0, -1], -0.26);
  bead(H.zMax + 4.4, 0.78, [0, 0, 1], 0.22);

  // the wings, off each side, the two out of step
  const wz = H.zOf(-3.6), nav = [];
  for (const s of [1, -1]) {
    const w = H.section(wz)[0];
    const at = [s * (w + 5.6), 1.25, wz];
    floats.push({ geo: wing(kit, s, look, glow), at, bob: 0.16, rate: 0.11, phase: s > 0 ? 0 : Math.PI });
    nav.push([at[0] + s * 6.8, at[1] + 0.62, at[2] - 6.5]);
  }

  // the crest: a thin blade floating over the tail, swept back, leaning to the left
  const cz = H.zOf(-9.0), top = H.hullPoint(cz, Math.PI / 2)[1];
  const crest = new Builder();
  plate(crest, kit, [[0, 0, 2.2], [0, 0, -1.4], [0, 3.6, -5.6], [0, 3.1, -3.9]], 0.12, look.fin, look.edge, { 0: [glow, 0.9] });
  const cg = crest.build();
  cg.applyMatrix4(mat(0, 0, 0, 0, 0, -0.16));
  floats.push({ geo: cg, at: [0.25, top + 0.55, cz], bob: 0.1, rate: 0.09, phase: 1.1 });
  nav.push([0.25 + 0.55, top + 0.55 + 3.6, cz - 5.6]);

  return { still: b.build(), floats, nav, core: false };
}
