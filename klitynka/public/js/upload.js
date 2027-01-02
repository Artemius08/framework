// Надсилання власного фону чи музики.
import { $ } from './i18n.js';
import { ApiError, stranger } from './ui.js';

/** Чи має малюнок прозорі місця. Дивимося на зменшену копію: цього досить, і це швидко. */
export const seeThrough = (img) => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
  return g.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v < 128);
};
/** Зменшує фото. Перемальовування заодно прибирає приховані дані, зокрема місце зйомки. Прозоре тло лишається прозорим: з білого квадрата не вийде ні картки, ні тіні. */
async function shrink(file, side, clear) {
  const img = await createImageBitmap(file).catch(() => { throw new Error($('Не вдалося відкрити зображення. Збережіть його як JPG або PNG')); });
  const airy = clear && seeThrough(img), k = Math.min(1, (airy ? 800 : side) / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext('2d');
  if (!airy) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  // Safari не вміє WebP і сам віддасть PNG.
  return new Promise((ok) => c.toBlob(ok, airy ? 'image/webp' : 'image/jpeg', airy ? 0.9 : 0.86));
}
/** Перевіряє, що браузер справді може відтворити файл. */
const playable = (file) => new Promise((ok, no) => {
  const url = URL.createObjectURL(file), a = new Audio();
  const end = (fn, v) => { clearTimeout(t); URL.revokeObjectURL(url); fn(v); };
  const t = setTimeout(() => end(ok), 8000);
  a.onloadedmetadata = () => end(ok);
  a.onerror = () => end(no, new Error($('Не вдалося відкрити аудіо. Підходять MP3, M4A, OGG або WAV')));
  a.preload = 'metadata'; a.src = url;
});

export async function upload(kind, file, limit, progress) {
  if (kind === 'music' && file.size > limit) throw new Error($`Файл завеликий: ${Math.ceil(file.size / 1048576)} МБ. Найбільше ${limit / 1048576} МБ`);
  const body = kind !== 'music' ? await shrink(file, kind === 'pic' ? 1200 : 1920, kind === 'pic') : (await playable(file), file);
  const name = file.name.replace(/\.[^.]*$/, '').trim().slice(0, 60) || ({ bg: $('Мій фон'), pic: $('Моя картинка') }[kind] ?? $('Моя музика'));
  // XMLHttpRequest, бо fetch не показує хід надсилання.
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/files?${new URLSearchParams({ kind, name })}`);
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) progress(Math.round((e.loaded / e.total) * 100)); };
    x.onerror = () => no(new ApiError(0, $('Не вдалося надіслати файл. Перевірте інтернет і спробуйте ще раз')));
    x.onload = () => {
      let v = {};
      try { v = JSON.parse(x.responseText); } catch { /* відповідь не від нашого сервера */ }
      if (x.status === 200) { ok(v); return; }
      stranger(x.status); no(new ApiError(x.status, v.error ?? (x.status === 413 ? $('Сервер не прийняв такий великий файл') : $('Не вдалося завантажити файл'))));
    };
    x.send(body);
  });
}
