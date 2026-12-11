// The last minutes of intents, with the save they started from. Replaying that reproduces a
// bug exactly. A debugging tool, not the save.

import { toSave, packSave } from '../sim/index.js';

export function createRecorder({ keepTicks = 2400 } = {}) {
  let base = null; // packed save text the entries start from
  let entries = []; // [tick, intents] and [tick, 'join'|'leave', key, name]
  let since = 0;
  return {
    // Call before the tick's changes are made.
    before(world) {
      if (!base || world.tick - since >= keepTicks) {
        base = packSave(toSave(world));
        since = world.tick;
        entries = [];
      }
    },
    intents(tick, intents) { if (intents.length) entries.push([tick, intents]); },
    event(tick, what, key, name) { entries.push([tick, what, key, name]); },
    dump() { return JSON.stringify({ save: base, entries }); },
  };
}
