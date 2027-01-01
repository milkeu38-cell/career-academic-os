import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_GEMINI_MODEL,
  normalizeSelectableGeminiModel,
} from '../core/geminiClient';
import {
  AI_HISTORY_STORAGE,
  API_KEY_STORAGE,
  KEYS,
  applyBackupRestoreSafe,
  exportCareerData,
  getBackupMeta,
  normalizeCompetencyAxes,
  parseStoredValue,
  readJson,
  writeJson,
} from '../core/storage';
import type {
  AiHistoryEntry,
  ArchiveItem,
  BackupMeta,
  CompetencyAxisDef,
  ParsedBackupPayload,
  StarDraft,
  StorageSnapshotMeta,
} from '../types/domain';
import {
  createSnapshot,
  listSnapshots,
  readBootPrefs,
  removePersistedKey,
  restoreSnapshot,
  schedulePersist,
  writeBootPrefs,
} from '../utils/storageEngine';
import {useUiActions} from './UiContext';

export interface PortfolioAiStateValue {
  archive: ArchiveItem[];
  starVault: StarDraft[];
  competencyAxes: CompetencyAxisDef[];
  aiHistory: AiHistoryEntry[];
  apiKey: string;
  geminiModel: string;
  backupMeta: BackupMeta;
  snapshots: StorageSnapshotMeta[];
  storageBackend: 'indexeddb' | 'localstorage';
}

export interface PortfolioAiActionsValue {
  addArchiveItem: (item: Omit<ArchiveItem, 'id'>) => ArchiveItem;
  updateArchiveItem: (id: number | string, patch: Partial<ArchiveItem>) => void;
  deleteArchiveItem: (id: number | string) => void;
  saveStarVault: (list: StarDraft[]) => void;
  saveCompetencyAxes: (axes: CompetencyAxisDef[]) => void;
  pushAiHistory: (entry: AiHistoryEntry) => void;
  clearAiHistory: () => void;
  saveApiKey: (key: string) => void;
  setGeminiModel: (m: string) => void;
  refreshMeta: () => void;
  refreshSnapshots: () => Promise<StorageSnapshotMeta[]>;
  createLocalSnapshot: (reason: string) => Promise<StorageSnapshotMeta>;
  restoreLocalSnapshot: (id: string) => Promise<boolean>;
  triggerExportBackup: () => void;
  executeRestoreBackup: (parsed: ParsedBackupPayload) => Promise<boolean>;
  hydratePortfolioData: (
    hydrated: Record<string, string>,
    backend: 'indexeddb' | 'localstorage',
  ) => void;
}

const PortfolioStateContext = createContext<PortfolioAiStateValue | null>(null);
const PortfolioActionsContext = createContext<PortfolioAiActionsValue | null>(null);

export function PortfolioAiProvider({children}: {children: React.ReactNode}) {
  const {showNotice, setPendingRestore} = useUiActions();

  const [archive, setArchive] = useState<ArchiveItem[]>(() => {
    const list = readJson<ArchiveItem[]>(KEYS.archive, []);
    return Array.isArray(list) ? list : [];
  });

  const [starVault, setStarVaultState] = useState<StarDraft[]>(() => {
    const list = readJson<StarDraft[]>(KEYS.starVault, []);
    return Array.isArray(list) ? list : [];
  });

  const [competencyAxes, setCompetencyAxesState] = useState<CompetencyAxisDef[]>(() =>
    normalizeCompetencyAxes(readJson<unknown>(KEYS.competencyAxes, [])),
  );

  const [aiHistory, setAiHistory] = useState<AiHistoryEntry[]>(() => {
    const list = readJson<AiHistoryEntry[]>(AI_HISTORY_STORAGE, []);
    return Array.isArray(list) ? list : [];
  });

  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(API_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });

  const [geminiModel, setGeminiModelState] = useState<string>(() =>
    normalizeSelectableGeminiModel(readBootPrefs().geminiModel || DEFAULT_GEMINI_MODEL),
  );
  const setGeminiModel = useCallback((m: string) => {
    const next = normalizeSelectableGeminiModel(m);
    setGeminiModelState(next);
    writeBootPrefs({geminiModel: next});
  }, []);
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(() => getBackupMeta());
  const [snapshots, setSnapshots] = useState<StorageSnapshotMeta[]>([]);
  const [storageBackend, setStorageBackend] = useState<'indexeddb' | 'localstorage'>('localstorage');

  const refreshMeta = useCallback(() => {
    setBackupMeta(getBackupMeta());
  }, []);

  const refreshSnapshots = useCallback(async () => {
    const list = await listSnapshots();
    setSnapshots(list);
    return list;
  }, []);

  const createLocalSnapshot = useCallback(
    async (reason: string) => {
      const meta = await createSnapshot(reason);
      const list = await listSnapshots();
      setSnapshots(list);
      return meta;
    },
    [],
  );

  const restoreLocalSnapshot = useCallback(
    async (id: string) => {
      const res = await restoreSnapshot(id);
      if (!res.ok) {
        showNotice('스냅샷 롤백에 실패했습니다.', 'error');
        return false;
      }
      showNotice('스냅샷 시점으로 복구했습니다. 화면을 새로고침합니다.', 'success');
      if (typeof window !== 'undefined' && window.location?.reload) {
        window.location.reload();
      }
      return true;
    },
    [showNotice],
  );

  const addArchiveItem = useCallback(
    (item: Omit<ArchiveItem, 'id'>): ArchiveItem => {
      const created: ArchiveItem = {id: Date.now(), ...item};
      setArchive((prev) => {
        const next = [created, ...prev];
        writeJson(KEYS.archive, next);
        return next;
      });
      refreshMeta();
      return created;
    },
    [refreshMeta],
  );

  const updateArchiveItem = useCallback(
    (id: number | string, patch: Partial<ArchiveItem>) => {
      setArchive((prev) => {
        const next = prev.map((x) => (String(x.id) === String(id) ? {...x, ...patch} : x));
        writeJson(KEYS.archive, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteArchiveItem = useCallback(
    (id: number | string) => {
      setArchive((prev) => {
        const next = prev.filter((x) => String(x.id) !== String(id));
        writeJson(KEYS.archive, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const saveStarVault = useCallback(
    (list: StarDraft[]) => {
      setStarVaultState(list);
      writeJson(KEYS.starVault, list);
      refreshMeta();
    },
    [refreshMeta],
  );

  const saveCompetencyAxes = useCallback(
    (axes: CompetencyAxisDef[]) => {
      const normalized = normalizeCompetencyAxes(axes);
      setCompetencyAxesState(normalized);
      writeJson(KEYS.competencyAxes, normalized);
      refreshMeta();
    },
    [refreshMeta],
  );

  const pushAiHistory = useCallback((entry: AiHistoryEntry) => {
    setAiHistory((prev) => {
      const next = [entry, ...prev].slice(0, 30);
      try {
        localStorage.setItem(AI_HISTORY_STORAGE, JSON.stringify(next));
      } catch {
        // Fallback to IndexedDB when localStorage is near quota
      }
      schedulePersist(AI_HISTORY_STORAGE, next);
      return next;
    });
  }, []);

  const clearAiHistory = useCallback(() => {
    setAiHistory([]);
    void removePersistedKey(AI_HISTORY_STORAGE);
  }, []);

  const saveApiKey = useCallback((key: string) => {
    const clean = key.trim();
    setApiKey(clean);
    try {
      if (!clean) localStorage.removeItem(API_KEY_STORAGE);
      else localStorage.setItem(API_KEY_STORAGE, clean);
    } catch {
      // ignore
    }
  }, []);

  const triggerExportBackup = useCallback(() => {
    const nextMeta = exportCareerData();
    setBackupMeta(nextMeta);
    showNotice('백업 JSON 파일을 저장했습니다. (API 키 제외)', 'success');
  }, [showNotice]);

  const executeRestoreBackup = useCallback(
    async (parsed: ParsedBackupPayload) => {
      const ok = await applyBackupRestoreSafe(parsed, '백업 JSON 복원 직전 자동 스냅샷');
      if (ok) {
        setPendingRestore(null);
        if (typeof window !== 'undefined' && window.location?.reload) {
          window.location.reload();
        }
        return true;
      }
      showNotice('복원 중 저장공간 오류가 발생했습니다.', 'error');
      return false;
    },
    [setPendingRestore, showNotice],
  );

  const hydratePortfolioData = useCallback(
    (hydrated: Record<string, string>, backend: 'indexeddb' | 'localstorage') => {
      setStorageBackend(backend);
      if (hydrated[KEYS.archive]) {
        const list = parseStoredValue<ArchiveItem[]>(hydrated[KEYS.archive], []);
        if (Array.isArray(list)) setArchive(list);
      }
      if (hydrated[KEYS.starVault]) {
        const list = parseStoredValue<StarDraft[]>(hydrated[KEYS.starVault], []);
        if (Array.isArray(list)) setStarVaultState(list);
      }
      if (hydrated[KEYS.competencyAxes]) {
        setCompetencyAxesState(
          normalizeCompetencyAxes(parseStoredValue<unknown>(hydrated[KEYS.competencyAxes], [])),
        );
      }
      if (hydrated[AI_HISTORY_STORAGE]) {
        const list = parseStoredValue<AiHistoryEntry[]>(hydrated[AI_HISTORY_STORAGE], []);
        if (Array.isArray(list)) setAiHistory(list);
      }
      setBackupMeta(getBackupMeta());
      void listSnapshots().then(setSnapshots);
    },
    [],
  );

  const stateValue = useMemo<PortfolioAiStateValue>(
    () => ({
      archive,
      starVault,
      competencyAxes,
      aiHistory,
      apiKey,
      geminiModel,
      backupMeta,
      snapshots,
      storageBackend,
    }),
    [
      archive,
      starVault,
      competencyAxes,
      aiHistory,
      apiKey,
      geminiModel,
      backupMeta,
      snapshots,
      storageBackend,
    ],
  );

  const actionsValue = useMemo<PortfolioAiActionsValue>(
    () => ({
      addArchiveItem,
      updateArchiveItem,
      deleteArchiveItem,
      saveStarVault,
      saveCompetencyAxes,
      pushAiHistory,
      clearAiHistory,
      saveApiKey,
      setGeminiModel,
      refreshMeta,
      refreshSnapshots,
      createLocalSnapshot,
      restoreLocalSnapshot,
      triggerExportBackup,
      executeRestoreBackup,
      hydratePortfolioData,
    }),
    [
      addArchiveItem,
      updateArchiveItem,
      deleteArchiveItem,
      saveStarVault,
      saveCompetencyAxes,
      pushAiHistory,
      clearAiHistory,
      saveApiKey,
      refreshMeta,
      refreshSnapshots,
      createLocalSnapshot,
      restoreLocalSnapshot,
      triggerExportBackup,
      executeRestoreBackup,
      hydratePortfolioData,
    ],
  );

  return (
    <PortfolioActionsContext.Provider value={actionsValue}>
      <PortfolioStateContext.Provider value={stateValue}>
        {children}
      </PortfolioStateContext.Provider>
    </PortfolioActionsContext.Provider>
  );
}

export function usePortfolioState(): PortfolioAiStateValue {
  const ctx = useContext(PortfolioStateContext);
  if (!ctx) throw new Error('usePortfolioState must be used inside PortfolioAiProvider');
  return ctx;
}

export function usePortfolioActions(): PortfolioAiActionsValue {
  const ctx = useContext(PortfolioActionsContext);
  if (!ctx) throw new Error('usePortfolioActions must be used inside PortfolioAiProvider');
  return ctx;
}
