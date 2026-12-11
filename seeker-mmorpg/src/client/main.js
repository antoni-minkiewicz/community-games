// Starts everything: the content, the host (through link.js), the picture, the keys, the
// interface. It turns the host's news into what is on the screen, and each frame moves your
// own character, places the others, and draws.

import { loadContent } from '../load-content.js';
import { C, S, PROTOCOL } from '../protocol.js';
import { UNIT, SHIFT, dist } from '../sim/motion.js';
import { connect } from './link.js';
import { createScene } from './gfx/scene.js';
import { createInput } from './input.js';
import { createPanels } from './panels.js';
import { createMe } from './me.js';
import { createView } from './view.js';
import { createMenu, loadSettings } from './menu.js';
import { createFront } from './front.js';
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
  const [content, classes, looks] = await Promise.all([loadContent(read), read('classes.json').then((t) => JSON.parse(t).classes), read('looks.json').then(JSON.parse)]);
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
  const wake = () => { audio.unlock(); audio.mood.title = front?.on ? 1 : 0; audio.mood.fog = 1; audio.mood.night = 0.6; };
  let front = null;
  window.addEventListener('keydown', wake);
  window.addEventListener('pointerdown', wake);
  let seq = 0;
  const send = (m) => { m[1] = ++seq; link.send(m); };
  panels = createPanels(content, {
    onDrop: (slot) => send([C.DROP, 0, slot]),
    onSay: (text) => send([C.SAY, 0, text]),
  });
  for (const [id, key] of [['packTitle', 'backpack'], ['packToggle', 'backpack'], ['drop', 'drop'], ['troubleClose', 'close'], ['jump', 'jump']]) $(id).textContent = ui[key];
  $('say').placeholder = ui.talk;
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch) $('help').textContent = ui.helpTouch;
  else panels.keys($('help'), ui.keys);
  $('troubleClose').onclick = () => { $('trouble').hidden = true; };

  // ---------------------------------------------------------------- the menu and its settings
  const settings = loadSettings();
  const applySettings = (st) => {
    scene.settings({ pixels: st.pixels, hud: st.hud, cap: st.cap, fov: st.fov });
    $('world').style.filter = st.bright === 1 ? '' : `brightness(${st.bright})`;
    document.body.classList.toggle('nohud', !st.hudOn);
    $('fps').hidden = !st.fps;
    input.look = st.look;
    Object.assign(audio.vol, { master: st.master, music: st.music, sfx: st.sfx, ambience: st.ambience });
    audio.applyVolumes();
  };
  applySettings(settings);
  const menu = createMenu({
    s: settings, apply: applySettings, audio, input, touch,
    atTitle: () => !!front?.on,
    save: { export: () => link.control({ t: 'export' }) },
    toTitle: () => { $('trouble').hidden = true; link.control({ t: 'menu' }); },
  });
  if (touch) $('menuBtn').textContent = ui.menu;
  else panels.keys($('menuBtn'), [['Esc', ui.menu]]);
  $('menuBtn').onclick = () => menu.toggle();

  // ---------------------------------------------------------------- what the page knows
  let you = -1, tickMs = 250, me = null, myFig = null, myFace = 0, myAct = null, waitRelease = false;
  const view = createView(content);
  const figs = new Map(); // who -> figure
  const labels = new Map(); // who -> element
  const things = new Map(); // id on the ground -> { mesh, x, y, item }
  const nodeUntil = new Map(); // node -> the tick it is ready again
  const mine = { said: '', saidAt: 0 };
  const xpSeen = new Map(); // skill -> total, to hear a gain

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
        myFig = scene.figure(true, playing?.look);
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
        if (m[1] === you) myAct = m[2] ? m[3] : null;
        else { const e = view.ents.get(m[1]); if (e) { e.act = m[2]; e.target = m[3]; } }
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
      case S.PACK: panels.setPack(m[1], m[2], m[3]); break;
      case S.XP: if (xpSeen.has(m[1]) && m[2] > xpSeen.get(m[1])) audio.play('gate', { i: m[2] });
        xpSeen.set(m[1], m[2]); panels.setXp(m[1], m[2]); break;
      case S.JUMPED: { const f = m[1] === you ? null : figs.get(m[1]); if (f) scene.hop(f, performance.now()); break; }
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
  // Questions to the worker answered in turn: the roster, a character made, back at the menu.
  const waiting = [];
  const ask = (msg) => new Promise((ok) => { waiting.push(ok); link.control(msg); });
  let playing = null; // the character being played
  link.onControl((d) => {
    if (d.t === 'playing') {
      playing = d.entry;
      front.hide();
      input.pause(false);
      audio.mood.title = 0;
      $('modeLine').hidden = playing.mode !== 'test';
      $('modeLine').textContent = playing.mode === 'test' ? `Test · roll ${playing.roll}` : '';
    } else if (d.t === 'atMenu') {
      // a clean page for the next character, without the address's way past the menu
      const q = new URLSearchParams(location.search);
      for (const k of ['story', 'test', 'class', 'level']) q.delete(k);
      location.replace(location.pathname + (q.size ? '?' + q : ''));
    }
    else if (d.t === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([d.text], { type: 'text/plain' }));
      a.download = d.file || 'seeker-save.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (waiting.length && ['list', 'created', 'trouble'].includes(d.t)) waiting.shift()(d);
    else if (d.t === 'trouble') { if (front.on && !d.fatal) front.trouble(d.why); else panels.trouble(d.why, d.fatal); }
  });
  // A file chosen for import goes to Story or to Test; the answer is the worker's.
  let fileInto = null;
  const importFile = (into) => new Promise((ok) => {
    fileInto = { into, ok };
    $('file').click();
  });
  front = createFront({
    scene, audio, touch, ask,
    start: [content.rules.start[0] + 2.2, content.rules.start[1] + 1.4], // beside the fire, not in it
    data: { classes, looks },
    hooks: {
      play: (c) => link.control({ t: 'play', id: c.id }),
      settings: () => menu.show(),
      blocked: () => menu.open,
      exportChar: (id) => link.control({ t: 'export', id }),
      importFile,
    },
  });
  link.onNews((text) => { if (!dead) for (const m of JSON.parse(text)) on(m); });
  $('file').onchange = async () => {
    const f = $('file').files[0], w = fileInto;
    $('file').value = ''; fileInto = null;
    if (f && w) w.ok(await ask({ t: 'import', text: await f.text(), into: w.into }));
  };
  const saveNow = () => link.control({ t: 'save' });
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  // ---------------------------------------------------------------- using things
  const mid = (t) => t * UNIT + UNIT / 2;
  const nodeName = (n) => strings.nodes[content.nodeKinds[map.nodes.kind[n]].id]?.name || '';
  const itemName = (i) => strings.items[content.items[i].id]?.name || '';

  // The nearest thing within reach: a node with something on it, or something on the ground.
  function nearest() {
    const reach = content.rules.reach, x = me.m.x, y = me.m.y;
    let best = null, bd = Infinity;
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
    me.stop(performance.now());
    waitRelease = input.held();
    if (t.node !== undefined) send([C.USE, 0, 0, map.nodes.x[t.node], map.nodes.y[t.node], 0]);
    else send([C.TAKE, 0, t.thing]);
  }
  input.onUse = () => use(nearest());
  // A hop: yours at once, and the host tells those nearby. It changes nothing in the game.
  const jump = () => {
    if (!me?.known || scene.hopHeight(myFig, performance.now()) > 0) return;
    scene.hop(myFig, performance.now());
    audio.foley.step({ gain: 0.5 });
    send([C.JUMP, 0]);
  };
  input.onJump = jump;
  $('jump').onclick = jump;
  $('hint').onclick = () => use(nearest());
  input.onChat = () => panels.focusSay();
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
    const tx = me.m.x >> SHIFT, ty = me.m.y >> SHIFT;
    for (let n = 0; n < map.nodes.x.length; n++) {
      const a = map.nodes.x[n], b = map.nodes.y[n];
      if (Math.abs(a - tx) > 14 || Math.abs(b - ty) > 14 || nodeUntil.has(n)) continue;
      consider({ node: n, x: mid(a), y: mid(b) }, a + 0.5, b + 0.5);
    }
    if (!best) return;
    if (dist(me.m.x, me.m.y, best.x, best.y) > content.rules.reach) panels.note(ui.tooFar);
    else use(best);
  };

  function label(who, e, x, z, now) {
    let el = labels.get(who);
    const talking = e.said && now - e.saidAt < 6000;
    const s = (who !== you || talking) ? scene.toScreen(x, scene.groundY(x, z) + 2.15, z) : null;
    if (!s) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); $('labels').append(el); labels.set(who, el); }
    const text = (who === you ? '' : e.name) + '\u0000' + (talking ? e.said : '');
    if (el.dataset.t !== text) {
      el.dataset.t = text;
      el.textContent = who === you ? '' : e.name;
      if (talking) { const q = document.createElement('q'); q.textContent = e.said; el.append(q); }
    }
    el.hidden = false;
    el.style.left = s[0] + 'px'; el.style.top = s[1] + 'px';
  }

  // ---------------------------------------------------------------- every frame
  let last = performance.now(), frames = 0, helped = false;
  let fpsAt = last, fpsN = 0;
  function frame(now) {
    if (dead) return;
    requestAnimationFrame(frame);
    // a frame-rate limit: skip this frame if it comes too soon (a little early is let through,
    // as screens' frames do not land exactly)
    if (settings.cap && now - last < 1000 / settings.cap - 2) return;
    const dt = Math.min(100, now - last);
    last = now;
    fpsN++;
    if (now - fpsAt >= 500) { if (settings.fps) $('fps').textContent = `${Math.round((fpsN * 1000) / (now - fpsAt))} fps`; fpsAt = now; fpsN = 0; }
    if (front.on) { input.pause(true); front.frame(now, dt); scene.render(now, []); return; }
    if (!me?.known) return;

    if (waitRelease && !input.held()) waitRelease = false;
    const [wx, wy] = waitRelease ? [0, 0] : input.want();
    if (wx || wy) { myAct = null; if (!helped) { helped = true; setTimeout(() => $('help').classList.add('gone'), 4000); } }
    const bx = me.m.x, by = me.m.y;
    me.update(dt, wx, wy, now);
    const [ox, oy] = me.offset();
    const px = (me.m.x + ox) / UNIT, pz = (me.m.y + oy) / UNIT;
    if (myAct !== null) myFace = Math.atan2(map.nodes.x[myAct] + 0.5 - px, map.nodes.y[myAct] + 0.5 - pz);
    else if (me.moving) myFace = Math.atan2(me.m.hx, me.m.hy);
    const first = scene.aim(px, pz, input.yaw, input.pitch, input.dist, dt, scene.hopHeight(myFig, now));
    myFig.g.visible = !first;
    scene.pose(myFig, px, pz, myFace, Math.hypot(me.m.x - bx, me.m.y - by) / UNIT, myAct !== null, now, dt);
    if (myFig.stepped) audio.foley.step({ gain: 0.7 });
    if (myFig.landed) audio.foley.step({ gain: 1 });
    label(you, mine, px, pz, now);

    view.update(hostNow() - 1, dt);
    for (const e of view.ents.values()) {
      let f = figs.get(e.who);
      if (!f) { f = scene.figure(false); f.face = Math.atan2(e.m.fx, e.m.fy); f.turn = f.face; figs.set(e.who, f); }
      const sp = Math.hypot(e.vx, e.vy);
      if (e.act) f.face = Math.atan2(map.nodes.x[e.target] + 0.5 - e.rx, map.nodes.y[e.target] + 0.5 - e.ry);
      else if (sp > 0.002) f.face = Math.atan2(e.vx, e.vy);
      scene.pose(f, e.rx, e.ry, f.face, sp, !!e.act, now, dt);
      label(e.who, e, e.rx, e.ry, now);
    }
    for (const [who, f] of figs) if (!view.ents.has(who)) { scene.drop(f); figs.delete(who); labels.get(who)?.remove(); labels.delete(who); }

    const t = hostNow();
    for (const [n, until] of nodeUntil) { const ready = t >= until; scene.setNode(n, ready); if (ready) nodeUntil.delete(n); }

    const target = myAct === null ? nearest() : null;
    if (target) scene.mark(target.x / UNIT, target.y / UNIT, target.node !== undefined ? 0.6 : 0.3); else scene.mark(null);
    panels.hint(myAct !== null ? ui.picking : target ? (target.node !== undefined ? `${ui.pick} ${nodeName(target.node)}` : `${ui.take} ${itemName(target.item)}`) : '', myAct === null && !touch ? 'E' : '');

    const meshes = [];
    for (const g of things.values()) meshes.push(g.mesh);
    scene.render(now, meshes);
    if (frames++ % 6 === 0) panels.drawMini(px, pz, input.yaw, view.ents.values());
  }
  requestAnimationFrame(frame);
  await front.show(params);

  if (params.has('debug')) window.game = { content, view, scene, input, audio, menu, settings, front, ask, get me() { return me; }, hostNow, things, nodeUntil, send };
}

boot().catch((e) => {
  console.error(e);
  $('troubleText').textContent = 'The game could not start: ' + (e?.message || e);
  $('troubleClose').hidden = true;
  $('trouble').hidden = false;
});
