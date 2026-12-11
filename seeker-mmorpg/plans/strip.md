# The first strip: from the sea to the pass

Status: a spec for review, written on 2026-12-11. Nothing built, nothing measured. It
narrows [land.md](land.md) to the first part we build. Where the two disagree, this file
is the newer one. Names of people, creatures and plants here are proposals until approved.

## What this is

About a tenth of the land, built as one long strip and not as a square around the start.
You begin in fog by the water with pale mountains over you, walk towards them for half an
hour, and come out above a white sea of fog with the whole land below.

The spec has three parts, built by different hands:

| Part | Who builds it | What this file gives them |
| --- | --- | --- |
| The land: ground, water, roads, places | This branch (`map`) | Everything below up to "The cast" |
| The cast: people, creatures, spirits | Another system, with stage-2, which owns `npcs.json` | A table per region, and the marks to stand them on |
| The growth: trees and plants | The land places them. Another system makes how each kind looks | A table per region, with sizes |

## Decided with the user

- The strip, with the things left out below.
- The cast and growth are written as prose tables. The other system turns them into
  content and models.
- The land decides where each plant stands, by rule. The other system only makes the look.
- Danger rises with the land. The road is always the safer way.
- Almost empty: about 14 people on the whole strip. Spirits and creatures carry the world.

## The strip

2 000 tiles wide and 6 000 long (3 km by 9 km), south to north. Three regions of about
2 000 x 2 000 each. A Seeker walks 3 tiles a second, so the straight line is 33 minutes
and the road is more.

| | Region | From the start, by road | What is there |
| --- | --- | --- | --- |
| 1 | The warm shore | 0 to 12 minutes | The settlement on its bay, the wreck, Ferry, the river mouth, fog pines |
| 2 | The hot ground | 12 to 28 minutes | The river valley, the scar beside it with hull pieces, the burn, Kiln at the head of the valley |
| 3 | The climb | 28 to 45 minutes | The tree line, scree, the top of the fog, snow, the Watch in the pass |

Changed from land.md: Kiln was three to four minutes from the start. It is now about
twenty, at the top of region 2, so that there is a town to walk to. Ferry stays two to
three minutes away.

**The edges.** South is the sea. East and west the fog thickens over about 200 tiles until
a line tells you to turn back. North, the Watch's far gate is shut. Everything past the
edges is seen and not walked.

**The whole land still exists** as a coarse shape (stage A of land.md). The horizon is
drawn from it. Only the strip has tiles.

## What is built, in order

1. **The shape of the whole land and the atlas page.** As stage A. We pick the seed here.
   The strip's place on the land is drawn on the atlas.
2. **The new start with the horizon behind it.** As stage B: the settlement as a stamp
   with named marks, a 512 x 512 window, the far mesh. The first thing you can play.
3. **Chunks on demand, limited to the strip.** `src/sim/map.js` keeps chunks made near
   movers and drops the least recently used. `scene.js` draws by chunk with real height.
   Tiles are never held whole: by the earlier reading of the map code the strip would be
   about 170 MB in memory if they were.
4. **Roads, the scar, Ferry, Kiln, the Watch, cairns in the fog.** Then the growth table,
   and the marks and ranges the cast stands on.

Needs, as in land.md: the marks agreed with stage-2 before step 2, and opening-gameplay's
`scene.js` work merged before step 3.

## Left out for now

- Roads made by simulated traffic. Roads are the cheapest path between about a dozen
  places pinned by hand, with the rules for slope and joining kept.
- The old machine roads. Only the scar and the hull pieces go in.
- Grown towns. Ferry, Kiln and the Watch are hand-drawn stamps. Villages are clusters of
  huts, and on this strip they are abandoned.
- The walk test, the map screen and boats. Ferry's boat is drawn up on the quay.
- Long-distance way-finding. Creatures and people stay near where they live.

## Places and marks

The land pins these places and gives each named marks. Content refers to a mark by name
and never to numbers. A stamp may add more marks; these are the ones promised.

| Place | Region | What it is | Marks |
| --- | --- | --- | --- |
| The settlement | 1 | Five people on a bay, beside the wreck. As now, moved to the water | `start.olun` `start.ise` `start.maro` `start.fen` `start.tam` `start.landing` `start.fire` |
| The wreck | 1 | The last hull piece, where the scar ends in the bay | `wreck.door` `wreck.heart` |
| Ferry | 1 | A quay at the river mouth. Most houses shut | `ferry.quay` `ferry.nets` `ferry.fire` |
| The ford | 1 | Where the road crosses the river. A cairn | `ford.cairn` |
| The empty village | 1 to 2 | Huts with no one in them, on the fog road | `village.well` |
| The fog road | 1 to 2 | Cairns, each in sight of the next | `fogroad.hut` |
| The hull field | 2 | Three hull pieces along the scar, the largest 150 m | `hull.camp` `hull.heart` |
| The burn | 2 | Young birch and black stumps either side of the scar | none |
| Kiln | 2 | Furnaces on hot ground. One still lit | `kiln.gate` `kiln.furnace` `kiln.yard` `kiln.stone` |
| The last hut | 3 | The highest roof below the snow | `hut.door` |
| The fog top | 3 | Where the road comes out above the fog. The view | `fogtop.cairn` |
| The Watch | 3 | One street inside a wall, in the pass, with a beacon | `watch.gate` `watch.beacon` `watch.far` |

Camps (a fire, a rest, where you wake) stand at `start.fire`, `ferry.fire`, `fogroad.hut`,
`hull.camp`, `kiln.yard`, `hut.door` and `watch.gate`: one every five to eight minutes.

## The cast

A brief for the system that builds NPCs. The land gives the marks and the ranges. Looks,
numbers, talk and drops are the builder's and stage-2's.

### How they are placed

- **People and spirits stand at marks.** One row each in the tables below.
- **Creatures live in ranges.** A range says: this kind, on this ground, in this region,
  about so many per 100 x 100 tiles, no nearer the road than so far. The land works out
  each creature's home from the range and the chunk's number, so every chunk comes back
  with the same homes. This replaces the list of numbered spawns, which cannot cover twelve
  million tiles. *It changes what stage-2 owns and needs agreeing.*
- **Nothing is simulated in chunks nobody is near.** A creature exists while its home
  chunk is loaded.

Strength is given against what exists now: a marten (weak, does not attack first) and a
thornback (attacks first within 5 tiles).

### People: 14

| Mark | Name | Trade | Look | Moves | What they tell you |
| --- | --- | --- | --- | --- | --- |
| `start.olun` | Olun | Keeper | keeper (exists) | Stands | As now |
| `start.ise` | Ise | Warden | warden (exists) | Wanders 2 | As now |
| `start.maro` | Maro | Surveyor | surveyor (exists) | Wanders 3 | As now. Points at the mountains and the pass |
| `start.fen` | Fen | Hand | hand (exists) | Wanders 6 | As now |
| `start.tam` | Tam | Hand | hand (exists) | Wanders 5 | As now |
| `ferry.quay` | Oda | Ferry keeper | new: oilskin, a coil of rope | Stands | The boat does not sail. Follow the river to Kiln |
| `ferry.nets` | Hale | Net mender | new: old, seated | Stands | Who left Ferry and why. Keep to the cairns in the fog |
| `fogroad.hut` | Sorrel | Cairn keeper | new: a pole and a lamp | Wanders 8 | Step off the line of cairns and you are on your own |
| `hull.camp` | Dov | Salvager | new: hull plate on the back | Wanders 4 | The pieces get larger towards the sea. Something still has power in there |
| `kiln.furnace` | Bren | Stoker | new: leather apron, soot | Stands | Why one furnace is kept lit |
| `kiln.yard` | Marl | Potter | new: clay to the elbows | Wanders 3 | Trades. The road to the pass, and what is on it |
| `kiln.stone` | Ine | Cantor | new: plain robe, bare head | Stands | The spirit in the furnace. How to behave near one |
| `hut.door` | Ketil | Herder | new: heavy coat, a staff | Wanders 5 | The fog has a top. Go up in daylight |
| `watch.beacon` | Aun | Watchman | new: long coat, a horn | Stands | Keeps the beacon. The far gate is shut, and why |

Nine new looks. Nobody else lives on the strip. Houses in Ferry, Kiln and the Watch are
mostly shut, and the village is empty.

### Spirits

Small spirits live in what still has power. On this strip that is the hull pieces and
Kiln's furnace. They do not fight and cannot be fought.

| Where | What | Look | Does |
| --- | --- | --- | --- |
| `wreck.heart` | The spirit of the wreck | A small steady light behind a panel | Speaks a few words. The first one a new player meets |
| `hull.heart` | The spirit of the largest hull piece | The same light, dimmer, slower | Speaks if you reach it. Off the road, past thornbacks |
| `kiln.furnace` | The spirit of the furnace | A shape in the fire | Does not speak. Ine speaks for it |
| `watch.beacon` | The spirit of the beacon | A light that turns | Silent. Seen from far below as a glow |
| Range: within 30 tiles of any hull piece, 3 per piece | Motes | Points of light that drift and go out | Nothing. They show where power is |

### Creatures

| Kind | Region | Ground | How many per 100 x 100 | From the road | Strength | Look |
| --- | --- | --- | --- | --- | --- | --- |
| Hare | 1, 2 | Moss, open pine | 2 | Any | Harmless, runs | exists |
| Crab | 1 | Shore, tidal flat | 3 | Any | Harmless | new: hand-sized, pale |
| Heron | 1 | River edge, marsh | 1 | Over 20 tiles | Harmless, flies up when near | new: tall, grey, still |
| Marten | 1 | Fog pines | 2 | Over 15 tiles | As now | exists |
| Thornback | 2 | The burn, around hull pieces | 2 | Over 25 tiles | As now | exists |
| Adder | 2 | Bare hot ground, warm rock | 1 | Over 10 tiles | Weaker than a marten, attacks first within 2 tiles, hard to see | new: short, ash grey |
| Boar | 2 | Birch, valley floor | 1 | Over 30 tiles | Between marten and thornback. Attacks if you come close | new: lean, bristled |
| Ram | 3 | Scree, above the trees | 1 | Over 15 tiles | Stronger than a thornback. Leaves you alone unless struck | new: heavy horns, shaggy |
| Wolf | 3 | Snow line and above, in pairs | 1 pair per 300 x 300 | Over 40 tiles | Twice a thornback each, attacks first within 8 tiles | new: pale, long-legged |

Six new looks. The road itself has nothing that attacks first in regions 1 and 2. In
region 3 the wolves' distance keeps the road clear in fog, and a player who leaves it
above the snow line needs strength or company.

## The growth

A brief for the system that makes how plants look. The land places every one by rule from
warmth, wet, slope, salt and fog, with dice from the chunk's number. The builder makes one
model per kind at the stated size. "Blocks" means you cannot walk through it.

| Kind | Region | Height | Grows where | How thick | Blocks | Look |
| --- | --- | --- | --- | --- | --- | --- |
| Fog pine | 1, low 2 | 25 to 35 m | Sheltered wet ground in fog | Dense in valleys, 1 tile in 6. Thin on ridges | Yes | The pine there is now, taller, bare trunk below, dark crown |
| Shore pine | 1 | 12 to 18 m | Within 60 tiles of the sea | 1 tile in 20 | Yes | Leans north, away from the sea wind. Crown on one side |
| Reed | 1 | 2 m | River edge, marsh, still water | Solid bands 2 to 5 tiles wide | No | Pale stalks. Hides a heron |
| Shrub | 1, 2 | 1 m | Edges of pine wood, clearings | 1 tile in 60 | Yes | As now. Gathered for berries |
| Moss | 1 | Ground | Under pines, north faces | Ground cover | No | A ground colour, as now |
| Kelp | 1 | Ground | Tidal flat, the high-water line | Lines along the shore | No | Dark ribbons on pale sand |
| Birch | 2 | 6 to 10 m | The burn: 150 tiles either side of the scar | 1 tile in 10 | Yes | Thin white trunks, small pale crown. Young |
| Black stump | 2 | 2 to 4 m | The burn | 1 tile in 15 | Yes | A burnt pine trunk, snapped |
| Standing dead pine | 2 | 20 to 30 m | The edge of the burn, 150 to 220 tiles from the scar | 1 tile in 25 | Yes | A fog pine with no needles, grey |
| Fern | 2 | 1 m | Warm wet ground near vents and pools | Patches of 10 to 30 tiles | No | Bright green, the one strong colour on the strip |
| Lichen | 2, 3 | Ground | Warm rock, scree | Ground cover in patches | No | Rust and pale yellow on stone |
| Nothing | 2 | | Bare hot ground around Kiln and the vents | | | Cracked ground and steam. No growth is the look |
| Low pine | 3 | 3 to 8 m | From the tree line down 300 tiles | Thins from 1 tile in 15 to single trees | Yes | Short, bent, wind-shaped |
| Juniper | 3 | 1 m | Scree and ledges above the trees | 1 tile in 40 | Yes | A dark low mound |
| Heather | 3 | Ground | Open slopes between the trees and the snow | Ground cover | No | Dull purple-brown |
| Cushion moss | 3 | Ground | Bare warm patches in the snow | Small rings around vents | No | Round green cushions on black rock in white snow |

Sixteen rows: eleven new models, two new ground colours, two that exist already, and bare ground.
Above the snow line nothing grows except on warm patches.

Stage-1 adds things to gather as one line each in this table. Shrub is the only one now.
Reed, kelp, fern and juniper are the likely next ones, and that is stage-1's to say.

## What each side hands over

| From | To | What |
| --- | --- | --- |
| The land | The cast builder, stage-2 | `marks.json` with every mark above. The ranges, as creature homes in each chunk |
| The land | The plant builder | The name and footprint of each plant kind, in `legend.json` |
| The cast builder | The game | A kind in `npcs.json` and a look for each row in the cast tables |
| The plant builder | The game | A model for each new kind, at the stated height |

Until a look or a model exists, the land draws a plain stand-in of the right size, so no
part waits on another.

## Tests

- The same seed gives the same chunk, with the same plants and the same creature homes.
  A fixed hash over a few hundred sample chunks, as in land.md.
- Every mark in this file exists and can be walked to from `start.landing`.
- No creature that attacks first has a home nearer the road than its row says.
- Chunks are dropped when nobody is near: memory stays level on a walk from the bay to
  the pass.
- The strip's edges cannot be walked through.

## Open

- The ranges move creature placement from `npcs.json` to the land. Stage-2 must agree.
- The names of the nine new people, six new creatures and eleven new plants.
- The times are the plan's guesses: six to eight weeks for steps 1 to 4, unmeasured.
