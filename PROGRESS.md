# SWANIRMIT — Product Quality & Competition Readiness Audit

## Status summary

Stage 3 (universal actionable-coverage assertion) is complete and committed. The engine
test suite now asserts that **every valid questionnaire journey returns at least one
actionable result across categories A–D**, and reports the coverage achieved.

The existing engine required **no safety-logic changes** to meet the requirement. The
universal guarantee is already satisfied by the combination of: scored kitchen
preparations (A), food/fluid alternatives (B), symptom-specific comfort steps (C) and
medical evaluation guidance with care arrangement, warning signs and next steps (D).
Emergency journeys (level C) get first aid plus general guidance; evaluation-needed
journeys (level B) get comfort plus a concrete assessment plan; mild journeys (level A)
get kitchen options. No journey dead-ends.

## What I verified this turn

- Engine coverage: `node scripts/engine-tests.mjs` — **28,179 / 28,179** assertions
  passing, across **27,360 journeys** (section 11 matrix) + **27,360 journeys**
  (section 14 re-verification) = **54,720 journeys total**, 19 symptoms.
- Universal actionable coverage: **27,360 / 27,360 journeys (100%)** have at least one
  actionable category A–D.
  - A-kitchen (preparations): 14,336 / 27,360 (52%)
  - B-comfort-food (alternatives): 27,120 / 27,360 (99%)
  - C-selfcare (comfortTips): 27,120 / 27,360 (99%)
  - D-eval-guidance (generalGuidance + careArrangement + warningSigns + firstAid): 27,360 / 27,360 (100%)
- Every actionable category is reachable; no category is dead.
- The assertion intentionally does NOT force a kitchen remedy into an emergency or
  evaluation-needed scenario; it only requires that SOMETHING useful is present.
- TypeScript: `npx tsc --noEmit` — exit 0.
- Expo lint: `npx expo lint` — exit 0.
- Web export: `npx expo export --platform web` — exit 0.
- Commit `bcfd44b` added the Stage 3 assertion and coverage report; committed locally,
  not pushed.
- Project backup: `swanirmit-source-20261206.tar.gz` (3.9 MB) written to
  `/tmp/swanirmit-release-backup/20261206/` and verified to restore and run.

## Stage 3 coverage audit (what was checked)

The assertion covers:
- All 19 symptoms individually.
- All 4 kitchen states (full, empty, partial ginger+lemon, partial tulsi+honey).
- All 4 allergy states (none, milk, honey+lemon, all-allergen).
- All 6 age ranges (under 3 months, 3–11 months, 1–5 years, 6–17 years, 18–64 years, 65+ years).
- All 3 severities (Mild, Moderate, Severe).
- All 5 durations (Today, 1–3 days, 4–7 days, More than a week, Not sure).
- Empty and partial kitchens.
- Allergies that remove individual preparations.
- Age gates (honey under 12 months, gargling from age 6, minAgeYears on practices).
- Pregnancy and breastfeeding.
- Medications and conditions.
- Multiple simultaneous symptoms.
- The 'Other' symptom alone.
- Unusual and contradictory answer combinations (severe + week-long, infant fever, empty
  questionnaire fields).

The assertion **does not** cover:
- Native iOS/Android builds on a device (not tested).
- Screen-reader, Safari/Firefox or slow-network behaviour (not tested).
- Visual rendering of the deck this session (not verified).

## What changed

- `scripts/engine-tests.mjs`: added section 14 (universal actionable-coverage guarantee,
  A–D categories, re-run of the 27,360-journey matrix, per-category reachability checks,
  coverage report) and section 15 (comfort library covers every symptom). Added an
  `actionableCategories` helper used by both section 11 (inline assertion) and section 14.
  Total assertions grew from 28,156 to 28,179.

## What did not change

- `src/lib/wellness-engine.ts`: untouched. No safety branch was weakened to produce more
  results. The universal guarantee is met by the existing separation of preparation,
  comfort, self-care and evaluation guidance.
- `src/lib/ingredient-library.ts`: untouched.
- Results screen, immediate-care panel, questionnaire, ingredients, preparations:
  untouched this turn.

## Active blockers

- The deck still could not be rendered in a Freebuff tab this session. The deck text
  was not formally visually verified for overflow or alignment.
- The desktop screenshot capture still returned a narrow strip at the 1280 px viewport,
  so desktop layout is only verified by DOM measurement, not by a saved image.
- No screen-reader, native iOS/Android, Safari/Firefox or slow-network testing was run.

## Remaining work

1. Render the deck in a browser and fix any overflow/alignment issues, then update
   `docs/06-presentation-12-slides.md` if slides change.
2. Hand `docs/10-clinical-review-pack.md` to a doctor and pharmacist; apply corrections
   to `src/lib/wellness-engine.ts` or `src/lib/ingredient-library.ts`, then rerun
   `node scripts/generate-review-pack.mjs` and `node scripts/engine-tests.mjs`.
3. Run the pilot in `docs/11-usability-pilot.md` and publish a results report that
   includes failures.
4. For any source change: rerun engine tests, `npx tsc --noEmit`, `npx expo lint`,
   `npx expo export --platform web`, then rebuild `deploy/public` and deploy with a new
   request ID.

## Backup verification

- `swanirmit-source-20261206.tar.gz` (3.9 MB) in `/tmp/swanirmit-release-backup/20261206/`.
- Verified by restoring to `/tmp/swanirmit-verify/`: `src/lib/wellness-engine.ts` (1240
  lines) and `src/lib/ingredient-library.ts` (630 lines) extracted, and
  `evaluateWellness` imported and exercised from the restored copy.
- `wellness-engine.ts` in the tarball is byte-identical to `git show HEAD:src/lib/wellness-engine.ts`.
- Git HEAD: `bcfd44b` (amended from `b766ac0`). Working tree has uncommitted deleted
  deploy assets (a rebuild artefact, not a source change).

## Budget note

Budget stays at ₹10,00,000. No money is claimed as spent for a clinical review or pilot
until those actually happen.

## Next move

Continue with Stage 4 (results-screen improvements) and Stage 5 (preparation-library gap
review). Regenerate `docs/10-clinical-review-pack.md` from the shipped data before any
further source change.
