// Plains of clear ice a little above a deep sea.
import { drop, paint } from '../kit.js';
export function dress(w, rng) {
  drop(w, 'edges', 'shape', 'great', 'cap'); w.life = 0.1; w.heat = -0.8; w.wet = 0.6; w.land.form = 0.5; w.land.sea = rng.range(-10, 30); w.land.shore = { ice: 1, foam: 0.3, glow: 0 }; w.land.snow = 60; w.air.falls = 'snow'; w.air.aurora = 1;
  paint(w, { g0: '#9FC3C9', g1: '#C9DEE0', rock: '#6E98A6', sand: '#B7D0D4', water: '#0E3A4A', sky: '#A9D4CF', fog: '#C6DCDC' }, 0.12); w.land.own = { kind: 'underglass' };
}
