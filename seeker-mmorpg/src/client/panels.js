// The interface, as ordinary page elements: the backpack (with the skill it serves at its
// head), the talk, short notes from the host, the small map. Text stays sharp and a phone
// gets real buttons. The look is Low Pass's (style.css).

import { levelOf } from '../sim/content.js';
import { PAL, ICON, css } from './gfx/palette.js';

const $ = (id) => document.getElementById(id);

export function createPanels(content, { onDrop, onSay, onEat }) {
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
      $('eat').hidden = !content.items[s[0]].heal;
    }
  }
  $('drop').addEventListener('click', () => { if (chosen >= 0) onDrop(chosen); });
  $('eat').addEventListener('click', () => { if (chosen >= 0) onEat(chosen); });
  $('packToggle').addEventListener('click', () => document.body.classList.toggle('pack-open'));

  // ---------------------------------------------------------------- health and skills
  // Each skill's name and level, and the way to the next level as ten steps.
  const skillRows = content.skills.map((sk) => {
    const row = document.createElement('div');
    const name = document.createElement('span');
    const track = document.createElement('div'); track.className = 'track';
    const steps = Array.from({ length: 10 }, () => track.appendChild(document.createElement('i')));
    row.append(name, track);
    $('skills').append(row);
    return { name, steps, id: sk.id, lvl: -1 };
  });
  function setXp(skill, total) {
    const r = skillRows[skill];
    const lvl = levelOf(content.levels, total);
    const a = content.levels[lvl], b = content.levels[lvl + 1] ?? a + 1;
    const name = strings.skills[r.id]?.name || r.id;
    r.name.textContent = `${name} ${lvl}`;
    const k = Math.floor(Math.max(0, Math.min(1, (total - a) / (b - a))) * 10);
    r.steps.forEach((el, i) => el.classList.toggle('on', i < k));
    if (r.lvl >= 0 && lvl > r.lvl) note(`${name} ${lvl}`);
    r.lvl = lvl;
  }
  content.skills.forEach((_, i) => setXp(i, 0));
  function setHp(hp, most) {
    $('hpText').textContent = `${strings.ui.health} ${hp} / ${most}`;
    $('hpBar').style.width = Math.max(0, Math.min(100, (hp / most) * 100)) + '%';
  }

  // ---------------------------------------------------------------- quests
  $('questsTitle').textContent = strings.ui.quests;
  // list: [{ name, goal, done }]
  function setQuests(list) {
    const el = $('questList');
    el.textContent = '';
    for (const q of list) {
      const d = document.createElement('div');
      if (q.done) d.className = 'done';
      const b = document.createElement('b'); b.textContent = q.name;
      const sp = document.createElement('span'); sp.textContent = q.goal;
      d.append(b, sp);
      el.append(d);
    }
    $('quests').hidden = !list.length;
  }

  // ---------------------------------------------------------------- talking with someone
  let dialogOpen = false;
  $('dialogClose').textContent = strings.ui.goodbye;
  $('dialogClose').addEventListener('click', () => closeDialog());
  function dialog(name, text, goal) {
    $('dialogName').textContent = name;
    $('dialogText').textContent = text;
    $('dialogGoal').textContent = goal || '';
    $('dialogGoal').hidden = !goal;
    $('dialog').hidden = false;
    dialogOpen = true;
  }
  function closeDialog() { $('dialog').hidden = true; dialogOpen = false; }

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
    for (const e of others) {
      if (e.downAt) continue;
      const k = e.npc ? content.npcKinds[e.npc.kind] : null;
      mg.fillStyle = !k ? css(PAL.moss7) : k.talk ? '#d8c58f' : k.hit ? (k.aggro ? '#e0623a' : '#d9a07a') : '#c4ced4';
      mg.fillRect(Math.floor(e.rx) - 1, Math.floor(e.ry) - 1, 2, 2);
    }
    mg.strokeStyle = '#fff'; mg.lineWidth = 1;
    mg.beginPath(); mg.moveTo(x, y); mg.lineTo(x - Math.sin(yaw) * 5, y - Math.cos(yaw) * 5); mg.stroke();
    mg.fillStyle = '#fff';
    mg.fillRect(Math.floor(x) - 1, Math.floor(y) - 1, 3, 3);
  }

  return {
    setPack(slot, item, amt) { pack[slot] = item ? [item, amt] : null; drawSlot(slot); if (slot === chosen) choose(item ? slot : -1); },
    countItem(item) { let c = 0; for (const s of pack) if (s && s[0] === item) c += s[1]; return c; },
    setXp, setHp, setQuests, dialog, closeDialog, get dialogOpen() { return dialogOpen; }, note, said, drawMini,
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
