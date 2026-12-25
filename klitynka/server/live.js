// Жива гра: запитання на великому екрані, відповіді з пристроїв учнів. Стан живе в пам’яті сервера й зникає після гри.
import { $ } from '../public/js/i18n.js';
import { randomBytes, randomInt } from 'node:crypto';
import { viewOf, itemsOf, isCorrect } from './content.js';

const MAX_PLAYERS = 200, LIFE = 3 * 36e5;
/** Для гри підходять лише вправи, де є варіанти відповіді. */
export const canLive = (type, content) => viewOf(type, content, 1).items.every((x) => x.options);

export function createLive(fail) {
  const games = new Map(), byToken = new Map();
  const close = (g) => {
    clearTimeout(g.timer); clearTimeout(g.old);
    for (const p of g.players.values()) { byToken.delete(p.token); p.out?.end(); }
    for (const o of g.hosts) o.end();
    games.delete(g.code);
  };
  const find = (code) => games.get(String(code)) ?? fail(404, $('Гри з таким кодом немає. Перевірте код на екрані'));
  const own = (code, userId) => { const g = find(code); if (g.host !== userId) fail(404, $('Гру не знайдено')); return g; };
  const table = (g) => [...g.players.values()].sort((a, b) => b.score - a.score);
  const question = (g) => { const { i, prompt, pic, scene, options } = g.view.items[g.at]; return { i, prompt, pic, scene, options: options.map((o) => (typeof o === 'string' ? { v: o } : o)) }; };
  const common = (g) => ({ phase: g.phase, title: g.title, look: g.look, kid: g.view.kid, names: g.view.names, at: g.at, total: g.view.items.length, seconds: g.seconds,
    ...(g.phase === 'ask' && { left: Math.max(0, g.until - Date.now()) }), ...((g.phase === 'ask' || g.phase === 'reveal') && { question: question(g) }),
    ...(g.phase === 'reveal' && { answer: g.items[g.view.items[g.at].i].answer, why: g.items[g.view.items[g.at].i].why }) });
  const forHost = (g) => {
    const list = table(g), votes = {};
    if (g.phase === 'reveal') for (const p of list) if (p.answer) votes[p.answer.v] = (votes[p.answer.v] ?? 0) + 1;
    return { ...common(g), code: g.code, players: list.map((p) => ({ id: p.id, name: p.name, score: p.score, gain: p.answer?.gain ?? 0, on: !!p.out })), answered: list.filter((p) => p.answer).length, votes };
  };
  const forPlayer = (g, p, base = common(g), list = table(g)) => ({ ...base, name: p.name, score: p.score, streak: p.streak, place: list.indexOf(p) + 1, players: g.players.size,
    given: p.answer?.v ?? null, ...(g.phase === 'reveal' && { correct: !!p.answer?.correct, gain: p.answer?.gain ?? 0 }) });
  // Запис у вже закрите з’єднання (планшет заснув) не має зупиняти сервер.
  const write = (out, v) => { if (!out.writableEnded && !out.destroyed) out.write(`data: ${JSON.stringify(v)}\n\n`); };
  const toHosts = (g) => { if (!g.hosts.size) return; const v = forHost(g); for (const o of g.hosts) write(o, v); };
  const push = (g) => { toHosts(g); const base = common(g), list = table(g); for (const p of g.players.values()) if (p.out) write(p.out, forPlayer(g, p, base, list)); };
  const stream = (ctx, onclose) => {
    ctx.res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    const beat = setInterval(() => { if (!ctx.res.writableEnded) ctx.res.write(': \n\n'); }, 20_000);
    ctx.res.on('close', () => { clearInterval(beat); onclose(); });
    return ctx.res;
  };
  const reveal = (g) => {
    if (g.phase !== 'ask') return;
    clearTimeout(g.timer); g.phase = 'reveal';
    for (const p of g.players.values()) if (!p.answer) p.streak = 0;
    push(g);
  };

  return {
    /** Чи бере участь файл у грі, що триває: тоді його можна показати гравцям без входу. */
    uses: (id) => [...games.values()].some((g) => g.files.includes(id)),
    create(user, a, seconds) {
      for (const g of games.values()) if (g.host === user.id) close(g);
      if (games.size >= 500) fail(503, $('Зараз забагато ігор. Спробуйте трохи згодом'));
      let code;
      do code = String(randomInt(100000, 1000000)); while (games.has(code));
      const g = { code, host: user.id, title: a.title, look: a.look, seconds, view: viewOf(a.type, a.content, randomInt(1e6)), items: itemsOf(a.type, a.content), type: a.type, files: JSON.stringify([a.content, a.look]), phase: 'lobby', at: -1, players: new Map(), hosts: new Set() };
      g.old = setTimeout(() => close(g), LIFE); g.old.unref();
      games.set(code, g);
      return { code };
    },
    host(ctx, code) {
      const g = own(code, ctx.user.id), out = stream(ctx, () => g.hosts.delete(out));
      g.hosts.add(out); write(out, forHost(g));
    },
    next(code, userId) {
      const g = own(code, userId);
      if (g.phase === 'ask') return reveal(g);
      if (g.phase === 'end') return;
      if (g.phase === 'lobby' && !g.players.size) fail(409, $('Зачекайте, доки приєднається хоча б один учень'));
      if (g.at + 1 >= g.view.items.length) { g.phase = 'end'; return push(g); }
      g.at++; g.phase = 'ask'; g.until = Date.now() + g.seconds * 1000;
      for (const p of g.players.values()) p.answer = null;
      // Пів секунди запасу, щоб відповідь «в останню мить» устигла дійти.
      g.timer = setTimeout(() => reveal(g), g.seconds * 1000 + 500); g.timer.unref();
      push(g);
    },
    kick(code, userId, id) {
      const g = own(code, userId), p = [...g.players.values()].find((x) => x.id === id) ?? fail(404, $('Учня не знайдено'));
      g.players.delete(p.token); byToken.delete(p.token);
      if (p.out) { write(p.out, { phase: 'gone' }); p.out.end(); }
      push(g);
    },
    stop(code, userId) { const g = own(code, userId); for (const p of g.players.values()) if (p.out) write(p.out, { phase: 'gone' }); close(g); },
    join(code, name) {
      const g = find(code);
      if (g.phase === 'end') fail(409, $('Ця гра вже завершилася'));
      if (g.players.size >= MAX_PLAYERS) fail(409, $('У грі вже забагато учасників'));
      if ([...g.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) fail(409, $('Таке ім’я вже є у грі. Додайте прізвище або першу літеру'));
      const p = { token: randomBytes(16).toString('hex'), id: (g.last = (g.last ?? 0) + 1), name, score: 0, streak: 0, answer: null, out: null };
      g.players.set(p.token, p); byToken.set(p.token, g); push(g);
      return { token: p.token };
    },
    play(ctx, token) {
      const g = byToken.get(token) ?? fail(404, $('Гру завершено')), p = g.players.get(token);
      const out = stream(ctx, () => { if (p.out === out) { p.out = null; if (games.has(g.code)) toHosts(g); } });
      p.out?.end(); p.out = out; push(g);
    },
    answer(token, v) {
      const g = byToken.get(token) ?? fail(404, $('Гру завершено')), p = g.players.get(token);
      if (g.phase !== 'ask') fail(409, $('Час вийшов'));
      if (p.answer) return;
      const q = question(g);
      if (!q.options.some((o) => o.v === v)) fail(400, $('Немає такого варіанта'));
      const correct = isCorrect(g.type, g.items[q.i].answer, v), share = Math.max(0, g.until - Date.now()) / (g.seconds * 1000);
      p.streak = correct ? p.streak + 1 : 0;
      // 500 за правильну відповідь, до 500 за швидкість і до 250 за серію.
      const gain = correct ? Math.round(500 + 500 * share) + Math.min(5, p.streak - 1) * 50 : 0;
      p.answer = { v, correct, gain }; p.score += gain;
      if ([...g.players.values()].every((x) => x.answer || !x.out)) { reveal(g); return; }
      // Доки триває запитання, чужа відповідь нічого не змінює на екранах інших учнів.
      toHosts(g); if (p.out) write(p.out, forPlayer(g, p));
    },
  };
}
