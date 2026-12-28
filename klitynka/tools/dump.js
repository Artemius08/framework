// Викладає сцену three.js у прості масиви, які читає Blender (tools/blender.py): трикутники, нормалі, кольори, матеріали, камера.
/** Повертає {info, data}: опис і один двійковий рядок base64. Однакові матеріали складаються в один предмет. */
export function dump(T, root, extra = {}) {
  root.updateMatrixWorld(true);
  const bins = new Map(), v = new T.Vector3(), nm = root.normalMatrix.clone(), m = new T.Matrix4(), im = new T.Matrix4(), c = new T.Color(), ic = new T.Color();
  const add = (o, world, tint) => {
    const g = o.geometry, a = Array.isArray(o.material) ? o.material[0] : o.material, tag = tagOf(o), P = g.attributes.position, N = g.attributes.normal, C = a.vertexColors ? g.attributes.color : null;
    if (a.map) console.warn('texture', o.name);
    const mat = { tag, basic: !!a.isMeshBasicMaterial, rough: +(a.roughness ?? 0.75).toFixed(3), metal: +(a.metalness ?? 0).toFixed(3), coat: a.clearcoat ?? 0, alpha: a.transparent ? +a.opacity.toFixed(3) : 1, glow: a.emissive && a.emissiveIntensity ? [a.emissive.r, a.emissive.g, a.emissive.b].map((x) => +(x * a.emissiveIntensity).toFixed(4)) : [0, 0, 0], plush: /^plush/.test(a.customProgramCacheKey?.() ?? ''), lamp: a.customProgramCacheKey?.() === 'lamp', hold: a.colorWrite === false };
    if (mat.alpha <= 0.004) return;
    const key = JSON.stringify(mat) + (PART.has(tag) ? group(o, tag) : ''), b = bins.get(key) ?? bins.set(key, { mat, p: [], n: [], c: [], i: [], size: 0 }).get(key);
    nm.getNormalMatrix(world); c.copy(a.color ?? ic.set(1, 1, 1)); if (tint) c.multiply(tint);
    const k = P.count, p = new Float32Array(k * 3), n = new Float32Array(k * 3), q = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(world); p.set([v.x, v.y, v.z], i * 3);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); n.set([v.x, v.y, v.z], i * 3); }
      q.set(C ? [C.getX(i) * c.r, C.getY(i) * c.g, C.getZ(i) * c.b] : [c.r, c.g, c.b], i * 3);
    }
    const ix = g.index, len = ix ? ix.count : k, from = g.drawRange.start, to = Math.min(len, from + g.drawRange.count), flip = world.determinant() < 0, t = new Uint32Array(Math.floor((to - from) / 3) * 3);
    for (let i = 0; i < t.length; i++) { const j = from + (flip ? i - (i % 3) + (2 - (i % 3)) : i); t[i] = (ix ? ix.getX(j) : j) + b.size; }
    b.p.push(p); b.n.push(n); b.c.push(q); b.i.push(t); b.size += k;
  };
  const PART = new Set(['cloud']);
  const tagOf = (o) => { for (let x = o; x; x = x.parent) if (x.userData?.tag) return x.userData.tag; return ''; };
  const group = (o, tag) => { let id = 0; for (let x = o; x; x = x.parent) if (x.userData?.tag === tag) id = x.id; return id; };
  const visible = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || !visible(o)) return;
    const a = Array.isArray(o.material) ? o.material[0] : o.material; if (a.isShaderMaterial || a.isShadowMaterial) return;
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); m.multiplyMatrices(o.matrixWorld, im); let t = null; if (o.instanceColor) { o.getColorAt(i, ic); t = ic.clone(); } add(o, m, t); }
    else add(o, o.matrixWorld);
  });
  const parts = [], out = []; let at = 0;
  const put = (list) => { let n = 0; for (const x of list) { out.push(new Uint8Array(x.buffer)); n += x.length; } const r = [at, n]; at += n * 4; return r; };
  for (const b of bins.values()) parts.push({ ...b.mat, p: put(b.p), n: put(b.n), c: put(b.c), i: put(b.i) });
  const all = new Uint8Array(at); let w = 0; for (const x of out) { all.set(x, w); w += x.length; }
  return { info: { ...extra, parts }, all };
}
/** Камера three.js у зрозумілому Blender вигляді. */
export const camOf = (T, cam) => { cam.updateMatrixWorld(true); return { m: cam.matrixWorld.toArray(), fov: cam.fov, aspect: cam.aspect }; };
export const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
