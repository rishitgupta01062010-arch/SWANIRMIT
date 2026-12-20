import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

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
  type CareLevel,
  type CheckRecord,
  type CheckStatus,
} from '@/lib/history';
import { DEFAULT_INVENTORY, KITCHEN_INGREDIENTS } from '@/lib/kitchen';
import { Questionnaire } from '@/lib/wellness-engine';

export type { CheckRecord, CheckStatus, CareLevel };
export { canReopenCheck, describeCheck, formatCheckDateTime, levelLabel, normalizeCheckRecord, normalizeDraft };

type AppContextValue = {
  ready: boolean;
  inventory: string[];
  history: CheckRecord[];
  /** Preparation ids saved as favourites on this device. */
  favourites: string[];
  draft: Questionnaire | null;
  /** When the current draft was recorded, so an old restored result is identifiable. */
  draftSavedAt: string | null;
  /** True while the user is editing the answers behind an existing result. */
  editing: boolean;
  beginEditAnswers: () => void;
  /** Called by every entry point that starts a brand-new check. */
  startFreshCheck: () => void;
  toggleIngredient: (ingredient: string) => Promise<void>;
  addIngredient: (ingredient: string) => Promise<void>;
  toggleFavourite: (recipeId: string) => Promise<void>;
  setDraft: (draft: Questionnaire) => void;
  clearDraft: () => Promise<void>;
  clearHistory: () => Promise<void>;
  deleteHistoryRecord: (id: string) => Promise<void>;
  /** Re-open a saved result with its original answers. Returns false if unavailable. */
  /** Re-open a saved result with its original answers. Returns false if unavailable. */
  reopenCheck: (record: CheckRecord) => boolean;
  saveCheck: (record: Omit<CheckRecord, 'id' | 'createdAt'>) => Promise<void>;
  /** Shared-device control: removes saved checks, the unfinished draft and favourites. */
  clearLocalData: () => Promise<void>;
};

const INVENTORY_KEY = '@kitchencare/inventory';
const HISTORY_KEY = '@kitchencare/history';
const DRAFT_KEY = '@kitchencare/draft';
const DRAFT_SAVED_KEY = '@kitchencare/draft-saved-at';
const FAVOURITES_KEY = '@kitchencare/favourites';
const LEGACY_PROFILE_KEY = '@kitchencare/profile';
const AppContext = createContext<AppContextValue | undefined>(undefined);

function cleanInventoryList(value: unknown) {
  if (!Array.isArray(value)) return DEFAULT_INVENTORY;
  const cleaned = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim().toLowerCase());
  return Array.from(new Set(cleaned));
}

function cleanFavourites(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((item): item is string => typeof item === 'string')));
}

function newRecordId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [inventory, setInventory] = useState(DEFAULT_INVENTORY);
  const [history, setHistory] = useState<CheckRecord[]>([]);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [draft, setDraft] = useState<Questionnaire | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const entries = await AsyncStorage.multiGet([INVENTORY_KEY, HISTORY_KEY, DRAFT_KEY, DRAFT_SAVED_KEY, FAVOURITES_KEY]);
        const stored = Object.fromEntries(entries);
        if (stored[INVENTORY_KEY]) setInventory(cleanInventoryList(JSON.parse(stored[INVENTORY_KEY])));
        if (stored[FAVOURITES_KEY]) setFavourites(cleanFavourites(JSON.parse(stored[FAVOURITES_KEY])));
        if (stored[DRAFT_KEY]) {
          const parsedDraft = JSON.parse(stored[DRAFT_KEY]);
          if (parsedDraft && typeof parsedDraft === 'object' && Array.isArray(parsedDraft.symptoms)) {
            setDraft(normalizeDraft(parsedDraft));
            // A restored draft belongs to a result the user is viewing, so
            // opening the questionnaire must re-offer those answers. Without this
            // the restored `editing` flag would stay false and the next open would
            // start blank, silently discarding the answers that produced the result.
            setEditing(true);
            if (stored[DRAFT_SAVED_KEY]) setDraftSavedAt(stored[DRAFT_SAVED_KEY]);
          }
        }
        if (stored[HISTORY_KEY]) {
          setHistory(normalizeHistory(JSON.parse(stored[HISTORY_KEY])));
        }
      } catch {
        // The app stays usable if local storage cannot be read.
      } finally {
        setReady(true);
      }
    };
    void load();
  }, []);

  const persistInventory = useCallback(async (next: string[]) => {
    setInventory(next);
    await AsyncStorage.setItem(INVENTORY_KEY, JSON.stringify(next));
  }, []);

  const toggleIngredient = useCallback(async (ingredient: string) => {
    const normalized = ingredient.trim().toLowerCase();
    if (!normalized) return;
    const next = inventory.includes(normalized) ? inventory.filter((item) => item !== normalized) : [...inventory, normalized];
    await persistInventory(next);
  }, [inventory, persistInventory]);

  const addIngredient = useCallback(async (ingredient: string) => {
    const normalized = ingredient.trim().toLowerCase();
    if (!normalized || inventory.includes(normalized)) return;
    await persistInventory([...inventory, normalized]);
  }, [inventory, persistInventory]);

  const toggleFavourite = useCallback(async (recipeId: string) => {
    const next = favourites.includes(recipeId) ? favourites.filter((item) => item !== recipeId) : [...favourites, recipeId];
    setFavourites(next);
    await AsyncStorage.setItem(FAVOURITES_KEY, JSON.stringify(next));
  }, [favourites]);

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
    setEditing(false);
    await AsyncStorage.multiRemove([DRAFT_KEY, DRAFT_SAVED_KEY]);
  }, []);

  const saveCheck = useCallback(async (record: Omit<CheckRecord, 'id' | 'createdAt'>) => {
    // Re-opening or reloading /results must not record the same answered draft
    // again as a fresh assessment.
    const nextRecord: CheckRecord = {
      ...record,
      id: newRecordId(),
      createdAt: new Date().toISOString(),
    };
    setHistory((current) => {
      const next = addCheckToHistory(current, nextRecord);
      if (next === current) return current;
      void AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const deleteHistoryRecord = useCallback(async (id: string) => {
    setHistory((current) => {
      const next = removeCheckFromHistory(current, id);
      void AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await AsyncStorage.removeItem(HISTORY_KEY);
  }, []);

  const reopenCheck = useCallback((record: CheckRecord) => {
    const reopened = draftFromRecord(record);
    if (!reopened) return false;
    // Restore the original draft timestamp so the results
    // Restore the original draft timestamp so the results screen does not save
    // this check a second time.
    setDraft(reopened.draft);
    setDraftSavedAt(reopened.draftSavedAt);
    setEditing(false);
    void AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(reopened.draft));
    if (reopened.draftSavedAt) void AsyncStorage.setItem(DRAFT_SAVED_KEY, reopened.draftSavedAt);
    return true;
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

  const clearLocalData = useCallback(async () => {
    setHistory([]);
    setFavourites([]);
    setDraft(null);
    setDraftSavedAt(null);
    setEditing(false);
    await AsyncStorage.multiRemove([HISTORY_KEY, DRAFT_KEY, DRAFT_SAVED_KEY, FAVOURITES_KEY, LEGACY_PROFILE_KEY]);
  }, []);

  const value = useMemo(
    () => ({
      ready,
      inventory,
      history,
      favourites,
      draft,
      draftSavedAt,
      editing,
      beginEditAnswers,
      startFreshCheck,
      toggleIngredient,
      addIngredient,
      toggleFavourite,
      setDraft: commitDraft,
      clearDraft,
      clearHistory,
      deleteHistoryRecord,
      reopenCheck,
      saveCheck,
      clearLocalData,
    }),
    [
      ready, inventory, history, favourites, draft, draftSavedAt, editing,
      beginEditAnswers, startFreshCheck, toggleIngredient, addIngredient, toggleFavourite,
      commitDraft, clearDraft, clearHistory, deleteHistoryRecord, reopenCheck, saveCheck, clearLocalData,
    ],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}

/** For stories or tests that need the list of known kitchen items. */
export const KNOWN_KITCHEN_ITEMS = KITCHEN_INGREDIENTS;
