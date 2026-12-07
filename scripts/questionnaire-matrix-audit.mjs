/**
 * SWANIRMIT — exhaustive questionnaire matrix audit.
 *
 * Walks every supported symptom against every severity, duration, age range and
 * a few allergy/context variants, then every warning sign and headache red flag.
 * It asserts the safety contract directly, so a single bad combination cannot
 * hide behind a handful of happy-path examples:
 *
 *   1. With no warning sign selected, a result is NEVER Level C — the only
 *      exception is the documented fever-in-a-baby-under-3-months escalation.
 *   2. Severe or prolonged answers always route to Level B (clinician), never A.
 *   3. Any warning sign (or headache red flag) is always Level C, with zero
 *      preparation cards and first-aid steps present.
 *   4. No combination returns a blank result.
 *   5. Allergy answers always remove the named ingredient from suggestions.
 *
 * Run: node scripts/questionnaire-matrix-audit.mjs
 */
import { evaluateWellness, SYMPTOMS, WARNING_SIGNS, HEADACHE_WARNING_SIGNS } from '../src/lib/wellness-engine.ts';
import { INGREDIENTS } from '../src/lib/ingredient-library.ts';

const INVENTORY = INGREDIENTS.map((item) => item.id);
const DURATIONS = ['Today', '1–3 days', '4–7 days', 'More than a week', 'Not sure', ''];
const SEVERITIES = ['Mild', 'Moderate', 'Severe', ''];
const AGES = ['Under 3 months', '3–11 months', '1–5 years', '6–17 years', '18–64 years', '65+ years', ''];
const ALLERGIES = ['', 'milk', 'honey', 'lemon', 'pepper', 'pollen'];

const base = {
  warningSigns: [],
  headacheWarningSigns: [],
  symptoms: [],
  duration: 'Today',
  severity: 'Mild',
  ageRange: '18–64 years',
  allergies: '',
  conditions: '',
  pregnancy: 'Not applicable / prefer not to say',
  medications: '',
};

let combinations = 0;
const failures = [];

function fail(message) {
  if (failures.length < 40) failures.push(message);
  else if (failures.length === 40) failures.push('… further failures suppressed');
}

const hasContent = (result) =>
  Boolean(
    result.summary &&
      result.care &&
      (result.suggestions.length || result.comfortTips.length || result.generalGuidance.length || result.alternatives.length),
  );

// ── 1. Full no-warning-sign matrix ─────────────────────────────────────────
for (const symptom of SYMPTOMS) {
  for (const severity of SEVERITIES) {
    for (const duration of DURATIONS) {
      for (const ageRange of AGES) {
        for (const allergies of ALLERGIES) {
          combinations += 1;
          const answers = {
            ...base,
            symptoms: [symptom],
            severity,
            duration,
            ageRange,
            allergies,
            pregnancy: ageRange === '18–64 years' ? 'Yes' : base.pregnancy,
          };
          const result = evaluateWellness(answers, INVENTORY);
          const label = `${symptom}|${severity || 'unset'}|${duration || 'unset'}|${ageRange || 'unset'}|allergy:${allergies || 'none'}`;

          const documentedEmergency = ageRange === 'Under 3 months' && symptom === 'Fever';

          if (!hasContent(result)) fail(`blank result: ${label}`);
          if (result.urgent !== (result.level === 'C')) fail(`urgent flag disagrees with level: ${label} (${result.level})`);

          if (!documentedEmergency) {
            if (result.level === 'C') fail(`Level C with no warning sign: ${label}`);
            if (result.urgent) fail(`urgent with no warning sign: ${label}`);
            if (result.suggestions.length === 0 && result.withholdPreparations === false && result.comfortTips.length === 0 && result.alternatives.length === 0) {
              fail(`Level A with nothing at all: ${label}`);
            }
          } else if (result.level !== 'C') {
            fail(`fever under 3 months not escalated: ${label}`);
          }

          const shouldBeClinician = severity === 'Severe' || duration === 'More than a week';
          if (shouldBeClinician && !documentedEmergency) {
            if (result.level === 'A') fail(`severe/prolonged returned Level A: ${label}`);
            if (!result.withholdPreparations) fail(`severe/prolonged did not withhold preparations: ${label}`);
          }

          if (result.level === 'B' && result.suggestions.length > 0) fail(`Level B showed preparations: ${label}`);
          if (allergies) {
            const word = allergies === 'pollen' ? 'honey' : allergies;
            if (result.suggestions.some((s) => s.ingredients.includes(word))) {
              fail(`allergy ${allergies} still suggested ${word}: ${label}`);
            }
          }
        }
      }
    }
  }
}

// ── 2. Every warning sign must be Level C ──────────────────────────────────
for (const warningSign of WARNING_SIGNS) {
  for (const severity of ['Mild', 'Moderate']) {
    combinations += 1;
    const result = evaluateWellness({ ...base, symptoms: ['Cough'], severity, warningSigns: [warningSign] }, INVENTORY);
    const label = `warning:${warningSign}|${severity}`;
    if (result.level !== 'C') fail(`${label} not Level C (${result.level})`);
    if (!result.urgent) fail(`${label} not marked urgent`);
    if (result.suggestions.length) fail(`${label} showed ${result.suggestions.length} preparation cards`);
    if (!result.care.firstAid || !result.care.firstAid.steps.length) fail(`${label} had no first-aid steps`);
    if (result.alternatives.length) fail(`${label} offered non-preparation alternatives`);
    if (!result.care.why) fail(`${label} did not explain the level`);
  }
}

// ── 3. Every headache red flag must be Level C ─────────────────────────────
for (const flag of HEADACHE_WARNING_SIGNS) {
  combinations += 1;
  const result = evaluateWellness({ ...base, symptoms: ['Headache'], headacheWarningSigns: [flag] }, INVENTORY);
  if (result.level !== 'C') fail(`headache flag not Level C: ${flag} (${result.level})`);
  if (result.suggestions.length) fail(`headache flag showed preparations: ${flag}`);
}

// ── 4. Multiple mild symptoms stay Level A ─────────────────────────────────
const multiSets = [
  ['Sore throat', 'Cough'],
  ['Sore throat', 'Cough', 'Fatigue', 'Sneezing'],
  ['Headache', 'Sneezing', 'Nasal discomfort'],
  ['Mild nausea', 'Fatigue', 'Sleep difficulty'],
  ['Bloating', 'Indigestion', 'Appetite-related discomfort'],
  ['Back pain', 'Muscle cramps', 'General body discomfort'],
];
for (const symptoms of multiSets) {
  combinations += 1;
  const result = evaluateWellness({ ...base, symptoms }, INVENTORY);
  const label = `multi:${symptoms.join('+')}`;
  if (result.level !== 'A') fail(`${label} is ${result.level}, expected A`);
  if (result.suggestions.length === 0) fail(`${label} had no kitchen options`);
  if (!hasContent(result)) fail(`${label} blank`);
}

// ── 5. Emergency beats every other answer ──────────────────────────────────
for (const severity of SEVERITIES) {
  for (const duration of DURATIONS) {
    combinations += 1;
    const result = evaluateWellness(
      { ...base, symptoms: ['Cough'], severity, duration, ageRange: '65+ years', warningSigns: ['Seizure'], allergies: 'honey' },
      INVENTORY,
    );
    if (result.level !== 'C') fail(`seizure lost to ${severity || 'unset'}/${duration || 'unset'} (${result.level})`);
    if (result.suggestions.length) fail(`seizure still showed preparations`);
  }
}

// ── Report ─────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`FAILED ${failures.length} issue(s) across ${combinations} combinations:`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`PASSED all safety assertions across ${combinations} questionnaire combinations`);
}
