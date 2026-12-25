// Аркуш із живими клітинками на головній. Спершу видно готову картинку, а щойно відеокарта готова, на тому самому місці оживає сцена.
import { $ } from './i18n.js';
import { h } from './ui.js';
import { BGS } from './looks.js';
import { rich3d, graphics } from './game.js';

const KEY = 'klitynka-board', skip = () => { try { return sessionStorage.getItem(KEY) === 'off'; } catch { return false; } }, tired = () => { try { sessionStorage.setItem(KEY, 'off'); } catch { /* сховище вимкнено */ } };
/** onpick(bg) викликається, коли натиснули на клітинку й герой до неї дострибнув. */
export function board(onpick) {
  const tag = h('span', { class: 'b-tag', hidden: true, 'aria-hidden': 'true' });
  const box = h('div', { class: 'board' }, h('img', { src: '/bg/board.webp', srcset: '/bg/board-s.webp 1000w, /bg/board.webp 1800w', sizes: '(min-width:1000px) 66vw, 124vw', fetchpriority: 'high', width: 1800, height: 1500, alt: $('Аркуш у клітинку, на якому кожна клітинка – маленький світ: замок на галявині, ракета в космосі, острів у морі, зимова хатинка, осінь, ліс і веселка') }), tag);
  if (rich3d() && !skip()) (window.requestIdleCallback ?? ((f) => setTimeout(f, 400)))(() => alive(box, tag, onpick).catch(() => {}), { timeout: 1500 });
  return box;
}
async function alive(box, tag, onpick) {
  const [{ Board }, { T, studio }] = await Promise.all([import('./world/cells.js'), import('./world/kit.js')]);
  if (!box.isConnected) return;
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }), el = r.domElement;
  r.setClearColor(0, 0); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.04; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const b = new Board({ env: studio(r, '#9fd0ff', '#cfd8ee', '#fff2dc') });
  let ratio = Math.min(devicePixelRatio, 2), on = true, loop = 0, last = 0, n = 0, sum = 0, spot = null, over = null, gone = false;
  const size = () => { const w = box.clientWidth, hh = box.clientHeight; if (!w) return; r.setPixelRatio(ratio); r.setSize(w, hh, false); b.resize(w, hh); };
  const stop = () => { if (gone) return; gone = true; cancelAnimationFrame(loop); see.disconnect(); fit.disconnect(); removeEventListener('pointermove', gaze); box.classList.remove('live'); tag.hidden = true; b.dispose(); r.dispose(); setTimeout(() => { el.remove(); r.forceContextLoss(); }, 600); };
  const label = () => {
    tag.hidden = !over; if (!over) return;
    const p = new T.Vector3(over.position.x, over.position.y + 1.9, over.position.z).project(b.cam);
    tag.style.left = `${(p.x + 1) * 50}%`; tag.style.top = `${(1 - p.y) * 50}%`;
  };
  const frame = (now) => {
    if (gone) return; if (!box.isConnected) { stop(); return; }
    loop = requestAnimationFrame(frame); const gap = last ? now - last : 16; last = now; if (!on || document.hidden || gap > 1500) return;
    // Перші кадри прогрівають відеокарту. Далі: якщо повільно, спершу менша чіткість, потім нерухома картинка.
    if (graphics() === 'auto' && ++n > 12) { sum += gap; if (n === 40) { const avg = sum / 28; n = 12; sum = 0; if (avg > 30) { if (ratio > 1 && avg < 70) { ratio = 1; size(); } else if (avg > 42) { tired(); stop(); return; } } } }
    if (spot) { const c = b.hit(spot.x, spot.y); if (c !== over) { over = c; b.hover(c); el.style.cursor = c ? 'pointer' : ''; if (c) tag.textContent = BGS[c.bg]; } spot = null; }
    b.tick(gap / 1000); r.render(b.scene, b.cam); label();
  };
  const at = (e) => { const q = el.getBoundingClientRect(); return { x: ((e.clientX - q.left) / q.width) * 2 - 1, y: 1 - ((e.clientY - q.top) / q.height) * 2 }; };
  const gaze = (e) => { if (e.pointerType === 'mouse') b.gaze((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
  addEventListener('pointermove', gaze, { passive: true });
  el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') spot = at(e); });
  el.addEventListener('pointerleave', () => { over = null; b.hover(null); });
  el.addEventListener('click', (e) => { const p = at(e), c = b.hit(p.x, p.y); if (!c) return; b.go(c); setTimeout(() => { if (box.isConnected) onpick(c.bg); }, c === b.on ? 0 : 950); });
  el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  const see = new IntersectionObserver(([x]) => { on = x.isIntersecting; last = 0; }), fit = new ResizeObserver(size);
  el.setAttribute('aria-hidden', 'true'); box.insertBefore(el, tag); size(); see.observe(box); fit.observe(box);
  await r.compileAsync(b.scene, b.cam); if (!box.isConnected) { stop(); return; }
  b.tick(0.001); r.render(b.scene, b.cam); box.classList.add('live'); loop = requestAnimationFrame(frame);
}
