// The map that fills in as you walk (sim/seen.js): what is marked, how it is kept, and that
// it comes back from the save. And the fog's top, which the picture keeps level with the land's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { content } from './helpers.js';
import { createWorld, fromSave, unpackSave, packSave, toSave, S, UNIT } from '../src/sim/index.js';
import { createSeen, markSeen, isSeen, packSeen, unpackSeen, joinSeen, sightAt, SEEN_CELL, SEEN_R, SEEN_FAR } from '../src/sim/seen.js';
import { createHost } from '../src/host/host.js';

test('marking: the cells round you are seen, the far ones not', () => {
  const s = createSeen(2000, 6000);
  assert.equal(s.count, 0);
  assert.ok(markSeen(s, 1000, 3000));
  assert.ok(isSeen(s, 1000, 3000), 'where you stand');
  assert.ok(isSeen(s, 1000 + SEEN_R - 2, 3000), 'the edge of the radius');
  assert.ok(isSeen(s, 1000, 3000 - SEEN_R + 2));
  assert.ok(!isSeen(s, 1000 + SEEN_R + 2 * SEEN_CELL, 3000), 'past it');
  assert.ok(!isSeen(s, 100, 100));
  const n = s.count;
  assert.ok(n > 4 && n < 60, `a small disc of cells, not ${n}`);
  // a step inside the same cell sees nothing new; walking on sees more, and it only grows
  assert.equal(markSeen(s, 1001, 3001), false);
  assert.ok(markSeen(s, 1000 + 3 * SEEN_CELL, 3000));
  assert.ok(s.count > n);
  assert.ok(isSeen(s, 1000, 3000), 'what was seen stays seen');
  // off the map: nothing, and no error
  assert.equal(markSeen(s, -50, 10), false);
  assert.equal(markSeen(s, 1e6, 10), false);
});

test('sight: short in the valley fog, long above the fog top', () => {
  const m = content.map.marks, at = (k) => sightAt(content.map, m[k][0], m[k][1]);
  assert.equal(at('start.fire'), SEEN_R, 'the shore is deep in fog');
  assert.ok(at('kiln.gate') < at('hut.door') && at('hut.door') < at('fogtop.cairn'), 'it widens on the climb');
  assert.ok(at('watch.gate') === SEEN_FAR, 'the Watch is clear');
  // and a mark from up there takes in much more of the map
  const low = createSeen(content.map.w, content.map.h), high = createSeen(content.map.w, content.map.h);
  markSeen(low, ...m['start.fire'], at('start.fire'));
  markSeen(high, ...m['watch.gate'], at('watch.gate'));
  assert.ok(high.count > 6 * low.count);
});

test('packing: the text round trips, refuses another map, and joins', () => {
  const s = createSeen(2000, 6000);
  for (let y = 5700; y > 4000; y -= 10) markSeen(s, 1000 + Math.sin(y / 200) * 300, y);
  const text = packSeen(s);
  assert.match(text, /^125x375:[0-9a-z.]+$/);
  assert.ok(text.length < 1500, `a walked line packs small (${text.length} characters)`);
  const back = unpackSeen(text, 2000, 6000);
  assert.deepEqual([...back.bits], [...s.bits]);
  assert.equal(back.count, s.count);
  assert.equal(unpackSeen(text, 96, 96), null, 'another map\'s record is not used');
  assert.equal(unpackSeen('rubbish', 2000, 6000), null);
  assert.equal(unpackSeen(packSeen(createSeen(2000, 6000)), 2000, 6000).count, 0);
  // the page's own steps and the host's record, joined
  const mine = createSeen(2000, 6000);
  markSeen(mine, 200, 200);
  assert.ok(joinSeen(mine, back));
  assert.ok(isSeen(mine, 200, 200) && isSeen(mine, 1000, 5700));
  assert.equal(mine.count, s.count + createSeenCount(200, 200));
  assert.equal(joinSeen(mine, back), false, 'nothing new the second time');
});
function createSeenCount(x, y) { const t = createSeen(2000, 6000); markSeen(t, x, y); return t.count; }

test('the host marks where a player walks, keeps it in the save, and tells them on joining', () => {
  const world = createWorld(content, 1);
  const host = createHost({ world });
  const a = host.join('ana');
  const P = world.players.cols;
  const x0 = P.x[a.p] / UNIT, y0 = P.y[a.p] / UNIT;
  host.tick();
  const s = world.seen[a.p];
  assert.ok(s && isSeen(s, x0, y0), 'the landing is seen at once');
  assert.ok(!isSeen(s, x0, y0 - 400), 'the far north is not');
  // set her down far off, as the Dev page's jump does, and the place is seen there too
  P.x[a.p] = (x0 | 0) * UNIT + 128; P.y[a.p] = ((y0 | 0) - 400) * UNIT + 128;
  host.tick();
  assert.ok(isSeen(world.seen[a.p], x0, y0 - 400));
  const count = world.seen[a.p].count;

  // the save keeps it as a line of its own, and gives it back
  const text = host.save();
  assert.match(text, /\{"seen":"125x375:/);
  const w2 = fromSave(content, unpackSave(text));
  const row = w2.playerByKey.get('ana');
  assert.equal(w2.seen[row].count, count);
  assert.ok(isSeen(w2.seen[row], x0, y0) && isSeen(w2.seen[row], x0, y0 - 400));
  assert.equal(packSave(toSave(w2)), text, 'the save is stable');

  // joining again, the page is told what she has seen
  const h2 = createHost({ world: w2 });
  const got = [];
  h2.join('ana').onNews((t) => got.push(...JSON.parse(t)));
  const m = got.find((x) => x[0] === S.SEEN);
  assert.ok(m, 'an S.SEEN on joining');
  assert.equal(unpackSeen(m[1], content.map.w, content.map.h).count, count);
  // a new character starts with nothing seen, and a save from before there was a map's memory loads
  const b = h2.join('ben');
  assert.ok(!w2.seen[b.p] || w2.seen[b.p].count === 0);
  const old = text.split('\n').filter((l) => !l.startsWith('{"seen"')).join('\n');
  const w3 = fromSave(content, unpackSave(old));
  assert.equal(w3.seen[w3.playerByKey.get('ana')], null);
});

test('a save made on another land forgets what was seen', () => {
  const world = createWorld(content, 1);
  const host = createHost({ world });
  host.join('ana');
  host.tick();
  const text = host.save().replace(/"land":"[^"]*"/, '"land":"another"');
  const w2 = fromSave(content, unpackSave(text));
  assert.equal(w2.seen[w2.playerByKey.get('ana')], null);
});

test("the fog's top in the picture is the land's own line", () => {
  const plan = JSON.parse(readFileSync(new URL('../content/land/plan.json', import.meta.url), 'utf8'));
  const fog = readFileSync(new URL('../src/client/gfx/fog.js', import.meta.url), 'utf8');
  const top = Number(/export const FOG_TOP = (\d+)/.exec(fog)?.[1]);
  assert.equal(top, plan.climate.fogTop, 'gfx/fog.js FOG_TOP and plan.json climate.fogTop');
  // and the road comes out of it on the way to the Watch: the fog top's cairn stands above it
  assert.ok(content.map.marks['fogtop.cairn'], 'the fog top is marked');
});
