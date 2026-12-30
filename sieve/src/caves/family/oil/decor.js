// What stands, hangs and lies there, and where the finds are. A neutral stub: the finds alone, spread over the rooms.
//   decor(k)      k: the tools of ../../tools.js      things { key(b, r, spec) }: bodies of finds that have no `like`      live(o) -> { update(dt, t, who), dispose() } what moves      see README.md
export function decor(k) { for (const key of k.keys) k.sow(key, k.r.int(4, 7), () => k.inRoom(k.pick(0.2), 0.4, 1), { d: 0.9, flat: 0.55, own: 1.5 }); }
export const things = {}, live = null;
