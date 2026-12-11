# Warden

Status: built out on 2026-12-11 as part of classes milestone 1. No code yet. The shared rules
(beats, Bond, Heat, how numbers grow, conditions) are in [../classes.md](../classes.md), and
every number here is at level 1 and has not been played.

**Spirit:** the Stone spirit, in the rocks above the settlement.
**Attunement / instrument:** 3 / 5.
**In a fight:** stands in front. Nothing gets past, or nothing survives the hit.

| | |
| --- | --- |
| Health | 160 |
| Bond | 100, comes back 3 a beat. Brace gives more |
| Heat | cools 5 a beat |
| Slots | S T T at level 1, then S at 4, T at 8, S at 10, T at 16, T at 24 |
| Outside fights | Carries more |

**A heavy hit**, in this file, is Hammer Arm, Ram, Faultline, Quarry Charge or Rockfall.

## In the lore

Added in the revision of 2026-12-11. Detail in [../classes-lore.md](../classes-lore.md).

- **The calling.** The Stone forgets nothing. It wants someone who will stand between the
  shore and whatever comes to read it.
- **Its house on you.** The stone in the chest. It is a piece of the Stone's own rock, and
  the Stone is in it the way it is in the mountain. The slabs on the shoulders are only rock.
- **Attunement and the instrument.** 3 / 5. A Warden attunes to one thing, the ground
  they are standing on, and lets grown plate do the rest.
- **Against Theorem.** A Warden guards the land from readers. The Survey is a reader, and
  so is the glass on your own face. The Stone has not said what it expects you to do about
  that.
- **The two paths.** Breaker is the path of more: the Stone reaching further through you.
  Bastion is the path of less: you are a place where things stop.
- **Who else carries it.** Ise, at the camp. She does not say so. The ring of posts is the
  Stone's, and she speaks to a Warden a little more shortly than to anyone else.

## The trial

In the rocks, at a narrow gap between two of them.

1. The spirit asks you to stand in the gap. Creatures come up the slope and want through.
2. They come one at a time, then in twos. Strike what is in front of you. Whatever you are
   not facing walks past.
3. A large one comes last and winds up a blow that would put you on the ground. The spirit
   gives you Brace. Brace on the beat it lands.
4. Let none pass. If one does, the slope empties and it begins again.

You leave bonded, at level 1, with Strike and Brace. It teaches: where you stand matters
more than what you press, and the beat to Brace on is the beat the blow lands.

## Class abilities

| Level | Ability | | Cost | Takes | Wait | Reach | What it does |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Strike | plain | none | 1 | - | Close | A blow with whatever is in your hand. 10 damage |
| 1 | Brace | S | none | 1 | 4 | self | Until your next beat you take 60% less. Each hit you take while braced gives 5 Bond |
| 2 | Plate | T | +20 Heat | 1 | 8 | self | Grown shell plating. Lock the plates: a shield of 40 for 6 beats |
| 4 | Grind | S | 10 Bond | 1 | 6 | self | A low grinding of stone. Creatures within 6 paces turn on you for 4 beats |
| 6 | Hammer Arm | T | +18 Heat | 1 | 3 | Close | A grown striker. 26 damage, and Staggers |
| 8 | Anchor | T | +10 Heat | 0 | 6 | self | Spikes into the ground for up to 8 beats. You cannot be moved or knocked down, and cannot walk. Lifting it takes no beat |
| 10 | Stone Skin | S | 25 Bond | 1 | 20 | self | 30 armour that crumbles by 3 each beat, so 10 beats |
| 16 | Ram | T | +25 Heat | 1 | 8 | 8 | Run 8 paces in a straight line. Everything in the way takes 18 and is pushed to the end of it |
| 24 | Faultline | S | 25 Bond | 1 | 8 | 10 | The ground cracks in a line 10 paces long. 30 damage, and Staggered |
| 32 | Bulwark Frame | T | +35 Heat | 1 | 20 | 4 | A grown wall section, 4 paces wide, with 120 health, for 12 beats. Allies behind it cannot be hit from range across it |
| 40 | Bedrock | S | 30 Bond | 1 | 30 | self | For 8 beats allies within 6 paces take 30% less. That part comes to you, after your armour |
| 48 | **The Mountain Stands** | S | 60 Bond | 1 | once | self | The spirit stands in you for 6 beats. Your health cannot fall below one and every enemy within 10 paces must attack you. At the end, half of what you took goes out to everything within 8 paces |

Changed from the second pass: **Strike** is new, because the Warden had no ordinary attack
before Hammer Arm at level 6. Brace costs no Bond. It is how a Warden gets Bond.

## Tree: Bastion (holding a line). The path of less

| Tier | Level | Ability | | Cost | Takes | Wait | Reach | What it does |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 12 | **Interpose** | S | 10 Bond | 0 | 4 | 6 | Step in front of an ally. The next hit meant for them within 2 beats hits you |
| 2 | 20 | **Spiked Plates** | T | +20 Heat | 1 | 12 | self | For 5 beats, whoever hits you up close takes 8 |
| 3 | 28 | **Hold the Line** | S | 30 Bond | 1 | 30 | self | For 6 beats you and the allies within 3 paces on either side form a line. Enemies cannot pass between you, and all of you take 20% less |
| 4 | 36 | **Reforge** | T | none | 1 | 30 | self | Your Heat is gone, and Plate is ready and whole |
| 5 | 44 | **Keystone** | S | 50 Bond | 1 | 60 | self | For 4 beats all damage to your party within 15 paces comes to you, halved |

| Tier | Passive | Ranks | Each rank |
| --- | --- | --- | --- |
| 1 | Thick Plate | 3 | Plate takes 10 / 20 / 30% more |
| 1 | Loud Stone | 2 | Grind reaches 2 / 4 paces further and holds 1 / 2 beats longer |
| 2 | Mass | 3 | 5 / 10 / 15% more health |
| 2 | Set Feet | 2 | Brace waits 1 / 2 beats less |
| 3 | Cool Shell | 3 | Plate, Anchor, Spiked Plates and Bulwark Frame make 10 / 20 / 30% less Heat |
| 3 | Barbed Anchor | 2 | While anchored, whoever hits you is Staggered, once every 4 / 2 beats |
| 4 | Mendable | 3 | Heals on you do 5 / 10 / 15% more |
| 4 | Second Frame | 2 | One more Bulwark Frame may stand / and both have half as much health again |
| 5 | Old Stone | 3 | Stone Skin lasts 12 / 14 / 16 beats |
| 5 | Unmoved | 2 | Once in a fight, a hit that would fell you leaves you on one health / and nothing hurts you until your next beat |

## Tree: Breaker (slow, heavy hits up close). The path of more

| Tier | Level | Ability | | Cost | Takes | Wait | Reach | What it does |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 12 | **Wind Up** | S | 10 Bond | 1 | 4 | self | Your next Hammer Arm within 3 beats hits twice as hard, and hits everything within 3 paces in front of you |
| 2 | 20 | **Sunder** | T | +22 Heat | 1 | 8 | Close | 16 damage. Breaks armour: the target takes 15% more from everyone for 6 beats |
| 3 | 28 | **Quarry Charge** | T | +30 Heat | 1 | 8 | 6 | A grown charge set on an enemy or the ground. Two beats later: 55 to everything within 3 paces |
| 4 | 36 | **Aftershock** | S | 30 Bond | 0 | 30 | self | Your next three heavy hits within 10 beats each land again a beat later at half strength |
| 5 | 44 | **Rockfall** | S | 45 Bond | 2 | 30 | 8 | A slab comes down within 4 paces of a spot. 90 damage, everything Staggered, and rubble for 8 beats that slows whoever walks on it by 30% |

| Tier | Passive | Ranks | Each rank |
| --- | --- | --- | --- |
| 1 | Heavy Arm | 3 | Hammer Arm does 10 / 20 / 30% more |
| 1 | Ringing | 2 | What you Stagger is late by two beats, half the time / every time |
| 2 | Follow Through | 3 | 8 / 16 / 24% more damage to Staggered enemies |
| 2 | Run Down | 2 | Ram ends with a free Strike / a free Hammer Arm that makes no Heat |
| 3 | Solid Hit | 3 | A heavy hit that lands gives 2 / 4 / 6 Bond |
| 3 | Wide Fault | 2 | Faultline is 1 / 2 paces wider and 2 / 4 longer |
| 4 | Running Hot | 3 | 1 / 2 / 3% more damage for every 10 Heat you carry |
| 4 | Spreading Cracks | 2 | Sunder also reaches 1 / 2 enemies beside the target |
| 5 | Momentum | 3 | Each heavy hit after another, with no more than two beats between, does 4 / 8 / 12% more, up to three in a row |
| 5 | Dust | 2 | Enemies standing in your rubble hit 10 / 20 times in 100 less often |

## How it plays

**Levels 1 to 11.** Strike, and Brace when the blow comes. Brace is free, cuts the hit by
more than half and pays 5 Bond for it, so a Warden who reads the creature ends a fight with
more Bond than they began with. Plate at 2 covers the beats between Braces. Grind at 4 means
nothing in a fight alone and everything in a party. Hammer Arm at 6 is the first real
damage: Hammer Arm, Strike, Strike and again fells the measure in five beats and loses almost nothing.

**Alone at level 12.** Breaker. Wind Up, then Hammer Arm for 52 in an arc, then Strike.
Bastion alone is safe and very slow, and is the tree a party asks for.

**A bar at level 28**, with one tree taken to its third tier:

| Leaning | Spirit slots | Tech slots |
| --- | --- | --- |
| Bastion | Brace, Grind, Interpose | Plate, Hammer Arm, Anchor, Spiked Plates, Ram |
| Breaker | Brace, Wind Up, Faultline | Plate, Hammer Arm, Sunder, Quarry Charge, Ram |

Three spirit slots are few. Stone Skin, Hold the Line and Faultline all want one, and a
Bastion Warden changes the third slot by what the party is about to walk into.

**In a party.** Grind holds enemies still for the Augur's Ill Wind and the Lancer's shells.
Sunder and the Lancer's Breach Round do the same thing and do not add up, so one of them is
enough. The Cantor's Haul brings back what got past.

## Open for this class

- Grind assumes creatures choose who to attack by some count of threat. That rule is not
  written yet and belongs with creatures.
- "Cannot pass between you" in Hold the Line needs collision between figures, which free
  movement may or may not have.
- The only plain shield for a party among the first four. If groups cannot find a Warden
  there is nobody else to ask until classes milestone 2 brings the Duelist's Answer tree.
