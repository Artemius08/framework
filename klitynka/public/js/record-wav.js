// Обробка запису голосу: чисті обчислення без браузера, тож їх перевіряють і автотести.
export const RATE = 22050;
/** Прибирає тишу на краях і вирівнює гучність: діти не мають дослухатися чи лякатися. */
export function polish(x, rate = RATE) {
  const win = Math.round(rate * 0.02), loud = [];
  for (let i = 0; i + win <= x.length; i += win) { let q = 0; for (let k = i; k < i + win; k++) q += x[k] * x[k]; loud.push(Math.sqrt(q / win)); }
  const top = Math.max(0, ...loud); if (top < 0.004) return null;
  const on = (v) => v > Math.max(0.004, top * 0.07), from = loud.findIndex(on), to = loud.findLastIndex(on), pad = Math.round(rate * 0.12);
  const out = x.slice(Math.max(0, from * win - pad), Math.min(x.length, (to + 1) * win + pad)); let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const gain = Math.min(12, 0.89 / peak), edge = Math.min(Math.round(rate * 0.008), out.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] *= gain * Math.min(1, (i + 1) / edge, (out.length - i) / edge);
  return out;
}
export function wav(x, rate = RATE) {
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), str = (at, t) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return b.buffer;
}
