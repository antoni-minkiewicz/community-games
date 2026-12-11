// The trees of one chunk as a plain list: which tree stands on each tile (gfx/stands.js), set
// a little off the tile's middle and given a seed of its own. The near land (gfx/terrain.js)
// and the far land's worker (gfx/far.worker.js) both list a chunk's trees here, so the two can
// never disagree about where a tree stands. No three.js: plain numbers.
//
//   const treeOf = treeProps(legend)          prop name per character code ('' for none)
//   chunkTrees(chars, x0, z0, treeOf)  ->  [{ kind, ht, wd, lean, leanTurn, tint, trunk, sink,
//                                             x, z, seed, i }]
//     chars: the chunk's 32 x 32 character codes; x0, z0: its north-west tile, in map tiles;
//     x, z: where the tree stands, in map tiles; i: its tile in the chunk (row by row).

import { treeAt, isTree, hash } from './stands.js';

const CHUNK = 32;

export function treeProps(legend) {
  const out = new Array(128).fill('');
  for (const [c, d] of Object.entries(legend.chars)) if (d.prop && isTree(d.prop)) out[c.charCodeAt(0)] = d.prop;
  return out;
}

export function chunkTrees(chars, x0, z0, treeOf) {
  const out = [];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const prop = treeOf[chars[j * CHUNK + i]];
    if (!prop) continue;
    const x = x0 + i, y = z0 + j, t = treeAt(prop, x, y);
    t.x = x + 0.5 + (hash(x + 1, y) - 0.5) * 0.4;
    t.z = y + 0.5 + (hash(x, y + 1) - 0.5) * 0.4;
    t.seed = hash(x, y + 7);
    t.i = j * CHUNK + i;
    out.push(t);
  }
  return out;
}

// A tree's colour over its shape's own: the stand's cast, a little lighter or darker each
// (the same as terrain.js gives its near trees).
export function treeTone(t) {
  const v = 0.82 + 0.3 * ((t.seed * 7.13) % 1);
  return [v * 0.97 * t.tint[0], v * t.tint[1], v * 1.02 * t.tint[2]];
}

// Far trees, packed for one draw (gfx/far.js draws them): each tree is cut into parts of
// `per` corners of its far shape, and each part is one instance. counts[kind]: the corners of
// that kind's far shape. ys[n]: the ground under tree n, in metres; tones[n]: its colour
// ([r, g, b], treeTone when left out); M: metres in a tile. Returns typed arrays that can be
// sent from a worker as they are:
//   at    Float32 x, y, z       where the foot stands, metres
//   size  Uint16  height in cm, width in 1/10000, turn and lean's heading in 1/65536 of a turn
//   tone  Uint8   r, g, b (in halves, so a cast over 1 fits), lean in 1/255 of 0.4 radians
//   kind  Uint8   kind, part
export function packTrees(trees, ys, per, counts, M, tones = null) {
  let n = 0;
  for (const t of trees) n += Math.ceil(counts[t.kind] / per);
  const at = new Float32Array(n * 3), size = new Uint16Array(n * 4), tone = new Uint8Array(n * 4), kind = new Uint8Array(n * 2);
  const turn = (a) => Math.round((((a / 6.283185307) % 1) + 1) % 1 * 65535);
  let k = 0;
  trees.forEach((t, i) => {
    const c = tones ? tones[i] : treeTone(t), parts = Math.ceil(counts[t.kind] / per);
    for (let p = 0; p < parts; p++, k++) {
      at[k * 3] = t.x * M; at[k * 3 + 1] = ys[i] - t.sink; at[k * 3 + 2] = t.z * M;
      size[k * 4] = Math.min(65535, Math.round(t.ht * 100)); size[k * 4 + 1] = Math.min(65535, Math.round(t.wd * 10000));
      size[k * 4 + 2] = turn(t.seed * 40); size[k * 4 + 3] = turn(t.leanTurn);
      tone[k * 4] = Math.min(255, Math.round(c[0] * 127.5)); tone[k * 4 + 1] = Math.min(255, Math.round(c[1] * 127.5)); tone[k * 4 + 2] = Math.min(255, Math.round(c[2] * 127.5));
      tone[k * 4 + 3] = Math.min(255, Math.round((t.lean / 0.4) * 255));
      kind[k * 2] = t.kind; kind[k * 2 + 1] = p;
    }
  });
  return { at, size, tone, kind, count: n };
}
