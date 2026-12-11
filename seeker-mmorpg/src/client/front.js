// The way in: the title, the Story character list, making a character, the Test roll
// (plans/modes.md), and Fly: try any ship in a world kept nowhere. Fly is drawn over the world
// itself at dusk; the title and the character screens (the list, making one, Test, deleting)
// are a room of their own, apart from the world (gfx/studio.js). All in the Esc menu's language
// (Low Pass's rows: the chosen one gold and marked with a diamond, a value as ‹ value ›), on
// plates at the interface pixel. The character stands in the middle of the screen and the
// plates keep to the sides, so nothing covers it.
//
// Every screen is a list of rows, a detail plate for the chosen row, and buttons, all by
// keyboard (arrows or WASD, Enter, Esc) and by pointer.

import * as THREE from 'three';
import { Ship } from './gfx/ship/ship.js';
import { shipById } from './gfx/ship/designs.js';
import { UNIT } from '../sim/motion.js';
import { GUIDE } from './guide.js';
import { SPIRIT_LIGHT } from './gfx/marks.js';
import { css } from './gfx/palette.js';
import { KIND, abilityFacts, fightsFrom } from './abilities.js';
import { MAX_CHARS, NAME_MAX, nameProblem, cleanName, rollTest, parseRoll, newSeed, defaultLook, storyChars, ago, MAX_SLOTS } from '../roster.js';

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
};

const LEVELS = [[40, 50, '40 to 50'], [50, 50, '50'], [30, 40, '30 to 40'], [20, 30, '20 to 30'], [10, 20, '10 to 20'], [1, 10, '1 to 10']];


// scene: the world's scene; start: [x, z] in tiles where the character stands; data: { classes,
// looks, ships (content/ships.json), shipWords (strings.ships), pad (the landing pad, in units) };
// ask(msg) -> the worker's answer; audio; touch; hooks: { play(entry), fly(design, level),
// settings(), exportChar(id), importFile(into) -> Promise of the worker's answer }
export function createFront({ scene, start, data, ask, audio, touch, hooks }) {
  const { classes, looks } = data;
  const designs = Object.keys(data.ships.designs);
  const most = Math.max(...Object.values(data.ships.upgrades).map((t) => t.length)); // the top of an upgrade track
  const clsOf = (id) => classes.find((c) => c.id === id);
  const most8 = Math.max(...classes.map((c) => c.health || 0)); // the hardiest, for the health bar
  // the spirit in a word: "The Stone spirit" is Stone, "The spirit in the sickbay" is Sickbay
  const shortSpirit = (c) => { const w = (/^The (\w+) spirit$/.exec(c.spirit)?.[1] || c.spirit.split(' ').pop()); return w[0].toUpperCase() + w.slice(1); };
  const pieceName = (id) => (data.itemWords?.[id]?.name || id).toLowerCase();
  const root = el('div', 'front', document.body);
  const left = el('div', 'fleft', root);
  const right = el('div', 'fright', root);
  const foot = el('div', 'ffoot', root);
  const side = el('div', 'fdev', root); // the title's things for testing, off to the side
  let roster = { chars: [], last: null };
  let screen = 'title', sel = 0, on = true, note = '';
  const sound = (name, o) => { if (audio.ctx) audio.play(name, o); };

  // ---------------------------------------------------------------- the figure in the middle
  // The title and the character screens are a room apart from the world (gfx/studio.js): the
  // title stands the last one played there, the camera turning slowly about them. Only Fly
  // shows the world.
  const ROOM = new Set(['title', 'list', 'create', 'test', 'delete', 'saves']);
  const inRoom = () => on && ROOM.has(screen);
  let fig = null, figKey = '';
  // look: as content/looks.json; cls: the class whose marks it carries, or null.
  function stand(look, cls = null) {
    const room = inRoom();
    const key = look ? JSON.stringify(look) + cls + room : '';
    if (key === figKey) return;
    if (fig) { scene.drop(fig); fig = null; }
    figKey = key;
    if (look) { fig = scene.figure(true, look, cls); if (room) scene.studio.take(fig); }
  }

  // ---------------------------------------------------------------- the ship on the pad (Fly)
  const M = scene.M;
  const padX = data.pad.x / UNIT, padZ = data.pad.y / UNIT; // tiles
  let model = null;
  const hover = () => scene.groundY(padX, padZ) + 42; // over the crowns, which reach about 36 m
  function showShip(i) {
    if (i === null) { model?.dispose(); model = null; return; }
    const d = shipById(designs[i]);
    if (!model) model = new Ship(scene.three, d);
    else if (model.design !== d) model.setDesign(d);
    // over the pad, above the treetops, as it will be in a moment
    model.stand(padX * M, padZ * M, Math.atan2(data.pad.f[0], data.pad.f[1]), hover());
    model.setGear(0); model.setRamp(0); model.setWear(0);
  }

  // ---------------------------------------------------------------- state of each screen
  const made = { step: 0, cls: null, look: defaultLook(), past: null, name: '', only: null }; // making a character
  const LAST = 3; // the steps: Spirit, Look, Past, Name
  const pastOf = (id) => looks.pasts?.find((x) => x[0] === id);
  const test = { seed: newSeed(), pins: {}, card: null, typing: '' };
  const flight = { design: 0, level: 0 }; // Fly: the ship last chosen, and its upgrades
  let doomed = null, doomText = ''; // the character being deleted, and what has been typed
  let savesOf = null, armed = ''; // the character whose saves are open; a row that wants Enter again
  let peek = 0, peekFor = null; // choosing a spirit: the ability looked at, and whose

  function reroll(seed = newSeed(Date.now(), test.seed)) {
    test.seed = seed;
    test.card = rollTest(classes, looks, seed, test.pins);
  }

  // ---------------------------------------------------------------- each screen's rows
  const last = () => roster.chars.find((c) => c.id === roster.last);
  // the character last played (or, failing that, the one played most lately)
  const cont = () => last() || [...roster.chars].sort((a, b) => (b.played || 0) - (a.played || 0))[0];
  const lastSaved = (c) => ago(c.saved || c.played);
  const describe = (c) => {
    const k = clsOf(c.cls);
    if (c.mode === 'test') return `${k ? k.name : 'No spirit'} ${c.level ?? ''} · Test`.replace('  ', ' ');
    return k ? k.name : 'No spirit yet';
  };

  function rows() {
    switch (screen) {
      case 'title': {
        const l = cont(), n = storyChars(roster).length;
        return [
          // Story opens the characters, the last one played chosen (Enter goes in), with
          // + New character under them
          { label: 'Story', cont: n ? l : null, act: () => open('list') },
          { label: 'Settings', act: () => hooks.settings() },
          { label: 'Guide', detail: 'what is in', dev: true, act: () => open('guide') },
          { label: 'Test', detail: 'a rolled character', dev: true, act: () => open('test') },
          { label: 'Fly', detail: 'any ship, nothing kept', dev: true, act: () => open('fly') },
        ];
      }
      case 'list': {
        const chars = storyChars(roster);
        const r = chars.map((c) => ({ label: c.name, detail: describe(c) + (c.id === roster.last ? ' · last played' : ''), act: () => go(c), char: c }));
        if (chars.length < MAX_CHARS) r.push({ label: '+ New character', make: true, act: () => newChar() });
        return r;
      }
      case 'delete': return [];
      case 'saves': {
        const c = savesOf;
        return [
          { label: 'Latest', detail: `saved ${lastSaved(c)}`, act: () => go(c) },
          ...(c.slots || []).map((x) => ({
            label: `Slot ${x.n}`, slot: x.n,
            detail: armed === 'load' + x.n ? 'Enter again to load it' : armed === 'drop' + x.n ? 'Del again to delete it' : [x.label, ago(x.at)].filter(Boolean).join(' · '),
            act: () => loadArmed(x.n),
          })),
          ...(c.autos || []).map((x) => ({
            label: 'Autosave', auto: x.n,
            detail: armed === 'loada' + x.n ? 'Enter again to load it' : [x.label, ago(x.at)].filter(Boolean).join(' · '),
            act: () => loadArmed(x.n, true),
          })),
        ];
      }
      case 'guide': return GUIDE.map((g) => ({ label: g.title, guide: g, act: () => {} }));
      case 'create':
        if (made.step === 0) return classes.map((c) => ({
          label: c.name, detail: c.answers ? shortSpirit(c) : 'silent', dim: !c.answers, cls: c,
          act: () => { if (c.answers) { made.cls = c.id; next(); } },
          // left and right look through its abilities
          change: (d) => { const n = c.abilities?.length || 0; if (n) peek = (peek + d + n) % n; },
        }));
        if (made.step === 1) return [
          choice('Height', looks.heights, 'height'),
          choice('Build', looks.builds, 'build'),
          choice('Cloak', looks.cloaks, 'cloak'),
          choice('Wrap', looks.wraps, 'wrap'),
          { label: 'Roll all', act: () => { rollLook(); draw(); } },
        ];
        if (made.step === 2) return looks.pasts.map(([id, name]) => ({
          label: name, past: id, detail: made.past === id ? 'chosen' : '',
          act: () => { made.past = id; next(); },
        }));
        return [
          { label: 'Name', field: true },
          { label: 'Offer a name', act: () => { made.name = offerName(); draw(true); } },
        ];
      case 'test': {
        const can = classes.filter((c) => c.answers);
        const pinCls = [null, ...can.map((c) => c.id)];
        const lv = LEVELS.findIndex(([lo, hi]) => lo === (test.pins.lo ?? 40) && hi === (test.pins.hi ?? 50));
        const hulls = [null, ...looks.hulls.map((h) => h[0])];
        const step = (list, i, d) => list[(Math.max(0, i) + d + list.length) % list.length];
        return [
          { label: 'Go', act: () => goTest() },
          { label: 'Roll again', act: () => { reroll(); draw(); } },
          { label: 'Class', value: clsOf(test.pins.cls)?.name || 'Any', change: (d) => { test.pins.cls = step(pinCls, pinCls.indexOf(test.pins.cls ?? null), d) || undefined; reroll(test.seed); } },
          { label: 'Level', value: lv >= 0 ? LEVELS[lv][2] : `${test.pins.lo} to ${test.pins.hi}`.replace(/^(\d+) to \1$/, '$1'), change: (d) => { const [lo, hi] = step(LEVELS, lv, d); test.pins.lo = lo; test.pins.hi = hi; reroll(test.seed); } },
          { label: 'Ship', value: test.pins.hull || 'Any', change: (d) => { test.pins.hull = step(hulls, hulls.indexOf(test.pins.hull ?? null), d) || undefined; reroll(test.seed); } },
          { label: 'Roll number', field: true },
        ];
      }
      case 'fly': return [
        // the big ships first, then the small craft that fly under the trees, each under its heading
        ...[false, true].flatMap((under) => designs.map((id, i) => [id, i]).filter(([id]) => !!data.ships.designs[id].small === under)
          .map(([id, i]) => ({ label: data.shipWords?.[id]?.name || id, ship: i, group: under ? SMALL_GROUP : BIG_GROUP, act: () => goFly(i) }))),
        { label: 'Upgrades', value: upLabel(flight.level), change: (d) => { flight.level = (flight.level + d + most + 1) % (most + 1); } },
      ];
      default: return [];
    }
  }
  const BIG_GROUP = 'Big ships', SMALL_GROUP = 'Small craft';
  const upLabel = (l) => (l === 0 ? 'None' : l === most ? 'Full' : `${l} of ${most}`);
  function goFly(i = flight.design) {
    flight.design = i;
    sound('open');
    hooks.fly(i, flight.level);
  }

  function choice(label, list, key) {
    const i = Math.max(0, list.findIndex((x) => x[0] === made.look[key]));
    return { label, value: list[i][1], change: (d) => { made.look = { ...made.look, [key]: list[(i + d + list.length) % list.length][0] }; } };
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function rollLook() { made.look = { height: pick(looks.heights)[0], build: pick(looks.builds)[0], cloak: pick(looks.cloaks)[0], wrap: pick(looks.wraps)[0] }; }
  function offerName() {
    const free = looks.names.filter((n) => !nameProblem(n, roster));
    return free.length ? pick(free) : '';
  }

  // ---------------------------------------------------------------- moving between screens
  function open(s, keepSel = false) {
    screen = s; note = '';
    if (!keepSel) sel = 0;
    armed = '';
    if (s === 'list') { const i = storyChars(roster).findIndex((c) => c.id === (savesOf?.id || roster.last)); sel = Math.max(0, i); }
    if (s === 'test' && !test.card) reroll(test.seed);
    if (s === 'fly') sel = Math.max(0, rows().findIndex((r) => r.ship === flight.design));
    sound('ui', { h: 30 });
    draw(true);
  }
  function back() {
    if (screen === 'delete') { doomed = null; open('list'); return; }
    if (screen === 'saves') { open('list'); savesOf = null; return; }
    if (screen === 'create') {
      if (made.step > 0 && !made.only) { made.step--; sel = 0; draw(true); return; }
      open(made.only ? 'title' : 'list');
      return;
    }
    if (screen !== 'title') open('title');
  }
  function newChar() {
    Object.assign(made, { step: 0, cls: null, look: defaultLook(), past: null, name: '', only: null });
    open('create');
    sel = Math.max(0, classes.findIndex((c) => c.answers));
    draw(true);
  }
  function next() {
    if (made.step === 0 && !made.cls) { const c = classes[sel]; if (!c?.answers) return; made.cls = c.id; }
    if (made.only) { finishSpirit(); return; }
    if (made.step === 2) { const r = rows()[sel]; if (r?.past) made.past = r.past; if (!made.past) return; }
    if (made.step < LAST) {
      made.step++;
      sel = made.step === 2 ? Math.max(0, looks.pasts.findIndex((x) => x[0] === made.past)) : 0;
      draw(true);
      return;
    }
    finish();
  }
  async function finish() {
    const problem = nameProblem(made.name, roster);
    if (problem) { note = problem; draw(); return; }
    const a = await ask({ t: 'create', name: cleanName(made.name), cls: made.cls, look: made.look, past: made.past });
    if (a.t !== 'created') { note = a.why || 'That did not work.'; draw(); return; }
    await refresh();
    const c = roster.chars.find((e) => e.id === a.id);
    if (c) go(c);
  }
  // A character from before spirits: choose one, then straight back to where they stood.
  async function finishSpirit() {
    const c = made.only;
    const a = await ask({ t: 'setClass', id: c.id, cls: made.cls });
    if (a.roster) roster = a.roster;
    go(roster.chars.find((e) => e.id === c.id) || c);
  }
  function go(c) {
    if (c.mode === 'story' && !c.cls) {
      Object.assign(made, { step: 0, cls: null, look: c.look || defaultLook(), name: c.name, only: c });
      open('create');
      sel = Math.max(0, classes.findIndex((k) => k.answers));
      note = 'Choose the spirit that called you.';
      draw(true);
      return;
    }
    sound('open');
    hooks.play(c);
  }
  async function goTest() {
    const a = await ask({ t: 'rollGo', card: test.card });
    if (a.t !== 'created') { note = a.why || 'That did not work.'; draw(); return; }
    await refresh();
    go(roster.chars.find((e) => e.id === 'test'));
  }
  async function importInto(into) {
    const a = await hooks.importFile(into);
    if (!a) return;
    if (a.t !== 'created') { note = a.why || 'That did not work.'; draw(); return; }
    await refresh();
    if (into === 'story') { const i = storyChars(roster).findIndex((c) => c.id === a.id); sel = Math.max(0, i); note = 'Imported.'; }
    else { const c = roster.chars.find((e) => e.id === 'test'); note = c ? `${c.name} is the test character now.` : ''; }
    draw(true);
  }

  // ---------------------------------------------------------------- drawing
  let field = null;
  function draw(refocus = false) {
    const list = rows();
    sel = list.length ? Math.max(0, Math.min(list.length - 1, sel)) : 0;
    if (screen === 'fly' && list[sel]?.ship !== undefined) flight.design = list[sel].ship;
    left.replaceChildren(); right.replaceChildren(); foot.replaceChildren();
    root.dataset.screen = screen;
    root.dataset.step = screen === 'create' ? made.step : '';
    root.classList.toggle('devmode', screen === 'guide');
    field = null;

    if (screen === 'title') {
      const t = el('div', 'ftitle', left);
      el('div', 'tname', t, 'SEEKER');
      el('div', 'tsub', t, 'a settlement on the warm sea');
    }
    side.replaceChildren();
    let devRows = null;
    if (screen === 'title' && list.some((r) => r.dev)) {
      const dp = el('div', 'fplate plate fdevplate', side);
      const h = el('div', 'fhead', dp); el('span', null, h, 'For testing'); el('span', 'devtag', h, 'Dev');
      devRows = el('div', 'mrows', dp);
    }
    const plate = el('div', 'fplate plate', left);
    const head = { title: null, list: 'Story', saves: savesOf ? `${savesOf.name}: saves` : 'Saves', create: ['Spirit', 'Look', 'Past', 'Name'][made.step], test: 'Test', fly: 'Fly', delete: 'Delete', guide: 'Guide' }[screen];
    if (head) {
      const h = el('div', 'fhead', plate);
      el('span', null, h, head);
      if (screen === 'list') el('span', 'muted', h, `${storyChars(roster).length} / ${MAX_CHARS}`);
      if (screen === 'guide') el('span', 'devtag', h, 'Dev');
      if (screen === 'create' && !made.only) {
        const steps = el('span', 'fsteps', h);
        for (let i = 0; i <= LAST; i++) el('i', i <= made.step ? 'on' : '', steps);
      }
    }

    if (screen === 'create' && made.step === 0 && !made.only) el('p', 'fpre', plate, 'Theorem sends its Seekers out alone. Its Survey asked one thing of you: the post on the north shore has been silent a season. Something else asked first.');
    if (screen === 'create' && made.step === 2) el('p', 'fpre', plate, 'Before the visor and the gold cloak, you were someone. What were you?');
    if (screen === 'delete') drawDelete(plate);
    const box = el('div', 'mrows', plate);
    list.forEach((r, i) => {
      if (r.group && r.group !== list[i - 1]?.group) el('div', 'mgroup', box, r.group);
      const row = el('div', 'mrow' + (i === sel ? ' sel' : '') + (r.make && i ? ' fadd' : '') + (r.dim ? ' dim' : '') + (r.dev ? ' dev' : ''), r.dev && devRows ? devRows : box);
      el('span', 'dia', row, i === sel ? '◆' : '');
      if (r.field) { drawField(row, i, i === sel, refocus); return; }
      const ml = el('span', 'ml', row, r.label);
      if (r.dev && !devRows) el('span', 'devtag', ml, 'Dev');
      if (r.value !== undefined) {
        const v = el('span', 'mv', row);
        const a = el('button', 'arr', v, '‹');
        el('span', 'val', v, r.value);
        const b = el('button', 'arr', v, '›');
        a.onclick = (e) => { e.stopPropagation(); sel = i; r.change(-1); sound('ui', { h: 21 }); draw(); };
        b.onclick = (e) => { e.stopPropagation(); sel = i; r.change(1); sound('ui', { h: 27 }); draw(); };
      } else if (r.detail && !(r.dev && devRows)) el('span', 'mdet', row, r.detail);
      if (r.slot) {
        const x = el('button', 'arr fdrop', row, '×');
        x.title = 'Delete this save';
        x.onclick = (e) => { e.stopPropagation(); sel = i; dropArmed(r.slot); };
      }
      row.onpointerenter = (e) => { if (e.pointerType === 'mouse' && sel !== i) { sel = i; disarm(); draw(); } };
      row.onclick = () => { if (sel !== i && touch) { sel = i; disarm(); draw(); return; } sel = i; activate(r); };
    });
    if (screen === 'saves') el('p', 'mtext muted', plate, (savesOf.slots?.length ? 'Latest is where you left off: the game saves as you play. Slots are the saves you made in the Esc menu.' : 'No slots yet. In the world, Esc and Save game keeps one. Latest is where you left off.') + (savesOf.autos?.length ? ' Autosaves are kept every five minutes and when you leave, the last five.' : ''));
    if (note) el('p', 'fnote', plate, note);

    drawSide(list[sel]);
    drawButtons(list[sel]);
    // the character in the middle
    const chosen = screen === 'list' ? list[sel]?.char : screen === 'saves' ? savesOf : screen === 'title' ? cont() : null;
    // making one: the spirit looked at, or the one chosen, shows in the marks they carry
    const markOf = screen === 'create' ? (made.step === 0 ? list[sel]?.cls?.id : made.cls) : screen === 'test' ? test.card?.cls : chosen?.cls;
    stand(screen === 'create' ? made.look : screen === 'test' ? test.card?.look : chosen?.look || null, markOf || null);
    scene.studio.light(markOf ? SPIRIT_LIGHT[markOf] : null);
    // Fly: the chosen ship on the pad
    if (screen === 'fly') showShip(flight.design);
    else showShip(null);
  }

  function drawField(row, i, chosen, refocus) {
    const isName = screen === 'create';
    const f = el('input', 'field', row);
    f.maxLength = isName ? NAME_MAX : 9;
    f.placeholder = isName ? 'Your name' : 'Roll number, then Enter';
    f.value = isName ? made.name : test.typing;
    f.spellcheck = false; f.autocomplete = 'off';
    if (!isName) f.inputMode = 'numeric';
    f.oninput = () => {
      if (isName) { made.name = f.value; note = ''; drawButtons(); }
      else test.typing = f.value;
      drawSide(rows()[sel]);
    };
    f.onfocus = () => { if (sel !== i) { sel = i; draw(true); } };
    field = f;
    if (chosen && (refocus || document.activeElement === document.body) && !touch) setTimeout(() => f.focus({ preventScroll: true }), 0);
  }

  function drawDelete(plate) {
    el('p', 'mtext', plate, `Type ${doomed.name} to delete them and their world for good.`);
    const f = el('input', 'field', plate);
    f.maxLength = NAME_MAX; f.spellcheck = false; f.autocomplete = 'off';
    f.value = doomText;
    f.oninput = () => { doomText = f.value; drawButtons(); };
    field = f;
    if (!touch) setTimeout(() => f.focus({ preventScroll: true }), 0);
  }

  // The detail plate on the right: the one place for the chosen row's words.
  function drawSide(r) {
    // the same plate drawn again (looking through abilities) keeps where it was scrolled to
    const was = right.firstChild?.dataset.key === screen + made.step ? right.firstChild.scrollTop : 0;
    right.replaceChildren();
    queueMicrotask(() => { if (right.firstChild) { right.firstChild.dataset.key = screen + made.step; right.firstChild.scrollTop = was; } });
    const p = el('div', 'fplate plate', right);
    if (screen === 'create' && made.step === 0) {
      const c = r?.cls || clsOf(made.cls);
      if (!c) { p.remove(); return; }
      drawSpirit(p, c);
      return;
    }
    if (screen === 'create' && made.step === LAST) {
      // the whole character, as it will be made
      const k = clsOf(made.cls), past = pastOf(made.past);
      el('div', 'fhead', p, made.name.trim() || 'Unnamed');
      const card = el('div', 'fstats', p);
      const line = (name, v) => { el('span', 'muted', card, name); el('span', 'fsv', card, v); };
      if (k) line('Spirit', `${k.spirit}, ${k.name}`);
      if (past) line('Before', past[1]);
      line('Look', ['heights', 'builds', 'cloaks', 'wraps'].map((g, i) => looks[g]?.find((x) => x[0] === made.look[['height', 'build', 'cloak', 'wrap'][i]])?.[1].toLowerCase()).filter((w) => w && w !== 'none').join(', '));
      const problem = made.name.trim() ? nameProblem(made.name, roster) : '';
      el('p', problem ? 'fnote' : 'muted fout', p, problem || 'Two to sixteen letters. Enter goes in, and the last boat brings you ashore.');
      return;
    }
    if (screen === 'create' && made.step === 2) {
      const x = pastOf(r?.past);
      if (!x) { p.remove(); return; }
      el('div', 'fhead', p, x[1]);
      el('p', 'fline', p, x[2]);
      el('p', 'muted fout', p, 'No numbers come with it. People here may ask, later, and you will have an answer.');
      return;
    }
    if (screen === 'create' && made.step === 1) {
      const k = clsOf(made.cls);
      const h = el('div', 'fhead', p, k ? k.name : 'Look');
      if (k) h.prepend(lightChip(k.id));
      if (k?.marks) el('p', 'fline', p, k.marks);
      el('p', 'muted', p, 'The cloak is the Seeker\'s gold, in every weather. What you carry is your spirit\'s.');
      return;
    }
    if (screen === 'test' && test.card) {
      const c = test.card, k = clsOf(c.cls);
      el('div', 'fhead', p, `Roll ${c.roll}`);
      el('div', 'fbig', p, `${c.name} · ${k?.name || '?'} ${c.level}`);
      if (k) k.trees.forEach(([name], i) => { const t = el('div', 'ftree', p); el('span', null, t, name); el('span', 'val', t, String(c.points[i])); });
      const s = el('div', 'ftree desc', p); el('span', null, s, 'Ship '); el('span', 'muted', s, `the ${c.ship.hull} "${c.ship.name}"`);
      const lk = el('div', 'ftree desc', p); el('span', null, lk, 'Look ');
      el('span', 'muted', lk, ['heights', 'builds', 'cloaks'].map((g, i) => looks[g].find((x) => x[0] === c.look[['height', 'build', 'cloak'][i]])?.[1].toLowerCase()).join(', '));
      el('p', 'muted fout', p, 'The same number and pins give the same character.');
      return;
    }
    if (screen === 'fly') {
      const id = designs[flight.design], d = data.ships.designs[id], w = data.shipWords?.[id] || {};
      el('div', 'fhead', p, w.name || id);
      if (w.line) el('p', 'fline', p, w.line);
      const up = (t) => Math.min(flight.level, data.ships.upgrades[t].length);
      for (const [name, v] of [['Speed', d.speed * (1 + 0.12 * up('engine'))], ['Boost', d.boost * (1 + 0.1 * up('engine'))], ['Turn', d.turn * (1 + 0.15 * up('wings'))]]) {
        const t = el('div', 'ftree', p); el('span', null, t, name); el('span', 'val', t, v.toFixed(v < 5 ? 2 : 1));
      }
      const roof = d.small ? `${d.overTrees ?? 9} m over the trees` : `${9 + (d.high ?? 70)} m over the trees`;
      { const t = el('div', 'ftree', p); el('span', null, t, 'Ceiling'); el('span', 'val', t, roof); }
      el('p', 'muted fout', p, 'A fresh world, nowhere saved, with every ship built. You start in the air. L lands, C turns the camera, Esc and Main menu come back here.');
      return;
    }
    if (screen === 'guide' && r?.guide) {
      p.classList.add('fguide');
      const h = el('div', 'fhead', p); el('span', null, h, r.guide.title); el('span', 'devtag', h, 'Dev');
      for (const [name, what] of r.guide.items) { const t = el('div', 'gitem', p); el('b', null, t, name); el('span', 'muted', t, what); }
      return;
    }
    if ((screen === 'list' && r?.char) || (screen === 'title' && r?.cont) || screen === 'saves') {
      const c = r?.char || r?.cont || savesOf, k = clsOf(c.cls);
      const h = el('div', 'fhead', p, screen === 'title' ? 'Last played' : c.name);
      if (k) h.prepend(lightChip(k.id));
      if (screen === 'title') el('div', 'fbig', p, c.name);
      el('p', null, p, c.mode === 'test' ? describe(c) : k ? `${k.name} · ${k.spirit}` : 'No spirit yet');
      const card = el('div', 'fstats', p);
      const line = (name, v) => { el('span', 'muted', card, name); el('span', 'fsv', card, v); };
      line('Played', ago(c.played));
      line('Saved', c.mode === 'story' || c.mode === 'test' ? `${lastSaved(c)}, as you play` : 'never');
      if (c.mode === 'story') line('Slots', `${c.slots?.length || 0} of ${MAX_SLOTS}`);
      if (c.mode === 'story' && c.autos?.length) line('Autosaves', `${c.autos.length}, the last ${ago(c.autos[0].at)}`);
      return;
    }
    if (screen === 'list' && r?.make) {
      const n = storyChars(roster).length;
      el('div', 'fhead', p, 'New character');
      el('p', null, p, 'Choose a spirit, a look, a past and a name. Then the last boat brings you ashore.');
      if (n) el('p', 'fline', p, `This does not restart your game. ${n === 1 ? `${storyChars(roster)[0].name} and their world stay` : `Your ${n} characters and their worlds stay`} just as they are.`);
      el('p', 'muted', p, 'Each character has a world of their own, saved apart from the others.');
      return;
    }
    p.remove();
  }

  // A small square in the spirit's own cold light (gfx/marks.js).
  function lightChip(id) {
    const s = document.createElement('i');
    s.className = 'flight';
    s.style.background = css(SPIRIT_LIGHT[id] ?? 0xd6edf5);
    return s;
  }

  // Choosing a spirit: who it is, how the class fights, and the abilities of its first nine
  // levels, one of them opened up (left and right, or the pointer, choose which).
  function drawSpirit(p, c) {
    p.classList.add('fspiritplate');
    if (peekFor !== c.id) { peekFor = c.id; peek = 0; }
    const h = el('div', 'fhead', p);
    el('span', null, h, c.name);
    if (c.answers) el('span', 'fchip', h, fightsFrom(c));
    h.prepend(lightChip(c.id));
    el('p', 'fspirit', p, `${c.spirit}, ${c.where}.`);
    if (c.calling) el('p', 'fcall', p, c.calling);
    if (c.line) el('p', 'fline', p, c.line);
    if (c.marks) el('p', 'muted fmarks', p, c.marks);

    const stats = el('div', 'fstats', p);
    const stat = (name) => { el('span', 'muted', stats, name); return el('span', 'fsv', stats); };
    if (c.health) {
      const v = stat('Health'), bar = el('span', 'fbar', v);
      const k = Math.max(1, Math.round((c.health / most8) * 8));
      for (let i = 0; i < 8; i++) el('i', i < k ? 'h' : '', bar);
    }
    const mt = stat('Attunement');
    const bar = el('span', 'fbar', mt);
    for (let i = 0; i < 8; i++) el('i', i < c.magic ? 'm' : i < c.magic + c.tech ? 't' : '', bar);
    el('span', 'muted', mt, 'Instrument');
    el('span', null, stat('Outside fights'), c.outside);

    if (!c.answers) {
      el('div', 'fsec', p, 'Later, from level 10');
      for (const [name, what] of c.trees) { const t = el('div', 'ftree desc', p); el('span', null, t, name); el('span', 'muted', t, ' · ' + what); }
      el('p', 'fnote', p, 'This spirit does not answer yet.');
      return;
    }

    const sec = el('div', 'fsec', p);
    el('span', null, sec, 'Levels 1 to 9');
    if (!touch) { const k = el('span', 'muted', sec); el('span', 'kc', k, '‹ ›'); k.append('look'); }
    const lad = el('div', 'flad', p);
    c.abilities.forEach((a, i) => {
      const row = el('div', 'frung' + (i === peek ? ' sel' : '') + ' k' + a.kind, lad);
      el('span', 'flv', row, String(a.level));
      el('span', 'fan', row, a.name);
      el('span', 'fkind', row, KIND[a.kind]);
      const look = () => { if (peek !== i) { peek = i; drawSide(rows()[sel]); } };
      row.onpointerenter = (e) => { if (e.pointerType === 'mouse') look(); };
      row.onclick = look;
    });
    const a = c.abilities[peek];
    const box = el('div', 'fabout k' + a.kind, p);
    const bh = el('div', 'fabh', box);
    el('span', null, bh, a.name);
    el('span', 'muted', bh, `${KIND[a.kind]} · level ${a.level}`);
    el('p', null, box, a.about);
    el('p', 'muted', box, abilityFacts(a, { pieceName }).join(' · '));

    const later = el('p', 'muted fout', p, 'From level 10: ' + c.trees.map(([n, w]) => `${n}, ${w}`).join('; ') + '.');
    later.title = 'Not open yet';
  }

  // Buttons along the bottom: what the chosen row allows, with its key.
  function drawButtons(r = rows()[sel]) {
    foot.replaceChildren();
    const b = (label, key, fn, off = false) => {
      const x = el('button', 'btn' + (off ? ' off' : ''), foot);
      if (key && !touch) el('span', 'kc', x, key);
      el('span', null, x, label);
      x.disabled = off;
      x.onclick = () => { if (!off) { sound('ui', { h: 30 }); fn(); } };
    };
    if (screen === 'title') return;
    if (screen === 'list') {
      const c = r?.char;
      // the first button is what Enter does to the chosen row
      if (c) {
        b('Play', 'Enter', () => go(c));
        b('Saves', 'L', () => openSaves(c), !c.slots?.length && !c.autos?.length);
        b('Export', 'X', () => hooks.exportChar(c.id));
        b('Delete', 'Del', () => askDelete(c));
      } else if (r?.make) b('New character', 'Enter', newChar);
      b('Import', 'I', () => importInto('story'));
    } else if (screen === 'saves') {
      if (r?.slot) { b('Load', 'Enter', () => loadArmed(r.slot)); b('Delete save', 'Del', () => dropArmed(r.slot)); }
      else if (r?.auto) b('Load', 'Enter', () => loadArmed(r.auto, true));
      else b('Play', 'Enter', () => go(savesOf));
    } else if (screen === 'delete') {
      const ok = doomText.trim().toLowerCase() === doomed.name.toLowerCase();
      b('Delete for good', 'Enter', doDelete, !ok);
    } else if (screen === 'create') {
      const last = made.only || made.step === LAST;
      const can = made.step === 0 ? !!(r?.cls?.answers || clsOf(made.cls)) : made.step === 2 ? !!(r?.past || made.past) : made.step === LAST ? !nameProblem(made.name, roster) : true;
      b(last ? 'Enter the world' : 'Next', 'Enter', next, !can);
    } else if (screen === 'fly') {
      b('Fly', 'Enter', () => goFly());
    } else if (screen === 'test') {
      b('Go', 'Enter', goTest);
      b('Roll again', 'R', () => { reroll(); draw(); });
      b('Export', 'X', () => hooks.exportChar('test'), !roster.chars.some((c) => c.id === 'test'));
      b('Import', 'I', () => importInto('test'));
    }
    b('Back', 'Esc', back);
  }

  function openSaves(c) { savesOf = c; open('saves'); }
  function loadArmed(n, auto = false) {
    const key = (auto ? 'loada' : 'load') + n;
    const what = auto ? `the autosave from ${ago(savesOf.autos?.find((x) => x.n === n)?.at)}` : `slot ${n}`;
    if (armed !== key) { armed = key; note = `Load ${what}? ${savesOf.name} goes back to then: what was done since is lost.`; draw(); return; }
    armed = ''; note = '';
    sound('open');
    hooks.loadSlot(savesOf.id, n, auto);
  }
  async function dropArmed(n) {
    if (armed !== 'drop' + n) { armed = 'drop' + n; note = `Delete slot ${n} for good? Del again.`; draw(); return; }
    armed = ''; note = '';
    const a = await ask({ t: 'dropSlot', id: savesOf.id, n });
    if (a.roster) roster = a.roster;
    savesOf = roster.chars.find((c) => c.id === savesOf.id) || savesOf;
    sound('close');
    draw();
  }

  function askDelete(c) { doomed = c; doomText = ''; screen = 'delete'; note = ''; draw(true); }
  async function doDelete() {
    if (!doomed || doomText.trim().toLowerCase() !== doomed.name.toLowerCase()) return;
    const a = await ask({ t: 'delete', id: doomed.id });
    if (a.roster) roster = a.roster;
    doomed = null; sound('close');
    open('list');
  }

  function disarm() { if (armed) { armed = ''; note = ''; } }

  function activate(r) {
    if (!r) return;
    if (r.dim) { sound('error'); return; }
    if (r.act) r.act(); else if (r.change) { r.change(1); draw(); }
    else if (r.field) field?.focus();
    sound('ui', { h: 30 });
  }

  // ---------------------------------------------------------------- keys
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  window.addEventListener('keydown', (e) => {
    if (!on || hooks.blocked() || e.metaKey || e.ctrlKey || e.altKey) return;
    const c = e.code, list = rows(), r = list[sel];
    if (c === 'Escape') { e.preventDefault(); if (typing()) document.activeElement.blur(); back(); return; }
    if (typing()) {
      if (c === 'Enter') {
        e.preventDefault();
        if (screen === 'create') next();
        else if (screen === 'delete') doDelete();
        else if (screen === 'test') { const s = parseRoll(test.typing); if (s !== null) { reroll(s); test.typing = ''; draw(); } else { note = 'A roll number is eight digits, like 4817-2203.'; draw(); } }
        return;
      }
      if (c === 'ArrowUp' || c === 'ArrowDown') { document.activeElement.blur(); } else return;
    }
    if (screen === 'delete') return;
    let d = 0;
    if (c === 'ArrowDown' || c === 'KeyS') d = 1;
    if (c === 'ArrowUp' || c === 'KeyW') d = -1;
    if (d && list.length) {
      e.preventDefault();
      disarm();
      sel = (sel + d + list.length) % list.length;
      sound('ui', { h: 24 }); draw();
      if (list[sel]?.field && !touch) field?.focus();
      return;
    }
    if (r?.change && (c === 'ArrowRight' || c === 'KeyD' || c === 'ArrowLeft' || c === 'KeyA')) {
      e.preventDefault(); r.change(c === 'ArrowRight' || c === 'KeyD' ? 1 : -1); sound('ui', { h: c === 'ArrowRight' || c === 'KeyD' ? 27 : 21 }); draw(); return;
    }
    if (e.repeat) return;
    if (c === 'Enter' || c === 'Space') {
      e.preventDefault();
      if (screen === 'create' && made.step === 1 && c === 'Enter') { next(); return; }
      activate(r);
      return;
    }
    if (screen === 'saves') {
      if ((c === 'Delete' || c === 'Backspace') && r?.slot) dropArmed(r.slot);
    } else if (screen === 'list') {
      if (c === 'KeyL' && (r?.char?.slots?.length || r?.char?.autos?.length)) openSaves(r.char);
      else if (c === 'KeyN' && storyChars(roster).length < MAX_CHARS) newChar();
      else if (c === 'KeyX' && r?.char) hooks.exportChar(r.char.id);
      else if (c === 'KeyI') importInto('story');
      else if ((c === 'Delete' || c === 'Backspace') && r?.char) askDelete(r.char);
    } else if (screen === 'test') {
      if (c === 'KeyR') { reroll(); draw(); }
      else if (c === 'KeyX') hooks.exportChar('test');
      else if (c === 'KeyI') importInto('test');
    } else if (screen === 'create' && made.step === 1 && c === 'KeyR') { rollLook(); draw(); }
  });

  // ---------------------------------------------------------------- the camera, each frame
  // In the room (the title and the character screens) the camera stands about the character;
  // Fly looks at the ship on its pad over the world.
  const FACE = -0.5; // from here nothing stands between the camera and the character
  let yaw = FACE, dist = 16, pitch = 0.32;
  let roomYaw = FACE, roomDist = 6.8, roomPitch = 0.2; // the camera in the room
  const focus = [...start];
  const eye = new THREE.Vector3(), at = new THREE.Vector3();
  const padYaw = Math.atan2(start[0] - padX, start[1] - padZ);
  function frame(now, dt) {
    // making one: the figure turns slowly one way and back, so what is on its back shows
    const turn = screen === 'create' && made.step <= 1 ? Math.sin(now / 2600) * 2.2 : 0;
    scene.studio.on(inRoom());
    if (inRoom()) {
      // the title: further off and a little higher, turning slowly about the figure; the
      // other screens close in front of it
      const far = screen === 'title', k = Math.min(1, dt * 0.004);
      roomDist += ((far ? 6.8 : 4.4) - roomDist) * k;
      roomPitch += ((far ? 0.2 : 0.12) - roomPitch) * k;
      if (far) roomYaw += dt * 0.00005;
      else roomYaw += (Math.atan2(Math.sin(FACE - roomYaw), Math.cos(FACE - roomYaw))) * k; // the short way round
      scene.studio.aim(roomYaw, roomPitch, roomDist);
      if (fig) scene.studio.pose(fig, FACE + turn, now, dt);
      return;
    }
    const atPad = screen === 'fly';
    const close = screen !== 'title' && !atPad;
    const wantDist = atPad ? 34 : close ? 4.6 : 15, wantPitch = atPad ? 0.2 : close ? 0.1 : 0.3;
    const k = Math.min(1, dt * 0.003);
    focus[0] += ((atPad ? padX : start[0]) - focus[0]) * k;
    focus[1] += ((atPad ? padZ : start[1]) - focus[1]) * k;
    dist += (wantDist - dist) * k;
    pitch += (wantPitch - pitch) * k;
    if (close) yaw += (FACE - yaw) * k;
    else yaw += dt * (atPad ? 0.00008 : 0.00003);
    if (atPad && Math.abs(focus[0] - padX) < 2 && Math.abs(focus[1] - padZ) < 2) {
      // the ship is far bigger than a person, and hangs over the trees: the on-foot camera's
      // ceiling under the crowns would put us inside it
      // from the camp's side, a little above, swaying
      const gy = hover() + 3, cp = Math.cos(pitch);
      const y = padYaw + 0.35 * Math.sin(now / 9000);
      eye.set(padX * M + Math.sin(y) * cp * dist, gy + Math.sin(pitch) * dist, padZ * M + Math.cos(y) * cp * dist);
      scene.look(eye, at.set(padX * M, gy, padZ * M));
    } else scene.aim(focus[0], focus[1], yaw, pitch, dist, dt);
    if (model) { model.y = hover() + 0.6 * Math.sin(now / 1400); model.sync(now / 1000); }
    const [x, z] = start;
    if (fig) scene.pose(fig, x, z, yaw + turn, 0, false, now, dt);
  }

  async function refresh() { const a = await ask({ t: 'list' }); if (a.roster) roster = a.roster; }

  return {
    frame,
    get on() { return on; },
    async show(params) {
      await refresh();
      on = true;
      root.classList.add('on');
      document.body.classList.add('atfront');
      if (params?.has('story')) {
        const id = params.get('story');
        const c = roster.chars.find((e) => e.id === id);
        if (id === 'new') { newChar(); return; }
        if (c) { go(c); return; }
        open('list'); return;
      }
      if (params?.has('fly')) {
        const i = designs.indexOf(params.get('fly'));
        if (params.get('level')) flight.level = Math.max(0, Math.min(most, Number(params.get('level')) | 0));
        goFly(Math.max(0, i)); return;
      }
      if (params?.has('test')) {
        const s = parseRoll(params.get('test'));
        if (params.get('class')) test.pins.cls = params.get('class');
        const lv = Number(params.get('level'));
        if (lv) { test.pins.lo = lv; test.pins.hi = lv; }
        reroll(s ?? newSeed());
        goTest(); return;
      }
      open('title');
    },
    hide() {
      on = false;
      root.classList.remove('on');
      document.body.classList.remove('atfront');
      scene.studio.on(false);
      stand(null);
      showShip(null);
    },
    trouble(why) { note = why; draw(); },
  };
}
