import * as THREE from 'three';
import { Builder, mat, mul } from './build.js';
import { smoothNormals } from './seeker.js';

// A spirit's marks on its Seeker: what each class carries, so the eight can be told apart
// from across a clearing while the cloak stays the Seeker's gold (plans/art-style.md). The
// marks are dark kit from the Codex palette, and each spirit adds one small cold light of
// its own: the only colour a mark brings. Draft shapes; see plans/classes-lore.md.
//
// Each mark is built in the space of the rig group it follows (gfx/seeker.js): chest space
// has the shoulders at y 0.42 and the front at +z; head space is the cowl's; hips space is
// the waist at y 0.

const SUIT = 0x22272e, PLATE = 0x3a434d, PLATE_HI = 0x5d6b78, LINING = 0x4a4540;
const STONE = 0x59606b, STONE_HI = 0x7e8991, WOOD = 0x5e5246, CORD = 0x8a7d63, BONE = 0xc2c9c9;

// Each spirit's light. All cold, so the fire stays the one warm thing in view.
export const SPIRIT_LIGHT = {
  augur: 0xd6edf5,   // the Fog: pale, nearly white
  outrider: 0x8fd6b0, // the Pine: a cold green
  cantor: 0x7fd0d8,  // the Tide: sea under steam
  duelist: 0xc8d4f0, // the Wind: thin blue
  warden: 0x8fb4e8,  // the Stone: slate blue
  stoker: 0xe4ecef,  // the Vent: steam
  surgeon: 0x9fe3ec, // the sickbay: an old screen
  lancer: 0xb4a8f0,  // the gun's reckoner: a cold violet
};

const L = (id) => SPIRIT_LIGHT[id];

// id -> { chest(b), head(b), hips(b) }, each drawing into a Builder.
const MARKS = {
  // The Stone: two slabs of grey rock grown onto the shoulders, and a stone set in the chest.
  warden: {
    chest(b) {
      for (const s of [1, -1]) {
        b.box(0.26, 0.11, 0.26, mat(s * 0.23, 0.47, 0, 0, 0, s * -0.32), STONE);
        b.box(0.2, 0.07, 0.2, mat(s * 0.26, 0.53, 0, 0, 0.3, s * -0.32), STONE_HI);
        b.box(0.03, 0.03, 0.03, mat(s * 0.3, 0.57, 0.06), L('warden'), 1);
      }
      b.box(0.07, 0.07, 0.03, mat(0, 0.3, 0.12, 0, 0, Math.PI / 4), PLATE);
      b.box(0.03, 0.03, 0.02, mat(0, 0.3, 0.136, 0, 0, Math.PI / 4), L('warden'), 1);
    },
  },
  // The Tide: a hand bell on a cord at the hip, a sash over one shoulder, a pale bead in the sash.
  cantor: {
    chest(b) {
      for (let i = 0; i < 9; i++) {
        const t = i / 8, x = 0.17 - t * 0.32, y = 0.42 - t * 0.5;
        b.box(0.07, 0.075, 0.02, mat(x, y, 0.12 - Math.abs(t - 0.5) * 0.05, 0, 0, 0.62), LINING);
        b.box(0.07, 0.075, 0.02, mat(x, y, -0.13 + Math.abs(t - 0.5) * 0.05, 0, 0, 0.62), LINING);
      }
      b.box(0.035, 0.035, 0.03, mat(0.01, 0.17, 0.13), L('cantor'), 1);
    },
    hips(b) {
      b.cyl(0.006, 0.006, 0.16, 4, mat(-0.2, -0.02, 0.09), CORD);
      b.cone(0.08, 0.13, 7, mat(-0.2, -0.13, 0.09), PLATE_HI);
      b.box(0.03, 0.03, 0.03, mat(-0.2, -0.2, 0.09), L('cantor'), 1);
    },
  },
  // The gun's reckoner: a long barrel slung across the back, its reckoner box at the shoulder.
  lancer: {
    chest(b) {
      const sl = mat(0.05, 0.3, -0.22, 0, 0, 0.62);
      b.cyl(0.05, 0.05, 1.4, 7, sl, PLATE);
      b.box(0.025, 0.025, 0.025, mul(sl, mat(0, 0.71, 0)), L('lancer'), 1);
      b.cyl(0.075, 0.075, 0.3, 7, mul(sl, mat(0, -0.2, 0)), SUIT);
      b.box(0.12, 0.1, 0.08, mat(-0.2, 0.42, -0.14, 0, 0, 0.2), PLATE_HI);
      b.box(0.05, 0.02, 0.02, mat(-0.2, 0.43, -0.095, 0, 0, 0.2), L('lancer'), 1);
      for (const y of [0.1, 0.22, 0.34]) b.box(0.3, 0.025, 0.03, mat(0.02, y, 0.115, 0, 0, -0.62), SUIT);
    },
    head(b) {
      b.box(0.03, 0.012, 0.02, mat(0.04, 0.02, 0.15), L('lancer'), 1); // a second lens, for ranges
    },
  },
  // The Fog: a string of smoke-grey glass down the front, and a pale veil hung from the cowl.
  augur: {
    chest(b) {
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        b.ico(0.034, 0, mat(Math.sin(t * 3) * 0.04, 0.4 - t * 0.4, 0.16 + Math.sin(t * Math.PI) * 0.03), i % 2 ? L('augur') : STONE_HI, i % 2 ? 0.9 : 0);
      }
    },
    head(b) {
      for (const s of [1, -1]) {
        b.box(0.07, 0.42, 0.014, mat(s * 0.1, -0.16, 0.15, -0.1, s * 0.3, 0), BONE);
      }
      b.box(0.018, 0.018, 0.018, mat(0, 0.12, 0.13), L('augur'), 1);
    },
  },
  // The Pine: a short bow and a quiver on the back.
  outrider: {
    chest(b) {
      b.torus(0.42, 0.016, 4, 12, mat(0.05, 0.2, -0.18, 0, Math.PI / 2, 0.2), WOOD, 0, Math.PI * 0.85);
      b.cyl(0.05, 0.04, 0.42, 6, mat(-0.12, 0.26, -0.17, 0, 0, -0.3), LINING);
      for (const x of [-0.02, 0.02]) b.box(0.012, 0.08, 0.012, mat(-0.2 + x, 0.5, -0.17, 0, 0, -0.3), BONE);
      b.box(0.02, 0.02, 0.02, mat(-0.2, 0.55, -0.17), L('outrider'), 1);
    },
  },
  // The Wind: a slim blade at the hip, and wraps of thin cloth that cross the chest.
  duelist: {
    hips(b) {
      b.box(0.025, 0.75, 0.018, mat(0.2, -0.22, -0.02, 0.3, 0, 0.18), PLATE_HI);
      b.box(0.08, 0.02, 0.04, mat(0.16, 0.13, 0.08, 0.3, 0, 0.18), SUIT);
      b.box(0.016, 0.016, 0.016, mat(0.15, 0.17, 0.1), L('duelist'), 1);
    },
    chest(b) {
      for (const s of [1, -1]) for (let i = 0; i < 6; i++) {
        const t = i / 5;
        b.box(0.06, 0.04, 0.015, mat(s * (0.16 - t * 0.3), 0.4 - t * 0.32, 0.118, 0, 0, s * 0.75), PLATE);
      }
    },
  },
  // The Vent: a pressure tank on the back with a pipe over each shoulder.
  stoker: {
    chest(b) {
      b.cyl(0.1, 0.1, 0.36, 8, mat(0, 0.25, -0.2), PLATE);
      b.cyl(0.1, 0.06, 0.06, 8, mat(0, 0.46, -0.2), PLATE_HI);
      for (const s of [1, -1]) b.tube([[s * 0.06, 0.44, -0.22], [s * 0.15, 0.5, -0.08], [s * 0.15, 0.42, 0.08]].map((p) => new THREE.Vector3(...p)), 0.016, 5, SUIT);
      b.box(0.04, 0.04, 0.02, mat(0, 0.25, -0.305), L('stoker'), 1);
    },
  },
  // The sickbay: an instrument roll on the chest, a satchel, a loupe over one eye.
  surgeon: {
    chest(b) {
      b.box(0.2, 0.12, 0.02, mat(0.0, 0.3, 0.12), LINING);
      for (let i = 0; i < 5; i++) b.box(0.012, 0.1, 0.01, mat(-0.07 + i * 0.035, 0.31, 0.132), i === 2 ? L('surgeon') : BONE, i === 2 ? 0.8 : 0);
    },
    hips(b) {
      b.box(0.16, 0.14, 0.08, mat(0.18, -0.08, 0.02, 0, 0.4, 0), LINING);
    },
    head(b) {
      b.cyl(0.024, 0.024, 0.02, 7, mat(-0.036, 0.016, 0.15, Math.PI / 2, 0, 0), PLATE);
      b.box(0.018, 0.018, 0.012, mat(-0.036, 0.016, 0.162), L('surgeon'), 1);
    },
  },
};

const cache = new Map();
function part(id, where) {
  const key = id + '/' + where;
  if (!cache.has(key)) {
    const f = MARKS[id]?.[where];
    let g = null;
    if (f) { const b = new Builder(); f(b); g = b.build(); smoothNormals(g); }
    cache.set(key, g);
  }
  return cache.get(key);
}

// Put a class's marks on a rig (and take off the last class's). cls: a class id, or null.
export function markFigure(rig, cls) {
  for (const m of rig.marks || []) m.parent?.remove(m);
  rig.marks = [];
  if (!cls) return;
  for (const [where, group] of [['chest', rig.chest], ['head', rig.head], ['hips', rig.hips]]) {
    const g = part(cls, where);
    if (!g) continue;
    const m = new THREE.Mesh(g, rig.material);
    group.add(m);
    rig.marks.push(m);
  }
}

// A wrap: a plain scarf at the throat, under the cowl, in the Codex's neutral cloth.
const WRAPS = { felt: [0x7e8991, 0x5a636b], wool: [0x8a8578, 0x716d63], oilskin: [0x2f3a38, 0x263030] };
function wrapShape(id) {
  const key = 'wrap/' + id;
  if (!cache.has(key)) {
    const c = WRAPS[id];
    let g = null;
    if (c) {
      const b = new Builder();
      b.torus(0.13, 0.04, 5, 10, mat(0, 0.43, 0.01, Math.PI / 2 - 0.15, 0, 0), c[0]);
      b.box(0.08, 0.22, 0.03, mat(0.05, 0.3, 0.13, -0.12, 0, 0.12), c[1]);
      b.box(0.07, 0.16, 0.03, mat(-0.02, 0.33, 0.135, -0.1, 0, -0.1), c[0]);
      g = b.build(); smoothNormals(g);
    }
    cache.set(key, g);
  }
  return cache.get(key);
}
export function wrapFigure(rig, id) {
  rig.wrapMesh?.parent?.remove(rig.wrapMesh);
  rig.wrapMesh = null;
  const g = id && wrapShape(id);
  if (!g) return;
  rig.wrapMesh = new THREE.Mesh(g, rig.material);
  rig.chest.add(rig.wrapMesh);
}
