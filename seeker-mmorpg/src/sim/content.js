// Content as it is written (text and JSON, with names) becomes content as the rules use it
// (numbers). Index 0 of every list means "nothing", so a zero in a table is empty.

import { parseMap, walkable } from './map.js';
import { hashString } from './table.js';
import { WEAR, WEAR_PLACES } from './kinds.js';

const KINDS = ['made', 'grown', 'kept', 'named'];

export function compileContent(raw) {
  const skills = [];
  const skillId = {};
  for (const id of Object.keys(raw.skills)) {
    skillId[id] = skills.length;
    skills.push({ id });
  }
  const { items, itemId } = compileItems(raw, skillId);
  const nodeKinds = [null];
  const nodeKindId = {};
  for (const [id, n] of Object.entries(raw.nodes)) {
    nodeKindId[id] = nodeKinds.length;
    const loot = (n.loot || []).map((l) => {
      if (!itemId[l.item]) throw new Error(`node "${id}" gives "${l.item}", which is not in items.json`);
      return [itemId[l.item], l.w | 0 || 1];
    });
    if (!loot.length && !itemId[n.item]) throw new Error(`node "${id}" gives "${n.item}", which is not in items.json`);
    if (skillId[n.skill] === undefined) throw new Error(`node "${id}" asks for the skill "${n.skill}", which is not in skills.json`);
    nodeKinds.push({
      id,
      item: loot.length ? 0 : itemId[n.item], // one item, or a pick from the loot list
      loot,
      lootTotal: loot.reduce((a, l) => a + l[1], 0),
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
  const { classes, classId, abilityMax } = compileClasses(raw, itemId);
  const opening = compileOpening(raw, itemId, npcKindId, spawns, classes, classId, map);
  const ships = compileShips(raw, itemId);
  for (const k of npcKinds) if (k) k.gives = quests.map((q, i) => (q.giver === npcKindId[k.id] ? i : -1)).filter((i) => i >= 0);
  const r = raw.rules;
  // The pockets come after the backpack's own slots, one run of slots per place that opens one.
  const pockets = [];
  let base = r.packSlots | 0;
  for (const [place, max] of Object.entries(r.pockets || {})) {
    if (WEAR[place.toUpperCase()] === undefined) throw new Error(`rules.pockets names "${place}", which is not a place on the body`);
    pockets.push({ wear: WEAR[place.toUpperCase()], base, max: max | 0 });
    base += max | 0;
  }
  for (const it of items) {
    if (it?.pocket && !pockets.some((k) => k.wear === it.wear && k.max >= it.pocket)) throw new Error(`"${it.id}" opens a pocket of ${it.pocket} where rules.pockets has no room for one`);
  }
  // What a new character starts with: worn, and in the backpack.
  const kit = {
    worn: (r.kit?.worn || []).map((id) => { if (!(items[itemId[id]]?.wear >= 0)) throw new Error(`the kit wears "${id}", which cannot be worn`); return itemId[id]; }),
    pack: (r.kit?.pack || []).map(([id, n]) => { if (!itemId[id]) throw new Error(`the kit carries "${id}", which is not an item`); return [itemId[id], n | 0 || 1]; }),
  };
  return {
    raw,
    items, itemId, skills, skillId, nodeKinds, nodeKindId, map, npcKinds, npcKindId, spawns, quests, questId, ships,
    classes, classId, abilityMax, opening,
    rules: {
      speed: r.speed | 0,
      radius: r.radius | 0,
      reach: r.reach | 0,
      moveSlack: r.moveSlack | 0,
      groundTicks: r.groundTicks | 0,
      packSlots: r.packSlots | 0,
      slots: (r.packSlots | 0) + pockets.reduce((a, k) => a + k.max, 0), // every slot, pockets included
      pockets,
      kit,
      chunk: r.chunk | 0,
      sayLength: r.sayLength | 0,
      start: r.start,
      hp: r.hp | 0,
      hpPerLevel: r.hpPerLevel | 0,
      regen: r.regen | 0,
      beat: r.beat | 0,
      talkReach: r.talkReach | 0,
      measure: r.measure | 0 || 10,
      classHealth: r.classHealth | 0 || 120,
    },
    levels: levelTable(),
    hash: hashString(0x811c9dc5, JSON.stringify(raw)),
  };
}

// Items. Each has a family (what kind of thing it is: food, worn, held...) and a kind (made,
// grown, kept or named, in place of "common, rare, epic"). What can be worn says where; what is
// held in the main hand may need both. Armour, hit and a pocket are all an item may change.
function compileItems(raw, skillId) {
  const items = [null];
  const itemId = {};
  for (const [id, it] of Object.entries(raw.items)) {
    itemId[id] = items.length;
    const wear = it.wear === undefined ? -1 : WEAR[String(it.wear).toUpperCase()];
    if (wear === undefined) throw new Error(`item "${id}" is worn on "${it.wear}", which is not one of ${WEAR_PLACES.join(', ')}`);
    if (wear >= 0 && it.stack) throw new Error(`item "${id}" is worn, so it cannot stack`);
    if (it.kind && !KINDS.includes(it.kind)) throw new Error(`item "${id}" is of kind "${it.kind}", which is not one of ${KINDS.join(', ')}`);
    if (it.twoHands && wear !== WEAR.MAIN) throw new Error(`item "${id}" takes two hands but is not held in the main hand`);
    const needs = Object.entries(it.needs || {}).map(([s, l]) => {
      if (skillId[s] === undefined) throw new Error(`item "${id}" needs the skill "${s}", which is not in skills.json`);
      return [skillId[s], l | 0];
    });
    items.push({
      id,
      stack: !!it.stack,
      heal: it.heal | 0,
      family: it.family || 'raw',
      kind: it.kind || 'made',
      wear,
      twoHands: !!it.twoHands,
      armour: it.armour | 0,
      hit: it.hit | 0,
      needs,
      pocket: it.pocket ? it.pocket.slots | 0 : 0,
      holds: it.pocket?.holds ? new Set(it.pocket.holds) : null, // null: anything
    });
  }
  return { items, itemId };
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
      trial: !!k.trial, // wakes only in a trial (systems/trial.js), never by itself
      every: k.every | 0 || 1, // beats between its blows
      sting: k.false | 0, // a false shape: struck, it is gone, and this much comes back at you
      thread: !!k.thread, // the real one among false shapes: the page shows its thread
      poison: k.poison | 0, // beats of poison its blows leave
    });
  }
  const spawns = [];
  const seen = {};
  for (const [kind, x, y] of raw.npcs?.spawns || []) {
    if (!npcKindId[kind]) throw new Error(`a spawn names "${kind}", which is not an npc kind`);
    if (npcKinds[npcKindId[kind]].trial) throw new Error(`a spawn names "${kind}", which only lives in a trial (opening.json)`);
    seen[kind] = (seen[kind] || 0) + 1;
    spawns.push({ id: seen[kind] === 1 ? kind : `${kind}-${seen[kind]}`, kind: npcKindId[kind], x: x | 0, y: y | 0 });
  }
  return { npcKinds, npcKindId, spawns };
}

// Quests: a giver, what must be done first, steps, a reward. A step is one of
//   { talk: npc }   { kill: npc kind, count }   { bring: item, count, to: npc }
//   { go: "spot" } (your spirit's spot)   { trial: true }   { grow: true } (a piece at the vat)
export const STEP = { TALK: 1, KILL: 2, BRING: 3, GO: 4, TRIAL: 5, GROW: 6 };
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
      auto: !!q.auto, // begun by itself for a new Story character; while it runs, nobody offers another
      steps: q.steps.map((s) => (s.talk ? { type: STEP.TALK, npc: npc(s.talk), count: 1 }
        : s.kill ? { type: STEP.KILL, npc: npc(s.kill), count: s.count | 0 || 1 }
          : s.go ? { type: STEP.GO, npc: -1, count: 1 }
            : s.trial ? { type: STEP.TRIAL, npc: -1, count: 1 }
              : s.grow ? { type: STEP.GROW, npc: -1, count: 1 }
                : { type: STEP.BRING, item: item(s.bring), count: s.count | 0 || 1, npc: npc(s.to) })),
      xp: Object.entries(q.reward?.xp || {}).map(([s, v]) => [skillId[s], v | 0]),
      items: Object.entries(q.reward?.items || {}).map(([i, v]) => [item(i), v | 0]),
    });
  }
  return { quests, questId };
}

// Classes (classes.json): one per spirit, in the menu's order; a character keeps its index + 1.
// Only those that answer have abilities. An ability's index is its place in the class's list
// without the plain attack, which is what the bar and the waits count by.
export const AB = { PLAIN: 0, SPIRIT: 1, TECH: 2 };
const EFFECTS = ['dmg', 'soak', 'stagger', 'heal', 'ally', 'brace', 'shield', 'cover', 'taunt', 'root', 'plant', 'dot', 'lamp', 'cleanse', 'pull', 'sure', 'pierce', 'mark', 'censer', 'retreat', 'foresee', 'weaken'];
function compileClasses(raw, itemId) {
  const list = raw.classes?.classes || [];
  let abilityMax = 1;
  const classes = list.map((c, i) => {
    if (!c.answers) return { id: c.id, i, answers: false, abilities: [], plain: null, slots: [] };
    const one = (a) => {
      const kind = a.kind === 'plain' ? AB.PLAIN : a.kind === 'S' ? AB.SPIRIT : a.kind === 'T' ? AB.TECH : -1;
      if (kind < 0) throw new Error(`ability "${a.id}" of ${c.id} is of kind "${a.kind}": plain, S or T`);
      if (kind === AB.TECH && !itemId[a.piece]) throw new Error(`ability "${a.id}" of ${c.id} grows from "${a.piece}", which is not an item`);
      for (const k of Object.keys(a)) if (!['id', 'name', 'kind', 'level', 'bond', 'heat', 'takes', 'wait', 'reach', 'piece', 'about'].includes(k) && !EFFECTS.includes(k)) throw new Error(`ability "${a.id}" of ${c.id} has "${k}", which the rules do not know`);
      const out = { id: a.id, kind, level: a.level | 0 || 1, bond: a.bond | 0, heat: a.heat | 0, takes: a.takes ?? 1, wait: a.wait | 0, reach: (a.reach | 0) * 256, piece: kind === AB.TECH ? itemId[a.piece] : 0 };
      for (const k of EFFECTS) if (a[k] !== undefined) out[k] = a[k];
      return out;
    };
    const all = (c.abilities || []).map(one);
    const plain = all.find((a) => a.kind === AB.PLAIN);
    if (!plain) throw new Error(`class ${c.id} has no plain attack`);
    const abilities = all.filter((a) => a !== plain);
    abilityMax = Math.max(abilityMax, abilities.length);
    return {
      id: c.id, i, answers: true, health: c.health | 0, bondBack: c.bondBack | 0, cool: c.cool | 0,
      slots: (c.slots || []).map(([l, k]) => [l | 0, k === 'T' ? AB.TECH : AB.SPIRIT]),
      plain, abilities,
    };
  });
  return { classes, classId: Object.fromEntries(classes.map((c, i) => [c.id, i])), abilityMax };
}

// The opening (opening.json). Each trial's creatures become spawns at the end of the list,
// asleep until their wave (systems/trial.js); their names say whose trial and which wave.
function compileOpening(raw, itemId, npcKindId, spawns, classes, classId, map) {
  const o = raw.opening;
  if (!o) return null;
  const mid = (t) => t * 256 + 128;
  const spots = classes.map(() => null);
  for (const [id, sp] of Object.entries(o.spots || {})) {
    const c = classId[id];
    if (c === undefined || !classes[c].answers) throw new Error(`opening.json has a spot for "${id}", which is not a class that answers`);
    const [sx, sy] = sp.at;
    if (!walkable(map, sx, sy)) throw new Error(`the ${id} spot (${sx}, ${sy}) is not open ground`);
    const waves = sp.waves.map((w, wi) => {
      const first = spawns.length;
      for (const [kind, dx, dy] of w.creatures || []) {
        const k = npcKindId[kind];
        if (!k) throw new Error(`the ${id} trial names "${kind}", which is not an npc kind`);
        if (!walkable(map, sx + dx, sy + dy)) throw new Error(`the ${id} trial puts a ${kind} at (${sx + dx}, ${sy + dy}), which is not open ground`);
        spawns.push({ id: `trial-${id}-${wi + 1}-${spawns.length - first + 1}`, kind: k, x: sx + dx, y: sy + dy, trial: c + 1 });
      }
      const gives = w.gives ? classes[c].abilities.findIndex((a) => a.id === w.gives) : -1;
      if (w.gives && gives < 0) throw new Error(`the ${id} trial gives "${w.gives}", which is not one of its abilities`);
      return { first, last: spawns.length, tide: w.tide ? [w.tide[0] | 0, w.tide[1] | 0] : null, gives };
    });
    spots[c] = { x: mid(sx), y: mid(sy), waves };
  }
  const [ax, ay] = o.arrive;
  if (!walkable(map, ax, ay)) throw new Error(`opening.json arrives at (${ax}, ${ay}), which is not open ground`);
  return {
    arrive: [mid(ax), mid(ay)],
    vat: o.vat || 'vat',
    vatReach: o.vatReach | 0 || 640,
    near: (o.near | 0 || 4) * 256,
    leave: (o.leave | 0 || 16) * 256,
    pause: o.pause | 0 || 2,
    bondXp: o.bonded?.xp | 0,
    bondItems: Object.entries(o.bonded?.items || {}).map(([i, n]) => { if (!itemId[i]) throw new Error(`the opening gives "${i}", which is not an item`); return [itemId[i], n | 0]; }),
    spots,
  };
}

// Class experience: from level L to L + 1 costs 50 L (L + 1). The total for level n is
// 50 (n - 1) n (n + 1) / 3 (plans/classes.md).
export const classXpFor = (n) => (50 * (n - 1) * n * (n + 1)) / 3;
export function classLevelOf(xp) {
  let l = 1;
  while (l < 50 && xp >= classXpFor(l + 1)) l++;
  return l;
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
