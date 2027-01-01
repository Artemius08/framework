"""Малює сцени сайту у Blender (Cycles): справжнє відбите світло, трава, листя, пухкі хмари.
Потрібен лише тому, хто змінює графіку. Встановити: python3 -m venv b && b/bin/pip install bpy pillow
Сцени: node tools/export.mjs dump meadow && b/bin/python tools/blender.py scene dump/meadow out.png [проб] [частка розміру]"""
import json, math, sys, time
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

TURN = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32)  # у three вгору дивиться Y, у Blender Z
GREEN = {'meadow', 'school', 'forest', 'autumn', 'rainbow', 'jungle', 'farm', 'dino', 'mountains', 'castle'}
lum = lambda c: c @ np.array([.2126, .7152, .0722], np.float32)

def load(path):
    info = json.loads(Path(f'{path}.json').read_text()); raw = Path(f'{path}.bin').read_bytes()
    for q in info['parts']:
        f = lambda k, t=np.float32: np.frombuffer(raw, t, q[k][1], q[k][0])
        q['P'] = f('p').reshape(-1, 3) @ TURN.T; q['N'] = f('n').reshape(-1, 3) @ TURN.T; q['C'] = f('c').reshape(-1, 3); q['I'] = f('i', np.uint32).reshape(-1, 3).astype(np.int32)
    return info

def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make(name, P, I, C=None, N=None, mat=None, smooth=True):
    me = bpy.data.meshes.new(name); n = len(I)
    me.vertices.add(len(P)); me.vertices.foreach_set('co', np.asarray(P, np.float32).ravel())
    me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.asarray(I, np.int32).ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(n, 3, np.int32))
    me.update(calc_edges=True)
    if C is not None:
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.asarray(C, np.float32), np.ones((len(C), 1), np.float32)], 1).ravel())
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    if N is not None and len(N): me.normals_split_custom_set_from_vertices(np.asarray(N, np.float32).tolist())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

class Nodes:
    """Коротший запис вузлів матеріалу."""
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def add(s, kind, props=None, **ins):
        n = s.t.nodes.new(f'ShaderNode{kind}')
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in ins.items(): s.set(n, k.replace('_', ' '), v)
        return n
    def set(s, n, k, v):
        i = n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k]
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        else: i.default_value = v
    def math(s, op, a, b=0.0, c=0.0, clamp=False): return s.add('Math', {'operation': op, 'use_clamp': clamp}, i0=a, i1=b, i2=c).outputs[0]
    def done(s, shader): s.t.links.new(shader, s.out.inputs['Surface']); return s.m

SCENE = ['']
SNOWY, PAVED = {'winter', 'yule'}, {'city', 'castle'}
def texture(k, q, pos, col):
    """Справжня фактура: деревина, камінь, пісок із хвильками, місячний ґрунт, вода. Повертає колір, рельєф і шорсткість."""
    w, tag = SCENE[0], q['tag']; add, mul = (lambda a, b: k.math('ADD', a, b)), (lambda a, b: k.math('MULTIPLY', a, b)); flip = lambda a: k.math('SUBTRACT', 1.0, a)
    noise = lambda sc, det=4.0, v=pos, r=.55: k.add('TexNoise', Vector=v, Scale=sc, Detail=det, Roughness=r).outputs[0]
    ramp = lambda x, a, b: k.add('MapRange', {'interpolation_type': 'SMOOTHSTEP'}, i0=x, i1=a, i2=b).outputs[0]
    squash = lambda x, y, z: k.add('VectorMath', {'operation': 'MULTIPLY'}, i0=pos, i1=(x, y, z)).outputs[0]
    bump = lambda h, d, s=1.0, n=None: k.add('Bump', Strength=s, Distance=d, Height=h, **({'Normal': n} if n else {})).outputs[0]
    def tint(v, c=col, sat=1.0): return k.add('HueSaturation', Saturation=sat, Value=v, Color=c).outputs[0]
    def craters(sc, seed):
        """Кратери: западинка з піднятим краєм, не в кожній клітинці."""
        v = k.add('VectorMath', {'operation': 'ADD'}, i0=squash(1, 1, .0), i1=(seed, seed * 1.7, 0)).outputs[0]; c = k.add('TexVoronoi', {'voronoi_dimensions': '2D'}, Vector=v, Scale=sc, Randomness=.85); d = c.outputs['Distance']; on = ramp(k.add('SeparateColor', Color=c.outputs['Color']).outputs[0], .68, .76)
        return mul(on, k.math('SUBTRACT', mul(ramp(d, .16, .25), flip(ramp(d, .25, .42))), mul(flip(ramp(d, .05, .22)), .9)))
    if q['rough'] == .12: # Вода ставка: дрібні брижі й темніша глибина.
        return tint(add(mul(noise(1.6), .5), .62)), bump(add(noise(5.0, 2.0, squash(1, 1.8, 1)), mul(noise(13.0, 2.0), .3)), .05, .6), .03
    if q['rough'] < .6 or q['alpha'] < 1: return None
    if tag == 'ground' and w == 'sea': # Пісок: хвильки від течії й окремі піщинки.
        big, grain = noise(.6), noise(95.0, 2.0); wave = k.add('TexWave', {'wave_type': 'BANDS', 'bands_direction': 'Y', 'wave_profile': 'SIN'}, Vector=squash(.55, 1, 0), Scale=.85, Distortion=6.5, Detail=2.0, Detail_Scale=.9).outputs[1]; wave = mul(wave, ramp(big, .3, .6))
        return tint(add(add(mul(big, .22), mul(grain, .28)), add(mul(wave, .13), .66))), bump(wave, .11, .55, bump(grain, .012, .7)), .9
    if tag == 'ground' and w == 'space': # Реголіт: кратери різного розміру, грудочки й пил.
        big, lump, grain = noise(.45), noise(3.2, 6.0, r=.62), noise(60.0, 3.0); holes = add(craters(.42, 3.1), mul(craters(1.25, 7.7), .4))
        return tint(add(add(mul(big, .4), mul(lump, .3)), add(mul(grain, .2), add(mul(holes, .14), .55)))), bump(holes, .2, .8, bump(add(lump, mul(grain, .12)), .12, .5)), .95
    if tag == 'ground' and w == 'desert': # Дюни: вітрові хвильки й великі м’які переливи.
        big, grain = noise(.35), noise(95.0, 2.0); wave = k.add('TexWave', {'wave_type': 'BANDS', 'bands_direction': 'DIAGONAL', 'wave_profile': 'SIN'}, Vector=squash(.5, 1, .6), Scale=1.05, Distortion=7.0, Detail=2.0, Detail_Scale=.8).outputs[1]; wave = mul(wave, ramp(big, .36, .6))
        return tint(add(add(mul(big, .3), mul(grain, .26)), add(mul(wave, .13), .64))), bump(wave, .1, .55, bump(grain, .012, .7)), .9
    if tag in ('ground', 'path') and w in SNOWY: # Сніг: замети, наст і крупинки; стежка втоптана.
        big, lump, grain = noise(.5), noise(2.4, 5.0, r=.6), noise(70.0, 3.0); deep = .16 if tag == 'path' else .09
        return tint(add(add(mul(big, .1), mul(lump, .1)), add(mul(grain, .1), .87))), bump(add(lump, mul(big, .8)), deep, .8, bump(grain, .016, .8)), .72
    if tag == 'path' and w == 'candy': # Шоколадна доріжка: гладенькі напливи.
        return tint(add(mul(noise(.8, 2.0), .35), .58)), bump(noise(.7, 1.0), .12, .6), .34
    if tag == 'ground' and w == 'candy': # Цукрова посипка.
        grain = noise(60.0, 2.0); return tint(add(add(mul(noise(.7), .16), mul(grain, .22)), .81)), bump(add(mul(grain, .1), noise(2.2, 4.0)), .07, .7), .55
    if tag == 'ground' and w == 'zoshyt': # Фетрова підкладка на парті.
        f = noise(38.0, 6.0, r=.7); return tint(add(add(mul(f, .14), mul(noise(.5), .05)), .9)), bump(f, .03, .6), .95
    if tag == 'ground' and w == 'toys': # Килимок.
        f = noise(26.0, 5.0, r=.7); return tint(add(mul(f, .3), .85)), bump(f, .05, .7), .97
    if tag == 'path' and w in PAVED: # Бруківка: округлі камені зі шпарами.
        v = k.add('VectorMath', {'operation': 'ADD'}, i0=squash(1, 1, 0), i1=k.add('VectorMath', {'operation': 'SCALE'}, i0=k.add('TexNoise', Vector=pos, Scale=1.5).outputs[1], Scale=.2).outputs[0]).outputs[0]
        gap = ramp(k.add('TexVoronoi', {'feature': 'DISTANCE_TO_EDGE', 'voronoi_dimensions': '2D'}, Vector=v, Scale=2.3, Randomness=.75).outputs[0], .01, .13); one = k.add('SeparateColor', Color=k.add('TexVoronoi', {'voronoi_dimensions': '2D'}, Vector=v, Scale=2.3, Randomness=.75).outputs['Color']).outputs[0]; grain = noise(18.0, 5.0)
        return tint(add(add(mul(one, .2), mul(grain, .26)), add(mul(gap, .3), .42))), bump(add(gap, mul(grain, .18)), .09, .9), .8
    if tag == 'path': # Ґрунтова стежка: втоптана земля й камінці.
        big, grain = noise(1.1, 5.0), noise(40.0, 3.0); c = k.add('TexVoronoi', Vector=squash(1, 1, .0), Scale=4.2); one = k.add('SeparateColor', Color=c.outputs['Color']).outputs; peb = mul(ramp(one[0], .6, .64), flip(ramp(c.outputs['Distance'], .2, .33)))
        return tint(add(add(mul(big, .6), mul(grain, .25)), add(mul(peb, k.math('SUBTRACT', mul(one[1], .5), .32)), .5)), sat=1.06), bump(add(mul(peb, .6), mul(big, .7)), .09, .8, bump(grain, .02, .5)), .92
    sep = k.add('SeparateColor', {'mode': 'HSV'}, Color=col); hue, sat, val = sep.outputs[:3]; within = lambda x, a, b, e=.02: mul(ramp(x, a - e, a + e), flip(ramp(x, b - e, b + e)))
    # Деревину й камінь упізнаємо за кольором: коричневе — дошки, сіре, синювате чи фіолетове — скеля.
    wood = mul(mul(within(hue, .035, .1, .008), within(sat, .55, .93)), flip(ramp(val, .62, .8)))
    rock = mul(within(hue, .52, .72, .015), mul(within(sat, .12, .74), flip(ramp(val, .6, .8)))) if w != 'space' else mul(within(hue, .66, .74, .01), flip(ramp(val, .8, .95)))
    if w in SNOWY: rock = mul(rock, flip(ramp(val, .45, .55)))
    if w == 'rainbow': rock, wood = wood, 0.0 # Летючі острівці з ґрунту.
    if w in ('candy', 'zoshyt') or tag in ('skin', 'wool', 'straw', 'plain'): wood = rock = 0.0
    if tag == 'wall': wood = 0.0
    if tag == 'stone': wood, rock = 0.0, flip(mul(ramp(val, .8, .9), flip(ramp(sat, .2, .3))))
    if tag == 'stone' and w == 'dino': rock = mul(rock, flip(ramp(val, .5, .62))) # Дим над вулканом — не камінь.
    along = squash(1.4, 22, 22) if w == 'sea' or tag == 'log' else squash(20, 20, 1.5); grain = k.math('PINGPONG', mul(noise(1.0, 5.0, along, .6), 5.0), 1.0); fine = noise(3.0, 3.0, along)
    lump, pits = noise(2.6, 8.0, r=.65), noise(17.0, 5.0); crack = ramp(k.add('TexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=k.add('VectorMath', {'operation': 'ADD'}, i0=pos, i1=k.add('VectorMath', {'operation': 'SCALE'}, i0=k.add('TexNoise', Vector=pos, Scale=2.0).outputs[1], Scale=.7).outputs[0]).outputs[0], Scale=1.3).outputs[0], .0, .06)
    weave = noise(32.0, 4.0); soft = flip(k.math('MINIMUM', add(wood, rock), 1.0))
    v = add(add(mul(wood, add(mul(grain, .32), add(mul(fine, .5), .5))), mul(rock, add(add(mul(lump, .75), mul(pits, .35)), add(mul(crack, .16), .3)))), mul(soft, add(mul(weave, .16), .92)))
    h = add(add(mul(wood, add(mul(grain, .25), mul(fine, .25))), mul(rock, add(mul(lump, 2.2), add(mul(pits, .45), mul(crack, .5))))), mul(soft, mul(weave, .22)))
    if w == 'space': # Смуги хмар на далеких планетах.
        x = k.add('SeparateXYZ', Vector=pos).outputs; far = mul(ramp(x[1], 6.5, 7), ramp(x[2], 5, 5.5)); v = add(mul(v, flip(far)), mul(far, add(mul(noise(1.0, 4.0, k.add('VectorMath', {'operation': 'ADD'}, i0=squash(.22, .22, 2.4), i1=(.0, .0, 4.)).outputs[0]), 1.1), .42)))
    if tag == 'stone' and w == 'desert': # Піщаник лежить шарами.
        z = noise(1.0, 4.0, squash(.35, .35, 5.5), .6); v = add(mul(v, .55), add(mul(z, .8), .06)); h = add(mul(h, .5), mul(z, 2.0))
    if tag == 'skin': # Шкіра динозаврів і верблюдів: дрібна луска й м’які плями.
        c = k.add('TexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=pos, Scale=9.0).outputs[0]; e = ramp(c, .0, .16) if w == 'dino' else noise(30.0, 4.0); v = add(add(mul(noise(1.8, 4.0), .34), mul(e, .1)), .76); h = mul(e, .22)
    if tag == 'wool': f = noise(22.0, 6.0, r=.75); v = add(mul(f, .3), .86); h = mul(f, 1.1)
    if tag == 'straw': f = noise(1.0, 5.0, squash(16, 16, 2.2), .65); v = add(mul(f, 1.15), .42); h = mul(f, 1.2)
    if tag == 'wall': f, p = noise(1.6, 6.0, r=.62), noise(24.0, 4.0); v = add(add(mul(f, .34), mul(p, .16)), .74); h = add(mul(f, .35), mul(p, .25))
    if w == 'candy': # Пісочне тісто й цукор; шоколад і пряник трохи темніші в западинках.
        f = noise(20.0, 5.0); v = add(mul(f, add(mul(wood_like(hue, sat, val, within, ramp, flip, mul), .5), .14)), .88); h = mul(f, .3)
    return tint(v), bump(h, .055, .85), q['rough']

def wood_like(hue, sat, val, within, ramp, flip, mul): return mul(mul(within(hue, .02, .12, .01), ramp(sat, .5, .6)), flip(ramp(val, .6, .85)))

def paint(name, q):
    """Матеріал частини сцени: колір вершин, а колір понад білий світиться сам."""
    k = Nodes(name); col = k.add('Attribute', {'attribute_name': 'col'}).outputs['Color']; tag = q['tag']
    if q.get('hold'): return k.done(k.add('Holdout').outputs[0])
    if q['basic']: return k.done(k.add('Emission', Color=col, Strength=1.0).outputs[0])
    base, normal = col, None; geo = k.add('NewGeometry'); pos = geo.outputs['Position']; rough = q['rough']
    rich = texture(k, q, pos, col) if SCENE[0] and not q['plush'] and tag != 'leaf' and not (tag == 'ground' and SCENE[0] in GREEN) else None
    if rich: base, normal, rough = rich
    elif tag in ('ground', 'path'):
        big = k.add('TexNoise', Vector=pos, Scale=.55 if tag == 'ground' else 1.4, Detail=4.0); fine = k.add('TexNoise', Vector=pos, Scale=9.0, Detail=6.0, Roughness=.65)
        v = k.math('ADD', k.math('MULTIPLY', big.outputs[0], .34), k.math('MULTIPLY', fine.outputs[0], .2)); base = k.add('HueSaturation', Value=k.math('ADD', v, .73), Color=col).outputs[0]
        normal = k.add('Bump', Strength=.35, Distance=.05, Height=fine.outputs[0]).outputs[0]
    else:
        # Ледь помітна нерівність: пластик і тканина не бувають ідеально гладенькі.
        fine = k.add('TexNoise', Vector=pos, Scale=14.0, Detail=3.0); base = k.add('HueSaturation', Value=k.math('ADD', k.math('MULTIPLY', fine.outputs[0], .1), .95), Color=col).outputs[0]
        if q['rough'] > .5: normal = k.add('Bump', Strength=.1, Distance=.02, Height=fine.outputs[0]).outputs[0]
    b = k.add('BsdfPrincipled', Base_Color=base, Roughness=rough, Metallic=q['metal'])
    if normal: k.set(b, 'Normal', normal)
    if q['rough'] < .45: k.set(b, 'Coat Weight', .5); k.set(b, 'Coat Roughness', .08)
    if q['plush']: k.set(b, 'Sheen Weight', .5); k.set(b, 'Sheen Roughness', .4)
    if tag == 'cloud': k.set(b, 'Subsurface Weight', .6); k.set(b, 'Subsurface Scale', .5); k.set(b, 'Subsurface Radius', (1, 1, 1.15))
    # Світіння: власне й від кольорів, яскравіших за білий.
    sep = k.add('SeparateColor', Color=col); mx = k.math('MAXIMUM', k.math('MAXIMUM', sep.outputs[0], sep.outputs[1]), sep.outputs[2]); glow = k.math('MULTIPLY', k.math('MULTIPLY', k.math('SUBTRACT', mx, 1.0, clamp=False), .55), k.math('GREATER_THAN', mx, 1.02))
    g = q['glow']; own = max(g)
    if q['lamp']: glow = k.math('ADD', glow, .55)
    e = k.add('Emission', Color=col, Strength=glow).outputs[0]; sh = k.add('AddShader', i0=b.outputs[0], i1=e).outputs[0]
    if own > 0 and not q['lamp']: sh = k.add('AddShader', i0=sh, i1=k.add('Emission', Color=(*[x / own for x in g], 1), Strength=own).outputs[0]).outputs[0]
    if q['alpha'] < 1: sh = k.add('MixShader', i0=min(1, q['alpha'] + .1), i1=k.add('BsdfTransparent').outputs[0], i2=sh).outputs[0]
    return k.done(sh)

def soft(name, rough=.6, through=.35):
    """Листя й трава: світло частково проходить наскрізь."""
    k = Nodes(name); col = k.add('Attribute', {'attribute_name': 'col'}).outputs['Color']
    return k.done(k.add('MixShader', i0=through, i1=k.add('BsdfPrincipled', Base_Color=col, Roughness=rough).outputs[0], i2=k.add('BsdfTranslucent', Color=k.add('HueSaturation', Saturation=1.1, Value=1.25, Color=col).outputs[0]).outputs[0]).outputs[0])

def spread(q, count, rng, weight=None):
    """Випадкові точки на поверхні: місце, нормаль, колір."""
    P, I = q['P'], q['I']; a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; w = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    if weight is not None: w = w * weight((a + b + c) / 3)
    if w.sum() <= 0: return None
    f = rng.choice(len(I), count, p=w / w.sum()); u, v = rng.random((2, count, 1)); s = u + v > 1; u, v = np.where(s, 1 - u, u), np.where(s, 1 - v, v); t = 1 - u - v
    mix = lambda A: A[I[f, 0]] * t + A[I[f, 1]] * u + A[I[f, 2]] * v
    n = mix(q['N']); return mix(P), n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6), mix(q['C'])

def face(V, J, N):
    """Повертає трикутники обличчям туди, куди дивиться нормаль: інакше вони чорніють."""
    g = np.cross(V[J[:, 1]] - V[J[:, 0]], V[J[:, 2]] - V[J[:, 0]]); bad = (g * N[J[:, 0]]).sum(1) < 0; J = J.copy(); J[bad] = J[bad][:, ::-1]; return J

def frame(n, rng):
    r = rng.normal(size=n.shape); t = np.cross(n, r); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6); return t, np.cross(n, t)

def leaves(q, rng, per, thin=1):
    """Крона й кущ із дрібних листочків поверх м’якої форми."""
    P, I = q['P'], q['I']
    if q['tag'] in ('crown', 'needle'): # Листя росте лише на зеленому: стовбур, сніг, яблука й дах лишаються чисті.
        c = q['C'][I[:, 0]]; I = I[(c[:, 1] > c[:, 0] * 1.25) & (c[:, 1] > c[:, 2] * 1.03)]; q = {**q, 'I': I}
    area = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1).sum() / 2; n = int(min(900000, area * per))
    p, m, c = spread(q, n, rng); t, b = frame(m, rng)
    s = rng.uniform(.055, .1, (n, 1)); up = m * rng.uniform(.35, 1, (n, 1)); p = p + m * rng.uniform(-.04, .07, (n, 1)); d = t + up * .55; d /= np.linalg.norm(d, axis=1, keepdims=True)
    V = np.stack([p, p + d * s * .8 + b * s * .48 * thin, p + d * s * 1.9, p + d * s * .8 - b * s * .48 * thin], 1).reshape(-1, 3); k = np.arange(n)[:, None] * 4; J = np.concatenate([k + [0, 1, 2], k + [0, 2, 3]])
    tone = rng.uniform(.72, 1.28, (n, 1)); warm = rng.normal(0, .05, (n, 1)); c = np.clip(c * tone * np.concatenate([1 + warm * 2, 1 + warm, 1 - warm], 1), 0, 1)
    nn = np.repeat(m * .8 + up * .3 + t * .25, 4, 0); nn /= np.linalg.norm(nn, axis=1, keepdims=True); return V, face(V, J, nn), np.repeat(c, 4, 0), nn

def blades(grounds, tree, cam, rng, count):
    """Трава лише там, куди дивиться камера: зблизька густа, вдалині ширша й рідша."""
    E = np.array(cam.matrix_world.translation); inv = np.array(cam.matrix_world.inverted()); f = 1 / math.tan(cam.data.angle_y / 2); asp = cam['aspect']; out = []
    def see(x):
        v = x @ inv[:3, :3].T + inv[:3, 3]; z = np.maximum(-v[:, 2], .01); return (v[:, 2] < -.5) & (np.abs(v[:, 0]) * f / asp < z * 1.08) & (np.abs(v[:, 1]) * f < z * 1.12), z
    total = []
    for q in grounds:
        c = q['C'].mean(0)
        def w(x): ok, z = see(x); return np.where(ok & (z < 46), 1 / np.maximum(z, 3) ** 1.7, 0)
        r = spread(q, count // len(grounds) * 1, rng, w)
        if r: total.append(r)
    if not total: return None
    p, m, c = [np.concatenate(x) for x in zip(*total)]; ok, z = see(p); green = (c[:, 1] > c[:, 0] * 1.02) & (c[:, 1] > c[:, 2] * 1.5); warm = (c[:, 0] > c[:, 2] * 2.5); ok &= (green | warm) & (m[:, 2] > .3)
    p, m, c, z = p[ok], m[ok], c[ok], z[ok]
    keep = np.ones(len(p), bool)
    for i, x in enumerate(p):
        h = tree.ray_cast(Vector((x[0], x[1], x[2] + .7)), Vector((0, 0, -1)), 1.4)
        if h[0] is None or abs(h[0].z - x[2]) > .03: keep[i] = False
    p, m, c, z = p[keep], m[keep], c[keep], z[keep]; n = len(p)
    patch = np.sin(p[:, 0] * 1.3 + 1) * np.sin(p[:, 1] * 1.7) * .5 + np.sin(p[:, 0] * 3.1 + p[:, 1] * 2.3) * .25
    h = (rng.uniform(.075, .15, n) * (1 + patch * .5) * np.clip(1.12 - z * .008, .85, 1.1))[:, None]; wd = h * .1 * np.clip(z / 9, .9, 2.4)[:, None]
    a = rng.uniform(0, 2 * np.pi, n); side = np.stack([np.cos(a), np.sin(a), a * 0], 1); b = a + rng.normal(1.57, .5, n); lean = np.stack([np.cos(b), np.sin(b), b * 0], 1) * rng.uniform(.1, .6, (n, 1)) * h; up = np.array([0, 0, 1.])
    V = np.stack([p - side * wd, p + side * wd, p + up * h * .55 + lean * .35 - side * wd * .75, p + up * h * .55 + lean * .35 + side * wd * .75, p + up * h + lean], 1).reshape(-1, 3); k = np.arange(n)[:, None] * 5; J = np.concatenate([k + [0, 1, 3], k + [0, 3, 2], k + [2, 3, 4]])
    tone = (rng.uniform(.85, 1.16, n) + patch * .1)[:, None]; hue = rng.normal(0, .06, (n, 1)); c = c * tone * np.concatenate([1 + hue * 2.2, 1 + hue * .4, 1 - hue], 1)
    C = np.repeat(c[:, None], 5, 1) * np.array([.88, .88, 1.22, 1.22, 1.52])[None, :, None]; nn = m * .75 + up * .35 + side * .12; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    nn = np.repeat(nn, 5, 0); return V, face(V, J, nn), np.clip(C.reshape(-1, 3), 0, 1), nn

def world(color, strength, own=None):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; t = w.node_tree; bg = t.nodes['Background']; bg.inputs[1].default_value = strength
    if own is None: bg.inputs[0].default_value = (*color, 1); return
    # Небо світить згори, земля трохи підсвічує знизу.
    g, s, r = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB'); t.links.new(g.outputs['Generated'], s.inputs[0]); m = t.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value = -1; t.links.new(s.outputs[2], m.inputs[0]); t.links.new(m.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0])
    e = r.color_ramp.elements; e[0].position, e[1].position = own[0][0], own[-1][0]; e[0].color, e[1].color = (*own[0][1], 1), (*own[-1][1], 1)
    for p, c in own[1:-1]: e.new(p).color = (*c, 1)

def sunlight(color, power, to, angle=.05):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = color; l.angle = angle; o = bpy.data.objects.new('sun', l); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(TURN @ np.array(to, np.float32)).to_track_quat('Z', 'Y'); bpy.context.scene.collection.objects.link(o); return o

def camera(c, size):
    d = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', d); bpy.context.scene.collection.objects.link(o); m = np.array(c['m'], np.float32).reshape(4, 4).T; k = np.eye(4); k[:3, :3] = TURN; o.matrix_world = Matrix((k @ m).tolist())
    d.sensor_fit = 'VERTICAL'; d.angle_y = math.radians(c['fov']); d.clip_start, d.clip_end = .1, 400; o['aspect'] = size[0] / size[1]; s = bpy.context.scene; s.camera = o; s.render.resolution_x, s.render.resolution_y = size; s.render.resolution_percentage = 100; bpy.context.view_layer.update(); return o

def cycles(samples, bounces=5):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = bounces; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transparent_max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    s.render.film_transparent = True; s.render.use_persistent_data = False; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '32'

def pixels(path):
    im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color' if 'Non-Color' in [x.name for x in type(im.colorspace_settings).bl_rna.properties['name'].enum_items] else 'Raw'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[::-1]

srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def save(rgb, a, to):
    from PIL import Image
    x = np.concatenate([np.clip(rgb, 0, 1), np.clip(a, 0, 1)[..., None]], -1); Image.fromarray((x * 255 + .5).astype(np.uint8)).save(to)
def blur(x, r):
    """М’яке сяйво: зменшена копія тричі усереднюється вздовж обох осей."""
    h, w = x.shape[0] // 8, x.shape[1] // 8; y = x[:h * 8, :w * 8].reshape(h, 8, w, 8, 3).mean((1, 3)); n = max(1, round(r / 8))
    for _ in range(3):
        for ax in (0, 1):
            pad = [(0, 0)] * 3; pad[ax] = (n + 1, n); c = np.cumsum(np.pad(y, pad, 'edge'), ax); take = lambda a, b: np.take(c, np.arange(a, b), ax); y = (take(2 * n + 1, c.shape[ax]) - take(0, c.shape[ax] - 2 * n - 1)) / (2 * n + 1)
    a = np.clip((np.arange(x.shape[0]) + .5) / 8 - .5, 0, h - 1); b = np.clip((np.arange(x.shape[1]) + .5) / 8 - .5, 0, w - 1); a0, b0 = a.astype(int), b.astype(int); a1, b1 = np.minimum(a0 + 1, h - 1), np.minimum(b0 + 1, w - 1); fa, fb = (a - a0)[:, None, None], (b - b0)[None, :, None]
    return (y[a0][:, b0] * (1 - fb) + y[a0][:, b1] * fb) * (1 - fa) + (y[a1][:, b0] * (1 - fb) + y[a1][:, b1] * fb) * fa

def scene(path, to, samples=64, k=1.0):
    t0 = time.time(); S = load(path); clean(); SCENE[0] = S['name']; rng = np.random.default_rng(7); W, H = [round(x * k) for x in S['size']]; name = S['name']; cam = camera(S['cam'], (W, H)); grassy = name in GREEN; grounds = []; solid = []; cards = soft('leaf')
    for i, q in enumerate(S['parts']):
        if q['tag'] == 'grass' and grassy: continue
        if q['tag'] == 'cloud': cloud(q, i, .06 if name in ('rainbow', 'cloud') else .34); continue
        make(f'p{i}', q['P'], q['I'], q['C'], q['N'], paint(f'm{i}', q))
        if q['tag'] != 'leaf': solid.append(q)
        if q['tag'] == 'ground': grounds.append(q)
        if q['tag'] == 'needle': make(f'l{i}', *leaves(q, rng, 1900, .5), cards)
        if q['tag'] in ('leaf', 'crown'): make(f'l{i}', *leaves(q, rng, 1500), cards)
    if grassy and grounds:
        n = 0; Ps, Is = [], []
        for q in solid: Ps.append(q['P']); Is.append(q['I'] + n); n += len(q['P'])
        tree = BVHTree.FromPolygons(np.concatenate(Ps).tolist(), np.concatenate(Is).tolist()); g = blades(grounds, tree, cam, rng, 1100000)
        if g: make('grass', *g, soft('grass', .55, .4)); print('blades', len(g[0]) // 5)
    sky, sp = np.array(S['sky'][0]), S['sky'][1]; back = S.get('back') and [np.array(x) for x in S['back']]
    amb = sky * (sp * 2.1 * .667 + .55) / math.pi * (.72 if name == 'rainbow' else 1); world(None, 1, [(0, amb * .35), (.5, amb * .8), (.62, amb), (1, amb * 1.05)]) ; sunlight(S['sun'][0], S['sun'][1] * 1.12, S['sun'][2], .06)
    s = bpy.context.scene; cycles(samples); vl = bpy.context.view_layer; w = s.world; tmp = f'{to}.exr'
    fog = S.get('fog')
    s.render.filepath = tmp; bpy.ops.render.render(write_still=True); px = pixels(tmp); rgb, a = px[..., :3].copy(), px[..., 3].copy()
    if back:
        yy, xx = np.mgrid[0:H, 0:W]; f = math.tan(math.radians(S['cam']['fov']) / 2); R = np.array(S['cam']['m']).reshape(4, 4).T[:3, :3]; d = np.stack([(xx + .5 - W / 2) / (H / 2) * f, (H / 2 - yy - .5) / (H / 2) * f, -np.ones_like(xx, float)], -1); fwd = 1 / np.linalg.norm(d, axis=-1); d = (d * fwd[..., None]) @ R.T
        t = np.clip(d[..., 1:2] * 2.6, 0, 1) ** .8; sk = back[1] * (1 - t) + back[0] * t
        if S['stars']: sk = sk + stars(rng, H, W, d)
        if fog:
            m = depth(S, tmp, W, H); q = np.clip((m - fog[1]) / (fog[2] - fog[1]), 0, 1)[..., None]; rgb = rgb * (1 - q) + np.array(fog[0]) * q * a[..., None]
        rgb = rgb + sk * (1 - a[..., None]); a = np.ones_like(a)
    else: rgb = rgb / np.maximum(a, 1e-4)[..., None]
    if S['shafts']:
        ux, uy = (np.arange(W) + .5) / W, 1 - (np.arange(H) + .5) / H; ux, uy = np.meshgrid(ux, uy); z = (ux - .45) * 1.7 / (1.6 - uy * .75); r = np.maximum(0, np.sin(z * 16) * .5 + .5) ** 3 * .6 + np.maximum(0, np.sin(z * 27 + 1) * .5 + .5) ** 4 * .4; e = np.clip((uy - .15) / .85, 0, 1); e = e * e * (3 - 2 * e); rgb = rgb + (r * e * .22)[..., None] * np.array([.7, 1, 1])
    if back: rgb = rgb + blur(np.maximum(rgb - .95, 0).astype(np.float32), 40 * k) * .5 + (blur(rgb.astype(np.float32), 26 * k) - rgb) * .04
    c = rgb * 1.24; c = c * (1 + c * .22) / (1 + c * .42); l = lum(c)[..., None]; c = np.maximum(0, l + (c - l) * 1.16); save(srgb(c), a, to); Path(tmp).unlink(missing_ok=True); print(name, round(time.time() - t0), 's')

def neutral(c, ex=1.04):
    c = c * ex; x = c.min(-1, keepdims=True); c = c - np.where(x < .08, x - 6.25 * x * x, .04); p = c.max(-1, keepdims=True); k = .24; n = 1 - k * k / np.maximum(p + k - .76, 1e-6); d = c * n / np.maximum(p, 1e-6); g = 1 - 1 / (.15 * (p - n) + 1); c = np.where(p < .76, c, d * (1 - g) + n * g); l = lum(np.maximum(c, 0))[..., None]; return np.maximum(0, l + (c - l) * 1.08)

def fuzz(q, rng, per, long):
    """Плюшевий ворс героїв. Чорні носики лишаються гладенькими."""
    P, I = q['P'], q['I']; dark = q['C'][I[:, 0]].max(1) < .02; q = {**q, 'I': I[~dark]}; I = q['I']
    if not len(I): return None
    area = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1).sum() / 2; n = int(min(160000, area * per)); r = spread(q, n, rng)
    if not r: return None
    p, m, c = r; t, _ = frame(m, rng); h = long * rng.uniform(.5, 1.1, (n, 1)); d = m + t * .55 + np.array([0, 0, -.25]); d /= np.linalg.norm(d, axis=1, keepdims=True); side = np.cross(d, m); side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-5); w = long * .15
    V = np.stack([p - side * w, p + side * w, p + d * h], 1).reshape(-1, 3); J = np.arange(n * 3).reshape(-1, 3); nn = np.repeat(m, 3, 0); c = np.minimum(np.maximum(c, 0), 1); v = rng.uniform(.93, 1.05, (n, 1)); C = np.stack([(1 - (1 - c) ** e) * v for e in (1.7, 1.7, 2.3)], 1).reshape(-1, 3); return V, face(V, J, nn), C, nn

def lawn(q, rng, count, size):
    """Коротка трава на верхівках клітинок-світів, лише на зеленому."""
    P, I = q['P'], q['I']; c = q['C'][I[:, 0]]; g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); up = g[:, 2] / np.maximum(np.linalg.norm(g, axis=1), 1e-9); ok = (up > .93) & (c[:, 1] > c[:, 0] * 1.25) & (c[:, 1] > c[:, 2] * 1.5) & (np.linalg.norm(g, axis=1) > 1e-7)
    if not ok.any(): return None
    p, m, c = spread({**q, 'I': I[ok]}, count, rng); tree = BVHTree.FromPolygons(P.tolist(), I.tolist()); near = [tree.ray_cast(Vector((x, y, z + .22)), Vector((0, 0, -1)), .3)[3] for x, y, z in p.tolist()]; keep = np.array([d is not None and abs(d - .22) < .0008 for d in near]); p, m, c = p[keep], m[keep], c[keep]; n = len(p); h = size * rng.uniform(.6, 1.15, (n, 1)); a = rng.uniform(0, 6.283, n); s = np.stack([np.cos(a), np.sin(a), a * 0], 1); b = rng.uniform(0, 6.283, n); lean = np.stack([np.cos(b), np.sin(b), b * 0], 1) * h * rng.uniform(.1, .6, (n, 1))
    V = np.stack([p - s * h * .13, p + s * h * .13, p + lean + np.array([0, 0, 1.]) * h], 1).reshape(-1, 3); J = np.arange(n * 3).reshape(-1, 3); nn = np.repeat(m, 3, 0); C = (np.repeat((c * rng.uniform(.85, 1.15, (n, 1)))[:, None], 3, 1) * np.array([.85, .85, 1.3])[None, :, None]).reshape(-1, 3); return V, face(V, J, nn), np.clip(C, 0, 1), nn

def wipe():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for box in (bpy.data.meshes, bpy.data.cameras, bpy.data.lights, bpy.data.worlds):
        for x in list(box): box.remove(x)

CACHE, STEP = {}, 4.3
PEOPLE = {'kozak', 'kozachka', 'princess', 'fairy', 'mermaid', 'pirate', 'ninja', 'knight', 'astronaut', 'snowman'}
def model(S, rng, fur=True, grass=0):
    """Усі частини предмета; матеріали спільні для багатьох картинок."""
    for i, q in enumerate(S['parts']):
        key = json.dumps({k: q[k] for k in ('tag', 'basic', 'rough', 'metal', 'coat', 'alpha', 'glow', 'plush', 'lamp', 'hold')}); m = CACHE.get(key) or CACHE.setdefault(key, paint('m', q)); make(f'p{i}', q['P'], q['I'], q['C'], q['N'], m)
        if q['plush'] and fur and not q['hold'] and len(q['P']):
            f = fuzz(q, rng, 90000, .0105) if S['cam']['m'][14] < 6 else fuzz(q, rng, 15000, .028)
            if f: make('fuzz', *f, CACHE.get('fuzz') or CACHE.setdefault('fuzz', soft('fuzz', .9, .42)))
        if grass and not q['basic'] and q['alpha'] == 1:
            g = lawn(q, rng, grass, .062)
            if g: make('lawn', *g, CACHE.get('lawn') or CACHE.setdefault('lawn', soft('lawn', .6, .35)))

def shoot(tmp): bpy.context.scene.render.filepath = tmp; bpy.ops.render.render(write_still=True); return pixels(tmp)

def sprites(src, dst, share='0/1', samples=32):
    from PIL import Image
    clean(); k, n = map(int, share.split('/')); cycles(samples, 4); bpy.context.scene.cycles.adaptive_threshold = .05; s = bpy.context.scene; s.render.threads_mode = 'FIXED'; s.render.threads = max(1, 4 // n); t0 = time.time(); done = 0
    for f in sorted(Path(src).glob('*.json'))[k::n]:
        to = Path(dst) / f'{f.stem}.webp'
        if to.exists(): continue
        S = load(f.with_suffix('')); rng = np.random.default_rng(5); w, h = S['size']; big = 1.0 if f.stem.startswith('w-') else 1.5; wipe(); camera(S['cam'], (round(w * big), round(h * big))); model(S, rng, fur=not PEOPLE & set(f.stem.split('-')[:2]))
        world(None, 1, [(0, np.array([.42, .38, .46])), (.42, np.array([.62, .6, .7])), (.6, np.array([.86, .93, 1.06])), (1, np.array([.8, .92, 1.12]))]); sunlight([1, .88, .73], 2.5, [-4, 5.8, 8], .2); sunlight([.8, .9, 1], 1.5, [5, 6, -7], .3)
        px = shoot(f'{to}.{k}.exr'); a = np.clip(px[..., 3], 0, 1); c = srgb(np.clip(neutral(px[..., :3] / np.maximum(a, 1e-4)[..., None]), 0, 1)); Path(f'{to}.{k}.exr').unlink()
        # Зменшуємо з множенням на прозорість, щоб на краях не було темної облямівки.
        im = np.concatenate([c * a[..., None], a[..., None]], -1); im = np.stack([np.asarray(Image.fromarray(im[..., i].astype(np.float32)).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); A = np.clip(im[..., 3:], 0, 1); A = np.where(A < .012, 0, A); rgb = np.where(A > 0, im[..., :3] / np.maximum(A, 1e-3), 0)
        Image.fromarray((np.clip(np.concatenate([rgb, A], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(to, quality=88, method=4); done += 1
    print('sprites', done, round(time.time() - t0), 's')

def cells(src, dst, names, samples=64, k=1.0):
    from PIL import Image
    clean(); cycles(samples, 5); s = bpy.context.scene
    for name in names:
        t0 = time.time(); S = load(f'{src}/{name}'); board = name == 'board'; w, h = [round(x * k) for x in S['size']]; rng = np.random.default_rng(5); wipe(); cam = camera(S['cam'], (w, h)); model(S, rng, grass=420000 if board else 60000)
        world(None, 1, [(0, np.array([.4, .42, .55])), (.45, np.array([.66, .68, .8])), (.6, np.array([.78, .88, 1.02])), (1, np.array([.74, .88, 1.1]))]); sunlight([1, .87, .68], 2.7, [-7, 15, 6] if board else [-7, 13, 6], .16); sunlight([.8, .9, 1], .7, [7, 6, -8], .3)
        y = -1.28 if board else -1.1; tmp = f'{dst}/{name}.exr'; px = shoot(tmp); fg = [o for o in s.objects if o.type == 'MESH']
        for o in fg: o.visible_camera = False
        fl = make('floor', np.array([[-60, -60, y], [60, -60, y], [60, 60, y], [-60, 60, y]]), np.array([[0, 1, 2], [0, 2, 3]]), smooth=False); fl.is_shadow_catcher = True; sh = shoot(tmp)[..., 3]; Path(tmp).unlink()
        a = np.clip(px[..., 3], 0, 1); c = srgb(np.clip(neutral(px[..., :3] / np.maximum(a, 1e-4)[..., None]), 0, 1)); sa = np.clip(sh * 1.05, 0, 1) * (.46 if board else .42); under = np.array([42, 63, 134]) / 255 * sa[..., None]; ua = sa
        if board: # Лінії зошита під світами.
            f = math.tan(math.radians(S['cam']['fov']) / 2); M = np.array(S['cam']['m']).reshape(4, 4).T; yy, xx = np.mgrid[0:h, 0:w]; d = np.stack([(xx + .5 - w / 2) / (h / 2) * f, (h / 2 - yy - .5) / (h / 2) * f, -np.ones(xx.shape)], -1) @ M[:3, :3].T; t = (-1.27 - M[1, 3]) / d[..., 1]; X = np.stack([M[0, 3] + d[..., 0] * t, M[2, 3] + d[..., 2] * t], -1) - STEP / 2; fw = np.abs(np.gradient(X, axis=1)) + np.abs(np.gradient(X, axis=0))
            def ln(q, w0): e = (.5 - np.abs((X / q) % 1 - .5)) * q; b = fw * .75 + w0; v = np.clip((e - b * .5) / (b * .5), 0, 1); return (1 - v * v * (3 - 2 * v)).max(-1)
            r = np.linalg.norm(X + .5, axis=-1); v = np.clip((r - 19.5) / (4 - 19.5), 0, 1); g = np.maximum(ln(STEP, .03) * .8, ln(STEP * .25, .006) * .34) * v * v * (3 - 2 * v); under = np.array([.75, .84, .98]) * g[..., None] + under * (1 - g[..., None]); ua = g + ua * (1 - g)
        A = a + ua * (1 - a); rgb = (c * a[..., None] + under * (1 - a[..., None])) / np.maximum(A, 1e-4)[..., None]; u, v = (np.arange(w) + .5) / w, (np.arange(h) + .5) / h
        if board: e = lambda x: np.clip(np.minimum(x, 1 - x) / .025, 0, 1); A = A * e(u)[None] * e(v)[:, None]
        else: A = A * np.clip((.5 - np.hypot(u[None] - .5, (v[:, None] - .5) / (1.04 if name.startswith('tile') else 1.2))) / .06, 0, 1)
        Image.fromarray((np.clip(np.concatenate([rgb, A[..., None]], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{dst}/{name}.webp', quality=88, method=6); print(name, round(time.time() - t0), 's')

def stars(rng, H, W, d):
    out = np.zeros((H, W, 3), np.float32); k = H / 1440
    for _ in range(420):
        x, y, r, b = rng.random() * W, rng.random() ** 1.3 * H * .75, rng.uniform(.8, 1.4 + 2.2 * rng.random() ** 6) * k, rng.uniform(.25, 1.3); R = int(r * 5) + 2; X, Y = np.arange(max(0, int(x) - R), min(W, int(x) + R)), np.arange(max(0, int(y) - R), min(H, int(y) + R)); g = np.exp(-((X[None] - x) ** 2 + (Y[:, None] - y) ** 2) / (2 * r * r)); out[Y[0]:Y[0] + len(Y), X[0]:X[0] + len(X)] += (g * b)[..., None] * np.array([1, .95, .88]) if len(Y) and len(X) else 0
    band = np.exp(-(np.abs(d[..., 1] - .22 - d[..., 0] * .35) / .17) ** 2)[..., None]; return out + .13 * band * np.array([.7, .35, 1])

def depth(S, tmp, W, H):
    """Глибина окремим швидким кадром: з неї виходить серпанок удалині."""
    s = bpy.context.scene; k = Nodes('depth'); d = k.add('CameraData').outputs['View Z Depth']; m = k.done(k.add('Emission', Color=(1, 1, 1, 1), Strength=d).outputs[0]); vl = bpy.context.view_layer; vl.material_override = m; c = s.cycles; c.samples, c.use_denoising, c.max_bounces, c.use_adaptive_sampling = 8, False, 0, False
    s.render.filepath = tmp; bpy.ops.render.render(write_still=True); p = pixels(tmp); return p[..., 0] / np.maximum(p[..., 3], .05)

def cloud(q, i, glow):
    """Хмара з куль зливається в одну пухку форму."""
    size = np.ptp(q['P'][:, 0]); o = make(f'c{i}', q['P'], q['I'], None, None, None); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = size / 90; r.use_smooth_shade = True; sm = o.modifiers.new('s', 'SMOOTH'); sm.iterations = 7; sm.factor = .6
    for n, z, st in (('CLOUDS', .16, .055), ('CLOUDS', .06, .02)):
        t = bpy.data.textures.new(f't{i}{z}', n); t.noise_scale = size * z; t.noise_depth = 3; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = size * st; d.mid_level = .5; d.texture_coords = 'GLOBAL'
    k = Nodes(f'cloud{i}'); c = (*np.clip(q['C'].mean(0), 0, 1), 1); b = k.add('BsdfPrincipled', Base_Color=c, Roughness=1.0, Subsurface_Weight=.7, Subsurface_Scale=float(size * .12), Subsurface_Radius=(1, 1, 1)); o.data.materials.append(k.done(k.add('AddShader', i0=b.outputs[0], i1=k.add('Emission', Color=c, Strength=glow).outputs[0]).outputs[0]))

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'scene': scene(a[1], a[2], int(a[3]) if len(a) > 3 else 64, float(a[4]) if len(a) > 4 else 1.0)
    if a[0] == 'sprites': sprites(a[1], a[2], *a[3:4])
    if a[0] == 'cells': cells(a[1], a[2], a[3].split(','), *([int(a[4]), float(a[5])] if len(a) > 5 else []))
