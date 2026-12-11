// The guide for whoever is trying this build: what is in, what is worth a look, and what is
// still being made. Shown from the title (Guide) and from the Esc menu. Keep it in step with
// STAGES.md when something lands. Things to do is the list in tasks.js; in the Esc menu it
// shows what this character has ticked off.

import { TASKS } from './tasks.js';

export const GUIDE = [
  {
    id: 'built',
    title: 'What is built',
    sub: 'in, and playable',
    items: [
      ['Story', 'Make a character (a spirit, a look, a name) and come ashore at level 1. Each Story character keeps its own save in this browser, and can be exported to a file and back.'],
      ['The opening', 'Talk to Keeper Olun at the fire, walk to your spirit, stand its trial, grow your first piece at the vat, and tell Warden Ise. The trial cannot be lost.'],
      ['Four spirits', 'Warden, Cantor, Lancer and Augur answer, with abilities from level 1 to 9 on the number keys, and Bond and Heat to spend. The bar under them fills with experience; point at it to see what the next level brings.'],
      ['The camp', 'Its people keep the fire, wander and talk. Hares, martens and thornbacks live around it. Fights go on a beat, and you wake by the fire if you fall.'],
      ['The road', 'A camp at each place on the road, from the settlement to the Watch: rest by its fire (E) and you wake there when you fall, and what you drop by it is left on its offering stone. A keeper at most of them. Along the way, creatures to meet: gulls and crabs on the shore, foxes and crows on the scar, salamanders on the hot ground, grouse and marmots on the climb, and boars, adders, rams and wolves off the road.'],
      ['Conversations', 'People have answers to choose from (a number key or a click). They remember what you told them, greet you as you pass, and talk among themselves.'],
      ['Quests', 'Part 1 of the story: three chained from Ise and Maro, an errand for Tam, Fen\'s Counting crates (into the wreck, past the Lodger: step aside when it raises the great claw, strike its side, and expect it to go under at half health; then salvage the tins and read what the inspectors left), and Olun\'s The last boat, which sends you out of the camp to Oda. At level 5 a column of light stands over your spirit\'s place: it has a task for you. You can turn an offer down.'],
      ['The map', 'M, or a click on the small map, lays the whole map out: the people and grounds of your quests, who has a quest for you, and a mark of your own. Click a quest to follow it: an arrow and how far, a beam, a pointer at the small map\'s edge. G turns this quest helper off and on.'],
      ['Gathering and gear', 'Shrubs, salvage and heaps to pick through. Things to wear, held in one hand or both, and pockets on the back and belt. C shows your character.'],
      ['Ships', 'Built at the bench by the landing pad from salvage, then upgraded, boarded, flown and landed. Big ships fly fast and climb high; small craft weave through the trunks and rise just over the trees. Walk about the cabin in flight; L steps outside once landed. Each part wears on its own, shown on the flight panel; outside, the ship\'s computer by the door says what is broken and what it needs, and each part is mended standing by it.'],
      ['Test and Fly', 'Test drops you in as a rolled character at level 40 to 50, with gear and a ship. Fly puts any ship in the air, in a world that is not kept.'],
    ],
  },
  {
    id: 'todo',
    title: 'Things to do',
    sub: 'ticked off as you play',
    items: TASKS.map(([, name, hint]) => [name, hint]),
    tasks: TASKS.map(([id]) => id),
  },
  {
    id: 'explore',
    title: 'Worth exploring',
    sub: 'try these first',
    items: [
      ['The whole opening', 'Start a new Story character and play it from the boat to Ise. It is the best-joined-up part of the game.'],
      ['Each spirit', 'Each trial is different: a gap to hold, a tide, a long gun, false shapes in the fog. Make one character of each.'],
      ['Talk twice', 'Tell Ise why you came, then talk to Olun later. Find Tam\'s hammer (Fen has it). Stand near two people and wait.'],
      ['Fly', 'Fly from the title. Try every design: they turn and climb differently. L lands, H turns the height assist off and on (off, the ship holds the height you give it and the trees are yours to miss), C turns the camera, E stands you up in the cabin.'],
      ['The hollow', 'A clearing in the pines north of the camp, with no way in on foot. Fly there, land, and see what was left in it.'],
      ['The Dev page', 'Esc, then Dev: go straight to any place in the camp, spawn any ship beside you, fill the pack with salvage, gain a level, break every part and mend them again.'],
      ['Settings', 'Pixels, field of view and interface size are worth a turn. F is full screen, H hides the interface.'],
    ],
  },
  {
    id: 'wip',
    title: 'Work in progress',
    sub: 'rough, or not in yet',
    items: [
      ['Levels past 9', 'The class trees from level 10 on are designed, but not built. A Test character is high level, but has only the first nine abilities.'],
      ['The other spirits', 'Four of the eight answer. The greyed ones on the spirit screen are not built yet.'],
      ['Abilities', 'Ebb clears only poison, Soak does not slow, and Grow chooses the next piece itself.'],
      ['The wider land', 'The places beyond the camp (the ferry, the ford, the kiln, the watch, the wreck) and what grows where are drawn as data, but not yet laid into the world. You walk the hand-made start map.'],
      ['Playing together', 'Two players over Tailscale, with the world saved to a shared repository, is planned and not built. For now it is solo, in this browser.'],
      ['Ships fighting, trade, a bigger world', 'Later. Ships fly and land, but do not fight.'],
    ],
  },
];
