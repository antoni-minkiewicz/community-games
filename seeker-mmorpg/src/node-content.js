// The content, read from disk (tests and tools). The game's map is still maps/start.map.txt,
// which the opening is built on; the land's window (landContentFromDisk) is the map to come.
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { loadContent, loadRawContent } from './load-content.js';
import { loadLand } from './sim/land/land.js';

const dir = new URL('../content/', import.meta.url);
export const readContentFile = (f) => readFile(new URL(f, dir), 'utf8');
export const readContentBytes = async (f) => new Uint8Array(await readFile(new URL(f, dir)));
export const contentFromDisk = () => loadContent(readContentFile);
export const rawContentFromDisk = () => loadRawContent(readContentFile);
export const landContentFromDisk = () => loadContent(readContentFile, readContentBytes, inflateSync);
export const landRawContentFromDisk = () => loadRawContent(readContentFile, readContentBytes, inflateSync);
export const startRawContentFromDisk = () => loadRawContent(readContentFile);
export const landFromDisk = () => loadLand(readContentFile, readContentBytes, inflateSync);
