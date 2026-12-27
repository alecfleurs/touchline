// Playing friends without a server: a club travels as a short code, and the same two codes give the same match on every phone.
import { wxOf } from './weather.js';
import { FORMATIONS, KEYS } from './data.js';
import { mySheet, me } from './world.js';
import { Match } from './sim.js';
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt());
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function encode(W) {
  const s = mySheet(W), c = me(W), man = p => [p.name, p.pos, p.age, p.no, p.look, KEYS.map(k => Math.round(p.a[k])).join('.'), p.id]; const o = { n: c.name, k: c.code, c: [c.c1, c.c2, c.sh, c.pat, c.badge.s, c.badge.y], g: c.ground, l: W.b.stadium, f: s.form, d: s.duty.join(''), t: s.tac, r: s.roles, x: s.xi.map(man), b: s.bench.map(man) };
  return 'TL1.' + b64(await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw')));
}
export async function decode(code) {
  code = code.trim().replace(/^.*TL1\./s, ''); const u = un64(code.match(/^[\w-]+/)[0]); if (u.length > 20000) throw 0; const o = JSON.parse(new TextDecoder().decode(await pipe(u, new DecompressionStream('deflate-raw')))); const col = h => /^#[0-9a-f]{6}$/i.test(h) ? h : '#888888', str = (s, n) => String(s).slice(0, n), num = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
  if (!FORMATIONS[o.f] || o.x.length !== 11 || o.b.length > 7) throw 0; const POS = 'GK CB LB RB DM CM AM LM RM LW RW ST'.split(' '), man = m => { if (!POS.includes(m[1])) throw 0; const a = {}, v = String(m[5]).split('.'); KEYS.forEach((k, i) => a[k] = num(v[i], 1, 21)); return { name: str(m[0], 24), pos: m[1], age: num(m[2], 15, 45), no: num(m[3], 1, 99), look: /^\d\.\d\.\d\.\d$/.test(m[4]) ? m[4] : '0.0.0.0', a, id: num(m[6], 0, 1e9) }; };
  const t = {}; for (const [k, n] of [['men', 4], ['pre', 2], ['lin', 2], ['tem', 2], ['wid', 2], ['dir', 2], ['foc', 2], ['tak', 2]]) t[k] = num(o.t?.[k] ?? (k === 'men' ? 2 : 1), 0, n) | 0; const r = {}; for (const k of ['cap', 'pen', 'fk', 'cor']) r[k] = num(o.r?.[k], 0, 1e9);
  let h = 7; for (const c of code) h = h * 31 + c.charCodeAt() | 0;
  return { code: 'TL1.' + code, h: h >>> 0, c: { name: str(o.n, 24), code: str(o.k, 3), c1: col(o.c[0]), c2: col(o.c[1]), sh: col(o.c[2]), pat: ['', 'stripes', 'hoops', 'halves', 'sash', 'yoke', 'band'].includes(o.c[3]) ? o.c[3] : '', badge: { s: num(o.c[4], 0, 4) | 0, y: num(o.c[5], 0, 7) | 0 }, ground: str(o.g, 24), stad: num(o.l, 1, 10) | 0 }, sheet: { name: str(o.n, 24), form: o.f, xi: o.x.map(man), bench: o.b.map(man), duty: FORMATIONS[o.f].map((_, i) => num(String(o.d)[i], 0, 2) | 0), tac: t, roles: r } };
}
export const fresh = s => structuredClone(s);
// a, b: decoded clubs, n: number of the meeting. The order never depends on whose phone it is.
export const seedOf = (a, b, n) => (Math.imul(a.h ^ 0x9e3779b9, 31) + b.h * 7 + n * 7919) >>> 0;
export const meet = (a, b, n) => new Match(fresh(a.sheet), fresh(b.sheet), seedOf(a, b, n), { auto: 1, noInj: 0, wx: wxOf(seedOf(a, b, n)) });
export function schedule(L) { const T = [...L].sort((a, b) => a.h - b.h), A = T.map((_, i) => i); if (A.length % 2) A.push(-1); const n = A.length, F = []; for (let r = 0; r < n - 1; r++) { const D = []; for (let i = 0; i < n / 2; i++) { const x = A[i], y = A[n - 1 - i]; if (x >= 0 && y >= 0) D.push(r % 2 ? [x, y] : [y, x]); } F.push(D); A.splice(1, 0, A.pop()); } return { T, F: [...F, ...F.map(d => d.map(([a, b]) => [b, a]))] }; }
