# The land: a better start by the water, settlements to walk to, made once by a generator

Status: a plan, written on 2026-12-11. Nothing built. Read [DECISIONS.md](DECISIONS.md),
[places.md](places.md) and "A bigger world" in [future.md](future.md) first; this file is
how that section gets done.

## What we want

- **A starting area worth arriving in.** The settlement on the warm sea from
  [decisions-stage-1.md](decisions-stage-1.md) and the opening in [modes.md](modes.md):
  the landing, the wreck, steam over the water, taiga and rocks behind, and the eight
  spirits' spots within a short walk.
- **Two larger settlements early on**, far enough that going there is a trip, near enough
  that a new character gets there in the first hour.
- **A lot of land between them to explore**, more than anybody would draw by hand.
- **Made once.** A generator runs, its output becomes the map, and the map is then content
  like any other: committed, read in a diff, edited, played.

Today the land is one map of 96 x 96 tiles (144 m a side) drawn as characters. Walking is
limited to it, and the forest past it is only a picture.

## The answer in one paragraph

A tool, `tools/land.mjs`, makes the land from a **seed**: the height of the ground, the sea,
the rivers, then forest, rock, snow and shore from those. **Places made by hand** (the
starting settlement, the two towns, the spirits' spots, ruins, camps) are small map files
that the tool **stamps** onto it. It then draws **roads** between the settlements and
scatters trees, rocks and things to gather. It writes the result into `content/land/` as
text and we commit it. The simulation does not change: it still gets a grid of characters
and a legend, only larger. Run again with the same seed and the same stamps, the tool gives
the same land byte for byte, so hand edits belong in the stamps and not in the output.

## Made once, or made as you walk

The future plan said "a function of the seed and the position". You asked for the other
one, and for this size it is the better choice:

| | Baked once, committed (chosen) | Worked out from the seed as you walk |
| --- | --- | --- |
| Can a person fix one bad spot | Yes: edit a stamp or a touch-up, run again | Only by changing the function, which moves everything |
| Read in a diff | Yes | No, the land is code |
| The simulation | Unchanged, a grid as now | Must call the function, in whole numbers, forever the same |
| A change to the generator | Changes nothing until we run it and look | Changes every world, saves included |
| Size | Fine to about 2 000 x 2 000 tiles (3 km). Past that the files get large | Endless |
| Seen before it is played | Yes, as one picture of the whole land | Only by walking |

If one day the land must be endless (flying far), the same generator code becomes the
function and the baked land stays the middle of it.

## How big

**1 024 x 1 024 tiles: 1.5 km a side.** At 3 tiles a second that is about six minutes
to walk straight across, and longer by road and around water. Fog takes everything past
380 m, so you see about a quarter of the width at once and never the whole.

It is built up in steps: first a 256 x 256 land around the new start, which the renderer
can already draw whole, then the full size once the renderer draws by chunk (see the order
below).

## The shape of the land

A sketch, not a map. The generator decides the exact lines; the stamps and the rules below
decide what must be true.

```
                 north: hills rising to snow, the fog thickest
      +-----------------------------------------------------------+
      |  snow and scree        ^^^^ the high pass ^^^^     ice    |
      |                          (the Watch, later)        |      |
      |  fog pines        Kiln (hills, hot ground,         |frozen|
      |                    stone and works)                |  sea |
      |        old ruins        |  road                     |      |
      |  marsh          river ~~+~~~~~~~~                   |      |
      |                    ~~~~     ~~~~~~~ Ferry (river    +------+
      |  the rocks          the settlement   mouth, the crossing)   |
      |   fog line  ------  (start: landing, wreck, vents)          |
      |                  headland                                   |
      |~~~~~~~~~~~~~~~~ the warm sea, steam ~~~~~~~~~~~~~~~~~~~~~~~~|
      +-----------------------------------------------------------+
                 south: the warm sea, open water past the map's edge
```

- **The warm sea** fills the south edge, open to the horizon, so the world's end there is
  water and fog and never a wall. It is warm by the start and colder to the east, where it
  turns to **ice**: the frozen sea from Soundings, a later area, seen from the shore.
- **The settlement** sits on a bay a little west of the middle of the coast.
- **A river** comes down from the hills, passes near the settlement and reaches the sea at
  **Ferry**. It can be crossed at fords and bridges only, which is what makes the roads
  matter.
- **Hills rise to the north** into snow and scree. Height means cold, rock and thicker fog.
- **West** is the fog side: fog pines, marsh, the fog line, old ruins.

## The start

The current 96 x 96 map is the seed of it, rebuilt as a stamp of about 160 x 128 around a
bay, with the opening from [modes.md](modes.md) walked through it:

- **The landing**: a jetty into the bay, where the boat comes in. Olun stands at its end.
- **The settlement**: the store (the first building, [future.md](future.md)), the growing
  bench, the fire, houses, a few more people than today. Bigger than now, smaller than the
  towns.
- **The wreck**, half on the shore and half in the water, big enough to walk around: the
  sickbay (Surgeon) and the gun deck that looks out to sea (Lancer). Inside comes with
  buildings; until then it is a hull with doors that do not open.
- **The steam vents** at the water's edge, east of the bay (Stoker).
- **The shore** with a strip the tide covers (Cantor).
- **The headland** to the west with the markers and the graves, bare and windy (Duelist).
- **The rocks** behind the settlement, with a narrow gap (Warden).
- **The fog pines** and **the fog line** inland to the west (Outrider, Augur).
- **Creatures in rings**: hares and martens close in, thornbacks a few minutes out, as
  today's map has them, so the first walks are safe and the first fights are a choice.

Every spot is within about a minute's walk of the landing, and each has the room its trial
needs (the table at the end of [classes.md](classes.md)).

## The two towns

Names are suggestions in the same plain style as the classes; change them freely.

| | **Ferry** | **Kiln** |
| --- | --- | --- |
| Where | The river's mouth, east along the coast | Inland up the river, in the hills on hot ground |
| How far from the start | About 400 tiles by road, two to three minutes | About 600 tiles by road, three to four minutes |
| What it is | The crossing. Boats, nets, a market. The way east to the ice | A working town: stone, ore, the furnaces, the larger benches |
| Why go | Selling, fishing later, the road to the frozen sea | Better tools and the second tier of making; the road north |
| The danger on the way | Low: the coast road | Higher: the road leaves the river into the hills |

Each is a stamp of about 128 x 128, larger than the start: more buildings, more people,
its own small quest line. Both have a landing pad left empty for when ships fly
([places.md](places.md)).

## Things to find between them

A walk should turn up something about every 30 to 60 seconds. The generator places small
stamps (8 x 8 to 32 x 32) by rules, from a list we keep growing:

| Site | Where it goes |
| --- | --- |
| A camp, with a fire | Beside roads and water, about every 150 tiles of road |
| A ruin of an older machine, with a small spirit in it | High ground, away from roads |
| A cairn or a marker | Hilltops and passes; seen from far through the fog |
| A hut, empty or not | Forest edges |
| A bridge or a ford | Where a road meets the river |
| A grove of something to gather | By biome: berries in the forest, other things on the shore |
| A den | Inside the danger rings, away from the road |

Rules the tool checks: none on water or a road, none within 40 tiles of another of its kind,
no 200 x 200 square anywhere without at least one site.

## How the tool works

`tools/land.mjs`, plain Node, no npm, whole numbers and the dice from `src/sim/rng.js` so
it gives the same result everywhere. In order:

1. **Height**: noise in layers, falling to the sea in the south, rising to the north.
2. **Sea and coast**: under a level is sea. Deep water blocks; shallow water at the edge
   can be waded.
3. **Rivers**: from springs in the hills, each step downhill to the sea. River tiles block,
   except at fords.
4. **Ground**: from height, slope and wetness: shore, tundra, moss, forest, marsh, scree,
   snow. Steep ground becomes cliff, which blocks, so you never walk up a wall that the
   flat simulation pretends is level.
5. **Stamps**: the start, the towns and pinned places at their sites from
   `content/land/plan.json`; then the small sites by the rules above. In a stamp the
   character `_` means "keep what the generator made here", so a stamp can be a ring of
   houses without owning the trees between them.
6. **Roads**: the cheapest way over the land between settlements (slope, water and forest
   cost more), crossing the river only at a bridge or a ford.
7. **Scatter**: trees, boulders and things to gather by ground and height, thinned near
   roads and stamps.
8. **Check**: every settlement and site reachable on foot from the landing (one comparison
   of area labels each), every spirit spot present, every stamp whole.
9. **Write**: `content/land/` as below, and a picture of the whole land for looking at.

### What it writes

```
content/land/plan.json        the seed, the size, where the start and the towns go (we write this)
content/places/*.map.txt      the stamps, drawn by hand, with named marks in a header (we write these)
content/land/tiles/X-Y.txt    the land in sheets of 128 x 128 characters (made)
content/land/height/X-Y.txt   a coarse height per 4 x 4 tiles, for the picture only (made)
content/land/marks.json       every named mark at its place on the land (made)
content/land/sites.json       every settlement and site, with its name and its square (made)
tools/out/land.png            the picture, not committed
```

The sheets are text so a diff shows what moved. Height is for the picture only: the
simulation stays flat, as [places.md](places.md) says.

**Named marks** replace fixed numbers. Today `npcs.json` spawns Olun at 29, 45 and
`rules.json` starts you at 31, 47. In a stamp these become marks ("olun", "start",
"bench"), and the content refers to `start.olun`. Moving the settlement 300 tiles moves
everyone with it.

### Seeing it before playing it

The tool writes a picture of the whole land, one pixel a tile, with settlements, roads,
sites and danger rings drawn on. Trying seeds and rules is "run, look, change, run". A page
in the browser with a seed box and the same picture comes later if this is too slow.

## What changes in the game

- **Loading the map** (`src/load-content.js`, `src/sim/map.js`): read the sheets into the
  same flat arrays as today. Marks resolve to positions here. At 1 024 x 1 024 the arrays
  are about 15 MB and the area labels take a few tens of milliseconds, in the worker.
- **The legend** grows: shore, shallow water, marsh, scree, road, bridge, ice; props for
  more kinds of tree, cairns, ruins, vents, the jetty. Still one character each.
- **Drawing** (`src/client/gfx/scene.js`): today it builds the whole map as one mesh and
  every tree at once. That holds at 256 x 256 and not at 1 024. It moves to chunks around
  you, built a few a frame, with a coarse far mesh from the height sheets, which are the
  near, middle and far rings already planned in [graphics-stage-1.md](graphics-stage-1.md).
  The water becomes a sea with a shore, not one sheet under the map.
- **The host** (`src/host/areas.js`) already cuts the world into 32 x 32 chunks and tells
  you about the nine around you. Nothing to change, but the bots bench gets a run on the
  big map.
- **Old saves**: the land changing under a save is what the save rules already allow:
  someone inside a new wall moves to the nearest free tile, a cut tree that is no longer a
  tree is forgotten. On top of that, the land gets a version number in the save; a save
  from an older land puts its character at the landing.
- **A map screen** (M): the land picture, coarse, with the places you have been to named,
  and the rest dark until you walk there. Arriving at a settlement shows its name once.
- **First load**: the whole land as text is about 1 MB, perhaps 150 KB compressed. That is
  more than the budget (already broken by three.js). Fetching sheets as you walk is the
  fix, in the last step.

## The order

Each step can be played or looked at on its own.

1. **The tool and the picture.** Height, sea, rivers, ground, roads, scatter, at
   1 024 x 1 024, written to a picture only. Nothing in the game changes. We pick a seed
   and the rules by looking. *About a day.*
2. **The new start, in a 256 x 256 land.** The start stamp, marks in place of fixed
   numbers, the legend's new tiles, the land loaded from sheets, the sea drawn as a sea.
   The current renderer draws it whole. This is the first change you see in the game.
   *Two to three days.*
3. **Drawing by chunk.** The near and far rings, so the renderer copes with any size.
   Measured on the bench page before and after. *Several days; the largest step.*
4. **The full land.** 1 024 x 1 024, Ferry and Kiln as stamps with their people, the small
   sites, the danger rings, the roads. *A few days, then playing and fixing.*
5. **The map screen** and names on arrival. *A day or two.*
6. **Sheets fetched as you walk**, for the first load, and for anything larger.

## Working beside the other branches

Three other branches are busy, and this one touches what they touch:

- **stage-2 (people and creatures)** owns `npcs.json`. Spawns written as numbers break
  when the start moves. Agree marks first (step 2), so the move is one change on one side.
- **stage-1 (items)** may add things to gather. The scatter step places them by ground
  from a table; each new kind is one line in it and one character in the legend.
- **opening-gameplay (menus, the opening, the save)** has unsaved changes in `scene.js`
  and its opening walks through the start. Step 2 should take the opening's walk as given,
  and step 3 should start after its `scene.js` work is merged, or the two will fight.

## Tests

- Same seed and stamps, same land: a hash of the output is fixed in a test.
- Every settlement, spirit spot and site can be reached from the landing.
- Every mark the content uses exists on the land.
- No stamp sits on water, no road crosses the river except at a bridge or ford.
- Loading the full land in the worker takes under half a second.
- The 2 000-bot bench still meets its budget on the big land.

## Questions for you

1. **Size.** 1 024 x 1 024 (six minutes to cross) as the first full land, or larger?
2. **Frozen in time or kept running.** I suggest keeping the tool runnable and putting all
   hand edits in stamps, so the land can still be improved later. The other way is to run
   it once, then throw it away and edit the sheets by hand.
3. **Names.** Ferry and Kiln, and the start staying "the settlement"? Or would you rather
   pick them?
4. **How many settlements early.** The start and two towns, with a third (the Watch, on
   the high pass) later?
5. **Where the frozen sea goes.** East along the same coast, as drawn, or somewhere you
   cannot walk to yet?
