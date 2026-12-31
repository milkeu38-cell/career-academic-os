import type {
  BackupDiff,
  BackupDiffRow,
  BackupMeta,
  CompetencyAxisDef,
  CustomClippedActivity,
  InternshipPlanState,
  ParsedBackupPayload,
  RoutineTrackerState,
} from '../types/domain';
import {
  AI_HISTORY_STORAGE,
  ALLOWED_RESTORE_KEYS,
  API_KEY_STORAGE,
  CLOUD_SYNC_CONFIG_STORAGE,
  STORAGE_KEYS,
  createSnapshot,
  getAllPersistedData,
  getMirroredRaw,
  isExcludedSecretKey,
  persistNow,
  schedulePersist,
  setMirroredRaw,
} from '../utils/storageEngine';

export const KEYS = STORAGE_KEYS;
export {
  AI_HISTORY_STORAGE,
  ALLOWED_RESTORE_KEYS,
  API_KEY_STORAGE,
  CLOUD_SYNC_CONFIG_STORAGE,
};

export const BACKUP_DIRTY_WARN_COUNT = 5;
export const BACKUP_STALE_WARN_DAYS = 14;

export const DEFAULT_COMPETENCY_AXES: CompetencyAxisDef[] = [
  {
    id: 'axis-fab',
    label: '반도체 공정·장비 이해',
    description: '장비 CS/FSE · 공정/설비 · 클린룸/오픈팹 실무 이해',
    color: '#2563EB',
    targetRoles: ['장비 CS/FSE', '공정/설비', '수율/양산'],
    recommendedActivityQuery: '반도체',
  },
  {
    id: 'axis-b2b',
    label: 'B2B 기술소통·제안/영업',
    description: 'TSE · FAE · 기술기획/SCM · 고객 요구 해석 및 솔루션 제안',
    color: '#5B3FD9',
    targetRoles: ['TSE', 'FAE', '기술기획/SCM'],
    recommendedActivityQuery: '기술영업',
  },
  {
    id: 'axis-quality',
    label: '고객품질(CQE)·규격/인증',
    description: 'ISO · KTC/KTL/UL · 8D/RCA 원인분석 · 신뢰성/EMC 품질관리',
    color: '#0E7A73',
    targetRoles: ['CQE', '규격인증', '품질/신뢰성'],
    recommendedActivityQuery: '품질',
  },
  {
    id: 'axis-collab',
    label: '현장 협업·문제해결',
    description: '팀 프로젝트 · 교내 학술제 · 대외/교내 활동 협업 및 조율',
    color: '#B45309',
    targetRoles: ['팀 프로젝트', '방산 IPS', 'PM/조율'],
    recommendedActivityQuery: '경진대회',
  },
];

export const DEFAULT_JOBDA_MONTHLY_TARGET = 5;

export function getMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function createDefaultRoutineTracker(date = new Date()): RoutineTrackerState {
  return {
    jobdaMonthlyCount: {
      monthKey: getMonthKey(date),
      count: 0,
      target: DEFAULT_JOBDA_MONTHLY_TARGET,
      history: [],
    },
    dismissedSeasonAlerts: {},
  };
}

export function normalizeRoutineTracker(
  raw: unknown,
  nowDate = new Date(),
): RoutineTrackerState {
  const currentMonth = getMonthKey(nowDate);
  const fallback = createDefaultRoutineTracker(nowDate);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;

  const obj = raw as Partial<RoutineTrackerState>;
  const rawJobda = obj.jobdaMonthlyCount;
  const history = Array.isArray(rawJobda?.history)
    ? rawJobda.history.filter(
        (h) => h && typeof h.monthKey === 'string' && Number.isFinite(Number(h.count)),
      )
    : [];

  const prevMonth = typeof rawJobda?.monthKey === 'string' ? rawJobda.monthKey : currentMonth;
  const prevCount = Math.max(0, Math.round(Number(rawJobda?.count) || 0));
  const target = Math.max(
    1,
    Math.min(30, Math.round(Number(rawJobda?.target) || DEFAULT_JOBDA_MONTHLY_TARGET)),
  );

  let count = prevCount;
  const nextHistory = [...history];
  if (prevMonth && prevMonth !== currentMonth) {
    if (prevCount > 0 && !nextHistory.some((h) => h.monthKey === prevMonth)) {
      nextHistory.unshift({
        monthKey: prevMonth,
        count: prevCount,
        target,
        updatedAt: nowDate.toISOString(),
      });
    }
    count = 0;
  }

  const dismissed =
    obj.dismissedSeasonAlerts &&
    typeof obj.dismissedSeasonAlerts === 'object' &&
    !Array.isArray(obj.dismissedSeasonAlerts)
      ? Object.fromEntries(
          Object.entries(obj.dismissedSeasonAlerts).filter(
            ([k, v]) => typeof k === 'string' && typeof v === 'string',
          ),
        )
      : {};

  return {
    jobdaMonthlyCount: {
      monthKey: currentMonth,
      count,
      target,
      history: nextHistory.slice(0, 24),
    },
    dismissedSeasonAlerts: dismissed,
  };
}

export const DEFAULT_INTERNSHIP_PLAN: InternshipPlanState = {
  targetSemester: '2028-하계',
  channel: 'campus_ipp',
  durationType: '8w',
  credits: 6,
  companyName: '',
  roleTrack: 'B2B 기술영업 / CQE / 장비 CS',
  fourChecks: {
    creditRecognitionVerified: false,
    contractAndInsuranceVerified: false,
    minimumWageOrAllowanceVerified: false,
    professorAdvisorApproved: false,
  },
  memo: '',
  updatedAt: '',
};

export function normalizeInternshipPlan(raw: unknown): InternshipPlanState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {...DEFAULT_INTERNSHIP_PLAN, fourChecks: {...DEFAULT_INTERNSHIP_PLAN.fourChecks}};
  }
  const obj = raw as Partial<InternshipPlanState>;
  const validDurations = ['4w', '8w', '16w', '24w'] as const;
  const validCredits = [3, 6, 12, 18] as const;
  const durationType = validDurations.includes(obj.durationType as (typeof validDurations)[number])
    ? (obj.durationType as InternshipPlanState['durationType'])
    : DEFAULT_INTERNSHIP_PLAN.durationType;
  const credits = validCredits.includes(obj.credits as (typeof validCredits)[number])
    ? (obj.credits as InternshipPlanState['credits'])
    : DEFAULT_INTERNSHIP_PLAN.credits;
  const channel = obj.channel === 'external_self' ? 'external_self' : 'campus_ipp';
  const fc = obj.fourChecks || ({} as Partial<InternshipPlanState['fourChecks']>);

  return {
    targetSemester:
      typeof obj.targetSemester === 'string' && obj.targetSemester.trim()
        ? obj.targetSemester.trim()
        : DEFAULT_INTERNSHIP_PLAN.targetSemester,
    channel,
    durationType,
    credits,
    companyName: typeof obj.companyName === 'string' ? obj.companyName : '',
    roleTrack:
      typeof obj.roleTrack === 'string' ? obj.roleTrack : DEFAULT_INTERNSHIP_PLAN.roleTrack,
    fourChecks: {
      creditRecognitionVerified: Boolean(fc.creditRecognitionVerified),
      contractAndInsuranceVerified: Boolean(fc.contractAndInsuranceVerified),
      minimumWageOrAllowanceVerified: Boolean(fc.minimumWageOrAllowanceVerified),
      professorAdvisorApproved: Boolean(fc.professorAdvisorApproved),
    },
    memo: typeof obj.memo === 'string' ? obj.memo : '',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
  };
}

export function normalizeClippedActivities(raw: unknown): CustomClippedActivity[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is CustomClippedActivity =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CustomClippedActivity).id === 'string' &&
        typeof (item as CustomClippedActivity).title === 'string',
    )
    .map((item) => ({
      ...item,
      isUserClipped: true as const,
      source_type: item.source_type || 'manual',
      category: item.category || '장비/현장',
      source: item.source || '내 스크랩',
      deadline: item.deadline || '직접 확인',
      summary: item.summary || '',
      clippedAt: item.clippedAt || new Date().toISOString(),
    }));
}

export function normalizeCompetencyAxes(raw: unknown): CompetencyAxisDef[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_COMPETENCY_AXES;
  const cleaned = raw.filter(
    (item): item is CompetencyAxisDef =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as CompetencyAxisDef).id === 'string' &&
      typeof (item as CompetencyAxisDef).label === 'string' &&
      (item as CompetencyAxisDef).label.trim().length > 0,
  );
  return cleaned.length > 0 ? cleaned : DEFAULT_COMPETENCY_AXES;
}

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
    const raw = getMirroredRaw(key);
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
  const curProf = readJson<Record<string, unknown>>(KEYS.profile, {});
  const safeProf =
    curProf && typeof curProf === 'object' && !Array.isArray(curProf) ? {...curProf} : {};
  safeProf._backupMeta = nextMeta;
  const serialized = JSON.stringify(safeProf);
  setMirroredRaw(KEYS.profile, serialized);
  try {
    localStorage.setItem(KEYS.profile, serialized);
  } catch {
    // 저장공간 초과 시 IndexedDB 영속화 유지
  }
  schedulePersist(KEYS.profile, safeProf);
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
    const prevRaw = getMirroredRaw(key);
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
      const serialized = JSON.stringify(payload);
      setMirroredRaw(key, serialized);
      let wroteLocal = false;
      try {
        localStorage.setItem(key, serialized);
        wroteLocal = true;
      } catch {
        wroteLocal = false;
      }
      schedulePersist(key, payload);
      return wroteLocal || true;
    }

    const nextRaw = JSON.stringify(payload);
    if (!isExcludedSecretKey(key)) {
      setMirroredRaw(key, nextRaw);
    }

    let wroteLocal = false;
    try {
      localStorage.setItem(key, nextRaw);
      wroteLocal = true;
    } catch {
      // QuotaExceededError in localStorage is absorbed by IndexedDB hybrid engine
      wroteLocal = false;
    }

    if (!isExcludedSecretKey(key) && ALLOWED_RESTORE_KEYS.has(key)) {
      schedulePersist(key, payload);
    }

    if (
      storageBootReady &&
      prevRaw !== nextRaw &&
      !isExcludedSecretKey(key) &&
      key !== AI_HISTORY_STORAGE
    ) {
      const meta = getBackupMeta();
      saveBackupMetaDirect({
        ...meta,
        dirtyCount: meta.dirtyCount + 1,
        lastModifiedAt: new Date().toISOString(),
      });
    }
    return wroteLocal || (!isExcludedSecretKey(key) && ALLOWED_RESTORE_KEYS.has(key));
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
  const clipped = readJson<unknown[]>(KEYS.clippedActivities, []);
  return (
    (grades && Object.keys(grades).length > 0) ||
    (Array.isArray(arc) && arc.length > 0) ||
    (tr && Object.keys(tr).length > 0) ||
    (Array.isArray(star) && star.length > 0) ||
    (Array.isArray(syllabi) && syllabi.length > 0) ||
    (Array.isArray(clipped) && clipped.length > 0)
  );
}

export function buildBackupPayloadSync(nowIso = new Date().toISOString()): {
  app: string;
  version: string;
  exported_at: string;
  exported_origin: string;
  data: Record<string, string>;
} {
  const data: Record<string, string> = {};
  Object.values(KEYS).forEach((k: string) => {
    if (isExcludedSecretKey(k)) return;
    const val = getMirroredRaw(k);
    if (val !== null) data[k] = val;
  });
  const aiHist = getMirroredRaw(AI_HISTORY_STORAGE);
  if (aiHist) data[AI_HISTORY_STORAGE] = aiHist;
  delete data[API_KEY_STORAGE];
  delete data[CLOUD_SYNC_CONFIG_STORAGE];

  return {
    app: 'SejongCareerOS',
    version: '10.0',
    exported_at: nowIso,
    exported_origin: typeof location !== 'undefined' ? location.origin : '',
    data,
  };
}

export async function buildBackupPayloadAsync(nowIso = new Date().toISOString()): Promise<{
  app: string;
  version: string;
  exported_at: string;
  exported_origin: string;
  data: Record<string, string>;
}> {
  const merged = await getAllPersistedData();
  delete merged[API_KEY_STORAGE];
  delete merged[CLOUD_SYNC_CONFIG_STORAGE];
  return {
    app: 'SejongCareerOS',
    version: '10.0',
    exported_at: nowIso,
    exported_origin: typeof location !== 'undefined' ? location.origin : '',
    data: merged,
  };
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

  const backup = buildBackupPayloadSync(nowIso);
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
  const clipped = parseStoredValue<unknown[]>(sourceGetter(KEYS.clippedActivities), []);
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
    {
      key: 'customCourses',
      label: '➕ 직접 추가 과목',
      count: Array.isArray(customCourses) ? customCourses.length : 0,
      critical: false,
    },
    {
      key: 'archive',
      label: '🗂️ 스펙·경험 아카이브',
      count: Array.isArray(archive) ? archive.length : 0,
      critical: true,
    },
    {
      key: 'starVault',
      label: '✍️ STAR 자소서 보관함',
      count: Array.isArray(starVault) ? starVault.length : 0,
      critical: true,
    },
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
    {
      key: 'labBookmarks',
      label: '🔬 연구실 북마크',
      count: Array.isArray(labBm) ? labBm.length : 0,
      critical: false,
    },
    {
      key: 'syllabusAnalyses',
      label: '📑 강의계획서 · 교수분석',
      count: Array.isArray(syllabi) ? syllabi.length : 0,
      critical: true,
    },
    {
      key: 'clippedActivities',
      label: '📎 내 스크랩 공고',
      count: Array.isArray(clipped) ? clipped.length : 0,
      critical: false,
    },
    {
      key: 'aiHistory',
      label: '🤖 AI 실행 기록',
      count: Array.isArray(aiHist) ? aiHist.length : 0,
      critical: false,
    },
  ];
}

export function computeBackupDiff(incomingData: Record<string, unknown>): BackupDiff {
  const currentList = countEntriesByDomain((k) => getMirroredRaw(k));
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
    (k) => ALLOWED_RESTORE_KEYS.has(k) && !isExcludedSecretKey(k),
  );
  const ignoredKeys = Object.keys(incomingData).filter(
    (k) => !ALLOWED_RESTORE_KEYS.has(k) || isExcludedSecretKey(k),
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
      if (isExcludedSecretKey(k) || !ALLOWED_RESTORE_KEYS.has(k)) return;
      if (v === null || v === undefined) return;
      const serialized = typeof v === 'string' ? v : JSON.stringify(v);
      setMirroredRaw(k, serialized);
      try {
        localStorage.setItem(k, serialized);
      } catch {
        // Fallback to IndexedDB when localStorage hits quota
      }
      schedulePersist(k, serialized, 0);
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

export async function applyBackupRestoreSafe(
  parsed: ParsedBackupPayload,
  snapshotReason = '백업 복원 직전 자동 스냅샷',
): Promise<boolean> {
  try {
    await createSnapshot(snapshotReason);
  } catch {
    // Never block restore if snapshot creation fails
  }
  const ok = applyBackupRestore(parsed);
  if (!ok) return false;
  for (const [k, v] of Object.entries(parsed.data)) {
    if (isExcludedSecretKey(k) || !ALLOWED_RESTORE_KEYS.has(k) || v === null || v === undefined) {
      continue;
    }
    await persistNow(k, v);
  }
  return true;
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
