# Stage 0: the shared core, in detail

Status: built on 2026-12-11, then changed the same day from click-to-walk to free movement.
Where this file still says walking, paths or clicks, [movement.md](movement.md) is the newer
one. Read [DECISIONS.md](DECISIONS.md) first.

## What it is

Everything that solo and multiplayer have in common, with no screen and no network:

1. **The simulation**: the rules.
2. **The protocol**: the list of messages.
3. **The host**: the loop that feeds intents to the simulation each tick and hands the right
   news to each player. This was not in the first outline. It belongs here because the worker
   in stage 1 and the server in stage 2 would otherwise each write their own, and those two
   copies are exactly where solo and multiplayer would drift apart.
4. **The save**: world to text and back.

After this stage, stage 1 adds a screen and a place to keep the save, and stage 2 adds a
socket and another place to keep the save. Neither adds rules.

## The first slice of game

Small on purpose. It has to exercise every part once.

- One area of 96 x 96 tiles (3 x 3 chunks): a settlement, a stand of things to gather, water
  that blocks the way.
- Walking.
- One gathering skill with one kind of node. An attempt every 4 ticks, a chance that grows
  with level, the node is used up after a few successes and is ready again later.
- A backpack of 28 slots. Items stack or do not, by kind. Drop on the ground, pick up.
- Experience and levels for that one skill.
- Saying something to those nearby.

Names are placeholders until the Codex has been read. In code things have plain ids.

## Files

```
seeker-mmorpg/
  package.json                 "type": "module", scripts: test, bench
  src/
    sim/
      table.js                 a table of columns from a field list; save, load, hash, copy
      rng.js                   dice without memory: rand(seed, tick, who, what)
      map.js                   content -> chunks of flat arrays, blocked flags, area labels
      path.js                  the flood over tiles; for creatures later
      motion.js                free movement; also run by every client
      world.js                 makes a world from content and a save; holds the tables
      step.js                  step(world, intents) -> changes
      systems/move.js          following the page's claimed position, arriving
      systems/gather.js        attempts, success, using up a node
      systems/pack.js          the backpack, the ground
      systems/talk.js          chat, checked and cut to length
      save.js                  world <-> text, format number, migrations
    protocol.js                message kinds, their fields, the protocol number
    host/
      host.js                  the tick loop, players joining and leaving
      areas.js                 who watches which chunk, news written once per chunk
      recorder.js              the last minutes of intents, for replays and bug reports
  content/
    maps/start.map.txt         the first area, as characters
    legend.json                character -> tile, blocked or not, node kind
    items.json  skills.json  nodes.json  strings.json
  tools/
    bench.mjs                  checks the budgets
    bot.mjs                    a player made of code: walks, gathers, talks
  test/
```

### The shape of the main pieces

```
createWorld(content, save | null) -> world
step(world, intents) -> changes        intents: [[player, kind, ...numbers]]
toSave(world) -> { world, players }    fromSave(content, save) -> world
hash(world) -> number

createHost({ world, clock, onSave }) -> host
host.join(who) -> session              session.send(intent)   session.onNews(fn)
host.leave(session)
host.tick()                            the wrapper calls this when the clock says so
```

The host takes its clock and its storage from outside. In the worker they are the browser's.
In the server they are Node's. In tests they are fake, so a test can run an hour of play in
a few milliseconds.

`changes` is a list of flat messages, each marked as either "for everyone watching chunk C"
or "for player P only". The host does nothing clever with them: it sorts them into the
outboxes.

### State

| Table | Fields |
| --- | --- |
| players | place, x, y, level, rides on, facing, the path being walked (up to 128 tiles) and how far along, goal (kind and place: what to do on arriving), busy-until tick, the action being repeated and its target, experience per skill |
| backpacks | 28 x (item kind, amount) per player |
| ground | place, x, y, level, item kind, amount, gone-at tick |
| nodes | not a table: one "ready at tick" per node of the map, and how many successes are left |

Plus the tick number and the seed. That is the whole world.

Place, level and "rides on" are 0 everywhere in this stage. They are in the tables, the
messages and the save from the start because adding a field to every position later is a
rewrite, and [places.md](places.md) needs them. Chunks are named by place, then x and y.
The messages below write a position as "x y" for short.

### The loop inside `step`

1. Take each player's intent. Check it (in reach, own it, level enough, place exists). A bad
   intent is dropped and the player is told once. It never throws.
2. Run what is due this tick, and only that, from the list of due things: the next tile of
   each walk, the next attempt of each gatherer, items on the ground timing out.
3. Return the changes.

"Gather that node" is one intent. The simulation walks the player to a tile next to it and
starts when they arrive. The client does not have to send two things in the right order.

The order players are handled in rotates with the tick, so nobody always goes first.

## Messages for the first slice

| From the client | Meaning |
| --- | --- |
| hello | protocol number, who I am |
| walk x y | go there |
| use x y | do the usual thing with what is there (gather it, pick it up) |
| move a b | swap two backpack slots |
| drop slot | put it on the ground |
| say text | talk to those nearby |
| ping t | for the clock |

| From the host | Meaning |
| --- | --- |
| welcome | protocol number, a hash of the rules and content, the tick now, tick length, which one is you |
| tick n, ack | the tick this news belongs to, and the last intent of yours that was handled |
| enter / leave | somebody or something came into or went out of view |
| move | who, tick, where, the heading, a point to go to first |
| stop | who, where they now stand |
| act | who, doing what, to what, since when, how often |
| node | where, ready at which tick |
| ground / ground gone | an item appeared on or left the ground |
| pack (to you only) | slot, item, amount |
| xp (to you only) | skill, total |
| said | who, text |
| note (to you only) | "you cannot reach that", "your backpack is full" |
| pong | for the clock |

## Order of work

Each step ends with something that can be run.

1. `table.js`, `rng.js`, with tests. *Check: a table saved and loaded hashes the same.*
2. `map.js` and the first map. *Check: a test prints the map back from the arrays and gets
   the same characters.*
3. `path.js`. *Check: on 1 000 random maps it finds a path of the same length as a slow,
   obviously correct search, and says "unreachable" for the same pairs.*
4. `world.js`, `step.js`, walking. *Check: a recorded list of walk intents gives a known hash.*
5. Gathering, backpack, ground, experience. *Check: the invariants below hold over 50 000
   ticks of random play.*
6. `save.js`. *Check: save and reload in the middle of a run, same hash at the end as a run
   that never stopped.*
7. `protocol.js`, `host.js`, `areas.js`. *Check: two fake players on a fake clock see each
   other walk, and each gets only news from the chunks around them.*
8. `bot.mjs`, `bench.mjs`, `recorder.js`. *Check: the budgets in the decisions file.*

## Tests

- **The same world every time.** A recording of intents kept in `test/fixtures/` must give a
  known hash. When the rules change on purpose, the hash is updated in the same commit, and
  that line in the diff is the notice that old recordings no longer apply.
- **Stop and carry on.** The save-in-the-middle test above. It catches every case of
  something being kept in memory that should have been in the save.
- **Random play.** Bots send random intents, valid and invalid, for 50 000 ticks. After every
  tick: nobody stands on a blocked tile, no backpack slot holds zero or less, no item exists
  that was not gathered, experience never falls. Two runs with the same seed end the same.
- **Purity.** No file under `src/sim/` contains `Math.random`, `Date`, `performance`,
  `setTimeout`, `window`, `document`, `process`, `fetch`, or an import from outside `src/sim/`.
- **Paths against the slow search**, as above.
- **Old saves.** One fixture per format number, loaded by the current code.

## Done when

- `node --test` passes all of the above.
- `node tools/bench.mjs` shows the tick budgets met with 2 and with 2 000 bots.
- A script of thirty lines can make a world, join two bots through the host, run a thousand
  ticks, save, load, and carry on. That script is the proof that stages 1 and 2 need only a
  wrapper.

## What could go wrong

- **The tables are awkward to write rules against.** If the code for a rule reads badly with
  columns, give `table.js` small helpers. Do not fall back to objects for the state, because
  saving, hashing and copying all lean on the columns.
- **The first slice grows.** It has one skill on purpose. More skills come in stage 1, after
  the game can be seen and played.
