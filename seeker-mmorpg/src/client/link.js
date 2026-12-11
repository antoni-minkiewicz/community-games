// The one door to the host: send(message), onNews(fn). Here the host is a worker in the page;
// later it is also a socket to a friend's computer, and nothing above this file knows which.
// ?lag=150 in the address delays every message both ways, to feel a slow connection.

export function connect({ lag = 0, map = null, land = false } = {}) {
  const url = new URL('../solo.worker.js', import.meta.url);
  if (map) url.searchParams.set('map', map); // a test map (src/test-map.js)
  if (land) url.searchParams.set('land', ''); // the land's window (src/test-map.js)
  const worker = new Worker(url, { type: 'module' });
  let onNews = null, onControl = null;
  const early = [];
  const later = (fn) => (lag ? setTimeout(fn, lag) : fn());
  worker.onmessage = (e) => later(() => {
    const d = e.data;
    if (d.t === 'news') { if (onNews) onNews(d.text); else early.push(d.text); }
    else if (onControl) onControl(d);
  });
  worker.onerror = (e) => { if (onControl) onControl({ t: 'trouble', why: e.message || 'the game could not start', fatal: true }); };
  return {
    send(msg) { later(() => worker.postMessage({ t: 'send', m: msg })); },
    onNews(fn) { onNews = fn; for (const t of early.splice(0)) fn(t); },
    onControl(fn) { onControl = fn; },
    control(d) { worker.postMessage(d); },
    close() { worker.terminate(); },
  };
}
