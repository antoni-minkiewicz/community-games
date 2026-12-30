// What lies and lives on Underglass. To be made: what all types have in common. See ../README.md
export function livesOn(w, kit) {
  const out = kit.base(); void w;
  const [t0, t1] = kit.nat; out.flora.push(kit.spec('shrub', t1, { patch: 0.6, per: 0.4, wet: [0, 1.3], high: [0, 1] }), kit.spec('flower', t0, { patch: 0.7, per: 0.4, wet: [0, 1.3], high: [0, 1] }));      // a little tough life, for fibre
  out.minerals.push(kit.spec('crystal', t1, { under: true, slope: 1, per: 1.2, glows: 0.8, deep: 70 }));
  return out;
}
