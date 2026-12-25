// Збої в браузері надсилаємо власнику сайту: сам відвідувач про них зазвичай не пише. Лише текст помилки й адреса сторінки без ключів.
import { lang } from './i18n.js';

const sent = new Set();
export function oops(e) {
  // Відмови сервера й обрив зв’язку — не помилки коду: про них людині вже сказано на сторінці.
  if (!e || e.status !== undefined || ['AbortError', 'NotAllowedError', 'NetworkError'].includes(e.name)) return;
  const text = `${e.name ?? 'Error'}: ${e.message ?? e}\n${String(e.stack ?? '').split('\n').filter((l) => /\/js\//.test(l)).slice(0, 5).join('\n')}`;
  if (sent.size >= 5 || sent.has(text)) return; sent.add(text);
  fetch('/api/oops', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lang': lang() }, body: JSON.stringify({ text, place: location.pathname }), keepalive: true }).catch(() => {});
}
window.addEventListener('error', (e) => { if (e.error) oops(e.error); });
window.addEventListener('unhandledrejection', (e) => oops(e.reason));
