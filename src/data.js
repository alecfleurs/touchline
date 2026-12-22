// Clubs, squads, formations. Everything here is invented.
export const ATTR = {
  pac: 'Pace', sta: 'Stamina', str: 'Strength', hea: 'Heading', pas: 'Passing', vis: 'Vision', tec: 'First touch', dri: 'Dribbling',
  fin: 'Finishing', lon: 'Long shots', cro: 'Crossing', tac: 'Tackling', mar: 'Marking', pos: 'Positioning', dec: 'Decisions', wor: 'Work rate', agg: 'Aggression', gk: 'Goalkeeping',
};
export const KEYS = Object.keys(ATTR);

// Formation slots: [position, depth 0 (back line) to 1 (front line), across 0 (left) to 1 (right)]
const f = s => s.trim().split(/\s+/).map(q => { const [pos, d, y] = q.split(','); return { pos, d: +d, y: +y }; });
export const FORMATIONS = {
  '4-4-2':   f('GK,0,.5 LB,.05,.1 CB,0,.36 CB,0,.64 RB,.05,.9 LM,.55,.1 CM,.42,.38 CM,.42,.62 RM,.55,.9 ST,1,.4 ST,1,.6'),
  '4-3-3':   f('GK,0,.5 LB,.05,.1 CB,0,.36 CB,0,.64 RB,.05,.9 CM,.5,.3 DM,.3,.5 CM,.5,.7 LW,.88,.12 ST,1,.5 RW,.88,.88'),
  '4-2-3-1': f('GK,0,.5 LB,.05,.1 CB,0,.36 CB,0,.64 RB,.05,.9 DM,.32,.37 DM,.32,.63 LW,.72,.12 AM,.7,.5 RW,.72,.88 ST,1,.5'),
  '3-5-2':   f('GK,0,.5 CB,.02,.24 CB,0,.5 CB,.02,.76 LM,.36,.05 CM,.54,.33 DM,.28,.5 CM,.54,.67 RM,.36,.95 ST,1,.4 ST,1,.6'),
  '5-3-2':   f('GK,0,.5 LB,.2,.05 CB,.01,.3 CB,0,.5 CB,.01,.7 RB,.2,.95 CM,.52,.3 DM,.32,.5 CM,.52,.7 ST,1,.4 ST,1,.6'),
  '4-1-4-1': f('GK,0,.5 LB,.05,.1 CB,0,.36 CB,0,.64 RB,.05,.9 DM,.27,.5 LM,.58,.1 CM,.52,.37 CM,.52,.63 RM,.58,.9 ST,1,.5'),
};
export const DUTY = { GK: 0, CB: 0, LB: 1, RB: 1, DM: 0, CM: 1, AM: 2, LM: 1, RM: 1, LW: 2, RW: 2, ST: 2 };
export const DUTIES = ['Defend', 'Support', 'Attack'];

// Tactic switches: key, label, choices
export const TACTICS = [
  ['men', 'Mentality', ['Very defensive', 'Defensive', 'Balanced', 'Attacking', 'All-out']],
  ['pre', 'Pressing', ['Sit off', 'Mid block', 'High press']],
  ['lin', 'Defensive line', ['Deep', 'Normal', 'High']],
  ['tem', 'Tempo', ['Patient', 'Normal', 'Fast']],
  ['wid', 'Width', ['Narrow', 'Normal', 'Wide']],
  ['dir', 'Passing', ['Short', 'Mixed', 'Direct']],
];
export const PLANS = {
  Balanced: { men: 2, pre: 1, lin: 1, tem: 1, wid: 1, dir: 1 },
  Possession: { men: 3, pre: 1, lin: 2, tem: 0, wid: 2, dir: 0 },
  Counter: { men: 2, pre: 0, lin: 0, tem: 2, wid: 1, dir: 2 },
  'High press': { men: 3, pre: 2, lin: 2, tem: 2, wid: 1, dir: 1 },
  'Low block': { men: 1, pre: 0, lin: 0, tem: 1, wid: 1, dir: 1 },
};

// How well a player used to one position fills another
const near = { LB: 'RB LM CB', RB: 'LB RM CB', CB: 'DM LB RB', DM: 'CM CB', CM: 'DM AM LM RM', AM: 'CM ST LW RW', LM: 'LW RM LB CM', RM: 'RW LM RB CM', LW: 'LM RW ST AM', RW: 'RM LW ST AM', ST: 'AM LW RW', GK: '' };
const twin = { LM: 'LW', LW: 'LM', RM: 'RW', RW: 'RM' };
export const fit = (p, pos) => p.pos === pos ? 1 : (p.pos === 'GK') !== (pos === 'GK') ? .3 : twin[p.pos] === pos ? .98 : near[p.pos].split(' ').includes(pos) ? .92 : .82;
const WEIGHT = {
  GK: { gk: 8, pos: 2, pas: 1, dec: 1 }, CB: { tac: 3, mar: 3, pos: 3, hea: 2, str: 2, pac: 1.5, dec: 1, pas: 1 },
  LB: { pac: 2, tac: 2, mar: 2, pos: 2, cro: 1.5, sta: 1.5, pas: 1, wor: 1 }, DM: { tac: 3, pos: 2.5, pas: 2, mar: 1.5, dec: 1.5, sta: 1, wor: 1, str: 1 },
  CM: { pas: 3, vis: 2, tec: 2, dec: 2, sta: 1.5, tac: 1, wor: 1, lon: .5 }, AM: { pas: 2, vis: 2.5, tec: 2.5, dri: 2, fin: 1.5, lon: 1, dec: 1.5 },
  LM: { pac: 2, cro: 2, dri: 2, tec: 1.5, pas: 1.5, sta: 1.5, wor: 1 }, LW: { pac: 2.5, dri: 2.5, tec: 1.5, cro: 1.5, fin: 1.5, pas: 1 },
  ST: { fin: 4, pac: 2, tec: 1.5, hea: 1.5, str: 1, dri: 1, dec: 1.5 },
};
WEIGHT.RB = WEIGHT.LB; WEIGHT.RM = WEIGHT.LM; WEIGHT.RW = WEIGHT.LW;
// 1-20 rating of a player in a position
export function rate(p, pos = p.pos) { let s = 0, n = 0; for (const [k, w] of Object.entries(WEIGHT[pos])) { s += p.a[k] * w; n += w; } return s / n * fit(p, pos); }

export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const SUR = 'Veladić Oskarin Terzović Halvard Mirelli Quandt Brešnik Tolvaj Abeyo Castrel Drumond Ekström Falvey Gorecki Hultman Ibarrel Jelavac Kestner Lomidze Marchetto Nwari Olmedal Pavlinac Rosmer Strand Tavenier Ulmanis Vantongel Wexley Yarrow Zubovac Adomaki Bellweg Corvane Dragutin Esteral Fenwright Grabar Hjelm Isakov Jorvik Kranjević Lundell Montero Nadaré Orlić Pellgrin Quill Radovac Sembaye Tresk Ustinov Vukmanac Willard Xhaka-Lund Yelland Zorn Amberly Bassong Cedrun Dovlat Elgaard Fossati Gligorin Harrow Ivkanec Jansky Kovelj Lazenby Mbarro Nestor Obrecht Petrak Rimac Sorvane Tiberg Urosev Vesper Wolde Zelenko Anselmi Brandvik Coric Dunmore Ervine Farkaš Galvão Hoshide Illarra Joubert Kallon Lesjak Moravec Norling Okpaku Prodan Rensing Savela Thorne Umarov Vidmarin'.split(' ').filter(n => n !== 'Xhaka-Lund');
const INI = 'ABDEFGIJKLMNOPRSTV';
const SQUAD = 'GK GK LB LB CB CB CB CB RB RB DM DM CM CM CM AM LM LW RM RW ST ST ST'.split(' ');
export const CLUBS = [
  { id: 'kites', name: 'Kites', shirt: '#ff5a3c', alt: '#ffffff', level: 12.5, form: '4-3-3', plan: 'Balanced' },
  { id: 'storks', name: 'Storks', shirt: '#ffffff', alt: '#8a1c2b', level: 11.2, form: '5-3-2', plan: 'Low block' },
  { id: 'otters', name: 'Otters', shirt: '#19b5c9', alt: '#ffffff', level: 11.6, form: '4-4-2', plan: 'Counter' },
  { id: 'herons', name: 'Herons', shirt: '#c2185b', alt: '#ffffff', level: 12, form: '4-2-3-1', plan: 'High press' },
  { id: 'owls', name: 'Owls', shirt: '#ffd23f', alt: '#2b2350', level: 12.5, form: '4-1-4-1', plan: 'Possession' },
  { id: 'anvils', name: 'Anvils', shirt: '#1b1b22', alt: '#ffd23f', level: 12.9, form: '4-4-2', plan: 'Counter' },
  { id: 'lynxes', name: 'Lynxes', shirt: '#7a3cff', alt: '#ffffff', level: 13.3, form: '4-3-3', plan: 'High press' },
  { id: 'comets', name: 'Comets', shirt: '#2f6bff', alt: '#ffffff', level: 13.8, form: '3-5-2', plan: 'Possession' },
];
export function makeSquad(level, seed, names = SUR) {
  const r = rng(seed), g = () => (r() + r() + r() - 1.5) * 1.35, pool = [...names], count = {};
  return SQUAD.map((pos, i) => {
    const nth = count[pos] = (count[pos] || 0) + 1, lv = level + 1.1 - (nth > ({ CB: 2, CM: 2, DM: 1, ST: 2 }[pos] || 1) ? 1.4 : 0) + g() * .8, a = {}, w = WEIGHT[pos];
    for (const k of KEYS) { const base = w[k] ? lv + Math.min(1.5, (w[k] - 1.5) * .5) : k === 'gk' ? 2 : pos === 'GK' ? 7 : k === 'agg' || k === 'sta' || k === 'wor' || k === 'str' || k === 'pac' ? lv - .8 : lv - 3.5; a[k] = Math.max(1, Math.min(20, Math.round(base + g() * 2))); }
    if (pos === 'GK') { a.pac = Math.min(a.pac + 3, 13); a.sta = 14; }
    return { id: seed * 100 + i, name: INI[r() * INI.length | 0] + '. ' + pool.splice(r() * pool.length | 0, 1)[0], pos, age: 18 + (r() + r()) * 8.5 | 0, a };
  });
}
// Best eleven and seven on the bench for a formation
export function pick(squad, form) {
  const slots = FORMATIONS[form], left = [...squad], xi = [];
  const order = slots.map((s, i) => i).sort((a, b) => squad.filter(p => fit(p, slots[a].pos) >= .98).length - squad.filter(p => fit(p, slots[b].pos) >= .98).length);
  for (const i of order) { left.sort((a, b) => rate(b, slots[i].pos) - rate(a, slots[i].pos)); xi[i] = left.shift(); }
  const bench = []; const take = fn => { const c = left.filter(fn).sort((a, b) => rate(b) - rate(a))[0]; if (c) bench.push(left.splice(left.indexOf(c), 1)[0]); };
  take(p => p.pos === 'GK'); take(p => p.pos === 'CB'); take(p => 'LB RB'.includes(p.pos)); take(p => 'DM CM'.includes(p.pos)); take(p => 'LM RM LW RW AM'.includes(p.pos)); take(p => p.pos === 'ST'); take(p => p.pos !== 'GK');
  return { xi, bench };
}
export function sheet(club, seed, over = {}) {
  const form = over.form || club.form, squad = over.squad || makeSquad(club.level, seed), { xi, bench } = pick(squad, form);
  return { name: club.name, form, xi, bench, duty: FORMATIONS[form].map(s => DUTY[s.pos]), tac: { ...PLANS[over.plan || club.plan] }, ...over.set };
}
