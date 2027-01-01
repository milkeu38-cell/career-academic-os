import type {
  MainTabId,
  StorageSnapshotMeta,
  StorageSnapshotSummary,
  ThemeMode,
} from '../types/domain';

export const STORAGE_KEYS = {
  profile: 'sejong_career_profile_v1',
  checklist: 'sejong_career_checklist_v1',
  customRoadmap: 'sejong_career_custom_roadmap_v1',
  archive: 'sejong_career_archive_v1',
  dday: 'sejong_career_dday_v1',
  takenCourses: 'sejong_career_taken_courses_v1',
  customCourses: 'sejong_career_custom_courses_v1',
  courseGrades: 'sejong_career_course_grades_v1',
  academicMeta: 'sejong_career_academic_meta_v1',
  labBookmarks: 'sejong_career_lab_bookmarks_v1',
  appTracker: 'sejong_career_app_tracker_v1',
  simConfig: 'sejong_career_semester_overrides_v1',
  starVault: 'sejong_career_star_vault_v1',
  syllabusAnalyses: 'sejong_syllabus_analyses_v1',
  // Wave 1 / v10.0 domain keys
  clippedActivities: 'sejong_career_clipped_activities_v1',
  competencyAxes: 'sejong_career_competency_axes_v1',
  routineTracker: 'sejong_career_routine_tracker_v1',
  internshipPlan: 'sejong_career_internship_plan_v1',
} as const;

export const API_KEY_STORAGE = 'sejong_gemini_api_key_v1';
export const CLOUD_SYNC_CONFIG_STORAGE = 'sejong_cloud_sync_config_v1';
export const CLOUD_SYNC_SESSION_PASS_STORAGE = 'sejong_cloud_sync_session_pass_v1';
export const AI_HISTORY_STORAGE = 'sejong_ai_history_v1';
export const BOOT_PREFS_STORAGE = 'sejong_ui_boot_prefs_v1';
const FALLBACK_SNAPSHOTS_KEY = 'sejong_career_snapshots_fallback_v1';
const IDB_MIGRATION_MARKER_KEY = '__idb_migrated_v10__';

export function isExcludedSecretKey(key: string): boolean {
  return key === API_KEY_STORAGE || key === CLOUD_SYNC_CONFIG_STORAGE;
}

export const ALLOWED_RESTORE_KEYS = new Set<string>([
  ...Object.values(STORAGE_KEYS),
  AI_HISTORY_STORAGE,
]);

export const DEFAULT_DB_NAME = 'CareerAcademicOS_v10';
export const DB_VERSION = 1;
export const KV_STORE = 'kv';
export const SNAPSHOT_STORE = 'snapshots';
export const MAX_SNAPSHOT_SLOTS = 3;
export const DEFAULT_DEBOUNCE_MS = 300;

export const VALID_COLOR_MODES: readonly ThemeMode[] = ['dark', 'dark-soft', 'light'] as const;

export const COLOR_MODE_LABELS: Record<ThemeMode, string> = {
  dark: '다크 · 선명',
  'dark-soft': '다크 · 소프트',
  light: '라이트',
};

export function isValidColorMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'dark-soft' || value === 'light';
}

export function getNextColorMode(current: ThemeMode): ThemeMode {
  if (current === 'dark') return 'dark-soft';
  if (current === 'dark-soft') return 'light';
  return 'dark';
}

export function getThemeColorMetaHex(mode: ThemeMode): string {
  if (mode === 'light') return '#F2F4F7';
  if (mode === 'dark-soft') return '#141418';
  return '#121316';
}

export interface BootPrefs {
  colorMode?: ThemeMode;
  activeTab?: MainTabId;
  sidebarCollapsed?: boolean;
  geminiModel?: string;
}

interface KvRecord {
  key: string;
  value: string;
  updatedAt: string;
}

interface StoredSnapshotRecord extends StorageSnapshotMeta {
  data: Record<string, string>;
  orderSeq: number;
}

export interface StorageInitResult {
  backend: 'indexeddb' | 'localstorage';
  migratedKeys: number;
  hydratedData: Record<string, string>;
}

export interface RestoreSnapshotResult {
  ok: boolean;
  restoredKeys: number;
  snapshot?: StorageSnapshotMeta;
  data?: Record<string, string>;
}

let activeDbName = DEFAULT_DB_NAME;
let dbPromise: Promise<IDBDatabase | null> | null = null;
let idbUnavailable = false;
let snapshotSeq = 0;

export interface StorageChangeEvent {
  key: string;
  source: 'write' | 'delete' | 'restore';
}

export type StorageChangeListener = (event: StorageChangeEvent) => void;

// In-memory mirror guarantees lossless reads/exports even when localStorage exceeds 5MB quota
const memoryMirror = new Map<string, string>();
const pendingWrites = new Map<string, {raw: string; timer: ReturnType<typeof setTimeout>}>();
let fallbackMemorySnapshots: StoredSnapshotRecord[] = [];
const changeListeners = new Set<StorageChangeListener>();
let changeSuppressDepth = 0;

function emitStorageChange(key: string, source: 'write' | 'delete' | 'restore'): void {
  if (changeSuppressDepth > 0) return;
  if (isExcludedSecretKey(key) || !ALLOWED_RESTORE_KEYS.has(key)) return;
  for (const listener of Array.from(changeListeners)) {
    try {
      listener({key, source});
    } catch {
      // Isolate faulty listener
    }
  }
}

export function subscribeStorageChanges(listener: StorageChangeListener): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

export async function runWithStorageChangeSuppressed<T>(
  fn: () => Promise<T> | T,
): Promise<T> {
  changeSuppressDepth += 1;
  try {
    return await fn();
  } finally {
    changeSuppressDepth = Math.max(0, changeSuppressDepth - 1);
  }
}

export function isIndexedDbAvailable(): boolean {
  if (idbUnavailable) return false;
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null && typeof indexedDB.open === 'function';
  } catch {
    return false;
  }
}

export function readBootPrefs(): BootPrefs {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(BOOT_PREFS_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<BootPrefs>;
    const prefs: BootPrefs = {};
    if (isValidColorMode(parsed.colorMode)) {
      prefs.colorMode = parsed.colorMode;
    }
    if (
      parsed.activeTab &&
      (['os', 'explore', 'academy', 'activity', 'ai'] as const).includes(parsed.activeTab)
    ) {
      prefs.activeTab = parsed.activeTab;
    }
    if (typeof parsed.sidebarCollapsed === 'boolean') {
      prefs.sidebarCollapsed = parsed.sidebarCollapsed;
    }
    if (typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()) {
      prefs.geminiModel = parsed.geminiModel.trim();
    }
    return prefs;
  } catch {
    return {};
  }
}

export function resolveInitialColorMode(): ThemeMode {
  const boot = readBootPrefs();
  if (isValidColorMode(boot.colorMode)) {
    return boot.colorMode;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const rawProfile = localStorage.getItem(STORAGE_KEYS.profile);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as {_uiPrefs?: {colorMode?: unknown}};
        if (isValidColorMode(parsed?._uiPrefs?.colorMode)) {
          return parsed._uiPrefs.colorMode;
        }
      }
    }
  } catch {
    // ignore malformed profile JSON
  }
  return 'dark';
}

export function writeBootPrefs(patch: Partial<BootPrefs>): BootPrefs {
  const next: BootPrefs = {...readBootPrefs(), ...patch};
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BOOT_PREFS_STORAGE, JSON.stringify(next));
    }
  } catch {
    // ignore boot pref write errors in restricted storage
  }
  return next;
}

function safeLocalGet(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, raw: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, raw);
    return true;
  } catch {
    return false;
  }
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(activeDbName, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KV_STORE)) {
          db.createObjectStore(KV_STORE, {keyPath: 'key'});
        }
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, {keyPath: 'id'});
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        idbUnavailable = true;
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      idbUnavailable = true;
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function idbTransactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

async function idbPutKvBatch(entries: Array<{key: string; value: string}>): Promise<boolean> {
  if (!entries.length) return true;
  const db = await openDatabase();
  if (!db) return false;
  try {
    const tx = db.transaction(KV_STORE, 'readwrite');
    const store = tx.objectStore(KV_STORE);
    const now = new Date().toISOString();
    for (const item of entries) {
      const rec: KvRecord = {key: item.key, value: item.value, updatedAt: now};
      store.put(rec);
    }
    await idbTransactionDone(tx);
    return true;
  } catch {
    return false;
  }
}

async function idbDeleteKvBatch(keys: string[]): Promise<boolean> {
  if (!keys.length) return true;
  const db = await openDatabase();
  if (!db) return false;
  try {
    const tx = db.transaction(KV_STORE, 'readwrite');
    const store = tx.objectStore(KV_STORE);
    for (const key of keys) {
      store.delete(key);
    }
    await idbTransactionDone(tx);
    return true;
  } catch {
    return false;
  }
}

async function idbGetAllKv(): Promise<Record<string, string> | null> {
  const db = await openDatabase();
  if (!db) return null;
  try {
    const tx = db.transaction(KV_STORE, 'readonly');
    const store = tx.objectStore(KV_STORE);
    const rows = await idbRequest<KvRecord[]>(store.getAll());
    const map: Record<string, string> = {};
    for (const row of rows || []) {
      if (row && typeof row.key === 'string' && typeof row.value === 'string') {
        map[row.key] = row.value;
      }
    }
    return map;
  } catch {
    return null;
  }
}

export function getMirroredRaw(key: string): string | null {
  if (memoryMirror.has(key)) return memoryMirror.get(key) ?? null;
  return safeLocalGet(key);
}

export function setMirroredRaw(key: string, raw: string): void {
  if (isExcludedSecretKey(key)) return;
  memoryMirror.set(key, raw);
}

export function deleteMirroredRaw(key: string): void {
  memoryMirror.delete(key);
}

function serializeValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export function schedulePersist(
  key: string,
  value: unknown,
  delayMs = DEFAULT_DEBOUNCE_MS,
): void {
  if (isExcludedSecretKey(key) || !ALLOWED_RESTORE_KEYS.has(key)) return;
  const raw = serializeValue(value);
  memoryMirror.set(key, raw);

  const existing = pendingWrites.get(key);
  if (existing) clearTimeout(existing.timer);

  const timer = setTimeout(() => {
    pendingWrites.delete(key);
    void persistRawToBackend(key, raw);
  }, Math.max(0, delayMs));

  pendingWrites.set(key, {raw, timer});
  emitStorageChange(key, 'write');
}

async function persistRawToBackend(key: string, raw: string): Promise<boolean> {
  const okIdb = await idbPutKvBatch([{key, value: raw}]);
  if (okIdb) return true;
  return safeLocalSet(key, raw);
}

export async function persistNow(key: string, value: unknown): Promise<boolean> {
  if (isExcludedSecretKey(key) || !ALLOWED_RESTORE_KEYS.has(key)) return false;
  const raw = serializeValue(value);
  memoryMirror.set(key, raw);

  const existing = pendingWrites.get(key);
  if (existing) {
    clearTimeout(existing.timer);
    pendingWrites.delete(key);
  }

  const okIdb = await idbPutKvBatch([{key, value: raw}]);
  const okLocal = safeLocalSet(key, raw);
  emitStorageChange(key, 'write');
  return okIdb || okLocal;
}

export async function removePersistedKey(key: string): Promise<void> {
  const existing = pendingWrites.get(key);
  if (existing) {
    clearTimeout(existing.timer);
    pendingWrites.delete(key);
  }
  memoryMirror.delete(key);
  safeLocalRemove(key);
  await idbDeleteKvBatch([key]);
  emitStorageChange(key, 'delete');
}

export async function flushPendingWrites(): Promise<void> {
  if (pendingWrites.size === 0) return;
  const batch: Array<{key: string; value: string}> = [];
  for (const [key, entry] of pendingWrites.entries()) {
    clearTimeout(entry.timer);
    batch.push({key, value: entry.raw});
  }
  pendingWrites.clear();

  const okIdb = await idbPutKvBatch(batch);
  if (!okIdb) {
    for (const item of batch) {
      safeLocalSet(item.key, item.value);
    }
  }
}

export async function readPersistedValue<T>(key: string, fallback: T): Promise<T> {
  if (memoryMirror.has(key)) {
    try {
      return JSON.parse(memoryMirror.get(key) as string) as T;
    } catch {
      return fallback;
    }
  }

  const db = await openDatabase();
  if (db) {
    try {
      const tx = db.transaction(KV_STORE, 'readonly');
      const rec = await idbRequest<KvRecord | undefined>(tx.objectStore(KV_STORE).get(key));
      if (rec && typeof rec.value === 'string') {
        memoryMirror.set(key, rec.value);
        return JSON.parse(rec.value) as T;
      }
    } catch {
      // fall through to localStorage
    }
  }

  const localRaw = safeLocalGet(key);
  if (localRaw !== null) {
    try {
      return JSON.parse(localRaw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export async function initStorageEngine(options?: {
  dbName?: string;
}): Promise<StorageInitResult> {
  if (options?.dbName && options.dbName !== activeDbName) {
    activeDbName = options.dbName;
    dbPromise = null;
    idbUnavailable = false;
  }

  const kvAll = await idbGetAllKv();
  if (!kvAll) {
    // Fallback mode: hydrate memoryMirror from localStorage
    const fallbackData: Record<string, string> = {};
    for (const key of ALLOWED_RESTORE_KEYS) {
      const raw = safeLocalGet(key);
      if (raw !== null) {
        memoryMirror.set(key, raw);
        fallbackData[key] = raw;
      }
    }
    return {
      backend: 'localstorage',
      migratedKeys: 0,
      hydratedData: fallbackData,
    };
  }

  let migratedKeys = 0;
  const alreadyMigrated = kvAll[IDB_MIGRATION_MARKER_KEY] === '1';

  if (!alreadyMigrated) {
    const toMigrate: Array<{key: string; value: string}> = [];
    for (const key of ALLOWED_RESTORE_KEYS) {
      if (isExcludedSecretKey(key)) continue;
      if (kvAll[key] !== undefined) continue;
      const localRaw = safeLocalGet(key);
      if (localRaw !== null) {
        toMigrate.push({key, value: localRaw});
        kvAll[key] = localRaw;
        migratedKeys++;
      }
    }
    toMigrate.push({key: IDB_MIGRATION_MARKER_KEY, value: '1'});
    await idbPutKvBatch(toMigrate);
  }

  const hydratedData: Record<string, string> = {};
  for (const key of ALLOWED_RESTORE_KEYS) {
    if (isExcludedSecretKey(key)) continue;
    const idbVal = kvAll[key];
    const localVal = safeLocalGet(key);
    const chosen = idbVal !== undefined ? idbVal : localVal;
    if (chosen !== null && chosen !== undefined) {
      memoryMirror.set(key, chosen);
      hydratedData[key] = chosen;
    }
  }

  return {
    backend: 'indexeddb',
    migratedKeys,
    hydratedData,
  };
}

export async function getAllPersistedData(): Promise<Record<string, string>> {
  await flushPendingWrites();
  const merged: Record<string, string> = {};

  for (const key of ALLOWED_RESTORE_KEYS) {
    if (isExcludedSecretKey(key)) continue;
    const localRaw = safeLocalGet(key);
    if (localRaw !== null) merged[key] = localRaw;
  }

  const kvAll = await idbGetAllKv();
  if (kvAll) {
    for (const key of ALLOWED_RESTORE_KEYS) {
      if (isExcludedSecretKey(key)) continue;
      if (kvAll[key] !== undefined) merged[key] = kvAll[key];
    }
  }

  for (const [key, raw] of memoryMirror.entries()) {
    if (!isExcludedSecretKey(key) && ALLOWED_RESTORE_KEYS.has(key)) {
      merged[key] = raw;
    }
  }

  return merged;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function computeSnapshotSummary(data: Record<string, string>): StorageSnapshotSummary {
  const grades = safeJsonParse<Record<string, string>>(data[STORAGE_KEYS.courseGrades], {});
  const archive = safeJsonParse<unknown[]>(data[STORAGE_KEYS.archive], []);
  const starVault = safeJsonParse<unknown[]>(data[STORAGE_KEYS.starVault], []);
  const tracker = safeJsonParse<Record<string, {status?: string; memo?: string}>>(
    data[STORAGE_KEYS.appTracker],
    {},
  );
  const syllabi = safeJsonParse<unknown[]>(data[STORAGE_KEYS.syllabusAnalyses], []);
  const clipped = safeJsonParse<unknown[]>(data[STORAGE_KEYS.clippedActivities], []);

  return {
    courseGrades:
      grades && typeof grades === 'object' && !Array.isArray(grades)
        ? Object.values(grades).filter((v) => Boolean(v)).length
        : 0,
    archive: Array.isArray(archive) ? archive.length : 0,
    starVault: Array.isArray(starVault) ? starVault.length : 0,
    appTracker:
      tracker && typeof tracker === 'object' && !Array.isArray(tracker)
        ? Object.values(tracker).filter((e) => e && (e.status || e.memo)).length
        : 0,
    syllabusAnalyses: Array.isArray(syllabi) ? syllabi.length : 0,
    clippedActivities: Array.isArray(clipped) ? clipped.length : 0,
  };
}

function toSnapshotMeta(rec: StoredSnapshotRecord): StorageSnapshotMeta {
  return {
    id: rec.id,
    createdAt: rec.createdAt,
    reason: rec.reason,
    summary: rec.summary,
    keyCount: rec.keyCount,
    byteSize: rec.byteSize,
  };
}

function readFallbackSnapshots(): StoredSnapshotRecord[] {
  const raw = safeLocalGet(FALLBACK_SNAPSHOTS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as StoredSnapshotRecord[];
      if (Array.isArray(parsed)) {
        fallbackMemorySnapshots = parsed;
        return parsed;
      }
    } catch {
      // ignore corrupted fallback snapshot
    }
  }
  return [...fallbackMemorySnapshots];
}

function writeFallbackSnapshots(list: StoredSnapshotRecord[]): void {
  fallbackMemorySnapshots = list;
  safeLocalSet(FALLBACK_SNAPSHOTS_KEY, JSON.stringify(list));
}

async function readAllSnapshotsRaw(): Promise<StoredSnapshotRecord[]> {
  const db = await openDatabase();
  if (!db) {
    return readFallbackSnapshots().sort((a, b) => b.orderSeq - a.orderSeq);
  }
  try {
    const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
    const rows = await idbRequest<StoredSnapshotRecord[]>(tx.objectStore(SNAPSHOT_STORE).getAll());
    return (rows || []).sort(
      (a, b) => (b.orderSeq || 0) - (a.orderSeq || 0) || b.createdAt.localeCompare(a.createdAt),
    );
  } catch {
    return readFallbackSnapshots().sort((a, b) => b.orderSeq - a.orderSeq);
  }
}

export async function createSnapshot(
  reason: string,
  dataOverride?: Record<string, unknown>,
): Promise<StorageSnapshotMeta> {
  await flushPendingWrites();

  const rawData: Record<string, string> = {};
  if (dataOverride) {
    for (const [k, v] of Object.entries(dataOverride)) {
      if (isExcludedSecretKey(k) || !ALLOWED_RESTORE_KEYS.has(k)) continue;
      if (v === null || v === undefined) continue;
      rawData[k] = serializeValue(v);
    }
  } else {
    Object.assign(rawData, await getAllPersistedData());
  }

  const nowIso = new Date().toISOString();
  snapshotSeq += 1;
  const serializedPayload = JSON.stringify(rawData);
  const record: StoredSnapshotRecord = {
    id: `snap-${Date.now()}-${snapshotSeq}`,
    createdAt: nowIso,
    reason: String(reason || '자동 백업 스냅샷').trim(),
    summary: computeSnapshotSummary(rawData),
    keyCount: Object.keys(rawData).length,
    byteSize: serializedPayload.length,
    data: rawData,
    orderSeq: Date.now() * 1000 + (snapshotSeq % 1000),
  };

  const db = await openDatabase();
  if (db) {
    try {
      const existing = await readAllSnapshotsRaw();
      const kept = [record, ...existing].slice(0, MAX_SNAPSHOT_SLOTS);
      const removedIds = existing
        .filter((old) => !kept.some((k) => k.id === old.id))
        .map((old) => old.id);

      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      const store = tx.objectStore(SNAPSHOT_STORE);
      store.put(record);
      for (const delId of removedIds) {
        store.delete(delId);
      }
      await idbTransactionDone(tx);
      return toSnapshotMeta(record);
    } catch {
      // fall through to fallback
    }
  }

  const existingFallback = readFallbackSnapshots();
  const nextFallback = [record, ...existingFallback]
    .sort((a, b) => b.orderSeq - a.orderSeq)
    .slice(0, MAX_SNAPSHOT_SLOTS);
  writeFallbackSnapshots(nextFallback);
  return toSnapshotMeta(record);
}

export async function listSnapshots(): Promise<StorageSnapshotMeta[]> {
  const rows = await readAllSnapshotsRaw();
  return rows.slice(0, MAX_SNAPSHOT_SLOTS).map(toSnapshotMeta);
}

export async function deleteSnapshot(id: string): Promise<boolean> {
  const db = await openDatabase();
  if (db) {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).delete(id);
      await idbTransactionDone(tx);
      return true;
    } catch {
      // fall through
    }
  }
  const list = readFallbackSnapshots();
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) return false;
  writeFallbackSnapshots(next);
  return true;
}

export async function restoreSnapshot(id: string): Promise<RestoreSnapshotResult> {
  await flushPendingWrites();
  const rows = await readAllSnapshotsRaw();
  const target = rows.find((s) => s.id === id);
  if (!target) {
    return {ok: false, restoredKeys: 0};
  }

  const toWrite: Array<{key: string; value: string}> = [];
  const toDelete: string[] = [];

  for (const key of ALLOWED_RESTORE_KEYS) {
    if (isExcludedSecretKey(key)) continue;
    if (Object.prototype.hasOwnProperty.call(target.data, key)) {
      const raw = target.data[key];
      toWrite.push({key, value: raw});
      memoryMirror.set(key, raw);
      safeLocalSet(key, raw);
    } else {
      toDelete.push(key);
      memoryMirror.delete(key);
      safeLocalRemove(key);
    }
  }

  await idbPutKvBatch(toWrite);
  await idbDeleteKvBatch(toDelete);
  emitStorageChange(STORAGE_KEYS.profile, 'restore');

  return {
    ok: true,
    restoredKeys: toWrite.length,
    snapshot: toSnapshotMeta(target),
    data: {...target.data},
  };
}

export async function applyAllDomainData(
  incomingData: Record<string, unknown>,
  options?: {suppressEvents?: boolean},
): Promise<Record<string, string>> {
  const exec = async () => {
    await flushPendingWrites();
    const toWrite: Array<{key: string; value: string}> = [];
    const toDelete: string[] = [];
    const applied: Record<string, string> = {};

    for (const key of ALLOWED_RESTORE_KEYS) {
      if (isExcludedSecretKey(key)) continue;
      if (
        Object.prototype.hasOwnProperty.call(incomingData, key) &&
        incomingData[key] !== null &&
        incomingData[key] !== undefined
      ) {
        const raw = serializeValue(incomingData[key]);
        toWrite.push({key, value: raw});
        applied[key] = raw;
        memoryMirror.set(key, raw);
        safeLocalSet(key, raw);
      } else {
        toDelete.push(key);
        memoryMirror.delete(key);
        safeLocalRemove(key);
      }
    }

    await idbPutKvBatch(toWrite);
    await idbDeleteKvBatch(toDelete);
    return applied;
  };

  if (options?.suppressEvents) {
    return runWithStorageChangeSuppressed(exec);
  }
  const applied = await exec();
  emitStorageChange(STORAGE_KEYS.profile, 'restore');
  return applied;
}

export async function wipeAllLocalStorageData(): Promise<void> {
  await runWithStorageChangeSuppressed(async () => {
    for (const entry of pendingWrites.values()) {
      clearTimeout(entry.timer);
    }
    pendingWrites.clear();
    memoryMirror.clear();
    fallbackMemorySnapshots = [];

    for (const key of ALLOWED_RESTORE_KEYS) {
      safeLocalRemove(key);
    }
    safeLocalRemove(API_KEY_STORAGE);
    safeLocalRemove(CLOUD_SYNC_CONFIG_STORAGE);
    safeLocalRemove(BOOT_PREFS_STORAGE);
    safeLocalRemove(FALLBACK_SNAPSHOTS_KEY);

    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(CLOUD_SYNC_SESSION_PASS_STORAGE);
      }
    } catch {
      // ignore sessionStorage restrictions
    }

    const db = await openDatabase();
    if (db) {
      try {
        const tx = db.transaction([KV_STORE, SNAPSHOT_STORE], 'readwrite');
        tx.objectStore(KV_STORE).clear();
        tx.objectStore(SNAPSHOT_STORE).clear();
        await idbTransactionDone(tx);
      } catch {
        // ignore IDB wipe failure
      }
    }
  });
}

export function resetStorageEngineForTests(): void {
  for (const entry of pendingWrites.values()) {
    clearTimeout(entry.timer);
  }
  pendingWrites.clear();
  memoryMirror.clear();
  fallbackMemorySnapshots = [];
  changeListeners.clear();
  changeSuppressDepth = 0;
  dbPromise = null;
  idbUnavailable = false;
  activeDbName = DEFAULT_DB_NAME;
  snapshotSeq = 0;
}
