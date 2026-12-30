// The shapes: one function for each layout named in row.shape. A neutral stub: a plain walkable cave.
//   carve[name](c) -> { end, full, treasure, liquids, zones, beam, heart, centre }      reshape(plan, N) -> (x, y, z, D, n1, n2) => D      paint(plan, hues, N) -> (x, y, z, up, c) => c      see README.md
import { rooms, few } from '../plain.js';

export const carve = { fjord: (c) => rooms(c, { lake: 'water' }), crevasse: (c) => rooms(c, { lake: 'water' }), cleft: (c) => few(c) };
export const reshape = null, paint = null;
