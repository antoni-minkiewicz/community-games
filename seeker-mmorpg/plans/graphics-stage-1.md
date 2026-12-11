# Graphics for stage 1: seeing far, for almost nothing

Status: partly overtaken on 2026-12-11. The first playable version is drawn with **three.js**
and a camera **behind the character**, not with our own renderer and a tilted camera from
above. Why is in [DECISIONS.md](DECISIONS.md), "The client". What is built is a plain scene:
the land as one mesh, instanced trees and rocks, box figures, fog.

What still holds from this file: the look (low-poly, flat colours), box figures made from
code, a camera that turns freely, and the ideas for seeing far (the four rings, things that
must be seen from far, movers given to the graphics card as courses). None of those is
built. They are what to reach for when the world is larger than one small map, and they can
be built on three.js or under it. What no longer holds: "no library", the 25 KB renderer,
the bench page as the first step, and the 2D pictures as the fallback.

Nothing below is measured. Every number about our own renderer is arithmetic or an
estimate, and is marked. The numbers about Low Pass are read from its code.

This is the drawing plan for [stage 1](stage-1-solo.md). The three open questions at the
end are answered, and the other plans have been brought in line. How the same renderer
serves buildings, the inside of ships and flying is in [places.md](places.md).

## The plan in one paragraph

Low-poly 3D with a tilted camera that can turn, in Low Pass's look (low resolution, whole
pixels, flat colours, ordered dither), drawn with our own small WebGL2 code and no library.
The world is drawn all the way to the horizon in four rings, each cheaper than the one
before. Things that move are given to the graphics card as "from here to there, starting
then", so the processor touches a thing only when it changes course. An important thing is
never drawn smaller than two pixels, so it cannot disappear with distance.

## Why Low Pass could not show far things

Read from `lowpass/src`:

| What | Low Pass | Where |
| --- | --- | --- |
| How far the world exists | 900 m around the ship. Past that there is no ground and no tree at all | `world/chunks.js`, `radius ?? 900` |
| What hides the edge | The fog. It is a wall, not a mood | `render/pipeline.js`, pass B |
| How far a thing can be seen | 150 to 900 m, set by the fog. A site is built at 1 150 m | `artifacts/field.js`, `visibility()`, `BUILD_R` |
| What is seen further than that | Only a pillar of light over rare sites | `DESIGN.md` |
| Where the camera stops | 2 600 m | `ship/camera.js` |
| Building a chunk | On the page's own thread, two a frame, then faded in over 2.4 s | `chunks.js`, `update()` |
| Chunks alive | About 190 (128 m squares in a 900 m circle; arithmetic) | |
| Draw calls | Per chunk: ground, water, and one per tree kind per level of detail. Roughly a thousand a frame before culling (my estimate from the code, not measured) | `chunks.js`, `_set()` |
| The fog | A march of several samples for every pixel, every frame | `pipeline.js` |
| When nothing moves | Still draws every frame | |
| Library | three.js, 692 KB | `vendor/` |

So the answer to "why was it not rendering far enough" is not a setting. There are two
separate causes:

1. **Nothing existed past 900 m.** There was one representation of the world (full
   chunks), it was expensive, so the radius had to be small, so the fog had to hide it.
2. **Small things vanish at low resolution.** The picture is about 360 lines tall. A
   creature 600 m away is thinner than one pixel, so it flickers or is not drawn at all,
   even where the fog would have let it through.

The plan below removes both.

## What we keep from Low Pass

These work and are worth copying outright:

- The look: low resolution scaled up by a whole number, flat-shaded shapes, the Codex
  palette, ordered dither. It is also the cheapest look there is: at a scale of 3 the card
  shades one ninth of the pixels.
- The automatic pixel size (coarser while frames are slow).
- Each tree choosing its own level of detail on the card and dissolving in the dither, so
  no block of forest ever switches at once.
- Nothing see-through, ever. Things appear and go by dither. No sorting, no blending.
- No shadow maps.
- The floating origin (positions sent to the card stay small).

## The one idea, applied to drawing

**Store when, not whether** holds for the picture too.

- **A walk is one upload.** For each thing that moves, the card holds: from which tile, to
  which tile, starting when, lasting how long. The vertex shader works out where it is
  now. The page writes those few bytes when the course changes and at no other time. Two
  thousand walkers cost the processor nothing per frame.
  - A path with corners is cut into straight runs. The client keeps a list of "next run due
    at", exactly as the simulation keeps its list of due things.
  - This is the same path the host already sends. No new message.
- **A cut tree is one number on the card.** Each tree carries "ready again at". The shader
  draws a stump before that time and grows the crown back over the last few ticks. Cutting
  a tree writes four bytes. No chunk is ever rebuilt because something in it changed.
- **Animation is a function of time.** A walk cycle, a chopping swing, water, swaying
  crowns: all worked out in the shader from the clock. There are no bones and no
  per-frame animation code.
- **A floating clock.** A tick number does not fit a 32-bit decimal exactly after a few
  days of play. Times on the card are counted from a base that moves forward now and
  then, as the floating origin does for places.
- **No change, no frame.** If nobody visible is on a path and the camera is still, nothing
  is drawn. Ambient motion (water, crowns, smoke) steps on the tick, four times a second.
  Low frame-rate ambient motion suits pixel art, and a standing player on a phone costs 4
  frames a second and not 60. (To be judged by eye, see "To try first".)

## Four rings

One tile is one metre. Distances are from the player. The numbers are starting points to
be tuned.

| Ring | Reach | The ground and what stands on it | Things that move |
| --- | --- | --- | --- |
| **Near** | 0 to 48 tiles (the 3 x 3 chunks the host already tells us about) | Every tile, every tree and rock in full shape | Full figure, animated, exact path, name on hover |
| **Middle** | to about 160 tiles | Same ground, trees in their ten-face shape, small props left out | A plain figure: one tinted box with a head, no limbs moving |
| **Far** | to the edge of the map | One mesh for the whole map, one corner every 4 tiles. A forest is the ground raised to crown height and coloured as crowns | A mote: two pixels of the thing's colour. Many together: a haze of motes |
| **Backdrop** | past the map | A ring of mountains, ice and fog sea made from noise. Nobody can walk there | Nothing |

How the rings meet:

- The far mesh is always there, under everything. It is the first thing drawn after the
  page opens, so the whole world is visible before any chunk has been built.
- Near and middle chunks dissolve in over it in the dither as the mesher finishes them,
  and the far mesh dissolves out underneath. Nothing pops and there is no edge to hide.
- Fog is now only depth and mood. It is worked out in closed form inside the ordinary
  shaders (thick low down, thin high up), so it needs no pass of its own.

Sizes, by arithmetic:

- The far mesh for a 512 x 512 map: 129 x 129 corners, 32 768 triangles, one draw call.
  For the stage 1 map (96 x 96): 25 x 25 corners.
- It is built from the map the client already has, so it adds nothing to the first load.
- The stage 1 map is only 3 x 3 chunks, so in stage 1 the near ring already covers all of
  it. What makes stage 1 feel large is the backdrop. The middle and far rings are built
  now because they are the same code path as the near ring with cheaper shapes, and
  because adding them later means redoing the transitions.

## Things that must be seen from far

This is the direct answer to the Low Pass problem.

- **Every kind of thing says how far it is seen**, in the content, beside its name: a small
  animal 40 tiles, a person 160, a large creature 400, a beacon the whole map. Distance
  alone does not decide. Importance does.
- **Nothing important is drawn smaller than two pixels.** The vertex shader checks how big
  the thing would be on screen and enlarges it to the minimum. A person 300 tiles away is
  two pixels of their colour, steady, not a flicker.
- **Three shapes, chosen per thing on the card**: figure, plain figure, mote. Same data,
  same draw call, dissolving from one to the next in the dither, as Low Pass's trees do.
- **Beacons.** A short list of things seen from anywhere: smoke over a fire somebody lit, a
  light in a window at night, a pillar over an event, a very large creature. Low Pass did
  this for rare sites only. Here it is a general rule that content can use.
- **The Seeker is the only gold thing in view**, and a beacon. Colours are palette numbers
  (see below), so no other shape can be gold by accident.
- **Crowds.** Past a count per chunk, far people are drawn as a haze and not one by one.
  A busy market seen from a hill reads as busy.

### What the client needs to know about far things

Drawing far things is cheap. Knowing about them is the real question, and it is a network
question. In stage 1 there is nothing to decide: the whole map is inside the near ring.
For larger maps (a note for [future.md](future.md), not built now):

- **A second, wider subscription that hears only course changes**: enter, leave, path. No
  chat, no animations, no items. A far walk is the same 30-byte message as a near one, and
  each area's news is still written once and joined per watcher.
- **Over a count per chunk, the host sends the count** and not the paths. That bounds
  traffic and is exactly what the haze needs.
- **Beacons are sent to everyone**, on arrival and on change. There are a handful.
- The static world needs no messages at all at any distance. It is content.

## How it is drawn

- **Our own WebGL2 code, no library.** three.js alone is 692 KB, against a first-load
  budget of 150 KB, and "no dependencies" is already decided. What we need is narrow: one
  kind of material, no textures on the world, no bones, no list of lights, no scene tree.
  My estimate is about 1 500 lines.
- **Colours are palette numbers.** A corner carries a place, a palette number and a
  shading step: about 8 bytes. The palette is a small table the shader reads. Changing
  the table recolours the whole world at no cost: dusk, night, a season, a place "made
  strange". It also enforces the Codex: there is one gold entry and one thing allowed
  to use it.
- **Flat shading without extra data**, using WebGL2's `flat` values. Corners are shared.
- **One static mesh per chunk** (ground, rocks, walls, baked together) and **one instance
  list per chunk for trees** (they need "ready again at"). Two draw calls a chunk.
- **One draw call for everything that moves**, about 24 bytes a thing.
- **A frame, counted**: up to 25 chunks x 2, the far mesh, the backdrop, the movers,
  markers, and the final dither pass. Under 60 draw calls (arithmetic), against Low
  Pass's rough thousand.
- **Meshes are built in a worker** and handed over without copying. The page's own thread
  never builds anything, so walking into new ground cannot cause a hitch.
- **Chunks outside the view are skipped**, nearest drawn first so hidden pixels are never
  shaded.
- **Light without shadow maps.** The shade under a tree and in a doorway is baked into the
  ground's colour when the chunk is built. Movers get a round dark patch. The sun's angle
  and colour come from the tick.
- **Depth.** The backdrop and far mesh are drawn first with their own depth range, then
  the depth is cleared for the rest, so near things keep exact depth.
- **Clicks need no help from the card.** A click is a line from the camera met with the
  ground in plain code, then snapped to the nearest reachable tile, as already planned.
- **The ground's height is looks only.** The simulation stays whole-numbered and knows
  levels (storeys), not slopes. The height of a tile comes from its kind (water low, cliff
  high) plus a little noise from its position. Ships fly above everything on the land, so
  they never need the ground's height either (see [places.md](places.md)).
- **The camera**: tilted, turns freely, zooms. Tilted low, the horizon is in view, which
  is what all of the above is for. Tilted high, it is nearly the map view. It has three
  habits (outdoors, indoors, flying) and glides between them.
- **Everything is drawn through a table of frames.** Each chunk and each mover says which
  frame it stands in. Row 0 is the land and is the only row in stage 1. Later each visible
  ship is a row, written once a frame, so the people and tiles inside it need no work.
- **Cutting away.** Levels above the player, and walls between the camera and the player,
  dissolve in the dither. Stage 1 has no roofs yet. The shader has the test from the start.
- **The interface stays ordinary page elements**, as decided. Names are page elements
  placed over the near things only, twenty at most.

### People and creatures: the shape

Decided: figures made of a few boxes (body, head, arms, legs), written as numbers in a
file and made by `tools/art.mjs`, as the tiles were going to be. The shader swings the
limbs. They can be reviewed as text, they look right from every side when the camera
turns, and they reduce to a plain box and then to a mote without a seam. Ships are made
the same way, and a ship has to be seen from every side.

Not chosen: the Seeker's own sprites on upright cards. It uses art that exists, but
sprites drawn for one side look wrong once the camera turns, and they need a texture.
The sprites stay in use for the interface: the portrait, the launcher's cover.

## What the 2D plan becomes

The chunk pictures planned in stage 1 (each chunk drawn once into a 512 x 512 picture) are
not thrown away:

- They are the **minimap** and the map screen.
- Shrunk, they give the **far mesh its colours**.
- They are the **fallback** where WebGL2 is missing or the card is lost: the game stays
  playable seen from above. `view.js` has no canvas in it, so it does not know or care.

## Where "100 times better" would come from

Not one trick. These multiply, and none is measured yet.

| What | Low Pass | Here | Kind of gain |
| --- | --- | --- | --- |
| How far the world exists | 900 m | The whole map and a backdrop | No edge at all |
| How far a thing is seen | 150 to 900 m, fog decides | Its own distance, never under two pixels | Never lost |
| Draw calls a frame | About a thousand (estimate) | Under 60 (arithmetic) | About 15x |
| Fog | A march per pixel | Closed form, no pass | A whole pass gone |
| Processor work per mover per frame | Some | None | The page stops scaling with the crowd |
| Building new ground | Page thread, visible as a 2.4 s fade | A worker, and the far ring is already there | No hitch |
| Standing still | Full frame rate | 4 frames a second, or none | 15x on a phone's battery |
| Code sent | 692 KB library | None | Inside the 150 KB budget |

## Budgets

The two that exist stay as they are: a frame while walking under 4 ms on a mid-range
phone, and no work while nothing moves. To add, all checked by one bench page
(`tools/gfx-bench.html`: a made-up 512 x 512 map, 2 000 walkers, counters on screen):

| What | Budget |
| --- | --- |
| Draw calls a frame | under 60 |
| Page-thread time a frame with 2 000 movers in view | under 0.5 ms |
| Page-thread time to take in one new chunk | under 1 ms (building is in the worker) |
| From page open to the whole world visible as the far ring | under one second on a laptop |
| Renderer code sent | under 25 KB |
| Card memory | under 64 MB |

## To try first

Seven things I cannot know without running them. The last three are for
[places.md](places.md) and are tried now because the answers shape the renderer. They are the first step, on the bench
page, before any game code depends on the answers:

1. That a mid-range phone draws about 300 000 flat triangles at 640 x 360 inside 4 ms.
   If not: fewer faces per tree in the near ring, and the middle ring starts closer.
2. That two-pixel motes read as "somebody is over there" and not as noise. If not: only
   beacons and large things are kept in the far ring.
3. That ambient motion at four steps a second looks meant. If not: 12 a second while the
   page is in front, and still nothing when it is not.
4. That dissolving between the three shapes of a mover in the dither is not distracting in
   a crowd. If not: switch shape only while the thing is standing still.
5. That a roof and the near walls cutting away in the dither read as "I am indoors" and
   do not flicker when the camera turns. If not: cut whole walls, not pixels.
6. That people walking on a platform that moves stay steady at low resolution, with the
   camera riding the platform. If not: the inside of a moving ship is drawn at rest and
   the world outside is drawn as moving.
7. That a ship steered by hand with at most four changes of course a second feels like
   flying. If not: flying is by commands only (fly there, follow, circle).

## Order of work

1. The bench page with the far mesh, the backdrop, the final dither pass, the camera and
   the table of frames. Answer "to try first" 1.
2. Chunks from the mesher worker, dissolving in. Trees as instances with "ready again at".
3. Movers from stored runs, the three shapes, the two-pixel rule. Answer 2 and 4.
4. Light from the tick, baked shade, ambient steps. Answer 3.
5. Wire it to `view.js`. The 2D pictures become the minimap and the fallback.
6. On the bench page only, not in the game: a roof, a moving platform, a ship steered by
   hand. Answer 5, 6 and 7.

## What this changed in the other plans

Applied on 2026-12-11:

- [stage-1-solo.md](stage-1-solo.md), "Drawing": now points here. `draw.js` became the
  renderer, the mesher worker and the 2D pictures.
- [DECISIONS.md](DECISIONS.md), "The client": a WebGL2 canvas for the world, with the 2D
  pictures as fallback. "Areas": the rings replace "nothing pops in".
- [future.md](future.md): the wider subscription, the count per chunk and the beacon list.
- [IDEAS.md](../IDEAS.md), "Look": settled as low-poly 3D.

## Decided

The three questions this file ended with, answered on 2026-12-11:

1. **3D with a tilted camera.** Far things only matter if the horizon can be seen, and
   ships, roofs and decks cannot be shown from straight above.
2. **Box figures made from code.** Sprites on cards look wrong once the camera turns.
3. **The camera turns freely.** Flying needs it, and indoors it is how you look behind a
   wall. Quarter turns would only have saved us from drawing things from odd angles, and
   box figures have no odd angles.

Change them if: "to try first" 1 fails badly on a phone even with fewer faces. The 2D
pictures are then the game and not the fallback, and flying is seen from above.
