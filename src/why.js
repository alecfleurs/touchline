// Why a match ended as it did: honest reasons, taken only from what happened in it, the weightiest first. No screen code.
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'], num = n => NUM[n] ?? String(n), Cap = s => s[0].toUpperCase() + s.slice(1), goals = n => `${num(n)} goal${n === 1 ? '' : 's'}`, OTHER = { left: 'right', right: 'left', middle: 'middle' };
// M: the finished match, us: our side, gap: how much better they are on paper (in percent points)
export function story(M, us, gap = 0) {
  const them = 1 - us, S = M.events.filter(e => e.type === 'shot'), [a, b] = [M.score[us], M.score[them]], res = Math.sign(a - b), out = [], add = (w, t, ev) => w > .25 && out.push({ w, t, ev }), T = M.teams.map(t => t.st), G = [0, 1].map(t => S.filter(e => e.team === t && e.res === 'goal')), best = t => S.filter(e => e.team === t && e.res !== 'goal').sort((x, y) => y.xg - x.xg)[0], x1 = n => n.toFixed(1);
  for (const t of [us, them]) {
    const mine = t === us, L = G[t], we = mine ? 1 : -1, k = res === 0 ? .7 : res === we ? 1 : .35, n = f => L.filter(f), who = mine ? 'We' : 'They', set = n(e => e.by === 'corner'), fr = n(e => e.by === 'free'), pen = n(e => e.mode === 'pen'), br = n(e => !e.by && e.since < 9 && e.mode !== 'pen'), up = n(e => e.men > 0), late = n(e => e.t > 3900 && e.legs < .66);
    if (set.length) add(set.length * k, `${who} scored ${goals(set.length)} from corners.`, set[0]);
    if (fr.length) add(fr.length * k, `${who} scored ${goals(fr.length)} from free kicks.`, fr[0]);
    if (pen.length) add(pen.length * k * .9, `${who} scored from ${pen.length === 1 ? 'a penalty' : `${num(pen.length)} penalties`}.`, pen[0]);
    if (br.length) add(br.length * k * .95, mine ? `${Cap(goals(br.length))} came seconds after we won the ball.` : `We lost the ball and conceded within seconds${br.length > 1 ? `, ${br.length === 2 ? 'twice' : num(br.length) + ' times'}` : ''}.`, br[0]);
    if (up.length) add(up.length * k * 1.1, mine ? `${who} used the extra man for ${goals(up.length)}.` : `A man short, we conceded ${goals(up.length)}.`, up[0]);
    if (late.length && !up.length) add(late.length * k * .9, mine ? 'Their legs were gone when we scored late.' : `Our legs were gone when they scored in minute ${late[0].min}.`, late[0]);
    for (const l of ['left', 'middle', 'right']) { const q = n(e => e.lane === l && !e.by && e.mode !== 'pen'); if (q.length > 1) add(q.length * k * .85, mine ? `${Cap(num(q.length))} of our goals came ${l === 'middle' ? 'through the middle' : `down the ${l}`}.` : `They came through ${l === 'middle' ? 'the middle' : `our ${OTHER[l]} side`} for ${num(q.length)} of their goals.`, q[0]); }
    const d = T[t].xg - L.length, j = res === -we ? 1 : .35; if (d > .7) add(d * j, mine ? `We had chances worth ${x1(T[t].xg)} goals and scored ${L.length ? num(L.length) : 'none'}.` : `They wasted chances worth ${x1(T[t].xg)} goals and scored ${L.length ? num(L.length) : 'none'}.`, best(t)); if (d < -.7) add(-d * k, mine ? `We made the most of little: ${goals(L.length)} from chances worth ${x1(T[t].xg)}.` : `They needed little: ${goals(L.length)} from chances worth ${x1(T[t].xg)}.`, L[0]);
    if (T[t].xg < .75) add((1.1 - T[t].xg) * j, mine ? `We hardly created anything: ${num(T[t].shots)} shot${T[t].shots === 1 ? '' : 's'}.` : `We gave them next to nothing: ${num(T[t].shots)} shot${T[t].shots === 1 ? '' : 's'} all match.`, S.filter(e => e.team === t).sort((x, y) => y.xg - x.xg)[0]);
  }
  if (gap > 3 && res <= 0) add(gap * .09, `They are the stronger side on paper, by ${Math.round(gap)} points.`); if (gap < -3 && res > 0) add(-gap * .08, 'We are the stronger side and it showed.');
  const red = M.events.find(e => (e.type === 'red' || e.type === 'second') && e.team === us); if (red && res < 0 && !out.some(o => o.t.startsWith('A man short'))) add(.6, `The red card for ${red.who} in minute ${red.min} left us short.`);
  out.sort((x, y) => y.w - x.w); if (!out.length) out.push({ w: 0, t: 'An even match. Small things decided it.', ev: [...G[0], ...G[1]][0] });
  const seen = new Set(), L = out.filter(o => { if (o.ev && seen.has(o.ev) && out.length > 3) return false; o.ev && seen.add(o.ev); return true; }).slice(0, 3); return { res, title: res > 0 ? 'Why we won' : res < 0 ? 'Why we lost' : 'Why it was a draw', L };
}
