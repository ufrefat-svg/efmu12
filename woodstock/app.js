import * as THREE from './three.module.min.js';
function ohne3d() {
  const l = document.getElementById('load'), kt = /^#kt$/i.test(location.hash);
  if (l) {
    l.innerHTML = '<div class="ohne3d"><p><b>Dieser Browser zeigt keine 3D-Grafik an.</b></p><p>Die Halle braucht WebGL. Auf manchen Schulgeräten ist das abgeschaltet. Auf einem iPad oder in einem anderen Browser klappt es meistens.</p>' + (kt ? '<button class="q" id="ktz">Zurück zum Klangtresor</button>' : '') + '</div>';
    const k = document.getElementById('ktz');
    if (k) k.onclick = () => parent.postMessage({ kt: 'raum-zu' }, '*');
  }
  if (kt)
    try {
      parent.postMessage({ kt: 'raum-ohne3d' }, '*');
    } catch (e) {}
}
/* ---------- Bild: Laden, Stoffe, Licht ---------- */
const $ = i => document.getElementById(i),
  PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  klemm = (v, a, b) => Math.max(a, Math.min(b, v)),
  ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const DATEN = window.DATEN || null; // Einzeldatei: alles eingebettet, sonst liegen die Dateien daneben
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const datei = n => (DATEN ? Promise.resolve(bytes(DATEN[n]).buffer) : fetch('daten/' + n).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n + ' ' + r.status)))));
const cv = $('c');
let R;
try {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  ohne3d();
  throw e;
}
const KLEIN = Math.min(innerWidth, innerHeight) < 600 || R.capabilities.maxTextureSize < 8192; // Handy: kleinere Lichtkarten
let DPR = Math.min(devicePixelRatio || 1, 2);
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1;
R.setClearColor('#0b0e0a');
const SC = new THREE.Scene(),
  CAM = new THREE.PerspectiveCamera(62, 1, 0.03, 140);

/* Bilder ohne Farbumrechnung laden: Lichtkarten sind Messwerte */
async function textur(n, o = {}) {
  const b = new Blob([await datei(n)], { type: 'image/webp' });
  let bild;
  try {
    bild = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: o.dreh ? 'flipY' : 'none' });
  } catch (e) {
    bild = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = URL.createObjectURL(b);
    });
  }
  const t = new THREE.Texture(bild);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = o.mip !== 0;
  t.minFilter = o.mip === 0 ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  t.anisotropy = o.aniso ? Math.min(o.aniso, R.capabilities.getMaxAnisotropy()) : 1;
  t.wrapS = t.wrapT = o.wdh ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (o.grau) {
    t.format = THREE.RedFormat;
    t.internalFormat = 'R8';
  }
  t.needsUpdate = true;
  R.initTexture(t);
  if (bild.close) bild.close();
  return t;
}
/* Leinwand als Bildfläche: Partitur, Klangtafel, Zettel */
function leinwand(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.zeichne = g => {
    g(c.getContext('2d'), w, h);
    t.needsUpdate = true;
  };
  return t;
}
const weiss = leinwand(4, 4, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
});

/* Gemeinsame Regler für alle Stoffe */
const SONNE = V(-0.55, 0.3, 0.8).normalize(); // Blender (-.55,-.80,.30)
const seit = V(0, 1, 0).cross(SONNE).normalize(),
  hoch = SONNE.clone().cross(seit).normalize();
const U = {
  zeit: { value: 0 },
  belicht: { value: 1 },
  kS: { value: new THREE.Color(1, 1, 1) },
  kA: { value: new THREE.Color(1, 1, 1) },
  kB: { value: new THREE.Color(1, 1, 1) },
  kC: { value: new THREE.Color(0, 0, 0) },
  laubT: { value: null },
  laubK: { value: 1 },
  grau: { value: 0 }, // wie stark das Himmelslicht entfärbt ist (Regen, Abend)
  boe: { value: 0 },
  sonne: { value: SONNE },
  sx: { value: seit },
  sy: { value: hoch },
  env: { value: null },
  envLod: { value: 8 },
  dunst: { value: new THREE.Color(0, 0, 0) },
  dunstK: { value: 0.01 },
  holzT: { value: null },
  holzN: { value: null },
  blattT: { value: null }
};
const KOPF = `
uniform float zeit, belicht, laubK, boe, envLod, dunstK, grau;
uniform vec3 kS, kA, kB, kC, sonne, sx, sy, dunst;
uniform sampler2D laubT, env;
varying vec3 vW, vN, vT;
varying vec2 vU, vL;
float hell(vec3 c){ return dot(c, vec3(.25,.65,.10)); }
/* Laubschatten: die Sonne scheint durch bewegte Zweige */
float laub(vec3 p){
  vec2 q = vec2(dot(p, sx), dot(p, sy));
  vec2 w = vec2(sin(zeit*.55 + q.y*.35), cos(zeit*.43 + q.x*.31)) * (.05 + .16*boe);
  float a = texture2D(laubT, q*.105 + w*.35 + .13).r, b = texture2D(laubT, q.yx*.19 - w*.8 + .41).r;
  return mix(1., smoothstep(.30, .66, a*.62 + b*.38), laubK);
}
vec3 umwelt(vec3 r, float rau){
  vec2 u = vec2(atan(r.x, -r.z)*.15915494 + .5, acos(clamp(r.y,-1.,1.))*.31830989);
  return textureLod(env, u, sqrt(rau)*envLod).rgb;
}
vec3 glanz(vec3 N, vec3 Vv, vec3 alb, float rau, float metall, float spek, float offen, vec3 sonnenlicht){
  float nv = clamp(dot(N, Vv), 0., 1.);
  vec3 F0 = mix(vec3(.04*spek), alb, metall), F = F0 + (max(vec3(1.-rau), F0) - F0)*pow(1.-nv, 5.);
  vec3 c = umwelt(reflect(-Vv, N), rau)*F*offen*(1.-.45*rau);
  vec3 H = normalize(Vv + sonne); float a = max(rau*rau, .02), a2 = a*a, nh = max(dot(N,H),0.), d = nh*nh*(a2-1.)+1., vh = max(dot(Vv,H),0.);
  c += sonnenlicht*min(a2/(3.14159*d*d)*.25/(.1+vh*vh*(rau*4.+2.)*.25), 24.)*F0;
  return c;
}
vec3 fertig(vec3 c){ float e = 1. - exp(-distance(vW, cameraPosition)*dunstK); return mix(c, dunst, e)*belicht; }
`;
const VERT = `
attribute vec2 uvH; attribute vec2 uvL; attribute vec3 ton;
#ifdef PUNKTLICHT
attribute vec4 lA; attribute vec4 lB; attribute vec4 lC; varying vec3 vLA, vLB, vLC; varying float vAO;
#endif
varying vec3 vW, vN, vT; varying vec2 vU, vL;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vU = vec2(uvH.x*8., 1. - uvH.y*8.); vL = uvL; vT = ton*ton*1.4;
#ifdef PUNKTLICHT
  vLA = lA.rgb*lA.rgb; vLB = lB.rgb*lB.rgb; vLC = lC.rgb*lC.rgb; vAO = lA.a;
#endif
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
uniform sampler2D tS, tA, tB, tC; uniform vec4 mass; uniform vec4 art; uniform vec3 farbe, probe; uniform float leuchten;
#ifdef HOLZ
uniform sampler2D holzT, holzN;
#endif
#ifdef BILD
uniform sampler2D bild;
#endif
#ifdef BLATT
uniform sampler2D blattT;
#endif
#ifdef PUNKTLICHT
varying vec3 vLA, vLB, vLC; varying float vAO;
#endif
vec3 dek(vec3 c, float m){ return pow(c, vec3(2.2))*m; }
void main(){
  vec3 Vv = normalize(cameraPosition - vW), N = normalize(vN); if(!gl_FrontFacing) N = -N;
  vec3 alb = vT*farbe; float rau = art.x, metall = art.y, offen = 1.;
#ifdef HOLZ
  vec4 h = texture2D(holzT, vU); alb *= pow(h.rgb, vec3(2.2)); vec3 nr = texture2D(holzN, vU).rgb; rau = clamp(nr.b*1.02, .2, 1.);
  { vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(vU), uy = dFdy(vU); float det = ux.x*uy.y - ux.y*uy.x; vec3 T = (dx*uy.y - dy*ux.y)*sign(det), B = (dy*ux.x - dx*uy.x)*sign(det); float s = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-12)); N = normalize(N + (T*s*(nr.r*2.-1.) - B*s*(nr.g*2.-1.))*.8); }
#endif
#ifdef BILD
  alb *= pow(texture2D(bild, vU).rgb, vec3(2.2));
#endif
#ifdef BLATT
  vec4 bl = texture2D(blattT, vU); if(bl.a < .5) discard; alb *= pow(bl.rgb, vec3(2.2))*2.4;
#endif
  vec3 irr, sd = vec3(0.);
#ifdef KARTE
  /* Anteile, die gerade nicht leuchten, werden nicht gelesen (spart Rechenzeit auf dem iPad) */
  vec3 b = dek(texture2D(tB, vL).rgb, mass.z); b = mix(b, vec3(hell(b)), grau); irr = kB*b; offen = clamp(hell(b)*OFFEN, .04, 1.);
  if(kS.r > .001){ float s = pow(texture2D(tS, vL).r, 2.2)*mass.x; if(s > .001) s *= laub(vW); sd = kS*s; irr += sd + kA*dek(texture2D(tA, vL).rgb, mass.y); }
  if(kC.r > .001) irr += kC*dek(texture2D(tC, vL).rgb, mass.w);
#endif
#ifdef PUNKTLICHT
  irr = kS.r*mix(1., .7, laubK)*vLA*mass.y + kB*mix(vLB, vec3(hell(vLB)), grau)*mass.z + kC*vLC*mass.w; offen = clamp(mix(vAO*vAO*1.15, vAO*1.9 + .06, metall), .03, 1.);
#endif
#ifdef PROBE
  irr = probe;
#endif
  vec3 col = alb*(1.-metall)*irr + glanz(N, Vv, alb, rau, metall, art.z, offen, sd) + alb*leuchten;
  gl_FragColor = vec4(fertig(col), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const KARTEN = {}; // halle / dinge: {tS,tA,tB,tC,mass}
function stoff(o) {
  const def = { OFFEN: '3.0' };
  (o.def || []).forEach(d => (def[d] = 1));
  if (o.offen) def.OFFEN = o.offen.toFixed(2);
  const k = o.karte && KARTEN[o.karte],
    u = Object.assign({}, U, {
      art: { value: new THREE.Vector4(o.rau == null ? 0.6 : o.rau, o.metall || 0, o.spek == null ? 1 : o.spek, 0) },
      farbe: { value: new THREE.Color(...(o.farbe || [1, 1, 1])) },
      probe: { value: new THREE.Color(0.1, 0.1, 0.1) },
      leuchten: { value: 0 },
      mass: { value: (k && k.mass) || o.mass || new THREE.Vector4(1, 1, 1, 1) },
      tS: { value: k && k.tS },
      tA: { value: k && k.tA },
      tB: { value: k && k.tB },
      tC: { value: k && k.tC },
      bild: { value: o.bild || weiss }
    });
  return new THREE.ShaderMaterial({ uniforms: u, defines: def, vertexShader: VERT, fragmentShader: KOPF + FRAG, side: o.seiten || THREE.FrontSide, extensions: {} });
}

/* ---------- Halle zusammensetzen ---------- */
const M = {}; // Name -> Gruppe
let INFO;
const FLG = new THREE.Group(), // Flügel
  DECK = new THREE.Group(),
  VORD = new THREE.Group(),
  TAST = new THREE.Group();
const BLD = {}; // Texturen der Bildflächen
function geometrie(d, buf) {
  const g = new THREE.BufferGeometry(),
    ip = new THREE.InterleavedBuffer(new Int16Array(buf, d.p, d.n * 4), 4),
    inr = new THREE.InterleavedBuffer(new Int8Array(buf, d.nr, d.n * 4), 4);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ip, 3, 0, true));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(inr, 3, 0, true));
  if (d.uv != null) g.setAttribute('uvH', new THREE.BufferAttribute(new Uint16Array(buf, d.uv, d.n * 2), 2, true));
  if (d.lm != null) g.setAttribute('uvL', new THREE.BufferAttribute(new Uint16Array(buf, d.lm, d.n * 2), 2, true));
  if (d.c != null) g.setAttribute('ton', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(buf, d.c, d.n * 4), 4), 3, 0, true));
  else g.setAttribute('ton', new THREE.BufferAttribute(new Uint8Array(d.n * 3).fill(216), 3, true)); // 216/255 quadriert * 1,4 = 1
  if (d.lit) ['lA', 'lB', 'lC'].forEach((n, i) => g.setAttribute(n, new THREE.BufferAttribute(new Uint8Array(buf, d.lit[i], d.n * 4), 4, true)));
  g.setIndex(new THREE.BufferAttribute(d.i32 ? new Uint32Array(buf, d.i, d.in) : new Uint16Array(buf, d.i, d.in), 1));
  g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1.75);
  return g;
}
const FLST = {
  Lack: { rau: 0.1, spek: 1.25 },
  Saitenstahl: { rau: 0.3, metall: 1 },
  Basssaiten: { rau: 0.4, metall: 1 },
  Guss: { rau: 0.42, metall: 0.8 },
  Messing: { rau: 0.26, metall: 1 },
  Stimmwirbel: { rau: 0.32, metall: 1 }
};
function bauen(info, buf) {
  INFO = info;
  FLG.position.set(...info.fluegel.ort);
  FLG.rotation.y = -PI / 2;
  SC.add(FLG);
  const L = o => V(o[0], o[2], -o[1]);
  DECK.position.copy(L(info.deckel.ort));
  DECK.rotation.z = -info.deckel.dreh[1];
  VORD.position.copy(L(info.vorderdeckel.ort));
  VORD.rotation.x = info.vorderdeckel.dreh[0];
  TAST.position.copy(L(info.tastendeckel.ort));
  TAST.rotation.x = info.tastendeckel.dreh[0];
  FLG.add(DECK, TAST);
  DECK.add(VORD);
  info.meshes.forEach(d => {
    const g = geometrie(d, buf);
    let m;
    if (d.stoff === 'holz') m = stoff({ def: ['HOLZ', 'KARTE'], karte: d.karte, spek: 0.9 });
    else if (d.stoff === 'glatt') m = stoff({ def: ['KARTE'], karte: d.karte, rau: d.name.startsWith('lampe') ? 0.3 : 0.75, spek: d.name.startsWith('lampe') ? 1 : 0.5 });
    else if (d.stoff === 'zink') m = stoff({ def: ['KARTE'], karte: d.karte, rau: 0.42, metall: 0.85, offen: 2 });
    else if (d.stoff === 'bild') m = stoff({ def: ['KARTE', 'BILD'], karte: d.karte, rau: 0.9, spek: 0.3, bild: BLD[d.name] || weiss });
    else if (d.stoff === 'blatt') m = stoff({ def: ['KARTE', 'BLATT'], karte: d.karte, rau: 0.7, spek: 0.4, seiten: THREE.DoubleSide });
    else {
      const n = d.stoff.slice(3),
        f = Object.assign({ farbe: d.farbe, rau: d.rau, metall: d.metall }, FLST[n] || {});
      m = stoff(Object.assign({ def: [d.lit ? 'PUNKTLICHT' : 'PROBE'], mass: info.flMass ? new THREE.Vector4(...info.flMass) : undefined }, f));
    }
    const o = new THREE.Mesh(g, m);
    o.scale.setScalar(d.s);
    o.name = d.name;
    o.matrixAutoUpdate = true;
    if (d.name === 'deckel') DECK.add(o);
    else if (d.name === 'vorderdeckel') VORD.add(o);
    else if (d.name === 'tastendeckel') TAST.add(o);
    else {
      if (!M[d.name]) {
        M[d.name] = new THREE.Group();
        M[d.name].position.set(...d.o);
        SC.add(M[d.name]);
      }
      M[d.name].add(o);
    }
    if (d.stoff === 'bild') M[d.name].bild = m;
  });
}

/* dunkle Flächen hinter den Fugen von Boden und Dach, damit dort kein Himmel durchscheint */
function dahinter() {
  const m = new THREE.MeshBasicMaterial({ color: 0x050403, side: THREE.DoubleSide }),
    f = (a, b, c, d) => {
      const g = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d].map(q => V(q[0], q[2], -q[1])));
      SC.add(new THREE.Mesh(g, m));
    };
  f([-5.55, -9.1, -0.055], [5.55, -9.1, -0.055], [5.55, 9.1, -0.055], [-5.55, 9.1, -0.055]);
  f([-5.55, 4.62, 0.5], [5.55, 4.62, 0.5], [5.55, 9.1, 0.5], [-5.55, 9.1, 0.5]);
  [-1, 1].forEach(s => {
    f([s * 5.66, -9.6, 2.97], [s * 5.66, 9.6, 2.97], [s * 4.39, 9.6, 5.74], [s * 4.39, -9.6, 5.74]);
    f([s * 4.39, -9.6, 5.74], [s * 4.39, 9.6, 5.74], [0, 9.6, 7.56], [0, -9.6, 7.56]);
  });
}

/* Draußen: das gerechnete Waldpanorama. Der Boden liegt wirklich unten, der Rest auf einer Kuppel. */
const AUS = { tA: { value: null }, tB: { value: null }, misch: { value: 0 }, ton: { value: new THREE.Color(1, 1, 1) }, mA: { value: 1 }, mB: { value: 1 }, bodenT: { value: null }, vh: { value: new THREE.Vector2(0, 1) }, belicht: U.belicht };
function wald() {
  const NA = 192,
    NE = 96,
    P = [],
    T = [],
    I = [],
    C = V(0, 1.6, 3.0),
    h = 1.82; // Aufnahmepunkt des Panoramas
  for (let j = 0; j <= NE; j++) {
    const v = j / NE,
      el = (v - 0.5) * PI,
      e2 = Math.sign(el) * Math.pow(Math.abs(el) / (PI / 2), 1.35) * (PI / 2);
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * 2 * PI - PI,
        d = V(Math.sin(a) * Math.cos(e2), Math.sin(e2), -Math.cos(a) * Math.cos(e2));
      /* seitlich steht der Wald näher als nach vorn: So verschmieren die Stämme nicht am Boden */
      const dz = d.z < 0 ? 42 : 24;
      let r = 1 / Math.sqrt((d.x / 17) ** 2 + (d.y / 36) ** 2 + (d.z / dz) ** 2);
      if (d.y < 0) r = Math.min(r, h / -d.y);
      P.push(C.x + d.x * r, C.y + d.y * r, C.z + d.z * r);
      T.push(i / NA, 0.5 - e2 / PI);
    }
  }
  for (let j = 0; j < NE; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i;
      I.push(a, a + NA + 1, a + 1, a + 1, a + NA + 1, a + NA + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I);
  const m = new THREE.ShaderMaterial({
    uniforms: AUS,
    side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vT; varying vec3 vP; void main(){ vT = uv; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tA, tB; uniform float misch, mA, mB, belicht; uniform vec3 ton; uniform vec2 vh; uniform sampler2D bodenT; varying vec2 vT; varying vec3 vP;
      void main(){ vec2 u = vec2(vT.x, (vT.y - vh.x)/(vh.y - vh.x)); u.y = clamp(u.y, .002, .998);
        float e = length(vP.xz - vec2(0., 3.)), nah = vP.y < -.2 ? smoothstep(15., 6., e) : 0.; float w = nah*4.;
        vec3 a = pow(texture2D(tA, u, w).rgb, vec3(2.2))*mA, b = pow(texture2D(tB, u, w).rgb, vec3(2.2))*mB, c = mix(a, b, misch);
        if(nah > 0.){ vec2 q = vP.xz; vec3 d = pow(texture2D(bodenT, q/2.6).rgb, vec3(2.2))/vec3(.284,.173,.119), d2 = pow(texture2D(bodenT, vec2(q.y,-q.x)/3.7 + .37).rgb, vec3(2.2))/vec3(.284,.173,.119); float n = smoothstep(.35,.65, .5 + .5*sin(q.x*.9 + 1.7*sin(q.y*.7))); c *= mix(vec3(1.), mix(d, d2, n), nah); }
        gl_FragColor = vec4(c*ton*belicht, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 5; // zuletzt: Nur was durch Fenster und Türen zu sehen ist, wird berechnet
  SC.add(o);
  return o;
}

/* Spiegelungen: drei gerechnete Rundumbilder (Sonne, Himmel, Lampen) werden je nach Licht gemischt */
const EV = { a: { value: null }, b: { value: null }, c: { value: null }, m: { value: V(1, 1, 1) }, kA: U.kS, kB: U.kB, kC: U.kC, laubK: U.laubK, grau: U.grau, fenster: { value: 1.4 } };
let ERT, ESC, ECAM;
function umweltBauen() {
  ERT = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, depthBuffer: false });
  ESC = new THREE.Scene();
  ECAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  ESC.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: EV,
        depthTest: false,
        vertexShader: 'varying vec2 v; void main(){ v = vec2(uv.x, uv.y); gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `uniform sampler2D a, b, c; uniform vec3 m, kA, kB, kC; uniform float laubK, grau, fenster; varying vec2 v; vec3 d(vec3 x){ return pow(x, vec3(2.2)); } vec3 g(vec3 x){ return mix(x, vec3(dot(x, vec3(.25,.65,.10))), grau); }
          void main(){
            vec3 tag = d(texture2D(a, v).rgb)*m.x*kA.r*mix(1., .6, laubK) + g(d(texture2D(b, v).rgb))*m.y*kB;
            tag /= 1. + dot(tag, vec3(.25,.65,.10))/fenster; // Fenster spiegeln sich im schwarzen Lack nur matt, sonst wirkt er wie Chrom
            gl_FragColor = vec4(tag + d(texture2D(c, v).rgb)*m.z*kC, 1.); }`
      })
    )
  );
  U.env.value = ERT.texture;
  U.envLod.value = 7;
}
let umweltAlt = '';
function umweltMischen() {
  const k = [U.kS, U.kB, U.kC].map(q => q.value.getHexString() + q.value.r.toFixed(3)).join() + U.laubK.value.toFixed(2) + U.grau.value.toFixed(2);
  if (k + EV.fenster.value === umweltAlt) return;
  umweltAlt = k + EV.fenster.value;
  R.setRenderTarget(ERT);
  R.render(ESC, ECAM);
  R.setRenderTarget(null);
}

/* ---------- Ton ---------- */
const KLANG = {
  wind: { schleife: 20 },
  regen: { schleife: 18 },
  grillen: { schleife: 14 },
  saal: { schleife: 22 },
  atem1: { schleife: 15.6 },
  atem2: { schleife: 15.6 }
};
/* mehrere Fassungen in einer Datei: Länge eines Fachs in Sekunden */
const FACH = { knarz: 1.4, gang: 0.55, gras: 0.55, diele: 0.9, blatt: 1 };
const TONDATEIEN = ['wind', 'regen', 'grillen', 'vogel', 'balken', 'papier', 'tropfen', 'donner', 'schrank', 'deckel', 'muenzen', 'bank', 'fenster', 'eimer', 'leinwand', 'lampe', 'buehne', 'saal', 'atem1', 'atem2', 'knarz', 'bonbon', 'husten', 'stoff', 'sitz', 'kies', 'gang', 'gras', 'diele', 'blatt'];
for (let i = 0; i < 3; i++) for (const p of 'osgmf') TONDATEIEN.push('p' + i + p);
let AC, OUT, HALL, SUMME;
const PEGEL = 0.6; // Gesamtpegel: Die Sätze sind leise, alles andere soll daneben nicht erschrecken
const PUF = {}; // Name -> AudioBuffer
function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    SUMME = AC.createGain();
    SUMME.gain.value = PEGEL;
    OUT = AC.createDynamicsCompressor();
    OUT.threshold.value = -10;
    OUT.ratio.value = 4;
    SUMME.connect(OUT);
    OUT.connect(AC.destination);
    /* Nachhall einer Holzhalle: frühe Rückwürfe, dann ein warmer Ausklang von gut einer Sekunde */
    const n = Math.floor(AC.sampleRate * 1.25),
      b = AC.createBuffer(2, n, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let tief = 0;
      for (let i = 0; i < n; i++) {
        const t = i / AC.sampleRate,
          k = Math.exp(-t * 6.2);
        tief += (Math.random() * 2 - 1 - tief) * (0.16 + 0.55 * Math.exp(-t * 5));
        d[i] = t < 0.011 ? 0 : tief * k;
      }
      [0.013, 0.019, 0.027, 0.036, 0.049, 0.063].forEach((t, j) => {
        const i = Math.floor((t + (ch ? 0.0017 : 0) + j * 0.0004) * AC.sampleRate);
        d[i] += (j % 2 ? -0.7 : 0.8) / (1 + j * 0.5);
      });
    }
    const c = AC.createConvolver();
    c.buffer = b;
    HALL = AC.createGain();
    HALL.gain.value = 0.42;
    HALL.connect(c);
    c.connect(SUMME);
    TONDATEIEN.forEach(tonLaden);
  }
  if (AC.state !== 'running') {
    try {
      const p = AC.resume();
      p && p.catch && p.catch(() => {});
    } catch (e) {}
  }
  return AC;
}
const LADEN = {};
function tonLaden(n) {
  return (LADEN[n] =
    LADEN[n] ||
    datei('t_' + n + '.mp3')
      .then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no)))
      .then(b => (PUF[n] = b))
      .catch(() => null));
}
try {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
} catch (e) {}
/* iPad: Ton erst nach einer Berührung, die als Nutzeraktion zählt */
['pointerup', 'touchend', 'click', 'keydown'].forEach(t =>
  addEventListener(
    t,
    () => {
      try {
        audio();
      } catch (e) {}
    },
    true
  )
);
function ortSetzen(p, x, y, z) {
  if (p.positionX) {
    const t = AC.currentTime;
    p.positionX.setTargetAtTime(x, t, 0.05);
    p.positionY.setTargetAtTime(y, t, 0.05);
    p.positionZ.setTargetAtTime(z, t, 0.05);
  } else p.setPosition(x, y, z);
}
function raumOrt(w) {
  const p = AC.createPanner();
  p.panningModel = 'HRTF';
  p.distanceModel = 'linear';
  p.rolloffFactor = 0;
  if (p.positionX) {
    p.positionX.value = Math.sin(w);
    p.positionY.value = 0;
    p.positionZ.value = -Math.cos(w);
  } else p.setPosition(Math.sin(w), 0, -Math.cos(w));
  return p;
}
/* Ein Klang mit eigenem Regler. o: {laut, hall, wann, pan, nach, schleife, ein, hoehe, teil, ab} */
const LAUFT = new Set();
function spiele(n, o = {}) {
  if (stumm) return { stopp() {} };
  audio();
  const h = { tot: 0, stopp: null };
  const los = b => {
    if (!b || h.tot) return;
    const s = AC.createBufferSource(),
      g = AC.createGain(),
      t = AC.currentTime + (o.wann || 0),
      L = KLANG[n] && KLANG[n].schleife;
    s.buffer = b;
    if (o.hoehe) s.playbackRate.value = o.hoehe;
    if (L && o.schleife !== 0) {
      s.loop = true;
      s.loopStart = 0.2;
      s.loopEnd = 0.2 + L;
    } else if (o.schleife) s.loop = true;
    g.gain.value = o.ein ? 0.0001 : o.laut == null ? 1 : o.laut;
    if (o.ein) g.gain.setTargetAtTime(o.laut == null ? 1 : o.laut, t, o.ein / 3);
    let z = g;
    s.connect(g);
    h.tief = AC.createBiquadFilter();
    h.tief.type = 'lowpass';
    h.tief.frequency.value = 20000;
    g.connect(h.tief);
    z = h.tief;
    if (o.pan != null) {
      /* Richtung wie mit eigenen Ohren (Kopfhörer): pan -1 links, 1 rechts */
      h.ort = raumOrt(o.pan * 1.35);
      if (o.nach != null) {
        const p = h.ort,
          d = b.duration,
          von = o.pan * 1.35,
          bis = o.nach * 1.35;
        for (let k = 0; k <= 12; k++) {
          const w = von + ((bis - von) * k) / 12;
          setTimeout(() => !h.tot && ortSetzen(p, Math.sin(w), 0, -Math.cos(w)), ((o.wann || 0) + (d * k) / 12) * 1000);
        }
      }
      z.connect(h.ort);
      z = h.ort;
    }
    z.connect(SUMME);
    const hg = AC.createGain();
    hg.gain.value = o.hall == null ? 0.6 : o.hall;
    z.connect(hg);
    hg.connect(HALL);
    h.g = g;
    h.s = s;
    if (o.teil != null) s.start(t, o.teil * FACH[n], FACH[n] - 0.01);
    else s.start(t, o.ab || 0);
    s.onended = () => {
      LAUFT.delete(h);
      o.ende && o.ende();
    };
    LAUFT.add(h);
  };
  h.stopp = (d = 0.12) => {
    h.tot = 1;
    if (h.g) {
      const t = AC.currentTime;
      h.g.gain.cancelScheduledValues(t);
      h.g.gain.setTargetAtTime(0, t, d / 3);
      try {
        h.s.stop(t + d * 1.6 + 0.05);
      } catch (e) {}
    }
    LAUFT.delete(h);
  };
  PUF[n] ? los(PUF[n]) : tonLaden(n).then(los);
  return h;
}
let stumm = 0; // im dritten Satz bleibt die App still
const ruhe = (d = 0.3) => [...LAUFT].forEach(h => h.stopp(d));
/* kleine Bediengeräusche */
function tick(f = 1900, l = 0.05, d = 0.05) {
  if (stumm) return;
  audio();
  const o = AC.createOscillator(),
    g = AC.createGain(),
    t = AC.currentTime;
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(l, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  g.connect(SUMME);
  g.connect(HALL);
  o.start(t);
  o.stop(t + d + 0.02);
}
const holz = (h = 1, l = 0.7) => spiele('bank', { laut: l, hoehe: h, hall: 0.4 });

/* ---------- Texte und Spielwerte ---------- */
const PN = ['Rot', 'Blau', 'Gelb', 'Grün'],
  PCOL = ['#d9573f', '#4a9bd8', '#e3b13c', '#6fb35f'];
/* Zeichen aus drei Linien, von unten nach oben; 1 = durchgezogen */
const ZEICHEN = [
  { id: 'himmel', n: 'Himmel', b: [1, 1, 1] },
  { id: 'see', n: 'See', b: [1, 1, 0] },
  { id: 'feuer', n: 'Feuer', b: [1, 0, 1] },
  { id: 'donner', n: 'Donner', b: [1, 0, 0], fest: 'donner' },
  { id: 'wind', n: 'Wind', b: [0, 1, 1], fest: 'wind' },
  { id: 'wasser', n: 'Wasser', b: [0, 1, 0], fest: 'tropfen' },
  { id: 'berg', n: 'Berg', b: [0, 0, 1], fest: 'stille' },
  { id: 'erde', n: 'Erde', b: [0, 0, 0] }
];
const GEGENSTAND = { s: 'Schraube', g: 'Gummi', m: 'Muttern', f: 'Filz', o: 'nichts' };
/* Klänge der Halle: Datei, Name auf der Tafel, Ort */
const DING = {
  donner: { n: 'Donner', d: 'donner', ort: 'tor' },
  wind: { n: 'Wind am Tor', d: 'wind', ort: 'tor' },
  tropfen: { n: 'Tropfen', d: 'tropfen', ort: 'eimer' },
  stille: { n: 'Stille' },
  bank: { n: 'Bank', d: 'bank', ort: 'bank' },
  fenster: { n: 'Fenster', d: 'fenster', ort: 'fenster' },
  eimer: { n: 'Zinkeimer', d: 'eimer', ort: 'eimer' },
  leinwand: { n: 'Leinwand', d: 'leinwand', ort: 'leinwand' },
  lampe: { n: 'Lampe', d: 'lampe', ort: 'lampe' },
  buehne: { n: 'Bühne', d: 'buehne', ort: 'buehne' },
  balken: { n: 'Gebälk', d: 'balken', ort: 'balken' },
  papier: { n: 'Notenblatt', d: 'papier', ort: 'fluegel' },
  deckel: { n: 'Tastendeckel', d: 'deckel', ort: 'fluegel' },
  k0: { n: 'Flügel 1', ort: 'fluegel' },
  k1: { n: 'Flügel 2', ort: 'fluegel' },
  k2: { n: 'Flügel 3', ort: 'fluegel' }
};
const ORTEN = [
  { d: 'wind', q: [0, -9.6, 1.6], hit: ['tor'], n: 'Wind', t: 'Der Wind fährt durch das offene Scheunentor.' },
  { d: 'kies', q: [-6.4, -2.6, 1.2], hit: ['tuer', 'fensterw'], n: 'Schritte draußen', t: 'Draußen geht jemand an der Seitentür vorbei.' },
  { d: 'bonbon', q: [-2.4, 0.6, 0.8], hit: ['bank5l', 'bank6l'], n: 'Bonbonpapier', t: 'In einer der vorderen Bänke links wickelt jemand ein Bonbon aus. Zu sehen ist niemand.' },
  { d: 'balken', q: [0.3, 0.4, 6.4], hit: ['balken'], n: 'Gebälk', t: 'Das Gebälk unter dem Dach arbeitet im Wind.' }
];
const WANN = [
  { d: 'regen', n: 'Regen auf dem Dach' },
  { d: 'tropfen', n: 'Tropfen im Eimer' },
  { d: 'donner', n: 'Donner' },
  { d: 'husten', n: 'Husten' }
];
const KOMP = [
  ['Wir', 'Wir haben die Klänge ausgesucht.'],
  ['Der Zufall', 'Die Münzen haben die Reihenfolge bestimmt.'],
  ['John Cage', 'Von ihm stammt das Verfahren.'],
  ['Niemand', 'Es ist einfach passiert.']
];
const SATZW = [
  ['im ersten Satz', 0],
  ['im zweiten Satz', 0],
  ['im dritten Satz', 1],
  ['in allen drei Sätzen', 1],
  ['in keinem', 0]
];
const FRAGEN = [
  'Welche Klänge aus eurem Raum habt ihr im dritten Satz zum ersten Mal bewusst gehört?',
  'Wind, Regen und Publikum kamen aus der App. Habt ihr in Satz I und II trotzdem 4′33″ aufgeführt?',
  'Was habt ihr beim Orakel entschieden, was die Münzen, was hat Cage festgelegt?',
  'Ist 4′33″ Musik? Nennt einen Grund dafür und einen dagegen.'
];
const HILFE = {
  ankunft: () => ['Geht nach vorn zur Bühne: Tippt auf den Boden, dann lauft ihr dorthin.', 'Tippt den Flügel an. Auf dem Notenpult steht die Partitur.'],
  satz1: () => ['Lest die Partitur auf dem Notenpult und beginnt mit Satz I.', 'Legt das iPad hin und nehmt die Hände weg. Die Uhr läuft nur, solange es niemand berührt.'],
  orten: () => [
    'Tippt unten einen Klang an und dreht euch langsam im Kreis. In Richtung der Quelle wird er lauter und heller.',
    'Schaut auch nach oben, nach hinten zum Tor und in die Bänke. Mit Kopfhörern geht es leichter.',
    'Der Wind kommt vom Scheunentor, die Schritte von der Seitentür links, das Bonbonpapier aus den vorderen Bänken links, das Knarren aus dem Gebälk über euch.'
  ],
  klavier: () => ['Hört erst den Zielklang, dann euren Ton. Klingt er metallisch, hölzern, klirrend oder ganz stumpf?', 'Metall fest zwischen den Saiten macht den Ton zur Glocke. Lose Muttern klirren mit. Gummi lässt nur einen kurzen, hohen Schlag übrig, Filz dämpft fast alles.', 'Ton ' + [0, 1, 2].map(i => i + 1 + ': ' + GEGENSTAND[ZIEL[i]]).join(', Ton ') + '.'],
  satz2: () => ['Auf dem Notenpult steht auch der zweite Satz. Tippt die Partitur an.', 'Achtet dieses Mal darauf, wann welcher Klang beginnt. Merkt es euch oder schreibt mit.'],
  wann: () => ['Erinnert euch an den Anfang: Was war zuerst da?', 'Bevor Tropfen im Eimer landen, muss es regnen.', 'Die Reihenfolge war: ' + S.plan2.map(i => WANN[i].n).join(', ') + '.'],
  sammeln: () => ['Tippt Dinge in der Halle an und hört, wie sie klingen: Bänke, Fenster, Lampen, Eimer, Leinwand, Bühne, Gebälk, Flügel.', 'Gefällt euch ein Klang, legt ihn mit dem Knopf unten auf die Tafel. Vier braucht ihr.'],
  orakel: () => ['Zählt, wie oft Kopf liegt. Einmal oder dreimal ergibt eine durchgezogene Linie, keinmal oder zweimal eine unterbrochene.', 'Der erste Wurf ist die unterste Linie. Baut das Zeichen von unten nach oben und sucht es auf der Tafel.'],
  satz3: () => ['Der dritte Satz beginnt wieder mit der Partitur auf dem Flügel.', 'Macht es euch bequem und schließt die Augen. Die App spielt nichts.'],
  was: () => ['Schreibt auf, was ihr in eurem Raum gehört habt. Auch leise Dinge zählen: Atem, Lüftung, Stühle, Schritte auf dem Gang.'],
  schrank: () => ['Der Notenschrank steht hinten rechts auf der Bühne. Tippt ihn an.', 'Überlegt, woher die Klänge in den drei Sätzen kamen. Welche hat jemand geplant?'],
  frei: () => ['Alle Aufgaben sind gelöst. Geht durch das große Scheunentor hinten hinaus, dort wartet der Schluss.']
};
const ZIEL = ['s', 'g', 'm']; // Zielpräparation der drei Saiten
const LEHR = () => `<h2>Für die Lehrkraft</h2><p><b>Prototyp.</b> Mit KI (Claude) erstellt, technisch geprüft, noch nicht mit Kursen erprobt.</p>
<h3>Worum es geht</h3><p>Klasse 11/12, etwa 35 Minuten Spiel, zwei bis vier Lernende an einem iPad. Die Gruppe führt John Cages 4′33″ in drei Sätzen selbst auf, präpariert dazwischen den Flügel und lässt Münzen über ein Stück entscheiden.</p>
<h3>Lernziel</h3><p>Die Schüler:innen können Cages erweiterten Musikbegriff am eigenen Spielverlauf erläutern, sodass sie begründet entscheiden, in welchem der drei Sätze sie 4′33″ tatsächlich aufgeführt haben.</p><p>Teilkompetenzen:</p><ul><li>Klänge nach Ort, Zeitpunkt und Herkunft bestimmen (Satz I bis III)</li><li>Klangfarben des präparierten Klaviers hörend unterscheiden und den Gegenständen zuordnen</li><li>eine Zufallsoperation ausführen und die Anteile von Komponist, Ausführenden und Zufall benennen</li></ul>
<h3>Einstellungen</h3><p>Dauer des dritten Satzes</p><div class="row">${[40, 80].map(s => `<button class="q" data-x="lang3" data-s="${s}" aria-pressed="${S.lang3 === s}">${s === 80 ? '1 Minute 20 (wie in der Partitur)' : '40 Sekunden'}</button>`).join('')}</div><p>Klänge in Satz I und II</p><div class="row">${[['leise', 0], ['deutlicher, für laute Räume', 1]].map(([n, s]) => `<button class="q" data-x="lauter" data-s="${s}" aria-pressed="${(S.lauter || 0) === s}">${n}</button>`).join('')}</div><p>Gruppengröße</p><div class="row">${[2, 3, 4].map(n => `<button class="q" data-x="n" data-n="${n}" aria-pressed="${S.n === n}">${n} Personen</button>`).join('')}</div>
<details><summary><b>Zu einer Station springen</b></summary><div class="row">${[['satz1', 'Satz I'], ['klavier', 'Flügel'], ['satz2', 'Satz II'], ['sammeln', 'Tafel'], ['satz3', 'Satz III'], ['schrank', 'Schrank']].map(([s, n]) => `<button class="q" data-x="sprung" data-s="${s}">${n}</button>`).join('')}</div></details>
<details><summary><b>Ablauf und Lösungen</b></summary><ol><li><b>Satz I</b> (33 Sekunden): Zu hören sind leiser Atem, Bankknarren, Bonbonpapier, Schritte draußen, das Gebälk, Wind und ganz fern ein Vogel. Berührt jemand das iPad, beginnt der Satz von vorn. Danach orten die Gruppen vier Klänge: Wind (Scheunentor), Schritte (Seitentür links), Bonbonpapier (vordere Bänke links), Gebälk (über den Köpfen).</li><li><b>Flügel</b>: Ton 1 Schraube, Ton 2 Gummi, Ton 3 lose Muttern. Der Filz bleibt übrig.</li><li><b>Satz II</b> (40 Sekunden): vier Klänge, jeder beginnt in einem anderen Zeitfenster. Die Reihenfolge wird bei jeder Gruppe neu gemischt${S.plan2 ? ', hier: ' + S.plan2.map(i => WANN[i].n).join(', ') : ''}.</li><li><b>Tafel und Orakel</b>: vier eigene Klänge sammeln, dann drei Münzen dreimal werfen. Einmal oder dreimal Kopf ergibt eine durchgezogene Linie, keinmal oder zweimal Kopf eine unterbrochene. Der erste Wurf liegt unten. Die Würfe sind echter Zufall.</li><li><b>Satz III</b>: Die App bleibt stumm. Gehört wird der eigene Raum, danach entsteht ein Hörprotokoll mit mindestens drei Klängen.</li><li><b>Notenschrank</b>: Angenommen werden „im dritten Satz“ und „in allen drei Sätzen“, beides mit Begründung.</li><li><b>Schluss</b>: Durch das Scheunentor geht es hinaus. Das Tor fällt zu, das Licht geht aus, und die Tafel „Ende“ erscheint. Von dort öffnet die Gruppe ihr Programm, auf der Rückseite stehen die Fragen für das Gespräch.</li></ol></details>
<h3>Die Schlussfrage</h3><p>Alle Klänge in Satz I und II sind geplant, auch das Atmen und das Bonbonpapier: Jemand hat sie ausgewählt, erzeugt und programmiert. Cage ging es um Klänge ohne Absicht. Deshalb schweigt die Halle im dritten Satz, und der Klassenraum übernimmt. Wer „in allen drei Sätzen“ antwortet, kann das ebenso begründen, denn der eigene Raum klang auch in Satz I und II mit.</p>
<h3>Auswertung im Plenum</h3><ol>${FRAGEN.map(t => `<li>${t}</li>`).join('')}</ol><details><summary><b>Mögliche Antworten</b></summary><ol><li>Lüftung, Stühle, Atem, Gang, Straße. Zum Vergleich lassen sich die Protokolle der Gruppen nebeneinanderlegen.</li><li>Dagegen spricht: Die Klänge waren geplant und kamen aus dem Lautsprecher. Dafür spricht: Der eigene Raum war immer mit zu hören, und niemand hat gespielt.</li><li>Die Gruppe hat vier Klänge gewählt, die Münzen haben Zeichen und Reihenfolge bestimmt. Von Cage stammt die Idee, Tabellen anzulegen und den Zufall daraus wählen zu lassen. Er sprach von Zufallsoperationen. In der europäischen Aleatorik wählen dagegen die Spielenden innerhalb vorgegebener Möglichkeiten.</li><li>Dafür: Die Partitur legt Dauer und Rahmen fest, Musik ist für Cage, was wir aufmerksam hören. Dagegen: Es fehlen gestaltete Töne, übrig bleibt eine Situation. Ziel ist eine begründete eigene Position.</li></ol></details>
<h3>Stolpersteine</h3><ul><li><b>4′33″ gilt als Witz.</b> Die Frage, ob das Musik ist, gehört ans Ende, wenn alle Protokolle vorliegen.</li><li><b>Zufall gilt als Beliebigkeit.</b> Der Vergleich zweier Gruppen hilft: gleiche Tafel, andere Würfe, anderes Stück.</li><li><b>Lautstärke.</b> Mehrere Gruppen in einem Raum stören einander in Satz I und II und bereichern Satz III. Kopfhörer lösen das. Am besten beginnen alle Gruppen den dritten Satz gemeinsam.</li></ul>
<h3>Ton: am besten mit Kopfhörern</h3><p>Die Klänge in Satz I und II sind mit Absicht sehr leise. Mit Kopfhörern sind sie auch in einem vollen Raum zu hören, und die Gruppen hören, aus welcher Richtung ein Klang kommt. Je iPad genügen zwei bis vier einfache Kopfhörer mit einem Verteiler, bei iPads ohne Klinkenbuchse dazu ein USB-C-Adapter. Die Hörprobe im Einstieg hilft beim Einstellen der Lautstärke. Ohne Kopfhörer sollte es im Raum still sein, sonst hilft oben die Einstellung „deutlicher“. Für den dritten Satz nehmen alle die Kopfhörer ab.</p>
<h3>Easter Egg: Popularmusik</h3><p>Am Fenster links neben dem Tisch hängt eine CD an einem Faden: Aphex Twin, „Drukqs“ (2001). Sie führt zum Eröffnungsstück „Jynweythek“ für präpariertes Klavier, als Link zur offiziellen Aufnahme auf YouTube. Die Klavierstücke des Albums entstanden mit computergesteuerten Instrumenten, darunter ein umgebautes Disklavier von Yamaha. Manche kennen die Lernenden aus kurzen Videos im Netz, „Avril 14th“ auch aus „Blame Game“ von Kanye West. Vergleichsauftrag: Cage ersetzte 1940 mit dem präparierten Klavier ein Schlagzeug. Welche Rolle spielt der Klang bei Aphex Twin? YouTube zeigt Werbung und eigene Vorschläge, darum vorher selbst ansehen und Autoplay ausschalten.</p>
<h3>Sachinformation</h3><p>John Cage (1912–1992) präparierte 1940 für einen Tanz von Syvilla Fort erstmals einen Flügel. Ab 1951 bestimmte er Töne, Dauern und Lautstärken mit Münzwürfen nach dem I Ging. 4′33″ spielte David Tudor am 29. August 1952 in der Maverick Concert Hall bei Woodstock zum ersten Mal. Über die Uraufführung sagte Cage, im ersten Satz habe man draußen den Wind gehört, im zweiten Regentropfen auf dem Dach, im dritten die Leute, die redeten oder hinausgingen. Wind und Regen im Spiel folgen diesem Bericht. Atem, Bänke, Bonbonpapier, Husten und die Schritte draußen sind dazu erfunden.</p><p>Der Tastendeckel zeigte die Sätze an: Nach der Partitur und nach Tudor war er während der Sätze geschlossen und dazwischen offen. Carolyn Brown, die dabei war, erinnerte es umgekehrt.</p>
<h3>Im Spiel vereinfacht</h3><ul><li>Die Halle ist der Maverick Concert Hall frei nachempfunden: Holzbau von 1916 mit Mansarddach und schweren Balken. Einrichtung, Notenschrank und Umgebung sind erfunden.</li><li>Satz I dauert 33 Sekunden und Satz III 1 Minute 20. So stehen die Zeiten in der gedruckten Partitur. Der Programmzettel von 1952 nennt andere: 30″, 2′23″ und 1′40″. Satz II ist im Spiel auf 40 Sekunden gekürzt.</li><li>Die Töne des Flügels sind berechnet: Ein Programm bildet drei schwingende Saiten nach, zwischen denen ein Gewicht, ein Dämpfer oder eine lose Mutter sitzt. Ein echter Flügel klingt reicher. Bitte keinen Schulflügel ohne Absprache präparieren.</li><li>Das I Ging arbeitet mit 64 Zeichen aus sechs Linien, das Spiel mit acht Zeichen aus drei Linien.</li><li>Wind, Regen, Atem und alle anderen Geräusche sind mit KI erzeugt (ElevenLabs). Das lässt sich im Gespräch nutzen: Hier hat nie jemand geatmet.</li><li>Das Programmheft ist erfunden, seine Angaben sind belegt.</li></ul>
<h3>Lehrplanbezug</h3><p>Thüringer Lehrplan Musik für das Gymnasium (2012), Qualifikationsphase, grundlegendes Anforderungsniveau: „ästhetische Werte zu erfassen, Werturteile zu bilden und zu begründen“ (S. 33), „ausgewählte Aspekte der Musikgeschichte bis zur Gegenwart […] im Entwicklungszusammenhang“ (S. 35 f.), „musikalische Eindrücke strukturieren und verbalisieren“ (S. 36).</p>
<h3>Quellen</h3><ul><li>John Cage Trust, johncage.org, Werkangaben zu „4′33″“ (Satzdauern) und „Bacchanale“ (Flügel, Preparation, Uraufführung), dazu Cages Text „How the Piano Came to Be Prepared“, abgerufen am 22. und 23.12.2026.</li><li>Museum of Modern Art, „There Will Never Be Silence. Scoring John Cage’s 4′33″“ (2013/14), Bildtexte mit Cages Bericht über die Uraufführung, abgerufen am 23.12.2026.</li><li>Edition Peters, Beschreibung der Ausgabe EP 6777 (Deckel zu Beginn und Ende der Sätze), alfred.com, abgerufen am 23.12.2026.</li><li>Kyle Gann: Cage Talk in Miami, kylegann.com (Programmzettel mit „4 Pieces“ und den Zeiten 30″, 2′23″, 1′40″, Tastendeckel, Carolyn Brown), abgerufen am 23.12.2026.</li><li>Kyle Gann: No Such Thing as Silence. John Cage’s 4′33″. New Haven: Yale University Press 2010. Programmfolge und Reaktionen nach dem Auszug bei barnesandnoble.com und der Zusammenfassung auf newmusicbuff.com, abgerufen am 23.12.2026.</li><li>NPR, „The Story of 4′33″“ (2000), abgerufen am 22.12.2026.</li><li>John Cage: Silence. Lectures and Writings. Middletown: Wesleyan University Press 1961.</li><li>Wikipedia (engl.), „Music of Changes“, „Number Pieces“, „4′33″“ und „Maverick Concert Hall“, abgerufen am 22. und 23.12.2026.</li><li>Zu Aphex Twin: Wikipedia (engl.), „Drukqs“ und „Computer Controlled Acoustic Instruments pt2“; AllMusic, Besprechung von Paul Simpson (Prepared Piano in „Jynweythek“); YouTube, „Jynweythek“, Kanal Aphex Twin – Topic (Warp Records), abgerufen am 23.12.2026.</li><li>Robert Rauschenberg Foundation: White Paintings (1951), abgerufen am 22.12.2026.</li><li>Musik um uns, Lehrerband Sekundarbereich II, Abschnitt zu I Ging, 4′33″ und schalltotem Raum.</li><li>Töne des Flügels: eigene Berechnung nach dem Ansatz von Stefan Bilbao und John ffitch, „Prepared Piano Sound Synthesis“ (DAFx 2006). Geräusche: mit ElevenLabs erzeugt.</li><li>3D: eigene Modelle, mit Blender (Cycles) beleuchtet. Bäume mit ez-tree (Daniel Greenheck, MIT-Lizenz), Waldboden aus „Phalzer Forest 01“ und Rinde „Bark Brown 02“ (Poly Haven, CC0), weitere Rinden von texturecan.com. Darstellung mit three.js (MIT-Lizenz).</li></ul>
<h3>Daten</h3><p>Der Spielstand mit dem Hörprotokoll bleibt auf diesem Gerät. Nichts wird übertragen. Bitte keine Namen in das Protokoll schreiben.</p>
<div class="row"><button data-x="zu">Schließen</button><button class="q" data-x="neu">Spiel neu starten</button>${KT_KNOPF}</div>`;

/* ---------- Kamera, Ansichten, Eingabe ---------- */
const RC = new THREE.Raycaster(),
  TW = [],
  HIT = [],
  H = {};
const Q = (x, y) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x || 0, y || 0, 0, 'YXZ'));
const lookQ = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
const tw = (d, f, done) => TW.push({ t: 0, d, f, done });
const B = (x, y, z) => V(x, z, -y); // Hallenmaße (Blender) -> Szene
const FL = { x: -1.25, y: 6.35, h: 0.56 }, // Flügel
  fl = (x, y, z) => B(FL.x + y, FL.y - x, FL.h + z);
const VIEW = {
  fluegel: { p: fl(0.42, -0.86, 1.62), l: fl(0.02, 0.36, 0.93), b: 1.55, h: 0.8 },
  tisch: { p: B(-2.93, 1.72, 1.74), l: B(-2.93, 2.68, 0.77), b: 1.42, h: 0.86 },
  schrank: { p: B(3.62, 6.2, 1.95), l: B(3.86, 8.5, 1.52), b: 1.5, h: 2.0 },
  leinwand: { p: B(3.2, -1.35, 1.6), l: B(5.24, -1.286, 1.53), b: 1.4, h: 1.4 },
  kiste: { p: B(0.61, 4.83, 1.6), l: B(0.62, 5.15, 1.085), b: 0.44, h: 0.3 },
  /* nur am Handy: Tafel und Münzen für sich, damit alles lesbar ist */
  tafel: { p: B(-3.13, 2.36, 1.95), l: B(-3.13, 2.7, 0.773), b: 0.88, h: 0.58 },
  muenzen: { p: B(-2.45, 2.02, 1.7), l: B(-2.45, 2.73, 0.8), b: 0.46, h: 0.5 }
};
let tischTeil = 'tafel'; // was das Handy am Tisch gerade zeigt
const HOME = B(0, -6.1, 1.62);
let mode = 'raum',
  busy = 0,
  yaw = 0,
  pitch = 0.02,
  camP = HOME.clone(),
  camQ = Q(pitch, yaw),
  camTw = 0,
  sitzt = 0;
const handy = () => Math.min(innerWidth, innerHeight) < 600,
  gestuft = () => handy() || CAM.aspect < 1.2,
  ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function ansicht(n) {
  const v = VIEW[n === 'tisch' && handy() ? tischTeil : n];
  if (!gestuft()) return { p: v.p.clone(), q: lookQ(v.p, v.l) };
  const HH = innerHeight,
    oben = n === 'tisch' && ab('orakel') && HH > 500 ? 152 : 60, // Platz für die Zeichenleiste
    unten = handy() ? (HH < 500 ? 88 : 150) : 160,
    tv = Math.tan((CAM.fov * PI) / 360),
    frei = Math.max(0.5, (HH - oben - unten) / HH),
    d = Math.max(v.h / 2 / (tv * frei), v.b / 2 / (tv * CAM.aspect)) * 1.04,
    p = v.l.clone().addScaledVector(v.p.clone().sub(v.l).normalize(), d),
    q = lookQ(p, v.l);
  p.addScaledVector(V(0, 1, 0).applyQuaternion(q), -((unten - oben) / HH) * d * tv);
  return { p, q };
}
function fly(p, q, d, done) {
  const p0 = camP.clone(),
    q0 = camQ.clone();
  camTw++;
  tw(
    ruhig() ? 0.05 : d || 0.9,
    k => {
      const e = ease(k);
      camP.lerpVectors(p0, p, e);
      camQ.slerpQuaternions(q0, q, e);
    },
    () => {
      camTw--;
      done && done();
    }
  );
}
/* unsichtbare Trefferflächen; at = Ansicht, in der sie gelten */
function hit(id, x0, x1, y0, y1, z0, z1, o = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), HITM);
  m.position.copy(B((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  m.visible = false;
  m.userData = Object.assign({ id, at: 'raum', pri: 0 }, o);
  m.updateMatrixWorld();
  HIT.push(m);
  H[id] = m;
  return m;
}
const HITM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function strahl(e) {
  const r = cv.getBoundingClientRect();
  RC.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1), CAM);
  return RC;
}
const treffer1 = e => {
  strahl(e);
  return RC.intersectObjects(
    HIT.filter(o => o.userData.at === mode && o.userData.aus !== 1),
    false
  ).sort((a, b) => (b.object.userData.pri || 0) - (a.object.userData.pri || 0) || a.distance - b.distance)[0];
};
/* Kleine Dinge dürfen mit dem Finger knapp verfehlt werden */
const KLEINES = /^(eimer|lampe|kiste|muenzen|partitur|schranktuer|programm|scheibe)/;
let letzterTipp = { t: 0, x: 0, y: 0 },
  gehtLos = 0;
function tap(e) {
  if (GANG.an) return eile();
  if (satz.an) return;
  const jetzt = e.timeStamp,
    zweimal = jetzt - letzterTipp.t < 330 && Math.hypot(e.clientX - letzterTipp.x, e.clientY - letzterTipp.y) < 36;
  letzterTipp = { t: zweimal ? 0 : jetzt, x: e.clientX, y: e.clientY };
  if (zweimal) {
    clearTimeout(gehtLos);
    if (!camTw) return doppelt(e.clientX, e.clientY);
  }
  if (busy) return;
  const zt = mode === 'raum' && zielTipp(e.clientX, e.clientY);
  if (zt) return tippen(zt);
  let h = treffer1(e);
  if (e.pointerType === 'touch' && !(h && KLEINES.test(h.object.userData.id)))
    for (let i = 0; i < 8 && Z.z < 2; i++) {
      const n = treffer1({ clientX: e.clientX + 17 * Math.cos((i * PI) / 4), clientY: e.clientY + 17 * Math.sin((i * PI) / 4) });
      if (n && KLEINES.test(n.object.userData.id)) {
        h = n;
        break;
      }
    }
  if (h) return tippen(h.object.userData.id, h);
  strahl(e);
  if (mode === 'raum' && !camTw) {
    const o = RC.ray.origin,
      d = RC.ray.direction;
    if (d.y < -0.05) {
      const auf = h => {
        const t = (h - o.y) / d.y;
        return [o.x + d.x * t, -(o.z + d.z * t)];
      };
      const b = auf(0.56),
        f = auf(0),
        ziel = o.y > 0.6 && b[1] > KANTE && Math.abs(b[0]) < 5.4 ? [b[0], Math.max(4.75, b[1])] : [f[0], Math.min(4.4, f[1])],
        los = () => {
          if (busy || camTw || mode !== 'raum' || satz.an) return;
          zoomAus();
          hin(...ziel);
        };
      /* mit dem Finger kurz warten, ob ein Doppeltipp daraus wird */
      clearTimeout(gehtLos);
      if (e.pointerType === 'touch') gehtLos = setTimeout(los, 260);
      else los();
    }
  }
}
/* Näher heran: mit zwei Fingern (am Rechner mit dem Mausrad) den Bildausschnitt vergrößern */
const Z = { z: 1, x: 0.5, y: 0.5 };
function zoomSet() {
  const weg = $('weg');
  if (weg && weg.hidden !== Z.z <= 1.02) weg.hidden = Z.z <= 1.02;
  if (Z.z <= 1.001) {
    Z.z = 1;
    Z.x = Z.y = 0.5;
    if (CAM.view && CAM.view.enabled) CAM.clearViewOffset();
    return;
  }
  const W = innerWidth,
    HH = innerHeight,
    h = 0.5 / Z.z;
  Z.x = klemm(Z.x, h, 1 - h);
  Z.y = klemm(Z.y, h, 1 - h);
  CAM.setViewOffset(W, HH, (Z.x - h) * W, (Z.y - h) * HH, W / Z.z, HH / Z.z);
}
function zoomUm(f, sx, sy) {
  const u = sx / innerWidth - 0.5,
    v = sy / innerHeight - 0.5,
    px = Z.x + u / Z.z,
    py = Z.y + v / Z.z;
  Z.z = klemm(Z.z * f, 1, handy() ? 7 : 5);
  Z.x = px - u / Z.z;
  Z.y = py - v / Z.z;
  zoomSet();
}
/* Doppeltipp: an dieser Stelle näher heran, noch einmal: wieder ganz */
function doppelt(x, y) {
  if (Z.z > 1.25) return zoomAus();
  let alt = 1;
  tw(0.35, k => {
    const z = 1 + ((handy() ? 3 : 2.4) - 1) * ease(k);
    zoomUm(z / alt, x, y);
    alt = z;
  });
}
function schwenk(dx, dy) {
  Z.x -= dx / innerWidth / Z.z;
  Z.y -= dy / innerHeight / Z.z;
  zoomSet();
}
function zoomAus() {
  if (Z.z === 1) return;
  const z0 = Z.z,
    x0 = Z.x,
    y0 = Z.y;
  tw(0.45, k => {
    const e = ease(k);
    Z.z = z0 + (1 - z0) * e;
    Z.x = x0 + (0.5 - x0) * e;
    Z.y = y0 + (0.5 - y0) * e;
    zoomSet();
  });
}
/* Fingersteuerung für flache Bilder: zwei Finger, Mausrad und Doppeltipp zoomen, ein Finger schiebt */
function finger(el, o) {
  const P = new Map();
  let alt = null,
    weg = 0,
    tipp = { t: 0 };
  el.onpointerdown = e => {
    if (e.isPrimary) P.clear();
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      el.setPointerCapture(e.pointerId);
    } catch (x) {}
    if (P.size === 1) weg = 0;
    alt = null;
  };
  el.onpointermove = e => {
    const p = P.get(e.pointerId);
    if (!p || (e.pointerType === 'mouse' && !e.buttons)) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    weg += Math.abs(dx) + Math.abs(dy);
    if (P.size > 1) {
      const [a, b] = [...P.values()],
        d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        mx = (a.x + b.x) / 2,
        my = (a.y + b.y) / 2;
      if (alt) {
        o.zoom(d / alt.d, mx, my);
        o.schub(mx - alt.mx, my - alt.my);
      }
      alt = { d, mx, my };
      weg = 99;
    } else if (weg > 9) o.schub(dx, dy);
  };
  const los = e => {
    const n = P.size;
    P.delete(e.pointerId);
    alt = null;
    o.ende && o.ende();
    return n;
  };
  el.onpointerup = e => {
    if (los(e) > 1 || weg > 9) return;
    const t = e.timeStamp;
    if (t - tipp.t < 330 && Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) < 36) {
      tipp = { t: 0 };
      return o.doppelt(e.clientX, e.clientY);
    }
    tipp = { t, x: e.clientX, y: e.clientY };
    o.tipp && o.tipp(e);
  };
  el.onpointercancel = los;
  el.onwheel = e => {
    e.preventDefault();
    o.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY);
  };
}
/* ein Bild füllt den Schirm und lässt sich heranholen und verschieben; mitte = Bildstelle, die zuerst zu sehen ist */
function bildFinger(img, mitte = 0.5, mass = null, tipp = null) {
  let s = 1,
    x = null,
    y = 0;
  const setz = () => {
      const W = innerWidth,
        HH = innerHeight,
        [nb, nh] = mass || [img.naturalWidth, img.naturalHeight],
        k = Math.max(W / nb, HH / nh) * s,
        b = nb * k,
        h = nh * k;
      if (x == null) {
        x = W / 2 - b * mitte;
        y = (HH - h) / 2;
      }
      x = klemm(x, W - b, 0);
      y = klemm(y, HH - h, 0);
      img.style.cssText = `position:absolute;left:0;top:0;width:${b}px;height:${h}px;max-width:none;object-fit:fill;animation:none;transform:translate(${x}px,${y}px)`;
    },
    zoom = (f, mx, my) => {
      if (x == null) setz();
      const n = klemm(s * f, 1, 5);
      x = mx - ((mx - x) * n) / s;
      y = my - ((my - y) * n) / s;
      s = n;
      setz();
    };
  img.draggable = false;
  finger(img, {
    zoom,
    schub: (dx, dy) => {
      if (x == null) setz();
      x += dx;
      y += dy;
      setz();
    },
    doppelt: (mx, my) => zoom(s > 1.25 ? 1 / s : 2.4, mx, my),
    tipp
  });
  if (mass) setz();
  const neu = () => (img.isConnected ? setz() : removeEventListener('resize', neu));
  addEventListener('resize', neu);
}
const PT = new Map();
let zwei = null;
cv.addEventListener('pointerdown', e => {
  if (!satz.an) audio();
  if (e.isPrimary) {
    PT.clear();
    zwei = null;
  }
  PT.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0 });
  try {
    cv.setPointerCapture(e.pointerId);
  } catch (x) {}
  if (PT.size > 1) {
    zwei = null;
    PT.forEach(q => (q.multi = 1));
  }
});
cv.addEventListener('pointermove', e => {
  const p = PT.get(e.pointerId);
  if (!p) return;
  if (e.pointerType === 'mouse' && !e.buttons) return PT.delete(e.pointerId);
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  p.m += Math.abs(dx) + Math.abs(dy);
  if (satz.an) return;
  if (PT.size > 1) {
    const [a, b] = [...PT.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y),
      mx = (a.x + b.x) / 2,
      my = (a.y + b.y) / 2;
    if (zwei && zwei.d > 0 && d > 0 && !camTw) {
      zoomUm(d / zwei.d, mx, my);
      schwenk(mx - zwei.mx, my - zwei.my);
    }
    zwei = { d, mx, my };
    return;
  }
  if (p.multi) return;
  if (mode !== 'raum') {
    if (Z.z > 1.02) {
      if (p.m > 9) schwenk(dx, dy);
      return;
    }
    if (!p.weg && p.m > 90 && !busy) {
      p.weg = 1;
      zurueck();
    }
    return;
  }
  if (p.m > 9 && (!camTw || GANG.an)) {
    GANG.frei = 1; // wer sich selbst umsieht, behält beim Gehen den Blick
    yaw += (dx * 0.0046) / Z.z;
    pitch = klemm(pitch + (dy * 0.0046) / Z.z, -1.15, 1.25);
  }
});
const losgelassen = e => {
  const p = PT.get(e.pointerId);
  PT.delete(e.pointerId);
  if (PT.size < 2) zwei = null;
  return p;
};
cv.addEventListener('pointerup', e => {
  const p = losgelassen(e);
  if (p && !p.multi && !p.weg && p.m <= 9) tap(e);
});
cv.addEventListener('pointercancel', losgelassen);
cv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    if (!satz.an) zoomUm(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY);
  },
  { passive: false }
);
cv.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === 'Escape') {
    if (!$('ov').hidden) !ovFest && ovZu();
    else zurueck();
  } else if (mode === 'raum' && $('ov').hidden && !satz.an) {
    if (e.key === 'ArrowLeft') yaw += 0.2;
    if (e.key === 'ArrowRight') yaw -= 0.2;
    if (e.key === 'ArrowUp') pitch = Math.min(1.25, pitch + 0.12);
    if (e.key === 'ArrowDown') pitch = Math.max(-1.15, pitch - 0.12);
  }
});
function resize() {
  const w = innerWidth,
    h = innerHeight;
  R.setPixelRatio(DPR);
  R.setSize(w, h, false);
  CAM.aspect = w / h;
  CAM.fov = w / h < 0.8 ? 78 : w / h < 1.25 ? 72 : 64;
  Z.z = 1;
  zoomSet();
  CAM.updateProjectionMatrix();
  if (mode !== 'raum') {
    const z = ansicht(mode);
    camP.copy(z.p);
    camQ.copy(z.q);
  }
  if (SB.an) saitenUi();
}
addEventListener('resize', resize);

/* ---------- Gehen: zu Fuß durch die Halle ----------
   Maße wie in der Halle: x nach rechts, y vom Tor zur Bühne. Der Weg führt um Bänke und Möbel herum. */
const AUGE = 1.62,
  KANTE = 4.6, // Vorderkante der Bühne
  BUEHNE = 0.56,
  STUFEN3D = [-4.75, -3.75], // die Stufen links
  bankY = r => -6.75 + r * 1.17;
const STEHT = [
  [-3.7, -2.2, 2.3, 3.14], // Tisch
  [1.37, 1.73, 3.24, 3.6], // Eimer
  [-1.3, 0.92, 5.5, 7.15], // Flügel
  [-1.92, -1.52, 6, 6.66], // Klavierbank
  [0.36, 0.88, 5, 5.33], // Hocker mit der Kiste
  [3.22, 4.5, 8.38, 8.95] // Notenschrank
];
for (let r = 0; r < 8; r++) for (const s of r < 7 ? [-1, 1] : [1]) STEHT.push([s * 2.72 - 1.64, s * 2.72 + 1.64, bankY(r) - 0.15, bankY(r) + 0.36]);
/* Raster mit 10 cm, frei ist eine Zelle mit 20 cm Abstand zu allem */
const RA = 0.1,
  RX = 99,
  RY = 175,
  RX0 = -4.9,
  RY0 = -9.1,
  RFREI = new Uint8Array(RX * RY),
  RENG = new Float32Array(RX * RY);
for (let j = 0; j < RY; j++)
  for (let i = 0; i < RX; i++) {
    const x = RX0 + i * RA,
      y = RY0 + j * RA;
    let d = 9;
    for (const [a, b, c, e] of STEHT) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - y, 0, y - e)));
    RFREI[j * RX + i] = d > 0.2 ? 1 : 0;
    RENG[j * RX + i] = d < 0.45 ? 1.5 : 1; // lieber etwas Abstand halten
  }
const oben = y => y >= KANTE;
function bodenHoehe(x, y) {
  if (oben(y)) return BUEHNE;
  if (x > STUFEN3D[0] - 0.1 && x < STUFEN3D[1] + 0.1) return y > 4.28 ? 0.375 : y > 3.98 ? 0.19 : 0;
  return 0;
}
/* nächste freie Stelle, auf derselben Höhe wie der Wunschpunkt */
function freieStelle(x, y, hoch = oben(y)) {
  let best = null;
  for (let j = 0; j < RY; j++)
    for (let i = 0; i < RX; i++) {
      if (!RFREI[j * RX + i]) continue;
      const u = RX0 + i * RA,
        v = RY0 + j * RA;
      if (oben(v) !== hoch) continue;
      const d = (u - x) * (u - x) + (v - y) * (v - y);
      if (!best || d < best[2]) best = [u, v, d];
    }
  return [best[0], best[1]];
}
/* kürzester Weg im Raster (A*), danach gerade gezogen und an den Ecken gerundet */
function wegSuchen(a, z) {
  const zelle = p => Math.round((klemm(p[1], RY0, RY0 + (RY - 1) * RA) - RY0) / RA) * RX + Math.round((klemm(p[0], RX0, RX0 + (RX - 1) * RA) - RX0) / RA),
    A = zelle(a),
    Zl = zelle(z),
    G = new Float64Array(RX * RY).fill(1e9),
    ZU = new Uint8Array(RX * RY),
    VON = new Int32Array(RX * RY).fill(-1),
    ort = k => [RX0 + (k % RX) * RA, RY0 + Math.floor(k / RX) * RA],
    H1 = k => Math.hypot(ort(k)[0] - z[0], ort(k)[1] - z[1]),
    heap = [[H1(A), A]];
  const rein = e => {
      let i = heap.push(e) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    },
    raus = () => {
      const e = heap[0],
        l = heap.pop();
      if (heap.length) {
        heap[0] = l;
        let i = 0;
        for (;;) {
          let k = 2 * i + 1;
          if (k >= heap.length) break;
          if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
          if (heap[i][0] <= heap[k][0]) break;
          [heap[k], heap[i]] = [heap[i], heap[k]];
          i = k;
        }
      }
      return e;
    };
  if (A === Zl) return [a, z]; // steht schon dort
  G[A] = 0;
  while (heap.length) {
    const k = raus()[1];
    if (k === Zl) break;
    if (ZU[k]) continue;
    ZU[k] = 1;
    const i = k % RX,
      j = (k / RX) | 0;
    for (let dj = -1; dj < 2; dj++)
      for (let di = -1; di < 2; di++) {
        if (!di && !dj) continue;
        const u = i + di,
          v = j + dj,
          n = v * RX + u;
        if (u < 0 || v < 0 || u >= RX || v >= RY || !RFREI[n] || ZU[n]) continue;
        if (di && dj && (!RFREI[j * RX + u] || !RFREI[v * RX + i])) continue;
        const y0 = RY0 + j * RA,
          y1 = RY0 + v * RA,
          x = RX0 + u * RA,
          stufe = oben(y0) !== oben(y1) ? (x >= STUFEN3D[0] && x <= STUFEN3D[1] ? 0.3 : 3.2) : 0, // ohne Stufen auf die Bühne steigen: geht, ist aber ein großer Schritt
          g = G[k] + Math.hypot(di, dj) * RA * RENG[n] + stufe;
        if (g < G[n]) {
          G[n] = g;
          VON[n] = k;
          rein([g + H1(n), n]);
        }
      }
  }
  let R = [];
  if (VON[Zl] >= 0 || Zl === A) for (let k = Zl; k >= 0; k = VON[k]) R.push(ort(k));
  R = R.length ? R.reverse() : [a, z];
  R[0] = a;
  R[R.length - 1] = z;
  /* gerade ziehen */
  const treppe = R.some((p, i) => i && oben(p[1]) !== oben(R[i - 1][1]) && p[0] >= STUFEN3D[0] && p[0] <= STUFEN3D[1]),
    sicht = (p, q) => {
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05);
      let vor = oben(p[1]);
      for (let i = 1; i <= n; i++) {
        const x = p[0] + ((q[0] - p[0]) * i) / n,
          y = p[1] + ((q[1] - p[1]) * i) / n;
        if (i < n && !RFREI[zelle([x, y])]) return false;
        if (oben(y) !== vor) {
          if (treppe && (x < STUFEN3D[0] || x > STUFEN3D[1])) return false;
          vor = oben(y);
        }
      }
      return true;
    };
  const P = [R[0]];
  for (let i = 0; i < R.length - 1; ) {
    let k = R.length - 1;
    while (k > i + 1 && !sicht(R[i], R[k])) k--;
    P.push(R[k]);
    i = k;
  }
  return P;
}
/* Punktfolge -> dichte, gerundete Bahn mit Bodenhöhe */
function bahn(P) {
  let D = [];
  const d = 0.06;
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(l / d));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) D.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const mittel = (F, w) => F.map((_, i) => {
    const r = Math.min(w, i, F.length - 1 - i);
    let s = 0;
    for (let k = i - r; k <= i + r; k++) s += F[k];
    return s / (2 * r + 1);
  });
  for (let q = 0; q < 2; q++) {
    const X = mittel(D.map(p => p[0]), 5),
      Y = mittel(D.map(p => p[1]), 5);
    D = D.map((_, i) => [X[i], Y[i]]);
  }
  const Hh = mittel(D.map(p => (p[1] < -9.35 ? -0.2 : bodenHoehe(p[0], p[1]))), 5);
  let s = 0;
  return D.map((p, i) => {
    if (i) s += Math.hypot(p[0] - D[i - 1][0], p[1] - D[i - 1][1]);
    return [p[0], p[1], Hh[i], s];
  });
}
const GANG = { an: 0 };
function bahnPunkt(s) {
  const P = GANG.P;
  let i = GANG.i || 0;
  if (P[i][3] > s) i = 0;
  while (i < P.length - 2 && P[i + 1][3] < s) i++;
  GANG.i = i;
  const a = P[i],
    b = P[Math.min(i + 1, P.length - 1)],
    k = b[3] > a[3] ? klemm((s - a[3]) / (b[3] - a[3]), 0, 1) : 0;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/* Schritte: Dielen, hohle Bühne, draußen Gras; ab und zu knarrt ein Brett */
let fuss = 0,
  letzterTritt = -1,
  knarrtIn = 4;
function tritt(x, y, k = 1) {
  fuss ^= 1;
  const pan = fuss ? 0.12 : -0.12,
    z = () => 0.85 + Math.random() * 0.3;
  if (y < -9.35) return spiele('gras', { teil: zufall(5), laut: 0.3 * k * z(), pan, hall: 0, hoehe: 0.94 + Math.random() * 0.12 });
  let t = zufall(14);
  if (t === letzterTritt) t = (t + 5) % 14;
  letzterTritt = t;
  const hoch = y > KANTE - 0.15;
  spiele('gang', { teil: t, laut: 0.48 * k * z(), pan, hall: hoch ? 0.55 : 0.35, hoehe: (hoch ? 0.88 : 0.98) + Math.random() * 0.07 });
  if (hoch) spiele('buehne', { laut: 0.045 * k * z(), pan, hall: 0.5, hoehe: 0.8 + Math.random() * 0.12 });
  if (--knarrtIn <= 0) {
    knarrtIn = 4 + zufall(7);
    spiele('diele', { teil: zufall(4), laut: 0.11 * k * z(), pan, hall: 0.4, wann: 0.06, hoehe: 0.9 + Math.random() * 0.2 });
  }
}
/* Losgehen. o: { P: feste Punkte statt eines Ziels, blick: Richtung am Ende, unterwegs(y, Rest), done } */
let gangNr = 0;
function gangAus() {
  gangNr++;
  if (!GANG.an) return;
  GANG.an = 0;
  camTw--;
  busy--;
}
function laufe(ziel, o = {}) {
  zoomAus();
  busy++;
  camTw++;
  const nr = ++gangNr,
    ende = () => {
      camTw--;
      busy--;
      if (nr === gangNr) o.done && o.done();
    };
  let a;
  if (sitzt) a = [HOME.x, -HOME.z + 0.63];
  else a = freieStelle(camP.x, -camP.z, camP.y > 1.9 || (mode !== 'raum' && VIEW[mode] && -VIEW[mode].l.z > KANTE));
  if (sitzt) a = freieStelle(a[0], a[1]);
  const P = bahn(o.P ? [a, ...wegSuchen(a, o.P[0]).slice(1), ...o.P.slice(1)] : wegSuchen(a, ziel)),
    L = P[P.length - 1][3],
    E = P[P.length - 1];
  HOME.copy(B(E[0], E[1], E[2] + AUGE));
  if (ruhig()) {
    /* wenig Bewegung gewünscht: ankommen ohne Fahrt */
    [0, 0.45, 0.9].forEach(t => setTimeout(() => tritt(E[0], E[1], 0.8), t * 1000));
    sitzt = 0;
    if (o.blick != null) yaw = o.blick;
    pitch = 0.01;
    return tw(
      0.12,
      () => {
        camP.copy(HOME);
        camQ.copy(Q(pitch, yaw));
      },
      ende
    );
  }
  const los = () => {
    if (nr !== gangNr) return ende();
    Object.assign(GANG, { an: 1, P, L, s: 0, i: 0, v: 0, ph: 0.55, eile: 0, frei: 0, richt: null, blick: o.blick, unterwegs: o.unterwegs, v0: L < 3 ? 1.05 : L < 7 ? 1.28 : 1.45, done: ende });
    if (L > 4 && (S.gelesen.eile || 0) < 2) {
      S.gelesen.eile = (S.gelesen.eile || 0) + 1;
      const h = 'Noch ein Tipp, und ihr geht schneller.';
      say(h);
      setTimeout(() => $('txt').textContent === h && say(''), 2600);
    }
  };
  /* erst aufrichten oder aufstehen */
  const auf = B(a[0], a[1], bodenHoehe(a[0], a[1]) + AUGE),
    d = camP.distanceTo(auf);
  if (sitzt) spiele('knarz', { teil: 2, laut: 0.16, hall: 0.4 });
  sitzt = 0;
  if (d < 0.08) return los();
  const v = V(0, 0, -1).applyQuaternion(camQ);
  yaw = Math.atan2(-v.x, -v.z);
  pitch = klemm(Math.asin(klemm(v.y, -1, 1)) * 0.35, -0.3, 0.3);
  fly(auf, Q(pitch, yaw), klemm(d * 0.9, 0.45, 1), los);
}
const eile = () => (GANG.eile = 1);
/* sofort am Ziel (Tests) */
function gangSofort() {
  const E = GANG.P[GANG.P.length - 1];
  GANG.an = 0;
  HOME.copy(B(E[0], E[1], E[2] + AUGE));
  if (GANG.blick != null) yaw = GANG.blick;
  pitch = 0.01;
  camP.copy(HOME);
  camQ.copy(Q(pitch, yaw));
  GANG.done();
}
const dreh = (von, nach) => Math.atan2(Math.sin(nach - von), Math.cos(nach - von));
function laufen(dt) {
  const g = GANG;
  if (!g.an) return;
  const p = bahnPunkt(g.s),
    q = bahnPunkt(Math.min(g.L, g.s + 0.9)),
    rest = g.L - g.s;
  /* der Blick folgt dem Weg, solange niemand selbst zieht */
  let fehl = 0;
  if (!g.frei) {
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.12) g.richt = Math.atan2(-(q[0] - p[0]), q[1] - p[1]);
    if (rest < 1.1 && g.blick != null) g.richt = g.blick;
    if (g.richt != null) {
      fehl = dreh(yaw, g.richt);
      yaw += klemm(fehl * (1 - Math.exp(-dt * 3.2)), -1.75 * dt, 1.75 * dt);
    }
    pitch += ((rest < 1.1 ? 0.01 : -0.05) - pitch) * (1 - Math.exp(-dt * 1.6));
  }
  /* erst umdrehen, dann gehen; am Ziel auslaufen */
  const soll = Math.min(g.v0 * (g.eile ? 2.2 : 1), Math.sqrt(2.6 * Math.max(0, rest)) + 0.1) * (g.frei ? 1 : klemm(1.35 - Math.abs(fehl) * 1.05, 0.06, 1));
  g.v += klemm(soll - g.v, -3.4 * dt, 2.1 * dt);
  const weit = Math.min(rest, g.v * dt);
  g.s += weit;
  const lang = klemm(0.46 + g.v * 0.17, 0.5, 0.95), // Schrittlänge wächst mit dem Tempo
    vor = g.ph;
  g.ph += weit / lang;
  const n = bahnPunkt(g.s),
    vf = klemm(g.v / 1.3, 0, 1.15);
  if (Math.floor(g.ph) > Math.floor(vor)) tritt(n[0], n[1], 0.75 + 0.25 * vf);
  const auf = -Math.cos(2 * PI * g.ph) * 0.015 * vf,
    seit = Math.sin(PI * g.ph) * 0.01 * vf;
  camP.copy(B(n[0], n[1], n[2] + AUGE + auf));
  camP.x += Math.cos(yaw) * seit;
  camP.z -= Math.sin(yaw) * seit;
  camQ.copy(Q(pitch + Math.sin(2 * PI * g.ph) * 0.0012 * vf, yaw));
  g.unterwegs && g.unterwegs(n[1], g.L - g.s);
  if (g.L - g.s < 0.012) {
    g.an = 0;
    tritt(n[0], n[1], 0.55);
    HOME.copy(B(n[0], n[1], n[2] + AUGE));
    g.done();
  }
}
/* Ein Tipp auf den Boden */
function hin(x, y) {
  const z = freieStelle(x, y);
  laufe(z);
}
/* In Reihe r Platz nehmen, sx = -1 links, 1 rechts */
function setzen(r, sx, done) {
  const fertig = () => {
    sitzt = 1;
    HOME.copy(B(sx * 2.1, bankY(r) + 0.05, 1.18));
    const l = B(-0.3, 6.3, 1.5);
    yaw += dreh(yaw, Math.atan2(-(l.x - HOME.x), -(l.z - HOME.z)));
    pitch = 0.03;
    busy++;
    spiele('sitz', { laut: 0.3, hall: 0.35, wann: ruhig() ? 0 : 0.35 });
    fly(HOME.clone(), Q(pitch, yaw), 1.5, () => {
      busy--;
      done && done();
    });
  };
  mode = 'raum';
  if (sitzt && Math.abs(HOME.x - sx * 2.1) < 0.1 && Math.abs(-HOME.z - bankY(r) - 0.05) < 0.1) {
    /* sitzt schon dort */
    const l = B(-0.3, 6.3, 1.5);
    yaw += dreh(yaw, Math.atan2(-(l.x - HOME.x), -(l.z - HOME.z)));
    pitch = 0.03;
    return fly(HOME.clone(), Q(pitch, yaw), 0.9, done);
  }
  const p = [sx * 2.1, bankY(r) + 0.68];
  laufe(p, { blick: Math.atan2(-(-0.3 - p[0]), 6.3 - p[1]), done: fertig });
}
/* Standplätze vor den Nahansichten */
const STAND = { fluegel: [-2.3, 5.7], tisch: [-2.93, 1.9], schrank: [3.62, 6.6], leinwand: [3.2, -1.36], kiste: [0.62, 4.72], tafel: [-2.93, 1.9], muenzen: [-2.6, 1.9] };

/* ---------- Spielstand ---------- */
const IM_KT = /^#kt$/i.test(location.hash),
  KT_KNOPF = IM_KT ? '<button class="q" data-x="kt">Zurück zum Klangtresor</button>' : '';
const KEY = 'klangtresor-woodstock-v1';
const fresh = () => ({
  on: 0, n: 4, role: 0, st: 'ankunft', stoer: 0, t: 0, lang3: 80, hint: {},
  ort: [0, 0, 0, 0], prep: [null, null, null], versuche: 0, lauter: 0,
  plan2: null, wann: [null, null, null, null], wannF: 0,
  tafel: {}, folge: [], linien: [], komp: null, neu: 0,
  proto: [], satzw: null, offen: 0, ende: 0, gelesen: {}
});
let S = fresh();
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && o.on) S = Object.assign(fresh(), o);
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
};
const STUFEN = ['ankunft', 'satz1', 'orten', 'klavier', 'satz2', 'wann', 'sammeln', 'orakel', 'satz3', 'was', 'schrank', 'frei'];
const ab = s => STUFEN.indexOf(S.st) >= STUFEN.indexOf(s);
const zufall = n => {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  } catch (e) {
    return Math.floor(Math.random() * n);
  }
};
const mischen = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = zufall(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- Oberfläche ---------- */
const OV = $('ov');
let ovFest = 0;
const ovFrei = () => {
  OV.className = 'ov';
  document.body.classList.remove('liest');
};
function ov(html, cls, fest) {
  ovFrei();
  OV.innerHTML = `<div class="pap ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
  OV.hidden = false;
  ovFest = fest ? 1 : 0;
}
function ovZu() {
  OV.hidden = true;
  ovFrei();
  OV.textContent = '';
  ovFest = 0;
}
/* Ein Blatt Papier vor den Augen. knoepfe liegen darunter, o: { cls, text, name, fest } */
function blattOv(html, knoepfe, o = {}) {
  heftBilder();
  ovFrei();
  document.body.classList.add('liest');
  OV.innerHTML = `<div class="blattraum" role="dialog" aria-modal="true" aria-label="${o.name || 'Programmzettel'}"><div class="bogen ${o.cls || ''}" id="bogen" style="--papier:url(${papierUrl})">${html}</div>${o.text ? `<div class="hinw">${o.text}</div>` : ''}<div class="leistu">${knoepfe}</div></div>`;
  OV.hidden = false;
  OV.scrollTop = 0;
  ovFest = o.fest ? 1 : 0;
}
const say = t => {
  $('txt').textContent = t || '';
};
function acts(L) {
  const a = $('act');
  a.textContent = '';
  (L || []).forEach(([t, f, c]) => {
    const b = document.createElement('button');
    b.innerHTML = t;
    if (c) b.className = c;
    b.onclick = e => {
      audio();
      f(e);
    };
    a.appendChild(b);
  });
}
function role() {
  const r = $('rolle'),
    a = S.role % S.n,
    b = (S.role + 1) % S.n;
  r.hidden = !S.on || satz.an;
  r.firstElementChild.style.background = PCOL[a];
  r.lastElementChild.textContent = `${PN[a]} bedient, ${PN[b]} entscheidet`;
  const L = [['I', ab('orten')], ['Flügel', ab('satz2')], ['II', ab('wann')], ['Orakel', ab('satz3')], ['III', ab('was')], ['Ende', S.ende]],
    j = { satz1: 0, orten: 0, ankunft: 0, klavier: 1, satz2: 2, wann: 2, sammeln: 3, orakel: 3, satz3: 4, was: 4, schrank: 5, frei: S.ende ? -1 : 5 }[S.st];
  $('weg3').innerHTML = L.map(([n, ok], i) => `<li class="${ok && i !== j ? 'ok' : ''}${i === j ? ' da' : ''}">${n}</li>`).join('');
  $('weg3').hidden = !S.on || satz.an;
}
const naechste = st => {
  S.st = st;
  S.role++;
  save();
  sync();
};
/* Was jetzt ansteht, in einem Satz */
const AUFTRAG = {
  ankunft: 'Seht euch um. Im Fach an der Bank stecken Programmhefte, auf dem Flügel steht die Partitur.',
  satz1: 'Auf dem Flügel liegt die Partitur. Satz I wartet auf euch.',
  orten: 'Tippt unten einen Klang an, dreht euch um und sucht seine Quelle.',
  klavier: 'Rechts neben dem Flügel steht eine Holzkiste auf einem Hocker. Seht hinein.',
  satz2: 'Draußen zieht es sich zu. Auf dem Flügel wartet Satz II.',
  wann: 'Wann begann welcher Klang? Füllt die Zeitleiste aus.',
  sammeln: 'Auf dem Tisch vorn links liegt eine Klangtafel. Vier Klänge fehlen noch.',
  orakel: 'Die Tafel ist voll. Auf dem Tisch liegen drei Münzen.',
  satz3: 'Der Regen ist vorbei. Auf dem Flügel wartet der dritte Satz.',
  was: 'Schreibt auf, was ihr gehört habt.',
  schrank: 'Am Notenschrank hinter dem Flügel hat etwas geklickt.',
  frei: 'Geschafft! Alle Aufgaben sind gelöst. Durch das Scheunentor geht es hinaus zum Schluss.'
};
function ui(txt) {
  $('back').hidden = mode === 'raum' || satz.an;
  $('hilfe').hidden = !S.on || satz.an;
  $('lk').hidden = satz.an;
  role();
  folgeZeigen();
  const L = [];
  if (satz.an) return acts([]);
  if (mode === 'raum') {
    if (S.st === 'orten') {
      ORTEN.forEach((o, i) => L.push([S.ort[i] ? `${o.n} ✓` : `Klang ${i + 1}`, () => lausche(i), (lausch.i === i ? '' : 'q') + (S.ort[i] ? ' klein' : '')]));
      if (txt) say(lausch.i != null ? 'Dreht euch. Wo wird der Klang am lautesten? Tippt die Quelle an.' : AUFTRAG.orten);
    } else if (S.st === 'wann') {
      L.push(['Zeitleiste öffnen', ovWann]);
      if (txt) say(AUFTRAG.wann);
    } else if (S.st === 'was') {
      L.push(['Hörprotokoll öffnen', ovWas]);
      if (txt) say(AUFTRAG.was);
    } else {
      if (txt) say(S.st === 'frei' && S.ende ? 'Das Spiel ist zu Ende. Seht euch gern noch um.' : AUFTRAG[S.st]);
      if (S.st === 'frei') L.push([S.ende ? 'Zum Schluss' : 'Hinausgehen', hinaus]);
    }
  } else if (mode === 'fluegel') {
    if (['ankunft', 'satz1', 'satz2', 'satz3'].includes(S.st)) L.push(['Partitur lesen', ovPartitur]);
    if (S.st === 'klavier') L.push(S.gelesen.kiste ? ['Zu den Saiten', saitenAuf] : ['Zur Kiste', () => gehe('kiste')]);
    if (ab('satz2')) L.push(['Flügel weiterspielen', saitenAuf, 'q']);
    if (txt) say(S.st === 'klavier' ? 'Der große Deckel steht offen, die Saiten liegen frei. Was Cage dazu brauchte, liegt in der Kiste auf dem Hocker rechts.' : ['ankunft', 'satz1', 'satz2', 'satz3'].includes(S.st) ? 'Auf dem Notenpult steht die Partitur.' : 'Ein Konzertflügel. Tippt auf die Tasten.');
  } else if (mode === 'kiste') {
    const darf = S.st === 'klavier' || ab('satz2');
    if (darf && !S.gelesen.kiste) {
      S.gelesen.kiste = 1;
      save();
    }
    if (darf) L.push(['Zu den Saiten', saitenAuf]);
    if (txt) say(darf ? 'Schrauben, Radiergummi, Muttern und Filz. Solche Dinge steckte Cage zwischen die Saiten.' : 'Schrauben, Gummi, Muttern und Filz. Was das wohl mit dem Flügel zu tun hat?');
  } else if (mode === 'scheibe') {
    L.push(['Was ist das?', ovScheibe]);
    if (txt) say('Eine silberne Scheibe an einem Faden. Jemand hat mit Filzstift darauf geschrieben.');
  } else if (mode === 'tisch') {
    if (S.st === 'sammeln') {
      const n = frei().length;
      if (txt) say(n ? `Auf der Tafel fehlen noch ${n === 1 ? 'ein Klang' : ['', '', 'zwei', 'drei', 'vier'][n] + ' Klänge'}. Sucht sie in der Halle.` : 'Alle acht Felder sind besetzt.');
      if (!n) L.push(['Weiter zum Orakel', orakelLos]);
      else L.push(['In die Halle', zurueck]);
      L.push(['Was ist das?', ovTafel, 'q']);
    } else if (S.st === 'orakel') orakelKnoepfe(L, txt);
    else if (txt) say(ab('satz3') ? 'Klangtafel und Münzen. Ihr könnt jederzeit neu werfen.' : 'Ein Tisch mit drei Münzen und einer Tafel mit acht Zeichen. Dazu kommt ihr später.');
    if (ab('satz3')) L.push(['Neues Stück werfen', () => werfenFrei()], ['Stück anhören', () => auffuehren(1), 'q']);
    tischBlick();
    if (handy() && ab('orakel') && !muenz.lag && S.linien.length < 3) L.push(tischTeil === 'muenzen' ? ['Tafel', () => tischZeige('tafel'), 'q'] : ['Münzen', () => tischZeige('muenzen'), 'q']);
  } else if (mode === 'leinwand') {
    L.push(['Klopfen', () => ding('leinwand')], ['Lesen', ovLeinwand, 'q']);
    ablegen('leinwand', L);
    if (txt) say('Eine weiße Leinwand. Schaut eine Weile hin.');
  } else if (mode === 'schrank') {
    if (S.offen) L.push(['Programmzettel lesen', ovZettel]);
    if (txt) say(S.offen ? 'Der Notenschrank ist offen. Darin liegt ein Programmzettel.' : ab('schrank') ? 'Das Schloss ist aufgesprungen.' : 'Ein Notenschrank, verschlossen. In die Tür sind drei Kerben geschnitzt: I, II, III.');
    if (ab('schrank') && !S.offen) L.push(['Schrank öffnen', schrankAuf]);
  }
  acts(L);
}

/* Am Handy zeigt die Kamera am Tisch entweder die Tafel oder die Münzen, beides groß */
let tischWahl = null;
const tischLage = () => [S.st, S.folge.length, S.linien.length, muenz.lag ? 1 : 0].join();
function tischSoll() {
  if (tischWahl && tischWahl[0] === tischLage()) return tischWahl[1];
  tischWahl = null;
  return S.st === 'orakel' && S.folge.length < 6 && !(S.folge.length === 0 && S.linien.length === 3) ? 'muenzen' : 'tafel';
}
function tischBlick() {
  if (mode !== 'tisch' || !handy()) return;
  const soll = tischSoll();
  if (soll === tischTeil) return;
  tischTeil = soll;
  zoomAus();
  const z = ansicht('tisch');
  fly(z.p, z.q, 0.7);
}
function tischZeige(n) {
  tischWahl = [tischLage(), n];
  ui();
}

/* ---------- Umhergehen ---------- */
function gehe(n, done) {
  if (busy || mode === n) return;
  lauscheAus();
  zoomAus();
  acts([]);
  say('');
  const da = () => {
    if (n === 'tisch') tischTeil = tischSoll();
    const z = ansicht(n);
    mode = n;
    busy++;
    fly(z.p, z.q, klemm(camQ.angleTo(z.q) * 0.6, 1, 2), () => {
      busy--;
      done && done();
    });
    ui(1);
  };
  const [x, y] = freieStelle(...STAND[n]),
    l = VIEW[n].l;
  laufe([x, y], { blick: Math.atan2(-(l.x - x), -(l.z + y)), done: da });
  mode = 'raum';
  $('back').hidden = true;
}
function zurueck() {
  if (busy || mode === 'raum') return;
  zoomAus();
  const l = VIEW[mode].l,
    von = mode,
    [x, y] = freieStelle(...STAND[von]);
  mode = 'raum';
  HOME.copy(B(x, y, bodenHoehe(x, y) + AUGE));
  yaw = Math.atan2(-(l.x - HOME.x), -(l.z - HOME.z));
  pitch = von === 'tisch' ? -0.25 : 0;
  if (von === 'tisch' && S.st === 'sammeln') {
    yaw = PI * 0.92;
    pitch = 0.05;
  }
  fly(HOME.clone(), Q(pitch, yaw), 1);
  setTimeout(() => tritt(x, y, 0.6), ruhig() ? 0 : 560);
  ui(1);
}

/* ---------- Dinge antippen ---------- */
let klavNr = 0;
const klavTon = i => 'p' + i + (S.prep[i] || 'o');
function dingTon(id, o = {}) {
  if (/^k[012]$/.test(id)) return spiele(klavTon(+id[1]), Object.assign({ laut: 0.9 }, o));
  const D = DING[id];
  if (!D || !D.d) return null;
  return spiele(D.d, Object.assign({ laut: { donner: 1.5, wind: 1.1, balken: 1.3 }[id] || 0.85, schleife: 0 }, o));
}
let zuletzt = null,
  dingH = null;
function ding(id) {
  if (dingH) dingH.stopp(0.15);
  dingH = dingTon(id, { ende: null });
  regt(DING[id].ort, id);
  zuletzt = id;
}
/* Beim Sammeln: Knopf, um den eben gehörten Klang auf die Tafel zu legen */
const frei = () => ZEICHEN.filter(z => !z.fest && !S.tafel[z.id]);
function ablegen(id, L) {
  if (S.st !== 'sammeln' || !frei().length) return;
  if (Object.values(S.tafel).includes(id)) return;
  L.push([`„${DING[id].n}“ auf die Tafel`, () => legen(id)]);
}
function legen(id) {
  const z = frei()[0];
  if (!z) return;
  S.tafel[z.id] = id;
  save();
  tafelMalen();
  tick(1400, 0.08, 0.12);
  const n = frei().length;
  if (n) {
    say(`„${DING[id].n}“ steht jetzt beim Zeichen ${z.n}. Noch ${n === 1 ? 'ein Klang' : ['', '', 'zwei', 'drei'][n] + ' Klänge'}.`);
    acts([]);
  } else {
    say('Die Tafel ist voll. Zurück zum Tisch!');
    acts([['Zum Tisch', () => gehe('tisch')]]);
    S.st = 'orakel';
    S.role++;
    save();
    role();
  }
}
const SAGT = {
  bank: 'Holz auf Holz. Hier saß das Publikum.',
  fenster: 'Alte Scheiben, sie klirren ein wenig.',
  eimer: () => (ab('wann') && !ab('satz3') ? 'Es tropft durch das Dach.' : 'Ein leerer Zinkeimer. Darüber fehlt im Dach eine Schindel.'),
  lampe: 'Ein Lampenschirm aus Blech.',
  buehne: 'Die Bühne ist hohl und dröhnt.',
  balken: 'Oben ächzt das Gebälk.',
  papier: 'Die Partitur raschelt.',
  deckel: 'Der Deckel über den Tasten.'
};
function tippen(id, hp) {
  const im = id.replace(/^(bank|lampe|fenster[a-z]?)\d.*$/, '$1');
  if (S.st === 'orten' && lausch.i != null && mode === 'raum') {
    if (geortet(id)) return;
  }
  tick(900, 0.02, 0.03);
  if (id === 'fluegel') {
    if (S.st === 'sammeln') {
      const k = 'k' + klavNr;
      klavNr = (klavNr + 1) % 3;
      ding(k);
      const L = [];
      ablegen(k, L);
      L.push(['Zum Flügel', () => gehe('fluegel'), 'q']);
      say(`Der Flügel, Ton ${+k[1] + 1}. Tippt noch einmal, dann klingt der nächste.`);
      return acts(L);
    }
    return gehe('fluegel');
  }
  if (id === 'partitur') return ['ankunft', 'satz1', 'satz2', 'satz3'].includes(S.st) ? ovPartitur() : ding('papier');
  if (id === 'uhr') return tick(2400, 0.06, 0.03);
  if (id === 'tasten') return tasteDruecken(hp);
  if (id === 'innen') return S.st === 'klavier' || ab('satz2') ? saitenAuf() : (spiele('p' + zufall(3) + 'o', { laut: 0.5 }), say('Saiten, Dämpfer und Resonanzboden. Noch klingt alles, wie ein Flügel klingt.'));
  if (id === 'kiste') {
    if (mode !== 'kiste') return gehe('kiste');
    return S.st === 'klavier' || ab('satz2') ? saitenAuf() : holz(1.3, 0.5);
  }
  if (INHALT[id]) {
    INHALT[id][1]();
    return say(INHALT[id][0]);
  }
  if (id === 'tisch') return gehe('tisch');
  if (id === 'tafel') return tafelTipp(hp);
  if (id === 'muenzen') return S.st === 'orakel' ? wurf() : (muenzWurf([zufall(2), zufall(2), zufall(2)]), say('Drei Münzen. Kopf oder Zahl?'));
  if (id === 'schrank') return gehe('schrank');
  if (id === 'schranktuer') return ab('schrank') ? (S.offen ? ovZettel() : schrankAuf()) : (holz(0.75, 0.6), say('Verschlossen. Drei Kerben: I, II, III.'));
  if (id === 'leinwand') return gehe('leinwand');
  if (id === 'bild') return ding('leinwand');
  if (id.startsWith('programm')) return heftNehmen();
  if (id === 'scheibe') return scheibeNehmen();
  if (id === 'tor') return S.st === 'frei' ? hinaus() : say(ab('satz3') ? 'Draußen dämmert es. Die Halle wartet noch auf den dritten Satz.' : ab('satz2') && !ab('satz3') ? 'Draußen ist es grau geworden.' : 'Das Scheunentor steht offen. Dahinter beginnt der Wald.');
  if (id === 'tuer') return say('Die Seitentür führt auf einen Waldweg.');
  /* alles andere klingt */
  const k = im.startsWith('fenster') ? 'fenster' : im;
  if (!DING[k]) return;
  hitOrt = hp && hp.point ? hp.point.clone() : null;
  hitId = id;
  ding(k);
  const t = SAGT[k];
  say(typeof t === 'function' ? t() : t || '');
  const L = [];
  ablegen(k, L);
  if (k === 'bank') L.push(['Hinsetzen', () => { const r = +id.slice(4, 5), sx = id.endsWith('l') ? -1 : 1; setzen(r, sx, () => ui(1)); say(''); acts([]); }, 'q']);
  acts(L);
}
let hitOrt = null,
  hitId = '';
function tasteDruecken(hp) {
  /* 52 weiße Tasten: Lage auf der Klaviatur bestimmt die Tonhöhe */
  const p = hp.point,
    x = FL.y + p.z, // Flügel-x (Diskant positiv)
    halb = Math.round(((x + 0.611) / 1.222) * 87);
  const midi = klemm(21 + halb, 24, 104),
    basis = [62, 65, 69].reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a), 62),
    i = { 62: 0, 65: 1, 69: 2 }[basis];
  if (TAST.rotation.x > -0.6) return;
  spiele('p' + i + (Math.abs(midi - basis) < 1 && S.prep[i] ? S.prep[i] : 'o'), { laut: 0.7, hoehe: Math.pow(2, (midi - basis) / 12) });
}
/* sichtbare Reaktion der Dinge */
const SCHW = {}; // schwingende Lampen
function regt(ort, id) {
  if (ort === 'lampe') {
    const n = /lampe\d/.test(hitId) ? hitId : 'lampe' + zufall(4);
    SCHW[n] = { a: 0.11, t: 0 };
  }
  if (ort === 'eimer' && id === 'tropfen') TROPF.an = AC ? AC.currentTime : 0;
  if (ort === 'fluegel' && id === 'deckel') deckel(1, 0.35, () => deckel(0, 0.5));
  if (ort === 'tor') U.boe.value = 1;
}

/* ---------- Die Sätze ---------- */
const satz = { an: 0, nr: 0, dauer: 0, t0: 0, zeit: 0, plan: [], k: [], vor: 0 };
const ROEM = ['', 'I', 'II', 'III'];
function ovPartitur() {
  if (S.st === 'ankunft') {
    S.st = 'satz1';
    save();
    role();
  }
  const nr = S.st === 'satz2' ? 2 : S.st === 'satz3' ? 3 : 1,
    ring = '<svg viewBox="0 0 200 90" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M38 14C80 2 160 2 186 24 206 48 170 80 108 84 48 88 4 74 8 44 12 20 60 6 128 8"/></svg>',
    z = i => `<p class="tz"><b>${ROEM[i]}</b><span>TACET</span>${i === nr ? ring : i < nr ? '<em class="feder">gespielt ✓</em>' : ''}</p>`;
  spiele('papier', { laut: 0.35 });
  blattOv(
    `<div><p class="komp">John Cage</p><p class="tit">4′33″</p><p class="bes">für jedes Instrument<br>oder jede Besetzung</p></div><div>${z(1)}${z(2)}${z(3)}</div>`,
    `<button data-x="satz" data-nr="${nr}">Satz ${ROEM[nr]} beginnen</button><button class="q" data-x="zu">Noch nicht</button>`,
    {
      cls: 'part',
      name: 'Partitur',
      text: `<p><b>Tacet</b> ist lateinisch und heißt: Es schweigt. ${nr === 1 ? 'Wer mitspielt, spielt nichts. Zu Beginn jedes Satzes schließt sich der Deckel über den Tasten, am Ende öffnet er sich wieder.' : nr === 2 ? 'Achtet dieses Mal darauf, <b>wann</b> ein Klang beginnt.' : 'In diesem Satz bleibt auch die Halle stumm. Die App spielt keinen Klang. <b>Nehmt die Kopfhörer ab</b> und hört auf euren eigenen Raum.'}</p><p>${nr < 3 ? 'Kopfhörer auf, falls ihr welche habt. ' : ''}Das iPad liegt in der Mitte. Die Uhr läuft, solange niemand es berührt.</p>`
    }
  );
}
function satzVor(nr) {
  ovZu();
  acts([]);
  say('');
  lauscheAus();
  ruhe(0.6);
  satz.nr = nr;
  satz.dauer = nr === 1 ? 33 : nr === 2 ? 40 : S.lang3;
  satz.an = 1;
  satz.vor = 1;
  busy++;
  ui();
  wach();
  $('uhr').hidden = true;
  setzen(5, nr === 2 ? -1 : 1, () => {
    busy--;
    if (!satz.an) return;
    let n = 5;
    const zahl = () => {
      if (!satz.an || !satz.vor) return;
      if (n === 0) return satzLos();
      $('satz').innerHTML = `<p class="gross">Satz ${ROEM[nr]}</p><p>${nr === 3 ? 'Kopfhörer ab. Schließt die Augen, wenn ihr mögt.' : 'Legt das iPad in die Mitte.'}<br>Hände weg!</p><p class="zahl">${n}</p>`;
      $('satz').hidden = false;
      tick(700, 0.03, 0.05);
      n--;
      satz.tm = setTimeout(zahl, 1000);
    };
    zahl();
  });
}
let wacht = null;
async function wach() {
  try {
    wacht = await navigator.wakeLock.request('screen');
  } catch (e) {}
}
function satzLos() {
  const nr = satz.nr;
  satz.vor = 0;
  $('satz').innerHTML = `<p class="gross leise">${ROEM[nr]}</p><p class="leise">Der Tastendeckel ist zu.</p>`;
  setTimeout(() => ($('satz').hidden = true), 2600);
  satz.t0 = performance.now();
  satz.zeit = 0;
  $('uhr').hidden = false;
  deckel(1, 0.9);
  if (nr < 3) spiele('deckel', { laut: 0.2 });
  satz.plan = [];
  if (nr === 1) {
    /* Der Wald bleibt hinter der Wand, der Saal klingt nah. Vier dieser Klänge werden danach gesucht: Wind, Schritte, Bonbonpapier, Gebälk */
    saalKlang();
    const z = () => (Math.random() - 0.5) * 1.4;
    satz.plan = [
      [1.5, () => { satz.k.push(satzTon('wind', 0.13, { ein: 5, hall: 0.2, pan: 0.1 })); U.boe.value = 0.7; }],
      [3.6 + z(), () => satzTon('knarz', 0.24, { teil: 1, pan: 0.45, hall: 0.6 })],
      [8.2 + z(), () => satzTon('bonbon', 0.2, { pan: -0.6, hall: 0.5 })],
      [14.6 + z(), () => satzTon('kies', 0.2, { pan: -0.95, nach: -0.45, hall: 0.15 })],
      [21.2 + z(), () => satzTon('vogel', 0.075, { pan: -0.7, hall: 0.25 })],
      [22.6 + z(), () => satzTon('stoff', 0.12, { pan: 0.55, hall: 0.35 })],
      [18, () => (U.boe.value = 0.9)],
      [25, () => { satzTon('balken', 0.24, { hall: 0.9 }); SCHW.lampe1 = { a: 0.03, t: 0 }; }],
      [30.4, () => satzTon('knarz', 0.18, { teil: 0, pan: -0.35, hall: 0.6 })]
    ];
  } else if (nr === 2) {
    /* Reihenfolge neu mischen; Tropfen im Eimer gibt es erst, wenn es regnet */
    do S.plan2 = mischen([0, 1, 2, 3]);
    while (S.plan2.indexOf(0) > S.plan2.indexOf(1));
    S.wann = [null, null, null, null];
    S.wannF = 0;
    save();
    saalKlang();
    S.plan2.forEach((w, i) => {
      const t = i * 10 + 1.5 + Math.random() * 3.2;
      satz.plan.push([
        t,
        () => {
          const d = WANN[w].d;
          if (d === 'regen') {
            satz.k.push(satzTon('regen', 0.2, { ein: 4, hall: 0.3 }));
            licht('regen', 6);
            regenAn(1);
          } else if (d === 'tropfen') {
            const los = () => {
              if (satz.nr !== 2 || !satz.an) return;
              satzTon('tropfen', 0.24, { hall: 0.7, pan: 0.25 });
              TROPF.an = AC.currentTime;
            };
            los();
            [9.2, 18.4, 27.6].forEach(q => satz.plan.push([t + q, los]));
          } else if (d === 'donner') {
            satzTon('donner', 0.45, { hall: 0.35 });
            blitz();
          } else satzTon('husten', 0.34, { hall: 0.8, pan: 0.5 });
        }
      ]);
    });
  } else {
    stumm = 1;
    licht('satz3', 9);
  }
}
/* Klänge der Sätze: leise, für laute Klassenräume in der Lehrkraft-Ansicht anzuheben */
const satzTon = (n, laut, o) => spiele(n, Object.assign({ laut: laut * (S.lauter ? 4.4 : 2.05) }, o));
/* Das Publikum: jemand atmet neben euch, eine zweite Person weiter rechts, eine dritte hinter euch */
function saalKlang() {
  const an = (n, laut, o) => satz.k.push(satzTon(n, laut, Object.assign({ ein: 3, ab: Math.random() * 14 }, o)));
  an('saal', 0.06, { hall: 0.2 });
  an('atem1', 0.2, { pan: -0.55, hall: 0.2 });
  an('atem2', 0.13, { pan: 0.6, hall: 0.35 });
  an('atem1', 0.085, { pan: 0.1, hall: 0.8, hoehe: 0.86 });
}
function satzLauf() {
  if (!satz.an || satz.vor) return;
  satz.zeit = (performance.now() - satz.t0) / 1000;
  satz.plan = satz.plan.filter(([t, f]) => (t <= satz.zeit ? (f(), false) : true));
  uhrMalen(satz.zeit, satz.dauer);
  if (satz.zeit >= satz.dauer) satzEnde();
}
function satzAus() {
  clearTimeout(satz.tm);
  satz.an = satz.vor = 0;
  satz.k.forEach(h => h.stopp(1.5));
  satz.k = [];
  satz.plan = [];
  stumm = 0;
  $('uhr').hidden = $('satz').hidden = true;
  if (wacht) {
    try {
      wacht.release();
    } catch (e) {}
    wacht = null;
  }
}
function satzAbbruch(grund) {
  const nr = satz.nr,
    z = satz.zeit,
    vor = satz.vor;
  satzAus();
  ruhe(0.4);
  deckel(0, 0.4);
  if (nr === 2) {
    regenAn(0);
    licht('truebe', 1.5);
  }
  if (nr === 3) licht('daemmer', 1.5);
  if (!vor) S.stoer++;
  save();
  ui(1);
  ov(
    `<h2>${vor ? 'Noch nicht so weit' : 'Die Uhr steht'}</h2><p>${grund || (vor ? 'Eine Hand war noch am iPad. Legt es hin, dann beginnt der Satz.' : `Nach ${Math.max(1, Math.round(z))} Sekunden hat jemand das iPad berührt. Satz ${ROEM[nr]} beginnt von vorn.`)}</p><div class="row"><button data-x="satz" data-nr="${nr}">Noch einmal</button><button class="q" data-x="zu">Später</button></div>`,
    'schmal'
  );
}
function satzEnde() {
  const nr = satz.nr;
  satzAus();
  deckel(0, 1.0);
  if (nr < 3) spiele('deckel', { laut: 0.13, hoehe: 1.25 });
  busy++;
  setTimeout(() => {
    busy--;
    if (nr === 1) {
      naechste('orten');
      ruhe(1.5);
      ui();
      ov('<h2>Ende des ersten Satzes</h2><p>33 Sekunden. Niemand hat gespielt, und doch war einiges zu hören. <b>Woher kamen die Klänge?</b></p><p>Vier davon findet ihr unten. Tippt einen an, dreht euch im Kreis und sucht seine Quelle. Blickt ihr in die richtige Richtung, wird er lauter und heller. Dann tippt ihr die Quelle an.</p><div class="row"><button data-x="zu">Auf die Suche</button></div>', 'schmal');
    } else if (nr === 2) {
      naechste('wann');
      ui(1);
      ovWann();
    } else {
      naechste('was');
      licht('daemmer', 6);
      ui(1);
      ovWas();
    }
  }, nr === 3 ? 1800 : 1200);
}
/* Jede Berührung beendet den Satz */
let schluck = 0;
addEventListener(
  'click',
  e => {
    if (performance.now() < schluck) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);
['pointerdown', 'touchstart', 'keydown'].forEach(t =>
  addEventListener(
    t,
    e => {
      if (!satz.an || busy) return;
      if (satz.vor && !satz.scharf) return;
      e.preventDefault && e.cancelable && e.preventDefault();
      e.stopPropagation();
      schluck = performance.now() + 700; // der Klick zu dieser Berührung soll keinen Knopf treffen
      satzAbbruch();
    },
    { capture: true, passive: false }
  )
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && satz.an) satzAbbruch(`Das iPad war kurz weg. Satz ${ROEM[satz.nr]} beginnt von vorn.`);
});

/* ---------- Satz I: Klänge orten ---------- */
const lausch = { i: null, h: null };
function lausche(i) {
  if (mode !== 'raum') zurueck();
  lauscheAus();
  const o = ORTEN[i];
  lausch.i = i;
  const neu = () => {
    if (lausch.i !== i) return;
    lausch.h = spiele(o.d, { laut: 0.05, pan: 0, hall: 0.35, ende: () => lausch.i === i && setTimeout(neu, 500) });
  };
  neu();
  ui(1);
}
function lauscheAus() {
  const h = lausch.h;
  lausch.i = null;
  lausch.h = null;
  if (h) h.stopp(0.3);
}
function lauschLauf() {
  const h = lausch.h;
  if (lausch.i == null || !h || !h.g) return;
  const q = ORTEN[lausch.i].q,
    p = B(...q).sub(CAM.position),
    v = V(0, 0, -1).applyQuaternion(CAM.quaternion),
    r = V(1, 0, 0).applyQuaternion(CAM.quaternion),
    d = p.length(),
    c = p.dot(v) / d,
    k = Math.pow(klemm((c + 0.35) / 1.35, 0, 1), 2.6),
    t = AC.currentTime;
  h.g.gain.setTargetAtTime((0.05 + 0.95 * k) * (1.15 / (1 + d * 0.035)), t, 0.09);
  h.tief.frequency.setTargetAtTime(420 + 15000 * Math.pow(k, 1.6), t, 0.09);
  if (h.ort) ortSetzen(h.ort, p.dot(r) / d, p.dot(V(0, 1, 0).applyQuaternion(CAM.quaternion)) / d, -c);
}
function geortet(id) {
  const i = lausch.i,
    o = ORTEN[i],
    ok = o.hit.some(x => id.startsWith(x));
  if (!ok) {
    if (ORTEN.some(q => q.hit.some(x => id.startsWith(x))) || /^(fenster|bank|fluegel|lampe)/.test(id)) {
      tick(260, 0.1, 0.16);
      say(o.d === 'bonbon' && id.startsWith('bank') ? 'Eine Bank ist es, aber eine andere. Wo wird das Knistern am lautesten?' : 'Von hier kommt dieser Klang nicht. Dreht euch weiter und achtet darauf, wann er lauter wird.');
      return true;
    }
    return false;
  }
  S.ort[i] = 1;
  save();
  lauscheAus();
  tick(1250, 0.1, 0.18);
  setTimeout(() => tick(1670, 0.1, 0.25), 130);
  regt({ wind: 'tor', balken: 'lampe' }[o.d], o.d);
  if (S.ort.every(x => x)) {
    ui();
    naechste('klavier');
    ov('<h2>Vier Klänge, vier Orte</h2><p>' + ORTEN.map(q => q.t).join(' ') + '</p><p>Keiner davon steht in der Partitur, und niemand hat ihn als Musik gemeint. Für Cage gehören sie trotzdem zum Stück.</p><p><b>Umbaupause:</b> Rechts neben dem Flügel steht eine Holzkiste auf einem Hocker.</p><div class="row"><button data-x="zurKiste">Zur Kiste</button></div>', 'schmal', 1);
  } else {
    ui();
    say(o.t + ' Weiter mit dem nächsten Klang.');
  }
  return true;
}

/* ---------- Satz II: Wann war was? ---------- */
let wannWahl = null;
function ovWann() {
  const fenster = ['0 bis 10', '10 bis 20', '20 bis 30', '30 bis 40'],
    rest = WANN.map((w, i) => i).filter(i => !S.wann.includes(i));
  ov(
    `<h2>Wann begann welcher Klang?</h2><p>Tippt einen Klang an und dann sein Zeitfenster. In jedem Fenster begann genau einer.</p>
    <div class="leiste">${fenster.map((f, i) => `<button class="fach${S.wann[i] != null ? ' voll' : ''}" data-x="fach" data-i="${i}"><small>${f} s</small>${S.wann[i] != null ? WANN[S.wann[i]].n : '?'}</button>`).join('')}</div>
    <div class="karten">${rest.map(i => `<button class="q${wannWahl === i ? ' an' : ''}" data-x="karte" data-i="${i}" aria-pressed="${wannWahl === i}">${WANN[i].n}</button>`).join('') || '<span>Alles einsortiert.</span>'}</div>
    <p class="meld" id="meld" aria-live="polite"></p>
    <div class="row">${rest.length ? '' : '<button data-x="wannOk">Prüfen</button>'}<button class="q" data-x="wannNeu">Satz II noch einmal hören</button></div>
    <p><small>In seinen späten Stücken gab Cage oft nur solche Zeitfenster an: In diesem Zeitraum soll ein Klang beginnen, in jenem enden.</small></p>`,
    'breit'
  );
}
function wannPruefen() {
  const ok = S.wann.filter((w, i) => w === S.plan2[i]).length;
  if (ok < 4) {
    S.wannF++;
    save();
    $('meld').textContent = ok === 0 ? 'Noch passt kein Klang. Hört den Satz noch einmal.' : `${ok === 1 ? 'Ein Klang sitzt' : ok + ' Klänge sitzen'} schon richtig. Tippt ein Fenster an, um es zu leeren.`;
    tick(260, 0.1, 0.16);
    return;
  }
  tick(1250, 0.1, 0.18);
  naechste('sammeln');
  regenAn(0.35);
  ov(`<h2>Genau so war es</h2><p>${S.plan2.map(i => WANN[i].n).join(', ')}. Ihr habt eine Partitur geschrieben, nachdem das Stück schon vorbei war.</p><p><b>Umbaupause:</b> Vorn links steht ein Tisch mit drei Münzen und einer Klangtafel.</p><div class="row"><button data-x="zumTisch">Zum Tisch</button></div>`, 'schmal', 1);
}

/* ---------- Orakel ---------- */
const strich = b => (b ? '<i class="ln"></i>' : '<i class="ln br"></i>'),
  zeichenHtml = b => `<span class="zei">${[2, 1, 0].map(i => (b[i] == null ? '<i class="ln leer"></i>' : strich(b[i]))).join('')}</span>`;
const klangVon = z => (z.fest ? z.fest : S.tafel[z.id]);
function ovTafel() {
  ov(
    `<h2>Die Klangtafel</h2><p>1951 bekam Cage das <b>I Ging</b> geschenkt, ein altes chinesisches Orakelbuch. Seitdem ließ er oft Münzen entscheiden, welcher Klang als Nächstes kommt. Die Tabelle mit den Klängen legte er vorher selbst an.</p><p>Eure Tafel hat acht Zeichen. Zu jedem gehört ein Klang. Bei vier Zeichen steht er schon fest, vier sucht ihr aus: Tippt Dinge in der Halle an und legt die Klänge auf die Tafel, die ihr in eurem Stück haben wollt.</p><div class="row"><button data-x="zu">Verstanden</button></div>`,
    'schmal'
  );
}
function orakelLos() {
  S.st = 'orakel';
  S.role++;
  save();
  if (mode !== 'tisch') gehe('tisch');
  ui(1);
}
function orakelKnoepfe(L, txt) {
  if (S.folge.length >= 6) {
    L.push(['Aufführen', () => auffuehren()], ['Klangtafel', ovTafel, 'q']);
    if (txt) say('Sechs Zeichen, sechs Klänge, 30 Sekunden. Euer Stück ist fertig.');
  } else if (S.folge.length === 0) {
    if (S.linien.length === 3) {
      if (txt) say('Welches Zeichen ist das? Tippt es auf der Tafel an.');
    } else if (muenz.lag) {
      L.push(['<i class="ln"></i> durchgezogen', () => linie(1), 'q'], ['<i class="ln br"></i> unterbrochen', () => linie(0), 'q']);
      if (txt) say(`${muenz.lag.map(k => (k ? 'Kopf' : 'Zahl')).join(', ')}. Einmal oder dreimal Kopf: durchgezogen. Keinmal oder zweimal: unterbrochen.`);
    } else {
      L.push([S.linien.length ? `${S.linien.length + 1}. Wurf` : 'Münzen werfen', wurf]);
      L.push(['Regeln', ovRegeln, 'q']);
      if (txt) say(S.linien.length ? 'Die Linie sitzt. Der nächste Wurf kommt darüber.' : 'Drei Würfe ergeben ein Zeichen. Der erste Wurf ist die unterste Linie.');
    }
  } else {
    L.push([`Nächstes Zeichen (${S.folge.length + 1} von 6)`, schnellWurf]);
    if (txt) say(`${zName(S.folge[S.folge.length - 1])}. Jetzt geht es schneller: Jeder Tipp wirft dreimal.`);
  }
}
const zName = i => `${ZEICHEN[i].n}: ${DING[klangVon(ZEICHEN[i])].n}`;
function ovRegeln() {
  ov(`<h2>So wird geworfen</h2><p>Drei Münzen, drei Würfe, drei Linien:</p><ul><li>Kopf fällt <b>einmal oder dreimal</b>: ${strich(1)} durchgezogene Linie</li><li>Kopf fällt <b>keinmal oder zweimal</b>: ${strich(0)} unterbrochene Linie</li></ul><p>Der erste Wurf ist die unterste Linie, der dritte die oberste. Das fertige Zeichen steht auf der Tafel, daneben der Klang.</p><p>Die Münzen fallen wirklich zufällig. Niemand kennt das Ergebnis vorher, auch die App nicht.</p><div class="row"><button data-x="zu">Schließen</button></div>`, 'schmal');
}
const muenz = { lag: null };
function wurf() {
  if (busy || S.folge.length || muenz.lag || S.linien.length === 3) return S.folge.length && S.folge.length < 6 ? schnellWurf() : undefined;
  const r = [zufall(2), zufall(2), zufall(2)];
  acts([]);
  say('');
  busy++;
  muenzWurf(r, () => {
    busy--;
    muenz.lag = r;
    ui(1);
  });
}
function linie(b) {
  const n = muenz.lag.reduce((a, x) => a + x, 0),
    ok = (n % 2 ? 1 : 0) === b;
  if (!ok) {
    tick(260, 0.1, 0.16);
    return say(`Zählt noch einmal: Kopf liegt ${['keinmal', 'einmal', 'zweimal', 'dreimal'][n]}.`);
  }
  tick(1250, 0.08, 0.14);
  S.linien.push(b);
  muenz.lag = null;
  S.role++;
  save();
  ui(1);
}
function tafelTipp(hp) {
  const p = hp.point,
    x = p.x - (-2.95 - 0.6),
    y = -p.z - (2.72 - 0.3),
    c = klemm(Math.floor((x / 0.84) * 4), 0, 3),
    r = klemm(Math.floor(((0.56 - y) / 0.56) * 2), 0, 1),
    i = r * 4 + c,
    z = ZEICHEN[i],
    k = klangVon(z);
  if (S.st === 'orakel' && S.folge.length === 0 && S.linien.length === 3) {
    if (z.b.every((q, j) => q === S.linien[j])) {
      S.folge = [i];
      S.linien = [];
      save();
      tick(1250, 0.1, 0.18);
      if (k !== 'stille') dingTon(k);
      ui(1);
      say(`${zName(i)}. Das erste Zeichen steht. Fünf fehlen noch.`);
    } else {
      tick(260, 0.1, 0.16);
      say('Vergleicht die Linien von unten nach oben.');
    }
    return;
  }
  if (!k) return say(`${z.n}: Hier fehlt noch ein Klang.`);
  say(`${z.n}: ${DING[k].n}${k === 'stille' ? '. Fünf Sekunden, in denen nichts geplant ist.' : ''}`);
  if (dingH) dingH.stopp(0.15);
  if (k !== 'stille') dingH = dingTon(k);
}
function schnellWurf() {
  if (busy || S.folge.length >= 6) return;
  acts([]);
  busy++;
  const b = [];
  let n = 0;
  const eins = () => {
    const r = [zufall(2), zufall(2), zufall(2)];
    muenzWurf(
      r,
      () => {
        b.push(r.reduce((a, x) => a + x, 0) % 2);
        S.linien = b.slice();
        folgeZeigen();
        if (++n < 3) return eins();
        const i = ZEICHEN.findIndex(z => z.b.every((q, j) => q === b[j]));
        S.linien = [];
        S.folge.push(i);
        if (!(S.folge.length % 2)) S.role++;
        save();
        busy--;
        const k = klangVon(ZEICHEN[i]);
        if (dingH) dingH.stopp(0.2);
        if (k !== 'stille') dingH = dingTon(k, { laut: 0.7 });
        ui();
        say(zName(i) + (S.folge.length < 6 ? '' : '. Euer Stück ist fertig.'));
      },
      0.55
    );
  };
  eins();
}
function werfenFrei() {
  if (busy) return;
  busy++;
  S.folge = [];
  acts([]);
  muenzWurf([zufall(2), zufall(2), zufall(2)], () => {
    for (let k = 0; k < 6; k++) S.folge.push(zufall(8));
    busy--;
    S.neu++;
    save();
    ui();
    say(S.folge.map(i => DING[klangVon(ZEICHEN[i])].n).join(', ') + '.');
  });
}
function folgeZeigen() {
  const f = $('folge'),
    da = (mode === 'tisch' && ab('orakel')) || spiel.an;
  f.hidden = !da;
  if (!da) return;
  f.innerHTML = [0, 1, 2, 3, 4, 5]
    .map(i => {
      const z = S.folge[i] != null ? ZEICHEN[S.folge[i]] : null,
        akt = i === S.folge.length && !spiel.an;
      return `<li class="${spiel.an && spiel.i === i ? 'an' : ''}">${z ? zeichenHtml(z.b) : akt ? zeichenHtml(S.linien) : zeichenHtml([])}<span>${z ? DING[klangVon(z)].n : akt ? (S.linien.length ? S.linien.length + ' von 3' : '…') : ''}</span></li>`;
    })
    .join('');
}
/* Die Halle spielt das Stück: sechs Fenster zu fünf Sekunden */
const spiel = { an: 0, i: -1, t0: 0, plan: [], h: [] };
function auffuehren(nur) {
  if (busy) return;
  if (dingH) dingH.stopp(0.2);
  ruhe(0.5);
  acts([]);
  say('');
  busy++;
  spiel.an = 1;
  spiel.i = -1;
  spiel.nur = nur;
  setzen(5, 1, () => {
    busy--;
    spiel.t0 = performance.now() + 700;
    spiel.plan = S.folge.map((z, i) => [i * 5 + 0.15 + Math.random() * 0.7, klangVon(ZEICHEN[z]), i]);
    acts([['Abbrechen', spielEnde, 'q']]);
  });
  folgeZeigen();
}
function spielLauf() {
  if (!spiel.an || !spiel.plan) return;
  const t = (performance.now() - spiel.t0) / 1000,
    i = Math.floor(t / 5);
  if (busy) return;
  if (i !== spiel.i && i >= 0 && i < 6) {
    spiel.i = i;
    folgeZeigen();
  }
  spiel.plan = spiel.plan.filter(([z, k]) => {
    if (z > t) return true;
    spiel.h.forEach(h => h.stopp(0.5));
    spiel.h = [];
    if (k !== 'stille') {
      const h = dingTon(k, { hall: 0.8 });
      if (h) spiel.h.push(h);
      hitId = '';
      regt(DING[k].ort, k);
    }
    return false;
  });
  if (t > 30.5) spielEnde();
}
function spielEnde() {
  const fertig = (performance.now() - spiel.t0) / 1000 > 29;
  spiel.an = 0;
  spiel.i = -1;
  spiel.h.forEach(h => h.stopp(0.5));
  spiel.h = [];
  folgeZeigen();
  if (S.st === 'orakel') {
    if (fertig) return ovKomp();
    gehe('tisch');
  }
  ui(1);
}
function ovKomp() {
  ov(
    `<h2>Wer hat dieses Stück komponiert?</h2><p>Einigt euch auf eine Antwort. Sie kommt auf euren Programmzettel.</p><div class="wahl">${KOMP.map((k, i) => `<button class="q" data-x="komp" data-i="${i}"><b>${k[0]}</b><span>${k[1]}</span></button>`).join('')}</div><div class="row"><button class="q" data-x="nochmal">Erst noch einmal werfen</button></div>`,
    'breit',
    1
  );
}
function kompGewaehlt(i) {
  S.komp = i;
  naechste('satz3');
  licht('daemmer', 5);
  regenAn(0);
  ui(1);
  ov(
    `<h2>Notiert: ${KOMP[i][0]}</h2><p>Cage legte Tabellen mit Klängen an und stellte Fragen, die Münzen antworteten. So wollte er seinen eigenen Geschmack heraushalten. Mit eurer Tafel und anderen Würfen klänge das Stück völlig anders, und doch wäre es aus denselben Klängen gemacht.</p><p>Der Regen lässt nach, es wird Abend. <b>Der dritte Satz</b> steht noch aus.</p><div class="row"><button data-x="zumFluegel">Zum Flügel</button></div>`,
    'schmal',
    1
  );
}

/* ---------- Satz III: Was war zu hören? ---------- */
function ovWas() {
  ov(
    `<h2>Unser Hörprotokoll</h2><p>Die App war still. Was habt ihr trotzdem gehört? Schreibt mindestens drei Klänge auf und entscheidet gemeinsam, ob jemand sie für euch geplant hat.</p>
    <form class="eingabe" id="wasForm"><input id="wasIn" maxlength="40" placeholder="zum Beispiel: Lüftung" autocomplete="off" aria-label="Gehörter Klang"><button type="submit">Eintragen</button></form>
    <ol class="proto">${S.proto.map((p, i) => `<li><span>${esc(p.t)}</span><button class="q klein" data-x="geplant" data-i="${i}" aria-pressed="${!!p.g}">${p.g ? 'geplant' : 'nicht geplant'}</button><button class="q klein" data-x="weg" data-i="${i}" aria-label="${esc(p.t)} streichen">×</button></li>`).join('')}</ol>
    <div class="row"><button data-x="wasOk" ${S.proto.length < 3 ? 'disabled' : ''}>Fertig</button><button class="q" data-x="satz" data-nr="3">Noch einmal hören</button><button class="q" data-x="zu">Später</button></div><p><small>Bitte keine Namen eintragen. Das Protokoll bleibt auf diesem Gerät.</small></p>`,
    'breit'
  );
  const f = $('wasForm');
  f.onsubmit = e => {
    e.preventDefault();
    const t = $('wasIn').value.trim();
    if (!t || S.proto.length >= 10) return;
    S.proto.push({ t, g: 0 });
    save();
    ovWas();
    $('wasIn').focus();
  };
}

/* ---------- Notenschrank und Schluss ---------- */
function schrankAuf() {
  if (S.offen || busy) return;
  busy++;
  acts([]);
  spiele('schrank', { laut: 0.9 });
  tw(
    2.4,
    k => schrankTuer(ease(k)),
    () => {
      busy--;
      S.offen = 1;
      save();
      ui(1);
      setTimeout(ovZettel, 500);
    }
  );
}
function schrankTuer(k) {
  if (M.schranktuer0) M.schranktuer0.rotation.y = -k * 1.95;
  if (M.schranktuer1) M.schranktuer1.rotation.y = k * 1.85;
}
function ovZettel() {
  if (S.satzw != null && SATZW[S.satzw][1]) return ovProgramm();
  const x = '<i><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 10C16 17 24 26 33 35M32 6C25 14 15 26 7 34"/></svg></i>';
  blattOv(
    `<p class="zo">Programmzettel</p><h2>Eine letzte Frage</h2><p>Drei Sätze habt ihr gespielt. In Satz I hörtet ihr das Publikum von 1952, in Satz II kam der Regen, in Satz III blieb die App stumm.</p><p><b>In welchem Satz habt ihr Cages 4′33″ wirklich aufgeführt?</b> Einigt euch und kreuzt an.</p><div class="kreuze">${SATZW.map((q, i) => `<button class="kreuz" data-x="satzw" data-i="${i}">${x}${q[0]}</button>`).join('')}</div><p class="feder meld" id="meld" aria-live="polite"></p>`,
    '<button class="q" data-x="zu">Später</button>'
  );
}
function satzGewaehlt(i) {
  const b = OV.querySelector(`[data-x=satzw][data-i="${i}"]`);
  if (b) b.classList.add('x');
  tick(3200, 0.02, 0.05);
  if (!SATZW[i][1]) {
    tick(260, 0.1, 0.16);
    if (b) b.classList.add('nein');
    $('meld').textContent = i === 4 ? 'Ihr habt gewartet, gelauscht und nichts gespielt. Mehr verlangt die Partitur nicht.' : 'Wind, Regen und Publikum kamen aus der App. Jemand hat sie ausgesucht. Passt das zu Klängen, die niemand beabsichtigt?';
    return;
  }
  S.satzw = i;
  if (S.st === 'schrank') {
    S.st = 'frei';
    S.role++;
  }
  save();
  tick(1250, 0.1, 0.18);
  setTimeout(() => tick(1670, 0.1, 0.25), 130);
  ui(1);
  setTimeout(() => bogenDrehen(() =>
    blattOv(
      `<p class="zo">Rückseite</p><h2>${i === 2 ? 'Im dritten Satz' : 'In allen drei Sätzen'}</h2>${
        i === 2
          ? '<p>Wind, Regen und selbst das Atmen im Publikum waren geplant: Eine KI hat sie erzeugt, ein Programm hat sie abgespielt. Erst im dritten Satz wart ihr mit Klängen allein, die niemand beabsichtigt hat.</p><p>Man kann es auch anders sehen: Euer eigener Raum klang in allen drei Sätzen mit. Wer genau hingehört hat, hat auch dort schon 4′33″ erlebt.</p>'
          : '<p>Euer eigener Raum klang die ganze Zeit mit, auch wenn aus der App noch anderes kam. So gesehen habt ihr dreimal gehört, was niemand geplant hat.</p><p>Man kann es auch strenger sehen: Wind, Regen und Publikum waren geplant, eine KI hat sie erzeugt. Dann gilt erst der dritte Satz.</p>'
      }<p>Welche Antwort überzeugt euch mehr? Das klärt ihr mit den anderen Gruppen.</p><p class="feder" style="padding:0;text-align:center;margin-top:16px">Das war die letzte Aufgabe. Das Tor steht offen.</p>`,
      '<button data-x="raus">Hinausgehen</button><button class="q" data-x="programm">Unser Programm</button>',
      { fest: 1 }
    )
  ), 700);
}
/* das Blatt umdrehen: bis zur Kante, Inhalt tauschen, weiter */
function bogenDrehen(neu) {
  const b = $('bogen');
  spiele('blatt', { teil: zufall(2), laut: 0.3, hall: 0.2 });
  if (!b || ruhig() || !b.animate) return neu();
  b.animate([{ transform: 'perspective(1600px) rotateY(0)' }, { transform: 'perspective(1600px) rotateY(90deg)', filter: 'brightness(.6)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
    neu();
    const c = $('bogen');
    c && c.animate([{ transform: 'perspective(1600px) rotateY(-90deg)', filter: 'brightness(.6)' }, { transform: 'perspective(1600px) rotateY(0)' }], { duration: 340, easing: 'ease-out' });
  };
}
let vonEnde = false; // das Programm wurde von der Schlusstafel aus geöffnet
const programmKnoepfe = () => (vonEnde ? '<button class="q" data-x="ende">Zurück zum Ende</button>' : `<button class="q" data-x="zu">Schließen</button>${S.st === 'frei' ? '<button class="q" data-x="raus">Hinausgehen</button>' : ''}`) + KT_KNOPF;
/* Das Programm der Gruppe: gedruckt ist, was für alle gleich ist, mit der Hand steht da, was sie selbst gehört und entschieden hat */
function ovProgramm() {
  const m = Math.max(1, Math.round(S.t / 60)),
    satzZ = (r, d, h) => `<div><p class="z"><b>${r}</b>Tacet<i></i>${d}</p>${h ? `<p class="feder">${h}</p>` : ''}</div>`,
    zeile = (t, h) => `<div><p class="z">${t}</p>${h ? `<p class="feder">${h}</p>` : ''}</div>`;
  blattOv(
    `<p class="zo">Programm</p><p class="gz">4′33″</p><p class="mi">John Cage, 1952<br><i>aufgeführt von ${S.n} Personen in ${m === 1 ? 'einer Minute' : m + ' Minuten'}</i></p><div class="satzl">
    ${satzZ('I', '33″', ORTEN.map(o => o.n).join(', '))}
    ${zeile('<b>Umbau</b>&ensp;Flügel mit Schraube, Gummi und Muttern')}
    ${satzZ('II', '40″', S.plan2 ? S.plan2.map(i => WANN[i].n).join(', ') : '')}
    ${zeile('<b>Orakel</b>&ensp;sechs Klänge aus drei Münzen', (S.folge.length ? S.folge.map(i => DING[klangVon(ZEICHEN[i])].n).join(', ') + '. ' : '') + (S.komp != null ? 'Komponiert von: ' + KOMP[S.komp][0] : ''))}
    ${satzZ('III', S.lang3 === 80 ? '1′ 20″' : '40″', S.proto.map(p => esc(p.t) + (p.g ? ' (geplant)' : '')).join(', '))}
    ${S.satzw != null ? zeile('<b>4′33″</b>&ensp;haben wir', SATZW[S.satzw][0] + ' aufgeführt.') : ''}
    ${S.gelesen.scheibe ? zeile('<b>Fundstück</b>', 'eine silberne Scheibe aus der Zukunft') : ''}</div>
    <p class="mi" style="margin:14px 0 0;font-size:16.5px"><i>${S.stoer ? `${S.stoer}-mal unterbrochen` : 'Ohne Unterbrechung aufgeführt'}</i></p>`,
    `<button data-x="fragen">Umdrehen</button>${programmKnoepfe()}`,
    { name: 'Unser Programm', fest: vonEnde }
  );
}
function ovFragen() {
  blattOv(
    `<p class="zo">Rückseite</p><h2>Für das Gespräch im Kurs</h2><ol>${FRAGEN.map(t => `<li>${t}</li>`).join('')}</ol>`,
    `<button data-x="vorn">Umdrehen</button>${programmKnoepfe()}`,
    { name: 'Rückseite des Programms', fest: vonEnde }
  );
}
function hinaus() {
  ovZu();
  if (busy) return;
  acts([]);
  say('');
  lauscheAus();
  const draussen = () => {
    spiele('grillen', { laut: 0.8, ein: 2.5, hall: 0.1 });
    grillen = 1;
  };
  let grillen = 0;
  laufe(null, {
    P: [[0, -8.6], [0, -13.6]],
    blick: PI,
    unterwegs: (y, rest) => {
      if (!grillen && y < -7.4) draussen();
      if (rest < 1.9) $('blende').classList.add('zu');
    },
    done: () => {
      if (!grillen) draussen();
      $('blende').classList.add('zu');
      busy++;
      setTimeout(() => {
        busy--;
        HOME.copy(B(0, -7.2, AUGE));
        camP.copy(HOME);
        yaw = PI;
        vonEnde = false;
        ovDraussen();
      }, 350);
    }
  });
  mode = 'raum';
  $('back').hidden = true;
}
/* Der Schluss in vier Bildern: Halle im Abendlicht, Tor zu, Licht aus, Ende. Ein Tipp springt gleich zum Ende */
const SCHLUSS = ['draussen.webp', 'draussen_zu.webp', 'draussen_aus.webp'];
let schlussNr = 0;
function ovDraussen(gleich) {
  ovFrei();
  const nr = ++schlussNr;
  document.body.classList.add('liest');
  OV.innerHTML = `<div class="raus" role="dialog" aria-modal="true" aria-label="Schluss"><div class="rausb" id="rausb">${SCHLUSS.map((n, i) => `<img alt="${['Die Konzerthalle am Waldrand in der Abenddämmerung, drinnen brennt Licht', 'Das Tor ist zu, durch die Ritzen fällt noch Licht', 'Die Halle liegt dunkel da'][i]}" src="${bildUrl(n)}" ${i ? 'class="weg"' : ''} draggable="false">`).join('')}</div><p class="satzu" id="satzu" aria-live="polite"></p><div class="endek" id="endek" hidden></div></div>`;
  OV.className = 'ov klar';
  OV.hidden = false;
  ovFest = 1;
  const da = () => nr === schlussNr && $('rausb'),
    B1 = [...OV.querySelectorAll('.rausb img')],
    zeig = (i, d) => {
      B1[i].style.transition = `opacity ${d}s`;
      B1[i].classList.remove('weg');
    },
    sagt = t => {
      const e = $('satzu');
      e.style.opacity = 0;
      setTimeout(
        () => {
          if (!da()) return;
          e.textContent = t;
          e.style.opacity = t ? 1 : 0;
        },
        ruhig() ? 0 : 420
      );
    },
    uhren = [],
    dann = (s, fn) => uhren.push(setTimeout(() => da() && fn(), s * 1000)),
    ende = () => {
      if (!da() || !$('endek').hidden) return;
      uhren.forEach(clearTimeout);
      $('satzu').style.opacity = 0;
      zeig(1, 0.3);
      zeig(2, 0.8);
      endeZeigen();
    };
  bildFinger($('rausb'), 0.57, [1600, 1000], ende);
  setTimeout(() => $('blende').classList.remove('zu'), 60);
  if (gleich || ruhig()) return ende();
  sagt('Hinter euch leuchtet die Halle, im Gras zirpen Grillen.');
  dann(3.9, () => sagt('Welcher von diesen Klängen ist geplant?'));
  dann(7.6, () => {
    sagt('');
    zeig(1, 0.22);
    spiele('bank', { laut: 1.5, hoehe: 0.42, hall: 1 });
    spiele('buehne', { laut: 0.5, hoehe: 0.55, hall: 1 });
  });
  dann(9.6, () => {
    zeig(2, 0.12);
    tick(3100, 0.05, 0.03);
    LAUFT.forEach(h => h.g && h.s && h.s.loop && h.g.gain.setTargetAtTime(0.32, AC.currentTime, 1.6)); // die Grillen treten zurück
  });
  dann(11.2, endeZeigen);
}
/* Tafel „Ende“ */
function endeZeigen() {
  const e = $('endek');
  if (!e || !e.hidden) return;
  S.ende = (S.ende || 0) + 1;
  save();
  const m = Math.max(1, Math.round(S.t / 60));
  e.innerHTML = `<p class="ew">Ende</p><div class="el"></div><p class="ez">Ihr habt <b>4′33″</b> von John Cage aufgeführt.</p><p class="ed">${S.n} Personen, ${m === 1 ? 'eine Minute' : m + ' Minuten'} in der Halle${S.satzw != null ? `.<br>Eure Antwort auf die letzte Frage: <b>${SATZW[S.satzw][0]}</b>` : ''}.</p><p class="ed">Alle Aufgaben sind gelöst. Nehmt euer Programm mit in das Gespräch im Kurs.</p>
    <div class="leistu"><button data-x="programm">Unser Programm</button>${KT_KNOPF}<button class="q" data-x="rein">Noch einmal in die Halle</button><button class="q" data-x="neu">Von vorn beginnen</button></div>`;
  e.hidden = false;
  tick(1250, 0.05, 0.5);
}
function hinein() {
  schlussNr++;
  ovZu();
  ruhe(1);
  yaw = 0;
  pitch = 0.02;
  camP.copy(HOME);
  camQ.copy(Q(pitch, yaw));
  ui(1);
}

/* ---------- Lesestoff ---------- */
function ovLeinwand() {
  ov('<h2>Weiß auf Weiß</h2><p>1951 malte Robert Rauschenberg Bilder, die nichts zeigen außer weißer Farbe. Auf ihnen erscheinen Licht, Schatten und Staub aus dem Raum. Jede Stunde sieht so ein Bild anders aus.</p><p>John Cage kannte diese Bilder. Er schrieb später, sie seien zuerst da gewesen, sein stilles Stück danach.</p><p><b>Auftrag:</b> Seht dieselbe Leinwand noch einmal an, wenn es regnet und wenn es Abend ist.</p><div class="row"><button data-x="zu">Weiter schauen</button></div>', 'schmal');
}

/* ---------- Hilfe, Einführung, Lehrkraft ---------- */
function ovHilfe() {
  const L = HILFE[S.st](),
    n = Math.min(L.length, S.hint[S.st] || 0);
  ov(
    `<h2>Hilfe</h2><p><b>Jetzt dran:</b> ${AUFTRAG[S.st]}</p>${n ? '<ol>' + L.slice(0, n).map(t => `<li>${t}</li>`).join('') + '</ol>' : '<p>Kommt ihr nicht weiter? Beratet euch zuerst. Jede Hilfe verrät etwas mehr.</p>'}<div class="row">${n < L.length ? `<button data-x="tipp">${n ? 'Nächste Hilfe' : 'Erste Hilfe zeigen'}</button>` : ''}<button class="q" data-x="heft">Programmheft lesen</button><button class="q" data-x="zu">Schließen</button>${KT_KNOPF}</div>`,
    'schmal'
  );
}
function rollenText() {
  const e = $('rt');
  if (e) e.textContent = `Jede Person wählt eine Farbe: ${PN.slice(0, S.n).join(', ')}. Oben links steht, wer das iPad bedient und wer bei Entscheidungen das letzte Wort hat. Danach wechselt ihr.`;
  OV.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === S.n));
}
function ovIntro() {
  ov(
    `<h1>Die Halle von Woodstock</h1><p>29. August 1952, eine Konzerthalle aus Holz, mitten im Wald. Der Pianist David Tudor setzt sich an den Flügel, schließt den Deckel über den Tasten und startet eine Stoppuhr. Das neue Stück von John Cage beginnt. Tudor spielt darin keinen einzigen Ton.</p><p>Heute sind die Bänke leer. <b>Ihr führt das Stück auf</b>, in drei Sätzen. Wird es still genug, hört ihr vielleicht noch das Publikum von damals. In den Pausen baut ihr den Flügel um und lasst Münzen komponieren. Wer alles geschafft hat, dem öffnet sich der Notenschrank.</p><p><b>Ziehen</b> dreht den Blick, <b>Tippen</b> untersucht einen Gegenstand. Tippt ihr auf den Boden, geht ihr dorthin. ${matchMedia('(pointer: coarse)').matches ? 'Mit zwei Fingern oder einem Doppeltipp' : 'Mit dem Mausrad oder einem Doppelklick'} holt ihr alles näher heran. Fast alles klingt.</p>
    <p>Wie viele seid ihr?</p><div class="row">${[2, 3, 4].map(n => `<button class="q" data-x="n" data-n="${n}" aria-pressed="${S.n === n}">${n}</button>`).join('')}</div><p id="rt"></p><div class="kopfh"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20v-3a11 11 0 0 1 22 0v3"/><rect x="3.5" y="18.5" width="6" height="9" rx="2.6"/><rect x="22.5" y="18.5" width="6" height="9" rx="2.6"/></svg><p><b>Am besten mit Kopfhörern,</b> zu mehreren mit einem Verteiler. Viele Klänge sind sehr leise, und ihr hört, aus welcher Richtung sie kommen. Ohne Kopfhörer: Lautsprecher an und still sein.</p><button class="q" data-x="probe">Hörprobe</button></div><div class="row"><button data-x="start">Eintreten</button>${KT_KNOPF}</div>`,
    '',
    1
  );
  rollenText();
}
let neuArm = 0;
function springe(st) {
  /* für die Lehrkraft: alles davor gilt als gelöst */
  const i = STUFEN.indexOf(st);
  S.ort = i > 2 ? [1, 1, 1, 1] : [0, 0, 0, 0];
  if (i > 3) S.prep = ZIEL.slice();
  if (i > 5) {
    S.plan2 = S.plan2 || [0, 1, 2, 3];
    S.wann = S.plan2.slice();
  }
  if (i > 6) S.tafel = { himmel: 'k0', see: 'eimer', feuer: 'lampe', erde: 'buehne' };
  if (i > 7 && !S.folge.length) S.folge = [0, 1, 2, 3, 4, 5].map(() => zufall(8));
  if (i > 7 && S.komp == null) S.komp = 0;
  if (i > 9 && !S.proto.length) S.proto = [{ t: 'Lüftung', g: 0 }, { t: 'Atem', g: 0 }, { t: 'Stuhl', g: 0 }];
  S.st = st;
  S.on = 1;
  save();
  ovZu();
  gangAus();
  mode = 'raum';
  licht(LICHTFUER[st], 1.5);
  sync();
  ui(1);
}
const OVX = {
  kt: () => {
    satzAus();
    ruhe(0.1);
    save();
    try {
      parent.postMessage({ kt: 'raum-zu' }, '*');
    } catch (e) {}
  },
  zu: () => {
    ovZu();
    ui();
  },
  start: () => {
    S.on = 1;
    save();
    ovZu();
    ui(1);
    spiele('wind', { laut: 0.2, ein: 3, hall: 0.3, schleife: 0 });
  },
  n: b => {
    S.n = +b.dataset.n;
    save();
    rollenText();
    role();
  },
  /* Hörprobe: leise Klänge wie in den Sätzen, um die Lautstärke einzustellen */
  probe: b => {
    if (OVX.pr) OVX.pr.forEach(h => h.stopp(0.3));
    OVX.pr = [satzTon('atem1', 0.2, { pan: -0.6, hall: 0.2, ein: 0.4, schleife: 0 }), satzTon('knarz', 0.24, { teil: 1, pan: 0.7, hall: 0.6, wann: 4.4 })];
    setTimeout(() => OVX.pr && OVX.pr[0].stopp(1), 6800);
    b.closest('.kopfh').querySelector('p').innerHTML = '<b>Links atmet jemand, dann knarrt rechts eine Bank.</b> Stellt so laut, dass ihr das Atmen gerade noch hört.';
    b.textContent = 'Noch einmal';
  },
  satz: b => satzVor(+b.dataset.nr),
  zurKiste: () => {
    ovZu();
    gehe('kiste');
  },
  zumTisch: () => {
    ovZu();
    gehe('tisch', () => !S.gelesen.tafel && ((S.gelesen.tafel = 1), save(), ovTafel()));
  },
  zumFluegel: () => {
    ovZu();
    gehe('fluegel');
  },
  karte: b => {
    wannWahl = +b.dataset.i;
    const d = WANN[wannWahl].d,
      h = spiele(d, { laut: 0.7, schleife: 0 });
    setTimeout(() => h.stopp(0.6), 2200);
    ovWann();
  },
  fach: b => {
    const i = +b.dataset.i;
    if (S.wann[i] != null) S.wann[i] = null;
    else if (wannWahl != null) {
      S.wann[i] = wannWahl;
      wannWahl = null;
      tick(1100, 0.06, 0.08);
    } else return ($('meld').textContent = 'Tippt zuerst unten einen Klang an.');
    save();
    ovWann();
  },
  wannOk: wannPruefen,
  wannNeu: () => {
    S.st = 'satz2';
    licht('truebe', 1);
    regenAn(0);
    satzVor(2);
  },
  komp: b => kompGewaehlt(+b.dataset.i),
  nochmal: () => {
    ovZu();
    S.folge = [];
    S.linien = [];
    S.neu++;
    save();
    gehe('tisch');
    ui(1);
  },
  geplant: b => {
    const p = S.proto[+b.dataset.i];
    p.g = p.g ? 0 : 1;
    save();
    ovWas();
  },
  weg: b => {
    S.proto.splice(+b.dataset.i, 1);
    save();
    ovWas();
  },
  wasOk: () => {
    naechste('schrank');
    ui();
    holz(1.6, 0.4);
    ov('<h2>Ein Klicken</h2><p>Auf der Bühne ist etwas aufgesprungen. Das Geräusch kam vom Notenschrank.</p><div class="row"><button data-x="zumSchrank">Nachsehen</button></div>', 'schmal', 1);
  },
  zumSchrank: () => {
    ovZu();
    gehe('schrank');
  },
  satzw: b => satzGewaehlt(+b.dataset.i),
  programm: () => {
    vonEnde = !!OV.querySelector('.raus');
    ovProgramm();
  },
  ende: () => ovDraussen(1),
  fragen: () => bogenDrehen(ovFragen),
  vorn: () => bogenDrehen(ovProgramm),
  raus: hinaus,
  rein: hinein,
  heft: () => {
    ovZu();
    ovHeft();
  },
  heftVor: () => heftBlatt(1),
  heftWeg: () => heftBlatt(-1),
  heftZu: heftHin,
  tipp: () => {
    S.hint[S.st] = (S.hint[S.st] || 0) + 1;
    save();
    ovHilfe();
  },
  lang3: b => {
    S.lang3 = +b.dataset.s;
    save();
    OV.querySelectorAll('[data-x=lang3]').forEach(e => e.setAttribute('aria-pressed', +e.dataset.s === S.lang3));
  },
  lauter: b => {
    S.lauter = +b.dataset.s;
    save();
    OV.querySelectorAll('[data-x=lauter]').forEach(e => e.setAttribute('aria-pressed', +e.dataset.s === S.lauter));
  },
  sprung: b => springe(b.dataset.s),
  neu: b => {
    if (!neuArm) {
      neuArm = 1;
      b.textContent = 'Wirklich neu starten?';
      return;
    }
    neuArm = 0;
    schlussNr++;
    satzAus();
    ruhe(0.2);
    S = Object.assign(fresh(), { n: S.n, lang3: S.lang3, lauter: S.lauter });
    save();
    muenz.lag = null;
    gangAus();
    mode = 'raum';
    sitzt = 0;
    HOME.copy(B(0, -6.1, AUGE));
    yaw = 0;
    pitch = 0.02;
    schrankTuer(0);
    licht('abend', 1);
    regenAn(0);
    sync();
    ui(1);
    ovIntro();
  }
};
OV.addEventListener('click', e => {
  const b = e.target.closest('[data-x]');
  if (b && !b.disabled) {
    audio();
    OVX[b.dataset.x](b);
  } else if (e.target === OV && !ovFest) {
    ovZu();
    ui();
  }
});
$('back').onclick = zurueck;
$('weg').onclick = zoomAus;
$('hilfe').onclick = ovHilfe;
{
  const b = $('lk');
  let h, fertig;
  b.onpointerdown = () => {
    fertig = 0;
    h = setTimeout(() => {
      fertig = 1;
      ov(LEHR(), 'breit');
    }, 1100);
  };
  b.onpointerup = b.onpointerleave = () => clearTimeout(h);
  b.onclick = () => {
    if (!fertig) say('Für die Lehrkraft: den Knopf gedrückt halten.');
  };
  b.oncontextmenu = e => e.preventDefault();
}

/* ---------- Licht, Wetter, bewegliche Teile ---------- */
/* Lichtstimmungen: S direkte Sonne, A von der Sonne aufgehelltes Holz, B Himmel und Wald, C Lampen; aus = Waldbild (0 Abend, 1 Regen), ton = dessen Farbe */
const STIMMUNG = {
  abend: { S: [1, 0.86, 0.68], A: [0.86, 0.98, 1.05], B: [1.1, 0.94, 0.98], C: [0, 0, 0], grau: 0.35, aus: 0, ton: [0.6, 0.59, 0.58], dunst: [0.055, 0.04, 0.022], dk: 0.012, e: 1.28, laub: 0.6, strahl: 5, lampe: 0 },
  truebe: { S: [0, 0, 0], A: [0, 0, 0], B: [0.98, 0.95, 0.98], C: [0, 0, 0], grau: 0.6, aus: 0.75, ton: [0.6, 0.63, 0.67], dunst: [0.02, 0.026, 0.03], dk: 0.014, e: 1.5, laub: 0, strahl: 0, lampe: 0 },
  regen: { S: [0, 0, 0], A: [0, 0, 0], B: [0.72, 0.78, 0.9], C: [0, 0, 0], grau: 0.75, aus: 1, ton: [0.46, 0.52, 0.58], dunst: [0.016, 0.022, 0.026], dk: 0.02, e: 1.6, laub: 0, strahl: 0, lampe: 0 },
  daemmer: { S: [0, 0, 0], A: [0, 0, 0], B: [0.05, 0.08, 0.16], C: [1, 1, 1], grau: 0.8, aus: 1, ton: [0.045, 0.07, 0.13], dunst: [0.012, 0.009, 0.006], dk: 0.012, e: 1.18, laub: 0, strahl: 0, lampe: 1 },
  satz3: { S: [0, 0, 0], A: [0, 0, 0], B: [0.035, 0.055, 0.1], C: [0.1, 0.1, 0.1], grau: 0.8, aus: 1, ton: [0.02, 0.035, 0.075], dunst: [0.002, 0.002, 0.003], dk: 0.01, e: 0.9, laub: 0, strahl: 0, lampe: 0.12 }
};
const LICHTFUER = { ankunft: 'abend', satz1: 'abend', orten: 'abend', klavier: 'abend', satz2: 'truebe', wann: 'regen', sammeln: 'regen', orakel: 'regen', satz3: 'daemmer', was: 'daemmer', schrank: 'daemmer', frei: 'daemmer' };
const LJ = {}; // aktueller Stand
let lichtTw = null,
  EICH = { S: 2, A: 5, B: 5.5, C: 9, e: 1 };
function lichtSetzen(o) {
  Object.assign(LJ, o);
  const f = (u, a, k) => u.value.setRGB(a[0] * k, a[1] * k, a[2] * k);
  f(U.kS, o.S, EICH.S);
  f(U.kA, o.A, EICH.A);
  f(U.kB, o.B, EICH.B);
  f(U.kC, o.C, EICH.C);
  AUS.misch.value = o.aus;
  AUS.ton.value.setRGB(...o.ton);
  U.dunst.value.setRGB(...o.dunst);
  U.dunstK.value = o.dk;
  U.belicht.value = o.e * EICH.e;
  U.laubK.value = o.laub;
  U.grau.value = o.grau;
  if (M.partitur && M.partitur.bild) M.partitur.bild.uniforms.leuchten.value = o.lampe * 0.16; // damit die Partitur abends lesbar bleibt
  ['schranktuer0', 'schranktuer1'].forEach(n => M[n] && M[n].children.forEach(c => c.material.uniforms.leuchten && (c.material.uniforms.leuchten.value = o.lampe * 0.07))); // und der Notenschrank zu finden ist
  STRAHL.m.uniforms.k.value = o.strahl;
  STRAHL.g.visible = o.strahl > 0.01;
  BIRNEN.forEach(b => (b.material.opacity = o.lampe));
  GLUT.forEach((b, i) => b.color.setRGB(o.lampe * 5 + 0.02, o.lampe * 3.6 + 0.02, o.lampe * 2 + 0.018));
}
function licht(n, d = 2) {
  const z = STIMMUNG[n],
    a = JSON.parse(JSON.stringify(LJ.S ? LJ : z)),
    m = (x, y, k) => (Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * k) : x + (y - x) * k);
  LJ.name = n;
  if (lichtTw) lichtTw.tot = 1;
  const ich = (lichtTw = {});
  tw(Math.max(0.02, d), k => {
    if (ich.tot) return;
    const o = {};
    for (const s in z) o[s] = m(a[s], z[s], k);
    lichtSetzen(o);
  });
}
let blitzT = -9;
const blitz = () => (blitzT = performance.now());

/* Deckel über den Tasten: 0 offen, 1 geschlossen */
let deckelK = 0;
function deckel(z, d, done) {
  const a = deckelK;
  tw(
    d,
    k => {
      deckelK = a + (z - a) * ease(k);
      TAST.rotation.x = -1.815 * (1 - deckelK);
    },
    done
  );
}

/* weiche Punkte für Lichthöfe und Staub */
const punktBild = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(0.35, 'rgba(255,255,255,.45)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
/* Lichthof der Lampen: fällt sehr weich ab, damit kein Rand zu sehen ist */
const hofBild = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 16; i++) {
    const r = i / 16;
    v.addColorStop(r, `rgba(255,255,255,${(Math.pow(1 - r, 2.6) * (1 - r * r * 0.3)).toFixed(4)})`);
  }
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const BIRNEN = [],
  GLUT = [];
function lampenLicht() {
  INFO.lampen.forEach(([x, y, z], i) => {
    const birne = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: hofBild, color: 0xffb469, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    h.scale.setScalar(0.85);
    GLUT.push(birne.material);
    BIRNEN.push(h);
    const g = M['lampe' + i];
    birne.position.set(x - g.position.x, y + 0.05 - g.position.y, z - g.position.z);
    h.position.set(x - g.position.x, y + 0.02 - g.position.y, z - g.position.z);
    g.add(birne, h);
  });
}
/* Sonnenstrahlen in der staubigen Luft: dünne Scheiben hinter jeder Öffnung */
const STRAHL = { g: new THREE.Group(), m: null, fein: null, grob: null };
function strahlen(dicht = 4) {
  const P = [],
    T = [],
    D = SONNE.clone().negate(),
    oeffn = [];
  /* [Mitte, Breitenrichtung, Breite, Unterkante, Höhe] in Szenenmaßen */
  const BX = 5.5,
    YS = -9;
  [[-2.5, 0.92, 4.05, 0.95], [-1.25, 0.92, 4.05, 1.55], [0, 0.92, 4.05, 2.15], [1.25, 0.92, 4.05, 1.55], [2.5, 0.92, 4.05, 0.95]].forEach(([x, b, z, h]) => oeffn.push([B(x, YS, z), V(1, 0, 0), b, h, 0.55]));
  oeffn.push([B(0, YS, 0), V(1, 0, 0), 4.6, 3.2, 0.5]);
  [[-5.147, 1.25, 1.3, 1.35], [2.566, 1.25, 1.3, 1.35], [5.137, 1.45, 1.3, 1.35]].forEach(([y, b, z, h]) => oeffn.push([B(-BX, y, z), V(0, 0, -1), b, h, 0.8]));
  oeffn.push([B(-BX, -2.571, 0), V(0, 0, -1), 2.2, 2.55, 0.7]);
  oeffn.forEach(([m, r, b, h, k]) => {
    const n = Math.max(dicht > 3 ? 4 : 2, Math.round(b * dicht)),
      L = 11;
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n - 0.5) * b,
        rand = 1 - Math.pow(Math.abs(s / b) * 2, 6),
        a = m.clone().addScaledVector(r, s),
        c = a.clone().add(V(0, h, 0)),
        a2 = a.clone().addScaledVector(D, L),
        c2 = c.clone().addScaledVector(D, L),
        st = (k / n) * rand * Math.min(1, b);
      [[a, 0, 0], [c, 0, 1], [c2, 1, 1], [a, 0, 0], [c2, 1, 1], [a2, 1, 0]].forEach(([p, u, v]) => {
        P.push(p.x, p.y, p.z);
        T.push(u, v, st);
      });
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('t', new THREE.Float32BufferAttribute(T, 3));
  if (!STRAHL.m) STRAHL.m = new THREE.ShaderMaterial({
    uniforms: Object.assign({ k: { value: 1 } }, U),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 t; varying vec3 vT, vP; void main(){ vT = t; vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D laubT; uniform vec3 sx, sy, kS, sonne; uniform float zeit, boe, k, belicht; varying vec3 vT, vP;
      void main(){
        float f = smoothstep(0.,.05,vT.y)*smoothstep(1.,.95,vT.y)*pow(1.-vT.x,1.4)*smoothstep(0.,.03,vT.x);
        if(vP.y < .02 || f < .004) discard;
        vec3 z = normalize(cameraPosition - vP); f *= vT.z*k*(.35 + 1.3*pow(max(dot(-z, sonne),0.), 5.))*smoothstep(.15, 1.6, distance(cameraPosition, vP));
        if(f < .002) discard;
        vec2 q = vec2(dot(vP,sx), dot(vP,sy)), w = vec2(sin(zeit*.55+q.y*.35), cos(zeit*.43+q.x*.31))*(.05+.16*boe);
        float a = texture2D(laubT, q*.105 + w*.35 + .13).r, b = texture2D(laubT, q.yx*.19 - w*.8 + .41).r;
        gl_FragColor = vec4(vec3(1.,.80,.52)*f*smoothstep(.36,.68,a*.62+b*.38)*.17*belicht, 1.); }`
  });
  const o = new THREE.Mesh(g, STRAHL.m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  o.visible = dicht > 3;
  STRAHL[dicht > 3 ? 'fein' : 'grob'] = o;
  STRAHL.g.add(o);
  SC.add(STRAHL.g);
}
/* Staub: wenige, kleine Teilchen, die torkeln und langsam sinken */
const SN = 70,
  SV = Array.from({ length: SN }, () => [0, 0, 0]);
let STAUB;
function staub() {
  const p = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) {
    p[i * 3] = (Math.random() - 0.5) * 9;
    p[i * 3 + 1] = Math.random() * 3.6;
    p[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  STAUB = new THREE.Points(g, new THREE.PointsMaterial({ map: punktBild, color: 0xffd9a0, size: 0.018, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  STAUB.frustumCulled = false;
  SC.add(STAUB);
}
/* Regen vor Türen und Fenstern */
let REG,
  regK = 0,
  regZ = 0;
function regenBauen() {
  const n = KLEIN ? 500 : 900,
    p = new Float32Array(n * 6),
    k = new Float32Array(n * 2),
    zone = i => {
      const r = Math.random();
      return i % 5 < 2 ? [(Math.random() - 0.5) * 9, 9.6 + r * 7] : i % 5 < 4 ? [-6.0 - r * 6, (Math.random() - 0.5) * 17] : [6.0 + r * 5, (Math.random() - 0.5) * 12];
    };
  for (let i = 0; i < n; i++) {
    const [x, z] = zone(i),
      h = Math.random();
    p.set([x, 0, z, x + 0.012, 1, z], i * 6);
    k.set([h, h], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('ph', new THREE.BufferAttribute(k, 1));
  REG = new THREE.LineSegments(
    g,
    new THREE.ShaderMaterial({
      uniforms: { zeit: U.zeit, st: { value: 0 }, hell: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'attribute float ph; uniform float zeit; varying float a; void main(){ vec3 p = position; float o = p.y, f = fract(ph + zeit*(1.05 + ph*.35)); p.y = 6.2 - f*6.6 + o*.34; p.x += o*.03; a = o; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform float st, hell; varying float a; void main(){ gl_FragColor = vec4(vec3(.78,.86,.92)*hell, a*.30*st); }'
    })
  );
  REG.frustumCulled = false;
  REG.visible = false;
  SC.add(REG);
}
const regenAn = k => (regZ = k);
/* Wassertropfen vom Dach in den Eimer */
const TROPF = { an: 0, m: null, t: [0.13, 2.27, 2.75, 4.18, 4.55, 6.08, 6.35, 7.98, 8.3] };
function tropfenBauen() {
  const g = new THREE.SphereGeometry(0.012, 8, 8);
  g.scale(0.7, 1.9, 0.7);
  TROPF.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xaebdc8, transparent: true, opacity: 0.8 }));
  TROPF.m.visible = false;
  SC.add(TROPF.m);
}

/* ---------- Bildflächen ---------- */
const papier = (g, w, h, f = '#efe6cf') => {
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  let s = 11;
  const z = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${120 + z() * 60},${90 + z() * 50},${40 + z() * 40},${z() * 0.07})`;
    g.fillRect(z() * w, z() * h, 1 + z() * 3, 1 + z() * 2);
  }
  const v = g.createLinearGradient(0, 0, w, h);
  v.addColorStop(0, 'rgba(120,80,30,.10)');
  v.addColorStop(0.5, 'rgba(255,255,255,0)');
  v.addColorStop(1, 'rgba(110,70,20,.16)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
};
const SERIF = 'Alegreya, Georgia, serif',
  SANS = '"Alegreya Sans", system-ui, sans-serif';
function partiturMalen(g, w, h) {
  papier(g, w, h);
  const m = w / 2,
    v = g.createLinearGradient(m - 60, 0, m + 60, 0);
  v.addColorStop(0, 'rgba(60,40,10,0)');
  v.addColorStop(0.5, 'rgba(60,40,10,.35)');
  v.addColorStop(1, 'rgba(60,40,10,0)');
  g.fillStyle = v;
  g.fillRect(m - 60, 0, 120, h);
  g.fillStyle = '#2a2018';
  g.textAlign = 'center';
  g.font = `400 34px ${SERIF}`;
  g.fillText('John Cage', w * 0.25, h * 0.3);
  g.font = `700 88px ${SERIF}`;
  g.fillText('4′33″', w * 0.25, h * 0.48);
  g.font = `italic 400 27px ${SERIF}`;
  g.fillText('für jedes Instrument', w * 0.25, h * 0.61);
  g.fillText('oder jede Besetzung', w * 0.25, h * 0.67);
  ['I', 'II', 'III'].forEach((r, i) => {
    const y = h * (0.24 + i * 0.24);
    g.font = `700 46px ${SERIF}`;
    g.fillText(r, w * 0.75, y);
    g.font = `400 40px ${SERIF}`;
    g.fillText('TACET', w * 0.75, y + 48);
  });
}
function tafelMalen(g, w, h) {
  if (!g) return BLD.tafel.zeichne(tafelMalen);
  papier(g, w, h, '#ece2c8');
  g.strokeStyle = 'rgba(70,45,20,.55)';
  g.lineWidth = 3;
  const zw = w / 4,
    zh = h / 2;
  ZEICHEN.forEach((z, i) => {
    const x = (i % 4) * zw,
      y = Math.floor(i / 4) * zh,
      k = klangVon(z);
    g.strokeRect(x + 7, y + 7, zw - 14, zh - 14);
    z.b.forEach((b, j) => {
      const yy = y + 128 - j * 38,
        l = zw * 0.26;
      g.fillStyle = '#2b1f14';
      if (b) g.fillRect(x + zw / 2 - l, yy, l * 2, 20);
      else {
        g.fillRect(x + zw / 2 - l, yy, l * 0.84, 20);
        g.fillRect(x + zw / 2 + l * 0.16, yy, l * 0.84, 20);
      }
    });
    g.textAlign = 'center';
    g.fillStyle = '#6a4a28';
    g.font = `italic 400 42px ${SERIF}`;
    g.fillText(z.n, x + zw / 2, y + 204);
    g.fillStyle = z.fest ? '#2b1f14' : '#24386b';
    g.font = z.fest ? `700 41px ${SANS}` : '600 54px Caveat, cursive';
    if (k) g.fillText(DING[k].n, x + zw / 2, y + 272, zw - 26);
    else {
      g.setLineDash([8, 8]);
      g.strokeStyle = 'rgba(36,56,107,.6)';
      g.beginPath();
      g.moveTo(x + zw * 0.2, y + 278);
      g.lineTo(x + zw * 0.8, y + 278);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = 'rgba(70,45,20,.55)';
    }
  });
}
function zettelMalen(g, w, h) {
  papier(g, w, h, '#efe7d2');
  g.fillStyle = '#2a2018';
  g.textAlign = 'center';
  g.font = `700 34px ${SERIF}`;
  g.fillText('Konzert im Wald', w / 2, h * 0.17);
  g.font = `400 21px ${SERIF}`;
  g.fillText('29. August 1952', w / 2, h * 0.25);
  g.fillStyle = 'rgba(42,32,24,.55)';
  for (let i = 0; i < 9; i++) g.fillRect(w * (i % 3 === 2 ? 0.28 : 0.18), h * (0.36 + i * 0.058), w * (i % 3 === 2 ? 0.44 : 0.64), 4);
}
/* ---------- Münzen ---------- */
const MUENZ = [];
const MORT = [B(-2.5, 2.56, 0.7715), B(-2.37, 2.72, 0.7715), B(-2.5, 2.88, 0.7715)];
function muenzenBauen() {
  const seite = kopf =>
    leinwand(256, 256, (g, w) => {
      const m = w / 2;
      g.fillStyle = kopf ? '#d9a85c' : '#cf9c50';
      g.fillRect(0, 0, w, w);
      g.strokeStyle = 'rgba(90,50,10,.75)';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(m, m, 114, 0, 7);
      g.stroke();
      g.fillStyle = 'rgba(80,42,8,.86)';
      if (kopf) {
        /* schlichter Kopf im Profil */
        g.beginPath();
        g.moveTo(96, 206);
        g.bezierCurveTo(100, 186, 98, 176, 88, 160);
        g.bezierCurveTo(62, 118, 78, 58, 130, 52);
        g.bezierCurveTo(166, 50, 180, 78, 178, 104);
        g.lineTo(194, 132);
        g.lineTo(180, 138);
        g.lineTo(180, 158);
        g.bezierCurveTo(178, 170, 160, 170, 152, 168);
        g.bezierCurveTo(150, 184, 154, 196, 166, 206);
        g.closePath();
        g.fill();
      } else {
        g.font = `800 150px ${SANS}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('1', m, m + 6);
      }
    });
  const K = seite(1),
    Zl = seite(0),
    rand = stoff({ def: ['PROBE'], farbe: [0.62, 0.38, 0.13], rau: 0.35, metall: 0.9 });
  const flaeche = (bild, oben) => {
    const g = new THREE.CircleGeometry(0.046, 40);
    g.rotateX(oben ? -PI / 2 : PI / 2);
    g.translate(0, oben ? 0.0041 : -0.0041, 0);
    const uv = g.attributes.uv,
      n = uv.count,
      a = new Uint16Array(n * 2);
    for (let i = 0; i < n; i++) {
      a[i * 2] = (uv.getX(i) * 65535) / 8;
      a[i * 2 + 1] = (uv.getY(i) * 65535) / 8;
    }
    g.setAttribute('uvH', new THREE.BufferAttribute(a, 2, true));
    g.setAttribute('ton', new THREE.BufferAttribute(new Uint8Array(n * 3).fill(216), 3, true));
    return new THREE.Mesh(g, stoff({ def: ['PROBE', 'BILD'], bild, rau: 0.45, metall: 0.3, spek: 1 }));
  };
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(),
      z = new THREE.CylinderGeometry(0.046, 0.046, 0.008, 40, 1, true);
    z.setAttribute('ton', new THREE.BufferAttribute(new Uint8Array(z.attributes.position.count * 3).fill(216), 3, true));
    g.add(new THREE.Mesh(z, rand), flaeche(K, true), flaeche(Zl, false));
    g.position.copy(MORT[i]);
    g.rotation.y = [0.3, -0.5, 1.1][i];
    SC.add(g);
    MUENZ.push(g);
  }
  schatten(MORT, 0.075, 0.5);
}
/* weicher Schatten unter beweglichen Dingen */
const SCHATT = [];
function schatten(orte, r, k) {
  orte.forEach(o => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: punktBild, color: 0x000000, transparent: true, opacity: k, depthWrite: false }));
    m.rotation.x = -PI / 2;
    m.position.set(o.x, o.y - 0.0048, o.z);
    m.renderOrder = 2;
    SC.add(m);
    SCHATT.push(m);
  });
}
function muenzWurf(r, done, d = 0.95) {
  spiele('muenzen', { laut: 0.9, wann: d * 0.52, hall: 0.35 });
  MUENZ.forEach((g, i) => {
    const y0 = g.rotation.y,
      x0 = g.rotation.x % (2 * PI),
      ziel = (r[i] ? 0 : PI) + 2 * PI * (2 + i),
      dy = (Math.random() - 0.5) * 3,
      hoehe = 0.34 + Math.random() * 0.12,
      ax = (Math.random() - 0.5) * 0.05,
      az = (Math.random() - 0.5) * 0.04,
      p0 = g.position.clone(),
      p1 = MORT[i].clone().add(V(ax, 0, az));
    tw(
      d + i * 0.07,
      k => {
        const auf = k < 0.72 ? Math.sin((k / 0.72) * PI) : Math.abs(Math.sin(((k - 0.72) / 0.28) * PI)) * 0.06;
        g.position.lerpVectors(p0, p1, Math.min(1, k * 1.25));
        g.position.y = MORT[i].y + hoehe * auf;
        g.rotation.x = x0 + (ziel - x0) * Math.min(1, k / 0.74);
        g.rotation.y = y0 + dy * k;
        SCHATT[i].position.x = g.position.x;
        SCHATT[i].position.z = g.position.z;
        SCHATT[i].material.opacity = 0.5 * (1 - Math.min(0.85, auf * hoehe * 2.4));
      },
      i === 2 ? done : null
    );
  });
}

/* ---------- Stoppuhr ---------- */
const UHR = $('uhr');
function uhrMalen(t, d) {
  const q = 2,
    n = 200 * q;
  if (UHR.width !== n) UHR.width = UHR.height = n;
  const g = UHR.getContext('2d'),
    m = n / 2,
    s = q;
  g.clearRect(0, 0, n, n);
  g.save();
  g.translate(m, m + 8 * s);
  g.fillStyle = '#b9b4a8';
  g.fillRect(-7 * s, -98 * s, 14 * s, 16 * s);
  g.fillStyle = '#8d887c';
  g.fillRect(-11 * s, -106 * s, 22 * s, 10 * s);
  let v = g.createLinearGradient(-86 * s, -86 * s, 86 * s, 86 * s);
  v.addColorStop(0, '#f4f1e8');
  v.addColorStop(0.45, '#9b968a');
  v.addColorStop(0.55, '#d8d4c8');
  v.addColorStop(1, '#6f6a5f');
  g.fillStyle = v;
  g.beginPath();
  g.arc(0, 0, 86 * s, 0, 7);
  g.fill();
  g.fillStyle = '#f7f2e4';
  g.beginPath();
  g.arc(0, 0, 76 * s, 0, 7);
  g.fill();
  /* Dauer des Satzes als Bogen */
  const w = x => (x / 60) * 2 * PI - PI / 2;
  g.strokeStyle = 'rgba(178,58,38,.28)';
  g.lineWidth = 9 * s;
  g.beginPath();
  g.arc(0, 0, 66 * s, w(0), w(Math.min(60, d)));
  g.stroke();
  g.strokeStyle = 'rgba(178,58,38,.95)';
  g.beginPath();
  g.arc(0, 0, 66 * s, w(0), w(Math.min(60, t)));
  g.stroke();
  g.strokeStyle = '#2a2520';
  for (let i = 0; i < 60; i++) {
    const a = w(i),
      r = i % 5 ? 56 : 51;
    g.lineWidth = (i % 5 ? 1 : 2.4) * s;
    g.beginPath();
    g.moveTo(Math.cos(a) * 60 * s, Math.sin(a) * 60 * s);
    g.lineTo(Math.cos(a) * r * s, Math.sin(a) * r * s);
    g.stroke();
  }
  g.fillStyle = '#2a2520';
  g.font = `700 ${13 * s}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 5; i <= 60; i += 5) g.fillText(i, Math.cos(w(i)) * 41 * s, Math.sin(w(i)) * 41 * s);
  g.font = `500 ${12 * s}px ${SANS}`;
  g.fillText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, 0, 20 * s);
  const a = w(t);
  g.strokeStyle = '#1d1a16';
  g.lineWidth = 2.6 * s;
  g.beginPath();
  g.moveTo(-Math.cos(a) * 14 * s, -Math.sin(a) * 14 * s);
  g.lineTo(Math.cos(a) * 60 * s, Math.sin(a) * 60 * s);
  g.stroke();
  g.fillStyle = '#1d1a16';
  g.beginPath();
  g.arc(0, 0, 4.5 * s, 0, 7);
  g.fill();
  g.restore();
}

/* ---------- Trefferflächen ---------- */
function treffer() {
  const X = 5.5;
  hit('tor', -2.35, 2.35, -9.5, -9.05, 0, 3.25);
  hit('tuer', -5.8, -5.45, -3.7, -1.45, 0, 2.6);
  [[-5.147, 1.25], [2.566, 1.25], [5.137, 1.45]].forEach(([y, b], i) => hit('fensterw' + i, -5.75, -5.45, y - b / 2, y + b / 2, 1.25, 2.7));
  [[-5.147, 1.25], [-2.576, 1.25], [-0.005, 1.25], [2.566, 1.25]].forEach(([y, b], i) => hit('fenstero' + i, 5.45, 5.75, y - b / 2, y + b / 2, 1.25, 2.7));
  hit('fensters', -3, 3, -9.3, -8.95, 4, 6.3);
  hit('fenstern', -3.2, 3.2, 8.95, 9.3, 2.1, 6);
  hit('balken', -5.4, 5.4, -8.9, 8.9, 3.16, 3.3, { pri: -1 });
  for (let i = 0; i < 5; i++) {
    const [x, y, z] = INFO.lampen[i];
    hit('lampe' + i, x - 0.32, x + 0.32, -z - 0.32, -z + 0.32, y - 0.1, y + 0.4, { pri: 1 });
  }
  for (let r = 0; r < 8; r++)
    [-1, 1].forEach(sx => {
      if (r === 7 && sx < 0) return;
      const y = -6.75 + r * 1.17;
      hit('bank' + r + (sx < 0 ? 'l' : 'r'), sx * 2.72 - 1.65, sx * 2.72 + 1.65, y - 0.14, y + 0.34, 0.2, 0.95);
    });
  hit('programm', 1.08, 1.5, -2.32, -2.17, 0.64, 0.92, { pri: 2 });
  hit('programm2', 1.62, 1.9, -0.86, -0.58, 0.44, 0.56, { pri: 2 });
  hit('eimer', 1.37, 1.73, 3.24, 3.6, 0, 0.4, { pri: 1 });
  hit('leinwand', 5.15, 5.35, -1.95, -0.62, 0.88, 2.2, { pri: 1 });
  hit('bild', 5.15, 5.35, -1.95, -0.62, 0.88, 2.2, { at: 'leinwand' });
  hit('buehne', -5.4, 5.4, 4.5, 4.62, 0.02, 0.54);
  hit('fluegel', -1.45, 0.95, 5.55, 7.15, 0.56, 2.7);
  hit('kiste', 0.4, 0.86, 5.0, 5.34, 0.56, 1.2, { pri: 1 });
  hit('kiste', 0.4, 0.86, 5.0, 5.34, 0.56, 1.2, { at: 'kiste' });
  hit('tisch', -3.7, -2.2, 2.3, 3.14, 0, 0.95);
  hit('schrank', 3.2, 4.5, 8.3, 8.95, 0.56, 2.6);
  hit('schranktuer', 3.2, 4.5, 8.3, 8.95, 0.56, 2.6, { at: 'schrank' });
  /* Flügel von nahem; Lage in Flügelmaßen: Halle x = -1,25 + y, y = 6,35 - x */
  hit('partitur', FL.x + 0.38, FL.x + 0.58, FL.y - 0.27, FL.y + 0.27, 1.54, 1.9, { at: 'fluegel', pri: 1 });
  hit('tasten', FL.x + 0.03, FL.x + 0.24, FL.y - 0.62, FL.y + 0.62, 1.24, 1.32, { at: 'fluegel' });
  hit('innen', FL.x + 0.5, FL.x + 2.0, FL.y - 0.66, FL.y + 0.7, 1.36, 1.46, { at: 'fluegel' });
  hit('tafel', -3.55, -2.71, 2.42, 2.98, 0.75, 0.775, { at: 'tisch' });
  hit('muenzen', -2.66, -2.24, 2.4, 3.04, 0.75, 0.85, { at: 'tisch' });
}

/* ---------- Jedes Bild ---------- */
let letzt = 0,
  gezeigt = 0,
  takt = 0,
  halt = 0;
const altP = new THREE.Vector3(),
  altQ = new THREE.Quaternion();
/* Güte in Stufen: Wird das Gerät langsam, sinken Auflösung und Zahl der Lichtstrahlen.
   Auf dem Handy ist alles klein, dafür hat der Schirm wenig Fläche: dort beginnt das Bild schärfer als am Tablet. */
const GUETE = KLEIN
  ? [
      [2.5, 'grob'],
      [2, 'grob'],
      [1.5, 'grob'],
      [1.25, 'grob'],
      [1, '']
    ]
  : [
      [2, 'fein'],
      [1.5, 'grob'],
      [1.25, 'grob'],
      [1, 'grob'],
      [1, '']
    ];
let guete = 0,
  langsam = 0,
  takte = [];
function gueteSetzen(i) {
  guete = i;
  const [d, s] = GUETE[i];
  STRAHL.fein.visible = s === 'fein';
  STRAHL.grob.visible = s === 'grob';
  DPR = Math.min(devicePixelRatio || 1, d);
  resize();
  schaerfe(U.holzT.value, i ? 3 : 8);
}
/* Schärfe schräg gesehener Flächen ändern, ohne das Bild neu hochzuladen (es ist nach dem Laden schon freigegeben) */
function schaerfe(tex, n) {
  if (!tex || tex.anisotropy === n) return;
  tex.anisotropy = n;
  const gl = R.getContext(),
    x = R.extensions.get('EXT_texture_filter_anisotropic'),
    w = R.properties.get(tex).__webglTexture;
  if (!x || !w) return;
  R.state.bindTexture(gl.TEXTURE_2D, w);
  gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(n, R.capabilities.getMaxAnisotropy()));
}
function messen(now) {
  const d = now - takt;
  takt = now;
  if (d < 250 && now > 6000 && !document.hidden && !$('load')) takte.push(d);
  if (takte.length < 90) return;
  takte.sort((a, b) => a - b);
  const mitte = takte[45],
    spaet = takte[75];
  takte = [];
  langsam = mitte > 27 || spaet > 40 ? langsam + 1 : 0;
  if (langsam >= 2 && guete < GUETE.length - 1) {
    langsam = 0;
    gueteSetzen(guete + 1);
  }
}
function rahmen(now) {
  if (halt) return;
  messen(now);
  schrittZeit(now, Math.min(0.1, (now - letzt) / 1000));
  letzt = now;
  /* steht der Blick still, reicht jedes zweite Bild: schont Akku und Gerät */
  const still = !TW.length && !camTw && altP.distanceToSquared(CAM.position) < 1e-9 && altQ.angleTo(CAM.quaternion) < 1e-5;
  if (still && now - gezeigt < 30) return;
  gezeigt = now;
  altP.copy(CAM.position);
  altQ.copy(CAM.quaternion);
  malen();
}
function schrittZeit(now, dt) {
  U.zeit.value = now / 1000;
  for (let i = TW.length - 1; i >= 0; i--) {
    const a = TW[i];
    a.t += dt;
    const k = Math.min(1, a.t / a.d);
    a.f(k);
    if (k >= 1) {
      TW.splice(TW.indexOf(a), 1);
      a.done && a.done();
    }
  }
  laufen(dt);
  if (mode === 'raum' && !camTw) {
    camP.copy(HOME);
    camQ.copy(Q(pitch, yaw));
  }
  CAM.position.copy(camP);
  CAM.quaternion.copy(camQ);
  if (!ruhig()) CAM.position.y += Math.sin(now / 1900) * 0.004;
  CAM.updateMatrixWorld();
  U.boe.value += (0.25 + 0.2 * Math.sin(now / 5300) - U.boe.value) * Math.min(1, dt * 0.35);
  /* Lampen schwingen aus */
  for (const n in SCHW) {
    const q = SCHW[n];
    q.t += dt;
    const w = q.a * Math.exp(-q.t * 0.55) * Math.sin(q.t * 4.4);
    if (M[n]) {
      M[n].rotation.z = w;
      M[n].rotation.x = w * 0.5;
    }
    if (q.t > 9) delete SCHW[n];
  }
  /* Regen */
  regK += (regZ - regK) * Math.min(1, dt * 0.6);
  REG.visible = regK > 0.02;
  REG.material.uniforms.st.value = regK;
  REG.material.uniforms.hell.value = 0.2 + 0.9 * (LJ.ton ? LJ.ton[1] : 1);
  /* Wetterleuchten */
  const bl = (now - blitzT) / 1000;
  if (bl < 1.2) {
    const k = Math.exp(-bl * 6) * (0.6 + 0.4 * Math.sin(bl * 60)) + 0.7 * Math.exp(-Math.pow((bl - 0.32) * 12, 2));
    U.kB.value.setRGB((LJ.B[0] + 1.3 * k) * EICH.B, (LJ.B[1] + 1.45 * k) * EICH.B, (LJ.B[2] + 1.7 * k) * EICH.B);
    AUS.ton.value.setRGB(LJ.ton[0] + 0.9 * k, LJ.ton[1] + 1 * k, LJ.ton[2] + 1.1 * k);
  } else if (blitzT > 0) {
    blitzT = -9;
    lichtSetzen(Object.assign({}, LJ));
  }
  /* Tropfen */
  if (TROPF.an && AC) {
    const t = AC.currentTime - TROPF.an;
    let s = 0;
    for (const z of TROPF.t) {
      const v = z - t;
      if (v > 0 && v < 1.02) {
        TROPF.m.position.copy(B(1.55, 3.42, Math.min(5.5, 0.06 + 4.9 * (1 - Math.pow(1 - v / 1.02, 2)) * 1.0)));
        s = 1;
        break;
      }
    }
    TROPF.m.visible = !!s;
    if (t > 9) TROPF.an = 0;
  } else TROPF.m.visible = false;
  /* Staub */
  const pa = STAUB.geometry.attributes.position,
    ts = now / 1000;
  STAUB.material.opacity = 0.3 * (LJ.strahl || 0) + 0.05 * (LJ.lampe || 0);
  STAUB.visible = STAUB.material.opacity > 0.01;
  if (STAUB.visible) {
    for (let i = 0; i < SN; i++) {
      const f = i * 2.399,
        v = SV[i],
        br = Math.pow(0.6, dt);
      for (let j = 0; j < 3; j++) v[j] = (v[j] + (Math.random() - 0.5) * 0.02 * dt) * br;
      let y = pa.getY(i) + dt * (v[1] - 0.0022 + Math.sin(ts * (0.17 + (i % 7) * 0.019) + f * 1.7) * 0.007);
      if (y < 0.03) y = 3.5;
      pa.setXYZ(i, pa.getX(i) + dt * (v[0] + Math.sin(ts * (0.11 + (i % 5) * 0.023) + f) * 0.009), y, pa.getZ(i) + dt * (v[2] + Math.cos(ts * (0.09 + (i % 3) * 0.031) + f * 0.6) * 0.009));
    }
    pa.needsUpdate = true;
  }
  /* bewegliche Dinge bekommen das Licht ihrer Umgebung */
  const p = PROBEN;
  p.forEach(q => {
    q.m.uniforms.probe.value.setRGB(
      U.kS.value.r * q.w[0] + U.kB.value.r * q.w[1] * 0.92 + U.kC.value.r * q.w[2],
      U.kS.value.g * q.w[0] * 0.9 + U.kB.value.g * q.w[1] * 0.8 + U.kC.value.g * q.w[2] * 0.72,
      U.kS.value.b * q.w[0] * 0.75 + U.kB.value.b * q.w[1] * 0.55 + U.kC.value.b * q.w[2] * 0.42
    );
  });
  lauschLauf();
  satzLauf();
  spielLauf();
  fundLauf(now);
  if (S.on && !document.hidden) S.t += dt;
}
const PROBEN = [];
function malen() {
  umweltMischen();
  R.render(SC, CAM);
}
/* Spielstand in die Szene übertragen */
function sync() {
  if (BLD.tafel) tafelMalen();
  schrankTuer(S.offen ? 1 : 0);
  regenAn(['wann', 'sammeln', 'orakel'].includes(S.st) ? 0.35 : 0);
  const n = LICHTFUER[S.st];
  if (!LJ.S) licht(n, 0.02);
  else if (LJ.name !== n && !(LJ.name === 'regen' && n === 'truebe')) licht(n, S.st === 'satz2' ? 7 : 3);
}

/* ---------- Nahaufnahme: Gegenstände zwischen die Saiten stecken ---------- */
const SB = { info: null, grund: null, st: {}, an: 0, wahl: 0, schw: [0, 0, 0], t: 0, L: null, zoom: 1, px: 0, py: 0, greift: 0 };
const SDING = [
  ['s', 'Schraube'],
  ['g', 'Gummi'],
  ['m', 'Muttern'],
  ['f', 'Filz']
];
async function saitenLaden() {
  if (SB.info) return;
  const j = JSON.parse(new TextDecoder().decode(await datei('saiten.json')));
  const bild = async n => {
    const b = new Blob([await datei(n)], { type: 'image/webp' });
    return await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = URL.createObjectURL(b);
    });
  };
  SB.grund = await bild('saiten.webp');
  await Promise.all(Object.keys(j.stuecke).map(async k => (SB.st[k] = await bild('s_' + k + '.webp'))));
  SB.info = j;
}
function saitenAuf() {
  if (busy) return;
  const auf = () => {
    ov(
      `<canvas id="sc" aria-label="Blick auf die Saiten des Flügels. Drei Töne sind mit 1, 2 und 3 bezeichnet, jeder hat drei Saiten."></canvas>
      <div class="skopf"><button class="q" data-x="saitenZu">Zurück</button><p id="smeld" aria-live="polite"></p></div>
      <div class="sding" id="sding"></div><div class="stasten" id="stasten"></div>`,
      'saiten',
      1
    );
    SB.an = 1;
    SB.wahl = 0;
    SB.L = null;
    saitenGanz();
    saitenUi();
    saitenFinger($('sc'));
    if (S.st === 'klavier' && !S.gelesen.saiten) {
      S.gelesen.saiten = S.gelesen.kiste = 1;
      save();
      $('smeld').innerHTML = '<b>Seattle, 1940.</b> Für einen Tanz braucht Cage Schlagzeug, doch im Theater steht nur ein Flügel. Er steckt Gegenstände zwischen die Saiten. Jeder Ton hat hier drei Saiten. Präpariert drei Töne so, dass sie klingen wie ihr <b>Ziel</b>.';
    } else saitenSag();
    saitenBild();
  };
  if (mode !== 'fluegel') {
    mode = 'fluegel';
    ui();
  }
  busy++;
  const p = fl(0.075, 0.615, 1.19),
    q = lookQ(p, fl(0.062, 0.915, 0.845));
  Promise.all([saitenLaden(), new Promise(ok => fly(p, q, 1.1, ok))])
    .then(() => {
      busy--;
      auf();
    })
    .catch(() => {
      busy--;
      say('Das Bild der Saiten ließ sich nicht laden. Prüft die Verbindung und tippt noch einmal.');
    });
}
function saitenZu() {
  SB.an = 0;
  ovZu();
  const z = ansicht('fluegel');
  fly(z.p, z.q, 0.8);
  ui(1);
}
const saitenSag = t => ($('smeld').textContent = t || (S.st === 'klavier' ? 'Wählt einen Ton und steckt etwas zwischen seine Saiten. Vergleicht mit dem Ziel.' : 'Probiert aus, was gut klingt. Die Klänge landen auch in eurem Orakel.'));
function saitenUi() {
  $('sding').innerHTML = SDING.map(([k, n]) => `<button class="q${S.prep[SB.wahl] === k ? ' an' : ''}" data-x="stecke" data-k="${k}" aria-pressed="${S.prep[SB.wahl] === k}">${n}</button>`).join('') + `<button class="q" data-x="stecke" data-k="" ${S.prep[SB.wahl] ? '' : 'disabled'}>Herausnehmen</button>`;
  $('stasten').innerHTML =
    [0, 1, 2]
      .map(i => `<div class="stimme${SB.wahl === i ? ' an' : ''}"><button class="q nr" data-x="saite" data-i="${i}" aria-pressed="${SB.wahl === i}">Ton ${i + 1}</button><button data-x="taste" data-i="${i}">Anschlagen</button>${S.st === 'klavier' ? `<button class="q" data-x="ziel" data-i="${i}">Ziel hören</button>` : ''}</div>`)
      .join('') + (S.st === 'klavier' ? '<button class="fertig" data-x="passt">Passt so</button>' : '<button class="q fertig" data-x="tanz">Tanz anhören</button>');
  /* im Hochformat liegen die Gegenstände als Reihe über den Saitenknöpfen */
  const hoch = innerHeight > innerWidth,
    T = $('stasten');
  T.style.height = '';
  $('sding').classList.toggle('reihe', hoch);
  $('sding').style.bottom = hoch ? T.offsetHeight + 8 + 'px' : '';
  /* auf dem Tablet steht jede Tastengruppe unter ihren Saiten */
  if (!hoch && innerWidth >= 900 && SB.info) {
    T.style.height = T.offsetHeight + 'px';
    const L = saitenLage(1);
    T.querySelectorAll('.stimme').forEach((e, i) => {
      e.style.cssText = `position:absolute;bottom:12px;left:${Math.round(schildOrt(L, i)[0] - e.offsetWidth / 2)}px`;
    });
    T.querySelector('.fertig').style.cssText = 'position:absolute;right:12px;bottom:12px;width:142px';
  }
}
/* Ort des Nummernschilds auf der Saite, immer über den Knöpfen */
function schildOrt(L, i) {
  const s = SB.info.saiten[i],
    y = Math.min(L.y + s.unten[1] * L.bh + 4, L.frei - 30);
  return [L.x + (s.von[0] + ((s.oben[0] - s.von[0]) * ((y - L.y) / L.bh - s.von[1])) / (s.oben[1] - s.von[1])) * SB.info.b * L.k, y];
}
/* Bild einpassen: Am Tablet sind alle drei Töne zu sehen, am Handy fährt das Bild nah an den gewählten Ton.
   Dazu kommt der eigene Ausschnitt mit zwei Fingern (SB.zoom, SB.px, SB.py). */
function saitenLage(ziel) {
  if (!ziel && SB.L) return SB.L;
  const c = $('sc'),
    W = c.clientWidth,
    HH = c.clientHeight,
    b = SB.info.b,
    h = SB.info.h,
    o = SB.info.saiten,
    hoch = HH > W,
    nah = handy(),
    unten = $('stasten') ? $('stasten').offsetHeight : 160,
    frei = HH - unten - (hoch && $('sding') ? $('sding').offsetHeight + 8 : 0), // sichtbar über den Knöpfen
    rechts = hoch ? 0 : 150,
    alle = Math.min(Math.max(W / b, (hoch ? frei : HH) / h), (W - rechts) / ((o[2].ort[0] - o[0].ort[0] + 0.19) * b)),
    k0 = nah ? Math.max(alle, (W - rechts) / (0.34 * b), (hoch ? frei : HH) / h) : alle,
    k = k0 * SB.zoom,
    mx = nah ? o[SB.wahl].ort[0] : (o[0].ort[0] + o[2].ort[0]) / 2,
    my = o[nah ? SB.wahl : 1].ort[1] - 0.02,
    bh = h * k,
    x = (W - rechts) / 2 - mx * b * k + SB.px * k0,
    y = (hoch ? frei * 0.56 : HH * (nah ? 0.4 : 0.46)) - my * bh + SB.py * k0;
  const xk = klemm(x, W - b * k, 0),
    yk = hoch ? Math.min(0, klemm(y, frei - bh, 0)) : klemm(y, HH - bh, 0);
  /* am Rand nicht weiterschieben */
  if (SB.px) SB.px += (xk - x) / k0;
  if (SB.py) SB.py += (yk - y) / k0;
  return { k, k0, x: xk, y: yk, W, HH, frei, bh };
}
/* weich zum Ziel gleiten */
function saitenGleiten() {
  const z = saitenLage(1),
    a = SB.L,
    f = !a || a.W !== z.W || a.HH !== z.HH || ruhig() || SB.greift ? 1 : 0.16;
  SB.L = Object.assign({}, z, f === 1 ? {} : { k: a.k + (z.k - a.k) * f, x: a.x + (z.x - a.x) * f, y: a.y + (z.y - a.y) * f });
  SB.L.bh = SB.info.h * SB.L.k;
}
const saitenGanz = () => ((SB.zoom = 1), (SB.px = SB.py = 0));
/* zwei Finger, Mausrad und Ziehen im Saitenbild */
function saitenFinger(c) {
  const zoomen = (f, x, y) => {
    const L = SB.L,
      u = (x - L.x) / L.k,
      v = (y - L.y) / L.k,
      z = klemm(SB.zoom * f, 1, 5),
      k = L.k0 * z;
    SB.zoom = z;
    if (z === 1) return saitenGanz();
    const p = SB.px,
      q = SB.py;
    SB.px = SB.py = 0;
    const m = saitenLage(1); // Lage ohne Verschiebung, ungeklemmt nachrechnen
    SB.px = p;
    SB.py = q;
    const o = SB.info.saiten,
      nah = handy(),
      mx = nah ? o[SB.wahl].ort[0] : (o[0].ort[0] + o[2].ort[0]) / 2,
      my = o[nah ? SB.wahl : 1].ort[1] - 0.02,
      hoch = m.HH > m.W,
      x0 = (m.W - (hoch ? 0 : 150)) / 2 - mx * SB.info.b * k,
      y0 = (hoch ? m.frei * 0.56 : m.HH * (nah ? 0.4 : 0.46)) - my * SB.info.h * k;
    SB.px = (x - u * k - x0) / L.k0;
    SB.py = (y - v * k - y0) / L.k0;
  };
  finger(c, {
    zoom: (f, x, y) => {
      SB.greift = 1;
      zoomen(f, x, y);
    },
    schub: (dx, dy) => {
      if (SB.zoom <= 1.02 && !handy()) return;
      SB.greift = 1;
      SB.px += dx / SB.L.k0;
      SB.py += dy / SB.L.k0;
    },
    ende: () => (SB.greift = 0),
    doppelt: (x, y) => (SB.zoom > 1.25 ? saitenGanz() : zoomen(2.2, x, y)),
    tipp: saitenTipp
  });
}
function saitenBild() {
  if (!SB.an) return;
  const c = $('sc');
  if (!c) return (SB.an = 0);
  saitenGleiten();
  const L = SB.L,
    q = Math.min(handy() ? 3 : 2, devicePixelRatio || 1);
  if (c.width !== Math.round(L.W * q) || c.height !== Math.round(L.HH * q)) {
    c.width = Math.round(L.W * q);
    c.height = Math.round(L.HH * q);
  }
  const g = c.getContext('2d'),
    b = SB.info.b,
    h = SB.info.h,
    now = performance.now();
  g.setTransform(q, 0, 0, q, 0, 0);
  if (L.y + L.bh < L.HH) {
    g.fillStyle = '#0d100b';
    g.fillRect(0, 0, L.W, L.HH);
  }
  g.drawImage(SB.grund, L.x, L.y, b * L.k, L.bh);
  if (L.y + L.bh < L.HH) {
    /* unter dem Bild läuft es weich ins Dunkle */
    const v = g.createLinearGradient(0, L.y + L.bh - 70, 0, L.y + L.bh + 1);
    v.addColorStop(0, 'rgba(13,16,11,0)');
    v.addColorStop(1, 'rgba(13,16,11,1)');
    g.fillStyle = v;
    g.fillRect(0, L.y + L.bh - 70, L.W, 72);
  }
  S.prep.forEach((p, i) => {
    if (!p) return;
    const r = SB.info.stuecke[i + p],
      im = SB.st[i + p],
      e = SB.schw['e' + i] ? Math.min(1, (now - SB.schw['e' + i]) / 260) : 1;
    g.globalAlpha = e;
    g.drawImage(im, L.x + r[0] * b * L.k, L.y + r[1] * h * L.k - (1 - ease(e)) * 40, (r[2] - r[0]) * b * L.k, (r[3] - r[1]) * h * L.k);
    g.globalAlpha = 1;
  });
  SB.info.saiten.forEach((s, i) => {
    const X = u => L.x + u * b * L.k,
      Y = v => L.y + v * h * L.k,
      t = (now - SB.schw[i]) / 1000,
      dauer = { o: 2.6, s: 2.4, g: 0.35, m: 1.9, f: 0.2 }[S.prep[i] || 'o'];
    /* schwingende Saiten: unscharfer Streifen */
    if (SB.schw[i] && t < dauer * 1.4) {
      const a = Math.exp(-t / (dauer * 0.42)),
        w = (3.2 + 2.2 * Math.sin(now * 0.09)) * a * L.k * (b / 1800),
        [x0, y0] = [X(s.von[0]), Y(s.von[1])],
        [x1, y1] = [X(s.oben[0]), Y(s.oben[1])],
        n = 9;
      for (const dx of [-1, 0, 1]) {
        const ab = s.abstand || [0.0095, 0.006];
        g.beginPath();
        for (let j = 0; j <= n; j++) {
          const k = j / n,
            br = w * Math.sin(k * PI);
          g.lineTo(x0 + (x1 - x0) * k + dx * (ab[0] + (ab[1] - ab[0]) * k) * b * L.k - br, y0 + (y1 - y0) * k);
        }
        for (let j = n; j >= 0; j--) {
          const k = j / n,
            br = w * Math.sin(k * PI);
          g.lineTo(x0 + (x1 - x0) * k + dx * (ab[0] + (ab[1] - ab[0]) * k) * b * L.k + br, y0 + (y1 - y0) * k);
        }
        g.closePath();
        g.fillStyle = `rgba(255,236,200,${0.42 * a})`;
        g.fill();
      }
    }
    /* Nummernschild am Dämpfer, immer über den Knöpfen; ganz nah stört es */
    if (SB.zoom > 1.4 || (handy() && SB.wahl !== i)) return;
    const [x, y] = schildOrt(L, i),
      an = SB.wahl === i;
    g.beginPath();
    g.arc(x, y, an ? 21 : 17, 0, 7);
    g.fillStyle = an ? '#e6b84a' : 'rgba(20,24,18,.88)';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = an ? '#fff3cf' : 'rgba(230,184,74,.75)';
    g.stroke();
    g.fillStyle = an ? '#231a08' : '#f6ecd2';
    g.font = `800 ${an ? 22 : 18}px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(i + 1, x, y + 1);
    if (an) {
      g.strokeStyle = 'rgba(255,226,150,.85)';
      g.lineWidth = 2.5;
      g.setLineDash([7, 6]);
      g.beginPath();
      g.ellipse(X(s.ort[0]), Y(s.ort[1]), 74 * L.k * (b / 1800) + 10, 88 * L.k * (b / 1800) + 10, 0, 0, 7);
      g.stroke();
      g.setLineDash([]);
    }
  });
  requestAnimationFrame(saitenBild);
}
function saitenTipp(e) {
  const c = $('sc').getBoundingClientRect(),
    L = saitenLage(),
    x = (e.clientX - c.left - L.x) / (SB.info.b * L.k),
    y = (e.clientY - c.top - L.y) / (SB.info.h * L.k);
  let best = [1, 0];
  SB.info.saiten.forEach((s, i) => {
    /* Abstand von der Saite auf Höhe des Tipps */
    const k = klemm((y - s.von[1]) / (s.oben[1] - s.von[1]), 0, 1),
      d = Math.abs(x - (s.von[0] + (s.oben[0] - s.von[0]) * k));
    if (d < best[0]) best = [d, i];
  });
  if (best[0] > 0.12) return;
  if (best[1] === SB.wahl) return anschlagen(SB.wahl);
  waehlen(best[1]);
  tick(1500, 0.05, 0.05);
  saitenUi();
}
let saitH = [];
function anschlagen(i, prep = S.prep[i], o = {}) {
  if (saitH[i]) saitH[i].stopp(0.1);
  saitH[i] = spiele('p' + i + (prep || 'o'), Object.assign({ laut: 0.95, hall: 0.5 }, o));
  if (prep === S.prep[i] || (!prep && !S.prep[i])) SB.schw[i] = performance.now() + (o.wann || 0) * 1000;
}
/* anderer Ton: Am Handy fährt das Bild dorthin */
function waehlen(i) {
  if (i !== SB.wahl && handy()) saitenGanz();
  SB.wahl = i;
}
Object.assign(OVX, {
  saitenZu,
  saite: b => {
    waehlen(+b.dataset.i);
    tick(1500, 0.05, 0.05);
    saitenUi();
  },
  taste: b => {
    waehlen(+b.dataset.i);
    saitenUi();
    anschlagen(SB.wahl);
  },
  ziel: b => {
    const i = +b.dataset.i;
    waehlen(i);
    saitenUi();
    if (saitH[i]) saitH[i].stopp(0.1);
    saitH[i] = spiele('p' + i + ZIEL[i], { laut: 0.95, hall: 0.5 });
    saitenSag(`So soll Ton ${i + 1} klingen.`);
  },
  stecke: b => {
    const k = b.dataset.k || null,
      i = SB.wahl;
    if (S.prep[i] === k) return anschlagen(i);
    S.prep[i] = k;
    SB.schw['e' + i] = performance.now();
    save();
    spiele('p' + i + 'f', { laut: 0.14, hoehe: k === 's' || k === 'm' ? 2.4 : 1.5, hall: 0.2 });
    if (k === 's' || k === 'm') tick(3900, 0.05, 0.09);
    saitenUi();
    saitenSag(k ? `${GEGENSTAND[k]} ${k === 'm' ? 'stecken' : 'steckt'} zwischen den Saiten von Ton ${i + 1}. Schlagt an!` : `Ton ${i + 1} ist wieder frei.`);
  },
  passt: () => {
    const ok = S.prep.filter((p, i) => p === ZIEL[i]).length;
    if (ok < 3) {
      S.versuche++;
      save();
      tick(260, 0.1, 0.16);
      return saitenSag(S.prep.includes(null) ? 'Ein Ton ist noch unverändert. Alle drei Ziele klingen präpariert.' : ok ? `${ok === 1 ? 'Ein Ton klingt' : 'Zwei Töne klingen'} schon richtig. Vergleicht noch einmal.` : 'Noch passt kein Ton. Hört auf die Farbe: Glocke, Holz oder Klirren?');
    }
    tick(1250, 0.1, 0.18);
    naechste('satz2');
    saitenUi();
    saitenSag('Alle drei stimmen. So könnte ein Tanz beginnen:');
    tanz();
    setTimeout(
      () => {
        if (!SB.an) return;
        SB.an = 0;
        ov(
          '<h2>Ein Schlagzeug im Flügel</h2><p>Aus drei Tasten sind drei Instrumente geworden: eine Glocke, ein Holzblock und ein klirrendes Becken. Cages erstes Stück für präpariertes Klavier heißt „Bacchanale“ und entstand für einen Tanz von Syvilla Fort.</p><p>In seine Noten schrieb er später Tabellen: welcher Gegenstand, zwischen welche Saiten, wie weit vom Dämpfer entfernt.</p><p>Draußen zieht es sich zu. Auf dem Notenpult wartet <b>Satz II</b>.</p><div class="row"><button data-x="zurPartitur">Zum Notenpult</button><button class="q" data-x="saitenWieder">Weiter spielen</button></div>',
          'schmal',
          1
        );
      },
      ruhig() ? 1500 : 8200
    );
  },
  tanz: () => tanz(),
  zurPartitur: () => {
    ovZu();
    const z = ansicht('fluegel');
    fly(z.p, z.q, 0.9);
    ui(1);
  },
  saitenWieder: () => {
    ovZu();
    saitenAuf();
  }
});
/* eigenes kurzes Muster auf den drei Saiten, wie sie gerade klingen */
function tanz() {
  const M_ = '1.23.1231.2.13231.23.12.3.1.2.3.1', // 1–3 = Saite, Punkt = Pause, je ein Sechzehntel
    s = 0.21;
  [...M_].forEach((z, i) => {
    if (z === '.') return;
    const k = +z - 1;
    spiele('p' + k + (S.prep[k] || 'o'), { laut: i % 4 ? 0.55 : 0.9, wann: 0.1 + i * s, hall: 0.45 });
    setTimeout(() => SB.an && (SB.schw[k] = performance.now()), 100 + i * s * 1000);
  });
}

/* ---------- Fundstücke: Kiste, CD am Fenster, Wegweiser ---------- */
/* Teile zu einem Netz zusammenlegen; ton 0–255 macht sie dunkler (216 = Farbe wie angegeben) */
function zusammen(L) {
  const P = [],
    N = [],
    T = [],
    UVH = [],
    I = [];
  L.forEach(({ g, m, ton = 216, uv }) => {
    if (m) g.applyMatrix4(m);
    const p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv,
      ab = P.length / 3;
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      T.push(ton, ton, ton);
      UVH.push(uv && u ? (u.getX(i) * 65535) / 8 : 0, uv && u ? (u.getY(i) * 65535) / 8 : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(ab + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) I.push(ab + i);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('ton', new THREE.BufferAttribute(new Uint8Array(T), 3, true));
  g.setAttribute('uvH', new THREE.BufferAttribute(new Uint16Array(UVH), 2, true));
  g.setIndex(I);
  return g;
}
/* Netz mit Probelicht; w = Anteile von Sonne, Himmel, Lampen an dieser Stelle */
function stueck(g, o, w) {
  const m = stoff(Object.assign({ def: o.bild ? ['PROBE', 'BILD'] : ['PROBE'] }, o));
  m.userData.w = w;
  return new THREE.Mesh(g, m);
}
const lage = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s));
/* weicher Schattenfleck auf einer Fläche */
function fleck(x, y, z, b, l, dreh, k) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b, l), new THREE.MeshBasicMaterial({ map: punktBild, color: 0x000000, transparent: true, opacity: k, depthWrite: false }));
  m.rotation.set(-PI / 2, 0, dreh);
  m.position.copy(B(x, y, z));
  m.renderOrder = 2;
  SC.add(m);
  return m;
}
/* ---------- Kiste mit Schrauben, Muttern, Gummi und Filz ---------- */
function schraubeForm(L, r) {
  /* Gewinde als Zickzack im Umriss */
  const P = [[0.0001, 0], [r * 0.5, 0.0016]],
    ende = L * 0.66,
    g = 0.0021;
  for (let y = 0.003; y < ende; y += g) P.push([r, y], [r * 0.74, y + g * 0.5]);
  P.push([r * 0.86, ende + 0.002], [r * 0.86, L - 0.0048], [r * 1.05, L - 0.0044], [r * 2.15, L - 0.0008], [r * 2.15, L], [0.0001, L]);
  return new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), 14);
}
function mutterForm(r, h, loch) {
  const s = new THREE.Shape(),
    l = new THREE.Path();
  for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos((i * PI) / 3) * r, Math.sin((i * PI) / 3) * r);
  s.closePath();
  l.absarc(0, 0, loch, 0, 2 * PI, true);
  s.holes.push(l);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: h * 0.12, bevelSize: r * 0.07, bevelOffset: -r * 0.07, bevelSegments: 1, curveSegments: 14 });
  g.rotateX(-PI / 2);
  return g;
}
function streifenForm(l, b, welle, d = 0.0024) {
  const g = new THREE.BoxGeometry(l, d, b, 14, 1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / l;
    p.setY(i, p.getY(i) + welle * (0.5 - 0.5 * Math.cos(x * 5.2)) + welle * 0.3 * Math.sin(x * 9 + p.getZ(i) * 40));
  }
  g.computeVertexNormals();
  return g;
}
const KASTEN = { x: 0.62, y: 5.16, z: 1.0565 };
function kisteBauen() {
  const W = [0.0056, 0.041, 0.095],
    platz = dy => dy * 0.84 + 0.014, // die Vorderwand verdeckt sonst die vorderen Teile
    ort = (dx, dy, dz) => B(KASTEN.x + dx, KASTEN.y + platz(dy), KASTEN.z + dz),
    m = (dx, dy, dz, rx, ry, rz) => {
      const p = ort(dx, dy, dz);
      return lage(p.x, p.y, p.z, rx, ry, rz);
    };
  /* Schrauben: liegen links durcheinander, eine auf den anderen */
  const S1 = [
      [-0.155, -0.06, 0.068, 0.0034, 0.35, 0],
      [-0.128, 0.035, 0.074, 0.0036, 1.15, 0],
      [-0.108, -0.075, 0.056, 0.003, -0.3, 0],
      [-0.09, 0.062, 0.062, 0.0034, 2.5, 0],
      [-0.152, 0.0, 0.05, 0.0028, -0.95, 0],
      [-0.07, -0.035, 0.066, 0.0034, 1.9, 0],
      [-0.12, -0.02, 0.07, 0.0036, 0.75, 0.0095],
      [-0.075, 0.02, 0.054, 0.003, -0.55, 0.0085]
    ],
    stahl = [],
    schlitz = [],
    messing = [];
  S1.forEach(([x, y, l, r, w, hoch], i) => {
    const hz = r * 2.15 + hoch,
      kipp = PI / 2 - (hoch ? 0.05 : r / l); // Kopf ist dicker als der Schaft: Die Schraube liegt leicht schräg
    const q = m(x, y, hz * 0.62, 0, w, 0).multiply(new THREE.Matrix4().makeRotationX(kipp)).multiply(new THREE.Matrix4().makeTranslation(0, -l / 2, 0)),
      t = i % 3 === 1 ? messing : stahl;
    t.push({ g: schraubeForm(l, r), m: q, ton: 200 + (i % 4) * 14 });
    schlitz.push({ g: new THREE.BoxGeometry(r * 3.7, 0.0012, r * 0.55), m: q.clone().multiply(new THREE.Matrix4().makeTranslation(0, l, 0)).multiply(new THREE.Matrix4().makeRotationY(0.6 + i)) });
    fleck(KASTEN.x + x, KASTEN.y + platz(y), KASTEN.z + 0.0004 + i * 0.00005, l * 1.15, r * 9, w + PI / 2, 0.6);
  });
  /* Muttern in der Mitte */
  [
    [-0.028, -0.062, 0, 0.0085, 0.2],
    [0.002, -0.048, 0, 0.0105, 0.7],
    [-0.022, -0.02, 0, 0.0095, 0.05],
    [0.012, -0.012, 0, 0.0085, 0.9],
    [-0.004, -0.066, 0.0072, 0.0085, 0.4],
    [0.03, -0.066, 0, 0.0095, 1.1],
    [-0.012, 0.018, 0, 0.0105, 0.3],
    [0.022, 0.02, 0, 0.0085, 0.75]
  ].forEach(([x, y, z, r, w], i) => {
    const h = r * 0.78,
      kipp = i === 4 ? 0.42 : 0;
    messing.push({ g: mutterForm(r, h, r * 0.56), m: m(x, y, z + 0.0008, kipp, w, 0), ton: 196 + (i % 3) * 16 });
    if (i !== 4) fleck(KASTEN.x + x, KASTEN.y + platz(y), KASTEN.z + 0.0006 + i * 0.00005, r * 3.4, r * 3.4, 0, 0.65);
  });
  /* Gummikeile rechts */
  const gummi = [],
    keil = (l, b, h) => {
      const g = new THREE.BoxGeometry(l, h, b, 6, 2, 2),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / l + 0.5; // 0 dünn, 1 dick
        p.setY(i, (p.getY(i) + h / 2) * (0.3 + 0.7 * u));
      }
      g.computeVertexNormals();
      return g;
    };
  [
    [0.078, -0.052, 0.052, 0.019, 0.013, 0.5],
    [0.128, -0.04, 0.046, 0.017, 0.012, -0.7],
    [0.105, -0.078, 0.044, 0.016, 0.012, 2.9],
    [0.146, -0.078, 0.036, 0.016, 0.011, 1.8]
  ].forEach(([x, y, l, b, h, w], i) => {
    gummi.push({ g: keil(l, b, h), m: m(x, y, 0.0004, 0, w, 0), ton: 200 + i * 10 });
    fleck(KASTEN.x + x, KASTEN.y + platz(y), KASTEN.z + 0.0005 + i * 0.00005, l * 1.5, b * 2, w, 0.6);
  });
  /* Filzstreifen hinten */
  const filzG = [],
    filzR = [];
  [
    [0.085, 0.052, 0.12, 0.018, 0.009, 0.12, 0],
    [0.1, 0.028, 0.1, 0.016, 0.006, -0.16, 1],
    [0.06, 0.076, 0.11, 0.017, 0.007, -0.08, 1],
    [0.118, 0.004, 0.085, 0.016, 0.008, 0.3, 0]
  ].forEach(([x, y, l, b, welle, w, rot], i) => {
    (rot ? filzR : filzG).push({ g: streifenForm(l, b, welle), m: m(x, y, 0.0022 + i * 0.0006, 0, w, 0), ton: 205 + i * 6 });
    fleck(KASTEN.x + x, KASTEN.y + platz(y), KASTEN.z + 0.0005 + i * 0.00005, l * 1.1, b * 2.3, w, 0.55);
  });
  SC.add(
    stueck(zusammen(stahl), { farbe: [0.5, 0.49, 0.47], rau: 0.42, metall: 0.8 }, W),
    stueck(zusammen(messing), { farbe: [0.62, 0.42, 0.17], rau: 0.4, metall: 0.75 }, W),
    stueck(zusammen(schlitz), { farbe: [0.03, 0.028, 0.025], rau: 0.9, spek: 0.2 }, W),
    stueck(zusammen(gummi), { farbe: [0.72, 0.26, 0.2], rau: 0.7, spek: 0.8 }, W),
    stueck(zusammen(filzG), { farbe: [0.1, 0.3, 0.17], rau: 1, spek: 0.2 }, W),
    stueck(zusammen(filzR), { farbe: [0.55, 0.085, 0.07], rau: 1, spek: 0.2 }, W)
  );
  /* Zettel an der Vorderseite */
  const zettel = leinwand(512, 176, (g, w, h) => {
      papier(g, w, h, '#efe6cd');
      g.fillStyle = '#2a2018';
      g.textAlign = 'center';
      g.font = `600 98px Caveat, cursive`;
      g.fillText('Für die Saiten', w / 2, h * 0.68);
      g.fillStyle = '#7a5a2c';
      [0.045, 0.955].forEach(x => {
        g.beginPath();
        g.arc(w * x, h * 0.16, 7, 0, 7);
        g.fill();
      });
    }),
    f = new THREE.PlaneGeometry(0.17, 0.0584);
  const o = stueck(zusammen([{ g: f, uv: 1 }]), { bild: zettel, rau: 0.9, spek: 0.3 }, [0.0046, 0.034, 0.09]);
  o.position.copy(B(0.622, 5.0405, 1.091));
  o.rotation.z = -0.025;
  SC.add(o);
  /* Trefferflächen zum Hineingreifen */
  const X = KASTEN.x,
    Y = KASTEN.y,
    Zk = KASTEN.z;
  hit('ks', X - 0.18, X - 0.045, Y - 0.11, Y + 0.11, Zk, Zk + 0.02, { at: 'kiste', pri: 1 });
  hit('km', X - 0.045, X + 0.045, Y - 0.11, Y + 0.03, Zk, Zk + 0.02, { at: 'kiste', pri: 1 });
  hit('kg', X + 0.045, X + 0.18, Y - 0.11, Y - 0.012, Zk, Zk + 0.02, { at: 'kiste', pri: 1 });
  hit('kf', X - 0.02, X + 0.18, Y - 0.012, Y + 0.11, Zk, Zk + 0.02, { at: 'kiste', pri: 1 });
}
const INHALT = {
  ks: ['Schrauben in mehreren Größen.', () => spiele('muenzen', { laut: 0.3, hoehe: 1.35, hall: 0.3 })],
  km: ['Muttern aus Messing.', () => spiele('muenzen', { laut: 0.3, hoehe: 1.7, hall: 0.3 })],
  kg: ['Keile aus Gummi. Einer war wohl einmal ein Radiergummi.', () => spiele('bank', { laut: 0.1, hoehe: 1.7, hall: 0.2 })],
  kf: ['Streifen aus Filz.', () => spiele('stoff', { laut: 0.3, hall: 0.2 })]
};

/* ---------- Easter Egg: die Scheibe am Fenster ---------- */
const CD = { g: null, glanz: null, ort: B(-5.26, 2.75, 2.14) };
function scheibeBauen() {
  const R1 = 0.06,
    seite = f => leinwand(512, 512, (g, w) => {
      const m = w / 2;
      g.fillStyle = '#c9ccd0';
      g.fillRect(0, 0, w, w);
      f(g, m);
      /* durchsichtige Mitte und feine Ringe */
      g.lineWidth = 46;
      g.strokeStyle = '#aeb2b6';
      g.beginPath();
      g.arc(m, m, m * 0.235, 0, 7);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(70,74,80,.6)';
      [0.36, 0.33, 0.985].forEach(r => {
        g.beginPath();
        g.arc(m, m, m * r, 0, 7);
        g.stroke();
      });
    });
  const schrift = seite((g, m) => {
      g.fillStyle = '#1c2233';
      g.textAlign = 'center';
      g.font = '600 76px Caveat, cursive';
      g.fillText('Aphex Twin', m, m * 0.5);
      g.font = '600 84px Caveat, cursive';
      g.fillText('Drukqs', m, m * 1.62);
      g.font = '600 50px Caveat, cursive';
      g.fillText('2001', m, m * 1.84);
    }),
    spiegel = seite((g, m) => {
      /* Regenbogenstreifen: schmale Keile rundum */
      for (let i = 0; i < 720; i++) {
        const a = (i / 720) * 2 * PI,
          k = Math.pow(Math.abs(Math.cos(a * 1.5 + 0.4)), 3);
        g.fillStyle = `hsl(${(i * 1.6) % 360},${20 + 70 * k}%,${70 - 14 * k}%)`;
        g.beginPath();
        g.moveTo(m, m);
        g.arc(m, m, m, a, a + 0.011);
        g.closePath();
        g.fill();
      }
    });
  const W = [0.012, 0.09, 0.05],
    g = (CD.g = new THREE.Group()),
    ring = () => new THREE.RingGeometry(0.0075, R1, 64, 1);
  g.add(stueck(zusammen([{ g: ring(), m: lage(0, 0, 0.0006), uv: 1 }]), { bild: schrift, rau: 0.34, metall: 0.55, spek: 1 }, W));
  g.add(stueck(zusammen([{ g: ring(), m: lage(0, 0, -0.0006, 0, PI), uv: 1 }]), { bild: spiegel, rau: 0.2, metall: 0.8, spek: 1 }, W));
  g.position.copy(CD.ort);
  /* Faden und Nagel */
  const f = new THREE.BufferGeometry().setFromPoints([V(0, 0.0075, 0), V(0, 0.585, 0)]);
  const faden = new THREE.Line(f, new THREE.LineBasicMaterial({ color: 0x1d1812 }));
  faden.position.copy(CD.ort);
  const nagel = new THREE.CylinderGeometry(0.0022, 0.0022, 0.25, 8);
  nagel.rotateZ(PI / 2);
  const n = stueck(zusammen([{ g: nagel }]), { farbe: [0.2, 0.18, 0.16], rau: 0.6, metall: 0.5 }, W);
  n.position.copy(CD.ort).add(V(-0.12, 0.586, 0));
  /* Aufblitzen, wenn sie sich dreht */
  CD.glanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: hofBild, color: 0xfff2d8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  CD.glanz.scale.setScalar(0.24);
  CD.glanz.position.copy(CD.ort).add(V(0.03, 0.016, 0));
  SC.add(g, faden, n, CD.glanz);
  const [x, y, z] = [CD.ort.x, -CD.ort.z, CD.ort.y];
  hit('scheibe', x - 0.09, x + 0.09, y - 0.1, y + 0.1, z - 0.1, z + 0.12, { pri: 2 });
  hit('scheibe', x - 0.09, x + 0.09, y - 0.07, y + 0.07, z - 0.07, z + 0.07, { at: 'scheibe' });
}
VIEW.scheibe = { p: B(-4.86, 2.73, 2.1), l: B(-5.26, 2.75, 2.135), b: 0.24, h: 0.2 };
STAND.scheibe = [-4.35, 2.72];
function scheibeNehmen() {
  if (mode !== 'scheibe') return gehe('scheibe');
  ovScheibe();
}
function ovScheibe() {
  if (!S.gelesen.scheibe) {
    S.gelesen.scheibe = 1;
    save();
  }
  ov(
    `<div class="cd" aria-hidden="true"><i></i><span>Aphex Twin</span><span>Drukqs</span></div><h2>Eine Scheibe aus der Zukunft</h2><p>1952 konnte niemand wissen, was das ist. Die ersten CDs erschienen 30 Jahre später.</p><p><b>Aphex Twin</b> heißt eigentlich Richard D. James und macht elektronische Musik. Sein Album „Drukqs“ von 2001 beginnt mit einem präparierten Klavier. Statt eines Menschen spielt ein Computer die Tasten.</p><p><b>Hörauftrag:</b></p><ol><li>Welche Klänge erinnern euch an Schraube, Gummi, Muttern oder Filz?</li><li>Cage ersetzte mit seinem präparierten Flügel ein ganzes Schlagzeug. Wozu dient der Klang hier?</li><li>Kennt ihr so etwas aus Filmen, Spielen oder kurzen Videos?</li></ol>
    <div class="row"><a class="knopf" href="https://www.youtube.com/watch?v=eDeYg0USHOQ" target="_blank" rel="noopener noreferrer">„Jynweythek“ auf YouTube anhören</a><button class="q" data-x="zu">Weiter</button></div><p><small>Der Link öffnet YouTube. Dort kann zuerst Werbung laufen.</small></p>`,
    'schmal'
  );
}

/* ---------- Wegweiser: ein Lichtpunkt zeigt, was als Nächstes dran ist ---------- */
const ZIELE = {
  heft: { n: 'Programmheft', p: B(1.285, -2.25, 0.985), id: 'programm' },
  fluegel: { n: 'Flügel', p: B(-0.86, 6.35, 1.98), id: 'fluegel' },
  kiste: { n: 'Kiste', p: B(0.62, 5.1, 1.2), id: 'kiste' },
  tisch: { n: 'Tisch', p: B(-2.93, 2.68, 0.95), id: 'tisch' },
  schrank: { n: 'Notenschrank', p: B(3.86, 8.44, 1.85), id: 'schrank' },
  tor: { n: 'Hinaus', p: B(0, -9.2, 1.75), id: 'tor' }
};
function zielListe() {
  const s = S.st;
  if (s === 'ankunft') return S.gelesen.heft ? ['fluegel'] : ['heft', 'fluegel'];
  if (s === 'satz1' || s === 'satz2' || s === 'satz3') return ['fluegel'];
  if (s === 'klavier') return ['kiste'];
  if (s === 'sammeln') return S.gelesen.tafel ? [] : ['tisch'];
  if (s === 'orakel') return ['tisch'];
  if (s === 'schrank') return ['schrank'];
  if (s === 'frei') return ['tor'];
  return [];
}
const ZP = [0, 1].map(() => {
  const b = document.createElement('button');
  b.className = 'zp';
  b.innerHTML = '<i></i><span></span>';
  b.hidden = true;
  b.onclick = () => b.ziel && !busy && !satz.an && tippen(b.ziel);
  document.body.insertBefore(b, $('top'));
  return b;
});
function zielZeigen() {
  const an = S.on && mode === 'raum' && !busy && !satz.an && !spiel.an && !GANG.an && OV.hidden && Z.z < 1.4 && !$('load'),
    L = an ? zielListe() : [],
    W = innerWidth,
    HH = innerHeight;
  ZP.forEach((b, i) => {
    const q = L[i] && ZIELE[L[i]];
    if (!q) {
      if (!b.hidden) b.hidden = true;
      b.ziel = null;
      return;
    }
    if (b.ziel !== q.id) {
      b.ziel = q.id;
      b.lastElementChild.textContent = q.n;
      b.setAttribute('aria-label', 'Zum Ziel gehen: ' + q.n);
    }
    const p = q.p.clone().applyMatrix4(CAM.matrixWorldInverse),
      vor = p.z < -0.1,
      n = q.p.clone().project(CAM),
      rand = 26;
    let x = (n.x * 0.5 + 0.5) * W,
      y = (0.5 - n.y * 0.5) * HH,
      seite = '';
    if (!vor || x < rand || x > W - rand) {
      seite = (vor ? n.x > 0 : p.x > 0) ? 'r' : 'l';
      x = seite === 'r' ? W - rand : rand;
      /* knapp neben dem Bildrand: auf der wirklichen Höhe bleiben; hinter dem Rücken: feste Höhe */
      if (!vor || Math.abs(n.x) > 2.2) y = HH * 0.44 + i * 52;
    }
    y = klemm(y, 86, HH - 150);
    b.dataset.seite = seite || (x > W * 0.7 ? 'nl' : '');
    b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    b.xy = [x, y];
    b.hidden = false;
  });
}
/* Ein Tipp auf den Punkt oder seine Beschriftung gilt dem Ziel; alle anderen Gesten gehen an die Halle */
function zielTipp(x, y) {
  for (const b of ZP) {
    if (b.hidden || !b.ziel) continue;
    for (const e of [b.firstElementChild, b.lastElementChild]) {
      const r = e.getBoundingClientRect(),
        k = 12;
      if (x > r.left - k && x < r.right + k && y > r.top - k && y < r.bottom + k) return b.ziel;
    }
  }
  return null;
}

/* ---------- In jedem Bild ---------- */
function fundLauf(now) {
  if (CD.g) {
    const t = now / 1000,
      um = 15, // alle 15 Sekunden zeigt sie die andere Seite
      halb = Math.floor(t / um) + ease(klemm((t % um) - 11, 0, 3.4) / 3.4);
    CD.g.rotation.y = PI / 2 + (ruhig() ? 0 : 0.42 * Math.sin(t * 0.55) + 0.12 * Math.sin(t * 1.27 + 1) + PI * (halb % 2));
    const n = V(0, 0, 1).applyQuaternion(CD.g.quaternion),
      v = CAM.position.clone().sub(CD.ort).normalize(),
      h = v.add(SONNE.clone().setY(0.1)).normalize(),
      g = Math.pow(Math.abs(n.dot(h)), 90);
    CD.glanz.material.opacity = g * (0.18 + 0.75 * klemm((LJ.strahl || 0) / 5, 0, 1)) * (mode === 'scheibe' ? 0.25 : 1);
  }
  zielZeigen();
}

/* ---------- Umschlagbild: Linolschnitt der Halle, in zwei Farben ---------- */
const DRUCK = { dunkel: '#263222', rost: '#a8472b', papier: '#ece0c3' };
/* liefert Flächen in einem Feld von 360 x 330: {d: Pfad, f: Farbe}. Wird für das 3D-Heft und für die Seiten genutzt */
function linolschnitt() {
  const L = [],
    R2 = (() => {
      let s = 77;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })(),
    z = (a, b) => a + (b - a) * R2(),
    n = v => v.toFixed(1),
    auf = (d, f) => L.push({ d, f }),
    D = DRUCK.dunkel,
    O = DRUCK.rost,
    P = DRUCK.papier;
  /* geschnittener Strich: in der Mitte dicker, Rand leicht unruhig */
  const strich = (x0, y0, x1, y1, w, f, bauch = 0) => {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1,
      nx = -(y1 - y0) / l,
      ny = (x1 - x0) / l,
      m = Math.max(4, Math.round(l / 14)),
      A = [],
      C = [];
    for (let i = 0; i <= m; i++) {
      const k = i / m,
        b = Math.sin(k * Math.PI),
        h = (w / 2) * (0.25 + 0.75 * Math.pow(b, 0.5)) * z(0.82, 1.15),
        x = x0 + (x1 - x0) * k + nx * b * bauch,
        y = y0 + (y1 - y0) * k + ny * b * bauch;
      A.push([x + nx * h, y + ny * h]);
      C.unshift([x - nx * h, y - ny * h]);
    }
    auf('M' + A.concat(C).map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z', f);
  };
  const viereck = (P4, f) => auf('M' + P4.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z', f);
  /* Himmel in Rost, die Sonne bleibt stehen */
  for (let y = 8; y < 232; y += 7.6) {
    const dy = y - 104,
      r = 84,
      s = Math.abs(dy) < r ? Math.sqrt(r * r - dy * dy) : 0,
      w = 4.9 - y * 0.007;
    if (s) {
      strich(4, y, 180 - s - z(1, 5), y, w, O);
      strich(180 + s + z(1, 5), y, 356, y, w, O);
    } else {
      const m = z(120, 240);
      strich(4, y, m, y, w, O);
      strich(m + 5, y, 356, y, w, O);
    }
  }
  /* Boden */
  auf('M0 252C60 244 120 247 180 247S300 244 360 252V330H0Z', D);
  /* Weg */
  auf('M157 249C150 270 128 300 96 330H262C234 300 210 270 203 249Z', P);
  for (let i = 0; i < 15; i++) {
    const k = Math.pow(z(0, 1), 0.8),
      y = 252 + 74 * k,
      b = 21 + 62 * k,
      m = 180 - 1 * k,
      a = z(-0.8, 0.5) * b;
    strich(m + a, y, m + a + z(9, 24) * (0.5 + k), y + z(-0.6, 0.6), 1.3 + 1.5 * k, D);
  }
  /* Gras: helle Schnitte im dunklen Boden */
  for (let i = 0; i < 120; i++) {
    const x = z(2, 358),
      y = z(256, 326),
      weg = 26 + ((y - 247) / 83) * 62;
    if (Math.abs(x - 180) < weg + 6) continue;
    strich(x, y, x + z(-3, 3), y - z(5, 11), 1.5, R2() < 0.22 ? O : P);
  }
  /* Halle: Dach mit zwei Knicken, Bretter, Fenster, offenes Tor */
  viereck([[84, 249], [84, 166], [98, 128], [180, 88], [262, 128], [276, 166], [276, 249]], P);
  viereck([[74, 172], [94, 121], [180, 79], [266, 121], [286, 172], [277, 174], [259, 129], [180, 90], [101, 129], [83, 174]], D);
  for (let x = 90; x < 273; x += 7.4) {
    const o = x < 180 ? (x < 101 ? 166 - ((x - 84) * 37) / 17 : 129 - ((x - 101) * 39) / 79) : x > 259 ? 129 + ((x - 259) * 37) / 17 : 90 + ((x - 180) * 39) / 79;
    strich(x, o + 5, x + z(-0.5, 0.5), 247, 1.5, D);
  }
  /* Fenster: fünf, in der Mitte am höchsten */
  [[118, 24], [138.5, 34], [159, 44], [179.5, 34], [200, 24]].forEach(([x, h], i) => {
    const q = x + 1.5 + 0 * i,
      u = 172;
    viereck([[q, u - h], [q + 17, u - h], [q + 17, u], [q, u]], D);
    for (let a = 1; a < 3; a++) viereck([[q + a * 5.7 - 0.6, u - h + 1.4], [q + a * 5.7 + 0.6, u - h + 1.4], [q + a * 5.7 + 0.6, u - 1.4], [q + a * 5.7 - 0.6, u - 1.4]], O);
    for (let y = u - 8; y > u - h + 3; y -= 8) viereck([[q + 1.4, y - 0.6], [q + 15.6, y - 0.6], [q + 15.6, y + 0.6], [q + 1.4, y + 0.6]], O);
  });
  /* Tor, darin warmes Licht und der Flügel */
  viereck([[134, 249], [134, 184], [226, 184], [226, 249]], D);
  viereck([[140, 248], [140, 190], [220, 190], [220, 248]], O);
  for (let i = 0; i < 8; i++) strich(142, 194 + i * 4.6, 218, 194 + i * 4.6, 1.5, P);
  auf('M152 229V222C152 219 154 218 157 218H200C206 218 209 221 209 225V229Z', D); // Korpus
  auf('M162 217L166 197C182 198 193 204 204 215L205 217Z', D); // Deckel
  viereck([[158, 229], [161.4, 229], [160.8, 245], [158.8, 245]], D);
  viereck([[200, 229], [203.4, 229], [202.8, 245], [200.8, 245]], D);
  viereck([[178, 229], [181, 229], [180.6, 243], [178.6, 243]], D);
  viereck([[144.5, 234], [152, 234], [152, 236.4], [144.5, 236.4]], D); // Bank
  viereck([[145.4, 236], [146.6, 236], [146.6, 246], [145.4, 246]], D);
  viereck([[150, 236], [151.2, 236], [151.2, 246], [150, 246]], D);
  viereck([[140, 245.6], [220, 245.6], [220, 248], [140, 248]], D);
  viereck([[82, 247.4], [278, 247.4], [278, 253], [82, 253]], D);
  /* Torflügel */
  [[106, 134], [226, 254]].forEach(([a, b]) => {
    viereck([[a, 249], [a, 184], [b, 184], [b, 249]], P);
    for (let x = a + 2; x < b; x += 5.6) strich(x, 186, x, 247, 1.7, D);
    strich(a, 187, b, 187, 3, D);
    strich(a, 246, b, 246, 3, D);
    strich(a + 1, a < 180 ? 245 : 188, b - 1, a < 180 ? 188 : 245, 2.6, D);
  });
  /* Bäume: Stamm, Äste, Laub mit herausgeschnittenem Licht */
  const baum = (x, b, o, hell) => {
    auf(`M${n(x - b)} 262C${n(x - b * 0.7)} 190 ${n(x - b * 0.55)} 110 ${n(x - b * 0.35)} ${o}H${n(x + b * 0.35)}C${n(x + b * 0.6)} 110 ${n(x + b * 0.7)} 190 ${n(x + b * 1.1)} 262Z`, D);
    for (let i = 0; i < 9; i++) {
      const y = z(o + 40, 246),
        dx = z(-0.45, 0.45) * b;
      strich(x + dx, y, x + dx * 1.1, y + z(12, 30), 1.6, hell);
    }
  };
  const laub = (cx, cy, rx, ry) => {
    const m = 26,
      p = [];
    for (let i = 0; i < m; i++) {
      const a = (i / m) * 2 * Math.PI,
        r = z(0.86, 1.14);
      p.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
    }
    auf('M' + p.map((q, i) => { const w = p[(i + 1) % m]; return (i ? '' : n((q[0] + w[0]) / 2) + ' ' + n((q[1] + w[1]) / 2)) + 'Q' + n(w[0]) + ' ' + n(w[1]) + ' ' + n((w[0] + p[(i + 2) % m][0]) / 2) + ' ' + n((w[1] + p[(i + 2) % m][1]) / 2); }).join('') + 'Z', D);
    const nn = Math.round((rx * ry) / 24);
    for (let i = 0; i < nn; i++) {
      const a = z(0, 2 * Math.PI),
        r = Math.sqrt(z(0, 0.78)),
        x = cx + Math.cos(a) * rx * r,
        y = cy + Math.sin(a) * ry * r,
        w = z(0.5, 1.2) * (x < 180 ? 1 : -1);
      strich(x, y, x + Math.cos(w) * z(5, 9) * (x < 180 ? 1 : -1), y + Math.abs(Math.sin(w)) * z(4, 8), 2.3, R2() < 0.3 ? O : P, 1.4);
    }
  };
  baum(26, 11, 20, P);
  baum(62, 6.5, 40, P);
  baum(336, 12, 16, P);
  baum(300, 6, 48, P);
  laub(14, 44, 42, 30);
  laub(56, 24, 40, 24);
  laub(40, 84, 36, 22);
  laub(346, 40, 40, 32);
  laub(304, 22, 38, 23);
  laub(326, 82, 34, 24);
  return L;
}

/* ---------- Programmheft: acht Seiten, zwei geklammerte Bögen ---------- */
const HB = 420, // eine Seite in Punkten
  HH0 = 650,
  HM = [0.14, 0.2167]; // dieselbe Seite in Metern
/* Papier: Fasern, Flecken, vergilbter Rand. Einmal gemalt, dann für alle Seiten benutzt */
let papierUrl = null,
  umschlagUrl = null;
function papierMalen(g, w, h, f = '#eee3c8') {
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  let s = 23;
  const z = () => (s = (s * 16807) % 2147483647) / 2147483647,
    q = w / 420;
  for (let i = 0; i < 2600; i++) {
    const x = z() * w,
      y = z() * h,
      a = z() * 6.3,
      l = (2 + z() * 7) * q;
    g.strokeStyle = z() < 0.55 ? `rgba(120,85,40,${0.02 + z() * 0.055})` : `rgba(255,252,240,${0.05 + z() * 0.13})`;
    g.lineWidth = (0.4 + z() * 0.7) * q;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + z() * 2 * q, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    /* Stockflecken */
    const x = z() * w,
      y = z() * h,
      r = (3 + z() * 13) * q,
      v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, `rgba(150,100,40,${0.04 + z() * 0.07})`);
    v.addColorStop(1, 'rgba(150,100,40,0)');
    g.fillStyle = v;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  [[0, 0, w * 0.17, 0], [w, 0, w * 0.83, 0], [0, 0, 0, h * 0.1], [0, h, 0, h * 0.88]].forEach(([a, b, c, d]) => {
    const v = g.createLinearGradient(a, b, c, d);
    v.addColorStop(0, 'rgba(146,98,38,.2)');
    v.addColorStop(0.35, 'rgba(146,98,38,.07)');
    v.addColorStop(1, 'rgba(146,98,38,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  });
}
const mal = (w, h, f, q = 0.86) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c.toDataURL('image/jpeg', q);
};
/* Titelseite, für das Heft in der Halle und für das Heft in der Hand */
function umschlagMalen(g, w, h) {
  papierMalen(g, w, h, '#e9ddbf');
  const q = w / 420,
    x0 = 30 * q,
    b = w - 60 * q,
    mitte = (t, y, font, farbe, sperr) => {
      g.font = font;
      g.fillStyle = farbe;
      g.textAlign = 'center';
      if (!sperr) return g.fillText(t, w / 2, y * q);
      let l = 0;
      const B1 = [...t].map(z => g.measureText(z).width + sperr * q);
      B1.forEach(u => (l += u));
      let x = w / 2 - (l - sperr * q) / 2;
      g.textAlign = 'left';
      [...t].forEach((z, i) => {
        g.fillText(z, x, y * q);
        x += B1[i];
      });
    };
  mitte('KONZERT IM WALD', 58, `700 ${21 * q}px ${SERIF}`, DRUCK.dunkel, 4.4);
  g.fillStyle = DRUCK.rost;
  g.fillRect(x0, 76 * q, b, 2.4 * q);
  g.fillRect(x0, 81 * q, b, 0.9 * q);
  g.save();
  g.beginPath();
  g.rect(x0, 92 * q, b, (b * 330) / 360);
  g.clip();
  g.translate(x0, 92 * q);
  g.scale(b / 360, b / 360);
  linolschnitt().forEach(l => {
    g.fillStyle = l.f;
    g.fill(new Path2D(l.d));
  });
  g.restore();
  g.fillStyle = DRUCK.rost;
  const u = 92 + 330 + 10;
  g.fillRect(x0, u * q, b, 0.9 * q);
  g.fillRect(x0, (u + 4) * q, b, 2.4 * q);
  mitte('Programm', u + 84, `700 ${76 * q}px ${SERIF}`, DRUCK.dunkel);
  mitte('Freitag, 29. August 1952', u + 128, `italic 400 ${23 * q}px ${SERIF}`, DRUCK.dunkel);
  mitte('David Tudor am Flügel', u + 157, `400 ${21 * q}px ${SERIF}`, DRUCK.rost);
}
const heftBilder = () => {
  papierUrl = papierUrl || mal(630, 975, papierMalen, 0.8);
  umschlagUrl = umschlagUrl || mal(1050, 1625, umschlagMalen);
};
/* kleine Zeichnungen für die Innenseiten */
const keile = (() => {
  let s = '';
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 9; c++) {
      const x = c * 40,
        y = r * 40;
      s += (r + c) % 2 ? `<path d="M${x} ${y}h40l-20 40z" fill="#4a3f30"/><path d="M${x} ${y}l20 40V${y}z" fill="#9b8a6c"/>` : `<path d="M${x} ${y}v40l40-20z" fill="#5d503d"/><path d="M${x} ${y}l40 20H${x}z" fill="#b5a47f"/>`;
    }
  return `<svg viewBox="0 0 360 160" class="abb" aria-hidden="true"><rect width="360" height="160" fill="#2c251b"/>${s}<rect width="360" height="160" fill="url(#kv)"/><defs><radialGradient id="kv"><stop offset=".2" stop-color="#1b150d" stop-opacity="0"/><stop offset="1" stop-color="#1b150d" stop-opacity=".62"/></radialGradient></defs></svg>`;
})();
const weissbild = `<svg viewBox="0 0 360 170" class="abb" aria-hidden="true"><defs><linearGradient id="wv" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#fffdf5"/><stop offset=".6" stop-color="#f3ecdb"/><stop offset="1" stop-color="#e2d8c0"/></linearGradient><filter id="wu"><feGaussianBlur stdDeviation="5"/></filter></defs><rect width="360" height="170" fill="#8d7c60"/><path d="M0 128H360V170H0Z" fill="#6c5c44"/><g filter="url(#wu)"><path d="M92 26H284V140H92Z" fill="#3b3021" opacity=".6"/></g><path d="M84 18H276V130H84Z" fill="url(#wv)"/><path d="M148 18V130M212 18V130" stroke="#cfc3a8" stroke-width="1.4"/><g filter="url(#wu)" opacity=".34"><path d="M196 130C190 92 206 60 236 40 224 74 240 100 252 130Z" fill="#6f6350"/></g></svg>`;
const orakelbild = (() => {
  const l = (x, y, g) => (g ? `<path d="M${x} ${y}h58v8h-58z"/>` : `<path d="M${x} ${y}h24v8h-24zM${x + 34} ${y}h24v8h-24z"/>`),
    m = (x, y, t) => `<circle cx="${x}" cy="${y}" r="25" fill="#b89a5d" stroke="#3a2c18" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#3a2c18" stroke-width="1"/>${t ? `<path d="M${x - 9} ${y + 15}c1-6 0-7-2-11-5-8-1-20 9-21 8 0 11 6 10 11l4 7-4 1v5c-1 4-5 3-7 3 0 3 1 5 3 6z" fill="#3a2c18"/>` : `<path d="M${x - 5} ${y - 9}l7-4h3v26h-5v-20l-5 2z" fill="#3a2c18"/>`}`;
  return `<svg viewBox="0 0 360 120" class="abb frei" aria-hidden="true"><g fill="#2b2318">${l(30, 24, 1)}${l(30, 48, 0)}${l(30, 72, 1)}${l(272, 24, 0)}${l(272, 48, 1)}${l(272, 72, 0)}</g>${m(140, 50, 1)}${m(182, 72, 0)}${m(222, 44, 1)}<g font-family="Alegreya,Georgia,serif" font-style="italic" font-size="17" fill="#5b4a30" text-anchor="middle"><text x="59" y="112">Feuer</text><text x="301" y="112">Wasser</text></g></svg>`;
})();
/* gerasterter Druck eines Fotos */
const foto = (v, stil, unter) => `<figure><div class="foto" style="--bild:var(${v});${stil}"></div>${unter ? `<figcaption>${unter}</figcaption>` : ''}</figure>`;
const SEITEN = [
  () => '',
  () => `${foto('--halle', 'height:452px;--px:57%;--py:50%;--ps:auto 104%', '')}<p class="unter">Die Halle am Waldrand. Tor und Fenster stehen offen. Wer hier zuhört, hört den Wald mit.</p>`,
  () => `<h2 class="zier">Programm</h2>
    <dl class="folgel"><div><dt>John Cage</dt><dd>Water Music</dd></div>
    <div><dt>Morton Feldman, Earle Brown, Christian Wolff</dt><dd>Klavierstücke</dd></div>
    <div><dt>Pierre Boulez</dt><dd>Erste Klaviersonate</dd></div>
    <div class="vier"><dt>John Cage</dt><dd>4 pieces</dd><ul><li>4′ 33″</li><li>30″</li><li>2′ 23″</li><li>1′ 40″</li></ul>
      <svg viewBox="0 0 26 100" class="klammerz" aria-hidden="true"><path d="M3 3c10 3 9 12 8 24-1 11 0 20 11 23-11 4-13 12-11 23 2 12 1 21-9 24"/></svg><p class="feder">Druckfehler!<br>Das ist <u>ein</u> Stück<br>in drei Sätzen.</p></div>
    <div><dt>Henry Cowell</dt><dd>The Banshee</dd></div></dl>
    <p class="schluss">Am Flügel: David Tudor<br><i>Nach dem Konzert Gespräch mit dem Publikum</i></p>`,
  () => `<h2>Ein Komponist, der zuhört</h2><p class="ini">John Cage, geboren 1912 in Los Angeles, lernte bei Henry Cowell und Arnold Schönberg. Schönberg sagte ihm, ohne Gefühl für Harmonie werde er beim Komponieren immer an eine Wand stoßen. Cage antwortete, dann werde er sein Leben lang mit dem Kopf gegen diese Wand rennen.</p><p>Er suchte neue Klänge: Schlagzeug, Geräusche, das präparierte Klavier.</p>${foto('--saiten', 'height:172px;--px:52%;--py:30%;--ps:138% auto', 'Blick auf die Saiten. Dazwischen steckte Cage Schrauben, Gummi und Filz.')}`,
  () => `<h2>Weiße Bilder und ein stilles Stück</h2>${weissbild}<p class="ini">Im Herbst 1951 malte sein Freund Robert Rauschenberg Bilder, die ganz weiß sind. Auf ihnen erscheinen Licht, Schatten und Staub aus dem Raum. Cage schrieb später, die weißen Bilder seien zuerst da gewesen, sein stilles Stück danach.</p><p>David Tudor zeigt Anfang und Ende der drei Sätze mit dem Deckel über den Tasten an. Der große Deckel des Flügels hat damit nichts zu tun.</p>`,
  () => `<h2>Der stillste Raum der Welt</h2><p class="ini">Um 1951 ging Cage an der Harvard-Universität in einen schalltoten Raum. Wände, Decke und Boden schlucken dort jeden Schall. Er wollte die vollkommene Stille hören und hörte zwei Klänge, einen hohen und einen tiefen.</p><p>Ein Techniker erklärte ihm: Der hohe sei sein Nervensystem, der tiefe sein Blut. Cage schloss daraus, dass es absolute Stille nicht gibt.</p><figure>${keile}<figcaption>Keile an der Wand eines schalltoten Raums</figcaption></figure>`,
  () => `<h2>Zen und das I Ging</h2><p class="ini">In New York besuchte Cage Vorträge des Zen-Lehrers Daisetz T. Suzuki. Er wollte die Klänge sie selbst sein lassen, frei von seinem eigenen Geschmack.</p>${orakelbild}<p>Das <b>I Ging</b>, ein altes chinesisches Orakelbuch, gab ihm dafür ein Werkzeug. Münzwürfe entscheiden, der Komponist stellt die Fragen und legt die Tabellen fest.</p><div class="acht">${ZEICHEN.map(z => `<span>${zeichenHtml(z.b)}${z.n}</span>`).join('')}</div>`,
  () => `<h2>Und das Publikum?</h2><p>Viele hielten das Stück für einen Witz oder eine Unverschämtheit. Nach dem Konzert wurde diskutiert. Jemand rief, die guten Leute von Woodstock sollten diese Leute aus der Stadt jagen.</p><p>Was hättet ihr gerufen?</p><div class="kritzel"><span style="left:4%;top:4%;transform:rotate(-5deg);color:#2c3e78">Soll das ein Witz sein?</span><span style="right:2%;top:42%;transform:rotate(4deg);color:#5a5650">Ich habe den Wind gehört.</span><span style="left:10%;top:74%;transform:rotate(-2deg);color:#8a2f1d">Noch einmal!</span></div><p class="druckv">Dieses Heft ist erfunden, seine Angaben sind belegt. Die Quellen stehen in der Ansicht für die Lehrkraft.</p>`
];
const seiteHtml = (i, seite) =>
  i === 0
    ? '<div class="hs r deck"><span class="falz"></span></div>'
    : `<div class="hs ${seite}${i === 7 ? ' hinten' : ''}"><div class="satzsp">${SEITEN[i]()}</div>${i < 7 ? `<p class="pag">${i + 1}</p>` : ''}<span class="falz"></span></div>`;

/* Lage des Hefts auf dem Schirm: X, Y = Punkt des Hefts in der Bildmitte, s = Maßstab */
const HT = { k: 0, f: 'r', X: 630, Y: 325, s: 1, grund: 1, blatt: null, an: 0, tw: 0 };
const heftEins = () => innerWidth < 700 && innerHeight > innerWidth;
function heftLage(k = HT.k, f = HT.f) {
  const W = innerWidth,
    H1 = innerHeight,
    zu = k === 0 || k === 4,
    eins = heftEins(),
    flach = H1 < 480,
    oben = flach ? 12 : 64,
    unten = eins ? 78 : flach ? 12 : 18,
    hoch = (H1 - oben - unten) / HH0,
    s = eins ? Math.min((W - 18) / HB, hoch) : zu ? Math.min(hoch, (W - 140) / HB) : flach ? Math.max(hoch, Math.min(1, (W - 132) / (2 * HB))) : Math.min(hoch, (W - 132) / (2 * HB)),
    X = eins ? (f === 'l' ? HB / 2 : HB * 1.5) : k === 0 ? HB * 1.5 : k === 4 ? HB / 2 : HB,
    passt = HH0 * s <= H1 - oben - unten + 1,
    Y = passt ? HH0 / 2 - (oben - unten) / 2 / s : (H1 / 2 - oben) / s; // passt es nicht ganz, beginnt es oben
  return { X, Y, s };
}
function heftSetz() {
  const e = $('hk');
  if (!e) return;
  e.style.transform = `translate(${(innerWidth / 2 - HT.X * HT.s).toFixed(2)}px,${(innerHeight / 2 - HT.Y * HT.s).toFixed(2)}px) scale(${HT.s.toFixed(4)})`;
}
/* innerhalb der Ränder bleiben */
function heftRand() {
  const L = heftLage(),
    zu = HT.k === 0 || HT.k === 4,
    [a, b] = heftEins() ? [L.X - HB / 2, L.X + HB / 2] : HT.k === 0 ? [HB, 2 * HB] : zu ? [0, HB] : [0, 2 * HB],
    hw = innerWidth / 2 / HT.s,
    hh = innerHeight / 2 / HT.s,
    rx = 46 / HT.s,
    ry = 60 / HT.s;
  HT.X = b - a + 2 * rx < 2 * hw ? (heftEins() ? L.X : (a + b) / 2) : klemm(HT.X, a - rx + hw, b + rx - hw);
  HT.Y = HH0 + 2 * ry < 2 * hh ? L.Y : klemm(HT.Y, -ry + hh, HH0 + ry - hh);
}
function heftFahrt(z, d = 0.5, done) {
  const a = { X: HT.X, Y: HT.Y, s: HT.s },
    n = ++HT.tw,
    t0 = performance.now();
  const lauf = () => {
    if (n !== HT.tw || !$('hk')) return;
    const k = ruhig() || !d ? 1 : Math.min(1, (performance.now() - t0) / (d * 1000)),
      e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    HT.X = a.X + (z.X - a.X) * e;
    HT.Y = a.Y + (z.Y - a.Y) * e;
    HT.s = a.s + (z.s - a.s) * e;
    heftSetz();
    if (k < 1) requestAnimationFrame(lauf);
    else done && done();
  };
  lauf();
}
/* Doppelseite k hinlegen: links Seite 2k, rechts Seite 2k + 1 */
function heftSeiten(k, links = k, rechts = k) {
  const l = 2 * links - 1,
    r = 2 * rechts,
    kante = (n, s) => Array.from({ length: n * 2 }, (_, i) => `${s * (i + 1) * 0.8}px ${(i + 1) * 0.25}px 0 ${i % 2 ? '#f0e6cd' : '#b8a67e'}`).join(',');
  $('hl').innerHTML = l > 0 ? seiteHtml(l, 'l') : '';
  $('hr').innerHTML = r < 8 ? seiteHtml(r, 'r') : '';
  $('hl').style.boxShadow = l > 0 ? kante(links, -1) + ',0 18px 46px rgba(0,0,0,.55)' : 'none';
  $('hr').style.boxShadow = r < 8 ? kante(4 - rechts, 1) + ',0 18px 46px rgba(0,0,0,.55)' : 'none';
  $('hkl').hidden = !(links === 2 && rechts === 2);
}
/* Ein Blatt aus schmalen Streifen, damit es sich beim Umblättern biegt. j = Doppelseite, von der es nach j + 1 führt */
function blattBauen(j) {
  const N = innerWidth < 700 ? 7 : 10,
    w = HB / N,
    a = document.createElement('div'),
    vorn = document.createElement('div'),
    hinten = document.createElement('div');
  a.className = 'wende';
  vorn.innerHTML = seiteHtml(2 * j, 'r');
  hinten.innerHTML = seiteHtml(2 * j + 1, 'l');
  const T = [];
  let e = a;
  for (let i = 0; i < N; i++) {
    const s = document.createElement('div');
    s.className = 'streif';
    s.style.left = (i ? w : 0) + 'px';
    s.style.width = w + 'px';
    const seite = (q, dx, c) => {
      const f = document.createElement('div'),
        in1 = q.firstElementChild.cloneNode(true),
        sch = document.createElement('i');
      f.className = 'fl ' + c;
      f.style.width = w + 0.7 + 'px';
      in1.style.left = -dx + 'px';
      f.append(in1, sch);
      s.append(f);
      return sch;
    };
    T.push({ s, v: seite(vorn, i * w, 'v'), h: seite(hinten, HB - (i + 1) * w, 'h') });
    e.append(s);
    e = s;
  }
  $('hk').append(a);
  $('hsl').hidden = j === 0; // neben Titel- und Rückseite liegt nichts, worauf Schatten fallen könnte
  $('hsr').hidden = j === 3;
  return { j, a, T, N, p: 0 };
}
/* p = 0 liegt rechts, 1 liegt links */
function blattSetz(b, p) {
  b.p = p;
  const phi = 180 * p,
    bieg = 74 * Math.sin(PI * p) * (b.zieh ? 1 : 0.9);
  let w = 0;
  b.T.forEach((q, i) => {
    const d = i ? -bieg / (b.N - 1) : phi + bieg / 2;
    w += d;
    q.s.style.transform = `rotateY(${(-d).toFixed(3)}deg)`;
    const r = (w * PI) / 180,
      hell = 0.42 * Math.sin(r) + 0.9 * Math.cos(r);
    q.a = klemm((1 - hell) * 0.5, 0, 0.55);
    q.b = klemm((1 + hell) * 0.42 - 0.02, 0, 0.55);
  });
  /* weiche Übergänge der Schattierung von Streifen zu Streifen */
  const T = b.T,
    m = (i, j, c) => ((T[i][c] + (T[j] || T[i])[c]) / 2).toFixed(3),
    farbe = (x, y) => `linear-gradient(90deg,rgba(28,16,2,${x}),rgba(28,16,2,${y}))`;
  T.forEach((q, i) => {
    q.v.style.background = farbe(m(i, i - 1, 'a'), m(i, i + 1, 'a'));
    q.h.style.background = farbe(m(i, i + 1, 'b'), m(i, i - 1, 'b'));
  });
  const s = Math.sin(PI * p);
  $('hsl').style.opacity = (0.5 * s * klemm(p * 1.6, 0, 1)).toFixed(3);
  $('hsr').style.opacity = (0.55 * s * klemm((1 - p) * 1.6, 0, 1)).toFixed(3);
}
function blattWeg(b) {
  b.a.remove();
  $('hsl').style.opacity = $('hsr').style.opacity = 0;
  HT.blatt = null;
}
/* blättern oder, am Handy, zur Nachbarseite schwenken */
function heftZiel(d) {
  const { k, f } = HT;
  if (!heftEins()) return k + d < 0 || k + d > 4 ? null : { k: k + d, f: d > 0 ? 'l' : 'r' };
  if (d > 0) return f === 'l' && k < 4 ? { k, f: 'r' } : k < 4 ? { k: k + 1, f: 'l' } : null;
  return f === 'r' && k > 0 ? { k, f: 'l' } : k > 0 ? { k: k - 1, f: 'r' } : null;
}
function heftBlatt(d) {
  if (!HT.an || HT.blatt) return;
  const z = heftZiel(d);
  if (!z) return;
  if (z.k === HT.k) {
    HT.f = z.f;
    heftUi();
    return heftFahrt(heftLage(), 0.42);
  }
  const alt = HT.k;
  spiele('blatt', { teil: zufall(2), laut: 0.32, hall: 0.15, hoehe: 0.92 + Math.random() * 0.16 });
  if (ruhig()) {
    HT.k = z.k;
    HT.f = z.f;
    heftSeiten(z.k);
    heftUi();
    return heftFahrt(heftLage(), 0);
  }
  const j = Math.min(alt, z.k),
    b = (HT.blatt = blattBauen(j));
  heftSeiten(alt, j, j + 1);
  blattSetz(b, d > 0 ? 0 : 1);
  HT.k = z.k;
  HT.f = z.f;
  heftUi();
  heftFahrt(heftLage(), 0.85);
  blattLauf(b, d > 0 ? 1 : 0, 0.9);
}
function blattLauf(b, ziel, d) {
  const p0 = b.p,
    t0 = performance.now(),
    lauf = () => {
      if (HT.blatt !== b || !$('hk')) return;
      const k = Math.min(1, (performance.now() - t0) / (d * 1000)),
        e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      blattSetz(b, p0 + (ziel - p0) * e);
      if (k < 1) return requestAnimationFrame(lauf);
      heftSeiten(HT.k);
      blattWeg(b);
    };
  requestAnimationFrame(lauf);
}
function heftUi() {
  $('hw').disabled = !heftZiel(-1);
  $('hv').disabled = !heftZiel(1);
  const { k, f } = HT;
  $('hstand').textContent = k === 0 ? 'Titelseite' : k === 4 ? 'Rückseite' : heftEins() ? `Seite ${2 * k + (f === 'r' ? 1 : 0)}` : `Seite ${2 * k} und ${2 * k + 1}`;
}
/* Finger: ein Finger zieht das Blatt um oder verschiebt, zwei Finger und Doppeltipp holen heran */
function heftFinger(el) {
  let sx = 0,
    sy = 0,
    art = null;
  const nah = () => HT.s > heftLage().s * 1.08,
    hochkant = () => HH0 * HT.s > innerHeight - 20,
    punkt = (mx, my) => [HT.X + (mx - innerWidth / 2) / HT.s, HT.Y + (my - innerHeight / 2) / HT.s];
  finger(el, {
    zoom: (f, mx, my) => {
      if (HT.blatt) return;
      art = 'schieben';
      HT.tw++;
      const [px, py] = punkt(mx, my),
        g = heftLage().s;
      HT.s = klemm(HT.s * f, g, g * 3.2);
      HT.X = px - (mx - innerWidth / 2) / HT.s;
      HT.Y = py - (my - innerHeight / 2) / HT.s;
      heftRand();
      heftSetz();
    },
    schub: (dx, dy) => {
      sx += dx;
      sy += dy;
      if (!art) art = nah() ? 'schieben' : Math.abs(sx) > Math.abs(sy) * 1.1 ? 'blatt' : hochkant() ? 'schieben' : 'nichts';
      if (art === 'schieben') {
        HT.tw++;
        HT.X -= nah() ? dx / HT.s : 0;
        HT.Y -= dy / HT.s;
        heftRand();
        heftSetz();
      } else if (art === 'blatt') {
        if (!HT.zug) {
          if (HT.blatt) return;
          const d = sx < 0 ? 1 : -1,
            z = heftZiel(d);
          if (!z) return (art = 'nichts');
          if (z.k === HT.k) {
            art = 'nichts';
            return heftBlatt(d);
          }
          if (ruhig()) {
            art = 'nichts';
            return heftBlatt(d);
          }
          const alt = HT.k,
            j = Math.min(alt, z.k),
            b = (HT.blatt = blattBauen(j));
          heftSeiten(alt, j, j + 1);
          HT.zug = { d, z, b, alt, von: { X: HT.X, Y: HT.Y, s: HT.s }, nach: heftLage(z.k, z.f) };
          spiele('blatt', { teil: zufall(2), laut: 0.24, hall: 0.15, hoehe: 0.92 + Math.random() * 0.16 });
        }
        const q = HT.zug,
          weg = klemm((-sx * q.d) / (HB * HT.s * (heftEins() ? 1 : 1.5)), 0, 1);
        q.weg = weg;
        HT.tw++;
        HT.X = q.von.X + (q.nach.X - q.von.X) * weg;
        HT.Y = q.von.Y + (q.nach.Y - q.von.Y) * weg;
        HT.s = q.von.s + (q.nach.s - q.von.s) * weg;
        heftSetz();
        blattSetz(q.b, q.d > 0 ? weg : 1 - weg);
      }
    },
    ende: () => {
      const q = HT.zug;
      sx = sy = 0;
      art = null;
      if (!q) return;
      HT.zug = null;
      const gut = q.weg > 0.16;
      if (gut) {
        HT.k = q.z.k;
        HT.f = q.z.f;
      }
      heftUi();
      heftFahrt(gut ? q.nach : q.von, 0.55);
      blattLauf(q.b, (q.d > 0) === gut ? 1 : 0, 0.6);
    },
    tipp: e => {
      if (HT.blatt || nah()) return;
      const [x] = punkt(e.clientX, 0);
      if (HT.k === 0) return heftBlatt(1);
      if (heftEins()) {
        if (e.clientX > innerWidth * 0.72) heftBlatt(1);
        else if (e.clientX < innerWidth * 0.28) heftBlatt(-1);
      } else if (x > HB * 1.62) heftBlatt(1);
      else if (x < HB * 0.38) heftBlatt(-1);
    },
    doppelt: (mx, my) => {
      if (HT.blatt) return;
      if (nah()) return heftFahrt(heftLage(), 0.35);
      const [px, py] = punkt(mx, my),
        s = heftLage().s * (heftEins() ? 1.9 : 1.8),
        v = { X: HT.X, Y: HT.Y, s: HT.s };
      Object.assign(HT, { s, X: px - (mx - innerWidth / 2) / s, Y: py - (my - innerHeight / 2) / s });
      heftRand();
      const z = { X: HT.X, Y: HT.Y, s };
      Object.assign(HT, v);
      heftFahrt(z, 0.35);
    }
  });
}
function ovHeft() {
  heftBilder();
  if (!S.gelesen.heft) {
    S.gelesen.heft = 1;
    save();
  }
  Object.assign(HT, { k: 0, f: 'r', blatt: null, zug: null, an: 1 }, heftLage(0, 'r'));
  OV.innerHTML = `<div class="heftraum" role="dialog" aria-modal="true" aria-label="Programmheft" style="--papier:url(${papierUrl});--umschlag:url(${umschlagUrl});--halle:url(${bildUrl('draussen.webp')});--saiten:url(${bildUrl('saiten.webp')})"><div class="hgr" id="hgr"><div id="hk" class="hk"><div id="hl" class="hh l"></div><div id="hr" class="hh r"></div><i id="hsl" class="wsch l"></i><i id="hsr" class="wsch r"></i><i id="hkl" class="klammern" hidden></i></div></div>
    <div class="hoben"><button class="q" data-x="heftZu">${HEFTG.hand ? 'Zurückstecken' : 'Zurück'}</button><span id="hstand" role="status" aria-live="polite"></span></div>
    <button class="q hpf w" id="hw" data-x="heftWeg" aria-label="Zurückblättern"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button><button class="hpf v" id="hv" data-x="heftVor" aria-label="Weiterblättern"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg></button></div>`;
  OV.className = 'ov klar';
  document.body.classList.add('liest');
  OV.hidden = false;
  ovFest = 1;
  heftSeiten(0);
  heftSetz();
  heftUi();
  heftFinger($('hgr'));
}
addEventListener('resize', () => {
  if (!HT.an || !$('hk')) return;
  if (HT.blatt) {
    HT.zug = null;
    heftSeiten(HT.k);
    blattWeg(HT.blatt);
  }
  if (heftEins() && HT.k === 0) HT.f = 'r';
  heftUi();
  heftFahrt(heftLage(), 0);
});
addEventListener('keydown', e => {
  if (!HT.an || !$('hk')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') heftBlatt(1);
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') heftBlatt(-1);
  if (e.key === 'Escape') heftHin();
});

/* ---------- Die Hefte in der Halle: ein Fach an der Rückseite der Bank am Gang ---------- */
const HEFTG = { g: null, ort: V(0, 0, 0), dreh: new THREE.Quaternion(), hand: 0 };
function heftBauen() {
  const licht3 = [0.006, 0.046, 0.072],
    bild = leinwand(630, 975, umschlagMalen);
  /* ein Heft: Klappe vorn leicht gewölbt, innen drei Blätter, hinten flach. Ursprung in der Mitte des Titels */
  const flaeche = (d, x0, x1, uv) => {
    const g = new THREE.PlaneGeometry(1, 1, 12, 1),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const k = p.getX(i) + 0.5,
        x = x0 + (x1 - x0) * k;
      p.setXYZ(i, (x - 0.5) * HM[0], p.getY(i) * HM[1] * (uv ? 1 : 0.992), d(x));
      u.setXY(i, x, u.getY(i));
    }
    g.computeVertexNormals();
    return g;
  };
  const vorn = x => 0.0003 + 0.0036 * x * x + 0.0009 * Math.sin(Math.min(1, x * 9) * 1.57),
    heft = () => {
      const g = new THREE.Group();
      g.add(stueck(zusammen([{ g: flaeche(vorn, 0, 1, 1), uv: 1 }]), { bild, farbe: [1.12, 1.04, 0.9], rau: 0.8, spek: 0.35, seiten: THREE.DoubleSide }, licht3));
      g.add(
        stueck(
          zusammen([
            { g: flaeche(x => vorn(x) * 0.62 - 0.0004, 0.004, 0.988), ton: 216 },
            { g: flaeche(x => vorn(x) * 0.34 - 0.0008, 0.004, 0.992), ton: 196 },
            { g: flaeche(x => vorn(x) * 0.1 - 0.0011, 0.004, 0.984), ton: 212 },
            { g: flaeche(() => -0.0014, 0, 1), ton: 190 }
          ]),
          { farbe: [0.82, 0.74, 0.58], rau: 0.9, spek: 0.3, seiten: THREE.DoubleSide },
          licht3
        )
      );
      return g;
    };
  const NEIG = 0.098, // die Lehne neigt sich zum Tor
    lege = (g, x, yo, zu, kipp) => {
      /* zu = Unterkante über dem Boden, yo = Abstand der Unterkante vom Brett */
      const m = zu + HM[1] / 2;
      g.position.copy(B(x, -2.2 - yo - (m - 0.664) * Math.tan(NEIG), m));
      g.rotation.set(NEIG, 0, kipp, 'YXZ');
      SC.add(g);
      return g;
    };
  lege(heft(), 1.372, 0.0075, 0.6652, -0.03);
  lege(heft(), 1.215, 0.0035, 0.6652, 0.045);
  lege(heft(), 1.362, 0.013, 0.6655, 0.022);
  HEFTG.g = lege(heft(), 1.2, 0.0125, 0.6655, -0.018);
  HEFTG.ort.copy(HEFTG.g.position);
  HEFTG.dreh.copy(HEFTG.g.quaternion);
  /* Fach aus Leisten: Boden, Vorderleiste, zwei Seiten */
  const T = [],
    leiste = (x0, x1, y0, y1, z0, z1, u0) => {
      const g = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0),
        p = g.attributes.position,
        n = g.attributes.normal,
        u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        /* Maserung läuft der Länge nach */
        const quer = Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i);
        u.setXY(i, u0 + (quer + 0.05) * 0.55, 0.12 + (p.getX(i) + 0.5) * 0.55);
      }
      const m = B((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      T.push({ g, m: lage(m.x, m.y, m.z), uv: 1 });
    };
  leiste(1.098, 1.478, -2.2375, -2.19, 0.654, 0.6645, 0.27);
  leiste(1.098, 1.478, -2.2375, -2.2285, 0.6645, 0.7165, 0.4);
  leiste(1.098, 1.108, -2.2285, -2.19, 0.6645, 0.7165, 0.52);
  leiste(1.468, 1.478, -2.2285, -2.19, 0.6645, 0.7165, 0.52);
  const holz1 = stueck(zusammen(T), { def: ['PROBE', 'HOLZ'], farbe: [1.18, 1, 0.74], spek: 0.8 }, licht3);
  SC.add(holz1);
  const nieten = [1.12, 1.456].map(x => {
    const g = new THREE.CylinderGeometry(0.0034, 0.0034, 0.0016, 14);
    g.rotateX(PI / 2);
    const m = B(x, -2.2382, 0.69);
    return { g, m: lage(m.x, m.y, m.z) };
  });
  SC.add(stueck(zusammen(nieten), { farbe: [0.5, 0.36, 0.16], rau: 0.4, metall: 0.8 }, licht3));
  /* Schatten: auf den Brettern hinter den Heften, unter dem Fach */
  const sch = (x, y, z, b, h, k, neig) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: punktBild, color: 0x000000, transparent: true, opacity: k, depthWrite: false }));
    s.position.copy(B(x, y, z));
    s.rotation.x = neig;
    s.renderOrder = 2;
    SC.add(s);
  };
  sch(1.3, -2.2262, 0.852, 0.5, 0.16, 0.5, 0.2);
  sch(1.29, -2.186, 0.642, 0.52, 0.09, 0.55, 0.2);
}
/* aus dem Fach ziehen, vor die Augen holen, dann liegt es genau so auf dem Schirm wie das Heft zum Blättern */
function heftVorAugen() {
  const z = heftLage(0, 'r'),
    tv = Math.tan((CAM.fov * PI) / 360),
    H1 = innerHeight,
    d = (HM[1] / (2 * tv)) * (H1 / (HH0 * z.s)),
    hoch = ((z.Y - HH0 / 2) * z.s * 2 * d * tv) / H1; // der Titel sitzt etwas neben der Bildmitte
  return V(0, hoch, -d).applyQuaternion(CAM.quaternion).add(CAM.position);
}
function heftNehmen() {
  if (busy || HEFTG.hand) return;
  heftBilder();
  const auf = () => {
    zoomAus();
    busy++;
    HEFTG.hand = 1;
    acts([]);
    say('');
    spiele('papier', { laut: 0.4, hall: 0.25 });
    const p0 = HEFTG.ort.clone(),
      p1 = p0.clone().add(V(0, 0.19, 0.035)),
      q0 = HEFTG.dreh.clone(),
      l = HEFTG.g.children.map(o => o.material.uniforms.leuchten);
    tw(
      ruhig() ? 0.05 : 1.25,
      k => {
        const a = klemm(k / 0.4, 0, 1),
          b = ease(klemm((k - 0.3) / 0.7, 0, 1));
        HEFTG.g.position.lerpVectors(p0, p1, 1 - Math.pow(1 - a, 2)).lerp(heftVorAugen(), b);
        HEFTG.g.quaternion.slerpQuaternions(q0, CAM.quaternion, b);
        l.forEach(u => (u.value = 0.55 * b));
      },
      () => {
        busy--;
        ovHeft();
        OV.firstElementChild.classList.add('kommt');
        setTimeout(() => (HEFTG.g.visible = false), ruhig() ? 0 : 260);
      }
    );
  };
  const l = HEFTG.ort;
  if (mode === 'raum' && camP.distanceTo(l) > 1.75) {
    const z = -camP.z < -l.z + 0.1 ? [0.66, -3.42] : [0.52, -2.6];
    laufe(z, { blick: Math.atan2(-(l.x - z[0]), -(l.z + z[1])), done: auf });
  } else auf();
}
function heftHin() {
  if (!HT.an) return;
  HT.an = 0;
  ovZu();
  if (!HEFTG.hand) return ui(1);
  busy++;
  HEFTG.g.visible = true;
  spiele('papier', { laut: 0.25, hall: 0.25, wann: ruhig() ? 0 : 0.5 });
  const l = HEFTG.g.children.map(o => o.material.uniforms.leuchten),
    p0 = heftVorAugen(),
    q0 = CAM.quaternion.clone(),
    p1 = HEFTG.ort.clone().add(V(0, 0.19, 0.035));
  tw(
    ruhig() ? 0.05 : 1.15,
    k => {
      const a = ease(klemm(k / 0.66, 0, 1)),
        b = klemm((k - 0.6) / 0.4, 0, 1);
      HEFTG.g.position.lerpVectors(p0, p1, a).lerp(HEFTG.ort, b * b);
      HEFTG.g.quaternion.slerpQuaternions(q0, HEFTG.dreh, a);
      l.forEach(u => (u.value = 0.55 * (1 - a)));
    },
    () => {
      busy--;
      HEFTG.hand = 0;
      ui(1);
    }
  );
}

/* ---------- Start ---------- */
const bildUrl = n => (DATEN ? 'data:image/webp;base64,' + DATEN[n] : 'daten/' + n);
/* Geometrie auspacken (Deflate nach RFC 1951). Gepackt ist sie weniger als halb so groß, und jedes Gerät kann sie lesen */
function auspacken(q, n) {
  const z = new Uint8Array(n),
    LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
    LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
    DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577],
    DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13],
    FOLGE = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let i = 0,
    o = 0,
    bits = 0,
    da = 0;
  const hol = k => {
    while (da < k) {
      bits |= q[i++] << da;
      da += 8;
    }
    const w = bits & ((1 << k) - 1);
    bits >>>= k;
    da -= k;
    return w;
  };
  /* Codelängen -> Anzahl je Länge und Zeichen in Codefolge */
  const baum = L => {
    const c = new Uint16Array(16),
      a = new Uint16Array(16),
      s = new Uint16Array(L.length);
    L.forEach(l => c[l]++);
    c[0] = 0;
    for (let k = 1; k < 16; k++) a[k] = a[k - 1] + c[k - 1];
    L.forEach((l, x) => l && (s[a[l]++] = x));
    return { c, s };
  };
  const zeichen = b => {
    let code = 0,
      erst = 0,
      ab = 0;
    for (let k = 1; k < 16; k++) {
      code |= hol(1);
      const m = b.c[k];
      if (code - m < erst) return b.s[ab + code - erst];
      ab += m;
      erst = (erst + m) << 1;
      code <<= 1;
    }
    throw new Error('halle_form.json ist beschädigt');
  };
  for (let ende = 0; !ende; ) {
    ende = hol(1);
    const art = hol(2);
    if (!art) {
      const l = q[i] | (q[i + 1] << 8);
      bits = da = 0;
      i += 4;
      z.set(q.subarray(i, i + l), o);
      i += l;
      o += l;
      continue;
    }
    let lit, weit;
    if (art === 1) {
      lit = baum(Array.from({ length: 288 }, (_, x) => (x < 144 ? 8 : x < 256 ? 9 : x < 280 ? 7 : 8)));
      weit = baum(Array(30).fill(5));
    } else {
      const nl = hol(5) + 257,
        nw = hol(5) + 1,
        nc = hol(4) + 4,
        C = Array(19).fill(0),
        L = [];
      for (let k = 0; k < nc; k++) C[FOLGE[k]] = hol(3);
      const cb = baum(C);
      while (L.length < nl + nw) {
        const s = zeichen(cb);
        if (s < 16) L.push(s);
        else {
          const w = s === 16 ? L[L.length - 1] : 0;
          for (let r = s === 16 ? 3 + hol(2) : s === 17 ? 3 + hol(3) : 11 + hol(7); r--; ) L.push(w);
        }
      }
      lit = baum(L.slice(0, nl));
      weit = baum(L.slice(nl));
    }
    for (let s; (s = zeichen(lit)) !== 256; ) {
      if (s < 256) z[o++] = s;
      else {
        const l = LB[s - 257] + hol(LE[s - 257]),
          d = zeichen(weit),
          w = DB[d] + hol(DE[d]);
        for (let k = 0; k < l; k++, o++) z[o] = z[o - w];
      }
    }
  }
  if (o !== n) throw new Error('halle_form.json ist unvollständig');
  return z.buffer;
}
function fortschritt(k) {
  const b = $('balken');
  if (b) b.style.width = Math.round(k * 100) + '%';
}
async function laden() {
  let n = 0;
  const N = 19,
    z = p =>
      p.then(x => {
        fortschritt(++n / N);
        return x;
      });
  const text = async f => JSON.parse(new TextDecoder().decode(await datei(f)));
  try {
    await Promise.all([document.fonts.load('700 40px Alegreya'), document.fonts.load('400 40px Alegreya'), document.fonts.load('italic 400 40px Alegreya'), document.fonts.load('600 40px Caveat'), document.fonts.load('700 34px "Alegreya Sans"')].map(p => Promise.race([p, new Promise(r => setTimeout(r, 2500))])));
  } catch (e) {}
  const kl = KLEIN ? '_k' : '';
  const [info, buf, lm, holzT, holzN, blattT, laubT, hs, ha, hb, hc, ds, da, db, dc, ea, eb, ec, pa] = await Promise.all([
    z(text('halle.json')),
    z(text('halle_form.json').then(j => auspacken(bytes(j.d), j.n))),
    z(text('licht.json')),
    z(textur('holz.webp', { wdh: 1, aniso: 8 })),
    z(textur('holz_n.webp', { wdh: 1, aniso: 4 })),
    z(textur('blatt.webp')),
    z(textur('laub.webp', { wdh: 1 })),
    z(textur('l_halle_s' + kl + '.webp', { grau: 1, aniso: 4 })),
    z(textur('l_halle_a' + kl + '.webp')),
    z(textur('l_halle_b' + kl + '.webp')),
    z(textur('l_halle_c' + kl + '.webp')),
    z(textur('l_dinge_s.webp', { grau: 1 })),
    z(textur('l_dinge_a.webp')),
    z(textur('l_dinge_b.webp')),
    z(textur('l_dinge_c.webp')),
    z(textur('e_sonne.webp', { mip: 0, wdh: 1 })),
    z(textur('e_himmel.webp', { mip: 0, wdh: 1 })),
    z(textur('e_lampen.webp', { mip: 0, wdh: 1 })),
    z(textur('pano_abend' + kl + '.webp', { wdh: 1, aniso: 4 }))
  ]);
  U.holzT.value = holzT;
  U.holzN.value = holzN;
  U.blattT.value = blattT;
  U.laubT.value = laubT;
  const v4 = p => new THREE.Vector4(lm[p + '_tS'], lm[p + '_tA'], lm[p + '_tB'], lm[p + '_tC']);
  KARTEN.halle = { tS: hs, tA: ha, tB: hb, tC: hc, mass: v4('halle') };
  KARTEN.dinge = { tS: ds, tA: da, tB: db, tC: dc, mass: v4('dinge') };
  if (lm.eich) Object.assign(EICH, lm.eich);
  EV.a.value = ea;
  EV.b.value = eb;
  EV.c.value = ec;
  EV.m.value.set(lm.e_sonne, lm.e_himmel, lm.e_lampen);
  AUS.tA.value = AUS.tB.value = pa;
  AUS.mA.value = AUS.mB.value = lm.pano_abend;
  AUS.vh.value.set(...lm.pano_vh);
  BLD.partitur = leinwand(1024, 688, partiturMalen);
  BLD.tafel = leinwand(1080, 720, tafelMalen);
  BLD.programm = leinwand(320, 448, umschlagMalen);
  BLD.zettel = leinwand(320, 448, zettelMalen);
  BLD.zettel_schrank = leinwand(512, 640, (g, w, h) => {
    papier(g, w, h, '#f0e8d3');
    g.fillStyle = '#2a2018';
    g.textAlign = 'center';
    g.font = `700 60px ${SERIF}`;
    g.fillText('Programmzettel', w / 2, h * 0.24);
    g.font = `700 92px ${SERIF}`;
    g.fillText('4′33″', w / 2, h * 0.5);
    g.font = '600 54px Caveat, cursive';
    g.fillStyle = '#24386b';
    g.fillText('Welcher Satz?', w / 2, h * 0.72);
  });
  bauen(info, buf);
  umweltBauen();
  AUS.mesh = wald();
  dahinter();
  lampenLicht();
  strahlen(4);
  strahlen(1.6);
  gueteSetzen(0);
  staub();
  regenBauen();
  tropfenBauen();
  muenzenBauen();
  heftBauen();
  kisteBauen();
  scheibeBauen();
  treffer();
  SC.traverse(o => {
    if (o.material && o.material.defines && o.material.defines.PROBE) {
      const amTisch = o.parent && MUENZ.includes(o.parent);
      PROBEN.push({ m: o.material, w: o.material.userData.w || (amTisch ? lm.probe_tisch || [0.05, 0.2, 0.2] : lm.probe_fluegel || [0.05, 0.2, 0.2]) });
    }
  });
  AUS.bodenT.value = weiss;
  textur('boden.webp', { wdh: 1, aniso: 8 }).then(t => (AUS.bodenT.value = t)).catch(() => {});
  /* zweites Waldbild und die Töne kommen nach */
  textur('pano_regen' + kl + '.webp', { wdh: 1, aniso: 4 }).then(t => {
    AUS.tB.value = t;
    AUS.mB.value = lm.pano_regen;
  });
}
const HOT = window.claude && window.claude.hot;
try {
  HOT && HOT.snapshot && HOT.snapshot(() => S);
} catch (e) {}
let gestartet = 0;
function boot(d) {
  if (gestartet) return;
  gestartet = 1;
  if (d && d.on && !S.on) {
    try {
      S = Object.assign(fresh(), JSON.parse(JSON.stringify(d)));
    } catch (e) {}
  }
  resize();
  laden()
    .then(() => {
      sync();
      ui(1);
      R.setAnimationLoop(rahmen);
      if (IM_KT)
        try {
          parent.postMessage({ kt: 'raum-da' }, '*');
        } catch (e) {}
      setTimeout(() => {
        const l = $('load');
        l.style.opacity = 0;
        setTimeout(() => l.remove(), 900);
        if (!S.on) ovIntro();
      }, 250);
    })
    .catch(e => {
      console.error(e);
      $('load').innerHTML = `<div class="ohne3d"><p><b>Die Halle ließ sich nicht laden.</b></p><p>Prüft die Verbindung und ladet die Seite neu.</p>${KT_KNOPF}</div>`;
      const k = $('load').querySelector('[data-x=kt]');
      if (k) k.onclick = OVX.kt;
    });
}
try {
  if (HOT && HOT.ready) {
    HOT.ready(boot);
    setTimeout(boot, 1500);
  } else boot(HOT && HOT.data);
} catch (e) {
  boot();
}
setInterval(() => S.on && save(), 15000);
/* Das Gerät nimmt uns die Grafik weg (iPhone im Hintergrund, viele offene Apps): Stand sichern und neu laden */
let grafikWeg = 0;
cv.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  grafikWeg = 1;
  halt = 1;
  save();
  setTimeout(() => grafikWeg && ov('<h2>Die Halle ist eingeschlafen</h2><p>Das Gerät hat die 3D-Grafik angehalten, meist sind dann viele Apps offen. Euer Spielstand ist gesichert.</p><div class="row"><button data-x="neuladen">Weiterspielen</button></div>', 'schmal', 1), 1500);
});
cv.addEventListener('webglcontextrestored', () => location.reload());
OVX.neuladen = () => location.reload();
/* Haken für die Tests */
window.__g = {
  get S() { return S; },
  get mode() { return mode; },
  get busy() { return busy; },
  THREE, SC, CAM, R, U, M, Z, HIT, VIEW, STIMMUNG, EICH, LJ, FL, B, satz, spiel, muenz, SB, AUS, OVX, PROBEN, EV,
  HOME, GANG, STAND, CD, HEFTG, ZIELE, ZP, PUF, OUT: () => OUT, AC: () => AC, wegSuchen, freieStelle, laufe, heftNehmen,
  licht, lichtSetzen, gehe, zurueck, tippen, ui, sync, hin, setzen, springe, satzEnde, gueteSetzen, satzLos, malen, schrittZeit, deckel, schrankTuer, regenAn, auffuehren, ov, LEHR, resize,
  blick: (p, l) => { mode = 'raum'; HOME.copy(B(...p)); const z = B(...l); yaw = Math.atan2(-(z.x - HOME.x), -(z.z - HOME.z)); pitch = Math.atan2(z.y - HOME.y, Math.hypot(z.x - HOME.x, z.z - HOME.z)); camP.copy(HOME); camQ.copy(Q(pitch, yaw)); },
  halt: k => { halt = k; },
  skip: () => { let n = 0; while ((TW.length || GANG.an) && n++ < 80) { if (GANG.an) gangSofort(); else { const a = TW.shift(); a.f(1); a.done && a.done(); } } }
};
