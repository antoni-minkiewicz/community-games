import { rng } from '../math.js';

// The ark's form: see index.js. A house that flies, hung like a gondola under a great dark
// sphere: a small black moon well over the roof (clear of the garden's dome), held to the
// hull on six cables, with mint light leaking from a few cracks in it. Round its middle a
// halo of broken brass arcs turns slowly, where the old ring wing was. The lanterns still hang
// under the belly, and the core still burns at the tail.

// a crack on the moon: a wandering line over its surface from direction `d`, lit
function crack(b, kit, C, r, d, n, step, r0, glow) {
  const { THREE } = kit;
  const rand = rng(n * 977 + 13);
  const v = d.clone().normalize(), pts = [];
  let turn = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(v).normalize();
  for (let k = 0; k <= n; k++) {
    pts.push(v.clone().multiplyScalar(r * 1.004).add(C));
    // step along the surface, turning a little each time
    turn.applyAxisAngle(v, (rand() - 0.5) * 1.1);
    v.addScaledVector(turn, step / r).normalize();
    turn.sub(v.clone().multiplyScalar(turn.dot(v))).normalize();
  }
  b.tube(pts, (t) => r0 * (0.4 + Math.sin(t * Math.PI)), 3, glow, 0.8);
}

export function build(H, look, kit) {
  const { THREE, Builder, mat, mixHex, TAU } = kit;
  const b = new Builder();

  // ---- the moon: over the middle of the hull, its foot well clear of the dome ----
  const r = 6.2, C = new THREE.Vector3(0.4, 15.2, (H.zMin + H.zMax) / 2 - 0.4);
  const glow = look.core;
  kit.eclipse(b, r, [C.x, C.y, C.z], glow, { face: [0, -0.18, -1], detail: 2, bright: 1.3 });
  // cracks, where its light leaks: two on the side the chase camera sees, one on top
  crack(b, kit, C, r, new THREE.Vector3(-0.5, -0.2, -1), 9, 0.9, 0.08, glow);
  crack(b, kit, C, r, new THREE.Vector3(0.7, 0.35, -0.6), 6, 0.8, 0.06, glow);
  crack(b, kit, C, r, new THREE.Vector3(0.2, 1, 0.3), 7, 1.0, 0.07, glow);

  // ---- the cables: from the hull's shoulders up to the moon, straight at its center ----
  // (unevenly placed, three a side; none near the door, which is low on the right)
  const cable = mixHex(look.rib, look.belly, 0.45);
  const anchors = [[1, 4.6, 0.95], [1, -3.8, 0.85], [1, -14.8, 1.0], [-1, 5.4, 0.9], [-1, -5.2, 0.95], [-1, -13.6, 0.85]];
  for (const [s, zb, a] of anchors) {
    const z = zb;
    const h = new THREE.Vector3(...H.hullPoint(z, s > 0 ? a : Math.PI - a, 1.0));
    const dir = h.clone().sub(C).normalize();
    const m = C.clone().addScaledVector(dir, r * 0.98);
    b.tube([h, m], 0.075, 4, cable);
    // a brass clasp on the hull, and a bead of light where it meets the moon
    b.cyl(0.24, 0.3, 0.22, 8, mat(h.x, h.y + 0.05, h.z, 0, 0, s * (Math.PI / 2 - a) * 0.8), look.rim);
    const q = C.clone().addScaledVector(dir, r * 1.01);
    b.ico(0.16, 0, mat(q.x, q.y, q.z), glow, 1.4);
  }

  // ---- the halo: broken brass arcs round the moon's middle, turning slowly ----
  // a flat band with a little depth, so it still reads from the chase camera just under it;
  // light at the ends of each arc, in the gaps
  const halo = new Builder();
  const R0 = 9.3, R1 = 10.6, th = 0.14;
  const arcs = [[0.05, 0.95], [1.12, 1.98], [2.12, 2.9], [3.1, 4.12], [4.3, 5.08], [5.24, 6.12]];
  const P = (a, R, y) => [Math.cos(a) * R, y, Math.sin(a) * R];
  const top = look.fin, rimC = look.rim, under = mixHex(look.fin, look.belly, 0.5);
  for (const [a0, a1] of arcs) {
    const n = Math.ceil((a1 - a0) / 0.09);
    for (let k = 0; k < n; k++) {
      const u0 = a0 + ((a1 - a0) * k) / n, u1 = a0 + ((a1 - a0) * (k + 1)) / n;
      halo.quad(P(u0, R0, th), P(u0, R1, th), P(u1, R1, th), P(u1, R0, th), top);
      halo.quad(P(u0, R0, -th), P(u1, R0, -th), P(u1, R1, -th), P(u0, R1, -th), under);
      halo.quad(P(u0, R1, -th), P(u1, R1, -th), P(u1, R1, th), P(u0, R1, th), rimC);
      halo.quad(P(u0, R0, th), P(u1, R0, th), P(u1, R0, -th), P(u0, R0, -th), under);
    }
    // the ends: closed, lit
    for (const [u, sd] of [[a0, 1], [a1, -1]]) {
      halo.quad(P(u, R0, -th), P(u, R1, -th), P(u, R1, th), P(u, R0, th), glow, 1.0);
      const g = P(u - sd * 0.035, (R0 + R1) / 2, 0);
      halo.box(0.22, 0.22, 0.22, mat(g[0], g[1], g[2], 0, -u, 0), glow, 1.4);
    }
  }
  // a thin inner thread, unbroken, the light running round it
  const ring = [];
  for (let k = 0; k <= 72; k++) { const a = (k / 72) * TAU; ring.push(new THREE.Vector3(Math.cos(a) * 8.4, 0, Math.sin(a) * 8.4)); }
  halo.tube(ring, 0.05, 3, glow, 1.2);

  return {
    still: b.build(),
    floats: [{ geo: halo.build(), at: [C.x, C.y - 0.6, C.z], bob: 0.12, rate: 0.08, phase: 0, spin: 0.09, axis: 'y' }],
    nav: [[C.x, C.y + r + 0.35, C.z], H.hullPoint(-15.6, 0.2, 1.04), H.hullPoint(-15.6, Math.PI - 0.2, 1.04)],
  };
}
