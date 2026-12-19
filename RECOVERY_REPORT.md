# SWANIRMIT — recovery, security upgrade and web rebuild report

**Date:** 2026-12-19
**Implementation commit:** `07ae7e0` on `main` (pushed to GitHub; history and tags `v1.0.0`, `v1.0.1`, `v1.0.2` preserved)
**Staging build:** `2026.12.19-1`, app version `1.1.0`
**Production (unchanged):** https://kitchencare-ai-de1ceg.freebuff.site — still build `2026.12.07-5`
**Staging preview:** https://kitchencare-ai-de1ceg-preview.freebuff.site — now build `2026.12.19-1`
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

1. **"Level C for almost every mild case" (reported earlier).** On current `main` (`d71d345`) it was **not reproducible**. Root cause in history was fixed in earlier releases `2026.12.07-3` (stale emergency answers carried between checks) and `2026.12.07-5` (restored answers reopened on back). Verified now with 93 new journey checks and 23 real-browser checks: mild cough/sore throat/headache → Level A; seizure, severe breathing difficulty, chest pain → Level C; fresh mild cough immediately after a seizure check → Level A; all 8 warning signs and 7 headache red flags still → Level C. Emergency rules were not weakened.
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
| `node server-tests/run-api-tests.mjs` | **PASSED 11 / 11** API tests |
| `node scripts/browser-tests.mjs` | **PASSED 23** browser checks (real headless Chrome) |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |
| `npx expo export --platform web` | exit 0 |
| Preview HTTPS smoke (Chrome: mild cough → Level A, no overflow, register shows clear server message, 0 page errors) | Passed |

Required journeys in the real browser UI: mild cough today → Level A; mild sore throat today → Level A; mild headache no red flags → Level A (non-emergency); seizure → Level C; severe breathing difficulty → Level C; chest pain → Level C; fresh mild cough immediately after an emergency check → Level A. Account journeys: new registration, email verification link, login, mild check, history persistence, browser refresh, logout/login, password reset, account deletion, cross-account isolation.

## 8. Browser and device testing results

- **Tested:** installed Google Chrome (headless) at viewports 320×640, 390×844, 768×1024 and 1280×800 for `/`, `/home`, `/questionnaire`, `/inventory`, `/history`, `/profile`, `/ingredients`, `/auth`, `/recipe/...`, `/results`: no horizontal overflow, 0 uncaught page errors. Full guest and account flows on local Worker + D1. Preview URL smoke test on Chrome.
- **Not tested:** physical iPhone/iPad or Android devices; Safari, Firefox and Edge were not run (only Chromium/Chrome). Touch interactions were not tested on a real touch device. No clinical review or user pilot was run.

## 9. Production and staging URLs

- **Production (unchanged):** https://kitchencare-ai-de1ceg.freebuff.site — `/version.json` still reports `2026.12.07-5`. It was not replaced.
- **Staging preview (new):** https://kitchencare-ai-de1ceg-preview.freebuff.site — `/version.json` reports `2026.12.19-1`; `/api/health` is live; API 401/503 checks behave as described.
- Preview is public (it was already published). Promotion of production waits for the owner's explicit approval.

## 10. GitHub commit and release information

- **Commit pushed:** `07ae7e0` — "Add secure accounts API, PWA, responsive web fixes and tests" on `main` (fast-forward from `d71d345`, no force push).
- **Tags preserved:** `v1.0.0`, `v1.0.1`, `v1.0.2` unchanged. A local backup tag `checkpoint-pre-recovery-2026-12-19` exists (not pushed). No GitHub release was changed or created.
- **Backup:** `backups/swanirmit-pre-recovery-2026-12-19.tar.gz` (gitignored) + the checkpoint tag.

## 11. Remaining limitations

1. **Email delivery needs credentials.** Until `RESEND_API_KEY` and `EMAIL_FROM` are added to the preview environment, account registration/password reset on the preview cannot send real emails (the UI shows the clear server message). All auth flows were verified locally with the dev outbox transport.
2. **Production is not promoted.** It stays on `2026.12.07-5` (device-only) until approval and after the production email secrets are set.
3. **No physical-device, Safari, Firefox or Edge testing.** Only Chrome/Chromium was exercised.
4. **No clinical, pharmacist or regulatory review; no real-world pilot.**
5. **PBKDF2 100,000 iterations** (Workers Web Crypto limit); no 2FA; account deletion requires the password.
6. **Resend sender/domain must be verified** for reliable delivery to arbitrary addresses (Resend test senders only deliver to the account owner).
7. **PWA service worker** is network-first with offline fallback only; there is no background sync.
8. **D1 free-tier limits** apply (storage/reads/writes per month). Logs are minimal by design; there is no admin dashboard.
9. **QR poster** still encodes the Production URL and prints the old build label `2026.12.07-5` / `v1.0.2`; regenerate with `node scripts/make-qr-poster.mjs` after promotion if a new poster is needed.
10. **Old migration ZIP** `SWANIRMIT-EMERGENT-MIGRATION.zip` remains an untracked pre-recovery snapshot and is not part of the new commit.

## 12. Manual configuration required from the owner

1. **Add email secrets to the preview environment** in Sites → KitchenCare AI → preview → Secrets:
   - `RESEND_API_KEY` — API key from resend.com (free tier is enough for low volume).
   - `EMAIL_FROM` — sender on a domain verified in Resend, e.g. `SWANIRMIT <no-reply@your-verified-domain>`.
   - Optional: `APP_ORIGIN=https://kitchencare-ai-de1ceg-preview.freebuff.site` (defaults to the request origin).
2. **Redeploy preview** only if Sites does not apply secrets to the running Worker automatically, then test register → email link → verify → login on the preview URL.
3. **For production promotion later (requires your explicit approval):**
   - Add the same secrets to the production environment.
   - Deploy `deploy/manifest.json` to the production environment with `bash scripts/prepare-deploy.sh` first.
   - Check `/version.json` and run the auth and wellness checks on the production URL.
4. **Optional:** replace `[YOUR FULL LEGAL NAME]` in `LICENSE`, and regenerate the QR poster if desired.

No paid service was purchased and no credential was created or guessed.
