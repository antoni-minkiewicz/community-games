// Under the Ice: Underglass. You look up, and the thing that was frozen under your feet now lies over your head, with daylight round it.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js. A neutral stub: the numbers are a first guess.
import { ores } from '../plain.js';

export const row = {
  key: 'ice', name: 'Under the Ice', since: 1,
  light: { ambient: [0.030, 0.045, 0.060], sky: 0.4, haze: [0.016, 0.007], fog: [0.010, 0.022, 0.032], exposure: 1.9 },
  shape: { large: { fjord: { w: 3, deep: 60, reach: 150 }, crevasse: { w: 2, deep: 60, reach: 150 } }, small: { cleft: { w: 1, deep: 50 } }, back: ['fjord', 'cleft'], lobes: true, below: true },
  moves: { slip: 0.75 },
  floor: { bump: 0.15 },
  rock: { breaks: ['ice'], bright: 0.4, chroma: 0.9, rough: 0.7, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 1 },
  sound: { now: [{ name: 'drip', gain: [0.02, 0.08], rate: [0.8, 1.4], every: [2, 10], lp: [1500, 3600] }] },
  lives: { wild: true, elements: ['ice'] },
  end: { kind: '' },
  mouth: { breath: true, lights: false, lamp: false },
};
// what can be taken here: make(key, { name, props, like | things[key] in decor.js, .. }) -> spec
export const finds = (world, make, r) => { void r; return ores(make, world); };
// the colours of one cave, where they differ from what the brightness of the rock gives: (world, plan, r, o) -> { wall, wall2, floor, glow, glow2, haze }, any of them
export const hues = (world, plan, r, o) => ({ wall: [0.20, 0.36, 0.46], wall2: [0.34, 0.52, 0.60], floor: [0.46, 0.58, 0.64], glow: [0.16, 0.62, 0.95], glow2: [0.55, 0.85, 0.95], haze: o.haze });
