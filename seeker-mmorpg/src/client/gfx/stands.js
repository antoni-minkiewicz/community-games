// Which tree stands on a tile, from the tile's place alone, so the forest is the same on
// every visit and every page (no three.js here: plain numbers).
//
// The pines grow in stands. Three slow fields over the land (value noise, a hundred metres
// or so across) say what a stretch of forest is: how much of it is fir, how old it is, and
// its cast of colour. So one stretch is dark broad fir, another tall thin spruce, another a
// young low stand, and the tint drifts between them. Now and then a tree leans.
//
//   treeAt(prop, x, y)  ->  { kind, ht, wd, lean, leanTurn, tint, trunk, sink } or null
//     kind: a tree of gfx/trees.js (KIND); ht: metres; wd: width, of its own shape;
//     lean: radians off upright, toward leanTurn; tint: [r, g, b] over its colours;
//     trunk: the trunk's radius in metres where the camera must keep out (0: none);
//     sink: metres its foot is set into the ground.

export const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The trees of gfx/trees.js, in the order treeGeometries() gives them.
export const KIND = { spruce: 0, fir: 1, snag: 2, walkSpruce: 3, walkFir: 4, youngSpruce: 5, youngFir: 6, oldPine: 7, birch: 8, birchClump: 9, birchBare: 10 };

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// value noise: a number at each corner of a grid, blended smoothly between
function noise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i + s * 1013, j - s * 7919), q = hash(i + 1 + s * 1013, j - s * 7919);
  const r = hash(i + s * 1013, j + 1 - s * 7919), t = hash(i + 1 + s * 1013, j + 1 - s * 7919);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
// 0 to 1, slow over `size` tiles, stretched so that both ends are reached
const field = (x, y, size, s) => clamp((noise(x / size, y / size, s) * 0.7 + noise((x / size) * 2.7 + 5.3, (y / size) * 2.7 - 1.9, s + 1) * 0.3 - 0.5) * 2.4 + 0.5);

// The stand at a tile: fir (0 all spruce to 1 all fir), age (0 young to 1 old), hue (0 cold
// and blue to 1 grey-green).
export function standAt(x, y) {
  return { fir: smooth(0.36, 0.76, field(x, y, 48, 11)), age: smooth(0.2, 0.8, field(x, y, 72, 23)), hue: field(x, y, 100, 37) };
}

const upright = (x, y) => ({ lean: 0.03 * hash(x + 17, y - 9), leanTurn: hash(y + 5, x + 1) * 6.283 });
const PLAIN = [1, 1, 1];

function pine(x, y) {
  const s = standAt(x, y), h1 = hash(x + 3, y), h2 = hash(y, x);
  const isFir = hash(x - 5, y + 2) < 0.06 + 0.88 * s.fir;
  // a young stand is low and even; an old one tall, with more between its trees
  let ht = 15 + 15 * s.age + (6 + 5 * s.age) * h1;
  // the odd tree left over a young stand, or come up late under an old one
  if (hash(x + 11, y - 3) < 0.05) ht += s.age < 0.5 ? 9 : -7;
  // old spruces are thin; firs stay broad, and do not climb as high
  // (a trunk is as thick as its tree is tall and wide, so this keeps the firs' walkable)
  if (isFir) ht *= 1 - 0.2 * s.age;
  const wd = isFir ? 0.84 - 0.16 * s.age + 0.2 * h2 : 0.86 - 0.28 * s.age + 0.2 * h2;
  // the young ones' crowns are lifted further, to stay clear overhead
  const young = ht < 21.5;
  const kind = isFir ? (young ? KIND.youngFir : KIND.walkFir) : young ? KIND.youngSpruce : KIND.walkSpruce;
  const t = upright(x, y);
  if (hash(x + 17, y - 9) < 0.045) t.lean = 0.09 + 0.14 * hash(x - 2, y + 19);
  // the cast of the stand: cold and blue, or grey-green; fir stands darker, young ones lighter
  const v = 1.04 - 0.1 * s.fir + 0.07 * (1 - s.age), c = s.hue;
  const tint = [v * (0.9 + 0.16 * c), v * (0.97 + 0.07 * c), v * (1.1 - 0.2 * c)];
  return { kind, ht, wd, ...t, tint, trunk: 0.015 * ht * wd, sink: 0.5 };
}

const TREES = {
  pine,
  'shore pine': (x, y) => ({ kind: KIND.spruce, ht: 11 + 6 * hash(x + 3, y), wd: 0.8 + 0.2 * hash(y, x), ...upright(x, y), tint: PLAIN, trunk: 0, sink: 0.5 }),
  'dead pine': (x, y) => ({ kind: KIND.snag, ht: 14 + 10 * hash(x + 3, y), wd: 0.8, ...upright(x, y), tint: PLAIN, trunk: 0, sink: 0.5 }),
  'low pine': (x, y) => ({ kind: KIND.fir, ht: 4.5 + 2 * hash(x + 3, y), wd: 0.95, ...upright(x, y), tint: PLAIN, trunk: 0, sink: 0.5 }),
  // one great old tree, alone in its glade
  'old pine': (x, y) => { const ht = 43 + 7 * hash(x + 3, y), wd = 0.9 + 0.15 * hash(y, x); return { kind: KIND.oldPine, ht, wd, lean: 0.02 * hash(x + 17, y - 9), leanTurn: hash(y + 5, x + 1) * 6.283, tint: [0.94, 0.98, 1], trunk: 0.021 * ht * wd, sink: 0.4 }; },
  // by water and on the burn: one stem, a clump of three, or bare
  birch: (x, y) => {
    const r = hash(x, y + 7);
    return { kind: r < 0.4 ? KIND.birch : r < 0.82 ? KIND.birchClump : KIND.birchBare, ht: 6.5 + 4.5 * hash(x + 3, y), wd: 0.9 + 0.3 * hash(y, x), lean: 0.02 + 0.06 * hash(x + 17, y - 9), leanTurn: hash(y + 5, x + 1) * 6.283, tint: PLAIN, trunk: 0, sink: 0.08 };
  },
};
// The treetops over the ground, metres, by prop: for what flies over them.
const TOP = { pine: 43, 'old pine': 52, 'dead pine': 36, 'shore pine': 18, 'low pine': 8, birch: 12 };

export const isTree = (prop) => !!TREES[prop];
export const treeNames = Object.keys(TREES);
export const treeTop = (prop) => TOP[prop] || 0;
// the conifers shade the ground and litter it with needles
export const shadesGround = (prop) => !!TREES[prop] && prop !== 'birch';
export const treeAt = (prop, x, y) => (TREES[prop] ? TREES[prop](x, y) : null);
