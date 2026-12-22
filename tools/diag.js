// node tools/diag.js : is the passer's estimate right, where are passes lost, how do shots come about
import { Match } from '../src/sim.js'; import { CLUBS, sheet, makeSquad } from '../src/data.js';
const cal = {}, zone = {}, src = {}, add = (o, k, ok) => { o[k] ??= [0, 0]; o[k][0]++; o[k][1] += ok; }; let cur = null, start = 'x', startAx = 0, shots = 0, hold = [0, 0], N = +process.argv[2] || 12;
const pass = Match.prototype.pass, take = Match.prototype.take, shoot = Match.prototype.shoot, aer = Match.prototype.aerial, dead0 = Match.prototype.dead0;
const end = (m, team) => { if (cur) { const ok = team === cur.t; add(cal, (cur.loft ? 'loft ' : 'low  ') + (cur.P * 10 | 0) / 10, ok); add(zone, (cur.loft ? 'loft ' : 'low  ') + (cur.ax / 26.25 | 0) + '>' + (cur.au / 26.25 | 0), ok); cur = null; } };
Match.prototype.pass = function (o, m, x, y, l, e) { hold[0]++; hold[1] += o.held || 0; pass.call(this, o, m, x, y, l, e); cur = { t: o.team, loft: l, P: this.lastP ?? 0, ax: this.ax(o.team, o.x), au: this.ax(o.team, x) }; this.lastP = undefined; };
Match.prototype.take = function (q) { end(this, q.team); if (this.poss !== q.team || !this.from) { this.from = 1; start = 'win'; startAx = this.ax(q.team, q.x); this.t0 = this.t; } take.call(this, q); };
Match.prototype.aerial = function (c) { aer.call(this, c); end(this, this.fly?.team ?? this.lastTeam); };
Match.prototype.shoot = function (o, h, k) { const p = this.poss; add(src, (k || (h ? 'head' : 'foot')) + ' from ' + start + ' zone ' + (startAx / 26.25 | 0) + ' after ' + (this.t - this.t0 < 8 ? '<8s' : this.t - this.t0 < 20 ? '<20s' : 'long'), 0); shoot.call(this, o, h, k); src[Object.keys(src).at(-1)][1] += 0; };
Match.prototype.dead0 = function (k, t, x, y, w) { end(this, -1); start = k; this.from = 1; this.t0 = this.t + w; startAx = this.ax(t, x); dead0.call(this, k, t, x, y, w); };
for (let s = 1; s <= N; s++) new Match(sheet(CLUBS[s % 8], s, { squad: makeSquad(12.5, s) }), sheet(CLUBS[(s + 3) % 8], s + 50, { squad: makeSquad(12.5, s + 50) }), s).play();
const show = (o, sort) => Object.entries(o).sort(sort || ((a, b) => a[0] < b[0] ? -1 : 1)).forEach(([k, [n, ok]]) => console.log(k.padEnd(40), (n / N / 2).toFixed(1).padStart(7), (ok / n).toFixed(2)));
console.log('estimate bucket, per team per match, real success'); show(cal); console.log('zone'); show(zone); console.log('shots'); show(src, (a, b) => b[1][0] - a[1][0]); console.log('hold', hold[1] / hold[0]);
