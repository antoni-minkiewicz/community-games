// The skiff's form: see index.js. A small grey cut hull, scraped together: salvage plates
// strapped on unevenly, the fins not a pair. Behind it, a dark cut stone hovers and trails
// on a slack cord, as the Seeker's pack trails its back: all it carries is in there.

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
  const { Builder, mat, THREE, mixHex } = kit;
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

  // ---- the fins: no tail fin (the pack rides there in the view), and the two side fins
  // not a pair: the left one short and whole, the right one longer, patched at its tip ----
  const nav = [];
  blade(b, kit, H.hullPoint(Z(-3.4), -0.35), H.hullPoint(Z(-8.8), -0.35), [6.2, -1.2, Z(-10.0)], [5.0, -0.8, Z(-6.6)], 0.22, look.fin, look.edge);
  blade(b, kit, H.hullPoint(Z(-2.6), Math.PI + 0.35), H.hullPoint(Z(-9.2), Math.PI + 0.35), [-7.8, -1.9, Z(-10.9)], [-6.3, -1.2, Z(-6.4)], 0.22, look.fin, look.edge);
  blade(b, kit, [-5.6, -1.25, Z(-7.6)], [-6.6, -1.5, Z(-9.6)], [-7.75, -1.92, Z(-10.75)], [-7.0, -1.6, Z(-7.6)], 0.3, rust, look.rib);
  nav.push([6.2, -1.2, Z(-10.0)], [-7.8, -1.9, Z(-10.9)]);

  // ---- the pack: a dark cut stone that hovers behind and over the tail and trails it, as
  // a Seeker's pack trails its back, on a slack cord grown from the tail; a crack of amber
  // light round its middle. What the skiff carries, it carries in there. ----
  const pk = [0.4, 3.2, H.zMin - 3.6];
  const pack = new Builder();
  const PW = 1.5, PH = 1.15, PD = 1.9;
  // two cut halves, a seam of light between them
  for (const [y, h] of [[0.3, PH * 0.55], [-0.32, PH * 0.45]]) {
    const g = new THREE.BoxGeometry(PW, h, PD);
    // chamfer the corners: pull each corner in, so the block reads as cut stone
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), yy = pos.getY(i), z = pos.getZ(i);
      if (Math.abs(x) > PW * 0.45 && Math.abs(z) > PD * 0.45) { pos.setX(i, x * 0.8); pos.setZ(i, z * 0.85); }
      if (yy > 0 && y > 0) pos.setX(i, pos.getX(i) * 0.86);
    }
    pack.add(g, mat(0, y, 0), look.belly, 0, { flat: true });
  }
  pack.box(PW * 0.9, 0.06, PD * 0.92, mat(0, 0.02, 0), warm, 1.2);
  // a strap round it, and a ring on its front where the cord is tied
  pack.box(PW + 0.08, PH * 0.9, 0.14, mat(0, 0, 0.35), 0x262826);
  pack.torus(0.18, 0.05, 4, 10, mat(0, 0.2, PD / 2 + 0.06), look.rib);
  // the cord: from a ring on the tail, sagging, up to the pack's front
  const tail = [0, H.section(H.zMin + 0.3)[2] + 0.4, H.zMin + 0.1];
  const front = [pk[0], pk[1] + 0.2, pk[2] + PD / 2 + 0.06];
  const cord = [];
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    cord.push(new THREE.Vector3(tail[0] + (front[0] - tail[0]) * t, tail[1] + (front[1] - tail[1]) * t - Math.sin(t * Math.PI) * 0.9, tail[2] + (front[2] - tail[2]) * t));
  }
  b.tube(cord, 0.05, 4, 0x262826);
  b.torus(0.2, 0.06, 4, 10, mat(...tail), look.rib);

  return {
    still: b.build(),
    floats: [{ geo: pack.build(), at: pk, bob: 0.12, rate: 0.2, phase: 0, spin: 0.0 }],
    nav,
    core: false,
  };
}
