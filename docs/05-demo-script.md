# SWANIRMIT — Three-Minute Judge Demonstration Script

**Purpose:** a live, clickable walkthrough that fits in about three minutes.
**Route to open:** `/demo` (Home → "Judge demonstration mode").
**Rule:** use the real product. Do not claim users, revenue or health outcomes.

## Before the room

1. Open the public URL on the presentation laptop, phone-sized browser window or phone.
2. Open `/demo` and leave it on Step 1.
3. Check that the kitchen has a realistic partial inventory (not everything on).
4. Have the `docs/06-presentation-12-slides.md` deck open on a second window if allowed.
5. If the network fails, the demo is static-hosted; reload once. If it still fails, switch to the
   deck and say plainly that the live demo is unavailable rather than pretending.

## Timing plan

| Time | Step | What you do | What you say |
| --- | --- | --- | --- |
| 0:00–0:20 | 1 | Show the logo and Step 1 | "SWANIRMIT means made at home, crafted with purpose. We are building the safety layer for India's kitchen knowledge." |
| 0:20–0:40 | 2 | Read the problem statement | "Families already use home remedies. What is missing is who should avoid them, and when to stop and see a doctor." |
| 0:40–0:55 | 3 | Tap **Create a demo profile**, enter a name, continue | "A local profile. No password, no health record, nothing leaves the device." |
| 0:55–1:15 | 4 | Open **My kitchen**, toggle one ingredient, show **Your Kitchen Potential** | "Nothing is assumed. The app shows what is ready now, and what is one ingredient away." |
| 1:15–1:35 | 5 | Start a wellness check, choose a mild symptom, answer through | "Safety comes first: warning signs, headache red flags, then severity, age, allergies, medicines." |
| 1:35–1:55 | 6 | Results screen | "At most three preparations. Each one carries amounts, steps, cautions, allergy, age, pregnancy and medicine notes. Missing ingredients are labelled." |
| 1:55–2:15 | 7 | Open a preparation, start guided mode, ask one question | "A beginner can follow this. Ask SWANIRMIT explains terms and amounts from a hand-written local guide — it is not a generative model." |
| 2:15–2:30 | 8 | Open Explore Your Kitchen → Tulsi | "Every ingredient is labelled: traditional use, food and comfort, general wellness. We never call tradition proof." |
| 2:30–2:50 | 9 | **The safety demonstration** | "Now the part most recipe apps will not show." Read the withheld panel. "For a seizure, SWANIRMIT shows no preparation. It sends you to urgent care." |
| 2:50–3:00 | 10 | Close on the venture | "The app is free. Schools and community programmes pay for reviewed learning modules. First we run a 120-person pilot and publish the real numbers, including what fails." |

## The ten-step path inside the app

1. **Brand** — Step 1.
2. **Problem** — Step 2.
3. **Demo profile** — button opens `/auth?mode=signup`.
4. **Kitchen** — button opens `/inventory`; show the two counts and the ready list.
5. **Wellness check** — button opens `/questionnaire`; choose e.g. Sore throat, mild, 1–3 days, adult.
6. **Results** — reached automatically after the questionnaire.
7. **Preparation** — open "Warm ginger & lemon sipper"; tap **Start guided preparation**; then ask
   "How much water do I need?" in Ask SWANIRMIT.
8. **Ingredient library** — `/ingredients` → Tulsi.
9. **Safety demonstration** — Step 9 renders the real engine result for "Seizure".
10. **Vision** — Step 10 or `/profile`.

## The safety demonstration (exact wording)

> "This is the same rules engine, run on one answer: seizure. No preparation is suggested. The
> screen says urgent medical help, explains why, and tells the person not to rely on a home
> preparation while arranging care. That refusal is the product. A recipe site cannot do this."

Then pause. Let the panel read the red panel. Do not fill the silence.

## Three questions to invite

- "Would you like to see what happens with a headache red flag?"
- "Would you like to see the ingredient page for honey, including the infant warning?"
- "Would you like to see the inventory honesty — what happens when an ingredient is missing?"

Each has a real screen; do not improvise a claim.

## Reset at the end

On `/demo`, scroll to **Demo reset** → **Reset demo data** → confirm. It clears only the guided
demo marker and position. State aloud: "This does not touch the saved profile, kitchen or history."

If a real profile was created during the demo and you want a clean device, sign out from Profile —
but only on a demo device, never on a judge's or a user's phone.

## Failure fallbacks

| Problem | Response |
| --- | --- |
| No network | Say so; show the deck; offer the screenshots in the deck's product slide. Do not claim the live app is working. |
| Page will not load | Reload once; if it fails, continue with the deck and state the limitation. |
| Microphone/room too loud | Do not rely on audio; the red panel is readable. |
| Judge asks for a feature that is not built | "That is planned, not built. Here is what exists today." |

## What not to do

- Do not call Ask SWANIRMIT "AI".
- Do not say "clinically proven", "doctor-approved" or "cures".
- Do not claim any user numbers, school partnerships or revenue.
- Do not skip the safety demonstration to save time. It is the strongest 20 seconds.
