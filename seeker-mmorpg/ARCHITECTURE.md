# Architecture: how a Seeker MMORPG could run

Status: the proposal the game is being built from. The companion file is [IDEAS.md](IDEAS.md). The decisions
made since, with measurements, are in [plans/DECISIONS.md](plans/DECISIONS.md). Where the
two differ, that file is the newer one.

## The short answer

Write the game's rules once, as a simulation that knows nothing about networks or screens. Then
give the player three ways to play, all running that same simulation:

| Way to play | Where the world runs | Who can join | Where the save lives | What it costs |
| --- | --- | --- | --- | --- |
| 1. Solo | In your own browser | You | Your browser | Nothing |
| 2. Your own world | On your computer, reached over Tailscale | Friends you let in | A GitHub repository the group shares | Nothing |
| 3. Our world | On a server we run | Subscribers | Our database | A subscription |

The client is the same page in all three. We build them in that order.

The GitHub repository in way 2 is not touched while people play. Live play goes over Tailscale.
The repository is where the world rests between sessions, so that whoever turns up next can
carry it on, even if the last host is offline.

## What the community games do today

Read from `seeker-kinetic-bounce/src/net/` and `lowpass/src/net/`:

- Static files on GitHub Pages. No build step, no server of our own.
- **Nostr relays** (six free public ones) carry small signed messages: lists of the best, and the
  way into a room (a public room's beacon, a guest's knock, the host's answer).
- **WebRTC** then connects the browsers directly. One player hosts, up to four play, the host
  passes messages on.
- Nobody checks what a player reports about himself. Players are ghosts in each other's games.
- Identity is a key made in the browser. Nothing is asked of a wallet.

This is a good model for finding each other and it is free. It cannot carry an MMORPG as it is:

- **No authority.** An RPG with items and trade needs one place that decides what is true.
- **No memory.** When the host closes the tab the room is gone. Relays promise to keep nothing.
- **Small.** Every guest connects to one browser on a home connection.
- **Not always reachable.** Some networks allow no direct connection and there is no fallback.

What we keep from it: the static client and the browser-made key as identity.

## The simulation

One module, pure JavaScript, no DOM, no network, no clock of its own:

```
step(world, intentsThisTick) -> changes
```

- **Tick based.** The world advances in fixed steps of 250 ms.
- **A grid underneath, free movement on top.** The map is tiles. Characters move in any
  direction, in whole-number positions of 1/256 of a tile. See [plans/movement.md](plans/movement.md).
- **Authoritative.** Clients send intentions only ("I am here, heading this way", "use item 4 on object 880").
  The simulation checks every one: is it in reach, do you own it, is your level enough.
- **Seeded randomness** kept in the world state, so a run can be replayed and tested.
- **Area of interest.** The world is cut into chunks. A player is told only about the chunks
  around them, and only what changed since the last tick.

Because the rules are slow and the numbers small, one process can carry a whole world, and a
player needs very little traffic. The exact figures are to be measured, not promised.

The client draws the world between ticks by gliding things from where they were to where they
are now. That is nearly all the "netcode" a tick game needs. The one exception: your own
character moves in the frame you press the key, and the host follows it at walking speed.
No rollback.

## The three ways to play

### 1. Solo: in a Web Worker
The page starts the simulation in a worker and talks to it by messages, exactly as it would to
a server. The save is kept in the browser (IndexedDB) and can be exported as a file.
This alone meets the community-games rules: static files, runs in the browser.

### 2. Your own world: a runner on your computer, over Tailscale
A small runner (`node server.mjs`, in a `tools/` folder like the existing `relay.mjs`) loads the
same simulation and speaks WebSocket. It runs on the host's computer, not in a browser tab,
because a tab cannot accept connections and is slowed down in the background.

Friends reach it over Tailscale. Two details decide how smooth that is:

- **Getting friends onto the network.** Either they join the host's tailnet, or the host shares
  just that one machine with them. Both mean every player installs Tailscale and signs in.
  The free plan limits how many people one tailnet holds.
- **The secure connection.** A page served from `https://` may only open `wss://`. Tailscale
  Serve gives the host's machine an HTTPS name inside the tailnet, which solves it. The other
  way is for the runner to serve the client page itself over the tailnet.

(Checked against Tailscale's documentation on 2026-12-11. The stage 2 plan has the answers:
the host shares one machine, and the runner serves the page itself on a plain port.)

Tailscale Funnel, which publishes the host to anyone with a link, stays possible for a host who
wants guests to install nothing. It is not the main road.

#### The repository as the world's resting place

The save is text files in a private GitHub repository that the group can all write to:

```
world.json            the shared world: what is on the ground, shops, timers, the random seed
players/<key>.json    one file per character: position, skills, backpack, bank
HOST                  who is hosting right now, and since when
```

The rules:

1. **Starting a session.** The runner pulls the repository, writes its name into `HOST`, and
   pushes. If the push is refused, somebody else got there first, and the runner offers to join
   their world instead.
2. **During the session.** Nothing goes to GitHub per tick. The runner keeps the world in memory,
   writes it to its own disk every 10 seconds, and commits a checkpoint every 5 minutes. A
   crash loses seconds. A lost laptop loses minutes.
3. **Ending the session.** The runner commits the final state, clears `HOST`, and pushes.
4. **The next session.** Anyone in the group can be the host. They pull and carry on from where
   it was left. This is the async part: Ana plays on Monday, Ben on Tuesday while Ana is
   offline, and Ben finds the tree Ana cut down still gone.

Why this works where "GitHub as the live database" does not:

- There is one writer at a time, so nothing ever has to be merged. Git itself refuses the
  second host's push, which is the lock.
- It writes a few times an hour, far below any limit.
- The runner is a program on the host's computer and uses the host's own git login. No token
  ever sits in a web page.
- The history is free: the world can be put back to any earlier checkpoint.

What it does not do:

- **Two separate sessions at once.** If Ana and Ben both want to play and cannot reach each
  other, one of them waits or plays solo. Merging two worlds that went different ways is not
  something we attempt.
- **Stop cheating.** Anyone who can write to the repository can edit their backpack. That is
  fine among friends, and it is the reason these characters cannot move to our world.
- **A host that dies without saying goodbye** leaves its name in `HOST`. The next host is told
  whose it is and how old, and can take over. Work since the last checkpoint is lost.

### 3. Our world: the same runner on a server we keep up
The same runner on a rented machine with a domain and a real certificate, open all day, with the
save in a database (SQLite to start). Hundreds of players per world.

What it adds beyond way 2:

- **Payment.** A subscription needs a payment provider and a small service that knows which keys
  have paid. This is the first part of the whole design that is not static files or the runner.
- **Trust.** We are the host, so nobody can edit a save. Characters here start here.
- **Care.** Backups, updates without losing the world, moderation, somebody answering when it is down.

## Git for the other slow things

Apart from the saves in way 2, a repository suits:

1. **The world's content.** Maps, items, creatures, quests and dialogue as data files, served
   with the client. New content is a pull request.
2. **Published lists.** Our world can push hiscores as a JSON file that is served for free.

## A possible fourth way: a room in the host's browser

The other community games connect browsers directly (Nostr to find each other, WebRTC to
connect). The simulation could be hosted that way too: it runs in a worker in the host's tab,
and guests install nothing and need no GitHub account.

The repository save still works. The host's page talks to GitHub's API directly, with a token
the host makes for that one repository and pastes into the page once. Only whoever hosts needs
one. The lock is the same: GitHub refuses a save that is not based on the latest one.

What is weaker than the runner over Tailscale:

- The world lives only while the host's tab is open, and a closed tab cannot save on its way
  out, so the checkpoints every few minutes are all there is.
- Some networks refuse the direct connection, and players see each other's IP addresses.
- A handful of players, not dozens.
- The token sits in the browser's storage. If the game shares a web address with other pages
  (as GitHub Pages project sites do), those pages could read it. This needs its own address or
  a token that is asked for each session.

Not decided. It is the only form of a friends' world that is static files only.

## Identity and trust

- **A key made in the browser** is the account, as in the other games. To log in, the host sends
  a random challenge and the browser signs it. No password, no e-mail, no wallet. The key can be
  exported so a player can move to another device. Losing it loses the character.
- **Characters belong to a world.** A solo character or one from a friends' world cannot be
  carried into our world, because nobody can check how it was earned. Like servers in Minecraft.
- **In a friends' world over Tailscale** no key is needed. Tailscale tells the runner who is
  connecting, and the character file is named after that login, so each player finds their
  own character whoever is hosting. (A browser's key belongs to one web address, and the
  address changes with the host.)
- **In our world** the key is also what the subscription is tied to.

## Performance budget

To be measured as we go. The aims:

- Server: one tick for a full world well inside the tick length, on one core.
- Network: changes only, for nearby chunks only. Start with JSON, move to a compact binary
  format when the measurements say so.
- Client: draw only what is on screen, load map chunks as the player walks, keep the first load small.
- Test with bots: a script that logs in a few hundred fake players and walks them around.

## Order of work

See [STAGES.md](STAGES.md): solo and a two-player Tailscale demo first, the rest as future plans.

## Open questions

- Solo fits community-games as it is. A friends' world needs a runner and Tailscale, and our
  world needs payment. Do those two belong in community-games, or in a repository of their own
  that shares the simulation? Ask the maintainers before going beyond the demo.
- Is installing Tailscale too much to ask of a friend who just wants to try the game? If so,
  Funnel or the browser room become more interesting.
- How does a group set up the shared repository without it feeling like homework? A template
  repository and one command in the runner would be the aim.
- How do updates work when hosts run different versions? A version number in the save and in
  the handshake at least.
- Moderation and chat rules on our world.
- Rendering is decided: low-poly 3D, see [plans/graphics-stage-1.md](plans/graphics-stage-1.md).
  It changes the client, not this design. Buildings, the inside of ships and flying add
  "place" and "level" to a position, see [plans/places.md](plans/places.md).
