// Camps: a fire, a rest, and where you wake (content/camps.json, plans/strip.md). Resting by a
// camp's fire mends you and makes it where you wake when you fall; a character who has never
// rested wakes at the start. Beside each fire is an offering stone: what is left on it lies
// there a while, and then it is gone.

import { S, NOTE, ACT } from '../kinds.js';
import { tell } from '../changes.js';
import { dist, UNIT } from '../motion.js';
import { hpMessage } from './fight.js';
import { putOnGround, slotCount } from './pack.js';

// The camp whose fire player p stands within reach of, or -1.
export function campNear(world, p) {
  const c = world.content.camps;
  if (!c?.list.length) return -1;
  const P = world.players.cols;
  if (P.place[p] || P.aboard[p]) return -1;
  let best = -1, bd = c.reach + 1;
  c.list.forEach((k, i) => { const d = dist(P.x[p], P.y[p], k.x, k.y); if (d < bd) { bd = d; best = i; } });
  return best;
}

// Where player p wakes: the camp they last rested at, else the start. In units, the middle of a tile.
export function wakePoint(world, p) {
  const k = world.content.camps?.list[world.players.cols.camp[p] - 1];
  const [x, y] = k ? k.wake : world.content.rules.start;
  return [x * UNIT + UNIT / 2, y * UNIT + UNIT / 2];
}

// "Rest here." Not in the middle of a fight. Mends you, and this fire is where you wake.
export function rest(world, ch, p) {
  const P = world.players.cols;
  const c = campNear(world, p);
  if (c < 0) { tell(ch, p, [S.NOTE, NOTE.NO_CAMP]); return false; }
  if (P.act[p] === ACT.FIGHT) { tell(ch, p, [S.NOTE, NOTE.NOT_IN_FIGHT]); return false; }
  P.camp[p] = c + 1;
  P.hurt[p] = 0; P.healAt[p] = 0;
  tell(ch, p, hpMessage(world, p));
  tell(ch, p, [S.NOTE, NOTE.RESTED, c]);
  return true;
}

// Leave what is in a slot on the offering stone of the camp you stand by.
export function offer(world, ch, p, slot, tick) {
  const P = world.players.cols;
  const c = campNear(world, p);
  const k = world.content.camps?.list[c];
  if (!k?.stone) { tell(ch, p, [S.NOTE, NOTE.NO_CAMP]); return false; }
  const n = slotCount(world);
  if (!(slot >= 0 && slot < n) || !P.packItem[p * n + slot]) return false;
  const i = p * n + slot;
  putOnGround(world, ch, 0, k.stone[0] * UNIT + UNIT / 2, k.stone[1] * UNIT + UNIT / 2, 0, P.packItem[i], P.packAmt[i], tick, world.content.camps.offer);
  P.packItem[i] = 0; P.packAmt[i] = 0;
  tell(ch, p, [S.PACK, slot, 0, 0]);
  tell(ch, p, [S.NOTE, NOTE.OFFERED]);
  return true;
}
