# UI checklist (2026-12-11)

What could be built next for the interface, after every branch was merged into stage-1.
"Have" lists what is already built, so the new rows only add to it.

## 0. Before anything else: the land as the real map

The land from the map branch is the game's real map; maps/start.map.txt was a stand-in. Today
the land is behind `?land` because the opening is laid out on the stand-in.

- [x] Place the opening on the land's marks: the eight spirit spots and their trials
      (spirit.* marks exist for six outdoor and two wreck spots), the vat, the boat, the ship
      pad, the hollow, and the Dev page's places.
- [x] Creatures on the land come from its homes. Check that martens and hares are near the
      start, and that thornbacks are out in the hot ground (outside the window today).
- [x] Turn the land on by default: drop `?land`, set rules.start to start.landing, make
      npcs.landSpawns the spawns, and point the tests' `content` at the land.

## 1. The map (M) and the minimap

Have: a minimap that follows you, and M opens a large map with drag, wheel zoom, your mark,
quests and a legend.

- [ ] Check in the browser that M opens properly on the land: it is 512 x 512 against
      96 x 96, so look at fit, zoom limits and how quickly it draws. It was only tested on the
      stand-in.
- [ ] Place names from the land's marks (Ferry, the wreck, the settlement) on the large map.
- [x] Ground not yet seen is greyed out, so the map fills in as you walk. (sim/seen.js: kept
      with the character in the save; you see further where the fog is thin, so the climb
      out of it fills in a wide piece. Place names show once their place is seen.)
- [ ] The marks along the edge of the minimap for quests point the way.
- [ ] Esc and the close button behave the same as on the other plates.

## 2. The bag (B / I)

Have: 28 slots plus pockets from a worn pack or belt, click to choose, right or double click
to use, wear or eat, drag to move, wear or drop, and a tooltip with armour, attack and needs.

- [ ] A Tidy button: sort by family (worn, held, food, raw), then by kind.
- [ ] Filter tabs or a search field once the bag fills up.
- [ ] Split a stack (shift-drag, or a number to take).
- [ ] The slot's edge shows the item's kind (made, grown, kept, named), in the palette's
      quiet colours, not loot-rarity colours.
- [ ] The tooltip compares with what is worn in that place (+2 armour / -1 attack).
- [ ] Ask before dropping a named or kept item.
- [ ] Pockets show what they hold ("holds: herbs") and how full they are.
- [ ] Drag on touch screens: check that it works with the stick on screen.

## 3. The character (C): the "WoW sheet"

Have: a panel with the figure's portrait between two columns of places (head, coat, back and
hands on the left; belt, legs and feet on the right; main and off hand below), drag-to-wear,
a line of armour and attack, and the skills.

- [ ] Empty places drawn as faint outlines of what goes there (a hood, a boot), not blank.
- [ ] While dragging an item, every place it fits lights up. Today only its own place does,
      and a two-handed item should light up both hands.
- [ ] A fuller stats block: health, armour, attack, class and its level, Bond and Heat.
- [ ] The title as the lore gives it ("warden of the Stone"), and the Past line.
- [ ] The spirit's house on the body (classes-lore.md) marked on the figure, with a link to
      the spirit panel (P).
- [ ] Turn the figure (drag the portrait, or two arrows).
- [ ] Later: the second bond from level 24, its own level, and which one is awake.

## 4. Classes and spirits (P)

- [ ] The two paths at level 12: a screen where you choose a tree and see that the other
      closes, without the game naming the paths.
- [ ] The bar slot that may hold one ability of the resting bond.

## 5. Elsewhere

- [ ] A full quest log page (J only rolls the list today): steps, who gave it, finished ones.
- [ ] The visor's Codex: the entries it gives, and "no entry" on a spirit.
- [ ] A loot window, or a clear drop on the ground, when a creature is fought to the end.
- [ ] A bar over the head while gathering.
- [ ] Trading through dialogue exchanges: a plate that shows what is given and what is taken.
- [ ] A help plate with the keys (B/I, C, M, P, J, K, T, E, Space), and later rebinding.
- [ ] Look over every plate after the switch to finer text pixels (--t), in pixel text and in
      the Interface page's smooth text.
- [ ] Built strings still have the old creature descriptions and "Snow hare": bring them in
      line with plans/story/lore.md (old names on strange bodies).
