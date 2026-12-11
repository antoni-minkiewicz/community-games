// Makes the whole land's skeleton: node tools/land.mjs [--no-previews] [--out dir]
// Reads content/land/plan.json, sketch.txt, pins.json; writes content/land/world/ and
// coloured pictures to tools/out/. The same inputs always give the same bytes.
// --out dir writes the world files to dir instead (the tests use it).
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLand, writeLand } from './land/build.js';
import { writePreviews } from './land/preview.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const t0 = Date.now();
const log = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${m}`);
const built = buildLand(root, log);
const at = process.argv.indexOf('--out');
const out = at > 0 ? resolve(process.argv[at + 1]) : undefined;
writeLand(built, root, out);
log(`wrote ${out || 'content/land/world/'}`);
if (!process.argv.includes('--no-previews')) { writePreviews(built, root); log('wrote tools/out/'); }
for (const s of built.sites) {
  const i = Math.floor(s.y / 16) * built.land.N + Math.floor(s.x / 16);
  console.log(`  ${s.name.padEnd(11)} ${s.x}, ${s.y}  region ${s.region}  ${Math.round(built.land.h[i])} m  ${built.plan.groundNames[built.land.ground[i]]}`);
}
for (const r of built.lines.roads) {
  let len = 0;
  for (let i = 1; i < r.pts.length; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
  console.log(`  ${r.name}: ${Math.round(len)} tiles, ${(len / 3 / 60).toFixed(1)} min on foot`);
}
for (const p of built.problems) console.log('PROBLEM: ' + p);
if (built.problems.length) process.exitCode = 1;
