// What a tick changed, as protocol messages, each one either "for everyone watching chunk K"
// or "for player P only". The host sorts them into outboxes and does nothing clever.

export function newChanges() {
  return {
    chunk: new Map(), // chunk key -> [message]
    player: new Map(), // player row -> [message]
    moved: [], // [player, from chunk, to chunk] for a mover that crossed into another chunk
    any: false,
  };
}

export function emit(ch, key, msg) {
  let list = ch.chunk.get(key);
  if (!list) ch.chunk.set(key, (list = []));
  list.push(msg);
  ch.any = true;
}

export function tell(ch, p, msg) {
  let list = ch.player.get(p);
  if (!list) ch.player.set(p, (list = []));
  list.push(msg);
  ch.any = true;
}
