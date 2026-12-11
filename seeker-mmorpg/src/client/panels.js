// The interface, as ordinary page elements: the backpack and its pockets (with the skill last
// used at its head), the character (what is worn, the skills), what an item is on hovering
// it, the talk, short notes from the host. (The maps are atlas.js.) Text stays sharp and buttons are
// real buttons. The look is Low Pass's (style.css).
//
// Items: a click chooses one (its words and what can be done with it below the backpack), a
// right click or a double click wears it, holds it or eats it, and dragging moves it: to
// another slot, onto the character, or out onto the world to drop it. B opens and shuts the
// backpack, C the character.

import { levelOf } from '../sim/content.js';
import { WEAR_PLACES } from '../sim/kinds.js';
import { ICON, css } from './gfx/palette.js';
import { arrowIcon } from './atlas.js';
import { iconOf } from './gfx/gear/index.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// The order the character's places are laid out in: two columns beside the figure, the hands below.
const DOLL = { left: ['head', 'coat', 'back', 'hands'], right: ['belt', 'legs', 'feet'], hands: ['main', 'off'] };

const ROLLED = 'seeker-mmorpg-rolled';

export function createPanels(content, { onDrop, onSay, onMove, onEquip, onUnequip, onEat, onCast, onTrack, portrait, onBlip }) {
  const strings = content.raw.strings, ui = strings.ui;
  const n = content.rules.slots, main = content.rules.packSlots;
  const pack = new Array(n).fill(null); // [item, amount]
  const worn = new Array(WEAR_PLACES.length).fill(0);
  const levels = new Map(); // skill -> level
  let chosen = null; // { slot } or { place }

  const item = (i) => content.items[i];
  const words = (i) => strings.items[item(i).id] || {};
  const nameOf = (i) => words(i).name || item(i).id;
  const levelIn = (s) => levels.get(s) ?? 1;
  const meets = (it) => it.needs.every(([s, l]) => levelIn(s) >= l);

  // ---------------------------------------------------------------- pictures
  // The item's own shape, drawn small; the old 8 x 8 picture if it has no shape.
  const pixelIcons = content.items.map((it) => {
    if (!it || !content.raw.items[it.id].icon) return null;
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const g = c.getContext('2d');
    content.raw.items[it.id].icon.forEach((row, y) => [...row].forEach((ch, x) => { if (ICON[ch] !== undefined) { g.fillStyle = css(ICON[ch]); g.fillRect(x, y, 1, 1); } }));
    return c.toDataURL();
  });
  const iconCache = new Map();
  const icon = (i) => {
    if (!iconCache.has(i)) { let u = null; try { u = iconOf(item(i).id); } catch (e) { console.warn(e); } iconCache.set(i, u || pixelIcons[i]); }
    return iconCache.get(i);
  };

  // ---------------------------------------------------------------- slots
  function slotButton(where) {
    const b = el('button', 'slot');
    b.dataset.where = JSON.stringify(where);
    b.addEventListener('pointerdown', (e) => press(e, where, b));
    b.addEventListener('dblclick', () => quick(where));
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); quick(where); });
    b.addEventListener('pointerenter', (e) => tipFor(where, e));
    b.addEventListener('pointermove', (e) => moveTip(e));
    b.addEventListener('pointerleave', () => hideTip());
    return b;
  }
  const packEls = [];
  for (let i = 0; i < main; i++) $('slots').append(packEls[i] = slotButton({ slot: i }));
  // the pockets: one section per place that can open one, shown while something opens it
  const pocketEls = content.rules.pockets.map((k) => {
    const sec = el('section'); sec.hidden = true;
    const h = el('h3');
    const grid = el('div', 'grid');
    for (let i = 0; i < k.max; i++) grid.append(packEls[k.base + i] = slotButton({ slot: k.base + i }));
    sec.append(h, grid);
    $('pockets').append(sec);
    return { k, sec, h };
  });
  const wornEls = WEAR_PLACES.map((place, w) => {
    const b = slotButton({ place: w });
    b.classList.add('place');
    b.dataset.place = strings.wear?.[place] || place;
    return b;
  });
  const P = Object.fromEntries(WEAR_PLACES.map((p, i) => [p, i]));
  $('dollL').append(...DOLL.left.map((p) => wornEls[P[p]]));
  $('dollR').append(...DOLL.right.map((p) => wornEls[P[p]]));
  $('dollH').append(...DOLL.hands.map((p) => wornEls[P[p]]));

  function paint(b, it, amt, isChosen) {
    b.classList.toggle('full', !!it);
    b.classList.toggle('chosen', !!it && isChosen);
    b.style.backgroundImage = it ? `url(${icon(it)})` : '';
    b.textContent = it && amt > 1 ? amt : '';
  }
  const same = (a, b) => a && b && a.slot === b.slot && a.place === b.place;
  function drawSlot(i) { const s = pack[i]; paint(packEls[i], s?.[0], s?.[1], same(chosen, { slot: i })); }
  function drawWorn(w) { paint(wornEls[w], worn[w], 1, same(chosen, { place: w })); }
  const at = (where) => (where.slot !== undefined ? (pack[where.slot] ? pack[where.slot][0] : 0) : worn[where.place]);
  const amtAt = (where) => (where.slot !== undefined ? pack[where.slot]?.[1] || 0 : worn[where.place] ? 1 : 0);

  function drawPockets() {
    for (const { k, sec, h } of pocketEls) {
      const bag = worn[k.wear] ? item(worn[k.wear]) : null;
      sec.hidden = !bag?.pocket;
      if (!bag?.pocket) continue;
      const only = bag.holds ? ` · ${[...bag.holds].map((f) => strings.families?.[f] || f).join(', ')}` : '';
      h.replaceChildren(el('b', '', strings.wear?.[WEAR_PLACES[k.wear]] || ''), el('span', '', nameOf(worn[k.wear]) + only));
      for (let i = 0; i < k.max; i++) packEls[k.base + i].hidden = i >= bag.pocket;
    }
  }

  // ---------------------------------------------------------------- the chosen item
  function choose(where) {
    const was = chosen;
    chosen = where && at(where) ? where : null;
    for (const w of [was, chosen]) { if (!w) continue; if (w.slot !== undefined) drawSlot(w.slot); else drawWorn(w.place); }
    $('about').hidden = !chosen;
    if (!chosen) return;
    const it = at(chosen), amt = amtAt(chosen), def = item(it);
    $('aboutName').textContent = nameOf(it) + (amt > 1 ? ' × ' + amt : '');
    $('aboutName').className = def.kind;
    $('aboutText').textContent = words(it).about || '';
    const use = $('use');
    if (chosen.place !== undefined) { use.hidden = false; use.textContent = ui.takeOff; }
    else if (def.wear >= 0) { use.hidden = false; use.textContent = def.wear >= P.main ? ui.hold : ui.equip; }
    else if (def.heal) { use.hidden = false; use.textContent = ui.eat; }
    else use.hidden = true;
    $('drop').hidden = chosen.place !== undefined;
  }
  // what a right click does: wear, hold, eat, or take off
  function quick(where) {
    const it = at(where);
    if (!it) return;
    if (where.place !== undefined) onUnequip(where.place, -1);
    else if (item(it).wear >= 0) onEquip(where.slot);
    else if (item(it).heal) onEat(where.slot);
    hideTip();
  }
  $('use').addEventListener('click', () => { if (chosen) quick(chosen); });
  $('drop').addEventListener('click', () => { if (chosen?.slot !== undefined) onDrop(chosen.slot); });

  // ---------------------------------------------------------------- dragging
  // Pressed and moved a little: the item follows the pointer, and where it is let go decides.
  let drag = null;
  function press(e, where, b) {
    if (e.button !== 0) return;
    const it = at(where);
    if (!it) { choose(null); return; }
    drag = { where, x: e.clientX, y: e.clientY, on: false, b };
    window.addEventListener('pointermove', dragMove);
    window.addEventListener('pointerup', dragEnd, { once: true });
  }
  const di = $('dragIcon');
  let over = null;
  function dragMove(e) {
    if (!drag) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) {
      drag.on = true;
      di.src = icon(at(drag.where)); di.hidden = false;
      drag.b.classList.add('ghost');
      hideTip();
      // where it may go: its own place on the body
      const def = item(at(drag.where));
      if (drag.where.slot !== undefined && def.wear >= 0) wornEls[def.wear].classList.add('want');
    }
    if (!drag.on) return;
    di.style.left = e.clientX + 'px'; di.style.top = e.clientY + 'px';
    const t = target(e);
    if (over !== t) { over?.classList.remove('over'); over = t; over?.classList.add('over'); }
  }
  function target(e) {
    const t = document.elementFromPoint(e.clientX, e.clientY);
    return t?.closest?.('.slot') || null;
  }
  function dragEnd(e) {
    window.removeEventListener('pointermove', dragMove);
    const d = drag; drag = null;
    di.hidden = true;
    over?.classList.remove('over'); over = null;
    for (const b of document.querySelectorAll('.slot.ghost, .slot.want')) b.classList.remove('ghost', 'want');
    if (!d) return;
    if (!d.on) { choose(same(chosen, d.where) ? null : d.where); return; }
    const t = target(e);
    const from = d.where;
    if (!t) {
      // let go over the world: dropped
      if (from.slot !== undefined && document.elementFromPoint(e.clientX, e.clientY)?.id === 'world') onDrop(from.slot);
      return;
    }
    const to = JSON.parse(t.dataset.where);
    if (same(from, to)) return;
    if (from.slot !== undefined && to.slot !== undefined) onMove(from.slot, to.slot);
    else if (from.slot !== undefined) {
      if (item(at(from)).wear === to.place) onEquip(from.slot);
      else note(strings.notes['23']);
    } else if (to.slot !== undefined) onUnequip(from.place, to.slot);
  }

  // ---------------------------------------------------------------- what an item is
  const tip = $('tip');
  function tipFor(where, e) {
    if (drag?.on) return;
    const it = at(where);
    if (!it) { hideTip(); return; }
    const def = item(it), w = words(it);
    const lines = [];
    lines.push(el('span', 'n ' + def.kind, nameOf(it)));
    const k = el('span', 'k');
    k.append(el('span', '', strings.kinds?.[def.kind] || def.kind), el('span', '', def.wear >= 0 ? (strings.wear?.[WEAR_PLACES[def.wear]] || '') + (def.twoHands ? ' · ' + ui.twoHands : '') : ''));
    lines.push(k);
    if (def.armour) lines.push(el('span', 's', `${ui.armour} +${def.armour}`));
    if (def.hit) lines.push(el('span', 's', `${ui.attack} +${def.hit}`));
    if (def.heal) lines.push(el('span', 's', `${ui.heals} ${def.heal}`));
    if (def.pocket) lines.push(el('span', 's', `${ui.pocket}: ${def.pocket} ${ui.slotsOf}` + (def.holds ? `, ${ui.holdsOnly} ${[...def.holds].map((f) => (strings.families?.[f] || f).toLowerCase()).join(', ')}` : '')));
    for (const [s, l] of def.needs) lines.push(el('span', levelIn(s) >= l ? '' : 'bad', `${ui.needs} ${strings.skills[content.skills[s].id]?.name || content.skills[s].id} ${l}`));
    if (w.about) lines.push(el('span', 'a', w.about));
    const hint = where.place !== undefined ? ui.takeOff : def.wear >= 0 ? (def.wear >= P.main ? ui.hold : ui.equip) : def.heal ? ui.eat : '';
    if (hint) lines.push(el('span', 'h', '⟨right click⟩ ' + hint.toLowerCase()));
    tip.replaceChildren(...lines.flatMap((l) => [l, el('br')]).slice(0, -1));
    tip.hidden = false;
    moveTip(e);
  }
  function moveTip(e) {
    if (tip.hidden) return;
    const r = tip.getBoundingClientRect();
    let x = e.clientX - r.width - 14, y = e.clientY - r.height - 10;
    if (x < 4) x = e.clientX + 18;
    if (y < 4) y = e.clientY + 18;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip() { tip.hidden = true; }

  // ---------------------------------------------------------------- the character
  $('charTitle').textContent = ui.character;
  const charSkillRows = content.skills.map((s) => {
    const name = el('span', '', strings.skills[s.id]?.name || s.id), lvl = el('b', '', '1');
    $('charSkills').append(name, lvl);
    return lvl;
  });
  function drawStats() {
    let armour = 0;
    for (const it of worn) if (it) armour += item(it).armour;
    const hit = worn[P.main] ? item(worn[P.main]).hit : 0;
    $('charStats').textContent = `${ui.armour} ${armour} · ${ui.attack} +${hit}`;
  }
  let portraitDue = true;
  function drawPortrait() {
    if ($('char').hidden || !portraitDue) return;
    portraitDue = false;
    try { $('portrait').src = portrait(worn); } catch (e) { console.warn(e); }
  }
  function toggleChar(on = $('char').hidden) { $('char').hidden = !on; drawPortrait(); if (!on) hideTip(); }
  function togglePack(on = document.body.classList.contains('pack-shut')) { document.body.classList.toggle('pack-shut', !on); if (!on) { hideTip(); choose(null); } }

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
    levels.set(skill, lvl);
    charSkillRows[skill].textContent = lvl;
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
  const KEYS = { chat: 'T', quests: 'J', skills: 'K' }; // the backpack opens and shuts with B instead
  function showRolled() {
    for (const b of document.querySelectorAll('button.roll')) {
      const which = b.dataset.roll, on = rolled.has(which);
      document.body.classList.toggle('rolled-' + which, on);
      b.textContent = on ? '+' : '-';
      b.title = (on ? strings.ui.unroll : strings.ui.rollUp) + (KEYS[which] ? ` (${KEYS[which]})` : '');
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
  $('clsRow').addEventListener('click', () => toggleSpirit());
  $('clsRow').title = 'Your spirit (P)';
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
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') abilityTip(x, i, e); });
      b.addEventListener('pointermove', moveTip);
      b.addEventListener('pointerleave', hideTip);
      const k = document.createElement('span'); k.className = 'kc'; k.textContent = String(i + 1);
      const n = document.createElement('b'); n.textContent = x.name;
      const w = document.createElement('u');
      b.append(k, n, w);
      b.addEventListener('click', () => onCast?.(i));
      if ((freshUntil.get(x.a) || 0) > performance.now()) b.classList.add('fresh');
      barButtons.push({ b, w, a: x.a, wait: -1, off: null });
      return b;
    }));
  }
  // Abilities just learned glow on the bar for a while, so the eye finds them. list: ability numbers
  const freshUntil = new Map();
  const FRESH_MS = 9000;
  function freshen(list) {
    const until = performance.now() + FRESH_MS;
    for (const a of list) freshUntil.set(a, until);
    for (const x of barButtons) if (list.includes(x.a)) x.b.classList.add('fresh');
    setTimeout(() => { for (const x of barButtons) if ((freshUntil.get(x.a) || 0) <= performance.now()) x.b.classList.remove('fresh'); }, FRESH_MS + 50);
  }

  // ---------------------------------------------------------------- experience: the bar under the abilities
  // m: { name, level, xp, need, bonded, next: { level, words: [..] } | null }. Ten notches,
  // the level at the left; pointing at it gives the numbers and what the next level brings.
  let xpModel = null, xpShown = '';
  $('xpNotch').replaceChildren(...Array.from({ length: 9 }, () => document.createElement('i')));
  function setXpBar(m) {
    xpModel = m;
    $('xp').hidden = !m?.bonded;
    if (!m?.bonded) return;
    const frac = Math.max(0, Math.min(1, m.xp / Math.max(1, m.need)));
    const key = m.level + ':' + frac.toFixed(4);
    if (key === xpShown) return;
    const wrapped = xpShown && +xpShown.split(':')[0] < m.level;
    xpShown = key;
    $('xpLvl').textContent = String(m.level);
    const fill = $('xpFill');
    if (wrapped) { fill.classList.add('snap'); fill.style.width = '0%'; void fill.offsetWidth; fill.classList.remove('snap'); }
    fill.style.width = (frac * 100).toFixed(2) + '%';
  }
  function xpTip(e) {
    const m = xpModel;
    if (!m?.bonded) return;
    const pct = Math.floor((100 * m.xp) / Math.max(1, m.need));
    const lines = [el('span', 'n', `${m.name} ${m.level}`), el('span', 's', `${m.xp} / ${m.need} ${ui.xp || 'experience'} (${pct}%)`)];
    lines.push(m.next ? el('span', 'a', `${ui.xpNext || 'Next'}, ${(ui.levelUp || 'level').toLowerCase()} ${m.next.level}: ${m.next.words.join(', ')}`) : el('span', 'h', ui.xpNone || ''));
    // the name is a block of its own already: no break after it
    tip.replaceChildren(lines[0], ...lines.slice(1).flatMap((l) => [l, el('br')]).slice(0, -1));
    tip.hidden = false;
    moveTip(e);
  }
  $('xp').addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') xpTip(e); });
  $('xp').addEventListener('pointermove', moveTip);
  $('xp').addEventListener('pointerleave', hideTip);
  $('xp').addEventListener('click', () => toggleSpirit());
  // experience gained: a small number by the bar's end, and the fill brightens
  let gainTimer = 0;
  function xpGain(n) {
    if (!(n > 0)) return;
    const g = $('xpGain');
    g.textContent = '+' + n;
    g.classList.remove('on'); void g.offsetWidth; g.classList.add('on');
    $('xpFill').classList.remove('lit'); void $('xpFill').offsetWidth; $('xpFill').classList.add('lit');
    clearTimeout(gainTimer);
    gainTimer = setTimeout(() => g.classList.remove('on'), 1600);
  }

  // ---------------------------------------------------------------- going up a level: the card in the middle
  // { level, name, lines: [{ text, key, kind }] }; levelLine adds one while it shows (health
  // comes in the news just after the level)
  let luTimer = 0;
  const LU_MS = 5600;
  function luLine(x) {
    const r = el('div', 'lu' + (x.kind ? ' lu-' + x.kind : ''));
    if (x.key) { const c = el('span', 'kc', String(x.key)); r.append(c); }
    r.append(x.text);
    return r;
  }
  function levelUp(m) {
    const e = $('levelUp');
    $('luLevel').textContent = `${ui.levelUp || 'Level'} ${m.level}`;
    $('luName').textContent = m.name || '';
    $('luLines').replaceChildren(...(m.lines || []).map(luLine));
    e.hidden = false;
    e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
    clearTimeout(luTimer);
    luTimer = setTimeout(() => { e.hidden = true; e.classList.remove('on'); }, LU_MS);
  }
  function levelLine(x) {
    if ($('levelUp').hidden) return;
    $('luLines').append(luLine(x));
  }

  // What an ability on the bar is, on hovering it: its name and kind, what it does, what it costs.
  function abilityTip(x, i, e) {
    const lines = [el('span', 'n', x.name)];
    const k = el('span', 'k');
    k.append(el('span', x.kind === 2 ? 'tk' : 'sk', x.kindWord || ''), el('span', '', `${ui.key || 'Key'} ${i + 1}`));
    lines.push(k);
    if (x.about) lines.push(el('span', 'a', x.about));
    if (x.facts?.length) lines.push(el('span', 'h', x.facts.join(' · ')));
    tip.replaceChildren(...lines.flatMap((l) => [l, el('br')]).slice(0, -1));
    tip.hidden = false;
    moveTip(e);
  }

  // ---------------------------------------------------------------- the spirit: your class, its levels and abilities (P)
  // m: { name, spirit, level, bonded, xp, need, bondBack, cool, open: { S, T }, next: [level, kind] | null,
  //      abilities: [{ name, kind ('plain' | 'S' | 'T'), level, about, facts, key, learned, noPiece }], trees, line }
  let spiritKey = '', spiritPeek = -1, spiritModel = null;
  const spiritOpen = () => !$('spirit').hidden;
  $('spiritClose').textContent = '×';
  $('spiritClose').title = (ui.close || 'Close') + ' (P)';
  $('spiritClose').addEventListener('click', () => toggleSpirit(false));
  function toggleSpirit(on = !spiritOpen()) {
    $('spirit').hidden = !on;
    if (on) { spiritKey = ''; drawSpirit(); }
  }
  function setSpirit(m) {
    spiritModel = m;
    if (spiritOpen()) drawSpirit();
  }
  const KIND_WORD = { plain: 'Attack', S: 'Spirit', T: 'Tech' };
  function drawSpirit() {
    const m = spiritModel, body = $('spiritBody');
    const key = JSON.stringify(m) + '|' + spiritPeek;
    if (key === spiritKey) return;
    spiritKey = key;
    $('spiritTitle').textContent = m ? m.name : (ui.spirit || 'Spirit');
    body.replaceChildren();
    if (!m) { body.append(el('p', 'muted', ui.noSpirit || 'No spirit has called you yet.')); return; }
    const add = (tag, cls, text, to = body) => { const e = el(tag, cls, text); to.append(e); return e; };

    // who, and how far along
    const who = add('div', 'sphead');
    add('span', 'splv', m.bonded ? `${ui.levelUp || 'Level'} ${m.level}` : ui.notBonded, who);
    add('span', 'muted', m.spirit, who);
    if (m.line) add('p', 'spline muted', m.line);
    const track = add('div', 'sptrack');
    const k = m.bonded ? Math.floor(Math.max(0, Math.min(1, m.xp / m.need)) * 20) : 0;
    for (let i = 0; i < 20; i++) add('i', i < k ? 'on' : '', undefined, track);
    add('p', 'muted', m.bonded ? `${m.xp} / ${m.need} to level ${m.level + 1}` : (ui.bondFirst || 'Stand the trial at its cairn to bond with it.'));

    // what feeds the abilities, and the bar's slots
    const facts = add('div', 'spfacts');
    const fact = (cls, a, b) => { const f = add('div', 'spfact ' + cls, undefined, facts); add('b', '', a, f); add('span', 'muted', b, f); };
    fact('bond', `${ui.bond} +${m.bondBack}`, 'a beat · spirit abilities spend it');
    fact('heat', `${ui.heat} −${m.cool}`, 'a beat · tech abilities build it');
    const slots = add('p', 'muted spslots');
    slots.textContent = `On the bar: ${m.open.S} spirit, ${m.open.T} tech` + (m.next ? ` · another ${KIND_WORD[m.next[1]].toLowerCase()} slot at level ${m.next[0]}` : '');

    // the ladder of abilities
    const sec = add('div', 'spsec');
    add('span', '', 'Abilities', sec);
    add('span', 'muted', 'levels 1 to 9', sec);
    const lad = add('div', 'splad');
    if (spiritPeek < 0 || spiritPeek >= m.abilities.length) spiritPeek = Math.max(0, m.abilities.findIndex((a) => a.key));
    m.abilities.forEach((a, i) => {
      const row = add('div', 'sprung k' + a.kind + (a.learned ? '' : ' locked') + (i === spiritPeek ? ' sel' : ''), undefined, lad);
      add('span', 'flv', String(a.level), row);
      add('span', 'fan', a.name, row);
      add('span', 'fkind', KIND_WORD[a.kind], row);
      const st = add('span', 'spst', undefined, row);
      if (a.kind === 'plain') st.textContent = 'always';
      else if (!a.learned) st.textContent = `at level ${a.level}`;
      else if (a.key) { const c = el('span', 'kc', String(a.key)); st.append(c); if (a.noPiece) st.append(el('span', 'bad', ' no piece')); }
      else st.textContent = 'no slot free';
      const look = () => { if (spiritPeek !== i) { spiritPeek = i; drawSpirit(); } };
      row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') look(); });
      row.addEventListener('click', look);
    });
    const a = m.abilities[spiritPeek];
    if (a) {
      const box = add('div', 'spabout k' + a.kind);
      const h = add('div', 'fabh', undefined, box);
      add('span', '', a.name, h);
      add('span', 'muted', `${KIND_WORD[a.kind]} · level ${a.level}`, h);
      add('p', '', a.about, box);
      add('p', 'muted', a.facts.join(' · '), box);
      if (a.noPiece && a.learned) add('p', 'bad', ui.grow || 'Grow its piece at the vat.', box);
    }
    if (m.trees?.length) add('p', 'muted spout', 'From level 10: ' + m.trees.map(([n, w]) => `${n}, ${w}`).join('; ') + '.');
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
  // list: [{ q, name, goal, done, on }]; the followed one (on) has the way under its goal,
  // which setWay keeps pointing. A click on a quest follows it.
  let wayArrow = null, wayText = null, wayKey = '';
  function setQuests(list) {
    const el = $('questList');
    el.textContent = '';
    wayArrow = wayText = null; wayKey = '';
    for (const q of list) {
      const d = document.createElement('div');
      d.className = (q.done ? 'done' : '') + (q.on ? ' on' : '');
      const b = document.createElement('b'); b.textContent = q.name;
      d.append(b);
      if (q.goal) { const sp = document.createElement('span'); sp.textContent = q.goal; d.append(sp); }
      if (q.hint && !q.done) { const sm = document.createElement('small'); sm.textContent = q.hint; d.append(sm); }
      if (q.q === -1) d.classList.add('mark');
      if (q.on && !q.done) {
        const w = document.createElement('div'); w.className = 'way'; w.hidden = true;
        wayArrow = document.createElement('canvas'); wayText = document.createElement('i');
        w.append(wayArrow, wayText); d.append(w);
      }
      if (q.click) { d.onclick = q.click; d.classList.add('ask'); } else if (q.q !== undefined && !q.done) d.onclick = () => onTrack?.(q.q);
      el.append(d);
    }
    $('quests').hidden = !list.length;
  }
  // angle: radians on screen, 0 straight ahead; null: here, or nowhere to point
  function setWay(angle, text) {
    if (!wayArrow) return;
    const step = angle === null ? -1 : Math.round(angle / (Math.PI / 8)) & 15;
    const key = step + text;
    if (key === wayKey) return;
    wayKey = key;
    wayArrow.parentElement.hidden = !text;
    wayArrow.hidden = step < 0;
    if (step >= 0) arrowIcon(wayArrow, step * Math.PI / 8);
    wayText.textContent = text;
  }

  // ---------------------------------------------------------------- talking with someone
  // answers: [{ text, pick, kind, asked }]. kind 'topic' (the default) is something to say or
  // ask, numbered 1 to 9; 'back' returns to what was being talked about before, and 'bye' ends
  // it: those two sit apart, under the topics, and Esc takes the first of them there is. One
  // can always leave: with no 'bye' among the answers, Goodbye only closes the box. A topic
  // already asked is dimmed (asked: true), so what is new stands out.
  //
  // What is said comes a page at a time (a sentence or a few short ones), typed out as it is
  // spoken: Space, E, Enter or a click shows the rest of the page, then the next. Your own
  // answer is said the same way (youSay), and their reply follows it. The answers show on the
  // last page. A last word (end) has no answers: its Goodbye closes the box, and onClose runs.
  let dialogOpen = false, picks = [], backPick = null, byePick = null;
  let turns = [], pageAt = 0, waiting = false, shown = 0, typeTimer = 0, lastAnswers = [], lastGoal = '', endClose = null;
  const TYPE_MS = 18; // a letter
  const kcap = (k) => { const c = document.createElement('span'); c.className = 'kc'; c.textContent = k; return c; };
  // a text cut into pages: by paragraph, then sentences gathered up to about `max` letters
  function pagesOf(text, max = 150) {
    const out = [];
    for (const para of String(text || '').split(/\n\s*\n/)) {
      const sentences = para.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)\s*/g) || [para];
      let cur = '';
      for (const t of sentences) {
        if (cur.trim() && (cur + t).trim().length > max) { out.push(cur.trim()); cur = ''; }
        cur += t;
      }
      if (cur.trim()) out.push(cur.trim());
    }
    return out.length ? out : ['…'];
  }
  const turnsOf = (name, text, you = false) => pagesOf(text).map((t) => ({ name, text: t, you }));
  const onLast = () => pageAt >= turns.length - 1 && !waiting;
  const typing = () => shown < (turns[pageAt]?.text.length || 0);
  function typeOn() {
    clearTimeout(typeTimer);
    const page = turns[pageAt];
    if (!page) return;
    const el = $('dialogText');
    if (shown >= page.text.length) { el.textContent = page.text; drawFoot(); return; }
    // a letter at a time, a little longer at the end of a clause
    const c = page.text[shown];
    shown++;
    el.textContent = page.text.slice(0, shown);
    if (/[a-z0-9]/i.test(c) && (shown % 4 === 1)) onBlip?.(page);
    typeTimer = setTimeout(typeOn, /[,;:—]/.test(c) ? TYPE_MS * 8 : /[.!?…]/.test(c) ? TYPE_MS * 14 : TYPE_MS);
  }
  function drawPage() {
    const page = turns[pageAt];
    $('dialogName').textContent = page.name;
    $('dialog').classList.toggle('you', !!page.you);
    shown = 0;
    $('dialogText').textContent = '';
    drawFoot();
    typeOn();
  }
  // the foot: Next while there is more to read, else the answers and the way out
  function drawFoot() {
    const last = onLast() && !typing();
    const goal = $('dialogGoal'), list = $('dialogAnswers'), nb = $('dialogNext');
    goal.textContent = last ? lastGoal : '';
    goal.hidden = !(last && lastGoal);
    list.textContent = '';
    picks = [];
    nb.hidden = last;
    if (!last) {
      const t = document.createElement('span');
      t.textContent = waiting && pageAt >= turns.length - 1 && !typing() ? '…' : `${strings.ui.next || 'Next'}  ${pageAt + 1}/${turns.length}`;
      nb.replaceChildren(kcap('Space'), t);
      $('dialogBack').hidden = true;
      $('dialogClose').hidden = true;
      return;
    }
    const answers = lastAnswers;
    const topics = answers.filter((a) => (a.kind || 'topic') === 'topic');
    const back = answers.find((a) => a.kind === 'back'), bye = answers.find((a) => a.kind === 'bye');
    picks = topics.map((a) => a.pick);
    topics.forEach((a, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = 'btn' + (a.asked ? ' asked' : '');
      const n = document.createElement('i'); n.textContent = i < 9 ? String(i + 1) : '';
      const t = document.createElement('span'); t.textContent = a.text;
      b.append(n, t);
      b.addEventListener('click', () => a.pick());
      li.append(b);
      list.append(li);
    });
    backPick = back ? back.pick : null;
    byePick = bye ? bye.pick : () => closeDialog();
    const bb = $('dialogBack'), cb = $('dialogClose');
    bb.hidden = !back;
    cb.hidden = false;
    if (back) { const t = document.createElement('span'); t.textContent = back.text; bb.replaceChildren(kcap('Esc'), t); }
    const bt = document.createElement('span'); bt.textContent = bye?.text || strings.ui.goodbye;
    cb.replaceChildren(...(back ? [] : [kcap(topics.length ? 'Esc' : 'Space')]), bt);
  }
  // They speak. After an answer of yours (youSay), what they say follows your words.
  function dialog(name, text, goal, answers = [], { end = false, onClose = null } = {}) {
    const theirs = turnsOf(name, text);
    if (waiting) { turns = turns.concat(theirs); waiting = false; }
    else { turns = theirs; pageAt = 0; }
    lastAnswers = answers; lastGoal = goal || '';
    endClose = end ? onClose || (() => {}) : null;
    const fresh = !dialogOpen || turns === theirs;
    $('dialog').hidden = false;
    dialogOpen = true;
    if (fresh) drawPage(); else if (!typing()) drawFoot();
  }
  // Your answer, said before theirs comes.
  function youSay(name, text) {
    clearTimeout(typeTimer);
    turns = turnsOf(name, text, true); pageAt = 0; waiting = true;
    lastAnswers = []; lastGoal = '';
    drawPage();
  }
  // Space, E, Enter or a click: the rest of the page, or the next one. False when it has nothing to do.
  function next() {
    if (!dialogOpen) return false;
    if (typing()) { shown = turns[pageAt].text.length; typeOn(); return true; }
    if (pageAt < turns.length - 1) { pageAt++; drawPage(); return true; }
    if (waiting) return true;
    // on the last page: a last word closes; otherwise the only answer there is, if just one
    if (endClose) { closeDialog(); return true; }
    if (!picks.length && byePick) { byePick(); return true; }
    return false;
  }
  $('dialogNext').addEventListener('click', () => next());
  $('dialogText').addEventListener('click', () => next());
  $('dialogBack').addEventListener('click', () => backPick?.());
  $('dialogClose').addEventListener('click', () => (endClose ? closeDialog() : byePick?.()));
  function closeDialog() {
    clearTimeout(typeTimer);
    const after = endClose;
    $('dialog').hidden = true; dialogOpen = false; picks = []; backPick = byePick = null;
    turns = []; pageAt = 0; waiting = false; endClose = null;
    after?.();
  }
  // the answer with this number (from 1), if the dialogue is open and has one. While there is
  // more to read the number keys are kept from doing anything else.
  function answer(i) {
    if (!dialogOpen) return false;
    if (!onLast() || typing()) return true;
    if (picks[i - 1]) { picks[i - 1](); return true; }
    return false;
  }
  // Esc in a conversation: back to what was talked of before, or goodbye. False when none is open.
  function escapeDialog() { if (!dialogOpen) return false; if (waiting) return true; if (endClose) closeDialog(); else (backPick || byePick || closeDialog)(); return true; }
  $('packToggle').addEventListener('click', () => document.body.classList.toggle('pack-open'));

  // ---------------------------------------------------------------- notes and talk
  let noteTimer = 0;
  function note(text) {
    const e = $('note');
    e.textContent = text;
    e.classList.add('on');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => e.classList.remove('on'), 2600);
  }
  // Narration: words low on the screen for a while, and in the talk log. No speaker for a
  // line of the world; a name for one said to you unasked (a spirit in a trial). Lines given
  // together follow one another; new words put away what was still showing.
  let captionTimer = 0, captionQueue = [];
  function caption() {
    const c = $('caption'), next = captionQueue.shift();
    if (!next) { c.classList.remove('on'); return; }
    const [name, text] = next;
    c.textContent = '';
    if (name) { const b = document.createElement('b'); b.textContent = name + ': '; c.append(b); }
    c.append(text);
    c.classList.add('on');
    captionTimer = setTimeout(caption, 4000 + text.length * 70);
  }
  function narrate(text, name = '') {
    const lines = (Array.isArray(text) ? text : [text]).filter(Boolean);
    if (!lines.length) return;
    clearTimeout(captionTimer);
    captionQueue = lines.map((t) => [name, t]);
    caption();
    for (const t of lines) {
      if (name) { said(name, t); continue; }
      const p = document.createElement('p');
      p.className = 'narr';
      p.textContent = t;
      log.append(p);
    }
    while (log.children.length > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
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

  drawStats();
  return {
    setPack(slot, it, amt) {
      pack[slot] = it ? [it, amt] : null;
      drawSlot(slot);
      if (chosen?.slot === slot) choose(it ? chosen : null);
    },
    setWorn(place, it) {
      worn[place] = it;
      drawWorn(place);
      if (chosen?.place === place) choose(it ? chosen : null);
      drawPockets(); drawStats();
      portraitDue = true; drawPortrait();
    },
    togglePack, toggleChar,
    countItem(it) { let c = 0; for (const s of pack) if (s && s[0] === it) c += s[1]; return c; },
    setXp, setHp, setQuests, dialog, youSay, dialogNext: next, closeDialog, answer, escapeDialog, setClass, setBar, barState, setXpBar, xpGain, levelUp, levelLine, freshen, setMeters, roll, setSpirit, toggleSpirit, get spiritOpen() { return spiritOpen(); }, rollKeys: KEYS, get dialogOpen() { return dialogOpen; }, note, said, narrate, setWay,
    // the keys, each as a key cap beside its word: [[key, word], ...]
    keys(e, list) { e.replaceChildren(...list.map(([k, w]) => { const s = document.createElement('span'); const c = document.createElement('span'); c.className = 'kc'; c.textContent = k; s.append(c, w); return s; })); },
    focusSay() { say.focus(); },
    // what E would do now, with its key cap (none on a touch screen: the hint is the button)
    hint(text, key) {
      const e = $('hint'), k = (key || '') + '\u0000' + text;
      if (e.dataset.k !== k) {
        e.dataset.k = k;
        e.replaceChildren();
        if (key) { const c = document.createElement('span'); c.className = 'kc'; c.textContent = key; e.append(c); }
        e.append(text);
      }
      e.hidden = !text;
    },
    trouble(text, fatal) { $('troubleText').textContent = text; $('trouble').hidden = false; $('troubleClose').hidden = !!fatal; },
  };
}
