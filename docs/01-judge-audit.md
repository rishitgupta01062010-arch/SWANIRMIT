# SWANIRMIT — Judge-Grade Audit

**Prepared:** December 2026
**Status of this document:** an honest self-assessment, not a claim of independent validation.

## How this audit was done

This assessment is based on the working build in this repository: a deterministic rules engine,
thirteen preparation and practice guides, fifteen library ingredients, a three-level Immediate Comfort & Care layer, a local assistant, local storage and a static
web deployment. It is written from the perspective of a mixed panel — education officials,
founders, technology reviewers, social-impact evaluators, investors and public-health reviewers.

**What it is not:** no market research has been commissioned, no users have been surveyed, no
clinician has signed off the content, and no competitor product has been benchmarked in detail.
Where a number or claim would need evidence, this document marks it **RESEARCH REQUIRED** instead
of inventing it.

---

## 1. Innovation and originality — 7/10

**What is genuinely different**

- The product is built as a *safety layer* around traditional kitchen knowledge, not another
  recipe list. It can refuse to show a preparation, and it explains why.
- Three kinds of knowledge are visibly separated: traditional household use, everyday food and
  comfort practice, and general wellness information. Most home-remedy content mixes all three.
- The engine is deterministic and inspectable: every result screen prints the rules that selected
  or withheld a preparation.
- The kitchen-inventory matching is honest: a missing ingredient is labelled as missing, never
  assumed.

**What a sceptical judge may say**

- "Ingredient matching plus a rules engine is not technically novel." That is fair. The
  defensible innovation is the *responsible knowledge design* and the refusal behaviour, not an
  algorithm.
- Thirteen preparations and practices is still a small library. The depth is in the guidance, the evidence labelling and the no-empty-result coverage, not the count.

**Verdict:** strong product judgement, modest technical novelty. Present it as responsible
innovation, not an AI breakthrough.

---

## 2. Problem relevance — 8/10

**The real problem**

Households already act on home remedies. Advice circulates through family, WhatsApp and video.
The missing piece is not enthusiasm — it is a consistent safety check: who should avoid an
ingredient, what a warning sign means, whether a symptom needs a clinician, and what is tradition
versus evidence.

**Why it matters now**

- Digital health content is abundant but unevenly cautious; viral remedies often omit
  contraindications.
- Families want to preserve useful household knowledge, but have no trustworthy way to separate it
  from unsafe claims.
- Students and young adults are cooking for themselves for the first time and need beginner-level
  preparation guidance, not expert recipes.

**Honest weakness**

The product currently addresses *mild, everyday discomfort*. That is a real but low-acuity need.
The app deliberately does not claim to solve serious illness, and it should not be presented as if
it does.

---

## 3. Social impact — 7/10

**Potential**

- Free, local-first education that works without an account or payment.
- Beginner-friendly preparation guidance for people with low digital literacy.
- A model for preserving traditional knowledge *with* its safety boundaries intact.
- Accessibility and language readiness are designed in, not added later.

**What is missing**

- No pilot has been run. No user has completed a measured learning journey yet.
- No verified outcome data exists. There is currently **zero** evidence of behaviour change,
  improved safety understanding or reach.
- Impact must be presented as a *plan with measurable indicators*, not an achievement.

**Verdict:** credible impact thesis, unproven impact. Say so plainly.

---

## 4. Technical execution — 7/10

**Working today**

- One Expo Router codebase for iOS, Android and web.
- Deterministic TypeScript safety engine with unit-level behavioural checks run during development.
- Static web export deployed publicly, with no backend, no API keys and no analytics.
- Local persistence of profile, inventory and check history.
- TypeScript and lint pass; the web export builds 18 static routes.

**Limits**

- No automated test suite in the repository; engine behaviour was checked with temporary scripts
  during development.
- No real-device iOS/Android build has been tested.
- No authentication, no cloud sync, no clinical content management system.
- Content is hand-written and not clinician-reviewed.

---

## 5. User experience — 8/10

**Strong**

- A clear hierarchy: safety screen first, then one question at a time, then a results screen that
  separates comfort measures, preparations and cautions.
- Guided preparation mode with plain-language explanations and measurement diagrams.
- Ingredient pages carry twelve practical dimensions including storage and allergy guidance.
- Consistent design system: forest green, cream, serif display type, restrained motion.

**Needs work**

- Most preparations are drinks. The library has one food-adjacent practice (salt-water gargle) and no cooked food preparations yet, so format variety remains a gap.
- No real ingredient photography; the app uses crafted illustration tiles instead.
- Long caution blocks are information-dense for low-literacy users; an audio/read-aloud mode is
  planned, not built.
- Only English is available.

---

## 6. Business viability — 5/10

**Honest position**

There is no revenue today. There are no signed partners, no paying customers and no validated
willingness to pay. The business model in `02-business-model.md` is a reasoned plan with explicit
assumptions, not traction.

**What makes it fundable**

- Very low operating cost: static hosting, no per-user inference cost.
- A clear ethical boundary that protects the brand: no medical promises, no supplement sales.
- Multiple plausible buyers: schools, community programmes, CSR education budgets, publishers.

**What an investor would press on**

- Who pays first, and why now?
- Why would a school choose SWANIRMIT over a free health-awareness assembly?
- How large is the addressable paying market for *educational* kitchen wellness?

---

## 7. Scalability — 7/10

**Scales well**

- The product is static content plus local logic; marginal hosting cost is near zero.
- New ingredients and preparations are data, not new architecture.
- Language packs and institution-specific learning modules can reuse the same shell.

**Does not scale yet**

- Content quality depends on review. Every new safety-critical page needs a reviewer, which is a
  human bottleneck and a cost, not a software problem.
- There is no authoring CMS; content lives in code.
- No account system means no institution dashboard, cohort tracking or certificate issuance.

---

## 8. Financial sustainability — 5/10

- Costs are genuinely low, so break-even is plausible at small scale.
- Revenue depends on institutional sales, which require trust, references and a sales motion a
  student team does not yet have.
- The most ethical revenue (workshops, reviewed content, school programmes) is also the slowest to
  sell.
- The ₹10 lakh plan is a proposed use of a future award, not a forecast of profitability.

---

## 9. Evidence and validation — 3/10

This is the weakest dimension and must be stated honestly.

**What is verified**

- The application builds, exports and runs.
- Safety branches behave as designed in development checks: emergency warning signs, headache red
  flags, severe/prolonged symptoms, allergy exclusion, infant honey exclusion, partial inventory.
- The public URL serves the app.

**What is not verified**

- No user testing, no survey, no retention, no learning outcomes.
- No clinical or regulatory review.
- No accessibility audit with assistive-technology users.
- No competitor benchmark.

**What to do before the next round:** run the 4-week pilot in `04-social-impact-pilot.md` and
publish the raw counts, including failures.

---

## 10. Presentation quality — 8/10 (target, not yet proven)

The materials in this repository are structured for a 12-slide, evidence-marked presentation with
speaker notes and a 25+ question defence. Presentation quality in the room will depend on rehearsal
and on refusing to overclaim.

---

## What would impress this panel most

1. **A live refusal.** Showing the app withhold a preparation for a seizure or a headache red flag
   is more persuasive than any feature list.
2. **Labelled knowledge.** Pointing at "Traditional use" and saying "we do not call this proven"
   builds trust instantly.
3. **A real pilot design with honest baselines.** Judges see many inflated impact claims; a
   measurable plan with zero fabricated numbers stands out.
4. **A cost structure that makes sense.** Near-zero marginal hosting plus human review costs is a
   credible student-startup economics story.
5. **A founder who knows the limits.** Naming the missing clinical review and the English-only
   build is stronger than being caught out.

## What would make them doubtful

- Calling the assistant "AI" when it is a deterministic guide.
- Implying health outcomes without evidence.
- Presenting a proposed budget as traction.
- Claiming rural reach before any rural pilot.
- A library of seven drinks presented as a national platform without a content plan.

## What competing student projects may do better

- **Design polish and video storytelling** — many teams over-invest here; SWANIRMIT should match,
  not chase.
- **AI demos** — a generative chatbot looks impressive in three minutes even when unsafe.
  SWANIRMIT's counter is not to copy it but to show guardrails and explain the trade-off.
- **Field data** — teams that ran a 30-person pilot will beat a better product with no evidence.
  This is the single highest-value gap to close.
- **Partnership letters** — a letter of intent from one school or NGO changes the credibility of
  the business model more than another feature.

## Prioritised improvements

### Done in this build

- Ingredient knowledge library with twelve dimensions per ingredient.
- Kitchen discovery: ready preparations and "one ingredient away".
- Guided preparation mode and Ask SWANIRMIT.
- Judge demonstration mode with a live safety demonstration and a demo-only reset.
- Knowledge labelling system and accessibility labels on primary controls.
- Business, budget, impact, demo, presentation, Q&A and pitch documents.

### Next (highest value first)

1. Run the pilot; publish real counts.
2. Get two independent reviews: one clinician/pharmacist, one fluent Hindi reviewer.
3. Add read-aloud and a larger-text mode; test with older users.
4. Add one or two food-format preparations (not only drinks).
5. Build a simple content authoring file format so a reviewer can edit without code.
6. Recruit one school or community partner for a letter of intent.

### Deliberately not done

- No generative AI (cost, privacy and safety review are not in place).
- No supplement or product sales.
- No Hindi text without a fluent reviewer.
- No claim of clinical validation.
