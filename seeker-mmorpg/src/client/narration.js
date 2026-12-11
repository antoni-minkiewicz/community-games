// Narration: a line with no speaker, said once per character, the first time something
// happens (the first marten up close, the water lifting in the wreck, the first steps out of
// the camp). Only the page says them; nothing here is in the rules or the save. What has
// been said is kept in this browser, per character, like the things to do (tasks.js). The
// words are in strings.json: under narration, or a creature's "first", or a node's "first".

const KEEP = 'seeker-mmorpg-narration';

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; }
}

// say(text): how a line is shown (panels.narrate).
export function createNarration({ say }) {
  let key = null, said = new Set();
  const write = () => {
    if (!key) return;
    const all = readAll();
    all[key] = [...said];
    try { localStorage.setItem(KEEP, JSON.stringify(all)); } catch { /* private window */ }
  };
  return {
    // Whose lines: a character's id, or null for none kept (Fly: said once a visit).
    start(id) {
      key = id || null;
      said = new Set(key ? readAll()[key] || [] : []);
    },
    has: (id) => said.has(id),
    // Say it, unless it was said before. After a pause, if given (to follow a conversation).
    once(id, text, pause = 0) {
      if (!text || said.has(id)) return false;
      said.add(id);
      write();
      if (pause) setTimeout(() => say(text), pause); else say(text);
      return true;
    },
  };
}
