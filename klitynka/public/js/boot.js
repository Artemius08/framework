// Працює ще до сайту й на старих браузерах, тому написано найпростішим JavaScript.
// Якщо сайт не запустився, людина бачить пояснення, а не порожню сторінку.
(function () {
  // Мову визначаємо так само, як i18n.js: з адреси, зі збереженого вибору або з налаштувань пристрою.
  var asked = /[?&]lang=(uk|en)\b/.exec(location.search), kept; try { kept = localStorage.getItem('klitynka-lang'); } catch (e) { kept = null; }
  var en = (asked ? asked[1] : kept || (/(^|,)(uk|ru|be)\b/i.test((navigator.languages || [navigator.language]).join(',')) ? 'uk' : 'en')) === 'en';
  var main = document.getElementById('main'), done = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.appendChild(document.createTextNode(text)); return e; }
  function waiting() { return main && main.querySelector('.boot'); }
  function again() { var b = el('button', 'btn main', en ? 'Try again' : 'Спробувати ще раз'); b.type = 'button'; b.onclick = function () { location.reload(); }; return b; }
  function say(title, text, button) {
    var boot = waiting(); if (!boot || done) return;
    var box = boot.querySelector('.boot-say') || boot.appendChild(el('div', 'boot-say')); box.innerHTML = '';
    box.setAttribute('role', 'alert'); box.appendChild(el('h1', '', title)); box.appendChild(el('p', '', text)); if (button) box.appendChild(again());
  }
  function old() {
    say(en ? 'This browser is out of date' : 'Цей браузер застарілий', en ? 'The site cannot start in it. Update Chrome, Edge, Firefox or Safari, or open the site on another device.' : 'Сайт у ньому не запуститься. Оновіть Chrome, Edge, Firefox чи Safari або відкрийте сайт на іншому пристрої.');
    if (waiting()) { waiting().className = 'boot stuck'; done = true; }
  }
  function slow() { say(en ? 'The page is taking a while' : 'Сторінка довго відкривається', en ? 'Check the internet connection and try again.' : 'Перевірте інтернет і спробуйте ще раз.', true); }
  // iPhone збільшує сторінку від дотику до дрібного поля й не повертає її назад. Ця межа його зупиняє, а збільшити двома пальцями однаково можна.
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) document.querySelector('meta[name=viewport]').content += ', maximum-scale=1';
  var word = waiting() && waiting().querySelector('.sr'); if (word && en) word.textContent = 'Loading';

  if (!('noModule' in document.createElement('script')) || !Object.hasOwn || !Array.prototype.findLastIndex || !window.ResizeObserver) { old(); return; }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'SCRIPT') slow(); else if (e.error && e.error.name === 'SyntaxError') old();
  }, true);
  setTimeout(slow, 15000);

  // Старіші браузери міряють збільшений елемент (zoom) у його власному масштабі, а не на екрані.
  // Тоді картка тікає від пальця, а лінія між парами йде повз. Повертаємо місце на екрані, як велить нинішній стандарт.
  var probe = el('div'); probe.style.cssText = 'position:absolute;visibility:hidden;width:10px;height:10px;zoom:2'; document.body.appendChild(probe);
  var own = probe.getBoundingClientRect().width < 15; document.body.removeChild(probe);
  if (own) {
    var place = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      var b = place.call(this), z = 1; for (var e = this; e; e = e.parentElement) z *= parseFloat(getComputedStyle(e).zoom) || 1;
      return z === 1 ? b : new DOMRect(b.x * z, b.y * z, b.width * z, b.height * z);
    };
  }

  // Сайт запуститься, але вигляд може бути зіпсований: попереджаємо один раз за відвідування.
  var css = window.CSS && CSS.supports, seen; try { seen = sessionStorage.getItem('klitynka-old'); } catch (e) { seen = null; }
  if (!seen && !(css && CSS.supports('selector(:has(a))') && CSS.supports('container-type', 'size') && CSS.supports('color', 'color-mix(in srgb,red,blue)'))) {
    var bar = el('div', 'old-bar', en ? 'This browser is out of date, so some pages may look wrong. Please update it.' : 'Браузер застарілий, тож частина сторінок може виглядати неправильно. Оновіть його, будь ласка.');
    var ok = el('button', '', en ? 'Got it' : 'Зрозуміло'); ok.type = 'button'; ok.onclick = function () { bar.parentNode.removeChild(bar); try { sessionStorage.setItem('klitynka-old', '1'); } catch (e) { /* приватний режим */ } };
    bar.appendChild(ok); document.body.insertBefore(bar, document.body.firstChild);
  }
})();
