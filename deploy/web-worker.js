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
import { handleApi } from './api.js';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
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

    const response = await env.ASSETS.fetch(request);
    if (response.status === 404) {
      if (!/\.[a-z0-9]+$/i.test(path)) {
        const html = await env.ASSETS.fetch(new URL(`${path.replace(/\/$/, '')}.html`, url));
        if (html.status !== 404) return withHeaders(html, HTML_HEADERS);
      }
      const shell = await env.ASSETS.fetch(new URL('/index.html', url));
      return new Response(shell.body, { status: 200, headers: { ...Object.fromEntries(shell.headers), ...HTML_HEADERS } });
    }

    if (path.startsWith('/_expo/') || path.startsWith('/assets/')) {
      return withHeaders(response, ASSET_HEADERS);
    }
    if (response.headers.get('Content-Type')?.includes('text/html')) {
      return withHeaders(response, HTML_HEADERS);
    }
    if (path === '/sw.js' || path === '/manifest.webmanifest') {
      return withHeaders(response, { ...SECURITY_HEADERS, 'Cache-Control': 'no-cache, no-store, must-revalidate' });
    }
    return withHeaders(response, SECURITY_HEADERS);
  },
};
