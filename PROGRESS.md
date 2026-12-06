# SWANIRMIT — build progress report

Last updated: 6 December 2026. This file is the resumable record of the work.

Baseline for this pass: commit `32fbd8d` ("Expand SWANIRMIT into a complete, safety-tiered kitchen wellness product").
This pass was a **quality and competition-readiness audit**, not a feature build. No safety rule was weakened and no
preparation was added to produce more results.

## Stage status (quality audit)

| Stage | Status | What actually happened |
| --- | --- | --- |
| 1. Visual product audit | Partial | Read every screen's layout and measured rendering in a real browser. Screenshots captured for welcome, results (Level B) and history. **Desktop screenshots are cropped by the capture tool**, so desktop correctness is measured (content 720 px, centred in 1280) rather than seen |
| 2. UX improvements | Done | Removed a dead-end CTA, added "why this level" to every care panel, added care-level chips, loading state, empty states, clear-history, draft persistence |
| 3. Accessibility and reliability | Done, with gaps | Contrast failures measured and fixed; touch targets enlarged; screen-reader labels added to questionnaire controls; keyboard focus verified. Screen-reader and native iOS/Android testing not performed |
| 4. Competition deck | Text-edited only | Roadmap and explicit limits added to slides 12 and 10, care levels named on slide 4. **No slide could be visually rendered** (see blockers) |
| 5. Independent review pack | Done (draft) | `docs/10-clinical-review-pack.md`, generated from shipped data. Not reviewed, not approved |
| 6. Usability pilot plan | Done (plan only) | `docs/11-usability-pilot.md`. No pilot has run |
| 7. Final verification | Done | Engine, typecheck, lint, export, deploy and live journeys all pass; emergency journey shows zero recipe cards |

## What was inspected

Every screen: welcome, auth, home, questionnaire (all steps), results (Levels A, B, C), inventory, ingredient library,
ingredient detail, recipe detail plus guided mode, Ask SWANIRMIT, history, profile, judge demo. Mobile (390 px) and
desktop (1280 px) rendering; console output; keyboard focus order.

## Bugs found and fixed in this pass

1. **Contrast failures, measured not guessed.**
   `#859189` dates/source lines were 3.04:1 and placeholders `#95A29A`/`#9AA791` were 2.5:1 on cream. Replaced with a new
   `palette.textSoft` (`#65705F`, 4.8:1). Leaf green was 3.73:1 for 9.5 px labels and amber 4.11:1 on amber-soft; both
   darkened within the same hue (leaf `#5C8B3C` → `#446B29`, amber `#A2661B` → `#8F5A16`). Brand, logo and palette
   family unchanged.
2. **Touch targets.** Pills (35 px), text buttons (~28 px) and Back (36 px) were under the 44 px recommendation. Added
   `hitSlop` and minimum heights without changing the visual weight of the pills.
3. **Dead-end CTA.** On the welcome screen, "How SWANIRMIT works" opened the sign-up form — the same destination as
   "Create demo profile". It now opens the 3-minute walkthrough, and is shown to returning users too.
4. **Fabricated history.** Every new visitor was seeded with a demo check they never made. Removed; there is now an
   honest empty state on Home and History, plus a two-step "Clear history" control (there was previously no way to
   delete local check records).
5. **Lost results on refresh.** The in-progress check lived only in memory, so a browser refresh on `/results` showed
   "No check in progress". The draft is now persisted locally and cleared when a check is finished.
6. **First-paint flash.** The welcome screen rendered the sign-up buttons before storage resolved. It now shows a
   loading state until the profile has been read.
7. **Stale copy found while generating the review pack.** The mint-and-lemon cool-water recipe carried a sentence about
   steam-inhalation burns from another entry. Replaced with copy about that drink.
8. **Misleading beginner-guide caption.** "Amounts come from the list above" described a general unit reference. Reworded.
9. **Screen-reader gaps.** The pregnancy question had no radio role, label or checked state; three free-text inputs had
   no accessible label; the symptom validation message was not announced. All fixed.
10. **Unused import** in the ingredient page (the only lint warning) removed.

## Added in this pass

- `care.why` on every care level: the results panel now states in plain language *why* Level A, B or C was chosen.
- Visible care-level chips: `LEVEL A · MILD DISCOMFORT`, `LEVEL B · EVALUATION NEEDED`, `LEVEL C · EMERGENCY`.
- `scripts/generate-review-pack.mjs` → `docs/10-clinical-review-pack.md` (633 lines, all 13 preparations, all 15
  ingredients, first-aid plans, decision rules, reviewer questions, sign-off table).
- `docs/11-usability-pilot.md` — pilot plan, consent, safety escalation, tasks, measures, feedback form, report template.
- `docs/screenshots/` — welcome, results (Level B), history, guided preparation.
- One new engine assertion per journey: every result must explain its care level.

## Checks run (this pass)

| Check | Command | Result |
| --- | --- | --- |
| Engine coverage and safety | `node scripts/engine-tests.mjs` | **PASS** — 28,156 of 28,156 assertions, 27,360 journeys, 19 symptoms |
| TypeScript | `npx tsc --noEmit` | **PASS** — exit 0 |
| Lint | `npx expo lint` | **PASS** — exit 0, no errors |
| Web export | `npx expo export --platform web` | **PASS** |
| Live routes | `curl` on 9 public routes | **PASS** — all HTTP 200 |
| Live Level A journey | Sore throat, mild, today | **PASS** — `LEVEL A`, reason shown, 3 options, no console errors |
| Live Level B journey | Fatigue, mild, more than a week | **PASS** — `LEVEL B`, reason shown, no recipe cards, weekend care guidance present |
| Live Level C journey | Seizure warning sign | **PASS** — `LEVEL C`, emergency headline, first aid shown, **0** kitchen options, **0** recipe words |
| First-run state | New incognito session | **PASS** — no fabricated record, empty history, both CTAs present |
| Keyboard | Tab from page load | **PASS** — focus lands on a real button with a visible focus ring |
| Guided preparation | Start, then Next | **PASS** — `STEP 1 OF 3` → `STEP 2 OF 3` with explanation |

## Blockers and limits (honest)

- **Deck not visually verified.** `render_artifact` returned "No open Freebuff tab answered within 20 s" for the deck
  artifact. Slide content was edited from text, and `read_artifact` reported no overflow warnings, but no slide has
  been seen rendered. Open the deck in a Freebuff tab and re-run the check before presenting.
- **Desktop screenshots are cropped.** The browser capture returns a ~430 px-wide strip at a 1280 px viewport, so
  desktop screenshots show only the left portion of a centred column. Desktop was verified by DOM measurement
  (720 px content at x=280) instead.
- **Not tested:** screen readers (VoiceOver/TalkBack/NVDA), native iOS/Android builds, real Safari/Firefox, slow-network
  behaviour, and any language other than English.
- **Not verified as clinically safe.** No doctor, pharmacist, regulatory or accessibility review has happened. The
  review pack exists so that review can start.

## Still not true (do not claim)

- No pilot, users, testimonials, partners, revenue or health outcomes. Nothing of that kind is claimed anywhere in
  the product, deck or documents.
- The app does not diagnose, treat, prescribe or replace medical care.

## Deployment

- Site: Freebuff Sites preview, `https://kitchencare-ai-de1ceg-preview.freebuff.site`
- Environment id: `a4f693e5-cf3e-48c4-9aa1-01090eee5462`
- Procedure: `npx expo export --platform web` → rebuild `deploy/public` (remove `_expo/.routes.json`, rename
  `assets/node_modules` to `assets/vendor`) → `sites_deploy` with a new requestId.

## Next three priorities

1. Render and fix the deck visually; rehearse the 3-minute demo against the live link, including a network-failure path.
2. Get the review pack in front of one doctor and one pharmacist; apply their corrections to the engine data, then
   regenerate `docs/10` and re-run the engine suite.
3. Run the 15–20 person usability pilot with the scripts in `docs/11`, then publish the results report — including
   failures — before making any impact claim.
