// Keys, mouse and touch. WASD or the arrows to move (W is away from the camera), drag to turn
// the camera, wheel or pinch to come closer, E to use, Space to jump, Tab for the next creature to lock on to
// (Esc, F and H belong to the menu: menu.js). On a touch screen the lower left of
// the screen is a stick and the rest turns the camera.

const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export function createInput(canvas, stick) {
  const keys = new Set();
  const st = { fp: false, yaw: 0.5, pitch: 0.42, dist: 7, onUse: null, onJump: null, onClick: null, onChat: null, onKey: null, look: 1, paused: false };
  let sx = 0, sy = 0; // the stick, each -1 to 1
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };

  window.addEventListener('keydown', (e) => {
    if (st.paused || typing() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (MOVE[e.code]) { keys.add(e.code); e.preventDefault(); return; }
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE') { e.preventDefault(); st.onUse?.(); }
    else if (e.code === 'Space') { e.preventDefault(); st.onJump?.(); }
    else if (e.code === 'Enter') { e.preventDefault(); st.onChat?.(); }
    else if (e.code === 'Tab') { e.preventDefault(); st.onKey?.(e.code); }
    else st.onKey?.(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  const pts = new Map();
  let stickId = null, pinch = 0;
  const knob = stick?.firstElementChild;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0 };
    pts.set(e.pointerId, p);
    if (e.pointerType === 'touch' && stickId === null && e.clientX < window.innerWidth * 0.45 && e.clientY > window.innerHeight * 0.35) {
      stickId = e.pointerId;
      if (stick) { stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); }
    }
    pinch = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.far = Math.max(p.far, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (e.pointerId === stickId) {
      let ax = (p.x - p.x0) / 48, ay = (p.y - p.y0) / 48;
      const l = Math.hypot(ax, ay);
      if (l > 1) { ax /= l; ay /= l; }
      sx = l < 0.18 ? 0 : ax; sy = l < 0.18 ? 0 : ay;
      if (knob) knob.style.transform = `translate(${ax * 34}px, ${ay * 34}px)`;
      return;
    }
    const look = [...pts.entries()].filter(([id]) => id !== stickId).map(([, q]) => q);
    if (look.length >= 2) {
      const d = Math.hypot(look[0].x - look[1].x, look[0].y - look[1].y);
      if (pinch) st.dist = Math.max(0, Math.min(22, st.dist * (pinch / d)));
      pinch = d;
      return;
    }
    st.yaw -= dx * 0.0055 * st.look;
    st.pitch = Math.max(st.fp ? -1.3 : -0.5, Math.min(st.fp ? 1.3 : 1.45, st.pitch + dy * 0.0045 * st.look));
  });
  const up = (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    pts.delete(e.pointerId);
    pinch = 0;
    if (e.pointerId === stickId) { stickId = null; sx = 0; sy = 0; stick?.classList.remove('on'); if (knob) knob.style.transform = ''; return; }
    if (e.type === 'pointerup' && p.far < 7 && performance.now() - p.t < 450) st.onClick?.(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = st.dist < 0.7 ? (e.deltaY > 0 ? 1.2 : 0) : st.dist * Math.exp(e.deltaY * 0.0012);
    st.dist = d < 0.9 ? 0 : Math.min(22, d);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // The direction asked for, on the ground (x east, y south), or [0, 0].
  st.want = () => {
    if (st.paused) return [0, 0];
    let r = sx, f = -sy;
    if (!typing()) for (const k of keys) if (MOVE[k]) { r += MOVE[k][0]; f += MOVE[k][1]; }
    if (!r && !f) return [0, 0];
    const s = Math.sin(st.yaw), c = Math.cos(st.yaw);
    return [-s * f + c * r, -c * f - s * r];
  };
  // The keys and the stick as they are: [right, forward], each -1 to 1 (for walking inside a
  // ship and flying it, where the camera does not decide the way).
  st.axes = () => {
    if (st.paused) return [0, 0];
    let r = sx, f = -sy;
    if (!typing()) for (const k of keys) if (MOVE[k]) { r += MOVE[k][0]; f += MOVE[k][1]; }
    return [Math.max(-1, Math.min(1, r)), Math.max(-1, Math.min(1, f))];
  };
  // a key held now (Shift to sink, Space to climb)
  st.down = (code) => !st.paused && !typing() && keys.has(code);
  // the menu opens: let go of everything held
  st.pause = (on) => { st.paused = on; keys.clear(); };
  st.held = () => [...keys].some((k) => MOVE[k]) || sx !== 0 || sy !== 0;
  return st;
}
