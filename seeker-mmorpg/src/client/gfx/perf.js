// ?perf in the address logs, every two seconds, the frame time, the draw's time on the CPU
// and (where the browser can time it) on the GPU, and the draw calls and triangles; and once,
// how long after the scene's build began the first frame was drawn. With ?perf&eye=200 the
// eye is lifted that many meters and looks level, to see far (a look for testing only).
import { Vector3 } from 'three';
import { U } from './materials.js';

export function createPerf(renderer, t0) {
  const q0 = new URLSearchParams(location.search);
  if (!q0.has('perf')) return { begin() {}, end() {} };
  const eye = Number(q0.get('eye')) || 0, dir = new Vector3();
  const gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const dts = [], cpus = [], gpus = [];
  let q = null, busy = null, c0 = 0, first = true;
  const mid = (a) => (a.sort((x, y) => x - y)[a.length >> 1] || 0).toFixed(1);
  return {
    begin(camera) {
      if (eye) {
        camera.getWorldDirection(dir); dir.y = 0;
        camera.position.y += eye;
        camera.lookAt(dir.normalize().add(camera.position));
        U.uCamPos.value.copy(camera.position);
      }
      c0 = performance.now();
      if (timer && !busy) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
    },
    end(dt, size) {
      if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); busy = q; q = null; }
      cpus.push(performance.now() - c0); dts.push(dt);
      if (first) { first = false; console.log(`scene first frame ${Math.round(performance.now() - t0)} ms after the build began`); }
      if (busy && gl.getQueryParameter(busy, gl.QUERY_RESULT_AVAILABLE)) { gpus.push(gl.getQueryParameter(busy, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(busy); busy = null; }
      if (dts.length < 120) return;
      const info = renderer.info.render;
      console.log(`frame ms p50 ${mid(dts)}, draw cpu ${mid(cpus)} gpu ${timer ? mid(gpus) : '?'}, ${info.calls} calls, ${(info.triangles / 1000).toFixed(0)}k triangles, ${size}`);
      dts.length = cpus.length = gpus.length = 0;
    },
  };
}
