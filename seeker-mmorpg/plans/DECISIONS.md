# Decisions that hold for every stage

Status: decided on 2026-12-11, nothing built. These are the choices the stage plans stand on.
Each one says what we do, why, and what would make us change it.

The plans: [stage 0](stage-0-core.md), [stage 1](stage-1-solo.md),
[graphics](graphics-stage-1.md), [places](places.md),
[stage 2](stage-2-tailscale.md), [future](future.md).

## The one idea

**Store when, not whether.** A cut tree is not a flag with a countdown that somebody has to
tick down. It is one number: "ready again at tick 48210". A walk is not a position sent four
times a second. It is one path with a starting tick.

Everything fast in this design follows from that:

- The simulation does work only for things that are due this tick. A world of 200 000 trees
  that nobody is touching costs nothing.
- The network carries a message only when something changes course. A standing player costs
  nothing. A walking player costs one message for the whole walk.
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

Where the measurement said the simple way is already free, we take the simple way. Walkers
are moved one tile at a time inside the simulation (2 000 of them cost about 6 µs a tick).
Only on the wire is a walk one message.

## Time

- **A tick is 250 ms. Four ticks a second.** The earlier notes said "about half a second".
  That figure comes from games that had to visit everything every tick. Ours does not, so a
  finer grain costs nothing and halves the wait between a click and the world reacting.
- Speeds and durations are content, counted in ticks: walking starts at 2 ticks a tile,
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
- **Whole numbers only.** Positions, amounts, experience, chances (as parts per 65 536).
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
- **One intent per player per tick**, the latest wins, plus a few free ones (chat, moving a
  stack in the backpack). This bounds the work a client can cause.
- **Players do not block each other.** Nobody can be boxed in, paths depend only on the map,
  and the client can know its own path without asking.

## Paths

- Eight directions, no cutting corners, a flood over a 128 x 128 window around the walker,
  on flat arrays that are reused and never cleared. 0.15 ms in the worst case.
- Every walkable tile carries the label of the connected area it belongs to, worked out when
  the map loads. "Can I get there at all" is a comparison of two labels. The client snaps a
  click to the nearest reachable tile before sending it.
- The same module runs in the client. That is what the next section uses.

## Feel: what the player notices

The risk in a tick game is that a click seems to be ignored for a moment. We remove that
without adding the heavy machinery of fast games:

- **Your own walk starts at once.** The client finds the path itself (same code, same map)
  and starts walking on the click. The answer from the host almost always says the same.
  If it starts a tick later, the client shifts speed slightly over the next tiles. If it
  says something else, the client glides to the truth. Nothing else is predicted.
- **Every click is acknowledged at once**: a marker on the tile, a highlight on the thing.
- **Other players are drawn about one tick behind** the host's time, so their paths are
  always already known and they never stutter.
- The client keeps an estimate of the host's clock (a ping every few seconds) to do this.
- Aim: playable up to 300 ms there and back. A relayed Tailscale connection is well inside that.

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
- **A WebGL2 canvas for the world, ordinary page elements for the interface** (backpack,
  chat, skills). Text stays sharp, phones and screen readers get real buttons, and it is
  less code.
- **Low-poly 3D, a tilted camera that turns freely, our own small renderer, no library.**
  See [graphics-stage-1.md](graphics-stage-1.md). A walk is given to the graphics card
  once, as a path and a starting tick, so the page works only when something changes course.
- The ground is also drawn once per chunk into a 2D picture that is kept. Those pictures
  are the minimap and the fallback where WebGL2 is missing.
- Nothing is redrawn when nothing on the screen changed.
- Mouse and touch through the same pointer events. The picture is scaled up by a whole
  number so pixels stay square.
- No yellow or gold in the interface. That colour is the Seeker's.

## Content

- **Everything is text that a person or an agent can write and review**: maps as grids of
  characters with a legend, items and skills as JSON. A new area is a pull request that can
  be read in the diff. No map editor is needed to start.
- Names shown to the player live in one strings file, so the Codex can rename everything
  without touching code.

## Who you are

- Solo: nobody asks. There is one character in the save.
- A friends' world: see [stage 2](stage-2-tailscale.md).
- Keys made in the browser and signed logins come with the worlds that need them (ours, and
  the browser room). Not before. This keeps cryptography out of stages 0 to 2.

## Dependencies

None. The client is static files. The server and tools use Node 20 or later and nothing from
npm, as the other games' tools do. Tests run with `node --test`.

## Budgets

These are checked by `tools/bench.mjs`. A change that breaks one is a bug.

| What | Budget |
| --- | --- |
| A tick with 2 players | under 0.05 ms |
| A tick with 2 000 bots walking and gathering | under 5 ms at the 99th percentile (2% of a tick) |
| Traffic to a player who stands still | none, apart from a ping every few seconds |
| Traffic to a player in a busy place | under 2 KB a second |
| First load, before you can walk | under 150 KB sent, under one second on a laptop |
| A frame while walking | under 4 ms on a mid-range phone |
| A frame while nothing moves | no work |
