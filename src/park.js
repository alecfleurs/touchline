// A running match as text and back. Everything in it is plain data; things that point at each other are kept once, by number.
import { Match } from './sim.js';
import { rng } from './data.js';
export const FORMAT = 1;      // raise it when the engine or the view keeps its data differently: older parked matches are then dropped
export function pack(root) {
  const ids = new Map(), Q = [], out = [], ref = v => v === undefined ? [-1] : typeof v === 'number' ? Number.isFinite(v) && !Object.is(v, -0) ? v : [-2, Object.is(v, -0) ? '-0' : String(v)] : typeof v === 'function' ? v.at0 ? [-3, v.at0()] : [-1] : v && typeof v === 'object' ? (ids.has(v) || (ids.set(v, Q.length), Q.push(v)), [ids.get(v)]) : v;
  ref(root); for (let i = 0; i < Q.length; i++) { const o = Q[i]; out.push(o instanceof Map ? { m: [...o].flat().map(ref) } : o instanceof Set ? { s: [...o].map(ref) } : ArrayBuffer.isView(o) ? { f: [...o].map(ref) } : Array.isArray(o) ? { a: Array.from(o, ref), p: Object.keys(o).filter(k => !/^\d+$/.test(k)).map(k => [k, ref(o[k])]) } : { [o instanceof Match ? 'M' : 'o']: Object.keys(o).map(k => [k, ref(o[k])]) }); } return out;
}
export function unpack(L) {
  const O = L.map(x => x.m ? new Map() : x.s ? new Set() : x.f ? new Float32Array(x.f.length) : x.a ? [] : x.M ? Object.create(Match.prototype) : {}), val = v => !Array.isArray(v) ? v : v[0] === -1 ? undefined : v[0] === -2 ? Number(v[1]) : v[0] === -3 ? rng(v[1]) : O[v[0]];
  L.forEach((x, i) => { const o = O[i]; if (x.m) for (let k = 0; k < x.m.length; k += 2) o.set(val(x.m[k]), val(x.m[k + 1])); else if (x.s) x.s.forEach(v => o.add(val(v))); else if (x.f) x.f.forEach((v, k) => o[k] = val(v)); else if (x.a) { x.a.forEach(v => o.push(val(v))); for (const [k, v] of x.p || []) o[k] = val(v); }      // lists may carry names too, the tactics do
    else for (const [k, v] of x.M || x.o) if (k !== '__proto__') o[k] = val(v); }); return O[0];
}
