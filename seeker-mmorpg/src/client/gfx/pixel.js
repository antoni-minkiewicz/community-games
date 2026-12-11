import * as THREE from 'three';
import { U } from './materials.js';
import { createEdge } from './edge.js';

// Renders the world at a low resolution and lets the browser scale the canvas up by a
// whole number with nearest-neighbor sampling (CSS image-rendering: pixelated): the
// Seeker's pixel look, and a tiny GPU bill. Adapted from Soundings
// (community-games/soundings/src/render/renderer.js, MIT OR Apache-2.0).

THREE.ColorManagement.enabled = false;

const TALL = 300; // about this many art pixels tall in landscape, at the standard pixel size
// The pixel sizes the menu offers, as art pixels tall (Low Pass's, with a sharper one). Auto is
// standard, made coarser for a while when the device struggles.
export const PIXELS = { auto: TALL, sharp: 480, fine: 360, standard: TALL, chunky: 216 };

export function createPixelRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  // pixels: one of PIXELS; hud: the interface's pixel against the standard world pixel; cap: a
  // frame-rate limit (0 for none), so that auto does not read a limit as a struggle
  // the pale line between a crown and what is behind it (gfx/edge.js); ?edge=0 leaves it out
  const edge = new URLSearchParams(location.search).get('edge') === '0' ? null : createEdge();
  const st = { renderer, width: 1, height: 1, scale: 4, dirty: true, bias: 0, ft: [], win: 0, good: 0, pixels: 'auto', hud: 1, cap: 0 };
  st.set = (o) => { Object.assign(st, o); if (st.pixels !== 'auto') st.bias = 0; st.dirty = true; };
  const again = () => { st.dirty = true; };
  window.addEventListener('resize', again);
  window.addEventListener('orientationchange', () => setTimeout(again, 200));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', again);

  st.resize = () => {
    st.dirty = false;
    const dpr = window.devicePixelRatio || 1;
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const devW = Math.max(1, Math.round(vw * dpr)), devH = Math.max(1, Math.round(vh * dpr));
    const fit = (tall) => Math.max(1, Math.round(Math.min(devH / tall, devW / (tall * 0.62))));
    const tall = Number(new URLSearchParams(location.search).get('pixels')) || PIXELS[st.pixels] || TALL;
    let scale = fit(tall);
    // the interface's pixel (--u in style.css): the standard world pixel times the chosen
    // interface size, whatever the world's pixel is now, rounded to whole device pixels so the
    // pixel font stays sharp, and never under 1.5 CSS pixels (2 on a touch screen)
    const least = Math.ceil((matchMedia('(pointer: coarse)').matches ? 2 : 1.5) * dpr);
    const u = Math.max(least, Math.round(fit(TALL) * st.hud)) / dpr;
    if (u !== st.uiUnit) { st.uiUnit = u; document.documentElement.style.setProperty('--u', u + 'px'); }
    // the text's pixel (--t): about four fifths of the interface's, still whole device pixels,
    // so the pixel font keeps its pixels but they are finer and the words read more easily
    const t = Math.max(Math.ceil(1.5 * dpr), Math.round(u * dpr * 0.8)) / dpr;
    if (t !== st.textUnit) { st.textUnit = t; document.documentElement.style.setProperty('--t', t + 'px'); }
    scale = Math.max(1, Math.min(12, scale + (st.pixels === 'auto' ? st.bias : 0)));
    const w = Math.ceil(devW / scale), h = Math.ceil(devH / scale), css = scale / dpr;
    if (w !== st.width || h !== st.height || css !== st.css) {
      Object.assign(st, { scale, width: w, height: h, css });
      renderer.setSize(w, h, false);
      edge?.resize(w, h);
      U.uViewH.value = h;
      canvas.style.width = `${w * css}px`;
      canvas.style.height = `${h * css}px`;
      st.onResize?.(w, h);
    }
  };

  // Lowers the resolution while the device struggles, and wins it back later. Before the
  // pixels, it sees less far: st.sights is how many steps it may step back (scene.js sets it
  // from the menu's "how far you see"), st.back how many it has, and st.onSight is told.
  st.adapt = (ms, now) => {
    if (st.pixels !== 'auto') return;
    st.ft.push(ms); st.win += ms;
    if (st.win < 2000) return;
    st.win = 0;
    const s = st.ft.sort((a, b) => a - b); st.ft = [];
    const p50 = s[Math.floor(s.length * 0.5)], p90 = s[Math.floor(s.length * 0.9)];
    const k = st.cap ? 1000 / st.cap / 16.7 : 1; // a limit makes every frame longer, on purpose
    st.back ??= 0;
    if (p50 > 23 * k && st.back < (st.sights || 0)) { st.back++; st.good = 0; st.lock = now + 60000; st.onSight?.(); }
    else if (p50 > 23 * k && st.bias < 3) { st.bias++; st.good = 0; st.lock = now + 60000; st.dirty = true; }
    else if (p90 < 18.5 * k && (st.bias > 0 || st.back > 0)) {
      if ((st.good += 2) >= 20 && now > (st.lock || 0)) {
        st.good = 0;
        if (st.bias > 0) { st.bias--; st.dirty = true; } else { st.back--; st.onSight?.(); }
      }
    } else st.good = 0;
  };

  // far: { scene, camera }, drawn first with its own depth range (the sky and the horizon);
  // its camera follows the near one. With it, the world is drawn into the edge pass's target
  // and from there onto the canvas, with a pale line where a near thing stands against a far one.
  st.render = (scene, camera, far) => {
    if (st.dirty) st.resize();
    if (!far) { renderer.render(scene, camera); return; }
    const fc = far.camera;
    fc.position.copy(camera.position);
    fc.quaternion.copy(camera.quaternion);
    if (fc.fov !== camera.fov || fc.aspect !== camera.aspect) { fc.fov = camera.fov; fc.aspect = camera.aspect; fc.updateProjectionMatrix(); }
    if (edge) renderer.setRenderTarget(edge.target);
    renderer.render(far.scene, fc);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = true;
    edge?.draw(renderer, camera);
  };
  return st;
}
