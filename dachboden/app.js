/* Der Dachboden der Paukistin · Prototyp eines 3D-Raums für den Klangtresor
   Notentext: Haydn, Sinfonie Nr. 94, 2. Satz, T. 1–24, 1. Violine, dazu 2. Violine T. 21–22 (geprüft an der Partitur IMSLP 933685).
   Aufnahme: Boston Symphony Orchestra, Serge Koussevitzky, 1929 (archive.org, Haydn_Symphony_No_94_Surprise), Ausschnitt ab 6:11.
   In der EU gemeinfrei, in den USA bis Ende 2029 geschützt. Ersatz ohne fremde Rechte: die nachgebaute Fassung (haydnSyn), wählbar im Lehrkraftfenster oder mit #nachbau.
   Drei Fassungen aus derselben Quelle: src (Entwicklung), art (Artefakt, three.js vom CDN), dist (eine Datei, offline). Siehe build.py. */
import * as THREE from './three.module.min.js';
const CLEF =
  'M1.504 -1.048C1.436 -1.324 1.364 -1.604 1.280 -1.876C1.656 -2.312 2.000 -2.760 2.000 -3.332C2.000 -3.784 1.752 -4.428 1.468 -4.764C1.456 -4.776 1.444 -4.776 1.428 -4.776C1.416 -4.776 1.400 -4.772 1.388 -4.764C1.012 -4.492 0.792 -4.056 0.792 -3.596C0.792 -3.388 0.796 -3.184 0.820 -2.976C0.852 -2.716 0.924 -2.460 1.000 -2.212C0.532 -1.672 0.008 -1.156 0.008 -0.448C0.008 0.360 0.588 1.048 1.340 1.048C1.464 1.048 1.580 1.036 1.696 1.016C1.708 1.140 1.712 1.260 1.712 1.384C1.712 1.456 1.708 1.532 1.704 1.604C1.680 2.000 1.436 2.368 1.052 2.368C0.856 2.368 0.688 2.264 0.584 2.108C0.624 2.124 0.664 2.132 0.708 2.132C0.916 2.132 1.088 1.960 1.088 1.752C1.088 1.528 0.924 1.340 0.708 1.340C0.472 1.340 0.260 1.520 0.260 1.752C0.260 2.188 0.608 2.540 1.040 2.540C1.512 2.540 1.844 2.108 1.872 1.628C1.876 1.552 1.880 1.472 1.880 1.396C1.880 1.256 1.872 1.116 1.860 0.976C1.964 0.944 2.064 0.900 2.152 0.832C2.448 0.608 2.580 0.296 2.580 -0.008C2.580 -0.540 2.176 -1.052 1.556 -1.052C1.540 -1.052 1.520 -1.048 1.504 -1.048ZM1.844 0.812C1.788 0.320 1.700 -0.140 1.604 -0.604C2.032 -0.560 2.296 -0.204 2.296 0.156C2.296 0.432 2.116 0.716 1.844 0.812ZM0.296 -0.112C0.296 -0.752 0.720 -1.240 1.148 -1.724C1.216 -1.492 1.276 -1.256 1.332 -1.024C0.924 -0.932 0.692 -0.588 0.692 -0.236C0.692 0.044 0.840 0.332 1.160 0.504C1.172 0.508 1.184 0.512 1.196 0.512C1.244 0.512 1.284 0.468 1.284 0.424C1.284 0.404 1.276 0.384 1.256 0.364C1.032 0.236 0.932 0.048 0.932 -0.128C0.932 -0.360 1.112 -0.572 1.428 -0.604C1.532 -0.128 1.624 0.344 1.680 0.852C1.572 0.868 1.464 0.876 1.352 0.876C0.812 0.876 0.296 0.428 0.296 -0.112ZM1.632 -4.180C1.696 -3.980 1.712 -3.884 1.712 -3.664C1.712 -3.160 1.448 -2.756 1.128 -2.368C1.056 -2.612 0.984 -2.848 0.984 -3.144C0.984 -3.584 1.236 -3.988 1.632 -4.180Z';
const $ = i => document.getElementById(i),
  PI = Math.PI;
/* Ältere iPads (vor iPadOS 16) kennen roundRect noch nicht. */
if (!CanvasRenderingContext2D.prototype.roundRect)
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(Array.isArray(r) ? r[0] : r || 0, w / 2, h / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
/* ---------- Musik: Daten ---------- */
const TONE = {
  // Farbe wie Boomwhackers, y = Notenzeile ab c' (Schritte)
  G3: { f: 196.0, c: '#12806a', n: 'G tief', y: -3 },
  B3: { f: 246.94, c: '#d3317f', n: 'H tief', y: -1 },
  C4: { f: 261.63, c: '#e02b26', n: 'C', y: 0 },
  D4: { f: 293.66, c: '#f08a1c', n: 'D', y: 1 },
  E4: { f: 329.63, c: '#f7d51d', n: 'E', y: 2 },
  F4: { f: 349.23, c: '#9bcb3b', n: 'F', y: 3 },
  'F#4': { f: 369.99, c: '#2f9e4a', n: 'Fis', y: 3 },
  G4: { f: 392.0, c: '#12806a', n: 'G', y: 4 },
  C5: { f: 523.25, c: '#e02b26', n: 'C hoch', y: 7 }
};
const KEYS = Object.keys(TONE);
const PHR = [
  // je zwei Takte, [Ton, Achtel]
  [
    ['C4', 1],
    ['C4', 1],
    ['E4', 1],
    ['E4', 1],
    ['G4', 1],
    ['G4', 1],
    ['E4', 2]
  ],
  [
    ['F4', 1],
    ['F4', 1],
    ['D4', 1],
    ['D4', 1],
    ['B3', 1],
    ['B3', 1],
    ['G3', 2]
  ],
  [
    ['C4', 1],
    ['C4', 1],
    ['E4', 1],
    ['E4', 1],
    ['G4', 1],
    ['G4', 1],
    ['E4', 2]
  ],
  [
    ['C5', 1],
    ['C5', 1],
    ['F#4', 1],
    ['F#4', 1],
    ['G4', 2],
    ['G3', 1]
  ]
];
const ALL = PHR.flat();
/* Der Schnipsel aus dem Koffer ist von Frau Donner neu abgeschrieben, und zwar aus der zweiten Violine, T. 21 und 22 (c′ c′ e′ e′ g′ g′ c″).
   Er endet auf dem hohen C statt auf E, bis die Gruppe den letzten Punkt mit Feder und Tinte verbessert (S.fix). */
const TWIN = PHR[2].map((x, j) => (j === 6 ? ['C5', 2] : x));
const LEITER = ['G3', 'B3', 'C4', 'D4', 'E4', 'F4', 'F#4', 'G4', 'C5'];
const punkteVon = (i, alt) => (i === 2 && (alt || !S.fix) ? TWIN : PHR[i]);
/* Zeitmarken in Sekunden. auf: Ausschnitt der Aufnahme von 1929, am Klang gemessen. syn: nachgebaute Fassung, aus dem Tempo gerechnet. */
const NB_E = 0.66; // nachgebaute Fassung: Dauer einer Achtel in Sekunden
const NB_T0 = 0.4; // Beginn von Takt 1
const nbBar = n => NB_T0 + (n - 1) * 4 * NB_E; // Beginn von Takt n
const CUES = {
  auf: {
    part: [
      [0.4, 11.0],
      [11.0, 21.4],
      [21.4, 32.2],
      [32.2, 43.0],
      [43.0, 53.3]
    ],
    first: [0.3, 21.3],
    fin: 43.3,
    close: [53.3, 63.6],
    bang: 41.23
  },
  syn: {
    part: [1, 5, 9, 13, 17].map(n => [nbBar(n) - (n === 1 ? 0.1 : 0), nbBar(n + 4)]),
    first: [0.3, nbBar(9)],
    fin: nbBar(17) + 0.6,
    close: [nbBar(21), nbBar(25) + 0.4],
    bang: nbBar(16) + 2 * NB_E
  }
};
/* Fassung für den Klangtresor: ohne die Aufnahme von 1929, das Orchester klingt nachgebaut. Die alten Aufnahmen der anderen Kassetten bleiben. */
const FREI = true;
/* aus dem Klangtresor heraus geöffnet (…#kt): Knöpfe für den Rückweg */
const IM_KT = /^#kt$/i.test(location.hash);
const KT_KNOPF = IM_KT ? '<button class="q" data-x="kt">Zurück zum Klangtresor</button>' : '';
let BUFERR = 0; // 1, wenn sich die Aufnahme nicht laden ließ
const synth = () => FREI || S.klang === 'syn' || BUFERR === 1;
/* die anderen Kassetten: alte Aufnahmen, solange nicht „nachgebaut“ gewählt ist */
const synthK = () => S.klang === 'syn' || (!FREI && BUFERR === 1);
const cue = () => (synth() ? CUES.syn : CUES.auf);
const TAPES = [
  {
    id: 'mozart',
    rec: 1,
    k: 'Wolfgang Amadeus Mozart',
    t: 'Eine kleine Nachtmusik',
    j: '1787',
    c: '#3f6f8f',
    bpm: 132,
    s: 'G4:1 r:.5 D4:.5 G4:1 r:.5 D4:.5 G4:.5 D4:.5 G4:.5 B4:.5 D5:1 r:1'
  },
  {
    id: 'beeth',
    rec: 1,
    k: 'Ludwig van Beethoven',
    t: 'Sinfonie Nr. 5',
    j: '1808',
    c: '#7a4a78',
    bpm: 150,
    s: 'r:.5 G4:.5 G4:.5 G4:.5 D#4:2 r:.5 F4:.5 F4:.5 F4:.5 D4:2'
  },
  {
    id: 'kaiser',
    rec: 1,
    k: 'Joseph Haydn',
    t: 'Streichquartett „Kaiser“',
    j: '1797',
    c: '#b98a2e',
    bpm: 66,
    s: 'G4:1.5 A4:.5 B4:1 A4:1 C5:1 B4:1 A4:.5 F#4:.5 G4:1 E5:1 D5:1 C5:1 B4:1 A4:1 B4:.5 G4:.5 D5:2'
  },
  { id: 'ok', k: 'Joseph Haydn', t: 'Sinfonie Nr. 94', j: '1791', c: '#a83a24' },
  {
    id: 'bach',
    rec: 1,
    k: 'Johann Sebastian Bach',
    t: 'Air',
    j: 'um 1730',
    c: '#4d8a4a',
    bpm: 40,
    s: 'F#5:4.5 B5:.5 G5:.25 E5:.25 D5:.25 C#5:.25 D5:.25 C#5:.75 B4:.25 A4:2'
  },
  {
    id: 'grieg',
    rec: 1,
    k: 'Edvard Grieg',
    t: 'Morgenstimmung',
    j: '1875',
    c: '#c9703a',
    bpm: 168,
    s: 'B4:1 G#4:1 F#4:1 E4:1 F#4:1 G#4:1 B4:1 G#4:1 F#4:1 E4:1 F#4:.5 G#4:.5 F#4:.5 G#4:.5 B4:1 G#4:1 B4:1 C#5:1 G#4:1 C#5:1 B4:3'
  }
];
const FORM = ['a', 'a′', 'a', 'a′', 'b'];
const PCOL = ['#e8634a', '#4aa3e8', '#f2b84b', '#7cc36a'];

/* ---------- Spielstand ---------- */
const KEY = 'klangtresor-dachboden-v1';
const fresh = () => ({
  on: 0,
  n: 4,
  real: 0,
  klang: 'auf',
  scr: [0, 0, 0, 0],
  cloth: 0,
  tape: null,
  hand: null,
  ord: [3, 0, 1, 2],
  flip: [0, 0, 0, 0],
  merged: 0,
  fix: 0, // Schnipsel aus dem Koffer verbessert
  feder: 0, // Feder und Tinte dabei
  twin: 0, // wie oft die Gruppe am falschen Schluss gescheitert ist
  zug: 0, // Zugabe: Stelle in der Partitur gefunden
  ohr: 1, // Hören mit Übergabe (Einstellung)
  hoer: 0, // welcher Teil beim Hören mit Übergabe dran ist (0 bis 4, 5 = frei)
  hin: 0, // Karte zum Hören mit Übergabe gesehen
  hb: 0, // wer in der ersten Hörrunde dran ist
  phr: 0,
  note: 0,
  played: 0,
  lock: [0, 0, 0, 0, 0],
  bang: 0,
  ready: 0,
  open: 0,
  role: 0,
  hint: {},
  seen: { door: 0, form: 0 },
  fails: 0,
  t: 0
});
let S = fresh();
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && o.on) S = Object.assign(fresh(), o);
} catch (e) {}
/* Spielstände aus der Fassung ohne den neu abgeschriebenen Schnipsel: dort war das Blatt schon ganz */
if (S.merged) S.fix = 1;
/* Klang über den Link wählen: …#nachbau oder …#aufnahme (gilt dann auf diesem Gerät) */
if (/^#nachbau$/i.test(location.hash)) S.klang = 'syn';
if (/^#aufnahme$/i.test(location.hash)) S.klang = 'auf';
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
};

/* ---------- Klang ---------- */
let AC,
  OUT,
  REV,
  BUF,
  src = null,
  srcT = 0,
  srcOff = 0,
  tapeStop = null;
function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    OUT = AC.createDynamicsCompressor();
    OUT.connect(AC.destination);
    const len = AC.sampleRate * 1.1,
      b = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const cv = AC.createConvolver();
    cv.buffer = b;
    REV = AC.createGain();
    REV.gain.value = 0.22;
    REV.connect(cv);
    cv.connect(OUT);
    toeneLaden();
    if (!FREI)
      (window.HAYDN ? Promise.resolve(Uint8Array.from(atob(window.HAYDN), c => c.charCodeAt(0)).buffer) : fetch('haydn.mp3').then(r => r.arrayBuffer()))
      .then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no)))
      .then(b => {
        BUF = b;
      })
      .catch(() => {
        BUFERR = 1;
        say('Die Aufnahme ließ sich nicht laden. Das Spiel nutzt die nachgebaute Fassung.');
      });
  }
  if (AC.state !== 'running') {
    try {
      const p = AC.resume();
      p && p.catch && p.catch(() => {});
    } catch (e) {}
  }
  return AC;
}
/* iPad: Ton erst nach einer Berührung, die als Nutzeraktion zählt (Loslassen, Klick, Taste). Auch bei Stummschaltung spielen. */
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
/* Aufgenommene Klänge: Schritte auf Dielen, knarrende Bretter, Gebälk, Wind am Dach. Mehrere Fassungen liegen hintereinander in einer Datei. */
const PUF = {},
  FACH = { gang: 0.55, diele: 0.9 };
let tonGeladen = 0;
function toeneLaden() {
  if (tonGeladen) return;
  tonGeladen = 1;
  ['gang', 'diele', 'balken', 'wind'].forEach(n =>
    datei('t_' + n + '.mp3')
      .then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no)))
      .then(b => {
        PUF[n] = b;
        if (n === 'wind') raumton();
      })
      .catch(() => {})
  );
}
/* o: teil, laut, pan (-1 links bis 1 rechts), hoehe, hall, wann, dumpf (Grenzfrequenz), schleife */
function klang(n, o = {}) {
  if (!AC || !PUF[n]) return null;
  const s = AC.createBufferSource(),
    g = AC.createGain(),
    t = AC.currentTime + (o.wann || 0);
  s.buffer = PUF[n];
  if (o.hoehe) s.playbackRate.value = o.hoehe;
  g.gain.value = o.laut == null ? 1 : o.laut;
  let z = g;
  s.connect(g);
  if (o.dumpf) {
    const f = AC.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.dumpf;
    z.connect(f);
    z = f;
  }
  if (o.pan != null && AC.createStereoPanner) {
    const q = AC.createStereoPanner();
    q.pan.value = o.pan;
    z.connect(q);
    z = q;
  }
  z.connect(OUT);
  if (o.hall) {
    const h = AC.createGain();
    h.gain.value = o.hall;
    z.connect(h);
    h.connect(REV);
  }
  if (o.schleife) {
    s.loop = true;
    s.loopStart = 0.2;
    s.loopEnd = 0.2 + o.schleife;
  }
  if (o.teil != null) s.start(t, o.teil * FACH[n], FACH[n] - 0.01);
  else s.start(t);
  return { s, g };
}
/* Raumton: leiser Wind am Dach, ab und zu arbeitet das Gebälk */
let RAUM = null,
  raumLaut = 1;
function raumton() {
  if (RAUM || !PUF.wind) return;
  RAUM = klang('wind', { laut: 0.0001, schleife: 20, dumpf: 1400 });
  if (!RAUM) return;
  RAUM.g.gain.setTargetAtTime(0.05 * raumLaut, AC.currentTime, 2);
  const knack = () => {
    setTimeout(
      () => {
        if (document.visibilityState === 'visible' && raumLaut > 0) klang('balken', { laut: 0.05 + Math.random() * 0.05, pan: Math.random() * 1.6 - 0.8, hall: 0.5, hoehe: 0.85 + Math.random() * 0.3 });
        knack();
      },
      (28 + Math.random() * 50) * 1000
    );
  };
  knack();
}
/* Wenn Musik läuft, tritt der Raumton zurück */
function raumLeise(v) {
  raumLaut = v;
  if (RAUM) RAUM.g.gain.setTargetAtTime(0.05 * v, AC.currentTime, 0.6);
}
const env = (g, t, a, peak, d) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
};
function osc(type, f, t, a, p, d, to) {
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  env(g, t, a, p, d);
  o.connect(g);
  g.connect(to || OUT);
  if (!to) g.connect(REV);
  o.start(t);
  o.stop(t + a + d + 0.05);
  return o;
}
function noise(t, d, p, f, q, type) {
  const n = Math.floor(AC.sampleRate * d),
    b = AC.createBuffer(1, n, AC.sampleRate),
    x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(),
    g = AC.createGain(),
    fl = AC.createBiquadFilter();
  s.buffer = b;
  fl.type = type || 'bandpass';
  fl.frequency.value = f;
  fl.Q.value = q || 1;
  env(g, t, 0.004, p, d * 0.9);
  s.connect(fl);
  fl.connect(g);
  g.connect(OUT);
  g.connect(REV);
  s.start(t);
}
function tube(k) {
  audio();
  const t = AC.currentTime,
    f = TONE[k].f;
  osc('sine', f, t, 0.004, 0.5, 0.75);
  osc('sine', f * 2.01, t, 0.003, 0.12, 0.3);
  osc('triangle', f * 3.02, t, 0.002, 0.05, 0.12);
  noise(t, 0.05, 0.3, f * 4, 1.2);
}
function timp(t, v) {
  const o = osc('sine', 104, t, 0.004, 0.95 * v, 1.8);
  o.frequency.setValueAtTime(104, t);
  o.frequency.exponentialRampToValueAtTime(97, t + 0.25);
  osc('sine', 147, t, 0.004, 0.35 * v, 0.9);
  osc('sine', 196, t, 0.004, 0.18 * v, 0.6);
  noise(t, 0.09, 0.7 * v, 420, 0.7);
}
function boom() {
  audio();
  timp(AC.currentTime, 1);
}
const sfx = {
  paper() {
    audio();
    const t = AC.currentTime;
    noise(t, 0.16, 0.16, 3600, 0.8);
    noise(t + 0.1, 0.2, 0.11, 5200, 0.8);
  },
  wood() {
    audio();
    const t = AC.currentTime;
    noise(t, 0.06, 0.5, 320, 2);
    noise(t + 0.04, 0.3, 0.08, 700, 6);
  },
  click() {
    audio();
    noise(AC.currentTime, 0.03, 0.4, 1900, 3);
  },
  good() {
    audio();
    [523.25, 659.26, 783.99, 1046.5].forEach((f, i) => osc('sine', f, AC.currentTime + i * 0.09, 0.01, 0.2, 0.9));
  },
  bad() {
    audio();
    osc('triangle', 146.8, AC.currentTime, 0.01, 0.25, 0.35);
  }
};
function stopTape() {
  if (src) {
    try {
      src.onended = null;
      src.stop();
    } catch (e) {}
    src = null;
  }
  if (tapeStop) {
    tapeStop();
    tapeStop = null;
  }
  playing = null;
}
let playing = null; // {from,to,cb}
const pos = () => (src ? srcOff + (AC.currentTime - srcT) - (AC.outputLatency || AC.baseLatency || 0) : -1);
function haydn(from, to, cb) {
  audio();
  stopTape();
  if (synth()) return haydnSyn(from, to, cb);
  if (!BUF) {
    say('Einen Moment, das Band wird gespult …');
    const w = () => (BUF || BUFERR ? haydn(from, to, cb) : setTimeout(w, 300));
    setTimeout(w, 300);
    return;
  }
  src = AC.createBufferSource();
  src.buffer = BUF;
  const g = AC.createGain();
  g.gain.value = 1.25;
  src.connect(g);
  g.connect(OUT);
  srcT = AC.currentTime + 0.05;
  srcOff = from;
  lastPos = -1;
  src.start(srcT, from, to - from);
  playing = { to };
  src.onended = () => {
    src = null;
    playing = null;
    cb && cb();
  };
}
/* ---------- Nachgebaute Fassung des Themas (T. 1 bis 24), frei von fremden Rechten ----------
   Je Takt eine Liste [Midi, Achtel], 0 = Pause. Erste Violine und Bass nach der Partitur (IMSLP 933685), Mittelstimme vereinfacht. */
const NB_A = [
  [
    [60, 1],
    [60, 1],
    [64, 1],
    [64, 1]
  ],
  [
    [67, 1],
    [67, 1],
    [64, 2]
  ],
  [
    [65, 1],
    [65, 1],
    [62, 1],
    [62, 1]
  ],
  [
    [59, 1],
    [59, 1],
    [55, 2]
  ],
  [
    [60, 1],
    [60, 1],
    [64, 1],
    [64, 1]
  ],
  [
    [67, 1],
    [67, 1],
    [64, 2]
  ],
  [
    [72, 1],
    [72, 1],
    [66, 1],
    [66, 1]
  ]
];
const NB_MEL = [
  ...NB_A,
  [
    [67, 2],
    [55, 1],
    [0, 1]
  ],
  ...NB_A,
  [
    [67, 1],
    [0, 3]
  ],
  [
    [65, 1],
    [55, 0.5],
    [0, 0.5],
    [64, 1],
    [55, 0.5],
    [0, 0.5]
  ],
  [
    [62, 1],
    [62, 1],
    [62, 0.5],
    [64, 0.5],
    [65, 0.5],
    [67, 0.5]
  ],
  [
    [69, 0.5],
    [55, 0.5],
    [67, 0.5],
    [55, 0.5],
    [65, 0.5],
    [55, 0.5],
    [64, 0.5],
    [55, 0.5]
  ],
  [
    [62, 1],
    [62, 1],
    [62, 1.5],
    [63, 0.5]
  ],
  [
    [64, 1],
    [64, 1],
    [67, 1],
    [67, 1]
  ],
  [
    [72, 1],
    [72, 1],
    [76, 2]
  ],
  [
    [74, 1],
    [74, 1],
    [71, 1],
    [69, 0.5],
    [71, 0.5]
  ],
  [
    [72, 1],
    [72, 1],
    [72, 1],
    [0, 1]
  ]
];
const NB_B = [
  [
    [48, 2],
    [0, 2]
  ],
  [
    [48, 2],
    [0, 2]
  ],
  [
    [41, 2],
    [0, 2]
  ],
  [
    [43, 2],
    [0, 2]
  ],
  [
    [36, 2],
    [0, 2]
  ],
  [
    [48, 2],
    [0, 2]
  ],
  [
    [45, 1],
    [0, 1],
    [50, 1],
    [0, 1]
  ]
];
const NB_BASS = [
  ...NB_B,
  [
    [43, 2],
    [0, 2]
  ],
  ...NB_B,
  [
    [43, 1],
    [0, 3]
  ],
  [
    [47, 2],
    [48, 2]
  ],
  [
    [43, 1],
    [43, 1],
    [43, 1],
    [0, 1]
  ],
  [
    [43, 2],
    [0, 2]
  ],
  [
    [43, 1],
    [43, 1],
    [43, 1],
    [0, 1]
  ],
  [
    [60, 1],
    [60, 1],
    [55, 1],
    [55, 1]
  ],
  [
    [52, 1],
    [52, 1],
    [48, 2]
  ],
  [
    [53, 1],
    [53, 1],
    [55, 1],
    [55, 1]
  ],
  [
    [48, 1],
    [48, 1],
    [48, 1],
    [0, 1]
  ]
];
/* Mittelstimme: Zweiklänge der zweiten Violine in T. 1 bis 7 und 9 bis 15, je [Achtelbeginn im Takt, Töne] */
const NB_M = [
  [[0, [55, 64]]],
  [[0, [55, 64]]],
  [[0, [57, 65]]],
  [[0, [59, 62]]],
  [[0, [55, 64]]],
  [[0, [55, 64]]],
  [
    [0, [57, 64]],
    [2, [57, 66]]
  ]
];
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function haydnSyn(from, to, cb) {
  const nodes = [],
    bus = AC.createGain(),
    lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2300;
  bus.gain.value = 0.9;
  bus.connect(lp);
  lp.connect(OUT);
  lp.connect(REV);
  const T0 = AC.currentTime + 0.08,
    at = x => T0 + (x - from),
    inside = x => x >= from - 0.02 && x < to - 0.02,
    put = (type, m, x, a, p, d) => nodes.push(osc(type, mf(m), at(x), a, p, d, bus));
  const voice = (bars, fn) =>
    bars.forEach((bar, i) => {
      let x = nbBar(i + 1);
      bar.forEach(([m, d]) => {
        if (m && inside(x)) fn(m, x, d * NB_E, i);
        x += d * NB_E;
      });
    });
  const leise = i => (i >= 8 && i < 16 ? 0.5 : 1); // Wiederholung im pianissimo
  voice(NB_MEL, (m, x, L, i) => {
    put('triangle', m, x, 0.02, 0.3 * leise(i), Math.max(0.3, L * 0.85));
    put('sawtooth', m, x, 0.03, 0.09 * leise(i), Math.max(0.22, L * 0.7));
  });
  voice(NB_BASS, (m, x, L, i) => {
    const zupf = i >= 8 && i < 16; // in der Wiederholung gezupft
    put('triangle', m, x, 0.01, (zupf ? 0.22 : 0.26) * (i >= 16 ? 0.9 : 1), zupf ? 0.45 : Math.max(0.4, L * 0.8));
    put('sine', m, x, 0.01, zupf ? 0.2 : 0.24, zupf ? 0.5 : Math.max(0.4, L * 0.8));
  });
  [0, 8].forEach(off =>
    NB_M.forEach((bar, i) =>
      bar.forEach(([e, ms]) => {
        const x = nbBar(off + i + 1) + e * NB_E;
        if (inside(x)) ms.forEach(m => put('triangle', m, x, 0.03, off ? 0.05 : 0.09, off ? 0.4 : 1.0));
      })
    )
  );
  const xb = CUES.syn.bang;
  if (inside(xb)) {
    [43, 55, 62, 67, 71, 79].forEach(m => {
      put('sawtooth', m, xb, 0.008, 0.34, 1.2);
      put('triangle', m, xb, 0.008, 0.5, 1.3);
    });
    timp(at(xb), 1);
  }
  srcT = T0;
  srcOff = from;
  lastPos = -1;
  const h = setTimeout(
    () => {
      src = null;
      playing = null;
      cb && cb();
    },
    (to - from) * 1000 + 150
  );
  src = {
    onended: null,
    stop() {
      clearTimeout(h);
      nodes.forEach(o => {
        try {
          o.stop();
        } catch (e) {}
      });
      setTimeout(() => {
        try {
          lp.disconnect();
        } catch (e) {}
      }, 60);
    }
  };
  playing = { to };
}
const NN = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, B: 11 };
function tune(T, cb) {
  audio();
  stopTape();
  const bus = AC.createGain(),
    lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  bus.gain.value = 0.8;
  bus.connect(lp);
  lp.connect(OUT);
  lp.connect(REV);
  let t = AC.currentTime + 0.1;
  const b = 60 / T.bpm;
  T.s.split(' ').forEach(x => {
    const [n, d] = x.split(':');
    if (n !== 'r') {
      const m = n.match(/([A-G]#?)(\d)/),
        f = 440 * Math.pow(2, (NN[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
      osc('triangle', f, t, 0.015, 0.34, Math.max(0.3, d * b * 1.1), bus);
      osc('sine', f * 2, t, 0.01, 0.07, 0.3, bus);
    }
    t += d * b;
  });
  playing = { syn: 1 };
  const h = setTimeout(
    () => {
      tapeStop = null;
      playing = null;
      cb && cb();
    },
    (t - AC.currentTime) * 1000 + 200
  );
  tapeStop = () => {
    clearTimeout(h);
    bus.gain.setTargetAtTime(0, AC.currentTime, 0.03);
  };
}

/* Alte Aufnahmen auf den anderen Kassetten; ohne Datei oder mit „nachgebaut“ klingt die erzeugte Fassung */
const KB = {};
function loadK(T) {
  if (!KB[T.id])
    KB[T.id] = (
      window.KASS
        ? Promise.resolve(Uint8Array.from(atob(window.KASS[T.id]), c => c.charCodeAt(0)).buffer)
        : fetch(`k_${T.id}.mp3`).then(r => {
            if (!r.ok) throw new Error('fehlt');
            return r.arrayBuffer();
          })
    ).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no)));
  return KB[T.id];
}
function record(T, cb) {
  audio();
  stopTape();
  let off = false;
  playing = { syn: 1 };
  tapeStop = () => {
    off = true;
  };
  loadK(T)
    .then(buf => {
      if (off) return;
      const n = AC.createBufferSource(),
        g = AC.createGain();
      n.buffer = buf;
      g.gain.value = 1.25;
      n.connect(g);
      g.connect(OUT);
      n.onended = () => {
        if (off) return;
        tapeStop = null;
        playing = null;
        cb && cb();
      };
      n.start();
      tapeStop = () => {
        off = true;
        try {
          n.stop();
        } catch (e) {}
      };
    })
    .catch(() => {
      delete KB[T.id];
      if (off) return;
      tapeStop = null;
      playing = null;
      tune(T, cb);
    });
}

/* ---------- Szene ---------- */
const cv = $('c');
/* Ohne 3D-Grafik (WebGL aus oder gesperrt, etwa auf verwalteten Schulgeräten) gibt es keinen Raum: klare Auskunft statt endlosem Laden */
function ohne3d() {
  const l = $('load');
  if (l) {
    l.innerHTML = `<div class="ohne3d"><p><b>Dieser Browser zeigt keine 3D-Grafik an.</b></p><p>Der Dachboden braucht WebGL. Auf manchen Schulgeräten ist das abgeschaltet. Auf einem iPad oder in einem anderen Browser klappt es meistens.</p>${KT_KNOPF}</div>`;
    const k = l.querySelector('[data-x=kt]');
    if (k) k.onclick = () => parent.postMessage({ kt: 'raum-zu' }, '*');
  }
  if (IM_KT)
    try {
      parent.postMessage({ kt: 'raum-ohne3d' }, '*');
    } catch (e) {}
}
let R;
try {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  ohne3d();
  throw e;
}
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFSoftShadowMap;
R.shadowMap.autoUpdate = false;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.12;
let DPR = Math.min(devicePixelRatio || 1, 2);
const SC = new THREE.Scene();
SC.background = new THREE.Color('#1a100a');
const CAM = new THREE.PerspectiveCamera(62, 1, 0.05, 40);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shade = () => {
  R.shadowMap.needsUpdate = true;
};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvas(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
}
function tex(c, rx, ry, data) {
  const t = new THREE.CanvasTexture(c);
  if (!data) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rx) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
  }
  return t;
}
/*HUELLE-A<*/
/* ---------- Dateien: Hülle aus Blender, Lichtkarten, Holzbilder ----------
   Die Raumhülle, ihr Licht und die Holzbilder sind vorab gerechnet und liegen als Dateien neben dem Spiel (in der Einzeldatei eingebettet). */
const DATEN = window.DATEN || null;
const datei = n =>
  DATEN
    ? Promise.resolve(Uint8Array.from(atob(DATEN[n]), c => c.charCodeAt(0)).buffer)
    : fetch(n).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n + ' ' + r.status))));
/* Handy: kleinere Bilder, damit der Speicher reicht */
const KLEIN = Math.min(innerWidth, innerHeight) < 600 || R.capabilities.maxTextureSize < 8192;
async function ladeBild(n) {
  const b = new Blob([await datei(n)], { type: n.endsWith('.jpg') ? 'image/jpeg' : n.endsWith('.png') ? 'image/png' : 'image/webp' });
  try {
    return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch (e) {
    return await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error(n));
      i.src = URL.createObjectURL(b);
    });
  }
}
/* o: wdh = kacheln, aniso, mip = 0 ohne Verkleinerungsstufen, farbe = Farbbild für die üblichen Stoffe (sonst Messwerte) */
function bildTex(bild, o = {}) {
  const t = new THREE.Texture(bild);
  t.flipY = false;
  t.colorSpace = o.farbe ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = o.mip !== 0;
  t.minFilter = o.mip === 0 ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  t.anisotropy = o.aniso ? Math.min(o.aniso, R.capabilities.getMaxAnisotropy()) : 1;
  t.wrapS = t.wrapT = o.wdh ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}
const G = {}; // alles Geladene, nach Dateiname ohne Endung
try {
  const k = KLEIN ? '_k' : '',
    T = (n, o) => ladeBild(n).then(b => (G[n.replace(/(_k)?\.\w+$/, '')] = bildTex(b, o))),
    J = n => datei(n).then(a => (G[n.replace(/\.\w+$/, '')] = JSON.parse(new TextDecoder().decode(a)))),
    holz = { wdh: 1, aniso: 8 },
    karte = { aniso: 4 };
  await Promise.all([
    J('d_huelle.json'),
    J('d_licht.json'),
    ...['dielen', 'bretter', 'balken'].flatMap(n => [T('d_' + n + k + '.webp', holz), T('d_' + n + '_n.webp', { wdh: 1, aniso: 4 })]),
    T('d_putz' + k + '.webp', { aniso: 4 }),
    T('d_ziegel.webp', { wdh: 1, aniso: 4 }),
    T('d_l_boden_d' + k + '.jpg', karte),
    T('d_l_boden_i.jpg', karte),
    T('d_l_huelle_d' + k + '.jpg', karte),
    T('d_l_huelle_i.jpg', karte),
    T('d_fenster.webp', { mip: 0 }),
    T('d_rundum.webp', { mip: 0 }),
    ...['eiche', 'dunkel', 'kiste', 'rahmen'].flatMap(n => [T('m_' + n + '.webp', { wdh: 1, aniso: 8, farbe: 1 }), T('m_' + n + '_h.webp', { wdh: 1, aniso: 4 })])
  ]);
} catch (e) {
  const l = $('load');
  if (l) l.innerHTML = '<div class="ohne3d"><p><b>Der Dachboden ließ sich nicht vollständig laden.</b></p><p>Bitte die Seite neu laden. Liegt das Spiel als Ordner vor, müssen alle Dateien beisammen bleiben.</p></div>';
  throw e;
}
/* Streulicht für Möbel und alles Bewegliche: Lichtproben im Raster, in Blender gerechnet.
   Je Probe sechs Richtungen (Würfel), als 3D-Bild nebeneinander. Jeder übliche Stoff liest dort, statt ein pauschales Himmelslicht zu bekommen. */
const VOL = (() => {
  const v = G.d_licht.vol,
    [nx, ny, nz] = v.n,
    roh = Uint8Array.from(atob(v.d), c => c.charCodeAt(0)),
    t = new THREE.Data3DTexture(roh, 6 * nx, ny, nz);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return {
    tex: { value: t },
    a: { value: new THREE.Vector3(...v.a) },
    b: { value: new THREE.Vector3(1 / (v.b[0] - v.a[0]), 1 / (v.b[1] - v.a[1]), 1 / (v.b[2] - v.a[2])) },
    h: { value: new THREE.Vector3(0.5 / nx, 0.5 / ny, 0.5 / nz) },
    k: { value: v.k }, // Maß der Proben
    s: { value: 1 }, // Stärke, wird beim Eichen gesetzt
    glanz: { value: 1 }
  };
})();
THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (sh) {
  sh.uniforms.uVol = VOL.tex;
  sh.uniforms.uVolA = VOL.a;
  sh.uniforms.uVolB = VOL.b;
  sh.uniforms.uVolH = VOL.h;
  sh.uniforms.uVolK = VOL.k;
  sh.uniforms.uVolS = VOL.s;
  sh.uniforms.uVolG = VOL.glanz;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
uniform highp sampler3D uVol; uniform vec3 uVolA, uVolB, uVolH; uniform float uVolK, uVolS, uVolG; varying vec3 vWP;
vec3 volLicht(vec3 n){
  vec3 p = clamp((vWP + n*.10 - uVolA)*uVolB, uVolH, 1. - uVolH), q = n*n;
  vec3 a = texture(uVol, vec3((p.x + (n.x > 0. ? 0. : 1.))/6., p.y, p.z)).rgb, b = texture(uVol, vec3((p.x + (n.y > 0. ? 2. : 3.))/6., p.y, p.z)).rgb, c = texture(uVol, vec3((p.x + (n.z > 0. ? 4. : 5.))/6., p.y, p.z)).rgb;
  vec3 l = q.x*a*a + q.y*b*b + q.z*c*c;
  return l*uVolK;
}`
    )
    .replace(
      '#include <lights_fragment_maps>',
      THREE.ShaderChunk.lights_fragment_maps
        .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '')
        .replace(
          '#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )',
          `vec3 volL = volLicht(inverseTransformDirection(geometryNormal, viewMatrix));
	irradiance += volL*uVolS*PI;
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )`
        ) + '\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n\tradiance *= clamp(dot(volL, vec3(.3, .6, .1))*uVolG, .1, 1.);\n#endif\n'
    );
};
/* Möbelholz: verleimte Lamellen mit Jahresringen, Poren und Gebrauchsspuren */
function woodMat(name, o) {
  o = o || {};
  const f = G['m_' + name].clone(),
    h = G['m_' + name + '_h'].clone();
  [f, h].forEach(t => {
    t.repeat.set(o.rx || 1, o.ry || 1);
    t.needsUpdate = true;
  });
  return new THREE.MeshStandardMaterial({ map: f, bumpMap: h, bumpScale: o.bump || 1.5, roughness: o.rough || 0.6, metalness: 0 });
}
/*>HUELLE-A*/
const M = {
  beam: woodMat('rahmen', { rough: 0.66, bump: 2.2 }),
  oak: woodMat('eiche', { rough: 0.56, bump: 0.7 }),
  dark: woodMat('dunkel', { rough: 0.42 }),
  chest: woodMat('kiste', { rough: 0.55, bump: 2 }),
  brass: new THREE.MeshStandardMaterial({ color: '#d2a044', metalness: 1, roughness: 0.27 }),
  copper: new THREE.MeshStandardMaterial({ color: '#c9683a', metalness: 1, roughness: 0.24 }),
  steel: new THREE.MeshStandardMaterial({ color: '#b9bcc0', metalness: 1, roughness: 0.32 }),
  iron: new THREE.MeshStandardMaterial({ color: '#2e2a28', metalness: 0.8, roughness: 0.5 }),
  black: new THREE.MeshStandardMaterial({ color: '#17161a', roughness: 0.46 }),
  cloth: new THREE.MeshStandardMaterial({ color: '#6d1f2b', roughness: 1 }),
  skin: new THREE.MeshStandardMaterial({ color: '#f0e3c8', roughness: 0.62 }),
  glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.9, 1.5) })
};
const mat = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.7 : r, metalness: m || 0 });
/* Quader mit gerundeten Kanten */
const GEO = {};
function rbox(w, h, d, r) {
  r = Math.min(r == null ? 0.012 : r, w / 2.1, h / 2.1, d / 2.1);
  const k = [w, h, d, r].join();
  if (GEO[k]) return GEO[k];
  const s = new THREE.Shape(),
    x = w / 2 - r,
    y = h / 2 - r;
  s.moveTo(-x, -y);
  s.lineTo(x, -y);
  s.lineTo(x, y);
  s.lineTo(-x, y);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
    curveSegments: 2
  });
  g.translate(0, 0, -(d / 2 - r));
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = g.attributes.uv; // UV in Metern, der Maserung folgend
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    let u, v;
    if (ay > ax && ay > az) {
      u = p.getZ(i);
      v = p.getX(i);
    } else if (ax > az) {
      u = p.getZ(i);
      v = p.getY(i);
    } else {
      u = p.getX(i);
      v = p.getY(i);
    }
    if (w > h && w >= d && !(ay > ax && ay > az)) {
      const q = u;
      u = v;
      v = q;
    }
    uv.setXY(i, u * 1.1 + w * 7.3, v * 0.9 + h * 3.1);
  }
  return (GEO[k] = g);
}
function add(par, geo, m, x, y, z, o) {
  const e = new THREE.Mesh(geo, m);
  e.position.set(x || 0, y || 0, z || 0);
  e.castShadow = e.receiveShadow = true;
  if (o) {
    if (o.r) e.rotation.set(...o.r);
    if (o.ns) e.castShadow = false;
  }
  par.add(e);
  return e;
}
const box = (p, w, h, d, m, x, y, z, o) => add(p, rbox(w, h, d, o && o.b), m, x, y, z, o);
const cyl = (p, r1, r2, h, m, x, y, z, o) => add(p, new THREE.CylinderGeometry(r1, r2, h, (o && o.s) || 32, 1, !!(o && o.open)), m, x, y, z, o);
const grp = (x, y, z, ry, par) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry || 0;
  (par || SC).add(g);
  return g;
};
const HIT = []; // unsichtbare, großzügige Trefferflächen
function hit(par, id, w, h, d, x, y, z) {
  const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  e.position.set(x, y, z);
  e.userData.id = id;
  par.add(e);
  HIT.push(e);
  return e;
}

/* Umgebung für Spiegelungen */
{
  const e = new THREE.Scene(),
    b = (c, w, h, x, y, z, ry) => {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: 2 }));
      q.position.set(x, y, z);
      q.lookAt(0, 0, 0);
      e.add(q);
    };
  e.background = new THREE.Color('#20120a');
  b(new THREE.Color(5, 3.4, 1.7), 2, 2, 0, 5, 0);
  b(new THREE.Color(2.4, 3, 4.2), 3, 3, 0, 1, -6);
  b('#6a3c1c', 14, 4, 0, -5, 0);
  b(new THREE.Color(1.2, 0.7, 0.35), 5, 3, 6, 1, 2);
  b(new THREE.Color(0.8, 0.45, 0.2), 5, 3, -6, 0, 3);
  const pm = new THREE.PMREMGenerator(R);
  SC.environment = pm.fromScene(e, 0.03).texture;
  SC.environmentIntensity = 0.42;
}

/* Raum: Giebeldach, First läuft nach hinten. Die Hülle (Dielen, Wände, Dach, Balken, Fenster) kommt gerechnet aus Blender, siehe „Hülle“ weiter unten. */
const HW = 3.5,
  KN = 1.15,
  TOP = 3.55,
  ZB = -3,
  ZF = 3;
/*HUELLE-C<*/
/* ---------- Hülle: Dielen, Kniestock, Dach, Giebel, Schornstein, Fenster. Gebaut und beleuchtet in Blender ----------
   Jedes Brett ist ein eigener Körper. Das Licht liegt in Lichtkarten: direktes Licht fein, Streulicht gröber,
   je drei Schichten (Rot = Sonne, Grün = Himmel im Fenster, Blau = Lampe mit Lichterkette). So lässt sich die Stimmung hier einstellen. */
const LICHT = G.d_licht,
  SONNE = V(...LICHT.sonne).normalize(), // Richtung zur Sonne
  FENSTER = V(0, 2.28, -3.12),
  FARBE = Object.assign(
    {
      sonne: [1.0, 0.82, 0.6],
      sonneStreu: [1.0, 0.7, 0.44],
      himmel: [0.74, 0.86, 1.0],
      himmelStreu: [0.95, 0.88, 0.78],
      lampe: [1.0, 0.68, 0.38],
      lampeStreu: [1.0, 0.6, 0.31]
    },
    LICHT.farbe || {}
  ),
  STUFE = Object.assign({ sonne: 1, sonneStreu: 1, himmel: 1, himmelStreu: 1, lampe: 1, lampeStreu: 1 }, LICHT.stufe || {}),
  HU = {
    C: { value: Array.from({ length: 6 }, () => V(0, 0, 0)) },
    sonne: { value: SONNE },
    lampe: { value: V(0, 2.12, -0.35) },
    fenster: { value: new THREE.Vector4(FENSTER.x, FENSTER.y, FENSTER.z, 0.5) },
    himmelL: { value: V(0, 0, 0) },
    belicht: { value: 1 }
  };
let lampeAn = 1; // flackert beim Paukenschlag
function lichtSetzen() {
  ['sonne', 'himmel', 'lampe', 'sonneStreu', 'himmelStreu', 'lampeStreu'].forEach((n, i) => {
    const k = STUFE[n] * (n.startsWith('lampe') ? lampeAn : 1);
    HU.C.value[i].set(FARBE[n][0] * k, FARBE[n][1] * k, FARBE[n][2] * k);
  });
  HU.himmelL.value.set(...FARBE.himmel).multiplyScalar(STUFE.himmel * (LICHT.fensterGlanz || 1));
}
lichtSetzen();
const H_VERT = `
attribute vec2 uvH; attribute vec2 uvL; attribute vec3 ton;
varying vec3 vW, vN, vT; varying vec2 vU, vL;
void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vU = uvH; vL = uvL; vT = ton*ton*1.4; gl_Position = projectionMatrix*viewMatrix*w; }`;
const H_FRAG = `
uniform sampler2D tD, tI, tA, tN; uniform vec3 mD, mI; uniform vec3 C[6]; uniform vec4 art; uniform vec3 sonne, lampe, himmelL; uniform vec4 fenster; uniform float belicht;
varying vec3 vW, vN, vT; varying vec2 vU, vL;
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2 - 1.) + 1.; return a2/(3.14159*d*d); }
void main(){
  vec3 N = normalize(vN), Vv = normalize(cameraPosition - vW); if(!gl_FrontFacing) N = -N;
  vec3 alb = vT; float rau = art.x;
#ifdef HOLZ
  vec2 uh = vec2(vU.x, vU.y*8.); alb *= pow(texture2D(tA, uh).rgb, vec3(2.2)); vec3 nr = texture2D(tN, uh).rgb; rau = clamp(nr.b*art.x*1.5, .2, 1.);
  { vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(uh), uy = dFdy(uh); float det = ux.x*uy.y - ux.y*uy.x; vec3 T = (dx*uy.y - dy*ux.y)*sign(det), Bt = (dy*ux.x - dx*uy.x)*sign(det); float s = inversesqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-12)); N = normalize(N + (T*s*(nr.r*2. - 1.) + Bt*s*(nr.g*2. - 1.))*art.z); }
#endif
#ifdef PUTZ
  alb *= pow(texture2D(tA, vec2(vU.x, 1. - vU.y)).rgb, vec3(2.2));
#endif
#ifdef ZIEGEL
  alb *= pow(texture2D(tA, vec2(vU.x*8., -vU.y*8./.972)).rgb, vec3(2.2));
#endif
#ifdef LACK
  alb *= vec3(.30, .20, .13); /* Fensterrahmen und Kreuz dunkel gebeizt: so zeichnen sie sich im Gegenlicht ab, hell gestrichen gingen sie im Licht unter */
#endif
  vec3 d = pow(texture2D(tD, vL).rgb, vec3(2.2))*mD, s = pow(texture2D(tI, vL).rgb, vec3(2.2))*mI;
  vec3 col = alb*(d.r*C[0] + d.g*C[1] + d.b*C[2] + s.r*C[3] + s.g*C[4] + s.b*C[5]);
  /* Glanz: Sonne, Lampe und das helle Fenster spiegeln sich matt im Holz */
  float nv = max(dot(N, Vv), .06), a = max(rau*rau, .04), F0 = .04*art.y;
  { vec3 Hh = normalize(sonne + Vv); col += d.r*C[0]*F0*min(ggx(max(dot(N, Hh), 0.), a), 40.)*.785/(nv*max(dot(N, sonne), .1)); }
  { vec3 L = normalize(lampe - vW), Hh = normalize(L + Vv); col += d.b*C[2]*F0*min(ggx(max(dot(N, Hh), 0.), a), 40.)*.785/(nv*max(dot(N, L), .1)); }
  { vec3 r = reflect(-Vv, N); float t = (fenster.z - vW.z)/min(r.z, -1e-4);
    vec3 p = vW + r*t; float dd = length(p.xy - fenster.xy), br = rau*t*.55, g = 1. - smoothstep(fenster.w - br*.5, fenster.w + br + .02, dd), f = F0 + (1. - F0)*pow(1. - nv, 5.)*art.y;
    col += himmelL*f*g*step(0., -r.z)*smoothstep(0., .01, d.g + s.g*.5)*pow(fenster.w/(fenster.w + br), 2.); }
  gl_FragColor = vec4(col*belicht, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5)/255.;
}`;
const HUELLE = new THREE.Group();
SC.add(HUELLE);
{
  const J = G.d_huelle,
    buf = Uint8Array.from(atob(J.puffer), c => c.charCodeAt(0)).buffer,
    STOFF = {
      dielen: { def: 'HOLZ', a: 'd_dielen', n: 'd_dielen_n', art: [0.5, 1.6, 0.5, 0] },
      bretter: { def: 'HOLZ', a: 'd_bretter', n: 'd_bretter_n', art: [0.62, 0.9, 0.55, 0] },
      balken: { def: 'HOLZ', a: 'd_balken', n: 'd_balken_n', art: [0.64, 0.9, 0.6, 0] },
      putz: { def: 'PUTZ', a: 'd_putz', art: [0.9, 0.3, 0, 0] },
      ziegel: { def: 'ZIEGEL', a: 'd_ziegel', art: [0.9, 0.3, 0, 0] },
      lack: { def: 'LACK', art: [0.45, 1.2, 0, 0] }
    };
  J.netze.forEach(d => {
    const g = new THREE.BufferGeometry(),
      q = new Int16Array(buf, d.p, d.v * 4),
      P = new Float32Array(d.v * 3);
    for (let i = 0; i < d.v; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (q[i * 4 + k] / 32767) * d.s + d.o[k];
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, d.q, d.v * 4), 4), 3, 0, true));
    g.setAttribute('uvH', new THREE.BufferAttribute(new Uint16Array(buf, d.u, d.v * 2), 2, true));
    g.setAttribute('uvL', new THREE.BufferAttribute(new Uint16Array(buf, d.l, d.v * 2), 2, true));
    g.setAttribute('ton', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(buf, d.c, d.v * 4), 4), 3, 0, true));
    g.setIndex(new THREE.BufferAttribute(d.w ? new Uint32Array(buf, d.i, d.ni) : new Uint16Array(buf, d.i, d.ni), 1));
    const st = STOFF[d.m],
      k = d.k === 'Boden' ? 'boden' : 'huelle',
      m = new THREE.ShaderMaterial({
        uniforms: Object.assign({}, HU, {
          tD: { value: G['d_l_' + k + '_d'] },
          tI: { value: G['d_l_' + k + '_i'] },
          mD: { value: V(...LICHT.mass[k + '_d']) },
          mI: { value: V(...LICHT.mass[k + '_i']) },
          tA: { value: st.a ? G[st.a] : null },
          tN: { value: st.n ? G[st.n] : null },
          art: { value: new THREE.Vector4(...st.art) }
        }),
        defines: { [st.def]: 1 },
        vertexShader: H_VERT,
        fragmentShader: H_FRAG
      }),
      e = new THREE.Mesh(g, m);
    e.name = d.n;
    e.frustumCulled = false;
    HUELLE.add(e);
  });
}
/* Blick aus dem Fenster: verschneite Dächer im Gegenlicht. Das Bild liegt unendlich weit weg (nach Blickrichtung gelesen), die Sonne steht darin dort, woher ihr Licht kommt. Staub auf der Scheibe. */
const SCHEIBE = new THREE.Mesh(
  new THREE.CircleGeometry(0.5, 56),
  new THREE.ShaderMaterial({
    uniforms: { t: { value: G.d_fenster }, sonne: { value: SONNE }, k: { value: new THREE.Vector4(...(LICHT.fenster || [1.5, 30, 0.9, 0])) } },
    vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = position.xy; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D t; uniform vec3 sonne; uniform vec4 k; varying vec3 vW; varying vec2 vP;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  vec3 d = normalize(vW - cameraPosition);
  float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1., 1.));
  vec2 u = vec2(.5 + az/.977, 1. - (el - .035)/.55);
  vec3 c = pow(texture2D(t, clamp(u, .002, .998)).rgb, vec3(2.2))*k.x;
  float w = max(dot(d, sonne), 0.);
  c += vec3(1., .86, .62)*(k.y*smoothstep(.99990, .99997, w) + k.y*.03*pow(w, 900.) + .56*pow(w, 60.) + .175*pow(w, 8.)); /* Hof um die Sonne schwächer: Dächer und Kirchturm bleiben im Gegenlicht erkennbar */
  /* Scheibe: Staub, Schlieren, zum Rand hin blinder */
  float r = length(vP)/.5, st = .55*n(vP*9.) + .3*n(vP*31.) + .15*n(vP*90.), schl = n(vec2(vP.x*6. + vP.y*2., vP.y*.7));
  float blind = clamp(.10 + .16*st + .10*schl + .22*smoothstep(.55, 1., r), 0., .8)*k.z;
  c = mix(c, vec3(.80, .72, .58)*(.35 + .9*pow(w, 6.))*k.x*.5, blind);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
  })
);
SCHEIBE.position.set(0, 2.28, -3.118);
SC.add(SCHEIBE);
/* Überstrahlung rund ums Fenster */
const SCHEIN = new THREE.Mesh(
  new THREE.PlaneGeometry(3.4, 3.4),
  new THREE.ShaderMaterial({
    uniforms: { k: { value: LICHT.schein || 0.07 }, sonne: { value: SONNE }, mitte: { value: FENSTER } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u; void main(){ u = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `uniform float k; uniform vec3 sonne, mitte; varying vec2 u;
void main(){ float r = length(u)*1.7; vec3 d = mitte - cameraPosition; float weit = length(d); d /= weit; float s = pow(max(dot(d, sonne), 0.), 24.);
  /* aus der Nähe füllt der Schein sonst das halbe Bild */
  float g = (exp(-r*r*7.) + .35*exp(-r*2.6))*smoothstep(1.7, .9, r)*clamp(weit/4.5, .18, 1.); gl_FragColor = vec4(vec3(1., .86, .66)*g*k*(1. + 1.6*s), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
  })
);
SCHEIN.position.set(0, 2.28, -2.985);
SCHEIN.renderOrder = 5;
SC.add(SCHEIN);
/* Spiegelungen in Messing, Lack und Glas: Rundumbild des Raums aus Blender (mit Fenster, Lampe und Lichtfleck) */
if (LICHT.rundum) {
  const sc = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    typ = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    rt = new THREE.WebGLRenderTarget(512, 256, { type: typ, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  sc.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { t: { value: G.d_rundum }, m: { value: LICHT.rundum * (typ === THREE.UnsignedByteType ? 0.2 : 1) } },
        depthTest: false,
        toneMapped: false,
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'uniform sampler2D t; uniform float m; varying vec2 u; void main(){ vec3 c = texture2D(t, vec2(u.x, 1. - u.y)).rgb; gl_FragColor = vec4(c*c*c*m, 1.); }'
      })
    )
  );
  const tm = R.toneMapping;
  R.toneMapping = THREE.NoToneMapping;
  R.setRenderTarget(rt);
  R.render(sc, cam);
  R.setRenderTarget(null);
  R.toneMapping = tm;
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  SC.environment = new THREE.PMREMGenerator(R).fromEquirectangular(rt.texture).texture;
  SC.environmentIntensity = (LICHT.umwelt || 0.45) * (typ === THREE.UnsignedByteType ? 5 : 1);
}
VOL.s.value = LICHT.volS || 1;
VOL.glanz.value = LICHT.volG || 1;
/*>HUELLE-C*/
/*HUELLE-D<*/
/* Licht. Auf Dielen, Wänden und Dach ist alles Licht gerechnet. Für Möbel und Dinge leuchtet die Hängelampe als bewegliches Licht mit Schatten,
   ihr Streulicht kommt aus den Lichtproben. Die Sonne trifft nur die Dielen, deshalb braucht sie kein bewegliches Licht. */
const LAMP0 = LICHT.lampe || 17;
const LAMP = new THREE.PointLight(new THREE.Color().setRGB(...FARBE.lampe), LAMP0, 0, 2);
LAMP.position.set(0, 2.12, -0.35);
LAMP.castShadow = true;
LAMP.shadow.mapSize.set(1024, 1024);
LAMP.shadow.bias = -0.002;
LAMP.shadow.normalBias = 0.025;
LAMP.shadow.radius = 5;
SC.add(LAMP);
{
  const g = grp(0, 2.2, -0.35);
  cyl(g, 0.006, 0.006, 1.2, M.black, 0, 0.66, 0, { ns: 1 });
  add(
    g,
    new THREE.LatheGeometry(
      [
        [0.03, 0.1],
        [0.05, 0.09],
        [0.09, 0.06],
        [0.21, -0.04],
        [0.215, -0.05]
      ].map(p => new THREE.Vector2(...p)),
      40
    ),
    new THREE.MeshStandardMaterial({ color: '#2f5b4c', roughness: 0.35, metalness: 0.3, side: 2 }),
    0,
    0,
    0,
    { ns: 1 }
  );
  add(g, new THREE.SphereGeometry(0.045, 20, 16), M.glow, 0, -0.03, 0, { ns: 1 });
  // Lichterkette am Kehlbalken
  for (let i = 0; i < 15; i++) {
    const x = -1.25 + (i * 2.5) / 14,
      y = 2.5 - 0.1 * Math.abs(Math.sin((i / 14) * PI * 3));
    add(SC, new THREE.SphereGeometry(0.014, 10, 8), M.glow, x, y, -1.56, { ns: 1 });
  }
}
/* Sonnenstrahl: Der Staub in der Luft macht ihn sichtbar. Gerechnet wird je Bildpunkt die Strecke, die der Blick durch den Strahl läuft. */
const STRAHL_L = FENSTER.y / SONNE.y,
  SE1 = V(1, 0, 0).cross(SONNE).normalize(),
  SE2 = SONNE.clone().cross(SE1).normalize(),
  STRAHL = new THREE.Mesh(
    (() => {
      /* Hülle des Strahls: oben an der Wand, unten schräg auf den Dielen abgeschnitten (sonst verschwände sie dort im Boden) */
      const n = 28,
        R = 0.6,
        P = [],
        I = [],
        ort = (w, s) => FENSTER.clone().addScaledVector(SONNE, -s).addScaledVector(SE1, R * Math.cos(w)).addScaledVector(SE2, R * Math.sin(w));
      for (let i = 0; i < n; i++) {
        const w = (i / n) * 2 * PI,
          q = SE1.y * R * Math.cos(w) + SE2.y * R * Math.sin(w),
          qz = SE1.z * R * Math.cos(w) + SE2.z * R * Math.sin(w),
          a = ort(w, (-2.985 - FENSTER.z - qz) / -SONNE.z), // oben an der Wand abgeschnitten
          b = ort(w, (FENSTER.y + q - 0.012) / SONNE.y);
        P.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
      const ma = FENSTER.clone().addScaledVector(SONNE, -(-2.985 - FENSTER.z) / -SONNE.z),
        mb = FENSTER.clone().addScaledVector(SONNE, -(FENSTER.y - 0.012) / SONNE.y);
      P.push(ma.x, ma.y, ma.z, mb.x, mb.y, mb.z);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        I.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1, 2 * n, 2 * j, 2 * i, 2 * n + 1, 2 * i + 1, 2 * j + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
      g.setIndex(I);
      return g;
    })(),
    new THREE.ShaderMaterial({
      uniforms: { A: { value: FENSTER }, b: { value: SONNE.clone().negate() }, k: { value: new THREE.Vector3(0.5, LICHT.strahl || 0.02, STRAHL_L + 0.3) }, f: { value: new THREE.Color().setRGB(...FARBE.sonne) }, zeit: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false, // sonst fehlt der Strahl überall dort, wo etwas vor seiner hinteren Wand steht
      side: THREE.FrontSide, // die Flächen zeigen nach innen: gezeichnet wird die hintere Wand, auch wenn man im Strahl steht
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 A, b, k, f; uniform float zeit; varying vec3 vW;
void main(){
  vec3 o = cameraPosition, d = normalize(vW - o), oc = o - A; float db = dot(d, b), ob = dot(oc, b);
  vec3 dp = d - b*db, op = oc - b*ob; float a = dot(dp, dp), h = dot(op, dp), c = dot(op, op) - k.x*k.x, q = h*h - a*c;
  if(q <= 0. || a < 1e-6) discard;
  float w = sqrt(q), t0 = max((-h - w)/a, 0.), t1 = (-h + w)/a;
  /* nur zwischen Wand und Dielen */
  if(abs(db) > 1e-4){ float ta = (.12 - ob)/db, tb = (k.z - ob)/db; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); }
  if(d.y < -1e-4) t1 = min(t1, -o.y/d.y);
  if(d.z < -1e-4) t1 = min(t1, (-3. - o.z)/d.z);
  float l = max(t1 - t0, 0.), vor = max(dot(d, -b), 0.);
  float st = 1. - exp(-k.y*l*(1. + .6*pow(vor, 6.) + .4*vor));
  gl_FragColor = vec4(f*st, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
    })
  );
STRAHL.renderOrder = 4;
SC.add(STRAHL);
/* Staub: tanzt nur dort sichtbar, wo die Sonne hindurchfällt. Beim Paukenschlag rieselt er von den Balken. */
const DN = 230,
  dp = new Float32Array(DN * 3),
  DS = Array.from({ length: DN }, () => {
    const w = rnd() * 7,
      r = Math.sqrt(rnd()) * 0.47;
    return { s: 0.3 + rnd() * (STRAHL_L - 0.6), x: Math.cos(w) * r, y: Math.sin(w) * r, v: [0, 0, 0], f: rnd() * 40 };
  }),
  fleck = tex(
    canvas(32, 32, g => {
      const q = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, 'rgba(255,255,255,1)');
      q.addColorStop(0.4, 'rgba(255,255,255,.35)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 32, 32);
    })
  ),
  DUST = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffe2b0', size: 0.008, map: fleck, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }));
DUST.geometry.setAttribute('position', new THREE.BufferAttribute(dp, 3));
DUST.frustumCulled = false;
DUST.renderOrder = 6;
SC.add(DUST);
const RN = 70,
  rp = new Float32Array(RN * 3),
  RV = Array.from({ length: RN }, () => [0, 0, 0]),
  RIESEL = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffd7a0', size: 0.012, map: fleck, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
RIESEL.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3));
RIESEL.frustumCulled = false;
RIESEL.renderOrder = 6;
SC.add(RIESEL);
let rieselT = 9;
function rieseln() {
  rieselT = 0;
  for (let i = 0; i < RN; i++) {
    rp[i * 3] = (Math.random() - 0.5) * 1.6;
    rp[i * 3 + 1] = 2.45 + Math.random() * 0.2;
    rp[i * 3 + 2] = -0.35 + (Math.random() - 0.5) * 1.6;
    RV[i] = [(Math.random() - 0.5) * 0.1, -0.05 - Math.random() * 0.2, (Math.random() - 0.5) * 0.1];
  }
}
function staub(dt, ts, wirbel) {
  for (let i = 0; i < DN; i++) {
    const p = DS[i],
      v = p.v,
      f = p.f;
    v[0] += (Math.random() - 0.5) * (0.02 * dt + wirbel * 0.1);
    v[1] += (Math.random() - 0.5) * (0.02 * dt + wirbel * 0.1);
    v[2] += (Math.random() - 0.5) * (0.014 * dt + wirbel * 0.06);
    const brems = Math.pow(0.6, dt);
    v[0] *= brems;
    v[1] *= brems;
    v[2] *= brems;
    p.x += dt * (v[0] + Math.sin(ts * (0.11 + (i % 5) * 0.023) + f) * 0.008);
    p.y += dt * (v[1] + Math.cos(ts * (0.09 + (i % 3) * 0.031) + f * 0.6) * 0.008);
    p.s += dt * (v[2] + 0.004 + Math.sin(ts * (0.17 + (i % 7) * 0.019) + f * 1.7) * 0.006);
    const r = Math.hypot(p.x, p.y);
    if (r > 0.49) {
      p.x *= -0.9;
      p.y *= -0.9;
    }
    if (p.s > STRAHL_L - 0.3) p.s = 0.3;
    if (p.s < 0.25) p.s = STRAHL_L - 0.35;
    dp[i * 3] = FENSTER.x - SONNE.x * p.s + SE1.x * p.x + SE2.x * p.y;
    dp[i * 3 + 1] = FENSTER.y - SONNE.y * p.s + SE1.y * p.x + SE2.y * p.y;
    dp[i * 3 + 2] = FENSTER.z - SONNE.z * p.s + SE1.z * p.x + SE2.z * p.y;
  }
  DUST.geometry.attributes.position.needsUpdate = true;
  if (rieselT < 8) {
    rieselT += dt;
    for (let i = 0; i < RN; i++) {
      const v = RV[i];
      v[0] += (Math.random() - 0.5) * 0.05 * dt;
      v[2] += (Math.random() - 0.5) * 0.05 * dt;
      v[1] += (-0.12 - v[1]) * Math.min(1, dt * 1.2);
      rp[i * 3] += v[0] * dt;
      rp[i * 3 + 1] = Math.max(0.01, rp[i * 3 + 1] + v[1] * dt);
      rp[i * 3 + 2] += v[2] * dt;
    }
    RIESEL.geometry.attributes.position.needsUpdate = true;
    RIESEL.material.opacity = 0.5 * Math.min(1, rieselT * 3) * Math.max(0, 1 - rieselT / 8);
  }
}
/*>HUELLE-D*/
const SHARP =
  'M0.000 -0.476L0.000 -0.236C0.000 -0.192 0.036 -0.156 0.080 -0.156C0.088 -0.156 0.100 -0.156 0.108 -0.160L0.236 -0.204L0.236 0.436L0.052 0.500C0.020 0.512 0.000 0.544 0.000 0.576L0.000 0.816C0.000 0.860 0.036 0.896 0.080 0.896C0.088 0.896 0.100 0.896 0.108 0.892L0.236 0.844L0.236 1.424C0.236 1.464 0.268 1.500 0.308 1.500C0.348 1.500 0.384 1.464 0.384 1.424L0.384 0.792L0.716 0.668L0.716 1.248C0.716 1.288 0.752 1.324 0.792 1.324C0.832 1.324 0.864 1.288 0.864 1.248L0.864 0.616L1.048 0.548C1.080 0.536 1.100 0.508 1.100 0.476L1.100 0.236C1.100 0.192 1.064 0.156 1.020 0.156C1.012 0.156 1.000 0.156 0.992 0.160L0.864 0.204L0.864 -0.436L1.048 -0.500C1.080 -0.512 1.100 -0.544 1.100 -0.576L1.100 -0.816C1.100 -0.860 1.064 -0.896 1.020 -0.896C1.012 -0.896 1.000 -0.896 0.992 -0.892L0.864 -0.844L0.864 -1.424C0.864 -1.464 0.832 -1.500 0.792 -1.500C0.752 -1.500 0.716 -1.464 0.716 -1.424L0.716 -0.792L0.384 -0.668L0.384 -1.248C0.384 -1.288 0.348 -1.324 0.308 -1.324C0.268 -1.324 0.236 -1.288 0.236 -1.248L0.236 -0.616L0.052 -0.548C0.020 -0.536 0.000 -0.508 0.000 -0.476ZM0.716 -0.380L0.716 0.260L0.384 0.380L0.384 -0.260Z';

/* ---------- Schrift abwarten, dann Requisiten ---------- */
await Promise.race([
  Promise.all(['700 40px Alegreya', '600 40px Caveat', '800 40px "Alegreya Sans"'].map(f => document.fonts.load(f))),
  new Promise(r => setTimeout(r, 2500))
]).catch(() => {});
const F = {
    ser: 'Alegreya, Georgia, serif',
    hand: 'Caveat, "Segoe Script", "Comic Sans MS", cursive',
    sans: '"Alegreya Sans", system-ui, sans-serif'
  },
  INK = '#2a1a0c';
function paper(g, w, h, tone) {
  g.fillStyle = tone || '#efe2c4';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(120,90,50,${rnd() * 0.07})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  const q = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.75);
  q.addColorStop(0, 'rgba(120,80,30,0)');
  q.addColorStop(1, 'rgba(120,80,30,.2)');
  g.fillStyle = q;
  g.fillRect(0, 0, w, h);
}
const pmat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ map: tex(c), roughness: 0.92 }, o || {}));
const plane = (p, w, h, m, x, y, z, o) => add(p, new THREE.PlaneGeometry(w, h), m, x, y, z, o);
const bx = (p, w, h, d, m, x, y, z, o) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z, o);
const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x || 0, y || 0, z || 0, 'YXZ'));

/* Noten: Schnipsel als Punktbild, Blatt in Notenschrift */
function torn(g, w, h, s, glatt) {
  let q = 31 + s * 977;
  const r = () => ((q = (q * 16807) % 2147483647) / 2147483647) * (glatt ? 0.16 : 1),
    st = 16;
  g.beginPath();
  g.moveTo(10, 5);
  for (let x = st; x < w; x += st) g.lineTo(x, 3 + r() * 5);
  for (let y = st; y < h; y += st) g.lineTo(w - 5 - r() * 15, y);
  for (let x = w - st; x > 0; x -= st) g.lineTo(x, h - 3 - r() * 5);
  for (let y = h - st; y > 0; y -= st) g.lineTo(5 + r() * 15, y);
  g.closePath();
}
const TINTE = '#1d2550';
/* alt: der Schnipsel aus dem Koffer in seinem ersten Zustand, für das Suchbild in der Partitur */
function drawScrap(g, w, h, i, alt) {
  const neu = i === 2, // neu abgeschrieben: helleres Papier, glatt geschnitten
    fix = neu && S.fix && !alt; // der letzte Punkt ist mit Tinte verbessert
  g.clearRect(0, 0, w, h);
  g.save();
  torn(g, w, h, i, neu);
  g.clip();
  paper(g, w, h, neu ? '#f6efdc' : 0);
  const x0 = w * 0.11,
    dx = (w * 0.8) / 8,
    r = h * 0.058,
    yOf = k => h * 0.86 - (TONE[k].y + 3) * h * 0.074;
  let t = 0;
  punkteVon(i, alt).forEach(([k, d], j) => {
    const x = x0 + t * dx + dx * 0.5,
      y = yOf(k),
      tinte = fix && j === 6;
    if (tinte) {
      /* der alte, zu hohe Schluss: blass und durchgestrichen */
      const ya = yOf('C5'),
        b = dx * (d - 1) + 2 * r;
      g.save();
      g.globalAlpha = 0.3;
      g.fillStyle = TONE.C5.c;
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(x - r, ya - r, b, 2 * r, r);
      g.fill();
      g.stroke();
      g.restore();
      g.strokeStyle = TINTE;
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (let q = 0; q < 6; q++) {
        g.beginPath();
        g.moveTo(x - r + (q * b) / 5 - 7, ya + r + 4);
        g.lineTo(x - r + (q * b) / 5 + 9, ya - r - 4);
        g.stroke();
      }
      g.fillStyle = TINTE;
      [
        [0.3, 1.9, 3.2],
        [1.1, 2.3, 2.1],
        [-0.5, 1.7, 1.6]
      ].forEach(([ax, ay, ar]) => {
        g.beginPath();
        g.arc(x + b * ax, y + r * ay, ar, 0, 7);
        g.fill();
      });
    }
    g.fillStyle = TONE[k].c;
    g.strokeStyle = tinte ? TINTE : INK;
    g.lineWidth = TONE[k].y < 0 ? 8 : tinte ? 6 : 3;
    g.beginPath();
    if (d > 1) g.roundRect(x - r, y - r, dx * (d - 1) + 2 * r, 2 * r, r);
    else g.arc(x, y, r, 0, 7);
    g.fill();
    g.stroke();
    t += d;
  });
  g.restore();
}
function drawBack(g, w, h, i) {
  g.clearRect(0, 0, w, h);
  g.save();
  torn(g, w, h, i, i === 2);
  g.clip();
  paper(g, w, h, i === 2 ? '#efe7d2' : '#e9dab8');
  if (i === 2) {
    /* Bleistiftnotiz von Frau Donner */
    g.fillStyle = 'rgba(62,62,72,.8)';
    g.font = `600 ${h * 0.2}px ${F.hand}`;
    g.textAlign = 'center';
    g.save();
    g.translate(w / 2, h * 0.46);
    g.rotate(0.05);
    g.fillText('neu, aus der', 0, 0);
    g.fillText('Partitur', 0, h * 0.24);
    g.restore();
  } else if (i === 1) {
    g.fillStyle = '#2b3a6a';
    g.font = `600 ${h * 0.46}px ${F.hand}`;
    g.textAlign = 'center';
    g.save();
    g.translate(w / 2, h * 0.62);
    g.rotate(-0.07);
    g.fillText('Haydn', 0, 0);
    g.fillRect(-w * 0.25, h * 0.09, w * 0.5, 5);
    g.restore();
  } else {
    g.strokeStyle = 'rgba(120,80,40,.35)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w * (0.3 + i * 0.12), h * 0.5, h * 0.22, 0, 7);
    g.stroke();
  }
  g.restore();
}
function drawSheet(g, w, h, hl) {
  paper(g, w, h, '#f6ecd4');
  const Sp = h / 37,
    sysY = [h * 0.44, h * 0.86],
    x0 = Sp * 9.5,
    x1 = w - Sp * 2,
    bw = (x1 - x0) / 4,
    yS = (yb, st) => yb - ((st - 2) * Sp) / 2;
  g.fillStyle = INK;
  g.font = `700 ${Sp * 2.7}px ${F.ser}`;
  g.textBaseline = 'alphabetic';
  g.fillText('Andante', Sp * 2, Sp * 3.6);
  g.textAlign = 'right';
  g.font = `600 ${Sp * 3}px ${F.hand}`;
  g.fillText('Joseph Haydn, Sinfonie Nr. 94', x1, Sp * 3.6);
  g.textAlign = 'left';
  sysY.forEach((yb, s) => {
    if (hl != null && hl >= 0 && hl >> 1 === s) {
      g.fillStyle = 'rgba(242,184,75,.33)';
      g.beginPath();
      g.roundRect(x0 + (hl & 1) * 2 * bw + 3, yb - 8 * Sp, 2 * bw - 6, 12.6 * Sp, Sp);
      g.fill();
    }
    g.strokeStyle = INK;
    g.fillStyle = INK;
    g.lineWidth = Math.max(1.4, Sp * 0.1);
    for (let l = 0; l < 5; l++) {
      g.beginPath();
      g.moveTo(Sp * 2, yb - l * Sp);
      g.lineTo(x1, yb - l * Sp);
      g.stroke();
    }
    g.save();
    g.translate(Sp * 2.6, yb - Sp);
    g.scale(Sp, Sp);
    g.fill(new Path2D(CLEF));
    g.restore();
    if (!s) {
      g.font = `700 ${Sp * 2.35}px ${F.ser}`;
      g.textAlign = 'center';
      g.fillText('2', Sp * 7.2, yb - 2.12 * Sp);
      g.fillText('4', Sp * 7.2, yb - 0.12 * Sp);
      g.textAlign = 'left';
    }
    for (let b = 1; b <= 4; b++) {
      const x = b === 4 ? x1 : x0 + b * bw;
      g.lineWidth = b === 4 && s ? Sp * 0.32 : Math.max(1.4, Sp * 0.1);
      g.beginPath();
      g.moveTo(x, yb);
      g.lineTo(x, yb - 4 * Sp);
      g.stroke();
    }
    [0, 1].forEach(q => {
      const ph = PHR[s * 2 + q];
      let t = 0,
        prev = null;
      ph.forEach(([k, d]) => {
        const st = TONE[k].y,
          bar = q * 2 + (t >> 2),
          x = x0 + bar * bw + (((t & 3) + 0.75) * bw) / 4.35,
          y = yS(yb, st),
          up = st < 6,
          rx = Sp * 0.64,
          sx = x + (up ? rx * 0.9 : -rx * 0.9),
          sy = y + (up ? -3.4 : 3.4) * Sp;
        g.strokeStyle = INK;
        g.lineWidth = Math.max(1.4, Sp * 0.1);
        for (let l = 0; l >= st; l -= 2) {
          g.beginPath();
          g.moveTo(x - Sp, yS(yb, l));
          g.lineTo(x + Sp, yS(yb, l));
          g.stroke();
        }
        if (k === 'F#4') {
          g.save();
          g.translate(x - Sp * 2.15, y);
          g.scale(Sp, Sp);
          g.fillStyle = INK;
          g.fill(new Path2D(SHARP));
          g.restore();
        }
        g.lineWidth = Sp * 0.13;
        g.beginPath();
        g.moveTo(sx, y);
        g.lineTo(sx, sy);
        g.stroke();
        g.save();
        g.translate(x, y);
        g.rotate(-0.35);
        g.fillStyle = TONE[k].c;
        g.lineWidth = st < 0 ? Sp * 0.3 : Sp * 0.13;
        g.beginPath();
        g.ellipse(0, 0, rx, Sp * 0.47, 0, 0, 7);
        g.fill();
        g.stroke();
        g.restore();
        g.fillStyle = INK;
        if (d === 1) {
          if (prev && prev.d === 1 && prev.t >> 1 === t >> 1)
            g.fillRect(prev.sx - Sp * 0.06, Math.min(sy, sy + (up ? 0 : -Sp * 0.5)), sx - prev.sx + Sp * 0.12, Sp * 0.5);
        }
        prev = { sx, d, t, up };
        t += d;
      });
    });
  });
  {
    const yb = sysY[1],
      x = x0 + 3 * bw + (2.75 * bw) / 4.35,
      y = yS(yb, TONE.G3.y),
      sx = x + Sp * 0.576,
      sy = y - 3.4 * Sp;
    g.strokeStyle = INK;
    g.lineWidth = Sp * 0.16;
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(sx + Sp * 1.3, sy + Sp * 1.1, sx + Sp * 0.7, sy + Sp * 2.5);
    g.stroke();
    const rx = x0 + 3 * bw + (3.75 * bw) / 4.35,
      ry = yb - 2.5 * Sp;
    g.beginPath();
    g.arc(rx - Sp * 0.35, ry, Sp * 0.26, 0, 7);
    g.fill();
    g.lineWidth = Sp * 0.14;
    g.beginPath();
    g.moveTo(rx - Sp * 0.3, ry + Sp * 0.1);
    g.quadraticCurveTo(rx + Sp * 0.3, ry + Sp * 0.2, rx + Sp * 0.45, ry - Sp * 0.25);
    g.lineTo(rx - Sp * 0.1, ry + Sp * 1.6);
    g.stroke();
  }
}
const SHEET = document.createElement('canvas');
SHEET.width = 1720;
SHEET.height = 600;
const SHTX = tex(SHEET);
function sheet(hl) {
  drawSheet(SHEET.getContext('2d'), SHEET.width, SHEET.height, hl);
  SHTX.needsUpdate = true;
  $('sheet').src = SHEET.toDataURL('image/jpeg', 0.9);
}

/* Schreibtisch mit Rekorder, Ablage und Schublade */
const DESK = grp(0, 0, -2.56);
box(DESK, 1.74, 0.045, 0.74, M.oak, 0, 0.76, 0);
[-0.8, 0.8].forEach(x => box(DESK, 0.045, 0.74, 0.68, M.oak, x, 0.37, 0));
box(DESK, 1.56, 0.5, 0.03, M.oak, 0, 0.49, -0.32);
box(DESK, 0.7, 0.15, 0.03, M.oak, -0.44, 0.66, 0.33);
const DRAW = grp(0.3, 0.655, 0, 0, DESK);
box(DRAW, 0.78, 0.15, 0.028, M.oak, 0, 0, 0.335);
bx(DRAW, 0.72, 0.012, 0.6, M.dark, 0, -0.06, 0.02);
[-0.36, 0.36].forEach(x => bx(DRAW, 0.012, 0.1, 0.6, M.dark, x, -0.01, 0.02));
bx(DRAW, 0.72, 0.1, 0.012, M.dark, 0, -0.01, -0.28);
add(DRAW, new THREE.SphereGeometry(0.02, 16, 12), M.brass, 0, 0, 0.36);
const CASE = grp(-0.1, -0.025, 0.1, 0, DRAW);
box(CASE, 0.46, 0.05, 0.15, M.black, 0, 0, 0, { b: 0.008 });
const LID = box(CASE, 0.46, 0.012, 0.15, mat('#3a2a55', 0.5), 0, 0.03, 0, { b: 0.004 });
const WLAB = ['?', 'a', 'a′', 'b'].map(t =>
  pmat(
    canvas(128, 128, (g, w, h) => {
      g.fillStyle = '#f3e6c8';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8a6a3a';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = t === '?' ? '#b39a70' : INK;
      g.font = `700 92px ${F.ser}`;
      g.textAlign = 'center';
      g.fillText(t, w / 2, 96);
    }),
    { roughness: 0.6 }
  )
);
const WHEEL = [0, 1, 2, 3, 4].map(i => {
  const m = bx(CASE, 0.064, 0.016, 0.064, [M.brass, M.brass, WLAB[0], M.brass, M.brass, M.brass], -0.17 + i * 0.085, 0.042, 0);
  hit(CASE, 'w' + i, 0.084, 0.12, 0.16, -0.17 + i * 0.085, 0.07, 0).userData.at = 'desk';
  return m;
});
const MAL = [0, 1].map(i => {
  const g = grp(0, 0.048, -0.03 + i * 0.06, 0, CASE);
  g.userData.z0 = -0.03 + i * 0.06;
  cyl(g, 0.008, 0.008, 0.36, mat('#7a4320', 0.5), -0.02, -0.014, 0, { r: [0, 0, PI / 2], s: 10 });
  add(g, new THREE.SphereGeometry(0.023, 16, 12), mat('#b9ad98', 1), 0.17, 0, 0);
  g.visible = false;
  return g;
});
const LIDG = grp(0, 0, 0, 0, CASE);
LIDG.add(LID);
WHEEL.forEach(w => LIDG.add(w));
function cassette(par, T, x, y, z, sc) {
  const g = grp(x, y, z, 0, par),
    w = 0.16 * (sc || 1),
    d = 0.1 * (sc || 1);
  box(g, w, 0.02 * (sc || 1), d, mat('#2b2b2f', 0.5), 0, 0, 0, { b: 0.004 });
  plane(
    g,
    w * 0.96,
    d * 0.94,
    pmat(
      canvas(384, 240, (c, W, H) => {
        c.fillStyle = '#2e2e33';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#f1e8d2';
        c.beginPath();
        c.roundRect(14, 12, W - 28, H - 62, 10);
        c.fill();
        c.fillStyle = T.c;
        c.fillRect(14, 12, W - 28, 26);
        c.fillStyle = INK;
        c.textAlign = 'center';
        c.font = `800 50px ${F.sans}`;
        c.fillText(T.k.split(' ').pop(), W / 2, 86);
        c.font = `700 25px ${F.sans}`;
        c.fillText(T.t, W / 2, 118);
        c.fillStyle = '#3b3b40';
        c.beginPath();
        c.roundRect(96, 128, W - 192, 44, 8);
        c.fill();
        c.fillStyle = '#ddd';
        [150, W - 150].forEach(X => {
          c.beginPath();
          c.arc(X, 150, 15, 0, 7);
          c.fill();
        });
        c.fillStyle = '#8b8b90';
        [26, W - 26].forEach(X =>
          [22, H - 20].forEach(Y => {
            c.beginPath();
            c.arc(X, Y, 5, 0, 7);
            c.fill();
          })
        );
      }),
      { roughness: 0.55 }
    ),
    0,
    0.0102 * (sc || 1),
    0,
    { r: [-PI / 2, 0, 0], ns: 1 }
  );
  return g;
}
const TAPE2 = cassette(DRAW, { k: 'Joseph Haydn', t: 'Fortsetzung', c: '#a83a24' }, 0.22, -0.04, 0.12);
TAPE2.rotation.y = 0.25;
hit(DRAW, 'tape2', 0.2, 0.12, 0.14, 0.22, 0, 0.12).userData.at = 'desk';
const REC = grp(-0.56, 0.785, -0.02, 0.06, DESK);
box(REC, 0.4, 0.085, 0.25, M.black, 0, 0.042, 0, { b: 0.012 });
plane(
  REC,
  0.38,
  0.15,
  pmat(
    canvas(512, 200, (g, w, h) => {
      g.fillStyle = '#1b1a1e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0b0b0d';
      for (let y = 22; y < h - 14; y += 13)
        for (let x = 20; x < 190; x += 13) {
          g.beginPath();
          g.arc(x, y, 3.6, 0, 7);
          g.fill();
        }
      g.strokeStyle = '#77777c';
      g.lineWidth = 3;
      g.strokeRect(214, 22, 280, 150);
      g.fillStyle = '#c9c4b8';
      g.font = `800 17px ${F.sans}`;
      g.fillText('DONNER RC-94', 20, 16);
    }),
    { roughness: 0.5 }
  ),
  0,
  0.0856,
  -0.045,
  { r: [-PI / 2, 0, 0], ns: 1 }
);
const RLAB = plane(REC, 0.2, 0.034, mat('#555', 0.6), 0.085, 0.0862, -0.085, { r: [-PI / 2, 0, 0], ns: 1 });
const REEL = [0.03, 0.14].map(x => {
  const r = cyl(REC, 0.022, 0.022, 0.004, mat('#e8e4da', 0.5), x, 0.0875, -0.035, { s: 6, ns: 1 });
  return r;
});
plane(
  REC,
  0.2,
  0.1,
  new THREE.MeshPhysicalMaterial({ color: '#223', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0 }),
  0.085,
  0.091,
  -0.045,
  { r: [-PI / 2, 0, 0], ns: 1 }
);
const RKEY = [0, 1, 2, 3, 4].map(i =>
  box(REC, 0.055, 0.022, 0.05, i === 1 ? mat('#b23a2a', 0.4) : mat('#d8d3c6', 0.4), -0.13 + i * 0.065, 0.078, 0.1, { b: 0.005 })
);
{
  const g = grp(0.7, 0.783, -0.2, -0.3, DESK);
  add(g, new THREE.CylinderGeometry(0.012, 0.06, 0.2, 4), M.dark, 0, 0.1, 0);
  const pendel = grp(0, 0.03, 0.05, 0, g);
  pendel.name = 'pendel';
  bx(pendel, 0.005, 0.17, 0.005, M.steel, 0, 0.085, 0);
  bx(pendel, 0.022, 0.018, 0.012, M.brass, 0, 0.12, 0);
  add(g, new THREE.CylinderGeometry(0.045, 0.04, 0.11, 20), mat('#31506b', 0.4), -0.2, 0.055, 0.06);
  [0, 1, 2].forEach(i =>
    cyl(g, 0.004, 0.004, 0.2, mat(['#d9a521', '#b9432f', '#3d6a8f'][i], 0.5), -0.2 + i * 0.012 - 0.012, 0.13, 0.06, {
      r: [0.1 * i - 0.1, 0, 0.12 * i - 0.1],
      s: 8
    })
  );
}
const PENDEL = DESK.getObjectByName('pendel');
const SLOT = j => V(-0.14 + j * 0.235, 0.79, -2.56 + 0.04);
hit(DESK, 'desk', 1.8, 1.0, 0.9, 0, 0.55, 0);
[0, 1, 2, 3].forEach(j => (hit(DESK, 'slot' + j, 0.23, 0.08, 0.2, -0.14 + j * 0.235, 0.8, 0.04).userData.at = 'desk'));
hit(DESK, 'rec', 0.42, 0.14, 0.27, -0.56, 0.85, -0.02).userData.at = 'desk';
hit(DESK, 'metro', 0.16, 0.24, 0.16, 0.7, 0.9, -0.2).userData.at = 'desk';
hit(DESK, 'held', 0.2, 0.08, 0.14, 0.5, 0.81, 0.3).userData.at = 'desk';
const SHM = plane(SC, 0.92, 0.32, pmat(SHEET, { roughness: 0.9 }), 0.21, 0.7915, -2.5, { r: [-PI / 2, 0, 0] });
SHM.material.map = SHTX;
SHM.visible = false;

/* Schnipsel */
const SCR = [0, 1, 2, 3].map(i => {
  const g = new THREE.Group(),
    inn = new THREE.Group();
  g.add(inn);
  const f = canvas(512, 330, (c, w, h) => drawScrap(c, w, h, i)),
    b = canvas(512, 330, (c, w, h) => drawBack(c, w, h, i));
  const fm = pmat(f, { alphaTest: 0.5 });
  plane(inn, 0.21, 0.135, fm, 0, 0, 0.0006);
  plane(inn, 0.21, 0.135, pmat(b, { alphaTest: 0.5 }), 0, 0, -0.0006, { r: [0, PI, 0] });
  SC.add(g);
  g.userData.inn = inn;
  g.userData.front = { c: f, m: fm, fix: S.fix };
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
  h.userData = { id: 's' + i, pri: 2, at: '*' };
  g.add(h);
  HIT.push(h);
  g.userData.hit = h;
  return g;
});
/* Schnipsel aus dem Koffer neu zeichnen, wenn er verbessert wurde (oder das Spiel neu beginnt) */
function scrapNeu(i) {
  const u = SCR[i].userData.front;
  drawScrap(u.c.getContext('2d'), u.c.width, u.c.height, i);
  u.m.map.needsUpdate = true;
  u.fix = S.fix;
}
const altBild = () => canvas(384, 248, (c, w, h) => drawScrap(c, w, h, 2, 1)).toDataURL('image/png');
const HIDE = [
  { p: V(-2.04, 0.853, 1.5), q: Q(-PI / 2, 0.5, 0) },
  { p: V(2.1, 1.43, -2.93), q: Q(0, 0, 0.06) },
  { p: V(2.11, 0.2635, 1.63), q: Q(-PI / 2, 1.0, 0) },
  { p: V(-3.08, 0.59, -1.18), q: Q(-0.25, PI / 2, 0) }
];

/* Regal mit Kassettenkoffer */
const SHELF = grp(-3.15, 0, -0.7, PI / 2);
[0.03, 0.5, 0.985].forEach(y => box(SHELF, 1.84, 0.03, 0.34, M.oak, 0, y, 0));
[-0.91, 0.91].forEach(x => box(SHELF, 0.03, 1.0, 0.34, M.oak, x, 0.5, 0));
bx(SHELF, 1.8, 0.98, 0.012, M.dark, 0, 0.5, -0.165);
/* ---------- Bücher wie echte Bücher: zwei Deckel, runder Rücken mit Bünden, Buchblock mit sichtbarem Schnitt ---------- */
let bsaat = 4711;
const br = () => (bsaat = (bsaat * 16807) % 2147483647) / 2147483647;
const NARBE = tex(
  canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      const v = Math.floor(br() * 255);
      g.fillStyle = `rgba(${v},${v},${v},.4)`;
      g.beginPath();
      g.ellipse(br() * w, br() * h, 0.6 + br() * 1.7, 0.6 + br() * 1.3, br() * 3, 0, 7);
      g.fill();
    }
  }),
  2,
  2,
  1
);
const PAPIER = new THREE.MeshStandardMaterial({
  map: tex(
    canvas(128, 128, (g, w, h) => {
      g.fillStyle = '#e8dab8';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 3) {
        g.fillStyle = `rgba(112,80,38,${0.12 + br() * 0.38})`;
        g.fillRect(x, 0, br() > 0.8 ? 2 : 1, h);
      }
    })
  ),
  roughness: 0.9
});
const GOLD = new THREE.MeshStandardMaterial({ color: '#d9ae58', metalness: 0.85, roughness: 0.34 });
const KAPITAL = mat('#a8463a', 0.8);
const einband = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.56, bumpMap: NARBE, bumpScale: 0.7 });
/* Teile eines Buchs der Dicke t, Höhe h, Tiefe d. Ursprung unten in der Mitte, Rücken zeigt nach +z. */
function buchTeile(t, h, d, o) {
  o = o || {};
  const soft = o.soft,
    ct = soft ? 0.0022 : Math.min(0.005, t * 0.15),
    sq = soft ? 0.0016 : 0.0045,
    w = soft ? 0.0032 : t * 0.2,
    zr = d / 2 - w,
    r = t / 2;
  const kasten = (bw, bh, bd, x, y, z) => new THREE.BoxGeometry(bw, bh, bd).translate(x, y, z);
  /* halber Zylinder als Rücken; a: Zugabe nach außen, f: Anteil des Halbkreises */
  const bogen = (hh, y, a, f) => {
    const k = f || 1,
      g = new THREE.CylinderGeometry(1, 1, hh, 18, 1, true, (-PI / 2) * k, PI * k);
    g.scale(r + (a || 0), 1, w + (a || 0));
    return g.translate(0, y, zr);
  };
  const tief = zr + d / 2,
    mz = (zr - d / 2) / 2;
  const T = {
    einband: [kasten(ct, h, tief, -(r - ct / 2), h / 2, mz), kasten(ct, h, tief, r - ct / 2, h / 2, mz), bogen(h, h / 2)],
    papier: [kasten(t - 2 * ct - 0.0006, h - 2 * sq, tief - sq, 0, h / 2, mz + sq / 2)],
    gold: [],
    kapital: []
  };
  const deckel = new THREE.CircleGeometry(1, 14, PI, PI).rotateX(-PI / 2).scale(r - 0.0004, 1, w).translate(0, h - 0.0006, zr);
  T.einband.push(deckel);
  if (!soft) T.kapital.push(kasten(t - 2 * ct - 0.001, 0.0045, 0.006, 0, h - sq, zr - 0.003));
  (o.bund || []).forEach(f => {
    T.einband.push(bogen(0.0065, h * f, 0.0017));
    [-0.0052, 0.0052].forEach(dy => T.gold.push(bogen(0.0013, h * f + dy, 0.0021)));
  });
  return T;
}
function verschmelzen(list) {
  const flach = list.map(g => (g.index ? g.toNonIndexed() : g)),
    out = new THREE.BufferGeometry();
  ['position', 'normal', 'uv'].forEach(n => {
    const k = flach[0].attributes[n].itemSize,
      a = new Float32Array(flach.reduce((sum, g) => sum + g.attributes[n].array.length, 0));
    let i = 0;
    flach.forEach(g => {
      a.set(g.attributes[n].array, i);
      i += g.attributes[n].array.length;
    });
    out.setAttribute(n, new THREE.BufferAttribute(a, k));
  });
  return out;
}
/* Rückenschild mit Goldrahmen; ohne Titel nur Zierstriche */
function rueckenschild(farbe, titel, schmuck) {
  return canvas(192, 512, (c, w, H) => {
    c.fillStyle = farbe;
    c.fillRect(0, 0, w, H);
    const v = c.createLinearGradient(0, 0, w, 0);
    v.addColorStop(0, 'rgba(0,0,0,.45)');
    v.addColorStop(0.3, 'rgba(255,235,200,.12)');
    v.addColorStop(0.55, 'rgba(255,235,200,.16)');
    v.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = v;
    c.fillRect(0, 0, w, H);
    c.strokeStyle = '#e6c372';
    c.lineWidth = 5;
    c.strokeRect(10, 10, w - 20, H - 20);
    c.lineWidth = 2;
    c.strokeRect(19, 19, w - 38, H - 38);
    c.fillStyle = '#efd089';
    if (titel) {
      c.save();
      c.translate(w / 2, H / 2);
      c.rotate(PI / 2);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let px = 92;
      do c.font = `800 ${(px -= 2)}px ${F.sans}`;
      while (c.measureText(titel).width > H - 70 && px > 40);
      c.fillText(titel, 0, 4);
      c.restore();
    } else {
      c.textAlign = 'center';
      c.font = '700 64px Georgia, serif';
      c.fillText(schmuck || '❦', w / 2, H * 0.3);
      [0.44, 0.47, 0.72, 0.75].forEach(f => c.fillRect(30, H * f, w - 60, 5));
    }
  });
}
/* Die vielen Bände im Regal: je Material zu einem Körper zusammengefasst, damit auch ältere Geräte mitkommen */
const REGAL = {},
  dazu = (key, m, g) => (REGAL[key] = REGAL[key] || { m, g: [] }).g.push(g);
const FARBEN = ['#7a2e2a', '#2f4f6b', '#3f5b3a', '#8a6a2f', '#4b3a5f', '#a04a2a', '#28363f', '#6b5a48'];
const BUCHFARBE = FARBEN.map(einband);
const SCHILD = ['#3a1a16', '#152a3c', '#1f3320'].map(c => new THREE.MeshStandardMaterial({ map: tex(rueckenschild(c)), roughness: 0.45 }));
function books(x0, x1, y, lean) {
  let x = x0;
  while (x < x1) {
    const t = 0.026 + br() * 0.03,
      h = 0.19 + br() * 0.08,
      d = 0.2 + br() * 0.04,
      f = Math.floor(br() * FARBEN.length),
      soft = br() > 0.86,
      T = buchTeile(t, h, d, { soft, bund: soft ? [] : br() > 0.5 ? [0.16, 0.34, 0.66, 0.84] : [0.14, 0.86] });
    if (!soft && br() > 0.45) {
      const s = Math.floor(br() * SCHILD.length),
        hh = h * (0.34 + br() * 0.14);
      const g = new THREE.CylinderGeometry(1, 1, hh, 14, 1, true, (-PI / 2) * 0.82, PI * 0.82);
      g.scale(t / 2 + 0.0009, 1, t * 0.2 + 0.0009).translate(0, h * 0.5, d / 2 - t * 0.2);
      T.schild = [g];
      T.s = s;
    }
    const schief = lean && br() > 0.82 ? 0.13 : 0;
    if (schief) x += 0.026;
    const M4 = new THREE.Matrix4()
      .makeTranslation(x + t / 2, y + h / 2, -0.03)
      .multiply(new THREE.Matrix4().makeRotationZ(schief))
      .multiply(new THREE.Matrix4().makeTranslation(0, -h / 2, 0));
    const lege = (key, m, list) => list.forEach(g => dazu(key, m, g.applyMatrix4(M4)));
    lege('e' + f, BUCHFARBE[f], T.einband);
    lege('papier', PAPIER, T.papier);
    lege('gold', GOLD, T.gold);
    lege('kapital', KAPITAL, T.kapital);
    if (T.schild) lege('s' + T.s, SCHILD[T.s], T.schild);
    x += t + 0.0025;
  }
}
books(-0.86, 0.15, 0.045, 1);
books(0.42, 0.86, 0.045);
books(-0.86, -0.23, 0.515, 1);
books(0.62, 0.88, 0.515);
Object.values(REGAL).forEach(q => add(SHELF, verschmelzen(q.g), q.m, 0, 0, 0));
/* Trompete im unteren Fach, herausnehmbar */
const TRP = grp(0.285, 0.14, 0.04, 0, SHELF);
{
  const br = Object.assign(M.brass.clone(), { side: 2 });
  add(
    TRP,
    new THREE.LatheGeometry(
      [
        [0.008, 0],
        [0.01, 0.05],
        [0.018, 0.085],
        [0.034, 0.108],
        [0.062, 0.122]
      ].map(q => new THREE.Vector2(...q)),
      28
    ),
    br,
    0.004,
    0.03,
    0,
    { r: [0, 0, -PI / 2] }
  );
  cyl(TRP, 0.008, 0.008, 0.24, br, -0.004, 0.03, 0, { r: [0, 0, PI / 2], s: 12 });
  cyl(TRP, 0.008, 0.008, 0.17, br, -0.004, -0.03, 0, { r: [0, 0, PI / 2], s: 12 });
  [-0.089, 0.081].forEach((x, i) => add(TRP, new THREE.TorusGeometry(0.03, 0.008, 10, 20, PI), br, x, 0, 0, { r: [0, 0, i ? -PI / 2 : PI / 2] }));
  cyl(TRP, 0.013, 0.006, 0.022, br, -0.133, 0.03, 0, { r: [0, 0, PI / 2], s: 14 });
  cyl(TRP, 0.003, 0.003, 0.064, mat('#8a2f3b', 0.9), -0.03, 0, 0.002, { s: 8 });
  add(TRP, new THREE.SphereGeometry(0.014, 10, 8), mat('#8a2f3b', 0.9), -0.03, -0.045, 0.004);
  bx(SHELF, 0.25, 0.05, 0.17, M.dark, 0.285, 0.07, 0.03);
}
hit(SHELF, 'horn', 0.27, 0.2, 0.2, 0.285, 0.15, 0.07).userData.at = 'shelf';
const TRAY = grp(0.36, 1.0, 0, 0, SHELF);
box(TRAY, 0.62, 0.03, 0.29, mat('#3b2418', 0.7), 0, 0.015, 0, { b: 0.008 });
bx(TRAY, 0.58, 0.004, 0.25, M.cloth, 0, 0.032, 0, { ns: 1 });
box(TRAY, 0.62, 0.2, 0.016, mat('#3b2418', 0.7), 0, 0.12, -0.15, { b: 0.006 });
plane(
  TRAY,
  0.5,
  0.1,
  pmat(
    canvas(512, 104, (g, w, h) => {
      g.fillStyle = '#6d1f2b';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f0d9a0';
      g.font = `600 46px ${F.hand}`;
      g.textAlign = 'center';
      g.fillText('Meine Kassetten · E. Donner', w / 2, 66);
    })
  ),
  0,
  0.13,
  -0.141,
  { ns: 1 }
);
const TPM = TAPES.map((T, i) => {
  const g = cassette(TRAY, T, -0.2 + (i % 3) * 0.2, 0.046, -0.062 + Math.floor(i / 3) * 0.112, 1.08);
  hit(TRAY, 't' + i, 0.2, 0.1, 0.112, -0.2 + (i % 3) * 0.2, 0.08, -0.062 + Math.floor(i / 3) * 0.112).userData.at = 'shelf';
  return g;
});
hit(SHELF, 'shelf', 1.9, 1.3, 0.5, 0, 0.65, 0);
Object.assign(hit(SHELF, 'zumKoffer', 0.7, 0.26, 0.36, 0.36, 1.1, -0.01).userData, { at: 'shelf', handy: 1 });
Object.assign(hit(SHELF, 'zurReihe', 0.56, 0.36, 0.2, 0.036, 0.67, 0.08).userData, { at: 'shelf', handy: 1 });

/* Bücher und Partituren zum Herausnehmen */
const BUCH = [
  {
    t: 'Kleines Musiklexikon',
    r: 'MUSIKLEXIKON',
    c: '#2f4f6b',
    s: [
      '<h3>Andante</h3><p>Italienisch für „gehend“. Ein ruhiges, fließendes Tempo.</p><h3>Fortissimo (ff)</h3><p>Sehr laut.</p><h3>Motiv</h3><p>Der kleinste Baustein, den man wiedererkennt. Oft sind es nur wenige Töne.</p>',
      '<h3>Piano (p)</h3><p>Leise.</p><h3>Pianissimo (pp)</h3><p>Sehr leise.</p><h3>Sinfonie</h3><p>Ein Werk für Orchester, meist in mehreren Sätzen.</p>',
      '<h3>Thema</h3><p>Ein musikalischer Gedanke, mit dem ein Stück weiterarbeitet. Er kann aus mehreren Motiven bestehen.</p><h3>Variation</h3><p>Das Thema kehrt wieder und ist dabei verändert, zum Beispiel verziert, lauter oder in Moll.</p>'
    ]
  },
  {
    t: 'Die Pauke',
    r: 'DIE PAUKE',
    c: '#7a2e2a',
    s: [
      '<p>Eine Pauke besteht aus einem großen <b>Kessel</b>, oft aus Kupfer, und einem <b>Fell</b>, das darüber gespannt ist. Früher war es Tierhaut, heute ist es häufig Kunststoff.</p><p>Der Ton kommt vor allem vom schwingenden Fell.</p>',
      '<p>Eine Pauke spielt einen bestimmten Ton. Mit Schrauben oder einem Pedal wird das Fell gespannt oder gelockert. So stimmt man sie höher oder tiefer.</p><p>Bei Haydn stehen oft zwei Pauken im Orchester, zum Beispiel auf C und G.</p>',
      '<p>Wer Pauke spielt, hat oft lange Pausen. Dann heißt es mitzählen und mithören, damit der Einsatz genau sitzt.</p><p><i>Am Rand mit Bleistift:</i> „Nie ohne Schlägel zur Probe!“</p>'
    ]
  },
  {
    t: 'Haydn in London',
    r: 'HAYDN IN LONDON',
    c: '#3f5b3a',
    s: [
      '<p>Joseph Haydn wurde 1732 in Rohrau in Österreich geboren. Ab 1761 stand er im Dienst der Fürsten Esterházy, fast dreißig Jahre lang.</p><p>1790 starb Fürst Nikolaus. Sein Nachfolger löste die Hofmusik weitgehend auf. Haydn war frei zu reisen.</p>',
      '<p>Der Konzertveranstalter Johann Peter Salomon lud ihn nach England ein. Am 1. Januar 1791 kam Haydn dort an. Unterwegs hatte er in Bonn den jungen Beethoven getroffen.</p><p>Im Juli 1791 wurde er in Oxford Ehrendoktor.</p>',
      '<p>Zweimal war Haydn in London, 1791 bis 1792 und 1794 bis 1795. Dafür schrieb er zwölf Sinfonien, die Nummern 93 bis 104.</p><p>In England hörte er „God Save the King“. 1797 komponierte er selbst ein Lied für den Kaiser in Wien.</p>'
    ]
  },
  {
    t: 'Tagebuch E. Donner',
    hand: 1,
    r: 'TAGEBUCH',
    c: '#4b3a5f',
    s: [
      '<p><b>Montag.</b> Probe. Der Dirigent will das Leise noch leiser. „Ich höre euch ja noch!“, ruft er.</p><p><b>Dienstag.</b> Kassetten sortiert. Zwei von Haydn, ich muss sie besser auseinanderhalten.</p>',
      '<p><b>Mittwoch.</b> Im langsamen Satz sitze ich lange still. Ich lese solange bei den ersten Geigen mit, sonst verpasse ich meinen Einsatz.</p><p><b>Donnerstag.</b> Die Melodie geht mir nicht aus dem Kopf. Erst zweimal fast gleich, dann wieder.</p>',
      '<p><b>Freitag.</b> Die Schublade klemmt. Sie geht nur auf, wenn jemand die Melodie spielt. Fragt mich nicht, warum.</p><p><b>Samstag.</b> Blatt zerrissen. Geärgert. Morgen klebe ich es. Vielleicht.</p>',
      '<p><b>Sonntag.</b> Ein Schnipsel war nicht mehr zu retten. Ich habe ihn neu geschrieben, aus der Partitur. Den Anfang haben die zweiten Geigen ja auch, weiter hinten im Thema. Ab in den Koffer damit.</p><p><b>Montag.</b> In der Probe klang mein neuer Schnipsel seltsam. Irgendetwas am Schluss.</p>'
    ]
  },
  {
    t: 'Partitur: Andante',
    r: 'ANDANTE',
    c: '#5a3d1e',
    score: 1,
    i: '<p>Haydn, Sinfonie Nr. 94, 2. Satz, die ersten Seiten. Eine Partitur zeigt alle Stimmen untereinander. Die ersten Geigen stehen bei „Violins I“, die Pauke bei „Timpani“.</p>',
    s: ['sc_a1.jpg', 'sc_a2.jpg', 'sc_a3.jpg', 'sc_a4.jpg']
  },
  {
    t: 'Partitur: Menuett',
    r: 'MENUETT',
    c: '#24524e',
    score: 1,
    i: '<p>Haydn, Sinfonie Nr. 94, 3. Satz, die ersten zwei Seiten. Ein Menuett ist ein Tanz im Dreiertakt. Sein Anfang klingt auch auf der Trompete im Regal.</p>',
    s: ['sc_m1.jpg', 'sc_m2.jpg']
  }
];
const pfad = n => (window.BILD && window.BILD[n]) || n;
const NOTENSATZ = '<p class="hin">Neusatz: Timothy Lanfear, 2024, Lizenz CC BY-NC 4.0 (IMSLP). Die Kopfzeile ist abgeschnitten.</p>';
BUCH.forEach(B => {
  if (B.score) B.s = B.s.map((f, i) => `<img alt="${B.t}, Seite ${i + 1}" data-n="${f}">`);
});
const buchX = i => (i < 4 ? -0.005 + i * 0.082 : -0.169 + (i - 4) * 0.082);
const BK = BUCH.map((B, i) => {
  const g = grp(buchX(i), 0.515, -0.012, 0, SHELF),
    soft = !!B.score,
    t = soft ? 0.066 : 0.074,
    h = soft ? 0.306 - (i % 2) * 0.012 : 0.3 - (i % 2) * 0.022,
    d = 0.235;
  g.userData.h = h;
  const T = buchTeile(t, h, d, { soft, bund: soft ? [] : [0.09, 0.2, 0.8, 0.91] });
  const cover = einband(B.c);
  add(g, verschmelzen(T.einband), cover);
  add(g, verschmelzen(T.papier), PAPIER);
  if (T.gold.length) add(g, verschmelzen(T.gold), GOLD);
  if (T.kapital.length) add(g, verschmelzen(T.kapital), KAPITAL);
  /* Titel auf dem Rücken */
  const w = soft ? 0.0032 : t * 0.2,
    hh = h * (soft ? 0.82 : 0.53),
    bog = new THREE.CylinderGeometry(1, 1, hh, 18, 1, true, (-PI / 2) * 0.86, PI * 0.86);
  bog.scale(t / 2 + 0.001, 1, w + 0.001).translate(0, h / 2, d / 2 - w);
  add(g, bog, new THREE.MeshStandardMaterial({ map: tex(rueckenschild(soft ? B.c : '#2a1710', B.r)), roughness: 0.45 }), 0, 0, 0, { ns: 1 });
  /* Vorderdeckel: sichtbar, sobald das Buch herausgezogen ist */
  const zr = d / 2 - w,
    dk = canvas(384, 512, (c, W, H) => {
      c.fillStyle = B.c;
      c.fillRect(0, 0, W, H);
      for (let k = 0; k < 2600; k++) {
        c.fillStyle = k % 2 ? 'rgba(255,230,190,.07)' : 'rgba(0,0,0,.12)';
        c.fillRect(br() * W, br() * H, 2, 2);
      }
      c.strokeStyle = '#e6c372';
      c.lineWidth = 6;
      c.strokeRect(22, 22, W - 44, H - 44);
      c.lineWidth = 2;
      c.strokeRect(36, 36, W - 72, H - 72);
      c.textAlign = 'center';
      c.fillStyle = '#f2d793';
      if (soft) {
        c.fillStyle = '#efe2c0';
        c.fillRect(52, 92, W - 104, 190);
        c.fillStyle = '#3a2412';
      }
      const worte = B.t.replace(':', '').split(' ');
      let y = soft ? 160 : 170;
      c.font = `700 ${worte.some(x => x.length > 10) ? 42 : 52}px Alegreya, Georgia, serif`;
      worte.forEach(x => {
        c.fillText(x, W / 2, y);
        y += 62;
      });
      c.fillStyle = '#f2d793';
      c.font = '700 56px Georgia, serif';
      c.fillText('❦', W / 2, H - 150);
      c.font = `600 34px ${F.hand}`;
      c.fillText(soft ? 'Haydn · Nr. 94' : 'E. Donner', W / 2, H - 80);
    });
  plane(g, zr + d / 2 - 0.012, h - 0.014, new THREE.MeshStandardMaterial({ map: tex(dk), roughness: 0.55 }), t / 2 + 0.0005, h / 2, (zr - d / 2) / 2, { r: [0, PI / 2, 0], ns: 1 });
  if (B.hand) {
    /* Lesebändchen, das unten heraushängt */
    const band = mat('#b23a2e', 0.6);
    bx(g, 0.011, 0.0012, 0.078, band, 0.006, 0.0016, zr + 0.032, { ns: 1 });
    bx(g, 0.011, 0.052, 0.0012, band, 0.006, -0.0245, zr + 0.0712, { ns: 1 });
  }
  hit(SHELF, 'b' + i, 0.082, 0.33, 0.06, buchX(i), 0.67, 0.12).userData.at = 'shelf';
  return g;
});
let openB = -1,
  seite = 0;
function takeBook(i) {
  busy++;
  openB = i;
  zoomAus();
  sfx.paper();
  const g = BK[i];
  move(g, V(buchX(i), 0.515, 0.2), Q(0, 0, 0), 0.35, 0, () => {
    /* vor die Kamera halten, Vorderdeckel nach vorn */
    SHELF.updateWorldMatrix(true, false);
    const vor = V(0, 0, -1).applyQuaternion(camQ),
      p = SHELF.worldToLocal(camP.clone().addScaledVector(vor, 0.56)),
      c = SHELF.worldToLocal(camP.clone()),
      th = Math.atan2(-(c.z - p.z), c.x - p.x);
    p.y -= g.userData.h / 2;
    move(g, p, Q(0, th, 0), 0.6, 0.02, () => {
      busy--;
      seite = 0;
      ovBook(0, 1);
    });
  });
}
function putBook() {
  if (openB < 0) return;
  const i = openB,
    g = BK[i];
  openB = -1;
  sfx.wood();
  move(g, V(buchX(i), 0.515, 0.2), Q(0, 0, 0), 0.4, 0, () => move(g, V(buchX(i), 0.515, -0.012), null, 0.3));
}
/* ---------- Das aufgeschlagene Buch ---------- */
const zweiSeiten = () => openB >= 0 && !BUCH[openB].score && innerWidth >= 640 && innerHeight >= 420;
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const zugText = B =>
  B !== BUCH[4] || !S.fix
    ? ''
    : S.zug
      ? '<p class="zugabe"><b>Gefunden:</b> Der Schnipsel aus dem Koffer steht in Takt 21 und 22 bei den zweiten Geigen (zweite Notenseite, oben rechts).</p>'
      : '<p class="zugabe"><b>Zugabe:</b> Der Schnipsel aus dem Koffer steht wirklich in dieser Partitur. Sucht die Stelle, tippt die Seite an und dann die Stelle in den Noten.</p>';
const buchSeiten = B => [
  `<div class="titel"><span class="zier">❦</span><h2>${B.t}</h2><span class="strich"></span>${B.score ? B.i + zugText(B) + NOTENSATZ : '<p class="exlibris">Aus den Büchern von E.&nbsp;Donner</p>'}</div>`,
  ...B.s
];
/* Seitenstapel am Rand: je weiter geblättert, desto dicker links */
const stapel = (n, r) =>
  Array.from({ length: n }, (_, i) => `${r * (i + 1) * 1.15}px ${(i + 1) * 1.05}px 0 ${i % 2 ? '#c8b48a' : '#efe1bf'}`).join() +
  `,${r * (n + 2) * 1.2}px ${(n + 2) * 1.15}px 7px rgba(0,0,0,.45)`;
function buchSeite(B, alle, k, lage) {
  const art = k === 0 ? 'titelblatt' : B.score ? 'noten' : B.hand ? 'hand' : '',
    weit = alle.length > 1 ? k / (alle.length - 1) : 0,
    dick = lage === 'li' ? 2 + Math.round(5 * weit) : lage === 're' ? 2 + Math.round(5 * (1 - weit)) : 2 + Math.round(4 * (1 - weit));
  if (k >= alle.length) return `<div class="pg ${lage}" style="box-shadow:${stapel(2, lage === 'li' ? -1 : 1)}"></div>`;
  return `<div class="pg ${lage} ${art}" style="box-shadow:${stapel(dick, lage === 'li' ? -1 : 1)}">${k ? `<div class="kopf">${B.t}</div>` : ''}<div class="in">${alle[k]}</div>${k ? `<span class="nr">${k}</span>` : ''}</div>`;
}
function ovBook(dir, auf) {
  const B = BUCH[openB],
    n = zweiSeiten() ? 2 : 1,
    alle = buchSeiten(B);
  seite = Math.max(0, Math.min(seite - (seite % n), alle.length - 1));
  const alt = dir && !ruhig() ? [...OV.querySelectorAll('.spread > .pg')].map(e => e.outerHTML) : null;
  const inhalt = n === 2 ? buchSeite(B, alle, seite, 'li') + buchSeite(B, alle, seite + 1, 're') : buchSeite(B, alle, seite, 'ein');
  ov(
    `<div class="halter n${n}" style="--einband:${B.c}"><div class="buch"><div class="spread">${inhalt}</div><span class="lese"></span></div></div><p class="tipp">${B.score ? 'Antippen vergrößert die Noten. Blättern: wischen oder Knöpfe.' : 'Blättern: mit dem Finger wischen oder die Knöpfe antippen.'}</p><div class="row"><button class="q" data-x="bz" ${seite ? '' : 'disabled'}>Zurückblättern</button><button class="q" data-x="bw" ${seite + n < alle.length ? '' : 'disabled'}>Weiterblättern</button><button data-x="zu">Buch zurückstellen</button></div>`,
    'book'
  );
  if (alt && alt.length === n) wenden(OV.querySelector('.spread'), alt, dir, n);
  if (auf && !ruhig()) aufklappen(OV.querySelector('.halter'), B);
  OV.querySelectorAll('img[data-n]').forEach(im => (im.src = pfad(im.dataset.n)));
}
/* Umblättern: ein Blatt dreht sich um den Falz */
function wenden(sp, alt, dir, n) {
  const neu = [...sp.querySelectorAll(':scope > .pg')].map(e => e.outerHTML),
    teile = [],
    lege = (cls, html) => {
      const d = document.createElement('div');
      d.className = cls;
      d.innerHTML = html;
      sp.appendChild(d);
      teile.push(d);
    };
  if (n === 2) {
    if (dir > 0) {
      lege('decke links', alt[0]);
      lege('blatt vor', `<div class="vorn">${alt[1]}</div><div class="hinten">${neu[0]}</div>`);
    } else {
      lege('decke rechts', alt[1]);
      lege('blatt rueck', `<div class="vorn">${alt[0]}</div><div class="hinten">${neu[1]}</div>`);
    }
  } else if (dir > 0) lege('blatt einzeln vor', `<div class="vorn">${alt[0]}</div>`);
  else {
    lege('decke ganz', alt[0]);
    lege('blatt einzeln rueck', `<div class="vorn">${neu[0]}</div>`);
  }
  const blatt = teile[teile.length - 1],
    fertig = () => teile.forEach(e => e.remove());
  blatt.addEventListener('animationend', e => e.target === blatt && fertig());
  setTimeout(fertig, 1300);
}
/* Beim ersten Öffnen klappt der Deckel auf */
function aufklappen(halter, B) {
  const d = document.createElement('div');
  d.className = 'deckblatt';
  d.innerHTML = `<div class="vorn"><div class="rahmen"><b>${B.t.replace(':', '')}</b><span>❦</span><i>${B.score ? 'Haydn · Nr. 94' : 'E. Donner'}</i></div></div><div class="hinten"></div>`;
  halter.appendChild(d);
  halter.classList.add('oeffnet');
  const fertig = () => {
    d.remove();
    halter.classList.remove('oeffnet');
  };
  d.addEventListener('animationend', e => e.target === d && fertig());
  setTimeout(fertig, 1700);
}
function blaettern(d) {
  const n = zweiSeiten() ? 2 : 1,
    z = seite + d * n;
  if (openB < 0 || z < 0 || z > BUCH[openB].s.length) return;
  seite = z;
  sfx.paper();
  ovBook(d);
}
/* Lupe für Notenseiten: zwei Finger vergrößern, einer verschiebt */
/* Zugabe: Stellen auf den Seiten der Partitur „Andante“, als Anteile der Bildbreite und Bildhöhe (links, oben, rechts, unten) */
const ZONEN = {
  ziel: [0.745, 0.405, 1, 0.472], // Seite 2, zweite Violinen, T. 21 und 22
  vl1: [0.745, 0.345, 1, 0.405], // darüber die ersten Violinen
  wdh: [0.86, 0.815, 1, 0.91] // T. 29: dort beginnt die Wiederholung derselben Stelle
};
const inZone = (z, u, v) => u >= z[0] && u <= z[2] && v >= z[1] && v <= z[3];
function lupe(img) {
  const datei = img.dataset.n || '',
    andante = /^sc_a\d/.test(datei),
    seite2 = datei === 'sc_a2.jpg',
    suche = andante && S.fix && !S.zug,
    d = document.createElement('div');
  d.className = 'lupe';
  d.innerHTML = `<div class="fl"><img alt="${img.alt}" src="${img.src}"><i class="mk" hidden></i></div><div class="lz">${
    suche
      ? `<img alt="Der alte Schnipsel: je zwei gleiche Punkte, dreimal höher, zuletzt ein langer Punkt ganz oben" src="${altBild()}"><p><b>Zugabe:</b> Wo stehen diese sieben Töne? Tippt die Stelle in den Noten an. Mit einem Finger verschieben, mit zwei vergrößern.</p>`
      : '<p>Mit zwei Fingern vergrößern, mit einem verschieben.</p>'
  }</div><button>Zurück zum Buch</button>`;
  OV.appendChild(d);
  const fl = d.firstChild,
    bild = fl.firstChild,
    mk = fl.lastChild,
    lz = fl.nextSibling,
    P = new Map();
  let k = 1,
    x = 0,
    y = 0,
    z = null,
    t0 = 0,
    wegS = 0;
  mk.hidden = !(seite2 && S.zug);
  const setzen = () => {
    const W = fl.clientWidth,
      H = fl.clientHeight,
      w = bild.offsetWidth * k,
      h = bild.offsetHeight * k;
    x = w <= W ? (W - w) / 2 : klemm(x, W - w, 0);
    y = h <= H ? (H - h) / 2 : klemm(y, H - h, 0);
    bild.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    if (!mk.hidden) {
      const Zl = ZONEN.ziel;
      mk.style.left = x + Zl[0] * w - 4 + 'px';
      mk.style.top = y + Zl[1] * h - 3 + 'px';
      mk.style.width = (Zl[2] - Zl[0]) * w + 2 + 'px';
      mk.style.height = (Zl[3] - Zl[1]) * h + 6 + 'px';
    }
  };
  /* ein Tipp in die Noten, solange die Zugabe offen ist */
  const stelle = (cx, cy) => {
    const [mx, my] = ort(cx, cy),
      u = (mx - x) / (bild.offsetWidth * k),
      v = (my - y) / (bild.offsetHeight * k);
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const sag = t => {
      sfx.click();
      lz.lastChild.innerHTML = t;
    };
    if (!seite2)
      return sag(
        datei === 'sc_a1.jpg'
          ? 'Hier beginnt das Stück. Bei den ersten Geigen endet der Anfang tiefer. Die Stelle mit dem hohen Schluss steht weiter hinten.'
          : 'So weit hinten ist das Thema schon verändert. Die Stelle steht weiter vorn.'
      );
    if (inZone(ZONEN.vl1, u, v)) return sag('Fast. Das sind die ersten Geigen, sie spielen dieselbe Bewegung höher. Schaut eine Zeile tiefer.');
    if (inZone(ZONEN.wdh, u, v)) return sag('Hier beginnt dieselbe Stelle noch einmal, das ist die Wiederholung. Ganz steht sie weiter oben auf dieser Seite.');
    if (!inZone(ZONEN.ziel, u, v))
      return sag('Dort stehen andere Töne. Sucht in der Zeile der zweiten Geigen (die „II“ bei „Vln“): zwei gleiche Töne, zwei höhere, zwei noch höhere, dann ein Sprung nach oben.');
    S.zug = 1;
    save();
    sfx.good();
    mk.hidden = false;
    setzen();
    lz.innerHTML =
      '<div><p><b>Gefunden!</b> Takt 21 und 22: Die zweiten Geigen spielen den Anfang noch einmal und steigen am Schluss zum hohen C. Darüber spielen die ersten Geigen dieselbe Bewegung, nur höher. Frau Donner hat richtig abgeschrieben, nur an der falschen Stelle.</p><div class="row"><button class="q" data-x="g2">Zweite Geigen hören</button><button class="q" data-x="g12">Beide Geigen hören</button></div></div>';
  };
  const um = (f, mx, my) => {
    const k0 = k;
    k = klemm(k * f, 1, 5);
    x = mx - ((mx - x) * k) / k0;
    y = my - ((my - y) * k) / k0;
    setzen();
  };
  const ort = (cx, cy) => {
    const r = fl.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  };
  fl.onpointerdown = e => {
    if (e.isPrimary) {
      P.clear();
      t0 = performance.now();
      wegS = 0;
    } else wegS = 99;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      fl.setPointerCapture(e.pointerId);
    } catch (f) {}
    z = null;
  };
  fl.onpointermove = e => {
    const q = P.get(e.pointerId);
    if (!q || (e.pointerType === 'mouse' && !e.buttons)) return;
    const dx = e.clientX - q.x,
      dy = e.clientY - q.y;
    q.x = e.clientX;
    q.y = e.clientY;
    wegS += Math.abs(dx) + Math.abs(dy);
    if (P.size > 1) {
      const [a, b] = [...P.values()],
        dist = Math.hypot(a.x - b.x, a.y - b.y),
        [mx, my] = ort((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (z && z.d > 0) {
        um(dist / z.d, mx, my);
        x += mx - z.mx;
        y += my - z.my;
        setzen();
      }
      z = { d: dist, mx, my };
    } else {
      x += dx;
      y += dy;
      setzen();
    }
  };
  fl.onpointerup = fl.onpointercancel = e => {
    const tipp = e.type === 'pointerup' && P.size === 1 && wegS < 12 && performance.now() - t0 < 700;
    P.delete(e.pointerId);
    z = null;
    if (tipp && andante && S.fix && !S.zug) stelle(e.clientX, e.clientY);
  };
  fl.onwheel = e => {
    e.preventDefault();
    um(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), ...ort(e.clientX, e.clientY));
  };
  fl.ondblclick = e => um(k > 1.5 ? 0.01 : 2.4, ...ort(e.clientX, e.clientY));
  d.lastChild.onclick = () => d.remove();
  bild.onload = setzen;
  setzen();
}

/* Boomwhacker-Ständer und Notenständer */
const BOOM = grp(2.95, 0, -0.85, -PI / 2);
box(BOOM, 1.2, 0.05, 0.3, M.oak, 0, 0.3, 0);
[-0.5, 0.5].forEach(x => {
  box(BOOM, 0.05, 0.3, 0.26, M.oak, x, 0.15, 0);
});
box(BOOM, 1.2, 0.03, 0.04, M.oak, 0, 0.72, -0.11);
[-0.56, 0.56].forEach(x => box(BOOM, 0.03, 0.44, 0.04, M.oak, x, 0.52, -0.11));
const TUBE = {};
KEYS.forEach((k, i) => {
  const T = TONE[k],
    low = T.y < 0,
    L = (0.63 * 261.63) / (low ? T.f * 2 : T.f),
    x = (i - 4) * 0.122,
    g = grp(x, 0.325, 0, 0, BOOM);
  add(
    g,
    new THREE.CylinderGeometry(0.027, 0.027, L, 28, 1, true),
    new THREE.MeshPhysicalMaterial({ color: T.c, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, side: 2 }),
    0,
    L / 2,
    0
  );
  add(g, new THREE.RingGeometry(0.022, 0.027, 28), mat(T.c, 0.4), 0, L, 0, { r: [-PI / 2, 0, 0], ns: 1 });
  if (low) cyl(g, 0.0295, 0.0295, 0.035, M.black, 0, L + 0.012, 0);
  plane(
    g,
    0.05,
    0.05,
    pmat(
      canvas(96, 96, (c, w, h) => {
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(48, 48, 46, 0, 7);
        c.fill();
        c.fillStyle = INK;
        c.font = `800 ${T.n.length > 2 ? 30 : 54}px ${F.sans}`;
        c.textAlign = 'center';
        c.fillText(T.n.split(' ')[0], 48, T.n.length > 2 ? 44 : 66);
        if (T.n.length > 2) {
          c.font = `700 24px ${F.sans}`;
          c.fillText(T.n.split(' ')[1] || '', 48, 70);
        }
      }),
      { transparent: true, alphaTest: 0.4, roughness: 0.6 }
    ),
    0,
    0.17,
    0.0285,
    { ns: 1 }
  );
  hit(BOOM, 'tube:' + k, 0.122, 0.85, 0.3, x, 0.7, 0.02).userData.at = 'boom';
  TUBE[k] = g;
});
hit(BOOM, 'boom', 1.3, 1.1, 0.5, 0, 0.55, 0);
const STAND = grp(2.25, 0, -2.3, -0.5);
cyl(STAND, 0.012, 0.012, 1.15, M.iron, 0, 0.575, 0, { s: 12 });
[0, 1, 2].forEach(i =>
  cyl(STAND, 0.008, 0.008, 0.5, M.iron, Math.sin(i * 2.094) * 0.17, 0.19, Math.cos(i * 2.094) * 0.17, {
    r: [-Math.cos(i * 2.094) * 0.75, 0, Math.sin(i * 2.094) * 0.75],
    s: 8
  })
);
{
  const g = grp(0, 1.2, 0.02, 0, STAND);
  g.rotation.x = -0.32;
  bx(g, 0.5, 0.34, 0.012, M.iron, 0, 0, 0);
  bx(g, 0.5, 0.02, 0.05, M.iron, 0, -0.17, 0.025);
  plane(
    g,
    0.42,
    0.3,
    pmat(
      canvas(560, 400, (c, w, h) => {
        paper(c, w, h, '#f2e6c6');
        c.strokeStyle = 'rgba(60,90,150,.3)';
        c.lineWidth = 2;
        for (let y = 70; y < h; y += 44) {
          c.beginPath();
          c.moveTo(20, y);
          c.lineTo(w - 20, y);
          c.stroke();
        }
        c.fillStyle = '#2b3a6a';
        c.font = `600 50px ${F.hand}`;
        c.fillText('Für die Probe', 40, 60);
        c.font = `600 38px ${F.hand}`;
        ['Motiv = kleinster Baustein', 'a = ein Teil', 'a′ = gleicher Anfang …', 'b = etwas Neues'].forEach((t, i) =>
          c.fillText(t, 40, 148 + i * 66)
        );
      })
    ),
    0,
    0.005,
    0.008,
    { ns: 1 }
  );
}
hit(STAND, 'zettel', 0.6, 0.6, 0.4, 0, 1.15, 0.05).userData.pri = 1;

/* Pauke mit Tuch */
const PAUKE = grp(-2.1, 0, 1.55);
add(
  PAUKE,
  new THREE.LatheGeometry(
    [
      [0, 0.2],
      [0.1, 0.21],
      [0.2, 0.28],
      [0.28, 0.42],
      [0.33, 0.6],
      [0.345, 0.82]
    ].map(p => new THREE.Vector2(...p)),
    56
  ),
  Object.assign(M.copper.clone(), { side: 2 }),
  0,
  0,
  0
);
const SKIN = cyl(PAUKE, 0.347, 0.347, 0.02, M.skin, 0, 0.83, 0, { s: 56 });
add(PAUKE, new THREE.TorusGeometry(0.35, 0.012, 10, 56), M.steel, 0, 0.838, 0, { r: [PI / 2, 0, 0] });
for (let i = 0; i < 6; i++) {
  const a = (i * PI) / 3;
  bx(PAUKE, 0.03, 0.09, 0.03, M.steel, Math.cos(a) * 0.365, 0.79, Math.sin(a) * 0.365, { r: [0, -a, 0] });
}
for (let i = 0; i < 3; i++) {
  const a = i * 2.094 + 0.5;
  cyl(PAUKE, 0.016, 0.016, 0.62, M.steel, Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4, { r: [-Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], s: 10 });
}
/* Tuch: grobes Leinen mit Faltenwurf, zum Saum hin tiefer und ungleichmäßig */
const LEINEN = (() => {
  const hb = document.createElement('canvas');
  hb.width = hb.height = 256;
  const h = hb.getContext('2d');
  h.fillStyle = '#808080';
  h.fillRect(0, 0, 256, 256);
  const c = canvas(256, 256, g => {
    g.fillStyle = '#b9aa8e';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
      const a = 0.05 + rnd() * 0.12,
        b = 0.05 + rnd() * 0.12;
      g.fillStyle = `rgba(60,45,25,${a})`;
      g.fillRect(i, 0, 1, 256);
      g.fillStyle = `rgba(255,245,220,${b})`;
      g.fillRect(0, i, 256, 1);
      h.fillStyle = `rgba(0,0,0,${a * 2})`;
      h.fillRect(i, 0, 1, 256);
      h.fillStyle = `rgba(255,255,255,${b * 2})`;
      h.fillRect(0, i, 256, 1);
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '250,240,215' : '70,52,30'},${rnd() * 0.14})`;
      rnd() > 0.5 ? g.fillRect(rnd() * 256, rnd() * 256, 6 + rnd() * 18, 1) : g.fillRect(rnd() * 256, rnd() * 256, 1, 6 + rnd() * 18);
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex(c, 9, 3), bumpMap: tex(hb, 9, 3, 1), bumpScale: 0.6, roughness: 1, side: 2 });
})();
const CLOTH = add(
  PAUKE,
  new THREE.LatheGeometry(
    [
      [0, 0.886],
      [0.2, 0.882],
      [0.34, 0.868],
      [0.388, 0.83],
      [0.4, 0.7],
      [0.405, 0.62],
      [0.41, 0.55],
      [0.42, 0.48],
      [0.43, 0.43],
      [0.455, 0.39],
      [0.48, 0.37]
    ].map(p => new THREE.Vector2(...p)),
    112
  ),
  LEINEN,
  0,
  0,
  0
);
{
  const a = CLOTH.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i),
      w0 = Math.atan2(z, x),
      t = Math.max(0, 0.84 - y) / 0.45,
      falte = 0.075 * Math.sin(w0 * 7) + 0.04 * Math.sin(w0 * 13 + 1.3) + 0.03 * Math.sin(w0 * 4 + 2.1) + 0.018 * Math.sin(w0 * 23 + 0.4),
      w = 1 + falte * t * t * 1.25;
    a.setXYZ(i, x * w, y - (y < 0.4 ? 0.03 * Math.sin(w0 * 5 + 0.7) + 0.02 * Math.sin(w0 * 9) : 0), z * w);
  }
  CLOTH.geometry.computeVertexNormals();
}
hit(PAUKE, 'pauke', 0.9, 1.05, 0.9, 0, 0.55, 0);
hit(PAUKE, 'fell', 0.8, 0.12, 0.8, 0, 0.85, 0).userData.at = 'pauke';
const MAL2 = grp(0.05, 0.86, 0.05, 0.7, PAUKE);
[0, 1].forEach(i => {
  cyl(MAL2, 0.008, 0.008, 0.36, mat('#7a4320', 0.5), 0, 0, -0.04 + i * 0.08, { r: [0, 0, PI / 2], s: 10 });
  add(MAL2, new THREE.SphereGeometry(0.023, 16, 12), mat('#b9ad98', 1), 0.18, 0, -0.04 + i * 0.08);
});
MAL2.visible = false;

/* Tür mit Zettel */
const DOOR = grp(0, 0, 2.985, PI);
box(DOOR, 1.08, 0.09, 0.09, M.beam, 0, 2.04, 0.02);
[-0.5, 0.5].forEach(x => box(DOOR, 0.09, 2.0, 0.09, M.beam, x, 1.0, 0.02));
const GLARE = plane(DOOR, 0.92, 1.98, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 1.9), fog: false }), 0, 0.99, 0.012, { ns: 1 });
GLARE.visible = false;
const LEAF = grp(-0.455, 0, 0.03, 0, DOOR);
box(LEAF, 0.91, 1.97, 0.045, M.chest, 0.455, 0.985, 0);
[0.35, 1.6].forEach(y => box(LEAF, 0.91, 0.09, 0.02, M.dark, 0.455, y, 0.03));
add(LEAF, new THREE.SphereGeometry(0.03, 16, 12), M.brass, 0.82, 1.02, 0.05);
cyl(LEAF, 0.012, 0.012, 0.05, M.brass, 0.82, 1.02, 0.03, { r: [PI / 2, 0, 0], s: 10 });
plane(
  LEAF,
  0.25,
  0.32,
  pmat(
    canvas(400, 512, (c, w, h) => {
      paper(c, w, h);
      c.fillStyle = '#2b3a6a';
      c.font = `600 74px ${F.hand}`;
      c.textAlign = 'center';
      c.fillText('Liebe Gäste!', w / 2, 110);
      c.font = `600 46px ${F.hand}`;
      ['Die Tür klemmt.', 'Bitte lesen …'].forEach((t, i) => c.fillText(t, w / 2, 220 + i * 70));
      c.fillText('E. Donner', w * 0.62, 440);
    })
  ),
  0.455,
  1.48,
  0.0245,
  { r: [0, 0, 0.04], ns: 1 }
);
add(LEAF, new THREE.SphereGeometry(0.012, 10, 8), mat('#b23a2a', 0.4), 0.455, 1.62, 0.03);
hit(DOOR, 'tzettel', 0.4, 0.46, 0.2, 0, 1.48, 0.1).userData.pri = 1;
hit(DOOR, 'tuer', 1.1, 2.05, 0.3, 0, 1.0, 0.1);
const DLIGHT = new THREE.PointLight('#fff1d0', 0, 9, 1.4);
DLIGHT.position.set(0, 1.5, 2.4);
SC.add(DLIGHT);

/* Wäscheleine, Koffer, Kisten, Teppich */
{
  const c = new THREE.CatmullRomCurve3([V(0.78, 1.7, -2.95), V(1.1, 1.7, -2.95), V(1.95, 1.56, -2.94), V(2.85, 1.6, -2.95)]);
  add(SC, new THREE.TubeGeometry(c, 20, 0.004, 6), mat('#d8cdb4', 0.9), 0, 0, 0, { ns: 1 });
  const pic = (x, y, w, h, f, rz) => {
    plane(SC, w, h, pmat(canvas(256, (256 * h) / w, f)), x, y - h / 2, -2.93, { r: [0, 0, rz], ns: 1 });
    bx(SC, 0.012, 0.04, 0.014, mat('#c9a56a', 0.7), x, y - 0.005, -2.925, { ns: 1 });
  };
  const sep = (c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, '#d9c49a');
    q.addColorStop(1, '#a9895a');
    c.fillStyle = q;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f3ead2';
    c.lineWidth = 16;
    c.strokeRect(0, 0, w, h);
    c.fillStyle = '#4a3320';
  };
  pic(
    1.38,
    1.7,
    0.23,
    0.3,
    (c, w, h) => {
      sep(c, w, h);
      c.beginPath();
      c.ellipse(w / 2, h * 0.5, w * 0.3, h * 0.1, 0, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(w * 0.2, h * 0.5);
      c.quadraticCurveTo(w / 2, h * 0.95, w * 0.8, h * 0.5);
      c.fill();
      c.fillRect(w * 0.28, h * 0.72, 8, h * 0.2);
      c.fillRect(w * 0.68, h * 0.72, 8, h * 0.2);
    },
    -0.05
  );
  {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 324;
    const g = c.getContext('2d'),
      m = pmat(c);
    g.fillStyle = '#a9895a';
    g.fillRect(0, 0, 256, 324);
    plane(SC, 0.23, 0.29, m, 1.77, 1.61 - 0.145, -2.93, { r: [0, 0, 0.04], ns: 1 });
    bx(SC, 0.012, 0.04, 0.014, mat('#c9a56a', 0.7), 1.77, 1.605, -2.925, { ns: 1 });
    const im = new Image();
    im.onload = () => {
      g.drawImage(im, 0, 0, 256, 324);
      g.strokeStyle = '#f3ead2';
      g.lineWidth = 16;
      g.strokeRect(0, 0, 256, 324);
      m.map.needsUpdate = true;
    };
    im.src = (window.BILD && window.BILD['haydn_bild.jpg']) || 'haydn_bild.jpg';
  }
  pic(
    1.02,
    1.69,
    0.23,
    0.29,
    (c, w, h) => {
      sep(c, w, h);
      c.font = `700 ${w * 0.2}px ${F.ser}`;
      c.textAlign = 'center';
      c.fillText('KONZERT', w / 2, h * 0.3);
      c.font = `600 ${w * 0.15}px ${F.ser}`;
      c.fillText('Saal · 20 Uhr', w / 2, h * 0.5);
      c.beginPath();
      c.arc(w / 2, h * 0.74, w * 0.12, 0, 7);
      c.fill();
    },
    0.07
  );
  bx(SC, 0.012, 0.04, 0.014, mat('#c9a56a', 0.7), 2.1, 1.5, -2.925, { ns: 1 });
}
[
  ['f0', 1.38, 1.55, 0.27, 0.32],
  ['f1', 1.77, 1.47, 0.25, 0.31],
  ['f2', 1.02, 1.545, 0.27, 0.31]
].forEach(f => hit(SC, f[0], f[3], f[4], 0.1, f[1], f[2], -2.9));
const KOFFER = grp(2.05, 0, 1.75, -2.2);
box(KOFFER, 0.72, 0.2, 0.46, mat('#6a4a2c', 0.6), 0, 0.1, 0, { b: 0.02 });
bx(KOFFER, 0.66, 0.02, 0.4, M.cloth, 0, 0.21, 0);
bx(KOFFER, 0.3, 0.05, 0.26, mat('#d8cdb4', 1), -0.14, 0.235, 0.02, { r: [0, 0.3, 0] });
{
  const l = grp(0, 0.2, -0.23, 0, KOFFER);
  l.rotation.x = -1.9;
  box(l, 0.72, 0.46, 0.04, mat('#6a4a2c', 0.6), 0, 0.23, 0, { b: 0.015 });
  bx(l, 0.64, 0.4, 0.004, mat('#8a2f3b', 1), 0, 0.23, 0.022, { ns: 1 });
}
[-0.2, 0.2].forEach(x => bx(KOFFER, 0.05, 0.03, 0.02, M.brass, x, 0.16, 0.235));
/* Kartons: Wellpappe mit Fasern, Stoßkanten und Klebeband, von Hand beschriftet */
function pappe(ton) {
  const hb = document.createElement('canvas');
  hb.width = hb.height = 512;
  const h = hb.getContext('2d');
  h.fillStyle = '#808080';
  h.fillRect(0, 0, 512, 512);
  const c = canvas(512, 512, g => {
    g.fillStyle = ton;
    g.fillRect(0, 0, 512, 512);
    /* Wellen der Pappe scheinen leicht durch */
    for (let x = 0; x < 512; x += 4) {
      g.fillStyle = `rgba(0,0,0,${0.025 + rnd() * 0.02})`;
      g.fillRect(x, 0, 1, 512);
      h.fillStyle = 'rgba(0,0,0,.08)';
      h.fillRect(x, 0, 1, 512);
    }
    for (let i = 0; i < 5200; i++) {
      const hell = rnd() > 0.5;
      g.fillStyle = `rgba(${hell ? '255,236,200' : '60,38,18'},${0.03 + rnd() * 0.07})`;
      g.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 16, 1);
    }
    for (let i = 0; i < 26; i++) {
      const q = g.createRadialGradient(0, 0, 0, 0, 0, 20 + rnd() * 50);
      q.addColorStop(0, `rgba(${rnd() > 0.5 ? '70,45,20' : '255,235,200'},${0.05 + rnd() * 0.06})`);
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.translate(rnd() * 512, rnd() * 512);
      g.scale(1 + rnd() * 2, 1);
      g.fillStyle = q;
      g.fillRect(-80, -80, 160, 160);
      g.restore();
    }
    /* Knicke und Kratzer */
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(${rnd() > 0.4 ? '255,240,215' : '50,30,14'},${0.10 + rnd() * 0.12})`;
      g.lineWidth = 0.8 + rnd();
      g.beginPath();
      const x = rnd() * 512,
        y = rnd() * 512;
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 150, y + (rnd() - 0.5) * 60);
      g.stroke();
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex(c, 1.6, 1.6), bumpMap: tex(hb, 1.6, 1.6, 1), bumpScale: 0.5, roughness: 0.96 });
}
const PAPPE = [pappe('#ad8d5e'), pappe('#9b7d52'), pappe('#b59868')];
{
  const band = mat('#cdbb92', 0.55),
    schrift = (t, w, h, schraeg) =>
      new THREE.MeshStandardMaterial({
        map: tex(
          canvas(512, Math.round((512 * h) / w), (c, cw, ch) => {
            c.clearRect(0, 0, cw, ch);
            c.fillStyle = 'rgba(28,24,40,.86)';
            c.font = `600 ${Math.round(ch * 0.62)}px ${F.hand}`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.translate(cw / 2, ch / 2);
            c.rotate(schraeg || 0);
            c.fillText(t, 0, 0, cw * 0.94);
          })
        ),
        transparent: true,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
  [
    [-2.75, 0.22, -2.45, 0.62, 0.44, 0.5, 0.1, 'Programme 1987–94'],
    [-2.72, 0.62, -2.42, 0.5, 0.36, 0.44, -0.2, ''],
    [-2.2, 0.17, -2.6, 0.44, 0.34, 0.4, 0.4, 'Felle'],
    [2.9, 0.2, 2.4, 0.5, 0.4, 0.5, 0.2, 'Tournee'],
    [2.86, 0.56, 2.42, 0.4, 0.3, 0.4, -0.1, ''],
    [-2.9, 0.18, 2.55, 0.5, 0.36, 0.46, 0.3, 'Mama']
  ].forEach((b, i) => {
    const g = grp(b[0], b[1], b[2], b[6]);
    box(g, b[3], b[4], b[5], PAPPE[i % 3], 0, 0, 0, { b: 0.008 });
    /* Klebeband über die Stoßkante oben und an den Seiten herunter */
    bx(g, 0.055, 0.002, b[5] + 0.004, band, 0, b[4] / 2 + 0.0005, 0, { ns: 1 });
    [-1, 1].forEach(q => bx(g, 0.055, 0.07, 0.002, band, 0, b[4] / 2 - 0.035, (q * (b[5] + 0.002)) / 2, { ns: 1 }));
    /* Beschriftung auf der Seite, die in den Raum schaut */
    if (b[7]) {
      const zur = b[2] > 0 ? -1 : 1,
        w = Math.min(b[3] * 0.8, 0.42),
        h = w * 0.3;
      plane(g, w, h, schrift(b[7], w, h, (rnd() - 0.5) * 0.12), 0.02, -0.02, (zur * b[5]) / 2 + zur * 0.0015, { r: [0, zur > 0 ? 0 : PI, 0], ns: 1 });
    }
  });
}
/* Läufer vor dem Schreibtisch: gewebter Flickenteppich mit Fransen. Der Lichtfleck der Sonne fällt auf die blanken Dielen. */
{
  const W = 1024,
    H = 632,
    fr = 44, // Fransen an beiden Schmalseiten
    hoch = document.createElement('canvas');
  hoch.width = W;
  hoch.height = H;
  const hg = hoch.getContext('2d');
  hg.fillStyle = '#000';
  hg.fillRect(0, 0, W, H);
  const bild = canvas(W, H, c => {
    c.clearRect(0, 0, W, H);
    const farben = ['#8a2e2a', '#27344f', '#c39a4c', '#d6cab0', '#5a3a2a', '#6c7653', '#a44a36', '#1f2a3d', '#b9a27a'];
    /* Kante leicht wellig */
    const rand = y => 5 + 3 * Math.sin(y * 0.021) + 2 * Math.sin(y * 0.063 + 1);
    c.save();
    c.beginPath();
    c.moveTo(fr, 6);
    for (let x = fr; x <= W - fr; x += 16) c.lineTo(x, 6 + 2 * Math.sin(x * 0.03));
    for (let y = 6; y <= H - 6; y += 16) c.lineTo(W - fr - rand(y) + 5, y);
    for (let x = W - fr; x >= fr; x -= 16) c.lineTo(x, H - 6 - 2 * Math.sin(x * 0.027 + 2));
    for (let y = H - 6; y >= 6; y -= 16) c.lineTo(fr + rand(y + 40) - 5, y);
    c.closePath();
    c.clip();
    hg.save();
    hg.fillStyle = '#777';
    hg.fillRect(fr - 6, 0, W - 2 * fr + 12, H);
    /* Streifen quer, unterschiedlich breit */
    let x = fr - 8;
    while (x < W - fr + 8) {
      const b = 10 + Math.floor(rnd() * 5) * 9 + (rnd() > 0.7 ? 40 : 0);
      c.fillStyle = farben[Math.floor(rnd() * farben.length)];
      c.fillRect(x, 0, b + 1, H);
      /* jeder Streifen aus Stoffresten: Flecken in Längsrichtung */
      for (let k = 0; k < b * 1.4; k++) {
        c.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,210' : '20,12,8'},${0.04 + rnd() * 0.1})`;
        c.fillRect(x + rnd() * b, rnd() * H, 2 + rnd() * 3, 14 + rnd() * 60);
      }
      x += b;
    }
    /* Kettfäden: feine helle Linien in Längsrichtung, darüber die Schussreihen */
    for (let y = 0; y < H; y += 4) {
      c.fillStyle = 'rgba(235,225,200,.20)';
      c.fillRect(0, y, W, 1);
      c.fillStyle = 'rgba(0,0,0,.16)';
      c.fillRect(0, y + 2, W, 1);
      hg.fillStyle = '#aaa';
      hg.fillRect(0, y, W, 2);
    }
    for (let xx = fr; xx < W - fr; xx += 6) {
      c.fillStyle = 'rgba(0,0,0,.10)';
      c.fillRect(xx, 0, 1, H);
      hg.fillStyle = 'rgba(0,0,0,.35)';
      hg.fillRect(xx, 0, 2, H);
    }
    /* abgetreten in der Mitte, staubig am Rand */
    const g = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.5);
    g.addColorStop(0, 'rgba(214,200,172,.20)');
    g.addColorStop(0.6, 'rgba(214,200,172,.05)');
    g.addColorStop(1, 'rgba(40,28,18,.22)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${rnd() > 0.5 ? '255,245,225' : '0,0,0'},${rnd() * 0.10})`;
      c.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    c.restore();
    hg.restore();
    /* Fransen */
    for (let y = 9; y < H - 9; y += 5) {
      [0, 1].forEach(seite => {
        const l = fr - 10 - rnd() * 14,
          x0 = seite ? W - fr - 4 : fr + 4,
          dy = (rnd() - 0.5) * 9;
        c.strokeStyle = `rgba(${205 + Math.floor(rnd() * 30)},${190 + Math.floor(rnd() * 28)},${160 + Math.floor(rnd() * 26)},1)`;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(x0, y);
        c.quadraticCurveTo(x0 + (seite ? 1 : -1) * l * 0.5, y + dy * 0.2, x0 + (seite ? 1 : -1) * l, y + dy);
        c.stroke();
        hg.strokeStyle = '#555';
        hg.lineWidth = 2;
        hg.beginPath();
        hg.moveTo(x0, y);
        hg.lineTo(x0 + (seite ? 1 : -1) * l, y + dy);
        hg.stroke();
      });
    }
  });
  /* Deckung als eigenes Bild, darunter die Fransenfarbe: so läuft beim Verkleinern nichts Dunkles in die Fransen */
  const deck = canvas(W, H, c => {
      c.clearRect(0, 0, W, H);
      c.drawImage(bild, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#fff';
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
    }),
    voll = canvas(W, H, c => {
      c.fillStyle = '#d2c2a2';
      c.fillRect(0, 0, W, H);
      c.drawImage(bild, 0, 0);
    });
  const m = pmat(voll, { roughness: 1, alphaMap: tex(deck, 0, 0, 1), alphaTest: 0.5, bumpMap: tex(hoch, 0, 0, 1), bumpScale: 1.4 });
  plane(SC, 1.78, 1.1, m, 0.05, 0.006, -1.62, { r: [-PI / 2, 0, 0.05], ns: 1 });
}

/* Spinnweben in den Ecken unter dem Dach, Lichthof um die Glühbirne */
{
  const netz = tex(
    canvas(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(232,226,210,.55)';
      c.lineWidth = 1;
      const n = 7,
        L = i => 150 + 90 * Math.abs(Math.sin(i * 2.3));
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * (PI / 2);
        c.beginPath();
        c.moveTo(2, 2);
        c.lineTo(2 + Math.cos(a) * L(i), 2 + Math.sin(a) * L(i));
        c.stroke();
      }
      for (let r = 22; r < 230; r += 15 + rnd() * 12) {
        c.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * (PI / 2),
            rr = Math.min(r, L(i) - 6) * (1 - 0.06 * (i % 2)),
            x = 2 + Math.cos(a) * rr,
            y = 2 + Math.sin(a) * rr;
          if (!i) c.moveTo(x, y);
          else {
            const a0 = ((i - 0.5) / n) * (PI / 2);
            c.quadraticCurveTo(2 + Math.cos(a0) * rr * 0.9, 2 + Math.sin(a0) * rr * 0.9, x, y);
          }
        }
        c.stroke();
      }
      /* Staub in den Fäden */
      for (let i = 0; i < 160; i++) {
        c.fillStyle = `rgba(225,218,200,${rnd() * 0.22})`;
        const a = rnd() * (PI / 2),
          r = rnd() * 150;
        c.fillRect(2 + Math.cos(a) * r, 2 + Math.sin(a) * r, 2, 1);
      }
    })
  );
  const wm = new THREE.MeshStandardMaterial({ map: netz, transparent: true, opacity: 0.8, roughness: 1, side: 2, depthWrite: false });
  [
    [-3.44, 1.24, 0.72, 0.62, [0, PI / 2, PI]], // am Kniestock neben dem Regal, unter der Fußpfette
    [-2.05, 2.5, -2.97, 0.6, [0, 0, -2.2]], // an der Fensterwand unter der Dachschräge
    [1.72, 2.36, 2.47, 0.5, [0, PI, -0.6]], // am Schornstein
    [3.44, 1.22, -2.2, 0.55, [0, -PI / 2, PI]] // hinter dem Notenständer
  ].forEach(([x, y, z, g, r]) => {
    const e = plane(SC, g, g, wm, x, y, z, { r, ns: 1 });
    e.receiveShadow = false;
    e.renderOrder = 3;
  });
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: fleck, color: '#ffc988', transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending }));
  hof.position.set(0, 2.16, -0.35);
  hof.scale.set(0.7, 0.7, 1);
  hof.renderOrder = 5;
  SC.add(hof);
}

/* Dinge ohne Aufgabe: antippbar, aber nicht verwendbar */
const DEKO = {
  stifte: () => 'Ein Becher mit Stiften. Sie sind alle eingetrocknet.',
  koffer: () => (S.scr[2] ? 'Ein offener Reisekoffer mit Wäsche. Sonst liegt nichts mehr darin.' : 'Ein offener Reisekoffer mit Wäsche. Seht genau hinein.'),
  fenster: () => 'Durch das runde Fenster fällt die tiefe Nachmittagssonne. Draußen liegt Schnee auf den Dächern, ein Kirchturm ragt heraus. Öffnen lässt sich das Fenster nicht.'
};
hit(DESK, 'd:stifte', 0.12, 0.3, 0.12, 0.49, 0.92, -0.2).userData.at = 'desk';
hit(KOFFER, 'd:koffer', 0.8, 0.5, 0.6, 0, 0.25, 0);
hit(SC, 'd:fenster', 1.1, 1.1, 0.1, 0, 2.28, -2.95);

/* ---------- Ansichten und Kamera ---------- */
const H = {};
HIT.forEach(h => {
  H[h.userData.id] = h;
});
const HOME = V(-0.3, 1.5, -0.15),
  VIEW = {},
  RC = new THREE.Raycaster(),
  TW = [];
const vw = (n, g, p, l, b, h, dx) => {
  g.updateWorldMatrix(true, false);
  VIEW[n] = { p: g.localToWorld(V(...p)), l: g.localToWorld(V(...l)), b, h };
  /* Verschiebung nach rechts, nur für die berechneten Ansichten (Handy, hochkant) */
  if (dx) VIEW[n].off = g.localToWorld(V(l[0] + dx, l[1], l[2])).sub(VIEW[n].l);
};
vw('desk', DESK, [0.1, 1.5, 0.74], [0.1, 0.79, 0.04], 1.56, 0.75);
vw('drawer', DESK, [0.24, 1.2, 1.02], [0.22, 0.66, 0.46], 0.64, 0.42);
vw('shelf', SHELF, [0.2, 1.4, 1.12], [0.2, 0.66, -0.03], 1.08, 1.1, 0.035);
vw('boom', BOOM, [0, 0.97, 1.34], [0, 0.97, 0], 1.14, 0.9);
vw('pauke', PAUKE, [0.62, 1.56, -0.62], [0, 0.8, 0], 0.86, 0.75);
vw('koffer', SHELF, [0.36, 1.74, 0.55], [0.36, 1.07, -0.02], 0.66, 0.36);
vw('reihe', SHELF, [0.036, 0.82, 1.0], [0.036, 0.665, 0.03], 0.53, 0.36);
/* Handy: die kürzere Bildschirmseite ist schmal */
const handy = () => Math.min(innerWidth, innerHeight) < 600;
/* Stufenweise näher heran: am Handy und überall, wo das Bild hochkant oder fast quadratisch ist */
const gestuft = () => handy() || CAM.aspect < 1.2;
/* Kamerastand für eine Ansicht. iPad quer: wie festgelegt. Sonst so nah, dass der Ausschnitt zwischen Kopfzeile und Text passt. */
function ansicht(n) {
  const v = VIEW[n];
  if (!gestuft()) return { p: v.p.clone(), q: lookQ(v.p, v.l) };
  const H = innerHeight,
    oben = 60,
    unten = handy() ? (H < 500 ? 84 : 140) : 160,
    tv = Math.tan((CAM.fov * PI) / 360),
    frei = Math.max(0.5, (H - oben - unten) / H),
    d = Math.max(v.h / 2 / (tv * frei), v.b / 2 / (tv * CAM.aspect)) * 1.04,
    l = v.off ? v.l.clone().add(v.off) : v.l,
    p = l.clone().addScaledVector(v.p.clone().sub(v.l).normalize(), d),
    q = lookQ(p, l);
  /* ein Stück nach oben rücken, damit unten Platz für die Sprechblase bleibt */
  p.addScaledVector(V(0, 1, 0).applyQuaternion(q), -((unten - oben) / H) * d * tv);
  return { p, q };
}
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const tw = (d, f, done) => {
  TW.push({ t: 0, d, f, done });
};
function move(o, p1, q1, d, arc, done) {
  const p0 = o.position.clone(),
    q0 = o.quaternion.clone();
  p1 = p1 || p0;
  q1 = q1 || q0;
  tw(
    d || 0.6,
    k => {
      const e = ease(k);
      o.position.lerpVectors(p0, p1, e);
      o.quaternion.slerpQuaternions(q0, q1, e);
      o.position.y += Math.sin(k * PI) * (arc || 0);
      shade();
    },
    done
  );
}
const lookQ = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
let mode = 'room',
  busy = 0,
  sel = -1,
  tsel = -1,
  yaw = PI,
  pitch = -0.04,
  camP = HOME.clone(),
  camQ = Q(pitch, yaw, 0),
  camTw = 0,
  shakeA = 0,
  fin = 0,
  playPart = -1,
  lastPos = -1;
let flugNr = 0;
function fly(p, q, d, done) {
  const p0 = camP.clone(),
    q0 = camQ.clone(),
    nr = ++flugNr; // beginnt eine neue Fahrt, führt nur noch sie die Kamera
  camTw++;
  tw(
    d || 0.9,
    k => {
      if (nr !== flugNr) return;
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
const stand = n => ansicht(n === 'desk' && S.played && !S.ready ? 'drawer' : n);
/*HUELLE-E<*/
/* ---------- Gehen: zu Fuß über die Dielen ----------
   Ein Tipp auf den Boden führt dorthin, um die Möbel herum. Unter der Dachschräge duckt man sich. Schritte klingen auf Holz, ab und zu knarrt eine Diele. */
const AUGE = 1.5,
  dachH = x => KN + ((HW - Math.abs(x)) * (TOP - KN)) / HW,
  augeBei = x => Math.min(AUGE, dachH(x) - 0.42),
  START = [-0.3, -0.15];
/* Was im Weg steht: x von, x bis, z von, z bis */
const STEHT = [
  [-0.87, 0.87, -2.93, -2.18], // Schreibtisch
  [-3.32, -2.98, -1.62, 0.22], // Regal
  [2.8, 3.1, -1.45, -0.25], // Bank mit den Boomwhackers
  [2.0, 2.56, -2.59, -2.02], // Notenständer
  [-2.61, -1.6, 1.03, 2.03], // Pauke
  [1.66, 2.8, 1.33, 2.43], // Koffer
  [-3.08, -1.92, -2.87, -2.14], // Kartons hinten links
  [2.61, 3.19, 2.11, 2.69], // Kartons vorn rechts
  [-3.22, -2.58, 2.24, 2.86], // Kartons vorn links
  [1.16, 1.68, 2.48, 3.0] // Schornstein
];
const RA = 0.1,
  RX = 59,
  RZ = 57,
  RX0 = -2.9,
  RZ0 = -2.8,
  RFREI = new Uint8Array(RX * RZ),
  RENG = new Float32Array(RX * RZ);
for (let j = 0; j < RZ; j++)
  for (let i = 0; i < RX; i++) {
    const x = RX0 + i * RA,
      z = RZ0 + j * RA;
    let d = Math.min(2.72 - Math.abs(x), 2.72 - Math.abs(z));
    for (const [a, b, c, e] of STEHT) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - e)));
    RFREI[j * RX + i] = d > 0.24 ? 1 : 0;
    RENG[j * RX + i] = d < 0.45 ? 1.5 : 1; // lieber etwas Abstand halten
  }
const rZelle = p => Math.round((klemm(p[1], RZ0, RZ0 + (RZ - 1) * RA) - RZ0) / RA) * RX + Math.round((klemm(p[0], RX0, RX0 + (RX - 1) * RA) - RX0) / RA),
  rOrt = k => [RX0 + (k % RX) * RA, RZ0 + Math.floor(k / RX) * RA];
function freieStelle(x, z) {
  let best = null;
  for (let k = 0; k < RX * RZ; k++) {
    if (!RFREI[k]) continue;
    const [u, v] = rOrt(k),
      d = (u - x) * (u - x) + (v - z) * (v - z);
    if (!best || d < best[2]) best = [u, v, d];
  }
  return best[2] < 0.0026 ? [x, z] : [best[0], best[1]];
}
/* kürzester Weg im Raster (A*), danach gerade gezogen */
function wegSuchen(a, z) {
  const A = rZelle(a),
    Zl = rZelle(z),
    Gk = new Float64Array(RX * RZ).fill(1e9),
    ZU = new Uint8Array(RX * RZ),
    VON = new Int32Array(RX * RZ).fill(-1),
    H1 = k => Math.hypot(rOrt(k)[0] - z[0], rOrt(k)[1] - z[1]),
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
  if (A === Zl) return [a, z];
  Gk[A] = 0;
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
        if (u < 0 || v < 0 || u >= RX || v >= RZ || !RFREI[n] || ZU[n]) continue;
        if (di && dj && (!RFREI[j * RX + u] || !RFREI[v * RX + i])) continue;
        const g = Gk[k] + Math.hypot(di, dj) * RA * RENG[n];
        if (g < Gk[n]) {
          Gk[n] = g;
          VON[n] = k;
          rein([g + H1(n), n]);
        }
      }
  }
  let W = [];
  if (VON[Zl] >= 0) for (let k = Zl; k >= 0; k = VON[k]) W.push(rOrt(k));
  W = W.length ? W.reverse() : [a, z];
  W[0] = a;
  W[W.length - 1] = z;
  const sicht = (p, q) => {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05);
    for (let i = 1; i < n; i++) if (!RFREI[rZelle([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n])]) return false;
    return true;
  };
  const P = [W[0]];
  for (let i = 0; i < W.length - 1; ) {
    let k = W.length - 1;
    while (k > i + 1 && !sicht(W[i], W[k])) k--;
    P.push(W[k]);
    i = k;
  }
  return P;
}
/* Punktfolge -> dichte, an den Ecken gerundete Bahn: x, z, zurückgelegte Strecke */
function bahn(P) {
  let D = [];
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) D.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const mittel = (F, w) =>
    F.map((_, i) => {
      const r = Math.min(w, i, F.length - 1 - i);
      let s = 0;
      for (let k = i - r; k <= i + r; k++) s += F[k];
      return s / (2 * r + 1);
    });
  for (let q = 0; q < 2; q++) {
    const X = mittel(D.map(p => p[0]), 5),
      Zz = mittel(D.map(p => p[1]), 5);
    D = D.map((_, i) => [X[i], Zz[i]]);
  }
  let s = 0;
  return D.map((p, i) => {
    if (i) s += Math.hypot(p[0] - D[i - 1][0], p[1] - D[i - 1][1]);
    return [p[0], p[1], s];
  });
}
const GANG = { an: 0 };
function bahnPunkt(s) {
  const P = GANG.P;
  let i = GANG.i || 0;
  if (P[i][2] > s) i = 0;
  while (i < P.length - 2 && P[i + 1][2] < s) i++;
  GANG.i = i;
  const a = P[i],
    b = P[Math.min(i + 1, P.length - 1)],
    k = b[2] > a[2] ? klemm((s - a[2]) / (b[2] - a[2]), 0, 1) : 0;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
let fuss = 0,
  letzterTritt = -1,
  knarrtIn = 3;
const aufLaeufer = (x, z) => x > -0.8 && x < 0.9 && z > -2.15 && z < -1.1;
function tritt(x, z, k = 1) {
  fuss ^= 1;
  const pan = fuss ? 0.14 : -0.14,
    zf = () => 0.85 + Math.random() * 0.3,
    weich = aufLaeufer(x, z);
  let t = Math.floor(Math.random() * 14);
  if (t === letzterTritt) t = (t + 5) % 14;
  letzterTritt = t;
  klang('gang', { teil: t, laut: (weich ? 0.2 : 0.5) * k * zf(), pan, hall: 0.25, hoehe: (weich ? 0.8 : 0.96) + Math.random() * 0.08, dumpf: weich ? 900 : 0 });
  if (!weich && --knarrtIn <= 0) {
    knarrtIn = 3 + Math.floor(Math.random() * 6);
    klang('diele', { teil: Math.floor(Math.random() * 4), laut: 0.16 * k * zf(), pan, hall: 0.3, wann: 0.05, hoehe: 0.9 + Math.random() * 0.2 });
  }
}
const wenigBewegung = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
};
let gangNr = 0,
  SOFORT = /[?&]flink=1/.test(location.search) ? 1 : 0; // Prüfläufe: ohne Weg sofort ankommen
function gangAus() {
  gangNr++;
  if (!GANG.an) return;
  GANG.an = 0;
  HOME.set(camP.x, augeBei(camP.x), camP.z);
  camTw--;
  busy--;
}
/* Losgehen. o: { blick: Richtung am Ziel, nach: feste Punkte hinter dem Ziel, done } */
function laufe(ziel, o = {}) {
  zoomAus();
  busy++;
  camTw++;
  const nr = ++gangNr,
    ende = () => {
      camTw--;
      busy--;
      if (nr === gangNr) o.done && o.done();
    },
    a = freieStelle(camP.x, camP.z),
    P = bahn(wegSuchen(a, freieStelle(ziel[0], ziel[1])).concat(o.nach || [])),
    E = P[P.length - 1],
    L = E[2];
  HOME.set(E[0], augeBei(E[0]), E[1]);
  if (SOFORT || wenigBewegung()) {
    if (!SOFORT) [0, 0.45].forEach(t => setTimeout(() => tritt(E[0], E[1], 0.8), t * 1000));
    if (o.blick != null) yaw = o.blick;
    pitch = -0.04;
    camP.copy(HOME);
    camQ.copy(Q(pitch, yaw, 0));
    return ende();
  }
  const los = () => {
    if (nr !== gangNr) return ende();
    Object.assign(GANG, { an: 1, P, L, s: 0, i: 0, v: 0, ph: 0.55, eile: 0, frei: 0, richt: null, blick: o.blick, v0: L < 2.2 ? 0.95 : 1.15, done: ende });
  };
  /* aus der Nahansicht erst aufrichten */
  const auf = V(a[0], augeBei(a[0]), a[1]),
    d = camP.distanceTo(auf);
  if (d < 0.08) return los();
  const v = V(0, 0, -1).applyQuaternion(camQ);
  yaw = Math.atan2(-v.x, -v.z);
  pitch = klemm(Math.asin(klemm(v.y, -1, 1)) * 0.35, -0.3, 0.3);
  fly(auf, Q(pitch, yaw, 0), klemm(d * 0.9, 0.45, 1), los);
}
const dreh = (von, nach) => Math.atan2(Math.sin(nach - von), Math.cos(nach - von));
function laufen(dt) {
  const g = GANG;
  if (!g.an) return;
  const p = bahnPunkt(g.s),
    q = bahnPunkt(Math.min(g.L, g.s + 0.8)),
    rest = g.L - g.s;
  /* der Blick folgt dem Weg, solange niemand selbst zieht */
  let fehl = 0;
  if (!g.frei) {
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.12) g.richt = Math.atan2(-(q[0] - p[0]), -(q[1] - p[1]));
    if (rest < 0.9 && g.blick != null) g.richt = g.blick;
    if (g.richt != null) {
      fehl = dreh(yaw, g.richt);
      yaw += klemm(fehl * (1 - Math.exp(-dt * 3.4)), -2 * dt, 2 * dt);
    }
    pitch += ((rest < 0.9 ? -0.04 : -0.09) - pitch) * (1 - Math.exp(-dt * 1.6));
  }
  /* erst umdrehen, dann gehen; am Ziel auslaufen */
  const soll = Math.min(g.v0 * (g.eile ? 1.8 : 1), Math.sqrt(2.6 * Math.max(0, rest)) + 0.1) * (g.frei ? 1 : klemm(1.35 - Math.abs(fehl) * 1.05, 0.06, 1));
  g.v += klemm(soll - g.v, -3.4 * dt, 2.1 * dt);
  const weit = Math.min(rest, g.v * dt);
  g.s += weit;
  const lang = klemm(0.44 + g.v * 0.17, 0.48, 0.9), // Schrittlänge wächst mit dem Tempo
    vor = g.ph;
  g.ph += weit / lang;
  const n = bahnPunkt(g.s),
    vf = klemm(g.v / 1.15, 0, 1.15);
  if (Math.floor(g.ph) > Math.floor(vor)) tritt(n[0], n[1], 0.75 + 0.25 * vf);
  const auf = -Math.cos(2 * PI * g.ph) * 0.016 * vf,
    seit = Math.sin(PI * g.ph) * 0.011 * vf;
  camP.set(n[0] + Math.cos(yaw) * seit, augeBei(n[0]) + auf, n[1] - Math.sin(yaw) * seit);
  camQ.copy(Q(pitch + Math.sin(2 * PI * g.ph) * 0.0014 * vf, yaw, Math.sin(PI * g.ph) * 0.0022 * vf));
  if (g.L - g.s < 0.012) {
    g.an = 0;
    tritt(n[0], n[1], 0.55);
    HOME.set(n[0], augeBei(n[0]), n[1]);
    if (g.blick != null && !g.frei) {
      /* am Ziel zu Ende drehen */
      const y0 = yaw,
        dd = dreh(yaw, g.blick);
      if (Math.abs(dd) > 0.03) {
        const f = g.done;
        return tw(
          klemm(Math.abs(dd) * 0.5, 0.15, 0.5),
          k => {
            yaw = y0 + dd * ease(k);
            camP.copy(HOME);
            camQ.copy(Q(pitch, yaw, 0));
          },
          f
        );
      }
    }
    g.done();
  }
}
/* Ein Tipp auf den Boden */
function hin(x, z) {
  if (GANG.an && Math.hypot(HOME.x - x, HOME.z - z) < 0.7) return (GANG.eile = 1);
  gangAus();
  const f = freieStelle(klemm(x, -2.7, 2.7), klemm(z, -2.7, 2.7));
  if (Math.hypot(f[0] - camP.x, f[1] - camP.z) < 0.15) return;
  laufe(f);
}
/* Standplatz vor einer Station: gut einen Meter vor dem, was man dort ansieht */
const ORT = {};
function standort(n) {
  if (ORT[n]) return ORT[n];
  const v = VIEW[n],
    dx = v.p.x - v.l.x,
    dz = v.p.z - v.l.z,
    d = Math.hypot(dx, dz) || 1;
  return (ORT[n] = freieStelle(v.l.x + (dx / d) * 1.25, v.l.z + (dz / d) * 1.25));
}
/*>HUELLE-E*/
/* Zu einer Station: erst hingehen, dann aus der Nähe ansehen */
function go(n) {
  if (busy || mode === n) return;
  if (n !== 'koffer' && n !== 'reihe') {
    const ort = standort(n),
      l = VIEW[n].l;
    if (Math.hypot(camP.x - ort[0], camP.z - ort[1]) > 0.5) {
      if (mode !== 'room') {
        punkteStopp();
        mode = 'room';
        sel = tsel = -1;
        sync();
        ui(1);
      }
      return laufe(ort, { blick: Math.atan2(-(l.x - ort[0]), -(l.z - ort[1])), done: () => nahe(n) });
    }
    HOME.set(ort[0], augeBei(ort[0]), ort[1]);
  }
  nahe(n);
}
function nahe(n) {
  if (busy || mode === n) return;
  punkteStopp();
  if (S.merged && (n === 'boom' || n === 'pauke')) sheet(n === 'boom' && !S.played && !S.real ? S.phr : -1);
  const z = stand(n);
  if (n === 'boom') stopAll();
  const naeher = n === 'koffer' || n === 'reihe';
  mode = n;
  sel = tsel = -1;
  if (!naeher) S.role++;
  zoomAus();
  fly(z.p, z.q, naeher ? 0.7 : 0.9);
  sync();
  ui(1);
  save();
}
function back() {
  if (busy || mode === 'room') return;
  punkteStopp();
  zoomAus();
  /* aus der Nahansicht erst zum ganzen Regal; wer eine Kassette trägt, geht gleich in den Raum */
  if ((mode === 'koffer' || mode === 'reihe') && S.hand == null) {
    mode = 'shelf';
    sel = tsel = -1;
    const z = ansicht('shelf');
    fly(z.p, z.q, 0.7);
    sync();
    ui(1);
    return;
  }
  const l = VIEW[mode].l;
  yaw = Math.atan2(-(l.x - HOME.x), -(l.z - HOME.z));
  pitch = Math.max(-0.55, Math.atan2(l.y - HOME.y, Math.hypot(l.x - HOME.x, l.z - HOME.z)));
  if (fin) {
    fin = 0;
    stopAll();
  }
  mode = 'room';
  sel = tsel = -1;
  fly(HOME, Q(pitch, yaw, 0), 0.8);
  sync();
  ui(1);
}

/* ---------- Oberfläche ---------- */
const PN = ['Rot', 'Blau', 'Gelb', 'Grün'];
const say = t => {
  $('txt').textContent = t || '';
};
function acts(list) {
  const a = $('act');
  a.textContent = '';
  (list || []).forEach(([t, f, c, hold]) => {
    const b = document.createElement('button');
    b.textContent = t;
    if (c) b.className = c;
    if (hold) {
      let h;
      const up = () => clearTimeout(h);
      b.onpointerdown = () => {
        audio();
        h = setTimeout(f, 1400);
      };
      b.onpointerup = b.onpointerleave = b.onpointercancel = up;
    } else
      b.onclick = e => {
        audio();
        f(e);
      };
    a.appendChild(b);
  });
}
/* Hören mit Übergabe am Kasten mit den fünf Rädern: -1 = frei, 0 = Teil 1 gemeinsam, 1 bis 4 = Hörrunde für Teil 2 bis 5 */
const hoerStand = () => (!S.ohr || S.ready || S.hoer > 4 ? -1 : S.hoer);
const hoerRunde = () =>
  S.played && S.tape === 't2' && mode === 'desk' && hoerStand() > 0 ? { ohr: (S.hb + S.hoer) % S.n, hand: (S.hb + S.hoer + 1) % S.n } : null;
function role() {
  const r = $('rolle');
  r.hidden = !S.on;
  const h = hoerRunde(),
    a = h ? h.ohr : S.role % S.n,
    b = h ? h.hand : (S.role + 1) % S.n;
  r.firstElementChild.style.background = PCOL[a];
  r.lastElementChild.textContent = h ? `${PN[a]} hört mit Augen zu, ${PN[b]} bedient` : `${PN[a]} bedient, ${PN[b]} entscheidet`;
}
function hoerText() {
  const hr = hoerStand();
  if (hr < 0)
    return S.lock.includes(0)
      ? 'Fünf Teile auf dem Band, fünf Räder am Kasten. Tippt ein Rad an, um den Buchstaben zu wechseln.'
      : 'Alle fünf Räder stehen. „Kasten öffnen“ prüft eure Buchstaben. Ihr könnt jeden Teil noch einmal hören.';
  if (!hr) return 'Hört Teil 1 gemeinsam. Er ist der Maßstab und bekommt den ersten Buchstaben. Tippt das erste Rad an.';
  const h = hoerRunde();
  return `Teil ${hr + 1}: ${PN[h.ohr]} schließt die Augen. ${PN[h.hand]} spielt erst Teil 1, dann Teil ${hr + 1}, und stellt danach Rad ${hr + 1}.`;
}
const stage = () => (S.scr.includes(0) ? 'such' : !S.merged ? 'legen' : !S.played ? 'boom' : !S.ready ? 'form' : !S.open ? 'pauke' : 'frei');
const tapeName = () =>
  S.tape == null ? '' : S.tape === 't2' ? 'Joseph Haydn, Sinfonie Nr. 94, 2. Satz, Fortsetzung' : `${TAPES[S.tape].k}, ${TAPES[S.tape].t}`;
function ui(txt) {
  $('back').hidden = mode === 'room';
  $('hilfe').hidden = !S.on;
  role();
  $('sheet').hidden = !(S.merged && (mode === 'boom' || mode === 'pauke'));
  const L = [];
  if (mode === 'room') {
    if (txt) say(S.open ? 'Die Tür steht offen.' : '');
  } else if (mode === 'desk') {
    const n = S.scr.filter(x => x).length,
      hr = hoerStand();
    if (S.tape === 't2') {
      if (hr < 0) [0, 1, 2, 3, 4].forEach(i => L.push(['Teil ' + (i + 1), () => part(i), playPart === i ? '' : 'q']));
      else {
        L.push([hr ? 'Teil 1 zum Vergleich' : 'Teil 1', () => part(0), playPart === 0 ? '' : 'q']);
        if (hr) L.push(['Teil ' + (hr + 1), () => part(hr), playPart === hr ? '' : 'q']);
      }
      if (playing) L.push(['Stopp', stopAll, 'q']);
      if (!S.ready) L.push(hr < 0 ? ['Kasten öffnen', tryLock] : [hr ? 'Rad steht, tauschen' : 'Rad steht, weiter', hoerWeiter]);
    } else if (S.tape != null) L.push([playing ? 'Stopp' : 'Kassette abspielen', () => (playing ? stopAll() : playTape()), playing ? 'q' : '']);
    if (!S.merged && n) {
      if (n === 4 && S.tape === 3) L.push(dotOn ? ['Stopp', stopAll, 'q'] : [sel >= 0 ? 'Schnipsel anhören' : 'Punkte anhören', punkte, 'q']);
      if (sel >= 0) L.push(['Umdrehen', flipSel, 'q']);
      if (sel >= 0 && !S.fix && (S.feder || S.twin)) L.push(['Verbessern', ovFix, 'q']);
      if (n === 4) L.push(['Passt so', check]);
    }
    if (txt)
      say(
        S.ready
          ? 'Der Schlägelkasten ist leer. Die Schlägel liegen bei der Pauke.'
          : S.played
            ? S.tape === 't2'
              ? hoerText()
              : 'Die Schublade ist offen. Darin liegen ein Kasten mit fünf Rädern und eine Kassette.'
            : S.merged
              ? 'Das Notenblatt ist fertig. Mit ihm könnt ihr die Melodie spielen. Wo stehen Instrumente in denselben Farben?'
              : !n
                ? 'Ein Schreibtisch mit Kassettenrekorder. Auf der Platte ist Platz für vier Zettel.'
                : n < 4
                  ? `${n} von 4 Schnipseln liegen hier. Tippt einen an, um ihn anzuheben.`
                  : S.tape == null
                    ? 'Alle vier Schnipsel sind da. Punkte statt Noten. Wie gehören sie zusammen? Der Rekorder ist leer.'
                    : S.tape === 3
                      ? 'Tippt zwei Schnipsel nacheinander an, um sie zu tauschen. Legt sie so, wie die Musik klingt. „Punkte anhören“ spielt eure Reihenfolge.'
                      : 'Tippt zwei Schnipsel nacheinander an, um sie zu tauschen. Legt sie so, wie die Musik klingt.'
      );
  } else if (mode === 'shelf' || mode === 'koffer') {
    if (tsel >= 0) L.push(['Kassette mitnehmen', take]);
    if (txt)
      say(
        mode === 'koffer'
          ? 'Der Kassettenkoffer von Frau Donner. Tippt eine Kassette an und lest, was darauf steht.'
          : gestuft()
            ? 'Kassetten und Bücher. Tippt etwas an, dann geht ihr näher heran.'
            : 'Ein Koffer voller Kassetten, darunter ein paar Bücher. Tippt an, was euch interessiert.'
      );
  } else if (mode === 'reihe') {
    if (txt) say('Bücher und Partituren. Tippt eines an und zieht es heraus.');
  } else if (mode === 'boom') {
    if (!S.merged) {
      if (txt) say('Bunte Röhren, jede klingt anders. Tippt sie an. Was ihr spielen sollt, wisst ihr noch nicht.');
    } else if (!S.played) {
      if (S.real) {
        [0, 1, 2, 3].forEach(i => L.push(['Abschnitt ' + (i + 1), () => demo(i), 'q']));
        L.push(['Gehört und richtig (gedrückt halten)', played, '', 1]);
        if (txt) say('Spielt die Melodie mit echten Boomwhackers. Eine andere Gruppe oder eure Lehrkraft hört zu und bestätigt.');
      } else {
        L.push(['Abschnitt vorspielen', () => demo(S.phr), 'q']);
        if (txt) say(`Spielt den hell markierten Abschnitt (${S.phr + 1} von 4). Die Farbe der Note zeigt die Röhre.`);
      }
    } else if (txt) say('Die Melodie sitzt. Ihr könnt frei weiterspielen.');
  } else if (mode === 'pauke') {
    if (!S.ready) {
      if (txt) say('Eine Pauke. Tippt auf das Fell.');
    } else if (!S.open) {
      if (!fin) L.push(['Band starten', finale]);
      if (txt) say('Startet das Band und schlagt im richtigen Moment auf das Fell. Das Notenblatt hilft beim Mitlesen.');
    } else if (txt) say('Die Pauke hat die Tür geöffnet.');
  }
  if (txt && mode === 'desk' && S.hand != null) say('Eine Kassette liegt auf dem Schreibtisch. Tippt sie oder den Rekorder an, um sie einzulegen.');
  acts(L);
}

/* ---------- Zustand in die Szene übertragen ---------- */
const scrQ = i => Q(-PI / 2, (i - 1.5) * 0.035, 0);
function sync() {
  if (SCR[2].userData.front.fix !== S.fix) scrapNeu(2);
  KISTEN[0].ding.visible = !!KISTEN[0].offen && !S.feder;
  SCR.forEach((g, i) => {
    const on = S.scr[i];
    g.visible = !S.merged;
    g.userData.hit.userData.on = on || S.merged || (i === 0 && !S.cloth) ? 0 : 1;
    if (on) {
      const j = S.ord.indexOf(i);
      g.position.copy(SLOT(j));
      if (j === sel) g.position.y += 0.04;
      g.quaternion.copy(scrQ(i));
    } else {
      g.position.copy(HIDE[i].p);
      g.quaternion.copy(HIDE[i].q);
    }
    g.userData.inn.rotation.y = S.flip[i] ? PI : 0;
  });
  SHM.visible = !!S.merged;
  if (S.cloth) {
    CLOTH.position.set(0.78, -0.025, 0.3);
    CLOTH.scale.set(1.1, 0.09, 1.1);
  } else {
    CLOTH.position.set(0, 0, 0);
    CLOTH.scale.set(1, 1, 1);
  }
  DRAW.position.z = S.played ? 0.34 : 0;
  const hr = S.tape === 't2' ? hoerStand() : -1;
  WHEEL.forEach((w, i) => {
    w.material[2] = WLAB[S.lock[i]];
    w.position.y = 0.042 + (i === hr ? 0.009 : 0); // das Rad, das dran ist, steht ein Stück heraus
    H['w' + i].userData.on = S.played && !S.ready && (hr < 0 || i === hr) ? 1 : 0;
  });
  LIDG.position.z = S.ready ? -0.17 : 0;
  MAL.forEach(m => {
    m.visible = false;
    m.position.set(0, 0.048, m.userData.z0);
  });
  MAL2.visible = !!S.ready;
  TPM.forEach((g, i) => {
    g.visible = S.tape !== i;
    (S.hand === i ? DESK : TRAY).add(g);
    if (S.hand === i) g.position.set(0.5, 0.794, 0.3);
    else g.position.set(-0.2 + (i % 3) * 0.2, 0.046 + (i === tsel ? 0.03 : 0), -0.062 + Math.floor(i / 3) * 0.112);
    H['t' + i].userData.on = S.tape !== i && S.hand !== i ? 1 : 0;
  });
  TAPE2.visible = !!S.played && S.tape !== 't2';
  {
    const h2 = S.hand === 't2';
    (h2 ? DESK : DRAW).add(TAPE2);
    if (h2) TAPE2.position.set(0.5, 0.794, 0.3);
    else TAPE2.position.set(0.22, -0.04, 0.12);
    TAPE2.rotation.y = h2 ? 0 : 0.25;
    H.tape2.userData.on = TAPE2.visible && !h2 ? 1 : 0;
    H.held.userData.on = S.hand != null ? 1 : 0;
  }
  RLAB.material.color.set(S.tape == null ? '#555555' : S.tape === 't2' ? '#a83a24' : TAPES[S.tape].c);
  LEAF.rotation.y = S.open ? -1.75 : 0;
  GLARE.visible = !!S.open;
  DLIGHT.intensity = S.open ? 20 : 0;
  shade();
}

/* ---------- Spielzüge ---------- */
function stopAll() {
  stopTape();
  punkteStopp();
  playPart = -1;
  ui();
}
/* Punkte anhören: die Schnipsel klingen in der gelegten Reihenfolge (oder nur der angehobene), mit dem Klang der Röhren */
let dotT = [],
  dotOn = 0;
function punkteStopp() {
  dotT.forEach(clearTimeout);
  dotT = [];
  if (dotOn) {
    dotOn = 0;
    sync();
  }
}
function punkte() {
  stopTape();
  punkteStopp();
  playPart = -1;
  const ids = sel >= 0 ? [S.ord[sel]] : S.ord.filter(id => S.scr[id]),
    E = 480; // Dauer einer Achtel in Millisekunden
  let t = 0;
  dotOn = 1;
  ids.forEach(id => {
    const g = SCR[id],
      y0 = SLOT(0).y;
    dotT.push(
      setTimeout(() => {
        g.position.y = y0 + 0.035;
        shade();
      }, t * E)
    );
    punkteVon(id).forEach(([k, d]) => {
      dotT.push(setTimeout(() => tube(k), t * E));
      t += d;
    });
    t = Math.ceil(t / 8) * 8; // jeder Schnipsel dauert zwei Takte
    dotT.push(
      setTimeout(
        () => {
          g.position.y = y0;
          shade();
        },
        t * E - 70
      )
    );
  });
  dotT.push(
    setTimeout(
      () => {
        dotT = [];
        dotOn = 0;
        sync();
        ui();
      },
      t * E + 150
    )
  );
  ui();
}
function pick(i) {
  if (S.scr[i]) return;
  if (i === 0 && !S.cloth) return uncover();
  S.scr[i] = 1;
  const g = SCR[i],
    j = S.ord.indexOf(i),
    n = S.scr.filter(x => x).length;
  g.userData.hit.userData.on = 0;
  sfx.paper();
  busy++;
  move(g, SLOT(j), scrQ(i), 1.1, 0.5, () => {
    busy--;
    sync();
  });
  say(
    n === 4
      ? 'Der vierte Schnipsel. Alle liegen jetzt auf dem Schreibtisch unter dem runden Fenster.'
      : n === 1
        ? 'Ein Schnipsel mit bunten Punkten. Er wandert auf den Schreibtisch unter dem runden Fenster.'
        : `Noch ein Schnipsel, ${n} von 4.`
  );
  save();
}
function uncover() {
  if (S.cloth) return;
  S.cloth = 1;
  sfx.paper();
  busy++;
  tw(
    1.0,
    k => {
      const e = ease(k);
      CLOTH.position.set(e * 0.78, Math.sin(k * PI) * 0.22 - e * 0.025, e * 0.3);
      CLOTH.scale.set(1 + e * 0.1, 1 - e * 0.91, 1 + e * 0.1);
      shade();
    },
    () => {
      busy--;
      sync();
    }
  );
  say(S.scr[0] ? 'Unter dem Tuch steht eine Pauke.' : 'Unter dem Tuch steht eine Pauke. Auf dem Fell liegt ein Schnipsel.');
  save();
}
function slot(j) {
  if (S.merged) return;
  const id = S.ord[j];
  if (!S.scr[id] && (sel < 0 || !S.scr[S.ord[sel]])) return;
  if (sel < 0) {
    if (!S.scr[id]) return;
    sel = j;
    sfx.click();
  } else if (sel === j) sel = -1;
  else {
    const a = S.ord[sel];
    S.ord[sel] = id;
    S.ord[j] = a;
    sel = -1;
    sfx.paper();
    save();
  }
  sync();
  ui();
}
function flipSel() {
  if (sel < 0) return;
  const id = S.ord[sel];
  S.flip[id] ^= 1;
  const inn = SCR[id].userData.inn,
    a = inn.rotation.y,
    b = S.flip[id] ? PI : 0;
  sfx.paper();
  tw(0.45, k => {
    inn.rotation.y = a + (b - a) * ease(k);
    shade();
  });
  if (id === 1 && S.flip[id]) say('Auf der Rückseite steht ein Name.');
  if (id === 2 && S.flip[id]) say('Auf der Rückseite steht mit Bleistift: „neu, aus der Partitur“.');
  save();
}
function check() {
  if (S.flip.some(x => x)) return say('Ein Schnipsel liegt noch mit der Rückseite nach oben.');
  if (S.tape == null) return say('Ohne Musik lässt sich das nicht prüfen. Im Rekorder fehlt eine Kassette.');
  const o = S.ord,
    ok = (o[0] === 0 || o[0] === 2) && o[1] === 1 && (o[2] === 0 || o[2] === 2) && o[3] === 3;
  if (S.tape !== 3 && S.tape !== 't2') {
    S.fails++;
    sfx.bad();
    return say(
      S.fails > 1
        ? 'Die Punkte passen nicht zu dieser Musik. Steigt die Melodie auf dem Band so wie auf den Schnipseln?'
        : 'Das passt noch nicht zusammen. Hört den Anfang der Kassette und vergleicht ihn mit den Punkten.'
    );
  }
  if (!ok) {
    S.fails++;
    sfx.bad();
    return say('Die Musik stimmt, die Reihenfolge noch nicht. Hört genau hin: Steigt oder fällt die Melodie am Anfang?');
  }
  if (!S.fix) {
    /* richtig gelegt, aber der neu abgeschriebene Schnipsel endet zu hoch */
    S.fails++;
    S.twin++;
    sfx.bad();
    save();
    ui();
    return say(
      S.twin > 1
        ? 'Vergleicht die zwei Schnipsel mit dem gleichen Anfang, Punkt für Punkt. Einer endet anders als das Band.'
        : 'Fast. Die Reihenfolge stimmt, aber ein Schnipsel endet anders als die Musik. Hört die Punkte und das Band nacheinander.'
    );
  }
  stopTape();
  punkteStopp();
  busy++;
  sel = -1;
  sync();
  sfx.good();
  o.forEach((id, j) => move(SCR[id], V(-0.105 + j * 0.21, 0.79, -2.5), Q(-PI / 2, 0, 0), 0.8, 0.05));
  setTimeout(() => {
    S.merged = 1;
    S.role++;
    sheet(-1);
    sync();
    SHM.scale.set(0.86, 0.86, 0.86);
    tw(0.5, k => {
      const e = 0.86 + 0.14 * ease(k);
      SHM.scale.set(e, e, e);
      shade();
    });
    shakeA = 0.25;
    busy--;
    save();
    ui(1);
    say(
      'Die Schnipsel wachsen zusammen, aus den Punkten werden Noten. Mit diesem Blatt könnt ihr die Melodie selbst spielen. Wo stehen Instrumente in denselben Farben?'
    );
  }, 950);
}
/* Schnipsel verbessern: eine flache Karte. Punkt antippen, höher oder tiefer schieben (jeder Schritt klingt), mit Tinte festschreiben.
   Fest wird nur die richtige Verbesserung: der letzte Punkt des Schnipsels aus dem Koffer auf E. */
let FX = null;
function ovFix() {
  if (sel < 0) return;
  if (!S.feder) return say('Zum Verbessern braucht ihr etwas zum Schreiben. Die Stifte im Becher sind eingetrocknet.');
  const id = S.ord[sel];
  if (S.flip[id]) return say('Dreht den Schnipsel erst wieder um.');
  punkteStopp();
  FX = { id, n: punkteVon(id).map(x => x.slice()), sel: -1, t: 'Welcher Punkt stimmt nicht? Tippt ihn an.' };
  fxZeig();
}
function fxZeig() {
  let t = 0;
  const pk = FX.n
    .map(([k, d], j) => {
      const h = `<button class="pk${j === FX.sel ? ' an' : ''}${TONE[k].y < 0 ? ' tief' : ''}${d > 1 ? ' lang' : ''}" data-x="fxp" data-j="${j}" aria-label="Punkt ${j + 1}: ${TONE[k].n}" aria-pressed="${j === FX.sel}" style="left:${11 + t * 10}%;top:${75 - (TONE[k].y + 3) * 7.4}%;width:${d * 10}%"><i style="background:${TONE[k].c}"></i></button>`;
      t += d;
      return h;
    })
    .join('');
  ov(
    `<h2>Schnipsel verbessern</h2><p id="fxt" aria-live="polite">${FX.t}</p><div class="fxp${FX.id === 2 ? ' neu' : ''}">${pk}</div><div class="row"><button class="q" data-x="fxd">Tiefer</button><button class="q" data-x="fxu">Höher</button><button class="q" data-x="fxh">Schnipsel anhören</button>${S.tape === 3 ? '<button class="q" data-x="fxb">Band hören</button>' : ''}</div><div class="row"><button data-x="fxok">Mit Tinte festschreiben</button><button class="q" data-x="zu">Feder weglegen</button></div>`,
    'fix'
  );
}
function fxSchieb(r) {
  if (FX.sel < 0) {
    FX.t = 'Tippt zuerst den Punkt an, den ihr verschieben wollt.';
    return fxZeig();
  }
  const a = FX.n[FX.sel];
  a[0] = LEITER[klemm(LEITER.indexOf(a[0]) + r, 0, LEITER.length - 1)];
  stopTape();
  tube(a[0]);
  FX.t = 'Schiebt den Punkt, bis der Schnipsel klingt wie auf dem Band. Dann schreibt ihn fest.';
  fxZeig();
}
function fxHoer() {
  stopTape();
  punkteStopp();
  let t = 0;
  FX.n.forEach(([k, d], j) => {
    dotT.push(
      setTimeout(() => {
        tube(k);
        const b = OV.querySelector(`.pk[data-j="${j}"]`);
        if (b) {
          b.classList.add('klingt');
          setTimeout(() => b.classList.remove('klingt'), 300);
        }
      }, t * 480)
    );
    t += d;
  });
}
function fxFest() {
  const orig = punkteVon(FX.id);
  if (FX.n.every((x, j) => x[0] === orig[j][0])) {
    FX.t = 'Ihr habt noch nichts verändert.';
    return fxZeig();
  }
  if (FX.id !== 2 || !FX.n.every((x, j) => x[0] === PHR[2][j][0])) {
    S.fails++;
    sfx.bad();
    FX.t =
      FX.id === 2
        ? 'Die Feder kratzt nur. So klingt es noch nicht wie auf dem Band. Hört den Schnipsel und das Band noch einmal.'
        : 'Die Feder kratzt nur. Dieser Schnipsel klingt schon wie das Band. Sucht den, der anders endet.';
    FX.n = orig.map(x => x.slice());
    FX.sel = -1;
    save();
    return fxZeig();
  }
  S.fix = 1;
  FX = null;
  sel = -1;
  stopTape();
  punkteStopp();
  save();
  ovZu();
  sfx.good();
  sync();
  ui(1);
  say('Die Tinte trocknet. Jetzt endet der Schnipsel wie auf dem Band. Woher kam bloß der falsche Schluss?');
}
function playTape() {
  punkteStopp();
  if (S.tape === 3) haydn(cue().first[0], cue().first[1], () => ui());
  else (synthK() ? tune : record)(TAPES[S.tape], () => ui());
  ui();
  if (!S.merged && S.scr.filter(x => x).length === 4) say('Hört genau zu und vergleicht mit den Punkten auf den Schnipseln.');
}
function part(i) {
  playPart = i;
  haydn(cue().part[i][0], cue().part[i][1], () => {
    playPart = -1;
    ui();
  });
  ui();
}
function take() {
  if (tsel < 0) return;
  stopTape();
  S.hand = tsel;
  const T = TAPES[tsel];
  tsel = -1;
  sfx.click();
  sync();
  ui();
  say(`Ihr nehmt ${T.k.split(' ').pop()} mit und legt die Kassette auf den Schreibtisch. Einlegen müsst ihr sie dort selbst.`);
  save();
}
function putIn() {
  const h = S.hand;
  if (h == null || busy) return;
  const g = h === 't2' ? TAPE2 : TPM[h];
  stopTape();
  playPart = -1;
  busy++;
  sfx.paper();
  move(g, V(-0.475, 0.9, -0.065), null, 0.7, 0.12, () => {
    busy--;
    S.tape = h;
    S.hand = null;
    sfx.click();
    sync();
    ui();
    say(
      h === 't2'
        ? hoerStand() >= 0 && !S.ready
          ? hoerText()
          : 'Die Kassette „Fortsetzung“ steckt im Rekorder. Sie hat fünf Teile. Der Kasten hat fünf Räder.'
        : `${TAPES[h].k.split(' ').pop()} steckt jetzt im Rekorder.`
    );
    if (h === 't2' && hoerStand() >= 0 && !S.hin) {
      S.hin = 1;
      S.hb = S.role % S.n;
      ovOhr();
    }
    save();
  });
}
function ovOhr() {
  ov(
    `<h2>Hören mit Übergabe</h2><p>Auf dem Band sind fünf Teile. Welche sind gleich, welche nur ähnlich, was ist neu?</p><ol><li><b>Eine Person hört mit geschlossenen Augen.</b> Sie entscheidet allein nach dem Ohr.</li><li>Die zweite bedient: erst Teil 1 zum Vergleich, dann den neuen Teil.</li><li>Wer gehört hat, sagt: <b>gleich</b>, <b>gleicher Anfang mit anderem Schluss</b> oder <b>neu</b>. Wer mag, summt den Schluss nach.</li><li>Das Rad bekommt den passenden Buchstaben. Dann wird getauscht.</li></ol><p>Alle anderen hören mit und sagen erst etwas, wenn das Urteil gefallen ist. Die Buchstaben erklärt der Zettel am Notenständer.</p><div class="row"><button data-x="zu">Verstanden</button></div>`,
    '',
    1
  );
}
function hoerWeiter() {
  const r = S.hoer;
  if (!S.lock[r]) return say(`Rad ${r + 1} zeigt noch ein Fragezeichen. Tippt es an.`);
  if (!r && S.lock[0] !== 1) return say('Teil 1 ist der erste Teil. Er bekommt den ersten Buchstaben.');
  stopTape();
  playPart = -1;
  S.hoer = r + 1;
  sfx.click();
  save();
  sync();
  ui(1);
}
function wheel(i) {
  if (!S.played || S.ready) return;
  S.lock[i] = (S.lock[i] % 3) + 1;
  sfx.click();
  sync();
  save();
}
function tryLock() {
  if (S.lock.includes(0)) return say('Am Kasten zeigen noch Räder ein Fragezeichen.');
  if (S.lock.some((v, i) => ['', 'a', 'a′', 'b'][v] !== FORM[i])) {
    S.fails++;
    sfx.bad();
    return say('Der Kasten bleibt zu. Hört die Teile noch einmal und vergleicht jeden mit Teil 1.');
  }
  S.ready = 1;
  S.role++;
  stopTape();
  playPart = -1;
  sfx.good();
  busy++;
  MAL.forEach(m => {
    m.visible = true;
  });
  tw(
    0.7,
    k => {
      LIDG.position.z = -ease(k) * 0.17;
      shade();
    },
    () =>
      setTimeout(() => {
        sfx.paper();
        tw(
          0.7,
          k => {
            const e = ease(k);
            MAL.forEach(m => {
              m.position.set(0, 0.048 + e * 0.42, m.userData.z0 + e * 0.5);
            });
            shade();
          },
          () => {
            busy--;
            sync();
            ui();
            say('Ihr nehmt die beiden Schlägel mit. Jetzt fehlen nur noch die Pauke und der richtige Moment.');
          }
        );
      }, 1500)
  );
  say('Der Kasten springt auf. Darin liegen zwei Paukenschlägel.');
  save();
  ui();
}
function bounce(g) {
  const y = g.position.y;
  tw(
    0.22,
    k => {
      g.position.y = y + Math.sin(k * PI) * 0.03;
      g.scale.y = 1 - Math.sin(k * PI) * 0.04;
    },
    () => {
      g.position.y = y;
      g.scale.y = 1;
      shade();
    }
  );
}
function hitTube(k) {
  tube(k);
  bounce(TUBE[k]);
  if (!S.merged || S.played || S.real) return;
  const ph = PHR[S.phr];
  if (k === ph[S.note][0]) {
    S.note++;
    if (S.note >= ph.length) {
      S.note = 0;
      S.phr++;
      if (S.phr > 3) return played();
      sfx.good();
      sheet(S.phr);
      say(`Abschnitt ${S.phr} sitzt. Weiter mit Abschnitt ${S.phr + 1}.`);
    }
  } else if (S.note > 0) {
    S.note = 0;
    sfx.bad();
    say('Das war eine andere Röhre. Noch einmal vom Anfang des hell markierten Abschnitts.');
  }
  save();
}
let demoT = [];
function demo(i) {
  demoT.forEach(clearTimeout);
  demoT = [];
  let t = 0;
  PHR[i].forEach(([k, d]) => {
    demoT.push(
      setTimeout(() => {
        tube(k);
        bounce(TUBE[k]);
      }, t * 430)
    );
    t += d;
  });
}
function played() {
  if (S.played) return;
  S.played = 1;
  S.phr = 4;
  S.note = 0;
  S.role++;
  sheet(-1);
  sfx.good();
  setTimeout(() => sfx.wood(), 700);
  tw(
    0.8,
    k => {
      DRAW.position.z = ease(k) * 0.34;
      shade();
    },
    sync
  );
  save();
  ui();
  say('Die ganze Melodie! Am Schreibtisch klackt es. Dort ist eine Schublade aufgesprungen.');
}
function finale() {
  if (S.tape !== 't2') return say('Im Rekorder fehlt die Kassette „Fortsetzung“ aus der Schublade.');
  fin = 1;
  ui();
  say('Das Band läuft. Wartet auf euren Moment.');
  haydn(cue().part[2][0], cue().fin, () => {
    if (fin) {
      fin = 0;
      ui();
      say('Verpasst. Der laute Moment kam ohne eure Pauke. Versucht es noch einmal.');
    }
  });
}
function fell() {
  audio();
  const y = SKIN.position.y;
  tw(
    0.25,
    k => {
      SKIN.position.y = y - Math.sin(k * PI) * 0.012;
    },
    () => {
      SKIN.position.y = y;
      shade();
    }
  );
  if (!S.ready) {
    noise(AC.currentTime, 0.12, 0.5, 160, 1.2, 'lowpass');
    return say('Mit der Hand klingt sie dumpf. Für ihren großen Moment braucht sie Schlägel.');
  }
  boom();
  if (!fin) return;
  const d = pos() - cue().bang;
  if (Math.abs(d) <= 0.42) return win();
  fin = 0;
  if (d < 0) stopTape();
  ui();
  say(
    d < -5
      ? 'Viel zu früh. Lest auf dem Notenblatt mit, der Schlag kommt erst ganz am Ende des Blattes.'
      : d < 0
        ? 'Etwas zu früh. Nach dem letzten hohen G folgt eine kurze Pause, dann erst der Schlag.'
        : 'Zu spät, der Moment ist vorbei.'
  );
}
function onBang() {
  shakeA = 1;
  rieseln();
  if (fin || S.bang) return;
  S.bang = 1;
  say('Was war das? Mitten im Leisen ein Schlag!');
  save();
}
function win() {
  fin = 0;
  S.open = 1;
  S.role++;
  shakeA = 1;
  busy++;
  save();
  acts([]);
  say('Genau im richtigen Moment!');
  mode = 'room';
  yaw = PI;
  pitch = -0.02;
  fly(HOME, Q(pitch, yaw, 0), 1.5);
  sfx.wood();
  GLARE.visible = true;
  tw(
    1.6,
    k => {
      const e = ease(k);
      LEAF.rotation.y = -1.75 * e;
      DLIGHT.intensity = 20 * e;
      shade();
    },
    () => {
      sync();
      setTimeout(() => {
        busy--;
        ui(1);
        ovWin();
      }, 1700);
    }
  );
  ui();
}
function act(id) {
  if (id.startsWith('d:')) {
    sfx.click();
    return say(DEKO[id.slice(2)]());
  }
  if (/^s\d$/.test(id)) return pick(+id[1]);
  if (/^slot\d$/.test(id)) return slot(+id[4]);
  if (/^w\d$/.test(id)) return wheel(+id[1]);
  if (id.startsWith('tube:')) return hitTube(id.slice(5));
  if (id === 'zumKoffer' || (mode === 'shelf' && gestuft() && /^t\d$/.test(id))) return (sfx.click(), go('koffer'));
  if (id === 'zurReihe' || (mode === 'shelf' && gestuft() && /^b\d$/.test(id))) return (sfx.click(), go('reihe'));
  if (/^b\d$/.test(id)) return takeBook(+id[1]);
  if (/^f\d$/.test(id)) return ovFoto(+id[1]);
  if (/^k\d$/.test(id)) return kiste(+id[1]);
  if (id === 'horn') return trompete();
  if (id === 'metro') return (sfx.wood(), metOffen());
  if (/^t\d$/.test(id)) {
    tsel = +id[1];
    const T = TAPES[tsel];
    sfx.click();
    sync();
    ui();
    return say(`${T.k}, ${T.t}${tsel === 3 ? ', 2. Satz, Anfang' : ''} (${T.j}).`);
  }
  switch (id) {
    case 'desk':
    case 'shelf':
    case 'boom':
      return go(id);
    case 'pauke':
      return S.cloth ? go('pauke') : uncover();
    case 'fell':
      return fell();
    case 'held':
      return putIn();
    case 'rec':
      if (S.hand != null) return putIn();
      return S.tape == null
        ? say('Der Rekorder ist leer. Im Regal steht ein Kassettenkoffer.')
        : S.tape === 't2'
          ? say('Im Rekorder: ' + tapeName() + '. Die Knöpfe unten spielen die fünf Teile.')
          : playing
            ? stopAll()
            : playTape();
    case 'tape2':
      stopTape();
      S.hand = 't2';
      sfx.click();
      sync();
      save();
      ui();
      return say('Ihr nehmt die Kassette „Fortsetzung“ heraus. Sie liegt jetzt auf dem Schreibtisch. Tippt sie oder den Rekorder an, um sie einzulegen.');
    case 'zettel':
      S.seen.form = 1;
      save();
      return ovNote('form');
    case 'tzettel':
      S.seen.door = 1;
      save();
      return ovNote('door');
    case 'tuer':
      return S.open ? ovWin() : say('Die Tür klemmt. Am Zettel steht, warum.');
  }
}

/* ---------- Dinge mit Bedeutung: Fotos, Trompete, Kisten, Hinausgehen ---------- */
const FOTO = [
  '<h2>Die Pauke</h2><p>Pauken kamen aus dem Orient nach Europa. Lange gehörten sie zu den Trompeten: bei Reitern, bei Hof, bei Festen. Wer sie spielte, gehörte einer angesehenen Zunft an.</p><p>Im Orchester der Wiener Klassik stehen meist <b>zwei Pauken</b>. Sie sind auf den Grundton und auf den fünften Ton der Tonart gestimmt.</p><p>Sie verstärken laute Stellen und Schlüsse, oft zusammen mit den Trompeten. Haydn gibt ihnen manchmal eine eigene Rolle: Seine Sinfonie Nr. 103 beginnt mit einem Paukenwirbel.</p>',
  '<h2>Joseph Haydn</h2><img class="bildnis" alt="Haydn, gemalt von Thomas Hardy, 1791" data-n="haydn_bild.jpg"><p><b>1732</b> in Rohrau (Österreich) geboren<br><b>als Kind</b> Chorknabe am Stephansdom in Wien<br><b>1761</b> in den Dienst der Fürsten Esterházy<br><b>1791</b> erste Reise nach London<br><b>1797</b> Kaiserlied, heute die Melodie der deutschen Nationalhymne<br><b>1809</b> in Wien gestorben</p><p class="hin">Gemälde von Thomas Hardy, 1791. Abbildung: Wikimedia Commons, gemeinfrei.</p>',
  '<h2>London, Freitag, 23. März 1792</h2><p><i>Nacherzählt</i></p><p>Der große Saal am Hanover Square ist voll. Kerzen, Kutschen vor der Tür, alle reden durcheinander. Der Veranstalter Salomon führt das Orchester mit der Geige an. Am Klavier sitzt der Gast aus Österreich: Doktor Haydn.</p><p>Auf dem Programm steht zum ersten Mal seine neue Sinfonie in G-Dur.</p><p>Was die Leute an diesem Abend aufhorchen ließ? Das müsst ihr selbst hören.</p>'
];
function ovFoto(i) {
  sfx.paper();
  ov(FOTO[i] + '<div class="row"><button data-x="zu">Zurückhängen</button></div>', 'foto');
  OV.querySelectorAll('img[data-n]').forEach(im => (im.src = pfad(im.dataset.n)));
}

let klingt = null;
function still() {
  if (klingt) {
    klingt();
    klingt = null;
  }
}
/* Menuett, 1. Violine, Auftakt und T. 1 bis 8 (Viertel = 1) */
const MENUETT = 'G4:.5 A4:.5 B4:1 G4:1 D5:1 B4:1 G4:1 G5:1 F#5:1 D5:1 C5:1 A5:1 r:1 D4:.5 E4:.5 F#4:1 D4:1 A4:1 F#4:1 D4:1 C5:1 B4:1 G4:1 G4:1 G5:1';
function blasen() {
  audio();
  still();
  stopAll();
  const bus = AC.createGain(),
    tp = AC.createBiquadFilter();
  tp.type = 'lowpass';
  tp.frequency.value = 2400;
  bus.connect(tp);
  tp.connect(OUT);
  tp.connect(REV);
  const b = 60 / 150;
  let t = AC.currentTime + 0.1;
  MENUETT.split(' ').forEach(x => {
    const [n, d] = x.split(':');
    if (n !== 'r') {
      const m = n.match(/([A-G]#?)(\d)/),
        f = 440 * Math.pow(2, (NN[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
      osc('sawtooth', f, t, 0.03, 0.12, Math.max(0.14, d * b * 0.92), bus);
      osc('square', f, t, 0.04, 0.03, Math.max(0.14, d * b * 0.85), bus);
    }
    t += d * b;
  });
  klingt = () => bus.gain.setTargetAtTime(0, AC.currentTime, 0.03);
}
/* Zugabe: T. 21 und 22 nach der Partitur, zweite Violine allein oder mit der ersten darüber */
const VL2 = [60, 60, 64, 64, 67, 67, 72],
  VL1 = [64, 64, 67, 67, 72, 72, 76];
function geigen(beide) {
  audio();
  still();
  stopAll();
  const bus = AC.createGain(),
    lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2300;
  bus.gain.value = 0.9;
  bus.connect(lp);
  lp.connect(OUT);
  lp.connect(REV);
  (beide ? [VL2, VL1] : [VL2]).forEach((st, oben) => {
    let t = AC.currentTime + 0.1;
    st.forEach((m, j) => {
      const L = (j === 6 ? 2 : 1) * NB_E;
      osc('triangle', mf(m), t, 0.02, oben ? 0.2 : 0.3, Math.max(0.3, L * 0.85), bus);
      osc('sawtooth', mf(m), t, 0.03, oben ? 0.06 : 0.09, Math.max(0.22, L * 0.7), bus);
      t += L;
    });
  });
  klingt = () => bus.gain.setTargetAtTime(0, AC.currentTime, 0.03);
}
let trpOut = 0;
function trompete() {
  busy++;
  trpOut = 1;
  sfx.wood();
  move(TRP, V(0.25, 0.62, 0.4), null, 0.6, 0.05, () => {
    busy--;
    ov(
      '<h2>Eine Trompete</h2><p>Zu Haydns Zeit hatten Trompeten meist keine Ventile. Sie konnten nur bestimmte Töne spielen, die Naturtöne. Deshalb blasen sie in Haydns Sinfonien oft zusammen mit den Pauken die Haupttöne.</p><p>Frau Donners Zettel: „Meine Kollegin von der Trompete übt hier das Menuett aus derselben Sinfonie.“</p><div class="row"><button data-x="tp">Menuett spielen</button><button class="q" data-x="zu">Zurücklegen</button></div>',
      'foto'
    );
  });
}
function trompeteZurueck() {
  if (!trpOut) return;
  trpOut = 0;
  still();
  move(TRP, V(0.285, 0.14, 0.04), null, 0.5);
}

/* Drei Kisten mit Deckel */
const KISTEN = [
  { p: [-2.72, 0.8, -2.42], w: 0.5, d: 0.44, ry: -0.2 },
  { p: [2.86, 0.71, 2.42], w: 0.4, d: 0.4, ry: -0.1 },
  { p: [-2.9, 0.36, 2.55], w: 0.5, d: 0.46, ry: 0.3 }
].map((k, i) => {
  const g = grp(k.p[0], k.p[1], k.p[2], k.ry),
    seite = k.p[2] > 0 ? -1 : 1;
  plane(g, k.w - 0.07, k.d - 0.07, mat('#1c120b', 1), 0, 0.002, 0, { r: [-PI / 2, 0, 0], ns: 1 });
  const lid = grp(0, 0.012, (-seite * k.d) / 2, 0, g);
  box(lid, k.w + 0.02, 0.022, k.d + 0.02, PAPPE[(i + 2) % 3], 0, 0, (seite * k.d) / 2, { b: 0.005 });
  bx(lid, 0.07, 0.004, k.d + 0.024, mat('#d8cdb4', 0.8), 0, 0.012, (seite * k.d) / 2, { ns: 1 });
  const ding = grp(0, -0.2, 0, 0, g);
  if (i === 0) {
    cyl(ding, 0.04, 0.052, 0.07, mat('#1f2a44', 0.25), -0.07, 0.035, 0, { s: 20 });
    cyl(ding, 0.02, 0.02, 0.02, M.brass, -0.07, 0.08, 0, { s: 16 });
    bx(ding, 0.16, 0.008, 0.2, mat('#eadfc2', 0.95), 0.07, 0.012, 0, { r: [0, 0.25, 0] });
    cyl(ding, 0.002, 0.004, 0.26, mat('#f1ece0', 0.9), -0.04, 0.17, 0, { r: [0, 0, -0.5], s: 8 });
    add(ding, new THREE.SphereGeometry(0.02, 12, 10), mat('#f1ece0', 0.9), 0.015, 0.27, 0).scale.set(0.9, 3.2, 0.25);
  } else if (i === 1) {
    const haar = mat('#e8e2d4', 1);
    add(ding, new THREE.SphereGeometry(0.085, 20, 14), haar, 0, 0.08, 0);
    [-1, 1].forEach(q => [0.05, 0.095].forEach(y => cyl(ding, 0.022, 0.022, 0.075, haar, q * 0.084, y, 0.005, { r: [PI / 2, 0, 0], s: 12 })));
    bx(ding, 0.04, 0.05, 0.02, mat('#222222', 0.8), 0, 0.03, -seite * 0.085);
  } else {
    [-0.014, 0.014].forEach(x => cyl(ding, 0.006, 0.006, 0.13, M.brass, x, 0.17, 0, { s: 10 }));
    add(ding, new THREE.TorusGeometry(0.014, 0.006, 10, 16, PI), M.brass, 0, 0.105, 0, { r: [0, 0, PI] });
    cyl(ding, 0.007, 0.007, 0.07, M.brass, 0, 0.058, 0, { s: 10 });
  }
  ding.visible = false;
  hit(SC, 'k' + i, k.w + 0.08, 0.34, k.d + 0.08, k.p[0], k.p[1] - 0.02, k.p[2]).userData.pri = 1;
  return { lid, ding, seite, offen: 0 };
});
/* Metronom: läuft unabhängig von den Zetteln weiter, bis es jemand anhält */
const MET = { bpm: 76, takt: 2, an: 0, timer: 0, t: 0, n: 0, start: 0, tips: [] };
const metName = v => (v < 60 ? 'Largo' : v < 66 ? 'Larghetto' : v < 76 ? 'Adagio' : v < 108 ? 'Andante' : v < 120 ? 'Moderato' : v < 168 ? 'Allegro' : 'Presto');
function metPlan() {
  while (MET.t < AC.currentTime + 0.15) {
    const eins = MET.takt > 1 && MET.n % MET.takt === 0;
    osc('square', eins ? 1600 : 1050, MET.t, 0.002, eins ? 0.2 : 0.13, 0.045);
    MET.t += 60 / MET.bpm;
    MET.n++;
  }
}
function metStart() {
  audio();
  still();
  if (MET.an) return;
  MET.an = 1;
  MET.n = 0;
  MET.t = MET.start = AC.currentTime + 0.08;
  metPlan();
  MET.timer = setInterval(metPlan, 30);
  metZeig();
}
function metStop() {
  if (!MET.an) return;
  clearInterval(MET.timer);
  MET.an = 0;
  metZeig();
}
const metronom = () => (MET.an ? metStop() : metStart());
function metTempo(v) {
  MET.bpm = Math.max(40, Math.min(208, Math.round(v) || MET.bpm));
  if (MET.an) {
    metStop();
    metStart();
  } else metZeig();
}
function metZeig() {
  const chip = $('met');
  chip.hidden = !MET.an;
  chip.textContent = `Metronom ${MET.bpm}: anhalten`;
  if (!$('mbpm')) return;
  $('mbpm').textContent = MET.bpm;
  $('mname').textContent = metName(MET.bpm);
  $('mslide').value = MET.bpm;
  $('mstart').textContent = MET.an ? 'Anhalten' : 'Ticken lassen';
  $('mtakt').textContent = MET.takt > 1 ? `Betonung: ${MET.takt}er-Takt` : 'Betonung: keine';
}
function metTippen() {
  audio();
  osc('square', 700, AC.currentTime + 0.01, 0.002, 0.12, 0.04);
  const t = performance.now(),
    T = MET.tips;
  if (T.length && t - T[T.length - 1] > 2500) T.length = 0;
  T.push(t);
  if (T.length > 9) T.shift();
  const r = $('mtip');
  if (T.length < 4) return (r.textContent = `Weiter im Takt tippen (noch ${4 - T.length}).`);
  const v = (60000 * (T.length - 1)) / (t - T[0]);
  metTempo(v);
  r.textContent = `Ihr tippt ungefähr ${Math.round(v)} Schläge in der Minute. Das Metronom ist jetzt so eingestellt.`;
}
function metOffen() {
  ov(
    '<h2>Ein Metronom</h2><p>Es schlägt gleichmäßig den Takt. Die Zahl sagt, wie viele Schläge in eine Minute passen.</p>' +
      '<p class="mz"><button class="q" data-x="mm" aria-label="Langsamer">−</button><span><b id="mbpm"></b><i id="mname"></i></span><button class="q" data-x="mp" aria-label="Schneller">+</button></p>' +
      '<input type="range" id="mslide" min="40" max="208" step="1" aria-label="Tempo in Schlägen pro Minute">' +
      '<div class="row"><button data-x="mt" id="mstart"></button><button class="q" data-x="mk" id="mtakt"></button><button class="q" data-x="mz">Mittippen</button>' +
      (S.merged ? '<button class="q" data-x="p6">Thema dazu hören</button>' : '') +
      '</div><p id="mtip" aria-live="polite">Auftrag: Lasst eine Kassette laufen und tippt auf „Mittippen“ im Takt. Wie schnell ist die Musik?</p>' +
      '<p>Das Metronom tickt weiter, auch wenn ihr zurückgeht, zum Beispiel zu den Boomwhackers.</p>' +
      '<p><small>Tempowörter sind Richtwerte. Frau Donner hat notiert: „Haydn hatte so ein Gerät noch nicht. Mälzel ließ das Metronom erst 1815 patentieren, sechs Jahre nach Haydns Tod.“</small></p>' +
      '<div class="row"><button class="q" data-x="zu">Schließen</button></div>',
    'foto'
  );
  $('mslide').oninput = e => metTempo(+e.target.value);
  metZeig();
}
function gabel() {
  audio();
  still();
  const bus = AC.createGain();
  bus.connect(OUT);
  osc('sine', 440, AC.currentTime + 0.02, 0.01, 0.25, 3.5, bus);
  klingt = () => bus.gain.setTargetAtTime(0, AC.currentTime, 0.03);
}
const KTEXT = [
  () =>
    `<h2>Feder und Tinte</h2><p>Zu Haydns Zeit gab es keinen Kopierer. <b>Kopisten</b> schrieben aus der Partitur für jedes Pult die Stimme ab, Note für Note, mit Feder und Tinte.</p><p>Ein Fehler beim Abschreiben klang in der Probe sofort falsch.</p>${
      S.feder
        ? '<p><i>Die Kiste ist leer. Feder und Tinte habt ihr dabei.</i></p><div class="row"><button data-x="zu">Schließen</button></div>'
        : '<div class="row"><button data-x="feder">Mitnehmen</button><button class="q" data-x="zu">Zurücklegen</button></div>'
    }`,
  '<h2>Perücke mit Zopf</h2><p>So ging ein Kapellmeister zur Arbeit. In Haydns Vertrag mit den Esterházys von 1761 stand: Er soll ordentlich erscheinen, in der Uniform des Hofes, mit weißen Strümpfen, weißer Wäsche und gepudertem Haar oder Perücke.</p><p>Musiker waren damals Angestellte, fast wie Diener.</p><div class="row"><button data-x="zu">Zurücklegen</button></div>',
  '<h2>Eine Stimmgabel</h2><p>Sie klingt immer gleich hoch. Diese hier gibt das <b>a’</b> mit 440 Schwingungen in der Sekunde, den heutigen Stimmton.</p><p>Die Stimmgabel wurde 1711 in England erfunden. Zu Haydns Zeit stimmte man meist etwas tiefer als heute, und nicht überall gleich.</p><div class="row"><button data-x="sg">Anschlagen</button><button class="q" data-x="zu">Zurücklegen</button></div>'
];
function kiste(i) {
  const K = KISTEN[i],
    zeig = () => {
      ov(typeof KTEXT[i] === 'function' ? KTEXT[i]() : KTEXT[i], 'foto');
    };
  if (K.offen) return zeig();
  K.offen = 1;
  busy++;
  sfx.wood();
  K.ding.visible = !(i === 0 && S.feder);
  tw(
    0.9,
    k => {
      const e = ease(k);
      K.lid.rotation.x = -K.seite * 2.0 * Math.min(1, e * 1.5);
      K.ding.position.y = -0.2 + 0.2 * Math.max(0, e * 2 - 1);
      shade();
    },
    () => {
      busy--;
      zeig();
    }
  );
}

/* Nach dem Schluss: durch die Tür nach draußen */
function hinaus() {
  ovZu();
  if (busy) return;
  busy++;
  acts([]);
  stopAll();
  metStop();
  mode = 'room';
  yaw = PI;
  pitch = 0;
  say('Kommt, wir gehen.');
  GLARE.visible = true;
  laufe([0, 2.3], {
    blick: PI,
    nach: [[0, 3.3]],
    done: () => {
      busy--;
      ovDraussen();
    }
  });
}
function schneeBild() {
  let k = 7;
  const z = () => (k = (k * 16807) % 2147483647) / 2147483647,
    haus = (x, b, h, f) => {
      let t = `<path d="M${x} 600V${600 - h}l${b / 2} -${b * 0.32} ${b / 2} ${b * 0.32}V600Z" fill="${f}"/><path d="M${x - 6} ${602 - h}l${b / 2 + 6} -${b * 0.34} ${b / 2 + 6} ${b * 0.34}" stroke="#e9eef8" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      for (let y = 600 - h + 22; y < 560; y += 46)
        for (let i = x + 18; i < x + b - 26; i += 40) t += `<rect x="${i}" y="${y}" width="18" height="24" fill="${z() > 0.55 ? '#ffd27a' : '#1a2036'}"/>`;
      return t;
    };
  let flocken = '';
  for (let i = 0; i < 90; i++) {
    const x = (z() * 1000) | 0,
      r = 1.5 + z() * 2.8,
      d = 7 + z() * 9;
    flocken += `<circle cx="${x}" cy="-10" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.5 + z() * 0.5).toFixed(2)}" style="animation:schnee ${d.toFixed(1)}s linear -${(z() * d).toFixed(1)}s infinite"/>`;
  }
  return `<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Verschneiter Abend vor dem Haus, im Konzertsaal brennt Licht"><defs><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1330"/><stop offset=".75" stop-color="#3a3a6a"/><stop offset="1" stop-color="#8a6a7a"/></linearGradient></defs><rect width="1000" height="600" fill="url(#hi)"/><circle cx="840" cy="92" r="34" fill="#f4eed8"/>${haus(-20, 190, 250, '#252a48')}${haus(176, 150, 190, '#31304f')}${haus(700, 160, 210, '#2b2d4d')}${haus(866, 180, 280, '#232844')}<path d="M350 600V300H660V600Z" fill="#4a3a52"/><path d="M335 302L505 205 675 302Z" fill="#5a4660"/><path d="M335 302L505 205 675 302" stroke="#e9eef8" stroke-width="9" fill="none"/><g fill="#ffd27a">${[378, 446, 514, 582].map(x => `<path d="M${x} 470V372q20-30 40 0V470Z"/>`).join('')}<path d="M478 560V505q27-36 54 0V560Z"/></g><text x="505" y="345" text-anchor="middle" font-family="serif" font-size="30" fill="#f4e3b8">KONZERT</text><path d="M0 552Q250 530 500 556T1000 548V600H0Z" fill="#dfe6f4"/>${flocken}</svg>`;
}
function ovDraussen() {
  const m = Math.max(1, Math.round(S.t / 60));
  OV.innerHTML = `<div class="raus" role="dialog" aria-modal="true">${schneeBild()}<div class="ab"><p><b>Draußen!</b> Die Sonne ist untergegangen, es fängt an zu schneien. Drüben im Saal brennt schon Licht, die Probe beginnt gleich.</p><p>Frau Donner winkt: „Danke fürs Aufräumen! Und nicht verraten, was in Takt 16 passiert.“</p><p class="hin">Ihr wart ${m === 1 ? 'eine Minute' : m + ' Minuten'} auf dem Dachboden.</p><div class="row"><button data-x="rein">Noch einmal hinein</button><button class="q" data-x="p6">Schluss des Themas hören</button>${KT_KNOPF}</div></div></div>`;
  OV.hidden = false;
  ovLock = 1;
  haydn(cue().first[0], cue().first[1], () => ui());
}
function hinein() {
  ovLock = 0;
  ovZu();
  stopAll();
  yaw = PI;
  pitch = -0.02;
  gangAus();
  HOME.set(0, augeBei(0), 2.1);
  camP.copy(HOME);
  camQ.copy(Q(pitch, yaw, 0));
  say('Wieder auf dem Dachboden. Die Tür steht offen.');
  ui();
}

/* ---------- Zettel, Hilfe, Lehrkraft ---------- */
const OV = $('ov');
let ovLock = 0;
function ov(html, cls, lock) {
  OV.innerHTML = `<div class="pap ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
  OV.hidden = false;
  ovLock = lock ? 1 : 0;
}
const ovZu = () => {
  OV.hidden = true;
  OV.textContent = '';
  if (FX) {
    FX = null;
    punkteStopp();
  }
  putBook();
  trompeteZurueck();
  still();
};
const NOTE = {
  door: '<p>Liebe Gäste!</p><p>Die Tür klemmt seit Jahren. Sie springt nur auf, wenn meine Pauke ihren Lieblingsmoment spielt, genau im richtigen Augenblick.</p><p>Welcher Moment das ist? Das Stück liegt hier oben. Leider habe ich das Blatt vor Ärger in vier Schnipsel gerissen.</p><p>Viel Erfolg! E. Donner</p>',
  form: '<p>Für die Probe</p><p>Ein Motiv ist der kleinste Baustein einer Melodie. Man erkennt es wieder, auch wenn es sich verändert.</p><p>Größere Abschnitte heißen Formteile. Sie bekommen Buchstaben.</p><p>a = ein Teil<br>a′ = fängt an wie a, endet anders<br>b = etwas Neues</p>'
};
const ovNote = k => ov(NOTE[k] + '<div class="row"><button data-x="zu">Zurücklegen</button></div>', 'hand');
const HINT = {
  such: () => [
    'Vier Schnipsel sind versteckt. Seht euch in alle Richtungen um, auch nach hinten.',
    'Sucht an der Wäscheleine, im Koffer, im Bücherregal und unter dem Tuch.',
    'Es fehlt noch der Schnipsel ' +
      ['unter dem Tuch auf der Pauke', 'an der Wäscheleine neben dem runden Fenster', 'im offenen Koffer', 'im Bücherregal zwischen den Büchern']
        .filter((t, i) => !S.scr[i])
        .join(' und der ') +
      '.'
  ],
  legen: () =>
    S.tape === 3
      ? S.fix
        ? [
            'Hohe Punkte sind hohe Töne. Hört, ob die Melodie am Anfang steigt oder fällt.',
            'Zwei Schnipsel sehen jetzt gleich aus. Die Melodie beginnt zweimal gleich.',
            'Die Reihenfolge ist steigend, fallend, steigend und zuletzt der Schnipsel mit dem höchsten Anfang.'
          ]
        : [
            'Hohe Punkte sind hohe Töne. „Punkte anhören“ spielt eure Reihenfolge. Vergleicht sie mit dem Band.',
            'Zwei Schnipsel fangen gleich an. Auf dem Band enden beide Stellen gleich, auf den Schnipseln nicht.',
            'Der Schnipsel aus dem Koffer ist neu geschrieben und endet zu hoch. Mit Feder und Tinte lässt er sich verbessern. Seht in die Kisten links neben dem Schreibtisch.',
            'Hebt den Schnipsel an und tippt auf „Verbessern“. Der letzte, lange Punkt gehört tiefer, auf die Höhe der gelben Punkte. Danach liegt ihr richtig mit: steigend, fallend, steigend, hoher Anfang.'
          ]
      : [
          'Dreht die Schnipsel um. Auf einem steht ein Name.',
          'Zwei Kassetten im Koffer tragen diesen Namen. Hört beide an und vergleicht den Anfang mit den Punkten.',
          'Richtig ist die Kassette von Haydn mit der Sinfonie Nr. 94.'
        ],
  boom: () => [
    'Die Farbe der Note zeigt die Röhre. Noten mit dickem Rand sind die tiefen Röhren mit schwarzer Kappe.',
    'Verteilt die Röhren. Jede Person übernimmt zwei oder drei Farben. „Abschnitt vorspielen“ zeigt, wie es klingt.',
    `Abschnitt ${Math.min(4, S.phr + 1)} heißt ${PHR[Math.min(3, S.phr)].map(x => TONE[x[0]].n).join(', ')}.`
  ],
  form: () => [
    S.tape === 't2'
      ? 'Der Zettel am Notenständer erklärt die Buchstaben a, a′ und b.'
      : 'In der Schublade liegt eine Kassette. Nehmt sie heraus und legt sie selbst in den Rekorder.',
    'Vergleicht jeden Teil mit Teil 1. Ist er gleich, fängt er nur gleich an oder ist er neu?',
    'Teil 1 und Teil 3 sind gleich. Teil 2 und Teil 4 fangen wie Teil 1 an und enden anders. Teil 5 ist neu.'
  ],
  pauke: () => [
    'Der Lieblingsmoment ist der laute Schlag, den ihr auf der Kassette gehört habt.',
    'Das Band beginnt mit Teil 3. Er klingt wie der Anfang des Notenblatts. Lest von vorn mit, der Schlag kommt ganz am Ende des Blattes.',
    'Nach dem letzten hohen G folgt eine kurze Pause. Der Schlag fällt genau dorthin, wo auf dem Blatt das tiefe G steht.'
  ],
  frei: () =>
    S.fix && !S.zug
      ? [
          'Die Tür ist offen. Zugabe: Der Schnipsel aus dem Koffer war neu geschrieben, „aus der Partitur“. Im Regal steht die Partitur „Andante“.',
          'Im Tagebuch steht, bei welchen Instrumenten Frau Donner abgeschrieben hat: bei den zweiten Geigen. In der Partitur ist das die Zeile mit der „II“ bei „Vln“.',
          'Blättert zur zweiten Notenseite und tippt sie an. Die Stelle steht oben rechts: die letzten zwei Takte der zweiten Geigen.'
        ]
      : ['Die Tür ist offen. Seht euch ruhig weiter um.']
};
function ovHint() {
  const st = stage(),
    L = HINT[st](),
    n = Math.min(L.length, S.hint[st] || 0);
  ov(
    `<h2>Hilfe</h2>${
      n
        ? '<ol>' +
          L.slice(0, n)
            .map(t => `<li>${t}</li>`)
            .join('') +
          '</ol>'
        : '<p>Kommt ihr nicht weiter? Beratet euch zuerst. Jede Hilfe verrät etwas mehr.</p>'
    }<div class="row">${n < L.length ? `<button data-x="hint">${n ? 'Nächste Hilfe' : 'Erste Hilfe zeigen'}</button>` : ''}${S.seen.door ? '<button class="q" data-x="nd">Zettel von der Tür</button>' : ''}${S.seen.form ? '<button class="q" data-x="nf">Zettel vom Notenständer</button>' : ''}<button class="q" data-x="zu">Schließen</button>${KT_KNOPF}</div>`
  );
}
function rollenText() {
  const e = $('rt');
  if (e)
    e.textContent = `Jede Person wählt eine Farbe: ${PN.slice(0, S.n).join(', ')}. Oben links steht, wer gerade das iPad bedient und wer bei Entscheidungen das letzte Wort hat. Alle anderen hören, lesen und beraten mit. Nach jeder Station wird gewechselt.`;
  OV.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === S.n));
}
function ovIntro() {
  ov(
    `<h1>Der Dachboden der Paukistin</h1><p>Ihr helft Frau Donner, der Paukistin des Orchesters, beim Aufräumen. Da fällt hinter euch die Tür ins Schloss.</p><p>Seht euch um. <b>Ziehen</b> dreht den Blick, <b>Tippen</b> untersucht einen Gegenstand. Ein <b>Tipp auf den Boden</b> bringt euch dorthin. Mit <b>zwei Fingern</b> holt ihr Dinge ganz nah heran.</p><h3>Wie viele seid ihr?</h3><div class="row">${[2, 3, 4].map(n => `<button class="q" data-x="n" data-n="${n}">${n}</button>`).join('')}</div><p id="rt" style="margin-top:12px"></p><div class="row"><button data-x="start">Los geht’s</button>${KT_KNOPF}</div><small style="margin-top:12px">Prototyp, mit KI erstellt, noch nicht mit Klassen erprobt. Am besten ein iPad quer halten, am Handy geht es auch. <b>Kopfhörer mit Kabel und Verteiler helfen beim Hören</b>, sonst bitte den Ton einschalten.</small>`,
    '',
    1
  );
  rollenText();
}
const FRAGEN = [
  'Woran habt ihr die richtige Kassette erkannt?',
  'Was ist bei a und a′ gleich, was ist anders?',
  'Warum wirkt der Schlag so stark? Beschreibt, was die Musik direkt davor macht.',
  'Der Schluss des Themas fehlt im Schloss. Hört ihn an. Welcher Buchstabe passt, und warum?',
  'Die Sinfonie hat einen Beinamen. Welchen würdet ihr ihr geben?'
];
function ovWin() {
  const m = Math.max(1, Math.round(S.t / 60)),
    h = Object.values(S.hint).reduce((a, b) => a + b, 0);
  ov(
    `<h1>Die Tür ist offen!</h1><p>Ihr habt ${m === 1 ? 'eine Minute' : m + ' Minuten'} gebraucht und ${h ? (h === 1 ? 'eine Hilfe' : h + ' Hilfen') : 'keine Hilfe'} genutzt.</p><h3>Für das Gespräch in der Klasse</h3><ol>${FRAGEN.map(t => `<li>${t}</li>`).join('')}</ol>${
      S.zug
        ? '<p><b>Zugabe gelöst:</b> Der Schnipsel aus dem Koffer steht in Takt 21 und 22 bei den zweiten Geigen.</p>'
        : S.fix
          ? '<p><b>Zugabe:</b> Woher kam der Schnipsel mit dem falschen Schluss? Die Partitur „Andante“ im Regal und das Tagebuch wissen mehr.</p>'
          : ''
    }<div class="row"><button data-x="raus">Hinausgehen</button><button class="q" data-x="p6">Schluss des Themas hören</button><button class="q" data-x="zu">Weiter umsehen</button></div>`
  );
}
function ovLehrkraft() {
  ov(`<h2>Für die Lehrkraft</h2><p><b>Prototyp.</b> Mit KI (Claude) erstellt, technisch geprüft, noch nicht mit Klassen erprobt.</p>
<h3>Worum es geht</h3><p>Klasse 7/8, Planwert etwa 35 Minuten Spiel (mit Zugabe länger), zwei bis vier Lernende an einem iPad. Die Gruppen erschließen das Thema aus dem zweiten Satz von Haydns Sinfonie Nr. 94 (T. 1 bis 24) hörend, lesend und musizierend.</p>
<h3>Lernziel</h3><p>Die Schüler:innen können die fünf Viertakter des Themas (T. 1 bis 20) nach mehrmaligem Hören der Aufnahme mit den Buchstaben a, a′ und b richtig bezeichnen.</p><p>Teilkompetenzen:</p><ul><li>die Aufnahme einem Punktbild zuordnen, vier Abschnitte nach Gehör ordnen und einen abweichenden Schlusston erkennen und verbessern</li><li>die Melodie (T. 1 bis 8) nach farbiger Notenschrift gemeinsam auf Boomwhackers spielen</li><li>den lauten Schlag in Takt 16 zur Aufnahme im richtigen Moment spielen</li></ul>
<h3>Einstellungen</h3><div class="row"><button class="q" data-x="real" aria-pressed="${!!S.real}">Echte Boomwhackers statt App</button>${[2, 3, 4].map(n => `<button class="q" data-x="n" data-n="${n}" aria-pressed="${S.n === n}">${n} Personen</button>`).join('')}<button class="q" data-x="ohr" aria-pressed="${!!S.ohr}">Hören mit Übergabe</button><button class="q" data-x="reset">Spiel neu starten</button></div><small style="margin-top:8px">Hören mit Übergabe: Am Kasten mit den fünf Rädern hört reihum eine Person mit geschlossenen Augen, eine zweite bedient und stellt das Rad. Abgeschaltet hören und stellen alle zugleich.</small>
${FREI ? '<p style="margin-top:12px"><small>Das Orchester ist in dieser Fassung im Browser nachgebaut. Die anderen Kassetten spielen alte Aufnahmen aus den Jahren 1915 bis 1924.</small></p>' : `<p style="margin-top:12px">Klang des Orchesters:</p><div class="row"><button class="q" data-x="klang" data-k="auf" aria-pressed="${S.klang !== 'syn'}">Aufnahme von 1929</button><button class="q" data-x="klang" data-k="syn" aria-pressed="${S.klang === 'syn'}">Nachgebaut (frei von Rechten)</button></div><small>Die Aufnahme ist in der EU gemeinfrei, in den USA bis Ende 2029 geschützt. Die nachgebaute Fassung ist im Browser erzeugt und klingt schlichter. Mit …#nachbau oder …#aufnahme am Ende des Links lässt sich der Klang für alle Geräte vorgeben.</small>`}
<details><summary><b>Ablauf und Lösungen</b></summary><ol><li>Vier Schnipsel suchen: an der Wäscheleine, im Koffer, im Bücherregal und unter dem Tuch auf der Pauke.</li><li>Kassette finden. Auf der Rückseite eines Schnipsels steht „Haydn“, zwei Kassetten tragen den Namen. Richtig ist die Sinfonie Nr. 94.</li><li>Schnipsel am Schreibtisch nach Gehör ordnen: steigend, fallend, steigend, hoher Beginn. Der Schnipsel aus dem Koffer endet auf dem hohen C statt auf E, „Punkte anhören“ macht das hörbar. Feder und Tinte liegen in der oberen Kiste links neben dem Schreibtisch. Am Schreibtisch den Schnipsel anheben, „Verbessern“ antippen, den letzten Punkt antippen, viermal „Tiefer“ bis zum gelben E, dann festschreiben. Aus den Punkten wird das Notenblatt.</li><li>Melodie auf den Boomwhackers spielen, in vier Abschnitten zu je zwei Takten. Danach öffnet sich die Schublade.</li><li>Kassette „Fortsetzung“ einlegen. Hören mit Übergabe: Teil 1 gemeinsam, danach hört je Teil eine Person mit geschlossenen Augen, eine zweite spielt Teil 1 und den neuen Teil und stellt das Rad. Räder: a, a′, a, a′, b. Im vierten Teil erklingt der Schlag zum ersten Mal.</li><li>Zur Aufnahme im richtigen Moment auf die Pauke schlagen (Takt 16, zweite Zählzeit). Die Tür öffnet sich.</li><li>Zugabe, freiwillig: In der Partitur „Andante“ die zweite Notenseite antippen und oben rechts auf die Takte 21 und 22 der zweiten Geigen tippen. Dort steht der Schnipsel aus dem Koffer: c′ c′ e′ e′ g′ g′ c″.</li></ol></details>
<h3>Vorher und nachher</h3><p>Das Spiel ersetzt weder das Hören des ganzen Satzes noch das Musizieren im Klassenverband. Es passt nach einer ersten Stunde mit Boomwhackers und vor der Arbeit an den Variationen. Der Beiname der Sinfonie sollte vorher nicht fallen, sonst ist die Überraschung weg.</p>
<h3>Die Bücher</h3><p>Im Regal stehen vier Bücher zum Blättern (Musiklexikon, Die Pauke, Haydn in London, Tagebuch) und zwei Partituren (Andante und Menuett, erste Seiten). Sie sind zum Lösen nicht nötig, geben aber Hinweise und Sachwissen. Das Tagebuch ist erfunden, sein letzter Eintrag erklärt, woher der neu geschriebene Schnipsel stammt. Die Partitur „Andante“ wird für die Zugabe gebraucht. Den Beinamen der Sinfonie nennt keines.</p>
<h3>Zum Entdecken</h3><p>Die drei Fotos (Pauke, Haydn, Konzertbericht), die Trompete mit dem Menuett, das Metronom auf dem Tisch (Tempo einstellen, mittippen, beim Musizieren mitticken lassen; die Aufnahme liegt bei etwa 45 Vierteln oder 90 Achteln in der Minute), die Kisten mit Perücke und Stimmgabel und die Partitur des Menuetts sind zum Lösen nicht nötig. Feder und Tinte aus der dritten Kiste braucht die Gruppe zum Verbessern. Das Entdecken braucht Zeit: Wer alles ansieht, spielt eher 45 Minuten. Der Konzertbericht ist nacherzählt, Frau Donners Zettel sind erfunden.</p>
<h3>Ton</h3><p>Ohne Ton geht es nicht. Spielen mehrere Gruppen in einem Raum, helfen Kopfhörer mit Kabel und ein Verteiler je iPad. Sitzt nur eine Gruppe im Raum, reicht der Lautsprecher des iPads. Bluetooth-Lautsprecher und Funkkopfhörer geben den Ton verzögert wieder, der Schlag am Schluss gelingt dann schwerer.</p>
<h3>Auswertung im Plenum</h3><ol>${FRAGEN.map(t => `<li>${t}</li>`).join('')}</ol><details><summary><b>Mögliche Antworten</b></summary><ol><li>Zwei Kassetten tragen den Namen Haydn. Nur bei der Sinfonie Nr. 94 steigt die Melodie in Tonwiederholungen wie die Punkte auf den Schnipseln. Die Melodie des Streichquartetts bewegt sich in Schritten.</li><li>a und a′ beginnen gleich (T. 1 und 2 wie T. 5 und 6). a fällt danach zum tiefen G ab, a′ springt zum hohen C und endet über Fis auf G.</li><li>Die Wiederholung ist noch leiser (pianissimo, die Begleitung gezupft). Das letzte G ist kurz, dann folgt eine Pause. In diese Stille spielt das ganze Orchester fortissimo, mit Pauke.</li><li>T. 21 bis 24 haben den Rhythmus von a und steigen wieder im Dreiklang (E, G, C, E), beginnen aber auf E und schließen auf dem Grundton C. Gut begründen lässt sich a″, vertretbar ist auch ein neuer Buchstabe.</li><li>Im Deutschen heißt sie „mit dem Paukenschlag“, im Englischen „Surprise“.</li></ol><p><b>Zur Zugabe:</b> Woher kam der Schnipsel mit dem falschen Schluss? Aus der zweiten Violine, T. 21 und 22. Dort kehrt der Anfang wieder, die zweiten Geigen steigen am Schluss zum c″, die ersten spielen dieselbe Bewegung darüber. Das stützt bei Frage 4 den Buchstaben a″.</p></details>
<h3>Echte Boomwhackers</h3><p>Gebraucht werden C, D, E, F, G und das hohe C aus dem diatonischen Satz, Fis aus dem chromatischen Satz, dazu tiefes G und tiefes H (Bass-Satz oder die Röhren G und H mit Oktavator-Kappe). Ohne tiefe Röhren spielen die Gruppen G und H eine Oktave höher.</p>
<h3>Sachinformation</h3><p>Joseph Haydn schrieb die Sinfonie Nr. 94 G-Dur 1791 in London, die Uraufführung war am 23. März 1792 in den Hanover Square Rooms. Der zweite Satz ist ein Andante in C-Dur im 2/4-Takt, ein Thema mit vier Variationen. Das Thema besteht aus zwei Achttaktern, die beide wiederholt werden. Die Wiederholung des ersten steht im pianissimo, an ihrem Ende setzt in Takt 16 das ganze Orchester fortissimo ein. Nach seinem Biografen Griesinger wollte Haydn das Publikum mit etwas Neuem überraschen. Dass er Schlafende wecken wollte, verneinte er.</p>
<h3>Im Spiel vereinfacht</h3><p>Das Notenblatt zeigt die erste Violine ohne Artikulation und Dynamik. Die Buchstaben bezeichnen je vier Takte. In Takt 16 ist das G kürzer als auf dem Blatt, nach einer Achtelpause folgt der Schlag auf der zweiten Zählzeit. Der Schluss des ersten Durchgangs (T. 21 bis 24) fehlt im Schloss und ist Gesprächsanlass für die Auswertung, die Wiederholung T. 25 bis 32 kommt im Spiel nicht vor. Der Schnipsel aus dem Koffer zeigt die zweite Violine aus T. 21 und 22 in derselben Punktschrift wie die übrigen Schnipsel. Dass Frau Donner ihn dort abgeschrieben hat, ist erfunden.</p>
<h3>Lehrplanbezug</h3><p>Thüringer Lehrplan Musik für das Gymnasium, Entwurf vom 13.08.2026, Klassenstufen 7/8, Pflichtmodul „Begegnung mit historischen Klangwelten“, S. 24 f.: „ein mehrsätziges Instrumentalwerk der Klassik exemplarisch erschließen, indem sie musikalische Formelemente hörend erfassen, diese im Notentext erkennen, […] ausgewählte Abschnitte gestalten“.</p>
<h3>Quellen</h3><ul>${FREI ? '' : '<li>Aufnahme: Boston Symphony Orchestra, Leitung Serge Koussevitzky, 1929 (Victor M-55), Internet Archive, „Haydn_Symphony_No_94_Surprise“, Ausschnitt aus dem zweiten Satz. In der EU ist die Schutzfrist für diese Aufnahme abgelaufen, in den USA läuft sie bis Ende 2029. Vor einer Veröffentlichung bitte prüfen oder die nachgebaute Fassung fest einstellen.</li>'}<li>${FREI ? 'Orchester' : 'Nachgebaute Fassung'}: eigene Klangsynthese nach dem Notentext, erste Violine und Bass nach der Partitur, Mittelstimme vereinfacht.</li><li>Notentext: Haydn, Sinfonie Nr. 94, 2. Satz, T. 1 bis 24, erste Violine, dazu zweite Violine T. 21 und 22, geprüft an der Partitur IMSLP Nr. 933685 (Neusatz von 2024).</li><li>Entstehung, Uraufführung und Griesinger: Wikipedia, „Symphony No. 94 (Haydn)“, dort nach Gotwals 1968, Haydn. Two Contemporary Portraits, S. 33.</li><li>Die anderen Kassetten, alte Aufnahmen, je ein Ausschnitt, Tonhöhe auf heutige Stimmung gebracht: Mozart, Eine kleine Nachtmusik, Nicolas-Lambinon-Quartett, Odeon AA 79467/68, 1924 (Internet Archive). Beethoven, Sinfonie Nr. 5, Victor Concert Orchestra, 1916, und Bach, Air, dasselbe Orchester, 1917, sowie Grieg, Morgenstimmung, 1915 (Library of Congress, National Jukebox, dort als „Not in copyright“ geführt). Haydn, Kaiserquartett, London String Quartet, Columbia L 1633–1635, aufgenommen 1924 (Internet Archive). Nach unserer Einschätzung sind diese fünf in der EU und in den USA gemeinfrei; eine Rechtsberatung ist das nicht.${FREI ? '' : ' Bei der Einstellung „Nachgebaut“ klingen auch sie synthetisch.'}</li><li>Partiturseiten und Menuett: Haydn, Sinfonie Nr. 94, Neusatz von Timothy Lanfear, 2024, Lizenz CC BY-NC 4.0 (creativecommons.org/licenses/by-nc/4.0), IMSLP Nr. 933685, Kopfzeile abgeschnitten.</li><li>Porträt: Thomas Hardy, Joseph Haydn, 1791 (Royal College of Music), Abbildung aus Wikimedia Commons, gemeinfrei.</li><li>Notenschlüssel und Kreuz stammen aus dem Satzbaukasten.</li><li>Raum: Dielen, Dach, Balken, Putz und Schornstein in Blender 5.3 gebaut, das Licht dort mit Cycles gerechnet. Die Holzbilder sind selbst erzeugt.</li><li>Blick aus dem Fenster: mit KI erzeugtes Bild (ElevenLabs, Modell GPT Image), kein Foto eines wirklichen Ortes.</li><li>Schritte, Dielen, Gebälk und Wind: mit KI erzeugte Geräusche (ElevenLabs), selbst gemischt.</li><li>three.js r169 (MIT-Lizenz), Schriften Alegreya, Alegreya Sans und Caveat (SIL Open Font License 1.1).</li></ul>
<div class="row"><button data-x="zu">Schließen</button>${KT_KNOPF}</div>`);
}
let resetArm = 0;
const OVX = {
  feder: () => {
    S.feder = 1;
    save();
    ovZu();
    sfx.click();
    sync();
    ui();
    say('Ihr nehmt Feder und Tinte mit. Damit lässt sich etwas verbessern.');
  },
  fxp: b => {
    FX.sel = +b.dataset.j;
    stopTape();
    tube(FX.n[FX.sel][0]);
    FX.t = 'Schiebt den Punkt höher oder tiefer. Jeder Schritt klingt.';
    fxZeig();
  },
  fxu: () => fxSchieb(1),
  fxd: () => fxSchieb(-1),
  fxh: fxHoer,
  fxb: () => (playing ? stopAll() : playTape()),
  fxok: fxFest,
  g2: () => geigen(0),
  g12: () => geigen(1),
  ohr: b => {
    S.ohr = S.ohr ? 0 : 1;
    b.setAttribute('aria-pressed', !!S.ohr);
    save();
    sync();
    ui(1);
  },
  /* zurück in den Klangtresor: der Rahmen wird dort geschlossen */
  kt: () => {
    stopTape();
    metStop();
    save();
    try {
      parent.postMessage({ kt: 'raum-zu' }, '*');
    } catch (e) {}
  },
  zu: ovZu,
  tp: blasen,
  mt: metronom,
  mm: () => metTempo(MET.bpm - 2),
  mp: () => metTempo(MET.bpm + 2),
  mk: () => {
    MET.takt = MET.takt === 2 ? 3 : MET.takt === 3 ? 1 : 2;
    MET.n = 0;
    metZeig();
  },
  mz: metTippen,
  sg: gabel,
  raus: hinaus,
  rein: hinein,
  bz: () => blaettern(-1),
  bw: () => blaettern(1),
  nd: () => ovNote('door'),
  nf: () => ovNote('form'),
  n: b => {
    S.n = +b.dataset.n;
    rollenText();
    role();
    save();
  },
  start: () => {
    S.on = 1;
    save();
    ovZu();
    ui(1);
    say('Die Tür ist zu. Am Türblatt hängt ein Zettel.');
  },
  hint: () => {
    const st = stage();
    S.hint[st] = (S.hint[st] || 0) + 1;
    save();
    ovHint();
  },
  real: b => {
    S.real = S.real ? 0 : 1;
    b.setAttribute('aria-pressed', !!S.real);
    save();
    ui(1);
  },
  reset: b => {
    if (!resetArm) {
      resetArm = 1;
      b.textContent = 'Wirklich neu starten?';
      return;
    }
    resetArm = 0;
    stopTape();
    metStop();
    S = Object.assign(fresh(), { n: S.n, real: S.real, klang: S.klang, ohr: S.ohr }); // Einstellungen bleiben
    save();
    mode = 'room';
    yaw = PI;
    pitch = -0.04;
    gangAus();
    HOME.set(START[0], augeBei(START[0]), START[1]);
    sel = tsel = -1;
    fin = 0;
    sync();
    ui(1);
    ovIntro();
  },
  p6: () => haydn(cue().close[0], cue().close[1]),
  klang: b => {
    stopTape();
    S.klang = b.dataset.k;
    save();
    OV.querySelectorAll('[data-x=klang]').forEach(e => e.setAttribute('aria-pressed', e.dataset.k === S.klang));
    ui();
  }
};
OV.addEventListener('click', e => {
  const b = e.target.closest('[data-x]');
  if (b) {
    audio();
    OVX[b.dataset.x](b);
  } else if (e.target.matches('.pg.noten img')) lupe(e.target);
  else if (e.target === OV && !ovLock) ovZu();
});

/* ---------- Eingabe ---------- */
const PT = new Map();
function tap(e) {
  if (busy && !GANG.an) return;
  const r = cv.getBoundingClientRect();
  RC.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1), CAM);
  const ebene = mode === 'koffer' || mode === 'reihe' ? 'shelf' : mode,
    nur = mode === 'koffer' ? /^t\d$/ : mode === 'reihe' ? /^b\d$/ : 0;
  const hs = RC.intersectObjects(
    HIT.filter(o => {
      const u = o.userData;
      if (u.on === 0 || (u.handy && !gestuft())) return false;
      return u.at === '*' || ((u.at || 'room') === ebene && (!nur || nur.test(u.id)));
    }),
    false
  ).sort((a, b) => a.distance - b.distance);
  /* Kleines vor Großem (Zettel an der Tür, Schnipsel auf dem Fell) gewinnt nur, wenn es dicht dahinter liegt.
     Sonst öffnete ein Tipp auf die Pauke die Kiste, die verdeckt hinter ihr steht. */
  if (hs.length > 1) {
    const d0 = hs[0].distance,
      rang = h => h.object.userData.pri || 0;
    hs.splice(0, hs.length, ...hs.filter((h, i) => !i || h.distance <= d0 + (rang(h) > 1 ? 0.9 : 0.6)).sort((a, b) => rang(b) - rang(a) || a.distance - b.distance));
  }
  if (hs[0]) {
    const o = hs[0].object,
      id = o.userData.id;
    /* was weiter weg ist, sieht man sich aus der Nähe an: erst hingehen */
    if (mode === 'room' && !['desk', 'shelf', 'boom'].includes(id) && !(id === 'pauke' && S.cloth) && id !== 'd:fenster') {
      const p = o.getWorldPosition(V()),
        d = Math.hypot(p.x - camP.x, p.z - camP.z);
      if (d > 2.0) {
        const r = (d - 1.2) / d,
          f = freieStelle(klemm(camP.x + (p.x - camP.x) * r, -2.7, 2.7), klemm(camP.z + (p.z - camP.z) * r, -2.7, 2.7));
        gangAus();
        return laufe(f, { blick: Math.atan2(-(p.x - f[0]), -(p.z - f[1])), done: () => act(id) });
      }
    }
    gangAus();
    return act(id);
  }
  /* Tipp auf den freien Boden: dorthin gehen */
  if (mode === 'room' && (!camTw || GANG.an)) {
    const o = RC.ray.origin,
      d = RC.ray.direction;
    if (d.y < -0.05) {
      const t = -o.y / d.y;
      hin(o.x + d.x * t, o.z + d.z * t);
    }
  }
}
/* Näher heran: mit zwei Fingern (am Rechner mit dem Mausrad) den Bildausschnitt vergrößern */
const Z = { z: 1, x: 0.5, y: 0.5 };
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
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
    H = innerHeight,
    h = 0.5 / Z.z;
  Z.x = klemm(Z.x, h, 1 - h);
  Z.y = klemm(Z.y, h, 1 - h);
  CAM.setViewOffset(W, H, (Z.x - h) * W, (Z.y - h) * H, W / Z.z, H / Z.z);
}
function zoomUm(f, sx, sy) {
  /* der Punkt unter den Fingern bleibt stehen */
  const u = sx / innerWidth - 0.5,
    v = sy / innerHeight - 0.5,
    px = Z.x + u / Z.z,
    py = Z.y + v / Z.z;
  Z.z = klemm(Z.z * f, 1, 4);
  Z.x = px - u / Z.z;
  Z.y = py - v / Z.z;
  zoomSet();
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
let zwei = null;
/* Bei Boomwhackers und Pauke zählt jeder Finger sofort, auch zwei gleichzeitig */
const spielt = () => mode === 'boom' || mode === 'pauke';
cv.addEventListener('pointerdown', e => {
  audio();
  if (e.isPrimary) {
    PT.clear();
    zwei = null;
  }
  const p = { x: e.clientX, y: e.clientY, m: 0 };
  PT.set(e.pointerId, p);
  if (spielt()) {
    p.sofort = 1;
    return tap(e);
  }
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
  /* Maus ohne gedrückte Taste: die Geste ist vorbei, auch wenn das Loslassen über einem Zettel lag */
  if (e.pointerType === 'mouse' && !e.buttons) return PT.delete(e.pointerId);
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  p.m += Math.abs(dx) + Math.abs(dy);
  if (!spielt() && PT.size > 1) {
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
  if (mode !== 'room') {
    if (Z.z > 1.02) {
      if (p.m > 9) schwenk(dx, dy);
      return;
    }
    /* Wischen in der Nahansicht: einen Schritt zurücktreten */
    if (!p.weg && p.m > 70) {
      p.weg = 1;
      back();
    }
    return;
  }
  if (p.m > 9 && (!camTw || GANG.an)) {
    if (GANG.an) GANG.frei = 1;
    yaw += (dx * 0.0046) / Z.z;
    pitch = Math.max(-1.05, Math.min(0.95, pitch + (dy * 0.0046) / Z.z));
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
  if (p && !p.sofort && !p.multi && !p.weg && p.m <= 9) tap(e);
});
cv.addEventListener('pointercancel', losgelassen);
cv.addEventListener(
  'wheel',
  e => {
    if (spielt()) return;
    e.preventDefault();
    zoomUm(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY);
  },
  { passive: false }
);
cv.addEventListener('contextmenu', e => e.preventDefault());
/* Safari: die Seite selbst soll beim Spreizen nicht mitwachsen, das Bild vergrößert das Spiel */
document.addEventListener('gesturestart', e => e.preventDefault());
addEventListener('keydown', e => {
  if (openB >= 0 && !OV.hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return blaettern(e.key === 'ArrowLeft' ? -1 : 1);
  if (e.key === 'Escape') {
    OV.hidden ? back() : !ovLock && ovZu();
  } else if (mode === 'room' && OV.hidden) {
    if (e.key === 'ArrowLeft') yaw += 0.2;
    if (e.key === 'ArrowRight') yaw -= 0.2;
    if (e.key === 'ArrowUp') pitch = Math.min(0.95, pitch + 0.12);
    if (e.key === 'ArrowDown') pitch = Math.max(-1.05, pitch - 0.12);
  }
});
/* Wischen blättert im offenen Buch */
let wx = null;
OV.addEventListener('pointerdown', e => {
  wx = openB >= 0 && e.target.closest('.spread') ? e.clientX : null;
});
OV.addEventListener('pointerup', e => {
  if (wx !== null && Math.abs(e.clientX - wx) > 40) blaettern(e.clientX < wx ? 1 : -1);
  wx = null;
});
$('back').onclick = back;
$('weg').onclick = () => (sfx.click(), zoomAus());
$('hilfe').onclick = ovHint;
$('met').onclick = metStop;
{
  const b = $('lk');
  let h, done;
  b.onpointerdown = () => {
    done = 0;
    h = setTimeout(() => {
      done = 1;
      ovLehrkraft();
    }, 1100);
  };
  b.onpointerup = b.onpointerleave = () => {
    clearTimeout(h);
  };
  b.onclick = () => {
    if (!done) say('Für die Lehrkraft: den Knopf gedrückt halten.');
  };
  b.oncontextmenu = e => e.preventDefault();
}

/* ---------- Bild ---------- */
function resize() {
  const w = innerWidth,
    h = innerHeight;
  R.setPixelRatio(DPR);
  R.setSize(w, h, false);
  CAM.aspect = w / h;
  CAM.fov = w / h < 0.8 ? 84 : w / h < 1.25 ? 72 : 62;
  Z.z = 1;
  zoomSet();
  CAM.updateProjectionMatrix();
  if (mode !== 'room') {
    /* Gerät gedreht: Nahansicht neu einpassen */
    const z = stand(mode);
    camP.copy(z.p);
    camQ.copy(z.q);
  }
}
addEventListener('resize', resize);
resize();
let raumWar = 0;
let last = performance.now(),
  fN = 0,
  fT = 0;
function frame(now) {
  if (PENDEL) PENDEL.rotation.z = MET.an ? 0.42 * Math.cos((Math.PI * Math.max(0, AC.currentTime - MET.start) * MET.bpm) / 60) : 0.22;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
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
  if ((playing ? 1 : 0) !== raumWar) {
    raumWar = playing ? 1 : 0;
    raumLeise(playing ? 0.2 : 1);
  }
  laufen(dt);
  if (mode === 'room' && !camTw) {
    camP.copy(HOME);
    camQ.copy(Q(pitch, yaw, 0));
  }
  CAM.position.copy(camP);
  CAM.quaternion.copy(camQ);
  CAM.position.y += Math.sin(now / 1900) * 0.005;
  if (shakeA > 0.002) {
    CAM.position.x += (Math.random() - 0.5) * shakeA * 0.06;
    CAM.position.y += (Math.random() - 0.5) * shakeA * 0.06;
    lampeAn = 1 - 0.75 * shakeA * Math.random();
    shakeA *= Math.pow(0.03, dt);
  } else lampeAn = 1 + Math.sin(now / 140) * 0.013 + Math.sin(now / 41) * 0.006;
  LAMP.intensity = LAMP0 * lampeAn;
  lichtSetzen();
  /* Staub tanzt im Sonnenstrahl: jedes Teilchen torkelt für sich und wird beim Schlag aufgewirbelt */
  DUST.visible = mode === 'room'; // aus der Nähe betrachtet stören Staubkörner vor der Nase
  staub(dt, now / 1000, shakeA > 0.05 ? shakeA : 0);
  if (playing)
    REEL.forEach(r => {
      r.rotation.y -= dt * 3;
    });
  const p = pos();
  if (playing && p >= 0 && lastPos >= 0 && lastPos < cue().bang && p >= cue().bang) onBang();
  lastPos = p;
  if (S.on && !S.open) S.t += dt;
  R.render(SC, CAM);
  if (++fN > 40 && fN <= 130) {
    fT += dt;
    if (fN === 130) {
      const a = fT / 90;
      if (a > 0.034 && DPR > 1) {
        DPR = 1;
        resize();
      }
      if (a > 0.055) {
        R.shadowMap.enabled = false;
        LAMP.castShadow = false;
        SC.traverse(o => {
          if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true;
        });
      }
    }
  }
}
/* Start. Im Artefakt rettet claude.hot den Spielstand, wenn eine neue Version die Seite neu lädt. */
const HOT = window.claude && window.claude.hot;
let booted = 0;
try {
  HOT && HOT.snapshot && HOT.snapshot(() => S);
} catch (e) {}
function boot(d) {
  if (booted) return;
  booted = 1;
  if (d && d.on && !S.on) {
    try {
      S = Object.assign(fresh(), JSON.parse(JSON.stringify(d)));
      if (S.merged) S.fix = 1;
    } catch (e) {}
  }
  sync();
  if (S.merged) sheet(-1);
  ui(1);
  R.setAnimationLoop(frame);
  /* dem Klangtresor melden, dass der Raum steht */
  if (IM_KT)
    try {
      parent.postMessage({ kt: 'raum-da' }, '*');
    } catch (e) {}
  setTimeout(() => {
    const l = $('load');
    l.style.opacity = 0;
    setTimeout(() => l.remove(), 900);
    if (!S.on) ovIntro();
  }, 300);
}
try {
  if (HOT && HOT.ready) {
    HOT.ready(boot);
    setTimeout(boot, 1500);
  } else boot(HOT && HOT.data);
} catch (e) {
  boot();
}
setInterval(() => {
  if (S.on && !S.open) save();
}, 15000);
window.__g = {
  get S() {
    return S;
  },
  get mode() {
    return mode;
  },
  go,
  back,
  act,
  sync,
  ui,
  VIEW,
  get CUE() {
    return cue();
  },
  HIT,
  look: (y, p) => {
    yaw = y;
    pitch = p;
  },
  /* nur für Prüfläufe: an einen Ort stellen */
  steh: (x, y, z, w, p) => {
    HOME.set(x, y, z);
    yaw = w;
    pitch = p;
  },
  pos,
  skip: () => {
    let n = 0;
    while (TW.length && n++ < 50) {
      const a = TW.shift();
      a.f(1);
      a.done && a.done();
    }
  },
  set: o => {
    Object.assign(S, o);
    sync();
    ui(1);
  },
  lehrkraft: ovLehrkraft,
  /* nur für Prüfläufe: Zeichnen anhalten, solange eine Karte geprüft wird */
  halt: v => R.setAnimationLoop(v ? null : frame),
  sofort: v => (SOFORT = v),
  /* zum Eichen des Lichts */
  licht: { HU, STUFE, FARBE, VOL, STRAHL, SCHEIN, SCHEIBE, HUELLE, LAMP, DUST, setzen: lichtSetzen },
  GANG,
  hin,
  get ort() {
    return [camP.x, camP.y, camP.z, yaw, pitch];
  },
  CAM,
  SC,
  THREE,
  R
};
