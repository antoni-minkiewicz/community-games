// The host: the loop that feeds intents to the simulation each tick and hands each player the
// news from the areas around them. The worker in solo and the server for friends both wrap
// this one loop. It takes its clock from outside: the wrapper calls tick() when it is due,
// and now() is only used to answer pings.
//
//   const host = createHost({ world });
//   const s = host.join('solo', 'Wanderer');
//   s.onNews((text) => ...);     // one JSON batch per tick, [[TICK, n, ack], ...]
//   s.send([C.GO, 1, 0, 8000, 12100, 0, 1024, 0]);
//   host.tick();

import { PROTOCOL } from '../protocol.js';
import { C, S, step, newChanges, enterWorld, leaveWorld, standStill, describeChunk, describeSelf, toSave, packSave } from '../sim/index.js';
import { viewOf, distribute } from './areas.js';

const MAX_FREE = 4;

import { addItem } from '../sim/systems/pack.js';
import { giveShips, spawnShip, setWear, devGo } from '../sim/systems/ship.js';
import { addClassXp, classLevel } from '../sim/systems/class.js';
import { classXpFor } from '../sim/content.js';
import { acceptQuest, stageOf, questDone } from '../sim/systems/quest.js';

export function createHost({ world, now = () => 0, tickMs = 250, recorder = null }) {
  const sessions = new Set();
  let pending = newChanges();
  let lastTickAt = now();
  const host = {
    world,
    tickMs,
    sessions,
    dirty: false,
    rulesHash: (world.content.hash ^ Math.imul(PROTOCOL, 0x9e3779b1)) >>> 0,

    // opts: { cls, story, level } for a character of this browser's roster (see enterWorld)
    join(key, name = key, opts = {}) {
      for (const s of sessions) if (s.key === key) host.leave(s); // one connection per character
      recorder?.event(world.tick, 'join', key, name);
      const p = enterWorld(world, pending, key, name, opts);
      standStill(world, pending, p); // a character saved in the middle of a run starts standing
      host.dirty = true;
      const s = {
        key, p, chunks: new Set(), ack: 0, ackSent: 0, go: null, main: null, free: [], fn: null, early: [],
        out(text) { if (s.fn) s.fn(text); else s.early.push(text); },
        onNews(fn) { s.fn = fn; for (const t of s.early.splice(0)) fn(t); },
        send(msg) { receive(s, msg); },
        close() { host.leave(s); },
      };
      s.chunks = viewOf(world, p);
      const parts = [[S.WELCOME, PROTOCOL, host.rulesHash, world.tick, tickMs, p]];
      for (const key of s.chunks) parts.push(...describeChunk(world, key));
      parts.push(...describeSelf(world, p));
      s.out(JSON.stringify(parts));
      sessions.add(s);
      return s;
    },

    leave(s) {
      if (!sessions.delete(s)) return;
      recorder?.event(world.tick, 'leave', s.key);
      leaveWorld(world, pending, s.p);
      host.dirty = true;
    },

    tick() {
      const T = world.tick;
      recorder?.before(world);
      const intents = [];
      for (const s of sessions) {
        for (const it of s.free) intents.push(it);
        if (s.go) intents.push(s.go);
        if (s.main) intents.push(s.main);
        s.free = []; s.go = null; s.main = null;
        s.ack = s.seqIn ?? s.ack;
      }
      recorder?.intents(T, intents);
      const ch = pending;
      pending = newChanges();
      const busy = world.due.has(T); // somebody is on the move or something is due: the world changes
      step(world, intents, ch);
      if (ch.any || intents.length || busy) host.dirty = true;
      distribute(world, sessions, ch, T);
      lastTickAt = now();
    },

    // For trying things out in development (the page's ?debug): put things in a backpack.
    gift(p, item, amt) {
      addItem(world, pending, p, item, amt);
      host.dirty = true;
    },

    // For the title's Fly (never a played world): every ship, this one chosen, upgraded to
    // `level` on each track, and the player aboard it on the pad.
    giveShips(p, design, level) {
      const ok = giveShips(world, pending, p, design, level, world.tick);
      host.dirty = true;
      return ok;
    },

    // The Esc menu's Dev page (solo only): a ship set down beside the player, the hull worn to a part.
    spawnShip(p, design, level) {
      const ok = spawnShip(world, pending, p, design, level, world.tick);
      host.dirty = true;
      return ok;
    },
    goTo(p, x, y) {
      const ok = devGo(world, pending, p, x | 0, y | 0, world.tick);
      host.dirty = true;
      return ok;
    },
    // the Dev page: just enough class experience for the next level (bonded only)
    levelUp(p) {
      const need = classXpFor(classLevel(world, p) + 1) - world.players.cols.cxp[p];
      addClassXp(world, pending, p, need);
      host.dirty = true;
    },
    // The quest list's skip, for a gap in the story while it is being written: quest q begins
    // as if its giver had offered it. False when it is under way already, or done and not repeated.
    startQuest(p, q) {
      const quest = world.content.quests[q];
      if (!quest || quest.auto) return false;
      if (stageOf(world, p, q) !== 0 && !(quest.repeat && questDone(world, p, q))) return false;
      acceptQuest(world, pending, p, q, world.tick);
      host.dirty = true;
      return true;
    },
    setWear(p, part) {
      const ok = setWear(world, pending, p, part);
      host.dirty = true;
      return ok;
    },

    // The world and every character, as one text.
    save() {
      host.dirty = false;
      return packSave(toSave(world));
    },
  };

  function receive(s, msg) {
    if (!Array.isArray(msg) || !Number.isInteger(msg[0])) return;
    const [kind, seq] = msg;
    if (kind === C.PING) {
      const ms = Math.max(0, Math.min(tickMs, now() - lastTickAt)) | 0;
      s.out(JSON.stringify([[S.PONG, seq, world.tick, ms]]));
      return;
    }
    if (kind === C.HELLO) return;
    if (!Number.isInteger(seq)) return;
    s.seqIn = seq;
    const intent = [s.p, kind, ...msg.slice(2)];
    if (kind === C.SAY || kind === C.MOVE || kind === C.DROP || kind === C.EAT || kind === C.JUMP) { if (s.free.length < MAX_FREE) s.free.push(intent); }
    else if (kind === C.GO) s.go = intent;
    else s.main = intent;
  }

  return host;
}
