// A player made of code: runs about, gathers, picks up, drops, talks, and sometimes sends
// nonsense. Its choices come from its own small seeded generator, so a run of bots is
// repeatable. It reads its own position from the world it is asked about, as a player's page
// knows where its character is.
//
//   const bot = makeBot(content, seed);
//   const message = bot(world, p);     // the next thing player p sends

import { C, NPC_BASE } from '../src/protocol.js';
import { UNIT } from '../src/sim/motion.js';

export function makeBot(content, seed, { nonsense = 0.05 } = {}) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const map = content.map;
  const mid = (t) => t * UNIT + UNIT / 2;
  // the nodes by chunk, to make for one nearby (the land has thousands, most of them far off)
  const CH = content.rules.chunk, byChunk = new Map();
  for (let n = 0; n < map.nodes.x.length; n++) {
    const k = ((map.nodes.y[n] / CH) | 0) * 4096 + ((map.nodes.x[n] / CH) | 0);
    if (!byChunk.has(k)) byChunk.set(k, []);
    byChunk.get(k).push(n);
  }
  const nearby = (x, y) => {
    const cx = (x / UNIT / CH) | 0, cy = (y / UNIT / CH) | 0, out = [];
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) out.push(...(byChunk.get(j * 4096 + i) || []));
    return out;
  };
  // a heading toward a far point, scaled down to what the rules take (at most 4096 a side)
  const toward = (dx, dy) => { const k = Math.max(1, Math.abs(dx) / 4096, Math.abs(dy) / 4096); return [Math.round(dx / k), Math.round(dy / k)]; };
  let seq = 0;
  let target = -1; // the node it is making for
  let stopped = false;
  let hunt = -1, huntFor = 0; // the creature it is going after, and for how many more turns
  return function next(world, p) {
    seq++;
    const P = world.players.cols;
    const x = P.x[p], y = P.y[p];
    if (target >= 0) {
      const tx = mid(map.nodes.x[target]), ty = mid(map.nodes.y[target]);
      const near = Math.hypot(tx - x, ty - y) <= content.rules.reach - 40;
      if (near && stopped) { const n = target; target = -1; stopped = false; return [C.USE, seq, 0, map.nodes.x[n], map.nodes.y[n], 0]; }
      if (near) { stopped = true; return [C.GO, seq, 0, x, y, 0, 0, 0]; }
      if (r() < 0.9) return [C.GO, seq, 0, x, y, 0, ...toward(tx - x, ty - y)];
      target = -1; // gave up on it
    }
    if (hunt >= 0) {
      const NC = world.npcs.cols;
      const d = Math.hypot(NC.x[hunt] - x, NC.y[hunt] - y);
      if (--huntFor <= 0 || !world.npcs.alive[hunt] || NC.state[hunt] === 4) hunt = -1; // dead or out of patience
      else if (d <= content.rules.reach - 40 && stopped) { const n = hunt; hunt = -1; stopped = false; return [C.ATTACK, seq, NPC_BASE + n]; }
      else if (d <= content.rules.reach - 40) { stopped = true; return [C.GO, seq, 0, x, y, 0, 0, 0]; }
      else return [C.GO, seq, 0, x, y, 0, ...toward(NC.x[hunt] - x, NC.y[hunt] - y)];
    }
    const u = r();
    if (u < nonsense) {
      const junk = [[C.GO, seq, 3, x, y, 0, 1, 1], [C.GO, seq, 0, x + 99999, y, 0, 1, 0], [C.GO, seq, 0, 1.5, 2, 0, 0, 0], [C.GO, seq, 0, x, y, 0, 1e9, 1],
        [C.USE, seq, 0, -5, 9999, 0], [C.DROP, seq, 99], [C.MOVE, seq, -1, 3], [42, seq], [C.TAKE, seq, 12345], [C.TAKE, seq, 'x'], [C.SAY, seq, { evil: 1 }],
        [C.ATTACK, seq, -1], [C.ATTACK, seq, NPC_BASE + 9999], [C.TALK, seq, 'x'], [C.TALK, seq, 3], [C.EAT, seq, 1e9],
        [C.EQUIP, seq, 1e9], [C.EQUIP, seq, 'x'], [C.UNEQUIP, seq, 99, 0], [C.UNEQUIP, seq, 2, 1e9],
        [C.CHOOSE, seq, 'x', 0], [C.CHOOSE, seq, NPC_BASE, -1], [C.CHOOSE, seq, NPC_BASE, 1.5], [C.CHOOSE, seq, NPC_BASE + 9999, 0]];
      return junk[(r() * junk.length) | 0];
    }
    const close = u < 0.4 ? nearby(x, y) : [];
    if (close.length) { // make for the nearest of three nodes in the chunks around
      let n = close[(r() * close.length) | 0];
      const d = (k) => Math.abs(mid(map.nodes.x[k]) - x) + Math.abs(mid(map.nodes.y[k]) - y);
      for (let i = 0; i < 2; i++) { const k = close[(r() * close.length) | 0]; if (d(k) < d(n)) n = k; }
      target = n; stopped = false;
      return [C.GO, seq, 0, x, y, 0, ...toward(mid(map.nodes.x[n]) - x, mid(map.nodes.y[n]) - y)];
    }
    if (u < 0.7) return [C.GO, seq, 0, x, y, 0, ((r() * 2 - 1) * 1000) | 0, ((r() * 2 - 1) * 1000) | 0];
    if (u < 0.78) return [C.GO, seq, 0, x, y, 0, 0, 0];
    if (u < 0.83) { // fight the nearest creature, talk to the nearest person, or eat
      const N = world.npcs.cols;
      const v = r();
      if (v < 0.2) return [C.EAT, seq, (r() * content.rules.slots) | 0];
      const fight = v < 0.6;
      let best = -1, bd = Infinity;
      for (let n = 0; n < world.npcs.count; n++) {
        const k = content.npcKinds[content.spawns[n].kind];
        if (fight ? !k.hp : !k.talk) continue;
        const dd = Math.abs(N.x[n] - x) + Math.abs(N.y[n] - y);
        if (dd < bd) { bd = dd; best = n; }
      }
      if (fight && bd > content.rules.reach) { // walk at it a while first
        hunt = best; huntFor = 12;
        return [C.GO, seq, 0, x, y, 0, ...toward(N.x[best] - x, N.y[best] - y)];
      }
      if (fight) return [C.ATTACK, seq, NPC_BASE + best];
      if (v < 0.8) return [C.TALK, seq, NPC_BASE + best];
      return [C.CHOOSE, seq, NPC_BASE + best, (r() * 5) | 0]; // an answer, maybe one never offered
    }
    const slots = content.rules.slots;
    if (u < 0.86) return [C.DROP, seq, (r() * slots) | 0];
    if (u < 0.88) return [C.MOVE, seq, (r() * slots) | 0, (r() * slots) | 0];
    if (u < 0.9) return r() < 0.6 ? [C.EQUIP, seq, (r() * slots) | 0] : [C.UNEQUIP, seq, (r() * 9) | 0, r() < 0.5 ? -1 : (r() * slots) | 0];
    if (u < 0.97) { // take the nearest thing lying about
      const G = world.ground.cols;
      let best = -1, bd = Infinity;
      for (let g = 0; g < world.ground.count; g++) {
        if (!world.ground.alive[g]) continue;
        const dd = Math.abs(G.x[g] - x) + Math.abs(G.y[g] - y);
        if (dd < bd) { bd = dd; best = g; }
      }
      return [C.TAKE, seq, best];
    }
    return [C.SAY, seq, 'hello ' + ((r() * 100) | 0)];
  };
}

// Turn a client message into a simulation intent for player p (what the host does).
export const toIntent = (p, msg) => [p, msg[0], ...msg.slice(2)];
