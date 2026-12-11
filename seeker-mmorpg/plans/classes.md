# Classes, skill trees and levels 1 to 50

Status: second pass, written on 2026-12-11. Nothing built, nothing decided. Every name and
number here is a starting point to argue with. The Codex wins over all of it.

This is the game's design, not stage 1's scope. Stage 1 still builds the settlement, walking
and gathering. It is written now because it tells us what the settlement has to contain (see
the end).

## The mood

A sombre, quiet world. Machines that think for themselves are forbidden, and nobody here
would build one. But the planet is full of spirits, and the small ones settle in machines the
way they settle in a pine or a tide pool. The large ones keep to their places and wait to be
asked.

**Names follow from that.** A class is named like a trade or an office, with a plain old word
that already exists: Warden, Cantor, Surgeon. No invented compounds. The same goes for
abilities: short, plain, a little cold.

## In short

- There are no factions. Everyone bonds with one spirit, and the spirit you bond with is your
  class. There are **eight**: five live in the land around the settlement, two live in the
  machines of the wreck, and one is the wind over the graves.
- Each class sits somewhere between **magic** (what the great spirit does) and **tech**
  (grown machines with small spirits in them). The place on that line decides how your
  ability bar is split.
- Each class has **two skill trees**, and each tree is a different job in a fight.
- A class levels from **1 to 50**. Levels 1 to 9 teach the class. The trees open at 10. A new
  ability or a new tier arrives every four levels until 50.

From most magic to most tech:

| Class | Spirit, and where it lives | Magic / tech | Tree one | Tree two |
| --- | --- | --- | --- | --- |
| **Augur** | The Fog spirit, at the fog line | 7 / 1 | Omen: slow ruin that spreads | Unmaking: one great blow |
| **Outrider** | The Pine spirit, in the fog pines | 6 / 2 | Longshot: ranged damage on one target | Thicket: traps, roots and a familiar |
| **Cantor** | The Tide spirit, on the shore | 5 / 3 | Stillwater: healing | Riptide: holding and moving enemies |
| **Duelist** | The Wind spirit, on the headland | 4 / 4 | Tempo: fast cuts that build | Answer: making them miss, and paying it back |
| **Warden** | The Stone spirit, in the rocks | 3 / 5 | Bastion: holding a line | Breaker: slow, heavy hits up close |
| **Stoker** | The Vent spirit, at the steam vents | 2 / 6 | Pressure: bursts over an area | Works: machines that fight and help |
| **Surgeon** | The spirit in the wreck's sickbay | 2 / 6 | Triage: healing with instruments | Toxin: poison and the knife |
| **Lancer** | The spirit in the wreck's last gun | 1 / 7 | Railshot: one charged shot | Barrage: fire over an area |

By job: eleven of the sixteen trees are for damage (Omen, Unmaking, Longshot, Thicket,
Riptide, Tempo, Breaker, Pressure, Toxin, Railshot, Barrage). Two heal (Stillwater, Triage),
two stand in front (Bastion, and Answer by not being hit), and one supports (Works).

## Rules every class shares

### The bar: eight slots, split by class
You fight with a bar of eight slots. Some hold **spirit** abilities and some hold **tech**
abilities, and the split is the class's place between magic and tech: an Augur has seven
spirit slots and one tech slot, a Lancer one and seven. You learn more abilities than fit,
so what goes on the bar is a choice made at the settlement.

Slots open as you level: three at level 1, then one more at levels 4, 8, 14, 22 and 30.

### Two meters that work in opposite directions
- **Bond** pays for spirit abilities. It starts full, is spent, and comes back slowly.
- **Heat** comes from tech abilities. It starts empty and rises with each use. At full Heat
  your tech locks until it has cooled.

So a fight has a rhythm without any fast reactions: tech while Bond comes back, spirit while
the tech cools. A class far to one side leans on one meter and has to manage it well.

### Tech is grown, and something lives in it
No one builds a machine that thinks. But a grown machine is a house, and small spirits move
in. A blade, a gun's reckoner, a turret: each works because something chose to live there.
So tech is not the opposite of the spirits. It is the smaller ones, kept close.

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
| **Poisoned** | Takes damage every beat. Heals on it do less |

Pairs that are meant to happen in a party: the Cantor Soaks and the Stoker boils; the
Outrider Roots and the Warden hits what cannot step away; the Lancer's flare Marks and the
Augur unmakes what is Marked; the Surgeon puts an enemy to sleep and the Duelist wakes it.

### One small thing outside fights
Each spirit also helps a little with ordinary work. This must stay small and must never lock
a skill to a class.

| Class | Outside fights |
| --- | --- |
| Augur | Feels a strange place before it can be seen |
| Outrider | Sees creature tracks. Is seen later by creatures in fog |
| Cantor | Reads water: depth, and what is under it |
| Duelist | Walks a little faster |
| Warden | Carries more |
| Stoker | Grown pieces finish sooner |
| Surgeon | Food and medicine do more |
| Lancer | The visor names far things sooner |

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

## Augur

**Spirit:** the Fog spirit, at the fog line where the settlement ends.
**Magic / tech:** 7 / 1, the furthest toward magic.
**In a fight:** stands back and says what will happen. Then it happens.
**The trial:** shapes come out of the fog, and most of them are not there. The spirit shows
you the real one a beat before it strikes.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Unravel | S | Pulls a thread out of the target. Your ordinary ranged attack |
| 2 | Censer | T | A grown censer that burns fog. Enemies in its smoke miss more often |
| 4 | Omen | S | The target is hurt every beat, for a long time |
| 6 | Foresight | S | You see one enemy's next action. Its next attack on you misses, and your next hit on it lands for full effect |
| 8 | Hollow | S | The target deals less for a while |
| 14 | Fogbank | S | Thick fog on a patch of ground. Enemies in it cannot see out |
| 22 | Second Sight | S | For a few beats you see everything hidden. Everything near you is Marked |
| 30 | Unmake | S | Two beats, then one heavy blow. More for each thing of yours already on the target |
| 38 | Lantern | T | A grown lantern set on the ground. Omens on enemies in its light do not run out |
| 46 | Foretold | S | Name one enemy. If it falls within a few beats, your Bond comes back and everything is ready again |
| 50 | **The Fog Comes In** | S | The spirit covers the field. Enemies lose sight of each other and are hurt every beat, and every Omen spreads to all of them |

### Tree: Omen (slow ruin that spreads)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Ill Wind** S: a patch of ground where every enemy is hurt each beat | Long Shadow: Omen hurts more | Lingering: Omen lasts longer |
| 2 | 18 | **Passing** S: copies your Omens from one enemy to those beside it | Wasting: enemies under your Omens deal less | Thin Air: Hollow also slows |
| 3 | 26 | **Tally** S: every Omen on the target does three beats of harm at once | Patience: Bond comes back for each enemy under an Omen | Cold Fog: Fogbank hurts each beat |
| 4 | 34 | **Dread** S: one enemy flees for a few beats and comes back Staggered | Many Threads: each Omen on a target makes your others hurt more | Bright Lantern: Lantern lights more ground |
| 5 | 42 | **Long Night** S: for many beats your Omens do not run out, and each beat they pass to one more enemy | Inevitable: Omens hurt more on enemies under half health | Wake: an enemy falling under an Omen heals you a little |

### Tree: Unmaking (one great blow)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Rend** S: a quick, hard pull. More against an enemy you have foreseen | Loose Threads: Unravel hits harder | Clear Eye: Foresight is ready again sooner |
| 2 | 18 | **Sever** S: whatever the target was doing is lost, and it is Staggered | Unprepared: more damage to Staggered and Marked enemies | Far Sight: Unravel reaches further |
| 3 | 26 | **Echo** S: your last ability happens again at half strength | Certainty: hits after Foresight land for full effect more often | Open Eyes: Second Sight lasts longer |
| 4 | 34 | **Nothing** S: a small sphere of nothing at a spot. A beat later it closes, with heavy damage around it | Deep Cut: Unmake ignores part of armour | Quick End: Unmake takes one beat on enemies under a third of their health |
| 5 | 42 | **Erase** S: three beats, then an enormous blow to one enemy. If it falls, your Bond comes back | Gathering: each beat spent preparing a blow adds to it | Gone: after Erase nothing can see you for a beat |

---

## Outrider

**Spirit:** the Pine spirit, among the fog pines behind the settlement.
**Magic / tech:** 6 / 2.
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

## Cantor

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

Cantor gets two abilities at level 1 because a healer with nothing to hit is no fun alone.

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

## Duelist

**Spirit:** the Wind spirit, on the bare headland, among the markers for those who did not
walk away from the crash.
**Magic / tech:** 4 / 4, the middle. The wind moves you. The blade is grown, and something
small lives in its hilt.
**In a fight:** one enemy at a time, up close, and never where the blow lands.
**The trial:** a figure of wind and dust with a blade. It shows each strike a beat before it
comes. Answer every one.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Sidestep | S | The wind moves you. The next attack on you misses |
| 2 | Edge | T | The grown blade. A quick cut that makes little Heat. The third in a row hits harder |
| 4 | Lunge | S | The wind carries you several paces to a target, and you strike |
| 6 | Riposte | T | For one beat, an attack that misses you is answered with a heavy cut |
| 8 | Feint | S | The target is Staggered and your next hit on it lands for full effect |
| 14 | Shield Belt | T | A grown belt. It takes the first hit, then needs a few beats to return |
| 22 | Flurry | T | Three beats of cuts on one enemy, each faster than the last |
| 30 | Crosswind | S | Pass through a line of enemies, cutting each, and end behind the last |
| 38 | Keen Edge | T | For a few beats the blade ignores armour. Each cut makes more Heat |
| 46 | Dust Veil | S | A whirl of dust. Enemies near you miss more often, and for a beat nothing sees you |
| 50 | **The Wind Takes the Blade** | S | The spirit holds the blade with you. For a while you strike twice each beat and every attack that misses you is answered |

### Tree: Tempo (fast cuts that build)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Quicken** S: for three beats you act twice each beat | Fine Edge: Edge hits harder | Light Feet: Lunge reaches further and is ready sooner |
| 2 | 18 | **Open Vein** T: a cut that bleeds every beat. It adds to itself | Rhythm: each hit in a row on the same enemy hits harder, up to a limit | Cool Hilt: Flurry makes less Heat |
| 3 | 26 | **Hamstring** T: the target is Rooted for a short time | Opening: more damage to Staggered and Rooted enemies | Practised: Feint is ready again sooner |
| 4 | 34 | **Whirl** S: strike everyone around you. Each hit counts toward Rhythm | Cold Steel: cuts give Bond back | Onward: Crosswind is ready again if it fells something |
| 5 | 42 | **Last Word** T: a finishing cut. More the less health the target has. If it falls, your Heat is gone | Unbroken: Rhythm is kept when you change target | Calm: after a kill, your next ability takes no beat |

### Tree: Answer (making them miss, and paying it back)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Parry** T: for one beat the next blow on you does nothing and the attacker is Staggered | Reading: attacks miss you more often | Quick Step: Sidestep is ready again sooner |
| 2 | 18 | **Challenge** S: one enemy must fight you and only you for a few beats | Counter: Riposte hits harder | Good Belt: Shield Belt returns sooner |
| 3 | 26 | **Disarm** T: the target deals much less for several beats | Composure: each attack that misses you gives Bond back | Twice: Riposte answers two attacks |
| 4 | 34 | **Slip** S: step behind the target. Its next attack hits whatever now stands in front of it | Poise: you take less from an enemy you have challenged | Thick Dust: Dust Veil lasts longer |
| 5 | 42 | **Perfect Answer** S: for a few beats every attack on you misses and is answered | Measure: more damage to an enemy that missed you last beat | Alone: you hit harder when no ally stands near |

---

## Warden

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

## Stoker

**Spirit:** the Vent spirit, at the steam vents on the water's edge.
**Magic / tech:** 2 / 6.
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

## Surgeon

**Spirit:** the spirit in the wreck's sickbay, in the old machine that still counts pulses.
**Magic / tech:** 2 / 6.
**In a fight:** mends with instruments, and harms with the same knowledge.
**The trial:** the sickbay wakes. Three sleepers lie on its tables and their counts are
failing. Keep them steady. Then something comes in from the fog, and you have only the
instruments.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Steady | S | The spirit counts a pulse. One ally heals a little every beat for a while |
| 2 | Injector | T | A dart at range. Heals an ally, or Poisons an enemy |
| 4 | Scalpel | T | A close, exact cut. More for each condition on the target |
| 6 | Tourniquet | T | Ends everything that hurts an ally each beat, and gives a short shield |
| 8 | Diagnosis | S | Marks an enemy. Your next ability on it lands for full effect |
| 14 | Suture Drone | T | A small grown machine that follows one ally and mends them every beat |
| 22 | Sedative | T | One enemy sleeps for a few beats, or until it is hit |
| 30 | Resuscitate | T | Puts a fallen ally back on their feet |
| 38 | Stimulant | T | One ally acts faster and hits harder for a few beats, then is Staggered |
| 46 | Quarantine | S | A circle on the ground. Conditions on enemies inside do not run out. Allies inside cannot be given any |
| 50 | **The Count** | S | The spirit counts every pulse on the field. Allies heal each beat and cannot fall for a short time. Enemies act a beat late |

### Tree: Triage (healing with instruments)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Transfusion** T: gives some of your health to an ally. They get more than you lose | Clean Hands: Injector heals more | Slow Count: Steady lasts longer |
| 2 | 18 | **Field Dressing** T: a heal that also takes off Poisoned and Scalded | Worst First: heals do more on allies under half health | Second Drone: one more Suture Drone |
| 3 | 26 | **Stabilise** S: for two beats one ally cannot fall below one health | Cool Instruments: healing tech makes less Heat | Tight: Tourniquet's shield is larger |
| 4 | 34 | **Theatre** T: a grown lamp frame set on the ground. Allies in its light heal each beat and your heals on them do more | Aftercare: your heals leave a small heal every beat | Again: Resuscitate is ready sooner and gives more health |
| 5 | 42 | **Second Life** T: set on an ally ahead of time. If they fall within a while, they stand up at once at half health | Steady Hands: now and then a heal makes no Heat | Clean Dose: Stimulant leaves no Stagger |

### Tree: Toxin (poison and the knife)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Nerve Dart** T: Poisons and slows | Potent: Poisoned hurts more | Long Acting: Poisoned lasts longer |
| 2 | 18 | **Incision** T: a cut that makes every poison on the target act twice this beat | Anatomy: more damage to Marked enemies | Quick Study: Diagnosis is ready again sooner |
| 3 | 26 | **Miasma** T: a thrown flask. Its cloud Poisons everything in it | Compounding: each condition on a target makes your others hurt more | Rude Waking: the hit that wakes a sedated enemy counts double |
| 4 | 34 | **Paralytic** T: the target cannot act for two beats, then is Rooted | Weak Point: Scalpel lands for full effect more often on Poisoned enemies | Heavy Air: Miasma covers more ground |
| 5 | 42 | **Lethal Dose** T: all the poison left in the target acts at once. If it falls, the poison passes to those beside it | Slow Death: your poisons hurt more the longer they have run | Harvest: a Poisoned enemy falling takes some of your Heat with it |

---

## Lancer

**Spirit:** the spirit in the wreck's last gun, in the reckoner that still takes ranges.
**Magic / tech:** 1 / 7, the furthest toward tech. The one spirit slot is the reckoner itself.
**In a fight:** a long gun, a long way back. The spirit does the sums. You hold still and
fire on its count.
**The trial:** the gun deck wakes. Far out over the water, things move in the steam. The
spirit counts the range aloud. Fire when it stops counting.

### Class abilities

| Level | Ability | | What it does |
| --- | --- | --- | --- |
| 1 | Reckon | S | The spirit takes the range. Your next shot cannot miss and hits harder |
| 2 | Lance | T | The grown long gun. One heavy shot at long range |
| 4 | Set | T | Plant the gun. You cannot walk, shots reach further and make less Heat |
| 6 | Piercing Round | T | Goes through a line of enemies, and through armour |
| 8 | Flare | T | Fired over a spot. Everything under it is Marked and the fog there thins |
| 14 | Burst | T | Three quick shots at one enemy |
| 22 | Concussion Shell | T | Bursts over a patch of ground. Enemies are thrown back and Staggered |
| 30 | Coolant | T | All your Heat is gone at once. A long wait before it can be used again |
| 38 | Overwatch | T | Choose a direction. For a few beats you fire by yourself at the first enemy that moves there |
| 46 | Breach Round | T | Breaks shields, walls and machines. The target takes more from everyone |
| 50 | **The Reckoning** | S | The spirit stands along the barrel. One shot at every enemy in sight, weakest first, and none of them miss |

### Tree: Railshot (one charged shot)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Charge** T: hold for up to three beats. The shot grows with each | Heavy Rounds: Lance hits harder | Long Barrel: all shots reach further |
| 2 | 18 | **Called Shot** T: choose where. Head Staggers, legs Root, arm makes it deal less | Cold Sums: shots after Reckon hit harder still | Quick Set: Set takes no beat |
| 3 | 26 | **Through and Through** T: the shot carries on into the enemy behind at full strength | Distance: more damage the further the target | Counting: Reckon is ready again sooner |
| 4 | 34 | **Hot Load** T: the next shot makes twice the Heat, does twice the damage and ignores armour | First Shot: far more damage to an enemy that has not seen you | Spare Coolant: Coolant is ready again sooner |
| 5 | 42 | **Rail** T: three beats, then one line across the whole field. Everything on it is hit | Exact: hits that land for full effect do more | Dampers: you can take one pace while Set |

### Tree: Barrage (fire over an area)

| Tier | Level | Ability (1 point) | Passive (3 ranks) | Passive (2 ranks) |
| --- | --- | --- | --- | --- |
| 1 | 10 | **Suppress** T: fire into a cone for several beats. Enemies in it are slowed and miss more often | Fast Feed: Burst hits harder | Wide Arc: cones are wider |
| 2 | 18 | **Scatter Shell** T: light damage over a wide patch. Everything hit is Marked | Sustained: each beat of firing without a pause adds damage, up to a limit | Heat Shroud: Heat rises more slowly while Set |
| 3 | 26 | **Walking Fire** T: a line of shots that moves forward a pace each beat for four beats | Shrapnel: area hits leave enemies bleeding each beat | Big Shell: Concussion Shell covers more ground |
| 4 | 34 | **Incendiary** T: burning ground. Enemies on it are Scalded | Belt Fed: abilities used during Suppress make less Heat | Twin Watch: Overwatch fires twice each beat |
| 5 | 42 | **Fire for Effect** T: mark a large patch. For five beats the wreck's gun answers, and shells fall on it | No Shelter: area hits ignore cover and part of armour | Spotter: enemies under your Flare take more from area fire |

---

## What this asks of the settlement

- Eight spots, one per spirit, each with room for its trial:

  | Spot | Class | What the trial needs |
  | --- | --- | --- |
  | The fog line, where the settlement ends | Augur | Open ground that runs into fog |
  | The fog pines | Outrider | A long view between trees |
  | The shore | Cantor | A strip the water covers |
  | The headland, with the markers | Duelist | A small flat place, bare and windy |
  | The rocks | Warden | A narrow gap |
  | The steam vents | Stoker | A vent field at the water's edge |
  | The wreck's sickbay | Surgeon | A room with three tables |
  | The wreck's gun deck | Lancer | A gun that looks far out over the water |

- So the wreck is more than a house: two of the eight spirits live in it. That gives the
  first walk inside it a reason.
- A place to grow tech from substrate, since the second level of every class depends on it.
- A place to set the bar and hand points back. The spirit's own spot can be both.
- Something safe to hit, for trying a bar before leaving.

## Still open

- **Eight is a lot to build.** Suggested first four: Warden, Cantor, Lancer and Augur. That
  is one who stands in front, one who heals, the most tech and the most magic. The other four
  spots can be in the settlement from the start, with spirits that do not answer yet.
- **Changing class.** Can you bond with a second spirit later, and do you keep the first
  one's levels? Suggested: yes, each spirit keeps its own level, one bond active at a time.
- **What handing points back costs.** Suggested: free until level 20, then a little substrate.
- **Few who stand in front.** Only Bastion is a plain shield for the party. Answer holds one
  enemy well and a crowd badly. If groups cannot find a Warden, a second such tree is needed.
- **Playing alone.** Every class must get through the solo game. Cantor has Riptide and
  Surgeon has Toxin for that. Worth checking each class has a solo path at level 10.
- **The familiar and SEEKER NET.** A holder's seeker as a companion must never be power, so it
  cannot be the Outrider's marten. They stay two separate things.
- **The small spirits.** "Something lives in every grown machine" is a guess at the world and
  has not been checked against the Codex.
- **All numbers.** Costs, ranges, how long a beat should be, the experience curve.
