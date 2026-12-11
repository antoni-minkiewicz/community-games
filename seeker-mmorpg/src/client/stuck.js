// When nobody has work for you: why. What you finished last, what the story has next, and what
// holds each of those back (a ship, a level, the giver nowhere to be found), as the page knows
// it. With nothing holding one back it should have been offered, and that is a bug in the page.
//
// The quest list's "Nobody has work for you" opens a box with all of it, a button to begin the
// next quest anyway (the game is still being written: a save from before a change can fall
// into a gap), and a report to copy, which says whether the button was pressed.

import { SPIRIT } from '../sim/content.js';

// at: { content, stageOf(q), questDone(q), hasShip, cls, bonded, level, present(kind) }
// Answers { last: quest or -1, next: [{ q, why }] }, why one of null (nothing holds it back),
// 'ship', 'bond', 'level' or 'away' (its giver is not in the world you see).
export function nextWork(at) {
  const { content, stageOf, questDone } = at;
  let last = -1;
  const next = [];
  content.quests.forEach((x, q) => {
    if (questDone(q) && !x.auto) last = q; // the story's order is the file's
    if (x.auto) return;
    if (stageOf(q) !== 0 && !(x.repeat && questDone(q))) return;
    if (x.needs >= 0 && !questDone(x.needs)) return;
    if (x.cls && x.cls !== at.cls) return; // another class's
    let why = null;
    if (x.giver === SPIRIT) why = !at.bonded ? 'bond' : at.level < x.level ? 'level' : null;
    else if (x.ship && !at.hasShip) why = 'ship';
    else if (!at.present(x.giver)) why = 'away';
    next.push({ q, why });
  });
  if (last < 0 && content.quests.some((x, q) => x.auto && questDone(q))) last = content.quests.findIndex((x) => x.auto);
  // what is held back by nothing first, a quest a person gives before your spirit's
  next.sort((a, b) => (a.why !== null) - (b.why !== null) || (content.quests[a.q].giver === SPIRIT) - (content.quests[b.q].giver === SPIRIT));
  return { last, next };
}

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
};

// words: the strings' ui; name(q), giver(q): a quest's name and who gives it; facts(): a line
// or two on the character for the report (level, place, class); take(q): begin quest q;
// input: paused while the box is open.
export function createStuck({ words, content, name, giver, facts, take, input }) {
  const root = el('div', 'over stuck', document.body);
  root.hidden = true;
  const box = el('div', 'plate', root);
  let work = null, took = [], text$ = null;
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });
  window.addEventListener('keydown', (e) => { if (!root.hidden && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);

  const whyText = (n) => (n.why ? words.stuckWhy[n.why] : words.stuckWhy.none).replace('{level}', content.quests[n.q].level);
  function report() {
    const L = [`Seeker report: nobody had work for me (${new Date().toISOString()})`];
    L.push(...facts());
    L.push(`Last finished: ${work.last >= 0 ? content.quests[work.last].id : 'nothing'}`);
    if (!work.next.length) L.push('Next: nothing. Every quest after what is done is done or not yet written.');
    for (const n of work.next) L.push(`Next: ${content.quests[n.q].id} from ${giver(n.q)}: ${n.why || 'nothing holds it back (a bug: it should have been offered)'}`);
    for (const t of took) L.push(`Pressed "${words.stuckTake}" and began: ${t}`);
    const done = content.quests.filter((x, q) => work.done(q)).map((x) => x.id);
    L.push(`Done: ${done.join(', ') || 'nothing'}`);
    return L.join('\n');
  }
  async function copy(note) {
    const text = report();
    console.warn(text);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* no clipboard: the text is in the box to select */ }
    note.textContent = ok ? (took.length ? words.stuckCopiedTook : words.stuckCopied) : words.stuckNoCopy;
    if (text$) text$.value = text;
  }

  function render() {
    box.replaceChildren();
    el('h2', 'shead', box, words.noWork);
    el('p', 'muted', box, words.noWorkWhy);
    const list = el('div', 'sfacts', box);
    const row = (a, b) => { const r = el('div', 'srow', list); el('b', null, r, a); el('span', null, r, b); return r; };
    row(words.stuckLast, work.last >= 0 ? name(work.last) : words.stuckNone);
    if (!work.next.length) row(words.stuckNext, words.stuckEnd);
    work.next.forEach((n, i) => {
      const r = row(i ? '' : words.stuckNext, `${name(n.q)} · ${giver(n.q)}`);
      el('small', null, r, whyText(n));
      const b = el('button', 'btn sdev', r, words.stuckTake);
      b.onclick = () => {
        took.push(content.quests[n.q].id);
        take(n.q);
        copy(note);
        b.disabled = true; b.textContent = words.stuckTaken;
      };
    });
    const text = text$ = el('textarea', 'field sreport', box);
    text.readOnly = true; text.value = report(); text.rows = 6;
    const foot = el('div', 'sfoot', box);
    const note = el('span', 'muted', foot);
    el('button', 'btn', foot, words.stuckCopy).onclick = () => copy(note);
    el('button', 'btn', foot, words.stuckClose).onclick = close;
  }

  // w: nextWork's answer, with done(q)
  function open(w) {
    work = w; took = [];
    render();
    root.hidden = false;
    input.pause(true);
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true;
    input.pause(false);
  }
  return { open, close };
}
