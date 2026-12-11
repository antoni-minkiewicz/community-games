// The third age: what covers the ground, from height, slope, warmth, wet, salt and fog.
// One class per cell, by the first rule that fits.

import { fbm, smooth as smoothstep } from './grid.js';

// `pine` is growth.json's fog pine row: its fog_min and wet_min (0 to 255, as fog.png and
// wet.png hold them) are where fog pine ground starts, so the ground and the table agree.
export function classify(land, plan, pine) {
  const { N, h, ice, river, heat, wet, fog, air, seaDist, scarDist, slope } = land;
  const T = plan.cell, c = plan.climate, sea = plan.sea, seed = plan.seed;
  const id = Object.fromEntries(plan.groundNames.map((n, i) => [n, i]));
  const g = new Uint8Array(N * N);
  const s = plan.scar;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, e = h[i], sl = slope[i];
    // the burn is wide inland and narrows to the furrow by the sea
    const nb = smoothstep(s.narrowAt[0], s.narrowAt[1], y * T), fur = s.w / 2;
    const burn = fur + (s.burn - fur) * nb, edge = fur + (s.edge - fur) * nb;
    const n1 = fbm(seed + 501, x, y, 6, 3), n2 = fbm(seed + 502, x, y, 18, 4);
    const dry = air[i] < c.dryAir && e >= sea; // behind the mountains
    const snowAt = (dry ? c.snowDry : c.snow) + (y * T - c.snowNorthFrom) * c.snowNorth + 90 * n2;
    let k;
    if (ice[i]) k = 'ice';
    else if (e < sea) k = e < c.deep ? 'deep sea' : 'sea';
    else if (river[i]) k = 'river';
    else if (scarDist[i] * T < burn && e < snowAt && !(seaDist[i] <= 1)) k = 'burn';
    else if (scarDist[i] * T < edge && e < snowAt && !(seaDist[i] <= 1)) k = 'burn edge';
    else if (heat[i] > c.hot) k = 'hot ground';
    else if (seaDist[i] <= 2.5 && e < c.shore) k = n2 > 0.15 && sl < 0.02 ? 'tidal flat' : 'sand';
    else if (e > snowAt) k = heat[i] > c.warmSnow ? 'rock' : sl > c.rock ? 'rock' : 'snow';
    else if (sl > c.rock) k = 'rock'; // bare crags; the chunk makes its own cliffs where it is steep
    else if (dry) {
      if (e < c.saltBelow && sl < 0.03) k = 'salt';
      else if (sl > 0.45) k = 'scree';
      else if (n2 + 0.3 * n1 > -0.05 && e < 1100) k = 'ash';
      else k = e > 1300 ? 'scree' : 'heather';
    }
    else if (sl > 0.6 && e > c.treeLine - 200) k = 'scree';
    else if (e > c.treeLine + 140 + 60 * n1) k = sl > 0.38 ? 'scree' : 'heather';
    else if (e > c.treeLine - 60 + 60 * n1) k = 'tree line';
    else if (wet[i] > c.marshWet && sl < 0.035 && e < 80) k = 'marsh';
    else if (n1 + 0.5 * n2 > 0.55 && e < 500) k = 'moss'; // clearings
    else if (Math.round(fog[i] * 255) >= pine.fog_min && Math.round(wet[i] * 255) >= pine.wet_min) k = 'fog pines';
    else k = 'open pines';
    g[i] = id[k];
  }
  return g;
}

// Steepness in metres up per metre across, the steeper of the two axes.
export function slopeField(h, N, cellMetres) {
  const s = new Float64Array(N * N);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    const gx = (h[i + 1] - h[i - 1]) / 2, gy = (h[i + N] - h[i - N]) / 2;
    s[i] = Math.hypot(gx, gy) / cellMetres;
  }
  return s;
}
