// Soft low hills under a forest turned to stone.
import { dead, dry, drop, paint } from '../kit.js';
export function dress(w, rng) {
  drop(dry(dead(w)), 'shape', 'great', 'cap'); w.wet = 0.15; w.land.form = 0.4; w.land.range = 0.4; w.land.snow = 1400; w.air.falls = 'none'; w.air.storm = 0;
  paint(w, { g0: '#8D8A84', g1: '#ABA79F', rock: '#6C6964', sand: '#B5B0A6', bark: '#8A857D', sky: '#C9CBCB', fog: '#CFCFCB' }, 0.12); w.land.own = { kind: 'stillwood' }; void rng;
}
