# Classes, skill trees and levels 1 to 50

Status: third pass, written on 2026-12-11. No code yet, nothing decided. The shared rules
now carry numbers, and four of the eight classes are written out in full in
[classes/](classes/). The other four are a to-do for a later milestone. Every name and
number here is a starting point to argue with. The Codex wins over all of it.

How the classes sit in the lore (Theorem, the spirits, the glass) is outlined in
[classes-lore.md](classes-lore.md).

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
Which kind opens when:

| Class | Level 1 | 4 | 8 | 14 | 22 | 30 |
| --- | --- | --- | --- | --- | --- | --- |
| Augur | S S T | S | S | S | S | S |
| Cantor | S S T | S | T | S | T | S |
| Warden | S T T | S | T | S | T | T |
| Lancer | S T T | T | T | T | T | T |

Two things need no slot:

- **The plain attack.** Every class has one. It costs nothing and has no wait, and it is
  what you do on a beat when you choose nothing else.
- **The level 50 ability.** When the spirit shows itself it does not take a place on the bar.

### Two meters that work in opposite directions
- **Bond** pays for spirit abilities. It starts full at 100, is spent, and comes back by
  **1 each beat for every spirit slot your class has**: 7 for an Augur, 1 for a Lancer.
  Outside a fight it is full again in a few beats.
- **Heat** comes from tech abilities. It starts at 0 and rises with each use. It cools by
  **1 each beat for every tech slot your class has**: 7 for a Lancer, 1 for an Augur. At
  100 your tech locks until Heat is back down to 50.

Neither meter grows with level, and neither do costs.

So a fight has a rhythm without any fast reactions: tech while Bond comes back, spirit while
the tech cools. A class far to one side leans on one meter and has to manage it well.

### Tech is grown, and something lives in it
No one builds a machine that thinks. But a grown machine is a house, and small spirits move
in. A blade, a gun's reckoner, a turret: each works because something chose to live there.
So tech is not the opposite of the spirits. It is the smaller ones, kept close.

A level unlocks a tech ability, but to use it you grow its piece from substrate and fit it.
Better substrate grows a better piece of the same ability: a piece has a **grade** from 1
to 5, and each grade above the first adds 8% to that ability's numbers. This keeps fighting
tied to gathering and making, and gives makers something every fighter needs.

### On the tick
Fighting stays inside "no twitch combat" from the ideas file. Time is counted in **beats** of
six ticks (1.5 seconds at a 250 ms tick). You get one ability per beat. Longer abilities take
two or three beats. Nothing is aimed by hand: you pick a target or a spot on the ground.

How the class files write it down:

- **Cost** is Bond spent (`15 Bond`) or Heat made (`+20 Heat`).
- **Takes** is how many beats it uses. `0` means it does not use your beat.
- **Wait** is when it can be used again. `3` means on the third beat after. `-` means the
  next beat.
- **Reach** is in paces. A pace is about a metre. `Close` is 2 paces.

### The numbers, and how they grow
- Every amount of health, damage and healing in the class files is written **at level 1**.
  At level L it is multiplied by **1 + 0.08 x (L - 1)**: 1.72 at level 10, 2.52 at 20,
  3.32 at 30, 4.12 at 40 and 4.92 at 50. Times, costs, reaches and percentages do not grow.
- An attack **hits** 95 times in 100. Heals and shields do not miss.
- An attack **lands for full effect** 5 times in 100, and then does half as much again.
- **Armour** is a percentage taken off each hit, never more than 60.
- A **shield** takes damage in your place until it is used up or runs out.
- Two things of the same kind do not add up. The larger one counts.
- **The measure.** A plain creature of your level has 80 health and hits for 10 every second
  beat. A class alone should fell it in four to six beats and lose under a third of its own
  health doing so. Every number below was set against that, and none has been played.

### Conditions
A small shared set, so classes can set each other up:

| Condition | What it does |
| --- | --- |
| **Soaked** | 6 beats. Moves 15% slower. Takes 25% more from heat and steam |
| **Scalded** | 4 beats. Takes 4 every beat |
| **Rooted** | 2 beats. Cannot move, can still act |
| **Staggered** | Its next action comes a beat late. Then it is over |
| **Marked** | 6 beats. Seen through fog. Takes 10% more from everyone |
| **Poisoned** | 6 beats. Takes 3 every beat. Heals on it do 30% less |

A condition put on again starts its time again. It does not stack on itself.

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
| 1 | Bonding: the plain attack, your first spirit ability, three bar slots |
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
| 50 | The spirit shows itself: the class's last and largest ability. Once in a fight, and it needs no slot |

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

## The first four: built out

Classes milestone 1. These four are written out in full, one file each: every ability with
its cost, its time, its wait and its reach, every passive with what each rank gives, the
trial step by step, and how the class plays alone. They are built together with combat on
the tick (step 3 of "More game" in [future.md](future.md)).

| Class | File | Stands for |
| --- | --- | --- |
| **Warden** | [classes/warden.md](classes/warden.md) | The one who stands in front |
| **Cantor** | [classes/cantor.md](classes/cantor.md) | The one who heals |
| **Lancer** | [classes/lancer.md](classes/lancer.md) | The most tech |
| **Augur** | [classes/augur.md](classes/augur.md) | The most magic |

## The other four: to do in classes milestone 2

**To do, classes milestone 2:** Outrider, Duelist, Stoker and Surgeon. Start when the first
four have been played in a party and alone. Until then their four spots stand in the
settlement and their spirits do not answer.

What is below is the second-pass draft, kept as it was. For each class the to-do is:

- [ ] A plain attack and a first spirit ability at level 1, as the shared rules now ask.
- [ ] The order in which its spirit and tech slots open.
- [ ] Cost, time, wait and reach for every ability, and a number for every rank.
- [ ] The trial, step by step.
- [ ] A check that it gets through the game alone from level 10.
- [ ] Names: a few compounds are left from the first pass (Fogstep and others).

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

- **The other four classes.** To do in classes milestone 2, see above. Their spots are in
  the settlement from the start, with spirits that do not answer yet.
- **Whether the measure is right.** Every number in the four class files hangs on one plain
  creature and one growth rule. Both are guesses until combat on the tick can be played.
- **Bond for the Lancer.** One Bond a beat means Reckon and The Reckoning draw on the same
  small well. That is meant, and may be too tight.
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
- **All numbers.** They exist now for four classes, and none has been played. How long a
  beat should be and the experience curve are as open as before.
