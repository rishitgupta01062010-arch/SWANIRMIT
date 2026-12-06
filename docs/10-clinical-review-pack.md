# SWANIRMIT — Clinical & Pharmacy Review Pack

> **Status: unreviewed draft. Not medically validated, not clinically approved, and not a treatment protocol.**
> This pack exists so a qualified doctor and pharmacist can check what the product says before any pilot
> with real users. It is generated from the shipped app data by `scripts/generate-review-pack.mjs`,
> so the quantities and cautions below are exactly what users see.

Generated: 2026-12-06 · Preparations and practices: 14 · Ingredients: 15 · Symptoms: 19

## 1. What is being reviewed

SWANIRMIT is a free, local-first web app for Indian households. A user answers a safety screen, chooses symptoms,
duration, severity, age range, allergies, existing conditions, pregnancy status and medicines. A deterministic rules
engine then either suggests up to three kitchen preparations, or withholds preparations and shows comfort and care
guidance. It never prescribes, never gives a medicine dose, and never claims a cure.

What the reviewer is asked to confirm, in order of importance:

1. **Nothing here would delay emergency care**, and the emergency routing is complete for the warning signs listed.
2. **No preparation is unsafe for a group who could reach it** (infants, children, pregnancy, older adults, common conditions).
3. **Quantities and instructions are ordinary culinary amounts**, not therapeutic doses, and are unambiguous.
4. **Interaction and allergy cautions are adequate** for a lay reader, or say when to ask a pharmacist.
5. **The evidence wording is honest** — traditional use is labelled traditional, not proven.

## 2. Preparations and practices in the current build

| # | Preparation | Type | Time | Age gate | Listed for |
| --- | --- | --- | --- | --- | --- |
| 1 | Warm ginger & lemon sipper | drink | 8 min | no explicit gate | Cough, Sore throat, Mild cold symptoms, Nasal discomfort |
| 2 | Tulsi & ginger warm infusion | drink | 10 min | no explicit gate | Cough, Sneezing, Sore throat, Mild cold symptoms, Nasal discomfort |
| 3 | Cumin & ajwain warm water | drink | 8 min | no explicit gate | Mild digestive discomfort, Bloating, Indigestion, Appetite-related discomfort |
| 4 | Warm turmeric milk | drink | 6 min | no explicit gate | Sleep difficulty, Muscle cramps, Back pain, General body discomfort, Fatigue |
| 5 | Honey & lemon warm drink | drink | 5 min | no explicit gate | Cough, Sore throat |
| 6 | Tulsi leaf infusion with honey | drink | 8 min | no explicit gate | Cough, Sore throat, Mild cold symptoms |
| 7 | Pepper & turmeric warm milk | drink | 7 min | no explicit gate | Sleep difficulty, Muscle cramps, Back pain, General body discomfort |
| 8 | Fennel & mint after-meal sip | drink | 7 min | no explicit gate | Mild digestive discomfort, Bloating, Indigestion, Appetite-related discomfort, Mild nausea |
| 9 | Coriander & cumin cool-water | drink | 5 min | no explicit gate | Mild digestive discomfort, Bloating, Indigestion |
| 10 | Cardamom & cinnamon warm milk | drink | 7 min | no explicit gate | Sleep difficulty, Fatigue, General body discomfort, Mild cold symptoms |
| 11 | Mint & lemon cool-water | drink | 3 min | no explicit gate | Nasal discomfort, Mild cold symptoms, Sneezing |
| 12 | Warm salt-water gargle | practice | 2 min | 6+ years | Sore throat, Mild cold symptoms |
| 13 | Plain water, sipped slowly | practice | 1 min | no explicit gate | * |
| 14 | Plain, soft comfort food | food | 10–15 min | no explicit gate | Mild digestive discomfort, Bloating, Indigestion, Mild nausea |

## 3. Preparation detail

### 3.1 Warm ginger & lemon sipper

- **ID:** `ginger-lemon-sipper` · **Type:** drink · **Time:** 8 min
- **Listed for:** Cough, Sore throat, Mild cold symptoms, Nasal discomfort
- **Evidence basis:** NHS guidance for cough and sore throat recommends rest, plenty of fluids and warm drinks. It notes limited evidence that hot lemon and honey eases cough. Ginger has been studied for nausea, not for treating throat infection.
- **What is unproven:** There is no reliable evidence that this drink treats or shortens a throat or chest infection. Relief of dryness and the comfort of a warm drink are the realistic benefits.
- **Source:** NHS — Cough — https://www.nhs.uk/symptoms/cough (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- 2–3 thin slices fresh ginger
- 1 small squeeze of lemon

**Preparation instructions (exactly as displayed)**

1. Bring the water to a gentle boil, then add the ginger.
2. Simmer briefly and let it cool until comfortably warm.
3. Add a small squeeze of lemon just before drinking.

**Serving / use:** Strain out the ginger slices and sip it from a cup. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. It is an ordinary warm drink, not a medicine, and there is no set amount to drink.

**Stated limitations:** This is comfort care only. It does not treat an infection, asthma, or another medical cause of cough.

**Cautions shown to the user**

- General safety: Avoid any ingredient you are allergic to. Ginger can be unsuitable with some medicines or bleeding conditions—ask a pharmacist if you are unsure.
- Who should avoid it: Avoid if you have reacted to ginger or lemon before, or if citrus makes reflux or mouth irritation worse. Ask a pharmacist first if you take blood-thinning medicines.
- Allergy: Contains ginger and lemon (citrus). Skip it if either is on your allergy list.
- Age: Suitable for older children as a small warm drink. Not for babies; a child under 12 months should only have breast milk or formula plus usual foods.
- Pregnancy and breastfeeding: Small amounts of ginger in food are common in pregnancy, but check with your clinician before using it as a regular herbal drink, and avoid it if you have had unusual bleeding.
- Medicines: Ginger may interact with blood thinners and some medicines. Lemon may irritate a sensitive stomach. Ask a pharmacist if you take regular medication.

**Why the app may suggest it:** Selected for cough, sore throat or cold-type discomfort when ginger and lemon are in the kitchen.

**Reviewer notes:** ______________________________________________

### 3.2 Tulsi & ginger warm infusion

- **ID:** `tulsi-warm-infusion` · **Type:** drink · **Time:** 10 min
- **Listed for:** Cough, Sneezing, Sore throat, Mild cold symptoms, Nasal discomfort
- **Evidence basis:** NCCIH lists holy basil among the herbs it reviews and notes that human research is limited. NHS cold and cough guidance emphasises rest and fluids rather than herbal cures.
- **What is unproven:** Claims that tulsi prevents or treats infections are not established. The aroma and warmth are the dependable comfort, not an antiviral effect.
- **Source:** NCCIH — Herbs at a Glance — https://www.nccih.nih.gov/health/herbsataglance (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- 4–5 washed tulsi leaves
- 1–2 thin slices fresh ginger

**Preparation instructions (exactly as displayed)**

1. Warm the water with tulsi and ginger until it reaches a gentle simmer.
2. Turn off the heat and steep covered for a few minutes.
3. Strain and allow it to cool to a comfortable temperature.

**Serving / use:** Strain into a cup and drink it warm, in small sips. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. It is a tea-like infusion, not a medicinal dose.

**Stated limitations:** It is not a treatment for allergies, flu, COVID-19, or breathing problems.

**Cautions shown to the user**

- General safety: Skip if you have reacted to tulsi or ginger before. If pregnant, managing a condition, or taking medicines, check with a clinician or pharmacist before using herbal preparations.
- Who should avoid it: Avoid with a known tulsi or ginger allergy. Ask a pharmacist before regular use if you take blood thinners, diabetes medicines, or blood-pressure medicines.
- Allergy: Contains tulsi (holy basil) and ginger. Avoid if either causes a reaction for you.
- Age: A small, weak, warm infusion may suit older children. Do not give herbal drinks to babies, and never add honey for a child under 12 months.
- Pregnancy and breastfeeding: Herbal infusions are usually best kept occasional in pregnancy. Ask your clinician before drinking tulsi regularly, and avoid it if you have had bleeding or a threatened miscarriage.
- Medicines: Tulsi and ginger may interact with blood thinners, diabetes medicines and blood-pressure medicines. Check with a pharmacist if you take any of these.

**Why the app may suggest it:** Selected for sneezing, cough, sore throat or cold-type discomfort when tulsi and ginger are available.

**Reviewer notes:** ______________________________________________

### 3.3 Cumin & ajwain warm water

- **ID:** `cumin-ajwain-water` · **Type:** drink · **Time:** 8 min
- **Listed for:** Mild digestive discomfort, Bloating, Indigestion, Appetite-related discomfort
- **Evidence basis:** NHS indigestion guidance focuses on eating habits, raised head position during sleep, and avoiding rich, spicy or fatty food near bedtime. There is no strong trial evidence for cumin or ajwain waters.
- **What is unproven:** It is not established that this water reduces bloating or speeds digestion. The warm drink and a pause after eating are the likely comfort.
- **Source:** NHS — Indigestion — https://www.nhs.uk/conditions/indigestion (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- ½ teaspoon cumin
- ¼ teaspoon ajwain

**Preparation instructions (exactly as displayed)**

1. Add cumin and ajwain to the water and bring it to a gentle simmer.
2. Simmer briefly, strain, and cool until comfortably warm.
3. Take small sips only if it feels agreeable.

**Serving / use:** Strain the seeds out and sip a little from a cup, preferably after a meal. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. There is no set amount; a few small sips are enough.

**Stated limitations:** It does not evaluate or treat abdominal pain, infection, food poisoning, ulcers, or reflux.

**Cautions shown to the user**

- General safety: Do not use this to delay care for severe, persistent, or localized abdominal pain. If pregnant, taking medicines, or living with a digestive condition, ask a clinician before herbal preparations.
- Who should avoid it: Avoid if you are allergic to cumin or ajwain, or if strong spices worsen your reflux or gastritis. Not for babies or young toddlers.
- Allergy: Contains cumin and ajwain (carom seed). Skip if either is on your allergy list.
- Age: For older children only, in small sips. Do not give spiced waters to infants or young toddlers.
- Pregnancy and breastfeeding: Culinary amounts of cumin are common in pregnancy, but a concentrated seed water is best checked with your clinician first, especially with any abdominal pain or bleeding.
- Medicines: Ajwain and cumin may affect blood clotting and blood sugar. Ask a pharmacist if you take blood thinners or diabetes medicines.

**Why the app may suggest it:** Selected for mild digestive discomfort, bloating or fullness when cumin and ajwain are available.

**Reviewer notes:** ______________________________________________

### 3.4 Warm turmeric milk

- **ID:** `turmeric-milk` · **Type:** drink · **Time:** 6 min
- **Listed for:** Sleep difficulty, Muscle cramps, Back pain, General body discomfort, Fatigue
- **Evidence basis:** NCCIH notes that turmeric has been studied mainly as a supplement (curcumin), often at doses far above a culinary pinch, and that evidence for most conditions is inconclusive. Warm milk as a bedtime routine is a cultural habit, not a sleep treatment.
- **What is unproven:** A pinch of turmeric in milk is not shown to reduce pain or improve sleep. Claims about curcumin in supplements do not transfer to a pinch in a cup.
- **Source:** NCCIH — Turmeric: usefulness and safety — https://www.nccih.nih.gov/health/turmeric (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup milk or suitable non-dairy alternative
- A small pinch of turmeric

**Preparation instructions (exactly as displayed)**

1. Warm the milk gently; do not let it boil over.
2. Stir in a small pinch of turmeric until evenly mixed.
3. Let it cool to a comfortable drinking temperature.

**Serving / use:** Pour into a cup and drink it warm before bed or after a long day. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. Keep the turmeric to the small pinch listed.

**Stated limitations:** It does not treat injury, persistent pain, sleep disorders, or inflammation requiring medical care.

**Cautions shown to the user**

- General safety: Avoid with a milk allergy or intolerance unless using an appropriate alternative. Turmeric may not suit everyone, including people with some gallbladder conditions or medicine interactions—ask a pharmacist if unsure.
- Who should avoid it: Avoid with a milk allergy, or if turmeric has upset your stomach before. People with gallstones or bile-duct problems should ask a clinician before regular turmeric use.
- Allergy: Contains milk (dairy). Use a non-dairy alternative only if you know it suits you, and check its label for allergens.
- Age: A small cup of warm milk is suitable for children over 12 months. Never give honey with it to a child under 12 months. Keep turmeric to a culinary pinch.
- Pregnancy and breastfeeding: A culinary pinch of turmeric in milk is generally treated as food, but keep it small and ask your clinician before taking turmeric regularly or in supplements during pregnancy.
- Medicines: Turmeric may interact with blood thinners and some diabetes or stomach medicines. Milk can reduce absorption of some antibiotics—separate them by a couple of hours and ask a pharmacist.

**Why the app may suggest it:** Selected for night-time wind-down, muscle tiredness or general body discomfort when turmeric and milk are available.

**Reviewer notes:** ______________________________________________

### 3.5 Honey & lemon warm drink

- **ID:** `honey-lemon-soother` · **Type:** drink · **Time:** 5 min
- **Listed for:** Cough, Sore throat
- **Evidence basis:** NHS cough guidance mentions a hot lemon and honey drink as something people can try, while noting limited evidence that it helps. Honey is not recommended for babies under 1 year because of botulism risk.
- **What is unproven:** It is not proven to shorten an infection or treat tonsillitis. Any relief is likely to be temporary soothing of a dry throat.
- **Source:** NHS — Cough — https://www.nhs.uk/symptoms/cough (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup warm drinking water
- 1 teaspoon honey
- 1 small squeeze of lemon

**Preparation instructions (exactly as displayed)**

1. Warm the water until it is pleasantly warm, not boiling.
2. Stir in the honey until it dissolves.
3. Add a small squeeze of lemon and sip slowly.

**Serving / use:** Drink it warm, in slow sips. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. Honey is a food, not a medicine, and the amount stays at one teaspoon.

**Stated limitations:** It is not a treatment for throat infection, tonsillitis, or allergies, and it will not shorten an illness.

**Cautions shown to the user**

- General safety: Never give honey to a child under 12 months — it can cause infant botulism. Avoid if you are allergic to honey or pollen, or to citrus.
- Who should avoid it: Children under 12 months must never have honey. Avoid with a honey or pollen allergy, with a citrus allergy, or if sweet drinks cause tooth discomfort or make blood sugar harder to manage.
- Allergy: Contains honey (bee pollen traces) and lemon. Avoid if either is on your allergy list.
- Age: Only for children over 12 months. Honey is unsafe for infants under 12 months because of infant botulism risk.
- Pregnancy and breastfeeding: Honey and lemon in a warm drink are generally fine in pregnancy. Avoid unpasteurised honey if you have been advised to, and ask your clinician if you have gestational diabetes.
- Medicines: Honey is a sugar and affects blood glucose. If you take diabetes medicines or insulin, keep the amount small and ask your clinician or dietitian.

**Why the app may suggest it:** Selected for sore throat or cough when honey and lemon are available, and honey is age-appropriate.

**Reviewer notes:** ______________________________________________

### 3.6 Tulsi leaf infusion with honey

- **ID:** `tulsi-honey-sip` · **Type:** drink · **Time:** 8 min
- **Listed for:** Cough, Sore throat, Mild cold symptoms
- **Evidence basis:** NCCIH notes limited human research on holy basil. NHS guidance supports warm drinks and rest for cough, with limited evidence for honey-based drinks.
- **What is unproven:** No reliable evidence shows this infusion treats infection or allergy. The comfort is warmth, sweetness and a pause.
- **Source:** NCCIH — Herbs at a Glance — https://www.nccih.nih.gov/health/herbsataglance (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- 4–5 washed tulsi leaves
- ½ teaspoon honey

**Preparation instructions (exactly as displayed)**

1. Pour just-boiled water over the washed tulsi leaves.
2. Cover and steep for a few minutes, then strain.
3. Wait until the drink is warm, not hot, then stir in the honey.

**Serving / use:** Strain into a cup, let it cool to comfortable drinking temperature, then add the honey and sip. Serve it comfortably warm, never hot, and stop if it does not feel agreeable.

**Stated limitations:** It does not treat allergies, infections, or breathing problems, and it is not a cough medicine.

**Cautions shown to the user**

- General safety: Never give honey to a child under 12 months. Skip if you have reacted to tulsi or honey before, and check with a clinician or pharmacist if pregnant or taking regular medicines.
- Who should avoid it: Children under 12 months must never have honey. Avoid with tulsi, honey or pollen allergy.
- Allergy: Contains tulsi (holy basil) and honey, which may carry pollen traces.
- Age: Only for children over 12 months because of the honey. For babies, offer only breast milk or formula.
- Pregnancy and breastfeeding: Keep herbal infusions occasional in pregnancy and ask your clinician before regular tulsi use, particularly with any bleeding history.
- Medicines: Tulsi may interact with blood thinners, diabetes medicines and blood-pressure medicines; honey affects blood sugar. Ask a pharmacist if either applies.

**Why the app may suggest it:** Selected for sore throat, cough or cold-type discomfort when tulsi and honey are available, and honey is age-appropriate.

**Reviewer notes:** ______________________________________________

### 3.7 Pepper & turmeric warm milk

- **ID:** `pepper-turmeric-milk` · **Type:** drink · **Time:** 7 min
- **Listed for:** Sleep difficulty, Muscle cramps, Back pain, General body discomfort
- **Evidence basis:** NCCIH describes turmeric research as inconclusive for most conditions and largely based on supplements, not culinary pinches. Black pepper is used here for flavour, not treatment.
- **What is unproven:** There is no established pain-relief or sleep benefit from these pinches. It is a warm drink, described as one.
- **Source:** NCCIH — Turmeric: usefulness and safety — https://www.nccih.nih.gov/health/turmeric (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup milk or suitable non-dairy alternative
- A small pinch of turmeric
- A very small pinch of ground black pepper

**Preparation instructions (exactly as displayed)**

1. Warm the milk gently on a low heat.
2. Stir in the small pinch of turmeric and the very small pinch of pepper.
3. Take it off the heat and let it cool to a comfortable temperature.

**Serving / use:** Pour into a cup and drink it warm. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. More spice is not better; keep to the pinches listed.

**Stated limitations:** It does not treat pain, inflammation or illness, and it is not a substitute for prescribed care.

**Cautions shown to the user**

- General safety: Avoid with a milk allergy or intolerance unless using a suitable alternative. Pepper can irritate the stomach and is not for infants.
- Who should avoid it: Avoid with milk allergy, with a pepper or turmeric intolerance, or if you have an active stomach ulcer or severe reflux.
- Allergy: Contains milk (dairy). Use only a non-dairy alternative you already know suits you, and read its label.
- Age: For children over 12 months only, in a small cup. Skip the pepper for young children, and never add honey under 12 months.
- Pregnancy and breastfeeding: Culinary pinches of turmeric and pepper are generally treated as food in pregnancy. Keep amounts small and check with your clinician before regular use.
- Medicines: Turmeric and pepper may affect how some medicines are absorbed or metabolised. Ask a pharmacist if you take blood thinners or regular medication.

**Why the app may suggest it:** Selected for night-time wind-down, muscle tiredness or general body discomfort when milk, turmeric and black pepper are available.

**Reviewer notes:** ______________________________________________

### 3.8 Fennel & mint after-meal sip

- **ID:** `fennel-mint-sip` · **Type:** drink · **Time:** 7 min
- **Listed for:** Mild digestive discomfort, Bloating, Indigestion, Appetite-related discomfort, Mild nausea
- **Evidence basis:** NHS indigestion guidance recommends adjusting eating habits and avoiding rich, spicy or fatty meals before bed. Evidence for fennel and mint infusions in ordinary food amounts is limited.
- **What is unproven:** It is not established that this sip reduces gas or speeds digestion. The after-meal pause and the fresh taste are the realistic benefits.
- **Source:** NHS — Indigestion — https://www.nhs.uk/conditions/indigestion (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- ½ teaspoon fennel seeds
- 4–5 fresh mint leaves

**Preparation instructions (exactly as displayed)**

1. Lightly crush the fennel seeds with the back of a spoon.
2. Warm the water with the fennel, then turn off the heat and add the mint leaves.
3. Cover for a few minutes, strain, and cool until comfortably warm.

**Serving / use:** Strain and sip a small cup after a meal. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. A few sips are enough; there is no set amount.

**Stated limitations:** It does not treat reflux, ulcers, food poisoning or persistent abdominal pain.

**Cautions shown to the user**

- General safety: Do not use this to delay care for severe, one-sided or worsening abdominal pain, vomiting, or fever. Ask a clinician before regular use if pregnant or taking medicines.
- Who should avoid it: Avoid with a known fennel or mint allergy, or if strong flavours worsen reflux. Not for babies or young toddlers.
- Allergy: Contains fennel (a celery-family seed) and mint. Skip if either is on your allergy list.
- Age: Small sips for older children only. Not for babies or young toddlers.
- Pregnancy and breastfeeding: Culinary amounts are common in pregnancy. Ask your clinician before drinking it regularly, especially with any abdominal pain or bleeding.
- Medicines: Fennel and mint are generally foods, but concentrated amounts may affect blood sugar or clotting. Ask a pharmacist if you take regular medicines.

**Why the app may suggest it:** Selected for mild digestive discomfort, bloating or appetite-related fullness when fennel and mint are available.

**Reviewer notes:** ______________________________________________

### 3.9 Coriander & cumin cool-water

- **ID:** `coriander-cumin-water` · **Type:** drink · **Time:** 5 min
- **Listed for:** Mild digestive discomfort, Bloating, Indigestion
- **Evidence basis:** NHS guidance for mild indigestion and dehydration centres on fluids and eating habits. There is no strong trial evidence for coriander water.
- **What is unproven:** No established digestive benefit beyond taking a pleasant fluid. It is not a cooling treatment for heat stroke.
- **Source:** NHS — Indigestion — https://www.nhs.uk/conditions/indigestion (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- A small handful of fresh coriander leaves
- ¼ teaspoon cumin seeds

**Preparation instructions (exactly as displayed)**

1. Wash the coriander leaves well, then tear them roughly.
2. Lightly crush the cumin seeds.
3. Stir both into drinking water, leave for a few minutes, then strain if you prefer.

**Serving / use:** Drink it cool or at room temperature, with or after a meal. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. It is an ordinary flavoured water.

**Stated limitations:** It does not rehydrate faster than water, treat heat illness, or treat a digestive condition.

**Cautions shown to the user**

- General safety: Skip it if coriander or cumin has caused a reaction before. In very hot weather, heat exhaustion and heat stroke need real cooling and medical help, not a flavoured drink.
- Who should avoid it: Avoid with a known coriander or cumin allergy, or if strong flavours worsen reflux.
- Allergy: Contains coriander and cumin. Skip if either is on your allergy list.
- Age: For older children as a food drink. Not a substitute for breast milk or formula for babies.
- Pregnancy and breastfeeding: Culinary amounts are usual in pregnancy. Keep it as a food drink rather than a regular herbal preparation.
- Medicines: Culinary amounts are not expected to interact with medicines. Ask a pharmacist before concentrated or daily use if you take blood thinners or diabetes medicines.

**Why the app may suggest it:** Selected as a refreshing fluid option for mild digestive discomfort when coriander and cumin are available.

**Reviewer notes:** ______________________________________________

### 3.10 Cardamom & cinnamon warm milk

- **ID:** `cardamom-cinnamon-milk` · **Type:** drink · **Time:** 7 min
- **Listed for:** Sleep difficulty, Fatigue, General body discomfort, Mild cold symptoms
- **Evidence basis:** NCCIH reviews cinnamon and notes that evidence for most health uses is limited, and that cassia cinnamon contains coumarin. Warm milk at bedtime is a cultural routine, not a sleep treatment.
- **What is unproven:** No established benefit for fatigue or sleep. Persisting tiredness should be assessed rather than treated with a drink.
- **Source:** NCCIH — Herbs at a Glance — https://www.nccih.nih.gov/health/herbsataglance (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup milk or suitable non-dairy alternative
- 1 crushed green cardamom pod
- A very small pinch of cinnamon

**Preparation instructions (exactly as displayed)**

1. Lightly crush the cardamom pod so the seeds are exposed.
2. Warm the milk with the cardamom and cinnamon on a low heat.
3. Strain if you prefer, then cool to a comfortable drinking temperature.

**Serving / use:** Strain into a cup and sip it warm. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. Keep the cinnamon to a very small pinch.

**Stated limitations:** It does not treat fatigue, anaemia, sleep disorders or pain. Tiredness that lasts needs medical assessment, not a spiced drink.

**Cautions shown to the user**

- General safety: Avoid with a milk allergy unless using a suitable alternative. Cassia cinnamon contains coumarin, so keep amounts small and avoid daily large intake.
- Who should avoid it: Avoid with milk allergy, or if cinnamon or cardamom has upset your stomach. People with liver conditions should keep cassia cinnamon intake low.
- Allergy: Contains milk (dairy), cardamom and cinnamon. Use only a non-dairy alternative you already know suits you.
- Age: A small cup for children over 12 months. Skip strong spices for toddlers and never add honey under 12 months.
- Pregnancy and breastfeeding: Culinary amounts are generally treated as food. Keep amounts small and ask your clinician before regular use in pregnancy.
- Medicines: Cinnamon in large amounts may affect blood sugar and liver enzymes. Ask a pharmacist if you take diabetes medicines, blood thinners or liver-affecting medicines.

**Why the app may suggest it:** Selected as a warm wind-down drink for tiredness or general body discomfort when milk, cardamom and cinnamon are available.

**Reviewer notes:** ______________________________________________

### 3.11 Mint & lemon cool-water

- **ID:** `mint-lemon-cooler` · **Type:** drink · **Time:** 3 min
- **Listed for:** Nasal discomfort, Mild cold symptoms, Sneezing
- **Evidence basis:** NHS guidance for cold-type illness recommends rest and plenty of fluids. It warns that children should not breathe steam from a bowl of hot water because of scalding risk.
- **What is unproven:** Mint in water does not decongest the nose. Any relief is from the cool sensation, the drink and the pause.
- **Source:** NHS — Respiratory tract infections — https://www.nhs.uk/conditions/respiratory-tract-infection (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 cup drinking water
- 5–6 fresh mint leaves
- 1 small squeeze of lemon

**Preparation instructions (exactly as displayed)**

1. Rinse the mint leaves and tear them lightly to release the aroma.
2. Add them to drinking water with a small squeeze of lemon.
3. Leave for a few minutes, then sip; strain if you prefer.

**Serving / use:** Drink it cool, not ice-cold. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. It is flavoured water, not a decongestant.

**Stated limitations:** It does not clear a blocked nose, treat sinus infection or allergy, or shorten a cold.

**Cautions shown to the user**

- General safety: Skip it if mint or citrus has caused a reaction. Mint can worsen reflux for some people, so stop if it does. It is a flavoured drink, not a decongestant.
- Who should avoid it: Avoid with a mint or citrus allergy, or if mint worsens reflux. Not for babies.
- Allergy: Contains mint and lemon (citrus). Skip if either is on your allergy list.
- Age: For older children as a food drink. Not for babies; offer breast milk or formula plus usual foods.
- Pregnancy and breastfeeding: Mint and lemon in ordinary drinks are generally fine in pregnancy. Ask your clinician if you have severe reflux.
- Medicines: Culinary amounts are not expected to interact with medicines. Ask a pharmacist about concentrated mint preparations.

**Why the app may suggest it:** Selected as a refreshing fluid option for a stuffy nose or cold-type discomfort when mint and lemon are available.

**Reviewer notes:** ______________________________________________

### 3.12 Warm salt-water gargle

- **ID:** `salt-water-gargle` · **Type:** practice · **Time:** 2 min · **Minimum age:** 6 years
- **Listed for:** Sore throat, Mild cold symptoms
- **Evidence basis:** NHS sore throat guidance lists gargling with warm, salty water as a self-care measure, and states that children should not try it. It is a comfort measure, not an antibiotic.
- **What is unproven:** It is not established to shorten a throat infection. Relief of the scratchy sensation is usually brief.
- **Source:** NHS — Sore throat — https://www.nhs.uk/symptoms/sore-throat (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- ½ glass warm drinking water (about 120 ml)
- ¼ teaspoon salt

**Preparation instructions (exactly as displayed)**

1. Stir the salt into warm water until it dissolves.
2. Take a mouthful, gargle gently at the back of the throat for a few seconds.
3. Spit it out. Do not swallow it, and do not repeat more than a few times a day.

**Serving / use:** Use it as a rinse and spit it out. Make a fresh glass each time; do not keep leftovers.

**Stated limitations:** It does not treat a throat infection or remove the need for antibiotics when they are prescribed.

**Cautions shown to the user**

- General safety: Do not swallow the salty water. Children should be supervised, and a child who cannot gargle without swallowing should not do this. Stop if it stings badly.
- Who should avoid it: Not for children under 6, or anyone who cannot reliably gargle and spit. Avoid if you have been told to limit salt, for example with heart or kidney problems — ask your clinician first.
- Allergy: Contains salt. No other allergen is added.
- Age: Only for children aged 6 and over who can gargle and spit reliably, with adult supervision. Never for babies or toddlers.
- Pregnancy and breastfeeding: Gargling and spitting a salt rinse is generally fine in pregnancy. Do not swallow it, and ask your clinician if you have been advised to restrict salt.
- Medicines: Swallowing large amounts of salt can affect blood pressure and some medicines. Rinse and spit only.

**Why the app may suggest it:** Selected for a sore throat or cold-type discomfort. It is a rinse, suitable from age 6 with supervision.

**Reviewer notes:** ______________________________________________

### 3.13 Plain water, sipped slowly

- **ID:** `hydration-comfort` · **Type:** practice · **Time:** 1 min
- **Listed for:** *
- **Evidence basis:** NHS guidance for headache, cough and sore throat all recommends drinking plenty of water as basic self-care.
- **What is unproven:** Hydration is not a cure for any of these symptoms. It is supportive care only.
- **Source:** NHS — Headaches — https://www.nhs.uk/symptoms/headaches (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- 1 glass clean drinking water (about 240 ml)

**Preparation instructions (exactly as displayed)**

1. Pour a glass of clean drinking water.
2. Sip it slowly rather than drinking it all at once.
3. Keep water nearby and take small sips through the day if you can.

**Serving / use:** Sip at room temperature or comfortably warm. There is no set target here; drink to thirst unless a clinician has given you a fluid limit.

**Stated limitations:** Water is hydration, not a treatment. It will not fix a severe headache, an infection or a medical cause of tiredness.

**Cautions shown to the user**

- General safety: If you cannot keep fluids down, are vomiting repeatedly, or have been told to restrict fluids, do not force drinks — seek medical advice.
- Who should avoid it: Avoid forcing fluids if you are unable to swallow, are repeatedly vomiting, or have a heart or kidney condition with a fluid limit. Follow your clinician’s advice.
- Allergy: Plain water contains no allergens. Do not add anything you are allergic to.
- Age: Babies under 6 months should have only breast milk or formula; do not give extra water without medical advice. Older children can sip water with meals.
- Pregnancy and breastfeeding: Usual hydration advice applies in pregnancy. Ask your clinician if you have been given a fluid limit.
- Medicines: No expected interaction. If a medicine must be taken with a specific amount of water, follow the label.

**Why the app may suggest it:** A general hydration and comfort step. It needs nothing from your kitchen list, so it is available in every non-emergency situation.

**Reviewer notes:** ______________________________________________

### 3.14 Plain, soft comfort food

- **ID:** `plain-comfort-food` · **Type:** food · **Time:** 10–15 min
- **Listed for:** Mild digestive discomfort, Bloating, Indigestion, Mild nausea
- **Evidence basis:** NHS indigestion guidance recommends smaller, plain meals eaten slowly, avoiding rich, spicy or fatty food, and staying upright after eating. MedlinePlus bland-diet guidance lists soft, non-spicy, low-fibre foods as suitable when the stomach is unsettled. Neither source claims a bland meal treats the underlying cause.
- **What is unproven:** No specific bland food has been shown to treat or shorten an episode of indigestion or nausea. The comfort is from eating a small, familiar, non-irritating amount rather than from any medicinal effect.
- **Source:** NHS — Indigestion — https://www.nhs.uk/conditions/indigestion (product review date 2026-12-06)

**Ingredients and quantities (exactly as displayed)**

- A small bowl of plain, soft food — for example plain rice, a simple gruel or congee-style comfort food, or plain toast or biscuits for mild nausea.
- Make it with water or a suitable thin liquid; keep it plain and unsalted or very lightly salted.

**Preparation instructions (exactly as displayed)**

1. Choose a plain, soft food you already know suits you — plain rice, a simple gruel or congee-style comfort food, or plain toast or biscuits for mild nausea.
2. Make it with water or a suitable thin liquid, and keep it plain — no strong spices, no rich or fatty additions.
3. Eat a small amount slowly, and stop when you feel full or uncomfortable.

**Serving / use:** Eat a small portion while it is warm or at room temperature. Serve it comfortably warm, never hot, and stop if it does not feel agreeable. There is no set amount; a few spoonfuls or one small piece is enough if it feels agreeable.

**Stated limitations:** It does not treat an infection, ulcer, food poisoning, appendicitis, or any condition needing medical assessment. Severe, one-sided or worsening abdominal pain, repeated vomiting or fever needs a clinician, not a bland meal.

**Cautions shown to the user**

- General safety: Do not use this to delay care for severe or persistent abdominal pain, vomiting that will not stop, blood in vomit or stool, or fever. If pregnant, taking medicines or living with a digestive condition, ask a clinician before relying on any home food idea.
- Who should avoid it: Avoid rich, spicy, fried or fatty food, heavy meals, alcohol, and anything you know irritates your stomach. If even plain food makes you feel worse, stop and seek advice.
- Allergy: Plain rice, toast and biscuits can each carry allergens — check for wheat, gluten or other allergens on the label if you have a known allergy. Prepare it with a liquid you know suits you.
- Age: A small amount of plain, soft food may suit older children who can eat it safely. Babies under 12 months should have only breast milk or formula plus their usual foods — do not give honey under 12 months.
- Pregnancy and breastfeeding: Small amounts of plain, familiar food are generally fine in pregnancy. Avoid unpasteurised or undercooked ingredients, and ask your clinician if you have been advised to limit certain foods.
- Medicines: Plain food is unlikely to interact with medicines, but some medicines must be taken with or without food — follow the label or ask a pharmacist if you are unsure.

**Why the app may suggest it:** A general food-format comfort option for mild digestive discomfort or mild nausea when nothing stronger is suitable.

**Reviewer notes:** ______________________________________________

## 4. Ingredient safety statements as displayed

| Ingredient | Category | Allergy | Age | Pregnancy & breastfeeding | Medicines |
| --- | --- | --- | --- | --- | --- |
| Tulsi | Herbs & leaves | Tulsi is a basil-family herb. Avoid it if you have reacted to basil or similar herbs. If you have a pollen allergy, mention tulsi to a pharmacist or clinician before using it regularly. | A small, weak, warm infusion may suit older children. Herbal drinks are not for babies. Never add honey for a child under 12 months. | Ask your clinician before drinking tulsi regularly in pregnancy or while breastfeeding, particularly if you have had bleeding or a threatened miscarriage. | Tulsi may interact with blood thinners, diabetes medicines and blood-pressure medicines. Ask a pharmacist before using it regularly if you take any of these. |
| Ginger | Spices | Contains ginger. Avoid with a known ginger allergy. A citrus or spice sensitivity is separate, but mention both when you check. | Small amounts in food are usual for older children. Do not give strong ginger drinks to babies or young toddlers. Never add honey under 12 months. | Small culinary amounts are common in pregnancy. Check with your clinician before using ginger as a regular herbal drink, and avoid it if you have had unusual bleeding. | Ginger may interact with blood thinners and some diabetes or blood-pressure medicines. Ask a pharmacist if you take regular medication. |
| Turmeric | Spices | Turmeric is a ginger-family spice. Avoid it if you have reacted to it or to related spices. | A culinary pinch in food is usual for older children. Keep drinks to a small cup and skip strong spice for toddlers. | A culinary pinch in food is generally treated as food. Keep it small, and ask your clinician before taking turmeric regularly or as a supplement in pregnancy. | Turmeric may interact with blood thinners and some diabetes or stomach medicines. Ask a pharmacist if you take regular medication. |
| Cumin | Spices | Cumin is a seed spice. Avoid it if you have reacted to cumin or related seeds. | Small culinary amounts are usual in family food. Spiced waters are for older children only, in small sips. | Culinary amounts are common in pregnancy. Ask your clinician before a concentrated seed water, especially with abdominal pain or bleeding. | Cumin may affect blood clotting and blood sugar in large amounts. Ask a pharmacist if you take blood thinners or diabetes medicines. |
| Ajwain | Spices | Ajwain is a seed spice. Avoid it if you have reacted to it or to related seeds. | Only small culinary amounts for older children. Do not give spiced waters to babies or young toddlers. | Culinary amounts are usual in food. Ask your clinician before a concentrated ajwain water, especially with any abdominal pain. | Ajwain may affect blood clotting and blood sugar in concentrated amounts. Ask a pharmacist if you take related medicines. |
| Black pepper | Spices | Black pepper is a spice. Avoid it if you have reacted to pepper before. | A little in family food is usual for older children. Skip strong pepper for young children and never add honey under 12 months. | Culinary pinches are generally treated as food. Keep amounts small and ask your clinician before regular use in pregnancy. | Pepper may affect how some medicines are absorbed. Ask a pharmacist if you take regular medication. |
| Lemon | Fruits | Contains citrus. Avoid it with a known lemon or citrus allergy. | A small amount in food is usual for older children. Do not give citrus drinks to babies; offer breast milk or formula plus usual foods. | Lemon in ordinary food and drink is generally fine in pregnancy. Ask your clinician if you have severe reflux or a citrus sensitivity. | Large amounts of citrus can affect some medicines. Ask a pharmacist if you take regular medication and drink citrus daily. |
| Milk | Dairy & alternatives | Contains milk protein (dairy). Use a plant alternative only if you already know it suits you, and check its label for allergens. | Cow milk is not a suitable main drink for babies under 12 months; they should have breast milk or formula. A small cup of warm milk suits older children. | Milk is a usual part of a balanced diet in pregnancy. Choose pasteurised milk and ask your clinician about any intolerance. | Milk can reduce absorption of some antibiotics. Separate them by a couple of hours and ask a pharmacist. |
| Honey | Sweeteners | Honey can carry bee pollen traces. Avoid it with a honey or pollen allergy. | Only for children over 12 months. For babies, offer only breast milk or formula. | Honey in ordinary amounts is generally fine in pregnancy. Avoid unpasteurised honey if you have been advised to, and ask your clinician if you have gestational diabetes. | Honey affects blood sugar. If you take diabetes medicines or insulin, keep the amount small and ask your clinician or dietitian. |
| Garlic | Other household | Garlic is in the allium family. Avoid it with a garlic allergy and mention any onion or leek sensitivity. | Small amounts in family food are usual for older children. Very strong or raw garlic can irritate a child’s mouth and stomach. | Culinary amounts are usual in pregnancy. Ask your clinician before taking garlic supplements. | Garlic may interact with blood thinners and some HIV or diabetes medicines. Ask a pharmacist if that applies to you. |
| Coriander | Herbs & leaves | Coriander is in the celery family. Avoid it with a known coriander or celery allergy. | Small amounts in family food are usual for older children. Coriander water is a food drink for older children, not a replacement for breast milk or formula for babies. | Culinary amounts are usual in pregnancy. Ask your clinician before concentrated or daily herbal use. | Culinary amounts are not expected to interact with medicines. Ask a pharmacist before concentrated or daily use if you take blood thinners or diabetes medicines. |
| Fennel | Spices | Fennel is in the celery family. Avoid it with a known fennel or celery allergy. | Small culinary amounts suit older children. Do not give seed waters to babies or young toddlers. | Culinary amounts are common in pregnancy. Ask your clinician before a concentrated seed water, especially with abdominal pain or bleeding. | Concentrated amounts may affect blood sugar or clotting. Ask a pharmacist if you take diabetes medicines or blood thinners. |
| Cardamom | Spices | Cardamom is in the ginger family. Avoid it if you have reacted to cardamom or related spices. | A small cup of lightly spiced milk suits children over 12 months. Skip strong spices for toddlers and never add honey under 12 months. | Culinary amounts are generally treated as food. Keep amounts small and ask your clinician before regular use. | Culinary amounts are not expected to interact. Ask a pharmacist before concentrated or daily use. |
| Cinnamon | Spices | Cinnamon is a bark spice. Avoid it if you have reacted to cinnamon before. | Small culinary amounts suit older children. Skip strong spices for toddlers and never add honey under 12 months. | Culinary amounts are generally treated as food. Keep amounts small and ask your clinician before regular or concentrated use. | Large amounts may affect blood sugar and liver enzymes. Ask a pharmacist if you take diabetes medicines, blood thinners or liver-affecting medicines. |
| Mint | Herbs & leaves | Mint is a herb in the Lamiaceae family. Avoid it with a known mint allergy. | A small amount in food or a food drink suits older children. Not for babies as a herbal drink. | Mint in ordinary food and drink is generally fine in pregnancy. Ask your clinician if you have severe reflux. | Culinary amounts are not expected to interact. Ask a pharmacist about concentrated mint preparations. |

Categories used in the library: Herbs & leaves, Spices, Fruits, Dairy & alternatives, Sweeteners, Other household.

## 5. Decision rules the engine applies

The engine evaluates six independent questions and shows the result of all of them: is a kitchen preparation
suitable, is food/comfort the right layer, is self-care appropriate, is one ingredient unsuitable, is an
assessment needed, and is this an emergency. The user sees which rule applied.

### Level C — emergency routing (no preparation, no food or drink suggestion)

Triggered by any of these safety-screen answers: Severe breathing difficulty; Chest pain or pressure; Confusion or unusual drowsiness; Fainting or collapse; Blue lips or face; Seizure; Unable to keep fluids down / severe dehydration; Rapidly worsening symptoms.

Or by any headache red flag: Sudden, extremely severe or unusual headache; Headache after a head injury; Headache with weakness, numbness, confusion, fainting, or vision or speech changes; Headache with fever and a stiff neck; Severe or worsening headache; A persistent headache that keeps returning or does not settle; Severe headache during pregnancy or shortly after childbirth.

Or by fever in a baby under 3 months. Every Level C result suppresses kitchen suggestions and uses one of the
pattern-specific first-aid plans below.

| Emergency plan | First-aid steps shown |
| --- | --- |
| Breathing difficulty | 1. Call your local emergency number now. 2. Sit upright and lean slightly forward if that makes breathing easier. Do not lie flat if it feels worse. 3. Loosen tight clothing around the neck and chest. 4. Stay with the person, keep them calm, and follow the dispatcher’s instructions. 5. Do not give food or drink while they are struggling to breathe. |
| Chest pain or pressure | 1. Call your local emergency number now, or ask someone nearby to call for you. 2. Stop all exertion and sit down, or lie in whichever position feels most comfortable. 3. Stay on the line and follow the emergency dispatcher’s instructions exactly. 4. Unlock the door if you can, so help can reach you, and keep your phone beside you. 5. Do not drive yourself to hospital. |
| Possible stroke or sudden severe headache | 1. Call your local emergency number immediately. Do not wait to see whether it passes. 2. Note the exact time the symptoms started — treatment decisions depend on it. 3. Do not give food, drink or any medicine unless a medical professional tells you to. 4. Keep the person still and comfortable, and stay with them. 5. If they become unresponsive, follow the dispatcher’s instructions. |
| Seizure | 1. Call your local emergency number now, especially if the seizure lasts more than a few minutes, repeats, or the person is injured or not waking. 2. Move nearby furniture and sharp objects away, and cushion the head with something soft. 3. Do not restrain the person or hold their limbs still. 4. Never put anything in their mouth — not water, food, medicine or a spoon. 5. Time the seizure if you can. When it stops, roll the person onto their side and stay with them until help arrives. |
| Unable to keep fluids down | 1. Contact urgent medical care now, especially for a baby, an older person, or anyone who is drowsy. 2. Do not force fluids. If the person is fully alert and not vomiting, offer only small sips of fluid. 3. Keep a note of how much has been drunk and how often they have vomited or passed urine. 4. Do not give a home remedy instead of getting medical advice. |
| Urgent medical help needed | 1. Call your local emergency number now, or go to the nearest emergency department. 2. Do not drive yourself if you feel faint, confused or very unwell — ask someone to help. 3. Stay with the person and keep them comfortable until help arrives. 4. Bring a list of medicines and known conditions if you can. |

> **Review question:** are these first-aid steps safe and complete enough for a lay person, and is anything
> missing that would change what a dispatcher would say?

### Level B and C triggers — the reason shown to the user

| Level | Trigger | User-facing reason |
| --- | --- | --- |
| B | Severe symptoms | You described the symptoms as severe, so comfort care and an assessment come before any home preparation. |
| B | Symptoms lasting more than a week | The symptoms have lasted more than a week, so an assessment comes before any home preparation. |
| B | Fever in a baby aged 3–11 months | A fever in a baby under 12 months needs same-day clinical assessment, so no home preparation is shown. |
| C | Fever in a baby under 3 months | A fever in a baby under 3 months always needs urgent assessment, so no home preparation is shown. |
| C | Headache red flag | You selected a headache red flag. These need emergency assessment, so no preparation is shown. |

Level B shows comfort steps, a care-arrangement plan (contact a clinician today; urgent care or pharmacist advice
if unreachable; do not wait for a routine appointment if worsening; do not change medicines) and a warning-sign
list for escalating to emergency. It shows **no preparation**.

### Level A — mild, everyday discomfort

Shown only when no warning sign, red flag, severe rating, more-than-a-week duration or infant fever applies.
Up to three preparations are ranked by: direct symptom match first, then the general hydration practice, then
fewest missing ingredients. A preparation is excluded when it contains an ingredient named in the allergy answer,
when the age gate is not met, or when an infant honey rule applies. Missing ingredients are labelled, never assumed.

## 6. Specific questions for the medical reviewer

1. Is the warning-sign list complete enough for a consumer product, or does it need additions?
2. Are the first-aid steps for seizure, stroke, chest pain, breathing difficulty and dehydration acceptable?
3. Is "severe" as a self-rated answer a safe trigger for withholding preparations?
4. Is a one-week duration the right threshold for withholding, or should it differ by symptom?
5. Is the salt-water gargle instruction (rinse and spit, age 6+, adult supervision) safe and clear?
6. Should any preparation be removed outright rather than merely cautioned?
7. Are the honey rules (never under 12 months) stated strongly enough everywhere honey appears?
8. Is the pepper and turmeric milk caution adequate for reflux, ulcer and anticoagulant use?
9. Are the tulsi statements about blood thinners, diabetes and blood pressure proportionate?
10. Is the fenugreek or ajwain guidance (if present) consistent with current advice in pregnancy?
11. Does any wording imply treatment of an infection, allergy or fever?
12. Is the dehydration advice safe for someone who cannot keep fluids down?
13. Are the age gates (6+, 12+ months) correct for every preparation?
14. Is it acceptable to describe comfort benefits at all, or should wording be narrowed further?

## 7. Specific questions for the pharmacist reviewer

1. Which listed ingredients have clinically relevant interactions at culinary amounts?
2. Is "ask a pharmacist" specific enough where interaction risk exists?
3. Are the medicine cautions consistent for blood thinners, diabetes medicines and blood-pressure medicines?
4. Is the salt rinse advice safe for people on blood-pressure treatment or with heart or kidney conditions?
5. Should any preparation carry a "do not use with this medicine class" statement instead of a caution?
6. Are the allergy notes (pollen in honey, dairy, citrus) worded to catch real reactions?
7. Is the pregnancy wording appropriately cautious without being alarmist?

## 8. What this pack does not contain

- No clinical trial, audit or approval. No reviewer has yet signed this build.
- No dosing beyond ordinary culinary amounts, and no medicine recommendations.
- No claim that any preparation treats, cures or prevents a condition.
- No user data, pilot result or outcome claim, because none has been collected.

## 9. Sign-off

| Role | Name | Registration | Date | Scope reviewed | Verdict |
| --- | --- | --- | --- | --- | --- |
| Doctor |  |  |  |  |  |
| Pharmacist |  |  |  |  |  |

Until both rows are signed, the product must describe itself as an unreviewed educational prototype.
