// QR-код без сторонніх сервісів: байтовий режим, рівень корекції M, версії 1–10 (до 213 байтів).
import { $ } from './i18n.js';
import { h, s } from './ui.js';

// Для версії: кодові слова корекції на блок, кількість блоків, кодові слова даних.
const V = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 64], [24, 2, 86], [16, 4, 108], [18, 4, 124], [22, 4, 154], [22, 5, 182], [26, 5, 216]];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function correction(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const next = [...g, 0]; g.forEach((c, k) => { next[k + 1] ^= mul(c, EXP[i]); }); g = next; }
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, k) => { r[i + k] ^= mul(c, f); }); }
  return r.slice(data.length);
}
const bch = (v, poly, len) => { let r = v << len; const top = 31 - Math.clz32(poly); while (r && 31 - Math.clz32(r) >= top) r ^= poly << (31 - Math.clz32(r) - top); return (v << len) | r; };
const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

/** Матриця коду: масив рядків із 0 та 1. */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = V.findIndex(([, , d], i) => bytes.length + (i < 9 ? 2 : 3) <= d);
  if (v < 0) throw new Error('Адреса задовга для QR-коду');
  const [ecc, blocks, total] = V[v], n = 21 + v * 4;
  let bits = '0100' + bytes.length.toString(2).padStart(v < 9 ? 8 : 16, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, total * 8 - bits.length)); bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const data = bits.match(/.{8}/g).map((x) => parseInt(x, 2));
  for (let k = 0; data.length < total; k++) data.push(k % 2 ? 17 : 236);
  const short = Math.floor(total / blocks), long = total % blocks, parts = [];
  for (let b = 0, at = 0; b < blocks; b++) { const len = short + (b >= blocks - long ? 1 : 0), d = data.slice(at, at + len); at += len; parts.push([d, correction(d, ecc)]); }
  const words = [];
  for (let i = 0; i <= short; i++) for (const [d] of parts) if (i < d.length) words.push(d[i]);
  for (let i = 0; i < ecc; i++) for (const [, e] of parts) words.push(e[i]);

  const m = Array.from({ length: n }, () => Array(n).fill(null)), set = (r, c, x) => { if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = x ? 1 : 0; };
  for (const [R, C] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) set(R + r, C + c, r >= 0 && r < 7 && c >= 0 && c < 7 && (r % 6 === 0 || c % 6 === 0 || (r > 1 && r < 5 && c > 1 && c < 5)));
  for (const R of ALIGN[v]) for (const C of ALIGN[v]) if (m[R][C] === null) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(R + r, C + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) { if (m[6][i] === null) set(6, i, i % 2 === 0); if (m[i][6] === null) set(i, 6, i % 2 === 0); }
  const fixed = (f) => {
    const info = bch(f, 0x537, 10) ^ 0x5412, bit = (i) => (info >> i) & 1;
    for (let i = 0; i < 15; i++) {
      if (i < 6) set(i, 8, bit(i)); else if (i < 8) set(i + 1, 8, bit(i)); else set(n - 15 + i, 8, bit(i));
      if (i < 8) set(8, n - 1 - i, bit(i)); else if (i < 9) set(8, 7, bit(i)); else set(8, 14 - i, bit(i));
    }
    set(n - 8, 8, 1);
  };
  fixed(0);
  if (v >= 6) { const info = bch(v + 1, 0x1f25, 12); for (let i = 0; i < 18; i++) { const x = (info >> i) & 1; set(Math.floor(i / 3), n - 11 + (i % 3), x); set(n - 11 + (i % 3), Math.floor(i / 3), x); } }
  const free = [];
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let k = 0; k < n; k++) { const r = up ? n - 1 - k : k; for (const x of [c, c - 1]) if (m[r][x] === null) free.push([r, x]); } }
  const raw = words.map((w) => w.toString(2).padStart(8, '0')).join('');

  let best = null;
  MASKS.forEach((mask, k) => {
    free.forEach(([r, c], i) => { m[r][c] = Number(raw[i] ?? 0) ^ (mask(r, c) === 0 ? 1 : 0); });
    fixed(k);
    let bad = 0, dark = 0;
    const lines = [...m.map((r) => r.join('')), ...m.map((_, c) => m.map((r) => r[c]).join(''))];
    for (const l of lines) { for (const run of l.match(/0{5,}|1{5,}/g) ?? []) bad += run.length - 2; bad += 40 * (l.match(/(?=10111010000|00001011101)/g) ?? []).length; }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { dark += m[r][c]; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) bad += 3; }
    bad += 10 * Math.floor(Math.abs((dark / n / n) * 100 - 50) / 5);
    if (!best || bad < best.bad) best = { bad, m: m.map((r) => [...r]) };
  });
  return best.m;
}
export function qr(text) {
  const m = qrMatrix(text), n = m.length;
  return h('div', { class: 'qr' }, s('svg', { viewBox: `-4 -4 ${n + 8} ${n + 8}`, role: 'img', 'aria-label': $`QR-код: ${text}`, 'shape-rendering': 'crispEdges' }, s('rect', { x: -4, y: -4, width: n + 8, height: n + 8, fill: '#fff' }),
    s('path', { d: m.flatMap((r, y) => r.map((x, c) => (x ? `M${c} ${y}h1v1h-1z` : ''))).join(''), fill: '#0d1740' })));
}
