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

// ── Матеріали. time спільний: вітер, обертання монет і хвилі рахує відеокарта. ──
export const clockU = { value: 0 };
const patch = (m, key, code) => { m.onBeforeCompile = (s) => { s.uniforms.time = clockU; s.vertexShader = `uniform float time;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${code}`); }; m.customProgramCacheKey = () => key; return m; };
const base = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, ...o });
const BEND = 'float ph=time*1.7+instanceMatrix[3].x*.55+instanceMatrix[3].z*.8;float k=transformed.y*transformed.y;';
export const MAT = {
  solid: base(),
  shiny: base({ roughness: 0.32 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
  wind: patch(base(), 'wind', `#ifdef USE_INSTANCING\n${BEND}transformed.x+=(sin(ph)*.6+sin(ph*2.3)*.25)*k*.022;transformed.z+=cos(ph*.8)*k*.01;\n#endif`),
  grass: patch(base({ side: T.DoubleSide }), 'grass', `#ifdef USE_INSTANCING\n${BEND}transformed.x+=(sin(ph*1.4)*.7+sin(ph*3.1)*.3)*k*.55;\n#endif`),
  weed: patch(base(), 'weed', '#ifdef USE_INSTANCING\nfloat ph=time*1.3+instanceMatrix[3].x;transformed.x+=sin(ph+transformed.y*1.8)*.16*transformed.y;\n#endif'),
  spin: patch(base({ roughness: 0.35, emissive: '#ff9d00', emissiveIntensity: 0.32 }), 'spin', '#ifdef USE_INSTANCING\nfloat a=time*2.6+instanceMatrix[3].x*.7;float cs=cos(a),sn=sin(a);transformed.xz=mat2(cs,-sn,sn,cs)*transformed.xz;transformed.y+=sin(time*2.4+instanceMatrix[3].x)*.07;\n#endif'),
};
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
