// The ground around the pitch, the crowd, the sky. For the eye only: nothing here touches the match.
import { rgb } from './kit.js';
const { PI, cos, sin, min, max, floor, hypot } = Math, LEN = 105, WID = 68, X0 = -36, Y0 = -22, WW = LEN + 72, HH = WID + 44, S = 8;
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join()})`; };
export const SKIES = { sun: 'Sunshine', cloud: 'Cloudy', eve: 'Evening match', rain: 'Rain', wet: 'Rain under the floodlights', snow: 'Snow' };
// the same match always has the same sky; snow only in the middle of the season
export function skyOf(seed, round) { const r = rng(seed + round * 7919); r(); const v = r(), w = round > 6 && round < 12; return w && v < .3 ? 'snow' : v < .34 ? 'sun' : v < .56 ? 'cloud' : v < .78 ? 'eve' : v < .9 ? 'rain' : 'wet'; }
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const blob = (w, col, a) => { const c = sheet(w, w), g = c.getContext('2d'), G = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); G.addColorStop(0, `rgba(${col},${a})`); G.addColorStop(1, `rgba(${col},0)`); g.fillStyle = G; g.fillRect(0, 0, w, w); return c; };

// lv 0 a village ground, 3 a full bowl. full 0..1 how many came
export class Ground {
  constructor(home, away, lv, full, sky, seed) {
    this.sky = sky; this.dark = sky === 'eve' || sky === 'wet'; this.wet = sky === 'rain' || sky === 'wet'; this.edge = lv > 1 ? '#4c5b58' : '#287d4c'; if (this.dark) this.edge = mixc(this.edge, '#060e24', .6); this.t = 0; this.jump = [0, 0]; const R = this.R = rng(seed);
    const mk = () => { const c = sheet(WW * S, HH * S), g = c.getContext('2d'); g.setTransform(S, 0, 0, S, -X0 * S, -Y0 * S); return [c, g]; }, [base, b] = mk(), [A, a] = mk(), [B, v] = mk(); this.base = base; this.men = [A, B];
    const rows = [1, 4, 8, 14][lv], ring = lv > 2, tier = lv > 2 ? 7 : 99, o0 = 5.2, step = 1.18, off = r => o0 + r * step + (r >= tier ? 1.5 : 0), snow = sky === 'snow', out = off(rows - 1) + 1.2;
    const box = (g, o, r) => { g.beginPath(); g.roundRect(-o, -o, LEN + 2 * o, WID + 2 * o, r); }, hole = () => { b.globalCompositeOperation = 'destination-out'; b.fillStyle = '#000'; b.fillRect(-3.4, -3.4, LEN + 6.8, WID + 6.8); b.globalCompositeOperation = 'source-over'; };
    b.fillStyle = lv > 1 ? '#4c5b58' : '#287d4c'; b.fillRect(X0, Y0, WW, HH);
    if (lv < 2) for (let i = 0; i < 260; i++) { const x = X0 + R() * WW, y = Y0 + R() * HH, d = max(-x, x - LEN, -y, y - WID); if (d < out + 3.5) continue; const r = 1.3 + R() * 1.8; b.fillStyle = 'rgba(8,38,22,.3)'; b.beginPath(); b.arc(x + .5, y + .7, r, 0, 7); b.fill(); b.fillStyle = snow ? '#dfe9ea' : ['#1f6a3c', '#267a45', '#2f8a4c', '#1b5d37'][floor(R() * 4)]; b.beginPath(); b.arc(x, y, r, 0, 7); b.fill(); }
    else for (let i = 0; i < 9; i++) { b.strokeStyle = 'rgba(255,255,255,.05)'; b.lineWidth = .5; box(b, out + 3 + i * 3.4, 12); b.stroke(); }
    const con = snow ? '#c9d3d4' : '#8b9796', path = (o, f) => { const w = LEN + 2 * o, h = WID + 2 * o, r = ring ? max(2, o - 1) : 0, gap = ring ? 0 : lv ? 3 : -2, st = .98;      // walks round the pitch at the distance o
      for (const [x, y, dx, dy, n] of [[-o + r, -o, 1, 0, w - 2 * r], [-o + r, WID + o, 1, 0, w - 2 * r], [-o, -o + r, 0, 1, h - 2 * r], [LEN + o, -o + r, 0, 1, h - 2 * r]]) for (let s = ring ? 0 : o + gap; s <= n - (ring ? 0 : o + gap); s += st) f(x + dx * s, y + dy * s);
      if (ring) for (const [cx, cy, q] of [[-o + r, -o + r, PI], [LEN + o - r, -o + r, -PI / 2], [LEN + o - r, WID + o - r, 0], [-o + r, WID + o - r, PI / 2]]) for (let s = st / 2; s < r * PI / 2; s += st) f(cx + cos(q + s / r) * r, cy + sin(q + s / r) * r); };
    if (lv) { const slab = (o1, o2, col) => { b.fillStyle = col; if (ring) { b.beginPath(); b.roundRect(-o2, -o2, LEN + 2 * o2, WID + 2 * o2, o2 - 1); b.fill(); } else { b.fillRect(0, -o2, LEN, o2 - o1); b.fillRect(0, WID + o1, LEN, o2 - o1); b.fillRect(-o2, 0, o2 - o1, WID); b.fillRect(LEN + o1, 0, o2 - o1, WID); } };
      if (ring) { slab(0, out + 2.6, snow ? '#eef3f3' : '#dfe5e6'); slab(0, out + .3, '#5d6a6b'); } slab(o0 - .9, out, con); if (ring) { b.strokeStyle = '#4d5a5c'; b.lineWidth = 1.2; box(b, off(tier) - 1.35, off(tier) - 2); b.stroke(); } }
    // seats and people
    const H = home, V = away, pal = c => [c.c1, c.c1, c.c1, c.c2, c.c3 || c.c2, '#f1c9a5', '#2b3440', '#e9edf0'], PH = pal(H), PV = pal(V), seat = mixc(H.c1, '#7b8788', .45);
    for (let r = 0; r < rows; r++) path(off(r), (x, y) => { const guest = x > LEN - 6 && y > WID - (ring ? 6 : 20) || x > LEN - 24 && y > WID; if (lv) { b.fillStyle = seat; b.fillRect(x - .34, y - .34, .68, .68); } if (R() > full * (lv ? 1 : .5)) return; const g = guest ? v : a, P = guest ? PV : PH, j = lv ? .12 : .5; g.fillStyle = P[floor(R() * P.length)]; g.beginPath(); g.arc(x + (R() - .5) * j, y + (R() - .5) * j, .42, 0, 7); g.fill(); });
    // boards in the colours of the home club, a rail in the village
    b.strokeStyle = lv ? H.c1 : '#e9efe9'; b.lineWidth = lv ? .8 : .22; box(b, 3.85, 0); b.stroke(); if (lv) { b.strokeStyle = H.c2; b.setLineDash([4, 9]); box(b, 3.85, 0); b.stroke(); b.setLineDash([]); }
    const masts = [[-12, -12], [LEN + 12, -12], [-12, WID + 12], [LEN + 12, WID + 12]]; if (this.dark || lv > 1) for (const [x, y] of masts) { b.fillStyle = '#39464a'; b.beginPath(); b.arc(x, y, 1.6, 0, 7); b.fill(); b.fillStyle = this.dark ? '#fffbe0' : '#cfd8da'; for (let i = 0; i < 4; i++) b.fillRect(x - 1.1 + i % 2 * 1.2, y - 1.1 + (i >> 1) * 1.2, .95, .95); }
    hole(); if (this.dark) for (const [c, q] of [[base, b], [A, a], [B, v]]) { q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(6,14,36,.6)'; q.fillRect(0, 0, c.width, c.height); q.restore(); }
    // at night the lamps glow, the first rows catch their light, and somebody always takes a picture
    this.flash = []; if (this.dark) { const glow = blob(96, '255,247,208', .8), spill = b.createLinearGradient(0, -22, 0, WID + 22); b.save(); b.globalCompositeOperation = 'source-atop'; spill.addColorStop(0, 'rgba(255,246,214,0)'); spill.addColorStop(.16, 'rgba(255,246,214,.2)'); spill.addColorStop(.84, 'rgba(255,246,214,.2)'); spill.addColorStop(1, 'rgba(255,246,214,0)'); b.strokeStyle = spill; b.lineWidth = 3; box(b, 5.6, 2); b.stroke(); b.restore();
      for (const [x, y] of masts) { b.drawImage(glow, x - 9, y - 9, 18, 18); b.fillStyle = '#fffdf0'; for (let i = 0; i < 4; i++) b.fillRect(x - 1.1 + i % 2 * 1.2, y - 1.1 + (i >> 1) * 1.2, .95, .95); }
      for (let i = 0; i < 40; i++) { const o = 5.6 + R() * max(1, out - 6), s = floor(R() * 4); this.flash.push([s === 0 ? -o : s === 1 ? LEN + o : R() * LEN, s === 2 ? -o : s === 3 ? WID + o : R() * WID, R() * 9, 5 + R() * 6]); } }
    // where the grass wears off: goalmouths, the middle, the spots where they run most
    this.worn = Array.from({ length: 46 }, (_, i) => { const m = i % 3, s = i & 1; return m === 0 ? [s ? LEN - 2 - R() * 6 : 2 + R() * 6, 34 + (R() - .5) * 11, 1.5 + R() * 2] : m === 1 ? [52.5 + (R() - .5) * 14, 34 + (R() - .5) * 14, 1.2 + R() * 2] : [12 + R() * 81, 8 + R() * 52, 1 + R() * 1.8]; }).map(p => [...p, R()]);
    this.mud = blob(48, this.wet ? '86,70,38' : '148,140,72', .5); this.cloud = blob(96, '6,40,30', .34); this.lamp = blob(128, '214,255,214', .46); this.clouds = Array.from({ length: 3 }, () => [R() * 190 - 40, R() * 90 - 10, 34 + R() * 34]);
    this.drops = Array.from({ length: snow ? 80 : 90 }, () => [R(), R(), .6 + R() * .8]);
  }
  cheer(home) { this.jump[home ? 0 : 1] = 4; }
  step(dt) { this.t += dt; for (const i of [0, 1]) this.jump[i] = max(0, this.jump[i] - dt); }
  // everything that stands still goes into one picture, made anew every six minutes because the grass wears off
  bake(minute) {
    const c = this.pic ??= sheet(WW * S, HH * S), g = c.getContext('2d'), w = min(1, minute / 90) * (this.wet ? 1.25 : .8); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(S, 0, 0, S, -X0 * S, -Y0 * S);
    if (this.dark) { const G = g.createRadialGradient(52.5, 34, 22, 52.5, 34, 66); G.addColorStop(0, 'rgba(4,14,34,0)'); G.addColorStop(1, 'rgba(4,14,34,.62)'); g.fillStyle = G; g.fillRect(-4, -4, LEN + 8, WID + 8); for (const [x, y] of [[17, 13], [88, 13], [17, 55], [88, 55]]) g.drawImage(this.lamp, x - 27, y - 22, 54, 44); g.drawImage(this.lamp, 18, 8, 69, 52); }
    for (const [x, y, r, k] of this.worn) { const a = max(0, w - k * .35); g.globalAlpha = min(1, a) * .8; g.drawImage(this.mud, x - r, y - r, 2 * r, 2 * r); } g.globalAlpha = 1;
    if (this.sky === 'snow') { g.fillStyle = 'rgba(240,247,250,.2)'; g.fillRect(-4, -4, LEN + 8, WID + 8); } if (this.wet) { g.fillStyle = 'rgba(8,44,44,.13)'; g.fillRect(-4, -4, LEN + 8, WID + 8); }
    if (this.sky === 'sun') { g.fillStyle = 'rgba(6,40,24,.16)'; g.beginPath(); g.moveTo(-4, -4); g.lineTo(LEN + 4, -4); g.lineTo(LEN + 4, 7); g.lineTo(-4, 13); g.fill(); }
    for (const m of [this.base, ...this.men]) g.drawImage(m, X0, Y0, WW, HH);
  }
  // in metres, on the grass, under the players
  under(g, minute) {
    const b = floor((parseInt(minute) || 0) / 6); if (b !== this.at) { this.at = b; this.bake(b * 6); } g.drawImage(this.pic, X0, Y0, WW, HH);
    if (this.sky === 'cloud' || this.sky === 'rain') for (const c of this.clouds) { const x = (c[0] + 40 + this.t * 1.6) % 190 - 60; g.drawImage(this.cloud, x, c[1] - c[2] / 2, c[2] * 1.5, c[2]); }
    this.men.forEach((m, i) => { const j = this.jump[i]; if (j) g.drawImage(m, X0 + sin(this.t * 17) * .16 * min(1, j), Y0 - Math.abs(sin(this.t * 11)) * .6 * min(1, j), WW, HH); });
    const wild = max(...this.jump) > 0; g.fillStyle = '#ffffff'; for (const [x, y, p, q] of this.flash) if ((this.t * (wild ? 4 : 1) + p) % q < .13) { g.beginPath(); g.arc(x, y, .75, 0, 7); g.fill(); }
  }
  // in pixels, in front of everything
  over(g, w, h) {
    if (this.wet) { g.strokeStyle = 'rgba(225,240,255,.3)'; g.lineWidth = 1.1; g.beginPath(); for (const [x, y, v] of this.drops) { const Y = (y + this.t * 1.5 * v) % 1.1 * h, X = ((x - this.t * .12 * v) % 1 + 1) % 1 * w; g.moveTo(X, Y); g.lineTo(X - 2.5 * v, Y - 17 * v); } g.stroke(); }
    else if (this.sky === 'snow') { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); for (const [x, y, v] of this.drops) { const Y = (y + this.t * .13 * v) % 1.05 * h, X = ((x + sin(this.t * .8 + y * 9) * .02) % 1 + 1) % 1 * w; g.moveTo(X + 1.8 * v, Y); g.arc(X, Y, 1.8 * v, 0, 7); } g.fill(); }
  }
}
