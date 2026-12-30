/* Kompetenz Fußball: Sobald das Spiel einmal geladen war, startet es auch ohne Netz.
   Dieser Helfer gilt nur für kompetenz-fussball.html, nicht für die anderen Apps in diesem Ordner.
   Die Seite kommt immer zuerst aus dem Netz, damit neue Fassungen sofort ankommen. */
const FASSUNG = '20261230a';
const LAGER = 'kompetenz-fussball-' + FASSUNG;
const SEITE = 'kompetenz-fussball.html';
const KERN = [SEITE, 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'lib/jszip.min.js',
  'fonts/lexend-latin-wght-normal.woff2', 'fonts/lexend-latin-ext-wght-normal.woff2',
  'fonts/saira-condensed-latin-600-normal.woff2', 'fonts/saira-condensed-latin-700-normal.woff2', 'fonts/saira-condensed-latin-800-normal.woff2',
  'fonts/saira-condensed-latin-ext-600-normal.woff2', 'fonts/saira-condensed-latin-ext-700-normal.woff2', 'fonts/saira-condensed-latin-ext-800-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(LAGER).then((c) => c.addAll(KERN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((n) => Promise.all(n.filter((x) => x.startsWith('kompetenz-fussball-') && x !== LAGER).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});
/* Netz zuerst, nach vier Sekunden ohne Antwort die gespeicherte Seite */
async function seite(anfrage) {
  const lager = await caches.open(LAGER);
  const netz = fetch(anfrage).then((a) => { if (a.ok) lager.put(SEITE, a.clone()); return a; });
  const warten = new Promise((ok) => setTimeout(async () => ok(await lager.match(SEITE)), 4000));
  try { return (await Promise.race([netz, warten])) || (await netz); }
  catch (f) { return (await lager.match(SEITE)) || Response.error(); }
}
/* Lesehilfen und Schriften: einmal geladen, bleiben sie da */
async function datei(anfrage) {
  const lager = await caches.open(LAGER), da = await lager.match(anfrage);
  if (da) return da;
  const a = await fetch(anfrage); if (a.ok) lager.put(anfrage, a.clone()); return a;
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(seite(e.request));
  else if (/\/lib\/(pdf|jszip)|\/fonts\/|\/kompetenz-fussball-symbol/.test(u.pathname)) e.respondWith(datei(e.request));
});
