// Stream8 — Service Worker
// -------------------------
// Obiettivo: lo "shell" dell'app (HTML, manifest, icone — tutto ciò che ha
// un nome di file fisso) viene precaricato all'installazione, così anche la
// primissima apertura offline dopo l'installazione funziona. Le navigazioni
// vanno sempre prima in rete (la cache è solo il fallback offline), così dopo
// un deploy non si serve un index.html vecchio che punta a chunk JS rimossi.
// I file JS/CSS generati dalla build (nomi con hash, sconosciuti a priori)
// vengono invece messi in cache "al volo" alla prima richiesta reale, con
// strategia stale-while-revalidate. I dati dinamici (chiamate a TMDb) non
// vengono MAI cachati: passano sempre e solo in rete, per restare aggiornati.
//
// IMPORTANTE: ad ogni deploy con modifiche, incrementa CACHE_NAME (es. v1 →
// v2). Senza questo passaggio gli utenti che hanno già installato la PWA
// continuerebbero a vedere la shell precedente finché la cache non scade.

const CACHE_NAME = 'stream8-shell-v7';

// Solo asset statici: le risposte a richieste `fetch()` generiche (API,
// documenti, dati) non devono finire nella cache dello shell. Le richieste
// autenticate sono escluse esplicitamente più sotto.
const CACHEABLE_DESTINATIONS = new Set([
  'script',
  'style',
  'image',
  'font',
  'manifest',
  'worker',
]);

// Risorse con nome file fisso, note in anticipo: precaricate subito
// all'installazione per garantire il funzionamento offline fin da subito.
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/fonts/manrope-latin.woff2',
  '/fonts/manrope-latin-ext.woff2',
  '/fonts/robotoflex-latin.woff2',
  '/fonts/robotoflex-latin-ext.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      // Se una risorsa dovesse mancare (es. build senza alcune icone),
      // non blocchiamo comunque l'installazione dell'intero service worker.
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Cachiamo solo richieste GET.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Mai in cache: richieste autenticate (la sync usa Authorization verso un
  // server dell'utente), qualsiasi richiesta cross-origin e le chiamate API
  // stessa origine (/api/*, che passano dalla Pages Function).
  if (request.headers.has('Authorization')) return;
  if (request.headers.has('Range')) return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigazioni (cambi di pagina/route dell'app, SPA): sempre prima la rete,
  // così la shell appena pubblicata non convive con chunk JS di un deploy
  // precedente (che possono non esistere più e lasciare la pagina vuota).
  // La shell in cache serve solo come fallback offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response && response.status === 200 && !response.redirected) {
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put('/index.html', response.clone());
            } catch {
              // Quota o storage non disponibile: vale la risposta di rete.
            }
          }
          return response;
        })
        .catch(async () => (await caches.match('/index.html')) || Response.error())
    );
    return;
  }

  // Asset statici stessa origine (JS/CSS/font/icone): stale-while-revalidate.
  // Non intercettiamo richieste `fetch()` generiche: senza questo filtro una
  // risposta HTML di fallback potrebbe essere salvata sotto il nome di un
  // asset e servita al posto suo.
  if (!CACHEABLE_DESTINATIONS.has(request.destination)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkFetch = fetch(request)
        .then(async (response) => {
          const cacheControl = response?.headers.get('Cache-Control') || '';
          const contentType = response?.headers.get('Content-Type') || '';
          const cacheable =
            response &&
            response.status === 200 &&
            !response.redirected &&
            response.type === 'basic' &&
            !/no-store/i.test(cacheControl) &&
            // Cloudflare Pages risponde 200 + index.html alle richieste di
            // asset mancanti: non salviamo mai HTML sotto un URL .js/.css.
            !/text\/html/i.test(contentType);
          if (cacheable) {
            try {
              await cache.put(request, response.clone());
            } catch {
              // Quota o storage non disponibile: la risposta di rete resta valida.
            }
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
