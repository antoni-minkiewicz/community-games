import * as THREE from 'three';
import { Builder } from '../build.js';
import { PAL } from '../palette.js';
import { addBuilt } from './index.js';

// The wall tiles: stone walls laid by hand, the houses and yards of the empty towns.
//
// A wall runs through the middle of its tiles, thinner than a tile, and joins the walls
// beside it (ctx.tileAt), so a straight run is one wall, a corner turns, and a block of
// wall two tiles thick is one filled mass. Each tile is drawn as four quarters about its
// middle; a quarter's shape comes from its two side neighbours and the one on the diagonal
// between them:
//   none  the end of a run, or the outside of a corner: a post, its corner cut off
//   along  an arm out to the tile's edge, on one side or the other
//   inner  both arms, the corner between them open: the inside of a turn
//   full  both arms and the diagonal: filled to the corner (a solid mass)
// The quarter's open edge is drawn as courses one above another, wider at the foot (a
// footing, a ledge, rough courses leaning in, a coping over the top), its foot sunk into
// the ground. The top follows a slow wobble along the wall and is lower here and there
// where stones have fallen; a run that stops slopes down to its end.
//
// Everything about a point (how high, how it is pushed about) is taken from where it is on
// the map, not from the tile drawing it, so two tiles (or two chunks) that share an edge
// draw it the same and leave no seam. No part goes past its own tile: walking is still the
// tile grid.

const SINK = 0.4; // how far the foot goes into the ground (m)
const FOOT = 0.3; // the footing course above the ground (m)
const CAP = 0.3; // the coping's depth (m)
// The rings of the wall's side, from the foot up: how far each is from the wall's middle
// (m), and where it sits. 'g' rings sit by the ground, 'c' rings at a share of the body
// between footing and coping, 't' rings below the top. wob: how far it is pushed about.
const RINGS = [
  { r: 0.53, at: 'g', y: -SINK, wob: 0.03 },
  { r: 0.51, at: 'g', y: FOOT, wob: 0.03 },
  { r: 0.46, at: 'g', y: FOOT, wob: 0.02 },
  { r: 0.44, at: 'c', y: 0.26, wob: 0.04, rise: 0.12 },
  { r: 0.415, at: 'c', y: 0.51, wob: 0.04, rise: 0.12 },
  { r: 0.39, at: 'c', y: 0.76, wob: 0.04, rise: 0.12 },
  { r: 0.37, at: 't', y: -CAP, wob: 0.015 },
  { r: 0.435, at: 't', y: -CAP, wob: 0.015 },
  { r: 0.43, at: 't', y: -0.07, wob: 0.015 },
  { r: 0.38, at: 't', y: 0, wob: 0.015 },
];
const TOP = RINGS.length - 1;
// what each band (between ring i and i + 1) is made of
const FOOTING = [PAL.stone1, PAL.tundra1, PAL.stone1, PAL.moss2];
const LEDGE = [PAL.stone2, PAL.tundra2];
const COURSE = [PAL.stone2, PAL.stone2, PAL.stone3, PAL.tundra2, PAL.stone2, PAL.tundra3];
const UNDER = [PAL.stone1];
const COPE = [PAL.stone3, PAL.stone3, PAL.stone4];
const BEVEL = [PAL.stone4, PAL.stone3];
const BANDS = [FOOTING, LEDGE, COURSE, COURSE, COURSE, COURSE, UNDER, COPE, BEVEL];
const CROWN = [PAL.stone4, PAL.stone3, PAL.stone4, PAL.moss2, PAL.tundra3];

const col = new THREE.Color(), tint = new THREE.Color();

addBuilt('wall', (list, ctx) => {
  const { tileAt, groundY, M, hash } = ctx;
  const H = M / 2;
  const isWall = (x, y) => tileAt(x, y) === 'wall';
  tint.setHex(ctx.colour || PAL.stone2);

  // a stable number for a point (in tiles) and a salt
  const key = (X) => Math.round(X * 480);
  const rnd = (X, Z, salt) => hash(key(X) + salt * 7919, key(Z) - salt * 104729);
  // slow value noise over the map, in tiles
  const fade = (t) => t * t * (3 - 2 * t);
  function noise(X, Z, salt) {
    const i = Math.floor(X), j = Math.floor(Z), u = fade(X - i), v = fade(Z - j);
    const a = hash(i + salt, j), b = hash(i + 1 + salt, j), c = hash(i + salt, j + 1), d = hash(i + 1 + salt, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // how high the wall stands at a point: a slow wobble, and lower where it has fallen
  function standing(X, Z) {
    let h = ctx.height * (0.9 + 0.16 * noise(X / 2.7, Z / 2.7, 31));
    const fall = noise(X / 5.3, Z / 5.3, 977);
    if (fall < 0.3) h *= 1 - ((0.3 - fall) / 0.3) * 0.45;
    return h + (rnd(X, Z, 5) - 0.5) * 0.14;
  }

  const b = new Builder();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Nv = new THREE.Vector3(), Want = new THREE.Vector3();
  // a triangle turned to face `want`
  function tri(p, q, s, colour, want) {
    A.fromArray(q).sub(B.fromArray(p));
    C.fromArray(s).sub(B);
    Nv.crossVectors(A, C);
    if (Nv.dot(want) < 0) b.tri(p, s, q, colour); else b.tri(p, q, s, colour);
  }
  function pick(list, n, shade) {
    col.setHex(list[Math.floor(n * list.length) % list.length]).lerp(tint, 0.3).multiplyScalar(shade);
    return col.getHex();
  }

  for (const [x, y] of list) {
    const has = (dx, dy) => isWall(x + dx, y + dy);
    const nbr = [has(1, 0), has(0, 1), has(-1, 0), has(0, -1)];
    const count = nbr[0] + nbr[1] + nbr[2] + nbr[3];
    // the end of a run slopes down toward its open end (dx, dy: away from its one neighbour)
    let endX = 0, endY = 0;
    if (count === 1) { endX = nbr[2] - nbr[0]; endY = nbr[3] - nbr[1]; }
    const drop = (lx, lz) => {
      if (!count) return 0.35;
      if (!endX && !endY) return 0;
      return Math.max(0, Math.min(1, (lx * endX + lz * endY) / 0.45)) * 0.7;
    };

    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const a = has(sx, 0), bb = has(0, sz), d = has(sx, sz);
      // the quarter's open edge at a distance r from the middle, in (u, v): u along x * sx,
      // v along z * sz, from the tile's middle; anticlockwise, the wall on its left
      const edge = (r) => {
        const c = r * 0.42;
        if (!a && !bb) return [[r, 0], [r, r - c], [r - c, r], [0, r]];
        if (a && !bb) return [[H, r], [0, r]];
        if (!a && bb) return [[r, 0], [r, H]];
        if (!d) return [[H, r], [r, r], [r, H]];
        return [];
      };
      const toX = (u) => x + 0.5 + (sx * u) / M, toZ = (v) => y + 0.5 + (sz * v) / M;
      // a point at the top, where it is not on the open edge (the middle, an arm's end)
      const crownAt = (u, v) => {
        const X = toX(u), Z = toZ(v);
        return [X * M, groundY(X, Z) + standing(X, Z) - drop(sx * u, sz * v), Z * M];
      };

      const cols = edge(RINGS[TOP].r);
      const rings = RINGS.map((g) => edge(g.r));
      // each point of the edge is a column up the wall, known by where it is at the top
      const pts = rings.map((ring, k) => ring.map(([u, v], j) => {
        const g = RINGS[k], [cu, cv] = cols[j];
        const X = toX(cu), Z = toZ(cv), lx = sx * cu, lz = sz * cv;
        const px = toX(u), pz = toZ(v);
        const ground = groundY(X, Z);
        const top = ground + standing(X, Z) - drop(lx, lz);
        let yy;
        if (g.at === 'g') yy = (k === 0 ? Math.min(ground, groundY(px, pz)) : ground) + g.y;
        else if (g.at === 't') yy = top + g.y;
        else {
          const lo = ground + FOOT, hi = Math.max(lo + 0.3, top - CAP);
          yy = lo + (hi - lo) * g.y + (rnd(X, Z, 11 + k) - 0.5) * g.rise;
        }
        // pushed about a little, the same wherever this point is drawn from, but never off
        // the tile's edge
        const wx = u === H ? 0 : (rnd(X, Z, 21 + k) - 0.5) * 2 * g.wob;
        const wz = v === H ? 0 : (rnd(X, Z, 41 + k) - 0.5) * 2 * g.wob;
        return [px * M + wx, yy, pz * M + wz];
      }));

      // the side: a band of faces between each ring and the next
      for (let j = 0; j + 1 < cols.length; j++) {
        const [u0, v0] = cols[j], [u1, v1] = cols[j + 1];
        const ox = sx * (v1 - v0), oz = sz * -(u1 - u0); // outward, in the world
        const mx = toX((u0 + u1) / 2), mz = toZ((v0 + v1) / 2);
        let n = 0, shade = 1;
        for (let k = 0; k < TOP; k++) {
          const dr = RINGS[k + 1].r - RINGS[k].r;
          const dy = Math.max(0, (RINGS[k + 1].at === RINGS[k].at ? RINGS[k + 1].y - RINGS[k].y : 1));
          Want.set(ox * dy, -dr * 2, oz * dy);
          // a new stone, or now and then the one below going on up (so the joints do not
          // line up in a grid)
          if (!(BANDS[k] === COURSE && BANDS[k - 1] === COURSE && rnd(mx, mz, 141 + k) < 0.35)) {
            n = rnd(mx, mz, 61 + k); shade = 0.88 + 0.2 * rnd(mx, mz, 81 + k);
          }
          const c = pick(BANDS[k], n, shade);
          const p = pts[k][j], q = pts[k][j + 1], s = pts[k + 1][j + 1], t = pts[k + 1][j];
          tri(p, q, s, c, Want);
          tri(p, s, t, c, Want);
        }
      }

      // the top, fanned from the tile's middle
      const top = [crownAt(0, 0)];
      if (a) top.push(crownAt(H, 0));
      if (a && bb && d) top.push(crownAt(H, H));
      else for (const p of pts[TOP]) top.push(p);
      if (bb) top.push(crownAt(0, H));
      const c = pick(CROWN, rnd(toX(H / 2), toZ(H / 2), 101), 0.86 + 0.24 * rnd(toX(H / 2), toZ(H / 2), 103));
      Want.set(0, 1, 0);
      for (let j = 1; j + 1 < top.length; j++) tri(top[0], top[j], top[j + 1], c, Want);
    }
  }

  if (b.empty) return null;
  return new THREE.Mesh(b.build(), ctx.material);
});
