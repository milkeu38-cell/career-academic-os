import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {csvSafeCell, safeUrl} from '../core/utils';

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

describe('v8.0 Storage Migrator, Dirty Tracking, Backup Diff & Restore', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    vi.resetModules();
    mockStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', mockStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('migrates legacy takenCourses to courseGrades as "P" when courseGrades is absent', async () => {
    const storage = await import('../core/storage');
    mockStorage.setItem(
      storage.KEYS.takenCourses,
      JSON.stringify(['m-21-elec', 'm-22-d1']),
    );
    storage.migrateLegacyCourseData();
    const migrated = storage.readJson<Record<string, string>>(storage.KEYS.courseGrades, {});
    expect(migrated).toEqual({'m-21-elec': 'P', 'm-22-d1': 'P'});
  });

  it('does not overwrite existing courseGrades during legacy migration', async () => {
    const storage = await import('../core/storage');
    mockStorage.setItem(
      storage.KEYS.takenCourses,
      JSON.stringify(['m-21-elec', 'm-22-d1']),
    );
    mockStorage.setItem(
      storage.KEYS.courseGrades,
      JSON.stringify({'m-21-elec': 'A+'}),
    );
    storage.migrateLegacyCourseData();
    const grades = storage.readJson<Record<string, string>>(storage.KEYS.courseGrades, {});
    expect(grades).toEqual({'m-21-elec': 'A+'});
  });

  it('tracks dirtyCount only after markStorageBootReady and ignores meta/uiPrefs/apiKey/aiHistory writes', async () => {
    const storage = await import('../core/storage');

    // Before boot ready: writes must not increment dirtyCount
    storage.writeJson(storage.KEYS.profile, {major: 'AI융합전자', gpa: '3.5'});
    storage.writeJson(storage.KEYS.courseGrades, {'m-21-elec': 'A0'});
    expect(storage.getBackupMeta().dirtyCount).toBe(0);

    // Mark boot ready
    storage.markStorageBootReady();

    // _backupMeta / _uiPrefs only changes in profile -> dirtyCount stays 0
    storage.writeJson(storage.KEYS.profile, {
      major: 'AI융합전자',
      gpa: '3.5',
      _uiPrefs: {tab: 'home', colorMode: 'dark'},
    });
    expect(storage.getBackupMeta().dirtyCount).toBe(0);

    // API key and AI history writes -> dirtyCount stays 0
    storage.writeJson(storage.API_KEY_STORAGE, 'dummy-key');
    storage.writeJson(storage.AI_HISTORY_STORAGE, [{id: 1}]);
    expect(storage.getBackupMeta().dirtyCount).toBe(0);

    // Actual domain writes increment dirtyCount
    storage.writeJson(storage.KEYS.courseGrades, {'m-21-elec': 'A+'});
    expect(storage.getBackupMeta().dirtyCount).toBe(1);

    // Same value re-write does not increment dirtyCount
    storage.writeJson(storage.KEYS.courseGrades, {'m-21-elec': 'A+'});
    expect(storage.getBackupMeta().dirtyCount).toBe(1);

    // Profile domain field change increments dirtyCount
    storage.writeJson(storage.KEYS.profile, {major: 'AI융합전자', gpa: '3.8'});
    expect(storage.getBackupMeta().dirtyCount).toBe(2);
  });

  it('computes backup diff with criticalDrop detection and key allowlist filtering', async () => {
    const storage = await import('../core/storage');
    mockStorage.setItem(
      storage.KEYS.courseGrades,
      JSON.stringify({'m-21-elec': 'A0', 'm-22-d1': 'A+'}),
    );
    mockStorage.setItem(
      storage.KEYS.archive,
      JSON.stringify([{id: 1, title: 'exp1'}, {id: 2, title: 'exp2'}]),
    );
    mockStorage.setItem(storage.KEYS.starVault, JSON.stringify([{id: 's1'}]));
    mockStorage.setItem(
      storage.KEYS.appTracker,
      JSON.stringify({job1: {status: '관심'}}),
    );
    mockStorage.setItem(storage.KEYS.dday, JSON.stringify([{id: 1}]));

    const incoming: Record<string, unknown> = {
      [storage.KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'A0'}), // drop 2 -> 1 (critical)
      [storage.KEYS.archive]: JSON.stringify([{id: 1}, {id: 2}, {id: 3}]), // gain 2 -> 3
      [storage.KEYS.starVault]: JSON.stringify([]), // drop 1 -> 0 (critical)
      [storage.KEYS.appTracker]: JSON.stringify({job1: {status: '서류제출'}}), // same 1 -> 1
      [storage.API_KEY_STORAGE]: 'should-be-ignored',
      unknown_evil_key: 'should-be-ignored',
    };

    const diff = storage.computeBackupDiff(incoming);
    expect(diff.hasCriticalDrop).toBe(true);
    expect(diff.validKeyCount).toBe(4);
    expect(diff.ignoredKeyCount).toBe(2);

    const gradesRow = diff.rows.find((r) => r.label.includes('과목 성적'));
    expect(gradesRow).toMatchObject({current: 2, incoming: 1, delta: -1, criticalDrop: true});

    const archiveRow = diff.rows.find((r) => r.label.includes('스펙·경험 아카이브'));
    expect(archiveRow).toMatchObject({current: 2, incoming: 3, delta: 1, criticalDrop: false});

    const starRow = diff.rows.find((r) => r.label.includes('STAR 자소서 보관함'));
    expect(starRow).toMatchObject({current: 1, incoming: 0, delta: -1, criticalDrop: true});
  });

  it('restores allowed v8.0/v9.0/v9.5/v10.0 keys losslessly while never overwriting API key or unknown keys', async () => {
    const storage = await import('../core/storage');
    expect(storage.ALLOWED_RESTORE_KEYS.size).toBe(19);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.KEYS.syllabusAnalyses)).toBe(true);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.KEYS.clippedActivities)).toBe(true);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.KEYS.competencyAxes)).toBe(true);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.KEYS.routineTracker)).toBe(true);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.KEYS.internshipPlan)).toBe(true);
    expect(storage.ALLOWED_RESTORE_KEYS.has(storage.API_KEY_STORAGE)).toBe(false);

    mockStorage.setItem(storage.API_KEY_STORAGE, 'existing-user-key');
    storage.markStorageBootReady();
    storage.writeJson(storage.KEYS.courseGrades, {'m-21-elec': 'B0'});
    expect(storage.getBackupMeta().dirtyCount).toBe(1);

    const exportedAt = '2026-12-01T09:00:00.000Z';
    const ok = storage.applyBackupRestore({
      app: 'SejongCareerOS',
      version: '8.0',
      exported_at: exportedAt,
      data: {
        [storage.KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'A+', 'm-22-d1': 'A0'}),
        [storage.KEYS.archive]: [{id: 10, title: '캡스톤', category: '프로젝트', date: '2026-11', detail: '검증'}],
        [storage.AI_HISTORY_STORAGE]: JSON.stringify([{id: 1, mode: 'jd'}]),
        [storage.API_KEY_STORAGE]: 'injected-attacker-key',
        injected_unknown_key: 'malicious',
      },
    });

    expect(ok).toBe(true);
    expect(mockStorage.getItem(storage.API_KEY_STORAGE)).toBe('existing-user-key');
    expect(mockStorage.getItem('injected_unknown_key')).toBeNull();
    expect(storage.readJson<Record<string, string>>(storage.KEYS.courseGrades, {})).toEqual({
      'm-21-elec': 'A+',
      'm-22-d1': 'A0',
    });
    expect(storage.readJson<Array<{id: number}>>(storage.KEYS.archive, [])).toHaveLength(1);
    expect(storage.readJson<Array<{id: number}>>(storage.AI_HISTORY_STORAGE, [])).toHaveLength(1);
    expect(storage.getBackupMeta().dirtyCount).toBe(0);
    expect(storage.getBackupMeta().lastBackupAt).toBe(exportedAt);
  });
});

describe('Security Utility Guards', () => {
  it('safeUrl allows only http/https and blocks javascript:/data:/invalid URLs', () => {
    expect(safeUrl('https://sejong.ac.kr/path?a=1')).toBe('https://sejong.ac.kr/path?a=1');
    expect(safeUrl('http://example.com')).toBe('http://example.com/');
    expect(safeUrl('javascript:alert(1)')).toBe('');
    expect(safeUrl('JAVASCRIPT:alert(1)')).toBe('');
    expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeUrl('not-a-url')).toBe('');
    expect(safeUrl('')).toBe('');
  });

  it('csvSafeCell neutralizes formula injection prefixes and escapes quotes', () => {
    expect(csvSafeCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvSafeCell('+1+1')).toBe('"\'+1+1"');
    expect(csvSafeCell('-100')).toBe('"\'-100"');
    expect(csvSafeCell('@cmd')).toBe('"\'@cmd"');
    expect(csvSafeCell('a "quoted"\nline')).toBe('"a ""quoted"" line"');
    expect(csvSafeCell('normal text')).toBe('"normal text"');
  });
});
