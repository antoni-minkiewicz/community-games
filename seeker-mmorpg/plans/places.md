# Places: one system for on foot, indoors and flying

Status: decided on 2026-12-11, nothing built and nothing measured. Read
[DECISIONS.md](DECISIONS.md) and [graphics-stage-1.md](graphics-stage-1.md) first.

The game is meant to have three things that look like three engines: walking in the open
world, walking inside buildings and ships, and flying ships next to each other, perhaps
fighting. This file says how they are one engine, what little has to go into stages 0 and 1
now so that none of it is a rewrite later, and in which order the rest would be built.

## The answer in one paragraph

Everything stands in a **place**. A place is a grid of tiles with **levels** (storeys). The
open world is a place. A building is not a separate place: it is walls on the open world's
ground with a roof on the level above, and you walk in through the door without loading
anything. A ship's inside is a small place of its own that **rides on a mover**: the ship
flies through the open world, and whoever is aboard walks on the ship's own tiles as if it
stood still. Flying is the one new kind of movement, and it follows the same rule as
walking: a course is stored once, as "from here to there, starting then". Ship fighting is
targets, ranges and dice on the tick, never aiming by hand.

So "is indoors the same as the open world?" Yes. And "is the inside of a ship the same?"
Also yes, plus one number that says which mover carries it.

## The four words

| Word | What it is | Examples |
| --- | --- | --- |
| **Place** | A grid of tiles with its own numbering, cut into chunks as before | The land. A cave. The inside of one ship |
| **Level** | A storey within a place. A small whole number | Ground 0, upper floor 1, cellar -1, a ship's two decks |
| **Mover** | A thing with a stored run | A person, a creature, a ship |
| **Link** | Two tiles that are joined: stepping on one puts you on the other | A cave mouth, a ship's ramp on a landing pad, stairs between levels |

A position is four whole numbers: place, x, y, level. Stage 1 has one place and one level,
so two of the four are always 0.

Two rules connect the words:

- **A place can ride on a mover.** The ship is a mover in the land. Its inside is a place
  carried by that mover. A person aboard has a position in the ship's place and nothing
  else. When the ship moves, nothing about that person changes and nothing is sent.
- **A mover can ride on another mover.** A ship flying in formation is stored as "beside
  ship X, 12 tiles to the left". It then costs nothing while the leader flies, in the
  simulation, on the wire and on the card. This is the same mechanism as the carried place.

Both are kept one deep to start: a place rides on a mover that is itself in the land.

## Which is a building and which is a place of its own

- **If the inside fits the outside, it is part of the land.** A hut, a store, a tower with
  two floors. Walk in, the roof dissolves, people outside can see you through the door.
  No loading, no second set of messages.
- **A place of its own only when it has to be**: it moves (a ship), it does not fit (a cave
  under a hill, a cellar larger than the house), or it should be private (later: a home).
- **A ship's inside does fit its outside.** A ship is one small map file with levels. Seen
  from outside it is that map drawn with its roof on. Seen from inside it is the same map
  with the roof dissolved. One piece of content, one mesh.

## On foot: nothing changes

Moving, gathering and everything in stage 0 work per place and per level exactly as
planned. Movement is free ([movement.md](movement.md)): a mover slides along what is solid
on its own level of its own place. A link or a stair is a spot you walk onto, and the
simulation moves you across. Flying "a heading from this tick" is now the same sentence as
for a person on foot, with the same code underneath.

## Flying

A ship in the land has a place on the grid and a **height**, all whole numbers.

- **A course is a run**: from this point to that point, starting at this tick, lasting this
  many ticks. Where the ship is at a tick is worked out from those numbers. The simulation
  knows only straight runs. Turning in a curve and banking are looks, added by the client.
- **Ships fly above everything.** The land has a height that nothing on it exceeds, and
  ships cruise above that. So a ship never has to be checked against a tree or a roof, and
  the ground's exact height can stay looks only, as the graphics plan says. A ship comes
  down only over a **landing pad**, straight down. While it stands there its ramp is a
  link to the pad.
- **What the pilot can say**, each one intent: fly there, follow that ship, circle that
  point at this distance, hold this place beside that ship, land on that pad. These work
  with one tap, on a phone, at any lag.
- **Steering by hand**, to be tried: the pilot holds a direction, and the client sends
  "this heading, this speed" at most once a tick. Each one is a run to the edge of the map
  in that direction, replaced by the next. Your own ship answers at once, as your own walk
  does. Whether four changes of course a second feels like flying is a question for the
  bench page, not for this file.
- **Ships do not block each other**, as players do not. No physics.
- **Who flies it.** The pilot's seat is a tile in the ship. Sitting down is the usual "use".
  While seated, your intents steer the ship. Everybody else aboard walks about, looks out,
  or sits at something else.
- **Friendly ships side by side** are either each flown by a pilot or held in formation by
  the rule above. Both are a handful of messages a minute.

## Fighting between ships

This is combat on the tick, the same as combat on foot will be, and it must stay inside "no
twitch combat, no physics" from the ideas file.

- A ship has things that fire, each with a reach and an arc. A crew member at that seat
  picks a target. That is one intent.
- Each time it is due, the simulation checks reach and arc from where both ships are at
  that tick and rolls the dice. Positioning matters. Aim by hand does not exist.
- It is told to watchers with the message that already exists for gathering: who, doing
  what, to what, since when, how often. The client draws the shots from that, as a function
  of time. A fight between ten ships is ten such messages, not a stream of bullets.
- Damage can belong to a part of the ship, and that part is a tile inside it. A crew member
  walks there to mend it. This is where "people inside a flying ship" becomes a game and
  not a view. It is an idea for later, not a decision.

## What a player hears

- The chunks around you in your own place, as now.
- If your place rides on a mover: also the surroundings of that mover in the land, so you
  see out of the windows and see the ships beside you.
- **A ship sees far, so it hears far but little.** The wider subscription from the graphics
  plan (course changes only, a count in place of a crowd, beacons to everyone) was a note
  for large maps. With ships it is needed on the day ships fly.
- People on the ground hear a ship overhead as one mover with one run. They do not hear
  who walks inside it unless it has landed near them.

## What the picture needs

The four rings and the stored runs in [graphics-stage-1.md](graphics-stage-1.md) already
carry all of this. Three additions, all small:

- **A table of frames.** Everything drawn says which frame it stands in: the land (row 0) or
  a ship (one row each). Once a frame the page works out where each visible ship is and
  writes its row. That is the only work per frame, and it is per ship, not per person or
  per tile. A person walking inside a flying ship is still one stored run, in the ship's
  frame. A ship in formation reads its leader's row.
- **Cutting away.** When you stand under a roof, the levels above you dissolve in the
  dither, and so does any wall between the camera and you. It is a few lines in the shader
  and keeps the rule that nothing is ever see-through.
- **One camera with three habits**: outdoors (tilted, far out), indoors (closer and
  steeper), flying (behind the ship and low, with the horizon in view). It glides from one
  to the next when you go through a door or sit in the pilot's seat. This is why the camera
  turns freely.

From high up, the near ring is far below and almost everything in view is the far mesh and
motes. That is the cheapest case the renderer has, so flying costs less to draw than
walking. Flying is also the case the two-pixel rule and the beacons were made for.

## What goes into stages 0 and 1 now

Only what would be a rewrite to add later. None of it does anything yet.

1. **A position is place, x, y, level** in the tables, the messages and the save. Both new
   numbers are 0 throughout stages 0 to 2.
2. **Every mover has a "rides on" field.** 0 means it stands in its place.
3. **Chunks are named by place, then x and y.** A watcher's list of chunks may span more
   than one place.
4. **The renderer draws through the table of frames** from its first day, with one row.
5. **The bench page tries three more things** (listed in the graphics plan): a roof that
   cuts away, a platform that moves with people walking on it, and steering by hand at
   four changes a second.

Stage 1 is otherwise unchanged: one place, one level, on foot.

## The order after stage 1

Each step is playable on its own. Detail and triggers are in [future.md](future.md).

1. **Buildings and levels.** The store in the settlement is the first: walls, a door, a roof
   that cuts away. Then stairs.
2. **A larger land.** Flying needs kilometres, and a map drawn by hand as characters does
   not reach that far. Most of the land becomes a function of the seed and the position,
   with places made by hand stamped onto it.
3. **Ships that fly**, one pilot each, landing on pads. Formation.
4. **Walking inside a ship while it flies.** Seats.
5. **Fighting**, once combat on foot exists, with the same dice.
6. **Above the sky.** Space is one more place with a coarser grid and no ground, and the
   planet as its backdrop. Climbing past a height is a link to it.

## What I am not sure of

- **Whether steering on the tick feels like flying.** If it does not, flying is by
  commands only (fly there, follow, circle), which is certain to work and suits phones.
  A faster tick for ships alone is the last resort, because it breaks the one rule.
- **Whether a low-resolution picture stays steady inside a moving ship.** The plan is for
  the camera to ride with the ship while you are aboard, so the inside holds still and the
  world moves past. To be seen on the bench page.
- **How much game this is.** Each step above is weeks, not days. None of it is in the way
  of stage 1, which is the point of deciding it now.
