// Works beside the screen, so that the picture stays smooth: prepares situations, counts percentages and plays choices out.
import { Match } from './sim.js'; import { rng } from './data.js'; import * as M from './mm.js'; import { scenes } from './scenes.js';
export function brain(post) {
  let m0, S, R, used, id = 0, cur = {}; const card = (m, x) => ({ ...M.label(m, x), k: x.k, to: x.to ?? -1, dir: x.dir, v: x.v, ok: x.ok }), show = (m, L) => L.map(x => card(m, x));
  const strip = F => F.map(f => ({ ...f, acts: f.acts.map(a => [...a]) }));
  return async d => {
    if (d.q === 'hello') return post({ q: 'hello' });
    if (d.q === 'init') { S ??= await scenes(); R = rng(d.seed); used = new Set(d.used); m0 = new Match(d.a, d.b, d.seed, { neutral: 1, noInj: 1, mm: 1, wx: { ...d.wx, xg: .7 + (d.wx?.xg || 0) } }); m0.players.forEach((q, i) => { q.no = q.p.no ?? [1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11][i % 11]; }); m0.teams[0].edge = d.edge || 1; for (const q of m0.players) m0.feel(q); cur = {}; return post({ q: 'pl', pl: m0.players.map(q => ({ p: q.p, name: q.name, no: q.no, gk: q.gk, team: q.team, pos: q.pos })) }); }
    if (d.q === 'get') {
      const t = d.ours ? 0 : 1; let b = M.ready4(m0, S, t, R() * 1e9 | 0, used), L, wish; if (!d.ours) { let top = -1; for (let n = 0, x = b; n < 4; n++) { if (n) x = M.ready4(m0, S, t, R() * 1e9 | 0, used, 2); const v = M.defence(x.m, 0, 7, 20, x.A).map(y => y.ok), e = Math.max(...v) - Math.min(...v); if (e > top && x.miss < .5) { top = e; b = x; } if (top > .24) break; } wish = M.wish(b.m, b.A); } if (d.ours) L = b.A.map(x => M.refine(b.m, x, 48)); else L = M.defence(b.m, 0, R() * 1e9 | 0, 64, b.A); cur[d.id] = { m: b.m, L, t, step: 1 }; return post({ q: 'moment', id: d.id, ours: d.ours, F: M.lead(S[b.i], t), opts: show(b.m, L), wish, own: b.m.players.indexOf(b.m.owner), used: [...used] });
    }
    if (d.q === 'pick') {
      const c = cur[d.id], x = c.L[d.i], F = [], ours = c.t === 0; let p = M.choose(c.m, x, R, z => F.push(M.frame(z)), 0), r = p.r, cut = -1, told; if (r === 'pen' || r === 'foul' && p.c.set?.kind === 'pen') { cut = F.length; p = M.penalty(p.c, c.t, z => F.push(M.frame(z))); r = p.r; }
      const best = c.L.reduce((a, y) => Math.max(a, y.v), 0); post({ q: 'run', id: d.id, F: strip(F), cut, r, who: r === 'goal' ? p.c.players.findIndex(q => q.p.id === p.c.events.filter(e => e.type === 'goal').at(-1)?.pid && q.team === c.t) : -1, last: ours && r === 'on' ? null : M.tell(p.c, r, ours), v: x.v, best }); if (!(ours && r === 'on')) { delete cur[d.id]; return; }
      p.c.events = []; const o = p.c.owner; o.think = .5; let L = M.attack(p.c, R() * 1e9 | 0, 16); const sh = L.find(y => y.k === 'shoot'); if (c.step >= 3 || L.length < 2) L = [sh || M.refine(p.c, { k: 'shoot', seed: 5 }, 16)]; else L = L.map(y => M.refine(p.c, y, 40)); cur[d.id] = { m: p.c, L, t: 0, step: c.step + 1 }; return post({ q: 'more', id: d.id, opts: show(p.c, L), own: p.c.players.indexOf(o) });
    }
  };
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage && !globalThis.process) { const f = brain(x => self.postMessage(x)); let q = Promise.resolve(); self.onmessage = e => { q = q.then(() => f(e.data)).catch(x => self.postMessage({ q: 'err', t: String(x?.stack || x) })); }; }
