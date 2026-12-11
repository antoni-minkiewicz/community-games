// The interface, as ordinary page elements: the backpack (with the skill it serves at its
// head), the talk, short notes from the host, the small map. Text stays sharp and a phone
// gets real buttons. The look is Low Pass's (style.css).

import { levelOf } from '../sim/content.js';
import { PAL, ICON, css } from './gfx/palette.js';

const $ = (id) => document.getElementById(id);

export function createPanels(content, { onDrop, onSay }) {
  const strings = content.raw.strings;
  const n = content.rules.packSlots;
  const pack = new Array(n).fill(null); // [item, amount]
  let chosen = -1;

  // ---------------------------------------------------------------- the backpack
  const icons = content.items.map((it) => {
    if (!it) return null;
    const rows = content.raw.items[it.id].icon || [];
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ICON[ch] !== undefined) { g.fillStyle = css(ICON[ch]); g.fillRect(x, y, 1, 1); } }));
    return c.toDataURL();
  });
  const grid = $('slots');
  const slots = [];
  for (let i = 0; i < n; i++) {
    const b = document.createElement('button');
    b.className = 'slot';
    b.addEventListener('click', () => choose(chosen === i ? -1 : i));
    grid.append(b);
    slots.push(b);
  }
  function drawSlot(i) {
    const b = slots[i], s = pack[i];
    b.classList.toggle('full', !!s);
    b.classList.toggle('chosen', chosen === i && !!s);
    b.style.backgroundImage = s ? `url(${icons[s[0]]})` : '';
    b.textContent = s && s[1] > 1 ? s[1] : '';
    b.title = s ? strings.items[content.items[s[0]].id]?.name || '' : '';
  }
  function choose(i) {
    const was = chosen;
    chosen = i >= 0 && pack[i] ? i : -1;
    if (was >= 0) drawSlot(was);
    if (chosen >= 0) drawSlot(chosen);
    const s = chosen >= 0 ? pack[chosen] : null;
    $('about').hidden = !s;
    if (s) {
      const t = strings.items[content.items[s[0]].id] || {};
      $('aboutName').textContent = (t.name || content.items[s[0]].id) + (s[1] > 1 ? ' × ' + s[1] : '');
      $('aboutText').textContent = t.about || '';
    }
  }
  $('drop').addEventListener('click', () => { if (chosen >= 0) onDrop(chosen); });
  $('packToggle').addEventListener('click', () => document.body.classList.toggle('pack-open'));

  // ---------------------------------------------------------------- the skill
  // Its name and level at the backpack's head, and the way to the next level as ten steps.
  const track = $('skillTrack');
  const steps = Array.from({ length: 10 }, () => track.appendChild(document.createElement('i')));
  const levels = new Map(); // skill -> the level last shown
  function setXp(skill, total) {
    const id = content.skills[skill].id;
    const lvl = levelOf(content.levels, total);
    const a = content.levels[lvl], b = content.levels[lvl + 1] ?? a + 1;
    const name = strings.skills[id]?.name || id;
    $('skillName').textContent = `${name} ${lvl}`;
    const k = Math.floor(Math.max(0, Math.min(1, (total - a) / (b - a))) * 10);
    steps.forEach((el, i) => el.classList.toggle('on', i < k));
    if (levels.has(skill) && lvl > levels.get(skill)) note(`${name} ${lvl}`);
    levels.set(skill, lvl);
  }

  // ---------------------------------------------------------------- notes and talk
  let noteTimer = 0;
  function note(text) {
    const el = $('note');
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => el.classList.remove('on'), 2600);
  }
  const log = $('log'), say = $('say');
  function said(name, text) {
    const p = document.createElement('p');
    const b = document.createElement('b');
    b.textContent = name + ': ';
    p.append(b, text);
    log.append(p);
    while (log.children.length > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  say.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { const t = say.value.trim(); say.value = ''; say.blur(); if (t) onSay(t); }
    else if (e.key === 'Escape') { say.value = ''; say.blur(); }
  });

  // ---------------------------------------------------------------- the small map
  const mini = $('mini');
  const map = content.map;
  mini.width = map.w; mini.height = map.h;
  const mg = mini.getContext('2d');
  const base = mg.createImageData(map.w, map.h);
  for (let i = 0; i < map.w * map.h; i++) {
    const d = content.raw.legend.tiles[map.tileNames[map.tile[i]]];
    let c = PAL[d.color] ?? 0x808080;
    if (map.prop[i]) c = PAL.tundra3;
    if (map.nodeAt[i] >= 0) c = PAL.berry;
    base.data[i * 4] = c >> 16; base.data[i * 4 + 1] = (c >> 8) & 255; base.data[i * 4 + 2] = c & 255; base.data[i * 4 + 3] = 255;
  }
  function drawMini(x, y, yaw, others) {
    mg.putImageData(base, 0, 0);
    mg.fillStyle = css(PAL.moss7);
    for (const e of others) mg.fillRect(Math.floor(e.rx) - 1, Math.floor(e.ry) - 1, 2, 2);
    mg.strokeStyle = '#fff'; mg.lineWidth = 1;
    mg.beginPath(); mg.moveTo(x, y); mg.lineTo(x - Math.sin(yaw) * 5, y - Math.cos(yaw) * 5); mg.stroke();
    mg.fillStyle = '#fff';
    mg.fillRect(Math.floor(x) - 1, Math.floor(y) - 1, 3, 3);
  }

  return {
    setPack(slot, item, amt) { pack[slot] = item ? [item, amt] : null; drawSlot(slot); if (slot === chosen) choose(item ? slot : -1); },
    setXp, note, said, drawMini,
    // the keys, each as a key cap beside its word: [[key, word], ...]
    keys(el, list) { el.replaceChildren(...list.map(([k, w]) => { const s = document.createElement('span'); const c = document.createElement('span'); c.className = 'kc'; c.textContent = k; s.append(c, w); return s; })); },
    focusSay() { say.focus(); },
    // what E would do now, with its key cap (none on a touch screen: the hint is the button)
    hint(text, key) {
      const el = $('hint'), k = (key || '') + '\u0000' + text;
      if (el.dataset.k !== k) {
        el.dataset.k = k;
        el.replaceChildren();
        if (key) { const c = document.createElement('span'); c.className = 'kc'; c.textContent = key; el.append(c); }
        el.append(text);
      }
      el.hidden = !text;
    },
    trouble(text, fatal) { $('troubleText').textContent = text; $('trouble').hidden = false; $('troubleClose').hidden = !!fatal; },
  };
}
