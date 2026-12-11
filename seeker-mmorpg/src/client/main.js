// Starts everything: the content, the host (through link.js), the picture, the keys, the
// interface. It turns the host's news into what is on the screen, and each frame moves your
// own character, places the others, and draws.

import { loadContent } from '../load-content.js';
import { C, S, ACT, NPC, NPC_BASE, DIALOG, BARK, PROTOCOL } from '../protocol.js';
import { STEP } from '../sim/content.js';
import { UNIT, SHIFT, dist } from '../sim/motion.js';
import { connect } from './link.js';
import { createScene } from './gfx/scene.js';
import { createInput } from './input.js';
import { createPanels } from './panels.js';
import { createMe } from './me.js';
import { createView } from './view.js';
import { Audio } from './audio/audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const LOCK = 'seeker-mmorpg-solo';

// One tab at a time: a second tab would write over the first one's save.
function oneTab(strings, lost) {
  return new Promise((go) => {
    if (!navigator.locks) return go();
    const keep = () => new Promise(() => {});
    navigator.locks.request(LOCK, { ifAvailable: true }, (l) => {
      if (l) { go(); return keep(); }
      $('otherText').textContent = strings.ui.otherTab;
      $('takeOver').textContent = strings.ui.takeOver;
      $('other').hidden = false;
      $('takeOver').onclick = () => {
        $('other').hidden = true;
        navigator.locks.request(LOCK, { steal: true }, () => { go(); return keep(); }).catch(lost);
      };
      return undefined;
    }).catch(lost);
  });
}

async function boot() {
  const read = async (f) => {
    const r = await fetch(new URL('../../content/' + f, import.meta.url));
    if (!r.ok) throw new Error('could not load ' + f);
    return r.text();
  };
  const content = await loadContent(read);
  const strings = content.raw.strings, ui = strings.ui, map = content.map;
  document.title = strings.game;

  let link = null, dead = false;
  const lost = () => { dead = true; link?.close(); panels?.trouble(ui.lost, true); };
  let panels = null;
  await oneTab(strings, lost);

  const scene = createScene($('world'), content);
  const input = createInput($('world'), $('stick'));
  // Low Pass's music and wind: started by the first key or touch, as browsers ask.
  const audio = new Audio();
  if (params.has('mute')) audio.unlock = () => {};
  const wake = () => { audio.unlock(); audio.mood.title = 0; audio.mood.fog = 0.8; };
  window.addEventListener('keydown', wake);
  window.addEventListener('pointerdown', wake);
  let seq = 0;
  const send = (m) => { m[1] = ++seq; link.send(m); };
  panels = createPanels(content, {
    onDrop: (slot) => send([C.DROP, 0, slot]),
    onSay: (text) => send([C.SAY, 0, text]),
    onEat: (slot) => send([C.EAT, 0, slot]),
  });
  for (const [id, key] of [['packTitle', 'backpack'], ['packToggle', 'backpack'], ['drop', 'drop'], ['eat', 'eat'], ['export', 'export'], ['import', 'import'], ['troubleClose', 'close']]) $(id).textContent = ui[key];
  $('say').placeholder = ui.talk;
  $('help').textContent = matchMedia('(pointer: coarse)').matches ? ui.helpTouch : ui.help;
  $('troubleClose').onclick = () => { $('trouble').hidden = true; };

  // ---------------------------------------------------------------- what the page knows
  let you = -1, tickMs = 250, me = null, myFig = null, myFace = 0, myAct = null, waitRelease = false;
  const view = createView(content);
  const figs = new Map(); // who -> figure
  const labels = new Map(); // who -> element
  const things = new Map(); // id on the ground -> { mesh, x, y, item }
  const nodeUntil = new Map(); // node -> the tick it is ready again
  const mine = { said: '', saidAt: 0 };
  const xpSeen = new Map(); // skill -> total, to hear a gain
  const quests = new Map(); // quest -> [stage, count]
  const questDoneAt = new Map(); // quest -> when it was finished, to show it a little longer
  let joined = false, talkedAt = -1e9, dialogWho = -1;

  // ---------------------------------------------------------------- the world's people
  const kindOfEnt = (e) => (e?.npc ? content.npcKinds[e.npc.kind] : null);
  const npcStrings = (e) => strings.npcs?.[kindOfEnt(e)?.id] || {};
  const questStrings = (q) => strings.quests?.[content.quests[q].id] || { steps: [] };
  const stageOf = (q) => quests.get(q)?.[0] ?? 0;
  const questDone = (q) => stageOf(q) > content.quests[q].steps.length;
  // '!' they have a quest for you, '?' they are part of one you are on, '' neither
  function questMark(kind) {
    for (let q = 0; q < content.quests.length; q++) {
      const st = stageOf(q), quest = content.quests[q];
      if (st >= 1 && st <= quest.steps.length) {
        const step = quest.steps[st - 1];
        if (step.npc === kind && step.type !== STEP.KILL) return '?';
      }
    }
    for (const q of content.npcKinds[kind].gives) {
      const quest = content.quests[q];
      if (stageOf(q) === 0 && (quest.needs < 0 || questDone(quest.needs))) return '!';
    }
    return '';
  }
  function goalOf(q) {
    const st = stageOf(q), quest = content.quests[q];
    if (st < 1 || st > quest.steps.length) return '';
    const step = quest.steps[st - 1];
    let goal = questStrings(q).steps[st - 1]?.goal || '';
    if (step.type === STEP.KILL) goal += ` (${quests.get(q)[1]}/${step.count})`;
    else if (step.type === STEP.BRING) goal += ` (${Math.min(step.count, panels.countItem(step.item))}/${step.count})`;
    return goal;
  }
  function refreshQuests() {
    const list = [];
    const now = performance.now();
    for (let q = 0; q < content.quests.length; q++) {
      const st = stageOf(q);
      if (st < 1) continue;
      if (questDone(q)) { if (now - (questDoneAt.get(q) ?? -1e9) < 10000) list.push({ name: questStrings(q).name, goal: ui.questDone, done: true }); continue; }
      list.push({ name: questStrings(q).name, goal: goalOf(q) });
    }
    panels.setQuests(list);
  }
  function rewardText(q) {
    const quest = content.quests[q];
    const parts = quest.items.map(([i, n]) => (n > 1 ? `${n} × ` : '') + itemName(i));
    for (const [sk, n] of quest.xp) parts.push(`${n} ${strings.skills[content.skills[sk].id]?.name || ''}`);
    return parts.length ? `${ui.reward}: ${parts.join(', ')}` : '';
  }
  function setQuest(q, st, n) {
    const before = quests.get(q);
    quests.set(q, [st, n]);
    const now = performance.now();
    if (st > content.quests[q].steps.length && (!before || before[0] <= content.quests[q].steps.length)) questDoneAt.set(q, now);
    const quiet = !joined || now - talkedAt < 1500; // the dialogue says it already
    if (!quiet && before && st > before[0]) {
      if (questDone(q)) { panels.note(`${ui.questDone}: ${questStrings(q).name}`); audio.play('recorded'); }
      else { panels.note(`${ui.stepDone}: ${questStrings(q).steps[before[0] - 1]?.goal || ''}`); audio.play('gate', { i: st }); }
    }
    refreshQuests();
  }
  // What a person says, from the code the host sent, and the answers you may give.
  function speak(m) {
    const [, who, what, q, s, line, node, ...opts] = m;
    if (what === DIALOG.END) { panels.closeDialog(); dialogWho = -1; return; }
    const e = view.ents.get(who);
    if (!e) return;
    const ns = npcStrings(e), kind = e.npc.kind, k = content.npcKinds[kind];
    const ds = strings.dialogue?.[k.id] || {};
    const qs = q >= 0 ? questStrings(q) : null;
    let text = '', goal = '';
    if (what === DIALOG.CHAT) {
      const lines = ns.chatter?.length ? ns.chatter : ['…'];
      text = lines[line % lines.length];
    } else if (what === DIALOG.NODE) {
      const nd = k.tree?.nodes[node];
      text = (nd && ds[nd.id]?.[nd.lines[line]?.id]) || '…';
    } else if (what === DIALOG.OFFER) {
      text = qs.offer;
      goal = `${ui.newQuest}: ${qs.name} · ${qs.steps[0]?.goal || ''}`;
      audio.play('open');
    } else if (what === DIALOG.ACCEPT) {
      text = qs.accepted || qs.steps[0]?.remind || '';
      goal = goalOf(q);
      audio.play('gate', { i: 0 });
    } else if (what === DIALOG.DECLINE) {
      text = qs.declined || '…';
    } else if (what === DIALOG.REMIND) {
      const step = content.quests[q].steps[s], ss = qs.steps[s] || {};
      const own = step.npc === kind || (step.type === STEP.KILL && content.quests[q].giver === kind);
      text = (own ? ss.remind : ss.nudge) || ss.remind || ss.nudge || '';
      goal = goalOf(q);
    } else if (what === DIALOG.STEP) {
      const next = qs.steps[s + 1] || {};
      text = qs.steps[s]?.done || (content.quests[q].steps[s + 1]?.npc === kind ? next.remind : next.nudge) || '';
      goal = `${ui.stepDone} · ${goalOf(q)}`;
      audio.play('gate', { i: s });
    } else if (what === DIALOG.DONE) {
      text = qs.done;
      goal = `${ui.questDone}: ${qs.name}. ${rewardText(q)}`;
      audio.play('recorded');
    }
    // the answers: to a quest offered, or those of the node the talk is at
    const answers = [];
    const pick = (i, said) => () => { talkedAt = performance.now(); panels.said(strings.you, said); send([C.CHOOSE, 0, who, i]); };
    if (node === -2) {
      answers.push({ text: qs.accept || ui.accept, pick: pick(0, qs.accept || ui.accept) });
      answers.push({ text: qs.decline || ui.decline, pick: pick(1, qs.decline || ui.decline) });
    } else if (node >= 0 && k.tree) {
      const nd = k.tree.nodes[node];
      for (const i of opts) {
        const o = nd.options[i];
        if (!o) continue;
        const said = ds[nd.id]?.ask?.[o.id] ?? ui[o.id] ?? o.id;
        answers.push({ text: said, pick: pick(i, said) });
      }
    }
    panels.dialog(e.name, text, goal, answers);
    panels.said(e.name, text);
    dialogWho = who;
  }

  // A number rising from whoever was struck.
  function pop(who, dmg, ow) {
    const e = who === you ? null : view.ents.get(who);
    const x = e ? e.rx : (me.m.x / UNIT), z = e ? e.ry : (me.m.y / UNIT);
    const tall = e ? (figs.get(who)?.tall ?? 2) : 2.15;
    const s = scene.toScreen(x, scene.groundY(x, z) + tall * 0.75, z);
    if (!s) return;
    const el = document.createElement('div');
    el.className = 'pop' + (dmg ? '' : ' miss') + (ow && dmg ? ' ow' : '');
    el.textContent = dmg ? String(dmg) : '·';
    el.style.left = s[0] + (Math.random() * 16 - 8) + 'px'; el.style.top = s[1] + 'px';
    $('labels').append(el);
    setTimeout(() => el.remove(), 900);
  }

  // The host's time, in ticks, as the news tells it: the least delayed of the last few.
  const samples = [];
  let base = null;
  function clock(hostTime) {
    const s = performance.now() - hostTime * tickMs;
    if (base !== null && Math.abs(s - base) > 3 * tickMs) samples.length = 0;
    samples.push(s);
    if (samples.length > 8) samples.shift();
    base = Math.min(...samples);
  }
  const hostNow = () => (base === null ? 0 : (performance.now() - base) / tickMs);

  function removeThing(id) {
    const t = things.get(id);
    if (t) { scene.removeThing(t.mesh); things.delete(id); }
  }

  function on(m) {
    switch (m[0]) {
      case S.WELCOME:
        if (m[1] !== PROTOCOL) { panels.trouble('This page and the game it reached are different versions. Reload the page.', true); return; }
        tickMs = m[4]; you = m[5];
        me = createMe(content, tickMs, send);
        myFig = scene.figure(true);
        clock(m[3]);
        break;
      case S.TICK: clock(m[1] + 1); break;
      case S.ENTER: {
        const [, who, , x, y, , , fx, fy, name] = m;
        if (who === you) { if (!me.known) { me.place(x, y, false); myFace = Math.atan2(fx, fy); } }
        else view.enter(who, x, y, fx, fy, name);
        break;
      }
      case S.LEAVE: if (m[1] !== you) view.leave(m[1]); break;
      case S.MOVE: if (m[1] !== you) view.move(m[1], m[2], m[5], m[6], m[7], m[8], m[9], m[10], m[11]); break;
      case S.FIX: me.place(m[1], m[2], true); break;
      case S.ACT: {
        if (m[1] === you) myAct = m[2] ? { act: m[2], target: m[3] } : null;
        else { const e = view.ents.get(m[1]); if (e) { e.act = m[2]; e.target = m[3]; } }
        break;
      }
      case S.NPC: {
        const [, who, kind, x, y, fx, fy, hp, state] = m;
        const id = content.npcKinds[kind].id;
        const e = view.enter(who, x, y, fx, fy, strings.npcs?.[id]?.name || id, { kind, hp, state });
        if (state !== NPC.FIGHT) e.foe = null;
        break;
      }
      case S.HIT: {
        const [, from, to, dmg, left] = m;
        const t = view.ents.get(to);
        if (t) { if (t.npc) t.npc.hp = left; else t.hp = left; t.hurtAt = performance.now(); }
        const a = view.ents.get(from);
        if (a?.npc) { a.foe = to; a.npc.state = NPC.FIGHT; }
        const mineToo = from === you || to === you;
        pop(to, dmg, to === you);
        if (dmg) audio.play('hit', { gain: mineToo ? 1 : 0.4, low: to === you });
        else if (mineToo) audio.play('miss');
        break;
      }
      case S.DOWN: {
        if (m[1] >= NPC_BASE) { view.down(m[1], performance.now()); audio.play('fell'); }
        if (myAct?.act === ACT.FIGHT && myAct.target === m[1]) myAct = null;
        break;
      }
      case S.HP: panels.setHp(m[1], m[2]); break;
      case S.QUEST: setQuest(m[1], m[2], m[3]); break;
      case S.DIALOG: speak(m); break;
      case S.BARK: {
        const [, who, line, set, ex] = m;
        const e = view.ents.get(who);
        if (!e) break;
        let text = '';
        if (set === BARK.EXCHANGE) text = strings.exchanges?.[content.exchanges[ex]?.id]?.[line] || '';
        else {
          const lines = set === BARK.GREET ? npcStrings(e).greets : npcStrings(e).barks;
          if (lines?.length) text = lines[line % lines.length];
        }
        if (!text) break;
        e.said = text; e.saidAt = performance.now();
        // a word to you, or people talking near you, goes in the log too
        if (set !== BARK.SELF && me?.known && Math.hypot(e.rx * UNIT - me.m.x, e.ry * UNIT - me.m.y) < 10 * UNIT) panels.said(e.name, text);
        break;
      }
      case S.NODE: nodeUntil.set(m[1], m[2]); break;
      case S.GROUND: {
        const [, id, , x, y, , item] = m;
        removeThing(id);
        things.set(id, { mesh: scene.thing(content.items[item].id, x / UNIT, y / UNIT), x, y, item });
        break;
      }
      case S.GROUND_GONE: removeThing(m[1]); break;
      case S.PACK: panels.setPack(m[1], m[2], m[3]); refreshQuests(); break;
      case S.XP: if (xpSeen.has(m[1]) && m[2] > xpSeen.get(m[1])) audio.play('gate', { i: m[2] });
        xpSeen.set(m[1], m[2]); panels.setXp(m[1], m[2]); break;
      case S.SAID: {
        const e = m[1] === you ? mine : view.ents.get(m[1]);
        panels.said(m[1] === you ? strings.you : e?.name || '?', m[2]);
        if (e) { e.said = m[2]; e.saidAt = performance.now(); }
        break;
      }
      case S.NOTE: panels.note(strings.notes[m[1]] || ''); break;
      default:
    }
  }

  link = connect({ lag: Number(params.get('lag')) || 0 });
  link.onControl((d) => {
    if (d.t === 'trouble') panels.trouble(d.why, d.fatal);
    else if (d.t === 'imported') location.reload();
    else if (d.t === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([d.text], { type: 'text/plain' }));
      a.download = 'seeker-mmorpg-save.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });
  link.onNews((text) => { if (!dead) { for (const m of JSON.parse(text)) on(m); if (you >= 0) joined = true; } });
  $('export').onclick = () => link.control({ t: 'export' });
  $('import').onclick = () => $('file').click();
  $('file').onchange = async () => { const f = $('file').files[0]; if (f) link.control({ t: 'import', text: await f.text() }); $('file').value = ''; };
  const saveNow = () => link.control({ t: 'save' });
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  // ---------------------------------------------------------------- using things
  const mid = (t) => t * UNIT + UNIT / 2;
  const nodeName = (n) => strings.nodes[content.nodeKinds[map.nodes.kind[n]].id]?.name || '';
  const itemName = (i) => strings.items[content.items[i].id]?.name || '';

  // The nearest thing within reach: a node with something on it, something on the ground, or
  // someone to talk to or fight.
  function nearest() {
    const reach = content.rules.reach, x = me.m.x, y = me.m.y;
    let best = null, bd = Infinity;
    for (const e of view.ents.values()) {
      const k = kindOfEnt(e);
      if (!k || e.downAt || (!k.talk && !k.hp)) continue;
      const ex = e.rx * UNIT, ey = e.ry * UNIT, d = dist(x, y, ex, ey);
      if (d <= (k.talk ? content.rules.talkReach : reach) && d < bd) { bd = d; best = { npc: e.who, x: ex, y: ey, talk: k.talk, name: e.name }; }
    }
    for (const [id, t] of things) { const d = dist(x, y, t.x, t.y); if (d <= reach && d < bd) { bd = d; best = { thing: id, x: t.x, y: t.y, item: t.item }; } }
    const tx = x >> SHIFT, ty = y >> SHIFT;
    for (let b = ty - 2; b <= ty + 2; b++) for (let a = tx - 2; a <= tx + 2; a++) {
      if (a < 0 || b < 0 || a >= map.w || b >= map.h) continue;
      const n = map.nodeAt[b * map.w + a];
      if (n < 0 || nodeUntil.has(n)) continue;
      const d = dist(x, y, mid(a), mid(b));
      if (d <= reach && d < bd) { bd = d; best = { node: n, x: mid(a), y: mid(b) }; }
    }
    return best;
  }
  function use(t) {
    if (!t || !me?.known) return;
    if (t.npc !== undefined && t.talk) { talkedAt = performance.now(); send([C.TALK, 0, t.npc]); return; }
    me.stop(performance.now());
    if (t.npc !== undefined) { waitRelease = input.held(); send([C.ATTACK, 0, t.npc]); return; }
    waitRelease = input.held();
    if (t.node !== undefined) send([C.USE, 0, 0, map.nodes.x[t.node], map.nodes.y[t.node], 0]);
    else send([C.TAKE, 0, t.thing]);
  }
  input.onUse = () => use(nearest());
  $('hint').onclick = () => use(nearest());
  input.onChat = () => panels.focusSay();
  input.onKey = (code) => {
    if (code === 'Escape') panels.closeDialog();
    else if (/^(Digit|Numpad)[1-9]$/.test(code)) panels.answer(Number(code.slice(-1)));
  };
  // A click on a shrub or a thing on the ground: use it if it is within reach.
  input.onClick = (px, py) => {
    if (!me?.known) return;
    let best = null, bd = 46;
    const consider = (t, x, z) => {
      const s = scene.toScreen(x, scene.groundY(x, z) + 0.35, z);
      if (!s) return;
      const d = Math.hypot(s[0] - px, s[1] - py);
      if (d < bd) { bd = d; best = t; }
    };
    for (const [id, t] of things) consider({ thing: id, x: t.x, y: t.y }, t.x / UNIT, t.y / UNIT);
    for (const e of view.ents.values()) {
      const k = kindOfEnt(e);
      if (!k || e.downAt || (!k.talk && !k.hp)) continue;
      const s = scene.toScreen(e.rx, scene.groundY(e.rx, e.ry) + (figs.get(e.who)?.tall ?? 1) * 0.5, e.ry);
      if (s && Math.hypot(s[0] - px, s[1] - py) < bd + 14) { bd = Math.hypot(s[0] - px, s[1] - py) - 14; best = { npc: e.who, x: e.rx * UNIT, y: e.ry * UNIT, talk: k.talk, name: e.name }; }
    }
    const tx = me.m.x >> SHIFT, ty = me.m.y >> SHIFT;
    for (let n = 0; n < map.nodes.x.length; n++) {
      const a = map.nodes.x[n], b = map.nodes.y[n];
      if (Math.abs(a - tx) > 14 || Math.abs(b - ty) > 14 || nodeUntil.has(n)) continue;
      consider({ node: n, x: mid(a), y: mid(b) }, a + 0.5, b + 0.5);
    }
    if (!best) return;
    if (dist(me.m.x, me.m.y, best.x, best.y) > (best.talk ? content.rules.talkReach : content.rules.reach)) panels.note(ui.tooFar);
    else use(best);
  };

  function label(who, e, x, z, now, tall = 2.15) {
    let el = labels.get(who);
    const talking = e.said && now - e.saidAt < 6000;
    const k = kindOfEnt(e);
    // a creature's health shows while it is hurt or fighting
    const bar = k && k.hp && !e.downAt && (e.npc.hp < k.hp || e.npc.state === NPC.FIGHT) ? Math.round((e.npc.hp / k.hp) * 100) : -1;
    const mark = k?.talk ? questMark(e.npc.kind) : '';
    const near = !k || k.talk || bar >= 0 || Math.hypot(x - me.m.x / UNIT, z - me.m.y / UNIT) < 14;
    const s = ((who !== you && near) || talking) && !e.downAt ? scene.toScreen(x, scene.groundY(x, z) + tall, z) : null;
    if (!s) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); $('labels').append(el); labels.set(who, el); }
    const text = (who === you ? '' : e.name) + '\u0000' + (talking ? e.said : '') + '\u0000' + mark + '\u0000' + bar;
    if (el.dataset.t !== text) {
      el.dataset.t = text;
      el.className = !k ? '' : k.talk ? 'npc' : k.hit ? 'foe' : 'beast';
      el.textContent = '';
      if (mark) { const i = document.createElement('i'); i.textContent = mark; if (mark === '?') i.className = 'turn'; el.append(i); }
      el.append(who === you ? '' : e.name);
      if (bar >= 0) { const b = document.createElement('s'); const u = document.createElement('u'); u.style.width = bar + '%'; b.append(u); el.append(b); }
      if (talking) { const q = document.createElement('q'); q.textContent = e.said; el.append(q); }
    }
    el.hidden = false;
    el.style.left = s[0] + 'px'; el.style.top = s[1] + 'px';
  }

  // ---------------------------------------------------------------- every frame
  let last = performance.now(), frames = 0, helped = false;
  function frame(now) {
    if (dead) return;
    requestAnimationFrame(frame);
    const dt = Math.min(100, now - last);
    last = now;
    if (!me?.known) return;

    if (waitRelease && !input.held()) waitRelease = false;
    const [wx, wy] = waitRelease ? [0, 0] : input.want();
    if (wx || wy) { myAct = null; if (!helped) { helped = true; setTimeout(() => $('help').classList.add('gone'), 4000); } }
    const bx = me.m.x, by = me.m.y;
    me.update(dt, wx, wy, now);
    const [ox, oy] = me.offset();
    const px = (me.m.x + ox) / UNIT, pz = (me.m.y + oy) / UNIT;
    if (myAct?.act === ACT.GATHER) myFace = Math.atan2(map.nodes.x[myAct.target] + 0.5 - px, map.nodes.y[myAct.target] + 0.5 - pz);
    else if (myAct?.act === ACT.FIGHT && view.ents.get(myAct.target)) { const t = view.ents.get(myAct.target); myFace = Math.atan2(t.rx - px, t.ry - pz); }
    else if (me.moving) myFace = Math.atan2(me.m.hx, me.m.hy);
    const first = scene.aim(px, pz, input.yaw, input.pitch, input.dist, dt);
    myFig.g.visible = !first;
    scene.pose(myFig, px, pz, myFace, Math.hypot(me.m.x - bx, me.m.y - by) / UNIT, myAct !== null, now, dt);
    if (myFig.stepped) audio.foley.step({ gain: 0.7 });
    label(you, mine, px, pz, now);

    view.update(hostNow() - 1, dt, now);
    const posOf = (who) => (who === you ? [px, pz] : view.ents.has(who) ? [view.ents.get(who).rx, view.ents.get(who).ry] : null);
    for (const e of view.ents.values()) {
      let f = figs.get(e.who);
      if (!f) {
        const look = kindOfEnt(e)?.look;
        f = e.npc ? (scene.isCritter(look) ? scene.critter(look) : scene.figure(false, look)) : scene.figure(false);
        f.face = Math.atan2(e.m.fx, e.m.fy); f.turn = f.face; figs.set(e.who, f);
      }
      const sp = Math.hypot(e.vx, e.vy);
      const foe = e.npc ? (e.npc.state === NPC.FIGHT && e.foe != null ? posOf(e.foe) : null) : e.act === ACT.FIGHT ? posOf(e.target) : null;
      if (foe) f.face = Math.atan2(foe[0] - e.rx, foe[1] - e.ry);
      else if (e.act === ACT.GATHER) f.face = Math.atan2(map.nodes.x[e.target] + 0.5 - e.rx, map.nodes.y[e.target] + 0.5 - e.ry);
      else if (sp > 0.002) f.face = Math.atan2(e.vx, e.vy);
      const acting = e.npc ? !!foe && sp < 0.004 : !!e.act;
      scene.pose(f, e.rx, e.ry, f.face, sp, acting, now, dt);
      if (e.downAt) scene.fall(f, (now - e.downAt) / 1000);
      label(e.who, e, e.rx, e.ry, now, f.tall);
    }
    if (panels.dialogOpen && dialogWho >= 0) {
      const e = view.ents.get(dialogWho);
      if (!e || Math.hypot(e.rx - px, e.ry - pz) * UNIT > content.rules.talkReach * 1.6) { panels.closeDialog(); dialogWho = -1; }
    }
    if (frames % 120 === 0) refreshQuests();
    for (const [who, f] of figs) if (!view.ents.has(who)) { scene.drop(f); figs.delete(who); labels.get(who)?.remove(); labels.delete(who); }

    const t = hostNow();
    for (const [n, until] of nodeUntil) { const ready = t >= until; scene.setNode(n, ready); if (ready) nodeUntil.delete(n); }

    const target = myAct === null ? nearest() : null;
    if (target) scene.mark(target.x / UNIT, target.y / UNIT, target.npc !== undefined ? 0.45 : target.node !== undefined ? 0.6 : 0.3); else scene.mark(null);
    const hintFor = (t) => (t.npc !== undefined ? `E · ${t.talk ? ui.talkTo : ui.attack} ${t.name}` : t.node !== undefined ? `E · ${ui.pick} ${nodeName(t.node)}` : `E · ${ui.take} ${itemName(t.item)}`);
    panels.hint(myAct ? (myAct.act === ACT.FIGHT ? ui.fighting : ui.picking) : target ? hintFor(target) : '');

    const meshes = [];
    for (const g of things.values()) meshes.push(g.mesh);
    scene.render(now, meshes);
    if (frames++ % 6 === 0) panels.drawMini(px, pz, input.yaw, view.ents.values());
  }
  requestAnimationFrame(frame);

  if (params.has('debug')) window.game = { content, view, scene, input, audio, get me() { return me; }, hostNow, things, nodeUntil, send };
}

boot().catch((e) => {
  console.error(e);
  $('troubleText').textContent = 'The game could not start: ' + (e?.message || e);
  $('troubleClose').hidden = true;
  $('trouble').hidden = false;
});
