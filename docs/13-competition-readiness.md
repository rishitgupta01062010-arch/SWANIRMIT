# SWANIRMIT — competition readiness report (updated 2026-12-07, build 2026.12.07-2)

> **Historical document.** This report describes the competition build `2026.12.07-2`.
> The later build `2026.12.07-5` fixed restored answers, and build `2026.12.19-1` on the
> staging preview adds secure accounts. See `RECOVERY_REPORT.md` for current status.

**Production:** https://kitchencare-ai-de1ceg.freebuff.site · **Build:** `2026.12.07-2`
**Deployment receipt:** `e8042919-3601-4587-a506-ed62a2d5727c` (succeeded, published)

## 1. Status at a glance

| Item | State |
| --- | --- |
| Production website | Published, HTTPS, serves build `2026.12.07-2` |
| Visitor entry | “Start a wellness check” on the welcome screen — no account, email, phone or password |
| Optional profile | Optional display name and email; blank is accepted |
| Data storage | Browser/device local storage only; no central database, no backend, no AI key |
| Privacy notice | Visible “Privacy, in short” card on the welcome screen, plus a detailed “Your data” card in Profile |
| Shared-device control | “Shared device? Clear saved checks” with confirmation; removes history and unfinished answers only |
| Safety engine | Unchanged in this release; 28,201/28,201 engine checks pass |
| Source ZIP | `swanirmit-source-handoff.zip`, rebuilt from this release |
| Clinical validation / pilot | **None claimed** — no clinical validation and no real-world pilot has taken place |

## 2. What changed in this release

### 2.1 Visitor access (Priority 1)

| File | Change | Why |
| --- | --- | --- |
| `src/app/index.tsx` | Primary action is now **Start a wellness check** (resets to a blank check and opens the app). Second action is **Add a display name (optional)** / **Open my kitchen**. Added the line “No account, email or password needed…”. | The welcome screen previously offered only *Create demo profile* / *Log in to demo*, so a QR visitor could not reach the real questionnaire from the front door. |
| `src/app/(tabs)/home.tsx` | Greeting without a profile: “Welcome to your kitchen wellness space.” | Previously “Good to see you, there.” |
| `src/app/auth.tsx` | Name and email optional; no pre-filled demo identity; email validated only if entered; copy and badge explain it is optional and local. | Removes the impression that an email is compulsory and the fake `Aarav / aarav@example.com` placeholder. |
| `src/app/(tabs)/profile.tsx` | Without a profile shows “THIS BROWSER”, “Guest”, and hides “Sign out of demo”. | The profile screen is usable by an anonymous visitor. |

### 2.2 Privacy (Priority 2)

| File | Change |
| --- | --- |
| `src/app/index.tsx` | New “Privacy, in short” card on the welcome screen: what is stored locally; no account/email/phone/password; not sent to or automatically shared with the project owner; anyone using the same browser can see its saved checks; Cloudflare hosting logs/measurements are infrastructure, not app data. |
| `src/app/index.tsx` | **Shared device? Clear saved checks** → confirmation → removes saved checks **and** unfinished answers. |
| `src/app/(tabs)/profile.tsx` | “Your data” card extended with the shared-browser warning and the hosting-versus-app distinction. |

Existing protections confirmed by inspection and testing:

- No login gateway, no account server, no password, no email requirement.
- No database or network write: history, draft, kitchen list and optional profile live in
  `@kitchencare/*` local-storage keys only.
- Clearing uses the app's own keys only (`history`, `draft`, `draft-saved-at`), so unrelated
  browser data is untouched — verified by seeding an unrelated key before clearing.
- No app analytics, advertising or tracking code is bundled. (Cloudflare's automatic RUM
  beacon is injected by the hosting platform, not by the app; the privacy copy says so.)

### 2.3 Rendering fix found during the live audit

- `src/app/index.tsx`: the static export prerenders “Opening your kitchen…”, while the
  first client render already had stored state, which produced a React hydration error
  (#418) in the console. The welcome screen now uses a hydration-safe
  `useSyncExternalStore` flag so the first client render matches the exported markup.
  After redeploy, the live console is clean.

## 3. Test results (this release)

Run locally, then repeated against the public HTTPS URL:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |
| `npx expo export --platform web` | exit 0 |
| `node scripts/engine-tests.mjs` | **PASSED 28,201 of 28,201** checks, 27,360 journeys (54,720 including the section-14 re-verification) |
| Deploy | succeeded; `published: true`; `deployed_at 2026-12-07T12:20:41Z` |
| `/version.json` | `buildId: 2026.12.07-2` |
| Live routes | `/`, `/home`, `/questionnaire`, `/results`, `/history`, `/profile`, `/inventory`, `/demo`, `/ingredients`, `/recipe/ginger-lemon-sipper`, `/ingredient/tulsi`, `/version.json` → all **200** |
| Cache headers | HTML `no-cache, no-store, must-revalidate`; `/version.json` `no-store`; hashed assets immutable |
| Level A flow (live) | Sore throat, mild, 1–3 days → **Level A**, 3 kitchen options, “Answers recorded”; finishing saved one history record and cleared the draft |
| Level B flow (live) | Sore throat, mild, more than a week → **Level B**, “A kitchen preparation is not the right next step here”, 0 preparation cards |
| Level C flow (live) | Warning sign “Seizure” → **Level C**, “Please get emergency help now.”, visible “EMERGENCY SIGNS YOU SELECTED · Seizure” chip, 0 preparation cards, seizure-specific first-aid steps, do-not-do list, “while help is on the way” |
| Allergy handling (live) | Allergy “honey” + sore throat → “Honey & lemon warm drink” is not shown; ginger preparation still shown; “Allergies noted: honey” displayed |
| Re-opening `/results` | Shows the empty state; history count unchanged (no duplicate record) |
| Shared-device clear (live) | Confirmation shown; history, draft and draft-timestamp removed; unrelated `localStorage` key preserved |
| Visitor isolation (live) | A second browser profile with its own storage shows “Nothing saved yet” and no data keys while another profile holds a record |
| Ingredient library / recipe | Library categories render; recipe page shows ingredients, steps, cautions, measurements, ingredient-prep diagrams |
| Guided preparation | Starts, shows step view with Next, no horizontal overflow |
| Ask SWANIRMIT | “How much water do I need?” → “You need 1 cup drinking water … 1 cup of water · 240 ml” |
| Kitchen inventory | 15 ingredients, search field, all editable |
| History / Profile | 4 mixed records listed (suggestions, clinician, urgent); Profile shows build, “Published build”, address, privacy text |
| Mobile layout | 390×844 viewport: no horizontal overflow on welcome, results, history, profile, inventory, recipe |
| Console | Clean after the hydration fix (only Cloudflare's own `/cdn-cgi/rum` beacons in the network log) |

## 4. Privacy posture (accurate wording)

- The app stores assessment history, unfinished answers, the kitchen list and the optional
  display name **on the visitor's device only**.
- There is **no central database** and no upload of health answers.
- Saved information is **not automatically shared with the project owner**; the owner has
  no view of visitor data.
- People using the **same browser on the same device** can see the same saved history.
  The clear control on the welcome screen (and Clear history) removes it.
- **Hosting telemetry is not claimed to be off.** Cloudflare may keep standard request
  logs and its own performance measurements. The app itself contains no analytics,
  advertising or tracking code.

## 5. Public deployment details

- Site: **KitchenCare AI** (`7f3b1c2e-9a41-4d6b-8f52-3c9e1a5d2b74`), production environment
  `6d65fa9f-8320-439c-b833-45b9f7a2c067`.
- Production: https://kitchencare-ai-de1ceg.freebuff.site — **published**, build
  `2026.12.07-2`. Previous build `2026.12.07-1` (receipt `527a5cf7-52d6-4d78-b323-78368d4c0d9c`)
  is superseded.
- Preview: https://kitchencare-ai-de1ceg-preview.freebuff.site — still the older build;
  it was deliberately not redeployed and is not the competition URL.

## 6. QR code

No QR image is stored in this project, so there was nothing to regenerate or verify as a
file. The QR code used at the competition must encode exactly
`https://kitchencare-ai-de1ceg.freebuff.site`; any QR that encodes that URL opens the
verified production site. If a printed QR existed before this release, check its target
string against the URL above before the session.

## 7. Remaining limitations

1. **No physical iPhone or Android device was used.** Behaviour was checked over the public
   HTTPS URL in a 390×844 Chromium viewport (a simulation). iOS Safari specifics —
   address-bar viewport height, pull-to-refresh, bfcache restore, Home Screen web-app
   behaviour — remain untested.
2. **No clinical validation and no real-world pilot.** Nothing in the app or docs claims
   either. Traditional use is labelled as traditional use.
3. **QR image absent from the repository** (see section 6): the URL is verified, the printed
   QR itself cannot be verified from here.
4. **Shared-device history is visible until cleared** — an unavoidable consequence of
   account-free local storage; the clear control and in-app warning are the mitigation.
5. **Starter kitchen:** a first-time visitor begins with the 15 starter ingredients marked,
   so fresh results can say “everything already in your kitchen” until the visitor edits
   the Kitchen tab. The Inventory screen tells visitors to mark only what they have.
6. **Preview environment** still serves an older build; only Production is the verified
   competition release.
