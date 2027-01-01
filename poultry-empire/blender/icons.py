"""Об'ємні іконки меню -> ui/*.webp, далі node pack.js

.venv/bin/python icons.py            # усі
.venv/bin/python icons.py coin egg   # вибрані
"""
import bpy, math, os, sys
from mathutils import Vector
SIZE = 192
OUT = os.environ.get('OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ui')
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'   # потрібен знак ₴
D = math.radians
lin = lambda h: tuple((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
RED, CREAM, GOLD, BROWN, GREEN, BLUE, STEEL, VIO, DARK = '#e8392b', '#fff4dc', '#ffb61c', '#a8642c', '#43b649', '#2f8fe6', '#c9d6de', '#8a5be0', '#2a3540'
M = {}
def mat(c, rough=.32, metal=0, glow=0, alpha=1):
    k = (c, rough, metal, glow, alpha)
    if k in M: return M[k]
    m = bpy.data.materials.new(str(k)); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*lin(c), 1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Coat Weight'].default_value = .5; I['Coat Roughness'].default_value = .12
    if glow: I['Emission Color'].default_value = (*lin(c), 1); I['Emission Strength'].default_value = glow
    if alpha < 1: I['Alpha'].default_value = alpha
    M[k] = m; return m
def done(o, c, rot=(0, 0, 0), smooth=True, **k):
    o.rotation_euler = [D(a) for a in rot]; o.data.materials.clear(); o.data.materials.append(mat(c, **k))
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    return o
def bev(o, w, n=4): m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = n; m.limit_method = 'ANGLE'; m.angle_limit = D(40); o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o
def ball(c, x, y, z, r, s=(1, 1, 1), rot=(0, 0, 0), **k):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=28, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = s; return done(o, c, rot, **k)
def box(c, x, y, z, w, d, h, b=.08, rot=(0, 0, 0), **k):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False); return bev(done(o, c, rot, **k), b)
def cyl(c, x, y, z, r, h, b=.05, rot=(0, 0, 0), n=48, r2=None, **k):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z)); return bev(done(bpy.context.object, c, rot, **k), b)
def torus(c, x, y, z, R, r, rot=(0, 0, 0), **k):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=20, location=(x, y, z)); return done(bpy.context.object, c, rot, **k)
def shape(c, pts, x=0, y=0, z=0, t=.3, b=.07, rot=(0, 0, 0), **k):
    """плоский контур (x, z), видавлений на товщину t"""
    me = bpy.data.meshes.new('s'); n = len(pts); me.from_pydata([(a, -t / 2, q) for a, q in pts] + [(a, t / 2, q) for a, q in pts], [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]); me.update()
    o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); bpy.context.view_layer.objects.active = o
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return bev(done(o, c, rot, **k), b)
def lathe(c, prof, x=0, y=0, z=0, n=64, **k):
    v = [(r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n), h) for r, h in prof for i in range(n)]; f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)]
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); return done(o, c, **k)
def text(c, s, x, y, z, size, t=.06, rot=(90, 0, 0), bevel=.02, **k):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.font = bpy.data.fonts.load(FONT, check_existing=True); cu.size = size; cu.extrude = t; cu.bevel_depth = bevel; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); return done(o, c, rot, **k)
STAR = [(math.sin(i * math.pi / 5) * (1 if i % 2 == 0 else .52), math.cos(i * math.pi / 5) * (1 if i % 2 == 0 else .52)) for i in range(10)]
EGG = lambda c, x, y, z, r, rot=(0, 0, 0), **k: lathe_egg(c, x, y, z, r, rot, **k)
def lathe_egg(c, x, y, z, r, rot, **k):
    o = ball(c, 0, 0, 0, r, **k)
    for v in o.data.vertices: q = v.co.z / r; v.co.x *= 1 - .17 * q; v.co.y *= 1 - .17 * q; v.co.z *= 1.28
    o.location = (x, y, z); o.rotation_euler = [D(a) for a in rot]; return o

def coin():
    for i, (x, z, a) in enumerate(((.32, .2, 8), (-.18, -.1, -6))):
        y = .35 - i * .5; r = (78, 0, a); cyl('#f29a0c', x, y, z, .98, .26, .07, r, metal=.35, rough=.25); torus(GOLD, x, y - .13, z - .02, .84, .09, r, metal=.35, rough=.2); cyl('#ffd04a', x, y - .1, z - .02, .78, .1, .02, r, metal=.3, rough=.3)
    text('#b86200', '₴', -.2, -.52, -.14, 1.7, .05, (78, 0, -6), .004)
def gold(): EGG('#ffb000', 0, 0, 0, .86, (0, 14, 0), metal=.45, rough=.14, glow=.12); ball('#fff3b8', -.36, -.78, .5, .1, (1, .3, 1.7), (0, 25, 0), glow=.8)
def egg(): EGG('#ffe9cf', .36, .3, .1, .68, (0, 16, 0), rough=.4); EGG('#fff8ec', -.34, -.2, -.1, .72, (0, -12, 0), rough=.4)
def bird():
    W = '#ffffff'; ball(W, 0, 0, -.25, .78, (1.05, .9, .88)); ball(W, .42, -.05, .32, .46, (1, .95, 1.15)); ball(W, .2, -.03, .02, .55)
    for i, a in enumerate((62, 42, 22)): ball('#f1e3cf' if i % 2 else W, -.72 - .06 * i, 0, .05 + .17 * i, .36, (1.25, .42, .5), (0, a - 12, 0))
    ball('#efdcc2', -.12, -.66, -.22, .42, (1.15, .32, .72), (0, 12, 0))
    for x, z, r in ((.26, .84, .15), (.45, .92, .18), (.64, .84, .14)): ball(RED, x, -.05, z, r, (.9, .6, 1.2))
    cyl(GOLD, .92, -.14, .34, .17, .36, .03, (0, 90, 0), r2=.02); ball(RED, .74, -.2, .06, .12, (.8, .6, 1.4)); ball(DARK, .6, -.44, .44, .085, (1, .5, 1.1)); ball('#ffffff', .63, -.49, .48, .028, glow=1)
    for x in (-.15, .2): cyl('#ff9a1f', x, -.1, -1, .07, .4, .02); box('#ff9a1f', x + .06, -.2, -1.17, .32, .2, .09, .04)
def chick():
    Y = '#ffd83d'; ball(Y, 0, 0, -.3, .74); ball(Y, .08, -.05, .42, .54); ball('#ffc21a', -.5, -.35, -.28, .36, (.8, .5, .8), (0, 30, 0)); cyl('#ff8a1f', .5, -.34, .36, .15, .3, .03, (0, 90, -35), r2=.02)
    for x in (-.02, .34): ball(DARK, x, -.52 + abs(x) * .1, .52, .085, (1, .5, 1.1)); ball('#ffffff', x + .03, -.58 + abs(x) * .1, .56, .027, glow=1)
def feed():
    lathe('#d9a566', [(.02, -1), (.62, -1), (.78, -.86), (.84, -.4), (.78, .1), (.66, .42), (.72, .62), (.66, .66), (.56, .5), (.02, .5)], rough=.8); ball('#f6c443', 0, 0, .5, .58, (1, 1, .55), rough=.7); torus('#a86d33', 0, 0, .42, .66, .06, rough=.8)
    for i in range(9): a = i * 2.4; ball('#ffdc6a', math.cos(a) * .32, math.sin(a) * .32 - .1, .78 - (i % 3) * .05, .09, (1.2, .8, .8), (0, i * 40, 0), rough=.6)
    cyl('#fff1d6', 0, -.79, -.3, .36, .06, .02, (84, 0, 0), rough=.7); shape(GREEN, [(0, .28), (.19, .05), (.13, -.16), (0, -.25), (-.13, -.16), (-.19, .05)], 0, -.85, -.3, .06, .02)
def grain():
    for k, (dx, a) in enumerate(((-.42, -20), (.42, 20), (0, 0))):
        y = -.3 if k == 2 else .1; c, s = math.cos(D(a)), math.sin(D(a)); P = lambda h: (dx * .3 + s * h, y, -.2 + c * h); p = P(-.35); cyl('#c98a1b', p[0], p[1], p[2], .05, 1.5, .01, (0, a, 0), rough=.6)
        for i in range(5):
            for q in (-1, 1): p = P(.05 + i * .2); ball('#ffc42e' if (i + k) % 2 else '#f5ad17', p[0] + q * .15 * c, p[1] - .04, p[2] - q * .15 * s, .15, (.75, .7, 1.35), (0, a + q * 26, 0), rough=.45)
        p = P(1.1); ball('#ffd04a', *p, .14, (.8, .7, 1.6), (0, a, 0), rough=.45)
    torus(RED, 0, -.1, -.62, .22, .08, rough=.5)
def meat():
    o = ball('#c9662b', -.18, 0, .18, .78, (1, .9, 1.12), (0, -42, 0), rough=.28); ball('#e08a43', -.42, -.52, .5, .3, (1.2, .35, .8), (0, -40, 0), rough=.25); cyl('#c9662b', .34, 0, -.36, .5, .75, .1, (0, 138, 0), r2=.2, rough=.28); cyl('#fff6e4', .66, 0, -.7, .13, .6, .03, (0, 138, 0), rough=.5)
    for x, z in ((.78, -1.0), (1.0, -.82)): ball('#fff6e4', x, 0, z, .18, rough=.5)
def star(): shape('#f08a00', [(a * 1.12, b * 1.12) for a, b in STAR], 0, .08, -.04, .36, .12); shape('#ffc61a', [(a * .9, b * .9) for a, b in STAR], 0, -.16, -.03, .3, .12, glow=.12)
def farm():
    box('#d63c28', 0, 0, -.35, 1.7, 1.2, 1.15, .05); shape('#d63c28', [(-.85, 0), (.85, 0), (0, .72)], 0, 0, .2, 1.2, .03)
    for s in (-1, 1): box('#fff4e2', s * .5, -.05, .57, 1.22, 1.5, .14, .05, (0, s * 40, 0)); box('#8c2b1d', s * .5, .02, .66, 1.16, 1.4, .1, .04, (0, s * 40, 0))
    box('#fff4e2', 0, -.62, -.5, .92, .08, .92, .03); box('#9c2a1a', 0, -.66, -.52, .78, .06, .8, .02)
    for a in (44, -44): box('#fff4e2', 0, -.7, -.52, .1, .05, 1.08, .02, (0, a, 0))
    cyl('#ffe28a', 0, -.62, .34, .2, .08, .02, (90, 0, 0), glow=.3); torus('#fff4e2', 0, -.66, .34, .21, .05, (90, 0, 0))
def turn(a):
    from mathutils import Matrix
    bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects): o.matrix_world = Matrix.Rotation(D(a), 4, 'Y') @ o.matrix_world
def build():
    cyl('#d08a45', 0, 0, -.35, .15, 1.5, .05, rough=.5); cyl('#e8392b', 0, 0, -.85, .2, .62, .08)
    box('#9fb1bd', 0, 0, .5, .95, .52, .52, .1, metal=.5, rough=.25); box('#e6eef3', -.52, 0, .5, .2, .66, .68, .08, metal=.4, rough=.2); box('#7f93a1', .46, 0, .5, .2, .42, .42, .06, metal=.5, rough=.25); cyl('#ffcc33', 0, 0, .78, .1, .1, .03)
    turn(38)
def market():
    box('#d99a55', 0, .1, -.62, 1.7, .9, .66, .06, rough=.6); box('#f0bd7a', 0, .0, -.26, 1.9, 1.1, .12, .04, rough=.6)
    for s in (-.82, .82): cyl('#fff4e2', s, -.3, .15, .06, .9, .02)
    for i in range(5):
        c = RED if i % 2 == 0 else '#fff8ec'; x = -.84 + i * .42; box(c, x, -.16, .68, .42, 1.12, .12, .03, (24, 0, 0)); cyl(c, x, -.68, .44, .21, .14, .03, (0, 0, 0))
    for x, c in ((-.5, '#ffd23f'), (-.1, '#57c04f'), (.32, '#ff8a2b'), (.66, '#ffd23f')): ball(c, x, -.25, -.06, .2)
def lab():
    lathe('#bfe6ff', [(.02, -1), (.78, -1), (.92, -.88), (.86, -.7), (.24, .2), (.24, .78), (.34, .86)], alpha=.38, rough=.08); lathe('#a445f0', [(.02, -.93), (.74, -.93), (.82, -.84), (.76, -.7), (.5, -.3), (.02, -.3)], glow=.35)
    torus('#eef8ff', 0, 0, .86, .3, .07); ball('#d7a5ff', .18, -.3, -.5, .13, glow=.5); ball('#d7a5ff', -.25, -.35, -.66, .17, glow=.5); ball('#c377ff', .1, 0, .2, .1, glow=.6); ball('#c377ff', -.05, 0, 1.12, .13, glow=.6)
def fin():
    for i, (h, c) in enumerate(((.55, BLUE), (.95, GREEN), (1.4, GOLD))): box(c, -.68 + i * .62, .05, -.95 + h / 2, .48, .5, h, .08)
    shape(RED, [(-.95, -.3), (-.25, .22), (.05, -.02), (.52, .42), (.36, .58), (.98, .74), (.84, .1), (.68, .26), (.05, -.32), (-.24, -.08), (-.84, -.48)], 0, -.45, .22, .16, .04)
def goals():
    G = dict(metal=.55, rough=.2); lathe(GOLD, [(.02, -.25), (.2, -.22), (.5, .02), (.68, .4), (.74, .95), (.66, .95), (.02, .85)], **G); cyl(GOLD, 0, 0, -.42, .14, .5, .03, **G); cyl('#f29a0c', 0, 0, -.66, .42, .16, .05, **G); box('#7a3f1d', 0, 0, -.9, 1.06, .8, .34, .07)
    for s in (-1, 1): torus(GOLD, s * .78, 0, .5, .27, .08, (90, 0, 0), **G)
    shape('#ffffff', [(a * .3, b * .3) for a, b in STAR], 0, -.72, .46, .1, .02, glow=.2)
def gift():
    box('#35b34a', 0, 0, -.38, 1.5, 1.3, 1.1, .1); box('#4fd164', 0, 0, .26, 1.7, 1.48, .34, .08); box('#ffd23f', 0, -.02, -.38, .34, 1.34, 1.12, .04); box('#ffd23f', 0, 0, .27, .36, 1.53, .36, .05); box('#ffd23f', 0, 0, .27, 1.74, .34, .36, .05)
    for s in (-1, 1): torus('#ffdf5e', s * .34, -.05, .68, .28, .11, (80, s * -24, 0))
    ball('#ffc61a', 0, -.1, .55, .18)
def chest_(op):
    W = '#b5651d'; box(W, 0, 0, -.5, 1.7, 1.15, .85, .08, rough=.45)
    for x in (-.68, .68): box(GOLD, x, 0, -.5, .2, 1.22, .9, .05, metal=.5, rough=.25)
    box(GOLD, 0, -.02, -.12, 1.76, 1.2, .14, .04, metal=.5, rough=.25)
    if op:
        for i in range(13): a = i * 2.4; r = .09 * math.sqrt(i) * 1.9; cyl('#ffcc33', math.cos(a) * r * 1.2, math.sin(a) * r * .7 - .05, .05 + .05 * (i % 4), .2, .07, .02, (30 * (i % 3) - 20, 24 * (i % 2), 0), metal=.4, rough=.2)
        EGG('#ffb000', .28, -.1, .3, .3, (0, 18, 0), metal=.7, rough=.16); EGG('#ffb000', -.3, -.05, .26, .27, (0, -16, 0), metal=.7, rough=.16); cyl('#c9742a', 0, .5, .5, .6, 1.66, .06, (0, 90, 0), rough=.45); box('#8a4714', 0, .28, .44, 1.5, .2, .8, .04)
        for x in (-.68, .68): cyl(GOLD, x, .5, .5, .64, .2, .03, (0, 90, 0), metal=.5, rough=.25)
    else:
        cyl('#c9742a', 0, 0, -.06, .6, 1.68, .06, (0, 90, 0), rough=.45)
        for x in (-.68, .68): cyl(GOLD, x, 0, -.06, .64, .2, .03, (0, 90, 0), metal=.5, rough=.25)
        box('#ffd75a', 0, -.64, -.14, .36, .16, .42, .06, metal=.5, rough=.2); cyl(DARK, 0, -.73, -.13, .07, .05, .01, (90, 0, 0))
def chest(): chest_(False)
def chest2(): chest_(True)
def bolt(): P = [(.18, 1.05), (-.66, -.12), (-.08, -.12), (-.3, -1.05), (.68, .2), (.1, .2), (.44, 1.05)]; shape('#f08a00', P, .05, .12, -.05, .34, .07); shape('#ffd61f', P, -.03, -.12, .03, .28, .07, glow=.25)
def tag():
    shape('#ff5a3c', [(-.95, .5), (-.35, .86), (.95, .2), (.5, -.88), (-.85, -.28)][::-1], 0, 0, 0, .26, .12); cyl('#fff4e2', -.62, -.12, .36, .15, .08, .02, (90, 0, 0)); text('#ffffff', '%', .14, -.16, -.06, .95, .04, (90, 22, 0))
def ripe(): bird(); shape(GREEN, [(0, .5), (-.42, .05), (-.17, .05), (-.17, -.42), (.17, -.42), (.17, .05), (.42, .05)], -.82, -.7, .62, .2, .05)
def gear():
    c = '#8fa3b3'; cyl(c, 0, 0, 0, .72, .42, .06, (90, 0, 0), metal=.4, rough=.25)
    for i in range(8): a = i * math.pi / 4; box(c, math.sin(a) * .78, 0, math.cos(a) * .78, .34, .42, .36, .07, (0, math.degrees(a), 0), metal=.4, rough=.25)
    cyl('#5c7182', 0, -.16, 0, .44, .2, .04, (90, 0, 0)); cyl('#dbe6ed', 0, -.22, 0, .26, .2, .04, (90, 0, 0), metal=.3)
def truck():
    box('#fff8ec', -.34, 0, .12, 1.25, .95, .95, .08); box(RED, -.34, -.03, -.16, 1.27, .96, .2, .03); box(BLUE, .62, 0, -.05, .66, .9, .66, .1); box('#bfe6ff', .74, -.03, .1, .46, .92, .26, .04, rough=.1); box(DARK, .05, 0, -.46, 1.9, .82, .16, .04)
    for x in (-.58, .6): cyl(DARK, x, -.38, -.56, .27, .26, .05, (90, 0, 0)); cyl('#dfe9ef', x, -.53, -.56, .13, .06, .02, (90, 0, 0), metal=.3)
    ball('#fff3a8', .98, -.3, -.24, .09, glow=1)
def lock():
    torus('#b9c7d1', 0, 0, .3, .42, .12, (90, 0, 0), metal=.6, rough=.2)
    for s in (-.42, .42): cyl('#b9c7d1', s, 0, .12, .12, .5, .02, metal=.6, rough=.2)
    box(GOLD, 0, 0, -.4, 1.3, .6, 1, .14, metal=.3, rough=.25); cyl(DARK, 0, -.3, -.3, .14, .06, .02, (90, 0, 0)); box(DARK, 0, -.31, -.52, .12, .05, .3, .02)
def cross():
    box('#fff8ec', 0, 0, 0, 1.7, .5, 1.5, .2); box('#fff8ec', 0, 0, .8, .7, .3, .3, .12)
    for i, (w, h) in enumerate(((1.0, .36), (.36, 1.0))): box(RED, 0, -.26 - i * .01, 0, w, .14, h, .05)
def drop():
    o = ball('#35a7f5', 0, 0, -.2, .8, rough=.12)
    for v in o.data.vertices:
        if v.co.z > 0: q = v.co.z / .8; v.co.x *= 1 - .62 * q ** 1.2; v.co.y *= 1 - .62 * q ** 1.2; v.co.z *= 1.75
    ball('#e6f6ff', -.34, -.66, -.05, .1, (1, .3, 1.9), (0, 20, 0), glow=.7)
def fuel():
    box(RED, -.2, 0, 0, 1.05, .8, 1.6, .12); box('#dff2ff', -.2, -.42, .38, .7, .06, .42, .03, rough=.1); box('#fff8ec', -.2, -.42, -.2, .7, .06, .3, .03); box(DARK, -.2, 0, -.88, 1.3, .95, .2, .05)
    torus(DARK, .52, 0, .1, .3, .07, (90, 0, 0)); box(GOLD, .8, -.02, .42, .2, .24, .5, .05, (0, -12, 0))
def moon():
    P = [(math.cos(D(a)), math.sin(D(a))) for a in range(60, 301, 8)] + [(.38 + .8 * math.cos(D(a)), .8 * math.sin(D(a))) for a in range(278, 81, -8)]
    shape('#ffd75a', P, 0, 0, 0, .34, .1, (0, -18, 0), glow=.2); shape('#fff0b0', [(a * .26, b * .26) for a, b in STAR], .5, -.1, .2, .16, .03, glow=.4)
def sun():
    ball('#ffc61a', 0, 0, 0, .58, glow=.25)
    for i in range(10): a = i * math.tau / 10; cyl('#ff9d1f', math.sin(a) * .84, 0, math.cos(a) * .84, .15, .4, .03, (0, math.degrees(a), 0), r2=.03, glow=.15)
def snow():
    for i in range(3): cyl('#6cc8ff', 0, 0, 0, .1, 2, .04, (0, i * 60, 0), rough=.15)
    for i in range(6):
        a = i * 60; s, c = math.sin(D(a)), math.cos(D(a)); ball('#dff4ff', s, 0, c, .15, rough=.15)
        for q in (-1, 1): cyl('#a6defc', s * .62 + math.sin(D(a + q * 50)) * .17, 0, c * .62 + math.cos(D(a + q * 50)) * .17, .07, .42, .03, (0, a + q * 50, 0), rough=.15)
def fan():
    torus('#8fa3b3', 0, .05, 0, .95, .09, (90, 0, 0), metal=.4, rough=.25)
    for i in range(4): a = i * 90 + 20; ball('#4db8ff', math.sin(D(a)) * .46, 0, math.cos(D(a)) * .46, .4, (.62, .22, 1), (0, a + 24, 0), rough=.2)
    ball('#fff8ec', 0, -.1, 0, .19)
def dna():
    for i in range(11):
        z = -1 + i * .2; a = i * .62; x, y = math.cos(a) * .5, math.sin(a) * .5; cyl('#fff4dc', 0, 0, z, .045, 2 * .5, .01, (90, 0, math.degrees(a) + 90)); ball(RED, x, y, z, .15); ball(BLUE, -x, -y, z, .15)
    turn(28)
def heart():
    P = []
    for i in range(48): q = i * math.tau / 48; P.append((16 * math.sin(q) ** 3 / 17, (13 * math.cos(q) - 5 * math.cos(2 * q) - 2 * math.cos(3 * q) - math.cos(4 * q)) / 17))
    shape('#f0382d', P, 0, 0, 0, .5, .16); ball('#ffd0c8', -.45, -.27, .36, .11, (1.3, .3, .8), (0, -35, 0), glow=.5)
def doc():
    box('#b5651d', 0, .06, -.05, 1.35, .14, 1.8, .08); box('#fffaf0', 0, -.05, -.1, 1.12, .1, 1.5, .03); box('#9fb1bd', 0, -.1, .8, .56, .2, .24, .06, metal=.5)
    for i in range(3): box(GREEN, -.36, -.12, .36 - i * .42, .2, .06, .2, .03); box('#c9b795', .14, -.11, .36 - i * .42, .6, .04, .1, .02)
def nug():
    for x, y, z, r, a in ((-.5, .1, -.3, .56, 20), (.5, .15, -.28, .58, -25), (0, -.35, .3, .6, 8)):
        o = ball('#e89a2e', x, y, z, r, (1.12, .62, .86), (0, a, 0), rough=.55)
        for i, v in enumerate(o.data.vertices): v.co *= 1 + .05 * math.sin(v.co.x * 17 + i % 3) * math.cos(v.co.z * 15)
        for i in range(7): q = i * 2.4; ball('#ffc765', x + math.cos(q) * r * .62, y - r * .5, z + math.sin(q) * r * .48, .05, rough=.5)
def saus():
    for z, c in ((.34, '#d8492c'), (-.34, '#e2603a')):
        P = [(-.78 + i * .13, 0, z + .16 * math.cos(i * math.pi / 6 + math.pi)) for i in range(13)]
        for p in P: ball(c, *p, .33, rough=.22)
        for s in (0, -1): ball('#8c2b18', P[s][0] + (.34 if s else -.34), 0, P[s][2] + .02, .1)
        for i in (3, 6, 9): box('#ffb27a', P[i][0], -.32, P[i][2], .07, .06, .34, .02, (0, 30, 0))
def pate():
    cyl('#d3a24a', 0, 0, -.3, .95, .75, .06, metal=.5, rough=.25); cyl('#c8412e', 0, 0, -.3, .965, .42, .01); cyl('#f0cf8a', 0, 0, .09, .86, .1, .03, metal=.4, rough=.25); cyl('#c98d6a', 0, 0, .15, .76, .1, .04, rough=.6)
    ball('#4fae3c', .1, -.1, .3, .26, (1.3, .6, .5), (0, 20, 0)); ball('#6cc653', -.2, -.15, .32, .24, (1.3, .6, .5), (0, -25, 0)); ball('#fffdf3', -.27, -.94, -.3, .24, (1, .15, 1.15))
def bag():
    o = box('#e2b06a', 0, 0, -.25, 1.3, .75, 1.5, .05, rough=.6); cyl(RED, 0, -.38, -.3, .42, .06, .02, (90, 0, 0)); ball('#fffdf3', 0, -.42, -.3, .24, (1, .2, 1.1))
    for y in (-.25, .25): torus('#a5672c', 0, y, .55, .3, .05, (90, 0, 0))
    ball('#4fae3c', .35, .05, .6, .25); ball('#e0382c', -.38, 0, .58, .24)
def cup():
    lathe('#fffaf0', [(.05, -.7), (.5, -.68), (.62, -.5), (.78, .35), (.7, .35), (.55, -.4), (.05, -.5)], rough=.15); cyl('#7b4523', 0, 0, .22, .7, .04, .01, rough=.2); torus('#fffaf0', .88, 0, -.1, .3, .09, (90, 0, 0), rough=.15); cyl('#e2503b', 0, 0, -.78, 1.05, .12, .05, rough=.2)
    for x in (-.25, .15): ball('#ffffff', x, 0, .68, .1, (.7, .7, 2.2), (0, 14, 0), rough=.6)
def land():
    cyl('#63b53f', 0, 0, -.45, 1.15, .34, .1, rough=.6); cyl('#a5713f', 0, 0, -.68, 1.1, .2, .06, rough=.7); box('#45b4e8', -.45, -.1, -.28, .42, 2, .06, .02, (0, 0, 24), rough=.1)
    cyl('#8a5a34', .35, .1, .2, .07, 1.3, .02); box('#fff4d6', .35, -.02, .58, 1.15, .14, .66, .06); coin_ = cyl(GOLD, .35, -.12, .58, .24, .08, .02, (90, 0, 0), metal=.4, rough=.2)
    ball('#3f9a35', -.05, .55, .05, .36); ball('#4fae3c', .85, -.35, -.12, .22)
ALL = {f.__name__: f for f in (coin, gold, egg, bird, chick, feed, grain, meat, star, farm, build, market, lab, fin, goals, gift, chest, chest2, bolt, tag, ripe, gear, truck, lock, cross, drop, fuel, moon, sun, snow, fan, dna, heart, doc, nug, saus, pate, bag, cup, land)}

def render(name):
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); sc = bpy.context.scene; ALL[name]()
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = .05
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*lin('#dff0ff'), 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    for loc, e, s, c in (((-3, -4, 5), 330, 2.5, '#fff6e6'), ((4, -3, 1.5), 80, 3, '#bfe0ff'), ((1, 4, 4), 260, 2, '#ffffff')):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = s; l.color = lin(c); o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); sc.camera = o; d = Vector((-.28, -1, .34)).normalized(); o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    # кадр за межами моделі
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); R = o.rotation_euler.to_matrix(); P = []
    for q in list(sc.objects):
        if q.type in ('MESH', 'FONT'): e = q.evaluated_get(dg); me = e.to_mesh(); P += [R.transposed() @ (q.matrix_world @ v.co) for v in me.vertices]
    x0, x1, y0, y1 = min(p.x for p in P), max(p.x for p in P), min(p.y for p in P), max(p.y for p in P); cam.ortho_scale = max(x1 - x0, y1 - y0) * 1.05; o.location = R @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 12))
    f = os.path.join(OUT, name + '.webp'); sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 88; sc.render.filepath = f; bpy.ops.render.render(write_still=True); print(name, os.path.getsize(f) // 1024, 'КБ', flush=True)
os.makedirs(OUT, exist_ok=True)
for n in [a for a in sys.argv[1:] if a in ALL] or ALL: render(n)
