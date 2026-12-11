// The skiff's form: see index.js. A small grey boat carried by one dark orb that floats over
// it, held only by a faint loop of amber light slung under its belly. The boat itself is
// scraped together: salvage plates strapped on unevenly, and one outrigger on the left.

// a patch of salvage plate on the hull, between z0..z1 and angles a0..a1, skewed by `skew`
// (radians of angle per meter of z) so it sits crooked; `crack` lights its lower edge
function plate(b, H, kit, z0, z1, a0, a1, col, opts = {}) {
  const N = 4, M = 3, sc = opts.lift ?? 1.045, skew = opts.skew ?? 0, zc = (z0 + z1) / 2;
  const P = (i, k) => {
    const z = z0 + (i / N) * (z1 - z0), a = a0 + (k / M) * (a1 - a0) + skew * (z - zc);
    return H.hullPoint(z, a, sc);
  };
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) b.quad(P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k), col);
  // the crack: warm light leaking out from under its lower edge
  if (opts.crack) {
    for (let i = 0; i < N; i++) {
      const A = P(i, 0), B = P(i + 1, 0);
      const C = [A[0] * 0.995, A[1] - 0.06, A[2]], D = [B[0] * 0.995, B[1] - 0.06, B[2]];
      b.quad(A, B, D, C, opts.crack, 0.9);
    }
  }
  // the straps that hold it on: dark bands round the hull across it
  for (const zs of opts.straps || []) {
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push(kit.v3(H.hullPoint(zs, a0 - 0.18 + (k / 8) * (a1 - a0 + 0.36) + skew * (zs - zc), sc + 0.02)));
    b.tube(pts, 0.06, 4, 0x262826);
  }
}

// a flat blade with some thickness: two root points on the hull, two tip points
function blade(b, kit, root0, root1, tip, tip2, thick, col, edge) {
  const v = kit.v3, A = v(root0), B = v(root1), C = v(tip), D = v(tip2);
  const n = new kit.THREE.Vector3().subVectors(B, A).cross(new kit.THREE.Vector3().subVectors(C, A)).normalize().multiplyScalar(thick / 2);
  const up = (p) => [p.x + n.x, p.y + n.y, p.z + n.z], dn = (p) => [p.x - n.x, p.y - n.y, p.z - n.z];
  b.quad(up(A), up(B), up(C), up(D), col);
  b.quad(dn(A), dn(D), dn(C), dn(B), col);
  b.quad(up(D), up(C), dn(C), dn(D), edge);
  b.quad(up(B), dn(B), dn(C), up(C), edge);
}

export function build(H, look, kit) {
  const { Builder, mat, v3, THREE, mixHex, TAU } = kit;
  const Z = (z) => H.zOf(z);
  // the amber light: deep, so it stays amber when it glows
  const warm = 0xc8843c;

  // ---- the boat: salvage plates, strapped on where it was worn through ----
  const b = new Builder();
  const pale = mixHex(look.seam, 0xa4a69c, 0.45), rust = mixHex(look.side, 0x7a5a3a, 0.55), dark = mixHex(look.side, look.belly, 0.5);
  plate(b, H, kit, Z(-4.8), Z(-1.4), -0.12, 0.6, rust, { skew: 0.05, straps: [Z(-3.1)], crack: warm });
  plate(b, H, kit, Z(-0.6), Z(1.6), Math.PI - 0.65, Math.PI + 0.05, pale, { skew: -0.06, straps: [Z(0.5)] });
  plate(b, H, kit, Z(3.4), Z(5.6), 1.25, 2.05, dark, { skew: 0.08, lift: 1.05 });
  plate(b, H, kit, Z(-8.4), Z(-6.6), 0.35, 1.15, pale, { skew: -0.1, crack: warm });
  plate(b, H, kit, Z(-6.2), Z(-3.6), Math.PI - 0.15, Math.PI + 0.4, rust, { skew: 0.04, straps: [Z(-5.4), Z(-4.3)] });
  plate(b, H, kit, Z(6.6), Z(8.4), -0.3, 0.3, dark, { skew: 0.12 });

  // ---- the tail, plugged with a salvaged cap, warm light round its rim ----
  {
    const [w, hh, yc] = H.section(H.zMin + 0.15);
    b.cyl(1, 1, 0.3, 14, mat(0, yc - hh * 0.05, H.zMin + 0.15, Math.PI / 2, 0, 0, w * 1.02, 1, hh * 0.95), look.belly);
    b.torus(1, 0.07, 3, 18, mat(0, yc - hh * 0.05, H.zMin, 0, 0, 0, w * 0.82, hh * 0.78, 1), warm, 0.9);
    b.box(w * 1.4, 0.12, 0.1, mat(0, yc + 0.1, H.zMin - 0.02, 0, 0, 0.12), 0x262826);
  }

  // ---- the fins: no tail fin (the orb rides there in the view), and the two side fins
  // not a pair: the left one short and whole, the right one longer, patched at its tip ----
  const nav = [];
  blade(b, kit, H.hullPoint(Z(-3.4), -0.35), H.hullPoint(Z(-8.8), -0.35), [6.2, -1.2, Z(-10.0)], [5.0, -0.8, Z(-6.6)], 0.22, look.fin, look.edge);
  blade(b, kit, H.hullPoint(Z(-2.6), Math.PI + 0.35), H.hullPoint(Z(-9.2), Math.PI + 0.35), [-7.8, -1.9, Z(-10.9)], [-6.3, -1.2, Z(-6.4)], 0.22, look.fin, look.edge);
  blade(b, kit, [-5.6, -1.25, Z(-7.6)], [-6.6, -1.5, Z(-9.6)], [-7.75, -1.92, Z(-10.75)], [-7.0, -1.6, Z(-7.6)], 0.3, rust, look.rib);
  nav.push([6.2, -1.2, Z(-10.0)], [-7.8, -1.9, Z(-10.9)]);

  // ---- the outrigger: one float on the left only, on two crooked struts ----
  const ox = 8.2, oy = 1.1, oz = Z(-1.0), oL = 7.2, or = 0.68;
  const tilt = 0.04; // it hangs a little nose down
  const O = (dz, dy = 0) => [ox, oy + dy - dz * tilt, oz + dz];
  b.cyl(or, or, oL, 8, mat(ox, oy, oz, Math.PI / 2 + tilt, 0, 0), look.side);
  b.cone(or, 1.8, 8, mat(...O(oL / 2 + 0.9), Math.PI / 2 + tilt, 0, 0), look.seam);
  b.cone(or, 1.1, 8, mat(...O(-oL / 2 - 0.55), -Math.PI / 2 + tilt, 0, 0), look.belly);
  // a keel strip and a lit seam along its side
  b.box(0.08, 0.16, oL + 1.2, mat(...O(0, -or), tilt, 0, 0), look.rib);
  { const p = O(-0.4, -0.1); b.box(0.05, 0.06, oL * 0.7, mat(p[0] + or - 0.01, p[1], p[2], tilt, 0, 0), warm, 0.9); }
  for (const [dz, hz, bend] of [[2.1, Z(1.6), 0.35], [-2.3, Z(-3.4), -0.2]]) {
    // the strut: out from the hull's side, a kink, down to the float
    const h = H.hullPoint(hz, 0.12, 0.98), f = O(dz, or * 0.8);
    const mid = new THREE.Vector3((h[0] + f[0]) / 2 + 0.2, Math.max(h[1], f[1]) + 0.45, (h[2] + f[2]) / 2 + bend);
    b.tube([v3(h), mid, v3(f)], 0.13, 5, look.rib);
    // a strap round the float where it is tied
    b.torus(or + 0.04, 0.06, 4, 10, mat(...O(dz), tilt, 0, 0), 0x262826);
  }

  // ---- the stone: a dark orb above, and the loop of light it carries the boat in ----
  const ob = new Builder();
  const R = 2.0, oy0 = 7.6;
  kit.eclipse(ob, R, [0, 0, 0], 0xe0a860, { face: [0, -0.15, -1], bright: 1.3 });
  // the sling: a thin loop of amber light from the orb, round under the belly and back,
  // a little narrower above the boat than below it, like a hanging cord
  const loop = [], a = 5.95, yb = -1.25 - oy0, yt = -R * 0.2, yc = (yb + yt) / 2, bh = (yt - yb) / 2;
  for (let k = 0; k <= 48; k++) {
    const t = (k / 48) * TAU, c = Math.cos(t);
    const x = a * Math.sin(t) * (1 - 0.18 * Math.max(0, -c * c * c));
    loop.push(new THREE.Vector3(x, yc - bh * Math.cos(t), Math.sin(t * 2) * 0.18));
  }
  ob.tube(loop, 0.08, 4, warm, 0.75);
  // a second, fainter thread beside it
  const loop2 = loop.map((p, i) => new THREE.Vector3(p.x * 1.03, p.y - 0.1 * Math.sin((i / 48) * Math.PI), p.z + 0.32));
  ob.tube(loop2, 0.035, 3, mixHex(warm, look.belly, 0.3), 0.45);

  return {
    still: b.build(),
    floats: [{ geo: ob.build(), at: [0.2, oy0, Z(-1.2)], bob: 0.18, rate: 0.16, phase: 0 }],
    nav: [...nav, O(oL / 2 + 1.7)],
    core: false,
  };
}
