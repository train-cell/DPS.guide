const CACHE_NAME = 'dps-guide-shell-v2';
const SHELL_URL = new URL('./', self.registration.scope).href;
async function cacheShellResponse(response) {
  if (!response || !response.ok) return;
  const html = await response.clone().text();
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  const clean = new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
  const cache = await caches.open(CACHE_NAME);
  await cache.put(SHELL_URL, clean);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      await cacheShellResponse(await fetch(SHELL_URL, { cache: 'no-store' }));
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll([
        '/manifest.webmanifest',
        '/icon.svg',
        '/icon-192.png',
        '/icon-512.png',
        '/apple-touch-icon.png',
      ]);
      // Προαιρετικό precache του τοπικού PDF worker για άμεση offline εξαγωγή (D05/D14)
      try {
        const pdfWorkerResp = await fetch('/pdf/pdf-extract.worker.mjs');
        if (pdfWorkerResp && pdfWorkerResp.ok) {
          await cache.put('/pdf/pdf-extract.worker.mjs', pdfWorkerResp);
        }
      } catch {
        // Αγνοείται αν δεν έχει γίνει ακόμη stage σε dev περιβάλλον
      }
    }
    finally { await self.skipWaiting(); }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dps-guide-') && key !== CACHE_NAME) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/__dps_bridge/')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        await cacheShellResponse(response);
        return response;
      } catch {
        const cached = await caches.match(SHELL_URL);
        return cached || Response.error();
      }
    })());
    return;
  }

  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/ocr/') ||
    url.pathname.startsWith('/pdf/') ||
    url.pathname === '/manifest.webmanifest' ||
    ['/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'].includes(url.pathname)
  ) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
