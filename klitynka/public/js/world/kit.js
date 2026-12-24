// Будівельний набір 3D-світу: кожна модель зварена в одну сітку з кольорами у вершинах, тож лісу досить кількох викликів відеокарти.
import * as T from '/vendor/three-188.js';

const TAU = Math.PI * 2;
/** Фарбує сітку й ставить її на місце: p — позиція, s — розмір, r — поворот. */
export function put(geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
  const g = geo.clone(), n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  if (Array.isArray(s)) g.scale(...s); else g.scale(s, s, s);
  if (r[0]) g.rotateX(r[0]); if (r[1]) g.rotateY(r[1]); if (r[2]) g.rotateZ(r[2]);
  return g.translate(...p);
}
export const weld = (...parts) => T.mergeGeometries(parts.flat(9).filter(Boolean));
/** Переносить уже зварену модель. */
export const move = (g, p = [0, 0, 0], s = 1, r = [0, 0, 0]) => { const x = g.clone(); x.scale(s, s, s); if (r[0]) x.rotateX(r[0]); if (r[1]) x.rotateY(r[1]); if (r[2]) x.rotateZ(r[2]); return x.translate(...p); };

const memo = new Map(), once = (k, f) => memo.get(k) ?? (memo.set(k, f()), memo.get(k));
export const sph = (a = 18, b = 14) => once(`s${a}${b}`, () => new T.SphereGeometry(1, a, b));
export const cyl = (top = 1, bottom = 1, seg = 14) => once(`c${top}|${bottom}|${seg}`, () => new T.CylinderGeometry(top, bottom, 1, seg));
export const cone = (seg = 14) => once(`k${seg}`, () => new T.ConeGeometry(1, 1, seg));
export const cap = (r, l) => once(`p${r}|${l}`, () => new T.CapsuleGeometry(r, l, 5, 12));
export const ring = (r, arc = TAU, seg = 28) => once(`t${r}${arc}${seg}`, () => new T.TorusGeometry(1, r, 8, seg, arc));
/** Брусок зі скошеними краями: на них лягає відблиск, і форма не здається картонною. */
export function box(w, h, d, bevel = 0.05) {
  return once(`b${w}|${h}|${d}|${bevel}`, () => {
    const b = Math.min(bevel, w / 2.2, h / 2.2, d / 2.2), x = w / 2 - b, y = h / 2 - b, q = new T.Shape([[-x, -y], [x, -y], [x, y], [-x, y]].map(([i, j]) => new T.Vector2(i, j)));
    return new T.ExtrudeGeometry(q, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -d / 2 + b);
  });
}
export const flat = (pts, depth, bevel = 0.03) => new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2);
export const star = (r = 1, depth = 0.3) => once(`star${r}${depth}`, () => flat(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? r * 0.52 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), depth, 0.06 * r));
export const lathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);
/** Нерівна куля для крон і каміння. */
export function blob(r, seed = 1, amp = 0.12) {
  return once(`l${r}|${seed}|${amp}`, () => {
    const g = new T.SphereGeometry(r, 16, 12), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + amp * (Math.sin(x * 4 + seed) * Math.sin(y * 4 + seed * 2) + Math.sin(z * 5 + seed * 3) * 0.6); p.setXYZ(i, x * r * k, y * r * k, z * r * k); }
    g.computeVertexNormals();
    // Перший і останній стовпчики сітки збігаються: спільна нормаль ховає шов.
    const m = g.attributes.normal; for (let j = 0; j <= 12; j++) { const a = j * 17, b = a + 16, v = [m.getX(a) + m.getX(b), m.getY(a) + m.getY(b), m.getZ(a) + m.getZ(b)], l = Math.hypot(...v) || 1; for (const i of [a, b]) m.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
    return g;
  });
}

/**
 * Затемнює низ моделі й нижні грані, підсвічує верх: так м’яке світло неба лягає у вершини й нічого не коштує відеокарті.
 * k — сила, cool і warm — відтінки тіні та світла.
 */
export function shade(g, k = 1, cool = '#6f7fd0', warm = '#fff3c4') {
  const p = g.attributes.position, m = g.attributes.normal, c = g.attributes.color, a = new T.Color(cool), w = new T.Color(warm);
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, hh = Math.max(0.001, g.boundingBox.max.y - y0);
  for (let i = 0; i < p.count; i++) {
    const h = (p.getY(i) - y0) / hh, up = m.getY(i) * 0.5 + 0.5, v = Math.min(1, 0.45 * h + 0.55 * up), dark = (1 - v) * (1 - v) * 0.62 * k, lite = v * v * 0.2 * k;
    const r = c.getX(i), q = c.getY(i), b = c.getZ(i), f = 1 - dark;
    c.setXYZ(i, r * f + (r * a.r * 1.4 - r * f) * dark * 0.45 + (w.r - r) * r * lite, q * f + (q * a.g * 1.4 - q * f) * dark * 0.45 + (w.g - q) * q * lite, b * f + (b * a.b * 1.4 - b * f) * dark * 0.45 + (w.b - b) * b * lite);
  }
  return g;
}
/** Крона: клубочки зі спільною округлою нормаллю, тож світло огинає її цілою хмаркою, а не кожну кульку окремо. */
export function puff(parts, mix = 0.5, y = null) {
  const g = weld(parts), p = g.attributes.position, m = g.attributes.normal, v = new T.Vector3(), n = new T.Vector3();
  g.computeBoundingBox(); const o = g.boundingBox.getCenter(new T.Vector3()); if (y !== null) o.y = y;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(o).normalize(); n.fromBufferAttribute(m, i).lerp(v, mix).normalize(); m.setXYZ(i, n.x, n.y, n.z); }
  return g;
}

// ── Матеріали. time спільний: вітер, обертання монет і хвилі рахує відеокарта. ──
export const clockU = { value: 0 };
/** Світло по контуру: колір бере світ, у якому стоїть модель. */
export const rimU = { rim: { value: new T.Color('#dff0ff') }, rimK: { value: 0.5 } };
const RIM = `float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.4);vec3 upV=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  outgoingLight+=rim*fr*rimK*(.2+.8*clamp(dot(normal,upV)*.65+.45,0.,1.))*(.35+.65*diffuseColor.rgb);\n#include <opaque_fragment>`;
export const patch = (m, key, code = '', more = {}, head = '') => { m.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { time: clockU }, rimU, more);
  s.vertexShader = `uniform float time;${head}\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${code}`);
  s.fragmentShader = `uniform vec3 rim;uniform float rimK;\n${s.fragmentShader}`.replace('#include <opaque_fragment>', RIM);
}; m.customProgramCacheKey = () => key; return m; };
const base = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, ...o });
const BEND = 'float ph=time*1.7+instanceMatrix[3].x*.55+instanceMatrix[3].z*.8;float k=transformed.y*transformed.y;';
export const MAT = {
  solid: patch(base(), 'solid'),
  shiny: patch(base({ roughness: 0.24, metalness: 0.04 }), 'solid'),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
  /** Самосвітні речі: кристали, ліхтарі, вікна. Далі їх підхоплює сяйво кадру. */
  lamp: patch(base({ roughness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.55 }), 'lamp'),
  wind: patch(base(), 'wind', `#ifdef USE_INSTANCING\n${BEND}transformed.x+=(sin(ph)*.6+sin(ph*2.3)*.25)*k*.022;transformed.z+=cos(ph*.8)*k*.01;\n#endif`),
  grass: patch(base({ side: T.DoubleSide }), 'grass', `#ifdef USE_INSTANCING\n${BEND}transformed.x+=(sin(ph*1.4)*.7+sin(ph*3.1)*.3)*k*.55;\n#endif`),
  weed: patch(base(), 'weed', '#ifdef USE_INSTANCING\nfloat ph=time*1.3+instanceMatrix[3].x;transformed.x+=sin(ph+transformed.y*1.8)*.16*transformed.y;\n#endif'),
  spin: patch(base({ roughness: 0.2, metalness: 0.35, emissive: '#ff9d00', emissiveIntensity: 0.42 }), 'spin', '#ifdef USE_INSTANCING\nfloat a=time*2.6+instanceMatrix[3].x*.7;float cs=cos(a),sn=sin(a);transformed.xz=mat2(cs,-sn,sn,cs)*transformed.xz;transformed.y+=sin(time*2.4+instanceMatrix[3].x)*.07;\n#endif'),
};
// Кристали світяться власним кольором, а не білим.
{ const f = MAT.lamp.onBeforeCompile; MAT.lamp.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'); }; }

/** М’яке студійне середовище з кольорів неба й землі: від нього відблиски на очах, монетах і машинах. */
export function studio(r, sky, ground, glow = '#ffffff') {
  const s = new T.Scene(), m = new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(sky) }, b: { value: new T.Color(ground) }, c: { value: new T.Color(glow) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,c;varying vec3 d;void main(){vec3 n=normalize(d);vec3 k=mix(b*.55,mix(vec3(1.),a,.55),smoothstep(-.25,.45,n.y));k+=c*5.*smoothstep(.93,.985,dot(n,normalize(vec3(-.55,.65,.55))));k+=c*1.6*smoothstep(.9,.98,dot(n,normalize(vec3(.8,.35,.35))));gl_FragColor=vec4(k,1.);}' });
  s.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), m)); const g = new T.PMREMGenerator(r), t = g.fromScene(s, 0.02, 0.1, 40, { size: 128 }); g.dispose(); m.dispose(); return t;
}
export const mesh = (geo, m = MAT.solid, shadow = true) => { const x = new T.Mesh(geo, m); x.castShadow = shadow; x.receiveShadow = shadow; return x; };
export const group = (...k) => { const g = new T.Group(); const list = k.flat(5).filter(Boolean); if (list.length) g.add(...list); return g; };
export const at = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => t * t * (3 - 2 * t);
export const bounce = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
/** Випадкові числа з однаковим результатом для того самого зерна. */
export const dice = (seed) => { let s = seed; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); }; };
export { T, TAU };
