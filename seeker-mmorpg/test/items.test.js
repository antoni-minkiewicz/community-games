// Items: what a new character wears, wearing and taking off, both hands, pockets, armour and
// the plain attack, searching the wreck, and that all of it survives a save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, toSave, fromSave, packSave, unpackSave, C, S, NOTE } from '../src/sim/index.js';
import { WEAR } from '../src/sim/kinds.js';
import { armourOf, hitOf, slotTakes, addItem } from '../src/sim/systems/pack.js';
import { levelOf } from '../src/sim/content.js';

const id = (name) => content.itemId[name];
const N = content.rules.slots, W = 9;

function setup() {
  const world = createWorld(content, 5);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  return { world, p, P: world.players.cols };
}
const slot = (w, p, i) => [w.players.cols.packItem[p * N + i], w.players.cols.packAmt[p * N + i]];
const worn = (w, p, place) => w.players.cols.worn[p * W + place];
const put = (w, p, i, name, amt = 1) => { w.players.cols.packItem[p * N + i] = id(name); w.players.cols.packAmt[p * N + i] = amt; };
const send = (w, ...its) => step(w, its);
const notes = (ch, p) => (ch.player.get(p) || []).filter((m) => m[0] === S.NOTE).map((m) => m[1]);
const setLevel = (w, p, skill, lvl) => { w.players.cols.xp[p * content.skills.length + content.skillId[skill]] = content.levels[lvl]; };

test('a new character starts in the kit', () => {
  const { world, p } = setup();
  for (const name of content.raw.rules.kit.worn) assert.equal(worn(world, p, content.items[id(name)].wear), id(name), name);
  assert.deepEqual(slot(world, p, 0), [id('berries'), 3]);
  assert.equal(armourOf(world, p), 2, 'felt wrap and soft boots');
  assert.equal(hitOf(world, p), 1, 'the flint knife');
});

test('wearing something puts what was worn there into its slot', () => {
  const { world, p } = setup();
  put(world, p, 5, 'oilskin-coat');
  send(world, [p, C.EQUIP, 5]);
  assert.equal(worn(world, p, WEAR.COAT), id('oilskin-coat'));
  assert.deepEqual(slot(world, p, 5), [id('felt-wrap'), 1]);
  send(world, [p, C.UNEQUIP, WEAR.COAT, -1]);
  assert.equal(worn(world, p, WEAR.COAT), 0);
  assert.equal(slot(world, p, 1)[0], id('oilskin-coat'), 'into the first free slot');
});

test('what cannot be worn, or asks a higher level, stays in the backpack', () => {
  const { world, p } = setup();
  put(world, p, 4, 'hull-plate');
  const ch = send(world, [p, C.EQUIP, 0], [p, C.EQUIP, 4]);
  assert.deepEqual(notes(ch, p), [NOTE.CANNOT_WEAR, NOTE.LEVEL]);
  assert.equal(slot(world, p, 4)[0], id('hull-plate'));
  setLevel(world, p, 'fight', 6);
  send(world, [p, C.EQUIP, 4]);
  assert.equal(worn(world, p, WEAR.COAT), id('hull-plate'));
});

test('a thing for both hands frees the other hand, and the other way round', () => {
  const { world, p } = setup();
  setLevel(world, p, 'fight', 10);
  put(world, p, 3, 'hatch-lid'); put(world, p, 4, 'maul');
  send(world, [p, C.EQUIP, 3]);
  assert.equal(worn(world, p, WEAR.OFF), id('hatch-lid'));
  send(world, [p, C.EQUIP, 4]);
  assert.equal(worn(world, p, WEAR.MAIN), id('maul'));
  assert.equal(worn(world, p, WEAR.OFF), 0, 'the lid is put away');
  assert.deepEqual(slot(world, p, 4), [id('flint-knife'), 1], 'the knife takes the maul\'s slot');
  assert.equal(slot(world, p, 1)[0], id('hatch-lid'));
  send(world, [p, C.EQUIP, 1]);
  assert.equal(worn(world, p, WEAR.OFF), id('hatch-lid'));
  assert.equal(worn(world, p, WEAR.MAIN), 0, 'the maul is put away');
  assert.equal(hitOf(world, p), 0);
});

test('a belt\'s pocket takes only food and fills first; a pack\'s takes anything', () => {
  const { world, p } = setup();
  const belt = content.rules.pockets.find((k) => k.wear === WEAR.BELT).base;
  const back = content.rules.pockets.find((k) => k.wear === WEAR.BACK).base;
  assert.ok(slotTakes(world, p, belt, id('ration-tin')));
  assert.ok(!slotTakes(world, p, belt, id('pelt')), 'no pelts in the belt');
  assert.ok(!slotTakes(world, p, belt + 2, id('ration-tin')), 'a rope belt has two pockets');
  assert.ok(!slotTakes(world, p, back), 'no pack, no pocket on the back');
  addItem(world, newChanges(), p, id('ration-tin'), 1);
  assert.deepEqual(slot(world, p, belt), [id('ration-tin'), 1], 'food goes to the belt first');
  const ch = send(world, [p, C.MOVE, 0, belt + 1], [p, C.MOVE, belt, 7]);
  assert.equal(slot(world, p, belt + 1)[0], id('berries'), 'berries may go in the belt');
  assert.equal(slot(world, p, 7)[0], id('ration-tin'), 'and the tin may come out');
  put(world, p, 9, 'pelt');
  const ch2 = send(world, [p, C.MOVE, 9, belt]);
  assert.deepEqual(notes(ch2, p), [NOTE.WONT_FIT]);
  assert.equal(slot(world, p, 9)[0], id('pelt'));
  assert.deepEqual(notes(ch, p), []);
  // a satchel opens six slots on the back
  put(world, p, 10, 'satchel');
  send(world, [p, C.EQUIP, 10]);
  assert.ok(slotTakes(world, p, back + 5, id('pelt')) && !slotTakes(world, p, back + 6));
});

test('a bag with things in its pocket stays on, and a new bag takes them over', () => {
  const { world, p } = setup();
  const back = content.rules.pockets.find((k) => k.wear === WEAR.BACK).base;
  put(world, p, 10, 'satchel'); put(world, p, 11, 'frame-pack');
  send(world, [p, C.EQUIP, 10]);
  for (let i = 0; i < 5; i++) put(world, p, back + i, 'pelt', 2);
  let ch = send(world, [p, C.UNEQUIP, WEAR.BACK, -1]);
  assert.deepEqual(notes(ch, p), [NOTE.POCKET_FULL]);
  assert.equal(worn(world, p, WEAR.BACK), id('satchel'));
  ch = send(world, [p, C.EQUIP, 11]);
  assert.deepEqual(notes(ch, p), [NOTE.LEVEL], 'the frame asks for salvage 5');
  setLevel(world, p, 'salvage', 5);
  send(world, [p, C.EQUIP, 11]);
  assert.equal(worn(world, p, WEAR.BACK), id('frame-pack'));
  assert.deepEqual(slot(world, p, 11), [id('satchel'), 1]);
  for (let i = 0; i < 5; i++) assert.deepEqual(slot(world, p, back + i), [id('pelt'), 2]);
  // ten things will not go back into six pockets
  for (let i = 5; i < 10; i++) put(world, p, back + i, 'spine');
  ch = send(world, [p, C.EQUIP, 11]);
  assert.deepEqual(notes(ch, p), [NOTE.POCKET_FULL]);
  assert.equal(worn(world, p, WEAR.BACK), id('frame-pack'));
});

test('armour turns blows aside and a weapon lands harder', () => {
  const { world, p } = setup();
  setLevel(world, p, 'fight', 10);
  for (const [i, name] of ['hull-plate', 'quarry-cap', 'gauntlets', 'hobnail-boots', 'hide-leggings', 'hatch-lid', 'sabre'].entries()) {
    put(world, p, 1 + i, name);
    send(world, [p, C.EQUIP, 1 + i]);
  }
  assert.equal(armourOf(world, p), 5 + 2 + 2 + 2 + 2 + 3);
  assert.equal(hitOf(world, p), 5);
});

test('searching wreck debris turns up things from its list, and teaches salvage', () => {
  const { world, p } = setup();
  const kind = content.nodeKindId.debris;
  const n = content.map.nodes.kind.findIndex((k) => k === kind);
  assert.ok(n >= 0, 'there is debris on the map');
  const loot = new Set(content.nodeKinds[kind].loot.map(([it]) => it));
  const P = world.players.cols;
  P.x[p] = content.map.nodes.x[n] * 256 + 128 + 300; P.y[p] = content.map.nodes.y[n] * 256 + 128;
  const before = new Set(Array.from(P.packItem.subarray(p * N, p * N + N)).filter(Boolean));
  for (let t = 0; t < 400 && world.nodeReady[n] <= world.tick; t++) step(world, t % 40 === 0 ? [[p, C.USE, 0, content.map.nodes.x[n], content.map.nodes.y[n], 0]] : []);
  const found = Array.from(P.packItem.subarray(p * N, p * N + N)).filter((it) => it && !before.has(it));
  assert.ok(found.length > 0, 'something was found');
  for (const it of found) assert.ok(loot.has(it), content.items[it].id);
  assert.ok(levelOf(content.levels, P.xp[p * content.skills.length + content.skillId.salvage]) >= 1);
  assert.ok(P.xp[p * content.skills.length + content.skillId.salvage] > 0);
});

test('what is worn and what is in the pockets survives a save', () => {
  const { world, p } = setup();
  const back = content.rules.pockets.find((k) => k.wear === WEAR.BACK).base;
  put(world, p, 10, 'satchel');
  send(world, [p, C.EQUIP, 10]);
  put(world, p, back + 3, 'crew-tag', 4);
  const again = fromSave(content, unpackSave(packSave(toSave(world))));
  for (let w = 0; w < W; w++) assert.equal(worn(again, p, w), worn(world, p, w));
  assert.deepEqual(slot(again, p, back + 3), [id('crew-tag'), 4]);
});

test('a character from before there was anything to wear is given the kit', () => {
  const { world, p } = setup();
  const save = toSave(world);
  // as format 3 wrote it: no "worn"
  for (const key of Object.keys(save.players)) {
    save.players[key] = save.players[key].split('\n').filter(Boolean).map((l) => {
      const r = JSON.parse(l);
      if (r.format) r.format = 4;
      if (r.player) delete r.player.worn;
      return JSON.stringify(r);
    }).join('\n') + '\n';
  }
  save.world = save.world.replace(/"format":\d+/, '"format":4');
  const again = fromSave(content, save);
  assert.equal(worn(again, p, WEAR.COAT), id('felt-wrap'));
  assert.equal(worn(again, p, WEAR.MAIN), id('flint-knife'));
});

test('others are told what someone wears', () => {
  const { world, p } = setup();
  put(world, p, 3, 'rain-hat');
  const ch = send(world, [p, C.EQUIP, 3]);
  const all = [...ch.chunk.values()].flat();
  assert.ok(all.some((m) => m[0] === S.WORN && m[1] === p && m[2] === WEAR.HEAD && m[3] === id('rain-hat')));
});
