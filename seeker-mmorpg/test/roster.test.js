// The roster and the test roll, without storage or a screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as R from '../src/roster.js';

const load = async (f) => JSON.parse(await readFile(new URL('../content/' + f, import.meta.url), 'utf8'));
const classes = (await load('classes.json')).classes;
const looks = await load('looks.json');

test('names: the rules the menu shows', () => {
  const r = R.emptyRoster();
  R.addStory(r, { name: 'Tarn', cls: 'warden' }, 1);
  assert.equal(R.nameProblem('Ilse', r), '');
  assert.equal(R.nameProblem("Ilse-Mar", r), '');
  assert.match(R.nameProblem('T', r), /two/);
  assert.match(R.nameProblem('x'.repeat(17), r), /sixteen/);
  assert.match(R.nameProblem("O'Ma-ren", r), /one/);
  assert.match(R.nameProblem('Tarn9', r), /letters/);
  assert.match(R.nameProblem(' tarn ', r), /already/);
  assert.equal(R.freeName('Tarn', r), 'Tarn II');
  assert.equal(R.freeName('?', r), 'Wanderer');
});

test('at most eight Story characters; the test character does not count', () => {
  const r = R.emptyRoster();
  for (let i = 0; i < R.MAX_CHARS; i++) R.addStory(r, { name: looks.names[i], cls: 'cantor' }, 100 + i);
  assert.throws(() => R.addStory(r, { name: 'Halvard', cls: 'cantor' }, 200), /eight/);
  R.setTest(r, R.rollTest(classes, looks, 5), 300);
  R.setTest(r, R.rollTest(classes, looks, 6), 301);
  assert.equal(r.chars.filter((c) => c.mode === 'test').length, 1);
  assert.equal(new Set(r.chars.map((c) => c.id)).size, r.chars.length);
});

test('the save from before characters becomes Wanderer, with no class, and is Continue', () => {
  const r = R.emptyRoster();
  const e = R.fromOldSave(r, 9);
  assert.equal(e.name, 'Wanderer');
  assert.equal(e.cls, null);
  assert.equal(r.last, e.id);
  assert.equal(R.worldKey(e), 'story:' + e.id);
});

test('a file carries its character, and an old reader skips that line', () => {
  const e = { id: 'a', mode: 'test', name: 'Brann', cls: 'lancer', look: R.defaultLook(), roll: '0000-0042', level: 46, points: [30, 7] };
  const text = R.packFile(e, '#world\n{"format":2}\n');
  const { head, text: world } = R.unpackFile(text);
  assert.equal(head.mode, 'test');
  assert.equal(head.level, 46);
  assert.equal(world, '#world\n{"format":2}\n');
  assert.deepEqual(R.unpackFile('#world\nx\n').head, null);
  assert.equal(R.fileName(e, classes), 'seeker-test-0000-0042.txt');
  assert.equal(R.fileName({ mode: 'story', name: "Ilse O'Hara", cls: 'cantor' }, classes), 'seeker-ilse-o-hara-cantor.txt');
});

test('a thousand rolls: the same seed gives the same card, and every card is legal', () => {
  const can = new Set(classes.filter((c) => c.answers).map((c) => c.id));
  for (let s = 0; s < 1000; s++) {
    const seed = s * 7919 % 1e8;
    const a = R.rollTest(classes, looks, seed), b = R.rollTest(classes, looks, seed);
    assert.deepEqual(a, b);
    assert.ok(can.has(a.cls), 'only spirits that answer are rolled');
    assert.ok(a.level >= 40 && a.level <= 50);
    assert.equal(a.points[0] + a.points[1], a.level - 9);
    assert.ok(a.points.every((p) => p >= 0));
    assert.equal(R.parseRoll(a.roll), seed);
  }
  const pinned = R.rollTest(classes, looks, 123, { cls: 'augur', lo: 46, hi: 46, hull: 'skiff' });
  assert.equal(pinned.cls, 'augur');
  assert.equal(pinned.level, 46);
  assert.equal(pinned.ship.hull, 'skiff');
  assert.equal(R.rollTest(classes, looks, 123, { cls: 'outrider' }).cls !== 'outrider', true, 'a spirit that does not answer cannot be pinned');
});

test('saves: a Story character keeps up to MAX_SLOTS, the first free one by default', () => {
  const r = R.emptyRoster();
  const e = R.addStory(r, { name: 'Ash', cls: 'stone' }, 1);
  assert.equal(R.setSlot(r, e.id, { label: 'Level 2' }, 10), 1);
  assert.equal(R.setSlot(r, e.id, {}, 11), 2);
  assert.equal(R.setSlot(r, e.id, { n: 1, label: 'again' }, 12), 1);
  assert.deepEqual(e.slots, [{ n: 1, at: 12, label: 'again' }, { n: 2, at: 11, label: '' }]);
  for (let i = 3; i <= R.MAX_SLOTS; i++) R.setSlot(r, e.id, {}, 20 + i);
  assert.throws(() => R.setSlot(r, e.id, {}, 30), /Every save is used/);
  assert.throws(() => R.setSlot(r, e.id, { n: R.MAX_SLOTS + 1 }, 30), /no such save/);
  assert.equal(R.dropSlot(r, e.id, 2), true);
  assert.equal(R.setSlot(r, e.id, {}, 40), 2);
  assert.deepEqual(R.slotKeys(e).slice(0, 2), [`slot:${e.id}:1`, `slot:${e.id}:2`]);
});

test('autosaves: the last MAX_AUTOS are kept, newest first, a new one over the oldest', () => {
  const r = R.emptyRoster();
  const e = R.addStory(r, { name: 'Ash', cls: 'stone' }, 1);
  for (let i = 1; i <= R.MAX_AUTOS; i++) assert.equal(R.pushAuto(r, e.id, 'Level ' + i, 100 * i), i);
  assert.deepEqual(e.autos.map((x) => x.n), [5, 4, 3, 2, 1]);
  assert.equal(R.pushAuto(r, e.id, 'later', 1000), 1, 'the oldest is taken over');
  assert.equal(R.pushAuto(r, e.id, '', 1100), 2);
  assert.equal(e.autos.length, R.MAX_AUTOS);
  assert.deepEqual(e.autos.map((x) => x.at), [1100, 1000, 500, 400, 300]);
  assert.equal(e.autos[1].label, 'later');
  assert.deepEqual(R.autoKeys(e)[0], `auto:${e.id}:2`);
  R.setTest(r, { name: 'T', cls: 'stone', look: {}, roll: '0000-0001' }, 2);
  assert.throws(() => R.pushAuto(r, 'test', '', 3), /Only a Story character/);
});

test('saves: the test character keeps none', () => {
  const r = R.emptyRoster();
  R.setTest(r, { name: 'T', cls: 'stone', look: {}, roll: '0000-0001' }, 1);
  assert.throws(() => R.setSlot(r, 'test', {}, 2), /Only a Story character/);
});
