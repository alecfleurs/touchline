// node tools/pack.js a.json b.json: packs collected situations into src/scenes.bin and src/scenes.js
import { readFileSync, writeFileSync } from 'node:fs'; import { deflateRawSync } from 'node:zlib';
const n = 26, L = process.argv.slice(2).flatMap(f => JSON.parse(readFileSync(f))).filter(s => s.F.length >= n).map(s => ({ ...s, F: s.F.slice(-n) })), pos = new Int16Array(L.length * n * 47); let i = 0;
for (const s of L) { let last = new Array(47).fill(0); for (const f of s.F) for (let j = 0; j < 47; j++) { const v = Math.round(f.p[j] * 100); pos[i++] = v - last[j]; last[j] = v; } }
const head = Buffer.from(JSON.stringify(L.map(s => ({ q: s.q, o: s.o, from: s.from, b: s.b, f: s.F.map(f => [f.own, f.k, f.acts.length ? f.acts : 0]) })))), len = Buffer.alloc(4); len.writeUInt32LE(head.length + (4 - head.length % 4) % 4); const pad = Buffer.alloc((4 - head.length % 4) % 4, 32), z = deflateRawSync(Buffer.concat([len, head, pad, Buffer.from(pos.buffer)]), { level: 9 });
writeFileSync(new URL('../src/scenes.js', import.meta.url), `// ${L.length} situations from engine matches, made by tools/scenes.js and tools/pack.js. Do not edit by hand.
const N = ${n}, Z = '${z.toString('base64')}';
export async function scenes() {
  const b = Uint8Array.from(atob(Z), c => c.charCodeAt(0)), a = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), h = new DataView(a).getUint32(0, true), L = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, h))), P = new Int16Array(a, 4 + h); let i = 0;
  for (const s of L) { const last = new Array(47).fill(0); s.F = s.f.map(([own, k, acts]) => { const p = new Array(47); for (let j = 0; j < 47; j++) p[j] = (last[j] += P[i++]) / 100; return { p, own, k, acts: acts || [] }; }); delete s.f; } return L;
}
`); console.log(L.length, 'situations', (z.length * 4 / 3 / 1024 | 0) + ' KB', L.reduce((a, s) => (a[s.b] = (a[s.b] || 0) + 1, a), {}));
