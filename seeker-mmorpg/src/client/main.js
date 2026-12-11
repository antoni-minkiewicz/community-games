// Starts everything: the content, the host (through link.js), the picture, the keys, the
// interface. It turns the host's news into what is on the screen, and each frame moves your
// own character, places the others, and draws.

import { loadContent } from '../load-content.js';
import { C, S, ACT, NPC, NPC_BASE, DIALOG, PROTOCOL, WEAR, WEAR_PLACES, NOTE, TRIAL_IS, BARK, SHIP_STATE } from '../protocol.js';
import { STEP, AB, SPIRIT, classLevelOf, classXpFor } from '../sim/content.js';
import { UNIT, SHIFT, dist } from '../sim/motion.js';
import { connect } from './link.js';
import { createScene } from './gfx/scene.js';
import { createFx } from './gfx/fx.js';
import { loadHeights } from './gfx/horizon.js';
import { createInput } from './input.js';
import { createPanels } from './panels.js';
import { createMe } from './me.js';
import { createView } from './view.js';
import { createMenu, loadSettings, keepSettings } from './menu.js';
import { createFront } from './front.js';
import { Audio } from './audio/audio.js';
import { createBabble } from './audio/babble.js';
import { createFleet } from './fleet.js';
import { createTasks, hollowOf } from './tasks.js';
import { createNarration } from './narration.js';
import { createTrail, nearestArea } from './trail.js';
import { createAtlas, PLACES } from './atlas.js';
import { createBearing } from './bearing.js';
import { nextWork, createStuck } from './stuck.js';
import { wantedOdds } from '../sim/systems/quest.js';
import { isSeen } from '../sim/seen.js';
import { angleDelta } from './gfx/ship/math.js';
import { KIND, abilityFacts } from './abilities.js';
import { dress, portrait } from './gfx/gear/index.js';
import { testMapName, withTestMap } from '../test-map.js';
import { inflateBrowser } from '../sim/land/png.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const LOCK = 'seeker-mmorpg-solo';

// One tab at a time: a second tab would write over the first one's save.
function oneTab(strings, lost) {
  return new Promise((go) => {
    if (!navigator.locks) return go();
    const keep = () => new Promise(() => {});
    navigator.locks.request(LOCK, { ifAvailable: true }, (l) => {
      if (l) { go(); return keep(); }
      $('otherText').textContent = strings.ui.otherTab;
      $('takeOver').textContent = strings.ui.takeOver;
      $('other').hidden = false;
      $('takeOver').onclick = () => {
        $('other').hidden = true;
        navigator.locks.request(LOCK, { steal: true }, () => { go(); return keep(); }).catch(lost);
      };
      return undefined;
    }).catch(lost);
  });
}

async function boot() {
  const get = async (f) => {
    const r = await fetch(new URL('../../content/' + f, import.meta.url));
    if (!r.ok) throw new Error('could not load ' + f);
    return r;
  };
  const read = withTestMap(async (f) => (await get(f)).text(), new URL('../../', import.meta.url), testMapName(location.search));
  // the land's strip (src/sim/land/), made here a chunk at a time as the worker makes it; a
  // test map in its place has no land
  const readBytes = !testMapName(location.search) ? async (f) => new Uint8Array(await (await get(f)).arrayBuffer()) : null;
  const t0 = performance.now();
  const [content, classes, looks] = await Promise.all([loadContent(read, readBytes, inflateBrowser), read('classes.json').then((t) => JSON.parse(t).classes), read('looks.json').then(JSON.parse)]);
  console.info(`content and map in ${Math.round(performance.now() - t0)} ms`);
  const strings = content.raw.strings, ui = strings.ui, map = content.map;
  const HOLLOW = hollowOf(map);
  // The vat, from the map: where it stands, in tiles (its middle). It is by the camp.
  const vatAt = (() => {
    const name = content.opening?.vat, [sx, sy] = content.rules.start;
    for (let r = 0; name && r <= 60; r++) for (let y = sy - r; y <= sy + r; y++) for (let x = sx - r; x <= sx + r; x++) {
      if (Math.max(Math.abs(x - sx), Math.abs(y - sy)) === r && map.propNames[map.propAt(x, y)] === name) return [x + 0.5, y + 0.5];
    }
    return null;
  })();
  document.title = strings.game;
  // The Dev page's places to go to, in tiles: the camp, each spirit's cairn, the creatures,
  // and the hollow that only a ship reaches. The rules set you down on open ground nearest.
  const devPlaces = () => {
    const tile = (u) => Math.floor(u / UNIT);
    const out = [['The fire', ...content.rules.start]];
    const at = (id) => content.spawns.find((s) => s.id === id);
    for (const [id, name] of [['ise', 'Warden Ise'], ['maro', 'Surveyor Maro'], ['tam', 'Tam'], ['fen', 'Fen']]) if (at(id)) out.push([name, at(id).x, at(id).y]);
    if (vatAt) out.push(['The vat', Math.floor(vatAt[0]), Math.floor(vatAt[1])]);
    if (content.ships?.pad) out.push(['The landing pad', tile(content.ships.pad.x), tile(content.ships.pad.y)]);
    if (content.opening?.arrive) out.push(['The boat', ...content.opening.arrive.map(tile)]);
    content.opening?.spots.forEach((sp, c) => { if (sp) out.push([`${classes[c]?.name || 'A'} cairn`, tile(sp.x), tile(sp.y)]); });
    // the nearest of each kind of creature (the land's are named by their home)
    const [sx, sy] = content.rules.start;
    const nearest = (kind) => content.spawns.filter((s) => !s.trial && s.kind === content.npcKindId[kind])
      .reduce((b, s) => (!b || Math.hypot(s.x - sx, s.y - sy) < Math.hypot(b.x - sx, b.y - sy) ? s : b), null);
    for (const [kind, name] of [['marten', 'The martens'], ['thornback', 'The burn (thornbacks)']]) { const s = nearest(kind); if (s) out.push([name, s.x, s.y]); }
    if (HOLLOW) out.push(['The hollow (ship only)', ...HOLLOW.at]);
    // the strip's places, by their marks
    for (const [m, name] of [['wreck.door', 'The wreck\'s door'], ['ferry.quay', 'Ferry\'s quay (Oda)'], ['ford.cairn', 'The ford'], ['village.well', 'The empty village'], ['hull.camp', 'The hull field'], ['kiln.gate', 'Kiln'], ['hut.door', 'The last hut'], ['fogroad.hut', 'The fog road'], ['fogtop.cairn', 'The fog top'], ['watch.gate', 'The Watch']]) {
      if (map.marks?.[m]) out.push([name, ...map.marks[m]]);
    }
    return out;
  };

  let link = null, dead = false;
  const lost = () => { dead = true; link?.close(); panels?.trouble(ui.lost, true); };
  let panels = null, atlas = null;
  if (!testMapName(location.search)) await oneTab(strings, lost); // a test map keeps no save

  const scene = createScene($('world'), content);
  // The land past the fog, when the map is a window of a land: its origin comes with the map
  // (map.ox, map.oy), or from a test map's legend (src/test-map.js).
  const land = map.ox !== undefined ? { height: 'content/land/world/small/height.png', ox: map.ox, oy: map.oy } : content.raw.legend.land;
  if (land) loadHeights(new URL('../../' + land.height, import.meta.url))
    .then((h) => scene.horizon({ ...h, cellTiles: 16384 / h.size, originX: land.ox, originY: land.oy }))
    .catch((e) => console.warn('no horizon:', e.message));
  const input = createInput($('world'), $('stick'));
  // Low Pass's music and wind: started by the first key or touch, as browsers ask.
  const audio = new Audio();
  const babble = createBabble(audio); // the voices in a conversation
  if (params.has('mute')) audio.unlock = () => {};
  const wake = () => { audio.unlock(); audio.mood.title = front?.on ? 1 : 0; audio.mood.fog = 1; audio.mood.night = 0.6; };
  let front = null;
  window.addEventListener('keydown', wake);
  window.addEventListener('pointerdown', wake);
  let seq = 0;
  const send = (m) => { m[1] = ++seq; link.send(m); };
  // the character as the character panel shows them, dressed in what they wear
  let sitter = null;
  const drawSitter = (worn) => {
    sitter ??= scene.portraitFigure();
    worn.forEach((it, w) => dress(sitter.rig, w, it ? content.items[it].id : ''));
    sitter.pose(!!worn[WEAR.MAIN], !!worn[WEAR.OFF]);
    return portrait(sitter.g, 120, 200);
  };
  panels = createPanels(content, {
    // by a camp's fire, what is dropped is left on its offering stone
    onDrop: (slot) => send(campBy(me?.m.x, me?.m.y)?.stone ? [C.OFFER, 0, slot] : [C.DROP, 0, slot]),
    onSay: (text) => send([C.SAY, 0, text]),
    onMove: (a, b) => send([C.MOVE, 0, a, b]),
    onEquip: (slot) => { send([C.EQUIP, 0, slot]); audio.foley.step({ gain: 0.4 }); },
    onUnequip: (place, to) => send([C.UNEQUIP, 0, place, to]),
    onEat: (slot) => send([C.EAT, 0, slot]),
    portrait: drawSitter,
    onCast: (i) => castSlot(i),
    onTrack: (q) => track(q),
    onBlip: (page) => babble.blip(page.name, page.you),
  });
  for (const [id, key] of [['packTitle', 'backpack'], ['packToggle', 'backpack'], ['drop', 'drop'], ['troubleClose', 'close'], ['jump', 'jump']]) $(id).textContent = ui[key];
  $('say').placeholder = ui.talk;
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch) $('help').textContent = ui.helpTouch;
  else panels.keys($('help'), ui.keys);
  $('troubleClose').onclick = () => { $('trouble').hidden = true; };

  // ---------------------------------------------------------------- the menu and its settings
  const settings = loadSettings();
  let helperWas; // the quest helper (arrow, beam, quest marks on the maps), to say when it changes
  // The sound button by the small map: everything off and on again, kept with the settings
  // (the menu's Sound page has it too).
  const SPEAKER = '<path d="M1 3h2v2H1zM3 2h1v4H3zM4 1h1v6H4z"/>';
  const WAVES = '<path d="M6 3h1v2H6zM7 1h1v1H7zM8 2h1v4H8zM7 6h1v1H7z"/>';
  const CROSS = '<path d="M6 2h1v1H6zM8 2h1v1H8zM7 3h1v2H7zM6 5h1v1H6zM8 5h1v1H8z"/>';
  function showMute(off) {
    const b = $('muteBtn');
    b.innerHTML = `<svg viewBox="0 0 9 8" fill="currentColor" aria-hidden="true">${SPEAKER}${off ? CROSS : WAVES}</svg>`;
    b.classList.toggle('off', !!off);
    b.title = off ? (ui.soundOn || 'Sound on') : (ui.soundOff || 'Mute');
    b.setAttribute('aria-label', b.title);
  }
  $('muteBtn').onclick = (e) => { e.currentTarget.blur(); settings.mute = !settings.mute; keepSettings(settings); applySettings(settings); };
  const applySettings = (st) => {
    scene.settings({ pixels: st.pixels, hud: st.hud, cap: st.cap, fov: st.fov, giants: st.giants, sight: st.sight });
    $('world').style.filter = st.bright === 1 ? '' : `brightness(${st.bright})`;
    document.body.classList.toggle('nohud', !st.hudOn);
    if (panels && helperWas !== undefined && helperWas !== st.helper) panels.note(st.helper ? (ui.helperOn || 'Quest helper on') : (ui.helperOff || 'Quest helper off: G turns it back on'));
    helperWas = st.helper;
    $('fps').hidden = !st.fps;
    input.look = st.look;
    Object.assign(audio.vol, { master: st.master, music: st.music, sfx: st.sfx, ambience: st.ambience });
    audio.muted = !!st.mute;
    audio.applyVolumes();
    showMute(st.mute);
    babble.on = st.voices;
  };
  applySettings(settings);
  // Things to do (tasks.js), ticked from what the host tells the page.
  const tasks = createTasks({
    onTick: (name, n, of) => { panels.note(`${ui.ticked || 'Done'}: ${name} · ${n} of ${of}`); audio.play('recorded'); },
  });
  // Lines with no speaker, once per character (narration.js).
  const narration = createNarration({ say: (text) => panels.narrate(text) });
  const menu = createMenu({
    tasks,
    s: settings, apply: applySettings, audio, input, touch, escape: () => (atlas?.close() ? true : panels?.spiritOpen ? (panels.toggleSpirit(false), true) : fleet?.escape() || panels.escapeDialog()),
    atTitle: () => !!front?.on,
    save: {
      export: () => link.control({ t: 'export' }),
      now: () => link.control({ t: 'save', reply: true }),
      // the character's own saves (roster.js): only a Story character keeps them
      kept: () => playing?.mode === 'story',
      mode: () => playing?.mode || null,
      list: () => link.control({ t: 'slots' }),
      keep: (n) => link.control({ t: 'saveSlot', n, label: slotLabel() }),
      load: (n, auto = false) => link.control({ t: 'loadSlot', id: playing.id, n, auto }),
      drop: (n) => link.control({ t: 'dropSlot', id: playing.id, n }),
    },
    toTitle: () => { $('trouble').hidden = true; link.control({ t: 'menu' }); },
    dev: {
      ships: Object.keys(content.raw.ships.designs).map((id) => strings.ships?.[id]?.name || id),
      spawn: (design, level) => link.control({ t: 'dev', what: 'ship', design, level }),
      kit: () => link.control({ t: 'dev', what: 'kit' }),
      wear: (part) => link.control({ t: 'dev', what: 'wear', part }),
      places: devPlaces(),
      go: (x, y) => link.control({ t: 'dev', what: 'go', x, y }), ship: (design, level = 0) => link.control({ t: 'dev', what: 'ship', design, level }), wear: (part) => link.control({ t: 'dev', what: 'wear', part }),
      level: () => link.control({ t: 'dev', what: 'level' }),
    },
  });
  // A save's line: the level and where you stood, as the map says it.
  function slotLabel() {
    const lv = $('xpLvl').textContent.trim(), where = $('miniWhere').textContent.trim();
    return [lv && `Level ${lv}`, where].filter(Boolean).join(' · ');
  }
  // the worker labels its autosaves with the same line, so it is told it now and then
  setInterval(() => { if (playing?.mode === 'story') link.control({ t: 'here', label: slotLabel() }); }, 15000);
  if (touch) $('menuBtn').textContent = ui.menu;
  else panels.keys($('menuBtn'), [['Esc', ui.menu]]);
  $('menuBtn').onclick = () => menu.toggle();

  // ---------------------------------------------------------------- what the page knows
  let you = -1, tickMs = 250, me = null, myFig = null, myFace = 0, myAct = null, waitRelease = false;
  // The creature you are locked on to (-1: none) and whether you mean to fight it: once
  // locked, attacks and abilities go to it until you choose another, and a fight it walked
  // out of starts again when you stand within reach.
  let locked = -1, engaged = false, lockTry = 0;
  const view = createView(content);
  const figs = new Map(); // who -> figure
  const figOf = (who) => (who === you ? myFig : figs.get(who));
  // A blow by who at target, for the body: on yourself a call, from afar a cast or a shot,
  // up close a swing. reach (paces), when known, settles it; else how far apart they stand.
  const blow = (who, target, reach) => {
    const f = figOf(who);
    if (!f) return;
    const at = (w) => (w === you ? me && [me.m.x / UNIT, me.m.y / UNIT] : view.ents.has(w) && [view.ents.get(w).rx, view.ents.get(w).ry]);
    const a = at(who), b = at(target);
    const far = reach !== undefined ? reach > 2 : a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 2;
    scene.strike(f, performance.now(), target === who || reach === 0 ? 'call' : far ? 'cast' : 'swing');
  };
  const labels = new Map(); // who -> element
  const things = new Map(); // id on the ground -> { mesh, x, y, item }
  const nodeUntil = new Map(); // node -> the tick it is ready again
  const wornBy = new Map(); // who -> what they wear, per place (item numbers)
  const wearOn = (who, f) => { const w = wornBy.get(who); if (f && w) w.forEach((it, place) => scene.wear(f, place, it ? content.items[it].id : '')); };
  const mine = { said: '', saidAt: 0 };
  const xpSeen = new Map(); // skill -> total, to hear a gain
  const quests = new Map(); // quest -> [stage, count]
  let joined = false, talkedAt = -1e9, dialogWho = -1;
  // your class, as the host tells it (systems/class.js): the spirit, bonded yet, experience;
  // Bond and Heat as stored with their ticks; each ability's ready tick; the trial
  let mostHp = 0, levelHp = 0; // most health as last told; what it was when a level was just gained
  let heldLevel = null; // a level gained while talking, shown when the talk is over
  // going up: the card, the light, its own sound, and the new abilities glowing on the bar
  function showLevel(card) {
    panels.levelUp(card);
    fx.rise(you);
    audio.play('level');
    panels.freshen(card.fresh);
  }
  const klass = { cls: 0, bonded: 0, cxp: 0, bond: 100, bondAt: 0, heat: 0, heatAt: 0, lock: 0, shield: 0, rootUntil: 0, planted: 0, waits: new Map(), trial: false, wave: 0, seen: false };
  const beat = content.rules.beat;
  const myClass = () => (klass.cls ? content.classes[klass.cls - 1] : null);
  const myClassText = () => (klass.cls ? classes[klass.cls - 1] : null);
  const myLevel = () => classLevelOf(klass.cxp);
  // the spirit and where it lives, put into the opening's words
  const fill = (text) => {
    const c = myClassText();
    const sp = c?.spirit || 'Your spirit';
    return (text || '').replaceAll('{Spirit}', sp).replaceAll('{spirit}', sp[0].toLowerCase() + sp.slice(1)).replaceAll('{where}', c?.where || 'nearby');
  };
  // What is on the bar, as the rules work it out: learned by your level, as far as the open
  // slots of each kind go; in a trial before bonding, what the spirit has handed you.
  function myBar() {
    const c = myClass();
    if (!c?.answers) return [];
    if (!klass.bonded) {
      const spot = content.opening?.spots[c.i];
      if (!klass.trial || !spot) return [];
      return c.abilities.map((_, a) => a).filter((a) => spot.waves.some((w, i) => w.gives === a && klass.wave >= i + 1));
    }
    return barAt(c, myLevel());
  }
  // the bar a bonded character of class c has at level L
  function barAt(c, L) {
    const open = [0, 0, 0], out = [];
    for (const [l, k] of c.slots) if (l <= L) open[k]++;
    c.abilities.forEach((ab, a) => { if (ab.level <= L && open[ab.kind] > 0) { open[ab.kind]--; out.push(a); } });
    return out;
  }
  // What going from level `from` to `to` gives: abilities new on the bar, slots opened.
  function gained(from, to) {
    const c = myClass(), t = myClassText();
    if (!c?.answers || !t) return { abilities: [], slots: [] };
    const had = new Set(barAt(c, from)), now = barAt(c, to);
    return {
      abilities: now.filter((a) => !had.has(a)).map((a) => ({ a, key: now.indexOf(a) + 1, name: classAbilityText(a)?.name || c.abilities[a].id, kind: c.abilities[a].kind })),
      slots: (t.slots || []).filter(([l]) => l > from && l <= to).map(([, k]) => k),
    };
  }
  const slotWords = (k) => (ui.slotOpened || 'A {kind} slot opens').replace('{kind}', (KIND[k] || k).toLowerCase());
  // The next level that brings something, and what: { level, words } or null
  function nextUnlock(L) {
    for (let n = L + 1; n <= 50; n++) {
      const g = gained(n - 1, n);
      if (g.abilities.length || g.slots.length) return { level: n, words: [...g.abilities.map((x) => x.name), ...g.slots.map((k) => `${KIND[k] || k} ${ui.slotWord || 'slot'}`)] };
    }
    return null;
  }
  const active = () => !!myClass()?.answers && (klass.bonded || klass.trial);
  const bondNow = (t) => Math.min(100, klass.bond + Math.floor((t - klass.bondAt) / beat) * (myClass()?.bondBack || 0));
  const heatNow = (t) => Math.max(0, klass.heat - Math.floor((t - klass.heatAt) / beat) * (myClass()?.cool || 0));
  const rootedNow = (t) => klass.rootUntil > t || klass.planted === 1;
  // how far your plain attack reaches: an arm, or further for a class that shoots
  function plainReach() {
    const c = myClass();
    if (!active()) return content.rules.reach;
    const plant = c.abilities.find((a) => a.plant);
    return Math.max(content.rules.reach, c.plain.reach + (klass.planted && plant ? plant.plant[0] * UNIT : 0));
  }
  function showClass() {
    const c = myClassText();
    const L = myLevel(), a = classXpFor(L), b = classXpFor(L + 1);
    panels.setClass(c?.name || '', L, (klass.cxp - a) / (b - a), !!klass.bonded);
    panels.setXpBar(c ? { name: c.name, level: L, xp: klass.cxp - a, need: b - a, bonded: !!klass.bonded, next: klass.bonded ? nextUnlock(L) : null } : null);
    const ab = myClass();
    const bar = myBar();
    panels.setBar(bar.map((i) => {
      const t = classAbilityText(i);
      return { a: i, name: ab.abilities[i] && (t?.name || ab.abilities[i].id), kind: ab.abilities[i].kind, about: t?.about || '', kindWord: t ? KIND[t.kind] : '', facts: t ? abilityFacts(t, factWords) : [] };
    }));
    panels.setSpirit(spiritModel(bar));
  }
  // The spirit panel (P): your class, how far along, and every ability of levels 1 to 9.
  const factWords = { beat, pieceName: (id) => (strings.items?.[id]?.name || id).toLowerCase() };
  function spiritModel(bar = myBar()) {
    const t = myClassText(), c = myClass();
    if (!t) return null;
    const L = myLevel(), a = classXpFor(L), b = classXpFor(L + 1);
    const open = { S: 0, T: 0 };
    for (const [l, k] of t.slots || []) if (l <= L && klass.bonded) open[k]++;
    const next = klass.bonded ? (t.slots || []).find(([l]) => l > L) || null : null;
    return {
      name: t.name, spirit: t.spirit, line: t.line, level: L, bonded: !!klass.bonded, xp: klass.cxp - a, need: b - a,
      bondBack: t.bondBack || 0, cool: t.cool || 0, open, next, trees: t.trees,
      // every ability as the class's words list it, the plain attack too (the rules keep that apart)
      abilities: (c?.answers ? t.abilities : []).map((w) => {
        const i = c.abilities.findIndex((x) => x.id === w.id), ab = c.abilities[i];
        const learned = w.kind === 'plain' || (klass.bonded ? w.level <= L : bar.includes(i));
        return { name: w.name, kind: w.kind, level: w.level, about: w.about || '', facts: abilityFacts(w, factWords), key: i >= 0 ? bar.indexOf(i) + 1 : 0, learned, noPiece: !!ab && ab.kind === AB.TECH && !panels.countItem(ab.piece) };
      }),
    };
  }
  const classAbilityText = (i) => myClassText()?.abilities?.find((x) => x.id === myClass()?.abilities[i]?.id);
  // what abilities and blows look like (gfx/fx.js); only your own class is known here
  const fx = createFx(scene.three, {
    groundY: scene.groundY, M: scene.M, ent: (w) => view.ents.get(w), tall: (w) => figs.get(w)?.tall ?? 2, you: () => you,
    beatMs: () => beat * tickMs, plain: (w) => (w === you && active() ? myClassText()?.abilities?.find((x) => x.kind === 'plain') : null),
    shield: () => klass.shield, rooted: () => rootedNow(hostNow()), planted: () => klass.planted === 1,
  });

  // ---------------------------------------------------------------- ships (fleet.js)
  let helpTimer = 0;
  let workWas = null; // who had work for you when the quest list was last drawn
  const showKeys = (list) => {
    if (touch) return;
    panels.keys($('help'), list || ui.keys);
    $('help').classList.remove('gone');
    clearTimeout(helpTimer);
    helpTimer = setTimeout(() => $('help').classList.add('gone'), list ? 9000 : 4000);
  };
  let fleet = null;
  fleet = createFleet({
    scene, content, send, input, panels, strings, audio, fx, hostNow: () => hostNow(),
    onMode: (m) => { showKeys(fleet?.keys() || (m === 'foot' ? null : [])); if (m === 'foot') myFig && (myFig.g.visible = true); },
  });

  // ---------------------------------------------------------------- the world's people
  const kindOfEnt = (e) => (e?.npc ? content.npcKinds[e.npc.kind] : null);
  const npcStrings = (e) => strings.npcs?.[kindOfEnt(e)?.id] || {};
  const questStrings = (q) => strings.quests?.[content.quests[q].id] || { steps: [] };
  const stageOf = (q) => quests.get(q)?.[0] ?? 0;
  const questDone = (q) => stageOf(q) > content.quests[q].steps.length;
  // '!' they have a quest for you, '?' they are part of one you are on, '' neither
  function questMark(kind) {
    for (let q = 0; q < content.quests.length; q++) {
      const st = stageOf(q), quest = content.quests[q];
      if (st >= 1 && st <= quest.steps.length) {
        const step = quest.steps[st - 1];
        if (step.npc === kind && step.type !== STEP.KILL) return '?';
      }
    }
    if (content.quests.some((qq, q) => qq.auto && stageOf(q) >= 1 && !questDone(q))) return ''; // nothing offered during the opening
    for (const q of content.npcKinds[kind].gives) {
      const quest = content.quests[q];
      if (quest.auto) continue;
      if (quest.ship && !fleet?.hasShip) continue; // too far to walk: offered once you have a ship
      if ((stageOf(q) === 0 || (quest.repeat && questDone(q))) && (quest.needs < 0 || questDone(quest.needs))) return '!';
    }
    return '';
  }
  // A task your spirit has for you now (systems/quest.js spiritReady, as the page knows it):
  // its quest, or -1. A column of light stands over its place.
  function spiritOffer() {
    if (!klass.cls || !klass.bonded || content.quests.some((x, q) => x.auto && stageOf(q) >= 1 && !questDone(q))) return -1;
    return content.quests.findIndex((x, q) => x.giver === SPIRIT && x.where && x.cls === klass.cls && stageOf(q) === 0
      && myLevel() >= x.level && (x.needs < 0 || questDone(x.needs)));
  }
  function goalOf(q) {
    const st = stageOf(q), quest = content.quests[q];
    if (st < 1 || st > quest.steps.length) return '';
    const step = quest.steps[st - 1];
    let goal = fill(questStrings(q).steps[st - 1]?.goal || '');
    if (step.type === STEP.KILL) goal += ` (${quests.get(q)[1]}/${step.count})`;
    else if (step.type === STEP.USE && step.hold && quests.get(q)[1]) goal += ` (${ui.holding})`;
    else if (step.type === STEP.BRING) goal += ` (${Math.min(step.count, panels.countItem(step.item))}/${step.count})`;
    return goal;
  }
  // A thing to bring that does not come with every find or kill: how often it does, and from
  // what, so you know to search a good many (systems/quest.js wantedOdds). '' when it is sure.
  function searchHint(q) {
    const st = stageOf(q), quest = content.quests[q];
    const step = st >= 1 && st <= quest.steps.length ? quest.steps[st - 1] : null;
    if (!step || (step.type !== STEP.BRING && step.type !== STEP.HAVE) || panels.countItem(step.item) >= step.count) return '';
    const odds = wantedOdds(content, step.item);
    if (!odds.length || odds[0].inN < 2) return '';
    const byN = new Map();
    for (const o of odds) {
      const name = o.npc ? trailWords.npc(o.npc) : trailWords.node(o.node);
      if (!name) continue;
      if (!byN.has(o.inN)) byN.set(o.inN, []);
      if (!byN.get(o.inN).includes(name)) byN.get(o.inN).push(name);
    }
    const parts = [...byN].slice(0, 2).map(([n, names]) => `${names.join(', ')}: ${(ui.oneIn || '1 in {n}').replace('{n}', n)}`);
    return parts.length ? `${ui.rareFind || 'A rare find, keep searching'} (${parts.join(' · ')})` : '';
  }
  // ---------------------------------------------------------------- the quest trail and the maps
  // Where each quest leads (trail.js), which one is followed (a click on it in the list or on
  // the map; -1 is your own mark on the map; null, the first), and the maps (atlas.js).
  const trail = createTrail(content);
  let tracked = null, mark = null;
  const trailWords = {
    npc: (kind) => strings.npcs?.[content.npcKinds[kind].id]?.name || '',
    item: (i) => itemName(i),
    node: (kind) => strings.nodes[content.nodeKinds[kind].id]?.name || '',
    get spot() { return fill('{Spirit}'); },
    vat: ui.vat || 'The vat',
    mark: (q) => goalOf(q), // a place to go to: the step's own words
  };
  const activeQuests = () => content.quests.map((_, q) => q).filter((q) => stageOf(q) >= 1 && !questDone(q)).sort((a, b) => content.quests[b].auto - content.quests[a].auto);
  const followed = () => {
    if (tracked === -1 && mark) return -1;
    const list = activeQuests();
    if (list.length) return list.includes(tracked) ? tracked : list[0];
    return workLeads()?.length ? WORK : mark ? -1 : null;
  };
  // On no quest, the list has a lead to work instead (WORK): who offers some now (the mark over
  // their head), and your spirit while its column stands; the arrow goes to the nearest. With
  // nobody at all, the story has a hole (test/quest-chain.test.js should have caught it): said
  // plainly in a Story game, not left as an empty list.
  const WORK = -3;
  // [{ x, y, name }], or null while you are on a quest (or before the host has told you yours)
  function workLeads() {
    if (!joined || activeQuests().length) return null;
    const ents = [...view.ents.values()], out = [];
    content.npcKinds.forEach((k, kind) => {
      if (!k?.talk || questMark(kind) !== '!') return;
      const at = trail.personAt(kind, ents);
      if (at) out.push({ x: at[0], y: at[1], name: trailWords.npc(kind) });
    });
    const so = spiritOffer();
    if (so >= 0) { const w = content.quests[so].where; out.push({ x: w[0] + 0.5, y: w[1] + 0.5, name: fill('{Spirit}') }); }
    return out;
  }
  function workGoal(leads) {
    const names = [...new Set(leads.map((l) => l.name))];
    const who = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${ui.and} ${names.at(-1)}` : names[0];
    return ui.workFrom.replace('{who}', who);
  }
  let saidHole = false;
  // With nobody at all: what you finished last and what comes next (stuck.js), and a click opens
  // the box that says why, begins the next quest anyway, and copies a report.
  function stuckWork() {
    const ents = [...view.ents.values()];
    const w = nextWork({
      content, stageOf, questDone, hasShip: !!fleet?.hasShip, cls: klass.cls, bonded: !!klass.bonded, level: myLevel(),
      present: (kind) => !!trail.personAt(kind, ents),
    });
    w.done = questDone;
    return w;
  }
  const giverOf = (q) => (content.quests[q].giver === SPIRIT ? fill('{Spirit}') : trailWords.npc(content.quests[q].giver));
  const stuck = createStuck({
    words: ui, content, input,
    name: (q) => questStrings(q).name || content.quests[q].id,
    giver: giverOf,
    facts: () => [
      `Character: ${playing?.name || '?'}, ${myClassText()?.name || 'no class'}, ${slotLabel() || 'level ?'}${me ? ` at tile ${(me.m.x / UNIT) | 0}, ${(me.m.y / UNIT) | 0}` : ''}`,
      `Has a ship: ${fleet?.hasShip ? 'yes' : 'no'}; bonded: ${klass.bonded ? 'yes' : 'no'}; class level ${myLevel()}`,
    ],
    take: (q) => link.control({ t: 'dev', what: 'quest', q }),
  });
  function workRow(leads) {
    if (!leads) return null;
    if (leads.length) return { q: WORK, name: ui.findWork, goal: workGoal(leads), on: followed() === WORK };
    if (playing?.mode !== 'story') return null; // a test or a level jump starts mid-story: nobody may have work, and that is no hole
    const w = stuckWork();
    if (!saidHole) {
      saidHole = true;
      console.error('Seeker: on no quest and nobody offers one. Done:', content.quests.filter((_, q) => questDone(q)).map((x) => x.id).join(', '));
    }
    const lines = [];
    if (w.last >= 0) lines.push(ui.stuckLastLine.replace('{q}', questStrings(w.last).name || content.quests[w.last].id));
    const n = w.next[0];
    lines.push(n ? ui.stuckNextLine.replace('{q}', questStrings(n.q).name || content.quests[n.q].id).replace('{who}', giverOf(n.q)) : ui.stuckEnd);
    lines.push(ui.stuckClick);
    return { name: ui.noWork, goal: lines.join(' '), click: () => stuck.open(stuckWork()) };
  }
  function track(q) { tracked = q; refreshQuests(); }
  // The places worth flying to, for the bearing strip (bearing.js): the strip's named places
  // (each camp stands at one), in tiles.
  const bearing = createBearing();
  const flyPlaces = [];
  for (const [m, name] of PLACES) if (map.marks?.[m]) flyPlaces.push({ x: map.marks[m][0] + 0.5, y: map.marks[m][1] + 0.5, name });
  atlas = createAtlas({
    content, heightAt: scene.groundY,
    words: {
      map: ui.map, place: strings.place, touch, close: ui.close, here: ui.mapHere, mark: ui.yourMark, markHelp: ui.markHelp,
      noQuests: ui.noQuests, quests: ui.quests, finished: ui.questsFinished, keys: touch ? ui.mapKeysTouch : ui.mapKeys, legend: ui.mapLegend,
      node: (kind) => trailWords.node(kind), where: ui.mapWhere,
    },
    tileM: scene.M,
    onTrack: track,
    onMark: (p) => { mark = p; tracked = p ? -1 : tracked === -1 ? null : tracked; refreshQuests(); },
  });
  function trailModel() {
    const ents = [...view.ents.values()];
    const ctx = {
      ents, words: trailWords, have: (i) => panels.countItem(i), vat: vatAt, me: me ? [me.m.x / UNIT, me.m.y / UNIT] : null,
      spot: (() => { const sp = klass.cls && content.opening?.spots[klass.cls - 1]; return sp ? [sp.x / UNIT, sp.y / UNIT] : null; })(),
    };
    const quests = activeQuests().map((q) => ({ q, name: questStrings(q).name, goal: goalOf(q), target: trail.where(q, stageOf(q), ctx) }));
    const offers = [];
    content.npcKinds.forEach((k, kind) => { if (k?.talk && questMark(kind) === '!') offers.push(kind); });
    const finished = content.quests.map((_, q) => q).filter((q) => questDone(q)).map((q) => ({ q, name: questStrings(q).name }));
    const leads = workLeads();
    if (leads?.length) {
      const by = (l) => (ctx.me ? Math.hypot(l.x - ctx.me[0], l.y - ctx.me[1]) : 0);
      const near = leads.reduce((a, l) => (by(l) < by(a) ? l : a));
      quests.push({ q: WORK, name: ui.findWork, goal: workGoal(leads), target: { kind: 'spot', x: near.x, y: near.y, name: near.name } });
    }
    return { ents, quests, finished, givers: trail.givers(ents, offers), work: leads ? leads.map((l) => l.name).join() : null };
  }
  function refreshQuests() {
    const list = [];
    // a finished quest leaves the list (its note says so); the map's list keeps the finished
    for (let q = 0; q < content.quests.length; q++) {
      const st = stageOf(q);
      if (st < 1 || questDone(q)) continue;
      list.push({ q, name: questStrings(q).name, goal: goalOf(q), hint: searchHint(q), on: q === followed() });
      if (content.quests[q].auto) list.unshift(list.pop()); // the opening first
    }
    const work = workRow(workLeads());
    if (work) list.push(work);
    if (mark) list.push({ q: -1, name: ui.yourMark, goal: '', on: followed() === -1 });
    panels.setQuests(list);
  }
  function rewardText(q) {
    const quest = content.quests[q];
    const parts = quest.items.map(([i, n]) => (n > 1 ? `${n} × ` : '') + itemName(i));
    for (const [sk, n] of quest.xp) parts.push(`${n} ${strings.skills[content.skills[sk].id]?.name || ''}`);
    return parts.length ? `${ui.reward}: ${parts.join(', ')}` : '';
  }
  function setQuest(q, st, n) {
    const before = quests.get(q);
    quests.set(q, [st, n]);
    const now = performance.now();
    if (st > content.quests[q].steps.length) tasks.tick(content.quests[q].auto ? 'opening' : 'quest', !joined);
    const quiet = !joined || now - talkedAt < 1500; // the dialogue says it already
    if (joined && before && st > before[0]) questNarration(q, before[0], st);
    if (content.quests[q].giver === SPIRIT) { if (joined) spiritSays(q, before ? before[0] : 0, st); }
    else if (!quiet && before && st > before[0]) {
      if (questDone(q)) { panels.note(`${ui.questDone}: ${questStrings(q).name}`); audio.play('recorded'); }
      else {
        const done = questStrings(q).steps[before[0] - 1];
        panels.note(`${ui.stepDone}: ${done?.goal || ''}`); audio.play('gate', { i: st });
        // a step ended by walking or fighting has its words told here, as no conversation tells them
        if (done?.done && content.quests[q].steps[before[0] - 1]?.type !== STEP.TALK) panels.said(questStrings(q).name, done.done);
      }
    }
    refreshQuests();
  }
  // Your spirit's words as its task goes from stage `from` to `to` (no conversation says them):
  // what it asks as it begins, what it lets slip after a step, its last word; and, going back
  // a step (the stone gone cold), what was lost.
  function spiritSays(q, from, to) {
    const qs = questStrings(q), who = fill('{Spirit}'), n = content.quests[q].steps.length;
    if (to < from) {
      const lost = qs.steps[from - 1]?.lost;
      if (lost) panels.said(who, fill(lost));
      panels.note(qs.steps[to - 1]?.goal || '');
      audio.play('lost');
      return;
    }
    if (to === from) return;
    if (from === 0) {
      panels.note(`${ui.newQuest}: ${qs.name} · ${qs.steps[0]?.goal || ''}`);
      audio.play('open');
      if (qs.offer) panels.said(who, fill(qs.offer));
    }
    for (let s = Math.max(1, from); s < to; s++) if (qs.steps[s - 1]?.done) panels.said(who, fill(qs.steps[s - 1].done));
    if (to > n) {
      if (qs.done) panels.said(who, fill(qs.done));
      panels.note(`${ui.questDone}: ${qs.name}. ${rewardText(q)}`.replace(/\. $/, '.'));
      audio.play('recorded');
    } else if (from > 0) {
      panels.note(`${ui.stepDone}: ${qs.steps[from - 1]?.goal || ''}`);
      audio.play('gate', { i: to });
    }
  }
  // Lines said where you stand, the first time (narration.js): a creature with a "first" line
  // up close, a shrub while the opening runs, the boat gone, the first steps out of the camp.
  const fireAt = content.map.marks?.['start.fire'] || content.rules.start;
  function narrate(px, pz) {
    if (!joined || klass.trial) return;
    const N = strings.narration || {};
    for (const e of view.ents.values()) {
      if (!e.npc || e.downAt) continue;
      const id = content.npcKinds[e.npc.kind].id, first = strings.npcs?.[id]?.first;
      if (first && !narration.has(`first/${id}`) && Math.hypot(e.rx - px, e.ry - pz) <= 4) narration.once(`first/${id}`, first);
    }
    const opening = content.quests.findIndex((q) => q.auto);
    if (opening >= 0 && stageOf(opening) === 1 && content.opening && N.boat) {
      const [ax, ay] = content.opening.arrive;
      if (Math.hypot(ax / UNIT - px, ay / UNIT - pz) > 3) narration.once('boat', N.boat);
    }
    if (opening >= 0 && stageOf(opening) >= 1 && !questDone(opening) && N.shrub && !narration.has('shrub')) {
      const tx = Math.floor(px), ty = Math.floor(pz);
      for (let b = ty - 2; b <= ty + 2; b++) for (let a = tx - 2; a <= tx + 2; a++) {
        const n = map.nodeIdAt(a, b);
        if (n >= 0 && content.nodeKinds[map.nodes.kind[n]].id === 'shrub') narration.once('shrub', N.shrub);
      }
    }
    const boat = content.questId['last-boat'];
    if (boat !== undefined && stageOf(boat) >= 1 && N.leave && Math.hypot(fireAt[0] + 0.5 - px, fireAt[1] + 0.5 - pz) > 16) narration.once('leave', N.leave);
  }
  // A step just done that has a line of its own after it (strings.narration.steps:
  // "quest/step": the line, steps counted from 1).
  function questNarration(q, from, to) {
    const lines = strings.narration?.steps || {};
    for (let s = from; s < to; s++) {
      const id = `${content.quests[q].id}/${s}`;
      if (lines[id]) narration.once(id, lines[id], 1800);
    }
  }
  // What a person says, from the code the host sent, and the answers you may give.
  const asked = new Set(); // 'person/node/answer' chosen this visit, to dim when offered again
  function speak(m) {
    const [, who, what, q, s, line, node, ...opts] = m;
    if (what === DIALOG.END) { panels.closeDialog(); dialogWho = -1; return; }
    const e = view.ents.get(who);
    if (!e) return;
    const ns = npcStrings(e), kind = e.npc.kind, k = content.npcKinds[kind];
    tasks.talkedTo(k.id);
    const ds = strings.dialogue?.[k.id] || {};
    const qs = q >= 0 ? questStrings(q) : null;
    let text = '', goal = '';
    if (what === DIALOG.CHAT) {
      const lines = ns.chatter?.length ? ns.chatter : ['…'];
      text = lines[line % lines.length];
    } else if (what === DIALOG.NODE) {
      const nd = k.tree?.nodes[node];
      text = (nd && ds[nd.id]?.[nd.lines[line]?.id]) || '…';
    } else if (what === DIALOG.OFFER) {
      text = qs.offer;
      goal = `${ui.newQuest}: ${qs.name} · ${qs.steps[0]?.goal || ''}`;
      audio.play('open');
    } else if (what === DIALOG.ACCEPT) {
      text = qs.accepted || qs.steps[0]?.remind || '';
      goal = goalOf(q);
      audio.play('gate', { i: 0 });
    } else if (what === DIALOG.DECLINE) {
      text = qs.declined || '…';
    } else if (what === DIALOG.REMIND) {
      const step = content.quests[q].steps[s], ss = qs.steps[s] || {};
      const own = step.npc === kind || (step.type === STEP.KILL && content.quests[q].giver === kind);
      text = (own ? ss.remind : ss.nudge) || ss.remind || ss.nudge || '';
      goal = goalOf(q);
    } else if (what === DIALOG.STEP) {
      const next = qs.steps[s + 1] || {};
      text = qs.steps[s]?.done || (content.quests[q].steps[s + 1]?.npc === kind ? next.remind : next.nudge) || '';
      goal = `${ui.stepDone} · ${goalOf(q)}`;
      audio.play('gate', { i: s });
    } else if (what === DIALOG.DONE) {
      text = qs.done;
      goal = `${ui.questDone}: ${qs.name}. ${rewardText(q)}`.replace(/\. $/, '.');
      audio.play('recorded');
    }
    text = fill(text);
    // taking a quest on or finishing one ends the talk: their last word over their head and
    // in the talk log, what it means in a note
    if (what === DIALOG.ACCEPT || what === DIALOG.DONE) {
      if (text) panels.said(e.name, text);
      if (text) { panels.dialog(e.name, text, goal, [], { end: true, onClose: () => { dialogWho = -1; if (goal) panels.note(goal); } }); dialogWho = who; }
      else { panels.closeDialog(); dialogWho = -1; if (goal) panels.note(goal); }
      return;
    }
    // the answers: to a quest offered, or those of the node the talk is at
    const answers = [];
    const pick = (i, said) => () => { talkedAt = performance.now(); panels.said(strings.you, said); panels.youSay(strings.you, said); send([C.CHOOSE, 0, who, i]); };
    if (node === -2) {
      answers.push({ text: qs.accept || ui.accept, pick: pick(0, qs.accept || ui.accept) });
      answers.push({ text: qs.decline || ui.decline, pick: pick(1, qs.decline || ui.decline) });
    } else if (node >= 0 && k.tree) {
      const nd = k.tree.nodes[node];
      for (const i of opts) {
        const o = nd.options[i];
        if (!o) continue;
        const said = ds[nd.id]?.ask?.[o.id] ?? ui.answers?.[o.id] ?? o.id;
        // going back and leaving sit apart from the topics; a topic asked before is dimmed
        const kind = o.id === 'back' ? 'back' : o.id === 'bye' ? 'bye' : 'topic';
        const seen = `${k.id}/${nd.id}/${o.id}`;
        const go = pick(i, said);
        answers.push({ text: said, kind, asked: kind === 'topic' && asked.has(seen), pick: kind === 'topic' ? () => { asked.add(seen); go(); } : go });
      }
    }
    panels.dialog(e.name, text, goal, answers);
    panels.said(e.name, text);
    dialogWho = who;
  }

  // A number rising from whoever was struck.
  function pop(who, dmg, ow) {
    const e = who === you ? null : view.ents.get(who);
    const x = e ? e.rx : (me.m.x / UNIT), z = e ? e.ry : (me.m.y / UNIT);
    const tall = e ? (figs.get(who)?.tall ?? 2) : 2.15;
    const s = scene.toScreen(x, scene.groundY(x, z) + tall * 0.75, z);
    if (!s) return;
    const el = document.createElement('div');
    el.className = 'pop' + (dmg ? '' : ' miss') + (ow && dmg ? ' ow' : '');
    el.textContent = dmg ? String(dmg) : '·';
    el.style.left = s[0] + (Math.random() * 16 - 8) + 'px'; el.style.top = s[1] + 'px';
    $('labels').append(el);
    setTimeout(() => el.remove(), 900);
  }

  // A word rising over whoever an ability of yours touched: its name.
  function popText(who, text) {
    if (!text) return;
    const e = who === you ? null : view.ents.get(who);
    const x = e ? e.rx : (me.m.x / UNIT), z = e ? e.ry : (me.m.y / UNIT);
    const s = scene.toScreen(x, scene.groundY(x, z) + (e ? (figs.get(who)?.tall ?? 2) : 2.15) * 1.05, z);
    if (!s) return;
    const el = document.createElement('div');
    el.className = 'pop cast';
    el.textContent = text;
    el.style.left = s[0] + 'px'; el.style.top = s[1] + 'px';
    $('labels').append(el);
    setTimeout(() => el.remove(), 900);
  }

  // The host's time, in ticks, as the news tells it: the least delayed of the last few.
  const samples = [];
  let base = null;
  function clock(hostTime) {
    const s = performance.now() - hostTime * tickMs;
    if (base !== null && Math.abs(s - base) > 3 * tickMs) samples.length = 0;
    samples.push(s);
    if (samples.length > 8) samples.shift();
    base = Math.min(...samples);
  }
  const hostNow = () => (base === null ? 0 : (performance.now() - base) / tickMs);

  function removeThing(id) {
    const t = things.get(id);
    if (t) { scene.removeThing(t.mesh); things.delete(id); }
  }

  function on(m) {
    switch (m[0]) {
      case S.WELCOME:
        if (m[1] !== PROTOCOL) { panels.trouble('This page and the game it reached are different versions. Reload the page.', true); return; }
        tickMs = m[4]; you = m[5]; asked.clear();
        atlas?.resetSeen();
        me = createMe(content, tickMs, send, fleet.blocked);
        myFig = scene.figure(true, playing?.look, playing?.cls);
        wearOn(m[5], myFig);
        fleet.setYou(you);
        clock(m[3]);
        break;
      case S.TICK: clock(m[1] + 1); break;
      case S.SEEN: atlas?.setSeen(m[1]); break;
      case S.ENTER: {
        const [, who, , x, y, , , fx, fy, name] = m;
        if (who === you) { if (!me.known) { me.place(x, y, false); myFace = Math.atan2(fx, fy); } }
        else view.enter(who, x, y, fx, fy, name);
        break;
      }
      case S.LEAVE: if (m[1] !== you) { view.leave(m[1]); wornBy.delete(m[1]); } break;
      case S.MOVE: if (m[1] !== you) view.move(m[1], m[2], m[5], m[6], m[7], m[8], m[9], m[10], m[11]); break;
      case S.FIX: me.place(m[1], m[2], true); break;
      case S.ACT: {
        if (m[1] === you) myAct = m[2] ? { act: m[2], target: m[3] } : null;
        else { const e = view.ents.get(m[1]); if (e) { e.act = m[2]; e.target = m[3]; } }
        break;
      }
      case S.NPC: {
        const [, who, kind, x, y, fx, fy, hp, state] = m;
        const id = content.npcKinds[kind].id;
        const e = view.enter(who, x, y, fx, fy, strings.npcs?.[id]?.name || id, { kind, hp, state });
        if (state !== NPC.FIGHT) e.foe = null;
        // a creature that rises to fight has a line for the first time it does (the Lodger)
        if (joined && state === NPC.FIGHT && strings.npcs?.[id]?.wakes) narration.once(`wakes/${id}`, strings.npcs[id].wakes);
        break;
      }
      case S.HIT: {
        const [, from, to, dmg, left] = m;
        const t = view.ents.get(to);
        if (t) { if (t.npc) t.npc.hp = left; else t.hp = left; t.hurtAt = performance.now(); }
        const a = view.ents.get(from);
        if (a?.npc) { a.foe = to; a.npc.state = NPC.FIGHT; }
        // struck while not fighting anything: lock on to what struck you and fight back
        if (a?.npc && to === you && (!engaged || !lockedEnt())) { lockOn(from); engaged = true; lockTry = 0; }
        const mineToo = from === you || to === you;
        // bodies: the attacker strikes (not when it is its own doing), the one struck flinches
        if (from !== to) blow(from, to);
        if (dmg) { const f = figOf(to); if (f) scene.hurt(f, performance.now()); }
        pop(to, dmg, to === you);
        fx.hit(from, to, dmg);
        if (dmg) audio.play('hit', { gain: mineToo ? 1 : 0.4, low: to === you });
        else if (mineToo) audio.play('miss');
        break;
      }
      case S.DOWN: {
        if (m[1] >= NPC_BASE) { view.down(m[1], performance.now()); audio.play('fell'); }
        if (myAct?.act === ACT.FIGHT && myAct.target === m[1]) myAct = null;
        break;
      }
      case S.HP:
        if (levelHp && m[2] > levelHp && heldLevel) heldLevel.lines.push({ text: `${ui.levelHealth || 'Health'} ${levelHp} → ${m[2]}`, kind: 'hp' });
        else if (levelHp && m[2] > levelHp) panels.levelLine({ text: `${ui.levelHealth || 'Health'} ${levelHp} → ${m[2]}`, kind: 'hp' });
        levelHp = 0; mostHp = m[2];
        panels.setHp(m[1], m[2]);
        break;
      case S.QUEST: setQuest(m[1], m[2], m[3]); break;
      case S.DIALOG: speak(m); break;
      case S.BARK: {
        const [, who, line, set, ex] = m;
        const e = view.ents.get(who);
        if (!e) break;
        let text = '';
        if (set === BARK.EXCHANGE) text = strings.exchanges?.[content.exchanges[ex]?.id]?.[line] || '';
        else {
          const lines = set === BARK.GREET ? npcStrings(e).greets : npcStrings(e).barks;
          if (lines?.length) text = lines[line % lines.length];
        }
        if (!text) break;
        e.said = text; e.saidAt = performance.now();
        // a word to you, or people talking near you, goes in the log too
        if (set !== BARK.SELF && me?.known && Math.hypot(e.rx * UNIT - me.m.x, e.ry * UNIT - me.m.y) < 10 * UNIT) panels.said(e.name, text);
        break;
      }
      case S.NODE:
        nodeUntil.set(m[1], m[2]);
        if (m[2] > hostNow() && content.nodeKinds[map.nodes.kind[m[1]]]?.id === 'locker') tasks.tick('locker', !joined);
        break;
      case S.GROUND: {
        const [, id, , x, y, , item] = m;
        removeThing(id);
        things.set(id, { mesh: scene.thing(content.items[item].id, x / UNIT, y / UNIT), x, y, item });
        break;
      }
      case S.GROUND_GONE: removeThing(m[1]); break;
      case S.PACK: {
        panels.setPack(m[1], m[2], m[3]); refreshQuests();
        if (m[2] && content.items[m[2]].id === 'hammer') tasks.tick('hammer', !joined);
        // the first of what a node gives, from a node with a line for it (the inspectors' tins)
        if (joined && m[2] && myAct?.act === ACT.GATHER) {
          const kind = content.nodeKinds[map.nodes.kind[myAct.target]];
          if (kind?.item === m[2] && strings.nodes[kind.id]?.first) narration.once(`node/${kind.id}`, strings.nodes[kind.id].first);
        }
        break;
      }
      case S.XP: if (xpSeen.has(m[1]) && m[2] > xpSeen.get(m[1])) audio.play('gate', { i: m[2] });
        xpSeen.set(m[1], m[2]); panels.setXp(m[1], m[2]); break;
      case S.WORN: {
        const [, who, place, it] = m;
        if (!wornBy.has(who)) wornBy.set(who, new Array(WEAR_PLACES.length).fill(0));
        wornBy.get(who)[place] = it;
        const f = who === you ? myFig : figs.get(who);
        if (f) scene.wear(f, place, it ? content.items[it].id : '');
        if (who === you) panels.setWorn(place, it);
        break;
      }
      case S.JUMPED: { const f = m[1] === you ? null : figs.get(m[1]); if (f) scene.hop(f, performance.now()); break; }
      case S.SAID: {
        const e = m[1] === you ? mine : view.ents.get(m[1]);
        panels.said(m[1] === you ? strings.you : e?.name || '?', m[2]);
        if (e) { e.said = m[2]; e.saidAt = performance.now(); }
        break;
      }
      case S.NOTE:
        panels.note(strings.notes[m[1]] || '');
        if (m[1] === NOTE.DOWN) tasks.tick('fall');
        else if (m[1] === NOTE.BUILT) tasks.tick('build');
        else if (m[1] === NOTE.RESTED) tasks.tick('rest');
        break;
      case S.SHIP: fleet.onShip(m); break;
      case S.HANGAR: fleet.onHangar(m); if (m[8] === SHIP_STATE.FLYING) tasks.tick('fly', !joined); break;
      case S.CLASS: {
        const [, cls, bonded, cxp] = m;
        const before = klass.seen ? myLevel() : -1, wasBonded = klass.bonded, xpBefore = klass.cxp, seenBefore = klass.seen;
        Object.assign(klass, { cls, bonded, cxp, seen: true });
        const L = myLevel(), name = myClassText()?.name || '';
        if (bonded && wasBonded && seenBefore && joined && cxp > xpBefore) panels.xpGain(cxp - xpBefore);
        if (bonded && !wasBonded && joined) { panels.note(`${name} ${L}`); audio.play('recorded'); }
        else if (before > 0 && L > before && bonded) {
          // going up: the card and what it brings (showLevel)
          const g = gained(before, L);
          const lines = [
            ...g.abilities.map((x) => ({ text: `${ui.learned}: ${x.name}`, key: x.key, kind: x.kind === AB.TECH ? 'tech' : 'spirit' })),
            ...g.slots.map((k) => ({ text: slotWords(k), kind: 'slot' })),
          ];
          const card = { level: L, name: myClassText()?.spirit ? `${name} · ${myClassText().spirit}` : name, lines, fresh: g.abilities.map((x) => x.a) };
          levelHp = mostHp;
          // never in the middle of a conversation: held until it is over
          if (panels.dialogOpen) heldLevel = card; else showLevel(card);
        }
        if (bonded && L >= 5) tasks.tick('level', !joined);
        showClass();
        break;
      }
      case S.METERS: { const [, bond, bondAt, heat, heatAt, lock, shield, rootUntil, planted] = m; Object.assign(klass, { bond, bondAt, heat, heatAt, lock, shield, rootUntil, planted }); break; }
      case S.WAIT: klass.waits.set(m[1], m[2]); break;
      case S.TRIAL: {
        const [, cls, wave, what] = m;
        const id = classes[cls - 1]?.id, t = strings.trials?.[id] || {}, spirit = classes[cls - 1]?.spirit || '';
        klass.trial = what === TRIAL_IS.WAVE || what === TRIAL_IS.AGAIN; klass.wave = wave;
        const text = what === TRIAL_IS.WAVE ? t.lines?.[wave] : what === TRIAL_IS.WON ? t.won : what === TRIAL_IS.AGAIN ? t.again : t.waits;
        if (text) panels.narrate(text, spirit);
        if (what === TRIAL_IS.WON) { audio.play('recorded'); tasks.tick('trial'); }
        else if (what === TRIAL_IS.WAVE && wave) audio.play('gate', { i: wave });
        showClass();
        break;
      }
      case S.WINDUP: {
        // a creature raises a heavy blow: a word over it, a ring under it until the blow lands
        const [, who, target, at] = m;
        const e = view.ents.get(who);
        if (!e) break;
        const text = npcStrings(e).windup || `${e.name} gathers itself for a heavy blow.`;
        e.said = text; e.saidAt = performance.now();
        if (target === you) panels.said(e.name, text);
        fx.windup(who, Math.max(300, (at - hostNow()) * tickMs));
        break;
      }
      case S.DIVE: {
        // it went under and came up elsewhere: the page has its new place from the NPC message
        const e = view.ents.get(m[1]);
        const text = e && npcStrings(e).dive;
        if (text) { e.said = text; e.saidAt = performance.now(); panels.narrate(text); }
        break;
      }
      case S.USED: {
        const [, who, a, target] = m;
        if (who === you) popText(target >= NPC_BASE ? target : you, classAbilityText(a)?.name || '');
        blow(who, target, who === you ? myClass()?.abilities[a]?.reach : undefined);
        fx.used(who, who === you ? classAbilityText(a) : null, target);
        break;
      }
      default:
    }
  }

  link = connect({ lag: Number(params.get('lag')) || 0, map: testMapName(location.search) });
  // Questions to the worker answered in turn: the roster, a character made, back at the menu.
  const waiting = [];
  const ask = (msg) => new Promise((ok) => { waiting.push(ok); link.control(msg); });
  let playing = null; // the character being played
  link.onControl((d) => {
    if (d.t === 'playing') {
      playing = d.entry;
      menu.slots({ slots: playing.slots || [], autos: playing.autos || [] });
      tasks.start(playing.mode === 'fly' ? null : playing.id);
      narration.start(playing.mode === 'fly' ? null : playing.id);
      front.hide();
      input.pause(false);
      audio.mood.title = 0;
      $('modeLine').hidden = playing.mode !== 'test' && playing.mode !== 'fly';
      $('modeLine').textContent = playing.mode === 'test' ? `Test · roll ${playing.roll}` : playing.mode === 'fly' ? `Fly · nothing here is saved` : '';
    } else if (d.t === 'atMenu') {
      // a clean page for the next character, without the address's way past the menu
      const q = new URLSearchParams(location.search);
      for (const k of ['story', 'test', 'class', 'level', 'fly']) q.delete(k);
      if (d.story) q.set('story', d.story); // a save loaded: straight back in with it
      location.replace(location.pathname + (q.size ? '?' + q : ''));
    }
    else if (d.t === 'saved') {
      menu.saved(d);
      if (d.ok) panels.note(ui.saved || 'Saved');
    }
    else if (d.t === 'slots') {
      menu.slots(d);
      if (d.saved) panels.note(`Saved to slot ${d.saved}`);
    }
    else if (d.t === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([d.text], { type: 'text/plain' }));
      a.download = d.file || 'seeker-save.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (waiting.length && ['list', 'created', 'trouble'].includes(d.t)) waiting.shift()(d);
    else if (d.t === 'trouble') { if (front.on && !d.fatal) front.trouble(d.why); else panels.trouble(d.why, d.fatal); }
  });
  // A file chosen for import goes to Story or to Test; the answer is the worker's.
  let fileInto = null;
  const importFile = (into) => new Promise((ok) => {
    fileInto = { into, ok };
    $('file').click();
  });
  front = createFront({
    scene, audio, touch, ask,
    start: [content.rules.start[0] + 2.2, content.rules.start[1] + 1.4], // beside the fire, not in it
    data: { classes, looks, ships: content.raw.ships, shipWords: strings.ships, itemWords: strings.items, pad: content.ships.pad },
    hooks: {
      play: (c) => link.control({ t: 'play', id: c.id }),
      fly: (design, level) => { fleet.flyWhenAboard(); link.control({ t: 'fly', design, level }); },
      settings: () => menu.show(),
      blocked: () => menu.open,
      exportChar: (id) => link.control({ t: 'export', id }),
      loadSlot: (id, n, auto = false) => link.control({ t: 'loadSlot', id, n, auto }),
      importFile,
    },
  });
  link.onNews((text) => { if (!dead) { for (const m of JSON.parse(text)) on(m); if (you >= 0) joined = true; } });
  $('file').onchange = async () => {
    const f = $('file').files[0], w = fileInto;
    $('file').value = ''; fileInto = null;
    if (f && w) w.ok(await ask({ t: 'import', text: await f.text(), into: w.into }));
  };
  const saveNow = () => link.control({ t: 'save' });
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  // ---------------------------------------------------------------- using things
  const mid = (t) => t * UNIT + UNIT / 2;
  const nodeWords = (n) => strings.nodes[content.nodeKinds[map.nodes.kind[n]].id] || {};
  const nodeName = (n) => nodeWords(n).name || '';
  const itemName = (i) => strings.items[content.items[i].id]?.name || '';

  // The camp whose fire is within reach of a point (units), or null.
  function campBy(x, y) {
    const c = content.camps;
    if (x === undefined || !c?.list.length) return null;
    let best = null, bd = c.reach + 1;
    c.list.forEach((k, i) => { const d = dist(x, y, k.x, k.y); if (d < bd) { bd = d; best = { ...k, i, d }; } });
    return best;
  }

  // The nearest thing within reach: a node with something on it, something on the ground, or
  // someone to talk to or fight.
  function nearest() {
    const reach = content.rules.reach, x = me.m.x, y = me.m.y, far = plainReach();
    let best = null, bd = Infinity;
    for (const e of view.ents.values()) {
      const k = kindOfEnt(e);
      if (!k || e.downAt || (!k.talk && !k.hp)) continue;
      const ex = e.rx * UNIT, ey = e.ry * UNIT, d = dist(x, y, ex, ey);
      // a creature further than an arm counts as further than anything near at hand
      const dd = k.talk || d <= reach ? d : d + far;
      if (d <= (k.talk ? content.rules.talkReach : far) && dd < bd) { bd = dd; best = { npc: e.who, x: ex, y: ey, talk: k.talk, name: e.name }; }
    }
    if (vatAt && klass.bonded) { const vx = vatAt[0] * UNIT, vy = vatAt[1] * UNIT, d = dist(x, y, vx, vy); if (d <= (content.opening?.vatReach || 640) && d < bd) { bd = d; best = { vat: true, x: vx, y: vy }; } }
    for (const [id, t] of things) { const d = dist(x, y, t.x, t.y); if (d <= reach && d < bd) { bd = d; best = { thing: id, x: t.x, y: t.y, item: t.item }; } }
    for (const t of fleet.targets(x, y)) { const d = dist(x, y, t.x, t.y) - reach; if (d < bd) { bd = d; best = { fleet: t, x: t.x, y: t.y }; } }
    const tx = x >> SHIFT, ty = y >> SHIFT;
    for (let b = ty - 2; b <= ty + 2; b++) for (let a = tx - 2; a <= tx + 2; a++) {
      const n = map.nodeIdAt(a, b);
      if (n < 0 || nodeUntil.has(n)) continue;
      const d = dist(x, y, mid(a), mid(b));
      if (d <= reach && d < bd) { bd = d; best = { node: n, x: mid(a), y: mid(b) }; }
    }
    // a camp's fire, to rest by, when nothing else is at hand
    const camp = best ? null : campBy(x, y);
    if (camp) best = { camp: camp.i, x: camp.x, y: camp.y };
    return best;
  }
  function use(t) {
    if (!t || !me?.known) return;
    if (t.fleet) { me.stop(performance.now()); t.fleet.go(); return; }
    if (t.npc !== undefined && t.talk) { talkedAt = performance.now(); send([C.TALK, 0, t.npc]); return; }
    if (t.vat) { send([C.GROW, 0]); return; }
    if (t.camp !== undefined) { me.stop(performance.now()); send([C.REST, 0]); return; }
    me.stop(performance.now());
    if (t.npc !== undefined) { if (locked !== t.npc) lockOn(t.npc); engaged = true; lockTry = performance.now(); waitRelease = input.held(); send([C.ATTACK, 0, t.npc]); return; }
    // a thing to read: its words, here; the rules have nothing to give for it
    if (t.node !== undefined && content.nodeKinds[map.nodes.kind[t.node]].read) {
      const w = nodeWords(t.node);
      panels.narrate((w.read || []).map(fill));
      return;
    }
    waitRelease = input.held();
    if (t.node !== undefined) send([C.USE, 0, 0, map.nodes.x[t.node], map.nodes.y[t.node], 0]);
    else send([C.TAKE, 0, t.thing]);
  }
  // The creature locked on to, while it is still there and standing; otherwise the lock lets go.
  function lockedEnt() {
    if (locked < 0) return null;
    const e = view.ents.get(locked);
    if (e && !e.downAt && kindOfEnt(e)?.hp) return e;
    locked = -1; engaged = false;
    return null;
  }
  function lockOn(who) { locked = who; engaged = false; }
  const lockedTarget = (e) => ({ npc: e.who, x: e.rx * UNIT, y: e.ry * UNIT, talk: false, name: e.name });
  const inPlainReach = (e) => dist(me.m.x, me.m.y, e.rx * UNIT, e.ry * UNIT) <= plainReach();
  // What E does: the creature locked on to if it is within reach; else what is near at hand,
  // but never another creature while you are locked on (that is changing target: click or Tab).
  function eTarget() {
    const e = lockedEnt();
    if (e && inPlainReach(e)) return lockedTarget(e);
    const t = nearest();
    if (e && t?.npc !== undefined && !t.talk) return null;
    return t;
  }
  function onUse() {
    if (panels.dialogOpen) { panels.dialogNext(); return; }
    if (!me?.known || fleet.use()) return;
    const t = eTarget();
    if (!t && lockedEnt()) { engaged = true; panels.note(ui.tooFar); return; }
    use(t);
  }
  // Tab: the next creature that can be fought, nearest first, among those in sight.
  function nextLock() {
    if (!me?.known) return;
    const far = Math.max(plainReach() * 3, 24 * UNIT), list = [];
    for (const e of view.ents.values()) {
      const k = kindOfEnt(e);
      if (!k?.hp || k.talk || e.downAt) continue;
      const d = dist(me.m.x, me.m.y, e.rx * UNIT, e.ry * UNIT);
      if (d > far || !scene.toScreen(e.rx, scene.groundY(e.rx, e.ry) + 0.5, e.ry)) continue;
      list.push([d, e.who]);
    }
    if (!list.length) { panels.note(strings.notes[NOTE.NO_TARGET]); return; }
    list.sort((a, b) => a[0] - b[0]);
    const i = list.findIndex((x) => x[1] === locked);
    lockOn(list[(i + 1) % list.length][1]);
  }
  input.onUse = onUse;

  // An ability from the bar (its slot, from 0): on what you fight, or the nearest creature it
  // reaches, or on yourself.
  function castSlot(i) {
    if (!me?.known || !active()) return;
    const a = myBar()[i], ab = myClass()?.abilities[a];
    if (!ab) return;
    let who = -1;
    if (ab.reach && !ab.ally) {
      if (lockedEnt()) { who = locked; engaged = true; }
      else if (myAct?.act === ACT.FIGHT && view.ents.get(myAct.target) && !view.ents.get(myAct.target).downAt) who = myAct.target;
      else {
        const plant = myClass().abilities.find((x) => x.plant);
        const reach = ab.reach + (klass.planted && plant && ab.kind === AB.TECH ? plant.plant[0] * UNIT : 0);
        let bd = Infinity;
        for (const e of view.ents.values()) {
          const k = kindOfEnt(e);
          if (!k?.hp || k.talk || e.downAt) continue;
          const d = dist(me.m.x, me.m.y, e.rx * UNIT, e.ry * UNIT);
          if (d <= reach && d < bd) { bd = d; who = e.who; }
        }
        if (who < 0) { panels.note(strings.notes[NOTE.NO_TARGET]); return; }
      }
    }
    send([C.CAST, 0, a, who]);
  }
  // A hop: yours at once, and the host tells those nearby. It changes nothing in the game.
  const jump = () => {
    if (panels.dialogOpen) { panels.dialogNext(); return; }
    if (!me?.known || fleet.aboard || scene.hopHeight(myFig, performance.now()) > 0) return;
    scene.hop(myFig, performance.now());
    audio.foley.step({ gain: 0.5 });
    send([C.JUMP, 0]);
  };
  input.onJump = jump;
  $('jump').onclick = jump;
  $('hint').onclick = onUse;
  input.onChat = () => (panels.dialogOpen ? panels.dialogNext() : panels.focusSay());
  const ROLL_KEYS = { KeyT: 'chat', KeyJ: 'quests', KeyK: 'skills' };
  input.onKey = (code) => {
    if (fleet.key(code)) return;
    if (code === 'Backspace' && panels.dialogOpen) panels.escapeDialog();
    else if (/^(Digit|Numpad)[1-9]$/.test(code) && panels.answer(Number(code.slice(-1)))) return;
    else if (/^Digit[1-8]$/.test(code)) castSlot(Number(code.slice(5)) - 1);
    else if (code === 'Tab') nextLock();
    else if (code === 'KeyB' || code === 'KeyI') panels.togglePack();
    else if (code === 'KeyC') panels.toggleChar();
    else if (code === 'KeyM') atlas.toggle();
    else if (code === 'KeyP') { panels.setSpirit(spiritModel()); panels.toggleSpirit(); }
    else if (ROLL_KEYS[code]) panels.roll(ROLL_KEYS[code]);
  };
  // A click on a shrub or a thing on the ground: use it if it is within reach.
  input.onClick = (px, py) => {
    if (!me?.known) return;
    let best = null, bd = 46;
    const consider = (t, x, z) => {
      const s = scene.toScreen(x, scene.groundY(x, z) + 0.35, z);
      if (!s) return;
      const d = Math.hypot(s[0] - px, s[1] - py);
      if (d < bd) { bd = d; best = t; }
    };
    for (const [id, t] of things) consider({ thing: id, x: t.x, y: t.y }, t.x / UNIT, t.y / UNIT);
    for (const e of view.ents.values()) {
      const k = kindOfEnt(e);
      if (!k || e.downAt || (!k.talk && !k.hp)) continue;
      const s = scene.toScreen(e.rx, scene.groundY(e.rx, e.ry) + (figs.get(e.who)?.tall ?? 1) * 0.5, e.ry);
      if (s && Math.hypot(s[0] - px, s[1] - py) < bd + 14) { bd = Math.hypot(s[0] - px, s[1] - py) - 14; best = { npc: e.who, x: e.rx * UNIT, y: e.ry * UNIT, talk: k.talk, name: e.name }; }
    }
    const tx = me.m.x >> SHIFT, ty = me.m.y >> SHIFT;
    for (let n = 0; n < map.nodes.x.length; n++) {
      const a = map.nodes.x[n], b = map.nodes.y[n];
      if (Math.abs(a - tx) > 14 || Math.abs(b - ty) > 14 || nodeUntil.has(n)) continue;
      consider({ node: n, x: mid(a), y: mid(b) }, a + 0.5, b + 0.5);
    }
    if (!best) return;
    // a creature that can be fought: clicking it locks on, wherever it stands; within reach, the fight begins
    if (best.npc !== undefined && !best.talk) {
      if (locked !== best.npc) lockOn(best.npc);
      if (dist(me.m.x, me.m.y, best.x, best.y) <= plainReach()) use(best);
      return;
    }
    if (dist(me.m.x, me.m.y, best.x, best.y) > (best.talk ? content.rules.talkReach : content.rules.reach)) panels.note(ui.tooFar);
    else use(best);
  };

  function label(who, e, x, z, now, tall = 2.15) {
    let el = labels.get(who);
    // a word over a head stays long enough to read: longer the longer it is
    const talking = e.said && now - e.saidAt < Math.max(6000, 2500 + e.said.length * 75);
    const k = kindOfEnt(e);
    // a creature's health shows while it is hurt or fighting
    const bar = k && k.hp && !e.downAt && (e.npc.hp < k.hp || e.npc.state === NPC.FIGHT || who === locked) ? Math.round((e.npc.hp / k.hp) * 100) : -1;
    const mark = k?.talk ? questMark(e.npc.kind) : '';
    const near = !k || k.talk || bar >= 0 || Math.hypot(x - me.m.x / UNIT, z - me.m.y / UNIT) < 14;
    const s = ((who !== you && near) || talking) && !e.downAt ? scene.toScreen(x, scene.groundY(x, z) + tall, z) : null;
    if (!s) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); $('labels').append(el); labels.set(who, el); }
    const text = (who === you ? '' : e.name) + '\u0000' + (talking ? e.said : '') + '\u0000' + mark + '\u0000' + bar;
    if (el.dataset.t !== text) {
      el.dataset.t = text;
      el.className = !k ? '' : k.talk ? 'npc' : k.hit ? 'foe' : 'beast';
      el.textContent = '';
      if (mark) { const i = document.createElement('i'); i.textContent = mark; if (mark === '?') i.className = 'turn'; el.append(i); }
      el.append(who === you ? '' : e.name);
      if (bar >= 0) { const b = document.createElement('s'); const u = document.createElement('u'); u.style.width = bar + '%'; b.append(u); el.append(b); }
      if (talking) { const q = document.createElement('q'); q.textContent = e.said; el.append(q); }
    }
    el.hidden = false;
    el.classList.toggle('locked', who === locked);
    el.style.left = s[0] + 'px'; el.style.top = s[1] + 'px';
  }

  // ---------------------------------------------------------------- every frame
  let last = performance.now(), frames = 0, helped = false;
  let talkS = 0, shotOn = null; // how far in the conversation's close shot is, and on whom
  let fpsAt = last, fpsN = 0;
  function frame(now) {
    if (dead) return;
    requestAnimationFrame(frame);
    // a frame-rate limit: skip this frame if it comes too soon (a little early is let through,
    // as screens' frames do not land exactly)
    if (settings.cap && now - last < 1000 / settings.cap - 2) return;
    const dt = Math.min(100, now - last);
    last = now;
    fpsN++;
    if (now - fpsAt >= 500) { if (settings.fps) $('fps').textContent = `${Math.round((fpsN * 1000) / (now - fpsAt))} fps`; fpsAt = now; fpsN = 0; }
    if (front.on) { input.pause(true); front.frame(now, dt); scene.render(now, []); return; }
    if (!me?.known) return;

    if (waitRelease && !input.held()) waitRelease = false;
    const aboard = fleet.update(dt, now, me.m.x, me.m.y);
    const [wx, wy] = waitRelease || aboard || fleet.hangarOpen || rootedNow(hostNow()) ? [0, 0] : input.want();
    if (wx || wy) { myAct = null; if (!helped) { helped = true; setTimeout(() => $('help').classList.add('gone'), 4000); } }
    const bx = me.m.x, by = me.m.y;
    me.update(dt, wx, wy, now);
    if (HOLLOW && !aboard && tasks.on && !tasks.done('hollow')) {
      const tx = Math.floor(me.m.x / UNIT), ty = Math.floor(me.m.y / UNIT);
      if (tx >= HOLLOW.x0 && tx <= HOLLOW.x1 && ty >= HOLLOW.y0 && ty <= HOLLOW.y1) tasks.tick('hollow');
    }
    const [ox, oy] = me.offset();
    const px = (me.m.x + ox) / UNIT, pz = (me.m.y + oy) / UNIT;
    if (myAct?.act === ACT.GATHER) myFace = Math.atan2(map.nodes.x[myAct.target] + 0.5 - px, map.nodes.y[myAct.target] + 0.5 - pz);
    else if (myAct?.act === ACT.FIGHT && view.ents.get(myAct.target)) { const t = view.ents.get(myAct.target); myFace = Math.atan2(t.rx - px, t.ry - pz); }
    else if (me.moving) myFace = Math.atan2(me.m.hx, me.m.hy);
    const first = aboard ? true : scene.aim(px, pz, input.yaw, input.pitch, input.dist, dt, scene.hopHeight(myFig, now));
    // talking: the camera comes in to their face, and back out after
    const talkTo = !aboard && panels.dialogOpen && dialogWho >= 0 ? view.ents.get(dialogWho) : null;
    if (talkTo) shotOn = talkTo.who;
    talkS += ((talkTo ? 1 : 0) - talkS) * Math.min(1, dt / 260);
    const shotE = shotOn !== null ? view.ents.get(shotOn) : null;
    if (talkS < 0.005 || !shotE || aboard) { talkS = talkTo ? talkS : 0; if (!talkTo) shotOn = null; scene.talkShot(0, 0, 0, 0, 0, 0); }
    else { const u = talkS * talkS * (3 - 2 * talkS); scene.talkShot(px, pz, shotE.rx, shotE.ry, figs.get(shotOn)?.tall ?? 2, u); }
    document.body.classList.toggle('talking', !!talkTo || talkS > 0.5);
    myFig.g.visible = !first && talkS < 0.4;
    scene.pose(myFig, px, pz, myFace, Math.hypot(me.m.x - bx, me.m.y - by) / UNIT, myAct?.act === ACT.FIGHT ? 'fight' : myAct ? 'gather' : false, now, dt);
    if (myFig.stepped) audio.foley.step({ gain: 0.7 });
    if (myFig.landed) audio.foley.step({ gain: 1 });
    if (!aboard) label(you, mine, px, pz, now); else labels.get(you) && (labels.get(you).hidden = true);

    view.update(hostNow() - 1, dt, now);
    const posOf = (who) => (who === you ? [px, pz] : view.ents.has(who) ? [view.ents.get(who).rx, view.ents.get(who).ry] : null);
    for (const e of view.ents.values()) {
      let f = figs.get(e.who);
      if (!f) {
        const look = kindOfEnt(e)?.look;
        f = e.npc ? (scene.isCritter(look) ? scene.critter(look) : scene.figure(false, look)) : scene.figure(false);
        f.face = Math.atan2(e.m.fx, e.m.fy); f.turn = f.face; figs.set(e.who, f);
        if (!e.npc) wearOn(e.who, f);
      }
      const sp = Math.hypot(e.vx, e.vy);
      const foe = e.npc ? (e.npc.state === NPC.FIGHT && e.foe != null ? posOf(e.foe) : null) : e.act === ACT.FIGHT ? posOf(e.target) : null;
      if (foe) f.face = Math.atan2(foe[0] - e.rx, foe[1] - e.ry);
      else if (e.act === ACT.GATHER) f.face = Math.atan2(map.nodes.x[e.target] + 0.5 - e.rx, map.nodes.y[e.target] + 0.5 - e.ry);
      else if (sp > 0.002) f.face = Math.atan2(e.vx, e.vy);
      // whoever you talk with turns to you
      if (e.who === shotOn && talkS > 0) f.face = Math.atan2(px - e.rx, pz - e.ry);
      const acting = e.npc ? !!foe && 'fight' : e.act === ACT.FIGHT ? 'fight' : e.act ? 'gather' : false;
      scene.pose(f, e.rx, e.ry, f.face, sp, acting, now, dt);
      if (e.downAt) scene.fall(f, (now - e.downAt) / 1000);
      // aboard their ship: not on the land
      const gone = !e.npc && fleet.hides(e.who);
      f.g.visible = !gone;
      if (gone) { const el = labels.get(e.who); if (el) el.hidden = true; } else label(e.who, e, e.rx, e.ry, now, f.tall);
    }
    if (panels.dialogOpen && dialogWho >= 0) {
      const e = view.ents.get(dialogWho);
      if (!e || Math.hypot(e.rx - px, e.ry - pz) * UNIT > content.rules.talkReach * 1.6) { panels.closeDialog(); dialogWho = -1; }
    }
    if (heldLevel && !heldLevel.due && !panels.dialogOpen) { const c = heldLevel; c.due = true; setTimeout(() => { if (heldLevel === c) heldLevel = null; showLevel(c); }, 450); }
    if (frames % 120 === 0) refreshQuests();
    if (panels.spiritOpen && frames % 30 === 0) panels.setSpirit(spiritModel()); // the pack changes what can be used
    for (const [who, f] of figs) if (!view.ents.has(who)) { scene.drop(f); figs.delete(who); labels.get(who)?.remove(); labels.delete(who); }

    const t = hostNow();
    for (const [n, until] of nodeUntil) { const ready = t >= until; scene.setNode(n, ready); if (ready) nodeUntil.delete(n); }

    if (!aboard && frames % 15 === 0) narrate(px, pz);
    const lockE = aboard ? null : lockedEnt();
    if (lockE) scene.lockOn(lockE.rx, lockE.ry, 0.6 * (figs.get(lockE.who)?.tall ?? 1) ** 0.5, now); else scene.lockOn(null);
    // locked on and meaning to fight: standing within reach again, the fight goes on
    if (lockE && engaged && myAct?.act !== ACT.FIGHT && !wx && !wy && !me.moving && !waitRelease && now - lockTry > 700 && inPlainReach(lockE)) use(lockedTarget(lockE));
    const target = myAct === null && !aboard ? eTarget() : null;
    if (target) scene.mark(target.x / UNIT, target.y / UNIT, target.fleet || target.camp !== undefined ? 0.5 : target.npc !== undefined ? 0.45 : target.node !== undefined ? 0.6 : 0.3); else scene.mark(null);
    const hintFor = (t) => (t.fleet ? t.fleet.label : t.vat ? ui.grow : t.camp !== undefined ? ui.rest : t.npc !== undefined ? `${t.talk ? ui.talkTo : ui.attack} ${t.name}` : t.node !== undefined ? `${nodeWords(t.node).verb || ui.pick} ${nodeName(t.node)}` : `${ui.take} ${itemName(t.item)}`);
    if (aboard) { const h = fleet.hint(); panels.hint(h, h && !touch ? 'E' : ''); }
    else if (fleet.busy) panels.hint(fleet.busy, '');
    else if (!myAct && !target && lockE) panels.hint(`${ui.target} ${lockE.name}`, '');
    else panels.hint(myAct ? (myAct.act === ACT.FIGHT ? ui.fighting : nodeWords(myAct.target).doing || ui.picking) : target ? hintFor(target) : '', !myAct && target && !touch ? 'E' : '');

    fx.update(dt, px, pz);
    const meshes = [];
    for (const g of things.values()) meshes.push(g.mesh);
    scene.render(now, meshes);
    // the class: Bond and Heat as they come back and cool, each slot's wait and whether it can go
    if (active()) {
      const ht = hostNow(), c = myClass(), bond = bondNow(ht), heat = heatNow(ht), locked = klass.lock && heat > 50;
      panels.setMeters(bond, heat, locked, klass.shield);
      myBar().forEach((a, i) => {
        const ab = c.abilities[a], ready = klass.waits.get(a) || 0;
        const wait = ready > ht ? Math.min(1, (ready - ht) / (Math.max(1, ab.wait) * beat)) : 0;
        const off = (ab.bond && bond < ab.bond) || (ab.kind === AB.TECH && (locked || !panels.countItem(ab.piece)));
        panels.barState(i, wait, off);
      });
    }
    // the quest trail: the maps, the beam over where the followed quest leads, its arrow
    if (frames++ % 3 === 0 || atlas.isOpen) {
      const tm = trailModel(), f = followed();
      if (tm.work !== workWas) { workWas = tm.work; refreshQuests(); } // who offers work changed (a level, a ship, a quest done)
      // with the quest helper off, the quests are still listed but lead nowhere; your own mark still does
      const help = settings.helper;
      const quests = help ? tm.quests : tm.quests.map((q) => ({ ...q, target: null }));
      // in the air, the maps follow the ship (a heading of 0 faces +z; the maps' yaw is the camera's)
      const air = fleet.air;
      atlas.update({ x: air ? air.x : px, y: air ? air.y : pz, yaw: air ? air.heading + Math.PI : input.yaw, ents: tm.ents, quests, finished: tm.finished, tracked: f ?? -2, givers: help ? tm.givers : [], mark, flying: !!air });
      const goal = f === -1 ? { x: mark[0], y: mark[1], name: ui.yourMark } : quests.find((q) => q.q === f)?.target;
      flyStrip(air, goal, f, now);
      scene.beacon(goal && !goal.areas && !klass.trial ? goal.x : null, goal ? goal.y : 0);
      const so = spiritOffer(), sw = so >= 0 ? content.quests[so].where : null;
      scene.spiritLight(sw ? sw[0] + 0.5 : null, sw ? sw[1] + 0.5 : 0);
      if (!goal || klass.trial) panels.setWay(null, '');
      else {
        // (in the air, from the ship and the way it faces)
        const ax = air ? air.x : px, ay = air ? air.y : pz, yaw = air ? air.heading + Math.PI : input.yaw;
        const near = goal.areas ? nearestArea(goal.areas, ax, ay) : null;
        const gx = near ? near.area.x : goal.x, gy = near ? near.area.y : goal.y;
        const d = near ? near.d : Math.hypot(gx - ax, gy - ay);
        // on the screen, 0 is straight ahead (where the camera looks)
        const angle = Math.atan2(gx - ax, -(gy - ay)) + yaw;
        panels.setWay(d < 1.5 ? null : angle, (d < 1.5 ? ui.here : Math.round(d * 1.5) + ' m') + (f === -1 ? '' : ` · ${goal.name}`));
      }
    }
  }
  // The bearing strip while flying: the quest followed (or your mark) leads, else the nearest
  // place not yet seen, else the nearest; the other places nearest first. Distances in meters.
  function flyStrip(air, goal, f, now) {
    const landing = air ? fleet.landing(now) : undefined;
    if (!air || landing === undefined) { bearing.set(null); return; }
    const of = (x, y) => ({ bearing: angleDelta(air.heading, Math.atan2(x - air.x, y - air.y)), dist: Math.hypot(x - air.x, y - air.y) * scene.M });
    const marks = flyPlaces.map((p) => ({ ...of(p.x, p.y), label: p.name, seen: isSeen(atlas.seen, p.x, p.y) }))
      .filter((m) => m.dist > 30).sort((a, b) => a.dist - b.dist).slice(0, 7);
    let lead = null;
    if (goal && !klass.trial) {
      const near = goal.areas ? nearestArea(goal.areas, air.x, air.y) : null;
      const gx = near ? near.area.x : goal.x, gy = near ? near.area.y : goal.y;
      lead = { ...of(gx, gy), label: goal.name, lead: true, gold: f !== -1, seen: true };
      // the place the quest leads to is the lead's own mark, not another
      for (let i = marks.length - 1; i >= 0; i--) if (Math.abs(marks[i].dist - lead.dist) < 45 && Math.abs(angleDelta(marks[i].bearing, lead.bearing)) < 0.08) marks.splice(i, 1);
      marks.push(lead);
    } else if (marks.length) (marks.find((m) => !m.seen) || marks[0]).lead = true;
    const land = landing === null ? ui.landNone : landing < 6 ? ui.landHere : ui.landNear.replace('{d}', Math.round(landing / 5) * 5);
    // the compass points: north is up the map (-y), east +x
    const cards = ui.mapWhere.compass.map((label, i) => ({ bearing: angleDelta(air.heading, Math.atan2(Math.sin(i * Math.PI / 4), -Math.cos(i * Math.PI / 4))), label: i % 2 ? '' : label }));
    bearing.set({ marks, land, cards });
  }
  requestAnimationFrame(frame);
  await front.show(params);

  if (params.has('debug')) window.game = { content, view, scene, fx, input, audio, menu, panels, settings, fleet, front, ask, tasks, atlas, trail, get me() { return me; }, get myFig() { return myFig; }, hostNow, things, nodeUntil, send, kit: () => link.control({ t: 'kit' }), go: (x, y) => link.control({ t: 'dev', what: 'go', x, y }), ship: (design, level = 0) => link.control({ t: 'dev', what: 'ship', design, level }), wear: (part) => link.control({ t: 'dev', what: 'wear', part }), stuck: () => stuck.open(stuckWork()) };
}

boot().catch((e) => {
  console.error(e);
  $('troubleText').textContent = 'The game could not start: ' + (e?.message || e);
  $('troubleClose').hidden = true;
  $('trouble').hidden = false;
});
