// Draws one moment of the match from above. Upright on a phone held upright, lying down on a wide screen.
import { LEN, WID } from './sim.js';
export class View {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.trail = []; new ResizeObserver(() => this.size()).observe(cv); this.size(); }
  size() {
    const r = this.cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2.5); if (!r.width) return; this.w = r.width; this.h = r.height; this.cv.width = r.width * k; this.cv.height = r.height * k; this.k = k;
    this.up = r.height > r.width * .95; const L = this.up ? r.height : r.width, W = this.up ? r.width : r.height, s = this.s = Math.min(L / (LEN + 5), W / (WID + 4)); this.ox = (L - LEN * s) / 2; this.oy = (W - WID * s) / 2; this.bg = null;
  }
  at(x, y) { return this.up ? [this.oy + y * this.s, this.h - this.ox - x * this.s] : [this.ox + x * this.s, this.oy + y * this.s]; }
  grass() {
    const c = this.bg = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d'); g.scale(this.k, this.k); g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, this.w, this.h);
    const box = (x, y, w, h) => { const [a, b] = this.at(x, y), [p, q] = this.at(x + w, y + h); return [Math.min(a, p), Math.min(b, q), Math.abs(p - a), Math.abs(q - b)]; };
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#2b8449' : '#317f45'; g.fillRect(...box(i * LEN / 12, 0, LEN / 12 + .1, WID)); }
    g.strokeStyle = '#ffffffd0'; g.lineWidth = Math.max(1.2, this.s * .16); const R = (...a) => g.strokeRect(...box(...a)), arc = (x, y, r, a, b) => { const [u, v] = this.at(x, y), t = this.up ? -Math.PI / 2 : 0; g.beginPath(); g.arc(u, v, r * this.s, a + t, b + t); g.stroke(); };
    R(0, 0, LEN, WID); R(0, 0, LEN / 2, WID); R(0, 13.84, 16.5, 40.32); R(LEN - 16.5, 13.84, 16.5, 40.32); R(0, 24.84, 5.5, 18.32); R(LEN - 5.5, 24.84, 5.5, 18.32); arc(LEN / 2, 34, 9.15, 0, 7); arc(11, 34, 9.15, -.93, .93); arc(LEN - 11, 34, 9.15, Math.PI - .93, Math.PI + .93);
    g.fillStyle = '#ffffff90'; g.fillRect(...box(-1.9, 30.34, 1.9, 7.32)); g.fillRect(...box(LEN, 30.34, 1.9, 7.32)); R(-1.9, 30.34, 1.9, 7.32); R(LEN, 30.34, 1.9, 7.32);
  }
  draw(A, B, f, kits, mark) {
    if (!this.w) return; if (!this.bg) this.grass(); const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0); g.scale(this.k, this.k);
    const same = B.half === A.half && B.pl === A.pl, mix = i => same ? A.p[i] + (B.p[i] - A.p[i]) * f : A.p[i], r = Math.max(8.5, Math.min(15, this.s * 1.75)); g.textAlign = 'center'; g.textBaseline = 'middle';
    const bx = mix(44), by = mix(45), bz = mix(46), [u, v] = this.at(bx, by);
    this.trail.push([u, v]); if (this.trail.length > 14) this.trail.shift(); if (this.trail.length > 1 && Math.hypot(u - this.trail.at(-2)[0], v - this.trail.at(-2)[1]) > 60) this.trail = [[u, v]];
    g.lineCap = 'round'; for (let i = 1; i < this.trail.length; i++) { g.strokeStyle = `rgba(255,255,255,${i / 32})`; g.lineWidth = r * .4; g.beginPath(); g.moveTo(...this.trail[i - 1]); g.lineTo(...this.trail[i]); g.stroke(); }
    A.pl.forEach((q, i) => { if (A.off & 1 << i) return; const [x, y] = this.at(mix(i * 2), mix(i * 2 + 1)), K = q.gk ? kits[q.team].gk : kits[q.team];
      g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x + 1, y + r * .35, r, r * .9, 0, 0, 7); g.fill(); g.fillStyle = K.c; g.strokeStyle = A.own === i ? '#ffd21f' : K.k; g.lineWidth = A.own === i ? 3 : 1.3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = K.k; g.font = `700 ${r * 1.25}px SC,sans-serif`; g.fillText(q.no, x, y + r * .08);
      if (A.own === i || mark === q) { g.font = '600 13px SC,sans-serif'; const w = g.measureText(q.name).width + 8, X = Math.max(w / 2, Math.min(this.w - w / 2, x)); g.fillStyle = '#10231acc'; g.fillRect(X - w / 2, y - r - 18, w, 16); g.fillStyle = '#fff'; g.fillText(q.name, X, y - r - 9.5); } });
    const lift = bz * this.s * .9; g.fillStyle = '#0006'; g.beginPath(); g.arc(u + lift * .25 + 1, v + 2, r * .4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#10231a'; g.lineWidth = 1.3; g.beginPath(); g.arc(u, v - lift, r * (.42 + Math.min(.25, bz * .03)), 0, 7); g.fill(); g.stroke();
  }
}
