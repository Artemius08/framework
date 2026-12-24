// Обробка кадру, як у справжніх іграх: сяйво яскравих місць, легка розмитість далини, теплі світла й віньєтка. Лише для відеокарт, які встигають.
import { T } from './kit.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new T.PlaneGeometry(2, 2);
const pass = (fs, uniforms) => { const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 u;${fs}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false }), x = new T.Mesh(quad, m), s = new T.Scene(); x.frustumCulled = false; s.add(x); return { s, u: m.uniforms, m }; };
const val = (value = null) => ({ value });
const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const BLUR = 'uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,u)*.227;c+=(texture2D(t,u+d*1.3846)+texture2D(t,u-d*1.3846))*.3162;c+=(texture2D(t,u+d*3.2308)+texture2D(t,u-d*3.2308))*.0703;gl_FragColor=c;}';

export class Post {
  constructor(r) {
    this.r = r; const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    this.half = [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)]; this.tiny = [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)];
    this.down = pass('uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,u+d*vec2(-1.,-1.))+texture2D(t,u+d*vec2(1.,-1.))+texture2D(t,u+d*vec2(-1.,1.))+texture2D(t,u+d);gl_FragColor=min(c*.25,vec4(6.));}', { t: val(), d: val(new T.Vector2()) });
    this.lift = pass('uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 c=(texture2D(t,u+d*vec2(-1.,-1.)).rgb+texture2D(t,u+d*vec2(1.,-1.)).rgb+texture2D(t,u+d*vec2(-1.,1.)).rgb+texture2D(t,u+d).rgb)*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(cut,cut+.7,l),1.);}', { t: val(), d: val(new T.Vector2()), cut: val(1) });
    this.blur = pass(BLUR, { t: val(), d: val(new T.Vector2()) });
    this.last = pass(`uniform sampler2D t,soft,glow,z;uniform float near,far,focus,range,bloom,vig,ex;uniform vec3 tint;
      vec3 neutral(vec3 c){float s=.8-.04,d=.15;c*=ex;float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s,n=1.-k*k/(p+k-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
      void main(){float dz=texture2D(z,u).x,v=near*far/(far-dz*(far-near));
        float blur=smoothstep(focus+range*.9,focus+range*4.5,v)*.62+smoothstep(focus-range*.35,focus-range*.75,v)*.8;
        vec3 c=mix(texture2D(t,u).rgb,texture2D(soft,u).rgb,clamp(blur,0.,1.));
        c+=texture2D(glow,u).rgb*bloom;
        c=neutral(c);float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.07);c=mix(c,c*tint*1.04,smoothstep(.35,1.,l)*.5);
        vec2 q=u-.5;c*=1.-vig*smoothstep(.18,.62,dot(q,q)*1.25);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`, { t: val(this.main.texture), soft: val(this.half[0].texture), glow: val(this.tiny[0].texture), z: val(this.main.depthTexture), near: val(1), far: val(100), focus: val(18), range: val(12), bloom: val(0.55), vig: val(0.28), ex: val(1.02), tint: val(new T.Color('#fff4e0')) });
  }
  size(w, h) { const k = this.r.getPixelRatio(), W = Math.round(w * k), H = Math.round(h * k); this.main.setSize(W, H); this.half.forEach((x) => x.setSize(W >> 2 || 1, H >> 2 || 1)); this.tiny.forEach((x) => x.setSize(W >> 4 || 1, H >> 4 || 1)); this.W = W; this.H = H; }
  go(p, to) { this.r.setRenderTarget(to); this.r.render(p.s, eye); }
  render(scene, cam, { focus = 18, range = 12 } = {}) {
    const { r, main, half, tiny, blur } = this, tone = r.toneMapping; r.toneMapping = T.NoToneMapping;
    r.setRenderTarget(main); r.clear(); r.render(scene, cam);
    this.down.u.t.value = main.texture; this.down.u.d.value.set(1 / this.W, 1 / this.H); this.go(this.down, half[0]);
    this.lift.u.t.value = half[0].texture; this.lift.u.d.value.set(1 / half[0].width, 1 / half[0].height); this.go(this.lift, tiny[0]);
    const smear = (a, k) => { for (const [x, y] of [[k, 0], [0, k]]) { blur.u.t.value = a[0].texture; blur.u.d.value.set(x / a[0].width, y / a[0].height); this.go(blur, a[1]); a.reverse(); } };
    smear(half, 1); smear(tiny, 1); smear(tiny, 2.2);
    const u = this.last.u; u.soft.value = half[0].texture; u.glow.value = tiny[0].texture; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; u.range.value = range;
    this.go(this.last, null); r.toneMapping = tone;
  }
  dispose() { for (const x of [this.main, ...this.half, ...this.tiny]) x.dispose(); for (const p of [this.down, this.lift, this.blur, this.last]) p.m.dispose(); }
}
