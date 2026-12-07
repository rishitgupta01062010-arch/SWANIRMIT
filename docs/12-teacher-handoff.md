# SWANIRMIT — teacher handoff and access guide

This project is an Expo / React Native app that also exports to a static website
(`expo export --platform web`). Everything needed to open, run, test and publish it
is in the source ZIP: `swanirmit-source-handoff.zip`.

## 1. What is in the ZIP

| Path | What it is |
| --- | --- |
| `src/` | All application source: screens, the deterministic safety engine, the ingredient library, design tokens, local storage context |
| `assets/` | Icons, splash image, logo |
| `docs/` | Competition pack: judge audit, business model, budget, pilot design, demo script, 12-slide presentation, judge questions, founder pitch, coverage report, clinical review pack, usability pilot, this guide |
| `scripts/` | Engine test suite, reproduction test, deploy preparation, build/staging helpers |
| `deploy/` | Web worker that serves the static export, plus its manifest |
| `app.json`, `package.json`, `package-lock.json` | Expo/app configuration and the exact dependency lockfile |
| `tsconfig.json`, `eslint.config.js` | TypeScript and lint configuration |
| `README.md`, `COMPETITION.md`, `PROGRESS.md` | Product README, competition summary, build/audit progress log |

Deliberately **not** included: `node_modules/`, `.expo/`, `dist/`, `deploy/public/`
(the generated build), screenshots, and any local environment or credential files.
Nothing in the ZIP contains API keys, tokens or passwords — the app makes no network
calls at all and has no backend or AI key.

## 2. Open and run it

Requirements: Node.js 20 or newer. On Windows, plain PowerShell or Git Bash works.

```bash
npm install          # installs exactly the versions in package-lock.json
npx expo start       # then press w for web, or scan the QR with Expo Go
```

Useful single commands:

```bash
npx expo start --web        # run in a browser
node scripts/engine-tests.mjs   # safety/coverage test suite (must exit 0)
npx tsc --noEmit            # type check
npx expo lint               # lint
npx expo export --platform web  # build the static site into ./dist
```

## 3. Where the safety logic lives

- `src/lib/wellness-engine.ts` — the deterministic rules engine. It is not AI and
  makes no network requests. Emergency warning signs, headache red flags, fever in a
  baby under 3 months, a severity of "Severe" and a duration over a week all withhold
  kitchen preparations.
- `scripts/engine-tests.mjs` — 28,000+ assertions over ~27,000 journeys. It fails the
  run if any mild journey returns nothing or any emergency shows a preparation.
- `scripts/repro-mismatch.mjs` — reproduces the reported cough/sneezing/sore-throat
  scenario and prints the exact level and suggestions.

Changing the engine means changing those tests too. Do not weaken an emergency rule.

## 4. How to publish an update

```bash
bash scripts/prepare-deploy.sh   # exports, stages deploy/public, writes version.json
```

Then deploy the staged `deploy/` folder (worker + static assets + `version.json`).
After publishing, open `/version.json` on the live URL: it returns the build ID and
date that URL is actually running.

## 5. Access options (read this before choosing)

- **Google Drive (recommended, simplest):** the owner uploads
  `swanirmit-source-handoff.zip` to a Drive folder and shares the *folder* with the
  teacher's Google account as **Editor**. The teacher downloads the ZIP, unzips it
  locally and works in their own editor. This is file sharing, **not** live
  collaborative coding: two people editing at the same time will overwrite each
  other's ZIPs, and nothing syncs automatically.
- **Git (best for real collaboration, optional):** create a private repository, push
  this source, and invite the teacher as a collaborator with write access. Do not put
  any token or password in the repository or in chat. This project currently has no
  git remote configured, so this is a new step, not an existing setup.
- **Live co-editing in this workspace:** not available here — there is no invitation
  or shared-workspace feature for this project. The ZIP is the supported handoff.

Do not share `node_modules`, the build output, or any file with a personal credential.
