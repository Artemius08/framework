// Синтез голосу в окремому потоці: Supertonic 3 (ONNX), голос F2. Модель і бібліотеки ставить npm run voice.
import { workerData, parentPort } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const STEPS = 12, SPEED = 0.94;
const SYMBOLS = [[/[–‑—]/g, '-'], [/[“”«»]/g, '"'], [/[‘’´`ʼ]/g, "'"], [/[_[\]|/#→←¯]/g, ' '], [/[♥☆♡©\\]/g, '']];
/** Той самий порядок очищення, що й у бібліотеці авторів моделі. */
export function prepare(text, lang) {
  let t = text.normalize('NFKD').replace(/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F]/gu, '');
  for (const [rx, to] of SYMBOLS) t = t.replace(rx, to);
  t = t.replace(/ ([,.!?;:'])/g, '$1').replace(/(["'])\1+/g, '$1').replace(/\s+/g, ' ').trim();
  return `<${lang}>${/[.!?;:,'")\]}…]$/.test(t) ? t : `${t}.`}</${lang}>`;
}
/** Прибирає тишу по краях і вирівнює гучність, щоб фрази звучали однаково. */
export function polish(wav, rate, { loud = 0.15 } = {}) {
  let top = 0; for (const v of wav) top = Math.max(top, Math.abs(v));
  const edge = top * 0.02; let a = 0, b = wav.length - 1;
  while (a < b && Math.abs(wav[a]) < edge) a++; while (b > a && Math.abs(wav[b]) < edge) b--;
  const pad = Math.round(rate * 0.06), cut = wav.slice(Math.max(0, a - pad), Math.min(wav.length, b + pad * 2));
  let sum = 0, n = 0; for (const v of cut) if (Math.abs(v) > edge) { sum += v * v; n++; }
  const gain = loud / Math.sqrt(sum / (n || 1) || 1), fade = Math.min(pad, cut.length >> 1);
  // Поодинокі гучні піки м’яко притискаємо, щоб звук не хрипів.
  const soft = (v) => { const m = Math.abs(v); return m > 0.8 ? Math.sign(v) * (0.8 + 0.17 * Math.tanh((m - 0.8) / 0.17)) : v; };
  return cut.map((v, i) => soft(v * gain) * Math.min(1, i / fade, (cut.length - 1 - i) / fade));
}

export async function createEngine(dir, threads = 2) {
  const ort = createRequire(join(dir, 'package.json'))('onnxruntime-node'), { Mp3Encoder } = await import(pathToFileURL(join(dir, 'node_modules/@breezystack/lamejs/dist/lamejs.js')));
  const json = async (f) => JSON.parse(await readFile(join(dir, 'model', f), 'utf8'));
  const [cfg, index, style] = await Promise.all([json('tts.json'), json('unicode_indexer.json'), json('F2.json')]);
  const open = (f) => ort.InferenceSession.create(join(dir, 'model', `${f}.onnx`), { intraOpNumThreads: threads });
  const dp = await open('duration_predictor'), enc = await open('text_encoder'), est = await open('vector_estimator'), voc = await open('vocoder');
  const floats = (data, dims) => new ort.Tensor('float32', data instanceof Float32Array ? data : Float32Array.from(data.flat(9)), dims);
  const ttl = floats(style.style_ttl.data, style.style_ttl.dims), sdp = floats(style.style_dp.data, style.style_dp.dims), rate = cfg.ae.sample_rate;
  const first = (r) => Object.values(r)[0];
  const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  async function wave(text, lang) {
    const ids = [...prepare(text, lang)].map((c) => index[c.codePointAt(0)] ?? -1).filter((x) => x >= 0), n = ids.length;
    const text_ids = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, n]), text_mask = floats(new Float32Array(n).fill(1), [1, 1, n]);
    const seconds = first(await dp.run({ text_ids, style_dp: sdp, text_mask })).data[0] / SPEED;
    if (!(seconds > 0.05 && seconds < 40)) throw new Error('дивна тривалість');
    const text_emb = first(await enc.run({ text_ids, style_ttl: ttl, text_mask }));
    const chunk = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, len = Math.ceil(seconds * rate / chunk), dim = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor;
    const latent_mask = floats(new Float32Array(len).fill(1), [1, 1, len]), total_step = floats(Float32Array.of(STEPS), [1]);
    let latent = floats(Float32Array.from({ length: dim * len }, normal), [1, dim, len]);
    for (let k = 0; k < STEPS; k++) latent = first(await est.run({ noisy_latent: latent, text_emb, style_ttl: ttl, text_mask, latent_mask, current_step: floats(Float32Array.of(k), [1]), total_step }));
    return first(await voc.run({ latent })).data.slice(0, Math.floor(seconds * rate));
  }
  function mp3(wav) {
    const pcm = Int16Array.from(wav, (v) => Math.max(-1, Math.min(1, v)) * 32767), out = new Mp3Encoder(1, rate, 64), parts = [];
    for (let i = 0; i < pcm.length; i += 1152) parts.push(Buffer.from(out.encodeBuffer(pcm.subarray(i, i + 1152))));
    parts.push(Buffer.from(out.flush()));
    return Buffer.concat(parts);
  }
  return { rate, wave, say: async (text, lang) => mp3(polish(await wave(text, lang), rate)) };
}

if (parentPort && workerData?.dir) {
  const engine = createEngine(workerData.dir);
  engine.catch(() => {}); // помилку отримає перший запит
  parentPort.on('message', async ({ text, lang, file }) => {
    try {
      const data = await (await engine).say(text, lang);
      await writeFile(`${file}.part`, data); await rename(`${file}.part`, file);
      parentPort.postMessage({ ok: true });
    } catch (e) { parentPort.postMessage({ error: e.message }); }
  });
}
