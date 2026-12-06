# SWANIRMIT — Judge Preparation: 28 Challenging Questions

**How to use this document:** learn the shape of each answer, not the wording. If a claim is not
true yet, say "planned" or "not built". Never defend a feature that does not exist.

---

### 1. Why did you create SWANIRMIT?

Because Indian households already use kitchen knowledge every day, but the safety context is
missing. Families know the remedy; they often do not know who should avoid it or when a symptom
needs a clinician. SWANIRMIT is the layer that adds caution, not another list of claims.

### 2. What is actually innovative here?

Not the ingredient matching. The innovation is responsible knowledge design: refusal as a feature,
three visibly separate knowledge lanes, an inspectable rules engine, and honest inventory matching
that labels missing ingredients instead of assuming them. The refusal screen is the product.

### 3. Why would someone use this instead of searching online?

Search gives an answer. It rarely gives a consistent safety screen, allergy exclusion, age limits,
pregnancy notes and medicine cautions in one place. SWANIRMIT is faster for this narrow job and it
is willing to say "do not use a preparation here". It is also local-first and free.

### 4. What makes the recommendation engine trustworthy?

Determinism and transparency. It is a small hand-written rule set in TypeScript, not a model. Every
result screen lists the rules that applied. Emergency signs, headache red flags, severe or
prolonged symptoms, infant honey risk and allergies override suggestions. Anyone can inspect the
logic in `src/lib/wellness-engine.ts`.

### 5. Is "trustworthy" the same as "clinically validated"?

No. The logic is inspectable, which is different from clinically validated. No clinician has signed
off the content yet, and we say that on the record. Independent safety review is the first budget
line in the ₹10 lakh plan.

### 6. How do you handle medical safety?

Safety is a gate before any suggestion. A warning-sign screen runs first, followed by headache red
flags, then severity, duration, age, allergies, conditions, pregnancy and medicines. Any red flag
routes to urgent in-person care and withholds preparations. Severe or week-long symptoms withhold
preparations without emergency routing. Honey is excluded for infants. The app never diagnoses,
never doses and never tells anyone to stop prescribed treatment.

### 7. How do you distinguish traditional knowledge from evidence?

Every ingredient page and preparation labels its knowledge: traditional household use, everyday
food and comfort practice, or general wellness information. The copy repeats that traditional use
is not proof of a medical effect. We do not claim immunity boosting, detoxification or cures. The
research budget funds evidence briefs that separate the two explicitly.

### 8. What is the target market?

Users are Indian households, students and young adults. The first paying segment is institutions:
schools, colleges, community groups and CSR education programmes. Households stay free. The wedge
is one reviewed learning module sold to one institution at a time.

### 9. Who will pay?

Schools and colleges for facilitated learning modules; NGOs and CSR programmes for sponsored
community modules; later, publishers for reviewed content licensing. No household is charged for
safety information.

### 10. How will you earn revenue?

Three ethical lines: institution programmes and workshops, premium reviewed content packs, and
sponsored education modules with no sponsor influence over safety content. Hosting is near zero, so
a small number of programmes can cover review and translation costs.

### 11. Have you earned any revenue?

No. There are no customers, no signed partners and no revenue. The model is a plan with labelled
assumptions, not traction.

### 12. Who are your competitors?

Generic recipe and home-remedy websites, YouTube videos, search engines, wellness apps and
telemedicine services. We have not completed a formal competitor benchmark, and we do not name
competitors as unsafe. SWANIRMIT's difference is the safety layer and the refusal behaviour, not
the recipes.

### 13. What stops a big platform from copying you?

Nothing technically. A large platform could add disclaimers quickly. What is slower to copy is a
published review process, named reviewers, a correction log and community trust. That is the asset
we are building.

### 14. How will you reach rural communities?

Through existing community structures: schools, SHGs, anganwadi-linked programmes and local health
workers. Offline readiness matters more than a fancy app; the static build already works after
first load, and printable QR cards are in the outreach plan. We have not yet run a rural pilot.

### 15. How will you support Indian languages?

English is available. Hindi is planned with a strict rule: safety-critical strings are published
only after a fluent human reviewer checks them. Machine translation is not acceptable for warning
signs, allergy, age, pregnancy or medicine text. The app shows this status honestly rather than
shipping unreviewed Hindi.

### 16. How will you protect user information?

Today there is no account and no server. Profile, kitchen list and history stay in the device's
local storage. No analytics, no advertising tracker, no cloud copy. If a cloud feature is added, it
will need consent, data minimisation, encryption and a privacy review before launch.

### 17. What will you do with ₹10 lakh?

27% for safety and evidence review, 27% for pilot and community validation, 22% for product,
9% for reviewed language work, 7% for awareness, 5% for hosting and 3% contingency. The exact table
with purposes and outcomes is in the plan, and it totals exactly ₹10,00,000.

### 18. Isn't 22% on product too low?

No. The product already works. The binding constraints are trust and evidence, not features. We
would rather fund a clinician's review and a real pilot than another screen.

### 19. How will you measure success?

By comprehension, not downloads. Primary indicators: onboarding completion, ingredient
exploration, preparation completion, correct answer on an emergency scenario, ability to name a
situation where a preparation is withheld, and satisfaction. Denominators are always reported.

### 20. What are the current limitations?

Thirteen preparations and practices, mostly drinks. Fifteen library ingredients. English only. No clinical review, no
automated test suite in the repo, no native iOS/Android build tested, no user pilot, no revenue.
The assistant is deterministic, not generative AI.

### 21. Is this a medical device? Will it need regulation?

The intent is general wellness education, not diagnosis or treatment, and there are no dosing or
cure claims. That said, we have not obtained a regulatory opinion. Before scaling, we will take
legal and regulatory advice on the classification of symptom-based guidance in India.

### 22. What if the app is wrong about an ingredient?

The content is conservative and sourced from general food-safety and household practice, but
errors are possible. The plan includes named review, a correction log and a visible way to report a
problem. The app repeatedly tells users to confirm allergies and medicines with a pharmacist or
clinician.

### 23. Why not add generative AI?

Because the safety, privacy, cost and review requirements are not in place. A generative model
could produce a plausible but unsafe suggestion. If added later, it would sit behind a
server-side red-flag gate, with a clinician-reviewed policy, strict output validation, no diagnosis
and no dosing. That is a funded milestone, not a feature to bolt on.

### 24. What is your evidence that people want this?

We do not have survey evidence yet. The evidence today is that household remedy practice is
widespread and that safety information is inconsistently presented. Turning that observation into
evidence is exactly what the pilot is for.

### 25. How is this different from Ayurveda apps?

We do not prescribe Ayurvedic medicines, herbs as treatment, or doses. SWANIRMIT stays at the level
of ordinary kitchen food and comfort preparations, with explicit refusal and medical escalation. It
is education, not a therapy.

### 26. What would you build next?

Three things: a reviewed Hindi module, read-aloud and larger-text accessibility, and an institution
pilot kit with pre/post assessment. After that, offline packs and a simple facilitator dashboard.

### 27. What happens if you do not win?

The product stays live and free. We run a smaller pilot with the institutions we can reach, publish
the counts, and use the results to approach a school or NGO directly. The award accelerates review
and validation; it is not the reason the product exists.

### 28. Why should we trust a student team with this?

You should trust the process, not the age. The app is live, the safety logic is inspectable, the
limitations are written down, and the budget is weighted toward independent review rather than
marketing. We are asking for scrutiny — including a reviewer who can tell us we are wrong.

---

## Three answers to rehearse until they are natural

**"It's just a recipe app."**
> "A recipe app shows a remedy. We show when not to. The refusal screen — seizure, chest pain,
> headache red flag — is the difference, and it is live."

**"Where is the AI?"**
> "There isn't any, deliberately. The engine is deterministic so every result can be explained and
> reviewed. If we add AI later, it goes behind the same safety gate."

**"What traction do you have?"**
> "A working product, a public URL and a passed build. No users yet. The pilot is designed and
> funded in the plan; we will publish the real numbers, including what fails."
