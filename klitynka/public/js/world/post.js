// Обробка кадру, як у справжніх іграх: сяйво яскравих місць, легка розмитість далини, теплі світла й віньєтка. Лише для відеокарт, які встигають.
import { T } from './kit.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new T.PlaneGeometry(2, 2);
const pass = (fs, uniforms) => { const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 u;${fs}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false }), x = new T.Mesh(quad, m), s = new T.Scene(); x.frustumCulled = false; s.add(x); return { s, u: m.uniforms, m }; };
const val = (value = null) => ({ value });
const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const BLUR = 'uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,u)*.227;c+=(texture2D(t,u+d*1.3846)+texture2D(t,u-d*1.3846))*.3162;c+=(texture2D(t,u+d*3.2308)+texture2D(t,u-d*3.2308))*.0703;gl_FragColor=c;}';

/** Затінення в кутках і під предметами: глибину кадру вже пораховано, тож воно бачить кожен дотик, навіть там, куди сонце не світить. */
const AO = `uniform sampler2D z;uniform vec2 px,vw;uniform float near,far,rad;
  float vz(vec2 p){float d=texture2D(z,p).x;return near*far/(far-d*(far-near));}
  vec3 at(vec2 p){float d=vz(p);return vec3((p*2.-1.)*vw*d,-d);}
  void main(){vec3 o=at(u);if(-o.z>far*.72){gl_FragColor=vec4(1.);return;}
    vec3 r=at(u+vec2(px.x,0.))-o,l=o-at(u-vec2(px.x,0.)),t=at(u+vec2(0.,px.y))-o,b=o-at(u-vec2(0.,px.y));
    vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
    float a=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,s=0.;
    vec2 k=rad/(-o.z)/vw*.5;
    for(int i=0;i<12;i++){float q=(float(i)+.5)/12.;float w=a+float(i)*2.39996;vec3 d=at(u+vec2(cos(w),sin(w))*k*q)-o;float m=dot(d,d);
      s+=max(0.,dot(d,n)-.02*rad-.004*-o.z)/(m+.02)*smoothstep(rad*rad*1.6,0.,m);}
    gl_FragColor=vec4(vec3(clamp(1.-s*rad*.25,0.,1.)),1.);}`;
/** Промені: світле небо розтягується від сонця, а все, що стоїть попереду, лишає в них темні смуги. */
const RAYS = `uniform sampler2D t,z;uniform vec2 sun;void main(){vec2 d=(sun-u)/14.,p=u;vec3 c=vec3(0.);float k=1.;
  p+=d*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  for(int i=0;i<14;i++){if(texture2D(z,p).x>.9995)c+=texture2D(t,p).rgb*k;k*=.93;p+=d;}
  gl_FragColor=vec4(c/14.*smoothstep(1.25,.1,length(sun-u)),1.);}`;

export class Post {
  constructor(r) {
    this.r = r; const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    this.half = [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)]; this.tiny = [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)];
    this.down = pass('uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,u+d*vec2(-1.,-1.))+texture2D(t,u+d*vec2(1.,-1.))+texture2D(t,u+d*vec2(-1.,1.))+texture2D(t,u+d);gl_FragColor=min(c*.25,vec4(6.));}', { t: val(), d: val(new T.Vector2()) });
    this.lift = pass('uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 c=(texture2D(t,u+d*vec2(-1.,-1.)).rgb+texture2D(t,u+d*vec2(1.,-1.)).rgb+texture2D(t,u+d*vec2(-1.,1.)).rgb+texture2D(t,u+d).rgb)*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(cut,cut+.7,l),1.);}', { t: val(), d: val(new T.Vector2()), cut: val(1) });
    this.blur = pass(BLUR, { t: val(), d: val(new T.Vector2()) });
    this.dim = [new T.WebGLRenderTarget(4, 4, { ...o, type: T.UnsignedByteType }), new T.WebGLRenderTarget(4, 4, { ...o, type: T.UnsignedByteType })]; this.beam = [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)];
    this.ao = pass(AO, { z: val(this.main.depthTexture), px: val(new T.Vector2()), vw: val(new T.Vector2()), near: val(1), far: val(100), rad: val(0.9) });
    this.rays = pass(RAYS, { t: val(), z: val(this.main.depthTexture), sun: val(new T.Vector2(0.16, 0.86)) });
    this.last = pass(`uniform sampler2D t,soft,glow,z,ao,beam;uniform float near,far,focus,range,bloom,vig,ex,shaft,full;uniform vec3 tint,dusk;
      vec3 neutral(vec3 c){float s=.8-.04,d=.15;c*=ex;float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s,n=1.-k*k/(p+k-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
      void main(){float dz=texture2D(z,u).x,v=near*far/(far-dz*(far-near));
        float blur=smoothstep(focus+range*.9,focus+range*4.5,v)*.62+smoothstep(focus-range*.35,focus-range*.75,v)*.8;
        vec3 c=mix(texture2D(t,u).rgb,texture2D(soft,u).rgb,clamp(blur,0.,1.));
        float o=dz>.9999?1.:texture2D(ao,u).r;c*=mix(mix(dusk,vec3(1.),.25),vec3(1.),o)*mix(.55+.45*o,1.,o);
        c+=texture2D(glow,u).rgb*bloom+texture2D(beam,u).rgb*shaft*tint;
        c=neutral(c);float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.08);c=mix(c,c*tint*1.04,smoothstep(.35,1.,l)*.5*full);c=mix(c,c*c*(3.-2.*c),.16*full);
        vec2 q=u-.5;c*=1.-vig*smoothstep(.18,.62,dot(q,q)*1.25);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`, { t: val(this.main.texture), soft: val(this.half[0].texture), glow: val(this.tiny[0].texture), z: val(this.main.depthTexture), near: val(1), far: val(100), focus: val(18), range: val(12), bloom: val(0.55), vig: val(0.28), ex: val(1.02), tint: val(new T.Color('#fff4e0')), dusk: val(new T.Color('#4a5fae')), ao: val(this.dim[0].texture), beam: val(this.beam[0].texture), shaft: val(0), full: val(1) });
  }
  size(w, h) { const k = this.r.getPixelRatio(), W = Math.round(w * k), H = Math.round(h * k); this.main.setSize(W, H); this.half.forEach((x) => x.setSize(W >> 2 || 1, H >> 2 || 1)); this.tiny.forEach((x) => x.setSize(W >> 4 || 1, H >> 4 || 1)); this.dim.forEach((x) => x.setSize(W >> 1 || 1, H >> 1 || 1)); this.beam.forEach((x) => x.setSize(W >> 3 || 1, H >> 3 || 1)); this.W = W; this.H = H; }
  go(p, to) { this.r.setRenderTarget(to); this.r.render(p.s, eye); }
  render(scene, cam, { focus = 18, range = 12, shaft = 0, full = 1 } = {}) {
    const { r, main, half, tiny, blur } = this, tone = r.toneMapping; r.toneMapping = T.NoToneMapping;
    r.setRenderTarget(main); r.clear(); r.render(scene, cam);
    this.down.u.t.value = main.texture; this.down.u.d.value.set(1 / this.W, 1 / this.H); this.go(this.down, half[0]);
    this.lift.u.t.value = half[0].texture; this.lift.u.d.value.set(1 / half[0].width, 1 / half[0].height); this.go(this.lift, tiny[0]);
    const smear = (a, k) => { for (const [x, y] of [[k, 0], [0, k]]) { blur.u.t.value = a[0].texture; blur.u.d.value.set(x / a[0].width, y / a[0].height); this.go(blur, a[1]); a.reverse(); } };
    smear(half, 1); smear(tiny, 1); smear(tiny, 2.2);
    // Затінення рахуємо на половині точок, промені — на восьмій: разом це дешевше за одну тінь.
    const { dim, beam } = this, q = Math.tan((cam.fov * Math.PI) / 360), a = this.ao.u; a.px.value.set(1 / this.W, 1 / this.H); a.vw.value.set(q * cam.aspect, q); a.near.value = cam.near; a.far.value = cam.far; this.go(this.ao, dim[0]); smear(dim, 0.8);
    if (shaft) { this.rays.u.t.value = half[0].texture; this.go(this.rays, beam[0]); smear(beam, 1); }
    const u = this.last.u; u.ao.value = dim[0].texture; u.beam.value = beam[0].texture; u.shaft.value = shaft; u.full.value = full; u.soft.value = half[0].texture; u.glow.value = tiny[0].texture; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; u.range.value = range;
    this.go(this.last, null); r.toneMapping = tone;
  }
  dispose() { for (const x of [this.main, ...this.half, ...this.tiny, ...this.dim, ...this.beam]) x.dispose(); for (const p of [this.down, this.lift, this.blur, this.ao, this.rays, this.last]) p.m.dispose(); }
}
