// Το build (pwa/precache.ts) βάζει εδώ την πραγματική λίστα αρχείων· ο worker εγγράφεται μόνο σε production.
const PRECACHE = /*__DPS_PRECACHE__*/{ id: 'dev', vasika: ['/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'], variaId: 'dev', varia: ['/pdf/pdf-extract.worker.mjs'] }/*__TELOS__*/;
const APP_CACHE = `dps-guide-app-${PRECACHE.id}`;
const VARIA_CACHE = `dps-guide-varia-${PRECACHE.variaId}`;
const SHELL_URL = new URL('./', self.registration.scope).href;

async function cacheShell() {
  const response = await fetch(SHELL_URL, { cache: 'no-store' });
  if (!response || !response.ok) throw new Error('Το κέλυφος της εφαρμογής δεν κατέβηκε.');
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  const clean = new Response(await response.text(), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
  const cache = await caches.open(APP_CACHE);
  await cache.put(SHELL_URL, clean);
}

/** OCR και PDF worker (~13 MB): όσα αποτύχουν ξαναζητούνται στην πρώτη χρήση και δεν μπλοκάρουν την εφαρμογή. */
async function precacheVaria() {
  if (self.navigator && self.navigator.connection && self.navigator.connection.saveData) return;
  const cache = await caches.open(VARIA_CACHE);
  for (const url of PRECACHE.varia) {
    try {
      if (await caches.match(new URL(url, self.location.origin).href, { cacheName: VARIA_CACHE })) continue;
      const response = await fetch(url);
      if (einaiApothikefsimo(response)) await cache.put(url, response);
    } catch {
      // Θα κατέβει στην πρώτη χρήση.
    }
  }
}

/** Ένας server SPA απαντά με το index.html (200) σε αρχείο που λείπει· αυτό δεν πρέπει να μείνει ποτέ ως script. */
function einaiApothikefsimo(response) {
  return Boolean(response && response.ok) && !(response.headers.get('content-type') || '').includes('text/html');
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // Το κέλυφος και ΟΛΑ τα chunks της ίδιας έκδοσης μπαίνουν μαζί, αλλιώς η έκδοση δεν εγκαθίσταται.
    await cacheShell();
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(PRECACHE.vasika);
    await precacheVaria();
    // Σε αναβάθμιση η νέα έκδοση περιμένει να κλείσουν οι ανοιχτές σελίδες: τα lazy chunks τους μένουν διαθέσιμα.
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('dps-guide-') && key !== APP_CACHE && key !== VARIA_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/__dps_bridge/')) return;

  if (request.mode === 'navigate') {
    // Το κέλυφος δεν ενημερώνεται εδώ: offline ανοίγει πάντα εκείνο που ταιριάζει με τα αποθηκευμένα chunks.
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        return (await caches.match(SHELL_URL, { cacheName: APP_CACHE })) || (await caches.match(SHELL_URL)) || Response.error();
      }
    })());
    return;
  }

  const einaiVary = url.pathname.startsWith('/ocr/') || url.pathname.startsWith('/pdf/');
  if (
    einaiVary ||
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/manifest.webmanifest' ||
    ['/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'].includes(url.pathname)
  ) {
    event.respondWith((async () => {
      const cached = await caches.match(request, { ignoreVary: true });
      if (cached) return cached;
      const response = await fetch(request);
      if (einaiApothikefsimo(response)) {
        const cache = await caches.open(einaiVary ? VARIA_CACHE : APP_CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
