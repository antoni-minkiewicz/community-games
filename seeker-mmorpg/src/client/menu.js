// The Esc menu, after Low Pass's pause menu (lowpass/src/ui/menu.js): rows of one width, the
// chosen one lit and marked with a diamond, a choice among values as one row ( ‹ value › ).
// Everything by keyboard, pointer or touch. The world does not stop while it is open: others
// go on walking; you only stand still.
//
// The settings are kept in this browser (localStorage) and applied through apply().
// Keys: Esc opens and closes it, F switches full screen, H hides the interface.

import { GUIDE } from './guide.js';
import { GIANTS } from './gfx/horizon.js';
import { MAX_SLOTS, ago } from '../roster.js';

const KEEP = 'seeker-mmorpg-settings';
// how far you see: near on a phone (the near land alone), far elsewhere (gfx/far.js)
const SIGHT = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'near' : 'far';
const DEFAULTS = {
  pixels: 'auto', fov: 52, bright: 1, cap: 0, fps: false, giants: GIANTS, sight: SIGHT,
  hud: 0.75, hudOn: true, look: 1, helper: true,
  master: 0.85, music: 0.85, sfx: 0.8, ambience: 0.5, voices: true, mute: false,
};
const SIGHTS = [['near', 'Near'], ['far', 'Far'], ['farthest', 'Farthest']];
const PIXELS = [['auto', 'Auto'], ['sharp', 'Sharp'], ['fine', 'Fine'], ['standard', 'Standard'], ['chunky', 'Chunky']];
const HUD = [[0.6, 'Smallest'], [0.75, 'Small'], [1, 'Medium'], [1.25, 'Large'], [1.5, 'Largest']];
const FOV = [45, 52, 60, 70, 80, 90];
const CAP = [[0, 'Off'], [60, '60'], [30, '30']];
const LOOK = [0.5, 0.75, 1, 1.25, 1.5, 2];

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
};

// keep them in this browser (the menu does on every change; the sound button by the map too)
export function keepSettings(s) { try { localStorage.setItem(KEEP, JSON.stringify(s)); } catch { /* private window */ } }

export function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { /* none kept */ }
  return { ...DEFAULTS, ...saved };
}

const canFullscreen = () => {
  const d = document.documentElement;
  return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(d.requestFullscreen || d.webkitRequestFullscreen);
};
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function setFullscreen(on) {
  const d = document.documentElement;
  try {
    let p = null;
    if (on && !isFullscreen()) p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen();
    else if (!on && isFullscreen()) p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
    p?.catch?.(() => {});
  } catch { /* not allowed here */ }
}

// s: the settings (loadSettings()); apply(s): put them into effect; audio: for the menu's
// sounds; input: paused while the menu is open; save: { export(), now(), kept(), mode(), list(),
// keep(n), load(n), drop(n) }: now() asks for a save, answered through saved({ ok, fly });
// kept(): this character keeps saves of their own (Story); list(), keep(n) and drop(n) are
// answered through slots({ slots, why }); load(n) leaves for the title and comes back in with
// that save; touch: a touch screen;
// atTitle(): true while the title and character screens are up, where Esc belongs to them and
// this menu is only Settings; toTitle(): save and go back to the title.
// dev: the Dev page's cheats, for trying things out: { ships: [names], spawn(i, level), kit(), wear(part),
// places: [[name, tile x, tile y]], go(x, y) }.
// tasks: what this character has ticked off (tasks.js), for the Guide's Things to do.
export function createMenu({ s, apply, audio, input, save, touch, escape, atTitle = () => false, toTitle = () => {}, dev = null, tasks = null }) {
  const root = el('div', 'menu', document.body);
  const panel = el('div', 'mpanel plate', root);
  let open = false, page = 'main', sel = 0;
  // the character's own saves, as the worker last told; slotWhy: why one could not be kept;
  // asking: a question over the menu ({ text, yes, fn, sel: 1 yes, 0 no }), for what loses
  // something (saving over a slot, loading, deleting); saidSaved: the line after a save
  let slots = [], autos = [], slotWhy = '', asking = null, saidSaved = '';
  const devPick = { ship: 0, level: 0, place: 0 };
  const UP_WORDS = ['None', '1', '2', 'Full'];
  root.addEventListener('pointerdown', (e) => { if (e.target === root) hide(); });

  const keep = () => keepSettings(s);
  const changed = () => { apply(s); keep(); };
  const sound = (name, o) => { if (audio.ctx) audio.play(name, o); };

  // A row with a value: steps through list (values, or [value, word] pairs) by d.
  function choice(label, key, list, word = (v) => String(v)) {
    const vals = list.map((x) => (Array.isArray(x) ? x[0] : x));
    const words = list.map((x) => (Array.isArray(x) ? x[1] : word(x)));
    let i = vals.indexOf(s[key]);
    if (i < 0) i = vals.reduce((b, v, j) => (Math.abs(v - s[key]) < Math.abs(vals[b] - s[key]) ? j : b), 0);
    return { label, value: words[i], change: (d) => { s[key] = vals[Math.max(0, Math.min(vals.length - 1, i + d))]; changed(); } };
  }
  const onOff = (label, key, on = 'On', off = 'Off') => ({ label, value: s[key] ? on : off, change: () => { s[key] = !s[key]; changed(); } });
  const pct = (label, key) => ({ label, value: `${Math.round(s[key] * 100)}%`, change: (d) => { s[key] = Math.max(0, Math.min(1, Math.round((s[key] + d * 0.05) * 100) / 100)); changed(); } });
  const go = (p) => () => { page = p; sel = 0; asking = null; slotWhy = ''; saidSaved = ''; if (p === 'save' || p === 'load') save.list(); render(); };
  // where Back goes from each page
  const SETTINGS = new Set(['video', 'interface', 'sound', 'controls']);
  const parent = () => (SETTINGS.has(page) && !atTitle() ? 'settings' : page.startsWith('guide-') ? 'guide' : 'main');
  const back = { label: 'Back', act: () => go(parent())() };
  // A row that asks first, in a box of its own over the menu: what will happen, Yes or No.
  const ask = (text, yes, fn) => () => { asking = { text, yes, fn, sel: 1 }; };
  function answer(yes) {
    const a = asking;
    asking = null;
    sound(yes ? 'ui' : 'close', { h: 30 });
    if (yes) a.fn();
    if (open) render();
  }
  const slotOf = (n) => slots.find((x) => x.n === n);
  const slotLine = (x) => [x.label, ago(x.at)].filter(Boolean).join(' · ');

  function rows() {
    switch (page) {
      case 'video': return [
        ...(canFullscreen() ? [{ label: 'Full screen', value: isFullscreen() ? 'On' : 'Off', change: () => setFullscreen(!isFullscreen()) }] : []),
        choice('Pixels', 'pixels', PIXELS),
        choice('How far you see', 'sight', SIGHTS),
        choice('Field of view', 'fov', FOV, (v) => `${v}°`),
        { label: 'Brightness', value: `${Math.round(s.bright * 100)}%`, change: (d) => { s.bright = Math.max(0.6, Math.min(1.6, Math.round((s.bright + d * 0.1) * 10) / 10)); changed(); } },
        choice('Frame rate limit', 'cap', CAP),
        onOff('Show frame rate', 'fps'),
        onOff('Mountains in the fog', 'giants', 'Shown', 'Hidden'),
        { label: 'Reset video', act: () => { for (const k of ['pixels', 'sight', 'fov', 'bright', 'cap', 'fps', 'giants']) s[k] = DEFAULTS[k]; changed(); render(); } },
        back,
      ];
      case 'interface': return [
        choice('Interface size', 'hud', HUD),
        onOff('Interface', 'hudOn', 'Shown', 'Hidden'),
        onOff('Quest helper', 'helper', 'On', 'Off'),
        choice('Look speed', 'look', LOOK, (v) => `${Math.round(v * 100)}%`),
        back,
      ];
      case 'sound': return [onOff('Sound', 'mute', 'Muted', 'On'), pct('Master', 'master'), pct('Music', 'music'), pct('Effects', 'sfx'), pct('Ambience', 'ambience'), onOff('Voices', 'voices', 'On', 'Muted'), back];
      case 'controls': return [back];
      case 'guide': return [...GUIDE.map((g) => ({ label: g.title, detail: g.tasks && tasks?.on ? `${tasks.count()} of ${tasks.total} done` : g.sub, act: go('guide-' + g.id) })), back];
      case 'dev': return [
        { label: 'Ship', value: dev.ships[devPick.ship], change: (d) => { devPick.ship = (devPick.ship + d + dev.ships.length) % dev.ships.length; } },
        { label: 'Upgrades', value: UP_WORDS[devPick.level], change: (d) => { devPick.level = Math.max(0, Math.min(3, devPick.level + d)); } },
        { label: 'Spawn ship beside me', act: () => { hide(); dev.spawn(devPick.ship, devPick.level); } },
        { label: 'Salvage kit', act: () => { dev.kit(); } },
        { label: 'Gain a level', act: () => { hide(); dev.level(); } },
        { label: 'Break every part', act: () => { hide(); dev.wear(1); } },
        { label: 'Every part nearly worn', act: () => { hide(); dev.wear(0.9); } },
        { label: 'Mend every part', act: () => { hide(); dev.wear(0); } },
        ...(dev.places?.length ? [
          { label: 'Place', value: dev.places[devPick.place][0], change: (d) => { devPick.place = (devPick.place + d + dev.places.length) % dev.places.length; } },
          { label: 'Go there', act: () => { hide(); const [, x, y] = dev.places[devPick.place]; dev.go(x, y); } },
        ] : []),
        back,
      ];
      case 'settings': return [
        { label: 'Video', act: go('video') },
        { label: 'Interface', act: go('interface') },
        { label: 'Sound', act: go('sound') },
        { label: 'Controls', act: go('controls') },
        back,
      ];
      case 'save': {
        const r = [];
        for (let n = 1; n <= MAX_SLOTS; n++) {
          const x = slotOf(n);
          r.push(x
            ? { label: `Slot ${n}`, detail: slotLine(x), act: ask(`Save over slot ${n}? What it holds now (${slotLine(x)}) is lost.`, 'Save over it', () => { slotWhy = ''; save.keep(n); }) }
            : { label: `Slot ${n}`, detail: 'Empty', empty: true, act: () => { slotWhy = ''; save.keep(n); } });
        }
        r.push(back);
        return r;
      }
      case 'load': {
        const r = slots.map((x) => ({
          label: `Slot ${x.n}`, detail: slotLine(x), slot: x.n,
          act: ask(`Load slot ${x.n}? You go back to when you saved it, and what came after is lost.`, 'Load it', () => { hide(); save.load(x.n); }),
        }));
        autos.forEach((x, i) => r.push({
          label: 'Autosave', group: i ? '' : 'Autosaves', detail: slotLine(x),
          act: ask(`Load the autosave from ${ago(x.at)}? You go back to then, and what came after is lost.`, 'Load it', () => { hide(); save.load(x.n, true); }),
        }));
        r.push(back);
        return r;
      }
      default: {
        if (page.startsWith('guide-')) return [back];
        if (atTitle()) return [
          { label: 'Video', act: go('video') },
          { label: 'Interface', act: go('interface') },
          { label: 'Sound', act: go('sound') },
          { label: 'Controls', act: go('controls') },
          { label: 'Back', act: hide },
        ];
        const kept = save.kept();
        return [
          { label: 'Resume', act: hide },
          ...(kept ? [
            { label: 'Save game', detail: slots.length ? `${slots.length} of ${MAX_SLOTS} slots` : '', act: go('save') },
            { label: 'Load game', detail: slots.length || autos.length ? '' : 'no saves yet', dim: !slots.length && !autos.length, act: go('load') },
          ] : []),
          { label: 'Settings', act: go('settings') },
          ...(save.mode() !== 'fly' ? [{ label: 'Export character', detail: 'to a file', act: () => { save.export(); } }] : []),
          { label: 'Main menu', act: () => { hide(); toTitle(); } },
          { label: 'Guide', dev: true, act: go('guide') },
          ...(dev ? [{ label: 'Cheats', dev: true, act: go('dev') }] : []),
        ];
      }
    }
  }

  const mainNote = () => {
    const m = save.mode();
    if (m === 'fly') return 'Nothing is kept in Fly. The world goes on while this is open.';
    if (m === 'test') return 'Saved as you play. The world goes on while this is open.';
    return 'Saved as you play. Save game keeps a copy in a slot to come back to. The world goes on while this is open.';
  };
  const NOTES = {
    save: 'Choose a slot. Your game also saves itself as you play: a slot is a copy you can go back to.',
    load: 'Loading a save takes you back to then. The game also keeps an autosave every five minutes and when you leave, the last five of them.',
    guide: 'For trying this build: what is in, what to try, and what is still being made.',
    video: 'Pixels: Sharp draws the most, Chunky the least. Auto is Standard, made coarser for a while if the game runs slowly. Mountains in the fog: the tops of far mountains stand clear over the fog as pale shapes, or the fog takes them too.',
    dev: 'Cheats for trying things out. They change this world: a Story character keeps what they do.',
    interface: 'Interface size is the size of the panels and text. H hides the interface, and shows it again. Quest helper: the arrow, the beam and the quest marks on the maps that lead you to what a quest wants. G turns it on and off.',
  };
  const KEYS = touch
    ? [['Left thumb', 'move'], ['Drag', 'look'], ['Pinch', 'come closer or step back'], ['Tap', 'pick or take what you tap, when it is near'], ['Jump', 'jump'], ['Menu', 'this menu']]
    : [['W A S D', 'move (W is away from the camera)'], ['Space', 'jump'], ['E', 'pick, take, talk or fight what is nearest'], ['1 - 6', 'your abilities, on what you fight or the nearest creature'], ['1 - 9', 'in a conversation, choose an answer'], ['Esc', 'in a conversation, go back, then say goodbye'], ['Enter', 'talk'], ['M', 'the map: where your quests lead, and your own mark'], ['Click a quest', 'follow it: an arrow, a beam, a place on the map'], ['T B J K', 'roll up the talk, the backpack, the quests, the skills'], ['Drag', 'look around'], ['Wheel', 'come closer or step back, all the way to your own eyes'], ['Click', 'pick or take what you click, when it is near'], ['F', 'full screen'], ['G', 'the quest helper on or off'], ['H', 'hide the interface'], ['Esc', 'this menu']];

  function render() {
    panel.replaceChildren();
    const guide = page.startsWith('guide-') ? GUIDE.find((g) => 'guide-' + g.id === page) : null;
    panel.classList.toggle('devmode', page === 'guide' || page === 'dev' || !!guide);
    const TITLES = { save: 'Save game', load: 'Load game', dev: 'Cheats' };
    const head = el('div', 'mhead', panel, guide ? guide.title : page === 'main' ? (atTitle() ? 'Settings' : 'Menu') : TITLES[page] || page[0].toUpperCase() + page.slice(1));
    if (page === 'dev') el('span', 'devtag', head, 'Dev');
    if (page === 'guide' || guide) el('span', 'devtag', head, 'Dev');
    if (guide) {
      const t = el('div', 'mtext', panel);
      guide.items.forEach(([name, what], i) => {
        const id = guide.tasks?.[i], ticked = id && tasks?.on && tasks.done(id);
        const r = el('div', 'gitem' + (id && tasks?.on ? ' task' + (ticked ? ' ticked' : '') : ''), t);
        if (id && tasks?.on) el('span', 'tick', r, ticked ? '✓' : '');
        let more = '';
        if (id === 'talk' && tasks?.on && !ticked && tasks.talked()) more = ` (${tasks.talked()} of ${tasks.people} so far)`;
        el('b', null, r, name); el('span', 'muted', r, what + more);
      });
    } else if (page === 'controls') {
      const t = el('div', 'mtext', panel);
      for (const [k, v] of KEYS) { const r = el('div', 'krow', t); el('span', 'kc', r, k); el('span', 'muted', r, v); }
    } else if (page === 'main' && !atTitle()) {
      if (saidSaved) el('p', 'mtext mdone', panel, saidSaved);
      el('p', 'mtext muted', panel, mainNote());
    }
    else if (NOTES[page] && !(page === 'main' && atTitle())) el('p', 'mtext muted', panel, NOTES[page]);
    if ((page === 'save' || page === 'load') && slotWhy) el('p', 'mtext mwarn', panel, slotWhy);
    if (page === 'load' && !slots.length && !autos.length) el('p', 'mtext muted', panel, 'No saves yet. Save game keeps one.');
    const list = rows();
    sel = Math.max(0, Math.min(list.length - 1, sel));
    const box = el('div', 'mrows', panel);
    list.forEach((r, i) => {
      if (r.dev && !list[i - 1]?.dev) el('div', 'mgroup', box, 'For testing');
      if (r.group) el('div', 'mgroup plain', box, r.group);
      const row = el('div', 'mrow' + (i === sel ? ' sel' : '') + (r.dev ? ' dev' : '') + (r.dim ? ' dim' : '') + (r.empty ? ' empty' : ''), box);
      el('span', 'dia', row, i === sel ? '◆' : '');
      const ml = el('span', 'ml', row, r.label);
      if (r.detail) el('span', 'muted', row, r.detail);
      if (r.slot) {
        const x = el('button', 'arr mdrop', row, '×');
        x.title = 'Delete this save';
        x.onclick = (e) => { e.stopPropagation(); sel = i; dropArmed(r.slot); render(); };
      }
      if (r.value !== undefined) {
        const v = el('span', 'mv', row);
        const l = el('button', 'arr', v, '‹');
        el('span', 'val', v, r.value);
        const rr = el('button', 'arr', v, '›');
        l.onclick = (e) => { e.stopPropagation(); sel = i; r.change(-1); sound('ui', { h: 21 }); render(); };
        rr.onclick = (e) => { e.stopPropagation(); sel = i; r.change(1); sound('ui', { h: 27 }); render(); };
      }
      row.onpointerenter = (e) => { if (e.pointerType === 'mouse' && sel !== i) { sel = i; render(); } };
      row.onclick = () => { sel = i; if (r.dim) { sound('error'); return; } if (r.act) r.act(); else r.change(1); sound('ui', { h: 30 }); if (open) render(); };
    });
    root.querySelector('.mask')?.remove();
    if (asking) {
      const mask = el('div', 'mask', root);
      mask.onpointerdown = (e) => { if (e.target === mask) { e.stopPropagation(); answer(false); } };
      const box = el('div', 'plate', mask);
      el('p', 'mtext', box, asking.text);
      const btns = el('div', 'mbtns', box);
      const no = el('button', 'btn' + (asking.sel === 0 ? ' sel' : ''), btns, 'No');
      const yes = el('button', 'btn' + (asking.sel === 1 ? ' sel' : ''), btns, asking.yes);
      no.onclick = (e) => { e.stopPropagation(); answer(false); };
      yes.onclick = (e) => { e.stopPropagation(); answer(true); };
    }
  }

  function show() {
    if (open) return;
    open = true; page = 'main'; sel = 0; asking = null; slotWhy = ''; saidSaved = '';
    if (!atTitle() && save.kept()) save.list();
    input.pause(true);
    document.activeElement?.blur?.();
    root.classList.add('on');
    sound('open');
    render();
  }
  function hide() {
    if (!open) return;
    open = false;
    asking = null; root.querySelector('.mask')?.remove();
    input.pause(false);
    root.classList.remove('on');
    sound('close');
  }

  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  window.addEventListener('keydown', (e) => {
    if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!open) {
      if (e.repeat || atTitle()) return;
      if (e.code === 'Escape') { e.preventDefault(); if (!escape?.()) show(); }
      else if (e.code === 'KeyF') { e.preventDefault(); setFullscreen(!isFullscreen()); }
      else if (e.code === 'KeyH') { e.preventDefault(); s.hudOn = !s.hudOn; changed(); }
      else if (e.code === 'KeyG') { e.preventDefault(); s.helper = !s.helper; changed(); }
      return;
    }
    e.stopImmediatePropagation(); // the title's screens behind it do not hear the keys
    const c = e.code;
    if (asking) {
      e.preventDefault();
      if (e.repeat) return;
      if (c === 'Escape' || c === 'Backspace' || c === 'KeyN') answer(false);
      else if (c === 'KeyY') answer(true);
      else if (c === 'Enter' || c === 'Space' || c === 'KeyE') answer(asking.sel === 1);
      else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Tab'].includes(c)) { asking.sel ^= 1; sound('ui', { h: 24 }); render(); }
      return;
    }
    const list = rows(), r = list[sel];
    if (c === 'Escape' || c === 'Backspace') { e.preventDefault(); if (e.repeat) return; if (page !== 'main') go(parent())(); else hide(); return; }
    if (c === 'Delete' && r?.slot && !e.repeat) { e.preventDefault(); dropArmed(r.slot); render(); return; }
    if (c === 'KeyF' && !e.repeat) { setFullscreen(!isFullscreen()); return; }
    let d = 0;
    if (c === 'ArrowDown' || c === 'KeyS') d = 1;
    if (c === 'ArrowUp' || c === 'KeyW') d = -1;
    if (d) { e.preventDefault(); if (page === 'save' || page === 'load') slotWhy = ''; sel = (sel + d + list.length) % list.length; sound('ui', { h: 24 }); render(); return; }
    if (r?.change && (c === 'ArrowRight' || c === 'KeyD')) { e.preventDefault(); r.change(1); sound('ui', { h: 27 }); render(); return; }
    if (r?.change && (c === 'ArrowLeft' || c === 'KeyA')) { e.preventDefault(); r.change(-1); sound('ui', { h: 21 }); render(); return; }
    if (r?.dim && !e.repeat && (c === 'Enter' || c === 'Space' || c === 'KeyE')) { e.preventDefault(); sound('error'); return; }
    if (r && !e.repeat && (c === 'Enter' || c === 'Space' || c === 'KeyE')) { e.preventDefault(); if (r.act) r.act(); else r.change(1); sound('ui', { h: 30 }); if (open) render(); }
  });

  // In full screen, Chrome can let a quick Esc reach the page (holding Esc still leaves full
  // screen), so Esc opens the menu there too.
  document.addEventListener('fullscreenchange', () => {
    if (isFullscreen()) navigator.keyboard?.lock?.(['Escape']).catch(() => {});
    else navigator.keyboard?.unlock?.();
    if (open) render();
  });

  function dropArmed(n) {
    ask(`Delete slot ${n} for good? It cannot be brought back.`, 'Delete it', () => { slotWhy = ''; save.drop(n); })();
  }
  // The worker's answer about this character's saves.
  function setSlots(d) {
    slots = d.slots || [];
    if (d.autos) autos = d.autos;
    if (d.why) slotWhy = d.why;
    else if (d.saved) { slotWhy = ''; if (open && page === 'save') { page = 'main'; sel = 0; saidSaved = `Saved in slot ${d.saved}.`; sound('recorded'); } }
    if (open) render();
  }

  // A save asked for with now(): the page says so in a note; nothing here to change.
  function saved() { if (open) render(); }

  return { saved, slots: setSlots, show, hide, get open() { return open; }, toggle: () => (open ? hide() : show()) };
}
