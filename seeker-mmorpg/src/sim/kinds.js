// The numbers the rules speak in. protocol.js gives them to the outside; they live here so
// that nothing under src/sim/ imports from outside it.

// From a client. Each message is [kind, seq, ...numbers]; "say" carries text.
// GO: place, x, y, level, heading x, heading y ("I am here, heading this way"; 0, 0 to stand)
// USE: place, tile x, tile y, level (the node on that tile)   TAKE: the id of a thing on the ground
// MOVE: slot, slot   DROP: slot   SAY: text
// TALK: who (a person)   ATTACK: who (a creature)   EAT: slot
// CHOOSE: who, option (an answer in a conversation with them, from the options they offered)
export const C = { HELLO: 1, GO: 2, USE: 3, MOVE: 4, DROP: 5, SAY: 6, PING: 7, TAKE: 8, TALK: 9, ATTACK: 10, EAT: 11, CHOOSE: 12 };

// Players are known by their row; the people and creatures of the world by NPC_BASE + their
// row, so one number ("who") names either and the client draws both the same way.
export const NPC_BASE = 100000;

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
  NPC: 115, // who, kind, x, y, facing x, facing y, health, state
  HIT: 116, // from, to, damage (0: a miss), health left
  DOWN: 117, // who (fell: a creature dies, a player wakes by the fire)
  // who, what (DIALOG below), quest, step, line, node, ...options (to you only). node -1: no
  // answers but goodbye; -2: a quest offered (options 0 take it on, 1 not now); else a node of
  // their tree, and the options are the ones of it you may choose
  DIALOG: 118,
  QUEST: 119, // quest, stage, count (to you only). stage 0: not begun, s + 1: on step s, steps + 1: done
  HP: 120, // health, most (to you only)
  BARK: 121, // who, line, set (BARK below), exchange: a person says something aloud
};

export const DIALOG = { CHAT: 0, OFFER: 1, REMIND: 2, STEP: 3, DONE: 4, NODE: 5, ACCEPT: 6, DECLINE: 7, END: 8 };
export const BARK = { SELF: 0, GREET: 1, EXCHANGE: 2 }; // to nobody, to a player near, to someone else

export const ACT = { NONE: 0, GATHER: 1, FIGHT: 2 };
export const NPC = { IDLE: 0, WANDER: 1, FIGHT: 2, RETURN: 3, DEAD: 4 };
export const GOAL = { NONE: 0, GATHER: 1, PICKUP: 2, FIGHT: 3 };
export const NOTE = { CANNOT_REACH: 1, PACK_FULL: 2, NOTHING_LEFT: 3, BAD: 4, LEVEL: 5, DOWN: 6, NOT_HURT: 7, CANNOT_EAT: 8, TOO_FAR: 9 };
