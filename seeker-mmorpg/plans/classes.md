# Classes, skill trees and levels 1 to 50

Status: first ideas, written on 2026-12-11. Nothing built, nothing decided. Every name and
number here is a starting point to argue with. The Codex wins over all of it.

This is the game's design, not stage 1's scope. Stage 1 still builds the settlement, walking
and gathering. It is written now because it tells us what the settlement has to contain (see
the end).

## In short

- There are no factions. Everyone bonds with one of **four spirits** that live around the
  settlement. The spirit you bond with is your class.
- Each class sits somewhere between **magic** (what the spirit does) and **tech** (what you
  grow from substrate). The place on that line decides how your ability bar is split.
- Each class has **two skill trees**, and each tree is a different job in a fight. Four
  classes, eight jobs.
- A class levels from **1 to 50**. Levels 1 to 9 teach the class. The trees open at 10. A new
  ability or a new tier arrives every four levels until 50.

| Class | Spirit, and where it lives | Magic / tech | Tree one | Tree two |
| --- | --- | --- | --- | --- |
| **Pinewalker** | The Pine spirit, in the fog pines | 6 / 2 | Longshot: ranged damage on one target | Thicket: traps, roots and a familiar |
| **Tidecaller** | The Tide spirit, on the shore | 5 / 3 | Stillwater: healing | Riptide: holding and moving enemies |
| **Stonewarden** | The Stone spirit, in the rocks | 3 / 5 | Bastion: holding a line | Breaker: slow, heavy hits up close |
| **Ventwright** | The Vent spirit, at the steam vents | 2 / 6 | Pressure: bursts over an area | Works: machines that fight and help |

## Rules every class shares

### The bar: eight slots, split by class
You fight with a bar of eight slots. Some hold **spirit** abilities and some hold **tech**
abilities, and the split is the class's place between magic and tech: a Pinewalker has six
spirit slots and two tech slots, a Ventwright two and six. You learn more abilities than fit,
so what goes on the bar is a choice made at the settlement.

Slots open as you level: three at level 1, then one more at levels 4, 8, 14, 22 and 30.

### Two meters that work in opposite directions
- **Bond** pays for spirit abilities. It starts full, is spent, and comes back slowly.
- **Heat** comes from tech abilities. It starts empty and rises with each use. At full Heat
  your tech locks until it has cooled.

So a fight has a rhythm without any fast reactions: tech while Bond comes back, spirit while
the tech cools. A class far to one side leans on one meter and has to manage it well.

### Tech is grown, not learned
A level unlocks a tech ability, but to use it you grow its piece from substrate and fit it.
Better substrate grows a better piece of the same ability. This keeps fighting tied to
gathering and making, and gives makers something every fighter needs.

### On the tick
Fighting stays inside "no twitch combat" from the ideas file. Time is counted in **beats** of
six ticks (1.5 seconds at a 250 ms tick). You get one ability per beat. Longer abilities take
two or three beats. Nothing is aimed by hand: you pick a target or a spot on the ground.

### Conditions
A small shared set, so classes can set each other up:

| Condition | What it does |
| --- | --- |
| **Soaked** | Slightly slower. Takes more from heat and steam |
| **Scalded** | Takes damage every beat |
| **Rooted** | Cannot move, can still act |
| **Staggered** | Its next action comes a beat late |
| **Marked** | Seen through fog. Takes more from everyone |

Pairs that are meant to happen in a party: the Tidecaller Soaks and the Ventwright boils; the
Pinewalker Roots and the Stonewarden hits what cannot step away; the Stonewarden holds the
line and everyone else stands behind it.

### One small thing outside fights
Each spirit also helps a little with ordinary work. This must stay small and must never lock
a skill to a class.

| Class | Outside fights |
| --- | --- |
| Pinewalker | Sees creature tracks. Is seen later by creatures in fog |
| Tidecaller | Reads water: depth, and what is under it |
| Stonewarden | Carries more |
| Ventwright | Grown pieces finish sooner |

## Levels and experience

Class experience is separate from skill experience. Cutting pines levels the cutting skill and
not your class. Class experience comes from fights, from a spirit's tasks, from pushing the fog
back, and from finding a place for the first time.

**Experience from level L to level L+1 is 50 × L × (L+1).** The total needed to be level n is
50 × (n−1) × n × (n+1) / 3, which is always a whole number.

| Level | This level costs | Total so far | Hoped-for hours played |
| --- | --- | --- | --- |
| 2 | 100 | 100 | |
| 5 | 1 000 | 2 000 | 1 |
| 10 | 4 500 | 16 500 | 3 |
| 15 | 10 500 | 56 000 | |
| 20 | 19 000 | 133 000 | 12 |
| 25 | 30 000 | 260 000 | |
| 30 | 43 500 | 449 500 | 30 |
| 35 | 59 500 | 714 000 | |
| 40 | 78 000 | 1 066 000 | 60 |
| 45 | 99 000 | 1 518 000 | |
| 50 | 122 500 | 2 082 500 | 100 |

The hours are a wish, not a measurement. They need experience per hour to grow from about
5 000 early to about 25 000 near the end.

### What arrives when

| Level | What you get |
| --- | --- |
| 1 | Bonding: a basic attack, your first spirit ability, three bar slots |
| 2 | Your first grown piece of tech |
| 4, 6, 8 | A class ability each. Bar slots four and five at 4 and 8 |
| **10** | **The trees open.** Tier 1, and one point per level from here on |
| 14 | Class ability, bar slot six |
| **18** | Tier 2 |
| 22 | Class ability, bar slot seven |
| **26** | Tier 3 |
| 30 | Class ability, bar slot eight |
| **34** | Tier 4 |
| 38 | Class ability |
| **42** | Tier 5, with each tree's capstone |
| 46 | Class ability |
| 50 | The spirit shows itself: the class's last and largest ability |

### How the trees work
- You get **41 points**: one at each level from 10 to 50.
- Each tree has five tiers. A tier holds one **ability** (1 point) and two **passives** (one
  with 3 ranks, one with 2), so 6 points a tier and **30 points a tree**.
- A tier opens at its level (10, 18, 26, 34, 42) and once you have 5 points in this tree for
  each tier before it (5, 10, 15, 20).
- At level 50 that allows one tree in full and the other up to its third tier (30 + 11), or
  both trees deep with only one capstone (21 + 20). Both capstones would cost 42 points. You
  have 41, on purpose.
- Points are handed back at your spirit's spot in the settlement. What that costs is open.

In the tables below, **S** is a spirit ability and **T** is tech.

---

## Pinewalker

**Spirit:** the Pine spirit, among the fog pines behind the settlement.
**Magic / tech:** 6 / 2, the furthest toward magic.
**In a fight:** stays far away, picks one target, and is hard to find.
**The trial:** something comes toward you through the fog. The spirit shows you where it is.
Bring it down before it reaches you.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Needle | S | A pine needle thrown hard. Your ordinary ranged attack |
| 2 | Resin Trap | T | Set on the ground. The first enemy to cross it is Rooted |
| 4 | Fogstep | S | Step a few paces through the fog at once. Creatures lose you for a beat |
| 6 | Mark | S | The target is Marked |
| 8 | Scent Lure | T | A grown pod that draws creatures to it for a while |
| 14 | Volley | S | Needles fall on a patch of ground |
| 22 | Fog Cloak | S | Hard to see until you act. The first attack out of the cloak hits harder |
| 30 | Heartwood Shot | S | Two beats to draw, then one very heavy hit. More to a Marked target |
| 38 | Seed Drone | T | A small grown flier that circles above, lets you see further and Marks what it sees |
| 46 | Old Growth | S | Roots break out over a wide area. Everything in it is Rooted and hurt every beat |
| 50 | **The Standing Forest** | S | The spirit raises pines across the field. Allies among them are cloaked. Enemies among them are Marked and slow |

### Tree: Longshot (ranged damage on one target)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Steady Aim** S: stand still for a beat. The next shot cannot miss and hits harder | Sharp Needles: Needle hits harder | Long Sight: all shots reach further |
| 2 | 18 | **Pinning Shot** S: the hit Roots the target for a short time | Hunter's Eye: Marked targets take more from you | Clean Step: Fogstep readies Steady Aim |
| 3 | 26 | **Split Needle** S: the shot goes through and hits everything in a line | Far Is Better: more damage the further the target | Thrift: Volley costs less Bond |
| 4 | 34 | **Deadfall** S: a dead pine drops on the target. Heavy damage, Staggered | Exposed: Rooted and Staggered targets are hit for full effect more often | Quick Draw: Heartwood Shot draws faster |
| 5 | 42 | **One Clean Shot** S: only from the cloak. Ignores armour. If it kills, Fog Cloak is ready again | Patience: each beat without attacking adds to the next shot, up to a limit | Last Needle: a kill gives Bond back |

### Tree: Thicket (traps, roots and a familiar)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Call the Marten** S: a marten made of fog fights beside you until it falls | Kin: the marten is tougher and bites harder | Spare Resin: one more Resin Trap may lie on the ground |
| 2 | 18 | **Bramble Line** S: a line of thorns. Enemies crossing it are slowed and hurt | Thorns: Rooted enemies take damage every beat | Quick Hands: traps are ready again sooner |
| 3 | 26 | **Snare Pod** T: a grown pod that bursts and Roots everything around it | Scent: what the marten bites is Marked | Strong Lure: Scent Lure lasts longer and reaches further |
| 4 | 34 | **Overgrow** S: for a few beats every trap and bramble on the field is twice the size | Cover: you take less while an enemy near you is Rooted | It Comes Back: the marten returns by itself a while after falling |
| 5 | 42 | **The Wood Wakes** S: every Rooted enemy is struck hard, and the roots spread to its neighbours | Deep Roots: Rooted lasts longer | Den: a second marten |

---

## Tidecaller

**Spirit:** the Tide spirit, on the shore of the warm sea.
**Magic / tech:** 5 / 3.
**In a fight:** keeps people alive, and decides where the enemy is allowed to stand.
**The trial:** three travellers are caught on the shore as the water comes in. Keep all three
standing until it goes out again.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Splash | S | A bolt of warm water. Your ordinary ranged attack. Soaks |
| 1 | Mend | S | Heals one ally |
| 2 | Salt Lamp | T | A grown lamp set on the ground. Allies near it heal slowly |
| 4 | Ebb | S | Takes one condition off an ally |
| 6 | Tidepull | S | Drags an enemy a few paces toward you and Soaks it |
| 8 | Rebreather | T | For a while one ally ignores fog and gas and takes less damage |
| 14 | Spring Tide | S | Heals everyone near you over several beats |
| 22 | Sounding Line | T | A weighted line dropped on a spot. Shows what is hidden there and Marks it |
| 30 | Wash Ashore | S | Puts a fallen ally back on their feet with part of their health |
| 38 | Slack Water | S | A wide patch where enemies act a beat slower |
| 46 | Desalter | T | A grown device. Each Soaked enemy near it is dried, and each one dried heals your party |
| 50 | **The Tide Itself** | S | The spirit sends one wave across the field. Allies it passes are healed. Enemies are pushed back and Soaked |

Tidecaller gets two abilities at level 1 because a healer with nothing to hit is no fun alone.

### Tree: Stillwater (healing)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Tide Pool** S: a pool on the ground that heals allies standing in it | Deep Draught: Mend heals more | Calm: Bond comes back faster while nobody is hitting you |
| 2 | 18 | **Buoy** S: a shield on one ally. When it breaks it heals a little | Overflow: healing past full health becomes a small shield | Clean Water: Ebb takes off one more condition |
| 3 | 26 | **Linked Current** S: ties two allies. Healing one heals the other by half | Long Reach: heals reach further | Rising Water: Tide Pool grows the longer it stands |
| 4 | 34 | **Still the Surface** S: the next heavy hit on one ally within a few beats does nothing | Patient Tide: slow heals last more beats | Firm Ground: Wash Ashore gives more health and a short shield |
| 5 | 42 | **Hundred-Year Tide** S: a long, slow heal on the whole party. Each beat also takes off one condition | Easy Flow: heals cost less Bond | In Time: once in a while, a heal on an ally near death takes no beat |

### Tree: Riptide (holding and moving enemies)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Riptide** S: a line of fast water that drags enemies along it and hurts them | Salt in the Wound: Soaked enemies take more from you | Drenched: Soaked lasts longer |
| 2 | 18 | **Whirlpool** S: a patch that draws enemies to its middle and Roots them there | Cold Current: Splash slows more | Wide Pull: Tidepull also takes up to two enemies beside the target |
| 3 | 26 | **Depth Charge** T: a grown charge that sinks, then bursts. Much more against Soaked enemies | Crushing Depth: more damage to enemies under half health | Strong Eddy: Whirlpool holds longer |
| 4 | 34 | **Undertow** S: on one enemy. Each time it moves it is hurt and pulled back | Brackish: Soaked enemies are hurt every beat | Wet Ground: Depth Charge leaves a pool that Soaks |
| 5 | 42 | **Breakwater** S: a wall of water across the field. Enemies cannot cross, and those that touch it are thrown back and Staggered | Long Tide: everything you hold or slow stays so longer | Backwash: Bond comes back when a held enemy falls |

---

## Stonewarden

**Spirit:** the Stone spirit, in the rocks above the settlement.
**Magic / tech:** 3 / 5.
**In a fight:** stands in front. Nothing gets past, or nothing survives the hit.
**The trial:** a gap between two rocks, and creatures that want through it. Let none pass.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Brace | S | For one beat you take far less. Each hit you take while braced gives Bond back |
| 2 | Plate | T | Grown shell plating. Use it to lock the plates: a shield that soaks up damage |
| 4 | Grind | S | A low grinding of stone. Creatures near you turn on you |
| 6 | Hammer Arm | T | A grown striker. A heavy hit up close that Staggers |
| 8 | Anchor | T | Spikes into the ground. You cannot be moved or knocked down, and cannot walk |
| 14 | Stone Skin | S | Thick armour that crumbles away over many beats |
| 22 | Ram | T | Run a few paces in a straight line and push everything in the way |
| 30 | Faultline | S | The ground cracks in a line. Damage, and Staggered |
| 38 | Bulwark Frame | T | A grown wall section. Allies behind it cannot be hit from range |
| 46 | Bedrock | S | Allies near you take less. The part they do not take comes to you |
| 50 | **The Mountain Stands** | S | The spirit stands in you. For a while your health cannot fall below one and everything near must attack you. At the end, what you took goes out as a shockwave |

### Tree: Bastion (holding a line)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Interpose** S: step in front of an ally. The next hit meant for them hits you | Thick Plate: Plate soaks up more | Loud Stone: Grind reaches further and holds longer |
| 2 | 18 | **Spiked Plates** T: for a few beats, whoever hits you is hurt | Mass: more health | Set Feet: Brace is ready again sooner |
| 3 | 26 | **Hold the Line** S: you and the allies beside you form a line. Enemies cannot pass between you and all of you take less | Cool Shell: defensive tech makes less Heat | Barbed Anchor: while anchored, whoever hits you is Staggered |
| 4 | 34 | **Reforge** T: lose all Heat and bring Plate back to full | Mendable: heals on you do more | Second Frame: one more Bulwark Frame, and both are sturdier |
| 5 | 42 | **Keystone** S: for a few beats all damage to your party comes to you, halved | Old Stone: Stone Skin crumbles more slowly | Unmoved: the first hit that would fell you in a fight leaves you on one health |

### Tree: Breaker (slow, heavy hits up close)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Wind Up** S: spend a beat. The next Hammer Arm hits twice as hard and in an arc | Heavy Arm: Hammer Arm hits harder | Ringing: Staggered lasts longer |
| 2 | 18 | **Sunder** T: breaks armour. The target takes more from everyone for a while | Follow Through: more damage to Staggered enemies | Run Down: Ram ends with a free hit |
| 3 | 26 | **Quarry Charge** T: a grown charge set on an enemy or the ground. It bursts two beats later | Solid Hit: heavy hits give Bond back | Wide Fault: Faultline is wider and longer |
| 4 | 34 | **Aftershock** S: your next three heavy hits each land again a beat later at half strength | Running Hot: more damage the more Heat you carry | Spreading Cracks: Sunder also reaches enemies beside the target |
| 5 | 42 | **Rockfall** S: a slab comes down on a patch of ground. Very heavy damage, everything Staggered, and rubble that slows whoever walks on it | Momentum: each heavy hit in a row hits harder, up to a limit | Dust: enemies standing in your rubble miss more often |

---

## Ventwright

**Spirit:** the Vent spirit, at the steam vents on the water's edge.
**Magic / tech:** 2 / 6, the furthest toward tech.
**In a fight:** runs hot on purpose. Builds Heat, then lets it all go at the right moment, or
covers the field in machines.
**The trial:** three vents are about to blow and creatures are coming up the shore. Hold the
pressure, then let it out when they are standing on it.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Kindle | S | The spirit warms your tools. Your next tech ability hits harder and makes less Heat |
| 2 | Steam Jet | T | A short cone of steam. Scalds |
| 4 | Relief Valve | T | Lets all your Heat out around you. The more Heat, the more damage |
| 6 | Rivet | T | A hot rivet shot at range. Staggers |
| 8 | Warm Draft | S | Allies near you get a little health back and Bond returns faster for a few beats |
| 14 | Vent Turret | T | A grown turret that puffs steam at the nearest enemy |
| 22 | Boiler | T | Set on the ground. Builds pressure for three beats, then bursts |
| 30 | Updraft | S | A column of steam lifts you or an ally and sets them down a few paces away. Enemies under it are Scalded |
| 38 | Overclock | T | For a few beats tech makes no Heat. When it ends your Heat is full |
| 46 | Heat Sink | T | A grown device that draws Heat and Scalded off your party. When it is full it bursts |
| 50 | **The Vent Opens** | S | The spirit splits the ground. Geysers go off in rings outward from you. Enemies are Scalded and thrown, allies in the steam act faster |

### Tree: Pressure (bursts over an area)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Superheat** T: the next Steam Jet is a long line and Scalds harder | Wet Steam: Scalded does more each beat | Wide Valve: Relief Valve reaches further |
| 2 | 18 | **Flash Boil** T: a Soaked or Scalded enemy bursts. Damage to it and to those beside it | Redline: more damage while your Heat is above half | Quick Cool: a tech lock ends sooner |
| 3 | 26 | **Blowback** T: a blast that throws enemies away from you and moves you a step back | Banked Fire: Kindle is ready again sooner | Carry Over: Flash Boil Scalds what it hits |
| 4 | 34 | **Critical Pressure** S: for three beats full Heat does not lock your tech and everything hits harder. Then the Heat lets go by itself | Bleed Off: a Scalded enemy falling takes some of your Heat with it | Fast Boiler: Boiler bursts a beat sooner |
| 5 | 42 | **Blowout** T: all your Heat goes down one long line. Damage by Heat, and a scalding cloud stays behind | Thick Cloud: your steam clouds stay longer | Pilot Light: after any tech lock, your first ability hits harder |

### Tree: Works (machines that fight and help)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Patch Kit** T: mends an ally or one of your machines | Well Grown: machines are sturdier and last longer | Second Turret: one more Vent Turret may stand |
| 2 | 18 | **Steam Screen** S: a cloud that hides allies. Shots into it miss more often | Good Seals: turrets hit harder | Lasting Warmth: Warm Draft lasts longer |
| 3 | 26 | **Relay Pylon** T: joins your machines. They pick one target and fire together | Lean Build: machines cost less Heat to set | Slow Mend: Patch Kit keeps healing for a few beats |
| 4 | 34 | **Walker** T: a small grown machine on legs that follows you and carries a turret | Shelter: allies near your machines take less | Parting Gift: a machine that is destroyed bursts |
| 5 | 42 | **Full Works** T: for a few beats every machine you have out fires twice as fast and is mended to full | Third Turret: one more Vent Turret may stand | Warm Start: machines act on the beat they are set |

---

## What this asks of the settlement

- Four spots, one per spirit: the pines, the shore, the rocks, the steam vents. Each needs
  room around it for its trial, and each trial needs a different shape of ground: open fog
  with a long view, a strip of shore the water covers, a narrow gap, a vent field.
- A place to grow tech from substrate, since the second level of every class depends on it.
- A place to set the bar and hand points back. The spirit's own spot can be both.
- Something safe to hit, for trying a bar before leaving.

## Still open

- **Changing class.** Can you bond with a second spirit later, and do you keep the first
  one's levels? Suggested: yes, each spirit keeps its own level, one bond active at a time.
- **What handing points back costs.** Suggested: free until level 20, then a little substrate.
- **Four classes and three roles.** Both healing trees are spirit-side (Stillwater, and a
  little in Works). If healers turn out rare, Works can take more of it.
- **Playing alone.** Every class must get through the solo game. The healer's Riptide tree and
  the Stonewarden's Breaker tree are there for that. Worth checking each class has a solo path
  at level 10.
- **The familiar and SEEKER NET.** A holder's seeker as a companion must never be power, so it
  cannot be the Pinewalker's marten. They stay two separate things.
- **All numbers.** Costs, ranges, how long a beat should be, the experience curve.
