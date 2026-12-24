// npm run voice: ставить голос, яким сервер озвучує тексти вчителів. Потрібно близько 800 МБ на диску й інтернет.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { copyFile, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const data = dirname(process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url))), dir = join(data, 'voice', 'engine'), model = join(dir, 'model');
// Версію моделі закріплено, а кожен файл звіряємо за відбитком: завантажиться саме те, що перевірено.
const BASE = 'https://huggingface.co/Supertone/supertonic-3/resolve/724fb5abbf5502583fb520898d45929e62f02c0b/';
const FILES = {
  'onnx/duration_predictor.onnx': 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db', 'onnx/text_encoder.onnx': 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff',
  'onnx/vector_estimator.onnx': '883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c', 'onnx/vocoder.onnx': '085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba',
  'onnx/tts.json': '42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09', 'onnx/unicode_indexer.json': '9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f', 'voice_styles/F2.json': '7c722c6a72707b1a77f035d67f0d1351ba187738e06f7683e8c72b1df3477fc6',
};
const hash = async (f) => { const h = createHash('sha256'); await pipeline(createReadStream(f), h); return h.digest('hex'); };
/** Теку з уже завантаженою моделлю можна вказати самому: npm run voice -- <тека>. */
const local = process.argv[2];

await rm(join(dir, 'ready.json'), { force: true });
await mkdir(model, { recursive: true });
await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'klitynka-voice', private: true, dependencies: { 'onnxruntime-node': '1.31.1', '@breezystack/lamejs': '1.2.7' } }, null, 2));
console.log('1 з 3. Бібліотеки синтезу…');
const r = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--onnxruntime-node-install=skip'], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
if (r.status !== 0) { console.error('Не вдалося встановити бібліотеки. Перевірте інтернет і запустіть ще раз.'); process.exit(1); }
console.log('2 з 3. Модель голосу, 400 МБ…');
for (const [name, want] of Object.entries(FILES)) {
  const to = join(model, name.split('/')[1]), part = `${to}.part`;
  if (existsSync(to) && await hash(to) === want) continue;
  if (local) await copyFile(join(local, name), part);
  else {
    const res = await fetch(BASE + name).catch((e) => ({ ok: false, status: e.cause?.code ?? e.message }));
    if (!res.ok) { console.error(`Не вдалося завантажити ${name}: ${res.status}. Запустіть ще раз.`); process.exit(1); }
    await pipeline(Readable.fromWeb(res.body), createWriteStream(part));
  }
  if (await hash(part) !== want) { await rm(part, { force: true }); console.error(`Файл ${name} пошкоджено. Запустіть ще раз.`); process.exit(1); }
  await rename(part, to); console.log(`  ${name}`);
}
console.log('3 з 3. Перевірка…');
const { createEngine } = await import('./voice-engine.js'), t = Date.now(), bytes = await (await createEngine(dir)).say('Привіт! Я прочитаю ваші завдання.', 'uk');
if (bytes.length < 2000) { console.error('Голос не працює на цьому комп’ютері.'); process.exit(1); }
await writeFile(join(dir, 'ready.json'), JSON.stringify({ at: new Date().toISOString() }));
console.log(`Готово, фразу записано за ${((Date.now() - t) / 1000).toFixed(1)} с. Перезапустіть сайт: він сам озвучить дошкільні вправи вчителів.`);
