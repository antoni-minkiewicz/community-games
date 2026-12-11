// The colours, by the names the content uses. From the palette the other games here share.
export const PAL = {
  moss2: 0x49573d, moss3: 0x61554c, moss4: 0x796e58, moss5: 0x6a7972, moss6: 0x779051, moss7: 0x8ca893,
  shell1: 0x465b7d, shell2: 0x627594, shell3: 0x7b92a9, shell4: 0x97acb0, shell5: 0xc2c9c9,
  snow1: 0x758399, snow2: 0x94a6b1, snow3: 0xc4ced4, snow4: 0xedf0f1,
  stone0: 0x181c20, stone1: 0x20242a, stone2: 0x353e50, stone3: 0x4f5d73, stone4: 0x667389, stone5: 0x94a6b1,
  tundra1: 0x2a2f32, tundra2: 0x353e50, tundra3: 0x3e545b, tundra4: 0x4f7368, tundra5: 0x557c70, tundra6: 0x8ca893,
  ember: 0xd9673a, berry: 0x8fb4e8, sky: 0x9fb2c2,
};

// The letters used in the 8 x 8 item pictures in items.json.
export const ICON = { m: PAL.moss6, b: PAL.shell1, g: PAL.berry, w: PAL.snow4, p: PAL.snow2, d: PAL.stone4, o: PAL.shell4 };

export const css = (hex) => '#' + hex.toString(16).padStart(6, '0');
