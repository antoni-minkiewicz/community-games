// Reads the content files with whatever reader the caller has (fetch in a browser, the disk
// in Node) and compiles them for the rules.

import { compileContent } from './sim/content.js';

export const CONTENT_FILES = ['legend.json', 'items.json', 'skills.json', 'nodes.json', 'rules.json', 'strings.json', 'npcs.json', 'quests.json', 'ships.json', 'classes.json', 'opening.json', 'dialogue.json'];

export async function loadRawContent(read) {
  const [legend, items, skills, nodes, rules, strings, npcs, quests, ships, classes, opening, dialogue, map] = await Promise.all([
    ...CONTENT_FILES.map(async (f) => JSON.parse(await read(f))),
    read('maps/start.map.txt'),
  ]);
  return { legend, items, skills, nodes, rules, strings, npcs, quests, ships, classes, opening, dialogue, map };
}

export async function loadContent(read) {
  return compileContent(await loadRawContent(read));
}
