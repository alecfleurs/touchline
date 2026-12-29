// The friends league: no server. A club travels as a short code in a link, a league as a longer one with all clubs and results.
// Every phone works out the same matches from the same code. No screen code in here.
import { KEYS, PATTERNS, WEIGHT, rate } from './data.js';
import { FORMS, STYLES, START, PLAIN, apply, newMatch, sheetOf, slotsOf, dutyOf, P as man } from './game.js';
import { third, SHAPES, SIGNS, FLAGS } from './kit.js';
const DIAL = ['men', 'way', 'line', 'eff', 'tak', 'wid', 'tem'], POS = Object.keys(WEIGHT), STY = Object.keys(STYLES), PAT = Object.keys(PATTERNS), ORD = ['pas', 'sho', 'dri', 'wid', 'pre', 'tak'], ROLE = ['pen', 'fk', 'cor'], IDS = 'abcdefghijkmnpqrstuvwxyz23456789', clamp = (v, a, b) => v < a ? a : v > b ? b : v, int = (v, a, b, d = a) => Number.isFinite(+v) ? clamp(Math.round(+v), a, b) : d, hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : d;
export const MAX = 10, newId = () => Array.from({ length: 6 }, () => IDS[Math.random() * 32 | 0]).join('');
export const LATE = ['Defend', 'Same', 'Attack'];

// ---- a club for the league, taken from the career as it stands
export function snapshot(W, v = 1) {
  W.uid ??= newId(); const c = W.clubs[0], pl = p => ({ name: p.name, pos: p.pos, age: p.age, no: p.no, a: { ...p.a }, o: ORD.map(k => W.orders[p.id]?.[k] ?? 1) }), men = [...W.xi, ...W.bench.slice(0, 7)].map(i => man(W, i)), s = { ...START, ...W.set };
  return clean({ uid: W.uid, v, name: c.name, code: c.code, boss: c.boss, c1: c.c1, c2: c.c2, c3: c.c3, sh: c.sh, pat: c.pat, badge: c.badge, flag: c.flag, set: { ...s, at: { ...s.at } }, duty: [...dutyOf(W)], late: W.late || [2, 1], know: ((W.know[s.style] ?? 40) + (W.know[s.form] ?? 40)) / 2, roles: ROLE.map(r => W.xi.indexOf(W.roles[r])), men: men.map(pl) });
}
const cut = (s, n) => { s = String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim(); while (new TextEncoder().encode(s).length > n) s = s.slice(0, -1); return s; };
// nothing from outside gets in unchecked: every value is of the right kind and in its range
export function clean(c) {
  const set = c.set || {}, form = FORMS.includes(set.form) ? set.form : FORMS[0], at = {}; for (const [k, p] of Object.entries(set.at || {})) if (+k > 0 && +k < 11 && Array.isArray(p)) at[+k] = [int(p[0] * 100, 0, 100) / 100, int(p[1] * 100, 4, 96) / 100];
  const men = (c.men || []).slice(0, 18).map((p, i) => ({ name: cut(p.name, 31) || 'Player', pos: POS.includes(p.pos) ? p.pos : 'CM', age: int(p.age, 15, 45, 25), no: int(p.no, 1, 99, i + 1), a: Object.fromEntries(KEYS.map(k => [k, int(p.a?.[k], 1, 20, 8)])), o: ORD.map((_, k) => int(p.o?.[k], 0, 2, 1)) }));
  return { uid: /^[a-z2-9]{6}$/.test(c.uid) ? c.uid : 'aaaaaa', v: int(c.v, 0, 4095), name: cut(c.name, 40) || 'Club', code: cut(c.code, 6).toUpperCase() || 'CLB', boss: cut(c.boss, 40), c1: hex(c.c1, '#1f49d6'), c2: hex(c.c2, '#ffffff'), c3: hex(c.c3, third({ c1: hex(c.c1, '#1f49d6'), c2: hex(c.c2, '#ffffff'), code: c.code })), sh: hex(c.sh, '#ffffff'), pat: PAT.includes(c.pat) ? c.pat : '', badge: { s: int(c.badge?.s, 0, SHAPES - 1), y: int(c.badge?.y, 0, SIGNS - 1) }, flag: { t: int(c.flag?.t, 0, FLAGS - 1), b: c.flag?.b === 0 ? 0 : 1 },
    set: { form, style: STY.includes(set.style) ? set.style : STY[0], ...Object.fromEntries(DIAL.map(k => [k, int(set[k], 0, 2, 1)])), at }, duty: Array.from({ length: 11 }, (_, i) => int(c.duty?.[i], 0, 2, 1)), late: [0, 1].map(i => int(c.late?.[i], 0, 2, 1)), know: int(c.know, 20, 100, 60), roles: ROLE.map((_, i) => int(c.roles?.[i], -1, 10, -1)), men };
}
const whole = c => c.men.length >= 11 && c.men[0].pos === 'GK';

// ---- bits
class Out { constructor() { this.b = []; } n(v, w) { for (let i = w - 1; i >= 0; i--) this.b.push(v >> i & 1); return this; } s(t, w) { const u = new TextEncoder().encode(t); this.n(u.length, w); for (const x of u) this.n(x, 8); return this; } id(t) { for (const c of t) this.n(IDS.indexOf(c), 5); return this; } text(k) { const B = []; for (let i = 0; i < this.b.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = v << 1 | (this.b[i + j] || 0); B.push(v); } const h = sum(B); B.push(h >> 8, h & 255); return k + btoa(String.fromCharCode(...B)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } }
class In { constructor(B) { this.B = B; this.i = 0; } n(w) { let v = 0; for (let k = 0; k < w; k++, this.i++) { if (this.i >= this.B.length * 8) throw Error('short'); v = v * 2 + (this.B[this.i >> 3] >> 7 - (this.i & 7) & 1); } return v; } s(w) { const n = this.n(w), u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = this.n(8); return new TextDecoder().decode(u); } id() { return Array.from({ length: 6 }, () => IDS[this.n(5)]).join(''); } }
const sum = B => { let a = 1, b = 0; for (const x of B) { a = (a + x) % 251; b = (b + a) % 251; } return b << 8 | a; };
const col = (O, c) => O.n(parseInt(c.slice(1), 16), 24), uncol = I => '#' + I.n(24).toString(16).padStart(6, '0');
function put(O, c) {
  O.id(c.uid).n(c.v, 12).s(c.name, 6).s(c.code, 3).s(c.boss, 6); col(O, c.c1); col(O, c.c2); col(O, c.c3); col(O, c.sh); O.n(PAT.indexOf(c.pat), 4).n(c.badge.s, 3).n(c.badge.y, 4).n(c.flag.t, 4).n(c.flag.b, 1).n(FORMS.indexOf(c.set.form), 3).n(STY.indexOf(c.set.style), 2); for (const k of DIAL) O.n(c.set[k], 2);
  const at = Object.entries(c.set.at); O.n(at.length, 4); for (const [k, [d, y]] of at) O.n(+k, 4).n(Math.round(d * 100), 7).n(Math.round(y * 100), 7); for (const d of c.duty) O.n(d, 2); O.n(c.late[0], 2).n(c.late[1], 2).n(c.know, 7); for (const r of c.roles) O.n(r + 1, 4);
  O.n(c.men.length, 5); for (const p of c.men) { O.s(p.name, 5).n(POS.indexOf(p.pos), 4).n(p.age, 6).n(p.no, 7); for (const k of KEYS) O.n(p.a[k], 5); const own = p.o.some(x => x !== 1); O.n(own ? 1 : 0, 1); if (own) for (const x of p.o) O.n(x, 2); }
}
function get(I, v) {
  const c = { uid: I.id(), v: I.n(12), name: I.s(6), code: I.s(3), boss: I.s(6), c1: uncol(I), c2: uncol(I), c3: v > 1 ? uncol(I) : undefined, sh: uncol(I), pat: PAT[I.n(v > 1 ? 4 : 3)], badge: { s: I.n(3), y: I.n(4) }, flag: { t: I.n(v > 1 ? 4 : 3), b: I.n(1) }, set: { form: FORMS[I.n(3)], style: STY[I.n(2)], men: I.n(2), way: I.n(2), line: I.n(2), eff: I.n(2), tak: I.n(2), wid: v > 2 ? I.n(2) : 1, tem: v > 2 ? I.n(2) : 1, at: {} } }; for (let n = I.n(4); n > 0; n--) c.set.at[I.n(4)] = [I.n(7) / 100, I.n(7) / 100];
  c.duty = Array.from({ length: 11 }, () => I.n(2)); c.late = [I.n(2), I.n(2)]; c.know = I.n(7); c.roles = ROLE.map(() => I.n(4) - 1); c.men = Array.from({ length: I.n(5) }, () => { const p = { name: I.s(5), pos: POS[I.n(4)], age: I.n(6), no: I.n(7), a: {} }; for (const k of KEYS) p.a[k] = I.n(5); p.o = I.n(1) ? ORD.map(() => I.n(2)) : ORD.map(() => 1); return p; }); return clean(c);
}
export const packClub = c => { const O = new Out(); put(O, c); return O.text('TC3'); };
export function packLeague(L) { const O = new Out(); O.id(L.id).n(L.seed, 30).n(L.turn, 6).n(L.eq ? 1 : 0, 1).s(L.name, 6).n(L.clubs.length, 4); for (const c of L.clubs) put(O, c); const N = L.clubs.map((c, i) => [i, L.next[c.uid]]).filter(x => x[1]); O.n(N.length, 4); for (const [i, c] of N) { O.n(i, 4); put(O, c); } for (const r of L.res) for (const [, , x, y] of r) O.n(Math.min(15, x), 4).n(Math.min(15, y), 4); return O.text('TL3'); }
// finds a code in any text, a whole chat message included. Returns { club } or { league } or { error }.
export function read(text) {
  const m = String(text).match(/(TC[123]|TL[123])([A-Za-z0-9_-]{40,})/); if (!m) return { error: 'There is no club and no league in this text' };
  try { const B = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), D = B.slice(0, -2); if (sum(D) !== (B.at(-2) << 8 | B.at(-1))) throw Error('sum'); const I = new In(D), v = +m[1][2];
    if (m[1][1] === 'C') { const c = get(I, v); if (!whole(c)) throw Error('men'); return { club: c }; }
    const L = { id: I.id(), seed: I.n(30), turn: I.n(6), eq: I.n(1), name: cut(I.s(6), 40) || 'League', clubs: [], next: {}, res: [] }; for (let n = I.n(4); n > 0; n--) L.clubs.push(get(I, v)); for (let n = I.n(4); n > 0; n--) { const i = I.n(4), c = get(I, v); if (L.clubs[i]?.uid !== c.uid) throw Error('next'); L.next[c.uid] = c; } if (!L.clubs.every(whole) || !Object.values(L.next).every(whole) || new Set(L.clubs.map(c => c.uid)).size !== L.clubs.length || L.clubs.length > MAX || L.turn > rounds(L)) throw Error('league'); for (let r = 0; r < L.turn; r++) L.res.push(games(L, r).map(([a, b]) => [a, b, I.n(4), I.n(4)])); return { league: L };
  } catch { return { error: 'The link is damaged or incomplete. Ask for it again and copy all of it.' }; }
}

// ---- the league
export const create = (name, eq, mine) => ({ id: newId(), seed: Math.random() * 2 ** 30 | 0, turn: 0, eq: eq ? 1 : 0, name: cut(name, 40) || 'Friends league', clubs: [mine], next: {}, res: [] });
export const rounds = L => { const n = L.clubs.length; return n < 2 ? 0 : (n % 2 ? n : n - 1) * 2; }, over = L => L.turn > 0 && L.turn >= rounds(L);
export function games(L, r) { const n = L.clubs.length, N = n + n % 2, h = N - 1, k = r % h, out = []; for (let i = 0; i < N / 2; i++) { let a = i ? (k + i) % h : N - 1, b = i ? (k - i + h) % h : k; if (i ? i % 2 : k % 2) [a, b] = [b, a]; if (r >= h) [a, b] = [b, a]; if (a < n && b < n) out.push([a, b]); } return out; }
export const nowClub = (L, uid) => L.next[uid] || L.clubs.find(c => c.uid === uid);
export function table(L) { const T = L.clubs.map((c, i) => ({ i, c, w: 0, d: 0, l: 0, f: 0, a: 0 })); for (const r of L.res) for (const [a, b, x, y] of r) for (const [t, p, q] of [[T[a], x, y], [T[b], y, x]]) { t.f += p; t.a += q; t[p > q ? 'w' : p === q ? 'd' : 'l']++; } const pts = t => t.w * 3 + t.d; return T.map(t => ({ ...t, p: pts(t) })).sort((s, t) => t.p - s.p || (t.f - t.a) - (s.f - s.a) || t.f - s.f || s.i - t.i); }
// a club that arrives: joins before the first round, later its new team waits for the next round. Says what happened.
export function take(L, c) { const old = nowClub(L, c.uid); if (old) { if (c.v < old.v) return 'older'; if (c.v === old.v && packClub(c) === packClub(old)) return 'same'; if (L.turn === 0) L.clubs[L.clubs.findIndex(x => x.uid === c.uid)] = c; else L.next[c.uid] = c; return 'updated'; } if (L.turn > 0) return 'started'; if (L.clubs.length >= MAX) return 'full'; L.clubs.push(c); L.clubs.sort((a, b) => a.uid < b.uid ? -1 : 1); return 'joined'; }
// the same league from two phones becomes one: the further one counts, and of every club the newest team
export function merge(A, B) {
  if (A.turn === 0 && B.turn === 0) { const L = structuredClone(A); for (const c of B.clubs) take(L, c); return L; } const key = L => JSON.stringify(L.res), first = A.turn !== B.turn ? A.turn > B.turn : key(A) <= key(B), L = structuredClone(first ? A : B), O = first ? B : A; for (const c of [...O.clubs, ...Object.values(O.next)]) if (L.clubs.some(x => x.uid === c.uid)) { const now = nowClub(L, c.uid); if (c.v > now.v) L.next[c.uid] = c; } return L;
}

// ---- a match between two clubs of the league
const STRONG = 11.5, power = (c, d) => { const S = slotsOf(c.set.form, c.set.at); return c.men.slice(0, 11).reduce((s, p, i) => s + rate({ ...p, a: lift(p.a, d) }, S[i].pos), 0) / 11; }, lift = (a, d) => d ? Object.fromEntries(KEYS.map(k => [k, k === 'gk' && a.gk < 5 ? a.gk : clamp(Math.round((a[k] + d) * 100) / 100, 1, 22)])) : a;
const same = c => { let lo = -12, hi = 12; for (let i = 0; i < 14; i++) { const d = (lo + hi) / 2; power(c, d) < STRONG ? lo = d : hi = d; } return Math.round((lo + hi) * 50) / 100; };
// both benches act by themselves: tired men go off, and after an hour everybody follows the order his manager gave for a lead or a deficit
export function fixture(L, r, k) {
  const [h, a] = games(L, r)[k], C = [L.clubs[h], L.clubs[a]], S = C.map(c => ({ ...c.set, at: { ...c.set.at } })); S.know = C.map(c => c.know); S.duty = C.map(c => ({ [c.set.form]: c.duty })); S.orders = []; S.roles = []; const sheets = C.map((c, t) => { const d = L.eq ? same(c) : 0, men = c.men.map((p, i) => ({ ...p, id: (t + 1) * 100 + i, a: lift(p.a, d), mul: 1, en0: 1, con: 100 })); S.orders[t] = Object.fromEntries(men.filter(p => p.o.some(x => x !== 1)).map(p => [p.id, { ...PLAIN, ...Object.fromEntries(ORD.map((q, i) => [q, p.o[i]])) }])); S.roles[t] = Object.fromEntries(ROLE.map((q, i) => [q, men[c.roles[i]]?.id]).filter(x => x[1])); return { ...sheetOf(c.name, S[t], men.slice(0, 11), men.slice(11), c.duty), human: 1 }; });
  const m = newMatch(sheets[0], sheets[1], S, (L.seed + r * 7919 + k * 104729) % 2147483647, { auto: 1, noInj: 1 }), step = m.step; let told = [-1, -1]; m.step = function () { step.call(this); if (this.half === 2 && this.tick % 300 === 0 && parseInt(this.minute()) >= 60 && !this.over) for (const t of [0, 1]) { const d = this.score[t] - this.score[1 - t], want = d < 0 ? C[t].late[0] : d > 0 ? C[t].late[1] : 1; if (want !== told[t]) { if (told[t] === -1 && want === 1) { told[t] = 1; continue; } told[t] = want; S[t] = { ...S[t], men: want === 1 ? C[t].set.men : want, eff: want === 2 ? 2 : C[t].set.eff }; apply(this, S); } } };
  return { m, S, C, h, a };
}
export function next(L) { const N = structuredClone(L); N.clubs = N.clubs.map(c => N.next[c.uid] || c); N.next = {}; return N; }     // the teams that waited play from now on
export const book = (L, scores) => { L.res.push(games(L, L.turn).map(([a, b], i) => [a, b, Math.min(15, scores[i][0]), Math.min(15, scores[i][1])])); L.turn++; return L; };
