import type { Questionnaire } from './wellness-engine';

/**
 * Local check history helpers.
 *
 * History lives only in this browser or device (AsyncStorage / localStorage).
 * Nothing here sends data anywhere, and every record is scoped to one browser.
 * Kept free of React and storage imports so it can be tested directly in scripts/.
 */

export type CheckStatus = 'suggestions_available' | 'comfort_guidance' | 'urgent_care' | 'clinician_evaluation' | 'no_exact_match';
export type CareLevel = 'A' | 'B' | 'C';

export type CheckRecord = {
  id: string;
  /** ISO date-time for new records. Older records may hold a short date label. */
  createdAt: string;
  symptoms: string[];
  suggestions: string[];
  /** Kept so records saved before status existed still load. */
  urgent: boolean;
  status: CheckStatus;
  withholdReason?: string;
  /** Identifies the answered draft, so one check is never saved twice. */
  draftSavedAt?: string;
  /** Full answers, so the result can be reopened offline. */
  answers?: Questionnaire;
  /** Care level at the time of the check (A, B or C). */
  level?: CareLevel;
  /** Short guidance text saved with the check. */
  guidance?: string;
};

export const HISTORY_LIMIT = 50;

const CHECK_STATUSES: CheckStatus[] = ['suggestions_available', 'comfort_guidance', 'urgent_care', 'clinician_evaluation', 'no_exact_match'];
const LEGACY_OUTCOMES: Record<string, CheckStatus> = {
  suggestions: 'suggestions_available',
  urgent: 'urgent_care',
  clinician: 'clinician_evaluation',
  no_match: 'no_exact_match',
};

function isCheckStatus(value: unknown): value is CheckStatus {
  return typeof value === 'string' && CHECK_STATUSES.includes(value as CheckStatus);
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function normalizeDraft(raw: unknown): Questionnaire {
  const value = (raw ?? {}) as Record<string, unknown>;
  const severity = value.severity;
  const pregnancy = value.pregnancy;
  return {
    warningSigns: stringList(value.warningSigns),
    headacheWarningSigns: stringList(value.headacheWarningSigns),
    symptoms: stringList(value.symptoms),
    duration: typeof value.duration === 'string' ? value.duration : '',
    severity: severity === 'Mild' || severity === 'Moderate' || severity === 'Severe' ? severity : '',
    ageRange: (typeof value.ageRange === 'string' ? value.ageRange : '') as Questionnaire['ageRange'],
    allergies: typeof value.allergies === 'string' ? value.allergies : '',
    conditions: typeof value.conditions === 'string' ? value.conditions : '',
    pregnancy: pregnancy === 'Yes' || pregnancy === 'No' || pregnancy === 'Not applicable / prefer not to say' ? pregnancy : '',
    medications: typeof value.medications === 'string' ? value.medications : '',
  };
}

function levelForStatus(status: CheckStatus): CareLevel {
  if (status === 'urgent_care') return 'C';
  if (status === 'clinician_evaluation') return 'B';
  return 'A';
}

/** Older records have no status. Infer one without rewriting storage. */
export function normalizeCheckRecord(raw: unknown): CheckRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Partial<CheckRecord> & { outcome?: unknown };
  if (typeof record.id !== 'string') return null;
  const suggestions = stringList(record.suggestions);
  const urgent = record.urgent === true;
  const withholdReason = typeof record.withholdReason === 'string' && record.withholdReason.trim() ? record.withholdReason : undefined;
  const guidance = typeof record.guidance === 'string' && record.guidance.trim() ? record.guidance : undefined;
  const legacy = typeof record.outcome === 'string' ? LEGACY_OUTCOMES[record.outcome] : undefined;
  const status: CheckStatus = isCheckStatus(record.status)
    ? record.status
    : legacy || (urgent ? 'urgent_care' : withholdReason ? 'clinician_evaluation' : suggestions.length > 0 ? 'suggestions_available' : 'comfort_guidance');
  const level: CareLevel = record.level === 'A' || record.level === 'B' || record.level === 'C' ? record.level : levelForStatus(status);
  const answers = record.answers && typeof record.answers === 'object' ? normalizeDraft(record.answers) : undefined;
  return {
    id: record.id,
    createdAt: typeof record.createdAt === 'string' ? record.createdAt : '',
    symptoms: stringList(record.symptoms),
    suggestions,
    urgent: status === 'urgent_care',
    status,
    level,
    ...(withholdReason ? { withholdReason } : {}),
    ...(guidance ? { guidance } : {}),
    ...(typeof record.draftSavedAt === 'string' ? { draftSavedAt: record.draftSavedAt } : {}),
    ...(answers ? { answers } : {}),
  };
}

export function normalizeHistory(parsed: unknown): CheckRecord[] {
  if (!Array.isArray(parsed)) return [];
  return parsed.map(normalizeCheckRecord).filter((item): item is CheckRecord => item !== null);
}

export function describeCheck(record: CheckRecord) {
  const symptoms = record.symptoms.filter(Boolean).join(' · ');
  if (record.status === 'urgent_care') {
    return {
      status: 'Urgent medical attention',
      detail: record.withholdReason || record.guidance || 'Home suggestions were withheld. Seek urgent in-person help.',
      mark: '!',
      tone: 'urgent' as const,
    };
  }
  if (record.status === 'clinician_evaluation') {
    return {
      status: 'Clinician evaluation recommended',
      detail: record.withholdReason || record.guidance || 'Kitchen preparations were withheld. Please arrange a professional evaluation.',
      mark: '!',
      tone: 'clinician' as const,
    };
  }
  if (record.status === 'no_exact_match' || record.status === 'comfort_guidance' || record.suggestions.length === 0) {
    return {
      status: 'Comfort guidance',
      detail: symptoms ? `${symptoms}. Comfort and care guidance was given instead of a preparation.` : 'Comfort and care guidance was given instead of a preparation.',
      mark: '•',
      tone: 'empty' as const,
    };
  }
  return {
    status: symptoms || 'Wellness suggestions',
    detail: record.suggestions.length ? `Suggestions available · ${record.suggestions.join(' · ')}` : 'Wellness suggestions available',
    mark: '✓',
    tone: 'ready' as const,
  };
}

/** Readable date and time. Legacy short labels are shown unchanged. */
export function formatCheckDateTime(value: string) {
  if (!value) return 'Date not recorded';
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/** Newest first. One answered draft is saved once. */
export function addCheckToHistory(history: CheckRecord[], record: CheckRecord) {
  if (record.draftSavedAt && history.some((item) => item.draftSavedAt === record.draftSavedAt)) return history;
  return [record, ...history.filter((item) => item.id !== record.id)].slice(0, HISTORY_LIMIT);
}

export function removeCheckFromHistory(history: CheckRecord[], id: string) {
  return history.filter((item) => item.id !== id);
}

export function canReopenCheck(record: CheckRecord) {
  return Boolean(record.answers && record.answers.symptoms.length > 0);
}

export function draftFromRecord(record: CheckRecord) {
  if (!record.answers || record.answers.symptoms.length === 0) return null;
  return { draft: record.answers, draftSavedAt: record.draftSavedAt ?? record.createdAt };
}

/** Stable, privacy-safe label for the care level shown in History. */
export function levelLabel(level: CareLevel | undefined) {
  if (level === 'C') return 'Level C · Emergency';
  if (level === 'B') return 'Level B · Evaluation needed';
  return 'Level A · Mild discomfort';
}
