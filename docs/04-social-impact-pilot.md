# SWANIRMIT — Measurable Social Impact and Pilot Plan

> **Nothing in this document has happened yet.** There are no users, no survey results and no
> health outcomes. This is a designed pilot with defined indicators, not a report of impact.

## 1. Impact thesis

If households can check *who should avoid an ingredient*, *when a symptom needs a clinician* and
*what is tradition rather than evidence*, then everyday kitchen practices become safer without
losing cultural knowledge.

The measurable claim is **not** "people get healthier". It is narrower and testable:

> After using SWANIRMIT, participants can correctly identify at least one situation in which a
> home preparation should not be used, and at least one ingredient precaution relevant to their
> household.

## 2. What is verified today

| Item | Status |
| --- | --- |
| App builds and runs (web) | Verified |
| Safety branches behave as designed in development checks | Verified |
| Public URL serves the app | Verified |
| Real users | None |
| Learning outcomes | Not measured |
| Accessibility tested with assistive technology | Not done |
| Clinical review | Not done |

## 3. Pilot design

**Name:** SWANIRMIT Kitchen Safety Pilot (proposed)

**Participants:** 120 people across three groups:

- 60 students (ages 16–22) in two institutions.
- 40 household participants (mixed ages, including at least 15 people aged 50+).
- 20 community-group participants with varied digital literacy.

**Duration:** 4 weeks.

**Format:**

1. A 30-minute facilitated introduction (no medical claims, clear scope).
2. Guided use: create a profile, mark the kitchen, complete one wellness check, open one
   ingredient page, finish one guided preparation.
3. Weekly short task (10 minutes) over three weeks.
4. A 10-minute post-survey and a 20-minute group feedback session.

**Consent and ethics:**

- Written informed consent; guardian consent for under-18s.
- No real symptoms required. Participants use a scenario card, not their own health data.
- No personal health information leaves the device; surveys are anonymous and use a random code.
- Participants can stop at any time; no incentive is tied to completing health questions.
- A facilitator is present who can redirect any medical question to a clinician.

## 4. Indicators, definitions and targets

Targets are goals, not predictions.

| # | Indicator | Definition | Target |
| --- | --- | --- | --- |
| 1 | People who test the app | Unique participants who open the app with the pilot code | 120 |
| 2 | Onboarding completion | Created a profile **and** reached the home screen | ≥ 80% (96) |
| 3 | Kitchen set-up completion | Marked at least 5 ingredients and viewed Kitchen Potential | ≥ 70% (84) |
| 4 | Ingredient exploration | Opened at least one ingredient page and read two sections (tracked by scroll or a "mark as read" control, planned) | ≥ 70% (84) |
| 5 | Preparation completion | Reached the final step of guided preparation mode | ≥ 50% (60) |
| 6 | Emergency understanding | Correctly answered: "A person has chest pain and cannot breathe. Should the app suggest a home drink?" (correct: no, seek urgent help) | ≥ 90% |
| 7 | Refusal understanding | Correctly identified at least one situation where a preparation is withheld | ≥ 80% |
| 8 | Ingredient safety recall | Named at least one correct precaution (honey under 12 months, milk allergy, pregnancy check, etc.) | ≥ 75% |
| 9 | Satisfaction | Rated 4 or 5 out of 5 for "useful and easy to understand" | ≥ 70% |
| 10 | Accessibility feedback | Reported at least one specific readability or navigation issue | ≥ 1 per group, with fixes logged |
| 11 | Trust calibration | Agreed that "SWANIRMIT does not replace a doctor" | ≥ 95% |

**Denominators are always reported.** "84 of 120" is the format; percentages alone are not.

## 5. Feedback mechanism

The prototype has no server and no analytics. The pilot therefore uses a deliberately simple,
privacy-preserving mechanism:

1. **In-app feedback card (planned):** three questions — "Was anything confusing?", "Did you find
   what you needed?", "Did any safety message feel unclear?" — stored locally, shown as a code the
   participant can copy to the facilitator. No personal data.
2. **Paper/QR post-survey:** 10 questions, anonymous, entered by the facilitator into a simple
   spreadsheet.
3. **Group feedback session:** 20 minutes, three prompts:
   - What did you expect the app to do that it did not?
   - Which screen was hardest to read or use?
   - Would you show this to a family member? Why or why not?
4. **Facilitator log:** one page per session, including what broke and what participants
   misunderstood.

The app currently has no feedback form; it is listed as a planned pilot feature, not an existing
one.

## 6. Analysis plan

- Report counts and percentages with denominators for every indicator.
- Segment by group (students / households / community) and by age band.
- Separate **comprehension** from **satisfaction**. A pleasant app that teaches nothing is a
  failure.
- Report the worst result prominently, not in an appendix.
- No statistical significance claims with a convenience sample of 120.

## 7. What would count as success

- At least 90% correctly answer the emergency question.
- At least 80% can name a situation where a preparation is withheld.
- At least 75% can name one ingredient precaution.
- At least 70% rate it useful.
- All accessibility issues found are either fixed or documented with a plan.

## 8. What would count as failure (and must still be reported)

- Participants enjoy the app but cannot explain when not to use it.
- Participants believe the app is a substitute for a doctor.
- Older users cannot read the caution text.
- Guided preparation is abandoned before the final step.
- The Hindi module, once reviewed, is not understood by the intended readers.

Any of these is a legitimate finding and should change the product.

## 9. Beyond the pilot: 12-month impact targets

| Indicator | 12-month target (aspirational, not a promise) |
| --- | --- |
| First-time users reached through sessions | 250 |
| Completed onboarding journeys | 200 |
| Completed guided preparations | 120 |
| Reviewed languages | 2 (English + Hindi) |
| Institutions with a signed programme | 5 |
| Accessibility issues fixed | 100% of those logged |
| Independent expert reviews published | 2 (safety, language) |

These are targets. They will be replaced by actual counts after the pilot.

## 10. Long-term social value

- Preserve useful household knowledge with its safety boundaries, rather than as viral claims.
- Give low-literacy users a visual, plain-language way to learn kitchen safety.
- Provide schools with a non-medical, culturally grounded life-skills resource.
- Model transparent review and correction for traditional-knowledge products.
- Keep the core free, so access is not limited by ability to pay.
