/**
 * SWANIRMIT traditional kitchen wellness library.
 *
 * Deterministic, conservative logic. This is intentionally not a diagnostic
 * engine and it is not a substitute for medical assessment. Every preparation is
 * an ordinary food, drink or household practice, described in cautious,
 * non-medical language.
 *
 * Design rule: no questionnaire journey returns an empty response. If a kitchen
 * preparation is unsuitable, the user still receives Immediate Comfort & Care
 * guidance for their situation.
 */

export const SYMPTOMS = [
  'Headache',
  'Mild tension-type headache',
  'Cough',
  'Sneezing',
  'Sore throat',
  'Mild cold symptoms',
  'Nasal discomfort',
  'Mild digestive discomfort',
  'Bloating',
  'Indigestion',
  'Mild nausea',
  'Appetite-related discomfort',
  'Fever',
  'Back pain',
  'Muscle cramps',
  'Fatigue',
  'Sleep difficulty',
  'General body discomfort',
  'Other',
] as const;

/** Emergency warning signs. A seizure always stays here, even though it is not an ordinary symptom option. */
export const WARNING_SIGNS = [
  'Severe breathing difficulty',
  'Chest pain or pressure',
  'Confusion or unusual drowsiness',
  'Fainting or collapse',
  'Blue lips or face',
  'Seizure',
  'Unable to keep fluids down / severe dehydration',
  'Rapidly worsening symptoms',
] as const;

/**
 * Headache red flags. Any of these sends the check straight to urgent medical
 * guidance; no kitchen preparation is shown instead of that evaluation.
 */
export const HEADACHE_WARNING_SIGNS = [
  'Sudden, extremely severe or unusual headache',
  'Headache after a head injury',
  'Headache with weakness, numbness, confusion, fainting, or vision or speech changes',
  'Headache with fever and a stiff neck',
  'Severe or worsening headache',
  'A persistent headache that keeps returning or does not settle',
  'Severe headache during pregnancy or shortly after childbirth',
] as const;

export type AgeRange =
  | 'Under 3 months'
  | '3–11 months'
  | '1–5 years'
  | '6–17 years'
  | '18–64 years'
  | '65+ years';

export type Questionnaire = {
  warningSigns: string[];
  headacheWarningSigns: string[];
  symptoms: string[];
  duration: string;
  severity: 'Mild' | 'Moderate' | 'Severe' | '';
  ageRange: AgeRange | '';
  allergies: string;
  conditions: string;
  pregnancy: 'Yes' | 'No' | 'Not applicable / prefer not to say' | '';
  medications: string;
};

/** How a preparation is used. A practice is not eaten or drunk (for example gargling). */
export type PreparationKind = 'drink' | 'food' | 'practice';

export type Recipe = {
  id: string;
  icon: string;
  title: string;
  kind: PreparationKind;
  /** Ingredients from the kitchen library. Water and salt are treated as everyday staples. */
  ingredients: string[];
  quantities: string[];
  time: string;
  /** Why this preparation appears in traditional household practice. */
  traditional: string;
  /** Cautious, non-medical description of what it may offer comfort for. */
  mayHelp: string;
  steps: string[];
  /** How it is served or used as an ordinary household preparation. */
  serve: string;
  limitations: string;
  safety: string;
  /** People who should avoid this preparation. */
  avoid: string;
  allergyNote: string;
  pregnancyNote: string;
  ageNote: string;
  interactions: string;
  /** Plain-language reason this preparation can be selected. */
  rule: string;
  /** Questionnaire symptoms this preparation is relevant to. `*` means general comfort only. */
  supports: string[];
  /** What published guidance or research is available. */
  evidence: string;
  /** What is not established, stated plainly. */
  unproven: string;
  /** Source name. */
  source: string;
  /** Source URL. */
  sourceUrl: string;
  /** Date the record was last reviewed. */
  reviewedOn: string;
  /** Minimum age in years for a practice such as gargling. */
  minAgeYears?: number;
};

/** Everyday kitchen staples. They are never treated as a shopping-list item. */
export const PANTRY_STAPLES = ['water', 'salt'];

const isStaple = (ingredient: string) => PANTRY_STAPLES.includes(ingredient);

const SETTLED = 'Serve it comfortably warm, never hot, and stop if it does not feel agreeable.';

const SRC = {
  nhsSoreThroat: { source: 'NHS — Sore throat', sourceUrl: 'https://www.nhs.uk/symptoms/sore-throat' },
  nhsCough: { source: 'NHS — Cough', sourceUrl: 'https://www.nhs.uk/symptoms/cough' },
  nhsHeadache: { source: 'NHS — Headaches', sourceUrl: 'https://www.nhs.uk/symptoms/headaches' },
  nhsIndigestion: { source: 'NHS — Indigestion', sourceUrl: 'https://www.nhs.uk/conditions/indigestion' },
  nhsRti: { source: 'NHS — Respiratory tract infections', sourceUrl: 'https://www.nhs.uk/conditions/respiratory-tract-infection' },
  nccihGinger: { source: 'NCCIH — Ginger: usefulness and safety', sourceUrl: 'https://www.nccih.nih.gov/health/ginger' },
  nccihTurmeric: { source: 'NCCIH — Turmeric: usefulness and safety', sourceUrl: 'https://www.nccih.nih.gov/health/turmeric' },
  nccihHerbs: { source: 'NCCIH — Herbs at a Glance', sourceUrl: 'https://www.nccih.nih.gov/health/herbsataglance' },
  whoTraditional: { source: 'WHO — Traditional medicine fact sheet', sourceUrl: 'https://www.who.int/news-room/fact-sheets/detail/traditional-medicine' },
} as const;

const REVIEWED = '2026-12-06';

export const RECIPES: Recipe[] = [
  {
    id: 'ginger-lemon-sipper',
    icon: '🍋',
    title: 'Warm ginger & lemon sipper',
    kind: 'drink',
    ingredients: ['ginger', 'lemon'],
    quantities: ['1 cup drinking water', '2–3 thin slices fresh ginger', '1 small squeeze of lemon'],
    time: '8 min',
    traditional: 'Fresh ginger and lemon in warm water is a long-standing household drink in Indian kitchens, often taken when the throat feels dry or scratchy. It is a comfort drink, not a treatment.',
    mayHelp: 'A warm, mild drink may feel soothing for a dry throat or an occasional tickly cough, and the warmth can be pleasant on a cool day.',
    steps: [
      'Bring the water to a gentle boil, then add the ginger.',
      'Simmer briefly and let it cool until comfortably warm.',
      'Add a small squeeze of lemon just before drinking.',
    ],
    serve: `Strain out the ginger slices and sip it from a cup. ${SETTLED} It is an ordinary warm drink, not a medicine, and there is no set amount to drink.`,
    limitations: 'This is comfort care only. It does not treat an infection, asthma, or another medical cause of cough.',
    safety: 'Avoid any ingredient you are allergic to. Ginger can be unsuitable with some medicines or bleeding conditions—ask a pharmacist if you are unsure.',
    avoid: 'Avoid if you have reacted to ginger or lemon before, or if citrus makes reflux or mouth irritation worse. Ask a pharmacist first if you take blood-thinning medicines.',
    allergyNote: 'Contains ginger and lemon (citrus). Skip it if either is on your allergy list.',
    pregnancyNote: 'Small amounts of ginger in food are common in pregnancy, but check with your clinician before using it as a regular herbal drink, and avoid it if you have had unusual bleeding.',
    ageNote: 'Suitable for older children as a small warm drink. Not for babies; a child under 12 months should only have breast milk or formula plus usual foods.',
    interactions: 'Ginger may interact with blood thinners and some medicines. Lemon may irritate a sensitive stomach. Ask a pharmacist if you take regular medication.',
    rule: 'Selected for cough, sore throat or cold-type discomfort when ginger and lemon are in the kitchen.',
    supports: ['Cough', 'Sore throat', 'Mild cold symptoms', 'Nasal discomfort'],
    evidence: 'NHS guidance for cough and sore throat recommends rest, plenty of fluids and warm drinks. It notes limited evidence that hot lemon and honey eases cough. Ginger has been studied for nausea, not for treating throat infection.',
    unproven: 'There is no reliable evidence that this drink treats or shortens a throat or chest infection. Relief of dryness and the comfort of a warm drink are the realistic benefits.',
    ...SRC.nhsCough,
    reviewedOn: REVIEWED,
  },
  {
    id: 'tulsi-warm-infusion',
    icon: '🌿',
    title: 'Tulsi & ginger warm infusion',
    kind: 'drink',
    ingredients: ['tulsi', 'ginger'],
    quantities: ['1 cup drinking water', '4–5 washed tulsi leaves', '1–2 thin slices fresh ginger'],
    time: '10 min',
    traditional: 'Tulsi (holy basil) leaves steeped with ginger is a familiar household infusion, commonly offered during cold weather or when someone is sneezing. Traditionally it is a warming daily drink rather than a remedy for a specific illness.',
    mayHelp: 'A warm, aromatic drink may be comforting during occasional throat irritation or sneezing. It will not stop an allergy or an infection.',
    steps: [
      'Warm the water with tulsi and ginger until it reaches a gentle simmer.',
      'Turn off the heat and steep covered for a few minutes.',
      'Strain and allow it to cool to a comfortable temperature.',
    ],
    serve: `Strain into a cup and drink it warm, in small sips. ${SETTLED} It is a tea-like infusion, not a medicinal dose.`,
    limitations: 'It is not a treatment for allergies, flu, COVID-19, or breathing problems.',
    safety: 'Skip if you have reacted to tulsi or ginger before. If pregnant, managing a condition, or taking medicines, check with a clinician or pharmacist before using herbal preparations.',
    avoid: 'Avoid with a known tulsi or ginger allergy. Ask a pharmacist before regular use if you take blood thinners, diabetes medicines, or blood-pressure medicines.',
    allergyNote: 'Contains tulsi (holy basil) and ginger. Avoid if either causes a reaction for you.',
    pregnancyNote: 'Herbal infusions are usually best kept occasional in pregnancy. Ask your clinician before drinking tulsi regularly, and avoid it if you have had bleeding or a threatened miscarriage.',
    ageNote: 'A small, weak, warm infusion may suit older children. Do not give herbal drinks to babies, and never add honey for a child under 12 months.',
    interactions: 'Tulsi and ginger may interact with blood thinners, diabetes medicines and blood-pressure medicines. Check with a pharmacist if you take any of these.',
    rule: 'Selected for sneezing, cough, sore throat or cold-type discomfort when tulsi and ginger are available.',
    supports: ['Cough', 'Sneezing', 'Sore throat', 'Mild cold symptoms', 'Nasal discomfort'],
    evidence: 'NCCIH lists holy basil among the herbs it reviews and notes that human research is limited. NHS cold and cough guidance emphasises rest and fluids rather than herbal cures.',
    unproven: 'Claims that tulsi prevents or treats infections are not established. The aroma and warmth are the dependable comfort, not an antiviral effect.',
    ...SRC.nccihHerbs,
    reviewedOn: REVIEWED,
  },
  {
    id: 'cumin-ajwain-water',
    icon: '🫖',
    title: 'Cumin & ajwain warm water',
    kind: 'drink',
    ingredients: ['cumin', 'ajwain'],
    quantities: ['1 cup drinking water', '½ teaspoon cumin', '¼ teaspoon ajwain'],
    time: '8 min',
    traditional: 'Cumin and ajwain (carom seed) simmered in water is a common household preparation after a heavy meal, used for mild, occasional fullness or gassy discomfort. The seeds are always strained out.',
    mayHelp: 'A warm, lightly spiced water may feel comforting when the stomach feels a little full or uneasy after eating.',
    steps: [
      'Add cumin and ajwain to the water and bring it to a gentle simmer.',
      'Simmer briefly, strain, and cool until comfortably warm.',
      'Take small sips only if it feels agreeable.',
    ],
    serve: `Strain the seeds out and sip a little from a cup, preferably after a meal. ${SETTLED} There is no set amount; a few small sips are enough.`,
    limitations: 'It does not evaluate or treat abdominal pain, infection, food poisoning, ulcers, or reflux.',
    safety: 'Do not use this to delay care for severe, persistent, or localized abdominal pain. If pregnant, taking medicines, or living with a digestive condition, ask a clinician before herbal preparations.',
    avoid: 'Avoid if you are allergic to cumin or ajwain, or if strong spices worsen your reflux or gastritis. Not for babies or young toddlers.',
    allergyNote: 'Contains cumin and ajwain (carom seed). Skip if either is on your allergy list.',
    pregnancyNote: 'Culinary amounts of cumin are common in pregnancy, but a concentrated seed water is best checked with your clinician first, especially with any abdominal pain or bleeding.',
    ageNote: 'For older children only, in small sips. Do not give spiced waters to infants or young toddlers.',
    interactions: 'Ajwain and cumin may affect blood clotting and blood sugar. Ask a pharmacist if you take blood thinners or diabetes medicines.',
    rule: 'Selected for mild digestive discomfort, bloating or fullness when cumin and ajwain are available.',
    supports: ['Mild digestive discomfort', 'Bloating', 'Indigestion', 'Appetite-related discomfort'],
    evidence: 'NHS indigestion guidance focuses on eating habits, raised head position during sleep, and avoiding rich, spicy or fatty food near bedtime. There is no strong trial evidence for cumin or ajwain waters.',
    unproven: 'It is not established that this water reduces bloating or speeds digestion. The warm drink and a pause after eating are the likely comfort.',
    ...SRC.nhsIndigestion,
    reviewedOn: REVIEWED,
  },
  {
    id: 'turmeric-milk',
    icon: '🥛',
    title: 'Warm turmeric milk',
    kind: 'drink',
    ingredients: ['turmeric', 'milk'],
    quantities: ['1 cup milk or suitable non-dairy alternative', 'A small pinch of turmeric'],
    time: '6 min',
    traditional: 'Warm milk with a pinch of turmeric is a familiar evening drink in many Indian homes, often taken as part of a wind-down routine. It uses a culinary pinch, not a medicinal measure.',
    mayHelp: 'A warm drink and a quiet wind-down may be comforting with occasional muscle tiredness or difficulty settling at night.',
    steps: [
      'Warm the milk gently; do not let it boil over.',
      'Stir in a small pinch of turmeric until evenly mixed.',
      'Let it cool to a comfortable drinking temperature.',
    ],
    serve: `Pour into a cup and drink it warm before bed or after a long day. ${SETTLED} Keep the turmeric to the small pinch listed.`,
    limitations: 'It does not treat injury, persistent pain, sleep disorders, or inflammation requiring medical care.',
    safety: 'Avoid with a milk allergy or intolerance unless using an appropriate alternative. Turmeric may not suit everyone, including people with some gallbladder conditions or medicine interactions—ask a pharmacist if unsure.',
    avoid: 'Avoid with a milk allergy, or if turmeric has upset your stomach before. People with gallstones or bile-duct problems should ask a clinician before regular turmeric use.',
    allergyNote: 'Contains milk (dairy). Use a non-dairy alternative only if you know it suits you, and check its label for allergens.',
    pregnancyNote: 'A culinary pinch of turmeric in milk is generally treated as food, but keep it small and ask your clinician before taking turmeric regularly or in supplements during pregnancy.',
    ageNote: 'A small cup of warm milk is suitable for children over 12 months. Never give honey with it to a child under 12 months. Keep turmeric to a culinary pinch.',
    interactions: 'Turmeric may interact with blood thinners and some diabetes or stomach medicines. Milk can reduce absorption of some antibiotics—separate them by a couple of hours and ask a pharmacist.',
    rule: 'Selected for night-time wind-down, muscle tiredness or general body discomfort when turmeric and milk are available.',
    supports: ['Sleep difficulty', 'Muscle cramps', 'Back pain', 'General body discomfort', 'Fatigue'],
    evidence: 'NCCIH notes that turmeric has been studied mainly as a supplement (curcumin), often at doses far above a culinary pinch, and that evidence for most conditions is inconclusive. Warm milk as a bedtime routine is a cultural habit, not a sleep treatment.',
    unproven: 'A pinch of turmeric in milk is not shown to reduce pain or improve sleep. Claims about curcumin in supplements do not transfer to a pinch in a cup.',
    ...SRC.nccihTurmeric,
    reviewedOn: REVIEWED,
  },
  {
    id: 'honey-lemon-soother',
    icon: '🍯',
    title: 'Honey & lemon warm drink',
    kind: 'drink',
    ingredients: ['honey', 'lemon'],
    quantities: ['1 cup warm drinking water', '1 teaspoon honey', '1 small squeeze of lemon'],
    time: '5 min',
    traditional: 'Honey stirred into warm water with lemon is a widely used household drink for a scratchy throat. Many families take a spoon of honey on its own for the same comforting reason.',
    mayHelp: 'The sweetness and warmth may feel soothing on a dry, tickly throat. It does not treat the cause of a sore throat.',
    steps: [
      'Warm the water until it is pleasantly warm, not boiling.',
      'Stir in the honey until it dissolves.',
      'Add a small squeeze of lemon and sip slowly.',
    ],
    serve: `Drink it warm, in slow sips. ${SETTLED} Honey is a food, not a medicine, and the amount stays at one teaspoon.`,
    limitations: 'It is not a treatment for throat infection, tonsillitis, or allergies, and it will not shorten an illness.',
    safety: 'Never give honey to a child under 12 months — it can cause infant botulism. Avoid if you are allergic to honey or pollen, or to citrus.',
    avoid: 'Children under 12 months must never have honey. Avoid with a honey or pollen allergy, with a citrus allergy, or if sweet drinks cause tooth discomfort or make blood sugar harder to manage.',
    allergyNote: 'Contains honey (bee pollen traces) and lemon. Avoid if either is on your allergy list.',
    pregnancyNote: 'Honey and lemon in a warm drink are generally fine in pregnancy. Avoid unpasteurised honey if you have been advised to, and ask your clinician if you have gestational diabetes.',
    ageNote: 'Only for children over 12 months. Honey is unsafe for infants under 12 months because of infant botulism risk.',
    interactions: 'Honey is a sugar and affects blood glucose. If you take diabetes medicines or insulin, keep the amount small and ask your clinician or dietitian.',
    rule: 'Selected for sore throat or cough when honey and lemon are available, and honey is age-appropriate.',
    supports: ['Cough', 'Sore throat'],
    evidence: 'NHS cough guidance mentions a hot lemon and honey drink as something people can try, while noting limited evidence that it helps. Honey is not recommended for babies under 1 year because of botulism risk.',
    unproven: 'It is not proven to shorten an infection or treat tonsillitis. Any relief is likely to be temporary soothing of a dry throat.',
    ...SRC.nhsCough,
    reviewedOn: REVIEWED,
  },
  {
    id: 'tulsi-honey-sip',
    icon: '🌸',
    title: 'Tulsi leaf infusion with honey',
    kind: 'drink',
    ingredients: ['tulsi', 'honey'],
    quantities: ['1 cup drinking water', '4–5 washed tulsi leaves', '½ teaspoon honey'],
    time: '8 min',
    traditional: 'Tulsi leaves steeped in hot water, with a little honey stirred in once the drink has cooled, is a common household infusion during cold weather. It is a gentle everyday drink, not a medicinal preparation.',
    mayHelp: 'A warm, lightly sweet infusion may feel comforting for an occasional tickly cough or a dry throat.',
    steps: [
      'Pour just-boiled water over the washed tulsi leaves.',
      'Cover and steep for a few minutes, then strain.',
      'Wait until the drink is warm, not hot, then stir in the honey.',
    ],
    serve: `Strain into a cup, let it cool to comfortable drinking temperature, then add the honey and sip. ${SETTLED}`,
    limitations: 'It does not treat allergies, infections, or breathing problems, and it is not a cough medicine.',
    safety: 'Never give honey to a child under 12 months. Skip if you have reacted to tulsi or honey before, and check with a clinician or pharmacist if pregnant or taking regular medicines.',
    avoid: 'Children under 12 months must never have honey. Avoid with tulsi, honey or pollen allergy.',
    allergyNote: 'Contains tulsi (holy basil) and honey, which may carry pollen traces.',
    pregnancyNote: 'Keep herbal infusions occasional in pregnancy and ask your clinician before regular tulsi use, particularly with any bleeding history.',
    ageNote: 'Only for children over 12 months because of the honey. For babies, offer only breast milk or formula.',
    interactions: 'Tulsi may interact with blood thinners, diabetes medicines and blood-pressure medicines; honey affects blood sugar. Ask a pharmacist if either applies.',
    rule: 'Selected for sore throat, cough or cold-type discomfort when tulsi and honey are available, and honey is age-appropriate.',
    supports: ['Cough', 'Sore throat', 'Mild cold symptoms'],
    evidence: 'NCCIH notes limited human research on holy basil. NHS guidance supports warm drinks and rest for cough, with limited evidence for honey-based drinks.',
    unproven: 'No reliable evidence shows this infusion treats infection or allergy. The comfort is warmth, sweetness and a pause.',
    ...SRC.nccihHerbs,
    reviewedOn: REVIEWED,
  },
  {
    id: 'pepper-turmeric-milk',
    icon: '🌾',
    title: 'Pepper & turmeric warm milk',
    kind: 'drink',
    ingredients: ['milk', 'turmeric', 'black pepper'],
    quantities: ['1 cup milk or suitable non-dairy alternative', 'A small pinch of turmeric', 'A very small pinch of ground black pepper'],
    time: '7 min',
    traditional: 'A pinch of black pepper is often added to turmeric milk in Indian households, mainly because the warmth of the pepper makes the drink taste fuller. Both spices are used in culinary pinches.',
    mayHelp: 'A warm, gently spiced drink may feel comforting during a wind-down or after feeling cold and tired.',
    steps: [
      'Warm the milk gently on a low heat.',
      'Stir in the small pinch of turmeric and the very small pinch of pepper.',
      'Take it off the heat and let it cool to a comfortable temperature.',
    ],
    serve: `Pour into a cup and drink it warm. ${SETTLED} More spice is not better; keep to the pinches listed.`,
    limitations: 'It does not treat pain, inflammation or illness, and it is not a substitute for prescribed care.',
    safety: 'Avoid with a milk allergy or intolerance unless using a suitable alternative. Pepper can irritate the stomach and is not for infants.',
    avoid: 'Avoid with milk allergy, with a pepper or turmeric intolerance, or if you have an active stomach ulcer or severe reflux.',
    allergyNote: 'Contains milk (dairy). Use only a non-dairy alternative you already know suits you, and read its label.',
    pregnancyNote: 'Culinary pinches of turmeric and pepper are generally treated as food in pregnancy. Keep amounts small and check with your clinician before regular use.',
    ageNote: 'For children over 12 months only, in a small cup. Skip the pepper for young children, and never add honey under 12 months.',
    interactions: 'Turmeric and pepper may affect how some medicines are absorbed or metabolised. Ask a pharmacist if you take blood thinners or regular medication.',
    rule: 'Selected for night-time wind-down, muscle tiredness or general body discomfort when milk, turmeric and black pepper are available.',
    supports: ['Sleep difficulty', 'Muscle cramps', 'Back pain', 'General body discomfort'],
    evidence: 'NCCIH describes turmeric research as inconclusive for most conditions and largely based on supplements, not culinary pinches. Black pepper is used here for flavour, not treatment.',
    unproven: 'There is no established pain-relief or sleep benefit from these pinches. It is a warm drink, described as one.',
    ...SRC.nccihTurmeric,
    reviewedOn: REVIEWED,
  },
  {
    id: 'fennel-mint-sip',
    icon: '🌱',
    title: 'Fennel & mint after-meal sip',
    kind: 'drink',
    ingredients: ['fennel', 'mint'],
    quantities: ['1 cup drinking water', '½ teaspoon fennel seeds', '4–5 fresh mint leaves'],
    time: '7 min',
    traditional: 'Fennel seeds and mint are commonly offered after a meal in Indian homes, often as a simple mouth freshener and a gentle pause after eating. The seeds and leaves are strained out.',
    mayHelp: 'A light, fresh-tasting warm drink may feel pleasant after a heavy meal, and mint can leave the mouth feeling clean.',
    steps: [
      'Lightly crush the fennel seeds with the back of a spoon.',
      'Warm the water with the fennel, then turn off the heat and add the mint leaves.',
      'Cover for a few minutes, strain, and cool until comfortably warm.',
    ],
    serve: `Strain and sip a small cup after a meal. ${SETTLED} A few sips are enough; there is no set amount.`,
    limitations: 'It does not treat reflux, ulcers, food poisoning or persistent abdominal pain.',
    safety: 'Do not use this to delay care for severe, one-sided or worsening abdominal pain, vomiting, or fever. Ask a clinician before regular use if pregnant or taking medicines.',
    avoid: 'Avoid with a known fennel or mint allergy, or if strong flavours worsen reflux. Not for babies or young toddlers.',
    allergyNote: 'Contains fennel (a celery-family seed) and mint. Skip if either is on your allergy list.',
    pregnancyNote: 'Culinary amounts are common in pregnancy. Ask your clinician before drinking it regularly, especially with any abdominal pain or bleeding.',
    ageNote: 'Small sips for older children only. Not for babies or young toddlers.',
    interactions: 'Fennel and mint are generally foods, but concentrated amounts may affect blood sugar or clotting. Ask a pharmacist if you take regular medicines.',
    rule: 'Selected for mild digestive discomfort, bloating or appetite-related fullness when fennel and mint are available.',
    supports: ['Mild digestive discomfort', 'Bloating', 'Indigestion', 'Appetite-related discomfort', 'Mild nausea'],
    evidence: 'NHS indigestion guidance recommends adjusting eating habits and avoiding rich, spicy or fatty meals before bed. Evidence for fennel and mint infusions in ordinary food amounts is limited.',
    unproven: 'It is not established that this sip reduces gas or speeds digestion. The after-meal pause and the fresh taste are the realistic benefits.',
    ...SRC.nhsIndigestion,
    reviewedOn: REVIEWED,
  },
  {
    id: 'coriander-cumin-water',
    icon: '🍃',
    title: 'Coriander & cumin cool-water',
    kind: 'drink',
    ingredients: ['coriander', 'cumin'],
    quantities: ['1 cup drinking water', 'A small handful of fresh coriander leaves', '¼ teaspoon cumin seeds'],
    time: '5 min',
    traditional: 'Coriander leaves and a few cumin seeds in water are used in some Indian households as a light, savoury drink on a hot day or after a meal. It is treated as food, not medicine.',
    mayHelp: 'A cool, savoury drink may be refreshing and may help you take fluids when plain water feels unappealing.',
    steps: [
      'Wash the coriander leaves well, then tear them roughly.',
      'Lightly crush the cumin seeds.',
      'Stir both into drinking water, leave for a few minutes, then strain if you prefer.',
    ],
    serve: `Drink it cool or at room temperature, with or after a meal. ${SETTLED} It is an ordinary flavoured water.`,
    limitations: 'It does not rehydrate faster than water, treat heat illness, or treat a digestive condition.',
    safety: 'Skip it if coriander or cumin has caused a reaction before. In very hot weather, heat exhaustion and heat stroke need real cooling and medical help, not a flavoured drink.',
    avoid: 'Avoid with a known coriander or cumin allergy, or if strong flavours worsen reflux.',
    allergyNote: 'Contains coriander and cumin. Skip if either is on your allergy list.',
    pregnancyNote: 'Culinary amounts are usual in pregnancy. Keep it as a food drink rather than a regular herbal preparation.',
    ageNote: 'For older children as a food drink. Not a substitute for breast milk or formula for babies.',
    interactions: 'Culinary amounts are not expected to interact with medicines. Ask a pharmacist before concentrated or daily use if you take blood thinners or diabetes medicines.',
    rule: 'Selected as a refreshing fluid option for mild digestive discomfort when coriander and cumin are available.',
    supports: ['Mild digestive discomfort', 'Bloating', 'Indigestion'],
    evidence: 'NHS guidance for mild indigestion and dehydration centres on fluids and eating habits. There is no strong trial evidence for coriander water.',
    unproven: 'No established digestive benefit beyond taking a pleasant fluid. It is not a cooling treatment for heat stroke.',
    ...SRC.nhsIndigestion,
    reviewedOn: REVIEWED,
  },
  {
    id: 'cardamom-cinnamon-milk',
    icon: '🫘',
    title: 'Cardamom & cinnamon warm milk',
    kind: 'drink',
    ingredients: ['milk', 'cardamom', 'cinnamon'],
    quantities: ['1 cup milk or suitable non-dairy alternative', '1 crushed green cardamom pod', 'A very small pinch of cinnamon'],
    time: '7 min',
    traditional: 'Cardamom and cinnamon are everyday Indian kitchen spices, often used to flavour tea and warm milk. A small evening cup is a comfort routine in many homes.',
    mayHelp: 'A warm, lightly spiced drink may feel pleasant as part of a calm evening routine when you are tired.',
    steps: [
      'Lightly crush the cardamom pod so the seeds are exposed.',
      'Warm the milk with the cardamom and cinnamon on a low heat.',
      'Strain if you prefer, then cool to a comfortable drinking temperature.',
    ],
    serve: `Strain into a cup and sip it warm. ${SETTLED} Keep the cinnamon to a very small pinch.`,
    limitations: 'It does not treat fatigue, anaemia, sleep disorders or pain. Tiredness that lasts needs medical assessment, not a spiced drink.',
    safety: 'Avoid with a milk allergy unless using a suitable alternative. Cassia cinnamon contains coumarin, so keep amounts small and avoid daily large intake.',
    avoid: 'Avoid with milk allergy, or if cinnamon or cardamom has upset your stomach. People with liver conditions should keep cassia cinnamon intake low.',
    allergyNote: 'Contains milk (dairy), cardamom and cinnamon. Use only a non-dairy alternative you already know suits you.',
    pregnancyNote: 'Culinary amounts are generally treated as food. Keep amounts small and ask your clinician before regular use in pregnancy.',
    ageNote: 'A small cup for children over 12 months. Skip strong spices for toddlers and never add honey under 12 months.',
    interactions: 'Cinnamon in large amounts may affect blood sugar and liver enzymes. Ask a pharmacist if you take diabetes medicines, blood thinners or liver-affecting medicines.',
    rule: 'Selected as a warm wind-down drink for tiredness or general body discomfort when milk, cardamom and cinnamon are available.',
    supports: ['Sleep difficulty', 'Fatigue', 'General body discomfort', 'Mild cold symptoms'],
    evidence: 'NCCIH reviews cinnamon and notes that evidence for most health uses is limited, and that cassia cinnamon contains coumarin. Warm milk at bedtime is a cultural routine, not a sleep treatment.',
    unproven: 'No established benefit for fatigue or sleep. Persisting tiredness should be assessed rather than treated with a drink.',
    ...SRC.nccihHerbs,
    reviewedOn: REVIEWED,
  },
  {
    id: 'mint-lemon-cooler',
    icon: '🌿',
    title: 'Mint & lemon cool-water',
    kind: 'drink',
    ingredients: ['mint', 'lemon'],
    quantities: ['1 cup drinking water', '5–6 fresh mint leaves', '1 small squeeze of lemon'],
    time: '3 min',
    traditional: 'Mint leaves and a squeeze of lemon in water is a familiar summer drink in Indian households, taken for freshness on a hot day or when the mouth and nose feel stuffy.',
    mayHelp: 'A cool, fresh-tasting drink may feel refreshing when your nose feels stuffy, and it helps you take fluids.',
    steps: [
      'Rinse the mint leaves and tear them lightly to release the aroma.',
      'Add them to drinking water with a small squeeze of lemon.',
      'Leave for a few minutes, then sip; strain if you prefer.',
    ],
    serve: `Drink it cool, not ice-cold. ${SETTLED} It is flavoured water, not a decongestant.`,
    limitations: 'It does not clear a blocked nose, treat sinus infection or allergy, or shorten a cold.',
    safety: 'Skip it if mint or citrus has caused a reaction. Mint can worsen reflux for some people, so stop if it does. It is a flavoured drink, not a decongestant.',
    avoid: 'Avoid with a mint or citrus allergy, or if mint worsens reflux. Not for babies.',
    allergyNote: 'Contains mint and lemon (citrus). Skip if either is on your allergy list.',
    pregnancyNote: 'Mint and lemon in ordinary drinks are generally fine in pregnancy. Ask your clinician if you have severe reflux.',
    ageNote: 'For older children as a food drink. Not for babies; offer breast milk or formula plus usual foods.',
    interactions: 'Culinary amounts are not expected to interact with medicines. Ask a pharmacist about concentrated mint preparations.',
    rule: 'Selected as a refreshing fluid option for a stuffy nose or cold-type discomfort when mint and lemon are available.',
    supports: ['Nasal discomfort', 'Mild cold symptoms', 'Sneezing'],
    evidence: 'NHS guidance for cold-type illness recommends rest and plenty of fluids. It warns that children should not breathe steam from a bowl of hot water because of scalding risk.',
    unproven: 'Mint in water does not decongest the nose. Any relief is from the cool sensation, the drink and the pause.',
    ...SRC.nhsRti,
    reviewedOn: REVIEWED,
  },
  {
    id: 'salt-water-gargle',
    icon: '🥄',
    title: 'Warm salt-water gargle',
    kind: 'practice',
    ingredients: ['water', 'salt'],
    quantities: ['½ glass warm drinking water (about 120 ml)', '¼ teaspoon salt'],
    time: '2 min',
    traditional: 'Gargling with warm salty water is one of the most widely passed-down household practices in India for a scratchy throat. It is a rinse, not a drink.',
    mayHelp: 'A warm salty rinse may temporarily ease the scratchy feeling of a sore throat. It is not swallowed.',
    steps: [
      'Stir the salt into warm water until it dissolves.',
      'Take a mouthful, gargle gently at the back of the throat for a few seconds.',
      'Spit it out. Do not swallow it, and do not repeat more than a few times a day.',
    ],
    serve: 'Use it as a rinse and spit it out. Make a fresh glass each time; do not keep leftovers.',
    limitations: 'It does not treat a throat infection or remove the need for antibiotics when they are prescribed.',
    safety: 'Do not swallow the salty water. Children should be supervised, and a child who cannot gargle without swallowing should not do this. Stop if it stings badly.',
    avoid: 'Not for children under 6, or anyone who cannot reliably gargle and spit. Avoid if you have been told to limit salt, for example with heart or kidney problems — ask your clinician first.',
    allergyNote: 'Contains salt. No other allergen is added.',
    pregnancyNote: 'Gargling and spitting a salt rinse is generally fine in pregnancy. Do not swallow it, and ask your clinician if you have been advised to restrict salt.',
    ageNote: 'Only for children aged 6 and over who can gargle and spit reliably, with adult supervision. Never for babies or toddlers.',
    interactions: 'Swallowing large amounts of salt can affect blood pressure and some medicines. Rinse and spit only.',
    rule: 'Selected for a sore throat or cold-type discomfort. It is a rinse, suitable from age 6 with supervision.',
    supports: ['Sore throat', 'Mild cold symptoms'],
    evidence: 'NHS sore throat guidance lists gargling with warm, salty water as a self-care measure, and states that children should not try it. It is a comfort measure, not an antibiotic.',
    unproven: 'It is not established to shorten a throat infection. Relief of the scratchy sensation is usually brief.',
    ...SRC.nhsSoreThroat,
    reviewedOn: REVIEWED,
    minAgeYears: 6,
  },
  {
    id: 'hydration-comfort',
    icon: '💧',
    title: 'Plain water, sipped slowly',
    kind: 'practice',
    ingredients: ['water'],
    quantities: ['1 glass clean drinking water (about 240 ml)'],
    time: '1 min',
    traditional: 'Every Indian household already has the most useful comfort measure: clean drinking water. Offering water is the first thing most families do when someone feels unwell.',
    mayHelp: 'Regular small sips of water support ordinary hydration. Mild headache, tiredness and a dry throat are all sometimes linked to not drinking enough through the day.',
    steps: [
      'Pour a glass of clean drinking water.',
      'Sip it slowly rather than drinking it all at once.',
      'Keep water nearby and take small sips through the day if you can.',
    ],
    serve: 'Sip at room temperature or comfortably warm. There is no set target here; drink to thirst unless a clinician has given you a fluid limit.',
    limitations: 'Water is hydration, not a treatment. It will not fix a severe headache, an infection or a medical cause of tiredness.',
    safety: 'If you cannot keep fluids down, are vomiting repeatedly, or have been told to restrict fluids, do not force drinks — seek medical advice.',
    avoid: 'Avoid forcing fluids if you are unable to swallow, are repeatedly vomiting, or have a heart or kidney condition with a fluid limit. Follow your clinician’s advice.',
    allergyNote: 'Plain water contains no allergens. Do not add anything you are allergic to.',
    pregnancyNote: 'Usual hydration advice applies in pregnancy. Ask your clinician if you have been given a fluid limit.',
    ageNote: 'Babies under 6 months should have only breast milk or formula; do not give extra water without medical advice. Older children can sip water with meals.',
    interactions: 'No expected interaction. If a medicine must be taken with a specific amount of water, follow the label.',
    rule: 'A general hydration and comfort step. It needs nothing from your kitchen list, so it is available in every non-emergency situation.',
    supports: ['*'],
    evidence: 'NHS guidance for headache, cough and sore throat all recommends drinking plenty of water as basic self-care.',
    unproven: 'Hydration is not a cure for any of these symptoms. It is supportive care only.',
    ...SRC.nhsHeadache,
    reviewedOn: REVIEWED,
  },
  {
    id: 'plain-comfort-food',
    icon: '🍚',
    title: 'Plain, soft comfort food',
    kind: 'food',
    ingredients: ['water'],
    quantities: [
      'A small bowl of plain, soft food — for example plain rice, a simple gruel or congee-style comfort food, or plain toast or biscuits for mild nausea.',
      'Make it with water or a suitable thin liquid; keep it plain and unsalted or very lightly salted.',
    ],
    time: '10–15 min',
    traditional: 'Plain, soft, unseasoned food has long been offered in Indian households when someone feels unwell or has a sensitive stomach. It is a familiar comfort, not a medicinal recipe.',
    mayHelp: 'A small amount of plain, soft food may feel gentle on a sensitive stomach and may take the edge off mild nausea or a hollow, uneasy feeling. It is comfort and nourishment, not a treatment.',
    steps: [
      'Choose a plain, soft food you already know suits you — plain rice, a simple gruel or congee-style comfort food, or plain toast or biscuits for mild nausea.',
      'Make it with water or a suitable thin liquid, and keep it plain — no strong spices, no rich or fatty additions.',
      'Eat a small amount slowly, and stop when you feel full or uncomfortable.',
    ],
    serve: `Eat a small portion while it is warm or at room temperature. ${SETTLED} There is no set amount; a few spoonfuls or one small piece is enough if it feels agreeable.`,
    limitations: 'It does not treat an infection, ulcer, food poisoning, appendicitis, or any condition needing medical assessment. Severe, one-sided or worsening abdominal pain, repeated vomiting or fever needs a clinician, not a bland meal.',
    safety: 'Do not use this to delay care for severe or persistent abdominal pain, vomiting that will not stop, blood in vomit or stool, or fever. If pregnant, taking medicines or living with a digestive condition, ask a clinician before relying on any home food idea.',
    avoid: 'Avoid rich, spicy, fried or fatty food, heavy meals, alcohol, and anything you know irritates your stomach. If even plain food makes you feel worse, stop and seek advice.',
    allergyNote: 'Plain rice, toast and biscuits can each carry allergens — check for wheat, gluten or other allergens on the label if you have a known allergy. Prepare it with a liquid you know suits you.',
    pregnancyNote: 'Small amounts of plain, familiar food are generally fine in pregnancy. Avoid unpasteurised or undercooked ingredients, and ask your clinician if you have been advised to limit certain foods.',
    ageNote: 'A small amount of plain, soft food may suit older children who can eat it safely. Babies under 12 months should have only breast milk or formula plus their usual foods — do not give honey under 12 months.',
    interactions: 'Plain food is unlikely to interact with medicines, but some medicines must be taken with or without food — follow the label or ask a pharmacist if you are unsure.',
    rule: 'A general food-format comfort option for mild digestive discomfort or mild nausea when nothing stronger is suitable.',
    supports: ['Mild digestive discomfort', 'Bloating', 'Indigestion', 'Mild nausea'],
    evidence: 'NHS indigestion guidance recommends smaller, plain meals eaten slowly, avoiding rich, spicy or fatty food, and staying upright after eating. MedlinePlus bland-diet guidance lists soft, non-spicy, low-fibre foods as suitable when the stomach is unsettled. Neither source claims a bland meal treats the underlying cause.',
    unproven: 'No specific bland food has been shown to treat or shorten an episode of indigestion or nausea. The comfort is from eating a small, familiar, non-irritating amount rather than from any medicinal effect.',
    ...SRC.nhsIndigestion,
    reviewedOn: REVIEWED,
  },
];

export type Suggestion = Recipe & {
  caution?: string;
  /** Ingredients the user has in the kitchen (staples included). */
  have: string[];
  /** Ingredients this preparation needs that the user has not selected. */
  missing: string[];
  /** Symptoms this suggestion was matched against. */
  matchedSymptoms: string[];
  /** Short, plain reason shown on the card. */
  reason: string;
};

export type ComfortStep = { title: string; detail: string };

export type EmergencyPlan = {
  kind: 'chest' | 'breathing' | 'seizure' | 'stroke' | 'dehydration' | 'general';
  title: string;
  steps: string[];
};

export type CareLevel = 'A' | 'B' | 'C';

export type ImmediateCare = {
  level: CareLevel;
  eyebrow: string;
  title: string;
  subtitle: string;
  steps: ComfortStep[];
  avoid: string[];
  careArrangement: string[];
  warningSigns: string[];
  firstAid: EmergencyPlan | null;
  /** Plain-language explanation of why this care level was chosen. */
  why: string;
};

export type WellnessResult = {
  level: CareLevel;
  urgent: boolean;
  urgentReason?: string;
  /** Kitchen preparations are withheld for clinician evaluation, without emergency routing. */
  withholdPreparations: boolean;
  withholdReason?: string;
  /** Calm, one-paragraph summary of what the user told us and what follows. */
  summary: string;
  suggestions: Suggestion[];
  /** Ordinary comfort measures that are not preparations (for example a mild headache). */
  comfortTips: string[];
  rules: string[];
  generalGuidance: string[];
  /** Non-preparation options shown when a preparation is unsuitable or unavailable. */
  alternatives: string[];
  care: ImmediateCare;
  /** Ingredient ids worth exploring for this result. */
  ingredientIds: string[];
  matchedSymptoms: string[];
};

const LABELS: Record<string, string> = {
  ginger: 'ginger', turmeric: 'turmeric', tulsi: 'tulsi', honey: 'honey', lemon: 'lemon',
  'black pepper': 'black pepper', cumin: 'cumin', ajwain: 'ajwain', milk: 'milk', garlic: 'garlic',
  coriander: 'coriander', fennel: 'fennel', cardamom: 'cardamom', cinnamon: 'cinnamon', mint: 'mint',
  water: 'water', salt: 'salt',
};

/** Words in an allergy answer that mean "this ingredient is a problem". */
const ALLERGY_WORDS: Record<string, string[]> = {
  milk: ['milk', 'dairy', 'lactose'],
  honey: ['honey', 'pollen'],
  tulsi: ['tulsi', 'holy basil'],
  'black pepper': ['pepper'],
  lemon: ['lemon', 'citrus'],
  cumin: ['cumin', 'jeera'],
  ajwain: ['ajwain', 'carom'],
  turmeric: ['turmeric', 'haldi'],
  ginger: ['ginger', 'adrak'],
  coriander: ['coriander', 'dhania'],
  fennel: ['fennel', 'saunf'],
  cardamom: ['cardamom', 'elaichi'],
  cinnamon: ['cinnamon', 'dalchini'],
  mint: ['mint', 'pudina'],
  garlic: ['garlic'],
};

const includesIngredient = (inventory: string[], ingredient: string) =>
  isStaple(ingredient) || inventory.some((item) => item.trim().toLowerCase() === ingredient);

const clashesWithAllergy = (recipe: Recipe, allergies: string) => {
  const text = allergies.toLowerCase().trim();
  if (!text) return false;
  return recipe.ingredients.some((ingredient) =>
    (ALLERGY_WORDS[ingredient] ?? [ingredient]).some((word) => text.includes(word)),
  );
};

/** Split a preparation into what the kitchen has and what it still needs. Staples are always available. */
export function recipeAvailability(recipe: Recipe, inventory: string[]) {
  return {
    have: recipe.ingredients.filter((ingredient) => includesIngredient(inventory, ingredient)),
    missing: recipe.ingredients.filter((ingredient) => !includesIngredient(inventory, ingredient)),
  };
}

/** Under 12 months, honey is never safe (infant botulism). */
const isInfant = (ageRange: AgeRange | '') => ageRange === 'Under 3 months' || ageRange === '3–11 months';
const isYoungChild = (ageRange: AgeRange | '') => ageRange === '1–5 years';

const AGE_YEARS: Record<string, number> = {
  'Under 3 months': 0,
  '3–11 months': 0,
  '1–5 years': 3,
  '6–17 years': 10,
  '18–64 years': 30,
  '65+ years': 70,
};

const HEADACHE_SYMPTOMS = ['Headache', 'Mild tension-type headache'];
const ACHY_SYMPTOMS = ['Muscle cramps', 'Back pain', 'Sleep difficulty', 'Fatigue', 'General body discomfort'];

const hasAny = (symptoms: string[], list: string[]) => list.some((symptom) => symptoms.includes(symptom));

/** Symptom-specific comfort measures. Not treatments: ordinary, safe, non-medicinal steps. */
const COMFORT: Record<string, { steps: ComfortStep[]; avoid: string[] }> = {
  headache: {
    steps: [
      { title: 'Drink water', detail: 'Have a glass of water if you may not have had enough today. Dehydration is a common, ordinary reason for a dull headache.' },
      { title: 'Rest in a quiet, dim room', detail: 'Sit or lie somewhere calm, and take a break from screens for a while.' },
      { title: 'Eat something regular', detail: 'Skipping meals can bring on a headache. A plain snack or a normal meal helps if you have missed one.' },
      { title: 'Loosen and check your posture', detail: 'Loosen tight hair ties, and check that your chair, desk and screen height are comfortable.' },
    ],
    avoid: ['Do not drink alcohol.', 'Avoid long stretches of intense screen work.', 'Do not sleep far more than usual — it can make a headache worse.'],
  },
  cold: {
    steps: [
      { title: 'Keep fluids going', detail: 'Water, warm water or a light warm drink helps loosen a stuffy nose and keeps your throat comfortable.' },
      { title: 'Rest more than usual', detail: 'Short rests during the day help while your body deals with an ordinary cold.' },
      { title: 'Keep the room comfortable', detail: 'Fresh air and a comfortable room temperature are kinder than a stuffy, overheated room.' },
    ],
    avoid: ['Do not breathe steam from a bowl of boiling water — it causes scalding, and children must never do this.', 'Avoid smoke and smoky places.'],
  },
  throat: {
    steps: [
      { title: 'Sip warm fluids', detail: 'Warm water or a light warm drink can ease a dry, scratchy throat.' },
      { title: 'Try soft, cool foods', detail: 'Soft foods and cool drinks are fine if they feel easier to swallow than dry or sharp food.' },
      { title: 'Rest your voice', detail: 'Talk less and avoid shouting while your throat is sore.' },
    ],
    avoid: ['Avoid smoke and smoky places.', 'Avoid very hot drinks — they can irritate a sore throat further.'],
  },
  digestive: {
    steps: [
      { title: 'Eat lightly and slowly', detail: 'Smaller, plain meals eaten slowly are usually easier than a large, rich or spicy meal.' },
      { title: 'Sip water between meals', detail: 'Small sips of water are fine if you can keep fluids down. Do not gulp large amounts at once.' },
      { title: 'Stay upright after eating', detail: 'Sit up rather than lying down for a while after a meal, especially in the evening.' },
    ],
    avoid: ['Avoid rich, fried, very spicy or fatty food for now.', 'Avoid lying down within a few hours of a big meal.', 'Avoid alcohol.'],
  },
  nausea: {
    steps: [
      { title: 'Take small sips', detail: 'Sip water or a plain fluid slowly. Large amounts at once can make nausea worse.' },
      { title: 'Try a plain snack', detail: 'A simple, dry snack such as plain toast or a biscuit sometimes settles mild nausea.' },
      { title: 'Get some air', detail: 'Sit up, loosen tight clothing and get fresh air if you feel queasy.' },
    ],
    avoid: ['Avoid strong smells, greasy food and alcohol.', 'Do not force a large meal.'],
  },
  achy: {
    steps: [
      { title: 'Change position gently', detail: 'Stand, stretch and change position every so often rather than staying still for long.' },
      { title: 'Warm or cool comfort', detail: 'A warm shower or a comfortably warm compress can help tired muscles feel easier. Never use anything hot on the skin.' },
      { title: 'Pace your activity', detail: 'Ease off strenuous activity for a day or two, and build back gradually.' },
    ],
    avoid: ['Avoid heavy lifting or sudden strenuous exercise while you feel uncomfortable.', 'Do not use very hot water bottles or heat on bare skin.'],
  },
  fever: {
    steps: [
      { title: 'Rest and keep fluids up', detail: 'Rest, and take small sips of water regularly if you can keep fluids down.' },
      { title: 'Wear light clothing', detail: 'Light clothing and a comfortable room temperature are more comfortable than heavy blankets.' },
      { title: 'Check the temperature again', detail: 'Note the reading and the time, so you can tell a clinician how it has changed.' },
    ],
    avoid: ['Do not bundle up heavily to "sweat it out".', 'Do not use ice-cold baths or alcohol rubs.', 'Do not give aspirin to a child under 16.'],
  },
  sleep: {
    steps: [
      { title: 'Keep the last hour calm', detail: 'Dim the lights, put screens away and do something quiet before bed.' },
      { title: 'Keep a regular rhythm', detail: 'Try to go to bed and wake up at roughly the same time, including at weekends.' },
      { title: 'Avoid late caffeine', detail: 'Tea, coffee, cola and energy drinks in the evening make sleep harder.' },
    ],
    avoid: ['Avoid alcohol as a sleep aid — it disturbs sleep later in the night.', 'Avoid long daytime naps close to bedtime.'],
  },
  fatigue: {
    steps: [
      { title: 'Rest properly, not just briefly', detail: 'A short rest helps, but ongoing tiredness usually needs regular sleep and a lighter day.' },
      { title: 'Eat and drink regularly', detail: 'Skipped meals and low fluid intake both make tiredness feel worse.' },
      { title: 'Note how long it has lasted', detail: 'Tiredness that lasts for weeks, or comes with weight loss, breathlessness or low mood, deserves medical assessment.' },
    ],
    avoid: ['Avoid relying on extra caffeine to get through the day.', 'Avoid heavy exercise while you feel exhausted.'],
  },
  general: {
    steps: [
      { title: 'Rest and pace yourself', detail: 'Ease off for the day and do only what feels comfortable.' },
      { title: 'Keep drinking water', detail: 'Small, regular sips of water are better than one large drink.' },
      { title: 'Notice what changes', detail: 'Note whether things are improving, staying the same or getting worse, so you can describe it clearly.' },
    ],
    avoid: ['Avoid strenuous activity until you feel better.', 'Avoid alcohol while you feel unwell.'],
  },
};

function comfortFor(symptoms: string[]) {
  const keys: string[] = [];
  if (hasAny(symptoms, HEADACHE_SYMPTOMS)) keys.push('headache');
  if (hasAny(symptoms, ['Cough', 'Sneezing', 'Nasal discomfort', 'Mild cold symptoms'])) keys.push('cold');
  if (hasAny(symptoms, ['Sore throat', 'Cough'])) keys.push('throat');
  if (hasAny(symptoms, ['Mild digestive discomfort', 'Bloating', 'Indigestion', 'Appetite-related discomfort'])) keys.push('digestive');
  if (symptoms.includes('Mild nausea')) keys.push('nausea');
  if (hasAny(symptoms, ACHY_SYMPTOMS)) keys.push('achy');
  if (symptoms.includes('Fever')) keys.push('fever');
  if (symptoms.includes('Sleep difficulty')) keys.push('sleep');
  if (symptoms.includes('Fatigue')) keys.push('fatigue');
  if (keys.length === 0) keys.push('general');

  const steps: ComfortStep[] = [];
  const avoid: string[] = [];
  for (const key of keys) {
    for (const step of COMFORT[key].steps) {
      if (!steps.some((existing) => existing.title === step.title)) steps.push(step);
    }
    for (const item of COMFORT[key].avoid) {
      if (!avoid.includes(item)) avoid.push(item);
    }
  }
  return { steps, avoid };
}

/** Detect the emergency pattern so the right first-aid steps are shown. */
function emergencyPlan(warningSigns: string[], headacheFlags: string[]): EmergencyPlan {
  const all = [...warningSigns, ...headacheFlags];
  const has = (words: string[]) => all.some((sign) => words.some((word) => sign.toLowerCase().includes(word)));

  if (has(['chest pain', 'chest pressure'])) {
    return {
      kind: 'chest',
      title: 'Chest pain or pressure',
      steps: [
        'Call your local emergency number now, or ask someone nearby to call for you.',
        'Stop all exertion and sit down, or lie in whichever position feels most comfortable.',
        'Stay on the line and follow the emergency dispatcher’s instructions exactly.',
        'Unlock the door if you can, so help can reach you, and keep your phone beside you.',
        'Do not drive yourself to hospital.',
      ],
    };
  }
  if (has(['breathing', 'blue lips', 'blue face'])) {
    return {
      kind: 'breathing',
      title: 'Breathing difficulty',
      steps: [
        'Call your local emergency number now.',
        'Sit upright and lean slightly forward if that makes breathing easier. Do not lie flat if it feels worse.',
        'Loosen tight clothing around the neck and chest.',
        'Stay with the person, keep them calm, and follow the dispatcher’s instructions.',
        'Do not give food or drink while they are struggling to breathe.',
      ],
    };
  }
  if (has(['seizure'])) {
    return {
      kind: 'seizure',
      title: 'Seizure',
      steps: [
        'Call your local emergency number now, especially if the seizure lasts more than a few minutes, repeats, or the person is injured or not waking.',
        'Move nearby furniture and sharp objects away, and cushion the head with something soft.',
        'Do not restrain the person or hold their limbs still.',
        'Never put anything in their mouth — not water, food, medicine or a spoon.',
        'Time the seizure if you can. When it stops, roll the person onto their side and stay with them until help arrives.',
      ],
    };
  }
  if (has(['headache with weakness', 'vision or speech', 'confusion', 'drowsiness', 'fainting', 'collapse', 'sudden, extremely severe'])) {
    return {
      kind: 'stroke',
      title: 'Possible stroke or sudden severe headache',
      steps: [
        'Call your local emergency number immediately. Do not wait to see whether it passes.',
        'Note the exact time the symptoms started — treatment decisions depend on it.',
        'Do not give food, drink or any medicine unless a medical professional tells you to.',
        'Keep the person still and comfortable, and stay with them.',
        'If they become unresponsive, follow the dispatcher’s instructions.',
      ],
    };
  }
  if (has(['fluids down', 'dehydration'])) {
    return {
      kind: 'dehydration',
      title: 'Unable to keep fluids down',
      steps: [
        'Contact urgent medical care now, especially for a baby, an older person, or anyone who is drowsy.',
        'Do not force fluids. If the person is fully alert and not vomiting, offer only small sips of fluid.',
        'Keep a note of how much has been drunk and how often they have vomited or passed urine.',
        'Do not give a home remedy instead of getting medical advice.',
      ],
    };
  }
  return {
    kind: 'general',
    title: 'Urgent medical help needed',
    steps: [
      'Call your local emergency number now, or go to the nearest emergency department.',
      'Do not drive yourself if you feel faint, confused or very unwell — ask someone to help.',
      'Stay with the person and keep them comfortable until help arrives.',
      'Bring a list of medicines and known conditions if you can.',
    ],
  };
}

const EMERGENCY_WARNING = [
  'Breathing that is severe or getting worse',
  'Chest pain or pressure',
  'Confusion, unusual drowsiness, fainting or collapse',
  'Blue lips or face',
  'A seizure',
  'Being unable to keep fluids down',
  'Symptoms that worsen quickly',
];

const LEVEL_A_WARNING = [
  'Symptoms that get worse instead of settling',
  'A new fever with a stiff neck, rash or confusion',
  'Difficulty breathing, chest pain or fainting',
  'Being unable to keep fluids down',
];

/** Rank order used when a journey matches more preparations than we show. */
const symptomRank = (symptom: string) => SYMPTOMS.indexOf(symptom as (typeof SYMPTOMS)[number]);

export function evaluateWellness(questionnaire: Questionnaire, inventory: string[]): WellnessResult {
  const symptoms = questionnaire.symptoms;
  const rules: string[] = [
    'This app uses local, deterministic matching only; it does not diagnose or prescribe.',
  ];
  const baseGuidance = [
    'Rest, water and ordinary nourishing meals can be supportive when they are tolerated.',
    'Seek a qualified clinician’s advice if symptoms persist, worsen, or you are concerned.',
    'Do not use a kitchen preparation as a substitute for prescribed treatment or professional care.',
  ];

  const comfort = comfortFor(symptoms);
  const matchedSymptomText = symptoms.filter((symptom) => symptom !== 'Other').join(', ').toLowerCase();

  // ── LEVEL C — emergency ────────────────────────────────────────────────────
  const headacheFlags = questionnaire.headacheWarningSigns ?? [];
  if (questionnaire.warningSigns.length > 0 || headacheFlags.length > 0) {
    const plan = emergencyPlan(questionnaire.warningSigns, headacheFlags);
    const reason = questionnaire.warningSigns.length > 0
      ? `You selected: ${questionnaire.warningSigns.join(', ')}. These can need emergency in-person assessment.`
      : `You selected: ${headacheFlags.join(', ')}. A headache with these features needs emergency assessment rather than a home preparation.`;

    return {
      level: 'C',
      urgent: true,
      withholdPreparations: true,
      urgentReason: reason,
      summary: 'What you described needs emergency medical help. This screen gives you the safe steps to take while help is on the way.',
      suggestions: [],
      comfortTips: [],
      rules: [
        ...rules,
        'Emergency warning signs always override every kitchen suggestion.',
        'No preparation, food or drink is suggested instead of emergency care.',
      ],
      generalGuidance: [
        'Seek emergency medical help now, or contact your local emergency service.',
        'Do not rely on a home preparation while arranging care.',
        'If someone is with you, ask them to stay and to bring any medicine list.',
      ],
      alternatives: [],
      care: {
        level: 'C',
        eyebrow: 'EMERGENCY · IMMEDIATE ACTION',
        title: 'Get emergency help now',
        subtitle: 'Do this first. Comfort measures must never delay emergency care.',
        steps: plan.steps.map((step) => ({ title: step.split('.')[0], detail: step })),
        avoid: [
          'Do not wait to see whether a home preparation helps.',
          'Do not drive yourself if you feel faint, confused or very unwell.',
          'Do not give food, drink or medicines unless a medical professional directs you to.',
        ],
        careArrangement: [
          'Call your local emergency number, or ask someone nearby to call for you.',
          'Keep your phone beside you, unlock the door if you can, and stay where help can find you.',
          'Follow the emergency dispatcher’s instructions over anything written here.',
        ],
        warningSigns: EMERGENCY_WARNING,
        firstAid: plan,
        why: questionnaire.warningSigns.length > 0
          ? 'You selected an emergency warning sign. Emergency signs take priority over every kitchen suggestion, so no preparation is shown.'
          : 'You selected a headache red flag. These need emergency assessment, so no preparation is shown.',
      },
      ingredientIds: [],
      matchedSymptoms: symptoms,
    };
  }

  // ── LEVEL B — medical evaluation needed, no identified emergency ───────────
  const severe = questionnaire.severity === 'Severe';
  const prolonged = questionnaire.duration === 'More than a week';
  const youngInfantFever = questionnaire.ageRange === 'Under 3 months' && symptoms.includes('Fever');
  const infantFever = questionnaire.ageRange === '3–11 months' && symptoms.includes('Fever');
  const medicationsOrConditions = Boolean(questionnaire.medications.trim() || questionnaire.conditions.trim());
  const pregnancyRelevant = questionnaire.pregnancy === 'Yes';

  // A fever in a baby under 3 months is an urgent assessment, not a comfort-care case.
  if (youngInfantFever) {
    return {
      level: 'C',
      urgent: true,
      withholdPreparations: true,
      urgentReason: 'Fever in a baby under 3 months needs urgent medical evaluation now.',
      summary: 'A fever in a baby this young needs urgent medical assessment. Do not give a home preparation instead.',
      suggestions: [],
      comfortTips: [],
      rules: [...rules, 'Fever in a baby under 3 months overrides every kitchen suggestion.'],
      generalGuidance: [
        'Contact urgent medical care now for guidance, or take the baby to the nearest emergency department.',
        'Do not give a home preparation, herbal drink or medicine instead of that assessment.',
        'Keep the baby comfortably dressed, offer usual feeds, and follow the instructions of the medical team.',
      ],
      alternatives: [],
      care: {
        level: 'C',
        eyebrow: 'URGENT · BABY UNDER 3 MONTHS',
        title: 'Get urgent medical help for the baby now',
        subtitle: 'A fever at this age is assessed urgently, even if the baby seems settled.',
        why: 'A fever in a baby under 3 months always needs urgent assessment, so no home preparation is shown.',
        steps: [
          { title: 'Call urgent medical care now', detail: 'Contact your local emergency number or take the baby to the nearest emergency department.' },
          { title: 'Keep feeding', detail: 'Offer usual breast milk or formula feeds, and note how much the baby has taken.' },
          { title: 'Do not add remedies', detail: 'Do not give water, honey, herbal drops or any medicine unless a clinician tells you to.' },
        ],
        avoid: [
          'Do not give a home preparation, honey, water or herbal drops to a baby this young.',
          'Do not give medicine unless a clinician has told you to.',
          'Do not sponge with cold water or alcohol.',
        ],
        careArrangement: [
          'Call your local emergency number, or go to the nearest emergency department now.',
          'Bring the baby’s health record and note the temperature and time it was taken.',
          'If the baby is drowsy, feeding poorly, breathing fast, or has a rash that does not fade, say so when you call.',
        ],
        warningSigns: EMERGENCY_WARNING,
        firstAid: {
          kind: 'general',
          title: 'Fever in a baby under 3 months',
          steps: [
            'Call your local emergency number or go to the nearest emergency department now.',
            'Keep the baby comfortably dressed — do not bundle them in heavy blankets.',
            'Continue usual feeds and note how much is taken.',
            'Do not give any medicine, water, honey or herbal preparation unless a clinician directs you.',
          ],
        },
      },
      ingredientIds: [],
      matchedSymptoms: symptoms,
    };
  }

  let withholdReason: string | undefined;
  if (severe && prolonged) {
    withholdReason = 'You described the symptoms as severe, and they have lasted more than a week. Kitchen preparations are not shown; please arrange an evaluation with a qualified clinician.';
  } else if (severe) {
    withholdReason = 'You described the symptoms as severe. Kitchen preparations are not shown. Please arrange an evaluation with a qualified clinician rather than trying a home comfort idea.';
  } else if (prolonged) {
    withholdReason = 'These symptoms have lasted more than a week. Kitchen preparations are not shown. Please arrange a professional medical evaluation.';
  } else if (infantFever) {
    withholdReason = 'Fever in a baby under 12 months should be assessed by a clinician the same day. Kitchen preparations are not shown.';
  }

  if (withholdReason) {
    const safetyRules = [...rules];
    if (youngInfantFever) safetyRules.push('Fever in a baby under 3 months overrides every kitchen suggestion.');
    else if (severe && prolonged) safetyRules.push('Severe symptoms that have lasted more than a week withhold every kitchen preparation.');
    else if (severe) safetyRules.push('Severe symptoms withhold every kitchen preparation.');
    else if (prolonged) safetyRules.push('Symptoms lasting more than a week withhold every kitchen preparation.');
    else safetyRules.push('Fever in a baby under 12 months routes to same-day clinical assessment.');

    if (medicationsOrConditions || pregnancyRelevant) {
      safetyRules.push('Medicines, a medical condition, or pregnancy were reported, so a clinician or pharmacist should review those details.');
    }

    const arrangement = [
      'Contact a qualified clinician or your usual clinic today and describe what you feel, how long it has lasted and how intense it is.',
      'If you cannot reach your own doctor, contact an urgent-care service, a walk-in clinic or a pharmacist advice line. Do not assume everything is closed — many services run at weekends and on holidays.',
      'Do not wait for a routine appointment if symptoms are significant or getting worse.',
      'Do not start, stop or change any medicine because of this app.',
    ];

    const steps: ComfortStep[] = [
      ...comfort.steps,
      { title: 'Write it down', detail: 'Note when each symptom started, how intense it is, and anything that makes it better or worse. That saves time at the appointment.' },
      { title: 'Ask someone to stay nearby', detail: 'If you feel unwell, tell a family member or friend where you are and how to reach you.' },
    ];

    const why = severe && prolonged
      ? 'You described severe symptoms that have lasted more than a week. That combination needs an assessment before any home preparation.'
      : severe
        ? 'You described the symptoms as severe, so comfort care and an assessment come before any home preparation.'
        : prolonged
          ? 'The symptoms have lasted more than a week, so an assessment comes before any home preparation.'
          : 'A fever in a baby under 12 months needs same-day clinical assessment, so no home preparation is shown.';

    return {
      level: 'B',
      urgent: false,
      withholdPreparations: true,
      withholdReason,
      summary: `You told us about ${matchedSymptomText || 'your symptoms'}. A kitchen preparation is not the right next step here, so this guide gives you safe comfort measures and a clear plan for getting assessed.`,
      suggestions: [],
      comfortTips: comfort.steps.map((step) => `${step.title} — ${step.detail}`),
      rules: [...safetyRules, 'Comfort measures are supportive only and never replace the evaluation described above.'],
      generalGuidance: [
        'Arrange a medical assessment as described above; do not use food, spices or herbs in place of it.',
        'Seek emergency help immediately if breathing becomes difficult, there is chest pain, confusion, fainting, blue lips, a seizure, inability to keep fluids down, or rapid worsening.',
        ...(medicationsOrConditions || pregnancyRelevant
          ? ['Tell the clinician or pharmacist about your medicines, conditions or pregnancy, and do not stop or change a medicine because of this app.']
          : []),
      ],
      alternatives: [
        'Rest in a comfortable position and keep sipping water if you can.',
        'Eat something plain and regular if you are hungry and it feels agreeable.',
        'Avoid alcohol and unprescribed medicines while you arrange care.',
      ],
      care: {
        level: 'B',
        eyebrow: 'IMMEDIATE COMFORT & CARE',
        title: 'Stay comfortable while you arrange an evaluation',
        subtitle: 'Simple steps to help you stay comfortable while arranging the care you need.',
        steps,
        avoid: [...comfort.avoid, 'Do not use a kitchen preparation instead of the assessment described above.'],
        careArrangement: arrangement,
        warningSigns: LEVEL_A_WARNING,
        firstAid: null,
        why,
      },
      ingredientIds: [],
      matchedSymptoms: symptoms,
    };
  }

  // ── LEVEL A — mild, everyday discomfort ────────────────────────────────────
  const ageYears = questionnaire.ageRange ? AGE_YEARS[questionnaire.ageRange] : undefined;
  const infant = isInfant(questionnaire.ageRange);
  const youngChild = isYoungChild(questionnaire.ageRange);

  const scored = RECIPES.map((recipe) => {
    const matched = recipe.supports.includes('*')
      ? symptoms
      : recipe.supports.filter((symptom) => symptoms.includes(symptom));
    const { have, missing } = recipeAvailability(recipe, inventory);
    return { recipe, matched, have, missing };
  })
    .filter(({ recipe, matched, missing }) => {
      if (matched.length === 0) return false;
      if (clashesWithAllergy(recipe, questionnaire.allergies)) return false;
      if (infant && recipe.ingredients.includes('honey')) return false;
      if (recipe.minAgeYears !== undefined && ageYears !== undefined && ageYears < recipe.minAgeYears) return false;
      if (recipe.minAgeYears !== undefined && ageYears === undefined) return false;
      if (missing.length > 2) return false;
      return true;
    })
    .sort((a, b) => {
      const aGeneral = a.recipe.supports.includes('*') ? 1 : 0;
      const bGeneral = b.recipe.supports.includes('*') ? 1 : 0;
      if (aGeneral !== bGeneral) return aGeneral - bGeneral;
      if (b.matched.length !== a.matched.length) return b.matched.length - a.matched.length;
      if (a.missing.length !== b.missing.length) return a.missing.length - b.missing.length;
      return symptomRank(a.matched[0]) - symptomRank(b.matched[0]);
    });

  // Never leave a mild journey without at least one useful, honest option.
  if (scored.length === 0) {
    const fallback = RECIPES.find((recipe) => recipe.id === 'hydration-comfort');
    if (fallback) {
      scored.push({ recipe: fallback, matched: symptoms, ...recipeAvailability(fallback, inventory) });
    }
  }

  const suggestions: Suggestion[] = scored.slice(0, 3).map(({ recipe, matched, have, missing }) => {
    const notes: string[] = [];
    if (medicationsOrConditions || pregnancyRelevant) {
      notes.push('Because you noted medicines, a condition, or pregnancy, please check with a clinician or pharmacist before trying herbal ingredients.');
    }
    notes.push(
      recipe.kind === 'practice'
        ? 'This is an ordinary household practice, not a medicine, supplement or dose.'
        : 'This is an ordinary food preparation, not a medicine, supplement or dose.',
    );
    const reason = recipe.supports.includes('*')
      ? 'General hydration and comfort — useful alongside any of the symptoms you selected.'
      : `Relevant to ${matched.join(', ').toLowerCase()}${missing.length ? ` · ${missing.length} ingredient${missing.length > 1 ? 's' : ''} to add` : ' · everything already in your kitchen'}.`;
    return { ...recipe, caution: notes.join(' '), have, missing, matchedSymptoms: matched, reason };
  });

  if (questionnaire.allergies.trim()) {
    rules.push('Preparations containing an ingredient named in the allergy field were left out; other safe options were kept.');
  }
  if (medicationsOrConditions || pregnancyRelevant) {
    rules.push('A pharmacist or clinician check is highlighted because medicines, conditions, or pregnancy were noted.');
  }
  if (infant) {
    rules.push('Preparations containing honey were left out because honey is never given to a child under 12 months.');
  }
  if (youngChild) {
    rules.push('Salt-water gargling and strong spiced drinks are not offered for a child aged 1–5.');
  }
  if (suggestions.some((item) => item.missing.length > 0)) {
    rules.push('Where an ingredient is missing from your kitchen, it is labelled as missing — nothing is assumed to be at home.');
  }
  if (hasAny(symptoms, HEADACHE_SYMPTOMS)) {
    rules.push('No kitchen preparation is offered as a headache treatment. Only hydration, rest and other comfort measures are shown, because a drink or spice does not treat the cause of a headache.');
  }
  if (symptoms.includes('Fever')) {
    rules.push('For fever, only fluids, rest and comfort measures are shown — no herbal preparation is offered as a fever treatment.');
  }
  if (symptoms.includes('Other') && symptoms.length === 1) {
    rules.push('You selected “Other”. Without a specific symptom, only general hydration and comfort guidance is shown.');
  }

  const arranging: string[] = [
    'If things do not settle in a day or two, or you are worried, contact a qualified clinician.',
    'If you cannot reach your own doctor, a pharmacist, urgent-care service or walk-in clinic can advise. Do not assume services are closed at weekends.',
  ];

  const careSteps: ComfortStep[] = [
    ...comfort.steps,
    { title: 'Watch for change', detail: 'Note whether you are improving or getting worse. If anything on the warning list appears, act on it immediately.' },
  ];

  const alternatives = [
    'Rest somewhere quiet and comfortable.',
    'Keep sipping water through the day if you can.',
    'Eat a plain, regular meal if you are hungry and it feels agreeable.',
    'Avoid alcohol and unprescribed medicines while you feel unwell.',
  ];

  return {
    level: 'A',
    urgent: false,
    withholdPreparations: false,
    summary: `You told us about ${matchedSymptomText || 'some everyday discomfort'}. Here is a comfort plan, ${suggestions.length === 1 ? 'one kitchen option' : `${suggestions.length} kitchen options`} that suit what you described, and the cautions that go with them.`,
    suggestions,
    comfortTips: comfort.steps.map((step) => `${step.title} — ${step.detail}`),
    rules,
    generalGuidance: baseGuidance,
    alternatives,
    care: {
      level: 'A',
      eyebrow: 'IMMEDIATE COMFORT & CARE',
      title: 'Simple comfort steps for now',
      subtitle: 'Simple steps to help you stay comfortable. They do not treat a medical condition.',
      steps: careSteps,
      avoid: [...comfort.avoid, 'Do not use a kitchen preparation to delay care if you feel significantly unwell.'],
      careArrangement: arranging,
      warningSigns: LEVEL_A_WARNING,
      firstAid: null,
      why: 'No emergency warning sign, no severe symptom and no pattern lasting more than a week was reported, so comfort steps and kitchen options are shown together.',
    },
    ingredientIds: Array.from(new Set(suggestions.flatMap((item) => item.ingredients))).filter((item) => !isStaple(item)),
    matchedSymptoms: symptoms,
  };
}

export function ingredientLabel(ingredient: string) {
  return LABELS[ingredient] ?? ingredient;
}

/** Every preparation that lists this ingredient. */
export function recipesUsingIngredient(ingredient: string) {
  return RECIPES.filter((recipe) => recipe.ingredients.includes(ingredient));
}

/**
 * Kitchen discovery: what can be explored right now, and which preparation is
 * one ingredient away. Nothing is ever treated as present unless it is selected.
 */
export function kitchenPotential(inventory: string[]) {
  const ready: Recipe[] = [];
  const oneAway: { recipe: Recipe; missing: string }[] = [];

  for (const recipe of RECIPES) {
    const { missing } = recipeAvailability(recipe, inventory);
    if (missing.length === 0) ready.push(recipe);
    else if (missing.length === 1) oneAway.push({ recipe, missing: missing[0] });
  }

  return { ready, oneAway };
}

export function getRecipe(id?: string) {
  return RECIPES.find((recipe) => recipe.id === id);
}
