import * as THREE from 'three';

// Renders the world at a low resolution and lets the browser scale the canvas up by a
// whole number with nearest-neighbor sampling (CSS image-rendering: pixelated): the
// Seeker's pixel look, and a tiny GPU bill. Adapted from Soundings
// (community-games/soundings/src/render/renderer.js, MIT OR Apache-2.0).

THREE.ColorManagement.enabled = false;

const TALL = 300; // about this many art pixels tall in landscape

export function createPixelRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const st = { renderer, width: 1, height: 1, scale: 4, dirty: true, bias: 0, ft: [], win: 0, good: 0 };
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
    const tall = Number(new URLSearchParams(location.search).get('pixels')) || TALL;
    let scale = Math.max(1, Math.round(Math.min(devH / tall, devW / (tall * 0.62))));
    // the interface's pixel (--u in style.css): one world pixel on screen, as it is before
    // a slow device makes the world's pixels bigger, and never under two CSS pixels
    const u = Math.max(2, Math.round(scale / dpr));
    if (u !== st.uiUnit) { st.uiUnit = u; document.documentElement.style.setProperty('--u', u + 'px'); }
    scale = Math.max(1, Math.min(12, scale + st.bias));
    const w = Math.ceil(devW / scale), h = Math.ceil(devH / scale), css = scale / dpr;
    if (w !== st.width || h !== st.height || css !== st.css) {
      Object.assign(st, { scale, width: w, height: h, css });
      renderer.setSize(w, h, false);
      canvas.style.width = `${w * css}px`;
      canvas.style.height = `${h * css}px`;
      st.onResize?.(w, h);
    }
  };

  // Lowers the resolution while the device struggles, and wins it back later.
  st.adapt = (ms, now) => {
    st.ft.push(ms); st.win += ms;
    if (st.win < 2000) return;
    st.win = 0;
    const s = st.ft.sort((a, b) => a - b); st.ft = [];
    const p50 = s[Math.floor(s.length * 0.5)], p90 = s[Math.floor(s.length * 0.9)];
    if (p50 > 23 && st.bias < 3) { st.bias++; st.good = 0; st.lock = now + 60000; st.dirty = true; }
    else if (p90 < 18.5 && st.bias > 0) { if ((st.good += 2) >= 20 && now > (st.lock || 0)) { st.bias--; st.good = 0; st.dirty = true; } }
    else st.good = 0;
  };

  st.render = (scene, camera) => {
    if (st.dirty) st.resize();
    renderer.render(scene, camera);
  };
  return st;
}
