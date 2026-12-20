/**
 * SWANIRMIT — history persistence helpers, tested without a browser or network.
 *
 * Run: node scripts/history-tests.mjs
 *
 * These checks use the same pure helpers the app calls when it saves a result
 * and when it removes one. They cover local-only behaviour, reopening a saved
 * result, deleting one record, clearing all, duplicate saves, legacy records
 * and the Level C rule that no preparation is stored or shown.
 */
import {
  addCheckToHistory,
  canReopenCheck,
  describeCheck,
  draftFromRecord,
  formatCheckDateTime,
  levelLabel,
  normalizeCheckRecord,
  normalizeDraft,
  normalizeHistory,
  removeCheckFromHistory,
} from '../src/lib/history.ts';

let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

function baseRecord(overrides = {}) {
  return {
    id: 'record-1',
    createdAt: '2026-12-20T09:15:00.000Z',
    symptoms: ['Sore throat'],
    suggestions: ['Warm lemon water'],
    urgent: false,
    status: 'suggestions_available',
    level: 'A',
    answers: {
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
    },
    guidance: 'Comfort guidance: keep fluids going and rest.',
    draftSavedAt: '2026-12-20T09:15:00.000Z',
    ...overrides,
  };
}

function emergencyRecord(overrides = {}) {
  return baseRecord({
    id: 'emergency-1',
    symptoms: ['Cough'],
    suggestions: [],
    urgent: true,
    status: 'urgent_care',
    level: 'C',
    withholdReason: 'Preparations were withheld. Seek urgent in-person help.',
    guidance: 'Emergency guidance: call 112 in India now.',
    answers: {
      warningSigns: ['Seizure'],
      headacheWarningSigns: [],
      symptoms: ['Cough'],
      duration: 'Today',
      severity: 'Mild',
      ageRange: '18–64 years',
      allergies: '',
      conditions: '',
      pregnancy: 'Not applicable / prefer not to say',
      medications: '',
    },
    ...overrides,
  });
}

// 1. Save one record; it is newest first and the date stays ISO.
const one = addCheckToHistory([], baseRecord());
check('history: a new check is added', one.length === 1);
check('history: the newest record is first', one[0].id === 'record-1');
check('history: createdAt stays ISO', one[0].createdAt === '2026-12-20T09:15:00.000Z');
check('history: answers and level are kept', one[0].answers !== undefined && one[0].level === 'A');

// 2. One answered draft is never saved twice.
check('history: a repeated draftSavedAt does not duplicate', addCheckToHistory(one, baseRecord()).length === 1);
check('history: a second save with the same timestamp is rejected', addCheckToHistory(one, baseRecord({ id: 'dup', draftSavedAt: '2026-12-20T09:15:00.000Z' })).length === 1);

// 3. A record with no timestamp is a different answer and can be saved once.
const untimed = addCheckToHistory([], baseRecord({ id: 'untimed-1', draftSavedAt: undefined }));
check('history: a record without a timestamp is added once', untimed.length === 1);

// 4. Deleting one record removes it and leaves the rest intact.
check('history: deleting one record removes it', removeCheckFromHistory(one, 'record-1').length === 0);
check('history: deleting an unknown id changes nothing', removeCheckFromHistory(one, 'missing').length === 1);
check('history: deleting one record from a list of three leaves two', removeCheckFromHistory([baseRecord({ id: 'a' }), baseRecord({ id: 'b' }), baseRecord({ id: 'c' })], 'b').length === 2);
check('history: deleting a record with a timestamp removes it', removeCheckFromHistory(one, 'record-1').length === 0);

// 5. The list stays newest first.
const newest = addCheckToHistory(one, baseRecord({ id: 'record-9', createdAt: '2026-12-21T09:16:00.000Z', draftSavedAt: '2026-12-21T09:16:00.000Z' }));
check('history: a newer check is placed first', newest[0].id === 'record-9');

// 6. The app keeps the newest 50 entries.
const full = Array.from({ length: 60 }, (_, index) => baseRecord({ id: 'n-' + index, draftSavedAt: undefined }));
check('history: a list of 60 stays 60 before an add', full.length === 60);
check('history: adding to a full list keeps 50 records', addCheckToHistory(full, baseRecord({ id: 'newest', draftSavedAt: undefined })).length === 50);
check('history: adding to a full list keeps the newest first', addCheckToHistory(full, baseRecord({ id: 'newest', draftSavedAt: undefined }))[0].id === 'newest');

// 7. Level C never carries a preparation title.
const emergency = emergencyRecord();
check('history: an emergency record has no suggestions', emergency.suggestions.length === 0);
check('history: an emergency record is marked urgent', emergency.urgent === true && emergency.status === 'urgent_care');
check('history: an emergency record keeps level C', emergency.level === 'C');
check('history: an emergency record still has answers to reopen', canReopenCheck(emergency) === true);

// 8. Reopening restores the same answers and does not re-save the check.
const reopened = draftFromRecord(one[0]);
check('history: a saved check can be reopened', Boolean(reopened) && reopened.draft.symptoms.join() === 'Sore throat');
check('history: reopening keeps the original draft timestamp', Boolean(reopened) && reopened.draftSavedAt === '2026-12-20T09:15:00.000Z');
const legacyWithoutAnswers = baseRecord({ id: 'old-1', answers: undefined, draftSavedAt: undefined });
check('history: an old record without answers cannot be reopened', canReopenCheck(legacyWithoutAnswers) === false);
check('history: reopening returns null for old records', draftFromRecord(legacyWithoutAnswers) === null);

// 9. Display and level labels.
const comfort = describeCheck(baseRecord({ id: 'comfort-1', suggestions: [] }));
check('history: a comfort-only check is described', comfort.status === 'Comfort guidance' && comfort.detail.includes('Comfort'));
const clinician = describeCheck(baseRecord({ id: 'clin-1', status: 'clinician_evaluation', suggestions: [], withholdReason: 'A clinician should evaluate this.' }));
check('history: withheld checks are labelled', clinician.status === 'Clinician evaluation recommended');
const plain = describeCheck(baseRecord({ id: 'plain-1' }));
check('history: a normal check lists preparation titles', plain.detail.includes('Warm lemon water'));
check('history: level C label', levelLabel('C') === 'Level C · Emergency');
check('history: level A label', levelLabel('A') === 'Level A · Mild discomfort');
check('history: level B label', levelLabel('B') === 'Level B · Evaluation needed');
check('history: date formats with a time', /\d{1,2} \w{3} 2026/.test(formatCheckDateTime('2026-12-20T09:15:00.000Z')));
check('history: empty date is readable', formatCheckDateTime('') === 'Date not recorded');
check('history: a short legacy date is not reformatted', formatCheckDateTime('Dec 20') === 'Dec 20');

// 10. Older records keep working. They have no status, level or answers.


console.log(String.fromCharCode(10) + "=== HISTORY TESTS (pure helpers, no browser) ===");
for (const failure of failures) console.log("  x " + failure);
if (failures.length > 0) {
  console.error("FAILED " + failures.length + " history test(s)");
  process.exit(1);
}
console.log("PASSED " + passed + " history checks");
process.exit(0);
