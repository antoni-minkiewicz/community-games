// Every mark of the land, where it lies: node tools/marks.mjs
// Writes content/land/world/marks.json, the hand-over to whoever places the cast: one line per
// mark, by name, with its land tile, the place (stamp) it belongs to, and whether it is inside
// the playable window today. Content names marks, never numbers; this file is for looking up.
import { writeFileSync } from 'node:fs';
import { landFromDisk } from '../src/node-content.js';

const land = await landFromDisk();
const w = land.plan.window;
const place = {};
for (const s of land.placed) for (const m of Object.keys(land.stamps[s.name].marks)) place[m] = s.name;
const lines = Object.keys(land.marks).sort().map((m) => {
  const [x, y] = land.marks[m];
  const inside = x >= w.x && y >= w.y && x < w.x + w.w && y < w.y + w.h;
  return `  ${JSON.stringify(m)}: ${JSON.stringify({ x, y, place: place[m], window: inside })}`;
});
const text = `{\n  "_about": "Every mark of the land in land tiles (x east, y south), made by tools/marks.mjs from the stamps and sites.json. window: inside plan.json's window today.",\n${lines.join(',\n')}\n}\n`;
writeFileSync(new URL('../content/land/world/marks.json', import.meta.url), text);
console.log(`${lines.length} marks, ${lines.filter((l) => l.includes('"window":true')).length} inside the window: content/land/world/marks.json`);
