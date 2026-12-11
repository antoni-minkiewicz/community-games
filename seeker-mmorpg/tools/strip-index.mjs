// The strip's index: every gatherable node and creature home in plan.json's strip, worked out
// by the chunk function, written to content/land/world/strip.json. The game numbers nodes
// and creatures from it (src/sim/land/landmap.js). Run it after anything the chunks are made
// from changes (the land tool, the stamps, growth.json, ranges.json, the legend):
//   node tools/strip-index.mjs
import { writeFile } from 'node:fs/promises';
import { landFromDisk, readContentFile } from '../src/node-content.js';
import { chunkAndHomes } from '../src/sim/land/chunk.js';
import { makeStripIndex } from '../src/sim/land/landmap.js';

const t0 = performance.now();
const land = await landFromDisk();
const legend = JSON.parse(await readContentFile('legend.json'));
const kinds = new Set(Object.entries(land.ranges).filter(([n]) => !n.startsWith('_')).map(([, r]) => r.kind));
const rules = JSON.parse(await readContentFile('rules.json'));
const { index, dropped, open, reached, walks } = makeStripIndex(land, legend, land.plan.strip, kinds, chunkAndHomes, land.marks[rules.start]);
// one node or home a line, so a change reads well in a diff
const text = `{"key":${JSON.stringify(index.key)},\n"nodes":[\n${index.nodes.map((n) => JSON.stringify(n)).join(',\n')}\n],\n"homes":[\n${index.homes.map((n) => JSON.stringify(n)).join(',\n')}\n]}\n`;
await writeFile(new URL('../content/land/world/strip.json', import.meta.url), text);
const by = {};
for (const [k] of index.homes) by[k] = (by[k] || 0) + 1;
console.log(`${index.nodes.length} nodes, homes ${JSON.stringify(by)} (${dropped} more out of reach), in ${Math.round(performance.now() - t0)} ms`);
console.log(`from ${rules.start}: ${reached} of ${open} open tiles can be walked to (${((100 * reached) / open).toFixed(1)}%)`);
// the walk to each mark, in tiles and in the game's minutes (rules.speed is 1/256 tiles a tick
// of 250 ms; the shortest walk four ways is a little longer than one that cuts corners)
const perSecond = (rules.speed / 256) * 4;
for (const [m, d] of Object.entries(walks).sort((a, b) => a[1] - b[1])) console.log(`  ${m.padEnd(18)} ${d < 0 ? 'cannot be walked to' : `${d} tiles, ${(d / perSecond / 60).toFixed(1)} min`}`);
