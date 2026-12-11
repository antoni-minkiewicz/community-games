import { contentFromDisk, campContentFromDisk } from '../src/node-content.js';

// The game's content: the map is the land's strip.
export const content = await contentFromDisk();
// The same, under the name the land's tests use.
export const landContent = content;
// The old camp (test/maps/camp.map.txt): a small flat map with no marks and no opening.
export const campContent = await campContentFromDisk();
