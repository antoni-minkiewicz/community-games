# Seeing far from the air

Status: written 2026-12-11; a first pass built the same day (see "What is built" at the end). Numbers marked *measured* were
measured today; every other number is arithmetic or a starting point to tune.

This comes before [living-land.md](living-land.md). That plan adds things to see. This one
makes it possible to see them from a ship: today the land from the air is one dark shape.
Read [graphics-stage-1.md](graphics-stage-1.md) ("Four rings", "Things that must be seen
from far") and [land.md](land.md) ("Fog is a layer with a top") first. This plan is those two
ideas carried out for flight.

## What is wrong today

I took pictures from 70 m and 110 m up with `tools/ground-view.html?up=70`. They show a
near-black slope with trees as thin black slivers on it, and past a few hundred metres one
flat tone. There are five causes, and the first two do most of the harm.

| # | Cause | Where | The numbers |
| --- | --- | --- | --- |
| 1 | **A far tree and the ground under it are the same dark tone.** Past 140 m a spruce is a five-sided spire coloured `0x2a2f32` and `0x21252c`. The forest floor is pulled 35% towards `0x2a2f32`. The rime that makes near trees pale is only put on faces that look up (`n.y > 0.35`), and a spire's faces look sideways (about 0.15), so far trees get none. | `trees.js` (lod 2), `terrain.js` (`T.shade`), `materials.js` (rime) | Crown, floor and shadow are all within a few steps of black. |
| 2 | **The ship always flies inside the thickest fog.** The fog is thickest below 150 m above the sea and a ship flies at most 70 m over the treetops. Sight there is about 100 m, and at 380 m the fog is a wall. | `fog.js` (`DENSITY`, `FAR`, `FOG_BASE`), `ship.js` (`high`) | From 100 m up, the ground straight below is already at the end of sight. |
| 3 | **Trees stop at 432 m.** The near land is 9 chunks each way. Past it is the horizon mesh: one corner every 96 m, one flat colour, no trees. | `terrain.js` (`RADIUS`), `horizon.js` | Between 432 m and the mountains there is nothing to look at. |
| 4 | **Detail goes by distance along the ground, not by size on the screen.** The chunk under the ship is drawn in full detail from 100 m up, where it is wasted, and chunks are made in rings round the ship, not ahead of where it is going. | `terrain.js` (`distTo`, `update`) | A kestrel with boost does about 64 m/s: more than a chunk a second, with 7 ms a frame to make them. |
| 5 | **Nothing separates one crown from the next.** No shadow on the ground, no edge between a tree and the tree behind it. | all | Even lit well, a wood would read as one mass. |

Two facts that set the scale:

- At the standard picture (300 pixels tall, 52° view) one pixel covers 1 m at 300 m, 3.3 m
  at 1 km and 6.5 m at 2 km. A grown pine's crown is about 8 m across. So **single trees can
  be told apart to about 1.5 km**; past that a wood can only be a texture.
- A chunk takes **1.4 to 2.9 ms to make** and holds **109 trees on average, 434 at most**
  (*measured*, in Node, on 512 chunks in and round the playable window). Trees to 1.5 km is
  about 4 000 chunks and 430 000 trees: eight seconds of making, so it cannot be done on the
  page, and it cannot be one mesh per kind per chunk as now.

## Five rules

1. **Light before distance.** A black tree drawn twice as far is still black. Stage 1 touches
   no distances at all.
2. **A wood is pale dots on a dark floor.** Snow and rime lie on the tops; the floor is in
   shade. That is how taiga reads from the air, and it is the opposite of today, where both
   are dark.
3. **Size on the screen decides.** What is drawn, and in what shape, goes by how many pixels
   it covers. Nothing that matters is thinner than a pixel and a half, so nothing flickers.
4. **Nothing pops.** One tier dissolves into the next in the dither the game already has
   (`bayer4`), across a band, never at a line.
5. **The page makes nothing far.** Far land is made in a worker and arrives as finished
   buffers. The page's cost per frame does not grow with how far you see.

## The rings, as they would be

| Ring | Reach | Ground | Trees | Made by |
| --- | --- | --- | --- | --- |
| **Near** | to 140 m | Every tile, as now | Full and simple shapes, as now, swaying | The page, as now |
| **Middle** | to 430 m | Two and four tiles a quad, as now | The far tree (below), one draw per chunk | The page, as now |
| **Far** | to 1.6 km | Blocks of 4 x 4 chunks (192 m), eight tiles a quad | Every real tree, as the far tree, one draw per block, standing still | A worker |
| **Wood shell** | to 6 km | The land's own height field (one value per 24 m) | No trees: the wood is the ground raised to crown height at its edges and speckled with crown-sized dots by the shader | Once, at load |
| **Horizon** | the whole land | As now | None | As now |

## Everything we build

Size: S is under a day, M a few days, L a week or more.

### Light and tone

| What you see | How it is made | Where | Size |
| --- | --- | --- | --- |
| **Each tree has a pale top and a dark foot** at every distance. | Rime goes by height in the crown (`vLocalY`) as well as by which way the face looks, so the far spire gets it. The far shapes get vertex colours that run from dark at the skirt to pale at the tip. | `materials.js`, `trees.js` | S |
| **A far tree with a shape.** Two stacked tiers and a cap, eight to ten triangles, in place of the five-sided spire. From above it shows a pale middle and a dark ring. | New lod 2 for spruce, fir, old pine. | `trees.js` | S |
| **Stands you can tell apart from a kilometre.** | The stand's cast (`standAt`: hue, age, fir) is already on every tree but is multiplied into near-black. Widen it at distance: far trees take more of the stand's colour and less of their own. | `terrain.js`, `stands.js` | S |
| **The floor of a wood is darker than its crowns, and open ground is paler than both.** | Keep the shade under trees, lift moss and snow in the open by a step. Checked in pictures, not by taste. | `terrain.js`, `ground.js` | S |
| **Ridges stand one behind another**, each paler than the one before. | The haze term in the fog is made stronger while aloft, so tone falls off with distance even in clear air. | `fog.js` | S |

### Fog for flying

| What you see | How it is made | Where | Size |
| --- | --- | --- | --- |
| **Climb, and the land opens.** On foot nothing changes. From the air the fog is a pale floor lying among the trunks and in the hollows, with crowns standing out of it. | Two fogs in the same closed form. The **layer** (as now, to the fog top) becomes thin haze. The **ground fog** is thick and has its own top a few tens of metres over the ground, read from the land's fog field (`fog.png`), so it needs the ground's height at each point: a small height texture round the camera. | `fog.js`, a new height texture | M |
| **Fog country keeps its secret.** Over the fog pines the ground fog is 60 m deep: you see a white floor, the tallest crowns and the towers. Over the warm shore it is 10 m: you see everything. | The same field. No new rule. | `fog.js` | (in the row above) |
| **The wall at 380 m is for walkers only.** | `uFogFar` applies by how deep the eye is in the ground fog, eased over the first 30 m of climb. | `fog.js` | S |

### Telling trees apart

| What you see | How it is made | Where | Size |
| --- | --- | --- | --- |
| **A thin pale line between a crown and what is behind it.** | One pass over the finished picture: where depth jumps between neighbouring pixels, the nearer pixel's edge is taken a step towards the fog colour. The picture is drawn into a target with a depth texture first. At 300 pixels tall this costs almost nothing. | `pixel.js`, a new `edge.js` | M |
| **Trees throw shadows on open ground**, so a lone tree is a dot and a stroke. | A texture that wraps round the camera, one texel per tile: how tall the tree on that tile is. The ground shader looks a few steps towards the sun and darkens if a crown is in the way. This is the tree shadow of living-land engine 2, done once for both plans. | new `canopy.js`, `ground.js` | M |
| **No flicker.** A far tree is never thinner than a pixel and a half. | The vertex shader widens it to the least size, as graphics-stage-1 says for anything that matters. | `materials.js` | S |

### Further

| What you see | How it is made | Where | Size |
| --- | --- | --- | --- |
| **Detail where you look.** | Tree and ground detail go by the true distance from the eye, height included. Chunks are made ahead of the ship's heading first. Far trees are one buffer and one draw per chunk, whatever their kinds. | `terrain.js` | M |
| **Real trees to 1.6 km.** | A worker runs the same `makeChunk` and `treeAt` and sends back, per block of 4 x 4 chunks, a ground mesh and one list of trees (place, height, width, colour). The page only uploads them. About 170 ms of worker time for each second of flight at full speed, by the measured chunk cost. | new `far.worker.js`, new `far.js` | L |
| **Woods to 6 km.** | One mesh from the land's height field and ground kinds, with the camera's surroundings sunk as the horizon is now. The shader speckles it with dots the size of crowns in the stand's colours, and wood edges are raised to crown height so a clearing is a real step down. It is drawn at load, before any chunk, so the land is never empty. | new `shell.js`, replaces the inner part of `horizon.js` | L |
| **A setting: how far you see.** Near, far, farthest; and auto steps back when frames are slow, before it coarsens the pixels. | `settings`, `pixel.js` (`adapt`) | S |

### Things that show from far

| What you see | How it is made | Where | Size |
| --- | --- | --- | --- |
| **Fires, lit lamps and tower lights as points**, seen through fog further than any surface: the camp from across the bay. | One small instanced mesh of two-pixel points, each with its own reach. The lists exist (`terrain.fires`); the far ones come from the land's marks. | new `lights.js` | M |
| **Rivers, roads and the shore as lines** on the far ground. | The land's lines (`land.lines`) drawn into the far blocks' and the shell's colour. | `far.js`, `shell.js` | M |
| **Big things stay.** The wreck, pylons, towers and great bones are drawn as plain shapes to 2 km. | Each kind says how far it is seen, in the legend. Far blocks carry a short list of them. | `legend.json`, `far.js` | M |

## The order to build in

Each stage ends with a picture from `ground-view.html?up=70` to put beside today's.

1. **Light the trees.** All of "Light and tone". No distance changes. This alone should end
   the black shape.
2. **Fog for flying.** The two fogs and the height texture.
3. **The edge line and the least size.**
4. **Detail where you look**, and one draw per chunk for far trees.
5. **Far blocks to 1.6 km**, with the setting.
6. **The wood shell to 6 km.**
7. **Lights, lines and big things.**
8. **The tree-height texture and tree shadows**, together with stage 1 of living-land (wind and
   shadow), which wants the same texture.

## How we know it works

- **Pictures.** The same three eyes before and after each stage: straight down from 70 m,
  across a wood from 70 m, across the bay from 110 m.
- **A flight bench.** `ground-view.html` learns `?fly`: the eye runs a fixed course at
  64 m/s and the page reports frame times, draw calls, triangles and how far behind the far
  blocks fall.
- **Budgets to hold**, to be set from a first measurement of today: I could not get a frame
  time out of the headless browser today, so today's cost from the air is not known.
  Starting points: draw calls under 250 aloft, triangles in view under 1.5 million on
  "far", page time to take in a far block under 1 ms.
- **A test** that the far tree list for a chunk is the same trees `terrain.js` draws, so the
  two can never disagree about where a tree stands.

## What I am not sure of

- **The fog is yours to decide.** [land.md](land.md) says fog decides how far you see, and
  fog country is meant to be a danger. If a ship sees over the fog, flying scouts the land.
  My answer is the ground fog by region above: the open shore shows, fog country stays white.
  But it is a change to what fog is, so stage 2 waits for your yes. Stage 1 does not depend
  on it.
- **You cannot fly far yet.** A ship is turned back 250 m past the 768 m playable window
  (`fleet.js`). Seeing 6 km does not make the land flyable; that is a rules question for
  later. Trees past the window come from the same land function, so they are real.
- **Phones.** 430 000 far trees is too many triangles for a phone. "Near" must stay what
  the game is today, and auto must choose it there.
- **The first eight seconds.** The far blocks fill in from near to far after you arrive. The
  wood shell is underneath until they do; whether the change from dots to trees is seen is
  a thing to judge by eye.
- **Which tree shape reads best at four pixels** can only be found by trying three and
  looking.
- **The edge line** may look drawn-on at the near trees. It may need to start only past
  60 m.

## What is built (2026-12-11, first pass)

- **Stage 1, light the trees:** built. Rime by height in the crown, new far shapes (spruce 8
  triangles, fir 10), stand tint widened with distance, darker wood floor, paler open ground.
- **Stage 2, fog for flying:** built. Ground fog with its depth from the land's fog field, thin
  haze aloft, the 380 m wall only for walkers, ridges hazier aloft (`fog.js`, `wrap.js`).
  The fog field makes the warm shore by the start the foggiest place in the window, the
  opposite of what this plan guessed; it follows the field (`GROUND_FOG`, `FOG_FIELD`).
- **Stage 3, edge line and least size:** built (`edge.js`, `?edge=0` turns it off); the line is
  not yet judged by eye.
- **Stage 4, detail where you look:** built; one draw per chunk for far trees.
- **Stage 5, far blocks to 1.6 km:** built, in two workers, with the "how far you see" setting
  (`sight`: near, far, farthest; auto steps it back before the pixels).
- **Stage 6, wood shell to 6 km:** built (`shell.js`), not yet judged by eye.
- **Stage 7:** lines and big things built; `lights.js` is written but not wired into the scene.
- **Stage 8, tree shadows:** built (`canopy.js`).

Left: wire `lights.js`; the far trees and far ground (`grove.js` `treeTone`, the far tree
shader) still copy the old tree tone and rime, so stage 1's light must be carried over to them
by hand; draw calls aloft are 270 to 385 against 250; the canopy's first fill is a 200 to
300 ms hitch on arrival; the picture is still dark overall.
