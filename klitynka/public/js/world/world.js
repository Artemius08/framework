// Світ навколо вправи: земля, рослини, повітря, камера й один із сюжетів гри.
import { T, put, weld, move, shade, puff, studio, rimU, sph, cyl, cone, cap, ring, box, star, blob, mesh, group, at, MAT, clockU, heroU, lerp, clamp, ease, bounce, dice, TAU, grainU, BUMP } from './kit.js';
import { THEMES, MODELS, blueprint } from './themes.js';
import { LANDS } from './lands.js';
import { makeHero, makeRide, plush, quality, KIND_NAMES } from './hero.js';
import { makePet } from './pets.js';
import { makeBoss } from './boss.js';
import { PLOTS, STRIDE } from './plots.js';
import { SHOWS } from './shows.js';
import { gates, GAP } from './gates.js';
import { cook } from '../looks.js';
export { quality };

/** Розгін, гальмування й дуга стрибка, як під дією тяжіння. */
const START = (p) => p ** 1.55, STOP = (p) => 1 - (1 - p) ** 1.75, ARC = (h) => (p) => 4 * p * (1 - p) * h;
const FOV = 30, STEP = 7, FEET = 0.42;
const v3 = new T.Vector3(), q4 = new T.Quaternion(), e3 = new T.Object3D();
const NOISE = 'float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}';

/** Рельєф землі: хвильки піску, кратери й реголіт, трав’яні купинки. Стежка всюди трохи зерниста. */
const RELIEF = {
  sand: 'float sw=texture2D(gr,vW.xz*.07).r,rp=sin(vW.z*8.5+sw*16.+vW.x*.5),on=smoothstep(.32,.6,texture2D(gr,vW.xz*.045+.5).r);hi=rp*.026*on+gx.b*.008;g*=.88+.1*rp*on+.22*gx.b;',
  moon: 'float cr=crat(vW.xz*.8,.62)*1.1+crat(vW.xz*2.1+5.,.66)*.4;hi=cr*.02+gx.r*.1+gx.b*.008;g*=.62+.5*gx.r+.2*cr+.18*gx.b;',
  // Сніг: м’які замети й крупинки, що зблискують. Хмаринки, цукор і килимок — того ж роду, але кожен зі своїм зерном.
  snow: 'vec4 gy=texture2D(gr,vW.xz*.17);hi=gy.r*.16+gx.b*.01;g*=.84+.2*gy.r+.08*gx.b;g+=vec3(.5)*step(.93,texture2D(gr,vW.xz*1.9).b)*(1.-p);',
  puff: 'vec4 gy=texture2D(gr,vW.xz*.15);hi=gy.r*.2;g*=.86+.24*gy.r;',
  sugar: 'hi=gx.b*.012*(1.-p)+gx.r*.07;g*=mix(.86+.2*gx.b+.06*gx.r,.72+.5*gx.r,p);g+=vec3(.35)*step(.92,texture2D(gr,vW.xz*1.7).b)*(1.-p);',
  mat: 'vec4 gy=texture2D(gr,vW.xz*1.6);hi=gy.b*.016;g*=.84+.3*gy.b;',
  desk: 'vec4 gy=texture2D(gr,vW.xz*vec2(.06,.9));float wl=abs(fract(gy.r*6.)*2.-1.);hi=(gy.r*.03+wl*.008)*(1.-p);g*=mix(.74+.34*gy.r+.12*wl,.97+.05*gx.b,p);',
  // Бруківка на стежці, газон обабіч.
  pave: 'vec4 gy=texture2D(gr,vW.xz*vec2(1.3,.42)),gc=texture2D(gr,vW.xz*.16);float cb=smoothstep(.04,.34,gc.g);hi=(gy.r*.09+gx.b*.012)*(1.-p)+p*(cb*.05+gx.b*.008);g*=mix(.55+.68*gy.r+.18*gx.b,.62+.34*cb+.16*gx.r+.1*gx.b,p);',
  grass: 'vec4 gy=texture2D(gr,vW.xz*vec2(1.3,.42));hi=(gy.r*.09+gx.b*.012)*(1.-p)+p*(gx.r*.05+gx.b*.01);g*=mix(.55+.68*gy.r+.18*gx.b,.72+.34*gx.r+.2*gx.b,p);',
};
function groundMaterial(th, race, tex = '') {
  if (race && tex === 'pave') tex = 'grass';
  const m = new T.MeshStandardMaterial({ roughness: 0.92, transparent: !!th.paint }), c = (x) => ({ value: new T.Color(x) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time: clockU, ga: c(th.ground[0]), gb: c(th.ground[1]), gp: c(race ? '#6b7690' : th.ground[2]) }); if (tex) s.uniforms.gr = grainU;
    s.vertexShader = `varying vec3 vW;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = `varying vec3 vW;uniform float time;uniform vec3 ga,gb,gp;${NOISE}${tex ? 'uniform sampler2D gr;float hi;float crat(vec2 p,float k){vec2 i=floor(p),f=fract(p)-.5-(vec2(hs(i+3.),hs(i+7.))-.5)*.3;float r=.14+.16*hs(i+1.),d=length(f)/r;return step(k,hs(i))*(smoothstep(.55,1.,d)*(1.-smoothstep(1.,1.7,d))-.8*(1.-smoothstep(.1,1.,d)));}' : ''}\n${tex ? s.fragmentShader.replace('void main() {', `${BUMP}\nvoid main() {`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpy(normal,hi);') : s.fragmentShader}`.replace('#include <color_fragment>', `
      float n=ns(vW.xz*.32)*.62+ns(vW.xz*1.4)*.38;vec3 g=mix(ga,gb,smoothstep(.34,.66,n));g*=.93+.12*ns(vW.xz*7.);${th.grass && !race ? 'g*=.9+.2*ns(vec2(vW.x*46.,vW.z*9.))*smoothstep(-16.,-2.,vW.z);' : ''}
      ${th.desk ? 'g=mix(ga,gb,smoothstep(.3,.7,ns(vec2(vW.x*.18,vW.z*3.))));g*=1.-.12*step(.975,fract(vW.z*.31));' : ''}
      float w=${race ? '2.35' : '1.02'}+(ns(vec2(vW.x*.8,3.))-.5)*${race ? '.04' : '.34'},d=abs(vW.z-${race ? '(-.28)' : '.12'}),p=1.-smoothstep(w-.05,w+.05,d);
      g*=1.-.2*(smoothstep(w+.4,w,d))*(1.-p);
      vec3 r=gp*(.9+.12*ns(vW.xz*3.2)+.08*ns(vW.xz*17.));${!race && !th.desk ? 'vec2 pc=vW.xz*vec2(2.6,3.4);vec2 pi=floor(pc);float ph=hs(pi);vec2 pq=fract(pc)-.5-(vec2(hs(pi+3.),hs(pi+7.))-.5)*.5;float peb=(1.-smoothstep(.06+.1*ph,.09+.12*ph,length(pq*vec2(1.,1.3))))*step(.62,ph);r=mix(r,r*(.78+.5*fract(ph*13.)),peb*.7);r*=1.-.16*smoothstep(w-.5,w,d);' : ''}${race ? 'float ln=(1.-smoothstep(.035,.06,abs(abs(vW.z+.28)-.8)))*step(.45,fract(vW.x*.42));r=mix(r,vec3(1.),ln*.85);float kb=1.-smoothstep(.1,.12,abs(d-2.24));r=mix(r,mix(vec3(1.),vec3(.86,.12,.16),step(.5,fract(vW.x*.6))),kb);' : ''}
      ${th.clouds ? 'g*=1.-.17*smoothstep(.42,.74,ns(vW.xz*.075+vec2(time*.06,time*.02)));g*=.9+.16*smoothstep(-13.,1.5,vW.z);' : ''}
      ${th.desk && !race ? 'r=mix(vec3(.99),vec3(.62,.78,.97),max(step(.95,fract(vW.x*1.8)),step(.95,fract(vW.z*1.8))));' : ''}
      g=mix(g,r,p);${tex ? `vec4 gx=texture2D(gr,vW.xz*.52);${RELIEF[tex]}` : ''}${th.rays ? 'float cz=pow(1.-abs(ns(vW.xz*.9+time*.35)-ns(vW.xz*1.1-time*.3)),14.);g+=vec3(.22,.3,.3)*cz;' : ''}
      diffuseColor.rgb=g;${th.paint ? race ? 'diffuseColor.a*=smoothstep(-3.5,-2.85,vW.z+(ns(vW.xz*7.)-.5)*.3);' : 'diffuseColor.a*=smoothstep(-3.3,-1.9,vW.z+(ns(vW.xz*1.6)-.5)*1.3+(ns(vW.xz*7.)-.5)*.5);' : ''}`);
  };
  m.customProgramCacheKey = () => `ground${tex}${race}${th.desk}${th.rays}${!!th.paint}${!!th.grass}${!!th.clouds}`;
  return m;
}
/** Рух на самій картині: сітка світла на дні моря й брижі на ставку серед галявини. */
const FLOW = {
  sea: 'q.x+=sin(u.y*34.+time*.9)*.0011*smoothstep(.25,.6,u.y);c=texture2D(t,q).rgb;float y=clamp((.47-u.y)/.47,0.,1.);if(y>0.){vec2 w=vec2((u.x-.5)*9./(.35+y),5./(.25+y));float z=pow(1.-abs(ns(w*1.5+time*.32)-ns(w*1.7-time*.27+9.)),13.);c+=c*vec3(.9,1.,.8)*z*.55*smoothstep(0.,.3,y);}',
  meadow: 'vec2 e=(u-vec2(.806,.203))/vec2(.125,.05);float m=1.-smoothstep(.8,1.,dot(e,e));c=texture2D(t,q).rgb;if(m>0.){float b=m*smoothstep(1.25,1.9,c.b/max(c.r,.01));vec2 w=vec2(u.x*120.,u.y*330.);float h=ns(w+time*vec2(.7,1.1))-ns(w*.8-time*vec2(.9,.6));c=texture2D(t,q+vec2(h*.0035,h*.002)*b).rgb*(1.+h*.22*b)+b*vec3(.7,.8,.8)*smoothstep(.42,.75,h);}',
};
const AIR = { float: 0, fire: 1, bubble: 2, spark: 3, snow: 4, leaf: 5 };
/** Частинки в повітрі: рух рахує відеокарта, а коробка з ними їде разом із камерою. */
function air([kind, color, n], low) {
  const g = new T.BufferGeometry(), a = new Float32Array(n * 3), k = AIR[kind], count = Math.round(n * (low ? 0.4 : 1));
  for (let i = 0; i < n * 3; i++) a[i] = Math.random();
  g.setAttribute('position', new T.BufferAttribute(a.slice(0, count * 3), 3));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: clockU, cx: { value: 0 }, px: { value: 1 }, c: { value: new T.Color(color) } },
    vertexShader: `uniform float time,cx,px;varying float s,tw;void main(){vec3 p=position;s=fract(p.x*17.+p.y*31.);float t=time*(.6+s);
      vec3 b=vec3(26.,13.,15.);vec3 q=p*b;
      ${k === 4 || k === 5 ? `q.y-=t*${k === 4 ? '1.1' : '.9'};q.x+=sin(t*1.1+s*40.)*${k === 5 ? '1.2' : '.5'}-t*.35;` : k === 2 ? 'q.y+=t*1.1;q.x+=sin(t*2.+s*30.)*.25;' : k === 3 ? '' : 'q.x+=sin(t*.5+s*30.)*1.4;q.y+=cos(t*.6+s*50.)*.6;'}
      q.x=mod(q.x-cx,b.x)+cx-b.x*.5;q.y=mod(q.y,b.y);q.z=q.z-11.5;
      tw=${k === 1 || k === 3 ? '.5+.5*sin(time*(1.5+s*3.)+s*50.)' : '1.'};
      vec4 mv=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;gl_PointSize=px*(${['.05+.05*s', '.1+.08*s', '.16+.2*s', '.1+.12*s', '.1+.11*s', '.26+.16*s'][k]})/-mv.z;}`,
    fragmentShader: `uniform vec3 c;uniform float time;varying float s,tw;void main(){vec2 u=gl_PointCoord*2.-1.;float r=length(u),a;vec3 q=c;
      ${k === 2 ? 'a=smoothstep(1.,.9,r)*(.16+.75*smoothstep(.72,.95,r))+.9*smoothstep(.24,.12,length(u-vec2(-.35,-.38)));'
    : k === 5 ? 'float an=time*(1.+s)+s*9.;u=mat2(cos(an),-sin(an),sin(an),cos(an))*u;a=smoothstep(.05,-.03,u.y*u.y*4.5+u.x*u.x-.8+u.x*.25);q=mix(c,vec3(.97,.62,.16),s);'
      : k === 3 ? 'a=max(smoothstep(.12,0.,abs(u.x))*smoothstep(1.,.1,abs(u.y)),smoothstep(.12,0.,abs(u.y))*smoothstep(1.,.1,abs(u.x)))+smoothstep(.4,0.,r);' : k === 1 ? 'a=smoothstep(1.,0.,r)*.55+smoothstep(.35,.1,r);' : 'a=smoothstep(1.,.35,r)*.95;'}
      gl_FragColor=vec4(q,a*tw);\n#include <colorspace_fragment>\n}` });
  const p = new T.Points(g, m); p.frustumCulled = false; return p;
}

const wing = (c, d) => weld(put(sph(10, 8), c, [0.17, 0.1, 0], [0.18, 0.17, 0.012]), put(sph(10, 8), d, [0.13, -0.09, 0], [0.12, 0.11, 0.012]));
/** Живність: літає довкола й не заважає. */
function critter(kind, i, cols) {
  const C = ['#ff7eb0', '#ffb52e', '#7fd0ff', '#b388ff', '#ff6b57'][i % 5], g = new T.Group(), R = dice(i * 77 + 5), y0 = R(1.6, 4.6), z0 = R(-6, -1), sp = R(0.25, 0.6) * (i % 2 ? 1 : -1), ph = R(0, 9), span = 26;
  if (kind === 'butterfly' || kind === 'bird') {
    const bird = kind === 'bird', B = cols?.[i % cols.length] ?? '#5a9be8', w = bird ? weld(put(sph(10, 8), '#ffffff', [0.2, 0, 0], [0.24, 0.02, 0.1])) : wing(C, '#fff3b0');
    const L = mesh(w, MAT.solid, false), r = mesh(w, MAT.solid, false); r.rotation.y = Math.PI;
    const l2 = group(L), r2 = group(r); g.add(l2, r2, mesh(bird ? weld(put(sph(10, 8), B, [0, 0, 0], [0.1, 0.1, 0.24]), put(sph(10, 8), B, [0, 0.08, 0.2], 0.1), put(cone(6), '#ffb52e', [0, 0.07, 0.33], [0.04, 0.1, 0.04], [1.57, 0, 0])) : put(cap(0.025, 0.2), '#3a2a4a', [0, 0, 0], 1, [1.57, 0, 0]), MAT.solid, false));
    g.tick = (t, cx) => { const f = Math.sin(t * (bird ? 9 : 14) + ph) * (bird ? 0.6 : 1.1); l2.rotation.z = f; r2.rotation.z = -f; const x = (((ph * 3 + t * sp * (bird ? 3.4 : 1.6) - cx) % span) + span * 1.5) % span - span / 2 + cx; g.position.set(x, (bird ? y0 + 3 : y0) + Math.sin(t * 1.3 + ph) * 0.45, z0 - (bird ? 4 : 0)); g.rotation.set(0.25, sp > 0 ? 1.57 : -1.57, 0); };
    if (!bird) { l2.rotation.x = r2.rotation.x = 0; g.scale.setScalar(0.95); }
  } else if (kind === 'fish') {
    const tail = mesh(put(cone(4), C, [0, 0, -0.16], [0.2, 0.3, 0.05], [1.57, 0, 0]), MAT.solid, false), body = mesh(weld(put(sph(16, 12), C, [0, 0, 0], [0.13, 0.23, 0.34]), put(sph(12, 8), '#ffffff', [0, 0, 0.02], [0.135, 0.235, 0.07]), [-1, 1].map((k) => [put(sph(8, 6), '#ffffff', [k * 0.09, 0.06, 0.22], 0.06), put(sph(8, 6), '#1b2140', [k * 0.125, 0.06, 0.24], 0.035)]), put(cone(4), C, [0, 0.22, -0.02], [0.03, 0.2, 0.2])), MAT.solid, false), t2 = at(group(tail), 0, 0, -0.3);
    g.add(body, t2); g.scale.setScalar(R(0.8, 1.7));
    g.tick = (t, cx) => { t2.rotation.y = Math.sin(t * 8 + ph) * 0.55; const x = (((ph * 3 + t * sp * 2.4 - cx) % span) + span * 1.5) % span - span / 2 + cx; g.position.set(x, y0 + 0.6 + Math.sin(t * 0.9 + ph) * 0.35, z0 - 1); g.rotation.set(0, (sp > 0 ? 1.57 : -1.57) + Math.sin(t * 8 + ph) * 0.12, 0); };
  } else {
    g.add(mesh(weld(put(sph(20, 12), '#c9d2ea', [0, 0, 0], [0.62, 0.16, 0.62]), put(sph(16, 10), '#7df9d8', [0, 0.12, 0], [0.3, 0.26, 0.3]), Array.from({ length: 8 }, (_, k) => put(sph(8, 6), ['#ffd84a', '#ff7eb0'][k % 2], [Math.cos(k * 0.785) * 0.52, -0.03, Math.sin(k * 0.785) * 0.52], 0.06))), MAT.shiny, false));
    g.tick = (t, cx) => { const x = (((ph * 3 + t * sp * 1.8 - cx) % span) + span * 1.5) % span - span / 2 + cx; g.position.set(x, y0 + 2.2 + Math.sin(t * 1.2 + ph) * 0.4, z0 - 3); g.rotation.set(0.1, t * 1.4, Math.sin(t * 1.2 + ph) * 0.16); };
  }
  return g;
}
export const COIN = () => weld(put(cyl(1, 1, 22), '#ffc21f', [0, 0, 0], [0.25, 0.07, 0.25], [1.57, 0, 0]), put(star(1, 0.3), '#fff3a8', [0, 0, 0], [0.12, 0.12, 0.17]));
export class World {
  constructor({ bg, game, hero, ride, total, low = false, seed = 7, gl = null, paint = null, gate = null }) {
    const th = World.theme(bg, paint), moving = game === 'quest' || game === 'race' || game === 'gates' || !!STRIDE[game]; th.obstacle.forEach((g) => shade(g, 0.8));
    Object.assign(this, { bg, th, game, total, low, tweens: [], t: 0, W: 7, dist: 18, busy: 0, zoom: 1, zoomTo: 1, quake: 0, streak: 0, fly: 0, gate, chain: Promise.resolve(), cues: () => {} });
    this.tex = low ? '' : th.tex ?? ''; /* Солодощі, хмари й іграшки гладенькі: камінь і дошки там недоречні. */ this.raw = this.tex && !['sugar', 'mat', 'desk', 'puff'].includes(this.tex); this.moving = moving; this.rise = 0; this.L = moving ? (gate?.stay ? 1 : total) * (game === 'gates' ? GAP : STRIDE[game] ?? STEP) : 0;
    const scene = this.scene = new T.Scene(), R = dice(seed * 131 + 17);
    this.cam = new T.PerspectiveCamera(FOV, 1, 0.5, 140);
    if (th.paint) this.canvas(th.paint);
    if (!th.own) { this.sky(th); scene.fog = new T.Fog(th.sky[2] && th.stars ? th.sky[2] : new T.Color(th.sky[1]).lerp(new T.Color(th.sky[2]), 0.35), 30, 90); }
    rimU.rim.value.set(th.sky[1]).lerp(new T.Color('#ffffff'), 0.35); rimU.rimK.value = low ? 0.35 : th.stars ? 0.95 : 0.6;
    if (gl && !low) { this.env = studio(gl, th.sky[0], th.ground[0], th.sun[0]); scene.environment = this.env.texture; scene.environmentIntensity = 0.4; }
    scene.add(new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2] * (this.env ? 0.54 : 1)));
    const sun = this.sun = new T.DirectionalLight(th.sun[0], th.sun[1] * (this.env ? 1.14 : 1)); this.shaft = th.paint || th.rays || th.stars ? 0 : 0.85 + (th.beams ?? 0) * 1.5; scene.add(sun, sun.target);
    if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.4; sun.shadow.intensity = 0.92; }
    this.X0 = -24; this.X1 = this.L + 26;
    this.land(th, game === 'race'); this.plant(th, R, game === 'race');
    this.far = new T.Group(); scene.add(this.far); this.backdrop(th, R);
    this.air = air(th.air, low); scene.add(this.air);
    this.pets = Array.from({ length: low ? Math.min(2, th.critters[1]) : th.critters[1] }, (_, i) => critter(th.critters[0], i, th.critters[2])); this.flock = new T.Group(); if (this.pets.length) this.flock.add(...this.pets); scene.add(this.flock);
    this.sparks();
    // Герой: свій у учня, інакше той, кого обрав учитель.
    if (hero) { const h = makeHero(game === 'cake' ? cook(hero) : hero); const on = { race: ride ?? 'kart', train: 'train', flight: 'craft', climb: null, garden: null, band: null, dig: null, cake: null, art: null }, r = Object.hasOwn(on, game) ? on[game] : ride; this.hero = r ? makeRide(r, '#e5383b', h) : h; this.riding = this.hero !== h; this.side = this.riding ? -0.16 : 1.12; this.hero.rotation.y = this.riding ? this.side : 0.4; scene.add(this.hero);
      if (hero.pet) { const p = this.pal = makePet(hero.pet); this.trail = []; this.gap = 0; if (this.riding) { const up = this.hero.ride === 'craft'; p.scale.setScalar(0.74); p.rotation.y = up ? 0.2 : 1.15; at(p, ...this.hero.petAt); if (up && p.air) p.position.y += 0.6; this.hero.body.add(p); } else scene.add(p); } }
    this.x = 0; this.camX = 0; this.n = 0; this.right = 0;
    (this[`plot_${game}`] ?? { gates }[game] ?? PLOTS[game] ?? SHOWS[game])?.call(this); if (this.raw) this.coarsen();
  }
  /** Дерево, камінь і дошки отримують фактуру. Герої, улюбленці й усе живе лишаються гладенькими. */
  coarsen(o = this.scene) { for (const x of o.children) { if (x.tick || x.pose) continue; if (x.material === MAT.solid) x.material = x.geometry.userData.wood ? MAT.wood : MAT.rough; this.coarsen(x); } }
  /** Світ для школи: ті самі герої, перешкоди й світло, а довкілля замінює готова картина з Blender. */
  static theme(bg, paint) {
    const th = (THEMES[bg] ?? LANDS[bg] ?? THEMES.my)(); if (!paint) return th;
    const near = th.scatter.filter(([, d, z0, z1, , , m]) => Math.max(z0, z1) > -4 && m !== 'far').slice(0, 5).map(([g, d, , , a, b, m, o]) => [g, d * 0.45, -2.6, -1.5, a, b, m, o]).filter(([g]) => { g.boundingBox ?? g.computeBoundingBox(); return g.boundingBox.max.y < 1.1; });
    return { ...th, own: true, paint, hills: 0, far: null, clouds: null, beams: 0, rays: null, stars: null, planets: null, arch: null, critters: [th.critters[0], 0], scatter: near, air: [th.air[0], th.air[1], Math.round(th.air[2] * 0.6)] };
  }
  /** Картина лежить так само, як фон сторінки під нею, і ледь помітно зсувається за камерою: з’являється глибина. */
  canvas(url) {
    const m = new T.ShaderMaterial({ depthWrite: false, depthTest: false, fog: false, uniforms: { time: clockU, t: { value: null }, k: { value: new T.Vector2(1, 1) }, o: { value: new T.Vector2() } }, vertexShader: 'uniform vec2 k,o;varying vec2 u;void main(){u=vec2(.5+(uv.x-.5)*k.x+o.x,uv.y*k.y+o.y);gl_Position=vec4(position.xy,.9999,1.);}', fragmentShader: `uniform sampler2D t;uniform float time;varying vec2 u;${NOISE}void main(){vec2 q=u;vec3 c;${(!this.low && FLOW[this.bg]) || 'c=texture2D(t,q).rgb;'}gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
    const x = this.back = new T.Mesh(new T.PlaneGeometry(2, 2), m); x.frustumCulled = false; x.renderOrder = -10; x.visible = false; this.scene.add(x);
    const im = new Image(); im.src = url; this.painted = im.decode().then(() => { if (this.gone) return; const t = new T.CanvasTexture(im); t.colorSpace = T.SRGBColorSpace; m.uniforms.t.value = t; this.backAt = im.naturalWidth / im.naturalHeight; x.visible = true; }).catch(() => { this.th.paint = null; });
  }
  /** Небо малює відеокарта: перехід кольорів, сонце з ореолом і тоненькі хмаринки, що пливуть. */
  sky(th) {
    const c = (x) => ({ value: new T.Color(x) }), m = new T.ShaderMaterial({ depthWrite: false, depthTest: false, fog: false, uniforms: { time: clockU, a: c(th.sky[0]), b: c(th.sky[1]), c: c(th.sky[2]), g: c(th.sun[0]), ar: { value: 1.7 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.9999,1.);}',
      fragmentShader: `uniform vec3 a,b,c,g;uniform float time,ar;varying vec2 u;${NOISE}
        float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+7.)*.17;}
        void main(){float y=1.-u.y;vec3 k=mix(a,b,smoothstep(0.,.36,y));k=mix(k,c,smoothstep(.34,.64,y));
          vec2 q=(u-vec2(.16,.86))*vec2(ar,1.);float d=length(q);
          ${th.rays ? 'k+=vec3(.5,.8,.8)*.35*exp(-d*2.2);' : th.stars ? 'float n=fb(u*vec2(ar,1.)*2.2+vec2(time*.008,0.));k=mix(k,vec3(.62,.3,.86),smoothstep(.45,.85,n)*.55*smoothstep(.75,.2,y));k=mix(k,vec3(.2,.55,.9),smoothstep(.5,.9,fb(u*vec2(ar,1.)*2.9+9.))*.3*smoothstep(.7,.1,y));' : `k+=g*(.55*exp(-d*3.2)+.9*smoothstep(.062,.05,d));float n=fb(vec2(u.x*ar*2.1+time*.012,u.y*6.5));k=mix(k,vec3(1.),smoothstep(.52,.86,n)*.5*smoothstep(.62,.2,y));`}
          gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}` });
    const x = this.dome = new T.Mesh(new T.PlaneGeometry(2, 2), m); x.frustumCulled = false; x.renderOrder = -10; this.scene.add(x);
  }
  height(x, z) { const h = this.th.hills; const b = clamp((-z - 5.5) / 14), f = ease(b); return f * h * (0.55 + 0.45 * Math.sin(x * 0.17 + z * 0.09) + 0.3 * Math.sin(x * 0.41 + 2)) + (Math.sin(x * 0.5) * Math.cos(z * 0.6)) * 0.05 * clamp((Math.abs(z - 0.1) - 2.4) / 2); }
  land(th, race) {
    const w = this.X1 - this.X0 + 40, g = new T.PlaneGeometry(w, 48, Math.round(w / 1.3), 34); g.rotateX(-Math.PI / 2); g.translate((this.X0 + this.X1) / 2, 0, -15);
    const p = g.attributes.position; if (!th.own) for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    // Під власним фоном лишається вузька смужка землі, а малюнок видно повністю.
    if (th.own) for (let i = 0; i < p.count; i++) p.setZ(i, lerp(-5, 9, (p.getZ(i) + 39) / 48));
    // Для розкопок передній край землі зрізано: далі видно, що під нею.
    if (this.game === 'dig') for (let i = 0; i < p.count; i++) if (p.getZ(i) > -0.55) { p.setZ(i, -0.55); p.setY(i, 0); }
    g.computeVertexNormals(); this.ground = new T.Mesh(g, th.own && this.game === 'none' ? new T.ShadowMaterial({ opacity: 0.3 }) : groundMaterial(th, race, this.tex)); this.ground.receiveShadow = true; this.scene.add(this.ground);
  }
  /** Розсипає рослини шматками по 36 кроків: камера малює лише ті, що видно. */
  plant(th, R, race) {
    const list = th.scatter.map(([g, ...r]) => [shade(g), ...r]), spots = []; if (th.grass) list.push([this.tuft(th.grass), this.low ? 26 : 74, -6.5, 2.9, 0.7, 1.5, 'grass', { avoid: 1 }]);
    const edge = race ? 2.7 : 1.25, C = 36;
    for (const [geo, dens, z0, z1, s0, s1, m = 'solid', o = {}] of list) {
      const far = z0 < -13, d = dens * (far ? 1.7 : 1) * (this.low && far ? 0.6 : 1), n = Math.max(1, Math.round(((this.X1 - this.X0) / 10) * d)), bins = new Map();
      for (let i = 0; i < n; i++) {
        const x = lerp(this.X0, this.X1, (i + (o.even ? 0.5 : R())) / n); let z = R(Math.min(z0, z1), Math.max(z0, z1));
        if (z > -2 && z1 > 0) z = o.avoid && z < edge + 0.4 ? (z < 0.1 ? -edge - 0.35 - R(0, 2) : edge + 0.3 + R(0, 1)) : Math.max(z, race ? 2.75 : z); else if (race && z > -3.2) z = -3.2 - R(0, 1.4);
        // Нижній край кадру проходить одразу перед стежкою: квітка перед ним визирала б самою верхівкою.
        if (m !== 'grass' && !o.lift && z > 0.6) z = race ? -3.2 - R(0, 1.4) : -edge - 0.35 - R(0, 2.4);
        // Де стоїть сцена, там нічого не росте.
        if (this.game === 'band' && Math.abs(x) < 7.4 && z < -0.3 && z > -4.6) z = z > -1.4 ? 1.5 + R(0, 0.9) : -4.8 - R(0, 1.6);
        if ((this.game === 'cake' || this.game === 'art') && Math.abs(x) < 4.2 && z < 0.6 && z > -2.6) z = -2.8 - R(0, 1.6);
        if (this.game === 'dig' && z > -1.1) z = -1.2 - R(0, 2.6);
        if (this.game === 'gates' && m !== 'grass' && !far && z > -2.3) z = -2.4 - R(0, 0.6);
        // У річці під мостом теж.
        if (this.game === 'bridge' && Array.from({ length: this.total }, (_, k) => Math.abs(x - k * STRIDE.bridge - 4.3)).some((d) => d < 2)) { R(); R(); continue; }
        const s = R(s0, s1); e3.position.set(x, this.height(x, z) + (o.lift ?? 0) * s - 0.02, z); e3.rotation.set(0, o.yaw === undefined ? R(0, TAU) : R(-o.yaw, o.yaw), 0); if (z1 > 0 && o.yaw === undefined) e3.rotation.y = R(-0.6, 0.6); e3.scale.setScalar(s); e3.updateMatrix();
        if (!far && m !== 'grass' && !o.lift) { geo.boundingBox ?? geo.computeBoundingBox(); const b = geo.boundingBox; spots.push([x, this.height(x, z), z, s * Math.max(0.12, Math.min(1.25, (b.max.x - b.min.x) * 0.55))]); }
        const k = Math.floor(x / C); bins.set(k, [...(bins.get(k) ?? []), e3.matrix.clone()]);
      }
      for (const mats of bins.values()) { const im = new T.InstancedMesh(geo, MAT[(this.raw && { solid: 'rough', wind: 'leafy' }[m]) || m], mats.length); mats.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = m !== 'grass' && !far; im.receiveShadow = !far; im.computeBoundingSphere(); this.scene.add(im); }
    }
    this.stain(spots);
  }
  /** М’які тіні просто під предметами: вони саджають їх на землю навіть там, де справжніх тіней немає. */
  stain(spots) {
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { k: { value: this.th.stars ? 0.42 : 0.3 }, c: { value: new T.Color(this.th.ground[0]).multiplyScalar(0.25) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float k;varying vec2 u;void main(){float a=1.-length(u);gl_FragColor=vec4(c,k*smoothstep(0.,.85,a));}' });
    const im = this.stains = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m, spots.length + 1); im.frustumCulled = false; im.renderOrder = 1;
    spots.forEach(([x, y, z, r], i) => { e3.position.set(x, y + 0.03, z + 0.04); e3.rotation.set(clamp((this.height(x, z + 0.5) - y) * -1.6, -0.6, 0.6), 0, 0); e3.scale.set(r * 1.25, 1, r); e3.updateMatrix(); im.setMatrixAt(i, e3.matrix); });
    this.scene.add(im);
  }
  tuft(cols) { return weld([-0.13, 0, 0.13].map((x, i) => { const b = new T.PlaneGeometry(0.075, 0.32, 1, 2).translate(0, 0.16, 0), p = b.attributes.position, nn = b.attributes.normal; for (let k = 0; k < p.count; k++) { p.setX(k, p.getX(k) * (1 - p.getY(k) / 0.34)); nn.setXYZ(k, 0, 1, 0); } return put(b, cols[i % cols.length], [x, 0, (i - 1) * 0.06], 1, [0, 0, (1 - i) * 0.35]); })); }
  backdrop(th, R) {
    const f = this.far;
    if (th.far) th.far.forEach((c, k) => { const g = new T.PlaneGeometry(200, 1, 160, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) > 0 ? 6.5 + k * 3.2 + Math.sin(x * 0.12 + k * 2) * 2 + Math.sin(x * 0.29 + k) * 1.1 + (th.desk ? 0 : Math.sin(x * 0.9) * 0.18) : -4); } const top = new T.Color(c), low = new T.Color(c).lerp(new T.Color(th.sky[2]), 0.72), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) (p.getY(i) > 0 ? top : low).toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false })); f.add(at(m, 0, -2, -42 - k * 5)); });
    if (th.beams && !this.low) this.beams = [0, 1, 2, 3].map((i) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { time: clockU, c: { value: new T.Color(th.sun[0]) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time;uniform vec3 c;varying vec2 u;void main(){float a=smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x)*smoothstep(0.,.75,u.y)*smoothstep(1.,.9,u.y);gl_FragColor=vec4(c,a*${th.beams.toFixed(2)}*(.65+.35*sin(time*.4+${i}.*2.1)));}` })); m.scale.set(1.8 + (i % 2) * 1.6, 19, 1); m.rotation.z = 0.52; f.add(at(m, -13 + i * 5.2, 6.4, -7 - i * 2.4)); return m; });
    if (th.clouds) { const cl = new T.Color(th.clouds); this.clouds = [0, 1, 2, 3, 4, 5].map((i) => { const m = mesh(shade(MODELS.cloud(`#${cl.getHexString()}`), 0.95, '#8fa8ff', '#ffffff'), new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }), false); m.scale.setScalar(R(1.5, 3)); at(m, (i / 6) * 60 - 30, R(9, 15), R(-36, -26)); f.add(m); return m; }); }
    if (th.arch) ['#ff5d73', '#ff9f43', '#ffd84a', '#4cc38a', '#4aa8ff', '#9b7bf0'].forEach((c, i) => { const m = new T.Mesh(ring(0.028, Math.PI, 60), new T.MeshBasicMaterial({ color: c, fog: false })); m.scale.setScalar(15.5 - i * 0.85); f.add(at(m, 0, -1, -36)); });
    if (th.planets) for (const [geo, x, y, z, s] of th.planets) { const m = mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, fog: false, roughness: 0.8 }), false); m.scale.setScalar(s); f.add(at(m, x, y, z)); }
    if (th.stars) { const n = 340, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = R(-60, 60); a[i * 3 + 1] = R(2, 40); a[i * 3 + 2] = -60; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: clockU, px: { value: 1 } }, vertexShader: 'uniform float time,px;varying float a;void main(){float s=fract(position.x*7.3);a=.45+.55*sin(time*(1.+s*2.)+s*40.);vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.12+.3*s*s)/-m.z*2.2;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(1.,.97,.88,smoothstep(1.,.2,r)*a);}' }); this.starry = new T.Points(g, m); f.add(this.starry); }
    if (th.rays) this.rays = [0, 1, 2, 3, 4].map((i) => { const g = new T.PlaneGeometry(1, 1, 1, 8), m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { time: clockU }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time;varying vec2 u;void main(){float a=smoothstep(0.,.4,u.x)*smoothstep(1.,.6,u.x)*smoothstep(0.,1.,u.y)*(.6+.4*sin(time*.7+${i}.*1.7));gl_FragColor=vec4(.75,1.,1.,a*.2);}` })); m.scale.set(2.4 + (i % 3), 22, 1); m.rotation.z = -0.35; f.add(at(m, -13 + i * 6.4, 8, -9 - i * 2)); return m; });
  }
  // ── Іскри: спільний запас зірочок і клубочків пилу ──
  sparks() {
    this.pool = [[weld(put(star(1, 0.3), '#ffffff')), '#ffd84a'], [put(sph(8, 6), '#ffffff'), '#ffffff']].map(([g, c]) => { const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.6, emissive: c, emissiveIntensity: 0.35 }), 90); m.frustumCulled = false; m.bits = []; e3.scale.setScalar(0); e3.updateMatrix(); for (let i = 0; i < 90; i++) { m.setMatrixAt(i, e3.matrix); m.setColorAt(i, new T.Color(c)); } this.scene.add(m); return m; });
  }
  burst(x, y, z, { n = 14, colors = ['#ffd84a', '#ff7eb0', '#7fd0ff', '#ffffff', '#8be08f'], up = 4, wide = 3, size = 0.16, life = 0.9, dust = false } = {}) {
    const p = this.pool[dust ? 1 : 0];
    for (let i = 0; i < n; i++) { if (p.bits.length >= 90) p.bits.shift(); const a = Math.random() * TAU, s = Math.random(); p.bits.push({ p: new T.Vector3(x, y, z), v: new T.Vector3(Math.cos(a) * wide * s, up * (0.4 + Math.random() * 0.8), Math.sin(a) * wide * s * 0.6), r: Math.random() * 9, s: size * (0.6 + Math.random() * 0.8), t: 0, life: life * (0.7 + Math.random() * 0.6), c: new T.Color(colors[i % colors.length]), g: dust ? 1.5 : 9 }); }
  }
  dust(x, z = 0.1) { this.burst(x, 0.12, z, { dust: true, n: 7, colors: ['#ffffff', this.th.ground[2]], up: 0.9, wide: 1.4, size: 0.17, life: 0.55 }); }
  drawSparks(dt) {
    for (const m of this.pool) {
      m.bits = m.bits.filter((b) => (b.t += dt) < b.life);
      for (let i = 0; i < 90; i++) { const b = m.bits[i]; if (!b) { e3.scale.setScalar(0); } else { b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); e3.position.copy(b.p); e3.rotation.set(0, 0, b.r + b.t * 4); e3.scale.setScalar(b.s * Math.sin(Math.PI * Math.min(1, 0.25 + (b.t / b.life) * 0.75))); m.setColorAt(i, b.c); } e3.updateMatrix(); m.setMatrixAt(i, e3.matrix); }
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    }
  }
  /** Рух упродовж s секунд. Обіцянка справджується, коли він завершився. */
  run(s, fn) { return new Promise((done) => { this.tweens.push({ t: 0, s, fn, done }); }); }
  /** Черга подій: якщо дитина відповідає швидше, ніж іде сцена, сцена прискорюється. */
  act(fn) { this.busy++; this.chain = this.chain.then(fn).catch((e) => console.error(e)).finally(() => { this.busy--; }); return this.chain; }
  pose(n) { this.hero?.pose(n); }
  face(k) { if (this.hero && !this.riding) this.turn = k; }

  resize(w, h, band) {
    const c = this.cam, V = (h / Math.max(90, band)) * (this.need?.(w, band) ?? 2.5); this.W = (V / 2) * (w / h); this.dist = V / 2 / Math.tan((FOV * Math.PI) / 360);
    this.V = V; c.aspect = w / h; c.far = this.dist + 120; c.updateProjectionMatrix(); this.px = h / Math.tan((FOV * Math.PI) / 360) / 2;
    if (this.scene.fog) { const k = this.th.fog ?? 1; this.scene.fog.near = this.dist + 8 * k; this.scene.fog.far = this.dist + 62 * k; }
    const s = this.sun.shadow; if (this.sun.castShadow) { const r = Math.min(16, this.W + 4); Object.assign(s.camera, { left: -r, right: r, top: 11, bottom: -8, near: 1, far: 60 }); s.camera.updateProjectionMatrix(); }
    this.layout?.(); this.camX = this.aim();
  }
  /** Улюбленець біжить слідом: ступає точно туди, де щойно був герой, тож перестрибує те саме. */
  heel(dt) {
    const p = this.pal, h = this.hero.position; if (this.riding) { p.tick(dt); return; }
    const last = this.trail.at(-1), run = last ? h.x - last.x : 0, fast = Math.abs(run) / Math.max(dt, 0.001);
    if (!last || Math.abs(run) > 0.02 || Math.abs(h.y - last.y) > 0.02) { if (last && Math.abs(run) > 3) this.trail = []; this.trail.push(h.clone()); if (this.trail.length > 160) this.trail.shift(); }
    const near = this.over ? 0.7 : this.game === 'show' ? Math.min(1.15, this.W * 0.62) : Math.min(0.92, this.W * 0.42), side = ['none', 'show', 'boss'].includes(this.game) ? 1 : -1, x = h.x + side * near; let y = this.floor ?? 0;
    for (let i = this.trail.length - 1; i > 0; i--) { const a = this.trail[i - 1], b = this.trail[i]; if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) { y = lerp(a.y, b.y, (x - a.x) / (b.x - a.x)); break; } }
    const air = p.air, q = p.position, first = !this.gap, e = first ? 1 : 1 - Math.exp(-dt * (air ? 5 : 16)); this.gap = 1;
    q.x = lerp(q.x, x, e); q.y = lerp(q.y, y + air, first ? 1 : 1 - Math.exp(-dt * (air ? 5 : 40))); q.z = lerp(q.z, h.z + (this.over ? 0.85 : 0.55), e);
    p.rotation.y = lerp(p.rotation.y, fast > 0.4 ? 1.2 * Math.sign(run) : 0.35, 1 - Math.exp(-dt * 9)); p.tick(dt, fast / 2);
  }
  aim() { return this.moving ? this.x + this.W * ({ garden: 0.12, train: -0.16, climb: 0.3, gates: 0 }[this.game] ?? 0.36) : 0; }
  tick(dt) {
    dt = Math.min(dt, 0.07); this.t += dt; clockU.value += dt;
    const k = (this.busy > (this.game === 'gates' ? 2 : 1) ? 2.2 : 1) * (this.streak > 2 ? 1.25 : 1), end = [];
    this.tweens = this.tweens.filter((w) => { w.t += dt * k; const p = clamp(w.t / w.s); w.fn(p, dt * k); if (p >= 1) { end.push(w.done); return false; } return true; });
    end.forEach((f) => f());
    if (this.hero) { this.hero.tick(dt * k); if (!this.riding && this.turn !== undefined) this.hero.rotation.y = lerp(this.hero.rotation.y, this.turn, 1 - Math.exp(-dt * 12)); }
    this.step?.(dt); if (this.pal) this.heel(dt * k); if (this.hero) this.feel(dt);
    const cx = this.camX = lerp(this.camX, this.aim(), 1 - Math.exp(-dt * 5)), c = this.cam, tilt = 0.11, cy = this.V / 2 - FEET;
    this.zoom = lerp(this.zoom, this.zoomTo, 1 - Math.exp(-dt * 3.2)); this.quake *= Math.exp(-dt * 6);
    const f = this.fly = Math.max(0, this.fly - dt / 1.9), e = ease(f), d = this.dist * this.zoom * (1 + e * 0.5), low = (1 - this.zoom) * (cy - 1.05), sx = Math.sin(this.t * 47) * this.quake, sy = Math.sin(this.t * 61) * this.quake;
    const hy = this.moving && this.hero ? Math.max(0, this.hero.position.y - (this.floor ?? 0)) : 0; this.hop = lerp(this.hop ?? 0, hy * 0.16, 1 - Math.exp(-dt * 7));
    const fx = cx + e * this.W * 1.5 + (this.zoom < 1 ? (this.eye ?? 0) * (1 - this.zoom) : 0), rise = this.rise = lerp(this.rise, this.floor ?? 0, 1 - Math.exp(-dt * 4)), fy = cy - low + e * this.V * 0.35 + rise + this.hop;
    if (this.hero) heroU.value.copy(this.hero.position); else heroU.value.z = 99;
    if (this.back?.visible) { const a = c.aspect / this.backAt, z = this.L ? 1.13 : 1.045, u = this.back.material.uniforms, X = Math.min(1, a) / z, Y = Math.min(1, 1 / a) / z; u.k.value.set(X, Y); const free = (1 - X) / 2; u.o.value.set(clamp(((cx / Math.max(1, this.L)) - 0.5) * 2 * free, -free, free), clamp(rise * 0.012, 0, 1 - Y)); }
    c.position.set(fx + (this.slot ? 0 : Math.sin(this.t * 0.22) * 0.12) + sx, fy + Math.sin(tilt + e * 0.16) * d + sy, Math.cos(tilt + e * 0.16) * d); c.lookAt(fx + sx * 0.5, fy + sy * 0.5, 0);
    if (this.dome) this.dome.material.uniforms.ar.value = c.aspect;
    if (this.stains && this.hero) { const i = this.stains.count - 1, fl = this.groundY ?? this.floor ?? 0, y = this.hero.position.y - fl; e3.position.set(this.hero.position.x, fl + 0.035, this.hero.position.z + 0.04); e3.rotation.set(0, 0, 0); const r = (this.riding ? 1.15 : 0.62) * Math.max(0.35, 1 - y * 0.35); e3.scale.set(r, 1, r * 0.62); e3.updateMatrix(); this.stains.setMatrixAt(i, e3.matrix); this.stains.instanceMatrix.needsUpdate = true; }
    this.shine(cx, 1 + rise, -1); this.far.position.y = rise * (this.farK ?? 0.86); this.air.position.y = rise; this.flock.position.y = rise;
    this.far.position.x = cx * 0.86; this.air.material.uniforms.cx.value = cx; this.air.material.uniforms.px.value = this.px; if (this.starry) this.starry.material.uniforms.px.value = this.px;
    this.clouds?.forEach((m, i) => { m.position.x += dt * (0.18 + i * 0.03); if (m.position.x > 32) m.position.x = -32; });
    for (const p of this.pets) p.tick(this.t, cx);
    this.drawSparks(dt);
  }

  /** Сонце їде за камерою кроками в одну точку тіні, тож краї тіней не тремтять. */
  shine(x, y, z) {
    const s = this.sun, D = (this.sunAt ??= (() => { const d = new T.Vector3(-8.2, 11.4, 8.6), r = new T.Vector3(0, 1, 0).cross(d).normalize(), u = d.clone().cross(r).normalize(); return { d, r, u }; })()), p = v3.set(x, y, z), cam = s.shadow.camera, a = (cam.right - cam.left) / s.shadow.mapSize.x, b = (cam.top - cam.bottom) / s.shadow.mapSize.y;
    const i = p.dot(D.r), j = p.dot(D.u); p.addScaledVector(D.r, Math.round(i / a) * a - i).addScaledVector(D.u, Math.round(j / b) * b - j); s.target.position.copy(p); s.position.copy(p).add(D.d);
  }

  // ── Відповідь і фінал ──
  answer(ok, right) { const n = this.n++; if (ok) { this.right++; this.pal?.joy(); } this.streak = ok ? this.streak + 1 : 0; if (!ok) this.quake = 0.09; else if (this.streak > 2) { this.zoomTo = 0.9; this.ring(this.hero?.position.x ?? 0, 0.9 + (this.floor ?? 0), 0.3); } return this.act(async () => { await (this.play ? this.play(ok, n, right) : this.nod(ok)); if (!this.over) this.zoomTo = 1; }); }
  /** Звуки ходи й приземлення та сяйво серії: рахуємо за тим, як герой насправді рухається. */
  feel(dt) {
    const p = this.hero.position, a = this.was ??= p.clone(), way = Math.hypot(p.x - a.x, p.z - a.z), vy = (p.y - a.y) / Math.max(dt, 0.001), soft = !this.riding && this.hero.visible;
    if (soft && way < 1.2) { if (Math.abs(vy) < 0.4) this.walked = (this.walked ?? 0) + way; if (this.walked > 0.82) { this.walked = 0; this.cues('step', this.bg); } if ((this.fall ?? 0) < -2 && vy > -0.4) this.cues('land', this.bg); }
    this.fall = vy; a.copy(p);
    const hot = this.streak > 2 && !this.over && this.hero.visible;
    if (hot && !this.aura) { this.aura = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: clockU, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float time,k;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x),w=.75+.25*sin(a*7.+time*3.);gl_FragColor=vec4(1.,.72,.2,k*w*(smoothstep(1.,.45,r)*.55+.6*smoothstep(.09,0.,abs(r-.72))));}' })); this.aura.renderOrder = 2; this.scene.add(this.aura); }
    if (!this.aura) return;
    const k = this.aura.material.uniforms.k; k.value = lerp(k.value, hot ? 1 : 0, 1 - Math.exp(-dt * 6)); this.aura.visible = k.value > 0.02; this.aura.scale.setScalar(1.25 + Math.sin(this.t * 5) * 0.07); at(this.aura, p.x, (this.groundY ?? this.floor ?? 0) + 0.05, p.z);
    if (hot && way > 0.02 && (this.glint = (this.glint ?? 0) + dt) > 0.07) { this.glint = 0; this.burst(p.x, p.y + 0.35 + Math.random() * 0.8, p.z - 0.15, { n: 1, colors: [['#ffd84a', '#ff9f43', '#fff3a8'][Math.floor(Math.random() * 3)]], wide: 0.5, up: 0.8, size: 0.17, life: 0.6 }); }
  }
  /** Кільце-спалах: серія відповідей, удар, перемога. */
  ring(x, y, z, color = '#fff3b0', size = 2.6) {
    const m = new T.Mesh(ring(0.09, TAU, 40), new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.scale.setScalar(0.01); this.scene.add(at(m, x, y, z));
    this.run(0.6, (p) => { const k = 1 - (1 - p) ** 3; m.scale.set(size * k, size * k, size * 0.5 * (1 - p) + 0.01); m.material.opacity = (1 - p) * 0.9; }).then(() => { this.scene.remove(m); m.material.dispose(); });
  }
  /** Відновлює розпочату вправу без анімації. */
  restore(list) { for (const ok of list) { this.skip?.(ok, this.n); this.n++; if (ok) this.right++; } this.camX = this.aim(); this.rise = this.floor ?? 0; }
  finish() { if (this.over) return this.chain; this.over = true; return this.act(async () => { await this.end?.(); this.pose('cheer'); this.pal?.joy(); this.face(0.3); this.eye = 0; this.zoomTo = this.close ?? (this.hero ? 0.74 : 0.92); this.ring(this.hero?.position.x ?? this.camX, 1 + (this.floor ?? 0), 0.4, '#ffffff', 4); this.party(); }); }
  party() { const go = (i) => { if (i > 7 || this.gone) return; this.burst(this.camX + (Math.random() * 2 - 1) * this.W * 0.8, 1.2 + (this.floor ?? 0) + Math.random() * Math.min(4.5, this.V * 0.5), -0.6, { n: 16, wide: 3.4, up: 3.4, size: 0.2, life: 1.3 }); this.run(0.38, () => {}).then(() => go(i + 1)); }; go(0); }
  async nod(ok) { if (!this.hero) { this.burst(0, 1, 0); return; } this.pose(ok ? 'cheer' : 'wave'); if (ok) this.pal?.joy(); if (ok) this.burst(this.hero.position.x, 1.8, 0.2); await this.run(1.2, () => {}); this.pose('idle'); }

  /** «Мій герой»: стоїть посередині, повертається й махає. */
  plot_show() {
    this.layout = () => this.hero?.position.set(0, 0, 0.3); this.turn = undefined; let next = 1.2; this.pose('cheer');
    this.step = (dt) => { if (!this.hero) return; this.hero.rotation.y = Math.sin(this.t * 0.7) * 0.75; next -= dt; if (next < 0) { const p = ['wave', 'idle', 'cheer', 'idle'][Math.floor(this.t / 2.2) % 4]; this.pose(p); next = 2.2; } };
  }
  plot_none() { this.layout = () => { if (this.hero) this.hero.position.set(-this.W * 0.55, 0, 0.25); }; }

  // ── Пригода: біжить, перестрибує, збирає монети ──
  plot_quest() {
    const th = this.th, h = this.hero; this.items = [];
    const im = this.coins = new T.InstancedMesh(COIN(), MAT.spin, this.total * 5); im.castShadow = true; im.frustumCulled = false; this.coin = [];
    for (let k = 0; k < this.total; k++) {
      this.items.push(at(mesh(th.obstacle[k % 3], MAT.solid), k * STEP + 3.6, 0, 0.15)); this.items[k].rotation.y = k % 3 === 2 ? 0.2 : 0;
      for (let i = 0; i < 5; i++) { const u = i / 4, p = new T.Vector3(k * STEP + 2.1 + u * 3, 0.95 + Math.sin(u * Math.PI) * 1.05, 0.15); this.coin.push({ p, live: true }); e3.position.copy(p); e3.rotation.set(0, 0, 0); e3.scale.setScalar(1); e3.updateMatrix(); im.setMatrixAt(k * 5 + i, e3.matrix); }
    }
    const X = this.L, goal = mesh(weld(shade(move(weld(blueprint(th.build)), [4.4, 0, -2.4], 1.05), 0.8), [-0.9, 0.9].map((z) => [put(cyl(1, 1, 12), '#ffffff', [1.1, 1.05, z], [0.07, 2.1, 0.07]), put(sph(12, 8), '#ffd84a', [1.1, 2.15, z], 0.13)]), put(box(0.08, 0.5, 1.9, 0.03), '#ff5d73', [1.1, 1.85, 0]), put(star(0.26, 0.12), '#ffd84a', [1.02, 1.85, 0], 1, [0, -1.57, 0]), put(box(0.7, 0.42, 0.5, 0.07), '#a8652f', [2.6, 0.21, 0.4]), put(cyl(1, 1, 16), '#c98042', [2.6, 0.42, 0.4], [0.25, 0.7, 0.25], [0, 0, 1.57]), put(box(0.14, 0.18, 0.08, 0.02), '#ffd84a', [2.6, 0.38, 0.67])));
    this.scene.add(im, ...this.items, at(goal, X, 0, 0));
    if (h) h.position.set(0, 0, 0.15);
    const hide = (i) => { const c = this.coin[i]; if (!c?.live) return false; c.live = false; e3.position.copy(c.p); e3.scale.setScalar(0); e3.updateMatrix(); im.setMatrixAt(i, e3.matrix); im.instanceMatrix.needsUpdate = true; return true; };
    const go = async (a, b, sec, y = () => 0, k = -1, path = (p) => p) => { let puff = 0; await this.run(sec, (p, dt) => { this.x = lerp(a, b, path(p)); h.position.set(this.x, y(p), 0.15); if (this.riding) h.speed = 6; if (!y(p) && (puff += dt) > 0.13) { puff = 0; this.dust(this.x - 0.3); } if (k >= 0) for (let i = 0; i < 5; i++) if (this.coin[k * 5 + i].p.x < this.x + 0.35 && hide(k * 5 + i)) { const c = this.coin[k * 5 + i].p; this.burst(c.x, c.y, 0.3, { n: 5, colors: ['#ffd84a', '#fff3a8'], up: 2, wide: 1.6, size: 0.12, life: 0.5 }); this.cues('coin'); } }); };
    const rest = () => { if (this.riding) h.speed = 0; this.pose('idle'); this.face(0.4); };
    this.skip = (ok, n) => { this.x = (n + 1) * STEP; h?.position.set(this.x, 0, 0.15); if (ok) for (let i = 0; i < 5; i++) hide(n * 5 + i); };
    this.play = async (ok, n) => {
      const a = n * STEP; if (!h) { this.x = a + STEP; return; }
      this.face(this.side); this.pose('run');
      if (ok) { await go(a, a + 1.95, 0.56, undefined, n, START); this.pose('crouch'); await go(a + 1.95, a + 2.3, 0.1, undefined, n); this.pose('jump'); this.cues('jump'); this.dust(this.x); await go(a + 2.3, a + 4.95, 0.62, ARC(1.4), n); this.dust(this.x); this.pose('run'); await go(a + 4.95, a + STEP, 0.62, undefined, n, STOP); this.pose('cheer'); this.face(0.4); if (this.riding) h.speed = 0; await this.run(0.45, () => {}); } else {
        const ob = this.items[n]; await go(a, a + 2.75, 0.62, undefined, -1, START); this.pose('fall'); this.quake = 0.16; this.cues('bump'); this.burst(a + 3.2, 0.9, 0.4, { n: 8, colors: ['#ffffff', '#ffd84a'], wide: 2, up: 2.6, size: 0.14, life: 0.6 });
        await this.run(0.42, (p) => { ob.rotation.z = Math.sin(p * 18) * 0.16 * (1 - p); h.position.y = 4 * p * (1 - p) * 0.3; this.x = a + 2.75 - p * 0.35; h.position.x = this.x; }); if (this.riding) h.speed = 0;
        this.pose('dizzy'); this.face(0.5); let s = 0; await this.run(0.95, (p, dt) => { if ((s += dt) > 0.16) { s = 0; const q = p * 14; this.burst(this.x + Math.cos(q) * 0.42, 1.55, 0.15 + Math.sin(q) * 0.3, { n: 1, wide: 0.1, up: 0.5, size: 0.13, life: 0.5 }); } });
        this.pose('run'); this.face(this.side); await go(a + 2.4, a + 2.9, 0.16, undefined, -1, START); this.pose('jump'); await go(a + 2.9, a + 4.6, 0.46, ARC(1.15)); this.dust(this.x); this.pose('run'); await go(a + 4.6, a + STEP, 0.68, undefined, -1, STOP);
      }
      rest();
    };
    this.end = async () => { if (!h) return; this.face(this.side); this.pose('run'); await go(this.x, X + 1.9, 0.85, undefined, -1, STOP); if (this.riding) h.speed = 0; this.cues('win'); };
  }

  // ── Перегони: двоє суперників їдуть рівно, гравець — від своїх відповідей ──
  plot_race() {
    const h = this.hero, kinds = KIND_NAMES.filter((k) => k !== h.hero?.kind), me = Math.floor(Math.random() * 3);
    const riv = [['#2f7de1', -1.45, 0.8], ['#38b27a', 0.92, 0.62]].map(([c, z, rate], i) => { const r = makeRide('kart', c, makeHero({ kind: kinds[(me + i * 4 + 2) % kinds.length] })); r.z = z; r.rate = rate; r.p = 0; r.position.set(i ? -0.7 : 0.5, 0, z); r.rotation.y = this.side; this.scene.add(r); return r; });
    this.P = 0; const X = this.L + 2.6, line = [];
    for (let i = 0; i < 20; i++) line.push(put(box(0.3, 0.02, 0.24, 0.005), (i + Math.floor(i / 10)) % 2 ? '#1b2140' : '#ffffff', [Math.floor(i / 10) * 0.3, 0.02, -2.6 + (i % 10) * 0.48]));
    this.scene.add(at(mesh(weld(line, [-2.75, 2.2].map((z) => put(cyl(1, 1, 12), '#ffffff', [0.15, 1.5, z], [0.08, 3, 0.08])), put(box(0.1, 0.55, 4.95, 0.03), '#1b2140', [0.15, 2.75, -0.28]), Array.from({ length: 18 }, (_, i) => put(box(0.12, 0.17, 0.2, 0.005), '#ffffff', [0.14, 2.66 + (i % 2) * 0.18, -2.6 + i * 0.27]))), MAT.solid), X, 0, 0));
    h.position.set(0, 0, -0.28); h.rotation.y = this.side; this.layout = () => {};
    const tellPlace = () => { const place = 1 + riv.filter((r) => r.p > this.P + 0.02).length; this.cues('place', place); return place; };
    this.skip = (ok, n) => { this.P += ok ? 1 : 0.42; riv.forEach((r, i) => { r.p = (n + 1) * r.rate; r.position.x = r.p * STEP + (i ? -0.7 : 0.5); }); this.x = this.P * STEP; h.position.x = this.x; };
    this.play = async (ok, n) => {
      const a = this.P, b = (this.P += ok ? 1 : 0.42), from = riv.map((r) => r.p); riv.forEach((r, i) => { r.p = (n + 1) * r.rate + Math.sin(n * 2.1 + i * 2) * 0.16; });
      this.cues(ok ? 'boost' : 'bump'); if (!ok) this.pose('fall'); let s = 0;
      await this.run(ok ? 1.35 : 1.6, (p, dt) => { const e = ease(p), old = this.x; this.x = lerp(a, b, e) * STEP; h.position.x = this.x; h.speed = clamp((this.x - old) / Math.max(dt, 0.001), 0, 9); if (!ok) h.rotation.y = this.side + ease(clamp(p * 1.7)) * TAU; riv.forEach((r, i) => { const o = r.position.x; r.position.x = lerp(from[i], r.p, e) * STEP + (i ? -0.7 : 0.5); r.speed = clamp((r.position.x - o) / Math.max(dt, 0.001), 0, 9); }); if ((s += dt) > 0.08) { s = 0; if (ok) this.burst(this.x - 1.1, 0.5, -0.28, { n: 2, colors: ['#ff8a1f', '#fff07a'], wide: 0.6, up: 0.9, size: 0.17, life: 0.35 }); else this.dust(this.x - 0.6, -0.28); } });
      h.rotation.y = this.side; h.speed = 0; riv.forEach((r) => { r.speed = 0; }); this.pose(ok ? 'cheer' : 'idle'); tellPlace(); await this.run(0.3, () => {}); this.pose('idle');
    };
    this.end = async () => { const place = tellPlace(), a = this.x, last = X + 3.4 - (place - 1) * 1.5, from = riv.map((r) => r.position.x), order = [...riv].sort((p, q) => q.p - p.p); let k = 0; const to = new Map(order.map((r) => { if (k === place - 1) k++; return [r, X + 3.4 - k++ * 1.5]; }));
      await this.run(1.5, (p, dt) => { const e = ease(p), old = this.x; this.x = lerp(a, last, e); h.position.x = this.x; h.speed = (this.x - old) / Math.max(dt, 0.001); riv.forEach((r, i) => { r.position.x = lerp(from[i], Math.max(from[i], to.get(r)), e); r.speed = 5; }); }); h.speed = 0; riv.forEach((r) => { r.speed = 0; r.pose('cheer'); }); this.cues('win', place); };
  }

  // ── Бос: сила зменшується від правильних відповідей, а наприкінці він стає другом ──
  plot_boss() {
    const boss = this.boss = makeBoss(this.bg), h = this.hero; this.hp = this.total; boss.rotation.y = -0.5; this.scene.add(boss);
    const plain = (c) => new T.MeshBasicMaterial({ color: c, fog: false, depthTest: false }), pill = (w, h) => { const r = h / 2, s = new T.Shape(); s.absarc(w - r, 0, r, -Math.PI / 2, Math.PI / 2); s.absarc(r, 0, r, Math.PI / 2, Math.PI * 1.5); return new T.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 12 }); }, back = new T.Mesh(pill(1.94, 0.3).translate(-0.97, 0, 0), plain('#1b2140')), bar = new T.Mesh(pill(1.78, 0.16), plain('#ff4d63')), hud = group(back, at(bar, -0.89, 0, 0.01)); back.renderOrder = 8; bar.renderOrder = 9; this.scene.add(hud);
    const ball = mesh(weld(put(star(0.34, 0.24), '#ffd84a')), MAT.shiny), bub = mesh(put(sph(16, 12), '#c9f3ff'), new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.75, roughness: 0.15 }), false); ball.visible = bub.visible = false; this.scene.add(ball, bub);
    this.layout = () => { const x = Math.min(5.4, this.W * 0.57); this.bx = x; this.hx = -x; boss.position.set(x, 0, -0.7); if (h) { h.position.set(-x, 0, 0.2); if (!this.riding) h.rotation.y = this.turn = 0.75; } hud.position.set(x, 0.17, 0.35); };
    let size = 1; const setHp = () => { bar.scale.x = Math.max(0.001, this.hp / this.total); bar.material.color.set(this.hp / this.total > 0.5 ? '#ff4d63' : this.hp / this.total > 0.25 ? '#ffb52e' : '#6fd36a'); };
    this.step = (dt) => { boss.tick(dt); boss.scale.setScalar(lerp(boss.scale.x, size, 0.08)); };
    this.skip = (ok) => { if (ok) { this.hp--; setHp(); size = 0.72 + 0.28 * (this.hp / this.total); } };
    this.play = async (ok) => {
      if (ok) {
        this.pose('throw'); this.cues('jump'); await this.run(0.2, () => {}); this.pose('cheer'); ball.visible = true;
        await this.run(0.48, (p) => { ball.position.set(lerp(this.hx + 0.4, this.bx - 0.6, p), 1.3 + Math.sin(p * Math.PI) * 1.2, 0.4); ball.rotation.z = -p * 12; if (Math.random() < 0.5) this.burst(ball.position.x, ball.position.y, 0.3, { n: 1, wide: 0.3, up: 0.4, size: 0.1, life: 0.4 }); });
        ball.visible = false; this.cues('hit'); boss.squash = 0.34; this.hp--; const a = bar.scale.x; size = 0.72 + 0.28 * (this.hp / this.total); this.burst(this.bx - 0.5, 1.5, 0.5, { n: 18, wide: 3.4, up: 4, size: 0.2 });
        await this.run(0.6, (p) => { bar.scale.x = Math.max(0.001, lerp(a, this.hp / this.total, ease(p))); boss.position.x = this.bx + Math.sin(p * Math.PI) * 0.35; hud.position.x = this.bx + Math.sin(p * 30) * 0.06 * (1 - p); }); setHp();
      } else {
        boss.mood = 'laugh'; bub.visible = true; this.cues('bump');
        await this.run(0.75, (p) => { bub.position.set(lerp(this.bx - 0.8, this.hx + 0.35, p), 1.5 + Math.sin(p * Math.PI) * 0.9, 0.5); bub.scale.setScalar(0.2 + p * 0.28 + Math.sin(p * 30) * 0.02); if (p > 0.6) this.pose('duck'); });
        bub.visible = false; this.burst(this.hx + 0.2, 1.4, 0.5, { n: 14, dust: true, colors: ['#ffffff', '#c9f3ff'], up: 1.6, wide: 2, size: 0.15, life: 0.7 }); await this.run(0.7, () => {}); boss.mood = 'idle';
      }
      this.pose('idle');
    };
    this.end = async () => { hud.visible = false; boss.mood = 'friend'; size = 0.68; this.cues('win'); this.pose('cheer'); this.step = (dt) => { boss.tick(dt); boss.scale.setScalar(lerp(boss.scale.x, size, 0.08)); boss.position.y = Math.abs(Math.sin(this.t * 6)) * 0.4; }; await this.run(0.4, () => {}); };
  }

  // ── Будівництво: шматок за відповіддю, а прапорець стоїть завжди ──
  plot_build() {
    const plan = blueprint(this.th.build), h = this.hero, g = this.site = new T.Group(), ghost = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false });
    this.parts = plan.map((p) => { const geo = weld(p), a = mesh(geo, MAT.solid), b = new T.Mesh(geo, ghost); a.visible = false; g.add(a, b); return { a, b, on: false }; });
    const crane = mesh(weld(put(box(0.24, 4.6, 0.24, 0.04), '#ffb52e', [0, 2.3, 0]), put(box(3, 0.2, 0.2, 0.04), '#ffb52e', [-0.9, 4.55, 0]), put(box(0.5, 0.4, 0.4, 0.05), '#33415f', [0.6, 4.4, 0]), put(box(0.8, 0.2, 0.8, 0.05), '#33415f', [0, 0.1, 0])), MAT.solid); this.scene.add(g, crane);
    const share = (n) => plan.slice(Math.floor((n / this.total) * plan.length), Math.floor(((n + 1) / this.total) * plan.length)).map((_, i) => Math.floor((n / this.total) * plan.length) + i);
    this.layout = () => { const x = Math.min(5.2, this.W * 0.61), k = Math.min(1.05, this.W / 4.2); g.position.set(x, 0, -1.1); g.scale.setScalar(k); crane.position.set(x + 2.35 * k, 0, -2.3); crane.scale.setScalar(k); if (h) { h.position.set(x - 2.5 * k, 0, 0.4); if (!this.riding) h.rotation.y = this.turn = 0.8; } };
    const drop = async (ids, sec = 0.62) => { for (const i of ids) { const p = this.parts[i]; if (p.on) continue; p.on = true; p.a.visible = true; await this.run(sec, (t) => { const b = bounce(t); p.a.position.y = (1 - b) * 4.2; p.a.rotation.z = (1 - t) * 0.12; }); p.b.visible = false; p.a.position.y = 0; this.cues('hit'); this.burst(g.position.x, 0.2, -0.2, { dust: true, n: 8, up: 0.8, wide: 2.6, size: 0.18, life: 0.5 }); } };
    this.skip = (ok, n) => { if (ok) for (const i of share(n)) { const p = this.parts[i]; p.on = p.a.visible = true; p.b.visible = false; } };
    // Коли пунктів більше, ніж шматків, у проміжних відповідях герой просто працює.
    this.play = async (ok, n) => {
      if (ok) { this.pose('work'); await this.run(0.3, () => {}); const ids = share(n); await drop(ids, 0.62 / Math.max(1, ids.length * 0.7)); if (!ids.length) { this.cues('hit'); this.burst(g.position.x - 1.2, 0.8, 0.2, { n: 8, wide: 1.6, up: 2.2, size: 0.13, life: 0.6 }); await this.run(0.4, () => {}); } this.pose('cheer'); this.burst(g.position.x, 2, 0.5); await this.run(0.4, () => {}); } else { const i = share(n)[0]; this.cues('bump'); if (i !== undefined) { const p = this.parts[i]; p.a.visible = true; await this.run(0.9, (t) => { p.a.position.set(-t * t * 1.6, t < 0.35 ? (0.35 - t) * 8 : Math.max(0, Math.sin((t - 0.35) * 7) * 0.5), t); p.a.rotation.z = Math.max(0, t - 0.35) * 1.5; p.a.scale.setScalar(1 - Math.max(0, t - 0.7) * 3.3 + 0.001); }); p.a.visible = false; p.a.position.set(0, 0, 0); p.a.rotation.z = 0; p.a.scale.setScalar(1); } this.pose('wave'); await this.run(0.6, () => {}); }
      this.pose('idle');
    };
    this.end = async () => { this.pose('work'); const left = this.parts.map((p, i) => (p.on ? -1 : i)).filter((i) => i >= 0); await drop(left, Math.min(0.4, 1.8 / Math.max(1, left.length))); this.cues('win'); };
  }
  dispose() { this.gone = true; this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.shared) o.geometry.dispose(); if (o.material && !Object.values(MAT).includes(o.material)) o.material.dispose(); }); this.scene.background?.dispose?.(); this.back?.material.uniforms.t.value?.dispose(); this.sun.shadow.map?.dispose(); this.env?.dispose(); }
}
