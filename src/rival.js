// The men on the other bench. Each has a name and a habit, remembers how we beat him and does something about it.
import { rng, SURNAMES } from './data.js';
export const HABIT = {
  fox: ['The fox', 'He studies every match and always has an answer ready.'], stubborn: ['The stubborn one', 'He never changes anything, whatever happened last time.'], gambler: ['The gambler', 'If he is not in front after an hour, he sends everyone forward.'],
  careful: ['The careful one', 'He keeps one man more at the back.'], hothead: ['The hothead', 'His teams press high and go in hard.'], learner: ['The learner', 'It takes a defeat to make him change something.'] };
const KEYS = ['learner', 'fox', 'learner', 'gambler', 'careful', 'learner', 'hothead', 'stubborn'], FIRST = 'ABDEFGIJKLMNPRSTVZ';
export function manager(W, id) { const r = rng((W.seed % 99991) + id * 7919 + 13); r(); return { name: `${FIRST[r() * FIRST.length | 0]}. ${SURNAMES[r() * SURNAMES.length | 0]}`, habit: KEYS[r() * KEYS.length | 0] }; }
// after a match against us he remembers where we came from, how we scored and how we were set up
export function remember(W, id, M, side, res) {
  const T = M.teams[side], L = T.lanes || {}, G = (M.events || []).filter(e => e.type === 'shot' && e.team === side && e.res === 'goal'), n = (L.left || 0) + (L.middle || 0) + (L.right || 0), k = ['left', 'middle', 'right'].sort((a, b) => (L[b] || 0) + G.filter(e => e.lane === b).length * 6 - (L[a] || 0) - G.filter(e => e.lane === a).length * 6)[0], o = (W.riv ??= {})[id] ?? { lost: 0, met: 0 };
  W.riv[id] = { met: o.met + 1, lost: res > 0 ? o.lost + 1 : 0, res, lane: n > 5 && (L[k] || 0) / n > .4 ? k : null, brk: G.filter(e => !e.by && e.since < 9).length, set: G.filter(e => e.by).length, pre: T.tac?.pre };
}
// what he does differently this time; `does` changes his sheet, `t` is what the scouts hear
export function plan(W, id) {
  const m = manager(W, id), q = W.riv?.[id], out = [], add = (t, does) => out.push({ t, does }); if (!q || m.habit === 'stubborn') return { ...m, met: q?.met || 0, lost: q?.lost || 0, out };
  if (q.res > 0 || m.habit === 'fox' && q.res === 0) {
    if (q.lane) add(q.lane === 'middle' ? 'He expects you through the middle again and packs it.' : `He expects you down your ${q.lane} again and closes that side. The other one is open.`, s => { s.guard = q.lane; });
    if (q.brk) add('Your quick breaks hurt him. He keeps his back line deeper.', s => { s.tac.lin = 0; }); else if (q.pre === 2) add('He wants to play long balls over your press.', s => { s.tac.dir = 2; s.tac.tem = 2; }); else if (q.set) add('He has worked on defending set pieces and marks man to man.', s => { s.tac.mrk = 2; });
    if (q.lost > 2) add(`${q.lost} defeats in a row against you. He has nothing to lose and attacks.`, s => { s.tac.men = Math.min(4, s.tac.men + 1); });
  } else if (q.res < 0) add('He beat you last time and sees no reason to change.', () => { });
  return { ...m, met: q.met, lost: q.lost, out: out.slice(0, 2).concat(out.slice(2).filter(x => x.t.includes('in a row'))) };
}
export function brief(W, id, sheet) { const p = plan(W, id); if (p.habit === 'gambler') sheet.late = 1; if (p.habit === 'careful') sheet.tac.men = Math.max(0, sheet.tac.men - 1); if (p.habit === 'hothead') { sheet.tac.pre = 2; sheet.tac.tak = 2; } for (const x of p.out) x.does(sheet); return sheet; }
