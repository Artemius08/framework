/* Конструктор геометрії, процедурні матеріали й моделі всіх будівель. */
(function () {
'use strict';
const T = THREE, { HOUSES, HOLDING } = Sim;
let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + R() * (b - a);

/* ---------- Матеріали: візерунок малює шейдер за номером поверхні ---------- */
const M = { plain: 0, panel: 1, brick: 2, rib: 3, tile: 4, pave: 5, asphalt: 6, wood: 7, gravel: 8, grass: 9 };
const time = { value: 0 }, wind = { value: 1 }, frost = { value: 0 };
/* кольорокорекція просто в матеріалах: соковитіші барви, м'який контраст, теплі світла й прохолодні тіні без окремого проходу */
T.ShaderChunk.colorspace_fragment += `
{vec3 c=clamp(gl_FragColor.rgb,0.,1.);c=mix(c,c*c*(3.-2.*c),.3);float l=dot(c,vec3(.3,.59,.11));float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
c=mix(vec3(l),c,1.+.17*(1.-s));c+=(vec3(.035,.012,-.03)*smoothstep(.45,1.,l)+vec3(-.008,.0,.028)*(1.-smoothstep(0.,.4,l))*smoothstep(0.,.08,l));gl_FragColor.rgb=clamp(c,0.,1.);}`;
const NOISE = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float ln(float x,float w){float d=.5-abs(fract(x)-.5),a=fwidth(x);return (1.-smoothstep(w,w+a*1.4,d))*(1.-smoothstep(.25,.7,a));}`;
function patch(m, glass, sway) {
  m.onBeforeCompile = s => {
    s.uniforms.uSn = frost; s.vertexShader = `attribute float mt;varying float vMt;varying vec3 vQ;varying vec3 vO;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt=mt;vQ=position;vO=normal;' + (sway ? SWAY : '')); if (sway) { s.uniforms.uT = time; s.uniforms.uW = wind; s.vertexShader = 'uniform float uT,uW;\n' + s.vertexShader; }
    s.fragmentShader = `uniform float uSn;varying float vMt;varying vec3 vQ;varying vec3 vO;\n${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an=abs(vO);bool top=an.y>.35;vec2 q=top?vQ.xz:(an.x>an.z?vQ.zy:vQ.xy);float f=1.;` + (glass ? `
      float st=fract((q.x+q.y*.8)*.23+vMt*3.);diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.62,.82,.93),smoothstep(.0,3.2,q.y)*.28+(smoothstep(.62,.64,st)-smoothstep(.8,.82,st))*.28);` : `
      int k=int(vMt+.5);
      if(k==1){f-=.13*ln(q.y/1.15,.012)+.1*ln(q.x/2.4,.008);f+=(ns(q*.9)-.5)*.07;}
      else if(k==2){float r=floor(q.y/.3);vec2 b=vec2(q.x/.72+mod(r,2.)*.5,q.y/.3);f+=(hs(floor(b))-.5)*.2;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.66,.58),.55*max(ln(b.x,.03),ln(b.y,.07)));}
      else if(k==3){float w=fwidth(q.x*2.4);f+=.13*sin(q.x*15.08)*(1.-smoothstep(.2,.6,w));f-=.1*ln((top?vQ.z:q.y)/2.4,.012);f+=(ns(vQ.xz*.6+q.y)-.5)*.1;}
      else if(k==4){float r=floor(vQ.y/.21);vec2 b=vec2(q.x/.5+mod(r,2.)*.5,vQ.y/.21);f+=(hs(floor(b))-.5)*.2;f-=.26*ln(b.y,.08)+.12*ln(b.x,.05);}
      else if(k==5){vec2 b=q/.9;f+=(hs(floor(b))-.5)*.09;f-=.13*max(ln(b.x,.02),ln(b.y,.02));}
      else if(k==6){f+=(ns(q*7.)-.5)*.11+(ns(q*.35)-.5)*.16;}
      else if(k==7){f+=(hs(vec2(floor(q.y/.35),1.))-.5)*.16;f-=.22*ln(q.y/.35,.04);}
      else if(k==8){f+=(ns(q*5.)-.5)*.2+(ns(q*.5)-.5)*.12;f-=.07*ln(q.x/3.,.01);}
      else if(k==9){f+=(ns(q*6.)-.5)*.28+(ns(q*.6)-.5)*.2;}
      diffuseColor.rgb*=f;
      if(uSn>.01&&vO.y>.3){float c=(k==6?.5:k==5?.62:.95)*smoothstep(.3,.75,vO.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.94,1.),uSn*c*smoothstep(.0,.35,ns(vQ.xz*1.3)+.28));}`));
    if (glass) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vMt<.28?.05:vMt*1.15;');
  };
  if (sway) m.customProgramCacheKey = () => 'sway'; return m;
}
/* крони гойдаються тим сильніше, що вище від землі */
const SWAY = `
{vec3 ip=instanceMatrix[3].xyz;float h=max(0.,position.y-.6);float g=sin(uT*.7+ip.x*.06+ip.z*.05)*.5+.8;transformed.xz+=vec2(sin(uT*1.9+ip.x*.4+position.y*.5),cos(uT*1.5+ip.z*.4+position.y*.4))*h*.034*g*uW;transformed+=normal*sin(uT*4.+position.x*3.+position.z*4.+ip.x)*.022*min(h,1.)*uW;}`;
const MAT = {
  solid: patch(new T.MeshLambertMaterial({ vertexColors: true })),
  leaf: patch(new T.MeshLambertMaterial({ vertexColors: true }), false, true),
  glow: patch(new T.MeshLambertMaterial({ color: '#35698c', emissive: '#ffc262', emissiveIntensity: 0 }), true)
};
function water(color, deep) {
  const m = new T.MeshLambertMaterial({ color });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = `uniform float uT;varying vec3 vW;\n${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float a=ns(vW.xz*.55+vec2(uT*.25,uT*.12)),b=ns(vW.xz*.8-vec2(uT*.18,uT*.3)),r=1.-abs(a-b)*7.;diffuseColor.rgb*=.92+.18*a;diffuseColor.rgb+=vec3(.35,.45,.45)*smoothstep(.55,1.,r)*${deep ? '.35' : '.5'};
      vec2 sc=vW.xz*1.7;float sh=hs(floor(sc));diffuseColor.rgb+=vec3(1.,.97,.85)*smoothstep(.3,.02,length(fract(sc)-.5))*step(.9,sh)*pow(max(0.,sin(uT*1.6+sh*900.)),10.)*.9;`);
  };
  return m;
}

const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _c = new T.Color(), ONE = new T.Vector3(1, 1, 1);
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.w = []; this.wn = []; this.wt = []; this.extra = []; this.lamps = []; this.mt = 0; this.fr = '#f4f3ee'; }
  m(name) { this.mt = M[name || 'plain']; return this; }
  add(g, x, y, z, col, rx = 0, ry = 0, rz = 0, glow) {
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(_m.compose(new T.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), ONE));
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    if (glow) { const v = glow === 'on' ? .95 : R(); for (let i = 0; i < P.length; i++) { this.w.push(P[i]); this.wn.push(N[i]); } for (let i = 0; i < P.length; i += 3) this.wt.push(v); return this; }
    let lo = 1e9, hi = -1e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
    _c.set(col); const ao = hi - lo > .9 ? (lo < .7 ? .3 : .13) : 0;   // м'яке затінення донизу
    for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); }
    for (let i = 0; i < P.length; i += 3) { const k = 1 - ao * (1 - (P[i + 1] - lo) / (hi - lo || 1)); this.c.push(_c.r * k, _c.g * k, _c.b * k); this.t.push(this.mt); }
    return this;
  }
  box(w, h, d, x, y, z, col, ry = 0) { return this.add(new T.BoxGeometry(w, h, d), x, y + h / 2, z, col, 0, ry); }
  cyl(r1, r2, h, x, y, z, col, s = 18) { return this.add(new T.CylinderGeometry(r1, r2, h, s), x, y + h / 2, z, col); }
  rod(x1, y1, z1, x2, y2, z2, r, col) {
    const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), d = b.clone().sub(a), L = d.length();
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    return this.add(new T.CylinderGeometry(r, r, L, 7), (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, col, e.x, e.y, e.z);
  }
  ball(r, x, y, z, col, s = 12) { return this.add(new T.SphereGeometry(r, s, s * .7 | 0), x, y, z, col); }
  glass(w, h, d, x, y, z) { return this.add(new T.BoxGeometry(w, h, d), x, y + h / 2, z, 0, 0, 0, 0, w * h * d < .1 ? 'on' : true); }
  /* вікно з рамою, перемичкою та підвіконням; тонка вісь визначає стіну */
  win(w, h, d, x, y, z) {
    const mt = this.mt; this.mt = 0; const alongX = d < w, L = alongX ? w : d;
    const F = (l, hh, t, u, yy, out = 0) => alongX ? this.box(l, hh, t, x + u, yy, z + out, this.fr) : this.box(t, hh, l, x + out, yy, z + u, this.fr);
    F(L + .2, h + .2, .1, 0, y - .1); this.glass(alongX ? w : .16, h, alongX ? .16 : d, x, y, z);
    if (L > 1.15) F(.07, h, .2, 0, y); if (h > 1.3) F(L, .07, .2, 0, y + h * .62); F(L + .34, .09, .34, 0, y - .16, .04);
    this.mt = mt; return this;
  }
  windows(axis, from, to, step, w, h, x, y, z) { for (let i = from; i <= to + 1e-6; i += step) axis === 'x' ? this.win(w, h, .1, x + i, y, z) : this.win(.1, h, w, x, y, z + i); return this; }
  /* пласка покрівля з парапетом */
  flat(w, d, x, y, z, trim = '#d9d6cb', top = '#9a9c98') {
    this.m('gravel').box(w, .22, d, x, y, z, top).m();
    for (const s of [1, -1]) this.box(w + .3, .62, .28, x, y - .06, z + s * d / 2, trim).box(.28, .62, w > 0 ? d + .3 : 0, x + s * w / 2, y - .06, z, trim);
    return this;
  }
  body(w, h, d, x, z, col, mat = 'panel', y = .1, base = '#77736a') { this.m(mat).box(w, h, d, x, y, z, col).m(); return y < 1 ? this.m('pave').box(w + .22, .55, d + .22, x, y, z, base).m() : this; }
  ac(x, y, z, s = 1) { this.box(1.7 * s, .85 * s, 1.3 * s, x, y + .12, z, '#cdd3d6').box(1.74 * s, .1, 1.34 * s, x, y + .85 * s, z, '#aab2b7'); return this.cyl(.46 * s, .46 * s, .1, x, y + .13 + .85 * s, z, '#4b555c', 14).box(.8 * s, .03, .1, x, y + .24 + .85 * s, z, '#cdd3d6').box(.1, .03, .8 * s, x, y + .24 + .85 * s, z, '#cdd3d6'); }
  duct(pts, r = .3, c = '#b8c1c7') { for (let i = 1; i < pts.length; i++) { this.rod(...pts[i - 1], ...pts[i], r, c); this.ball(r * 1.12, ...pts[i], c, 8); } return this; }
  vent(x, y, z, h = .8) { return this.cyl(.24, .24, h, x, y, z, '#bcc4c9', 10).cyl(.08, .42, .28, x, y + h, z, '#8c979f', 10); }
  door(axis, x, z, w = 1.1, h = 2, c = '#3d5f80') { const b = (l, hh, t, y, cc) => axis === 'x' ? this.box(l, hh, t, x, y, z, cc) : this.box(t, hh, l, x, y, z, cc); b(w + .24, h + .12, .14, .15, '#f4f3ee'); b(w, h, .22, .15, c); return b(w + .7, .12, 1.3, h + .45, '#5b6972'); }
  /* рулонні ворота доку з гумовим ущільненням */
  dock(x, z, c) { this.box(2.4, 3, .22, x, .5, z, '#2b3238'); this.m('wood').box(1.9, 2.5, .28, x, .6, z, '#dfe3e2').m(); this.box(2.7, .2, 1.2, x, 3.6, z + .5, c).box(2.4, .55, .7, x, .1, z + .4, '#8d8f8a'); for (const s of [-.95, .95]) this.box(.26, .4, .16, x + s, .2, z + .8, '#1d2226'); return this; }
  ladder(x, y, z, h, axis = 'x') { const a = axis === 'x'; for (const s of [-.24, .24]) this.box(.07, h, .07, x + (a ? 0 : s), y, z + (a ? s : 0), '#8c979f'); for (let i = .3; i < h; i += .45) this.box(a ? .05 : .5, .05, a ? .5 : .05, x, y + i, z, '#8c979f'); return this; }
  rail(x1, z1, x2, z2, y, c = '#d9b32e') { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 1.3)); for (let i = 0; i <= n; i++) this.box(.06, .85, .06, x1 + (x2 - x1) * i / n, y, z1 + (z2 - z1) * i / n, c); for (const h of [.42, .82]) this.rod(x1, y + h, z1, x2, y + h, z2, .035, c); return this; }
  /* двосхилий дах уздовж осі x */
  roof(w, h, d, x, y, z, col, mat = 'rib', cap = col, gable = '#e4dcc6') {
    const a = Math.atan2(h, d / 2), L = Math.hypot(h, d / 2) + .5;
    for (const s of [1, -1]) { const oz = s * (d / 4 + .1), oy = h / 2 - .1; this.m(mat).add(new T.BoxGeometry(w, .18, L), x, y + oy, z + oz, col, s * a).m(); this.box(w + .1, .2, .2, x, y - .34, z + s * (d / 2 + .36), '#eceae2'); }
    this.box(w + .06, .16, .55, x, y + h - .05, z, cap);
    const sh = new T.Shape([new T.Vector2(-d / 2 + .3, 0), new T.Vector2(d / 2 - .3, 0), new T.Vector2(0, h - .1)]);
    for (const s of [1, -1]) { this.m('panel').add(new T.ShapeGeometry(sh), x + s * (w / 2 - .45), y, z, gable, 0, s * Math.PI / 2).m(); for (const q of [1, -1]) this.rod(x + s * w / 2, y - .22, z + q * (d / 2 + .3), x + s * w / 2, y + h, z, .1, '#f4f3ee'); }
    return this;
  }
  fence(x1, z1, x2, z2, col = '#f1eee2') {
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / 1.6), a = Math.atan2(-(z2 - z1), x2 - x1);
    for (let i = 0; i <= n; i++) this.box(.14, 1, .14, x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n, col);
    for (const h of [.35, .75]) this.box(L, .1, .06, (x1 + x2) / 2, h, (z1 + z2) / 2, col, a); return this;
  }
  hedge(x1, z1, x2, z2, h = .8) { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / .75)); for (let i = 0; i <= n; i++) this.add(new T.IcosahedronGeometry(rr(.5, .62), 1), x1 + (x2 - x1) * i / n, h * .5, z1 + (z2 - z1) * i / n, ['#5a9a3a', '#4f8d35', '#66a843'][i % 3]); return this; }
  bed(x, z, w, d, cols = ['#e2543d', '#ffd24a', '#fff', '#e58ab5']) { this.m('grass').box(w, .24, d, x, .1, z, '#6f9f3e').m(); for (let i = 0; i < w * d * 3; i++) this.ball(.17, x + rr(-w / 2, w / 2) * .9, .44, z + rr(-d / 2, d / 2) * .85, cols[i % cols.length], 5); return this; }
  silo(x, z, r, h) {
    this.m('pave').cyl(r * 1.14, r * 1.2, .45, x, 0, z, '#b9b6ac', 24).m();
    const n = Math.round(h / .5); for (let i = 0; i < n; i++) this.cyl(r + (i % 2) * .06, r + (1 - i % 2) * .06, h / n, x, .45 + i * h / n, z, i % 4 < 2 ? '#d5dde1' : '#c3cdd3', 26);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; this.box(.09, h, .09, x + Math.cos(a) * (r + .08), .45, z + Math.sin(a) * (r + .08), '#a3aeb5', -a); }
    const y = .45 + h; this.cyl(r * 1.1, r * 1.1, .14, x, y, z, '#98a4ac', 26).cyl(.34, r * 1.08, r * .58, x, y + .14, z, '#e6ecee', 26);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; this.rod(x + Math.cos(a) * r * 1.05, y + .2, z + Math.sin(a) * r * 1.05, x + Math.cos(a) * .3, y + .2 + r * .56, z + Math.sin(a) * .3, .04, '#b5c0c6'); }
    this.cyl(.36, .36, .4, x, y + .1 + r * .58, z, '#7d8991', 10).ladder(x + r + .25, .4, z, h + .2).box(.1, 1.5, .8, x + r * .72, .45, z + r * .74, '#6f7c85', .78);
    return this;
  }
  bin(x, z, r = .8, h = 2.4) {
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.box(.1, 1.5, .1, x + a * r * .65, 0, z + b * r * .65, '#7c878e');
    this.cyl(r, .22, .9, x, .6, z, '#bcc5ca'); for (let i = 0; i < 4; i++) this.cyl(r + (i % 2) * .04, r + (i % 2) * .04, h / 4, x, 1.5 + i * h / 4, z, i % 2 ? '#dde3e6' : '#ccd4d9');
    return this.cyl(.14, r * 1.07, .5, x, 1.5 + h, z, '#eef1f2').cyl(.18, .18, .16, x, 2 + h, z, '#7d8991', 8).ladder(x + r + .12, .5, z, h + 1);
  }
  sign(text, w, h, x, y, z, face, o = {}) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: label(text, w / h, o), transparent: true, emissive: '#fff', emissiveMap: label(text, w / h, o), emissiveIntensity: .18 }));
    m.position.set(x, y, z); if (face === 'x') m.rotation.y = Math.PI / 2; this.extra.push(m); return this;
  }
  solar(x, y, z, w, d) {
    const nx = Math.round(w / 1.7), nz = Math.round(d / 2.3), a = .22;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const px = x - w / 2 + (i + .5) * w / nx, pz = z - d / 2 + (j + .5) * d / nz, W = w / nx - .16, D = d / nz - .28, G = (gw, gh, gd, dx, up, dz, c) => this.add(new T.BoxGeometry(gw, gh, gd), px + dx, y + .36 + up - dz * Math.sin(a), pz + dz, c, a);
      G(W, .08, D, 0, 0, 0, '#e2e8ec'); G(W - .12, .05, D - .12, 0, .05, 0, '#1b4b96'); for (const k of [-.25, 0, .25]) G(.03, .03, D - .12, k * W, .085, 0, '#7fa9e2'); for (const k of [-.3, 0, .3]) G(W - .12, .03, .03, 0, .085, k * D, '#7fa9e2');
      this.box(.06, .5, .06, px, y, pz - D * .35, '#8c979f');
    } return this;
  }
  lamp(x, z) { this.lamps.push([x, z]); return this.cyl(.06, .09, 3, x, 0, z, '#46525a', 6).glass(.34, .4, .34, x, 3, z).cyl(.05, .32, .2, x, 3.4, z, '#46525a', 8); }
  pallet(x, z, c = '#c59a62', n = 2) { this.m('wood').box(1.3, .18, 1.1, x, .16, z, '#a67c4c').m(); for (let i = 0; i < n; i++) this.box(1.15, .55, .95, x, .34 + i * .57, z, c).box(1.17, .08, .97, x, .58 + i * .57, z, '#efe3c8'); return this; }
  car(x, z, c, turn) { const q = (w, h, d, dx, y, dz, col) => turn ? this.box(d, h, w, x + dz, y, z + dx, col) : this.box(w, h, d, x + dx, y, z + dz, col), g = (w, h, d, dx, y, dz) => turn ? this.glass(d, h, w, x + dz, y, z + dx) : this.glass(w, h, d, x + dx, y, z + dz); q(3, .5, 1.5, 0, .38, 0, c); q(2.7, .22, 1.4, 0, .86, 0, c); g(1.55, .5, 1.28, -.15, 1.06, 0); q(1.4, .1, 1.3, -.15, 1.54, 0, c); for (const s of [-.5, .5]) q(.2, .16, .3, 1.42, .62, s, '#fff6d8'), q(.1, .16, .3, -1.48, .62, s, '#b3261a'); for (const a of [-.92, .92]) for (const b of [-.72, .72]) { this.add(new T.CylinderGeometry(.34, .34, .2, 12), x + (turn ? b : a), .34, z + (turn ? a : b), '#20262a', turn ? 0 : Math.PI / 2, 0, turn ? Math.PI / 2 : 0).add(new T.CylinderGeometry(.17, .17, .22, 8), x + (turn ? b : a), .34, z + (turn ? a : b), '#c9d0d4', turn ? 0 : Math.PI / 2, 0, turn ? Math.PI / 2 : 0); } return this; }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('mt', new T.Float32BufferAttribute(this.t, 1)); return g; }
  mesh() {
    const G = new T.Group(), m = new T.Mesh(this.geo(), MAT.solid); m.castShadow = m.receiveShadow = true; G.add(m);
    if (this.w.length) { const k = new T.BufferGeometry(); k.setAttribute('position', new T.Float32BufferAttribute(this.w, 3)); k.setAttribute('normal', new T.Float32BufferAttribute(this.wn, 3)); k.setAttribute('mt', new T.Float32BufferAttribute(this.wt, 1)); const q = new T.Mesh(k, MAT.glow); q.receiveShadow = true; G.add(q); }
    if (this.extra.length) G.add(...this.extra); return G;
  }
}

function henPath(g, x, y, s, body, comb = '#e23b2e') {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = body;
  g.beginPath(); g.moveTo(-46, -26); g.quadraticCurveTo(-30, -4, -8, -6); g.quadraticCurveTo(6, -14, 8, -36); g.quadraticCurveTo(12, -56, 28, -52); g.quadraticCurveTo(44, -46, 40, -26);
  g.quadraticCurveTo(48, 30, 4, 38); g.quadraticCurveTo(-40, 38, -46, -26); g.fill();
  g.strokeStyle = '#f0a429'; g.lineWidth = 5; g.beginPath(); g.moveTo(-4, 36); g.lineTo(-6, 56); g.lineTo(6, 58); g.moveTo(12, 34); g.lineTo(12, 56); g.lineTo(24, 58); g.stroke();
  g.fillStyle = '#f0a429'; g.beginPath(); g.moveTo(40, -44); g.lineTo(58, -36); g.lineTo(40, -30); g.fill();
  g.fillStyle = comb; for (const [a, b] of [[14, -56], [24, -60], [34, -56]]) { g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); } g.beginPath(); g.ellipse(41, -22, 5, 9, 0, 0, 7); g.fill();
  g.fillStyle = '#1b2733'; g.beginPath(); g.arc(30, -42, 3.4, 0, 7); g.fill(); g.restore();
}
const texCache = {};
function label(text, ar, o) {
  const key = text + ar.toFixed(2) + JSON.stringify(o); if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.height = 128; c.width = Math.round(128 * ar); const g = c.getContext('2d');
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, 128); }
  let x = c.width / 2, room = c.width * .92;
  if (o.hen) { henPath(g, text ? 64 : c.width / 2, 68, text ? .9 : .95, o.hen); if (text) { x += 56; room -= 116; } }
  if (o.leaf) { g.fillStyle = o.color; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c.width / 2, 116); g.quadraticCurveTo(c.width / 2 + s * 74, 80, c.width / 2 + s * 40, 16); g.quadraticCurveTo(c.width / 2 - s * 4, 50, c.width / 2, 116); g.fill(); } }
  if (o.cross) { g.fillStyle = '#e03131'; g.fillRect(c.width / 2 - 18, 14, 36, 100); g.fillRect(c.width / 2 - 50, 46, 100, 36); }
  g.fillStyle = o.color || '#1d3557'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = o.size || 92; const F = () => g.font = `900 ${s}px "Exo 2", "Arial Narrow", Arial, sans-serif`; F();
  while (text && g.measureText(text).width > room) { s -= 3; F(); }
  g.fillText(text, x, 70);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return texCache[key] = t;
}

/* ---------- Будівлі. Координати ділянки: ±12, фасади дивляться на +x та +z ---------- */
const yard = (k, w = 25, d = 24, c = '#a9aaa3', mat = 'pave') => k.box(w, .12, d, 0, 0, 0, '#d8d6cb').m(mat).box(w - .5, .15, d - .5, 0, 0, 0, c).m();
const lawn = (k, w, d, x, z) => k.box(w + .3, .2, d + .3, x, 0, z, '#d8d6cb').m('grass').box(w, .25, d, x, 0, z, '#82b248').m();
const lines = (k, n, x, z, L = 4) => { for (let i = 0; i < n; i++) k.box(.13, .02, L, x + i * 2.5, .15, z, '#f5f4ea'); return k; };
const CREAM = '#efe8d6', STONE = '#e3ddce', STEEL = '#cbd4d9';

const MAKE = {
  house(k, l, id) {
    const no = HOUSES.indexOf(id) + 1;
    k.m('grass').box(25, .1, 10.6, 0, 0, 0, '#8fb552').m('gravel').box(21.6, .13, 2, -1.2, 0, 4.1, '#cfae74').m('pave').box(4.2, .15, 9.8, 10.2, 0, 0, '#b4b3aa').m();
    k.body(20, 3.1, 6.2, -.8, 0, CREAM).box(20.08, .3, 6.28, -.8, 2.86, 0, '#3f6f9a');
    k.roof(21, 2.1, 6.9, -.8, 3.3, 0, '#8fa3b3', 'rib', '#6e8494');
    for (let i = -9.4; i <= 7.8; i += 1.9) { k.win(1.1, .75, .1, i, 1.7, 3.14); k.box(1.3, .1, .5, i, 2.62, 3.3, '#5e7484'); }
    for (let i = -8.5; i < 8; i += 5.4) k.door('x', i + .1, 3.12, .55, .8, '#7d5a38');
    for (let i = -8; i < 8; i += 3.1) k.vent(i, 5.1, 0, .75);
    k.m('wood').box(.2, 2.4, 2.1, 9.24, .15, 0, '#3f6f9a').m().box(.26, .12, 2.4, 9.25, 2.55, 0, '#fff').box(.24, 2.4, .1, 9.27, .15, 0, '#fff');
    for (const z of [-2.1, 2.1]) k.add(new T.CylinderGeometry(.74, .74, .24, 18), 9.28, 1.75, z, '#e8ecee', 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.6, .6, .28, 16), 9.29, 1.75, z, '#2c363d', 0, 0, Math.PI / 2).box(.32, 1.1, .1, 9.3, 1.2, z, '#8c979f').box(.32, .1, 1.1, 9.3, 1.7, z, '#8c979f');
    k.sign('№' + no, 1.9, 1.1, 9.38, 3.75, 0, 'x', { color: '#24508c' });
    const n = Math.min(l, 4), h = 1.8 + (l > 4 ? .9 : 0); for (let i = 0; i < n; i++) { k.bin(11.2, -3.9 + i * 2.15, .86, h); k.rod(11.2, .75, -3.9 + i * 2.15, 9.2, 2.4, -3.9 + i * 2.15 + (i > 1 ? -.6 : .6), .09, '#d98a10'); }
    if (l > 1) for (const x of [-7, -1, 5].slice(0, l - 1)) k.ac(x, .1, -4.2, .9);
    if (l > 2) k.solar(-1, 4.35, 1.75, 15, 2.2);
    k.fence(-12.3, 5.2, 8, 5.2).fence(-12.3, -5.1, -12.3, 5.2); k.hedge(-11.5, -4.7, 7.5, -4.7, .7);
  },
  parent(k, l) {
    k.m('grass').box(25, .1, 24, 0, 0, 0, '#8db954').m('gravel').box(22, .14, 11.4, 0, 0, 5, '#cda868').m();
    // старий цегляний пташник із мансардою
    k.body(18, 3.2, 6.6, -1, -5, '#c98262', 'brick', .1, '#8b8378').roof(19.4, 2.9, 7.6, -1, 3.35, -5, '#cf4f2f', 'tile', '#a93b20', '#e9dcc0');
    for (let i = -9; i <= 7.4; i += 2.3) { k.win(1.15, 1.05, .1, i, 1.55, -1.66); k.m('wood').box(.36, 1.2, .12, i - .84, 1.48, -1.62, '#4d7a4a').box(.36, 1.2, .12, i + .84, 1.48, -1.62, '#4d7a4a').m(); }
    for (let i = -6; i < 5; i += 4.6) k.m('wood').box(.9, .08, 2.2, i + .8, .45, -.7, '#9b7347').m().door('x', i + .8, -1.66, .7, .8, '#7d5a38');
    for (const x of [-6.5, -1, 4.5]) k.box(1.7, 1.5, 2, x, 4.4, -2.7, '#efe3c8').win(.9, .8, .1, x, 4.7, -1.68).m('tile').add(new T.BoxGeometry(1.4, .14, 2.5), x - .55, 6.15, -2.7, '#cf4f2f', 0, 0, .55).add(new T.BoxGeometry(1.4, .14, 2.5), x + .55, 6.15, -2.7, '#cf4f2f', 0, 0, -.55).m();
    k.m('brick').box(.9, 2.6, .9, -8, 5, -6.4, '#b06a4c').m().box(1.1, .2, 1.1, -8, 7.6, -6.4, '#d8d6cb').m('wood').box(.2, 2.5, 2.2, 8.06, .1, -5, '#7b4a2f').m().box(.26, .14, 2.6, 8.07, 2.6, -5, '#f1eee2').win(.1, 1, 1.1, 8.04, 4, -5);
    k.bin(10.6, -6.8, 1.2, 3); if (l > 2) k.bin(10.6, -3.4, 1.2, 3);
    const coop = (x, z) => { k.m('wood').box(4.6, 1.7, 3.2, x, .1, z, '#d9b684').roof(5.6, 1.4, 3.8, x, 1.9, z, '#cf4f2f', 'tile', '#a93b20', '#d9b684'); k.windows('x', -1.3, 1.3, 1.3, .7, .6, x, .9, z + 1.64); };
    if (l > 1) coop(-8, 7); if (l > 3) coop(6.5, 8);
    for (const [x, z] of [[-3, 3.6], [1, 5]]) k.m('wood').box(2.6, .3, .6, x, .2, z, '#8a6a43').m().box(2.4, .1, .4, x, .46, z, '#efc25a');
    k.cyl(.7, .8, .35, 4, .12, 3, '#8f969a', 16).cyl(.58, .58, .1, 4, .4, 3, '#58b5cf', 16);
    for (const [x, z] of [[9.6, 9.6], [8.3, 10.2], [9.9, 8]]) k.add(new T.CylinderGeometry(.6, .6, 1, 14), x, .7, z, '#e2bb58', 0, .4, Math.PI / 2);
    k.fence(-12, 11.6, 12, 11.6).fence(12, -11.6, 12, 11.6).fence(-12, -11.6, -12, 11.6).fence(-12, -11.6, 12, -11.6);
  },
  elev(k, l) {
    yard(k);
    // робоча башта
    k.body(4.8, 14.4, 4.8, -7.5, -5, '#e4dcc7').box(5.1, .3, 5.1, -7.5, 5, -5, '#b9b09a').box(5.1, .3, 5.1, -7.5, 9.8, -5, '#b9b09a');
    for (const s of [-2.35, 2.35]) k.box(.35, 14.4, .35, -7.5 + s, .1, -2.55, '#f4eedd').box(.35, 14.4, .35, -5.05, .1, -5 + s, '#f4eedd');
    k.body(6, 3, 6, -7.5, -5, '#3f7da6', 'rib', 14.5).flat(6, 6, -7.5, 17.5, -5, '#2f6488').windows('x', -1.8, 1.8, 1.8, 1.2, 1.3, -7.5, 15.5, -1.95).windows('z', -1.8, 1.8, 1.8, 1.2, 1.3, -4.45, 15.5, -5);
    for (let y = 2.4; y < 13; y += 2.45) k.win(1.2, 1.3, .1, -7.5, y, -2.55); k.ladder(-5.02, .2, -6.6, 14.2);
    k.sign('', 3, 3, -4.98, 12.2, -4.6, 'x', { hen: '#e9a21f' }).vent(-9, 17.7, -6.4, .9).rod(-6, 17.7, -6.5, -6, 21, -6.5, .06, '#8c979f').glass(.24, .24, .24, -6, 21, -6.5);
    // приймальня зерна
    k.body(8, 3.8, 6, -7, 3.4, CREAM).flat(8, 6, -7, 3.9, 3.4, '#3f7da6').windows('x', -2.7, 2.7, 2.7, 1.4, 1.2, -7, 1.7, 6.46).door('z', -2.95, 2.2).ac(-9, 4.1, 2.4).ac(-6, 4.1, 2);
    k.m('rib').add(new T.BoxGeometry(7, .16, 5), -7, 4.6, 9, '#3f7da6', .1).m(); for (const x of [-10.2, -3.8]) k.box(.22, 4.4, .22, x, 0, 11.1, '#6f7c85'); k.box(4.5, .1, 3, -7, .12, 9, '#4b555c'); for (let i = -2; i <= 2; i += .5) k.box(.08, .05, 3, -7 + i, .2, 9, '#a3aeb5'); k.add(new T.ConeGeometry(1.3, .9, 14), -7, .6, 8.8, '#edbf4d');
    const spots = [[1.2, -7.6], [7.8, -7.6], [1.2, -.9], [7.8, -.9], [1.2, 5.8], [7.8, 5.8]], n = l + 1, rows = Math.ceil(n / 2);
    spots.slice(0, n).forEach(([x, z]) => k.silo(x, z, 2.75, 7.4));
    // галереї зі стрічками
    for (const x of [1.2, 7.8]) { const L = rows * 6.7 - 2.4, z = -9.6 + L / 2; k.box(1.3, .14, L, x, 10.15, z, '#7d8991'); k.m('rib').box(.85, .7, L, x, 10.3, z, '#3f7da6').m(); k.rail(x + .62, -9.6, x + .62, -9.6 + L, 10.2); }
    k.box(15, .14, 1.4, .6, 10.95, -7.6, '#7d8991').m('rib').box(15, .75, .9, .6, 11.1, -7.6, '#3f7da6').m().rail(-4.6, -6.92, 8, -6.92, 11.05);
    for (const x of [-2.4, 11.2]) for (let y = 0; y < 11; y += 2.2) { k.box(.16, 2.2, .16, x, y, -7, '#8c979f').box(.16, 2.2, .16, x, y, -8.2, '#8c979f'); k.rod(x, y, y % 4.4 ? -7 : -8.2, x, y + 2.2, y % 4.4 ? -8.2 : -7, .05, '#8c979f'); }
    k.hedge(-11.6, 11.4, -11.6, -1, .7);
  },
  mill(k, l) {
    yard(k);
    k.body(8, 11, 8, -2, 0, CREAM).flat(8, 8, -2, 11.1, 0, '#4a9a45'); for (const [x, z] of [[-5.9, 3.9], [1.9, 3.9], [1.9, -3.9]]) k.box(.5, 11, .5, x, .1, z, '#4a9a45');
    for (let y = 1.7; y < 10; y += 2.7) k.windows('x', -2.5, 2.5, 2.5, 1.5, 1.5, -2, y, 4.06).box(8.1, .22, 8.1, -2, y - .75, 0, '#cfc6b0');
    k.windows('z', -2.4, 2.4, 2.4, 1.5, 1.5, 2.06, 1.7, 0); k.sign('', 3.6, 3.6, 2.14, 8.6, 0, 'x', { leaf: 1, color: '#3f9a3a' }).sign('КОРМ', 5.4, 1.7, 2.14, 5.6, 0, 'x', { color: '#3f9a3a' });
    k.body(3.4, 2, 3.4, -3.4, -1.6, '#4a9a45', 'rib', 11.3).flat(3.4, 3.4, -3.4, 13.3, -1.6, '#e8e4d8').ac(.2, 11.3, 1.6).vent(.8, 11.3, -2.4, 1.2).vent(-.4, 11.3, -2.8, 1);
    k.body(7, 5, 8, -8.8, 1, '#c98262', 'brick', .1, '#8b8378').flat(7, 8, -8.8, 5.1, 1, '#efe8d6').windows('x', -2.1, 2.1, 2.1, 1.3, 1.5, -8.8, 2.6, 5.06).ac(-10, 5.3, -.6).ac(-7.4, 5.3, 2.6).door('x', -8.8, 5.06, 1.3, 1.9, '#3a7a42');
    // навіс відвантаження
    k.m('rib').box(7.4, .24, 6, -2, 4.1, 7.2, '#4a9a45').m().box(7.6, .4, .2, -2, 4, 10.2, '#e8e4d8'); for (const x of [-5.4, 1.4]) k.box(.28, 4.1, .28, x, 0, 9.8, '#e8e4d8'); k.m('wood').box(3, 3, .2, -2, .15, 4.12, '#dfe3e2').m(); for (const [x, z, c] of [[-4.4, 6, '#e6d3a2'], [-4.4, 7.6, '#e6d3a2'], [.8, 6.4, '#d9bd7c'], [.8, 8, '#e6d3a2']]) k.pallet(x, z, c);
    const sp = [[6.4, -3.6], [6.4, 2], [11, -3.6], [11, 2], [6.4, -9]]; sp.slice(0, l + 1).forEach(([x, z]) => k.silo(x - .3, z, 2.05, 8.8));
    k.duct([[2, 10.6, -2.4], [4, 11.8, -3], [6.1, 10.8, -3.6]], .26).duct([[2, 9.6, 2.2], [4, 11.4, 2], [6.1, 10.8, 2]], .26); if (l > 1) k.duct([[6.1, 10.9, -3.6], [10.7, 10.9, -3.6]], .22);
    for (const x of [-10.2, -6.9].slice(0, l > 2 ? 2 : 1)) { for (let i = 0; i < 7; i++) k.cyl(.68 - i * .035, .71 - i * .035, 2.1, x, i * 2.1, -5.4, i % 2 ? '#f7f4ec' : '#da4631', 18); k.cyl(.56, .56, .3, x, 14.6, -5.4, '#4b555c', 16).cyl(1, 1.1, .8, x, 0, -5.4, '#a9a59a', 16); }
    k.hedge(4, 11.2, 11.6, 11.2, .7).lamp(3.6, 8.6);
  },
  hatch(k, l) {
    yard(k, 24, 24); lawn(k, 6.6, 3, -7.6, 10); lawn(k, 3, 12, 10.2, -5); k.bed(-7.6, 10, 5, 1.4);
    // скляний атріум у білій рамі
    k.box(13.4, .5, 10.4, -3, .1, -3, '#8d949a').m('plain'); k.box(12.6, 6.2, 9.6, -3, .4, -3, '#dfe6ea');
    for (let r = 0; r < 2; r++) { for (let x = -8.4; x <= 2.5; x += 1.82) k.glass(1.7, 2.75, .2, x, .7 + r * 3, 1.85); for (let z = -7; z <= 1.2; z += 1.82) if (r || z < -2) k.glass(.2, 2.75, 1.7, 3.35, .7 + r * 3, z); }
    for (let x = -9.3; x <= 3.5; x += 1.82) k.box(.13, 6.2, .36, x, .5, 1.9, '#fbfcfc'); for (let z = -7.9; z <= 2; z += 1.82) k.box(.36, 6.2, .13, 3.4, .5, z, '#fbfcfc'); k.box(13, .24, .4, -3, 3.4, 1.9, '#fbfcfc').box(.4, .24, 10, 3.4, 3.4, -3, '#fbfcfc');
    k.flat(14, 11, -3, 6.7, -3, '#fbfcfc', '#a9b2b6').box(14.5, .3, 11.5, -3, 6.5, -3, '#2c78b8');
    k.sign('ІНКУБАТОР', 8.6, 1.3, -3.6, 5.6, 2.2, 'z', { bg: '#2c78b8', color: '#fff' });
    k.add(new T.SphereGeometry(1.8, 26, 20).scale(1, 1.32, 1), 1.2, 9.8, -.2, '#fff6e6'); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; k.add(new T.SphereGeometry(.62, 8, 6).scale(1.3, .5, .6), 1.2 + Math.cos(a) * 1.35, 7.5, -.2 + Math.sin(a) * 1.35, i % 2 ? '#e2ac42' : '#f0c25d', 0, -a + 1.57); }
    k.solar(-6, 6.95, -4, 6.6, 6.4).ac(.8, 6.9, -6.4).ac(-1.4, 6.9, -6.4);
    k.box(3.8, .22, 3.4, 5.5, 3.1, -.2, '#2c78b8').box(3.9, .1, 3.5, 5.5, 3.3, -.2, '#fbfcfc'); for (const z of [-1.6, 1.2]) k.cyl(.12, .12, 3.1, 7.1, 0, z, '#fbfcfc', 10); k.glass(.2, 2.4, 2.4, 3.42, .4, -.2).box(3.4, .22, 3, 5.4, .1, -.2, '#c9c7bd');
    if (l > 1) k.body(5, 4.4, 7.4, -9, 5.6, '#eef1f1').flat(5, 7.4, -9, 4.5, 5.6, '#2c78b8').windows('z', -2.3, 2.3, 2.3, 1.6, 1.6, -6.44, 1.7, 5.6).windows('x', -1.1, 1.1, 2.2, 1.5, 1.6, -9, 1.7, 9.36).ac(-9.4, 4.8, 4.4);
    if (l > 3) k.body(5.4, 3.8, 5, 8.6, -8.8, '#eef1f1').flat(5.4, 5, 8.6, 3.9, -8.8, '#2c78b8').windows('x', -1.4, 1.4, 1.4, 1, 1.3, 8.6, 1.6, -6.24).ac(8.6, 4.2, -9.4);
    lines(k, 5, -.4, 9.4, 4.2); k.car(3.35, 9.4, '#f4c430', true).car(.85, 9.4, '#f7f7f4', true).lamp(8, 3.2).lamp(-3, 4);
  },
  kill(k, l) {
    yard(k, 25, 24, '#9b9d98', 'asphalt'); lawn(k, 3, 9, -10.6, -7); k.hedge(-10.6, -10.8, -10.6, -3.2);
    k.body(13, 7, 9, -2, -4, STONE).flat(13, 9, -2, 7.1, -4, '#c8412e').box(13.1, .5, 9.1, -2, 3.5, -4, '#c8412e'); for (const x of [-8.3, -4.2, 0, 4.3]) k.box(.4, 7, .3, x, .1, .56, '#f6f2e6');
    k.windows('x', -5, 5, 2, 1.4, 1.2, -2, 5, .56).windows('z', -3, 3, 3, 1.5, 1.2, 4.56, 1.7, -4); k.sign('', 3.4, 3.4, 4.7, 5.4, -4, 'x', { hen: '#c8412e' });
    k.ac(-6.4, 7.3, -6).ac(-4, 7.3, -6).ac(-1.6, 7.3, -6).duct([[-7, 7.9, -2.6], [2.4, 7.9, -2.6], [2.4, 7.9, -6.4]], .34).vent(-5, 7.3, -1.4, 1.1).vent(-3, 7.3, -1.4, 1.1); for (let i = 0; i < 2; i++) k.glass(1.6, .3, 1.1, .3 + i * 2.2, 7.3, -.9);
    // адміністративне крило з цегли
    k.body(7, 4.6, 7, -8, 3.8, '#c98262', 'brick', .1, '#8b8378').flat(7, 7, -8, 4.7, 3.8, '#f6f2e6').windows('x', -2.2, 2.2, 2.2, 1.4, 1.5, -8, 2.2, 7.36).windows('z', 0, 0, 1, 1.5, 1.4, -4.44, 2.2, 5.6).ac(-9.4, 5, 2.6).ac(-7, 5, 4.8);
    // доки
    k.body(9, 4, 5.4, .4, 3.2, STEEL, 'rib').flat(9, 5.4, .4, 4.1, 3.2, '#c8412e'); for (const x of [-2.4, .5, 3.4]) k.dock(x, 5.96, '#c8412e'); k.sign('ВІДВАНТАЖЕННЯ', 7, .6, .4, 4.36, 6.08, 'z', { color: '#fff' });
    k.body(5, 4.8, 7.4, 8.7, -5, STEEL, 'rib').flat(5, 7.4, 8.7, 4.9, -5, '#f6f2e6').windows('z', -2.2, 2.2, 2.2, 1.4, 1.2, 11.26, 2.4, -5).door('x', 8.7, -1.24, 1.8, 2.4, '#c8412e').ac(8.7, 5.2, -6.8, 1.2);
    k.cyl(1, 1, 3.4, 7.2, .1, 1.4, '#e8edef', 18).ball(1, 7.2, 3.5, 1.4, '#e8edef', 14).cyl(1.02, 1.02, .3, 7.2, 1.8, 1.4, '#2c78b8', 18).duct([[7.2, 1, 1.4], [5, 1, 1.4]], .14);
    if (l > 2) k.body(6.4, 2.6, 5, -2, -5.4, '#eae5d8', 'panel', 7.2).flat(6.4, 5, -2, 9.8, -5.4, '#c8412e').windows('x', -2, 2, 2, 1.2, 1.2, -2, 8, -2.84).ac(-2, 10, -5.8);
    if (l > 3) k.body(4.4, 4, 4.4, 9.6, 3.4, '#c8412e', 'rib').flat(4.4, 4.4, 9.6, 4.1, 3.4, '#f6f2e6').door('x', 9.6, 5.66, 2, 2.6, '#f6f2e6');
    lines(k, 4, -3.4, 9.6, 4.4); k.car(9.8, 9.2, '#f7f7f4', true).pallet(-5.2, 8.6, '#d8dee1', 1).lamp(-11, 9.5);
  },
  store(k, l) {
    yard(k, 25, 24, '#9b9d98', 'asphalt');
    k.body(18, 6.8, 12, -2.5, -5, '#eef0ee', 'rib').box(18.1, 1, 12.1, -2.5, 5.7, -5, '#24508c').box(18.12, .24, 12.12, -2.5, 5.4, -5, '#e9a21f').flat(18, 12, -2.5, 6.9, -5, '#f6f6f2', '#a7aba9');
    k.box(9.8, 2.5, .3, -5, 6.2, 1.2, '#fdfdfb'); k.sign(HOLDING.toUpperCase(), 9.2, 2, -5, 7.45, 1.38, 'z', { hen: '#e9a21f', color: '#24508c' }); k.sign('', 3.4, 3.4, 6.62, 3.4, -5, 'x', { hen: '#24508c' });
    for (let i = 0; i < 5; i++) k.dock(-9.6 + i * 3.4, 1.1, i % 2 ? '#24508c' : '#e9a21f');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) k.box(2, .16, 1.3, -9 + i * 4.4, 7.1, -8.6 + j * 5.6, '#e6eaec').glass(1.8, .2, 1.1, -9 + i * 4.4, 7.16, -8.6 + j * 5.6);
    for (let i = 0; i < l; i++) k.ac(-9.4 + i * 3.4, 7.1, -5.8, 1.15); k.duct([[-10, 7.6, -7.2], [4.6, 7.6, -7.2], [4.6, 7.6, -2]], .22);
    if (l > 2) k.body(5, 4.8, 9, 9.2, -6, '#d7e6ef', 'rib').flat(5, 9, 9.2, 4.9, -6, '#24508c').windows('z', -3, 3, 3, 1.6, 1, 11.76, 2.6, -6).ac(9.2, 5.1, -8, 1.2).ac(9.2, 5.1, -5, 1.2); else { lawn(k, 3.6, 10, 10, -6); k.hedge(8.8, -10.4, 8.8, -1.6); }
    if (l > 4) k.solar(-2, 7, -1.4, 15, 2.4);
    for (let i = 0; i < 6; i++) k.box(.14, .02, 6, -11.3 + i * 3.4, .15, 6.4, '#f5f4ea'); k.pallet(7.6, 1.6, '#cfe0ea').pallet(9.4, 1.6, '#cfe0ea', 3).pallet(9.4, 3.2, '#e6d3a2', 1);
    k.box(1.5, .7, 1, 7.4, .4, 4.4, '#e9a21f').box(.9, 1.2, .9, 7.1, 1, 4.4, '#30383f').box(.12, 2, .9, 8.3, .2, 4.4, '#4b555c').box(1, .08, .7, 8.8, .3, 4.4, '#8c979f').lamp(10.8, 8);
  },
  vet(k, l) {
    yard(k, 24, 22); lawn(k, 9, 3, 1, 8.6); k.bed(1, 8.6, 7.6, 1.4, ['#fff', '#e58ab5', '#b79be8']); k.hedge(-11, -9.6, 10.6, -9.6);
    k.body(12, 5.2, 9, -2, -3, '#fbfaf5').flat(12, 9, -2, 5.3, -3, '#3f9d8b').box(12.1, .4, 9.1, -2, 2.95, -3, '#3f9d8b');
    for (const y of [1, 3.6]) k.windows('x', -4.8, 4.8, 2.4, 1.6, 1.3, -2, y, 1.56); k.windows('z', -3, -.8, 2.2, 1.4, 1.3, 4.06, 3.6, -3).windows('z', -3, -.8, 2.2, 1.4, 1.3, 4.06, 1, -3);
    k.box(.3, 3.2, 3.2, 4.1, 1.7, -.2, '#fff').sign('', 2.8, 2.8, 4.28, 3.3, -.2, 'x', { cross: 1 }); k.ac(-5, 5.6, -5).ac(-2.6, 5.6, -5).vent(1, 5.5, -2, .8);
    k.box(3.4, .2, 2.4, -2, 2.9, 2.7, '#3f9d8b'); for (const x of [-3.4, -.6]) k.cyl(.1, .1, 2.8, x, .1, 3.6, '#fff', 8); k.glass(1.8, 2.2, .2, -2, .3, 1.66);
    if (l > 1) k.body(6, 3.7, 6, -8.4, 5, '#fbfaf5').flat(6, 6, -8.4, 3.8, 5, '#3f9d8b').windows('x', -1.5, 1.5, 3, 1.6, 1.4, -8.4, 1.5, 8.06).windows('z', -1.4, 1.4, 2.8, 1.5, 1.4, -5.34, 1.5, 5).ac(-9, 4, 4);
    if (l > 2) k.cyl(2.4, 2.4, .2, 8.2, .1, -4.4, '#565c60', 28).cyl(2.1, 2.1, .22, 8.2, .1, -4.4, '#6c7377', 28).box(.35, .04, 2.2, 7.5, .32, -4.4, '#fff').box(.35, .04, 2.2, 8.9, .32, -4.4, '#fff').box(1.2, .04, .35, 8.2, .32, -4.4, '#fff');
    if (l > 3) k.body(6, 2.7, 5.4, -3.4, -4, '#fbfaf5', 'panel', 5.5).flat(6, 5.4, -3.4, 8.2, -4, '#3f9d8b').windows('x', -1.8, 1.8, 1.8, 1.2, 1.2, -3.4, 6.4, -1.24);
    k.box(3.2, 1.7, 1.7, 7, .45, 4.4, '#fff').box(1.2, 1, 1.6, 9.1, .45, 4.4, '#fff').glass(.5, .7, 1.5, 9, 1.4, 4.4).box(4.5, .3, 1.74, 7.7, .95, 4.4, '#e03131').box(.5, .24, .9, 8.2, 2.15, 4.4, '#4c8dff'); for (const x of [6.2, 8.9]) for (const z of [3.6, 5.2]) k.add(new T.CylinderGeometry(.38, .38, .24, 12), x, .4, z, '#20262a', Math.PI / 2); k.lamp(-4.4, 6.8);
  },
  lab(k, l) {
    yard(k, 24, 22); lawn(k, 9, 4, 5.6, 7.4); k.bed(5.6, 7.4, 7, 1.6, ['#b79be8', '#8f7ae0', '#fff']); k.hedge(-11, -9.6, 10.6, -9.6);
    k.body(11, 5.8, 9, -3, -3, '#f0f2f6').flat(11, 9, -3, 5.9, -3, '#6b55b8').box(11.1, .5, 9.1, -3, 3.1, -3, '#6b55b8');
    for (let x = -7.6; x <= 1.8; x += 1.7) k.glass(1.55, 2, .2, x, .8, 1.52).glass(1.55, 1.9, .2, x, 3.7, 1.52); for (let x = -8.4; x <= 2.5; x += 1.7) k.box(.12, 5.4, .3, x, .4, 1.56, '#fff'); k.windows('z', -3, 3, 2, 1.5, 1.4, 2.56, 3.9, -3).door('z', 2.56, -1.6, 1.6, 2.1, '#6b55b8');
    k.cyl(2.7, 2.7, .7, -5.4, 6.1, -4, '#e4e8ee', 26); const dome = new T.SphereGeometry(2.6, 26, 14, 0, 6.3, 0, 1.57); k.add(dome, -5.4, 6.7, -4, '#dfe7f2').box(.7, 2.2, 2.7, -4.8, 6.9, -2.8, '#6b55b8', .6);
    k.rod(.4, 5.9, -5, .4, 9.4, -5, .1, '#8c979f').add(new T.CylinderGeometry(1.4, .3, .5, 20), .4, 8.1, -4.6, '#fff', 1, 0, .5).rod(.4, 8.2, -4.6, 1, 9.1, -3.6, .05, '#8c979f').ac(-.6, 6.1, -1.4);
    if (l > 1) k.body(7, 3.8, 6.4, 6.8, -5, '#f0f2f6').flat(7, 6.4, 6.8, 3.9, -5, '#6b55b8').windows('x', -2.2, 2.2, 2.2, 1.5, 1.5, 6.8, 1.5, -1.74).windows('z', -1.6, 1.6, 3.2, 1.5, 1.5, 10.36, 1.5, -5).ac(6, 4.1, -6).ac(8.2, 4.1, -6);
    if (l > 2) for (const x of [-9, -4.6]) { k.m('pave').box(3.8, .5, 5.8, x, .1, 6, '#c9c7bd').m().glass(3.5, 1.7, 5.4, x, .6, 6); for (const s of [1, -1]) k.add(new T.BoxGeometry(2.1, .14, 5.5), x + s * .92, 2.7, 6, 0, 0, 0, -s * .5, true); for (let i = -2.7; i <= 2.8; i += 1.35) k.rod(x - 1.8, 2.3, 6 + i, x, 3.3, 6 + i, .06, '#fff').rod(x + 1.8, 2.3, 6 + i, x, 3.3, 6 + i, .06, '#fff').box(.1, 1.7, .1, x + 1.8, .6, 6 + i, '#fff'); }
    k.lamp(1, 4.4);
  },
  pump(k, l) {
    k.m('grass').box(24, .1, 24, 0, 0, 0, '#86b74c').m(); k.box(17.4, .13, 15.4, 0, 0, -1, '#d8d6cb').m('pave').box(17, .16, 15, 0, 0, -1, '#b7b6ad').m();
    k.body(6.4, 3.8, 5, -4, -3.4, '#c98262', 'brick', .1, '#8b8378').flat(6.4, 5, -4, 3.9, -3.4, '#f1ede0').solar(-4, 4.15, -3.4, 5.4, 4.4).windows('x', -1.8, 1.8, 1.8, 1.1, 1.4, -4, 1.5, -.84).door('z', -.74, -3.4, 1.3, 2.1, '#2f7fc0');
    const tank = (x, z) => { k.m('pave').cyl(2.4, 2.5, .4, x, 0, z, '#c9c7bd', 26).m(); for (let y = 0; y < 5; y++) k.cyl(2.1 + (y % 2) * .05, 2.1 + (y % 2) * .05, .8, x, .4 + y * .8, z, y === 3 ? '#2f7fc0' : y % 2 ? '#dbe6ec' : '#cbd9e1', 26); k.cyl(.3, 2.2, .7, x, 4.4, z, '#eef4f6', 26).ladder(x + 2.3, .3, z, 4.4); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = a + .628; k.rod(x + Math.cos(a) * 2.1, 5, z + Math.sin(a) * 2.1, x + Math.cos(b) * 2.1, 5, z + Math.sin(b) * 2.1, .04, '#d9b32e').box(.05, .6, .05, x + Math.cos(a) * 2.1, 4.4, z + Math.sin(a) * 2.1, '#d9b32e'); } };
    [[4.4, -4.6], [5.4, 1.2], [-1.4, 3.6]].slice(0, l).forEach(p => tank(...p));
    k.duct([[-.8, .7, -1.4], [1.6, .7, -1.4], [1.6, .7, 1.2], [5.4, .7, 1.2]], .2, '#2f7fc0').duct([[1.6, .7, -1.4], [1.6, .7, -4.6], [4.4, .7, -4.6]], .2, '#2f7fc0').duct([[1.6, .7, 1.2], [1.6, .7, 5.6]], .2, '#2f7fc0'); for (const [x, z] of [[1.6, -3], [1.6, 0], [3, 1.2]]) k.cyl(.07, .07, .7, x, .7, z, '#4b555c', 6).cyl(.36, .36, .07, x, 1.4, z, '#e03131', 14);
    if (l > 3) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.rod(-8 + a * 1.6, 0, 5 + b * 1.6, -8 + a * .9, 8, 5 + b * .9, .11, '#8c979f'); k.rod(-8, 0, 5, -8, 8, 5, .2, '#aab4bb').cyl(2, 1.4, .8, -8, 7.8, 5, '#dbe6ec', 22).cyl(2, 2, 2, -8, 8.6, 5, '#dbe6ec', 22).cyl(2.03, 2.03, .5, -8, 9.4, 5, '#2f7fc0', 22).cyl(.2, 2.15, 1, -8, 10.6, 5, '#2f7fc0', 22); }
    if (l > 4) k.body(3.2, 2.7, 3, -9.4, -3, '#c98262', 'brick').flat(3.2, 3, -9.4, 2.8, -3, '#f1ede0');
    k.fence(-11, 9.8, 11, 9.8, '#c9d2d6').hedge(-10.8, 11, 10.8, 11).lamp(8.8, 7.4);
  },
  fuel(k, l) {
    yard(k, 24, 24, '#9b9d98', 'asphalt'); lawn(k, 4, 4, 9.4, 9.4); k.bed(9.4, 9.8, 3, 1.4);
    for (const [x, z] of [[-6, -3], [4, -3], [-6, 3], [4, 3]]) k.box(.6, 4.4, .6, x, 0, z, '#f7f7f4').box(.7, 1, .7, x, .1, z, '#e2543d');
    k.box(15.4, 1, 10, -1, 4.3, 0, '#fbfbf8').box(15.5, .42, 10.1, -1, 4.6, 0, '#e2543d').box(15.52, .12, 10.12, -1, 4.42, 0, '#ffc24a').m('gravel').box(15, .1, 9.6, -1, 5.28, 0, '#a7aba9').m(); for (let i = 0; i < 4; i++) k.glass(1.6, .08, 1.6, -6.4 + i * 3.6, 4.24, 0);
    k.solar(-1 - (4 - Math.min(l, 4)) * 1.75, 5.35, 0, Math.min(l, 4) * 3.5, 8.8); k.sign('ПАЛЬНЕ', 4, .84, 6.78, 4.82, 0, 'x', { color: '#fff' });
    for (const x of [-6, -1, 4]) for (const z of [-3, 3]) { k.m('pave').box(3.2, .3, 1.5, x, .1, z, '#d8d6cb').m(); if (x === -1 || 1) k.box(1, 1.9, .7, x + (x === -1 ? 0 : .9), .4, z, '#fbfbf8').box(1.04, .5, .74, x + (x === -1 ? 0 : .9), 1.8, z, '#e2543d').box(.6, .4, .76, x + (x === -1 ? 0 : .9), 1.25, z, '#25343f'); }
    k.body(5.4, 3.6, 8, -8.8, -7, '#fbfaf5').flat(5.4, 8, -8.8, 3.7, -7, '#e2543d'); for (const z of [-9.4, -7.2, -5]) k.glass(.2, 2.2, 2, -6.06, .7, z).box(.3, 2.3, .12, -6.04, .6, z + 1.1, '#fff'); k.windows('x', -1, 1, 2, 1.4, 1.5, -8.8, 1.2, -2.94).ac(-9, 3.9, -8.6); k.sign('КРАМНИЦЯ', 4.4, .6, -5.88, 3.66, -7, 'x', { color: '#fff' });
    k.box(2.8, 7.4, .5, 9.6, 0, 7, '#fbfbf8').box(2.9, 1.8, .6, 9.6, 5.6, 7, '#e2543d').box(2.3, 2.6, .6, 9.6, 2.6, 7, '#25343f').sign('ПАЛЬНЕ', 2.5, .9, 9.6, 6.5, 7.34, 'z', { color: '#fff' }); for (const y of [3, 3.8, 4.6]) k.glass(1.7, .4, .66, 9.6, y, 7);
    k.car(1.2, .1, '#2c78b8').lamp(-10.6, 8);
  },
  gate(k) {
    k.m('pave').box(8, .14, 7, 0, 0, 0, '#c3c1b7').m().body(5, 3.4, 4.4, .8, 0, CREAM).flat(5.4, 4.8, .8, 3.5, 0, '#24508c').windows('x', -1.3, 1.3, 2.6, 1.7, 1.4, .8, 1.5, 2.26).windows('z', 0, 0, 1, 2.2, 1.4, 3.36, 1.5, 0).ac(.4, 3.7, -.8).rod(2.6, 3.7, -1.6, 2.6, 6.4, -1.6, .05, '#8c979f');
    k.box(2.3, .8, .2, .8, 3.5, 2.6, '#24508c').sign('КПП', 2, .7, .8, 3.92, 2.74, 'z', { color: '#fff' });
  },
  /* закрита ділянка: просто луг */
  meadow(k, _, id) {
    const [w, d] = HOUSES.includes(id) ? [23, 9] : [22, 21], n = HOUSES.includes(id) ? 16 : 34;
    for (let i = 0; i < n; i++) { const x = rr(-w / 2, w / 2), z = rr(-d / 2, d / 2); k.add(new T.IcosahedronGeometry(rr(.22, .6), 0), x, .15, z, ['#8fbf4e', '#a9c95c', '#7aab40'][i % 3]); if (i % 2) k.ball(.17, x + .5, .45, z + .3, ['#fff', '#ffd24a', '#e58ab5'][i % 3], 5); }
    for (let i = 0; i < 3; i++) k.add(new T.IcosahedronGeometry(rr(.4, .8), 0), rr(-w / 2, w / 2), .2, rr(-d / 2, d / 2), '#a8aca3', R(), R());
  },
  lot(k, _, id) {
    const [w, d] = HOUSES.includes(id) ? [23, 9] : [22, 21];
    k.m('gravel').box(w, .12, d, 0, 0, 0, '#b8905f').box(w * .72, .34, d * .62, -.6, .1, 0, '#cfcabd').box(w * .66, .4, d * .5, -.6, .1, 0, '#8d6a45').m();
    for (let i = -.3; i <= .31; i += .15) for (const s of [-.28, .28]) k.box(.12, 1.3, .12, -.6 + i * w, .3, s * d, '#a55a38');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.box(.2, 1.4, .2, a * w / 2, 0, b * d / 2, '#e9a21f');
    for (const b of [1, -1]) for (let i = 0; i < w - .5; i += 1) k.box(1, .16, .05, -w / 2 + .5 + i, 1.05, b * d / 2, i % 2 ? '#e2543d' : '#fbf7ee'); for (const b of [1, -1]) for (let i = 0; i < d - .5; i += 1) k.box(.05, .16, 1, b * w / 2, 1.05, -d / 2 + .5 + i, i % 2 ? '#e2543d' : '#fbf7ee');
    const X = w / 2 - 2, Z = d / 2 - 1.8; k.m('brick').box(2.2, 1.1, 1.8, X, .1, Z, '#c2603d').box(1.8, .5, 1.4, X, 1.2, Z, '#b85535').m(); k.add(new T.ConeGeometry(1.5, 1.3, 14), -X, .75, Z, '#e0c78c').add(new T.ConeGeometry(1.1, .9, 14), -X + 1.6, .55, Z + .3, '#a9a9a2');
    // екскаватор
    const x = -X + 1.5, z = -Z; for (const s of [-.6, .6]) k.box(2.6, .55, .5, x, .1, z + s, '#2b3238'); k.box(2.2, .9, 1.6, x - .2, .75, z, '#f0b91f').box(.7, .7, 1.4, x - 1.1, 1, z, '#30383f').box(1.1, .16, 1.1, x + .3, 2.75, z - .2, '#f0b91f').glass(1, 1.1, 1, x + .3, 1.65, z - .2).rod(x + .8, 1.5, z + .4, x + 2.7, 3.4, z + .4, .17, '#d99e10').rod(x + 2.7, 3.4, z + .4, x + 3.9, 1.4, z + .4, .14, '#d99e10').box(.8, .7, .9, x + 3.8, .8, z + .4, '#4b555c');
  }
};
label.reset = () => { for (const k in texCache) delete texCache[k]; };
/* Те, що лишається живим поверх моделей із Blender: написи, машини, ліхтарі */
const TOP = {
  house(k, l, id) { k.sign('№' + (HOUSES.indexOf(id) + 1), 1.6, .9, 9.27, 3.62, -.3, 'x', { color: '#24508c' }); },
  store(k) { k.sign(HOLDING.toUpperCase(), 9.2, 2, -5, 7.45, 1.48, 'z', { hen: '#e9a21f', color: '#24508c' }); k.sign('', 3, 3, 6.6, 3.3, -8, 'x', { hen: '#24508c' }); k.lamp(-11.6, 7.6).lamp(11.7, 4.4); },
  elev(k) { k.sign('', 2.7, 2.7, -5.02, 12.3, -5.9, 'x', { hen: '#e9a21f' }); k.lamp(-2.2, 8.4).lamp(4.5, 11.2); },
  mill(k) { k.sign('', 3.3, 3.3, 2.12, 8.8, 0, 'x', { leaf: 1, color: '#3f9a3a' }).sign('КОРМ', 5, 1.6, 2.19, 5.5, 0, 'x', { color: '#3f9a3a' }); k.lamp(3.2, 9.4).lamp(-6.6, 10.6); },
  parent(k) { k.lamp(10.9, 3.2).lamp(-11, -.8); },
  pump(k) { k.sign('НАСОСНА', 2.8, .6, -4, 5.1, -.72, 'z', { color: '#fff' }); k.lamp(8.4, 5.6).lamp(-5.4, 5.4); },
  hatch(k) { k.sign('ІНКУБАТОР', 8.4, 1.25, -3.6, 5.8, 2.36, 'z', { color: '#fff' }); k.car(3.6, 9.4, '#f4c430', true).car(-1.2, 9.4, '#f7f7f4', true).lamp(8.2, 2).lamp(-5.6, 4.2); },
  vet(k) {
    k.sign('', 2.9, 2.9, 4.33, 3.35, -.9, 'x', { cross: 1 }).lamp(-4.9, 7.4).lamp(10.6, 7.6);
    k.box(3.2, 1.7, 1.7, 7, .55, 5, '#fff').box(1.2, 1, 1.6, 9.1, .55, 5, '#fff').glass(.5, .7, 1.5, 9, 1.5, 5).box(4.5, .3, 1.74, 7.7, 1.05, 5, '#e03131').box(.5, .24, .9, 8.2, 2.25, 5, '#4c8dff'); for (const x of [6.2, 8.9]) for (const z of [4.2, 5.8]) k.add(new T.CylinderGeometry(.38, .38, .24, 12), x, .5, z, '#20262a', Math.PI / 2);
  },
  fuel(k) { k.sign('ПАЛЬНЕ', 4, .84, 6.8, 4.88, 0, 'x', { color: '#fff' }).sign('ПАЛЬНЕ', 2.5, .9, 9.6, 6.55, 7.34, 'z', { color: '#fff' }).sign('КРАМНИЦЯ', 4.2, .6, -5.82, 3.62, -7.2, 'x', { color: '#fff' }); k.car(-3.4, .1, '#2c78b8').car(1.6, 7.4, '#e8e2d2').lamp(-10.8, 7.4).lamp(6.2, 10.6); },
  proc(k) { k.sign('ЦЕХ ПЕРЕРОБКИ', 9.6, 1, -3, 5.55, 2.36, 'z', { color: '#fff' }).sign('', 2.6, 2.6, 5.4, 4.2, 1.1, 'x', { hen: '#c8412e' }); k.car(2, 9.4, '#f7f7f4', true).car(7, 9.4, '#c8412e', true).lamp(-3.2, 6.8).lamp(11.6, 5); },
  shop(k) { k.sign(HOLDING.toUpperCase(), 7.6, 1.25, -3, 4.9, 2.4, 'z', { hen: '#ffc24a', color: '#fff' }).sign(HOLDING.toUpperCase(), 6.4, 1.15, 4.3, 4.9, -3.4, 'x', { color: '#fff' }); k.lamp(-11, 5.4).lamp(5.4, 9.8); },
  cafe(k) { k.sign('КАФЕ «КВОЧКА»', 5.2, .95, -7.2, 5.02, -.44, 'z', { color: '#fff' }); k.lamp(-11.2, 7.6).lamp(3.6, 7.6).lamp(11.3, 9.8); },
  lab(k) { k.lamp(1.2, 5).lamp(10.8, 4.6); },
  gate(k) { k.sign('КПП', 2, .7, 1.2, 4.04, 2.74, 'z', { color: '#fff' }); },
  kill(k) { k.sign('', 3.1, 3.1, 4.72, 5, -2.2, 'x', { hen: '#c0402d' }); k.sign('ВІДВАНТАЖЕННЯ', 6.4, .55, .4, 4.33, 5.98, 'z', { color: '#fff' }); k.car(-.4, 10.4, '#f7f7f4').lamp(-3.6, 8.2).lamp(11.6, 10.8); }
};
window.Models = { frost, wind, Kit, MAT, MAKE, TOP, label, water, time };
})();
