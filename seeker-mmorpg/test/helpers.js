import { contentFromDisk, landContentFromDisk } from '../src/node-content.js';

// The game's content: the map is still maps/start.map.txt, which the opening is laid out on.
export const content = await contentFromDisk();
// The same, under the name the land's tests use for the old start map.
export const startContent = content;
// The content with the land's window as the map (the game's ?land), for the tests about it.
export const landContent = await landContentFromDisk();
