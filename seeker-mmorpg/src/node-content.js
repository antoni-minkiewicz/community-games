// The content, read from disk (tests and tools). The map is the land's window; the old start
// map is still there for tests that are about it (startContentFromDisk).
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { loadContent, loadRawContent } from './load-content.js';
import { loadLand } from './sim/land/land.js';

const dir = new URL('../content/', import.meta.url);
export const readContentFile = (f) => readFile(new URL(f, dir), 'utf8');
export const readContentBytes = async (f) => new Uint8Array(await readFile(new URL(f, dir)));
export const contentFromDisk = () => loadContent(readContentFile, readContentBytes, inflateSync);
export const rawContentFromDisk = () => loadRawContent(readContentFile, readContentBytes, inflateSync);
export const startRawContentFromDisk = () => loadRawContent(readContentFile);
export const landFromDisk = () => loadLand(readContentFile, readContentBytes, inflateSync);
