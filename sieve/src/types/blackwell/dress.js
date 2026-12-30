// High golden dunes round black pools.
import { dry, drop, paint } from '../kit.js';
export function dress(w, rng) {
  drop(dry(w), 'edges', 'great', 'cap', 'shape'); w.life = 0.12; w.wet = 0.12; w.heat = 0.6; w.land.form = 0.3; w.land.snow = 1400; w.air.falls = 'dust'; w.air.wind = Math.max(w.air.wind, 0.5); w.air.cloud *= 0.3;
  w.land.shape = { kind: 'dunes', much: 0.2, len: rng.range(280, 460), deep: rng.range(44, 72) };
  paint(w, { g0: '#B98A48', g1: '#D9AE68', rock: '#7A5A3A', sand: '#E2BC7C', water: '#07070A' }, 0.12); w.land.own = { kind: 'blackwell' };
}
