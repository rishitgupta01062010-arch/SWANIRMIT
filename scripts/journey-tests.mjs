/**
 * SWANIRMIT — required end-to-end wellness journey checks (engine + state).
 *
 * Run: node scripts/journey-tests.mjs
 *
 * Covers the exact scenarios required by the recovery brief, including a fresh
 * mild check straight after an emergency check. The same cases are also driven
 * through the real browser UI by scripts/browser-tests.mjs.
 */
import { evaluateWellness, SYMPTOMS, WARNING_SIGNS, HEADACHE_WARNING_SIGNS } from '../src/lib/wellness-engine.ts';
import { seedAssessment, toggleSymptom, BLANK_QUESTIONNAIRE } from '../src/lib/questionnaire-state.ts';
import { INGREDIENTS } from '../src/lib/ingredient-library.ts';

const FULL_KITCHEN = INGREDIENTS.map((item) => item.id);

let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
}

const base = () => ({
  ...BLANK_QUESTIONNAIRE,
  symptoms: [],
  duration: 'Today',
  severity: 'Mild',
  ageRange: '18–64 years',
  pregnancy: 'Not applicable / prefer not to say',
});

const mild = (symptoms, overrides = {}) => ({ ...base(), symptoms, ...overrides });

// 1. Mild cough, started today, no warning signs → Level A.
{
  const answers = mild(['Cough']);
  check('journey 1: fresh seed has no warning signs', seedAssessment().answers.warningSigns.length === 0);
  check('journey 1: cough is a valid symptom', SYMPTOMS.includes('Cough'));
  const result = evaluateWellness(answers, FULL_KITCHEN);
  check('journey 1: mild cough today is Level A', result.level === 'A', `got ${result.level}`);
  check('journey 1: mild cough today is not urgent', result.urgent === false);
  check('journey 1: mild cough today offers kitchen options', result.suggestions.length >= 1);
  check('journey 1: mild cough today has no withhold reason', !result.withholdReason);
}

// 2. Mild sore throat, started today, no warning signs → Level A.
{
  const result = evaluateWellness(mild(['Sore throat']), FULL_KITCHEN);
  check('journey 2: mild sore throat today is Level A', result.level === 'A', `got ${result.level}`);
  check('journey 2: mild sore throat today is not urgent', result.urgent === false);
  check('journey 2: mild sore throat today offers kitchen options', result.suggestions.length >= 1);
}

// 3. Mild headache, no warning signs → appropriate non-emergency guidance.
{
  const result = evaluateWellness(mild(['Headache']), FULL_KITCHEN);
  check('journey 3: mild headache is Level A', result.level === 'A', `got ${result.level}`);
  check('journey 3: mild headache is not urgent', result.urgent === false);
  check('journey 3: mild headache gives comfort/kitchen guidance', result.suggestions.length >= 1 && result.comfortTips.length >= 1);
  check('journey 3: mild headache with no red flags is not Level C', result.level !== 'C');
}

// 4. Seizure warning sign → Level C.
{
  check('journey 4: seizure is a warning sign', WARNING_SIGNS.includes('Seizure'));
  const result = evaluateWellness(mild(['Cough'], { warningSigns: ['Seizure'] }), FULL_KITCHEN);
  check('journey 4: seizure is Level C', result.level === 'C', `got ${result.level}`);
  check('journey 4: seizure is urgent', result.urgent === true);
  check('journey 4: seizure withholds all preparations', result.suggestions.length === 0);
  check('journey 4: seizure first aid is present', Boolean(result.care.firstAid));
  check('journey 4: seizure first aid says do not restrain', /do not restrain/i.test(result.care.firstAid.steps.join(' ')));
}

// 5. Severe breathing difficulty → Level C.
{
  check('journey 5: severe breathing difficulty is a warning sign', WARNING_SIGNS.includes('Severe breathing difficulty'));
  const result = evaluateWellness(mild(['Cough'], { warningSigns: ['Severe breathing difficulty'] }), FULL_KITCHEN);
  check('journey 5: severe breathing difficulty is Level C', result.level === 'C', `got ${result.level}`);
  check('journey 5: severe breathing difficulty is urgent', result.urgent === true);
  check('journey 5: severe breathing difficulty withholds preparations', result.suggestions.length === 0);
  check('journey 5: breathing first aid is present', result.care.firstAid?.kind === 'breathing');
}

// 6. Chest pain → emergency escalation.
{
  check('journey 6: chest pain is a warning sign', WARNING_SIGNS.includes('Chest pain or pressure'));
  const result = evaluateWellness(mild(['Cough'], { warningSigns: ['Chest pain or pressure'] }), FULL_KITCHEN);
  check('journey 6: chest pain is Level C', result.level === 'C', `got ${result.level}`);
  check('journey 6: chest pain is urgent', result.urgent === true);
  check('journey 6: chest pain withholds preparations', result.suggestions.length === 0);
  check('journey 6: chest pain gives emergency first aid', result.care.firstAid?.kind === 'chest' && /emergency/i.test(result.care.firstAid.steps.join(' ')));
}

// 7. Fresh mild cough immediately after an emergency check → Level A.
{
  const emergencyAnswers = mild(['Cough'], { warningSigns: ['Seizure'] });
  const emergency = evaluateWellness(emergencyAnswers, FULL_KITCHEN);
  check('journey 7: emergency check is Level C', emergency.level === 'C');
  const seed = seedAssessment(emergencyAnswers);
  check('journey 7: carry-over seed clears warning signs', seed.answers.warningSigns.length === 0 && seed.answers.headacheWarningSigns.length === 0);
  check('journey 7: carry-over seed reports the old sign only as a prompt', seed.carriedEmergencySigns.join() === 'Seizure');
  const fresh = evaluateWellness(seed.answers, FULL_KITCHEN);
  check('journey 7: fresh mild cough after emergency is Level A', fresh.level === 'A', `got ${fresh.level}`);
  check('journey 7: fresh mild cough after emergency is not urgent', fresh.urgent === false);
  const toggled = toggleSymptom(seed.answers, 'Sneezing');
  const afterToggle = seedAssessment({ ...toggled, symptoms: ['Cough'] });
  check('journey 7: symptom edits after emergency stay non-emergency', evaluateWellness(afterToggle.answers, FULL_KITCHEN).level === 'A');
}

// 8. Fresh check after a headache red flag → Level A for a different symptom.
{
  check('journey 8: headache red flags exist', HEADACHE_WARNING_SIGNS.length > 0);
  const flagged = mild(['Headache'], { headacheWarningSigns: [HEADACHE_WARNING_SIGNS[0]] });
  check('journey 8: headache red flag is Level C', evaluateWellness(flagged, FULL_KITCHEN).level === 'C');
  const seed = seedAssessment(flagged);
  check('journey 8: headache flags are cleared from the new seed', seed.answers.headacheWarningSigns.length === 0);
  check('journey 8: following mild sore throat is Level A', evaluateWellness({ ...seed.answers, symptoms: ['Sore throat'] }, FULL_KITCHEN).level === 'A');
}

// 9. Every mild, no-warning symptom stays out of Level C and Level B.
for (const symptom of SYMPTOMS) {
  const result = evaluateWellness(mild([symptom]), FULL_KITCHEN);
  check(`journey 9: mild ${symptom} is Level A`, result.level === 'A', `got ${result.level}`);
  check(`journey 9: mild ${symptom} is not urgent`, result.urgent === false);
}

// 10. Every warning sign is still Level C — emergency rules were not weakened.
for (const sign of WARNING_SIGNS) {
  const result = evaluateWellness(mild(['Cough'], { warningSigns: [sign] }), FULL_KITCHEN);
  check(`journey 10: warning sign "${sign}" is Level C`, result.level === 'C' && result.urgent === true && result.suggestions.length === 0);
}
for (const flag of HEADACHE_WARNING_SIGNS) {
  const result = evaluateWellness(mild(['Headache'], { headacheWarningSigns: [flag] }), FULL_KITCHEN);
  check(`journey 10: headache red flag "${flag}" is Level C`, result.level === 'C' && result.suggestions.length === 0);
}

// 11. Answer order must not matter.
{
  const result = evaluateWellness(mild(['Fatigue'], { warningSigns: ['Seizure'], severity: 'Moderate', warningsFirst: true }), FULL_KITCHEN);
  check('journey 11: emergency still wins with moderate severity', result.level === 'C');
}

if (failures.length) {
  console.error(`FAILED ${failures.length} of ${passed + failures.length} journey checks`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}
console.log(`PASSED ${passed} required journey checks (Level A mild cases, Level C emergencies, post-emergency fresh check, all warning signs).`);
