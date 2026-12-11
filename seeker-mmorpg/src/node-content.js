// The content, read from disk (tests and tools). The game's map is the land's strip
// (src/sim/land/). The old camp, the stand-in the opening was first built on, is kept as a
// test map (test/maps/camp.map.txt): small, flat, with no opening.
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { loadContent, loadRawContent, TEST_MAP, TEST_MARKS } from './load-content.js';
import { loadLand } from './sim/land/land.js';

const dir = new URL('../content/', import.meta.url);
export const readContentFile = (f) => readFile(new URL(f, dir), 'utf8');
export const readContentBytes = async (f) => new Uint8Array(await readFile(new URL(f, dir)));
export const contentFromDisk = () => loadContent(readContentFile, readContentBytes, inflateSync);
export const rawContentFromDisk = () => loadRawContent(readContentFile, readContentBytes, inflateSync);
export const landContentFromDisk = contentFromDisk;
export const landRawContentFromDisk = rawContentFromDisk;
export const landFromDisk = () => loadLand(readContentFile, readContentBytes, inflateSync);

// A test map from test/maps/<name>.map.txt in place of the land; <name>.spawns.json, if there
// is one, gives the spawns at its own tiles in place of npcs.json's, and <name>.marks.json its
// named marks.
const testMaps = new URL('../test/maps/', import.meta.url);
const readWithMap = (name) => async (f) => {
  if (f === TEST_MAP) return readFile(new URL(`${name}.map.txt`, testMaps), 'utf8');
  if (f === TEST_MARKS) return readFile(new URL(`${name}.marks.json`, testMaps), 'utf8');
  if (f !== 'npcs.json') return readContentFile(f);
  const npcs = JSON.parse(await readContentFile(f));
  const own = await readFile(new URL(`${name}.spawns.json`, testMaps), 'utf8').then(JSON.parse, () => null);
  return JSON.stringify(own ? { ...npcs, spawns: own.spawns } : npcs);
};
export const mapContentFromDisk = (name) => loadContent(readWithMap(name));
export const mapRawContentFromDisk = (name) => loadRawContent(readWithMap(name));
export const campContentFromDisk = () => mapContentFromDisk('camp');
