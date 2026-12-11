// Colours of the ground classes and the height ramp, shared by the pictures in tools/out/
// and the atlas (tools/atlas.html). No Node imports, so the browser can load it.

export const COLOURS = {
  'deep sea': [22, 40, 58], sea: [42, 72, 92], sand: [196, 184, 150], 'tidal flat': [150, 150, 128],
  marsh: [92, 108, 80], moss: [104, 128, 80], 'fog pines': [40, 66, 50], 'open pines': [70, 96, 62],
  burn: [58, 48, 44], 'burn edge': [96, 88, 70], 'hot ground': [150, 92, 60], heather: [118, 96, 108],
  'tree line': [92, 110, 84], scree: [138, 134, 126], snow: [236, 238, 242], rock: [110, 106, 102],
  river: [70, 120, 150], lake: [60, 104, 130], ash: [120, 116, 108], salt: [222, 218, 206], ice: [200, 222, 232],
};

export function shade(h, N, i) {
  const x = i % N, y = (i - x) / N;
  const a = h[Math.max(0, y - 1) * N + Math.max(0, x - 1)], b = h[Math.min(N - 1, y + 1) * N + Math.min(N - 1, x + 1)];
  return Math.max(0.45, Math.min(1.35, 1 + (a - b) / 60));
}

export function ramp(v, stops) {
  for (let k = 1; k < stops.length; k++) if (v <= stops[k][0]) {
    const [a, ca] = stops[k - 1], [b, cb] = stops[k], t = (v - a) / (b - a);
    return ca.map((c, j) => c + (cb[j] - c) * t);
  }
  return stops[stops.length - 1][1];
}
export const HEIGHT = [[-600, [10, 24, 40]], [0, [50, 84, 104]], [1, [96, 120, 80]], [300, [140, 140, 96]], [900, [150, 120, 96]],
  [1600, [150, 140, 136]], [2400, [220, 220, 224]], [4000, [255, 255, 255]]];
