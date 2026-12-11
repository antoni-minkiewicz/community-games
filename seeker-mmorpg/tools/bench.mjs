// Checks the tick budgets: a tick with 2 players under 0.05 ms, and with 2 000 bots running
// and gathering under 5 ms at the 99th percentile. Also reports traffic per player.
import { contentFromDisk } from '../src/node-content.js';
import { createWorld } from '../src/sim/index.js';
import { createHost } from '../src/host/host.js';
import { makeBot } from './bot.mjs';

const content = await contentFromDisk();

function bench(n, ticks) {
  const host = createHost({ world: createWorld(content, 1) });
  const sessions = [];
  let bytes = 0;
  for (let i = 0; i < n; i++) {
    const s = host.join('bot' + i);
    s.onNews((t) => { bytes += t.length; });
    sessions.push({ s, bot: makeBot(content, i, { nonsense: 0 }) });
  }
  bytes = 0;
  const times = [];
  for (let t = 0; t < ticks; t++) {
    // each bot decides something every ~5 seconds
    for (let i = 0; i < n; i++) if ((t + i * 7) % 20 === 0) sessions[i].s.send(sessions[i].bot(host.world, sessions[i].s.p));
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
const small = bench(2, 4000);
const large = bench(2000, 800);
console.log(`2 players:     median ${fmt(small.median)} ms, p99 ${fmt(small.p99)} ms   (budget 0.05 ms)`);
console.log(`2 000 bots:    median ${fmt(large.median)} ms, p99 ${fmt(large.p99)} ms   (budget 5 ms at p99)`);
console.log(`traffic, 2:    ${small.bytesPerPlayerPerSecond.toFixed(0)} bytes a second per player`);
console.log(`traffic, 2000: ${large.bytesPerPlayerPerSecond.toFixed(0)} bytes a second per player, all 2 000 starting together on the ${content.map.w} x ${content.map.h} map`);
const ok = small.median < 0.05 && large.p99 < 5;
console.log(ok ? 'tick budgets met' : 'A TICK BUDGET IS BROKEN');
process.exitCode = ok ? 0 : 1;
