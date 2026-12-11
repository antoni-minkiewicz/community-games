// A table of columns: one Int32Array per field, made from a field list.
// From the field list come, for free: adding and removing rows, saving, loading, a hash
// and a copy. Rows keep their index for life, so a row number is an id.
//
// fields: [[name, width]] where width is how many numbers the field holds per row
// (1 for a plain number, 28 for a backpack's slots).

export function createTable(fields, capacity = 16) {
  const t = { fields: fields.map((f) => [f[0], f[1] ?? 1, f.length > 1]), cap: 0, count: 0, alive: null, cols: {} };
  resize(t, Math.max(1, capacity));
  return t;
}

function resize(t, cap) {
  const alive = new Uint8Array(cap);
  if (t.alive) alive.set(t.alive);
  t.alive = alive;
  for (const [name, w] of t.fields) {
    const col = new Int32Array(cap * w);
    if (t.cols[name]) col.set(t.cols[name]);
    t.cols[name] = col;
  }
  t.cap = cap;
}

// The lowest free row, so the same operations give the same rows whatever happened before
// a save and a load.
export function addRow(t) {
  let r = 0;
  while (r < t.count && t.alive[r]) r++;
  if (r >= t.cap) resize(t, t.cap * 2);
  t.alive[r] = 1;
  if (r >= t.count) t.count = r + 1;
  for (const [name, w] of t.fields) t.cols[name].fill(0, r * w, r * w + w);
  return r;
}

export function removeRow(t, r) {
  t.alive[r] = 0;
  for (const [name, w] of t.fields) t.cols[name].fill(0, r * w, r * w + w);
  while (t.count > 0 && !t.alive[t.count - 1]) t.count--;
}

export function* rows(t) {
  for (let r = 0; r < t.count; r++) if (t.alive[r]) yield r;
}

// Save: field names and one record per live row. A field that is all zeros in a row is
// left out, so a save holds only what differs from nothing.
export function saveTable(t) {
  const out = [];
  for (let r = 0; r < t.count; r++) {
    if (!t.alive[r]) continue;
    const rec = { row: r };
    for (const [name, w, arr] of t.fields) {
      const col = t.cols[name];
      if (!arr) { if (col[r]) rec[name] = col[r]; continue; }
      let last = -1;
      for (let i = 0; i < w; i++) if (col[r * w + i]) last = i;
      if (last >= 0) rec[name] = Array.from(col.subarray(r * w, r * w + last + 1));
    }
    out.push(rec);
  }
  return out;
}

// Load: unknown fields are an error the migrations should have dealt with.
export function loadTable(t, records) {
  for (const rec of records) {
    const r = rec.row;
    while (r >= t.cap) resize(t, t.cap * 2);
    t.alive[r] = 1;
    if (r >= t.count) t.count = r + 1;
    for (const key of Object.keys(rec)) {
      if (key === 'row') continue;
      const f = t.fields.find((f) => f[0] === key);
      if (!f) throw new Error(`save has a field this table does not: ${key}`);
      const [, w, arr] = f;
      const v = rec[key];
      if (!arr) t.cols[key][r] = v | 0;
      else for (let i = 0; i < Math.min(w, v.length); i++) t.cols[key][r * w + i] = v[i] | 0;
    }
  }
  return t;
}

export function copyTable(t) {
  const c = { fields: t.fields, cap: t.cap, count: t.count, alive: t.alive.slice(), cols: {} };
  for (const [name] of t.fields) c.cols[name] = t.cols[name].slice();
  return c;
}

// FNV-1a over every live row, its index and its numbers.
export function hashTable(t, h = 0x811c9dc5) {
  for (let r = 0; r < t.count; r++) {
    if (!t.alive[r]) continue;
    h = hashInt(h, r);
    for (const [name, w] of t.fields) {
      const col = t.cols[name];
      for (let i = r * w, e = i + w; i < e; i++) h = hashInt(h, col[i]);
    }
  }
  return h >>> 0;
}

export function hashInt(h, v) {
  for (let k = 0; k < 4; k++) {
    h ^= (v >>> (k * 8)) & 255;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function hashArray(h, arr) {
  for (let i = 0; i < arr.length; i++) h = hashInt(h, arr[i]);
  return h;
}

export function hashString(h, s) {
  for (let i = 0; i < s.length; i++) h = hashInt(h, s.charCodeAt(i));
  return h >>> 0;
}
