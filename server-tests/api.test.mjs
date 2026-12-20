/**
 * SWANIRMIT account API tests — run against the real Worker in local Wrangler
 * with a real local D1 database. Email delivery uses the local dev outbox.
 *
 * Run through: node server-tests/run-api-tests.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.API_BASE || 'http://127.0.0.1:8787';
const RUN_IP = `10.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
const stamp = `${Date.now()}.${Math.floor(Math.random() * 10000)}`;
const EMAIL_A = `swanirmit.test.${stamp}.a@example.com`;
const EMAIL_B = `swanirmit.test.${stamp}.b@example.com`;
const PASSWORD_A = 'KitchenTea2026';
const NEW_PASSWORD_A = 'NewKitchenTea2026';
const PASSWORD_B = 'OtherKitchen2026';

const state = {
  cookieA: '',
  cookieB: '',
  historyIdA: '',
  draftA: `draft-${stamp}`,
  verifyTokenA: '',
  verifyTokenB: '',
  resetTokenA: '',
};

async function api(path, { method = 'GET', body, cookie, ip = RUN_IP, headers = {}, rawBody, contentType } = {}) {
  const requestHeaders = { 'CF-Connecting-IP': ip, ...headers };
  if (cookie) requestHeaders.Cookie = cookie;
  let payload;
  if (rawBody !== undefined) {
    payload = rawBody;
    if (contentType) requestHeaders['Content-Type'] = contentType;
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    requestHeaders['Content-Type'] = contentType ?? 'application/json';
  }
  const response = await fetch(`${BASE}${path}`, { method, headers: requestHeaders, body: payload });
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  return { status: response.status, headers: response.headers, setCookies: response.headers.getSetCookie?.() ?? [], data };
}

function cookieFrom(response) {
  const raw = response.setCookies.find((value) => value.startsWith('swanirmit_session='));
  if (!raw) return '';
  return raw.split(';')[0];
}

async function outboxLatest(email) {
  const response = await api(`/api/dev/outbox?to=${encodeURIComponent(email)}`);
  assert.equal(response.status, 200);
  return response.data.emails[0];
}

function tokenFromEmail(email, kind) {
  const match = email.text.match(new RegExp(`[?&]${kind}=([A-Za-z0-9_-]+)`));
  assert.ok(match, `no ${kind} token in email: ${email.text}`);
  return match[1];
}

test('health endpoint and security headers', async () => {
  const response = await api('/api/health');
  assert.equal(response.status, 200);
  assert.equal(response.data.ok, true);
  assert.equal(response.data.service, 'swanirmit-api');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('registration rejects invalid input without creating an account', async () => {
  const badEmail = await api('/api/auth/register', { method: 'POST', body: { email: 'not-an-email', password: PASSWORD_A, consent: true } });
  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.data.error, 'invalid_email');

  const weak = await api('/api/auth/register', { method: 'POST', body: { email: EMAIL_A, password: 'short', consent: true } });
  assert.equal(weak.status, 400);
  assert.equal(weak.data.error, 'weak_password');

  const noConsent = await api('/api/auth/register', { method: 'POST', body: { email: EMAIL_A, password: PASSWORD_A, consent: false } });
  assert.equal(noConsent.status, 400);
  assert.equal(noConsent.data.error, 'consent_required');

  const notJson = await api('/api/auth/register', { method: 'POST', rawBody: 'email=a', contentType: 'application/x-www-form-urlencoded' });
  assert.equal(notJson.status, 400);

  const tooBig = await api('/api/auth/register', { method: 'POST', body: { email: EMAIL_A, password: 'x'.repeat(20000), consent: true } });
  assert.equal(tooBig.status, 400);
});

test('A: register, verify email, login (real cookie session)', async () => {
  const register = await api('/api/auth/register', {
    method: 'POST',
    body: { email: EMAIL_A, password: PASSWORD_A, displayName: 'Test A', consent: true, inventory: ['ginger', 'lemon'] },
  });
  assert.equal(register.status, 201, JSON.stringify(register.data));
  assert.equal(register.data.ok, true);

  const mail = await outboxLatest(EMAIL_A);
  assert.match(mail.subject, /Verify/i);
  state.verifyTokenA = tokenFromEmail(mail, 'verify');

  const beforeVerify = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_A, password: PASSWORD_A } });
  assert.equal(beforeVerify.status, 403);
  assert.equal(beforeVerify.data.error, 'email_not_verified');

  const wrongToken = await api('/api/auth/verify-email', { method: 'POST', body: { token: 'not-a-real-token' } });
  assert.equal(wrongToken.status, 400);

  const verify = await api('/api/auth/verify-email', { method: 'POST', body: { token: state.verifyTokenA } });
  assert.equal(verify.status, 200, JSON.stringify(verify.data));

  const reuse = await api('/api/auth/verify-email', { method: 'POST', body: { token: state.verifyTokenA } });
  assert.equal(reuse.status, 400, 'verification token must be single use');

  const wrongPassword = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_A, password: 'WrongPassword123' } });
  assert.equal(wrongPassword.status, 401);

  const login = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_A, password: PASSWORD_A } });
  assert.equal(login.status, 200, JSON.stringify(login.data));
  const rawCookie = login.setCookies.find((value) => value.startsWith('swanirmit_session='));
  assert.ok(rawCookie, 'session cookie must be set');
  assert.match(rawCookie, /HttpOnly/i);
  assert.match(rawCookie, /SameSite=Lax/i);
  assert.equal(login.data.user.email, EMAIL_A);
  assert.equal(login.data.user.emailVerified, true);
  assert.equal(login.data.user.displayName, 'Test A');
  assert.deepEqual(login.data.inventory, ['ginger', 'lemon']);
  assert.equal(JSON.stringify(login.data).includes('password'), false, 'response must never include password data');
  state.cookieA = cookieFrom(login);

  const me = await api('/api/me', { cookie: state.cookieA });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, EMAIL_A);
});

test('signed-out and tampered sessions are rejected', async () => {
  const anon = await api('/api/me');
  assert.equal(anon.status, 401);
  const tampered = await api('/api/me', { cookie: 'swanirmit_session=forged-token' });
  assert.equal(tampered.status, 401);
  const anonWrite = await api('/api/me/inventory', { method: 'PUT', body: { inventory: ['honey'] } });
  assert.equal(anonWrite.status, 401);
});

test('E/F/G: profile, inventory, history persistence and export', async () => {
  const profile = await api('/api/me/profile', { method: 'PUT', cookie: state.cookieA, body: { displayName: 'Updated A' } });
  assert.equal(profile.status, 200);
  assert.equal(profile.data.displayName, 'Updated A');

  const inventory = await api('/api/me/inventory', { method: 'PUT', cookie: state.cookieA, body: { inventory: ['ginger', 'Honey ', 'ginger', 'tulsi'] } });
  assert.equal(inventory.status, 200);
  assert.deepEqual(inventory.data.inventory, ['ginger', 'Honey', 'tulsi']);

  const badHistory = await api('/api/me/history', { method: 'POST', cookie: state.cookieA, body: { symptoms: [], suggestions: [], status: 'urgent_care' } });
  assert.equal(badHistory.status, 400);

  const create = await api('/api/me/history', {
    method: 'POST',
    cookie: state.cookieA,
    body: {
      symptoms: ['Cough'],
      suggestions: ['Ginger tea'],
      urgent: false,
      status: 'suggestions_available',
      draftSavedAt: state.draftA,
    },
  });
  assert.equal(create.status, 201, JSON.stringify(create.data));
  state.historyIdA = create.data.record.id;
  assert.equal(create.data.record.symptoms[0], 'Cough');
  assert.ok(create.data.record.createdAt);

  const duplicate = await api('/api/me/history', {
    method: 'POST',
    cookie: state.cookieA,
    body: {
      symptoms: ['Cough'],
      suggestions: ['Ginger tea'],
      urgent: false,
      status: 'suggestions_available',
      draftSavedAt: state.draftA,
    },
  });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.data.record.id, state.historyIdA, 'same answered draft must not create a duplicate record');

  const urgent = await api('/api/me/history', {
    method: 'POST',
    cookie: state.cookieA,
    body: {
      symptoms: ['Cough'],
      suggestions: [],
      urgent: true,
      status: 'urgent_care',
      withholdReason: 'You selected: Seizure.',
      draftSavedAt: `${state.draftA}-urgent`,
    },
  });
  assert.equal(urgent.status, 201);
  assert.equal(urgent.data.record.urgent, true);

  const list = await api('/api/me/history', { cookie: state.cookieA });
  assert.equal(list.status, 200);
  assert.equal(list.data.history.length, 2);

  const exported = await api('/api/me/export', { cookie: state.cookieA });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get('content-disposition') || '', /attachment/);
  assert.equal(exported.data.account.email, EMAIL_A);
  assert.equal(exported.data.account.displayName, 'Updated A');
  assert.deepEqual(exported.data.inventory, ['ginger', 'Honey', 'tulsi']);
  assert.equal(exported.data.history.length, 2);
  assert.ok(exported.data.account.storageConsentAt);
});

test('J: account B cannot read, change or delete account A data', async () => {
  const registerB = await api('/api/auth/register', {
    method: 'POST',
    body: { email: EMAIL_B, password: PASSWORD_B, displayName: 'Test B', consent: true, inventory: ['tulsi'] },
  });
  assert.equal(registerB.status, 201, JSON.stringify(registerB.data));
  const mailB = await outboxLatest(EMAIL_B);
  state.verifyTokenB = tokenFromEmail(mailB, 'verify');
  const verifyB = await api('/api/auth/verify-email', { method: 'POST', body: { token: state.verifyTokenB } });
  assert.equal(verifyB.status, 200);
  const loginB = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_B, password: PASSWORD_B } });
  assert.equal(loginB.status, 200);
  state.cookieB = cookieFrom(loginB);

  const meB = await api('/api/me', { cookie: state.cookieB });
  assert.equal(meB.status, 200);
  assert.equal(meB.data.user.email, EMAIL_B);
  assert.deepEqual(meB.data.inventory, ['tulsi']);
  assert.equal(meB.data.history.length, 0, 'B must not see A history');

  const listB = await api('/api/me/history', { cookie: state.cookieB });
  assert.equal(listB.data.history.length, 0);

  // B tries to delete A's record by ID.
  const deleteA = await api(`/api/me/history/${state.historyIdA}`, { method: 'DELETE', cookie: state.cookieB });
  assert.equal(deleteA.status, 404, 'cross-account delete must fail');

  // B tries to pass A's user id in the body (must be ignored).
  const spoof = await api('/api/me/profile', {
    method: 'PUT',
    cookie: state.cookieB,
    body: { displayName: 'B only', userId: 'ignored-user-id' },
  });
  assert.equal(spoof.status, 200);

  const exportB = await api('/api/me/export', { cookie: state.cookieB });
  assert.equal(exportB.data.account.email, EMAIL_B);
  assert.equal(exportB.data.history.length, 0);
  assert.equal(JSON.stringify(exportB.data).includes(EMAIL_A), false);

  // A's data is untouched.
  const meA = await api('/api/me', { cookie: state.cookieA });
  assert.equal(meA.data.history.length, 2);
  assert.equal(meA.data.user.displayName, 'Updated A');
  assert.deepEqual(meA.data.inventory, ['ginger', 'Honey', 'tulsi']);
});

test('CSRF: cross-origin writes are rejected', async () => {
  const evil = await api('/api/me/profile', {
    method: 'PUT',
    cookie: state.cookieA,
    headers: { Origin: 'https://evil.example' },
    body: { displayName: 'Hacked' },
  });
  assert.equal(evil.status, 403);
  assert.equal(evil.data.error, 'forbidden_origin');

  const crossSite = await api('/api/me/inventory', {
    method: 'PUT',
    cookie: state.cookieA,
    headers: { 'Sec-Fetch-Site': 'cross-site' },
    body: { inventory: ['honey'] },
  });
  assert.equal(crossSite.status, 403);
});

test('H: forgot password and reset password', async () => {
  const forgot = await api('/api/auth/forgot-password', { method: 'POST', body: { email: EMAIL_A } });
  assert.equal(forgot.status, 202);
  const mail = await outboxLatest(EMAIL_A);
  assert.match(mail.subject, /Reset/i);
  state.resetTokenA = tokenFromEmail(mail, 'reset');

  const weak = await api('/api/auth/reset-password', { method: 'POST', body: { token: state.resetTokenA, password: 'short' } });
  assert.equal(weak.status, 400);

  const reset = await api('/api/auth/reset-password', { method: 'POST', body: { token: state.resetTokenA, password: NEW_PASSWORD_A } });
  assert.equal(reset.status, 200, JSON.stringify(reset.data));

  const reuse = await api('/api/auth/reset-password', { method: 'POST', body: { token: state.resetTokenA, password: 'AnotherPassword2026' } });
  assert.equal(reuse.status, 400, 'reset token must be single use');

  const oldSession = await api('/api/me', { cookie: state.cookieA });
  assert.equal(oldSession.status, 401, 'all old sessions must be signed out after reset');

  const oldPassword = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_A, password: PASSWORD_A } });
  assert.equal(oldPassword.status, 401);

  const newLogin = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_A, password: NEW_PASSWORD_A } });
  assert.equal(newLogin.status, 200);
  state.cookieA = cookieFrom(newLogin);

  // Unknown email still returns the same generic response.
  const unknown = await api('/api/auth/forgot-password', { method: 'POST', body: { email: `nobody.${stamp}@example.com` } });
  assert.equal(unknown.status, 202);
});

test('F: logout invalidates the session', async () => {
  const logout = await api('/api/auth/logout', { method: 'POST', cookie: state.cookieB, body: {} });
  assert.equal(logout.status, 200);
  assert.ok(logout.setCookies.some((value) => /swanirmit_session=;/.test(value) || /Max-Age=0/.test(value)));
  const after = await api('/api/me', { cookie: state.cookieB });
  assert.equal(after.status, 401);
  // Log in again works.
  const again = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_B, password: PASSWORD_B } });
  assert.equal(again.status, 200);
  state.cookieB = cookieFrom(again);
});

test('I: account deletion requires the password and removes all data', async () => {
  const wrong = await api('/api/account/delete', { method: 'POST', cookie: state.cookieA, body: { password: 'WrongPassword123' } });
  assert.equal(wrong.status, 403);

  const deleted = await api('/api/account/delete', { method: 'POST', cookie: state.cookieA, body: { password: NEW_PASSWORD_A } });
  assert.equal(deleted.status, 200);

  const meAfter = await api('/api/me', { cookie: state.cookieA });
  assert.equal(meAfter.status, 401);

  const loginAfter = await api('/api/auth/login', { method: 'POST', body: { email: EMAIL_A, password: NEW_PASSWORD_A } });
  assert.equal(loginAfter.status, 401, 'deleted account cannot log in');

  // B's account is still intact.
  const meB = await api('/api/me', { cookie: state.cookieB });
  assert.equal(meB.status, 200);
  assert.equal(meB.data.user.email, EMAIL_B);

  // A fresh account with the same email can register again — the old one is gone.
  const reregister = await api('/api/auth/register', {
    method: 'POST',
    body: { email: EMAIL_A, password: PASSWORD_A, consent: true },
  });
  assert.equal(reregister.status, 201, JSON.stringify(reregister.data));
});

test('rate limiting and unknown routes', async () => {
  const limitedIp = '198.51.100.77';
  let limited = false;
  for (let i = 0; i < 11; i += 1) {
    const response = await api('/api/auth/register', {
      method: 'POST',
      ip: limitedIp,
      body: { email: 'bad', password: 'x', consent: false },
    });
    if (response.status === 429) {
      limited = true;
      assert.equal(response.data.error, 'rate_limited');
      break;
    }
  }
  assert.equal(limited, true, 'register must be rate limited');

  const unknown = await api('/api/does-not-exist');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.data.error, 'not_found');

  // Registration on a server without an email provider configured must say so.
  const health = await api('/api/health');
  assert.equal(health.status, 200);
});

// ── Hardening pass: CSP, session rotation, cleanup, isolation ────────────────

test('CSP and security headers are present on pages, assets and API', async () => {
  const routes = [
    '/', '/account', '/auth', '/home', '/questionnaire', '/results', '/inventory', '/history',
    '/profile', '/ingredients', '/ingredient/ginger', '/recipe/ginger-lemon-sipper', '/demo',
    '/offline.html', '/unknown-route',
  ];
  for (const path of routes) {
    // Manual redirect mode: every route must answer directly with 200, never
    // with a 307 redirect (a cached redirect breaks offline page navigation).
    const response = await fetch(`${BASE}${path}`, { redirect: 'manual' });
    assert.equal(response.status, 200, `${path} status`);
    const csp = response.headers.get('content-security-policy') || '';
    assert.match(csp, /default-src 'self'/, `${path} default-src`);
    const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src ')) || '';
    assert.match(scriptSrc, /'self'/, `${path} script-src self`);
    if (path === '/offline.html') {
      // The offline notice has no scripts at all, so no hashes are needed.
      assert.equal(scriptSrc, "script-src 'self'", '/offline.html script-src');
    } else {
      assert.match(scriptSrc, /'sha256-[A-Za-z0-9+/=]+'/, `${path} needs inline script hashes`);
    }
    assert.equal(scriptSrc.includes("'unsafe-inline'"), false, `${path} script-src must not allow unsafe-inline`);
    assert.equal(scriptSrc.includes("'unsafe-eval'"), false, `${path} script-src must not allow unsafe-eval`);
    assert.match(csp, /style-src 'self' 'unsafe-inline'/, `${path} style-src`);
    assert.match(csp, /object-src 'none'/, `${path} object-src`);
    assert.match(csp, /base-uri 'self'/, `${path} base-uri`);
    assert.match(csp, /form-action 'self'/, `${path} form-action`);
    assert.match(csp, /frame-ancestors 'none'/, `${path} frame-ancestors`);
    assert.match(csp, /connect-src 'self'/, `${path} connect-src`);
    assert.equal(csp.includes('unsafe-eval'), false, `${path} no unsafe-eval anywhere`);
    assert.equal(response.headers.get('x-frame-options'), 'DENY', `${path} x-frame-options`);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', `${path} nosniff`);
    // Local HTTP must not force HTTPS upgrades.
    assert.equal(csp.includes('upgrade-insecure-requests'), false, `${path} upgrade directive on http`);
    if (path === '/offline.html') {
      const html = await response.text();
      assert.equal(/<script/i.test(html), false, 'offline page must not need scripts');
      assert.equal((await fetch(`${BASE}/profile.html`, { redirect: 'manual' })).status, 200, '/profile.html must answer directly');
    }
  }

  const sw = await fetch(`${BASE}/sw.js`);
  assert.equal(sw.status, 200);
  // The service worker script needs a same-origin policy so its own fetches work.
  assert.equal(sw.headers.get('content-security-policy'), "default-src 'self'; connect-src 'self'");
  assert.match(sw.headers.get('cache-control') || '', /no-cache|no-store/);
  const manifest = await fetch(`${BASE}/manifest.webmanifest`);
  assert.equal(manifest.headers.get('content-security-policy'), "default-src 'none'; frame-ancestors 'none'");

  const health = await fetch(`${BASE}/api/health`);
  assert.equal(health.headers.get('content-security-policy'), "default-src 'none'; frame-ancestors 'none'");
  assert.equal(health.headers.get('cache-control'), 'no-store');
});

test('session rotation on login and session cap per user', async () => {
  assert.ok(state.cookieB, 'account B must be signed in');
  // Logging in again with an existing session cookie issues a new token and
  // invalidates the old one.
  const rotate = await api('/api/auth/login', {
    method: 'POST',
    ip: '10.250.0.1',
    cookie: state.cookieB,
    body: { email: EMAIL_B, password: PASSWORD_B },
  });
  assert.equal(rotate.status, 200, JSON.stringify(rotate.data));
  const rotatedCookie = cookieFrom(rotate);
  assert.ok(rotatedCookie);
  assert.notEqual(rotatedCookie, state.cookieB, 'login must issue a new session token');
  const oldCookie = await api('/api/me', { cookie: state.cookieB });
  assert.equal(oldCookie.status, 401, 'presented old session must be invalidated on login');
  const freshCookie = await api('/api/me', { cookie: rotatedCookie });
  assert.equal(freshCookie.status, 200);
  state.cookieB = rotatedCookie;

  // More logins than the per-user cap: the oldest tokens stop working.
  const first = await api('/api/auth/login', {
    method: 'POST',
    ip: '10.250.0.2',
    cookie: state.cookieB,
    body: { email: EMAIL_B, password: PASSWORD_B },
  });
  assert.equal(first.status, 200);
  let firstOfMany = cookieFrom(first);
  let newest = firstOfMany;
  for (let i = 0; i < 11; i += 1) {
    // No cookie is sent, so each login creates a new session and the cap is reached.
    const next = await api('/api/auth/login', {
      method: 'POST',
      ip: `10.250.1.${i + 1}`,
      body: { email: EMAIL_B, password: PASSWORD_B },
    });
    assert.equal(next.status, 200, `login ${i} failed: ${JSON.stringify(next.data)}`);
    newest = cookieFrom(next);
  }
  assert.notEqual(newest, firstOfMany);
  const pruned = await api('/api/me', { cookie: firstOfMany });
  assert.equal(pruned.status, 401, 'oldest session must be pruned past the per-user cap');
  const newestMe = await api('/api/me', { cookie: newest });
  assert.equal(newestMe.status, 200);
  state.cookieB = newest;
});

test('expired sessions are rejected and safe cleanup removes only expired rows', async () => {
  const cleanIp = '10.240.1.5';
  const emailC = `swanirmit.test.${stamp}.c@example.com`;
  const passwordC = 'CleanupKitchen2026';
  const newPasswordC = 'CleanupKitchenNew2026';

  const registerC = await api('/api/auth/register', {
    method: 'POST',
    ip: cleanIp,
    body: { email: emailC, password: passwordC, consent: true, inventory: ['ginger', 'lemon'] },
  });
  assert.equal(registerC.status, 201, JSON.stringify(registerC.data));
  const verifyMailC = await outboxLatest(emailC);
  const verifyC = await api('/api/auth/verify-email', { method: 'POST', ip: cleanIp, body: { token: tokenFromEmail(verifyMailC, 'verify') } });
  assert.equal(verifyC.status, 200);
  const loginC = await api('/api/auth/login', { method: 'POST', ip: cleanIp, body: { email: emailC, password: passwordC } });
  assert.equal(loginC.status, 200);
  const cookieC = cookieFrom(loginC);
  assert.equal((await api('/api/me', { cookie: cookieC })).status, 200);

  // Account A (re-registered, unverified) has an active verification token.
  const mailA = await outboxLatest(EMAIL_A);
  const activeVerifyTokenA = tokenFromEmail(mailA, 'verify');

  // Account C requests a reset link, creating an active reset token.
  const forgotC = await api('/api/auth/forgot-password', { method: 'POST', ip: cleanIp, body: { email: emailC } });
  assert.equal(forgotC.status, 202);
  const resetMailC = await outboxLatest(emailC);
  const activeResetTokenC = tokenFromEmail(resetMailC, 'reset');

  // Expire account C's session and account A's verification token.
  assert.equal((await api('/api/dev/expire', { method: 'POST', body: { email: emailC, kind: 'session' } })).status, 200);
  assert.equal((await api('/api/dev/expire', { method: 'POST', body: { email: EMAIL_A, kind: 'verify' } })).status, 200);

  const before = await api('/api/dev/state');
  assert.equal(before.status, 200);
  assert.ok(before.data.counts.sessions >= 1);
  const usersBefore = before.data.counts.users;
  const historyBefore = before.data.counts.history;
  const activeSessionsBefore = before.data.counts.activeSessions;

  const cleanup = await api('/api/dev/cleanup', { method: 'POST', body: {} });
  assert.equal(cleanup.status, 200);
  assert.equal(cleanup.data.maintenance.ran, true);
  assert.ok(cleanup.data.maintenance.deleted.sessions >= 1, 'expired session row must be removed');
  assert.ok(cleanup.data.maintenance.deleted.emailTokens >= 1, 'expired/used token rows must be removed');

  const after = await api('/api/dev/state');
  assert.equal(after.data.counts.sessions, before.data.counts.sessions - cleanup.data.maintenance.deleted.sessions);
  assert.equal(after.data.counts.activeSessions, activeSessionsBefore, 'active sessions must not be removed');
  assert.ok(after.data.counts.emailTokens < before.data.counts.emailTokens || cleanup.data.maintenance.deleted.emailTokens > 0);
  assert.equal(after.data.counts.users, usersBefore, 'cleanup must never delete users');
  assert.equal(after.data.counts.history, historyBefore, 'cleanup must never delete history');
  assert.ok(after.data.counts.activeEmailTokens >= 1, 'active reset token must stay');

  // The expired session is rejected (its row was removed by cleanup).
  const expiredSession = await api('/api/me', { cookie: cookieC });
  assert.equal(expiredSession.status, 401, 'expired session must be rejected');

  // Active reset token still works after cleanup.
  const resetC = await api('/api/auth/reset-password', {
    method: 'POST',
    ip: cleanIp,
    body: { token: activeResetTokenC, password: newPasswordC },
  });
  assert.equal(resetC.status, 200, JSON.stringify(resetC.data));

  // Expired verification token does not work.
  const expiredVerify = await api('/api/auth/verify-email', { method: 'POST', body: { token: activeVerifyTokenA } });
  assert.equal(expiredVerify.status, 400);
  assert.equal(expiredVerify.data.error, 'invalid_token');

  // Account B's active session and data are untouched by cleanup.
  const meB = await api('/api/me', { cookie: state.cookieB });
  assert.equal(meB.status, 200);
  assert.equal(meB.data.user.email, EMAIL_B);

  // Normal API requests do not rerun cleanup inside the hourly window.
  const stampBefore = after.data.maintenanceLastRunAt;
  await api('/api/me', { cookie: state.cookieB });
  const stateAgain = await api('/api/dev/state');
  assert.equal(stateAgain.data.maintenanceLastRunAt, stampBefore, 'cleanup must be throttled to once per hour');
});

test('account isolation hardening: read, modify, export and delete stay per account', async () => {
  const ipE = '10.241.1.5';
  const ipF = '10.241.1.6';
  const emailE = `swanirmit.test.${stamp}.e@example.com`;
  const emailF = `swanirmit.test.${stamp}.f@example.com`;
  const passwordE = 'OwnerKitchenE2026';
  const passwordF = 'OwnerKitchenF2026';

  const setup = async (email, password, ip, displayName, inventory) => {
    const reg = await api('/api/auth/register', { method: 'POST', ip, body: { email, password, displayName, consent: true, inventory } });
    assert.equal(reg.status, 201, JSON.stringify(reg.data));
    const mail = await outboxLatest(email);
    const verify = await api('/api/auth/verify-email', { method: 'POST', ip, body: { token: tokenFromEmail(mail, 'verify') } });
    assert.equal(verify.status, 200);
    const login = await api('/api/auth/login', { method: 'POST', ip, body: { email, password } });
    assert.equal(login.status, 200);
    return cookieFrom(login);
  };

  const cookieE = await setup(emailE, passwordE, ipE, 'Owner E', ['ginger']);
  const cookieF = await setup(emailF, passwordF, ipF, 'Owner F', ['tulsi']);

  const profileE = await api('/api/me/profile', { method: 'PUT', cookie: cookieE, ip: ipE, body: { displayName: 'Owner E Updated' } });
  assert.equal(profileE.status, 200);
  const recordE = await api('/api/me/history', {
    method: 'POST',
    cookie: cookieE,
    ip: ipE,
    body: { symptoms: ['Cough'], suggestions: ['Ginger tea'], urgent: false, status: 'suggestions_available', draftSavedAt: `iso-${stamp}` },
  });
  assert.equal(recordE.status, 201);
  const idE = recordE.data.record.id;

  // F cannot read E's data through its own session.
  const meF = await api('/api/me', { cookie: cookieF, ip: ipF });
  assert.equal(meF.data.user.email, emailF);
  assert.deepEqual(meF.data.inventory, ['tulsi']);
  assert.equal(meF.data.history.length, 0);
  assert.equal(JSON.stringify(meF.data).includes(emailE), false);
  assert.equal(JSON.stringify(meF.data).includes('Owner E'), false);
  assert.equal((await api('/api/me/history', { cookie: cookieF, ip: ipF })).data.history.length, 0);

  // F cannot modify E's inventory, profile or history with spoofed identifiers.
  await api('/api/me/profile', { method: 'PUT', cookie: cookieF, ip: ipF, body: { displayName: 'Not E', userId: 'spoof', email: emailE } });
  await api('/api/me/inventory', { method: 'PUT', cookie: cookieF, ip: ipF, body: { inventory: ['honey'], userId: 'spoof' } });
  const deleteByF = await api(`/api/me/history/${idE}`, { method: 'DELETE', cookie: cookieF, ip: ipF });
  assert.equal(deleteByF.status, 404, 'F must not delete E record by id');
  const clearF = await api('/api/me/history', { method: 'DELETE', cookie: cookieF, ip: ipF });
  assert.equal(clearF.status, 200);

  const meE = await api('/api/me', { cookie: cookieE, ip: ipE });
  assert.equal(meE.status, 200);
  assert.equal(meE.data.user.displayName, 'Owner E Updated');
  assert.deepEqual(meE.data.inventory, ['ginger']);
  assert.equal(meE.data.history.length, 1);
  assert.equal(meE.data.history[0].id, idE);

  // F's export never includes E's data.
  const exportF = await api('/api/me/export', { cookie: cookieF, ip: ipF });
  assert.equal(exportF.status, 200);
  assert.equal(exportF.data.account.email, emailF);
  assert.equal(JSON.stringify(exportF.data).includes(emailE), false);
  assert.equal(JSON.stringify(exportF.data).includes('Owner E'), false);
  assert.equal(JSON.stringify(exportF.data).includes(idE), false);

  // F cannot delete E's account by supplying E's password with F's session.
  const sneakyDelete = await api('/api/account/delete', { method: 'POST', cookie: cookieF, ip: ipF, body: { password: passwordE, email: emailE } });
  assert.equal(sneakyDelete.status, 403, 'E password must not work on F session');
  assert.equal((await api('/api/me', { cookie: cookieE, ip: ipE })).status, 200, 'E must still exist');

  // Deleting F removes only F; E stays complete.
  const deleteF = await api('/api/account/delete', { method: 'POST', cookie: cookieF, ip: ipF, body: { password: passwordF } });
  assert.equal(deleteF.status, 200);
  assert.equal((await api('/api/me', { cookie: cookieF, ip: ipF })).status, 401);
  const meEAfter = await api('/api/me', { cookie: cookieE, ip: ipE });
  assert.equal(meEAfter.status, 200);
  assert.equal(meEAfter.data.user.email, emailE);
  assert.equal(meEAfter.data.history.length, 1);
});
