# Building the strip: files and formats

Status: the working contract for building [strip.md](strip.md), written 2026-12-11. It
fixes the shapes of the files the parts hand each other, so they can be built side by side.
Where it disagrees with land.md on a detail of format, this file is the newer one.

## What is built now, and what is not

| Step in strip.md | Now | Why |
| --- | --- | --- |
| 1. The whole land and the atlas | Yes | Touches nothing else |
| 2. The new start with the horizon | Yes: a 512 x 512 window of the true land, the settlement as a stamp, the far mesh | |
| 3. Chunks on demand | Yes: the whole strip is the map (`src/sim/land/landmap.js`), made a chunk at a time; the scene draws by chunk at real height (`src/client/gfx/terrain.js`) | The nodes and creature homes are numbered from `content/land/world/strip.json` (`node tools/strip-index.mjs`) |
| 4. Roads, the scar, Ferry, Kiln, the Watch, growth, ranges | Yes, and all of it can be walked to from the landing | |
| "More to choose from" | **No** | Offers, not approved |

## Coordinates

- The land is 16 384 x 16 384 tiles. x east, y south. Tile (0, 0) is the north-west corner.
- A **cell** of the skeleton is 16 x 16 tiles: the skeleton is 1 024 x 1 024 cells.
- A **chunk** is 32 x 32 tiles, as now (`rules.chunk`).
- **The strip** is x 7 168 to 9 168, y 8 192 to 14 192 (2 000 x 6 000 tiles). The sea is at
  its south end, the Watch's pass at its north end. Its place is in `content/land/plan.json`.
- Every position in a land file is in whole land tiles, never in cells.

## Files we write (by hand, committed)

```
content/land/plan.json        seed, sizes, sea level, the strip, the window, the regions
content/land/sketch.txt       128 x 128 characters, one per 128 tiles (8 cells)
content/land/pins.json        the places of strip.md, by hand, and what is stamped on them
content/land/growth.json      strip.md's growth table, as rules
content/land/ranges.json      strip.md's creature table, as rules
content/places/<name>.map.txt stamps, with marks
```

## Files the tool makes (`node tools/land.mjs`, committed)

```
content/land/world/fields.json   the list of ground classes and regions, and how each field is scaled
content/land/world/height.png    16-bit grey, 1024 x 1024. metres = value / 16 - 512. Sea level is 0 m
content/land/world/ground.png    8-bit grey, 1024 x 1024. The ground class id (fields.json)
content/land/world/region.png    8-bit grey. The region id (fields.json). 0 is "not in a region"
content/land/world/wet.png       8-bit grey, 0 dry to 255 wet
content/land/world/heat.png      8-bit grey, 0 cold to 255 hot ground
content/land/world/fog.png       8-bit grey, 0 clear to 255 thickest
content/land/world/small/height.png  16-bit grey, 256 x 256 (one per 64 tiles), for the horizon
content/land/world/lines.json    rivers, roads, the scar: lines of points in tiles, with a width
content/land/world/sites.json    every pinned place, where it ended up, and its stamp
```

PNG files are plain greyscale, no colour profile, no gamma chunk, no interlace, read by our
own decoder (`src/sim/land/png.js`), so the browser cannot change a value.

### fields.json

```json
{
  "version": 1,
  "cell": 16,
  "size": 1024,
  "ground": ["deep sea", "sea", "sand", "tidal flat", "marsh", "moss", "fog pines", "open pines",
             "burn", "burn edge", "hot ground", "heather", "tree line", "scree", "snow", "rock",
             "river", "lake", "ash", "salt", "ice"],
  "regions": ["", "the warm shore", "the hot ground", "the climb"]
}
```

Ground ids are positions in that list and do not change once committed. New classes go at
the end. Region ids 1 to 3 are the strip's three regions; other regions of the whole land
follow.

### lines.json

```json
{
  "rivers": [{ "name": "the river", "w": 6, "pts": [[x, y], ...] }],
  "roads":  [{ "name": "the shore road", "rank": 2, "w": 3, "pts": [[x, y], ...] }],
  "scar":   { "w": 40, "pts": [[x, y], ...] },
  "hulls":  [{ "x": 0, "y": 0, "len": 150, "dir": 0 }]
}
```

Points are whole tiles. Width in tiles. Rank 1 to 5 as land.md (1 paved old road, 5 a trail).

### sites.json

```json
[{ "name": "settlement", "x": 8100, "y": 14000, "stamp": "settlement", "region": 1 }]
```

## Stamps

`content/places/<name>.map.txt`:

```
# comments start with a hash
@anchor 20 31               the stamp tile placed on the site's x, y
@mark start.olun 18 25      a named mark, in stamp tiles
@mark start.landing 20 31
---
the grid, one legend character per tile; _ keeps whatever the land has under it
```

A mark's land position is `site + (mark - anchor)`. Content names a mark, never numbers.
Every mark name is unique in the whole land.

## growth.json and ranges.json

One entry per row of strip.md's tables. Densities are "one tile in N" so that the chunk
function stays in whole numbers.

```json
{ "fogpine": { "char": "T", "regions": [1, 2], "ground": ["fog pines"], "every": 6,
               "every_thin": 40, "fog_min": 120, "h": [25, 35], "blocks": true, "round": 70 } }
```

```json
{ "marten": { "regions": [1], "ground": ["fog pines"], "per100": 2, "road": 15 } }
```

The exact keys are for the builder of those files to settle and write down at the top of
each file; the chunk function reads them.

## The chunk function and the window

- `src/sim/land/chunk.js`: `makeChunk(land, cx, cy)` returns one chunk's tiles: tile, prop,
  blocked, solid, round, node, in whole numbers only, from the fields (blended between
  cells), the lines, the stamps, and dice from (seed, cx, cy). The same input gives the
  same chunk, and a test fixes the hash of a few hundred sample chunks.
- `src/sim/land/window.js`: builds a map object of the same shape `parseMap` returns, for
  a rectangle of the land, plus `ox`, `oy` (its land origin) and `marks` (name to window
  x, y). `plan.json`'s `window` says which rectangle. The sim sees a plain map.
- Spawns in `npcs.json` may name a mark in place of x, y. Creatures come from
  `ranges.json` per chunk in the window.

## The client

- The horizon: `content/land/world/small/height.png` drawn as one coarse mesh past the fog.
  Things over a set size (mountains, big hull pieces, the beacon) show through the fog as
  pale shapes. This is the open "fog and giants" question in land.md, so it is one switch.
- Plants with no model yet are drawn as a plain stand-in of the right height.
