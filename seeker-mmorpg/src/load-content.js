// Reads the content files with whatever reader the caller has (fetch in a browser, the disk
// in Node) and compiles them for the rules. With readBytes and inflate given, the map is the
// land's strip (src/sim/land/); without them (a test map), it is the text the reader gives
// for TEST_MAP.

import { compileContent } from './sim/content.js';
import { loadLand } from './sim/land/land.js';

export const CONTENT_FILES = ['legend.json', 'items.json', 'skills.json', 'nodes.json', 'rules.json', 'strings.json', 'npcs.json', 'quests.json', 'ships.json', 'classes.json', 'opening.json', 'dialogue.json', 'camps.json'];
export const TEST_MAP = 'test-map.txt';

export async function loadRawContent(read, readBytes = null, inflate = null) {
  const [legend, items, skills, nodes, rules, strings, npcs, quests, ships, classes, opening, dialogue, camps, land] = await Promise.all([
    ...CONTENT_FILES.map(async (f) => JSON.parse(await read(f))),
    readBytes ? loadLand(read, readBytes, inflate) : null,
  ]);
  const map = land ? null : await read(TEST_MAP);
  return { legend, items, skills, nodes, rules, strings, npcs, quests, ships, classes, opening, dialogue, camps, map, land };
}

export async function loadContent(read, readBytes, inflate) {
  return compileContent(await loadRawContent(read, readBytes, inflate));
}
