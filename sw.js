/*!
 * sw.js — offline po pierwszym załadowaniu. Bez zależności.
 * Strategia: nawigacja i własne pliki — najpierw sieć, potem cache (świeże wdrożenia bez czyszczenia).
 * Biblioteki z vendor/ i czcionki — najpierw cache (duże, rzadko się zmieniają).
 * Przy zmianie plików podnieś WERSJA.
 */
const WERSJA = 'v1';
const CACHE = 'rentownosc-' + WERSJA;

const RDZEN = [
  './',
  'index.html',
  'assets/theme.css',
  'assets/app.css',
  'assets/logic.js',
  'assets/app.js',
  'data/stawki-2026.json'
];

const DODATKI = [
  'assets/pdf.js',
  'vendor/pdf-lib.min.js',
  'vendor/fontkit.umd.js',
  'vendor/Roboto-Regular.ttf',
  'vendor/Roboto-Bold.ttf'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(RDZEN))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((klucze) => Promise.all(klucze.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      // cięższe pliki dociągamy po aktywacji, żeby nie blokować pierwszego wejścia
      .then(() => caches.open(CACHE).then((cache) => cache.addAll(DODATKI)).catch(() => {}))
  );
});

function zVendor(url) {
  return url.pathname.indexOf('/vendor/') !== -1 || /\.(ttf|woff2?)$/.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (zVendor(url)) {
    event.respondWith(
      caches.match(req).then((trafienie) => trafienie || fetch(req).then((odp) => {
        if (odp && odp.ok) {
          const kopia = odp.clone();
          caches.open(CACHE).then((cache) => cache.put(req, kopia));
        }
        return odp;
      }))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((odp) => {
        if (odp && odp.ok) {
          const kopia = odp.clone();
          caches.open(CACHE).then((cache) => cache.put(req, kopia));
        }
        return odp;
      })
      .catch(() => caches.match(req).then((trafienie) => trafienie || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
