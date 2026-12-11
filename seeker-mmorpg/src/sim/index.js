// The simulation: the rules, with no screen, no network and no clock.
export { compileContent, levelOf } from './content.js';
export { createWorld, hashWorld, copyWorld, chunkKey, chunkKeyAt, chunkOfPlayer } from './world.js';
export { UNIT, SHIFT, HEAD, advance, travel, hits, norm, dist, isqrt, GAVE_UP, RESTING } from './motion.js';
export { step, enterWorld, leaveWorld, standStill, describeChunk, describePlayer, describeWho, describeSelf } from './step.js';
export { newChanges } from './changes.js';
export { toSave, fromSave, packSave, unpackSave, FORMAT } from './save.js';
export { C, S, ACT, GOAL, NOTE, NPC, NPC_BASE, DIALOG, SHIP_DO, SHIP_STATE, TRIAL_IS, BARK } from './kinds.js';
