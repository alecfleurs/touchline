// The career: 56 clubs in four divisions, a 28-day season, cup and Champions League, and everything a manager decides.
// Plain JSON in, plain JSON out. No screen code, so whole careers can be simulated in Node.
import { brief, remember } from './rival.js';
import { BASE, LEVEL, ATTR, KEYS, FORMATIONS, DUTY, PLANS, SURNAMES, LEVELS, DIVISIONS, ABILITY, ABFOR, DRILLS, WEIGHT, worldClubs, makeSquad, rate, fit, rng } from './data.js';
export const DAYS = 28, SQUAD_MAX = 28, SQUAD_MIN = 16;
export const CUPDAYS = [3, 8, 13, 19, 27], CUPNAMES = ['Round of 32', 'Round of 16', 'Quarter-final', 'Semi-final', 'Final'];
export const CLDAYS = [2, 5, 9, 12, 16, 18, 21, 24, 28], CLNAMES = ['Group day 1', 'Group day 2', 'Group day 3', 'Group day 4', 'Group day 5', 'Group day 6', 'Quarter-final', 'Semi-final', 'Final'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, R = Math.random, pickOne = a => a[R() * a.length | 0], round = (v, n) => Math.round(v / n) * n;
const MONEY = [4.6, 2.75, 1.65, 1];      // how rich each division is
export const BUILD = { stadium: ['Stadium', 'More seats, more gate money'], training: ['Training ground', 'Players improve faster'], medical: ['Medical centre', 'More rests and treatments every day'], academy: ['Academy', 'Better youth players, more places'], shop: ['Fan shop', 'Steady income every day'] };
export const seats = l => [3000, 5000, 8000, 12000, 17000, 24000, 33000, 44000, 57000, 72000][clamp(l, 1, 10) - 1];
export const upCost = l => round(280000 * 1.62 ** (l - 1), 10000), upDays = l => 2 + l;

// ---- players ------------------------------------------------------------------------------------------
let uid = 1; const newId = W => W.nid = (W.nid || 5000) + 1;
export const qual = p => Math.round(rate(p) * 5);      // quality in percent, as in Top Eleven
export const value = p => { const q = rate(p), a = p.age, f = a < 20 ? 1.35 : a < 23 ? 1.25 : a < 26 ? 1.12 : a < 29 ? 1 : a < 31 ? .75 : a < 33 ? .5 : .28; return Math.max(20000, round(650000 * 1.4 ** (q - 10) * f * (1 + ((p.tal || 3) - 3) * (a < 26 ? .12 : .03)) * (p.ab ? 1.12 : 1), 10000)); };
export const wageOf = p => round(value({ ...p, age: 26 }) * .0025 + 300, 100);
const ageGrow = a => a < 19 ? 1.35 : a < 21 ? 1.15 : a < 23 ? .9 : a < 26 ? .55 : a < 29 ? .3 : a < 31 ? .16 : .07;
export function grow(p, points, focus) {   // points towards the next +1; returns the attributes gained
  const room = clamp((p.pot - rate(p)) / 1.6 + .2, .12, 1), out = []; p.x = (p.x || 0) + points * ageGrow(p.age) * (.55 + .15 * p.tal) * room;
  while (p.x >= 100) { p.x -= 100; const w = WEIGHT[p.pos], L = KEYS.filter(k => p.a[k] < 20 && (k !== 'gk' || p.pos === 'GK')).map(k => [k, (w[k] || .15) * (focus?.includes(k) ? 3 : .35) * (p.fo === k ? 4 : 1)]); if (!L.length) break; let r = R() * L.reduce((s, l) => s + l[1], 0); const k = (L.find(l => (r -= l[1]) < 0) || L[0])[0]; p.a[k]++; out.push(k); (p.up ??= {})[k] = (p.up[k] || 0) + 1; } return out;
}
function dress(W, p, extra = {}) {   // everything a career player carries on top of his attributes
  p.id = newId(W); p.tal ??= 1 + (R() < .75) + (R() < .5) + (R() < .22) + (R() < .1); p.pot = clamp(rate(p) + (p.age < 20 ? 2.2 : p.age < 23 ? 1.5 : p.age < 26 ? .8 : .3) * (.5 + p.tal * .25), 5, 19.5);
  Object.assign(p, { look: `${R() * 5 | 0}.${R() * 5 | 0}.${R() * 5 | 0}.${R() < .3 ? 1 : 0}`, con: 100, mor: 70, inj: 0, sus: 0, yc: 0, x: R() * 80 | 0, till: R() < .18 ? 1 : 2 + (R() * 2 | 0), s: { g: 0, as: 0, m: 0, r: 0 }, car: { g: 0, as: 0, m: 0 }, ...extra }); if (p.look.split('.')[0] > 1 && p.look.split('.')[0] < 4) p.look = p.look.replace(/^(.\..)\.\d/, '$1.2');
  if (!p.ab && R() < .1 + p.tal * .03) p.ab = pickOne(ABFOR[p.pos]); p.wage = wageOf(p); return p;
}
export function makePlayer(W, level, o = {}) { const sq = makeSquad(level, R() * 1e9 | 0, SURNAMES), L = o.pos ? sq.filter(p => p.pos === o.pos) : sq, p = pickOne(L); if (o.age) p.age = o.age; return dress(W, p, o.extra); }
function clubSquad(W, level) { const sq = makeSquad(level, R() * 1e9 | 0, SURNAMES).map(p => dress(W, p)); sq.forEach((p, i) => p.no = [1, 12, 3, 13, 4, 5, 14, 15, 2, 16, 6, 17, 8, 18, 19, 10, 20, 11, 21, 7, 9, 22, 23][i] ?? 30 + i); return sq; }

// ---- a new world ----------------------------------------------------------------------------------------
export function newWorld(o = {}) {
  const W = { v: 2, seed: R() * 1e9 | 0, season: 1, day: 1, me: 55, cash: 1500000, rest: 12, treat: 3, boost: 5, news: [], hist: [], cabinet: [], rec: { w: 0, d: 0, l: 0 }, nid: 5000, diff: o.diff ?? 1, h2h: {} };
  W.clubs = worldClubs(W.seed); W.div = [0, 1, 2, 3].map(d => W.clubs.slice(d * 14, d * 14 + 14).map(c => c.id)); const me = W.clubs[W.me];
  Object.assign(me, { name: 'Belgrade Kites', code: 'KIT', c1: '#ff5a3c', c2: '#ffffff', sh: '#1b1b22', pat: '', badge: { s: 0, y: 0 }, ...o }); me.ground ||= 'Kite Park'; me.q = 0;
  for (const d of [0, 1, 2, 3]) for (const id of W.div[d]) W.clubs[id].lv = LEVELS[d] + W.clubs[id].q;
  me.lv = LEVELS[3]; me.sq = clubSquad(W, me.lv - .1); me.sq.length = Math.min(me.sq.length, 23);
  W.b = { stadium: 1, training: 1, medical: 1, academy: 1, shop: 1 }; W.bon = { att: 0, def: 0, pos: 0, phy: 0 }; W.plan = ['Finishing', 'Passing circle', 'Defending shape', 'Attacking patterns']; W.auto = 1; W.ticket = 10; W.led = {}; W.youth = [];
  const x = best(W, '4-3-3'); W.t = { form: '4-3-3', ...x, duty: FORMATIONS['4-3-3'].map(s => DUTY[s.pos]), tac: { ...PLANS.Balanced }, roles: {} }; autoRoles(W);
  startSeason(W, null); for (let i = 0; i < 2; i++) intake(W); say(W, 'Welcome', `You take over ${me.name} in the ${DIVISIONS[3]}. The top three go up.`); return W;
}
export const me = W => W.clubs[W.me], myDiv = W => W.div.findIndex(L => L.includes(W.me)), club = (W, id) => W.clubs[id];
export function say(W, title, text) { W.news.unshift({ s: W.season, d: W.day, title, text }); W.news.length = Math.min(W.news.length, 60); }
export function pay(W, what, sum) { W.cash += sum; W.led[what] = (W.led[what] || 0) + sum; }

function startSeason(W, clubsCL) {
  W.day = 1; W.res = {}; W.stats = {}; W.led = {}; W.offers = []; W.bidOut = {}; const my = myDiv(W);
  W.tab = {}; W.clubs.forEach(c => W.tab[c.id] = { p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pt: 0, fm: '' });
  // rivals in our division get real squads that last the season; everyone else is made when needed
  W.clubs.forEach(c => { if (c.id === W.me) return; if (W.div[my].includes(c.id)) c.sq = clubSquad(W, c.lv); else delete c.sq; });
  W.fix = W.div.map(L => { const n = L.length, a = [...L].sort(() => R() - .5), F = []; for (let r = 0; r < n - 1; r++) { const day = []; for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; day.push((r + (i ? i : 0)) % 2 ? [y, x] : [x, y]); } F.push(day); a.splice(1, 0, a.pop()); } return [...F, ...F.map(d => d.map(([x, y]) => [y, x]))]; });
  const others = W.div.flat().filter(id => !W.div[my].includes(id)).sort(() => R() - .5); W.cup = { r: 0, alive: 32, ties: pair([...W.div[my], ...others.slice(0, 18)].sort(() => R() - .5)), log: [] }; fairDraw(W, my);
  const top = clubsCL || W.div.flatMap((L, d) => [...L].sort((x, y) => club(W, y).lv - club(W, x).lv).filter(i => i !== W.me).slice(0, d === 0 ? 7 : 3)); W.cl = { g: [0, 1, 2, 3].map(() => []), tab: {}, ties: null, r: 0, log: [] }; top.slice(0, 16).forEach((id, i) => { W.cl.g[(i < 4 || i > 7 && i < 12) ? i % 4 : 3 - i % 4].push(id); W.cl.tab[id] = { p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pt: 0, fm: '' }; });
  sponsors(W); W.goals = objectives(W); market(W, true); lots(W);
}
const pair = L => { const o = []; for (let i = 0; i < L.length; i += 2) o.push([L[i], L[i + 1]]); return o; };
// the first cup round is no execution: at most one division up
function fairDraw(W, my) { const T = W.cup.ties, t = T.find(t => t.includes(W.me)), k = t[0] === W.me ? 1 : 0, dv = id => W.div.findIndex(L => L.includes(id)); if (dv(t[k]) >= my - 1) return; for (const u of T) for (const i of [0, 1]) if (u !== t && dv(u[i]) >= my - 1) { [t[k], u[i]] = [u[i], t[k]]; return; } }
const GROUP = [[[0, 1], [2, 3]], [[2, 0], [3, 1]], [[0, 3], [1, 2]], [[1, 0], [3, 2]], [[0, 2], [1, 3]], [[3, 0], [2, 1]]];
function sponsors(W) { const m = MONEY[myDiv(W)]; W.sponsor = null; W.spons = [{ n: 'Norrwind Energy', t: 'Steady money every day', day: round(22000 * m, 500), win: 0, sign: 0 }, { n: 'Volta Drinks', t: 'Little per day, a lot per win', day: round(9000 * m, 500), win: round(38000 * m, 1000), sign: 0 }, { n: 'Karavan Travel', t: 'Most of it on signing', day: round(6000 * m, 500), win: round(6000 * m, 1000), sign: round(380000 * m, 10000) }]; }
export function signSponsor(W, i) { if (W.sponsor) return; W.sponsor = W.spons[i]; if (W.sponsor.sign) pay(W, 'Sponsor', W.sponsor.sign); }
function objectives(W) { const m = MONEY[myDiv(W)], d = myDiv(W), O = [['top', d ? 'Finish in the top three' : 'Win the title or finish second', d ? 3 : 2, 500000], ['goals', 'Score 45 league goals', 45, 220000], ['cup', 'Reach the cup quarter-final', 2, 260000], ['young', 'Give players under 21 thirty appearances', 30, 200000], ['clean', 'Keep eight clean sheets in the league', 8, 200000]]; return [O[0], ...O.slice(1).sort(() => R() - .5).slice(0, 2)].map(([k, t, n, c]) => ({ k, t, n, c: round(c * m, 10000), at: 0, done: 0 })); }
export const pos = (W, id = W.me) => table(W, W.div.findIndex(L => L.includes(id))).findIndex(r => r.id === id) + 1;
const order = T => (a, b) => T[b].pt - T[a].pt || (T[b].f - T[b].a) - (T[a].f - T[a].a) || T[b].f - T[a].f || a - b;
export const table = (W, d) => [...W.div[d]].sort(order(W.tab)).map(id => ({ id, ...W.tab[id] }));
export const groupTable = (W, g) => [...W.cl.g[g]].sort(order(W.cl.tab)).map(id => ({ id, ...W.cl.tab[id] }));

// ---- lineups -----------------------------------------------------------------------------------------------
export const ready = p => !p.inj && !p.sus;
export const eff = (p, ps) => (p.pos2 === ps && p.pos !== ps ? rate(p, p.pos) * .97 : rate(p, ps)) * (.8 + .2 * p.con / 100) * (.96 + .08 * p.mor / 100);
export function best(W, form, squad = me(W).sq) {
  const S = FORMATIONS[form], left = squad.filter(ready), xi = []; for (const p of squad) if (left.length < 11 && !left.includes(p)) left.push(p);
  const idx = S.map((s, i) => i).sort((a, b) => squad.filter(p => fit(p, S[a].pos) >= .98).length - squad.filter(p => fit(p, S[b].pos) >= .98).length); for (const i of idx) { left.sort((a, b) => eff(b, S[i].pos) - eff(a, S[i].pos)); xi[i] = left.shift().id; }
  const bench = [], take = f => { const c = left.filter(f).sort((a, b) => eff(b, b.pos) - eff(a, a.pos))[0]; if (c) bench.push(left.splice(left.indexOf(c), 1)[0].id); }; for (const f of [p => p.pos === 'GK', p => p.pos === 'CB', p => 'LBRB'.includes(p.pos), p => 'DMCM'.includes(p.pos), p => 'LMRMLWRWAM'.includes(p.pos), p => p.pos === 'ST', p => p.pos !== 'GK']) take(f); return { xi, bench };
}
export const P = (W, id) => me(W).sq.find(p => p.id === id);
export function tidy(W) {   // lineup without anyone sold, hurt or banned; returns the names of those replaced
  const out = [], S = FORMATIONS[W.t.form], ok = id => { const p = P(W, id); return p && ready(p); }; const used = () => new Set([...W.t.xi, ...W.t.bench]);
  W.t.bench = W.t.bench.filter(ok); W.t.xi.forEach((id, i) => { if (ok(id)) return; const g = S[i].pos === 'GK', L = me(W).sq.filter(p => ready(p) && !W.t.xi.includes(p.id) && (g || p.pos !== 'GK')).sort((a, b) => eff(b, S[i].pos) - eff(a, S[i].pos)), n = L[0] || me(W).sq.find(p => !W.t.xi.includes(p.id)); if (P(W, id)) out.push(P(W, id).name); W.t.xi[i] = n.id; W.t.bench = W.t.bench.filter(x => x !== n.id); });
  const free = me(W).sq.filter(p => ready(p) && !used().has(p.id)).sort((a, b) => eff(b, b.pos) - eff(a, a.pos)); const hasGK = () => W.t.bench.some(id => P(W, id).pos === 'GK'); while (W.t.bench.length < 7 && free.length) { const k = !hasGK() && free.findIndex(p => p.pos === 'GK'); W.t.bench.push(free.splice(k > 0 ? k : 0, 1)[0].id); } return out;
}
export function autoRoles(W) { const L = W.t.xi.map(i => P(W, i)).filter(p => p && p.pos !== 'GK'), top = f => [...L].sort((a, b) => f(b) - f(a))[0].id; W.t.roles = { cap: top(p => p.age * .4 + rate(p)), pen: top(p => p.a.fin + p.a.dec * .3 + (p.ab === 'pen' ? 6 : 0)), fk: top(p => p.a.lon + (p.ab === 'free' ? 6 : 0)), cor: top(p => p.a.cro + (p.ab === 'corner' ? 6 : 0)) }; }
const BON = { att: 'fin dri cro lon', def: 'tac mar pos gk', pos: 'pas vis tec dec', phy: 'pac sta str wor' };
export function matchMan(p, bon, cap) {   // a career player as the engine sees him today
  const a = { ...p.a }; if (p.ab) for (const [k, v] of Object.entries(ABILITY[p.ab][1])) a[k] = Math.min(21, a[k] + v); for (const b in BON) if (bon?.[b]) for (const k of BON[b].split(' ')) a[k] *= 1 + bon[b] / 100;
  return { id: p.id, name: p.name, pos: p.pos, pos2: p.pos2, age: p.age, a, no: p.no, look: p.look, mul: (.965 + .07 * p.mor / 100) * (cap ? 1.01 : 1), en0: .5 + .5 * p.con / 100 };
}
export const lvl = W => LEVEL[W.diff ?? 1];
export function mySheet(W) { const cap = W.t.xi.includes(W.t.roles.cap), g = i => matchMan(P(W, i), W.bon, cap); return { name: me(W).name, club: W.me, form: W.t.form, xi: W.t.xi.map(g), bench: W.t.bench.map(g), duty: [...W.t.duty], tac: { ...W.t.tac }, roles: { ...W.t.roles }, human: 1, tire: lvl(W).tire }; }
export function clubSheet(W, id) {
  const c = club(W, id); let sq = c.sq; if (!sq) { const r = rng(c.id * 977 + W.season * 31 + W.seed % 9973); sq = makeSquad(c.lv, r() * 1e9 | 0, SURNAMES).map((p, i) => ({ ...p, con: 100, mor: 70, no: i + 1, look: `${r() * 5 | 0}.${r() * 5 | 0}.2.${r() < .3 ? 1 : 0}` })); }
  const x = best(W, c.form, sq), g = i => matchMan(sq.find(p => p.id === i)), rc = rng(id * 131 + W.season * 977 + W.day * 7 + W.seed % 8191), tired = Math.min(1, (W.day - 1) / 6) * 17; const up = g0 => { const p = g(g0); p.en0 = .5 + .5 * clamp(98 - tired - rc() * 9, 60, 100) / 100; return p; }; return { name: c.name, club: id, form: c.form, xi: x.xi.map(up), bench: x.bench.map(up), duty: FORMATIONS[c.form].map(s => DUTY[s.pos]), tac: { ...PLANS[c.plan] }, roles: {}, edge: lvl(W).opp };
}
// the club as it meets us: with everything its manager has learned about us
export const rivalSheet = (W, id) => brief(W, id, clubSheet(W, id));
export { plan as rivalPlan, HABIT } from './rival.js';
export const strength = (W, id) => { if (id === W.me) return W.t.xi.reduce((s, i, k) => s + (P(W, i) ? eff(P(W, i), FORMATIONS[W.t.form][k].pos) : 5), 0) / 11; const c = club(W, id); return c.lv + 1.25; };

// ---- matches ---------------------------------------------------------------------------------------------------
export function todays(W) {   // our matches still to be played today
  const o = [], d = myDiv(W); if (W.day <= 26 && !W.res['L' + W.day]) { const f = W.fix[d][W.day - 1].find(f => f.includes(W.me)); o.push({ comp: 'league', key: 'L' + W.day, home: f[0], away: f[1], label: `${DIVISIONS[d]}, round ${W.day}` }); }
  const c = CUPDAYS.indexOf(W.day); if (c >= 0 && !W.res['C' + c]) { const f = W.cup.ties.find(f => f.includes(W.me)); if (f) o.push({ comp: 'cup', key: 'C' + c, home: f[0], away: f[1], label: `Cup, ${CUPNAMES[c].toLowerCase()}`, ko: 1 }); }
  const e = CLDAYS.indexOf(W.day); if (e >= 0 && !W.res['E' + e]) { const f = clTies(W, e).find(f => f.includes(W.me)); if (f) o.push({ comp: 'cl', key: 'E' + e, home: f[0], away: f[1], label: `Champions League, ${CLNAMES[e].toLowerCase()}`, ko: e > 5 ? 1 : 0 }); } return o;
}
function clTies(W, e) { return e < 6 ? W.cl.g.flatMap(g => GROUP[e].map(([a, b]) => [g[a], g[b]])) : W.cl.ties || []; }
export function fixtures(W) { const d = myDiv(W), o = []; for (let i = W.day; i <= 26; i++) { const f = W.fix[d][i - 1].find(f => f.includes(W.me)); o.push({ day: i, comp: 'League', opp: f[0] === W.me ? f[1] : f[0], home: f[0] === W.me, done: W.res['L' + i] }); } CUPDAYS.forEach((x, c) => { if (x >= W.day && c === W.cup.r) { const f = W.cup.ties.find(f => f.includes(W.me)); if (f && !W.res['C' + c]) o.push({ day: x, comp: 'Cup', opp: f[0] === W.me ? f[1] : f[0], home: f[0] === W.me }); } }); CLDAYS.forEach((x, e) => { if (x >= W.day && !W.res['E' + e]) { const f = clTies(W, e).find(f => f.includes(W.me)); if (f) o.push({ day: x, comp: 'Champions', opp: f[0] === W.me ? f[1] : f[0], home: f[0] === W.me }); } }); return o.filter(f => !f.done).sort((a, b) => a.day - b.day); }
const poi = l => { let k = 0, p = Math.exp(-l), s = p, u = R(); while (u > s && k < 9) { k++; p *= l / k; s += p; } return k; };
export function quick(W, h, a, ko) { const d = clamp(strength(W, h) + .3 - strength(W, a), -6, 6), x = poi(1.32 * Math.exp(.27 * d)), y = poi(1.32 * Math.exp(-.27 * d)), r = { s: [x, y] }; if (ko && x === y) r.pen = R() < .5 + d * .03 ? [5, 4] : [4, 5]; return r; }
const won = (r, i) => (r.pen ? r.pen[i] > r.pen[1 - i] : r.s[i] > r.s[1 - i]);
function book(T, h, a, s) { for (const [i, id] of [h, a].entries()) { const t = T[id], f = s[i], g = s[1 - i]; t.p++; t.f += f; t.a += g; const c = f > g ? 'w' : f < g ? 'l' : 'd'; t[c]++; t.pt += { w: 3, d: 1, l: 0 }[c]; t.fm = (t.fm + c).slice(-5); } }
function scorers(W, id, n) { const L = club(W, id).sq; if (!L || id === W.me) return; const w = p => ({ ST: 8, LW: 4, RW: 4, AM: 4, LM: 2, RM: 2, CM: 2, DM: 1, CB: .6, LB: .5, RB: .5, GK: 0 })[p.pos] * (.4 + rate(p) / 12) * (p === L.filter(z => z.pos === p.pos)[0] ? 1.6 : .6); while (n--) { let r = R() * L.reduce((s, p) => s + w(p), 0); const p = L.find(p => (r -= w(p)) < 0) || L[0]; p.s.g++; } }
function runRound(W, comp, k, mine) {   // play everybody else's matches of a round and book ours
  const log = [], go = (h, a, ko) => { const r = mine && (h === W.me || a === W.me) ? mine : quick(W, h, a, ko); log.push({ h, a, s: r.s, pen: r.pen }); return r; };
  if (comp === 'league') { W.div.forEach((L, d) => W.fix[d][k].forEach(([h, a]) => { const r = go(h, a); book(W.tab, h, a, r.s); if (d === myDiv(W)) { scorers(W, h, r.s[0]); scorers(W, a, r.s[1]); } })); W.res['L' + (k + 1)] = log; }
  if (comp === 'cup') { const next = W.cup.ties.map(([h, a]) => { const r = go(h, a, 1); return won(r, 0) ? h : a; }); W.res['C' + k] = log; W.cup.log.push(log); W.cup.r = k + 1; if (next.length > 1) W.cup.ties = pair(next.sort(() => R() - .5)); else { W.cup.winner = next[0]; W.cup.ties = []; } if (next.length > 1 && next.includes(W.me)) prize(W, 'Cup prize', [60, 90, 150, 260][k] * 1000); if (W.cup.winner === W.me) { trophy(W, 'Cup'); prize(W, 'Cup prize', 700000); } goal(W, 'cup', next.includes(W.me) ? k + 1 : -1); }
  if (comp === 'cl') { const T = clTies(W, k), next = T.map(([h, a]) => { const r = go(h, a, k > 5); if (k < 6) book(W.cl.tab, h, a, r.s); if ((h === W.me || a === W.me) && won(r, h === W.me ? 0 : 1)) prize(W, 'Champions League', (k < 6 ? 90 : 300) * 1000); return won(r, 0) ? h : a; }); W.res['E' + k] = log; W.cl.log.push(log); W.cl.r = k + 1; if (k === 5) { const g = [0, 1, 2, 3].map(i => groupTable(W, i)); W.cl.ties = [[g[0][0], g[1][1]], [g[1][0], g[0][1]], [g[2][0], g[3][1]], [g[3][0], g[2][1]]].map(t => t.map(x => x.id)); } else if (k > 5) { if (next.length > 1) W.cl.ties = pair(next); else { W.cl.ties = []; W.cl.winner = next[0]; if (next[0] === W.me) { trophy(W, 'Champions League'); prize(W, 'Champions League', 2500000); } } } }
}
const prize = (W, w, c) => pay(W, w, round(c * MONEY[myDiv(W)], 10000));
function trophy(W, n) { W.cabinet.push({ n, s: W.season, d: myDiv(W) }); say(W, `${n} winners!`, 'The trophy is in your cabinet.'); }
function goal(W, k, v) { const g = W.goals.find(g => g.k === k); if (!g) return; if (k === 'cup') { if (v > 0) g.at = Math.max(g.at, v); } else g.at += v; if (!g.done && k !== 'top' && g.at >= g.n) { g.done = 1; pay(W, 'Objectives', g.c); say(W, 'Objective met', `${g.t}. The board pays ${cash(g.c)}.`); } }
export const cash = n => (n < 0 ? '-' : '') + '€' + (Math.abs(n) >= 1e6 ? (Math.abs(n) / 1e6).toFixed(Math.abs(n) >= 1e8 ? 0 : 2).replace(/(\.\d)0$/, '$1').replace(/\.0$/, '') + 'M' : Math.round(Math.abs(n) / 1000) + 'K');

// our match is over: M is the engine's match with us as team `side`
export function finish(W, fx, M, side, pen) {
  const won3 = M.score[side] - M.score[1 - side], home = fx.home === W.me, same = side === (home ? 0 : 1), res = { s: same ? [...M.score] : [M.score[1], M.score[0]], pen }, out = { gate: 0, win: 0, grown: [], lost: [], stars: null };
  const w = pen ? pen[home ? 0 : 1] > pen[home ? 1 : 0] : won3 > 0, dr = !pen && won3 === 0; W.rec[w ? 'w' : dr ? 'd' : 'l']++; { const o = home ? fx.away : fx.home, h = (W.h2h ??= {})[o] ??= [0, 0, 0, []]; h[w ? 0 : dr ? 1 : 2]++; h[3].unshift([W.season, W.day, home ? 1 : 0, ...res.s]); h[3].length = Math.min(5, h[3].length); }
  remember(W, home ? fx.away : fx.home, M, side, w ? 1 : dr ? 0 : -1); for (const d of M.deeds || []) { const p = P(W, d.id); if (p) p.mor = clamp(p.mor + d.mor, 5, 100); }
  const all = [...M.players.filter(q => q.team === side), ...M.teams[side].used], league = fx.comp === 'league';
  for (const p of me(W).sq) if (p.sus && !all.some(q => q.p.id === p.id)) p.sus--;
  for (const q of all) {
    const p = P(W, q.p.id); if (!p) continue; const end = q.outA || M.t, min = Math.max(1, (end - q.inA) / 60), r = M.rate(q); p.s.m++; p.car.m++; p.s.g += q.s.goals; p.car.g += q.s.goals; p.s.as += q.s.assists; p.car.as += q.s.assists; p.s.r += r; p.last = r;
    p.con = clamp(p.con - (q.p.en0 - q.en) * 44 - 1, 20, 100); p.mor = clamp(p.mor + (w ? 7 : dr ? 0 : -6) + (r - 6.6) * 3 + q.s.goals * 2, 5, 100);
    if (q.inj) { p.inj = (1 + (R() * R() * 8 | 0)) * (q.worse ? 2 : 1) + (q.worse ? 1 : 0); out.lost.push(`${p.name}: injured, ${p.inj} day${p.inj > 1 ? 's' : ''}`); } if (q.red) { p.sus = 1; out.lost.push(`${p.name}: suspended for one match`); } else if (q.yellow && league && ++p.yc % 4 === 0) { p.sus = 1; out.lost.push(`${p.name}: fourth yellow, misses one match`); }
    const g = grow(p, (min / 90) * (22 + (r - 6.5) * 6 + q.s.goals * 8), 'fin pas tac gk dec'.split(' ')); if (g.length) out.grown.push([p.id, g]); if (league && p.age < 21) goal(W, 'young', 1);
  }
  for (const p of me(W).sq) if (!all.some(q => q.p.id === p.id) && ready(p)) p.mor = clamp(p.mor - (W.t.bench.includes(p.id) ? .6 : 1.4), 5, 100);
  if (home) { const s = seats(W.b.stadium), form = W.tab[W.me].fm.split('').reduce((n, c) => n + (c === 'w' ? .05 : c === 'l' ? -.05 : 0), 0), fair = [28, 21, 15, 10][myDiv(W)], fill = clamp((.72 + form + (fx.comp !== 'league' ? .1 : 0)) * Math.exp(-(W.ticket - fair) / fair * .75), .08, 1); out.crowd = Math.round(s * fill); out.gate = round(out.crowd * W.ticket * lvl(W).pay, 1000); pay(W, 'Gate', out.gate); }
  if (w) { if (W.sponsor?.win) { out.win = W.sponsor.win; pay(W, 'Sponsor', out.win); } } if (W.winbon) { if (w) { pay(W, 'Win bonuses', -W.winbon); for (const q of all) { const p = P(W, q.p.id); if (p) p.mor = clamp(p.mor + 6, 5, 100); } } W.winbon = 0; }
  for (const k in W.bon) W.bon[k] = Math.max(0, W.bon[k] - 2); if (league) { goal(W, 'goals', M.score[side]); if (M.score[1 - side] === 0) goal(W, 'clean', 1); }
  runRound(W, fx.comp, +fx.key.slice(1) - (league ? 1 : 0), res); if (M.score[side] > (W.recs?.big?.[0] ?? 0)) (W.recs ??= {}).big = [M.score[side], M.score[1 - side], fx.home === W.me ? fx.away : fx.home]; return out;
}
export const bonusCost = W => round(45000 * MONEY[myDiv(W)], 1000);
export const doneToday = (W, key) => W.res[key]?.find(m => m.h === W.me || m.a === W.me);

// ---- a day passes ------------------------------------------------------------------------------------------------
export function endDay(W) {
  if (W.day <= 26 && !W.res['L' + W.day]) runRound(W, 'league', W.day - 1); const c = CUPDAYS.indexOf(W.day), e = CLDAYS.indexOf(W.day); if (c >= 0 && !W.res['C' + c]) runRound(W, 'cup', c); if (e >= 0 && !W.res['E' + e]) runRound(W, 'cl', e);
  const m = MONEY[myDiv(W)], sq = me(W).sq; if (W.auto && !W.trained) train(W, W.plan, sq.filter(p => ready(p) && p.con > 72).map(p => p.id));
  pay(W, 'Television', round(26000 * m * lvl(W).pay, 100)); if (W.sponsor) pay(W, 'Sponsor', W.sponsor.day); pay(W, 'Fan shop', round(5000 * W.b.shop * (1 + W.b.shop * .15), 100)); pay(W, 'Wages', -sq.reduce((s, p) => s + p.wage, 0));
  for (const p of sq) { p.con = clamp(p.con + 12 + W.b.medical * .5 + (80 - p.con) * .08, 0, 100); if (p.inj) p.inj--; p.mor += (62 - p.mor) * .03; } W.trained = 0; W.rest = Math.min(40, W.rest + 2 + W.b.medical); W.treat = Math.min(15, W.treat + (W.day % 2 || W.b.medical > 4 ? 1 : 0)); W.boost = Math.min(15, W.boost + (W.day % 2 ? 1 : 0) + (W.b.medical > 6 ? 1 : 0)); for (const k in W.bon) W.bon[k] = Math.max(0, W.bon[k] - 1);
  if (W.up && --W.up.d <= 0) { W.b[W.up.k]++; say(W, 'Building finished', `${BUILD[W.up.k][0]} is now level ${W.b[W.up.k]}.`); W.up = null; }
  if (W.day === 19) { const L = sq.filter(p => p.till <= 1); if (L.length) say(W, 'Contracts running out', `${L.length} player${L.length > 1 ? 's' : ''} will leave after the season unless you extend: ${L.map(p => p.name).join(', ')}.`); }
  youthDay(W); rivalsBid(W); W.day++; W.offers = W.offers.filter(o => o.till >= W.day && P(W, o.p)); if (W.day % 3 === 1) market(W); lots(W); if (W.cash < 0) say(W, 'The account is empty', 'Sell a player or cut wages. The board covers small debts, but a debt over €1M sells your most valuable player.');
  if (W.cash < -1e6) { const p = [...sq].sort((a, b) => value(b) - value(a))[0]; if (sq.length > SQUAD_MIN) { pay(W, 'Transfers', value(p)); drop(W, p); say(W, 'Forced sale', `${p.name} was sold for ${cash(value(p))} to pay the debts.`); } } return W.day > DAYS;
}
export function train(W, names, ids) {   // one session a day for whoever takes part
  const D = names.map(n => DRILLS.find(d => d[0] === n)).filter(Boolean), out = []; if (!D.length || !ids.length) return out; const camp = .82 + W.b.training * .09;
  for (const id of ids) { const p = P(W, id); if (!p || !ready(p)) continue; for (const d of D) { if (d[1] === 'gk' && p.pos !== 'GK') continue; if (p.con < 25) break; p.con -= d[2] * .8; const w = d[1].split(' ').some(k => (WEIGHT[p.pos][k] || 0) >= 1) ? 1 : .45, g = grow(p, 13 * camp * w * (.6 + .4 * p.con / 100), d[1].split(' ')); if (g.length) out.push([p.id, g]); if (R() < .0008 * d[2] * (110 - p.con) / 40) { p.inj = 1 + (R() * 3 | 0); say(W, 'Training injury', `${p.name} is out for ${p.inj} day${p.inj > 1 ? 's' : ''}.`); break; } } if (p.learn && ++p.learnt >= 8) { p.pos2 = p.learn; say(W, 'New position', `${p.name} can now play ${p.learn}.`); p.learn = null; } }
  for (const d of D) W.bon[d[3]] = Math.min(10, W.bon[d[3]] + 1.2 * Math.min(1, ids.length / 11)); W.trained = 1; W.lastTrain = out; return out;
}
export const TIRED = names => names.reduce((s, n) => s + DRILLS.find(d => d[0] === n)[2] * .8, 0);
export function care(W, kind, p) { if (kind === 'rest') { if (W.rest < 1 || p.con >= 99) return 0; W.rest--; p.con = Math.min(100, p.con + 15); } if (kind === 'treat') { if (W.treat < 1 || !p.inj) return 0; W.treat--; p.inj = Math.max(0, p.inj - 2); } if (kind === 'boost') { if (W.boost < 1 || p.mor >= 99) return 0; W.boost--; p.mor = Math.min(100, p.mor + 20); } return 1; }
export function restAll(W) { let n = 0; while (W.rest) { const p = W.t.xi.map(i => P(W, i)).filter(p => p && p.con < 90).sort((a, b) => a.con - b.con)[0]; if (!p) break; care(W, 'rest', p); n++; } return n; }
export function upgrade(W, k) { const l = W.b[k], c = upCost(l); if (W.up || l >= 10 || W.cash < c) return false; pay(W, 'Building', -c); W.up = { k, d: upDays(l) }; return true; }

// ---- academy --------------------------------------------------------------------------------------------------------
export const places = W => 3 + (W.b.academy / 2 | 0);
function intake(W) { if (W.youth.length >= places(W)) return; const a = W.b.academy, tal = clamp(2 + (R() < .55) + (R() < .1 + a * .06) + (R() < .03 + a * .03), 1, 5), p = makePlayer(W, LEVELS[myDiv(W)] - 3.4 + a * .16 + R(), { age: 16 + (R() * 2 | 0), extra: { tal, youth: 1, till: 4 } }); p.pot = clamp(rate(p) + 1.6 + tal * .95 + a * .1, 6, 19.5); p.days = 0; p.wage = 300; W.youth.push(p); say(W, 'New face in the academy', `${p.name}, ${p.age}, ${p.pos}, talent ${tal} of 5.`); }
function youthDay(W) { for (const p of W.youth) { p.days++; grow(p, 34 * (.85 + W.b.academy * .08), p.fo ? [p.fo] : undefined); } if (W.day % 7 === 0) { intake(W); if (R() < .1 + W.b.academy * .06) intake(W); } }
export function promote(W, id) { if (me(W).sq.length >= SQUAD_MAX) return false; const i = W.youth.findIndex(p => p.id === id), p = W.youth.splice(i, 1)[0]; p.no = freeNo(W); p.wage = wageOf(p); p.home = 1; p.mor = 90; me(W).sq.push(p); tidy(W); say(W, 'Academy player signed', `${p.name} joins the first team.`); return true; }
export function letGo(W, id) { W.youth = W.youth.filter(p => p.id !== id); }
export const freeNo = W => { const u = new Set(me(W).sq.map(p => p.no)); let n = 2; while (u.has(n)) n++; return n; };

// ---- transfers -------------------------------------------------------------------------------------------------------
function market(W, fresh) { const lv = LEVELS[myDiv(W)], keep = fresh ? [] : (W.list || []).slice(6); W.list = [...keep, ...Array.from({ length: 14 - keep.length }, () => { const p = makePlayer(W, lv + (R() - .42) * 3.4); p.ask = round(value(p) * (1 + R() * .25), 10000); return p; })]; }
function lots(W) { const lv = LEVELS[myDiv(W)]; W.lots = Array.from({ length: 4 }, () => { const p = makePlayer(W, lv + .4 + R() * 2.6, R() < .5 ? { age: 18 + (R() * 7 | 0) } : {}), v = value(p); return { p, bid: round(v * .55, 10000), step: round(Math.max(10000, v * .055), 10000), rivals: W.div[myDiv(W)].filter(i => i !== W.me).sort(() => R() - .5).slice(0, 2 + (R() * 3 | 0)).map(id => ({ id, max: v * (.6 + R() * .55) })), top: null, done: 0 }; }); }
export function bid(W, lot) { const n = lot.top === null ? lot.bid : lot.bid + lot.step; if (lot.done || W.cash < n || me(W).sq.length >= SQUAD_MAX) return false; lot.bid = n; lot.top = W.me; return true; }
export function rivalBid(W, lot) { const n = lot.top === null ? lot.bid : lot.bid + lot.step, L = lot.rivals.filter(r => r.id !== lot.top && r.max >= n); if (!L.length || lot.done || R() < .25) return false; const r = pickOne(L); lot.bid = n; lot.top = r.id; return true; }
export function hammer(W, lot) { lot.done = 1; if (lot.top === W.me) { pay(W, 'Transfers', -lot.bid); join(W, lot.p); say(W, 'Auction won', `${lot.p.name} (${lot.p.pos}, ${qual(lot.p)}%) signs for ${cash(lot.bid)}.`); return true; } return false; }
function join(W, p) { delete p.ask; p.no = me(W).sq.some(q => q.no === p.no) || !p.no ? freeNo(W) : p.no; p.wage = wageOf(p); p.till = 3; p.mor = 80; p.con = Math.min(p.con, 95); p.s = { g: 0, as: 0, m: 0, r: 0 }; me(W).sq.push(p); }
export function drop(W, p) { const L = me(W).sq; L.splice(L.indexOf(p), 1); W.offers = W.offers.filter(o => o.p !== p.id); tidy(W); if (Object.values(W.t.roles).includes(p.id)) autoRoles(W); }
export function buy(W, id) { const i = W.list.findIndex(p => p.id === id), p = W.list[i]; if (!p || W.cash < p.ask || me(W).sq.length >= SQUAD_MAX) return false; pay(W, 'Transfers', -p.ask); W.list.splice(i, 1); const c = p.ask; join(W, p); say(W, 'Signing', `${p.name} (${p.pos}, ${qual(p)}%) joins for ${cash(c)}.`); return true; }
// an offer for another club's player: they weigh how much he matters to them
export function offerFor(W, cid, p, sum) {
  if (W.cash < sum || me(W).sq.length >= SQUAD_MAX) return ['no', 'You cannot afford that.']; const key = 'o' + p.id, c = club(W, cid), key2 = [...c.sq].sort((a, b) => rate(b) - rate(a)).indexOf(p), need = value(p) * (key2 < 3 ? 1.75 : key2 < 11 ? 1.4 : 1.1) * (1 + (W.bidOut[key] || 0) * .06);
  if (sum < need * .97) { W.bidOut[key] = (W.bidOut[key] || 0) + 1; return sum < need * .7 ? ['far', `${c.name} are not interested at that price.`] : ['near', `${c.name} want about ${cash(round(need * 1.02, 10000))}.`]; }
  pay(W, 'Transfers', -sum); c.sq.splice(c.sq.indexOf(p), 1); c.sq.push(makePlayer(W, rate(p) - 1.3, { pos: p.pos })); join(W, p); say(W, 'Signing', `${p.name} (${p.pos}, ${qual(p)}%) joins from ${c.name} for ${cash(sum)}.`); return ['yes', `${p.name} is yours.`];
}
function rivalsBid(W) { for (const p of me(W).sq) if (p.sale ? R() < .75 : R() < .006 && rate(p) > LEVELS[myDiv(W)]) { if (W.offers.some(o => o.p === p.id)) continue; W.offers.push({ p: p.id, c: pickOne(W.div[myDiv(W)].filter(i => i !== W.me)), sum: round(value(p) * (p.sale ? .82 + R() * .38 : 1.15 + R() * .5), 10000), till: W.day + 3 }); say(W, 'Offer received', `${p.name}: ${cash(W.offers.at(-1).sum)} from ${club(W, W.offers.at(-1).c).name}.`); } }
export function accept(W, o) { const p = P(W, o.p); if (!p || me(W).sq.length <= SQUAD_MIN) return false; pay(W, 'Transfers', o.sum); drop(W, p); const c = club(W, o.c); p.s = { g: 0, as: 0, m: 0, r: 0 }; if (c.sq) { const same = c.sq.filter(q => q.pos === p.pos).sort((a, b) => rate(a) - rate(b))[0]; if (same) c.sq.splice(c.sq.indexOf(same), 1); c.sq.push(p); } say(W, 'Player sold', `${p.name} joins ${c.name} for ${cash(o.sum)}.`); return true; }
export function sellNow(W, p) { if (me(W).sq.length <= SQUAD_MIN) return false; const c = round(value(p) * .7, 10000); pay(W, 'Transfers', c); drop(W, p); say(W, 'Player sold', `${p.name} leaves for ${cash(c)}.`); return c; }
export const renewCost = p => round(wageOf(p) * 9, 1000);
export function renew(W, p) { const c = renewCost(p); if (W.cash < c || p.till > 3) return false; pay(W, 'Contracts', -c); p.till += 2; p.wage = wageOf(p); p.mor = Math.min(100, p.mor + 12); return true; }

// ---- end of the season --------------------------------------------------------------------------------------------------
export function closeSeason(W) {
  const d = myDiv(W), T = table(W, d), place = pos(W), sq = me(W).sq, m = MONEY[d], prizeMoney = round([1100, 750, 520, 360, 280, 220, 180, 150, 120, 100, 80, 60, 50, 40][place - 1] * 1000 * m, 10000); pay(W, 'Prize money', prizeMoney); if (place === 1) trophy(W, DIVISIONS[d]);
  const g = W.goals.find(g => g.k === 'top'); if (g && place <= g.n) { g.done = 1; pay(W, 'Objectives', g.c); } const sc = [...sq, ...W.div[d].flatMap(i => i === W.me ? [] : club(W, i).sq)].sort((a, b) => b.s.g - a.s.g)[0], star = [...sq].filter(p => p.s.m > 7).sort((a, b) => b.s.r / b.s.m - a.s.r / a.s.m)[0];
  const sum = { s: W.season, d, place, prize: prizeMoney, money: Object.values(W.led).reduce((a, b) => a + b, 0), top: sc && [sc.name, sc.s.g, sq.includes(sc) ? 1 : 0], star: star?.name, goals: W.goals, champ: T[0].id, up: 0, retired: [], left: [], cup: W.cup.winner, cl: W.cl.winner, rec: { ...W.tab[W.me] } };
  // Champions League places before anyone moves
  const cl = [...table(W, 0).slice(0, 6), ...table(W, 1).slice(0, 4), ...table(W, 2).slice(0, 3), ...table(W, 3).slice(0, 3)].map(r => r.id);
  const tabs = [0, 1, 2, 3].map(i => table(W, i).map(r => r.id)); for (let i = 0; i < 3; i++) { const down = tabs[i].slice(-3), up = tabs[i + 1].slice(0, 3); W.div[i] = W.div[i].filter(x => !down.includes(x)).concat(up); W.div[i + 1] = W.div[i + 1].filter(x => !up.includes(x)).concat(down); } sum.up = d - myDiv(W); sum.clq = cl.includes(W.me);
  for (const [i, L] of W.div.entries()) for (const id of L) if (id !== W.me) { const c = club(W, id); c.lv = clamp(c.lv + (LEVELS[i] + c.q - c.lv) * .55 + (R() - .5) * .7, 6, 17); if (i === 0) c.lv = Math.min(17, c.lv + .12 * W.cabinet.filter(t => t.n === DIVISIONS[0]).length); c.q = clamp(c.q + (R() - .5) * .5, -1.3, 1.3); }
  for (const p of [...sq]) { p.age++; p.till--; (p.log ??= []).push([W.season, p.s.m, p.s.g, p.s.as, p.s.m ? +(p.s.r / p.s.m).toFixed(1) : 0]); if (p.age > 30) { const n = p.age - 30 + (R() * 2 | 0); for (let i = 0; i < n; i++) { const k = pickOne(p.pos === 'GK' ? ['gk', 'pac', 'str'] : ['pac', 'pac', 'sta', 'str', 'dri', 'wor']); p.a[k] = Math.max(1, p.a[k] - (p.pos === 'GK' && k === 'gk' && p.age < 35 ? 0 : 1)); } }
    if (p.age > 34 && R() < (p.age - 33) * .28) { sum.retired.push(p.name); drop(W, p); continue; } if (p.till <= 0) { if (sq.length > SQUAD_MIN && !W.keep) { sum.left.push(p.name); drop(W, p); continue; } p.till = 1; } p.s = { g: 0, as: 0, m: 0, r: 0 }; p.con = 100; p.inj = 0; p.sus = 0; p.yc = 0; p.up = {}; p.wage = wageOf(p); }
  for (const p of [...W.youth]) if (++p.age > 19) { letGo(W, p.id); sum.left.push(p.name + ' (academy)'); } for (const need of ['GK', 'GK', 'CB', 'CB', 'LB', 'RB', 'CM', 'CM', 'ST', 'ST', 'CB', 'DM', 'LM', 'RM', 'CM', 'AM', 'ST', 'LB']) { if (sq.length >= 18) break; const have = sq.filter(p => p.pos === need).length; if (have < (need === 'LB' || need === 'RB' || need === 'DM' ? 1 : 2) || sq.length < 16) { const p = makePlayer(W, LEVELS[d] - 2, { pos: need, age: 18 + (R() * 4 | 0) }); p.no = freeNo(W); p.till = 2; sq.push(p); } }
  W.hist.push(sum); W.season++; startSeason(W, cl); tidy(W); say(W, `Season ${W.season}`, sum.up > 0 ? `Promotion! You start in the ${DIVISIONS[myDiv(W)]}.` : sum.up < 0 ? `Relegated to the ${DIVISIONS[myDiv(W)]}.` : `Another season in the ${DIVISIONS[myDiv(W)]}.`); return sum;
}
export function mend(W) { if (!W || W.v !== 2 || !W.clubs || !W.t) return null; W.t.tac = { ...BASE, ...W.t.tac }; W.diff ??= 1; W.h2h ??= {}; W.riv ??= {}; if (!FORMATIONS[W.t.form]) W.t.form = '4-3-3'; if (new Set(W.t.xi).size !== 11 || W.t.xi.some(i => !P(W, i))) Object.assign(W.t, best(W, W.t.form)); return W; }

// everything the scouts know about a club: line-up, strength by line, best men, soft spots, last matches, earlier meetings
export function report(W, id) {
  const c = club(W, id), sh = clubSheet(W, id), S = FORMATIONS[c.form], k = 1 / lvl(W).opp, line = (xi, F, f) => { const L = xi.map((p, i) => [p, F[i]]).filter(([, s]) => f(s)); return L.reduce((s, [p, q]) => s + rate(p, q.pos), 0) / (L.length || 1); }, G = [['Defence', s => 'GK CB LB RB'.includes(s.pos)], ['Midfield', s => s.pos[1] === 'M'], ['Attack', s => 'ST LW RW'.includes(s.pos)]], mine = W.t.xi.map(i => P(W, i)).filter(Boolean), MF = FORMATIONS[W.t.form];
  const lines = G.map(([n, f]) => [n, Math.round(line(mine, MF, f) * 5), Math.round(line(sh.xi, S, f) * 5)]), men = sh.xi.map((p, i) => ({ p, pos: S[i].pos, q: Math.round(rate(p, S[i].pos) * 5) })), key = [...men].filter(m => m.pos !== 'GK').sort((a, b) => b.q - a.q).slice(0, 3), weak = [...men].sort((a, b) => a.q - b.q)[0], avg = a => men.filter(m => m.pos !== 'GK').reduce((s, m) => s + m.p.a[a], 0) / 10, A = { pac: avg('pac'), sta: avg('sta'), hea: avg('hea'), pas: avg('pas'), fin: avg('fin'), agg: avg('agg') }, m0 = mine.filter(p => p.pos !== 'GK'), our = a => m0.reduce((s, p) => s + p.a[a], 0) / m0.length, notes = [];
  for (const [a, up, dn] of [['pac', 'They are quicker than us.', 'We are quicker than them.'], ['hea', 'Strong in the air.', 'Weak in the air.'], ['sta', 'They last ninety minutes.', 'They fade late in the match.'], ['pas', 'They pass better than we do.', 'They give the ball away.'], ['agg', 'They go in hard.', '']]) { const d = A[a] - our(a); if (d > 1.1 && up) notes.push([d, up]); if (d < -1.1 && dn) notes.push([-d, dn]); }
  const last = []; const add = (key, comp, d) => { const r = W.res[key]?.find(m => m.h === id || m.a === id); if (r) last.push({ comp, day: d, h: r.h, a: r.a, s: r.s, pen: r.pen, w: Math.sign((r.s[0] - r.s[1]) || (r.pen ? r.pen[0] - r.pen[1] : 0)) * (r.h === id ? 1 : -1) }); }; for (let d = 1; d <= W.day; d++) { if (d <= 26) add('L' + d, 'League', d); const c1 = CUPDAYS.indexOf(d), e = CLDAYS.indexOf(d); if (c1 >= 0) add('C' + c1, 'Cup', d); if (e >= 0) add('E' + e, 'Champions League', d); }
  return { c, sh, form: c.form, plan: c.plan, men, lines, key, weak, notes: notes.sort((a, b) => b[0] - a[0]).slice(0, 3).map(n => n[1]), last: last.reverse().slice(0, 5), h2h: W.h2h?.[id], place: pos(W, id), div: W.div.findIndex(L => L.includes(id)), tab: W.tab[id], pw: k };
}
