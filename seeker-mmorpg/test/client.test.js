// The client without a screen: a real host on a fake clock, the page's own-movement code and
// its picture of other players. Frames of 16 ms, ticks of 250 ms, messages delayed both ways.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { content } from './helpers.js';
import { createWorld, hits, C, S } from '../src/sim/index.js';
import { createHost } from '../src/host/host.js';
import { createMe } from '../src/client/me.js';
import { createView } from '../src/client/view.js';

const TICK = 250, FRAME = 16;

// steer(ms) -> [x, y] wanted on the ground. Returns what happened.
function play(ms, lag, steer, restMs = 2500) {
  const host = createHost({ world: createWorld(content, 4) });
  const a = host.join('ana'), b = host.join('ben');
  let now = 0, seq = 0, fixes = 0, me = null;
  const toHost = [], toAna = [];
  const view = createView(content); // Ben's page watching Ana
  let lastTick = 0;
  a.onNews((t) => toAna.push([now + lag, t]));
  b.onNews((t) => { for (const m of JSON.parse(t)) {
    if (m[0] === S.TICK) lastTick = m[1] + 1;
    if (m[0] === S.ENTER && m[1] === a.p) view.enter(m[1], m[3], m[4], m[7], m[8], m[9]);
    if (m[0] === S.MOVE && m[1] === a.p) view.move(m[1], m[2], m[5], m[6], m[7], m[8], m[9], m[10], m[11]);
  } });
  const onAna = (m) => {
    if (m[0] === S.WELCOME) me = createMe(content, TICK, (msg) => { msg[1] = ++seq; toHost.push([now + lag, msg]); });
    if (m[0] === S.ENTER && m[1] === a.p && !me.known) me.place(m[3], m[4], false);
    if (m[0] === S.FIX) { fixes++; me.place(m[1], m[2], true); }
  };
  let nextTick = TICK, sent = 0;
  for (; now <= ms + restMs; now += FRAME) {
    while (toHost.length && toHost[0][0] <= now) { a.send(toHost.shift()[1]); sent++; }
    while (now >= nextTick) { host.tick(); nextTick += TICK; }
    while (toAna.length && toAna[0][0] <= now) for (const m of JSON.parse(toAna.shift()[1])) onAna(m);
    if (!me) continue;
    const [wx, wy] = now < ms ? steer(now) : [0, 0];
    me.update(FRAME, wx, wy, now);
    assert.ok(!hits(content.map.swim, me.m.x, me.m.y, content.rules.radius), 'the page never puts you inside anything (open water is swum)');
  }
  view.update(lastTick + 2, FRAME);
  const P = host.world.players.cols;
  const e = view.ents.get(a.p);
  return { me: [me.m.x, me.m.y], host: [P.x[a.p], P.y[a.p]], seen: [e.m.x, e.m.y], fixes, sent, start: content.rules.start.map((t) => t * 256 + 128) };
}

for (const lag of [0, 150, 400]) {
  test(`the host ends where the page is, ${lag} ms away: a straight run`, () => {
    const r = play(4000, lag, () => [0.1, -1]); // from the end of the pier, up it to the settlement
    assert.deepEqual(r.host, r.me);
    assert.deepEqual(r.seen, r.me, 'and another page watching sees the same');
    assert.equal(r.fixes, 0);
    assert.ok(r.sent <= 3, `a run is a start and a stop, not a stream: ${r.sent} messages`);
    assert.notDeepEqual(r.me, r.start);
  });

  test(`the host ends where the page is, ${lag} ms away: turning all the time, into trees and walls`, () => {
    const r = play(30000, lag, (t) => [Math.cos(t / 700) + 0.4, Math.sin(t / 1100)]);
    assert.deepEqual(r.host, r.me);
    assert.deepEqual(r.seen, r.me);
    assert.equal(r.fixes, 0, 'the host never had to correct the page');
  });
}

test('a page that claims to be somewhere it is not is put back', () => {
  const host = createHost({ world: createWorld(content, 4) });
  const a = host.join('ana');
  const got = [];
  a.onNews((t) => got.push(...JSON.parse(t)));
  const P = host.world.players.cols, x = P.x[a.p], y = P.y[a.p];
  a.send([C.GO, 1, 0, x + 256 * 20, y, 0, 1, 0]);
  host.tick();
  assert.deepEqual(got.find((m) => m[0] === S.FIX), [S.FIX, x, y]);
  assert.deepEqual([P.x[a.p], P.y[a.p]], [x, y]);
});
