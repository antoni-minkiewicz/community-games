// The shapes: one function for each layout named in row.shape. A neutral stub: a plain walkable cave.
//   carve[name](c) -> { end, full, treasure, liquids, zones, beam, heart, centre }      reshape(plan, N) -> (x, y, z, D, n1, n2) => D      paint(plan, hues, N) -> (x, y, z, up, c) => c      see README.md
import { rooms, few } from '../plain.js';

// a long slope of sand that runs away under one's feet: down the last way before the hall
function slope(c, o) { const hall = c.rooms.find((q) => q.k === 'hall'), L = c.ways.filter((w) => w.b === hall); if (hall) o.zones = [...(o.zones || []), ...L.map((w) => ({ a: w.a, b: w.b, r: w.r + 0.6, h: w.h, slide: 4 })), { x: hall.x, z: hall.z, r: hall.r, y0: hall.y - 6, y1: hall.y + 3, slide: 4 }]; return o; }
export const carve = { sandhall: (c) => slope(c, rooms(c, { lake: 'oil' })), basin: (c) => slope(c, rooms(c, { lake: 'oil' })), sump: (c) => few(c) };
export const reshape = null, paint = null;
