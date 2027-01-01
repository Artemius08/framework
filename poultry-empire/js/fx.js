/* Живий світ: світло, вітер, частинки, люди й тварини. Майже весь рух рахує відеокарта, тож процесор телефона вільний. */
(function () {
'use strict';
const T = THREE, { Kit, MAT, time } = Models, TAU = Math.PI * 2, _c = new T.Color(), O = new T.Object3D();
let seed = 23; const R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + R() * (b - a);
const NOISE = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`;
const U = { uT: time, uView: { value: new T.Vector2() }, uHalf: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uNight: { value: 0 }, uDusk: { value: 0 }, uCloud: { value: 1 }, uMist: { value: 0 } };
let scene, o, pools, halos, beam, people, heads, birds, birdShade, balloon, balloonShade, boat, wake, motes, splash, jet, sparks, spark = 0, rotors = [], walkers = [];
const fixed = [], owned = {};
const add = m => { m.frustumCulled = false; scene.add(m); return m; };
const points = (n, attrs, mat) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); for (const k in attrs) g.setAttribute(k, new T.BufferAttribute(attrs[k], attrs[k].length / n)); return add(new T.Points(g, mat)); };
const fill = (n, f) => Float32Array.from({ length: n }, f);
const glowTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [.25, .62], [.55, .2], [1, 0]].forEach(([p, a]) => q.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
const beamTex = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.filter = 'blur(5px)'; for (const y of [24, 40]) { const q = g.createLinearGradient(6, 0, 122, 0); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(8, y - 3); g.lineTo(122, y - 15); g.lineTo(122, y + 15); g.lineTo(8, y + 3); g.fill(); } return new T.CanvasTexture(c); };

/* ---------- Повітря: тіні хмар, ранковий туман, сонячний серпанок і віньєтка одним шаром ---------- */
function air() {
  const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec2 uView,uHalf;varying vec2 vP,vW;void main(){vP=position.xy;float a=vP.x*uHalf.x,b=vP.y*uHalf.y;vW=uView+vec2(a-b,-a-b)*.7071;gl_Position=vec4(vP,0.,1.);}`,
    fragmentShader: `uniform float uT,uNight,uDusk,uCloud,uMist;varying vec2 vP,vW;${NOISE}
      void main(){vec2 w=vW*.021+vec2(-uT*.021,uT*.009);float n=ns(w)*.65+ns(w*2.3+7.)*.35;
      float c=smoothstep(.5,.72,n)*uCloud*(1.-uNight*.7);float v=dot(vP,vP);float dark=c*.2+smoothstep(.7,2.1,v)*.3;
      vec3 col=vec3(.03,.07,.2)*dark;
      float ray=smoothstep(.35,.9,ns(vec2((vW.x-vW.y)*.05+uT*.02,3.)))*smoothstep(-1.,1.1,vP.y);
      col+=vec3(1.,.5,.2)*uDusk*(.07+.16*ray)*smoothstep(-1.2,1.,vP.y);
      float g=smoothstep(.42,.8,ns(vW*.045+vec2(uT*.05,0.))*.7+ns(vW*.12-uT*.03)*.3)*uMist;
      col+=vec3(.8,.88,.95)*g*.5;gl_FragColor=vec4(col,clamp(dark+g*.5,0.,1.));}` });
  const q = add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); q.renderOrder = 999;
}

/* ---------- Нічне світло ---------- */
const POOLS = 240;
function lights() {
  const t = glowTex(); pools = add(new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, color: '#ffb45a', transparent: true, blending: T.AdditiveBlending, depthWrite: false }), POOLS)); pools.renderOrder = 3; pools.count = 0;
  halos = points(POOLS, { aS: fill(POOLS, () => 0) }, new T.ShaderMaterial({ uniforms: { ...U, map: { value: t } }, transparent: true, blending: T.AdditiveBlending, depthWrite: false, vertexShader: 'attribute float aS;uniform float uPx;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_Position.z-=.004;gl_PointSize=aS*uPx;}', fragmentShader: 'uniform sampler2D map;uniform float uNight;void main(){gl_FragColor=vec4(vec3(1.,.8,.5)*texture2D(map,gl_PointCoord).a*uNight*.85,1.);}' }));
  beam = new T.MeshBasicMaterial({ map: beamTex(), color: '#ffe2a6', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
}
/* лампа: x, z, висота, розмір плями; без висоти — світло з вікон */
function relight() {
  const all = [...fixed, ...Object.values(owned).flat()].slice(0, POOLS), P = halos.geometry.attributes.position, A = halos.geometry.attributes.aS;
  all.forEach(([x, z, y, r, rz], i) => { O.position.set(x, .3, z); O.rotation.set(0, 0, 0); O.scale.set(r, 1, rz || r); O.updateMatrix(); pools.setMatrixAt(i, O.matrix); pools.setColorAt(i, _c.setScalar(y ? .75 : .38)); P.setXYZ(i, x, y || 0, z); A.setX(i, y ? 2.6 : 0); });
  for (let i = all.length; i < POOLS; i++) A.setX(i, 0);
  pools.count = all.length; pools.instanceMatrix.needsUpdate = true; if (pools.instanceColor) pools.instanceColor.needsUpdate = true; P.needsUpdate = A.needsUpdate = true;
}
function lamps(id, list) { if (id) owned[id] = list; else fixed.push(...list); if (pools) relight(); }
function headlights(mesh, front) { const m = new T.Mesh(new T.PlaneGeometry(9, 4.6).rotateX(-Math.PI / 2), beam); m.position.set(front + 4.2, .12, 0); m.renderOrder = 4; mesh.add(m); }

/* ---------- Люди на тротуарах ---------- */
function crowd() {
  const base = o.LITE ? 26 : 44, n = base + 12, a = new Kit().add(new T.CylinderGeometry(.16, .24, .62, 7), 0, .78, 0, '#fff').box(.1, .5, .12, 0, .55, .25, '#eee').box(.1, .5, .12, 0, .55, -.25, '#eee'), b = new Kit().ball(.19, 0, 1.3, 0, '#f0c39b', 8).add(new T.SphereGeometry(.205, 8, 4, 0, TAU, 0, 1.5), -.02, 1.33, 0, '#5b3b24').box(.15, .5, .14, 0, 0, .09, '#33475c').box(.15, .5, .14, 0, 0, -.09, '#33475c');
  people = new T.InstancedMesh(a.geo(), MAT.solid, n); heads = new T.InstancedMesh(b.geo(), MAT.solid, n); people.castShadow = heads.castShadow = true; add(people); add(heads);
  for (let i = 0; i < n; i++) { const far = i >= base; walkers.push({ far, x: far ? [30, 60][i % 2] : [-30, 0, 30][i % 3], z: far ? 120 : [-30, 0, 30][(i / 3 | 0) % 3], s: R() * 94, v: rr(.9, 1.6) * (R() < .5 ? 1 : -1), h: rr(1.1, 1.35), r: rr(11.55, 11.95) }); people.setColorAt(i, _c.set(['#e2543d', '#2f7fd0', '#f2b632', '#3fa867', '#f4f1e6', '#8a63c9', '#ff8f5a'][i % 7])); }
}
function walk(t, dt, run) {
  walkers.forEach((w, i) => {
    const q = w.r, L = q * 8; w.s = (w.s + w.v * dt * run + L) % L; const k = Math.floor(w.s / (q * 2)), u = w.s % (q * 2) - q, d = w.v > 0 ? 0 : Math.PI;
    O.position.set(w.x + [u, q, -u, -q][k], .06 + (run ? Math.abs(Math.sin(t * 7 + i)) * .09 : 0), w.z + [-q, u, q, -u][k]); O.rotation.set(0, -k * Math.PI / 2 + d, run ? Math.sin(t * 7 + i) * .06 : 0);
    O.scale.setScalar(w.far && !o.town() || U.uNight.value > .6 && i % 3 ? 0 : w.h); O.updateMatrix(); people.setMatrixAt(i, O.matrix); heads.setMatrixAt(i, O.matrix);
  }); O.rotation.set(0, 0, 0); people.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
}

/* ---------- Птахи, куля, вітряки, човен ---------- */
function sky() {
  const P = [], W = [], F = []; for (let b = 0; b < 9; b++) { const ox = -Math.abs(b - 4) * 1.7 + rr(-.3, .3), oz = (b - 4) * 1.9, f = R() * 6; for (const s of [-1, 1]) for (const [x, w] of [[.5, 0], [-.5, 0], [-.35, 1.5]]) { P.push(ox + x, 0, oz + s * w); W.push(w); F.push(f); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(W, 1)); g.setAttribute('aF', new T.Float32BufferAttribute(F, 1));
  const mk = (flat, col) => { const m = add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uT: time, uC: { value: new T.Color(col) }, uA: { value: 1 } }, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: `attribute float aW,aF;uniform float uT;void main(){vec3 p=position;p.y+=${flat ? '0.' : 'aW*.55*sin(uT*7.+aF)'};gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: 'uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC,uA);}' }))); m.renderOrder = flat ? 3 : 20; return m; };
  birdShade = mk(true, '#10220c'); birds = mk(false, '#ffffff');
  // повітряна куля
  const s = new T.SphereGeometry(3.5, 24, 16).toNonIndexed(), p = s.attributes.position, c = []; for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; _c.set(Math.abs(y) < .55 ? '#ffc24a' : Math.floor((Math.atan2(z, x) / TAU + .5) * 12) % 2 ? '#e8503a' : '#fff4de'); for (let k = 0; k < 3; k++) c.push(_c.r, _c.g, _c.b); }
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const q = 1 + y * .13; p.setXYZ(i, p.getX(i) * q, y * 1.25, p.getZ(i) * q); } } s.computeVertexNormals(); s.setAttribute('color', new T.Float32BufferAttribute(c, 3)); s.setAttribute('mt', new T.Float32BufferAttribute(new Float32Array(p.count), 1));
  const k = new Kit().m('wood').box(1.3, .95, 1.3, 0, -7.2, 0, '#a86f3a').m().box(1.45, .14, 1.45, 0, -6.3, 0, '#6d4524').ball(.22, .2, -5.9, .1, '#f0c39b', 8); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(a * .6, -6.3, b * .6, a * 1.3, -3.6, b * 1.3, .035, '#5a4630');
  balloon = k.mesh(); const env = new T.Mesh(s, MAT.solid); balloon.add(env); add(balloon);
  balloonShade = add(new T.Mesh(new T.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glowTex(), color: '#0c1c08', transparent: true, opacity: .4, depthWrite: false }))); balloonShade.renderOrder = 3;
  // вітряки за полем
  for (const [x, z, h] of o.MILLS) {
    const g2 = new T.Group(); g2.add(new Kit().m('pave').cyl(1.5, 1.7, .4, 0, 0, 0, '#c9c5b8').m().cyl(.24, .58, h, 0, .3, 0, '#f4f6f6', 14).mesh()); const r = new T.Group(), b = new Kit().ball(.5, 0, 0, .7, '#f4f6f6', 10); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.add(new T.ConeGeometry(.42, 8.4, 4).scale(1, 1, .28).translate(0, 4.5, 0), 0, 0, .7, '#fbfcfc', 0, 0, a).add(new T.BoxGeometry(.3, .7, .13).translate(0, 7.4, 0), 0, 0, .7, '#e8503a', 0, 0, a); } r.add(b.mesh());
    const head = new T.Group(); head.add(new Kit().box(.9, .9, 2.2, 0, -.45, -.5, '#e6eaeb').mesh(), r); head.position.y = h + .6; head.rotation.y = .62; g2.add(head); g2.position.set(x, 0, z); scene.add(g2); rotors.push(r); r.rotation.z = R() * 6;
  }
  // човен
  boat = new Kit().m('wood').add(new T.CylinderGeometry(.85, .5, .7, 4).rotateY(Math.PI / 4).scale(2.1, 1, 1), 0, .35, 0, '#c8502f').m().box(2.3, .08, .95, 0, .68, 0, '#f3e6cc').box(.9, .7, .8, -.35, .7, 0, '#fdfaf0').box(1.1, .1, 1, -.35, 1.4, 0, '#2f7fb0').glass(.1, .34, .6, .13, .95, 0).mesh(); add(boat);
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute([.8, 0, 0, -5, 0, 1.7, -3.6, 0, 0, .8, 0, 0, -3.6, 0, 0, -5, 0, -1.7], 3)); wake = new T.Mesh(wg, new T.MeshBasicMaterial({ color: '#eafaff', transparent: true, opacity: .38, side: T.DoubleSide, depthWrite: false })); wake.position.y = .02; wake.renderOrder = 3; boat.add(wake);
}

/* ---------- Частинки навколо камери: пилок, світлячки, пелюстки, листя, сніг ---------- */
function bits() {
  const N = o.LITE ? 420 : 900, v3 = n => fill(n * 3, () => R());
  motes = points(N, { aR: v3(N) }, new T.ShaderMaterial({ uniforms: { ...U, uCol: { value: new T.Color() }, uCol2: { value: new T.Color() }, uS: { value: 1 }, uFall: { value: 0 }, uA: { value: 0 }, uBlink: { value: 0 }, uLeaf: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aR;uniform float uT,uPx,uS,uFall,uBlink;uniform vec2 uView;varying float vA,vR;void main(){float q=fract(aR.x*57.+aR.z*13.);
      float y=fract(aR.y-uT*uFall*(.7+q*.6));vec2 d=vec2(sin(uT*.5+q*40.),cos(uT*.4+q*30.))*1.6+vec2(uT*(.6+uFall*12.),uT*-.3);
      vec2 p=uView+(fract((aR.xz*130.+d-uView)/130.)-.5)*130.;vR=q;vA=smoothstep(0.,.06,y)*smoothstep(1.,.85,y)*mix(1.,pow(max(0.,sin(uT*(1.+q)+q*50.)),3.),uBlink);
      gl_Position=projectionMatrix*viewMatrix*vec4(p.x,mix(1.+y*5.,y*26.,step(.001,uFall)),p.y,1.);gl_PointSize=uPx*uS*(.6+q*.8);}`,
    fragmentShader: `uniform vec3 uCol,uCol2;uniform float uA,uLeaf,uT;varying float vA,vR;void main(){vec2 p=gl_PointCoord-.5;float a=uT*(1.+vR*2.)+vR*30.;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;p.y*=1.+uLeaf*(1.2+sin(a*1.7));
      float k=smoothstep(.5,mix(.05,.42,uLeaf),length(p));if(k<.01)discard;gl_FragColor=vec4(mix(uCol,uCol2,vR),k*vA*uA);}` })); motes.renderOrder = 30;
  const Q = o.LITE ? 160 : 320; splash = points(Q, { aR: v3(Q) }, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aR;uniform float uT,uPx;uniform vec2 uView;varying float vK;${NOISE}void main(){float t=uT*1.7+aR.y*9.;vK=fract(t);vec2 r=vec2(hs(aR.xz+floor(t)*.017),hs(aR.zx+floor(t)*.023));vec2 p=uView+(r-.5)*110.;gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.2,p.y,1.);gl_PointSize=uPx*1.5*(.25+vK);}`,
    fragmentShader: 'varying float vK;void main(){vec2 p=(gl_PointCoord-.5)*vec2(2.,3.2);float d=length(p);gl_FragColor=vec4(.86,.94,1.,smoothstep(.22,.0,abs(d-.72))*(1.-vK)*.6);}' })); splash.visible = false; splash.renderOrder = 5;
  const J = 130; jet = points(J, { aR: v3(J) }, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aR;uniform float uT,uPx;varying float vK;void main(){float k=fract(uT*.75+aR.y);vK=k;float a=aR.x*6.2832,s=.7+aR.z*1.7;gl_Position=projectionMatrix*viewMatrix*vec4(30.+cos(a)*k*s,3.6+k*4.6-k*k*7.6,35.6+sin(a)*k*s,1.);gl_PointSize=uPx*(.16+.2*k);}`,
    fragmentShader: 'varying float vK;void main(){float k=smoothstep(.5,.1,length(gl_PointCoord-.5));gl_FragColor=vec4(.88,.97,1.,k*(1.-vK*.6)*.9);}' })); jet.renderOrder = 6;
  const B = 240; sparks = points(B, { aV: new Float32Array(B * 3), aC: new Float32Array(B * 3), aT: fill(B, () => -99) }, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'attribute vec3 aV,aC;attribute float aT;uniform float uT,uPx;varying float vK;varying vec3 vC;void main(){float t=uT-aT;vK=t/1.5;vC=aC;vec3 p=position+aV*t;p.y-=7.*t*t;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=vK>1.||vK<0.?0.:uPx*.75*(1.-vK*.5);}',
    fragmentShader: 'varying float vK;varying vec3 vC;void main(){float k=smoothstep(.5,.3,length(gl_PointCoord-.5));gl_FragColor=vec4(vC,k*(1.-vK*vK));}' })); sparks.renderOrder = 40;
}
/* салют іскор над точкою */
function burst(x, y, z, cols = ['#ffd75a', '#ffffff', '#57e08f'], n = 26) {
  if (o.calm) return; const g = sparks.geometry.attributes;
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 2 + Math.random() * 6, j = spark++ % 240; _c.set(cols[i % cols.length]); g.position.setXYZ(j, x, y, z); g.aV.setXYZ(j, Math.cos(a) * s, 6 + Math.random() * 7, Math.sin(a) * s); g.aC.setXYZ(j, _c.r, _c.g, _c.b); g.aT.setX(j, time.value); }
  for (const k of ['position', 'aV', 'aC', 'aT']) g[k].needsUpdate = true;
}

function init(opt) { o = opt; scene = o.scene; lights(); relight(); crowd(); sky(); bits(); air(); }
const set = (u, a) => { for (const k in a) u[k].value.set ? u[k].value.set(a[k]) : (u[k].value = a[k]); };
/* e: день 0..1, година, погода, пора року, камера */
function frame(t, dt, e) {
  const night = 1 - e.day, u = motes.material.uniforms, wet = e.w === 'rain', snow = e.w === 'snow', dusk = Math.max(0, 1 - Math.abs(e.h - 18.7) / 1.9, 1 - Math.abs(e.h - 6.4) / 1.3) * (e.w === 'sun' ? 1 : .35), go = e.run && !o.calm ? 1 : 0;
  U.uView.value.set(e.x, e.z); U.uHalf.value.set(e.hw, e.hh / o.tilt); U.uPx.value = e.px; U.uNight.value = night; U.uDusk.value = dusk; U.uCloud.value += ((e.w === 'sun' ? 1 : .35) - U.uCloud.value) * Math.min(1, dt); U.uMist.value = Math.max(0, 1 - Math.abs(e.h - 5.6) / 2.2) * .55 + (wet ? .16 : 0);
  pools.visible = halos.visible = night > .02; pools.material.opacity = night * .9; beam.opacity = night * .7; beam.visible = night > .02;
  walk(t, dt, go * Math.min(1.6, e.run));
  if (snow) set(u, { uCol: '#ffffff', uCol2: '#e6f1ff', uS: .75, uFall: .16, uA: .95, uBlink: 0, uLeaf: 0 });
  else if (night > .55 && e.season !== 3 && !wet) set(u, { uCol: '#d8ff6a', uCol2: '#ffe98a', uS: .85, uFall: 0, uA: 1, uBlink: 1, uLeaf: 0 });
  else if (e.season === 2) set(u, { uCol: '#e58a2c', uCol2: '#c9472b', uS: .68, uFall: .05, uA: .95, uBlink: 0, uLeaf: 1 });
  else if (e.season === 0) set(u, { uCol: '#ffd3df', uCol2: '#ffffff', uS: .62, uFall: .04, uA: .9, uBlink: 0, uLeaf: .7 });
  else set(u, { uCol: '#ffffff', uCol2: '#fff3b8', uS: .36, uFall: 0, uA: wet ? 0 : .6, uBlink: 0, uLeaf: 0 });
  const N = motes.geometry.attributes.position.count; motes.geometry.setDrawRange(0, snow ? N : e.season === 2 || e.season === 0 || night > .55 ? N * .32 | 0 : N * .2 | 0); motes.visible = !o.calm && u.uA.value > 0 && !(e.season === 3 && !snow);
  splash.visible = wet && !o.calm; jet.visible = !o.calm && e.season !== 3; if (o.calm) { birds.visible = birdShade.visible = false; return; }
  const a = t * .085, bx = Math.cos(a) * 62, bz = Math.sin(a * 1.3) * 52, y = -Math.atan2(Math.cos(a * 1.3) * 1.3 * 52, -Math.sin(a) * 62); birds.visible = birdShade.visible = night < .6 && !wet && !snow;
  birds.scale.setScalar(.5); birdShade.scale.setScalar(.5); birds.position.set(bx, 20, bz); birds.rotation.y = birdShade.rotation.y = y; birdShade.position.set(bx, .32, bz); birdShade.material.uniforms.uA.value = .2 * e.day;
  const b = t * .018 + 2.2; balloon.position.set(Math.cos(b) * 64, 25 + Math.sin(t * .5) * .9, Math.sin(b) * 64); balloon.rotation.y = t * .07; balloonShade.position.set(balloon.position.x, .33, balloon.position.z); balloonShade.material.opacity = .42 * e.day;
  rotors.forEach((r, i) => r.rotation.z -= dt * (wet || snow ? 2.2 : 1.2 + i * .12));
  const C = o.BOAT, s = .5 - .5 * Math.cos(t * .03), q = C[0] + (C[1] - C[0]) * s, i = Math.floor(q), A = o.RP[i], B = o.RP[i + 1], f = q - i, dir = Math.sin(t * .03) >= 0 ? 1 : -1; boat.position.set(A.x + (B.x - A.x) * f, .02 + Math.sin(t * 2) * .05, A.z + (B.z - A.z) * f);
  let want = Math.atan2(-(B.z - A.z) * dir, (B.x - A.x) * dir) - boat.rotation.y; want = Math.atan2(Math.sin(want), Math.cos(want)); boat.rotation.y += want * Math.min(1, dt * 1.2); boat.rotation.x = Math.sin(t * 1.6) * .04; wake.material.opacity = .42 * Math.abs(Math.sin(t * .03)); boat.visible = e.season !== 3;
}
window.FX = { init, frame, lamps, headlights, burst };
})();
