# SWANIRMIT

**Made at Home, Crafted with Purpose!**

SWANIRMIT is a cross-platform Expo app that helps people explore simple, traditional, kitchen-based wellness preparations using ingredients they may already have at home. It runs on iOS, Android and the web from one Expo Router codebase.

It is deliberately safety-first: it does not diagnose, cure, prescribe, change medication, or replace professional care. Traditional use is described as traditional use — not as proven medical evidence.

## Run it

Prerequisite: Node.js 20+ and a current iOS simulator, Android emulator, or a supported browser for your chosen platform.

```bash
npm install
npx expo start
```

Then choose a target from the Expo terminal:

```bash
# Web in a laptop browser
npx expo start --web

# Android emulator / connected device
npx expo start --android

# iOS simulator (macOS only)
npx expo start --ios
```

Quality checks:

```bash
node scripts/engine-tests.mjs   # coverage + safety tests for the recommendation engine
npx tsc --noEmit
npx expo lint
npx expo export --platform web
```

The engine tests exercise an exhaustive matrix of symptoms, kitchens, allergies, ages, severities and durations, and fail if any journey returns no useful guidance or shows a preparation during an emergency.

## Competition pack

The entrepreneurship materials live in [`COMPETITION.md`](COMPETITION.md) and `docs/`: an honest
judge audit, business model, the proposed ₹10,00,000 utilisation plan, a pilot design with
indicators, a three-minute demo script, a 12-slide presentation, 28 judge questions and the founder
pitches.

## Demo flow

1. Create a local demo profile; this intentionally asks for no password.
2. Review or change the locally saved kitchen inventory.
3. Start a wellness check and answer one question at a time.
4. Emergency warning signs, headache red flags, or fever in a baby under three months route to urgent-care guidance rather than a home suggestion.
5. For eligible mild symptoms, the app suggests up to three traditional preparations, matched against the symptoms, the kitchen inventory and the allergy/age/context filters. Ingredients the user has not selected are labelled as missing.
6. Result records, profile data and kitchen inventory persist locally on the device. The included history record is sample demo data.

## Kitchen library

Fourteen traditional preparations and practices live in `src/lib/wellness-engine.ts`: warm ginger & lemon sipper, tulsi & ginger infusion, cumin & ajwain water, warm turmeric milk, honey & lemon drink, tulsi leaf infusion with honey, pepper & turmeric milk, fennel & mint after-meal sip, coriander & cumin water, cardamom & cinnamon milk, mint & lemon cooler, warm salt-water gargle, plain water sipped slowly, and plain soft comfort food. Each carries ingredients, amounts, traditional context, preparation steps, serving guidance, limitations, cautions, allergy notes, pregnancy and age notes, and medicine-interaction notes.

Honey is never offered for a child under 12 months.

## Explore Your Kitchen

`src/lib/ingredient-library.ts` documents fifteen everyday ingredients across twelve dimensions:
household uses, traditional Indian context, ordinary food preparation, storage, cautions, allergy,
age, pregnancy and breastfeeding, medication precautions, and the preparations that use them.
Ingredients are grouped into herbs and leaves, spices, fruits, dairy and alternatives, sweeteners,
and other household ingredients, with search and category filters.

The kitchen screen shows **Your Kitchen Potential**: preparations that are ready with the selected
inventory, and preparations that are exactly one missing ingredient away. A missing ingredient is
labelled and never assumed present.

### Knowledge labels

Every claim is kept in one of three lanes, shown in the UI:

- **Traditional use** — common household practice, not medical evidence.
- **Food & comfort** — an ordinary preparation or comfort practice, not a treatment.
- **General wellness** — low-risk everyday guidance such as rest, water and regular meals.

SWANIRMIT does not claim that a preparation cures a disease, boosts immunity, detoxifies the body or
replaces medicine.

## Ask SWANIRMIT and beginner guides

Each preparation screen includes beginner guides and the on-screen assistant. Both are local: there is no network call, no model and no API key.

- **Measurements:** ¼ tsp, ½ tsp, 1 tsp, 1 tbsp, a pinch and one cup, each with a metric equivalent and a simple size comparison.
- **Ingredient prep:** washing, peeling, slicing and measuring notes for the ingredients in that preparation, with the recipe's own amounts shown beside them.
- **Ask SWANIRMIT:** answers questions about amounts, steps, cooking terms and storage from `src/lib/recipe-guides.ts` and `src/lib/kitchen-guides.ts`, and can show the matching measurement or prep diagram beside an answer. When a question is outside that guide it says it has no reliable answer instead of guessing; medical questions are redirected to the app's safety guidance.

The assistant's single entry point is `answerKitchenQuestion` in `src/lib/kitchen-assistant.ts`. A reviewed backend could replace that implementation without changing the screen.

## Safety approach

- The emergency screen takes priority for severe breathing difficulty, chest pain, confusion, fainting, blue lips, seizures, severe dehydration, or rapidly worsening symptoms.
- Headache red flags — sudden severe headache, headache after a head injury, headache with neurological signs, fever with a stiff neck, severe or worsening headache, persistent headache, and severe headache in pregnancy or after childbirth — always route to medical guidance and withhold preparations.
- Kitchen ideas use careful language such as "may feel soothing"; none are treatments or medication substitutes.
- Matching excludes a preparation when an entered allergy names a required ingredient, and provides allergy, pregnancy, age and interaction notes throughout.
- Severe symptoms, or symptoms lasting more than a week, withhold every preparation.
- Headache itself gets general comfort measures only (water, rest, a screen break, a missed meal), because a drink or spice does not treat the cause of a headache.

## Local rules engine

The transparent deterministic engine is in `src/lib/wellness-engine.ts`. A preparation is considered only when at least one of its ingredients is in the inventory and no more than one is missing; missing ingredients are shown explicitly and never assumed. Each result displays the rules that selected or withheld a preparation.

Symptoms only widen the candidate list; they never trigger medical withholding by themselves. Withholding comes from warning signs, headache red flags, fever in a baby under three months, a severity of "Severe", or a duration of "More than a week".

## Connecting a secure AI backend later

The UI uses no AI API and contains no frontend keys. The future integration boundary is `src/services/ai-backend.ts`.

1. Build an authenticated server endpoint; keep API keys and provider calls only there.
2. Send the minimum necessary, consented information from the client over HTTPS.
3. Apply server-side red-flag triage before any generative response.
4. Require a clinician-reviewed safety policy, interaction checks, audit logging, rate limits and clear uncertainty handling.
5. Validate structured output on the server, then return only non-diagnostic wellness education to the app.

Do not replace the on-device urgent-routing rules with an unreviewed model response.

## Judge demonstration mode

`src/app/demo.tsx` is a ten-step, three-minute walkthrough built on the real product. It includes a
live demonstration of the real engine withholding every preparation for an emergency answer
("Seizure"), and a demo-only reset with an inline confirmation. The reset clears the demo marker
and position; it never deletes a saved profile, kitchen list or history.

## Accessibility and language readiness

- Primary controls have accessibility roles, labels and selected/checked states.
- Buttons and list rows aim for a minimum 44 px touch target; the palette keeps dark text on cream
  and light text on forest green for contrast.
- English is available. Hindi is planned and deliberately not machine-translated: safety-critical
  strings will be published only after a fluent reviewer checks them. The profile screen shows this
  status honestly.

## Offline readiness (investigation)

The static export is a self-contained JS/CSS/HTML build with no backend, so pages already load
without an API. A service worker was considered and deliberately not shipped yet: caching safety
content risks serving stale warnings after an update, which is worse than being online-only.
A reviewed, versioned offline pack (with a visible "last updated" date and a forced refresh on
reconnect) is the planned approach, and is listed in the product budget.

## Known prototype limits

This is a demo, not a medical product. Its local matching is intentionally small and does not attempt complete interaction checking, clinical triage, account security, cloud syncing or medical-record storage. Of the fourteen preparations and practices, most are warm drinks; three are non-drink practices (a salt-water gargle, plain-water hydration, and plain soft comfort food). Content is hand-written and has not been reviewed by a clinician, pharmacist or regulatory professional, and no user pilot has been run. The assistant is a deterministic local guide, not a generative model. A production version requires privacy, security, regulatory, clinical and accessibility review.
