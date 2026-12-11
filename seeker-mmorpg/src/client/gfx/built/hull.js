import * as THREE from 'three';
import { Builder } from '../build.js';
import { PAL } from '../palette.js';
import { addBuilt } from './index.js';

// The hull tiles: the shell of a ship that came down, standing in plates on the ash and in
// the shallows.
//
// The shell is one thin wall that runs through the middle of its tiles from neighbour to
// neighbour (ctx.tileAt): along a run, round a corner (cut across the tile), down a stair
// of tiles that touch only at their corners (a bow, a stern), and into a bulkhead where one
// meets the side. Where the deck is on one side only, the wall is the ship's side, and it
// bends outward as it rises, the way a hull does; a bulkhead between two decks stands
// straight. The outside is dark plating, laid in staggered plates of a shade each, a few
// of them gone, so the light comes through; the inside is darker still, with a frame at
// every tile. The top edge is torn: highest amidships (where most of the ship is about it),
// lower toward the sea, with a slow rise and fall along it, deep tears here and there, a
// jagged lip, and frames standing up past the plating like bones.
//
// Everything about a point (its height, its lean, how thick the wall is there) comes from
// where it is on the map and the tiles about it, never from the tile drawing it, so two
// tiles or two chunks that share an edge draw it the same and leave no seam. The wall
// stays within its tiles, give or take its lean: walking is still the tile grid.

const TH = 0.3; // the shell's thickness (m)
const LEAN = 0.6; // how far the ship's side bends out by the top (m)
const ROWS = 4; // rows of plates, foot to top
const SINK = 0.4; // how far the foot goes into the ground (m)
const RIB = 0.24, RIBW = 0.11; // a frame: how far it stands off the shell, and its half width (m)
const PER = 4; // columns a tile along the wall
// how the wall's tiles meet: the four sides, then the four corners
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const OPP = [2, 3, 0, 1, 6, 7, 4, 5];
// what the shell is made of
const PLATE = [PAL.stone1, PAL.stone1, PAL.stone1, PAL.stone1, PAL.tundra1, PAL.stone2];
const INNER = [PAL.stone0, PAL.stone0, PAL.stone1, PAL.tundra1];
const WEED = [PAL.moss2, PAL.tundra3, PAL.tundra2];
const FRAME = [PAL.stone2, PAL.stone2, PAL.stone3];
const EDGE = [PAL.stone2, PAL.stone1, PAL.tundra2];
const WET = { water: 1, shallows: 1, 'tidal flat': 0.5 };

const col = new THREE.Color();
const shade = (hex, s) => col.setHex(hex).multiplyScalar(s).getHex();
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const rot = (v) => [-v[1], v[0]]; // a quarter turn: the left of a way along the wall
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

addBuilt('hull', (list, ctx) => {
  const { tileAt, groundY, M, hash } = ctx;
  const H = ctx.height || 8;
  const isHull = (x, y) => tileAt(x, y) === 'hull';
  const isDeck = (x, z) => tileAt(Math.floor(x), Math.floor(z)) === 'deck';

  // ---------------------------------------------------------------- how high
  // Two fields over the map's tile corners, blended between them: how much sea is about
  // (the wall is torn low where it meets the water) and how much ship (deck and hull) is
  // about (it stands highest amidships, lower toward the ends).
  const fields = new Map();
  function fieldAt(i, j) {
    const k = i * 100003 + j;
    let f = fields.get(k);
    if (f) return f;
    let sea = 0, ship = 0;
    for (let y = j - 5; y < j + 5; y++) {
      for (let x = i - 5; x < i + 5; x++) {
        const t = tileAt(x, y);
        if (t === 'deck' || t === 'hull') ship++;
        if (x >= i - 4 && x < i + 4 && y >= j - 4 && y < j + 4) sea += WET[t] || 0;
      }
    }
    f = [Math.min(1, sea / 40), Math.max(0, Math.min(1, (ship / 100 - 0.2) / 0.3))];
    fields.set(k, f);
    return f;
  }
  function field(x, z) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
    const a = fieldAt(i, j), b = fieldAt(i + 1, j), c = fieldAt(i, j + 1), d = fieldAt(i + 1, j + 1);
    const lerp = (n) => (a[n] * (1 - u) + b[n] * u) * (1 - v) + (c[n] * (1 - u) + d[n] * u) * v;
    return [lerp(0), lerp(1)];
  }
  // a smooth noise, 0..1, from the hash at whole points
  function noise(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    let u = x - i, v = z - j;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  // the top of the shell over a point (in tiles), above the ground there (m)
  function topAt(x, z) {
    const [sea, ship] = field(x, z);
    let h = H * (0.45 + 0.55 * ship) * (1 - 0.9 * sea);
    h *= 0.7 + 0.45 * noise(x / 4 + 7, z / 4 - 3); // the slow rise and fall
    const tear = noise(x / 2.2 + 31, z / 2.2 - 17); // a deep tear
    if (tear > 0.68) h *= 1 - ((tear - 0.68) / 0.32) * 0.6;
    const qx = Math.round(x * 8), qz = Math.round(z * 8); // the jagged lip
    h += (hash(qx * 3 + 1, qz * 5 - 2) - 0.5) * 0.6;
    return Math.max(1.2, h);
  }
  const curve = (y) => { const f = Math.min(1, Math.max(0, y / H)); return 1 - (1 - f) * (1 - f); };

  // ---------------------------------------------------------------- how the tiles join
  // A tile joins each side neighbour that is hull, and a corner neighbour that is hull when
  // neither tile between them is (a stair of tiles meeting at their corners).
  function linksOf(x, y) {
    const out = [];
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = DIRS[k];
      if (!isHull(x + dx, y + dy)) continue;
      if (k >= 4 && (isHull(x + dx, y) || isHull(x, y + dy))) continue;
      out.push(k);
    }
    return out;
  }
  // A stretch of wall: which way it goes, which way it leans (m, a vector on the map), and
  // whether each side of it is inside the ship.
  function stretch(a, b) {
    const u = norm([b[0] - a[0], b[1] - a[1]]), n = rot(u);
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const inL = isDeck(mx + n[0] * 0.9, mz + n[1] * 0.9), inR = isDeck(mx - n[0] * 0.9, mz - n[1] * 0.9);
    const s = inL && !inR ? -LEAN : inR && !inL ? LEAN : 0; // out, away from the deck
    return { u, lean: [n[0] * s, n[1] * s], inL, inR };
  }

  // A tile's wall, as pieces: each a line of points (in tiles), each point one of
  //   edge   on the tile's side or corner, shared with the neighbour that way (k)
  //   bend   the tile's middle, where a piece turns or runs through
  //   end    a free end, capped
  //   foot   a bulkhead's end in the middle of the side it meets
  // and for each joined neighbour, the stretch that reaches its edge (how the neighbour
  // finds which way the wall comes in).
  const layouts = new Map();
  function layout(x, y) {
    const key = x * 100003 + y;
    let L = layouts.get(key);
    if (L) return L;
    const c = [x + 0.5, y + 0.5];
    const at = (k) => [c[0] + DIRS[k][0] * 0.5, c[1] + DIRS[k][1] * 0.5];
    const links = linksOf(x, y);
    const pieces = [];
    const line = (...pts) => { pieces.push(pts); return pts; };
    const edge = (k) => ({ p: at(k), kind: 'edge', k });
    const mid = (kind) => ({ p: c, kind });
    const free = (k) => ({ p: at(k), kind: 'end' });
    if (links.length === 0) {
      const k = hash(x + 5, y - 3) < 0.5 ? 0 : 1;
      line(free(OPP[k]), mid('bend'), free(k));
    } else if (links.length === 1) {
      const k = links[0];
      line(edge(k), mid('bend'), free(OPP[k]));
    } else if (links.length === 2) {
      const [a, b] = links;
      if (a < 4 && b < 4 && (a + b) % 2 === 1) line(edge(a), edge(b)); // a corner, cut across
      else line(edge(a), mid('bend'), edge(b));
    } else {
      let main = null;
      for (const a of links) if (!main && links.includes(OPP[a])) main = [a, OPP[a]];
      if (main) line(edge(main[0]), mid('bend'), edge(main[1]));
      for (const k of links) if (!main || !main.includes(k)) line(mid(main ? 'foot' : 'end'), edge(k));
    }
    // each piece's stretches, and the stretch at each edge
    const ends = new Map();
    const runs = pieces.map((pts) => {
      const st = [];
      for (let i = 0; i + 1 < pts.length; i++) st.push(stretch(pts[i].p, pts[i + 1].p));
      const first = pts[0], last = pts[pts.length - 1];
      if (first.kind === 'edge') ends.set(first.k, { u: [-st[0].u[0], -st[0].u[1]], lean: st[0].lean });
      if (last.kind === 'edge') ends.set(last.k, { u: st[st.length - 1].u, lean: st[st.length - 1].lean });
      return { pts, st };
    });
    L = { runs, ends, main: pieces.length && links.length >= 3 ? runs[0] : null };
    layouts.set(key, L);
    return L;
  }

  // A point's frame: the lean there (m) and the half thickness (m, toward the piece's left),
  // mitred where the wall turns, so neighbours meet.
  function frameAt(x, y, L, run, i) {
    const pt = run.pts[i], n = run.pts.length;
    const sIn = run.st[Math.max(0, i - 1)], sOut = run.st[Math.min(n - 2, i)];
    const t = norm([sIn.u[0] + sOut.u[0], sIn.u[1] + sOut.u[1]]); // the way along, here
    if (pt.kind === 'edge') {
      const own = L.ends.get(pt.k);
      const [dx, dy] = DIRS[pt.k];
      const other = layout(x + dx, y + dy).ends.get(OPP[pt.k]);
      if (other) {
        const D = norm([own.u[0] - other.u[0], own.u[1] - other.u[1]]); // through the edge
        const m = (TH / 2) / Math.max(0.5, Math.sqrt(Math.max(0, (1 - dot(own.u, other.u)) / 2))); // the same from both sides
        let T = rot(D);
        if (dot(T, rot(t)) < 0) T = [-T[0], -T[1]];
        return { t, lean: [(own.lean[0] + other.lean[0]) / 2, (own.lean[1] + other.lean[1]) / 2], T: [T[0] * m, T[1] * m] };
      }
    }
    if (pt.kind === 'bend') {
      const m = (TH / 2) / Math.max(0.5, dot(t, sIn.u));
      return { t, lean: [(sIn.lean[0] + sOut.lean[0]) / 2, (sIn.lean[1] + sOut.lean[1]) / 2], T: [rot(t)[0] * m, rot(t)[1] * m] };
    }
    let lean = sOut.lean;
    if (pt.kind === 'foot' && L.main) { // lean with the side it meets
      const ms = L.main.st;
      lean = [(ms[0].lean[0] + ms[1].lean[0]) / 2, (ms[0].lean[1] + ms[1].lean[1]) / 2];
    }
    return { t, lean, T: [rot(t)[0] * TH / 2, rot(t)[1] * TH / 2] };
  }

  // ---------------------------------------------------------------- drawing
  const b = new Builder();
  // a quad turned to face n (the builder keeps the side its corners turn toward you)
  function face(p, q, r, s, n, hex) {
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) b.quad(p, q, r, s, hex);
    else b.quad(p, s, r, q, hex);
  }
  // a column across the shell at a point: its rows, each the outside of the left face, the
  // middle, and the right face
  function column(p, fr) {
    const g = groundY(p[0], p[1]) - SINK;
    const top = g + SINK + topAt(p[0], p[1]);
    const rows = [];
    for (let r = 0; r <= ROWS; r++) {
      const y = g + ((top - g) * r) / ROWS;
      const k = curve(y - g);
      const cx = p[0] * M + fr.lean[0] * k, cz = p[1] * M + fr.lean[1] * k;
      rows.push({ y, c: [cx, y, cz], l: [cx + fr.T[0], y, cz + fr.T[1]], r: [cx - fr.T[0], y, cz - fr.T[1]] });
    }
    return { p, fr, g, top, rows };
  }
  const lerp2 = (a, c, s) => (s === 0 ? a : s === 1 ? c : [a[0] + (c[0] - a[0]) * s, a[1] + (c[1] - a[1]) * s]);

  function drawRun(x, y, L, run) {
    const { pts, st } = run;
    const frames = pts.map((_, i) => frameAt(x, y, L, run, i));
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i].p, c = pts[i + 1].p, fa = frames[i], fc = frames[i + 1], s = st[i];
      const n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) * PER));
      const cols = [];
      for (let j = 0; j <= n; j++) {
        const f = j / n;
        cols.push(column(lerp2(a, c, f), { lean: lerp2(fa.lean, fc.lean, f), T: lerp2(fa.T, fc.T, f), t: s.u }));
      }
      const left = rot(s.u);
      for (let j = 0; j < n; j++) {
        const A = cols[j], C = cols[j + 1];
        const qx = (A.p[0] + C.p[0]) / 2, qz = (A.p[1] + C.p[1]) / 2;
        const [sea] = field(qx, qz);
        for (let r = 0; r < ROWS; r++) {
          // plates a tile wide, each row laid half a plate over from the one below
          const plate = Math.floor(qx + qz + (r % 2) * 0.5);
          const ph = hash(plate * 7 + r * 13, Math.floor(qx - qz) * 3 + 11);
          if (r > 0 && r < ROWS - 1 && ph < 0.06) continue; // a plate gone
          const lit = 0.92 + 0.16 * hash(plate + 41, r * 5 - 7);
          const P0 = A.rows[r], P1 = C.rows[r], Q0 = A.rows[r + 1], Q1 = C.rows[r + 1];
          const tone = (inside) => (inside ? shade(pick(INNER, ph * 1.7 % 1), lit * 0.9)
            : r === 0 && sea > 0.15 ? shade(pick(WEED, ph), 0.75) : shade(pick(PLATE, ph), lit));
          face(P0.l, P1.l, Q1.l, Q0.l, [left[0], 0, left[1]], tone(s.inL));
          face(P0.r, P1.r, Q1.r, Q0.r, [-left[0], 0, -left[1]], tone(s.inR));
        }
        // the torn top
        const T0 = A.rows[ROWS], T1 = C.rows[ROWS];
        face(T0.l, T1.l, T1.r, T0.r, [0, 1, 0], pick(EDGE, hash(Math.round(qx * 8), Math.round(qz * 8) + 3)));
      }
      // a free end, capped
      for (const [end, j, way] of [[pts[i], 0, -1], [pts[i + 1], n, 1]]) {
        if (end.kind !== 'end' || (way < 0 ? i !== 0 : i + 1 !== pts.length - 1)) continue;
        const C = cols[j];
        const nn = [s.u[0] * way, 0, s.u[1] * way];
        for (let r = 0; r < ROWS; r++) face(C.rows[r].l, C.rows[r].r, C.rows[r + 1].r, C.rows[r + 1].l, nn, PAL.stone1);
      }
      // a frame at the far edge of each side-joined tile (its east and south: one tile draws it)
      for (const [end, j] of i === 0 ? [[pts[0], 0], [pts[1], n]] : [[pts[i + 1], n]]) {
        if (end.kind === 'edge' && (end.k === 0 || end.k === 1) && (s.inL || s.inR)) frame(cols[j], s.inL ? 1 : -1, s.u);
      }
    }
  }

  // A frame: a bar standing off the inside of the shell, the height of it and sometimes
  // more, where the plating has gone from it.
  function frame(C, side, u) {
    const { fr, rows } = C;
    const T = [fr.T[0] * side, fr.T[1] * side], tl = Math.hypot(T[0], T[1]) || 1;
    const o = [(T[0] / tl) * RIB, (T[1] / tl) * RIB], w = [u[0] * RIBW, u[1] * RIBW];
    const hx = Math.floor(C.p[0] * 2), hz = Math.floor(C.p[1] * 2);
    const extra = hash(hx + 17, hz - 23) < 0.13 ? 0.4 + 1.2 * hash(hz, hx + 5) : 0;
    const at = (y) => {
      const k = curve(y - C.g);
      const cx = C.p[0] * M + fr.lean[0] * k + T[0], cz = C.p[1] * M + fr.lean[1] * k + T[1];
      return { y, b: [cx, cz], f: [cx + o[0], cz + o[1]] };
    };
    const levels = rows.map((r) => at(r.y));
    if (extra) levels.push(at(C.top + extra));
    const tone = pick(FRAME, hash(hx, hz));
    const P = (q, d, s) => [q[0] + w[0] * s, d, q[1] + w[1] * s];
    const nIn = [o[0], 0, o[1]], nU = [u[0], 0, u[1]], nD = [-u[0], 0, -u[1]];
    for (let r = 0; r + 1 < levels.length; r++) {
      const A = levels[r], B = levels[r + 1];
      face(P(A.f, A.y, -1), P(A.f, A.y, 1), P(B.f, B.y, 1), P(B.f, B.y, -1), nIn, tone);
      face(P(A.b, A.y, 1), P(A.f, A.y, 1), P(B.f, B.y, 1), P(B.b, B.y, 1), nU, tone);
      face(P(A.b, A.y, -1), P(A.f, A.y, -1), P(B.f, B.y, -1), P(B.b, B.y, -1), nD, tone);
      if (r === levels.length - 2 && extra) face(P(A.b, A.y, -1), P(A.b, A.y, 1), P(B.b, B.y, 1), P(B.b, B.y, -1), [-o[0], 0, -o[1]], tone);
    }
    const E = levels[levels.length - 1];
    face(P(E.b, E.y, -1), P(E.b, E.y, 1), P(E.f, E.y, 1), P(E.f, E.y, -1), [0, 1, 0], tone);
  }

  for (const [x, y] of list) {
    const L = layout(x, y);
    for (const run of L.runs) drawRun(x, y, L, run);
  }
  if (b.empty) return null;
  return new THREE.Mesh(b.build(), ctx.material);
});
