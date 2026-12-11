// What a character has seen of the map: one bit per cell of SEEN_CELL x SEEN_CELL tiles, set
// for every cell within sight of where they have stood. Sight is what the fog leaves: SEEN_R
// tiles in the thick of it, out to SEEN_FAR where the land's fog field is clear, so climbing
// out of the fog fills in a wide piece of the map (land.md: "Fog decides how far you see"). The large map and the small
// one grey out the rest (client/atlas.js), so the map fills in as you walk. It is kept with the
// character in the save, and only grows.
//
// The host marks it as players move (step.js) and saves it; the page marks its own copy from
// where you are each frame, so the map opens up as you go and not a tick later, and takes the
// host's when it arrives (S.SEEN), the two joined.
//
//   createSeen(w, h)         a blank record for a map of w x h tiles
//   sightAt(map, x, y)       how far you see from tile position (x, y), in tiles
//   markSeen(s, x, y, sight) mark round tile position (x, y), sight tiles: true if anything new was seen
//   isSeen(s, x, y)          has the cell under (x, y) been seen
//   packSeen(s) / unpackSeen(text, w, h)   to and from a short text for the save (null if it
//                            does not fit this map)
//   joinSeen(into, from)     everything either has seen, in `into`; true if it grew

export const SEEN_CELL = 16; // tiles a side
export const SEEN_R = 48; // tiles round you that count as seen in thick fog (72 m)
export const SEEN_FAR = 160; // and where there is none (240 m)

// From the land's fog field (0 clear to 255 thickest, one per land cell) under you.
export function sightAt(map, x, y) {
  const L = map.land;
  if (!L?.fog) return SEEN_R;
  const i = Math.max(0, Math.min(L.N - 1, Math.floor((x + map.ox) / L.T))), j = Math.max(0, Math.min(L.N - 1, Math.floor((y + map.oy) / L.T)));
  const clear = 1 - L.fog[j * L.N + i] / 255;
  return Math.round(SEEN_R + (SEEN_FAR - SEEN_R) * clear * clear);
}

export function createSeen(w, h) {
  const cols = Math.ceil(w / SEEN_CELL), rows = Math.ceil(h / SEEN_CELL);
  return { cols, rows, bits: new Uint8Array(Math.ceil((cols * rows) / 8)), last: -1, dirty: null, count: 0 };
}

const get = (s, i) => (s.bits[i >> 3] >> (i & 7)) & 1;
function set(s, i) {
  if (get(s, i)) return false;
  s.bits[i >> 3] |= 1 << (i & 7);
  s.count++;
  return true;
}
// the cells that changed since the page last drew them: [c0, r0, c1, r1], or null
function grow(s, c, r) {
  const d = s.dirty;
  if (!d) s.dirty = [c, r, c, r];
  else { d[0] = Math.min(d[0], c); d[1] = Math.min(d[1], r); d[2] = Math.max(d[2], c); d[3] = Math.max(d[3], r); }
}

export function markSeen(s, x, y, sight = SEEN_R) {
  const c = Math.floor(x / SEEN_CELL), r = Math.floor(y / SEEN_CELL);
  if (c < 0 || r < 0 || c >= s.cols || r >= s.rows) return false;
  const here = r * s.cols + c;
  if (here === s.last) return false; // still in the same cell: nothing new
  s.last = here;
  // every cell whose middle is within the radius, and always the one underfoot
  const reach = Math.ceil(sight / SEEN_CELL), R2 = (sight + SEEN_CELL / 2) ** 2;
  let any = false;
  for (let j = Math.max(0, r - reach); j <= Math.min(s.rows - 1, r + reach); j++) {
    for (let i = Math.max(0, c - reach); i <= Math.min(s.cols - 1, c + reach); i++) {
      const dx = (i + 0.5) * SEEN_CELL - x, dy = (j + 0.5) * SEEN_CELL - y;
      if (dx * dx + dy * dy > R2 && (i !== c || j !== r)) continue;
      if (set(s, j * s.cols + i)) { any = true; grow(s, i, j); }
    }
  }
  return any;
}

export function isSeen(s, x, y) {
  const c = Math.floor(x / SEEN_CELL), r = Math.floor(y / SEEN_CELL);
  if (c < 0 || r < 0 || c >= s.cols || r >= s.rows) return false;
  return !!get(s, r * s.cols + c);
}

// "cols x rows:" then the runs, unseen first, in base 36: a walked strip is a few runs a row.
export function packSeen(s) {
  const runs = [];
  let cur = 0, n = 0;
  for (let i = 0; i < s.cols * s.rows; i++) {
    const b = get(s, i);
    if (b === cur) { n++; continue; }
    runs.push(n.toString(36));
    cur = b; n = 1;
  }
  runs.push(n.toString(36));
  return `${s.cols}x${s.rows}:${runs.join('.')}`;
}

export function unpackSeen(text, w, h) {
  const s = createSeen(w, h);
  const m = typeof text === 'string' && /^(\d+)x(\d+):([0-9a-z.]*)$/.exec(text);
  if (!m || +m[1] !== s.cols || +m[2] !== s.rows) return null;
  let i = 0, cur = 0;
  const total = s.cols * s.rows;
  for (const part of m[3].split('.')) {
    const n = parseInt(part, 36) || 0;
    if (cur) for (let k = i; k < Math.min(total, i + n); k++) set(s, k);
    i += n; cur ^= 1;
  }
  return s;
}

export function joinSeen(into, from) {
  if (!from || from.cols !== into.cols || from.rows !== into.rows) return false;
  let any = false;
  for (let i = 0; i < into.bits.length; i++) {
    const add = from.bits[i] & ~into.bits[i];
    if (!add) continue;
    into.bits[i] |= add;
    any = true;
    for (let k = 0; k < 8; k++) if (add & (1 << k)) { into.count++; const cell = i * 8 + k; grow(into, cell % into.cols, Math.floor(cell / into.cols)); }
  }
  return any;
}

export function copySeen(s) {
  return { ...s, bits: s.bits.slice(), dirty: null };
}
