// Small shared parts without any 3D: texts, kits, club badges, short messages.
export const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])), ink = h => { const [r, g, b] = rgb(h); return r * .3 + g * .59 + b * .11 > 135 ? '#10231a' : '#ffffff'; };
const GKS = ['#b8f04a', '#ff8ad0', '#ffb000', '#46d6c0'];
export const kitOf = c => ({ shirt: c.c1, second: c.c2, shorts: c.sh || c.c2, pat: c.pat || '' });
export function kitsFor(a, b) {   // the visitors change shirts when the colours are too close; keepers stand out
  const A = kitOf(a); let B = kitOf(b); if (far(A.shirt, B.shirt) < 140) { B = { shirt: B.second, second: B.shirt, shorts: B.shirt, pat: B.pat }; if (far(A.shirt, B.shirt) < 140) B = { shirt: far(A.shirt, '#ffffff') > 200 ? '#ffffff' : '#1f2a5a', second: '#ffd23f', shorts: '#ffd23f', pat: '' }; }
  const g = GKS.filter(x => far(x, A.shirt) > 120 && far(x, B.shirt) > 120); A.gk = g[0] || GKS[0]; B.gk = g[1] || GKS[3]; for (const K of [A, B]) { K.c = K.shirt; K.k = ink(K.shirt); K.gk2 = { c: K.gk, k: ink(K.gk) }; } return [A, B];
}
const SHAPE = ['M4 4h40v24c0 10-10 14-20 18C14 42 4 38 4 28z', 'M24 2a22 22 0 1 1 0 44 22 22 0 0 1 0-44z', 'M24 2l19 11v22L24 46 5 35V13z', 'M24 2l22 22-22 22L2 24z', 'M6 6c8 2 12 0 18-4 6 4 10 6 18 4 2 18 0 32-18 40C6 38 4 24 6 6z'];
const SIGN = ['M24 12a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 6 5.5 4-2 6.4h-7l-2-6.4z', 'M24 11l4 8.6 9.3 1.1-6.9 6.4 1.9 9.3L24 31.7l-8.3 4.7 1.9-9.3-6.9-6.4 9.3-1.1z', 'M12 33V17l6 6 6-9 6 9 6-6v16z', 'M10 18c7-1 10 3 14 8 4-5 7-9 14-8-3 6-6 7-8 8 1 5-2 9-6 11-4-2-7-6-6-11-2-1-5-2-8-8z', 'M27 9 14 27h9l-3 13 14-19h-9z', 'M15 37V17h3v-5h3v5h6v-5h3v5h3v20h-6v-7h-6v7z', 'M9 23c4-5 8-5 12 0s8 5 12 0 5-4 7-3v13H9z', 'M17 14c-6 9-1 14 1 16-1 3 2 6 6 8 4-2 7-5 6-8 2-2 7-7 1-16-1 4-3 6-7 6s-6-2-7-6z'];
export const SHAPES = SHAPE.length, SIGNS = SIGN.length;
export const badge = (c, s = 28) => `<svg class="bdg" width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><path d="${SHAPE[c.badge?.s || 0]}" fill="${c.c1}" stroke="${c.c2 === '#ffffff' ? '#10231a' : c.c2}" stroke-width="3"/><path d="${SIGN[c.badge?.y || 0]}" fill="${far(c.c1, c.c2) < 90 ? ink(c.c1) : c.c2}"/></svg>`;
let T; export function toast(s, good) { const e = $('toast'); e.textContent = s; e.className = good ? 'good' : ''; e.hidden = false; clearTimeout(T); T = setTimeout(() => e.hidden = true, 2800); }
