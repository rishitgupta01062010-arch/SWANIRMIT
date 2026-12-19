# SWANIRMIT

**Made at Home, Crafted with Purpose!**

SWANIRMIT is a safety-first, kitchen-wellness web and mobile app built with Expo and React Native. It helps people explore simple, traditional, kitchen-based preparations using ingredients they already have at home — with honest safety guidance, and with an explicit refusal to suggest a preparation when a warning sign is present.

The app is free to use. No account is needed: device-only mode keeps everything in the visitor's browser or device. An optional account keeps saved checks, the kitchen list and a display name with the visitor's email.

- **Live app (Production):** https://kitchencare-ai-de1ceg.freebuff.site (build `2026.12.07-5` until the owner approves promotion)
- **Staging preview (new accounts build):** https://kitchencare-ai-de1ceg-preview.freebuff.site — build `2026.12.19-1`
- **Last tagged release:** v1.0.2 — see `RECOVERY_REPORT.md` for the recovery upgrade
- **Licence:** MIT (see [LICENSE](LICENSE))

---

## Why it exists

Households already share home remedies. What is usually missing is the safety layer: which ingredient suits whom, which warning sign means stop, and what is traditional practice rather than medical evidence. SWANIRMIT adds that layer instead of adding more claims.

The app is deliberately conservative. It does not diagnose, treat, cure, prescribe, change medication, or replace professional care. Traditional use is described as traditional use — not as proven medical evidence.

## Visual overview

The application is mobile-first, with a warm cream, forest-green and lotus-pink identity, a serif display face for headings, and a single-column layout that also works on desktop.

| Screen | What it shows |
| --- | --- |
| Welcome | Logo, tagline, the safety promise, a one-tap **Start a wellness check**, an optional display name, a shared-device clear control, and a short privacy notice |
| Home | Kitchen summary, kitchen potential (ready / one ingredient away), recent checks, and a judge walkthrough entry |
| Questionnaire | 8–9 guided steps: warning signs, symptoms, headache red flags, timeline, severity, age, allergies, context, medication |
| Results | Care level A–D, comfort and first-aid guidance, up to three matched preparations with cautions, or an explicit withholding explanation |
| Kitchen | Fifteen everyday ingredients across categories, search, and a live "what is ready" calculation |
| Ingredient & preparation pages | Household uses, traditional context, storage, cautions, servings, measurements, ingredient-prep diagrams, and guided preparation mode |
| Ask SWANIRMIT | A local, hand-written assistant for amounts, steps, cooking terms and storage — no network call, no model |
| Account | Optional real email/password account: register, verify email, log in, forgot/reset password, export data, delete account |
| History & Profile | Saved check summaries (device-only or account), privacy notes, data controls, build identity, and a safe asset refresh |

Screenshots are not stored in this repository because the interface changes between releases; open the live app to see the current build.

## Features

- **Safety-first triage.** Emergency warning signs, headache red flags, fever in a baby under three months, a severity of "Severe", and symptoms lasting more than a week all withhold kitchen preparations.
- **Allergy-aware matching.** A preparation is excluded when an entered allergy names one of its required ingredients.
- **Deterministic recommendation engine.** Every journey returns either a preparation or Immediate Comfort & Care guidance — never an empty screen. No AI, no network, no API key.
- **Honest knowledge labels.** Every claim is tagged as traditional use, food and comfort, or general wellness information.
- **Private by default.** Without an account, answers, history, kitchen list and an optional display name live only in the browser/device storage. No email is required.
- **Optional secure accounts.** Real email/password registration with email verification, login/logout, password reset, per-user data isolation, data export and account deletion. Sessions use HttpOnly cookies; passwords use PBKDF2-SHA256; user data is stored in a D1 database scoped by session user id.
- **Shared-device control.** One confirmed action removes saved checks and unfinished answers, without touching unrelated browser data.
- **Cross-platform.** One Expo Router codebase for iOS, Android and the web; the public site is a static export.
- **Accessibility-minded.** Labelled controls, checked/selected states, 44 px touch targets, and a contrast-checked palette.

## Technology stack

| Layer | Choice |
| --- | --- |
| Framework | Expo SDK 58, React Native 0.88, React 19, TypeScript |
| Routing | Expo Router (file-based routes in `src/app`) |
| Storage | `@react-native-async-storage/async-storage` (local storage on web) |
| UI | React Native primitives + `react-native-web`; custom design tokens in `src/constants/design.ts` |
| Safety engine | Hand-written deterministic rules in `src/lib/wellness-engine.ts` |
| Content | Ingredient and preparation libraries in `src/lib/` |
| Web hosting | Static `expo export` output + account API served by a Cloudflare Worker (`deploy/web-worker.js`, `deploy/api.js`) |
| Account backend | Cloudflare D1 (SQLite) database, PBKDF2-SHA256 passwords, HttpOnly cookie sessions, expiring email tokens, D1-backed rate limits |
| Email | Resend HTTP API when `RESEND_API_KEY` + `EMAIL_FROM` are configured; local dev outbox for tests |

There is no analytics SDK and no AI provider. Wellness matching and Ask SWANIRMIT stay local and deterministic.

## Project structure

```
src/
  app/                  Expo Router screens (welcome, home, questionnaire, results, kitchen, history, profile, demo)
  components/           Shared UI: cards, buttons, logos, immediate-care panel, assistant
  context/              Local storage provider, draft lifecycle, check history
  lib/                  wellness-engine.ts, ingredient-library.ts, recipe guides, kitchen assistant
  constants/            Design tokens and build identity
  services/             Future AI-backend boundary (currently reports "local only")
assets/                 App icons, splash and logo
deploy/                 Cloudflare Worker + deployment manifest
docs/                   Competition pack, teacher handoff, readiness report
scripts/                Engine tests, mismatch reproduction, deploy staging, version writer, handoff ZIP
```

## Local development

Requirements: Node.js 22.18 or newer and npm. Full instructions (including the local account API with Wrangler + D1) are in [SETUP.md](SETUP.md).

```bash
npm ci
npx expo start          # then press w for web, a for Android, i for iOS (macOS)
```

Useful single commands:

```bash
npx expo start --web           # run the web build in a browser
npx expo export --platform web # produce the static site in ./dist
```

The app needs no environment variables and no secrets. If you later add a backend, keep its keys server-side only.

## Release materials

- [QR poster](release/materials/swanirmit-qr-poster.png) — print-ready A4 poster encoding
  the Production URL. Regenerate and re-verify with `node scripts/make-qr-poster.mjs`.
- [Physical device test checklist](docs/14-physical-device-test-checklist.md) — what the
  teacher runs on a real iPhone/Android. Physical-device testing is **NOT PERFORMED**
  by the developer and is marked NOT PERFORMED in that checklist.

## Testing

```bash
node scripts/engine-tests.mjs   # safety and coverage suite — must exit 0
node scripts/state-regression-tests.mjs # questionnaire state and restored draft
node scripts/questionnaire-matrix-audit.mjs # full questionnaire matrix
node scripts/journey-tests.mjs  # required mild/emergency/post-emergency journeys
npx tsc --noEmit                # type check
npx expo lint                   # lint
npx expo export --platform web  # production build

# Real Worker + local D1 tests (after bash scripts/prepare-deploy.sh):
node server-tests/run-api-tests.mjs  # auth, sessions, isolation, reset, deletion
node scripts/browser-tests.mjs       # real headless Chrome UI journeys + layout + account flow
```

At the v1.0.2 release the engine suite passed **28,201 of 28,201 checks across 27,360 journeys**, the matrix audit passed **19,205 combinations**, and the state suite passed **95 checks**. They fail the run if any mild journey returns nothing, any emergency shows a preparation, or an emergency draft leaks into a later check.

The QR poster generator (`node scripts/make-qr-poster.mjs`) also decodes its own output with jsqr and fails if the decoded URL differs from the Production URL.

## Deployment (static web)

```bash
bash scripts/prepare-deploy.sh   # exports, stages deploy/public, writes version.json
```

Deploy the staged `deploy/` folder (Worker + static assets). The Worker serves HTML with `no-store`, hashed assets as immutable, and exposes `/version.json` so the running build can be checked:

```bash
curl https://kitchencare-ai-de1ceg.freebuff.site/version.json
```

`deploy/public/` is generated and is not committed.

## Privacy

- **Device-only by default.** No account, email, phone number or password is required. Answers, finished summaries, the kitchen list and an optional display name stay in the browser/device storage. Nothing is uploaded in this mode.
- **Optional account.** If a visitor creates an account, their email, display name, kitchen list and short check summaries (symptom names, care level, preparation titles) are stored on the SWANIRMIT server for that account only. Unfinished answers stay in the browser. Consent is requested at registration; data export and permanent deletion are available in Profile.
- **No third-party sharing.** Answers are never sent to third-party AI or analytics services. There is no analytics or advertising code.
- **Isolation.** Every private API query is scoped by the session user id. One account cannot read, change or delete another account's records.
- **Shared devices.** People using the same browser can see its saved checks. "Shared device? Clear saved checks" removes local saved checks and unfinished answers. Logging out removes that browser's copy of account data.
- The public site is served by Cloudflare, which may keep standard request logs and its own performance measurements. That is hosting infrastructure; the app itself contains no tracking code.

See [docs/13-competition-readiness.md](docs/13-competition-readiness.md) for the full privacy and release audit.

## Safety limitations and disclaimer

**SWANIRMIT is wellness education, not a medical device.** It does not diagnose, assess emergencies, prescribe medicine or doses, or replace a qualified clinician. It has **not** been clinically validated, medically reviewed or approved by any health authority, and no user pilot has been run.

- Content is hand-written and has not been reviewed by a clinician or pharmacist.
- The matching is intentionally small and does not attempt complete interaction checking, clinical triage or medical-record storage.
- If symptoms are severe, persistent or worsening, seek professional care rather than relying on a kitchen preparation.
- Emergency warning signs always take priority and stop home suggestions.

Do not present this project as clinically validated or medically approved.

## Contributing

Contributions are welcome — especially reviewed ingredient content, accessibility fixes, translations and tests.

1. Open an issue describing the change (for safety-related content, include sources).
2. Fork the repository and create a branch.
3. Keep the design language and the safety-first tone.
4. Run `node scripts/engine-tests.mjs`, `npx tsc --noEmit` and `npx expo lint`.
5. **Never weaken an emergency, allergy, age or pregnancy rule to make a result appear.** If a behaviour changes, update the engine tests in the same pull request.
6. Do not add analytics, tracking, cloud storage of health answers, or client-side secrets.
7. Open a pull request explaining the user-facing effect and the tests you ran.

Safety-critical text (warning signs, allergy/age/pregnancy/medicine notes) will only be accepted in a new language after a fluent human review.

## Future development

- Hindi and additional Indian languages, gated on human review of safety-critical strings.
- Clinician and pharmacist review of the ingredient and preparation content.
- A measured pilot with pre-registered indicators — not an adoption or health-outcome claim.
- A reviewed, versioned offline pack with a visible "last updated" date.
- An optional server-side assistant with red-flag triage, rate limits and audit logging; the on-device urgent-routing rules must remain authoritative.

## Licence

MIT — see [LICENSE](LICENSE). The copyright line contains a placeholder; the repository owner should replace `[YOUR FULL LEGAL NAME]` with their legal name.

SWANIRMIT, its name, logo and tagline belong to the project owner.
