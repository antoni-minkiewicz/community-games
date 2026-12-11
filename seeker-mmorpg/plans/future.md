# Future plans, in detail

Status: not now. For each: what would make us start, how it would be built, and what stages
0 to 2 already did to make it cheap. Roughly in the order they might come.

## More game

**Start when:** stage 1 is playable. This is the main line of work from then on.

Each addition is a system file, its messages, a save migration and its part of the client,
as described at the end of [stage 1](stage-1-solo.md). The second slice in the ideas file,
in the order that makes each step a game:

1. Refining and making, a store, tools with requirements. Finishes the first slice.
2. Creatures that wander and come back: where one is at a tick follows from its home, the
   tick and the dice, so a thousand of them standing around cost nothing until a player is near.
3. Combat on the tick, food, death.
4. Shops whose stock refills: stock is "so many at tick T", worked out when somebody looks.
5. Trade between two players, confirmed twice by both.

Rule for all of it: store when, not whether. If a new thing seems to need a visit every tick,
look again for the number that says when it next matters.

## A bigger world

**Start when:** the map no longer fits the first-load budget (about 500 x 500 tiles).

- The client fetches the map by chunk as the player walks, and keeps the ground pictures for
  the sixteen nearest.
- Paths longer than the 128-tile window: walk to the edge of the window in the right
  direction and ask again. If that feels wrong, add a coarse map of how areas connect.
- Already in place: chunks, area labels, news per chunk.

## A room in the host's browser

**Start when:** a friend will not install Tailscale.

- The host from stage 0 already runs in a worker (stage 1). A room adds a direct connection
  from each guest's browser to that page, found the way the other community games find each
  other. `link.js` gets a third way of connecting.
- Here players need a key of their own, because there is no Tailscale to say who they are.
- The save goes to the repository through GitHub's API with a token the host pastes in.
- Weaker than stage 2 in the ways the architecture file lists. A handful of players.

## Tailscale Funnel

**Start when:** a host wants guests who install nothing, and accepts a public address.

- Funnel is on every plan, allows ports 443, 8443 and 10000, and needs HTTPS switched on.
- It gives no identity, so it needs the same keys as the browser room. Build that first.
- The address is public. The server's limits on message size and rate (stage 2) become
  necessary rather than polite, and joining should need a word the host gives out.

## Our world

**Start when:** people ask for a world that is always there, and we are ready to look after one.

- The same host on a rented machine. The save in SQLite: the tables are already columns, so
  a checkpoint is a copy of the columns written in one transaction, taken in microseconds
  without stopping the world.
- Keys and signed logins. A payment provider and a small service that knows which keys have paid.
- The compact binary form of the messages, in the one file that encodes them.
- A real HTTPS name.
- What it needs that code does not give: backups that have been restored at least once,
  updates without losing the world, moderation, somebody who answers when it is down.

## More players per world

**Start when:** bots show a budget in the decisions file is about to break.

Measure first with `tools/bot.mjs` at 500, 2 000 and 5 000. Then, in the order the
measurements point to:

1. Binary messages.
2. Paths asked for in one tick spread over the next few when there are too many.
3. Crowds: past some number of players in one chunk, send the far ones less often.
4. Only after all that: more than one process. Areas that do not touch run apart, and a
   player crossing over is handed across. This is a big step and may never be needed. One
   process at four ticks a second has a great deal of room.

## Content as pull requests

**Start when:** somebody other than us wants to add a place.

- Already in place: maps, items and strings are text.
- To add: a check that runs on a pull request. It loads the content, runs the path and
  invariant tests on it, and posts a picture of the new map drawn by `tools/art.mjs`.
- A guide: the legend, how to connect an area to the world, what the Codex allows.

## Hiscores

**Start when:** our world exists. Only a host nobody can edit can publish a list worth reading.

- Our world writes a JSON file of the best per skill every hour to a repository that is
  served as static files. The page reads it. No service to run.

## Where it lives

**Decide when:** stage 2's demo has been played.

- Solo is static files and fits community-games as it is. Offer it there.
- `tools/server.mjs` is a tool in the game's folder, as the relay is in the other games, and
  can stay there for the demo.
- Our world means payment and a service. That belongs in a repository of its own that
  takes `src/sim`, `src/host` and `src/protocol.js` from this one. Ask the maintainers
  before anything beyond the demo goes into community-games.
