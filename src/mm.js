// The match of big moments, without any screen code. The engine plays on by itself until something is about to happen; then it
// stops and the manager chooses. Every percentage comes from playing each choice out many times from exactly this position.
import { Match, LEN, WID } from './sim.js';
import { rng } from './data.js';
const { hypot, min, max, abs, atan2, cos, sin, PI, round } = Math, MID = WID / 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export const PLAN = {      // each beats one and loses to one
  attack: { n: 'Attack', beats: 'control', t: 'Overruns a side that wants to keep the ball' },
  control: { n: 'Control', beats: 'counter', t: 'Gives a waiting side nothing to run at' },
  counter: { n: 'Counter', beats: 'attack', t: 'Punishes a side that pours forward' } };
export const versus = (a, b) => a === b ? 0 : PLAN[a].beats === b ? 1 : -1;
// how the four moments of a half are shared out: true = ours
export function half(us, them, R) { const v = versus(us, them), n = v > 0 ? 3 : v < 0 ? 1 : 2, L = [true, true, true, true].map((_, i) => i < n); for (let i = 3; i > 0; i--) { const j = R() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; }

// ---- copies of a match -------------------------------------------------------------------------------------------------------
function copy(v, M) { if (v === null || typeof v !== 'object') return v; const h = M.get(v); if (h) return h; let o; if (v instanceof Set) { o = new Set(); M.set(v, o); for (const x of v) o.add(copy(x, M)); return o; } if (Array.isArray(v)) { o = new Array(v.length); M.set(v, o); for (let i = 0; i < v.length; i++) o[i] = copy(v[i], M); return o; } o = {}; M.set(v, o); for (const k in v) o[k] = copy(v[k], M); return o; }
export function clone(m, seed) {
  const M = new Map([[m.opt, m.opt], [m.wx, m.wx], [m.acts, []], [m.events, []]]), c = Object.create(Match.prototype); for (const q of m.players) M.set(q.p, q.p); for (const T of m.teams) { M.set(T.bench, T.bench); M.set(T.used, T.used); }
  for (const k of Object.keys(m)) if (k !== 'R') c[k] = copy(m[k], M); c.R = rng(seed); return c;
}

// ---- finding a moment ----------------------------------------------------------------------------------------------------------
const gate = (m, o) => hypot(LEN - m.ax(o.team, o.x), o.y - MID), keeper = (m, t) => m.players.find(q => q.gk && q.team === t);
export const goalP = (m, o) => { const xg = m.shotXg(o, false), k = keeper(m, 1 - o.team); return clamp(xg * (1 + (.72 - k.e.gk) * .95), .003, .93); };
function calm(m) { m.t = 600; m.added = 0; for (const T of m.teams) { T.st.shots = 0; T.won = min(T.won, 600); } for (const q of m.players) { q.yellow = 0; q.en = max(q.en, .85); q.inj = 0; if (q.fromT > 600) q.fromT = 0; } m.since = 590; m.score = [0, 0]; }
// plays on until team t is close to something; `keep` = frames shown before the choice
export function seek(m, t, snap, seed) {
  m = clone(m, seed); let F = [], n = 0, tries = 0; calm(m); for (let i = 0; i < 150; i++) m.step();
  for (;;) {
    if (++n > 120000 || tries > 700) return null; if (m.t > 2300) calm(m); m.step(); if (m.stop > 0) { F.length = 0; if (m.stop > 5) m.stop = 5; if (m.players.some(q => q.off)) return null; continue; } F.push(snap(m)); if (F.length > 34) F.shift();
    const o = m.owner; if (!o || o.gk || o.team !== t || F.length < 26 || o.held < .2 || o.stun > 0) continue; const ax = m.ax(t, o.x), g = gate(m, o); if (ax < 74 || ax > 101 || g > 32) continue; if (n % 4) continue;
    const p = goalP(m, o); if (p < .1 && R3(m) > .2 || p > .5) continue; const S = clone(m, seed + n); tries++; { const A6 = attack(S, seed + n, 6); if (!good(A6, .16, .8, .2)) continue; } const A = attack(S, seed + n), b = A.reduce((a, x) => max(a, x.v), 0); if (!good(A, .26, .62, .3)) continue;
    return { m, F, opts: A };
  }
}
const R3 = m => m.R(), good = (A, lo, hi, k) => { const b = A.reduce((a, x) => max(a, x.v), 0); return A.length > 2 && b >= lo && b <= hi && A.every(x => x.v >= b * k); };

// ---- choices with the ball -------------------------------------------------------------------------------------------------------
const WAIT = 5;      // half a second between the order and the act: he gets into position, and so does everybody else
function ready(c, dir) { const o = c.owner; o.think = 99; o.held = 0; if (dir !== undefined) { o.dir = dir; o.tx = clamp(o.x + cos(dir) * 9, 1, LEN - 1); o.ty = clamp(o.y + sin(dir) * 9, .8, WID - .8); o.urg = o.pace = .9; } }
const spot = (c, o, q, kind) => { const d0 = hypot(q.x - o.x, q.y - o.y), l = kind === 'through' ? .9 + d0 * .035 : kind === 'cross' ? 1.1 : .55; return [clamp(q.x + q.vx * l + (kind === 'through' ? (o.team ? -3 : 3) : 0), 2, LEN - 2), clamp(q.y + q.vy * l, 1, WID - 1)]; };
// plays one choice out: 'goal', 'on' (the next man has it under control), 'lost', 'over'; rec gets every step
export function play(c, x, rec) {
  const o = c.owner, t = o.team, i = c.players.indexOf(o); let s = 0, shot = 0, held = 0, tail = 0, r = null; const E = c.events, end = () => (rec ? r === 'goal' ? 46 : shot ? 24 : 12 : 0);
  ready(c, x.k === 'run' ? x.dir : undefined);
  for (; s < 130; s++) {
    if (s === WAIT && x.k !== 'run' && c.owner === o) { if (x.k === 'shoot') c.shoot(o, false); else { const q = c.players[x.to], [u, v] = spot(c, o, q, x.k); c.pass(o, q, u, v, x.k === 'cross'); } }
    if (x.k === 'run' && !r && c.owner === o) order(c, 1 - t, 'press'); c.step(); rec?.(c); if (r) { if (++tail >= end()) break; continue; }
    if (E.some(e => e.type === 'goal' && e.team === t)) { r = 'goal'; if (!rec) break; continue; } if (E.some(e => e.type === 'shot')) shot = 1;
    const w = c.owner; if (c.stop > 0) { r = c.set?.t === t && (c.set.kind === 'pen' || c.set.kind === 'free') ? 'foul' : 'lost'; if (!rec || c.set?.kind === 'pen') break; continue; }
    if (w && w.team !== t) { r = 'lost'; if (!rec) break; continue; }
    if (w && w.team === t && s > WAIT) { if (w !== o || x.k === 'run' && s > 17) held++; if (held > (x.k === 'run' ? 0 : 3) && !w.gk) { if (shot) { if (s < 60) { w.think = 0; continue; } } r = 'on'; break; } if (w !== o) w.think = max(w.think, .5); }
    if (s > 90) { r = 'lost'; if (!rec) break; }
  }
  return { r: r || 'lost', c, i };
}
// what the next man's shot is worth when it really leaves his foot, half a second later
function after(c) { const o = c.owner; ready(c); for (let i = 0; i < WAIT; i++) c.step(); return c.owner === o && !c.stop ? goalP(c, o) : 0; }
function weigh(m, x, n, seed) { let g = 0, on = 0, v = 0; const S = []; for (let k = 0; k < n; k++) { const c = clone(m, seed + k * 7919), p = play(c, x); S.push(p.r); if (p.r === 'goal') g++; else if (p.r === 'on') { on++; v += after(p.c); } else if (p.r === 'foul') { on++; v += p.c.set.kind === 'pen' ? .77 : .05; } } return { ...x, S, seed, n, goal: g / n, ok: x.k === 'shoot' ? g / n : (on + g) / n, then: on + g ? (v + g) / (on + g) : 0, v: (g + v) / n }; }
const NAMES = { shoot: () => 'Shoot', pass: s => `Pass to ${s}`, through: s => `Into space for ${s}`, cross: s => `High ball to ${s}`, run: () => 'Take him on' }, sur = n => n.replace(/^\S+\.\s*/, '');
export function attack(m, seed, N = 16) {
  const o = m.owner, t = o.team, L = [], ax = m.ax(t, o.x), ay = m.ay(t, o.y); let line = 0, l2 = 0; for (const q of m.players) if (q.team !== t && !q.off) { const z = m.ax(t, q.x); if (z > line) { l2 = line; line = z; } else if (z > l2) l2 = z; } const off = max(l2, ax, LEN / 2);
  m.players.forEach((q, i) => { if (q.team !== t || q === o || q.off || q.gk || q.stun > 0) return; const d = hypot(q.x - o.x, q.y - o.y); if (d < 5 || d > 36 || m.ax(t, q.x) > off - .1) return; for (const k of ['pass', 'through', 'cross']) { if (k === 'cross' && d < 14) continue; const [u, v] = spot(m, o, q, k), au = m.ax(t, u); if (k === 'through' && (au < ax + 4 || q.run <= 0 && au < 80)) continue; if (au < 62) continue; const n = min(...m.players.filter(z => z.team !== t && !z.off && !z.gk).map(z => hypot(z.x - u, z.y - v))), P = k === 'cross' ? .3 + min(.4, n * .1) : m.lane(t, o.x, o.y, u, v, 9 + m.kp * d), g = hypot(LEN - au, v - MID); L.push({ k, to: i, d, est: P * (Math.exp(-g / 13) + .05) }); } });
  L.sort((a, b) => b.est - a.est); const C = []; for (const x of L) if (C.filter(y => y.to === x.to).length < 1 && C.length < 5) C.push(x);
  const base = atan2(MID - ay, LEN - ax); let dir = 0, best = -9; for (const a of [base, base + .6, base - .6]) { let n = 9; for (const z of m.players) if (z.team !== t && !z.off) n = min(n, hypot(m.ax(t, z.x) - ax - cos(a) * 4, m.ay(t, z.y) - ay - sin(a) * 4)); if (n - abs(a - base) > best) { best = n - abs(a - base); dir = a; } }
  const W = [{ k: 'shoot' }, ...C, { k: 'run', dir: dir + (t ? PI : 0) }].map((x, j) => weigh(m, x, N, seed + j * 31)); const sh = W[0], rest = W.slice(1).filter(x => x.ok > .2 && x.v > .02).sort((a, b) => b.v - a.v), out = []; if (sh.ok >= .04 || goalP(m, o) > .05) out.push(sh);
  if (rest[0]) out.push(rest[0]); const safe = rest.slice(1).sort((a, b) => b.ok + b.v - a.ok - a.v)[0]; if (safe) out.push(safe); for (const x of rest) if (out.length < 3 && !out.includes(x)) out.push(x); return out;
}

// ---- choices without the ball ------------------------------------------------------------------------------------------------------
const DEF = { press: ['Close him down', 'Two men go at the ball'], block: ['Block the way', 'Everyone between ball and goal'], mark: ['Watch the runners', 'Nobody is left free'], out: ['Keeper comes out', 'He makes the goal small'] };
function order(c, t, k) {      // our side is t; asked again after every step, so the engine's own ideas do not win
  const b = c.ball, a = 1 - t, gx = t ? LEN : 0, D = c.players.filter(q => q.team === t && !q.off && !q.gk && q.stun <= 0).sort((p, q) => hypot(p.x - b.x, p.y - b.y) - hypot(q.x - b.x, q.y - b.y)), go = (q, x, y, u) => { q.tx = clamp(x, 0, LEN); q.ty = clamp(y, 0, WID); q.gx = q.tx; q.gy = q.ty; q.urg = u; }, dg = hypot(gx - b.x, MID - b.y) || 1, ux = (gx - b.x) / dg, uy = (MID - b.y) / dg;
  if (c.fly?.shot || c.stop > 0) return; if (k === 'press') D.slice(0, 2).forEach((q, i) => go(q, b.x + ux * (i ? 1.2 : .3) + (c.owner?.vx || b.vx || 0) * .25, b.y + uy * (i ? 1.2 : .3) + (c.owner?.vy || b.vy || 0) * .25, 1));
  if (k === 'block') D.slice(0, 4).forEach((q, i) => { const f = min(dg * .8, [2, 3.6, 5.5, 7.5][i]), s = [0, .9, -.9, 0][i]; go(q, b.x + ux * f - uy * s, b.y + uy * f + ux * s, .95); });
  if (k === 'mark') { const A = c.players.filter(q => q.team === a && !q.off && !q.gk && q !== c.owner).sort((p, q) => hypot(p.x - gx, p.y - MID) - hypot(q.x - gx, q.y - MID)).slice(0, 5), free = D.slice(1); for (const z of A) { free.sort((p, q) => hypot(p.x - z.x, p.y - z.y) - hypot(q.x - z.x, q.y - z.y)); const q = free.shift(); if (!q) break; const d = hypot(gx - z.x, MID - z.y) || 1; go(q, z.x + z.vx * .3 + (gx - z.x) / d * .9, z.y + z.vy * .3 + (MID - z.y) / d * .9, 1); } }
  if (k === 'out') { const g = keeper(c, t), f = max(1.6, dg * .22); if (!g.dv && !g.hands) go(g, b.x + ux * f, b.y + uy * f, 1); }
}
export function defend(c, t, k, rec, A) {
  c.def = k;   const o = c.owner; let x = null; if (A?.length) { let w = 0; for (const y of A) w += y.v ** 2; w *= c.R(); for (const y of A) if ((w -= y.v ** 2) <= 0) { x = y; break; } x ??= A[0]; ready(c, x.k === 'run' ? x.dir : undefined); }
  let r = null, tail = 0, shot = 0, away = 0; const E = c.events; for (let s = 0; s < 160; s++) {
    if (x && c.owner === o && (s === WAIT && x.k !== 'run' || s === 17 && x.k === 'run')) { if (x.k === 'shoot' || x.k === 'run') c.shoot(o, false); else { const q = c.players[x.to], [u, v] = spot(c, o, q, x.k); c.pass(o, q, u, v, x.k === 'cross'); } }
    if (c.owner && c.owner !== o && c.owner.team !== t) c.owner.think = min(c.owner.think, .5); order(c, t, k); if (k === 'mark' && c.fly?.pass && c.fly.team !== t) for (const q of c.players) if (q.team === t && !q.gk && hypot(q.x - c.fly.tx, q.y - c.fly.ty) < 7) { q.tx = q.gx = c.fly.tx; q.ty = q.gy = c.fly.ty; q.urg = 1; } c.step(); rec?.(c); if (r) { if (++tail >= (r === 'goal' ? 46 : shot ? 26 : 14)) break; continue; } if (E.some(e => e.type === 'shot')) shot = 1;
    if (E.some(e => e.type === 'goal')) r = 'goal'; else if (c.stop > 0) r = c.set?.kind === 'pen' ? 'pen' : 'held'; else if (c.owner && c.owner.team === t) { if (++away > (c.owner.gk ? 0 : 3)) r = 'won'; } else { away = 0; if (s > 110 || c.ax(1 - t, c.ball.x) < 62) r = 'held'; } if (r && (!rec || r === 'pen')) break; } return { r: r || 'held', c, shot };
}
export function defence(m, t, seed, N = 24, A) { const o = m.owner, g = gate(m, o); const pass = A?.length && [...A].sort((a, b) => b.v - a.v)[0].to !== undefined; return (g < 21 && !pass ? ['press', 'block', 'out'] : ['press', 'block', 'mark']).map((k, j) => { const S = []; let bad = 0; for (let i = 0; i < N; i++) { const r = defend(clone(m, seed + j * 977 + i * 7919), t, k, null, A).r; S.push(r); bad += r === 'goal' ? 1 : r === 'pen' ? .77 : 0; } return { k, S, n: N, A, seed: seed + j * 977, ok: 1 - bad / N, v: 1 - bad / N }; }); }

// ---- words and numbers for the screen -------------------------------------------------------------------------------------------
const pc = v => clamp(round(v * 20) * 5, 5, 95);
export function label(m, x) { if (DEF[x.k]) return { t: DEF[x.k][0], s: DEF[x.k][1], p: pc(x.ok), w: 'holds' }; const s = x.to !== undefined ? sur(m.players[x.to].name) : ''; return { t: NAMES[x.k](s), s: x.k === 'shoot' ? 'Go for goal now' : `Then about ${pc(x.then)}% to score`, p: pc(x.ok), w: x.k === 'shoot' ? 'goal' : 'works' }; }
// the choice, played once for real: one of the runs the percentage was counted from
export function choose(m, x, R, rec, t) { const i = R() * x.n | 0, c = clone(m, x.seed + i * 7919); return DEF[x.k] ? defend(c, t, x.k, rec, x.A) : play(c, x, rec); }
export const refine = (m, x, n, t) => DEF[x.k] ? x : weigh(m, x, n, x.seed);

// ---- from the library to the pitch -----------------------------------------------------------------------------------------------
// puts a stored situation under these two teams; t = who has the ball (the library always attacks to the right)
export function place(m0, sc, t, seed) {
  const m = clone(m0, seed), J = i => i < 0 ? -1 : t ? (i + 11) % 22 : i, X = x => t ? LEN - x : x, Y = y => t ? WID - y : y, S = t ? -1 : 1; m.t = 600; m.stop = 0; m.set = null; m.fly = null; m.score = [0, 0]; m.kick = 1; m.poss = m.lastTeam = t; m.last = null; m.since = 590; m.teams[t].won = 588; m.teams[1 - t].won = 500;
  sc.q.forEach((v, i) => { const q = m.players[J(i)]; Object.assign(q, { x: X(v[0]), y: Y(v[1]), vx: v[2] * S, vy: v[3] * S, gx: X(v[4]), gy: Y(v[5]), tx: X(v[6]), ty: Y(v[7]), urg: v[8], run: v[9], stun: 0, cd: 0, tried: 0, dv: null, hands: false, held: 0, think: .5, dir: null, from: null, fromT: 0 }); });
  const o = m.owner = m.players[J(sc.o)]; o.held = .4; if (sc.from >= 0) { o.from = m.players[J(sc.from)]; o.fromT = 597; } m.ball = { x: o.x + o.vx * .1, y: o.y + o.vy * .1, z: 0, vx: 0, vy: 0, vz: 0 }; m.shape(); return m;
}
export const lead = (sc, t) => { const J = i => i < 0 ? -1 : t ? (i + 11) % 22 : i, w = v => t ? [LEN - v[0], WID - v[1]] : v; return sc.F.map(f => { const p = new Float32Array(47); for (let i = 0; i < 22; i++) { const [x, y] = w([f.p[i * 2], f.p[i * 2 + 1]]), j = J(i); p[j * 2] = x; p[j * 2 + 1] = y; } [p[44], p[45]] = w([f.p[44], f.p[45]]); p[46] = f.p[46]; return { p, off: 0, half: 1, stop: false, by: -1, own: J(f.own), k: f.k, z: false, acts: f.acts.map(([i, a, g]) => [J(i), a, Array.isArray(g) ? [...(t ? [LEN - g[0], WID - g[1]] : g.slice(0, 2)), ...g.slice(2)] : g]) }; }); };
export const frame = m => { const p = new Float32Array(47); let off = 0; m.players.forEach((q, i) => { p[i * 2] = q.x; p[i * 2 + 1] = q.y; if (q.off) off |= 1 << i; }); p[44] = m.ball.x; p[45] = m.ball.y; p[46] = m.ball.z; return { p, off, half: 1, stop: m.stop > 0, by: m.stop > 0 && m.set ? m.players.indexOf(m.set.by) : -1, kind: m.stop > 0 ? m.set?.kind : '', left: m.stop, sx: m.set?.x, sy: m.set?.y, own: m.owner ? m.players.indexOf(m.owner) : -1, k: m.kick, z: !!m.fly?.shot, acts: m.acts }; };
export function ready4(m0, scenes, t, seed, used, tries = 9) {      // the next situation that offers these players three real choices
  let best = null; const R = rng(seed), L = scenes.map((_, i) => i).filter(i => !used.has(i)); if (L.length < min(20, scenes.length / 2)) { used.clear(); return ready4(m0, scenes, t, seed, used, tries); }
  for (let n = 0; n < tries && L.length; n++) { const i = L.splice(R() * L.length | 0, 1)[0], m = place(m0, scenes[i], t, seed + n), A = attack(m, seed + n * 53, 14), top = A.reduce((a, x) => max(a, x.v), 0), miss = A.length < 3 ? 9 : max(0, .24 - top) + max(0, top - .66) + A.reduce((a, x) => a + max(0, top * .25 - x.v), 0); if (!best || miss < best.miss) best = { i, m, A, miss }; if (!miss) break; }
  used.add(best.i); return best;
}
export function penalty(c, t, rec) { c.setSpots(); for (const q of c.players) { q.x = q.gx = q.tx; q.y = q.gy = q.ty; q.vx = q.vy = 0; q.dv = null; q.stun = 0; } c.stop = 1.6; const n = c.events.length; let tail = 0, r = null; for (let s = 0; s < 120; s++) { c.step(); rec(c, s === 0); if (r) { if (++tail > (r === 'goal' ? 44 : 22)) break; continue; } const E = c.events.slice(n); if (E.some(e => e.type === 'goal')) r = 'goal'; else { const e = E.find(e => e.type === 'shot'); if (e && e.res !== 'goal') r = 'miss'; } } return { r: r || 'miss', c }; }
// what happened, in a few words
export function tell(c, r, ours) { const e = c.events.filter(e => e.type === 'shot').at(-1), o = c.events.find(e => e.type === 'offside'); if (r === 'goal') return ours ? `Goal! ${sur(e?.who || '')}` : `${sur(e?.who || '')} scores for them`; if (e) return { save: ours ? 'Saved' : 'Your keeper saves it', post: 'Off the post', block: 'Blocked', wide: ours ? 'Just past the goal' : 'He puts it wide' }[e.res] || 'Missed'; if (o) return 'Offside'; if (c.stop > 0 && c.set?.kind === 'free') return 'Foul. They get back in numbers'; if (c.stop > 0) return 'Out of play'; return ours ? 'They win the ball' : 'You win the ball'; }

// what the man on the ball seems to want (he follows it more often than not)
export function wish(m, A) { const o = sur(m.owner.name), w = A.reduce((a, x) => a + x.v ** 2, 0), x = [...A].sort((a, b) => b.v - a.v)[0]; if (x.v ** 2 / w < .45) return `${o} has a choice`; return x.k === 'shoot' ? `${o} wants to shoot` : x.k === 'run' ? `${o} runs at you` : `${o} looks for ${sur(m.players[x.to].name)}`; }
