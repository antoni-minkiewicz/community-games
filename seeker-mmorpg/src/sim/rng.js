// Dice without memory: a random number is a function of (world seed, tick, who, what for).
// There is no generator state to save, and the order things are handled in cannot change
// anybody's luck.

function mix(h, v) {
  h = Math.imul(h ^ (v | 0), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca77);
  h ^= h >>> 13;
  return h;
}

export function rand(seed, tick, who, what) {
  let h = mix(0x2545f491, seed);
  h = mix(h, tick);
  h = mix(h, who);
  h = mix(h, what);
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// A chance in parts of 65 536.
export function roll(seed, tick, who, what, chance) {
  return (rand(seed, tick, who, what) & 0xffff) < chance;
}

// A whole number from lo to hi inclusive.
export function between(seed, tick, who, what, lo, hi) {
  return lo + (rand(seed, tick, who, what) % (hi - lo + 1));
}
