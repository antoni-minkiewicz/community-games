# Stage 2: two players over Tailscale, in detail

Status: plan, nothing built. Read [DECISIONS.md](DECISIONS.md) and
[stage 0](stage-0-core.md) first. It can be built alongside [stage 1](stage-1-solo.md) once
stage 0 is done, and needs stage 1's client to be seen.

## What it is

The host from stage 0 in a Node program on one friend's computer. It serves the game page and
speaks to the browsers over a socket. Tailscale is the wire. A private GitHub repository is
where the world rests between sessions.

A demo between friends. It is allowed to be a little manual. It is not allowed to lose a world.

## What was checked about Tailscale

Read in Tailscale's own documentation on 2026-12-11. Things marked "to try" were not stated
there and are the first job of this stage.

| Question | Answer |
| --- | --- |
| Can two people play for free? | Yes. Each has their own free account and network. The free plan allows 6 users and any number of devices. |
| How does the friend get in? | The host **shares one machine**: admin console, Machines, the machine's menu, Share, copy the invite link. The friend opens the link while signed in to their own account. Available on every plan. |
| What does the friend see? | Only that one machine. Only that friend sees it. |
| Which address? | The full name, `machine.tailnet-name.ts.net`. The short name does not work for a shared machine, and the 100.x number can differ on the friend's side. So the link we print uses the full name. |
| Which way do connections go? | Only towards the shared machine. That is all we need: the guest connects to the host. |
| Is a plain `http://` page on a port of our own allowed? | The default rules allow every port. A host who has tightened their rules must open ours. To try: that it works as expected from a shared-in friend. |
| Does Tailscale know who is connecting? | Yes. `tailscale whois --json <address>` on the host gives the user behind a connection. To try: that it also does for a shared-in friend. |
| Is the `tailscale` command there? | Not always on macOS. The server looks in the path, then `/usr/local/bin/tailscale`, then `/Applications/Tailscale.app/Contents/MacOS/Tailscale`. |
| Direct or relayed? | Connections start relayed and usually become direct. Tailscale's examples: 35 ms direct, 50 to 280 ms relayed. `tailscale ping <machine>` says which. Both are inside our 300 ms aim. |

## Decisions for this stage

### Plain page, straight to the server
The server listens on a port and serves both the page and the socket. The friend opens
`http://machine.tailnet-name.ts.net:8787`.

The other way would be Tailscale Serve, which puts a real HTTPS name in front. We do not use
it for the demo: it needs HTTPS switched on in the admin console, that publishes the machine
and network names in public certificate logs, it adds a proxy in the path, and there is an
open report of sockets dropping through it. We give up nothing by skipping it, because
stages 0 to 2 use nothing that browsers reserve for HTTPS pages. Traffic is encrypted by
Tailscale either way.

The server listens on the machine's Tailscale address and on `localhost`, and nowhere else.
Nobody on the same Wi-Fi can reach it.

### Who you are: Tailscale already knows
The server asks Tailscale who is behind each connection and uses that as the player. No
name to type, no key to export, nothing to lose, and it stays the same whoever hosts and
whichever browser or device you use. This matters more than it looks: a key kept by the
browser belongs to one web address, and the address changes every time the host changes, so
a guest would get a fresh character at each hand-over.

- The character file is `players/<login>.json`, readable in the repository.
- The host's own browser connects through `localhost` and counts as the machine's owner.
- If Tailscale gives no answer (the thing to try above), the page asks for a name once and
  the server trusts it. Among friends who can all edit the save anyway, that loses nothing.

### The socket
Written by hand in `tools/ws.mjs`, about a hundred lines, as the relay in the other games
is. No npm. Messages from a client are limited to 2 KB and to twenty a second, and anything
bigger or faster closes the connection.

### Three places the world is kept
| Where | How often | Survives |
| --- | --- | --- |
| Memory | every tick | nothing |
| A file on the host's disk | every 10 seconds if something changed | the server crashing, the laptop losing power |
| The git repository, pushed | every 5 minutes if something changed, and at the end | the laptop being lost, the host being away |

The file on disk is written beside the old one and renamed over it, so a crash in the middle
of writing cannot leave half a save. A crash loses ten seconds. A stolen laptop loses five minutes.

### The save repository
Separate from the game, private, shared by the group. The server uses the `git` on the
host's computer and the host's own login. Layout:

```
world.json              tick, seed, what differs from the map
players/<login>.json    one character each
HOST                    who is hosting, on which machine, since when, with which version
FORMAT                  the save format number
```

Every case the server must handle, and what it does:

| Case | What happens |
| --- | --- |
| Start, nobody hosting | Pull. Write `HOST`. Commit. Push. Start the world. |
| Start, the push is refused | Somebody got there first. Pull again, print who is hosting and their link, and stop. |
| Start, `HOST` names somebody | Print who, and how long since their last checkpoint. Stop. With `--takeover` (meant for a host who vanished) carry on from their last checkpoint. |
| Start, the save is newer than the game | Stop with "update the game: git pull". |
| Start, the save is older | Migrate it. The first checkpoint writes the new format. Print that the others must update before they host. |
| Start, the disk has a newer save than the repository | The last session ended without pushing. If `HOST` is still ours, carry on from the disk. If somebody has hosted since, keep ours aside in a branch `stranded/<date>` and use theirs. Never merge. |
| A checkpoint cannot be pushed | Keep playing. Say so in the terminal and in the game. Try again at the next one. |
| Stopping (Ctrl-C, closed terminal) | Tell the players. Save. Clear `HOST`. Commit. Push. If the push fails, say exactly that and how to finish: `node tools/server.mjs --push`. |
| The server crashes | Save to disk on the way down if it can. The next start finds the disk save and `HOST` still ours. |
| The laptop sleeps | Connections drop. On waking, the world does not try to catch up the hours: with nobody connected it was resting. |

### When the guest's connection drops
The page says "the host is away" and tries again, quickly at first and then every few
seconds. When it gets through it is sent everything in view again and carries on. The
character stands where it was.

### Versions
The welcome message carries the protocol number and a hash of the rules and content. The page
is served by the server, so a guest always gets the matching client. The check is there for
a stale tab left open from last week: it reloads itself.

## Files added

```
seeker-mmorpg/
  tools/
    server.mjs       reads the options, starts the host, serves the page, prints the link
    ws.mjs           the socket
    gitsave.mjs      the table above
    tailscale.mjs    finds the command, the machine's name and address, who is connecting
  src/client/link.js the second way of connecting: a socket to where the page came from
  docs/
    TAILSCALE.md     install, sign in, share the machine, check with tailscale ping
    SAVE-REPO.md     make the private repository, invite the friend, clone it, point the server at it
```

`link.js` picks the worker when the page is opened from static files and the socket when the
page was served by `server.mjs`. Nothing else in the client changes.

## What it is like to use

Once, for each person who will host:

1. Clone the game. Install Node.
2. `docs/TAILSCALE.md`: install Tailscale, sign in, share this machine with the friend.
3. `docs/SAVE-REPO.md`: clone the shared save repository next to the game.

Once, for a person who will only join: install Tailscale, sign in, accept the share.

Each session:

```
$ node tools/server.mjs ../our-world
Pulled the world. Last played by ana, 2 days ago, tick 48210.
You are the host now.
Play here:      http://localhost:8787
Send a friend:  http://anas-laptop.tail1234.ts.net:8787
Ctrl-C to stop and save.
```

## Order of work

1. **Try the three unknowns** with a ten-line server and a real friend or a second account:
   a shared-in browser reaches the port, the socket stays up for an hour, `whois` names the
   friend. Write what was found into the table above. *If `whois` fails for shared-in users,
   the typed name becomes the main road and nothing else changes.*
2. `ws.mjs` and `server.mjs` with the world in memory only. *Check: two browser tabs on one
   machine see each other walk.*
3. `tailscale.mjs`: the link, the listening addresses, who is connecting.
4. The save on disk every 10 seconds, and starting from it.
5. `gitsave.mjs`, case by case from the table, each with its test.
6. Dropped connections and the stale-tab reload.
7. The two documents, written while doing the set-up for real on a second machine.
8. An evening of play between two people. Note every moment something felt slow or unclear.

## Tests

- **The whole "done when" without Tailscale or GitHub.** A test makes a bare repository in a
  temporary folder to stand in for GitHub, clones it twice to stand in for two hosts, starts
  the server from the first clone, connects two bots, plays, stops the server, starts it from
  the second clone, and finds the world as it was left.
- One test per row of the git table, the same way.
- Kill the server process in the middle of play, start again, lose at most ten seconds.
- The socket: split frames, oversized messages, a client that sends too fast.
- By hand: step 8.

## Done when

Two people on two computers see each other walk and gather. One stops the server. A day later
the other starts it and both find the world as it was left. Pulling the plug on the host in
the middle of a session loses ten seconds, and nothing else.

## What could go wrong

- **Setting up Tailscale and a shared repository feels like homework.** It is two documents
  and about ten minutes, once. If it puts friends off, the browser room in the future plans
  is the answer, not more polish here.
- **Both want to play at the same time and cannot reach each other.** One hosts, the other
  waits or plays solo. Two worlds are never merged.
- **A friend edits their backpack in the repository.** Possible, and accepted among friends.
  It is why these characters cannot move to our world.
