// The page's picture of everybody else nearby. Each is a course: where from, which heading,
// from which tick. The page runs the same movement code as the host to know where they are,
// and draws them one tick behind the host's time, so there is always a known position on
// both sides of "now" to glide between.

import { advance, UNIT } from '../sim/motion.js';

export function createView(content) {
  const map = content.map, speed = content.rules.speed, swimSpeed = content.rules.swimSpeed, R = content.rules.radius;
  const ents = new Map();
  const isMoving = (m) => m.wOn || m.hx || m.hy;

  return {
    ents,
    // npc: for the world's people and creatures, { kind, hp, state }; their speed is their kind's.
    enter(who, x, y, fx, fy, name, npc = null) {
      let e = ents.get(who);
      if (!e || e.downAt) {
        e = { who, name, m: { x, y, fx, fy, hx: 0, hy: 0, wOn: 0, wx: 0, wy: 0 }, mTick: 0, px: x, py: y, rx: x / UNIT, ry: y / UNIT, ox: 0, oy: 0, from: null, act: 0, target: -1, since: 0, every: 0, speed, said: '', saidAt: 0, npc: null, downAt: 0 };
        ents.set(who, e);
      } else { e.name = name; if (!isMoving(e.m)) { e.m.x = x; e.m.y = y; e.px = x; e.py = y; } }
      if (npc) {
        e.npc = npc;
        e.speed = content.npcKinds[npc.kind].speed || speed;
      }
      return e;
    },
    // Fell: it stays a moment to be seen falling, then goes.
    down(who, now) { const e = ents.get(who); if (e && e.npc) { e.downAt = now; e.m.wOn = 0; } },
    leave(who) { ents.delete(who); },
    // The state before that tick's movement, as the host sent it.
    move(who, tick, x, y, hx, hy, wOn, wx, wy) {
      const e = ents.get(who);
      if (!e) return;
      e.from = [e.rx, e.ry];
      Object.assign(e.m, { x, y, hx, hy, wOn, wx, wy });
      e.px = x; e.py = y; e.mTick = tick;
    },
    // tau: the tick being drawn, with its fraction.
    update(tau, dtMs, now = 0) {
      const K = Math.floor(tau) + 1;
      const k = Math.exp(-dtMs / 90);
      for (const e of ents.values()) {
        if (e.downAt && now - e.downAt > 1100) { ents.delete(e.who); continue; }
        if (K - e.mTick > 200) e.mTick = K - 1; // came back after a long rest
        while (e.mTick < K) {
          e.px = e.m.x; e.py = e.m.y;
          // a player swims (slower) where a creature cannot go
          if (isMoving(e.m)) {
            if (e.npc) advance(map, e.speed, R, e.m);
            else advance(map.swim, map.wetAt(e.m.x >> 8, e.m.y >> 8) ? swimSpeed : e.speed, R, e.m);
          }
          e.mTick++;
        }
        const f = Math.max(0, Math.min(1, tau - (e.mTick - 1)));
        const x = (e.px + (e.m.x - e.px) * f) / UNIT, y = (e.py + (e.m.y - e.py) * f) / UNIT;
        if (e.from) { e.ox += e.from[0] - x; e.oy += e.from[1] - y; e.from = null; if (Math.abs(e.ox) + Math.abs(e.oy) > 4) { e.ox = 0; e.oy = 0; } }
        e.ox *= k; e.oy *= k;
        const nx = x + e.ox, ny = y + e.oy;
        e.vx = nx - e.rx; e.vy = ny - e.ry;
        e.rx = nx; e.ry = ny;
      }
    },
  };
}
