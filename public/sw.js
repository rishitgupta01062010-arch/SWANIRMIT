// SWANIRMIT service worker — safe, self-updating PWA cache (v3).
//
// Rules:
// - Pages are NETWORK-ONLY. If the device is offline, the user sees a static
//   offline notice. Page HTML is never stored in Cache Storage, so no signed-in
//   screen or private data can be left behind for the next person using the
//   device.
// - /api and /version.json are never intercepted and never cached.
// - Only public, non-private files are cached: /offline.html, /manifest.webmanifest,
//   /icon.png, and hashed build assets under /_expo/ and /assets/ (their names
//   change with every release).
// - Responses marked Cache-Control: no-store are never stored.
// - A new service worker deletes every older cache on activate.
const CACHE_VERSION = 'swanirmit-v3';
const OFFLINE_URL = '/offline.html';
const CORE_PUBLIC = ['/manifest.webmanifest', '/icon.png'];
const OFFLINE_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

function isPrivatePath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/') || pathname === '/version.json';
}

function isCacheableAsset(pathname) {
  return pathname.startsWith('/_expo/') || pathname.startsWith('/assets/') || pathname === '/icon.png';
}

function canStore(response) {
  if (!response || !response.ok) return false;
  if (response.type !== 'basic' && response.type !== 'default') return false;
  const cacheControl = response.headers.get('Cache-Control') || '';
  return !/no-store/i.test(cacheControl);
}

// Copy the offline notice into the cache as a new, non-redirected response.
// Browsers reject a page navigation that is answered with a redirected
// response (Cloudflare Assets redirects /offline.html to /offline), so the
// stored copy must be rebuilt from the HTML text.
async function refreshOfflinePage(cache) {
  try {
    const response = await fetch(OFFLINE_URL, { cache: 'no-store' });
    if (!response || !response.ok) return;
    const html = await response.text();
    if (!html) return;
    await cache.put(
      OFFLINE_URL,
      new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      }),
    );
  } catch {
    // No connection at install time: keep any existing copy.
  }
}

// Return the cached offline notice as a fresh, non-redirected response with
// a strict policy. It contains no scripts and no account data.
async function offlineNotice() {
  try {
    const hit = await caches.match(OFFLINE_URL);
    if (!hit) return Response.error();
    const html = await hit.text();
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': OFFLINE_CSP,
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
      },
    });
  } catch {
    return Response.error();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all([
          refreshOfflinePage(cache),
          ...CORE_PUBLIC.map((url) => cache.add(url).catch(() => undefined)),
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isPrivatePath(url.pathname)) return;

  // Page navigations: network only. Offline gets a static notice, never a
  // saved copy of a signed-in page.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => offlineNotice()));
    return;
  }

  // Never store or serve the offline notice as a normal asset request.
  if (url.pathname === OFFLINE_URL) {
    event.respondWith(offlineNotice());
    return;
  }

  // Public hashed build assets: cache-first, safe because names change per release.
  if (isCacheableAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (canStore(response)) {
              const copy = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Manifest and any other public file: network first, cached copy only as an
  // offline fallback, and only when the file exists in the allowlisted cache.
  event.respondWith(fetch(request).catch(() => caches.match(request).then((hit) => hit || Response.error())));
});
