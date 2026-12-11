// Content as it is written (text and JSON, with names) becomes content as the rules use it
// (numbers). Index 0 of every list means "nothing", so a zero in a table is empty.

import { parseMap, walkable } from './map.js';
import { hashString } from './table.js';
import { WEAR, WEAR_PLACES } from './kinds.js';
import { buildLandMap } from './land/landmap.js';
import { CHUNK_VERSION } from './land/chunk.js';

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
    // a thing to read (a page, a ledger): the page shows its words, and the rules give nothing
    if (n.read) { nodeKinds.push({ id, read: true, item: 0, loot: [], lootTotal: 0, skill: 0, level: 0, uses: 0, respawn: 0, every: 0, xp: 0, chance: 0, chancePerLevel: 0, rareItem: 0, rareIn: 0 }); continue; }
    if (!loot.length && !itemId[n.item]) throw new Error(`node "${id}" gives "${n.item}", which is not in items.json`);
    if (skillId[n.skill] === undefined) throw new Error(`node "${id}" asks for the skill "${n.skill}", which is not in skills.json`);
    nodeKinds.push({
      id,
      read: false,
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
  // the map: the land's strip, made a chunk at a time, when there is a land; else a map file
  // (a test map)
  const land = raw.land;
  const map = land ? buildLandMap(land, raw.legend, nodeKindId, land.plan.strip) : parseMap(raw.map, raw.legend, nodeKindId);
  if (!land && raw.marks) map.marks = compileMarks(raw.marks, map); // a test map's own marks, if it has them
  const { npcKinds, npcKindId, spawns } = compileNpcs(raw, itemId, map);
  const { classes, classId, abilityMax } = compileClasses(raw, itemId);
  const { quests, questId } = compileQuests(raw, itemId, skillId, npcKindId, map, classes, classId);
  // The opening's spots and trials stand at marks of the land; a map without them (a test
  // map) has no opening.
  const opening = compileOpening(raw, itemId, npcKindId, spawns, classes, classId, map);
  const ships = compileShips(raw, itemId, map);
  const camps = compileCamps(raw, map);
  for (const k of npcKinds) if (k) k.gives = quests.map((q, i) => (q.giver === npcKindId[k.id] ? i : -1)).filter((i) => i >= 0);
  const { flags, flagId, exchanges } = compileDialogue(raw, { itemId, skillId, npcKindId, npcKinds, questId, quests });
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
    classes, classId, abilityMax, opening, camps,
    flags, flagId, exchanges,
    rules: {
      speed: r.speed | 0,
      swimSpeed: r.swimSpeed | 0 || r.speed | 0, // in open water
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
      start: startOf(r.start, map), // a mark of the land
      hp: r.hp | 0,
      hpPerLevel: r.hpPerLevel | 0,
      regen: r.regen | 0,
      beat: r.beat | 0,
      talkReach: r.talkReach | 0,
      measure: r.measure | 0 || 10,
      classHealth: r.classHealth | 0 || 120,
    },
    levels: levelTable(),
    // which land the map was cut from, and where: a save made on another starts again at the start
    landId: land ? `${land.version}.${CHUNK_VERSION} ${map.ox},${map.oy}` : '',
    hash: hashString(0x811c9dc5, JSON.stringify({ ...raw, land: land ? land.version : undefined })),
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

// A test map's marks (test/maps/<name>.marks.json): { name: [x, y] }, each on open ground,
// so content names places the same way there as on the land.
function compileMarks(marks, map) {
  const out = {};
  for (const [name, at] of Object.entries(marks)) {
    if (name.startsWith('_')) continue;
    const [x, y] = at;
    if (!walkable(map, x, y)) throw new Error(`the mark "${name}" (${x}, ${y}) is not open ground`);
    out[name] = [x, y];
  }
  return out;
}

// Where a mark is on this map: [x, y], or null for one the map cannot have (a mark of the land
// outside the window, or any mark on a map with none). A name no map knows is an error.
function markAt(raw, map, name, what) {
  if (map.marks?.[name]) return map.marks[name];
  if (raw.land ? !raw.land.marks[name] : map.marks) throw new Error(`${what} names the mark "${name}", which is not in the ${raw.land ? 'land' : 'map'}`);
  return null;
}

// Several spawns at one mark stand a little apart: the n-th takes the n-th open tile around it
// (in the same area), nearest first, the same every time.
const AROUND = [[0, 0]];
for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) AROUND.push([dx, dy]);
AROUND.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
function spread(map, [x, y], taken) {
  const area = map.areaAt(x, y);
  for (const [dx, dy] of AROUND) {
    const tx = x + dx, ty = y + dy;
    if (!walkable(map, tx, ty) || map.areaAt(tx, ty) !== area || taken.has(ty * map.w + tx)) continue;
    taken.add(ty * map.w + tx);
    return [tx, ty];
  }
  return [x, y];
}

// rules.start: a tile [x, y], or the name of a mark. A map with no marks (a test map) starts
// on the open tile nearest its middle.
function startOf(start, map) {
  if (Array.isArray(start)) return start;
  if (map.marks?.[start]) return map.marks[start];
  if (map.marks) throw new Error(`rules.start names the mark "${start}", which is not in the map`);
  const cx = map.w >> 1, cy = map.h >> 1;
  for (let r = 0; r < Math.max(map.w, map.h); r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (walkable(map, x, y)) return [x, y];
  }
  return [cx, cy];
}

// The people and creatures. A kind says what it is; a spawn says where one of them lives:
// [kind, x, y], or [kind, "mark"] to stand at a mark. A spawn's id (its kind, and a number
// after the first) is what the save remembers it by. On a land window the creatures come from
// the window's homes, each with its own id (kind@x,y in land tiles).
function compileNpcs(raw, itemId, map) {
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
      boss: !!k.boss,
      // a heavy blow: every so many blows it winds up for some beats instead, then strikes for
      // times its hit (in hundredths) at whoever is still in reach in front of it
      heavy: k.heavy ? { every: k.heavy.every | 0 || 4, windup: k.heavy.windup | 0 || 2, times: Math.round((k.heavy.times || 2) * 100) } : null,
      group: Math.round((k.group || 0) * 100), // hundredths more of the heavy blow per other player near
      front: k.front | 0, // hundredths of a blow it takes from in front (0: no hard front)
      dive: !!k.dive, // at half health it goes under and comes up elsewhere near home, once a life
      wakesWith: k.wakesWith || '', // a kind it rises with: when one of those starts a fight near, so does this
      leash: k.leash | 0, // tiles from home it will chase
      respawn: k.respawn | 0,
      xp: k.xp | 0,
      wander: k.wander | 0, // tiles from home it strolls
      shy: k.shy | 0, // tiles: it moves off from a player this close (a hare, a heron)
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
      greets: (strings[id]?.greets || []).length,
      tree: null, // their conversation, from dialogue.json
    });
  }
  for (const k of npcKinds) if (k?.wakesWith) {
    if (!npcKindId[k.wakesWith]) throw new Error(`npc "${k.id}" wakes with "${k.wakesWith}", which is not an npc kind`);
    k.wakesWith = npcKindId[k.wakesWith];
  } else if (k) k.wakesWith = 0;
  const spawns = [];
  const seen = {};
  const taken = new Set(); // tiles a spawn at a mark already stands on
  // The people stand at marks; on the land the creatures come from its homes.
  for (let [kind, x, y] of raw.npcs?.spawns || []) {
    if (!npcKindId[kind]) throw new Error(`a spawn names "${kind}", which is not an npc kind`);
    if (npcKinds[npcKindId[kind]].trial) throw new Error(`a spawn names "${kind}", which only lives in a trial (opening.json)`);
    if (typeof x === 'string') {
      // a mark elsewhere in the land lives outside the window; a map without marks has none
      const at = markAt(raw, map, x, 'a spawn');
      if (!at) continue;
      [x, y] = spread(map, at, taken);
    }
    seen[kind] = (seen[kind] || 0) + 1;
    spawns.push({ id: seen[kind] === 1 ? kind : `${kind}-${seen[kind]}`, kind: npcKindId[kind], x: x | 0, y: y | 0 });
  }
  // the land's creatures: one at each home of a kind npcs.json has
  for (const o of map.homes || []) if (npcKindId[o.kind]) spawns.push({ id: o.id, kind: npcKindId[o.kind], x: o.x, y: o.y });
  return { npcKinds, npcKindId, spawns };
}

// Quests: a giver, what must be done first, steps, a reward. A step is one of
//   { talk: npc }   { kill: npc kind, count }   { bring: item, count, to: npc }
//   { have: item, count } (carry that many: done when they are in the pack)
//   { go: "spot" } (your spirit's spot)   { go: "wreck.door" } (a mark: within rules.near tiles
//   of it, or the step's own "near")   { trial: true }   { grow: true } (a piece at the vat)
//   { away: mark, far: tiles } (as far as that from the mark, or farther)
//   { use: ability, at: mark, near, face: mark, away: mark, far, hold: beats } (use one of the
//     class's abilities: where at and near say, facing the mark face names within FACE_DEG,
//     as far from away as far says; each of those only if given. With hold, then stay within
//     near of at for that many beats; walking off means using it again)
// Any step may also have: "gives" and "takes", { item: n } handed over and taken back as it is
// done (a step that takes is not done without them); and "keep": { use: ability, every: beats }
// (use it at least that often while on the step, from its start, or what the step before gave
// is lost and that step must be done again: the stone goes cold).
// A reward: { xp: { skill: n }, items: { item: n }, classXp: n, sets: flag or [flags] }. The
// flags are those of the conversations (dialogue.json), so people can remember it. What the
// giver hands over as you take the quest on: "onAccept": { items: { item: n } }.
// "giver": "spirit" is your spirit: such a quest is for one class ("class"), from a class level
// ("level"), and begins by itself when you come within the opening's near of its mark ("where").
// "ship": true, a quest whose work is too far to walk to: nobody offers it until you have a ship.
// "repeat": true, a quest its giver offers again each time it is done (none may need it).
// A step { "ship": true, "at": mark } is done once you have a ship of your own (built at the
// bench, at that mark): what the quests that wait for a ship wait for.
export const STEP = { TALK: 1, KILL: 2, BRING: 3, GO: 4, TRIAL: 5, GROW: 6, HAVE: 7, USE: 8, AWAY: 9, SHIP: 10 };
export const SPIRIT = -1; // the giver of a quest your spirit gives
export const FACE_DEG = 20;
function compileQuests(raw, itemId, skillId, npcKindId, map, classes, classId) {
  const quests = [];
  const questId = {};
  const entries = Object.entries(raw.quests || {});
  entries.forEach(([id], i) => { questId[id] = i; });
  for (const [id, q] of entries) {
    const what = `quest "${id}"`;
    const npc = (name) => { if (!npcKindId[name]) throw new Error(`${what} names "${name}", which is not an npc kind`); return npcKindId[name]; };
    const item = (name) => { if (!itemId[name]) throw new Error(`${what} names "${name}", which is not an item`); return itemId[name]; };
    const mark = (name) => markAt(raw, map, name, what);
    const tiles = (n, or) => ((n ?? or) | 0 || or) * 256;
    const spirit = q.giver === 'spirit';
    const cls = q.class === undefined ? -1 : classId[q.class];
    if (cls === undefined || (cls >= 0 && !classes[cls].answers)) throw new Error(`${what} is for "${q.class}", which is not a class that answers`);
    if (spirit && cls < 0) throw new Error(`${what} is given by a spirit, so it names its class`);
    const ability = (name) => {
      const a = cls < 0 ? -1 : classes[cls].abilities.findIndex((x) => x.id === name);
      if (a < 0) throw new Error(`${what} asks for "${name}", which is not an ability of ${q.class || 'its class (it names none)'}`);
      return a;
    };
    const items = (o) => Object.entries(o || {}).map(([i, v]) => [item(i), v | 0 || 1]);
    const one = (s) => (s.talk ? { type: STEP.TALK, npc: npc(s.talk), count: 1 }
      : s.ship ? { type: STEP.SHIP, npc: -1, count: 1, mark: s.at, at: s.at ? mark(s.at) : null }
      : s.kill ? { type: STEP.KILL, npc: npc(s.kill), count: s.count | 0 || 1 }
        : s.go === 'spot' ? { type: STEP.GO, npc: -1, count: 1 }
          : s.go ? { type: STEP.GO, npc: -1, count: 1, mark: s.go, at: mark(s.go), near: tiles(s.near, raw.rules.near || 3) }
            : s.trial ? { type: STEP.TRIAL, npc: -1, count: 1 }
              : s.grow ? { type: STEP.GROW, npc: -1, count: 1 }
                : s.have ? { type: STEP.HAVE, npc: -1, item: item(s.have), count: s.count | 0 || 1 }
                  : s.use ? {
                    type: STEP.USE, npc: -1, count: 1, ability: ability(s.use),
                    mark: s.at, at: s.at ? mark(s.at) : null, near: tiles(s.near, raw.rules.near || 3),
                    face: s.face ? mark(s.face) : null, faceMark: s.face,
                    away: s.away ? mark(s.away) : null, far: tiles(s.far, 0), hold: s.hold | 0,
                  }
                    : s.away ? { type: STEP.AWAY, npc: -1, count: 1, mark: s.away, at: mark(s.away), far: tiles(s.far, 1) }
                      : { type: STEP.BRING, item: item(s.bring), count: s.count | 0 || 1, npc: npc(s.to) });
    const steps = q.steps.map((s) => Object.assign(one(s), {
      gives: items(s.gives), takes: items(s.takes),
      keep: s.keep ? { ability: ability(s.keep.use), every: s.keep.every | 0 || 1 } : null,
    }));
    if (steps[0]?.keep) throw new Error(`${what} keeps something up on its first step, with no step before it to go back to`);
    quests.push({
      id,
      giver: spirit ? SPIRIT : npc(q.giver),
      needs: q.needs ? questId[q.needs] ?? (() => { throw new Error(`${what} needs "${q.needs}", which is not a quest`); })() : -1,
      auto: !!q.auto, // begun by itself for a new Story character; while it runs, nobody offers another
      cls: cls + 1, // 0 for any class
      level: q.level | 0, // the class level it waits for
      ship: !!q.ship, // offered only once you have a ship: its work is too far to walk to
      repeat: !!q.repeat, // offered again once done: work that is never finished, so the story has no end of work
      where: spirit ? mark(q.where) : null, // where your spirit gives it (null: not on this map)
      steps,
      xp: Object.entries(q.reward?.xp || {}).map(([s, v]) => [skillId[s], v | 0]),
      items: Object.entries(q.reward?.items || {}).map(([i, v]) => [item(i), v | 0]),
      classXp: q.reward?.classXp | 0,
      acceptItems: Object.entries(q.onAccept?.items || {}).map(([i, v]) => [item(i), v | 0]),
      sets: [].concat(q.reward?.sets || []), // flag names; compileDialogue makes them flags
    });
  }
  for (const q of quests) {
    if (q.needs >= 0 && quests[q.needs].repeat) throw new Error(`quest "${q.id}" needs "${quests[q.needs].id}", which is done again and again`);
    if (q.repeat && (q.giver === SPIRIT || q.auto)) throw new Error(`quest "${q.id}" repeats, so a person gives it`);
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
  if (!o || !raw.land) return null; // a test map has no opening, even one with marks
  // every place it names is a mark of the land, or [x, y]
  const places = [o.arrive, ...Object.values(o.spots || {}).map((sp) => sp.at)];
  if (places.some((a) => typeof a === 'string' && !map.marks?.[a])) {
    if (!map.marks) return null;
    throw new Error(`opening.json names the mark "${places.find((a) => typeof a === 'string' && !map.marks[a])}", which is not in the map`);
  }
  const where = (a) => (typeof a === 'string' ? map.marks[a] : a);
  const mid = (t) => t * 256 + 128;
  const spots = classes.map(() => null);
  for (const [id, sp] of Object.entries(o.spots || {})) {
    const c = classId[id];
    if (c === undefined || !classes[c].answers) throw new Error(`opening.json has a spot for "${id}", which is not a class that answers`);
    const [sx, sy] = where(sp.at);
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
  const [ax, ay] = where(o.arrive);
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

// Camps (camps.json): a fire, a rest, and where you wake. Each stands at a mark; its fire is
// the fire prop nearest that mark, where you wake the open tile nearest the fire, and its
// offering stone the one beside the fire. A map without the marks (a test map) has none.
//   { id, x, y (the fire's middle, in units), wake: [x, y] (a tile), stone: [x, y] (a tile) or null }
function compileCamps(raw, map) {
  const c = raw.camps;
  if (!c || !map.marks) return { list: [], campId: {}, reach: 0, offer: 0 };
  const near = (x0, y0, r, ok) => {
    for (let d = 0; d <= r; d++) for (let y = y0 - d; y <= y0 + d; y++) for (let x = x0 - d; x <= x0 + d; x++) {
      if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) === d && ok(x, y)) return [x, y];
    }
    return null;
  };
  const prop = (name) => (x, y) => map.propNames[map.propAt(x, y)] === name;
  const list = [];
  for (const k of c.camps || []) {
    const at = map.marks[k.at];
    if (!at) {
      if (raw.land && !raw.land.marks[k.at]) throw new Error(`camps.json puts "${k.id}" at the mark "${k.at}", which is not in the land`);
      continue;
    }
    const fire = near(at[0], at[1], 8, prop('fire'));
    if (!fire) throw new Error(`camp "${k.id}" has no fire within 8 tiles of ${k.at}`);
    const wake = near(fire[0], fire[1], 3, (x, y) => walkable(map, x, y) && !map.solidAt(x - 1, y) && !map.solidAt(x + 1, y) && !map.solidAt(x, y - 1) && !map.solidAt(x, y + 1));
    if (!wake) throw new Error(`camp "${k.id}" has no open ground by its fire to wake on`);
    list.push({ id: k.id, mark: k.at, x: fire[0] * 256 + 128, y: fire[1] * 256 + 128, wake, stone: near(fire[0], fire[1], 4, prop('offering stone')) });
  }
  return { list, campId: Object.fromEntries(list.map((k, i) => [k.id, i])), reach: (c.reach | 0 || 4) * 256, offer: c.offer | 0 || 480 };
}

// Where a new ship stands: the mark it names, or [x, y]; a map without marks (a test map)
// puts it on the start.
function padOf(pad, map, dirs) {
  const at = typeof pad.at === 'string' ? map.marks?.[pad.at] || (map.marks ? null : startOf(null, map)) : pad.at || [pad.x, pad.y];
  if (!at) throw new Error(`ships.json's pad names the mark "${pad.at}", which is not in the map`);
  return { x: at[0] * 256 + 128, y: at[1] * 256 + 128, f: dirs[pad.heading] || dirs.east };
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
// of [item, count]. A small design (one seat, flown among the trunks) comes down on a
// shorter keel, its step-out close beside it (systems/ship.js). How each design flies is for the page (the rules never fly it).
export const UPGRADES = ['engine', 'wings', 'hull'];
// The parts of a ship that wear and break, each mended on its own, standing by it: the nose
// (and the belly under it), its left and right sides, the engine at its tail. A scrape wears
// the part that met the trees; the minutes in the air wear the engine; a crash breaks the part
// it came down on and wears the rest. A ship with any part broken will not fly.
export const PARTS = ['nose', 'left', 'right', 'engine'];
export const ENGINE = 3;
function compileShips(raw, itemId, map) {
  const S = raw.ships;
  if (!S) return null;
  const cost = (where, c) => Object.entries(c || {}).map(([i, n]) => {
    if (!itemId[i]) throw new Error(`${where} needs "${i}", which is not an item`);
    return [itemId[i], n | 0];
  });
  const designs = Object.entries(S.designs).map(([id, d]) => ({ id, small: !!d.small, cost: cost(`ship "${id}"`, d.cost) }));
  const dirs = { east: [1024, 0], west: [-1024, 0], south: [0, 1024], north: [0, -1024] };
  return {
    designs,
    designId: Object.fromEntries(designs.map((d, i) => [d.id, i])),
    upgrades: UPGRADES.map((t) => (S.upgrades[t] || []).map((c, l) => cost(`the ${t} upgrade ${l + 1}`, c))),
    pad: padOf(S.pad, map, dirs),
    benchReach: S.benchReach | 0,
    shipReach: S.shipReach | 0,
    most: S.wear.most | 0,
    perMinute: S.wear.perMinute | 0,
    hullEases: S.wear.hullEases | 0,
    strikeMost: (S.wear.strikeMost ?? 300) | 0,
    crashSpread: (S.wear.crashSpread ?? 350) | 0,
    // what mends each part (PARTS) from broken to whole: less, for less wear (systems/ship.js, mendCost)
    parts: PARTS.map((t) => cost(`mending the ${t}`, S.parts?.[t] || { plate: 1 })),
  };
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
  // flags a quest's reward sets are flags like any other, after those the people name
  for (const q of quests) q.sets = q.sets.map((f) => { try { return flag(f); } catch { throw new Error(`quest "${q.id}" sets ${JSON.stringify(f)}: a flag must be a name`); } });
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
