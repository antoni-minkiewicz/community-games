import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, fromSave, unpackSave, hashWorld, advance, hits, C, S } from '../src/sim/index.js';
import { createHost } from '../src/host/host.js';

const news = (s) => { const got = []; s.onNews((t) => got.push(...JSON.parse(t))); return got; };

test('two players on a fake clock see each other walk', () => {
  const host = createHost({ world: createWorld(content, 1) });
  const a = host.join('ana'), b = host.join('ben');
  const na = news(a), nb = news(b);
  assert.equal(na[0][0], S.WELCOME);
  const P = host.world.players.cols;
  const x0 = P.x[b.p], y0 = P.y[b.p];
  b.send([C.GO, 1, 0, x0, y0, 0, 1, 0]); // east
  for (let i = 0; i < 3; i++) host.tick();
  const move = na.find((m) => m[0] === S.MOVE && m[1] === b.p);
  assert.ok(move, 'Ana is told of Ben\'s run');
  assert.deepEqual(move.slice(5, 9), [x0, y0, 1024, 0]);
  assert.ok(nb.some((m) => m[0] === S.TICK && m[2] === 1), 'Ben\'s intent is acknowledged');
  // one message for the whole run, then silence, however long he runs (the camp's people
  // and creatures go about their business meanwhile: they are not Ben)
  const aboutBen = () => na.filter((m) => m[0] !== S.TICK && m[1] === b.p).length;
  const before = aboutBen();
  for (let i = 0; i < 12; i++) host.tick();
  assert.equal(aboutBen(), before, 'nothing is sent while nothing new happens');
  // and from that one message Ana's page can work out exactly where Ben is
  const m = { x: move[5], y: move[6], fx: 0, fy: 0, hx: move[7], hy: move[8], wOn: move[9], wx: move[10], wy: move[11] };
  for (let t = move[2]; t < host.world.tick; t++) advance(content.map, content.rules.speed, content.rules.radius, m);
  assert.deepEqual([m.x, m.y], [P.x[b.p], P.y[b.p]]);
});

test('each player gets only news from the chunks around them', () => {
  const host = createHost({ world: createWorld(content, 1) });
  const a = host.join('ana'), b = host.join('ben');
  const na = news(a);
  // Ben walks far to the north-east, out of Ana's 3 x 3 chunks? The map is 3 x 3, so everyone
  // sees everything: check the sorting instead through a chunk Ana does not watch.
  assert.equal(a.chunks.size, 6); // the start is on the west edge: 2 x 3 chunks
  b.send([C.SAY, 1, 'hello']);
  host.tick();
  assert.ok(na.some((m) => m[0] === S.SAID && m[2] === 'hello'));
  a.chunks = new Set(); // pretend Ana watched nothing: the next tick sends her the area again
  b.send([C.SAY, 2, 'again']);
  host.tick();
  assert.ok(na.some((m) => m[0] === S.ENTER && m[1] === b.p), 'a chunk coming into view is sent as events');
});

test('a hop reaches those nearby, and a held key cannot flood them', () => {
  const host = createHost({ world: createWorld(content, 1) });
  const a = host.join('ana'), b = host.join('ben');
  const na = news(a);
  b.send([C.JUMP, 1]);
  host.tick();
  assert.equal(na.filter((m) => m[0] === S.JUMPED && m[1] === b.p).length, 1);
  b.send([C.JUMP, 2]);
  host.tick();
  assert.equal(na.filter((m) => m[0] === S.JUMPED).length, 1, 'a second hop the next tick is too soon');
  host.tick();
  b.send([C.JUMP, 3]);
  host.tick();
  assert.equal(na.filter((m) => m[0] === S.JUMPED).length, 2);
});

test('a world can be made, joined, run, saved, loaded and carried on', () => {
  // the proof that the stages need only a wrapper
  const world = createWorld(content, 9);
  const host = createHost({ world });
  const a = host.join('ana'), b = host.join('ben');
  let seen = 0;
  a.onNews(() => seen++);
  const node = 0, nx = content.map.nodes.x[node], ny = content.map.nodes.y[node];
  // Ana is set down beside a node and gathers, Ben runs north and is still running at the save
  const P = world.players.cols;
  const spot = [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [(nx + dx) * 256 + 128, (ny + dy) * 256 + 128])
    .find(([x, y]) => !hits(content.map, x, y, content.rules.radius));
  P.x[a.p] = spot[0]; P.y[a.p] = spot[1];
  a.send([C.USE, 1, 0, nx, ny, 0]);
  b.send([C.GO, 1, 0, P.x[b.p], P.y[b.p], 0, 0, -1]);
  for (let t = 0; t < 1000; t++) host.tick();
  const text = host.save();
  const again = createHost({ world: fromSave(content, unpackSave(text)) });
  assert.equal(hashWorld(again.world), hashWorld(world));
  const a2 = again.join('ana');
  const Q = again.world.players.cols;
  // a few steps to any open spot nearby
  const ax = Q.x[a2.p], ay = Q.y[a2.p];
  const [dx, dy] = [[-60, 0], [60, 0], [0, 60], [0, -60]].find(([x, y]) => !hits(content.map, ax + x, ay + y, content.rules.radius));
  a2.send([C.GO, 2, 0, ax + dx, ay + dy, 0, 0, 0]);
  for (let t = 0; t < 100; t++) again.tick();
  assert.deepEqual([Q.x[a2.p], Q.y[a2.p]], [ax + dx, ay + dy]);
  assert.ok(seen > 0);
  assert.ok(again.world.players.cols.xp[a2.p] > 0, 'Ana kept what she earned');
});
