// Things to do: a short list for whoever tries this build, ticked off as they play. The page
// ticks them from what the host already tells it (a quest done, a trial won, a ship in the air);
// nothing here is in the rules or the save. What is ticked is kept in this browser, per
// character. The Guide shows the list (guide.js), and the Esc menu's Guide shows the ticks.

const KEEP = 'seeker-mmorpg-tasks';

// The hollow: a clearing in the pines north of the camp with no way in on foot, only by ship
// (content/places/hollow.map.txt, the sealed locker 'l' in it). In map tiles, from its marks:
// where a ship sets down, and the open ground inside. Null on a map without it.
export function hollowOf(map) {
  const m = map.marks || {};
  if (!m['hollow.middle'] || !m['hollow.nw'] || !m['hollow.se']) return null;
  return { at: m['hollow.middle'], x0: m['hollow.nw'][0], y0: m['hollow.nw'][1], x1: m['hollow.se'][0], y1: m['hollow.se'][1] };
}

// The camp's people with something to say, for "talk to everyone".
export const PEOPLE = ['olun', 'ise', 'maro', 'fen', 'tam'];

export const TASKS = [
  ['opening', 'Finish the opening', 'From the boat to Warden Ise: the fire, your spirit, its trial, the vat.'],
  ['trial', 'Stand a spirit\'s trial', 'Walk to your spirit\'s cairn. It cannot be lost.'],
  ['talk', 'Talk to everyone in the camp', 'Olun, Ise, Maro, Fen and Tam each have something to say.'],
  ['hammer', 'Find Tam\'s hammer', 'Ask Tam about it first. Someone else has it.'],
  ['quest', 'Finish a quest', 'Ise and Maro have work, once the opening is done.'],
  ['level', 'Reach level 5 with your spirit', 'Creatures give your spirit experience. Thornbacks give the most.'],
  ['rest', 'Rest at a camp on the road', 'Each place on the road has a fire. Rest by one, and you wake there when you fall. Drop a thing by it to leave it on the offering stone.'],
  ['fall', 'Fall, and wake by the fire', 'The thornbacks on the burn of the scar, north of the wreck, will see to it.'],
  ['build', 'Build a ship', 'At the bench by the landing pad, from salvage. The Dev page has a kit.'],
  ['fly', 'Take a ship into the air', 'Board it by the ramp, then take off.'],
  ['hollow', 'Land in the hollow', 'North of the camp, a clearing in the pines has no way in on foot.'],
  ['locker', 'Open the sealed locker', 'Someone left it in the hollow. It holds better gear than the debris.'],
];

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; }
}

// onTick(name, n, of): a task was just ticked, while playing (not when the page catches up
// on joining).
export function createTasks({ onTick = () => {} } = {}) {
  let key = null, mine = null;
  // the host's first news can come before the page knows whose it is: held, and ticked quietly
  // once it does
  let early = { done: new Set(), talked: new Set() };
  const write = () => {
    if (!key) return;
    const all = readAll();
    all[key] = mine;
    try { localStorage.setItem(KEEP, JSON.stringify(all)); } catch { /* private window */ }
  };
  const count = () => (mine ? TASKS.filter(([id]) => mine.done[id]).length : 0);

  const t = {
    // Whose list: a character's id, or null for nothing kept (Fly).
    start(id) {
      key = id || null;
      mine = key ? readAll()[key] || { done: {}, talked: [] } : null;
      const held = early;
      early = null;
      if (mine) {
        mine.talked ||= [];
        for (const id of held?.done || []) t.tick(id, true);
        for (const who of held?.talked || []) t.talkedTo(who, true);
      }
    },
    get on() { return !!mine; },
    done: (id) => !!mine?.done[id],
    count,
    total: TASKS.length,
    people: PEOPLE.length,
    talked: () => mine?.talked.length || 0,
    // quiet: catching up on what was already so (joining), no word of it
    tick(id, quiet = false) {
      if (early) { early.done.add(id); return; }
      if (!mine || mine.done[id]) return;
      mine.done[id] = true;
      write();
      if (!quiet) onTick(TASKS.find((x) => x[0] === id)?.[1] || id, count(), TASKS.length);
    },
    talkedTo(person, quiet = false) {
      if (early) { early.talked.add(person); return; }
      if (!mine || !PEOPLE.includes(person) || mine.talked.includes(person)) return;
      mine.talked.push(person);
      write();
      if (mine.talked.length >= PEOPLE.length) t.tick('talk', quiet);
    },
  };
  return t;
}
