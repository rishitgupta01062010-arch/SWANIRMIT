/**
 * Generates docs/10-clinical-review-pack.md from the shipped data.
 *
 * The pack must describe exactly what the product contains, so every quantity,
 * caution and evidence line is read from `src/lib/wellness-engine.ts` rather than
 * retyped. Reviewers can regenerate it after any data change.
 *
 * Usage: node scripts/generate-review-pack.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  HEADACHE_WARNING_SIGNS,
  RECIPES,
  SYMPTOMS,
  WARNING_SIGNS,
  evaluateWellness,
} from '../src/lib/wellness-engine.ts';
import { INGREDIENT_CATEGORIES, INGREDIENTS } from '../src/lib/ingredient-library.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, '..', 'docs', '10-clinical-review-pack.md');

const blank = {
  warningSigns: [],
  headacheWarningSigns: [],
  symptoms: ['Sore throat'],
  duration: '1–3 days',
  severity: 'Mild',
  ageRange: '18–64 years',
  allergies: '',
  conditions: '',
  pregnancy: 'Not applicable / prefer not to say',
  medications: '',
};

const levelOf = (overrides) => evaluateWellness({ ...blank, ...overrides }, []);

const emergencyPlans = WARNING_SIGNS
  .map((sign) => levelOf({ warningSigns: [sign] }).care.firstAid)
  .filter((plan, index, all) => plan && all.findIndex((item) => item?.title === plan.title) === index);

const levelB = [
  { name: 'Severe symptoms', care: levelOf({ severity: 'Severe' }).care },
  { name: 'Symptoms lasting more than a week', care: levelOf({ duration: 'More than a week' }).care },
  { name: 'Fever in a baby aged 3–11 months', care: levelOf({ symptoms: ['Fever'], ageRange: '3–11 months' }).care },
];

const levelC = [
  { name: 'Fever in a baby under 3 months', care: levelOf({ symptoms: ['Fever'], ageRange: 'Under 3 months' }).care },
  { name: 'Headache red flag', care: levelOf({ symptoms: ['Headache'], headacheWarningSigns: [HEADACHE_WARNING_SIGNS[0]] }).care },
];

const cell = (value) => String(value ?? '—').replace(/\n+/g, ' ').replace(/\|/g, '\\|');

const lines = [];
const push = (...value) => lines.push(...value);

push(
  '# SWANIRMIT — Clinical & Pharmacy Review Pack',
  '',
  '> **Status: unreviewed draft. Not medically validated, not clinically approved, and not a treatment protocol.**',
  '> This pack exists so a qualified doctor and pharmacist can check what the product says before any pilot',
  '> with real users. It is generated from the shipped app data by `scripts/generate-review-pack.mjs`,',
  '> so the quantities and cautions below are exactly what users see.',
  '',
  `Generated: ${new Date().toISOString().slice(0, 10)} · Preparations and practices: ${RECIPES.length} · Ingredients: ${INGREDIENTS.length} · Symptoms: ${SYMPTOMS.length}`,
  '',
  '## 1. What is being reviewed',
  '',
  'SWANIRMIT is a free, local-first web app for Indian households. A user answers a safety screen, chooses symptoms,',
  'duration, severity, age range, allergies, existing conditions, pregnancy status and medicines. A deterministic rules',
  'engine then either suggests up to three kitchen preparations, or withholds preparations and shows comfort and care',
  'guidance. It never prescribes, never gives a medicine dose, and never claims a cure.',
  '',
  'What the reviewer is asked to confirm, in order of importance:',
  '',
  '1. **Nothing here would delay emergency care**, and the emergency routing is complete for the warning signs listed.',
  '2. **No preparation is unsafe for a group who could reach it** (infants, children, pregnancy, older adults, common conditions).',
  '3. **Quantities and instructions are ordinary culinary amounts**, not therapeutic doses, and are unambiguous.',
  '4. **Interaction and allergy cautions are adequate** for a lay reader, or say when to ask a pharmacist.',
  '5. **The evidence wording is honest** — traditional use is labelled traditional, not proven.',
  '',
  '## 2. Preparations and practices in the current build',
  '',
  '| # | Preparation | Type | Time | Age gate | Listed for |',
  '| --- | --- | --- | --- | --- | --- |',
  ...RECIPES.map((recipe, index) => `| ${index + 1} | ${cell(recipe.title)} | ${recipe.kind} | ${cell(recipe.time)} | ${recipe.minAgeYears ? `${recipe.minAgeYears}+ years` : 'no explicit gate'} | ${cell(recipe.supports.join(', '))} |`),
  '',
  '## 3. Preparation detail',
  '',
);

for (const recipe of RECIPES) {
  push(
    `### 3.${RECIPES.indexOf(recipe) + 1} ${recipe.title}`,
    '',
    `- **ID:** \`${recipe.id}\` · **Type:** ${recipe.kind} · **Time:** ${recipe.time}${recipe.minAgeYears ? ` · **Minimum age:** ${recipe.minAgeYears} years` : ''}`,
    `- **Listed for:** ${recipe.supports.join(', ')}`,
    `- **Evidence basis:** ${recipe.evidence}`,
    `- **What is unproven:** ${recipe.unproven}`,
    `- **Source:** ${recipe.source} — ${recipe.sourceUrl} (product review date ${recipe.reviewedOn})`,
    '',
    '**Ingredients and quantities (exactly as displayed)**',
    '',
    ...recipe.quantities.map((item) => `- ${item}`),
    '',
    '**Preparation instructions (exactly as displayed)**',
    '',
    ...recipe.steps.map((step, index) => `${index + 1}. ${step}`),
    '',
    `**Serving / use:** ${recipe.serve}`,
    '',
    `**Stated limitations:** ${recipe.limitations}`,
    '',
    '**Cautions shown to the user**',
    '',
    `- General safety: ${recipe.safety}`,
    `- Who should avoid it: ${recipe.avoid}`,
    `- Allergy: ${recipe.allergyNote}`,
    `- Age: ${recipe.ageNote}`,
    `- Pregnancy and breastfeeding: ${recipe.pregnancyNote}`,
    `- Medicines: ${recipe.interactions}`,
    '',
    `**Why the app may suggest it:** ${recipe.rule}`,
    '',
    '**Reviewer notes:** ______________________________________________',
    '',
  );
}

push(
  '## 4. Ingredient safety statements as displayed',
  '',
  '| Ingredient | Category | Allergy | Age | Pregnancy & breastfeeding | Medicines |',
  '| --- | --- | --- | --- | --- | --- |',
  ...INGREDIENTS.map((item) => `| ${cell(item.label)} | ${cell(item.category)} | ${cell(item.allergy)} | ${cell(item.age)} | ${cell(item.pregnancy)} | ${cell(item.medication)} |`),
  '',
  `Categories used in the library: ${INGREDIENT_CATEGORIES.join(', ')}.`,
  '',
  '## 5. Decision rules the engine applies',
  '',
  'The engine evaluates six independent questions and shows the result of all of them: is a kitchen preparation',
  'suitable, is food/comfort the right layer, is self-care appropriate, is one ingredient unsuitable, is an',
  'assessment needed, and is this an emergency. The user sees which rule applied.',
  '',
  '### Level C — emergency routing (no preparation, no food or drink suggestion)',
  '',
  `Triggered by any of these safety-screen answers: ${WARNING_SIGNS.join('; ')}.`,
  '',
  `Or by any headache red flag: ${HEADACHE_WARNING_SIGNS.join('; ')}.`,
  '',
  `Or by fever in a baby under 3 months. Every Level C result suppresses kitchen suggestions and uses one of the`,
  'pattern-specific first-aid plans below.',
  '',
  '| Emergency plan | First-aid steps shown |',
  '| --- | --- |',
  ...emergencyPlans.map((plan) => `| ${cell(plan?.title)} | ${cell(plan?.steps.map((step, index) => `${index + 1}. ${step}`).join(' '))} |`),
  '',
  '> **Review question:** are these first-aid steps safe and complete enough for a lay person, and is anything',
  '> missing that would change what a dispatcher would say?',
  '',
  '### Level B and C triggers — the reason shown to the user',
  '',
  '| Level | Trigger | User-facing reason |',
  '| --- | --- | --- |',
  ...levelB.map(({ name, care }) => `| B | ${cell(name)} | ${cell(care.why)} |`),
  ...levelC.map(({ name, care }) => `| C | ${cell(name)} | ${cell(care.why)} |`),
  '',
  'Level B shows comfort steps, a care-arrangement plan (contact a clinician today; urgent care or pharmacist advice',
  'if unreachable; do not wait for a routine appointment if worsening; do not change medicines) and a warning-sign',
  'list for escalating to emergency. It shows **no preparation**.',
  '',
  '### Level A — mild, everyday discomfort',
  '',
  'Shown only when no warning sign, red flag, severe rating, more-than-a-week duration or infant fever applies.',
  'Up to three preparations are ranked by: direct symptom match first, then the general hydration practice, then',
  'fewest missing ingredients. A preparation is excluded when it contains an ingredient named in the allergy answer,',
  'when the age gate is not met, or when an infant honey rule applies. Missing ingredients are labelled, never assumed.',
  '',
  '## 6. Specific questions for the medical reviewer',
  '',
  '1. Is the warning-sign list complete enough for a consumer product, or does it need additions?',
  '2. Are the first-aid steps for seizure, stroke, chest pain, breathing difficulty and dehydration acceptable?',
  '3. Is "severe" as a self-rated answer a safe trigger for withholding preparations?',
  '4. Is a one-week duration the right threshold for withholding, or should it differ by symptom?',
  '5. Is the salt-water gargle instruction (rinse and spit, age 6+, adult supervision) safe and clear?',
  '6. Should any preparation be removed outright rather than merely cautioned?',
  '7. Are the honey rules (never under 12 months) stated strongly enough everywhere honey appears?',
  '8. Is the pepper and turmeric milk caution adequate for reflux, ulcer and anticoagulant use?',
  '9. Are the tulsi statements about blood thinners, diabetes and blood pressure proportionate?',
  '10. Is the fenugreek or ajwain guidance (if present) consistent with current advice in pregnancy?',
  '11. Does any wording imply treatment of an infection, allergy or fever?',
  '12. Is the dehydration advice safe for someone who cannot keep fluids down?',
  '13. Are the age gates (6+, 12+ months) correct for every preparation?',
  '14. Is it acceptable to describe comfort benefits at all, or should wording be narrowed further?',
  '',
  '## 7. Specific questions for the pharmacist reviewer',
  '',
  '1. Which listed ingredients have clinically relevant interactions at culinary amounts?',
  '2. Is "ask a pharmacist" specific enough where interaction risk exists?',
  '3. Are the medicine cautions consistent for blood thinners, diabetes medicines and blood-pressure medicines?',
  '4. Is the salt rinse advice safe for people on blood-pressure treatment or with heart or kidney conditions?',
  '5. Should any preparation carry a "do not use with this medicine class" statement instead of a caution?',
  '6. Are the allergy notes (pollen in honey, dairy, citrus) worded to catch real reactions?',
  '7. Is the pregnancy wording appropriately cautious without being alarmist?',
  '',
  '## 8. What this pack does not contain',
  '',
  '- No clinical trial, audit or approval. No reviewer has yet signed this build.',
  '- No dosing beyond ordinary culinary amounts, and no medicine recommendations.',
  '- No claim that any preparation treats, cures or prevents a condition.',
  '- No user data, pilot result or outcome claim, because none has been collected.',
  '',
  '## 9. Sign-off',
  '',
  '| Role | Name | Registration | Date | Scope reviewed | Verdict |',
  '| --- | --- | --- | --- | --- | --- |',
  '| Doctor |  |  |  |  |  |',
  '| Pharmacist |  |  |  |  |  |',
  '',
  'Until both rows are signed, the product must describe itself as an unreviewed educational prototype.',
);

writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`Wrote ${outPath} (${lines.length} lines, ${RECIPES.length} preparations, ${INGREDIENTS.length} ingredients).`);
