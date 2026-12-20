// SWANIRMIT account API (Cloudflare Worker + D1).
//
// Real email/password authentication with:
// - PBKDF2-SHA256 password hashing (per-user random salt, 100,000 iterations)
// - HttpOnly, SameSite=Lax session cookies (Secure on HTTPS), SHA-256 token hashes in D1
// - Session rotation on login, capped sessions per user, expired-session rejection
// - Email verification and password-reset tokens (single use, hashed, expiring)
// - Server-side data isolation: every private query is scoped by session user id
// - Origin checks on writes, per-IP rate limits, strict input validation
// - Hourly cleanup of expired sessions, tokens, rate-limit windows and dev mail.
//   Cleanup never touches active user data (profile, inventory, history, users).
// - Optional Resend email delivery (RESEND_API_KEY + EMAIL_FROM)
//
// Local development only: when env.EMAIL_DEV_MODE === '1', verification and
// reset links are stored in the dev_outbox table and read from /api/dev/outbox.
// Never enable EMAIL_DEV_MODE in production.

const SESSION_COOKIE = 'swanirmit_session';
const SESSION_DAYS = 30;
const SESSION_MAX_PER_USER = 10;
const VERIFY_TOKEN_HOURS = 24;
const RESET_TOKEN_MINUTES = 60;
const MAINTENANCE_INTERVAL_MS = 60 * 60 * 1000;
const USED_TOKEN_KEEP_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_KEEP_SECONDS = 24 * 60 * 60;
const DEV_OUTBOX_KEEP_MS = 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;
const MAX_BODY_BYTES = 16384;
const CHECK_STATUSES = ['suggestions_available', 'comfort_guidance', 'urgent_care', 'clinician_evaluation', 'no_exact_match'];

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  consented_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ingredient TEXT NOT NULL,
  added_at TEXT NOT NULL,
  PRIMARY KEY (user_id, ingredient)
);
CREATE TABLE IF NOT EXISTS history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symptoms TEXT NOT NULL,
  suggestions TEXT NOT NULL,
  status TEXT NOT NULL,
  urgent INTEGER NOT NULL DEFAULT 0,
  withhold_reason TEXT,
  draft_saved_at TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_history_user_draft ON history(user_id, draft_saved_at);
CREATE INDEX IF NOT EXISTS idx_history_user_created ON history(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS email_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tokens_user_kind ON email_tokens(user_id, kind);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS dev_outbox (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_tokens_expires ON email_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits(window_start);
CREATE TABLE IF NOT EXISTS maintenance (
  key TEXT PRIMARY KEY,
  last_run_at TEXT NOT NULL
);
`;

let schemaReady = false;

async function ensureSchema(env) {
  if (schemaReady) return;
  // D1 exec() treats each newline as a statement boundary, so run each
  // statement separately (safe with CREATE TABLE IF NOT EXISTS).
  const statements = SCHEMA_SQL.split(';').map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) {
    await env.DB.prepare(statement).run();
  }
  schemaReady = true;
}

// ── Crypto helpers ───────────────────────────────────────────────────────────

const encoder = new TextEncoder();

function bytesToBase64(bytes) {
  let binary = '';
  const view = new Uint8Array(bytes);
  for (let i = 0; i < view.length; i += 1) binary += String.fromCharCode(view[i]);
  return btoa(binary);
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64ToBytes(value) {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function randomToken() {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(bits)}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 200000) return false;
  const salt = base64ToBytes(parts[2]);
  const expected = parts[3];
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return constantTimeEqual(bytesToBase64(bits), expected);
}

// ── Response helpers ─────────────────────────────────────────────────────────

const API_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...API_HEADERS, ...extraHeaders },
  });
}

function fail(status, error, message) {
  return json({ error, message }, status);
}

// ── Validation ───────────────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validEmail(email) {
  return email.length >= 5 && email.length <= 254 && EMAIL_RE.test(email);
}

function passwordProblem(password) {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < 10) return 'Use at least 10 characters for your password.';
  if (password.length > 200) return 'Password is too long. Use 200 characters or fewer.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use at least one letter and one number in your password.';
  return null;
}

function cleanString(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cleanInventory(value) {
  if (!Array.isArray(value)) return { error: 'Inventory must be a list.' };
  if (value.length > 100) return { error: 'Too many ingredients.' };
  const out = [];
  for (const item of value) {
    if (typeof item !== 'string') return { error: 'Each ingredient must be text.' };
    const clean = item.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
    if (!clean) continue;
    if (!out.includes(clean)) out.push(clean);
  }
  return { value: out };
}

function cleanStringList(value, maxItems, maxLength) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) return null;
  if (value.length > maxItems) return null;
  return value.map((item) => item.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength)).filter(Boolean);
}

async function readJson(request) {
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().includes('application/json')) return { error: 'Send JSON with Content-Type application/json.' };
  const length = Number(request.headers.get('Content-Length') || '0');
  if (length > MAX_BODY_BYTES) return { error: 'Request is too large.' };
  let text;
  try {
    text = await request.text();
  } catch {
    return { error: 'Could not read request body.' };
  }
  if (text.length > MAX_BODY_BYTES) return { error: 'Request is too large.' };
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: 'Request body must be a JSON object.' };
    return { data };
  } catch {
    return { error: 'Invalid JSON.' };
  }
}

// ── Rate limiting (D1-backed per IP/action) ──────────────────────────────────

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'local';
}

async function rateLimit(env, key, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const row = await env.DB.prepare('SELECT window_start, count FROM rate_limits WHERE key = ?').bind(key).first();
  if (!row || Number(row.window_start) !== windowStart) {
    await env.DB.prepare(
      'INSERT INTO rate_limits(key, window_start, count) VALUES(?, ?, 1) ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = 1',
    ).bind(key, windowStart).run();
    return { ok: true };
  }
  if (Number(row.count) >= limit) {
    return { ok: false, retryAfter: Math.max(1, windowStart + windowSeconds - now) };
  }
  await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
  return { ok: true };
}

async function checkLimit(env, request, action, extra, limit, windowSeconds) {
  const key = `${action}:${clientIp(request)}:${extra || ''}`.slice(0, 180);
  const result = await rateLimit(env, key, limit, windowSeconds);
  if (!result.ok) {
    return fail(429, 'rate_limited', `Too many attempts. Please wait ${result.retryAfter} seconds and try again.`);
  }
  return null;
}

// ── Email delivery ───────────────────────────────────────────────────────────

function emailConfigured(env) {
  return env.EMAIL_DEV_MODE === '1' || Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}

async function sendEmail(env, { to, subject, text }) {
  if (env.EMAIL_DEV_MODE === '1') {
    await env.DB.prepare('INSERT INTO dev_outbox(id, to_email, subject, text, created_at) VALUES(?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), to, subject, text, new Date().toISOString())
      .run();
    console.log(`[dev-email] to=${to} subject=${subject}`);
    return;
  }
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    const error = new Error('email_not_configured');
    error.code = 'email_not_configured';
    throw error;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject,
      text,
      html: `<p>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`,
    }),
  });
  if (!response.ok) {
    const error = new Error('email_send_failed');
    error.code = 'email_send_failed';
    throw error;
  }
}

function appOrigin(request, env) {
  return (env.APP_ORIGIN || new URL(request.url).origin).replace(/\/$/, '');
}

async function storeToken(env, userId, kind, ttlSeconds) {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  await env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND kind = ? AND used_at IS NULL')
    .bind(now.toISOString(), userId, kind)
    .run();
  await env.DB.prepare('INSERT INTO email_tokens(id, user_id, token_hash, kind, expires_at, used_at, created_at) VALUES(?, ?, ?, ?, ?, NULL, ?)')
    .bind(crypto.randomUUID(), userId, tokenHash, kind, expiresAt, now.toISOString())
    .run();
  return token;
}

async function sendVerificationEmail(env, request, email, userId) {
  const token = await storeToken(env, userId, 'verify', VERIFY_TOKEN_HOURS * 3600);
  const link = `${appOrigin(request, env)}/account?verify=${encodeURIComponent(token)}`;
  await sendEmail(env, {
    to: email,
    subject: 'Verify your SWANIRMIT email address',
    text: `Hello,\n\nOpen this link to verify your SWANIRMIT email address:\n${link}\n\nThis link expires in ${VERIFY_TOKEN_HOURS} hours. If you did not create an account, ignore this email.\n\nSWANIRMIT — Made at Home, Crafted with Purpose!`,
  });
}

// ── Sessions ─────────────────────────────────────────────────────────────────

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name) continue;
    try {
      out[name] = decodeURIComponent(value);
    } catch {
      // Ignore a malformed cookie value instead of failing the request.
    }
  }
  return out;
}

function sessionCookie(token, maxAgeSeconds, request) {
  const secure = new URL(request.url).protocol === 'https:';
  const expired = maxAgeSeconds === 0 ? '; Expires=Thu, 01 Jan 1970 00:00:00 GMT' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${expired}${secure ? '; Secure' : ''}`;
}

async function createSession(env, userId) {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86400 * 1000).toISOString();
  await env.DB.prepare('INSERT INTO sessions(id, user_id, token_hash, expires_at, created_at) VALUES(?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), userId, tokenHash, expiresAt, now.toISOString())
    .run();
  // Keep only the newest sessions per user, so old logins do not pile up.
  await env.DB.prepare(
    'DELETE FROM sessions WHERE user_id = ? AND id NOT IN (SELECT id FROM sessions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)',
  ).bind(userId, userId, SESSION_MAX_PER_USER).run();
  return { token, expiresAt };
}

async function getAuth(request, env) {
  const token = parseCookies(request.headers.get('Cookie'))[SESSION_COOKIE];
  if (!token || !/^[A-Za-z0-9_-]{20,200}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.email_verified, u.created_at,
            COALESCE(p.display_name, '') AS display_name
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE s.token_hash = ?`,
  ).bind(tokenHash).first();
  if (!row) return null;
  if (String(row.expires_at) <= new Date().toISOString()) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(row.session_id).run();
    return null;
  }
  return {
    sessionId: row.session_id,
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name || '',
      emailVerified: Boolean(row.email_verified),
      createdAt: row.created_at,
    },
  };
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName || '',
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
  };
}

// ── Data helpers ─────────────────────────────────────────────────────────────

async function loadUserData(env, userId) {
  const [inventoryResult, historyResult] = await Promise.all([
    env.DB.prepare('SELECT ingredient FROM inventory WHERE user_id = ? ORDER BY added_at ASC, rowid ASC').bind(userId).all(),
    env.DB.prepare(
      `SELECT id, symptoms, suggestions, status, urgent, withhold_reason, draft_saved_at, created_at
       FROM history WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    ).bind(userId).all(),
  ]);
  const inventory = (inventoryResult.results || []).map((row) => row.ingredient);
  const history = (historyResult.results || []).map(historyRow);
  return { inventory, history };
}

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function historyRow(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    symptoms: parseJsonArray(row.symptoms),
    suggestions: parseJsonArray(row.suggestions),
    urgent: Boolean(row.urgent),
    status: row.status,
    ...(row.withhold_reason ? { withholdReason: row.withhold_reason } : {}),
    ...(row.draft_saved_at ? { draftSavedAt: row.draft_saved_at } : {}),
  };
}

function readHistoryPayload(data) {
  const symptoms = cleanStringList(data.symptoms, 20, 100);
  const suggestions = cleanStringList(data.suggestions ?? [], 10, 160);
  if (!symptoms || symptoms.length === 0) return { error: 'At least one symptom is required.' };
  if (!suggestions) return { error: 'Suggestions must be a list of text.' };
  if (!CHECK_STATUSES.includes(data.status)) return { error: 'Unknown check status.' };
  const status = data.status;
  const urgent = status === 'urgent_care';
  const withholdReason = typeof data.withholdReason === 'string' ? data.withholdReason.trim().slice(0, 500) : '';
  const draftSavedAt = typeof data.draftSavedAt === 'string' && data.draftSavedAt.length <= 40 ? data.draftSavedAt : null;
  return {
    value: {
      symptoms,
      suggestions,
      status,
      urgent,
      withholdReason: withholdReason || null,
      draftSavedAt,
    },
  };
}

// ── Route handlers ───────────────────────────────────────────────────────────

async function handleRegister(request, env) {
  const limited = await checkLimit(env, request, 'register', '', 10, 3600);
  if (limited) return limited;
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const { data } = body;
  const email = normalizeEmail(data.email);
  if (!validEmail(email)) return fail(400, 'invalid_email', 'Enter a valid email address.');
  const problem = passwordProblem(data.password);
  if (problem) return fail(400, 'weak_password', problem);
  if (data.consent !== true) return fail(400, 'consent_required', 'Please agree to the storage notice before creating an account.');
  if (!emailConfigured(env)) {
    return fail(503, 'email_not_configured', 'Email verification is not configured on this server yet. Ask the site owner to add the email provider settings.');
  }
  const inventoryInput = data.inventory === undefined ? { value: [] } : cleanInventory(data.inventory);
  if (inventoryInput.error) return fail(400, 'invalid_inventory', inventoryInput.error);
  const displayName = cleanString(data.displayName, 80);

  const existing = await env.DB.prepare('SELECT id, email_verified FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    // Do not reveal whether the address is registered. If the account is still
    // unverified, send a fresh verification email so the user can continue.
    if (!existing.email_verified) {
      try {
        await sendVerificationEmail(env, request, email, existing.id);
      } catch (error) {
        if (error.code === 'email_not_configured') return fail(503, 'email_not_configured', 'Email verification is not configured on this server yet.');
        return fail(502, 'email_send_failed', 'Could not send the verification email. Please try again later.');
      }
    }
    return json({ ok: true, message: 'Check your email to continue. If this address is already registered, log in or reset your password.' }, 202);
  }

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(data.password);
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users(id, email, password_hash, email_verified, created_at, updated_at, consented_at) VALUES(?, ?, ?, 0, ?, ?, ?)')
        .bind(userId, email, passwordHash, now, now, now),
      env.DB.prepare('INSERT INTO profiles(user_id, display_name, updated_at) VALUES(?, ?, ?)')
        .bind(userId, displayName, now),
      ...inventoryInput.value.map((ingredient) =>
        env.DB.prepare('INSERT INTO inventory(user_id, ingredient, added_at) VALUES(?, ?, ?)').bind(userId, ingredient, now),
      ),
    ]);
  } catch (error) {
    console.error('Register insert error:', error?.message || 'unknown');
    return fail(500, 'server_error', 'Could not create the account. Please try again.');
  }

  try {
    await sendVerificationEmail(env, request, email, userId);
  } catch (error) {
    // Roll back the half-created account so the visitor can retry cleanly.
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
    if (error.code === 'email_not_configured') return fail(503, 'email_not_configured', 'Email verification is not configured on this server yet.');
    return fail(502, 'email_send_failed', 'Could not send the verification email. Please try again later.');
  }

  return json({ ok: true, message: 'Check your email for the verification link, then log in.' }, 201);
}

async function handleVerifyEmail(request, env) {
  const limited = await checkLimit(env, request, 'verify', '', 20, 900);
  if (limited) return limited;
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const token = typeof body.data.token === 'string' ? body.data.token.trim() : '';
  if (!token || token.length > 200) return fail(400, 'invalid_token', 'This verification link is not valid.');
  const tokenHash = await sha256Hex(token);
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    "SELECT id, user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND kind = 'verify'",
  ).bind(tokenHash).first();
  if (!row || row.used_at || String(row.expires_at) <= now) {
    return fail(400, 'invalid_token', 'This verification link is invalid or has expired. Ask for a new one.');
  }
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').bind(now, row.user_id),
    env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE id = ?').bind(now, row.id),
  ]);
  return json({ ok: true, message: 'Your email is verified. You can log in now.' });
}

async function handleResendVerification(request, env) {
  const limited = await checkLimit(env, request, 'resend', '', 5, 3600);
  if (limited) return limited;
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const email = normalizeEmail(body.data.email);
  if (!validEmail(email)) return fail(400, 'invalid_email', 'Enter a valid email address.');
  if (!emailConfigured(env)) return fail(503, 'email_not_configured', 'Email verification is not configured on this server yet.');
  const user = await env.DB.prepare('SELECT id, email_verified FROM users WHERE email = ?').bind(email).first();
  if (user && !user.email_verified) {
    try {
      await sendVerificationEmail(env, request, email, user.id);
    } catch {
      return fail(502, 'email_send_failed', 'Could not send the verification email. Please try again later.');
    }
  }
  return json({ ok: true, message: 'If that address has an unverified account, a new verification email is on its way.' }, 202);
}

async function handleLogin(request, env) {
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const email = normalizeEmail(body.data.email);
  const password = typeof body.data.password === 'string' ? body.data.password : '';
  if (!validEmail(email) || !password) return fail(400, 'invalid_credentials', 'Enter your email and password.');
  const emailKey = (await sha256Hex(email)).slice(0, 24);
  const limitedEmail = await checkLimit(env, request, 'login-email', emailKey, 10, 900);
  if (limitedEmail) return limitedEmail;
  const limitedIp = await checkLimit(env, request, 'login-ip', '', 60, 900);
  if (limitedIp) return limitedIp;

  const user = await env.DB.prepare('SELECT id, email, password_hash, email_verified, created_at FROM users WHERE email = ?')
    .bind(email)
    .first();
  let valid = false;
  if (user) {
    valid = await verifyPassword(password, user.password_hash);
  } else {
    // Spend similar time for unknown addresses so timing does not reveal accounts.
    await hashPassword(password);
  }
  if (!user || !valid) return fail(401, 'invalid_credentials', 'Email or password is incorrect.');
  if (!user.email_verified) {
    return fail(403, 'email_not_verified', 'Verify your email address before logging in. Check your inbox or ask for a new link.');
  }

  // Session rotation: a successful login always issues a brand-new token and
  // invalidates any session cookie that was presented with the login request.
  const presented = parseCookies(request.headers.get('Cookie'))[SESSION_COOKIE];
  if (presented && /^[A-Za-z0-9_-]{20,200}$/.test(presented)) {
    const presentedHash = await sha256Hex(presented);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(presentedHash).run();
  }

  const { token } = await createSession(env, user.id);
  const profile = await env.DB.prepare('SELECT display_name FROM profiles WHERE user_id = ?').bind(user.id).first();
  const data = await loadUserData(env, user.id);
  return json(
    {
      ok: true,
      user: publicUser({
        id: user.id,
        email: user.email,
        displayName: profile?.display_name || '',
        emailVerified: true,
        createdAt: user.created_at,
      }),
      inventory: data.inventory,
      history: data.history,
    },
    200,
    { 'Set-Cookie': sessionCookie(token, SESSION_DAYS * 86400, request) },
  );
}

async function handleLogout(request, env) {
  const auth = await getAuth(request, env);
  if (auth) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(auth.sessionId).run();
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0, request) });
}

async function handleForgotPassword(request, env) {
  const limited = await checkLimit(env, request, 'forgot', '', 10, 900);
  if (limited) return limited;
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const email = normalizeEmail(body.data.email);
  if (!validEmail(email)) return fail(400, 'invalid_email', 'Enter a valid email address.');
  if (!emailConfigured(env)) return fail(503, 'email_not_configured', 'Password reset email is not configured on this server yet.');
  const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (user) {
    const token = await storeToken(env, user.id, 'reset', RESET_TOKEN_MINUTES * 60);
    const link = `${appOrigin(request, env)}/account?reset=${encodeURIComponent(token)}`;
    try {
      await sendEmail(env, {
        to: email,
        subject: 'Reset your SWANIRMIT password',
        text: `Hello,\n\nOpen this link to choose a new SWANIRMIT password:\n${link}\n\nThis link expires in ${RESET_TOKEN_MINUTES} minutes and can be used once. If you did not ask for this, ignore this email; your password will not change.\n\nSWANIRMIT — Made at Home, Crafted with Purpose!`,
      });
    } catch {
      return fail(502, 'email_send_failed', 'Could not send the reset email. Please try again later.');
    }
  }
  return json({ ok: true, message: 'If that email has an account, a password reset link is on its way.' }, 202);
}

async function handleResetPassword(request, env) {
  const limited = await checkLimit(env, request, 'reset', '', 20, 900);
  if (limited) return limited;
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const token = typeof body.data.token === 'string' ? body.data.token.trim() : '';
  if (!token || token.length > 200) return fail(400, 'invalid_token', 'This reset link is not valid.');
  const problem = passwordProblem(body.data.password);
  if (problem) return fail(400, 'weak_password', problem);
  const tokenHash = await sha256Hex(token);
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    "SELECT id, user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND kind = 'reset'",
  ).bind(tokenHash).first();
  if (!row || row.used_at || String(row.expires_at) <= now) {
    return fail(400, 'invalid_token', 'This reset link is invalid or has expired. Request a new one.');
  }
  const passwordHash = await hashPassword(body.data.password);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(passwordHash, now, row.user_id),
    env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE id = ?').bind(now, row.id),
    env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND kind = ? AND used_at IS NULL').bind(now, row.user_id, 'reset'),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id),
  ]);
  return json({ ok: true, message: 'Your password was changed and existing sessions were signed out. Log in with your new password.' });
}

async function handleMe(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const data = await loadUserData(env, auth.user.id);
  return json({ ok: true, user: publicUser(auth.user), inventory: data.inventory, history: data.history });
}

async function handleUpdateProfile(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const displayName = cleanString(body.data.displayName, 80);
  const now = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO profiles(user_id, display_name, updated_at) VALUES(?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, updated_at = excluded.updated_at',
  ).bind(auth.user.id, displayName, now).run();
  return json({ ok: true, displayName });
}

async function handlePutInventory(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const cleaned = cleanInventory(body.data.inventory);
  if (cleaned.error) return fail(400, 'invalid_inventory', cleaned.error);
  const now = new Date().toISOString();
  const statements = [env.DB.prepare('DELETE FROM inventory WHERE user_id = ?').bind(auth.user.id)];
  for (const ingredient of cleaned.value) {
    statements.push(env.DB.prepare('INSERT INTO inventory(user_id, ingredient, added_at) VALUES(?, ?, ?)').bind(auth.user.id, ingredient, now));
  }
  await env.DB.batch(statements);
  return json({ ok: true, inventory: cleaned.value });
}

async function handleListHistory(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const rows = await env.DB.prepare(
    `SELECT id, symptoms, suggestions, status, urgent, withhold_reason, draft_saved_at, created_at
     FROM history WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
  ).bind(auth.user.id).all();
  return json({ ok: true, history: (rows.results || []).map(historyRow) });
}

async function handleCreateHistory(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const payload = readHistoryPayload(body.data);
  if (payload.error) return fail(400, 'invalid_history', payload.error);
  const record = payload.value;

  // One answered draft creates one history record, even after a refresh.
  if (record.draftSavedAt) {
    const existing = await env.DB.prepare(
      'SELECT id FROM history WHERE user_id = ? AND draft_saved_at = ?',
    ).bind(auth.user.id, record.draftSavedAt).first();
    if (existing) {
      const row = await env.DB.prepare(
        'SELECT id, symptoms, suggestions, status, urgent, withhold_reason, draft_saved_at, created_at FROM history WHERE id = ? AND user_id = ?',
      ).bind(existing.id, auth.user.id).first();
      return json({ ok: true, record: historyRow(row) }, 200);
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO history(id, user_id, symptoms, suggestions, status, urgent, withhold_reason, draft_saved_at, created_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    auth.user.id,
    JSON.stringify(record.symptoms),
    JSON.stringify(record.suggestions),
    record.status,
    record.urgent ? 1 : 0,
    record.withholdReason,
    record.draftSavedAt,
    now,
  ).run();
  await env.DB.prepare(
    'DELETE FROM history WHERE user_id = ? AND id NOT IN (SELECT id FROM history WHERE user_id = ? ORDER BY created_at DESC LIMIT 50)',
  ).bind(auth.user.id, auth.user.id).run();
  return json(
    {
      ok: true,
      record: {
        id,
        createdAt: now,
        symptoms: record.symptoms,
        suggestions: record.suggestions,
        urgent: record.urgent,
        status: record.status,
        ...(record.withholdReason ? { withholdReason: record.withholdReason } : {}),
        ...(record.draftSavedAt ? { draftSavedAt: record.draftSavedAt } : {}),
      },
    },
    201,
  );
}

async function handleClearHistory(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  await env.DB.prepare('DELETE FROM history WHERE user_id = ?').bind(auth.user.id).run();
  return json({ ok: true });
}

async function handleDeleteHistoryItem(request, env, id) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const result = await env.DB.prepare('DELETE FROM history WHERE id = ? AND user_id = ?').bind(id, auth.user.id).run();
  if (!result.meta || Number(result.meta.changes || 0) === 0) return fail(404, 'not_found', 'Record not found.');
  return json({ ok: true });
}

async function handleExport(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const data = await loadUserData(env, auth.user.id);
  const accountRow = await env.DB.prepare('SELECT consented_at FROM users WHERE id = ?').bind(auth.user.id).first();
  const payload = {
    exportedAt: new Date().toISOString(),
    application: 'SWANIRMIT',
    account: {
      email: auth.user.email,
      displayName: auth.user.displayName,
      emailVerified: auth.user.emailVerified,
      createdAt: auth.user.createdAt,
      storageConsentAt: accountRow?.consented_at ?? null,
    },
    inventory: data.inventory,
    history: data.history,
  };
  return json(payload, 200, {
    'Content-Disposition': 'attachment; filename="swanirmit-data-export.json"',
  });
}

async function handleDeleteAccount(request, env) {
  const auth = await getAuth(request, env);
  if (!auth) return fail(401, 'not_signed_in', 'Sign in to continue.');
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const password = typeof body.data.password === 'string' ? body.data.password : '';
  if (!password) return fail(400, 'password_required', 'Enter your password to confirm account deletion.');
  const limited = await checkLimit(env, request, 'delete-account', auth.user.id, 10, 900);
  if (limited) return limited;
  const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(auth.user.id).first();
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    return fail(403, 'invalid_credentials', 'Password is incorrect.');
  }
  const userId = auth.user.id;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM history WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM inventory WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM profiles WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ]);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0, request) });
}

// ── Scheduled cleanup ────────────────────────────────────────────────────────
//
// Removes only rows that are already expired or stale:
// - sessions past expires_at (active sessions are kept)
// - email_tokens past expires_at, and used tokens older than 24 hours
//   (unused, unexpired tokens are kept)
// - rate_limits windows older than 24 hours (only the counters, no user data)
// - local dev_outbox emails older than 24 hours (only in EMAIL_DEV_MODE)
// Users, profiles, inventory and history are never touched by cleanup.
//
// Runs at most once per hour, triggered by the first API request after the
// interval. `scheduled()` in web-worker.js can also call it from a Cloudflare
// cron trigger when one is configured.

async function cleanupExpiredRows(env, nowMs) {
  const nowIso = new Date(nowMs).toISOString();
  const usedCutoff = new Date(nowMs - USED_TOKEN_KEEP_MS).toISOString();
  const windowCutoff = Math.floor(nowMs / 1000) - RATE_LIMIT_KEEP_SECONDS;
  const statements = [
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(nowIso),
    env.DB.prepare('DELETE FROM email_tokens WHERE expires_at <= ? OR (used_at IS NOT NULL AND used_at <= ?)').bind(nowIso, usedCutoff),
    env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(windowCutoff),
  ];
  if (env.EMAIL_DEV_MODE === '1') {
    statements.push(env.DB.prepare('DELETE FROM dev_outbox WHERE created_at <= ?').bind(new Date(nowMs - DEV_OUTBOX_KEEP_MS).toISOString()));
  }
  const results = await env.DB.batch(statements);
  return {
    sessions: Number(results[0]?.meta?.changes || 0),
    emailTokens: Number(results[1]?.meta?.changes || 0),
    rateLimits: Number(results[2]?.meta?.changes || 0),
    devOutbox: Number(results[3]?.meta?.changes || 0),
  };
}

/**
 * Safe, throttled cleanup. With { force: true } it runs even if the hourly
 * window has not elapsed yet (used by the cron handler and local dev tests).
 */
export async function runMaintenance(env, { force = false } = {}) {
  if (!env || !env.DB) return { ran: false };
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const cutoff = new Date(nowMs - MAINTENANCE_INTERVAL_MS).toISOString();
  try {
    if (force) {
      await env.DB.prepare(
        "INSERT INTO maintenance(key, last_run_at) VALUES('cleanup', ?) ON CONFLICT(key) DO UPDATE SET last_run_at = excluded.last_run_at",
      ).bind(nowIso).run();
    } else {
      const row = await env.DB.prepare("SELECT last_run_at FROM maintenance WHERE key = 'cleanup'").first();
      if (row && String(row.last_run_at) > cutoff) return { ran: false };
      // Claim the run atomically: only one concurrent request wins the update.
      const claim = await env.DB.prepare(
        "INSERT INTO maintenance(key, last_run_at) VALUES('cleanup', ?) ON CONFLICT(key) DO UPDATE SET last_run_at = excluded.last_run_at WHERE maintenance.last_run_at <= ?",
      ).bind(nowIso, cutoff).run();
      if (!claim.meta || Number(claim.meta.changes || 0) === 0) return { ran: false };
    }
    try {
      const deleted = await cleanupExpiredRows(env, nowMs);
      return { ran: true, at: nowIso, deleted };
    } catch (error) {
      // Release the claim so a later request can retry.
      await env.DB.prepare("UPDATE maintenance SET last_run_at = '1970-01-01T00:00:00.000Z' WHERE key = 'cleanup'")
        .run()
        .catch(() => undefined);
      throw error;
    }
  } catch (error) {
    console.error('Maintenance error:', error?.message || 'unknown');
    return { ran: false, error: true };
  }
}

// ── Local-only dev helpers (404 unless EMAIL_DEV_MODE === '1') ───────────────

async function handleDevExpire(request, env) {
  if (env.EMAIL_DEV_MODE !== '1') return fail(404, 'not_found', 'Not found.');
  const body = await readJson(request);
  if (body.error) return fail(400, 'invalid_request', body.error);
  const email = normalizeEmail(body.data.email);
  const kind = body.data.kind;
  if (!validEmail(email) || !['session', 'verify', 'reset', 'all'].includes(kind)) {
    return fail(400, 'invalid_request', 'email and kind (session, verify, reset or all) are required.');
  }
  const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (!user) return fail(404, 'not_found', 'No user with that email.');
  const past = new Date(Date.now() - 60000).toISOString();
  if (kind === 'session' || kind === 'all') {
    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE user_id = ?').bind(past, user.id).run();
  }
  if (kind === 'verify' || kind === 'all') {
    await env.DB.prepare("UPDATE email_tokens SET expires_at = ? WHERE user_id = ? AND kind = 'verify' AND used_at IS NULL").bind(past, user.id).run();
  }
  if (kind === 'reset' || kind === 'all') {
    await env.DB.prepare("UPDATE email_tokens SET expires_at = ? WHERE user_id = ? AND kind = 'reset' AND used_at IS NULL").bind(past, user.id).run();
  }
  return json({ ok: true });
}

async function handleDevCleanup(request, env) {
  if (env.EMAIL_DEV_MODE !== '1') return fail(404, 'not_found', 'Not found.');
  const maintenance = await runMaintenance(env, { force: true });
  return json({ ok: true, maintenance });
}

async function handleDevState(request, env) {
  if (env.EMAIL_DEV_MODE !== '1') return fail(404, 'not_found', 'Not found.');
  const nowIso = new Date().toISOString();
  const [sessions, activeSessions, tokens, activeTokens, rateLimits, users, history, maintenance] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS n FROM sessions').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE expires_at > ?').bind(nowIso).first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM email_tokens').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM email_tokens WHERE expires_at > ? AND used_at IS NULL').bind(nowIso).first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limits').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM users').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM history').first(),
    env.DB.prepare("SELECT last_run_at FROM maintenance WHERE key = 'cleanup'").first(),
  ]);
  return json({
    ok: true,
    now: nowIso,
    maintenanceLastRunAt: maintenance?.last_run_at ?? null,
    counts: {
      sessions: Number(sessions?.n || 0),
      activeSessions: Number(activeSessions?.n || 0),
      emailTokens: Number(tokens?.n || 0),
      activeEmailTokens: Number(activeTokens?.n || 0),
      rateLimits: Number(rateLimits?.n || 0),
      users: Number(users?.n || 0),
      history: Number(history?.n || 0),
    },
  });
}

async function handleDevOutbox(request, env) {
  if (env.EMAIL_DEV_MODE !== '1') return fail(404, 'not_found', 'Not found.');
  const url = new URL(request.url);
  const to = (url.searchParams.get('to') || '').toLowerCase();
  const result = to
    ? await env.DB.prepare('SELECT to_email, subject, text, created_at FROM dev_outbox WHERE to_email = ? ORDER BY created_at DESC LIMIT 10').bind(to).all()
    : await env.DB.prepare('SELECT to_email, subject, text, created_at FROM dev_outbox ORDER BY created_at DESC LIMIT 10').all();
  return json({ ok: true, emails: result.results || [] });
}

// ── Router ───────────────────────────────────────────────────────────────────

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  // Public account-free release: the old account API is disabled safely.
  // D1 tables and existing user rows are left untouched, and no schema or
  // maintenance steps run here. Health stays available for monitoring.
  if (method === 'GET' && path === '/api/health') {
    return json({ ok: true, service: 'swanirmit-api', mode: 'account-free', accounts: 'disabled', time: new Date().toISOString() });
  }
  return json(
    {
      ok: false,
      error: 'accounts_disabled',
      message: 'Accounts are no longer used. SWANIRMIT works without an account, and saved checks stay in this browser.',
    },
    410,
  );
}

// Kept for rollback only. Not reachable while accounts are disabled above.
async function legacyHandleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (!env.DB) {
    return fail(503, 'database_not_configured', 'The account database is not attached to this site yet.');
  }

  // CSRF protection: same-origin only for state-changing requests.
  if (method !== 'GET' && method !== 'HEAD') {
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return fail(403, 'forbidden_origin', 'Cross-origin requests are not allowed.');
    const fetchSite = request.headers.get('Sec-Fetch-Site');
    if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      return fail(403, 'forbidden_origin', 'Cross-site requests are not allowed.');
    }
  }

  try {
    await ensureSchema(env);
  } catch (error) {
    console.error('Schema error:', error?.message || 'unknown');
    return fail(500, 'server_error', 'The account database is not ready.');
  }

  // Safe hourly cleanup of expired rows. Errors never block API requests.
  if (path !== '/api/health') await runMaintenance(env);

  try {
    if (method === 'GET' && path === '/api/health') {
      return json({ ok: true, service: 'swanirmit-api', time: new Date().toISOString() });
    }
    if (method === 'POST' && path === '/api/auth/register') return await handleRegister(request, env);
    if (method === 'POST' && path === '/api/auth/verify-email') return await handleVerifyEmail(request, env);
    if (method === 'POST' && path === '/api/auth/resend-verification') return await handleResendVerification(request, env);
    if (method === 'POST' && path === '/api/auth/login') return await handleLogin(request, env);
    if (method === 'POST' && path === '/api/auth/logout') return await handleLogout(request, env);
    if (method === 'POST' && path === '/api/auth/forgot-password') return await handleForgotPassword(request, env);
    if (method === 'POST' && path === '/api/auth/reset-password') return await handleResetPassword(request, env);
    if (method === 'GET' && (path === '/api/me' || path === '/api/auth/me')) return await handleMe(request, env);
    if (method === 'PUT' && path === '/api/me/profile') return await handleUpdateProfile(request, env);
    if (method === 'PUT' && path === '/api/me/inventory') return await handlePutInventory(request, env);
    if (method === 'GET' && path === '/api/me/history') return await handleListHistory(request, env);
    if (method === 'POST' && path === '/api/me/history') return await handleCreateHistory(request, env);
    if (method === 'DELETE' && path === '/api/me/history') return await handleClearHistory(request, env);
    const historyItem = path.match(/^\/api\/me\/history\/([A-Za-z0-9-]{1,64})$/);
    if (method === 'DELETE' && historyItem) return await handleDeleteHistoryItem(request, env, historyItem[1]);
    if (method === 'GET' && path === '/api/me/export') return await handleExport(request, env);
    if (method === 'POST' && path === '/api/account/delete') return await handleDeleteAccount(request, env);
    if (method === 'GET' && path === '/api/dev/outbox') return await handleDevOutbox(request, env);
    if (method === 'POST' && path === '/api/dev/expire') return await handleDevExpire(request, env);
    if (method === 'POST' && path === '/api/dev/cleanup') return await handleDevCleanup(request, env);
    if (method === 'GET' && path === '/api/dev/state') return await handleDevState(request, env);
    return fail(404, 'not_found', 'Not found.');
  } catch (error) {
    // Minimal logging: never log request bodies, emails, passwords or wellness answers.
    console.error('API error:', error?.message || 'unknown');
    return fail(500, 'server_error', 'Something went wrong. Please try again.');
  }
}
