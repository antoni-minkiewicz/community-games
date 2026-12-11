// Ships on the page: everyone's landed ships, and yours from the inside. The rules keep what
// a ship is (built, upgraded, worn, where it stands, who is aboard: sim/systems/ship.js); the
// page flies it, as Low Pass does: the ship keeps its own height over the treetops, the
// pilot steers left and right, slows it with S (down to a hover) and speeds it up again with
// W (held at full, a boost), and asks it higher or lower with Space and Shift. Inside, one walks about the cabin in the first person; the seat takes the controls.
//
// Flown low it can touch the trees: a brush scrapes the hull (it wears), and flying into
// a hillside or the forest's edge, or touching the trees with the hull worn out (a worn-out
// hull cannot hold its height, so it sinks into them), brings it down: the screen goes dark
// and the ship lies on the nearest open ground, its hull worn out, its pilot in the cabin.
//
// Modes: foot (not aboard), cabin (walking inside, landed or flying), seat (at the controls),
// up and down (taking off and landing: short, nothing to do but watch), crash (coming down).
//
// The small craft (designs.js, under) have no cabin: aboard is in the seat, E takes off and
// L steps out again; and they fly down among the trunks, or a little over the crowns, never
// higher (Ship.flyUnder). The big ships fly faster, and climb hundreds of meters up.
//
// Landed, L steps outside from anywhere aboard. A ship wears part by part (sim/content.js,
// PARTS): the flight panel shows which, and outside, the ship's computer by the door says
// what is broken and what it takes; each part is mended standing by it (repair.js).

import * as THREE from 'three';
import { C, SHIP_DO, SHIP_STATE } from '../protocol.js';
import { UNIT, dist } from '../sim/motion.js';
import { canLand, clearSpotNear, crashSite, rampFoot, TICKS_PER_MINUTE } from '../sim/systems/ship.js';
import { Ship, SHIP_SCALE } from './gfx/ship/ship.js';
import { Interior } from './gfx/ship/interior.js';
import { shipById } from './gfx/ship/designs.js';
import { createShipPreview } from './gfx/ship/preview.js';
import { damp, clamp, smoothstep, angleDelta } from './gfx/ship/math.js';
import { PARTS, ENGINE } from '../sim/content.js';
import { createRepair, planSvg, lightPlan } from './repair.js';

const EYE = 1.58; // eye height inside, meters
const UP_S = 3.2, DOWN_S = 4.2; // taking off, landing (seconds)
const WALK = 2.6, RUN = 4.4; // m/s inside
const WALL = 4; // meters into the trees in one moment: not a brush but a hillside, and down it comes
const GRAZE = 0.35; // meters into the trees that only brush the leaves: a bump, no harm
const SCRAPE_GAP = 1.2; // seconds between two scrapes counted
const CRASH_S = 2.2; // coming down, before the dark
const LAND_REACH = 40; // tiles: asked to land over the trees, the ship comes down on open ground this near
const GRACE_S = 1.5; // seconds after taking off (or a landing refused) when the trees only push it up
const OVER = 2.5; // meters over the treetops a ship landing keeps until over its clearing
const THROTTLE_RATE = 0.7; // how quickly S and W move the throttle (its whole way in 1.4 s)

export function createFleet({ scene, content, send, input, panels, strings, audio, fx, hostNow, me, onMode }) {
  const M = scene.M, sh = content.ships, ui = strings.ui;
  const ships = new Map(); // who -> { ship, design, x, y, fx, fy, state }
  const mine = { owned: 0, design: -1, wear: 0, parts: PARTS.map(() => 0), ups: [0, 0, 0], flewAt: 0, aboard: 0, known: false };
  const repair = createRepair({ scene, content, strings, panels, audio, fx, send });
  let you = -1, mode = 'foot', cam = 'eyes', interior = null, anim = null, warned = 0;
  // the height assist (V; H hides the interface): on, the ship keeps itself over the trees; off, it is flown by hand.
  // Kept in this browser.
  const ASSIST_KEY = 'seeker-mmorpg-assist';
  let assist = true;
  try { assist = globalThis.localStorage?.getItem(ASSIST_KEY) !== 'off'; } catch { /* no storage */ }
  let flyOnBoard = false; // the title's Fly: once aboard, straight up and into the seat
  let shake = 0, scraped = 0; // the camera's shake (meters); when the hull last scraped (seconds)
  let grace = 0; // seconds left in which touching the trees neither scrapes nor brings it down
  let throttle = 1; // how much of its speed the pilot asks for: 0 a hover, 1 its cruise
  const veil = document.getElementById('veil');
  const fp = { x: 0, z: 0 };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3();
  const designOf = (i) => shipById(Object.keys(content.raw.ships.designs)[i]);
  const states = new Map(); // who -> the state of their ship, as last told
  const name = (i) => strings.ships?.[Object.keys(content.raw.ships.designs)[i]]?.name || '';
  const say = (t) => panels.note(t);
  // the land for the small craft that fly among the trees, in meters (Ship.flyUnder)
  const land = {
    ground: (x, z) => Math.max(0, scene.groundY(x / M, z / M)),
    trunk: (x, z, reach) => {
      // (a trunk's r keeps the camera 0.45 m off its bark: the bark itself, here)
      const t = scene.terrain.trunkNear?.(x / M, z / M, reach + 0.45);
      return t && { x: t.x * M, z: t.z * M, r: t.r - 0.45 };
    },
  };
  // is yours a small craft (no cabin; it flies under the trees)?
  const small = () => !!own()?.ship.under;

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
    const [, owned, design, wear, e, w, h, flewAt, aboard, ...parts] = m;
    const was = mine.aboard, first = !mine.known;
    Object.assign(mine, { owned, design, wear, parts: parts.length === PARTS.length ? parts : PARTS.map(() => wear), ups: [e, w, h], flewAt, aboard, known: true });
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
  // how worn part k is now (the engine counting the flight it is on), and the most worn part
  function partNow(k) {
    const w = mine.parts[k];
    if (k !== ENGINE || mine.aboard !== SHIP_STATE.FLYING || !mine.flewAt) return w;
    const add = (((hostNow() - mine.flewAt) * 100) / TICKS_PER_MINUTE) * sh.perMinute / (100 + sh.hullEases * mine.ups[2]);
    return Math.min(sh.most, w + Math.max(0, add));
  }
  const partsNow = () => PARTS.map((t, k) => partNow(k) / sh.most);
  function wearNow() { let w = 0; for (let k = 0; k < PARTS.length; k++) w = Math.max(w, partNow(k)); return w; }
  // how it flies: the design's numbers, the upgrades, and its parts: an engine worn out cannot
  // hold it up (failing), a worn engine is slower, a worn side drags it that way (pull)
  function flying() {
    const d = content.raw.ships.designs[Object.keys(content.raw.ships.designs)[mine.design]];
    const failing = wearNow() >= sh.most, worn = (failing ? 0.5 : 1) * (1 - 0.3 * partNow(ENGINE) / sh.most);
    const pull = ((partNow(2) - partNow(1)) / sh.most) * 0.22;
    // high: how far over its usual height a big ship may climb; overTrees: how far over the
    // treetops a small craft may
    return { speed: d.speed * (1 + 0.12 * mine.ups[0]) * worn, boost: d.boost * (1 + 0.1 * mine.ups[0]) * worn, turn: d.turn * (1 + 0.15 * mine.ups[1]), high: d.high ?? 70, overTrees: d.small ? d.overTrees ?? 9 : undefined, failing, pull };
  }

  function setMode(m) {
    mode = m;
    input.fp = m !== 'foot';
    showAssist();
    showFlight();
    showOutside();
    showPlan();
    onMode?.(m);
  }
  // At the controls in the air: the speed, the throttle, and the keys for height and speed, in
  // light grey, for as long as one flies (#flight).
  const flightEl = document.getElementById('flight');
  let flightShown = '';
  function showFlight(s) {
    if (!flightEl) return;
    const on = mode === 'seat' && mine.aboard === SHIP_STATE.FLYING;
    flightEl.hidden = !on;
    if (!on) { flightShown = ''; return; }
    if (!flightEl.firstChild) {
      flightEl.innerHTML = `<div class="fspeed"><b></b><span></span></div><div class="track"></div><div class="fkeys"></div>`;
      flightEl.querySelector('.fkeys').replaceChildren(...(ui.flightKeys || []).map(([k, w]) => {
        const row = document.createElement('span'), c = document.createElement('span');
        c.className = 'kc'; c.textContent = k; row.append(c, w); return row;
      }));
    }
    if (!s) return;
    const kmh = Math.round(s.speed * 3.6), pips = Math.round(throttle * 10);
    const words = kmh < 2 && throttle === 0 ? ui.hovering : s.boost > 0.3 ? ui.boosting : '';
    const key = `${kmh}|${pips}|${words}`;
    if (key === flightShown) return;
    flightShown = key;
    flightEl.querySelector('.fspeed b').textContent = `${kmh} km/h`;
    flightEl.querySelector('.fspeed span').textContent = words;
    flightEl.querySelector('.track').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < pips ? 'on' : ''}"></i>`).join('');
  }
  // Landed with you aboard: how to get out (#outside), plain, for as long as you are in.
  const outsideEl = document.getElementById('outside');
  function showOutside() {
    if (!outsideEl) return;
    const on = (mode === 'seat' || mode === 'cabin') && mine.aboard === SHIP_STATE.ABOARD;
    outsideEl.hidden = !on;
    if (!on) return;
    const broken = wearNow() >= sh.most;
    outsideEl.innerHTML = `<span class="kc">L</span>${broken ? ui.outsideBroken : ui.outside}`;
    outsideEl.classList.toggle('bad', broken);
  }
  // Aboard: the plan of the ship, each part lit by its wear (#plan); the part just struck flashes.
  const planEl = document.getElementById('plan');
  let planShown = '';
  function showPlan() {
    if (!planEl) return;
    const on = mode !== 'foot' && !!own();
    planEl.hidden = !on;
    if (!on) { planShown = ''; return; }
    if (!planEl.firstChild) planEl.innerHTML = `${planSvg()}<div class="pwords"></div>`;
    const w = partsNow(), key = w.map((x) => Math.round(x * 100)).join();
    if (key === planShown) return;
    planShown = key;
    lightPlan(planEl.querySelector('svg'), w);
    // under it, the parts that are not whole: how much of each is left
    const words = w.map((x, k) => (x >= 0.05 ? `<span class="${x >= 1 ? 'broken' : x >= 0.6 ? 'bad' : ''}">${repair.partName(k)} ${Math.max(0, Math.round((1 - x) * 100))}%</span>` : '')).join('');
    planEl.querySelector('.pwords').innerHTML = words || `<span class="ok">${ui.allWhole}</span>`;
  }
  function flashPart(k) {
    const p = planEl?.querySelector(`[data-part="${k}"]`);
    if (!p) return;
    p.classList.remove('hit'); void p.getBoundingClientRect(); p.classList.add('hit');
    setTimeout(() => p.classList.remove('hit'), 700);
  }
  // While you fly, which height mode it is in stays on screen (#assist), with the key for it.
  const assistEl = document.getElementById('assist');
  function showAssist() {
    if (!assistEl) return;
    const on = mode === 'seat' || mode === 'up' || mode === 'down';
    assistEl.hidden = !on;
    if (!on) return;
    assistEl.textContent = assist ? ui.assistBadgeOn : ui.assistBadgeOff;
    assistEl.classList.toggle('manual', !assist);
  }
  function board() {
    if (!own()) return;
    if (small()) { setMode('seat'); input.yaw = 0; input.pitch = interior.seatPitch; }
    else {
      setMode('cabin');
      fp.x = interior.entry.x; fp.z = interior.entry.z;
      input.yaw = Math.PI / 2 + 0.6; input.pitch = 0.05;
    }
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
    // up to the height it will fly at (over the trees round the clearing), never less than 14 m;
    // a small craft only lifts off its legs, to fly on among the trunks
    e.ship.lift = e.ship.under ? 0 : Math.min(10, flying().high);
    anim = { t: 0, y0: e.ship.y, goal: e.ship.y + (e.ship.under ? 1 : 14), h0: e.ship.heading, h: e.ship.under ? openWay(e.ship) : e.ship.heading };
    // a small craft lifts off and hangs there, still, among the trunks: the pilot sets off with W
    throttle = e.ship.under ? 0 : 1;
    setMode('up');
    audio.play('ascend');
    say(ui.shipUp);
  }
  // The way with the most room before a trunk, from where a small craft stands (meters ahead
  // looked over: 40), so it lifts off facing away from the trees.
  function openWay(s) {
    let best = s.heading, room = -1;
    for (let k = 0; k < 24; k++) {
      const h = s.heading + (k / 24) * Math.PI * 2, fx = Math.sin(h), fz = Math.cos(h);
      let d = 1.5;
      while (d < 40 && !land.trunk(s.x + fx * d, s.z + fz * d, s.radius + 0.6)) d += 1;
      // (the way it already faces wins a tie)
      if (d > room + 0.5) { room = d; best = h; }
    }
    return best;
  }
  function landed() {
    const crashed = anim?.crash ? anim : null;
    anim = null; // down and done: the chase camera lets go, and the cabin is drawn again
    const e = own();
    if (e) { e.ship.setRamp(0); e.ship.setGear(1); }
    if (small()) { setMode('seat'); input.yaw = 0; input.pitch = interior.seatPitch; }
    else { setMode('cabin'); fp.x = interior.stand.x; fp.z = interior.stand.z; input.yaw = 0; input.pitch = 0.1; }
    if (crashed) {
      veil?.classList.remove('on'); shake = 0.25; audio.play('fell');
      say(ui.crashed.replace('{part}', repair.partName(crashed.part ?? 0).toLowerCase()));
    }
    else audio.play('touchdown');
  }

  // Into the trees: a brush scrapes the hull; a hillside, or a hull already gone, brings it down.
  // the part that met them (Ship.side: -1 the left side, 1 the right, 0 the nose)
  const struck = (s) => (s.side === 1 ? 2 : s.side === -1 ? 1 : 0);
  function touched(depth, s, time) {
    if (grace > 0) return; // just up and away: the trees push it up, no harm
    const strike = Math.round(15 + s.speed * 1.2 + depth * 25), part = struck(s);
    if (depth > WALL || flying().failing || partNow(part) + strike >= sh.most) { crash(s); return; }
    shake = Math.max(shake, 0.05 + depth * 0.1);
    if (depth < GRAZE || time - scraped < SCRAPE_GAP) return;
    scraped = time;
    send([C.SHIP, 0, SHIP_DO.STRIKE, strike, part]);
    // (shown at once; the host's word follows)
    mine.parts[part] = Math.min(sh.most - 1, mine.parts[part] + Math.min(strike, sh.strikeMost));
    flashPart(part);
    audio.play('hit', { gain: 1.4, low: true });
    say((s.hit === 'trunk' ? ui.trunk : ui.scrape).replace('{part}', repair.partName(part).toLowerCase()));
  }
  function crash(s) {
    if (mode === 'cabin') setMode('seat'); // walking about when it came down: thrown into the seat
    anim = { crash: true, part: struck(s), t: 0, y0: s.y, b0: s.bank, p0: s.pitch, v0: s.speed, roll: Math.random() < 0.5 ? -1 : 1 };
    flashPart(anim.part);
    setMode('crash');
    shake = 0.6;
    audio.play('hit', { gain: 2.5, low: true });
    audio.play('fell');
  }

  // Where the ship could come down from here: straight below, the way it faces, or the
  // nearest open ground within LAND_REACH tiles (and the way to face there). null: nowhere near.
  function landingSpot() {
    const e = own();
    if (!e) return null;
    const s = e.ship, ux = Math.round((s.x / M) * UNIT), uy = Math.round((s.z / M) * UNIT);
    const fx = Math.round(Math.sin(s.heading) * 1024), fy = Math.round(Math.cos(s.heading) * 1024);
    // (a small craft sets down in any gap in the woods its short keel fits)
    if (canLand({ content }, ux, uy, fx, fy, small())) return [ux, uy, fx, fy];
    return clearSpotNear({ content }, ux, uy, UNIT, LAND_REACH * UNIT, fx, fy, small());
  }
  // for the strip: checked now and then, not every frame (a search over the trees costs)
  let landSeen = null, landAt = -1e9;
  function landingNow(now) {
    if (now - landAt > 400) { landAt = now; landSeen = landingSpot(); }
    return landSeen;
  }

  // Asking to land: down where it is, or onto the nearest open ground close by.
  function tryLand() {
    const e = own();
    if (!e || mode !== 'seat') return;
    const s = e.ship, spot = landingSpot();
    if (!spot) { say(ui.noLanding); audio.play('error'); return; }
    const [ux, uy, fx, fy] = spot, tx = ux / UNIT, tz = uy / UNIT;
    // farther to glide, a little longer down
    const far = Math.hypot(tx * M - s.x, tz * M - s.z);
    anim = { t: 0, x0: s.x, z0: s.z, y0: s.y, b0: s.bank, p0: s.pitch, h0: s.heading, h: headingOf(fx, fy), x: tx * M, z: tz * M, ground: scene.groundY(tx, tz), ux, uy, fx, fy, len: DOWN_S + Math.min(3, far / 25) };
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
    if (mode === 'foot' && repair.busy) return true; // mending: E waits until it is done
    if (mode === 'seat' && small()) {
      // no cabin to stand up into: landed, E takes off
      if (mine.aboard === SHIP_STATE.ABOARD) send([C.SHIP, 0, SHIP_DO.TAKEOFF]);
      return true;
    }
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
      const [rx, ry] = rampFoot(e.x, e.y, e.fx, e.fy, !!sh.designs[e.design]?.small);
      if (dist(x, y, rx, ry) < content.rules.reach * 2) out.push({ x: rx, y: ry, label: `${ui.board} ${name(mine.design)}`, go: () => send([C.SHIP, 0, SHIP_DO.BOARD]) });
    }
    for (const b of benches) if (dist(x, y, b[0], b[1]) <= sh.benchReach) out.push({ x: b[0], y: b[1], label: ui.shipBench, go: () => openHangar(true) });
    out.push(...repair.targets(x, y, standing()));
    return out;
  }
  // Your ship, standing with you out of it, for repair.js: { name, wear, ship, door } (or null)
  function standing() {
    const e = own();
    if (!e || e.state !== SHIP_STATE.LANDED || mine.aboard || mine.design < 0) return null;
    return { name: name(mine.design), wear: partsNow(), ship: e.ship, door: rampFoot(e.x, e.y, e.fx, e.fy, !!sh.designs[e.design]?.small) };
  }
  // The benches: by the landing pad (its mark), or anywhere on a small map without marks. The
  // land is never looked over whole.
  const benches = [];
  {
    const map = content.map, isBench = (x, y) => map.propNames[map.propAt(x, y)] === 'bench';
    const pad = map.marks?.['settle.pad'];
    const add = (x, y) => benches.push([x * UNIT + UNIT / 2, y * UNIT + UNIT / 2]);
    if (pad) { for (let y = pad[1] - 30; y <= pad[1] + 30; y++) for (let x = pad[0] - 30; x <= pad[0] + 30; x++) if (isBench(x, y)) add(x, y); }
    else if (map.w * map.h < 300000) { for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (isBench(x, y)) add(x, y); }
  }

  // Walking through a landed ship's hull is not allowed (for your own steps: units).
  function blocked(x, y) {
    for (const e of ships.values()) {
      if (e.state === SHIP_STATE.FLYING) continue;
      const s = e.ship, dx = (x / UNIT) * M - s.x, dz = (y / UNIT) * M - s.z;
      const along = (dx * Math.sin(s.heading) + dz * Math.cos(s.heading)) / s.scale, across = (dx * Math.cos(s.heading) - dz * Math.sin(s.heading)) / s.scale;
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
      // a small craft has no cabin to show
      const cabinBtn = el.querySelector('[data-do="view:cabin"]');
      cabinBtn.hidden = !!shipById(d.id).under;
      if (cabinBtn.hidden && preview.view === 'cabin') showView('outside');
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
      // the big ships, then the small craft, each under its heading
      const order = sh.designs.map((d, i) => i).sort((a, b) => !!sh.designs[a].small - !!sh.designs[b].small);
      order.forEach((i, n) => {
        const d = sh.designs[i];
        if (!n || !!d.small !== !!sh.designs[order[n - 1]].small) H.push(`<div class="hgroup">${d.small ? ui.smallShips : ui.bigShips}</div>`);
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
        // the parts, each mended on its own (less for less wear: as the rules' mendCost)
        H.push(`<h2>${ui.hull}</h2><p class="hnote">${ui.mendHelp}</p>`);
        PARTS.forEach((t, k) => {
          const w = partNow(k), whole = Math.round((1 - w / sh.most) * 100);
          const steps = Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.ceil(whole / 10) ? 'on' : ''}"></i>`).join('');
          const cost = sh.parts[k].map(([i, n]) => [i, Math.max(1, Math.ceil((n * w) / sh.most))]);
          H.push(`<div class="hrow"><div><b>${repair.partName(k)}</b> <span class="muted">${whole}%</span><div class="track hullbar ${whole < 30 ? 'low' : ''}">${steps}</div>${w > 0 ? `<div class="cost">${costText(cost)}</div>` : ''}</div>${w > 0 ? btn(ui.mend, `mend:${k}`, pay(cost) && mine.aboard !== SHIP_STATE.FLYING) : `<span class="cur">${ui.partStates.ok}</span>`}</div>`);
        });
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
      else if (what === 'mend') send([C.SHIP, 0, SHIP_DO.REPAIR, Number(n)]);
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
      // (a small craft has no cabin: its pilot sits in its nose, and sees it round them)
      const inside = who === you && mode !== 'foot' && !(mode === 'seat' && cam === 'chase') && !(anim && cam === 'chase') && !e.ship.under;
      e.ship.exterior.visible = !inside;
      if (who === you && interior) interior.group.visible = inside;
    }
    if (hangarUi?.on && mode === 'foot' && myX !== undefined && !benches.some((b) => dist(myX, myY, b[0], b[1]) <= sh.benchReach * 1.5)) hangarUi.close();
    if (mode === 'foot' || mine.aboard !== SHIP_STATE.FLYING) audio.engine?.(0);
    repair.update(dt, now, mode === 'foot' ? standing() : null, mode === 'foot', myX, myY);
    if (mode !== 'foot' && (now | 0) % 250 < dtMs) { showPlan(); showOutside(); }
    // in the air, the fog thins off the horizon (scene.js, setAir)
    scene.setAir?.(mode !== 'foot' && (mine.aboard === SHIP_STATE.FLYING || !!anim));
    if (mode === 'foot') return false;
    const e = own();
    if (!e) { setMode('foot'); return false; }
    const s = e.ship;
    const flyingNow = mine.aboard === SHIP_STATE.FLYING;
    grace = Math.max(0, grace - dt);

    if (mode === 'up') {
      anim.t += dt;
      const k = anim.t / UP_S;
      s.setRamp(0);
      s.setGear(1 - smoothstep(0.55, 0.95, k));
      // (a small craft turns, as it rises, to face the open way: openWay)
      s.heading = anim.h0 + angleDelta(anim.h0, anim.h) * smoothstep(0.2, 0.9, k);
      anim.goal = Math.max(anim.goal, s.target(scene.canopy, land));
      s.y = anim.y0 + smoothstep(0, 1, k) * (anim.goal - anim.y0);
      // forward only once clear of the trees just round it (a small craft goes among them)
      const clear = s.under || s.y > scene.canopy(s.x, s.z) + OVER;
      s.speed = clear && !s.under ? smoothstep(0.5, 1, k) * flying().speed * 0.6 : 0;
      const [fx, fz] = s.forward();
      s.x += fx * s.speed * dt; s.z += fz * s.speed * dt;
      if (k >= 1) { anim = null; s.vy = 0; s.hold = s.y; grace = GRACE_S; setMode('seat'); input.yaw = 0; input.pitch = interior?.seatPitch ?? 0.08; }
    } else if (mode === 'down') {
      anim.t += dt;
      const k = Math.min(1, anim.t / anim.len), ease = smoothstep(0, 1, k);
      s.heading = anim.h0 + angleDelta(anim.h0, anim.h) * smoothstep(0.1, 0.7, k);
      s.x = anim.x0 + (anim.x - anim.x0) * smoothstep(0, 0.6, k);
      s.z = anim.z0 + (anim.z - anim.z0) * smoothstep(0, 0.6, k);
      // eased down, but kept over the treetops on the way to the clearing (eased off them, not dropped)
      const path = anim.y0 + (anim.ground + s.rest - anim.y0) * ease;
      const floor = s.under ? land.ground(s.x, s.z) + s.keel + 0.5 : scene.canopy(s.x, s.z) + OVER;
      anim.floor = Math.max(floor, damp(anim.floor ?? floor, floor, 2.5, dt));
      s.y = path + Math.max(0, anim.floor - path) * (1 - smoothstep(0.5, 0.85, k));
      s.bank = anim.b0 * (1 - ease); s.pitch = anim.p0 * (1 - ease);
      s.speed = 0; s.boost = 0;
      s.setGear(smoothstep(0.3, 0.7, k));
      if (k >= 1 && !anim.sent) { anim.sent = true; send([C.SHIP, 0, SHIP_DO.LAND, anim.ux, anim.uy, anim.fx, anim.fy]); }
      if (anim.sent && anim.t > anim.len + 3) {
        // the host said no: back up over the trees, and on
        anim = null; s.y = Math.max(s.y, scene.canopy(s.x, s.z) + OVER); s.hold = s.y + 6; s.vy = 4; grace = GRACE_S;
        setMode('seat'); say(ui.noLanding);
      }
    } else if (mode === 'crash') {
      // nose down into the trees, rolling, slowing; then the dark, and the wreck set down
      anim.t += dt;
      const k = Math.min(1, anim.t / CRASH_S);
      s.speed = anim.v0 * (1 - smoothstep(0, 0.8, k));
      const [fx, fz] = s.forward();
      s.x += fx * s.speed * dt; s.z += fz * s.speed * dt;
      s.y = Math.max(s.under ? land.ground(s.x, s.z) + s.keel * 0.4 : scene.canopy(s.x, s.z) - 6, anim.y0 - 14 * k * k);
      s.pitch = anim.p0 + (0.35 - anim.p0) * smoothstep(0, 0.4, k) + Math.sin(anim.t * 13) * 0.04 * (1 - k);
      s.bank = anim.b0 + anim.roll * 0.7 * smoothstep(0, 0.7, k);
      shake = Math.max(shake, 0.35 * (1 - k));
      if (anim.t > CRASH_S * 0.55 && !anim.dark) { anim.dark = true; veil?.classList.add('on'); }
      if (k >= 1 && !anim.sent) {
        anim.sent = true;
        const ux = Math.round((s.x / M) * UNIT), uy = Math.round((s.z / M) * UNIT);
        const [x, y, fx2, fy2] = crashSite({ content }, ux, uy, Math.round(Math.sin(s.heading) * 1024), Math.round(Math.cos(s.heading) * 1024), small());
        s.stand((x / UNIT) * M, (y / UNIT) * M, headingOf(fx2, fy2), scene.groundY(x / UNIT, y / UNIT));
        s.setGear(1); s.setRamp(0); s.lift = Math.min(10, flying().high);
        send([C.SHIP, 0, SHIP_DO.CRASH, x, y, fx2, fy2, anim.part]);
      }
      if (anim.sent && anim.t > CRASH_S + 4) {
        // the host said no: up out of the trees, and on
        anim = null; veil?.classList.remove('on');
        s.y = scene.canopy(s.x, s.z) + 20; s.hold = s.y; s.vy = 0; grace = GRACE_S;
        setMode('seat'); say(ui.crashLost);
      }
    } else if (flyingNow) {
      // at the controls, or walking about while it flies on by itself
      const atSeat = mode === 'seat';
      const [r, f] = atSeat ? input.axes() : [0, 0];
      // S eases the throttle down to a hover, W back up; W held at full throttle boosts
      if (f < -0.5) throttle = Math.max(0, throttle - THROTTLE_RATE * dt);
      else if (f > 0.5 && throttle < 1) throttle = Math.min(1, throttle + THROTTLE_RATE * dt);
      const boosting = f > 0.5 && throttle >= 1;
      const climb = atSeat ? (input.down('Space') ? 1 : 0) - (input.down('ShiftLeft') || input.down('ShiftRight') ? 1 : 0) : 0;
      // the fog past the map's edge is too thick: well out past it, the ship turns back by itself
      // toward the nearest point of the map
      const fl0 = flying();
      const cx = clamp(s.x, 0, content.map.w * M), cz = clamp(s.z, 0, content.map.h * M), far = Math.hypot(s.x - cx, s.z - cz);
      // (a worn side drags it toward that side)
      let steer = clamp(r + fl0.pull, -1, 1);
      if (far > 250) {
        const home = Math.atan2(cx - s.x, cz - s.z), d = angleDelta(s.heading, home);
        steer = clamp(-d * 2, -1, 1);
        throttle = Math.max(throttle, 0.5);
        if (now - warned > 6000) { warned = now; say(ui.tooFarOut); }
      }
      const fl = fl0;
      fl.throttle = throttle;
      if (s.assist !== assist) s.setAssist(assist, scene.canopy, fl.high);
      const depth = s.fly(dt, steer, boosting, climb, fl, scene.canopy, land);
      if (climb > 0 && s.atCeiling && now - warned > 6000) { warned = now; say(s.under ? ui.ceilingSmall : ui.ceiling); }
      if (depth > 0) touched(depth, s, time);
      audio.engine?.(mode === 'crash' ? 0 : s.boost);
      if (atSeat) showFlight(s);
      if (mode !== 'crash' && wearNow() >= sh.most && now - warned > 8000) { warned = now; say(ui.hullFailing); flashPart(ENGINE); }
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
    // how fast it is going, 0 to 1, for the camera's width (a boost counts the most)
    const rush = flyingNow ? clamp(s.speed / 45, 0, 1) * 0.6 + s.boost * 0.4 : 0;
    const jolt = (v) => shake > 0.005 && v.set(v.x + (Math.random() - 0.5) * shake, v.y + (Math.random() - 0.5) * shake, v.z + (Math.random() - 0.5) * shake);
    if ((mode === 'seat' || anim) && cam === 'chase') {
      // (a small craft's camera close behind it and low, under the crowns with it)
      const k = s.scale / SHIP_SCALE;
      const [fx, fz] = s.forward(), back = 24 * Math.max(0.3, k) + Math.max(0, s.H.extra) * s.scale + s.boost * 8 * Math.max(0.3, k);
      tmp.set(s.x - fx * back, s.y + (s.under ? 3.2 : 9), s.z - fz * back);
      tmp2.set(s.x + fx * 60, s.y - (s.under ? 1.5 : 0), s.z + fz * 60);
      jolt(tmp);
      scene.look(tmp, tmp2, 58 + rush * 8);
    } else {
      const eye = mode === 'cabin' ? tmp.set(fp.x, EYE, fp.z) : tmp.copy(s.perch || interior.seatEye);
      const cp = Math.cos(input.pitch), sp = Math.sin(input.pitch);
      tmp2.set(eye.x + Math.sin(input.yaw) * cp, eye.y - sp, eye.z + Math.cos(input.yaw) * cp);
      s.toWorld(eye); s.toWorld(tmp2);
      jolt(eye);
      // the view widens as it goes faster, and more on a boost: the land runs out past its edges
      scene.look(eye, tmp2, 74 + (mode === 'seat' ? rush * 12 : 0), up);
    }
    if (interior && (now | 0) % 500 < dtMs) interior.drawScreen(name(mine.design), 1 - wearNow() / sh.most, mine.ups, flyingNow);
    return true;
  }

  // What E would do now, inside (for the hint).
  function hint() {
    if (mode === 'seat' && small()) return mine.aboard === SHIP_STATE.FLYING ? '' : ui.takeOff;
    if (mode === 'seat') return mine.aboard === SHIP_STATE.FLYING ? ui.standUp : '';
    const s = spot();
    return s ? spotLabel(s) : '';
  }

  function key(code) {
    if (mode === 'crash' && code === 'KeyL') return true;
    if (code === 'KeyC' && (mode === 'seat' || anim)) { cam = cam === 'chase' ? 'eyes' : 'chase'; return true; }
    // landed, from the seat or anywhere in the cabin: out
    if (code === 'KeyL' && (mode === 'seat' || mode === 'cabin') && mine.aboard === SHIP_STATE.ABOARD) { send([C.SHIP, 0, SHIP_DO.LEAVE]); return true; }
    if (code === 'KeyL' && mode === 'seat') { tryLand(); return true; }
    if (code === 'KeyV' && mode === 'seat') {
      assist = !assist;
      try { globalThis.localStorage?.setItem(ASSIST_KEY, assist ? 'on' : 'off'); } catch { /* no storage */ }
      say(assist ? ui.assistOn : ui.assistOff);
      showAssist();
      return true;
    }
    return false;
  }

  // the keys for each mode, for the help line
  function keys() {
    if (mode === 'seat' && small()) return mine.aboard === SHIP_STATE.FLYING ? ui.keysPerchFlying : ui.keysPerch;
    if (mode === 'seat') return mine.aboard === SHIP_STATE.FLYING ? ui.keysSeat : ui.keysSeatLanded;
    if (mode === 'cabin') return mine.aboard === SHIP_STATE.FLYING ? ui.keysCabinFlying : ui.keysCabin;
    return null;
  }

  return {
    onShip, onHangar, update, use, hint, key, keys, targets, blocked, openHangar,
    setYou(p) { you = p; },
    // the title's Fly: take off as soon as we are aboard
    flyWhenAboard() { flyOnBoard = true; },
    get cabin() { return { at: fp, spots: interior?.spots }; },
    // you have built a ship (some quests wait for one: systems/quest.js)
    get hasShip() { return !!mine.owned; },
    get mode() { return mode; },
    // in the air (your ship flying, or taking off, landing, coming down): where it is in tiles
    // and its heading (0 faces +z, growing toward +x); null on the ground
    get air() {
      const e = own();
      if (!e || mode === 'foot' || (mine.aboard !== SHIP_STATE.FLYING && !anim)) return null;
      return { x: e.ship.x / M, y: e.ship.z / M, heading: e.ship.heading };
    },
    // at the controls in the air: the landing below or near, for the strip (see landingSpot)
    landing(now) {
      if (mode !== 'seat' || mine.aboard !== SHIP_STATE.FLYING) return undefined;
      const sp = landingNow(now), e = own();
      if (!sp || !e) return null;
      return Math.hypot((sp[0] / UNIT) * M - e.ship.x, (sp[1] / UNIT) * M - e.ship.z);
    },
    get aboard() { return mode !== 'foot'; },
    get hangarOpen() { return !!hangarUi?.on; },
    // mending a part (repair.js): what, and how far along, for the hint line; '' when not
    get busy() { return repair.busy; },
    // Esc: shuts the bench's panel or the computer's if one is open, or stops the mending
    // (true), else the menu may have it
    escape() { if (hangarUi?.on) { hangarUi.close(); return true; } return repair.escape(); },
    // a player whose ship they are inside, or flying: not drawn on the land
    hides(who) { const st = states.get(who); return st === SHIP_STATE.ABOARD || st === SHIP_STATE.FLYING; },
    get mine() { return mine; },
    ships,
  };
}
