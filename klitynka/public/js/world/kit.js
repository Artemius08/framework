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

/** Скільки граней у круглих форм: у грі k = 1, для намальованих фонів і картинок більше. */
export const Q = { k: 1 };
const fine = (n) => (n > 8 ? Math.round(n * Q.k) : n);
const memo = new Map(), once = (key, f) => { const k = `${key}@${Q.k}`; return memo.get(k) ?? (memo.set(k, f()), memo.get(k)); };
export const sph = (a = 18, b = 14) => once(`s${a}|${b}`, () => new T.SphereGeometry(1, Math.round(a * Q.k), Math.round(b * Q.k)));
export const cyl = (top = 1, bottom = 1, seg = 14) => once(`c${top}|${bottom}|${seg}`, () => new T.CylinderGeometry(top, bottom, 1, fine(seg)));
export const cone = (seg = 14) => once(`k${seg}`, () => new T.ConeGeometry(1, 1, fine(seg)));
export const cap = (r, l) => once(`p${r}|${l}`, () => new T.CapsuleGeometry(r, l, Math.round(5 * Q.k), Math.round(12 * Q.k)));
export const ring = (r, arc = TAU, seg = 28) => once(`t${r}|${arc}|${seg}`, () => new T.TorusGeometry(1, r, Math.round(8 * Q.k), fine(seg), arc));
/** Брусок зі скошеними краями: на них лягає відблиск, і форма не здається картонною. */
export function box(w, h, d, bevel = 0.05) {
  return once(`b${w}|${h}|${d}|${bevel}`, () => {
    const b = Math.min(bevel, w / 2.2, h / 2.2, d / 2.2), x = w / 2 - b, y = h / 2 - b, q = new T.Shape([[-x, -y], [x, -y], [x, y], [-x, y]].map(([i, j]) => new T.Vector2(i, j)));
    return new T.ExtrudeGeometry(q, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -d / 2 + b);
  });
}
export const flat = (pts, depth, bevel = 0.03) => new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2);
export const star = (r = 1, depth = 0.3) => once(`star${r}${depth}`, () => flat(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? r * 0.52 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), depth, 0.06 * r));
export const lathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), fine(seg));
/** Нерівна куля для крон і каміння. */
export function blob(r, seed = 1, amp = 0.12) {
  return once(`l${r}|${seed}|${amp}`, () => {
    const W = Math.round(16 * Q.k), H = Math.round(12 * Q.k), g = new T.SphereGeometry(r, W, H), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + amp * (Math.sin(x * 4 + seed) * Math.sin(y * 4 + seed * 2) + Math.sin(z * 5 + seed * 3) * 0.6); p.setXYZ(i, x * r * k, y * r * k, z * r * k); }
    g.computeVertexNormals();
    // Перший і останній стовпчики сітки збігаються: спільна нормаль ховає шов.
    const m = g.attributes.normal; for (let j = 0; j <= H; j++) { const a = j * (W + 1), b = a + W, v = [m.getX(a) + m.getX(b), m.getY(a) + m.getY(b), m.getZ(a) + m.getZ(b)], l = Math.hypot(...v) || 1; for (const i of [a, b]) m.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
    return g;
  });
}

/** Плавний обрис для lathe з кількох точок. */
export const smooth = (pts, n = 5) => new T.SplineCurve((pts[0][1] > pts.at(-1)[1] ? [...pts].reverse() : pts).map(([x, y]) => new T.Vector2(x, y))).getPoints((pts.length - 1) * Math.round(n * Q.k)).map((p) => [Math.max(0, p.x), p.y]);
/** Тіло обертання з ребрами: кактус, корзинка тістечка, шатро. */
export function ribbed(pts, n, amp, per = 4) {
  const S = n * Math.round(per * Q.k), g = new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), S), p = g.attributes.position, L = pts.length;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + amp * Math.cos(Math.atan2(z, x) * n); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); const m = g.attributes.normal;
  for (let j = 0; j < L; j++) { const b = S * L + j, v = [m.getX(j) + m.getX(b), m.getY(j) + m.getY(b), m.getZ(j) + m.getZ(b)], l = Math.hypot(...v) || 1; for (const i of [j, b]) m.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
  return g;
}
/** Листок: вигнута пластина вздовж осі z. w — півширина, up — як круто росте, sag — як звисає, cut — глибина зубчиків, fold — згин уздовж прожилки. */
export function leaf(len, w, sag = 0.6, { up = 0.5, cut = 0, fold = 0.3, n = 8, wide = 0.6 } = {}) {
  const N = cut ? n : Math.round(n * Q.k), P = [], I = [];
  for (const s of [0, 1]) {
    const o = P.length / 3;
    for (let i = 0; i <= N; i++) { const t = i / N, y = len * (up * t - (up + sag) * t * t) - s * 0.012, z = len * t * (1 - 0.16 * sag * t), k = w * Math.sin(Math.PI * Math.min(1, 0.04 + 0.96 * t ** wide)) ** 0.85 * (cut && i % 2 ? 1 - cut : 1); P.push(-k, y - fold * k, z - (cut && i % 2 ? 0 : cut * k * 0.4), 0, y, z, k, y - fold * k, z - (cut && i % 2 ? 0 : cut * k * 0.4)); }
    for (let i = 0; i < N; i++) for (const c of [0, 1]) { const a = o + i * 3 + c, b = a + 1, d = a + 3, e = a + 4; if (s) I.push(a, b, d, b, e, d); else I.push(a, d, b, b, d, e); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Трубка вздовж кривої f(t) → [x, y]; r — товщина, числом або функцією. */
export function pipe(f, r, seg = 16, side = 9) {
  const S = Math.round(seg * Q.k), D = Math.round(side * Q.k), R = typeof r === 'function' ? r : () => r, P = [], N = [], I = [];
  for (let i = 0; i <= S; i++) {
    const t = i / S, [x, y] = f(t), [a, b] = f(t - 0.004), [c, d] = f(t + 0.004), l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, ny = (c - a) / l, w = R(t);
    for (let j = 0; j <= D; j++) { const u = (j / D) * TAU, k = Math.cos(u), s = Math.sin(u); P.push(x + nx * k * w, y + ny * k * w, s * w); N.push(nx * k, ny * k, s); if (i < S && j < D) { const q = i * (D + 1) + j; I.push(q, q + 1, q + D + 1, q + 1, q + D + 2, q + D + 1); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** Яскравіше за білий: вікна й лампи світяться навіть уночі. */
export const glow = (g, k = 2.2) => { const c = g.attributes.color; for (let i = 0; i < c.count * 3; i++) c.array[i] *= k; return g; };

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
/** Колір, яскравіший за білий, світиться сам: вікна, ліхтарі, фари. */
export const SHINE = `#ifdef USE_COLOR\nfloat gl=max(max(vColor.r,vColor.g),vColor.b);if(gl>1.02)outgoingLight+=vColor.rgb*(gl-1.)*.55;\n#endif\n`;
/** Де біжить герой: трава розступається під ногами. */
export const heroU = { value: new T.Vector3(0, 0, 99) };
const RIM = `${SHINE}float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.4);vec3 upV=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  outgoingLight+=rim*fr*rimK*(.2+.8*clamp(dot(normal,upV)*.65+.45,0.,1.))*(.35+.65*diffuseColor.rgb);\n#include <opaque_fragment>`;
export const patch = (m, key, code = '', more = {}, head = '') => { m.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { time: clockU, who: heroU }, rimU, more);
  s.vertexShader = `uniform float time;uniform vec3 who;${head}\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${code}`);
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
  wind: patch(base(), 'wind', `#ifdef USE_INSTANCING\n${BEND}transformed.x+=(sin(ph)*.6+sin(ph*2.3)*.25+.5*sin(time*.5-instanceMatrix[3].x*.22))*k*.026;transformed.z+=cos(ph*.8)*k*.01;\n#endif`),
  grass: patch(base({ side: T.DoubleSide }), 'grass', `#ifdef USE_INSTANCING\n${BEND}float gust=.35+.65*smoothstep(-.2,1.,sin(time*.5-instanceMatrix[3].x*.22));transformed.x+=((sin(ph*1.4)*.7+sin(ph*3.1)*.3)*.6+gust*.5)*k*.75;vec2 away=instanceMatrix[3].xz-who.xz;float near=exp(-dot(away,away)*3.2)*smoothstep(1.1,.1,who.y-instanceMatrix[3].y);transformed.xz+=normalize(away+.001)*near*transformed.y*.85;transformed.y*=1.-near*.5;\n#endif`),
  weed: patch(base(), 'weed', '#ifdef USE_INSTANCING\nfloat ph=time*1.3+instanceMatrix[3].x;transformed.x+=sin(ph+transformed.y*1.8)*.16*transformed.y;\n#endif'),
  spin: patch(base({ roughness: 0.2, metalness: 0.35, emissive: '#ff9d00', emissiveIntensity: 0.42 }), 'spin', '#ifdef USE_INSTANCING\nfloat a=time*2.6+instanceMatrix[3].x*.7;float cs=cos(a),sn=sin(a);transformed.xz=mat2(cs,-sn,sn,cs)*transformed.xz;transformed.y+=sin(time*2.4+instanceMatrix[3].x)*.07;\n#endif'),
};
// Візерунок беремо один раз навскоси: так він лягає на грані з усіх боків без шва.
// ── Фактура: один маленький візерунок на всі поверхні. R — плями, G — тріщини, B — зерно. ──
let GRAIN = null;
export function grain() {
  if (GRAIN) return GRAIN;
  const N = 256, a = new Uint8Array(N * N * 4), R = dice(4242), tab = Array.from({ length: 4096 }, () => R()), h = (x, y, n, s) => tab[((((y + n) % n) * 61 + ((x + n) % n) * 17 + s * 131) * 7) & 4095], ease2 = (t) => t * t * (3 - 2 * t);
  const noise = (x, y, n, s) => { const i = Math.floor(x), j = Math.floor(y), u = ease2(x - i), v = ease2(y - j); return (h(i, j, n, s) * (1 - u) + h(i + 1, j, n, s) * u) * (1 - v) + (h(i, j + 1, n, s) * (1 - u) + h(i + 1, j + 1, n, s) * u) * v; };
  const C = 9, dot = Array.from({ length: C * C }, () => [R(0.12, 0.88), R(0.12, 0.88)]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let n = 0, k = 0.5; for (let o = 0, f = 4; o < 5; o++, f *= 2, k *= 0.55) n += k * noise(u * f, v * f, f, o);
    let d1 = 9, d2 = 9; const cx = u * C + (n - 0.5) * 0.5, cy = v * C + (noise(u * 6, v * 6, 6, 9) - 0.5) * 0.5, i = Math.floor(cx), j = Math.floor(cy);
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const [dx, dy] = dot[((j + q + C) % C) * C + ((i + p + C) % C)], d = Math.hypot(i + p + dx - cx, j + q + dy - cy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    a.set([n * 250, Math.min(1, (d2 - d1) * 3.2) * 255, (0.6 * noise(u * 64, v * 64, 64, 11) + 0.4 * noise(u * 128, v * 128, 128, 12)) * 255, 255], (y * N + x) * 4);
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(a.buffer), N, N), 0, 0);
  GRAIN = new T.CanvasTexture(cv); GRAIN.wrapS = GRAIN.wrapT = 1000; /* RepeatWrapping */ GRAIN.flipY = false; return GRAIN;
}
export const grainU = { get value() { return grain(); } };
/** Нахиляє нормаль за висотою h: світло й тінь самі лягають у заглибини. */
export const BUMP = 'vec3 bumpy(vec3 n,float h){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),p=cross(b,n),q=cross(n,a);float d=dot(a,p);return normalize(abs(d)*n-sign(d)*(dFdx(h)*p+dFdy(h)*q));}';
/** kind: 1 — дошки за будь-якого кольору, 0 — камінь і дерево розпізнаються за кольором, 2 — листя. */
const coarse = (m, kind) => { const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s) => { f(s); s.uniforms.gr = grainU;
  s.vertexShader = `varying vec3 vS;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=position;');
  s.fragmentShader = `varying vec3 vS;uniform sampler2D gr;float hi;\n${s.fragmentShader}`.replace('void main() {', `${BUMP}\nvoid main() {`).replace('#include <color_fragment>', `#include <color_fragment>
    vec3 cc=diffuseColor.rgb;float mx=max(cc.r,max(cc.g,cc.b)),mn=min(cc.r,min(cc.g,cc.b)),sa=(mx-mn)/max(mx,.001);
    ${kind === 2 ? `float lf=step(cc.r,cc.g)*step(cc.b,cc.g);vec3 q=vS*1.9+vS.yzx*.35;vec4 x=texture2D(gr,q.xy+q.z*vec2(.83,.71));float lg=smoothstep(.0,.9,x.g)*.6+x.r*.5+x.b*.3;hi=lf*lg*.03;diffuseColor.rgb*=mix(1.,.52+.62*lg,lf);` : `
    float wd=${kind === 1 ? '1.' : 'step(cc.g,cc.r)*step(cc.b,cc.g)*smoothstep(.5,.62,sa)*(1.-smoothstep(.925,.95,sa))*smoothstep(.2,.27,cc.g/max(cc.r,.001))*(1.-smoothstep(.72,.85,cc.r))'};
    float st=(1.-wd)*max(1.-smoothstep(.4,.55,sa),step(cc.r,cc.b)*step(cc.g,cc.b)*(1.-smoothstep(.7,.9,cc.b)))*(1.-smoothstep(.74,.86,mn));
    ${kind === 1 ? 'vec4 x=vec4(.5);' : 'vec3 q=vS*.62;vec4 x=texture2D(gr,q.xy+q.z*vec2(.83,.71));'}
    vec2 gq=vec2(vS.x+vS.z*.8,vS.y);float g1=texture2D(gr,gq*vec2(1.5,.09)).r,g2=${kind === 1 ? 'texture2D(gr,gq*vec2(.55,.05)+.3).r' : 'g1'},wl=abs(fract(g2*7.)*2.-1.);
    hi=wd*(g1*.05+wl*.008)+st*(x.r*.075+x.b*.008+x.g*.014)+(1.-wd-st)*x.b*.004;
    diffuseColor.rgb*=wd*(.56+.62*g1+.2*wl)+st*(.52+.72*x.r+.16*x.g+.1*x.b)+(1.-wd-st)*(.95+.1*x.b);`}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpy(normal,hi);');
}; m.customProgramCacheKey = () => `${key}+${kind}`; return m; };
MAT.rough = coarse(patch(base({ roughness: 0.82 }), 'solid'), 0);
MAT.wood = coarse(patch(base({ roughness: 0.6 }), 'solid'), 1);
{ const w = base(); w.onBeforeCompile = MAT.wind.onBeforeCompile; w.customProgramCacheKey = MAT.wind.customProgramCacheKey; MAT.leafy = coarse(w, 2); }
/** Жива вода: дрібні хвилі ламають відблиск неба, а по краях світиться сонце. */
export function waterMaterial(hue, deep = 0.62) {
  const m = new T.MeshStandardMaterial({ color: hue, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.95 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { time: clockU, gr: grainU }); s.vertexShader = `varying vec3 vS;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = `varying vec3 vS;uniform float time;uniform sampler2D gr;float hi;\n${s.fragmentShader}`.replace('void main() {', `${BUMP}\nvoid main() {`).replace('#include <color_fragment>', `float a1=texture2D(gr,vS.xz*vec2(.075,.1)+vec2(time*.012,time*.02)).r,a2=texture2D(gr,vS.zx*vec2(.13,.1)-vec2(time*.017,time*.009)+.4).r;hi=(a1+a2)*.16;
      float ca=pow(1.-abs(a1-a2)*2.2,9.);diffuseColor.rgb*=mix(${deep.toFixed(2)},1.12,smoothstep(.75,1.15,a1+a2));diffuseColor.rgb+=vec3(.5,.62,.66)*ca*.38;`)
      .replace('#include <normal_fragment_maps>', 'normal=bumpy(normal,hi);').replace('#include <opaque_fragment>', 'float fw=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);outgoingLight+=vec3(.75,.9,1.)*fw*.5;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => `water${deep}`; return m;
}
// Кристали світяться власним кольором, а не білим.
{ const f = MAT.lamp.onBeforeCompile; MAT.lamp.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'); }; }

/** М’яке студійне середовище з кольорів неба й землі: від нього відблиски на очах, монетах і машинах. */
export function studio(r, sky, ground, glow = '#ffffff') {
  const s = new T.Scene(), m = new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(sky) }, b: { value: new T.Color(ground) }, c: { value: new T.Color(glow) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,c;varying vec3 d;void main(){vec3 n=normalize(d);vec3 k=mix(b*.55,mix(vec3(1.),a,.55),smoothstep(-.25,.45,n.y));k+=c*5.*smoothstep(.93,.985,dot(n,normalize(vec3(-.55,.65,.55))));k+=c*1.6*smoothstep(.9,.98,dot(n,normalize(vec3(.8,.35,.35))));gl_FragColor=vec4(k,1.);}' });
  const ball = new T.SphereGeometry(10, 24, 16); s.add(new T.Mesh(ball, m)); const g = new T.PMREMGenerator(r), t = g.fromScene(s, 0.02, 0.1, 40, { size: 128 }); g.dispose(); m.dispose(); ball.dispose(); return t;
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
