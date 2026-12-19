# SWANIRMIT — migration report (Freebuff → Emergent)

**Snapshot date:** 2026-12-19
**Source repository:** KitchenCare (local workspace `C:/Users/Rishit/KitchenCare`)
**Git state:** branch `main`, commit `d71d345`, clean working tree, tags `v1.0.0`, `v1.0.1`, `v1.0.2`
**Release:** v1.0.2 — build `2026.12.07-5`
**Production URL (reference only):** https://kitchencare-ai-de1ceg.freebuff.site
**Licence:** MIT (copyright line still contains the placeholder `[YOUR FULL LEGAL NAME]`)

> **Later note:** this is a pre-recovery source-export snapshot. After it was written, the project was recovered and upgraded with a real account API, database and staging preview (build `2026.12.19-1`). See `RECOVERY_REPORT.md` for the current state; statements below such as "no backend" describe the export snapshot only.

This package is a source migration snapshot. Nothing in the application was redesigned or rebuilt. The original project folder and the live deployment were not changed.

---

## 1. What the application is

SWANIRMIT is a safety-first kitchen-wellness app built with Expo and React Native, targeting iOS, Android and the web. A visitor answers a short questionnaire. A deterministic rules engine then returns a care level (A–D), comfort and first-aid guidance, and up to three kitchen preparations from ingredients already at home — or withholds preparations when a warning sign is present. It is wellness education, not a medical device.

**No account is required.** There is **no backend, no database, no AI provider, no analytics SDK and no network call for health data**. All answers, history, kitchen inventory and the optional display name stay in local storage on the device (`@react-native-async-storage/async-storage`).

## 2. Current architecture

| Layer | Choice |
| --- | --- |
| Framework | Expo SDK 58 (`expo ~58.1.0`), React Native 0.88.1, React 19.3.0, TypeScript ~6.0.3 |
| Routing | Expo Router ~58.0.33, file-based routes under `src/app/` |
| Storage | `@react-native-async-storage/async-storage` 2.2.0 (browser local storage on web) |
| UI | React Native primitives + `react-native-web`; design tokens in `src/constants/design.ts` |
| Icons/art | Custom text glyphs and in-app art components; logo image `assets/images/swanirmit-logo.webp` |
| Safety engine | Hand-written deterministic rules in `src/lib/wellness-engine.ts` (about 80 KB) |
| Content data | `src/lib/ingredient-library.ts`, `src/lib/recipe-guides.ts`, `src/lib/kitchen-guides.ts`, `src/lib/kitchen-assistant.ts` |
| State | React Context in `src/context/app-context.tsx` (profile, inventory, history, draft) |
| Web build | Static `expo export --platform web` output into `dist/` |
| Web hosting (original) | Small Cloudflare Worker `deploy/web-worker.js` + `deploy/manifest.json` serving static assets, `/version.json`, SPA fallback and cache headers |
| Backend | None. `src/services/ai-backend.ts` is a stub that reports "Not connected — local demo rules are active." and throws on use. |

### Data flow

1. `src/app/index.tsx` (welcome) → "Start a wellness check" calls `startFreshCheck()` (clears draft and editing flag) and opens the app.
2. `src/app/questionnaire.tsx` collects warning signs, symptoms, headache red flags, duration, severity, age range, allergies, context, pregnancy and medication. `src/lib/questionnaire-state.ts` provides `BLANK_QUESTIONNAIRE`, `seedAssessment` and `toggleSymptom`.
3. `continueCheck` saves the draft via `setDraft` and navigates to `/results`.
4. `src/app/results.tsx` calls `evaluateWellness(draft, inventory)` and renders the level, guidance and matched preparations.
5. When a check finishes, `saveCheck` stores a summary in local history (last 12). Opening `results` again with the same draft does not duplicate the record.
6. Drafts are normalized on load by `normalizeDraft` in `src/context/app-context.tsx`; old records are normalized by `normalizeCheckRecord`.

## 3. Project structure (included in the ZIP)

```
.env.example                 Safe placeholder env file (no real values)
.gitignore
AGENTS.md                    Expo/agent development notes
COMPETITION.md               Competition summary
LICENSE                      MIT (placeholder legal name)
MIGRATION_REPORT.md          This report
PROGRESS.md                  Build/audit log
README.md                    Main product and developer README
SETUP.md                     Install, run, test and migration notes
app.json                     Expo app configuration
eslint.config.js             Expo ESLint flat config
expo-env.d.ts                Expo type reference (generated, kept for tsc)
package.json                 Dependency manifest and scripts
package-lock.json            Exact dependency lockfile (lockfileVersion 3)
tsconfig.json                TypeScript config with @/* and @/assets/* aliases
swanirmit-deck-preview.html  Rendered competition deck (text/HTML material)
swanirmit-deck-inspection-checkpoint.md  Deck inspection notes
.vscode/settings.json        Editor settings

assets/
  images/                    Icons, splash, favicon, logo, tab icons, app icons
  expo.icon/                 Expo icon source assets

src/
  app/
    _layout.tsx              Root Stack + AppProvider
    +html.tsx                Static web HTML shell
    index.tsx                Welcome screen (start check, optional name, clear saved checks)
    auth.tsx                 Optional local display profile (not real auth; no password/server)
    questionnaire.tsx        Guided questionnaire
    results.tsx              Care level, guidance, preparations, saved check
    ingredients.tsx          Kitchen ingredient library + search
    ingredient/[id].tsx      Ingredient detail
    recipe/[id].tsx          Preparation detail with measured steps + guided prep + Ask SWANIRMIT
    demo.tsx                 Judge/demo walkthrough
    (tabs)/_layout.tsx       Tabs: Home, Kitchen, History, Profile
    (tabs)/home.tsx          Kitchen summary, potential, recent checks
    (tabs)/inventory.tsx     "My kitchen" ingredient list
    (tabs)/history.tsx       Last 12 saved check summaries
    (tabs)/profile.tsx       Local profile, privacy notes, build ID, "Refresh app assets"
  components/
    app-ui.tsx               Screen, Card, buttons, logo, safety note, etc.
    immediate-care.tsx       Comfort/first-aid panel
    ingredient-art.tsx       Ingredient illustration + knowledge tags
    kitchen-assistant.tsx    "Ask SWANIRMIT" chat UI (local, no network)
    kitchen-guides.tsx       Measurement, ingredient prep, guide previews
    ui/                      Empty directory (no files)
  context/
    app-context.tsx          Local storage provider, draft lifecycle, history
  constants/
    build.ts                 APP_NAME, APP_VERSION, BUILD_ID, BUILD_DATE, channel label
    design.ts                Colour palette, fonts, radii, layout tokens
  lib/
    wellness-engine.ts       Deterministic safety/recommendation engine (includes symptoms, warning signs, recipes, rules)
    ingredient-library.ts    Ingredient data (about 33 KB)
    recipe-guides.ts         Step-by-step preparation guides (about 37 KB)
    kitchen-guides.ts        Measurements, ingredient prep, tips (about 14 KB)
    kitchen-assistant.ts     Local hand-written Q&A engine for amounts/steps/terms/storage
    kitchen.ts               Default inventory mapping
    questionnaire-state.ts   Blank questionnaire, seeding, symptom toggle
    refresh-app.ts           Clears HTTP caches + service workers, then reloads
  services/
    ai-backend.ts            Stub future backend boundary (unused)
  hooks/                     Empty directory (no files)

scripts/
  engine-tests.mjs           Engine safety/coverage suite
  questionnaire-matrix-audit.mjs  Exhaustive questionnaire matrix audit
  state-regression-tests.mjs Questionnaire state/draft regression suite
  repro-mismatch.mjs         Reproduction script for a reported result mismatch
  generate-review-pack.mjs   Regenerates docs/10-clinical-review-pack.md from source
  prepare-deploy.sh          Web export + staging for deploy
  write-version-json.mjs     Writes deploy/public/version.json from build.ts
  serve-dist.mjs             Local static server mirroring the Worker routing
  make-qr-poster.mjs         Generates + decodes QR poster, checks URL
  make-handoff-zip.sh        Previous handoff ZIP builder
  reset-project.js           Expo starter reset script (not part of app runtime)

deploy/
  manifest.json              Cloudflare Worker config
  web-worker.js              Static server Worker (routing, cache headers, /version.json)

docs/
  01-judge-audit.md ... 14-physical-device-test-checklist.md
  (Competition pack, business model, roadmap, pilot, demo script, 12-slide presentation,
   judge Q&A, founder pitch, coverage, clinical review pack, usability pilot,
   teacher handoff, readiness report, device checklist)

release/materials/
  swanirmit-qr-poster.png    Print-ready QR poster for the Production URL
```

## 4. Features present

- **Welcome screen:** start a wellness check, optional display name, shared-device clear (history + draft), privacy card.
- **Questionnaire:** warning signs, symptoms, headache red flags, timeline, severity, age range, allergies, context, pregnancy, medication.
- **Wellness decision engine:** levels A (mild/comfort), B (clinician evaluation for severe or prolonged cases), C (emergency warning signs), D guidance categories; universal comfort/self-care fallback so no journey is blank.
- **Safety rules preserved:** emergency warning signs, headache red flags, fever in a baby under 3 months, "Severe" severity, duration over a week, allergy exclusion, infant honey risk, pregnancy/medication notes, explicit withholding with first-aid guidance.
- **Results:** care level, immediate comfort and care, up to 3 matched preparations with cautions, withheld explanation, "what you told us" summary, saved to local history once per draft.
- **Kitchen:** ingredient library with categories and search, "my kitchen" toggles, "ready / one ingredient away" potential.
- **Ingredient and preparation pages:** household uses, traditional context, storage, cautions, servings, measured steps, ingredient prep diagrams, guided preparation mode.
- **Ask SWANIRMIT:** local hand-written assistant for amounts, steps, cooking terms and storage. No model, no network.
- **History:** last 12 local check summaries, clear history.
- **Profile:** optional local display name/email (display only), privacy notes, build identity, manual "Refresh app assets" (clears HTTP cache and service workers, keeps local data).
- **Demo/judge walkthrough:** `src/app/demo.tsx`.
- **Build identity:** `/version.json` via deploy script plus Profile screen; current ID `2026.12.07-5`.

## 5. Existing backend integrations

There are none. No API keys, no database, no auth server, no analytics, no cloud storage of health answers. The app makes no health-data network requests. `src/services/ai-backend.ts` is an unused typed stub for a future server-side AI boundary.

The original public site is hosted on Cloudflare. Cloudflare may keep standard hosting request logs and performance data; that is infrastructure, not application code. The app itself contains no analytics or tracking.

## 6. Tests and verification

Run during packaging on the original project (Node 26.14.0, npm 11.21.3):

| Check | Result |
| --- | --- |
| `node scripts/engine-tests.mjs` | PASSED 28,201 of 28,201 checks across 27,360 journeys and 19 symptoms |
| `node scripts/questionnaire-matrix-audit.mjs` | PASSED all safety assertions across 19,205 questionnaire combinations |
| `node scripts/state-regression-tests.mjs` | PASSED 95 state checks |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |

The ZIP was also extracted to a clean temporary directory, installed with `npm ci`, and re-tested. Results are in the delivery message.

The test scripts import `src/lib/*.ts` directly using Node's built-in TypeScript type stripping. This needs Node 22.18+ (or 23.6+). The `README.md` says "Node.js 20 or newer", which is enough for the app but not for the test scripts. `SETUP.md` gives the accurate requirement.

## 7. Known limitations and issues found (not changed, to preserve the snapshot)

1. **Hardcoded Windows paths in three scripts:**
   - `scripts/prepare-deploy.sh` line 6: `PROJECT_DIR="C:/Users/Rishit/KitchenCare"`
   - `scripts/make-handoff-zip.sh` line 8: `ROOT="C:/Users/Rishit/KitchenCare"`
   - `scripts/make-qr-poster.mjs` has the Production URL and writes to a fixed project path.
   These will fail on Linux/macOS or another folder until the path is changed to the project directory. This does not affect app runtime or the three test scripts.
2. **Stale build reference in `docs/13-competition-readiness.md`:** it says build `2026.12.07-2`, but the deployed release and `src/constants/build.ts` are `2026.12.07-5`. Historical content in other docs may also mention older builds.
3. **No physical-device testing:** verification was done in a desktop Chromium viewport and over the public HTTPS URL, not on a physical iPhone or Android device. `docs/14-physical-device-test-checklist.md` is marked NOT PERFORMED.
4. **No clinical validation or real-world pilot:** content is hand-written and has not been reviewed by a clinician or pharmacist.
5. **`auth.tsx` is not real authentication:** it is an optional local display profile with no password and no server. It is kept for the demo flow.
6. **Empty directories:** `src/hooks/` and `src/components/ui/` have no files.
7. **No `test` script in `package.json`:** tests are run directly with `node scripts/...`. The `reset-project.js` script is leftover Expo starter tooling and is not used by the app.
8. **Hosting coupling:** `/version.json`, SPA mapping and cache headers are implemented in `deploy/web-worker.js`. Another host must reproduce that behavior, or the app still works but without `/version.json`.
9. **Preview site is intentionally older:** the old Preview deployment was not synced to Production. It is outside this package.
10. **Offline/caching:** there is no automatic service worker. The Profile screen has a manual "Refresh app assets" action.
11. **Excluded generated/presentation files:** `node_modules/`, `.expo/`, `dist/`, `deploy/public/`, `.git/`, local agent folders, `docs/screenshots/` (ignored working screenshots), root `swanirmit-deck-*.png` renders, and the older `swanirmit-source-handoff.zip` and deploy snapshot folder. The rendered deck HTML and QR poster ARE included.
12. **Expo SDK 58 is new:** package versions are pinned in `package-lock.json`. Use `npm ci` and check `npx expo-doctor` if installing later.

## 8. Security audit of this package

- No `.env`, `.env.local`, private keys, certificates, keystores, provisioning profiles, tokens or passwords were found in the project.
- No password-based login, API key or authentication secret exists in the code.
- No personal user data, real user records or central database dump was found.
- `.env.example` contains placeholder names and example formats only.
- `LICENSE` contains a placeholder legal name; replace it with the owner's legal name when appropriate.
- The QR poster encodes only the public Production URL.
- Git history and tags were not rewritten. Nothing was deployed.

## 9. Suggested migration path on Emergent

1. Extract the ZIP and run `npm ci` (Node 22.18+).
2. Run the three test scripts, `npx tsc --noEmit`, `npx expo lint` and `npx expo export --platform web`.
3. Keep `src/lib/wellness-engine.ts` and the scripts directory as the safety source of truth. Do not weaken emergency, allergy, age or pregnancy rules.
4. Decide the new hosting model. For static hosting, serve `dist/` with SPA fallback and no-store HTML caching; move `version.json` generation into the new build if wanted.
5. If a backend is added later, keep credentials server-side only and do not send health answers to the cloud without an explicit product and privacy decision.

Questions that need the owner's decision are not blockers for this export: new hosting target, whether to keep the Cloudflare Worker, whether to update the stale docs/13 report, and whether to fix the hardcoded script paths.
