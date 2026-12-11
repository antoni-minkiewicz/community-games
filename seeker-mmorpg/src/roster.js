// The characters kept in this browser, and the test roll. Plain functions with no storage and
// no screen: the worker keeps the roster in IndexedDB, the menu shows it, the tests check it.
//
// The roster: { chars: [entry], last: id or null }, read by the menu without loading a world.
// An entry: { id, mode: 'story' | 'test', name, cls (a class id or null), look, made, played,
//             and for a test character: roll (its number), pins, level, points }
// Each Story character's world is kept under 'story:<id>', the one test character's under 'test'.
// That world is the autosave: written as you play. A Story character also has up to MAX_SLOTS
// saves of their own, made from the Esc menu, each a copy of the world under 'slot:<id>:<n>',
// listed in the entry as slots: [{ n, at, label }]. Loading one puts it back as the world.
//
// A file to export is the world's save text with one line in front, '#character {...}', which
// older versions of the game skip when they read it.

import { rand } from './sim/rng.js';

export const MAX_CHARS = 8;
export const NAME_MIN = 2, NAME_MAX = 16;

export const emptyRoster = () => ({ chars: [], last: null });
export const worldKey = (entry) => (entry.mode === 'test' ? 'test' : 'story:' + entry.id);
export const storyChars = (roster) => roster.chars.filter((c) => c.mode === 'story');

// 2 to 16 letters, spaces, and at most one hyphen or apostrophe. Returns the reason it is
// refused, or '' when it is a good name.
export function nameProblem(name, roster, exceptId = null) {
  const n = name.trim();
  if (n.length < NAME_MIN) return 'At least two letters.';
  if (n.length > NAME_MAX) return 'At most sixteen letters.';
  if (!/^[\p{L} '-]+$/u.test(n)) return 'Only letters, spaces, and one hyphen or apostrophe.';
  if ((n.match(/['-]/g) || []).length > 1) return 'Only one hyphen or apostrophe.';
  if (/ {2}/.test(n)) return 'One space between words.';
  const low = n.toLowerCase();
  if (storyChars(roster).some((c) => c.id !== exceptId && c.name.toLowerCase() === low)) return 'You already have a character with this name.';
  return '';
}

export const cleanName = (name) => name.trim().replace(/\s+/g, ' ');

// A name for a character read from a file: its own, or with II, III... after it when that
// name is taken, or Wanderer when it is not a name the menu would allow.
export function freeName(name, roster) {
  const base = cleanName(String(name)).slice(0, NAME_MAX - 5);
  if (!nameProblem(name, roster)) return cleanName(name);
  if (nameProblem(base, { chars: [] })) return freeName('Wanderer', roster);
  for (const n of ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']) if (!nameProblem(base + ' ' + n, roster)) return base + ' ' + n;
  return base;
}

export function newId(roster, now) {
  let id = now.toString(36);
  while (roster.chars.some((c) => c.id === id)) id += 'x';
  return id;
}

export function defaultLook() { return { height: 'middling', build: 'even', cloak: 'worn', wrap: 'none' }; }

export function addStory(roster, { name, cls, look, past }, now) {
  if (storyChars(roster).length >= MAX_CHARS) throw new Error('You have eight characters already. Delete one to make another.');
  const problem = nameProblem(name, roster);
  if (problem) throw new Error(problem);
  const entry = { id: newId(roster, now), mode: 'story', name: cleanName(name), cls: cls || null, look: look || defaultLook(), past: past || null, made: now, played: 0 };
  roster.chars.push(entry);
  return entry;
}

// The one test character: replaces the one before.
export function setTest(roster, card, now) {
  roster.chars = roster.chars.filter((c) => c.mode !== 'test');
  if (roster.last === 'test') roster.last = null;
  const entry = { id: 'test', mode: 'test', name: card.name, cls: card.cls, look: card.look, made: now, played: 0, roll: card.roll, pins: card.pins, level: card.level, points: card.points, ship: card.ship };
  roster.chars.push(entry);
  return entry;
}

// ---------------------------------------------------------------- saves

// How long ago t was, in a few words.
export function ago(t, now = Date.now()) {
  if (!t) return 'not played yet';
  const m = Math.round((now - t) / 60000);
  if (m < 2) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export const MAX_SLOTS = 6;
export const slotKey = (entry, n) => `slot:${entry.id}:${n}`;
export const slotKeys = (entry) => (entry.slots || []).map((x) => slotKey(entry, x.n));

// Keep a save in slot n (1 to MAX_SLOTS), or in the first free one when n is missing or 0.
// Returns the slot's number. Throws when every slot is used and none was named.
export function setSlot(roster, id, { n = 0, label = '' } = {}, now = Date.now()) {
  const e = roster.chars.find((c) => c.id === id);
  if (!e || e.mode !== 'story') throw new Error('Only a Story character keeps saves.');
  const slots = e.slots || (e.slots = []);
  if (!n) {
    for (let i = 1; i <= MAX_SLOTS && !n; i++) if (!slots.some((x) => x.n === i)) n = i;
    if (!n) throw new Error(`Every save is used. Choose one to keep this over.`);
  }
  if (n < 1 || n > MAX_SLOTS) throw new Error('There is no such save.');
  const old = slots.findIndex((x) => x.n === n);
  const rec = { n, at: now, label: String(label).slice(0, 60) };
  if (old >= 0) slots[old] = rec; else slots.push(rec);
  slots.sort((a, b) => a.n - b.n);
  return n;
}

export function dropSlot(roster, id, n) {
  const e = roster.chars.find((c) => c.id === id);
  if (!e?.slots) return false;
  const was = e.slots.length;
  e.slots = e.slots.filter((x) => x.n !== n);
  return e.slots.length < was;
}

// Autosaves: besides the world written as you play, a copy taken every AUTO_EVERY of play and
// when you leave for the menu, kept under 'auto:<id>:<n>' and listed in the entry as
// autos: [{ n, at, label }], newest first. Only the last MAX_AUTOS are kept: a new one takes
// the place of the oldest.
export const MAX_AUTOS = 5;
export const AUTO_EVERY = 5 * 60 * 1000;
export const autoKey = (entry, n) => `auto:${entry.id}:${n}`;
export const autoKeys = (entry) => (entry.autos || []).map((x) => autoKey(entry, x.n));

// Note a new autosave for a Story character. Returns its number, the key to write it under.
export function pushAuto(roster, id, label = '', now = Date.now()) {
  const e = roster.chars.find((c) => c.id === id);
  if (!e || e.mode !== 'story') throw new Error('Only a Story character keeps saves.');
  const autos = e.autos || (e.autos = []);
  let n = 0;
  for (let i = 1; i <= MAX_AUTOS && !n; i++) if (!autos.some((x) => x.n === i)) n = i;
  if (!n) n = autos.reduce((a, b) => (b.at < a.at ? b : a)).n; // every one used: the oldest goes
  e.autos = [{ n, at: now, label: String(label).slice(0, 60) }, ...autos.filter((x) => x.n !== n)].sort((a, b) => b.at - a.at);
  return n;
}

export function remove(roster, id) {
  roster.chars = roster.chars.filter((c) => c.id !== id);
  if (roster.last === id) roster.last = null;
}

export function played(roster, id, now) {
  const c = roster.chars.find((e) => e.id === id);
  if (c) c.played = now;
  roster.last = id;
}

// The save kept by earlier versions (one world, 'Wanderer', under 'save') becomes the first
// Story character, with no class yet.
export function fromOldSave(roster, now) {
  const entry = { id: newId(roster, now), mode: 'story', name: 'Wanderer', cls: null, look: defaultLook(), made: now, played: now };
  roster.chars.unshift(entry);
  roster.last = entry.id;
  return entry;
}

// ---------------------------------------------------------------- files

const FIELDS = ['mode', 'name', 'cls', 'look', 'past', 'roll', 'pins', 'level', 'points', 'ship'];

export function packFile(entry, saveText) {
  const head = {};
  for (const k of FIELDS) if (entry[k] !== undefined) head[k] = entry[k];
  return '#character ' + JSON.stringify(head) + '\n' + saveText;
}

// -> { head (or null for a file from before characters), text: the world's save text }
export function unpackFile(text) {
  const nl = text.indexOf('\n');
  const first = nl < 0 ? text : text.slice(0, nl);
  if (!first.startsWith('#character ')) return { head: null, text };
  let head;
  try { head = JSON.parse(first.slice(11)); } catch { throw new Error('this file\'s first line is damaged'); }
  return { head, text: text.slice(nl + 1) };
}

const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'character';
export function fileName(entry, classes) {
  if (entry.mode === 'test') return `seeker-test-${entry.roll}.txt`;
  const cls = classes?.find((c) => c.id === entry.cls);
  return `seeker-${slug(entry.name)}${cls ? '-' + cls.id : ''}.txt`;
}

// ---------------------------------------------------------------- the test roll

// A roll's number, as people read it: two groups of four digits. Any seed from 0 to 99 999 999.
export const rollLabel = (seed) => { const s = String(seed % 1e8).padStart(8, '0'); return s.slice(0, 4) + '-' + s.slice(4); };
export function parseRoll(label) {
  const d = String(label).replace(/\D/g, '');
  if (!d || d.length > 8) return null;
  return Number(d);
}
export const newSeed = (now = Date.now(), salt = 0) => rand(now | 0, (now / 4294967296) | 0, salt, 7) % 1e8;

// Where each part of a roll draws from, so adding a part later does not change the others.
const DRAW = { cls: 1, level: 2, deep: 3, tree: 4, split: 5, name: 6, height: 7, build: 8, cloak: 9, hull: 10, ship: 11 };

// rollTest(classes, looks, seed, pins) -> a card. classes: content/classes.json's list;
// looks: content/looks.json; pins: { cls, lo, hi, hull } any of which may be missing.
// The same seed and pins always give the same card.
export function rollTest(classes, looks, seed, pins = {}) {
  const r = (what, n) => rand(seed, 0, 0x7e57, what) % n;
  const can = classes.filter((c) => c.answers);
  const cls = can.find((c) => c.id === pins.cls) || can[r(DRAW.cls, can.length)];
  const lo = Math.max(1, Math.min(50, pins.lo ?? 40)), hi = Math.max(lo, Math.min(50, pins.hi ?? 50));
  const level = lo + r(DRAW.level, hi - lo + 1);
  // one point per level from 10; half the rolls go deep in one tree, half split them
  const total = Math.max(0, level - 9);
  let a;
  if (r(DRAW.deep, 2) === 0) { const t = r(DRAW.tree, 2); a = t === 0 ? total : 0; }
  else a = Math.round(total * (0.35 + (r(DRAW.split, 31) / 100)));
  const points = [a, total - a];
  const pick = (list, what) => list[r(what, list.length)];
  const hullPin = looks.hulls.find((h) => h[0] === pins.hull);
  return {
    roll: rollLabel(seed), seed, pins: { ...pins },
    cls: cls.id, level, points,
    name: pick(looks.names, DRAW.name),
    look: { height: pick(looks.heights, DRAW.height)[0], build: pick(looks.builds, DRAW.build)[0], cloak: pick(looks.cloaks, DRAW.cloak)[0] },
    ship: { hull: (hullPin || pick(looks.hulls, DRAW.hull))[0], name: pick(looks.ships, DRAW.ship) },
  };
}
