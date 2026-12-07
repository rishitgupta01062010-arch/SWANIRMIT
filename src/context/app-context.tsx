import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { DEFAULT_INVENTORY } from '@/lib/kitchen';
import { AgeRange, Questionnaire } from '@/lib/wellness-engine';

type DemoProfile = { name: string; email: string };

export type CheckStatus = 'suggestions_available' | 'comfort_guidance' | 'urgent_care' | 'clinician_evaluation' | 'no_exact_match';

export type CheckRecord = {
  id: string;
  createdAt: string;
  symptoms: string[];
  suggestions: string[];
  /** Kept so records saved before status existed still load. */
  urgent: boolean;
  status: CheckStatus;
  withholdReason?: string;
  /** Identifies the answered draft, so one check is never saved twice. */
  draftSavedAt?: string;
};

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

/** Older records have no status. Infer one without rewriting storage. */
export function normalizeCheckRecord(raw: unknown): CheckRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Partial<CheckRecord> & { outcome?: unknown };
  if (typeof record.id !== 'string') return null;
  const suggestions = stringList(record.suggestions);
  const urgent = record.urgent === true;
  const withholdReason = typeof record.withholdReason === 'string' && record.withholdReason.trim() ? record.withholdReason : undefined;
  const legacy = typeof record.outcome === 'string' ? LEGACY_OUTCOMES[record.outcome] : undefined;
  const status: CheckStatus = isCheckStatus(record.status)
    ? record.status
    : legacy || (urgent ? 'urgent_care' : withholdReason ? 'clinician_evaluation' : suggestions.length > 0 ? 'suggestions_available' : 'no_exact_match');
  return {
    id: record.id,
    createdAt: typeof record.createdAt === 'string' ? record.createdAt : '',
    symptoms: stringList(record.symptoms),
    suggestions,
    urgent: status === 'urgent_care',
    status,
    ...(withholdReason ? { withholdReason } : {}),
    ...(typeof record.draftSavedAt === 'string' ? { draftSavedAt: record.draftSavedAt } : {}),
  };
}

/**
 * Fill in fields that a draft saved by an older build may be missing, so stale
 * local data can never crash or silently alter the safety engine input.
 */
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
    ageRange: (typeof value.ageRange === 'string' ? value.ageRange : '') as AgeRange | '',
    allergies: typeof value.allergies === 'string' ? value.allergies : '',
    conditions: typeof value.conditions === 'string' ? value.conditions : '',
    pregnancy: pregnancy === 'Yes' || pregnancy === 'No' || pregnancy === 'Not applicable / prefer not to say' ? pregnancy : '',
    medications: typeof value.medications === 'string' ? value.medications : '',
  };
}

export function describeCheck(record: CheckRecord) {
  const symptoms = record.symptoms.filter(Boolean).join(' · ');
  if (record.status === 'urgent_care') {
    return { status: 'Urgent medical attention', detail: record.withholdReason || 'Home suggestions were withheld. Seek urgent in-person help.', mark: '!', tone: 'urgent' as const };
  }
  if (record.status === 'clinician_evaluation') {
    return { status: 'Clinician evaluation recommended', detail: record.withholdReason || 'Kitchen preparations were withheld. Please arrange a professional evaluation.', mark: '!', tone: 'clinician' as const };
  }
  if (record.status === 'no_exact_match' || record.status === 'comfort_guidance') {
    return { status: 'Comfort guidance', detail: symptoms ? `${symptoms}. Comfort and care guidance was given instead of a preparation.` : 'Comfort and care guidance was given instead of a preparation.', mark: '•', tone: 'empty' as const };
  }
  return { status: symptoms || 'Wellness suggestions', detail: record.suggestions.length ? `Suggestions available · ${record.suggestions.join(' · ')}` : 'Wellness suggestions available', mark: '✓', tone: 'ready' as const };
}

type AppContextValue = {
  ready: boolean;
  profile: DemoProfile | null;
  inventory: string[];
  history: CheckRecord[];
  draft: Questionnaire | null;
  /** When the current draft was recorded, so an old restored result is identifiable. */
  draftSavedAt: string | null;
  /** True while the user is editing the answers behind an existing result. */
  editing: boolean;
  beginEditAnswers: () => void;
  /** Called by every entry point that starts a brand-new check. */
  startFreshCheck: () => void;
  signIn: (profile: DemoProfile) => Promise<void>;
  signOut: () => Promise<void>;
  toggleIngredient: (ingredient: string) => Promise<void>;
  addIngredient: (ingredient: string) => Promise<void>;
  setDraft: (draft: Questionnaire) => void;
  clearDraft: () => Promise<void>;
  clearHistory: () => Promise<void>;
  saveCheck: (record: Omit<CheckRecord, 'id' | 'createdAt'>) => Promise<void>;
};

const PROFILE_KEY = '@kitchencare/profile';
const INVENTORY_KEY = '@kitchencare/inventory';
const HISTORY_KEY = '@kitchencare/history';
const DRAFT_KEY = '@kitchencare/draft';
const DRAFT_SAVED_KEY = '@kitchencare/draft-saved-at';
const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [inventory, setInventory] = useState(DEFAULT_INVENTORY);
  const [history, setHistory] = useState<CheckRecord[]>([]);
  const [draft, setDraft] = useState<Questionnaire | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const entries = await AsyncStorage.multiGet([PROFILE_KEY, INVENTORY_KEY, HISTORY_KEY, DRAFT_KEY, DRAFT_SAVED_KEY]);
        const stored = Object.fromEntries(entries);
        if (stored[PROFILE_KEY]) setProfile(JSON.parse(stored[PROFILE_KEY]));
        if (stored[INVENTORY_KEY]) setInventory(JSON.parse(stored[INVENTORY_KEY]));
        if (stored[DRAFT_KEY]) {
          const parsedDraft = JSON.parse(stored[DRAFT_KEY]);
          if (parsedDraft && typeof parsedDraft === 'object' && Array.isArray(parsedDraft.symptoms)) {
            setDraft(normalizeDraft(parsedDraft));
            // A restored draft belongs to a result the user is viewing, so
            // opening the questionnaire must re-offer those answers. Without this
            // the restored `editing` flag would stay false and the next open would
            // start blank, silently discarding the answers that produced the result.
            setEditing(true);
          }
          if (stored[DRAFT_SAVED_KEY]) setDraftSavedAt(stored[DRAFT_SAVED_KEY]);
        }
        if (stored[HISTORY_KEY]) {
          const parsed = JSON.parse(stored[HISTORY_KEY]);
          if (Array.isArray(parsed)) setHistory(parsed.map(normalizeCheckRecord).filter((item): item is CheckRecord => item !== null));
        }
      } catch {
        // The prototype stays usable if local storage cannot be read.
      } finally {
        setReady(true);
      }
    };
    void load();
  }, []);

  const signIn = useCallback(async (nextProfile: DemoProfile) => {
    setProfile(nextProfile);
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
  }, []);
  const signOut = useCallback(async () => {
    setProfile(null);
    await AsyncStorage.removeItem(PROFILE_KEY);
  }, []);
  const persistInventory = useCallback(async (next: string[]) => {
    setInventory(next);
    await AsyncStorage.setItem(INVENTORY_KEY, JSON.stringify(next));
  }, []);
  const toggleIngredient = useCallback(async (ingredient: string) => {
    const normalized = ingredient.trim().toLowerCase();
    const next = inventory.includes(normalized) ? inventory.filter((item) => item !== normalized) : [...inventory, normalized];
    await persistInventory(next);
  }, [inventory, persistInventory]);
  const addIngredient = useCallback(async (ingredient: string) => {
    const normalized = ingredient.trim().toLowerCase();
    if (!normalized || inventory.includes(normalized)) return;
    await persistInventory([...inventory, normalized]);
  }, [inventory, persistInventory]);
  const saveCheck = useCallback(async (record: Omit<CheckRecord, 'id' | 'createdAt'>) => {
    // Re-opening or reloading /results must not record the same answered draft
    // again as a fresh assessment.
    if (record.draftSavedAt && history.some((item) => item.draftSavedAt === record.draftSavedAt)) return;
    const nextRecord: CheckRecord = {
      ...record,
      id: String(Date.now()),
      createdAt: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date()),
    };
    const next = [nextRecord, ...history].slice(0, 12);
    setHistory(next);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }, [history]);

  /** Keep the in-progress check across a browser refresh so a result is not lost. */
  const commitDraft = useCallback((next: Questionnaire | null) => {
    setDraft(next);
    setDraftSavedAt(next ? new Date().toISOString() : null);
    if (next) {
      void AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      void AsyncStorage.setItem(DRAFT_SAVED_KEY, new Date().toISOString());
    } else {
      void AsyncStorage.removeItem(DRAFT_KEY);
      void AsyncStorage.removeItem(DRAFT_SAVED_KEY);
    }
  }, []);
  const clearDraft = useCallback(async () => {
    setDraft(null);
    setDraftSavedAt(null);
    await AsyncStorage.removeItem(DRAFT_KEY);
    await AsyncStorage.removeItem(DRAFT_SAVED_KEY);
  }, []);
  const clearHistory = useCallback(async () => {
    setHistory([]);
    await AsyncStorage.removeItem(HISTORY_KEY);
  }, []);

  const beginEditAnswers = useCallback(() => setEditing(true), []);
  /**
   * A brand-new check resets the editing flag and discards the previous draft, so
   * an old assessment can never be re-shown by /results or pre-filled into the
   * questionnaire after the user has started again.
   */
  const startFreshCheck = useCallback(() => {
    setEditing(false);
    void clearDraft();
  }, [clearDraft]);

  const value = useMemo(
    () => ({ ready, profile, inventory, history, draft, draftSavedAt, editing, beginEditAnswers, startFreshCheck, signIn, signOut, toggleIngredient, addIngredient, setDraft: commitDraft, clearDraft, clearHistory, saveCheck }),
    [ready, profile, inventory, history, draft, draftSavedAt, editing, beginEditAnswers, startFreshCheck, signIn, signOut, toggleIngredient, addIngredient, commitDraft, clearDraft, clearHistory, saveCheck],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
