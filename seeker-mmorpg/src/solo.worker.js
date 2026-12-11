// Solo: the host in a worker in the page. The page talks to it by messages exactly as it
// would to a server. The save is kept in the browser (IndexedDB) under this game's own name.
//
// From the page: { t: 'send', m }  a protocol message      { t: 'save' }  save now
//                { t: 'export' }   ask for the save text   { t: 'import', text }
// To the page:   { t: 'news', text }  { t: 'export', text }  { t: 'imported' }  { t: 'trouble', why }

import { loadContent } from './load-content.js';
import { createWorld, fromSave, unpackSave } from './sim/index.js';
import { createHost } from './host/host.js';
import { testMapName, withTestMap } from './test-map.js';
import { inflateBrowser } from './sim/land/png.js';

const KEY = 'solo';
const TICK_MS = 250;
const CATCH_UP = 1200; // ticks run at once after the browser held the timer back: five minutes

const TEST = testMapName(self.location.search); // a test map: no save is read or written
const get = async (f) => {
  const r = await fetch(new URL('../content/' + f, import.meta.url));
  if (!r.ok) throw new Error('could not load ' + f);
  return r;
};
const read = withTestMap(async (f) => (await get(f)).text(), new URL('../', import.meta.url), TEST);
const readBytes = async (f) => new Uint8Array(await (await get(f)).arrayBuffer());

function db() {
  return new Promise((ok, no) => {
    const q = indexedDB.open('seeker-mmorpg', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
}
async function kv(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const tx = d.transaction('kv', mode);
    const q = fn(tx.objectStore('kv'));
    tx.oncomplete = () => { d.close(); ok(q.result); };
    tx.onerror = () => { d.close(); no(tx.error); };
  });
}
const loadText = () => kv('readonly', (s) => s.get('save')).catch(() => null);
const storeText = (text) => kv('readwrite', (s) => s.put(text, 'save'));

let host = null, session = null, content = null;
const early = [];

async function start() {
  const t0 = performance.now();
  content = await loadContent(read, readBytes, inflateBrowser);
  console.info(`worker: content and map in ${Math.round(performance.now() - t0)} ms`);
  const text = TEST ? null : await loadText();
  let world;
  if (text) {
    try { world = fromSave(content, unpackSave(text)); }
    catch (e) { postMessage({ t: 'trouble', why: String(e.message || e), fatal: true }); return; }
  } else {
    world = createWorld(content, (Date.now() % 2147483647) | 0);
  }
  host = createHost({ world, now: () => performance.now(), tickMs: TICK_MS });
  session = host.join(KEY, 'Wanderer');
  session.onNews((t) => postMessage({ t: 'news', text: t }));
  for (const m of early.splice(0)) session.send(m);

  let due = performance.now() + TICK_MS;
  const loop = () => {
    const now = performance.now();
    let n = 0;
    while (now >= due && n < CATCH_UP) { host.tick(); due += TICK_MS; n++; }
    if (now >= due) due = now + TICK_MS; // hidden for longer than that: the world rested
    setTimeout(loop, Math.max(0, due - performance.now()));
  };
  setTimeout(loop, TICK_MS);
  setInterval(save, 1000);
}

let saving = false;
async function save(force = false) {
  if (!host || TEST || saving || (!host.dirty && !force)) return;
  saving = true;
  try { await storeText(host.save()); } catch (e) { postMessage({ t: 'trouble', why: 'The game could not be saved in this browser: ' + (e?.message || e) }); }
  saving = false;
}

onmessage = async (e) => {
  const d = e.data;
  if (d.t === 'send') { if (session) session.send(d.m); else early.push(d.m); }
  else if (d.t === 'save') save(true);
  else if (d.t === 'export') postMessage({ t: 'export', text: host ? host.save() : '' });
  else if (d.t === 'import') {
    try {
      fromSave(content, unpackSave(d.text)); // refuse what would not load
      host = null; // nothing more is saved over it
      await storeText(d.text);
      postMessage({ t: 'imported' });
    } catch (err) { postMessage({ t: 'trouble', why: 'That file is not a save this game can read: ' + (err?.message || err) }); }
  }
};

start().catch((e) => postMessage({ t: 'trouble', why: String(e?.message || e), fatal: true }));
