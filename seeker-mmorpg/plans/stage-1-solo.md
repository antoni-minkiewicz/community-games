# Stage 1: solo, in detail

Status: plan, nothing built. Read [DECISIONS.md](DECISIONS.md) and
[stage 0](stage-0-core.md) first.

## What it is

The game in a browser tab, from static files. The host from stage 0 runs in a worker in the
page. The page draws what the host tells it and sends clicks as intents. The save is kept in
the browser.

It is also where the game first becomes visible, so this is the stage where it gets tuned
and where it grows.

## What it is like to use

Open the page. Within a second you are standing in the settlement. Click the ground and you
walk there at once. Click a node and you walk to it and start gathering. The backpack fills.
Close the tab in the middle of anything. Open it tomorrow: you are where you were, with what
you had.

No title screen that has to be clicked through, no name to enter, no account.

## Files added

```
seeker-mmorpg/
  index.html  style.css
  src/
    solo.worker.js             the host in a worker; keeps the save in the browser
    client/
      main.js                  starts everything
      link.js                  the one door to the host: send(intent), onNews(fn)
      clock.js                 estimate of the host's tick and time
      view.js                  the client's picture of the nearby world, as paths and times
      predict.js               your own walk, started on the click
      gfx/render.js            the WebGL2 canvas: rings, movers, markers, the dither pass
      gfx/mesher.worker.js     builds chunk meshes off the page's thread
      gfx/camera.js            tilt, turn, zoom; pointer -> tile
      ground.js                one kept 2D picture per chunk: minimap, far colours, fallback
      input.js                 pointer -> tile -> intent
      panels.js                backpack, skill, chat, as page elements
      store.js                 export and import of the save as a file
  assets/                      the shapes of figures, trees and rocks, as numbers
  tools/
    serve.mjs                  a static server for trying it under a sub-path
    art.mjs                    makes the shapes and the 2D tile pictures from code
    gfx-bench.html             the renderer alone, with counters; answers "to try first"
  CREDITS.md                   what is borrowed from The Seeker and under which licence
```

## How the pieces talk

```
pointer -> input.js -> link.js ==intent==> worker: host -> step
                          predict.js (your walk, at once)
gfx/render.js <- view.js <- link.js <==news== worker: host
```

`link.js` has two ways of connecting, picked by the address of the page: a worker (this
stage) or a socket (stage 2). Nothing above it knows which. `view.js` and `predict.js` have
no canvas in them, so a test can run the whole client in Node against a real host and ask
"where does the client think I am".

## Decisions for this stage

### The worker
- The host runs in a module worker, so drawing never waits for the rules and the rules never
  wait for drawing.
- The worker loads the content itself (maps, items) and gives the page what it needs to draw.
- The clock: one timer aimed at the next tick's due time, corrected each time, so ticks do
  not drift. If the browser held the timer back (a hidden tab), the host runs the missed
  ticks at once, up to five minutes' worth. Because only due things are visited, that is
  quick. Past five minutes hidden, the world rests until you return.

### The save in the browser
- Kept in IndexedDB under this game's own name, since all community games share one web address.
- Written when something changed, at most once a second, and once more when the page is
  hidden or closed. The save is a few kilobytes, so this costs nothing. Closing the tab
  loses a second at worst.
- **One tab at a time.** A second tab would overwrite the first one's save. The page takes a
  browser lock when it starts. A second tab says "the game is open in another tab" and offers
  to take over.
- The page asks the browser to keep the storage. Some browsers still clear a site's storage
  after a week without a visit, so **export to a file** and **import from a file** are in the
  first version, not an afterthought. The file is the same text the git save uses in stage 2.
- A save from a newer version of the game than the page is refused, not guessed at.

### Drawing
The whole plan is in [graphics-stage-1.md](graphics-stage-1.md). In short:

- Low-poly 3D in Low Pass's look, with a tilted camera that turns freely, drawn by our own
  small WebGL2 code. No library.
- The world is drawn to the horizon in four rings, each cheaper than the one before. In
  stage 1 the map is 3 x 3 chunks, so the near ring covers it and the backdrop makes it
  feel large.
- A walk is given to the graphics card once. A cut tree is one number. The page does work
  for a thing only when it changes course.
- A frame is drawn only when something visible changed. Ambient motion steps on the tick.
- Figures, trees and rocks are box shapes made by `tools/art.mjs` from numbers, so they can
  be changed and reviewed as text.
- Each chunk is still drawn once into a 2D picture (512 x 512). Those are the minimap, the
  far ring's colours, and the whole game where WebGL2 is missing.
- The bench page comes first and answers what cannot be known without running it.

### Input
- One click or tap does the usual thing: walk to the ground, use the thing.
- The tile under the pointer is highlighted before the click, and marked on the click.
  A place that cannot be reached is snapped to the nearest one that can, and the marker
  shows where that is.
- A menu of other actions (press and hold, or right click) waits until something has more
  than one action.
- Keyboard: Enter to talk, Escape to close, numbers for backpack slots.

### Your own walk
As in the decisions file: the page finds the path with the same code and starts on the click.
In solo the host's answer comes within one tick and almost always agrees, so this stage is
where the smoothing gets tuned against a perfect connection. A switch in the address
(`?lag=150`) delays every message both ways, so stage 2's conditions can be felt here.

### Phones
- Works in portrait and landscape. The backpack and chat fold into a bar of buttons.
- Touch targets at least 40 pixels. No hover needed for anything.
- Pinch zooms, two fingers turn and tilt the camera.

### Loading
- Everything before the first frame fits in 150 KB: the modules (preloaded in parallel), one
  map, the shapes. The renderer's share is 25 KB.
- All addresses relative, because the site is served from `/community-games/`.
- No fonts that block the first frame.

## Order of work

1. `index.html`, the worker, `link.js`: the page prints the news it receives. *Check: the
   welcome message shows in the page.*
2. The bench page, then `gfx/` and `ground.js`: the map on the screen in the order of work
   of the graphics plan. *Check: a screenshot of the start area, and the bench budgets.*
3. `view.js`, `clock.js`, figures: your character and its walk, drawn from the host's paths.
4. `input.js`, `predict.js`: click to walk, at once. *Check: with `?lag=150` the walk still
   starts on the click and does not jump when the answer arrives.*
5. Gathering shown: the action, the node used up and back, things on the ground.
6. `panels.js`: backpack, skill and level, chat, notes from the host.
7. The save in the browser, the one-tab lock, export and import. *Check: the "done when" below.*
8. Phones: layout, touch, pinch.
9. The loading budget and the frame budget, measured.
10. Launcher: cover picture, card in the root `index.html`, row in the root README, credits.

## Tests

- The client without a screen: a host, a fake clock, `link`, `view`, `predict`. Click, run
  ticks, ask where the client thinks everything is, compare with the host.
- The same with delay and with messages arriving in bursts.
- Save, close, open: the worker is started twice against a fake IndexedDB.
- A screenshot test of the first frame, the way kinetic bounce's tools take theirs, to catch
  a blank page.
- By hand, before calling it done: a real phone, a hidden tab for ten minutes, two tabs at
  once, export and import on another browser.

## Done when

You can open the page from a sub-path, walk, gather until the backpack is full, close the tab
in the middle of a walk, come back, and carry on from that tile. The same on a phone. The
loading and frame budgets hold.

## Then: growing the game

After this, the first slice from the ideas file is finished here, where it can be played:
the second and third skill (refining and making), a store in the settlement, tools with
level requirements, a second area. Each addition is the same four things:

1. a system file under `src/sim/systems/`, with its fields added to a table,
2. its intents and news added to `protocol.js`,
3. a save migration with a fixture,
4. its panel or shape in the client.

Stage 2 gets all of it without work, because it runs the same host.

## What could go wrong

- **The browser clears the save.** Covered by asking for kept storage and by export. A
  reminder to export after the first hour of play is cheap and worth having.
- **The prediction feels wrong** when the host disagrees. Keep it to walking only. If even
  that is fiddly, the fallback is no prediction and an instant marker, which at 250 ms a tick
  is still acceptable.
- **The Codex contradicts the placeholder names or colours.** Names are in one strings file
  and colours are one palette table, so this is an afternoon, not a rewrite.
- **The 3D renderer is too slow on a phone.** The bench page says so before any game code
  depends on it. The fallback is the 2D pictures seen from above, which are built anyway.
