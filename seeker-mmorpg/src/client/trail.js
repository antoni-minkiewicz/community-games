// The quest trail: where each quest you are on sends you next, for the maps and the arrow.
// A step leads to a person (to talk to, or to bring something to), to a spot (your spirit's,
// the vat, a mark of the map), or to an area: where the creatures to fight live, or where what is to be brought
// (or only carried) grows or is carried. Everything is in tiles, as the map is.
//
// where(q, stage, ctx) answers { kind: 'person' | 'spot' | 'area', name, x, y, areas, npc }
// or null; ctx is what the page knows now: { ents, have(item), spot, vat, words }. A person
// out of sight is looked for at home. words.mark(q, stage), if given, names a mark to go to.

import { STEP } from '../sim/content.js';

const NEAR = 7; // tiles: sources this close together make one area
const HALF = 32768; // a drop at least this likely (of 65536) is where an item comes from

// Points close together become areas: a middle and a radius that holds them all.
export function areasOf(points, near = NEAR) {
  const left = points.slice(), out = [];
  while (left.length) {
    const group = [left.pop()];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) {
        if (Math.hypot(left[j][0] - group[i][0], left[j][1] - group[i][1]) <= near) group.push(left.splice(j, 1)[0]);
      }
    }
    const x = group.reduce((a, p) => a + p[0], 0) / group.length, y = group.reduce((a, p) => a + p[1], 0) / group.length;
    const r = Math.max(2.5, ...group.map((p) => Math.hypot(p[0] - x, p[1] - y) + (p[2] || 1.5)));
    out.push({ x, y, r, n: group.length });
  }
  return out;
}

// The nearest of some areas to a point, and how far to its edge (0 inside it).
export function nearestArea(areas, x, y) {
  let best = null, bd = Infinity;
  for (const a of areas) { const d = Math.max(0, Math.hypot(a.x - x, a.y - y) - a.r); if (d < bd) { bd = d; best = a; } }
  return best ? { area: best, d: bd } : null;
}

export function createTrail(content) {
  const map = content.map;
  // where each creature kind lives (its spawns, with how far it wanders), and each node kind
  const homes = new Map(), nodeSpots = new Map();
  for (const s of content.spawns) {
    const k = content.npcKinds[s.kind];
    if (k.trial) continue;
    if (!homes.has(s.kind)) homes.set(s.kind, []);
    homes.get(s.kind).push([s.x + 0.5, s.y + 0.5, (k.wander || 0) + 1]);
  }
  for (let n = 0; n < map.nodes.x.length; n++) {
    const kind = map.nodes.kind[n];
    if (!nodeSpots.has(kind)) nodeSpots.set(kind, []);
    nodeSpots.get(kind).push([map.nodes.x[n] + 0.5, map.nodes.y[n] + 0.5, 1]);
  }
  const areaCache = new Map();
  const cached = (key, make) => { if (!areaCache.has(key)) areaCache.set(key, make()); return areaCache.get(key); };
  const creatureAreas = (kind) => cached('c' + kind, () => areasOf(homes.get(kind) || []));
  const nodeAreas = (kind) => cached('n' + kind, () => areasOf(nodeSpots.get(kind) || []));

  // Where an item comes from: node kinds that give it, creatures that drop it. The likely
  // ones if there are any; else the rare ones (a shard from a shrub now and then).
  function sources(item) {
    const sure = [], rare = [];
    content.nodeKinds.forEach((k, kind) => {
      if (!k || !nodeSpots.has(kind)) return;
      if (k.item === item || k.loot.some(([i]) => i === item)) sure.push({ node: kind });
      else if (k.rareItem === item) rare.push({ node: kind });
    });
    content.npcKinds.forEach((k, kind) => {
      if (!homes.has(kind)) return;
      const d = k.drops.find((x) => x.item === item);
      if (d) (d.chance >= HALF ? sure : rare).push({ npc: kind });
    });
    return sure.length ? sure : rare;
  }

  // The person of that kind: where they stand now, if the page sees them, else their home.
  function personAt(kind, ents) {
    for (const e of ents) if (e.npc?.kind === kind && !e.downAt) return [e.rx, e.ry];
    const h = homes.get(kind)?.[0];
    return h ? [h[0], h[1]] : null;
  }

  function where(q, stage, ctx) {
    const quest = content.quests[q];
    if (!quest || stage < 1 || stage > quest.steps.length) return null;
    const step = quest.steps[stage - 1], words = ctx.words;
    const person = (kind) => { const p = personAt(kind, ctx.ents); return p && { kind: 'person', npc: kind, name: words.npc(kind), x: p[0], y: p[1] }; };
    const spot = (p, name) => p && { kind: 'spot', name, x: p[0], y: p[1] };
    switch (step.type) {
      case STEP.TALK: return person(step.npc);
      case STEP.GO: if (step.mark) return spot(step.at && [step.at[0] + 0.5, step.at[1] + 0.5], words.mark?.(q, stage) || step.mark);
      // fall through: your spirit's spot
      case STEP.TRIAL: return spot(ctx.spot, words.spot);
      case STEP.GROW: return spot(ctx.vat, words.vat);
      case STEP.KILL: {
        const areas = creatureAreas(step.npc);
        return areas.length ? { kind: 'area', npc: step.npc, name: words.npc(step.npc), areas, x: areas[0].x, y: areas[0].y } : null;
      }
      case STEP.HAVE: {
        const from = sources(step.item);
        const areas = from.flatMap((s) => (s.node ? nodeAreas(s.node) : creatureAreas(s.npc)));
        if (!areas.length) return null;
        const s0 = from[0];
        return { kind: 'area', item: step.item, name: `${words.item(step.item)} · ${s0.node ? words.node(s0.node) : words.npc(s0.npc)}`, areas, x: areas[0].x, y: areas[0].y };
      }
      case STEP.BRING: {
        if (ctx.have(step.item) >= step.count) return person(step.npc);
        const from = sources(step.item);
        const areas = from.flatMap((s) => (s.node ? nodeAreas(s.node) : creatureAreas(s.npc)));
        if (!areas.length) return person(step.npc);
        const s0 = from[0];
        return { kind: 'area', item: step.item, name: `${words.item(step.item)} · ${s0.node ? words.node(s0.node) : words.npc(s0.npc)}`, areas, x: areas[0].x, y: areas[0].y };
      }
    }
    return null;
  }

  // Who has a quest to give: [{ x, y, npc }] for the map's marks.
  function givers(ents, offers) {
    const out = [];
    for (const kind of offers) { const p = personAt(kind, ents); if (p) out.push({ x: p[0], y: p[1], npc: kind }); }
    return out;
  }

  return { where, givers, sources, personAt };
}
