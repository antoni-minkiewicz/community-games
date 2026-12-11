// The numbers the rules speak in. protocol.js gives them to the outside; they live here so
// that nothing under src/sim/ imports from outside it.

// From a client. Each message is [kind, seq, ...numbers]; "say" carries text.
// GO: place, x, y, level, heading x, heading y ("I am here, heading this way"; 0, 0 to stand)
// USE: place, tile x, tile y, level (the node on that tile)   TAKE: the id of a thing on the ground
// MOVE: slot, slot   DROP: slot   SAY: text   JUMP: nothing (a hop, for others to see)
// TALK: who (a person)   ATTACK: who (a creature)   EAT: slot
// EQUIP: slot (wear or hold what is in it)   UNEQUIP: place on the body (WEAR), slot or -1 for any
// CAST: ability (its index in the class's list), who (a creature, a player, or -1 for yourself)
// CHOOSE: who, option (an answer in a conversation with them, from the options they offered)
// GROW: nothing (at the vat: grow the first piece you lack)
// REST: nothing (by a camp's fire: rest, and wake here when you fall)
// OFFER: slot (by a camp's fire: leave what is in it on the offering stone)
// SHIP: what (SHIP_DO below), then its numbers: BUILD and CHOOSE a design, UPGRADE a track,
// REPAIR a part (content.js, PARTS), LAND x, y, facing x, facing y (where the ship comes down,
// in units), STRIKE how much and which part wore on the trees, CRASH x, y, facing x, facing y
// (where the wreck comes to rest) and the part it came down on
export const C = { HELLO: 1, GO: 2, USE: 3, MOVE: 4, DROP: 5, SAY: 6, PING: 7, TAKE: 8, TALK: 9, ATTACK: 10, EAT: 11, JUMP: 12, SHIP: 13, EQUIP: 14, UNEQUIP: 15, CAST: 16, GROW: 17, CHOOSE: 18, REST: 19, OFFER: 20 };
export const SHIP_DO = { BUILD: 1, UPGRADE: 2, REPAIR: 3, BOARD: 4, LEAVE: 5, TAKEOFF: 6, LAND: 7, CHOOSE: 8, STRIKE: 9, CRASH: 10 };
// Where a ship is: none, standing empty, standing with its owner aboard, flying.
export const SHIP_STATE = { NONE: 0, LANDED: 1, ABOARD: 2, FLYING: 3 };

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
  DOWN: 117, // who (fell: a creature dies, a player wakes by the fire they last rested at)
  // who, what (DIALOG below), quest, step, line, node, ...options (to you only). node -1: no
  // answers but goodbye; -2: a quest offered (options 0 take it on, 1 not now); else a node of
  // their tree, and the options are the ones of it you may choose
  DIALOG: 118,
  QUEST: 119, // quest, stage, count (to you only). stage 0: not begun, s + 1: on step s, steps + 1: done
  HP: 120, // health, most (to you only)
  BARK: 121, // who, line, set (BARK below), exchange: a person says something aloud
  JUMPED: 122, // who (a hop: only for the picture, it changes nothing)
  SHIP: 123, // who (its owner), design, x, y, facing x, facing y, state (SHIP_STATE)
  HANGAR: 124, // owned (a bit per design), design, wear (the most worn part's), engine, wings, hull, flying since (tick, 0), aboard (SHIP_STATE), then each part's wear (PARTS) (to you only)
  WORN: 125, // who, place on the body (WEAR), item (0: nothing): what someone wears or holds
  CLASS: 126, // class (index + 1, 0 none), bonded (0, 1), class experience (to you only)
  METERS: 127, // Bond, at tick, Heat, at tick, locked (0, 1), shield left, rooted until, planted (to you only)
  WAIT: 128, // ability, ready at tick (to you only)
  TRIAL: 129, // class, wave (1 on, 0 before the first), what (TRIAL_IS) (to you only)
  USED: 130, // who, ability (-1: the plain attack), target: someone used an ability (for the picture)
  WINDUP: 131, // who, target, tick it lands: a creature winds up a heavy blow (step aside or brace)
  DIVE: 132, // who, x, y: a creature goes under and comes up there
  SEEN: 140, // what you have seen of the map, packed (seen.js) (to you only)
};

export const DIALOG = { CHAT: 0, OFFER: 1, REMIND: 2, STEP: 3, DONE: 4, NODE: 5, ACCEPT: 6, DECLINE: 7, END: 8 };
export const BARK = { SELF: 0, GREET: 1, EXCHANGE: 2 }; // to nobody, to a player near, to someone else

export const ACT = { NONE: 0, GATHER: 1, FIGHT: 2 };
export const NPC = { IDLE: 0, WANDER: 1, FIGHT: 2, RETURN: 3, DEAD: 4 };
export const GOAL = { NONE: 0, GATHER: 1, PICKUP: 2, FIGHT: 3 };
export const NOTE = { CANNOT_REACH: 1, PACK_FULL: 2, NOTHING_LEFT: 3, BAD: 4, LEVEL: 5, DOWN: 6, NOT_HURT: 7, CANNOT_EAT: 8, TOO_FAR: 9,
  NEED_MORE: 10, NO_SHIP: 11, WORN: 12, CANNOT_LAND: 13, BUILT: 14, UPGRADED: 15, MENDED: 16, TOP: 17, NOT_HERE: 18, WHOLE: 19, OWNED: 20,
  CANNOT_WEAR: 21, POCKET_FULL: 22, WONT_FIT: 23,
  NO_BOND: 24, TOO_HOT: 25, NOT_READY: 26, NO_PIECE: 27, NOT_BONDED: 28, HELD: 29, GREW: 30, NOTHING_TO_GROW: 31,
  NEED_SUBSTRATE: 32, ROOTED: 33, NO_TARGET: 34, NOT_YET: 35, SPAWNED: 36, HULL_SET: 37,
  RESTED: 38, NO_CAMP: 39, OFFERED: 40, NOT_IN_FIGHT: 41 };
// What a TRIAL message says: a wave begins, the trial is won, it begins again, it waits for you.
export const TRIAL_IS = { WAVE: 1, WON: 2, AGAIN: 3, WAITS: 4 };

// The places on the body, in the order a character's "worn" field keeps them. A pack on the
// back and a belt each open a pocket: extra slots after the backpack's own (see pack.js).
export const WEAR_PLACES = ['head', 'coat', 'hands', 'legs', 'feet', 'back', 'belt', 'main', 'off'];
export const WEAR = Object.fromEntries(WEAR_PLACES.map((w, i) => [w.toUpperCase(), i]));
