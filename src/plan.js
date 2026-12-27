// The engine runs ahead of the picture, so every player's way is known before he goes it. This turns the engine's ten positions a second into
// a smooth path, and decides which way he faces: along his way when he runs, towards the ball when he watches, defends or steps back.
import { LEN, WID } from './sim.js';
const { hypot, atan2, sin, cos, exp, abs, max, min, floor, PI } = Math, wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const W = 8, SIG = 2.6, GP = Array.from({ length: W + 1 }, (_, i) => exp(-i * i / (2 * SIG * SIG))), H = 6, GH = Array.from({ length: H + 1 }, (_, i) => exp(-i * i / (2 * 2.2 * 2.2)));
export class Plan {
  constructor() { this.a = this.b = this.c = 0; this.m = Array.from({ length: 22 }, () => ({ watch: 0, t: 9, h: 0, on: 0 })); }
  shift(n) { this.a -= n; this.b -= n; this.c -= n; }
  // same man, same half, no jump between two neighbouring frames
  ok(F, i, k, j) { const A = F[i], B = F[k]; return !!B && A.pl[j] === B.pl[j] && A.half === B.half && abs(A.p[j * 2] - B.p[j * 2]) < 2.6 && abs(A.p[j * 2 + 1] - B.p[j * 2 + 1]) < 2.6; }
  run(F, all) {   // all: nothing more will come, finish to the end
    const n = F.length;
    for (; this.a < (all ? n : n - W); this.a++) { const i = this.a, f = F[i], s = f.s = new Float32Array(44); for (let j = 0; j < 22; j++) { let w = GP[0], x = f.p[j * 2], y = f.p[j * 2 + 1]; for (const d of [-1, 1]) { let c = i; for (let e = 1; e <= W; e++) { const g = GP[e]; if (c === i + d * (e - 1) && this.ok(F, c, c + d, j)) c += d; let px = F[c].p[j * 2], py = F[c].p[j * 2 + 1]; if (c !== i + d * e) { px = 2 * px - f.p[j * 2]; py = 2 * py - f.p[j * 2 + 1]; if (c === i) { px = f.p[j * 2]; py = f.p[j * 2 + 1]; } } x += px * g; y += py * g; w += g; } } s[j * 2] = x / w; s[j * 2 + 1] = y / w; } }
    for (; this.b < (all ? n : this.a - 11); this.b++) { const i = this.b, f = F[i], g = f.g = new Float32Array(22), bx = f.p[44], by = f.p[45], at = (q, j) => F[clamp(q, 0, min(n, this.a) - 1)].s[j]; for (let j = 0; j < 22; j++) {
      const M = this.m[j], q = f.pl[j], k = j * 2, same = i > 0 && this.ok(F, i - 1, i, j), vx = (at(i + 1, k) - at(i - 1, k)) * 5, vy = (at(i + 1, k + 1) - at(i - 1, k + 1)) * 5, v = hypot(vx, vy), fx = at(i + 8, k) - f.s[k], fy = at(i + 8, k + 1) - f.s[k + 1], soon = hypot(fx, fy) / .8, db = hypot(bx - f.s[k], by - f.s[k + 1]), tb = atan2(by - f.s[k + 1], bx - f.s[k]), own = f.own === j, tm = f.own >= 0 ? f.pl[f.own].team : M.tm ?? -1; M.tm = tm;
      const tv = v > .35 ? atan2(vy, vx) : soon > .6 ? atan2(fy, fx) : tb, off = abs(wrap(tv - tb)), fast = max(v, soon), foe = tm !== q.team; M.t += .1; if (!same) { M.t = 9; M.h = tb; M.watch = 1; }
      // watching the ball while moving another way is work: only close to it, only slowly, longer for the side without it
      const lim = q.gk ? 3.4 : own ? .5 : foe ? (db < 9 ? 3.1 : db < 22 ? 2 : 1) : db < 16 ? 1.3 : .8, want = fast < lim * (M.watch ? 1.15 : .8); if (want !== !!M.watch && (M.t > .7 || !want && fast > lim * 1.5)) { M.watch = want ? 1 : 0; M.t = 0; }
      let h = M.watch ? off < .6 && v > .5 ? tv : tb : tv; if (M.watch && v < .5 && soon < .7) { if (abs(wrap(tb - M.h)) > .75) M.tb = 1; else if (abs(wrap(tb - M.h)) < .12) M.tb = 0; if (!M.tb) h = M.h; }
      // about to play the ball: open up towards the target
      for (let e = max(0, i - 2); e <= min(n - 2, i + 3); e++) for (const a of F[e].acts) if (a[0] === j && (a[1] === 'kick' || a[1] === 'shot' || a[1] === 'punt' || a[1] === 'throw' || a[1] === 'head')) { const A = F[e], B = F[e + 1], d = atan2(B.p[45] - A.p[45], B.p[44] - A.p[44]); if (hypot(B.p[45] - A.p[45], B.p[44] - A.p[44]) > .2) h = v > 1.2 ? tv + clamp(wrap(d - tv), -.8, .8) : d; }
      const turn = own || q.gk ? .75 : .52; let d = wrap(h - M.h); if (abs(d) > 2.9 && M.sg) d = abs(d) * M.sg; if (abs(d) > .3) M.sg = Math.sign(d); M.h = same ? M.h + clamp(d * .6, -turn, turn) : h; g[j] = M.h; } }
    for (; this.c < (all ? n : this.b - H); this.c++) { const i = this.c, f = F[i], h = f.h = new Float32Array(22); for (let j = 0; j < 22; j++) { let w = GH[0], x = f.g[j]; for (const d of [-1, 1]) { let c = i; for (let e = 1; e <= H; e++) { if (c === i + d * (e - 1) && c + d >= 0 && c + d < n && F[c + d].g && this.ok(F, c, c + d, j)) c += d; x += F[c].g[j] * GH[e]; w += GH[e]; } } h[j] = x / w; } }
  }
}
// where a player is at a fractional frame: x, y, facing, vx, vy (m/s)
export function where(F, j, at, o) {
  const n = F.length - 1; at = clamp(at, 0, n); let i = floor(at), t = at - i; while (i > 0 && !F[i].h) i--; const B = F[i], q = k => { const Z = F[clamp(i + k, 0, n)]; return Z.h && Z.pl[j] === B.pl[j] && Z.half === B.half && hypot(Z.s[j * 2] - B.s[j * 2], Z.s[j * 2 + 1] - B.s[j * 2 + 1]) < 2.4 * abs(k) ? Z : B; }, A = q(-1), C = q(1), D = q(2) === B ? C : q(2), t2 = t * t, t3 = t2 * t, w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2, d0 = -1.5 * t2 + 2 * t - .5, d1 = 4.5 * t2 - 5 * t, d2 = -4.5 * t2 + 4 * t + .5, d3 = 1.5 * t2 - t, k = j * 2;
  o[0] = A.s[k] * w0 + B.s[k] * w1 + C.s[k] * w2 + D.s[k] * w3; o[1] = A.s[k + 1] * w0 + B.s[k + 1] * w1 + C.s[k + 1] * w2 + D.s[k + 1] * w3; o[2] = A.h[j] * w0 + B.h[j] * w1 + C.h[j] * w2 + D.h[j] * w3; o[3] = (A.s[k] * d0 + B.s[k] * d1 + C.s[k] * d2 + D.s[k] * d3) * 10; o[4] = (A.s[k + 1] * d0 + B.s[k + 1] * d1 + C.s[k + 1] * d2 + D.s[k + 1] * d3) * 10; return o;
}
