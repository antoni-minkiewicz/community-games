// Black Lakes: Blackwell. A black lake, still as glass, with ribs standing out of it like the arches of a cathedral.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js. A neutral stub: the numbers are a first guess.
import { ores } from '../plain.js';

export const row = {
  key: 'oil', name: 'Black Lakes', since: 1,
  light: { ambient: [0.034, 0.026, 0.017], haze: [0.026, 0.012], fog: [0.013, 0.009, 0.005] },
  shape: { large: { sandhall: { w: 3, deep: 32, reach: 150 }, basin: { w: 2, deep: 32, reach: 150 } }, small: { sump: { w: 1, deep: 32 } }, back: ['sandhall', 'sump'], lobes: true },
  moves: { steps: { after: 'oil', count: 45, shade: 0.16 } },
  floor: { bump: 0.5 },
  rock: { breaks: ['smooth'], bright: 0.13, chroma: 0.8, rough: 0.8, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 1 },
  sound: { now: [{ name: 'drip', gain: [0.02, 0.07], rate: [0.3, 0.5], every: [3, 9], lp: [300, 900] }] },
  lives: { wild: true, elements: [] },
  end: { kind: '' },
  mouth: { breath: false, lights: false, lamp: false },
};
// what can be taken here: make(key, { name, props, like | things[key] in decor.js, .. }) -> spec
export const finds = (world, make, r) => { void r; return ores(make, world); };
// the colours of one cave, where they differ from what the brightness of the rock gives: (world, plan, r, o) -> { wall, wall2, floor, glow, glow2, haze }, any of them
export const hues = null;
