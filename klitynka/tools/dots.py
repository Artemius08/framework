# Контури картинок для вправи «З’єднай крапки»: обводить силует і лишає найважливіші точки.
# Запуск: python3 tools/dots.py  →  public/js/dots.js
import json, math, os, re
from PIL import Image, ImageFilter
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
PICS = '🐟 🐬 🐘 🐢 🦆 🐌 🦋 🐱 🐰 🐻 🐳 🐧 🦉 🐸 🐤 🐓 🐿 🦔 🐙 🍎 🍐 🍓 🍄 🥕 🍌 🎃 🍦 🌳 🌲 🌷 🌵 🍁 🌻 🏠 🚗 🚌 🚂 🚀 ⛵ 🚢 ✈ 🚁 🚜 🚚 🎈 ⭐ ❤ 🌙 ⚡ 🔑 🎁 🔔 👢 👕 👖 👗 🧥 👒 ⚓ 🎸 🧸 🪁 💡 🦷'.split()
MOST, GAP = 20, 9  # найбільше точок і найменша відстань між ними: номери поруч не мають злипатися


def outline(mask):
    """Обхід межі силуету за годинниковою стрілкою (правило Мура)."""
    h, w = mask.shape
    ys, xs = np.nonzero(mask)
    k = np.lexsort((xs, ys))[0]
    start = (xs[k], ys[k])
    around = [(-1, 0), (-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1)]
    at, back, out = start, 0, []
    while True:
        out.append(at)
        for i in range(1, 9):
            j = (back + i) % 8
            x, y = at[0] + around[j][0], at[1] + around[j][1]
            if 0 <= x < w and 0 <= y < h and mask[y, x]:
                back, at = (j + 5) % 8, (x, y)
                break
        if (at == start and len(out) > 2) or len(out) > 9000: return out


def biggest(mask):
    """Лише найбільша суцільна пляма: дрібні відблиски контуру не псують."""
    left, best = mask.copy(), None
    while left.any():
        y, x = np.argwhere(left)[0]
        seen, line = np.zeros_like(mask), [(y, x)]
        left[y, x] = False
        while line:
            y, x = line.pop(); seen[y, x] = True
            for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= a < mask.shape[0] and 0 <= b < mask.shape[1] and left[a, b]: left[a, b] = False; line.append((a, b))
        if best is None or seen.sum() > best.sum(): best = seen
    return best


def area(a, b, c): return abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2


def crossed(p):
    """Чи перетинає контур сам себе."""
    n, side = len(p), lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    for i in range(n):
        for j in range(i + 2, n):
            if i == 0 and j == n - 1: continue
            a, b, c, d = p[i], p[(i + 1) % n], p[j], p[(j + 1) % n]
            if side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0: return True
    return False


def weigh(points):
    """Прибирає найменш помітні точки одну за одною; повертає ті, що лишилися, з порядком важливості."""
    p, order = list(points), []
    while len(p) > 3:
        n = len(p)
        # Точка мало важить, якщо майже лежить на лінії між сусідами або стоїть надто близько до сусідньої.
        def cost(i):
            a, b, c = p[i - 1], p[i], p[(i + 1) % n]
            near = min(math.dist(b, q) for k, q in enumerate(p) if k != i)
            return area(a, b, c) * (1 if near > GAP + 1 else (near / (GAP + 1)) ** 3 * 0.5)
        i = next((i for i in sorted(range(n), key=cost) if n > 30 or not crossed(p[:i] + p[i + 1:])), 0)
        order.append(p.pop(i))
    return p + order[::-1]


found, bad = {}, []
for pic in PICS:
    name = '-'.join(f'{ord(c):x}' for c in pic)
    f = os.path.join(ROOT, 'pics', name + '.webp')
    if not os.path.exists(f): bad.append(pic); continue
    im = Image.open(f).convert('RGBA').resize((200, 200), Image.LANCZOS)
    # Заклеюємо вузькі щілини (між ніжками) і зрізаємо тонке (вусики, мотузки): таке крапками не обвести.
    a = Image.new('L', (240, 240)); a.paste(im.getchannel('A').point(lambda v: 255 if v > 110 else 0), (20, 20))
    a = a.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MinFilter(15)).filter(ImageFilter.MinFilter(11)).filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(2))
    mask = biggest(np.array(a.crop((20, 20, 220, 220))) > 127)
    line = [(x / 2, y / 2) for x, y in outline(mask)]
    # Рівномірно проріджуємо, потім лишаємо найважливіші.
    step = max(1, len(line) // 160)
    ranked = weigh(line[::step])
    apart = lambda n: min(math.dist(a, b) for i, a in enumerate(ranked[:n]) for b in ranked[:i])
    many = max((n for n in range(6, MOST + 1) if apart(n) >= GAP), default=0)
    ring = lambda n: [q for q in line[::step] if q in ranked[:n]]
    if many < 12 or crossed(ring(10)) or crossed(ring(many)): bad.append(f'{pic}{many}'); continue
    ranked = ranked[:many]
    keep = {q: i for i, q in enumerate(ranked)}
    ring = ring(many)
    found[pic] = ' '.join(f'{x:g},{y:g},{keep[(x, y)]}' for x, y in ring)
with open(os.path.join(ROOT, 'js', 'dots.js'), 'w', encoding='utf8') as f:
    f.write('// Створено tools/dots.py: контури картинок. Кожна точка — x, y (у частках картинки 100×100) і місце за важливістю: щоб узяти 10 крапок, досить лишити ті, чиє місце менше за 10.\n')
    f.write('export const SHAPES = ' + json.dumps(found, ensure_ascii=False, indent=2).replace('\n  ', '\n  ') + ';\n')
print(len(found), 'не підійшли:', *bad)
