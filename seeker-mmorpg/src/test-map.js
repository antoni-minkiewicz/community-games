// ?map=test/maps/big plays another map, to try the renderer on it (tools/big-map.mjs makes
// that one; test/maps/camp is the old camp). The page and its worker both read <name>.map.txt
// in place of the land, and
// <name>.json, if there is one, is merged into the legend: more chars, legend.props, and
// `land` (where the map lies in a land, and that land's height file). The default game is
// untouched, and in this mode the save is neither read nor written.

import { TEST_MAP, TEST_MARKS } from './load-content.js';

export const testMapName = (search) => {
  const n = new URLSearchParams(search).get('map');
  return n && /^[\w/-]+$/.test(n) && !n.includes('..') ? n : null;
};

// read: the usual content reader; root: a URL of the game's folder (seeker-mmorpg/).
export function withTestMap(read, root, name) {
  if (!name) return read;
  const get = async (p) => {
    const r = await fetch(new URL(p, root));
    if (!r.ok) throw new Error('could not load ' + p);
    return r.text();
  };
  return async (f) => {
    if (f === TEST_MAP) return get(name + '.map.txt');
    if (f === TEST_MARKS) return get(name + '.marks.json');
    if (f !== 'legend.json') return read(f);
    const legend = JSON.parse(await read(f));
    const more = JSON.parse(await get(name + '.json').catch(() => '{}'));
    legend.chars = { ...legend.chars, ...more.chars };
    legend.props = { ...legend.props, ...more.props };
    if (more.land) legend.land = more.land;
    return JSON.stringify(legend);
  };
}
