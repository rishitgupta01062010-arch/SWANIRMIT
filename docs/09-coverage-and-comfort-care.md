# 09 — No empty results, and Immediate Comfort & Care

This document records how the recommendation engine was audited, what was changed, and how the
guarantee is tested. It is written so a judge, clinician or engineer can check the claims.

## The problem we found

The first version of the engine withheld suggestions in ordinary situations. Reproduced causes:

| Cause | Effect |
| --- | --- |
| Only 7 preparations existed, mapped to 4 symptom groups | `Fever`, `Fatigue` and `Other` matched nothing at all |
| A preparation needed at least one ingredient already in the kitchen | An empty or partial kitchen produced no options |
| Missing ingredients were capped at one | A kitchen with two missing items produced nothing |
| Allergy matching removed whole preparations but there was no fallback | One allergy could empty the screen |
| Severe or week-long symptoms returned a "consult a doctor" page with no practical steps | The user was left with nothing to do while arranging care |
| Headache deliberately had no preparation, but only displayed tips | The screen still read as an empty result |
| Emergency results shared the same layout as ordinary results | Risk of a recipe card appearing beside emergency advice in future edits |

## What the engine now separates

The engine makes six independent decisions instead of one global yes/no:

| Decision | Field | Behaviour |
| --- | --- | --- |
| A. Is a kitchen preparation suitable? | `suggestions` | Scored, ranked, up to three |
| B. Is food/fluid comfort suitable? | `alternatives`, `comfortTips` | Always available |
| C. Is general self-care suitable? | `care.steps` | Always at least three steps |
| D. Is one ingredient unsuitable? | `suggestion.avoid`, `missing` | Removes that preparation only, never the whole result |
| E. Is medical evaluation needed? | `level: 'B'` | Comfort care plus a concrete plan to get assessed |
| F. Is emergency care required? | `level: 'C'` | First aid only; no preparations at all |

An allergy now removes only the preparation that names the allergen. A missing ingredient is
labelled, not hidden. Medication or pregnancy adds a pharmacist/clinician prompt without deleting
safe general comfort guidance.

## The three care levels

### Level A — mild everyday discomfort
- Up to three genuinely relevant preparations, ranked by symptom match and by what is in the kitchen.
- Symptom-specific comfort steps, what to avoid, and when to get help sooner.
- Food and fluid alternatives that are not preparations.
- "It is better to avoid" list.

### Level B — evaluation needed, no identified emergency
Triggered by severe symptoms, symptoms lasting more than a week, or fever in a baby aged 3–11 months.
- No kitchen preparation (unchanged safety rule).
- Comfort steps for the reported symptoms.
- A written plan: contact a clinician today, use urgent care or a pharmacist advice line if your own
  doctor is unavailable, do not assume services are closed at weekends, do not wait if worsening.
- Escalation warning signs stated plainly.
- Nothing tells the user to wait until Monday.

### Level C — emergency
Triggered by any emergency warning sign, any headache red flag, or fever in a baby under 3 months.
- Emergency action is the first instruction.
- Pattern-specific first aid: chest pain, breathing difficulty, seizure, possible stroke/sudden
  severe headache, dehydration, general.
- Seizure guidance: cushion the head, do not restrain, never put anything in the mouth, time it, roll
  onto the side afterwards.
- Stroke guidance: note the time symptoms started, give no food, drink or medicine unless directed.
- No recipe cards are rendered at all for level C.

## Safety rules that remain unchanged

- Honey is never offered under 12 months (infant botulism).
- Salt-water gargling is only offered from age 6, with supervision, and is a rinse to spit out.
- Fever in a baby under 3 months is urgent, not a comfort case.
- Severe or week-long symptoms still withhold every kitchen preparation.
- No preparation is offered as a headache or fever treatment.
- The assistant remains deterministic and refuses emergency, dosage and diagnosis questions.
- No prescription, supplement or concentrated extract is recommended anywhere.

## Preparing to expand without inventing remedies

Every preparation record now carries 16 fields: name, ingredients, food-level quantities, method,
traditional context, traditional uses, available evidence, what remains unproven, precautions,
allergies, age restrictions, pregnancy/breastfeeding cautions, medication concerns, source name,
source URL and review date.

Sources used (all publicly readable, all checked on 6 December 2026):

- NHS — Sore throat — https://www.nhs.uk/symptoms/sore-throat
- NHS — Cough — https://www.nhs.uk/symptoms/cough
- NHS — Headaches — https://www.nhs.uk/symptoms/headaches
- NHS — Indigestion — https://www.nhs.uk/conditions/indigestion
- NHS — Respiratory tract infections — https://www.nhs.uk/conditions/respiratory-tract-infection
- NCCIH — Ginger — https://www.nccih.nih.gov/health/ginger
- NCCIH — Turmeric — https://www.nccih.nih.gov/health/turmeric
- NCCIH — Herbs at a Glance — https://www.nccih.nih.gov/health/herbsataglance
- WHO — Traditional medicine fact sheet — https://www.who.int/news-room/fact-sheets/detail/traditional-medicine

NHS pages were used for symptom self-care and red flags. NCCIH pages were used to describe what the
evidence does and does not show. WHO was used only for the framing of traditional medicine as a
widely used practice that needs safety and evidence review.

We did **not** find, and therefore did not cite, a preparation-specific clinical trial showing that a
kitchen infusion treats a named disease. The library says so instead of implying otherwise.

## Coverage test

`node scripts/engine-tests.mjs` runs 28,156 assertions across 27,360 journeys: 19 symptoms × 4 kitchen
states × 4 allergy states × 6 age ranges × 3 severities × 5 durations, plus targeted tests for
emergency routing, allergy filtering, age gates, medication cautions and data integrity.

It fails if:
- any level A journey returns zero suggestions;
- any level B or C journey shows a preparation;
- any journey has fewer than three comfort steps or fewer than two next-step items;
- any emergency lacks the correct first-aid pattern;
- any suggestion is unrelated to a selected symptom;
- honey is offered under 12 months, or gargling before age 6;
- any preparation record is missing a source, review date, evidence or unproven claim.

Current result: **28,156 of 28,156 checks pass**, 0 failures.

## What this does not prove

- No clinician, pharmacist or regulator has reviewed the content.
- No household, school or community pilot has been run; there are no user numbers or outcomes.
- The grievance-free coverage guarantee is about *guidance*, not about clinical appropriateness for an
  individual. The app says this in its own copy.
- English only. Hindi and other languages remain "in review" and are not shipped.
- Web only in practice; native iOS/Android builds have not been tested on a device.
