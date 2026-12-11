import * as THREE from 'three';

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

export const FOG_TOP = 1000; // metres: no fog above (plan.json, climate.fogTop)
export const FOG_BASE = 150; // metres: the fog is at its thickest below this
const DENSITY = 0.024; // per metre, at its thickest (about 100 m of sight, with the drift)
const FAR = 380; // metres: in the fog, nothing is seen past this (land.md, "How big")
const HAZE = 1 / 16000; // per metre, the air above the fog: a peak 16 km off is two thirds gone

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
};

// Needs uTime, uCamPos and vnoise (materials.js, COMMON).
export const FOG_GLSL = /* glsl */ `
uniform vec3 uFogColor, uFogLow, uFogSea;
uniform float uFogDensity, uFogBase, uFogTop, uFogFar, uFogHaze;

// the fog's thickness at height y, 0 to 1: whole below the base, falling away as a square
// to nothing at the top
float fogAt(float y) {
  float s = (uFogTop - clamp(y, uFogBase, uFogTop)) / (uFogTop - uFogBase);
  return y < uFogBase ? 1.0 : s * s;
}
// its integral from 0 to y
float fogUpTo(float y) {
  float S = uFogTop - uFogBase, s = (uFogTop - clamp(y, uFogBase, uFogTop)) / S;
  return min(y, uFogBase) + S / 3.0 * (1.0 - s * s * s);
}
// the mean thickness along the line from the eye to pos
float fogMean(vec3 pos) {
  float a = uCamPos.y, b = pos.y;
  return abs(b - a) < 0.5 ? fogAt(a) : (fogUpTo(b) - fogUpTo(a)) / (b - a);
}
// How much fog stands between the eye and a point, 0 to 1.
float fogAmount(vec3 pos) {
  float dist = length(pos - uCamPos);
  float mean = fogMean(pos);
  vec2 q = pos.xz * 0.012 + uTime * vec2(0.018, 0.007);
  float drift = vnoise(q) * 0.65 + vnoise(q * 2.7 - uTime * 0.01) * 0.35;
  float f = 1.0 - exp(-dist * (uFogDensity * mean * (0.55 + drift * 0.9) + uFogHaze));
  // in the fog it is a wall: total before the end of the near land
  return max(f, smoothstep(uFogFar * 0.55, uFogFar, dist) * smoothstep(0.02, 0.2, mean));
}
// The fog's colour: darker low down; and seen from above, its top, paler, in slow billows
// where the line from the eye goes down through it.
vec3 fogColor(vec3 pos) {
  vec3 fc = mix(uFogColor, uFogLow, clamp(1.0 - pos.y * 0.04, 0.0, 1.0) * 0.5);
  float above = smoothstep(uFogTop - 200.0, uFogTop + 30.0, uCamPos.y);
  if (above <= 0.0) return fc;
  vec3 d = pos - uCamPos;
  float t = d.y < -1.0 ? clamp((uFogTop - uCamPos.y) / d.y, 0.0, 1.0) : 1.0;
  vec2 q = (uCamPos.xz + d.xz * t) * 0.0025 + uTime * vec2(0.004, 0.0015);
  float billow = vnoise(q) * 0.6 + vnoise(q * 3.1) * 0.4;
  vec3 sea = uFogSea * (0.9 + 0.2 * billow);
  return mix(fc, sea, above * smoothstep(0.0, -0.08, d.y / max(length(d), 1.0)));
}
vec3 applyFog(vec3 col, vec3 pos) {
  return mix(col, fogColor(pos), fogAmount(pos));
}
`;
