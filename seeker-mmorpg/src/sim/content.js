// Content as it is written (text and JSON, with names) becomes content as the rules use it
// (numbers). Index 0 of every list means "nothing", so a zero in a table is empty.

import { parseMap } from './map.js';
import { hashString } from './table.js';

export function compileContent(raw) {
  const items = [null];
  const itemId = {};
  for (const [id, it] of Object.entries(raw.items)) {
    itemId[id] = items.length;
    items.push({ id, stack: !!it.stack, heal: it.heal | 0 });
  }
  const skills = [];
  const skillId = {};
  for (const id of Object.keys(raw.skills)) {
    skillId[id] = skills.length;
    skills.push({ id });
  }
  const nodeKinds = [null];
  const nodeKindId = {};
  for (const [id, n] of Object.entries(raw.nodes)) {
    nodeKindId[id] = nodeKinds.length;
    nodeKinds.push({
      id,
      item: itemId[n.item],
      skill: skillId[n.skill],
      level: n.level | 0,
      uses: n.uses | 0,
      respawn: n.respawn | 0,
      every: n.every | 0,
      xp: n.xp | 0,
      chance: n.chance | 0,
      chancePerLevel: n.chancePerLevel | 0,
      rareItem: n.rare ? itemId[n.rare.item] : 0,
      rareIn: n.rare ? n.rare.in | 0 : 0,
    });
  }
  const map = parseMap(raw.map, raw.legend, nodeKindId);
  const { npcKinds, npcKindId, spawns } = compileNpcs(raw, itemId);
  const { quests, questId } = compileQuests(raw, itemId, skillId, npcKindId);
  const ships = compileShips(raw, itemId);
  for (const k of npcKinds) if (k) k.gives = quests.map((q, i) => (q.giver === npcKindId[k.id] ? i : -1)).filter((i) => i >= 0);
  const r = raw.rules;
  return {
    raw,
    items, itemId, skills, skillId, nodeKinds, nodeKindId, map, npcKinds, npcKindId, spawns, quests, questId, ships,
    rules: {
      speed: r.speed | 0,
      radius: r.radius | 0,
      reach: r.reach | 0,
      moveSlack: r.moveSlack | 0,
      groundTicks: r.groundTicks | 0,
      packSlots: r.packSlots | 0,
      chunk: r.chunk | 0,
      sayLength: r.sayLength | 0,
      start: r.start,
      hp: r.hp | 0,
      hpPerLevel: r.hpPerLevel | 0,
      regen: r.regen | 0,
      beat: r.beat | 0,
      talkReach: r.talkReach | 0,
    },
    levels: levelTable(),
    hash: hashString(0x811c9dc5, JSON.stringify(raw)),
  };
}

// The people and creatures. A kind says what it is; a spawn says where one of them lives.
// A spawn's id (its kind, and a number after the first) is what the save remembers it by.
function compileNpcs(raw, itemId) {
  const npcKinds = [null];
  const npcKindId = {};
  const strings = raw.strings?.npcs || {};
  for (const [id, k] of Object.entries(raw.npcs?.kinds || {})) {
    npcKindId[id] = npcKinds.length;
    npcKinds.push({
      id,
      look: k.look || id,
      talk: !!k.talk,
      hp: k.hp | 0, // 0: cannot be fought
      hit: k.hit | 0,
      defence: k.defence | 0,
      accuracy: k.accuracy | 0,
      aggro: k.aggro | 0, // tiles: it comes for anyone this close
      leash: k.leash | 0, // tiles from home it will chase
      respawn: k.respawn | 0,
      xp: k.xp | 0,
      wander: k.wander | 0, // tiles from home it strolls
      speed: k.speed | 0,
      drops: (k.drops || []).map((d) => {
        if (!itemId[d.item]) throw new Error(`npc "${id}" drops "${d.item}", which is not in items.json`);
        return { item: itemId[d.item], chance: d.chance | 0, amt: d.amt || 1 };
      }),
      barks: (strings[id]?.barks || []).length,
    });
  }
  const spawns = [];
  const seen = {};
  for (const [kind, x, y] of raw.npcs?.spawns || []) {
    if (!npcKindId[kind]) throw new Error(`a spawn names "${kind}", which is not an npc kind`);
    seen[kind] = (seen[kind] || 0) + 1;
    spawns.push({ id: seen[kind] === 1 ? kind : `${kind}-${seen[kind]}`, kind: npcKindId[kind], x: x | 0, y: y | 0 });
  }
  return { npcKinds, npcKindId, spawns };
}

// Quests: a giver, what must be done first, steps, a reward. A step is one of
//   { talk: npc }   { kill: npc kind, count }   { bring: item, count, to: npc }
export const STEP = { TALK: 1, KILL: 2, BRING: 3 };
function compileQuests(raw, itemId, skillId, npcKindId) {
  const quests = [];
  const questId = {};
  const entries = Object.entries(raw.quests || {});
  entries.forEach(([id], i) => { questId[id] = i; });
  for (const [id, q] of entries) {
    const npc = (name) => { if (!npcKindId[name]) throw new Error(`quest "${id}" names "${name}", which is not an npc kind`); return npcKindId[name]; };
    const item = (name) => { if (!itemId[name]) throw new Error(`quest "${id}" names "${name}", which is not an item`); return itemId[name]; };
    quests.push({
      id,
      giver: npc(q.giver),
      needs: q.needs ? questId[q.needs] ?? (() => { throw new Error(`quest "${id}" needs "${q.needs}", which is not a quest`); })() : -1,
      steps: q.steps.map((s) => (s.talk ? { type: STEP.TALK, npc: npc(s.talk), count: 1 }
        : s.kill ? { type: STEP.KILL, npc: npc(s.kill), count: s.count | 0 || 1 }
          : { type: STEP.BRING, item: item(s.bring), count: s.count | 0 || 1, npc: npc(s.to) })),
      xp: Object.entries(q.reward?.xp || {}).map(([s, v]) => [skillId[s], v | 0]),
      items: Object.entries(q.reward?.items || {}).map(([i, v]) => [item(i), v | 0]),
    });
  }
  return { quests, questId };
}

// Ships: the designs one may build and what each costs, the upgrades by track and level, how
// fast a hull wears in flight and what mends it, where a new ship stands. Costs are lists
// of [item, count]. How each design flies is for the page (the rules never fly it).
export const UPGRADES = ['engine', 'wings', 'hull'];
function compileShips(raw, itemId) {
  const S = raw.ships;
  if (!S) return null;
  const cost = (where, c) => Object.entries(c || {}).map(([i, n]) => {
    if (!itemId[i]) throw new Error(`${where} needs "${i}", which is not an item`);
    return [itemId[i], n | 0];
  });
  const designs = Object.entries(S.designs).map(([id, d]) => ({ id, cost: cost(`ship "${id}"`, d.cost) }));
  const dirs = { east: [1024, 0], west: [-1024, 0], south: [0, 1024], north: [0, -1024] };
  return {
    designs,
    designId: Object.fromEntries(designs.map((d, i) => [d.id, i])),
    upgrades: UPGRADES.map((t) => (S.upgrades[t] || []).map((c, l) => cost(`the ${t} upgrade ${l + 1}`, c))),
    pad: { x: S.pad.x * 256 + 128, y: S.pad.y * 256 + 128, f: dirs[S.pad.heading] || dirs.east },
    benchReach: S.benchReach | 0,
    shipReach: S.shipReach | 0,
    most: S.wear.most | 0,
    perMinute: S.wear.perMinute | 0,
    hullEases: S.wear.hullEases | 0,
    repair: cost('mending', { sealant: S.repair.sealant, plate: S.repair.plate }),
    mends: S.repair.mends | 0,
  };
}

// Experience needed for each level, 1 to 99, in whole numbers.
function levelTable() {
  const t = [0, 0];
  let step = 80;
  for (let l = 2; l <= 99; l++) {
    t.push(t[l - 1] + step);
    step = (step * 11) / 10 | 0;
  }
  return t;
}

export function levelOf(levels, xp) {
  let l = 1;
  while (l < 99 && xp >= levels[l + 1]) l++;
  return l;
}
