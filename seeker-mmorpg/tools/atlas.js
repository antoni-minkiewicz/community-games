// The atlas: the whole land from content/land/world/, to look at while shaping it.
// Open http://localhost:8150/tools/atlas.html after `node tools/serve.mjs`.
//
// The hook for later: setChunkView(fn). When set, a click on the map calls
// fn(land, cx, cy) for that chunk (32 x 32 tiles) and shows what it returns in the chunk
// panel: a canvas (drawn large, pixel for pixel) or text. startAtlas sets it to the tiles
// src/sim/land/chunk.js makes (atlas-chunks.js); until those are loaded the panel shows the
// fields under the chunk. `land` is what loadLand() returns.

import { decodePng, inflateBrowser } from '../src/sim/land/png.js';
import { COLOURS, HEIGHT, ramp, shade } from './land/colours.js';
import { chunkView as tileView } from './atlas-chunks.js';

const CHUNK = 32;
let chunkView = null;
export function setChunkView(fn) { chunkView = fn; }

// Everything the tool wrote, read the way the game will read it.
export async function loadLand(base = '../content/land/') {
  const json = async (f) => (await fetch(base + f)).json();
  const png = async (f) => decodePng(new Uint8Array(await (await fetch(base + 'world/' + f)).arrayBuffer()), inflateBrowser);
  const [plan, fields, sites, lines, height, ground, region, wet, heat, fog] = await Promise.all([
    json('plan.json'), json('world/fields.json'), json('world/sites.json'), json('world/lines.json'),
    png('height.png'), png('ground.png'), png('region.png'), png('wet.png'), png('heat.png'), png('fog.png'),
  ]);
  const N = fields.size, h = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) h[i] = height.data[i] / 16 - 512;
  return { plan, fields, sites, lines, N, cell: fields.cell, h,
    ground: ground.data, region: region.data, wet: wet.data, heat: heat.data, fog: fog.data };
}

const REGION = [[40, 44, 48], [196, 150, 96], [176, 80, 56], [140, 156, 184], [120, 160, 120], [160, 120, 170]];
const RANK = { 1: '#f4e2a0', 2: '#f0d070', 3: '#e8b860', 4: '#c8a070', 5: '#b09070' };

// One picture per base layer, a pixel a cell, made when first asked for.
function picture(land, name) {
  const { N, h } = land, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  const grey = (f, tint) => (i) => tint.map((t) => t * f[i] / 255);
  const fn = {
    height: (i) => ramp(h[i], HEIGHT).map((v) => v * (h[i] < 0 ? 1 : shade(h, N, i))),
    ground: (i) => COLOURS[land.fields.ground[land.ground[i]]].map((v) => v * (h[i] < 0 ? 1 : shade(h, N, i))),
    heat: grey(land.heat, [255, 140, 60]),
    wet: grey(land.wet, [120, 180, 255]),
    fog: grey(land.fog, [235, 238, 240]),
    region: (i) => (REGION[land.region[i]] || REGION[0]).map((v) => v * (h[i] < 0 ? 0.5 : shade(h, N, i))),
  }[name];
  for (let i = 0; i < N * N; i++) {
    const [r, gg, b] = fn(i);
    d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export async function startAtlas(canvas) {
  const land = await loadLand();
  tileView().then(setChunkView, (e) => console.warn('no tile view:', e.message));
  const { N, cell: T, plan, lines, sites } = land, size = N * T;
  const ctx = canvas.getContext('2d');
  const pics = {};
  const readout = document.getElementById('readout');
  const panel = document.getElementById('chunk');
  // view: the land tile at the screen's top-left, and screen pixels per tile
  const view = { x: 0, y: 0, k: 1 };
  let base = 'height', over = new Set(), mouse = null;

  const fit = () => {
    canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio;
    view.k = Math.min(canvas.width, canvas.height) / size;
    view.x = -(canvas.width / view.k - size) / 2; view.y = -(canvas.height / view.k - size) / 2;
  };
  const sx = (x) => (x - view.x) * view.k, sy = (y) => (y - view.y) * view.k;

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    pics[base] ||= picture(land, base);
    ctx.imageSmoothingEnabled = view.k * T < 2;
    ctx.drawImage(pics[base], sx(0), sy(0), size * view.k, size * view.k);
    const line = (pts, colour, w) => {
      ctx.strokeStyle = colour; ctx.lineWidth = Math.max(w * view.k, 1); ctx.beginPath();
      pts.forEach(([x, y], n) => (n ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
      ctx.stroke();
    };
    const rect = (r, colour, dash = []) => { ctx.setLineDash(dash); ctx.strokeStyle = colour; ctx.lineWidth = 1.5; ctx.strokeRect(sx(r.x), sy(r.y), r.w * view.k, r.h * view.k); ctx.setLineDash([]); };
    ctx.lineJoin = ctx.lineCap = 'round';
    if (over.has('chunks') && view.k * CHUNK >= 6) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath();
      const x0 = Math.max(0, Math.floor(view.x / CHUNK)), y0 = Math.max(0, Math.floor(view.y / CHUNK));
      const x1 = Math.min(size / CHUNK, Math.ceil((view.x + canvas.width / view.k) / CHUNK));
      const y1 = Math.min(size / CHUNK, Math.ceil((view.y + canvas.height / view.k) / CHUNK));
      for (let x = x0; x <= x1; x++) { ctx.moveTo(sx(x * CHUNK), sy(y0 * CHUNK)); ctx.lineTo(sx(x * CHUNK), sy(y1 * CHUNK)); }
      for (let y = y0; y <= y1; y++) { ctx.moveTo(sx(x0 * CHUNK), sy(y * CHUNK)); ctx.lineTo(sx(x1 * CHUNK), sy(y * CHUNK)); }
      ctx.stroke();
    }
    if (over.has('rivers')) for (const r of lines.rivers) line(r.pts, r.name ? '#8cc8f0' : '#5a9ac8', r.w);
    if (over.has('scar')) {
      line(lines.scar.pts, 'rgba(20,12,10,0.9)', lines.scar.w);
      for (const u of lines.hulls) {
        const a = (u.dir * Math.PI) / 180, dx = (Math.cos(a) * u.len) / 2, dy = (Math.sin(a) * u.len) / 2;
        line([[u.x - dx, u.y - dy], [u.x + dx, u.y + dy]], '#d8dce4', 8);
      }
    }
    if (over.has('roads')) for (const r of lines.roads) line(r.pts, RANK[r.rank] || '#fff', r.w);
    if (over.has('outline')) {
      for (const g of plan.regions) rect(g, 'rgba(220,220,220,0.45)', [4, 4]);
      rect(plan.strip, '#ffffff');
      rect(plan.window, '#ff58c8');
    }
    if (over.has('sites')) {
      ctx.font = `${12 * devicePixelRatio}px Georgia, serif`; ctx.textBaseline = 'middle';
      for (const s of sites) {
        ctx.fillStyle = '#ff4030'; ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 3.5 * devicePixelRatio, 0, 7); ctx.fill();
        if (view.k * size > 1500) {
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.fillStyle = '#f4f0e8';
          ctx.strokeText(s.name, sx(s.x) + 7 * devicePixelRatio, sy(s.y)); ctx.fillText(s.name, sx(s.x) + 7 * devicePixelRatio, sy(s.y));
        }
      }
    }
    if (mouse) read(mouse);
  }

  // what is under the pointer
  function read([px, py]) {
    const x = Math.floor(view.x + px / view.k), y = Math.floor(view.y + py / view.k);
    if (x < 0 || y < 0 || x >= size || y >= size) { readout.textContent = 'off the land'; return; }
    const i = Math.floor(y / T) * N + Math.floor(x / T);
    readout.textContent = [
      `tile   ${x}, ${y}`, `cell   ${Math.floor(x / T)}, ${Math.floor(y / T)}   chunk ${Math.floor(x / CHUNK)}, ${Math.floor(y / CHUNK)}`,
      `height ${land.h[i].toFixed(1)} m`, `ground ${land.fields.ground[land.ground[i]]}`,
      `region ${land.fields.regions[land.region[i]] || 'none'}`,
      `wet ${land.wet[i]}   heat ${land.heat[i]}   fog ${land.fog[i]}`,
    ].join('\n');
  }

  function showChunk(cx, cy) {
    panel.style.display = 'block';
    panel.querySelector('h2').textContent = `chunk ${cx}, ${cy}  (tiles ${cx * CHUNK}, ${cy * CHUNK})`;
    const body = panel.querySelector('.body');
    body.textContent = '';
    if (chunkView) {
      const out = chunkView(land, cx, cy);
      if (out instanceof HTMLCanvasElement) body.append(out); else body.textContent = String(out);
      return;
    }
    const cells = new Set();
    for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y += T) for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x += T) {
      const i = Math.floor(y / T) * N + Math.floor(x / T);
      cells.add(`${land.fields.ground[land.ground[i]]}, ${Math.round(land.h[i])} m`);
    }
    body.textContent = [...cells].join('; ') + '. The tiles are still loading.';
  }

  // input
  const at = (e) => [e.clientX * devicePixelRatio, e.clientY * devicePixelRatio];
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { p: at(e), x: view.x, y: view.y, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    mouse = at(e);
    if (drag) {
      const dx = mouse[0] - drag.p[0], dy = mouse[1] - drag.p[1];
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      view.x = drag.x - dx / view.k; view.y = drag.y - dy / view.k; draw();
    } else read(mouse);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved) {
      const [px, py] = at(e), x = view.x + px / view.k, y = view.y + py / view.k;
      if (x >= 0 && y >= 0 && x < size && y < size) showChunk(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
    }
    drag = null;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [px, py] = at(e), x = view.x + px / view.k, y = view.y + py / view.k;
    view.k = Math.min(64, Math.max(0.02, view.k * Math.exp(-e.deltaY * 0.0015)));
    view.x = x - px / view.k; view.y = y - py / view.k; draw();
  }, { passive: false });
  const sync = () => {
    base = document.querySelector('input[name=base]:checked').value;
    over = new Set([...document.querySelectorAll('input[name=over]:checked')].map((i) => i.value));
    draw();
  };
  document.querySelectorAll('#layers input').forEach((i) => i.addEventListener('change', sync));
  addEventListener('resize', () => { fit(); draw(); });
  fit(); sync();
  readout.textContent = 'point at the land';
  globalThis.atlas = { land, view, draw, showChunk };
  return globalThis.atlas;
}
