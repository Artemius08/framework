// Власні фони, картинки й музика вчителів. Тип визначаємо за вмістом файлу, а не за назвою; SVG не приймаємо, бо в ньому може бути код.
import { randomBytes } from 'node:crypto';

const MB = 1024 * 1024;
export const LIMITS = { bg: 5 * MB, pic: 5 * MB, music: 15 * MB, voice: MB, teacher: 150 * MB };

export function sniff(kind, b) {
  const at = (from, text) => b.length >= from + text.length && b.toString('latin1', from, from + text.length) === text;
  if (kind === 'voice') return at(0, 'RIFF') && at(8, 'WAVE') ? 'audio/wav' : null;
  if (kind !== 'music') {
    if (at(0, '\x89PNG\r\n\x1a\n')) return 'image/png';
    if (at(0, '\xff\xd8\xff')) return 'image/jpeg';
    if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  } else {
    if (at(0, 'ID3') || (b.length > 3 && b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'audio/mpeg';
    if (at(4, 'ftyp')) return 'audio/mp4';
    if (at(0, 'OggS')) return 'audio/ogg';
    if (at(0, 'RIFF') && at(8, 'WAVE')) return 'audio/wav';
  }
  return null;
}

/** Частина файлу за заголовком Range: без неї Safari не відтворює звук. null — некоректний діапазон. */
export function range(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!m || (!m[1] && !m[2])) return { from: 0, to: size - 1, part: false };
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return from > to || from >= size ? null : { from, to, part: true };
}
export const newFileId = () => randomBytes(16).toString('hex');
