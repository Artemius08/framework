# Легші копії фонів. Сервер віддає .avif замість .webp браузерам, що вміють його читати. Запуск: python3 tools/avif.py [назви]
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

BG = Path(__file__).resolve().parent.parent / 'public' / 'bg'
def small(name, to, width):
    im = Image.open(BG / f'{name}.webp'); im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(BG / f'{to}.webp', quality=80, method=6)
def run(f):
    out = f.with_suffix('.avif'); im = Image.open(f)
    im.save(out, quality=58 if im.width > 1500 else 62, speed=4)
    if out.stat().st_size > f.stat().st_size * .85: out.unlink(); return f'{f.stem}: без змін'
    return f'{f.stem}: {f.stat().st_size // 1024} → {out.stat().st_size // 1024} КБ'
if __name__ == '__main__':
    want = sys.argv[1:]
    small('board', 'board-s', 1000)
    for f in sorted(BG.glob('tile-*.webp')):
        if not f.stem.endswith('-s'): small(f.stem, f'{f.stem}-s', 280)
    with ProcessPoolExecutor(4) as pool: print('\n'.join(pool.map(run, [f for f in sorted(BG.glob('*.webp')) if not want or f.stem in want])))
