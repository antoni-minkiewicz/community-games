# Augur

Status: built out on 2026-12-11 as part of classes milestone 1. No code yet. The shared rules
(beats, Bond, Heat, how numbers grow, conditions) are in [../classes.md](../classes.md), and
every number here is at level 1 and has not been played.

**Spirit:** the Fog spirit, at the fog line where the settlement ends.
**Magic / tech:** 7 / 1, the furthest toward magic.
**In a fight:** stands back and says what will happen. Then it happens.

| | |
| --- | --- |
| Health | 90 |
| Bond | 100, comes back 7 a beat |
| Heat | cools 1 a beat, so the one tech piece is used once in a fight |
| Slots | S S T at level 1, then S at 4, 8, 14, 22 and 30 |
| Outside fights | Feels a strange place before it can be seen |

**An Omen**, in this file, is any lasting thing of yours on an enemy: Omen itself, Hollow,
Marked from your Second Sight, and standing in your Ill Wind or your Fog Bank. An enemy can
carry five at most.

## The trial

At the fog line, on open ground that runs into fog.

1. The spirit asks you to stand still. Four shapes come out of the fog. Three are not there.
2. A beat before the real one strikes, the spirit shows it to you: it alone has a thread.
   Unravel it. Hit a false one and the real one strikes you first.
3. This happens three times, with five shapes and then six.
4. The last one does not come close. The spirit gives you Omen, and you watch it fall on its
   way to you.

You leave bonded, at level 1, with Unravel and Omen. It teaches: pick the right target, and
harm that is already on its way.

## Class abilities

| Level | Ability | | Cost | Takes | Wait | Reach | What it does |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Unravel | plain | none | 1 | - | 14 | Pulls a thread out of the target. 10 damage |
| 1 | Omen | S | 15 Bond | 1 | - | 14 | The target takes 4 every beat for 10 beats |
| 2 | Censer | T | +30 Heat | 1 | 12 | 8 | A grown censer that burns fog. For 8 beats, enemies within 4 paces of it hit 20 times in 100 less often |
| 4 | Withdraw | S | 10 Bond | 1 | 8 | self | The fog takes you. You are 8 paces back, and creatures lose you for a beat |
| 6 | Foresight | S | 10 Bond | 1 | 6 | 14 | You see one enemy's next action. For 4 beats: its next attack on you misses, and your next hit on it lands for full effect |
| 8 | Hollow | S | 15 Bond | 1 | 4 | 14 | The target deals 20% less for 8 beats |
| 14 | Fog Bank | S | 25 Bond | 1 | 14 | 12 | Thick fog within 5 paces of a spot, for 6 beats. Enemies in it can only choose targets within 3 paces of themselves |
| 22 | Second Sight | S | 20 Bond | 1 | 20 | self | For 6 beats you see everything hidden within 10 paces, and every enemy there is Marked |
| 30 | Unmake | S | 30 Bond | 2 | 8 | 14 | One blow of 45, and 20% more for each Omen of yours on the target |
| 38 | Lantern | T | +40 Heat | 1 | 30 | 8 | A grown lantern set on the ground for 12 beats. Omens on enemies within 6 paces of it do not count down |
| 46 | Foretold | S | none | 0 | 40 | 14 | Name one enemy. If it falls within 6 beats, your Bond is full and every wait is over |
| 50 | **The Fog Comes In** | S | 60 Bond | 2 | once | 30 | The spirit covers the field for 10 beats. Enemies can only choose targets within 3 paces, take 6 every beat, and every Omen on one of them spreads to all of them |

Changed from the second pass: Omen moved from level 4 to level 1, so that the Augur starts
with the plain attack and one spirit ability like everyone else. **Withdraw** is new at level
4, because the class with the least health had no way to step back. Fogbank is now Fog Bank.

Censer and Lantern share the one tech slot. That is a choice made at the settlement.

## Tree: Omen (slow ruin that spreads)

| Tier | Level | Ability | | Cost | Takes | Wait | Reach | What it does |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 10 | **Ill Wind** | S | 20 Bond | 1 | 8 | 12 | For 6 beats, every enemy within 4 paces of a spot takes 5 a beat |
| 2 | 18 | **Passing** | S | 20 Bond | 1 | 6 | 14 | Copies your Omens from one enemy to up to three within 4 paces of it, with the time they have left |
| 3 | 26 | **Tally** | S | 25 Bond | 1 | 8 | 14 | Every Omen on the target that hurts each beat does three beats of harm at once, and keeps its time |
| 4 | 34 | **Dread** | S | 25 Bond | 1 | 16 | 14 | One enemy flees for 3 beats and comes back Staggered. A large creature does not flee and is only Staggered |
| 5 | 42 | **Long Night** | S | 50 Bond | 1 | 60 | self | For 10 beats your Omens do not count down, and each beat each of them passes to one more enemy within 4 paces |

| Tier | Passive | Ranks | Each rank |
| --- | --- | --- | --- |
| 1 | Long Shadow | 3 | Omen hurts 10 / 20 / 30% more |
| 1 | Lingering | 2 | Omen lasts 2 / 4 beats longer |
| 2 | Wasting | 3 | Enemies under any of your Omens deal 3 / 6 / 9% less |
| 2 | Thin Air | 2 | Hollow also slows by 15 / 30% |
| 3 | Patience | 3 | 1 more Bond a beat for each enemy under an Omen, for up to 1 / 2 / 3 enemies |
| 3 | Cold Fog | 2 | Fog Bank does 3 / 6 a beat |
| 4 | Many Threads | 3 | Each Omen on a target makes your others on it hurt 3 / 6 / 9% more |
| 4 | Bright Lantern | 2 | Lantern lights 2 / 4 paces further |
| 5 | Inevitable | 3 | Omens hurt 10 / 20 / 30% more on enemies under half health |
| 5 | Wake | 2 | An enemy falling under an Omen gives you back 4 / 8% of your health |

## Tree: Unmaking (one great blow)

| Tier | Level | Ability | | Cost | Takes | Wait | Reach | What it does |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 10 | **Rend** | S | 15 Bond | 1 | 3 | 14 | A quick, hard pull for 24. Half as much again against an enemy under your Foresight |
| 2 | 18 | **Sever** | S | 20 Bond | 1 | 8 | 14 | 10 damage. Whatever the target was doing is lost, and it is Staggered |
| 3 | 26 | **Echo** | S | 20 Bond | 1 | 10 | - | Your last ability happens again at half strength, at no further cost. Not Echo itself, and not The Fog Comes In |
| 4 | 34 | **Nothing** | S | 30 Bond | 1 | 10 | 12 | A small sphere of nothing at a spot. A beat later it closes: 50 to everything within 3 paces |
| 5 | 42 | **Erase** | S | 45 Bond | 3 | 30 | 14 | One blow of 160. If the target falls, the 45 Bond comes back |

| Tier | Passive | Ranks | Each rank |
| --- | --- | --- | --- |
| 1 | Loose Threads | 3 | Unravel does 10 / 20 / 30% more |
| 1 | Clear Eye | 2 | Foresight waits 1 / 2 beats less |
| 2 | Unprepared | 3 | 6 / 12 / 18% more damage to Staggered and Marked enemies |
| 2 | Far Sight | 2 | Unravel reaches 2 / 4 paces further |
| 3 | Certainty | 3 | A hit that lands for full effect does 60 / 70 / 80% more, not 50% |
| 3 | Open Eyes | 2 | Second Sight lasts 2 / 4 beats longer |
| 4 | Deep Cut | 3 | Unmake ignores 15 / 30 / 45% of armour |
| 4 | Quick End | 2 | Unmake takes one beat on enemies under 20 / 33% of their health |
| 5 | Gathering | 3 | Each beat spent preparing a blow adds 4 / 8 / 12% to it |
| 5 | Gone | 2 | After Erase nothing can see you for 1 / 2 beats |

Changed from the second pass: Certainty used to make full effect more likely after Foresight,
which Foresight already promises. It now makes full effect worth more.

## How it plays

**Levels 1 to 9.** Omen first, then Unravel while it works. Seven Bond a beat pays for about an
Omen every other beat, so two enemies can be kept under one each. Censer at 2 is the answer
to anything that reaches you. Withdraw at 4 is the second answer. Foresight at 6 turns the
blow you could not avoid into a miss and your next hit into a sure one. Hollow at 8 is a
second Omen for Unmake to count later.

**Alone at level 10.** Either tree works. Unmaking is the faster one: Omen, Foresight, Rend
for 54, Unravel, and the measure is down in five beats. Omen is slower and safer against
three or four at once: Ill Wind where they stand, Omen on each, Withdraw.

**A bar at level 30**, with one tree taken to its third tier:

| Leaning | Spirit slots | Tech slot |
| --- | --- | --- |
| Omen | Omen, Hollow, Ill Wind, Passing, Tally, Fog Bank, Withdraw | Censer |
| Unmaking | Omen, Foresight, Rend, Sever, Echo, Unmake, Withdraw | Censer |

**In a party.** The Lancer's Flare Marks, and a Marked enemy is one more Omen for Unmake.
The Warden's Grind keeps enemies together and standing in Ill Wind. A Cantor's Whirlpool
does the same.

## Open for this class

- Five Omens with Many Threads and Tally at once may be too much on one large creature.
- Fog Bank and The Fog Comes In depend on creatures choosing targets by sight. That is a
  rule for creatures that does not exist yet.
- One Heat cooled a beat makes the tech slot close to once a fight. If that is dull, the
  Augur could cool faster and keep the single slot.
