# The land: a world you are small in

Status: a plan, rewritten on 2026-12-11. Nothing built, nothing measured. It replaces the
first land plan of the same day (one 1 024 x 1 024 map with two towns; see the git history
of this file). Read [DECISIONS.md](DECISIONS.md), [places.md](places.md) and "A bigger
world" in [future.md](future.md) first.

## What we want

- **Distances like the big online worlds.** A region takes minutes to cross. The whole land
  takes hours. Going to the next town is a trip you plan, and the far mountains stay far
  for a long time.
- **You feel small.** The trees are already 20 to 35 m over a Seeker of 1.6 m. The land,
  the ruins and the wreck must be to the trees what the trees are to you.
- **It makes sense.** Rivers run where water would run. Towns stand where people would
  build. Roads go where feet and carts would go, and older roads go where machines once
  wanted them. A player who learns to read the land can find their way by it.
- **It has atmosphere on purpose.** What you see first, what stays hidden, where the fog
  opens, how long the quiet lasts: these are planned and then measured, not hoped for.
- **We build a bit of it.** The whole land exists from the first day as a coarse shape:
  its coasts, its mountains, its map. One region is finished properly. The others are
  closed by fog and opened one at a time.
- **Still made once.** A tool makes it from a seed and from what we draw by hand. The same
  inputs give the same land. Hand fixes go into the inputs.

## The answer in one paragraph

The land is made at **three scales**. A **skeleton** of the whole land (coasts, mountains,
rivers, weather, regions, towns, main roads) is made coarsely by `tools/land.mjs` and
committed: it is small, and it is what the horizon and the map are drawn from. A **region**
is then made finely, one at a time, when we build it: its valleys, villages, paths, things
to find. The **tiles** themselves are not stored. They are worked out chunk by chunk, by one
function in whole numbers, from the skeleton, the region and the hand-drawn places stamped
onto them. Before any of that, the tool gives the land a **past**: an older machine
civilisation that built in straight lines, a ship that came down across it, and the people
who live in what is left. That leaves three networks lying over one another (water, the old
lines, the roads of today), and the places worth going are where they cross. Last, the tool
**walks** its own land with simulated travellers and reports where it is dull, confusing or
shut, so that atmosphere is something we can test.

## How big

Sizes are set in walking time, because that is what "far" means. A Seeker walks 3 tiles a
second, 270 m a minute.

| | Tiles | Metres | On foot |
| --- | --- | --- | --- |
| A chunk (as now) | 32 | 48 m | 11 seconds |
| What fog lets you see, on a usual day | 250 | 380 m | |
| A village to the next | 800 to 1 400 | 1.2 to 2 km | 5 to 8 minutes |
| A region, edge to edge | about 2 000 | 3 km | 11 minutes straight, 15 to 20 by road |
| A town to the next | 3 000 to 5 000 | 5 to 7 km | 20 to 30 minutes |
| **The whole land** | **16 384 x 16 384** | **24.6 km a side** | **an hour and a half straight, three hours and more by road** |

Of that square about half is land: one landmass of some 300 km², cut into about **thirty
regions**. For comparison, from memory and to be checked: a zone in World of Warcraft takes
roughly five to ten minutes to run across and a continent most of an hour or more. This is
the same order, and our walk is slower than their run, so it feels larger still.

It is 256 times the area of the first plan. That is affordable only because nothing fine
is stored for land nobody has built yet, and because fog hides all but about 500 x 500
tiles around you.

The first hour stays as the first plan had it: Ferry two to three minutes from the start,
Kiln three to four. The start region is dense on purpose. The land gets emptier, larger and
stranger the further you go from it.

## Feeling small

Size on the map is not enough. Five things make a person feel small, and each is a rule
the tool or the renderer follows.

1. **Things much larger than trees.** A scale ladder, each step about five times the last:
   a person (1.6 m), a house (8 m), a tree (30 m), an old machine or a hull piece (150 m),
   a cliff or a pylon line (600 m), a mountain (2 500 m). Every region has something from
   each of the top three steps. The wreck at the start is one piece of a ship that was
   kilometres long.
2. **Giants show through the fog.** Today fog takes everything past 380 m. If that holds for
   mountains, the land can never feel large. So: fog takes *small* things at 380 m. Anything
   over a set size (a mountain, a pylon, the big hull pieces, a beacon) is drawn past the
   fog as a flat pale shape, a little paler for each kilometre, and never disappears. The
   far ring in [graphics-stage-1.md](graphics-stage-1.md) already draws coarse land, so
   this is a rule about what it fades, not a new system. You walk for twenty minutes and
   the mountain has hardly moved. *This changes a decision; see the questions.*
3. **Fog is a layer with a top.** It lies in valleys and over warm water, thick below and
   thin above. Climb a pass and you come out over a white sea with the peaks and the beacon
   towers standing in it like islands. This is the land's great view and it is earned by
   climbing. The simulation stays flat, as [places.md](places.md) says: height is looks,
   and steep ground is a cliff that blocks.
4. **Thresholds.** You do not drift from one region to the next. You go through something:
   a gap in a cliff, a bridge, the fog line, a tunnel of the old road, the pass. On the
   other side the colour of the ground, the trees, the fog and the sound all change within
   a hundred metres. The regions are rooms and the thresholds are doors.
5. **Long lines.** A straight old road running to the horizon. The furrow the ship cut. A
   coast. A row of pylons going over a hill. Lines measure distance for the eye, and a
   line that goes past where you can see says the land is bigger than you.

## The shape of the whole land

A sketch, not a map. We draw the real one by hand at this coarseness (see "What we draw")
and the tool does the rest.

```
        north: the dry side goes on into dust. No edge, only less and less.
   +------------------------------------------------------------------------+
   |   ash dunes        T H E   D R Y   S I D E          salt pans   |      |
   |   =========== the straight road, east to west, broken ========  | the  |
   |                                                                 | ice  |
   | ^^^^^^^^ snow ^^^^^^^^ the Watch )( ^^^^^^^^^ snow ^^^^^^ . ^^^ |shelf |
   | ^^ the high ground: above the fog, the beacon towers ^^  .   ^^ |      |
   |                                                        .        |      |
   | deep    the old works      Kiln, on hot ground        . the     |frozen|
   | fog     (a plateau, a        |                       .  burn    | sea  |
   |  :       grid of ruins)      |  the river           .           |      |
   |  :   fog pines     marsh     |                     . the scar   +------+
   |  :    the fog line    ~~~~~~~+~~~~~~~~~           .                    |
   |  :        the rocks   the settlement  ~~~~~ Ferry        the flats,    |
   |  :              headland   bay, wreck . . . . .         the drowned    |
   |~~~~~~~~~~~~~~~~~~~~ the warm sea, steam ~~~~~~~~~~~~~~~~~~ road ~~~~~~~|
   +------------------------------------------------------------------------+
        south: open water to the horizon, and islands you cannot reach yet
```

- **No walls at the edge.** South is open sea. East is ice. West is fog that thickens until
  you turn back. North is dust that gives you less and less. The world ends by fading.
- **A wall of mountains** runs east to west two thirds of the way up, with one pass. Wind
  comes off the warm sea, drops its rain on the south side and reaches the north dry. So
  the south is forest, marsh and fog, and the north is ash dunes and salt. Nobody has to
  decide this by hand: it falls out of the wind.
- **The scar** runs from the high ground in the north-east down to the bay: the line the
  ship cut as it came down, a straight burnt furrow many kilometres long with pieces of
  hull along it. The wreck at the start is where it stopped. A new player who follows the
  scar inland is walking the ship's last minute backwards.
- **Heat under the ground** runs along a few fault lines: the vents at the start, the hot
  ground at Kiln, bare patches in the snow, warm pools. It is why the sea is warm and where
  the fog comes from.

Region names are plain words for what is there: the warm shore, the fog pines, the marsh,
the hot ground, the old works, the burn, the flats, the high ground, the dry side, the
shelf. Towns are named for what they do: Ferry, Kiln, Salt, Weir, Relay, the Watch. The
tool proposes names from lists we write; a person approves every one.

## A land with a past

Noise makes hills. It does not make a place. The tool builds the land in the order things
happened, and each age leaves marks the next one has to live with.

**1. The ground.** Not noise shaped to look like mountains, but mountains made the way
they are made: the tool lifts the land along the lines in our sketch and lets water cut
it. Each step, every cell sends its rain downhill, and ground wears away faster where more
water passes and the slope is steeper (the stream-power rule that geologists use). After a
few hundred steps there are branching valleys, ridges between them, and rivers that already
know their way to the sea, because the rivers are what carved the valleys. Hollows fill
into lakes. Loose rock slides to the foot of steep slopes as scree. Then the sea is poured
in to its level.

**2. The weather.** Wind from the south carries wet air inland; it rains where the air
rises and stays dry behind the mountains. Cold comes with height and with the north. Heat
comes from the faults. **Fog** is worked out as its own field: thick where warm water or
warm ground meets cold air, pooling in valleys, thin on ridges, absent on the dry side.
Fog decides how far you see in each place, and half the rules below read it.

**3. What grows.** Ground and growth from warmth, wet, slope, salt and fog: shore, tidal
flat, marsh, moss, taiga, fog pines, tundra, scree, snow, bare hot ground, ash dune, salt
pan, ice. Forests are denser in sheltered wet valleys, thin to single trees at the tree
line, and lean with the wind on the coast.

**4. The old works.** An older civilisation of machines built here. Their logic was not
ours, and the tool follows theirs: sites where the heat is, towers on peaks that can see
one another, and **old roads that run dead straight** between them, through hills in
cuttings and tunnels and over water on causeways. Along each old road runs a buried line.
Then the tool ages all of it: the sea has risen and drowned the lowest stretch (the
drowned road on the flats, which you can walk at low tide), cuttings have filled, bridges
have fallen, forest has closed over the rest. What is left is a second network, broken,
that still goes exactly where it always went. Small spirits live in what still has power,
and they are thickest along the lines.

**5. The fall.** The ship comes down along the scar. The tool cuts the furrow, burns the
forest either side of it (the burn: young birch and black stumps where everything else is
old pine), and sets down the hull in pieces, largest last.

**6. The people.** Settlements are placed where a living can be made: a harbour, a river
crossing, hot ground, salt, peat, a pass, a hull piece to strip, a tower to keep lit. Then
the tool lets them trade for a few hundred turns. Travellers walk between settlements
(more between big and near ones), each by the easiest way they can find, and ground that
is walked often gets easier to walk. Paths appear, join, and harden into roads. Where an
old road goes the right way people use it, so the best roads today are old ones. Where a
bridge fell, the road bends to a ford and a village grows at the ford. A village the
traffic left behind is abandoned, and stays on the land as a ruin with a road that goes
nowhere. Towns grow where roads cross.

Each thing the tool places gets a line in a **gazetteer** (`content/land/gazetteer.json`):
its name, its age, why it is there, what happened to it. Quests and talk can draw on it,
and it is why a ruin can be about something.

## Three networks

| | Water | The old lines | The roads of today |
| --- | --- | --- | --- |
| Made by | Rain and slope | Machines, long ago | Feet, since the fall |
| Shape | Branching, always downhill | Dead straight, a grid, ignores the ground | Winding, follows valleys and passes, loops |
| State | Whole | Broken: drowned, fallen, overgrown | Kept up near towns, faint far from them |
| Tells you | Downstream is the sea and people | Along it are ruins and spirits | It leads to someone |

They disagree nearly everywhere, and the land is read by how they meet. A road on an old
causeway is the safest, fastest way through. A road that leaves the old line to climb
around a fallen tunnel tells you what is in the tunnel. A town where all three cross is a
great town. A place where the old lines cross and no road goes is somewhere nobody goes,
and so worth going.

### The roads of today, in detail

- **Five ranks**: a paved old road in use, a cart road, a track, a footpath, a trail made
  by animals. Rank comes from the traffic in step 6, not from a decision.
- **The easiest way, not the shortest.** Each route is the cheapest path over the land
  where steep costs more, and costs more going up than down, so roads zigzag up a hard
  slope and follow valley floors by themselves. Forest and marsh cost more. Deep water is
  shut.
- **Paths join.** Walking on an existing path is cheaper, so a new route swings over to use
  one for a while. This is what makes a network and not a bundle of separate lines.
- **Loops, not branches.** After the cheapest set of roads is found, the tool adds a road
  wherever going round is more than about twice as far as going straight. Every town can
  be reached two ways, so a trip can be a round trip. A dead end is allowed only if it
  ends in something worth the walk.
- **Crossings are places.** A bridge goes where the river is narrow between firm banks. A
  ford where it is wide and shallow. A boardwalk over marsh. Each is a site with a name.
- **The prettiest of the easy ways.** For each road the tool finds several routes within a
  tenth of the cheapest and keeps the one with the best walk: more change of view, a
  glimpse of where it is going, a better arrival (see below).
- **Marked for fog.** In fog country a road has cairns or poles, spaced at seven tenths of
  how far you can see there. From each one you can make out the next. Step off the line
  and you are on your own. This is how people mark paths across real moors and it makes
  the fog a danger without a single rule in the simulation.
- **Beacons.** The towers on the high ground see one another over the fog. A lit tower can
  be seen from far below as a glow. Lighting them, later, is how the map gets wider.

## Planned like a place

This is the part taken from people who design towns, gardens and parks. Each idea becomes
a rule the tool applies and a number the walk test measures.

**Five things that make a place readable.** A person's map of a place is made of paths,
edges, districts, meeting points and landmarks (Kevin Lynch's study of how people picture
their cities). Every region gets all five on purpose: its roads; an edge you can follow
(a coast, a cliff, the scar, the fog line); a look of its own; a few points where ways
meet; and landmarks. If a region lacks one, the tool says so.

**Landmarks you can use.** For every landmark the tool works out where it can be seen
from, through that place's fog and over its hills. The rule: from anywhere on a road, a
landmark, a waymark or a sound (the sea, the vents, a bell, a weir) tells you where you
are. Off the road there is no such promise. Tall things are put where they will be seen
down a valley or at the end of a straight, the way a park puts its tower at the end of the
main street to pull people along it.

**Hide, then show.** A view you are given at once is used up. A view you glimpse, lose and
come back to is an event. So a road should show its town once from far off, at a crest or
a gap, then drop into trees or behind a ridge, and only at the end come round a bend into
it. Gardens are built this way and old towns happen to be. The tool finds the points along
each route where the visible land suddenly grows (a crest, a gap, the edge of a wood) and
scores routes by where those fall.

**Shelter and outlook.** People like to stand somewhere covered and look out over
somewhere open. Camps go at the edge of woods looking over a valley, never in the middle
of either. Spirits' places and resting places follow the same rule.

**The way to a sacred place is long.** A spirit's place is not at the roadside. You leave
the road, pass a marker, climb or cross water, pass through something narrow, and arrive.
Each step is smaller and quieter than the last.

**Rhythm.** On a road something new comes into view every 30 to 60 seconds: a cairn, a
bridge, a ruin on a hill, smoke. But not everywhere. Some lands are marked **quiet**: the
salt pans, the high snow, the deep fog. There you walk four minutes with nothing but one
tower that does not get nearer. The emptiness is the thing found. A world that is
interesting everywhere has no scale.

**Open and closed.** A road should not stay in one kind of space for more than about three
minutes: closed forest, then a clearing, then a narrow gap, then a wide shore. The tool
labels each stretch by how much you can see and breaks up long runs by its choice of
route.

### Settlements that are grown

A settlement is a small hand-drawn **heart** and a body the tool grows around it.

- **A reason.** Each lives off one thing, and that thing shapes it: Ferry lies along its
  quay, Kiln climbs around its furnaces, Salt is low and spread out, the Watch is one
  street inside a wall.
- **Streets from use.** The tool walks villagers between gate, heart, water and work, the
  same way it made the roads. The most-walked line becomes the main street and where two
  cross is the square, because a market ends up where the most people pass.
- **The main street bends.** From the gate you cannot see the heart. You see the street
  curve, and then the square opens.
- **Small squares, closed corners.** A square is at most about 14 tiles across (20 m), so
  it never feels empty. Streets enter at the corners so the view across is closed by a
  building. The fire, the well or the spirit's stone stands off to one side, not in the
  middle.
- **Houses make the street.** Narrow plots, fronts on the street edge with no gaps, yards
  behind. Outdoor space is a room with walls, not what is left over.
- **Public to private.** The gate and the market are loud. Further in it gets quieter. The
  spirit's house is deepest in or highest up.
- **Outside the gate**: graves along the road in, then fields or drying racks, then the
  first cairn. You know a town is coming five minutes before you see it.
- **Built of where it stands.** Timber in the pines, stone in the hills, hull plate near
  the scar, salt block on the dry side. Some are built inside an old work and take its
  shape.
- **A landing pad** left empty, for when ships fly.

How many: one great town later (in the old works), about 6 towns, about 25 villages, about
80 steadings and inns, and camps. Big places are few and far apart, small ones many and
near, each big one with small ones around it, as on any real map.

## Testing atmosphere

After making the land the tool sends **walkers** over it: along every road both ways, and
off the roads at random. Each walker records what it could see and hear at every step.
From that comes a report and a strip chart per route, and limits a test can hold.

| Measured | The limit |
| --- | --- |
| Time on a road with nothing new in sight | Usually 30 to 60 s. Never over 150 s outside quiet lands |
| Time on a road with no landmark, waymark or sound | None |
| Time in one kind of space | Under 3 minutes outside quiet lands |
| Each town's arrival | At least one way in has a far glimpse, a hidden stretch and a late reveal |
| Each town's reach | Two ways in. Going round is under twice the straight line |
| Each region | Has a path, an edge, a look, a meeting point, and one thing from each of the top three steps of the scale ladder |
| Each dead end | Ends at a site |
| From any open ground | A path within 90 seconds, outside lands marked wild |
| Every settlement, site and spirit's place | Can be walked to from the landing |

A seed that fails is not used. A rule that fails everywhere is wrong. Either way we know
before anybody plays.

## What we draw and what the tool makes

**We write** (small, by hand, all text):

```
content/land/sketch.txt       the whole land as 128 x 128 characters, one per 190 m:
                              sea, low, high, ridge, fault, and which region
content/land/plan.json        the seed, sizes, the wind, the sea level, the ages and their rules
content/land/pins.json        "a town here", "nothing here", "the road goes through this
                              gap", "this is called Weir": overrides at any step
content/land/names/*.txt      lists of plain words the tool may name things with
content/places/*.map.txt      hearts and hand-made places, with named marks, as stamps
```

**The tool makes and we commit** (the skeleton, then one folder per finished region):

```
content/land/world/           the whole land, one cell per 16 tiles (24 m), 1 024 x 1 024:
  height.png heat.png wet.png fog.png ground.png region.png
  rivers.json oldlines.json roads.json     as lines of points, readable in a diff
  sites.json gazetteer.json marks.json
content/land/regions/<name>/  the same at one cell per 4 tiles, plus that region's paths,
                              villages and small sites
tools/out/                    pictures and the walk report, not committed
```

The fields are pictures because a million numbers are not worth reading, and a pull
request can show the old and the new side by side. Everything with meaning (lines, sites,
names) is text. Estimates, to be measured: the skeleton about 3 MB, a region under 1 MB.

**The tiles are not stored.** `src/sim/land/` has one function: give it a chunk's number
and it returns that chunk's tiles and props, from the fields (smoothed between cells),
the lines (drawn in at their width), the stamps, and dice seeded by the chunk's number.
Whole numbers only, so the tool, the host and every client get the same chunk. A test
fixes the hash of a few hundred sample chunks, so nobody changes the function by accident.
When we change it on purpose, the land's version number goes up.

Why not store them: the full land is 268 million tiles. And why this is still "made
once": everything that takes judgement, and everything that needs the whole land to work
out, is baked, committed and can be pinned. Only the last step, from "forest here, a road
through it" to "this tile is a tree", is worked out when needed.

Stamps, the `_` character for "keep what is under here" and named marks stay exactly as in
the first plan. So does the rule that content refers to `start.olun` and never to numbers.

### Seeing it

`tools/atlas.html`, a page the tool serves: the whole land with layers to switch on
(height, water, heat, fog, ground, the three networks, where each landmark can be seen
from, how busy each road is, the walk report as colours on the roads), a seed box, and a
click anywhere to see that chunk as tiles. Trying a seed is seconds, a region a minute or
two (to be measured). This page is the first thing built and it never goes away.

## What changes in the game

- **The map is asked for, not loaded.** `src/sim/map.js` keeps chunks made near movers
  and drops the least recently used. Solo, the worker makes them. On a host, the host does.
- **Finding the way over long distances.** "Can I walk from here to there" is today one
  label per area of the whole map. It becomes two steps: labels inside a chunk, and a
  small graph of which chunk edges connect, with the road network as the top level.
  People and creatures who travel far follow roads, which is also what looks right.
- **The far world sleeps.** Nothing is simulated in chunks nobody is near. What that means
  for creatures and townspeople is stage 2's to say; the land only promises that a chunk
  comes back the same.
- **Drawing** (`src/client/gfx/scene.js`): chunks around you, built a few a frame. Ground
  with real height from the fields. A far ring from the region fields and a farther one
  from the skeleton, which is where the giants and the fog sea are drawn. A sea with a
  shore. Fog thickness read from the fog field at your feet.
- **The legend** grows as in the first plan, and adds ash, salt, ice, hull plate, old
  paving and the pieces of old works.
- **Saves** carry the land's version. On a newer land, things that no longer fit are
  settled as the save rules already say, and a character in changed ground wakes at the
  nearest camp.
- **First load**: the skeleton cut small, and the region you are in. The rest comes as you
  walk. This fits the budget better than the first plan did.
- **The map screen** (M): the skeleton drawn as a chart, dark where you have not been, with
  names appearing as you arrive. Climbing to a beacon fills in what it can see.

### Getting about a land this size

Three hours on foot is the point, and nobody will do it twice. Kept inside the rules we
have (a mover with a stored run; a place that rides on a mover, [places.md](places.md)):

- **Boats on a timetable.** A ferry along the coast and up the river is a mover with a run
  that repeats. You step on, it goes, you look at the land from the water. It costs the
  host nothing while it sails.
- **Camps** every few minutes of road: a fire, a rest, and where you wake.
- **Later, ships**, for which this land is the right size at last.
- **Perhaps** a little more speed on a road than off it. That is a change to the rules, so
  it is a question below.

## We build a bit

The whole land is real from the start, and all of it can be walked. What differs from
place to place is how much care it has had.

- **Rough land** is whatever the rules made: ground, rivers, forest, roads, villages,
  things to find, all placed by the tool and looked at by nobody. It is what most of the
  land is, for a long time. It costs nothing to keep (see "How big the files get").
- **Finished land** has had a person in it: hearts drawn by hand, bad spots pinned, names
  approved, the walk test passed. The first is **the warm shore**, about 2 000 x 2 000
  tiles: the settlement, Ferry, Kiln, some villages, the last of the scar with the wreck,
  the first old road. The mountains, the pylons and the high beacons stand on the horizon
  from the first minute.
- **A region can be closed** with one word in `plan.json`: its roads go into fog that
  thickens until a line tells you to turn back. We use that for a region that is broken or
  being kept for later, not as the usual state.
- **Each finished region is a release.** The second is probably the fog pines or the hot
  ground.

### How big the files get

They stay small, because tiles are never stored and rough land stores nothing at all.

| What | Kept in the repository | Size (a guess, to be measured) |
| --- | --- | --- |
| What we write: sketch, plan, pins, names, stamps | Yes | Tens of kilobytes |
| The skeleton of the whole land | Yes, once | About 3 MB |
| A rough region | **No.** Worked out from the skeleton when somebody walks there, by the same kind of whole-number function as the tiles | 0 |
| A finished region | Yes: its finer fields, paths and sites, because a person has corrected them | Under 1 MB each |
| Tiles | Never | 0 |

So the land costs about 3 MB on the first day and about 1 MB more for each region we
finish: some 30 MB if all thirty are ever finished. A player downloads a small version of
the skeleton (a few hundred kilobytes) and the region they stand in, never the whole.

One thing to watch: git keeps every old version of a picture. Making the skeleton again
adds another 3 MB to the history each time. So we try seeds freely in `tools/out/` and
commit a skeleton only when we mean it. If that still grows too much, the pictures move
out of git and are made when the site is built, from the text that stays in.

## The stages

Each stage ends with something to look at or play, and each leaves the game working. The
times are guesses.

### Stage A: the shape of the land. *Can start now. About a week.*

The skeleton as pictures: the sketch, ground by lifting and wearing, sea, rivers, weather,
fog, growth, and the atlas page to look at it all.

- Touches nothing in the game and nothing the other branches touch.
- **You get:** the whole land to look at, any seed in seconds. We choose its shape here.

### Stage B: the start, under a big sky. *About two weeks.*

The first change in the game, and the cheapest way to make it feel large.

- The chunk function, plain: ground, water, forest, cliffs. No past, no roads yet.
- The new start as a stamp, with marks in place of fixed numbers.
- A 512 x 512 window of the true land around the start, drawn by today's renderer.
- **The horizon:** the whole skeleton drawn once as one coarse far mesh behind the fog,
  with mountains and a few giant shapes showing through as pale outlines.
- **You get:** the new settlement on its bay, and behind it a land that plainly goes on
  for many kilometres. You cannot walk far into it yet.
- Needs: marks agreed with stage-2. It adds to `scene.js` and does not rework it.

### Stage C: walk as far as you like. *Three weeks or more. The largest stage.*

- Drawing by chunk around you, with real height and the far rings.
- The host making chunks on demand, the two-step way-finding, the land's version in saves.
- The bots bench on the large land.
- **You get:** the whole 24.6 km walkable as rough land. Empty of people, but you can set
  off for the mountains and arrive forty minutes later. This is the stage that makes it
  big.
- Needs: opening-gameplay's `scene.js` work merged first.

### Stage D: the past and the roads. *Two to three weeks.*

- The old works and old lines, the scar and the hull pieces, where settlements stand, the
  traffic that makes the roads, crossings, cairns in fog, the gazetteer and names.
- Small things to find, placed by rule over the whole land.
- **You get:** the rough land filled. Roads to follow everywhere, ruins, camps, and
  villages as plain clusters of huts for now.

### Stage E: settlements. *Two weeks.*

- Settlements grown around hearts. Hand-drawn hearts for the settlement, Ferry and Kiln.
- **You get:** towns worth arriving in, and every village on the land grown by the same
  rules.

### Stage F: the warm shore, finished. *Two to three weeks.*

- The walk test and its limits. Pins. The map screen. Camps you wake at.
- **You get:** the first finished region, and a report on every other one saying how far
  it is from finished.

### Stage G and on

Boats on a timetable. Then one region at a time, each a week or two of pins and hearts.

**The short version:** A now, B next for the first look, C for the size. After C the
whole land is there and everything later only fills it. D to F can go in any order and
can each stop early.

## Working beside the other branches

As in the first plan, and one more:

- **stage-2** owns `npcs.json`. Marks in place of numbers must be agreed before stage B.
  Stage C changes what "far away" means for creatures and needs agreeing too.
- **stage-1** adds things to gather: one line each in the growth table.
- **opening-gameplay** has unsaved work in `scene.js`. Stage C starts after it is merged.
  Stage B takes the opening's walk as given.
- **ships** wants kilometres and landing pads. It gets both, and the far rings of stage C
  are what flying looks at.

## Tests

- Same inputs, same skeleton, same region: hashes fixed in a test.
- The fixed hashes of sample chunks.
- Every limit in the walk test's table.
- Every mark the content uses exists. No stamp on water. No road over a river except at a
  crossing.
- A chunk is made in under a millisecond, and a walking player never waits for one.
- The 2 000-bot bench meets its budget on the large land.

## What I am not sure of

- **Whether the wearing-down step can be done in whole numbers** and still look right. If
  not, the tool uses ordinary arithmetic for the skeleton only, and the committed files
  are the truth, not a rerun. The chunk function stays whole numbers either way.
- **Whether the traffic step makes good roads or mush.** It is the least proven part. The
  fallback is the plain cheapest-path network, which is known to work.
- **Whether giants through fog look grand or look like a mistake** at this picture's low
  resolution. To be tried on the bench page in stage B, before stage C is planned in detail.
- **Whether a flat simulation under a land with real height shows.** A cliff that blocks
  hides most of it. A long gentle hill costs nothing to climb, which may feel wrong.
- **The time.** Every figure in "The stages" is a guess.

## Questions for you

1. **Fog and giants.** May fog stop hiding things over a certain size, so mountains and
   the big ruins show as pale shapes at any distance? Without this the land cannot feel
   large, and it changes the "fog takes everything past 380 m" decision.
2. **The size.** 24.6 km a side, about thirty regions, three hours and more end to end by
   road. Right, or larger still? It is one number in `plan.json` until stage B.
3. **Road speed.** Should walking on a road be a little faster than off it? It makes roads
   matter and long trips kinder, and it is the one change to the rules in this plan.
4. **The past.** An older machine civilisation with straight roads, and one great ship
   that came down along the scar and ended as the wreck at the start. Is that the history
   you want the land to carry, or do you have another?
5. **Which region second**: the fog pines (mood, close to the start) or the hot ground and
   the pass (the climb above the fog)?
