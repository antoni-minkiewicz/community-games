// Solo: the host in a worker in the page. The page talks to it by messages exactly as it
// would to a server. Everything is kept in the browser (IndexedDB) under this game's own name:
// the roster (roster.js), one world per Story character under 'story:<id>', the test
// character's under 'test'. No host runs until the page asks to play.
//
// From the page:
//   { t: 'list' }                              answer with the roster
//   { t: 'create', name, cls, look, past }         a new Story character; answer 'created'
//   { t: 'setClass', id, cls }                 give a character made before classes its class
//   { t: 'rollGo', card }                      make the test character from a roll, replacing the last
//   { t: 'play', id }                          load that world, start the host, join; answer 'playing'
//   { t: 'fly', design, level }                a throwaway world aboard that ship; answer 'playing'
//   { t: 'dev', what, ... }                    the Esc menu's Dev page: 'kit', 'ship' (design, level), 'wear' (part), 'go' (x, y in tiles),
//                                              'level', 'quest' (q: begin it, for a gap in the story)
//   { t: 'menu' }                              save, stop the host; answer 'atMenu'
//   { t: 'delete', id }                        remove a character and its world
//   { t: 'export', id }                        answer 'export' with the file and its name
//   { t: 'import', text, into }                into 'story' adds a character; into 'test' replaces it
//   { t: 'send', m }  a protocol message       { t: 'save', reply }  save now; with reply, answer 'saved'
//   { t: 'saveSlot', n, label }                keep the world being played in save n (0: the first free); answer 'slots'
//   { t: 'slots' }                             answer 'slots' for the character being played
//   { t: 'loadSlot', id, n }                   save n becomes that character's world; from the title
//                                              answer 'playing', while playing answer 'atMenu' with story: id
//   { t: 'dropSlot', id, n }                   forget save n; answer 'list'
//   { t: 'here', label }                       how the next autosave is labelled (level, place)
//   loadSlot with auto: true loads autosave n instead (roster.js: autos)
// To the page:
//   { t: 'list', roster }  { t: 'created', id }  { t: 'playing', entry }  { t: 'atMenu' }
//   { t: 'news', text }  { t: 'export', text, file }  { t: 'trouble', why, fatal }
//   { t: 'saved', ok, fly }  after a save asked with reply: ok if it was kept; fly if nothing is kept here
//   { t: 'slots', slots, autos, saved (the slot just written, or 0), why (when it could not be) }

import { loadContent } from './load-content.js';
import { createWorld, fromSave, unpackSave, toSave, packSave } from './sim/index.js';
import { createHost } from './host/host.js';
import * as R from './roster.js';
import { testMapName, withTestMap } from './test-map.js';
import { inflateBrowser } from './sim/land/png.js';

const KEY = 'solo';
const TICK_MS = 250;
const CATCH_UP = 1200; // ticks run at once after the browser held the timer back: five minutes

const TEST = testMapName(self.location.search); // a test map: no save is read or written
const fetchContent = async (f) => {
  const r = await fetch(new URL('../content/' + f, import.meta.url));
  if (!r.ok) throw new Error('could not load ' + f);
  return r;
};
const read = withTestMap(async (f) => (await fetchContent(f)).text(), new URL('../', import.meta.url), TEST);
const readBytes = !TEST ? async (f) => new Uint8Array(await (await fetchContent(f)).arrayBuffer()) : null;

function db() {
  return new Promise((ok, no) => {
    const q = indexedDB.open('seeker-mmorpg', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
}
// fn(store) runs in one transaction; whatever it returns (a request or a value) is the answer.
async function kv(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const tx = d.transaction('kv', mode);
    const q = fn(tx.objectStore('kv'));
    tx.oncomplete = () => { d.close(); ok(q instanceof IDBRequest ? q.result : q); };
    tx.onerror = () => { d.close(); no(tx.error); };
  });
}
const get = (key) => kv('readonly', (s) => s.get(key));
// The roster and a world are written in one transaction, so the list never disagrees with a world.
const put = (pairs, drop = []) => kv('readwrite', (s) => { for (const [k, v] of pairs) s.put(v, k); for (const k of drop) s.delete(k); });

let content = null, classes = null, roster = null;
let host = null, session = null, entry = null, loop = 0, timer = 0;
let autoAt = 0, hereLabel = ''; // when the last autosave was taken; the page's line for the next
const early = [];
const now = () => Date.now();

async function start() {
  const t0 = performance.now();
  content = await loadContent(read, readBytes, inflateBrowser);
  console.info(`worker: content and map in ${Math.round(performance.now() - t0)} ms`);
  classes = JSON.parse(await read('classes.json')).classes;
  roster = await get('roster');
  if (!roster) {
    roster = R.emptyRoster();
    const old = await get('save'); // the one world kept before characters
    if (old) {
      const e = R.fromOldSave(roster, now());
      await put([['roster', roster], [R.worldKey(e), old]], ['save']);
    }
  }
}
const ready = start();

async function play(id) {
  const e = roster.chars.find((c) => c.id === id);
  if (!e) throw new Error('That character is not here any more.');
  const text = TEST ? null : await get(R.worldKey(e));
  const world = text ? fromSave(content, unpackSave(text)) : createWorld(content, (now() % 2147483647) | 0);
  run(e, world);
  R.played(roster, e.id, now());
  await save(true);
  postMessage({ t: 'playing', entry: e });
}

// The title's Fly: a fresh world kept nowhere, every ship owned, this one chosen and upgraded
// to `level`, and the pilot aboard on the pad. Nothing here touches the roster or a save.
function fly({ design, level }) {
  const e = { id: 'fly', mode: 'fly', name: 'Pilot', look: R.defaultLook(), design: design | 0, level: level | 0 };
  run(e, createWorld(content, (now() % 2147483647) | 0));
  if (!host.giveShips(session.p, e.design, e.level)) throw new Error('There is no such ship.');
  postMessage({ t: 'playing', entry: e });
}

// Start the host on this world and join it as this character.
function run(e, world) {
  entry = e;
  host = createHost({ world, now: () => performance.now(), tickMs: TICK_MS });
  session = host.join(KEY, e.name, { cls: e.cls, story: e.mode === 'story', level: e.mode === 'test' ? e.level || 0 : 0 });
  session.onNews((t) => postMessage({ t: 'news', text: t }));
  for (const m of early.splice(0)) session.send(m);

  let due = performance.now() + TICK_MS;
  const tick = () => {
    const t = performance.now();
    let n = 0;
    while (t >= due && n < CATCH_UP) { host.tick(); due += TICK_MS; n++; }
    if (t >= due) due = t + TICK_MS; // hidden for longer than that: the world rested
    loop = setTimeout(tick, Math.max(0, due - performance.now()));
  };
  loop = setTimeout(tick, TICK_MS);
  autoAt = now(); hereLabel = '';
  timer = setInterval(() => save(false, now() - autoAt >= R.AUTO_EVERY), 1000);
}

async function stop() {
  if (!host) return;
  clearTimeout(loop); clearInterval(timer);
  await save(true, now() - autoAt >= 60000); // leaving after a minute or more: an autosave too
  session?.close();
  host = null; session = null; entry = null;
}

let saving = null;
// Answers whether the world is kept: true when it was written, or had nothing new to write.
// auto: a Story character's world is also kept as an autosave.
async function save(force = false, auto = false) {
  if (!host || TEST || entry?.mode === 'fly') return false;
  auto = auto && entry?.mode === 'story';
  if (!host.dirty && !force && !auto) return true;
  if (saving) { const ok = await saving; if (!force) return ok; }
  const h = host, e = entry;
  saving = (async () => {
    try {
      e.saved = now();
      const text = h.save(), pairs = [['roster', roster], [R.worldKey(e), text]];
      if (auto) { autoAt = now(); pairs.push([R.autoKey(e, R.pushAuto(roster, e.id, hereLabel, autoAt)), text]); }
      await put(pairs);
      return true;
    }
    catch (err) { postMessage({ t: 'trouble', why: 'The game could not be saved in this browser: ' + (err?.message || err) }); return false; }
  })();
  const ok = await saving;
  saving = null;
  return ok;
}

// Refuses what would not load; returns the world's text.
function check(text) { fromSave(content, unpackSave(text)); return text; }

const handlers = {
  list: async () => postMessage({ t: 'list', roster }),
  create: async (d) => {
    const e = R.addStory(roster, d, now());
    await put([['roster', roster]]);
    postMessage({ t: 'created', id: e.id });
  },
  setClass: async (d) => {
    const e = roster.chars.find((c) => c.id === d.id);
    if (e) { e.cls = d.cls; await put([['roster', roster]]); }
    postMessage({ t: 'list', roster });
  },
  rollGo: async (d) => {
    if (host?.world && entry?.mode === 'test') await stop();
    const e = R.setTest(roster, d.card, now());
    const world = createWorld(content, d.card.seed | 0);
    await put([['roster', roster], ['test', packSave(toSave(world))]]);
    postMessage({ t: 'created', id: e.id });
  },
  play: async (d) => { await stop(); await play(d.id); },
  fly: async (d) => { await stop(); fly(d); },
  menu: async () => { await stop(); postMessage({ t: 'atMenu' }); },
  // the page's ?debug: enough salvage to build and upgrade a ship
  kit: async () => {
    if (!host || !session) return;
    for (const [id, n] of [['plate', 60], ['wire', 40], ['sealant', 20], ['cell', 16], ['pelt', 8], ['spine', 8]]) host.gift(session.p, content.itemId[id], n);
  },
  // the Esc menu's Dev page
  dev: async (d) => {
    if (!host || !session) return;
    if (d.what === 'kit') await handlers.kit();
    else if (d.what === 'ship') host.spawnShip(session.p, d.design | 0, d.level | 0);
    else if (d.what === 'wear') host.setWear(session.p, Number(d.part) || 0);
    else if (d.what === 'go') host.goTo(session.p, d.x, d.y);
    else if (d.what === 'level') host.levelUp(session.p);
    else if (d.what === 'quest') host.startQuest(session.p, d.q | 0);
  },
  delete: async (d) => {
    const e = roster.chars.find((c) => c.id === d.id);
    if (!e) return;
    if (entry?.id === e.id) await stop();
    const drop = [R.worldKey(e), ...R.slotKeys(e), ...R.autoKeys(e)];
    R.remove(roster, e.id);
    await put([['roster', roster]], drop);
    postMessage({ t: 'list', roster });
  },
  slots: async () => postMessage({ t: 'slots', slots: entry?.slots || [], autos: entry?.autos || [], saved: 0 }),
  here: async (d) => { hereLabel = String(d.label || ''); },
  saveSlot: async (d) => {
    if (!host || entry?.mode !== 'story' || TEST) { postMessage({ t: 'slots', slots: [], saved: 0, why: 'Nothing is kept here.' }); return; }
    const e = entry;
    let n;
    try { n = R.setSlot(roster, e.id, { n: d.n | 0, label: d.label || '' }, now()); }
    catch (err) { postMessage({ t: 'slots', slots: e.slots || [], saved: 0, why: err.message }); return; }
    if (saving) await saving;
    const text = host.save();
    e.saved = now();
    // the world and the save written together with the list, so none disagrees with another
    await put([['roster', roster], [R.worldKey(e), text], [R.slotKey(e, n), text]]);
    postMessage({ t: 'slots', slots: e.slots, autos: e.autos || [], saved: n });
  },
  loadSlot: async (d) => {
    const e = roster.chars.find((c) => c.id === d.id);
    if (!e || !(d.auto ? e.autos : e.slots)?.some((x) => x.n === d.n)) throw new Error('That save is not here any more.');
    const text = await get(d.auto ? R.autoKey(e, d.n) : R.slotKey(e, d.n));
    if (!text) throw new Error('That save is not here any more.');
    check(text);
    const wasPlaying = !!host;
    await stop();
    await put([[R.worldKey(e), text]]);
    if (wasPlaying) postMessage({ t: 'atMenu', story: e.id });
    else await play(e.id);
  },
  dropSlot: async (d) => {
    const e = roster.chars.find((c) => c.id === d.id);
    if (e && R.dropSlot(roster, e.id, d.n)) await put([['roster', roster]], [R.slotKey(e, d.n)]);
    postMessage({ t: 'list', roster });
    if (entry?.id === e?.id) postMessage({ t: 'slots', slots: e.slots || [], autos: e.autos || [], saved: 0 });
  },
  export: async (d) => {
    const e = roster.chars.find((c) => c.id === (d.id ?? entry?.id));
    if (!e) return;
    if (entry?.id === e.id) await save(true);
    const text = (await get(R.worldKey(e))) || packSave(toSave(createWorld(content, 1)));
    postMessage({ t: 'export', text: R.packFile(e, text), file: R.fileName(e, classes) });
  },
  import: async (d) => {
    let file;
    try { file = R.unpackFile(d.text); check(file.text); }
    catch (err) { throw new Error('That file is not a save this game can read: ' + (err?.message || err)); }
    const head = file.head || { mode: 'story' };
    if (d.into === 'test') {
      // a Story character can be looked at in Test; the Story save it came from is not touched
      const card = { roll: head.roll || 'from a file', seed: 0, pins: head.pins || {}, cls: head.cls || null, level: head.level || null, points: head.points || null, name: head.name || 'Wanderer', look: head.look || R.defaultLook(), ship: head.ship || null };
      if (entry?.mode === 'test') await stop();
      const e = R.setTest(roster, card, now());
      await put([['roster', roster], ['test', file.text]]);
      postMessage({ t: 'created', id: e.id });
      return;
    }
    if (head.mode === 'test') throw new Error('That is a Test character. It can be opened in Test, not in Story.');
    const e = R.addStory(roster, { name: R.freeName(head.name || nameInSave(file.text) || 'Wanderer', roster), cls: head.cls, look: head.look, past: head.past }, now());
    await put([['roster', roster], [R.worldKey(e), file.text]]);
    postMessage({ t: 'created', id: e.id });
  },
};

// The name a save from before characters gave its one player.
function nameInSave(text) {
  const m = /^\{[^\n]*"name":"([^"]+)"/m.exec(text.split('#player')[1] || '');
  return m ? m[1] : null;
}

onmessage = async (ev) => {
  const d = ev.data;
  if (d.t === 'send') { if (session) session.send(d.m); else early.push(d.m); return; }
  if (d.t === 'save') {
    const fly = entry?.mode === 'fly';
    save(true).then((ok) => { if (d.reply) postMessage({ t: 'saved', ok, fly }); });
    return;
  }
  try {
    await ready;
    await handlers[d.t]?.(d);
  } catch (err) {
    postMessage({ t: 'trouble', why: String(err?.message || err), fatal: d.t === 'play' || d.t === 'fly' });
  }
};

ready.catch((e) => postMessage({ t: 'trouble', why: String(e?.message || e), fatal: true }));
