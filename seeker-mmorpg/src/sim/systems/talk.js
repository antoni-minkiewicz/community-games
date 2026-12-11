// Saying something to those nearby: checked and cut to length. And a hop, which those
// nearby see; it moves nobody and changes nothing.

import { S } from '../kinds.js';
import { emit } from '../changes.js';
import { chunkOfPlayer } from '../world.js';

export function cleanText(text, max) {
  if (typeof text !== 'string') return '';
  // control characters out, runs of space to one
  const s = text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, max).join('');
}

export function say(world, ch, p, text) {
  const t = cleanText(text, world.content.rules.sayLength);
  if (!t) return false;
  emit(ch, chunkOfPlayer(world, p), [S.SAID, p, t]);
  return true;
}

// One hop a player per JUMP_TICKS at most, so a held key cannot flood those nearby.
const JUMP_TICKS = 2;
export function jump(world, ch, p) {
  const last = world.jumpedAt.get(p);
  if (last !== undefined && world.tick - last < JUMP_TICKS) return false;
  world.jumpedAt.set(p, world.tick);
  emit(ch, chunkOfPlayer(world, p), [S.JUMPED, p]);
  return true;
}
