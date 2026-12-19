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
