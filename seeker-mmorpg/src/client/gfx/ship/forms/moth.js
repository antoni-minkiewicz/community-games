// The moth's form: see index.js. Its wings are the old ones (ship.js, 'moth'); grown around
// them, two big faceted eyes either side of the nose, near black with an amber glint and a
// thin ring of it at their edge, and an abdomen trailing from the tail: rings, each a little
// smaller than the last, lit inside, drifting on nothing out of step with each other, so it
// reads as a body that breathes. At its end hangs its dark stone.

// An eye for side s (1 left, -1 right): an icosahedron coarse enough that the flat shading
// shows each facet, the facets in two near blacks, the few that catch the light amber.
function eye(b, kit, s, r, at, look) {
  const { THREE, mat, mixHex } = kit;
  const glint = new THREE.Vector3(s * 0.5, 0.75, 0.45).normalize();
  const n = new THREE.Vector3();
  const dark = [0x120d0a, 0x1d1511, 0x0c0907];
  const amber = mixHex(mixHex(look.core, look.rim, 0.3), dark[0], 0.3);
  const lit = (x, y, z) => n.set(x, y, z).normalize().dot(glint) > 0.93;
  b.add(new THREE.IcosahedronGeometry(r, 1), mat(...at),
    (x, y, z, i) => (lit(x, y, z) ? amber : dark[((i / 3) * 7) % 3]), (x, y, z) => (lit(x, y, z) ? 0.8 : 0), { flat: true });
  // the ring at its edge, facing out and back, so it shows from behind
  const face = new THREE.Vector3(s * 0.8, 0.1, -0.6).normalize();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), face));
  b.torus(r * 1.0, r * 0.05, 4, 30, mat(...at, e.x, e.y, e.z), look.core, 2.2);
  b.torus(r * 1.1, r * 0.022, 3, 30, mat(...at, e.x, e.y, e.z), mixHex(look.core, 0x07070b, 0.4), 1.0);
}

export function build(H, look, kit) {
  const { Builder, mat, eclipse, mixHex } = kit;
  const b = new Builder();

  // the eyes, either side of the nose, set into it, the left a little larger
  const ez = H.zOf(9.2), [w, , yc] = H.section(ez);
  for (const s of [1, -1]) eye(b, kit, s, s > 0 ? 1.85 : 1.75, [s * (w * 1.02), yc + 0.95, ez - 0.4], look);

  // the abdomen: rings from the tail back, smaller and closer each one, sagging a little,
  // the light showing in the creases between them
  const floats = [];
  const t0 = H.section(H.zMin);
  let z = H.zMin - 0.2, R = t0[0] * 1.25;
  const N = 5;
  for (let i = 0; i < N; i++) {
    const g = new Builder();
    const col = i % 2 ? look.side : look.fin;
    // a fat ring, its hole closed by a dark plug
    g.torus(R * 0.8, R * 0.45, 6, 16, mat(0, 0, 0), col);
    g.cyl(R * 0.4, R * 0.4, R * 0.5, 10, mat(0, 0, 0, Math.PI / 2, 0, 0), look.rib);
    // light in the crease behind it, where the next ring begins
    g.torus(R * 0.84, R * 0.06, 3, 16, mat(0, 0, -R * 0.46), look.core, 1.3);
    const y = t0[2] - 0.05 * Math.pow(i, 1.6);
    floats.push({ geo: g.build(), at: [0.04 * i, y, z], bob: 0.06 + i * 0.025, rate: 0.3, phase: -i * 0.75 });
    z -= R * 0.92;
    R *= 0.8;
  }
  // its dark stone at the end, warm at its edge
  const st = new Builder();
  eclipse(st, R * 1.25, [0, 0, 0], look.core, { detail: 1, bright: 2.8 });
  floats.push({ geo: st.build(), at: [0.04 * N, t0[2] - 0.05 * Math.pow(N, 1.6) - 0.1, z - R * 0.6], bob: 0.06 + N * 0.025, rate: 0.3, phase: -N * 0.75, spin: 0.2, axis: 'z' });

  return { still: b.build(), floats, core: false };
}
