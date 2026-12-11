# Ideas: a Seeker MMORPG (working title)

Status: brainstorm. What is built so far is in [STAGES.md](STAGES.md). The companion file is [ARCHITECTURE.md](ARCHITECTURE.md).

## Where this is going

A persistent online RPG set on The Seeker's planet that many people can play in the same
world at once, in a browser, and that stays fast on an ordinary laptop or phone. The reference
point for *shape and feel* is the old-school tick-based MMORPG (RuneScape is the obvious one):
a big shared world, seen from behind your character, free movement, skills that level slowly, gathering and crafting loops,
an economy between players.

Feature parity is not the goal. The direction is. Every step should be a small game that is
fun on its own and that the next step builds on.

Two rules for all of it:

- **Original, not a copy.** We borrow the genre's mechanics (ticks, tiles, skills, XP curves).
  Names, skills, world, items, art, music and interface are our own and come from The Seeker.
- **The Codex wins.** The Seeker Codex has not been read for this yet. Everything under "Seeker
  flavour" below is a guess to be checked against it. Two rules are already known: never ask a
  player to connect a wallet or sign anything, and gold belongs to the Seeker alone.

## Why this genre suits us

The old tick-based design is cheap by construction, and that is what makes it possible for a
hobby project with no budget for servers:

- The world moves in slow steps (a tick of a quarter of a second), not 60 times a second.
- Everything stands on a tile grid, so positions are two small whole numbers.
- The player sends intentions ("walk there", "use this on that"), never positions.
- Latency of a few hundred milliseconds is hardly felt, because the game was never twitchy.

So one modest machine can run a world, the traffic per player is tiny, and a slow or relayed
connection (see the architecture file) is good enough.

## Pillars

1. **One shared world you can see other people in.** Even at four players it must feel shared.
2. **Slow, legible progress.** Numbers that go up, tools that get better, places that open.
3. **Everything is made by players.** Gather, refine, craft, trade. Shops are a floor, not the source.
4. **Runs anywhere, instantly.** A link, no install, no account form, playing within seconds.
5. **Playable alone.** With no server at all, the game still works as a solo RPG.

## The core loop

Walk somewhere → gather a raw thing → refine it → make something useful → use, sell or trade it
→ afford a better tool or reach a harder place → repeat, with other people doing the same next to you.

## Feature list, by how soon

### First slice (a game already)
- A world of a few connected areas, free movement with WASD and a camera behind you
- A backpack with a fixed number of slots, and a store (bank) in one settlement
- Three skills that feed each other: one gathering, one refining, one making
- XP and levels per skill, with level gates on better resources and tools
- Other players visible, walking, with names; public chat nearby
- Your character is saved and is there when you come back

### Second slice (an RPG)
- Combat on the tick: melee first, hitpoints, food, death and what you lose by it
- Creatures with spawn points, drop tables, simple aggression
- Worn equipment with requirements and stats
- NPC shops with stock that drains and refills
- Player-to-player trade (both sides confirm, twice)
- More skills, each with its own small trick rather than "click and wait"

### Third slice (a world)
- Quests with state, dialogue and unlocks
- Ranged and a second combat style; bosses for a party
- A marketplace with buy and sell offers
- Friends list, private messages, a group (clan) chat
- Lists of the best (hiscores) per skill
- Several worlds, a list to choose from

### On its own track: indoors and ships
How these fit one engine, and in which order, is in [plans/places.md](plans/places.md).
- Buildings you walk into without loading, with upper floors
- Ships that fly over the land, several side by side
- Walking around inside a ship while it flies; seats that do things
- Fighting between ships, on the tick: targets, reach and dice, no aiming by hand

### Much later, maybe
- Player housing or claims, minigames, seasonal worlds, world events, an unsafe zone with PvP

## Seeker flavour (to be checked against the Codex)

The other community games already show places on the planet. A world map could tie them together:

| Place (from) | What you might do there |
| --- | --- |
| The fog forest (Low Pass) | Surveying: scan artifacts that rise from the fog, keep a Codex of finds |
| The frozen sea (Soundings) | Ice fishing: drill, sound the depth, record what lives below |
| The shaft (kinetic bounce) | Climbing and mining on turning rock |
| A settlement (new) | Store, shops, crafting benches, where people stand around and talk |

Skill ideas that are ours rather than the genre's:

- **Surveying** in place of plain exploration: finds fill a personal Codex, and rare ones are shared.
- **Sounding**: reading depth and ice before you drill, so fishing is a decision and not a wait.
- **Attunement** (Low Pass has the word): the slow skill that gates the strange places.
- **Brewing**: coffee keeps you awake in Low Pass. Consumables that matter outside combat.
- The visor as the interface: what you see of the world's numbers is what your visor can read.

Classes: everyone bonds with one of eight spirits, and each class sits between tech and magic.
First ideas for the classes, their skill trees and levels 1 to 50 are in
[plans/classes.md](plans/classes.md).

Feel: what would make the moments land (going up a level, sounds, kills, day and night),
ranked by what each gives for its cost, is in [plans/feel.md](plans/feel.md).

Items: families of things, what drops and what is made, coin, storage. First ideas are in
[plans/items.md](plans/items.md).

The story of the first three hours, from the boat to the pass: its people, scenes and
quests are a first draft in [plans/story-opening.md](plans/story-opening.md). The full
script, quest by quest, and the lore under it are in [plans/story/](plans/story/README.md).

SEEKER NET: other games let a holder bring their seeker along by typing an address (read only,
nothing signed). That could be a companion or a cosmetic here. It must never be power.

## Things to decide

- **Name.** "Seeker MMORPG" is a placeholder.
- **Look.** Decided: low-poly 3D in Low Pass's look, a tilted camera that turns freely, figures
  and ships made of boxes from code. See [plans/graphics-stage-1.md](plans/graphics-stage-1.md).
  The Seeker's own sprites and fonts stay for the interface (with credit).
- **How long a tick is.** Decided: 250 ms, to be confirmed by playing in stage 1. See
  [plans/DECISIONS.md](plans/DECISIONS.md) for why a short tick costs us nothing.
- **What death costs.** It decides how much the economy and the danger mean.
- **Characters per world or carried between worlds.** See the architecture file: per world is
  the honest answer unless one host is trusted by everyone.
- **How much of this belongs in community-games.** The solo game fits there as static files.
  A friends' world over Tailscale and a paid world on our server may want a repository of
  their own. See the architecture file for the three ways to play.
- **What a subscription asks of the player.** Paying for our world needs some way to bill and to
  tie the payment to the player's key. It must not turn into wallets, paid items, or a
  password-and-e-mail account, which stay under "Not doing".

## Not doing

- Wallet connections, signatures, tokens, paid items
- Twitch combat, physics, anything that needs a fast tick
- A voice chat, an app-store build, an account system with passwords and e-mail
- Copying another game's content
