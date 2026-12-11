// The numbers the rules speak in. protocol.js gives them to the outside; they live here so
// that nothing under src/sim/ imports from outside it.

// From a client. Each message is [kind, seq, ...numbers]; "say" carries text.
// GO: place, x, y, level, heading x, heading y ("I am here, heading this way"; 0, 0 to stand)
// USE: place, tile x, tile y, level (the node on that tile)   TAKE: the id of a thing on the ground
// MOVE: slot, slot   DROP: slot   SAY: text   JUMP: nothing (a hop, for others to see)
export const C = { HELLO: 1, GO: 2, USE: 3, MOVE: 4, DROP: 5, SAY: 6, PING: 7, TAKE: 8, JUMP: 9 };

// From the host. Each message is [kind, ...numbers].
export const S = {
  WELCOME: 100, // protocol, rules hash, tick, tick ms, you
  TICK: 101, // tick, last seq of yours handled
  ENTER: 102, // who, place, x, y, level, rides on, facing x, facing y, name
  LEAVE: 103, // who
  MOVE: 104, // who, tick, place, level, x, y, heading x, heading y, has a point, point x, point y
  FIX: 105, // x, y (to you only: the host has you here, standing)
  ACT: 106, // who, act, target, since, every (act 0: doing nothing)
  NODE: 107, // node, ready at tick
  GROUND: 108, // id, place, x, y, level, item, amount
  GROUND_GONE: 109, // id
  PACK: 110, // slot, item, amount (to you only)
  XP: 111, // skill, total (to you only)
  SAID: 112, // who, text
  NOTE: 113, // code (to you only)
  PONG: 114, // your number, tick, ms into the tick
  JUMPED: 115, // who (a hop: only for the picture, it changes nothing)
};

export const ACT = { NONE: 0, GATHER: 1 };
export const GOAL = { NONE: 0, GATHER: 1, PICKUP: 2 };
export const NOTE = { CANNOT_REACH: 1, PACK_FULL: 2, NOTHING_LEFT: 3, BAD: 4, LEVEL: 5 };
