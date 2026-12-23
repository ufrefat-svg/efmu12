import * as THREE from './three.module.min.js';
function ohne3d() {
  const l = document.getElementById('load'), kt = /^#kt$/i.test(location.hash);
  if (l) {
    l.innerHTML = '<div class="ohne3d"><p><b>Dieser Browser zeigt keine 3D-Grafik an.</b></p><p>Der Konzertsaal braucht WebGL. Auf manchen Schulgeräten ist das abgeschaltet. Auf einem iPad oder in einem anderen Browser klappt es meistens.</p>' + (kt ? '<button class="q" id="ktz">Zurück zum Klangtresor</button>' : '') + '</div>';
    const k = document.getElementById('ktz');
    if (k) k.onclick = () => parent.postMessage({ kt: 'raum-zu' }, '*');
  }
  if (kt)
    try {
      parent.postMessage({ kt: 'raum-ohne3d' }, '*');
    } catch (e) {}
}
/* ---------- Grundlage: Laden, Stoffe, Licht ---------- */
const $ = i => document.getElementById(i),
  PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  klemm = (v, a, b) => Math.max(a, Math.min(b, v)),
  misch = (a, b, k) => a + (b - a) * k,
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
R.setClearColor('#050506');
const SC = new THREE.Scene(),
  CAM = new THREE.PerspectiveCamera(60, 1, 0.03, 60);
/* Alles hängt an WELT und benutzt Bühnenmaße: x nach rechts, y nach hinten, z nach oben. Null ist das Dirigentenpodest */
const WELT = new THREE.Group();
WELT.rotation.x = -PI / 2;
SC.add(WELT);
const B = (x, y, z) => V(x, z, -y), // Bühnenmaß -> Bildraum
  zuB = v => V(v.x, -v.z, v.y);

/* Bilder ohne Farbumrechnung laden: Lichtkarten sind Messwerte */
async function textur(n, o = {}) {
  const b = new Blob([await datei(n)], { type: n.endsWith('.jpg') ? 'image/jpeg' : n.endsWith('.png') ? 'image/png' : 'image/webp' });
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


/* ---------- Licht: neun Lampengruppen, jede einzeln gerechnet ---------- */
const GRUPPE = ['buehne', 'saal', 'spot', 'geist', 'streicher', 'holz', 'blech', 'schlag', 'not'];
const LICHTFARBE = [[1, 0.79, 0.56], [1, 0.68, 0.4], [1, 0.93, 0.82], [1, 0.72, 0.42], [1, 0.84, 0.62], [1, 0.84, 0.62], [1, 0.84, 0.62], [1, 0.84, 0.62], [0.42, 1, 0.66]];
const STUFE = new Float32Array(9), // aktuelle Helligkeit je Gruppe
  C = Array.from({ length: 9 }, () => V(0, 0, 0));
const U = {
  zeit: { value: 0 },
  belicht: { value: 1 },
  C: { value: C },
  an: { value: V(1, 1, 1) }, // welche der drei Karten gerade gebraucht werden
  env: { value: null },
  envLod: { value: 8 },
  TL: { value: new THREE.Vector4(0, 0, 0, 0) }, // Taschenlampe: Ort und Stärke
  TR: { value: V(0, 0, -1) },
  holzT: { value: null },
  holzN: { value: null }
};
const KOPF = `
uniform float zeit, belicht, envLod; uniform vec3 C[9]; uniform vec3 an; uniform sampler2D env; uniform vec4 TL; uniform vec3 TR;
varying vec3 vW, vN, vT; varying vec2 vU, vL; varying float vA;
vec3 umwelt(vec3 r, float rau){
  vec2 u = vec2(atan(r.x, -r.z)*.15915494 + .5, acos(clamp(r.y,-1.,1.))*.31830989);
  /* dünne Rohre: so weich nachschlagen, wie sich die Spiegelung von Bildpunkt zu Bildpunkt ändert, sonst flimmert es */
  float d = length(fwidth(r));
  return textureLod(env, u, max(rau*envLod*1.35, log2(max(d*81.5, 1.)))).rgb;
}
vec3 glanz(vec3 N, vec3 Vv, vec3 alb, float rau, float metall, float spek, float offen){
  float nv = clamp(dot(N, Vv), 0., 1.);
  vec3 F0 = mix(vec3(.04*spek), alb, metall), F = F0 + (max(vec3(1.-rau), F0) - F0)*pow(1.-nv, 5.);
  return umwelt(reflect(-Vv, N), rau)*F*offen*(1.-.4*rau);
}
/* Taschenlampe in der Hand: Sie leuchtet vom Auge aus, deshalb sieht man keine Schatten */
vec3 taschenlampe(vec3 N, vec3 Vv, vec3 alb, float rau, float metall, float spek){
  if(TL.w < .001) return vec3(0.);
  vec3 d = TL.xyz - vW; float l2 = dot(d, d); vec3 L = d*inversesqrt(l2), H = normalize(L + Vv);
  float w = dot(-L, TR), k = smoothstep(.78, .985, w)*.86 + smoothstep(.55, .95, w)*.14, nl = max(dot(N, L), 0.), nh = max(dot(N, H), 0.), a = max(rau*rau, .035), kr = dot(dFdx(N), dFdx(N)) + dot(dFdy(N), dFdy(N)), a2 = min(1., a*a + min(.5*kr, .2)), n = nh*nh*(a2 - 1.) + 1.;
  vec3 F0 = mix(vec3(.04*spek), alb, metall);
  /* Metall spiegelt den Raum: Vor uns liegt er im Licht der Lampe, hinter uns ist es dunkel */
  vec3 r = reflect(-Vv, N), um = mix(vec3(.36, .21, .115), vec3(.17, .085, .05), smoothstep(-.35, .15, r.y));
  um = mix(um, vec3(.012, .008, .006), smoothstep(.35, .85, r.y))*smoothstep(-.4, .6, dot(r, TR))*.34;
  float weit = TL.w/(l2 + 1.5);
  return ((alb*(1. - metall)*.34 + F0*min(a2/(3.1416*n*n), 40.)*.10 + F0*metall*.20*pow(nh, 9.))*nl*k + F0*metall*um)*weit*vec3(1., .95, .86);
}
`;
const VERT = `
attribute vec2 uvH; attribute vec2 uvL; attribute vec3 ton; attribute float ao;
#ifdef PUNKT
attribute vec3 l1; attribute vec3 l2; attribute vec3 l3; varying vec3 v1, v2, v3;
#endif
#ifdef SAITE
uniform vec4 saite; uniform float zeit;
#endif
varying vec3 vW, vN, vT; varying vec2 vU, vL; varying float vA;
void main(){
  vec3 p = position;
#ifdef SAITE
  { float f = clamp((p.y - saite.x)/(saite.y - saite.x), 0., 1.); p.x += saite.z*sin(3.14159*f)*sin(saite.w); }
#endif
  vec4 w = modelMatrix*vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vU = uvH; vL = uvL; vT = ton*ton*1.4; vA = ao;
#ifdef PUNKT
  v1 = l1*l1; v2 = l2*l2; v3 = l3*l3;
#endif
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
uniform vec4 art; uniform vec3 farbe; uniform float leuchten; uniform vec3 m1, m2, m3;
#ifdef KARTE
uniform sampler2D t1, t2, t3;
#endif
#ifdef PUNKT
varying vec3 v1, v2, v3;
#endif
#ifdef HOLZ
uniform sampler2D holzT, holzN;
#endif
#ifdef BILD
uniform sampler2D bild;
#endif
#ifdef WUERFEL
uniform vec3 AC[6];
vec3 wuerfel(vec3 n){ vec3 b = vec3(n.x, -n.z, n.y), q = b*b; return q.x*(b.x > 0. ? AC[0] : AC[1]) + q.y*(b.y > 0. ? AC[2] : AC[3]) + q.z*(b.z > 0. ? AC[4] : AC[5]); }
#endif
void main(){
  vec3 Vv = normalize(cameraPosition - vW), N = normalize(vN); if(!gl_FrontFacing) N = -N;
  vec3 alb = vT*farbe; float rau = art.x, metall = art.y, offen = 1., TLAO = 1.;
#ifdef HOLZ
  vec2 uh = vec2(vU.x*8., 1. - vU.y*8.); vec4 h = texture2D(holzT, uh); alb *= pow(h.rgb, vec3(2.2)); vec3 nr = texture2D(holzN, uh).rgb; rau = clamp(nr.b*art.w, .16, 1.);
  { vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(uh), uy = dFdy(uh); float det = ux.x*uy.y - ux.y*uy.x; vec3 T = (dx*uy.y - dy*ux.y)*sign(det), Bt = (dy*ux.x - dx*uy.x)*sign(det); float s = inversesqrt(max(max(dot(T,T), dot(Bt,Bt)), 1e-12)); N = normalize(N + (T*s*(nr.r*2.-1.) - Bt*s*(nr.g*2.-1.))*.45); }
#endif
#ifdef TINTE
  /* Notenblatt: Graubild, dazu Papierton und die Wölbung zur Heftmitte. TINTE = Felder nebeneinander */
  { float m = abs(fract(vU.x*TINTE) - .5), t = texture2D(bild, vU).r*(1. - .34*exp(-m/.012) - .10*exp(-m/.07) - .05*pow(m*2., 3.)); alb *= pow(mix(vec3(.09, .07, .05), vec3(.937, .906, .827), t), vec3(2.2)); }
#elif defined(BILD)
  alb *= pow(texture2D(bild, vU).rgb, vec3(2.2));
#endif
  vec3 irr = vec3(0.);
#ifdef KARTE
  if(an.x > .5){ vec3 a = pow(texture2D(t1, vL).rgb, vec3(2.2))*m1; irr += a.r*C[0] + a.g*C[1] + a.b*C[2]; }
  if(an.y > .5){ vec3 a = pow(texture2D(t2, vL).rgb, vec3(2.2))*m2; irr += a.r*C[3] + a.g*C[4] + a.b*C[5]; }
  if(an.z > .5){ vec3 a = pow(texture2D(t3, vL).rgb, vec3(2.2))*m3; irr += a.r*C[6] + a.g*C[7] + a.b*C[8]; }
  offen = clamp(dot(irr, vec3(.3,.6,.1))*OFFEN/max(belicht, .001)*belicht, .05, 1.);
#endif
#ifdef PUNKT
  vec3 a1 = v1*m1, a2 = v2*m2, a3 = v3*m3;
  irr = a1.r*C[0] + a1.g*C[1] + a1.b*C[2] + a2.r*C[3] + a2.g*C[4] + a2.b*C[5] + a3.r*C[6] + a3.g*C[7] + a3.b*C[8];
  offen = clamp(dot(irr, vec3(.3,.6,.1))*OFFEN, .08, 1.);
#endif
#ifdef WUERFEL
  float o = clamp(vA, 0., 1.); TLAO = .35 + .65*o; irr = wuerfel(N)*(.12 + .88*o); offen = clamp(mix(o*o*1.2, o*1.5 + .10, metall), .04, 1.);
  /* Wo das Metall in sich selbst spiegelt, sieht man vor allem Metall */
  if(metall > .5) irr *= .17;
#endif
#ifdef TINTE
  /* Unter der Pultlampe passt sich das Auge an, sonst wäre das Papier überstrahlt */
  irr /= 1. + .75*dot(irr, vec3(.3, .6, .1));
#endif
  vec3 col = alb*(1.-metall)*irr + glanz(N, Vv, alb, rau, metall, art.z, offen) + alb*leuchten + taschenlampe(N, Vv, alb, rau, metall, art.z)*TLAO;
#ifdef WUERFEL
  if(metall > .5) col += alb*irr;
#endif
  gl_FragColor = vec4(col*belicht, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5)/255.;
}`;
const KARTEN = {}; // Buehne / Saal: {t:[3], m:[3]}
function stoff(o) {
  const def = { OFFEN: (o.offen || 2.2).toFixed(2) };
  (o.def || []).forEach(d => (def[d] = 1));
  if (o.tinte) def.TINTE = o.tinte.toFixed(1);
  const k = o.karte && KARTEN[o.karte],
    m = (k && k.m) || o.m || [V(1, 1, 1), V(1, 1, 1), V(1, 1, 1)];
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, {
      art: { value: new THREE.Vector4(o.rau == null ? 0.6 : o.rau, o.metall || 0, o.spek == null ? 1 : o.spek, o.holzglanz || 0.8) },
      farbe: { value: new THREE.Color(...(o.farbe || [1, 1, 1])) },
      leuchten: { value: o.leuchten || 0 },
      m1: { value: m[0] },
      m2: { value: m[1] },
      m3: { value: m[2] },
      t1: { value: k && k.t[0] },
      t2: { value: k && k.t[1] },
      t3: { value: k && k.t[2] },
      bild: { value: o.bild || weiss },
      AC: o.AC || { value: C.slice(0, 6) },
      saite: o.saite || { value: new THREE.Vector4(0, 1, 0, 0) }
    }),
    defines: def,
    vertexShader: VERT,
    fragmentShader: KOPF + FRAG,
    side: o.seiten || THREE.FrontSide
  });
}
/* Selbstleuchtendes: Lampen, Schilder */
function leuchtstoff(farbe, k = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { f: { value: new THREE.Color(...farbe) }, k: { value: k }, belicht: U.belicht, bild: { value: weiss } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `uniform vec3 f; uniform float k; uniform sampler2D bild; varying vec2 u; void main(){ gl_FragColor = vec4(f*k*pow(texture2D(bild, u).rgb, vec3(2.2)), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
  });
}
/* Spiegelbild des Saals aus drei Rundumbildern mischen, damit sich jede Lampe im Messing zeigt */
const EV = { rt: null, sc: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), u: { e1: { value: null }, e2: { value: null }, e3: { value: null }, m1: { value: V(1, 1, 1) }, m2: { value: V(1, 1, 1) }, m3: { value: V(1, 1, 1) }, C: U.C } };
function spiegelBauen() {
  const typ = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  EV.rt = new THREE.WebGLRenderTarget(512, 256, { type: typ, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false });
  EV.rt.texture.colorSpace = THREE.NoColorSpace;
  EV.sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: EV.u, depthTest: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D e1, e2, e3; uniform vec3 m1, m2, m3; uniform vec3 C[9]; varying vec2 u; vec3 d(sampler2D t, vec3 m){ vec3 c = texture2D(t, u).rgb; return c*c*c*m; } void main(){ vec3 a = d(e1, m1), b = d(e2, m2), c = d(e3, m3); gl_FragColor = vec4(a.r*C[0] + a.g*C[1] + a.b*C[2] + b.r*C[3] + b.g*C[4] + b.b*C[5] + c.r*C[6] + c.g*C[7] + c.b*C[8], 1.); }' })));
  U.env.value = EV.rt.texture;
}
function spiegelMalen() {
  const tm = R.toneMapping;
  R.toneMapping = THREE.NoToneMapping;
  R.setRenderTarget(EV.rt);
  R.render(EV.sc, EV.cam);
  R.setRenderTarget(null);
  R.toneMapping = tm;
}
/* Lichtstimmungen: Helligkeit der neun Gruppen und Belichtung */
const STIMMUNG = {
  nacht: { l: [0.1, 0.02, 0, 4.4, 0, 0, 0, 0, 1], e: 2.8 },
  probe: { l: [1.0, 0.45, 0, 0, 0.7, 0.7, 0.7, 0.7, 0.4], e: 1.5 },
  dunkel: { l: [0, 0, 0, 0, 0, 0, 0, 0, 1.6], e: 3.4 },
  fund: { l: [0, 0, 1, 0, 0, 0, 0, 0, 1.2], e: 1.5 },
  konzert: { l: [1.15, 0.05, 1.0, 0, 0.9, 0.9, 0.9, 0.9, 0.4], e: 1.4 },
  applaus: { l: [1.05, 1.1, 0.5, 0, 0.7, 0.7, 0.7, 0.7, 0.4], e: 1.35 }
};
const LI = { von: null, zu: null, k: 1, d: 1, eA: 1, eB: 1, neu: 1, art: 'nacht', zusatz: [0, 0, 0, 0, 0, 0, 0, 0, 0] };
function licht(art, d = 1.5) {
  LI.art = art || LI.art;
  const s = STIMMUNG[LI.art];
  LI.von = Array.from(STUFE);
  LI.zu = s.l.map((v, i) => Math.max(v, LI.zusatz[i]));
  LI.eA = U.belicht.value;
  LI.eB = s.e;
  LI.k = 0;
  LI.d = d;
}
const TASCHE = { an: 0, ist: 0 }; // Taschenlampe: Soll und Ist
function lampeTakt(dt) {
  TASCHE.ist += (TASCHE.an - TASCHE.ist) * (1 - Math.exp(-dt * 7));
  const v = V(0, 0, -1).applyQuaternion(camQ);
  U.TR.value.copy(v);
  const p = V(0.10, -0.12, 0).applyQuaternion(camQ).add(camP);
  U.TL.value.set(p.x, p.y, p.z, TASCHE.ist < 0.002 ? 0 : TASCHE.ist * 8);
}
function lichtTakt(dt) {
  if (LI.k >= 1 && !LI.neu) return;
  LI.k = Math.min(1, LI.k + dt / Math.max(0.01, LI.d));
  const e = ease(LI.k);
  for (let i = 0; i < 9; i++) {
    STUFE[i] = LI.von ? misch(LI.von[i], LI.zu[i], e) : STUFE[i];
    C[i].set(...LICHTFARBE[i]).multiplyScalar(STUFE[i] * EICH[i]);
  }
  U.belicht.value = misch(LI.eA, LI.eB, e);
  U.an.value.set(STUFE[0] + STUFE[1] + STUFE[2] > 0.001 ? 1 : 0, STUFE[3] + STUFE[4] + STUFE[5] > 0.001 ? 1 : 0, STUFE[6] + STUFE[7] + STUFE[8] > 0.001 ? 1 : 0);
  spiegelMalen();
  if (window.probenMischen) probenMischen();
  LI.neu = 0;
}
/* Gleiche Regler, vergleichbare Helligkeit: Umrechnung der gerechneten Lampen */
const EICH = [0.62, 1.3, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];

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
    throw new Error('raum_form.json ist beschädigt');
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
  if (o !== n) throw new Error('raum_form.json ist unvollständig');
  return z.buffer;
}

/* ---------- Saal und Orchester zusammensetzen, Instrumente bewegen ---------- */
let INFO = null;
const PLATZ = {}, // Platz -> Matrix (Bühne)
  ORCH = {}, // Instrument -> Bausteine
  LAMPE = {}, // Pultlampen
  TUER = { g: null, scheibe: [], griff: null },
  LOSE = {}; // Dinge zum Mitnehmen
const FAM = ['Streicher', 'Holzbläser', 'Blechbläser', 'Schlagwerk'],
  FAMF = ['#d98a4b', '#7fb98a', '#e3bf55', '#d77a72'];
const NAME = { violine: 'Violine', cello: 'Cello', kontrabass: 'Kontrabass', querfloete: 'Querflöte', oboe: 'Oboe', klarinette: 'Klarinette', fagott: 'Fagott', horn: 'Horn', trompete: 'Trompete', posaune: 'Posaune', pauke: 'Pauken', triangel: 'Triangel' };
const DER = { violine: 'die', cello: 'das', kontrabass: 'der', querfloete: 'die', oboe: 'die', klarinette: 'die', fagott: 'das', horn: 'das', trompete: 'die', posaune: 'die', pauke: 'die', triangel: 'die' };
const ALLE = Object.keys(NAME);
const mat = a => new THREE.Matrix4().set(...a.flat());
function geometrie(d, buf) {
  const g = new THREE.BufferGeometry(),
    ib = (T, o, n, k) => new THREE.InterleavedBuffer(new T(buf, o, n * k), k),
    ip = ib(Int16Array, d.p, d.v, 4),
    fest = (n, k, w) => g.setAttribute(n, new THREE.BufferAttribute(new Uint8Array(d.v * k).fill(w), k, true));
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ip, 3, 0, true));
  g.setAttribute('ao', new THREE.InterleavedBufferAttribute(ip, 1, 3, true));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib(Int8Array, d.q, d.v, 4), 3, 0, true));
  if (d.u != null) g.setAttribute('uvH', new THREE.BufferAttribute(new Uint16Array(buf, d.u, d.v * 2), 2, true));
  if (d.l != null) g.setAttribute('uvL', new THREE.BufferAttribute(new Uint16Array(buf, d.l, d.v * 2), 2, true));
  if (d.c != null) g.setAttribute('ton', new THREE.InterleavedBufferAttribute(ib(Uint8Array, d.c, d.v, 4), 3, 0, true));
  else fest('ton', 3, 216); // 216/255 quadriert mal 1,4 ergibt 1
  if (d.b) d.b.forEach((o, i) => g.setAttribute('l' + (i + 1), new THREE.InterleavedBufferAttribute(ib(Uint8Array, o, d.v, 4), 3, 0, true)));
  g.setIndex(new THREE.BufferAttribute(d.w ? new Uint32Array(buf, d.i, d.ni) : new Uint16Array(buf, d.i, d.ni), 1));
  g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1.75);
  return g;
}
const mesh = (d, buf, m) => {
  const o = new THREE.Mesh(geometrie(d, buf), m);
  o.scale.setScalar(d.s);
  o.position.set(...d.o);
  o.userData.d = d;
  return o;
};
const HOLZTEX = {}; // geige / bass
const HOLZART = { holz: { def: ['HOLZ', 'KARTE'], spek: 1.0, holzglanz: 0.62 }, glatt: { def: ['KARTE'], rau: 0.7, spek: 0.5 }, samt: { def: ['KARTE'], rau: 0.95, spek: 0.25 }, gold: { def: ['KARTE'], rau: 0.34, metall: 0.85, spek: 1, offen: 3 } };
const glanzAn = { messing: 0.16, silber: 0.13, neusilber: 0.2, kupfer: 0.2, stahl: 0.2, geige: 0.2, bass: 0.24, grenadill: 0.24, fagottholz: 0.16 };
function saalBauen(info, buf) {
  INFO = info;
  const v3 = a => a.map(q => V(...q));
  info.meshes.forEach(d => {
    if (d.a === 'karte') WELT.add(mesh(d, buf, stoff(Object.assign({ karte: d.k }, HOLZART[d.m]))));
    else if (d.a === 'punkt') {
      const s = info.stoffe[d.m],
        o = { def: ['PUNKT'], farbe: s.farbe, rau: s.rau, metall: s.metall, spek: s.spek, m: v3(info.mass.moebel) };
      if (d.t === 'noten') Object.assign(o, { def: ['PUNKT', 'BILD'], bild: BLD.noten, farbe: [1, 1, 1], tinte: 4 });
      if (d.m === 'scheibe') Object.assign(o, { def: ['PUNKT', 'BILD'], bild: BLD.scheibe, farbe: [1, 1, 1] });
      const m = mesh(d, buf, stoff(o));
      if (/^(tuer|griff|scheibe)/.test(d.t)) tuerTeil(d.t, m);
      else WELT.add(m);
    } else if (d.a === 'lampe') {
      const m = mesh(d, buf, leuchtstoff([1, 0.86, 0.62], 0));
      LAMPE[d.t] = { m, g: d.g };
      WELT.add(m);
    }
  });
  Object.entries(info.plaetze).forEach(([n, a]) => (PLATZ[n] = mat(a)));
  ALLE.forEach(n => instrumentBauen(n, buf));
  losesBauen(buf);
}
/* Tresortür: Angel links, Drehscheiben und Griff drehen sich um ihre Mitte */
function tuerTeil(t, m) {
  const o = INFO.orte.tresor;
  if (!TUER.g) {
    TUER.fest = new THREE.Group();
    TUER.fest.position.set(o[0], o[1], o[2]);
    TUER.fest.rotation.z = (o[3] * PI) / 180;
    TUER.g = new THREE.Group();
    TUER.g.position.set(-0.28 + 0.008, -0.23 - 0.034, 0.05);
    TUER.fest.add(TUER.g);
    WELT.add(TUER.fest);
    TUER.fest.updateMatrixWorld(true);
  }
  /* Möbel liegen in Bühnenmaßen, die Tür braucht ihr eigenes Maß */
  const inv = new THREE.Matrix4().makeRotationZ((o[3] * PI) / 180).setPosition(o[0], o[1], o[2]).invert(),
    drehpunkt = t.startsWith('scheibe') ? [-0.28 + 0.012 + 0.115 + 0.108 * +t[7], -0.234 - 0.043, 0.45] : t === 'griff' ? [-0.28 + 0.012 + 0.43, -0.234 - 0.045, 0.235] : [-0.28 + 0.008, -0.264, 0.05],
    k = t === 'tuer' ? 'tuer' : t;
  let g = TUER[k];
  if (!g) {
    g = TUER[k] = new THREE.Group();
    g.position.set(...drehpunkt);
    if (k !== 'tuer') {
      g.position.sub(TUER.g.position);
      TUER.g.add(g);
    } else {
      g.position.set(0, 0, 0);
      TUER.g.add(g);
    }
    g.userData.p = drehpunkt;
    if (t.startsWith('scheibe')) TUER.scheibe[+t[7]] = g;
  }
  m.applyMatrix4(inv);
  m.position.sub(V(...g.userData.p));
  g.add(m);
}
/* ---------- Instrumente ---------- */
const teilGruppe = (o, t) => {
  if (!o.teile[t]) {
    const g = (o.teile[t] = new THREE.Group());
    o.h.add(g);
  }
  return o.teile[t];
};
function netzeVon(f, buf, AC, je) {
  INFO.meshes.forEach(d => {
    if (d.a !== 'instr' || d.f !== f) return;
    const s = INFO.stoffe[d.m],
      o = { def: ['WUERFEL'], AC, farbe: s.farbe, rau: glanzAn[d.m] == null ? s.rau : glanzAn[d.m], metall: s.metall, spek: s.spek };
    o.seiten = THREE.DoubleSide; // dünne Bleche und offene Rohre sieht man auch von innen
    if (s.bild) Object.assign(o, { def: ['WUERFEL', 'BILD'], bild: HOLZTEX[s.bild.replace('.jpg', '')], farbe: [1, 1, 1] });
    je(d, o);
  });
}
function instrumentBauen(n, buf) {
  const o = (ORCH[n] = { n, name: NAME[n], fam: INFO.familie[n], sitz: n, g: new THREE.Group(), h: new THREE.Group(), teile: {}, AC: { value: Array.from({ length: 6 }, () => V(0.1, 0.1, 0.1)) }, ph: Math.random() * 6, spiel: null, laut: 0, flug: null, ganz: 1 });
  o.g.matrixAutoUpdate = false;
  o.g.matrix.copy(PLATZ[n]);
  o.g.add(o.h);
  WELT.add(o.g);
  if (n === 'pauke') {
    ['pauke_gross', 'pauke'].forEach((f, i) => {
      const g = new THREE.Group();
      g.applyMatrix4(mat(INFO.pauken[i]));
      o.h.add(g);
      netzeVon(f, buf, o.AC, (d, s) => g.add(mesh(d, buf, stoff(s))));
    });
    o.schl = [0, 1].map(() => {
      const g = new THREE.Group();
      netzeVon('schlaegel', buf, o.AC, (d, s) => g.add(mesh(d, buf, stoff(s))));
      o.h.add(g);
      return g;
    });
    paukeSetz(o, 0.05, 0.05);
  } else {
    const M = mat(INFO.haltung[n]);
    M.decompose(o.h.position, o.h.quaternion, o.h.scale);
    o.p0 = o.h.position.clone();
    o.q0 = o.h.quaternion.clone();
    netzeVon(n, buf, o.AC, (d, s) => {
      if (d.t.startsWith('saite')) {
        s.def = s.def.concat('SAITE');
        s.saite = { value: new THREE.Vector4(-1, 1, 0, 0) };
        (o.saite = o.saite || [])[+d.t[5]] = { u: s.saite, s: d.s };
      }
      teilGruppe(o, d.t || 'rest').add(mesh(d, buf, stoff(s)));
    });
    if (INFO.bogen[n]) {
      o.bogen = new THREE.Group();
      o.bogen.matrixAutoUpdate = false;
      netzeVon({ violine: 'bogen', cello: 'bogen_c', kontrabass: 'bogen_b' }[n], buf, o.AC, (d, s) => o.bogen.add(mesh(d, buf, stoff(s))));
      o.h.add(o.bogen);
      o.bz = { i: 1, s: 0.5, ab: 0.012 };
      bogenSetz(o);
    }
    if (n === 'horn')
      ['hebel0', 'hebel1', 'hebel2'].forEach(t => {
        const g = o.teile[t];
        g.position.set(0.104, -0.028, 0);
        g.children.forEach(c => c.position.sub(V(0.104, -0.028, 0)));
      });
    if (n === 'triangel') {
      o.stock = new THREE.Group();
      netzeVon('triangelstock', buf, o.AC, (d, s) => o.stock.add(mesh(d, buf, stoff(s))));
      o.g.add(o.stock);
      o.schwung = 0;
      triangelSetz(o, 0.03);
    }
  }
  /* Trefferkasten in Platzmaßen, dünne Instrumente bekommen Luft */
  o.g.updateMatrixWorld(true);
  const b = new THREE.Box3(),
    inv = o.g.matrixWorld.clone().invert();
  o.h.traverse(c => {
    if (!c.isMesh) return;
    const m = inv.clone().multiply(c.matrixWorld);
    for (let i = 0; i < 8; i++) b.expandByPoint(V(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).multiply(grenzen(c)).applyMatrix4(m));
  });
  o.kasten = b;
  o.mitte = b.getCenter(V(0, 0, 0));
  o.gross = b.getSize(V(0, 0, 0));
  /* Schein: zeigt, wer gerade spielt */
  o.schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: BLD.schein, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, color: FAMF[o.fam], toneMapped: false }));
  o.schein.position.copy(o.mitte);
  o.schein.scale.setScalar(1.5 * Math.max(o.gross.x, o.gross.y, o.gross.z, 0.7));
  o.schein.raycast = () => {};
  o.g.add(o.schein);
}
function grenzen(c) {
  const g = c.geometry;
  if (!g.userData.e) {
    const p = g.attributes.position,
      e = V(0, 0, 0);
    for (let i = 0; i < p.count; i += 3) e.max(V(Math.abs(p.getX(i)), Math.abs(p.getY(i)), Math.abs(p.getZ(i))));
    g.userData.e = e;
  }
  return g.userData.e;
}
/* Bogen auf Saite i, Strichstelle s (0 Frosch, 1 Spitze), ab = Abstand über der Saite */
function bogenSetz(o) {
  const b = INFO.bogen[o.n],
    S = INFO.instr[o.n].saiten,
    { i, s, ab } = o.bz,
    P = S.map(q => {
      const f = (b.y - q[0][1]) / (q[1][1] - q[0][1]);
      return V(misch(q[0][0], q[1][0], f), misch(q[0][1], q[1][1], f), misch(q[0][2], q[1][2], f));
    }),
    lage = k => {
      const t = [P[1].clone().sub(P[0]), P[2].clone().sub(P[0]), P[3].clone().sub(P[1]), P[3].clone().sub(P[2])][k],
        w = Math.atan2(t.z, t.x) * (k === 0 || k === 3 ? 1.25 : 1),
        l = V(...S[k][1]).sub(V(...S[k][0])).normalize(),
        q = V(Math.cos(w), 0, Math.sin(w));
      q.addScaledVector(l, -q.dot(l)).normalize();
      const z = q.clone().cross(l).normalize();
      if (z.z < 0) z.negate();
      return { q, z, p: P[k] };
    },
    k0 = Math.floor(klemm(i, 0, 3)),
    k1 = Math.min(3, k0 + 1),
    f = klemm(i, 0, 3) - k0,
    A = lage(k0),
    E = lage(k1),
    q = A.q.lerp(E.q, f).normalize(),
    z = A.z.lerp(E.z, f),
    p = A.p.clone().lerp(E.p, f);
  z.addScaledVector(q, -z.dot(q)).normalize();
  const y = q.clone().multiplyScalar(-b.frosch),
    x = y.clone().cross(z);
  p.addScaledVector(z, ab + 0.0005).addScaledVector(y, -(b.a + (b.b - b.a) * s));
  o.bogen.matrix.makeBasis(x, y, z).setPosition(p);
}
/* Schlägel: Griff bleibt, Kopf hebt sich; tx = welche Pauke */
const PH = 0.8285;
function stockLage(g, kopf, hand, l) {
  const r = kopf.clone().sub(hand).normalize(),
    y = V(0, 0, 1).cross(r).normalize(),
    z = r.clone().cross(y);
  g.matrixAutoUpdate = false;
  g.matrix.makeBasis(r, y, z).setPosition(kopf.clone().addScaledVector(r, -l));
}
function paukeSetz(o, hl, hr, beide = 0) {
  /* links spielt die kleine Pauke, rechts die große; beim Wirbel beide auf einer: beide = -1 groß, 1 klein */
  const L = beide < 0 ? V(-0.2, -0.24, 0) : V(0.3, -0.235, 0),
    Rr = beide > 0 ? V(0.2, -0.24, 0) : V(-0.33, -0.225, 0);
  L.z = PH + 0.0205 + hl;
  Rr.z = PH + 0.0205 + hr;
  stockLage(o.schl[0], L, V(L.x - 0.13, 0.06, PH + 0.1 + hl * 0.35), 0.37);
  stockLage(o.schl[1], Rr, V(Rr.x + 0.15, 0.06, PH + 0.1 + hr * 0.35), 0.37);
}
function triangelSetz(o, weg) {
  const M = mat(INFO.haltung.triangel),
    ziel = V(-0.052, 0, -0.21).applyMatrix4(M),
    hand = V(0.045, -0.205, 1.105),
    r = ziel.clone().sub(hand).normalize(),
    y = V(0, 0, 1).cross(r).normalize();
  o.stock.matrixAutoUpdate = false;
  o.stock.matrix.makeBasis(r, y, r.clone().cross(y)).setPosition(ziel.clone().addScaledVector(r, -0.17).add(V(0, 0, -0.009 - weg)));
}
/* ---------- Griffe und Lagen ---------- */
/* Trompete in B: klingend -> Ventile */
const VT = { 52: '123', 53: '13', 54: '23', 55: '12', 56: '1', 57: '2', 58: '', 59: '123', 60: '13', 61: '23', 62: '12', 63: '1', 64: '2', 65: '', 66: '23', 67: '12', 68: '1', 69: '2', 70: '', 71: '12', 72: '1', 73: '2', 74: '', 75: '1', 76: '2', 77: '', 78: '23', 79: '12', 80: '1', 81: '2', 82: '', 83: '12' };
/* Doppelhorn: unten F-Seite, ab klingend cis1 mit Daumen (B-Seite); 4 = Daumen */
const VH = { 45: '12', 46: '1', 47: '2', 48: '', 49: '23', 50: '12', 51: '1', 52: '2', 53: '', 54: '12', 55: '1', 56: '2', 57: '', 58: '1', 59: '2', 60: '', 61: '234', 62: '124', 63: '14', 64: '24', 65: '4', 66: '234', 67: '124', 68: '14', 69: '24', 70: '4', 71: '124', 72: '14' };
/* Tenorposaune: klingend -> Lage */
const LG = { 40: 7, 41: 6, 42: 5, 43: 4, 44: 3, 45: 2, 46: 1, 47: 7, 48: 6, 49: 5, 50: 4, 51: 3, 52: 2, 53: 1, 54: 5, 55: 4, 56: 3, 57: 2, 58: 1, 59: 4, 60: 3, 61: 2, 62: 1, 63: 3, 64: 2, 65: 1, 66: 3, 67: 2, 68: 3, 69: 2, 70: 1 },
  LGX = [0, 0, 0.082, 0.168, 0.26, 0.355, 0.455, 0.56];
const LEER = { violine: [55, 62, 69, 76], cello: [36, 43, 50, 57], kontrabass: [28, 33, 38, 43] };
/* ein Instrument spielt Noten ab AudioContext-Zeit t0; v = Sekunden je Viertel */
function spielt(n, noten, t0, v, zeit) {
  const o = ORCH[n];
  if (!o || !noten) return;
  let s = 0.32,
    r = 1;
  o.spiel = {
    N: noten
      .filter(q => q[2] != null)
      .map(q => {
        const w = { t: q[0] * v, d: q[1] * v, m: q[2], w: q[3] === 'w' };
        if (LEER[n]) {
          const L = LEER[n];
          let i = 3;
          while (i > 0 && L[i] > w.m) i--;
          w.i = i;
          const a = klemm(0.09 + 0.15 * q[1], 0.1, 0.5);
          if (s + r * a > 0.93 || s + r * a < 0.07) r = -r;
          w.s0 = s;
          w.s1 = s = klemm(s + r * a, 0.05, 0.95);
          r = -r;
        }
        return w;
      }),
    t0,
    zeit,
    k: 0
  };
}
const still = n => ORCH[n] && (ORCH[n].spiel = null);
const FED = {}; // weiche Bewegungen
const feder = (k, ziel, dt, tempo) => (FED[k] = FED[k] == null ? ziel : FED[k] + (ziel - FED[k]) * (1 - Math.exp(-dt * tempo)));
function orchTakt(dt, zt) {
  for (const n of ALLE) {
    const o = ORCH[n];
    let note = null,
      t = 0,
      naechste = null;
    if (o.spiel) {
      t = o.spiel.zeit() - o.spiel.t0;
      const N = o.spiel.N;
      while (o.spiel.k < N.length && t > N[o.spiel.k].t + N[o.spiel.k].d) o.spiel.k++;
      note = N[o.spiel.k] && t >= N[o.spiel.k].t - 0.02 ? N[o.spiel.k] : null;
      naechste = N[o.spiel.k] || null;
      if (o.spiel.k >= N.length && t > N[N.length - 1].t + N[N.length - 1].d + 0.6) o.spiel = null;
    }
    const an = o.spiel ? (note ? 1 : 0.55) * (o.dyn == null ? 1 : o.dyn) : 0;
    o.laut += (an - o.laut) * (1 - Math.exp(-dt * 7));
    o.schein.material.opacity = (KO.an ? 0.42 : 0.16) * o.laut * klemm(1.6 - U.belicht.value * 0.3, 0.5, 1);
    if (o.flug) {
      const f = o.flug;
      f.t = Math.min(1, f.t + dt / f.d);
      const e = ease(f.t),
        p = f.a.p.clone().lerp(f.b.p, e),
        q = f.a.q.clone().slerp(f.b.q, e);
      p.z += Math.sin(PI * e) * f.h;
      o.g.matrix.compose(p, q, V(1, 1, 1));
      probeSetz(o, f.von, f.nach, e);
      if (f.t >= 1) {
        o.g.matrix.copy(PLATZ[o.sitz]);
        o.flug = null;
        f.fertig && f.fertig();
      }
    }
    if (n === 'pauke') {
      if (!o.weg) paukeTakt(o, t, note, naechste, dt);
      continue;
    }
    /* Schweben */
    const steht = n === 'cello' || n === 'kontrabass',
      a = zt * 0.9 + o.ph,
      l = 0.35 + 1.2 * o.laut;
    if (!o.halt) {
      o.h.position.copy(o.p0);
      if (!steht) o.h.position.z += 0.007 * l * Math.sin(a) + (n === 'triangel' ? 0 : 0.004 * Math.sin(a * 2.3));
      const w = steht ? 0.006 : 0.014;
      o.h.quaternion.setFromEuler(new THREE.Euler(w * l * Math.sin(a * 0.8 + 1), w * 0.6 * Math.sin(a * 0.63), steht ? 0 : w * 0.7 * l * Math.sin(a * 0.5), 'XYZ')).multiply(o.q0);
      if (steht) {
        /* um den Stachel drehen, damit er am Boden bleibt */
        const fuss = V(0, n === 'cello' ? -0.319 : -0.179, n === 'cello' ? -0.0526 : -0.0957),
          soll = fuss.clone().applyQuaternion(o.q0).add(o.p0),
          ist = fuss.applyQuaternion(o.h.quaternion).add(o.h.position);
        o.h.position.add(soll).sub(ist);
      }
    }
    if (o.bogen && o.bogen.visible) {
      const z = o.bz;
      if (note) {
        const k = klemm((t - note.t) / note.d, 0, 1);
        z.i = feder(n + 'i', note.i, dt, 26);
        z.s = misch(note.s0, note.s1, k);
        FED[n + 's'] = z.s;
        z.ab = feder(n + 'a', 0, dt, 30);
      } else {
        z.i = feder(n + 'i', naechste ? naechste.i : 1, dt, 5);
        z.s = feder(n + 's', naechste ? naechste.s0 : 0.5, dt, 5);
        z.ab = feder(n + 'a', 0.014, dt, 7);
      }
      bogenSetz(o);
    }
    if (o.saite)
      o.saite.forEach((q, i) => {
        const w = q.u.value,
          ziel = note && note.i === i && o.bogen && o.bogen.visible ? (n === 'violine' ? 0.0009 : n === 'cello' ? 0.0018 : 0.003) / q.s : 0;
        w.z += (ziel - w.z) * (1 - Math.exp(-dt * (ziel ? 25 : 6)));
        w.w = zt * 97 + i;
      });
    if (n === 'trompete')
      for (let i = 0; i < 3; i++) o.teile['ventil' + i].position.z = -0.0095 * feder('t' + i, note && (VT[note.m] || '').includes(i + 1) ? 1 : 0, dt, 38);
    if (n === 'horn') for (let i = 0; i < 3; i++) o.teile['hebel' + i].rotation.z = 0.17 * feder('h' + i, note && (VH[note.m] || '').includes(i + 1) ? 1 : 0, dt, 34);
    if (n === 'posaune') o.teile.zug.position.x = feder('zug', LGX[(note || naechste) ? LG[(note || naechste).m] || 1 : 1], dt, 22);
    if (n === 'triangel') {
      let w = 0.035;
      if (naechste) {
        const e = naechste.t - t;
        w = e > 0 && e < 0.22 ? 0.035 * Math.abs(e / 0.22) + 0.02 * Math.sin((PI * e) / 0.22) : note && t - note.t < 0.25 ? 0.035 * Math.min(1, (t - note.t) / 0.2) : 0.035;
        if (note && note !== o.schlag) {
          o.schlag = note;
          o.schwung = 0.09;
        }
      }
      triangelSetz(o, feder('tri', w, dt, 40));
      o.schwung *= Math.exp(-dt * 1.4);
      const g = o.teile.triangel;
      if (g) g.rotation.y = o.schwung * Math.sin(zt * 7.4);
      if (o.teile.schnur) o.teile.schnur.rotation.y = g.rotation.y * 0.8;
    }
  }
  for (const k in LAMPE) {
    const L = LAMPE[k],
      s = L.g >= 0 ? STUFE[4 + L.g] : L.g === -2 ? STUFE[3] * 7 : L.g === -3 ? Math.max(STUFE[0], STUFE[2]) * 0.7 : 0;
    L.m.material.uniforms.k.value = 0.03 + 5 * s;
  }
}
function paukeTakt(o, t, note, naechste, dt) {
  let hl = 0.07,
    hr = 0.07,
    beide = 0;
  if (naechste) {
    const klein = naechste.m >= 48,
      e = naechste.t - t;
    if (note && note.w) {
      beide = klein ? 1 : -1;
      const w = Math.sin(t * 42);
      hl = 0.03 * Math.max(0, w);
      hr = 0.03 * Math.max(0, -w);
    } else {
      const h = e > 0.3 ? 0.07 : e > 0 ? 0.24 * Math.sin((PI * Math.min(1, e / 0.3)) * 0.92) : Math.min(0.12, -e * 0.7);
      if (klein) hl = h;
      else hr = h;
    }
  }
  const b = feder('pb', beide, dt, 12);
  paukeSetz(o, note && note.w ? hl : feder('pl', hl, dt, 45), note && note.w ? hr : feder('pr', hr, dt, 45), Math.abs(b) > 0.5 ? Math.sign(b) : 0);
}
/* ---------- Lichtproben: jedes Instrument bekommt das Licht seines Platzes ---------- */
const PROBE = {};
function probenLaden(info) {
  if (!info.proben) return;
  info.proben.namen.forEach((n, i) => (PROBE[n] = [1, 2, 3].map(d => info.proben[d][i])));
}
function probeWerte(n, d) {
  const q = PROBE[n] || PROBE.mitte,
    r = [0, 0, 0];
  if (!q) return [0.2, 0.2, 0.2];
  for (let g = 0; g < 9; g++) {
    const w = q[(g / 3) | 0][d][g % 3];
    r[0] += w * C[g].x;
    r[1] += w * C[g].y;
    r[2] += w * C[g].z;
  }
  return r;
}
function probeSetz(o, a, b, k) {
  for (let d = 0; d < 6; d++) {
    const x = probeWerte(a, d);
    if (b && k > 0) {
      const y = probeWerte(b, d);
      for (let i = 0; i < 3; i++) x[i] = misch(x[i], y[i], k);
    }
    o.AC.value[d].set(...x);
  }
}
function probenMischen() {
  ALLE.forEach(n => ORCH[n] && !ORCH[n].flug && probeSetz(ORCH[n], ORCH[n].sitz));
  Object.values(LOSE).forEach(l => probeSetz(l, l.probe));
}
window.probenMischen = probenMischen;
/* ---------- Tauschen ---------- */
function tauschen(a, b, fertig) {
  const A = ORCH[a],
    E = ORCH[b],
    lage = M => {
      const p = V(0, 0, 0),
        q = new THREE.Quaternion(),
        s = V(1, 1, 1);
      M.decompose(p, q, s);
      return { p, q };
    };
  const sa = A.sitz,
    sb = E.sitz;
  let offen = 2;
  const zu = () => --offen || (fertig && fertig());
  A.flug = { t: 0, d: 1.9, h: 1.15, a: lage(PLATZ[sa]), b: lage(PLATZ[sb]), von: sa, nach: sb, fertig: zu };
  E.flug = { t: 0, d: 1.9, h: 1.75, a: lage(PLATZ[sb]), b: lage(PLATZ[sa]), von: sb, nach: sa, fertig: zu };
  A.sitz = sb;
  E.sitz = sa;
}
function hinsetzen(n, sitz) {
  const o = ORCH[n];
  o.sitz = sitz;
  o.flug = null;
  o.g.matrix.copy(PLATZ[sitz]);
  LI.neu = 1;
}
/* ---------- Dinge zum Mitnehmen ---------- */
function losesBauen(buf) {
  const neu = (n, f, probe, mitte, zahl = 1) => {
    const l = (LOSE[n] = { n, g: new THREE.Group(), AC: { value: Array.from({ length: 6 }, () => V(0.1, 0.1, 0.1)) }, probe });
    for (let i = 0; i < zahl; i++) {
      const k = new THREE.Group();
      f.forEach(q => netzeVon(q, buf, l.AC, (d, s) => k.add(mesh(d, buf, stoff(s)))));
      k.children.forEach(c => c.position.sub(V(...mitte)));
      l.g.add(k);
    }
    WELT.add(l.g);
    return l;
  };
  neu('bogen', ['bogen'], 'koffer1', [0, 0.34, 0.008]);
  neu('mundstueck', ['mundstueck_einzeln'], 'koffer2', [0.04, 0, 0]);
  neu('blatt', ['blatt_einzeln'], 'pult', [0.034, 0, 0]);
  const s = neu('schlaegel', ['schlaegel'], 'saal', [0.185, 0, 0], 2);
  s.g.children[0].position.set(0, 0.028, 0);
  s.g.children[1].position.set(0, -0.03, 0.002);
  s.g.children[1].rotation.z = 0.12;
  neu('taktstock', ['taktstock'], 'tresor', [0.15, 0, 0]);
}

/* ---------- Kamera: Umsehen, Gehen, Nahansicht ---------- */
const RC = new THREE.Raycaster(),
  TW = [];
const Q = (x, y) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x || 0, y || 0, 0, 'YXZ'));
const lookQ = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
const tw = (d, f, done) => TW.push({ t: 0, d, f, done });
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const AUGE = 1.6;
let mode = 'raum', // raum, nah, pult
  busy = 0,
  yaw = 0,
  pitch = -0.04,
  camP = B(0, -0.12, 0.2 + AUGE),
  camQ = Q(pitch, yaw),
  fov = 60;
const STEH = { x: 0, y: -0.12 }; // wo die Gruppe steht (Bühnenmaß)
/* ---- Boden: Podeste, Dirigentenpodest, Hindernisse ---- */
function boden(x, y) {
  if (Math.abs(x) < 0.66 && Math.abs(y) < 0.64) return 0.2;
  for (const [y0, y1, h, hb] of INFO.podest) if (y >= y0 - 0.02 && y < y1 && Math.abs(x) < hb) return h;
  return 0;
}
const GX = -6.4,
  GY = -1.7,
  GS = 0.2,
  GW = 65,
  GH = 45;
let ZU = null; // gesperrte Zellen
function hindernisse() {
  const L = [];
  Object.entries(INFO.plaetze).forEach(([n, a]) => {
    const r = n === 'pauke' ? 0.95 : n === 'triangel' ? 0.4 : n === 'kontrabass' ? 0.62 : 0.5;
    const m = V(0, n === 'pauke' ? -0.45 : -0.18, 0).applyMatrix4(mat(a));
    L.push([m.x, m.y, r]);
  });
  Object.values(INFO.pulte).forEach(a => L.push([a[0][3], a[1][3], 0.3]));
  INFO.leer.forEach(a => {
    L.push([a[0][3], a[1][3], 0.4]);
    const m = V(0.05, -0.86, 0).applyMatrix4(mat(a));
    L.push([m.x, m.y, 0.3]);
  });
  L.push([0, 0.86, 0.34], [INFO.orte.geist[0], INFO.orte.geist[1], 0.24], [INFO.orte.tresor[0], INFO.orte.tresor[1], 0.5], [INFO.orte.koffer1[0], INFO.orte.koffer1[1], 0.52], [INFO.orte.koffer2[0], INFO.orte.koffer2[1], 0.42]);
  ZU = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = GX + i * GS,
        y = GY + j * GS;
      ZU[j * GW + i] = L.some(([a, b, r]) => Math.hypot(a - x, b - y) < r + 0.1) || Math.abs(x) > 6.2 - Math.max(0, y) * 0.09 ? 1 : 0;
    }
}
const zelle = (x, y) => [klemm(Math.round((x - GX) / GS), 0, GW - 1), klemm(Math.round((y - GY) / GS), 0, GH - 1)];
const ort = i => [GX + (i % GW) * GS, GY + ((i / GW) | 0) * GS];
function freieStelle(x, y, blick) {
  let best = null;
  for (let i = 0; i < ZU.length; i++) {
    if (ZU[i]) continue;
    const [a, b] = ort(i),
      d = Math.hypot(a - x, b - y) + (blick ? 0.25 * Math.abs(Math.hypot(a - blick[0], b - blick[1]) - Math.hypot(x - blick[0], y - blick[1])) : 0);
    if (!best || d < best.d) best = { d, i, x: a, y: b };
  }
  return best;
}
/* kürzester Weg zu Fuß; höchstens eine Podeststufe je Schritt */
function wegSuchen(x0, y0, x1, y1) {
  const a = freieStelle(x0, y0),
    z = freieStelle(x1, y1),
    G = new Float32Array(GW * GH).fill(1e9),
    V0 = new Int32Array(GW * GH).fill(-1),
    offen = [a.i];
  G[a.i] = 0;
  while (offen.length) {
    let b = 0;
    const H = i => {
      const [x, y] = ort(i);
      return G[i] + Math.hypot(x - z.x, y - z.y);
    };
    for (let k = 1; k < offen.length; k++) if (H(offen[k]) < H(offen[b])) b = k;
    const i = offen.splice(b, 1)[0];
    if (i === z.i) break;
    const cx = i % GW,
      cy = (i / GW) | 0,
      [px, py] = ort(i),
      h = boden(px, py);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx,
          ny = cy + dy,
          j = ny * GW + nx;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= GW || ny >= GH || ZU[j]) continue;
        if (dx && dy && (ZU[cy * GW + nx] || ZU[ny * GW + cx])) continue;
        const [qx, qy] = ort(j),
          st = Math.abs(boden(qx, qy) - h);
        if (st > 0.22) continue;
        const g = G[i] + Math.hypot(dx, dy) * GS + st * 1.2;
        if (g < G[j] - 1e-5) {
          if (G[j] > 1e8) offen.push(j);
          G[j] = g;
          V0[j] = i;
        }
      }
  }
  if (V0[z.i] < 0 && z.i !== a.i) return null;
  let P = [];
  for (let i = z.i; i >= 0; i = V0[i]) P.unshift(ort(i));
  /* Ecken abkürzen, wo die gerade Linie frei ist */
  const frei = (p, q) => {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.08);
    let h = boden(p[0], p[1]);
    for (let k = 1; k <= n; k++) {
      const x = misch(p[0], q[0], k / n),
        y = misch(p[1], q[1], k / n),
        [i, j] = zelle(x, y),
        g = boden(x, y);
      if (ZU[j * GW + i] || Math.abs(g - h) > 0.22) return false;
      h = g;
    }
    return true;
  };
  const W = [[x0, y0]];
  let i = 0;
  while (i < P.length - 1) {
    let j = P.length - 1;
    while (j > i + 1 && !frei(i ? P[i] : [x0, y0], P[j])) j--;
    W.push(P[j]);
    i = j;
  }
  if (W.length < 2) W.push([z.x, z.y]);
  return W;
}
/* Gehen: ruhiges Tempo, Schritte zu hören, der Blick wendet sich zum Ziel */
const GANG = { an: 0 };
function gehe(x, y, blick, fertig) {
  const W = wegSuchen(STEH.x, STEH.y, x, y);
  if (!W) {
    fertig && fertig();
    return;
  }
  const L = [0];
  for (let i = 1; i < W.length; i++) L.push(L[i - 1] + Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]));
  Object.assign(GANG, { an: 1, W, L, l: 0, v: 0, blick, fertig, q0: camQ.clone(), schritt: 0, h: camP.y - AUGE, eile: 1 });
  if (ruhig()) GANG.eile = 40;
  zoomAus();
  ui();
}
const eile = () => GANG.an && (GANG.eile = 3.2);
function gangTakt(dt) {
  const g = GANG,
    ges = g.L[g.L.length - 1],
    rest = ges - g.l;
  g.v += (Math.min(1.12, 0.25 + rest * 1.5) * g.eile - g.v) * (1 - Math.exp(-dt * 4));
  g.l = Math.min(ges, g.l + g.v * dt);
  let i = 1;
  while (i < g.L.length - 1 && g.L[i] < g.l) i++;
  const k = g.L[i] > g.L[i - 1] ? (g.l - g.L[i - 1]) / (g.L[i] - g.L[i - 1]) : 1,
    x = misch(g.W[i - 1][0], g.W[i][0], k),
    y = misch(g.W[i - 1][1], g.W[i][1], k);
  STEH.x = x;
  STEH.y = y;
  g.h += (boden(x, y) - g.h) * (1 - Math.exp(-dt * 9));
  camP.copy(B(x, y, g.h + AUGE + 0.016 * Math.sin((g.l / 0.62) * PI * 2) * Math.min(1, g.v)));
  if (g.l - g.schritt > 0.62) {
    g.schritt = g.l;
    schritt(boden(x, y) > 0);
  }
  const voraus = B(misch(x, g.W[i][0], 1), misch(y, g.W[i][1], 1), g.h + AUGE - 0.35),
    ziel = g.blick ? lookQ(camP, g.blick) : camQ,
    nah = klemm(1 - rest / 1.6, 0, 1),
    richt = rest > 0.5 && camP.distanceTo(voraus) > 0.4 ? lookQ(camP, voraus) : ziel;
  camQ.slerp(richt.slerp(ziel, Math.max(0.55, nah)), 1 - Math.exp(-dt * 2.6));
  if (rest < 0.02 && (!g.blick || camQ.angleTo(ziel) < 0.03 || g.eile > 1)) {
    if (g.blick) camQ.copy(ziel);
    g.an = 0;
    blickLesen();
    const f = g.fertig;
    g.fertig = null;
    ui();
    f && f();
  }
}
function blickLesen() {
  const e = new THREE.Euler().setFromQuaternion(camQ, 'YXZ');
  yaw = e.y;
  pitch = klemm(e.x, -1.3, 1.2);
}
function fly(p, q, d, done) {
  const p0 = camP.clone(),
    q0 = camQ.clone();
  busy++;
  tw(
    ruhig() ? 0.05 : d || 0.9,
    k => {
      const e = ease(k);
      camP.lerpVectors(p0, p, e);
      camQ.slerpQuaternions(q0, q, e);
    },
    () => {
      busy--;
      done && done();
    }
  );
}
/* ---- Nahansicht: um ein Ding herumschauen, mit zwei Fingern näher heran ---- */
const NAH = { m: V(0, 0, 0), r: 1, y: 0, p: 0, r0: 1, min: 0.2, max: 2.5, d: null, vx: 0 };
const freiHoehe = () => klemm((innerHeight - 70 - ($('bot') ? $('bot').offsetHeight + 12 : 150)) / innerHeight, 0.35, 1);
function nahLage() {
  const h = freiHoehe(),
    v = V(Math.sin(NAH.y) * Math.cos(NAH.p), Math.sin(NAH.p), Math.cos(NAH.y) * Math.cos(NAH.p)),
    p = NAH.m.clone().addScaledVector(v, NAH.r),
    q = lookQ(p, NAH.m),
    unten = ($('bot') ? $('bot').offsetHeight + 12 : 150) - 70;
  p.addScaledVector(V(0, 1, 0).applyQuaternion(q), (-(unten / 2) / innerHeight) * 2 * NAH.r * Math.tan((CAM.fov * PI) / 360) * (h < 1 ? 1 : 0));
  return { p, q };
}
/* m = Mitte im Bildraum, breit/hoch = Größe, die ganz zu sehen sein soll, von = Blickrichtung (Bildraum) */
function nahAn(m, breit, hoch, von, d = 1.0, done, o = {}) {
  zoomAus();
  const tv = Math.tan((60 * PI) / 360),
    asp = innerWidth / innerHeight,
    r = Math.max(hoch / 2 / (tv * freiHoehe()), breit / 2 / (tv * asp)) * 1.12;
  Object.assign(NAH, { m: m.clone(), r, r0: r, min: o.min || Math.min(0.16, r * 0.3), max: Math.max(r * 1.7, 1.2), y: Math.atan2(von.x, von.z), p: Math.asin(klemm(von.y / von.length(), -0.9, 0.9)), hoch, breit, flach: o.flach ? Object.assign({ m0: m.clone() }, o.flach) : null });
  mode = 'nah';
  const l = nahLage();
  fly(l.p, l.q, d, done);
}
/* Notenblätter: Wer nah dran ist, verschiebt das Blatt, statt darum herumzugehen */
const jePunkt = () => (2 * NAH.r * Math.tan((CAM.fov * PI) / 360)) / innerHeight;
function blattGrenze() {
  const F = NAH.flach,
    q = NAH.m.clone().sub(F.m0),
    k = 0.55 * klemm(1 - NAH.r / NAH.r0, 0, 1),
    a = klemm(q.dot(F.x), -F.b * k, F.b * k),
    b = klemm(q.dot(F.y), -F.h * k, F.h * k);
  NAH.m.copy(F.m0).addScaledVector(F.x, a).addScaledVector(F.y, b);
}
function schiebe(dx, dy) {
  const s = jePunkt();
  NAH.m.addScaledVector(NAH.flach.x, -dx * s).addScaledVector(NAH.flach.y, dy * s);
  blattGrenze();
}
/* Der Punkt unter dem Finger bleibt beim Heranholen, wo er ist */
function nahZoom(r, x, y) {
  r = klemm(r, NAH.min, NAH.max);
  if (NAH.flach) {
    const s = jePunkt() * (1 - r / NAH.r),
      unten = freiHoehe() < 1 ? ($('bot') ? $('bot').offsetHeight + 12 : 150) - 70 : 0;
    NAH.m.addScaledVector(NAH.flach.x, (x - innerWidth / 2) * s).addScaledVector(NAH.flach.y, -(y - (innerHeight - unten) / 2) * s);
    NAH.r = r;
    return blattGrenze();
  }
  NAH.r = r;
}
function nahWeg(done) {
  mode = 'raum';
  const p = B(STEH.x, STEH.y, boden(STEH.x, STEH.y) + AUGE),
    q = lookQ(p, NAH.m);
  fly(p, q, 0.8, () => {
    blickLesen();
    done && done();
  });
}
/* ---- Zoom im Raum: der Bildwinkel wird enger ---- */
function zoomAus() {
  fov = 60;
}
/* ---- Eingabe ---- */
const TREFF = []; // {id, m: Mesh, wann: () => bool, pri}
const HITM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function treffer(id, eltern, b, o = {}) {
  const s = b.getSize(V(0, 0, 0)),
    m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(s.x, o.min || 0.02), Math.max(s.y, o.min || 0.02), Math.max(s.z, o.min || 0.02)), HITM);
  m.position.copy(b.getCenter(V(0, 0, 0)));
  m.visible = false;
  eltern.add(m);
  const t = Object.assign({ id, m, wann: () => true, pri: 0 }, o);
  m.userData.t = t;
  TREFF.push(t);
  return t;
}
function strahl(x, y) {
  RC.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), CAM);
  return RC;
}
function was(x, y) {
  const T = TREFF.filter(t => t.wann());
  T.forEach(t => t.m.updateWorldMatrix(true, false));
  let best = null;
  const pr = (px, py, straf) => {
    strahl(px, py);
    for (const h of RC.intersectObjects(T.map(t => t.m), false)) {
      const t = h.object.userData.t,
        w = h.distance + straf - t.pri;
      if (!best || w < best.w) best = { w, t, h };
    }
  };
  pr(x, y, 0);
  if (!best || best.straf) for (let i = 0; i < 8; i++) pr(x + 20 * Math.cos((i * PI) / 4), y + 20 * Math.sin((i * PI) / 4), 1.5);
  return best && best.t.id;
}
const FI = new Map();
let zug = null,
  kneif = null;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
  FI.set(e.pointerId, [e.clientX, e.clientY]);
  if (FI.size === 1) zug = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, weit: 0 };
  if (FI.size === 2 && mode !== 'pult') {
    const [a, b] = [...FI.values()];
    kneif = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), r: NAH.r, f: fov, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    zug && (zug.weit = 99);
  }
  if (window.fingerRunter) fingerRunter(e);
});
cv.addEventListener('pointermove', e => {
  if (!FI.has(e.pointerId)) return;
  FI.set(e.pointerId, [e.clientX, e.clientY]);
  if (FI.size === 2 && kneif) {
    const [a, b] = [...FI.values()],
      k = Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(20, kneif.d);
    if (mode === 'nah') {
      const x = (a[0] + b[0]) / 2,
        y = (a[1] + b[1]) / 2;
      if (NAH.flach) schiebe(x - kneif.x, y - kneif.y);
      kneif.x = x;
      kneif.y = y;
      nahZoom(kneif.r / k, x, y);
    } else if (mode === 'raum' && !GANG.an) fov = klemm(kneif.f / k, 16, 66);
    return;
  }
  if (!zug || (mode === 'pult' && e.pointerId !== zug.id)) return;
  const dx = e.clientX - zug.x,
    dy = e.clientY - zug.y;
  zug.weit = Math.max(zug.weit, Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0));
  zug.x = e.clientX;
  zug.y = e.clientY;
  if (window.fingerZug && fingerZug(e, dx, dy)) return;
  if (busy || GANG.an || zug.weit < 5) return;
  if (mode === 'nah' && NAH.flach && NAH.r < NAH.r0 * 0.9) schiebe(dx, dy);
  else if (mode === 'nah') {
    NAH.y -= dx * 0.0075;
    NAH.p = klemm(NAH.p + dy * 0.006, -0.55, 1.35);
  } else {
    const k = (fov / 60) * 0.0032 * (innerWidth < 600 ? 1.5 : 1);
    yaw += dx * k;
    pitch = klemm(pitch + dy * k, -1.2, 1.1);
    camQ = Q(pitch, yaw);
  }
});
let tippT = { t: 0, x: 0, y: 0 };
const hoch = e => {
  const z = zug,
    da = FI.delete(e.pointerId);
  if (FI.size < 2) kneif = null;
  if (window.fingerHoch) fingerHoch(e);
  if (mode === 'pult' && FI.size) {
    /* Beim Dirigieren liegen oft mehrere Hände auf dem Bild: Der verbliebene Finger übernimmt */
    const [id, q] = [...FI][0];
    zug = { id, x: q[0], y: q[1], x0: q[0], y0: q[1], t: e.timeStamp, weit: 99 };
    return;
  }
  if (FI.size || !da || !z) return;
  zug = null;
  if (z.weit > 9 || e.type === 'pointercancel') return;
  const doppel = e.timeStamp - tippT.t < 320 && Math.hypot(e.clientX - tippT.x, e.clientY - tippT.y) < 36;
  tippT = { t: doppel ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
  if (doppel && mode === 'nah') {
    const r = NAH.r > NAH.r0 * 0.7 ? NAH.r0 * 0.45 : NAH.r0,
      r1 = NAH.r;
    return tw(0.35, k => nahZoom(misch(r1, r, ease(k)), e.clientX, e.clientY));
  }
  tipp(e.clientX, e.clientY);
};
cv.addEventListener('pointerup', hoch);
cv.addEventListener('pointercancel', hoch);
cv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const k = Math.exp(e.deltaY * 0.0012);
    if (mode === 'nah') nahZoom(NAH.r * k, e.clientX, e.clientY);
    else if (mode === 'raum') fov = klemm(fov * k, 16, 66);
  },
  { passive: false }
);
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
/* Tipp auf den Boden: dorthin gehen */
function bodenTipp(x, y) {
  strahl(x, y);
  const o = zuB(RC.ray.origin),
    d = zuB(RC.ray.direction);
  if (d.z > -0.03) return false;
  for (const h of [0.6, 0.4, 0.2, 0]) {
    const t = (h - o.z) / d.z,
      a = o.x + d.x * t,
      b = o.y + d.y * t;
    if (t > 0 && Math.abs(boden(a, b) - h) < 0.01 && b > -1.75 && b < 7.2 && Math.abs(a) < 6.2) {
      gehe(a, b, null);
      return true;
    }
  }
  return false;
}
function kameraTakt(dt) {
  for (let i = TW.length - 1; i >= 0; i--) {
    const t = TW[i];
    t.t += dt;
    t.f(Math.min(1, t.t / t.d));
    if (t.t >= t.d) {
      TW.splice(i, 1);
      t.done && t.done();
    }
  }
  if (GANG.an) gangTakt(dt);
  if (mode === 'nah' && !busy) {
    const l = nahLage();
    camP.copy(l.p);
    camQ.copy(l.q);
  }
  CAM.position.copy(camP);
  CAM.quaternion.copy(camQ);
  const hochkant = innerWidth < innerHeight,
    f = mode === 'raum' ? fov * (hochkant ? 1.28 : 1) : mode === 'pult' ? (hochkant ? 78 : 70) : 60;
  if (Math.abs(CAM.fov - f) > 0.01) {
    CAM.fov += (f - CAM.fov) * (1 - Math.exp(-dt * 9));
    CAM.updateProjectionMatrix();
  }
}

/* ---------- Ton ---------- */
let AC = null,
  AUS = null,
  stumm = 0;
const PUF = {},
  LADEN = {},
  NOTEN = {};
const REG = [['streicher_l', 'streicher_r'], ['holz'], ['blech'], ['schlag']],
  REGORT = { streicher_l: [-2.05, 1.7, 1.15], streicher_r: [2.8, 1.75, 1.0], holz: [0, 3.2, 1.2], blech: [0, 4.6, 1.5], schlag: [0.3, 6.0, 1.6] },
  SPIELER = { streicher_l: ['violine'], streicher_r: ['cello', 'kontrabass'], holz: ['querfloete', 'oboe', 'klarinette', 'fagott'], blech: ['horn', 'trompete', 'posaune'], schlag: ['pauke', 'triangel'] };
const TEIL_S = (24 * 60) / 92, // ein Abschnitt: acht Takte zu drei Halben
  VIERTEL = 60 / 92 / 2;
function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    AUS = AC.createGain();
    AUS.gain.value = stumm ? 0 : 0.9;
    const k = AC.createDynamicsCompressor();
    k.threshold.value = -9;
    k.ratio.value = 4;
    AUS.connect(k);
    k.connect(AC.destination);
  }
  if (AC.state !== 'running')
    try {
      const p = AC.resume();
      p && p.catch && p.catch(() => {});
    } catch (e) {}
  return AC;
}
try {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
} catch (e) {}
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
function tonLaden(n) {
  return (LADEN[n] =
    LADEN[n] ||
    datei('a_' + n + '.mp3')
      .then(a => new Promise((ok, no) => audio().decodeAudioData(a, ok, no)))
      .then(b => (PUF[n] = b))
      .catch(() => (LADEN[n] = null)));
}
const klangOrt = p => {
  const n = AC.createPanner();
  n.panningModel = 'HRTF';
  n.distanceModel = 'inverse';
  n.refDistance = 2.2;
  n.rolloffFactor = 0.55;
  ortSetzen(n, p);
  return n;
};
function ortSetzen(n, p) {
  if (n.positionX) {
    n.positionX.value = p.x;
    n.positionY.value = p.y;
    n.positionZ.value = p.z;
  } else n.setPosition(p.x, p.y, p.z);
}
function ohren() {
  if (!AC) return;
  const l = AC.listener,
    f = V(0, 0, -1).applyQuaternion(camQ),
    u = V(0, 1, 0).applyQuaternion(camQ);
  if (l.positionX) {
    const t = AC.currentTime,
      s = (a, v) => a.setTargetAtTime(v, t, 0.04);
    s(l.positionX, camP.x);
    s(l.positionY, camP.y);
    s(l.positionZ, camP.z);
    s(l.forwardX, f.x);
    s(l.forwardY, f.y);
    s(l.forwardZ, f.z);
    s(l.upX, u.x);
    s(l.upY, u.y);
    s(l.upZ, u.z);
  } else {
    l.setPosition(camP.x, camP.y, camP.z);
    l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
  }
}
/* einen Klang spielen. o: {laut, ort, wann, ab, dauer, rate, ziel} -> {stopp(), t0, g, s} */
const LAUFT = new Set();
function spiele(n, o = {}) {
  audio();
  const h = { tot: 0, da: null };
  h.stopp = (weich = 0.12) => {
    if (h.tot) return;
    h.tot = 1;
    LAUFT.delete(h);
    if (h.g) {
      const t = AC.currentTime;
      h.g.gain.cancelScheduledValues(t);
      h.g.gain.setTargetAtTime(0, t, weich / 3);
      try {
        h.s.stop(t + weich * 2);
      } catch (e) {}
    }
  };
  LAUFT.add(h);
  h.da = Promise.resolve(PUF[n] || tonLaden(n)).then(b => {
    if (!b || h.tot) return h;
    const s = AC.createBufferSource(),
      g = AC.createGain(),
      t = o.t0 != null ? o.t0 : AC.currentTime + (o.wann || 0.03);
    s.buffer = b;
    if (o.rate) s.playbackRate.value = o.rate;
    g.gain.value = o.laut == null ? 1 : o.laut;
    s.connect(g);
    if (o.ort) {
      const p = klangOrt(o.ort);
      g.connect(p);
      p.connect(o.ziel || AUS);
      h.p = p;
    } else g.connect(o.ziel || AUS);
    if (o.dauer) {
      g.gain.setValueAtTime(g.gain.value, t + o.dauer - 0.35);
      g.gain.linearRampToValueAtTime(0, t + o.dauer);
      s.start(t, o.ab || 0, o.dauer + 0.05);
    } else s.start(t, o.ab || 0);
    h.s = s;
    h.g = g;
    h.t0 = t - (o.ab || 0);
    s.onended = () => {
      LAUFT.delete(h);
      h.tot = 1;
      o.ende && o.ende();
    };
    return h;
  });
  return h;
}
const g_ = (n, o) => spiele('g_' + n, o);
/* Schritte: mehrere Fassungen liegen in einer Datei */
let schrittNr = 0;
function schritt(podest) {
  const n = (schrittNr = (schrittNr + 1 + ((Math.random() * 3) | 0)) % 6);
  g_('gang', { ab: n * 0.55, dauer: 0.5, laut: 0.26 * (0.8 + 0.4 * Math.random()), rate: podest ? 0.93 : 1 });
}
const instrOrt = n => {
  const o = ORCH[n];
  o.g.updateMatrixWorld(true);
  return o.mitte.clone().applyMatrix4(o.g.matrixWorld);
};
let SOLO = null;
function soloStopp() {
  if (SOLO) {
    SOLO.h.stopp();
    still(SOLO.n);
    SOLO = null;
  }
}
/* Erkennungsphrase eines Instruments von seinem Platz aus */
function solo(n, fertig) {
  soloStopp();
  const m = (SOLO = { n, h: null });
  m.h = spiele('solo_' + n, {
    ort: instrOrt(n),
    laut: 1.15,
    ende: () => {
      if (SOLO === m) SOLO = null;
      still(n);
      fertig && fertig();
      ui();
    }
  });
  m.h.da.then(h => h && h.t0 != null && !h.tot && spielt(n, NOTEN['solo_' + n], h.t0, 60 / 84 / 2, () => AC.currentTime));
  ui();
}
/* Abschnitt mit ausgewählten Familien; liefert Regler je Familie */
function abschnitt(ab, fam, t0, o = {}) {
  const r = { fam: {}, h: [], stopp: w => r.h.forEach(h => h.stopp(w)) };
  for (let f = 0; f < 4; f++) {
    if (!fam[f]) continue;
    const g = AC.createGain(),
      lp = AC.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = o.filter || 16000;
    g.gain.value = o.zu ? 0 : 1;
    g.connect(lp);
    lp.connect(o.ziel || AUS);
    r.fam[f] = { g, lp, an: !o.zu };
    REG[f].forEach(n => r.h.push(spiele(`reg_${n}_${ab}`, { ort: B(...REGORT[n]), ziel: g, t0, dauer: o.dauer, laut: n === 'schlag' ? 0.85 : 1 })));
    if (!o.stillstand) REG[f].forEach(n => SPIELER[n].forEach(i => spielt(i, o.dauer ? NOTEN[ab][i].filter(q => q[0] * VIERTEL < o.dauer - 0.3) : NOTEN[ab][i], t0, VIERTEL, () => AC.currentTime)));
  }
  return r;
}
const regLaden = (T = ['A', 'B', 'C']) => Promise.all(REG.flat().flatMap(n => T.map(t => tonLaden(`reg_${n}_${t}`))));

/* ---------- Gemalte Flächen: Notenblatt, Drehscheibe, Schein, Zeichen der Familien ---------- */
const BLD = {};
/* Familienzeichen in einem Feld von 100 x 100 */
const ZEICHEN = [
  'M50 8c-3 0-5 2-5 5s2 4 2 6v22c-9 1-16 6-16 14 0 5 3 8 3 12 0 4-7 7-7 15 0 8 10 12 23 12s23-4 23-12c0-8-7-11-7-15 0-4 3-7 3-12 0-8-7-13-16-14V19c0-2 2-3 2-6s-2-5-5-5zM40 62l3 0-2 14-3 0zM57 62l3 0 2 14-3 0z',
  'M80 8l12 12-66 66-12-12zM10 78l12 12-7 5-10-10zM56 26l5 5-4 4-5-5zM45 37l5 5-4 4-5-5zM34 48l5 5-4 4-5-5z',
  'M94 22v56c-10-14-22-20-36-21v13c0 4-4 7-8 7s-8-3-8-7v-3c0 4-4 7-8 7s-8-3-8-7v-10H6v-14h20V33c0-4 4-7 8-7s8 3 8 7v0c0-4 4-7 8-7s8 3 8 7v10c14-1 26-7 36-21z',
  'M50 34c24 0 40 6 40 13v26c0 9-18 15-40 15S10 82 10 73V47c0-7 16-13 40-13zm0 6c-19 0-31 4-31 7s12 7 31 7 31-4 31-7-12-7-31-7zM14 6l30 24-4 4L10 10zM86 6L56 30l4 4 30-24z'
];
const zeichen = (f, cls = '') => `<svg class="zf ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="${ZEICHEN[f]}"/></svg>`;
function bilderBauen() {
  BLD.programm = leinwand(420, 650, umschlagMalen);
  BLD.programm.flipY = true;
  BLD.programm.needsUpdate = true;
  /* Drehscheibe: vier Familienzeichen, jedes steht aufrecht, wenn es oben ist */
  BLD.scheibe = leinwand(512, 512, (g, w) => {
    g.fillStyle = '#e8dfc6';
    g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2);
    g.strokeStyle = 'rgba(60,44,24,.5)';
    g.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      g.save();
      g.rotate((i * PI) / 20);
      g.beginPath();
      g.moveTo(0, -246);
      g.lineTo(0, i % 10 ? -234 : -222);
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * PI) / 2);
      g.translate(-62, -222);
      g.scale(1.24, 1.24);
      g.fillStyle = ['#8a3f17', '#23603a', '#8a6510', '#8a2a26'][i];
      g.fill(new Path2D(ZEICHEN[i]), 'evenodd');
      g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
  BLD.scheibe.flipY = true; // die Bildpunkte der Scheibe zählen von unten
  BLD.scheibe.needsUpdate = true;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.9)');
  r.addColorStop(0.35, 'rgba(255,255,255,.28)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  BLD.schein = new THREE.CanvasTexture(c);
}
/* ---------- Kleinigkeiten im Saal: Lampen, Schilder, Vorhang, Partitur ---------- */
const VOR = { m: null, k: 0, u: null };
function beiwerk() {
  /* Deckenlampen über der Bühne und im Saal, Wandleuchten */
  const sch = (x, y, z, r, g) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), leuchtstoff([1, 0.88, 0.7], 0));
    m.position.set(x, y, z);
    m.rotation.x = PI;
    WELT.add(m);
    LEUCHT.push({ m, g });
  };
  for (const [y, z] of [[0.3, 5.86], [2.75, 5.76], [5.25, 5.51]]) for (const x of [-3.9, -1.95, 0, 1.95, 3.9]) sch(x, y, z, 0.14, 0);
  for (const x of [-6.2, -2.1, 2.1, 6.2]) for (const y of [-12.4, -9.4, -6.6, -3.9]) sch(x, y, 7.26, 0.2, 1);
  for (const s of [-1, 1])
    for (const y of [-12.7, -9.7, -6.7, -3.75]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 12), leuchtstoff([1, 0.82, 0.55], 0));
      m.position.set(s * 8.92, y, 2.95);
      WELT.add(m);
      LEUCHT.push({ m, g: 1, k: 3 });
    }
  /* Lichthof um das Geisterlicht */
  const q = INFO.orte.geist;
  HOF.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: BLD.schein, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, color: '#ffc27a', toneMapped: false }));
  HOF.s.position.set(q[0], q[1], 1.64);
  HOF.s.scale.setScalar(1.25);
  HOF.s.raycast = () => {};
  WELT.add(HOF.s);
  /* Schilder über den Türen: gehen bei Stromausfall nicht aus */
  const bild = leinwand(256, 110, (g, w, h) => {
    g.fillStyle = '#0c7a45';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2fff6';
    g.fillRect(24, 18, 44, 76);
    g.fillStyle = '#0c7a45';
    g.fillRect(31, 25, 30, 69);
    g.fillStyle = '#f2fff6';
    g.beginPath();
    g.moveTo(98, 46);
    g.lineTo(178, 46);
    g.lineTo(178, 24);
    g.lineTo(232, 56);
    g.lineTo(178, 88);
    g.lineTo(178, 66);
    g.lineTo(98, 66);
    g.fill();
  });
  bild.flipY = true;
  for (const [x, y, z, r, b] of [[-6.4, -14.06, 1.75, 0, 0.44], [6.4, -14.06, 1.75, 0, 0.44], [-5.62, 7.44, 2.55, PI, 0.38], [5.62, 7.44, 2.55, PI, 0.38]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b, b * 0.43), leuchtstoff([1, 1, 1], 0.9));
    m.material.uniforms.bild.value = bild;
    m.rotation.set(PI / 2, r ? 0 : PI, 0);
    m.position.set(x, y, z);
    WELT.add(m);
    LEUCHT.push({ m, g: 8, k: 0.35, fest: 0.5 });
  }
  /* Vorhang: zwei Hälften mit Falten, von der Bühne aus gesehen */
  const g = new THREE.PlaneGeometry(1, 1, 220, 1);
  VOR.u = { k: { value: 0 }, C: U.C, belicht: U.belicht, zeit: U.zeit };
  const m = new THREE.ShaderMaterial({
    uniforms: VOR.u,
    side: THREE.DoubleSide,
    vertexShader: `uniform float k, zeit; varying float f; varying vec2 u; attribute float s;
    void main(){ u = uv; float x = uv.x; float weit = mix(.55, 7.35, k); float falten = 26.; float ph = x*falten*6.2832; float t = mix(.16, .085, k)*(.85 + .15*sin(x*41.)); float saum = .02*sin(x*19. + zeit*1.3)*k;
      vec3 p = vec3(s*(7.35 - weit*x), -2.32 + t*sin(ph) + saum*(1. - uv.y), -.02 + uv.y*6.7); f = cos(ph)*sign(1.); 
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 C[9]; uniform float belicht; varying float f; varying vec2 u; void main(){ float h = .5 + .5*f; vec3 l = C[0]*(.05 + .55*u.y*u.y) + C[1]*.10 + C[2]*.10 + C[3]*.16*smoothstep(.9, .1, u.y) + C[8]*.01; vec3 a = vec3(.30, .012, .018)*(.30 + .95*h*h); gl_FragColor = vec4(a*l*1.5*belicht, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  });
  VOR.m = new THREE.Group();
  for (const s of [-1, 1]) {
    const q = g.clone();
    q.setAttribute('s', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(s), 1));
    const o = new THREE.Mesh(q, m);
    o.frustumCulled = false;
    VOR.m.add(o);
  }
  WELT.add(VOR.m);
}
const LEUCHT = [],
  HOF = { s: null };
function beiwerkTakt() {
  LEUCHT.forEach(l => (l.m.material.uniforms.k.value = (l.fest || 0.02) + (l.k || 7) * STUFE[l.g]));
  VOR.u.k.value = VOR.k;
  HOF.s.material.opacity = 0.62 * Math.min(1, STUFE[3] / 3);
}

/* ---------- Texte und Spielwerte ---------- */
const PN = ['Rot', 'Blau', 'Gelb', 'Grün'],
  PCOL = ['#d9573f', '#4a9bd8', '#e3b13c', '#6fb35f'];
/* vier Namen zur Wahl, der richtige steht vorn und wird beim Zeigen gemischt */
const WAHL = {
  violine: ['Violine', 'Cello', 'Kontrabass', 'Gitarre'],
  cello: ['Cello', 'Violine', 'Kontrabass', 'Gitarre'],
  kontrabass: ['Kontrabass', 'Cello', 'Violine', 'Tuba'],
  querfloete: ['Querflöte', 'Blockflöte', 'Klarinette', 'Oboe'],
  oboe: ['Oboe', 'Klarinette', 'Fagott', 'Querflöte'],
  klarinette: ['Klarinette', 'Oboe', 'Saxofon', 'Fagott'],
  fagott: ['Fagott', 'Oboe', 'Posaune', 'Klarinette'],
  horn: ['Horn', 'Trompete', 'Tuba', 'Posaune'],
  trompete: ['Trompete', 'Posaune', 'Horn', 'Saxofon'],
  posaune: ['Posaune', 'Trompete', 'Horn', 'Fagott'],
  pauke: ['Pauken', 'Große Trommel', 'Becken', 'Xylofon'],
  triangel: ['Triangel', 'Becken', 'Glockenspiel', 'Gong']
};
/* falsch geraten: worauf man achten kann */
const ACHTE = {
  violine: 'Dieses Instrument liegt beim Spielen auf der Schulter.',
  cello: 'Es steht beim Spielen zwischen den Knien.',
  kontrabass: 'Es ist so groß wie ein Erwachsener und klingt sehr tief.',
  querfloete: 'Es wird quer vor den Mund gehalten.',
  oboe: 'Ganz oben steckt ein schmales, doppeltes Rohrblatt.',
  klarinette: 'Oben sitzt ein breites schwarzes Mundstück mit einem Rohrblatt.',
  fagott: 'Ein dünnes, gebogenes Metallrohr führt vom langen Holzrohr zum Mund.',
  horn: 'Das Rohr ist im Kreis gewickelt.',
  trompete: 'Drei Ventile zeigen nach oben, der Trichter zeigt nach vorn.',
  posaune: 'Ein Teil des Rohrs lässt sich weit ausziehen.',
  pauke: 'Ein großer Kessel aus Metall, darüber ein Fell und unten ein Pedal.',
  triangel: 'Zählt die Ecken.'
};
/* richtig: ein Satz zum Merken */
const MERK = {
  violine: 'Die Violine heißt auch Geige. Sie ist das kleinste Streichinstrument.',
  cello: 'Das Cello steht auf einem Stachel. Man spielt es im Sitzen.',
  kontrabass: 'Der Kontrabass ist das größte und tiefste Streichinstrument.',
  querfloete: 'Die Querflöte ist aus Metall und zählt trotzdem zu den Holzbläsern. Früher baute man sie aus Holz.',
  oboe: 'Die Oboe hat ein doppeltes Rohrblatt.',
  klarinette: 'Die Klarinette hat ein einfaches Rohrblatt.',
  fagott: 'Das Fagott ist ein langes Rohr mit einem Knick am unteren Ende. Es spielt die tiefen Töne der Holzbläser.',
  horn: 'Das Rohr des Horns ist fast vier Meter lang. Die rechte Hand steckt im Trichter.',
  trompete: 'Die Trompete ist das höchste Blechblasinstrument. Ihre drei Ventile machen das Rohr länger.',
  posaune: 'Die Posaune hat einen Zug. Er macht das Rohr länger und den Ton tiefer.',
  pauke: 'Pauken sind Trommeln mit festen Tonhöhen. Mit dem Pedal stimmt man sie um.',
  triangel: 'Die Triangel ist ein gebogener Stab aus Stahl. Eine Ecke bleibt offen.'
};
/* Vertauschte Plätze am Anfang: Instrument -> Platz */
const TAUSCH0 = { querfloete: 'trompete', trompete: 'violine', violine: 'triangel', triangel: 'querfloete', fagott: 'horn', horn: 'fagott' };
/* Vier Dinge, die verschwinden */
const DINGE = {
  bogen: { n: 'Bogen', a: 'den', zu: 'violine', wo: 'im Koffer rechts vorn', blick: [0.2, -0.75, 0.9], b: 0.86, h: 0.42 },
  mundstueck: { n: 'Mundstück', a: 'das', zu: 'trompete', wo: 'im Koffer links hinten', blick: [0.15, -0.8, 0.9], b: 0.3, h: 0.22 },
  blatt: { n: 'Rohrblatt', a: 'das', zu: 'klarinette', wo: 'auf dem Dirigentenpult', blick: [0, -0.7, 1.0], b: 0.36, h: 0.24 },
  schlaegel: { n: 'Schlägel', a: 'die', zu: 'pauke', wo: 'auf einem Sitz in der ersten Reihe', blick: [0, 0.75, 0.95], b: 0.6, h: 0.4 }
};
const OHNE = {
  violine: 'Ohne Bogen kann man die Saiten nur zupfen. Wo ist der Bogen?',
  trompete: 'Es kommt nur Luft. Vorn fehlt das Mundstück.',
  klarinette: 'Es kommt nur Luft. Am Mundstück fehlt das Rohrblatt.',
  pauke: 'Die Pauken schweigen. Womit soll man sie schlagen?'
};
/* passt nicht: warum */
const PASSTNICHT = {
  bogen: n => (INFO.familie[n] === 0 ? `${DER1(n)} hat seinen eigenen Bogen noch. Dieser hier ist kleiner und leichter.` : `${DER1(n)} hat keine Saiten.`),
  mundstueck: n => (INFO.familie[n] === 2 ? `${DER1(n)} hat noch ein Mundstück. Dieses hier ist ${n === 'posaune' ? 'zu klein' : 'zu groß'}.` : INFO.familie[n] === 1 ? `${DER1(n)} ist ein Holzblasinstrument und braucht kein Mundstück aus Metall.` : `In ${DEN1(n)} bläst niemand hinein.`),
  blatt: n => (n === 'querfloete' ? 'Die Querflöte braucht kein Rohrblatt. Bei ihr trifft die Luft auf eine Kante.' : n === 'oboe' || n === 'fagott' ? `${DER1(n)} hat ein doppeltes Rohrblatt, und das steckt noch. Dieses hier ist einfach.` : INFO.familie[n] === 2 ? `Bei ${DEM1(n)} schwingen die Lippen. Ein Rohrblatt braucht man nicht.` : `In ${DEN1(n)} bläst niemand hinein.`),
  schlaegel: n => (n === 'triangel' ? 'Die Triangel hat ihren eigenen Stab aus Metall. Diese Schlägel sind weich und dick.' : `${DER1(n)} wird nicht geschlagen.`)
};
const gross1 = s => s[0].toUpperCase() + s.slice(1),
  DER1 = n => gross1(DER[n]) + ' ' + NAME[n],
  DEN1 = n => ({ die: 'die', das: 'das', der: 'den' }[DER[n]]) + ' ' + NAME[n],
  DEM1 = n => (n === 'pauke' ? 'den Pauken' : { die: 'der', das: 'dem', der: 'dem' }[DER[n]] + ' ' + NAME[n]);
/* Zeitlupe: was schwingt zuerst? */
const SCHWINGT = ['die Saite', 'das Rohrblatt', 'die Lippen', 'das Fell', 'die Luft an der Kante', 'der Metallstab'];
const LUPE = {
  bogen: { i: 'violine', r: 0, w: [0, 1, 4, 3], t: 'Der Bogen zieht die Saite ein Stück mit, dann rutscht sie zurück. Bei der tiefsten Saite passiert das fast 200-mal in jeder Sekunde.', f: 'Schaut genau hin: Was bewegt sich hin und her, wenn der Bogen darüberstreicht?' },
  blatt: { i: 'klarinette', r: 1, w: [1, 2, 0, 4], t: 'Das dünne Blatt schwingt auf und zu. So kommt die Luft in kleinen Stößen ins Rohr, und die Luft im Rohr schwingt mit.', f: 'Schaut genau hin: Was öffnet und schließt den Spalt am Mundstück?' },
  mundstueck: { i: 'trompete', r: 2, w: [2, 1, 5, 4], t: 'Die Lippen öffnen und schließen sich im Mundstück. Das Mundstück selbst bleibt still, das Metall auch.', f: 'Das Mundstück bewegt sich nicht. Was flattert davor?' },
  schlaegel: { i: 'pauke', r: 3, w: [3, 0, 5, 2], t: 'Das Fell schwingt auf und ab und stößt die Luft an. Je straffer das Pedal es spannt, desto höher der Ton.', f: 'Schaut genau hin: Was wölbt sich nach dem Schlag auf und ab?' }
};
/* Noten auf den Pulten: Name der Stimme und ein Satz dazu */
const STIMME = {
  violine: ['Violine I', 'Die ersten Geigen spielen die Melodie.'],
  leer0: ['Violine I', 'Die ersten Geigen spielen die Melodie. Auf diesem Platz fehlt heute jemand.'],
  leer1: ['Violine II', 'Die zweiten Geigen spielen eine eigene Stimme unter der Melodie. Auf diesem Platz fehlt heute jemand.'],
  leer2: ['Viola', 'Viola heißt auf Deutsch Bratsche. Sie ist etwas größer als die Violine und hat einen eigenen Notenschlüssel.'],
  cello: ['Violoncello', 'So heißt das Cello mit vollem Namen. Es spielt die tiefste Stimme.'],
  kontrabass: ['Kontrabass', 'Der Kontrabass klingt eine Oktave tiefer, als es hier steht.'],
  querfloete: ['Querflöte', 'Die Querflöte spielt die Melodie eine Oktave höher als die Violine.'],
  oboe: ['Oboe', 'Die Oboe beginnt jedes A mit der Melodie. Danach spielt sie eine tiefere Stimme.'],
  klarinette: ['Klarinette in B', 'Die Klarinette klingt einen Ganzton tiefer, als es hier steht.'],
  fagott: ['Fagott', 'Vorn steht ein Bassschlüssel. Er gehört zu tiefen Stimmen.'],
  horn: ['Horn in F', 'Das Horn klingt eine Quinte tiefer, als es hier steht.'],
  trompete: ['Trompete in B', 'Die Trompete spielt die Melodie. Sie klingt einen Ganzton tiefer, als es hier steht.'],
  posaune: ['Posaune', 'Die Posaune liest im Bassschlüssel und spielt die tiefste Stimme mit.'],
  pauke: ['Pauken', 'Drei Striche am Notenhals bedeuten einen Wirbel.'],
  triangel: ['Triangel', 'Die Triangel hat keine bestimmte Tonhöhe. Darum reicht eine einzige Linie.']
};
const LAUT = ['leise', 'mittellaut', 'laut'],
  LAUTZ = ['p', 'mf', 'f'],
  TEILN = ['A', 'B', 'A', 'C', 'A'];
const HILFE = {
  sitz: () => {
    const f = ALLE.filter(n => S.sitz[n] !== n),
      o = ALLE.filter(n => !S.name[n]);
    return [
      'Tippt ein Instrument an und bestimmt seinen Namen. Im Programmheft steht auf Seite 3 der Sitzplan.',
      'Vergleicht Platz für Platz: Welches Instrument schwebt dort, welches gehört dorthin? Auch die Noten auf den Pulten verraten es. Geht dafür hinter die Pulte und tippt auf ein Notenblatt.',
      f.length ? 'Falsch sitzen noch: ' + f.map(n => NAME[n]).join(', ') + '.' : 'Alle sitzen richtig.' + (o.length ? ' Ohne Namen sind noch ' + o.length + ' Instrumente.' : '')
    ];
  },
  stimmen: () => ['Hört euch den Stimmton an und vergleicht ihn mit den Instrumenten.', 'Es ist ein Holzblasinstrument mit einem doppelten Rohrblatt.', 'Die Oboe gibt den Ton an. Sie sitzt in der Mitte der Holzbläser.'],
  fehlt: () => {
    const L = Object.keys(DINGE).filter(d => !S.da[d]);
    return ['Schaut in die beiden Koffer, auf das Dirigentenpult und in den Saal. Kleine Lichtpunkte zeigen, wo etwas liegt.', L.length ? 'Es fehlen noch: ' + L.map(d => `${DINGE[d].n} (${DINGE[d].wo})`).join(', ') + '.' : 'Alle Teile sind gefunden.', S.hand.length ? S.hand.map(d => `${{ bogen: 'Der Bogen gehört', mundstueck: 'Das Mundstück gehört', blatt: 'Das Rohrblatt gehört', schlaegel: 'Die Schlägel gehören' }[d]} zu ${DEM1(DINGE[d].zu)}.`).join(' ') : 'Tippt ein gefundenes Teil an und nehmt es mit. Dann geht ihr zum passenden Instrument.'];
  },
  dunkel: () => ['Hört auf die Richtung: Streicher links und rechts vorn, Holzbläser in der Mitte, Blechbläser dahinter, Schlagwerk ganz hinten.', 'Streicher klingen weich und lang, Blechbläser hell und kräftig. Das Schlagwerk hat keine Melodie. Der Tresor steht vorn links.', 'Die Reihenfolge ist: ' + (S.code || []).map(f => FAM[f]).join(', ') + '.'],
  plan: () => ['Tippt in jeder Spalte an, welche Familien spielen sollen, und wählt die Lautstärke.', 'Das Schlagwerk hat keine Melodie. In jedem Teil muss mindestens eine andere Familie dabei sein.', 'A kommt dreimal vor. Wählt für die ersten beiden A verschiedene Familien, zum Beispiel erst nur die Streicher, dann nur die Blechbläser.'],
  konzert: () => ['Eine Familie spielt erst, wenn ihr den Einsatz gebt. Tippt auf ihr Zeichen, sobald es leuchtet.', 'Zieht den Finger nach oben, dann wird es lauter, nach unten leiser. Der Strich zeigt, was ihr geplant habt.'],
  applaus: () => ['Hinter euch sitzt das Publikum. Dreht euch um und verbeugt euch.'],
  frei: () => ['Das Konzert ist vorbei. Ihr könnt noch einmal dirigieren oder euch auf der Bühne umsehen.', 'Geht hinter die Pulte und tippt auf ein Notenblatt, dann könnt ihr die Stimme lesen. Auf dem Dirigentenpult liegt die Partitur mit allen Stimmen.']
};
const AUFTRAG = {
  sitz: 'Bringt das Orchester in Ordnung: Wer sitzt auf dem falschen Platz?',
  stimmen: 'Ein Instrument gibt den Ton zum Einstimmen vor. Welches?',
  fehlt: 'Vier Instrumente schweigen. Sucht, was ihnen fehlt.',
  dunkel: 'Hört, in welcher Reihenfolge die Familien spielen, und stellt damit den Tresor ein.',
  plan: 'Geht ans Dirigentenpult und plant eure Aufführung.',
  konzert: 'Alles ist bereit. Am Dirigentenpult beginnt das Konzert.',
  applaus: 'Applaus! Dreht euch zum Publikum um.',
  frei: 'Das Konzert ist vorbei. Seht euch gern noch auf der Bühne um.'
};
const FRAGEN = [
  'Welches Instrument habt ihr zuerst am Klang erkannt, welches zuerst am Aussehen?',
  'Warum gehört die Querflöte zu den Holzbläsern, obwohl sie aus Metall ist?',
  'Das Thema A klang bei euch dreimal anders. Welche Fassung gefiel euch am besten, und warum?',
  'Was macht eine Person, die dirigiert, während der Aufführung? Nennt zwei Dinge.'
];
const LEHR = () => `<h2>Für die Lehrkraft</h2><p><b>Prototyp.</b> Mit KI (Claude) erstellt, technisch geprüft, noch nicht mit Klassen erprobt.</p>
<h3>Worum es geht</h3><p>Klasse 5/6, etwa 30 Minuten, zwei bis vier Lernende an einem iPad. Das Orchester ist verschwunden, die Instrumente schweben über den Stühlen, sechs davon am falschen Platz. Die Gruppe ordnet sie, ergänzt fehlende Teile, erkennt die Familien am Klang und dirigiert zum Schluss Purcells Rondeau in einer eigenen Besetzung.</p>
<h3>Lernziel</h3><p>Die Schüler:innen können zwölf Orchesterinstrumente am Aussehen und am Klang bestimmen und den vier Familien zuordnen, sodass sie eine eigene Besetzung für ein Rondeau planen und dirigieren.</p><p>Teilkompetenzen:</p><ul><li>Instrumente hörend und sehend unterscheiden und mit dem Sitzplan vergleichen</li><li>benennen, was bei Streich-, Blas- und Schlaginstrumenten zuerst schwingt</li><li>die Form A B A C A verfolgen und Teile durch Besetzung und Lautstärke voneinander abheben</li></ul>
<h3>Gruppengröße</h3><div class="row">${[2, 3, 4].map(n => `<button class="q" data-x="n" data-n="${n}" aria-pressed="${S.n === n}">${n} Personen</button>`).join('')}</div>
<details><summary><b>Zu einer Station springen</b></summary><div class="row">${[['sitz', 'Plätze'], ['stimmen', 'Einstimmen'], ['fehlt', 'Teile'], ['dunkel', 'Stromausfall'], ['plan', 'Planen'], ['konzert', 'Dirigieren'], ['applaus', 'Applaus']].map(([s, n]) => `<button class="q" data-x="sprung" data-s="${s}">${n}</button>`).join('')}</div></details>
<details><summary><b>Ablauf und Lösungen</b></summary><ol><li><b>Plätze</b>: Alle zwölf Instrumente bekommen ihren Namen. Vertauscht sind Querflöte, Trompete, Violine und Triangel im Kreis sowie Horn und Fagott. Vier Tauschzüge genügen. Ist eine Familie vollständig, gehen ihre Pultlampen an. Wer hinter die Pulte geht, kann den richtigen Platz auch an den Noten ablesen.</li><li><b>Einstimmen</b>: Die Oboe gibt das a vor.</li><li><b>Teile</b>: Bogen (Koffer rechts vorn) zur Violine, Mundstück (Koffer links hinten) zur Trompete, Rohrblatt (Dirigentenpult) zur Klarinette, Schlägel (Saal, erste Reihe) zu den Pauken. Danach zeigt eine Zeitlupe, was zuerst schwingt: Saite, Lippen, Rohrblatt, Fell.</li><li><b>Stromausfall</b>: Die Familien spielen nacheinander, die Reihenfolge ist in jeder Gruppe neu${S.code ? ', hier: ' + S.code.map(f => FAM[f]).join(', ') : ''}. Sie öffnet den Tresor vorn links. Darin liegt der Taktstock.</li><li><b>Planen</b>: In jedem Teil spielt mindestens eine Familie mit Melodie, die ersten beiden A unterscheiden sich, am Schluss spielen alle.</li><li><b>Dirigieren</b>: Jede Familie wartet auf ihren Einsatz. Die Lautstärke folgt dem Finger. Es gibt kein Scheitern, die Rückmeldung nennt Einsätze und Lautstärke.</li></ol></details>
<details><summary><b>Zum Weiterdenken im Plenum</b></summary><ol>${FRAGEN.map(f => `<li>${f}</li>`).join('')}</ol></details>
<details><summary><b>Instrumente, Musik und Quellen</b></summary><ul><li>Die Modelle sind nach Fotos und üblichen Baumaßen selbst gebaut: Violine 4/4, Cello 4/4, Kontrabass mit deutschem Bogen, Querflöte mit geschlossenen Klappen, Klarinette mit deutschem Griffsystem, Doppelhorn, B-Trompete, Tenorposaune, Pedalpauken in deutscher Aufstellung.</li><li>Die Bratsche ist nicht zu sehen, weil sie auf dem iPad kaum von der Violine zu unterscheiden wäre. Im Konzert klingt sie mit, und ihre Stimme liegt vorn rechts auf einem leeren Platz.</li><li>Auf den Pulten liegen die echten Stimmen, auf dem Dirigentenpult liegt der Anfang der Partitur. Klarinette, Trompete und Horn sind transponiert notiert.</li><li>Henry Purcell: Rondeau aus „Abdelazer“ (1695, gemeinfrei). Die Unterstimmen und die Orchesterfassung sind für dieses Spiel neu gesetzt, sie stammen nicht aus Purcells Handschrift.</li><li>Aufführung 1695 in London: Sorbonne Université, <i>18th-century cities: Abdelazer</i>; Presto Music, Suite Z. 570. Benjamin Britten, 1945: Evanston Symphony, Programmheft.</li><li>Geisterlicht: Wikipedia, <i>Ghost light (theatre)</i>; Playbill, <i>The Ghost Light</i> (2008).</li><li>Klänge: Versilian Studios, VSCO 2 Community Edition (CC0). Schritte und Papier: ElevenLabs. Alle übrigen Geräusche sind errechnet.</li></ul></details>
<div class="row"><button data-x="zu">Schließen</button><button class="q" data-x="neu">Von vorn beginnen</button></div>`;

/* ---------- Programmheft: acht Seiten zum Blättern ---------- */
const SERIF = 'Alegreya, Georgia, serif',
  HB = 420, // eine Seite in Punkten
  HH0 = 650,
  DRUCK = { nacht: '#1f2432', rot: '#8f2b24', gold: '#c08a24', papier: '#f0e6cf' };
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
/* Titelseite: leere Stühle im Halbkreis, in der Mitte das Geisterlicht */
function umschlagMalen(g, w, h) {
  papierMalen(g, w, h, '#ece1c6');
  const q = w / 420,
    x0 = 30,
    b = 360,
    y0 = 96,
    t = 352;
  g.save();
  g.scale(q, q);
  const text = (s, y, font, f, sp = 0) => {
    g.font = font;
    g.fillStyle = f;
    g.textAlign = 'center';
    if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    g.fillText(s, 210 + sp / 2, y);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  };
  text('KONZERT HEUTE ABEND', 60, `700 20px ${SERIF}`, DRUCK.nacht, 3.6);
  g.fillStyle = DRUCK.rot;
  g.fillRect(x0, 76, b, 2.4);
  g.fillRect(x0, 81, b, 0.9);
  g.save();
  g.beginPath();
  g.rect(x0, y0, b, t);
  g.clip();
  g.fillStyle = DRUCK.nacht;
  g.fillRect(x0, y0, b, t);
  /* Lichtkreise um die Lampe, wie in Linol geschnitten */
  const lx = 210,
    ly = 232;
  let r1 = 11;
  const z = () => (r1 = (r1 * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = DRUCK.gold;
  g.lineCap = 'round';
  for (let i = 0; i < 13; i++) {
    const r = 25 + i * 11.5,
      n = 7 + i * 2;
    g.lineWidth = Math.max(0.8, 3.6 - i * 0.22);
    for (let j = 0; j < n; j++) {
      const a0 = ((j + z() * 0.25) / n) * 2 * PI + i * 0.37,
        a1 = a0 + ((0.62 + z() * 0.22) / n) * 2 * PI;
      g.beginPath();
      g.arc(lx, ly, r + z() * 1.6, a0, a1);
      g.stroke();
    }
  }
  /* Bühnenboden */
  g.fillStyle = '#c9b184';
  g.beginPath();
  g.moveTo(x0, 392);
  g.quadraticCurveTo(210, 350, x0 + b, 392);
  g.lineTo(x0 + b, y0 + t);
  g.lineTo(x0, y0 + t);
  g.fill();
  g.strokeStyle = 'rgba(31,36,50,.55)';
  for (let i = -9; i < 10; i++) {
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(210 + i * 17, 372 + Math.abs(i) * 1.1);
    g.lineTo(210 + i * 38, y0 + t);
    g.stroke();
  }
  /* Ständer und Lampe */
  g.fillStyle = DRUCK.nacht;
  g.strokeStyle = DRUCK.gold;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(lx, ly + 16);
  g.lineTo(lx, 366);
  g.stroke();
  g.strokeStyle = DRUCK.nacht;
  g.beginPath();
  g.moveTo(lx, 366);
  g.lineTo(lx, 410);
  g.stroke();
  g.beginPath();
  g.ellipse(lx, 411, 24, 6, 0, 0, 7);
  g.fill();
  g.fillStyle = '#fff6dc';
  g.beginPath();
  g.arc(lx, ly, 14, 0, 7);
  g.fill();
  g.fillStyle = DRUCK.gold;
  g.fillRect(lx - 6, ly + 12, 12, 9);
  /* leere Stühle: Lehne, Sitz, vier Beine */
  const stuhl = (x, y, s, d) => {
    g.save();
    g.translate(x, y);
    g.scale(s * d, s);
    g.fillStyle = DRUCK.rot;
    g.fillRect(-13, -56, 6, 34);
    g.fillRect(-13, -26, 28, 6);
    g.fillStyle = DRUCK.nacht;
    [-12, 10].forEach(u => g.fillRect(u, -20, 3, 24));
    g.fillRect(-6, -20, 2.4, 19);
    g.fillRect(5, -20, 2.4, 19);
    g.restore();
  };
  [[96, 400, 0.86, 1], [142, 388, 0.74, 1], [278, 388, 0.74, -1], [324, 400, 0.86, -1], [118, 430, 1.05, 1], [302, 430, 1.05, -1]].forEach(s => stuhl(...s));
  /* Vorhang links und rechts */
  [0, 1].forEach(s => {
    g.save();
    if (s) {
      g.translate(420, 0);
      g.scale(-1, 1);
    }
    g.fillStyle = DRUCK.rot;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + 74, y0);
    g.quadraticCurveTo(x0 + 62, 250, x0 + 30, 318);
    g.quadraticCurveTo(x0 + 34, 390, x0 + 40, y0 + t);
    g.lineTo(x0, y0 + t);
    g.fill();
    g.strokeStyle = 'rgba(31,10,8,.62)';
    for (let i = 0; i < 6; i++) {
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x0 + 6 + i * 12, y0);
      g.quadraticCurveTo(x0 + 5 + i * 10, 240, x0 + 3 + i * 5, 318);
      g.quadraticCurveTo(x0 + 4 + i * 5.4, 390, x0 + 5 + i * 6.2, y0 + t);
      g.stroke();
    }
    g.fillStyle = DRUCK.gold;
    g.fillRect(x0, 312, 32, 9);
    g.restore();
  });
  g.fillStyle = DRUCK.rot;
  g.fillRect(x0, y0, b, 20);
  g.fillStyle = DRUCK.gold;
  for (let i = 0; i < 24; i++) {
    g.beginPath();
    g.arc(x0 + 7.5 + i * 15, y0 + 20, 6, 0, PI);
    g.fill();
  }
  g.restore();
  g.fillStyle = DRUCK.rot;
  g.fillRect(x0, 458, b, 0.9);
  g.fillRect(x0, 462, b, 2.4);
  text('Das Geister-', 514, `700 52px ${SERIF}`, DRUCK.nacht);
  text('orchester', 560, `700 52px ${SERIF}`, DRUCK.nacht);
  text('Henry Purcell: Rondeau', 594, `italic 400 22px ${SERIF}`, DRUCK.rot);
  text('Programmheft', 620, `400 18px ${SERIF}`, DRUCK.nacht);
  g.restore();
}
const heftBilder = () => {
  papierUrl = papierUrl || mal(630, 975, papierMalen, 0.8);
  umschlagUrl = umschlagUrl || mal(1050, 1625, umschlagMalen);
};
/* ---------- Sitzplan ---------- */
const PLANORT = { pauke: [152, 34], triangel: [266, 34], horn: [92, 93], trompete: [210, 88], posaune: [328, 93], querfloete: [54, 160], oboe: [158, 149], klarinette: [262, 149], fagott: [366, 160], violine: [84, 226], cello: [258, 240], kontrabass: [362, 224] };
/* o: {klick, da: Name -> Klasse} */
function planSvg(o = {}) {
  const pille = n => {
    const [x, y] = PLANORT[n],
      f = INFO.familie[n],
      k = (o.da && o.da(n)) || '';
    return `<g class="pl f${f} ${k}" transform="translate(${x} ${y})" ${o.klick ? `role="button" tabindex="0" data-x="${o.klick}" data-n="${n}" aria-label="Platz ${NAME[n]}${k.includes('ok') ? ', richtig besetzt' : ''}"` : ''}><rect x="-47" y="-18" width="94" height="36" rx="11"/><text y="5.5">${NAME[n]}</text>${k.includes('ok') ? '<g transform="translate(43 -17)"><circle r="9"/><path d="M-4.2 .2l3 3 5.6-6.2" fill="none"/></g>' : ''}</g>`;
  };
  return `<svg class="plan" viewBox="0 0 420 ${o.hoch || 318}" ${o.klick ? '' : 'role="img" aria-label="Sitzplan: vorn links Violine, vorn rechts Cello und Kontrabass, dahinter die Holzbläser, dann die Blechbläser, ganz hinten das Schlagwerk"'}>
  <g fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="1.6"><path d="M92 262A128 118 0 0 1 328 262"/><path d="M30 214A190 158 0 0 1 390 214" stroke-opacity=".001"/><path d="M14 128Q210 98 406 128M40 64Q210 48 380 64"/></g>
  ${ALLE.map(pille).join('')}
  <g transform="translate(210 290)"><rect x="-62" y="-17" width="124" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4"/><text y="5" class="dp">Dirigentenpult</text></g>${o.mehr || ''}</svg>`;
}
/* Dreiertakt: Weg der Hand, Schläge 1 bis 3. Gezeichnet aus der Sicht der Person, die dirigiert */
const DREIER = [[0, 0, -0.11], [0.45, -0.07, 0.015], [1, 0.165, -0.075], [1.45, 0.225, 0.03], [2, 0.075, -0.035], [2.55, 0.03, 0.15], [3, 0, -0.11]];
function handWeg(t) {
  t = ((t % 3) + 3) % 3;
  let i = 0;
  while (t > DREIER[i + 1][0]) i++;
  const [a, x0, y0] = DREIER[i],
    [b, x1, y1] = DREIER[i + 1],
    k = (t - a) / (b - a),
    zu = Number.isInteger(b), // auf den Schlag zu wird die Hand schneller, danach langsamer
    e = zu ? Math.pow(k, 1.7) : 1 - Math.pow(1 - k, 1.7),
    bogen = Math.sin(PI * k) * (i === 1 ? -0.022 : i === 3 ? 0.012 : i === 5 ? -0.018 : 0);
  return [misch(x0, x1, e) + (i === 5 ? bogen : 0), misch(y0, y1, e) + (i === 5 ? 0 : bogen)];
}
const dreierBild = (() => {
  let d = '';
  for (let i = 0; i <= 90; i++) {
    const [x, y] = handWeg(i / 30 - 0.0001);
    d += (i ? 'L' : 'M') + (90 + x * 620).toFixed(1) + ' ' + (112 - y * 520).toFixed(1);
  }
  const P = (t, n, dx, dy) => {
    const [x, y] = handWeg(t);
    return `<circle cx="${(90 + x * 620).toFixed(1)}" cy="${(112 - y * 520).toFixed(1)}" r="5.5" fill="#8f2b24"/><text x="${(90 + x * 620 + dx).toFixed(1)}" y="${(112 - y * 520 + dy).toFixed(1)}">${n}</text>`;
  };
  return `<svg class="dreier" viewBox="0 0 300 200" role="img" aria-label="Schlagfigur im Dreiertakt: eins nach unten, zwei nach außen, drei nach oben"><path d="${d}" fill="none" stroke="#1f2432" stroke-width="2.6" stroke-linejoin="round"/>${P(0, '1', -26, 12)}${P(1, '2', 6, 26)}${P(2, '3', 13, 9)}</svg>`;
})();
const formStreifen = (hell = 0) => `<div class="formst">${['A', 'B', 'A', 'C', 'A'].map(t => `<span class="t${t}">${t}</span>`).join('')}</div>`;
const famKopf = f => `<h3 class="fk f${f}">${zeichen(f)}${FAM[f]}</h3>`;
const SEITEN = [
  () => '',
  () => `<h2 class="zier">Heute Abend</h2>
    <dl class="folgel"><div><dt>Einstimmen</dt><dd>alle auf ein a</dd></div><div><dt>Henry Purcell</dt><dd>Rondeau</dd></div><div><dt>Es dirigiert</dt><dd class="feder kl">ihr!</dd></div></dl>
    <p class="ini">Henry Purcell lebte von 1659 bis 1695 in England. In seinem letzten Lebensjahr schrieb er Musik für ein Theaterstück in London. Es heißt „Abdelazer“. Daraus stammt das Rondeau.</p>
    <p>Genau 250 Jahre später, im Jahr 1945, nahm sich Benjamin Britten die Melodie noch einmal vor. In seinem Stück stellt sich damit das ganze Orchester vor, eine Familie nach der anderen.</p>`,
  () => `<h2>So sitzt das Orchester</h2>${planSvg()}<div class="leg">${FAM.map((n, f) => `<span class="f${f}"><i></i>${n}</span>`).join('')}</div><p class="unter">Die leisen Streicher sitzen vorn, das laute Schlagwerk ganz hinten. So hört man alle gut.</p>`,
  () => `<h2>Vier Familien</h2>${famKopf(0)}<p class="wer">Violine, Cello, Kontrabass</p><p>Der Bogen streicht über die <b>Saite</b>. Sie schwingt. Der Körper aus Holz macht den Ton laut.</p>${famKopf(1)}<p class="wer">Querflöte, Oboe, Klarinette, Fagott</p><p>Bei Oboe, Klarinette und Fagott schwingt ein <b>Rohrblatt</b>, ein dünnes Stück Schilfrohr. Bei der Querflöte schwingt die <b>Luft</b>: Sie trifft auf die Kante des Mundlochs.</p><p>Die Querflöte ist aus Metall. Früher baute man sie aus Holz.</p>`,
  () => `${famKopf(2)}<p class="wer">Horn, Trompete, Posaune</p><p>Die <b>Lippen</b> schwingen im Mundstück. Aus dem langen Metallrohr kommt dann ein Ton. Ventile oder ein Zug machen das Rohr länger. Je länger das Rohr, desto tiefer der Ton.</p>${famKopf(3)}<p class="wer">Pauken, Triangel</p><p>Ein Schlag bringt etwas zum Schwingen: bei der Pauke ein <b>Fell</b>, bei der Triangel einen gebogenen <b>Metallstab</b>.</p><p class="druckv">Alles, was klingt, schwingt. Die Frage ist nur, was zuerst schwingt.</p>`,
  () => `<h2>Das Rondeau</h2><p class="ini">In einem Rondeau kommt ein Thema immer wieder. Es heißt A. Dazwischen stehen neue Teile, hier B und C.</p>${formStreifen()}<p>Das Wort ist französisch. Darin steckt „rond“, das heißt „rund“: Die Musik läuft im Kreis und kommt wieder am Anfang an.</p><p>Damit das Thema nicht langweilig wird, spielt es jedes Mal eine andere Gruppe. Am Schluss spielen alle zusammen. Das heißt <b>Tutti</b>.</p>`,
  () => `<h2>So dirigiert man</h2>${dreierBild}<p>Das Rondeau hat <b>drei Schläge</b> in jedem Takt: nach unten, nach außen, nach oben.</p><p><b>Einsatz geben:</b> Schaut die Familie an und zeigt auf sie, kurz bevor sie spielt.</p><p><b>Lautstärke:</b> Kleine Bewegung heißt leise, große Bewegung heißt laut.</p><div class="dyn"><span><i>p</i>piano<br>leise</span><span><i>mf</i>mezzoforte<br>mittellaut</span><span><i>f</i>forte<br>laut</span></div>`,
  () => `<h2>Das Geisterlicht</h2><p class="ini">Ist ein Theater leer, brennt auf der Bühne oft noch eine einzige Lampe. Sie heißt Geisterlicht. So stolpert niemand im Dunkeln.</p><p>Viele am Theater erzählen es anders: Die Lampe ist für die Geister da. Sie sollen auch einmal spielen dürfen.</p><p class="druckv">Dieses Heft ist erfunden, seine Angaben sind geprüft. Die Quellen stehen in der Ansicht für die Lehrkraft.</p>`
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
  blattTon(0.5);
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
          blattTon(0.4);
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
const blattTon = l => g_('papier', { laut: l, rate: 0.92 + Math.random() * 0.16 });
function ovHeft() {
  heftBilder();
  if (!S.gelesen.heft) {
    S.gelesen.heft = 1;
    save();
  }
  Object.assign(HT, { k: 0, f: 'r', blatt: null, zug: null, an: 1 }, heftLage(0, 'r'));
  OV.innerHTML = `<div class="heftraum kommt" role="dialog" aria-modal="true" aria-label="Programmheft" style="--papier:url(${papierUrl});--umschlag:url(${umschlagUrl})"><div class="hgr" id="hgr"><div id="hk" class="hk"><div id="hl" class="hh l"></div><div id="hr" class="hh r"></div><i id="hsl" class="wsch l"></i><i id="hsr" class="wsch r"></i><i id="hkl" class="klammern" hidden></i></div></div>
    <div class="hoben"><button class="q" data-x="heftZu">Zurück</button><span id="hstand" role="status" aria-live="polite"></span></div>
    <button class="q hpf w" id="hw" data-x="heftWeg" aria-label="Zurückblättern"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button><button class="hpf v" id="hv" data-x="heftVor" aria-label="Weiterblättern"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg></button></div>`;
  OV.className = 'ov klar';
  document.body.classList.add('liest');
  OV.hidden = false;
  ovFest = 1;
  heftSeiten(0);
  heftSetz();
  heftUi();
  heftFinger($('hgr'));
  blattTon(0.4);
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
let heftDanach = null; // was nach dem Heft wieder offen sein soll
function heftHin() {
  if (!HT.an) return;
  HT.an = 0;
  blattTon(0.35);
  const f = heftDanach;
  heftDanach = null;
  ovZu();
  f ? f() : ui(1);
}

/* ---------- Finger auf einer Fläche: schieben, zwei Finger, Doppeltipp ---------- */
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

/* ---------- Zeitlupe: Schnittbilder, in denen man sieht, was zuerst schwingt ---------- */
/* Feld 640 x 340. p = Phase in Schwingungen, a = Ausschlag 0..1 */
const ZF = { papier: '#f1e8d2', tinte: '#2b2318', holz: '#c98f4f', metall: '#c9ccd0', metalld: '#8d9197', schwarz: '#24211f', rot: '#b3361f', luft: '#5f8fb8', haut: '#d39a80', hautd: '#a86a54' };
const zlTeilchen = Array.from({ length: 26 }, (_, i) => [((i * 61) % 100) / 100, ((i * 37) % 100) / 100]);
function zlFlaeche(g, P, f, s, zu = 1) {
  g.beginPath();
  P.forEach((q, i) => (q.length === 6 ? g.bezierCurveTo(...q) : i ? g.lineTo(...q) : g.moveTo(...q)));
  zu && g.closePath();
  if (f) {
    g.fillStyle = f;
    g.fill();
  }
  if (s) {
    g.strokeStyle = s[0];
    g.lineWidth = s[1];
    g.stroke();
  }
}
const zlGross = () => innerWidth < 620;
/* Beschriftung: erklärt die Teile, ohne den schwingenden zu nennen */
function zlWort(g, t, x, y, x2, y2, an = 'center') {
  g.font = `500 ${zlGross() ? 27 : 16}px "Alegreya Sans", sans-serif`;
  g.textAlign = an;
  g.fillStyle = ZF.tinte;
  g.fillText(t, x, y);
  if (x2 == null) return;
  g.strokeStyle = 'rgba(43,35,24,.6)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x, y + (y2 > y ? 6 : -15));
  g.lineTo(x2, y2);
  g.stroke();
}
const ZL = {
  /* Saite unter dem Bogen, von oben gesehen. Sie knickt an einer Stelle ab, und dieser Knick läuft hin und her */
  bogen(g, p, a, geist) {
    const x0 = 70,
      x1 = 600,
      y0 = 178,
      b = 0.17,
      q = ((p % 1) + 1) % 1,
      hin = q < 0.5,
      s = hin ? q * 2 : 2 - q * 2, // Ort des Knicks: vom Steg zum Sattel und zurück
      h = 4 * s * (1 - s) * 78 * a * (hin ? 1 : -1);
    if (!geist) {
      zlFlaeche(g, [[40, 96], [66, 104], [70, 178], [66, 252], [40, 260]], '#e0bf87', [ZF.tinte, 2]);
      zlFlaeche(g, [[560, 92], [640, 86], [640, 270], [560, 264]], ZF.schwarz);
      /* Bogenhaare ziehen quer über die Saite */
      const xb = x0 + b * (x1 - x0);
      g.save();
      g.beginPath();
      g.rect(xb - 17, 14, 34, 312);
      g.clip();
      g.fillStyle = '#efe9da';
      g.fillRect(xb - 17, 14, 34, 312);
      g.strokeStyle = 'rgba(120,104,72,.55)';
      g.lineWidth = 1.2;
      for (let i = -6; i <= 6; i++) {
        g.beginPath();
        g.moveTo(xb + i * 2.7, 14);
        g.lineTo(xb + i * 2.7, 326);
        g.stroke();
      }
      g.fillStyle = 'rgba(120,104,72,.8)';
      const zug = ((p * 4 * b * (1 - b) * 78 * a * 2) / (1 - b)) % 40;
      for (let i = -1; i < 9; i++) g.fillRect(xb - 17, 14 + i * 40 + 40 - ((zug + 40) % 40), 34, 2);
      g.restore();
      g.strokeStyle = ZF.tinte;
      g.lineWidth = 1.5;
      g.strokeRect(xb - 17, 14, 34, 312);
      zlWort(g, 'Steg', 56, 84);
      zlWort(g, 'Bogenhaare', xb + 26, 36, null, null, 'left');
      zlWort(g, 'Griffbrett', zlGross() ? 566 : 596, 74);
    }
    g.strokeStyle = ZF.rot;
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + s * (x1 - x0), y0 + h);
    g.lineTo(x1, y0);
    g.stroke();
  },
  /* Mundstück der Klarinette im Längsschnitt: Das Blatt schließt und öffnet den Spalt */
  blatt(g, p, a, geist) {
    const auf = klemm(0.5 + 0.62 * a * Math.cos(p * 2 * PI), 0, 1), // 1 offen, 0 zu
      y = misch(150, 184, auf);
    if (!geist) {
      /* Mund: Oberlippe liegt auf dem Mundstück, die Unterlippe unter dem Blatt */
      zlFlaeche(g, [[0, 0], [118, 0], [150, 26, 214, 40, 226, 72], [236, 98, 214, 122, 186, 128], [150, 132, 96, 122, 60, 140], [34, 152, 0, 150, 0, 150]], ZF.haut);
      zlFlaeche(g, [[0, 340], [118, 340], [160, 322, 226, 316, 236, 276], [242, 236, 226, 210, 196, 198], [150, 184, 96, 200, 60, 202], [34, 200, 0, 204, 0, 204]], ZF.haut);
      zlFlaeche(g, [[214, 60], [240, 82, 226, 122, 186, 128], [150, 131, 120, 126, 96, 128], [140, 116, 190, 116, 214, 60]], ZF.hautd);
      zlFlaeche(g, [[222, 292], [252, 250, 230, 208, 196, 198], [160, 186, 126, 194, 96, 200], [140, 216, 206, 220, 222, 292]], ZF.hautd);
      zlFlaeche(g, [[640, 96], [430, 96], [330, 116], [150, 150], [146, 143], [330, 62], [440, 34], [640, 34]], ZF.schwarz);
      zlFlaeche(g, [[640, 196], [390, 196], [372, 200], [390, 214], [640, 226]], ZF.schwarz);
      zlTeilchen.forEach(([u, v]) => {
        const weg = (u + p * 0.16) % 1,
          x = weg * 640,
          im = x < 150 ? 0 : 1;
        if (im && auf < 0.12 && x < 230) return;
        const my = im ? misch(166, 146, klemm((x - 150) / 200, 0, 1)) : 172,
          br = im ? misch(14, 40, klemm((x - 150) / 200, 0, 1)) : misch(90, 26, x / 150);
        g.fillStyle = ZF.luft;
        g.globalAlpha = 0.75;
        g.beginPath();
        g.arc(x, my + (v - 0.5) * br * (im ? Math.max(0.3, auf) : 1), 3.4, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      });
      zlWort(g, 'Mund', 44, 48);
      zlWort(g, 'Mundstück', 470, 26);
      zlWort(g, 'Luft', 560, 124);
    }
    g.beginPath();
    g.moveTo(612, 225);
    g.lineTo(390, 214);
    g.quadraticCurveTo(300, 208, 150, y);
    g.lineTo(149, y + 3);
    g.quadraticCurveTo(300, 226, 360, 244);
    g.lineTo(612, 258);
    g.closePath();
    g.fillStyle = ZF.rot;
    g.fill();
  },
  /* Lippen am Trompetenmundstück im Längsschnitt */
  mundstueck(g, p, a, geist) {
    const o = Math.max(0, 0.42 + 0.75 * a * Math.sin(p * 2 * PI)) * 15,
      v = Math.max(0, Math.sin(p * 2 * PI)) * 7 * a;
    for (const s of [-1, 1]) {
      g.save();
      g.translate(0, 170);
      g.scale(1, s);
      if (!geist) zlFlaeche(g, [[330, 104], [336, 128], [356, 134], [380, 124], [412, 84], [470, 46], [640, 40], [640, 14], [500, 12], [452, 26], [404, 58], [376, 82], [352, 88], [336, 92]], ZF.metall, [ZF.tinte, 2]);
      if (!geist) zlFlaeche(g, [[0, 170], [186, 170], [226, 150, 238, 128, 250, 112], [292, 112, 330, 106, 332, 86], [336 + v, 58, 330 + v, 12 + o, 300 + v, 6 + o], [262, o, 210, 4, 150, 12], [0, 14]], ZF.haut);
      g.beginPath();
      g.moveTo(332, 86);
      g.bezierCurveTo(336 + v, 58, 330 + v, 12 + o, 300 + v, 6 + o);
      g.bezierCurveTo(262, o, 236, 2, 206, 5);
      g.strokeStyle = ZF.rot;
      g.lineWidth = 6;
      g.stroke();
      g.restore();
    }
    if (!geist)
      zlTeilchen.forEach(([u, w]) => {
        const x = ((u + p * 0.16) % 1) * 640;
        if (o < 2 && x > 210 && x < 350) return;
        const br = x < 210 ? 20 : x < 340 ? Math.max(2, o * 1.3) : x < 480 ? misch(60, 20, (x - 340) / 140) : 20;
        g.fillStyle = ZF.luft;
        g.globalAlpha = 0.75;
        g.beginPath();
        g.arc(x, 170 + (w - 0.5) * br, 3.4, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      });
    if (!geist) {
      zlWort(g, 'Mund', 70, 66);
      zlWort(g, zlGross() ? 'Mundstück' : 'Mundstück aus Metall', 540, 92);
      zlWort(g, 'Luft', 384, 238);
    }
  },
  /* Pauke im Schnitt: Eine Hälfte des Fells geht hinauf, die andere hinunter */
  schlaegel(g, p, a, geist, t) {
    const x0 = 120,
      x1 = 520,
      y0 = 138,
      j1 = x => {
        /* Besselfunktion J1, Reihe reicht hier */
        let s = 0,
          z = x / 2;
        for (let k = 0; k < 9; k++) {
          s += z;
          z *= -((x / 2) * (x / 2)) / ((k + 1) * (k + 2));
        }
        return s;
      };
    if (!geist) {
      zlFlaeche(g, [[x0, y0], [128, 260, 214, 318, 320, 318], [426, 318, 512, 260, x1, y0], [x1 - 9, y0], [502, 252, 420, 308, 320, 308], [220, 308, 138, 252, x0 + 9, y0]], '#b8693a', [ZF.tinte, 2]);
      for (const x of [x0 - 14, x1 - 2]) {
        g.fillStyle = ZF.metalld;
        g.fillRect(x, y0 - 10, 16, 26);
        g.fillRect(x + 5, y0 + 10, 6, 60);
      }
      /* Schlägel: trifft und springt zurück */
      const w = t < 0.25 ? 0 : klemm((t - 0.25) * 2.2, 0, 1);
      g.save();
      g.translate(206, y0 - 24 - 74 * w);
      g.rotate(-0.12 - 0.2 * w);
      g.fillStyle = ZF.holz;
      g.fillRect(-190, -5, 180, 9);
      g.fillStyle = '#e9e2d2';
      g.strokeStyle = ZF.tinte;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, 0, 21, 19, 0, 0, 7);
      g.fill();
      g.stroke();
      g.restore();
      zlWort(g, 'Schlägel', 70, 30);
      zlWort(g, 'Kessel aus Kupfer', 320, 250);
    }
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 30 - 1,
        d = Math.sign(u) * j1(3.8317 * Math.abs(u)) * 1.72 * 40 * a * Math.cos(p * 2 * PI);
      g[i ? 'lineTo' : 'moveTo'](misch(x0 + 2, x1 - 2, i / 60), y0 + d);
    }
    g.strokeStyle = ZF.rot;
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.stroke();
  }
};
const ZTON = { bogen: [196, [1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.14, 0.12]], blatt: [147, [1, 0.04, 0.6, 0.05, 0.4, 0.08, 0.25, 0.1, 0.16]], mundstueck: [233, [1, 0.8, 0.75, 0.6, 0.45, 0.35, 0.25, 0.18]], schlaegel: [98, [1, 0.35, 0.2, 0.08]] };
let zlLauf = null;
function lupeStopp() {
  if (!zlLauf) return;
  cancelAnimationFrame(zlLauf.raf);
  try {
    zlLauf.g && zlLauf.g.gain.setTargetAtTime(0, AC.currentTime, 0.05);
    zlLauf.o && zlLauf.o.stop(AC.currentTime + 0.3);
  } catch (e) {}
  zlLauf = null;
}
/* Ein Ton, der immer langsamer wird: Man hört ihn tiefer werden und sieht am Ende jede Schwingung */
function lupeStart(art, c) {
  lupeStopp();
  const L = (zlLauf = { p: 0, t: 0, z: performance.now() }),
    [f0, ob] = ZTON[art],
    ZEIT = 5.2,
    fr = t => (t < 0.9 ? f0 : Math.max(0.75, f0 * Math.pow(0.75 / f0, Math.min(1, (t - 0.9) / (ZEIT - 0.9)))));
  try {
    audio();
    const o = AC.createOscillator(),
      g = AC.createGain(),
      im = new Float32Array(ob.length + 1);
    ob.forEach((v, i) => (im[i + 1] = v));
    o.setPeriodicWave(AC.createPeriodicWave(new Float32Array(im.length), im));
    const t0 = AC.currentTime + 0.02;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.setValueAtTime(f0, t0 + 0.9);
    o.frequency.exponentialRampToValueAtTime(0.75, t0 + ZEIT);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.16, t0 + 0.04);
    g.gain.setValueAtTime(0.16, t0 + 3.1);
    g.gain.linearRampToValueAtTime(0, t0 + 4.3);
    o.connect(g);
    g.connect(AUS);
    o.start(t0);
    o.stop(t0 + ZEIT);
    L.o = o;
    L.g = g;
  } catch (e) {}
  const g = c.getContext('2d'),
    k = c.width / 640;
  const bild = z => {
    if (zlLauf !== L) return;
    const dt = Math.min(0.05, (z - L.z) / 1000);
    L.z = z;
    L.t += dt;
    const f = ruhig() ? 0.4 : fr(L.t);
    L.p += dt * f;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = ZF.papier;
    g.fillRect(0, 0, 640, 340);
    const a = Math.min(1, 0.55 + L.t * 0.2);
    if (f > 9) {
      ZL[art](g, L.p, a, 0, L.t);
      g.globalAlpha = 0.16;
      for (let i = 1; i < 9; i++) ZL[art](g, L.p + i / 9, a, 1, L.t);
      g.globalAlpha = 1;
    } else ZL[art](g, L.p, a, 0, L.t);
    /* Anzeige: wie oft in der Sekunde */
    g.fillStyle = ZF.tinte;
    g.font = `700 ${zlGross() ? 27 : 17}px "Alegreya Sans", sans-serif`;
    g.textAlign = 'right';
    g.fillText(f > 1.5 ? `${Math.round(f)}-mal in der Sekunde` : 'Zeitlupe', 626, 326);
    L.raf = requestAnimationFrame(bild);
  };
  L.raf = requestAnimationFrame(bild);
}

/* ---------- Spielstand ---------- */
const IM_KT = /^#kt$/i.test(location.hash),
  KT_KNOPF = IM_KT ? '<button class="q" data-x="kt">Zurück zum Klangtresor</button>' : '';
const KEY = 'klangtresor-geisterorchester-v1';
const fresh = () => ({
  on: 0, n: 4, role: 0, st: 'sitz', hint: {}, gelesen: {},
  name: {}, sitz: Object.fromEntries(ALLE.map(n => [n, TAUSCH0[n] || n])), fam: [0, 0, 0, 0], zuege: 0,
  da: {}, hand: [], code: null, scheibe: [0, 0, 0, 0], offen: 0, stab: 0,
  plan: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1]], laut: [1, 1, 1, 1, 2],
  rueck: null, konzerte: 0, ende: 0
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
const STUFEN = ['sitz', 'stimmen', 'fehlt', 'dunkel', 'plan', 'konzert', 'applaus', 'frei'];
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
const wer = platz => ALLE.find(n => S.sitz[n] === platz);
const richtig = n => S.name[n] && S.sitz[n] === n;
const und = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' und ' + L[L.length - 1]);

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
  OV.scrollTop = 0;
  ovFest = fest ? 1 : 0;
}
function ovZu() {
  lupeStopp();
  OV.hidden = true;
  ovFrei();
  OV.textContent = '';
  ovFest = 0;
}
/* Ein Blatt Papier vor den Augen, die Knöpfe liegen darunter */
function blattOv(html, knoepfe, o = {}) {
  heftBilder();
  ovFrei();
  document.body.classList.add('liest');
  OV.innerHTML = `<div class="blattraum" role="dialog" aria-modal="true" aria-label="${o.name || 'Blatt'}"><div class="bogen ${o.cls || ''}" id="bogen" style="--papier:url(${papierUrl})">${html}</div><div class="leistu">${knoepfe}</div></div>`;
  OV.hidden = false;
  if (!o.bleib) OV.scrollTop = 0;
  ovFest = o.fest ? 1 : 0;
}
const say = t => {
  $('txt').innerHTML = t || '';
};
function acts(L) {
  const a = $('act');
  a.textContent = '';
  (L || []).forEach(([t, f, c, name]) => {
    const b = document.createElement('button');
    b.innerHTML = t;
    if (c) b.className = c;
    if (name) b.setAttribute('aria-label', name);
    b.onclick = e => {
      audio();
      f(e);
    };
    a.appendChild(b);
  });
}
const allein = () => KO.an || SCH.an;
function role() {
  const r = $('rolle'),
    a = S.role % S.n,
    b = (S.role + 1) % S.n;
  r.hidden = !S.on || allein();
  r.firstElementChild.style.background = PCOL[a];
  r.lastElementChild.textContent = `${PN[a]} bedient, ${PN[b]} entscheidet`;
  const L = [['Plätze', ab('fehlt')], ['Teile', ab('dunkel')], ['Tresor', ab('plan')], ['Plan', ab('konzert')], ['Konzert', ab('applaus')]],
    j = { sitz: 0, stimmen: 0, fehlt: 1, dunkel: 2, plan: 3, konzert: 4 }[S.st];
  $('weg3').innerHTML = L.map(([n, ok], i) => `<li class="${ok && i !== j ? 'ok' : ''}${i === j ? ' da' : ''}">${n}</li>`).join('');
  $('weg3').hidden = !S.on || allein();
}
const naechste = st => {
  S.st = st;
  S.role++;
  save();
  sync();
};
/* Was gerade nah vor der Gruppe steht: {n} Instrument oder {o} Ort */
let BEI = null;
const beiI = n => BEI && BEI.n === n;
const dabei = () => (S.hand.length ? `<small class="hand">Dabei: ${und(S.hand.map(d => DINGE[d].n))}</small>` : '');
function ui(txt) {
  const zu = GANG.an || allein() || busy;
  $('back').hidden = mode === 'raum' || allein();
  $('hilfe').hidden = !S.on || allein();
  $('lk').hidden = allein();
  role();
  if (KO.an) return konzertUi();
  if (SCH.an) return;
  if (GANG.an) {
    say(dabei());
    return acts([]);
  }
  if (zu && !txt) return;
  const L = [];
  if (mode === 'raum') raumUi(L, txt);
  else if (BEI && BEI.n) instrUi(BEI.n, L, txt);
  else if (BEI) ortUi(BEI.o, L, txt);
  acts(L);
}
function raumUi(L, txt) {
  const s = S.st;
  if (txt) say((typeof txt === 'string' ? txt : AUFTRAG[s]) + dabei());
  if (s === 'sitz') L.push(['Sitzplan', () => ovPlatz()], ['Programmheft', ovHeft, 'q']);
  else if (s === 'stimmen') L.push(['Stimmton anhören', stimmton], ['Sitzplan', () => ovPlatz(), 'q']);
  else if (s === 'fehlt') L.push(['Sitzplan', () => ovPlatz(), 'q']);
  else if (s === 'dunkel') L.push([RATE.an ? 'Von vorn hören' : 'Zuhören', rateHoeren], ['Zum Tresor', () => zuOrt('tresor'), 'q']);
  else if (s === 'plan') L.push(['Zum Dirigentenpult', () => zuOrt('dpult')]);
  else if (s === 'konzert') L.push(['Konzert beginnen', ovRollen], ['Plan ändern', () => zuOrt('dpult'), 'q']);
  else if (s === 'applaus') L.push(['Umdrehen', umdrehen]);
  else L.push(['Noch einmal dirigieren', ovRollen], ['Plan ändern', () => zuOrt('dpult'), 'q'], ['Zum Schluss', () => ovEnde(), 'q']);
}

/* ---------- Instrumente ansehen ---------- */
/* Blickwinkel je Instrument: Drehung um den Platz (0 von vorn, plus zur linken Seite des Instruments), Höhe des Blicks, Größe des Ausschnitts */
const NAHI = {
  violine: [38, 24, 0.72, 0.6],
  cello: [52, 14, 0.86, 1.36],
  kontrabass: [56, 8, 0.95, 1.95],
  querfloete: [-14, 30, 0.8, 0.42],
  oboe: [46, 18, 0.62, 0.74],
  klarinette: [46, 18, 0.62, 0.78],
  fagott: [46, 12, 0.72, 1.45],
  horn: [42, 16, 0.78, 0.74],
  trompete: [54, 22, 0.74, 0.5],
  posaune: [58, 24, 1.75, 0.8],
  pauke: [-40, 34, 1.75, 1.2],
  triangel: [22, 6, 0.5, 0.52]
};
/* andere Drehung, wenn auf dem eigenen Platz etwas davorsteht: Instrument, Platz -> Drehung */
const NAHP = { fagott: { fagott: 106 } };
const nahMitte = n => {
  const o = ORCH[n],
    m = o.mitte.clone();
  if (n === 'posaune') m.y -= 0.08;
  return m.applyMatrix4(PLATZ[o.sitz]);
};
function zuInstrument(n, fertig) {
  const o = ORCH[n];
  if (!o || busy || o.flug) return;
  const [az0, el, b, h] = NAHI[n],
    az = (NAHP[n] && NAHP[n][o.sitz]) || az0,
    m = nahMitte(n),
    a = (az * PI) / 180,
    e = (el * PI) / 180,
    D = new THREE.Matrix4().extractRotation(PLATZ[o.sitz]),
    r = V(Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)).applyMatrix4(D),
    w = Math.max(1.15, b * 0.9);
  soloStopp();
  familieStopp();
  rateStopp();
  BEI = null;
  const hin = () => {
    BEI = { n };
    nahAn(B(m.x, m.y, m.z), b, h, B(r.x, r.y, r.z), 0.9, () => {
      ui(1);
      if (fertig) fertig();
      else if (kannSpielen(n)) solo(n);
    });
    ui();
  };
  /* schon in der Nähe: ohne Umweg hinübersehen */
  const x = m.x + r.x * w * 1.15,
    y = m.y + r.y * w * 1.15;
  mode = 'raum';
  if (Math.hypot(STEH.x - x, STEH.y - y) < 0.35) return hin();
  gehe(x, y, B(m.x, m.y, m.z), hin);
}
const kannSpielen = n => !(S.st === 'fehlt' && Object.keys(DINGE).some(d => DINGE[d].zu === n && !S.da[d]));
const wahlFolge = {};
function instrUi(n, L, txt) {
  const nm = NAME[n],
    s = S.st;
  if (!S.name[n]) {
    const W = (wahlFolge[n] = wahlFolge[n] || mischen(WAHL[n]));
    if (txt) say('Hört zu und schaut genau hin. Wie heißt dieses Instrument?');
    W.forEach(w => L.push([w, () => raten(n, w), (BEI.falsch || []).includes(w) ? 'q weg' : '']));
    L.push(['Noch einmal hören', () => solo(n), 'q']);
    return;
  }
  if (s === 'sitz') {
    if (txt) say(typeof txt === 'string' ? txt : `<b>${nm}.</b> ${S.sitz[n] === n ? `${gross1(FAMW(n))}, ${richtigSatz(n)}` : `Vergleicht den Platz mit dem Sitzplan.`}`);
    if (S.sitz[n] !== n) L.push(['Platz tauschen', () => ovPlatz(n)]);
    else L.push(['Weiter', zurueck]);
    L.push(['Anhören', () => solo(n), 'q']);
    if (S.sitz[n] === n) L.push(['Platz tauschen', () => ovPlatz(n), 'q']);
    return;
  }
  if (s === 'stimmen') {
    if (txt) say(typeof txt === 'string' ? txt : `Gibt ${DER[n]} ${nm} den Ton zum Einstimmen an?`);
    L.push(['Ja, dieses Instrument', () => stimmtAn(n)], ['Anhören', () => solo(n), 'q'], ['Stimmton anhören', stimmton, 'q']);
    return;
  }
  if (s === 'fehlt') {
    const d = Object.keys(DINGE).find(q => DINGE[q].zu === n && !S.da[q]);
    if (txt) say(typeof txt === 'string' ? txt : d ? OHNE[n] : `${DER1(n)} klingt gut. Hier fehlt nichts.`);
    S.hand.forEach(q => L.push([`${DINGE[q].n} ausprobieren`, () => einsetzen(q, n)]));
    if (d) L.push(['Ausprobieren', () => stumm1(n), 'q']);
    else L.push(['Anhören', () => solo(n), 'q']);
    return;
  }
  if (s === 'dunkel') {
    if (txt) say('Hier ist es dunkel. Hört lieber genau hin.');
    L.push(['Zuhören', () => zurueck(rateHoeren)]);
    return;
  }
  if (txt) say(`<b>${nm}.</b> ${MERK[n]}`);
  L.push(['Anhören', () => solo(n)]);
}
const FAMW = n => ['ein Streichinstrument', 'ein Holzblasinstrument', 'ein Blechblasinstrument', 'ein Schlaginstrument'][INFO.familie[n]];
const richtigSatz = n => (n === 'pauke' ? 'der Platz stimmt.' : 'der Platz stimmt.');
function raten(n, w) {
  if (w !== NAME[n]) {
    BEI.falsch = (BEI.falsch || []).concat(w);
    g_('falsch', { laut: 0.5 });
    say(`Das ist kein${{ Violine: 'e', Querflöte: 'e', Oboe: 'e', Klarinette: 'e', Trompete: 'e', Posaune: 'e', Triangel: 'e', Gitarre: 'e', Blockflöte: 'e', Tuba: 'e', 'Große Trommel': 'e', Pauken: 'e' }[w] || ''} ${w}. ${ACHTE[n]}`);
    return ui();
  }
  S.name[n] = 1;
  soloStopp();
  g_('fund', { laut: 0.55 });
  const zahl = Object.keys(S.name).length;
  if (zahl % 3 === 0 && zahl < 12) S.role++;
  save();
  ui(`<b>Richtig: ${NAME[n]}!</b> ${MERK[n]}`);
  if (S.sitz[n] === n) familie(INFO.familie[n], 4600);
}
/* Familie vollständig: Ihre Pultlampen gehen an, und sie spielt ein paar Takte zusammen */
function familie(f, warte = 700) {
  if (S.fam[f] || !ALLE.filter(n => INFO.familie[n] === f).every(richtig)) return false;
  S.fam[f] = 1;
  S.role++;
  save();
  g_('schalter', { laut: 0.8 });
  lichtFuer(0.9);
  const alle = S.fam.every(x => x),
    nr = FSN;
  setTimeout(() => {
    if (S.st !== 'sitz' || KO.an) return;
    /* Ist die Gruppe schon beim nächsten Instrument, bleibt die Familie still */
    if (nr === FSN && OV.hidden) {
      familieSpielt(f, 7.6);
      say(`<b>${FAM[f]} vollständig!</b> ${['Ihre', 'Ihre', 'Ihre', 'Seine'][f]} Pultlampen sind an. Hört, wie ${f === 3 ? 'es zusammen klingt' : 'sie zusammen klingen'}.`);
    }
    if (alle) setTimeout(() => wennFrei(orchesterDa), 7600);
  }, warte);
  return true;
}
/* erst weitererzählen, wenn kein Blatt mehr offen ist und niemand unterwegs ist */
function wennFrei(f) {
  if (OV.hidden && !busy && !GANG.an) return f();
  setTimeout(() => wennFrei(f), 500);
}
/* nach dem Neuladen an der richtigen Stelle weitermachen */
function fortsetzen() {
  if (!S.on) return;
  if (S.st === 'sitz' && S.fam.every(x => x)) orchesterDa();
  else if (S.st === 'fehlt' && Object.keys(DINGE).every(d => S.da[d])) dunkelLos();
  else if (S.st === 'dunkel' && S.stab) {
    naechste('plan');
    lichtFuer(0.5);
    ui(1);
  }
}
let FSP = null,
  FSN = 0;
function familieStopp() {
  FSN++;
  if (!FSP) return;
  FSP.r.stopp(0.25);
  REG[FSP.f].forEach(n => SPIELER[n].forEach(still));
  FSP = null;
}
function familieSpielt(f, dauer) {
  audio();
  soloStopp();
  familieStopp();
  const F = [0, 0, 0, 0],
    nr = FSN;
  F[f] = 1;
  return Promise.all(REG[f].map(n => tonLaden(`reg_${n}_A`))).then(() => nr === FSN && (FSP = { f, r: abschnitt('A', F, AC.currentTime + 0.12, { dauer }) }));
}
function orchesterDa() {
  if (S.st !== 'sitz' || !S.fam.every(x => x)) return;
  naechste('stimmen');
  g_('schalter', { laut: 0.9 });
  lichtFuer(1.6);
  const fertig = () => {
    ovZu();
    say('');
    ov(
      '<h2>Alle sind da!</h2><p>Zwölf Instrumente, vier Familien, jedes auf seinem Platz. Das Bühnenlicht geht an.</p><p>Vor jedem Konzert stimmt sich das Orchester ein. Dafür spielt <b>ein</b> Instrument einen langen Ton, das a. Alle anderen richten sich danach.</p><p><b>Welches Instrument gibt diesen Ton vor?</b> Hört ihn euch an und geht dann zu dem Instrument, das ihr meint.</p><div class="row"><button data-x="stimmton">Stimmton anhören</button></div>',
      'schmal',
      1
    );
  };
  mode === 'raum' ? fertig() : zurueck(fertig);
}

/* ---------- Plätze: Sitzplan öffnen, hingehen, tauschen ---------- */
let TAUSCH = null;
function ovPlatz(n) {
  TAUSCH = n || null;
  const da = p => {
    const i = wer(p);
    return (richtig(i) ? 'ok ' : '') + (n && S.sitz[n] === p ? 'hier' : '');
  };
  const ort = n && PLANORT[S.sitz[n]];
  ov(
    `<h2>${n ? `Wohin gehört ${DER[n]} ${NAME[n]}?` : 'Sitzplan'}</h2><p>${n ? `Der gestrichelte Rahmen zeigt, wo ${{ die: 'sie', das: 'es', der: 'er' }[DER[n]]} gerade schwebt. Tippt auf den richtigen Platz.` : 'So steht es im Programmheft. Ein Haken heißt: Dieser Platz stimmt. Tippt einen Platz an, dann geht ihr hin.'}</p>${planSvg({ klick: n ? 'tausche' : 'platz', da, mehr: ort ? `<rect class="hierr" x="${ort[0] - 53}" y="${ort[1] - 24}" width="106" height="48" rx="14"/>` : '' })}<div class="leg">${FAM.map((t, f) => `<span class="f${f}"><i></i>${t}</span>`).join('')}</div><div class="row"><button class="q" data-x="zu">Schließen</button></div>`,
    'planov'
  );
}
function tauscheZu(p) {
  const n = TAUSCH;
  if (!n) return;
  const alt = S.sitz[n];
  ovZu();
  if (p === alt) return ui(`${DER1(n)} schwebt schon an diesem Platz.`);
  const m = wer(p);
  /* zurücktreten, damit man beide fliegen sieht */
  zurueck(() => {
    const A = nahMitte(n),
      E = nahMitte(m),
      mi = A.clone().add(E).multiplyScalar(0.5);
    blickAuf(B(mi.x, mi.y, mi.z + 0.2), 0.7);
    g_('vorhang', { laut: 0.35, rate: 1.7, dauer: 1.9 });
    tauschen(n, m, () => {
      S.sitz[n] = p;
      S.sitz[m] = alt;
      S.zuege++;
      save();
      const ok = [n, m].filter(q => S.sitz[q] === q),
        neu = ok.filter(q => S.name[q]).map(q => INFO.familie[q]);
      g_(ok.length ? 'fund' : 'zu', { laut: 0.5 });
      ui(ok.length ? `<b>Getauscht!</b> ${ok.length > 1 ? `${DER1(n)} und ${DER[m]} ${NAME[m]} sitzen jetzt beide richtig.` : `${S.name[ok[0]] ? DER1(ok[0]) : 'Ein Instrument'} sitzt jetzt richtig.`}` : '<b>Getauscht.</b> Stimmt der Platz jetzt? Vergleicht noch einmal mit dem Sitzplan.');
      [...new Set(neu)].some(familie);
    });
  });
}
function blickAuf(z, d = 0.8, done) {
  const p = camP.clone();
  fly(p, lookQ(p, z), d, () => {
    blickLesen();
    done && done();
  });
}

/* ---------- Einstimmen ---------- */
let STT = null;
function stimmton() {
  if (!OV.hidden) ovZu();
  soloStopp();
  if (STT) STT.stopp(0.1);
  STT = spiele('oboe_a', { laut: 0.62 });
  ui(mode === 'raum' ? 'Dieser Ton heißt a. <b>Welches Instrument spielt ihn?</b> Geht hin und tippt es an.' : 1);
}
function stimmtAn(n) {
  soloStopp();
  if (STT) STT.stopp(0.1);
  if (n !== 'oboe') {
    g_('falsch', { laut: 0.5 });
    return say(`${DER1(n)} klingt anders. Hört euch den Stimmton noch einmal an und vergleicht.`);
  }
  g_('fund', { laut: 0.5 });
  say('<b>Richtig, die Oboe!</b> Ihr Ton ist hell und gut zu hören. Darum richten sich im Orchester alle nach ihr.');
  acts([]);
  S.name.oboe = 1;
  const a = spiele('einstimmen', { laut: 0.95, wann: 0.7 });
  a.da.then(h => {
    if (!h || h.t0 == null) return;
    ALLE.forEach((i, k) => {
      if (i === 'pauke' || i === 'triangel') return;
      const t = { oboe: 0, klarinette: 3, querfloete: 3.4, fagott: 3.8, horn: 5, trompete: 5.4, posaune: 5.8, violine: 7.2, cello: 7.6, kontrabass: 8 }[i],
        m = { violine: 69, cello: 57, kontrabass: 45 }[i] || 69;
      spielt(i, [[t, 11.5 - t, m]], h.t0, 1, () => AC.currentTime);
    });
  });
  setTimeout(() => zurueck(() => blickAuf(B(0, 3.6, 1.1), 1.2)), 2400);
  setTimeout(() => S.st === 'stimmen' && wennFrei(() => S.st === 'stimmen' && fehltLos()), 11200);
}

/* ---------- Fehlende Teile ---------- */
function fehltLos() {
  naechste('fehlt');
  ALLE.forEach(still);
  const F = [['dunkel', 0.06, 0], ['probe', 0.06, 180], ['dunkel', 0.06, 420], ['probe', 0.05, 620], ['dunkel', 0.05, 760], ['probe', 0.9, 1500]];
  g_('stromweg', { laut: 0.5, dauer: 0.8 });
  F.forEach(([l, d, t], i) =>
    setTimeout(() => {
      licht(l, d);
      if (i === 4) sync();
    }, t)
  );
  setTimeout(() => {
    ov(
      '<h2>Was war das?</h2><p>Das Licht hat geflackert. Und auf einmal schweigen <b>vier Instrumente</b>. An jedem fehlt ein wichtiges Teil.</p><p>Findet heraus, wer schweigt. Sucht die Teile auf der Bühne und in der ersten Reihe im Saal. Dann bringt ihr jedes Teil zu dem Instrument, zu dem es gehört.</p><div class="row"><button data-x="zu1">Suchen</button></div>',
      'schmal',
      1
    );
  }, 2300);
}
/* Instrument ohne sein Teil: nur Luft oder ein gezupfter Ton */
function stumm1(n) {
  audio();
  const t = AC.currentTime + 0.05,
    p = klangOrt(instrOrt(n));
  p.connect(AUS);
  if (n === 'violine') {
    [55, 62, 69, 76].forEach((m, i) => {
      const f = 440 * Math.pow(2, (m - 69) / 12),
        L = Math.round(AC.sampleRate / f),
        N = Math.round(AC.sampleRate * 0.9),
        b = AC.createBuffer(1, N, AC.sampleRate),
        d = b.getChannelData(0);
      for (let k = 0; k < L; k++) d[k] = Math.random() * 2 - 1;
      for (let k = L; k < N; k++) d[k] = 0.5 * (d[k - L] + d[k - L + 1]) * 0.986;
      const s = AC.createBufferSource(),
        g = AC.createGain();
      s.buffer = b;
      g.gain.value = 0.5;
      s.connect(g);
      g.connect(p);
      s.start(t + i * 0.32);
    });
  } else if (n === 'pauke') return say(OHNE.pauke);
  else {
    const N = AC.sampleRate,
      b = AC.createBuffer(1, N, N),
      d = b.getChannelData(0);
    for (let k = 0; k < N; k++) d[k] = (Math.random() * 2 - 1) * Math.min(1, k / 2500) * Math.pow(1 - k / N, 1.4);
    const s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain();
    s.buffer = b;
    f.type = 'bandpass';
    f.frequency.value = n === 'trompete' ? 1500 : 900;
    f.Q.value = 0.8;
    g.gain.value = 0.7;
    s.connect(f);
    f.connect(g);
    g.connect(p);
    s.start(t);
  }
  say(OHNE[n]);
}
const ORT_VON = { bogen: 'koffer1', mundstueck: 'koffer2', blatt: 'dpult', schlaegel: 'saal' };
function einsetzen(d, n) {
  if (DINGE[d].zu !== n) {
    g_('falsch', { laut: 0.5 });
    return say(PASSTNICHT[d](n));
  }
  S.hand = S.hand.filter(q => q !== d);
  S.da[d] = 1;
  save();
  g_('steck', { laut: 0.8 });
  sync();
  say(`<b>${{ bogen: 'Der Bogen passt', mundstueck: 'Das Mundstück passt', blatt: 'Das Rohrblatt passt', schlaegel: 'Die Schlägel passen' }[d]}!</b>`);
  acts([]);
  setTimeout(() => {
    if (BEI && BEI.n === n) solo(n, () => ovLupe(d));
    else ovLupe(d);
  }, 650);
}
/* ---------- Zeitlupe ---------- */
let LU = null;
function ovLupe(d) {
  if (LU && LU.d === d && !OV.hidden) return;
  LU = { d, W: mischen(LUPE[d].w), ok: 0 };
  ov(
    `<h2>${NAME[LUPE[d].i]} in Zeitlupe</h2><canvas id="lc" class="lupe" width="1280" height="680" aria-label="Zeitlupe: So entsteht der Ton"></canvas><p class="frage"><b>Was schwingt hier zuerst?</b></p><div class="wahl4" id="lw">${LU.W.map(w => `<button class="q" data-x="schwingt" data-w="${w}">${gross1(SCHWINGT[w])}</button>`).join('')}</div><p class="meld" id="meld" role="status"></p><div class="row" id="lr"><button class="q" data-x="lupeNoch">Noch einmal ansehen</button></div>`,
    'lupov',
    1
  );
  lupeStart(d, $('lc'));
}
function schwingt(w, b) {
  if (!LU || LU.ok) return;
  if (w !== LUPE[LU.d].r) {
    b.disabled = true;
    g_('falsch', { laut: 0.4 });
    return ($('meld').textContent = LUPE[LU.d].f);
  }
  LU.ok = 1;
  g_('fund', { laut: 0.5 });
  $('lw').querySelectorAll('button').forEach(q => {
    q.disabled = true;
    if (+q.dataset.w === w) q.className = 'gut';
  });
  $('meld').innerHTML = `<b>Genau, ${SCHWINGT[w]}!</b> ${LUPE[LU.d].t}`;
  $('lr').innerHTML = '<button data-x="lupeWeiter">Weiter</button><button class="q" data-x="lupeNoch">Noch einmal ansehen</button>';
}
function lupeWeiter() {
  ovZu();
  LU = null;
  const n = Object.keys(DINGE).filter(d => S.da[d]).length;
  if (n === 4) return zurueck(dunkelLos);
  S.role++;
  save();
  ui(`<b>${['', 'Ein Teil ist', 'Zwei Teile sind', 'Drei Teile sind'][n]} wieder da.</b> ${n === 3 ? 'Eines fehlt noch.' : `Es fehlen noch ${4 - n === 3 ? 'drei' : 'zwei'}.`}`);
}

/* ---------- Orte: Koffer, Pult, Saal, Tresor ---------- */
const DPM = new THREE.Matrix4(); // Lage des Dirigentenpultblatts
/* an(): Bühnenort der Mitte, von: Blickrichtung im eigenen Maß, w: Drehung, b und h: Ausschnitt, steh: wo man steht */
const ORTE = {
  koffer1: { w: -40, b: 0.86, h: 0.42, z: 0.09, von: [0.12, -0.8, 0.95], vor: 1.0, t: 'Ein offener Geigenkoffer.' },
  koffer2: { w: 65, b: 0.56, h: 0.3, z: 0.09, von: [0.1, -0.8, 0.95], vor: 0.95, t: 'Ein kleiner Koffer mit rotem Samt.' },
  tresor: { w: 62, b: 0.7, h: 0.74, z: 0.37, von: [0.05, -1, 0.34], vor: 1.05 },
  dpult: { w: 0, b: 0.74, h: 0.42, von: [0, -0.62, 1] },
  saal: { w: 0, b: 0.62, h: 0.46, von: [0.08, 0.8, 1] },
  geist: { w: 0, b: 0.5, h: 0.62, z: 1.62, von: [0.4, -1, 0.1], vor: 1.2 }
};
const SITZORT = [1.51, -4.4, -0.515];
function ortMitte(o) {
  if (o === 'dpult') return V(0, 0.17, -0.01).applyMatrix4(DPM);
  if (o === 'saal') return V(...SITZORT);
  const p = INFO.orte[o];
  return V(p[0], p[1], ORTE[o].z);
}
function zuOrt(o, fertig) {
  if (busy) return;
  /* liegt dort etwas Kleines, geht der Blick gleich nah heran */
  const d0 = Object.keys(ORT_VON).find(d => ORT_VON[d] === o && liegt(d)),
    q = Object.assign({}, ORTE[o], d0 ? { b: DINGE[d0].b, h: DINGE[d0].h } : {}),
    m = d0 && d0 !== 'bogen' ? V(0, 0, 0).setFromMatrixPosition(LOSE[d0].g.matrix) : ortMitte(o),
    a = (q.w * PI) / 180,
    dr = v => V(v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]),
    r = dr(q.von).normalize(),
    f = dr([0, -(q.vor || 1), 0]),
    mo = ortMitte(o),
    st = o === 'dpult' ? [0, -0.12] : o === 'saal' ? [1.35, -1.5] : [mo.x + f.x, mo.y + f.y];
  soloStopp();
  familieStopp();
  if (o !== 'tresor') rateStopp();
  BEI = null;
  mode = 'raum';
  const hin = () => {
    BEI = { o };
    nahAn(B(m.x, m.y, m.z), q.b, q.h, B(r.x, r.y, r.z), o === 'saal' ? 1.3 : 0.9, () => {
      ui(1);
      fertig && fertig();
      if (o === 'dpult' && (S.st === 'plan' || S.st === 'konzert' || S.st === 'frei') && S.stab) ovPlanen();
    }, o === 'dpult' && !d0 ? { flach: blattEbene(DPM, 0.54, 0.3) } : {});
    ui();
  };
  if (Math.hypot(STEH.x - st[0], STEH.y - st[1]) < 0.3) return hin();
  gehe(st[0], st[1], B(m.x, m.y, m.z), hin);
}
const liegt = d => S.st === 'fehlt' && !S.da[d] && !S.hand.includes(d);
/* Noten auf den Pulten: von der Seite der Spielenden aus antippen und lesen */
const BLATT = {};
/* Achsen eines Blatts, wie man es liest: x nach rechts, y nach oben */
const blattEbene = (M, b, h) => {
  const f = v => {
    v.transformDirection(M);
    return B(v.x, v.y, v.z);
  };
  return { x: f(V(-1, 0, 0)), y: f(V(0, 1, 0)), b, h };
};
function blaetterBauen() {
  Object.entries(INFO.blaetter).forEach(([k, a]) => {
    const g = new THREE.Group(),
      M = mat(a),
      zu = M.clone().invert(),
      r = V(0, 0, -1).transformDirection(M);
    g.matrixAutoUpdate = false;
    g.matrix.copy(M);
    WELT.add(g);
    BLATT[k] = { m: V(0, 0.155, -0.007).applyMatrix4(M), r, flach: blattEbene(M, 0.44, 0.3) };
    treffer('n_' + k, g, new THREE.Box3(V(-0.225, 0, -0.03), V(0.225, 0.31, 0.01)), { pri: 0.1, wann: () => zuB(CAM.position).applyMatrix4(zu).z < -0.06 });
  });
}
function zuNoten(k) {
  if (busy || (BEI && BEI.k === k)) return;
  const { m, r, flach } = BLATT[k];
  soloStopp();
  familieStopp();
  BEI = null;
  mode = 'raum';
  const hin = () => {
    BEI = { o: 'noten', k };
    nahAn(B(m.x, m.y, m.z), 0.47, 0.32, B(r.x, r.y, r.z), 0.9, () => ui(1), { flach });
    ui();
  };
  if (Math.hypot(STEH.x - m.x, STEH.y - m.y) < 2.4) return hin();
  gehe(m.x + r.x * 1.6, m.y + r.y * 1.6, B(m.x, m.y, m.z), hin);
}
/* Wer auf diesem Platz schwebt, macht so lange den Blick auf die Noten frei */
let platzFrei = null;
function blattTakt() {
  const n = BEI && BEI.o === 'noten' ? wer(BEI.k) || null : null;
  if (n === platzFrei) return;
  if (platzFrei) ORCH[platzFrei].g.visible = true;
  if (n) ORCH[n].g.visible = false;
  platzFrei = n;
}
function ortUi(o, L, txt) {
  if (o === 'noten') {
    const [n, t] = STIMME[BEI.k];
    if (txt) say(`<b>${n}.</b> ${t}${S.st === 'sitz' && !BEI.k.startsWith('leer') ? ' Diese Stimme gehört zu diesem Platz.' : ''}${KLEIN ? ' Mit zwei Fingern kommt ihr näher heran.' : ''}`);
    L.push(['Zurück', () => zurueck(), 'q']);
    return;
  }
  const d = Object.keys(ORT_VON).find(q => ORT_VON[q] === o);
  if (o === 'tresor') return tresorUi(L, txt);
  if (d && liegt(d)) {
    const q = DINGE[d],
      art = { bogen: 'Hier liegt ein Bogen. Er ist etwa 75 Zentimeter lang.', mundstueck: 'Hier liegt ein kleines Mundstück aus Metall.', blatt: 'Neben der Partitur liegt ein flaches Stück Schilfrohr.', schlaegel: 'Auf dem Sitz liegen zwei Schlägel mit weichen, runden Köpfen.' }[d];
    if (txt) say(art);
    L.push(['Mitnehmen', () => nehmen(d)], ['Liegen lassen', () => zurueck(), 'q']);
    return;
  }
  if (o === 'dpult' && BEI.lesen) {
    if (txt) say(`Die Partitur zeigt alle Stimmen untereinander. Oben stehen die Holzbläser, ganz unten die Streicher.${KLEIN ? ' Mit zwei Fingern kommt ihr näher heran.' : ''}`);
    L.push(['Plan öffnen', ovPlanen], ['Zurück', () => zurueck(), 'q']);
    return;
  }
  if (o === 'dpult') {
    if (ab('plan') && S.stab) {
      if (txt) say('Auf dem Pult liegt die Partitur. Hier plant ihr die Aufführung.');
      L.push(['Plan öffnen', ovPlanen]);
      if (planOk()) L.push(['Konzert beginnen', ovRollen, 'q']);
    } else {
      if (txt) say('Das Dirigentenpult. Darauf liegt eine Partitur, aber der Taktstock fehlt.');
      L.push(['Zurück', () => zurueck(), 'q']);
    }
    return;
  }
  if (txt) say(o === 'saal' ? 'Die Sessel im Saal sind leer.' : o === 'geist' ? 'Das ist ein Geisterlicht. Im Programmheft steht mehr darüber.' : (ORTE[o].t || '') + (S.hand.length || S.st === 'fehlt' ? ' Er ist jetzt leer.' : ' Er ist leer.'));
  if (o === 'geist') L.push(['Programmheft', ovHeft]);
  L.push(['Zurück', () => zurueck(), 'q']);
}
function nehmen(d) {
  S.hand.push(d);
  save();
  g_('fund', { laut: 0.45 });
  sync();
  const q = DINGE[d];
  zurueck(() => ui(`<b>${gross1(q.a)} ${q.n} habt ihr dabei.</b> Zu welchem Instrument ${d === 'schlaegel' ? 'gehören sie' : d === 'bogen' ? 'gehört er' : 'gehört es'}?`));
}

/* ---------- Stromausfall und Tresor ---------- */
const RATE = { an: 0, h: [], t: [] };
function dunkelLos() {
  if (S.st !== 'fehlt') return;
  naechste('dunkel');
  if (!S.code) {
    do S.code = mischen([0, 1, 2, 3]);
    while (S.code.every((f, i) => f === i));
    S.scheibe = S.code.map(f => (f + 1 + zufall(3)) % 4);
    save();
  }
  g_('stromweg', { laut: 0.9 });
  lichtFuer(0.25);
  sync();
  setTimeout(
    () =>
      ov(
        '<h2>Stromausfall!</h2><p>Alles ist dunkel. Nur die Schilder über den Türen leuchten noch, und ihr habt eine Taschenlampe.</p><p>Vorn links steht ein kleiner <b>Tresor</b> mit vier Drehscheiben. Darin liegt etwas, das ihr für das Konzert braucht.</p><p>Da beginnt das Orchester im Dunkeln zu spielen, <b>eine Familie nach der anderen</b>. Merkt euch die Reihenfolge. Sie öffnet den Tresor.</p><div class="row"><button data-x="rate">Zuhören</button></div>',
        'schmal',
        1
      ),
    1700
  );
}
function rateStopp() {
  RATE.t.forEach(clearTimeout);
  RATE.h.forEach(r => r.stopp(0.25));
  RATE.h = [];
  RATE.t = [];
  RATE.an = 0;
}
const RD = (12 * 60) / 92 / 2; // zwei Takte zu drei Halben
function rateHoeren() {
  audio();
  rateStopp();
  soloStopp();
  RATE.an = 1;
  say('Hört zu. Welche Familie spielt zuerst, welche danach?');
  Promise.all(REG.flat().map(n => tonLaden(`reg_${n}_A`))).then(() => {
    if (!RATE.an) return;
    const t0 = AC.currentTime + 0.3;
    S.code.forEach((f, i) => {
      const F = [0, 0, 0, 0];
      F[f] = 1;
      RATE.h.push(abschnitt('A', F, t0 + i * (RD + 0.55), { dauer: RD + 0.3, stillstand: 1 }));
      RATE.t.push(setTimeout(() => RATE.an && say(`Familie ${i + 1} von 4`), (0.3 + i * (RD + 0.55)) * 1000));
    });
    RATE.t.push(
      setTimeout(() => {
        rateStopp();
        ui(mode === 'raum' ? 'Habt ihr die Reihenfolge? Dann geht zum Tresor. Ihr könnt auch noch einmal zuhören.' : 1);
      }, (0.6 + 4 * (RD + 0.55)) * 1000)
    );
    ui();
  });
}
function tresorUi(L, txt) {
  if (S.offen) {
    if (S.stab) {
      if (txt) say('Der Tresor ist offen und leer.');
      return L.push(['Zurück', () => zurueck(), 'q']);
    }
    if (txt) say('Die Tür ist auf. Darin liegt ein <b>Taktstock</b>.');
    return L.push(['Taktstock nehmen', stabNehmen]);
  }
  if (S.st !== 'dunkel') {
    if (txt) say('Ein alter Tresor mit vier Drehscheiben. Er ist verschlossen.');
    return L.push(['Zurück', () => zurueck(), 'q']);
  }
  if (txt) say('Dreht die vier Scheiben, bis oben die richtigen Zeichen stehen. Links beginnt es.');
  S.scheibe.forEach((f, i) => L.push([zeichen(f), () => scheibeDrehen(i), 'q rad f' + f, `Scheibe ${i + 1}: ${FAM[f]}, weiterdrehen`]));
  L.push(['Griff drehen', griff], [RATE.an ? 'Von vorn hören' : 'Zuhören', rateHoeren, 'q']);
}
const RAD = [0, 0, 0, 0]; // sichtbare Stellung, läuft der gewählten nach
function scheibeDrehen(i) {
  if (S.offen || S.st !== 'dunkel') return;
  S.scheibe[i] = (S.scheibe[i] + 1) % 4;
  RAD[i]++;
  save();
  g_('rast', { laut: 0.8 });
  const g = TUER.scheibe[i],
    a = g.rotation.y,
    z = radWinkel(RAD[i]);
  tw(0.22, k => (g.rotation.y = misch(a, z, ease(k))));
  ui();
}
const radWinkel = n => (-n * PI) / 2;
let griffZu = 0;
function griff() {
  if (S.offen || griffZu) return;
  griffZu = 1;
  const g = TUER.griff,
    ok = S.scheibe.every((f, i) => f === S.code[i]);
  if (!ok) {
    g_('zu', { laut: 0.7 });
    tw(0.5, k => (g.rotation.y = 0.32 * Math.sin(k * PI * 3) * (1 - k)), () => (griffZu = 0));
    const n = S.scheibe.filter((f, i) => f === S.code[i]).length;
    say(n ? `Der Griff klemmt. ${n === 1 ? 'Eine Scheibe steht' : ['', '', 'Zwei Scheiben stehen', 'Drei Scheiben stehen'][n]} schon richtig.` : 'Der Griff klemmt. Hört noch einmal genau hin.');
    return;
  }
  rateStopp();
  g_('riegel', { laut: 0.9 });
  acts([]);
  say('');
  tw(0.8, k => (g.rotation.y = -1.35 * ease(k)), () => {
    S.offen = 1;
    save();
    sync();
    tw(1.5, k => (TUER.g.rotation.z = -1.95 * ease(k)), () => {
      griffZu = 0;
      ui(1);
    });
  });
}
function stabNehmen() {
  S.stab = 1;
  save();
  g_('fund', { laut: 0.55 });
  sync();
  acts([]);
  say('<b>Der Taktstock!</b> Damit zeigt man dem Orchester, wann und wie es spielen soll.');
  setTimeout(() => {
    g_('schalter', { laut: 0.9 });
    naechste('plan');
    lichtFuer(1.2);
    zurueck(() =>
      ov(
        '<h2>Das Licht ist wieder da</h2><p>Alles ist bereit: zwölf Instrumente, die Noten und ein Taktstock. Es fehlt nur noch jemand, der dirigiert. <b>Das macht ihr.</b></p><p>Gespielt wird ein Rondeau von Henry Purcell. Es hat fünf Teile: <b>A B A C A</b>. Entscheidet am Dirigentenpult, welche Familie in welchem Teil spielt.</p><div class="row"><button data-x="zumPult">Zum Dirigentenpult</button></div>',
        'schmal',
        1
      )
    );
  }, 1900);
}

/* ---------- Zurück in den Raum ---------- */
function zurueck(done) {
  if (typeof done !== 'function') done = null;
  if (KO.an) return konzertAbbruch();
  if (busy) return done && setTimeout(() => zurueck(done), 120);
  soloStopp();
  if (mode === 'raum') return done && done();
  BEI = null;
  if (mode === 'pult') {
    mode = 'raum';
    blickLesen();
    ui(1);
    return done && done();
  }
  nahWeg(() => {
    ui(1);
    done && done();
  });
  ui();
}

/* ---------- Antippen ---------- */
function antippen(id) {
  if (id.startsWith('i_')) {
    const n = id.slice(2);
    if (S.st === 'applaus') return ui(1);
    if (beiI(n)) return kannSpielen(n) ? solo(n) : stumm1(n);
    return zuInstrument(n);
  }
  if (id.startsWith('rad')) return scheibeDrehen(+id[3]);
  if (id === 'griff') return griff();
  if (id.startsWith('d_')) {
    const d = id.slice(2);
    if (d === 'taktstock') return stabNehmen();
    return BEI && BEI.o === ORT_VON[d] ? nehmen(d) : zuOrt(ORT_VON[d]);
  }
  if (id.startsWith('programm')) return heftNehmen(+id[8]);
  if (id.startsWith('n_')) return zuNoten(id.slice(2));
  if (id === 'partitur') {
    if (!BEI || BEI.o !== 'dpult') return zuOrt('dpult');
    return S.stab && !BEI.lesen && ab('plan') ? ovPlanen() : undefined;
  }
  if (BEI && BEI.o === id) return;
  zuOrt(id);
}
function tipp(x, y) {
  if (!S.on || SCH.an) return;
  if (GANG.an) return eile();
  if (mode === 'pult') return konzertTipp(x, y);
  if (busy) return;
  const id = was(x, y);
  if (id) return antippen(id);
  if (mode === 'raum') {
    if (S.st === 'applaus') return;
    bodenTipp(x, y);
  }
}
/* Trefferflächen einmal anlegen */
function trefferBauen() {
  const box = (a, b) => new THREE.Box3(V(...a), V(...b));
  ALLE.forEach(n => {
    const k = ORCH[n].kasten.clone().expandByScalar(0.05);
    if (n === 'triangel') k.expandByScalar(0.05);
    treffer('i_' + n, ORCH[n].g, k, { pri: 0.15 });
  });
  const ding = (id, o, a, b, p) => {
    const g = new THREE.Group(),
      q = INFO.orte[o];
    g.position.set(q[0], q[1], q[2]);
    g.rotation.z = (q[3] * PI) / 180;
    WELT.add(g);
    treffer(id, g, box(a, b), p);
    return g;
  };
  ding('koffer1', 'koffer1', [-0.42, -0.18, 0], [0.42, 0.3, 0.4]);
  ding('koffer2', 'koffer2', [-0.28, -0.15, 0], [0.28, 0.25, 0.34]);
  ding('tresor', 'tresor', [-0.3, -0.3, 0], [0.3, 0.25, 0.7]);
  ding('geist', 'geist', [-0.1, -0.1, 0], [0.1, 0.1, 1.75]);
  const dp = new THREE.Group();
  dp.matrixAutoUpdate = false;
  dp.matrix.copy(DPM);
  WELT.add(dp);
  treffer('partitur', dp, box([-0.36, -0.03, -0.08], [0.36, 0.36, 0.02]), { pri: 0.05 });
  blaetterBauen();
  /* Scheiben und Griff liegen vor der Tür */
  const im = () => BEI && BEI.o === 'tresor' && !S.offen;
  TUER.scheibe.forEach((g, i) => treffer('rad' + i, TUER.g, new THREE.Box3().setFromCenterAndSize(g.position.clone(), V(0.106, 0.09, 0.12)), { pri: 0.4, wann: im }));
  treffer('griff', TUER.g, new THREE.Box3().setFromCenterAndSize(TUER.griff.position.clone(), V(0.2, 0.12, 0.2)), { pri: 0.4, wann: im });
  Object.keys(ORT_VON).forEach(d => {
    const b = new THREE.Box3();
    LOSE[d].g.updateMatrixWorld(true);
    LOSE[d].g.traverse(c => {
      if (!c.isMesh) return;
      const e = grenzen(c).clone().multiplyScalar(c.scale.x),
        p = c.position.clone().add(c.parent.position);
      if (c.parent.parent === LOSE[d].g || c.parent === LOSE[d].g) b.union(new THREE.Box3(p.clone().sub(e), p.clone().add(e)));
    });
    treffer('d_' + d, LOSE[d].g, b.expandByScalar(0.03), { pri: 0.5, wann: () => liegt(d) });
  });
  treffer('d_taktstock', LOSE.taktstock.g, box([-0.2, -0.05, -0.04], [0.24, 0.05, 0.05]), { pri: 0.5, wann: () => S.offen && !S.stab });
}
/* Pultblatt, Partitur, lose Dinge an ihre Orte */
function dingeLegen() {
  const n = (62 * PI) / 180;
  DPM.makeTranslation(0, 0.86, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(PI))
    .multiply(new THREE.Matrix4().makeTranslation(0, 0.15 * Math.sin(n) + 0.024, 0.98))
    .multiply(new THREE.Matrix4().makeRotationX(PI / 2 + n));
  const L = (d, o, x, y, z, rz, kipp) => {
    const g = LOSE[d].g,
      m = new THREE.Matrix4();
    if (o) {
      const q = INFO.orte[o];
      m.makeTranslation(q[0], q[1], q[2]).multiply(new THREE.Matrix4().makeRotationZ((q[3] * PI) / 180));
    }
    m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationZ(rz));
    if (kipp) m.multiply(kipp);
    g.matrixAutoUpdate = false;
    g.matrix.copy(m);
  };
  const Ry = a => new THREE.Matrix4().makeRotationY(a);
  L('bogen', 'koffer1', 0, -0.01, 0.0735, PI / 2 + 0.05, Ry(PI / 2));
  L('mundstueck', 'koffer2', 0.03, -0.01, 0.0785, 0.5, Ry(0.09));
  L('schlaegel', null, SITZORT[0], SITZORT[1], SITZORT[2] + 0.0185, 0.22, Ry(0.03));
  L('taktstock', 'tresor', -0.02, 0.0, 0.106, -0.12, null);
  const b = LOSE.blatt.g;
  b.matrixAutoUpdate = false;
  b.matrix.copy(DPM).multiply(new THREE.Matrix4().makeTranslation(-0.305, 0.17, -0.0074)).multiply(new THREE.Matrix4().makeRotationY(PI)).multiply(new THREE.Matrix4().makeRotationZ(1.32));
  /* Partitur auf dem Dirigentenpult */
  const pf = blattForm(new THREE.PlaneGeometry(0.54, 0.3)),
    pu = pf.attributes.uv;
  for (let i = 0; i < pu.count; i++) pu.setY(i, 1 - pu.getY(i)); // das Bild zählt von oben
  const p = new THREE.Mesh(pf, stoffPapier(BLD.partitur, PAPIERLICHT, 1));
  p.matrixAutoUpdate = false;
  p.matrix.copy(DPM).multiply(new THREE.Matrix4().makeTranslation(0, 0.162, -0.0085)).multiply(new THREE.Matrix4().makeRotationY(PI));
  WELT.add(p);
  LOSE.partitur = { n: 'partitur', g: p, AC: PAPIERLICHT, probe: 'pult' };
  /* Programmhefte liegen auf zwei leeren Stühlen */
  [[0, 0.02, -0.02, 0.35, 'violine'], [2, -0.01, 0.0, -0.3, 'koffer1']].forEach(([i, x, y, w, probe], k) => {
    const g = new THREE.Group(),
      AC_ = { value: Array.from({ length: 6 }, () => V(0.1, 0.1, 0.1)) },
      d = new THREE.Mesh(blattForm(new THREE.BoxGeometry(0.148, 0.229, 0.0035)), stoffPapier(weiss, AC_)),
      t = new THREE.Mesh(blattForm(new THREE.PlaneGeometry(0.148, 0.229)), stoffPapier(BLD.programm, AC_));
    t.position.z = 0.0021;
    g.add(d, t);
    g.applyMatrix4(mat(INFO.leer[i]).multiply(new THREE.Matrix4().makeTranslation(x, y, 0.4645)).multiply(new THREE.Matrix4().makeRotationZ(w)));
    WELT.add(g);
    LOSE['programm' + k] = { n: 'programm', g, AC: AC_, probe };
    treffer('programm' + k, g, new THREE.Box3(V(-0.11, -0.15, -0.02), V(0.11, 0.15, 0.06)), { pri: 0.35 });
  });
}
function blattForm(g) {
  const n = g.attributes.position.count,
    voll = (a, k, w) => g.setAttribute(a, new THREE.BufferAttribute(new Uint8Array(n * k).fill(w), k, true));
  g.setAttribute('uvH', g.attributes.uv);
  g.setAttribute('uvL', g.attributes.uv);
  voll('ton', 3, 216);
  voll('ao', 1, 255);
  return g;
}
/* zum Stuhl gehen, das Heft in die Hand nehmen und aufschlagen */
function heftNehmen(k) {
  const o = V(0, 0, 0).setFromMatrixPosition(LOSE['programm' + k].g.matrix),
    von = mat(INFO.leer[k ? 2 : 0]),
    st = V(k ? -0.55 : 0.62, -0.75, 0).applyMatrix4(von),
    auf = () => {
      BEI = { o: 'programm' };
      heftDanach = () => {
        BEI = null;
        mode === 'raum' ? ui(1) : zurueck();
      };
      ovHeft();
    };
  soloStopp();
  if (busy) return;
  if (mode !== 'raum') return zurueck(() => heftNehmen(k));
  gehe(st.x, st.y, B(o.x, o.y, o.z), auf);
}
/* kleine Lichtpunkte: Hier liegt etwas */
const FUNKEL = {};
function funkelBauen() {
  Object.keys(ORT_VON).concat('taktstock').forEach(d => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: BLD.schein, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, color: '#ffe2a6', toneMapped: false }));
    s.position.setFromMatrixPosition(LOSE[d].g.matrix);
    s.position.z += 0.06;
    s.raycast = () => {};
    WELT.add(s);
    FUNKEL[d] = s;
  });
}
function funkelTakt(zt) {
  for (const d in FUNKEL) {
    const an = d === 'taktstock' ? S.offen && !S.stab : liegt(d),
      s = FUNKEL[d],
      ab_ = CAM.position.distanceTo(B(s.position.x, s.position.y, s.position.z)),
      w = Math.pow(0.5 + 0.5 * Math.sin(zt * 2.1 + s.position.x), 3);
    s.material.opacity += ((an ? (0.25 + 0.75 * w) * klemm((ab_ - 0.7) / 1.2, 0, 1) : 0) - s.material.opacity) * 0.15;
    s.scale.setScalar(0.1 + 0.055 * ab_ * (0.7 + 0.3 * w));
  }
}
/* Alles im Raum auf den Spielstand bringen */
function sync() {
  ALLE.forEach(n => ORCH[n].sitz !== S.sitz[n] && !ORCH[n].flug && hinsetzen(n, S.sitz[n]));
  const fehlt = d => S.st === 'fehlt' && !S.da[d];
  ORCH.violine.bogen.visible = !fehlt('bogen');
  ORCH.trompete.teile.mundstueck.visible = !fehlt('mundstueck');
  ORCH.klarinette.teile.rohrblatt.visible = !fehlt('blatt');
  ORCH.pauke.schl.forEach(g => (g.visible = !fehlt('schlaegel')));
  ORCH.pauke.weg = fehlt('schlaegel');
  Object.keys(ORT_VON).forEach(d => (LOSE[d].g.visible = liegt(d)));
  LOSE.taktstock.g.visible = !!((S.offen && !S.stab) || KO.an);
  if (!griffZu) {
    TUER.g.rotation.z = S.offen ? -1.95 : 0;
    TUER.griff.rotation.y = S.offen ? -1.35 : 0;
  }
  TUER.scheibe.forEach((g, i) => {
    if (RAD[i] % 4 !== S.scheibe[i]) RAD[i] = S.scheibe[i];
    if (!TW.length) g.rotation.y = radWinkel(RAD[i]);
  });
  LI.neu = 1;
}
/* Licht passend zum Stand */
function lichtFuer(d = 1.2) {
  const s = S.st;
  LI.zusatz = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  if (s === 'sitz') S.fam.forEach((v, f) => v && (LI.zusatz[4 + f] = 5));
  TASCHE.an = s === 'dunkel' ? 1 : s === 'sitz' ? 0.85 : 0;
  licht(s === 'sitz' ? 'nacht' : s === 'dunkel' ? 'dunkel' : KO.an ? 'konzert' : 'probe', d);
}

/* ---------- Hilfe, Einstieg ---------- */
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
  if (e) e.textContent = `Jede Person wählt eine Farbe: ${PN.slice(0, S.n).join(', ')}. Oben links steht, wer das iPad bedient und wer das letzte Wort hat. Danach wechselt ihr.`;
  OV.querySelectorAll('[data-x=n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === S.n));
}
function ovIntro() {
  const grob = matchMedia('(pointer: coarse)').matches;
  ov(
    `<h1>Das Geisterorchester</h1><p>Heute Abend soll hier ein Konzert stattfinden. Doch auf den Stühlen sitzt niemand. Nur eine einzige Lampe brennt, das Geisterlicht. Die Instrumente schweben über den Stühlen, und einige sind am falschen Platz gelandet.</p><p><b>Rettet das Konzert!</b> Bringt das Orchester in Ordnung, findet, was fehlt, und dirigiert am Schluss selbst.</p><p><b>Ziehen</b> dreht den Blick. <b>Tippt</b> ihr ein Instrument an, geht ihr hin. Tippt ihr auf den Boden, geht ihr dorthin. ${grob ? 'Mit zwei Fingern oder einem Doppeltipp' : 'Mit dem Mausrad oder einem Doppelklick'} holt ihr alles näher heran.</p>
    <p>Wie viele seid ihr?</p><div class="row">${[2, 3, 4].map(n => `<button class="q" data-x="n" data-n="${n}" aria-pressed="${S.n === n}">${n}</button>`).join('')}</div><p id="rt"></p><div class="kopfh"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20v-3a11 11 0 0 1 22 0v3"/><rect x="3.5" y="18.5" width="6" height="9" rx="2.6"/><rect x="22.5" y="18.5" width="6" height="9" rx="2.6"/></svg><p><b>Am besten mit Kopfhörern,</b> zu mehreren mit einem Verteiler. Dann hört ihr, aus welcher Richtung ein Instrument spielt.</p><button class="q" data-x="probe">Hörprobe</button></div><div class="row fussz"><button data-x="start">Auf die Bühne</button>${KT_KNOPF}</div>`,
    '',
    1
  );
  rollenText();
}
let neuArm = 0;
/* für die Lehrkraft: alles davor gilt als gelöst */
function springe(st) {
  const i = STUFEN.indexOf(st);
  konzertStopp();
  schlussStopp();
  rateStopp();
  soloStopp();
  familieStopp();
  if (i > 0) {
    ALLE.forEach(n => {
      S.name[n] = 1;
      S.sitz[n] = n;
    });
    S.fam = [1, 1, 1, 1];
  } else {
    const f = fresh();
    Object.assign(S, { name: {}, sitz: f.sitz, fam: f.fam });
  }
  S.hand = [];
  S.da = i > 2 ? { bogen: 1, mundstueck: 1, blatt: 1, schlaegel: 1 } : {};
  if (i >= 3 && !S.code) S.code = [2, 0, 3, 1];
  if (i === 3) S.scheibe = S.code.map(f => (f + 1) % 4);
  S.offen = S.stab = i > 3 ? 1 : 0;
  if (i > 3) S.scheibe = S.code.slice();
  if (i > 4 && !planOk()) {
    S.plan = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 1], [1, 1, 0, 0], [1, 1, 1, 1]];
    S.laut = [0, 1, 2, 0, 2];
  }
  S.st = st;
  S.on = 1;
  save();
  ovZu();
  GANG.an = 0;
  TW.length = 0;
  busy = 0;
  griffZu = 0;
  BEI = null;
  mode = 'raum';
  aufsPodest();
  VOR.k = 0;
  sync();
  lichtFuer(1.2);
  ui(1);
}
function aufsPodest(rueck) {
  STEH.x = 0;
  STEH.y = -0.12;
  yaw = rueck ? PI : 0;
  pitch = -0.04;
  camP.copy(B(0, -0.12, 0.2 + AUGE));
  camQ.copy(Q(pitch, yaw));
}
const OVX = {
  kt: () => {
    konzertStopp();
    soloStopp();
    rateStopp();
    save();
    try {
      parent.postMessage({ kt: 'raum-zu' }, '*');
    } catch (e) {}
  },
  zu: () => {
    ovZu();
    ui();
  },
  zu1: () => {
    ovZu();
    ui(1);
  },
  start: () => {
    S.on = 1;
    save();
    ovZu();
    ui(1);
  },
  n: b => {
    S.n = +b.dataset.n;
    save();
    rollenText();
    role();
  },
  /* Hörprobe: erst links, dann rechts */
  probe: b => {
    (OVX.pr || []).forEach(h => h.stopp(0.2));
    OVX.pr = [spiele('solo_violine', { ort: B(-2.6, 1.2, 1.2), laut: 1 }), spiele('solo_cello', { ort: B(2.6, 1.2, 1), laut: 1, wann: 5.2 })];
    b.closest('.kopfh').querySelector('p').innerHTML = '<b>Zuerst spielt links ein Instrument, dann rechts ein anderes.</b> Stellt so laut, dass ihr beide gut hört.';
    b.textContent = 'Noch einmal';
  },
  heft: () => {
    const v = !S.on;
    ovZu();
    heftDanach = v ? ovIntro : null;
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
  platz: b => {
    ovZu();
    zuInstrument(wer(b.dataset.n));
  },
  tausche: b => tauscheZu(b.dataset.n),
  stimmton,
  schwingt: b => schwingt(+b.dataset.w, b),
  lupeNoch: () => LU && lupeStart(LU.d, $('lc')),
  lupeWeiter,
  rate: () => {
    ovZu();
    ui();
    rateHoeren();
  },
  zumPult: () => {
    ovZu();
    zuOrt('dpult');
  },
  sprung: b => springe(b.dataset.s),
  neu: b => {
    if (!neuArm) {
      neuArm = 1;
      b.textContent = 'Wirklich neu starten?';
      return;
    }
    neuArm = 0;
    const n = S.n;
    S = Object.assign(fresh(), { n });
    save();
    springe('sitz');
    S.on = 0;
    save();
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
OV.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-x]')) {
    e.preventDefault();
    OVX[e.target.dataset.x](e.target);
  }
});
$('back').onclick = () => zurueck();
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

/* ---------- Plan der Aufführung ---------- */
const PEGEL = [0.16, 0.5, 0.84]; // leise, mittellaut, laut auf dem Regler von 0 bis 1
const gleich = (a, b) => a.every((v, i) => !v === !b[i]);
function planFehler() {
  for (let i = 0; i < 5; i++) {
    const p = S.plan[i],
      T = `Im ${i + 1}. Teil (${TEILN[i]})`;
    if (!p.some(x => x)) return `${T} spielt noch niemand. Wählt mindestens eine Familie.`;
    if (!p[0] && !p[1] && !p[2]) return `${T} spielt nur das Schlagwerk. Es hat keine Melodie. Wählt noch eine Familie dazu.`;
  }
  if (gleich(S.plan[0], S.plan[2])) return 'Das erste und das zweite A sind gleich besetzt. Wählt für eines davon andere Familien.';
  return '';
}
const planOk = () => !planFehler();
const PLAYZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
function ovPlanen() {
  hoerStopp();
  const z = i => {
    const fest = i === 4;
    return `<div class="pz t${TEILN[i]}"><button class="pt" data-x="planHoer" data-i="${i}" aria-label="Teil ${i + 1}, ${TEILN[i]}, anhören"><b>${TEILN[i]}</b>${PLAYZ}</button><div class="pf">${[0, 1, 2, 3].map(f => `<button class="fw f${f}" data-x="planFam" data-i="${i}" data-f="${f}" aria-pressed="${!!S.plan[i][f]}" ${fest ? 'disabled' : ''} aria-label="${FAM[f]} im Teil ${i + 1}">${zeichen(f)}</button>`).join('')}</div><div class="pd">${[0, 1, 2].map(l => `<button data-x="planLaut" data-i="${i}" data-l="${l}" aria-pressed="${S.laut[i] === l}" aria-label="${LAUT[l]}"><i>${LAUTZ[l]}</i></button>`).join('')}</div></div>`;
  };
  blattOv(
    `<h2>Unsere Fassung</h2><p class="mi">Welche Familie spielt in welchem Teil, und wie laut? Tippt links auf einen Buchstaben, dann hört ihr den Anfang.</p><div class="planb"><div class="pz kopfz"><span></span><div class="pf">${FAM.map((n, f) => `<span class="f${f}">${n}</span>`).join('')}</div><div class="pd"><span>Lautstärke</span></div></div>${[0, 1, 2, 3, 4].map(z).join('')}</div><p class="mi klein2"><b>Im letzten A spielen alle.</b> Das heißt Tutti. Die ersten beiden A sollen verschieden klingen.</p><p class="meld" id="meld" role="status"></p>`,
    '<button data-x="planFertig">Fertig</button><button class="q" data-x="planPartitur">Partitur ansehen</button><button class="q" data-x="planZu">Später weiter</button>',
    { name: 'Plan der Aufführung', cls: 'planbl', fest: 1 }
  );
}
const HOER = { r: null, i: -1, t: 0 };
function hoerStopp() {
  if (HOER.r) HOER.r.stopp(0.15);
  clearTimeout(HOER.t);
  HOER.r = null;
  HOER.i = -1;
  document.querySelectorAll('.pz.hoert').forEach(e => e.classList.remove('hoert'));
}
const pegelWerte = l => ({ g: Math.pow(10, misch(-15, 0, l) / 20), f: 1700 * Math.pow(9, l) });
function planHoer(i) {
  const neu = HOER.i !== i;
  hoerStopp();
  if (!neu) return;
  if (!S.plan[i].some(x => x)) return ($('meld').textContent = 'Wählt zuerst mindestens eine Familie aus.');
  $('meld').textContent = '';
  audio();
  HOER.i = i;
  document.querySelectorAll('.pz')[i + 1].classList.add('hoert');
  Promise.all([0, 1, 2, 3].filter(f => S.plan[i][f]).flatMap(f => REG[f].map(n => tonLaden(`reg_${n}_${TEILN[i]}`)))).then(() => {
    if (HOER.i !== i) return;
    const w = pegelWerte(PEGEL[S.laut[i]]),
      g = AC.createGain();
    g.gain.value = w.g;
    g.connect(AUS);
    HOER.r = abschnitt(TEILN[i], S.plan[i], AC.currentTime + 0.1, { dauer: TEIL_S / 2, ziel: g, filter: w.f, stillstand: 1 });
    HOER.t = setTimeout(hoerStopp, TEIL_S * 500 + 300);
  });
}

/* ---------- Dirigieren ---------- */
const KO = { an: 0, T0: 0, teil: -2, regs: [], c: [], l: 0.5, sum: [], z: 0, bus: null, lp: null };
const SCHLAG = 60 / 92; // eine Halbe
/* Wer führt den Taktstock, wer gibt welcher Familie den Einsatz? */
const AUFGABE = { 2: [[0, 1, 2, 3]], 3: [[0, 3], [1, 2]], 4: [[0], [1], [2, 3]] };
const DEN_FAM = ['den Streichern', 'den Holzbläsern', 'den Blechbläsern', 'dem Schlagwerk'];
function ovRollen() {
  hoerStopp();
  const p = k => (S.role + k) % S.n,
    pt = k => `<i style="background:${PCOL[p(k)]}"></i>`;
  ov(
    `<h2>Wer übernimmt was?</h2><ul class="rollen"><li>${pt(0)}<span><b>${PN[p(0)]}</b> führt den Taktstock und bestimmt die <b>Lautstärke</b>: Finger auf das Bild legen, nach oben ziehen für lauter, nach unten für leiser.</span></li>${AUFGABE[S.n].map((F, k) => `<li>${pt(k + 1)}<span><b>${PN[p(k + 1)]}</b> gibt ${F.length === 4 ? 'allen Familien' : und(F.map(f => DEN_FAM[f]))} den <b>Einsatz</b>.</span></li>`).join('')}</ul><p>Vor jedem Teil leuchten die Familien auf, die gleich spielen sollen. Zählt mit: eins, zwei, drei. <b>Tippt genau auf die nächste Eins.</b> Ohne Einsatz bleibt eine Familie still.</p><div class="row"><button data-x="konzertLos">Konzert beginnen</button><button class="q" data-x="rollenTausch">Rollen tauschen</button><button class="q" data-x="zu">Noch nicht</button></div>`,
    'schmal'
  );
}
function konzertLos() {
  ovZu();
  audio();
  soloStopp();
  const los = () => {
    mode = 'pult';
    BEI = null;
    KO.an = 1;
    KO.teil = -2;
    KO.T0 = 0;
    KO.regs = [];
    KO.c = [0, 1, 2, 3, 4].map(() => [null, null, null, null]);
    KO.sum = [0, 1, 2, 3, 4].map(() => ({ n: 0, d: 0, b: 0 }));
    KO.l = 0.5;
    ALLE.forEach(still);
    KO.bus = AC.createGain();
    KO.lp = AC.createBiquadFilter();
    KO.lp.type = 'lowpass';
    KO.bus.connect(KO.lp);
    KO.lp.connect(AUS);
    pegelSetzen(1);
    acts([]);
    say('');
    sync();
    lichtFuer(2);
    ui();
    wach(1);
    const v = B(0, innerWidth < innerHeight ? -0.12 : -0.62, 1.95);
    fly(v, lookQ(v, B(0, 4.1, 0.75)), 1.4);
    regLaden().then(() => {
      if (!KO.an) return;
      KO.T0 = AC.currentTime + 1.5 + 3 * SCHLAG;
      KO.teil = -1;
    });
  };
  const hin = () => gehe(0, -0.12, B(0, 4.1, 1), los);
  mode === 'raum' ? (Math.hypot(STEH.x, STEH.y + 0.12) < 0.3 ? los() : hin()) : zurueck(hin);
}
function pegelSetzen(gleich_) {
  const w = pegelWerte(KO.l),
    t = AC.currentTime;
  if (gleich_) {
    KO.bus.gain.value = w.g;
    KO.lp.frequency.value = w.f;
  } else {
    KO.bus.gain.setTargetAtTime(w.g, t, 0.06);
    KO.lp.frequency.setTargetAtTime(w.f, t, 0.06);
  }
}
/* Leiste oben, Regler rechts, Einsätze unten */
function konzertUi() {
  const k = $('konz');
  k.hidden = false;
  $('top').hidden = $('bot').hidden = true;
  $('kteile').innerHTML = TEILN.map((t, i) => `<li class="t${t}" data-i="${i}"><b>${t}</b><span>${[0, 1, 2, 3].filter(f => S.plan[i][f]).map(f => zeichen(f, 'f' + f)).join('')}</span><i>${LAUTZ[S.laut[i]]}</i><u></u></li>`).join('');
  $('kfam').innerHTML = FAM.map((n, f) => {
    const w = AUFGABE[S.n].findIndex(F => F.includes(f)) + 1;
    return `<button class="ein f${f}" data-f="${f}" aria-label="Einsatz ${n}"><s style="background:${PCOL[(S.role + w) % S.n]}"></s>${zeichen(f)}<span>${n}</span></button>`;
  }).join('');
}
const kfamSetz = (f, c) => {
  const b = $('kfam').children[f];
  if (b && b.dataset.c !== c) {
    b.dataset.c = c;
    b.className = `ein f${f} ${c}`;
  }
};
function einsatz(f) {
  if (!KO.an || !KO.T0) return;
  const t = AC.currentTime - KO.T0,
    i = Math.floor(t / TEIL_S),
    j = i + 1;
  if (j >= 0 && j < 5 && t > j * TEIL_S - 3.3 * SCHLAG && S.plan[j][f] && KO.c[j][f] == null) return einsatzGeben(j, f, t - j * TEIL_S);
  if (i >= 0 && i < 5 && S.plan[i][f] && KO.c[i][f] == null) return einsatzGeben(i, f, t - i * TEIL_S);
  const b = $('kfam').children[f];
  b.classList.remove('nein');
  void b.offsetWidth;
  b.classList.add('nein');
}
function einsatzGeben(j, f, d) {
  KO.c[j][f] = d;
  familieAuf(j, f);
}
function familieAuf(j, f) {
  const r = KO.regs[j];
  if (!r || !r.fam[f]) return;
  r.fam[f].g.gain.setTargetAtTime(1, AC.currentTime, 0.035);
  REG[f].forEach(n => SPIELER[n].forEach(i => spielt(i, NOTEN[TEILN[j]][i], KO.T0 + j * TEIL_S, VIERTEL, () => AC.currentTime)));
}
const DYN = { y: null };
function dynSetzen(l) {
  KO.l = klemm(l, 0, 1);
  pegelSetzen();
}
window.fingerRunter = e => {
  if (KO.an) DYN.y = e.clientY;
};
window.fingerZug = (e, dx, dy) => {
  if (!KO.an) return false;
  dynSetzen(KO.l - (dy / Math.min(innerHeight, 700)) * 2.1);
  return true;
};
function konzertTipp(x, y) {
  const id = was(x, y);
  if (id && id.startsWith('i_')) einsatz(INFO.familie[id.slice(2)]);
}
$('kfam').addEventListener('pointerdown', e => {
  const b = e.target.closest('button');
  if (!b) return;
  e.preventDefault();
  audio();
  einsatz(+b.dataset.f);
});
$('kfam').addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && !e.repeat && einsatz(+e.target.dataset.f));
{
  /* Regler rechts: auch direkt zu ziehen */
  const d = $('kdyn'),
    setz = e => {
      const r = d.getBoundingClientRect();
      KO.an && dynSetzen(1 - (e.clientY - r.top - 14) / (r.height - 28));
    };
  let an = 0;
  d.addEventListener('pointerdown', e => {
    an = 1;
    d.setPointerCapture(e.pointerId);
    setz(e);
  });
  d.addEventListener('pointermove', e => an && setz(e));
  d.addEventListener('pointerup', () => (an = 0));
  d.addEventListener('pointercancel', () => (an = 0));
}
addEventListener('keydown', e => {
  if (!KO.an) return;
  if ('1234'.includes(e.key) && e.key) einsatz(+e.key - 1);
  if (e.key === 'ArrowUp') dynSetzen(KO.l + 0.08);
  if (e.key === 'ArrowDown') dynSetzen(KO.l - 0.08);
});
$('kab').onclick = () => konzertAbbruch();
const STAB = { m: new THREE.Matrix4(), x: 0, y: 0 };
function konzertTakt(dt) {
  if (!KO.an) return;
  const los = KO.T0 > 0,
    t = los ? AC.currentTime - KO.T0 : -9,
    i = los ? Math.floor(t / TEIL_S) : -1;
  if (los) {
    /* nächsten Teil rechtzeitig bereitlegen */
    const j = i + 1;
    if (j < 5 && !KO.regs[j] && t > j * TEIL_S - 1.3) {
      KO.regs[j] = abschnitt(TEILN[j], S.plan[j], KO.T0 + j * TEIL_S, { zu: 1, ziel: KO.bus, stillstand: 1 });
      KO.c[j].forEach((d, f) => d != null && familieAuf(j, f));
    }
    if (i !== KO.teil) {
      KO.teil = i;
      [...$('kteile').children].forEach((e, k) => (e.className = `t${TEILN[k]} ${k < i ? 'war' : k === i ? 'ist' : ''}`));
      if (i >= 5) return konzertEnde();
    }
    if (i >= 0 && i < 5) {
      $('kteile').children[i].lastElementChild.style.width = ((t / TEIL_S - i) * 100).toFixed(1) + '%';
      if (t - i * TEIL_S > 2.5 * SCHLAG) {
        const s = KO.sum[i],
          d = KO.l - PEGEL[S.laut[i]];
        s.n++;
        s.d += d;
        s.b += Math.abs(d);
      }
    }
    const bald = j < 5 && t > j * TEIL_S - 3.3 * SCHLAG;
    for (let f = 0; f < 4; f++) {
      const neu = bald && S.plan[j][f],
        jetzt = i >= 0 && i < 5 && S.plan[i][f];
      kfamSetz(f, neu ? (KO.c[j][f] == null ? 'bald' : 'da') : jetzt ? (KO.c[i][f] == null ? 'los' : 'an') : 'aus');
    }
    const z = bald ? j : klemm(i, 0, 4);
    $('kdyn').style.setProperty('--ziel', PEGEL[S.laut[z]]);
    const s = Math.floor(t / SCHLAG),
      n = ((s % 3) + 3) % 3;
    if (s !== KO.z) {
      KO.z = s;
      [...$('kschlag').children].forEach((e, k) => e.classList.toggle('an', k === n && t > -3 * SCHLAG - 0.05));
    }
    $('ksag').textContent = t < 0 ? (t > -3 * SCHLAG - 0.05 ? 'Es geht los!' : 'Gleich zählt der Taktstock einmal bis drei.') : bald ? (j === 4 ? 'Gleich spielen alle!' : `Gleich kommt Teil ${TEILN[j]}.`) : '';
  }
  $('kdyn').style.setProperty('--l', KO.l.toFixed(3));
  ALLE.forEach(n => (ORCH[n].dyn = 0.55 + 0.75 * KO.l));
  /* Taktstock folgt der Schlagfigur, kleine Bewegung leise, große laut */
  const g = LOSE.taktstock.g,
    [hx, hy] = los ? handWeg(t / SCHLAG + 300) : [0, 0.08],
    gr = 0.5 + 1.0 * KO.l,
    kl = innerWidth < innerHeight ? 0.62 : 1;
  STAB.x += (hx * gr * kl - STAB.x) * (1 - Math.exp(-dt * 40));
  STAB.y += (hy * gr - STAB.y) * (1 - Math.exp(-dt * 40));
  const p = V(0.13 * kl + STAB.x, -0.17 + STAB.y, -0.62),
    r = V(-0.2 + STAB.x * 1.2, 0.42 + STAB.y * 1.6, -0.8).normalize(),
    u = V(0, 1, 0).cross(r).normalize(),
    w = r.clone().cross(u);
  STAB.m.makeBasis(r, u, w).setPosition(p);
  const k = new THREE.Matrix4().compose(camP, camQ, V(1, 1, 1)).multiply(STAB.m);
  g.matrixAutoUpdate = false;
  g.matrix.copy(WELT.matrixWorld).invert().multiply(k);
}
function konzertStopp() {
  KO.regs.forEach(r => r && r.stopp(0.3));
  KO.regs = [];
  KO.T0 = 0;
  KO.an = 0;
  $('konz').hidden = true;
  $('top').hidden = $('bot').hidden = false;
  ALLE.forEach(n => {
    still(n);
    ORCH[n].dyn = 1;
  });
  wach(0);
  hoerStopp();
  if (mode === 'pult') {
    mode = 'raum';
    aufsPodest();
  }
}
function konzertAbbruch() {
  konzertStopp();
  sync();
  dingeLegenStab();
  lichtFuer(1);
  ui('Das Konzert ist unterbrochen. Ihr könnt noch einmal beginnen oder den Plan ändern.');
}
const dingeLegenStab = () => (LOSE.taktstock.g.visible = !!(S.offen && !S.stab));
function konzertEnde() {
  S.rueck = [0, 1, 2, 3, 4].map(i => {
    const s = KO.sum[i];
    return { c: KO.c[i].slice(), d: s.n ? +(s.d / s.n).toFixed(3) : 0, b: s.n ? +(s.b / s.n).toFixed(3) : 1, p: S.plan[i].slice(), l: S.laut[i] };
  });
  S.konzerte++;
  konzertStopp();
  dingeLegenStab();
  S.st = 'applaus';
  S.role++;
  save();
  applausLos();
}

/* ---------- Applaus, Verbeugung, Vorhang ---------- */
const SCH = { an: 0, t: [], h: null };
function schlussStopp() {
  SCH.t.forEach(clearTimeout);
  SCH.t = [];
  if (SCH.h) SCH.h.stopp(0.4);
  SCH.h = null;
  SCH.an = 0;
}
const spaeter = (f, s) => SCH.t.push(setTimeout(f, s * 1000));
function applausLos() {
  schlussStopp();
  mode = 'raum';
  BEI = null;
  aufsPodest();
  sync();
  LI.zusatz.fill(0);
  TASCHE.an = 0;
  licht('konzert', 0.1);
  SCH.h = spiele('g_applaus', { laut: 0.55, wann: 0.5, ort: B(0, -7, 0.8) });
  ui(1);
}
function umdrehen() {
  if (busy || SCH.an) return;
  acts([]);
  say('');
  licht('applaus', 2.4);
  if (!SCH.h || SCH.h.tot) SCH.h = spiele('g_applaus', { laut: 0.7, ort: B(0, -7, 0.8) });
  const y0 = yaw,
    y1 = PI,
    p0 = pitch;
  busy++;
  tw(ruhig() ? 0.05 : 2.6, k => {
    yaw = misch(y0, y1, ease(k));
    pitch = misch(p0, -0.06, ease(k));
    camQ = Q(pitch, yaw);
  }, () => {
    busy--;
    say('Alle Sessel sind leer, und trotzdem klatscht der ganze Saal. <b>Verbeugt euch!</b>');
    acts([['Verbeugen', verbeugen]]);
  });
}
function verbeugen() {
  if (busy || SCH.an) return;
  SCH.an = 1;
  busy++;
  acts([]);
  say('');
  ui();
  const h2 = spiele('g_applaus', { laut: 1.05, ort: B(0, -6, 0.8), ab: 1.2 });
  const p0 = pitch,
    c0 = camP.clone();
  tw(ruhig() ? 0.05 : 3.4, k => {
    const s = Math.sin(PI * klemm(k * 1.15, 0, 1));
    pitch = p0 - 0.95 * s;
    camP.copy(c0).add(V(0, -0.34 * s, 0.22 * s));
    camQ = Q(pitch, yaw);
  }, () => {
    camP.copy(c0);
    /* Vorhang zu, der Applaus klingt dumpf dahinter, nur das Geisterlicht bleibt */
    g_('vorhang', { laut: 0.9 });
    licht('nacht', 6.5);
    tw(ruhig() ? 0.05 : 5.2, k => (VOR.k = 1 - Math.pow(1 - k, 1.6)), () => {
      if (SCH.h) SCH.h.stopp(2.4);
      h2.stopp(2.4);
      /* Der Blick wandert zurück auf die leere Bühne, dort brennt nur noch das Geisterlicht */
      spaeter(() => {
        const [p, z] = SCHLUSSBLICK();
        fly(p, lookQ(p, z), 4.2, () => {
          busy--;
          SCH.an = 0;
          S.ende = 1;
          S.st = 'frei';
          save();
          ovEnde();
        });
      }, 1.2);
    });
  });
}
/* Das Geisterlicht steht im Hochformat über dem Wort „Ende“, sonst links daneben */
const SCHLUSSBLICK = () => (innerWidth < innerHeight ? [B(-0.45, -2.2, 1.75), B(-1.4, 0.41, 0.2)] : innerWidth > 1.75 * innerHeight ? [B(0.1, -1.65, 1.75), B(0, 2.6, 1.2)] : [B(0, -2.2, 1.75), B(-0.3, 2.6, 1.2)]);
function ovEnde() {
  ovFrei();
  document.body.classList.add('liest');
  OV.innerHTML = `<div class="endbg"></div><div class="endek" role="dialog" aria-modal="true" aria-label="Ende"><p class="ew">Ende</p><i class="el"></i><p class="ez">Das Geisterorchester hat gespielt. Ihr habt es dirigiert.</p><p class="ed">Das Geisterlicht brennt weiter, bis morgen wieder jemand auf die Bühne kommt.</p><div class="leistu"><button data-x="programm">Unser Programm</button><button class="q" data-x="nochmal">Noch einmal dirigieren</button><button class="q" data-x="umsehen">Auf der Bühne umsehen</button>${KT_KNOPF}</div></div>`;
  OV.className = 'ov klar';
  OV.hidden = false;
  ovFest = 1;
  endLoch();
  setTimeout(endLoch, 120);
}
/* Rund um die Glühlampe bleibt das Bild hell */
function endLoch() {
  const e = OV.querySelector('.endbg');
  if (!e || !HOF.s) return;
  CAM.updateMatrixWorld();
  const p = HOF.s.getWorldPosition(V(0, 0, 0)).project(CAM),
    m = `radial-gradient(circle at ${Math.round((p.x + 1) * 50 * 10) / 10}% ${Math.round((1 - p.y) * 50 * 10) / 10}%,transparent 14px,rgba(0,0,0,.45) 60px,#000 190px)`;
  e.style.maskImage = m;
  e.style.webkitMaskImage = m;
}
addEventListener('resize', () => setTimeout(endLoch, 250));
/* Rückmeldung in einem Satz je Teil */
function rueckSatz(r) {
  const F = [0, 1, 2, 3].filter(f => r.p[f]),
    ohne = F.filter(f => r.c[f] == null),
    spaet = F.filter(f => r.c[f] != null && r.c[f] > 0.9 * SCHLAG),
    E = ohne.length ? (ohne.length === F.length ? 'kein Einsatz, es blieb still' : `kein Einsatz für ${und(ohne.map(f => FAM[f]))}`) : spaet.length ? `Einsatz etwas spät: ${und(spaet.map(f => FAM[f]))}` : 'Einsätze pünktlich',
    D = ohne.length === F.length ? '' : r.b < 0.2 ? ', Lautstärke wie geplant' : r.d > 0.12 ? ', lauter als geplant' : r.d < -0.12 ? ', leiser als geplant' : ', Lautstärke wechselnd';
  return E + D + '.';
}
function ovProgramm() {
  const R_ = S.rueck;
  blattOv(
    `<p class="zo">Konzert heute Abend</p><h2>Rondeau</h2><p class="mi">Henry Purcell (1659–1695), aus „Abdelazer“<br>Fassung und Leitung: ${und(PN.slice(0, S.n))}</p><div class="satzl">${TEILN.map((t, i) => {
      const p = R_ ? R_[i].p : S.plan[i],
        F = [0, 1, 2, 3].filter(f => p[f]);
      return `<div><p class="z"><b>${t}</b>${F.length === 4 ? 'Tutti' : und(F.map(f => FAM[f]))}<i></i><em>${LAUT[R_ ? R_[i].l : S.laut[i]]}</em></p>${R_ ? `<p class="feder">${rueckSatz(R_[i])}</p>` : ''}</div>`;
    }).join('')}</div>`,
    '<button data-x="fragen">Rückseite: vier Fragen</button><button class="q" data-x="ende">Zurück</button>',
    { name: 'Unser Programm' }
  );
}
function ovFragen() {
  blattOv(`<h2>Zum Weiterdenken</h2><ol>${FRAGEN.map(f => `<li>${f}</li>`).join('')}</ol>`, '<button data-x="programm">Vorderseite</button><button class="q" data-x="ende">Zurück</button>', { name: 'Rückseite des Programms' });
}
function vorhangAuf() {
  if (VOR.k <= 0) return;
  g_('vorhang', { laut: 0.6 });
  const k0 = VOR.k;
  tw(ruhig() ? 0.05 : 3, k => (VOR.k = k0 * (1 - ease(k))));
}
/* Bildschirm wach halten, solange gespielt wird */
let wacht = null;
async function wach(an) {
  try {
    if (an && navigator.wakeLock) wacht = await navigator.wakeLock.request('screen');
    else if (!an && wacht) {
      wacht.release();
      wacht = null;
    }
  } catch (e) {}
}
Object.assign(OVX, {
  planHoer: b => planHoer(+b.dataset.i),
  planFam: b => {
    const i = +b.dataset.i,
      f = +b.dataset.f;
    S.plan[i][f] = S.plan[i][f] ? 0 : 1;
    b.setAttribute('aria-pressed', !!S.plan[i][f]);
    save();
    $('meld').textContent = '';
    if (HOER.i === i) hoerStopp();
  },
  planLaut: b => {
    const i = +b.dataset.i;
    S.laut[i] = +b.dataset.l;
    b.parentNode.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b));
    save();
    if (HOER.i === i) hoerStopp();
  },
  planFertig: () => {
    const f = planFehler();
    if (f) {
      g_('falsch', { laut: 0.4 });
      return ($('meld').textContent = f);
    }
    hoerStopp();
    if (S.st === 'plan') naechste('konzert');
    ovZu();
    ovRollen();
  },
  /* Plan weglegen und auf die Partitur sehen, mit zwei Fingern näher heran */
  planPartitur: () => {
    hoerStopp();
    ovZu();
    if (BEI) BEI.lesen = 1;
    ui(1);
  },
  planZu: () => {
    hoerStopp();
    ovZu();
    zurueck();
  },
  rollenTausch: () => {
    S.role++;
    save();
    role();
    ovRollen();
  },
  konzertLos,
  programm: ovProgramm,
  fragen: ovFragen,
  ende: ovEnde,
  nochmal: () => {
    ovZu();
    aufsPodest();
    vorhangAuf();
    lichtFuer(2);
    sync();
    zuOrt('dpult');
  },
  umsehen: () => {
    ovZu();
    aufsPodest();
    vorhangAuf();
    lichtFuer(2);
    sync();
    ui(1);
  }
});

/* ---------- Bildschleife ---------- */
let halt = 0,
  letzt = 0,
  zt = 0,
  guete = 0,
  langsam = 0,
  takte = [];
const GUETE = KLEIN ? [2.5, 2, 1.5, 1.25, 1] : [2, 1.5, 1.25, 1];
function resize() {
  const w = innerWidth,
    h = innerHeight;
  R.setPixelRatio(DPR);
  R.setSize(w, h, false);
  CAM.aspect = w / h;
  CAM.updateProjectionMatrix();
}
function gueteSetzen(i) {
  guete = i;
  DPR = Math.min(devicePixelRatio || 1, GUETE[i]);
  resize();
}
addEventListener('resize', () => {
  resize();
  if (mode === 'nah' && BEI) {
    const b = innerWidth / innerHeight,
      tv = Math.tan((60 * PI) / 360);
    NAH.r0 = NAH.r = Math.max(NAH.hoch / 2 / (tv * freiHoehe()), NAH.breit / 2 / (tv * b)) * 1.12;
    NAH.max = Math.max(NAH.r * 1.7, 1.2);
  }
});
/* Ruckelt es, wird das Bild etwas gröber gerechnet */
function messen(now) {
  takte.push(now);
  if (takte.length < 50) return;
  const ms = (takte[49] - takte[0]) / 49;
  takte = [];
  langsam = ms > 38 ? langsam + 1 : 0;
  if (langsam >= 2 && guete < GUETE.length - 1) {
    langsam = 0;
    gueteSetzen(guete + 1);
  }
}
function schrittZeit(dt) {
  zt += dt;
  U.zeit.value = zt;
  kameraTakt(dt);
  blattTakt();
  konzertTakt(dt);
  orchTakt(dt, zt);
  lichtTakt(dt);
  lampeTakt(dt);
  beiwerkTakt();
  funkelTakt(zt);
  ohren();
}
const malen = () => R.render(SC, CAM);
function rahmen(now) {
  if (halt) return;
  messen(now);
  schrittZeit(Math.min(0.1, (now - letzt) / 1000));
  letzt = now;
  malen();
}

/* ---------- Laden ---------- */
function fortschritt(k) {
  const b = $('balken');
  if (b) b.style.width = Math.round(k * 100) + '%';
}
const stoffPapier = (t, AC_, tinte) => {
  const m = stoff({ def: ['WUERFEL', 'BILD'], bild: t, rau: 0.9, spek: 0.2, AC: AC_, tinte });
  m.side = THREE.DoubleSide;
  return m;
};
const PAPIERLICHT = { value: Array.from({ length: 6 }, () => V(0.1, 0.1, 0.1)) };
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
    await Promise.all(['700 40px Alegreya', '400 40px Alegreya', 'italic 400 40px Alegreya', '600 40px Caveat', '700 34px "Alegreya Sans"'].map(f => Promise.race([document.fonts.load(f), new Promise(r => setTimeout(r, 2500))])));
  } catch (e) {}
  const k = KLEIN ? '_k' : '',
    [info, buf, noten, stimmen, partitur, holzT, holzN, geige, bass, b1, b2, b3, s1, s2, s3, e1, e2, e3] = await Promise.all([
      z(text('raum.json')),
      z(text('raum_form.json').then(j => auspacken(bytes(j.d), j.n))),
      z(text('noten.json')),
      z(textur('noten.webp', { grau: 1, aniso: 8 })),
      z(textur('partitur.webp', { grau: 1, aniso: 8 })),
      z(textur('holz.webp', { wdh: 1, aniso: 8 })),
      z(textur('holz_n.webp', { wdh: 1, aniso: 4 })),
      z(textur('geige.webp', { aniso: 4 })),
      z(textur('bass.webp', { aniso: 4 })),
      ...['Buehne_1', 'Buehne_2', 'Buehne_3', 'Saal_1', 'Saal_2', 'Saal_3'].map(q => z(textur(`l_${q}${k}.jpg`, { aniso: 2 }))),
      ...[1, 2, 3].map(q => z(textur(`e_${q}.png`, { mip: 0, wdh: 1 })))
    ]);
  Object.assign(NOTEN, noten);
  BLD.noten = stimmen;
  BLD.partitur = partitur;
  U.holzT.value = holzT;
  U.holzN.value = holzN;
  HOLZTEX.geige = geige;
  HOLZTEX.bass = bass;
  const v3 = a => a.map(q => V(...q));
  KARTEN.Buehne = { t: [b1, b2, b3], m: v3(info.mass.Buehne) };
  KARTEN.Saal = { t: [s1, s2, s3], m: v3(info.mass.Saal) };
  EV.u.e1.value = e1;
  EV.u.e2.value = e2;
  EV.u.e3.value = e3;
  v3(info.mass.pano).forEach((q, i) => EV.u['m' + (i + 1)].value.copy(q));
  spiegelBauen();
  bilderBauen();
  probenLaden(info);
  saalBauen(info, buf);
  hindernisse();
  dingeLegen();
  beiwerk();
  trefferBauen();
  funkelBauen();
  Object.values(LOSE).forEach(l => probeSetz(l, l.probe));
  /* Töne kommen nach, sobald die erste Berührung den Ton freigibt */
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
  gueteSetzen(0);
  laden()
    .then(() => {
      if (S.st === 'konzert' && !planOk()) S.st = 'plan';
      sync();
      lichtFuer(0.01);
      ui(1);
      letzt = performance.now();
      R.setAnimationLoop(rahmen);
      if (IM_KT)
        try {
          parent.postMessage({ kt: 'raum-da' }, '*');
        } catch (e) {}
      setTimeout(() => {
        const l = $('load');
        l.style.opacity = 0;
        setTimeout(() => l.remove(), 900);
        S.on ? fortsetzen() : ovIntro();
      }, 250);
    })
    .catch(e => {
      console.error(e);
      $('load').innerHTML = `<div class="ohne3d"><p><b>Der Konzertsaal ließ sich nicht laden.</b></p><p>Prüft die Verbindung und ladet die Seite neu.</p>${KT_KNOPF}</div>`;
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
  konzertStopp();
  save();
  setTimeout(() => grafikWeg && ov('<h2>Der Saal ist eingeschlafen</h2><p>Das Gerät hat die 3D-Grafik angehalten, meist sind dann viele Apps offen. Euer Spielstand ist gesichert.</p><div class="row"><button data-x="neuladen">Weiterspielen</button></div>', 'schmal', 1), 1500);
});
cv.addEventListener('webglcontextrestored', () => location.reload());
OVX.neuladen = () => location.reload();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save();
    if (KO.an) konzertAbbruch();
    soloStopp();
    rateStopp();
  }
});
/* Haken für die Tests */
window.__g = {
  get S() { return S; }, set S(v) { S = v; },
  get mode() { return mode; }, set mode(v) { mode = v; }, get busy() { return busy; }, get BEI() { return BEI; }, get camP() { return camP; }, get camQ() { return camQ; },
  THREE, SC, CAM, R, U, WELT, V, B, ORCH, LOSE, TUER, INFO: () => INFO, STIMMUNG, LI, EICH, STUFE, C, EV, KARTEN, VOR, KO, SCH, RATE, NAH, NAHI, GANG, STEH, TASCHE, TREFF, PUF, LADEN, NOTEN, OVX, PROBE, DPM, ORTE, FUNKEL, FED, LEUCHT, HT, AC: () => AC,
  licht, lichtFuer, sync, ui, gehe, zurueck, zuInstrument, zuOrt, zuNoten, BLATT, antippen, raten, familie, tauschen, tauscheZu, ovPlatz, ovLupe, ovPlanen, ovRollen, konzertLos, konzertEnde, einsatz, dynSetzen, applausLos, umdrehen, verbeugen, ovEnde, ovProgramm, ovHeft, heftBlatt, springe, schrittZeit, malen, gueteSetzen, resize, was, wegSuchen, freieStelle, LEHR, ov, ovZu, solo, spielt, abschnitt, regLaden, rateHoeren, griff, scheibeDrehen, boden, spiegelMalen, probenMischen, ZL, lupeStart, lupeStopp,
  blick: (p, l) => { mode = 'raum'; camP.copy(B(...p)); camQ.copy(lookQ(camP, B(...l))); blickLesen(); },
  halt: k => { halt = k; },
  skip: () => { let n = 0; while ((TW.length || GANG.an) && n++ < 400) schrittZeit(0.1); }
};
