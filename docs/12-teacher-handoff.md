# SWANIRMIT — teacher handoff and access guide

**Deployed build:** `2026.12.07-5` · **GitHub release:** `v1.0.2` · **Production URL:** https://kitchencare-ai-de1ceg.freebuff.site

This guide is for the teacher who will use SWANIRMIT in class. You do **not** need the
source code, the Expo Go app, a developer's laptop, a backend, or any account to use the
public app. It is an ordinary HTTPS website.

---

## 1. Open SWANIRMIT on an iPhone (Safari)

1. Unlock the iPhone and open **Safari**.
2. Type (or paste) this address in the address bar and tap **Go**:

   `https://kitchencare-ai-de1ceg.freebuff.site`

3. The welcome screen appears with the SWANIRMIT logo and the buttons
   **“Start a wellness check”**, **“Add a display name (optional)”** and
   **“Shared device? Clear saved checks”**.
4. Tap **Start a wellness check** to begin. There is no sign-in, no email and no password.
5. Answer the short questionnaire and tap through to the result. The result screen shows
   the comfort plan, any kitchen options, and the safety notes for the answers given.

The app works on the iPhone's mobile data as well as school Wi-Fi; it needs an internet
connection only to load, because everything is hosted on Cloudflare's network.

## 2. Add SWANIRMIT to the iPhone Home Screen (optional)

This gives a one-tap icon, like an app, and opens the same public website.

1. Open `https://kitchencare-ai-de1ceg.freebuff.site` in **Safari** (this must be Safari;
   Chrome on iOS cannot add Home Screen icons).
2. Tap the **Share** button (the square with an arrow pointing up) in the toolbar.
3. Scroll the share sheet and tap **Add to Home Screen**.
4. Keep the suggested name “SWANIRMIT” (or type your own) and tap **Add**.
5. The SWANIRMIT icon now appears on the Home Screen. Opening it loads the live site.

This is a bookmark-style icon, not an App Store install. It always opens the current
published version; there is nothing to update by hand.

## 3. Students and judges using it independently

- Each student or judge opens the same URL on **their own phone**, or scans the printed
  QR code, which must encode exactly:

  `https://kitchencare-ai-de1ceg.freebuff.site`

- Nothing needs to be installed, and no account, email or phone number is requested.
- Each phone keeps its own saved checks. One student cannot see another student's
  history on a different phone/browser.
- The first screen offers **Start a wellness check** directly, so a visitor never has to
  create a "demo profile" to reach the real questionnaire.
- A short **“Privacy, in short”** card sits on the welcome screen, before a visitor starts.

**Check before the session:** open `/version.json` on the URL and confirm
`"buildId": "2026.12.07-5"`. The Profile tab also shows Build, Channel and Address.

## 4. Privacy — what the app stores, and what it does not

- **No compulsory account, email, phone number or password.** The optional display name
  and email are only cosmetic labels on that device; the email is never sent anywhere.
- **No central database of health answers.** Answers, the finished check summary, the
  kitchen list and the optional profile are kept in the browser's local storage on that
  device. Nothing is uploaded, and there is no backend or AI service in this build.
- **Saved information is not automatically shared with the project owner.** The owner
  cannot see a visitor's answers or history; there is no admin view.
- **Shared-device limitation:** people using the **same browser on the same device** can
  see the same saved checks. If a phone is passed between students, the previous
  student's history is visible until it is cleared.
  - Clear it from the welcome screen: **“Shared device? Clear saved checks”** →
    confirm **“Clear saved checks”**. This removes the saved check summaries **and** any
    unfinished answers. It does not touch the kitchen list, the optional display name,
    or any other website's data.
  - Or open **History → Clear history** to remove only the saved summaries.
- **Hosting telemetry is separate from app data.** The site is served by Cloudflare,
  which may keep standard request logs and its own performance measurements (IP address,
  browser, time). The app itself adds no analytics, advertising or tracking code, and no
  health answers leave the device.

## 5. What is in the source ZIP

`swanirmit-source-handoff.zip` — full source, for the teacher only. It is not needed to
use the public app.

| Path | What it is |
| --- | --- |
| `src/` | All application source: screens, the deterministic safety engine, ingredient library, design tokens, local storage context |
| `assets/` | Icons, splash image, logo |
| `docs/` | Competition pack: judge audit, business model, budget, pilot design, demo script, presentation, judge questions, founder pitch, coverage report, clinical review pack, usability pilot, this guide, readiness report |
| `scripts/` | Engine test suite, mismatch reproduction, deploy preparation, version writer, local server, handoff ZIP builder |
| `deploy/` | The web worker that serves the static export, plus its manifest (no generated build) |
| `app.json`, `package.json`, `package-lock.json` | Expo configuration and the exact dependency lockfile |
| `tsconfig.json`, `eslint.config.js` | TypeScript and lint configuration |
| `README.md`, `COMPETITION.md`, `PROGRESS.md` | Product README, competition summary, build/audit log |

Deliberately **excluded**: `node_modules/`, `.expo/`, `dist/`, `deploy/public/` (generated
build), screenshots, `.env` files, and any credential or token. The app makes no network
calls with a key, and the project has no API secret.

## 6. Open and run the source (only if you want to)

Requirements: Node.js 20 or newer.

```bash
npm install                     # exact versions from package-lock.json
npx expo start                  # press w for the web version
node scripts/engine-tests.mjs   # safety suite, must exit 0
node scripts/state-regression-tests.mjs   # questionnaire state, must exit 0
node scripts/questionnaire-matrix-audit.mjs # full matrix, must exit 0
npx tsc --noEmit
npx expo lint                   # lint
npx expo export --platform web  # static build into ./dist
```

## 7. Where the safety logic lives

- `src/lib/wellness-engine.ts` — the deterministic rules engine. Not AI, no network.
  Emergency warning signs, headache red flags, fever in a baby under 3 months, severity
  “Severe”, a duration over a week, allergies and infant honey risk all change or
  withhold kitchen preparations.
- `scripts/engine-tests.mjs` — 28,201 assertions across 27,360 journeys. It fails the run
  if any mild journey returns nothing or any emergency shows a preparation.
- `scripts/questionnaire-matrix-audit.mjs` — all 19,205 questionnaire combinations.
- `scripts/state-regression-tests.mjs` — 95 checks on questionnaire state, result routing
  and the restored-draft behaviour.

Changing the engine means changing those tests too. Never weaken an emergency rule.

## 8. Publishing an update (owner only)

```bash
bash scripts/prepare-deploy.sh   # exports, stages deploy/public, writes version.json
```

Then deploy the staged `deploy/` folder (worker + static assets + `version.json`) and open
`/version.json` on the live URL to confirm the build ID it is really running.

## 9. Honest limitations

- **No physical phone was available.** iPhone steps above follow standard Safari
  behaviour, and the Android steps mirror them; but this build was tested in a 390×844
  mobile Chromium viewport and over the public HTTPS URL, not physically on iOS Safari
  or Android Chrome. Device-specific results must be marked NOT PERFORMED by the teacher
  until they run the checklist.
- **Restored answers:** refreshing while on a result now re-offers the previous answers
  when the questionnaire is reopened, instead of starting blank. This was fixed in
  build `2026.12.07-5`.
- **No clinical validation and no real-world pilot has taken place.** SWANIRMIT is
  wellness education: it does not diagnose, treat, prescribe or replace medical care.
- The source ZIP is a snapshot of this release; it is not a live collaborative workspace.
