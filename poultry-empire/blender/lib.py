"""Конструктор моделей для гри: геометрія -> розгортка -> запікання кольору й тіней у Cycles -> assets/*.js

Координати як у грі: x праворуч-вниз екрана, y вгору, z ліворуч-вниз; лицьова стіна дивиться на +z, бічна на +x.
Камера в грі не обертається, тому текстуру отримують лише грані, повернуті до неї.
"""
import bpy, math, random, base64, json, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler

VIEW = Vector((1, 1.12, 1)).normalized()
RX, RY = Vector((1, 0, -1)).normalized(), VIEW.cross(Vector((1, 0, -1)).normalized())
SIZE = 2048

# ---------- матеріали ----------
def lin(h):
    h = h.lstrip('#'); return tuple((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))

class Nodes:
    """Короткі обгортки над вузлами шейдера."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
    def n(s, kind, inp=None, out=0, **kw):
        o = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(o, k, v)
        for k, v in (inp or {}).items():
            i = o.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            else: i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and len(getattr(i, 'default_value', ())) == 4 else v
        return o.outputs[out]
    def math(s, op, a, b=0, c=0): return s.n('Math', {0: a, 1: b, 2: c}, operation=op)
    def mix(s, f, a, b, mode='MIX'):
        o = s.t.nodes.new('ShaderNodeMix'); o.data_type = 'RGBA'; o.blend_type = mode
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, o.inputs[i])
            else: o.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return o.outputs[2]
    def smooth(s, v, a, b, lo=0., hi=1.): return s.n('MapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': lo, 'To Max': hi}, interpolation_type='SMOOTHSTEP')
    def noise(s, vec, scale, detail=4): return s.n('TexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail})
    def scale(s, vec, k): return s.n('Mapping', {'Vector': vec, 'Scale': k})

MATS = {}
def material(key):
    """key = (вид, колір[, другий колір])"""
    if key in MATS: return MATS[key]
    kind, col = key[0], lin(key[1]); c2 = lin(key[2]) if len(key) > 2 else None
    N = Nodes('_'.join(key)); uv = N.n('UVMap', uv_map='pat'); geo = N.t.nodes.new('ShaderNodeNewGeometry'); pos = geo.outputs['Position']
    sep = N.t.nodes.new('ShaderNodeSeparateXYZ'); N.t.links.new(uv, sep.inputs[0]); u, v = sep.outputs[0], sep.outputs[1]
    pz = N.t.nodes.new('ShaderNodeSeparateXYZ'); N.t.links.new(pos, pz.inputs[0]); up = pz.outputs[2]
    big = N.smooth(N.noise(pos, .5), .3, .7, .9, 1.08); fine = N.smooth(N.noise(pos, 9), .3, .7, .95, 1.05); amount = N.math('MULTIPLY', big, fine)
    c = col
    line = lambda x, period, w: N.smooth(N.math('PINGPONG', x, period / 2), 0, w, 1, 0)   # тонка лінія з кроком period
    if kind == 'brick':
        b = N.t.nodes.new('ShaderNodeTexBrick'); N.t.links.new(uv, b.inputs['Vector'])
        for k, val in {'Color1': (*(x * 1.18 for x in col), 1), 'Color2': (*(x * .68 for x in col), 1), 'Mortar': (*lin('#c9bda8'), 1), 'Scale': 1., 'Mortar Size': .022, 'Mortar Smooth': .3, 'Brick Width': .52, 'Row Height': .2}.items(): b.inputs[k].default_value = val
        c = b.outputs[0]
    elif kind == 'pave':
        b = N.t.nodes.new('ShaderNodeTexBrick'); N.t.links.new(uv, b.inputs['Vector']); b.offset = 0
        for k, val in {'Color1': (*(x * 1.08 for x in col), 1), 'Color2': (*(x * .9 for x in col), 1), 'Mortar': (*(x * .6 for x in col), 1), 'Scale': 1., 'Mortar Size': .025, 'Mortar Smooth': .4, 'Brick Width': 1.1, 'Row Height': 1.1}.items(): b.inputs[k].default_value = val
        c = N.mix(N.smooth(N.noise(pos, .9), .52, .7, 0, .35), b.outputs[0], tuple(x * .6 for x in col))
    elif kind == 'tile':     # черепиця: кожен ряд темніє під наступним
        b = N.t.nodes.new('ShaderNodeTexBrick'); N.t.links.new(uv, b.inputs['Vector'])
        for k, val in {'Color1': (*(x * 1.2 for x in col), 1), 'Color2': (*(x * .74 for x in col), 1), 'Mortar': (*(x * .42 for x in col), 1), 'Scale': 1., 'Mortar Size': .018, 'Mortar Smooth': .5, 'Brick Width': .42, 'Row Height': .36}.items(): b.inputs[k].default_value = val
        c = b.outputs[0]; amount = N.math('MULTIPLY', amount, N.smooth(N.math('FRACT', N.math('DIVIDE', v, .36)), 0, 1, 1.16, .84))
    elif kind == 'rib':      # профнастил
        w = N.n('Math', {0: N.math('MULTIPLY', u, math.tau / .36)}, operation='SINE'); amount = N.math('MULTIPLY', amount, N.smooth(w, -.9, .9, .8, 1.1)); amount = N.math('MULTIPLY', amount, N.math('SUBTRACT', 1, N.math('MULTIPLY', line(v, 2.4, .05), .25)))
    elif kind == 'seam':     # фальцева покрівля
        a = N.math('PINGPONG', u, .26); amount = N.math('MULTIPLY', amount, N.smooth(a, 0, .05, 1.35, 1)); s2 = N.math('PINGPONG', N.math('ADD', u, -.06), .26); amount = N.math('MULTIPLY', amount, N.smooth(s2, 0, .06, .62, 1))
        amount = N.math('MULTIPLY', amount, N.smooth(N.noise(N.scale(uv, (3, .35, 1)), 2), .35, .75, .86, 1.08))
    elif kind == 'panel':    # сендвіч-панелі
        amount = N.math('MULTIPLY', amount, N.math('SUBTRACT', 1, N.math('ADD', N.math('MULTIPLY', line(v, 1.1, .035), .3), N.math('MULTIPLY', line(u, 3, .03), .22))))
    elif kind == 'plank':
        g = N.noise(N.scale(uv, (.7, 9, 1)), 3); amount = N.math('MULTIPLY', N.smooth(g, .3, .7, .72, 1.15), N.math('SUBTRACT', 1, N.math('MULTIPLY', line(v, .3, .03), .5)))
    elif kind == 'wood': amount = N.smooth(N.noise(N.scale(uv, (1, 6, 1)), 3), .3, .7, .7, 1.15)
    elif kind == 'door':     # секційні ворота
        amount = N.math('MULTIPLY', amount, N.math('SUBTRACT', 1, N.math('MULTIPLY', line(v, .5, .045), .42)))
    elif kind == 'asphalt':
        c = N.mix(N.smooth(N.noise(pos, .7, 6), .5, .68, 0, .5), col, tuple(x * .66 for x in col)); amount = N.smooth(N.noise(pos, 22, 2), .3, .7, .84, 1.14)
        cr = N.t.nodes.new('ShaderNodeTexVoronoi'); cr.feature = 'DISTANCE_TO_EDGE'; N.t.links.new(N.n('Mapping', {'Vector': pos, 'Scale': (.16, .16, .16)}), cr.inputs['Vector']); amount = N.math('MULTIPLY', amount, N.smooth(cr.outputs[0], 0, .008, .78, 1))
    elif kind == 'roofing':  # рулонна покрівля з гравієм
        amount = N.math('MULTIPLY', N.smooth(N.noise(pos, 14, 2), .3, .7, .86, 1.12), N.math('SUBTRACT', 1, N.math('MULTIPLY', line(v, 1.6, .05), .22))); c = N.mix(N.smooth(N.noise(pos, .45, 5), .5, .7, 0, .45), col, tuple(x * .62 for x in col))
    elif kind == 'straw':
        c = N.mix(N.smooth(N.noise(pos, 1.3, 5), .4, .65), col, c2 or tuple(x * .55 for x in col)); amount = N.smooth(N.noise(N.n('Mapping', {'Vector': pos, 'Scale': (3, 9, 3), 'Rotation': (0, 0, .6)}), 5), .3, .7, .68, 1.3)
    elif kind == 'grass':
        c = N.mix(N.smooth(N.noise(pos, .7, 5), .38, .65), col, c2 or tuple(x * .62 for x in col)); amount = N.smooth(N.noise(N.n('Mapping', {'Vector': pos, 'Scale': (4, 4, 4)}), 3, 5), .3, .7, .66, 1.28)
    elif kind == 'leaf':
        vr = N.t.nodes.new('ShaderNodeTexVoronoi'); vr.inputs['Scale'].default_value = 5.5; N.t.links.new(pos, vr.inputs['Vector']); c = N.mix(N.smooth(vr.outputs['Distance'], .1, .75), tuple(min(1, x * 1.5) for x in col), tuple(x * .38 for x in col)); amount = N.smooth(up, 0, 1.2, .72, 1.12)
    elif kind == 'cells':    # сонячна панель
        c = N.mix(N.math('MAXIMUM', line(u, .36, .022), line(v, .36, .022)), N.mix(N.smooth(N.math('FRACT', N.math('MULTIPLY', N.math('ADD', u, v), .22)), .35, .65), col, tuple(x * 2.2 for x in col)), lin('#9cb6d8'))
    elif kind == 'hazard': c = N.mix(N.math('GREATER_THAN', N.math('FRACT', N.math('MULTIPLY', N.math('ADD', u, v), 1.6)), .5), lin('#f2b81f'), lin('#23282c'))
    elif kind == 'grille': amount = N.math('MULTIPLY', amount, N.smooth(N.math('PINGPONG', v, .07), 0, .05, .45, 1.1))
    elif kind == 'ring':     # гофрований силос
        w = N.n('Math', {0: N.math('MULTIPLY', v, math.tau / .24)}, operation='SINE'); amount = N.math('MULTIPLY', amount, N.smooth(w, -.9, .9, .82, 1.08)); amount = N.math('MULTIPLY', amount, N.math('SUBTRACT', 1, N.math('MULTIPLY', line(v, 1.2, .03), .28)))
    if kind in ('brick', 'rib', 'panel', 'plank', 'door', 'plain', 'ring'):   # бруд біля землі й патьоки
        streak = N.smooth(N.noise(N.scale(uv, (2.2, .16, 1)), 2), .5, .8, 1, .86); amount = N.math('MULTIPLY', amount, streak); amount = N.math('MULTIPLY', amount, N.smooth(N.math('ADD', up, N.math('MULTIPLY', N.noise(pos, 1.6), -.9)), -.35, .7, .74, 1))
    # світлий кант на ребрах
    bv = N.n('Bevel', {'Radius': .055}, samples=6); d = N.n('VectorMath', {0: bv, 1: geo.outputs['True Normal']}, out=1, operation='DOT_PRODUCT')
    if kind not in ('grass', 'straw', 'leaf', 'asphalt', 'pave', 'roofing'): amount = N.math('MULTIPLY', amount, N.smooth(d, .72, 1, 1.32, 1))
    ao = N.n('AmbientOcclusion', {'Distance': 3.2}, out=1, samples=8); near = N.n('AmbientOcclusion', {'Distance': .5}, out=1, samples=6)
    sh = N.math('MULTIPLY', N.smooth(ao, -.1, .72), N.smooth(near, .15, .85, .66, 1))
    c = N.mix(1, c, N.n('CombineColor', {0: amount, 1: amount, 2: amount}), 'MULTIPLY'); c = N.mix(1, c, N.mix(sh, lin('#8d8aa0'), (1.12, 1.12, 1.1)), 'MULTIPLY')
    e = N.t.nodes.new('ShaderNodeEmission'); N.t.links.new(c, e.inputs[0]); o = N.t.nodes.new('ShaderNodeOutputMaterial'); N.t.links.new(e.outputs[0], o.inputs[0])
    im = N.t.nodes.new('ShaderNodeTexImage'); im.name = 'BAKE'; MATS[key] = N.m; return N.m

# ---------- геометрія ----------
class Model:
    def __init__(s, seed=3): s.F = []; s.charts = []; s.keys = []; s.glass = []; s.lv = (1, 5); s.R = random.Random(seed); s.fr = '#f4f1e8'
    def at(s, lo, hi=5): s.lv = (lo, hi); return s
    def key(s, m):
        m = m if isinstance(m, tuple) else ('plain', m)
        if m not in s.keys: s.keys.append(m)
        return s.keys.index(m)
    def chart(s, faces, m):
        """faces: [(точки, нормалі, координати розгортки, координати візерунка)]; невидимі грані не займають текстуру"""
        k = s.key(m); vis = [f for f in faces if (Vector(f[0][1]) - Vector(f[0][0])).cross(Vector(f[0][2]) - Vector(f[0][0])).dot(VIEW) > 1e-7]
        ci = None
        if vis:
            c = np.array([q for f in vis for q in f[2]]); lo, hi = c.min(0), c.max(0); ci = len(s.charts); s.charts.append((lo, hi - lo))
        for f in faces: s.F.append((f, k, ci if f in vis else None, s.lv))
    def box(s, m, w, h, d, x, y, z, ry=0, rx=0, rz=0, top=None):
        """y — низ коробки (без нахилу)"""
        M = Matrix.Translation((x, y + h / 2, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4(); r = M.to_3x3(); a, b, c = w / 2, h / 2, d / 2
        for n, U, V, o, hu, hv in (((1, 0, 0), (0, 0, -1), (0, 1, 0), a, c, b), ((-1, 0, 0), (0, 0, 1), (0, 1, 0), a, c, b), ((0, 1, 0), (1, 0, 0), (0, 0, -1), b, a, c), ((0, -1, 0), (1, 0, 0), (0, 0, 1), b, a, c), ((0, 0, 1), (1, 0, 0), (0, 1, 0), c, a, b), ((0, 0, -1), (-1, 0, 0), (0, 1, 0), c, a, b)):
            n, U, V = Vector(n), Vector(U), Vector(V); q = [(-hu, -hv), (hu, -hv), (hu, hv), (-hu, hv)]; P = [M @ (n * o + U * i + V * j) for i, j in q]; ctr = Vector((x, y + h / 2, z)); ou, ov = ctr.dot(U), ctr.dot(V)
            s.chart([(P, [r @ n] * 4, q, [(i + ou, j + ov) for i, j in q])], top if top and n.y > .5 else m)
        return s
    def poly(s, m, pts, uv=None):
        """плоский багатокутник, обхід проти годинникової"""
        P = [Vector(p) for p in pts]; n = (P[1] - P[0]).cross(P[2] - P[0]).normalized(); U = (P[1] - P[0]).normalized(); V = n.cross(U); q = [((p - P[0]).dot(U), (p - P[0]).dot(V)) for p in P]; s.chart([(P, [n] * len(P), q, uv or q)], m); return s
    def cyl(s, m, r2, r1, h, x, y, z, n=24, M=None, cap=None):
        """r2 — верхній радіус, r1 — нижній"""
        M = M or Matrix.Translation((x, y, z)); R3 = M.to_3x3(); L = math.hypot(h, r1 - r2); ny = (r1 - r2) / L; side = []; rm = max(r1, r2)
        for i in range(n):
            a = [i * math.tau / n + math.pi * .2, (i + 1) * math.tau / n + math.pi * .2]; C = [(math.sin(t), math.cos(t)) for t in a]
            P = [Vector((C[0][0] * r1, 0, C[0][1] * r1)), Vector((C[1][0] * r1, 0, C[1][1] * r1)), Vector((C[1][0] * r2, h, C[1][1] * r2)), Vector((C[0][0] * r2, h, C[0][1] * r2))]
            if r2 < 1e-4: P = P[:3]
            nn = [(R3 @ Vector((c[0], ny / max(1e-6, math.sqrt(1 - ny * ny)) , c[1]))).normalized() for c in (C[0], C[1], C[1], C[0])][:len(P)]; q = [(a[0] * rm, 0), (a[1] * rm, 0), (a[1] * rm, L), (a[0] * rm, L)][:len(P)]
            side.append(([M @ p for p in P], nn, q, [(i_, j + y) for i_, j in q]))
        s.chart(side, m)
        for r, yy, up in ((r2, h, 1), (r1, 0, -1)):
            if r > 1e-3:
                q = [(math.sin(i * math.tau / n) * r, math.cos(i * math.tau / n) * r) for i in range(n)][::up]; s.chart([([M @ Vector((a, yy, b)) for a, b in q], [R3 @ Vector((0, up, 0))] * n, q, q)], cap or m)
        return s
    def rod(s, m, a, b, r, n=8):
        a, b = Vector(a), Vector(b); d = b - a; return s.cyl(m, r, r, d.length, 0, 0, 0, n, Matrix.Translation(a) @ Vector((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4())
    def disc(s, m, r, t, x, y, z, axis='x', n=28, cap=None):
        M = Matrix.Translation((x, y, z)) @ Euler((0, 0, -math.pi / 2) if axis == 'x' else (math.pi / 2, 0, 0)).to_matrix().to_4x4(); return s.cyl(m, r, r, t, 0, 0, 0, n, M, cap)
    def ball(s, m, r, x, y, z, sy=1, n=14, rough=0):
        """куля; розгортка — проєкція на площину екрана"""
        k = n // 2; g = [[(1 + rough * (s.R.random() * 2 - 1)) if 0 < j < k else 1 for i in range(n)] for j in range(k + 1)]; faces = []; c = Vector((x, y, z))
        def p(i, j): t, f = i % n * math.tau / n, j * math.pi / k - math.pi / 2; q = r * g[j][i % n]; return Vector((math.cos(f) * math.sin(t) * q, math.sin(f) * q * sy, math.cos(f) * math.cos(t) * q))
        for j in range(k):
            for i in range(n):
                P = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]; P = [P[0], P[2], P[3]] if j == 0 else P[:3] if j == k - 1 else P; faces.append(([c + e for e in P], [Vector((e.x, e.y / sy / sy, e.z)).normalized() for e in P], [(e.dot(RX), e.dot(RY)) for e in P], [(e.x, e.y) for e in P]))
        s.chart(faces, m); return s
    # ---- складені деталі ----
    def pane(s, w, h, d, x, y, z): s.glass.append([round(v, 3) for v in (w, h, d, x, y, z)] + list(s.lv)); return s
    def win(s, axis, w, h, x, y, z, cols=2, sill=True):
        """вікно: x,z — точка на стіні, y — низ скла"""
        f = s.fr; X = axis == 'x'   # вісь, уздовж якої тягнеться вікно
        def b(m, l, hh, t, u, yy, out): s.box(m, l if X else t, hh, t if X else l, x + (u if X else out), yy, z + (out if X else u))
        for u in (-1, 1): b(f, .1, h + .2, .2, u * (w / 2 + .05), y - .1, .06)
        b(f, w, .1, .2, 0, y + h, .06); b(f, w, .1, .2, 0, y - .1, .06)
        s.pane(w if X else .12, h, .12 if X else w, x + (0 if X else .04), y, z + (.04 if X else 0))
        for i in range(1, cols): b(f, .07, h, .1, -w / 2 + i * w / cols, y, .08)
        if h > 1.25: b(f, w, .07, .1, 0, y + h * .66, .08)
        if sill: b('#d5d1c4', w + .4, .09, .36, 0, y - .19, .1)
        return s
    def wins(s, axis, us, w, h, x, y, z, **k):
        for u in us: s.win(axis, w, h, x + (u if axis == 'x' else 0), y, z + (u if axis == 'z' else 0), **k)
        return s
    def flat(s, w, d, x, y, z, trim='#e6e3da', top='#8f928d', ph=.6):
        """пласка покрівля з парапетом і карнизом"""
        s.box(('roofing', top), w - .3, .2, d - .3, x, y - .05, z)
        for q in (1, -1): s.box(trim, w + .24, ph, .3, x, y - .1, z + q * (d / 2 - .06)); s.box(trim, .3, ph, d - .4, x + q * (w / 2 - .06), y - .1, z)
        for q in (1, -1): s.box('#cfd4d4', w + .36, .07, .42, x, y - .1 + ph, z + q * (d / 2 - .06)); s.box('#cfd4d4', .42, .07, d - .5, x + q * (w / 2 - .06), y - .1 + ph, z)
        return s
    def body(s, m, w, h, d, x, y, z, base=('brick', '#8f6a58'), bh=.7, trim=None):
        s.box(m, w, h, d, x, y, z)
        if base: s.box(base, w + .16, bh, d + .16, x, y, z); s.box('#cfcabd', w + .24, .08, d + .24, x, y + bh, z)
        if trim:
            for a, b in ((1, 1), (1, -1), (-1, 1)): s.box(trim, .26, h - bh, .26, x + a * (w / 2 - .06), y + bh, z + b * (d / 2 - .06))
        return s
    def fan(s, r, x, y, z, frame='#eceff0'):
        s.box(frame, .22, r * 2.35, r * 2.35, x + .02, y - r * 1.175, z); s.disc('#2a3238', r, .06, x + .12, y, z)
        for i in range(5):
            a = i * math.tau / 5 + .3; s.box('#9aa6ad', .03, r * .82, r * .42, x + .2, y + math.sin(a) * r * .5 - r * .41, z + math.cos(a) * r * .5, rx=math.pi / 2 - a)
        s.disc('#d0d6d9', r * .2, .1, x + .18, y, z, n=14)
        for a in (0, math.pi / 2): s.box('#e3e7e8', .03, r * 2, .05, x + .27, y - r, z, rx=a)
        return s
    def vent(s, x, y, z, h=.8, r=.3):
        s.cyl('#b9c2c7', r, r, h, x, y, z, 16).cyl('#cfd6d9', .06, r * 1.75, .3, x, y + h + .12, z, 18); s.cyl('#59646b', r * .9, r * .9, .14, x, y + h, z, 12); return s
    def chimney(s, x, y, z, h=1.5, r=.5, c='#e8ecec'): s.cyl('#59646b', r * 1.25, r * 1.4, .3, x, y, z, 20).cyl(c, r, r, h, x, y + .2, z, 20).cyl('#b5442f', r * 1.06, r * 1.06, .22, x, y + h * .7, z, 20).cyl('#dfe4e5', r * 1.45, r * 1.05, .3, x, y + .2 + h, z, 20, cap='#22282c'); return s
    def ac(s, x, y, z, k=1):
        s.box('#dfe4e5', 1.9 * k, .95 * k, 1.4 * k, x, y + .15, z); s.box('#59646b', 1.7 * k, .16, 1.2 * k, x, y, z); s.box(('grille', '#aab4b9'), 1.6 * k, .6 * k, .06, x, y + .3 * k, z + .72 * k); s.box(('grille', '#aab4b9'), .06, .6 * k, 1.1 * k, x + .97 * k, y + .3 * k, z)
        s.cyl('#ccd3d6', .56 * k, .56 * k, .1, x, y + .15 + .95 * k, z, 22, cap='#2a3238')
        for i in range(4): s.box('#8d999f', .95 * k, .03, .13 * k, x, y + .26 + .95 * k, z, ry=i * math.pi / 4)
        return s
    def duct(s, pts, r=.3, c='#c4ccd0'):
        for a, b in zip(pts, pts[1:]): s.rod(c, a, b, r, 14)
        for p in pts[1:-1]: s.ball(c, r * 1.03, *p, n=12)
        for a, b in zip(pts, pts[1:]):
            a, b = Vector(a), Vector(b); L = (b - a).length
            for i in range(1, int(L / 1.8) + 1): q = a.lerp(b, i * 1.8 / L * .97); e = (b - a).normalized() * .06; s.rod('#96a2a8', q - e, q + e, r * 1.13, 14)
        return s
    def solar(s, x, y, z, w, d, tilt=.3, stand=True):
        nx, nz = max(1, round(w / 1.9)), max(1, round(d / 2.2))
        for i in range(nx):
            for j in range(nz):
                px, pz = x - w / 2 + (i + .5) * w / nx, z - d / 2 + (j + .5) * d / nz; W, D = w / nx - .14, d / nz - .2
                s.box('#dfe5e8', W, .08, D, px, y + .35, pz, rx=tilt, top=None); up = Vector((0, math.cos(tilt), math.sin(tilt))) * .05; s.box(('cells', '#123a80'), W - .1, .03, D - .1, px, y + .365 + up.y, pz + up.z, rx=tilt)
                if stand: s.box('#8c979f', .06, .55, .06, px - W * .4, y, pz - D * .35); s.box('#8c979f', .06, .55, .06, px + W * .4, y, pz - D * .35)
        return s
    def dock(s, x, z, c, y=.15):
        s.box('#20262b', 3, 3.5, .5, x, y, z + .2); s.box(('door', '#e9ecec'), 2.2, 2.7, .1, x, y + .45, z + .45); s.pane(.5, .26, .06, x - .5, y + 2.1, z + .5); s.pane(.5, .26, .06, x + .5, y + 2.1, z + .5)
        s.box(('hazard', '#000000'), .16, 2.9, .12, x - 1.3, y + .4, z + .46); s.box(('hazard', '#000000'), .16, 2.9, .12, x + 1.3, y + .4, z + .46)
        s.box(c, 3.2, .16, 1.7, x, y + 3.6, z + .8); s.box('#f4f1e8', 3.24, .2, .1, x, y + 3.58, z + 1.68)
        for q in (-1.3, 1.3): s.rod('#6c777d', (x + q, y + 4.3, z + .05), (x + q, y + 3.76, z + 1.45), .05, 6)
        s.box('#a7a79f', 2.7, .45, .9, x, y, z + .75); s.box('#7f8a90', 2.1, .06, .9, x, y + .45, z + .75)
        for q in (-1.05, 1.05): s.box('#181c1f', .3, .34, .16, x + q, y + .08, z + 1.25)
        return s
    def door(s, axis, w, h, x, y, z, c='#2f5f8f', glass=True):
        X = axis == 'x'; b = lambda m, l, hh, t, u, yy, o: s.box(m, l if X else t, hh, t if X else l, x + (u if X else o), yy, z + (o if X else u))
        b(s.fr, w + .28, h + .14, .16, 0, y, .04); b(('plain', c), w, h, .1, 0, y, .1)
        if glass: s.pane(w * .56 if X else .08, h * .42, .08 if X else w * .56, x + (0 if X else .14), y + h * .46, z + (.14 if X else 0))
        b('#d9dddd', .06, .3, .1, w * .36, y + h * .38, .18); b('#b4b1a6', w + .7, .14, .8, 0, y - .06, .4); b(c, w + .8, .12, 1.1, 0, y + h + .3, .5); return s
    def rail(s, x1, z1, x2, z2, y, c='#e2b325'):
        n = max(1, round(math.hypot(x2 - x1, z2 - z1) / 1.5))
        for i in range(n + 1): s.box(c, .07, .9, .07, x1 + (x2 - x1) * i / n, y, z1 + (z2 - z1) * i / n)
        for h in (.45, .88): s.rod(c, (x1, y + h, z1), (x2, y + h, z2), .04, 6)
        return s
    def ladder(s, x, y, z, h, axis='x', c='#e2b325'):
        a = axis == 'x'
        for q in (-.26, .26): s.box(c, .07, h, .07, x + (0 if a else q), y, z + (q if a else 0))
        for i in range(int(h / .4)): s.box(c, .05 if a else .5, .05, .5 if a else .05, x, y + .3 + i * .4, z)
        return s
    def fence(s, x1, z1, x2, z2, c=('wood', '#a8743f'), h=1.05):
        L = math.hypot(x2 - x1, z2 - z1); n = round(L / 1.5); a = math.atan2(-(z2 - z1), x2 - x1)
        for i in range(n + 1): s.box(c, .16, h, .16, x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n)
        for q in (.3, .58, .86): s.box(c, L, .11, .07, (x1 + x2) / 2, q * h, (z1 + z2) / 2, ry=a)
        return s
    def bush(s, x, z, r=.7, c='#4f8d2f'): s.ball(('leaf', c), r, x, r * .62, z, .85, 12, .1); return s
    def hedge(s, x1, z1, x2, z2, r=.55):
        n = max(1, round(math.hypot(x2 - x1, z2 - z1) / (r * 1.35)))
        for i in range(n + 1): s.bush(x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n, r * s.R.uniform(.88, 1.12), ('#4f8d2f', '#5a9a35', '#467f2b')[i % 3])
        return s
    def flowers(s, x, z, w, d, cols=('#e2543d', '#ffd24a', '#fff6ee', '#e58ab5')):
        s.box(('grass', '#5f8f35'), w, .24, d, x, .1, z)
        for i in range(int(w * d * 3)): s.ball(cols[i % len(cols)], .16, x + s.R.uniform(-w / 2, w / 2) * .92, .42, z + s.R.uniform(-d / 2, d / 2) * .85, n=6)
        return s
    def bale(s, x, z, r=.5, w=.9, ry=0): M = Matrix.Translation((x, r + .1, z)) @ Euler((0, ry, math.pi / 2)).to_matrix().to_4x4() @ Matrix.Translation((0, -w / 2, 0)); return s.cyl(('straw', '#dcb458'), r, r, w, 0, 0, 0, 22, M)
    def pallet(s, x, z, c='#c59a62', n=2, y=.15):
        s.box(('wood', '#a67c4c'), 1.4, .16, 1.2, x, y, z)
        for i in range(n): s.box(c, 1.22, .6, 1.02, x, y + .17 + i * .63, z); s.box('#f0e6cf', .16, .6, 1.05, x, y + .172 + i * .63, z)
        return s
    def silo(s, x, z, r, h, leg=1.4, band='#2f6fae'):
        """бункер на ніжках із конусом"""
        for i in range(4): a = i * math.pi / 2 + math.pi / 4; s.box('#8d989e', .13, leg + .5, .13, x + math.cos(a) * r * .82, 0, z + math.sin(a) * r * .82, ry=-a)
        s.cyl('#aeb8bd', r, r * .2, leg * .75, x, leg * .35, z, 24); y = leg * 1.1; s.cyl(('ring', '#d5dcdf'), r, r, h, x, y, z, 28)
        for i in range(8): a = i * math.tau / 8; s.box('#b3bdc2', .09, h, .09, x + math.sin(a) * r, y, z + math.cos(a) * r, ry=a)
        s.cyl(band, r * 1.03, r * 1.03, .28, x, y + h - .35, z, 28).cyl('#e4e9ea', r * .2, r * 1.1, r * .62, x, y + h, z, 28).cyl(band, .2, .24, .2, x, y + h + r * .6, z, 14); s.ladder(x + r + .18, .3, z, y + h - .3, 'x', '#d9ad25'); return s
    def gable(s, mat, w, d, x, y0, z, P, wall=None, O=.5, E=.55, trim='#f7f4ea', under='#8a5046'):
        """двосхилий дах уздовж x: w, d — стіни, P — висота гребеня, wall — матеріал фронтону"""
        h = d / 2; a = math.atan2(P, h); ex = w / 2 + E; h2 = h + O; ye = y0 - O * P / h; L = math.hypot(h2, y0 + P - ye); uv = [(0, 0), (2 * ex, 0), (2 * ex, L), (0, L)]
        for q in (1, -1):
            A, B, C, D = (x - ex, ye, z + q * h2), (x + ex, ye, z + q * h2), (x + ex, y0 + P, z), (x - ex, y0 + P, z)
            s.poly(mat, [A, B, C, D] if q > 0 else [B, A, D, C], uv); s.poly(under, [D, C, B, A] if q > 0 else [C, D, A, B]); s.box(trim, 2 * ex, .22, .13, x, ye - .15, z + q * h2)
            for e in (1, -1): s.box(trim, .16, .28, L + .05, x + e * ex, (ye + y0 + P) / 2 - .19, z + q * h2 / 2, rx=q * a)
        s.box(('plain', mat[1]), 2 * ex + .1, .15, .5, x, y0 + P - .06, z); s.rod('#e8e6dc', (x - ex, ye - .08, z + h2 + .13), (x + ex, ye - .08, z + h2 + .13), .11, 10)
        if wall: s.poly(wall, [(x + w / 2, y0, z + h), (x + w / 2, y0, z - h), (x + w / 2, y0 + P - .04, z)])
        return s
    def grain(s, x, z, r, h, band='#2f6fae', ladder=True):
        """великий зерновий силос на бетонній основі"""
        s.cyl(('plain', '#b9b6ac'), r * 1.12, r * 1.16, .5, x, .15, z, 40).cyl(('ring', '#d5dcdf'), r, r, h, x, .65, z, 44); y = .65 + h
        for i in range(16): a = i * math.tau / 16; s.box('#b3bdc2', .1, h, .1, x + math.sin(a) * r, .65, z + math.cos(a) * r, ry=a)
        s.cyl(band, r * 1.015, r * 1.015, .42, x, y - .75, z, 44).cyl('#aab4b9', r * 1.06, r * 1.06, .14, x, y, z, 44).cyl(('plain', '#e4e9ea'), .42, r * 1.06, r * .56, x, y + .14, z, 40)
        for i in range(16): a = i * math.tau / 16; s.rod('#c3ccd0', (x + math.sin(a) * r * 1.04, y + .17, z + math.cos(a) * r * 1.04), (x + math.sin(a) * .42, y + .17 + r * .56, z + math.cos(a) * .42), .045, 6)
        s.cyl('#8c979f', .42, .42, .45, x, y + .12 + r * .56, z, 16).cyl(band, .12, .55, .25, x, y + .57 + r * .56, z, 16)
        if ladder:
            s.ladder(x + r + .22, .3, z, h + .6)
            s.box('#e2b325', .05, h - 1.4, .05, x + r + .7, 1.8, z)
            for i in range(1, int(h / .9)): s.box('#e2b325', .5, .05, .05, x + r + .45, .9 + i * .9, z - .3).box('#e2b325', .5, .05, .05, x + r + .45, .9 + i * .9, z + .3).box('#e2b325', .05, .05, .65, x + r + .7, .9 + i * .9, z)
        s.box('#6f7c85', .1, 1.6, .9, x + r * .71, .65, z + r * .73, ry=.78).cyl('#59646b', .3, .3, .5, x + r * .98, .7, z + r * .45, 12); return s
    def tank(s, x, z, r, h, c='#e3ebee', band='#2f7fc0', rail=True):
        """резервуар для води чи пального"""
        s.cyl(('plain', '#b9b6ac'), r * 1.13, r * 1.18, .4, x, .12, z, 36).cyl(('ring', c), r, r, h, x, .5, z, 40).cyl(band, r * 1.012, r * 1.012, h * .2, x, .5 + h * .62, z, 40).cyl('#b6c0c5', r * 1.04, r * 1.04, .14, x, .5 + h, z, 40).cyl(('plain', '#eef3f4'), .3, r * 1.02, r * .3, x, .64 + h, z, 36)
        s.cyl('#8c979f', .28, .28, .3, x, .6 + h + r * .3, z, 14)
        if rail:
            for i in range(14):
                a, b = i * math.tau / 14, (i + 1) * math.tau / 14; A, B = [(x + math.sin(t) * r * .98, z + math.cos(t) * r * .98) for t in (a, b)]; s.box('#e2b325', .06, .8, .06, A[0], .6 + h, A[1])
                for q in (1, 1.38): s.rod('#e2b325', (A[0], h + q, A[1]), (B[0], h + q, B[1]), .035, 5)
        s.ladder(x + r + .2, .3, z, h + .5); return s
    def tree(s, x, z, k=1, c='#4f8d2f'):
        s.cyl(('wood', '#7a5836'), .13 * k, .2 * k, 1.5 * k, x, .2, z, 10)
        for q, dx, y, dz in ((1, 0, 2.1, 0), (.72, .55, 1.8, .45), (.7, -.5, 1.9, .4), (.7, .1, 2.8, .05)): s.ball(('leaf', c), q * k, x + dx * k, .2 + y * k, z + dz * k, .95, 12, .1)
        return s
    def panels(s, x, y0, z, d, P, n, o=1.85, w=1.86, step=2.):
        """сонячні панелі на схилі, повернутому до глядача"""
        a = math.atan2(P, d / 2)
        for i in range(n):
            px = x + (i - (n - 1) / 2) * step; y = y0 + P - o * P / (d / 2); s.box('#dfe5e8', w, .08, 2.3, px, y + .1, z + o + .08, rx=a); s.box(('cells', '#123a80'), w - .12, .05, 2.18, px, y + .15, z + o + .12, rx=a)
        return s
    def yard(s, w=25, d=24, c='#8b8e8b', kind='asphalt'): s.box('#cfccc0', w, .16, d, 0, 0, 0); s.box((kind, c), w - .5, .02, d - .5, 0, .155, 0); return s
    def lawn(s, w, d, x, z): s.box('#cfccc0', w + .3, .24, d + .3, x, 0, z); s.box(('grass', '#7fae45'), w, .03, d, x, .235, z); return s

# ---------- розгортка ----------
def pack(charts, size, pad=2):
    """полиці: шукаємо найбільший масштаб, за якого все вміщається"""
    dims = np.array([c[1] for c in charts])
    def attempt(k):
        px = np.maximum(np.ceil(dims * k), 1).astype(int) + pad * 2; rot = px[:, 1] > px[:, 0]; w = np.where(rot, px[:, 1], px[:, 0]); h = np.where(rot, px[:, 0], px[:, 1])
        if w.max() > size: return None
        order = np.lexsort((-w, -h)); shelves = []; y = 0; out = [None] * len(w)
        for i in order:
            for sh in shelves:
                if sh[1] + w[i] <= size and h[i] <= sh[2]: out[i] = (sh[1], sh[0], rot[i]); sh[1] += w[i]; break
            else:
                if y + h[i] > size: return None
                out[i] = (0, y, rot[i]); shelves.append([y, w[i], h[i]]); y += h[i]
        return out
    lo, hi, best = 4., 120., None
    for _ in range(14):
        k = (lo + hi) / 2; r = attempt(k)
        if r: lo, best = k, (k, r)
        else: hi = k
    return best

def cull(model):
    """прибрати з розгортки фрагменти, яких з камери не видно на жодному рівні"""
    from mathutils.bvhtree import BVHTree
    seen = set()
    for l in range(1, 6):
        vs, fs = [], []
        for f, mk, ci, lv in model.F:
            if lv[0] <= l <= lv[1]: n = len(vs); vs += [tuple(p) for p in f[0]]; fs.append(tuple(range(n, len(vs))))
        T = BVHTree.FromPolygons(vs, fs)
        for f, mk, ci, lv in model.F:
            if ci is None or ci in seen or not lv[0] <= l <= lv[1]: continue
            P = [Vector(p) for p in f[0]]; quad = len(P) == 4; tris = [(P[0], P[i], P[i + 1]) for i in range(1, len(P) - 1)]; c = sum(P, Vector()) / len(P); off = VIEW * .004
            n = max(3, min(26, int(max((a - b).length for a in P for b in P) / .3)))
            e = min(.2, .06 / max(.06, min((P[1] - P[0]).length, (P[-1] - P[0]).length))); grid = [e, 1 - e] + [(i + .5) / n for i in range(n)]
            pts = [P[0].lerp(P[1], u).lerp(P[3].lerp(P[2], u), v) for u in grid for v in grid] if quad else [c] + [c.lerp(p, .93) for p in P] + [c.lerp(p, .5) for p in P]
            if any(T.ray_cast(p + off, VIEW)[0] is None for p in pts): seen.add(ci)
    ids = {c: i for i, c in enumerate(sorted(seen))}; print(f'видимих фрагментів {len(ids)} з {len(model.charts)}')
    model.charts = [model.charts[c] for c in ids]; model.F = [(f, mk, ids.get(ci), lv) for f, mk, ci, lv in model.F]

# ---------- запікання й експорт ----------
def export(model, name, levels=(1, 2, 3, 4, 5), size=SIZE, samples=12, outdir=None):
    if '--draft' in sys.argv: size, samples = 1024, 2
    t0 = time.time(); cull(model); F = model.F; k, place = pack(model.charts, size); sc = bpy.context.scene; B = lambda p: (p[0], -p[2], p[1])
    uvs = []
    for f, mk, ci, lv in F:
        if ci is None: uvs.append([(.5 / size, .5 / size)] * len(f[0])); continue
        lo, dim = model.charts[ci]; X, Y, rot = place[ci]; q = []
        for a, b in f[2]:
            a, b = (a - lo[0]) * k + 2, (b - lo[1]) * k + 2; q.append(((X + (b if rot else a)) / size, (Y + (a if rot else b)) / size))
        uvs.append(q)
    # геометрія: групи за діапазоном рівнів
    unit = 2000 if max(abs(c) for f in F for p in f[0][0] for c in p) < 16 else 1200   # високі споруди не вміщаються в int16 за кроку .5 мм
    V, idx, groups = {}, [], []
    for rng in sorted({f[3] for f in F}):
        st = len(idx)
        for (f, mk, ci, lv), q in zip(F, uvs):
            if lv != rng: continue
            ids = [V.setdefault((*(round(c * unit) for c in p), *(round(c * 127) for c in n), round(a * 65535), round(b * 65535)), len(V)) for p, n, (a, b) in zip(f[0], f[1], q)]
            for i in range(1, len(ids) - 1): idx += [ids[0], ids[i], ids[i + 1]]
        groups.append([st, len(idx) - st, *rng])
    data_unit = {'s': unit} if unit != 2000 else {}
    va = np.array(list(V.keys()), dtype=np.int64); b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    out = outdir or os.environ.get('OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); os.makedirs(out, exist_ok=True)
    data = {'p': b64(va[:, :3].astype('<i2')), 'n': b64(va[:, 3:6].astype('i1')), 'u': b64(va[:, 6:].astype('<u2')), 'i': b64(np.array(idx, dtype='<u4' if len(V) > 65535 else '<u2')), 'big': len(V) > 65535, 'g': groups, 'glass': model.glass, **data_unit}
    with open(os.path.join(out, name + '.js'), 'w') as fh: fh.write(f"Assets.add('{name}',{json.dumps(data, separators=(',', ':'))});\n")
    print(f'{name}: трикутників {len(idx) // 3}, вершин {len(V)}, {k:.1f} px/м, фрагментів {len(model.charts)}', flush=True)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.bake.margin = 2; sc.render.bake.margin_type = 'EXTEND'
    for l in levels:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        im = bpy.data.images.new(f'{name}{l}', size, size); sel = [i for i, f in enumerate(F) if f[3][0] <= l <= f[3][1]]; me = bpy.data.meshes.new('m'); vs, fs = [], []
        for i in sel: n = len(vs); vs += [B(p) for p in F[i][0][0]]; fs.append(range(n, len(vs)))
        me.from_pydata(vs, [], [tuple(r) for r in fs]); u1 = me.uv_layers.new(name='atlas'); u2 = me.uv_layers.new(name='pat')
        u1.data.foreach_set('uv', [c for i in sel for q in uvs[i] for c in q]); u2.data.foreach_set('uv', [c for i in sel for q in F[i][0][3] for c in q])
        for key in model.keys: m = material(key); me.materials.append(m); nd = m.node_tree.nodes['BAKE']; nd.image = im; m.node_tree.nodes.active = nd
        me.polygons.foreach_set('material_index', [F[i][1] for i in sel]); me.uv_layers.active = u1; me.update(); o = bpy.data.objects.new('m', me); sc.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.bake(type='EMIT', use_clear=True)
        p = os.path.join(out, f'{name}-{l}.webp'); im.filepath_raw = p; im.file_format = 'WEBP'; im.save(filepath=p, quality=80); raw = open(p, 'rb').read(); os.remove(p)
        with open(os.path.join(out, f'{name}-{l}.js'), 'w') as fh: fh.write(f"Assets.tex('{name}-{l}','{base64.b64encode(raw).decode()}');\n")
        if '--png' in sys.argv: im.filepath_raw = p[:-4] + 'png'; im.file_format = 'PNG'; im.save()
        bpy.data.images.remove(im); print(f'  рівень {l}: {len(raw) // 1024} КБ, {time.time() - t0:.0f} с', flush=True)

def run(name, build, **k):
    bpy.ops.wm.read_factory_settings(use_empty=True); m = Model(); build(m); a = [x for x in sys.argv[1:] if x.isdigit()]
    export(m, name, **({**k, 'levels': tuple(map(int, a))} if a else k))
