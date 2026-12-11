# A living land: what to build, and how

Status: a plan, written 2026-12-11. Nothing here is built and no number is measured. It takes
the list of ideas that came after [more-to-find.md](more-to-find.md) (ground colour, tree
variety, things that fall and move, craters, the quietly strange) and makes it braver.

The first list was forty separate decorations. This plan builds **eight engines** instead,
and gets all forty from them, plus things the list did not dare: a sky that drops pieces of
the ship on a timetable every player shares, woods that tell you someone is walking in the
fog, paths that players wear into the ground, and strange places that are the ordinary rules
with one input wrong.

Read [land.md](land.md) ("A land with a past") and [art-style.md](art-style.md) first.

## Five rules

1. **Engines, not ornaments.** Nothing is painted by hand or placed alone. Rust is not a
   texture: it is what runs downhill from metal. If a thing cannot be made by one of the
   engines below, we do not build it yet.
2. **The land keeps time.** A crater cools, a burn greens, a blight spreads, a cairn grows,
   over real days. Everything is a function of *where* and *when* ("store when, not whether",
   [graphics-stage-1.md](graphics-stage-1.md)), so almost none of it is stored.
3. **The same for everyone.** What happens is worked out from dice of (seed, day), so every
   player sees the same streak in the same sky at the same moment, and can meet at the crater.
4. **The land tells on you.** Birds lift ahead of a walker, snow is off the trees where
   someone passed, stones trickle from the ledge someone stands on. In fog that hides
   players, the world is how you know they are there.
5. **Strange means one input wrong.** No shader tricks made for one spot. The snowless
   patch is the snow rule with heat under it. The silent spot is the wind engine at zero.
   The tree without a shadow is left out of the shadow bake. So the strange things are cheap,
   and they are honest: there is a cause, and a later quest can dig for it.

The look does not change: 12 frames a second, flat facets, the palette, ordered dither,
nothing see-through, the fire the one warm thing. New marks on the ground are drawn in
**world pixels** (a fixed grid on the land, about 0.75 m), so they read as painted pixel art
and never swim.

## The eight engines

| # | Engine | What it is | How it is made | Where |
| --- | --- | --- | --- | --- |
| 1 | **The wind** | One wind for the whole world: a steady wind from the south (land.md) with gusts that travel across the land as fronts you can watch coming. | One function `wind(place, time)`, written twice with the same numbers (JS and GLSL). A gust is noise read along a line that moves downwind. Everything that moves reads it: crowns, fog, cloud shadows, ash, cloth, motes, the sound of the air. It replaces the two sines in `SWAY`. | new `gfx/wind.js`; `materials.js`, `fog.js`, `audio.js` |
| 2 | **The light's shadow** | Three shadows, no shadow maps: clouds sliding over the land, the mountains' long shadow at dusk, and each tree's long shadow on open ground. | Clouds: noise moved by the wind, multiplied into the sun in `lightAt`. Mountains: a field made once by the land tool (is this cell below the sun's horizon). Trees: the sun stands still, so each chunk bakes a small mask once, by drawing every tree near it as a thin triangle pushed along the sun's line. `treeAt` is a pure function, so a chunk can draw its neighbours' trees without having them. One texture read per ground pixel. | `materials.js`, `terrain.js`, new `gfx/shade.js`, `tools/land/` |
| 3 | **The ground's memory** | A small picture per chunk (two world pixels a tile) that the ground shader reads: rust, pale crust (ash, salt, sulphur, frost), dark (soot, wet, trodden) and buried lines. | Filled when the chunk is made, by rule: each source lets a few drops go, each drop walks downhill on the real heights and leaves colour as it goes; fans are blown along the wind; buried plans are written as distance to a wall. Read with nearest sampling and mixed in by dither. A footstep or a fall writes a few pixels later. | new `gfx/memory.js`; `ground.js`, `terrain.js` |
| 4 | **Dents** | The ground itself pushed down or up: craters, sinkholes, shell holes, spoil heaps, a square shaft. | A list of (middle, radius, depth, rim) added to `cornerH`, so drawing, `groundY` and the camera all agree. Old ones come from finds.js; new ones from the almanac, and only the chunks they touch are made again. A hole is a few quads left out, with a model set in. | `terrain.js`, `sim/land/finds.js` |
| 5 | **Forces on the woods** | Things that happened to a stand, not to a tree: a storm's swathe, a blast, a blight, a lifetime of wind, an old fire. | `treeAt` asks a short list of forces near the tile and changes what it already returns: `lean` and `leanTurn` (they exist), `tint`, `kind`. Two new fields from the land tool feed it: **open** (how bare to the wind a cell is) and **pool** (how much cold air and fog gather in it). | `gfx/stands.js`, `tools/land/climate.js`, `sim/land/land.js` |
| 6 | **The almanac** | The timetable of what happens: falls from the sky, storms, lightning, trees coming down, geysers, the towers' signals, the tide. | Not a store. `events(day)` gives the day's happenings from dice of (seed, day, number), the same on the host and every client. What a thing looks like is a function of its age. The only things stored are what players changed (the core was taken, a stone was added). Sound arrives late by distance, at 340 m/s. | new `sim/almanac.js`; `sim/step.js`, `host/host.js`, `save.js` |
| 7 | **Flocks and motes** | Life and loose stuff: birds, crows, moths, steam, dust, pebbles, snow puffs. | One instanced mesh of two-pixel shapes. Each carries "from, to, starting when" and the vertex shader flies it, so the page touches a bird only when its course changes. Motes drift on curl noise plus the wind. Perches are the finds' tiles. | `gfx/fx.js` (its mote pool grows up), new `gfx/flocks.js` |
| 8 | **The sound of the air** | Sound that has a place: a far crack, a thump after a flash, a spot where the wind dies. | Zones and one-shots laid over the wind's own level from engine 1: each has a place, a reach and a delay. | `audio/audio.js`, `audio/foley.js` |

Two things the engines share, built first because several rows need them:

- **Two new land fields, `open` and `pool`**, made in `tools/land/climate.js` from the heights
  (how far a cell stands above or below the land round it, and which way it faces the wind),
  saved beside `fog.png` and `heat.png`.
- **A world clock.** The host's tick already exists; add the world's **day** (real days since
  the world was made) and a slow **tide**. The light stays at dusk, as art-style.md has it.

## Everything we build

Size: **S** under a day, **M** a few days, **L** a week or more. "Tiles" means the piece
changes what the rules walk on, so `CHUNK_VERSION` goes up (once, for all of them together).

### Colour on the ground

| What you meet | The braver version | How | Engines | Size |
| --- | --- | --- | --- | --- |
| **A buried town** | Not lines drawn on moss. The way buried walls really show: moss grows thin over them, frost lies longest on them, and the low sun picks them out. From a rise you read streets and rooms 200 m across; standing in it you see nothing. | The ruin grammar (more-to-find, way 7) lays out a whole plan and builds none of it. Its walls go into the memory's line channel as distance. The shader thins the moss there, holds frost there, and lights the sunward edge. | 3, 2 | M |
| **Rust that runs** | Every pylon, machine and hull plate bleeds, down the real slope, pooling in hollows, and where it reaches a stream the bank is orange for a stretch below. | Drops walk downhill from each metal prop; long runs from big things. | 3 | S |
| **Vents that mark the ground** | A yellow crust at the mouth, a grey fan blown downwind, and the fan points the way the wind blows today's ash too. | Crust by distance; fan along engine 1's steady wind, broken by dice. | 3, 1 | S |
| **The burn growing back** | It really grows back. The green edge moves in from the rim a little each real week; birch seedlings come up behind it. Come back in a month and the black middle is smaller. | The burn's colour and its seedlings are a function of distance from the rim and the world's day. | 3, 6 | M |
| **Trails** | Two kinds. Animal trails from where creatures live down to water. And **paths players wear**: ground crossed often turns to trodden moss, then to a path, and heals if left. | Animal trails: the tool walks each creature home (`chunkHomes`) to the nearest water by the easy way. Player paths: the host counts crossings per 4-tile square and sends the counts with the chunk. | 3, 6 | S, then M |
| **Salt on the flats** | The flats change with the tide: wet and dark as the sea leaves, then white bloom spreading as they dry, gone when it returns. | Pale channel from height over the sea and time since the tide left that height. | 3, 6 | S |
| **Lichen** | Orange on stone that faces the sea wind, green on north faces. A lost walker can read north off a boulder. | In `stone()`: which way the face looks, and distance to the sea. No picture needed. | (ground.js) | S |
| **Frost in the hollows** | Rime only where cold air pools, creeping up the hollow's sides and burned off where a cloud's gap lets the sun through. | `pool` field against a threshold that moves; held back under cloud shadow. | 3, 5, 2 | S |

### The woods

| What you meet | The braver version | How | Engines | Size |
| --- | --- | --- | --- | --- |
| **Stands you can tell apart** | Stands with a history. Each was born after an old fire, so the forest is a patchwork of even-aged blocks with sharp edges. From above the fog you can see where it once burned. | Replace the smooth `age` noise in `standAt` with warped cells, each with its own age and cast; keep the small shift per tree. | 5 | S |
| **Blight** | It spreads. One dead tree, a ring of rust-brown needles round it, grey snags inside the ring, and the ring is a tile wider each real week. | A force with a middle, a start day and a speed; `tint` and `kind` by distance against the front. | 5, 6 | S |
| **A blowdown** | A storm's track: a swathe 40 m wide and 400 m long over a ridge, every trunk laid the same way, root plates up, the old road suddenly open to the sky. | A force gives `lean` near flat and one `leanTurn`; finds.js writes fallen-pine tiles so you climb through it, not ghost through it. | 5 (tiles) | M |
| **Wind-shaped trees** | Whole ridges of them, boughs on the lee side only, and at the tree line low mats that never stand up. The trees point where the weather comes from. | Two new tree shapes (flagged spruce, mat) in `trees.js`, chosen by `open`, turned to the wind. | 5, 1 | M |
| **The lightning tree** | You can see it made. A storm crosses, a flash, and the tallest tree on the rise is split and black from then on. | A storm in the almanac picks its strikes; the tree is a force of one tile with a new shape. | 6, 5, 8 | S after storms |
| **Trees grown round metal** | A row of them, each with a post swallowed in its trunk, in a dead straight line through the wood: an old fence, and it leads somewhere. | One model; finds.js sets them along a line as it does pylons. | (finds, tiles) | S |
| **The other tree** | One broad tree in pale leaf where nothing else is in leaf, standing in a ring of bare ground. | One model, one find; its ring is a dent of zero depth that clears growth. | (finds, tiles) | S |

### Things that fall and move

| What you meet | The braver version | How | Engines | Size |
| --- | --- | --- | --- | --- |
| **Something falls from the sky** | Pieces of the ship are still coming down, along the scar's own line. Every player in the world sees the same streak. You take a bearing from it, count the seconds to the thump to judge how far, and go. There is a real crater, flattened trees pointing away from it, embers you see through the fog, and a core for whoever gets there first. Over three real days it cools; in ten the rime has it; in thirty there are birch at the rim and it is one more find on the map. | Almanac event: place (near the scar's line, by dice), time, size. Streak and flash in the sky pass; sound by distance; a dent, a blast force and a burnt stain appear at the moment; the look is a function of age. Stored: only "core taken, by whom". Feeds quests by name through the gazetteer. | 6, 4, 5, 3, 8 | L |
| **Cloud shadows** | Plus breaks in the cloud: one shaft of low light crossing the fog sea, seen from the Watch, lighting a valley for a minute. | Engine 2's cloud term, with rare gaps where the sun term is raised and the fog's colour lifted. | 2, 1 | S |
| **Snow off the branches** | A gust comes through as a line of white puffs travelling over the wood. Walk under a loaded tree and it dumps. A tree that has dumped is dark for a while, so a line of dark trees is someone's trail. | Each tree instance carries "shaken at" (four bytes); the shader draws rime by time since. Gust fronts and walkers write it; a puff from the mote pool. | 1, 7, 6 | M |
| **A tree falls far off** | A crack, later a thump, and tomorrow it lies across the way and the path goes round it. | Almanac picks a tree in a storm; the host keeps a short list of fallen ones that changes the tile; the client lays the instance down. | 6, 5, 8 (tiles) | M |
| **Birds** | They tell. A flock lifts from a wood 200 m off because another Seeker is under it. Crows sit on the bones and circle over a fresh fall. Near the strange places there are none. | Flocks roost in stands and on finds; the host sends a tiny "stirred here, now" when anything walks into a roost; courses on the card. | 7, 6, 8 | M |
| **Geysers** | A fault goes off in order: from a ridge you see a line of plumes rise one after another along the hot ground, on a rhythm you can learn and walk between. | Each geyser's period and offset from dice and its place along the fault; a column of motes, a wet ring in the memory, a hiss. | 6, 7, 3, 8 | M |
| **The towers signal** | They answer one another. One blinks a count, and across the valley another replies. The count is the days to the next fall, and which towers speak gives its direction. Nobody tells you this. | The lit towers read the almanac's next fall and blink it; a glow that swells with the fog between, not a see-through halo. | 6 | S after falls |
| **Moths at the lit lamp** | They scatter when you step into the light and drift back when you stand still. | Motes on curl noise held to a shell round each lamp in `t.fires`. | 7 | S |
| **Fog in the low ground** | Fog that pours: it fills hollows, spills over a pass like slow water, and from above breaks on the ridges like a sea. | Multiply `fogAmount` by the `pool` field and move the fog's top with the wind's gusts; still closed form, no march. | 1, 5 | M |
| **Dust on the burn** | Small whirlwinds that wander downwind and leave a faint swept line in the ash. | A mote column steered by the wind; it writes the pale channel as it goes. | 7, 1, 3 | S |
| **Pebbles on the cliffs** | They fall when frost lets go, and when somebody is on the ledge above you. | Motes down the face from a point; triggered by the hour and by any walker on a cliff-edge tile. | 7, 8 | S |

### Craters and holes

| What you meet | The braver version | How | Engines | Size |
| --- | --- | --- | --- | --- |
| **The landing site** | The old one, the same rule as a new fall but thirty years on, from the year the ship came down: a wide bowl, trunks still lying outward under the moss, glass at the middle that glints as you move, a pod half in the ground. A new fall will look like this one day, and now you know it. | A find that is a fall thirty years old: dent, blast force, glass as hard sparkle on a world-pixel grid, one model. | 4, 5, 3 (tiles) | M |
| **A sinkhole** | Steep, dark water at the bottom and a cold light under it that beats slowly, in time with the nearest tower. | A deep dent, a small water plane, a glow under it on the towers' clock. | 4, 6 | S |
| **A shaft into the old works** | A square hole, steps down, warm air rising out of it into the cold, a hum. You can go down one flight to a shut door. | Quads left out, one model, steam motes, a sound zone. The door is where the indoors begins later. | 4, 7, 8 (tiles) | M |
| **A drained lake** | Cracked ground, a boat in the middle, and the old shorelines still ringing the slopes above it, one below another. | The tool empties one lake. Cracks are cells drawn in the shader; the shore rings are lines of height. | 3 (tool) | M |
| **A line of shell holes** | A dead straight line over hill and wood, the low ones full of water, and the line starts at a tower. | Dents along a bearing from finds.js; water where a dent's floor is under the wet line. | 4 (tiles) | S |
| **The old mine** | Spoil heaps, rust running from them, a dark mouth in the slope, two rails that end. | Dents that go up, rust drops from them, two models. | 4, 3 (tiles) | S |

### Quietly strange

Each is an engine with one input wrong. None explains itself.

| What you meet | Which input is wrong | Engines | Size |
| --- | --- | --- | --- |
| **Ground where snow never settles** | The heat under it is raised over a small square. No steam, no vent. Frost, rime and salt all stay off it, and the square has straight sides. | 3 | S |
| **Stones that point** | The ring's rule aims every stone at one real place. Three such lines in different valleys cross at one spot, and something is there. | (finds, tiles) | S |
| **The still place** | The wind is zero inside a circle. Crowns do not move, motes hang, snow stays on the boughs, the sound of the air drops away, and no bird will cross it. | 1, 7, 8 | S |
| **The tree with no shadow** | It is left out of the shadow bake, and cloud shadows part round it. | 2 | S |
| **The well in the fog** | The fog is absent in a column. From above, a round hole in the white sea with dark forest at the bottom. | 1 | S |
| **Tracks that begin nowhere** | Footprints in the snow that start in the middle of open ground, walk forty paces and stop. Fresh every day. | 3, 6 | S |
| **The stream that runs the wrong way** | For thirty metres the water's streaks go uphill. | (ground.js, river speed) | S |

### What players leave

| What you meet | How | Engines | Size |
| --- | --- | --- | --- |
| **Tracks** | Yours and everyone's, in snow, ash and frost, for about ten minutes. Written from the paths the host already sends. | 3 | S |
| **Worn paths** | See "Trails" above. The people's roads in land.md were grown by traffic in the tool; these are grown by real feet. | 3, 6 | M |
| **Cairns** | Anyone may start one where none is near and add one stone a day. The model is stacked by rule from the count. A cairn many pass grows tall and goes on the map. | 6 (stored) | M |
| **Cloth on the tied pine** | One strip per Seeker who has tied one. A pine on a busy road is heavy with them. | 6 (stored) | S |
| **Cold camps** | Where a player sat down and left the world, a fire's ashes stay for a day. The "camp" find, made by real people. | 6 (stored) | S |

## The order to build in

Each stage ends with something you can walk out and see.

1. **Wind and shadow.** The wind (1), cloud shadows, the mountains' shadow, tree shadows (2).
   Nothing else changes the whole picture as much, and five later rows read the wind.
2. **The ground's memory.** Engine 3, then rust, vents, lichen, tracks, and the buried town
   (which needs the ruin grammar).
3. **The two fields and the woods.** `open` and `pool` in the tool, forces (5): stands with a
   history, wind-shaped trees, blight, the blowdown, frost, fog that pours.
4. **Dents.** Engine 4, then the landing site, sinkhole, shell holes, mine, shaft, drained
   lake. All the tile changes of stages 3 and 4 go in together as `CHUNK_VERSION` 4.
5. **Flocks, motes and sound.** Engines 7 and 8: birds that tell, moths, dust, pebbles,
   snow off the branches.
6. **The almanac.** The clock, day and tide; geysers; storms, lightning and falling trees;
   then the fall from the sky and the towers that count down to it.
7. **What players leave.** Worn paths, cairns, cloth, cold camps.
8. **The strange.** Last, because each is one line once its engine exists.

## How we know it works

- **The same from everywhere.** Every rule here keeps finds.js's promise: the same tile, the
  same mark, whichever chunk asks, and the same event on host and client. Tests like
  `land-finds.test.js` for the memory's drops, the forces and `events(day)`.
- **Frame time.** Before and after each engine on `tools/bench.mjs`. A budget of one extra
  texture read on the ground and none on trees; if an engine costs more, it is cut back.
- **By eye.** Each stage gets a place in `tools/ground-view.html` picked to show it: a
  pylon on a slope, a ridge, a hollow, the burn's rim.

## What I am not sure of

- **Tree shadows at dusk are long.** The sun is 13 degrees up, so a 30 m pine throws 130 m,
  across three chunks. I would cap them at 60 m and fade the rest, and judge by eye whether
  that reads as dusk or as a mistake.
- **Stored things need a host that remembers.** Cairns, cloth, worn paths and "core taken"
  live in the world's save. Alone that is your own save; shared, it waits on
  [stage 2](stage-2-tailscale.md).
- **The fall from the sky is lore.** That the ship is still coming down in pieces, and that
  the towers know when, is new. [story/lore.md](story/lore.md) has the ship come down thirty years ago and says nothing of pieces left above; decide before it
  is built.
- **A second warm light.** A fresh crater's embers break "the fire is the one warm accent".
  I think a rare one earns it. It could be cold instead.
