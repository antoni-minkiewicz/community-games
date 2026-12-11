// Writes test/fixtures/recording-1.json: bots' intents over 2 000 ticks and the hash of the
// world they make. Run it only when making a new recording; when the rules change on purpose,
// update the hash in the fixture instead, so the diff shows it.
import { writeFileSync } from 'node:fs';
import { contentFromDisk } from '../src/node-content.js';
import { createWorld, step, enterWorld, newChanges, hashWorld } from '../src/sim/index.js';
import { makeBot, toIntent } from './bot.mjs';

const content = await contentFromDisk();
const seed = 42, ticks = 2000, players = ['ana', 'ben', 'cy'];
const world = createWorld(content, seed);
const ch = newChanges();
const ps = players.map((k) => enterWorld(world, ch, k, k));
const bots = ps.map((p, i) => makeBot(content, 100 + i));
const intents = [];
while (world.tick <= ticks) {
  const its = [];
  ps.forEach((p, i) => { if ((world.tick + i * 3) % 9 === 0) its.push(toIntent(p, bots[i](world, p))); });
  if (its.length) intents.push([world.tick, its]);
  step(world, its);
}
writeFileSync(new URL('../test/fixtures/recording-1.json', import.meta.url), JSON.stringify({ seed, ticks, players, hash: hashWorld(world), intents }) + '\n');
console.log('hash', hashWorld(world));
