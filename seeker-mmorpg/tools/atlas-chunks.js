// The atlas's chunk panel: a click on the land draws that chunk as makeChunk makes it, one
// pixel a tile (drawn large), in the legend's colours. Plants in their own colour, shrubs
// pale blue, cliffs darker. The panel's title says how long the chunk took.

import { loadLand } from '../src/sim/land/land.js';
import { makeChunk, CHUNK } from '../src/sim/land/chunk.js';
import { inflateBrowser } from '../src/sim/land/png.js';
import { PAL } from '../src/client/gfx/palette.js';

export async function chunkView(base = '../content/') {
  const get = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error('could not load ' + f); return r; };
  const read = async (f) => (await get(f)).text();
  const readBytes = async (f) => new Uint8Array(await (await get(f)).arrayBuffer());
  const [land, legend] = await Promise.all([loadLand(read, readBytes, inflateBrowser), read('legend.json').then(JSON.parse)]);
  const colour = new Array(128).fill([255, 0, 255]);
  for (const [c, d] of Object.entries(legend.chars)) {
    const p = d.prop && legend.props[d.prop];
    const hex = d.node ? PAL.berry : c === '~' ? 0x2c3e5a : PAL[(p && p.color) || legend.tiles[d.tile].color] ?? 0x808080;
    const k = c === '#' ? 0.7 : 1;
    colour[c.charCodeAt(0)] = [((hex >> 16) & 255) * k, ((hex >> 8) & 255) * k, (hex & 255) * k];
  }
  return (_, cx, cy) => {
    const t0 = performance.now();
    const ch = makeChunk(land, legend, cx, cy);
    const ms = performance.now() - t0;
    const c = document.createElement('canvas');
    c.width = c.height = CHUNK;
    const g = c.getContext('2d'), img = g.createImageData(CHUNK, CHUNK);
    for (let i = 0; i < CHUNK * CHUNK; i++) {
      const [r, gg, b] = colour[ch[i]];
      img.data.set([r, gg, b, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    c.title = `made in ${ms.toFixed(2)} ms`;
    document.querySelector('#chunk h2').textContent += `, made in ${ms.toFixed(2)} ms`;
    return c;
  };
}
