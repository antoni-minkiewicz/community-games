import * as THREE from 'three';
import { Builder, mat } from '../../build.js';
import { TAU, mixHex } from '../math.js';

// A ship's form: what is grown around its cabin. The cabin is the same capsule in every ship
// (hull.js), because the rooms are built inside it; what tells one ship from another at a
// distance is out here: orbs, husks, shards and rings, often held a hand's width off the hull
// on nothing at all, drifting a little.
//
// The design language (shared by every ship):
// - each carries a dark stone: a matte black orb with a thin ring of its light at its edge,
//   like an eclipse (kit.eclipse). The light shows through cracks and seams, not off panels;
// - parts float: wings, shards and halos stand clear of the hull and bob or turn slowly
//   (returned as `floats`, each its own geometry, moved by the Ship every frame);
// - a little asymmetry, so the ships look grown, not made.
//
// Each ship's file (forms/<id>.js) exports build(H, look, kit) and returns any of:
//   still:  a geometry fixed to the hull (a Builder's build())
//   floats: [{ geo, at: [x, y, z], bob: meters, rate: Hz, spin: rad/s, axis: 'x'|'y'|'z',
//             phase, swing: rad, tilt: rad, swingAxis, swingRate: Hz }] each drawn about its
//             own origin, placed at `at`, bobbing up and down by `bob`, turning about `axis`
//             at `spin`, and rocking about `swingAxis` by `swing` either side of `tilt` (a
//             wing's beat, a blade's ripple)
//   nav:    extra points for blinking nav lights
//   core:   false to leave out the old glowing core at the tail (and its housing), when the
//           form puts its own stone there
// Ship space: +z forward, +y up, the cabin floor at y = 0 (hull.js).

import * as skiff from './skiff.js';
import * as seed from './seed.js';
import * as heron from './heron.js';
import * as moth from './moth.js';
import * as kestrel from './kestrel.js';
import * as ark from './ark.js';
// the small craft, that fly under the trees (designs.js)
import * as samara from './samara.js';
import * as censer from './censer.js';
import * as scarab from './scarab.js';
import * as skate from './skate.js';
import * as needle from './needle.js';

const FORMS = { skiff, seed, heron, moth, kestrel, ark, samara, censer, scarab, skate, needle };

const v3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);

// The dark stone: a matte black orb (faceted, so the flat shading still reads its roundness),
// and a thin lit ring at its edge, facing `face` (a unit vector, the ring's axis; default:
// back, -z, so the ring shows from the chase camera). `glow` is the ring's light.
function eclipse(b, r, at, glow, opts = {}) {
  const face = new THREE.Vector3(...(opts.face || [0, 0, -1])).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), face);
  const e = new THREE.Euler().setFromQuaternion(q);
  const dark = opts.dark ?? 0x07070b;
  b.ico(r, opts.detail ?? 2, mat(at[0], at[1], at[2]), dark);
  // the corona: a thin bright ring just outside the limb, and a fainter wider one
  b.torus(r * 1.02, r * 0.045, 4, 36, mat(at[0], at[1], at[2], e.x, e.y, e.z), glow, opts.bright ?? 2.4);
  if (opts.halo !== false) b.torus(r * 1.12, r * 0.02, 3, 36, mat(at[0], at[1], at[2], e.x, e.y, e.z), mixHex(glow, dark, 0.35), 1.0);
  return b;
}

export const kit = { THREE, Builder, mat, TAU, mixHex, v3, eclipse };

// every extra part of a design's form: { still, floats, nav, core }
export function formParts(design, H) {
  const f = FORMS[design.id];
  const out = (f && f.build(H, design.look, kit)) || {};
  return { still: out.still || null, floats: out.floats || [], nav: out.nav || [], core: out.core !== false };
}
