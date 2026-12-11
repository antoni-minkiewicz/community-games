# Architecture: how a Seeker MMORPG could run

Status: proposal, nothing built. The companion file is [IDEAS.md](IDEAS.md).

## The short answer

Write the game's rules once, as a simulation that knows nothing about networks or screens. Then
run that same simulation in three places, each a bigger step than the last:

| Step | Where the world runs | Who can join | What it costs |
| --- | --- | --- | --- |
| 1. Solo | In your own browser | You | Nothing |
| 2. Party | In one player's browser | A handful of friends | Nothing |
| 3. Dedicated host | On a machine that stays on | Hundreds per world | A spare computer or a small rented one |

The client is the same static page in all three. Only step 3 needs anything beyond what the
community games already do, and it needs no change to the game, only a different place to run it.

We build step 1, then 2, then 3, and decide the hosting of step 3 when we get there.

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

What we keep from it: the static client, the browser-made key as identity, and the relays as a
free directory of rooms and worlds.

## The simulation

One module, pure JavaScript, no DOM, no network, no clock of its own:

```
step(world, intentsThisTick) -> changes
```

- **Tick based.** The world advances in fixed steps of about half a second.
- **Tile based.** Whole-number positions, pathfinding on a grid.
- **Authoritative.** Clients send intentions only ("walk to 31,12", "use item 4 on object 880").
  The simulation checks every one: is it in reach, do you own it, is your level enough.
- **Seeded randomness** kept in the world state, so a run can be replayed and tested.
- **Area of interest.** The world is cut into chunks. A player is told only about the chunks
  around them, and only what changed since the last tick.

Because the rules are slow and the numbers small, one process can carry a whole world, and a
player needs very little traffic. The exact figures are to be measured, not promised.

The client draws the world between ticks by gliding things from where they were to where they
are now. That is all the "netcode" a tick game needs. No prediction, no rollback.

## The three places it runs

### 1. Solo: in a Web Worker
The page starts the simulation in a worker and talks to it by messages, exactly as it would to
a server. The save is kept in the browser (IndexedDB) and can be exported as a file.
This alone meets the community-games rules: static files, runs in the browser.

### 2. Party: in the host's browser
The host's worker also serves guests. Guests find the room over Nostr and connect by WebRTC,
the way kinetic bounce does it (its `room.js` can be adapted, with credit). The difference is
that the host now *decides*: guests send intentions and receive changes.

Limits to be honest about:
- The world lives while the host's tab is open. Browsers slow down tabs in the background, so
  this needs testing, and the save belongs to the host.
- The host can cheat. Among friends that is fine.
- Players see each other's IP addresses, as in kinetic bounce, and the game must say so.
- Roughly a handful to a dozen players. Some will not be able to connect.

### 3. Dedicated host: the same code on a machine
A small runner (`node server.mjs`, in a `tools/` folder like the existing `relay.mjs`) loads the
same simulation and speaks WebSocket instead of WebRTC. The save is one SQLite file.
The client connects when given a world address (`?world=wss://…`), or picks one from a list.

A browser on an `https://` page will only open a secure connection (`wss://`). So a host needs
a real certificate. Ways to get one, cheapest first:

| Way | Who can join | Notes |
| --- | --- | --- |
| **Tailscale Serve** | People in your tailnet | Gives the machine an HTTPS name. Every guest must install Tailscale and be let in. |
| **Tailscale Funnel** | Anyone with the link | Publishes that name to the internet. Guests install nothing. Traffic goes through Tailscale's relays and is rate limited. |
| **Cloudflare Tunnel** | Anyone with the link | Same idea, different company. |
| **Small rented server** | Anyone | A few dollars a month, a domain, Caddy for the certificate. The only one fit for a public world. |

(The Tailscale and Cloudflare details are from memory and need checking before we rely on them.)

## The two ideas from the prompt

### Tailscale for parties: yes, as one option for step 3
It works, and a tick game does not mind the extra delay. Funnel is the useful form, because
friends only need a link. Plain Tailscale, where everyone joins the tailnet, is too much to ask
of players and the free plan limits how many people can be in one.

For a party of friends, step 2 (a room in the host's browser) asks even less: nobody installs
anything. Tailscale earns its place when the host wants a world that stays up overnight on a
spare machine without renting a server or opening a port.

### A GitHub repository for the state of the game: partly
Not for live state:
- A commit takes seconds. A world changes twice a second.
- GitHub limits how often its API may be called, and its terms do not allow using a repository as a live database.
- A browser cannot write to a repository without a token, and a token in a static page is public.
- Two writers at once means merge conflicts in the players' inventories.

But a repository is a good fit for three slower things:

1. **The world itself.** Maps, items, creatures, quests and dialogue as data files in the repo,
   served by GitHub Pages. New content is a pull request. This is the main one.
2. **Backups.** A dedicated host can commit its save to a private repository every night. The
   save is text, so the history is small and you can go back to any day.
3. **Published lists.** A host can push hiscores as a JSON file that Pages then serves to everyone
   for free, with no load on the game server.

So: git holds what the world *is* and what it *was*. The simulation's memory holds what it is doing now.

## Identity and trust

- **A key made in the browser** is the account, as in the other games. To log in, the host sends
  a random challenge and the browser signs it. No password, no e-mail, no wallet. The key can be
  exported so a player can move to another device. Losing it loses the character.
- **Characters belong to a world.** A character from a friend's world cannot be carried into a
  public one, because nobody can check how it was earned. Like servers in Minecraft.
- **A list of worlds** can ride on the Nostr relays: each host announces its address, name and
  player count, the way public rooms announce themselves now. No central server is needed for it.
- **An "official" world** is then simply one that someone the community trusts keeps running.

## Performance budget

To be measured as we go. The aims:

- Server: one tick for a full world well inside the tick length, on one core.
- Network: changes only, for nearby chunks only. Start with JSON, move to a compact binary
  format when the measurements say so.
- Client: draw only what is on screen, load map chunks as the player walks, keep the first load small.
- Test with bots: a script that logs in a few hundred fake players and walks them around.

## Order of work

1. The simulation with walking, one gathering skill, a backpack. Tests that replay recorded runs.
2. The client around it, solo, with the save in the browser. This can already go to community-games.
3. Party play over WebRTC with the host deciding.
4. The runner for a dedicated host, with SQLite and key login. Try it behind Tailscale Funnel.
5. The world list, backups to git, a public world if people come.

## Open questions

- Does a world that needs someone's server still belong in community-games, or only its solo and
  party forms? Ask the maintainers before step 4.
- Is a browser tab good enough as a party host, or do background-tab limits rule it out?
- How do updates work when hosts run different versions? A version number in the handshake at least.
- Moderation and chat rules on a public world.
- Rendering (2D or 3D) is in the ideas file. It changes the client, not this design.
