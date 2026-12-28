"""Кладе рендери Blender на сайт. python3 tools/publish.py <рендери сцен> <клітинки> <предмети>; далі python3 tools/avif.py і node tools/og.mjs"""
import shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image
PUB = Path(__file__).resolve().parent.parent / 'public'
scenes, cells, things = map(Path, sys.argv[1:4])

def strip(im, low, to):
    """Верхня або нижня третина стола, що до середини поступово прозорішає."""
    H = round(im.height * .34); a = np.asarray(im.convert('RGBA')).astype(np.float32).copy(); a = a[-H:] if low else a[:H]; y = (np.arange(H) + .5) / H; y = y if low else 1 - y
    a[..., 3] *= np.clip(y / .24, 0, 1)[:, None]; Image.fromarray(a.round().astype(np.uint8)).save(PUB / 'bg' / f'{to}.webp', quality=88, method=6)

n = 0
for f in sorted(scenes.glob('*.png')):
    im = Image.open(f); n += 1
    if f.stem == 'zoshyt-v': strip(im, 0, 'zoshyt-top'); strip(im, 1, 'zoshyt-bottom'); continue
    if f.stem == 'cloud' or f.stem[0] == '1': im.save(PUB / ('bg' if f.stem == 'cloud' else 'pics') / f'{f.stem}.webp', quality=88, method=6); continue
    im = im.convert('RGB'); im.save(PUB / 'bg' / f'{f.stem}.webp', quality=82, method=6); im.resize((560, 315), Image.LANCZOS).save(PUB / 'bg' / f'{f.stem}-s.webp', quality=82, method=6)
for src, to in ((cells, 'bg'), (things, 'game')):
    for f in sorted(src.glob('*.webp')): shutil.copy(f, PUB / to / f.name); n += 1
# Тінь і сітка плаката розчиняються, не доходячи до країв картинки. Самі острівці лишаються цілими.
if (cells / 'board.webp').exists():
    a = np.asarray(Image.open(cells / 'board.webp').convert('RGBA')).astype(np.float32).copy(); h, w = a.shape[:2]; x = np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * .09); y = np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * .06)
    f = np.clip(np.minimum(x[None], y[:, None]), 0, 1); f = f * f * (3 - 2 * f); solid = np.clip((a[..., 3] - 150) / 60, 0, 1); a[..., 3] *= f + (1 - f) * solid; Image.fromarray(a.round().astype(np.uint8)).save(PUB / 'bg' / 'board.webp', quality=88, method=6)
band = PUB / 'game' / 'band-0.webp'
if (things / 'band-0.webp').exists(): im = Image.open(band).convert('RGBA'); im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()).save(PUB / 'game' / 'band-icon.webp', quality=90, method=6)
print(n)
