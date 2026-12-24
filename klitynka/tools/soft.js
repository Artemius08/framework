// М’яке світло для картинок: десятки кадрів із різних точок неба складаються в один, тож тіні й затемнення в кутках виходять як у кіно.
export function softShot(T, r, scene, cam, sun, { samples = 48, key = 0.55, spread = 1.6, sky = '#dbe8ff', skyPower = 2.2, exposure = 1.04, ground = 0.3 } = {}) {
  const W = r.domElement.width, H = r.domElement.height, half = { type: T.HalfFloatType }, tmp = new T.WebGLRenderTarget(W, H, { ...half, samples: 4 }), acc = new T.WebGLRenderTarget(W, H, { type: T.FloatType, depthBuffer: false });
  const quad = (fs, u, o = {}) => { const s = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;${fs}`, depthTest: false, depthWrite: false, toneMapped: false, ...o })); m.frustumCulled = false; s.add(m); return s; };
  const add = quad('uniform sampler2D t;uniform float k;void main(){gl_FragColor=texture2D(t,u)*k;}', { t: { value: tmp.texture }, k: { value: 1 / samples } }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor });
  const last = quad(`uniform sampler2D t;uniform float ex;vec3 neutral(vec3 c){float s=.76,d=.15;c*=ex;float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s,n=1.-k*k/(p+k-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
    void main(){vec4 c=texture2D(t,u);float a=clamp(c.a,0.,1.);vec3 k=neutral(c.rgb/max(a,.0001));k=mix(vec3(dot(k,vec3(.25,.6,.15))),k,1.06);gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a);}`, { t: { value: acc.texture }, ex: { value: exposure } }, { transparent: false, blending: T.NoBlending });
  const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), P = sun.position.clone(), O = sun.target.position.clone(), D = P.distanceTo(O), c0 = sun.color.clone(), i0 = sun.intensity, auto = r.autoClear;
  r.toneMapping = T.NoToneMapping; r.setRenderTarget(acc); r.clear(); const keys = Math.round(samples * key);
  for (let i = 0; i < samples; i++) {
    // Золотий кут рівномірно розкладає точки і на диску сонця, і на куполі неба.
    const a = i * 2.39996;
    if (i < keys) { const q = Math.sqrt((i + 0.5) / keys) * spread; sun.position.set(P.x + Math.cos(a) * q, P.y + Math.sin(a * 1.3) * q * 0.4, P.z + Math.sin(a) * q); sun.color.copy(c0); sun.intensity = i0 / key; } else { const n = i - keys, y = 1 - ((n + 0.5) / (samples - keys)) * (1 - ground), q = Math.sqrt(1 - y * y); sun.position.set(O.x + Math.cos(a) * q * D, O.y + y * D, O.z + Math.sin(a) * q * D); sun.color.set(sky); sun.intensity = skyPower / (1 - key); }
    r.autoClear = true; r.setRenderTarget(tmp); r.render(scene, cam); r.autoClear = false; r.setRenderTarget(acc); r.render(add, eye);
  }
  r.autoClear = auto; r.setRenderTarget(null); r.clear(); r.render(last, eye); sun.position.copy(P); sun.color.copy(c0); sun.intensity = i0; tmp.dispose(); acc.dispose();
}
