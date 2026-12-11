// A player made of code: walks, gathers, picks up, drops, talks, and sometimes sends nonsense.
// Its choices come from its own small seeded generator, so a run of bots is repeatable.

import { C } from '../src/protocol.js';

// where: optional () => [x, y]. With it the bot clicks near itself, as a player clicks on what
// is on the screen; without it, anywhere on the map (the worst case for paths).
export function makeBot(content, seed, { nonsense = 0.05, where = null, reach = 14 } = {}) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const map = content.map;
  const N = map.nodes.x.length;
  let seq = 0;
  return function next() {
    seq++;
    const u = r();
    if (u < nonsense) {
      const junk = [[C.WALK, seq, 3, 1, 1, 0], [C.USE, seq, 0, -5, 9999, 0], [C.DROP, seq, 99], [C.MOVE, seq, -1, 3], [42, seq], [C.WALK, seq, 0, 1.5, 2, 0], [C.SAY, seq, { evil: 1 }]];
      return junk[(r() * junk.length) | 0];
    }
    if (u < 0.45) {
      let n = (r() * N) | 0;
      if (where) { // the nearest of three
        const [x, y] = where();
        const d = (k) => Math.abs(map.nodes.x[k] - x) + Math.abs(map.nodes.y[k] - y);
        for (let i = 0; i < 2; i++) { const k = (r() * N) | 0; if (d(k) < d(n)) n = k; }
      }
      return [C.USE, seq, 0, map.nodes.x[n], map.nodes.y[n], 0];
    }
    if (u < 0.8) {
      if (where) { const [x, y] = where(); return [C.WALK, seq, 0, x + (((r() * 2 - 1) * reach) | 0), y + (((r() * 2 - 1) * reach) | 0), 0]; }
      return [C.WALK, seq, 0, (r() * map.w) | 0, (r() * map.h) | 0, 0];
    }
    if (u < 0.88) return [C.DROP, seq, (r() * 28) | 0];
    if (u < 0.93) return [C.MOVE, seq, (r() * 28) | 0, (r() * 28) | 0];
    if (u < 0.97) return [C.USE, seq, 0, (r() * map.w) | 0, (r() * map.h) | 0, 0];
    return [C.SAY, seq, 'hello ' + ((r() * 100) | 0)];
  };
}

// Turn a client message into a simulation intent for player p (what the host does).
export const toIntent = (p, msg) => [p, msg[0], ...msg.slice(2)];
