import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  CloudSyncError,
  listCloudRevisions,
  mergeVaultPayloads,
  pullFromVault,
  pushToVault,
  readCloudSyncConfig,
  resetCloudSyncMemoryForTests,
  restoreCloudRevision,
  verifyPrivateVaultRepo,
  wipeLocalDeviceForSharedPc,
  writeCloudSyncConfig,
  type CloudSyncConfig,
} from '../utils/cloudSyncEngine';
import {
  encryptVaultEnvelope,
  utf8ToBase64,
  type VaultPlaintextPayload,
} from '../utils/vaultCrypto';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function makeMockResponse(
  status: number,
  body?: unknown,
  headers: Record<string, string> = {},
): Response {
  const headerMap = new Map<string, string>(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const textBody =
    typeof body === 'string' ? body : body === undefined ? '' : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name: string) {
        return headerMap.get(name.toLowerCase()) ?? null;
      },
    } as Headers,
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
    text: async () => textBody,
  } as unknown as Response;
}

function makeTestConfig(overrides?: Partial<CloudSyncConfig>): CloudSyncConfig {
  return {
    enabled: true,
    owner: 'test-user',
    repo: 'career-academic-os-vault',
    branch: 'main',
    path: 'vault.enc.json',
    token: 'github_pat_unit_test_only',
    deviceId: 'dev-test-1',
    deviceLabel: 'Windows · Chrome',
    rememberPassphrase: true,
    syncGeminiKey: false,
    lastSyncedSha: '',
    lastSyncedEtag: '',
    lastSyncedAt: null,
    lastSyncedChecksum: '',
    ...overrides,
  };
}

describe('v10.1 GitHub Private Vault Cloud Sync Engine (cloudSyncEngine.ts)', () => {
  let mockLocalStorage: Storage;
  let mockSessionStorage: Storage;

  beforeEach(async () => {
    mockLocalStorage = createMemoryStorage();
    mockSessionStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', mockLocalStorage);
    vi.stubGlobal('sessionStorage', mockSessionStorage);
    vi.stubGlobal('indexedDB', undefined);
    const engine = await import('../utils/storageEngine');
    engine.resetStorageEngineForTests();
    resetCloudSyncMemoryForTests();
  });

  afterEach(async () => {
    const engine = await import('../utils/storageEngine');
    engine.resetStorageEngineForTests();
    resetCloudSyncMemoryForTests();
    vi.unstubAllGlobals();
  });

  it('HARD-BLOCKS Public repositories on both verifyPrivateVaultRepo and pushToVault', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.includes('/repos/test-user/career-academic-os-vault') && !s.includes('/contents/')) {
        return makeMockResponse(200, {
          private: false,
          full_name: 'test-user/career-academic-os-vault',
          default_branch: 'main',
        });
      }
      throw new Error(`Unexpected PUT/GET after public repo block: ${s}`);
    });

    const cfg = makeTestConfig();
    await expect(verifyPrivateVaultRepo(cfg, fetchMock as unknown as typeof fetch)).rejects.toSatisfy(
      (err: unknown) => err instanceof CloudSyncError && err.code === 'PUBLIC_REPO_FORBIDDEN',
    );

    await expect(
      pushToVault(cfg, 'MasterPass#1', {fetchFn: fetchMock as unknown as typeof fetch}),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof CloudSyncError && err.code === 'PUBLIC_REPO_FORBIDDEN',
    );

    // Ensure PUT /contents/ was NEVER attempted
    const putCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes('/contents/'));
    expect(putCalls).toHaveLength(0);
  });

  it('returns clear Korean diagnostics for 401/403/404 GitHub responses', async () => {
    const cfg = makeTestConfig();
    await expect(
      verifyPrivateVaultRepo(cfg, vi.fn(async () => makeMockResponse(401, {})) as unknown as typeof fetch),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof CloudSyncError && err.code === 'UNAUTHORIZED',
    );

    await expect(
      verifyPrivateVaultRepo(cfg, vi.fn(async () => makeMockResponse(403, {})) as unknown as typeof fetch),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof CloudSyncError && err.code === 'FORBIDDEN',
    );

    await expect(
      verifyPrivateVaultRepo(cfg, vi.fn(async () => makeMockResponse(404, {})) as unknown as typeof fetch),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof CloudSyncError && err.code === 'REPO_NOT_FOUND',
    );
  });

  it('skips pull with 0 cost when GitHub returns 304 Not Modified via If-None-Match ETag', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      expect(headers['If-None-Match']).toBe('W/"etag-abc-123"');
      return makeMockResponse(304);
    });

    const cfg = makeTestConfig({lastSyncedEtag: 'W/"etag-abc-123"'});
    const res = await pullFromVault(cfg, 'MasterPass#1', {
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    expect(res).toEqual({status: 'up-to-date', skippedReason: 'not-modified'});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('automatically falls back to raw media download when file exceeds 1MB (empty content / encoding: none)', async () => {
    const engine = await import('../utils/storageEngine');
    const remotePayload: VaultPlaintextPayload = {
      app: 'SejongCareerOS',
      version: '10.0',
      exported_at: '2027-02-01T10:00:00.000Z',
      exported_origin: 'https://pc-a.example',
      data: {
        [engine.STORAGE_KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'A+', 'm-22-d1': 'A0'}),
        [engine.STORAGE_KEYS.archive]: JSON.stringify([{id: 101, title: '대용량 테스트 아카이브'}]),
      },
    };
    const envelope = await encryptVaultEnvelope(remotePayload, 'LargeVaultPass#1', {
      deviceId: 'dev-a',
      deviceLabel: 'macOS · Safari',
    });

    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      if (headers.Accept === 'application/vnd.github.raw+json') {
        return makeMockResponse(200, JSON.stringify(envelope));
      }
      // Simulate >1MB GitHub Contents API response with empty content & encoding: 'none'
      return makeMockResponse(
        200,
        {
          sha: 'sha-large-001',
          size: 2_400_000,
          encoding: 'none',
          content: '',
          git_url: 'https://api.github.com/repos/test-user/career-academic-os-vault/git/blobs/sha-large-001',
        },
        {etag: '"etag-large-001"'},
      );
    });

    const cfg = makeTestConfig();
    const res = await pullFromVault(cfg, 'LargeVaultPass#1', {
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(res.status).toBe('pulled');
    if (res.status === 'pulled') {
      expect(res.sha).toBe('sha-large-001');
      expect(JSON.parse(res.hydratedData[engine.STORAGE_KEYS.courseGrades])).toEqual({
        'm-21-elec': 'A+',
        'm-22-d1': 'A0',
      });
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Automatic local snapshot created prior to applying remote pull
    const snaps = await engine.listSnapshots();
    expect(snaps.length).toBeGreaterThanOrEqual(1);
  });

  it('converts 409 Conflict on pushToVault into lossless CloudSyncConflict without overwriting local data', async () => {
    const engine = await import('../utils/storageEngine');
    await engine.persistNow(engine.STORAGE_KEYS.courseGrades, {'m-21-elec': 'A+'});

    const remotePayload: VaultPlaintextPayload = {
      app: 'SejongCareerOS',
      version: '10.0',
      exported_at: '2027-02-02T12:00:00.000Z',
      exported_origin: 'https://other-pc.example',
      data: {
        [engine.STORAGE_KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'B+', 'm-31-ec1': 'A0'}),
      },
    };
    const remoteEnvelope = await encryptVaultEnvelope(remotePayload, 'ConflictPass#1', {
      deviceId: 'dev-remote',
      deviceLabel: 'Laptop · Edge',
    });

    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const s = String(url);
      const method = init?.method || 'GET';
      if (method === 'GET' && !s.includes('/contents/')) {
        return makeMockResponse(200, {private: true, full_name: 'test-user/career-academic-os-vault'});
      }
      if (method === 'PUT' && s.includes('/contents/')) {
        return makeMockResponse(409, {message: 'sha does not match'});
      }
      if (method === 'GET' && s.includes('/contents/')) {
        return makeMockResponse(
          200,
          {
            sha: 'sha-remote-latest',
            encoding: 'base64',
            content: utf8ToBase64(JSON.stringify(remoteEnvelope)),
          },
          {etag: '"etag-remote-latest"'},
        );
      }
      throw new Error(`Unexpected fetch: ${method} ${s}`);
    });

    const cfg = makeTestConfig({lastSyncedSha: 'sha-stale-000', lastSyncedChecksum: '0'.repeat(64)});
    const pushRes = await pushToVault(cfg, 'ConflictPass#1', {
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(pushRes.status).toBe('conflict');
    if (pushRes.status === 'conflict') {
      expect(pushRes.conflict.remoteSha).toBe('sha-remote-latest');
      expect(pushRes.conflict.remoteMeta.deviceLabel).toBe('Laptop · Edge');
      expect(pushRes.conflict.localSummary.courses).toBe(1);
      expect(pushRes.conflict.remoteMeta.summary.courses).toBe(2);
    }
    // Local data must remain intact
    expect(
      await engine.readPersistedValue<Record<string, string>>(engine.STORAGE_KEYS.courseGrades, {}),
    ).toEqual({'m-21-elec': 'A+'});
  });

  it('performs domain-aware smart merge (grades, ID arrays by updatedAt, syllabi by course+prof)', async () => {
    const engine = await import('../utils/storageEngine');
    const localPayload: VaultPlaintextPayload = {
      app: 'SejongCareerOS',
      version: '10.0',
      exported_at: '2027-03-01T10:00:00.000Z',
      exported_origin: 'https://pc-a.example',
      data: {
        [engine.STORAGE_KEYS.courseGrades]: JSON.stringify({
          'm-21-elec': 'A0',
          'm-22-d1': 'A+',
        }),
        [engine.STORAGE_KEYS.starVault]: JSON.stringify([
          {id: 's1', headline: '구버전 STAR', updatedAt: '2027-02-20T00:00:00.000Z'},
          {id: 's-local-only', headline: '로컬 전용 STAR', updatedAt: '2027-03-01T09:00:00.000Z'},
        ]),
        [engine.STORAGE_KEYS.archive]: JSON.stringify([
          {id: 1, title: '로컬 경험 1', date: '2027-02-01'},
        ]),
        [engine.STORAGE_KEYS.clippedActivities]: JSON.stringify([
          {id: 'clip-local', title: '유드림 스크랩', clippedAt: '2027-03-01T08:00:00.000Z'},
        ]),
        [engine.STORAGE_KEYS.syllabusAnalyses]: JSON.stringify([
          {
            id: 'syl-local-1',
            courseCode: 'EE201',
            courseName: '전자회로1',
            professorName: '김전자',
            updatedAt: '2027-02-28T00:00:00.000Z',
            reviewLayer: {rawReviewsText: '로컬 에타 후기 메모', lastAnalyzedAt: null, synthesis: null},
            userMeta: {priority: '1순위', personalMemo: '로컬 개인 메모'},
            aiInsights: {
              expectedStyle: '',
              strategySummary: '',
              focusStudyAreas: [],
              preStudyChecklist: [{id: 'ck1', text: '다이오드 복습', done: true}],
              studyMethodTips: [],
            },
          },
        ]),
      },
    };

    const remotePayload: VaultPlaintextPayload = {
      app: 'SejongCareerOS',
      version: '10.0',
      exported_at: '2027-03-02T10:00:00.000Z', // Remote is newer
      exported_origin: 'https://pc-b.example',
      data: {
        [engine.STORAGE_KEYS.courseGrades]: JSON.stringify({
          'm-21-elec': 'A+', // Updated grade on remote (newer)
          'm-31-ec1': 'B+', // Added only on remote
        }),
        [engine.STORAGE_KEYS.starVault]: JSON.stringify([
          {id: 's1', headline: '최신 STAR (원격 수정)', updatedAt: '2027-03-02T09:00:00.000Z'},
          {id: 's-remote-only', headline: '원격 전용 STAR', updatedAt: '2027-03-02T08:00:00.000Z'},
        ]),
        [engine.STORAGE_KEYS.archive]: JSON.stringify([
          {id: 2, title: '원격 경험 2', date: '2027-03-02'},
        ]),
        [engine.STORAGE_KEYS.clippedActivities]: JSON.stringify([
          {id: 'clip-remote', title: '링커리어 스크랩', clippedAt: '2027-03-02T08:00:00.000Z'},
        ]),
        [engine.STORAGE_KEYS.syllabusAnalyses]: JSON.stringify([
          {
            id: 'syl-remote-99', // Different ID, same courseCode + professorName!
            courseCode: 'EE201',
            courseName: '전자회로1',
            professorName: '김전자',
            updatedAt: '2027-03-02T09:30:00.000Z',
            reviewLayer: {rawReviewsText: '', lastAnalyzedAt: null, synthesis: null},
            userMeta: {priority: '미지정', personalMemo: ''},
            aiInsights: {
              expectedStyle: '실무형',
              strategySummary: '최신 분석 요약',
              focusStudyAreas: [],
              preStudyChecklist: [{id: 'ck1', text: '다이오드 복습', done: false}],
              studyMethodTips: [],
            },
          },
        ]),
      },
    };

    const merged = mergeVaultPayloads(localPayload, remotePayload);
    const mergedGrades = JSON.parse(merged.data[engine.STORAGE_KEYS.courseGrades]);
    expect(mergedGrades).toEqual({
      'm-21-elec': 'A+',
      'm-22-d1': 'A+',
      'm-31-ec1': 'B+',
    });

    const mergedStars = JSON.parse(merged.data[engine.STORAGE_KEYS.starVault]) as Array<{
      id: string;
      headline: string;
    }>;
    expect(mergedStars).toHaveLength(3);
    expect(mergedStars.find((s) => s.id === 's1')?.headline).toBe('최신 STAR (원격 수정)');

    const mergedArchive = JSON.parse(merged.data[engine.STORAGE_KEYS.archive]) as Array<{id: number}>;
    expect(mergedArchive.map((a) => a.id).sort()).toEqual([1, 2]);

    const mergedClipped = JSON.parse(merged.data[engine.STORAGE_KEYS.clippedActivities]) as Array<{
      id: string;
    }>;
    expect(mergedClipped.map((c) => c.id).sort()).toEqual(['clip-local', 'clip-remote']);

    // Syllabus deduplicated by course+prof key while preserving local review text, memo, and checked item!
    const mergedSyllabi = JSON.parse(merged.data[engine.STORAGE_KEYS.syllabusAnalyses]);
    expect(mergedSyllabi).toHaveLength(1);
    expect(mergedSyllabi[0].aiInsights.strategySummary).toBe('최신 분석 요약');
    expect(mergedSyllabi[0].reviewLayer.rawReviewsText).toBe('로컬 에타 후기 메모');
    expect(mergedSyllabi[0].userMeta.personalMemo).toBe('로컬 개인 메모');
    expect(mergedSyllabi[0].userMeta.priority).toBe('1순위');
    expect(mergedSyllabi[0].aiInsights.preStudyChecklist[0].done).toBe(true);
  });

  it('strictly isolates sejong_cloud_sync_config_v1 & sejong_gemini_api_key_v1 from manual backup, snapshots, and restore', async () => {
    const storage = await import('../core/storage');
    const engine = await import('../utils/storageEngine');

    writeCloudSyncConfig({
      enabled: true,
      owner: 'private-owner',
      repo: 'private-vault',
      token: 'github_pat_NEVER_EXPORT_ME',
      rememberPassphrase: true,
      rememberedPassphrase: 'SUPER_SECRET_PASS',
    });
    mockLocalStorage.setItem(storage.API_KEY_STORAGE, 'AIzaSy-EXISTING-LOCAL-KEY');
    await engine.persistNow(storage.KEYS.courseGrades, {'m-21-elec': 'A+'});

    // 1. Excluded from ALLOWED_RESTORE_KEYS
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.CLOUD_SYNC_CONFIG_STORAGE)).toBe(false);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.API_KEY_STORAGE)).toBe(false);

    // 2. Excluded from sync & async manual backup payloads
    const syncBackup = storage.buildBackupPayloadSync();
    const asyncBackup = await storage.buildBackupPayloadAsync();
    expect(syncBackup.data[storage.CLOUD_SYNC_CONFIG_STORAGE]).toBeUndefined();
    expect(syncBackup.data[storage.API_KEY_STORAGE]).toBeUndefined();
    expect(asyncBackup.data[storage.CLOUD_SYNC_CONFIG_STORAGE]).toBeUndefined();
    expect(asyncBackup.data[storage.API_KEY_STORAGE]).toBeUndefined();

    // 3. Excluded from 3-slot snapshots & restore
    const snap = await engine.createSnapshot('격리 테스트 스냅샷');
    expect(snap.summary.courseGrades).toBe(1);

    // 4. Manual restore blocks attacker attempts to overwrite sync config or API key
    const diff = storage.computeBackupDiff({
      [storage.KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'B0'}),
      [storage.CLOUD_SYNC_CONFIG_STORAGE]: '{"token":"hijacked"}',
      [storage.API_KEY_STORAGE]: 'hijacked-api-key',
    });
    expect(diff.validKeyCount).toBe(1);
    expect(diff.ignoredKeyCount).toBe(2);

    storage.applyBackupRestore({
      app: 'SejongCareerOS',
      version: '10.0',
      data: {
        [storage.KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'B0'}),
        [storage.CLOUD_SYNC_CONFIG_STORAGE]: '{"token":"hijacked"}',
        [storage.API_KEY_STORAGE]: 'hijacked-api-key',
      },
    });
    expect(readCloudSyncConfig().token).toBe('github_pat_NEVER_EXPORT_ME');
    expect(mockLocalStorage.getItem(storage.API_KEY_STORAGE)).toBe('AIzaSy-EXISTING-LOCAL-KEY');
  });

  it('lists and restores Git Cloud Time Machine revisions and wipes shared PC local state safely', async () => {
    const engine = await import('../utils/storageEngine');
    const pastPayload: VaultPlaintextPayload = {
      app: 'SejongCareerOS',
      version: '10.0',
      exported_at: '2027-01-15T09:00:00.000Z',
      exported_origin: 'https://pc-a.example',
      data: {
        [engine.STORAGE_KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'A0'}),
      },
      _encryptedSecrets: {geminiApiKey: 'AIzaSy-SYNCED-WHEN-OPT-IN'},
    };
    const pastEnvelope = await encryptVaultEnvelope(pastPayload, 'TimeMachinePass#1', {
      deviceId: 'dev-a',
      deviceLabel: 'Windows · Chrome',
    });

    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.includes('/commits?')) {
        return makeMockResponse(200, [
          {
            sha: 'abcdef1234567890abcdef1234567890abcdef12',
            commit: {
              message: 'sync(vault): Windows · Chrome @ 2027-01-15 09:00Z',
              committer: {date: '2027-01-15T09:00:00Z'},
            },
          },
        ]);
      }
      if (s.includes('/contents/') && s.includes('ref=abcdef1234567890')) {
        return makeMockResponse(200, {
          sha: 'blob-sha-past',
          encoding: 'base64',
          content: utf8ToBase64(JSON.stringify(pastEnvelope)),
        });
      }
      throw new Error(`Unexpected URL: ${s}`);
    });

    const cfg = makeTestConfig({syncGeminiKey: true});
    const revs = await listCloudRevisions(cfg, 10, fetchMock as unknown as typeof fetch);
    expect(revs).toHaveLength(1);
    expect(revs[0].shortSha).toBe('abcdef1');
    expect(revs[0].deviceLabel).toBe('Windows · Chrome');

    const restored = await restoreCloudRevision(cfg, 'TimeMachinePass#1', revs[0].sha, {
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    expect(restored.ok).toBe(true);
    expect(restored.syncedGeminiKey).toBe('AIzaSy-SYNCED-WHEN-OPT-IN');
    expect(mockLocalStorage.getItem(engine.API_KEY_STORAGE)).toBe('AIzaSy-SYNCED-WHEN-OPT-IN');

    // Shared PC wipe cleans all local tokens, API keys, and domain data without remote calls
    writeCloudSyncConfig({enabled: true, token: 'secret-token', owner: 'u', repo: 'r'});
    await wipeLocalDeviceForSharedPc();
    expect(mockLocalStorage.getItem(engine.CLOUD_SYNC_CONFIG_STORAGE)).toBeNull();
    expect(mockLocalStorage.getItem(engine.API_KEY_STORAGE)).toBeNull();
    expect(mockLocalStorage.getItem(engine.STORAGE_KEYS.courseGrades)).toBeNull();
  });
});
