// Сітки для кросворда й пошуку слів.

/** Один спосіб розкласти слова: lead — яке за довжиною слово лягає першим, turn — чи стоїть воно сторчма, pull — як сильно тримаємося купи, side — наскільки ширина гірша за висоту. */
function lay(words, lead, turn, pull, side) {
  const grid = new Map(), key = (x, y) => `${x},${y}`, places = [];
  const box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let alone = 0;
  const put = (i, x, y, down) => {
    [...words[i]].forEach((ch, k) => {
      const cx = down ? x : x + k, cy = down ? y + k : y, c = grid.get(key(cx, cy)) ?? { ch, x: cx, y: cy, dirs: new Set() };
      c.dirs.add(down); grid.set(key(cx, cy), c);
      box.x0 = Math.min(box.x0, cx); box.y0 = Math.min(box.y0, cy); box.x1 = Math.max(box.x1, cx); box.y1 = Math.max(box.y1, cy);
    });
    places[i] = { x, y, down, len: [...words[i]].length };
  };
  const fit = (w, x, y, down) => {
    const n = w.length, dx = down ? 0 : 1, dy = down ? 1 : 0;
    if (grid.has(key(x - dx, y - dy)) || grid.has(key(x + dx * n, y + dy * n))) return -1;
    let cross = 0;
    for (let k = 0; k < n; k++) {
      const cx = x + dx * k, cy = y + dy * k, c = grid.get(key(cx, cy));
      if (c) { if (c.ch !== w[k] || c.dirs.has(down)) return -1; cross++; } else if (grid.has(key(cx + dy, cy + dx)) || grid.has(key(cx - dy, cy - dx))) return -1;
    }
    return cross;
  };
  let rest = words.map((_, i) => i).sort((a, b) => [...words[b]].length - [...words[a]].length);
  put(rest.splice(lead, 1)[0], 0, 0, turn);
  while (rest.length) {
    let best = null;
    for (const i of rest) {
      const w = [...words[i]];
      for (const c of grid.values()) {
        if (c.dirs.size > 1) continue;
        for (let k = 0; k < w.length; k++) {
          if (w[k] !== c.ch) continue;
          const down = !c.dirs.has(true), x = down ? c.x : c.x - k, y = down ? c.y - k : c.y;
          const W = Math.max(box.x1, down ? x : x + w.length - 1) - Math.min(box.x0, x) + 1, H = Math.max(box.y1, down ? y + w.length - 1 : y) - Math.min(box.y0, y) + 1;
          // Що ширша сітка, то дрібніші клітинки на телефоні, тож ростемо насамперед усередину.
          const most = w.length * 14 - pull * (W * side + H) + w.length;
          if (best && most <= best.score) continue;
          const cross = fit(w, x, y, down);
          if (cross < 1) continue;
          const score = cross * 14 - pull * (W * side + H) + w.length;
          if (!best || score > best.score) best = { i, x, y, down, score };
        }
      }
    }
    if (best) put(best.i, best.x, best.y, best.down); else { alone++; best = { i: rest[0] }; put(rest[0], box.x0, box.y1 + 2, false); }
    rest = rest.filter((i) => i !== best.i);
  }
  const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1;
  // Яка завбільшки вийде клітинка на телефоні (там тисне ширина) і на ноутбуці (там тисне висота).
  const size = Math.min(44, 346 / w) * Math.min(44, 560 / w, 590 / h);
  return { places, box, w, h, score: size / (1 + alone * .3) };
}
const known = new Map();
/** Розкладає слова так, щоб вони перетиналися. Слово, якому не знайшлося перетину, стає окремо внизу. Пробуємо кілька способів і беремо той, де клітинки вийдуть найбільші. */
export function crossword(words) {
  const id = words.join('|'), was = known.get(id);
  if (was) return was;
  let best = null;
  const leads = [0, 1, 2].filter((k) => k < words.length);
  for (const side of [1, 1.6]) for (const pull of [1.3, 2.6]) for (const lead of leads) for (const turn of [false, true]) { const g = lay(words, lead, turn, pull, side); if (!best || g.score > best.score) best = g; }
  const { places, box } = best;
  for (const p of places) { p.x -= box.x0; p.y -= box.y0; }
  const starts = [...new Set(places.map((p) => p.y * 1000 + p.x))].sort((a, b) => a - b);
  for (const p of places) p.n = starts.indexOf(p.y * 1000 + p.x) + 1;
  const made = { w: best.w, h: best.h, places };
  if (known.size > 200) known.clear();
  known.set(id, made);
  return made;
}

const DIRS = [[1, 0], [0, 1], [1, 1]];
export function wordsearch(words, rng) {
  const longest = Math.max(...words.map((w) => [...w].length)), total = words.reduce((n, w) => n + [...w].length, 0);
  const filler = /[а-яіїєґ]/.test(words.join('')) ? 'авеиоунтсрлкдпмзбіяй' : 'aeiotnsrhldcumpgb';
  for (let size = Math.max(8, longest, Math.ceil(Math.sqrt(total * 1.8))), tries = 0; ; tries++) {
    if (tries && tries % 12 === 0) size++;
    const g = Array(size * size).fill(null);
    const ok = [...words].sort((a, b) => b.length - a.length).every((w) => {
      const ch = [...w];
      for (let k = 0; k < 160; k++) {
        const [dx, dy] = DIRS[Math.floor(rng() * 3)], x = Math.floor(rng() * (size - dx * (ch.length - 1))), y = Math.floor(rng() * (size - dy * (ch.length - 1)));
        const at = ch.map((_, i) => (y + dy * i) * size + x + dx * i);
        if (at.some((p, i) => p >= g.length || x + dx * i >= size || (g[p] && g[p] !== ch[i]))) continue;
        at.forEach((p, i) => { g[p] = ch[i]; });
        return true;
      }
      return false;
    });
    if (ok) return { size, grid: g.map((c) => c ?? filler[Math.floor(rng() * filler.length)]).join('') };
  }
}
