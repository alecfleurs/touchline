// The match seen from above. Between chances: where everybody stands on average and who passes to whom. At a chance: the real move, played out.
import { Plan } from './plan.js';
import { rgb, short, far } from './kit.js';
const LEN = 105, WID = 68, { PI, hypot, min, max, abs, exp, sin, cos, floor } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const cat = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export const GRASS = ['#2c8a55', '#308f59'], CHALK = 'rgba(255,255,255,.72)';
// the pitch itself, in metres, for the match and for the tactics board
const NIGHT = ['#26694f', '#2a7055'];
export function pitch(g, k, night) {
  const [G0, G1] = night ? NIGHT : GRASS; g.fillStyle = G0; g.fillRect(-6, -6, LEN + 12, WID + 12); g.fillStyle = G1; for (let i = 0; i < 10; i += 2) g.fillRect(i * 10.5, -6, 10.5, WID + 12);
  g.strokeStyle = CHALK; g.lineWidth = max(.16, 1.1 / k); const box = (x, y, w, h) => g.strokeRect(x, y, w, h), arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  box(0, 0, LEN, WID); g.beginPath(); g.moveTo(52.5, 0); g.lineTo(52.5, WID); g.stroke(); arc(52.5, 34, 9.15, 0, 7); const A = Math.acos(5.5 / 9.15);
  for (const s of [0, 1]) { g.save(); if (s) { g.translate(LEN, WID); g.rotate(PI); } box(0, 13.84, 16.5, 40.32); box(0, 24.84, 5.5, 18.32); arc(11, 34, 9.15, -A, A); arc(0, 0, 1, 0, PI / 2); arc(0, WID, 1, -PI / 2, 0); g.fillStyle = CHALK; for (const [x, y] of [[11, 34], [52.5, 34]]) { g.beginPath(); g.arc(x, y, .35, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-2.2, 30.34, 2.2, 7.32); g.strokeStyle = '#ffffff'; box(-2.2, 30.34, 2.2, 7.32); g.strokeStyle = CHALK; g.restore(); }
}
export const legCol = e => e > .78 ? '#7df0a8' : e > .68 ? '#ffd84a' : e > .62 ? '#ff9a3c' : '#ff4a36';
// the pattern of the shirt, inside the circle
function cloth(g, x, y, r, K) {
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = K.second; const b = (a, c, w, h) => g.fillRect(x + a * r, y + c * r, w * r, h * r), t = () => { g.fillStyle = K.third || K.second; };
  if (K.pat === 'stripes') { b(-.78, -1, .36, 2); t(); b(.42, -1, .36, 2); } else if (K.pat === 'hoops') { b(-1, -.8, 2, .34); t(); b(-1, .46, 2, .34); } else if (K.pat === 'halves') { b(0, -1, 1, 2); t(); b(-.09, -1, .18, 2); } else if (K.pat === 'yoke') { b(-1, -1, 2, .46); t(); b(-1, -.54, 2, .16); } else if (K.pat === 'band') { b(-1, .5, 2, .5); t(); b(-1, .38, 2, .16); } else if (K.pat === 'sash') { g.translate(x, y); g.rotate(-PI / 4); g.fillRect(-r * 1.2, r * .32, r * 2.4, r * .3); t(); g.fillRect(-r * 1.2, r * .62, r * 2.4, r * .3); } else if (K.pat === 'sleeves') { t(); b(-1, -1, .44, 2); b(.56, -1, .44, 2); } else if (K.pat === 'chevron') { for (const o of [.18, .56]) { g.beginPath(); g.moveTo(x - r, y + (o - .5) * r); g.lineTo(x, y + (o + .1) * r); g.lineTo(x + r, y + (o - .5) * r); g.lineTo(x + r, y + (o - .2) * r); g.lineTo(x, y + (o + .4) * r); g.lineTo(x - r, y + (o - .2) * r); g.fill(); t(); } } else if (K.pat === 'quarters') { b(0, -1, 1, 1); t(); b(-1, 0, 1, 1); } else if (K.pat === 'trio') { b(-1, .5, 2, .5); t(); b(-1, -1, 2, .5); } g.restore();
}
export function token(g, x, y, r, kit, no, o = {}) {
  g.fillStyle = 'rgba(8,38,22,.32)'; g.beginPath(); g.ellipse(x + r * .1, y + r * .22, r * 1.04, r, 0, 0, 7); g.fill();
  if (o.h !== undefined) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + cos(o.h) * r * 1.5, y + sin(o.h) * r * 1.5); g.arc(x, y, r * 1.05, o.h + .6, o.h - .6, true); g.fill(); }
  g.fillStyle = kit.c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (kit.pat) cloth(g, x, y, r, kit); g.lineWidth = r * .17; g.strokeStyle = o.lit ? '#ffffff' : kit.k === '#ffffff' ? 'rgba(255,255,255,.75)' : 'rgba(16,24,40,.62)'; g.stroke();
  if (o.en !== undefined) { g.lineWidth = r * .24; g.strokeStyle = 'rgba(8,38,22,.45)'; g.beginPath(); g.arc(x, y, r * 1.2, 0, 7); g.stroke(); g.strokeStyle = legCol(o.en); g.beginPath(); g.arc(x, y, r * 1.2, -PI / 2, -PI / 2 + PI * 2 * clamp(o.en, .04, 1)); g.stroke(); }      // the ring shows what is left in his legs
  if (o.yel) { g.fillStyle = '#ffd21f'; g.fillRect(x + r * .72, y - r * 1.5, r * .55, r * .78); } if (o.inj) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - r, y - r, r * .62, 0, 7); g.fill(); g.fillStyle = '#d6281c'; g.fillRect(x - r * 1.42, y - r * 1.14, r * .84, r * .28); g.fillRect(x - r * 1.14, y - r * 1.42, r * .28, r * .84); }
  g.font = `700 ${r * 1.16}px SC, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (kit.pat) { g.lineJoin = 'round'; g.lineWidth = r * .42; g.strokeStyle = kit.c; g.strokeText(no, x, y + r * .07); } g.fillStyle = kit.k; g.fillText(no, x, y + r * .07);
}
export function label(g, t, x, y, s, k = 1) { g.font = `600 ${s}px SC, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = s * .3; g.strokeStyle = `rgba(14,58,34,${.8 * k})`; g.strokeText(t, x, y); g.fillStyle = `rgba(255,255,255,${k})`; g.fillText(t, x, y); }
const KEY = e => e.type === 'goal' || e.type === 'shot' && (e.res === 'goal' || e.mode === 'pen' || e.xg > .14 || e.res === 'post' || e.res === 'save' && e.xg > .1);

// m: the match, us: our side, kits: colours by side. H: what the screen wants to know.
export class View {
  constructor(cv, m, us, kits, H) {
    Object.assign(this, { cv, g: cv.getContext('2d'), m, us, kits, H }); this.F = []; this.q = []; this.speed = 1; this.run = false; this.mode = 'map'; this.t = 0; this.clip = null; this.blend = 0; this.pos = null; this.cam = { x: 52.5, y: 34, z: 1 };
    this.cnt = new Map(); this.path = []; this.b = { x: 52.5, y: 34 }; this.hop = null; this.mom = []; this.puff = []; this.sum = new Float32Array(44); this.minute = 0; this.last = 0; this.names = true; this.held = null; this.shown = this.snap(); this.shots = []; this.open = []; this.show = null; this.replays = true; this.ground = null; this.intro = null; this.size(); this.record(); this.aim(true);
  }
  size() { const r = this.cv.getBoundingClientRect(), d = min(devicePixelRatio || 1, 2.5); this.w = max(50, r.width); this.h = max(50, r.height); if (this.cv.width !== Math.round(this.w * d) || this.cv.height !== Math.round(this.h * d)) { this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); } this.d = d;
    const up = this.h > this.w * 1.08; if (up !== this.up) { this.up = up; this.pw = up ? WID : LEN; this.ph = up ? LEN : WID; this.hop = null; this.puff = []; this.b = { x: this.pw / 2, y: this.ph / 2 }; this.cam = { x: this.pw / 2, y: this.ph / 2, z: 1 }; if (this.F.length) this.aim(true); }      // held upright, the pitch stands upright too and we attack upwards
    this.k = up ? min(this.w / 71.5, (this.h - 110) / 108) : min(this.w / 111, this.h / 71.5); }
  turn(x, y) { return this.up ? [y, LEN - x] : [x, y]; }
  // The engine is up to a minute ahead of the picture. `shown` is what the viewer has seen: score, statistics, clock. Screens read only this.
  snap() { const m = this.m; return { score: [...m.score], st: m.teams.map(t => ({ ...t.st })), min: m.minute() }; }
  release() { if (this.held) { this.mom.push(this.held); this.held = null; } this.shown = this.snap(); }
  // ---- the engine
  record() {
    const m = this.m, p = new Float32Array(47); let off = 0; m.players.forEach((q, i) => { p[i * 2] = q.x; p[i * 2 + 1] = q.y; if (q.off) off |= 1 << i; }); p[44] = m.ball.x; p[45] = m.ball.y; p[46] = m.ball.z; if (!this.pl || this.pl.some((q, i) => q !== m.players[i])) this.pl = [...m.players];
    const own = m.owner ? m.players.indexOf(m.owner) : -1; this.F.push({ p, off, pl: this.pl, half: m.half, stop: m.stop > 0, by: m.stop > 0 && m.set ? m.players.indexOf(m.set.by) : -1, kind: m.stop > 0 ? m.set?.kind : '', left: m.stop, sx: m.set?.x, sy: m.set?.y, own, k: m.kick, z: !!m.fly?.shot, acts: m.acts }); for (const s of this.open) s.L.push(this.F.at(-1)); this.open = this.open.filter(s => s.L.length < s.shot + 27); return own;
  }
  next() {   // one more minute of football; a chance in it becomes a clip
    const m = this.m, S = this.sum.fill(0), n0 = m.minute(); let n = 0, own = -1, key = null, tail = 0, side = 0; const seq = [];
    if (this.F.length > 260) this.F.splice(0, this.F.length - 200);
    for (let i = 0; !m.over && (i < 600 || tail > 0); i++) {
      m.step(); const o = this.record(); if (tail) tail--; if (m.stop <= 0) side += m.ball.x > 70 ? 1 : m.ball.x < 35 ? -1 : 0;
      if (i % 10 === 0) { m.players.forEach((q, j) => { S[j * 2] += q.x; S[j * 2 + 1] += q.y; }); n++; }
      if (o >= 0 && o !== own) { if (own >= 0 && m.players[o].team === m.players[own].team) { const a = min(o, own), k = a * 22 + max(o, own); this.cnt.set(k, (this.cnt.get(k) || 0) + 1); } own = o; seq.push(o); }
      let stop = false; const news = m.events.slice(this.seen || 0); this.seen = m.events.length; for (const e of news) { if (e.type === 'shot') { const L = this.F.slice(-96), r = { e, L, shot: L.length - 1, seen: false }; this.shots.push(r); this.open.push(r); } side += e.type === 'shot' ? e.team ? -60 : 60 : 0; this.q.push(e); if (KEY(e) && (!key || e.type === 'goal' || e.t - key.e.t < 6)) { if (!key) key = { e, at: this.F.length }; key.to = e; tail = e.type === 'goal' || e.res === 'goal' ? 26 : 20; } if (e.type === 'half' || e.type === 'full') stop = true; }
      if (stop) break; if (key && !tail) break;
    }
    this.held = { v: clamp(side / 260, -1, 1) * (this.us ? -1 : 1), min: n0 }; for (const [k, v] of this.cnt) v < .3 ? this.cnt.delete(k) : this.cnt.set(k, v * .94); this.mean = Array.from(S, v => v / max(1, n)); this.path.push(...seq.slice(-3)); if (this.path.length > 4) this.path.splice(0, this.path.length - 4); this.aim(); this.minute = m.minute();
    if (key) { const at = key.at, a = max(0, at - 50), L = this.F.slice(a, this.F.length).filter(f => f.half === key.e.half); if (L.length > 25) { const P = new Plan(); P.run(L, true); this.clip = { L, e: key.e, to: key.to, shot: at - a, t: 0, said: 0, hold: 0, cue: -1, goal: false }; } }
  }
  me(x, y) { return this.us ? this.turn(LEN - x, WID - y) : this.turn(x, y); }        // our side always plays to the right, or upwards
  aim(now) {   // where the tokens stand between chances; nobody stands on anybody
    const T = [], M = this.mean || this.F.at(-1).p; for (let j = 0; j < 22; j++) { const [x, y] = this.me(M[j * 2], M[j * 2 + 1]); T.push(x, y); } const D = 6.6;
    for (let it = 0; it < 40; it++) for (let a = 0; a < 22; a++) for (let b = a + 1; b < 22; b++) { const dx = T[b * 2] - T[a * 2], dy = T[b * 2 + 1] - T[a * 2 + 1], d = hypot(dx, dy) || .01; if (d < D) { const s = (D - d) / 2 / d; T[a * 2] -= dx * s; T[a * 2 + 1] -= dy * s; T[b * 2] += dx * s; T[b * 2 + 1] += dy * s; } } for (let i = 0; i < 44; i += 2) { T[i] = clamp(T[i], 2.5, this.pw - 2.5); T[i + 1] = clamp(T[i + 1], 3, this.ph - 3); }
    this.to = T; if (now || !this.pos) this.pos = [...T];
  }
  frame(ts) { const dt = min(.05, (ts - (this.last || ts)) / 1000); this.last = ts; if (this.run || this.show) this.ground?.step(dt); if (this.intro) { if (this.run) this.enter(dt); return this.draw(); } if (this.show) { if (this.run || !this.show.live) this.again(dt * (this.show.live ? this.speed : 1)); } else if (this.run) this.tick(dt * this.speed); this.move(dt * (this.run ? this.speed : 1)); this.draw(); }
  say(t = Infinity) { while (this.q.length && this.q[0].t <= t) { const e = this.q.shift(); if (e.type === 'shot') { const r = this.shots.find(r => r.e === e); if (r) r.seen = true; } if (e.type === 'goal') this.shown.score = [...e.score]; this.H.event(e); } }
  // ---- the teams walk out, stand in two lines and take their places
  walk() { this.intro = { t: 0 }; this.b = { x: this.pw / 2, y: this.ph / 2 }; this.enter(0); }
  enter(dt) {
    const I = this.intro, t = I.t += dt, n = [0, 0]; for (const [j, q] of this.m.players.entries()) { const mine = q.team === this.us, i = n[+mine]++, X = 52.5 + (mine ? -2.6 : 2.6), Y = 9 + i * 5, w = clamp((t * 25 - 50 + i * 5) / (Y + 8), 0, 1), [ax, ay] = this.turn(X, mix(-8, Y, w)), u = ease((t - 3.3) / 1.5); this.pos[j * 2] = mix(ax, this.to[j * 2], u); this.pos[j * 2 + 1] = mix(ay, this.to[j * 2 + 1], u); }
    if (t > 3.3 && !I.said) { I.said = 1; this.H.open?.(); } if (t >= 4.9) this.start();
  }
  start() { if (!this.intro) return; if (!this.intro.said) this.H.open?.(); this.intro = null; this.pos = [...this.to]; this.t = .3; this.H.kick?.(); }
  // ---- a shot seen again: from where the ball was won, the move drawn on the grass, slow at the shot
  play(r, live) {
    const A = r.L, t = r.e.team, half = A[r.shot].half; let a = r.shot; while (a > 0 && A[a - 1].half === half && (r.shot - a < 24 || !A[a - 1].stop && (A[a - 1].own < 0 || A[a - 1].pl[A[a - 1].own].team === t))) a--;
    const L = A.slice(a).filter(f => f.half === half).map(f => ({ ...f })), shot = r.shot - a, P = new Plan(); P.run(L, true); const by = []; let own = -1; L.forEach((f, i) => { if (i <= shot && f.own >= 0 && f.own !== own && !f.stop && f.pl[f.own].team === t) { own = f.own; by.push({ j: own, i }); } });
    this.show = { L, shot, e: r.e, t: 0, cue: -1, hold: 0, live: !!live, by, goal: r.e.res === 'goal' }; this.keep = { ...this.cam };  this.cam.z = 0; this.move(0); this.H.show?.(r.e, !!live);
  }
  again(dt) { const c = this.show, n = c.L.length - 1, slow = c.t > c.shot - 9 && c.t < c.shot + 9; c.t = min(n, c.t + dt * (slow ? 4.6 : c.t < c.shot ? 14 : 9)); for (let i = c.cue + 1; i <= c.t; i++) for (const a of c.L[i].acts) this.H.act?.(a[1], c.L[i]); c.cue = floor(c.t); if (c.goal && c.in && !c.yes) { c.yes = 1; this.ground?.cheer(c.e.team === 0); } if (c.t >= n && (c.hold += dt) > .5) this.stop(); }
  stop() { const c = this.show; if (!c) return; this.show = null; this.cam = this.keep; this.H.show?.(null, c.live); }
  tick(dt) {
    const c = this.clip; if (this.mode === 'map') { this.t -= dt; if (this.t > 0) return; if (c) { this.say(c.e.t - 5); this.shown.min = c.e.min; this.mode = 'in'; this.t = .75; this.H.chance?.(c.e); return; } this.say(); this.release(); if (this.m.over) { this.run = false; this.H.end(); return; } if (this.m.half === 2 && !this.ht) { this.ht = 1; this.run = false; this.H.half(); return; } this.next(); this.H.minute(this.shown.min); if (!this.run) return; this.t = this.clip ? .45 : .72; return; }
    if (this.mode === 'in') { this.t -= dt; this.blend = ease(1 - this.t / .75); if (this.t <= 0) { this.mode = 'clip'; this.blend = 1; } return; }
    if (this.mode === 'clip') { const n = c.L.length - 1, near = c.t > c.shot - 6 && c.t < c.shot + 9; c.t = min(n, c.t + dt * (near ? 9 : 13.5)); for (let i = c.cue + 1; i <= c.t; i++) for (const a of c.L[i].acts) this.H.act?.(a[1], c.L[i]); c.cue = floor(c.t); if (c.t > 14 && !c.said) { c.said = 1; this.H.live?.(); } if (!c.goal && c.to.type === 'goal' && c.t >= c.L.length - 26) { c.goal = true; this.shown.score = [...c.to.score]; this.H.goal(c.to); this.ground?.cheer(c.to.team === 0); this.burst(c.to.team); } if (c.t >= n) { c.hold += dt; if (c.hold > (c.goal ? 1.7 : .7)) { if (c.goal && !c.re && this.replays) { c.re = 1; const r = this.shots.findLast(r => r.e.team === c.to.team); if (r) return this.play(r, true); } this.mode = 'out'; this.t = .7; this.say(); this.release(); this.H.minute2?.(); this.hop = null; const f = c.L.at(-1), [x, y] = this.me(f.b[0], f.b[1]); this.b = { x, y }; } } return; }
    this.t -= dt; this.blend = ease(this.t / .7); if (this.t <= 0) { this.mode = 'map'; this.blend = 0; this.clip = null; this.t = .3; }
  }
  move(dt) {
    const k = 1 - exp(-dt / .55); for (let i = 0; i < 44; i++) this.pos[i] += (this.to[i] - this.pos[i]) * k;
    if (this.mode === 'map' && this.run) { if (!this.hop && this.path.length) this.hop = { j: this.path.shift(), t: 0, x: this.b.x, y: this.b.y }; const h = this.hop; if (h) { h.t += dt / .3; const u = ease(h.t); this.b.x = mix(h.x, this.pos[h.j * 2] + 2.4, u); this.b.y = mix(h.y, this.pos[h.j * 2 + 1] + 1.6, u); if (h.t >= 1.15) this.hop = null; } }
    const c = this.show || this.clip, on = this.show || c && this.mode !== 'map' && this.mode !== 'out'; const { up, pw: W, ph: H, k: K } = this; let X = W / 2, Y = H / 2, Z = 1; if (up) Y += 24 * clamp((this.h - H * K) / 160, 0, 1) / K;      // upright: the middle of the room between the bars
    if (on) { const f = c.L[min(c.L.length - 1, floor(c.t) + 4)], [x, y] = this.me(f.b[0], f.b[1]), lim = (v, a, b) => a > b ? (a + b) / 2 : clamp(v, a, b); Z = (up ? 1.4 : 1.5) * (this.show ? 1.22 : 1); const hw = min(W / 2 + 3, this.w / K / 2) / Z, hh = up ? this.h / K / 2 / Z : min(35.75, this.h / K / 2) / Z; X = lim(x, hw - 3, W + 3 - hw); Y = up ? lim(y, hh - 2 - 60 / K / Z, H + 2 - hh + 104 / K / Z) : hh > 35 ? 34 : lim(y, hh - 2, 70 - hh); } const q = this.cam.z ? 1 - exp(-dt / .38) : 1; this.cam.x += (X - this.cam.x) * q; this.cam.y += (Y - this.cam.y) * q; this.cam.z += (Z - this.cam.z) * q;
    for (const p of this.puff) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy *= .97; } this.puff = this.puff.filter(p => p.t < 1.6);
  }
  burst(t) { const K = this.kits[t], mine = t === this.us, x = mine ? 104 : 1; for (let i = 0; i < 46; i++) { const a = (mine ? PI : 0) + (Math.random() - .5) * 2.6, v = 8 + Math.random() * 26; const [px, py] = this.turn(x, 34 + (Math.random() - .5) * 7), vx = cos(a) * v, vy = sin(a) * v; this.puff.push({ x: px, y: py, vx: this.up ? vy : vx, vy: this.up ? -vx : vy, t: Math.random() * .3, c: i % 3 ? i % 3 === 1 ? K.c : K.second : K.third || '#ffffff', r: Math.random() * 3 }); } }
  // ---- the picture
  draw() {
    const { g, k, d, cam } = this, s = k * cam.z, R0 = this.show, c = R0 || (this.mode === 'map' ? null : this.clip), B = R0 ? 1 : this.blend, W2 = this.w / 2, H2 = this.h / 2; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = this.ground?.edge || '#287d4c'; g.fillRect(0, 0, this.w, this.h); g.setTransform(d * s, 0, 0, d * s, d * (W2 - cam.x * s), d * (H2 - cam.y * s)); if (this.up) { g.save(); g.transform(0, -1, 1, 0, 0, LEN); pitch(g, s, this.ground?.dark); this.ground?.under(g, this.shown.min); this.net(c, s); g.restore(); } else { pitch(g, s, this.ground?.dark); this.ground?.under(g, this.shown.min); this.net(c, s); }
    const P = this.pos, R = max(2.15, 9 / k) / (cam.z ** .8), f = c && c.L[floor(c.t)], pl = c ? f.pl : this.m.players, off = c ? f.off : this.F.at(-1).off, X = [], Y = [], Hh = [];
    let bx = this.b.x, by = this.b.y, bz = 0; if (c) { const n = c.L.length - 1, i = floor(c.t), u = c.t - i, L = c.L, at = (o, j) => L[clamp(i + o, 0, n)].s[j], ba = (o, j) => L[clamp(i + o, 0, n)].b[j]; for (let j = 0; j < 22; j++) { const jump = hypot(at(1, j * 2) - at(0, j * 2), at(1, j * 2 + 1) - at(0, j * 2 + 1)) > 2.6, v = e => jump ? at(0, e) : mix(at(0, e), at(1, e), u), [x, y] = this.me(v(j * 2), v(j * 2 + 1)); X[j] = mix(P[j * 2], x, B); Y[j] = mix(P[j * 2 + 1], y, B); const h0 = L[i].h[j], h1 = L[min(n, i + 1)].h[j], dh = Math.atan2(sin(h1 - h0), cos(h1 - h0)); Hh[j] = h0 + dh * u + (this.us ? PI : 0) - (this.up ? PI / 2 : 0); }
      const v = e => hypot(ba(1, 0) - ba(0, 0), ba(1, 1) - ba(0, 1)) > 6 ? ba(0, e) : mix(ba(0, e), ba(1, e), u), [x, y] = this.me(v(0), v(1)); bx = mix(bx, x, B); by = mix(by, y, B); bz = v(2) * B; } else for (let j = 0; j < 22; j++) { X[j] = P[j * 2]; Y[j] = P[j * 2 + 1]; }
    if (R0) { const n = min(floor(c.t), c.shot + 14), at = i => this.me(c.L[i].b[0], c.L[i].b[1]); g.lineCap = g.lineJoin = 'round'; for (const [w, col] of [[1.15, 'rgba(8,38,22,.35)'], [.55, '#ffe066']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let p = null; for (let i = 0; i <= n; i++) { const q = at(i); p && hypot(q[0] - p[0], q[1] - p[1]) < 6 ? g.lineTo(...q) : g.moveTo(...q); p = q; } if (floor(c.t) <= n) g.lineTo(bx, by); g.stroke(); } for (const m of c.by) if (m.i <= c.t) { const [x, y] = at(m.i); g.fillStyle = '#ffe066'; g.beginPath(); g.arc(x, y, .95, 0, 7); g.fill(); } }
    // who passes to whom
    if (B < 1 && !this.intro) { g.lineCap = 'round'; for (const [key, v] of this.cnt) { const a = floor(key / 22), b = key % 22, mine = pl[a].team === this.us; if (v < (mine ? 1.2 : 2) || off >> a & 1 || off >> b & 1) continue; const K = this.kits[pl[a].team]; g.globalAlpha = (1 - B) * min(1, v / 5) * (mine ? .75 : .38); g.strokeStyle = mine ? '#ffffff' : K.c; g.lineWidth = min(1.5, .22 + v * .13); g.beginPath(); g.moveTo(X[a], Y[a]); g.lineTo(X[b], Y[b]); g.stroke(); } g.globalAlpha = 1; }
    // the way of the ball
    if (c && !R0 && B === 1) { const i = floor(c.t), hot = c.t >= c.shot - 1 && c.t < c.shot + 14, n = hot ? 9 : 5; g.lineCap = 'round'; let [px, py] = [bx, by]; for (let e = 0; e < n; e++) { const q = c.L[i - e]; if (!q) break; const [x, y] = this.me(q.b[0], q.b[1]); if (hypot(x - px, y - py) > 6) break; g.strokeStyle = `rgba(255,255,255,${(1 - e / n) * (hot ? .75 : .35)})`; g.lineWidth = (hot ? .75 : .5) * (1 - e / n) + .1; g.beginPath(); g.moveTo(px, py - (e ? 0 : bz * .5)); g.lineTo(x, y); g.stroke(); px = x; py = y; } }
    const own = c && B > .5 ? f.own : this.hop?.j ?? -1, ord = [...Array(22).keys()].filter(j => !(off >> j & 1)).sort((a, b) => Y[a] - Y[b]); for (const j of ord) { const q = pl[j], K = this.kits[q.team]; if (j === own) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = R * .16; g.beginPath(); g.arc(X[j], Y[j], R * 1.42, 0, 7); g.stroke(); } token(g, X[j], Y[j], R, q.gk ? K.gk2 : K, q.no ??= q.p.no || j % 11 + 1, { h: c && B === 1 && q.team !== this.us ? Hh[j] : undefined, en: q.team === this.us && !q.gk ? q.en : undefined, yel: q.yellow, inj: q.inj }); }
    const big = k > (this.up ? 4.7 : 5.4) && this.names; if (c ? B > .6 : big && !this.intro) for (const j of ord) { const q = pl[j]; if (c && (R0 ? !c.by.some(m => m.j === j) && q.p.id !== c.e.pid : j !== own && q.name !== c.e.who || q.name !== c.e.who && q.gk) || !c && q.team !== this.us) continue; label(g, short(q.name), X[j], Y[j] + R * 1.95, max(1.9, 10.5 / s)); }
    const r = max(.75, 3.3 / s); g.fillStyle = 'rgba(8,38,22,.4)'; g.beginPath(); g.ellipse(bx + bz * .3, by + r * .35 + bz * .1, r * 1.1, r * .9, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#101828'; g.lineWidth = r * .28; g.beginPath(); g.arc(bx, by - bz * .55, r * (1 + min(6, bz) * .09), 0, 7); g.fill(); g.stroke();
    for (const p of this.puff) { g.globalAlpha = clamp(1.6 - p.t, 0, 1); g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.r + p.t * 4); g.fillRect(-.55, -.3, 1.1, .6); g.restore(); } g.globalAlpha = 1;
    g.setTransform(d, 0, 0, d, 0, 0); this.ground?.over(g, this.w, this.h); if (R0) { const G = g.createRadialGradient(W2, H2, min(W2, H2) * .8, W2, H2, hypot(W2, H2)); G.addColorStop(0, 'rgba(6,28,18,0)'); G.addColorStop(1, 'rgba(6,28,18,.6)'); g.fillStyle = G; g.fillRect(0, 0, this.w, this.h); }
  }
  // the nets, and how they give way when the ball goes in
  net(c, s) {
    const n = 12, D = 2.2, top = 30.34, W = 7.32; let A = [0, 0], y0 = 34; if (c && c.e.res !== 'wide') { const f = c.L[floor(c.t)], x = this.us ? LEN - f.b[0] : f.b[0], y = this.us ? WID - f.b[1] : f.b[1], i = x > LEN + .2 ? 1 : x < -.2 ? 0 : -1; if (i >= 0 && abs(y - 34) < 3.8) { c.in ??= c.t; const t = c.t - c.in; A[i] = 1.1 * min(1, t / 1.5) * (1 + .35 * sin(t * .9) * exp(-t / 9)); y0 = y; } }
    for (const i of [0, 1]) { const g = this.g, X = d => i ? LEN + d : -d, P = (a, b) => { const y = top + W * b; return [X(D * a + A[i] * a * exp(-((y - y0) ** 2) / 2.4)), y]; }; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = max(.05, .5 / s); g.beginPath(); for (let a = 1; a <= 4; a++) for (let b = 0; b <= n; b++) b ? g.lineTo(...P(a / 4, b / n)) : g.moveTo(...P(a / 4, 0)); for (let b = 0; b <= n; b++) for (let a = 0; a <= 4; a++) a ? g.lineTo(...P(a / 4, b / n)) : g.moveTo(...P(0, b / n)); g.stroke(); }
  }
  hit(px, py) { const s = this.k * this.cam.z, x = (px - this.w / 2) / s + this.cam.x, y = (py - this.h / 2) / s + this.cam.y; let b = null, d = 5; if (this.mode === 'map') this.m.players.forEach((q, j) => { if (q.off || q.team !== this.us) return; const h = hypot(this.pos[j * 2] - x, this.pos[j * 2 + 1] - y); if (h < d) { d = h; b = q; } }); return b; }
  skip() { this.show = null; this.start(); this.say(); this.release(); this.clip = null; this.mode = 'map'; this.blend = 0; const stop = this.m.half; while (!this.m.over && this.m.half === stop) { this.next(); this.clip = null; this.say(); this.release(); this.H.each?.(this.m.minute()); } this.t = 0; this.H.minute(this.m.minute()); this.pos = [...this.to]; }
}
