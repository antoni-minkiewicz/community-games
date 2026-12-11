// Ships on the page: everyone's landed ships, and yours from the inside. The rules keep what
// a ship is (built, upgraded, worn, where it stands, who is aboard: sim/systems/ship.js); the
// page flies it, as Low Pass does: the ship keeps its own height over the treetops, the
// pilot steers left and right, boosts with W, and asks it higher or lower with Space and
// Shift. Inside, one walks about the cabin in the first person; the seat takes the controls.
//
// Flown low it can touch the trees: a brush scrapes the hull (it wears), and flying into
// a hillside or the forest's edge, or touching the trees with the hull worn out (a worn-out
// hull cannot hold its height, so it sinks into them), brings it down: the screen goes dark
// and the ship lies on the nearest open ground, its hull worn out, its pilot in the cabin.
//
// Modes: foot (not aboard), cabin (walking inside, landed or flying), seat (at the controls),
// up and down (taking off and landing: short, nothing to do but watch), crash (coming down).

import * as THREE from 'three';
import { C, SHIP_DO, SHIP_STATE } from '../protocol.js';
import { UNIT, dist } from '../sim/motion.js';
import { canLand, crashSite, rampFoot, TICKS_PER_MINUTE } from '../sim/systems/ship.js';
import { Ship } from './gfx/ship/ship.js';
import { Interior } from './gfx/ship/interior.js';
import { shipById } from './gfx/ship/designs.js';
import { createShipPreview } from './gfx/ship/preview.js';
import { damp, clamp, smoothstep, angleDelta } from './gfx/ship/math.js';

const EYE = 1.58; // eye height inside, meters
const UP_S = 3.2, DOWN_S = 4.2; // taking off, landing (seconds)
const WALK = 2.6, RUN = 4.4; // m/s inside
const WALL = 4; // meters into the trees in one moment: not a brush but a hillside, and down it comes
const GRAZE = 0.35; // meters into the trees that only brush the leaves: a bump, no harm
const SCRAPE_GAP = 1.2; // seconds between two scrapes counted
const CRASH_S = 2.2; // coming down, before the dark

export function createFleet({ scene, content, send, input, panels, strings, audio, hostNow, me, onMode }) {
  const M = scene.M, sh = content.ships, ui = strings.ui;
  const ships = new Map(); // who -> { ship, design, x, y, fx, fy, state }
  const mine = { owned: 0, design: -1, wear: 0, ups: [0, 0, 0], flewAt: 0, aboard: 0, known: false };
  let you = -1, mode = 'foot', cam = 'eyes', interior = null, anim = null, warned = 0;
  let flyOnBoard = false; // the title's Fly: once aboard, straight up and into the seat
  let shake = 0, scraped = 0; // the camera's shake (meters); when the hull last scraped (seconds)
  const veil = document.getElementById('veil');
  const fp = { x: 0, z: 0 };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3();
  const designOf = (i) => shipById(Object.keys(content.raw.ships.designs)[i]);
  const states = new Map(); // who -> the state of their ship, as last told
  const name = (i) => strings.ships?.[Object.keys(content.raw.ships.designs)[i]]?.name || '';
  const say = (t) => panels.note(t);

  // ---------------------------------------------------------------- the ships, from the news
  function headingOf(fx, fy) { return Math.atan2(fx, fy); }
  function standAt(e) {
    const tx = e.x / UNIT, tz = e.y / UNIT;
    e.ship.setDesign(designOf(e.design));
    e.ship.stand(tx * M, tz * M, headingOf(e.fx, e.fy), scene.groundY(tx, tz));
    e.ship.setGear(1);
    e.ship.setRamp(e.state === SHIP_STATE.LANDED ? 1 : 0.0);
  }
  function onShip(m) {
    const [, who, design, x, y, fx, fy, state] = m;
    states.set(who, state);
    let e = ships.get(who);
    if (who === you && (mode === 'seat' || mode === 'up' || mode === 'down' || mode === 'crash' || (mode === 'cabin' && mine.aboard === SHIP_STATE.FLYING))) {
      // ours, in the air: the page has it
      if (e) Object.assign(e, { design, x, y, fx, fy, state });
      return;
    }
    if (state === SHIP_STATE.NONE || (state === SHIP_STATE.FLYING && who !== you)) {
      if (e && who !== you) { e.ship.dispose(); ships.delete(who); }
      return;
    }
    if (!e) { e = { ship: new Ship(scene.three, designOf(design)) }; ships.set(who, e); }
    Object.assign(e, { design, x, y, fx, fy, state });
    standAt(e);
    if (who === you) refreshInterior();
  }

  function onHangar(m) {
    const [, owned, design, wear, e, w, h, flewAt, aboard] = m;
    const was = mine.aboard, first = !mine.known;
    Object.assign(mine, { owned, design, wear, ups: [e, w, h], flewAt, aboard, known: true });
    refreshInterior();
    hangarUi?.refresh();
    if (first) { if (aboard) board(); return; }
    if (!was && aboard === SHIP_STATE.ABOARD) board();
    else if (was === SHIP_STATE.ABOARD && !aboard) leave();
    else if (was === SHIP_STATE.ABOARD && aboard === SHIP_STATE.FLYING) takeOff();
    else if (was === SHIP_STATE.FLYING && aboard === SHIP_STATE.ABOARD) landed();
  }

  // ---------------------------------------------------------------- yours
  const own = () => ships.get(you);
  function refreshInterior() {
    const e = own();
    if (!e || mine.design < 0) return;
    e.ship.setDesign(designOf(mine.design));
    if (!interior) interior = new Interior(e.ship);
    else interior.setDesign(e.ship.design);
    e.ship.setWear(mine.wear / sh.most);
    interior.drawScreen(name(mine.design), 1 - wearNow() / sh.most, mine.ups, mine.aboard === SHIP_STATE.FLYING);
  }
  function wearNow() {
    if (mine.aboard !== SHIP_STATE.FLYING || !mine.flewAt) return mine.wear;
    const add = (((hostNow() - mine.flewAt) * 100) / TICKS_PER_MINUTE) * sh.perMinute / (100 + sh.hullEases * mine.ups[2]);
    return Math.min(sh.most, mine.wear + Math.max(0, add));
  }
  // how it flies: the design's numbers, the upgrades, and a hull worn out
  function flying() {
    const d = content.raw.ships.designs[Object.keys(content.raw.ships.designs)[mine.design]];
    const failing = wearNow() >= sh.most, worn = failing ? 0.5 : 1;
    // high: how far over its usual height it may climb (a first ship keeps low)
    return { speed: d.speed * (1 + 0.12 * mine.ups[0]) * worn, boost: d.boost * (1 + 0.1 * mine.ups[0]) * worn, turn: d.turn * (1 + 0.15 * mine.ups[1]), high: d.high ?? 70, failing };
  }

  function setMode(m) {
    mode = m;
    input.fp = m !== 'foot';
    onMode?.(m);
  }
  function board() {
    if (!own()) return;
    setMode('cabin');
    fp.x = interior.entry.x; fp.z = interior.entry.z;
    input.yaw = Math.PI / 2 + 0.6; input.pitch = 0.05;
    own().ship.setRamp(0);
    audio.play('door');
    if (flyOnBoard) { flyOnBoard = false; send([C.SHIP, 0, SHIP_DO.TAKEOFF]); }
  }
  function leave() {
    setMode('foot');
    scene.onFoot();
    const e = own();
    if (e) { e.state = SHIP_STATE.LANDED; e.ship.setRamp(1); input.yaw = e.ship.heading + Math.PI / 2; }
    input.pitch = 0.3;
    audio.play('door');
  }
  function takeOff() {
    const e = own();
    if (!e) return;
    anim = { t: 0, y0: e.ship.y };
    e.ship.lift = Math.min(10, flying().high);
    setMode('up');
    audio.play('ascend');
    say(ui.shipUp);
  }
  function landed() {
    const crashed = anim?.crash;
    anim = null; // down and done: the chase camera lets go, and the cabin is drawn again
    const e = own();
    if (e) { e.ship.setRamp(0); e.ship.setGear(1); }
    setMode('cabin');
    fp.x = interior.stand.x; fp.z = interior.stand.z; input.yaw = 0; input.pitch = 0.1;
    if (crashed) { veil?.classList.remove('on'); shake = 0.25; say(ui.crashed); audio.play('fell'); }
    else audio.play('touchdown');
  }

  // Into the trees: a brush scrapes the hull; a hillside, or a hull already gone, brings it down.
  function touched(depth, s, time) {
    const strike = Math.round(15 + s.speed * 1.2 + depth * 25);
    if (depth > WALL || flying().failing || wearNow() + strike >= sh.most) { crash(s); return; }
    shake = Math.max(shake, 0.05 + depth * 0.1);
    if (depth < GRAZE || time - scraped < SCRAPE_GAP) return;
    scraped = time;
    send([C.SHIP, 0, SHIP_DO.STRIKE, strike]);
    audio.play('hit', { gain: 1.4, low: true });
    say(ui.scrape);
  }
  function crash(s) {
    if (mode === 'cabin') setMode('seat'); // walking about when it came down: thrown into the seat
    anim = { crash: true, t: 0, y0: s.y, b0: s.bank, p0: s.pitch, v0: s.speed, roll: Math.random() < 0.5 ? -1 : 1 };
    setMode('crash');
    shake = 0.6;
    audio.play('hit', { gain: 2.5, low: true });
    audio.play('fell');
  }

  // Asking to land: straight down, where it is, the way it faces.
  function tryLand() {
    const e = own();
    if (!e || mode !== 'seat') return;
    const s = e.ship, ux = Math.round((s.x / M) * UNIT), uy = Math.round((s.z / M) * UNIT);
    const fx = Math.round(Math.sin(s.heading) * 1024), fy = Math.round(Math.cos(s.heading) * 1024);
    if (!canLand({ content }, ux, uy, fx, fy)) { say(ui.noLanding); audio.play('error'); return; }
    const tx = ux / UNIT, tz = uy / UNIT;
    anim = { t: 0, x0: s.x, z0: s.z, y0: s.y, b0: s.bank, p0: s.pitch, x: tx * M, z: tz * M, ground: scene.groundY(tx, tz), ux, uy, fx, fy };
    setMode('down');
    audio.play('descend');
  }

  // ---------------------------------------------------------------- using things inside
  function spot() {
    if (!interior || mode !== 'cabin') return null;
    let best = null, bd = Infinity;
    const look = [Math.sin(input.yaw), Math.cos(input.yaw)];
    for (const s of interior.spots) {
      if (s.id === 'hatch' && mine.aboard !== SHIP_STATE.ABOARD) continue;
      const dx = s.at.x - fp.x, dz = s.at.z - fp.z, d = Math.hypot(dx, dz);
      if (d > s.r) continue;
      // facing it, more or less
      if (d > 0.5 && (dx * look[0] + dz * look[1]) / d < 0.2) continue;
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function spotLabel(s) {
    if (s.id === 'seat') return mine.aboard === SHIP_STATE.ABOARD ? ui.takeOff : ui.takeControls;
    return ui.spots?.[s.id] || s.id;
  }
  function use() {
    if (mode === 'crash') return true;
    if (mode === 'seat') { setMode('cabin'); fp.x = interior.stand.x; fp.z = interior.stand.z; input.yaw = Math.PI; input.pitch = 0.1; return true; }
    if (mode !== 'cabin') return mode !== 'foot';
    const s = spot();
    if (!s) return true;
    if (s.id === 'seat') {
      if (mine.aboard === SHIP_STATE.ABOARD) send([C.SHIP, 0, SHIP_DO.TAKEOFF]);
      else { setMode('seat'); input.yaw = 0; input.pitch = interior.seatPitch; }
    } else if (s.id === 'hatch') send([C.SHIP, 0, SHIP_DO.LEAVE]);
    else if (s.id === 'bench') openHangar(false);
    else if (s.id === 'coffee') { say(ui.coffee); audio.play('warm'); }
    else if (s.id === 'books') say(ui.books);
    return true;
  }

  // On foot: your ship's ramp, and the bench by the pad. [{ x, y (units), label, go }]
  function targets(x, y) {
    const out = [];
    const e = own();
    if (e && e.state === SHIP_STATE.LANDED) {
      const [rx, ry] = rampFoot(e.x, e.y, e.fx, e.fy);
      if (dist(x, y, rx, ry) < content.rules.reach * 2) out.push({ x: rx, y: ry, label: `${ui.board} ${name(mine.design)}`, go: () => send([C.SHIP, 0, SHIP_DO.BOARD]) });
    }
    for (const b of benches) if (dist(x, y, b[0], b[1]) <= sh.benchReach) out.push({ x: b[0], y: b[1], label: ui.shipBench, go: () => openHangar(true) });
    return out;
  }
  const benches = [];
  for (let i = 0; i < content.map.w * content.map.h; i++) if (content.map.propNames[content.map.prop[i]] === 'bench') benches.push([(i % content.map.w) * UNIT + UNIT / 2, ((i / content.map.w) | 0) * UNIT + UNIT / 2]);

  // Walking through a landed ship's hull is not allowed (for your own steps: units).
  function blocked(x, y) {
    for (const e of ships.values()) {
      if (e.state === SHIP_STATE.FLYING) continue;
      const s = e.ship, dx = (x / UNIT) * M - s.x, dz = (y / UNIT) * M - s.z;
      const along = dx * Math.sin(s.heading) + dz * Math.cos(s.heading), across = dx * Math.cos(s.heading) - dz * Math.sin(s.heading);
      if (along > s.H.zMin + 0.5 && along < s.H.zMax - 0.8 && Math.abs(across) < s.H.section(along)[0] * 0.95) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- the hangar (the bench's panel)
  let hangarUi = null;
  function openHangar(atBench) {
    if (!sh) return;
    if (!hangarUi) hangarUi = makeHangar();
    hangarUi.open(atBench);
    audio.play('open');
  }
  function makeHangar() {
    const el = document.getElementById('hangar');
    let atBench = false;
    // The panel: its head, then the picked ship on a stand to turn round (outside, or its
    // cabin with the roof off), then the list. A row picks its ship for the stand.
    el.innerHTML = `<div class="htop"></div><div class="hview"><canvas></canvas><div class="hviewbar"><span class="hpick"></span>`
      + `<span class="hviews"><button class="btn ghost" data-do="view:outside">${ui.shipOutside}</button><button class="btn ghost" data-do="view:cabin">${ui.shipCabin}</button></span></div>`
      + `<div class="hhint">${ui.dragToTurn}</div></div><div class="hlist"></div>`;
    const top = el.querySelector('.htop'), list = el.querySelector('.hlist');
    const u = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 3;
    let preview = null, picked = -1;
    function pick(i) {
      if (i === picked) return;
      picked = i;
      const d = sh.designs[i], S = strings.ships?.[d.id] || {};
      preview.show(shipById(d.id), S.name || d.id);
      el.querySelector('.hpick').textContent = S.name || d.id;
      for (const r of list.querySelectorAll('[data-pick]')) r.classList.toggle('sel', Number(r.dataset.pick) === i);
    }
    function showView(v) {
      preview.setView(v);
      for (const b of el.querySelectorAll('[data-do^="view:"]')) b.classList.toggle('on', b.dataset.do === `view:${v}`);
    }
    const itemName = (i) => strings.items[content.items[i].id]?.name || '';
    const costText = (cost) => cost.map(([i, n]) => {
      const have = panels.countItem(i);
      return `<span class="${have >= n ? '' : 'short'}">${n} ${itemName(i)}</span>`;
    }).join(' · ');
    const btn = (label, on, ok = true) => `<button class="btn" data-do="${on}" ${ok ? '' : 'disabled'}>${label}</button>`;
    const pay = (cost) => cost.every(([i, n]) => panels.countItem(i) >= n);
    function render() {
      top.innerHTML = `<div class="hhead"><b>${ui.shipBench}</b><button class="btn ghost" data-do="close">${ui.close}</button></div>`
        + `<p class="hnote">${atBench ? ui.benchHelp : ui.benchHelpAboard}</p>`;
      const H = [];
      // the ships
      H.push(`<h2>${ui.ships}</h2>`);
      sh.designs.forEach((d, i) => {
        const S = strings.ships?.[d.id] || {}, have = mine.owned & (1 << i), cur = mine.design === i;
        let act = '';
        if (cur) act = `<span class="cur">${ui.yours}</span>`;
        else if (have) act = btn(ui.flyThis, `choose:${i}`, atBench && !mine.aboard);
        else act = btn(ui.build, `build:${i}`, atBench && !mine.aboard && pay(d.cost));
        H.push(`<div class="hrow pick${i === picked ? ' sel' : ''}" data-pick="${i}"><div><b>${S.name || d.id}</b> <span class="muted">${S.line || ''}</span>${have ? '' : `<div class="cost">${costText(d.cost)}</div>`}</div>${act}</div>`);
      });
      if (mine.design >= 0) {
        // the upgrades
        H.push(`<h2>${ui.upgrades}</h2>`);
        ['engine', 'wings', 'hull'].forEach((t, k) => {
          const lvl = mine.ups[k], next = sh.upgrades[k][lvl];
          const pips = [0, 1, 2].map((i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
          H.push(`<div class="hrow"><div><b>${ui.tracks[t]}</b> <span class="pips">${pips}</span> <span class="muted">${ui.trackHelp[t]}</span>${next ? `<div class="cost">${costText(next)}</div>` : ''}</div>${next ? btn(ui.upgrade, `up:${k}`, pay(next) && mine.aboard !== SHIP_STATE.FLYING) : `<span class="cur">${ui.full}</span>`}</div>`);
        });
        // the hull
        const w = wearNow(), whole = Math.round((1 - w / sh.most) * 100);
        const steps = Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.ceil(whole / 10) ? 'on' : ''}"></i>`).join('');
        H.push(`<h2>${ui.hull}</h2><div class="hrow"><div><div class="track hullbar ${whole < 30 ? 'low' : ''}">${steps}</div><span class="muted">${whole}% · ${ui.mendHelp}</span><div class="cost">${costText(sh.repair)}</div></div>${btn(ui.mend, 'mend', w > 0 && pay(sh.repair) && mine.aboard !== SHIP_STATE.FLYING)}</div>`);
      }
      list.innerHTML = H.join('');
    }
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) {
        const r = ev.target.closest('[data-pick]');
        if (r) { audio.play('ui'); pick(Number(r.dataset.pick)); }
        return;
      }
      if (b.disabled) return;
      const [what, n] = b.dataset.do.split(':');
      if (what === 'close') { close(); return; }
      if (what === 'view') { audio.play('ui'); showView(n); return; }
      audio.play('ui');
      if (what === 'build') send([C.SHIP, 0, SHIP_DO.BUILD, Number(n)]);
      else if (what === 'choose') send([C.SHIP, 0, SHIP_DO.CHOOSE, Number(n)]);
      else if (what === 'up') send([C.SHIP, 0, SHIP_DO.UPGRADE, Number(n)]);
      else if (what === 'mend') send([C.SHIP, 0, SHIP_DO.REPAIR]);
    });
    function close() { el.hidden = true; preview?.stop(); }
    return {
      open(b) {
        atBench = b; render(); el.hidden = false;
        if (!preview) { preview = createShipPreview(el.querySelector('.hview canvas'), { px: u() }); showView('outside'); }
        // the stand shows the ship you fly, or the first one
        picked = -1;
        pick(Math.max(0, mine.design));
        preview.start();
      },
      close,
      get on() { return !el.hidden; },
      refresh() { if (!el.hidden) render(); },
    };
  }

  // ---------------------------------------------------------------- every frame
  // Returns true while you are aboard (the page draws from inside the ship, or behind it).
  function update(dtMs, now, myX, myY) {
    const dt = Math.min(0.1, dtMs / 1000), time = now / 1000;
    for (const [who, e] of ships) {
      e.ship.sync(time);
      const inside = who === you && mode !== 'foot' && !(mode === 'seat' && cam === 'chase') && !(anim && cam === 'chase');
      e.ship.exterior.visible = !inside;
      if (who === you && interior) interior.group.visible = inside;
    }
    if (hangarUi?.on && mode === 'foot' && myX !== undefined && !benches.some((b) => dist(myX, myY, b[0], b[1]) <= sh.benchReach * 1.5)) hangarUi.close();
    if (mode === 'foot' || mine.aboard !== SHIP_STATE.FLYING) audio.engine?.(0);
    if (mode === 'foot') return false;
    const e = own();
    if (!e) { setMode('foot'); return false; }
    const s = e.ship;
    const flyingNow = mine.aboard === SHIP_STATE.FLYING;

    if (mode === 'up') {
      anim.t += dt;
      const k = anim.t / UP_S;
      s.setRamp(0);
      s.setGear(1 - smoothstep(0.55, 0.95, k));
      s.y = anim.y0 + smoothstep(0, 1, k) * 14;
      s.speed = smoothstep(0.5, 1, k) * flying().speed * 0.6;
      const [fx, fz] = s.forward();
      s.x += fx * s.speed * dt; s.z += fz * s.speed * dt;
      if (k >= 1) { anim = null; s.vy = 0; setMode('seat'); input.yaw = 0; input.pitch = interior?.seatPitch ?? 0.08; }
    } else if (mode === 'down') {
      anim.t += dt;
      const k = Math.min(1, anim.t / DOWN_S), ease = smoothstep(0, 1, k);
      s.x = anim.x0 + (anim.x - anim.x0) * smoothstep(0, 0.6, k);
      s.z = anim.z0 + (anim.z - anim.z0) * smoothstep(0, 0.6, k);
      s.y = anim.y0 + (anim.ground + s.rest - anim.y0) * ease;
      s.bank = anim.b0 * (1 - ease); s.pitch = anim.p0 * (1 - ease);
      s.speed = 0; s.boost = 0;
      s.setGear(smoothstep(0.3, 0.7, k));
      if (k >= 1 && !anim.sent) { anim.sent = true; send([C.SHIP, 0, SHIP_DO.LAND, anim.ux, anim.uy, anim.fx, anim.fy]); }
      if (anim.sent && anim.t > DOWN_S + 3) { anim = null; setMode('seat'); say(ui.noLanding); } // the host said no
    } else if (mode === 'crash') {
      // nose down into the trees, rolling, slowing; then the dark, and the wreck set down
      anim.t += dt;
      const k = Math.min(1, anim.t / CRASH_S);
      s.speed = anim.v0 * (1 - smoothstep(0, 0.8, k));
      const [fx, fz] = s.forward();
      s.x += fx * s.speed * dt; s.z += fz * s.speed * dt;
      s.y = Math.max(scene.canopy(s.x, s.z) - 6, anim.y0 - 14 * k * k);
      s.pitch = anim.p0 + (0.35 - anim.p0) * smoothstep(0, 0.4, k) + Math.sin(anim.t * 13) * 0.04 * (1 - k);
      s.bank = anim.b0 + anim.roll * 0.7 * smoothstep(0, 0.7, k);
      shake = Math.max(shake, 0.35 * (1 - k));
      if (anim.t > CRASH_S * 0.55 && !anim.dark) { anim.dark = true; veil?.classList.add('on'); }
      if (k >= 1 && !anim.sent) {
        anim.sent = true;
        const ux = Math.round((s.x / M) * UNIT), uy = Math.round((s.z / M) * UNIT);
        const [x, y, fx2, fy2] = crashSite({ content }, ux, uy, Math.round(Math.sin(s.heading) * 1024), Math.round(Math.cos(s.heading) * 1024));
        s.stand((x / UNIT) * M, (y / UNIT) * M, headingOf(fx2, fy2), scene.groundY(x / UNIT, y / UNIT));
        s.setGear(1); s.setRamp(0); s.lift = Math.min(10, flying().high);
        send([C.SHIP, 0, SHIP_DO.CRASH, x, y, fx2, fy2]);
      }
      if (anim.sent && anim.t > CRASH_S + 4) {
        // the host said no: up out of the trees, and on
        anim = null; veil?.classList.remove('on');
        s.y = scene.canopy(s.x, s.z) + 20; s.vy = 0;
        setMode('seat'); say(ui.crashLost);
      }
    } else if (flyingNow) {
      // at the controls, or walking about while it flies on by itself
      const atSeat = mode === 'seat';
      const [r] = atSeat ? input.axes() : [0];
      const boosting = atSeat && input.axes()[1] > 0.5;
      const climb = atSeat ? (input.down('Space') ? 1 : 0) - (input.down('ShiftLeft') || input.down('ShiftRight') ? 1 : 0) : 0;
      // the fog past the land is too thick: the ship turns home by itself
      const cx = (content.map.w / 2) * M, cz = (content.map.h / 2) * M, far = Math.hypot(s.x - cx, s.z - cz);
      let steer = r;
      if (far > 360) {
        const home = Math.atan2(cx - s.x, cz - s.z), d = angleDelta(s.heading, home);
        steer = clamp(-d * 2, -1, 1);
        if (now - warned > 6000) { warned = now; say(ui.tooFarOut); }
      }
      const fl = flying();
      const depth = s.fly(dt, steer, boosting, climb, fl, scene.canopy);
      if (climb > 0 && fl.high < 70 && s.lift >= fl.high && now - warned > 6000) { warned = now; say(ui.ceiling); }
      if (depth > 0) touched(depth, s, time);
      audio.engine?.(mode === 'crash' ? 0 : s.boost);
      if (mode !== 'crash' && wearNow() >= sh.most && now - warned > 8000) { warned = now; say(ui.hullFailing); }
    }

    // walking inside
    if (mode === 'cabin' && interior) {
      const [r, f] = input.axes();
      if (r || f) {
        const sp = (input.down('ShiftLeft') || input.down('ShiftRight') ? RUN : WALK) * dt;
        const a = input.yaw, len = Math.hypot(r, f);
        const dx = ((Math.sin(a) * f - Math.cos(a) * r) / len) * sp, dz = ((Math.cos(a) * f + Math.sin(a) * r) / len) * sp;
        if (interior.free(fp.x + dx, fp.z + dz)) { fp.x += dx; fp.z += dz; }
        else if (interior.free(fp.x + dx, fp.z)) fp.x += dx;
        else if (interior.free(fp.x, fp.z + dz)) fp.z += dz;
      }
    }

    // the camera
    s.sync(time);
    up.set(0, 1, 0).applyQuaternion(s.root.quaternion);
    shake = damp(shake, 0, 3, dt);
    const jolt = (v) => shake > 0.005 && v.set(v.x + (Math.random() - 0.5) * shake, v.y + (Math.random() - 0.5) * shake, v.z + (Math.random() - 0.5) * shake);
    if ((mode === 'seat' || anim) && cam === 'chase') {
      const [fx, fz] = s.forward(), back = 30 + Math.max(0, s.H.extra) + s.boost * 8;
      tmp.set(s.x - fx * back, s.y + 9, s.z - fz * back);
      tmp2.set(s.x + fx * 60, s.y, s.z + fz * 60);
      jolt(tmp);
      scene.look(tmp, tmp2, 58);
    } else {
      const eye = mode === 'cabin' ? tmp.set(fp.x, EYE, fp.z) : tmp.copy(interior.seatEye);
      const cp = Math.cos(input.pitch), sp = Math.sin(input.pitch);
      tmp2.set(eye.x + Math.sin(input.yaw) * cp, eye.y - sp, eye.z + Math.cos(input.yaw) * cp);
      s.toWorld(eye); s.toWorld(tmp2);
      jolt(eye);
      scene.look(eye, tmp2, 74, up);
    }
    if (interior && (now | 0) % 500 < dtMs) interior.drawScreen(name(mine.design), 1 - wearNow() / sh.most, mine.ups, flyingNow);
    return true;
  }

  // What E would do now, inside (for the hint).
  function hint() {
    if (mode === 'seat') return mine.aboard === SHIP_STATE.FLYING ? ui.standUp : '';
    const s = spot();
    return s ? spotLabel(s) : '';
  }

  function key(code) {
    if (mode === 'crash' && code === 'KeyL') return true;
    if (code === 'KeyC' && (mode === 'seat' || anim)) { cam = cam === 'chase' ? 'eyes' : 'chase'; return true; }
    if (code === 'KeyL' && mode === 'seat') { tryLand(); return true; }
    return false;
  }

  // the keys for each mode, for the help line
  function keys() {
    if (mode === 'seat') return ui.keysSeat;
    if (mode === 'cabin') return mine.aboard === SHIP_STATE.FLYING ? ui.keysCabinFlying : ui.keysCabin;
    return null;
  }

  return {
    onShip, onHangar, update, use, hint, key, keys, targets, blocked, openHangar,
    setYou(p) { you = p; },
    // the title's Fly: take off as soon as we are aboard
    flyWhenAboard() { flyOnBoard = true; },
    get cabin() { return { at: fp, spots: interior?.spots }; },
    get mode() { return mode; },
    get aboard() { return mode !== 'foot'; },
    get hangarOpen() { return !!hangarUi?.on; },
    // Esc: shuts the bench's panel if it is open (true), else the menu may have it
    escape() { if (!hangarUi?.on) return false; hangarUi.close(); return true; },
    // a player whose ship they are inside, or flying: not drawn on the land
    hides(who) { const st = states.get(who); return st === SHIP_STATE.ABOARD || st === SHIP_STATE.FLYING; },
    get mine() { return mine; },
    ships,
  };
}
