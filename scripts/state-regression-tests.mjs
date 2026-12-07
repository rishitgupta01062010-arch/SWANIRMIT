/**
 * SWANIRMIT — regression tests for questionnaire state and result routing.
 *
 * Covers the release-blocking report that ordinary mild checks were returning
 * Level C:
 *   - warning-sign defaults (a fresh check never starts with one selected)
 *   - fresh questionnaire state
 *   - persisted / carried drafts (an emergency answer must not leak forward)
 *   - result routing (mild → A, severe or prolonged → B, warning sign → C)
 *
 * Run: node scripts/state-regression-tests.mjs
 */
import { seedAssessment, toggleSymptom, BLANK_QUESTIONNAIRE } from '../src/lib/questionnaire-state.ts';
import { evaluateWellness } from '../src/lib/wellness-engine.ts';
import { INGREDIENTS } from '../src/lib/ingredient-library.ts';

const INVENTORY = INGREDIENTS.map((item) => item.id);

let passed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
}

const mild = {
  warningSigns: [],
  headacheWarningSigns: [],
  symptoms: ['Sore throat'],
  duration: 'Today',
  severity: 'Mild',
  ageRange: '18–64 years',
  allergies: '',
  conditions: '',
  pregnancy: 'Not applicable / prefer not to say',
  medications: '',
};

const run = (answers) => evaluateWellness(answers, INVENTORY);

// ── 1. Warning-sign defaults ────────────────────────────────────────────────
{
  const fresh = seedAssessment();
  check('fresh seed has no warning signs', fresh.answers.warningSigns.length === 0, JSON.stringify(fresh.answers.warningSigns));
  check('fresh seed has no headache red flags', fresh.answers.headacheWarningSigns.length === 0);
  check('fresh seed has no symptoms', fresh.answers.symptoms.length === 0);
  check('fresh seed reports nothing carried over', fresh.carriedEmergencySigns.length === 0);
  check('blank template keeps empty warning signs', BLANK_QUESTIONNAIRE.warningSigns.length === 0);
  check('fresh seed is not the shared blank object', fresh.answers !== BLANK_QUESTIONNAIRE);
}

// ── 2. Persisted draft that recorded an emergency ───────────────────────────
{
  const previous = { ...mild, warningSigns: ['Seizure'] };
  const seed = seedAssessment(previous);
  check('carried draft clears warning signs', seed.answers.warningSigns.length === 0, JSON.stringify(seed.answers.warningSigns));
  check('carried draft remembers what was cleared', seed.carriedEmergencySigns.join() === 'Seizure');
  check('carried draft keeps ordinary symptoms', seed.answers.symptoms.join() === 'Sore throat');
  check('carried draft keeps severity', seed.answers.severity === 'Mild');
  check('carried draft keeps duration', seed.answers.duration === 'Today');
  check('carried draft keeps age range', seed.answers.ageRange === '18–64 years');
  check('previous draft was not mutated', previous.warningSigns.join() === 'Seizure');
}

// ── 3. Persisted draft with headache red flags ──────────────────────────────
{
  const previous = { ...mild, symptoms: ['Headache'], headacheWarningSigns: ['Severe or worsening headache'] };
  const seed = seedAssessment(previous);
  check('carried draft clears headache red flags', seed.answers.headacheWarningSigns.length === 0);
  check('carried draft reports headache flags', seed.carriedEmergencySigns.join() === 'Severe or worsening headache');
}

// ── 4. Symptom toggling drops headache flags that no longer apply ───────────
{
  const withHeadache = { ...mild, symptoms: ['Headache'], headacheWarningSigns: ['Headache after a head injury'] };
  const removed = toggleSymptom(withHeadache, 'Headache');
  check('removing headache clears red flags', removed.headacheWarningSigns.length === 0);
  check('removing headache removes the symptom', removed.symptoms.length === 0);
  const kept = toggleSymptom(withHeadache, 'Cough');
  check('other symptoms keep headache red flags', kept.headacheWarningSigns.length === 1);
}

// ── 5. Result routing — ordinary mild cases must be Level A ─────────────────
const mildCases = {
  'mild sore throat': ['Sore throat'],
  'mild headache': ['Headache'],
  'mild cough': ['Cough'],
  'mild tension-type headache': ['Mild tension-type headache'],
  'several mild symptoms': ['Sore throat', 'Cough', 'Fatigue', 'Sneezing'],
  'mild nausea': ['Mild nausea'],
};
for (const [name, symptoms] of Object.entries(mildCases)) {
  const result = run({ ...mild, symptoms });
  check(`${name} is Level A`, result.level === 'A', `got ${result.level}`);
  check(`${name} is not urgent`, result.urgent === false);
  check(`${name} does not withhold preparations`, result.withholdPreparations === false);
  check(`${name} offers kitchen options`, result.suggestions.length > 0, `${result.suggestions.length} suggestions`);
  check(`${name} has no emergency reason`, !result.urgentReason);
}

// ── 6. The reported loop: emergency draft, then a mild submission ───────────
{
  const emergencyDraft = { ...mild, warningSigns: ['Seizure'], symptoms: ['Sore throat'] };
  const seed = seedAssessment(emergencyDraft);
  const result = run({ ...seed.answers, symptoms: ['Cough'] });
  check('re-submitting after an emergency draft is Level A', result.level === 'A', `got ${result.level}`);
  check('re-submitting after an emergency draft is not urgent', result.urgent === false);
}

// ── 7. Genuine emergencies still route to Level C ───────────────────────────
const emergencies = {
  seizure: ['Seizure'],
  'chest pain': ['Chest pain or pressure'],
  'severe breathing difficulty': ['Severe breathing difficulty'],
  'unable to keep fluids down': ['Unable to keep fluids down / severe dehydration'],
};
for (const [name, warningSigns] of Object.entries(emergencies)) {
  const result = run({ ...mild, warningSigns });
  check(`${name} is Level C`, result.level === 'C', `got ${result.level}`);
  check(`${name} is urgent`, result.urgent === true);
  check(`${name} withholds every preparation`, result.suggestions.length === 0);
  check(`${name} gives first-aid steps`, Boolean(result.care.firstAid && result.care.firstAid.steps.length > 0));
  check(`${name} never offers alternatives`, result.alternatives.length === 0);
}
{
  const result = run({ ...mild, warningSigns: ['Seizure'] });
  check('seizure first aid mentions emergency services', /emergency/i.test(result.care.firstAid.steps.join(' ')));
}
{
  const result = run({ ...mild, symptoms: ['Headache'], headacheWarningSigns: ['Headache after a head injury'] });
  check('headache red flag is Level C', result.level === 'C', `got ${result.level}`);
  check('headache red flag withholds preparations', result.suggestions.length === 0);
}

// ── 8. Severe and prolonged symptoms keep evaluation routing ────────────────
{
  const severe = run({ ...mild, severity: 'Severe' });
  check('severe symptom is Level B', severe.level === 'B', `got ${severe.level}`);
  check('severe symptom withholds preparations', severe.withholdPreparations === true);
  check('severe symptom is not emergency routing', severe.urgent === false);
  const prolonged = run({ ...mild, duration: 'More than a week' });
  check('prolonged symptom is Level B', prolonged.level === 'B', `got ${prolonged.level}`);
  check('prolonged symptom withholds preparations', prolonged.withholdPreparations === true);
  const both = run({ ...mild, severity: 'Severe', duration: 'More than a week' });
  check('severe and prolonged is Level B', both.level === 'B');
  const infantFever = run({ ...mild, symptoms: ['Fever'], ageRange: 'Under 3 months', severity: 'Mild' });
  check('fever under 3 months is Level C', infantFever.level === 'C');
}

// ── 9. Allergies and contraindications still apply ──────────────────────────
{
  const result = run({ ...mild, symptoms: ['Sleep difficulty'], allergies: 'milk', conditions: '', medications: '' });
  const usesMilk = result.suggestions.some((suggestion) => suggestion.ingredients.includes('milk'));
  check('milk allergy excludes milk preparations', usesMilk === false);
  check('milk allergy still returns a safe result', result.level === 'A' || result.level === 'B');
}

// ── 10. Persistence shape survives a JSON round trip ────────────────────────
{
  const seed = seedAssessment(JSON.parse(JSON.stringify({ ...mild, warningSigns: ['Seizure'], symptoms: ['Sore throat'] })));
  check('round-tripped draft keeps ordinary answers', seed.answers.symptoms.join() === 'Sore throat');
  check('round-tripped draft drops the emergency sign', seed.answers.warningSigns.length === 0);
  check('round-tripped draft is Level A', run(seed.answers).level === 'A');
}

// ── 11. Restoring an in-progress draft must offer its answers for editing ──

// The app restores an in-progress draft from local storage when a visitor returns
// or refreshes. That draft belongs to a result they are looking at, so opening the
// questionnaire must re-offer those answers. Only a brand-new check (which starts
// by clearing the draft) should begin empty.
//
// The rule lives in how draft restore initialises the editing flag, not in the
// pure state module, so it is asserted against the app source; the rest is
// asserted on the state module's behaviour.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = readFileSync(join(here, '..', 'src', 'context', 'app-context.tsx'), 'utf8');
const questionnaireSource = readFileSync(join(here, '..', 'src', 'app', 'questionnaire.tsx'), 'utf8');

// The restore block: the draft is stored, then editing is enabled. The assertion
// is scoped to that block so it cannot be satisfied by beginEditAnswers later in
// the file (which would let the bug pass).
const restoreIndex = appSource.indexOf("if (parsedDraft && typeof parsedDraft === 'object' && Array.isArray(parsedDraft.symptoms))");
const restoreBlock = restoreIndex >= 0 ? appSource.slice(restoreIndex, restoreIndex + 1400) : '';

check('draft restore is recognised in the source', restoreIndex >= 0);
check('draft restore enables editing so answers are re-offered', /setDraft\(normalizeDraft\(parsedDraft\)\)/.test(restoreBlock) && /setEditing\(true\)/.test(restoreBlock));
check('questionnaire seeds from the draft only while editing', /seedAssessment\(\s*editing\s*\?\s*draft\s*:\s*null\s*\)/.test(questionnaireSource));
check('starting fresh clears the stored draft first', /startFreshCheck[\s\S]{0,300}clearDraft\(/.test(appSource));

{
  const savedDraft = JSON.parse(JSON.stringify(mild));
  const restored = seedAssessment(savedDraft); // editing is true after a restore
  check('restored draft pre-fills its answers', restored.answers.symptoms.join() === 'Sore throat');
  check('restored draft keeps severity and duration', restored.answers.severity === 'Mild' && restored.answers.duration === 'Today');
  check('restored draft carries no emergency sign over', restored.answers.warningSigns.length === 0);
  check('restored draft does not claim old emergency signs as current', restored.carriedEmergencySigns.length === 0);

  const fresh = seedAssessment(null); // a brand-new check
  check('a new check starts blank', fresh.answers.symptoms.length === 0 && fresh.answers.severity === '');
  check('a new check carries nothing', fresh.carriedEmergencySigns.length === 0);
}

// ── Report ─────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`FAILED ${failures.length} check(s):`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`PASSED ${passed} state checks`);
}
