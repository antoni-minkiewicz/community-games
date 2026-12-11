# Movement: free, in any direction

Status: decided and built on 2026-12-11. It replaced click-to-walk on tiles before anything
could be played. Read [DECISIONS.md](DECISIONS.md) first.

## The answer in one paragraph

A character moves freely: any direction, any position, sliding along whatever is in the
way. You steer with WASD or a stick, and W is "away from the camera". The map underneath is
still a grid of tiles, because that is the cheapest way to say what the world is made of,
but a mover never snaps to it and the player never sees it. Your own page moves you on the
key press. The host follows a moment behind, at walking speed, so it stays the one place
that decides what is true.

## Why not tiles, and why not tiny tiles

- **Tiles with click-to-walk** is what was built first. It fits a camera that looks down
  from above. With a camera behind the character it feels like steering a chess piece.
- **Tiny tiles** (say eight to a step) keep the stepping, only finer, and make the map
  64 times larger for nothing. Every rule that asks "what is on this tile" then has to ask
  about 64 of them.
- **Free movement over a coarse grid** keeps what the grid is good for and drops what it is
  bad at. The map stays a text file a person can read in a diff. Areas, saves and "who is
  near whom" stay cheap. Only the movers stop caring about the grid.

## The numbers

- **A position is two whole numbers in 1/256 of a tile.** A tile is about a metre, so the
  grain is 4 mm. Whole numbers only, as everywhere in the rules, so a run still repeats
  exactly.
- **A heading is a vector of length 1024**, in any direction. No angles and no sine table:
  the rules only ever scale a vector, which whole numbers do exactly.
- **A mover is a circle**, 0.3 of a tile in radius. A blocked tile is a square. A tree, a
  rock or a shrub is a smaller circle in the middle of its tile (`"round"` in the legend),
  so you walk around a trunk and not around an invisible box.
- **Speed is content**: 192 units a tick, three tiles a second. A tick's move is cut into
  pieces of at most a quarter tile, so nothing is skipped over.
- All of it is in `content/rules.json`: `speed`, `radius`, `reach`, `moveSlack`.

## One piece of code, run everywhere

`src/sim/motion.js` is about 150 lines: move by a vector and slide (`travel`), and one tick
of a mover (`advance`). The host runs it. Your page runs it every frame for your own
character. Every page runs it for everybody else. Because they all get the same answer, a
course is all anybody has to be told.

## Who decides where you are

The page leads and the host follows. This is the part that makes it feel right without
giving up an honest host.

1. You press W. Your page moves you **in that frame**. No waiting for a tick.
2. When your heading changes, the page sends one message: "I am at this point, heading this
   way" (`GO`). Standing is a heading of nothing.
3. The host does **not** jump you to that point. It walks your character there at walking
   speed, then holds the heading. So the host is always a fraction of a second behind your
   page, and it ends exactly where you stopped.
4. Because the host only ever walks, **nobody can move faster than the rules allow**,
   whatever their page claims. A point that is too far from where the host has you
   (`moveSlack`, three tiles), or inside something, is refused: the host stands you still
   and tells your page where you are (`FIX`), and the page puts you there.
5. If the host cannot reach the point (the page slid around something the host's straight
   line does not clear), it gives up after one tick without progress and sends the same
   `FIX`. In the tests this never happens, at 0, 150 and 400 ms of delay.

What this costs on the wire: **a run of any length is two messages**, a start and a stop.
Turning the camera while running sends the new heading at most eight times a second, and
the host takes the latest one each tick. Sliding along a wall sends a reminder twice a
second, so the two never drift.

## What everybody else sees

The host passes on your course: "this player, at this point, this heading, from tick T"
(`MOVE`). Other pages run the same code from that and know where you are on every tick
until the next message. They draw you **one tick behind** the host's time, so there is
always a known position on both sides of "now" to glide between. When a new course arrives
the small difference is eased away over a tenth of a second.

Players still do not block each other, so a course depends only on the map.

## Using things

There is no walking to a thing for you any more. You go there, then:

- **E, or a click on it**, uses the nearest thing within reach (a tile and a half): picks
  a shrub, takes what lies on the ground.
- The page stops you and sends the stop and the use together. The host may still be
  walking your last steps. The use **waits for the arrival**, then happens.
- **Moving ends gathering.**

## The camera

Third person: behind the character, turned with the mouse or a finger, pulled in and out
with the wheel or a pinch. It comes closer when the land is in the way. Pulled all the way
in it becomes first person, for free, because the camera is then where the head is.

## What is kept from the grid

- The map file, the legend, and "blocked".
- Areas (32 x 32 tiles) for who hears what.
- Nodes sit on a tile. "Use the node at tile 38, 56" is still how a shrub is named.
- `path.js`, the flood over tiles. Players no longer use it. Creatures will, to find their
  way around a lake, then walk the path with this same movement code.

## What changed in the code

- `systems/walk.js` (paths) became `systems/move.js` and `motion.js`.
- The `WALK` message became `GO`. `PATH` and `STOP` from the host became `MOVE` and `FIX`.
  Picking up became `TAKE` with the thing's number, because things no longer lie "on a
  tile".
- The save is format 2. A format 1 save loads: a tile becomes the middle of that tile, one
  of eight facings becomes a heading, a walk in progress is dropped.

## Ships and creatures

Places already said a ship flies "a heading from this tick". That is now the same sentence
as for a person on foot, with the same code underneath. A creature is a mover with a path
for a plan instead of a player's keys.

## What I am not sure of

- **Four ticks a second for the host's copy of you.** It only matters for what others see
  and for reach. If two players side by side look out of step, the host can move movers
  more often than it runs everything else. Nothing else would change.
- **The corner case in step 5** has not been seen, but a map with narrow diagonal gaps
  could produce it. The `FIX` is a visible small jump. If it shows up, the page can send
  the points it slid around.
- **Cheating in our own world later.** Speed is safe. Walking through a wall is safe.
  What a page can do is claim a point up to three tiles ahead of the host and be walked
  there, which gains nothing.
