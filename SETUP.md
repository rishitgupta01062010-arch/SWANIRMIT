# SWANIRMIT — install, run and test

SWANIRMIT is an Expo (React Native + Web) app. Wellness checks and Ask SWANIRMIT are local and deterministic. Optional accounts use the bundled Cloudflare Worker API (`deploy/`) with a D1 (SQLite) database.

Device-only use needs **no backend, no database and no environment variables**.

## Requirements

- **Node.js 22.18 or newer** (Node 24 LTS recommended; verified on Node 26.14). Test scripts import `.ts` files directly and need Node's built-in type stripping.
- **npm** (lockfile version 3).
- Optional: Chrome/Edge/Firefox/Safari for the web version. Android Studio or Xcode is only for native builds.

## Install dependencies

```bash
npm ci
```

## Run the app (device-only mode)

```bash
npx expo start --web     # web version in a browser
npx expo start           # dev server; press w/a/i
npx expo export --platform web   # static web build into ./dist
```

Without the API, the Account screen shows "The account server is not available on this address" and every wellness check still works with device-only storage.

## Run the full stack locally (web + real account API + local database)

```bash
bash scripts/prepare-deploy.sh          # export web build, stage deploy/public, write version.json
cd deploy
npx wrangler dev --port 8787 --ip 127.0.0.1
```

Open `http://127.0.0.1:8787`. The local Worker serves the static app, `/api/*`, and a local D1 database in `deploy/.wrangler/`.

Local development uses the `EMAIL_DEV_MODE=1` variable in `deploy/wrangler.toml`: verification and reset links are written to the local database instead of real inboxes. Read them at:

```bash
curl "http://127.0.0.1:8787/api/dev/outbox?to=you@example.com"
```

`deploy/wrangler.toml` is only for local testing. Never deploy it or set `EMAIL_DEV_MODE` in production.

## Run tests and checks

```bash
npm run test:engine      # wellness engine safety + coverage (28,201 checks)
npm run test:state       # questionnaire state and draft restore (95 checks)
npm run test:matrix      # all 19,205 questionnaire combinations
npm run test:journeys    # required journeys: mild → A, emergencies → C, fresh check after emergency
npx tsc --noEmit
npx expo lint
```

Account API tests (real Worker in Wrangler + real local D1, local dev email outbox). Requires `deploy/public` from `prepare-deploy.sh`:

```bash
npm run test:api         # registration, verification, login, sessions, isolation, reset, deletion, rate limits
```

Browser tests (real headless Chrome against the real Worker + D1; uses installed Chrome/Edge, or set `CHROME_PATH`). Requires `deploy/public`:

```bash
npm run test:browser     # UI journeys, refresh, responsive overflow at 320/390/768/1280, full account UI flow
```

All test commands exit 0 on success. `server-tests/` and `scripts/browser-tests.mjs` start and stop their own Wrangler server on a test port.

## Account API configuration (production / staging)

The API lives in `deploy/api.js` and is attached to the existing `deploy/web-worker.js`. Schema: `deploy/schema.sql` (the Worker also creates the tables on first use).

Environment variables / secrets (see `.env.example`):

| Name | Where | Purpose |
| --- | --- | --- |
| `DB` | Sites D1 binding | Persistent account database (`env.DB`). Added through the Sites storage tool; separate database for preview and production. |
| `RESEND_API_KEY` | Worker secret | Real email delivery for verification and password-reset links. |
| `EMAIL_FROM` | Worker secret | Verified sender, e.g. `SWANIRMIT <no-reply@your-domain>`. |
| `APP_ORIGIN` | Worker variable/secret | Public origin used in email links (no trailing slash). |
| `EXPO_PUBLIC_API_URL` | Frontend build (optional) | Only when the API is on a different origin than the site. |

**Email integration boundary:** without `RESEND_API_KEY` and `EMAIL_FROM`, registration and password reset return a clear `email_not_configured` response. The app never pretends an email was sent. Add a Resend API key and a verified sender to finish email delivery in production.

Security behaviour:

- Passwords: PBKDF2-SHA256, 100,000 iterations, 16-byte random salt, constant-time comparison. Plaintext passwords and hashes never leave the server.
- Sessions: random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` on HTTPS). Only the SHA-256 hash is stored in D1. 30-day expiry. Password reset and deletion revoke sessions.
- Isolation: every private query is scoped by the session user id. Client-supplied user ids are ignored.
- CSRF: writes reject cross-origin `Origin`/`Sec-Fetch-Site` requests.
- Rate limits: D1-backed per-IP limits for register, login, verify, resend, forgot/reset and account deletion.
- Validation: strict JSON content type, 16 KB body limit, field length and shape checks. Errors are generic; logs never include emails, passwords or wellness answers.
- Email tokens: 256-bit random, stored hashed, single use, expiring (24 h verify, 60 min reset).

## Deploy notes (Cloudflare Sites)

- Site: **KitchenCare AI**. Preview environment has its own D1 binding `DB`.
- `deploy/manifest.json` lists both Worker modules (`web-worker.js`, `api.js`) and `assetsDirectory: ./public`.
- Build with `bash scripts/prepare-deploy.sh`, then deploy the manifest to an environment.
- Production is **not** replaced by this change until the owner explicitly approves it.
- `deploy/web-worker.js` serves HTML with `no-store`, hashed assets as immutable, `/version.json` with `no-store`, and security headers. The service worker (`public/sw.js`) is network-first for pages and never caches `/api/`.

## Where the safety logic lives

- `src/lib/wellness-engine.ts` — deterministic rules engine (no AI, no network).
- `scripts/engine-tests.mjs`, `scripts/questionnaire-matrix-audit.mjs`, `scripts/state-regression-tests.mjs`, `scripts/journey-tests.mjs` — safety assertions.
- `src/lib/kitchen-assistant.ts` — rule-based Ask SWANIRMIT.

Never weaken an emergency, allergy, age or pregnancy rule.
