// Weather: what the forecast says, what it does to the game and how it looks. No graphics in here.
// kd: how fast the ball slows down (dry .3), touch: more bad first touches, pass: wider passes, xg: harder or easier to score,
// spill: keepers drop more, run: top speed, tire: energy used
export const WX = {
  sun: { n: 'Sunny', sun: 1, hemi: 1, cover: .18, tip: '' },
  cloud: { n: 'Partly cloudy', sun: .86, hemi: 1.05, cover: .5, tip: '' },
  grey: { n: 'Overcast', sun: .3, hemi: 1.5, cover: .95, tip: '' },
  rain: { n: 'Rain', sun: .2, hemi: 1.35, cover: 1, wet: .6, rain: .5, kd: .25, touch: .02, pass: .05, xg: -.04, spill: .14, tip: 'The ball skids, keepers spill more.' },
  storm: { n: 'Heavy rain', sun: .1, hemi: 1.12, cover: 1, wet: 1, rain: 1, kd: .39, touch: .035, pass: .1, xg: -.15, spill: .18, run: .97, tire: 1.12, tip: 'Puddles stop the ball and tire legs.' },
  fog: { n: 'Fog', sun: .12, hemi: 1.4, cover: 1, fog: 1, wet: .25, pass: .06, xg: -.08, far: .9, tip: 'Long passes go astray.' },
  snow: { n: 'Snow', sun: .3, hemi: 1.55, cover: 1, snow: 1, kd: .4, touch: .025, pass: .07, xg: -.1, spill: .08, run: .96, tire: 1.1, tip: 'A slow ball and heavy legs.' },
  wind: { n: 'Windy', sun: .8, hemi: 1.05, cover: .6, gust: 1, pass: .02, far: .6, tip: 'High balls drift away.' },
};
const hash = (...a) => { let h = 2166136261; for (const x of a) { h ^= x | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; } return h >>> 0; }, rnd = h => () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// the 28 days of a season run from August to May; place: the home club, so that every ground has its own weather
export function forecast(season, day, place) {
  const r = rnd(hash(season, day, place, 77)), base = 13.5 + 12.5 * Math.cos((day - 1) / 27 * 5.6), temp = Math.round(base + (r() + r() - 1) * 6), x = r(), w = r(), cold = temp <= 3; let k;
  const L = cold ? [['snow', .34], ['fog', .12], ['grey', .26], ['cloud', .16], ['sun', .12]] : temp < 13 ? [['rain', .22], ['storm', .1], ['fog', .1], ['wind', .12], ['grey', .2], ['cloud', .16], ['sun', .1]] : [['sun', .36], ['cloud', .26], ['wind', .07], ['grey', .08], ['rain', .14], ['storm', .09]];
  let s = 0; for (const [n, p] of L) { s += p; if (x < s) { k = n; break; } } k ||= 'cloud'; return make(k, temp, w, r() * 6.283);
}
export const wxOf = seed => forecast(seed % 97, 1 + seed % 28, seed >>> 9);      // a friendly between two phones: the same weather on both
function make(k, temp, w, dir) { const W = WX[k], wind = Math.round(k === 'wind' ? 11 + w * 6 : k === 'storm' ? 6 + w * 5 : k === 'fog' ? w * 2 : 1 + w * 5), hot = temp >= 29; return { k, temp, wind, dir, kd: W.kd ?? .3, touch: W.touch || 0, pass: W.pass || 0, xg: W.xg || 0, spill: W.spill || 0, far: W.far || 0, run: W.run ?? 1, tire: (W.tire ?? 1) * (hot ? 1.25 : 1), ax: Math.cos(dir) * Math.max(0, wind - 3) * .085, ay: Math.sin(dir) * Math.max(0, wind - 3) * .085 }; }
export const some = (k, temp = 12, w = .5, dir = 1) => make(k, temp, w, dir);
export const words = x => `${WX[x.k].n}, ${x.temp}°`, tip = x => x.temp >= 29 ? 'The heat drains the legs.' : WX[x.k].tip;
