# SWANIRMIT — competition readiness report (2026-12-07)

## 1. Root cause of the owner/teacher result mismatch

The engine is **not** the cause. The reported answers (cough + sneezing + sore throat,
moderate, today, milk allergy, no warning signs) produce **Level A** with three
preparations — on the current source, in the freshly built app, and in the currently
deployed bundle, whose compiled gate is `'Severe' === severity`. No committed version
of the engine has ever withheld for "Moderate".

Two concrete code mechanisms produced "red on one phone, green on the other":

1. **The result screen renders whatever draft is stored on that device.**
   `src/app/results.tsx` evaluates `draft` from `AppContext`, and the draft is persisted
   in AsyncStorage. A restored Safari tab, a browser Back into `/results`, or opening
   `/results` directly re-shows the *previous* result — including an earlier emergency
   answer. Nothing recorded when the draft was created, and nothing on screen marked it
   as old, so an old result was indistinguishable from a fresh one.
2. **The selected warning sign was invisible on the result page.**
   Warning signs are tap checkboxes inside a scrolling list. One accidental touch on a
   phone adds an emergency sign, while every other answer still reads "moderate / today
   / mild" — so a red result looks impossible. The answers card listed symptoms,
   severity, duration, age and allergy, but never the warning sign that actually caused
   the emergency route.

**Version confusion (real, but separate):** the public site was running an older build.
The live bundle names were `__common-bb800ed1…` / `entry-63f66c20…`; the current build
produces `__common-0a2438ba…` / `entry-d54832c8…`. The published deployment was created
2026-12-06 09:14 UTC, while the engine and results screen changed at 20:42–20:46 local
that day. With no build indicator anywhere in the app, the owner could not see this.

The emergency rule itself is correct and was preserved unchanged.

## 2. Files changed and why

| File | Change | Why |
| --- | --- | --- |
| `src/constants/build.ts` (new) | App name, version, build ID, build date, channel label | One source of truth for the visible build identity |
| `src/app/(tabs)/profile.tsx` | "App & build" card: name, version, build ID, build date, channel (development vs published), address, plus "Refresh app assets" | Owner and teacher can confirm they run the same build; safe refresh |
| `src/lib/refresh-app.ts` (new) | Clears HTTP caches and service-worker registrations, then reloads; never touches AsyncStorage | Refresh stale assets without deleting user data |
| `src/app/results.tsx` | Shows "EMERGENCY SIGNS YOU SELECTED" and "HEADACHE RED FLAGS YOU SELECTED" chips, "Answers recorded …", and a "Change my answers" button | The exact input that caused a red screen becomes visible and editable |
| `src/app/questionnaire.tsx` | Pre-fills from the draft only when arriving via "Change my answers"; otherwise starts blank | An old or accidental selection becomes visible and removable; a fresh check never inherits it |
| `src/context/app-context.tsx` | `draftSavedAt`, `editing`, `beginEditAnswers`, `startFreshCheck`, `normalizeDraft` | Timestamped drafts; old/partial stored drafts are normalised so they cannot crash or silently change engine input |
| `src/app/(tabs)/home.tsx`, `src/app/demo.tsx`, `src/app/results.tsx` | Every "start a check" entry calls `startFreshCheck()` | Guarantees a new check opens blank |
| `deploy/web-worker.js` | HTML `no-store`/`no-cache`, hashed assets `immutable`, explicit `/version.json` | Updated JS always loads after a release; long-term caching only for immutable files |
| `scripts/write-version-json.mjs` (new), `scripts/prepare-deploy.sh` | Emit `deploy/public/version.json`; clean staging instead of partial copy | The live release is checkable at `/version.json`; staging no longer leaves stale files behind |
| `scripts/repro-mismatch.mjs` (new) | Reproduces the reported scenario plus serialization and drift variants | Reproducible cross-environment test |
| `scripts/serve-dist.mjs` (new) | Local server mirroring deployed routing | Pre-deploy verification without publishing |
| `docs/12-teacher-handoff.md` (new) | ZIP contents, run/build steps, access options | Teacher handoff |

## 3. Test results

Before: no version indicator, no timestamp on results, no visible emergency-sign chip,
`deploy/public/index.html` **missing** (the staged package could not serve `/`).

After (all run this session):

- `node scripts/engine-tests.mjs` → **28,201 / 28,201 checks, exit 0**, 27,360 journeys,
  universal actionable coverage 27,360/27,360.
- `npx tsc --noEmit` → exit 0. `npx expo lint` → exit 0.
- `npx expo export --platform web` → exit 0.
- `node scripts/repro-mismatch.mjs` → reported scenario = `level=A`, 3 suggestions,
  identical across 10 repeats and across allergy-capitalisation, empty/partial kitchen,
  and old-draft-without-`headacheWarningSigns` variants. Severe, >1 week, under-3-month
  fever and headache red flags still change the level as designed.
- Built app driven in a browser (390×844 iPhone-sized simulation, labelled a simulation):
  completed the exact 8-step flow → **Level A · MILD DISCOMFORT**, cards "Tulsi & ginger
  warm infusion", "Warm ginger & lemon sipper", "Honey & lemon warm drink"; no
  milk-containing preparation; no emergency screen; no horizontal overflow.
- Seeded emergency draft → **Level C**, "Please get emergency help now.", and the new
  "EMERGENCY SIGNS YOU SELECTED · Seizure" chip renders. Emergency routing intact.
- "Change my answers" → reopens the questionnaire with the three symptoms pre-ticked.
- "Refresh app assets" → reloads and all three user-data keys survive.
- Staged build: `/`, `/questionnaire`, `/results`, `/profile`, `/home`, `/inventory`,
  `/history`, `/demo`, `/ingredients`, `/recipe/…`, `/ingredient/…` all return 200, and
  `/version.json` returns `buildId 2026.12.07-1`.

## 4. Public deployment status

- Site: **KitchenCare AI** (`7f3b1c2e-9a41-4d6b-8f52-3c9e1a5d2b74`).
- **Preview** — published, currently serving the **older** build:
  `https://kitchencare-ai-de1ceg-preview.freebuff.site`
- **Production** — never deployed, unpublished; its URL returns 404:
  `https://kitchencare-ai-de1ceg.freebuff.site`
- The new build is staged in `deploy/` (worker + `public/` + `version.json`), **not
  deployed**. Nothing has been published.

Proposed release (needs your approval): deploy the staged build to **production** so the
teacher gets a stable URL (`https://kitchencare-ai-de1ceg.freebuff.site`) rather than a
preview URL, then verify `/version.json` and `/results` on that origin.

## 5. Does it work without the laptop or Wi-Fi?

Yes for the hosting itself: both URLs are Cloudflare-hosted HTTPS and answer from an
external network (verified from this machine, not the owner's LAN). Deep routes such as
`/recipe/ginger-lemon-sipper` and `/results` return 200 on refresh. No Expo Go, no LAN
IP and no laptop involvement is needed. The caveat is that the published URL still runs
the older build until the new one is deployed.

## 6. Teacher access

- Live collaborative editing in this workspace: **not available** — there is no
  invitation link or shared workspace to grant, and no invitation has been sent.
- Prepared handoff: `swanirmit-source-handoff.zip` (2.9 MB) — source, assets, docs,
  scripts, deploy worker, lockfile. Verified by extracting and running the engine suite
  (exit 0) from the extracted copy. No `node_modules`, build output, `.env`, tokens or
  keys; a secret-pattern scan found nothing.
- Exact steps: upload the ZIP to a Google Drive folder → Share → add the teacher's
  Google account → **Editor**. Note that Drive editing is file sharing, not live
  collaborative coding; simultaneous edits will conflict.
- This repository has **no git remote**, so Git collaboration would require creating a
  private repo first.

## 7. Remaining limitations

1. **No real iPhone was used.** Mobile behaviour was checked in a 390×844 Chromium
   viewport — a simulation. iOS Safari specifics (address-bar viewport height,
   pull-to-refresh, bfcache restore) are untested.
2. **Cache headers are implemented but not exercised on Cloudflare/workerd** in this
   session, because nothing was deployed. They were reviewed and syntax-checked only.
3. **Production is unpublished**; the teacher-facing URL will keep serving the old build
   until you approve the release.
4. **Root cause could not be proven from the teacher's device** — it is not reachable
   from here. The diagnosis is derived from the shipped code paths plus the fact that
   the same answers evaluate to Level A in every build inspected.
5. The source ZIP is a snapshot; it does not include this session's conversation or the
   Freebuff deck artifact (the deck is a separate artifact, and an HTML preview of it is
   included in `docs/`).
