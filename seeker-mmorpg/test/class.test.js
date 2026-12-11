import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, step, enterWorld, newChanges, hashWorld, toSave, fromSave, packSave, unpackSave, C, S, NOTE, NPC, NPC_BASE, DIALOG, TRIAL_IS } from '../src/sim/index.js';
import { rebuild } from '../src/sim/world.js';
import { hits, dist, UNIT } from '../src/sim/motion.js';
import { STEP, classXpFor } from '../src/sim/content.js';
import { bar, bondNow, heatNow, classLevel } from '../src/sim/systems/class.js';
import { maxHp } from '../src/sim/systems/fight.js';
import { countItem } from '../src/sim/systems/pack.js';

const spawnOf = (id) => content.spawns.findIndex((s) => s.id === id);
// The k-th nearest creature of a kind to the start (the land's creatures are named by their home).
const creature = (kind, k = 0) => {
  const [sx, sy] = content.rules.start;
  return content.spawns.map((s, i) => [i, s]).filter(([, s]) => content.npcKinds[s.kind].id === kind && !s.trial)
    .sort((a, b) => Math.hypot(a[1].x - sx, a[1].y - sy) - Math.hypot(b[1].x - sx, b[1].y - sy))[k][0];
};
const ab = (cls, id) => content.classes[content.classId[cls]].abilities.findIndex((a) => a.id === id);
const opening = content.questId.opening;
const Q = content.quests.length;

function putAt(world, p, x, y) {
  const P = world.players.cols;
  P.x[p] = x; P.y[p] = y;
  rebuild(world);
}
function besideNpc(world, n, d = 200) {
  const N = world.npcs.cols;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const x = N.x[n] + dx * d, y = N.y[n] + dy * d;
    if (!hits(content.map, x, y, content.rules.radius)) return [x, y];
  }
  throw new Error('no room beside npc ' + n);
}
const run = (world, ticks, intents = () => [], until = null) => {
  const out = [];
  for (let i = 0; i < ticks && !(until && until()); i++) out.push(step(world, intents(world.tick)));
  return out;
};
const told = (chs, p, kind) => chs.flatMap((ch) => (ch.player.get(p) || []).filter((m) => m[0] === kind));
const stage = (world, p) => world.players.cols.quest[p * Q + opening];

function story(cls, seed = 7) {
  const world = createWorld(content, seed);
  const ch = newChanges();
  const p = enterWorld(world, ch, 'ana', 'Ana', { cls, story: true });
  return { world, p, ch };
}
function tested(cls, level, seed = 7) {
  const world = createWorld(content, seed);
  const p = enterWorld(world, newChanges(), 'tess', 'Tess', { cls, level });
  return { world, p };
}

// Walk player p onto their spirit's spot (set down on a free side of it, then one step in).
function toSpot(world, p) {
  const spot = content.opening.spots[world.players.cols.cls[p] - 1];
  const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(([a, b]) => !hits(content.map, spot.x + a * 300, spot.y + b * 300, content.rules.radius));
  putAt(world, p, spot.x + dx * 300, spot.y + dy * 300);
  const P = world.players.cols, t0 = world.tick;
  return run(world, 6, (t) => (t === t0 ? [[p, C.GO, 0, P.x[p], P.y[p], 0, -dx * 1024, -dy * 1024]] : t === t0 + 1 ? [[p, C.GO, 0, P.x[p], P.y[p], 0, 0, 0]] : []));
}
// The vat, in tiles: the camp's, near the start.
function vatAt() {
  const map = content.map, [sx, sy] = content.rules.start;
  for (let y = sy - 40; y <= sy + 40; y++) for (let x = sx - 40; x <= sx + 40; x++) if (map.propNames[map.propAt(x, y)] === 'vat') return [x, y];
  throw new Error('no vat near the start');
}

// Fight out the trial: strike whatever of it is awake and nearest, until it is won.
function fightTrial(world, p, max = 6000) {
  const P = world.players.cols, N = world.npcs.cols;
  const chs = [];
  for (let i = 0; i < max && !P.bonded[p]; i++) {
    let intents = [];
    if (world.tick % 5 === 0 && P.act[p] !== 2) {
      let best = -1, bd = Infinity;
      for (let n = 0; n < world.npcs.count; n++) {
        if (!content.spawns[n].trial || N.state[n] === NPC.DEAD || content.npcKinds[content.spawns[n].kind].sting) continue;
        const d = dist(P.x[p], P.y[p], N.x[n], N.y[n]);
        if (d < bd) { bd = d; best = n; }
      }
      if (best >= 0) {
        putAt(world, p, ...besideNpc(world, best));
        intents = [[p, C.ATTACK, NPC_BASE + best]];
      }
    }
    chs.push(step(world, intents));
  }
  return chs;
}

test('every class that answers has its plain attack, its abilities to level 8, a spot and a trial', () => {
  for (const c of content.classes.filter((k) => k.answers)) {
    assert.ok(c.plain, `${c.id} has a plain attack`);
    assert.ok(c.abilities.length >= 5, `${c.id} has its abilities`);
    const spot = content.opening.spots[c.i];
    assert.ok(spot && spot.waves.length, `${c.id} has a trial`);
    // everything to level 9 fits the bar the level opens
    const { world, p } = tested(c.id, 9);
    assert.equal(bar(world, p).length, c.abilities.filter((a) => a.level <= 9).length, `${c.id}'s bar holds all it has learned`);
    for (const a of c.abilities.filter((x) => x.piece)) assert.ok(countItem(world, p, a.piece), `${c.id} at 9 has grown ${a.id}'s piece`);
  }
});

test('class experience follows 50 L (L + 1), and health grows with the class level', () => {
  assert.equal(classXpFor(2), 100);
  assert.equal(classXpFor(5), 2000);
  assert.equal(classXpFor(10), 16500);
  assert.equal(classXpFor(50), 2082500);
  const lo = tested('warden', 1), hi = tested('warden', 10);
  assert.equal(classLevel(hi.world, hi.p), 10);
  assert.ok(maxHp(hi.world, hi.p) > maxHp(lo.world, lo.p));
  // the Warden stands in front: more health than the Augur at the same level
  const au = tested('augur', 10);
  assert.ok(maxHp(hi.world, hi.p) > maxHp(au.world, au.p));
});

test('a new Story character comes ashore at the landing with the opening begun, and nobody offers other work', () => {
  const { world, p } = story('warden');
  const P = world.players.cols;
  assert.deepEqual([P.x[p], P.y[p]], content.opening.arrive);
  assert.equal(stage(world, p), 1, 'on the first step: talk to Olun');
  assert.equal(P.bonded[p], 0, 'not bonded before the trial');
  assert.equal(bar(world, p).length, 0);
  // Ise has the first watch, but not while the opening runs
  const ise = spawnOf('ise');
  putAt(world, p, ...besideNpc(world, ise));
  const chs = run(world, 1, () => [[p, C.TALK, NPC_BASE + ise]]);
  const d = told(chs, p, S.DIALOG)[0];
  assert.notEqual(d[2], DIALOG.OFFER);
  assert.ok(content.quests.every((q, i) => q.auto || P.quest[p * Q + i] === 0), 'no other quest begun');
});

test('the opening: Olun, the walk, the trial, the vat, and Ise, who then has the first watch', () => {
  const { world, p } = story('warden');
  const P = world.players.cols;
  const olun = spawnOf('olun');
  putAt(world, p, ...besideNpc(world, olun));
  let chs = run(world, 1, () => [[p, C.TALK, NPC_BASE + olun]]);
  assert.equal(told(chs, p, S.DIALOG)[0][2], DIALOG.STEP);
  assert.equal(content.quests[opening].steps[stage(world, p) - 1].type, STEP.GO);

  chs = toSpot(world, p);
  assert.equal(content.quests[opening].steps[stage(world, p) - 1].type, STEP.TRIAL, 'arriving begins the trial');
  assert.ok(P.trial[p], 'the trial runs');
  assert.ok(told(chs, p, S.TRIAL).length);

  chs = fightTrial(world, p);
  assert.equal(P.bonded[p], 1, 'the trial is won and you are bonded');
  assert.equal(classLevel(world, p), 2, 'the trial gives enough for level 2');
  assert.ok(told(chs, p, S.TRIAL).some((m) => m[3] === TRIAL_IS.WON));
  assert.equal(countItem(world, p, content.itemId.substrate) >= 2, true, 'it leaves substrate behind');
  assert.equal(content.quests[opening].steps[stage(world, p) - 1].type, STEP.GROW);

  // the plate needs growing before it can be used
  const plate = ab('warden', 'plate');
  chs = run(world, 1, () => [[p, C.CAST, plate, -1]]);
  assert.ok(told(chs, p, S.NOTE).some((m) => m[1] === NOTE.NO_PIECE));
  // at the vat
  const [vx, vy] = vatAt();
  putAt(world, p, (vx - 1) * UNIT + 128, vy * UNIT + 128);
  chs = run(world, 1, () => [[p, C.GROW]]);
  assert.ok(told(chs, p, S.NOTE).some((m) => m[1] === NOTE.GREW));
  assert.ok(countItem(world, p, content.itemId['shell-plate']), 'the plate is grown');
  assert.equal(content.quests[opening].steps[stage(world, p) - 1].type, STEP.TALK);

  const ise = spawnOf('ise');
  putAt(world, p, ...besideNpc(world, ise));
  chs = run(world, 1, () => [[p, C.TALK, NPC_BASE + ise]]);
  assert.equal(told(chs, p, S.DIALOG)[0][2], DIALOG.DONE, 'the opening is done');
  chs = run(world, 1, () => [[p, C.TALK, NPC_BASE + ise]]);
  const d = told(chs, p, S.DIALOG)[0];
  assert.equal(d[2], DIALOG.OFFER);
  assert.equal(d[3], content.questId['first-watch']);
});

test('a trial cannot be lost: at no health the spirit holds you up and it begins again', () => {
  const { world, p } = story('warden');
  const P = world.players.cols;
  P.quest[p * Q + opening] = 2; // on the walk
  toSpot(world, p);
  run(world, 40); // the first wave wakes
  assert.equal(P.wave[p], 1);
  const before = [P.x[p], P.y[p]];
  P.hurt[p] = maxHp(world, p) - 1;
  // stand there until a blow lands
  let held = false;
  for (let i = 0; i < 400 && !held; i++) { const ch = step(world, []); held = told([ch], p, S.NOTE).some((m) => m[1] === NOTE.HELD); }
  assert.ok(held, 'held up');
  assert.equal(P.hurt[p], 0, 'whole again');
  assert.ok(P.trial[p], 'the trial goes on');
  assert.ok(dist(P.x[p], P.y[p], before[0], before[1]) < 4 * UNIT, 'not sent to the fire');
});

test('walking away puts the trial to sleep; coming back begins it again', () => {
  const { world, p } = story('augur');
  const P = world.players.cols, N = world.npcs.cols;
  P.quest[p * Q + opening] = 2;
  toSpot(world, p);
  run(world, 40);
  const spot = content.opening.spots[P.cls[p] - 1];
  assert.ok(spot.waves[0].first < spot.waves[0].last);
  assert.notEqual(N.state[spot.waves[0].first], NPC.DEAD, 'awake');
  // set down on open ground about 20 tiles off, and take a step further
  let far = null;
  for (let r = 0; r < 12 && !far; r++) for (const [dx, dy] of [[20 + r, 0], [-20 - r, 0], [0, 20 + r], [0, -20 - r]]) if (!far && !hits(content.map, spot.x + dx * UNIT, spot.y + dy * UNIT, content.rules.radius)) far = [dx, dy];
  putAt(world, p, spot.x + far[0] * UNIT, spot.y + far[1] * UNIT);
  run(world, 6, (t) => (t === world.tick ? [[p, C.GO, 0, P.x[p], P.y[p], 0, Math.sign(far[0]) * 1024, Math.sign(far[1]) * 1024]] : []));
  assert.equal(P.trial[p], 0);
  for (let n = spot.waves[0].first; n < spot.waves[0].last; n++) assert.equal(N.state[n], NPC.DEAD, 'asleep again');
  toSpot(world, p);
  assert.ok(P.trial[p]);
});

test('a false shape struck is gone, and it costs you', () => {
  const { world, p } = story('augur');
  const P = world.players.cols, N = world.npcs.cols;
  P.quest[p * Q + opening] = 2;
  toSpot(world, p);
  run(world, 40);
  const spot = content.opening.spots[P.cls[p] - 1];
  let shade = -1;
  for (let n = spot.waves[0].first; n < spot.waves[0].last; n++) if (content.npcKinds[content.spawns[n].kind].sting) shade = n;
  putAt(world, p, ...besideNpc(world, shade));
  const hurt = P.hurt[p], t0 = world.tick;
  run(world, 8, (t) => (t === t0 ? [[p, C.ATTACK, NPC_BASE + shade]] : []));
  assert.equal(N.state[shade], NPC.DEAD);
  assert.ok(P.hurt[p] > hurt);
});

test('Bond is spent and comes back by the beat; Heat is made and cools; a wait is kept', () => {
  const { world, p } = tested('cantor', 8);
  const P = world.players.cols;
  P.hurt[p] = 5;
  const mend = ab('cantor', 'mend');
  run(world, 1, () => [[p, C.CAST, mend, -1]]);
  assert.equal(bondNow(world, p, world.tick), 100 - 12);
  assert.ok(P.hurt[p] < 5, 'healed');
  const beat = content.rules.beat;
  assert.equal(bondNow(world, p, world.tick + beat * 2), 98, 'five a beat for a Cantor');
  assert.equal(bondNow(world, p, world.tick + beat * 3), 100, 'full in three');
  const lamp = ab('cantor', 'salt-lamp');
  run(world, beat, () => []);
  run(world, 1, () => [[p, C.CAST, lamp, -1]]);
  assert.equal(heatNow(world, p, world.tick), 25);
  assert.equal(heatNow(world, p, world.tick + beat * 2), 25 - 3 * 2, 'cools three a beat');
  const chs = run(world, beat, () => (world.tick % beat === 0 ? [[p, C.CAST, lamp, -1]] : []));
  assert.ok(told(chs, p, S.NOTE).some((m) => m[1] === NOTE.NOT_READY), 'a wait of ten beats');
});

test('Heat at 100 locks tech until it is back to 50', () => {
  const { world, p } = tested('lancer', 2);
  const P = world.players.cols;
  const m = creature('marten', 2);
  putAt(world, p, ...besideNpc(world, m, 900));
  P.heat[p] = 95; P.heatAt[p] = world.tick;
  const lance = ab('lancer', 'lance');
  run(world, 1, () => [[p, C.CAST, lance, NPC_BASE + m]]);
  assert.equal(P.heatLock[p], 1);
  const chs = run(world, 12, () => [[p, C.CAST, lance, NPC_BASE + m]]);
  assert.ok(told(chs, p, S.NOTE).some((x) => x[1] === NOTE.TOO_HOT));
  // fifty points of cooling later, at seven a beat, it works again
  run(world, content.rules.beat * 8);
  assert.equal(heatNow(world, p, world.tick) <= 50, true);
  const after = run(world, 1, () => [[p, C.CAST, lance, NPC_BASE + m]]);
  assert.ok(!told(after, p, S.NOTE).some((x) => x[1] === NOTE.TOO_HOT));
});

test('abilities do what they say: Plate shields, Hammer Arm staggers, Anchor roots, Omen wears down, Reckon cannot miss', () => {
  // Warden
  let { world, p } = tested('warden', 8);
  let P = world.players.cols, N = world.npcs.cols;
  run(world, 1, () => [[p, C.CAST, ab('warden', 'plate'), -1]]);
  assert.ok(P.shield[p] > 0 && P.shieldUntil[p] > world.tick, 'a shield');
  const m = creature('marten', 1);
  putAt(world, p, ...besideNpc(world, m));
  run(world, 1, () => [[p, C.ATTACK, NPC_BASE + m]]);
  run(world, 5, () => []);
  const swing = N.swingAt[m];
  run(world, 1, () => [[p, C.CAST, ab('warden', 'hammer-arm'), NPC_BASE + m]]);
  run(world, 6, () => []);
  assert.ok(N.swingAt[m] > swing + content.rules.beat || N.state[m] === NPC.DEAD, 'staggered, or felled');
  run(world, 1, () => [[p, C.CAST, ab('warden', 'anchor'), -1]]);
  const at = [P.x[p], P.y[p]];
  const chs = run(world, 10, () => [[p, C.GO, 0, P.x[p], P.y[p], 0, 1024, 0]]);
  assert.deepEqual([P.x[p], P.y[p]], at, 'anchored: no walking');
  assert.ok(told(chs, p, S.NOTE).some((x) => x[1] === NOTE.ROOTED));
  run(world, 1, () => [[p, C.CAST, ab('warden', 'anchor'), -1]]);
  assert.equal(P.rootUntil[p], 0, 'lifted');

  // Augur: Omen wears a thornback down over the beats
  ({ world, p } = tested('augur', 1));
  P = world.players.cols; N = world.npcs.cols;
  const t = creature('thornback', 2);
  putAt(world, p, ...besideNpc(world, t, 2000));
  run(world, 1, () => [[p, C.CAST, ab('augur', 'omen'), NPC_BASE + t]]);
  const hurt0 = N.hurt[t];
  run(world, content.rules.beat * 10, () => []);
  assert.ok(N.hurt[t] > hurt0 || N.state[t] === NPC.DEAD || N.state[t] !== NPC.IDLE, 'Omen did harm');

  // Lancer: after Reckon the next shot lands
  ({ world, p } = tested('lancer', 2));
  P = world.players.cols; N = world.npcs.cols;
  const d = creature('thornback', 1);
  putAt(world, p, ...besideNpc(world, d, 1500));
  run(world, 1, () => [[p, C.CAST, ab('lancer', 'reckon'), -1]]);
  assert.ok(P.sureUntil[p] > world.tick);
  const left = N.hurt[d];
  run(world, 1, () => [[p, C.CAST, ab('lancer', 'lance'), NPC_BASE + d]]);
  assert.ok(N.hurt[d] > left, 'the Reckoned shot landed');
  assert.equal(P.sureUntil[p], 0, 'and Reckon is spent');
});

test('a character from before classes, given one, is bonded at once and has no opening', () => {
  const world = createWorld(content, 3);
  const p = enterWorld(world, newChanges(), 'old', 'Old');
  const P = world.players.cols;
  assert.equal(P.cls[p], 0);
  const again = enterWorld(world, newChanges(), 'old', 'Old', { cls: 'cantor', story: true });
  assert.equal(again, p);
  assert.equal(P.cls[p], content.classId.cantor + 1);
  assert.equal(P.bonded[p], 1);
  assert.equal(stage(world, p), 0);
});

test('a save in the middle of a trial loads, and the trial begins again from its start', () => {
  const { world, p } = story('lancer');
  const P = world.players.cols;
  P.quest[p * Q + opening] = 2;
  toSpot(world, p);
  run(world, 60);
  assert.ok(P.wave[p] >= 1);
  const text = packSave(toSave(world));
  const c = fromSave(content, unpackSave(text));
  assert.equal(hashWorld(c), hashWorld(world), 'nothing lost in the save');
  const q = enterWorld(c, newChanges(), 'ana', 'Ana', { cls: 'lancer', story: true });
  assert.ok(c.players.cols.trial[q], 'it begins again on joining at the spot');
  assert.equal(c.players.cols.wave[q], 0, 'from the start');
});

test('the same intents give the same world, with classes and trials in it', () => {
  const play = () => {
    const { world, p } = story('warden', 11);
    world.players.cols.quest[p * Q + opening] = 2;
    toSpot(world, p);
    fightTrial(world, p, 3000);
    run(world, 300, () => (world.tick % 7 === 0 ? [[p, C.CAST, ab('warden', 'brace'), -1]] : []));
    return hashWorld(world);
  };
  assert.equal(play(), play());
});
