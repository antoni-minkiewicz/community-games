// The messages between a client and a host. The client speaks only this, and does not know
// whether a worker or a server is on the other end.
//
// Every message is a short list starting with its kind. Text appears only in chat and names.
// From a client: [kind, seq, ...]. From the host: a batch per tick, [[TICK, n, ack], ...].
// Positions are written place, x, y, level, with x and y in 1/256 of a tile.

export { C, S, ACT, NOTE, NPC, NPC_BASE, DIALOG, SHIP_DO, SHIP_STATE, WEAR, WEAR_PLACES, TRIAL_IS, BARK } from './sim/kinds.js';

// Bump when a message changes shape. A client and host that differ refuse each other.
export const PROTOCOL = 8;
