// The maps: the small one in the corner, which follows you, and the large one (M, or a click
// on the small one), which lies over the world almost to its edges, as a traveller's chart
// would. Both are drawn in the world's pixel: one pixel of either is one --u on screen, and the
// ground is baked once per zoom (tiles of 1 to 8 pixels), shaded by the lie of the land, with
// the trees, stones and shrubs as small shapes. Over it: you, the people, the creatures, and
// the quest trail (trail.js), with the followed quest in gold and an arrow at the small map's
// edge when it is out of sight. On the large map a click sets your own mark, which the arrow
// then follows; a click on a quest's place follows that quest.
//
// update(state) each frame with { x, y, yaw, ents, quests, tracked, givers, mark }:
//   quests: [{ q, name, goal, target, done }]   tracked: a quest, or -1 for your mark
//   givers: [{ x, y }] who has a quest for you    mark: [x, y] or null

import { PAL, css } from './gfx/palette.js';

const DARK = '#04060a', GOLD = '#b9a87b', GOLD_HI = '#e6d6a6', GLOW = '#91cbde', GLOW2 = '#d6edf5';
const MINI = 60; // the small map's pixels a side
const MINI_ZOOM = [1, 2, 3, 4]; // pixels a tile
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// A triangle filled pixel by pixel (no soft edges): a pixel is in if its middle is.
function tri(g, p, color) {
  const [a, b, c] = p;
  const x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0]));
  const y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
  const side = (p1, p2, x, y) => (p2[0] - p1[0]) * (y - p1[1]) - (p2[1] - p1[1]) * (x - p1[0]);
  g.fillStyle = color;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s1 = side(a, b, x + 0.5, y + 0.5), s2 = side(b, c, x + 0.5, y + 0.5), s3 = side(c, a, x + 0.5, y + 0.5);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) g.fillRect(x, y, 1, 1);
  }
}
// An arrow at (x, y) pointing along angle (radians, 0 is up the screen), `size` pixels long.
function arrow(g, x, y, angle, size, color, edge = DARK) {
  const pts = (s) => {
    const f = [Math.sin(angle), -Math.cos(angle)], r = [-f[1], f[0]];
    return [[x + f[0] * s, y + f[1] * s], [x - f[0] * s * 0.7 + r[0] * s * 0.75, y - f[1] * s * 0.7 + r[1] * s * 0.75], [x - f[0] * s * 0.7 - r[0] * s * 0.75, y - f[1] * s * 0.7 - r[1] * s * 0.75]];
  };
  tri(g, pts(size + 1.2), edge);
  tri(g, pts(size), color);
}
// The quest arrow beside the followed quest: a 9 x 9 picture, pointing along angle.
export function arrowIcon(c, angle, color = GOLD_HI) {
  c.width = 9; c.height = 9;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 9, 9);
  arrow(g, 4.5, 4.5, angle, 3.2, color);
}

export function createAtlas({ content, heightAt, words, onTrack, onMark, onOpen }) {
  const $ = (id) => document.getElementById(id);
  const map = content.map, W = map.w, H = map.h;
  const legend = content.raw.legend;
  let state = { x: W / 2, y: H / 2, yaw: 0, ents: [], quests: [], tracked: -1, givers: [], mark: null };

  // ---------------------------------------------------------------- the ground, baked
  const heights = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) heights[y * W + x] = heightAt(x + 0.5, y + 0.5);
  const hAt = (x, y) => heights[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
  const rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255];
  const tileRgb = map.tileNames.map((n) => rgb(PAL[legend.tiles[n]?.color] ?? 0x808080));
  const propName = (i) => map.propNames[map.prop[i]] || '';
  const nodeIsDebris = (n) => content.nodeKinds[map.nodes.kind[n]].id !== 'shrub';
  const bakes = new Map();
  function bake(k) {
    if (bakes.has(k)) return bakes.get(k);
    const c = document.createElement('canvas');
    c.width = W * k; c.height = H * k;
    const g = c.getContext('2d'), img = g.createImageData(W * k, H * k), d = img.data;
    const put = (px, py, [r, gg, b], f = 1) => {
      if (px < 0 || py < 0 || px >= W * k || py >= H * k) return;
      const o = (py * W * k + px) * 4;
      // the Codex's muted look: a little toward the night, a little greyer
      const l = (r + gg + b) / 3;
      d[o] = (r * 0.75 + l * 0.25) * 0.72 * f; d[o + 1] = (gg * 0.75 + l * 0.25) * 0.72 * f; d[o + 2] = (b * 0.75 + l * 0.25) * 0.76 * f; d[o + 3] = 255;
    };
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const i = ty * W + tx, base = tileRgb[map.tile[i]];
      // light from the north west: a slope facing it is brighter
      const slope = (hAt(tx - 1, ty - 1) - hAt(tx + 1, ty + 1)) * 0.06;
      const lit = Math.max(0.55, Math.min(1.35, 1 + slope));
      const water = map.tileNames[map.tile[i]] === 'water' || map.tileNames[map.tile[i]] === 'shallows';
      for (let j = 0; j < k; j++) for (let a = 0; a < k; a++) {
        const px = tx * k + a, py = ty * k + j, n = hash(px, py);
        let f = lit * (0.94 + n * 0.12);
        if (water && k >= 2 && hash(px >> 1, py) < 0.05) f *= 1.25; // a ripple
        put(px, py, base, f);
      }
    }
    // what stands on the ground, over it
    const disc = (cx, cy, r, color, f = 1) => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) put(x, y, color, f * (0.95 + hash(x, y) * 0.1));
      }
    };
    for (let i = 0; i < W * H; i++) {
      const p = propName(i);
      if (!p) continue;
      const cx = (i % W + 0.5) * k, cy = (Math.floor(i / W) + 0.5) * k;
      if (p === 'pine') {
        const r = Math.max(0.6, k * 0.55);
        if (k >= 3) disc(cx + 1, cy + 1, r, rgb(PAL.stone0), 1); // its shadow
        disc(cx, cy, r, rgb(PAL.moss2), 0.85);
        if (k >= 3) put(Math.floor(cx - r / 2), Math.floor(cy - r / 2), rgb(PAL.moss6), 0.9);
      } else if (p === 'boulder') disc(cx, cy, Math.max(0.6, k * 0.4), rgb(PAL.stone4), 1.1);
      else if (p === 'fire') disc(cx, cy, Math.max(0.6, k * 0.3), rgb(PAL.ember), 1.5);
      else disc(cx, cy, Math.max(0.6, k * 0.38), rgb(PAL.stone2), 1.2);
    }
    for (let n = 0; n < map.nodes.x.length; n++) {
      const cx = (map.nodes.x[n] + 0.5) * k, cy = (map.nodes.y[n] + 0.5) * k;
      disc(cx, cy, Math.max(0.6, k * 0.3), rgb(nodeIsDebris(n) ? PAL.stone5 : PAL.berry), 1.25);
    }
    g.putImageData(img, 0, 0);
    bakes.set(k, c);
    return c;
  }

  // ---------------------------------------------------------------- drawing, in pixels
  // small pictures: '#' the dark edge, 'o' the colour, '.' nothing
  const DIAMOND = ['...#...', '..#o#..', '.#ooo#.', '#ooooo#', '.#ooo#.', '..#o#..', '...#...'];
  const BANG = ['###', '#o#', '#o#', '#o#', '###', '#o#', '###'];
  const PIN = ['.#####.', '#ooooo#', '#ooooo#', '.#ooo#.', '..#o#..', '...#...'];
  function sprite(g, rows, x, y, fill, edge = DARK) {
    const x0 = Math.round(x) - (rows[0].length >> 1), y0 = Math.round(y) - (rows.length >> 1);
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      g.fillStyle = ch === 'o' ? fill : edge;
      g.fillRect(x0 + i, y0 + j, 1, 1);
    }));
  }
  // A quest's ground: its areas as one shape, a dither of gold inside a dotted edge, as a
  // surveyor would hatch it. circles: [[x, y, r], ...] in the view's pixels.
  function area(g, circles, bright) {
    if (!circles.length) return;
    const x0 = Math.floor(Math.min(...circles.map((c) => c[0] - c[2]))) - 1, x1 = Math.ceil(Math.max(...circles.map((c) => c[0] + c[2]))) + 1;
    const y0 = Math.floor(Math.min(...circles.map((c) => c[1] - c[2]))) - 1, y1 = Math.ceil(Math.max(...circles.map((c) => c[1] + c[2]))) + 1;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, inside = new Uint8Array(w * h);
    for (const [cx, cy, r] of circles) {
      for (let y = Math.max(y0, Math.floor(cy - r)); y <= Math.min(y1, cy + r); y++) for (let x = Math.max(x0, Math.floor(cx - r)); x <= Math.min(x1, cx + r); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) inside[(y - y0) * w + (x - x0)] = 1;
      }
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : inside[y * w + x]);
    const edge = bright ? GOLD_HI : GOLD, fill = bright ? 'rgba(230,214,166,0.55)' : 'rgba(185,168,123,0.35)';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!inside[y * w + x]) continue;
      const X = x + x0, Y = y + y0;
      const rim = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      if (rim) { if ((X + Y) % 2 === 0) { g.fillStyle = edge; g.fillRect(X, Y, 1, 1); } }
      else if ((X + Y) % 2 === 0 && Y % 2 === 0) { g.fillStyle = fill; g.fillRect(X, Y, 1, 1); }
    }
  }
  const entColor = (e) => {
    const k = e.npc ? content.npcKinds[e.npc.kind] : null;
    return !k ? css(PAL.moss7) : k.talk ? '#d8c58f' : k.hit ? (k.aggro ? '#e0623a' : '#d9a07a') : '#c4ced4';
  };
  const trackedTarget = () => (state.tracked === -1 ? (state.mark && { kind: 'spot', x: state.mark[0], y: state.mark[1], name: words.mark }) : state.quests.find((q) => q.q === state.tracked)?.target) || null;

  // Everything over the ground, for a view where tile (x, y) is at (ox + x * k, oy + y * k).
  function overlay(g, ox, oy, k, big) {
    const at = (x, y) => [ox + x * k, oy + y * k];
    const tracked = trackedTarget();
    // the quest areas, the followed one last and brighter
    const qs = state.quests.filter((q) => q.target?.areas && !q.done);
    const circles = (t) => t.areas.map((a) => [...at(a.x, a.y), a.r * k]);
    for (const q of qs) if (q.target !== tracked && big) area(g, circles(q.target), false);
    if (tracked?.areas) area(g, circles(tracked), true);
    // people and creatures
    for (const e of state.ents) {
      if (e.downAt) continue;
      const [x, y] = at(e.rx, e.ry), s = big ? 1 : 0;
      g.fillStyle = DARK; g.fillRect(Math.round(x) - 1 - s, Math.round(y) - 1 - s, 3 + s * 2, 3 + s * 2);
      g.fillStyle = entColor(e); g.fillRect(Math.round(x) - s, Math.round(y) - s, 1 + s * 2, 1 + s * 2);
    }
    // who has a quest for you
    for (const gv of state.givers) { const [x, y] = at(gv.x, gv.y); sprite(g, BANG, x, y - 5, GOLD_HI); }
    // the other quests' people and spots, then the followed one, which blinks slowly
    for (const q of state.quests) {
      const t = q.target;
      if (!t || t === tracked || t.areas || q.done) continue;
      const [x, y] = at(t.x, t.y); sprite(g, DIAMOND, x, y, GOLD);
    }
    if (state.mark) { const [x, y] = at(state.mark[0], state.mark[1]); sprite(g, PIN, x, y - 2, tracked?.name === words.mark ? GLOW2 : GLOW); }
    if (tracked && !tracked.areas && tracked.name !== words.mark) {
      const [x, y] = at(tracked.x, tracked.y);
      sprite(g, DIAMOND, x, y, Math.floor(performance.now() / 500) % 2 ? GOLD_HI : GOLD);
    }
    // you, last
    const [x, y] = at(state.x, state.y);
    arrow(g, x, y, -state.yaw, big ? 4 : 3, '#ffffff');
  }

  // ---------------------------------------------------------------- the small map
  const mini = $('mini'), mg = mini.getContext('2d');
  mini.width = MINI; mini.height = MINI;
  let zoomI = Number(localStorage.getItem('seeker-mmorpg-minizoom') ?? 1);
  if (!(zoomI >= 0 && zoomI < MINI_ZOOM.length)) zoomI = 1;
  const zoomMini = (d) => {
    zoomI = Math.max(0, Math.min(MINI_ZOOM.length - 1, zoomI + d));
    localStorage.setItem('seeker-mmorpg-minizoom', zoomI);
    drawMini();
  };
  function drawMini() {
    const k = MINI_ZOOM[zoomI], g = mg;
    g.imageSmoothingEnabled = false;
    g.fillStyle = DARK; g.fillRect(0, 0, MINI, MINI);
    const ox = Math.round(MINI / 2 - state.x * k), oy = Math.round(MINI / 2 - state.y * k);
    g.drawImage(bake(k), ox, oy);
    overlay(g, ox, oy, k, false);
    // the followed place, when it is out of sight: an arrow at the edge, pointing to it
    const t = trackedTarget();
    if (t) {
      const dx = (t.x - state.x) * k, dy = (t.y - state.y) * k, edge = MINI / 2 - 5;
      if (Math.abs(dx) > edge || Math.abs(dy) > edge) {
        const s = edge / Math.max(Math.abs(dx), Math.abs(dy));
        arrow(g, MINI / 2 + dx * s, MINI / 2 + dy * s, Math.atan2(dx, -dy), 3, t.name === words.mark ? GLOW2 : GOLD_HI);
      }
    }
  }
  mini.addEventListener('click', () => open());
  mini.addEventListener('wheel', (e) => { e.preventDefault(); zoomMini(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  $('miniIn').onclick = (e) => { e.stopPropagation(); zoomMini(1); };
  $('miniOut').onclick = (e) => { e.stopPropagation(); zoomMini(-1); };
  $('miniKey').hidden = !!words.touch; $('miniWord').textContent = words.map;
  $('miniOpen').onclick = () => open();

  // ---------------------------------------------------------------- the large map
  const box = $('atlas'), big = $('atlasMap'), bg = big.getContext('2d'), wrap = $('atlasWrap'), tags = $('atlasTags'), side = $('atlasQuests');
  $('atlasTitle').textContent = words.map; $('atlasPlace').textContent = words.place;
  $('atlasClose').textContent = words.close;
  $('atlasQuestsTitle').textContent = words.quests;
  // the legend, each with its own small picture
  const LEGEND = {
    you: (g) => arrow(g, 4.5, 4.5, 0, 3, '#ffffff'),
    people: (g) => dot(g, '#d8c58f'), beast: (g) => dot(g, '#d9a07a'), foe: (g) => dot(g, '#e0623a'),
    giver: (g) => sprite(g, BANG, 4.5, 4.5, GOLD_HI), goal: (g) => sprite(g, DIAMOND, 4.5, 4.5, GOLD_HI),
    area: (g) => area(g, [[4.5, 4.5, 4.5]], true), mark: (g) => sprite(g, PIN, 4.5, 4.5, GLOW2),
  };
  function dot(g, c) { g.fillStyle = DARK; g.fillRect(2, 2, 5, 5); g.fillStyle = c; g.fillRect(3, 3, 3, 3); }
  $('atlasLegend').replaceChildren(...(words.legend || []).flatMap(([id, text]) => {
    const c = document.createElement('canvas'); c.width = 9; c.height = 9;
    LEGEND[id]?.(c.getContext('2d'));
    const t = document.createElement('span'); t.textContent = text;
    return [c, t];
  }));
  let view = { x: W / 2, y: H / 2, k: 3 }, fit = 3, isOpen = false, drag = null, hover = null;
  const unit = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 3;
  function size() {
    const u = unit();
    big.width = Math.max(40, Math.floor(wrap.clientWidth / u)); big.height = Math.max(40, Math.floor(wrap.clientHeight / u));
    big.style.width = big.width * u + 'px'; big.style.height = big.height * u + 'px';
    fit = Math.max(1, Math.floor(Math.min(big.width / W, big.height / H)));
  }
  function open() {
    if (isOpen) return;
    isOpen = true; box.hidden = false;
    size();
    view = { x: state.x, y: state.y, k: Math.min(8, fit + 1) };
    clampView(); drawBig(); drawSide();
    onOpen?.(true);
  }
  function close() { if (!isOpen) return false; isOpen = false; box.hidden = true; onOpen?.(false); return true; }
  const toggle = () => (isOpen ? close() : open());
  function clampView() {
    const hw = big.width / 2 / view.k, hh = big.height / 2 / view.k;
    view.x = hw * 2 >= W ? W / 2 : Math.max(hw, Math.min(W - hw, view.x));
    view.y = hh * 2 >= H ? H / 2 : Math.max(hh, Math.min(H - hh, view.y));
  }
  const origin = () => [Math.round(big.width / 2 - view.x * view.k), Math.round(big.height / 2 - view.y * view.k)];
  function drawBig() {
    if (!isOpen) return;
    const g = bg, k = view.k, [ox, oy] = origin();
    g.imageSmoothingEnabled = false;
    g.fillStyle = DARK; g.fillRect(0, 0, big.width, big.height);
    // the fog past the land's edge, hatched
    g.fillStyle = '#0b0d13';
    for (let y = 0; y < big.height; y += 2) for (let x = (y >> 1) % 2 * 2; x < big.width; x += 4) g.fillRect(x, y, 1, 1);
    g.drawImage(bake(k), ox, oy);
    g.strokeStyle = '#29303e'; g.lineWidth = 1; g.strokeRect(ox - 0.5, oy - 0.5, W * k + 1, H * k + 1);
    overlay(g, ox, oy, k, true);
    drawTags(ox, oy, k);
  }
  // Names over the large map, in the interface's pixel font: the people, the followed place.
  function drawTags(ox, oy, k) {
    const u = unit(), list = [];
    const tracked = trackedTarget();
    for (const e of state.ents) {
      const kk = e.npc ? content.npcKinds[e.npc.kind] : null;
      if (e.downAt || !kk?.talk) continue;
      list.push(['npc', e.name, e.rx, e.ry]);
    }
    if (tracked) list.unshift(['goal', tracked.name, tracked.x, tracked.y]);
    if (hover) list.unshift(['hover', hover.name, hover.x, hover.y]);
    const key = list.map((t) => t.join(',')).join('|') + ox + ',' + oy + ',' + k;
    if (tags.dataset.k === key) return;
    tags.dataset.k = key;
    // a name that would lie over one already placed is left out (the hover and the goal first)
    const placed = [], out = [];
    for (const [cls, name, x, y] of list) {
      const cx = ox + x * k, cy = oy + y * k - (cls === 'goal' ? 4 : 2), w = name.length * 3 + 4, h = 12;
      if (placed.some((p) => Math.abs(p[0] - cx) < (p[2] + w) / 2 && Math.abs(p[1] - cy) < h)) continue;
      placed.push([cx, cy, w]);
      const d = document.createElement('div');
      d.className = cls; d.textContent = name;
      d.style.left = cx * u + 'px'; d.style.top = cy * u + 'px';
      out.push(d);
    }
    tags.replaceChildren(...out);
  }
  // The quests beside the map: a click follows one, and shows where it leads.
  function drawSide() {
    const key = state.tracked + '|' + state.quests.map((q) => q.q + q.goal + (q.done ? 'd' : '')).join('|') + (state.mark ? 'm' : '');
    if (side.dataset.k === key) return;
    side.dataset.k = key;
    const rows = state.quests.filter((q) => !q.done).map((q) => {
      const d = document.createElement('button');
      d.className = 'aq' + (q.q === state.tracked ? ' on' : '') + (q.target ? '' : ' nowhere');
      const b = document.createElement('b'); b.textContent = q.name;
      const s = document.createElement('span'); s.textContent = q.goal;
      d.append(b, s);
      d.onclick = () => { onTrack(q.q); if (q.target) { view.x = q.target.x; view.y = q.target.y; clampView(); } drawBig(); drawSide(); };
      return d;
    });
    if (state.mark) {
      const d = document.createElement('button');
      d.className = 'aq mark' + (state.tracked === -1 ? ' on' : '');
      const b = document.createElement('b'); b.textContent = words.mark;
      const s = document.createElement('span'); s.textContent = words.markHelp;
      d.append(b, s);
      d.onclick = () => { onTrack(-1); drawSide(); };
      rows.push(d);
    }
    if (!rows.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = words.noQuests; rows.push(p); }
    side.replaceChildren(...rows);
  }
  const toTile = (e) => {
    const r = big.getBoundingClientRect(), u = r.width / big.width, [ox, oy] = origin();
    return [((e.clientX - r.left) / u - ox) / view.k, ((e.clientY - r.top) / u - oy) / view.k];
  };
  // what is under the pointer, for its name: a person, a creature, a quest's place
  function under([x, y]) {
    const near = 1.6 + 4 / view.k;
    let best = null, bd = near;
    for (const e of state.ents) {
      if (e.downAt) continue;
      const d = Math.hypot(e.rx - x, e.ry - y);
      if (d < bd) { bd = d; best = { name: e.name, x: e.rx, y: e.ry }; }
    }
    if (best) return best;
    for (const q of state.quests) {
      const t = q.target;
      if (!t || q.done) continue;
      if (t.areas) { for (const a of t.areas) if (Math.hypot(a.x - x, a.y - y) < a.r) return { name: t.name, x: a.x, y: a.y - a.r, q: q.q }; }
      else if (Math.hypot(t.x - x, t.y - y) < near) return { name: t.name, x: t.x, y: t.y, q: q.q };
    }
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx >= 0 && ty >= 0 && tx < W && ty < H) {
      const n = map.nodeAt[ty * W + tx];
      if (n >= 0) return { name: words.node(map.nodes.kind[n]), x: tx + 0.5, y: ty + 0.5 };
    }
    return null;
  }
  big.addEventListener('pointerdown', (e) => {
    big.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, button: e.button };
  });
  big.addEventListener('pointermove', (e) => {
    if (drag) {
      const u = big.getBoundingClientRect().width / big.width;
      const dx = (e.clientX - drag.x) / u / view.k, dy = (e.clientY - drag.y) / u / view.k;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
      if (drag.moved) { view.x = drag.vx - dx; view.y = drag.vy - dy; clampView(); drawBig(); }
      return;
    }
    const h = under(toTile(e));
    if ((h?.name || '') !== (hover?.name || '') || h?.x !== hover?.x) { hover = h; drawBig(); }
    big.style.cursor = h?.q !== undefined ? 'pointer' : 'crosshair';
  });
  big.addEventListener('pointerleave', () => { if (hover) { hover = null; drawBig(); } });
  big.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const p = toTile(e);
    if (d.button === 2) { onMark(null); drawBig(); drawSide(); return; }
    const h = under(p);
    if (h?.q !== undefined) { onTrack(h.q); drawBig(); drawSide(); return; }
    if (state.mark && Math.hypot(state.mark[0] - p[0], state.mark[1] - p[1]) < 1.5 + 3 / view.k) onMark(null);
    else if (p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H) onMark([p[0], p[1]]);
    drawBig(); drawSide();
  });
  big.addEventListener('contextmenu', (e) => e.preventDefault());
  big.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = toTile(e), k0 = view.k;
    view.k = Math.max(fit, Math.min(8, view.k + (e.deltaY < 0 ? 1 : -1)));
    if (view.k === k0) return;
    // keep the tile under the pointer where it is
    view.x = p[0] - (p[0] - view.x) * k0 / view.k; view.y = p[1] - (p[1] - view.y) * k0 / view.k;
    clampView(); drawBig();
  }, { passive: false });
  $('atlasClose').onclick = close;
  $('atlasHere').textContent = words.here;
  $('atlasHere').onclick = () => { view.x = state.x; view.y = state.y; clampView(); drawBig(); };
  box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
  window.addEventListener('resize', () => { if (isOpen) { size(); view.k = Math.max(fit, view.k); clampView(); drawBig(); } });
  const keysEl = $('atlasKeys');
  keysEl.replaceChildren(...words.keys.map(([k, w]) => { const s = document.createElement('span'); const c = document.createElement('span'); c.className = 'kc'; c.textContent = k; s.append(c, w); return s; }));

  let frames = 0;
  return {
    update(s) {
      state = s;
      if (frames++ % 6 === 0) drawMini();
      if (isOpen && frames % 2 === 0) { drawBig(); drawSide(); }
    },
    open, close, toggle, drawMini,
    get isOpen() { return isOpen; },
  };
}
