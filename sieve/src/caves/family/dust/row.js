// Emptied Rooms: Tally, and moons nobody has landed on. One blade of sunlight falling into a black hall, on dust nobody has stepped in.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js. A neutral stub: the numbers are a first guess.
import { ores } from '../plain.js';

export const row = {
  key: 'dust', name: 'Emptied Rooms', since: 1,
  light: { ambient: [0.020, 0.021, 0.024], haze: [0.014, 0.006], fog: [0.006, 0.006, 0.007], beam: true },
  shape: { large: { nave: { w: 3, deep: 32, reach: 150 }, pits: { w: 2, deep: 32, reach: 150 } }, small: { cell: { w: 1, deep: 32 } }, back: ['nave', 'cell'], lobes: false },
  moves: { steps: { always: true, shade: 0.62 } },
  floor: { bump: 0.4 },
  rock: { breaks: ['packed'], bright: 0.3, chroma: 0.5, rough: 0.7, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 0 },
  sound: { now: [{ name: 'tap', gain: [0.004, 0.02], rate: [0.35, 0.6], every: [6, 22], lp: [500, 1200] }] },
  lives: { wild: false, elements: [] },
  end: { kind: '' },
  mouth: { breath: false, lights: false, lamp: false },
};
// what can be taken here: make(key, { name, props, like | things[key] in decor.js, .. }) -> spec
export const finds = (world, make, r) => { void r; return ores(make, world); };
// the colours of one cave, where they differ from what the brightness of the rock gives: (world, plan, r, o) -> { wall, wall2, floor, glow, glow2, haze }, any of them
export const hues = null;
