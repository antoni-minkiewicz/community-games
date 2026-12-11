# The classes and the lore

Status: revised on 2026-12-11. It began the same day as an outline with gaps "to fill".
After the check against The Seeker's canon ([story/lore.md](story/lore.md), section 6) the
gaps were filled with proposals, so that the class plan, the story and the opening menu
say one thing. Four points were decided with the user (the life of the strip, who answers
to whom, the travellers, that some people are not human). Everything else here is the
writer's proposal and can be overruled. The Codex wins over all of it.

The rules and numbers are in [classes.md](classes.md) and [classes/](classes/). This file
is why they are shaped as they are.

## What the classes sit inside

- **Theorem** discovers and formalises knowledge. **The Codex** is its archive. A
  **Seeker** is a role, not a species: one explorer, sent alone, who reaches the Codex
  through the visor. *(Canon.)*
- **Attunement** is a Seeker's trained gift: sensing the frequencies and structures of
  other beings. *(Canon.)*
- **What Seekers chase** are permutations of existence: ways of being, and combinations of
  them nobody has felt before. *(Canon.)*
- **Two paths**, toward more and toward less, both appealing, neither right. *(Canon.)*
- **The Survey Office** is Theorem's arm on this planet. It works under the licence of
  the low country's court, whose **Law** forbids anything that thinks. *(Ours, decided.)*
- **The glass** reads a spirit until it stops answering. The Survey built it to know the
  planet. The court uses it to enforce the Law. *(Ours, decided.)*
- **Spirits** live in places (great ones) and in warm, ordered machines (small ones). The
  Survey's files call one a **tenant**, a word from Low Pass's field guide. The Codex has
  no entry. *(Ours.)*

## The one idea

**Your class is the spirit that chose you, and what you carry is its house.** You are a
Seeker: trained in attunement, issued a visor, sent alone. A spirit on this shore chose
you because you can know a thing without reading it to death. Every class is one answer
to canon's question, *is recording a thing the same as understanding it?*, and every
class carries both halves of that question on its bar.

## Four things the revision settled

### 1. Attunement and the instrument, in place of magic and tech

The old line ran from magic to tech. Nothing in canon is called either. The same line,
in canon's words:

| | Was | Is | In play |
| --- | --- | --- | --- |
| **S** abilities | Magic: what the great spirit does | **Attunement**: you sense the great spirit and it acts through you | Paid for with Bond |
| **T** abilities | Tech: grown machines | **The instrument**: a grown piece, the visor's kin, with a small spirit housed in it | Make Heat |
| **Bond** | A meter | Attunement held. It comes back by resting | |
| **Heat** | A meter | A house asked for too much. At 100 the small spirit keeps still, as they do under a glass, and your tech locks | |

Nothing mechanical changes. `magic` and `tech` stay as the names in `content/classes.json`
and the code. The opening menu should show the words "Attunement" and "Instrument".

It was tempting to call the second side "recording". That would be wrong: recording is
what the glass does, and it kills. The instrument side of a class is kinder than that. It
is the south's way of making things, lived in by the north's way of being. That is the
whole world in one bar.

### 2. The two trees are the two paths

Each class already had two trees. Each pair now is canon's pair, without one ability
moving:

| Class | The path of more | The path of less | What "less" means here |
| --- | --- | --- | --- |
| Augur | Omen | Unmaking | Letting go: you stop holding a thing together |
| Outrider | Thicket | Longshot | One shot, and the patience to wait for it |
| Cantor | Riptide | Stillwater | Service: you keep people whole |
| Duelist | Tempo | Answer | You do not act first |
| Warden | Breaker | Bastion | Service: you are where things stop |
| Stoker | Works | Pressure | Letting go: you hold Heat, then release all of it |
| Surgeon | Toxin | Triage | Service: you mend |
| Lancer | Barrage | Railshot | One count, one shot, nothing after it |

The rules that keep neither path "obviously right" are in classes.md ("The two paths").
The short of it: the game never names the paths, no person or reward reads your tree, and
37 points cannot finish both.

In the story the two paths are also two people, each met once: **the Collector** at the
hull field, who has one of everything and wants the next, and **the Monk** in a cold
furnace at Kiln, who owns a bowl. Each is good company. A player meets both before the
spirit asks them to choose at Kiln.

### 3. A second bond is a permutation

Canon's Seekers "crave these combinations". So the answer to "can I change class?" is not
a respec. It is a second way of being, added to the first: from level 24 a second spirit
may answer, each bond keeps its own level, one is awake at a time, and one slot of the
awake bar may hold an ability of the resting one (classes.md, "A second bond").

Staying with one spirit is the path of less, and by the giving rule it earns nothing. Not
a bonus, not a title, not a line of praise.

### 4. Levels 1 to 48, trees at 12

Canon is tuned around 12: 12 frames a second, 48 Hz, 90 beats a minute. The cap is 48,
the trees open at 12, a tier or a class ability arrives every fourth level, and a fight's
beat is meant to be every second beat of 90 a minute (1.33 seconds). No ability was cut.
The table of what moved where is in classes.md ("What arrives when").

## The eight, in the lore

The four built classes have this written into their own files under "In the lore". All
eight in one place:

| Class | Spirit | Why it called a Seeker | Its house on you | Against Theorem | Who else carries it |
| --- | --- | --- | --- | --- | --- |
| **Augur** | The Fog | It keeps things from being looked at. It wanted someone who knows how to look beside a thing | The smoke-grey glass. There is fog in it | The Fog is hiding the land from a glass. A Seeker's work is to record it | The boatman, perhaps (story truth 7) |
| **Outrider** | The Pine | It shelters the motes under its boughs. It wanted someone who can pass through without leaving a trail for others | A cone on a cord, from the oldest pine | Tracks and trails are exactly what the Survey maps. An Outrider knows where things are and does not write it down | Nobody yet. Sorrel's family kept to the pines for three lives, and one of them may have been |
| **Cantor** | The Tide | A cantor speaks for a spirit: "It says". The Tide wanted it said gently | The bead of sea light on the sash | Speaking for a spirit is the opposite of recording it | Ine, at Kiln |
| **Duelist** | The Wind, on the headland of the crew's markers | It keeps the graves, and it is tired of keeping them alone. It wanted someone who would answer it | The small thing in the blade's hilt, which is the Wind's own | The *Patience*'s dead are in the Survey's record as a number. The Wind knows their names | Nobody. Hale goes up to the headland and is not bonded |
| **Warden** | The Stone | It forgets nothing. It wanted someone to stand between the shore and whatever comes to read it | The stone in the chest | A Warden guards the land against readers, and the Survey is one | Ise, at the camp |
| **Stoker** | The Vent | It keeps its own counsel. Olun says it likes people who feed a fire before they ask it for anything | The pilot light in the pressure tank, lit from a vent | Grown machines are houses. Making more of them is what the Law fears and what the Survey does | Olun. He was called a stoker once and prefers "keeper" |
| **Surgeon** | The sickbay of the *Patience* | It still counts pulses that stopped thirty years ago. It wanted someone with a pulse | The counter in the instrument roll | It lived because the glass did not face it. It knows what the glass does to a body of work | Nobody living |
| **Lancer** | The last gun of the *Patience* | It lived through the glass that read the rest of its ship. It counts, and says "we" | The reckoner itself, the only spirit that left its place to come with you | The gun is the Survey's property and it answers. Licence says lodge it. Law says read it | Nobody living |

The four that "do not answer yet" (Outrider, Duelist, Stoker, Surgeon) keep their rows as
drafts until classes milestone 2 builds them out.

### The questions the first outline raised, answered

- **Fighters at all?** The spirits did not choose fighters (story truth 2). A class fights
  the way its spirit protects itself: the Stone by not moving, the Fog by not being seen,
  the reckoner by counting. And canon asks that no creature exist only as an enemy, so
  what a class fights on the strip is animals with a reason to be there, and it can walk
  away from two of the four bosses.
- **The two wreck classes** are survivors and not weapons. Both spirits were aboard when
  the *Patience* read itself to death. Their abilities are a gun and a knife. Their
  callings are a count that says "we" and a count of pulses that stopped.
- **Is the mark the house?** Yes, one piece of it. The rest of the kit is only kit. For
  the six land spirits the house holds a little of the place (rock, sea, fog, a cone, a
  vent's flame, the wind in a hilt). For the two wreck spirits the house is the part
  itself. `gfx/marks.js` already draws one cold light on each class, and that light is
  the house.
- **Does Theorem know?** The Survey knows that some instruments "have a tenant" and
  treats it as a fault. Theorem at large has no entry. A Seeker who points the visor at
  their own spirit gets *no entry*, and the spirit keeps still until they look away. The
  game allows it and says nothing about it.
- **Names.** All eight stay. A class name is an office, and on the shore it is only ever
  the title of someone who carries that bond: Ise is a warden and Ine a cantor, and Bren,
  who was "stoker" in the draft, is now a furnace keeper because he has no bond. "Lancer"
  and "Duelist" are the two martial ones, and both belong to the *Patience*'s dead: a
  lancer was the ship's word for whoever served a gun, and the Wind took "duelist" from
  how the crew's last officer died. That second claim is thin and can go.

## What character creation asks

The opening menu (`src/client/front.js`, merged from stage-2) has four steps. What the
revision changes in each:

1. **Spirit.** The eight, with a line on Theorem above them. Each shows its *calling*,
   how it fights, its abilities, and what it carries. **Change:** the two bars labelled
   magic and tech become "Attunement" and "Instrument". The two trees are shown as they
   are, with no word about paths.
2. **Look.** Height, build, cloak, wrap. The cloak stays gold in every choice. **Say
   once, in the plans and not in the game:** the gold cloak is our choice. Canon's gold
   figure is the main game's own Seeker, and "any other Seeker can look like anything".
   Here it is the travelling cloak Theorem issues.
3. **Past.** What you were before Theorem sent you. It carries **no numbers**, by the
   giving rule. **New:** each past is spoken to once, by one person, and gives nothing.

   | Past | Line | Who speaks to it | Where |
   | --- | --- | --- | --- |
   | Archivist | Kept a corner of the Codex | The Collector | The hull field |
   | Surveyor | Went out with the Survey Office | Maro | The camp |
   | Keeper | Kept something alive that was not yours | Olun | The camp |
   | Pilgrim | Felt the pull before Theorem spoke | Ine | Kiln |
   | Novice | Young when Theorem took you in | The Monk | Kiln |

4. **Name.** With a summary of the whole character before the last boat.

The line on Theorem above the eight should now carry the Survey's favour, since it is the
one thing anybody asked of you: *"Theorem sent you alone, as it sends everyone. Its Survey
asked one thing: the post on the north shore has been silent a season. Something else
asked first."*

## What each class carries (the marks)

Drawn in `src/client/gfx/marks.js`, on your figure in the menu and in the world. Dark kit
from the Codex palette, plus one small **cold light per spirit**, which is the house.

| Class | Carries | The house (the light) | Light |
| --- | --- | --- | --- |
| Warden | Slabs of the Stone's rock on the shoulders | A stone in the chest | Slate blue |
| Cantor | A hand bell on a cord, a sash | One bead on the sash | Sea teal |
| Lancer | The gun's barrel across the back, a second lens | The reckoner | Cold violet |
| Augur | A pale veil from the cowl | Smoke-grey glass down the front | Fog white |
| Outrider | A short bow and a quiver | A cone on a cord | Cold green |
| Duelist | A slim blade at the hip, wraps across the chest | The hilt | Thin blue |
| Stoker | A pressure tank on the back, a pipe over each shoulder | The pilot light | Steam |
| Surgeon | An instrument roll, a satchel, a loupe | The counter | Old-screen cyan |

The cone, the hilt light, the pilot light and the counter are new as named things. The
drawings may already suggest them.

## What the built game would need changed

Nothing here is built by this revision. In order of cost:

1. **Words in the menu:** "Attunement" and "Instrument" for magic and tech, and the new
   line on Theorem. `content/classes.json` and `front.js`.
2. **Bar slots in `content/classes.json`:** the slots written for levels 14, 22 and 30
   become 10, 16 and 24. The built levels stop at 9, so nothing playable changes yet.
3. **The stoker's title** in `content/strings.json` and `npcs.json` if Bren is built.
4. **Creature descriptions** in `content/strings.json` ("Snow hare" to "Fog hare", and a
   line each from the table in story/lore.md).
5. **The beat:** 1.33 seconds, which needs a tick of a third or a sixth of a second.
6. **The visor's Codex entries** for creatures and growth: old name, then what it is.

## To check

- Against the Seeker Codex again when the four unbuilt classes are written out.
- The Survey Office and its glass come from Low Pass. Credit stays with it, and "tenant"
  is its word.
- Whether level 24 is the right door for a second bond, and whether one borrowed slot is
  enough to feel like a combination.
