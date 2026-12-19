import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { api, type ApiFailure, type ApiResult, type ApiUser, type ExportData, type ServerHistoryRecord } from '@/lib/api';
import { DEFAULT_INVENTORY } from '@/lib/kitchen';
import { AgeRange, Questionnaire } from '@/lib/wellness-engine';

type DemoProfile = { name: string; email: string };

export type { ApiUser, ExportData };

export type AuthResult = { ok: boolean; message?: string; error?: string; kind?: ApiFailure['kind'] };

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

function formatCheckDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function checkFromServer(record: ServerHistoryRecord): CheckRecord {
  const status = isCheckStatus(record.status) ? record.status : 'no_exact_match';
  return {
    id: record.id,
    createdAt: formatCheckDate(record.createdAt),
    symptoms: stringList(record.symptoms),
    suggestions: stringList(record.suggestions),
    urgent: status === 'urgent_care',
    status,
    ...(record.withholdReason ? { withholdReason: record.withholdReason } : {}),
    ...(record.draftSavedAt ? { draftSavedAt: record.draftSavedAt } : {}),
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
  /** Signed-in SWANIRMIT account, or null for device-only use. */
  account: ApiUser | null;
  /** True when the account server answered; false when this host has no API. */
  accountServerAvailable: boolean | null;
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
  registerAccount: (input: { email: string; password: string; displayName: string; consent: boolean }) => Promise<AuthResult>;
  verifyAccountEmail: (token: string) => Promise<AuthResult>;
  resendVerificationEmail: (email: string) => Promise<AuthResult>;
  loginAccount: (email: string, password: string) => Promise<AuthResult>;
  logoutAccount: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  confirmPasswordReset: (token: string, password: string) => Promise<AuthResult>;
  updateDisplayName: (displayName: string) => Promise<AuthResult>;
  deleteAccount: (password: string) => Promise<AuthResult>;
  exportAccountData: () => Promise<{ ok: true; data: ExportData } | { ok: false; message: string }>;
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
  const [account, setAccount] = useState<ApiUser | null>(null);
  const [accountServerAvailable, setAccountServerAvailable] = useState<boolean | null>(null);
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [inventory, setInventory] = useState(DEFAULT_INVENTORY);
  const [history, setHistory] = useState<CheckRecord[]>([]);
  const [draft, setDraft] = useState<Questionnaire | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const accountRef = useRef<ApiUser | null>(null);
  useEffect(() => {
    accountRef.current = account;
  }, [account]);

  /** Wipe local copies of personal data (used on logout, expiry and deletion). */
  const clearLocalPersonalData = useCallback(async () => {
    accountRef.current = null;
    setAccount(null);
    setProfile(null);
    setHistory([]);
    setInventory(DEFAULT_INVENTORY);
    setDraft(null);
    setDraftSavedAt(null);
    setEditing(false);
    await AsyncStorage.multiRemove([PROFILE_KEY, HISTORY_KEY, INVENTORY_KEY, DRAFT_KEY, DRAFT_SAVED_KEY]);
  }, []);

  const applyAccount = useCallback((user: ApiUser, nextInventory: string[], nextHistory: ServerHistoryRecord[]) => {
    setAccount({ ...user, displayName: user.displayName || '' });
    setProfile({ name: user.displayName || user.email.split('@')[0], email: user.email });
    setInventory(nextInventory);
    setHistory(nextHistory.map(checkFromServer));
  }, []);

  /**
   * A 401 from an account-only call means the session expired or was signed out
   * on the server. Clear the signed-in state and local copies so the person is
   * not left looking at stale account data.
   */
  const handleSignedOut = useCallback(async (result: ApiResult<unknown>) => {
    if (result.ok) return false;
    if (result.kind === 'unauthenticated') {
      setAccountServerAvailable(true);
      await clearLocalPersonalData();
      return true;
    }
    if (result.kind === 'unavailable') setAccountServerAvailable(false);
    return false;
  }, [clearLocalPersonalData]);

  /** Load the signed-in account from the HttpOnly session cookie, if any. */
  const refreshAccount = useCallback(async () => {
    const result = await api.getMe();
    if (result.ok) {
      setAccountServerAvailable(true);
      applyAccount(result.data.user, result.data.inventory, result.data.history);
      return true;
    }
    if (result.kind === 'unauthenticated') {
      setAccountServerAvailable(true);
      if (accountRef.current) await clearLocalPersonalData();
      return false;
    }
    if (result.kind === 'unavailable') setAccountServerAvailable(false);
    return false;
  }, [applyAccount, clearLocalPersonalData]);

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
        // Check for a real account session after local data is loaded, so the
        // result screen never saves an account check as a device-only record.
        await refreshAccount();
        setReady(true);
      }
    };
    void load();
  }, [refreshAccount]);

  const signIn = useCallback(async (nextProfile: DemoProfile) => {
    setProfile(nextProfile);
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
  }, []);

  const signOut = useCallback(async () => {
    if (account) {
      await api.logout();
      await clearLocalPersonalData();
      return;
    }
    setProfile(null);
    await AsyncStorage.removeItem(PROFILE_KEY);
  }, [account, clearLocalPersonalData]);

  const registerAccount = useCallback(async (input: { email: string; password: string; displayName: string; consent: boolean }): Promise<AuthResult> => {
    const result = await api.register({ ...input, inventory });
    if (result.ok) {
      setAccountServerAvailable(true);
      return { ok: true, message: result.data.message ?? 'Check your email for the verification link.' };
    }
    if (result.kind === 'unavailable') setAccountServerAvailable(false);
    return { ok: false, message: result.message, error: result.error, kind: result.kind };
  }, [inventory]);

  const verifyAccountEmail = useCallback(async (token: string): Promise<AuthResult> => {
    const result = await api.verifyEmail(token);
    if (result.ok) return { ok: true, message: result.data.message ?? 'Your email is verified.' };
    return { ok: false, message: result.message, error: result.error, kind: result.kind };
  }, []);

  const resendVerificationEmail = useCallback(async (email: string): Promise<AuthResult> => {
    const result = await api.resendVerification(email);
    if (result.ok) return { ok: true, message: result.data.message ?? 'Check your email.' };
    return { ok: false, message: result.message, error: result.error, kind: result.kind };
  }, []);

  const loginAccount = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const result = await api.login(email, password);
    if (result.ok) {
      setAccountServerAvailable(true);
      applyAccount(result.data.user, result.data.inventory, result.data.history);
      return { ok: true };
    }
    if (result.kind === 'unavailable') setAccountServerAvailable(false);
    return { ok: false, message: result.message, error: result.error, kind: result.kind };
  }, [applyAccount]);

  const logoutAccount = useCallback(async () => {
    await api.logout();
    await clearLocalPersonalData();
  }, [clearLocalPersonalData]);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    const result = await api.forgotPassword(email);
    if (result.ok) return { ok: true, message: result.data.message ?? 'If that email has an account, a reset link is on its way.' };
    if (result.kind === 'unavailable') setAccountServerAvailable(false);
    return { ok: false, message: result.message, error: result.error, kind: result.kind };
  }, []);

  const confirmPasswordReset = useCallback(async (token: string, password: string): Promise<AuthResult> => {
    const result = await api.resetPassword(token, password);
    if (result.ok) return { ok: true, message: result.data.message ?? 'Your password was changed. Log in with your new password.' };
    return { ok: false, message: result.message, error: result.error, kind: result.kind };
  }, []);

  const updateDisplayName = useCallback(async (displayName: string): Promise<AuthResult> => {
    const result = await api.updateProfile(displayName);
    if (!result.ok) {
      await handleSignedOut(result);
      return { ok: false, message: result.message, error: result.error, kind: result.kind };
    }
    setAccount((current) => (current ? { ...current, displayName: result.data.displayName } : current));
    setProfile((current) => (current ? { ...current, name: result.data.displayName || current.email.split('@')[0] } : current));
    return { ok: true, message: 'Display name updated.' };
  }, [handleSignedOut]);

  const deleteAccount = useCallback(async (password: string): Promise<AuthResult> => {
    const result = await api.deleteAccount(password);
    if (!result.ok) {
      await handleSignedOut(result);
      return { ok: false, message: result.message, error: result.error, kind: result.kind };
    }
    await clearLocalPersonalData();
    return { ok: true, message: 'Your account and all saved data were deleted.' };
  }, [clearLocalPersonalData, handleSignedOut]);

  const exportAccountData = useCallback(async (): Promise<{ ok: true; data: ExportData } | { ok: false; message: string }> => {
    const result = await api.exportData();
    if (result.ok) return { ok: true, data: result.data };
    await handleSignedOut(result);
    return { ok: false, message: result.message };
  }, [handleSignedOut]);

  const persistInventory = useCallback(async (next: string[]) => {
    setInventory(next);
    if (account) {
      const result = await api.putInventory(next);
      if (!result.ok) await handleSignedOut(result);
      return;
    }
    await AsyncStorage.setItem(INVENTORY_KEY, JSON.stringify(next));
  }, [account, handleSignedOut]);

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
    if (account) {
      const result = await api.addHistory(record);
      if (result.ok) {
        const saved = checkFromServer(result.data.record);
        setHistory((current) => [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 50));
        return;
      }
      // An expired session clears the account state, then the check is kept as
      // a device-only record so the person does not lose this result.
      await handleSignedOut(result);
    }
    const nextRecord: CheckRecord = {
      ...record,
      id: String(Date.now()),
      createdAt: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date()),
    };
    setHistory((current) => {
      const next = account ? [nextRecord, ...current].slice(0, 50) : [nextRecord, ...current].slice(0, 12);
      if (!account) void AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, [account, history, handleSignedOut]);

  /** Keep the in-progress check across a browser refresh so a result is not lost. */
  const commitDraft = useCallback((next: Questionnaire | null) => {
    // One timestamp is used in memory and in storage. Two separate Date calls
    // could differ by a millisecond, and a refresh would then save the same
    // answered draft a second time as a new history record.
    const stamp = next ? new Date().toISOString() : null;
    setDraft(next);
    setDraftSavedAt(stamp);
    if (next && stamp) {
      void AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      void AsyncStorage.setItem(DRAFT_SAVED_KEY, stamp);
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
    if (account) {
      const result = await api.clearHistory();
      if (!result.ok) await handleSignedOut(result);
    }
    setHistory([]);
    if (!account) await AsyncStorage.removeItem(HISTORY_KEY);
  }, [account, handleSignedOut]);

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
    () => ({
      ready,
      account,
      accountServerAvailable,
      profile,
      inventory,
      history,
      draft,
      draftSavedAt,
      editing,
      beginEditAnswers,
      startFreshCheck,
      signIn,
      signOut,
      registerAccount,
      verifyAccountEmail,
      resendVerificationEmail,
      loginAccount,
      logoutAccount,
      requestPasswordReset,
      confirmPasswordReset,
      updateDisplayName,
      deleteAccount,
      exportAccountData,
      toggleIngredient,
      addIngredient,
      setDraft: commitDraft,
      clearDraft,
      clearHistory,
      saveCheck,
    }),
    [
      ready, account, accountServerAvailable, profile, inventory, history, draft, draftSavedAt, editing,
      beginEditAnswers, startFreshCheck, signIn, signOut, registerAccount, verifyAccountEmail, resendVerificationEmail,
      loginAccount, logoutAccount, requestPasswordReset, confirmPasswordReset, updateDisplayName, deleteAccount,
      exportAccountData, toggleIngredient, addIngredient, commitDraft, clearDraft, clearHistory, saveCheck,
    ],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
