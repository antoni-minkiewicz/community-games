import { readFileSync } from 'node:fs';
import { contentFromDisk, startRawContentFromDisk } from '../src/node-content.js';
import { compileContent } from '../src/sim/content.js';

// The game's content: the map is the land's window.
export const content = await contentFromDisk();

// The old 96 x 96 start map, for the tests that are about it, with its numbered spawns and
// start (test/fixtures/start-spawns.json, as npcs.json and rules.json had them).
const raw = await startRawContentFromDisk();
const spawns = JSON.parse(readFileSync(new URL('./fixtures/start-spawns.json', import.meta.url), 'utf8'));
export const startContent = compileContent({ ...raw, npcs: { ...raw.npcs, spawns }, rules: { ...raw.rules, start: [31, 47] } });
