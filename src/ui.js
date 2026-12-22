import { ATTR, FORMATIONS, DUTY, DUTIES, TACTICS, PLANS, CLUBS, makeSquad, pick, rate, fit } from './data.js';
import { Match } from './sim.js';
import { View } from './view.js';
import { VERSION } from './version.js';
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), body = document.body;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])), ink = h => { const [r, g, b] = rgb(h); return r * .3 + g * .59 + b * .11 > 135 ? '#10231a' : '#ffffff'; };
const kit = c => ({ c, k: ink(c) }), GKS = ['#b8f04a', '#ff8ad0', '#ffb000', '#8d8d99'];
const club = id => CLUBS.find(c => c.id === id), squads = {}; const squad = id => squads[id] ??= makeSquad(club(id).level, 41 + CLUBS.indexOf(club(id)) * 7);

// ---- what the manager has decided, kept between visits -------------------------------------------------
let S = { club: 'kites', opp: 'otters', seen: 0, team: {}, log: [] };
try { const o = JSON.parse(localStorage.getItem('touchline') || '{}'); if (club(o.club)) S = { ...S, ...o }; } catch {}
const save = () => { try { localStorage.setItem('touchline', JSON.stringify(S)); } catch {} };
function team(id = S.club) {   // lineup by player id; repaired if anything is missing
  let T = S.team[id]; const sq = squad(id), ok = T && FORMATIONS[T.form] && new Set([...T.xi, ...T.bench]).size === 18 && [...T.xi, ...T.bench].every(i => sq.some(p => p.id === i));
  if (!ok) { const c = club(id), k = pick(sq, c.form); T = S.team[id] = { form: c.form, xi: k.xi.map(p => p.id), bench: k.bench.map(p => p.id), duty: FORMATIONS[c.form].map(s => DUTY[s.pos]), tac: { ...PLANS[c.plan] } }; } return T;
}
const P = (id, i) => squad(id).find(p => p.id === i);
let tab = 'team', sel = null, G = null;

// ---- the desk: lineup board, tactics, stats. Same screen before and during a match ------------------------
const LINES = `<svg viewBox="0 0 68 72" preserveAspectRatio="none" fill="none" stroke="#ffffff80" stroke-width=".35"><path d="M13.8 72V55.5h40.4V72M24.8 72v-5.5h18.4V72M0 10h68"/><circle cx="34" cy="10" r="9.15"/></svg>`;
const men = () => G ? G.m.side(0).map(q => ({ q, p: q.p, slot: q.slot, no: q.no })) : team().xi.map((i, slot) => ({ p: P(S.club, i), slot, no: slot + 1 }));
const bench = () => G ? G.m.teams[0].bench : team().bench.map(i => P(S.club, i));
const form = () => G ? G.m.teams[0].form : team().form, tac = () => G ? { ...G.m.teams[0].tac } : team().tac, duty = () => G ? G.m.teams[0].duty : team().duty;
const surname = p => p.name.slice(3);
function board() {
  const F = FORMATIONS[form()], K = G ? G.kits[0] : kit(club(S.club).shirt); let h = LINES;
  for (const { q, p, slot, no } of men()) { const s = F[slot], v = Math.round(rate(p, s.pos) * 10) / 10, e = q ? q.en : 1, pend = q && G.m.teams[0].pend.find(x => x.out === q), C = s.pos === 'GK' ? kit(GKS[0]) : K;
    h += `<button class="tok ${sel?.id === p.id ? 'on' : ''} ${pend ? 'gone' : ''}" data-p="${p.id}" style="left:${10 + s.y * 80}%;top:${s.pos === 'GK' ? 92 : 77 - s.d * 63}%;--c:${C.c};--k:${C.k}"><i>${no}</i><span>${esc(surname(p))}</span><em class="${fit(p, s.pos) < .9 ? 'bad' : ''}">${s.pos} ${v.toFixed(1)}</em>${q ? `<div class="en"><b class="${e < .62 ? 'low' : ''}" style="width:${e * 100}%"></b></div>` : ''}</button>`; }
  $('board').innerHTML = h;
}
const seg = (key, opts, v) => `<div class="seg">${opts.map((o, i) => `<button data-${key}="${i}" aria-pressed="${i === v}">${o}</button>`).join('')}</div>`;
const NOTE = {
  men: ['Everyone behind the ball.', 'Safety first, fewer men forward.', 'Even risk both ways.', 'More runners, more space behind you.', 'Everything forward. Expect to be countered.'],
  pre: ['Wait in your own third. Saves legs.', 'Engage around halfway.', 'Hunt the ball everywhere. Tires players.'],
  lin: ['Hard to run behind, room in front of you.', 'Standard height.', 'Squeezes the pitch, open to balls over the top.'],
  tem: ['Hold the ball and wait for an opening.', 'Normal rhythm.', 'Move it on quickly. More mistakes.'],
  wid: ['Crowd the middle.', 'Normal spacing.', 'Stretch them and cross more.'],
  dir: ['To feet, build from the back.', 'Whatever is on.', 'Long and early towards the forwards.'],
};
function panel() {
  let h = ''; const t = tac(), F = FORMATIONS[form()];
  if (tab === 'team') {
    if (sel) { const on = men().find(m => m.p.id === sel.id), pos = on ? F[on.slot].pos : sel.pos, hide = sel.pos === 'GK' ? 'tac mar cro fin lon dri hea' : 'gk';
      h += `<div class="card"><header><h2 style="margin:0">${esc(sel.name)}</h2><button data-x>Close</button></header><p>${sel.pos}, age ${sel.age}. ${on ? 'Tap another player to swap places.' : 'Tap a player on the pitch to bring him in.'}</p>${on && on.slot ? `<div class="row"><b>Duty</b>${seg('duty', DUTIES, duty()[on.slot])}</div>` : ''}<div class="at">${Object.keys(ATTR).filter(k => !hide.includes(k)).map(k => `<div class="${sel.a[k] >= 15 ? 'hi' : sel.a[k] <= 8 ? 'lo' : ''}">${ATTR[k]}<b>${sel.a[k]}</b></div>`).join('')}</div></div>`; }
    else h += `<p>Tap a player for his details, then tap another to swap them.</p>`;
    if (G) { const T = G.m.teams[0]; h += `<p><b>${5 - T.subs - T.pend.length} substitutions left.</b> ${T.pend.map(x => `${esc(surname(x.p))} for ${esc(surname(x.out.p))} at the next stoppage.`).join(' ')}</p><div class="row"><b>Assistant makes substitutions</b>${seg('auto', ['Off', 'On'], +!!G.m.opt.auto)}</div>`; }
    h += `<h3>Bench</h3><div class="list">${bench().map((p, i) => `<button data-b="${p.id}" class="${sel?.id === p.id ? 'on' : ''}" ${G && G.m.teams[0].pend.some(x => x.p === p) ? 'disabled' : ''}><span class="num">${p.pos}</span><span>${esc(p.name)}</span><small>age ${p.age}</small><span class="num">${rate(p).toFixed(1)}</span></button>`).join('')}</div>`;
    if (!G) { const out = squad(S.club).filter(p => !team().xi.includes(p.id) && !team().bench.includes(p.id)); h += `<h3>Not in the squad</h3><div class="list">${out.map(p => `<button data-b="${p.id}" class="${sel?.id === p.id ? 'on' : ''}"><span class="num">${p.pos}</span><span>${esc(p.name)}</span><small>age ${p.age}</small><span class="num">${rate(p).toFixed(1)}</span></button>`).join('')}</div>`; }
  }
  if (tab === 'tactics') {
    h += `<h3 style="margin-top:0">Formation</h3><div class="chips">${Object.keys(FORMATIONS).map(f => `<button data-form="${f}" aria-pressed="${f === form()}">${f}</button>`).join('')}</div><h3>Ready-made plans</h3><div class="chips">${Object.entries(PLANS).map(([n, p]) => `<button data-plan="${n}" aria-pressed="${TACTICS.every(([k]) => p[k] === t[k])}">${n}</button>`).join('')}</div>`;
    for (const [k, l, o] of TACTICS) h += `<div class="row"><b>${l}</b>${seg('tac="' + k + '" data-v', o, t[k])}<small>${NOTE[k][t[k]]}</small></div>`;
  }
  if (tab === 'stats' && G) h += stats();
  if (tab === 'report' && G) h += ratings();
  $('panel').innerHTML = h;
}
function stats() {
  const [a, b] = G.now.st, K = G.kits, pc = (x, y) => y ? Math.round(x / y * 100) : 0, po = pc(a.poss, a.poss + b.poss), rows = [['Possession %', po, 100 - po], ['Shots', a.shots, b.shots], ['On target', a.on, b.on], ['Expected goals', a.xg.toFixed(2), b.xg.toFixed(2)], ['Passes', a.pass, b.pass], ['Pass accuracy %', pc(a.passOk, a.pass), pc(b.passOk, b.pass)], ['Tackles won', a.tackles, b.tackles], ['Dribbles', a.dribbles, b.dribbles], ['Crosses', a.cross, b.cross], ['Corners', a.corners, b.corners], ['Offsides', a.offside, b.offside], ['Fouls', a.fouls, b.fouls], ['Yellow cards', a.yellow, b.yellow], ['Red cards', a.red, b.red]];
  return `<h2>${G.names.map(esc).join(' v ')}</h2><div class="st">${rows.map(([l, x, y]) => `<b>${x}</b><span>${l}</span><b>${y}</b><i><u style="--a:${K[0].c};flex:${+x || .02}"></u><u style="--a:${K[1].c};flex:${+y || .02}"></u></i>`).join('')}</div>${feed()}`;
}
const feed = () => { const e = G.shown.filter(e => 'goal yellow red second sub pen'.includes(e.type)); return e.length ? `<h3>Match events</h3><div class="ev">${e.map(e => `<b>${e.min}'</b><span>${text(e, 1)}</span>`).join('')}</div>` : ''; };
function ratings() {
  const M = G.m, tb = t => { const L = [...M.players.filter(q => q.team === t), ...M.teams[t].used]; return `<h3>${esc(G.names[t])}</h3><table><tr><th>Player</th><th>Rating</th><th>Goals</th><th>Passes</th><th>Won</th><th>km</th></tr>${L.map(q => `<tr><td>${esc(q.name)} <small>${q.pos}</small></td><td><b>${M.rate(q).toFixed(1)}</b></td><td>${q.s.goals || ''}${q.s.assists ? ` +${q.s.assists}a` : ''}</td><td>${q.s.passOk}/${q.s.pass}</td><td>${q.s.tackles + q.s.inter}</td><td>${(q.s.dist / 1000).toFixed(1)}</td></tr>`).join('')}</table>`; };
  return tb(0) + tb(1);
}
function desk() {
  const T = [['team', 'Team'], ['tactics', 'Tactics'], ...(G ? [['stats', 'Stats']] : []), ...(G?.done ? [['report', 'Ratings']] : [])]; if (!T.some(t => t[0] === tab)) tab = 'team';
  $('tabs').innerHTML = T.map(([k, l]) => `<button data-tab="${k}" role="tab" aria-selected="${k === tab}">${l}</button>`).join('');
  $('board').hidden = tab === 'stats' || tab === 'report'; board(); panel();
  $('foot').innerHTML = !G ? `<button class="flag" data-go="kick">Kick off</button>` : G.done ? `<button class="plain" data-go="again">Rematch</button><button class="flag" data-go="home">New match</button>` : `<button class="plain" data-go="skip">Skip to the end</button><button class="flag" data-go="back">${G.ht ? 'Start second half' : 'Back to the match'}</button>`;
}
function pre() {
  const c = club(S.club), o = club(S.opp), b = (e, c, l) => { e.style.cssText = `--c:${c.shirt};--k:${ink(c.shirt)}`; e.innerHTML = `${c.name}<small>${l}</small>`; }; b($('club'), c, 'Your club, tap to change'); b($('opp'), o, 'Opponent, tap to change');
  const d = o.level - c.level, k = pick(squad(o.id), o.form).xi.sort((a, b) => rate(b) - rate(a))[0], W = S.log.filter(r => r.c === S.club);
  $('scout').innerHTML = `${o.name} play ${o.form}, ${({ Balanced: 'without a fixed style', Possession: 'keeping the ball', Counter: 'on the counter-attack', 'High press': 'with a high press', 'Low block': 'deep and compact' })[o.plan]}. They are ${d > 1.2 ? 'clearly stronger than you' : d > .35 ? 'a little stronger' : d > -.35 ? 'about your level' : d > -1.2 ? 'a little weaker' : 'clearly weaker'}. Watch ${esc(k.name)} (${k.pos}).${W.length ? ` Your record with ${c.name}: ${[1, 0, -1].map(s => W.filter(r => Math.sign(r.s[0] - r.s[1]) === s).length).join('-')} (won-drawn-lost).` : ''}`;
}

// ---- orders --------------------------------------------------------------------------------------------
function swap(a, b) {   // a, b: players (one of them on the pitch)
  if (G) { const M = G.m, on = p => M.side(0).find(q => q.p === p); let x = on(a), y = on(b); if (x && y) { if (x.gk || y.gk) return say('Your keeper stays in goal.'); M.swap(x, y); } else { if (!x) { [x, y] = [y, x]; [a, b] = [b, a]; } if (!x) return; if (x.gk !== (b.pos === 'GK')) return say('A keeper can only replace a keeper.'); if (!M.sub(0, x, b)) say('No substitutions left.'); } return; }
  const T = team(), all = [T.xi, T.bench], f = p => { for (const L of all) { const i = L.indexOf(p.id); if (i >= 0) return [L, i]; } }; const A = f(a), B = f(b);
  const gkSlot = q => q && q[0] === T.xi && q[1] === 0; if (gkSlot(A) && b.pos !== 'GK' || gkSlot(B) && a.pos !== 'GK' || a.pos === 'GK' && B?.[0] === T.xi && B[1] || b.pos === 'GK' && A?.[0] === T.xi && A[1]) return say('Only a keeper goes in goal, and he stays there.');
  if (A) A[0][A[1]] = b.id; if (B) B[0][B[1]] = a.id; save();
}
let sayT; function say(s) { let e = $('toast'); if (!e) { e = document.createElement('p'); e.id = 'toast'; e.style.cssText = 'position:fixed;left:12px;right:12px;bottom:90px;margin:auto;max-width:420px;background:#e8381b;color:#fff;padding:10px 14px;border-radius:8px;z-index:9;text-align:center'; e.setAttribute('role', 'status'); body.append(e); } e.textContent = s; e.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => e.hidden = true, 2600); }
function tapPlayer(p) { if (!sel || sel.id === p.id) sel = sel ? null : p; else { swap(sel, p); sel = null; } desk(); }
$('desk').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, T = G ? null : team(), y = scrollY;
  if (d.p || d.b) return tapPlayer(squad(S.club).find(p => p.id === +(d.p || d.b)));
  if ('x' in d) sel = null; if (d.tab) { tab = d.tab; sel = null; }
  if (d.duty) { const m = men().find(m => m.p.id === sel.id); duty()[m.slot] = +d.duty; }
  if (d.auto) G.m.opt.auto = !!+d.auto;
  if (d.tac) { if (G) G.m.setTactics(0, { [d.tac]: +d.v }); else T.tac[d.tac] = +d.v; }
  if (d.plan) { if (G) G.m.setTactics(0, PLANS[d.plan]); else T.tac = { ...PLANS[d.plan] }; }
  if (d.form) { if (G) G.m.setForm(0, d.form); else { const pool = T.xi.map(i => P(S.club, i)), F = FORMATIONS[d.form], xi = [pool.shift()], left = F.map((_, i) => i).slice(1); while (left.length) { let best = null; for (const i of left) for (const p of pool) { const v = fit(p, F[i].pos) * 30 + rate(p, F[i].pos); if (!best || v > best.v) best = { v, i, p }; } xi[best.i] = best.p; left.splice(left.indexOf(best.i), 1); pool.splice(pool.indexOf(best.p), 1); } T.form = d.form; T.xi = xi.map(p => p.id); T.duty = F.map(s => DUTY[s.pos]); } }
  if (!G) save(); desk(); if (!d.tab) scrollTo(0, y);
};
$('foot').onclick = e => { const g = e.target.closest('button')?.dataset.go; if (g === 'kick' || g === 'again') kick(); if (g === 'home') { G = null; tab = 'team'; sel = null; show(); } if (g === 'back') resume(); if (g === 'skip') skip(); };
function choose(which) {
  $('dlgbody').innerHTML = `<h2>${which === 'club' ? 'Your club' : 'Opponent'}</h2><div class="list">${CLUBS.filter(c => which === 'club' || c.id !== S.club).map(c => `<button data-c="${c.id}"><span class="sw" style="--c:${c.shirt}"></span><span>${c.name} <small>${c.form}, ${c.plan.toLowerCase()}</small></span><span class="num">${c.level.toFixed(1)}</span></button>`).join('')}</div><p style="margin:10px 0 0"><small>The number is the club's average level out of 20.</small></p>`;
  $('dlg').showModal(); $('dlgbody').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; if (which === 'club') { if (c === S.opp) S.opp = S.club; S.club = c; } else S.opp = c; sel = null; save(); $('dlg').close(); show(); };
}
$('club').onclick = () => choose('club'); $('opp').onclick = () => choose('opp');
function help() { $('dlgbody').innerHTML = `<h2>How it works</h2><p>Choose a club, set the lineup and tactics, then kick off. You attack up the screen.</p><p><b>Highlights</b> runs quickly between chances and slows down for them. <b>4×</b> and <b>10×</b> show the whole match.</p><p><b>Manage</b> pauses the game for substitutions, formation and tactics. Substitutions happen at the next stoppage. Yellow bars under the players show energy; tired players slow down and make mistakes.</p><p>A red position label means a player is out of position and plays worse there.</p><p>Every pass, tackle and shot is worked out from where the 22 players stand and how good they are. There is no script.</p><p><small>Version ${VERSION}. Idea by Aleksandar Cvetković. Built together by him and Claude (Anthropic). All clubs and players are invented.</small></p><button class="flag" id="ok">Got it</button>`; $('dlg').showModal(); $('dlgbody').onclick = e => { if (e.target.id === 'ok') $('dlg').close(); }; }
$('help').onclick = help; $('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };

// ---- the match on screen. The engine runs up to 25 seconds ahead, so highlights can slow down in time -----------
const view = new View($('cv')), SPEEDS = [['Highlights', 0], ['4×', 4], ['10×', 10]], AHEAD = 250;
function kick() {
  const T = team(), o = club(S.opp), c = club(S.club), ok = pick(squad(o.id), o.form), g = i => P(S.club, i);
  const home = { name: c.name, form: T.form, xi: T.xi.map(g), bench: T.bench.map(g), duty: T.duty, tac: T.tac, human: 1 }, away = { name: o.name, form: o.form, xi: ok.xi, bench: ok.bench, duty: FORMATIONS[o.form].map(s => DUTY[s.pos]), tac: PLANS[o.plan] };
  const m = new Match(home, away, Math.random() * 1e9 | 0), oc = far(c.shirt, o.shirt) < 150 ? o.alt : o.shirt, kits = [kit(c.shirt), kit(oc)], gk = GKS.filter(x => far(x, c.shirt) > 120 && far(x, oc) > 120); kits[0].gk = kit(gk[0]); kits[1].gk = kit(gk[1] || GKS[3]);
  m.players.forEach(q => q.no = q.slot + 1); G = { m, kits, names: [c.name, o.name], F: [], base: 0, at: 0, seen: 0, shown: [], sp: G?.sp ?? 0, run: true, ht: 0, done: 0, marks: [], hold: 0, line: 0 };
  $('n0').textContent = c.name; $('n1').textContent = o.name; [0, 1].forEach(i => $('n' + i).style.cssText = `background:${kits[i].c};color:${kits[i].k}`); record(); G.now = G.F[0]; view.trail = []; sel = null; tab = 'team'; whistle(); show();
  body.classList.add('play'); scrollTo(0, 0); view.size();
}
function record() {
  const m = G.m, p = new Float32Array(47); let off = 0; m.players.forEach((q, i) => { p[i * 2] = q.x; p[i * 2 + 1] = q.y; if (q.off) off |= 1 << i; q.no ??= 11 + m.teams[q.team].subs + (q.team ? 0 : 0); }); p[44] = m.ball.x; p[45] = m.ball.y; p[46] = m.ball.z;
  if (!G.pl || G.pl.some((q, i) => q !== m.players[i])) G.pl = [...m.players];
  const f = { p, off, pl: G.pl, half: m.half, stop: m.stop > 0, own: m.owner ? m.players.indexOf(m.owner) : -1, min: m.minute(), n: m.events.length, score: m.score }; f.score = [...m.score]; if (G.F.length % 20 === 0 || m.over || !G.st) G.st = m.teams.map(T => ({ ...T.st })); f.st = G.st; G.F.push(f);
}
function produce(n) { const m = G.m; while (n-- > 0 && !m.over && !G.wait) { const k = m.events.length; m.step(); record(); for (const e of m.events.slice(k)) { e.at = G.base + G.F.length - 1; if ('shot pen red second'.includes(e.type)) G.marks.push(e.at); if (e.type === 'half') G.wait = 1; } } }
const NEAR = xg => xg > .3 ? 'A big chance' : 'He tries his luck';
function text(e, short) {
  const T = G.names[e.team], w = esc(e.who || ''), how = e.mode === 'pen' ? ' from the penalty spot' : e.mode === 'free' ? ' from a free kick' : e.head ? ' with a header' : '';
  switch (e.type) {
    case 'goal': return short ? `Goal, ${T}: ${w}${how} (${e.score.join(' : ')})` : `Goal for ${T}! ${w} scores${how}.${e.assist ? ` ${esc(e.assist)} with the pass.` : ''}`;
    case 'shot': return { goal: '', save: `${w} (${T}) shoots${how}, and the keeper saves.`, block: `${w} (${T}) has a shot blocked.`, wide: `${NEAR(e.xg)}, but ${w} (${T}) misses the target.`, post: `${w} (${T}) hits the post!` }[e.res];
    case 'yellow': return `Yellow card: ${w} (${T}).`; case 'red': return `Red card: ${w} (${T}) is sent off.`; case 'second': return `Second yellow. ${w} (${T}) is off.`;
    case 'pen': return `Penalty to ${T}.`; case 'offside': return `${w} (${T}) is offside.`; case 'sub': return `${T}: ${esc(e.on)} comes on for ${esc(e.out)}.`; case 'half': return 'Half-time.'; case 'full': return 'Full time.';
  } return '';
}
function event(e) {
  G.shown.push(e); const s = text(e), L = $('line'); if (s) { L.innerHTML = s; L.className = e.type === 'goal' ? 'goal' : ''; G.line = performance.now() + (e.type === 'goal' ? 4200 : 2600); }
  if (e.type === 'goal') { roar(e.team ? .25 : .6); G.hold = 1.6; } if (e.type === 'shot' && e.res !== 'goal') roar(.15); if ('half full pen red second'.includes(e.type)) whistle();
  if (e.type === 'half') { G.run = false; G.ht = 1; setTimeout(() => { if (G?.ht) openDesk('stats'); }, 900); }
  if (e.type === 'full') { G.run = false; finish(); setTimeout(() => { if (G?.done) openDesk('stats'); }, 1200); }
}
function finish() { if (G.done) return; G.done = 1; S.log.push({ c: S.club, o: S.opp, s: [...G.m.score] }); S.log = S.log.slice(-200); save(); }
let last = 0; function loop(ts) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (ts - last) / 1000); last = ts; if (!G || !body.classList.contains('play')) return;
  if (G.run) {
    if (G.hold > 0) G.hold -= dt; else {
      const end = G.base + G.F.length - 1, room = end - G.at; if (room < AHEAD) produce(Math.min(AHEAD - room, G.sp ? 90 : 160));
      let v = G.sp; const cur = G.F[Math.min(G.F.length - 1, G.at - G.base | 0)]; if (!v) { while (G.marks.length && G.marks[0] + 35 < G.at) G.marks.shift(); const d = (G.marks[0] ?? 1e9) - G.at; v = d < 85 ? 2.4 : d < 125 ? 12 : 60; } else if (cur.stop && !(G.marks[0] - G.at < 40)) v *= 3.5;
      G.at = Math.min(G.at + v * dt * 10, G.base + G.F.length - 1); G.v = v;
    }
    while (G.seen < G.m.events.length && G.m.events[G.seen].at <= G.at + .001) event(G.m.events[G.seen++]);
    if (G.at - G.base > 600) { G.F.splice(0, 300); G.base += 300; }
  }
  const i = Math.min(G.F.length - 1, G.at - G.base | 0), A = G.F[i], B = G.F[Math.min(i + 1, G.F.length - 1)]; G.now = A; $('sc').textContent = A.score.join(' : '); $('clock').textContent = A.min + "'"; if (G.line && ts > G.line) { $('line').textContent = ''; G.line = 0; }
  view.draw(A, B, G.at - G.base - i, G.kits);
}
requestAnimationFrame(loop);
function openDesk(t) { G.run = false; tab = t; sel = null; body.classList.remove('play'); body.classList.add('desk'); desk(); scrollTo(0, 0); }
function resume() { if (!G || G.done) return; if (G.ht) { G.ht = 0; G.wait = 0; whistle(); } body.classList.remove('desk'); body.classList.add('play'); G.run = true; bar(); scrollTo(0, 0); view.size(); }
function skip() {
  const b = $('foot').querySelector('[data-go=skip]'); if (b) { b.textContent = 'Playing…'; b.disabled = true; } G.m.opt.auto = true; G.ht = 0; G.wait = 0; const g = G;
  const go = () => { if (G !== g) return; const t0 = performance.now(); while (!g.m.over && performance.now() - t0 < 40) g.m.step(); if (!g.m.over) { if (b) b.textContent = `Playing… ${g.m.minute()}'`; return setTimeout(go); } g.F = []; g.base = 0; g.at = 0; g.st = null; record(); while (g.seen < g.m.events.length) g.shown.push(g.m.events[g.seen++]); g.now = g.F[0]; $('sc').textContent = g.now.score.join(' : '); $('clock').textContent = 'FT'; finish(); openDesk('stats'); }; go();
}
function bar() { $('speed').innerHTML = SPEEDS.map(([l, v]) => `<button data-v="${v}" aria-pressed="${G && v === G.sp}">${l}</button>`).join(''); $('pause').textContent = G?.run ? 'Pause' : 'Play'; }
$('speed').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v !== undefined) { G.sp = +v; bar(); } };
$('pause').onclick = () => { if (G.ht || G.done) return; G.run = !G.run; bar(); }; $('manage').onclick = () => openDesk(G.done ? 'stats' : 'team');
document.addEventListener('visibilitychange', () => { if (document.hidden && G && G.run) { G.run = false; bar(); } });
function show() { $('pre').hidden = !!G; $('live').hidden = !G; body.className = ''; if (!G) pre(); bar(); desk(); }

// ---- a whistle and a crowd ------------------------------------------------------------------------------
let ac; const audio = () => { try { ac ??= new AudioContext(); ac.resume(); return ac; } catch {} };
function whistle() { const a = audio(); if (!a) return; for (const [t, d] of [[0, .12], [.17, .35]]) { const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain(), T = a.currentTime + t; o.type = 'square'; o.frequency.value = 2350; l.frequency.value = 38; lg.gain.value = 160; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(.025, T); g.gain.linearRampToValueAtTime(0, T + d); o.connect(g).connect(a.destination); o.start(T); l.start(T); o.stop(T + d); l.stop(T + d); } }
let nb; function roar(v) { const a = audio(); if (!a) return; if (!nb) { nb = a.createBuffer(1, a.sampleRate * 3, a.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = nb; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + (v > .2 ? 3 : 1.2)); s.connect(f).connect(g).connect(a.destination); s.start(); s.stop(t + 3); }

show(); if (!S.seen) { S.seen = 1; save(); help(); }
window.__t = { get G() { return G; }, S, skip };
if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
