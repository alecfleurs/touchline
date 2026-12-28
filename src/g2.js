// Touchline 2, the rules without any screen code: a small league, one squad, and tactics that decide matches for reasons one can see.
import { FORMATIONS, DUTY, LEVELS, DIVISIONS, KEYS, SURNAMES, BASE, PLANS, WEIGHT, rate, fit, rng, makeSquad, pick, worldClubs } from './data.js';
import { Match } from './sim.js';
export { FORMATIONS, DIVISIONS, rate, fit };
const R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sign = Math.sign, one = L => L[R() * L.length | 0], N10 = 10, ROUNDS = 18;

// ---- tactics ---------------------------------------------------------------------------------------------------------------------
export const FORMS = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2', '3-4-3', '4-1-2-1-2'];
// four styles in a ring: each beats the next one
export const STYLES = {
  press: { n: 'Pressing', beats: 'pass', why: 'Pressing wins the ball off a side that builds slowly', tac: PLANS['High press'] },
  pass: { n: 'Possession', beats: 'counter', why: 'Possession leaves a waiting side nothing to run at', tac: PLANS.Possession },
  counter: { n: 'Counter', beats: 'direct', why: 'Counter-attacks hurt a side that throws men forward', tac: PLANS.Counter },
  direct: { n: 'Direct', beats: 'press', why: 'Long balls go straight over the press', tac: { ...BASE, dir: 2, tem: 2 } } };
export const DIALS = { men: ['Mentality', ['Defend', 'Balanced', 'Attack']], way: ['Attack through', ['Middle', 'Both', 'Wings']], line: ['Defensive line', ['Deep', 'Normal', 'High']] };
export const START = { form: '4-3-3', style: 'pass', men: 1, way: 1, line: 1 };
const AREA = {}; for (const [k, S] of Object.entries(FORMATIONS)) { const n = (...p) => S.filter(s => p.includes(s.pos)).length; AREA[k] = { mid: n('DM', 'CM', 'AM'), wide: n('LB', 'RB', 'LM', 'RM', 'LW', 'RW'), st: n('ST'), front: n('ST') + (n('LW', 'RW') && !n('AM') ? .5 : 0), cb: n('CB'), back: n('CB') + (n('DM') > 1 ? .5 : 0) }; }
const NUM = ['no', 'one', 'two', 'three', 'four', 'five'], cap = s => s[0].toUpperCase() + s.slice(1), room = (f, b) => f >= b ? 1 : f <= b - 2 ? -1 : 0, lineFor = (l, style) => l === 1 || style === 'press' ? 0 : (style === 'pass') === (l === 2) ? 1 : -1;
// How our plan suits theirs: five things one can see on the board. What is good for one side is just as bad for the other.
export function suit(a, b) {
  const A = AREA[a.form], B = AREA[b.form], L = [], add = (k, v, t) => L.push({ k, v, t }), S = STYLES, sb = S[a.style].beats === b.style ? 2 : S[b.style].beats === a.style ? -2 : 0;
  add('Style', sb, sb > 0 ? S[a.style].why : sb < 0 ? S[b.style].why : a.style === b.style ? 'Both sides want to play the same way' : `${S[a.style].n} and ${S[b.style].n} do not hurt each other`);
  // attacking through one part of the pitch makes the numbers there count more, and the numbers elsewhere less
  const k = (x, w) => x.way === 1 ? 1 : x.way === w ? 1.75 : .4, m = sign(A.mid - B.mid), w = sign(A.wide - B.wide);
  add('Midfield', m * (k(a, 0) + k(b, 0)) / 2, m ? `${cap(NUM[A.mid])} against ${NUM[B.mid]} in central midfield` : 'Equal numbers in central midfield');
  add('Wings', w * 1.5 * (k(a, 2) + k(b, 2)) / 2, w ? `${cap(NUM[A.wide])} against ${NUM[B.wide]} on the wings` : 'Equal numbers on the wings');
  const up = room(A.front, B.back), dn = room(B.front, A.back), v = up - dn; add('Penalty areas', v, !v ? 'Neither attack has more room than the other' : up > 0 ? `Your ${NUM[A.st]} strikers have only ${NUM[B.cb]} centre-backs to beat` : dn > 0 ? `Their ${NUM[B.st]} strikers have only ${NUM[A.cb]} centre-backs to beat` : up < 0 ? `Your lone striker faces ${NUM[B.cb]} centre-backs` : `Their lone striker faces ${NUM[A.cb]} centre-backs`);
  const x = lineFor(a.line, b.style), y = lineFor(b.line, a.style), l = x - y, hi = z => z.line === 2;
  add('Back line', l, !l ? 'Neither back line is a problem' : x > 0 ? hi(a) ? 'Your high line squeezes their passing' : 'Your deep line leaves no space behind it' : x < 0 ? hi(a) ? 'They can run in behind your high line' : 'Your deep line lets them pass as they like' : y < 0 ? hi(b) ? 'You can run in behind their high line' : 'Their deep line lets you pass as you like' : hi(b) ? 'Their high line squeezes your passing' : 'Their deep line leaves you no space behind it');
  return { L, sum: L.reduce((s, x) => s + x.v, 0) };
}
export const word = s => s >= 3.5 ? 'Excellent' : s >= 1.25 ? 'Good' : s > -1.25 ? 'Even' : s > -3.5 ? 'Poor' : 'Bad';
export const EDGE = { k: .044, max: .2 };
const EVEN = { pass: .006, '4-1-2-1-2': .006 }, own = s => (EVEN[s.style] || 0) + (EVEN[s.form] || 0);      // measured: these two win a little less often than the others
export const edge = (a, b) => 1 + own(a) - own(b) + clamp(suit(a, b).sum * EDGE.k / 2, -EDGE.max / 2, EDGE.max / 2);
export const tacOf = s => ({ ...STYLES[s.style].tac, men: s.men + 1, lin: s.line, foc: [.7, 1, 1.3][s.way] });
export function apply(m, S) { [0, 1].forEach(t => { m.setTactics(t, tacOf(S[t])); m.teams[t].edge = edge(S[t], S[1 - t]) + (S.bonus?.[t] || 0); if (m.teams[t].form !== S[t].form) m.setForm(t, S[t].form); }); for (const q of m.players) m.feel(q); }
export const sheetOf = (name, set, xi, bench) => ({ name, form: set.form, xi, bench, duty: FORMATIONS[set.form].map(s => DUTY[s.pos]), tac: tacOf(set), human: 1 });
export function newMatch(a, b, S, seed) { const m = new Match(a, b, seed, { auto: 1, noInj: 1, lift: .5 }); apply(m, S); return m; }
// the other bench: the better the division, the more often they find the answer
export function answer(them, us, keepForm = R() < .4) { let best = them, bs = -99; for (const form of keepForm ? [them.form] : FORMS) for (const style of Object.keys(STYLES)) for (const line of [0, 1, 2]) { const s = { ...them, form, style, line }, v = suit(s, us).sum + R() * 3; if (v > bs) { bs = v; best = s; } } return best; }

// ---- the league --------------------------------------------------------------------------------------------------------------------
const man = p => ({ ...p, mul: 1, en0: 1 });
export const me = W => W.clubs[0], P = (W, i) => W.sq.find(p => p.id === i), lvOf = L => L.reduce((s, p) => s + p, 0) / L.length;
export function bestXi(W, form = W.set.form) { W.xi = pick(W.sq, form).xi.map(p => p.id); }
export function tidy(W) { if (W.xi.length !== 11 || new Set(W.xi).size !== 11 || W.xi.some(i => !P(W, i))) bestXi(W); }
export const power = W => W.xi.reduce((s, i, k) => s + rate(P(W, i), FORMATIONS[W.set.form][k].pos), 0) / 11;
export const mine = W => sheetOf(me(W).name, W.set, W.xi.map(i => man(P(W, i))), W.sq.filter(p => !W.xi.includes(p.id)).sort((a, b) => rate(b) - rate(a)).slice(0, 9).map(man));
export function theirs(W, id) { const c = W.clubs[id], sq = makeSquad(c.lv, W.season * 1000 + id * 17 + W.seed % 997); const { xi, bench } = pick(sq, c.set.form); return sheetOf(c.name, c.set, xi.map(man), bench.map(man)); }
const plan = r => ({ form: FORMS[r() * FORMS.length | 0], style: Object.keys(STYLES)[r() * 4 | 0], men: 1, way: r() * 3 | 0, line: [1, 1, 0, 2][r() * 4 | 0] });
export function newWorld(old) {
  const seed = R() * 1e9 | 0, r = rng(seed), W = { v: 1, seed, season: 1, round: 0, money: 800000, set: { ...START }, xi: [], sq: [], mkt: [], res: [], last: null, won: 0, hist: [] }, pool = worldClubs(seed); let my = { name: 'Belgrade Kites', code: 'KIT', c1: '#e8381b', c2: '#ffffff', sh: '#1b1b22', badge: { s: 0, y: 0 } }, div = 3;
  const o = old && old.v === 2 && old.clubs?.[old.me]; if (o?.sq?.length >= 16) { my = { name: o.name, code: o.code, c1: o.c1, c2: o.c2, sh: o.sh, pat: o.pat, badge: o.badge }; div = Math.max(0, old.div.findIndex(L => L.includes(old.me))); W.sq = o.sq.map(p => ({ id: p.id, name: p.name, pos: p.pos, age: p.age, no: p.no, a: { ...p.a } })); if (FORMS.includes(old.t?.form)) W.set.form = old.t.form; } else W.sq = makeSquad(LEVELS[3] + .3, seed % 9973, SURNAMES).map((p, i) => ({ ...p, no: i + 1 }));
  W.clubs = [{ ...my, div }]; for (const c of pool.filter(c => c.name !== my.name)) { const d = [0, 1, 2, 3].find(d => W.clubs.filter(x => x.div === d).length < N10); if (d === undefined) break; W.clubs.push({ name: c.name, code: c.code, c1: c.c1, c2: c.c2, sh: c.sh, pat: c.pat, badge: c.badge, div: d, lv: LEVELS[d] + (r() - .5) * 1.7, set: plan(r) }); }
  bestXi(W); season(W); market(W); return W;
}
export const league = W => W.clubs.map((c, i) => i).filter(i => W.clubs[i].div === me(W).div);
function season(W) { for (const c of W.clubs) c.t = [0, 0, 0, 0, 0]; W.round = 0; W.res = []; const L = league(W).sort(() => R() - .5), n = N10; W.fix = Array.from({ length: ROUNDS }, (_, r) => { const h = r % (n - 1), out = []; for (let i = 0; i < n / 2; i++) { let a = i ? (h + i) % (n - 1) : n - 1, b = i ? (h - i + n - 1) % (n - 1) : h; if (i ? i % 2 : h % 2) [a, b] = [b, a]; if (r >= n - 1) [a, b] = [b, a]; out.push([L[a], L[b]]); } return out; }); }
export const pts = c => c.t[0] * 3 + c.t[1], table = W => league(W).sort((a, b) => pts(W.clubs[b]) - pts(W.clubs[a]) || (W.clubs[b].t[3] - W.clubs[b].t[4]) - (W.clubs[a].t[3] - W.clubs[a].t[4]) || W.clubs[b].t[3] - W.clubs[a].t[3] || a - b), place = (W, i = 0) => table(W).indexOf(i) + 1;
export const next = W => { const f = W.fix[W.round]?.find(f => f.includes(0)); return f && { home: f[0] === 0, id: f[0] === 0 ? f[1] : f[0] }; };
const poi = l => { let k = 0, p = Math.exp(-l), s = p, u = R(); while (u > s && k < 8) { p *= l / ++k; s += p; } return k; };
const book = (W, a, b, x, y) => { const A = W.clubs[a].t, B = W.clubs[b].t; A[x > y ? 0 : x === y ? 1 : 2]++; B[y > x ? 0 : x === y ? 1 : 2]++; A[3] += x; A[4] += y; B[3] += y; B[4] += x; };
export const PRIZE = [[900, 400, 250], [650, 300, 180], [450, 200, 120], [320, 150, 90]];
// books our match and the rest of the round; returns what the manager should know
export function finish(W, us, them) {
  const f = W.fix[W.round], my = f.find(f => f.includes(0)), out = []; for (const [a, b] of f) { let x, y; if (a === 0 || b === 0) [x, y] = a === 0 ? [us, them] : [them, us]; else { const d = clamp((W.clubs[a].lv - W.clubs[b].lv) * .3 + .1, -1, 1); x = poi(1.4 * Math.exp(d)); y = poi(1.3 * Math.exp(-d)); } book(W, a, b, x, y); out.push([a, b, x, y]); }
  const k = us > them ? 0 : us === them ? 1 : 2, pay = PRIZE[me(W).div][k] * 1000, up = []; W.money += pay; W.res.push(out); W.round++; W.last = W.clubs[my[0] === 0 ? my[1] : my[0]].name; if (!k) W.won++;
  for (const p of W.sq) { const on = W.xi.includes(p.id), g = p.age < 21 ? .5 : p.age < 24 ? .34 : p.age < 27 ? .14 : 0; if (R() < g * (on ? 1 : .4)) { change(p, 1); up.push(p.id); } else if (p.age > 30 && R() < .05 * (p.age - 30)) change(p, -1); } if (W.round % 3 === 0) market(W);
  return { pay, up, end: W.round >= ROUNDS ? endSeason(W) : null };
}
function change(p, d) { const K = Object.entries(WEIGHT[p.pos]).filter(([k]) => p.a[k] + d <= 20 && p.a[k] + d > 3).sort((a, b) => b[1] * R() - a[1] * R()).slice(0, 2); for (const [k] of K) p.a[k] = clamp(p.a[k] + d, 1, 20); }
function endSeason(W) {
  const T = table(W), pl = T.indexOf(0) + 1, d = me(W).div, up = pl <= 2 && d > 0, down = pl > 8 && d < 3, prize = Math.round((11 - pl) * [300, 200, 130, 90][d]) * 1000; W.money += prize; W.hist.unshift({ s: W.season, d, pl, p: pts(me(W)) });
  const swap = (lo, a, b) => { for (let i = 0; i < 2; i++) { W.clubs[a[i]].div = lo - 1; W.clubs[b[i]].div = lo; } }, by = (x, best) => W.clubs.map((c, i) => i).filter(i => W.clubs[i].div === x).sort((a, b) => (W.clubs[b].lv - W.clubs[a].lv) * (best ? 1 : -1)).slice(0, 2), mv = []; for (const lo of [1, 2, 3]) mv.push([lo, lo === d ? T.slice(0, 2) : by(lo, true), lo - 1 === d ? T.slice(-2) : by(lo - 1, false)]); for (const m of mv) swap(...m);
  W.clubs.forEach((c, i) => { if (i) { c.lv = clamp(c.lv * .6 + (LEVELS[c.div] + (R() - .5) * 1.7) * .4, LEVELS[c.div] - 1.1, LEVELS[c.div] + 1.1); if (R() < .4) c.set = plan(R); } }); const gone = []; W.sq = W.sq.filter(p => { p.age++; if (p.age > 35 && W.sq.length > 16) { gone.push(p.name); return false; } return true; }); for (const pos of ['CB', 'CM', 'ST', one(['LB', 'RB', 'GK', 'DM', 'AM'])]) if (W.sq.length < 26) { const p = youth(W, pos); W.sq.push(p); } W.season++; season(W); tidy(W); market(W); return { pl, d, up, down, prize, gone, d2: me(W).div };
}
const newId = W => W.nid = (W.nid || 9e6) + 1, freeNo = W => { let n = 1; while (W.sq.some(p => p.no === n)) n++; return n; };
function person(W, pos, lv, age) { const p = makeSquad(lv, R() * 1e9 | 0, SURNAMES).filter(p => p.pos === pos).sort(() => R() - .5)[0]; return { ...p, id: newId(W), age, no: 0 }; }
const youth = (W, pos) => ({ ...person(W, pos, LEVELS[me(W).div] - 1.6, 17 + (R() * 3 | 0)), no: freeNo(W) });
export const value = p => { const q = rate(p), a = p.age; return Math.max(20, Math.round(600 * 1.45 ** (q - 10) * (a < 21 ? 1.4 : a < 24 ? 1.25 : a < 29 ? 1 : a < 32 ? .65 : .3) / 10) * 10) * 1000; };
function market(W) { const L = LEVELS[me(W).div]; W.mkt = Array.from({ length: 8 }, () => { const p = person(W, one(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST']), L - 1 + R() * 2.2, 18 + (R() * R() * 15 | 0)); return { ...p, ask: Math.round(value(p) * (.95 + R() * .3) / 1e4) * 1e4 }; }); }
export function buy(W, id) { const i = W.mkt.findIndex(p => p.id === id), p = W.mkt[i]; if (!p || W.money < p.ask || W.sq.length >= 28) return false; W.money -= p.ask; W.mkt.splice(i, 1); delete p.ask; p.no = freeNo(W); W.sq.push(p); return p; }
export function sell(W, id) { const p = P(W, id); if (!p || W.sq.length <= 16 || p.pos === 'GK' && W.sq.filter(p => p.pos === 'GK').length < 2) return false; W.money += Math.round(value(p) * .85 / 1e4) * 1e4; W.sq = W.sq.filter(q => q !== p); if (W.xi.includes(id)) bestXi(W); return true; }
export function mend(W) { return W && W.v === 1 && W.clubs?.length === 40 && W.sq?.length ? (tidy(W), W) : null; }
