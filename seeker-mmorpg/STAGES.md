# Stages: what we build, in what order

Status: stage 0 is built, and stage 1 can be played (`npm run serve`, then open the link).
Stage 2 is a plan. The design behind it is in [ARCHITECTURE.md](ARCHITECTURE.md), the
game ideas are in [IDEAS.md](IDEAS.md).

For whoever tries a build: the title's **Guide** (and Guide in the Esc menu) says what is
in, what is worth a look and what is still being made. It is in `src/client/guide.js`; keep it
in step with this file.
Its **Things to do** (`src/client/tasks.js`) is a checklist that ticks itself off from what
the host already tells the page, kept per character in the browser. The Dev page can **go to**
any place in the camp. The **hollow**, a clearing in the south-west pines with a sealed locker
of better gear, has no way in on foot: it is there to give flying a reason.

Two things get built now, side by side. Everything else waits in "Future plans" at the bottom.

This file is the outline. The detail is in [plans/](plans/): the
[decisions](plans/DECISIONS.md) every stage stands on, then one file per stage.

| | What | Why now |
| --- | --- | --- |
| Stage 0 | The shared core: the simulation, the messages, the host loop and the save | Both stages below stand on it |
| Stage 1 | Solo, in the browser | It is the game |
| Stage 2 | Two players over Tailscale, save in a GitHub repository | To feel what multiplayer is like with a friend |

## Stage 0: the shared core

Detail: [plans/stage-0-core.md](plans/stage-0-core.md).

Small, and done first, because it is what lets stages 1 and 2 go on in parallel without
drifting apart.

- **The simulation.** `step(world, intents) -> changes`. No screen, no network, no clock.
  To start: a small map, moving about, one thing to gather, a backpack.
- **The messages.** The short list of what a client may send ("I am heading this way", "use that") and what it
  gets back ("these things changed"). The client speaks only this, and does not know whether a
  worker or a server is on the other end.
- **The host.** The loop that feeds intents to the simulation each tick and hands each player
  the news from the areas around them. The worker in stage 1 and the server in stage 2 both
  wrap this one loop.
- **The save format.** The world and each character as text. Solo and multiplayer write the same
  thing to different places.

Done when: a test can feed it recorded moves and get the same world every time.

## Stage 1: solo

Detail: [plans/stage-1-solo.md](plans/stage-1-solo.md).

- The client: draws the world in 3D from behind the character, moves you with WASD, and
  shows the backpack. Movement is free, not on tiles: [plans/movement.md](plans/movement.md).
- The simulation runs in a worker in the same page.
- The save lives in the browser and can be exported to a file.
- Static files only, so it can be offered to community-games as it is.

Done when: you can open the page, walk, gather, close the tab, come back, and carry on.

Two ways in, planned in [plans/modes.md](plans/modes.md): **Story**, where you make a
character (spirit, look, name) and start at level 1 with an opening, and **Test**, where you
load in as a rolled level 40 to 50 character with random gear and a ship. Each Story
character keeps its own save.

After that, stage 1 grows by adding to the game itself (skills, items, creatures) from the
first slice in the ideas file. Whatever is added shows up in stage 2 for free, because it is
the same simulation.

**Classes and the opening (built on the opening-gameplay branch, 2026-12-11).** Warden,
Cantor, Lancer and Augur answer, levels 1 to 9, from content/classes.json: the bar on keys 1
to 6, Bond and Heat, class experience from creatures, health by class. A new Story character
lands at the boat east of the camp, talks to Keeper Olun, walks to its spirit's cairn, stands
a trial that cannot be lost (three waves, the spirit hands over an ability on the way), grows
its first piece at the vat east of the fire, and tells Warden Ise (content/opening.json). The
talk, the backpack, the quests and the skills roll up to their titles (T, B, J, K, or the
button). Not yet: Ebb clears only poison, Soak does not slow, two players in one trial share
its creatures, and Grow picks the next piece itself.

**People and creatures (built on the stage-2 branch, 2026-12-11).** The camp has its people:
Keeper Olun by the fire, Warden Ise and Surveyor Maro who give quests, two hands who wander
and talk to themselves. Snow hares wander and do nothing. Fog martens fight back when struck;
thornbacks in the south valley come for you. Fighting is on a beat of five ticks, with
health, berries to eat, and waking by the fire at none. Three quests chain from Ise's first
one. All of it is data: `content/npcs.json` (kinds and where they live), `content/quests.json`
(steps: talk, kill, bring), and the words in `content/strings.json`. The rules are in
`src/sim/systems/npc.js`, `fight.js` and `quest.js`.

**Conversations (stage-2 branch, 2026-12-11).** The five camp people have conversation trees
with answers to choose (number keys or a click). They remember things about you per player
(flags): a first meeting, what you told Ise about why you came (Olun brings it up later), and
a small errand to return Tam's lost hammer, which Fen has. A quest offer can be turned down.
People turn to watch a player who comes close and greet them, and two people standing near
each other sometimes stop for a short exchange. The structure is `content/dialogue.json`
(conditions: flags, quest stage, items carried, skill level; effects: set or clear flags,
give or take items, experience); the words are in `content/strings.json` under `dialogue`
and `exchanges`. The rules are in `src/sim/systems/dialogue.js`.

**Part 1 of the story as quests (stage-1, 2026-12-11).** On top of the camp's quests, Fen's
**Counting crates** (walk to the wreck's door and its store, fell the Lodger, a boss that winds
up a heavy claw you can step out of or Brace, speak to the light at the wreck's heart) and
Olun's **The last boat** (walk to the quay, meet Oda). Quest steps can now name a map mark
(`{ "go": "wreck.door" }`): the land's place stamps hold them, and the old camp, now a test map,
has its own (`test/maps/camp.marks.json`). Rewards can give class experience and set flags. The quest helper
(arrow, beam, quest marks on the maps) turns off and on with G or in Interface settings.
**The wreck's store (stage-1, 2026-12-11).** Three heaps of the inspectors' tins to salvage
(a `{ "have": item }` step: done when the pack holds them), then the light, then the tins to
Fen. A page, a ledger and a small machine to read with E (nodes with `"read": true`; the
words are the page's, the rules give nothing). The Lodger's shell lets half a blow through
from in front (`front`), it goes under at half health and comes up elsewhere in the store
(`dive`), and the crabs wake with it (`wakesWith`). A quest can hand something over as you take
it on (`onAccept`): Olun's rain hat. One-time lines with no speaker (the boat gone, the first
shrub, marten and crab, the water lifting, berries on the fire, leaving the camp) are the
page's, kept per character in the browser (`src/client/narration.js`, `strings.narration`).
**Your spirit's first task (stage-1, 2026-12-11).** Quest 7, one per spirit, from class level 5,
given by the spirit itself: a column of light stands over its place, and coming to it begins the
task (`"giver": "spirit"`, `"class"`, `"level"`, `"where"`). The Stone: Brace in each of three
gaps of the ring and stand there eight beats (`{ "use": "brace", "at", "hold": 8 }`). The Tide:
a warm stone from the tide pool to where the three travellers slept, with Mend at least every
four beats or it goes cold and you fetch another (`gives`, `takes`, `"keep": { "use", "every" }`).
The gun: from the gun deck, Reckon facing Ferry's quay, the fog road's first cairn and the
wreck's bow (`"face"`). The Fog: walk out from the fire until the camp is gone, Withdraw there,
and come back (`{ "away": mark, "far" }`). The spirit's words come between the steps; the
reward is experience and three substrate, and the flag `first-task`.
Not yet: Tam setting the posts back (he stays at the camp, and the fallen posts are not drawn),
the fog thickening as the camp goes, the Lodger's health growing with a group, the visor and
the Codex, Olun's coal, and the lines that depend on your class or chosen past.

## Stage 2: two players over Tailscale

Detail: [plans/stage-2-tailscale.md](plans/stage-2-tailscale.md).

The aim is a demo between friends, not a product. It is allowed to be a little manual.

### What it is like to use

Once, for each person:

1. Clone the game repository.
2. Follow `docs/TAILSCALE.md`: install Tailscale, sign in, share your machine with the friend.
3. Follow `docs/SAVE-REPO.md`: get access to the shared private save repository.

Each session:

1. One person runs `node tools/server.mjs ../our-world`. It pulls the save, marks itself as host, and
   prints a link.
2. Both open the link in a browser and play.
3. The host stops the server. It writes the world back to the save repository.

Next time either of them can be the host, whether or not the other is around. That is the
async part: the world carries on from wherever the last session left it.

A friend who only ever joins needs just Tailscale and the link. Cloning the repository and the
save set-up are needed by whoever hosts. Both people doing both is what makes the hand-over work.

### What gets built

- `tools/server.mjs`: loads the simulation, accepts connections, and also serves the client
  page, so a link is all a guest needs. Players are told apart by their Tailscale login, which
  stays the same whoever hosts.
- The client's second way of connecting: to a server address instead of a worker. Nothing else
  in the client changes.
- The save: to the host's disk every 10 seconds, to git every 5 minutes and at the end. Pull
  at start, the `HOST` file as the lock.
- `docs/TAILSCALE.md`: installing, sharing the machine with a friend, checking the connection.
- `docs/SAVE-REPO.md`: creating the private repository, inviting the friend, pointing the server at it.

The save repository is separate from the game repository. Saves are private and change every
session, and the game's code should not fill up with them.

Done when: two people on two computers see each other walk around, one stops the server, and
the other starts it a day later and finds the world as it was left.

### Checked on 2026-12-11

- Two people play for free by each keeping their own Tailscale account, with the host sharing
  one machine by invite link.
- The page is served plainly on a port of the host's machine. Tailscale's HTTPS name is not
  needed, because nothing in these stages needs an HTTPS page.

Three things are still to be tried with a real second account. They are the first step of
the stage 2 plan.

## Future plans

Not now. Roughly in the order they might come. Detail: [plans/future.md](plans/future.md).

- **More game.** The second and third slices in the ideas file: combat, quests, trade, a bigger world.
- **Buildings, then ships.** Walking indoors, flying, walking inside a flying ship, ships
  fighting. One system: [plans/places.md](plans/places.md). A first cut of ships is in (Low Pass's
  five, built at the bench by the landing pad from salvage, upgraded, mended, boarded, flown and
  landed; the rules keep who owns what and where it stands, the page flies it). Still to come:
  seeing other players' ships in the air, and buildings.
- **A room in the host's browser.** Friends join with a link and install nothing. Same save
  repository. See the architecture file for what is weaker about it.
- **Tailscale Funnel.** A host publishes their world to anyone with a link.
- **Our world.** A server we keep running, for many players, paid for by subscription. Needs a
  database save, payment, backups, moderation.
- **Content as pull requests.** Maps, items and quests as data files others can add to.
- **Hiscores** published from our world.
- **More players per world.** Sending only nearby changes, a compact message format, testing with bots.
- **Where it lives.** Whether anything beyond solo belongs in community-games or in a
  repository of its own.
