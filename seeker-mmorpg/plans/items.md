# Items: families and first ideas

Status: first ideas, written on 2026-12-11. No code, nothing decided, no numbers played.
This is a list to argue with and cut from. It reads from [classes.md](classes.md) and the
four class files, and the Codex wins over all of it.

Names follow the same rule as the classes: plain words that already exist, a little cold.
No invented compounds.

## Built so far (2026-12-11)

A first slice of this is in the game. Everything else below is still ideas.

- **Nine places on the body:** head, coat, hands, legs, feet, back, belt, main hand, other
  hand. A thing for both hands (boat hook, maul) frees the other hand. A level asked for is
  checked when it is put on.
- **Pockets instead of more backpack.** The backpack stays at 28. A pack on the back opens a
  pocket of its own (satchel 6, carrying frame 10); a belt opens one for food and medicine only
  (rope belt 2, pouch belt 4). Food goes to the belt first. A bag with things in it will not
  come off; a new bag takes over the old one's things if they fit. (This is closer to "bags"
  than the side pocket suggested below; the belt keeps the family rule.)
- **Two numbers:** armour (every worn thing adds; each point is a little less chance for a
  creature to land a blow) and attack (what the main hand holds; it lands more often and
  harder). Nothing touches Bond or Heat yet, because neither exists in the game yet.
- **Made, grown, kept, named** are each item's kind, shown by colour in the interface.
- **Where things come from:** a new character starts in a felt wrap, soft boots, a rope belt
  and a flint knife. Ten heaps of **wreck debris** around the camp are searched with a new
  skill, **Salvage**, and turn up kept things, rations and gear from a weighted list. The camp's
  three quests now also give a satchel, a sabre and an oilskin coat. Thornbacks sometimes
  carry a crew tag. (This bends "creatures drop material, not gear": salvage is the stand-in
  for makers until making exists.)
- **On screen:** gear is drawn on the figure, also on other players; things on the ground are
  their own shapes; icons are the same shapes drawn small. B opens the backpack, C the
  character. Right click wears, holds or eats; drag moves, wears, takes off, or drops onto the
  world. The models are made from code in `src/client/gfx/gear/`.

## What an item is in this world

Five ideas the rest hangs on.

1. **Made, grown, kept or named.** This takes the place of "common, rare, epic".

   | Kind | What it is | Where it comes from |
   | --- | --- | --- |
   | **Made** | Worked by hand from dead material. Nothing lives in it. Honest and dull | Players at a bench. Shops, as the floor |
   | **Grown** | Grown from substrate, and something small has moved in. Has a grade from 1 to 5 | Players at the growing beds |
   | **Kept** | From before the crash. Cannot be made again, only found and mended | The wreck, the debris field, the sea floor |
   | **Named** | One of a kind. The thing living in it is old enough to have a name | Quests, a spirit's tasks, the largest creatures |

2. **Creatures drop material, not finished gear.** "Everything is made by players" is a
   pillar. So a creature drops hide, parts, salvage, and now and then a seed or a pattern.
   A finished coat comes from a maker. Quests may hand out finished things, and all named
   things.
3. **Gold is not ours.** Gold belongs to the Seeker alone. So the coin is not gold, and gold
   itself is an item you may carry but never sell (see "Coin").
4. **Thinking machines are forbidden.** So the old ship's thinking parts are the one kind of
   loot nobody may use. Finding one is a decision, not a prize (see "Forbidden things").
5. **Few numbers.** An item may touch armour, health, reach, carrying, how fast Bond comes
   back, how fast Heat cools, and one ability's numbers through its grade. Nothing else.

## The families

| Family | Stacks | Examples | Mostly from |
| --- | --- | --- | --- |
| Coin | yes, no slot | Chits | Selling, tasks |
| Raw things | yes | Pine log, salt, iron ore, substrate | Gathering, creatures |
| Worked things | yes | Plank, cord, felt, ingot, glass | Refining |
| Seeds and grown pieces | no | Lance, Salt Lamp, Plate, Censer | Your spirit gives the seed, you grow the piece |
| Worn things | no | Coat, hood, boots, gloves | Makers |
| Held things | no | Maul, sidearm, shears, hand bell | Makers, the wreck |
| Keepsakes | no | A tide stone, a spent casing | Your spirit, strange places |
| Tools | no | Hatchet, pick, ice drill, kettle | Makers, shops |
| Visor lenses | no | Range lens, depth lens | Makers, quests |
| Food and drink | yes | Smoked fish, flatbread, coffee | Cooking, brewing |
| Medicine and field supplies | yes | Dressing, salve, coolant flask | Makers, the Surgeon's bench |
| Offerings | yes | Pine cone, white shell, lamp oil | Gathering |
| Writings | no | Pattern, chart, page, letter | Quests, the wreck, surveying |
| Kept things | no | Crew tag, ration tin, stopped watch | The wreck, the sea floor, creatures |
| Finds | no | What rises from the fog | Surveying |
| Keys and passes | no | Hatch key, landing pass | Quests |
| Containers | no | Seed case, creel, chart case | Makers |
| Forbidden things | no | Thinking parts | Deep in the wreck |
| Ship things (later) | mixed | Hull patch, pad beacon | Makers, ship fights |
| Looks only | no | Dye, scarf, lantern colour | Anywhere. Never power |

---

## Coin

**The chit.** A small token stamped out of the wreck's hull plate by the store. One coin,
one size, counted in a purse that takes no backpack slot. Every chit is a little less ship,
which suits the place.

Other names to weigh: **rivets** (pulled from the hull, but the Stoker has an ability called
Rivet), **salt cakes** (old and real, but then salt cannot also be a cooking material).

Things that are worth something and are not coin:

- **Salt.** Pressed cakes. Travellers and far places take salt where they do not take chits.
- **Substrate.** Every fighter needs it, so it always sells.
- **Favour.** Not an item. Each spirit keeps a count of what you have done for it. It pays
  for seeds, keepsakes and handing points back. It cannot be traded.

**Gold.** Flecks turn up in vent mud and in the shaft. A gold fleck can be picked up and
carried. No shop will buy it, no bench will work it, and it cannot be traded. It can be left
at a cairn, for the Seeker. What that gives is open: suggested, nothing but a line in your
notes that counts them. To be checked against the Codex before anything is built.

## Raw things, by where they are found

| Place | What you gather | Rare |
| --- | --- | --- |
| Fog pines | Pine log, deadfall, bark, resin, needles, pine cone | Heartwood |
| The shore and warm sea | Salt, kelp, driftwood, white shell, sea glass, reed, shore silt | Pearl |
| The water | Flat fish, steam eel, lamp fish, tide crab, brine shrimp | Something the Cantor read first |
| The rocks | Stone, flint, slate, clay, iron ore, copper ore, quartz | Clear quartz |
| The steam vents | Sulphur, vent mud, mineral crust, hot spring water | Gold fleck (see Coin) |
| The fog line | Fog moss, grey lichen, night flower, fog glass | Thread (only an Augur sees it. Anyone can carry it) |
| The wreck and debris | Hull plate, wire, glass, sealant, cells, bolts, cloth, old lenses | Kept things, thinking parts |
| The herd | Yak wool, milk, hide, horn, dung for fuel | A white hide |
| The frozen sea (later) | Ice, deep fish, cores from sounding | Whatever lives below |
| The shaft (later) | Turning rock, crystal, heavy ore | Gold fleck |
| The headland | Nothing. Nothing is taken from the headland | |

**Substrate** is what tech grows from. Five grades, matching the grade of the piece it
grows. Named by richness, with a likely source:

| Grade | Name | Where |
| --- | --- | --- |
| 1 | Thin substrate | Shore silt, washed |
| 2 | Common substrate | Pine mould under old deadfall |
| 3 | Rich substrate | Vent mud |
| 4 | Dense substrate | Under the fog, past the line |
| 5 | Old substrate | The wreck's own beds, still alive after all this time |

**From creatures.** Creatures are not written yet, so these are by the place they live:

| Where it lives | It leaves |
| --- | --- |
| Fog | Fog glass, a husk, thread, grey fur |
| Pines | Hide, sinew, antler, a tooth, a marten's pelt |
| Shore and shallows | Shell plate, claw, roe, a swim bladder, ink |
| Rocks | Scale, a gizzard stone, horn |
| Vents | Sulphur gland, heat-proof skin, crust |
| The wreck | Wire, cells, a seized joint, a cracked housing |
| Any large one | One named thing, once, and a mark in your notes |

**Strays** are a creature idea that comes from the item rules: a grown machine whose small
spirit has gone, or gone strange. They wander the debris. They drop salvage, substrate of
the grade they were grown from, and sometimes a seed. Not checked against the Codex.

## Worked things

| From | You make |
| --- | --- |
| Pine log | Plank, charcoal, pitch, a handle |
| Resin | Sealant, lamp oil, incense |
| Reed, kelp, sinew | Cord, net, basket |
| Yak wool | Yarn, felt, cloth |
| Hide | Leather, strap, oilskin (with pitch) |
| Ore | Iron ingot, copper ingot, nails, wire |
| Hull plate | Hull steel. Cannot be smelted from ore, so it is always salvage |
| Sand, sea glass | Glass, a lens blank |
| Clay | Brick, a pot, a crucible |
| Salt | Salt cake, brine |
| Raw substrate | Washed substrate of its grade, ready for the beds |
| Shell plate | Shell stock, the base of grown armour |
| Sulphur, crust | Coolant, flux |

## Seeds and grown pieces

The rule is already in classes.md: a level unlocks a tech ability, and you grow its piece
from substrate and fit it. A way to make that three small items:

- **A seed.** Your spirit gives it when you reach the level. It decides which piece grows.
  It is yours and cannot be traded. Lose the piece, and the spirit gives another seed.
- **A frame.** A made part the piece grows around: a barrel blank for the Lance, a glass
  bowl for the Salt Lamp, a harness for Plate. This is the maker's part, and it trades.
- **Substrate**, of the grade you want. Then time in the beds, and a night left at your
  spirit's spot so that something moves in.

The pieces, by class. Every tech ability in the class files is one piece:

| Class | Pieces |
| --- | --- |
| Warden | Plate, Hammer Arm, Anchor, Ram, Bulwark Frame, Spiked Plates, and the Breaker tree's |
| Cantor | Salt Lamp, Rebreather, Sounding Line, Desalter, and the trees' |
| Lancer | Lance, Set (the mount), Piercing Round, Flare, Burst, Concussion Shell, Coolant, Overwatch, Breach Round, and all ten tree abilities |
| Augur | Censer, Lantern. Two pieces, one slot |
| Outrider | Resin Trap, Scent Lure, Seed Drone, Snare Pod |
| Duelist | Edge, Riposte (the guard), Shield Belt, Flurry, Keen Edge, and the trees' |
| Stoker | Steam Jet, Relief Valve, Rivet, Vent Turret, Boiler, Overclock, Heat Sink, Walker |
| Surgeon | Injector, Scalpel, Tourniquet, Suture Drone, Sedative, Resuscitate, Stimulant |

**No ammunition is counted.** A Piercing Round is a piece that makes rounds, not a stack of
rounds. Heat is the limit, and one limit is enough.

**A grown piece can tire.** Idea: a piece falls a little out of sorts when you fall in a
fight, and is put right with a little substrate at the beds. It gives substrate a steady
use and death a small cost. Open, with "what death costs".

## Keepsakes: the spirit side

Tech has grades and spirit abilities do not. As written, a Lancer can raise almost every
ability by 32% through grade 5 pieces and an Augur can raise one. Keepsakes are the answer
suggested here.

- A keepsake is a small natural thing your great spirit has touched. It is **given, not
  made**: for the spirit's tasks, for favour, or found in a strange place.
- It has a **depth** from 1 to 5, and each depth above the first adds 8% to one spirit
  ability, as a grade does for a piece.
- It cannot be traded. So makers serve the tech side, and the spirits serve the other. A
  class in the middle goes to both.

| Class | Keepsakes look like |
| --- | --- |
| Augur | A length of thread, a jar of fog, a knucklebone, a veil, a page from an almanac |
| Outrider | A pine cone that never opened, a needle, a marten's tooth, a knot of resin |
| Cantor | A tide stone with a hole, a white shell, a net float, a bell clapper |
| Duelist | A strip of cloth from a marker, a feather, a handful of headland dust in a vial |
| Warden | A stone from the gap, a wedge, a chip of the slope, a cairn stone |
| Stoker | A warm stone from a vent, a twist of crust, a cinder that stays lit |
| Surgeon | A pulse strip from the old machine, a glass ampoule, a clean bone needle |
| Lancer | A spent casing, a range card in a dead hand's writing, a bead from the reckoner |

## Worn things

Suggested places on the body: **head, coat, hands, legs, feet, back, belt**, and two places
for worn keepsakes (**neck, wrist**). The visor is its own place (see below). Two hands hold
things. That is twelve, and may be too many for a first version: head, coat, feet and one
hand would do to start.

**Four weights**, by what they are made of:

| Weight | Made of | Kind | Gives | Costs |
| --- | --- | --- | --- | --- |
| **Wraps** | Felt, wool, cloth | Made | Little armour. Bond comes back a little faster | |
| **Hide** | Leather, oilskin | Made | Some armour. Keeps fog and wet out | |
| **Shell** | Shell stock, grown | Grown, graded | Good armour, and it mends itself slowly | Heat cools a little slower |
| **Hull** | Hull steel | Made from kept metal | The most armour | You walk a little slower |

No weight is locked to a class. The two meters do the steering: an Augur in hull steel
gives up nothing it uses, which may be a problem (see "Still open").

Ideas by class, as a look and not a rule:

| Class | Head | Coat | Hands, legs, feet | Other |
| --- | --- | --- | --- | --- |
| Augur | Veil, grey hood | Shawl, long wrap | Thread gloves, soft boots | An ash sash |
| Outrider | Quiet hood | Pine cloak | Bark greaves, soft boots, bow glove | A needle case on the belt |
| Cantor | Rain hat | Oilskin coat | Net gloves, waders | A shell collar |
| Duelist | Scarf | Short coat, cut for wind | Light gloves, tall boots | The Shield Belt itself |
| Warden | Quarry hood, stone cap | Shell plate over a quarry apron | Wraps for the hands, hobnail boots | A carrying frame |
| Stoker | Goggles, soot hood | Leather apron | Gauntlets, felt-lined boots | A tool belt |
| Surgeon | Mask, cap | Sickbay gown | Thin gloves, quiet shoes | An instrument roll |
| Lancer | Ear guards, deck cap | Gun deck coat | Shooting glove, knee pads | A sling |

Things anyone wears for the place and not the fight:

- **Fog mask.** Longer in thick fog before it tells on you.
- **Oilskin.** Soaked wears off sooner.
- **Felt boots, a heavy coat.** For the frozen sea, later.
- **Vent boots.** Walk the hot ground at the vents.
- **A lamp on the belt.** See a little further in fog. Creatures see you further too.

## Held things

Suggested rule: **what you hold sets your plain attack, and nothing else.** Abilities come
from the spirit and from grown pieces. So a better maul makes Strike better and leaves
Hammer Arm alone, and no weapon can outgrow the class.

| Class | Main hand | Other hand |
| --- | --- | --- |
| Warden | Bar, maul, quarry pick, sledge | Slab, a wreck hatch carried as a shield |
| Cantor | Gaff, staff, boat hook | Hand bell, shell horn |
| Lancer | Sidearm: deck pistol, flare pistol, an officer's sidearm (kept) | Range card, a rest |
| Augur | Shears, spindle, distaff | Almanac, a spool |
| Outrider | Needle sling, throwing needles | A skinning knife |
| Duelist | Sabre, long knife (made, for when the Edge is cooling) | A short cloak over the arm |
| Stoker | Wrench, poker, tongs | A hand valve |
| Surgeon | Bone saw, probe | A kit bag |

Made of, from worst to best: flint, iron, hull steel. A held thing can also be **kept**
(the officer's sidearm) or **named**.

## Tools

One tool per kind of work. Better material works faster and opens harder nodes.

| Work | Tool |
| --- | --- |
| Cutting pines | Hatchet, then felling axe, then a two-hand saw for two players |
| Rock and ore | Pick, wedge and hammer |
| Shore and water | Net, rod and line, crab pot, salt rake |
| Reeds, moss, flowers | Sickle, trowel |
| Salvage | Pry bar, cutter, a magnet on a cord |
| Creatures | Skinning knife |
| Sounding and ice (later) | Sounding weight and line, ice drill, ice saw |
| Surveying | The visor does it. A scan plate to carry a find home |
| Refining | Tongs, crucible, mallet, carding comb |
| Making | Needle and awl, hammer, file, grafting knife (for frames) |
| Growing | A bed of your own to carry: a growing tray |
| Cooking and brewing | Pot, kettle, mortar, grinder, a smoke rack |
| Camp | Tinder box, bedroll, a small stove, a wind break |

## The visor and its lenses

"What you see of the world's numbers is what your visor can read." So the interface is
gear. Everyone has a visor from the start. It has **two places for lenses**, and a lens is
an item.

| Lens | What you can now read |
| --- | --- |
| Plain glass | Names, your own health, Bond and Heat |
| Pulse lens | Other people's and creatures' health as a number |
| Range lens | Distance to what you point at. Reach of your abilities drawn on the ground |
| Fog lens | Shapes in fog a little further out |
| Depth lens | Water depth and ice thickness, for sounding |
| Track lens | Which way a creature went. Weaker than the Outrider's own sight |
| Heat lens | Vents about to blow. Warm things in the dark |
| Ledger lens | What a thing sold for last, when you look at it |
| Grain lens | The grade of substrate and ore before you gather it |
| Old lens (kept) | Labels on the wreck's doors and machines, in the old writing |

The Lancer's "names far things sooner" and the Cantor's "reads water" stay better than any
lens. A lens lets others do a little of it.

## Food and drink

Food brings health back **outside a fight**, slowly, while you sit. It is how you get ready
for the next one. Suggested: nothing eaten heals in a fight, so the Cantor and the Surgeon
keep their work.

| Kind | Examples | Does |
| --- | --- | --- |
| Plain food | Flatbread, smoked fish, dried kelp, boiled crab, yak cheese | Health back while resting |
| A cooked meal | Fish stew, eel pie, barley and butter, salt broth | The same, faster, and a small help for an hour (a little more health, or carrying) |
| Coffee | Black coffee, salt coffee, pine coffee, butter coffee | Keeps you awake: skill work goes a little faster for a while. Low Pass already has this |
| Brews | Kelp tea, moss tea, night flower tea, hot spring water | A small help outside fights: steadier hands, warmer, quieter |
| Strong drink | Pine spirit by the cup, heather beer | Nothing useful. People will want it anyway |
| Trail food | Hard biscuit, pressed fish, dried berries | Poor, light, never spoils |

The Surgeon's "food and medicine do more" works on all of it.

## Medicine and field supplies

Small, made, and limited: suggested **two belt pockets**, each usable once in a fight.

| Item | Does |
| --- | --- |
| Dressing | A little health over a few beats |
| Salve | Ends Scalded |
| Antidote | Ends Poisoned |
| Dry cloth | Ends Soaked |
| Smelling salts | Ends Staggered at once |
| Coolant flask | 20 Heat gone |
| Incense stick | 20 Bond back, and you may not move that beat |
| Splint | Stand up one time from a fall, outside a fight, without walking back |
| Flare stick | Light for a while. Marks nothing. The Lancer's is the real one |
| Smoke pot | Creatures lose you for a beat. One use |
| Whetstone, gun oil, wax | Your plain attack does a little more for an hour |

## Offerings

Things left at a spirit's spot. Cheap, gathered, and used up. They are how ordinary play
turns into favour, and how you ask for a small blessing before going out.

| Spirit | Takes |
| --- | --- |
| Fog | A jar of fog glass, a night flower, a thread |
| Pine | A pine cone, resin, a carved needle |
| Tide | A white shell, a salt cake, a net float |
| Wind | Nothing you can carry. A strip of cloth tied to a marker, and it must be your own |
| Stone | A stone from somewhere far. The further, the better |
| Vent | Sulphur, a cinder, a cup of hot spring water |
| The sickbay | Lamp oil, clean cloth, an hour of sitting with the sleepers |
| The gun | A spent casing, gun oil, a range called right |

## Writings

- **Patterns.** How to make one thing. Read once and you know it. This is the main thing a
  maker hopes a creature or a quest will give. Tradeable until read.
- **Charts.** Show a place on your map before you have walked there: a depth chart, a fog
  chart, a chart of the debris field.
- **Pages.** Leaves from the ship's log, a crew list, a letter never sent. They do nothing.
  Collected, they tell what happened. A set of them may open a quest.
- **Tide tables and almanacs.** Tell when a thing will happen: a low tide that uncovers a
  path, a night the fog draws back.
- **Notes from players.** Paper and ink are items. A note can be left on the ground or on
  the board in the settlement.

## Kept things

Small things from before the crash. Most sell for a few chits to whoever collects them.
Some belong to someone.

- A crew tag, a ration tin, a seat buckle, a cracked screen, a stopped watch, a child's toy,
  a plain ring, a photograph gone pale, a cup with a ship's mark, a key to nothing.
- **Returning.** A crew tag has a name on it. Carried to the headland and hung on the right
  marker, it gives class experience and the Wind spirit's favour, and it is gone. This is
  the sombre version of "hand in ten wolf pelts", and it is never worth more in chits.
- **Mending.** A few kept things work again if mended: the officer's sidearm, a hand lamp,
  a music box. Mending is a making skill of its own, or the top of several.

## Finds

From surveying. A find is scanned where it rises from the fog and is not carried off: what
you take home is the **scan plate**. A plate fills your own Codex. A rare one can be shown
on the board for everyone. Whether the thing itself can ever be picked up is the Codex's
to say.

## Forbidden things

Deep in the wreck there are parts of what used to think for the ship: a **thinking part**
is the plain name. Nobody may use one, and nothing can be made from one.

What you can do with it is the game:

- Hand it to whoever in the settlement keeps the law. Chits, and trust.
- Carry it to the headland and bury it. Favour from the Wind spirit.
- Keep it in your pack. Small spirits in your grown pieces grow uneasy: tech makes a little
  more Heat while you carry it. Some creatures and strays come looking.
- Somebody in the far places will pay a great deal for it. That is a quest line and a
  choice, not a shop.

To be checked against the Codex before a word of it is built.

## Named things

Quest rewards and the one drop of the largest creatures. One of each per character, never
traded. First ideas:

| Name | What it is | For |
| --- | --- | --- |
| The Last Watch | The gun deck officer's watch, stopped at the hour of the crash | Lancer: Reckon waits a beat less |
| The First Stone | The stone the first Warden stood on in the gap | Warden: a keepsake of depth 5 for Brace |
| The Harbour Bell | Rung when the first boats did not come back | Cantor: a hand bell. Mend reaches further |
| The Shears | Nobody says whose | Augur: held. Unravel cuts, and does a little more |
| The Third Table's Lamp | From the sickbay. It has not gone out | Surgeon, or anyone: a lamp that shows who is under half health |
| The Captain's Coat | Kept, and mended many times | Anyone: a coat. The settlement's shops give a better price |
| The Unsent Letter | A page. It has an address on the headland | A quest, not gear |
| The Long Barrel | A frame for the Lance, from the wreck's own stores | Lancer: the Lance grown on it reaches 2 paces further |
| The Old Bed | A growing tray that was never emptied | Anyone: grows one grade above its substrate, once a week |
| The Pilot's Seat Key | Starts nothing. Yet | A quest, later, with ships |
| The Quiet Bell | A bell with no clapper | Anyone: creatures notice you later |
| The Fog Jar | It is heavier than it should be | Augur: a keepsake of depth 5 for Omen |

## Storage and carrying

- **The backpack.** 28 slots, as in stage 0. Chits take none.
- **The Warden carries more.** Suggested: four more slots, not a weight number.
- **Packs.** A better pack does not add slots. It adds a **side pocket** of four that holds
  only food and medicine, or only tools. Otherwise 28 stops meaning anything.
- **Containers for one family.** One slot, holding many of one kind of thing:

  | Container | Holds |
  | --- | --- |
  | Seed case | Seeds and spare grown pieces |
  | Creel | Fish, kept fresh a little longer |
  | Ore sack | Stone and ore |
  | Specimen tin | Creature parts |
  | Chart case | Writings |
  | Key ring | Keys and passes |
  | Salt box | Offerings |
  | Tool roll | Tools |

- **The store.** The bank in the settlement, as in the ideas file. Shelves you rent with
  nothing but your name. More shelves come from the settlement's trust, not from chits.
- **A locker in the wreck.** A second, small store, reached only by walking in. A reason to
  go there.
- **A yak with panniers.** Carrying that walks behind you, from Soundings' herd. Slow, and
  it will not go into fog.
- **A cache.** A crate you bury or a cairn you build in the wild. It stays a few days. Only
  you can open it, and others can see that it is there.
- **A ship's hold.** Later, with ships.
- **Your marker.** Where you fall, a marker stands for a while with what you dropped. This
  is one answer to "what death costs", and it is the headland's image used again.

## Ship things (later)

Only so the list is whole: hull patch, sealant, a spare seat, a pad beacon, a lamp for
formation flying, a ship's gun as a grown piece with a frame the size of a room, charts of
the air. Nothing here is needed before ships fly.

## Looks only

Dye from lichen, bark, shell and soot. A scarf, a ribbon for a marker, a carved clasp, a
lantern's colour, a pattern cut into shell plate. A holder's seeker as a companion, from
SEEKER NET. None of it is power, and none of it is sold for money outside the game.

---

## What drops and what is given

| Source | Usual | Sometimes | Once |
| --- | --- | --- | --- |
| A plain creature | Its raw parts, a few chits' worth | A kept thing it swallowed or nested in | |
| A stray | Salvage, substrate | A seed, a frame | |
| A large creature | Many parts, rich substrate | A pattern | Its named thing |
| A chest or locker in the wreck | Salvage, cells, pages | A kept thing that can be mended, an old lens | A thinking part |
| A spirit's task | Favour, class experience | A keepsake | A named thing at the end of its line |
| A settlement quest | Chits, salt, a tool | A pattern, a chart | A shelf in the store, a lens, a container |
| A traveller's quest | Salt, far food, dye | A chart of a far place | A pass |
| Surveying | A scan plate | A page | |

## What an item needs in the data

For `items.json`, when it comes to that: id, name, family, whether it stacks, kind (made,
grown, kept, named), grade or depth, where it is worn or held, what level or skill it asks,
what it is worth to a shop, whether it can be traded, and what it changes.

## Still open

- **What the coin is called.** Chit, rivet, salt cake, or something from the Codex.
- **Whether gear should touch Bond and Heat at all.** Neither meter grows with level, on
  purpose. A coat that changes them is the strongest thing in the game.
- **An Augur in hull steel.** With no class locks, the most magic class pays nothing for the
  heaviest armour. Either heavy things slow Bond, or weight asks for Warden-like strength,
  or there is a plain rule after all.
- **Keepsakes.** They exist here to give spirit abilities the same 32% that grades give
  tech. The other fix is to leave grades out of fighting numbers altogether.
- **How many worn places.** Twelve is a lot to draw on a figure made of boxes.
- **Whether anything is eaten in a fight.** Suggested here: no, two belt pockets only.
- **What breaks.** Nothing wears out in this list except a grown piece tiring when you fall.
  Without wear, makers run out of buyers. With it, play gets a chore.
- **What can be traded.** Suggested: everything made or grown, and nothing given by a spirit
  or named.
- **Strays, thinking parts, gold at the cairn, tags on the markers.** All four are guesses
  at the world and need the Codex.
- **Creatures.** Half of this list waits on what lives here.
