// Checks the tick budgets: a tick with 2 players under 0.05 ms, and with 2 000 bots walking
// and gathering under 5 ms at the 99th percentile. Also reports traffic per player.
import { contentFromDisk } from '../src/node-content.js';
import { createWorld } from '../src/sim/index.js';
import { createHost } from '../src/host/host.js';
import { makeBot } from './bot.mjs';

const content = await contentFromDisk();

function bench(n, ticks, near) {
  const host = createHost({ world: createWorld(content, 1) });
  const sessions = [];
  let bytes = 0;
  for (let i = 0; i < n; i++) {
    const s = host.join('bot' + i);
    s.onNews((t) => { bytes += t.length; });
    const P = host.world.players.cols;
    const where = near ? () => [P.x[s.p], P.y[s.p]] : null;
    sessions.push({ s, bot: makeBot(content, i, { nonsense: 0, where }) });
  }
  bytes = 0;
  const times = [];
  for (let t = 0; t < ticks; t++) {
    // each bot decides something every ~5 seconds
    for (let i = 0; i < n; i++) if ((t + i * 7) % 20 === 0) sessions[i].s.send(sessions[i].bot());
    const t0 = performance.now();
    host.tick();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const p = (q) => times[Math.min(times.length - 1, Math.floor(times.length * q))];
  const seconds = ticks * host.tickMs / 1000;
  return { median: p(0.5), p99: p(0.99), bytesPerPlayerPerSecond: bytes / n / seconds };
}

const fmt = (v) => v.toFixed(3);
const small = bench(2, 4000, true);
const large = bench(2000, 800, true);
const far = bench(2000, 400, false);
console.log(`2 players:     median ${fmt(small.median)} ms, p99 ${fmt(small.p99)} ms   (budget 0.05 ms)`);
console.log(`2 000 bots:    median ${fmt(large.median)} ms, p99 ${fmt(large.p99)} ms   (budget 5 ms at p99)`);
console.log(`2 000 bots clicking anywhere on the map (worst case for paths): median ${fmt(far.median)} ms, p99 ${fmt(far.p99)} ms`);
console.log(`traffic, 2:    ${small.bytesPerPlayerPerSecond.toFixed(0)} bytes a second per player`);
console.log(`traffic, 2000: ${large.bytesPerPlayerPerSecond.toFixed(0)} bytes a second per player, all 2 000 in one 96 x 96 area (everyone sees everyone)`);
const ok = small.median < 0.05 && large.p99 < 5;
console.log(ok ? 'tick budgets met' : 'A TICK BUDGET IS BROKEN');
process.exitCode = ok ? 0 : 1;
