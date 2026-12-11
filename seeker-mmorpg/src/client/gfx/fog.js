import * as THREE from 'three';
import { createWrap } from './wrap.js';

// The fog: a layer with a top (land.md, "Fog is a layer with a top"). It lies thick in the
// valleys and over the warm water, thins as the land climbs, and is gone above FOG_TOP, so
// the road up to the Watch comes out of it at the fog top's cairn (1 045 m) onto a white sea
// with the peaks standing in it. The line is the land's own (content/land/plan.json,
// climate.fogTop), the same one the fog field, the fog pines and the Augur's fog line are
// made from; a test keeps the two equal.
//
// How much fog lies between the eye and a point is worked out in closed form, with no march:
// the fog's thickness is a function of height alone, so along a straight line its mean is the
// difference of its integral at the two ends over the difference in height. Banks drift
// through it, and in the fog nothing is seen past FOG_FAR. Above it, only a thin haze over
// many kilometres.
//
// Seen from the air (far-sight.md, "Fog for flying") the layer is two fogs. Most of it lies
// on the ground, a ground fog with its own top: as deep as the land's fog field says (fog.png),
// 6 m where the air is clear and 26 m in fog country, so from a ship the fog is a pale floor
// in the hollows with the crowns standing out of it, and over the fog pines a white floor with
// only the tallest crowns and the towers above. What is left of the layer is a thin haze. The
// ground fog needs the ground's height at each point: a small texture round the camera
// (createGroundFog). On foot it is the one layer as it always was; the two fogs come in, and
// the wall at FOG_FAR goes, over the first 30 m of climb.

export const FOG_TOP = 1000; // metres: no fog above (plan.json, climate.fogTop)
export const FOG_BASE = 150; // metres: the fog is at its thickest below this
const DENSITY = 0.016; // per metre, at its thickest (about 150 m of sight, with the drift)
const FAR = 380; // metres: in the fog, nothing is seen past this (land.md, "How big")
const HAZE = 1 / 16000; // per metre, the air above the fog: a peak 16 km off is two thirds gone
// aloft: the haze is thicker, so each ridge is paler than the one before it, even in clear air
const HAZE_AIR = 1 / 4500;
const THIN = 0.035; // aloft, what is left of the layer over the ground fog
const GROUND_FOG = [6, 26]; // metres: the ground fog's depth, clear air and fog country
const FOG_FIELD = [100, 225]; // fog.png values over which it goes from one to the other
const CLIMB = [2, 32]; // metres over the ground: the eye leaves the one layer for the two fogs
// flying (air, 0 to 1, eased in by the scene): whatever the height, the two fogs and no wall, and
// all of it thinner, so the pilot sees the land out to the horizon (a small craft low among the
// trunks too)
const AIR_THIN = 0.4; // the fog's thickness, flying, of what it is on foot

// The land's own line, when the content has it (scene.js): the fog and the giants follow it.
export function setFogTop(top) {
  FOG_U.uFogTop.value = top;
  FOG_U.uFogBase.value = Math.min(FOG_BASE, top * 0.5);
}

export const FOG_U = {
  uFogColor: { value: new THREE.Color(0x585e6d) },
  uFogLow: { value: new THREE.Color(0x3a3f4b) },
  uFogSea: { value: new THREE.Color(0x717888) }, // its top seen from above: paler, the white sea at dusk
  uFogDensity: { value: DENSITY },
  uFogBase: { value: FOG_BASE },
  uFogTop: { value: FOG_TOP },
  uFogFar: { value: FAR },
  uFogHaze: { value: HAZE },
  uFogThin: { value: 1 }, // 1 until there is a ground fog: the one layer
  uFogGround: { value: null }, // r: the ground's height (the water's top over water), g: the ground fog's depth
  uFogArea: { value: new THREE.Vector4(0, 0, 0, 1) }, // where uFogGround can be read (wrap.js, area)
  // x: the ground under the eye; y: the ground fog's depth there; z: how much the wall at
  // uFogFar holds; w: how far the eye has climbed into the two fogs, 0 on foot
  uFogEye: { value: new THREE.Vector4(0, 0, 1, 0) },
};

// Needs uTime, uCamPos and vnoise (materials.js, COMMON).
export const FOG_GLSL = /* glsl */ `
uniform vec3 uFogColor, uFogLow, uFogSea;
uniform float uFogDensity, uFogBase, uFogTop, uFogFar, uFogHaze, uFogThin;
uniform sampler2D uFogGround;
uniform vec4 uFogArea, uFogEye;

// a layer's thickness at height y, 0 to 1: whole below the base, falling away as a square to
// nothing at the top
float layerAt(float y, float base, float top) {
  float s = (top - clamp(y, base, top)) / (top - base);
  return y < base ? 1.0 : s * s;
}
// its integral from 0 to y
float layerUpTo(float y, float base, float top) {
  float S = top - base, s = (top - clamp(y, base, top)) / S;
  return min(y, base) + S / 3.0 * (1.0 - s * s * s);
}
float fogAt(float y) { return layerAt(y, uFogBase, uFogTop); }
float fogUpTo(float y) { return layerUpTo(y, uFogBase, uFogTop); }
// the mean thickness along the line from the eye to pos
float fogMean(vec3 pos) {
  float a = uCamPos.y, b = pos.y;
  return abs(b - a) < 0.5 ? fogAt(a) : (fogUpTo(b) - fogUpTo(a)) / (b - a);
}
// The ground under a point and the ground fog's depth there. Past the texture, the point is
// taken to be on the ground, in fog as deep as the eye's.
vec2 fogGroundAt(vec3 pos) {
  vec2 d = abs(pos.xz - uFogArea.xy);
  return max(d.x, d.y) < uFogArea.z ? texture2D(uFogGround, pos.xz / uFogArea.w).rg : vec2(pos.y, uFogEye.y);
}
// The ground fog's mean thickness along the line from the eye to pos: whole up to half its
// depth, then falling away to its top; deep fog is thicker too (0.4 of the layer's at 6 m,
// 1.3 times it at 26). Its height over the ground is taken to change evenly along the line, and
// its depth is the far end's, or, from inside it, half the eye's.
float groundMean(vec3 pos) {
  vec2 g = fogGroundAt(pos);
  float ha = max(uCamPos.y - uFogEye.x, 0.0), hb = max(pos.y - g.x, 0.0);
  float top = max(mix(g.y, uFogEye.y, 0.5 - 0.5 * smoothstep(0.0, 30.0, ha - uFogEye.y)), 1.0), base = top * 0.5;
  float thick = mix(0.4, 1.3, clamp((top - 6.0) / 20.0, 0.0, 1.0));
  return thick * (abs(hb - ha) < 0.5 ? layerAt(ha, base, top) : (layerUpTo(hb, base, top) - layerUpTo(ha, base, top)) / (hb - ha));
}
// How much fog stands between the eye and a point, 0 to 1.
float fogAmount(vec3 pos) {
  float dist = length(pos - uCamPos);
  float mean = fogMean(pos);
  // aloft the layer is a haze over the ground fog; on foot, the one layer
  float k = uFogEye.w > 0.0 ? mix(1.0, uFogThin + (1.0 - uFogThin) * groundMean(pos), uFogEye.w) : 1.0;
  vec2 q = pos.xz * 0.012 + uTime * vec2(0.018, 0.007);
  float drift = vnoise(q) * 0.65 + vnoise(q * 2.7 - uTime * 0.01) * 0.35;
  float f = 1.0 - exp(-dist * (uFogDensity * mean * k * (0.55 + drift * 0.9) + uFogHaze));
  // in the fog it is a wall: total before the end of the near land (for walkers)
  return max(f, smoothstep(uFogFar * 0.55, uFogFar, dist) * smoothstep(0.02, 0.2, mean) * uFogEye.z);
}
// The fog's colour: darker low down; and seen from above, its top, paler, in slow billows
// where the line from the eye goes down through it: the layer's top from over it, and the
// ground fog's from a ship.
vec3 fogColor(vec3 pos) {
  vec3 fc = mix(uFogColor, uFogLow, clamp(1.0 - pos.y * 0.04, 0.0, 1.0) * 0.5);
  vec3 d = pos - uCamPos;
  float down = d.y / max(length(d), 1.0);
  float floorK = uFogEye.w * smoothstep(-20.0, 15.0, uCamPos.y - uFogEye.x - uFogEye.y);
  if (floorK > 0.0) {
    vec2 q = pos.xz * 0.006 + uTime * vec2(0.01, 0.004);
    fc = mix(fc, uFogSea * (0.95 + 0.2 * vnoise(q)), floorK * smoothstep(0.0, -0.2, down) * 0.9);
  }
  float above = smoothstep(uFogTop - 200.0, uFogTop + 30.0, uCamPos.y);
  if (above <= 0.0) return fc;
  float t = d.y < -1.0 ? clamp((uFogTop - uCamPos.y) / d.y, 0.0, 1.0) : 1.0;
  vec2 q = (uCamPos.xz + d.xz * t) * 0.0025 + uTime * vec2(0.004, 0.0015);
  float billow = vnoise(q) * 0.6 + vnoise(q * 3.1) * 0.4;
  vec3 sea = uFogSea * (0.9 + 0.2 * billow);
  return mix(fc, sea, above * smoothstep(0.0, -0.08, down));
}
vec3 applyFog(vec3 col, vec3 pos) {
  return mix(col, fogColor(pos), fogAmount(pos));
}
`;

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The ground fog round the camera, from the land (map.land; null: a test map, the one layer
// only). ox, oy: the land tile of the map's (0, 0); M: metres in a tile. update(cam, ground)
// each frame, with the camera (metres) and the ground under it as the terrain has it.
export function createGroundFog({ land = null, ox = 0, oy = 0, M = 1.5 } = {}) {
  // the land's height (the water's top over the sea) and fog, blended between its cells
  const N = land?.N, T = land?.T;
  const clampN = (i) => (i < 0 ? 0 : i > N - 1 ? N - 1 : i);
  function fieldAt(xm, zm, out) {
    const u = (xm / M + ox) / T - 0.5, v = (zm / M + oy) / T - 0.5;
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const a = clampN(j) * N + clampN(i), b = clampN(j) * N + clampN(i + 1), c = clampN(j + 1) * N + clampN(i), d = clampN(j + 1) * N + clampN(i + 1);
    const w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv, H = land.height, F = land.fog;
    out[0] = Math.max(0, (H[a] * w0 + H[b] * w1 + H[c] * w2 + H[d] * w3) / 16 - 512);
    out[1] = GROUND_FOG[0] + (GROUND_FOG[1] - GROUND_FOG[0]) * smooth(FOG_FIELD[0], FOG_FIELD[1], F[a] * w0 + F[b] * w1 + F[c] * w2 + F[d] * w3);
    return out;
  }
  const wrap = land ? createWrap({ size: 256, step: 6, fill: fieldAt }) : null;
  if (wrap) {
    FOG_U.uFogGround.value = wrap.texture;
    FOG_U.uFogArea.value = wrap.area;
    FOG_U.uFogThin.value = THIN;
  }
  const here = [0, 0];
  function update(cam, ground, air = 0) {
    wrap?.update(cam.x, cam.z);
    if (land) fieldAt(cam.x, cam.z, here); else here[0] = here[1] = 0;
    const g = Math.max(ground, here[0]), up = cam.y - g, lift = Math.max(air, smooth(CLIMB[0], CLIMB[1], up));
    // the wall holds on foot, and for as long as the eye is deep in the ground fog (never flying)
    const wall = Math.max(1 - lift, smooth(0, 20, here[1] - up)) * (1 - air);
    FOG_U.uFogEye.value.set(g, here[1], wall, land ? lift : 0);
    FOG_U.uFogHaze.value = HAZE + (HAZE_AIR - HAZE) * lift;
    FOG_U.uFogDensity.value = DENSITY * (1 - (1 - AIR_THIN) * air);
  }
  return { update, fieldAt };
}
