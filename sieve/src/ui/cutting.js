// While one cuts: the line to follow, lit behind the light that runs along it, and under it in words which cut this is, how it goes, and that one may let go or begin it again.
//   state.cut: null | { live, pts: [[x, y] ..] and head (CSS pixels), k 0..1 of this line, a, on, waits, fine, i, n, grades, begun, learn, use, redo: keys, said: { grade, last } | { text } | null }      game/cutting.js
import { el, clear, key } from './dom.js';
import { fade } from './signs.js';
import { FINE } from './pix.js';
import { GRADES, gradeOf } from '../craft/cut.js';

const INK = ['#ff9674', '#ffe2b0', '#9cf0dc'], EDGE = 'rgba(7,8,12,.8)', PALE = '#f0f2e8', TELL = ['Rough so far', 'Good', 'Very good'];
export class CutSign {
  constructor(hud) { this.hud = hud; this.cv = el('canvas', 'px cutline', hud.root); this.cv.setAttribute('aria-hidden', 'true'); this.root = el('div', 'cutsay', hud.root); this.root.setAttribute('role', 'status'); this.k = ''; }
  update(t, s, calm) { const live = !!s?.live && s.pts.length > 1; fade(this.cv, live); fade(this.root, !!s); if (!s) { this.k = ''; return; } if (live) this._line(t, s, calm); this._say(s); }
  _line(t, s, calm) {
    this.cv.classList.toggle('smooth', FINE.on); if (FINE.on) return this._fine(t, s, calm);
    const { ui } = this.hud, { W, H, u } = ui, cv = this.cv; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = `calc(var(--u) * ${W})`; cv.style.height = `calc(var(--u) * ${H})`; } const c = cv.getContext('2d'), P = s.pts, n = P.length - 1, at = s.k * n, px = (v) => Math.round(v / u); c.clearRect(0, 0, W, H); c.globalAlpha = s.a;
    const dots = []; for (let i = 0; i < n; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], m = Math.min(400, Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / u))); for (let j = 0; j < m; j++) dots.push([px(x0 + (x1 - x0) * j / m), px(y0 + (y1 - y0) * j / m), i + j / m]); }
    c.fillStyle = EDGE; for (const [x, y] of dots) c.fillRect(x - 1, y - 1, 4, 4); const ink = INK[gradeOf(s.fine)], off = !s.on && !s.waits; dots.forEach(([x, y, i], j) => { if (i <= at) { c.fillStyle = ink; c.fillRect(x, y, 2, 2); } else if (j % 5 < 3) { c.fillStyle = PALE; c.fillRect(x, y, 2, 2); } });
    const ex = px(P[n][0]), ey = px(P[n][1]); for (const [col, g] of [[EDGE, 3], [PALE, 2], [EDGE, 0]]) { c.fillStyle = col; c.fillRect(ex - g, ey - g, 2 + g * 2, 2 + g * 2); }          // here it ends
    if (s.head) { const x = px(s.head[0]), y = px(s.head[1]), r = (s.waits ? 7 : 5) + (calm ? 0 : Math.round(Math.sin(t * (off ? 18 : 6)))); for (const [w, col] of [[3, EDGE], [1, off ? INK[0] : '#fff']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x + 1, y + 1, r, 0, Math.PI * 2); c.stroke(); } c.fillStyle = off ? INK[0] : '#fff'; c.fillRect(x, y, 3, 3); }
    const x = W >> 1, y = H >> 1; for (const [g, col] of [[1, EDGE], [0, '#fff']]) { c.fillStyle = col; for (const [a, b, w, h] of [[-6, 0, 4, 1], [3, 0, 4, 1], [0, -6, 1, 4], [0, 3, 1, 4]]) c.fillRect(x + a - g, y + b - g, w + g * 2, h + g * 2); }          // where one aims
  }
  // in the drawn look: lines and rings, as fine as the screen
  _fine(t, s, calm) {
    const { W, H, u } = this.hud.ui, k = FINE.k, cv = this.cv, w = Math.round(W * k), h = Math.round(H * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = `calc(var(--u) * ${W})`; cv.style.height = `calc(var(--u) * ${H})`; } const c = cv.getContext('2d'), P = s.pts.map(([x, y]) => [x / u, y / u]), n = P.length - 1, at = s.k * n, i = Math.min(n - 1, Math.floor(at)), f = at - i, mid = [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f], off = !s.on && !s.waits;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = s.a; c.lineJoin = c.lineCap = 'round'; const way = (L, wide, col) => { c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); for (const p of L) c.lineTo(p[0], p[1]); c.stroke(); }, ring = (x, y, r, wide, col) => { c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); };
    way(P, 3.6, EDGE); c.setLineDash([3, 3.4]); way([mid, ...P.slice(i + 1)], 1.3, PALE); c.setLineDash([]); if (at > 0) way([...P.slice(0, i + 1), mid], 1.9, INK[gradeOf(s.fine)]); const e = P[n]; ring(e[0], e[1], 2.6, 3, EDGE); ring(e[0], e[1], 2.6, 1.2, PALE);          // here it ends
    if (s.head) { const x = s.head[0] / u, y = s.head[1] / u, r = (s.waits ? 7 : 5) + (calm ? 0 : Math.sin(t * (off ? 18 : 6)) * 0.8), col = off ? INK[0] : '#fff'; ring(x, y, r, 2.8, EDGE); ring(x, y, r, 1.1, col); c.fillStyle = col; c.beginPath(); c.arc(x, y, 1.4, 0, Math.PI * 2); c.fill(); }
    for (const [wide, col] of [[2.6, EDGE], [1, '#fff']]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) way([[W / 2 + a * 3, H / 2 + b * 3], [W / 2 + a * 6.5, H / 2 + b * 6.5]], wide, col);          // where one aims
  }
  _say(s) {
    const touch = this.hud.ui.touchscreen, off = s.live && !s.on && !s.waits, now = gradeOf(s.fine), sd = s.said, k = `${s.live}|${s.i}|${s.n}|${s.grades.join('')}|${off}|${now}|${s.waits}|${s.begun}|${s.learn}|${sd?.grade}${sd?.last}${sd?.text}|${s.use}${touch}`; if (k === this.k) return; this.k = k; const r = clear(this.root), row = (cls) => el('div', cls, r), ink = (e, i) => { e.style.color = INK[i]; };
    const top = row('cuthead'); if (sd?.last) { ink(el('b', '', top, `${GRADES[sd.grade].name} cut`), sd.grade); el('span', '', top, 'It is through. You can let go'); return; }
    if (sd?.text) el('b', '', top, sd.text); else if (sd) ink(el('b', '', top, `${GRADES[sd.grade].name} cut`), sd.grade); else if (!s.live) el('b', '', top, 'Paused'); else if (s.waits) el('b', '', top, 'Aim at the ring'); else ink(el('b', '', top, off ? 'Off the line' : TELL[now]), off ? 0 : now);
    const line = row('cutrow'); if (s.n > 1) { el('span', '', line, `Cut ${s.i + 1} of ${s.n}`); const d = el('span', 'cutdots', line); for (let i = 0; i < s.n; i++) { const o = el('i', i === s.i ? 'now' : '', d); if (s.grades[i] !== undefined) o.style.background = INK[s.grades[i]]; } } else el('span', '', line, s.live ? 'Follow the line' : 'What you cut stays cut'); if (s.live && s.learn) el('div', 'cutrow', r, 'Good cuts give more pieces');
    const keys = row('cutkeys'), a = el('span', '', keys); if (s.live) el('span', '', a, 'Let go to pause'); else if (touch) el('span', '', a, 'Hold use to go on'); else { el('span', '', a, 'Hold'); key(a, s.use); el('span', '', a, 'to go on'); } if (!s.begun) return;
    if (!touch) { const b = el('span', '', keys); key(b, s.redo); el('span', '', b, 'cut again'); return; }
    const b = el('button', 'cutagain', keys, 'cut again'), say = (o) => this.hud.ui.input?.touch?.(o); b.type = 'button'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); say({ press: 'alt1' }); say({ release: 'alt1' }); });
  }
}
