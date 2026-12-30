// What lies and lives on Stillwood. To be made: what all types have in common. See ../README.md
export function livesOn(w, kit) {
  const out = kit.base(); void w;
  const [t0, t1] = kit.nat; out.flora.push(kit.spec('shrub', t1, { patch: 0.6, per: 0.4, wet: [0, 1.3], high: [0, 1] })); void t0;      // for fibre, until there are threads of stone
  return out;
}
