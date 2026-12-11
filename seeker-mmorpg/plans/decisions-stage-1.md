# Stage 1: decisions so far

Status: decided in conversation on 2026-12-11, nothing built. These change parts of
[stage-1-solo.md](stage-1-solo.md), [graphics-stage-1.md](graphics-stage-1.md) and
[DECISIONS.md](DECISIONS.md). Where they disagree, this file wins until those are brought in
line.

## Decided

### Wait for stage 0
No stage 1 code is written until stage 0 is committed. Stage 1 runs the real host from the
start: no stand-in host, no local-only walking to throw away later.

### three.js, not our own WebGL2
- This reverses "our own small renderer, no library" in DECISIONS.md and the graphics plan.
- Reason: Low Pass and Soundings are both built on three.js, so their look, pipeline and
  models can be copied instead of rewritten.
- three.js is 692 KB as a file but 171 KB once compressed, which is how GitHub Pages sends
  it (measured with `gzip -9` on `lowpass/vendor/three.module.min.js`).
- **The first-load budget moves from 150 KB to about 250 KB.**
- The ideas in the graphics plan still hold and are done in three.js: the four rings to the
  horizon, the 2D picture per chunk, dither instead of transparency, the floating origin.
  Moving things along paths in the vertex shader still applies to anything the host moves on
  a path (creatures); players are moved per frame (see free movement below).
- The game keeps its own copy of three.js in `vendor/`, the same version as Low Pass's, and
  does not load it from `../lowpass/`.

### A fresh folder, copying modules in
- The client is built in `seeker-mmorpg/` in the plan's layout, not as a copy of either game.
- Specific files are copied from Soundings and Low Pass, trimmed to what is used, and adapted
  to take their input from `view.js` instead of a game loop.
- Each copied file starts with a one-line note naming the game and file it came from.
- Low Pass and Soundings themselves are not touched. Nothing is shared between the games by
  import, so a change here cannot break a published game.

### The first area: a settlement on a warm sea
- A settlement on the shore of a warm sea that does not freeze, at the edge of the Fog Belt,
  with taiga and rocks behind it and steam over the water.
- This fits the world: Low Pass already has open water inside the Fog Belt, kept from freezing
  by the warmth under the ground (`lowpass/src/world/sites.js`).
- From Low Pass: trees, rocks, terrain, water and shore. From Soundings: figures, travellers,
  yaks, gear.
- The frozen sea stays further out, as a later area where fishing lives.
- It still matches stage 0's "water that blocks the way".

### Free movement with WASD, not tiles
- You steer your character directly, like Soundings: smooth, analog, no tile grid for
  movement.
- **Stage 0 changes with this.** Positions stop being whole tiles, walks stop being one
  path message, collision is shapes instead of blocked tiles. Being reworked in stage 0
  itself.
- In stage 1: `predict.js` runs your own movement at once and is corrected by the host;
  `view.js` smooths other players between position updates.

### Camera: third person, zooming to first person
- Third person behind the character, from `soundings/src/actors/camera.js`.
- The wheel zooms; at the near end it becomes first person, and your own figure is hidden.
- Holding the right mouse button turns the camera. The cursor is otherwise free.
- WASD moves relative to where the camera looks.

### Using things: E and click
- **E** uses the nearest usable thing in front of you, which is highlighted with a dither
  outline and a small label ("Cut: Fog pine").
- **Click** uses the thing under the cursor; if it is out of reach, your character walks to
  it first.
- Moving cancels an action.

### No phones
Laptop and desktop only. No phone layout, no touch, no pinch to zoom, no phone frame budget.

## What goes where

```
seeker-mmorpg/
  index.html  style.css
  vendor/three.module.min.js       copied from lowpass/vendor (same version)
  src/
    solo.worker.js                 the stage 0 host in a worker; save in IndexedDB
    client/
      main.js                      starts everything
      link.js                      send(intent) / onNews(fn); worker now, socket in stage 2
      clock.js                     the host's tick and time, estimated
      view.js                      the nearby world; smooths other movers between updates
      predict.js                   your own movement, run at once, corrected by the host
      input.js                     WASD, mouse look (right button), E, click; no touch
      camera.js                    from soundings/actors/camera.js: third person, wheel to first person
      target.js                    nearest usable thing in front (for E), thing under the cursor (for click)
      panels.js  hud.js            from soundings/ui: backpack, skill, chat, notes
      store.js                     export / import the save as a file
      gfx/
        renderer.js  pipeline.js   from lowpass/render: low resolution, whole pixels, dither, pixel size
        build.js  materials.js     the Builder and flat materials (Low Pass and Soundings share these)
        palette.js                 the Codex palette, one table
        terrain.js  water.js       the shore, warm open water, steam; from lowpass/world
        trees.js  rocks.js         Fog Belt pines and rocks with dithered level of detail, from lowpass
        figures.js                 player figure and others, from soundings/actors/player.js
        rings.js                   the far rings and backdrop from the graphics plan, on three.js
  assets/                          fonts (from the root assets/fonts), seeker sprites if used
  tools/serve.mjs                  from lowpass/tools
  CREDITS.md                       three.js MIT, Tektur OFL, The Seeker CC BY 4.0, which files from which game
```

## Dropped from the stage 1 plan

- `gfx/mesher.worker.js`: three.js builds geometry fast enough on the page. The bench page
  says so or not.
- Click on the ground to walk, tile highlight under the pointer, snapping to the nearest
  reachable tile.
- The phone layout, touch targets, pinch and two-finger camera.
- "A frame is drawn only when something visible changed" mostly falls away: you are usually
  moving, so frames are drawn every frame while anything moves or the camera turns, and
  stop when everything is still.

## Still to decide

- How fast you move, and how the host checks movement (speed limit, collision).
- How often positions are sent, and how corrections are smoothed.
- What the bench page measures, now that the renderer is three.js.
- The panels: how much of Soundings' `ui/` comes across as is.
