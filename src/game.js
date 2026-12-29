// Touchline 2, the rules without any screen code: a small league, one squad, and tactics that decide matches for reasons one can see.
import { FORMATIONS, slotsOf, posAt, PLAIN, DUTY, LEVELS, DIVISIONS, KEYS, SURNAMES, BASE, PLANS, WEIGHT, rate, fit, rng, makeSquad, pick, worldClubs, PATTERNS } from './data.js';
import { Match, HOME, RISK } from './sim.js';
import { third } from './kit.js';
export { FORMATIONS, slotsOf, posAt, PLAIN, DIVISIONS, DUTY, rate, fit, RISK };
const R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sign = Math.sign, one = L => L[R() * L.length | 0], N10 = 10, ROUNDS = 18;

// ---- tactics ---------------------------------------------------------------------------------------------------------------------
export const FORMS = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2', '3-4-3', '4-1-2-1-2'];
// four styles in a ring: each beats the next one
export const STYLES = {
  press: { n: 'Pressing', beats: 'pass', why: 'Pressing wins the ball off a side that builds slowly', tac: PLANS['High press'] },
  pass: { n: 'Possession', beats: 'counter', why: 'Possession leaves a waiting side nothing to run at', tac: PLANS.Possession },
  counter: { n: 'Counter', beats: 'direct', why: 'Counter-attacks hurt a side that throws men forward', tac: PLANS.Counter },
  direct: { n: 'Direct', beats: 'press', why: 'Long balls go straight over the press', tac: { ...BASE, dir: 2, tem: 2 } } };
export const DIALS = { men: ['Mentality', ['Defend', 'Normal', 'Attack']], way: ['Attack through', ['Middle', 'Both', 'Wings']], line: ['Defensive line', ['Deep', 'Normal', 'High']], eff: ['Effort', ['Low', 'Normal', 'Full']], tak: ['Tackling', ['Careful', 'Normal', 'Hard']] };
export const START = { form: '4-3-3', style: 'pass', men: 1, way: 1, line: 1, eff: 1, tak: 1 };
// orders for one man: name, choices. Every one of them changes what he does on the pitch.
export const ORDERS = { pas: ['Passing', ['Short', 'Mixed', 'Long']], sho: ['Shooting', ['Rarely', 'Normal', 'Often']], dri: ['Dribbling', ['Rarely', 'Normal', 'Often']], wid: ['Side', ['Inside', 'Normal', 'Wide']], pre: ['Pressing', ['Hold', 'Normal', 'Press']], tak: ['Tackling', ['Careful', 'Normal', 'Hard']] };
const AREA = {}, areaOf = S => { const n = (...p) => S.filter(s => p.includes(s.pos)).length; return { mid: n('DM', 'CM', 'AM'), wide: n('LB', 'RB', 'LM', 'RM', 'LW', 'RW'), st: n('ST'), front: n('ST') + (n('LW', 'RW') && !n('AM') ? .5 : 0), cb: n('CB'), back: n('CB') + (n('DM') > 1 ? .5 : 0) }; }, area = s => { for (const k in s.at) return areaOf(slotsOf(s.form, s.at)); return AREA[s.form] ??= areaOf(FORMATIONS[s.form]); };
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], cap = s => s[0].toUpperCase() + s.slice(1), room = (f, b) => f >= b ? 1 : f <= b - 2 ? -1 : 0, lineFor = (l, style) => l === 1 || style === 'press' ? 0 : (style === 'pass') === (l === 2) ? 1 : -1;
// How our plan suits theirs: five things one can see on the board. What is good for one side is just as bad for the other.
export function suit(a, b) {
  const A = area(a), B = area(b), L = [], add = (k, v, t) => L.push({ k, v, t }), S = STYLES, sb = S[a.style].beats === b.style ? 2 : S[b.style].beats === a.style ? -2 : 0;
  add('Style', sb, sb > 0 ? S[a.style].why : sb < 0 ? S[b.style].why : a.style === b.style ? 'Both sides want to play the same way' : `${S[a.style].n} and ${S[b.style].n} do not hurt each other`);
  // attacking through one part of the pitch makes the numbers there count more, and the numbers elsewhere less
  const k = (x, w) => x.way === 1 ? 1 : x.way === w ? 1.75 : .4, m = sign(A.mid - B.mid), w = sign(A.wide - B.wide);
  add('Midfield', m * (k(a, 0) + k(b, 0)) / 2, m ? `${cap(NUM[A.mid])} against ${NUM[B.mid]} in central midfield` : 'Equal numbers in central midfield');
  add('Wings', w * 1.5 * (k(a, 2) + k(b, 2)) / 2, w ? `${cap(NUM[A.wide])} against ${NUM[B.wide]} on the wings` : 'Equal numbers on the wings');
  const up = room(A.front, B.back), dn = room(B.front, A.back), v = up - dn; add('Penalty areas', v, !v ? 'Neither attack has more room than the other' : up > 0 ? `Your ${NUM[A.st]} striker${A.st === 1 ? ' has' : 's have'} only ${NUM[B.cb]} centre-backs to beat` : dn > 0 ? `Their ${NUM[B.st]} striker${B.st === 1 ? ' has' : 's have'} only ${NUM[A.cb]} centre-backs to beat` : up < 0 ? `Your ${A.st === 1 ? 'lone striker faces' : A.st ? NUM[A.st] + ' strikers face' : 'attack without a striker faces'} ${NUM[B.cb]} centre-backs` : `Their ${B.st === 1 ? 'lone striker faces' : B.st ? NUM[B.st] + ' strikers face' : 'attack without a striker faces'} ${NUM[A.cb]} centre-backs`);
  const x = lineFor(a.line, b.style), y = lineFor(b.line, a.style), l = x - y, hi = z => z.line === 2;
  add('Back line', l, !l ? 'Neither back line is a problem' : x > 0 ? hi(a) ? 'Your high line squeezes their passing' : 'Your deep line leaves no space behind it' : x < 0 ? hi(a) ? 'They can run in behind your high line' : 'Your deep line lets them pass as they like' : y < 0 ? hi(b) ? 'You can run in behind their high line' : 'Their deep line lets you pass as you like' : hi(b) ? 'Their high line squeezes your passing' : 'Their deep line leaves you no space behind it');
  return { L, sum: L.reduce((s, x) => s + x.v, 0) };
}
export const EDGE = { k: .044, max: .2 };
const EVEN = { pass: .006, '4-1-2-1-2': .006 }, own = s => (EVEN[s.style] || 0) + (EVEN[s.form] || 0);      // measured: these two win a little less often than the others
export const edge = (a, b) => 1 + own(a) - own(b) + clamp(suit(a, b).sum * EDGE.k / 2, -EDGE.max / 2, EDGE.max / 2);
// practice: how well a side knows its style and its formation, 0 to 100. Rivals know theirs better in the higher divisions.
export const BASEKNOW = [82, 75, 68, 60], moved = s => Object.keys(s.at || {}).length, drill = (know, s) => know ? Math.max(20, ((know[s.style] ?? 40) + (know[s.form] ?? 40)) / 2 - 2.5 * moved(s)) : 60, skill = k => (k - 60) * .0009, EFFORT = [-.022, 0, .022], LEGS = [.86, 1, 1.14], TIRE = .95;
export const tacOf = s => { const T = STYLES[s.style].tac; return { ...T, men: s.men + 1, lin: s.line, foc: [.7, 1, 1.3][s.way], pre: clamp(T.pre + ((s.eff ?? 1) - 1), 0, 2), tak: s.tak ?? 1 }; };
// S: the two plans; S.know: what each side has practised; S.duty: our own duties by formation; S.own: our side
export function apply(m, S) {
  [0, 1].forEach(t => { const T = m.teams[t], s = S[t]; if (S.book && t === S.own) S.know[t] = drill(S.book, s); T.at = s.at || {}; T.roles = S.roles?.[t] || {}; m.setTactics(t, tacOf(s)); T.edge = edge(s, S[1 - t]) + (S.bonus?.[t] || 0) + skill(S.know?.[t] ?? 60) + EFFORT[s.eff ?? 1]; T.tire = TIRE * LEGS[s.eff ?? 1]; if (T.form !== s.form) m.setForm(t, s.form); const D = S.duty?.[t]?.[s.form]; if (D) T.duty = [...D]; m.arrange(t, s.at, S.orders?.[t]); }); for (const q of m.players) m.feel(q);
}
export const sheetOf = (name, set, xi, bench, duty) => ({ name, form: set.form, xi, bench, at: set.at, duty: duty || slotsOf(set.form, set.at).map(s => DUTY[s.pos]), tac: tacOf(set) });
export function newMatch(a, b, S, seed, opt) { const m = new Match(a, b, seed, { lift: .5, merit: 1, ...opt }); apply(m, S); return m; }
// What speaks for us and against us right now, in percent of playing strength. The same numbers the engine works with.
export function factors(m, S, us) {
  const avg = (t, f) => { const L = m.side(t); return L.reduce((s, q) => s + f(q), 0) / L.length; }, lv = [0, 1].map(t => avg(t, q => rate(q.p, q.pos))), a = lv[us], b = lv[1 - us], T = m.teams, d = (f) => (f(us) - f(1 - us)) * 100, n = m.side(us).length - m.side(1 - us).length;
  return [['Players', (a / b - 1) * 100 + d(t => T[t].lift)], ['Plan', d(t => edge(S[t], S[1 - t]))], ['Practice', d(t => skill(S.know?.[t] ?? 60))], ['Legs', d(t => .31 * avg(t, q => q.gk ? 1 : q.en))], ['Effort', d(t => EFFORT[S[t].eff ?? 1])], ['Home ground', (us ? -1 : 1) * (HOME - 1) * 100], ['Difficulty', d(t => S.bonus?.[t] || 0)], ['Men on the pitch', n * 8]].filter(([k, v]) => Math.abs(v) >= .25 || k === 'Players' || k === 'Plan' || k === 'Legs').map(([k, v]) => ({ k, v }));
}
// the other bench: the better the division, the more often they find the answer
export function answer(them, us, keepForm = R() < .4) { let best = them, bs = -99; for (const form of keepForm ? [them.form] : FORMS) for (const style of Object.keys(STYLES)) for (const line of [0, 1, 2]) { const s = { ...them, form, style, line }, v = suit(s, us).sum + R() * 3; if (v > bs) { bs = v; best = s; } } return best; }

// ---- the league --------------------------------------------------------------------------------------------------------------------
const man = p => ({ ...p, mul: 1, en0: Math.max(.3, (p.con ?? 93) / 100) });
export const me = W => W.clubs[0], P = (W, i) => W.sq.find(p => p.id === i), ready = p => !p.inj && !p.ban;
// what a man is worth today in a place: tired legs count
export const today = (p, pos = p.pos) => rate(p, pos) * (.69 + .31 * (p.con ?? 100) / 100);
export const shape = W => slotsOf(W.set.form, W.set.at);
export function bestXi(W) { const free = W.sq.filter(ready), sq = (free.length >= 11 ? free : W.sq).map(p => ({ ...p, a: Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, v * (.7 + .3 * p.con / 100)])) })); W.xi = pick(sq, shape(W)).xi.map(p => p.id); fill(W); }
// The squad has three groups: the eleven, nine substitutes, and the reserves, who stay at home. The manager chooses; only gaps are filled for him.
export const BENCH = 9;
const LINE = p => p.pos === 'GK' ? 0 : 'CB LB RB'.includes(p.pos) ? 1 : 'DM CM AM LM RM'.includes(p.pos) ? 2 : 3;
export function fill(W) {
  W.bench = [...new Set(W.bench || [])].filter(i => !W.xi.includes(i) && P(W, i) && ready(P(W, i))).slice(0, BENCH); const free = () => W.sq.filter(p => ready(p) && !W.xi.includes(p.id) && !W.bench.includes(p.id)).sort((a, b) => today(b) - today(a)), has = l => W.bench.filter(i => LINE(P(W, i)) === l).length;
  while (W.bench.length < BENCH) { const L = free(); if (!L.length) break; const need = [0, 1, 2, 3].find(l => has(l) < (l ? 2 : 1) && L.some(p => LINE(p) === l)), p = L.find(p => need === undefined ? LINE(p) || !has(0) : LINE(p) === need) || L[0]; W.bench.push(p.id); }
}
export const group = (W, id) => W.xi.includes(id) ? 'xi' : W.bench.includes(id) ? 'bench' : 'res';
// Two men change roles. Returns what stands against it, or nothing when it is done.
export function trade(W, a, b) {
  const p = P(W, a), q = P(W, b), A = group(W, a), B = group(W, b); if (a === b || A === 'res' && B === 'res') return ''; for (const [x, to] of [[p, B], [q, A]]) if (to !== 'res' && !ready(x)) return `${x.name} is ${x.inj ? 'injured' : 'banned'}`; const i = W.xi.indexOf(a), j = W.xi.indexOf(b); if ((i === 0 && q.pos !== 'GK') || (j === 0 && p.pos !== 'GK')) return 'Only a goalkeeper can play in goal';
  if ((i > 0 && q.pos === 'GK') || (j > 0 && p.pos === 'GK')) return 'A goalkeeper can only play in goal'; const k = W.bench.indexOf(a), l = W.bench.indexOf(b); if (i >= 0) W.xi[i] = b; if (j >= 0) W.xi[j] = a; if (k >= 0) W.bench[k] = b; if (l >= 0) W.bench[l] = a; fill(W); return '';
}
export function pickAll(W) { W.bench = []; bestXi(W); }
// whoever cannot play leaves the eleven, the best free man for his place comes in. Returns the names.
export function tidy(W) {
  if (W.xi.length !== 11 || new Set(W.xi).size !== 11 || W.xi.some(i => !P(W, i))) { bestXi(W); return []; } const out = [];
  W.xi.forEach((id, i) => { const p = P(W, id); if (ready(p)) return; const pos = shape(W)[i].pos, all = W.sq.filter(q => ready(q) && !W.xi.includes(q.id)).sort((a, b) => today(b, pos) - today(a, pos)), sub = all.find(q => W.bench?.includes(q.id)), c = sub && today(sub, pos) > today(all[0], pos) * .9 ? sub : all[0]; if (c) { W.xi[i] = c.id; out.push([p, c]); } }); fill(W); return out;
}
export const power = W => W.xi.reduce((s, i, k) => s + rate(P(W, i), shape(W)[k].pos), 0) / 11, legs = W => W.xi.reduce((s, i) => s + P(W, i).con, 0) / 11;
// moving a place: [d, y], or null for back to the formation. The man there becomes what the place is.
export function move(set, duty, i, to) { const at = { ...set.at }, S = FORMATIONS[set.form]; if (to && Math.hypot(to[0] - S[i].d, (to[1] - S[i].y) * .9) < .06) to = null; if (to) at[i] = [Math.round(clamp(to[0], 0, 1) * 100) / 100, Math.round(clamp(to[1], .04, .96) * 100) / 100]; else delete at[i]; set.at = at; duty[i] = DUTY[slotsOf(set.form, at)[i].pos]; }
export const form = (W, set, f) => { (W.places ??= {})[set.form] = set.at || {}; set.form = f; set.at = { ...W.places[f] }; };
export const order = (O, id, k, v) => { const o = { ...PLAIN, ...O[id], [k]: v }; if (Object.keys(PLAIN).every(k => o[k] === PLAIN[k])) delete O[id]; else O[id] = o; };
export const dutyOf = (W, form = W.set.form) => W.duty[form] ??= FORMATIONS[form].map(s => DUTY[s.pos]);
// ---- the men on the other bench. Every manager has four habits: does he prepare for our last plan, what does he do at half-time, behind and ahead late on.
const ODDS = [[.6, 1], [.25, .7, 1], [.2, .6, 1], [.35, .75, 1]], boss = seed => { const r = rng(seed | 0); for (let i = 0; i < 5; i++) r(); return { h: ODDS.map(o => { const v = r(); return o.findIndex(x => v < x); }) }; };
const staff = W => { W.clubs.forEach((c, i) => { if (i) c.mg ??= boss(W.seed + i * 7907); }); return W; };
// the same formation, but the style and the line that suit best against the plan he has seen
const counter = (set, us) => { let b = set, v = suit(set, us).sum; for (const style of Object.keys(STYLES)) for (const line of [0, 1, 2]) { const s = { ...set, style, line }, x = suit(s, us).sum; if (x > v + .01) { v = x; b = s; } } return b; };
export const day = (W, id) => { const c = W.clubs[id]; return c.mg?.h[0] && W.used ? counter(c.set, W.used) : c.set; };
// what he does in the match. d = their goals minus ours, as seen by everybody in the ground
export function atHalf(W, id, S, us, d) { const { h } = W.clubs[id].mg, go = h[1] === 2 || h[1] === 1 && d <= 0; if (!go) return false; const a = S[1 - us], b = answer(a, S[us]); S[1 - us] = b; return b.form !== a.form || b.style !== a.style; }
export function atLate(W, id, S, us, d, st) { const s = Math.sign(d); if (s === (st.s || 0)) return ''; st.s = s; const { h } = W.clubs[id].mg, a = S[1 - us]; st.base ??= { men: a.men, eff: a.eff, line: a.line }; const v = s < 0 ? h[2] : s > 0 ? h[3] : 0; S[1 - us] = { ...a, ...st.base, ...(!v ? {} : s < 0 ? { men: 2, ...(v > 1 ? { eff: 2 } : {}) } : v === 1 ? { men: 0, line: 0 } : { eff: 0 }) }; return v ? s < 0 ? v === 1 ? 'attack now' : 'throw everything forward' : v === 1 ? 'drop back to defend' : 'slow the match down' : s ? '' : 'go back to their plan'; }
export const mine = W => { const L = (fill(W), W.bench.map(i => P(W, i))); return { ...sheetOf(me(W).name, W.set, W.xi.map(i => man(P(W, i))), L.map(man), dutyOf(W)), human: 1 }; };
export function theirs(W, id) { const c = W.clubs[id], sq = makeSquad(c.lv, W.season * 1000 + id * 17 + W.seed % 997); const { xi, bench } = pick(sq, c.set.form); return sheetOf(c.name, c.set, xi.map(man), bench.map(man)); }
export const setup = (W, us, bonus) => { const n = next(W), S = []; S[us] = { ...START, ...W.set }; S[1 - us] = { ...START, ...day(W, n.id) }; S.own = us; S.know = []; S.know[us] = drill(W.know, W.set); S.know[1 - us] = BASEKNOW[me(W).div]; S.bonus = [0, 0]; S.bonus[us] = bonus; S.duty = []; S.duty[us] = structuredClone(W.duty); S.book = W.know; S.orders = []; S.orders[us] = structuredClone(W.orders); S.roles = []; S.roles[us] = { ...W.roles }; return S; };
export function preview(W, bonus) { const n = next(W), us = n.home ? 0 : 1, S = setup(W, us, bonus), a = mine(W), b = theirs(W, n.id), m = newMatch(us ? b : a, us ? a : b, S, 1); return { F: factors(m, S, us), line: ['back', 'middle', 'front'].map((_, i) => [us, 1 - us].map(t => { const L = m.side(t).filter(q => !q.gk && (['CB LB RB', 'DM CM AM LM RM', 'LW RW ST'][i].includes(q.pos))); return L.length ? L.reduce((s, q) => s + rate(q.p, q.pos), 0) / L.length : 0; })) }; }
const plan = r => ({ form: FORMS[r() * FORMS.length | 0], style: Object.keys(STYLES)[r() * 4 | 0], men: 1, way: r() * 3 | 0, line: [1, 1, 0, 2][r() * 4 | 0], eff: 1, tak: 1 });
const fresh = p => Object.assign(p, { con: p.con ?? 100, inj: p.inj || 0, ban: p.ban || 0, yc: p.yc || 0, xp: p.xp || 0, s: p.s || { m: 0, g: 0, as: 0 } });
const learn = W => { for (const k of [...FORMS, ...Object.keys(STYLES)]) W.know[k] ??= k === W.set.form || k === W.set.style ? 66 : 42; };
// everything a manager may change about his club, with sensible values where a save has none
const dress = W => { for (const x of W.clubs) x.c3 ??= third(x); const c = W.clubs[0]; c.sh ??= c.c2; c.pat ??= ''; c.badge ??= { s: 0, y: 0 }; c.flag ??= { t: 0, b: 1 }; c.ground ??= `${c.name.split(' ').pop()} Park`; c.boss ??= ''; };
export const IDENT = ['name', 'code', 'c1', 'c2', 'c3', 'sh', 'pat', 'badge', 'flag', 'ground', 'boss'];
const photo = W => JSON.stringify({ ...W, s0: undefined });
// The season from its first round, with the squad and the money of that day. The club's look and the names given since then stay.
// A save from before 2.2 has no picture of that day: then the table starts again and squad and money stay as they are.
// the table as it was one round ago
export function before(W) { const last = W.res.at(-1); if (!last) return null; const B = { ...W, clubs: W.clubs.map(c => ({ ...c, t: [...c.t] })) }; for (const [a, b, x, y] of last) { const A = B.clubs[a].t, C = B.clubs[b].t; A[x > y ? 0 : x === y ? 1 : 2]--; C[y > x ? 0 : x === y ? 1 : 2]--; A[3] -= x; A[4] -= y; C[3] -= y; C[4] -= x; } return table(B); }
// what the club has won: titles by division and promotions
export const trophies = W => ({ cups: [0, 1, 2, 3].map(d => W.hist.filter(h => h.d === d && h.pl === 1).map(h => h.s)), ups: W.hist.filter(h => h.d > 0 && h.pl === 2).map(h => h.s) });
export function restart(W) {
  const N = W.s0 ? JSON.parse(W.s0) : JSON.parse(photo(W)); for (const k of IDENT) N.clubs[0][k] = W.clubs[0][k]; const now = new Map(W.sq.map(p => [p.id, p])); for (const p of [...N.sq, ...N.mkt]) { const q = now.get(p.id); if (q) p.name = q.name; }
  if (!W.s0) { season(N); for (const p of N.sq) Object.assign(p, { con: 100, inj: 0, ban: 0, yc: 0, s: { m: 0, g: 0, as: 0 } }); } N.uid = W.uid; N.fv = W.fv; N.late = W.late; staff(N); closer(N); tidy(N); N.s0 = photo(N); return N;
}
export function rename(W, id, name, no) { const p = P(W, id); name = String(name).replace(/\s+/g, ' ').trim().slice(0, 24); if (!p || !name) return false; p.name = name; no = Math.round(no); if (no >= 1 && no <= 99 && no !== p.no) { const q = W.sq.find(x => x !== p && x.no === no); if (q) q.no = p.no; p.no = no; } return true; }
export function newWorld(old) {
  const seed = R() * 1e9 | 0, r = rng(seed), W = { v: 1, seed, season: 1, round: 0, money: 800000, set: { ...START }, xi: [], sq: [], mkt: [], res: [], last: null, won: 0, hist: [], train: 'rest', tok: 5, gap: 2, know: {}, duty: {}, orders: {}, roles: {}, places: {} }, pool = worldClubs(seed); let my = { name: 'Belgrade Kites', code: 'KIT', c1: '#e8381b', c2: '#ffffff', c3: '#ffc52e', sh: '#1f2a5a', pat: 'sash', badge: { s: 0, y: 0 } }, div = 3;
  const o = old && old.v === 2 && old.clubs?.[old.me]; if (o?.sq?.length >= 16) { my = { name: o.name, code: o.code, c1: o.c1, c2: o.c2, sh: o.sh, pat: o.pat, badge: o.badge }; div = Math.max(0, old.div.findIndex(L => L.includes(old.me))); W.sq = o.sq.map(p => ({ id: p.id, name: p.name, pos: p.pos, age: p.age, no: p.no, a: { ...p.a } })); if (FORMS.includes(old.t?.form)) W.set.form = old.t.form; } else W.sq = makeSquad(LEVELS[3] + .3, seed % 9973, SURNAMES).map((p, i) => ({ ...p, no: i + 1 }));
  W.clubs = [{ ...my, div }]; for (const c of pool.filter(c => c.name !== my.name)) { const d = [0, 1, 2, 3].find(d => W.clubs.filter(x => x.div === d).length < N10); if (d === undefined) break; W.clubs.push({ name: c.name, code: c.code, c1: c.c1, c2: c.c2, sh: c.sh, pat: c.pat, badge: c.badge, div: d, lv: LEVELS[d] + (r() - .5) * 1.7, set: plan(r) }); }
  W.sq.forEach(fresh); learn(W); bestXi(W); season(W); market(W); dress(W); staff(W); W.s0 = photo(W); return W;
}
export const league = W => W.clubs.map((c, i) => i).filter(i => W.clubs[i].div === me(W).div);
function season(W) { for (const c of W.clubs) c.t = [0, 0, 0, 0, 0]; W.round = 0; W.res = []; const L = league(W).sort(() => R() - .5), n = N10; W.fix = Array.from({ length: ROUNDS }, (_, r) => { const h = r % (n - 1), out = []; for (let i = 0; i < n / 2; i++) { let a = i ? (h + i) % (n - 1) : n - 1, b = i ? (h - i + n - 1) % (n - 1) : h; if (i ? i % 2 : h % 2) [a, b] = [b, a]; if (r >= n - 1) [a, b] = [b, a]; out.push([L[a], L[b]]); } return out; }); }
export const pts = c => c.t[0] * 3 + c.t[1], table = W => league(W).sort((a, b) => pts(W.clubs[b]) - pts(W.clubs[a]) || (W.clubs[b].t[3] - W.clubs[b].t[4]) - (W.clubs[a].t[3] - W.clubs[a].t[4]) || W.clubs[b].t[3] - W.clubs[a].t[3] || a - b), place = (W, i = 0) => table(W).indexOf(i) + 1;
export const next = W => { const f = W.fix[W.round]?.find(f => f.includes(0)); return f && { home: f[0] === 0, id: f[0] === 0 ? f[1] : f[0] }; };
const poi = l => { let k = 0, p = Math.exp(-l), s = p, u = R(); while (u > s && k < 8) { p *= l / ++k; s += p; } return k; };
const book = (W, a, b, x, y) => { const A = W.clubs[a].t, B = W.clubs[b].t; A[x > y ? 0 : x === y ? 1 : 2]++; B[y > x ? 0 : x === y ? 1 : 2]++; A[3] += x; A[4] += y; B[3] += y; B[4] += x; };
export const PRIZE = [[1500, 1000, 800], [950, 580, 440], [600, 340, 240], [340, 190, 120]];
export const TRAIN = { rest: ['Recovery', 'Legs come back almost fully'], att: ['Attack', 'Passing, dribbling and finishing grow'], def: ['Defence', 'Tackling, marking and heading grow'], team: ['Teamwork', 'You learn your style and formation faster'] };
const GROW = 22, TA = { att: 'pas vis tec dri fin lon cro', def: 'tac mar pos hea str gk' }, AGE = a => a < 21 ? 1.3 : a < 24 ? 1 : a < 27 ? .6 : a < 30 ? .25 : 0;
// ---- training tokens: every match brings some, more for a better result. One step of one ability costs one to four.
export const EARN = [4, 3, 2], UPBONUS = 15, cost = v => v < 10 ? 1 : v < 13 ? 2 : v < 16 ? 3 : 4;
export function train(W, id, k) { const p = P(W, id); if (!p || !(k in p.a) || p.a[k] >= 20 || k === 'gk' && p.pos !== 'GK' || W.tok < cost(p.a[k])) return false; W.tok -= cost(p.a[k]); p.a[k]++; return true; }
// the assistant: always the step that helps the eleven most for its price, men past thirty last
export function assist(W) { const S = shape(W), up = {}; for (let n = 0; n < 400; n++) { let b = null, v = 0; W.xi.forEach((id, i) => { const p = P(W, id), pos = S[i].pos, r = rate(p, pos); for (const k of Object.keys(WEIGHT[pos])) { if (p.a[k] >= 20 || cost(p.a[k]) > W.tok) continue; p.a[k]++; const x = (rate(p, pos) - r) / cost(--p.a[k]) * (p.age > 30 ? .6 : 1) * (1 - .14 * (up[id] || 0)); if (x > v) { v = x; b = [id, k]; } } }); if (!b || !train(W, ...b)) break; up[b[0]] = (up[b[0]] || 0) + 1; } return up; }
export const wage = p => Math.round(value(p) * .007 / 100) * 100, wages = W => W.sq.reduce((s, p) => s + wage(p), 0);
// what one match has cost and brought every man: L = [{ id, min, en, inj, yellow, red, g, as }]
export const book2 = (m, us) => [...m.players, ...m.teams[us].used].filter(q => q.team === us).map(q => ({ id: q.p.id, min: Math.max(0, Math.round(((q.outA || m.t) - q.inA) / 60)), en: q.en, inj: q.inj, yellow: q.yellow, red: q.red, g: q.s.goals, as: q.s.assists, r: +m.rate(q).toFixed(1) }));
// books our match and the rest of the round, trains, lets the squad recover; returns what the manager should know
export function finish(W, us, them, L = []) {
  const f = W.fix[W.round], my = f.find(f => f.includes(0)), out = []; for (const [a, b] of f) { let x, y; if (a === 0 || b === 0) [x, y] = a === 0 ? [us, them] : [them, us]; else { const d = clamp((W.clubs[a].lv - W.clubs[b].lv) * .3 + .1, -1, 1); x = poi(1.4 * Math.exp(d)); y = poi(1.3 * Math.exp(-d)); } book(W, a, b, x, y); out.push([a, b, x, y]); }
  const k = us > them ? 0 : us === them ? 1 : 2, pay = PRIZE[me(W).div][k] * 1000, costs = wages(W), up = [], news = []; W.money += pay - costs; W.tok += EARN[k]; W.res.push(out); W.used = { ...START, ...W.set, at: {} }; W.round++; W.last = W.clubs[my[0] === 0 ? my[1] : my[0]].name; if (!k) W.won++; const played = new Map(L.map(q => [q.id, q]));
  for (const p of W.sq) {
    const q = played.get(p.id); if (!q) { if (p.ban) p.ban--; } if (q) { p.con = Math.round(q.en * 100); p.all ??= { ...p.s }; for (const s of [p.s, p.all]) { s.m++; s.g += q.g; s.as += q.as; } if (q.r) p.fm = [...(p.fm || []), q.r].slice(-5); if (q.inj) { p.inj = 1 + Math.round(clamp((.7 - q.en) * 10, 0, 3)) + (R() < .4); news.push(`${p.name} is injured for ${p.inj} round${p.inj > 1 ? 's' : ''}`); } if (q.red) { p.ban = 1; news.push(`${p.name} is banned for the next match`); } else if (q.yellow && ++p.yc % 4 === 0) { p.ban = 1; news.push(`${p.name} has four yellow cards and misses the next match`); } } else if (p.inj) p.inj--;
    // a week passes: legs come back, and men grow by playing and training
    p.con = Math.round(p.con + (100 - p.con) * ((W.train === 'rest' ? .85 : .55) + (p.a.sta - 10) * .008)); const g = AGE(p.age); p.xp += g ? ((q ? q.min / 90 : 0) * GROW + (p.inj ? 0 : W.train === "att" || W.train === "def" ? 18 : 5)) * g : -Math.max(0, p.age - 30) * 4;
    while (p.xp >= 100) { p.xp -= 100; change(p, 1, W.train); up.push(p.id); } while (p.xp <= -100) { p.xp += 100; change(p, -1); }
  }
  const t = W.train === 'team' ? 2.2 : 1; for (const x of Object.keys(W.know)) W.know[x] = Math.round(x === W.set.form || x === W.set.style ? W.know[x] + (100 - W.know[x]) * .1 * t : Math.max(35, W.know[x] - (t > 1 ? 0 : 1))); if (W.round % 3 === 0) market(W);
  if (W.money < -1e6) { const p = W.sq.filter(p => !W.xi.includes(p.id) && p.pos !== 'GK').sort((a, b) => value(b) - value(a))[0]; if (p && sell(W, p.id)) news.push(`The debt is too high. The board has sold ${p.name}`); }      // debts are not free
  const end = W.round >= ROUNDS ? endSeason(W) : null; for (const [p, c] of tidy(W)) news.push(`${c.name} takes the place of ${p.name}`); return { pay, cost: costs, up, news, end };
}
function change(p, d, tr) { const want = (TA[tr] || '').split(' '), K = Object.entries(WEIGHT[p.pos]).filter(([k]) => p.a[k] + d <= 20 && p.a[k] + d > 3).map(([k, w]) => [k, w * (want.includes(k) ? 3 : 1) / Math.max(4, d > 0 ? p.a[k] : 24 - p.a[k])]).sort((a, b) => b[1] - a[1]).slice(0, 2); for (const [k] of K) p.a[k] = clamp(p.a[k] + d, 1, 20); }
function endSeason(W) {
  const T = table(W), pl = T.indexOf(0) + 1, d = me(W).div, up = pl <= 2 && d > 0, down = pl > 8 && d < 3, prize = Math.round((11 - pl) * [300, 200, 130, 90][d]) * 1000; W.money += prize; W.hist.unshift({ s: W.season, d, pl, p: pts(me(W)) });
  const swap = (lo, a, b) => { for (let i = 0; i < 2; i++) { W.clubs[a[i]].div = lo - 1; W.clubs[b[i]].div = lo; } }, by = (x, best) => W.clubs.map((c, i) => i).filter(i => W.clubs[i].div === x).sort((a, b) => (W.clubs[b].lv - W.clubs[a].lv) * (best ? 1 : -1)).slice(0, 2), mv = []; for (const lo of [1, 2, 3]) mv.push([lo, lo === d ? T.slice(0, 2) : by(lo, true), lo - 1 === d ? T.slice(-2) : by(lo - 1, false)]); for (const m of mv) swap(...m);
  W.clubs.forEach((c, i) => { if (i) { c.lv = clamp(c.lv * .6 + (LEVELS[c.div] + (R() - .5) * 1.7) * .4, LEVELS[c.div] - 1.1, LEVELS[c.div] + 1.1); if (R() < .4) c.set = plan(R); if (R() < .15) c.mg = boss(R() * 1e9); } }); const gone = []; W.sq = W.sq.filter(p => { p.age++; Object.assign(p, { con: 100, inj: 0, ban: 0, yc: 0, s: { m: 0, g: 0, as: 0 } }); if (p.age > 35 && W.sq.length > 16) { gone.push(p.name); return false; } return true; }); for (const pos of ['CB', 'CM', 'ST', one(['LB', 'RB', 'GK', 'DM', 'AM'])]) if (W.sq.length < 26) { const p = youth(W, pos); W.sq.push(p); } if (up) W.tok += UPBONUS; W.season++; season(W); tidy(W); market(W); W.s0 = photo(W); return { pl, d, up, down, prize, gone, d2: me(W).div };
}
const newId = W => W.nid = (W.nid || 9e6) + 1, freeNo = W => { let n = 1; while (W.sq.some(p => p.no === n)) n++; return n; };
function person(W, pos, lv, age) { const p = makeSquad(lv, R() * 1e9 | 0, SURNAMES).filter(p => p.pos === pos).sort(() => R() - .5)[0]; return fresh({ ...p, id: newId(W), age, no: 0, s: null }); }
const youth = (W, pos) => ({ ...person(W, pos, LEVELS[me(W).div] - 1.6, 17 + (R() * 3 | 0)), no: freeNo(W) });
export const value = p => { const q = rate(p), a = p.age; return Math.max(20, Math.round(600 * 1.45 ** (q - 10) * (a < 21 ? 1.4 : a < 24 ? 1.25 : a < 29 ? 1 : a < 32 ? .65 : .3) / 10) * 10) * 1000; };
function market(W) { const L = LEVELS[me(W).div]; W.mkt = Array.from({ length: 8 }, () => { const p = person(W, one(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST']), L - 1 + R() * 2.2, 18 + (R() * R() * 15 | 0)); return { ...p, ask: Math.round(value(p) * (.95 + R() * .3) / 1e4) * 1e4 }; }); }
export function buy(W, id) { const i = W.mkt.findIndex(p => p.id === id), p = W.mkt[i]; if (!p || W.money < p.ask || W.sq.length >= 28) return false; W.money -= p.ask; W.mkt.splice(i, 1); delete p.ask; p.no = freeNo(W); W.sq.push(p); fill(W); return p; }
export function sell(W, id) { const p = P(W, id); if (!p || W.sq.length <= 16 || p.pos === 'GK' && W.sq.filter(p => p.pos === 'GK').length < 2) return false; W.money += Math.round(value(p) * .85 / 1e4) * 1e4; W.sq = W.sq.filter(q => q !== p); if (W.xi.includes(id)) bestXi(W); fill(W); return true; }
// a career from a file: only known kinds of values get in, whatever somebody has written into it
export function intake(o) {
  const HEX = /^#[0-9a-f]{6}$/i, num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d, wash = (v, n = 0) => { if (n > 9) return null; if (typeof v === 'string') return v.replace(/[\u0000-\u001f<>"&]/g, '').slice(0, 60); if (typeof v === 'number') return Number.isFinite(v) ? v : 0; if (typeof v === 'boolean') return v; if (Array.isArray(v)) return v.slice(0, 400).map(x => wash(x, n + 1)); if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w-]{1,24}$/.test(k) && k !== '__proto__' && k !== 's0').map(([k, x]) => [k, wash(x, n + 1)])); return null; };
  const set = s => { s = s && typeof s === 'object' ? s : {}; const N = { ...START, ...s }; if (!FORMS.includes(N.form)) N.form = START.form; if (!STYLES[N.style]) N.style = START.style; for (const k of ['men', 'way', 'line', 'eff', 'tak']) N[k] = Math.round(num(N[k], 0, 2, 1)); if (N.at) N.at = Object.fromEntries(Object.entries(N.at || {}).filter(([k, p]) => +k > 0 && +k < 11 && Array.isArray(p)).map(([k, p]) => [k, [num(p[0], 0, 1, .5), num(p[1], 0, 1, .5)]])); return N; };
  const men = L => (Array.isArray(L) ? L : []).filter(p => p && WEIGHT[p.pos] && p.a).map(p => ({ ...p, id: num(p.id, 0, 1e12, 0), name: String(p.name || 'Player').slice(0, 24), age: num(p.age, 14, 60, 25), no: num(p.no, 0, 99, 0), a: Object.fromEntries(KEYS.map(k => [k, num(p.a[k], 1, 20, 8)])), con: num(p.con, 0, 100, 100), inj: num(p.inj, 0, 60, 0), ban: num(p.ban, 0, 60, 0), yc: num(p.yc, 0, 99, 0), xp: num(p.xp, -999, 999, 0), ask: num(p.ask, 0, 1e10, undefined), s: { m: num(p.s?.m, 0, 999, 0), g: num(p.s?.g, 0, 999, 0), as: num(p.s?.as, 0, 999, 0) }, ...(p.all ? { all: { m: num(p.all.m, 0, 9999, 0), g: num(p.all.g, 0, 9999, 0), as: num(p.all.as, 0, 9999, 0) } } : {}), ...(p.fm ? { fm: (Array.isArray(p.fm) ? p.fm : []).filter(Number.isFinite).map(v => clamp(v, 0, 10)).slice(-5) } : {}) }));
  const one = o => { const W = wash(o); if (!W || W.v !== 1 || !Array.isArray(W.clubs) || W.clubs.length !== 40) return null; W.clubs = W.clubs.map((c, i) => ({ ...c, name: String(c.name || 'Club'), code: String(c.code || 'CLB').slice(0, 6), c1: HEX.test(c.c1) ? c.c1 : '#1f49d6', c2: HEX.test(c.c2) ? c.c2 : '#ffffff', c3: HEX.test(c.c3) ? c.c3 : undefined, sh: HEX.test(c.sh) ? c.sh : '#ffffff', pat: PATTERNS[c.pat] ? c.pat : '', badge: { s: num(c.badge?.s, 0, 4, 0) | 0, y: num(c.badge?.y, 0, 7, 0) | 0 }, div: num(c.div, 0, 3, 3) | 0, ...(i ? { set: set(c.set), lv: num(c.lv, 1, 20, 9), mg: Array.isArray(c.mg?.h) ? { h: ODDS.map((o, j) => num(c.mg.h[j], 0, o.length - 1, 0) | 0) } : undefined } : { flag: { t: num(c.flag?.t, 0, 11, 0) | 0, b: c.flag?.b === 0 ? 0 : 1 } }), t: Array.from({ length: 5 }, (_, k) => num(c.t?.[k], 0, 9999, 0)) }));
    W.sq = men(W.sq); W.mkt = men(W.mkt); W.set = set(W.set); W.used = W.used ? set(W.used) : undefined; W.tok = num(W.tok, 0, 9999, 0) | 0; W.gap = W.gap === 2 ? 2 : undefined; W.money = num(W.money, -1e10, 1e11, 0); W.season = num(W.season, 1, 9999, 1); W.round = num(W.round, 0, 17, 0) | 0; W.train = TRAIN[W.train] ? W.train : 'rest'; W.places = {}; W.bench = Array.isArray(W.bench) ? W.bench : []; W.xi = Array.isArray(W.xi) ? W.xi : []; W.hist = (Array.isArray(W.hist) ? W.hist : []).map(h => ({ s: num(h?.s, 0, 9999, 0), d: num(h?.d, 0, 3, 3) | 0, pl: num(h?.pl, 1, 10, 10), p: num(h?.p, 0, 99, 0) })); W.know = Object.fromEntries(Object.entries(W.know || {}).filter(([k]) => FORMS.includes(k) || STYLES[k]).map(([k, v]) => [k, num(v, 0, 100, 42)])); W.duty = Object.fromEntries(Object.entries(W.duty || {}).filter(([k, D]) => FORMS.includes(k) && Array.isArray(D) && D.length === 11).map(([k, D]) => [k, D.map(v => Math.round(num(v, 0, 2, 1)))])); W.orders = Object.fromEntries(Object.entries(W.orders || {}).map(([k, o]) => [k, { ...PLAIN, ...Object.fromEntries(Object.keys(PLAIN).map(q => [q, q === 'mk' ? 0 : Math.round(num(o?.[q], 0, 2, 1))])) }])); W.roles = Object.fromEntries(['pen', 'fk', 'cor'].filter(k => W.roles?.[k] > 0).map(k => [k, W.roles[k]])); W.late = [0, 1].map(i => Math.round(num(W.late?.[i], 0, 2, i ? 1 : 2))); if (!/^[a-z2-9]{6}$/.test(W.uid || '')) delete W.uid;
    if (new Set(W.sq.map(p => p.id)).size !== W.sq.length || W.sq.length < 14 || W.sq.length > 40 || !W.sq.some(p => p.pos === 'GK')) return null; if (!Array.isArray(W.fix) || W.fix.length !== ROUNDS || !W.fix.every(r => Array.isArray(r) && r.length === 5 && r.every(f => Array.isArray(f) && f.length === 2 && f.every(i => W.clubs[i])) && r.filter(f => f.includes(0)).length === 1)) return null; W.res = (Array.isArray(W.res) ? W.res : []).filter(r => Array.isArray(r) && r.every(f => Array.isArray(f) && f.length === 4 && f.every(Number.isFinite) && W.clubs[f[0]] && W.clubs[f[1]])); if (W.clubs.filter(c => c.div === W.clubs[0].div).length !== 10) return null; return mend(W); };
  try { const W = one(o); if (!W) return null; let s0; try { s0 = typeof o.s0 === 'string' && one(JSON.parse(o.s0)); } catch { } if (s0) W.s0 = JSON.stringify(s0); preview(W, 0); return W; } catch { return null; }
}
const GAP1 = [14.6, 12.9, 11.2, 9.6], closer = W => { W.tok ??= 10 + 5 * (3 - me(W).div); if (W.gap === 2) return; W.gap = 2; W.clubs.forEach((c, i) => { if (i) c.lv += LEVELS[c.div] - GAP1[c.div]; }); };
export function mend(W) { return W && W.v === 1 && W.clubs?.length === 40 && W.sq?.length ? (W.know ??= {}, W.duty ??= {}, W.orders ??= {}, W.roles ??= {}, W.places ??= {}, W.train ??= 'rest', W.set = { ...START, ...W.set }, W.sq.forEach(fresh), W.mkt.forEach(fresh), learn(W), dress(W), staff(W), closer(W), tidy(W), W) : null; }
