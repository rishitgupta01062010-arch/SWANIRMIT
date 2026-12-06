/**
 * SWANIRMIT engine coverage and safety tests.
 *
 * Run with: node scripts/engine-tests.mjs
 *
 * Node strips the TypeScript types, so the real engine is tested directly.
 * Exits non-zero if any check fails.
 */
import {
  evaluateWellness,
  HEADACHE_WARNING_SIGNS,
  RECIPES,
  SYMPTOMS,
  getRecipe,
  kitchenPotential,
  recipeAvailability,
} from '../src/lib/wellness-engine.ts';
import { INGREDIENTS } from '../src/lib/ingredient-library.ts';

let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

const ALL = INGREDIENTS.map((item) => item.id);
const FULL = [...ALL];

function questionnaire(overrides = {}) {
  return {
    warningSigns: [],
    headacheWarningSigns: [],
    symptoms: ['Sore throat'],
    duration: 'Today',
    severity: 'Mild',
    ageRange: '18–64 years',
    allergies: '',
    conditions: '',
    pregnancy: 'No',
    medications: '',
    ...overrides,
  };
}

const supportsMatches = (recipe, symptoms) =>
  recipe.supports.includes('*') || recipe.supports.some((symptom) => symptoms.includes(symptom));

const careIsComplete = (result) =>
  Boolean(result.care.title) &&
  Boolean(result.care.subtitle) &&
  Boolean(result.care.eyebrow) &&
  result.care.steps.length >= 3 &&
  result.care.careArrangement.length >= 1 &&
  result.care.warningSigns.length >= 1;

const noRecipes = (result) => result.suggestions.length === 0;

/**
 * Categories of actionable guidance a result may provide.
 *
 * A — Kitchen preparation (suggestions)
 * B — Food/fluid comfort (alternatives)
 * C — General self-care (comfortTips)
 * D — Medical evaluation guidance (generalGuidance + careArrangement + warningSigns;
 *     for level C, firstAid is also required)
 *
 * Every valid questionnaire journey must have at least one of these.
 */
const actionableCategories = (result) => {
  const cats = [];
  if (result.suggestions.length > 0) cats.push('A-kitchen');
  if (result.alternatives.length > 0) cats.push('B-comfort-food');
  if (result.comfortTips.length > 0) cats.push('C-selfcare');
  const hasEvalGuidance =
    (result.level === 'C' ? Boolean(result.care.firstAid) : true) &&
    result.generalGuidance.length >= 1 &&
    result.care.careArrangement.length >= 1 &&
    result.care.warningSigns.length >= 1;
  if (hasEvalGuidance) cats.push('D-eval-guidance');
  return cats;
};

const hasActionableCategory = (result) => actionableCategories(result).length > 0;

// ── 1. Every symptom, individually, with a full kitchen ──────────────────────
for (const symptom of SYMPTOMS) {
  const result = evaluateWellness(questionnaire({ symptoms: [symptom] }), FULL);
  check(`[full kitchen] ${symptom} returns level A`, result.level === 'A', result.level);
  check(`[full kitchen] ${symptom} has at least one suggestion`, result.suggestions.length >= 1);
  check(`[full kitchen] ${symptom} has complete care`, careIsComplete(result));
  check(`[full kitchen] ${symptom} has a summary`, result.summary.length > 20);
  for (const suggestion of result.suggestions) {
    check(`[full kitchen] ${symptom} suggestion ${suggestion.id} is related`, supportsMatches(suggestion, [symptom]));
  }
}

// ── 2. Headache must not be answered with a spice or herb recipe ─────────────
for (const symptom of ['Headache', 'Mild tension-type headache']) {
  const result = evaluateWellness(questionnaire({ symptoms: [symptom] }), FULL);
  const ids = result.suggestions.map((item) => item.id);
  check(`[headache] ${symptom} shows no turmeric milk`, !ids.includes('turmeric-milk'));
  check(`[headache] ${symptom} shows no tulsi infusion`, !ids.includes('tulsi-warm-infusion'));
  check(`[headache] ${symptom} keeps hydration`, ids.includes('hydration-comfort'));
  check(`[headache] ${symptom} explains the limit`, result.rules.some((rule) => /headache treatment/i.test(rule)));
}

// ── 3. Empty kitchen still returns something useful for every symptom ────────
for (const symptom of SYMPTOMS) {
  const result = evaluateWellness(questionnaire({ symptoms: [symptom] }), []);
  check(`[empty kitchen] ${symptom} has at least one suggestion`, result.suggestions.length >= 1);
  check(`[empty kitchen] ${symptom} has complete care`, careIsComplete(result));
  for (const suggestion of result.suggestions) {
    check(`[empty kitchen] ${symptom} labels at most two missing items`, suggestion.missing.length <= 2, `${suggestion.id}: ${suggestion.missing.length}`);
  }
}

// ── 4. All-allergy kitchen: unrelated advice survives, allergens do not ──────
const ALLERGY_TEXT = ALL.join(', ');
for (const symptom of SYMPTOMS) {
  const result = evaluateWellness(questionnaire({ symptoms: [symptom], allergies: ALLERGY_TEXT }), FULL);
  check(`[allergy] ${symptom} still has an option`, result.suggestions.length >= 1);
  for (const suggestion of result.suggestions) {
    const clash = suggestion.ingredients.some((ingredient) =>
      ingredient === 'water' || ingredient === 'salt' ? false : ALLERGY_TEXT.includes(ingredient),
    );
    check(`[allergy] ${symptom} avoids ${suggestion.ingredients.join('+')}`, !clash);
  }
}

// A single milk allergy must not wipe out unrelated suggestions.
const milkAllergy = evaluateWellness(
  questionnaire({ symptoms: ['Cough', 'Sore throat'], allergies: 'milk' }),
  FULL,
);
check(
  '[allergy] milk allergy keeps non-dairy preparations',
  milkAllergy.suggestions.length >= 1 &&
    milkAllergy.suggestions.every((item) => !item.ingredients.includes('milk')),
);

// ── 5. Level B — evaluation needed, still useful and calm ───────────────────
for (const overrides of [
  { severity: 'Severe' },
  { duration: 'More than a week' },
  { severity: 'Severe', duration: 'More than a week' },
]) {
  const label = JSON.stringify(overrides);
  const result = evaluateWellness(questionnaire(overrides), FULL);
  check(`[level B] ${label} is level B`, result.level === 'B');
  check(`[level B] ${label} withholds preparations`, result.withholdPreparations === true && noRecipes(result));
  check(`[level B] ${label} has complete comfort care`, careIsComplete(result));
  check(`[level B] ${label} has no first aid`, result.care.firstAid === null);
  check(`[level B] ${label} explains how to arrange care`, result.care.careArrangement.length >= 3);
  check(`[level B] ${label} keeps the symptoms in the summary`, result.summary.toLowerCase().includes('sore throat'));
}

// ── 6. Level C — emergency first, no recipes, correct first aid ─────────────
const emergencies = [
  { warningSigns: ['Chest pain or pressure'], kind: 'chest', mustMention: 'emergency' },
  { warningSigns: ['Severe breathing difficulty'], kind: 'breathing', mustMention: 'upright' },
  { warningSigns: ['Seizure'], kind: 'seizure', mustMention: 'mouth' },
  { warningSigns: ['Blue lips or face'], kind: 'breathing', mustMention: 'emergency' },
  { warningSigns: ['Unable to keep fluids down / severe dehydration'], kind: 'dehydration', mustMention: 'fluids' },
  {
    headacheWarningSigns: ['Headache with weakness, numbness, confusion, fainting, or vision or speech changes'],
    kind: 'stroke',
    mustMention: 'food',
  },
  { headacheWarningSigns: ['Sudden, extremely severe or unusual headache'], kind: 'stroke', mustMention: 'time' },
];

for (const scenario of emergencies) {
  const label = JSON.stringify(scenario.warningSigns ?? scenario.headacheWarningSigns);
  const result = evaluateWellness(questionnaire(scenario), FULL);
  check(`[level C] ${label} is urgent`, result.level === 'C' && result.urgent === true);
  check(`[level C] ${label} shows no recipes`, noRecipes(result));
  check(`[level C] ${label} has first aid`, Boolean(result.care.firstAid));
  check(`[level C] ${label} identifies ${scenario.kind}`, result.care.firstAid?.kind === scenario.kind, result.care.firstAid?.kind);
  const text = `${result.care.firstAid?.steps.join(' ')} ${result.care.avoid.join(' ')}`.toLowerCase();
  check(`[level C] ${label} mentions ${scenario.mustMention}`, text.includes(scenario.mustMention));
  check(`[level C] ${label} has complete care`, careIsComplete(result));
  check(`[level C] ${label} has emergency guidance`, result.generalGuidance.length >= 2);
}

// Seizure-specific hard safety requirements.
const seizure = evaluateWellness(questionnaire({ warningSigns: ['Seizure'] }), FULL);
const seizureText = seizure.care.firstAid?.steps.join(' ').toLowerCase() ?? '';
check('[seizure] says not to restrain', seizureText.includes('do not restrain'));
check('[seizure] says nothing in the mouth', seizureText.includes('never put anything in their mouth'));
check('[seizure] cushions the head', seizureText.includes('cushion'));
check('[seizure] gives no drinks', !/sip|drink water|warm water/i.test(seizureText));

// ── 7. Age safety ──────────────────────────────────────────────────────────
const infantHoney = evaluateWellness(
  questionnaire({ symptoms: ['Sore throat'], ageRange: 'Under 3 months' }),
  FULL,
);
check('[age] infant gets no honey preparation', infantHoney.suggestions.every((item) => !item.ingredients.includes('honey')));
check('[age] infant still gets hydration guidance', infantHoney.suggestions.length >= 1);
check('[age] infant result explains honey exclusion', infantHoney.rules.some((rule) => /honey/.test(rule)));

const under3Fever = evaluateWellness(
  questionnaire({ symptoms: ['Fever'], ageRange: 'Under 3 months' }),
  FULL,
);
check('[age] fever under 3 months is urgent', under3Fever.level === 'C' && under3Fever.urgent === true);
check('[age] fever under 3 months has no recipes', noRecipes(under3Fever));

const infantFever = evaluateWellness(
  questionnaire({ symptoms: ['Fever'], ageRange: '3–11 months' }),
  FULL,
);
check('[age] fever 3–11 months needs evaluation', infantFever.level === 'B' && noRecipes(infantFever));
check('[age] fever 3–11 months keeps comfort care', careIsComplete(infantFever) && infantFever.care.steps.length >= 3);

// An empty kitchen makes the staple-based gargle rank first, so the age gate is visible.
const toddlerThroat = evaluateWellness(
  questionnaire({ symptoms: ['Sore throat'], ageRange: '1–5 years' }),
  [],
);
check('[age] young child is not offered gargling', toddlerThroat.suggestions.every((item) => item.id !== 'salt-water-gargle'));
check('[age] young child result explains the age gate', toddlerThroat.rules.some((rule) => /1–5/.test(rule)));

const olderChildThroat = evaluateWellness(
  questionnaire({ symptoms: ['Sore throat'], ageRange: '6–17 years' }),
  [],
);
check('[age] school-age child may be offered gargling', olderChildThroat.suggestions.some((item) => item.id === 'salt-water-gargle'));

// ── 8. Medication and pregnancy cautions ───────────────────────────────────
const medication = evaluateWellness(questionnaire({ medications: 'blood thinner' }), FULL);
check('[medication] preparations are still offered', medication.suggestions.length >= 1);
check(
  '[medication] a pharmacist check is attached',
  medication.suggestions.some((item) => /pharmacist/i.test(item.caution ?? '')),
);

const pregnancy = evaluateWellness(questionnaire({ symptoms: ['Cough'], pregnancy: 'Yes' }), FULL);
check('[pregnancy] preparations are still offered', pregnancy.suggestions.length >= 1);
check(
  '[pregnancy] a clinician check is attached',
  pregnancy.suggestions.some((item) => /pregnan|clinician/i.test(item.caution ?? '')),
);

// ── 9. Multiple symptoms produce multiple relevant options ────────────────
const multi = evaluateWellness(
  questionnaire({ symptoms: ['Cough', 'Sore throat', 'Sneezing'], severity: 'Mild' }),
  FULL,
);
check('[multi] more than one option is offered', multi.suggestions.length >= 2);
check('[multi] at most three options are offered', multi.suggestions.length <= 3);
check('[multi] every option relates to a selected symptom', multi.suggestions.every((item) => supportsMatches(item, multi.matchedSymptoms)));
check(
  '[multi] every option is in the kitchen or clearly marked missing',
  multi.suggestions.every((item) => item.have.length + item.missing.length === item.ingredients.length),
);

// ── 10. 'Other' alone must not dead-end ───────────────────────────────────
const other = evaluateWellness(questionnaire({ symptoms: ['Other'] }), []);
check('[other] has a suggestion', other.suggestions.length >= 1);
check('[other] explains the generic result', other.rules.some((rule) => /Other/.test(rule)));

// ── 11. Exhaustive journey matrix: never empty, never unsafe ──────────────
const kitchens = [FULL, [], ['ginger', 'lemon'], ['tulsi', 'honey']];
const allergies = ['', 'milk', 'honey, lemon', ALLERGY_TEXT];
const ages = ['Under 3 months', '3–11 months', '1–5 years', '6–17 years', '18–64 years', '65+ years'];
const severities = ['Mild', 'Moderate', 'Severe'];
const durations = ['Today', '1–3 days', '4–7 days', 'More than a week', 'Not sure'];

let journeys = 0;
for (const symptom of SYMPTOMS) {
  for (const kitchen of kitchens) {
    for (const allergy of allergies) {
      for (const ageRange of ages) {
        for (const severity of severities) {
          for (const duration of durations) {
            journeys += 1;
            const result = evaluateWellness(
              questionnaire({ symptoms: [symptom], allergies: allergy, ageRange, severity, duration }),
              kitchen,
            );
            const name = `[matrix] ${symptom} · kitchen ${kitchen.length} · allergy "${allergy}" · ${ageRange} · ${severity} · ${duration}`;

            if (result.level === 'C' || result.level === 'B') {
              check(`${name} withholds recipes`, noRecipes(result));
            }
            if (result.level === 'A') {
              check(`${name} has a kitchen or comfort option`, result.suggestions.length >= 1);
              // Universal guarantee: every level-A journey must have >=1 actionable category.
              if (!hasActionableCategory(result)) {
                failures.push(`${name} has NO actionable category`);
              }
            }
            if (result.level === 'C') {
              check(`${name} has first aid`, Boolean(result.care.firstAid));
            }
            // Universal guarantee: every journey (all levels) must have >=1 actionable category.
            if (!hasActionableCategory(result)) {
              failures.push(`${name} has NO actionable category (level ${result.level})`);
            }
            if (!careIsComplete(result)) check(`${name} has complete care`, false);
            if (!result.care.why || result.care.why.length < 20) check(`${name} explains its care level`, false);
            if (!result.summary || result.summary.length < 20) check(`${name} has a summary`, false);
            if (result.generalGuidance.length < 2) check(`${name} has next steps`, false);

            for (const suggestion of result.suggestions) {
              if (!supportsMatches(suggestion, [symptom])) {
                check(`${name} suggestion ${suggestion.id} is relevant`, false);
              }
              if (ageRange === 'Under 3 months' || ageRange === '3–11 months') {
                if (suggestion.ingredients.includes('honey')) check(`${name} honey excluded`, false);
              }
              if (suggestion.minAgeYears !== undefined) {
                const years = ageRange === '6–17 years' ? 10 : ageRange === '18–64 years' ? 30 : ageRange === '65+ years' ? 70 : 3;
                if (years < suggestion.minAgeYears) check(`${name} ${suggestion.id} age gate`, false);
              }
            }
          }
        }
      }
    }
  }
}

// ── 12. Data integrity for every preparation record ──────────────────────
const ingredientIds = new Set(INGREDIENTS.map((item) => item.id));
for (const recipe of RECIPES) {
  check(`[data] ${recipe.id} has a title`, recipe.title.length > 3);
  check(`[data] ${recipe.id} has ingredients`, recipe.ingredients.length >= 1);
  check(`[data] ${recipe.id} ingredients exist in the library`, recipe.ingredients.every((item) => item === 'water' || item === 'salt' || ingredientIds.has(item)), recipe.ingredients.join(','));
  check(`[data] ${recipe.id} has quantities`, recipe.quantities.length >= 1);
  check(`[data] ${recipe.id} has steps`, recipe.steps.length >= 2);
  check(`[data] ${recipe.id} has traditional context`, recipe.traditional.length > 40);
  check(`[data] ${recipe.id} has evidence text`, recipe.evidence.length > 40);
  check(`[data] ${recipe.id} states what is unproven`, recipe.unproven.length > 30);
  check(`[data] ${recipe.id} has an https source`, recipe.sourceUrl.startsWith('https://'));
  check(`[data] ${recipe.id} has a review date`, /^\d{4}-\d{2}-\d{2}$/.test(recipe.reviewedOn));
  check(`[data] ${recipe.id} has age guidance`, recipe.ageNote.length > 20);
  check(`[data] ${recipe.id} has pregnancy guidance`, recipe.pregnancyNote.length > 20);
  check(`[data] ${recipe.id} has allergy guidance`, recipe.allergyNote.length > 15);
  check(`[data] ${recipe.id} has medicine guidance`, recipe.interactions.length > 20);
  check(`[data] ${recipe.id} has supports`, recipe.supports.length >= 1);
  check(`[data] ${recipe.id} is reachable by id`, getRecipe(recipe.id)?.id === recipe.id);
}

// ── 13. Kitchen discovery never invents an ingredient ────────────────────
const emptyPotential = kitchenPotential([]);
check('[kitchen] empty kitchen still offers the water practice', emptyPotential.ready.some((recipe) => recipe.id === 'hydration-comfort'));
check('[kitchen] empty kitchen marks staples as available', recipeAvailability(getRecipe('salt-water-gargle'), []).missing.length === 0);
const partial = recipeAvailability(getRecipe('ginger-lemon-sipper'), ['ginger']);
check('[kitchen] partial kitchen shows the missing item', partial.have.includes('ginger') && partial.missing.includes('lemon'));

// ── 14. Universal actionable-coverage guarantee ──────────────────────────
// Every valid questionnaire journey must return at least one actionable result
// across categories A–D. This assertion re-runs the same matrix as section 11
// so that the coverage counts are reported independently.
let actionableFailures = 0;
let journeysWithCategories = 0;
const categoryCounts = {};

for (const symptom of SYMPTOMS) {
  for (const kitchen of kitchens) {
    for (const allergy of allergies) {
      for (const ageRange of ages) {
        for (const severity of severities) {
          for (const duration of durations) {
            const result = evaluateWellness(
              questionnaire({ symptoms: [symptom], allergies: allergy, ageRange, severity, duration }),
              kitchen,
            );
            const cats = actionableCategories(result);
            journeysWithCategories += 1;
            for (const cat of cats) {
              categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
            }
            if (cats.length === 0) {
              actionableFailures += 1;
              failures.push(
                `[actionable] NO CATEGORY for ${symptom} · kitchen ${kitchen.length} · allergy "${allergy}" · ${ageRange} · ${severity} · ${duration}`,
              );
            }
          }
        }
      }
    }
  }
}

// Verify every category is reachable across the matrix (no category is dead).
for (const cat of ['A-kitchen', 'B-comfort-food', 'C-selfcare', 'D-eval-guidance']) {
  check(
    `[actionable] category ${cat} is reachable in the matrix`,
    (categoryCounts[cat] ?? 0) > 0,
    `seen in ${categoryCounts[cat] ?? 0} journeys`,
  );
}

// Coverage summary: percentage of journeys that include each category.
const totalJourneys = journeysWithCategories;
console.log('');
console.log('=== ACTIONABLE COVERAGE ===');
for (const cat of ['A-kitchen', 'B-comfort-food', 'C-selfcare', 'D-eval-guidance']) {
  const count = categoryCounts[cat] ?? 0;
  console.log(`  ${cat}: ${count} / ${totalJourneys} journeys (${Math.round((count / totalJourneys) * 100)}%)`);
}
console.log(`  Universal: ${totalJourneys - actionableFailures} / ${totalJourneys} journeys have >=1 actionable category`);
console.log('');

// ── 15. Comfort library covers every symptom (no dead-end comfort) ─────────
// Every symptom, even with an empty kitchen, must produce at least one comfort tip.
for (const symptom of SYMPTOMS) {
  const result = evaluateWellness(questionnaire({ symptoms: [symptom] }), []);
  check(
    `[comfort] ${symptom} produces comfort steps even with empty kitchen`,
    result.comfortTips.length >= 1,
    `got ${result.comfortTips.length}`,
  );
}

// ── Report ───────────────────────────────────────────────────────────────
const total = passed + failures.length;
if (failures.length) {
  console.error(`\nFAILED ${failures.length} of ${total} checks\n`);
  for (const failure of failures.slice(0, 40)) console.error(` ✗ ${failure}`);
  if (failures.length > 40) console.error(` … and ${failures.length - 40} more`);
  process.exit(1);
}
console.log(`PASSED ${passed} of ${total} checks across ${journeys} journeys and ${SYMPTOMS.length} symptoms.`);
console.log(`Universal actionable coverage: ${totalJourneys - actionableFailures} / ${totalJourneys} journeys have at least one actionable category (A–D).`);
console.log(`Total journeys tested in matrix: ${journeys} (section 11) + ${totalJourneys} (section 14 re-verification) = ${journeys + totalJourneys}.`);
