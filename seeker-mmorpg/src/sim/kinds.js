// The numbers the rules speak in. protocol.js gives them to the outside; they live here so
// that nothing under src/sim/ imports from outside it.

// From a client. Each message is [kind, seq, ...numbers]; "say" carries text.
export const C = { HELLO: 1, WALK: 2, USE: 3, MOVE: 4, DROP: 5, SAY: 6, PING: 7 };

// From the host. Each message is [kind, ...numbers].
export const S = {
  WELCOME: 100, // protocol, rules hash, tick, tick ms, you
  TICK: 101, // tick, last seq of yours handled
  ENTER: 102, // who, place, x, y, level, rides on, facing, name
  LEAVE: 103, // who
  PATH: 104, // who, start tick, ticks per tile, place, level, x0, y0, x1, y1, ...
  STOP: 105, // who, place, x, y, level, facing
  ACT: 106, // who, act, target, since, every (act 0: doing nothing)
  NODE: 107, // node, ready at tick
  GROUND: 108, // id, place, x, y, level, item, amount
  GROUND_GONE: 109, // id
  PACK: 110, // slot, item, amount (to you only)
  XP: 111, // skill, total (to you only)
  SAID: 112, // who, text
  NOTE: 113, // code (to you only)
  PONG: 114, // your number, tick, ms into the tick
};

export const ACT = { NONE: 0, GATHER: 1 };
export const GOAL = { NONE: 0, GATHER: 1, PICKUP: 2 };
export const NOTE = { CANNOT_REACH: 1, PACK_FULL: 2, NOTHING_LEFT: 3, BAD: 4, LEVEL: 5 };
