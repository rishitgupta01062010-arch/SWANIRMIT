// Serves the `expo export` static build and the SWANIRMIT account API.
//
// Expo writes one HTML file per route (e.g. /home -> home.html), so map
// extensionless paths to their .html file and fall back to index.html for
// client-side routes.
//
// Caching policy:
// - HTML shells are never cached long-term, so a new release is picked up on the
//   next load. Hashed JS/CSS assets are immutable, because a new release always
//   produces new file names.
// - /version.json is always revalidated so the running build can be checked.
// - API responses are never cached and never shared between users.
//
// Content Security Policy:
// - Every HTML page gets a strict CSP with an explicit allowlist. Inline
//   scripts are allowed only by their exact SHA-256 hash (computed from the
//   served HTML), so 'unsafe-inline' and 'unsafe-eval' are never needed for
//   scripts.
// - style-src must allow inline styles because React Native Web writes
//   per-element style="..." attributes and Expo ships inline <style> tags.
// - All non-HTML responses get a locked-down document CSP instead.
import { handleApi, runMaintenance } from './api.js';

const NON_DOCUMENT_CSP = "default-src 'none'; frame-ancestors 'none'";

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': NON_DOCUMENT_CSP,
};

const HTML_HEADERS = {
  ...SECURITY_HEADERS,
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const ASSET_HEADERS = {
  ...SECURITY_HEADERS,
  'Cache-Control': 'public, max-age=31536000, immutable',
};

// Inline <script> tags without a src attribute (e.g. the service-worker
// registration snippet and Expo Router's hydration flag).
const INLINE_SCRIPT_RE = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;

// Static HTML does not change while a Worker isolate is alive, so hashes are
// cached per path.
const hashCache = new Map();
const encoder = new TextEncoder();

async function sha256Base64(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  const bytes = new Uint8Array(digest);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function getInlineScriptHashes(cacheKey, html) {
  if (hashCache.has(cacheKey)) return hashCache.get(cacheKey);
  const hashes = [];
  const re = new RegExp(INLINE_SCRIPT_RE.source, 'gi');
  let match;
  while ((match = re.exec(html))) {
    hashes.push(await sha256Base64(match[1]));
  }
  if (hashCache.size > 100) hashCache.clear();
  hashCache.set(cacheKey, hashes);
  return hashes;
}

function buildPageCsp(hashes, isHttps) {
  const scriptSources = ["'self'", ...hashes.map((hash) => `'sha256-${hash}'`)];
  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    // React Native Web needs inline style attributes; Expo ships inline <style>.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    isHttps ? 'upgrade-insecure-requests' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

async function htmlResponse(html, status, request, cacheKey) {
  // Compute the hashes for every response, including HEAD, so a HEAD request
  // reports the same policy as the matching GET request.
  const hashes = await getInlineScriptHashes(cacheKey, html);
  const isHttps = new URL(request.url).protocol === 'https:';
  return new Response(html, {
    status,
    headers: {
      ...HTML_HEADERS,
      'Content-Security-Policy': buildPageCsp(hashes, isHttps),
    },
  });
}

function withHeaders(response, headers) {
  const merged = new Headers(response.headers);
  for (const [key, value] of Object.entries(headers)) merged.set(key, value);
  return new Response(response.body, { status: response.status, headers: merged });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Account API: real authentication and per-user data in D1.
    if (path === '/api' || path.startsWith('/api/')) {
      return handleApi(request, env);
    }

    // Version endpoint: served from the build's version.json so a teacher can
    // confirm which release a URL is actually running.
    if (path === '/version.json') {
      const version = await env.ASSETS.fetch(new URL('/version.json', url));
      if (version.status !== 404) {
        return withHeaders(version, { ...SECURITY_HEADERS, 'Cache-Control': 'no-store', 'Content-Type': 'application/json' });
      }
    }

    // Cloudflare Assets redirects /page.html to /page (pretty URLs). Serve the
    // clean asset directly so /offline.html and other .html files answer with
    // 200 at their own address. A cached redirect must never answer a page
    // navigation: browsers reject a navigation served with a redirected response.
    if (/\.html$/i.test(path)) {
      const cleanPath = path.replace(/\.html$/i, '') || '/';
      const direct = await env.ASSETS.fetch(new URL(cleanPath, url));
      if (direct.status === 200) {
        return htmlResponse(await direct.text(), 200, request, path);
      }
    }

    const response = await env.ASSETS.fetch(request);
    if (response.status === 404) {
      if (!/\.[a-z0-9]+$/i.test(path)) {
        const html = await env.ASSETS.fetch(new URL(`${path.replace(/\/$/, '')}.html`, url));
        if (html.status === 200 && (html.headers.get('Content-Type') || '').includes('text/html')) {
          return htmlResponse(await html.text(), 200, request, path);
        }
      }
      const shell = await env.ASSETS.fetch(new URL('/', url));
      return htmlResponse(await shell.text(), 200, request, '__shell__');
    }

    if (path.startsWith('/_expo/') || path.startsWith('/assets/')) {
      return withHeaders(response, ASSET_HEADERS);
    }
    if (response.headers.get('Content-Type')?.includes('text/html')) {
      return htmlResponse(await response.text(), response.status, request, path);
    }
    if (path === '/sw.js') {
      // A CSP on a service worker script applies to the worker's own fetches,
      // so the worker gets a same-origin policy instead of default-src 'none'.
      return withHeaders(response, {
        ...SECURITY_HEADERS,
        'Content-Security-Policy': "default-src 'self'; connect-src 'self'",
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      });
    }
    if (path === '/manifest.webmanifest') {
      return withHeaders(response, { ...SECURITY_HEADERS, 'Cache-Control': 'no-cache, no-store, must-revalidate' });
    }
    return withHeaders(response, SECURITY_HEADERS);
  },

  // Runs from a Cloudflare cron trigger if one is attached to the Worker.
  // The API also runs the same safe cleanup at most once per hour, so cleanup
  // still works on hosts that do not configure a cron trigger.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMaintenance(env, { force: true }));
  },
};
