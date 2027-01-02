// Жива гра: запитання на великому екрані, відповіді з пристроїв учнів. Стан живе в пам’яті сервера й зникає після гри.
import { $ } from '../public/js/i18n.js';
import { randomBytes, randomInt } from 'node:crypto';
import { viewOf, itemsOf, isCorrect, seeded, shuffle } from './content.js';
import { canDrill, isLoose, drillItem } from './drill.js';

const MAX_PLAYERS = 200, LIFE = 3 * 36e5;
/** Для гри підходять вправи, кожен пункт яких можна поставити окремим запитанням. */
/** «Що зникло?» потребує часу, щоб запам’ятати, а в грі з класом відлік починається одразу. */
export const canLive = (type) => canDrill(type) && type !== 'peek';
/** Запитання однієї гри, не більше ніж limit. Порядок варіантів у кожного свій, щоб правильний не стояв завжди на тому самому місці. */
export function liveView(type, content, seed, limit = 0) {
  const view = viewOf(type, content, seed), rng = seeded(seed), order = isLoose(type) ? shuffle(itemsOf(type, content).map((_, i) => i), rng) : view.items.map((x) => x.i);
  const some = limit && limit < order.length ? new Set(shuffle([...order], rng).slice(0, limit)) : null;
  return { ...view, items: order.filter((i) => !some || some.has(i)).map((i) => ({ ...drillItem(type, content, i, seed + i * 7919), i })) };
}

/** grace — скільки мілісекунд чекаємо на учня, у якого зник зв’язок. */
export function createLive(fail, grace = 4000) {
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
  const question = (g) => { const { i, prompt, pic, scene, options, letters, steps, ticks, words, tail } = g.view.items[g.at]; return { i, prompt, pic, scene, letters, steps, ticks, words, tail, ...(options && { options: options.map((o) => (typeof o === 'string' ? { v: o } : o)) }) }; };
  const common = (g) => ({ phase: g.phase, type: g.type, title: g.title, look: g.look, kid: g.view.kid, names: g.view.names, at: g.at, total: g.view.items.length, seconds: g.seconds,
    ...(g.phase === 'ask' && { left: Math.max(0, g.until - Date.now()) }), ...((g.phase === 'ask' || g.phase === 'reveal') && { question: question(g) }),
    ...(g.phase === 'reveal' && { answer: g.items[g.view.items[g.at].i].answer, why: g.items[g.view.items[g.at].i].why }) });
  const forHost = (g) => {
    const list = table(g), votes = {};
    if (g.phase === 'reveal') for (const p of list) if (p.answer) votes[p.answer.v] = (votes[p.answer.v] ?? 0) + 1;
    return { ...common(g), code: g.code, players: list.map((p) => ({ id: p.id, name: p.name, score: p.score, gain: p.answer?.gain ?? 0, on: !!p.out })), answered: list.filter((p) => p.answer).length, votes,
      ...(g.phase === 'reveal' && { right: list.filter((p) => p.answer?.correct).length }), ...(g.phase === 'end' && { report: report(g, list) }) };
  };
  /** Підсумок для вчителя. Живе разом із грою й зникає з нею. */
  const report = (g, list) => ({
    asks: g.log.map(({ i, options }, k) => {
      const all = list.map((p) => p.log[k]).filter((x) => x !== undefined), wrong = new Map();
      for (const x of all) if (x && !x.correct) wrong.set(x.v, (wrong.get(x.v) ?? 0) + 1);
      const [trap] = [...wrong].sort((a, b) => b[1] - a[1]);
      return { prompt: g.view.items[k].prompt, answer: g.items[i].answer, right: all.filter((x) => x?.correct).length, of: all.length, ...(trap?.[1] > 1 && { trap: { v: trap[0], n: trap[1], typed: !options } }) };
    }),
    // undefined — учень приєднався пізніше, null — не встиг відповісти.
    players: list.map((p) => ({ name: p.name, score: p.score, marks: g.log.map((_, k) => (p.log[k] === undefined ? null : p.log[k] ? { v: p.log[k].v, ok: p.log[k].correct } : { ok: false })) })),
  });
  const deal = (g) => { g.view = liveView(g.type, g.content, randomInt(1e6), g.limit); g.at = -1; g.phase = 'lobby'; g.log = []; };
  const forPlayer = (g, p, base = common(g), list = table(g)) => ({ ...base, name: p.name, score: p.score, streak: p.streak, place: 1 + list.filter((x) => x.score > p.score).length, players: g.players.size,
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
    g.log[g.at] = { i: question(g).i, options: !!question(g).options };
    for (const p of g.players.values()) { if (!p.answer) p.streak = 0; p.log[g.at] = p.answer; }
    push(g);
  };
  // Зв’язок на мить зникає в кожного: Wi-Fi, заблокований екран, посередник, що рве довгі з’єднання. Такого учня ще трохи чекаємо.
  const gone = (p) => !p.out && Date.now() - p.left >= grace;
  /** Усі, хто грає, вже відповіли: правильну відповідь видно відразу. */
  const allIn = (g) => { const all = [...g.players.values()], yes = g.phase === 'ask' && all.some((p) => p.answer) && all.every((p) => p.answer || gone(p)); if (yes) reveal(g); return yes; };

  return {
    /** Чи бере участь файл у грі, що триває: тоді його можна показати гравцям без входу. */
    uses: (id) => [...games.values()].some((g) => g.files.includes(id)),
    create(user, a, seconds, limit = 0) {
      for (const g of games.values()) if (g.host === user.id) close(g);
      if (games.size >= 500) fail(503, $('Зараз забагато ігор. Спробуйте трохи згодом'));
      let code;
      do code = String(randomInt(100000, 1000000)); while (games.has(code));
      const g = { code, host: user.id, title: a.title, look: a.look, seconds, limit, content: a.content, items: itemsOf(a.type, a.content), type: a.type, files: JSON.stringify([a.content, a.look]), players: new Map(), hosts: new Set() };
      deal(g);
      g.old = setTimeout(() => close(g), LIFE); g.old.unref();
      games.set(code, g);
      return { code };
    },
    /** Гра, яку вчитель ще не завершив: якщо вкладку закрито випадково, до гри повертаються з головної сторінки. */
    running(userId) { const g = [...games.values()].find((x) => x.host === userId && x.phase !== 'end' && x.players.size); return g ? { code: g.code, title: g.title } : null; },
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
    /** Ще одна гра з тими самими учнями: коди вводити не потрібно. */
    again(code, userId) {
      const g = own(code, userId);
      if (g.phase !== 'end') fail(409, $('Спершу завершіть цю гру'));
      deal(g); for (const p of g.players.values()) Object.assign(p, { score: 0, streak: 0, answer: null, log: [] });
      clearTimeout(g.old); g.old = setTimeout(() => close(g), LIFE); g.old.unref();
      push(g);
    },
    kick(code, userId, id) {
      const g = own(code, userId), p = [...g.players.values()].find((x) => x.id === id) ?? fail(404, $('Учня не знайдено'));
      g.players.delete(p.token); byToken.delete(p.token);
      if (p.out) { write(p.out, { phase: 'gone' }); p.out.end(); }
      if (!allIn(g)) push(g);
    },
    stop(code, userId) { const g = own(code, userId); for (const p of g.players.values()) if (p.out) write(p.out, { phase: 'gone' }); close(g); },
    join(code, name) {
      const g = find(code);
      if (g.phase === 'end') fail(409, $('Ця гра вже завершилася'));
      if (g.players.size >= MAX_PLAYERS) fail(409, $('У грі вже забагато учасників'));
      if ([...g.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) fail(409, $('Таке ім’я вже є у грі. Додайте прізвище або першу літеру'));
      const p = { token: randomBytes(16).toString('hex'), id: (g.last = (g.last ?? 0) + 1), name, score: 0, streak: 0, answer: null, log: [], out: null, left: 0 };
      g.players.set(p.token, p); byToken.set(p.token, g); push(g);
      return { token: p.token };
    },
    play(ctx, token) {
      const g = byToken.get(token) ?? fail(404, $('Гру завершено')), p = g.players.get(token);
      const out = stream(ctx, () => { if (p.out !== out) return; p.out = null; p.left = Date.now(); if (!games.has(g.code)) return; toHosts(g); setTimeout(() => games.has(g.code) && allIn(g), grace + 20).unref(); });
      p.out?.end(); p.out = out; push(g);
    },
    answer(token, v) {
      const g = byToken.get(token) ?? fail(404, $('Гру завершено')), p = g.players.get(token);
      if (g.phase !== 'ask') fail(409, $('Час вийшов'));
      if (p.answer) return;
      const q = question(g);
      if (q.options && !q.options.some((o) => o.v === v)) fail(400, $('Немає такого варіанта'));
      if (!v || v.length > 1200) fail(400, $('Впишіть відповідь'));
      const { answer, also } = g.items[q.i], correct = isCorrect(g.type, answer, v, also), share = Math.max(0, g.until - Date.now()) / (g.seconds * 1000);
      p.streak = correct ? p.streak + 1 : 0;
      // 500 за правильну відповідь, до 500 за швидкість і до 250 за серію.
      const gain = correct ? Math.round(500 + 500 * share) + Math.min(5, p.streak - 1) * 50 : 0;
      p.answer = { v, correct, gain }; p.score += gain;
      if (allIn(g)) return;
      // Доки триває запитання, чужа відповідь нічого не змінює на екранах інших учнів.
      toHosts(g); if (p.out) write(p.out, forPlayer(g, p));
    },
  };
}
