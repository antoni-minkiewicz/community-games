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
  for (const k of npcKinds) if (k) k.gives = quests.map((q, i) => (q.giver === npcKindId[k.id] ? i : -1)).filter((i) => i >= 0);
  const { flags, flagId, exchanges } = compileDialogue(raw, { itemId, skillId, npcKindId, npcKinds, questId, quests });
  const r = raw.rules;
  return {
    raw,
    items, itemId, skills, skillId, nodeKinds, nodeKindId, map, npcKinds, npcKindId, spawns, quests, questId,
    flags, flagId, exchanges,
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
      greets: (strings[id]?.greets || []).length,
      tree: null, // their conversation, from dialogue.json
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

// Conversations (dialogue.json). Each person who talks may have a tree: a "hub" node that a
// conversation opens on, and nodes with lines (what they say, the first that fits) and
// options (what you may answer, those that fit). Lines and options may carry a condition
// ("if") and things that happen ("do"). An option goes "to" another node, or ends the talk.
// The words are in strings.json, under dialogue.<person>.<node>.
//
//   if: { flag } { not: flag } { quest, is: none|active|done|begun, step } { has: item, count }
//       { level: { skill: n } }, or a list of these, all of which must hold
//   do: { set: flag(s) } { clear: flag(s) } { give: { item: n } } { take: { item: n } } { xp: { skill: n } }
//
// Flags are what a person remembers about you, per player. Exchanges are a few lines two
// people say to each other when they stand near: { id: [speaker, speaker, ...] }.
function compileDialogue(raw, { itemId, skillId, npcKindId, npcKinds, questId, quests }) {
  const d = raw.dialogue || {};
  const flags = [];
  const flagId = {};
  const flag = (name) => {
    if (typeof name !== 'string' || !name) throw new Error(`a flag must be a name, not ${JSON.stringify(name)}`);
    if (flagId[name] === undefined) { flagId[name] = flags.length; flags.push(name); }
    return flagId[name];
  };
  const where = (at) => (what) => { throw new Error(`dialogue ${at}: ${what}`); };

  function cond(c, at) {
    if (!c) return null;
    const fail = where(at);
    const all = (Array.isArray(c) ? c : [c]).map((x) => {
      const out = [];
      for (const k of Object.keys(x)) if (!['flag', 'not', 'quest', 'is', 'step', 'has', 'count', 'level'].includes(k)) fail(`"${k}" is not a condition`);
      if (x.flag) out.push({ flag: flag(x.flag), want: 1 });
      if (x.not) out.push({ flag: flag(x.not), want: 0 });
      if (x.quest) {
        const q = questId[x.quest];
        if (q === undefined) fail(`"${x.quest}" is not a quest`);
        const n = quests[q].steps.length;
        const range = x.step ? [x.step, x.step]
          : { none: [0, 0], active: [1, n], done: [n + 1, n + 1], begun: [1, n + 1] }[x.is || 'begun'];
        if (!range) fail(`"${x.is}" is not a quest state`);
        out.push({ quest: q, lo: range[0], hi: range[1] });
      }
      if (x.has) {
        if (!itemId[x.has]) fail(`"${x.has}" is not an item`);
        out.push({ item: itemId[x.has], count: x.count | 0 || 1 });
      }
      if (x.level) for (const [s, v] of Object.entries(x.level)) {
        if (skillId[s] === undefined) fail(`"${s}" is not a skill`);
        out.push({ skill: skillId[s], level: v | 0 });
      }
      return out;
    });
    return all.flat();
  }

  function effects(e, at) {
    if (!e) return null;
    const fail = where(at);
    const list = (v) => (Array.isArray(v) ? v : [v]);
    const items = (o) => Object.entries(o).map(([i, n]) => { if (!itemId[i]) fail(`"${i}" is not an item`); return [itemId[i], n | 0 || 1]; });
    for (const k of Object.keys(e)) if (!['set', 'clear', 'give', 'take', 'xp'].includes(k)) fail(`"${k}" is not something that can happen`);
    return {
      set: e.set ? list(e.set).map(flag) : [],
      clear: e.clear ? list(e.clear).map(flag) : [],
      give: e.give ? items(e.give) : [],
      take: e.take ? items(e.take) : [],
      xp: Object.entries(e.xp || {}).map(([s, v]) => { if (skillId[s] === undefined) fail(`"${s}" is not a skill`); return [skillId[s], v | 0]; }),
    };
  }

  for (const [who, tree] of Object.entries(d.people || {})) {
    const kind = npcKindId[who];
    if (!kind) throw new Error(`dialogue for "${who}", who is not an npc kind`);
    if (!npcKinds[kind].talk) throw new Error(`dialogue for "${who}", who does not talk`);
    const ids = Object.keys(tree.nodes || {});
    const nodeAt = Object.fromEntries(ids.map((id, i) => [id, i]));
    const to = (id, at) => { if (nodeAt[id] === undefined) where(at)(`"${id}" is not a node`); return nodeAt[id]; };
    const nodes = ids.map((id) => {
      const nd = tree.nodes[id];
      const at = `${who}.${id}`;
      if (!nd.lines?.length) where(at)('a node needs at least one line');
      return {
        id,
        lines: nd.lines.map((l) => ({ id: l.id, cond: cond(l.if, at), does: effects(l.do, at) })),
        options: (nd.options || []).map((o) => ({ id: o.id, cond: cond(o.if, at), does: effects(o.do, at), to: o.to ? to(o.to, at) : -1 })),
      };
    });
    npcKinds[kind].tree = { hub: to(tree.hub, who), nodes };
  }

  const exchanges = Object.entries(d.exchanges || {}).map(([id, speakers]) => {
    const ks = speakers.map((s) => { if (!npcKindId[s]) throw new Error(`exchange "${id}" names "${s}", who is not an npc kind`); return npcKindId[s]; });
    const b = ks.find((k) => k !== ks[0]);
    if (!b) throw new Error(`exchange "${id}" needs two people`);
    if (ks.some((k) => k !== ks[0] && k !== b)) throw new Error(`exchange "${id}" is for two people only`);
    return { id, a: ks[0], b, lines: ks.map((k) => (k === ks[0] ? 0 : 1)) };
  });
  return { flags, flagId, exchanges };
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
