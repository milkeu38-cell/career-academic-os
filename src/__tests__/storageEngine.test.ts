import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  normalizeClippedActivities,
  normalizeInternshipPlan,
  normalizeRoutineTracker,
} from '../core/storage';

function createMemoryStorage(options?: {throwQuotaOnSet?: boolean}): Storage {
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
      if (options?.throwQuotaOnSet) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      store.set(key, String(value));
    },
  };
}

/** Lightweight in-memory IndexedDB mock implementing the subset used by storageEngine.ts */
function createMockIndexedDb() {
  const dbs = new Map<string, Map<string, Map<string, unknown>>>();

  function makeReq<T>(executor: () => T): IDBRequest<T> {
    const req = {
      result: undefined as unknown as T,
      error: null as DOMException | null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
    } as unknown as IDBRequest<T>;
    queueMicrotask(() => {
      try {
        (req as {result: T}).result = executor();
        req.onsuccess?.({target: req} as unknown as Event);
      } catch (err) {
        (req as {error: unknown}).error = err;
        req.onerror?.({target: req} as unknown as Event);
      }
    });
    return req;
  }

  return {
    open(name: string) {
      const openReq = {
        result: null as unknown as IDBDatabase,
        error: null,
        onupgradeneeded: null as ((ev: IDBVersionChangeEvent) => void) | null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onblocked: null as ((ev: Event) => void) | null,
      } as unknown as IDBOpenDBRequest;

      queueMicrotask(() => {
        const isNew = !dbs.has(name);
        const storesMap = dbs.get(name) ?? new Map<string, Map<string, unknown>>();
        dbs.set(name, storesMap);

        const db = {
          objectStoreNames: {
            contains(storeName: string) {
              return storesMap.has(storeName);
            },
          },
          createObjectStore(storeName: string) {
            if (!storesMap.has(storeName)) storesMap.set(storeName, new Map());
            return {} as IDBObjectStore;
          },
          transaction(storeName: string) {
            const storeData = storesMap.get(storeName) ?? new Map<string, unknown>();
            const tx = {
              oncomplete: null as ((ev: Event) => void) | null,
              onerror: null as ((ev: Event) => void) | null,
              onabort: null as ((ev: Event) => void) | null,
              objectStore() {
                return {
                  put(record: Record<string, unknown>) {
                    const key = String(record.key ?? record.id);
                    storeData.set(key, structuredClone(record));
                    return makeReq(() => key);
                  },
                  delete(key: string) {
                    storeData.delete(String(key));
                    return makeReq(() => undefined);
                  },
                  get(key: string) {
                    return makeReq(() => {
                      const found = storeData.get(String(key));
                      return found === undefined ? undefined : structuredClone(found);
                    });
                  },
                  getAll() {
                    return makeReq(() =>
                      Array.from(storeData.values()).map((v) => structuredClone(v)),
                    );
                  },
                } as unknown as IDBObjectStore;
              },
            } as unknown as IDBTransaction;
            setTimeout(() => {
              tx.oncomplete?.({target: tx} as unknown as Event);
            }, 0);
            return tx;
          },
          close() {
            // noop
          },
          onversionchange: null,
        } as unknown as IDBDatabase;

        (openReq as {result: IDBDatabase}).result = db;
        if (isNew) {
          openReq.onupgradeneeded?.({target: openReq} as unknown as IDBVersionChangeEvent);
        }
        openReq.onsuccess?.({target: openReq} as unknown as Event);
      });

      return openReq;
    },
  } as unknown as IDBFactory;
}

describe('v10.0 IndexedDB Hybrid Storage Engine & 3-Slot Auto-Snapshot', () => {
  let mockLocalStorage: Storage;

  beforeEach(() => {
    vi.resetModules();
    mockLocalStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', mockLocalStorage);
  });

  afterEach(async () => {
    const engine = await import('../utils/storageEngine');
    engine.resetStorageEngineForTests();
    vi.unstubAllGlobals();
  });

  it('migrates localStorage data into IndexedDB once without exposing API key and keeps originals intact', async () => {
    vi.stubGlobal('indexedDB', createMockIndexedDb());
    const engine = await import('../utils/storageEngine');

    mockLocalStorage.setItem(engine.STORAGE_KEYS.courseGrades, JSON.stringify({'m-21-elec': 'A+'}));
    mockLocalStorage.setItem(engine.STORAGE_KEYS.starVault, JSON.stringify([{id: 'st-1', headline: 'RCA'}]));
    mockLocalStorage.setItem(engine.API_KEY_STORAGE, 'secret-gemini-key');

    const init1 = await engine.initStorageEngine({dbName: 'TestDB_Migration'});
    expect(init1.backend).toBe('indexeddb');
    expect(init1.migratedKeys).toBe(2);
    expect(init1.hydratedData[engine.STORAGE_KEYS.courseGrades]).toContain('A+');
    expect(init1.hydratedData[engine.API_KEY_STORAGE]).toBeUndefined();

    // Originals in localStorage remain untouched
    expect(mockLocalStorage.getItem(engine.STORAGE_KEYS.courseGrades)).toContain('A+');
    expect(mockLocalStorage.getItem(engine.API_KEY_STORAGE)).toBe('secret-gemini-key');

    // Second init does not re-migrate
    const init2 = await engine.initStorageEngine({dbName: 'TestDB_Migration'});
    expect(init2.migratedKeys).toBe(0);
  });

  it('persists debounced writes to IndexedDB even when localStorage throws QuotaExceededError', async () => {
    vi.stubGlobal('indexedDB', createMockIndexedDb());
    const quotaStorage = createMemoryStorage({throwQuotaOnSet: true});
    vi.stubGlobal('localStorage', quotaStorage);

    const engine = await import('../utils/storageEngine');
    const storage = await import('../core/storage');

    const init = await engine.initStorageEngine({dbName: 'TestDB_Quota'});
    expect(init.backend).toBe('indexeddb');

    const bulky = Array.from({length: 50}, (_, i) => ({
      id: `syl-${i}`,
      courseName: `전자회로${i}`,
      professorName: `교수${i}`,
    }));
    const wrote = storage.writeJson(storage.KEYS.syllabusAnalyses, bulky);
    expect(wrote).toBe(true);

    await engine.flushPendingWrites();
    const persisted = await engine.readPersistedValue<typeof bulky>(storage.KEYS.syllabusAnalyses, []);
    expect(persisted).toHaveLength(50);

    const backup = await storage.buildBackupPayloadAsync();
    expect(backup.version).toBe('10.0');
    expect(backup.data[storage.API_KEY_STORAGE]).toBeUndefined();
    expect(JSON.parse(backup.data[storage.KEYS.syllabusAnalyses])).toHaveLength(50);
  });

  it('enforces max 3 snapshot slots and performs lossless point-in-time rollback without touching API key', async () => {
    vi.stubGlobal('indexedDB', createMockIndexedDb());
    const engine = await import('../utils/storageEngine');
    await engine.initStorageEngine({dbName: 'TestDB_Snapshots'});

    mockLocalStorage.setItem(engine.API_KEY_STORAGE, 'keep-my-api-key');

    await engine.persistNow(engine.STORAGE_KEYS.courseGrades, {'m-21-elec': 'B0'});
    const s1 = await engine.createSnapshot('스냅샷 1');

    await engine.persistNow(engine.STORAGE_KEYS.courseGrades, {'m-21-elec': 'B+', 'm-22-d1': 'A0'});
    const s2 = await engine.createSnapshot('스냅샷 2');

    await engine.persistNow(engine.STORAGE_KEYS.courseGrades, {'m-21-elec': 'A0', 'm-22-d1': 'A0', 'm-31-ec1': 'A+'});
    const s3 = await engine.createSnapshot('스냅샷 3');

    await engine.persistNow(engine.STORAGE_KEYS.courseGrades, {'m-21-elec': 'F'});
    const s4 = await engine.createSnapshot('스냅샷 4');

    const listed = await engine.listSnapshots();
    expect(listed).toHaveLength(3);
    expect(listed.map((s) => s.id)).toEqual([s4.id, s3.id, s2.id]);
    expect(listed.some((s) => s.id === s1.id)).toBe(false);
    expect(s3.summary.courseGrades).toBe(3);

    // Mutate further then rollback to s2
    await engine.persistNow(engine.STORAGE_KEYS.courseGrades, {});
    const restored = await engine.restoreSnapshot(s2.id);
    expect(restored.ok).toBe(true);
    expect(
      await engine.readPersistedValue<Record<string, string>>(engine.STORAGE_KEYS.courseGrades, {}),
    ).toEqual({'m-21-elec': 'B+', 'm-22-d1': 'A0'});
    expect(mockLocalStorage.getItem(engine.API_KEY_STORAGE)).toBe('keep-my-api-key');
  });

  it('gracefully falls back to localStorage when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const engine = await import('../utils/storageEngine');

    const init = await engine.initStorageEngine();
    expect(init.backend).toBe('localstorage');

    await engine.persistNow(engine.STORAGE_KEYS.archive, [{id: 1, title: 'KANC 실습'}]);
    const snap = await engine.createSnapshot('폴백 스냅샷');
    expect(snap.summary.archive).toBe(1);

    await engine.persistNow(engine.STORAGE_KEYS.archive, []);
    const rollback = await engine.restoreSnapshot(snap.id);
    expect(rollback.ok).toBe(true);
    expect(await engine.readPersistedValue<unknown[]>(engine.STORAGE_KEYS.archive, [])).toHaveLength(1);
  });

  it('handles sync boot prefs and Wave 2 schema normalizers including monthly jobda auto-reset', async () => {
    const engine = await import('../utils/storageEngine');
    engine.writeBootPrefs({colorMode: 'dark', activeTab: 'academy'});
    expect(engine.readBootPrefs()).toEqual({colorMode: 'dark', activeTab: 'academy'});

    const rolled = normalizeRoutineTracker(
      {
        jobdaMonthlyCount: {
          monthKey: '2026-12',
          count: 3,
          target: 4,
          history: [],
        },
        dismissedSeasonAlerts: {'semicon-2027': '2026-12-30T00:00:00.000Z'},
      },
      new Date('2027-01-05T09:00:00+09:00'),
    );
    expect(rolled.jobdaMonthlyCount.monthKey).toBe('2027-01');
    expect(rolled.jobdaMonthlyCount.count).toBe(0);
    expect(rolled.jobdaMonthlyCount.history).toHaveLength(1);
    expect(rolled.jobdaMonthlyCount.history[0]).toMatchObject({monthKey: '2026-12', count: 3});

    const internPlan = normalizeInternshipPlan({
      channel: 'external_self',
      durationType: '16w',
      credits: 12,
      fourChecks: {creditRecognitionVerified: true},
    });
    expect(internPlan.channel).toBe('external_self');
    expect(internPlan.credits).toBe(12);
    expect(internPlan.fourChecks.creditRecognitionVerified).toBe(true);
    expect(internPlan.fourChecks.professorAdvisorApproved).toBe(false);

    const clipped = normalizeClippedActivities([
      {id: 'clip-1', title: '링커리어 인턴 클립', category: '장비/현장', source: '링커리어', deadline: '2027-02-01', summary: '요약'},
      {invalid: true},
    ]);
    expect(clipped).toHaveLength(1);
    expect(clipped[0].isUserClipped).toBe(true);
  });
});
