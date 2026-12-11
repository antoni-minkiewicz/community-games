import * as THREE from 'three';
import { createWrap } from './wrap.js';

// The crowns round the camera, for their shadows (far-sight.md, "Trees throw shadows on open
// ground"; living-land.md, engine 2): a texture wrapping round the camera, one texel a tile,
// holding how high the crowns stand over that tile (r, metres over the ground) and the
// ground's height there (g). A crown is taken as a cone as wide as the tree is drawn, so a
// tree's texels make a round shape, highest at the trunk. The ground's shader looks a few
// steps towards the sun and is in shade where a crown is in the way: a lone tree is a dot and
// a long stroke, and the floor of a wood is dark.
//
//   const c = createCanopy({ terrain, M })   terrain: gfx/terrain.js (treeOn, groundY)
//   c.update(cam)                            each frame, the camera in metres
// CANOPY_U and CANOPY_GLSL go into a material that wants shadeAt(pos): 0 in the sun, 1 in shade.

const SIZE = 256; // texels each way, one a tile: 384 m across, shadows to about 165 m
const REACH = 3; // tiles: how far from its trunk a crown is looked for
const CROWN = 0.27; // a crown's radius, for its height and width (trees.js: the spruce's lowest tier)

export const CANOPY_U = {
  uCanopy: { value: null },
  uCanopyArea: { value: new THREE.Vector4(0, 0, 0, 1) }, // where uCanopy can be read (wrap.js, area)
};

// Needs uSunDir (materials.js, COMMON).
export const CANOPY_GLSL = /* glsl */ `
uniform sampler2D uCanopy;
uniform vec4 uCanopyArea;
// How much a point is in the shade of the crowns towards the sun, 0 to 1: steps along the
// line to the sun, further apart as they go, and a shadow paler the longer it is.
float shadeAt(vec3 pos) {
  if (uCanopyArea.z <= 0.0) return 0.0;
  vec2 sun = normalize(uSunDir.xz);
  float rise = uSunDir.y / length(uSunDir.xz), shade = 0.0;
  for (int i = 1; i <= 24; i++) {
    float d = float(i) * 1.5 * (1.0 + float(i) / 48.0);
    vec2 q = pos.xz + sun * d, o = abs(q - uCanopyArea.xy);
    if (max(o.x, o.y) > uCanopyArea.z) break;
    vec2 c = texture2D(uCanopy, q / uCanopyArea.w).rg;
    // the line is taken as thick as it climbs between two steps, so a crown is never missed
    // between them
    float over = c.g + c.r - (pos.y + d * rise) + (1.5 + float(i) / 16.0) * rise;
    shade = max(shade, smoothstep(0.0, 1.5, over) * step(0.5, c.r) * (1.0 - d / 55.0));
  }
  // gone by the edge of what the texture holds
  return shade * (1.0 - smoothstep(uCanopyArea.z * 0.7, uCanopyArea.z, length(pos.xz - uCanopyArea.xy)));
}
`;

export function createCanopy({ terrain, M = 1.5 }) {
  // each tile's tree, kept round the camera as the texture is: its height and crown radius (m)
  const C = SIZE * 2, mask = C - 1;
  const keyX = new Int32Array(C * C).fill(-1e9), keyZ = new Int32Array(C * C), ht = new Float32Array(C * C), rad = new Float32Array(C * C);
  function treeAt(x, z) {
    const k = (z & mask) * C + (x & mask);
    if (keyX[k] !== x || keyZ[k] !== z) {
      const t = terrain.treeOn(x, z);
      keyX[k] = x; keyZ[k] = z;
      ht[k] = t ? t.ht - t.sink : 0;
      rad[k] = t ? CROWN * t.ht * t.wd : 0;
    }
    return k;
  }
  // the tiles round a tile, and how far each is from it (metres)
  const near = [];
  for (let dz = -REACH; dz <= REACH; dz++) for (let dx = -REACH; dx <= REACH; dx++) near.push(dx, dz, Math.hypot(dx, dz) * M);
  function fill(xm, zm, out) {
    const tx = Math.floor(xm / M), tz = Math.floor(zm / M);
    let top = 0;
    for (let i = 0; i < near.length; i += 3) {
      const k = treeAt(tx + near[i], tz + near[i + 1]), d = near[i + 2];
      if (ht[k] && d < rad[k]) top = Math.max(top, ht[k] * (1 - d / rad[k]));
    }
    out[0] = top;
    out[1] = terrain.groundY(tx + 0.5, tz + 0.5);
  }
  const wrap = createWrap({ size: SIZE, step: M, fill });
  CANOPY_U.uCanopy.value = wrap.texture;
  CANOPY_U.uCanopyArea.value = wrap.area;
  return { update: (cam) => wrap.update(cam.x, cam.z) };
}
