// Every place you travel to is a small hub. When you get there, several quests open up within a
// short walk of where you stand, and a quest that sends you on lands you on someone with work
// waiting. Not a long walk to say one thing to somebody, and nothing after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { content as c } from './helpers.js';
import { STEP, SPIRIT } from '../src/sim/content.js';

const NEAR = 150; // tiles: a short walk from where you stand
const dist = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);
const homesOf = (kind) => c.spawns.filter((s) => s.kind === kind && !s.trial).map((s) => [s.x, s.y]);
const nearest = (from, pts) => Math.min(Infinity, ...pts.map((p) => dist(from, p)));
const raw = JSON.parse(readFileSync(new URL('../content/quests.json', import.meta.url), 'utf8'));

// The quests anyone can be given: not those your spirit gives one class.
const open = c.quests.filter((q) => q.giver !== SPIRIT && !q.cls);
const givenNear = (at) => open.filter((q) => nearest(at, homesOf(q.giver)) <= NEAR);

// The places: each camp's fire, and each person who stands somewhere and talks.
const places = [
  ...c.camps.list.map((k) => ({ name: `the camp at ${k.mark}`, at: [k.x >> 8, k.y >> 8] })),
  ...c.spawns.filter((s) => c.npcKinds[s.kind].talk).map((s) => ({ name: s.id, at: [s.x, s.y] })),
];

// Work is a step that asks for more than walking and talking: something to fell, find, bring or
// do. Bringing what the quest itself put in your hands is carrying it, which is walking.
function isWork(q, si) {
  const s = q.steps[si];
  if (s.type === STEP.KILL || s.type === STEP.HAVE || s.type === STEP.USE || s.type === STEP.TRIAL || s.type === STEP.GROW) return true;
  if (s.type !== STEP.BRING) return false;
  const handed = q.acceptItems.some(([i]) => i === s.item) || q.steps.slice(0, si).some((x) => x.gives.some(([i]) => i === s.item));
  return !handed;
}
const hasWork = (q) => q.steps.some((_, si) => isWork(q, si));
// How far a quest takes you from the one who gives it.
function reach(q) {
  const from = homesOf(q.giver);
  let d = 0;
  for (const s of q.steps) {
    if (s.at) d = Math.max(d, nearest(s.at, from));
    if (s.type === STEP.TALK || s.type === STEP.BRING) d = Math.max(d, Math.min(...homesOf(s.npc).map((h) => nearest(h, from))));
  }
  return d;
}

test('every place with a camp or someone in it gives at least three quests within a short walk', () => {
  assert.ok(places.length >= 7, 'the camps and the people are on the land');
  for (const { name, at } of places) {
    const here = givenNear(at);
    assert.ok(here.length >= 3, `${name}: ${here.length} quests given within ${NEAR} tiles (${here.map((q) => q.id).join(', ') || 'none'}); a place you travel to wants three or more`);
    // and not all of it walking and talking (the last hut has little but rams about it: one)
    assert.ok(here.some(hasWork), `${name}: no quest there asks for work; it is all walking and talking`);
  }
});

test('a quest that is only a walk away and a word lands you on work: two quests or more wait there for it', () => {
  for (const q of open) {
    if (hasWork(q) || q.auto) continue;
    const far = reach(q);
    if (far <= NEAR) continue; // a short errand about the place, not a journey
    const last = q.steps[q.steps.length - 1];
    const end = last.type === STEP.TALK || last.type === STEP.BRING ? homesOf(last.npc) : last.at ? [last.at] : [];
    assert.ok(end.length, `${q.id}: a journey of ${Math.round(far)} tiles that ends with nobody`);
    const next = open.filter((x) => x.needs === c.questId[q.id] && end.some((e) => nearest(e, homesOf(x.giver)) <= NEAR));
    assert.ok(next.length >= 2, `${q.id}: ${Math.round(far)} tiles of walking for a word, and then ${next.map((x) => x.id).join(', ') || 'nothing'}; send the player where two quests or more need it`);
  }
});

test('what a quest needs is a quest, the chain never comes back on itself, and it all starts at the opening', () => {
  for (const [id, q] of Object.entries(raw)) if (q.needs) assert.ok(raw[q.needs], `${id} needs "${q.needs}", which is not a quest`);
  // a quest that needs nothing is offered once the opening is done: nobody offers while it runs
  const opening = c.quests.findIndex((q) => q.auto);
  assert.equal(c.quests[opening].id, 'opening');
  const root = (q) => {
    const seen = new Set();
    let at = c.questId[q.id];
    while (c.quests[at].needs >= 0) {
      assert.ok(!seen.has(at), `${q.id}: what it needs comes round to itself at ${c.quests[at].id}`);
      seen.add(at);
      at = c.quests[at].needs;
    }
    return at;
  };
  for (const q of c.quests) {
    const r = root(q);
    assert.ok(r === opening || !c.quests[r].auto, `${q.id} goes back to ${c.quests[r].id}`);
  }
  // and every place is reached: something given there can be had, after the opening
  for (const { name, at } of places) assert.ok(givenNear(at).some((q) => root(q) >= 0), `${name}: nothing given there can be reached`);
});

test('one road of quests runs from the settlement to the Watch, through every camp in turn', () => {
  const campOf = (q) => {
    const h = homesOf(q.giver);
    let best = -1, bd = Infinity;
    c.camps.list.forEach((k, i) => { const d = nearest([k.x >> 8, k.y >> 8], h); if (d < bd) { bd = d; best = i; } });
    return bd <= NEAR ? best : -1;
  };
  const last = c.camps.list.length - 1;
  const end = open.find((q) => campOf(q) === last && !open.some((x) => x.needs === c.questId[q.id]));
  assert.ok(end, 'a quest at the last camp ends the road');
  const seen = [];
  for (let at = c.questId[end.id]; at >= 0; at = c.quests[at].needs) {
    const k = campOf(c.quests[at]);
    if (k >= 0 && seen[seen.length - 1] !== k) seen.push(k);
  }
  assert.deepEqual(seen.reverse().map((k) => c.camps.list[k].id), c.camps.list.map((k) => k.id), `the road back from ${end.id}`);
});
