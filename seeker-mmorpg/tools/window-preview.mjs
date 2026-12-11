// The playable window drawn as a picture: node tools/window-preview.mjs [scale] [x y w h]
// Writes tools/out/window.png, one tile to scale x scale pixels in the legend's colours.
// Plants and things in their own colour, marks as white crosses, creature homes as dots
// (hare pale, marten amber, others red). Give a land rectangle to draw that in place of the
// window from plan.json.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { encodePng } from '../src/sim/land/png.js';
import { buildWindow } from '../src/sim/land/window.js';
import { landFromDisk, startRawContentFromDisk } from '../src/node-content.js';
import { PAL } from '../src/client/gfx/palette.js';

const args = process.argv.slice(2).map(Number);
const k = args[0] || 2;
const t0 = performance.now();
const land = await landFromDisk();
const raw = await startRawContentFromDisk();
const legend = raw.legend;
const rect = args.length >= 5 ? { x: args[1], y: args[2], w: args[3], h: args[4] } : land.plan.window;
const t1 = performance.now();
const map = buildWindow(land, legend, Object.fromEntries(Object.keys(raw.nodes).map((n, i) => [n, i + 1])), rect, Object.keys(raw.npcs.kinds));
const t2 = performance.now();

const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const colour = {};
for (const [c, d] of Object.entries(legend.chars)) {
  const p = d.prop && legend.props[d.prop];
  let col = rgb(PAL[(p && p.color) || legend.tiles[d.tile].color] ?? 0x808080);
  if (d.node) col = rgb(PAL.berry);
  if (c === '#') col = col.map((v) => v * 0.7);
  if (c === '~') col = rgb(0x2c3e5a);
  colour[c.charCodeAt(0)] = col;
}
const W = map.w * k, H = map.h * k, px = new Uint8Array(W * H * 3);
const put = (x, y, [r, g, b]) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 3; px[o] = r; px[o + 1] = g; px[o + 2] = b; };
for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
  const c = colour[map.chars[y].charCodeAt(x)];
  for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) put(x * k + dx, y * k + dy, c);
}
const HOME = { hare: [230, 220, 200], marten: [240, 170, 40] };
for (const o of map.homes) for (let d = -1; d <= k; d++) { put(o.x * k + d, o.y * k, HOME[o.kind] || [255, 60, 40]); put(o.x * k, o.y * k + d, HOME[o.kind] || [255, 60, 40]); }
for (const [, [x, y]] of Object.entries(map.marks)) for (let d = -2 * k; d <= 2 * k; d++) { put(x * k + d, y * k, [255, 255, 255]); put(x * k, y * k + d, [255, 255, 255]); }
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL('./out/window.png', import.meta.url), encodePng({ w: W, h: H, depth: 8, channels: 3, data: px }, deflateSync));
const count = {};
for (const o of map.homes) count[o.kind] = (count[o.kind] || 0) + 1;
console.log(`land ${(t1 - t0).toFixed(0)} ms, window ${(t2 - t1).toFixed(0)} ms; ${map.w} x ${map.h} at ${rect.x}, ${rect.y}`);
console.log('homes', JSON.stringify(count), 'marks', Object.keys(map.marks).length, 'nodes', map.nodes.x.length);
console.log('wrote tools/out/window.png');
