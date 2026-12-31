import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AUTO_PUSH_DEBOUNCE_MS,
  CloudSyncError,
  VISIBILITY_PULL_MIN_INTERVAL_MS,
  applyVaultPayloadToLocal,
  clearCloudSyncConfig,
  getActivePassphrase,
  isConfigComplete,
  listCloudRevisions,
  mergeVaultPayloads,
  pullFromVault,
  pushToVault,
  readCloudSyncConfig,
  restoreCloudRevision,
  setActivePassphrase,
  verifyPrivateVaultRepo,
  wipeLocalDeviceForSharedPc,
  writeCloudSyncConfig,
  type CloudRevisionItem,
  type CloudSyncConfig,
  type CloudSyncConflict,
} from '../utils/cloudSyncEngine';
import {
  createSnapshot,
  subscribeStorageChanges,
} from '../utils/storageEngine';
import {
  VaultCryptoError,
  decodePairingCode,
  encodePairingCode,
} from '../utils/vaultCrypto';
import {useAcademicActions} from './AcademicContext';
import {useFeedActions} from './CareerFeedContext';
import {usePortfolioActions, usePortfolioState} from './PortfolioAiContext';
import {useUiActions} from './UiContext';

export type CloudSyncStatus =
  | 'unconfigured'
  | 'locked'
  | 'syncing'
  | 'synced'
  | 'offline-queued'
  | 'conflict'
  | 'error';

export interface ConnectCloudSyncParams {
  owner: string;
  repo: string;
  branch?: string;
  path?: string;
  token: string;
  passphrase: string;
  deviceLabel?: string;
  rememberPassphrase: boolean;
  syncGeminiKey: boolean;
}

export interface CloudSyncStateValue {
  config: CloudSyncConfig;
  status: CloudSyncStatus;
  isConfigured: boolean;
  isUnlocked: boolean;
  conflict: CloudSyncConflict | null;
  lastError: string | null;
  revisions: CloudRevisionItem[];
  revisionsLoading: boolean;
}

export interface CloudSyncActionsValue {
  connectAndStartSync: (params: ConnectCloudSyncParams) => Promise<{ok: boolean; message: string}>;
  connectWithPairingCode: (
    codeOrFileText: string,
    passphrase: string,
    options?: {rememberPassphrase?: boolean; deviceLabel?: string},
  ) => Promise<{ok: boolean; message: string}>;
  unlockWithPassphrase: (passphrase: string, remember?: boolean) => Promise<{ok: boolean; message: string}>;
  syncNow: (options?: {silent?: boolean; ignoreEtag?: boolean}) => Promise<boolean>;
  resolveConflict: (strategy: 'merge' | 'remote' | 'local') => Promise<boolean>;
  updateSyncOptions: (patch: {
    rememberPassphrase?: boolean;
    syncGeminiKey?: boolean;
    deviceLabel?: string;
  }) => void;
  createPairingCode: (passphraseOverride?: string) => Promise<string>;
  loadCloudRevisions: () => Promise<CloudRevisionItem[]>;
  restoreRevision: (commitSha: string) => Promise<boolean>;
  disconnectCloudSync: () => void;
  wipeSharedPcAndLogout: () => Promise<void>;
  clearLastError: () => void;
}

const CloudSyncStateContext = createContext<CloudSyncStateValue | null>(null);
const CloudSyncActionsContext = createContext<CloudSyncActionsValue | null>(null);

function formatErrorMessage(err: unknown): string {
  if (err instanceof CloudSyncError || err instanceof VaultCryptoError) {
    return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return '클라우드 동기화 중 알 수 없는 오류가 발생했습니다.';
}

function isNetworkFailure(err: unknown): boolean {
  if (err instanceof CloudSyncError && err.code === 'NETWORK_ERROR') return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  return false;
}

export function CloudSyncProvider({
  storageReady,
  children,
}: {
  storageReady: boolean;
  children: React.ReactNode;
}) {
  const {showNotice} = useUiActions();
  const {hydrateAcademicData} = useAcademicActions();
  const {hydratePortfolioData, saveApiKey, refreshSnapshots} = usePortfolioActions();
  const {storageBackend} = usePortfolioState();
  const {hydrateFeedData} = useFeedActions();

  const [config, setConfig] = useState<CloudSyncConfig>(() => readCloudSyncConfig());
  const [status, setStatus] = useState<CloudSyncStatus>(() => {
    const initial = readCloudSyncConfig();
    if (!initial.enabled || !isConfigComplete(initial)) return 'unconfigured';
    return getActivePassphrase(initial) ? 'synced' : 'locked';
  });
  const [conflict, setConflict] = useState<CloudSyncConflict | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<CloudRevisionItem[]>([]);
  const [revisionsLoading, setRevisionsLoading] = useState(false);

  const configRef = useRef(config);
  configRef.current = config;
  const conflictRef = useRef(conflict);
  conflictRef.current = conflict;
  const lastErrorRef = useRef<string | null>(lastError);
  lastErrorRef.current = lastError;
  const backendRef = useRef(storageBackend);
  backendRef.current = storageBackend;

  const updateLastError = useCallback((msg: string | null) => {
    lastErrorRef.current = msg;
    setLastError(msg);
  }, []);

  const inFlightRef = useRef(false);
  const bootPullRanRef = useRef(false);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingOfflinePushRef = useRef(false);
  const lastRemoteCheckMsRef = useRef(0);

  const syncConfigFromStorage = useCallback(() => {
    const latest = readCloudSyncConfig();
    setConfig(latest);
    configRef.current = latest;
    return latest;
  }, []);

  const rehydrateAllContexts = useCallback(
    (hydratedData: Record<string, string>, syncedGeminiKey?: string) => {
      hydrateAcademicData(hydratedData);
      hydratePortfolioData(hydratedData, backendRef.current);
      hydrateFeedData(hydratedData);
      if (syncedGeminiKey) {
        saveApiKey(syncedGeminiKey);
      }
      void refreshSnapshots();
    },
    [hydrateAcademicData, hydratePortfolioData, hydrateFeedData, saveApiKey, refreshSnapshots],
  );

  const clearDebounceTimer = useCallback(() => {
    if (pushTimerRef.current !== null) {
      clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
  }, []);

  const runPushInternal = useCallback(
    async (options?: {silent?: boolean; force?: boolean}) => {
      const cfg = readCloudSyncConfig();
      if (!cfg.enabled || !isConfigComplete(cfg)) return false;
      const pass = getActivePassphrase(cfg);
      if (!pass) {
        setStatus('locked');
        return false;
      }
      if (conflictRef.current) return false;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        pendingOfflinePushRef.current = true;
        setStatus('offline-queued');
        return false;
      }
      if (inFlightRef.current) return false;

      inFlightRef.current = true;
      setStatus('syncing');
      updateLastError(null);
      try {
        const res = await pushToVault(cfg, pass, {force: options?.force});
        syncConfigFromStorage();
        lastRemoteCheckMsRef.current = Date.now();
        if (res.status === 'conflict') {
          setConflict(res.conflict);
          setStatus('conflict');
          showNotice('⚠️ 클라우드와 로컬이 모두 변경되었습니다. 충돌을 해결해 주세요.', 'warning');
          return false;
        }
        pendingOfflinePushRef.current = false;
        setStatus('synced');
        if (res.status === 'pushed' && !options?.silent) {
          showNotice('☁️ 변경 사항을 E2EE Private Vault에 자동 저장했습니다.', 'success');
        }
        return true;
      } catch (err) {
        if (isNetworkFailure(err)) {
          pendingOfflinePushRef.current = true;
          setStatus('offline-queued');
          if (!options?.silent) {
            showNotice('📡 오프라인 상태입니다. 네트워크 복귀 시 자동 동기화됩니다.', 'warning');
          }
          return false;
        }
        const msg = formatErrorMessage(err);
        updateLastError(msg);
        setStatus('error');
        if (!options?.silent) {
          showNotice(`클라우드 저장 실패: ${msg}`, 'error');
        }
        return false;
      } finally {
        inFlightRef.current = false;
      }
    },
    [showNotice, syncConfigFromStorage, updateLastError],
  );

  const syncNow = useCallback(
    async (options?: {silent?: boolean; ignoreEtag?: boolean}) => {
      const cfg = readCloudSyncConfig();
      if (!cfg.enabled || !isConfigComplete(cfg)) {
        setStatus('unconfigured');
        return false;
      }
      const pass = getActivePassphrase(cfg);
      if (!pass) {
        setStatus('locked');
        return false;
      }
      if (conflictRef.current) {
        setStatus('conflict');
        return false;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline-queued');
        return false;
      }
      if (inFlightRef.current) return false;

      clearDebounceTimer();
      inFlightRef.current = true;
      setStatus('syncing');
      updateLastError(null);
      try {
        const pullRes = await pullFromVault(cfg, pass, {ignoreEtag: options?.ignoreEtag});
        const updatedCfg = syncConfigFromStorage();
        lastRemoteCheckMsRef.current = Date.now();

        if (pullRes.status === 'conflict') {
          setConflict(pullRes.conflict);
          setStatus('conflict');
          showNotice('⚠️ 다른 기기와 로컬 모두 변경되었습니다. 충돌 해결이 필요합니다.', 'warning');
          return false;
        }

        if (pullRes.status === 'pulled') {
          rehydrateAllContexts(pullRes.hydratedData, pullRes.syncedGeminiKey);
          pendingOfflinePushRef.current = false;
          setStatus('synced');
          showNotice('☁️ 클라우드 최신 데이터를 자동으로 반영했습니다.', 'success');
          return true;
        }

        if (
          pullRes.status === 'remote-empty' ||
          pullRes.status === 'local-ahead' ||
          pendingOfflinePushRef.current
        ) {
          const pushRes = await pushToVault(updatedCfg, pass, {
            force: pullRes.status === 'remote-empty',
          });
          syncConfigFromStorage();
          if (pushRes.status === 'conflict') {
            setConflict(pushRes.conflict);
            setStatus('conflict');
            showNotice('⚠️ 동기화 중 충돌이 감지되었습니다. 병합 옵션을 선택해 주세요.', 'warning');
            return false;
          }
          pendingOfflinePushRef.current = false;
          setStatus('synced');
          if (!options?.silent) {
            showNotice('☁️ 로컬 데이터를 E2EE Private Vault에 동기화했습니다.', 'success');
          }
          return true;
        }

        pendingOfflinePushRef.current = false;
        setStatus('synced');
        if (!options?.silent) {
          showNotice('☁️ 클라우드와 이미 최신 상태로 동기화되어 있습니다.', 'info');
        }
        return true;
      } catch (err) {
        if (isNetworkFailure(err)) {
          pendingOfflinePushRef.current = true;
          setStatus('offline-queued');
          if (!options?.silent) {
            showNotice('📡 오프라인 상태입니다. 연결 복귀 시 자동으로 동기화합니다.', 'warning');
          }
          return false;
        }
        const msg = formatErrorMessage(err);
        updateLastError(msg);
        setStatus('error');
        if (!options?.silent) {
          showNotice(`클라우드 동기화 오류: ${msg}`, 'error');
        }
        return false;
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearDebounceTimer, rehydrateAllContexts, showNotice, syncConfigFromStorage, updateLastError],
  );

  // 1. Boot Auto-Pull right after IndexedDB hydration completes
  useEffect(() => {
    if (!storageReady || bootPullRanRef.current) return;
    bootPullRanRef.current = true;

    const cfg = syncConfigFromStorage();
    if (!cfg.enabled || !isConfigComplete(cfg)) {
      setStatus('unconfigured');
      return;
    }
    if (!getActivePassphrase(cfg)) {
      setStatus('locked');
      return;
    }
    void syncNow({silent: true, ignoreEtag: false});
  }, [storageReady, syncConfigFromStorage, syncNow]);

  // 2. 3-second debounced Auto-Push subscribed to storageEngine mutations (echo-loop safe)
  useEffect(() => {
    if (!storageReady) return;
    return subscribeStorageChanges(() => {
      const cfg = configRef.current;
      if (!cfg.enabled || !isConfigComplete(cfg)) return;
      if (!getActivePassphrase(cfg)) {
        setStatus('locked');
        return;
      }
      if (conflictRef.current) return;

      clearDebounceTimer();
      pushTimerRef.current = setTimeout(() => {
        pushTimerRef.current = null;
        void runPushInternal({silent: true});
      }, AUTO_PUSH_DEBOUNCE_MS);
    });
  }, [storageReady, clearDebounceTimer, runPushInternal]);

  // 3. Visibility Auto-Pull (lightweight ETag check when returning after >= 30s)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const cfg = configRef.current;
      if (!cfg.enabled || !isConfigComplete(cfg) || !getActivePassphrase(cfg)) return;
      if (conflictRef.current || inFlightRef.current) return;
      if (Date.now() - lastRemoteCheckMsRef.current < VISIBILITY_PULL_MIN_INTERVAL_MS) return;
      void syncNow({silent: true, ignoreEtag: false});
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [syncNow]);

  // 4. Offline Queue Auto-Recovery when browser returns online
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => {
      const cfg = configRef.current;
      if (!cfg.enabled || !isConfigComplete(cfg) || !getActivePassphrase(cfg)) return;
      if (!pendingOfflinePushRef.current && status !== 'offline-queued') return;
      void syncNow({silent: false, ignoreEtag: true});
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [status, syncNow]);

  useEffect(() => () => clearDebounceTimer(), [clearDebounceTimer]);

  const connectAndStartSync = useCallback(
    async (params: ConnectCloudSyncParams): Promise<{ok: boolean; message: string}> => {
      const candidate: CloudSyncConfig = {
        ...readCloudSyncConfig(),
        enabled: true,
        owner: params.owner.trim(),
        repo: params.repo.trim(),
        branch: (params.branch || 'main').trim() || 'main',
        path: (params.path || 'vault.enc.json').trim() || 'vault.enc.json',
        token: params.token.trim(),
        deviceLabel: (params.deviceLabel || configRef.current.deviceLabel).trim(),
        rememberPassphrase: params.rememberPassphrase,
        syncGeminiKey: params.syncGeminiKey,
      };

      if (!params.passphrase || params.passphrase.trim().length < 4) {
        const msg = '마스터 암호는 4자 이상 입력해 주세요.';
        updateLastError(msg);
        return {ok: false, message: msg};
      }

      setStatus('syncing');
      updateLastError(null);
      try {
        // HARD BLOCK: Public repository check before persisting any configuration
        await verifyPrivateVaultRepo(candidate);
        const saved = writeCloudSyncConfig({
          enabled: true,
          owner: candidate.owner,
          repo: candidate.repo,
          branch: candidate.branch,
          path: candidate.path,
          token: candidate.token,
          deviceLabel: candidate.deviceLabel,
          rememberPassphrase: candidate.rememberPassphrase,
          syncGeminiKey: candidate.syncGeminiKey,
          lastSyncedSha: '',
          lastSyncedEtag: '',
          lastSyncedChecksum: '',
        });
        setActivePassphrase(params.passphrase, params.rememberPassphrase);
        setConfig(readCloudSyncConfig());
        configRef.current = readCloudSyncConfig();
        setConflict(null);

        // Immediately perform initial pull / push
        const ok = await syncNow({silent: false, ignoreEtag: true});
        if (!ok && conflictRef.current) {
          return {
            ok: true,
            message: `${saved.owner}/${saved.repo} 연결 완료! 로컬과 클라우드 데이터가 모두 존재해 병합 방식을 선택해 주세요.`,
          };
        }
        if (!ok) {
          return {
            ok: false,
            message:
              lastErrorRef.current ||
              '연결 후 초기 동기화에 실패했습니다. 마스터 암호와 권한을 확인해 주세요.',
          };
        }
        return {
          ok: true,
          message: `🔒 ${saved.owner}/${saved.repo} Private Vault 연결 및 자동 동기화가 시작되었습니다.`,
        };
      } catch (err) {
        const msg = formatErrorMessage(err);
        updateLastError(msg);
        const cur = readCloudSyncConfig();
        setStatus(cur.enabled && isConfigComplete(cur) ? 'error' : 'unconfigured');
        return {ok: false, message: msg};
      }
    },
    [syncNow, updateLastError],
  );

  const connectWithPairingCode = useCallback(
    async (
      codeOrFileText: string,
      passphrase: string,
      options?: {rememberPassphrase?: boolean; deviceLabel?: string},
    ): Promise<{ok: boolean; message: string}> => {
      try {
        const decoded = await decodePairingCode(codeOrFileText, passphrase);
        return await connectAndStartSync({
          owner: decoded.owner,
          repo: decoded.repo,
          branch: decoded.branch,
          path: decoded.path,
          token: decoded.token,
          passphrase,
          syncGeminiKey: decoded.syncGeminiKey,
          rememberPassphrase: options?.rememberPassphrase ?? true,
          deviceLabel: options?.deviceLabel || configRef.current.deviceLabel,
        });
      } catch (err) {
        const msg = formatErrorMessage(err);
        setLastError(msg);
        return {ok: false, message: msg};
      }
    },
    [connectAndStartSync],
  );

  const unlockWithPassphrase = useCallback(
    async (
      passphrase: string,
      remember?: boolean,
    ): Promise<{ok: boolean; message: string}> => {
      const cfg = readCloudSyncConfig();
      if (!cfg.enabled || !isConfigComplete(cfg)) {
        return {ok: false, message: '클라우드 동기화가 아직 설정되지 않았습니다.'};
      }
      setActivePassphrase(passphrase, remember ?? cfg.rememberPassphrase);
      syncConfigFromStorage();
      const ok = await syncNow({silent: false, ignoreEtag: true});
      if (!ok && !conflictRef.current) {
        return {
          ok: false,
          message:
            lastErrorRef.current ||
            '잠금 해제 또는 동기화에 실패했습니다. 마스터 암호를 확인해 주세요.',
        };
      }
      return {ok: true, message: '잠금을 해제하고 클라우드 동기화를 재개했습니다.'};
    },
    [syncConfigFromStorage, syncNow],
  );

  const resolveConflict = useCallback(
    async (strategy: 'merge' | 'remote' | 'local'): Promise<boolean> => {
      const activeConflict = conflictRef.current;
      const cfg = readCloudSyncConfig();
      const pass = getActivePassphrase(cfg);
      if (!activeConflict || !pass) return false;

      clearDebounceTimer();
      inFlightRef.current = true;
      setStatus('syncing');
      updateLastError(null);
      try {
        if (strategy === 'remote') {
          try {
            await createSnapshot('클라우드 충돌 해결(클라우드 적용) 직전 스냅샷');
          } catch {
            // ignore
          }
          const applied = await applyVaultPayloadToLocal(activeConflict.remotePayload, cfg);
          writeCloudSyncConfig({
            lastSyncedSha: activeConflict.remoteSha,
            lastSyncedEtag: activeConflict.remoteEtag,
            lastSyncedAt: new Date().toISOString(),
            lastSyncedChecksum: activeConflict.remoteMeta.checksum,
          });
          syncConfigFromStorage();
          rehydrateAllContexts(applied.hydratedData, applied.syncedGeminiKey);
          setConflict(null);
          setStatus('synced');
          showNotice('☁️ 클라우드 버전을 적용했습니다. (이전 로컬 데이터는 스냅샷에 자동 보존)', 'success');
          return true;
        }

        if (strategy === 'local') {
          const pushRes = await pushToVault(cfg, pass, {
            force: true,
            overrideSha: activeConflict.remoteSha,
            payloadOverride: activeConflict.localPayload,
          });
          syncConfigFromStorage();
          if (pushRes.status === 'conflict') {
            setConflict(pushRes.conflict);
            setStatus('conflict');
            return false;
          }
          setConflict(null);
          setStatus('synced');
          showNotice('💻 내 기기 버전으로 클라우드를 업데이트했습니다.', 'success');
          return true;
        }

        // 'merge' (Recommended): lossless domain-aware smart merge + snapshot + push
        try {
          await createSnapshot('클라우드 충돌 스마트 병합 직전 스냅샷');
        } catch {
          // ignore
        }
        const merged = mergeVaultPayloads(
          activeConflict.localPayload,
          activeConflict.remotePayload,
          {includeSecrets: cfg.syncGeminiKey},
        );
        const applied = await applyVaultPayloadToLocal(merged, cfg);
        rehydrateAllContexts(applied.hydratedData, applied.syncedGeminiKey);

        const pushRes = await pushToVault(cfg, pass, {
          force: true,
          overrideSha: activeConflict.remoteSha,
          payloadOverride: merged,
        });
        syncConfigFromStorage();
        if (pushRes.status === 'conflict') {
          setConflict(pushRes.conflict);
          setStatus('conflict');
          return false;
        }
        setConflict(null);
        setStatus('synced');
        showNotice('🔀 로컬과 클라우드 데이터를 스마트 병합해 동기화했습니다.', 'success');
        return true;
      } catch (err) {
        const msg = formatErrorMessage(err);
        setLastError(msg);
        setStatus('error');
        showNotice(`충돌 해결 실패: ${msg}`, 'error');
        return false;
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearDebounceTimer, rehydrateAllContexts, showNotice, syncConfigFromStorage],
  );

  const updateSyncOptions = useCallback(
    (patch: {
      rememberPassphrase?: boolean;
      syncGeminiKey?: boolean;
      deviceLabel?: string;
    }) => {
      const cur = readCloudSyncConfig();
      const activePass = getActivePassphrase(cur);
      if (patch.rememberPassphrase !== undefined) {
        setActivePassphrase(activePass, patch.rememberPassphrase);
      }
      const next = writeCloudSyncConfig({
        ...(patch.rememberPassphrase !== undefined
          ? {rememberPassphrase: patch.rememberPassphrase}
          : {}),
        ...(patch.syncGeminiKey !== undefined ? {syncGeminiKey: patch.syncGeminiKey} : {}),
        ...(patch.deviceLabel !== undefined ? {deviceLabel: patch.deviceLabel} : {}),
      });
      setConfig(next);
      configRef.current = next;

      if (patch.syncGeminiKey !== undefined && next.enabled && activePass) {
        void runPushInternal({silent: true, force: true});
      }
    },
    [runPushInternal],
  );

  const createPairingCode = useCallback(async (passphraseOverride?: string): Promise<string> => {
    const cfg = readCloudSyncConfig();
    if (!isConfigComplete(cfg)) {
      throw new CloudSyncError('INVALID_CONFIG', '먼저 GitHub Private Vault를 연결해 주세요.');
    }
    const pass = (passphraseOverride || getActivePassphrase(cfg)).trim();
    if (!pass) {
      throw new CloudSyncError('MISSING_PASSPHRASE', '페어링 코드를 암호화할 마스터 암호를 입력해 주세요.');
    }
    return encodePairingCode(
      {
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch,
        path: cfg.path,
        token: cfg.token,
        syncGeminiKey: cfg.syncGeminiKey,
      },
      pass,
    );
  }, []);

  const loadCloudRevisions = useCallback(async (): Promise<CloudRevisionItem[]> => {
    const cfg = readCloudSyncConfig();
    if (!isConfigComplete(cfg)) {
      setRevisions([]);
      return [];
    }
    setRevisionsLoading(true);
    try {
      const list = await listCloudRevisions(cfg, 10);
      setRevisions(list);
      return list;
    } catch (err) {
      const msg = formatErrorMessage(err);
      setLastError(msg);
      showNotice(`타임머신 목록 조회 실패: ${msg}`, 'error');
      return [];
    } finally {
      setRevisionsLoading(false);
    }
  }, [showNotice]);

  const restoreRevision = useCallback(
    async (commitSha: string): Promise<boolean> => {
      const cfg = readCloudSyncConfig();
      const pass = getActivePassphrase(cfg);
      if (!isConfigComplete(cfg) || !pass) {
        showNotice('마스터 암호 잠금을 해제한 뒤 타임머신 복원을 실행해 주세요.', 'warning');
        return false;
      }
      clearDebounceTimer();
      inFlightRef.current = true;
      setStatus('syncing');
      updateLastError(null);
      try {
        const restored = await restoreCloudRevision(cfg, pass, commitSha);
        rehydrateAllContexts(restored.hydratedData, restored.syncedGeminiKey);

        // Push restored state as latest commit so other devices also converge to this point
        const pushRes = await pushToVault(readCloudSyncConfig(), pass, {
          force: true,
          commitMessagePrefix: `restore(vault:${commitSha.slice(0, 7)})`,
          payloadOverride: restored.payload,
        });
        syncConfigFromStorage();
        if (pushRes.status === 'conflict') {
          setConflict(pushRes.conflict);
          setStatus('conflict');
        } else {
          setConflict(null);
          setStatus('synced');
        }
        showNotice(
          `🕒 클라우드 리비전(${commitSha.slice(0, 7)}) 시점으로 복원했습니다. (로컬 스냅샷 자동 보호)`,
          'success',
        );
        void loadCloudRevisions();
        return true;
      } catch (err) {
        const msg = formatErrorMessage(err);
        setLastError(msg);
        setStatus('error');
        showNotice(`타임머신 복원 실패: ${msg}`, 'error');
        return false;
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearDebounceTimer, loadCloudRevisions, rehydrateAllContexts, showNotice, syncConfigFromStorage],
  );

  const disconnectCloudSync = useCallback(() => {
    clearDebounceTimer();
    clearCloudSyncConfig();
    const fresh = readCloudSyncConfig();
    setConfig(fresh);
    configRef.current = fresh;
    setConflict(null);
    setLastError(null);
    setRevisions([]);
    pendingOfflinePushRef.current = false;
    setStatus('unconfigured');
    showNotice('클라우드 동기화 연결을 해제했습니다. 이 기기의 데이터는 그대로 유지됩니다.', 'info');
  }, [clearDebounceTimer, showNotice]);

  const wipeSharedPcAndLogout = useCallback(async () => {
    clearDebounceTimer();
    await wipeLocalDeviceForSharedPc();
    const fresh = readCloudSyncConfig();
    setConfig(fresh);
    configRef.current = fresh;
    setConflict(null);
    setLastError(null);
    setRevisions([]);
    pendingOfflinePushRef.current = false;
    setStatus('unconfigured');
    showNotice('🧹 공용 PC 로컬 데이터·토큰·암호를 모두 초기화했습니다. (클라우드 Vault 보존)', 'success');
    if (typeof window !== 'undefined' && window.location?.reload) {
      window.location.reload();
    }
  }, [clearDebounceTimer, showNotice]);

  const clearLastError = useCallback(() => updateLastError(null), [updateLastError]);

  const isConfigured = Boolean(config.enabled && isConfigComplete(config));
  const isUnlocked = Boolean(isConfigured && getActivePassphrase(config));

  const stateValue = useMemo<CloudSyncStateValue>(
    () => ({
      config,
      status,
      isConfigured,
      isUnlocked,
      conflict,
      lastError,
      revisions,
      revisionsLoading,
    }),
    [config, status, isConfigured, isUnlocked, conflict, lastError, revisions, revisionsLoading],
  );

  const actionsValue = useMemo<CloudSyncActionsValue>(
    () => ({
      connectAndStartSync,
      connectWithPairingCode,
      unlockWithPassphrase,
      syncNow,
      resolveConflict,
      updateSyncOptions,
      createPairingCode,
      loadCloudRevisions,
      restoreRevision,
      disconnectCloudSync,
      wipeSharedPcAndLogout,
      clearLastError,
    }),
    [
      connectAndStartSync,
      connectWithPairingCode,
      unlockWithPassphrase,
      syncNow,
      resolveConflict,
      updateSyncOptions,
      createPairingCode,
      loadCloudRevisions,
      restoreRevision,
      disconnectCloudSync,
      wipeSharedPcAndLogout,
      clearLastError,
    ],
  );

  return (
    <CloudSyncActionsContext.Provider value={actionsValue}>
      <CloudSyncStateContext.Provider value={stateValue}>
        {children}
      </CloudSyncStateContext.Provider>
    </CloudSyncActionsContext.Provider>
  );
}

export function useCloudSyncState(): CloudSyncStateValue {
  const ctx = useContext(CloudSyncStateContext);
  if (!ctx) throw new Error('useCloudSyncState must be used inside CloudSyncProvider');
  return ctx;
}

export function useCloudSyncActions(): CloudSyncActionsValue {
  const ctx = useContext(CloudSyncActionsContext);
  if (!ctx) throw new Error('useCloudSyncActions must be used inside CloudSyncProvider');
  return ctx;
}
