/* Завантаження моделей, зроблених у Blender (папка assets, вихідні скрипти в blender).
   Дані лежать у .js, а не .glb: так гра працює й подвійним кліком по index.html, де fetch заборонено. */
(function () {
'use strict';
const T = THREE, geo = {}, tex = {}, wait = {}, tries = {}, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const NAMES = ['house', 'store', 'kill', 'elev', 'mill', 'parent', 'pump', 'hatch', 'vet', 'fuel', 'lab', 'gate', 'proc', 'shop', 'cafe'], SMALL = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
function fetchJs(key) {
  if (wait[key] || tries[key] > 2) return; wait[key] = true; tries[key] = (tries[key] || 0) + 1;
  const s = document.createElement('script'); s.src = `assets/${key}.js`; s.onload = () => s.remove(); s.onerror = () => { s.remove(); setTimeout(() => { wait[key] = false; }, 1500); }; document.head.append(s);
}
window.Assets = {
  add(name, d) {
    const p = new Int16Array(bytes(d.p).buffer), n = new Int8Array(bytes(d.n).buffer), u = new Uint16Array(bytes(d.u).buffer), i = new (d.big ? Uint32Array : Uint16Array)(bytes(d.i).buffer), P = new Float32Array(p.length), U = new Float32Array(u.length);
    for (let k = 0; k < p.length; k++) P[k] = p[k] / (d.s || 2000); for (let k = 0; k < u.length; k += 2) { U[k] = u[k] / 65535; U[k + 1] = 1 - u[k + 1] / 65535; }
    geo[name] = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(n, 3, true), uv: new T.BufferAttribute(U, 2), index: i, groups: d.g, glass: d.glass, lv: {} };
  },
  tex(key, b64) {
    // телефон отримує вдвічі менші текстури, щоб не вичерпати пам'ять
    const blob = new Blob([bytes(b64)], { type: 'image/webp' });
    (SMALL ? createImageBitmap(blob, { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }).catch(() => createImageBitmap(blob)) : createImageBitmap(blob)).then(img => {
      const t = new T.Texture(img); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; const m = tex[key] = new T.MeshLambertMaterial({ map: t });
      // узимку дахи й двори вкриває сніг
      m.onBeforeCompile = s => { s.uniforms.uSn = Models.frost; s.vertexShader = 'varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp=normal.y;'); s.fragmentShader = 'uniform float uSn;varying float vUp;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.94,1.),uSn*.92*smoothstep(.35,.8,vUp));'); };
    }).catch(e => { console.warn(key, e); tries[key] = 9; });
  },
  has: name => NAMES.includes(name),
  /* чи варто вантажити рівень l заздалегідь: контора має один рівень, а телефону бережемо пам'ять і трафік */
  ahead: (name, l) => !SMALL && name !== 'gate' && l <= 5,
  failed: (name, l) => tries[name] > 2 && !geo[name] || tries[`${name}-${l}`] > 2 && !tex[`${name}-${l}`],
  /* модель рівня l або null, якщо вона ще вантажиться */
  get(name, l) {
    const key = `${name}-${l}`, g = geo[name], m = tex[key]; if (!g) fetchJs(name); if (!m) fetchJs(key); if (!g || !m) return null;
    if (!g.lv[l]) { const b = g.lv[l] = new T.BufferGeometry(), part = g.groups.filter(q => q[2] <= l && l <= q[3]), ix = new g.index.constructor(part.reduce((a, q) => a + q[1], 0)); let o = 0; for (const q of part) { ix.set(g.index.subarray(q[0], q[0] + q[1]), o); o += q[1]; } b.setIndex(new T.BufferAttribute(ix, 1)); for (const a of ['position', 'normal', 'uv']) b.setAttribute(a, g[a]); }
    const mesh = new T.Mesh(g.lv[l], m); mesh.castShadow = mesh.receiveShadow = true;
    return { mesh, glass: g.glass.filter(q => q[6] <= l && l <= q[7]) };
  },
  /* звільнити текстури, яких уже немає на карті */
  keep(keys) { for (const k in tex) if (!keys.has(k)) { tex[k].map.dispose(); tex[k].map.image.close?.(); tex[k].dispose(); delete tex[k]; wait[k] = false; tries[k] = 0; } }
};
})();
