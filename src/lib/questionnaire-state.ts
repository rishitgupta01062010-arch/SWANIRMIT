import type { Questionnaire } from './wellness-engine';

/**
 * Questionnaire state helpers.
 *
 * Safety invariant: an emergency answer belongs to the assessment it was given
 * in. Ordinary answers (symptoms, timing, severity, age, allergies, conditions,
 * pregnancy, medication) may be pre-filled when the user chooses "Change my
 * answers", but `warningSigns` and `headacheWarningSigns` are never carried from
 * an earlier assessment, because a stale tick would make an ordinary mild check
 * return Level C emergency guidance. The safety step is the first step of every
 * check, so genuine warning signs are still selected — and still route to Level C.
 *
 * Kept free of app imports so it can be tested directly in `scripts/`.
 */

/** Symptoms that unlock the headache red-flag step. */
export const HEADACHE_SYMPTOMS = ['Headache', 'Mild tension-type headache'] as const;

export const BLANK_QUESTIONNAIRE: Questionnaire = {
  warningSigns: [],
  headacheWarningSigns: [],
  symptoms: [],
  duration: '',
  severity: '',
  ageRange: '',
  allergies: '',
  conditions: '',
  pregnancy: '',
  medications: '',
};

export type AssessmentSeed = {
  /** Answers this assessment starts from. Never contains an emergency selection. */
  answers: Questionnaire;
  /** Emergency signs recorded in an earlier assessment, shown as a prompt to answer again. */
  carriedEmergencySigns: string[];
};

export function isHeadacheSymptom(symptom: string) {
  return (HEADACHE_SYMPTOMS as readonly string[]).includes(symptom);
}

/**
 * Build the starting answers for a check.
 *
 * `previous` is only passed when the user chose "Change my answers"; a fresh
 * check always starts blank.
 */
export function seedAssessment(previous?: Questionnaire | null): AssessmentSeed {
  if (!previous) {
    return { answers: { ...BLANK_QUESTIONNAIRE }, carriedEmergencySigns: [] };
  }

  const carriedEmergencySigns = [...previous.warningSigns, ...previous.headacheWarningSigns];

  return {
    answers: {
      ...BLANK_QUESTIONNAIRE,
      symptoms: [...previous.symptoms],
      duration: previous.duration,
      severity: previous.severity,
      ageRange: previous.ageRange,
      allergies: previous.allergies,
      conditions: previous.conditions,
      pregnancy: previous.pregnancy,
      medications: previous.medications,
      // Deliberately not carried over: emergency signs must be confirmed for
      // this check.
      warningSigns: [],
      headacheWarningSigns: [],
    },
    carriedEmergencySigns,
  };
}

/** Toggle a symptom, dropping headache red flags once no headache symptom is left. */
export function toggleSymptom(answers: Questionnaire, symptom: string): Questionnaire {
  const symptoms = answers.symptoms.includes(symptom)
    ? answers.symptoms.filter((item) => item !== symptom)
    : [...answers.symptoms, symptom];
  const stillHeadache = symptoms.some(isHeadacheSymptom);
  return {
    ...answers,
    symptoms,
    headacheWarningSigns: stillHeadache ? answers.headacheWarningSigns : [],
  };
}
