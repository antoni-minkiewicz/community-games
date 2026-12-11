import { rng } from '../math.js';

// The kestrel's form: see index.js. Its delta wing is a loose formation of black shards:
// obsidian slivers laid out in the delta's shape, none touching another or the hull, each
// with a thin violet light round its edge, as if the light leaked out from under it. They
// bob out of step, so the wing seems to breathe. Two more shards stand over the tail for its
// fins. Its stone, behind the tail, is a dark orb caged in curved blades that turn slowly
// about it.

// A shard: a flat sliver with outline P (points in ship space, roughly in one plane), a low
// ridge on top (toward `up`) and a lower one under it, so the flat shading shows its facets.
// The edges listed in `lit` (edge k runs from P[k] to P[k + 1]) carry a thin band of light
// along the top; the rest are dark. Returns it as a float, drawn about its middle.
function shard(kit, P, up, h, dark, glow, bright, lit, rimW = 0.17) {
  const { THREE, Builder, mixHex } = kit;
  const V = P.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const c = V.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / V.length);
  const n = new THREE.Vector3().subVectors(V[1], V[0]).cross(new THREE.Vector3().subVectors(V[V.length - 1], V[0])).normalize();
  if (n.dot(up) < 0) n.negate();
  const L = V.map((v) => v.sub(c));
  const top = n.clone().multiplyScalar(h), bot = n.clone().multiplyScalar(-h * 0.5);
  const arr = (v) => [v.x, v.y, v.z];
  const b = new Builder();
  for (let k = 0; k < L.length; k++) {
    const A = L[k], B = L[(k + 1) % L.length];
    const Ai = A.clone().lerp(top, Math.min(0.4, rimW / A.length())), Bi = B.clone().lerp(top, Math.min(0.4, rimW / B.length()));
    // the rim (lit, or dark glass), then the facets: every other one a shade lighter, so the
    // flat shading shows a cut stone and not a plate
    const face = k % 2 ? dark : mixHex(dark, 0x8a7aa6, 0.32);
    if (lit.includes(k)) b.quad(arr(A), arr(B), arr(Bi), arr(Ai), glow, bright);
    else b.quad(arr(A), arr(B), arr(Bi), arr(Ai), face);
    b.tri(arr(Ai), arr(Bi), arr(top), face);
    b.tri(arr(B), arr(A), arr(bot), dark);
  }
  return { geo: b.build(), at: arr(c) };
}

export function build(H, look, kit) {
  const { THREE, Builder, mixHex, TAU } = kit;
  const Z = (z) => H.zOf(z);
  const dark = mixHex(look.fin, 0x000000, 0.3), glow = look.rim;
  const floats = [], nav = [];
  const UP = new THREE.Vector3(0, 1, 0);

  // ---- the wing: per side, rows of shards from the root out toward the tip ----
  // The delta's corners (x outward, z): the root's front (aft of the door), the root's back,
  // the tip. The wing droops a little toward its tips, as the old delta did.
  const A = [4.9, Z(1.4)], B = [4.3, Z(-9.4)], T = [10.6, Z(-12.0)];
  const wy = (x) => 0.35 - (x - 4.5) * 0.3;
  // how far out a point must be at z to stand clear of the hull
  const clear = (z) => H.section(z)[0] + 0.45;
  // each row: where it starts along the root (0 front, 1 back), how far toward the tip it
  // reaches, how many shards
  const ROWS = [[0, 1, 3], [0.38, 0.76, 2], [0.74, 0.5, 2]];
  for (const s of [-1, 1]) {
    // a different hand on each side: the shards are grown, not cut to a pattern
    const r = rng(s > 0 ? 71 : 113);
    for (const [f, reach, n] of ROWS) {
      const R0 = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
      const dx = T[0] - R0[0], dz = T[1] - R0[1], len = Math.hypot(dx, dz) * reach;
      const d = [dx / Math.hypot(dx, dz), dz / Math.hypot(dx, dz)], p = [-d[1], d[0]];
      const gap = 0.75, seg = (len - gap * (n - 1)) / n;
      for (let j = 0; j < n; j++) {
        const t0 = j * (seg + gap), t1 = t0 + seg * (0.92 + r() * 0.12);
        const at = (t, off) => [R0[0] + d[0] * t + p[0] * off, R0[1] + d[1] * t + p[1] * off];
        // the width: the room between rows here (they close in toward the tip), most of it
        const tm = (t0 + t1) / 2 / Math.hypot(dx, dz);
        const w = Math.min(2.4, 0.62 * (1 - tm) * 11 * 0.36 + 0.3);
        const q = [
          at(t0, w * 0.5 * (0.7 + r() * 0.3)),
          at(t0 + seg * (0.15 + r() * 0.1), -w * 0.5 * (0.8 + r() * 0.3)),
          at(t1, (r() - 0.5) * 0.2),
          at(t0 + seg * (0.5 + r() * 0.15), w * 0.5 * (0.9 + r() * 0.25)),
        ];
        // pushed out where it would touch the hull
        let push = 0;
        for (const [x, z] of q) push = Math.max(push, clear(z) - x);
        // each turned a little about its length, its leading side up, like a feather, so its
        // top shows to the chase camera behind; corners 0 and 3 are on the leading side
        const twist = [w * 0.36, -w * 0.16, 0, w * 0.4];
        const P = q.map(([x, z], i) => [s * (x + push), wy(x + push) + twist[i] + (r() - 0.5) * 0.08, z]);
        // light leaks along each one's trailing edge (corner 1 to the tip), and along the
        // leading row's front edge too, so the delta's outline shows
        const sh = shard(kit, P, UP, Math.min(0.42, 0.16 + w * 0.15), dark, glow, 1.25, f === 0 ? [1, 2] : [1]);
        // the outer ones drift further; the last of the leading row carries the light
        const tip = f === 0 && j === n - 1;
        floats.push({ ...sh, bob: tip ? 0.04 : 0.05 + tm * 0.1, rate: 0.17 + r() * 0.1, phase: r() * TAU });
        if (tip) nav.push(P[2]);
      }
    }

    // ---- the tail: a tall shard over each side, canted out ----
    const P = [[s * 1.7, 4.25, Z(-6.9)], [s * 2.0, 4.35, Z(-9.9)], [s * 3.8, 6.8, Z(-12.6)], [s * 2.9, 5.7, Z(-9.0)]];
    const sh = shard(kit, P, new THREE.Vector3(s, -0.4, 0), 0.28, dark, glow, 1.25, [1, 2]);
    floats.push({ ...sh, bob: 0.06, rate: 0.21, phase: s > 0 ? 0.4 : 2.1 });
    nav.push(P[2]);
  }

  // ---- the stone: a dark orb behind the tail, caged in curved blades ----
  const oc = [0, 1.55, H.coreZ - 1.4], R = 1.05;
  const orb = new Builder();
  kit.eclipse(orb, R, [0, 0, 0], look.core, { face: [0, -0.2, -1] });
  floats.push({ geo: orb.build(), at: oc, bob: 0.08, rate: 0.15, phase: 0 });
  // the cage: five blades, each an arc from forward of the orb round its side to a point
  // behind it, unevenly spaced, leaving the back open so the ring of light shows; it turns
  // slowly about the orb, and drifts with it
  const cage = new Builder();
  const blades = [0.25, 1.45, 2.55, 3.85, 5.0];
  for (let i = 0; i < blades.length; i++) {
    const th = blades[i], pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12, psi = (1.0 + u * 1.85) + (i % 2) * 0.08, rr = 1.55 + u * 0.35 + Math.sin(u * Math.PI) * 0.2;
      const tw = th + u * 0.35; // each blade twists a little as it goes round
      pts.push(new THREE.Vector3(rr * Math.sin(psi) * Math.cos(tw), rr * Math.sin(psi) * Math.sin(tw), rr * Math.cos(psi)));
    }
    cage.tube(pts, (u) => 0.16 * Math.sin(Math.min(1, u * 1.4 + 0.15) * Math.PI) + 0.015, 3, mixHex(look.fin, look.edge, 0.7));
    // and a thread of violet down its inner side, where the orb's light catches it
    cage.tube(pts.slice(1, 11).map((q) => q.clone().multiplyScalar(0.93)), 0.035, 3, look.rim, 1.4);
  }
  floats.push({ geo: cage.build(), at: oc, bob: 0.08, rate: 0.15, phase: 0, spin: 0.3, axis: 'z' });

  return { floats, nav, core: false };
}
