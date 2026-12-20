/**
 * SWANIRMIT offline tests — real Chromium against a real local Worker + D1.
 *
 * How offline is made reliable here: Playwright's setOffline() did not always
 * block requests to the local Wrangler server in earlier runs. So this test
 * stops the Worker process itself after the app has loaded and the service
 * worker controls the page. A stopped server is a real, complete network
 * failure for every request the page or the service worker can make.
 *
 * Checks:
 * - a signed-in page shows the account while online and the service worker
 *   controls the page
 * - the cache holds only public files (no /api, no page HTML, no account email)
 * - offline: /api requests fail and return no cached data
 * - offline: navigation to private pages shows the static offline notice and
 *   never shows cached account information
 * - offline: cache contents still hold only public files
 *
 * Prerequisite: deploy/public exists (`bash scripts/prepare-deploy.sh`).
 * Run: node scripts/offline-tests.mjs
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const deployDir = resolve(root, 'deploy');
const port = Number(process.env.OFFLINE_TEST_PORT || 8793);
const BASE = `http://127.0.0.1:${port}`;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const stamp = `${Date.now()}.${Math.floor(Math.random() * 10000)}`;
const EMAIL = `swanirmit.offline.${stamp}@example.com`;
const PASSWORD = 'OfflineKitchen2026';
const IP = `10.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}

if (!existsSync(resolve(deployDir, 'public', 'index.html'))) {
  console.error('deploy/public/index.html is missing. Run: bash scripts/prepare-deploy.sh');
  process.exit(1);
}
const chromePath = findChrome();
if (!chromePath) {
  console.error('No Chromium-based browser found. Set CHROME_PATH.');
  process.exit(1);
}

const results = [];
let failures = 0;
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function step(name, fn) {
  const started = Date.now();
  process.stdout.write(`… ${name}\n`);
  try {
    await fn();
    results.push(`  ✓ ${name}`);
    console.log(`  ✓ ${name} (${Date.now() - started} ms)`);
    return true;
  } catch (error) {
    failures += 1;
    results.push(`  ✗ ${name}: ${error?.message || error}`);
    console.log(`  ✗ ${name} (${Date.now() - started} ms): ${error?.message || error}`);
    return false;
  }
}

// ── Server ───────────────────────────────────────────────────────────────────
const server = spawn(npx, ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1'], {
  cwd: deployDir,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
  shell: process.platform === 'win32',
});
let serverLog = '';
let serverStopped = false;
server.stdout.on('data', (chunk) => { serverLog += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverLog += chunk.toString(); });

function stopServer() {
  if (serverStopped) return;
  serverStopped = true;
  if (server.pid != null && server.exitCode === null) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    else server.kill('SIGKILL');
  }
}

async function waitForServer(timeoutMs = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return true;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function waitForServerDown(timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
    } catch {
      return true;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function apiJson(path, { method = 'GET', body, headers = {}, cookie } = {}) {
  const requestHeaders = { 'CF-Connecting-IP': IP, ...headers };
  if (cookie) requestHeaders.Cookie = cookie;
  let payload;
  if (body !== undefined) {
    payload = JSON.stringify(body);
    requestHeaders['Content-Type'] = 'application/json';
  }
  const response = await fetch(`${BASE}${path}`, { method, headers: requestHeaders, body: payload });
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  return { status: response.status, headers: response.headers, data };
}

async function outboxToken(email, kind) {
  const started = Date.now();
  while (Date.now() - started < 10000) {
    const response = await apiJson(`/api/dev/outbox?to=${encodeURIComponent(email)}`);
    const mail = (response.data.emails || []).find((item) => item.to_email === email.toLowerCase() && new RegExp(`[?&]${kind}=`).test(item.text));
    if (mail) {
      const match = mail.text.match(new RegExp(`[?&]${kind}=([A-Za-z0-9_-]+)`));
      if (match) return match[1];
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`no ${kind} email found for ${email}`);
}

async function cacheReport(page, email) {
  return page.evaluate(async (accountEmail) => {
    const names = await caches.keys();
    const entries = [];
    for (const name of names) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        let body = '';
        try {
          body = await response.text();
        } catch {
          body = '';
        }
        entries.push({
          cache: name,
          path: new URL(request.url).pathname,
          redirected: Boolean(response.redirected),
          bodyLower: body.toLowerCase(),
          hasEmail: body.toLowerCase().includes(accountEmail.toLowerCase()),
        });
      }
    }
    return { names, entries };
  }, email);
}

function assertCacheSafe(report, email, label) {
  assert(report.names.includes('swanirmit-v3'), `${label}: cache swanirmit-v3 missing`);
  assert(!report.names.includes('swanirmit-v2'), `${label}: old swanirmit-v2 cache must be deleted`);
  assert(report.entries.length > 0, `${label}: cache is empty`);
  for (const entry of report.entries) {
    assert(entry.cache === 'swanirmit-v3', `${label}: unexpected cache ${entry.cache}`);
    const allowed =
      entry.path === '/offline.html' ||
      entry.path === '/manifest.webmanifest' ||
      entry.path === '/icon.png' ||
      entry.path.startsWith('/_expo/') ||
      entry.path.startsWith('/assets/');
    assert(allowed, `${label}: private or page file cached: ${entry.path}`);
    assert(!entry.path.startsWith('/api'), `${label}: API response cached: ${entry.path}`);
    assert(!entry.hasEmail, `${label}: account email stored in cache: ${entry.path}`);
    assert(!entry.bodyLower.includes('/api/me'), `${label}: API body stored in cache: ${entry.path}`);
  }
  const offlineEntry = report.entries.find((entry) => entry.path === '/offline.html');
  assert(offlineEntry, `${label}: offline page must be cached`);
  assert(!offlineEntry.redirected, `${label}: cached offline page must not be a redirected response`);
}

// ── Run ──────────────────────────────────────────────────────────────────────
const browser = await chromium.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const pageErrors = [];
let context;

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // Create a real verified account through the API (keeps the test focused on
  // the service worker and the offline behaviour).
  await step('Setup: create and verify a real account, log in', async () => {
    const register = await apiJson('/api/auth/register', {
      method: 'POST',
      body: { email: EMAIL, password: PASSWORD, displayName: 'Offline Tester', consent: true, inventory: ['ginger'] },
    });
    assert(register.status === 201, `register status ${register.status}: ${JSON.stringify(register.data)}`);
    const verifyToken = await outboxToken(EMAIL, 'verify');
    const verify = await apiJson('/api/auth/verify-email', { method: 'POST', body: { token: verifyToken } });
    assert(verify.status === 200, `verify status ${verify.status}`);
    const login = await apiJson('/api/auth/login', { method: 'POST', body: { email: EMAIL, password: PASSWORD } });
    assert(login.status === 200, `login status ${login.status}`);
    const rawCookie = (login.headers.getSetCookie?.() ?? []).find((value) => value.startsWith('swanirmit_session='));
    assert(rawCookie, 'session cookie missing');
    const cookie = rawCookie.split(';')[0];
    const saveHistory = await apiJson('/api/me/history', {
      method: 'POST',
      cookie,
      body: { symptoms: ['Cough'], suggestions: ['Ginger tea'], urgent: false, status: 'suggestions_available', draftSavedAt: `offline-${stamp}` },
    });
    assert(saveHistory.status === 201, `history save status ${saveHistory.status}`);

    context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await context.addCookies([{
      name: 'swanirmit_session',
      value: cookie.split('=')[1],
      url: BASE,
      httpOnly: true,
      sameSite: 'Lax',
    }]);
    const page = await context.newPage();
    page.on('pageerror', (error) => pageErrors.push(`${page.url()}: ${error.message}`));
    await page.goto(`${BASE}/profile`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.getByText('Your account', { exact: false }).filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 20000 });
    const body = await page.locator('body').innerText();
    assert(body.includes(EMAIL), 'signed-in profile must show the account email while online');
    assert(body.includes('Your data controls'), 'signed-in profile must show account controls while online');
    // Wait until the service worker is active and controls this page.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const controlled = await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 }).then(() => true).catch(() => false);
    if (!controlled) {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.getByText('Your account', { exact: false }).filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
    }
    assert(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'service worker must control the page before going offline');
  });

  if (!context) {
    console.error('Setup failed; cannot continue offline checks.');
  } else {
    const page = context.pages()[0];

    await step('Online: cache holds only public files, never /api or signed-in pages', async () => {
      // The API is called while online so that any wrong caching would show up.
      const me = await page.evaluate(async () => {
        const response = await fetch('/api/me', { credentials: 'include' });
        return { status: response.status, body: await response.text() };
      });
      assert(me.status === 200 && me.body.includes(EMAIL), 'online /api/me must return the account');
      const report = await cacheReport(page, EMAIL);
      assertCacheSafe(report, EMAIL, 'online');
      const htmlPaths = report.entries.filter((entry) => entry.path.endsWith('.html') && entry.path !== '/offline.html');
      assert(htmlPaths.length === 0, `page HTML cached: ${htmlPaths.map((entry) => entry.path).join(', ')}`);
    });

    await step('Turn off the network for real: stop the Worker process', async () => {
      stopServer();
      const down = await waitForServerDown();
      assert(down, 'Worker server is still reachable after stop');
      let nodeFetchFailed = false;
      try {
        await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      } catch {
        nodeFetchFailed = true;
      }
      assert(nodeFetchFailed, 'Node fetch must fail when the Worker is stopped');
      // The page itself is still open and controlled by the service worker.
      assert(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'page must stay controlled by the service worker');
    });

    await step('Offline: /api/me fails and returns no cached account data', async () => {
      const result = await page.evaluate(async () => {
        try {
          const response = await fetch('/api/me', { credentials: 'include', cache: 'no-store' });
          return { failed: false, status: response.status, body: (await response.text()).slice(0, 400) };
        } catch (error) {
          return { failed: true, error: String(error) };
        }
      });
      assert(result.failed, `offline /api/me must fail; got status ${result.status}`);
      if (result.body) assert(!result.body.includes(EMAIL), 'offline /api/me must not return account data from a cache');
    });

    await step('Offline: reloading the signed-in /profile shows the offline notice, never the account', async () => {
      let navError = null;
      try {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      } catch (error) {
        navError = error;
      }
      await page.waitForTimeout(500);
      const body = await page.locator('body').innerText().catch(() => '');
      assert(body.includes('You are offline'), `expected the cached offline notice, got: ${body.slice(0, 120)}${navError ? ` (${navError.message.slice(0, 80)})` : ''}`);
      assert(!body.includes(EMAIL), 'account email is visible on the offline page');
      assert(!body.includes('Your account'), 'cached signed-in profile content is visible offline');
      assert(!body.includes('Your data controls'), 'cached account controls are visible offline');
      assert(/emergency/i.test(body), 'offline notice must keep the emergency reminder');
    });

    await step('Offline: navigating to private pages shows the offline notice and no private data', async () => {
      for (const route of ['/history', '/account', '/profile', '/']) {
        let navError = null;
        try {
          await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        } catch (error) {
          navError = error;
        }
        await page.waitForTimeout(300);
        const body = await page.locator('body').innerText().catch(() => '');
        assert(body.includes('You are offline'), `${route} offline: expected the offline notice, got: ${body.slice(0, 120)}${navError ? ` (${navError.message.slice(0, 80)})` : ''}`);
        assert(!body.includes(EMAIL), `${route} offline: account email is visible`);
        assert(!body.includes('Your recent checks'), `${route} offline: cached history is visible`);
        assert(!body.includes('Your account'), `${route} offline: cached account page is visible`);
        assert(!body.includes('Device-only profile'), `${route} offline: cached profile page is visible`);
      }
    });

    await step('Offline: cache still holds only public files after offline navigation', async () => {
      const report = await cacheReport(page, EMAIL);
      assertCacheSafe(report, EMAIL, 'offline');
      const htmlPaths = report.entries.filter((entry) => entry.path.endsWith('.html') && entry.path !== '/offline.html');
      assert(htmlPaths.length === 0, `page HTML cached offline: ${htmlPaths.map((entry) => entry.path).join(', ')}`);
    });

    await step('Offline: no uncaught page errors were caused by offline mode itself', async () => {
      // Network failures are caught by the service worker; unrelated page errors
      // (for example hydration errors) still count as failures.
      const relevant = pageErrors.filter((item) => !/Failed to fetch|NetworkError|ERR_INTERNET_DISCONNECTED|Load failed/i.test(item));
      assert(relevant.length === 0, relevant.slice(0, 3).join(' | '));
    });
  }
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
}

console.log('\n=== OFFLINE TESTS (real Chromium + real Worker stopped after load) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} offline test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} offline checks`);
process.exit(0);
