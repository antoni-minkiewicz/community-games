// Your own character. The page moves you on the key press, every frame, with the same
// movement code the host uses, and tells the host where you are and which way you are heading
// whenever that changes. The host follows a moment behind. If it ever disagrees (FIX), the
// page puts you where the host has you.

import { C } from '../protocol.js';
import { travel, norm, HEAD } from '../sim/motion.js';

const CLAIM_GAP = 120; // ms between two "my heading changed" messages while turning
const SLIDE_GAP = 500; // ms between reminders while sliding along something

export function createMe(content, tickMs, send, blocked = null) {
  const land = content.map, map = land.swim, R = content.rules.radius;
  const walkMs = content.rules.speed / tickMs, swimMs = content.rules.swimSpeed / tickMs;
  const m = { x: 0, y: 0, fx: 0, fy: 0, hx: 0, hy: 0, wOn: 0, wx: 0, wy: 0 };
  let known = false, cx = 0, cy = 0, sentHx = 0, sentHy = 0, sentAt = -1e9, slid = false, force = false;
  let ox = 0, oy = 0; // what is left of a correction, eased away on the screen

  function claim(hx, hy, now) {
    send([C.GO, 0, 0, m.x, m.y, 0, hx, hy]);
    sentHx = hx; sentHy = hy; sentAt = now; slid = false; force = false;
  }

  return {
    m,
    get known() { return known; },
    get moving() { return m.hx !== 0 || m.hy !== 0; },
    offset() { return [ox, oy]; },
    // The host says where you are: on arriving, and when it refused what the page claimed.
    place(x, y, smooth) {
      if (known && smooth) { ox += m.x - x; oy += m.y - y; if (Math.abs(ox) + Math.abs(oy) > 2000) { ox = 0; oy = 0; } }
      m.x = x; m.y = y; cx = 0; cy = 0; known = true; force = true;
    },
    // wantX, wantY: the direction asked for on the ground, any length, 0 0 for none.
    update(dtMs, wantX, wantY, now) {
      if (!known) return;
      const [hx, hy] = wantX || wantY ? norm(Math.round(wantX * 1000), Math.round(wantY * 1000)) : [0, 0];
      m.hx = hx; m.hy = hy;
      if (hx || hy) {
        const d = (land.wetAt(m.x >> 8, m.y >> 8) ? swimMs : walkMs) * Math.min(dtMs, 100);
        cx += (hx * d) / HEAD; cy += (hy * d) / HEAD;
        const vx = Math.trunc(cx), vy = Math.trunc(cy);
        cx -= vx; cy -= vy;
        const bx = m.x, by = m.y;
        if ((vx || vy) && travel(map, m, vx, vy, R)) slid = true;
        m.fx = hx; m.fy = hy;
        // something the map does not know of (a landed ship): stand where you were
        if (blocked && blocked(m.x, m.y) && !blocked(bx, by)) { m.x = bx; m.y = by; m.hx = 0; m.hy = 0; cx = 0; cy = 0; }
      } else { cx = 0; cy = 0; }
      const k = Math.exp(-dtMs / 80);
      ox *= k; oy *= k;
      const changed = m.hx !== sentHx || m.hy !== sentHy;
      const since = now - sentAt;
      if (force || (changed && ((!m.hx && !m.hy) || since >= CLAIM_GAP)) || (slid && (m.hx || m.hy) && since >= SLIDE_GAP)) claim(m.hx, m.hy, now);
    },
    // Stand, and say so now (before asking to use something).
    stop(now) { m.hx = 0; m.hy = 0; cx = 0; cy = 0; claim(0, 0, now); },
  };
}
