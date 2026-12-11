// The interface, as ordinary page elements: the backpack (with the skill it serves at its
// head), the talk, short notes from the host, the small map. Text stays sharp and a phone
// gets real buttons. The look is Low Pass's (style.css).

import { levelOf } from '../sim/content.js';
import { PAL, ICON, css } from './gfx/palette.js';

const $ = (id) => document.getElementById(id);

const ROLLED = 'seeker-mmorpg-rolled';

export function createPanels(content, { onDrop, onSay, onEat, onCast }) {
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

  // ---------------------------------------------------------------- rolling a panel up
  // The talk, the backpack, the quests and the skills each roll up to their title and back,
  // by the small button on the title, a click on the title, or a key. Kept between visits.
  const rolled = new Set((() => { try { return JSON.parse(localStorage.getItem(ROLLED)) || []; } catch { return []; } })());
  const KEYS = { chat: 'T', pack: 'B', quests: 'J', skills: 'K' };
  function showRolled() {
    for (const b of document.querySelectorAll('button.roll')) {
      const which = b.dataset.roll, on = rolled.has(which);
      document.body.classList.toggle('rolled-' + which, on);
      b.textContent = on ? '+' : '-';
      b.title = `${on ? strings.ui.unroll : strings.ui.rollUp} (${KEYS[which]})`;
    }
  }
  function roll(which, on = !rolled.has(which)) {
    if (on) rolled.add(which); else rolled.delete(which);
    try { localStorage.setItem(ROLLED, JSON.stringify([...rolled])); } catch { /* private mode: only for this visit */ }
    showRolled();
  }
  for (const b of document.querySelectorAll('button.roll')) {
    b.addEventListener('click', (e) => { e.stopPropagation(); roll(b.dataset.roll); });
    b.parentElement.querySelector('h2')?.addEventListener('click', () => roll(b.dataset.roll));
  }
  $('skillsTitle').textContent = strings.ui.skills;
  $('chatTitle').textContent = strings.ui.chat;
  showRolled();

  // ---------------------------------------------------------------- the class and the bar
  // A row under health: the class, its level and the way to the next as ten steps.
  function setClass(name, level, frac, bonded) {
    $('clsRow').hidden = !name;
    if (!name) return;
    $('clsText').textContent = bonded ? `${name} ${level}` : `${name} · ${strings.ui.notBonded}`;
    const track = $('clsTrack');
    if (track.children.length !== 10) track.replaceChildren(...Array.from({ length: 10 }, () => document.createElement('i')));
    const k = bonded ? Math.floor(Math.max(0, Math.min(1, frac)) * 10) : 0;
    [...track.children].forEach((el, i) => el.classList.toggle('on', i < k));
  }
  // The bar: one button per open slot, with its key. list: [{ a, name, kind, about }]
  let barKey = '';
  const barButtons = [];
  function setBar(list) {
    const key = list.map((x) => x.a + ':' + x.name).join(',');
    $('bar').hidden = !list.length;
    if (key === barKey) return;
    barKey = key;
    barButtons.length = 0;
    $('barSlots').replaceChildren(...list.map((x, i) => {
      const b = document.createElement('button');
      b.className = 'ab ' + (x.kind === 2 ? 'tech' : 'spirit');
      b.title = `${x.name}: ${x.about}`;
      const k = document.createElement('span'); k.className = 'kc'; k.textContent = String(i + 1);
      const n = document.createElement('b'); n.textContent = x.name;
      const w = document.createElement('u');
      b.append(k, n, w);
      b.addEventListener('click', () => onCast?.(i));
      barButtons.push({ b, w, wait: -1, off: null });
      return b;
    }));
  }
  // Each frame: how much of each slot's wait is left (0 to 1), and whether it can be used.
  function barState(i, wait, off) {
    const s = barButtons[i];
    if (!s) return;
    const w = Math.round(wait * 20) / 20;
    if (w !== s.wait) { s.wait = w; s.w.style.height = (w * 100) + '%'; }
    if (off !== s.off) { s.off = off; s.b.classList.toggle('off', !!off); }
  }
  function setMeters(bond, heat, locked, shield) {
    $('bondBar').style.width = bond + '%';
    $('heatBar').style.width = heat + '%';
    $('bondText').textContent = `${strings.ui.bond} ${bond}`;
    $('heatText').textContent = `${strings.ui.heat} ${heat}${locked ? ' · ' + strings.ui.hot : ''}`;
    $('shieldBox').hidden = !shield;
    if (shield) $('shieldText').textContent = `${strings.ui.shield} ${shield}`;
    document.getElementById('meters').classList.toggle('locked', !!locked);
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
  // goal: [x, y] in tiles, where the opening sends you next (a gold mark), or null
  function drawMini(x, y, yaw, others, goal = null) {
    mg.putImageData(base, 0, 0);
    if (goal) {
      mg.fillStyle = '#b9a87b';
      mg.fillRect(Math.floor(goal[0]) - 2, Math.floor(goal[1]) - 2, 5, 5);
      mg.fillStyle = '#04060a';
      mg.fillRect(Math.floor(goal[0]) - 1, Math.floor(goal[1]) - 1, 3, 3);
      mg.fillStyle = '#b9a87b';
      mg.fillRect(Math.floor(goal[0]), Math.floor(goal[1]), 1, 1);
    }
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
    setXp, setHp, setQuests, dialog, closeDialog, setClass, setBar, barState, setMeters, roll, rollKeys: KEYS, get dialogOpen() { return dialogOpen; }, note, said, drawMini,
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
