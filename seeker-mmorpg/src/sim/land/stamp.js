// A stamp is a hand-drawn place laid onto the land: a header of directives, a line "---",
// then a grid of legend characters, where "_" keeps whatever the land has under it.
//
//   # a comment
//   @anchor 20 31            the stamp tile that sits on the site's x, y
//   @mark start.fire 18 25   a named mark, in stamp tiles
//   ---
//   __..==..__
//
// A mark's land position is site + (mark - anchor). Comments are allowed only above "---",
// since "#" is also a grid character.

const WHOLE = /^-?\d+$/;

export function parseStamp(text, name = 'stamp') {
  const lines = text.replace(/\r/g, '').split('\n');
  const split = lines.findIndex((l) => l.trim() === '---');
  if (split < 0) throw new Error(`${name}: no "---" line between the header and the grid`);
  let anchor = null;
  const marks = {};
  for (let n = 0; n < split; n++) {
    const line = lines[n].trim();
    if (line === '' || line.startsWith('#')) continue;
    const at = `${name} line ${n + 1}`;
    const parts = line.split(/\s+/);
    const nums = (list) => {
      if (list.length !== 2 || !list.every((p) => WHOLE.test(p))) throw new Error(`${at}: wants two whole numbers, got "${line}"`);
      return list.map(Number);
    };
    if (parts[0] === '@anchor') {
      if (anchor) throw new Error(`${at}: a second @anchor`);
      anchor = nums(parts.slice(1));
    } else if (parts[0] === '@mark') {
      const id = parts[1];
      if (!id || WHOLE.test(id)) throw new Error(`${at}: a mark needs a name`);
      if (marks[id]) throw new Error(`${at}: mark "${id}" is named twice`);
      marks[id] = nums(parts.slice(2));
    } else {
      throw new Error(`${at}: unknown directive "${parts[0]}"`);
    }
  }
  const rows = lines.slice(split + 1);
  while (rows.length && rows[rows.length - 1] === '') rows.pop();
  if (!rows.length) throw new Error(`${name}: the grid is empty`);
  const w = rows[0].length, h = rows.length;
  rows.forEach((r, y) => {
    if (r.length !== w) throw new Error(`${name}: grid row ${y} is ${r.length} long, not ${w}`);
  });
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < w && y < h;
  if (!anchor) throw new Error(`${name}: no @anchor`);
  if (!inside(anchor)) throw new Error(`${name}: the anchor ${anchor} is outside the ${w} x ${h} grid`);
  for (const [id, p] of Object.entries(marks)) {
    if (!inside(p)) throw new Error(`${name}: mark "${id}" at ${p} is outside the ${w} x ${h} grid`);
  }
  return { name, w, h, anchor, marks, rows };
}
