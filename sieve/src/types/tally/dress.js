// A plain ruled with straight grooves. Thin dry air, nothing alive.
import { dead, dry, drop, paint, clamp } from '../kit.js';
export function dress(w, rng) {
  drop(dry(dead(w)), 'shape', 'great', 'cap'); w.wet = 0.05; w.land.form = 0.15; w.land.range = 0.15; w.land.craters = 0.4; w.land.snow = 1400; w.air.falls = 'none'; w.air.cloud = 0; w.air.storm = 0; w.air.see = 9000;
  paint(w, { g0: '#6E675F', g1: '#8E867B', rock: '#5A544D', sand: '#9A9184' }, 0.2); w.land.own = { kind: 'tally' }; void rng; void clamp;
}
