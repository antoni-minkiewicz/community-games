// Mending a ship, part by part (the rules: sim/systems/ship.js; the parts: sim/content.js, PARTS).
//
// In the air the flight panel carries a small plan of the ship, seen from above, each part lit
// by how worn it is (whole, worn, badly worn, broken), and the part that just met the trees
// flashes. On the ground, beside your ship's door, stands its computer: E on it opens a page
// that says what is broken, what each part takes to mend and whether you carry it, and where
// on the ship it is. A marker hangs over each worn part, and a broken one smokes. Walk to it
// and press E: mending takes a few moments standing still, sparks at the hull, and it is done.

import * as THREE from 'three';
import { C, SHIP_DO } from '../protocol.js';
import { UNIT, dist } from '../sim/motion.js';
import { PARTS } from '../sim/content.js';

const MEND_S = 2.4; // seconds of work standing by the part
const STEP_OFF = UNIT * 0.7; // walking this far from where the work began stops it
const SHOW = 0.05; // a part worn less than this is not marked
// how a part stands, by its wear (0 to 1)
export const partState = (k) => (k >= 1 ? 'broken' : k >= 0.6 ? 'bad' : k >= 0.2 ? 'worn' : 'ok');
const COLORS = { ok: 0x91cbde, worn: 0xb9a87b, bad: 0xd9673a, broken: 0xff4a3a };

// The plan of a ship from above, nose up: its parts (data-part = PARTS index), in an SVG.
export function planSvg() {
  const shape = [
    'M20 1 L27.5 16 L12.5 16 Z', // the nose
    'M12.5 17 L19.4 17 L19.4 41 L13 41 L2 39 L2 33 Z', // the left side
    'M27.5 17 L20.6 17 L20.6 41 L27 41 L38 39 L38 33 Z', // the right side
    'M14 42 L26 42 L24 53 L16 53 Z', // the engine
  ];
  return `<svg viewBox="0 0 40 54" class="plan">${shape.map((d, k) => `<path data-part="${k}" d="${d}"/>`).join('')}</svg>`;
}
// Light the plan's parts by their wear (each 0 to 1).
export function lightPlan(svg, wear) {
  svg?.querySelectorAll('[data-part]').forEach((p) => { p.setAttribute('class', partState(wear[Number(p.dataset.part)])); });
}

export function createRepair({ scene, content, strings, panels, audio, fx, send }) {
  const M = scene.M, sh = content.ships, ui = strings.ui;
  const itemName = (i) => strings.items[content.items[i].id]?.name || '';
  const partName = (k) => ui.parts?.[PARTS[k]] || PARTS[k];
  const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

  // what mending part k takes at this wear (0 to 1), as the rules count it (mendCost)
  const costOf = (k, w) => sh.parts[k].map(([item, n]) => [item, Math.max(1, Math.ceil(n * w - 1e-9))]);
  const canPay = (cost) => cost.every(([i, n]) => panels.countItem(i) >= n);
  const costText = (cost, mark = true) => cost.map(([i, n]) => {
    const short = panels.countItem(i) < n;
    return mark ? `<span class="${short ? 'short' : ''}">${n} ${itemName(i)}</span>` : `${n} ${itemName(i)}`;
  }).join(mark ? ' · ' : ', ');

  // ------------------------------------------------------------ where things are, by the ship
  // In meters, for a landed ship s (gfx/ship/ship.js): each part's spot, beside the hull, and
  // the computer, a few steps forward of the door and out from it. door: the ramp's foot, in units.
  function spots(s, door) {
    const [fx, fz] = s.forward(), rx = -fz, rz = fx; // right of the way it faces
    const H = s.H, k = s.scale, len = H.zMax - H.zMin;
    const at = (along, across) => ({ x: s.x + fx * along + rx * across, z: s.z + fz * along + rz * across });
    const sideZ = (H.zMin + H.zMax) / 2 - len * 0.15, half = H.section(sideZ)[0] * k + 1.3;
    const parts = [at(H.zMax * k + 1.1, 0), at(sideZ * k, -half), at(sideZ * k, half), at(H.zMin * k - 1.3, 0)];
    const dx = (door[0] / UNIT) * M, dz = (door[1] / UNIT) * M;
    return { parts, computer: { x: dx + fx * 2.8 + rx * 0.8, z: dz + fz * 2.8 + rz * 0.8 } };
  }

  // ------------------------------------------------------------ what is drawn
  const glow = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const computer = new THREE.Group();
  {
    const dark = new THREE.MeshBasicMaterial({ color: 0x1b2029 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), dark);
    post.position.y = 0.5;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.1), dark);
    head.position.set(0, 1.15, 0); head.rotation.x = -0.45;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark);
    foot.position.y = 0.03;
    // its screen: drawn on a little canvas, a mark for how the ship stands (! broken, ~ worn, ok)
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 20;
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    computer.paint = (state, on) => {
      const g = cv.getContext('2d');
      g.fillStyle = '#05070b'; g.fillRect(0, 0, 32, 20);
      g.fillStyle = '#' + COLORS[state].toString(16).padStart(6, '0');
      g.fillRect(1, 1, 30, 1); g.fillRect(1, 18, 30, 1); g.fillRect(1, 1, 1, 18); g.fillRect(30, 1, 1, 18);
      if (on) {
        if (state === 'broken' || state === 'bad') { g.fillRect(15, 4, 2, 8); g.fillRect(15, 14, 2, 2); }
        else if (state === 'worn') g.fillRect(9, 9, 14, 2);
        else for (let i = 0; i < 4; i++) g.fillRect(8 + i * 4, 6 + (i % 2) * 6, 3, 2);
      }
      tex.needsUpdate = true;
    };
    computer.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
    computer.screen.position.set(0, 1.15, 0.056); computer.screen.rotation.x = -0.45;
    // a small lamp on top, to find it by in the fog
    computer.lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), glow(COLORS.ok));
    computer.lamp.position.set(0, 1.55, -0.05);
    computer.scale.setScalar(1.35);
    computer.add(post, head, foot, computer.screen, computer.lamp);
    computer.visible = false;
    scene.three.add(computer);
  }
  const markers = PARTS.map(() => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glow(COLORS.worn));
    m.scale.set(1, 1.6, 1);
    m.visible = false;
    scene.three.add(m);
    return m;
  });

  // ------------------------------------------------------------ the computer's page
  const el = document.getElementById('shipcheck');
  let open = false, shown = null; // what it was last drawn from
  function render(st) {
    if (!el || !st) return;
    const broken = [], worn = [];
    st.wear.forEach((w, k) => { if (w >= 1) broken.push(partName(k).toLowerCase()); else if (w >= SHOW) worn.push(k); });
    const list = broken.length > 1 ? `${broken.slice(0, -1).join(', ')} ${ui.and} ${broken.at(-1)}` : broken[0];
    const head = broken.length ? fill(ui.checkBroken, { parts: list }) : worn.length ? ui.checkWorn : ui.checkWhole;
    const rows = st.wear.map((w, k) => {
      const state = partState(w), whole = Math.round((1 - Math.min(1, w)) * 100);
      const pips = Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.ceil(whole / 10) ? 'on' : ''}"></i>`).join('');
      const need = w >= SHOW ? `<div class="cost">${ui.needs} ${costText(costOf(k, w))}${canPay(costOf(k, w)) ? '' : ` <span class="short">· ${ui.notEnough}</span>`}</div><div class="muted">${ui.partWhere[PARTS[k]]}</div>` : '';
      return `<div class="crow ${state}"><div class="cname"><b>${partName(k)}</b><span class="cstate">${ui.partStates[state]}</span></div><div class="track ctrack">${pips}</div>${need}</div>`;
    }).join('');
    el.innerHTML = `<div class="hhead"><b>${ui.computer} · ${st.name}</b><button class="btn ghost" data-do="close">${ui.close}</button></div>`
      + `<div class="cbody">${planSvg()}<div><p class="csum ${broken.length ? 'bad' : ''}">${head}</p><div class="crows">${rows}</div></div></div>`
      + `<p class="hnote">${broken.length || worn.length ? ui.checkHelp : ui.checkReady}</p>`;
    lightPlan(el.querySelector('svg'), st.wear);
  }
  el?.addEventListener('click', (ev) => { if (ev.target.closest('[data-do="close"]')) { audio.play('close'); close(); } });
  function close() { open = false; if (el) el.hidden = true; }

  // ------------------------------------------------------------ mending
  let mend = null; // { k, t, x, y, at: {x, z}, next }
  function startMend(k, w, at, myX, myY) {
    const cost = costOf(k, w);
    if (!canPay(cost)) {
      panels.note(fill(ui.needToMend, { need: costText(cost, false), part: partName(k).toLowerCase() }));
      audio.play('error');
      return;
    }
    close();
    mend = { k, t: 0, x: myX, y: myY, at, next: 0 };
  }

  let t0 = 0;
  // Every frame. st: { name, wear (each part 0 to 1), ship (landed, or null), door (units) } or
  // null with no ship standing; foot: walking about; me: where you stand (units).
  function update(dt, now, st, foot, myX, myY) {
    t0 += dt;
    const s = st?.ship, show = !!s && foot;
    computer.visible = show;
    if (!show) {
      for (const m of markers) m.visible = false;
      if (open) close();
      mend = null;
      return;
    }
    const sp = spots(s, st.door);
    const worst = Math.max(...st.wear), state = partState(worst);
    computer.position.set(sp.computer.x, scene.groundY(sp.computer.x / M, sp.computer.z / M), sp.computer.z);
    computer.rotation.y = s.heading - Math.PI / 2; // its screen out, away from the hull
    const blink = state === 'broken' ? (Math.sin(t0 * 7) > 0 ? 1 : 0.25) : 1;
    const face = `${state}${blink}`;
    if (face !== computer.face) { computer.face = face; computer.paint(state, blink === 1); }
    computer.lamp.material.color.setHex(COLORS[state]).multiplyScalar(blink);
    computer.lamp.rotation.y = t0 * 2;
    st.wear.forEach((w, k) => {
      const m = markers[k], p = sp.parts[k];
      m.visible = w >= SHOW;
      if (!m.visible) return;
      const g = scene.groundY(p.x / M, p.z / M), st2 = partState(w);
      m.position.set(p.x, g + 2.1 + Math.sin(t0 * 2.2 + k) * 0.15, p.z);
      m.rotation.y = t0 * 1.6 + k;
      m.material.color.setHex(COLORS[st2]);
      const pulse = st2 === 'broken' ? 1 + Math.sin(t0 * 8) * 0.25 : 1;
      m.scale.set(pulse, 1.6 * pulse, pulse);
      // a broken part smokes, and spits a spark now and then
      if (st2 === 'broken' && Math.random() < dt * 5) fx.spray(p.x, g + 0.9, p.z, 1, 0x3b3e44, { sp: 0.4, up: 1.4, life: 1600, size: 0.35, drag: 0.6, r: 0.4 });
      if (st2 === 'broken' && Math.random() < dt * 1.5) fx.spray(p.x, g + 1, p.z, 3, 0xffc070, { sp: 2.5, up: 1.5, life: 350, size: 0.06, g: -9, r: 0.2 });
    });
    if (open && (!st || dist(myX, myY, (sp.computer.x / M) * UNIT, (sp.computer.z / M) * UNIT) > content.rules.reach * 4)) close();
    if (open && now - (shown || 0) > 700) { shown = now; render(st); }
    // the work, while it goes on
    if (mend) {
      if (dist(myX, myY, mend.x, mend.y) > STEP_OFF) { panels.note(ui.mendStopped); mend = null; return; }
      mend.t += dt;
      const p = sp.parts[mend.k], g = scene.groundY(p.x / M, p.z / M);
      if (mend.t >= mend.next) {
        mend.next += 0.3;
        audio.play('scan', { progress: Math.min(1, mend.t / MEND_S) });
        fx.spray(p.x, g + 1.1, p.z, 6, 0xffd48a, { sp: 3, up: 1.2, life: 420, size: 0.07, g: -9, r: 0.3 });
      }
      if (mend.t >= MEND_S) {
        send([C.SHIP, 0, SHIP_DO.REPAIR, mend.k]);
        audio.play('chime');
        fx.spray(p.x, g + 1.2, p.z, 24, 0x91cbde, { sp: 2, up: 1.5, life: 900, size: 0.1, r: 0.6 });
        mend = null;
      }
    }
  }

  // E's targets on foot, by your landed ship: its computer, and each worn part. [{ x, y, label, go }]
  function targets(x, y, st) {
    const s = st?.ship;
    if (!s) return [];
    const sp = spots(s, st.door), out = [], reach = content.rules.reach * 2;
    const u = (p) => [(p.x / M) * UNIT, (p.z / M) * UNIT];
    const [cx, cy] = u(sp.computer);
    if (dist(x, y, cx, cy) < reach) {
      out.push({ x: cx, y: cy, label: ui.computer, go: () => {
        if (open) { close(); audio.play('close'); return; }
        open = true; shown = performance.now(); render(st); el.hidden = false; audio.play('open');
      } });
    }
    st.wear.forEach((w, k) => {
      if (w < SHOW) return;
      const [px, py] = u(sp.parts[k]);
      if (dist(x, y, px, py) >= reach) return;
      out.push({ x: px, y: py, label: `${fill(ui.mendPart, { part: partName(k).toLowerCase() })} · ${costText(costOf(k, w), false)}`, go: () => startMend(k, w, sp.parts[k], x, y) });
    });
    return out;
  }

  return {
    update, targets, close, planSvg, lightPlan, partName,
    get open() { return open; },
    // the work going on, for the hint line: what, and how far along
    get busy() { return mend ? `${fill(ui.mending, { part: partName(mend.k).toLowerCase() })} ${Math.min(100, Math.round((mend.t / MEND_S) * 100))}%` : ''; },
    escape() { if (open) { close(); return true; } if (mend) { mend = null; return true; } return false; },
  };
}
