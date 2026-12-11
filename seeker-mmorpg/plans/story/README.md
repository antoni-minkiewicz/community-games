# The opening story, written out

Status: a full first draft, written on 2026-12-11 and revised the same day after it was
checked against The Seeker's canon. Prose only. Nothing is built and nothing is approved.
Every name and line is a proposal, except the four decisions listed under "What the
revision decided".

[story-opening.md](../story-opening.md) is the outline: the premise, the cast, the order
of scenes. This folder is the script that outline asked for: every person's
conversations, every quest with its text, the scenes, the things you find and read, and
the lore the writing produced along the way.

| File | What is in it |
| --- | --- |
| [lore.md](lore.md) | What the story stands on: The Seeker's canon, what the other community games put on this planet, what is ours, and the hidden truths behind the open questions |
| [part-1-the-camp.md](part-1-the-camp.md) | Levels 1 to 5. Arrival, the bond, five people, the wreck. Boss: the Lodger |
| [part-2-the-fog-road.md](part-2-the-fog-road.md) | Levels 5 to 8. Ferry, the empty village, the lamps. Boss: the Lamp Moth |
| [part-3-the-hot-ground.md](part-3-the-hot-ground.md) | Levels 8 to 12. The hull field, the choice, Kiln, the trees. Boss: the Nest Mother |
| [part-4-the-climb.md](part-4-the-climb.md) | Levels 12 to 15. The last hut, above the fog, the Watch. Boss: the Lame Wolf |

About 29 000 words before the revision: 26 quests, 14 people, 4 travellers met once, 6
spirits that speak, 4 bosses, 7 scenes.

## What was decided before writing

Asked of the user on 2026-12-11:

- **Bosses:** one per part, beasts only. Never a villain.
- **Hidden truths:** the writer proposes them (lore.md, section 4). Players are not told.
- **The player's voice:** mostly silent. A reply is chosen only where it matters, plus a
  few things to ask each person.
- **Scope:** all four parts.
- **Lore:** stand on what The Seeker and the other games already say, and write down
  whatever new lore the story makes.

## What the revision decided

The check against canon ([lore.md](lore.md), section 6) found eight things that did not
fit. On 2026-12-11 the user decided four and left the rest to the writer.

Asked of the user:

- **The life of the strip:** old names, strange bodies. A ram is still called a ram, and
  is a shelled climber. Nothing is renamed.
- **Who answers to whom:** the Survey Office is Theorem's arm on this planet, under the
  licence of the low country's court. The glass is Survey-made. The Law is the court's.
- **The travellers:** the Collector, the Monk and the Exiled are each met once, like the
  Vagrant. The fourteen stay.
- **Who is not human:** left to the writer. Tam and Ketil.

The writer's, and open to being overruled:

- Maro, Fen, Aun and Tam are tied to the Survey, and Olun to the court.
- A class's name is only the title of someone who carries that bond. Ise is a warden
  (the Stone), Ine a cantor (the Tide), and Bren is now "furnace keeper".
- Every giving scene has a reason on both sides and nobody reproaches either.
- Each hidden truth has things to notice and nobody who explains it.
- The player is spoken to as a Seeker: the Office's favour, the visor's Codex entries,
  and one line for the past they chose in the menu.
- Boss health is written in measures (classes.md), the trees open at level 12, and five
  small errors are fixed.

Changed lines in the part files are marked *(revised)*.

## How to read a quest card

Every quest has the same card, then its text.

| Row | Means |
| --- | --- |
| Giver, Where, Level, Time | Who starts it, where it happens, what level it is meant for, how long it takes a new player |
| What it is for, in the story | Why this quest exists. If this row is weak, the quest should go |
| What it teaches | The one thing the player can do afterwards that they could not before |
| People | Who must exist for it to work |
| Fighting | What you fight, how many, and whether it attacks first |
| Boss | Yes or no. If yes, the boss has its own table: health, what it does, the one thing to learn, what it leaves, how it changes in a group |
| Reward | Skill experience (as the quest system pays now), items, class experience |
| Sets, Needs, Opens | Story flags and the order of quests |
| Built, New | Whether it exists on a branch already, and what the quest system lacks for it |

The **text** follows the format in `content/strings.json`: name, offer, accept, accepted,
declined, then for each step its goal, remind, nudge and done, then the closing done. It
can be moved into content nearly as it stands.

Lines marked *(as built)* are word for word from stage-2 or opening-gameplay. Lines
marked *(changed)* replace a built line, and the change is listed below. Lines marked
*(Truth n)* lean on a hidden truth in lore.md.

## The quests, in one list

| Part | Quest | Giver | Level | Min | Boss | Main reward |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Ashore | Olun | 1 | 10 | | First abilities, first grown piece |
| 1 | The first watch | Ise | 2 | 8 | | Watch token, satchel |
| 1 | Tam's hammer | Tam | 2 | 3 | | 4 berries |
| 1 | What the fog keeps | Maro | 2 | 8 | | Oilskin coat |
| 1 | Thorns up the scar | Ise | 3 | 8 | | Sabre |
| 1 | Counting crates | Fen | 3 | 12 | The Lodger | Goggles, hatch lid, ration tins |
| 1 | Your spirit's first task (one of four) | Your spirit | 5 | 5 | | 3 substrate |
| 1 | The last boat | Olun | 4 | 3 | | Rain hat |
| 2 | Oda's line | Oda | 5 | 8 | | Boat hook |
| 2 | Crabs | Oda | 5 | 5 | | Pouch belt |
| 2 | The nets | Hale | 5 | 7 | | Wool gloves |
| 2 | The empty village (found) | | 6 | 5 | | Experience only |
| 2 | Lamps | Sorrel | 6 | 15 | The Lamp Moth | Knee pads. The hand lamp, if you keep it |
| 3 | Plates | Dov | 8 | 8 | | Carrying frame |
| 3 | The thornback nests | Dov | 8 | 10 | | Gauntlets |
| 3 | Listen for it | The light in the wreck | 9 | 12 | The Nest Mother | Hull plate coat. A power cell, if you take it |
| 3 | The burn (found) | | 10 | 3 | | Experience when the tag is hung |
| 3 | Feeding the fire | Bren | 10 | 7 | | Stone cap |
| 3 | Ferry's people | Hale | 10 | 5 | | **None, on purpose** |
| 3 | Clay | Marl | 10 | 6 | | Your choice of three |
| 3 | A coat for the climb | Marl | 11 | 7 | | Hide coat |
| 3, 4 | The far gate | Ine | 12 | 7 | | The ending |
| 4 | Strays | Ketil | 12 | 7 | | Ram cheese |
| 4 | The two families | Ketil | 12 | 8 | | Experience only |
| 4 | Oil for the beacon | Ketil | 12 | 10 | | Experience only |
| 4 | Wolves at the wall | Aun | 13 | 10 | The Lame Wolf | Quarry maul |

Quests take about 200 minutes. With the walking between them, that is a little over the
three hours the outline aims for. "Crabs", "Clay", "Strays" and "The nets" are the ones to
cut first if it runs long.

## The four bosses

| Part | Boss | Where | What it is | Health | The one thing to learn |
| --- | --- | --- | --- | --- | --- |
| 1 | **The Lodger** | The wreck's flooded store | A crab that did not stop growing | 4 measures | Do not stand under the claw |
| 2 | **The Lamp Moth** | The last cairn | A great moth that drinks the lamps | 4 measures | Fight it at a lit lamp, not in the dark |
| 3 | **The Nest Mother** | The largest hull piece | The first thing the ship's spilled bed grew | 6 measures | Draw her off the bed that mends her |
| 4 | **The Lame Wolf** | The Watch's wall | An old wolf that directs four others | 8 measures, and a measure and a half for each of the four | Put stone behind you. And let her go, or do not |

A **measure** is the health of a plain creature of your level (classes.md: 80 at level
1), so a boss grows with the class rules. The four numbers are guesses until a fight can
be played.

None of them is a villain. Each is an animal in a place it has a right to be. Two of the
four do not have to die: the Lamp Moth rises out of the fog, and the Lame Wolf walks away
if you let her.

## Experience

Class experience from level L to L+1 is 50 x L x (L+1) (classes.md), so level 15 needs
56 000 in all. The quests above pay about 28 000, which is half. The rest is meant to
come from fighting on the way and from finding places. Every number is a first guess, to
be tuned by playing.

| Part | Levels | Needed | From quests |
| --- | --- | --- | --- |
| 1 | 1 to 5 | 2 000 | 1 900 |
| 2 | 5 to 8 | 6 400 | 3 200 |
| 3 | 8 to 12 | 20 200 | 10 100 |
| 4 | 12 to 15 | 27 400 | 12 500 |

## Rewards and the 31 items

There is no coin, shop or trading in any branch yet, so every reward is skill experience,
class experience and things. Every item on stage-1 has a place except two old tools.

| Item | Where you get it |
| --- | --- |
| Felt wrap, soft boots, flint knife, rope belt | You start with them |
| Watch token, satchel | The first watch |
| Oilskin coat | What the fog keeps |
| Sabre | Thorns up the scar |
| Goggles, hatch lid, ration tins | Counting crates |
| Rain hat | The last boat |
| Boat hook | Oda's line |
| Pouch belt | Crabs |
| Wool gloves | The nets |
| Knee pads | Lamps |
| Hand lamp | Lamps, only if you do not give it to Sorrel |
| Carrying frame | Plates |
| Gauntlets | The thornback nests |
| Hull plate (coat) | The Nest Mother |
| Stone cap | Feeding the fire |
| Hide leggings, hobnail boots | Clay, as choices |
| Quarry maul | Wolves at the wall |
| Crew tag | The burn. Also from thornbacks |
| Iron bar, wrench | Wreck debris only (as now). Not a quest reward: they are weak by the time a quest could give them |

When coin exists (items.md: the chit), "Clay" becomes a real sale and the power cell gets
a price. Nothing else needs to change.

## The giving rule

From The Seeker's own lore: when a work lets someone give, "Nothing pays it back in
secret: no currency, stat boost, discount, or virtue meter". The script keeps to it in
five places. In each, what is given up is not paid back.

Since the revision the script also keeps canon's other half: neither path is "obviously
right", there are no "moral lectures", and those who receive do not "exist to test the
giver". After a choice, people say what changed for them. Nobody says what the player
should have done, and each choice has a reason on both sides.

| Where | What you can give up | What you get |
| --- | --- | --- |
| The Tide's first task | Time, to leave a warm stone for people who will not come back | Nothing beyond the task's experience, which every class's task pays |
| Lamps | Alder's hand lamp, to Sorrel | Nothing. Keeping it gives you a useful item, and a reason: you would carry it up the road he took |
| Listen for it | A power cell | Nothing. The light in it is fading either way. Left, it fades in its house. Taken, it comes with you, sees the road up, which it asked about, and you have the most valuable thing on the strip |
| Ferry's people | Five minutes, to carry a word | Nothing at all. The only quest with no reward |
| The two families | Your own coat, or sixteen minutes on the road | Nothing. Giving the coat costs you health on the climb. Doing neither has a reason too: one coat, and a mountain to climb |

The world remembers each (a flag, a line or two). It never pays.

## Story flags

The outline's flags stand. The script adds these. The last rows came with the revision.

| Flag | Set by | Read by |
| --- | --- | --- |
| `bonded`, `first-task` | Ashore, your spirit's first task | Ise (Warden), Ine, Oda (Cantor) |
| `husk-seen` | The dormant seeker in the wreck's store | Nothing yet. A hook for a SEEKER NET companion that is never power |
| `saw-fog-turn` | Oda's line | Oda |
| `lamp-given`, `lamp-kept` | Lamps | Sorrel |
| `word-carried` | Ferry's people | Hale, Edda |
| `coat-given`, `coats-fetched` | The two families | Edda, Marl |
| `families-found` | The two families | The next strip |
| `wolf-walked`, `wolf-killed` | Wolves at the wall | Aun, Maro's Codex |
| `heart-left`, `heart-taken` | Listen for it | Olun, Fen, the light in the wreck, Dov, Bren, Marl, Ine, the Monk, Aun. With `heart-taken` the light speaks three times from your pack, the last above the fog |
| `exiled-met` | The Exiled, at the far gate | Aun |
| `past-surveyor`, `past-keeper`, `past-archivist`, `past-pilgrim`, `past-novice` | The opening menu's Past step | Maro, Olun, the Collector, Ine, the Monk. One line each, and nothing is given |

## What the script changes in lines already built

| Where | Built | Becomes | Why |
| --- | --- | --- | --- |
| Olun, first meeting | "Nobody walks this far by chance" | A new first meeting for someone off the boat. For later talks, "comes" for "walks" | You arrive by boat |
| Olun, the spirits | "Pine, Tide, Stone and the Vent" | Adds "And the Fog, which you will meet whether you like it or not" | The story leans on the Fog |
| Olun, "Which is yours?" | Ends "One day one of them will look at you, and you will know which" | That sentence cut | By then one has |
| Olun, in "What the fog keeps" | "The fog? It is the Pine spirit breathing. There are four of them" | "The fog? It is the Fog…" (in Part 1) | The Fog is its own spirit |
| Tam, the hares | "White as the snow" | "Grey as the fog" | No snow at the camp |
| Tam, the hammer | "I have looked in the snow. There is a lot of snow" | "…in the fog. There is a lot of fog" | The same |
| Maro, the visor | "The shape of things under the snow" | "…under the fog" | The same |
| Maro, after his quest | "I measure it every morning" | "I have stopped measuring it. It hums the same without me" | The end of his turn |

Not changed, but to look at: "Frost berries" and "Rime shard" keep their names. Frost
shrubs can grow on north faces, and a shard being cold in a warm place is the point of it.
The token is "Watch token" (stage-1's name).

## What the game still needs for this

On top of the outline's list (steps that go to a mark, use a thing or offer a choice;
found things read with E; spirits that speak with no name; a cutscene runner; night):

**Steps the quest system lacks**

- *Hold*: stand at a mark while a timed scene plays (Oda's line, the Stone's task).
- *Sit*: stay seated while lines play (The nets).
- *Lead*: a creature follows what you hold (Strays).
- *Carry*: a load that slows you (Oil for the beacon, Feeding the fire).
- *A reward you choose* (Clay).
- *A quest with no reward* that still shows as done (Ferry's people).

**Things in the world**

- Lamps that can be lit, lamp oil, and the dark as a danger (Lamps).
- The cold above the tree line, and a coat that stops it.
- The insides of the wreck and of the largest hull piece.
- Fog you cannot leave the line in: it turns you back to the last lamp.
- A lute that can be steered by.

**New items** (names are proposals): rope, lamp oil, kelp, reed, crab and cooked crab,
clay, dead pine, boar hide, hide coat, ram cheese, juniper sprig, beacon oil, warm stone,
a tuft of white wool. Hull plate and the power cell exist on branch `ships`. The hammer
exists on stage-2. Writings (pages, notes, a ledger) need the "writings" family from
items.md.

**New creatures**, as strip.md lists: crab, heron, adder, boar, ram, wolf. And the four
bosses.

**People beyond the fourteen.** strip.md fixes fourteen people, decided with the user.
The script keeps to that. Everyone else is done without a new standing figure:

- The boatman is part of the boat prop.
- The Cantor's three travellers are trial figures that stay one night.
- Ferry's people in Kiln (Tove, Pell, Una, Orm), Edda in the loft, and Holt and Wren at
  the Watch are **voices behind doors and a shape at a window**. That fits a place where
  "nobody wants to be seen", and costs no looks. Their names come from the names offered
  on branch `map`.
- **The canon travellers are the exception.** The Vagrant and the yak are two new
  figures, met once on the climb. The Collector (the hull field) and the Monk (Kiln, in a
  cold furnace) are one figure each, met once. The Exiled is a voice through the far gate
  and costs no figure. They are the story's direct tie to The Seeker's own cast, and
  canon gives each a drawn figure to work from. If four new figures are too many, the
  Monk can be a shape in a furnace mouth and the Vagrant only heard.

## Open

- **The hidden truths** (lore.md, section 4) are the writer's proposals. Truths 3 and 4
  (a Survey ship that read itself to death, and its Seeker alive beyond the gate) say the
  most, and should be looked at first.
- **Checked against the Seeker Codex** on 2026-12-11, lore page and guide both. No stated
  fact of canon is contradicted. The eight things that did not fit each have a decision
  now, and the five open errors are fixed: see [lore.md](lore.md), section 6.
- **The Law is not Theorem's.** Decided. But the glass that enforces it is.
- **Who asked the bed for Tam** (lore.md, truth 9) is not decided, and the opening does
  not need it to be.
- **What Ketil's kind is.** Nothing is said, on purpose. It must not be confused with
  the Guardians, which we do not touch.
- **The built text** in `content/strings.json` still has the old creature descriptions
  and "Snow hare". Nothing built was changed for the story.
- **Whether the Lamp Moth and the Lame Wolf may live.** Both can leave alive. A boss you
  do not kill is unusual for the genre, and suits this one.
- **Group play.** Each boss table says how it grows with players. The choices (the cell,
  the lamp, the coat) are each player's own.
- **The lines borrowed from Soundings** for the Vagrant are under that game's licence in
  this repository. They should be credited in CREDITS.md when built.
