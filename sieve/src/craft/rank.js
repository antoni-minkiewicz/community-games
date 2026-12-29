// Which material is best for a part: not the one with the finest numbers of its own, but the one that makes the finished thing best. Pure.
//
//   rank(plan, i, items, picks) -> [{ item, have, enough, score, stats, reserved, best }]      only what fits place i, in the order it is shown:
//        enough of it, the best first; then what there is too little of; what the levels need comes after either. best: the one to take, or none
//        have: what is left of the heap beside what the other places of picks take
//        score: the first number of the thing (uses.js ROWS) decides, the others only between equals: a cutter is for cutting harder things, however fast
//   bestPicks(plan, items) -> { slotId: item }        the best for every place, one after another
import { PLANS } from './plans.js';
import { PROPS, propsOf } from './matter.js';
import { ROWS } from './uses.js';
import { takes, reserved } from './types.js';

const MID = Object.fromEntries(PROPS.map((k) => [k, 2])), all = (v) => Object.fromEntries(PROPS.map((k) => [k, v]));
const does = (plan, picks, id, props) => PLANS[plan].does(PLANS[plan].slots.map((s) => ({ slot: s.id, props: s.id === id ? props : picks[s.id] ? propsOf(picks[s.id]) : MID, species: picks[s.id]?.species })));
export function rank(plan, i, items, picks = {}) {
  const S = PLANS[plan].slots, s = S[i], used = new Map(); for (const q of S) if (q !== s && picks[q.id]) used.set(picks[q.id], (used.get(picks[q.id]) || 0) + q.n);
  const keys = ROWS[plan].map((r) => r.key).filter((k) => k !== 'good'), lo = does(plan, picks, s.id, all(0)), hi = does(plan, picks, s.id, all(5));
  const L = items.filter((x) => takes(s, x)).map((item) => {
    const stats = does(plan, picks, s.id, propsOf(item)), have = Math.max(0, (item.count ?? 1) - (used.get(item) || 0)); let score = 0;
    keys.forEach((k, n) => { const d = hi[k] - lo[k]; if (Math.abs(d) > 1e-9) score += (stats[k] - lo[k]) / d * (n ? 1 : 10); });
    return { item, have, enough: have >= s.n, score, stats, reserved: reserved(item), best: false };
  });
  const group = (r) => (r.reserved ? 2 : 0) + (r.enough ? 0 : 1); L.sort((a, b) => group(a) - group(b) || (Math.abs(b.score - a.score) > 1e-6 ? b.score - a.score : b.have - a.have));
  if (L[0] && group(L[0]) === 0) L[0].best = true; return L;
}
export function bestPicks(plan, items) { const o = {}; PLANS[plan].slots.forEach((s, i) => { o[s.id] = rank(plan, i, items, o).find((r) => r.best)?.item || null; }); return o; }
