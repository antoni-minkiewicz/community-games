// An ability in plain words, for the menus: what kind it is, what it costs, how long it
// waits and how far it reaches. Reads an ability as classes.json writes it (kind 'plain',
// 'S' or 'T'), so the way in and the spirit panel say the same thing.

export const KIND = { plain: 'Attack', S: 'Spirit', T: 'Tech' };

// beat: ticks in a beat; tick: milliseconds in a tick. A wait is written in beats.
export function abilityFacts(a, { beat = 5, tick = 250, pieceName = (id) => id } = {}) {
  const out = [];
  if (a.kind === 'plain') out.push('Your plain attack, when you fight');
  if (a.bond) out.push(`${a.bond} Bond`);
  if (a.heat) out.push(`${a.heat} Heat`);
  if (a.wait) out.push(`then waits ${+((a.wait * beat * tick) / 1000).toFixed(1)} s`);
  out.push(a.reach ? `reaches ${a.reach} paces` : 'on yourself');
  if (a.ally) out.push('or on an ally');
  if (a.piece) out.push(`needs a grown ${pieceName(a.piece)}`);
  return out;
}

// How a class fights, in a few words, from its plain attack's reach.
export const fightsFrom = (c) => {
  const plain = c.abilities?.find((a) => a.kind === 'plain');
  return !plain ? '' : plain.reach > 2 ? `From range, ${plain.reach} paces` : 'Up close';
};
