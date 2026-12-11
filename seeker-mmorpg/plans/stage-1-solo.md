# Stage 1: solo, in detail

Status: a first version is built and can be played (2026-12-11). See "What is built" below.
Read [DECISIONS.md](DECISIONS.md), [stage 0](stage-0-core.md) and [movement.md](movement.md)
first.

## What it is

The game in a browser tab, from static files. The host from stage 0 runs in a worker in the
page. The page draws what the host tells it and sends clicks as intents. The save is kept in
the browser.

It is also where the game first becomes visible, so this is the stage where it gets tuned
and where it grows.

## What it is like to use

Open the page. Within a second you are standing in the settlement, seen from behind. WASD
moves you at once, the mouse turns the camera. Go up to a shrub and press E, and you start
gathering. The backpack fills.
Close the tab in the middle of anything. Open it tomorrow: you are where you were, with what
you had.

No account. Changed on 2026-12-11: there is now a title screen with Story and Test, and
Story has a character to make. Enter on the title still puts you back where you were. See
[modes.md](modes.md).

## What is built

```
seeker-mmorpg/
  index.html  style.css
  vendor/three.module.min.js   the same file Low Pass uses
  src/
    solo.worker.js             the host in a worker; keeps the save in the browser
    client/
      main.js                  starts everything; turns the host's news into the picture
      link.js                  the one door to the host: send(message), onNews(fn)
      me.js                    your own character, moved every frame; says where it is
      view.js                  everybody else, as courses, drawn one tick behind
      input.js                 keys, mouse, touch stick, pinch
      panels.js                backpack, skill, talk, notes, the small map
      gfx/scene.js             three.js: the land, trees, figures, the camera
      gfx/palette.js           the colours by name
  tools/serve.mjs              a static server for playing locally
```

To play: `npm run serve` in `seeker-mmorpg/`, then open <http://localhost:8150/>.

Working: moving and sliding, the camera (third person, first person when pulled all the
way in), gathering with E or a click, the backpack, dropping and taking, the skill and its
level, talk, the small map, the save in the browser with one tab at a time, export and
import of the save, a touch stick and pinch, and `?lag=150` to feel a slow connection.

Not yet: the launcher card and cover, the credits file, a check on a real phone, the
loading and frame budgets, the 2D fallback where WebGL is missing, and everything in
[graphics-stage-1.md](graphics-stage-1.md) beyond a plain scene.

## How the pieces talk

```
keys, pointer -> input.js -> me.js (you move, this frame) ==GO==> worker: host -> step
                                         link.js <==news== worker: host
gfx/scene.js <- main.js <- view.js (everybody else, from their courses)
```

`link.js` has one way of connecting for now: a worker. Stage 2 adds a socket, picked by the
address of the page, and nothing above it knows which. `me.js` and `view.js` have no canvas
in them, so a test runs them in Node against a real host and asks "where does the page
think I am" (`test/client.test.js`).

## Decisions for this stage

### The worker
- The host runs in a module worker, so drawing never waits for the rules and the rules never
  wait for drawing.
- The worker and the page each load the content (the second load comes from the browser's
  cache).
- The clock: one timer aimed at the next tick's due time, corrected each time, so ticks do
  not drift. If the browser held the timer back (a hidden tab), the host runs the missed
  ticks at once, up to five minutes' worth. Past five minutes hidden, the world rests until
  you return.

### The save in the browser
- Kept in IndexedDB under this game's own name, since all community games share one web address.
- Written when something changed, at most once a second, and once more when the page is
  hidden or closed. Closing the tab loses a second at worst.
- **One tab at a time.** A second tab would overwrite the first one's save. The page takes a
  browser lock when it starts. A second tab says "the game is open in another tab" and offers
  to take over.
- **Export to a file** and **import from a file** are in. The file is the same text the git
  save uses in stage 2. Still to do: asking the browser to keep the storage, and a reminder
  to export.
- A save from a newer version of the game than the page is refused, not guessed at.
- Coming back to a character that was saved in the middle of a run, you stand.

### Drawing
- Low-poly 3D with three.js. Why three.js and not our own renderer is in
  [DECISIONS.md](DECISIONS.md), "The client".
- The land is one mesh made from the map when the page loads. Rock rises the deeper into it
  you look, so the edge of the map reads as hills. Slopes lie inside the blocked tiles, so
  what looks walkable is walkable.
- Trees, rocks and shrubs are instances. Figures are boxes.
- The page draws every frame for now.

### Input
- WASD or the arrows move you, and W is away from the camera. Drag turns the camera, the
  wheel brings it closer, all the way in is first person.
- E, or a click on the thing, uses what is within reach (Space jumps: a hop others see, which changes nothing). A ring on the ground and a
  line of text say what that would be.
- Enter to talk, Escape to leave the box.

### Your own movement
As in [movement.md](movement.md): the page moves you itself and tells the host. `?lag=150`
in the address delays every message both ways, so stage 2's conditions can be felt here.

### Phones
- The lower left of the screen is a stick, the rest turns the camera, two fingers pinch.
- The backpack folds into a button. Touch targets at least 40 pixels.
- Not yet tried on a real phone.

### Loading
- All addresses relative, because the site is served from `/community-games/`.
- No fonts are loaded.
- The 150 KB budget is not met: three.js alone is more.

## Order of work from here

1. Play it and tune: speed, reach, the camera, how gathering feels.
2. A real phone, a hidden tab for ten minutes, two tabs at once, export and import on
   another browser.
3. Launcher: cover picture, card in the root `index.html`, row in the root README, credits.
4. Ask the browser to keep the storage. A reminder to export.
5. The loading and frame budgets, measured, and what to do about the first one.
6. Then the game grows (below).

## Tests

- The client without a screen (`test/client.test.js`): a real host on a fake clock, frames
  of 16 ms, messages delayed by 0, 150 and 400 ms. A straight run and thirty seconds of
  turning into trees and walls. The host ends exactly where the page is, another page
  watching sees the same, and the host never corrects the page.
- Checked by hand in Chrome on 2026-12-11: moving, gathering, dropping and taking, talk, and
  closing and reopening the page.
- Still to write: the worker started twice against a fake IndexedDB, and a screenshot test
  of the first frame to catch a blank page.

## Done when

You can open the page from a sub-path, walk, gather until the backpack is full, close the tab
in the middle of a run, come back, and carry on from that spot. The same on a phone. The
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
- **The host disagrees with the page** about where you are. It has not happened in the
  tests. If it does in play, you see a small jump, and [movement.md](movement.md) says what
  to do about it.
- **The Codex contradicts the placeholder names or colours.** Names are in one strings file
  and colours are one palette table, so this is an afternoon, not a rewrite.
- **three.js is too slow on a phone** once the world is larger. The drawing sits behind one
  file, so what is under it can change.
