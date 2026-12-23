import type {
  BackupDiff,
  BackupDiffRow,
  BackupMeta,
  ParsedBackupPayload,
} from '../types/domain';

export const KEYS = {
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
} as const;

export const API_KEY_STORAGE = 'sejong_gemini_api_key_v1';
export const AI_HISTORY_STORAGE = 'sejong_ai_history_v1';

export const ALLOWED_RESTORE_KEYS = new Set<string>([
  ...Object.values(KEYS),
  AI_HISTORY_STORAGE,
]);

export const BACKUP_DIRTY_WARN_COUNT = 5;
export const BACKUP_STALE_WARN_DAYS = 14;

let storageBootReady = false;

export function parseStoredValue<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function getBackupMeta(): BackupMeta {
  const prof = readJson<Record<string, unknown>>(KEYS.profile, {});
  const meta =
    prof && typeof prof === 'object' && prof._backupMeta && typeof prof._backupMeta === 'object'
      ? (prof._backupMeta as Partial<BackupMeta>)
      : {};
  return {
    lastBackupAt: typeof meta.lastBackupAt === 'string' ? meta.lastBackupAt : null,
    dirtyCount: Number.isFinite(Number(meta.dirtyCount)) ? Math.max(0, Number(meta.dirtyCount)) : 0,
    lastModifiedAt: typeof meta.lastModifiedAt === 'string' ? meta.lastModifiedAt : null,
    lastOrigin: typeof meta.lastOrigin === 'string' ? meta.lastOrigin : '',
  };
}

function saveBackupMetaDirect(nextMeta: BackupMeta): void {
  try {
    const curProf = readJson<Record<string, unknown>>(KEYS.profile, {});
    const safeProf =
      curProf && typeof curProf === 'object' && !Array.isArray(curProf) ? {...curProf} : {};
    safeProf._backupMeta = nextMeta;
    localStorage.setItem(KEYS.profile, JSON.stringify(safeProf));
  } catch {
    // 저장공간 초과 시 메타 기록만 생략
  }
}

export function markStorageBootReady(): void {
  storageBootReady = true;
}

function stripMetaForCompare(rawProfile: string | null): string {
  const obj = parseStoredValue<Record<string, unknown> | null>(rawProfile, null);
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return rawProfile || '';
  return JSON.stringify({...obj, _backupMeta: undefined, _uiPrefs: undefined});
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    const prevRaw = localStorage.getItem(key);
    let payload: unknown = value;

    if (key === KEYS.profile && value && typeof value === 'object' && !Array.isArray(value)) {
      const valObj = value as Record<string, unknown>;
      const existingMeta = getBackupMeta();
      const baseMeta =
        valObj._backupMeta && typeof valObj._backupMeta === 'object'
          ? {...existingMeta, ...(valObj._backupMeta as Partial<BackupMeta>)}
          : existingMeta;
      const prevWithoutMeta = stripMetaForCompare(prevRaw);
      const nextWithoutMeta = JSON.stringify({
        ...valObj,
        _backupMeta: undefined,
        _uiPrefs: undefined,
      });
      const changed = prevWithoutMeta !== nextWithoutMeta;
      payload = {
        ...valObj,
        _backupMeta:
          storageBootReady && changed
            ? {
                ...baseMeta,
                dirtyCount: baseMeta.dirtyCount + 1,
                lastModifiedAt: new Date().toISOString(),
              }
            : baseMeta,
      };
      localStorage.setItem(key, JSON.stringify(payload));
      return true;
    }

    const nextRaw = JSON.stringify(payload);
    localStorage.setItem(key, nextRaw);

    if (
      storageBootReady &&
      prevRaw !== nextRaw &&
      key !== API_KEY_STORAGE &&
      key !== AI_HISTORY_STORAGE
    ) {
      const meta = getBackupMeta();
      saveBackupMetaDirect({
        ...meta,
        dirtyCount: meta.dirtyCount + 1,
        lastModifiedAt: new Date().toISOString(),
      });
    }
    return true;
  } catch {
    return false;
  }
}

export function hasAnyUserData(): boolean {
  const grades = readJson<Record<string, unknown>>(KEYS.courseGrades, {});
  const arc = readJson<unknown[]>(KEYS.archive, []);
  const tr = readJson<Record<string, unknown>>(KEYS.appTracker, {});
  const star = readJson<unknown[]>(KEYS.starVault, []);
  const syllabi = readJson<unknown[]>(KEYS.syllabusAnalyses, []);
  return (
    (grades && Object.keys(grades).length > 0) ||
    (Array.isArray(arc) && arc.length > 0) ||
    (tr && Object.keys(tr).length > 0) ||
    (Array.isArray(star) && star.length > 0) ||
    (Array.isArray(syllabi) && syllabi.length > 0)
  );
}

export function exportCareerData(): BackupMeta {
  const nowIso = new Date().toISOString();
  const nextMeta: BackupMeta = {
    lastBackupAt: nowIso,
    dirtyCount: 0,
    lastModifiedAt: nowIso,
    lastOrigin: typeof location !== 'undefined' ? location.origin : '',
  };
  saveBackupMetaDirect(nextMeta);

  const data: Record<string, string> = {};
  Object.values(KEYS).forEach((k: string) => {
    if (k === API_KEY_STORAGE) return;
    const val = localStorage.getItem(k);
    if (val !== null) data[k] = val;
  });
  const aiHist = localStorage.getItem(AI_HISTORY_STORAGE);
  if (aiHist) data[AI_HISTORY_STORAGE] = aiHist;

  const backup = {
    app: 'SejongCareerOS',
    version: '9.0',
    exported_at: nowIso,
    exported_origin: typeof location !== 'undefined' ? location.origin : '',
    data,
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sejong-career-backup-${nowIso.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return nextMeta;
}

function countEntriesByDomain(sourceGetter: (key: string) => unknown) {
  const grades = parseStoredValue<Record<string, string>>(sourceGetter(KEYS.courseGrades), {});
  const customCourses = parseStoredValue<unknown[]>(sourceGetter(KEYS.customCourses), []);
  const archive = parseStoredValue<unknown[]>(sourceGetter(KEYS.archive), []);
  const starVault = parseStoredValue<unknown[]>(sourceGetter(KEYS.starVault), []);
  const tracker = parseStoredValue<Record<string, {status?: string; memo?: string}>>(
    sourceGetter(KEYS.appTracker),
    {},
  );
  const dday = parseStoredValue<unknown[]>(sourceGetter(KEYS.dday), []);
  const checklist = parseStoredValue<unknown[]>(sourceGetter(KEYS.checklist), []);
  const customRm = parseStoredValue<unknown[]>(sourceGetter(KEYS.customRoadmap), []);
  const labBm = parseStoredValue<unknown[]>(sourceGetter(KEYS.labBookmarks), []);
  const syllabi = parseStoredValue<unknown[]>(sourceGetter(KEYS.syllabusAnalyses), []);
  const aiHist = parseStoredValue<unknown[]>(sourceGetter(AI_HISTORY_STORAGE), []);

  const gradeCount =
    grades && typeof grades === 'object' && !Array.isArray(grades)
      ? Object.values(grades).filter((v) => v && v !== '').length
      : 0;
  const trackerCount =
    tracker && typeof tracker === 'object' && !Array.isArray(tracker)
      ? Object.values(tracker).filter((e) => e && (e.status || e.memo)).length
      : 0;

  return [
    {key: 'courseGrades', label: '📚 과목 성적·수강예정', count: gradeCount, critical: true},
    {key: 'customCourses', label: '➕ 직접 추가 과목', count: Array.isArray(customCourses) ? customCourses.length : 0, critical: false},
    {key: 'archive', label: '🗂️ 스펙·경험 아카이브', count: Array.isArray(archive) ? archive.length : 0, critical: true},
    {key: 'starVault', label: '✍️ STAR 자소서 보관함', count: Array.isArray(starVault) ? starVault.length : 0, critical: true},
    {key: 'appTracker', label: '📌 지원 현황 트래커', count: trackerCount, critical: true},
    {key: 'dday', label: '⏳ D-Day 일정', count: Array.isArray(dday) ? dday.length : 0, critical: false},
    {
      key: 'roadmap',
      label: '✅ 로드맵 체크·목표',
      count:
        (Array.isArray(checklist) ? checklist.length : 0) +
        (Array.isArray(customRm) ? customRm.length : 0),
      critical: false,
    },
    {key: 'labBookmarks', label: '🔬 연구실 북마크', count: Array.isArray(labBm) ? labBm.length : 0, critical: false},
    {key: 'syllabusAnalyses', label: '📑 강의계획서 · 교수분석', count: Array.isArray(syllabi) ? syllabi.length : 0, critical: true},
    {key: 'aiHistory', label: '🤖 AI 실행 기록', count: Array.isArray(aiHist) ? aiHist.length : 0, critical: false},
  ];
}

export function computeBackupDiff(incomingData: Record<string, unknown>): BackupDiff {
  const currentList = countEntriesByDomain((k) => localStorage.getItem(k));
  const incomingList = countEntriesByDomain((k) =>
    Object.prototype.hasOwnProperty.call(incomingData, k) ? incomingData[k] : null,
  );

  const rows: BackupDiffRow[] = currentList.map((cur, idx) => {
    const inc = incomingList[idx];
    const delta = inc.count - cur.count;
    return {
      label: cur.label,
      current: cur.count,
      incoming: inc.count,
      delta,
      criticalDrop: cur.critical && cur.count > 0 && inc.count < cur.count,
    };
  });

  const validKeys = Object.keys(incomingData).filter(
    (k) => ALLOWED_RESTORE_KEYS.has(k) && k !== API_KEY_STORAGE,
  );
  const ignoredKeys = Object.keys(incomingData).filter(
    (k) => !ALLOWED_RESTORE_KEYS.has(k) || k === API_KEY_STORAGE,
  );

  return {
    rows,
    hasCriticalDrop: rows.some((r) => r.criticalDrop),
    validKeyCount: validKeys.length,
    ignoredKeyCount: ignoredKeys.length,
  };
}

export function applyBackupRestore(parsed: ParsedBackupPayload): boolean {
  try {
    Object.entries(parsed.data).forEach(([k, v]) => {
      if (k === API_KEY_STORAGE || !ALLOWED_RESTORE_KEYS.has(k)) return;
      if (typeof v === 'string') {
        localStorage.setItem(k, v);
      } else if (v !== null && v !== undefined) {
        localStorage.setItem(k, JSON.stringify(v));
      }
    });
    const nowIso = new Date().toISOString();
    saveBackupMetaDirect({
      lastBackupAt: parsed.exported_at || nowIso,
      dirtyCount: 0,
      lastModifiedAt: nowIso,
      lastOrigin: typeof location !== 'undefined' ? location.origin : '',
    });
    return true;
  } catch {
    return false;
  }
}

export function migrateLegacyCourseData(): void {
  const existing = readJson<Record<string, string> | null>(KEYS.courseGrades, null);
  const legacy = readJson<string[]>(KEYS.takenCourses, []);
  if (existing === null && Array.isArray(legacy) && legacy.length) {
    const migrated: Record<string, string> = {};
    legacy.forEach((id) => {
      migrated[id] = 'P';
    });
    writeJson(KEYS.courseGrades, migrated);
  }
}
