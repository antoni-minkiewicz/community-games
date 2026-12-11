// The content, read from disk (tests and tools).
import { readFile } from 'node:fs/promises';
import { loadContent, loadRawContent } from './load-content.js';

const dir = new URL('../content/', import.meta.url);
export const readContentFile = (f) => readFile(new URL(f, dir), 'utf8');
export const contentFromDisk = () => loadContent(readContentFile);
export const rawContentFromDisk = () => loadRawContent(readContentFile);
