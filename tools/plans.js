// node tools/plans.js [matches per pair] : equal squads, neutral pitch, plan against plan; then strength against strength and formations
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { Match } from '../src/sim.js'; import { sheet, makeSquad, PLANS, FORMATIONS } from '../src/data.js';
const C = { name: 'x', form: '4-3-3' }, side = (lv, seed, form, plan) => sheet({ ...C, level: lv, form, plan }, seed, { squad: makeSquad(lv, seed) });
if (!isMainThread) parentPort.on('message', j => { let r = [0, 0, 0, 0, 0]; for (let i = 0; i < j.n; i++) { const f = i % 2, a = side(j.a[0], 900 + i, j.a[1], j.a[2]), b = side(j.b[0], 1900 + i, j.b[1], j.b[2]), m = new Match(f ? b : a, f ? a : b, 7 + i, { neutral: 1 }).play(), s = f ? [m.score[1], m.score[0]] : m.score, X = m.teams.map(T => T.st.xg); r[0] += s[0] > s[1]; r[1] += s[0] === s[1]; r[2] += s[0] < s[1]; r[3] += X[f]; r[4] += X[1 - f]; } parentPort.postMessage({ j, r }); });
else { const n = +process.argv[2] || 40, jobs = [], P = Object.keys(PLANS), F = Object.keys(FORMATIONS);
  for (let i = 0; i < P.length; i++) for (let k = i + 1; k < P.length; k++) jobs.push({ n, a: [12.5, '4-3-3', P[i]], b: [12.5, '4-3-3', P[k]], g: 'plan' });
  for (const d of [1]) jobs.push({ n, a: [12.5 + d, '4-3-3', 'Balanced'], b: [12.5, '4-3-3', 'Balanced'], g: 'strength +' + d });
  for (const f of F) if (f !== '4-3-3') jobs.push({ n, a: [12.5, f, 'Balanced'], b: [12.5, '4-3-3', 'Balanced'], g: 'form' });
  await Promise.all([0, 1].map(() => new Promise(done => { const w = new Worker(new URL(import.meta.url)); const go = () => { const j = jobs.shift(); if (!j) { w.terminate(); done(); } else w.postMessage(j); }; w.on('message', ({ j, r }) => { console.log(j.g.padEnd(12), (j.a[1] + ' ' + j.a[2]).padEnd(20), 'v', (j.b[1] + ' ' + j.b[2]).padEnd(20), r.slice(0, 3).join('-').padEnd(10), 'xG', (r[3] / j.n).toFixed(2), (r[4] / j.n).toFixed(2)); go(); }); go(); }))); }
