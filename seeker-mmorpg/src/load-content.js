// Reads the content files with whatever reader the caller has (fetch in a browser, the disk
// in Node) and compiles them for the rules. With readBytes and inflate given, and a land whose
// plan.json has a window, the map is that window of the land (src/sim/land/); otherwise, or
// when plan.json cannot be read, it is maps/start.map.txt (with its marks, maps/start.marks.json).

import { compileContent } from './sim/content.js';
import { loadLand } from './sim/land/land.js';

export const CONTENT_FILES = ['legend.json', 'items.json', 'skills.json', 'nodes.json', 'rules.json', 'strings.json', 'npcs.json', 'quests.json', 'ships.json', 'classes.json', 'opening.json', 'dialogue.json'];

export async function loadRawContent(read, readBytes = null, inflate = null) {
  const wantLand = async () => {
    if (!readBytes) return null;
    const plan = await read('land/plan.json').then(JSON.parse, () => null);
    return plan?.window ? loadLand(read, readBytes, inflate) : null;
  };
  const [legend, items, skills, nodes, rules, strings, npcs, quests, ships, classes, opening, dialogue, land] = await Promise.all([
    ...CONTENT_FILES.map(async (f) => JSON.parse(await read(f))),
    wantLand(),
  ]);
  const map = land ? null : await read('maps/start.map.txt');
  // the old start map's named marks, so content names places as it does on the land
  const marks = land ? null : await read('maps/start.marks.json').then(JSON.parse, () => null);
  return { legend, items, skills, nodes, rules, strings, npcs, quests, ships, classes, opening, dialogue, map, marks, land };
}

export async function loadContent(read, readBytes, inflate) {
  return compileContent(await loadRawContent(read, readBytes, inflate));
}
