// Root Halls: Stillwood. You walk inside a root as wide as a street, and the year rings of the tree are the walls.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js. A neutral stub: the numbers are a first guess.
import { ores } from '../plain.js';

export const row = {
  key: 'roots', name: 'Root Halls', since: 1,
  light: { ambient: [0.032, 0.033, 0.034], haze: [0.020, 0.0095], fog: [0.012, 0.012, 0.012] },
  shape: { large: { fork: { w: 3, deep: 32, reach: 150 }, trunk: { w: 2, deep: 32, reach: 150 } }, small: { rootlet: { w: 1, deep: 32 } }, back: ['fork', 'rootlet'], lobes: false },
  moves: {},
  floor: { bump: 0.6 },
  rock: { breaks: ['rings'], bright: 0.25, chroma: 0.45, rough: 0.6, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 0 },
  sound: { now: [{ name: 'tap', gain: [0.004, 0.016], rate: [1.2, 1.9], every: [2, 9], lp: [900, 2200] }] },
  lives: { wild: true, elements: [] },
  end: { kind: '' },
  mouth: { breath: false, lights: false, lamp: false },
};
// what can be taken here: make(key, { name, props, like | things[key] in decor.js, .. }) -> spec
export const finds = (world, make, r) => { void r; return ores(make, world); };
// the colours of one cave, where they differ from what the brightness of the rock gives: (world, plan, r, o) -> { wall, wall2, floor, glow, glow2, haze }, any of them
export const hues = null;
