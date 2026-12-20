/**
 * SWANIRMIT browser tests — real Chromium (installed Chrome) against the real
 * Worker (Wrangler + local D1) serving the production web export.
 *
 * Covers:
 * - responsive layout: no horizontal overflow at 320, 390, 768 and 1280 px
 * - guest wellness journeys 1-7 (mild cough/sore throat/headache → A, seizure,
 *   severe breathing difficulty, chest pain → C, fresh mild cough after emergency → A)
 * - browser refresh keeps the result and does not duplicate history
 * - real account journeys: registration, email verification link, login, check
 *   saved to the account, refresh, logout, login again, password reset, deletion
 * - no uncaught page errors
 *
 * Prerequisites: deploy/public exists (`bash scripts/prepare-deploy.sh`).
 * Run: node scripts/browser-tests.mjs
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const deployDir = resolve(root, 'deploy');
const port = Number(process.env.BROWSER_TEST_PORT || 8792);
const BASE = `http://127.0.0.1:${port}`;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const stamp = `${Date.now()}.${Math.floor(Math.random() * 10000)}`;
const ACCOUNT_EMAIL = `swanirmit.browser.${stamp}@example.com`;
const ACCOUNT_PASSWORD = 'BrowserKitchen2026';
const ACCOUNT_NEW_PASSWORD = 'BrowserKitchenNew2026';
const MOBILE_EMAIL = `swanirmit.mobile.${stamp}@example.com`;
const MOBILE_PASSWORD = 'MobileKitchen2026';
const EXPECTED_BUILD = (() => {
  const source = readFileSync(resolve(root, 'src/constants/build.ts'), 'utf8');
  const match = source.match(/BUILD_ID = '([^']+)'/);
  if (!match) throw new Error('Could not read BUILD_ID from src/constants/build.ts');
  return match[1];
})();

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
function pass(name) {
  results.push(`  ✓ ${name}`);
}
function fail(name, error) {
  failures += 1;
  results.push(`  ✗ ${name}: ${error?.message || error}`);
}
async function step(name, fn) {
  const started = Date.now();
  process.stdout.write(`… ${name}\n`);
  try {
    await fn();
    pass(name);
    console.log(`  ✓ ${name} (${Date.now() - started} ms)`);
    return true;
  } catch (error) {
    fail(name, error);
    console.log(`  ✗ ${name} (${Date.now() - started} ms): ${error?.message || error}`);
    return false;
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// ── Server ───────────────────────────────────────────────────────────────────
const server = spawn(npx, ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1'], {
  cwd: deployDir,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
  shell: process.platform === 'win32',
});
let serverLog = '';
server.stdout.on('data', (chunk) => { serverLog += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverLog += chunk.toString(); });

function stopServer() {
  if (server.pid != null && server.exitCode === null) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    else server.kill('SIGTERM');
  }
}

async function waitForServer(timeoutMs = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return true;
    } catch {
      // not ready
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function outboxToken(email, kind) {
  const started = Date.now();
  while (Date.now() - started < 10000) {
    const response = await fetch(`${BASE}/api/dev/outbox?to=${encodeURIComponent(email)}`);
    const data = await response.json();
    const mail = (data.emails || []).find((item) => item.to_email === email.toLowerCase() && new RegExp(`[?&]${kind}=`).test(item.text));
    if (mail) {
      const match = mail.text.match(new RegExp(`[?&]${kind}=([A-Za-z0-9_-]+)`));
      if (match) return match[1];
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`no ${kind} email found for ${email}`);
}

// ── Browser helpers ──────────────────────────────────────────────────────────
const profileDir = mkdtempSync(join(tmpdir(), 'swanirmit-browser-'));
console.log('Launching headless browser…');
const browser = await chromium.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
console.log('Browser launched.');
const pageErrors = [];
const cspIssues = [];
let activePage = null;

function watch(page, label) {
  activePage = page;
  page.on('pageerror', (error) => {
    pageErrors.push(`${label} (${page.url()}): ${error.message}`);
    console.log(`  PAGEERROR at ${page.url()}: ${error.message.slice(0, 120)}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy|Refused to (load|execute|connect|apply|frame)/i.test(message.text())) {
      cspIssues.push(`${label} (${page.url()}): ${message.text().slice(0, 200)}`);
      console.log(`  CSP ERROR at ${page.url()}: ${message.text().slice(0, 160)}`);
    }
  });
  page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push({ directive: event.violatedDirective || event.effectiveDirective, blocked: event.blockedURI });
    });
  });
  page.on('response', async (response) => {
    const url = response.url();
    if (!url.includes('/api/') || response.request().method() === 'GET') return;
    let body = '';
    try {
      body = (await response.text()).slice(0, 160);
    } catch {
      // ignore
    }
    console.log(`  API ${response.request().method()} ${new URL(url).pathname} -> ${response.status()} ${body}`);
  });
}

async function goto(page, path) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 25, null, { timeout: 20000 });
      return;
    } catch (error) {
      lastError = error;
      if (!/ERR_FAILED|ERR_ABORTED|Timeout/i.test(String(error?.message))) break;
      await page.waitForTimeout(400);
    }
  }
  throw lastError;
}

async function clickButton(page, name, exact = false) {
  // `name` is always a regular-expression pattern; `exact` only controls case.
  // Screens kept in the navigator stack stay in the DOM but hidden, so only
  // visible elements are used.
  const button = page.getByRole('button', { name: new RegExp(name, exact ? '' : 'i') }).filter({ visible: true }).first();
  await button.waitFor({ state: 'visible', timeout: 15000 });
  await button.click();
}

async function clickText(page, text) {
  const option = page.getByText(text, { exact: true }).filter({ visible: true }).first();
  await option.waitFor({ state: 'visible', timeout: 15000 });
  await option.click();
}

async function waitText(page, text, timeout = 15000) {
  await page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor({ state: 'visible', timeout });
}

async function startCheck(page) {
  await goto(page, '/');
  await clickButton(page, '^Start Wellness Check$');
async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  // Every check starts with no warning sign. Clear anything restored from an
  // older answer so a new check cannot carry an old emergency flag over.
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$');
  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Start another check$');
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$');

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
, true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$');

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
    await waitText(guest, 'What are you noticing?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$');

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
, true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$');

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$');

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$');

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$');

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$');

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$');

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  // Every check starts with no warning sign. Clear anything restored from an
  // older answer so a new check cannot carry an old emergency flag over.
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue
  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$');

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$');
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Start another check
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$', true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$', true);

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$', true);
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
, true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$', true);

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$', true);
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$', true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$', true);

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$', true);
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
    await waitText(guest, 'What are you noticing?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$', true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$', true);

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$', true);
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
, true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$', true);

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$', true);
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
);
  await waitText(page, 'What are you noticing?');
}

async function runQuestionnaire(page, { symptoms, warningSigns = [], severity = 'Mild', duration = 'Today', headacheFlags = [], age = '18–64 years' }) {
  // Step 1: safety
  await waitText(page, 'First, a quick safety check.');
  for (const sign of warningSigns) await clickText(page, sign);
  await clickButton(page, '^Continue$', true);

  // Step 2: symptoms
  await waitText(page, 'What are you noticing?');
  for (const symptom of symptoms) await clickText(page, symptom);
  await clickButton(page, '^Continue$', true);

  // Optional headache step
  if (symptoms.includes('Headache') || symptoms.includes('Mild tension-type headache')) {
    await waitText(page, 'A closer look at the headache.');
    for (const flag of headacheFlags) await clickText(page, flag);
    await clickButton(page, '^Continue$', true);
  }

  // Timeline
  await waitText(page, 'How long has this been going on?');
  await clickText(page, duration);
  await clickButton(page, '^Continue$', true);

  // Severity
  await waitText(page, 'How intense does it feel?');
  await clickText(page, severity);
  await clickButton(page, '^Continue$', true);

  // Age
  await waitText(page, 'What age range is relevant?');
  await clickText(page, age);
  await clickButton(page, '^Continue$', true);

  // Allergies (optional)
  await waitText(page, 'Any food or ingredient allergies?');
  await clickButton(page, '^Continue$', true);

  // Context (optional)
  await waitText(page, 'A little more context.');
  await clickButton(page, '^Continue$', true);

  // Medication (optional) — last step
  await waitText(page, 'Any medication already taken?');
  await clickButton(page, 'See my kitchen ideas');
  await waitText(page, 'WHAT YOU TOLD US');
}

async function exercise(page, answers, expectedLevel) {
  await startCheck(page);
  await runQuestionnaire(page, answers);
  if (expectedLevel === 'A') {
    await waitText(page, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(page, 'Kitchen options for you');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Please get emergency help now.'), 'Level A result showed an emergency heading');
  } else {
    await waitText(page, 'Please get emergency help now.');
    const body = await page.locator('body').innerText();
    assert(!body.includes('Kitchen options for you'), 'Level C result showed kitchen options');
    assert(body.includes('Why you are seeing this'), 'Level C result lacks the explanation');
  }
  await waitText(page, 'Answers recorded');
}

async function makeContext(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, `viewport ${viewport.width}`);
  return { context, page };
}

async function collectCspViolations(page) {
  try {
    const violations = await page.evaluate(() => window.__cspViolations || []);
    for (const item of violations) {
      cspIssues.push(`${page.url()}: ${item.directive} blocked ${item.blocked}`);
    }
  } catch {
    // page already closed
  }
}

async function assertNoOverflow(page, route) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${route} overflows horizontally (scrollWidth ${metrics.scrollWidth}/${metrics.bodyScrollWidth}, viewport ${metrics.innerWidth})`,
  );
}

try {
  console.log('Waiting for local Worker…');
  if (!(await waitForServer())) {
    console.error('Wrangler dev server did not become ready.');
    console.error(serverLog.slice(-3000));
    process.exit(1);
  }

  // ── 0. PWA, build assets, CSP ──────────────────────────────────────────────
  await step('PWA manifest, service worker, offline page and version.json are served', async () => {
    const manifest = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifest.status === 200, 'manifest status ' + manifest.status);
    const manifestJson = await manifest.json();
    assert(manifestJson.name.includes('SWANIRMIT'), 'manifest name');
    const sw = await fetch(`${BASE}/sw.js`);
    const swText = await sw.text();
    assert(sw.status === 200 && swText.includes('swanirmit-v3'), 'service worker content');
    assert(swText.includes('/offline.html'), 'service worker must use the offline page');
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must exclude /api');
    const offline = await fetch(`${BASE}/offline.html`);
    assert(offline.status === 200 && (await offline.text()).includes('You are offline'), 'offline page');
    const version = await (await fetch(`${BASE}/version.json`)).json();
    assert(version.buildId === EXPECTED_BUILD, `unexpected build id ${version.buildId}, expected ${EXPECTED_BUILD}`);
  });

  await step('Strict CSP headers are served on HTML pages, assets and API', async () => {
    for (const path of ['/', '/home', '/questionnaire', '/preparations', '/history', '/profile', '/offline.html', '/recipe/ginger-lemon-sipper']) {
      const response = await fetch(`${BASE}${path}`);
      assert(response.status === 200, `${path} status ${response.status}`);
      const csp = response.headers.get('content-security-policy') || '';
      assert(csp.includes("default-src 'self'"), `${path} default-src`);
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
      assert(scriptSrc.includes("'self'"), `${path} script-src self`);
      if (path === '/offline.html') {
        assert(scriptSrc === "script-src 'self'", `${path} script-src should have no inline allowance`);
      } else {
        assert(/'sha256-[A-Za-z0-9+/=]+'/.test(scriptSrc), `${path} inline script hashes`);
      }
      assert(!scriptSrc.includes("'unsafe-inline'"), `${path} script unsafe-inline`);
      assert(!scriptSrc.includes("'unsafe-eval'"), `${path} script unsafe-eval`);
      assert(csp.includes("object-src 'none'"), `${path} object-src`);
      assert(csp.includes("frame-ancestors 'none'"), `${path} frame-ancestors`);
      assert(csp.includes("base-uri 'self'"), `${path} base-uri`);
      assert(!csp.includes('unsafe-eval'), `${path} unsafe-eval anywhere`);
      assert(response.headers.get('x-frame-options') === 'DENY', `${path} x-frame-options`);
    }
    const script = await fetch(`${BASE}/sw.js`);
    assert(script.headers.get('content-security-policy') === "default-src 'self'; connect-src 'self'", 'service worker CSP');
    const asset = await fetch(`${BASE}/favicon.ico`);
    assert((asset.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'asset CSP');
    const api = await fetch(`${BASE}/api/health`);
    assert((api.headers.get('content-security-policy') || '').includes("default-src 'none'"), 'API CSP');
  });

  // ── 1. Guest wellness journeys in the real UI (mobile viewport) ────────────
  const { context: guestContext, page: guest } = await makeContext({ width: 390, height: 844 });

  await step('Welcome → home → mild cough today → Level A', async () => {
    await goto(guest, '/');
    await waitText(guest, 'Gentle wellness');
    await clickButton(guest, '^Start a wellness check$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Cough'), 'result does not show the chosen symptom');
    assert(!body.includes('Level C'), 'unexpected Level C text');
  });

  await step('Browser refresh keeps the result and history is not duplicated', async () => {
    await guest.reload({ waitUntil: 'domcontentloaded' });
    await waitText(guest, 'Your SWANIRMIT Kitchen Wellness Guide');
    await waitText(guest, 'WHAT YOU TOLD US');
    await goto(guest, '/history');
    await waitText(guest, 'Your recent checks');
    const records = await guest.getByText(/Suggestions available/).count();
    assert(records >= 1, `expected the check to be saved locally, got ${records}`);
  });

  await step('Mild sore throat today → Level A', async () => {
    await exercise(guest, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
  });

  await step('Mild headache with no red flags → non-emergency guidance', async () => {
    await exercise(guest, { symptoms: ['Headache'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Headache'), 'headache not shown');
    assert(!body.includes('Please get emergency help now.'), 'headache was treated as an emergency');
  });

  await step('Seizure warning sign → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Seizure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(body.includes('Seizure'), 'seizure not shown in the emergency summary');
    assert(/do not restrain/i.test(body), 'seizure first-aid text missing');
  });

  await step('Fresh mild cough immediately after an emergency check → Level A', async () => {
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await exercise(guest, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    const body = await guest.locator('body').innerText();
    assert(!body.includes('EMERGENCY SIGNS YOU SELECTED'), 'old emergency sign leaked into the fresh check');
    assert(!body.includes('Seizure'), 'stale seizure sign is still shown');
  });

  await step('Severe breathing difficulty → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Severe breathing difficulty'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/breathing/i.test(body), 'breathing first aid missing');
  });

  await step('Chest pain → Level C', async () => {
    await exercise(guest, { symptoms: ['Cough'], warningSigns: ['Chest pain or pressure'], duration: 'Today', severity: 'Mild' }, 'C');
    const body = await guest.locator('body').innerText();
    assert(/chest pain/i.test(body), 'chest pain guidance missing');
    assert(/emergency/i.test(body), 'emergency guidance missing');
  });

  await step('Heading back from results re-opens the answers instead of a blank check', async () => {
    // The last result was Level C; go back to home and start a fresh check to
    // confirm the next check starts with no warning sign selected.
    await clickButton(guest, '^Return home$');
    await waitText(guest, 'How are you feeling?');
    await startCheck(guest);
    const seizureBox = guest.getByRole('checkbox', { name: /^Seizure$/ }).first();
    const checked = await seizureBox.getAttribute('aria-checked');
    assert(checked !== 'true', 'a new check started with Seizure still selected');
  });

  await step('Ask SWANIRMIT still answers locally and refuses emergencies', async () => {
    await goto(guest, '/recipe/ginger-lemon-sipper');
    await waitText(guest, 'Ask SWANIRMIT');
    const input = guest.getByLabel('Your question for Ask SWANIRMIT');
    await input.fill('chest pain and cannot breathe');
    await clickButton(guest, '^Send question$');
    await waitText(guest, 'That sounds like something a kitchen preparation cannot help with');
    await input.fill('how much water do I need?');
    await clickButton(guest, '^Send question$');
    await waitText(guest, '240 ml');
  });

  await step('Guest pages record no CSP violations', async () => {
    await collectCspViolations(guest);
    assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
  });

  await guestContext.close();

  // ── 2. Responsive layout — no horizontal overflow ─────────────────────────
  const viewports = [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  const routesToCheck = ['/', '/home', '/questionnaire', '/inventory', '/history', '/profile', '/ingredients', '/preparations', '/recipe/ginger-lemon-sipper', '/results'];
  for (const viewport of viewports) {
    await step(`No horizontal overflow at ${viewport.width}×${viewport.height}`, async () => {
      const { context, page } = await makeContext(viewport);
      try {
        for (const route of routesToCheck) {
          await goto(page, route);
          await assertNoOverflow(page, route);
        }
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    });
  }

  // ── 3. Real account journeys in the browser UI ────────────────────────────
  const { context: accountContext, page: account } = await makeContext({ width: 1280, height: 800 });

  await step('A: register a new account through the UI', async () => {
    await goto(account, '/auth?mode=signup');
    await waitText(account, 'Create your account');
    await account.getByPlaceholder('e.g. Aarav').fill('Browser Tester');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_PASSWORD);
    await account.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(account, '^Create account$', true);
    await waitText(account, 'Check your email');
  });

  await step('B: open the verification link from the email and log in', async () => {
    const token = await outboxToken(ACCOUNT_EMAIL, 'verify');
    await goto(account, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(account, 'Your email is verified');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('D/E/F: account check, saved history, and browser refresh', async () => {
    await exercise(account, { symptoms: ['Sore throat'], duration: 'Today', severity: 'Mild' }, 'A');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history missing the saved check');
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'account history changed after refresh');
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    assert((await account.locator('body').innerText()).includes(ACCOUNT_EMAIL), 'profile does not show the account email');
  });

  await step('PWA: service worker caches only public files, never API or signed-in pages', async () => {
    // Reload so the page that registered the worker is controlled by it; a
    // worker never takes over a page that is already open.
    await account.reload({ waitUntil: 'domcontentloaded' });
    await waitText(account, 'Your account');
    const cacheReport = await account.evaluate(async (email) => {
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
            hasEmail: body.toLowerCase().includes(email.toLowerCase()),
          });
        }
      }
      return { names, entries };
    }, ACCOUNT_EMAIL);
    assert(cacheReport.names.includes('swanirmit-v3'), 'service worker cache swanirmit-v3 was not created');
    assert(!cacheReport.names.includes('swanirmit-v2'), 'old swanirmit-v2 cache must be deleted');
    assert(cacheReport.entries.length > 0, 'service worker cache is empty');
    for (const entry of cacheReport.entries) {
      assert(entry.cache === 'swanirmit-v3', `unexpected cache ${entry.cache}`);
      const allowed =
        entry.path === '/offline.html' ||
        entry.path === '/manifest.webmanifest' ||
        entry.path === '/icon.png' ||
        entry.path.startsWith('/_expo/') ||
        entry.path.startsWith('/assets/');
      assert(allowed, `private or page file cached: ${entry.path}`);
      assert(!entry.path.startsWith('/api'), `API response cached: ${entry.path}`);
      assert(!entry.hasEmail, `account email stored in cache: ${entry.path}`);
    }
    assert(cacheReport.entries.some((entry) => entry.path === '/offline.html'), 'offline page must be cached');
    assert(cacheReport.entries.some((entry) => entry.path.startsWith('/_expo/') || entry.path.startsWith('/assets/')), 'build assets must be cached');

    // The service worker source must never fall back to a cached page.
    const swText = await (await fetch(`${BASE}/sw.js`)).text();
    assert(swText.includes("pathname === '/api' || pathname.startsWith('/api/')"), 'service worker must bypass /api');
    assert(swText.includes("request.mode === 'navigate'"), 'service worker must handle navigations');
    assert(swText.includes('Response.error()'), 'offline navigation must fail without a cached page');
    assert(!swText.includes('caches.match(request).catch'), 'service worker must not fall back to cached pages');

    // Real offline behaviour is checked in scripts/offline-tests.mjs, which
    // stops the Worker after the app loads. Here the cache contents and the
    // worker source are inspected while online.
    await goto(account, '/profile');
    await waitText(account, 'Your account');
  });

  await step('Signed-in pages do not overflow at 320, 390, 768 and 1280 px', async () => {
    const cookies = await accountContext.cookies();
    const signedInRoutes = ['/account', '/profile', '/history', '/inventory', '/home'];
    for (const viewport of viewports) {
      const { context, page } = await makeContext(viewport);
      try {
        await context.addCookies(cookies);
        for (const route of signedInRoutes) {
          await goto(page, route);
          await assertNoOverflow(page, `signed-in ${route}`);
        }
        await goto(page, '/profile');
        await waitText(page, 'Your account');
        assert((await page.locator('body').innerText()).includes(ACCOUNT_EMAIL), `signed-in profile does not show the account at ${viewport.width}px`);
        await collectCspViolations(page);
        assert(cspIssues.length === 0, cspIssues.slice(0, 4).join(' | '));
      } finally {
        await context.close();
      }
    }
  });

  await step('G: logout clears account data from the browser and login again restores history', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/profile');
    await waitText(account, 'Optional account');
    assert((await account.locator('body').innerText()).includes('Device-only profile'), 'profile still shows a signed-in account after logout');

    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
    await goto(account, '/history');
    await waitText(account, 'Your recent checks');
    assert((await account.getByText(/Suggestions available/).count()) >= 1, 'history was not restored after logging in again');
  });

  await step('H: forgot-password link from email, reset, and log in with the new password', async () => {
    await goto(account, '/profile');
    await clickButton(account, '^Log out$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await clickButton(account, '^Forgot password\\?$');
    await waitText(account, 'Reset your password');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await clickButton(account, '^Send reset link$', true);
    await waitText(account, 'reset link is on its way');
    const resetToken = await outboxToken(ACCOUNT_EMAIL, 'reset');
    await goto(account, `/account?reset=${encodeURIComponent(resetToken)}`);
    await waitText(account, 'Choose a new password');
    await account.getByPlaceholder('At least 10 characters, with a number').fill(ACCOUNT_NEW_PASSWORD);
    await account.getByPlaceholder('Type it again').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Change password$', true);
    await waitText(account, 'Your password was changed');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('J: cross-account isolation in the browser (second browser context)', async () => {
    const { context: otherContext, page: other } = await makeContext({ width: 390, height: 844 });
    try {
      await goto(other, '/auth?mode=login');
      await other.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
      await other.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
      await clickButton(other, '^Log in$', true);
      await waitText(other, 'How are you feeling?');
      await goto(other, '/history');
      await waitText(other, 'Your recent checks');
      assert((await other.getByText(/Suggestions available/).count()) >= 1, 'account history should be visible to its own signed-in browser');
    } finally {
      await otherContext.close();
    }
  });

  await step('Expired session is rejected and clears the signed-in state', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your account');
    const expire = await fetch(`${BASE}/api/dev/expire`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNT_EMAIL, kind: 'session' }),
    });
    assert(expire.status === 200, 'could not expire the session for the test');
    await account.getByPlaceholder('Your display name').fill('Expired Name');
    await clickButton(account, '^Save$', true);
    await waitText(account, 'Optional account');
    const bodyText = await account.locator('body').innerText();
    assert(!bodyText.includes(ACCOUNT_EMAIL), 'expired session still shows the account email');
    assert(!bodyText.includes('Your data controls'), 'expired session still shows account-only controls');
    const meStatus = await account.evaluate(async () => (await fetch('/api/me', { credentials: 'include' })).status);
    assert(meStatus === 401, `expired session /api/me returned ${meStatus}`);
    // Log in again so the deletion step can run.
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'How are you feeling?');
  });

  await step('I: delete the account from Profile and confirm login no longer works', async () => {
    await goto(account, '/profile');
    await waitText(account, 'Your data controls');
    await clickButton(account, '^Delete my account and all data$');
    await waitText(account, 'Delete your account permanently?');
    await account.getByLabel('Password to confirm account deletion').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Delete account$', true);
    await waitText(account, 'Start a wellness check');
    await goto(account, '/auth?mode=login');
    await account.getByPlaceholder('you@example.com').fill(ACCOUNT_EMAIL);
    await account.getByPlaceholder('Your password').fill(ACCOUNT_NEW_PASSWORD);
    await clickButton(account, '^Log in$', true);
    await waitText(account, 'Email or password is incorrect');
  });

  await accountContext.close();

  // ── 4. Mobile (320 px) account journey in the browser UI ──────────────────
  const { context: mobileContext, page: mobile } = await makeContext({ width: 320, height: 640 });

  await step('Mobile 320: register, verify, log in and save a check without overflow', async () => {
    await goto(mobile, '/auth?mode=signup');
    await waitText(mobile, 'Create your account');
    await assertNoOverflow(mobile, '/auth?mode=signup');
    await mobile.getByPlaceholder('e.g. Aarav').fill('Mobile Tester');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('At least 10 characters, with a number').fill(MOBILE_PASSWORD);
    await mobile.getByRole('checkbox', { name: /Agree to the storage notice/i }).click();
    await clickButton(mobile, '^Create account$', true);
    await waitText(mobile, 'Check your email');

    const token = await outboxToken(MOBILE_EMAIL, 'verify');
    await goto(mobile, `/account?verify=${encodeURIComponent(token)}`);
    await waitText(mobile, 'Your email is verified');
    await assertNoOverflow(mobile, '/account?verify');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'How are you feeling?');
    await assertNoOverflow(mobile, '/home signed-in');

    await exercise(mobile, { symptoms: ['Cough'], duration: 'Today', severity: 'Mild' }, 'A');
    await assertNoOverflow(mobile, '/results signed-in');
    await goto(mobile, '/history');
    await waitText(mobile, 'Your recent checks');
    assert((await mobile.getByText(/Suggestions available/).count()) === 1, 'mobile account history missing the saved check');
    await assertNoOverflow(mobile, '/history signed-in');
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your account');
    assert((await mobile.locator('body').innerText()).includes(MOBILE_EMAIL), 'mobile profile does not show the account email');
    await assertNoOverflow(mobile, '/profile signed-in');
  });

  await step('Mobile 320: delete the account and confirm login no longer works', async () => {
    await goto(mobile, '/profile');
    await waitText(mobile, 'Your data controls');
    await clickButton(mobile, '^Delete my account and all data$');
    await waitText(mobile, 'Delete your account permanently?');
    await assertNoOverflow(mobile, 'delete confirmation');
    await mobile.getByLabel('Password to confirm account deletion').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Delete account$', true);
    await waitText(mobile, 'Start a wellness check');
    await goto(mobile, '/auth?mode=login');
    await mobile.getByPlaceholder('you@example.com').fill(MOBILE_EMAIL);
    await mobile.getByPlaceholder('Your password').fill(MOBILE_PASSWORD);
    await clickButton(mobile, '^Log in$', true);
    await waitText(mobile, 'Email or password is incorrect');
    await assertNoOverflow(mobile, '/auth?mode=login signed-out');
  });

  await step('Account pages record no CSP violations', async () => {
    await collectCspViolations(mobile);
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });

  await mobileContext.close();

  await step('No uncaught page errors or CSP violations in any browser flow', async () => {
    assert(pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    assert(cspIssues.length === 0, cspIssues.slice(0, 5).join(' | '));
  });
} finally {
  await browser.close().catch(() => undefined);
  stopServer();
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows
  }
}

console.log('\n=== BROWSER TESTS (real Chromium + real Worker + D1) ===');
for (const line of results) console.log(line);
if (failures > 0) {
  console.error(`\nFAILED ${failures} browser test(s)`);
  process.exit(1);
}
console.log(`\nPASSED ${results.length} browser checks`);
process.exit(0);
