// The match: 22 players on a 105 x 68 m pitch, ten steps a second, seeded, no graphics. Runs in the browser and in Node.
// Team 0 attacks towards x = 105. Most of the thinking happens in "attack coordinates" (ax: 0 = own goal line, 105 = theirs).
import { BASE, FORMATIONS, PLAIN, slotsOf, DUTY, KEYS, fit, rate, rng } from './data.js';
export const LEN = 105, WID = 68, DT = .1;
const MID = 34, POST = 3.66, BOX = 16.5, BOXY = 20.16, KD = .3, GRAV = 9.8;
const hypot = (a, b) => Math.sqrt(a * a + b * b);
const { min, max, abs, exp, sqrt, atan2, cos, sin, PI, log, sign } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sig = x => 1 / (1 + exp(-x));

// How dangerous it is to have the ball at a spot (attack coordinates)
export function threat(ax, ay) {
  const dx = LEN - ax, dy = abs(ay - MID), d = hypot(dx, dy), ang = d < .1 ? 1 : .35 + .65 * dx / d;
  return .004 + .012 * ax / LEN + (0.2 * exp(-d / 8) + .024 * exp(-d * d / 700)) * ang;
}
export function xgAt(ax, ay) {
  const dx = max(.5, LEN - ax), dy = ay - MID, th = abs(atan2(POST - dy, dx) - atan2(-POST - dy, dx));
  return min(.62, sig(-2.66 + 4.2 * th - .081 * hypot(dx, dy)));
}

export const RISK = .62;      // below this a man's legs can give way
export const HOME = 1.025;
// What an order costs or gives the man who follows it: who holds back his shot hesitates, who plays it long is less exact, who stands off wins fewer balls.
export const PRICE = { pas: [{ pas: 1.12, tec: 1.1, dec: 1.12 }, 0, { pas: .86, vis: .9 }], sho: [{ fin: .56, lon: .6, hea: .7 }, 0, { fin: 1.05, lon: 1.05 }], dri: [{ pas: 1.05, tec: 1.04 }, 0, { pas: .86, tec: .9, dec: .93 }], wid: [0, 0, 0], pre: [{ tac: .84, mar: .86, pos: .86 }, 0, { tac: .8, mar: .78, pos: .8 }], tak: [0, 0, 0] };
export class Match {
  constructor(home, away, seed = 1, opt = {}) {
    this.R = rng(seed); this.opt = opt; const x = opt.wx || {}; this.wx = { kd: x.kd ?? KD, touch: x.touch || 0, pass: x.pass || 0, far: x.far || 0, xg: x.xg || 0, spill: x.spill || 0, run: x.run ?? 1, tire: x.tire ?? 1, ax: x.ax || 0, ay: x.ay || 0 }; this.kd = this.wx.kd; this.kp = KD + (this.kd - KD) * .8;      // the players get used to most of what the pitch does
    this.t = 0; this.half = 1; this.added = 0; this.over = false;
    this.acts = []; this.events = []; this.score = [0, 0]; this.players = []; this.kick = 0; this.owner = null; this.last = null; this.tick = 0;
    this.ball = { x: LEN / 2, y: MID, z: 0, vx: 0, vy: 0, vz: 0 }; this.fly = null; this.stop = 0; this.poss = 0; this.lastTeam = 0;
    this.teams = [home, away].map((s, i) => ({
      i, name: s.name, form: s.form, tac: { ...BASE, ...s.tac }, tire: s.tire || 1, won: -99, waste: 0, roles: s.roles || {}, at: s.at || {}, slots: slotsOf(s.form, s.at), orders: s.orders || {}, boost: 1, boostT: 0, lift: 1, edge: s.edge || 1, duty: [...s.duty], bench: s.bench.map(p => p), subs: 0, human: !!s.human, used: [], pend: [],
      st: { shots: 0, on: 0, xg: 0, pass: 0, passOk: 0, tackles: 0, inter: 0, fouls: 0, yellow: 0, red: 0, corners: 0, offside: 0, poss: 0, cross: 0, dribbles: 0, saves: 0, final: 0, a0: 0, a1: 0, a2: 0, w0: 0, w1: 0, w2: 0, ld: 0, lf: 0, ln: 0 }, line: 30, guard: s.guard ?? null, late: s.late ?? 0, lanes: null, men: s.tac.men,
    }));
    this.teams.forEach((T, i) => [home, away][i].xi.forEach((p, k) => this.players.push(this.make(p, i, k))));
    { // the smaller club rises to the occasion: a big gap on paper counts for less than half on the pitch
      const lv = [0, 1].map(t => this.players.filter(q => q.team === t).reduce((a, q) => a + rate(q.p, q.pos) * (q.p.mul || 1), 0) / 11), d = lv[0] - lv[1], w = d > 0 ? 1 : 0, g = abs(d); if (g > .7) this.teams[w].lift = 1 + (g - .6) * (opt.lift ?? .9) / lv[w]; for (const q of this.players) this.feel(q); }
    this.kickoff(0); for (const p of this.players) { p.x = p.tx; p.y = p.ty; }
  }
  make(p, team, slot) {
    const q = { p, name: p.name, team, slot, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, urg: .5, en: p.en0 ?? 1, inj: 0, stun: 0, cd: 0, tried: 0, run: 0, e: {}, off: false, yellow: 0, inA: this.t,
      s: { goals: 0, assists: 0, shots: 0, pass: 0, passOk: 0, key: 0, tackles: 0, inter: 0, fouls: 0, lost: 0, saves: 0, dist: 0, beat: 0 }, ox: 0, oy: 0, jit: this.R() * 6,
      pos: '', sd: 0, sy: 0, gk: false, vm: 0, acc: 0, pac: p.a.pac / 20, sta: p.a.sta / 20, zx: 0, zy: 0, gx: 0, gy: 0, prT: -99, chT: -99, dv: null, hands: false, man: null, turn: 0, think: 0, held: 0, dir: null, pace: .6, from: null, fromT: 0, bl: 0, o: PLAIN, red: false, outA: 0, no: undefined };   // every field up front keeps the engine fast
    this.place(q); return q;
  }
  place(q) { const T = this.teams[q.team], S = T.slots[q.slot], O = T.orders[q.p.id]; q.o = O ? { ...PLAIN, ...O } : PLAIN; q.pos = S.pos; q.sd = S.d; q.sy = S.y; q.gk = S.pos === 'GK'; this.feel(q); }
  // Attributes as they are right now: 0..1, lowered by tiredness and a strange position
  feel(q) {
    const f = fit(q.p, q.pos) * (this.opt.merit ? .69 + .31 * q.en : .84 + .16 * q.en) * (q.p.mul || 1) * this.teams[q.team].boost * this.teams[q.team].lift * this.teams[q.team].edge * (q.inj ? .6 : 1) * (q.team === 0 && !this.opt.neutral ? this.opt.merit ? HOME : 1.045 : 1);
    for (const k of KEYS) q.e[k] = q.p.a[k] / 20 * f; if (q.o !== PLAIN) for (const k in PRICE) { const x = PRICE[k][q.o[k]]; if (x) for (const a in x) q.e[a] *= x[a]; }
    q.vm = (6.9 + 2.3 * min(20, q.p.a.pac * this.teams[q.team].lift) / 20) * (.88 + .12 * q.en) * (q.inj ? .6 : 1) * this.wx.run; q.acc = 3.4 + 2.2 * q.p.a.pac / 20;
  }
  ax(t, x) { return t ? LEN - x : x; }
  ay(t, y) { return t ? WID - y : y; }
  side(t) { return this.players.filter(p => p.team === t && !p.off); }
  rate(q) { const s = q.s, T = this.score[q.team], O = this.score[1 - q.team]; let r = 6.3 + s.goals * 1.1 + s.assists * .7 + s.key * .12 + s.tackles * .09 + s.inter * .05 + s.saves * .2 + s.beat * .05 + (s.passOk - .8 * s.pass) * .025 - s.fouls * .06 - s.lost * .025 - q.yellow * .2 - (q.red ? 1.5 : 0) + clamp(T - O, -3, 3) * .13; if ('GK CB LB RB'.includes(q.pos)) r += (O === 0 && this.t > 3600 ? .5 : 0) - O * .12; return clamp(r, 3, 10); }
  note(type, o = {}) { const e = { type, t: this.t, half: this.half, min: this.minute(), ...o }; this.events.push(e); return e; }
  minute() { const m = this.t / 60 | 0; return this.half === 1 ? min(m + 1, 45) + (m >= 45 ? '+' + (m - 44) : '') : min(m + 1, 90) + (m >= 90 ? '+' + (m - 89) : ''); }

  // ---- manager's orders ------------------------------------------------------------------
  setTactics(t, tac) { Object.assign(this.teams[t].tac, tac); if ('men' in tac) this.teams[t].men = tac.men; }
  setForm(t, form, order) {   // order: player objects by slot
    const T = this.teams[t], S = T.slots = slotsOf(form, T.at); T.form = form; T.duty = S.map(s => DUTY[s.pos]); const on = this.side(t);
    if (order) order.forEach((q, i) => { if (q) q.slot = i; });
    else { const free = [...on], gk = free.find(q => q.gk); if (gk) { gk.slot = 0; free.splice(free.indexOf(gk), 1); } const slots = S.map((_, i) => i).slice(1).sort((a, b) => S[a].d - S[b].d); for (const i of slots.slice(0, free.length)) { free.sort((a, b) => rate(b.p, S[i].pos) - rate(a.p, S[i].pos)); free.shift().slot = i; } }
    for (const q of on) this.place(q);
  }
  // places moved by the manager and orders for single men
  arrange(t, at, orders) { const T = this.teams[t]; T.at = at || {}; T.orders = orders || {}; T.slots = slotsOf(T.form, T.at); for (const q of this.side(t)) this.place(q); }
  swap(a, b) { [a.slot, b.slot] = [b.slot, a.slot]; this.place(a); this.place(b); }
  sub(t, out, p) { const T = this.teams[t]; if (T.subs + T.pend.length >= 5 || out.off || !T.bench.includes(p) || T.pend.some(x => x.out === out || x.p === p)) return false; T.pend.push({ out, p }); return true; }
  doSubs() {
    for (const T of this.teams) for (const { out, p } of T.pend.splice(0)) {
      if (out.off) continue; const i = this.players.indexOf(out), q = this.make(p, T.i, out.slot); q.x = q.tx = LEN / 2; q.y = q.ty = 0; T.used.push(out); out.outA = this.t; T.bench.splice(T.bench.indexOf(p), 1); T.subs++; this.players[i] = q; this.added += 20;
      if (this.stop && this.set.by === out) this.set.by = q; this.note('sub', { team: T.i, on: q.name, out: out.name, tag: i });
    }
  }
  coach(T) {   // the computer's bench: tired legs after the hour, and a change of mood late on
    const t = T.i, m = this.t / 60, lead = this.score[t] - this.score[1 - t];
    if (!T.human) T.tac.men = clamp(T.men + (m > 65 && lead <= 0 ? T.late : 0) + (m > 60 && lead < 0 ? 1 : 0) + (m > 78 && lead < 0 ? 1 : 0) - (m > 75 && lead > 0 ? 1 : 0) - (this.side(t).length < 11 && lead >= 0 ? 1 : 0), 0, 4);
    if (!T.human && m > 82) T.tac.tim = lead > 0 ? 2 : 0; if (!T.human && m > 70 && lead < 0) T.tac.sho = 2;
    if (T.human && !this.opt.auto || m < 58 || T.subs + T.pend.length >= 5) return;
    if (T.subs + T.pend.length > (m - 55) / 6) return;
    const tired = this.side(t).filter(q => !q.gk && !T.pend.some(x => x.out === q)).sort((a, b) => a.en - b.en - (a.yellow - b.yellow) * .08);
    for (const q of tired.slice(0, 5)) { const c = T.bench.filter(p => p.pos !== 'GK' && !T.pend.some(x => x.p === p)).sort((a, b) => rate(b, q.pos) - rate(a, q.pos))[0]; if (c && rate(c, q.pos) > rate(q.p, q.pos) * (.62 + .4 * q.en)) { T.pend.push({ out: q, p: c }); return; } }
  }

  act(q, code, arg) { this.acts.push([this.players.indexOf(q), code, arg]); }
  shout(t, kind) {   // a word from the touchline: works for a while, less if repeated
    const T = this.teams[t]; if (this.t < T.boostT + 300) return false; const lead = this.score[t] - this.score[1 - t], fit = { push: lead <= 0, calm: lead > 0, praise: lead >= 0 }[kind]; T.boost = fit ? 1.035 : .99; T.boostT = this.t; for (const q of this.side(t)) this.feel(q); return fit; }
  hurt(q) { if (q.inj || q.off || q.gk || this.opt.noInj) return; q.inj = 1; this.feel(q); this.note('injury', { team: q.team, who: q.name, pid: q.p.id }); const T = this.teams[q.team]; if ((!T.human || this.opt.auto) && T.subs + T.pend.length < 5) { const c = T.bench.filter(p => p.pos !== 'GK' && !T.pend.some(x => x.p === p)).sort((a, b) => rate(b, q.pos) - rate(a, q.pos))[0]; if (c) T.pend.push({ out: q, p: c }); } }
  // ---- one step -----------------------------------------------------------------------------
  step() {
    if (this.over) return; this.t += DT; this.tick++; this.acts = [];      // always a new list, the picture keeps the old ones
    if (this.tick % 100 === 0) for (const q of this.players) this.feel(q);
    if (this.tick % 300 === 0) for (const T of this.teams) { this.coach(T); if (T.boost !== 1 && this.t > T.boostT + 300) { T.boost = 1; for (const q of this.side(T.i)) this.feel(q); } if (this.opt.merit) { for (const q of this.side(T.i)) if (!q.gk && !q.inj && q.en < RISK && this.R() < (RISK - q.en) * .03) { this.hurt(q); break; } } else if (this.R() < .0016) { const L = this.side(T.i).filter(q => !q.gk).sort((a, b) => a.en - b.en); this.hurt(L[this.R() * this.R() * L.length | 0]); } }
    if (this.stop) this.dead();
    else { this.teams[this.poss].st.poss += DT; if (this.owner) { this.lanes(); this.carry(); } else this.roll(); }
    if (!this.stop && this.tick % 3 === 0) this.shape();
    this.move();
    this.tally(); const end = this.half * 2700; if (this.t >= end + this.addT() && !this.fly?.shot && !(this.stop && this.set.kind === 'pen') && (this.stop || this.ballDull()) || this.t >= end + this.addT() + 240) this.whistle();      // whatever happens, every half ends
  }
  // only counting, nothing here moves anybody: where each side attacks (left, middle, right), where it wins the ball, how high its lines stand
  tally() {
    if (this.stop) { this.hold = -1; this.deep = true; return; } const o = this.owner;
    if (o) { const t = o.team, a = this.ax(t, o.x), S = this.teams[t].st; if (this.hold !== t) { if (this.hold >= 0) { S[a < 35 ? 'w0' : a < 70 ? 'w1' : 'w2']++; this.deep = false; } this.hold = t; } if (a > 70) { if (!this.deep) { const y = this.ay(t, o.y); S[y < WID / 3 ? 'a0' : y < WID / 1.5 ? 'a1' : 'a2']++; this.deep = true; } } else if (a < 60) this.deep = false; }
    if (this.tick % 25 === 0) for (const T of this.teams) { const L = this.side(T.i).filter(q => !q.gk), b = L.filter(q => 'CB LB RB'.includes(q.pos)), x = q => this.ax(T.i, q.x); if (!b.length) continue; T.st.ld += b.reduce((s, q) => s + x(q), 0) / b.length; T.st.lf += L.map(x).sort((u, v) => v - u).slice(0, 2).reduce((s, v) => s + v / 2, 0); T.st.ln++; }
  }
  addT() { const m = this.half === 1 ? 60 : 150; return min(480, m + this.added); }
  ballDull() { const a = this.ax(this.poss, this.ball.x); return a < 72 || this.t > this.half * 2700 + this.addT() + 25; }
  whistle() {
    if (this.half === 1) { this.note('half'); this.half = 2; this.t = 2700; this.added = 0; for (const q of this.players) { q.en = min(1, q.en + .06); q.stun = 0; q.dv = null; q.hands = false; } this.fly = null; this.owner = null; this.kickoff(1); for (const p of this.players) { p.x = p.tx; p.y = p.ty; } }
    else { this.over = true; this.note('full'); }
  }
  play() { while (!this.over) this.step(); return this; }

  // a keeper going for a shot: a step, the push off, the flight to where his hands meet the ball, a short slide, then up again
  fling(q) {
    const d = q.dv, t = d.t += DT, f = d.T > d.r ? clamp((t - d.r) / (d.T - d.r), 0, 1) : 1, x = q.x, y = q.y, go = d.slow * (1 - exp(-t / .12)) * .12, s = t > d.T ? min(.45, hypot(d.dx, d.dy) * .3) * (1 - exp(-(t - d.T) / .16)) : 0, L = hypot(d.dx, d.dy) || 1;
    q.x = clamp(d.x + d.vx * go * (1 - f) + d.dx * f ** 1.5 + d.dx / L * s, -.6, LEN + .6); q.y = d.y + d.vy * go * (1 - f) + d.dy * f ** 1.5 + d.dy / L * s; q.vx = (q.x - x) / DT; q.vy = (q.y - y) / DT; q.gx = q.tx = q.x; q.gy = q.ty = q.y; if (t >= d.end) { q.dv = null; q.vx = q.vy = 0; }
  }
  move() {
    for (const q of this.players) {
      if (q.off) continue;
      if (q.cd > 0) q.cd -= DT; if (q.dv) { this.fling(q); continue; } if (q.stun > 0) { q.stun -= DT; q.vx *= .75; q.vy *= .75; q.x += q.vx * DT; q.y += q.vy * DT; continue; }
      // he follows his idea of where to be, not every new thought, and does not start walking for a step or two
      const gd = hypot(q.tx - q.gx, q.ty - q.gy), ga = q === this.owner || this.fly?.to === q || gd > 14 || this.stop ? 1 : q.team !== this.poss ? (q.urg > .7 ? .7 : .3) : q.urg > .9 ? .5 : q.urg > .65 ? .2 : .09; q.gx += (q.tx - q.gx) * ga; q.gy += (q.ty - q.gy) * ga;
      const dx = q.gx - q.x, dy = q.gy - q.y, d = hypot(dx, dy), idle = q.vx * q.vx + q.vy * q.vy < .3 && q.urg < .65, want = d < (idle ? (q.team === this.poss ? 1.6 : .9) : .4) && !(this.stop && d > .4) ? 0 : min(q.vm * q.urg, max(1.2, d * (q.urg > .7 ? 1.6 : .55) + .3)), k = d > .01 ? want / d : 0;
      let ex = dx * k - q.vx, ey = dy * k - q.vy; const e = hypot(ex, ey), sp = hypot(q.vx, q.vy), m = q.acc * DT * (sp > 4 ? 1.15 - sp * .035 : 1); if (e > m) { ex *= m / e; ey *= m / e; }
      q.vx += ex; q.vy += ey; q.x = clamp(q.x + q.vx * DT, -2, LEN + 2); q.y = clamp(q.y + q.vy * DT, -2, WID + 2);
      const v = q.vx * q.vx + q.vy * q.vy; q.s.dist += sqrt(v) * DT;
      q.en = min(1, max(.3, q.en - (v * .72 + 2.2 + (v > 36 ? this.opt.merit ? 11 : 26 : 0)) * (this.teams[q.team].tac.pre === 2 ? this.opt.merit ? 1.06 : 1.7 : 1) * this.wx.tire * DT * 6.6e-6 * this.teams[q.team].tire * (this.teams[q.team].tac.trn === 2 ? 1.04 : 1) * (this.teams[q.team].tac.ful === 2 ? 1.03 : 1) * (this.teams[q.team].tac.mrk === 2 ? 1.05 : 1) * (q.o.pre === 1 ? 1 : q.o.pre ? 1.3 : .86) * (1.55 - .9 * q.sta) * (q.gk ? .5 : 1) + (v < 3 ? 2e-6 : 0)));
    }
    // nobody stands inside anybody else
    const N = this.players; for (let i = 0; i < 22; i++) { const p = N[i]; if (p.off) continue; for (let j = i + 1; j < 22; j++) { const q = N[j]; if (q.off) continue; const dx = q.x - p.x; if (dx > .95 || dx < -.95) continue; const dy = q.y - p.y; if (dy > .95 || dy < -.95) continue; const d = hypot(dx, dy) || .01; if (d > .95) continue; const k = (.95 - d) * .22 / d; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; } }
    const o = this.owner; if (o) { const b = this.ball, v = hypot(o.vx, o.vy), k = v > .5 ? .7 / v : 0; b.x = clamp(o.x + o.vx * k, .1, LEN - .1); b.y = clamp(o.y + o.vy * k, .1, WID - .1); b.z = o.hands ? .97 : 0; }
  }

  // ---- where everybody wants to be ----------------------------------------------------------
  shape() {
    const b = this.ball, A = this.poss, D = 1 - A, o = this.owner, all = [this.side(0), this.side(1)];
    const bx = this.fly && this.fly.tx !== undefined ? (b.x + this.fly.tx) / 2 : b.x, by = this.fly && this.fly.ty !== undefined ? (b.y + this.fly.ty) / 2 : b.y;
    // offside line for the side with the ball
    let m1 = 0, m2 = 0; for (const q of all[D]) { const a = this.ax(A, q.x); if (a > m1) { m2 = m1; m1 = a; } else if (a > m2) m2 = a; }
    const off = this.offs = max(m2, this.ax(A, b.x), LEN / 2);
    for (const T of this.teams) {
      const t = T.i, att = t === A, c = T.tac, ab = this.ax(t, bx), yb = this.ay(t, by), men = c.men - 2;
      const L = att ? clamp(9 + .5 * ab + men * 2.2 + (c.lin - 1) * 2.5, 12, 62) : clamp(4.5 + .5 * ab + men * 1.6 + (c.lin - 1) * 4.5, 8, 57); T.line += clamp(L - T.line, -1.5, 1.1);
      const len = att ? 39 + men * 2 + (c.dir - 1) * 3 : 30 + (c.lin === 2 ? 1 : 0) - (c.pre === 0 ? 5 : 0), gd = T.guard, wide = att ? 58 + (c.wid - 1) * 4 : (43 + (c.wid - 1) * 1.5 + (gd === 'middle' ? -6 : 0)) * clamp(.62 + ab / 110, .72, 1) * (c.pre === 0 ? .93 : c.pre === 2 ? 1.05 : 1), sh = att ? .22 : .5;
      for (const q of all[t]) {
        if (q === o) continue; if (q.stun > 0) continue;
        if (q.gk) { this.keeperSpot(q, b); continue; }
        const du = T.duty[q.slot]; let x = T.line + q.sd * len + (att ? (du - DUTY[q.pos]) * 6 + (du === 2 ? men * 1.5 : 0) : (du - DUTY[q.pos]) * 2.5), y = MID + (q.sy - .5) * wide + (yb - MID) * sh + (!att && ab < 60 ? (gd === 'left' ? 4 : gd === 'right' ? -4 : 0) : 0);
        if (att && (q.pos === 'LB' || q.pos === 'RB') && (ab > 45 || c.ful === 2 && ab > 34)) x += max(0, 6 + du * 5 + men * 3 + (c.ful - 1) * 9) * min(1, (ab - 34) / 30);
        if (att && (q.pos === 'ST' || q.pos[1] === 'W') && ab > 72) y += (MID - y) * (q.pos === 'ST' ? .3 : abs(yb - MID) > 12 && (yb - MID) * (y - MID) < 0 ? .55 : 0);
        if (att && (q.pos[1] === 'M') && ab > 80 && du) x = max(x, 82 + du * 5);
        if (att && q.o.wid !== 1) y = q.o.wid ? MID + sign(q.sy - .5 || 0) * min(31, abs(y - MID) * 1.12 + 6 * min(1, abs(q.sy - .5) * 4)) : y + (MID - y) * .5;
        q.urg = .55;
        if (att) {
          // runs in behind
          if (q.run > 0) { q.run -= .3; x = min(off + 13, 98); y += (MID - y) * .25; q.urg = 1; if (this.ax(t, q.x) > off + 1 + this.R() && !(this.fly && this.fly.to === q)) { q.run = 0; } }
          else { x = min(x, off - (q.pos === 'ST' ? .2 : .8)); if (du && o && o !== q && ab > 35 && this.ax(t, q.x) > off - 9 && this.R() < (.012 + .016 * du + .008 * men + .01 * (c.dir - 1) + (this.t - T.won < 9 ? (c.trn - 1) * .016 : 0)) * (q.pos === 'ST' || q.pos[1] === 'W' ? 1.4 : 1) * clamp((104 - off) / 24, .7, 2.2) * (this.t - (this.since || 0) < 9 ? (this.teams[1 - t].tac.pre === 2 ? 2.8 : 1.3) * (c.pre === 0 ? 1.5 : 1) : 1)) q.run = 1.6 + this.R(); }
          // look for a pocket of space to be found in
          if (q.run <= 0 && (q.jit -= .3) < 0) { q.jit = 1.8 + this.R() * 1.6; let best = -9; for (let i = 0; i < 5; i++) { const ox = i ? (this.R() - .5) * 13 : 0, oy = i ? (this.R() - .5) * 13 : 0, sx = clamp(x + ox, 3, off - .5), sy = clamp(y + oy, 2, 66); let n = 99; for (const z of all[D]) n = min(n, hypot(this.ax(t, z.x) - sx, this.ay(t, z.y) - sy)); const v = min(n, 9) * .22 - hypot(ox, oy) * .06 + threat(sx, sy) * 6; if (v > best) { best = v; q.ox = sx - x; q.oy = sy - y; } } }
          if (q.run <= 0) { x = min(x + q.ox, off - .5); y += q.oy; }
          const d = hypot(this.ax(t, q.x) - x, this.ay(t, q.y) - y); if (q.run <= 0) q.urg = d > 14 ? .78 : d > 7 ? .55 : .3; if (ab > 60 && du === 2) q.urg = max(q.urg, .75);
        } else {
          x = min(x, max(ab + 4, T.line + 4)); const d = hypot(this.ax(t, q.x) - x, this.ay(t, q.y) - y), late = this.ax(t, q.x) - x > 5; q.urg = late ? .8 + .12 * q.e.wor : d > 8 ? .66 : .36;
        }
        [q.tx, q.ty] = this.world(t, clamp(x, 1, 104), clamp(y, 1.5, 66.5)); q.zx = x; q.zy = y;
      }
    }
    this.mark(all, A, D, o);
    if (o) this.press(all[D], o); else this.chase(all);
  }
  world(t, x, y) { return t ? [LEN - x, WID - y] : [x, y]; }
  keeperSpot(q, b) {
    const t = q.team, a = this.ax(t, b.x), y = this.ay(t, b.y), d = hypot(a, y - MID), out = clamp(d * .1, .8, 5) + (this.poss === t || a > 60 ? 6 + this.teams[t].tac.lin * 4 : 0); [q.tx, q.ty] = this.world(t, a / d * out + .2, MID + (y - MID) / d * min(out, 5)); q.urg = .6;
  }
  mark(all, A, D, o) {   // defenders pick up whoever comes into their zone, goal side
    const taken = new Set(), opp = all[A].filter(z => z !== o && !z.gk);
    for (const q of all[D]) if (q.o.mk && !q.gk && q.stun <= 0) { const z = opp.find(z => z.p.id === q.o.mk); if (!z || taken.has(z)) continue; taken.add(z); q.man = z; const zx = this.ax(D, z.x), zy = this.ay(D, z.y), g = hypot(zx, zy - MID), far = zx > 72 ? .45 : .93, k = 1 + (1 - q.e.mar) * 1.6; [q.tx, q.ty] = this.world(D, clamp(q.zx + (zx - zx / g * k - q.zx) * far, 1, 100), q.zy + (zy - (zy - MID) / g * k - q.zy) * far); q.urg = z.run > 0 ? 1 : .78; }      // he follows his man wherever it leaves a hole
    const ds = all[D].filter(q => !q.gk && !(q.o.mk && q.man && taken.has(q.man)) && q.pos !== 'ST' && q.stun <= 0).sort((a, b) => a.zx - b.zx);
    for (const q of ds) {
      let best = null, bd = q.sd < .2 ? 12 : 10; const own = this.ax(D, this.ball.x) < 40;
      for (const z of opp) if (!taken.has(z)) { const zx = this.ax(D, z.x), zy = this.ay(D, z.y), d = hypot((zx - q.zx) * 1.1, zy - q.zy) - (zx < 20 ? 3 : 0) - (q.man === z ? 1.2 : 0); if (d < bd) { bd = d; best = z; } }
      q.man = best; if (!best) continue; taken.add(best);
      const zx = this.ax(D, best.x), zy = this.ay(D, best.y), g = hypot(zx, zy - MID), loose = [-.7, 0, .5][this.teams[D].tac.pre] - (this.teams[D].tac.mrk - 1) * .5, tight = 1.2 - (this.teams[D].tac.mrk - 1) * .35 + (1 - q.e.mar) * 2.6 + (own ? 0 : 1.6) + loose * .9, w = (own ? .72 : .5) - loose * .12 + (this.teams[D].tac.mrk - 1) * .11 + .25 * q.e.mar, mx = zx - zx / g * tight, my = zy - (zy - MID) / g * tight;
      const x = q.zx + (mx - q.zx) * w, y = q.zy + (my - q.zy) * w; [q.tx, q.ty] = this.world(D, clamp(q.sd < .2 && best.run <= 0 ? max(x, q.zx - 3) : x, 1, 104), y);
      if (best.run > 0 && q.e.pos > this.R() * .55) { q.urg = 1; q.tx += best.vx * .5; q.ty += best.vy * .5; } else q.urg = max(q.urg, own ? .76 : .45);
    }
  }
  press(ds, o) {
    const D = 1 - o.team, c = this.teams[D].tac, a = this.ax(D, o.x), zone = [42, 63, 80][c.pre], hot = a < zone;
    const list = ds.filter(q => !q.gk && q.stun <= 0).map(q => ({ q, rd: hypot(q.x - o.x, q.y - o.y), d: hypot(q.x - o.x, q.y - o.y) + (this.ax(D, q.x) > a + 1.5 ? 4 : 0) - (this.tick - q.prT < 8 ? 3 : 0) + (1 - q.o.pre) * 4 - (q.o.mk && q.o.mk === o.p.id ? 4 : 0) })).sort((x, y) => x.d - y.d);
    let n = hot ? (a < 25 ? 2 : 1) : 0;
    if (a < 52) {   // the nearest man between ball and goal steps out to meet him
      const i = list.findIndex(({ q, d }) => d < 15 && this.ax(D, q.x) < a - .3); if (i > 0) { const [z] = list.splice(i, 1); list.unshift(z); } n = max(n, 2);
    }
    list.slice(0, max(1, n)).forEach(({ q, rd: d }, i) => {
      if (d > (c.pre === 2 ? 26 : 20) && a > 25) return;
      const gx = this.world(D, 0, MID)[0] - o.x, gy = MID - o.y, g = hypot(gx, gy), gap = !hot ? 6 : d > 5 ? 1.6 : .7;
      const ld = clamp(d / 6, .3, 1.3); q.tx = o.x + o.vx * ld + gx / g * gap; q.ty = o.y + o.vy * ld + gy / g * gap; q.prT = this.tick; q.urg = hot ? (d > 3 ? .98 : .85) : .7;
    });
    let more = 0; for (const { q } of list.slice(max(1, n))) if (q.o.pre === 2 && more < 2) { const d = hypot(q.x - o.x, q.y - o.y); if (d < 13 && a < zone + 16) { more++; const gx = this.world(D, 0, MID)[0] - o.x, gy = MID - o.y, g = hypot(gx, gy); q.tx = o.x + o.vx * .6 + gx / g * 1.4; q.ty = o.y + o.vy * .6 + gy / g * 1.4; q.urg = .95; q.prT = this.tick; } }
    // a keeper comes out when an attacker is clean through
    const k = ds.find(q => q.gk); if (k && a < 20 && list[0] && list[0].d > 3.5) { k.tx = (o.x + this.world(D, 0, MID)[0]) / 2; k.ty = (o.y + MID) / 2; k.urg = .9; }
  }
  path() {
    const b = this.ball, P = []; let { x, y, z, vx, vy, vz } = b; const h = .2;
    for (let i = 0; i < 26; i++) { P.push(x, y, z); x += vx * h; y += vy * h; if (z > 0 || vz > 0) { vx += this.wx.ax * h; vy += this.wx.ay * h; z += vz * h - GRAV * h * h / 2; vz -= GRAV * h; if (z < 0) { z = 0; vz = -vz * .42; vx *= .65; vy *= .65; if (vz < 1.4) vz = 0; } } else { const k = 1 - this.kd * h - (this.fly && i * h + this.fly.age > this.fly.T ? .05 : 0); vx *= k; vy *= k; } }
    return P;
  }
  chase(all) {
    const P = this.path(), f = this.fly; if (f?.shot) return;
    for (const L of all) {
      let best = null, bt = 99, bx, by, sec = null, st = 99, sx, sy;
      for (const q of L) {
        if (q.stun > 0 || q === f?.by && f.age < .6 || f?.offs?.has(q)) continue; const r = f?.to === q ? 0 : f && f.age < .5 ? .4 - .25 * q.e.pos : .12, reach = q.gk ? 1.4 : .7;
        for (let i = 0; i < 26; i++) { const X = P[i * 3], Y = P[i * 3 + 1]; if (P[i * 3 + 2] > 2.2 || X < 0 || X > LEN || Y < 0 || Y > WID) continue; if (q.gk && !this.inBox(q.team, X, Y) && this.ax(q.team, X) > 26) continue;
          const d = hypot(X - q.x - q.vx * .25, Y - q.y - q.vy * .25), need = max(0, d - reach) / (q.vm * .93) + r; if (need <= i * .2 + .05) { const tt = i * .2 + need * .15 - (this.tick - q.chT < 8 ? .35 : 0); if (tt < bt) { sec = best; st = bt; sx = bx; sy = by; best = q; bt = tt; bx = X; by = Y; } else if (tt < st) { sec = q; st = tt; sx = X; sy = Y; } if (f?.to === q) { q.tx = X; q.ty = Y; q.urg = 1; } break; } }
      }
      if (best) { best.chT = this.tick; best.tx = bx; best.ty = by; best.urg = 1; } if (sec && (!f?.to || L[0].team !== f.team)) { sec.tx = sx; sec.ty = sy; sec.urg = .95; }
      if (!best && f?.tx !== undefined) { const q = L.filter(q => !q.gk && q.stun <= 0 && !f.offs?.has(q)).sort((a, b) => hypot(a.x - f.tx, a.y - f.ty) - hypot(b.x - f.tx, b.y - f.ty))[0]; if (q) { q.tx = f.tx; q.ty = f.ty; q.urg = 1; } }
    }
  }
  inBox(t, x, y) { return this.ax(t, x) < BOX && abs(y - MID) < BOXY; }

  // ---- the loose ball -------------------------------------------------------------------------
  roll() {
    const b = this.ball, f = this.fly; if (f) f.age += DT;
    b.x += b.vx * DT; b.y += b.vy * DT;
    if (b.z > 0 || b.vz > 0) { if (!f?.shot) { b.vx += this.wx.ax * DT; b.vy += this.wx.ay * DT; } b.z += b.vz * DT - GRAV * DT * DT / 2; b.vz -= GRAV * DT; if (b.z <= 0) { b.z = 0; b.vz = -b.vz * .42; b.vx *= .65; b.vy *= .65; if (b.vz < 1.4) b.vz = 0; } }
    else if (!f?.shot) { const k = 1 - this.kd * DT - (f && f.age > f.T ? .025 : 0); b.vx *= k; b.vy *= k; }
    if (f?.shot) { if (f.age >= f.T) this.arrive(f); return; }
    if (b.x < 0 || b.x > LEN || b.y < 0 || b.y > WID) return this.out();
    if (b.z > 2.7 || f && f.loft && f.age < f.T * .5) return;
    const c = [];
    for (const q of this.players) {
      if (q.off || q.stun > 0 || q.dv || q.tried === this.kick && !(f && f.age > f.T + .6) || f && q === f.by && f.age < .7) continue;
      const own = q.gk && this.inBox(q.team, b.x, b.y), r = b.z > 1.1 ? (own ? 1.45 : 1.5) : own ? 1.35 : f?.to === q ? 1.3 : 1.05, d = hypot(q.x - b.x, q.y - b.y); if (d < r && b.z < (own ? 2.7 : 2.45)) c.push(q);
    }
    if (!c.length) return;
    if (b.z > 1.1) return this.aerial(c);
    const sp = hypot(b.vx, b.vy); c.sort((p, q) => hypot(p.x - b.x, p.y - b.y) - hypot(q.x - b.x, q.y - b.y) - (this.R() - .5) * .8);
    for (const q of c) {
      q.tried = this.kick; if (f?.offs?.has(q)) return this.offside(q);
      const mine = !f || f.team === q.team, p = mine ? clamp(.93 + .09 * q.e.tec - max(0, sp - 13) * .012 - this.wx.touch * (1.5 - q.e.tec), .5, .995) : clamp((q.gk ? .95 : .52 + .4 * q.e.pos) - max(0, sp - 9) * .022, .12, .97);
      if (this.R() < p) return this.take(q);
      if (mine || this.R() < .4) { const a = atan2(b.vy, b.vx) + (this.R() - .5) * 1.8, v = 2 + sp * .28; b.vx = cos(a) * v; b.vy = sin(a) * v; this.kick++; if (f && !mine) this.last = q; this.lastTeam = q.team; if (this.fly) { this.fly = { by: f.by, team: f.team, age: f.T, T: f.T, touched: 1 }; } q.stun = .3; return; }
    }
  }
  take(q) {
    const f = this.fly, b = this.ball;
    if (f && f.pass) { const T = this.teams[f.team]; if (q.team === f.team) { T.st.passOk++; f.by.s.passOk++; q.from = f.by; q.fromT = this.t; } else { f.by.s.lost++; if (!q.gk) { this.teams[q.team].st.inter++; q.s.inter++; } } }
    if (q.team !== this.poss || !this.since) { this.since = this.t; if (f || !this.stop) this.teams[q.team].won = this.t; } if (q.team !== this.poss) for (const z of this.players) z.run = 0;
    q.hands = q.gk && this.inBox(q.team, q.x, q.y) && !(f?.pass && f.team === q.team); if (q.hands && !q.dv && b.z < 1.1) { this.act(q, 'catch', [b.x, b.y, max(.15, b.z), 1]); if (hypot(b.x - q.x, b.y - q.y) > .7) q.dv = { t: 0, T: 0, r: 0, x: q.x, y: q.y, vx: 0, vy: 0, slow: 0, dx: 0, dy: 0, end: 1.7 }; }
    this.owner = q; this.poss = this.lastTeam = q.team; this.last = q; this.fly = null; b.z = b.vx = b.vy = b.vz = 0; q.run = 0;
    const c = this.teams[q.team].tac, near = this.nearest(q); q.think = q.gk ? (near > 9 ? 2.5 + this.R() * 4 : .5) : .25 + (1 - q.e.tec) * .4 + (1 - q.e.dec) * .3 + (near > 5 ? 1.3 + (1 - c.tem) * .65 : 0) + this.R() * .3; if (!q.gk && this.t - this.teams[q.team].won < 9) q.think *= [1.2, 1, .8][c.trn]; if (c.tim) q.think *= 1 + c.tim * (q.gk ? .5 : .22); if (q.hands) q.think = max(q.think, 1.3, q.dv ? q.dv.end - q.dv.t + .3 : 0); { const lead = this.score[q.team] - this.score[1 - q.team], n = this.teams[q.team].st.shots; q.think *= 1 + .5 * clamp(lead - 1, 0, 3) + .13 * clamp(n - 13, 0, 14); } q.held = 0; q.dir = null;
    if (!q.gk) this.roam(q);
  }
  // nobody stands with the ball: while he looks up he carries it to where there is room, forward if he can
  roam(q) {
    const t = q.team, ax = this.ax(t, q.x), ay = this.ay(t, q.y), run = atan2(t ? -q.vy : q.vy, t ? -q.vx : q.vx), v = hypot(q.vx, q.vy); let b = 0, bs = -99;
    for (const a of [0, .5, -.5, 1.05, -1.05, 1.7, -1.7, 2.6, -2.6]) { const X = ax + cos(a) * 6, Y = ay + sin(a) * 6; if (X > LEN - 1.5 || X < 3 || Y < 2.5 || Y > WID - 2.5) continue; let n = 8; for (const z of this.players) if (z.team !== t && !z.off && !z.gk) { const zx = this.ax(t, z.x), zy = this.ay(t, z.y); n = min(n, hypot(zx - X, zy - Y), hypot(zx - ax - cos(a) * 3, zy - ay - sin(a) * 3) + .8); } const s = n + cos(a) * 0 * (ax > 70 ? -1.5 : 1) + (v > 1 ? cos(a - run) * v * .35 : 0); if (s > bs) { bs = s; b = a; } }
    q.dir = b + (t ? PI : 0); q.tx = clamp(q.x + cos(q.dir) * 9, 1, LEN - 1); q.ty = clamp(q.y + sin(q.dir) * 9, .8, WID - .8); q.urg = q.pace = bs > 8 ? .4 : .3; q.turn = .9;
  }
  nearest(q, x = q.x, y = q.y) { let n = 99; for (const z of this.players) if (z.team !== q.team && !z.off && z.stun <= 0) n = min(n, hypot(z.x - x, z.y - y)); return n; }
  aerial(c) {
    const b = this.ball, f = this.fly; let best = null, bs = -9;
    for (const q of c) { q.tried = this.kick; const own = q.gk && this.inBox(q.team, b.x, b.y), s = (own ? .5 + .62 * q.e.gk : .7 * q.e.hea + .3 * q.e.str + .15 * q.e.pos) + this.R() * .75 - hypot(q.x - b.x, q.y - b.y) * .16 + (f?.to === q ? .2 : 0); if (s > bs) { bs = s; best = q; } }
    const q = best, t = q.team; for (const z of c) { const g = z.gk && this.inBox(z.team, b.x, b.y); this.act(z, g ? 'catch' : 'head', g ? [b.x, b.y, b.z, +(z === q)] : undefined); } if (f?.offs?.has(q)) return this.offside(q);
    if (c.length > 1 && c.some(z => z.team !== t) && this.R() < .028) { const z = c.find(z => z.team !== t); return this.foul(z, q); }
    if (q.gk) { if (f?.pass && f.team === t) f.pass = 1; b.z = 1.2; this.take(q); if (f?.pass && f.team !== t) q.think = 2.5; return; }
    const ax = this.ax(t, b.x), ay = this.ay(t, b.y), dg = hypot(LEN - ax, ay - MID);
    if (f?.pass) { if (f.team === t) { this.teams[t].st.passOk++; f.by.s.passOk++; q.from = f.by; q.fromT = this.t; } else { f.by.s.lost++; } f.pass = 0; }
    const press = c.some(z => z.team !== t); if (dg < 13 && ax > 91 && this.R() < (press ? .62 : .95)) return this.shoot(q, true);
    this.last = q; this.lastTeam = t;
    if (!press && this.R() < .55 + .4 * q.e.tec) { this.take(q); return; }
    // nod it on: to a mate if there is one, otherwise away
    const mates = this.side(t).filter(z => z !== q && !z.gk && hypot(z.x - q.x, z.y - q.y) < 18 && this.ax(t, z.x) > ax - 6), m = mates.sort((u, v) => this.nearest(v) - this.nearest(u))[0];
    let a, d; if (m && this.R() < .35 + .4 * q.e.hea && ax > 22) { a = atan2(m.y - q.y, m.x - q.x) + (this.R() - .5) * .5; d = hypot(m.x - q.x, m.y - q.y); } else { a = (t ? PI : 0) + (this.R() - .5) * 2 + (ax < 25 ? (b.y > MID ? .6 : -.6) : 0); d = 9 + this.R() * 12; if (ax < 13 && press && this.R() < .32) { a = (t ? 0 : PI) + (b.y > MID ? -1 : 1) * (t ? -.5 : .5) * 1; d = 16; } }
    this.kick++; this.fly = { by: q, team: t, age: 0, T: .9, loft: 1 }; b.vx = cos(a) * d / 1.1; b.vy = sin(a) * d / 1.1; b.vz = 3.4; b.z = 2;
    if (this.poss !== t) for (const z of this.players) z.run = 0; this.poss = t;
  }
  out() {
    const b = this.ball, t = this.lastTeam; if (this.fly?.pass) this.fly.by.s.lost++;
    if (b.y < 0 || b.y > WID) return this.dead0('throw', 1 - t, clamp(b.x, 1, LEN - 1), b.y < 0 ? 0 : WID, 12 + this.R() * 10);
    const end = b.x < 0 ? 0 : 1; if (end === t) { this.teams[1 - t].st.corners++; return this.dead0('corner', 1 - t, end ? LEN - .3 : .3, b.y < MID ? .3 : WID - .3, 28 + this.R() * 10); }
    this.dead0('goalkick', end, end ? LEN - 5.5 : 5.5, MID + (b.y < MID ? -5 : 5), 24 + this.R() * 12);
  }
  offside(q) { this.teams[q.team].st.offside++; this.note('offside', { team: q.team, who: q.name }); if (this.fly?.pass) this.fly.by.s.lost++; this.dead0('free', 1 - q.team, clamp(q.x, 2, LEN - 2), clamp(q.y, 2, 66), 14); }

  // ---- on the ball ------------------------------------------------------------------------------
  lanes() { const o = this.owner, t = o.team, a = this.ax(t, o.x); if (a > 68 && (this.lan?.[0] !== t || this.lan[2] < this.teams[t].won)) { const y = this.ay(t, o.y), k = y < 21 ? 'left' : y > 47 ? 'right' : 'middle'; this.lan = [t, k, this.t]; const L = this.teams[t].lanes ??= { left: 0, middle: 0, right: 0 }; L[k]++; } }
  carry() {
    const o = this.owner, D = 1 - o.team; o.held += DT; o.think -= DT;
    for (const q of this.players) {
      if (q.team !== D || q.off || q.stun > 0 || q.cd > 0 || o.gk) continue; const d = hypot(q.x - o.x, q.y - o.y); if (d > 1.5) continue;
      const hard = clamp(this.teams[D].tac.tak + q.o.tak - 1, 0, 2); if (this.R() * [1.35, 1, .8][hard] > .018 * (q.yellow ? .6 : 1) + .03 * q.e.agg * (q.yellow ? .5 : 1) + (o.held < .5 ? .015 : 0) + (o.vx * (q.x - o.x) + o.vy * (q.y - o.y) > 2 ? .05 : 0)) continue;
      q.cd = 1.1; const behind = (q.x - o.x) * (o.team ? -1 : 1) < -.5, w = .44 + .62 * (q.e.tac - .5 * o.e.dri - .3 * o.e.tec - .2 * o.e.str) + (o.held < .4 ? .08 : 0) - (behind ? .1 : 0), r = this.R(), box = this.inBox(D, o.x, o.y);
      const fl = (.11 + .13 * q.e.agg + (behind ? .09 : 0) - .1 * q.e.tac + this.teams[D].tac.pre * .015 + (hard - 1) * .05 - (q.yellow ? .05 : 0)) * (box ? .3 : 1.1);
      if (r < w) { this.act(q, 'tackle'); this.act(o, 'trip'); this.teams[D].st.tackles++; q.s.tackles++; o.s.lost++; o.stun = .55; if (this.R() < .6) this.take(q); else { this.kick++; this.owner = null; this.fly = null; this.last = q; this.lastTeam = this.R() < .6 ? D : o.team; const a = this.R() * 2 * PI, v = 3 + this.R() * 5; this.ball.vx = cos(a) * v; this.ball.vy = sin(a) * v; } return; }
      if (r > 1 - fl) return this.foul(q, o);
      q.stun = .35 + this.R() * .4; this.act(q, this.R() < .5 ? 'slide' : 'miss'); if (this.R() < .4) this.act(o, 'skill'); o.s.beat++; this.teams[o.team].st.dribbles++;
    }
    if (!o.gk && o.dir !== null) { let slow = 1; const c = cos(o.dir), s = sin(o.dir); for (const q of this.players) if (q.team === D && !q.off && q.stun <= 0) { const dx = q.x - o.x, dy = q.y - o.y, f = dx * c + dy * s, w = abs(dy * c - dx * s); if (f > 0 && f < 3.5 && w < 2) slow = min(slow, .2 + .1 * f + .15 * o.e.dri); else if (f > -1 && w < 1.8 && f < 3.5) slow = min(slow, .5 + .2 * o.e.dri); } o.urg = min(o.pace, slow); }
    if (o.think > 0) { if (!o.gk && (o.turn -= DT) < 0) this.roam(o); return; } this.decide(o); if (this.owner === o) o.turn = .9;
  }
  // chance that a ground ball from (x,y) reaches (u,v): could anyone get to the lane before it?
  lane(t, x, y, u, v, v0) {
    const d = hypot(u - x, v - y), nx = (u - x) / d, ny = (v - y) / d; let m = 9;
    for (const z of this.players) { if (z.team === t || z.off) continue; const rx = z.x - x, ry = z.y - y, s = clamp(rx * nx + ry * ny, 1.5, d); for (const w of [s, min(d, s + 4)]) { const tb = -log(max(.05, 1 - this.kp * w / v0)) / this.kp, dd = hypot(x + nx * w - z.x - z.vx * .3, y + ny * w - z.y - z.vy * .3), g = dd - 1 - max(0, tb - .4) * 5.2; if (g < m) m = g; } }
    return sig(m * .95 + .9);
  }
  decide(o) {
    const t = o.team, T = this.teams[t], c = T.tac, men = c.men - 2, ax = this.ax(t, o.x), ay = this.ay(t, o.y), near = this.nearest(o), R = this.R, noise = (.0035 + .011 * (1 - o.e.dec)) * (.92 + .08 * c.tem), dg = hypot(LEN - ax, ay - MID);
    const brk = this.t - T.won < 9 ? c.trn - 1 : 0, itch = clamp((this.t - (this.since || 0) - 12 + (c.tem - 1) * 6) / 22, 0, 2.2) * (ax < 72 ? 1 : .35), lossW = (.95 - men * .13 - brk * .05 + c.tim * .12) * (1 - itch * .16), tired = near < 2.2 ? 1 : near < 4 ? .4 : 0, dirw = 1 + (c.dir - 1) * .17 + men * .12 + brk * .15 + (o.o.pas - 1) * .06, best = { u: -9 };
    const put = (u, o) => { u += (R() + R() - 1) * noise; if (u > best.u) { Object.assign(best, { u, to: null, x: 0, y: 0, loft: 0, dir: 0 }, o); } };
    // shoot
    if (dg < 32 && !o.gk) { const xg = this.shotXg(o, false); put(xg * (1.05 + men * .05) - .017 - (dg > 25 ? .008 : 0) + (c.sho - 1) * (dg > 17 ? .0045 : .001) + (o.o.sho ? (o.o.sho - 1) * .014 : -xg * .22 - .006) - max(0, this.teams[t].st.shots - 13) * .006 - clamp(this.score[t] - this.score[1 - t] - 1, 0, 3) * .012 + (near < 3.5 ? .006 : 0) + (dg > 17 ? .006 : 0) + (dg > 17 ? (o.e.lon - .55) * .03 : (o.e.fin - .5) * .03), { kind: 'shot' }); }
    // pass
    const cur = threat(ax, ay), reach = .55 + .45 * o.e.vis;
    for (const m of this.players) {
      if (m.team !== t || m === o || m.off || m.stun > 0) continue;
      const mx = this.ax(t, m.x); if (mx > this.offs + .15 && mx > LEN / 2 && R() < (mx < this.offs + 1.8 ? .3 : .97)) continue;
      const d0 = hypot(m.x - o.x, m.y - o.y); if (d0 < 3.5 || d0 > 58) continue; if (m.gk && (d0 > 32 || ax > 50)) continue;
      const running = m.run > 0;
      for (let k = 0; k < (running ? 3 : 2); k++) {
        // k 0: to feet, 1: lofted, 2: into the space ahead of a runner
        if (k === 1 && d0 < 17) continue; const lead = k === 2 ? .9 + d0 * .035 : k === 1 ? 1.1 : .55; let u = m.x + m.vx * lead, v = m.y + m.vy * lead;
        if (k === 2) u += (t ? -1 : 1) * 3; if (u < 2 || u > LEN - 2 || v < 1 || v > WID - 1) continue;
        const d = hypot(u - o.x, v - o.y), au = this.ax(t, u), av = this.ay(t, v); let P, n = this.nearest(o, u, v);
        if (k === 1) { P = sig((n - 1.6 - d * .1) * .6) * (.86 - max(0, d - 25) * .009) * (.72 + .3 * (abs(ay - MID) > 15 && au > 88 ? o.e.cro : o.e.pas)); if (n < 3) P *= .8 + .4 * (m.e.hea - .5); }
        else { P = this.lane(t, o.x, o.y, u, v, 9 + this.kp * d) * (1 - d * .0032 * (1.5 - o.e.pas)); if (k === 2) P *= .8; if (d > 32) P *= .75; }
        P *= 1 - tired * .1 * (1.2 - o.e.tec);
        const gain = threat(au, av) * (.55 + .45 * min(1, n / 5)), lose = threat(LEN - au, WID - av) * .9 + .004, prog = (au - ax) / 100;
        let U = P * (gain + (prog > 0 ? prog * .013 * dirw * (1 + itch * 1.1) : prog * .014 * (1 + men * .15 + itch * 1.3))) - (1 - P) * (lose * lossW + .013);
        if (k && prog < .04 && au < 80) U -= .006; if (k === 1) U += (c.dir - 1) * .002; if (m.gk) U -= .004; if (d > 28) U *= reach; if (ax < 26 && prog < 0 && !m.gk) U -= .003;
        if (k === 1 && au > 90 && abs(ay - MID) > 14 && abs(av - MID) < 12) U += .01 + .012 * o.e.cro; U += (abs(av - MID) > 18 ? .0012 : -.0006) * (c.foc - 1); if (abs(av - MID) > 18) U += (c.wid - 1) * .0006;
        if (m === o.from && this.t - o.fromT < 3) U -= .0012; if (o.o.pas !== 1) U += (o.o.pas - 1) * clamp((d - 19) * .0003, -.0026, .0035);
        put(U, { kind: "pass", P, to: m, x: u, y: v, loft: k === 1 });
      }
    }
    // carry it
    if (!o.gk && o.held < 9) {
      const base = atan2(MID - ay, LEN - ax) * (ax > 70 ? .8 : .25);
      for (let i = -3; i <= 3; i++) {
        const a = base + i * .55, X = clamp(ax + cos(a) * 6, 1, 104), Y = ay + sin(a) * 6; if (Y < 1 || Y > 67) continue; let n = 99, w = t ? a + PI : a, crowd = 0;
        for (const z of this.players) if (z.team !== t && !z.off && z.stun <= 0) { const zx = this.ax(t, z.x), zy = this.ay(t, z.y); n = min(n, hypot(zx - (ax + cos(a) * 3), zy - (ay + sin(a) * 3)), hypot(zx - X, zy - Y) + .5); const f = (zx - ax) * cos(a) + (zy - ay) * sin(a), g = abs((zy - ay) * cos(a) - (zx - ax) * sin(a)); if (f > 0 && f < 15 && g < 1.5 + f * .45 && !z.gk) crowd++; }
        const P = clamp(sig((n - 2.1) * 1.2) * .62 + .37 - (1 - o.e.dri) * .3 * exp(-n / 3), .1, .99) * (1 - .15 * min(4, crowd));
        put(P * threat(X, Y) + (X - ax) * .00028 * (.7 + o.e.dri * .6) - (1 - P) * (threat(LEN - ax, WID - ay) * lossW + .02) + (o.e.dri - .55) * .004 - c.tem * .0007 - o.held * .0012 + (o.o.dri - 1) * .0014, { kind: 'carry', dir: w });
      }
    }
    if (ax < 27 && near < 2.8 && best.u < .001 && !best.loft) best.kind = 'clear';
    if (o.gk && best.kind !== 'pass' || o.gk && c.dir === 2 && R() < .55 || o.gk && near < 4 && best.kind === 'pass' && best.u < .005) best.kind = 'long';
    if (best.kind === 'shot') return this.shoot(o, false);
    if (best.kind === "pass") this.lastP = best.P;
    if (best.kind === 'pass') return this.pass(o, best.to, best.x, best.y, best.loft);
    if (best.kind === 'clear' || best.kind === 'long') { const X = clamp(ax + 38 + R() * 16, 0, 95), Y = clamp(o.gk ? 14 + R() * 40 : ay + (ay > MID ? 1 : -1) * R() * 14, 3, 65), [x, y] = this.world(t, X, Y), m = this.side(t).filter(z => z !== o && !z.gk).sort((p, q) => hypot(p.x - x, p.y - y) - hypot(q.x - x, q.y - y))[0]; return this.pass(o, m, x, y, true, 1.6); }
    o.tx = o.x + cos(best.dir) * 9; o.ty = clamp(o.y + sin(best.dir) * 9, .8, 67.2); o.tx = clamp(o.tx, 1, LEN - 1); o.dir = best.dir; o.urg = o.pace = near > 5 ? .8 : .66 + .16 * o.e.dri; o.think = near > 6 ? .55 : .4; o.think *= 1.15 - c.tem * .15;
  }
  pass(o, m, x, y, loft, err = 1) {
    const b = this.ball, t = o.team, d = max(2, hypot(x - o.x, y - o.y)), near = this.nearest(o), oa = this.ax(t, o.x);
    if (near < 2.6 && !o.hands && oa > 84 && abs(o.y - MID) > 12 && !this.stop && m && this.R() < .3) { this.teams[t].st.pass++; o.s.pass++; this.kick++; this.owner = null; this.fly = null; this.lastTeam = 1 - t; b.vx = (t ? -1 : 1) * 9; b.vy = (o.y < MID ? -1 : 1) * (this.R() < .75 ? 1 : 14); return; }
    const wideCross = loft && this.ax(t, x) > 86 && abs(o.y - MID) > 14, sk = wideCross ? o.e.cro : o.e.pas, sd = (.018 + .085 * (1 - sk) * (1 + d / 60)) * err * (near < 2 ? 1.35 : 1) * (.86 + .14 * this.teams[t].tac.dir) * (1 + this.wx.pass + (d > 22 ? this.wx.far : 0)), g = () => (this.R() + this.R() + this.R() - 1.5) * 1.5;
    const a = atan2(y - b.y, x - b.x) + g() * sd, D = d * (1 + g() * sd * (loft ? 1.6 : .8)); this.kick++; o.tried = this.kick; this.act(o, err === .6 ? 'throw' : o.hands ? (!loft ? 'bowl' : d < 34 ? 'toss' : 'punt') : 'kick', d); o.hands = false; let T;
    if (loft) { T = .75 + d * .042; b.vx = cos(a) * D / T - this.wx.ax * T * .25; b.vy = sin(a) * D / T - this.wx.ay * T * .25; b.vz = GRAV * T / 2 - .2; b.z = .3; T -= .15; } else { const v = 9 + this.kp * D; b.vx = cos(a) * v; b.vy = sin(a) * v; b.vz = 0; T = -log(1 - this.kp * D / v) / this.kp; }
    // who is offside at this moment
    let m1 = 0, m2 = 0; for (const q of this.players) if (q.team !== t && !q.off) { const z = this.ax(t, q.x); if (z > m1) { m2 = m1; m1 = z; } else if (z > m2) m2 = z; }
    const ln = max(m2, this.ax(t, b.x), LEN / 2), offs = this.free ? null : new Set(this.players.filter(q => q.team === t && q !== o && !q.off && this.ax(t, q.x) > ln + .25));
    this.free = false; this.fly = { pass: 1, by: o, to: m, team: t, tx: x, ty: y, age: 0, T, offs: offs?.size ? offs : null, loft }; this.owner = null; this.last = o; this.lastTeam = t; o.s.pass++; const S = this.teams[t].st; S.pass++; if (wideCross) S.cross++;
    if (m && !offs?.has(m)) { m.tx = x; m.ty = y; m.urg = 1; } if (!loft && this.ax(t, x) > 70) S.final++;
  }
  shotXg(o, head) {
    const t = o.team, ax = this.ax(t, o.x), ay = this.ay(t, o.y), d = hypot(LEN - ax, ay - MID), q = xgAt(ax, ay), near = this.nearest(o); let z = log(q / (1 - q));
    z += (head ? -1 + (o.e.hea - .55) * 2 : ((d > 17 ? o.e.lon : o.e.fin) - .58) * 2.2) - (near < 1.6 ? .55 : near < 3 ? .25 : 0) - .33 + this.wx.xg; let bl = 0;
    if (!head) for (const s of this.players) if (s.team !== t && !s.off && !s.gk) { const u = this.ax(t, s.x) - ax, v = this.ay(t, s.y) - ay, k = u / max(1, LEN - ax); if (u > .4 && k < .95 && abs(v - (MID - ay) * k) < .8 + (1 - k) * .4) bl = min(.6, bl + .24); }
    o.bl = bl; return sig(z) * (1 - bl * .75);
  }
  shoot(o, head, mode) {
    const t = o.team, b = this.ball, k = this.side(1 - t).find(q => q.gk), S = this.teams[t].st, R = this.R; let xg = mode === 'pen' ? .77 : mode === 'free' ? .05 + (o.e.lon - .5) * .08 : this.shotXg(o, head); const bl = mode === 'pen' ? 0 : mode === 'free' ? .25 : head ? .1 : o.bl;
    const [gx] = this.world(t, LEN, MID), d = hypot(gx - b.x, MID - b.y), gkf = k ? 1 + (.72 - k.e.gk) * .95 : 2.2, p = clamp(xg / (1 - bl * .75) * gkf, .003, .93);
    const T0won = this.teams[t].won; S.shots++; o.s.shots++; S.xg += xg; if (o.from && this.t - o.fromT < 12) o.from.s.key++;
    let res, y, z = R() * 1.8 + .2, r = R(); const block = R() < bl;
    if (this.opt.merit) { const T = this.teams[t]; T.due ??= .15 + R() * .8; T.sum = (T.sum || 0) + (block ? 0 : p); r = 1; if (!block && T.sum >= T.due) { r = 0; T.due += .5 + R(); } }      // chances add up: about one goal for every chance worth of one, instead of a throw of the dice at each shot
    if (block) res = 'block'; else if (r < p) { res = 'goal'; y = MID + (R() < .5 ? -1 : 1) * (1 + R() * 2.4); } else if (R() < (mode === 'pen' ? .75 : head ? .36 : .36)) { res = 'save'; y = MID + (R() - .5) * 6; } else if (R() < .07) { res = 'post'; y = MID + (R() < .5 ? -POST : POST); } else { res = 'wide'; y = MID + (R() < .5 ? -1 : 1) * (POST + .4 + R() * R() * 9); if (R() < .4) { y = MID + (R() - .5) * 8; z = 2.8 + R() * 3; } }
    if (res === 'goal' || res === 'save') S.on++;
    const ev = this.note('shot', { team: t, who: o.name, xg, res, head, mode, x: this.ax(t, b.x), y: this.ay(t, b.y), pid: o.p.id, by: this.set && this.t - (this.restT ?? -99) < 11 && this.set.t === t ? this.set.kind : '', since: this.t - T0won, legs: this.side(1 - t).reduce((s, q) => s + (q.gk ? 0 : q.en), 0) / max(1, this.side(1 - t).length - 1), men: this.side(t).length - this.side(1 - t).length, lane: this.lan?.[0] === t ? this.lan[1] : '' }); if (o.from && this.t - o.fromT < 12) ev.assist = o.from.name;
    const sp = head ? 15 : mode === 'pen' ? 25 : 22 + R() * 6; let D = d; if (res === 'block') { D = min(d * .5, 2 + R() * 3); y = b.y + (MID - b.y) * D / d + (R() - .5); }
    let X = res === 'block' ? b.x + (gx - b.x) * D / d : gx, dv = null;
    if (k && !k.dv && res !== 'block') {      // the ball passes him a little in front of his body; what he cannot reach he does not save
      const u = t ? -1 : 1, px = clamp((gx - k.x) * u - .0, .3, d * .75) + .3, K = gx - px * u, far = abs(gx - b.x) || .1, at = clamp(1 - px / far, .15, 1), rc = z > 1.5 ? .72 : .95; let T0 = hypot(gx - b.x, y - b.y) / sp * at; const rt = mode === 'pen' ? 0 : min(.14, T0 * .3), can = mode === 'pen' ? 2.1 : min(1.7, 2.7 * max(0, T0 - rt)); let yk = b.y + (y - b.y) * at;
      if (res === 'save') { const side = clamp(yk - k.y, -can - rc, can + rc), lim = POST - .25; yk = clamp(k.y + side, MID - lim, MID + lim); y = yk; X = K; z = min(z, 2.25); } else if (res === 'goal' && abs(yk - k.y) < 1.25) { const y2 = 2 * MID - y, k2 = b.y + (y2 - b.y) * at; if (abs(k2 - k.y) > abs(yk - k.y)) { y = y2; yk = k2; } }
      const L = yk - k.y, l = abs(L); T0 = max(.12, hypot(K - b.x, yk - b.y) / sp); if (res !== 'wide' || l < 3 && z < 2.8) { const big = l > 1.15, go = big ? clamp(l - rc - (res === 'save' ? 0 : .35), .25, can) : max(0, l - .3) * .45; dv = { t: 0, T: T0, r: min(rt, T0 * .5), x: k.x, y: k.y, vx: k.vx, vy: k.vy, slow: big ? 1 : .6, dx: 0, dy: sign(L) * go, end: T0 + (big ? 1.75 : .45) }; this.act(k, 'save', [K, yk, min(z, 2.4), T0, res === 'save' ? 1 : 0, 0]); }
    }
    const T = max(.12, hypot(X - b.x, y - b.y) / sp); this.kick++; o.tried = this.kick; if (!head) this.act(o, 'shot', d); b.vx = (X - b.x) / T; b.vy = (y - b.y) / T; b.vz = (z - b.z) / T + GRAV * T / 2; b.z = max(b.z, .1); if (dv) { k.dv = dv; if (res === 'save') k.tried = 0; }
    this.fly = { shot: 1, by: o, team: t, age: 0, T, res, ev, k, mode, as: o.from && this.t - o.fromT < 12 ? o.from : null }; this.owner = null; this.last = o; this.lastTeam = t; this.poss = t;
  }
  arrive(f) {
    const b = this.ball, t = f.team, D = 1 - t, R = this.R, o = f.by, zc = b.z; b.vz = 0; b.z = 0;
    if (f.res === 'goal') { this.score[t]++; o.s.goals++; if (f.as && f.as !== o) f.as.s.assists++; else delete f.ev.assist; this.note('goal', { team: t, who: o.name, assist: f.ev.assist, xg: f.ev.xg, mode: f.mode, head: f.ev.head, score: [...this.score], pid: o.p.id }); this.added += 35; b.vx = b.vy = 0; return this.dead0('kickoff', D, LEN / 2, MID, 48); }
    if (f.res === 'wide') { b.x = t ? -.2 : LEN + .2; this.lastTeam = R() < .24 && f.mode !== 'pen' ? D : t; return this.out(); }
    this.lastTeam = D; this.fly = null; this.kick++;
    if (f.res === 'save') {
      const k = f.k; if (!k) return; k.s.saves++; this.teams[D].st.saves++; this.last = k;
      const r = R(); if (r < .5 + .25 * (k.e.gk - .5) - this.wx.spill && f.mode !== 'pen') { k.hands = true; b.z = 1.2; this.take(k); k.hands = true; k.think = 3 + R() * 2; return; }
      b.z = min(1.9, zc); this.fly = { by: f.by, team: t, age: 9, T: 0, touched: 1 }; const side = b.y > MID ? 1 : -1; for (const q of this.players) if (q.gk) q.tried = this.kick;
      if (r < .9 - this.wx.spill * .6) { const ex = t ? 0 : LEN, w = MID + side * (POST + 1.2 + R() * 3), T = max(.3, hypot(ex - b.x, w - b.y) / 10); b.vx = (ex - b.x) / T; b.vy = (w - b.y) / T; b.vz = 2.5; for (const q of this.players) q.tried = this.kick; return; } const a = (t ? 0 : PI) + (R() - .5) * 2.2, v = 5 + R() * 6; b.vx = cos(a) * v; b.vy = sin(a) * v; b.vz = 1; return;
    }
    if (f.res === 'post') { b.x = t ? .5 : LEN - .5; this.lastTeam = t; const a = (t ? 0 : PI) + (R() - .5) * 2, v = 7 + R() * 6; b.vx = cos(a) * v; b.vy = sin(a) * v; return; }
    if (R() < .55) { const v = 13; b.vx = (t ? -1 : 1) * v; b.vy = (b.y < MID ? -1 : 1) * v * .9; } else { const a = R() * 2 * PI, v = 3 + R() * 7; b.vx = cos(a) * v; b.vy = sin(a) * v; }
  }
  foul(q, o) {
    const D = q.team, T = this.teams[D], x = o.x, y = o.y, a = this.ax(o.team, x), R = this.R; T.st.fouls++; q.s.fouls++; this.act(q, 'slide'); this.act(o, 'fall'); if (this.R() < (this.opt.merit ? .001 + .0015 * T.tac.tak : .017)) this.hurt(o); const pen = this.inBox(D, x, y), clear = !pen && a > 68 && abs(y - MID) < 18 && !this.side(D).some(z => z !== q && !z.gk && this.ax(D, z.x) < this.ax(D, x) - 1);
    let card = null; const r = R(); if (clear && r < .07 || r < (this.opt.merit ? 0 : .003)) card = 'red'; else if (r < .11 + .07 * q.e.agg + (pen ? .15 : 0) + (a > 60 ? .03 : 0)) card = 'yellow';
    if (card === 'yellow') { T.st.yellow++; if (++q.yellow === 2) card = 'second'; this.added += 12; }
    if (card === 'red' || card === 'second') { q.off = q.red = true; q.outA = this.t; T.st.red++; this.added += 40; if (q.gk) { const p = T.bench.find(p => p.pos === 'GK'), z = this.side(D).sort((u, v) => rate(u.p) - rate(v.p))[0]; if (p && z && T.subs < 5) { const s = z.slot; z.slot = q.slot; T.pend = [{ out: z, p }]; } } }
    if (card || pen) this.note(card || 'foul', { team: D, who: q.name, on: o.name, pen, tag: this.players.indexOf(q) });
    if (pen) { this.note('pen', { team: o.team }); return this.dead0('pen', o.team, this.world(o.team, LEN - 11, MID)[0], MID, 45); }
    this.dead0('free', o.team, clamp(x, 1, LEN - 1), clamp(y, 1, WID - 1), a > 65 ? 38 : card ? 40 : 18 + R() * 14);
  }

  // ---- dead balls ---------------------------------------------------------------------------------
  kickoff(t) { this.dead0('kickoff', t, LEN / 2, MID, this.t < 1 || this.half === 2 && this.t < 2701 ? 3 : 48); }
  dead0(kind, t, x, y, wait) {
    { const c = this.teams[t].tac.tim; if (c && kind !== 'pen' && this.t > 60) {      // everything takes longer; the referee adds half of it and, if it goes on, shows a card
      const x = wait * c * (kind === 'kickoff' ? .1 : .45); wait += x; this.added += x * .5; const T = this.teams[t]; T.waste += c === 2 ? x : x * .2; if (T.waste > 95 && this.R() < .22) { T.waste = 20; const q = this.side(t).filter(q => !q.yellow).sort((a, b) => (b.gk && kind === 'goalkick') - (a.gk && kind === 'goalkick') || this.R() - .5)[0]; if (q) { q.yellow = 1; T.st.yellow++; this.note('yellow', { team: t, who: q.name, waste: 1, tag: this.players.indexOf(q) }); } } } }
    const b = this.ball; if (kind !== 'kickoff' || !this.t) { b.x = clamp(x, 0, LEN); b.y = clamp(y, 0, WID); } b.z = b.vx = b.vy = b.vz = 0; this.owner = null; this.fly = null; this.poss = t; this.free = false; this.stop = wait; for (const q of this.players) { q.run = 0; q.stun = 0; }
    const S = this.side(t), out = S.filter(q => !q.gk), by = (fn) => [...out].sort((a, b) => fn(b) - fn(a))[0], close = q => -hypot(q.x - x, q.y - y);
    const k = kind === 'goalkick' ? S.find(q => q.gk) || out[0] : kind === 'corner' ? by(q => q.e.cro) : kind === 'pen' ? by(q => q.e.fin + q.e.dec * .3) : kind === 'kickoff' ? by(q => q.sd) : kind === 'free' && this.ax(t, x) > 62 ? by(q => (abs(y - MID) < 18 ? q.e.lon : q.e.cro) + close(q) * .002) : by(q => close(q) - (kind === 'throw' && abs((q.sy - .5) * 2) < .5 ? 6 : 0) - (q.sd === 0 && this.ax(t, x) > 60 ? 15 : 0));
    const job = this.teams[t].roles[kind === 'corner' ? 'cor' : kind === 'pen' ? 'pen' : kind === 'free' && this.ax(t, x) > 62 ? 'fk' : ''], man = job && out.find(q => q.p.id === job);
    this.set = { kind, t, x, y, by: man || k, all: wait }; if (kind === 'free' && this.ax(t, x) > 76 && abs(y - MID) < 15 && wait > 30) this.note('spot', { team: t }); this.doSubs(); this.setSpots();
  }
  setSpots() {
    const { kind, t, x, y, by } = this.set, R = this.R; this.offs = LEN;
    const keep = { stop: this.stop }; const b = this.ball, bx = b.x, by0 = b.y; b.x = x; b.y = y;
    if (kind !== 'kickoff') { this.owner = null; const T = this.teams; for (const k of T) k.line = clamp((k.i === t ? 9 : 4.5) + .5 * this.ax(k.i, x), 9, 60); this.fly = { shot: 1 }; this.shape(); this.fly = null; }
    b.x = bx; b.y = by0;
    for (const q of this.players) { if (q.off) continue; const a = q.team === t;
      if (kind === 'kickoff') { [q.tx, q.ty] = this.world(q.team, q.gk ? 3 : 16 + q.sd * 34 + (q.sd > .9 && a ? 2 : 0), MID + (q.sy - .5) * 52); q.urg = .6; }
      if (kind === 'corner' || kind === 'free' && this.ax(t, x) > 72 && !(abs(y - MID) < 17)) {
        if (q.gk) { if (!a) [q.tx, q.ty] = this.world(q.team, 1.2, MID); continue; } const back = a ? q.sd < .1 && q.pos !== 'CB' || q.pos === 'DM' : q.sd > .95 && q.slot === 10;
        if (back) [q.tx, q.ty] = this.world(q.team, a ? 58 : 48, MID + (q.sy - .5) * 30); else { const u = a ? LEN - 7 - R() * 8 : 4 + R() * 8, v = MID + (R() - .5) * (a ? 14 : 13); [q.tx, q.ty] = this.world(q.team, u, v); } }
      if (kind === 'free' && !a && this.ax(t, x) > 72 && abs(y - MID) < 17 && q.slot > 4 && q.slot < 9) { const gx = this.world(t, LEN, MID)[0], d = hypot(gx - x, MID - y); q.tx = x + (gx - x) / d * 9.2; q.ty = y + (MID - y) / d * 9.2 + (q.slot - 6.5) * .8; }
      if (kind === 'pen' && !q.gk) [q.tx, q.ty] = this.world(q.team, a ? 86 - (q.sd < .1 ? 25 : R() * 3) : 19 + R() * 3 + (q.sd > .9 ? 15 : 0), 14 + R() * 40); if (kind === 'pen' && q.gk && !a) [q.tx, q.ty] = this.world(q.team, .3, MID);
      if (kind === 'goalkick' && !a && !q.gk && this.ax(q.team, q.tx) > 86) q.tx = this.world(q.team, 86, 0)[0];
      if (q === by) { q.tx = x - (kind === 'pen' ? (t ? -1.5 : 1.5) : 0); q.ty = y; q.urg = .75; } else if (kind !== 'corner' && kind !== 'pen' && kind !== 'kickoff') { const d = hypot(q.tx - x, q.ty - y), m = a ? 0 : kind === 'throw' ? 3 : 9.2; if (d < m) { q.tx = x + (q.tx - x) / (d || 1) * m; q.ty = clamp(y + (q.ty - y) / (d || 1) * m, 1, 67); } }
      q.urg = max(q.urg, .5);
    }
  }
  dead() {
    const s = this.set, q = s.by, b = this.ball; this.stop -= DT; if (s.kind === 'kickoff' && this.stop < s.all - 6) { b.x = LEN / 2; b.y = MID; }
    if (this.stop > 0.05) return; if (hypot(q.x - s.x, q.y - s.y) > 2.2 && this.stop > -9) { q.tx = s.x; q.ty = s.y; q.urg = .85; this.stop = min(this.stop, -.001); this.stop = this.stop - DT; if (this.stop > -9) return; }
    this.stop = 0; this.restT = this.t; q.x = s.x; q.y = s.y; q.vx = q.vy = 0; q.dv = null; q.hands = false; b.x = clamp(s.x, .05, LEN - .05); b.y = clamp(s.y, .05, WID - .05); q.from = null; const t = s.t, ax = this.ax(t, s.x), R = this.R; this.poss = this.lastTeam = t; this.last = q; this.offs = max(...this.side(1 - t).map(z => z.gk ? 0 : this.ax(t, z.x)), LEN / 2);
    if (s.kind === 'pen') { this.owner = q; return this.shoot(q, false, 'pen'); }
    if (s.kind === 'free' && ax > 74 && abs(s.y - MID) < 17 && (s.order ? s.order === 'shoot' : R() < .3 + q.e.lon * .5)) { this.owner = q; return this.shoot(q, false, 'free'); }
    if (s.kind === 'corner' || s.kind === 'free' && ax > 70 && (abs(s.y - MID) >= 15 || s.order === 'cross')) { const c = this.side(t).filter(z => z !== q && !z.gk && this.ax(t, z.x) > 88).sort((a, b) => b.e.hea + this.nearest(b) * .05 - a.e.hea - this.nearest(a) * .05), m = c[R() * R() * c.length | 0] || q, [x, y] = m === q ? this.world(t, 96, MID) : [m.x + (t ? -1 : 1) * R() * 2, m.y + (R() - .5) * 2]; this.free = s.kind === 'corner'; this.owner = q; this.pass(q, m, x, y, true); return; }
    this.owner = q; q.held = 0; q.think = 0; if (s.kind === 'throw') { const m = this.side(t).filter(z => z !== q && !z.gk && hypot(z.x - q.x, z.y - q.y) < 24).sort((a, b) => this.nearest(b) * 1 + this.ax(t, b.x) * .05 - this.nearest(a) - this.ax(t, a.x) * .05)[0]; if (m) { this.free = true; this.pass(q, m, m.x + m.vx * .5, m.y + m.vy * .5, false, .6); } return; }
    if (s.kind === 'kickoff') { const m = this.side(t).filter(z => z !== q && !z.gk && z.sd > .25).sort((a, b) => hypot(a.x - q.x, a.y - q.y) - hypot(b.x - q.x, b.y - q.y))[0]; if (m) return this.pass(q, m, m.x, m.y, false, .5); return; }
    this.free = s.kind === 'goalkick'; this.decide(q); if (this.owner === q) { const m = this.side(t).filter(z => z !== q && !z.gk).sort((a, b) => hypot(a.x - q.x, a.y - q.y) - hypot(b.x - q.x, b.y - q.y))[0]; this.pass(q, m, m.x, m.y, false); }
  }
}
