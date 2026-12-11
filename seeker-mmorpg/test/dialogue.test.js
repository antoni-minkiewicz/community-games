import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, C, S, NPC_BASE, DIALOG, BARK, NOTE } from '../src/sim/index.js';
import { compileContent } from '../src/sim/content.js';
import { rebuild } from '../src/sim/world.js';
import { hits, UNIT } from '../src/sim/motion.js';
import { rawContentFromDisk } from '../src/node-content.js';

const spawnOf = (id) => content.spawns.findIndex((s) => s.id === id);
const strings = content.raw.strings;

function setup(seed = 7) {
  const world = createWorld(content, seed);
  const p = enterWorld(world, newChanges(), 'ana', 'Ana');
  return { world, p };
}

function besideNpc(world, n) {
  const N = world.npcs.cols;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const x = N.x[n] + dx * 200, y = N.y[n] + dy * 200;
    if (!hits(content.map, x, y, content.rules.radius)) return [x, y];
  }
  throw new Error('no room beside npc ' + n);
}

const told = (ch, p, kind) => (ch.player.get(p) || []).filter((m) => m[0] === kind);
const heard = (chs) => chs.flatMap((ch) => [...ch.chunk.values()].flat());

// A conversation, from the player's side: what they last said, and the answers on offer by name.
function talker(world, p) {
  const P = world.players.cols;
  let last = null;
  const once = (intent) => {
    const ch = step(world, [intent]);
    const notes = told(ch, p, S.NOTE);
    last = told(ch, p, S.DIALOG).at(-1) || null;
    return { d: last, notes };
  };
  return {
    talk(id) {
      const n = spawnOf(id);
      [P.x[p], P.y[p]] = besideNpc(world, n);
      rebuild(world);
      return once([p, C.TALK, NPC_BASE + n]).d;
    },
    // the names of the answers offered in the last reply
    answers() {
      const [, who, , , , , node, ...opts] = last;
      if (node < 0) return node === -2 ? ['accept', 'decline'] : [];
      const tree = content.npcKinds[content.spawns[who - NPC_BASE].kind].tree;
      return opts.map((i) => tree.nodes[node].options[i].id);
    },
    // answer by name (it must be on offer), or by a raw number
    say(answer) {
      const who = last[1];
      const opt = typeof answer === 'number' ? answer : (() => {
        const [, , , , , , node] = last;
        if (node === -2) return answer === 'accept' ? 0 : 1;
        const tree = content.npcKinds[content.spawns[who - NPC_BASE].kind].tree;
        const i = tree.nodes[node].options.findIndex((o) => o.id === answer);
        assert.ok(this.answers().includes(answer), `"${answer}" is on offer (offered: ${this.answers()})`);
        return i;
      })();
      return once([p, C.CHOOSE, who, opt]);
    },
    // the words of the last reply, as the page would show them
    text() {
      const [, who, what, , , line, node] = last;
      const k = content.npcKinds[content.spawns[who - NPC_BASE].kind];
      if (what !== DIALOG.NODE) return null;
      const nd = k.tree.nodes[node];
      return strings.dialogue[k.id][nd.id][nd.lines[line].id];
    },
  };
}

const has = (world, p, item) => {
  const P = world.players.cols, n = content.rules.packSlots;
  let c = 0;
  for (let i = 0; i < n; i++) if (P.packItem[p * n + i] === content.itemId[item]) c += P.packAmt[p * n + i];
  return c;
};
const flag = (world, p, f) => world.players.cols.flag[p * content.flags.length + content.flagId[f]];

test('every line and answer in a tree has words, and every exchange has a line per speaker', () => {
  for (const k of content.npcKinds) {
    if (!k?.tree) continue;
    for (const nd of k.tree.nodes) {
      const s = strings.dialogue?.[k.id]?.[nd.id];
      assert.ok(s, `${k.id}.${nd.id} has words`);
      for (const l of nd.lines) assert.ok(s[l.id], `${k.id}.${nd.id} line "${l.id}"`);
      for (const o of nd.options) assert.ok(s.ask?.[o.id] || strings.ui.answers?.[o.id], `${k.id}.${nd.id} answer "${o.id}"`);
    }
  }
  for (const e of content.exchanges) assert.equal(strings.exchanges[e.id]?.length, e.lines.length, `exchange ${e.id}`);
  for (const k of content.npcKinds) if (k?.talk) assert.ok(k.greets > 0, `${k.id} has greetings`);
});

test('a tree with a mistake in it is refused when the content is read', async () => {
  const raw = await rawContentFromDisk();
  const bad = (people) => () => compileContent({ ...raw, dialogue: { people } });
  assert.throws(bad({ olun: { hub: 'nowhere', nodes: { a: { lines: [{ id: 'x' }] } } } }), /not a node/);
  assert.throws(bad({ olun: { hub: 'a', nodes: { a: { lines: [{ id: 'x', if: { quest: 'nope' } }] } } } }), /not a quest/);
  assert.throws(bad({ olun: { hub: 'a', nodes: { a: { lines: [{ id: 'x', do: { give: { gold: 1 } } }] } } } }), /not an item/);
  assert.throws(bad({ olun: { hub: 'a', nodes: { a: { lines: [{ id: 'x', if: { flagg: 'y' } }] } } } }), /not a condition/);
  assert.throws(bad({ hare: { hub: 'a', nodes: { a: { lines: [{ id: 'x' }] } } } }), /does not talk/);
});

test('a first meeting is remembered, and answers lead from node to node and back', () => {
  const { world, p } = setup();
  const t = talker(world, p);
  let d = t.talk('olun');
  assert.equal(d[2], DIALOG.NODE);
  assert.match(t.text(), /Another one out of the fog/);
  assert.equal(flag(world, p, 'met-olun'), 1);
  assert.deepEqual(t.answers(), ['fire', 'camp', 'bye'], 'nothing about spirits yet');
  t.say('fire');
  assert.match(t.text(), /bargain/);
  t.say('bargain');
  t.say('back');
  assert.match(t.text(), /does not mind company/, 'back at the fire, and he knows you now');
  const { d: end } = t.say('bye');
  assert.equal(end[2], DIALOG.END);
  assert.equal(world.players.cols.talkN[p], 0, 'the talk is over');
  d = t.talk('olun');
  assert.match(t.text(), /does not mind company/);
});

test('a quest can be turned down, and is offered again', () => {
  const { world, p } = setup();
  const t = talker(world, p);
  const q = content.questId['first-watch'];
  let d = t.talk('ise');
  assert.equal(d[2], DIALOG.OFFER);
  assert.deepEqual(t.answers(), ['accept', 'decline']);
  d = t.say('decline').d;
  assert.equal(d[2], DIALOG.DECLINE);
  assert.equal(world.players.cols.quest[p * content.quests.length + q], 0, 'not begun');
  assert.ok(t.answers().includes('treeline'), 'and you can still talk');
  t.say('treeline');
  assert.match(t.text(), /things with no name/);
  d = t.talk('ise');
  assert.equal(d[2], DIALOG.OFFER, 'offered again');
  d = t.say('accept').d;
  assert.equal(d[2], DIALOG.ACCEPT);
  assert.equal(world.players.cols.quest[p * content.quests.length + q], 1);
  assert.equal(world.players.cols.talkN[p], 0, 'taking it on ends the talk');
  assert.deepEqual(t.answers(), [], 'with nothing more to answer');
});

test('Tam\'s hammer: what one person says opens an answer with another, and things change hands', () => {
  const { world, p } = setup();
  const t = talker(world, p);
  t.talk('fen');
  assert.ok(!t.answers().includes('hammer'), 'Fen has nothing to say of hammers yet');
  t.talk('tam');
  assert.ok(!t.answers().includes('give'));
  t.say('lost');
  assert.equal(flag(world, p, 'tam-hammer'), 1);
  t.talk('tam');
  assert.match(t.text(), /Still no hammer/);
  assert.ok(!t.answers().includes('lost'), 'asked once is enough');
  t.talk('fen');
  t.say('hammer');
  assert.equal(has(world, p, 'hammer'), 1);
  t.talk('fen');
  assert.ok(!t.answers().includes('hammer'), 'and Fen has given it up');
  const berries = has(world, p, 'berries');
  t.talk('tam');
  t.say('give');
  assert.equal(has(world, p, 'hammer'), 0, 'handed back');
  assert.equal(has(world, p, 'berries'), berries + 4, 'and thanked for it');
  t.talk('tam');
  assert.match(t.text(), /My hammer and I thank you/);
  assert.ok(!t.answers().includes('give'));
});

test('an answer that was not offered, or with nobody, is refused and changes nothing', () => {
  const { world, p } = setup();
  const t = talker(world, p);
  const tam = spawnOf('tam');
  let ch = step(world, [[p, C.CHOOSE, NPC_BASE + tam, 0]]);
  assert.ok(told(ch, p, S.NOTE).length, 'not talking to anyone');
  t.talk('tam');
  const give = content.npcKinds[content.npcKindId.tam].tree.nodes[0].options.findIndex((o) => o.id === 'give');
  const kept = has(world, p, 'berries');
  const { notes } = t.say(give); // no hammer to give
  assert.equal(notes[0][1], NOTE.BAD);
  assert.equal(has(world, p, 'berries'), kept);
  for (const junk of [-1, 99, 1.5, 'x', null]) step(world, [[p, C.CHOOSE, NPC_BASE + tam, junk]]);
  assert.equal(has(world, p, 'berries'), kept);
  // walk away, then answer: too far
  world.players.cols.x[p] += 20 * UNIT; rebuild(world);
  ch = step(world, [[p, C.CHOOSE, NPC_BASE + tam, 0]]);
  assert.equal(told(ch, p, S.NOTE)[0][1], NOTE.TOO_FAR);
});

test('Ise asks why you came, and Olun remembers the answer', () => {
  const { world, p } = setup();
  const t = talker(world, p);
  const Q = content.quests.length;
  t.talk('ise');
  t.say('decline');
  assert.ok(!t.answers().includes('why'), 'not before the first watch');
  world.players.cols.quest[p * Q + content.questId['first-watch']] = content.quests[content.questId['first-watch']].steps.length + 1;
  world.players.cols.ship[p] = 1; // the next quest is up the scar, for those with a ship
  t.talk('ise');
  t.say('decline'); // she offers the next quest; turn it down to talk
  t.say('why');
  assert.deepEqual(t.answers(), ['seeking', 'work', 'lost']);
  t.say('seeking');
  assert.equal(flag(world, p, 'came-seeking'), 1);
  t.talk('ise'); t.say('decline');
  assert.ok(!t.answers().includes('why'), 'asked and answered');
  t.talk('olun');
  t.say('bye');
  t.talk('olun');
  assert.match(t.text(), /You came looking for something/);
  const berries = has(world, p, 'berries');
  t.say('seeking');
  assert.equal(has(world, p, 'berries'), berries + 3);
  t.say('back');
  assert.ok(!t.answers().includes('seeking'), 'he says it once');
});

test('what people remember of you survives a save, by name', () => {
  const { world, p } = setup();
  const t = talker(world, p);
  t.talk('tam'); t.say('lost');
  t.talk('olun');
  const text = packSave(toSave(world));
  assert.match(text, /"flag":\[[^\]]*"tam-hammer"/);
  const w2 = fromSave(content, unpackSave(text));
  assert.equal(flag(w2, p, 'tam-hammer'), 1);
  assert.equal(flag(w2, p, 'met-olun'), 1);
  assert.equal(w2.players.cols.talkN[p], 0, 'a loaded character is talking to nobody');
  assert.equal(packSave(toSave(w2)), text, 'the save is stable');
});

test('people turn to a player who comes close and greet them, but not over and over', () => {
  const { world, p } = setup(3);
  const P = world.players.cols, N = world.npcs.cols;
  const olun = spawnOf('olun');
  [P.x[p], P.y[p]] = [N.x[olun] + 2 * UNIT, N.y[olun]];
  if (hits(content.map, P.x[p], P.y[p], content.rules.radius)) [P.x[p], P.y[p]] = besideNpc(world, olun);
  rebuild(world);
  const chs = [];
  for (let i = 0; i < 200; i++) chs.push(step(world, []));
  const greets = heard(chs).filter((m) => m[0] === S.BARK && m[1] === NPC_BASE + olun && m[3] === BARK.GREET);
  assert.equal(greets.length, 1, 'one greeting');
  const toMe = [P.x[p] - N.x[olun], P.y[p] - N.y[olun]];
  assert.ok(N.fx[olun] * toMe[0] + N.fy[olun] * toMe[1] > 0, 'he faces Ana');
});

test('two people near each other stop for an exchange, line by line, and the world can watch it', () => {
  const world = createWorld(content, 9);
  const N = world.npcs.cols;
  const chs = [];
  for (let i = 0; i < 12000; i++) chs.push(step(world, []));
  const lines = heard(chs).filter((m) => m[0] === S.BARK && m[3] === BARK.EXCHANGE);
  assert.ok(lines.length >= 6, `people talked among themselves (${lines.length} lines)`);
  // every line is said by the right one of the two, in order
  // (two pairs may talk at once, so each exchange is followed on its own)
  const at = new Map(); // exchange -> the line it is on
  for (const [, who, line, , e] of lines) {
    const ex = content.exchanges[e];
    const kind = content.spawns[who - NPC_BASE].kind;
    assert.equal(kind, ex.lines[line] === 0 ? ex.a : ex.b, `${ex.id} line ${line} by the right person`);
    if (line !== 0) assert.equal(at.get(e), line - 1, 'lines of one exchange follow each other');
    at.set(e, line);
  }
  for (let n = 0; n < world.npcs.count; n++) if (N.chatWith[n]) assert.equal(N.chatWith[N.chatWith[n] - 1] - 1, n, 'a pair is a pair');
  // and a save in the middle of it all carries on the same
  const text = packSave(toSave(world));
  const w2 = fromSave(content, unpackSave(text));
  for (let i = 0; i < 2000; i++) { step(world, []); step(w2, []); }
  assert.equal(hashWorld(w2), hashWorld(world));
});
