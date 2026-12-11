# Two ways to play: Story and Test

Status: a plan, written on 2026-12-11. Nothing built. Read [DECISIONS.md](DECISIONS.md),
[stage-1-solo.md](stage-1-solo.md) and [classes.md](classes.md) first.

**Built on 2026-12-11: the menus.** The title, the Story character list, making a character
and the Test roll are in (`src/client/front.js`, `src/roster.js`, `src/solo.worker.js`,
`content/classes.json`, `content/looks.json`). How it differs from the plan below, for now:

- **The save keeps format 2.** The roster (one line per character) and one world per
  character are in; the class, look and roll live on the roster and on a `#character` line
  at the head of an exported file, which older versions skip. Format 3 comes with the class
  system, which is when the player record needs them.
- **Look is height, build and the cloak's weather** (new, worn, faded). The cloak stays the
  Seeker's gold, because the Codex keeps it the one yellowish thing in view, so there is no
  coat colour. One cowl, so no choice of head yet.
- **Test's Go makes a fresh world** with the rolled name and look. The level, points and ship
  are on the card and in the list, but nothing in the world uses them until the class system
  exists. No gear line and no F2 panel yet.
- **Settings on the title is the Esc menu's settings.** In the world, the Esc menu has
  Main menu (saves, then back to the title) and Export character; import is in the
  character list and the Test screen.

This changes one line of the stage 1 plan: "No title screen that has to be clicked through,
no name to enter, no account." There is now a title screen with two ways in. It still
gets you playing within seconds: the title opens with **Continue** chosen, so Enter puts
you back where you were.

## In short

| | Story | Test |
| --- | --- | --- |
| For | Playing the game from level 1 | Trying the late game: classes, trees, gear, ships |
| You start as | A character you make: spirit (class), look, name | A rolled character, level 40 to 50, with random gear and a random ship |
| Where | Arriving at the settlement on the warm sea | The settlement, next to your ship at the landing |
| The save | One save per character, kept until you delete it | One save, replaced each time you roll |
| Mixed? | Never. A test character cannot be carried into Story, and an export says which mode it is from | |

Both modes run the same host and the same rules. Test mode only differs in how the
character is made and in a small panel of tools. Nothing in `step()` knows which mode
it is in.

## The menu

### The title
The page opens on the settlement at dusk, seen from far off: the warm sea, steam, the
wreck. The world is drawn behind the menu. It is the same scene as the game, so nothing
extra is loaded. On the left, in the Seeker's font:

```
SEEKER                      (working title)

  Continue   Tarn · Warden 12 · the shore       <- chosen when a character exists
  Story
  Test
  Settings
```

- **Continue** goes straight into the last character played, in either mode. It is missing
  the first time.
- **Story** opens the character list.
- **Test** opens the roll.
- **Settings**: sound, mouse speed, pixel size, export reminder. These are kept in the
  browser and are not part of any save.
- Arrow keys and Enter, or the mouse. Escape goes back a screen.

### Story: the character list
Like the character screen of the big online RPGs: your characters on the left, the chosen
one standing in the middle of the scene, the buttons underneath.

```
  Tarn      Warden 12   the shore          [ Play ]
  Ilse      Cantor 3    the fog line       [ New character ]
  —                                       [ Export ]  [ Import ]  [ Delete ]
```

- Up to **eight** characters, one per spirit if you like. No rule ties a spirit to one
  character.
- The list is read from a small index (see "The save"), so it opens at once without loading
  each world.
- **Delete** asks you to type the character's name. Nothing else in the menu asks for
  that much.
- **Export** writes one character's save to a file. **Import** reads one in as a new
  character, unless it is a test save, which is refused with a short reason.

### Story: making a character
Three steps on one screen, with the character standing in the middle and changing as you
choose. Back and Next at the bottom, and Enter at the last step sends you in.

1. **Spirit.** The eight spirits stand in a row, each at a small picture of its spot. The
   first four from [classes.md](classes.md) answer: **Warden, Cantor, Lancer, Augur**. The
   other four are shown dim, with "does not answer yet". Choosing one shows:
   - the spirit, where it lives, and its line from classes.md ("stands back and says what
     will happen. Then it happens.")
   - magic / tech as two short bars,
   - the two trees, each in one line,
   - its small thing outside fights.
2. **Look.** Figures are boxes made in code, so the choices are few and cheap:
   height (three), build (slight, even, broad), coat colour (eight from the palette), head
   (hood, visor, bare), and the spirit's mark on the coat, which comes from the spirit and
   is not chosen. A button rolls all of it.
3. **Name.** 2 to 16 letters, spaces and one hyphen or apostrophe allowed. It must differ
   from your other characters' names. A button offers a name from a list of plain ones
   (Tarn, Ilse, Brann, Odd, Maren) that fits the tone.

Then **Enter the world**. The screen goes to fog, and the first thing you see is the
opening.

This is a change from classes.md, where you bond with a spirit by going to its spot in the
settlement. You still go there. The spirit is chosen at the start, and the opening takes you
to its spot for the trial. Why: the bar, the meters and the first ability all depend on the
class, and choosing it first means level 1 is never spent without one.

### Test: the roll
One screen. A rolled character stands in the middle, with a card beside it:

```
  Roll 4817-2203
  Brann · Lancer 46
  Railshot 30 · Barrage 11
  Gear: 8 worn, average level 43, one rare
  Ship: the cutter "Patience"
                                          [ Go ]  [ Roll again ]
  Class [ any ▾ ]   Level [ 40–50 ▾ ]   Ship [ any ▾ ]
```

- **Roll again** makes a new character. **Go** sends it in.
- Class, level range and ship can be pinned. Everything else is rolled.
- The roll number is the seed. The same number with the same pins always gives the same
  character, so "roll 4817-2203 crashes when I open the bar" can be reproduced.
- A roll only offers the classes and items that exist in the content. While only four
  classes answer, only four are rolled.

## The opening, in Story

The first hour, written against what exists or is being built now: the settlement from
stage 1, the keeper and the townspeople and the first quests from the stage 2 work
(`content/npcs.json`, `content/quests.json`, not yet merged).

1. **Arrival, a minute.** Dawn. You come in on a small boat over the warm sea and step onto
   the landing. Steam over the water, nobody about. One line on the screen: "WASD to walk".
   Olun the keeper stands at the end of the landing and is marked. Walking to him teaches
   moving and the camera.
2. **The keeper, a minute.** Olun knows which spirit has called you, because it called him
   first: "It has been asking for you at the rocks since the fog came in." Talking teaches
   E. The spirit's spot is marked on the small map.
3. **The walk out, three minutes.** On the way are shrubs. A line suggests gathering and the
   backpack. Not required.
4. **The trial, five minutes.** At the spot, the trial from classes.md: the fog shapes for
   the Augur, the narrow gap for the Warden, the strip the water covers for the Cantor, the
   gun over the water for the Lancer. It is a small fight that cannot be lost: if your
   health runs out, the spirit holds you up and the trial starts again. It teaches the bar
   and the class's meter. At the end: **Bonding**, level 1, the basic attack, the first
   spirit ability, three slots.
5. **The first grown piece, five minutes.** The trial gives enough class experience for
   level 2. Level 2 is the first tech ability, and a tech ability needs its piece grown from
   substrate (classes.md). The spirit sends you to the growing bench in the settlement with
   the substrate the trial left behind. This teaches growing and the bench.
6. **Then the town's work.** Ise gives "first watch" (berries to Olun, three martens, back
   to Ise). From here the game is open, with the class's own tasks at its spot every few
   levels.

Hoped for: level 2 after ten minutes, level 5 after an hour, as classes.md wishes.

What the opening needs that does not exist yet: the boat at the landing (a prop, not a
ship), a script per class for the trial, the class system itself (bar, Bond, Heat, levels),
fighting (being built on stage 2), and the growing bench.

The opening is a short list of steps in `content/opening.json`, in the same shape as a
quest: talk to, go to, win the trial, grow a piece. It is a quest that every character
starts with, so it is saved and resumed like one. Quitting halfway through the trial puts
you back at its start.

## Inside Test

You arrive at the landing next to your ship, with the bar set, the points spent, the gear
worn and the backpack half full. The rules are the same as Story. What Test adds:

- **The test panel** (F2): set your level, hand points back for free, give yourself an
  item, heal, move to a marked spot, bring in a creature to hit, and roll the ship again.
  Each one is an intent like any other, marked as a test intent. **The host refuses test
  intents in a Story world**, so the panel cannot leak into Story by mistake.
- **The ship** stands at the landing pad. Until ships are built (see
  [places.md](places.md), "The order after stage 1"), it is a model you can walk around and
  read the card of, with its hull, name and fittings. When ships can be boarded and flown,
  the test ship becomes the first way to try them without earning one.
- A line at the top of the screen, "Test · roll 4817-2203", so a screenshot always says
  where it is from.

### How a character is rolled
`rollTest(content, seed, pins) -> save`, a plain function in the simulation with no clock
and no screen. It uses `rng.js` (`rand(seed, tick, who, what)`) so it is the same everywhere.

1. **Class**: from the classes that answer, unless pinned.
2. **Level**: from the range, 40 to 50 unless pinned. Experience set to the start of that
   level.
3. **Points**: one per level from 10, spent on legal paths only. Half the rolls go deep in
   one tree, half split between both, so both kinds of build get tried.
4. **Bar**: the slots that level opens, filled with learned abilities, spirit and tech
   split as the class says.
5. **Gear**: one item per worn slot, of a level at or under yours, most of them near your
   level. Grown tech pieces for every tech ability, from substrate of a random grade.
6. **Backpack**: food, substrate and some gathered things, about half full.
7. **Ship**: a hull from `content/ships.json`, a name from a list of plain ones
   ("Patience", "Low Water", "Second Wind", "Grey Heron"), and fittings that fit the hull.
8. **Look and name**: rolled from the same lists as Story.

A test of its own: a thousand rolls, each loaded and checked. Points never exceed the
level, no tier opens early, every item exists and fits its slot, the bar's split matches
the class.

## The save

### What changes
Now there is one save in IndexedDB, under the key `save`, with one character named
"Wanderer". After this:

| Key | What it holds |
| --- | --- |
| `index` | A short list: one line per character with id, mode, name, class, level, place, look, last played. The menu reads only this |
| `story:<id>` | One Story character's world, in today's save format |
| `test` | The current test character's world |
| `settings` | Settings from the menu. Not part of any save |

- **One world per Story character.** Solo has one player in a world
  ([DECISIONS.md](DECISIONS.md), "Who you are"), so each character keeps its own world: its
  cut trees, its quest steps, its time of day. Deleting a character deletes its world and
  nothing else. Export gives one file per character.
- **Test has one world.** Rolling again replaces it. Going back to the menu keeps it, so
  Continue goes back to the same test character until you roll.
- The index is written in the same transaction as the world, so the list never says level
  12 while the world says 11.

### When it is written
As now: at most once a second while something changed, and once more when the page is
hidden or closed. Also when you go back to the menu, and the host is stopped only after that
write is done. The lock that keeps the game to one tab at a time stays, and covers the
menu too.

### What goes into the save file
The save format goes from 2 to 3:

- The head gets `mode` (`story` or `test`), and for test, the `roll` and its pins.
- The player record gets `class`, `classLevel`, `classXp`, `points` (per tree, per tier),
  `bar`, `bond`, `heat`, `look`, and `opening` (the step reached, until it is done).
- Worn gear and grown pieces go in with the backpack, in the same per-item lines.
- Test only: `ship` (hull, name, fittings). In Story, ships come later, through the game.

**Migration from 2 to 3**: the save at `save` becomes the first Story character, still
"Wanderer", with no class. Continue on a character with no class opens the spirit step of
making a character, and then puts you back where you stood, without the opening. A fixture
of a format 2 save is kept and tested, as for every migration.

### Export and import
- The file is the same text as now, with the mode in its head. The name of the file says it
  too: `seeker-tarn-warden-12.txt`, `seeker-test-4817-2203.txt`.
- Import in the character list adds a Story character. A test file is refused there.
- Import in the test screen replaces the test character. A Story file is accepted there,
  and becomes a test character. That way a bug seen in Story can be poked at with the test
  panel. The Story save it came from is not touched.

### In a friends' world (stage 2)
- The server keeps one world and many characters in it, told apart by Tailscale login, as
  [stage-2-tailscale.md](stage-2-tailscale.md) says. The first time a login joins, it gets
  the same making-a-character screen. Spirit, look and name, then the opening.
- One character per login to start. The character list comes later, if at all.
- Test is not offered on a shared world. The host can start a test world on purpose
  (`node tools/server.mjs --test`), and then everyone who joins gets a roll.

## Messages

Between the page and the worker, beside today's `send`, `save`, `export` and `import`:

| From the page | What it does |
| --- | --- |
| `{ t: 'list' }` | Answer with the index |
| `{ t: 'create', name, spirit, look }` | Make a Story character, write it, answer with its id |
| `{ t: 'roll', seed, pins }` | Answer with a rolled test character's card, without keeping it |
| `{ t: 'play', id }` | Load that world (`story:<id>` or `test`), start the host, join |
| `{ t: 'menu' }` | Write the save, stop the host, answer when done |
| `{ t: 'delete', id }` | Remove the world and its line in the index |

Before `play`, no host runs and no ticks pass.

Two new intents in `protocol.js`, so the protocol number goes up: `class` intents (set the
bar, spend a point, hand points back) used in both modes, and `test` intents for the panel,
refused unless the world's head says `test`.

## For development

The address can skip the menu:

- `?story=<id>` plays that character, `?story=new` opens making a character.
- `?test` rolls and goes. `?test=4817-2203&class=lancer&level=46` gives a fixed roll.
- `?menu` always shows the menu, even with Continue.
- `?fly=kestrel&level=3` skips to Fly (below) with that ship and its upgrades at that level.

**Fly (built 2026-12-11).** A third row on the title, for trying the ships: the five of
`content/ships.json` hang over the pad one at a time, with their speed, boost and turn, and an
Upgrades pin (none to full). Fly makes a fresh world that is never saved and never touches the
roster, owns every ship, puts the chosen one on the pad with its pilot inside, and takes off
at once into the seat. Main menu in the Esc menu comes back to the title. The rules side is
`giveShips` in `sim/systems/ship.js`, reached only through the solo worker's `fly` message.

**Dev (built 2026-12-11).** A row in the Esc menu while playing, with cheats for trying things:
spawn any ship (with its upgrades at a level) on clear ground beside you, a salvage kit, and the
hull worn out, nearly worn or mended. They are solo only (the worker's `dev` message) and they
change the world they are used in, Story included. The rules side is `spawnShip` and `setWear`.
Useful with the crash below: wear the hull out in the air and the ship comes down.

**Flying low and crashing (built 2026-12-11).** Space and Shift move the ship's height from 3 m
over the treetops to 70 m above its usual 9 m. Below the usual height it looks a quarter as far
ahead at the lowest, so the pilot has to see ridges and the forest's edge coming. Brushing the
leaves (under 35 cm) does nothing; a deeper touch scrapes the hull (`SHIP_DO.STRIKE`, a few
percent, at most one every 1.2 s, and never the last of it). It crashes if it goes 4 m into the
trees at once, if a scrape would wear the hull out, or if it touches the trees with the hull
already worn out (a worn-out hull halves the speed and sinks about 2.5 m/s). Then the screen goes
dark and the ship lies on the nearest open ground (`crashSite`, `SHIP_DO.CRASH`) with its hull
worn out and its pilot in the cabin. It will not take off until it is mended.

**The skiff, a first ship (built 2026-12-11).** The first of the designs in `content/ships.json`:
3 plate and 2 wire at the bench, both salvaged at level 1, so a new character can fly within the
first minutes. It is slow (speed 8, boost 0.5) and keeps low: `high` in its design caps how far
over the usual 9 m it may climb (3 m, so 12 m over the treetops; the other ships have no `high`
and keep 70 m). Holding Space at the cap says it will climb no higher. Its look is the Seed's
hull cut short at both ends, in salvage grey (`gfx/ship/designs.js`). This answers the question
below about a ship in the opening hours: a small one, yes; the real ones stay a later reward.

## What goes where

```
seeker-mmorpg/
  content/
    classes.json      the four classes that answer: magic/tech, abilities by level, trees
    looks.json        heights, builds, coat colours, heads, the spirit marks, plain names
    opening.json      the opening's steps, one trial script per class
    ships.json        hulls, their fittings, ship names (Test only, for now)
    gear.json         or in items.json: worn slots, level, stats
  src/
    sim/
      roll.js         rollTest(content, seed, pins) -> save
      systems/class.js  levels, points, the bar, Bond and Heat
      save.js         format 3, the migration from 2
    solo.worker.js    the index, one world per key, the new messages
    client/
      menu/
        title.js      Continue, Story, Test, Settings
        list.js       the character list
        create.js     spirit, look, name
        test.js       the roll card and its pins
      testpanel.js    the F2 panel
  test/
    roll.test.js      a thousand rolls, all legal, the same seed gives the same character
    save.test.js      format 2 fixture loads as a Story character with no class
    worker.test.js    two characters and a test world against a fake IndexedDB
```

## Order of work

1. **Save first.** The index, one world per key, format 3 and its migration. Today's game
   still starts straight in, now as "the first Story character".
2. **The title and the character list**, with Continue, Export, Import and Delete. No
   classes yet, so a new character is "Wanderer" with a look and a name.
3. **Making a character**: look and name. The spirit step shows the four, saved on the
   character, with nothing behind it yet.
4. **The class system** in the simulation: levels, points, the bar, Bond and Heat.
   It needs fighting, which is being built on stage 2. Merge that first.
5. **Test mode**: `rollTest`, the roll screen, the test panel. It is the fastest way to see
   whether step 4 works at level 46, so it comes before the opening.
6. **The opening**: the boat, Olun, the walk, the four trials, the growing bench.
7. **Ships in Test** once the ship model exists. A card only, until then.

Steps 1 to 3 can start now. Steps 4 onwards wait for the stage 2 fighting and quest work to
be committed and merged.

## Done when

- A new page shows the title. Story, make a Warden named Tarn, play through the opening to
  level 2, go back to the menu, make a Cantor, play a minute, Continue goes to the Cantor,
  the list shows both with the right levels.
- Test, roll, Go: a level 40 to 50 character with a full bar, worn gear and a ship at the
  landing. Roll again gives another. The same roll number gives the same one.
- Close the tab in the middle of the trial and come back: Continue puts you at the start of
  the trial with nothing lost.
- A format 2 save from today's game opens as a Story character and asks only for a spirit.

## Still open

- **The names "Story" and "Test".** Plain and clear. "Test" could be "Proving" if it should
  sound like part of the world, but it is a tool, and saying so is honest.
- **Eight characters**, or fewer. Eight matches the spirits.
- **How the opening reads for the four spirits that do not answer yet.** Suggested: they are
  not offered until their trial exists.
- **Whether a Story character can ever get a ship in the opening hours.** Suggested: no.
  The ship is a late reward and Test is where it is tried first.
- **Test level range.** 40 to 50 is a guess at "high level". Pinning to 50 may be all
  that is wanted.
- **The boat at arrival.** It is a prop. If ships come early, it could be the first ship
  you see and the one you later learn to fly.
