"""Кафе над річкою: 24 × 22 м, рівні 1–5."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
WALL, WOOD, WHITE, TILE, GREEN = '#fbeed2', '#8a5a34', '#fbf7ec', '#c04a30', '#3f8a4a'

def table(m, x, z, c='#e2503b', k=1):
    """столик із чотирма стільцями під парасолею"""
    y = .3; m.cyl('#fffaf0', .75, .75, .08, x, y + .78, z, 22).cyl('#7b868c', .07, .07, .8, x, y, z, 8).cyl('#7b868c', .35, .38, .06, x, y, z, 14)
    for dx, dz in ((1.1, 0), (-1.1, 0), (0, 1.1), (0, -1.1)):
        m.box(('wood', '#b9783f'), .5, .08, .5, x + dx, y + .46, z + dz).box(('wood', '#b9783f'), .08 if dx else .5, .55, .5 if dx else .08, x + dx * 1.2, y + .5, z + dz * 1.2)
        for a in (-.2, .2): m.box('#5a4630', .06, .46, .06, x + dx + a, y, z + dz + a)
    m.cyl('#fff8ec', .05, .05, 2.5, x, y, z, 8); n = 8
    for i in range(n):
        a, b = (i * math.tau / n, (i + 1) * math.tau / n); R, h0, h1 = 1.75, y + 2.05, y + 2.75
        m.poly(c if i % 2 else '#fff8ec', [(x + math.sin(a) * R, h0, z + math.cos(a) * R), (x + math.sin(b) * R, h0, z + math.cos(b) * R), (x, h1, z)])
    m.ball(c, .12, x, y + 2.8, z, n=10)

def build(m):
    m.yard(24, 22, '#7fae45', 'grass')
    X, Z, W, D, H = -4, -4.6, 12, 8.6, 4; E, F = X + W / 2, Z + D / 2
    m.body(('plain', WALL), W, H, D, X, .1, Z, ('brick', '#a06a4c'), 1, WOOD)
    m.gable(('tile', TILE), W, D, X, H + .1, Z, 3.6, ('plank', '#c98b52'))
    for x in (X - 4, X - 1.4, X + 3.4): m.win('x', 1.6, 1.5, x, 1.5, F, 2); m.flowers(x, F + .4, 1.7, .35)
    m.door('x', 1.4, 2.5, X + 1, .2, F, GREEN); m.wins('z', (-2.2, 2.2), 1.5, 1.5, E, 1.5, Z); m.win('z', 1.3, 1.2, E, 5, Z, 2)
    m.body(('brick', '#a5543c'), 1.3, 9, 1.3, X - 3.4, .1, Z - 1.6, None).box(WHITE, 1.6, .25, 1.6, X - 3.4, 9, Z - 1.6).box('#22282c', .8, .2, .8, X - 3.4, 9.2, Z - 1.6)
    # мансардне віконце
    m.box(('plain', WALL), 2, 1.7, 2.2, X + 1, 5, Z + 2.2).win('x', 1.2, 1, X + 1, 5.3, Z + 3.3, cols=2, sill=False); m.box(('tile', TILE), 2.5, .16, 2.9, X + 1, 6.75, Z + 2.1, rx=.18)
    # вивіска на даху
    m.box(GREEN, 5.4, 1.15, .18, -7.2, 4.45, -.55).box('#f0c45a', 5.6, .1, .24, -7.2, 5.6, -.55).box('#f0c45a', 5.6, .1, .24, -7.2, 4.38, -.55)
    # тераса
    m.box(('plank', '#c89a62'), 15.4, .2, 6.6, -3.9, .12, 3.4, top=('plank', '#c89a62')); m.fence(-11.5, 6.6, -5.2, 6.6, WHITE, 1).fence(-2.6, 6.6, 3.7, 6.6, WHITE, 1)
    for x, c in ((-9.4, '#e2503b'), (-5.4, '#f0a928'), (-.6, '#3f9a4a')): table(m, x, 4, c)
    # рівень 2: друга тераса
    m.at(1, 1).lawn(6, 9.4, 8, .4).tree(6.8, -2.4, 1.15).tree(9.4, 1.2, 1.05).bush(6.6, 2.6, .8).flowers(8.6, 4, 3, 1)
    m.at(2).box(('plank', '#c89a62'), 6.6, .2, 9.4, 7.9, .12, 1.6, top=('plank', '#c89a62')).fence(11, -2.9, 11, 6.2, WHITE, 1).fence(4.8, 6.2, 11, 6.2, WHITE, 1)
    for x, z, c in ((7.8, 3.6, '#2f7fd0'), (7.8, -.6, '#e2503b')): table(m, x, z, c)
    # рівень 3: скляна веранда
    m.at(1, 2).tree(6, -7.6, 1.25).tree(9.6, -6.4, 1.1, '#5a9a35').bush(7.8, -5, .8)
    m.at(3).box(('brick', '#a06a4c'), 8.4, .8, 6, 7, .1, -6.4).flat(8.4, 6, 7, 3.9, -6.4, WHITE, '#8fb6c4', .45)
    for i in range(5): m.pane(1.5, 2.8, .14, 3.7 + i * 1.66, .95, -3.42); m.box(WHITE, .14, 3.1, .22, 2.9 + i * 1.66, .85, -3.4)
    for i in range(4): m.pane(.14, 2.8, 1.3, 11.2, .95, -8.6 + i * 1.46); m.box(WHITE, .22, 3.1, .14, 11.2, .85, -9.3 + i * 1.46)
    m.box(WHITE, .2, 3.1, .2, 11.2, .85, -3.4)
    # рівень 4: зала з другим дахом
    m.at(4).box(('plain', WALL), 7, 2.2, 5, 7, 3.9, -6.5).gable(('tile', TILE), 7, 5, 7, 6.1, -6.5, 2.4, ('plank', '#c98b52')).wins('x', (-2, 0, 2), 1.3, 1.2, 7, 4.5, -4, cols=2, sill=False).win('z', 2, 1.2, 10.5, 4.5, -6.5, cols=3, sill=False)
    # рівень 5: альтанка й ліхтарики
    m.at(1, 4).lawn(6, 2.6, 7.6, 8.9).flowers(7.6, 8.9, 5, 1.6)
    m.at(5)
    for i in range(6): a = i * math.tau / 6; m.cyl(WHITE, .11, .11, 2.7, 8 + math.sin(a) * 1.75, .3, 8.6 + math.cos(a) * 1.75, 10)
    m.cyl(('plank', '#c89a62'), 2.1, 2.2, .22, 8, .12, 8.6, 6).cyl(('tile', GREEN), .1, 2.5, 1.5, 8, 3, 8.6, 6).ball('#f0a928', .2, 8, 4.6, 8.6, n=12)
    # сад і доріжка
    m.at(1).box(('pave', '#d8cba9'), 2.2, .07, 4.4, -3.9, .16, 8.7)
    m.flowers(-8.4, 8.9, 5, 1.5).hedge(-11.2, 10.2, -5.6, 10.2, .5).flowers(.7, 8.9, 4.6, 1.5).hedge(-2.2, 10.2, 3.4, 10.2, .5).tree(-11, -8.6, 1).bush(-11, -5, .8).bush(-11, -2.6, .7)

run('cafe', build)
