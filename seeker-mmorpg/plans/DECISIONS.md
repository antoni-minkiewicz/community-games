# Decisions that hold for every stage

Status: decided on 2026-12-11. Stage 0 and a first playable stage 1 are built on them. These
are the choices the stage plans stand on.
Each one says what we do, why, and what would make us change it.

The plans: [stage 0](stage-0-core.md), [movement](movement.md), [stage 1](stage-1-solo.md),
[graphics](graphics-stage-1.md), [places](places.md), [land](land.md),
[stage 2](stage-2-tailscale.md), [future](future.md).

## The one idea

**Store when, not whether.** A cut tree is not a flag with a countdown that somebody has to
tick down. It is one number: "ready again at tick 48210". A run is not a position sent four
times a second. It is one course: from here, this heading, from this tick.

Everything fast in this design follows from that:

- The simulation does work only for things that are due this tick. A world of 200 000 trees
  that nobody is touching costs nothing.
- The network carries a message only when something changes course. A standing player costs
  nothing. A running player costs one message for the whole run.
- The client knows where things will be, so it draws them smoothly without guessing.
- A world that rested for a week starts again without replaying the week.

## Measured before deciding

A throwaway benchmark on this laptop (Node 22, 2026-12-11) compared the first thing one would
write with what is planned here. The first column is deliberately plain code, so read the
ratios as "what the obvious version costs", not as a promise.

| What | Obvious version | Planned version | Ratio |
| --- | --- | --- | --- |
| A path across a 128 x 128 window | 85.8 ms (A* on objects and text keys) | 0.15 ms (flood on flat arrays) | 560x |
| Clicking a place that cannot be reached | 0.16 ms (flood everything, find nothing) | 0.00001 ms (compare two labels) | over 10 000x |
| One tick, 200 000 trees, 2 000 players, 200 of them busy | 314 µs (visit everything) | 0.6 µs (visit what is due) | 510x |
| Telling 2 000 players what happened this tick | 12.7 ms (build a message per player) | 0.27 ms (write each area once, join per player) | 48x |
| A copy of the whole world state (about 1 MB) | 6.7 ms (to JSON) | 0.05 ms (copy the columns) | 130x |
| A 20-tile walk on the wire | 840 bytes in 20 messages | 30 bytes in 1 message | 28x |
| Waking a world that rested 8 hours | 24 s (replay the empty ticks) | nothing (add to the tick number) | n/a |

At two players none of this is needed. It is chosen now because each of these is cheap to do
from the start and a rewrite to add later.

Where the measurement said the simple way is already free, we take the simple way. Movers
are moved every tick inside the simulation. Only on the wire is a run one message.

The table was measured for click-to-walk on tiles, which was built first and then replaced
by free movement ([movement.md](movement.md)). The path rows now matter for creatures only.
With free movement, 2 000 bots all running cost about 0.5 ms of a tick for the movement
itself.

## Time

- **A tick is 250 ms. Four ticks a second.** The earlier notes said "about half a second".
  That figure comes from games that had to visit everything every tick. Ours does not, so a
  finer grain costs nothing and halves the wait between a click and the world reacting.
- Speeds and durations are content, counted in ticks: running is three tiles a second,
  a gathering attempt every 4 ticks. They get tuned by playing.
- The tick number is the only time the simulation knows. It is a whole number in the save.
  At four a second it lasts 17 years of played time.
- **A world with nobody in it rests.** The tick number stops. Nothing has to be caught up.
  (If we later want trees to grow back while everybody is away, it is one line: add the hours
  to the tick number.)
- Change it if: playing shows the rhythm is wrong. It then needs a save migration that
  rescales every stored tick, so decide during stage 1, before saves matter.

## The simulation

- **Pure.** Files under `src/sim/` use no screen, no network, no clock, no `Math.random`, no
  decimals. A test greps for the forbidden words. This is what lets the same code run in a
  worker, in Node, and in a test, and give the same world each time.
- **Whole numbers only.** Positions (in 1/256 of a tile), headings, amounts, experience,
  chances (as parts per 65 536).
- **State in columns.** Each kind of thing (players, creatures, items on the ground) is a
  table of flat number arrays, one array per field, made by one small module (`table.js`).
  From the field list that module gives us, for free: saving, loading, a hash of the world,
  and a copy of the world in microseconds. Adding a field is one line and one migration.
- **Indexes are derived.** Only the columns are the truth and only they are saved. The list of
  what is due when, who stands in which area, and so on are rebuilt on load. A test saves and
  reloads in the middle of a run and demands the same world as a run that never stopped.
- **Dice without memory.** A random number is a function of (world seed, tick, who, what for).
  There is no generator state to save, and the order in which things are processed cannot
  change anybody's luck.
- **One intent per player per tick**, the latest wins, plus the latest "where I am and where
  I am heading" and a few free ones (chat, moving a stack in the backpack). This bounds the
  work a client can cause.
- **Players do not block each other.** Nobody can be boxed in, a course depends only on the
  map, and the client can move its own character without asking.

## Movement

The whole of it is in [movement.md](movement.md).

- **Free, in any direction.** A mover is a circle that slides along what is solid. The map
  is still a grid of tiles underneath, but a mover never snaps to it.
- **One piece of movement code** runs in the host and in every page, on whole numbers, so
  a course is all anybody has to be told.
- **The page leads, the host follows.** Your page moves you on the key press and says where
  you are when your heading changes. The host walks its copy of you there at walking speed.
  It never jumps, so nobody can go faster than the rules allow.
- **Paths are for creatures.** The flood over tiles (eight directions, no cutting corners,
  a 128 x 128 window, 0.15 ms at worst) and the label of each connected area stay, for
  things that have to find their own way.
- This replaced click-to-walk on 2026-12-11, before anything could be played.

## Feel: what the player notices

The risk in a tick game is that a key seems to be ignored for a moment. We remove that
without adding the heavy machinery of fast games:

- **You move in the frame you press the key.** The page runs the movement code itself.
  Nothing waits for a tick and nothing is rolled back.
- **Other players are drawn one tick behind** the host's time, so their courses are always
  already known and they never stutter.
- The page reads the host's clock from the news itself (the least delayed of the last few
  messages).
- Using something is acknowledged at once: a ring under what E would use, and its name.
- Aim: playable up to 300 ms there and back. Tested without a screen at 0, 150 and 400 ms:
  the host ends exactly where the page is, with no correction.

## Messages

- One protocol, whether the other end is a worker in the page or a server across the world.
  The client cannot tell and must not need to.
- Every message is a short list of whole numbers starting with its kind. Text appears only
  in chat and names. On the wire it is JSON for now, because it can be read in the browser's
  tools. Because the shapes are already flat numbers, changing to a compact binary form later
  touches one file. We change when bots show the network is the limit, not before.
- **A snapshot is just events.** When an area comes into view the host sends the same kinds
  of message it would have sent had you watched everything arrive. The client has one code path.
- **Each area's news is written once per tick** and joined for whoever watches that area.
- No message at all on a tick where nothing you can see changed.
- Reconnecting sends everything in view again. The state is small, so there is no resume logic.

## Areas

- The world is cut into chunks of 32 x 32 tiles. A player hears about the 3 x 3 chunks around
  them, 96 x 96 tiles. With a tilted camera the screen shows further than that. What lies
  beyond is drawn by the rings in [graphics-stage-1.md](graphics-stage-1.md), from the map
  alone, so nothing pops in.

## Places

Decided so that buildings, the inside of ships and flying are additions and not a rewrite.
The whole of it is in [places.md](places.md).

- **A position is four whole numbers: place, x, y, level.** A place is a grid of tiles with
  its own numbering. A level is a storey. In stages 0 to 2 there is one place and one
  level, so both are 0, but the tables, the messages and the save carry them.
- **Every mover has a "rides on" field**, 0 for now. Later a ship's inside is a place that
  rides on the ship, and a ship in formation rides beside its leader.
- A building whose inside fits its outside is part of the land, on levels. A place of its
  own is for what moves or does not fit.
- Flying and fighting between ships stay on the tick: stored courses, targets and dice.
- Change it if: the bench page shows a carried place cannot be drawn steadily. Ships are
  then entered through a link to a place that does not move.

## Saves

- A save is text: JSON with sorted keys and one record per line, so a git diff shows exactly
  what changed and an unchanged world makes no commit.
- **A save holds only what differs from the content.** The map is content and is not saved.
  Trees that are standing are not saved. A save of a small world is a few kilobytes.
- Things are remembered by where they are, not by a number that shifts when the map is edited.
  On load, anything that no longer fits the map is settled: a player inside a new wall is
  moved to the nearest free tile, a cut tree that is no longer a tree is forgotten.
- Every file carries a format number. Loading runs the migrations from that number to the
  current one. Each migration has a test with an old save kept as a fixture. A save newer
  than the code is refused with "update the game".
- The last few minutes of intents are always kept in memory. When a check fails, or when the
  player asks, they are written out with the save they started from. Replaying that file
  reproduces the bug exactly. This is a debugging tool, not the save.

## The client

- Plain modules, no framework, no build step, as the other games here.
- **A WebGL canvas for the world, ordinary page elements for the interface** (backpack,
  chat, skills). Text stays sharp, phones and screen readers get real buttons, and it is
  less code.
- **Low-poly 3D with three.js, and a camera behind the character** that turns freely and
  can be pulled in to first person.
- Mouse and touch through the same pointer events.
- No yellow or gold in the interface. That colour is the Seeker's.

### three.js or our own renderer

The first plan was our own small WebGL2 renderer and no library. We changed to three.js on
2026-12-11, to get to something playable in a day instead of a week.

| | three.js | Our own renderer |
| --- | --- | --- |
| First load | 692 KB for the library, about 170 KB sent compressed. Breaks the 150 KB budget. | About 25 KB |
| Time to a playable world | One day, done | A week or more, with a bench page first |
| Already in this repository | Yes, Low Pass and Soundings carry the same file | No |
| Lights, fog, instancing, picking, camera maths | There | To write and to debug |
| Drawing to the horizon in rings, movers moved on the graphics card, a frame only when something changed | Possible, but against the grain of a scene tree | What it was designed for |
| Risk | Slow on an old phone with a large world | Our bugs in our own maths |

What we gave up: the small first load, and for now "no work while nothing moves" (the page
draws every frame). What stays open: the rings and the other ideas in
[graphics-stage-1.md](graphics-stage-1.md) can be built on three.js where they pay off, and
the drawing sits behind one file (`src/client/gfx/scene.js`), so replacing what is under it
later does not touch the rest of the client.

Change it if: a mid-range phone cannot hold a steady frame once the world is larger than
one small map.

## Content

- **Everything is text that a person or an agent can write and review**: maps as grids of
  characters with a legend, items and skills as JSON. A new area is a pull request that can
  be read in the diff. No map editor is needed to start.
- Names shown to the player live in one strings file, so the Codex can rename everything
  without touching code.

## Who you are

- Solo: nobody asks. Each character is its own save, and the title screen lists them. See
  [modes.md](modes.md).
- A friends' world: see [stage 2](stage-2-tailscale.md).
- Keys made in the browser and signed logins come with the worlds that need them (ours, and
  the browser room). Not before. This keeps cryptography out of stages 0 to 2.

## Dependencies

One: three.js, as a file in `vendor/`, the same one Low Pass uses. The client is static
files. The server and tools use Node 20 or later and nothing from npm, as the other games'
tools do. Tests run with `node --test`.

## Budgets

These are checked by `tools/bench.mjs`. A change that breaks one is a bug.

| What | Budget |
| --- | --- |
| A tick with 2 players | under 0.05 ms |
| A tick with 2 000 bots running and gathering | under 5 ms at the 99th percentile (2% of a tick). **Not met: 8 ms**, see below |
| Traffic to a player who stands still | none, apart from a ping every few seconds |
| Traffic to a player in a busy place | under 2 KB a second |
| First load, before you can move | under 150 KB sent, under one second on a laptop. **Not met with three.js**, see "The client" |
| A frame while walking | under 4 ms on a mid-range phone |
| A frame while nothing moves | no work. **Not met yet**: the page draws every frame |

The 2 000-bot tick was measured on 2026-12-11 at a median of 4.7 ms and 8.4 ms at the 99th
percentile. Movement is a tenth of that. Most of it is writing the news for 2 000 players
who all stand in one 96 x 96 map and so all hear about each other, which a real world
would not do. It is the next thing to look at when player counts matter (see "More players
per world" in [future.md](future.md)).

## The look and the scale (2026-12-11)

The game takes the look of Soundings and Low Pass: low-resolution pixels, flat facets in the
Codex palette, posterized with dither, a drifting fog. It also takes their scale: one tile is
1.5 m, a Seeker 1.6 m, and the trees 20 to 35 m. The map's rock border became forest, and
procedural land goes on past the map into the fog. Low Pass's sound is copied over.
Details: [art-style.md](art-style.md).

