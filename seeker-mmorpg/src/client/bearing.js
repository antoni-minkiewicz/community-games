// The bearing strip, as Low Pass has it: a line along the top of the screen while you fly,
// with a mark for each place worth flying to, where it lies from the ship's nose (the middle is
// straight ahead, the ends are a little over a right angle to either side; past that the mark
// waits at the end, dimmed). The lead, larger, is the quest followed or your own mark, else the
// nearest place; its name and distance are written under the line, and the others' distances
// under their marks. A line under that says whether the ship can land where it is.
//
// The compass points ride the line too, so the strip and the map (north up) agree: N, E, S, W
// written over it, a small tick for the points between.
//
// set(null) hides it; set({ marks: [{ bearing, dist, label, lead, gold, seen }], land, cards })
//   cards: [{ bearing, label }] the compass points ('' for a tick alone)
//   bearing: radians from the nose, positive to the left; dist: meters; land: text or ''

const WIDE = 1.2; // radians from the middle to either end

export function createBearing() {
  const root = document.createElement('div');
  root.id = 'bearing';
  const line = document.createElement('div'); line.className = 'bline';
  const label = document.createElement('div'); label.className = 'blabel';
  const land = document.createElement('div'); land.className = 'bland';
  root.append(line, label, land);
  document.body.append(root);
  const pool = []; // [{ mark, dist }]
  const cardPool = []; // the compass points, <u>
  const at = (b) => (1 - (0.5 + Math.max(-1, Math.min(1, b / WIDE)) * 0.5)) * 100;
  const far = (d) => (d >= 1000 ? `${(d / 1000).toFixed(d >= 10000 ? 0 : 1)} km` : `${Math.round(d / 10) * 10} m`);
  let on = false;
  return {
    set(s) {
      const show = !!(s && s.marks.length);
      if (show !== on) { on = show; root.classList.toggle('on', show); }
      if (!s) return;
      while (pool.length < s.marks.length) {
        const mark = document.createElement('i'), dist = document.createElement('b');
        line.append(mark, dist);
        pool.push({ mark, dist });
      }
      const cards = (s.cards || []).filter((c) => Math.abs(c.bearing) <= WIDE);
      while (cardPool.length < cards.length) { const u = document.createElement('u'); line.prepend(u); cardPool.push(u); }
      cardPool.forEach((u, i) => {
        const c = cards[i];
        u.hidden = !c;
        if (!c) return;
        u.style.left = at(c.bearing) + '%';
        if (u.textContent !== c.label) u.textContent = c.label;
        u.className = c.label ? '' : 'tick';
      });
      const lead = s.marks.find((m) => m.lead);
      const taken = [];
      // the lead first, so its number is the one kept where two would overlap
      const order = s.marks.slice().sort((a, b) => (b.lead | 0) - (a.lead | 0) || a.dist - b.dist);
      pool.forEach((p, i) => {
        const m = order[i];
        p.mark.hidden = p.dist.hidden = !m;
        if (!m) return;
        const x = at(m.bearing), edge = Math.abs(m.bearing) > WIDE;
        p.mark.style.left = p.dist.style.left = x + '%';
        p.mark.className = (m.lead ? 'lead' : '') + (m.gold ? ' gold' : '') + (edge ? ' edge' : '') + (m.seen ? '' : ' unseen');
        const clash = taken.some((t) => Math.abs(t - x) < 8);
        p.dist.textContent = clash || m.lead ? '' : far(m.dist);
        if (!clash) taken.push(x);
      });
      const text = lead ? `${lead.bearing > WIDE ? '◂ ' : ''}${lead.label} · ${far(lead.dist)}${lead.bearing < -WIDE ? ' ▸' : ''}` : '';
      if (label.textContent !== text) label.textContent = text;
      label.classList.toggle('gold', !!lead?.gold);
      if (land.textContent !== (s.land || '')) land.textContent = s.land || '';
    },
  };
}
