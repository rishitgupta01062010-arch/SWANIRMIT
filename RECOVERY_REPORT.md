# SWANIRMIT — recovery, security upgrade and web rebuild report

**Date:** 2026-12-20 (updated after the hardening review and offline test)
**Latest commit:** `ed98d1d` on `main` (pushed; no force push). History and tags `v1.0.0`, `v1.0.1`, `v1.0.2` are preserved. Earlier commits `07ae7e0`, `8586125`, `4f9bb38` and `8709604` are also on `main`.
**Staging build:** `2026.12.19-2` (hardening build), app version `1.1.1`. The preview currently still serves the previous build `2026.12.19-1` until it is redeployed with the new manifest.
**Production (unchanged):** https://kitchencare-ai-de1ceg.freebuff.site — still build `2026.12.07-5`
**Staging preview:** https://kitchencare-ai-de1ceg-preview.freebuff.site — build `2026.12.19-1`; the `2026.12.19-2` build is built and tested locally but is **not** deployed to Sites yet.
**Source backup:** `backups/swanirmit-pre-recovery-2026-12-19.tar.gz` + local annotated tag `checkpoint-pre-recovery-2026-12-19`

---

## 1. Existing architecture discovered

- **Framework:** Expo SDK 58 (`expo ~58.1.0`), React Native 0.88.1, React 19.3.0, TypeScript ~6.0.3, Expo Router ~58.0.33 with typed routes.
- **Screens/routes:** welcome (`index`), account (`auth`, new `account`), questionnaire, results, ingredient library (`ingredients`, `ingredient/[id]`), preparation detail with guided mode and Ask SWANIRMIT (`recipe/[id]`), demo walkthrough, tabs (`home`, `inventory`, `history`, `profile`).
- **Engine:** deterministic, hand-written rules in `src/lib/wellness-engine.ts` (19 symptoms, 8 emergency warning signs, 7 headache red flags, age/allergy/pregnancy/medication rules, 14 preparations with evidence and cautions).
- **Data:** `src/lib/ingredient-library.ts`, `recipe-guides.ts`, `kitchen-guides.ts`, `kitchen-assistant.ts` (rule-based Q&A, no model).
- **State:** React Context in `src/context/app-context.tsx` with AsyncStorage (`@kitchencare/*` keys).
- **Hosting:** static `expo export --platform web` served by a Cloudflare Worker (`deploy/web-worker.js`) with SPA fallback, `no-store` HTML, immutable hashed assets and `/version.json`. Site: KitchenCare AI (`7f3b1c2e-9a41-4d6b-8f52-3c9e1a5d2b74`), with separate preview and production environments.
- **Tests/docs:** three Node test scripts (engine, questionnaire matrix, state regression), competition docs `docs/01`–`docs/14`, deployment scripts.
- **Emergent work:** **no Emergent source files or partial Emergent changes exist in the repository or git history.** Only the earlier `MIGRATION_REPORT.md`/`SETUP.md` mention Emergent (written as a source-export note). Nothing about Emergent was invented.

## 2. Files and features preserved

All original screens, branding (forest `#1F4D33`, cream `#FAF6EC`, leaf/brown accents, logo, tagline "Made at Home, Crafted with Purpose!"), the full wellness engine and safety rules, ingredient library, preparation guides, guided preparation, Ask SWANIRMIT, inventory, history, profile, privacy cards, shared-device clear, demo mode and docs were kept. The engine file was **not modified**. The previously created migration ZIP and report were kept.

## 3. Critical bugs found and fixed

1. **"Level C for almost every mild case" (reported earlier).** On current `main` (`d71d345`) it was **not reproducible**. Root cause in history was fixed in earlier releases `2026.12.07-3` (stale emergency answers carried between checks) and `2026.12.07-5` (restored answers reopened on back). Verified now with 93 journey checks and 31 real-browser checks: mild cough/sore throat/headache → Level A; seizure, severe breathing difficulty, chest pain → Level C; fresh mild cough immediately after a seizure check → Level A; all 8 warning signs and 7 headache red flags still → Level C. Emergency rules were not weakened.
2. **Duplicate history record after browser refresh (new, real).** `commitDraft` used two separate `new Date()` calls for the in-memory draft id and the stored draft id; on reload they could differ by 1 ms, so the same answered draft was saved twice. Fixed by using one timestamp. Verified in the browser (1 record before and after refresh).
3. **React hydration mismatches (new).** Found in real Chrome on `/profile` (locale/timezone-dependent "Built" text) and caused by reading window width, URL parameters and hostname during hydration. Fixed with a fixed locale/timezone (`en-IN`, `Asia/Kolkata`), hydration-safe `useSyncExternalStore` width/mount checks, and URL-param handling after mount. Browser test now reports 0 uncaught page errors.
4. **Signed-in history flashed empty on reload.** History screen now waits for local data and the account session before rendering.
5. **Account API defects found by tests and fixed:** D1 `exec()` treated newline-separated schema as one statement (fixed by running each statement); registration without an explicit inventory list crashed on `undefined.map` (fixed default).
6. **Hardcoded Windows paths** in `scripts/prepare-deploy.sh` and `scripts/make-handoff-zip.sh` replaced with script-relative paths; handoff ZIP now excludes local state, backups and env files.

## 4. Authentication implementation status

Implemented in the existing Cloudflare Worker (`deploy/api.js`) with D1:

- Real email + password registration with explicit storage consent checkbox.
- Email verification (24 h, single-use, hashed token) and resend.
- Login / logout with 256-bit random session tokens stored only as SHA-256 hashes in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` on HTTPS, 30-day expiry).
- Forgot-password and reset-password (60 min, single-use; invalidates all sessions).
- Account deletion with password confirmation (removes profile, inventory, history, tokens, sessions, user).
- Per-user profile, inventory, history (deduplicated per answered draft), JSON data export.
- PBKDF2-SHA256 password hashing, 100,000 iterations, 16-byte salt, constant-time compare. No plaintext or hash is ever returned to the client.
- Device-only guest mode still works with no account.

**Verified locally (real Worker in Wrangler + real local D1 + local dev email outbox):** 11/11 API tests and the full browser account UI flow passed: register → verify link → login → check saved → reload → logout → login → forgot/reset password → delete account → old login rejected. CSRF, rate limit, invalid input and signed-out access tests passed.

**Integration boundary (manual step needed):** real email delivery uses Resend. `RESEND_API_KEY` and `EMAIL_FROM` are **not** configured. On the live preview, register currently returns a clear `503 email_not_configured` message; it never pretends an email was sent. See section 12.

## 5. Backend and database implementation status

- **Backend:** Cloudflare Worker API at `/api/*` (same site, same origin) inside the existing deployable Worker. Endpoints: `/api/health`, `/api/auth/register`, `/api/auth/verify-email`, `/api/auth/resend-verification`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/me`, `/api/me/profile` (PUT), `/api/me/inventory` (PUT), `/api/me/history` (GET/POST/DELETE), `/api/me/history/:id` (DELETE), `/api/me/export`, `/api/account/delete`.
- **Database:** Cloudflare D1 (SQLite). Schema in `deploy/schema.sql`; the Worker also creates all tables with `CREATE TABLE IF NOT EXISTS` on first use. D1 binding `DB` added to the **preview** and **production** site environments. Preview has deployed the new Worker and the schema was created there (signed-out `/api/me` returns 401 from the Worker).
- **Production** has the D1 binding prepared but **runs no new code**; production still serves build `2026.12.07-5`.
- **Migrations:** idempotent schema statements; no destructive migration has been run on production.

## 6. Security checks and results

| Check | Result |
| --- | --- |
| Signed-out `/api/me` and writes → 401 | Passed (local + preview) |
| Tampered session cookie → 401 | Passed |
| Cross-account read/delete/export (account B vs A) → isolated; delete of A's record → 404 | Passed (API + browser contexts) |
| Client-supplied `userId` ignored | Passed |
| Cross-origin `Origin` / `Sec-Fetch-Site` writes → 403 | Passed |
| Session cookie `HttpOnly` + `SameSite=Lax` (`Secure` on HTTPS) | Checked in tests |
| Password hashes never in responses; passwords never logged | Checked in tests/code |
| Rate limiting (register, login, verify, resend, forgot/reset, delete) → 429 | Passed |
| Input validation (email, password policy, JSON only, 16 KB body limit, field shapes) | Passed |
| Email/reset tokens single-use, hashed, expiring | Passed |
| Reset invalidates all sessions; deletion removes all rows | Passed |
| API/HTML cache headers: API `no-store`; HTML `no-store`; hashed assets immutable; `/version.json` `no-store` | Verified locally + preview |
| Security headers on site: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`; API CSP `default-src 'none'; frame-ancestors 'none'` | Verified on preview |
| No secrets in repo or frontend; `.env.example` has placeholders only; no `.env`/`.dev.vars` committed | Verified |
| Service worker never caches `/api/`; navigation is network-first; old caches deleted on activate | Implemented and exercised on preview |
| No analytics/advertising/AI calls with wellness answers | Code inspection |

Note: PBKDF2 iterations are capped at 100,000 by Cloudflare Workers Web Crypto (below OWASP's 600,000 desktop guidance). Passwords are also protected by rate limiting. No 2FA is implemented.

## 7. Wellness test results

| Suite | Result |
| --- | --- |
| `node scripts/engine-tests.mjs` | **PASSED 28,201 / 28,201** checks, 27,360 journeys, 19 symptoms, 100% universal actionable coverage |
| `node scripts/questionnaire-matrix-audit.mjs` | **PASSED** all safety assertions across **19,205** combinations |
| `node scripts/state-regression-tests.mjs` | **PASSED 95** state checks |
| `node scripts/journey-tests.mjs` | **PASSED 93** required journey checks |
| `node server-tests/run-api-tests.mjs` | **PASSED 15 / 15** API tests (includes CSP on all main routes, session rotation and cap, expired-session cleanup, and cross-account hardening) |
| `node scripts/browser-tests.mjs` | **PASSED 31** browser checks (real headless Chrome, incl. service worker cache inspection) |
| `node scripts/offline-tests.mjs` | **PASSED 8 / 8** offline checks (real headless Chrome, Worker process stopped after load) |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |
| `npx expo export --platform web` | exit 0 |
| `bash scripts/prepare-deploy.sh` | exit 0 (writes `version.json` for build `2026.12.19-2`) |
| Preview HTTPS smoke (Chrome: mild cough → Level A, no overflow, register shows clear server message, 0 page errors) | Passed (on the earlier build) |

Required journeys in the real browser UI: mild cough today → Level A; mild sore throat today → Level A; mild headache no red flags → Level A (non-emergency); seizure → Level C; severe breathing difficulty → Level C; chest pain → Level C; fresh mild cough immediately after an emergency check → Level A. Account journeys: new registration, email verification link, login, mild check, history persistence, browser refresh, logout/login, password reset, account deletion, cross-account isolation.

## 8. Browser and device testing results

- **Tested:** installed Google Chrome (headless) at viewports 320×640, 390×844, 768×1024 and 1280×800 for `/`, `/home`, `/questionnaire`, `/inventory`, `/history`, `/profile`, `/ingredients`, `/auth`, `/recipe/...`, `/results`: no horizontal overflow, 0 uncaught page errors. Full guest and account flows on local Worker + D1. Preview URL smoke test on Chrome.
- **Not tested:** physical iPhone/iPad or Android devices; Safari, Firefox and Edge were not run (only Chromium/Chrome). Touch interactions were not tested on a real touch device. No clinical review or user pilot was run.

## 9. Production and staging URLs

- **Production (unchanged):** https://kitchencare-ai-de1ceg.freebuff.site — `/version.json` still reports `2026.12.07-5`. It was not replaced.
- **Staging preview (new):** https://kitchencare-ai-de1ceg-preview.freebuff.site — `/version.json` reports `2026.12.19-1`; `/api/health` is live; API 401/503 checks behave as described. The hardening build `2026.12.19-2` is not deployed yet.
- Preview is public (it was already published). Promotion of production waits for the owner's explicit approval.
- **Important:** this round was built and tested against a local Wrangler + local D1, not against the live preview. The live preview still runs the previous build. A new deploy must be made before anyone sees these changes.

## 10. GitHub commit and release information

- **Commit pushed (this round):** `4f9bb38` — "Add CSP, session rotation, D1 cleanup, isolation tests and physical device checklist" on `main` (fast-forward from `8586125`, no force push).
- **Tags preserved:** `v1.0.0`, `v1.0.1`, `v1.0.2` unchanged. A local backup tag `checkpoint-pre-recovery-2026-12-19` exists (not pushed). No GitHub release was changed or created.
- **Backup:** `backups/swanirmit-pre-recovery-2026-12-19.tar.gz` (gitignored) + the checkpoint tag.

## 10b. Hardening pass 2 (CSP, sessions, cleanup, isolation, PWA)

Done in this round, on the `2026.12.19-2` build (app `1.1.1`). The live preview
is still on `2026.12.19-1`; nothing has been deployed to Sites.

### 1. Content Security Policy
- `deploy/web-worker.js` now sends a per-page CSP on every HTML document:
  `default-src 'self'`, `script-src 'self' 'sha256-…'` (exact hashes of the page's
  inline scripts), `style-src 'self' 'unsafe-inline'` (React Native Web needs
  style attributes), `img-src 'self' data: blob:`, `font-src 'self' data:`,
  `connect-src 'self'`, `manifest-src 'self'`, `worker-src 'self'`, `media-src
  'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`,
  `frame-ancestors 'none'`, and `upgrade-insecure-requests` only on HTTPS.
- Scripts never use `unsafe-inline` or `unsafe-eval`. The hashes are computed
  from the served HTML and cached per path, so a new release is still allowed.
- `/sw.js` gets `default-src 'self'; connect-src 'self'` because a CSP on a
  worker script also restricts its own fetches (an earlier mistake). API and
  `/manifest.webmanifest` keep `default-src 'none'; frame-ancestors 'none'`.
- Verified by test: every page (including `/offline.html`), hashed assets and
  the API carry the CSP with no `unsafe-eval`, no `unsafe-inline` in
  `script-src`, and no violation logs in Chrome.

### 2. Sessions
- Login now **rotates** the session: the old token presented with the login is
  deleted, and a new token is issued. Every login works from a fresh device.
- Session cap: a user keeps at most 10 newest sessions; older ones stop working.
- Expired sessions are deleted when read and cannot be used.
- Cookie: `HttpOnly; SameSite=Lax`, `Secure` on HTTPS, `Path=/`, 30 days, and
  an explicit `Expires=1970` plus `Max-Age=0` on logout/deletion.
- Logout deletes the session row; password reset deletes all of that user's
  sessions; account deletion deletes all rows for the user.
- CSRF stays on `Origin` + `Sec-Fetch-Site` checks for every non-GET request.

### 3. D1 cleanup
- New tables: `maintenance` (hourly throttle key). New indexes for cleanup.
- Safe cleanup removes only expired/stale rows:
  - sessions with `expires_at` in the past
  - email tokens that expired, or are used and older than 24 hours
  - rate-limit windows older than 24 hours
  - local dev outbox entries older than 24 hours (local mode only)
- It never deletes users, profiles, inventory, history or active sessions/tokens.
- Runs at most once per hour (claimed with a conditional update), from the first
  API request after the window, and from the Cloudflare cron `17 3 * * *`.
- Local-only `/api/dev/cleanup`, `/api/dev/expire`, `/api/dev/state` helpers
  exist for tests and are 404 when `EMAIL_DEV_MODE` is off.

### 4. Account isolation
- Re-tested: other users cannot read, modify, export, or delete data; records
  return 404; exports never include the other account; a wrong password cannot
  delete another account; a client-supplied `userId`/`email` is ignored.
- New API tests cover login rotation and the session cap, safe cleanup with
  active sessions/tokens kept, and full cross-account read/modify/export/delete
  hardening.

### 5. PWA and service worker
- Service worker is `swanirmit-v3`. It caches only `/offline.html`,
  `/manifest.webmanifest`, `/icon.png` and hashed build assets.
- **No page HTML is ever cached.** Page navigations are network-only; if offline
  the navigation fails and the browser shows its own error. There is a static
  `/offline.html` for offline display, but it is not served in place of a page.
- `/api/*` is never intercepted or cached; `/version.json` is not cached.
- Responses with `no-store` are never stored; old caches are deleted on activate.
- The test opens a controlled page, inspects every cached entry (path, email
  text), verifies the worker source never falls back to a cached page, and
  confirms the offline page is the only non-build page in the cache.
- Note: this harness's Chrome offline mode did not block the Wrangler dev server
  routing in some runs, so the test asserts the worker source rules and the
  cache contents; the real offline behaviour must still be confirmed on phones.

### 6. App behaviour
- A 401 from any account call clears signed-in state and local copies, so no
  stale account email or account-only controls stay on screen.
- Signed-in pages were checked at 320, 390, 768 and 1280 px with no overflow
  and no CSP violations.
- The /api/dev/* helpers and the maintenance table exist only in local dev
  mode. The preview must keep EMAIL_DEV_MODE off.

### 7. Tests in this round
| Check | Result |
| --- | --- |
| API tests (15) | passed, including the new CSP, session rotation/cap, cleanup and isolation tests |
| Browser tests (31) | passed, incl. PWA cache inspection and signed-in layouts |
| Engine, matrix, state, journeys | all passed (28,201; 19,205; 95; 93) |
| `npx tsc --noEmit`, `npx expo lint`, `expo export` | all exit 0 |

## 10c. Priority 1 review and offline test (2026-12-20)

No deployment was made in this round. Preview and production were not changed.
Production `/version.json` was read (GET) and still reports `2026.12.07-5`.

### 1. Review of hardening commits `4f9bb38` and `8709604`
- **Engine untouched:** `git diff 8586125..HEAD` shows no change to
  `src/lib/wellness-engine.ts`, `ingredient-library.ts`, `recipe-guides.ts`,
  `kitchen-guides.ts` or `kitchen-assistant.ts`. Emergency, allergy, age and
  pregnancy rules are unchanged. All wellness suites still pass.
- **CSP:** every HTML document goes through `htmlResponse()` with a per-page
  policy. `script-src` is `'self'` plus exact SHA-256 hashes of the page's
  inline scripts; it has no `unsafe-inline` and no `unsafe-eval`.
  `style-src` keeps `'unsafe-inline'` because React Native Web needs style
  attributes. `/sw.js` has `default-src 'self'; connect-src 'self'`; API,
  manifest, assets and `/version.json` have `default-src 'none'`.
  - Small fix: HEAD responses now include the same script hashes as GET.
  - Test fix: the API CSP test now checks all main routes (`/`, `/account`,
    `/auth`, `/home`, `/questionnaire`, `/results`, `/inventory`, `/history`,
    `/profile`, `/ingredients`, `/ingredient/ginger`,
    `/recipe/ginger-lemon-sipper`, `/demo`, `/offline.html`, `/unknown-route`)
    and requires each one to answer with 200 and no redirect.
- **Sessions:** login deletes the presented session token and issues a new
  one. A user keeps at most 10 newest sessions; older ones fail with 401.
  Logout deletes the session row and sends `Max-Age=0` with `Expires=1970`.
  Expired sessions are rejected and deleted on read. Password reset deletes
  all sessions. Account deletion deletes all rows. All checked by tests.
- **D1 cleanup:** `cleanupExpiredRows()` removes only expired sessions,
  expired or used (>24 h) email tokens, rate-limit windows older than 24 h,
  and (local dev mode only) old dev outbox mail. It never touches users,
  profiles, inventory, history or active sessions/tokens. It runs at most
  once per hour with an atomic claim, plus the cron `17 3 * * *`.
- **Isolation:** every private query is scoped by the session user id:
  profile PUT, inventory PUT, history list/create/clear/delete, export and
  deletion. A body `userId` or `email` is ignored. Cross-account reads,
  writes, exports and deletes fail (404 for foreign records; 403 for a wrong
  password on deletion). Covered by API and browser tests.
- **Service worker:** `swanirmit-v3` never intercepts `/api/*` or
  `/version.json`; navigations are network-only and never read a cached page;
  it caches only `/offline.html`, `/manifest.webmanifest`, `/icon.png` and
  hashed `/_expo/` and `/assets/` files; `no-store` responses are not stored.

### 2. Offline test and a real bug found and fixed
New test: `scripts/offline-tests.mjs` (`npm run test:offline`). To make offline
reliable, it stops the Worker process after the app loads and the service
worker controls the page. A stopped server is a real total network failure.
(Playwright `setOffline()` did not reliably block the local Worker, so the test
does not use it.)

**Bug found by the new test:** offline navigation showed Chrome's own error
page instead of the offline notice.
- Cause: Cloudflare Assets redirects `/offline.html` to `/offline` (307). The
  service worker cached that redirected response. Browsers reject a page
  navigation that is answered with a redirected response.
- Fix in `deploy/web-worker.js`: `/offline.html` and other `.html` URLs now
  fetch the clean asset and return 200 directly, with no redirect. The unknown
  route shell now fetches `/` directly. The `.html` fallback only accepts a
  200 HTML response.
- Fix in `public/sw.js`: the offline page is stored as a rebuilt, non-redirected
  response (HTML text with `no-store`), and it is served as a fresh response
  with a strict CSP (`default-src 'none'`, inline styles only). There is no
  script in it. A direct `/offline.html` request also gets this safe response.
- Tests added: API test checks all main routes and `/profile.html` answer 200
  with no redirect; offline test checks the cached offline entry is not a
  redirected response.

The offline test now passes 8 of 8 checks:
- signed-in `/profile` shows the account online; service worker controls it
- cache holds only public files; no `/api`, no page HTML, no account email
- after the Worker stops, `/api/me` fails and returns no cached data
- reloading `/profile` offline shows the static offline notice (with the
  emergency reminder), not the account email or account controls
- `/history`, `/account`, `/profile` and `/` offline show the notice and no
  private data
- cache stays limited to public files after offline navigation
- no uncaught page errors caused by offline mode

### 3. Regression results in this round (all run again)
| Check | Result |
| --- | --- |
| Engine | PASSED 28,201 / 28,201 |
| Questionnaire matrix | PASSED 19,205 combinations |
| State regression | PASSED 95 checks |
| Required journeys | PASSED 93 checks |
| API tests | PASSED 15 / 15 |
| Browser tests | PASSED 31 / 31 |
| Offline tests | PASSED 8 / 8 |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |
| `npx expo export --platform web` | exit 0 |
| `bash scripts/prepare-deploy.sh` | exit 0 (build `2026.12.19-2`) |

Limit: offline is now proven in desktop Chrome with a stopped local Worker.
It is not yet proven on a real phone, in iOS Safari, or in installed (home
screen) mode. Those rows in `docs/14-physical-device-test-checklist.md` stay
NOT PERFORMED.

## 11. Remaining limitations

1. **Email delivery needs credentials.** Until RESEND_API_KEY and EMAIL_FROM are added to the preview environment, account registration and password reset on the preview cannot send real emails (the UI shows the clear server message). All auth flows were verified locally with the dev outbox transport.
2. **The new build is not deployed to Sites.** The live preview is still build 2026.12.19-1; the hardening build 2026.12.19-2 is built and tested locally. Deploy it to preview only with your approval, then re-run the browser smoke test on the preview URL.
3. **Offline is proven on desktop Chrome only.** `scripts/offline-tests.mjs` stops the local Worker after load and passes all 8 checks. Real phones, iOS Safari and installed (home-screen) mode are still not tested; use the device checklist before claiming offline support there.
4. **Production is not promoted.** It stays on 2026.12.07-5 (device-only) until approval and after the production email secrets are set.
5. **No physical-device, Safari, Firefox or Edge testing.** Only Chrome and Chromium were exercised.
6. **No clinical, pharmacist or regulatory review; no real-world pilot.**
7. **PBKDF2 100,000 iterations** (Workers Web Crypto limit); no 2FA; account deletion requires the password.
8. **Resend sender/domain must be verified** for reliable delivery to arbitrary addresses (Resend test senders only deliver to the account owner).
9. **PWA service worker** caches no pages and has no background sync; /offline.html is a static fallback file.
10. **D1 free-tier limits** apply (storage/reads/writes per month). Logs are minimal by design; there is no admin dashboard.
11. **QR poster** still encodes the Production URL and prints the old build label 2026.12.07-5 / v1.0.2; regenerate with node scripts/make-qr-poster.mjs after promotion if a new poster is needed.
12. **Old migration ZIP** SWANIRMIT-EMERGENT-MIGRATION.zip remains an untracked pre-recovery snapshot and is not part of the new commit.

## 12. Manual configuration required from the owner

1. **Add email secrets to the preview environment** in Sites → KitchenCare AI → preview → Secrets:
   - `RESEND_API_KEY` — API key from resend.com (free tier is enough for low volume).
   - `EMAIL_FROM` — sender on a domain verified in Resend, e.g. `SWANIRMIT <no-reply@your-verified-domain>`.
   - Optional: `APP_ORIGIN=https://kitchencare-ai-de1ceg-preview.freebuff.site` (defaults to the request origin).
2. **Deploy the hardening build to preview** if you approve it (`bash scripts/prepare-deploy.sh`, then deploy to the preview environment). Check `/version.json` reports `2026.12.19-2`, then test register → email link → verify → login on the preview URL.
3. **Confirm production secrets and approval before any production deploy.** Do not change the production environment until you say so.
4. **For production promotion later (requires your explicit approval):**
   - Add the same secrets to the production environment.
   - Deploy `deploy/manifest.json` to the production environment with `bash scripts/prepare-deploy.sh` first.
   - Check `/version.json` and run the auth and wellness checks on the production URL.
5. **Optional:** replace `[YOUR FULL LEGAL NAME]` in `LICENSE`, and regenerate the QR poster if desired.

No paid service was purchased and no credential was created or guessed.
