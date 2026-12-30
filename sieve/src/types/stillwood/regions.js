// The regions of a Stillwood: cover is how much still stands (planet/biomes.js)
// at: where it lies by age, cover and height, each 0..1 among the land of its own planet; leave out what does not matter to it. share: of the planet.
// edge: how wide its border is, in meters. pocket: how wide its pockets are. odd: 5 to 12 places on a planet instead of a share. The first is the main one
export const regions = [
  { id: 'standing', name: 'Standing forest', at: { age: 0.35, cover: 0.8 }, share: 0.55, edge: 50, pocket: [220, 500] },
  { id: 'fallen', name: 'Fallen forest', at: { age: 0.8, cover: 0.45 }, share: 0.25, edge: 50, pocket: [200, 500] },
  { id: 'stumps', name: 'Stumps and ash', at: { age: 0.5, cover: 0.05 }, share: 0.2, edge: 30 },
];
