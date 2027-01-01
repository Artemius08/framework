// Вхід на сайт: спершу словник вибраної мови, потім решта коду. Тому жоден інший модуль не чекає на мережу сам.
// Це важливо для Safari: модулі, які чекають, він віддає недоробленими, коли той самий розділ просять двічі поспіль.
import { book } from './i18n.js';

export const begun = book().then(() => import('./main.js'));
// Код не довантажився або браузер застарілий: про це людині каже boot.js, а решту помилок бачить власник сайту.
begun.catch((e) => {
  window.dispatchEvent(new ErrorEvent('error', { error: e, message: String(e?.message ?? e) }));
  document.querySelector('script[type=module]')?.dispatchEvent(new Event('error'));
});
