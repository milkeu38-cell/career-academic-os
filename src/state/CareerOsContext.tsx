import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {
  DEFAULT_ACADEMIC_META,
  computeAcademicStats,
  getAllCourses,
  isGradeEarned,
} from '../core/academicEngine';
import {runJobDiagnosis} from '../core/diagnosisEngine';
import {DEFAULT_GEMINI_MODEL} from '../core/geminiClient';
import {
  AI_HISTORY_STORAGE,
  API_KEY_STORAGE,
  KEYS,
  applyBackupRestore,
  exportCareerData,
  getBackupMeta,
  hasAnyUserData,
  markStorageBootReady,
  migrateLegacyCourseData,
  readJson,
  writeJson,
} from '../core/storage';
import {previewAndMergeSyllabi} from '../core/syllabusEngine';
import {safeLocalJsonPath, safeUrl} from '../core/utils';
import {YEAR1_COMPLETED_PRESET_IDS} from '../data/curriculum_25';
import {SEJONG_LABS} from '../data/labs_29';
import {LEGACY_SAMPLE_DDAY_SIGNATURES, OFFICIAL_UPCOMING_DDAYS} from '../data/schedule_official';
import type {
  AcademicMeta,
  AcademicStats,
  AcademySubTabId,
  ActivityBridgePayload,
  ActivityItem,
  AiHistoryEntry,
  AiModeId,
  ArchiveItem,
  BackupMeta,
  Course,
  CustomRoadmapItem,
  DdayItem,
  DiagnosedJob,
  ExploreSubTabId,
  ExploreVote,
  MainTabId,
  NavigateOptions,
  OsSubTabId,
  ParsedBackupPayload,
  PrintSheetState,
  SaraminMeta,
  SimConfig,
  StarDraft,
  SyllabusAnalysisEntry,
  TrackerEntry,
  UserProfile,
} from '../types/domain';

const DEFAULT_PROFILE: UserProfile = {
  major: '전자공학과 학부생 (단일전공·학사)',
  gpa: '3.50',
  codingPref: 'low',
  mathPref: 'low',
  workStyle: 'people',
  english: 'none',
  grade: '2',
  exps: [],
  exploreVotes: {},
};

const DEFAULT_SIM_CONFIG: SimConfig = {
  maxCredits: 18,
  overrides: {},
};

function loadInitialDdays(): DdayItem[] {
  const raw = localStorage.getItem(KEYS.dday);
  const cur = readJson<DdayItem[]>(KEYS.dday, []);
  const list = Array.isArray(cur) ? cur : [];
  const hadLegacy = list.some((d) =>
    LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`),
  );
  if (raw !== null && list.length > 0 && !hadLegacy) return list;

  const cleaned = list.filter(
    (d) => !LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`),
  );
  const existingKeys = new Set(cleaned.map((d) => `${d.title}|${d.date}`));
  const todayStr = new Date().toISOString().slice(0, 10);
  let seq = Date.now();
  OFFICIAL_UPCOMING_DDAYS.forEach((od) => {
    if (od.date >= todayStr && !existingKeys.has(`${od.title}|${od.date}`)) {
      cleaned.push({id: seq++, ...od});
    }
  });
  cleaned.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, cleaned);
  return cleaned;
}

export interface CareerOsContextValue {
  // Navigation & UI state
  activeTab: MainTabId;
  osSubTab: OsSubTabId;
  exploreSubTab: ExploreSubTabId;
  academySubTab: AcademySubTabId;
  aiMode: AiModeId;
  colorMode: 'light' | 'dark';
  toggleColorMode: () => void;
  setActiveTab: (tab: MainTabId) => void;
  setOsSubTab: (sub: OsSubTabId) => void;
  setExploreSubTab: (sub: ExploreSubTabId) => void;
  setAcademySubTab: (sub: AcademySubTabId) => void;
  setAiMode: (mode: AiModeId) => void;
  navigateTo: (tab: string, subTab?: string, opts?: NavigateOptions) => void;

  // Cross-tab handoff state
  labSearch: string;
  setLabSearch: (v: string) => void;
  courseFilter: string;
  setCourseFilter: (v: string) => void;
  activitySearch: string;
  setActivitySearch: (v: string) => void;
  aiDraftInput: string;
  setAiDraftInput: (v: string) => void;
  aiLinkedActivity: ActivityBridgePayload | null;
  setAiLinkedActivity: (p: ActivityBridgePayload | null) => void;
  starSelectedArchiveId: string;
  setStarSelectedArchiveId: (id: string) => void;
  syllabusFocusTarget: {courseGroupKey?: string; entryId?: string} | null;
  setSyllabusFocusTarget: (target: {courseGroupKey?: string; entryId?: string} | null) => void;
  launchAiFromActivity: (payload: ActivityBridgePayload, mode: 'jd' | 'explain' | 'interview') => void;
  askAiAboutCourse: (courseId: string) => void;

  // Persisted domain data
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile>) => void;
  setExploreVote: (trackId: string, status: ExploreVote) => void;
  toggleOnboardingCollapse: () => void;
  grades: Record<string, string>;
  setCourseGrade: (courseId: string, gradeVal: string) => void;
  replaceGradesAndSim: (nextGrades: Record<string, string>, nextSim: SimConfig) => void;
  applyYear1Preset: () => number;
  customCourses: Course[];
  addCustomCourse: (c: Partial<Course>) => void;
  deleteCustomCourse: (id: string) => void;
  academicMeta: AcademicMeta;
  updateAcademicMeta: (next: AcademicMeta) => void;
  simConfig: SimConfig;
  updateSimConfig: (next: SimConfig) => void;
  archive: ArchiveItem[];
  addArchiveItem: (item: Omit<ArchiveItem, 'id'>) => ArchiveItem;
  deleteArchiveItem: (id: number | string) => void;
  ddays: DdayItem[];
  addDdayEntry: (title: string, date: string, opts?: Partial<DdayItem>) => true | false | 'dup';
  deleteDday: (id: number) => void;
  syncOfficialDdays: () => {added: number; updated: number};
  checklist: string[];
  toggleChecklist: (id: string) => void;
  customRoadmap: CustomRoadmapItem[];
  addCustomRoadmap: (phaseKey: '2학년' | '3학년' | '4학년', text: string) => void;
  deleteCustomRoadmap: (id: string) => void;
  labBookmarks: string[];
  toggleLabBookmark: (labId: string) => void;
  appTracker: Record<string, TrackerEntry>;
  upsertTrackerEntry: (entry: TrackerEntry) => void;
  removeTrackerEntry: (id: string) => void;
  starVault: StarDraft[];
  saveStarVault: (list: StarDraft[]) => void;
  syllabusAnalyses: SyllabusAnalysisEntry[];
  saveSyllabusAnalyses: (list: SyllabusAnalysisEntry[]) => void;
  upsertSyllabusEntries: (incoming: SyllabusAnalysisEntry[]) => {addedCount: number; updatedCount: number};
  updateSyllabusEntry: (
    id: string,
    updater: (prev: SyllabusAnalysisEntry) => SyllabusAnalysisEntry,
  ) => void;
  deleteSyllabusEntry: (id: string) => void;
  aiHistory: AiHistoryEntry[];
  pushAiHistory: (entry: AiHistoryEntry) => void;
  clearAiHistory: () => void;
  apiKey: string;
  saveApiKey: (key: string) => void;
  geminiModel: string;
  setGeminiModel: (m: string) => void;

  // Backup & modals
  backupMeta: BackupMeta;
  hasUserData: boolean;
  triggerExportBackup: () => void;
  pendingRestore: {parsed: ParsedBackupPayload; fileName: string} | null;
  setPendingRestore: (p: {parsed: ParsedBackupPayload; fileName: string} | null) => void;
  confirmRestoreBackup: () => boolean;
  isProfileOpen: boolean;
  setIsProfileOpen: (open: boolean) => void;
  isCalendarOpen: boolean;
  setIsCalendarOpen: (open: boolean) => void;
  mailModalLabId: string | null;
  setMailModalLabId: (id: string | null) => void;
  trackModalState: {open: boolean; actId?: string; isManual?: boolean};
  setTrackModalState: (st: {open: boolean; actId?: string; isManual?: boolean}) => void;
  captureCourseId: string | null;
  setCaptureCourseId: (id: string | null) => void;
  starEditState: {open: boolean; draftId?: string};
  setStarEditState: (st: {open: boolean; draftId?: string}) => void;

  // Feeds
  activities: ActivityItem[];
  activitiesUpdatedAt: string;
  activitiesLoadError: boolean;
  schoolScanInfo: string;
  schoolBoardUrl: string;
  saraminMeta: SaraminMeta;
  reloadActivities: () => Promise<void>;

  // Derived computations
  allCourses: Course[];
  academicStats: AcademicStats;
  diagnosedJobs: DiagnosedJob[];
  bookmarkedLabs: typeof SEJONG_LABS;
  buildUnifiedProfileBlock: () => string;

  // Print helpers
  printSheet: PrintSheetState | null;
  triggerPrintCv: (labId: string) => void;
  triggerPrintCheatSheet: (items: StarDraft[], filterNote: string) => void;
  triggerPrintSimulator: () => void;
  triggerPrintAiReport: () => void;

  // Non-blocking toast notice
  notice: {message: string; tone: 'info' | 'success' | 'warning' | 'error'} | null;
  showNotice: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const CareerOsContext = createContext<CareerOsContextValue | null>(null);

export function CareerOsProvider({children}: {children: React.ReactNode}) {
  // Run legacy migration synchronously once before first read
  useState(() => {
    migrateLegacyCourseData();
    return true;
  });

  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = readJson<Partial<UserProfile>>(KEYS.profile, {});
    return {
      ...DEFAULT_PROFILE,
      ...(saved && typeof saved === 'object' ? saved : {}),
      exps: Array.isArray(saved?.exps) ? saved.exps : [],
      exploreVotes:
        saved?.exploreVotes && typeof saved.exploreVotes === 'object' && !Array.isArray(saved.exploreVotes)
          ? saved.exploreVotes
          : {},
    };
  });

  const [colorMode, setColorMode] = useState<'light' | 'dark'>(() => {
    const saved = readJson<Partial<UserProfile>>(KEYS.profile, {});
    return saved?._uiPrefs?.colorMode === 'dark' ? 'dark' : 'light';
  });

  const [grades, setGrades] = useState<Record<string, string>>(() => {
    const map = readJson<Record<string, string>>(KEYS.courseGrades, {});
    return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  });

  const [customCourses, setCustomCourses] = useState<Course[]>(() => {
    const list = readJson<Course[]>(KEYS.customCourses, []);
    return Array.isArray(list) ? list : [];
  });

  const [academicMeta, setAcademicMeta] = useState<AcademicMeta>(() => {
    const saved = readJson<Partial<AcademicMeta>>(KEYS.academicMeta, {});
    return {
      ...DEFAULT_ACADEMIC_META,
      ...(saved || {}),
      classic: {...DEFAULT_ACADEMIC_META.classic, ...(saved?.classic || {})},
    };
  });

  const [simConfig, setSimConfig] = useState<SimConfig>(() => {
    const saved = readJson<Partial<SimConfig>>(KEYS.simConfig, {});
    const mc = Number(saved?.maxCredits);
    return {
      maxCredits: [15, 18, 19, 21].includes(mc) ? mc : DEFAULT_SIM_CONFIG.maxCredits,
      overrides:
        saved?.overrides && typeof saved.overrides === 'object' && !Array.isArray(saved.overrides)
          ? saved.overrides
          : {},
    };
  });

  const [archive, setArchive] = useState<ArchiveItem[]>(() => {
    const list = readJson<ArchiveItem[]>(KEYS.archive, []);
    return Array.isArray(list) ? list : [];
  });

  const [ddays, setDdays] = useState<DdayItem[]>(() => loadInitialDdays());
  const [checklist, setChecklist] = useState<string[]>(() => {
    const list = readJson<string[]>(KEYS.checklist, []);
    return Array.isArray(list) ? list : [];
  });
  const [customRoadmap, setCustomRoadmap] = useState<CustomRoadmapItem[]>(() => {
    const list = readJson<CustomRoadmapItem[]>(KEYS.customRoadmap, []);
    return Array.isArray(list) ? list : [];
  });
  const [labBookmarks, setLabBookmarks] = useState<string[]>(() => {
    const list = readJson<string[]>(KEYS.labBookmarks, []);
    return Array.isArray(list) ? list : [];
  });
  const [appTracker, setAppTracker] = useState<Record<string, TrackerEntry>>(() => {
    const obj = readJson<Record<string, TrackerEntry>>(KEYS.appTracker, {});
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  });
  const [starVault, setStarVaultState] = useState<StarDraft[]>(() => {
    const list = readJson<StarDraft[]>(KEYS.starVault, []);
    return Array.isArray(list) ? list : [];
  });
  const [syllabusAnalyses, setSyllabusAnalysesState] = useState<SyllabusAnalysisEntry[]>(() => {
    const list = readJson<SyllabusAnalysisEntry[]>(KEYS.syllabusAnalyses, []);
    if (!Array.isArray(list)) return [];
    return list.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.courseName === 'string' &&
        typeof item.professorName === 'string',
    );
  });
  const [aiHistory, setAiHistory] = useState<AiHistoryEntry[]>(() => {
    const list = readJson<AiHistoryEntry[]>(AI_HISTORY_STORAGE, []);
    return Array.isArray(list) ? list : [];
  });
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem(API_KEY_STORAGE) || '');
  const [geminiModel, setGeminiModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(() => getBackupMeta());

  // Navigation & cross-tab states
  const [activeTab, setActiveTab] = useState<MainTabId>('os');
  const [osSubTab, setOsSubTab] = useState<OsSubTabId>('compass');
  const [exploreSubTab, setExploreSubTab] = useState<ExploreSubTabId>('diag');
  const [academySubTab, setAcademySubTab] = useState<AcademySubTabId>('grad');
  const [aiMode, setAiMode] = useState<AiModeId>('jd');

  const [labSearch, setLabSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [aiDraftInput, setAiDraftInput] = useState('');
  const [aiLinkedActivity, setAiLinkedActivity] = useState<ActivityBridgePayload | null>(null);
  const [starSelectedArchiveId, setStarSelectedArchiveId] = useState('');
  const [syllabusFocusTarget, setSyllabusFocusTarget] = useState<{
    courseGroupKey?: string;
    entryId?: string;
  } | null>(null);

  // Modal states
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [mailModalLabId, setMailModalLabId] = useState<string | null>(null);
  const [trackModalState, setTrackModalState] = useState<{
    open: boolean;
    actId?: string;
    isManual?: boolean;
  }>({open: false});
  const [captureCourseId, setCaptureCourseId] = useState<string | null>(null);
  const [starEditState, setStarEditState] = useState<{open: boolean; draftId?: string}>({
    open: false,
  });
  const [pendingRestore, setPendingRestore] = useState<{
    parsed: ParsedBackupPayload;
    fileName: string;
  } | null>(null);

  // Print state
  const [printSheet, setPrintSheet] = useState<PrintSheetState | null>(null);

  // Notice toast
  const [notice, setNotice] = useState<{
    message: string;
    tone: 'info' | 'success' | 'warning' | 'error';
  } | null>(null);

  const showNotice = useCallback(
    (message: string, tone: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      setNotice({message, tone});
    },
    [],
  );

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  // Activities feed state
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [activitiesUpdatedAt, setActivitiesUpdatedAt] = useState('로딩 중...');
  const [activitiesLoadError, setActivitiesLoadError] = useState(false);
  const [schoolScanInfo, setSchoolScanInfo] = useState('');
  const [schoolBoardUrl, setSchoolBoardUrl] = useState(
    'https://dept.sejong.ac.kr/aixee/intro/premployment.do',
  );
  const [saraminMeta, setSaraminMeta] = useState<SaraminMeta>({
    info: '',
    count: 0,
    attribution: 'Powered by 취업 사람인',
    url: 'https://www.saramin.co.kr',
    loadedFromLocal: false,
    splitMode: false,
  });

  const reloadActivities = useCallback(async () => {
    const ts = Date.now();
    try {
      const pubRes = await fetch(`./activities.json?t=${ts}`);
      if (!pubRes.ok) throw new Error('JSON load failed');
      const data = (await pubRes.json()) as {
        items?: ActivityItem[];
        updated_at?: string;
        school_scan_info?: string;
        school_board_url?: string;
        saramin_local_file?: string;
        saramin_info?: string;
        saramin_count?: number;
        saramin_attribution?: string;
        saramin_attribution_url?: string;
        saramin_split?: boolean;
      };
      const publicItems = Array.isArray(data.items) ? data.items : [];
      const localPath = safeLocalJsonPath(data.saramin_local_file);

      // Parallel fetch of local saramin feed (silent 404 handling)
      let localData: {
        items?: ActivityItem[];
        saramin_info?: string;
        saramin_attribution?: string;
        saramin_attribution_url?: string;
      } | null = null;
      try {
        const localRes = await fetch(`${localPath}?t=${ts}`);
        if (localRes.ok) {
          const parsed = (await localRes.json()) as {
            items?: ActivityItem[];
            saramin_info?: string;
            saramin_attribution?: string;
            saramin_attribution_url?: string;
          };
          if (parsed && Array.isArray(parsed.items)) localData = parsed;
        }
      } catch {
        localData = null;
      }

      const seenIds = new Set(publicItems.map((it) => it.id));
      const localItems = localData?.items
        ? localData.items.filter((it) => it && it.id && !seenIds.has(it.id))
        : [];
      const loadedLocal = !!localData && localItems.length > 0;

      setActivities([...publicItems, ...localItems]);
      setActivitiesLoadError(false);
      setSchoolScanInfo(data.school_scan_info || '');
      if (data.school_board_url) setSchoolBoardUrl(data.school_board_url);
      setSaraminMeta({
        info: loadedLocal
          ? localData?.saramin_info || `${localItems.length}건`
          : data.saramin_info || '',
        count: loadedLocal ? localItems.length : Number(data.saramin_count) || 0,
        attribution:
          localData?.saramin_attribution ||
          data.saramin_attribution ||
          'Powered by 취업 사람인',
        url:
          safeUrl(localData?.saramin_attribution_url || data.saramin_attribution_url) ||
          'https://www.saramin.co.kr',
        loadedFromLocal: loadedLocal,
        splitMode: !!data.saramin_split,
      });
      const baseUpdated = data.updated_at || '방금 갱신';
      setActivitiesUpdatedAt(
        loadedLocal ? `${baseUpdated} + 🔒 로컬 사람인 ${localItems.length}건` : baseUpdated,
      );
    } catch {
      setActivitiesLoadError(true);
      setActivitiesUpdatedAt('피드 로드 대기 중');
    }
  }, []);

  useEffect(() => {
    markStorageBootReady();
    void reloadActivities();
  }, [reloadActivities]);

  const refreshMeta = useCallback(() => {
    setBackupMeta(getBackupMeta());
  }, []);

  // Mutation handlers synced with localStorage
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setProfile((prev) => {
        const next: UserProfile = {
          ...prev,
          ...patch,
          _uiPrefs: {...(prev._uiPrefs || {}), ...(patch._uiPrefs || {})},
        };
        writeJson(KEYS.profile, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const toggleColorMode = useCallback(() => {
    setColorMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      setProfile((p) => {
        const updated: UserProfile = {
          ...p,
          _uiPrefs: {...(p._uiPrefs || {}), colorMode: next},
        };
        writeJson(KEYS.profile, updated);
        return updated;
      });
      return next;
    });
  }, []);

  const setExploreVote = useCallback(
    (trackId: string, status: ExploreVote) => {
      setProfile((prev) => {
        const votes = {...prev.exploreVotes};
        if (votes[trackId] === status) delete votes[trackId];
        else votes[trackId] = status;
        const next = {...prev, exploreVotes: votes};
        writeJson(KEYS.profile, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const toggleOnboardingCollapse = useCallback(() => {
    setProfile((prev) => {
      const ui = {...(prev._uiPrefs || {}), onbCollapsed: !prev._uiPrefs?.onbCollapsed};
      const next = {...prev, _uiPrefs: ui};
      writeJson(KEYS.profile, next);
      return next;
    });
  }, []);

  const persistGrades = useCallback(
    (map: Record<string, string>) => {
      writeJson(KEYS.courseGrades, map);
      writeJson(
        KEYS.takenCourses,
        Object.entries(map)
          .filter(([, g]) => isGradeEarned(g))
          .map(([id]) => id),
      );
      refreshMeta();
    },
    [refreshMeta],
  );

  const setCourseGrade = useCallback(
    (courseId: string, gradeVal: string) => {
      setGrades((prev) => {
        const next = {...prev};
        if (!gradeVal) delete next[courseId];
        else next[courseId] = gradeVal;
        persistGrades(next);
        return next;
      });
    },
    [persistGrades],
  );

  const replaceGradesAndSim = useCallback(
    (nextGrades: Record<string, string>, nextSim: SimConfig) => {
      setGrades(nextGrades);
      setSimConfig(nextSim);
      persistGrades(nextGrades);
      writeJson(KEYS.simConfig, nextSim);
      refreshMeta();
    },
    [persistGrades, refreshMeta],
  );

  const applyYear1Preset = useCallback(() => {
    let added = 0;
    setGrades((prev) => {
      const next = {...prev};
      YEAR1_COMPLETED_PRESET_IDS.forEach((id) => {
        if (!next[id]) {
          next[id] = 'P';
          added++;
        }
      });
      if (added > 0) persistGrades(next);
      return next;
    });
    return added;
  }, [persistGrades]);

  const addCustomCourse = useCallback(
    (c: Partial<Course>) => {
      const item: Course = {
        id: `cc-${Date.now()}`,
        sem: c.sem || '2학년 1학기',
        academicType: c.academicType || 'freeElec',
        abeekCat: c.abeekCat || 'none',
        cat: c.cat || 'ge',
        name: c.name || '사용자 등록 과목',
        credits: Math.max(1, Math.min(15, Number(c.credits) || 3)),
        priority: 'rec',
        coding: '없음',
        tracks: ['사용자 추가'],
        prereqIds: [],
        tip:
          c.academicType === 'freeElec'
            ? '사용자 직접 등록 (교선/자선 — 총학점·전체GPA만 합산)'
            : '사용자 직접 등록 과목',
        custom: true,
        openTerm: 'both',
        mathLoad: 'low',
      };
      setCustomCourses((prev) => {
        const next = [...prev, item];
        writeJson(KEYS.customCourses, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteCustomCourse = useCallback(
    (id: string) => {
      setCustomCourses((prev) => {
        const next = prev.filter((c) => c.id !== id);
        writeJson(KEYS.customCourses, next);
        return next;
      });
      setGrades((prev) => {
        if (!(id in prev)) return prev;
        const next = {...prev};
        delete next[id];
        persistGrades(next);
        return next;
      });
      setSimConfig((prev) => {
        if (!(id in prev.overrides)) return prev;
        const overrides = {...prev.overrides};
        delete overrides[id];
        const next = {...prev, overrides};
        writeJson(KEYS.simConfig, next);
        return next;
      });
      refreshMeta();
    },
    [persistGrades, refreshMeta],
  );

  const updateAcademicMeta = useCallback(
    (next: AcademicMeta) => {
      setAcademicMeta(next);
      writeJson(KEYS.academicMeta, next);
      refreshMeta();
    },
    [refreshMeta],
  );

  const updateSimConfig = useCallback(
    (next: SimConfig) => {
      setSimConfig(next);
      writeJson(KEYS.simConfig, next);
      refreshMeta();
    },
    [refreshMeta],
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

  const addDdayEntry = useCallback(
    (title: string, date: string, opts: Partial<DdayItem> = {}): true | false | 'dup' => {
      const cleanTitle = String(title || '').trim();
      if (!cleanTitle || !date) return false;
      if (ddays.some((d) => d.title === cleanTitle && d.date === date)) return 'dup';
      const entry: DdayItem = {
        id: Date.now(),
        title: cleanTitle,
        date,
        url: opts.url ? safeUrl(opts.url) : '',
        internalTab: opts.internalTab || '',
        internalSubTab: opts.internalSubTab || '',
        source: opts.source || '',
      };
      const next = [...ddays, entry].sort((a, b) => a.date.localeCompare(b.date));
      setDdays(next);
      writeJson(KEYS.dday, next);
      refreshMeta();
      return true;
    },
    [ddays, refreshMeta],
  );

  const deleteDday = useCallback(
    (id: number) => {
      setDdays((prev) => {
        const next = prev.filter((x) => x.id !== id);
        writeJson(KEYS.dday, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const syncOfficialDdays = useCallback(() => {
    const cleaned = ddays.filter(
      (d) => !LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`),
    );
    const todayStr = new Date().toISOString().slice(0, 10);
    let added = 0;
    let updated = 0;
    let seq = Date.now();
    const next = [...cleaned];
    OFFICIAL_UPCOMING_DDAYS.forEach((od) => {
      const match = next.find((d) => d.title === od.title && d.date === od.date);
      if (match) {
        if (!match.url || !match.internalTab) {
          Object.assign(match, {
            url: od.url,
            internalTab: od.internalTab,
            internalSubTab: od.internalSubTab,
            source: od.source,
          });
          updated++;
        }
      } else if (od.date >= todayStr) {
        next.push({id: seq++, ...od});
        added++;
      }
    });
    next.sort((a, b) => a.date.localeCompare(b.date));
    setDdays(next);
    writeJson(KEYS.dday, next);
    refreshMeta();
    return {added, updated};
  }, [ddays, refreshMeta]);

  const toggleChecklist = useCallback(
    (id: string) => {
      setChecklist((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
        writeJson(KEYS.checklist, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const addCustomRoadmap = useCallback(
    (phaseKey: '2학년' | '3학년' | '4학년', text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setCustomRoadmap((prev) => {
        const next = [...prev, {id: `crm-${Date.now()}`, phaseKey, text: clean}];
        writeJson(KEYS.customRoadmap, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteCustomRoadmap = useCallback(
    (id: string) => {
      setCustomRoadmap((prev) => {
        const next = prev.filter((x) => x.id !== id);
        writeJson(KEYS.customRoadmap, next);
        return next;
      });
      setChecklist((prev) => {
        const next = prev.filter((x) => x !== id);
        writeJson(KEYS.checklist, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const toggleLabBookmark = useCallback(
    (labId: string) => {
      setLabBookmarks((prev) => {
        const next = prev.includes(labId) ? prev.filter((x) => x !== labId) : [...prev, labId];
        writeJson(KEYS.labBookmarks, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const upsertTrackerEntry = useCallback(
    (entry: TrackerEntry) => {
      setAppTracker((prev) => {
        const next = {...prev, [entry.id]: entry};
        writeJson(KEYS.appTracker, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const removeTrackerEntry = useCallback(
    (id: string) => {
      setAppTracker((prev) => {
        const next = {...prev};
        delete next[id];
        writeJson(KEYS.appTracker, next);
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

  const saveSyllabusAnalyses = useCallback(
    (list: SyllabusAnalysisEntry[]) => {
      setSyllabusAnalysesState(list);
      writeJson(KEYS.syllabusAnalyses, list);
      refreshMeta();
    },
    [refreshMeta],
  );

  const upsertSyllabusEntries = useCallback(
    (incoming: SyllabusAnalysisEntry[]) => {
      let addedCount = 0;
      let updatedCount = 0;
      setSyllabusAnalysesState((prev) => {
        const res = previewAndMergeSyllabi(prev, incoming);
        addedCount = res.addedCount;
        updatedCount = res.updatedCount;
        writeJson(KEYS.syllabusAnalyses, res.merged);
        return res.merged;
      });
      refreshMeta();
      return {addedCount, updatedCount};
    },
    [refreshMeta],
  );

  const updateSyllabusEntry = useCallback(
    (id: string, updater: (prev: SyllabusAnalysisEntry) => SyllabusAnalysisEntry) => {
      setSyllabusAnalysesState((prev) => {
        const next = prev.map((item) =>
          item.id === id ? {...updater(item), updatedAt: new Date().toISOString()} : item,
        );
        writeJson(KEYS.syllabusAnalyses, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteSyllabusEntry = useCallback(
    (id: string) => {
      setSyllabusAnalysesState((prev) => {
        const next = prev.filter((item) => item.id !== id);
        writeJson(KEYS.syllabusAnalyses, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const pushAiHistory = useCallback((entry: AiHistoryEntry) => {
    setAiHistory((prev) => {
      const next = [entry, ...prev].slice(0, 12);
      try {
        localStorage.setItem(AI_HISTORY_STORAGE, JSON.stringify(next));
      } catch {
        // ignore storage quota error
      }
      return next;
    });
  }, []);

  const clearAiHistory = useCallback(() => {
    setAiHistory([]);
    localStorage.removeItem(AI_HISTORY_STORAGE);
  }, []);

  const saveApiKey = useCallback((key: string) => {
    const clean = key.trim();
    setApiKey(clean);
    if (!clean) localStorage.removeItem(API_KEY_STORAGE);
    else localStorage.setItem(API_KEY_STORAGE, clean);
  }, []);

  const triggerExportBackup = useCallback(() => {
    const nextMeta = exportCareerData();
    setBackupMeta(nextMeta);
    showNotice('백업 JSON 파일을 저장했습니다. (API 키 제외)', 'success');
  }, [showNotice]);

  const confirmRestoreBackup = useCallback(() => {
    if (!pendingRestore) return false;
    const ok = applyBackupRestore(pendingRestore.parsed);
    if (ok) {
      setPendingRestore(null);
      window.location.reload();
      return true;
    }
    showNotice('복원 중 저장공간 오류가 발생했습니다.', 'error');
    return false;
  }, [pendingRestore, showNotice]);

  // Derived data
  const allCourses = useMemo(() => getAllCourses(customCourses), [customCourses]);
  const academicStats = useMemo(
    () => computeAcademicStats(allCourses, grades, simConfig, academicMeta),
    [allCourses, grades, simConfig, academicMeta],
  );
  const diagnosedJobs = useMemo(
    () => runJobDiagnosis(profile, allCourses, grades, archive.length),
    [profile, allCourses, grades, archive.length],
  );
  const bookmarkedLabs = useMemo(
    () => SEJONG_LABS.filter((l) => labBookmarks.includes(l.id)),
    [labBookmarks],
  );

  // Navigation with legacy backward compatibility
  const navigateTo = useCallback(
    (tabName: string, subTabName = '', opts: NavigateOptions = {}) => {
      if (!tabName) return;
      let targetTab = tabName;
      let targetSub = subTabName;
      if (tabName === 'roadmap') {
        targetTab = 'os';
        targetSub = 'roadmap';
      } else if (tabName === 'academy' && ['labs', 'compare', 'jobs', 'diag'].includes(subTabName)) {
        targetTab = 'explore';
      } else if (opts.courseFilter && tabName === 'academy') {
        targetSub = 'courses';
      }

      if (['os', 'explore', 'academy', 'activity', 'ai'].includes(targetTab)) {
        setActiveTab(targetTab as MainTabId);
      }
      if (targetTab === 'os' && (targetSub === 'compass' || targetSub === 'roadmap')) {
        setOsSubTab(targetSub);
      } else if (
        targetTab === 'explore' &&
        ['diag', 'jobs', 'compare', 'labs'].includes(targetSub)
      ) {
        setExploreSubTab(targetSub as ExploreSubTabId);
      } else if (
        targetTab === 'academy' &&
        ['grad', 'courses', 'simulator', 'syllabus'].includes(targetSub)
      ) {
        setAcademySubTab(targetSub as AcademySubTabId);
      }

      if (opts.syllabusCourseKey || opts.syllabusEntryId) {
        setActiveTab('academy');
        setAcademySubTab('syllabus');
        setSyllabusFocusTarget({
          courseGroupKey: opts.syllabusCourseKey,
          entryId: opts.syllabusEntryId,
        });
      }

      if (opts.labSearch !== undefined) {
        setActiveTab('explore');
        setExploreSubTab('labs');
        setLabSearch(opts.labSearch);
      }
      if (opts.courseFilter !== undefined) {
        setCourseFilter(opts.courseFilter);
      }
      if (opts.activitySearch !== undefined) {
        setActiveTab('activity');
        setActivitySearch(opts.activitySearch);
      }
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [],
  );

  const launchAiFromActivity = useCallback(
    (payload: ActivityBridgePayload, mode: 'jd' | 'explain' | 'interview') => {
      const {act, jobMatch, stars, trackerEntry} = payload;
      setActiveTab('ai');
      if (mode === 'explain') {
        setAiMode('qa');
        setAiDraftInput(
          `[2학년 눈높이 산업 뉴스 해설 요청]\n- 기사 제목: ${act.title}\n- 출처/날짜: ${act.source} (${act.deadline})\n- 요약: ${act.summary}\n\n아래 3가지를 막 전공을 시작하는 문과 성향·저수학 전자공학과 2학년 눈높이로 쉽게 정리해 줘:\n1) 이 뉴스의 핵심 기술·산업 이슈가 무엇인지 수식 없이 쉽게 설명\n2) 이 트렌드로 채용이 늘어나는 관련 기업(대기업·외국계·국내 소부장)과 저수학·비코딩 직무(기술영업/CQE/SCM/장비CS 등)\n3) SEMICON 박람회 현직자 멘토링이나 나중에 면접에서 써먹을 1분 인사이트 요약 & 질문 2개`,
        );
      } else if (mode === 'interview') {
        setAiLinkedActivity(payload);
        setAiMode('interview');
      } else {
        setAiMode('jd');
        const cr = jobMatch?.readiness;
        const jobLine = jobMatch
          ? `\n- 매칭 직무: ${jobMatch.job.title}${cr && cr.total ? ` (내 과목 이수 ${cr.earned.length}/${cr.total}, 예정 +${cr.planned.length}, 미계획: ${cr.missing.slice(0, 3).join(', ') || '없음'})` : ''}`
          : '';
        const starLine = stars.length
          ? `\n- 자동 매칭된 내 STAR 경험 (${stars.length}건):\n${stars.map((s, i) => `  ${i + 1}) [${s.promptType}] ${s.headline} — ${String(s.star?.result || s.star?.action || '').slice(0, 80)}`).join('\n')}`
          : '';
        setAiDraftInput(
          `[${act.source}] ${act.title}\n- 분야: ${act.category} | 일정: ${act.deadline}\n- 요약: ${act.summary}\n- 추천 사유: ${act.match_reason || '-'}${jobLine}${starLine}${trackerEntry?.memo ? `\n- 내 지원 메모: ${trackerEntry.memo}` : ''}\n- 링크: ${act.url || '-'}\n\n(※ 원문 공고의 상세 자격요건·우대사항을 아래에 추가 붙여넣기하면 역산 로드맵이 더욱 정확해집니다.)`,
        );
      }
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [],
  );

  const askAiAboutCourse = useCallback(
    (courseId: string) => {
      const course = allCourses.find((c) => c.id === courseId);
      if (!course) return;
      const shortName = course.name.split(' [')[0];
      setActiveTab('ai');
      setAiMode('course');
      setAiDraftInput(
        `[2학년 전공 브리지 튜터 요청] "${shortName}" 과목을 막 배우려는 문과 성향·저수학 지향 전자공학과 학생이야.\n1) 복잡한 수식 유도 대신, 이 과목의 핵심 원리 3가지를 비유로 쉽게 설명해 줘.\n2) 실제 기술영업(TSE)·FAE·고객품질(CQE)·장비CS·공정 현장에서 이 개념이 언제 쓰이는지 알려줘.\n3) 시험/학점 방어와 포트폴리오 기록을 위해 어떤 개념·실험에 집중해야 할지 알려줘.`,
      );
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [allCourses],
  );

  const buildUnifiedProfileBlock = useCallback(() => {
    const ac = academicStats;
    const expMap: Record<string, string> = {
      fab: '반도체 공정실습',
      hw: '계측기/회로 실습',
      lab: '학부연구생/인턴십',
      cert: 'ADsP/기사 자격증',
      intern: '현장실습/인턴',
    };
    const codingLabel =
      profile.codingPref === 'low'
        ? '코딩 비선호 (C언어 최소화)'
        : profile.codingPref === 'mid'
          ? '파이썬/데이터 기초 가능'
          : 'C/C++·SW 개발 선호';
    const mathLabel =
      profile.mathPref === 'low'
        ? '수학 최소화 선호 (문과·소통형)'
        : profile.mathPref === 'mid'
          ? '기초 회로·통계 수준 무난'
          : '심화 수식 선호';
    const workLabel =
      profile.workStyle === 'people'
        ? '소통·기획·영업·품질 중심'
        : profile.workStyle === 'field'
          ? '현장·장비·실물 중심'
          : '사무·설계·분석 중심';
    const engLabel =
      profile.english === 'ih'
        ? 'IH / AL 이상'
        : profile.english === 'im'
          ? 'IM2 ~ IM3'
          : '취득 예정';
    const tracked = Object.values(appTracker).filter((e) => e && e.status);
    const archiveStr = archive.length
      ? archive
          .slice(0, 8)
          .map(
            (a, idx) =>
              `  ${idx + 1}) [${a.date} · ${a.category}] ${a.title}${a.detail ? ` — ${a.detail}` : ''}`,
          )
          .join('\n')
      : '  - 아직 아카이브 기록 없음';
    const starStr = starVault.length
      ? starVault
          .slice(0, 4)
          .map(
            (st, idx) =>
              `  ${idx + 1}) [${st.promptType} · ${st.company}] ${st.headline} — ${String(st.star?.result || st.star?.action || '').slice(0, 65)}`,
          )
          .join('\n')
      : '  - 저장된 STAR 초안 없음';
    const pct = ac.overallGpa > 0 ? ` / 백분율 ${(ac.overallGpa * 10 + 55).toFixed(1)}점` : '';
    const gpaCalc =
      ac.overallGpa > 0
        ? `${ac.overallGpa.toFixed(2)}(전공 ${ac.majorGpa > 0 ? ac.majorGpa.toFixed(2) : '-'}${pct})`
        : '미입력';

    return `[지원자 프로필 & Career OS v8.0 실시간 컨텍스트]
- 전공/과정: ${profile.major} (단일전공, ABEEK 필수, 학사 졸업, 군필 스트레이트 2027[2학년]→2028[3학년]→2029[4학년]→2030.02 졸업)
- 학년/학점/영어: ${profile.grade}학년 | ${profile.gpa}/4.5 | ${engLabel}
- 3축 성향: 코딩[${codingLabel}] / 수학[${mathLabel}] / 환경[${workLabel}]
- 핵심스펙: ${profile.exps.length ? profile.exps.map((e) => expMap[e] || e).join(', ') : '아직 없음'}
- [학교 학사]: GPA ${gpaCalc} | 총학점 ${ac.totalEarned}/130(예정포함 ${ac.totalWithPlan}) | 교양필수 ${ac.libEarned}/31 | 전필 ${ac.majorReqEarned}/33(예정포함 ${ac.majorReqWithPlan}, 초과이월 ${ac.majorReqOverflowEarned}) | 전선 ${ac.majorElecEarned}/39 | 인증제 ${ac.certPassedCount}/2
- [ABEEK 필수]: 전문교양 ${ac.abeekGeWithPlan}/14 | MSC ${ac.abeekMscWithPlan}/27 | 공학주제 ${ac.abeekMajorWithPlan}/45 | 일반영역 ${ac.genAreaWithPlan}/24 | 설계 ${ac.designWithPlan}/9(요소 ${ac.elemActiveCount}/2) | 실험 ${ac.labWithPlan}/1+ | HW11 ${ac.hw11ActiveCount}/11
- 이수완료(${ac.takenCourses.length}): ${ac.takenCourses.join(', ') || '없음'}
- 수강예정(${ac.plannedCourses.length}): ${ac.plannedCourses.join(', ') || '없음'}
- 지원/체험 추적 공고: ${tracked.length ? tracked.slice(0, 6).map((t) => `${t.title}(${t.status})`).join(', ') : '없음'}
- 북마크 연구실: ${bookmarkedLabs.map((l) => `${l.prof}(${l.track})`).join(', ') || '없음'}
- 주요 D-Day: ${ddays.slice(0, 3).map((d) => `${d.title}(${d.date})`).join(', ') || '없음'}
- 스펙 아카이브(${archive.length}건):
${archiveStr}
- STAR 자소서 핵심 경험(${starVault.length}건):
${starStr}`;
  }, [academicStats, profile, appTracker, archive, starVault, bookmarkedLabs, ddays]);

  // Print orchestrators
  const triggerPrintCv = useCallback((labId: string) => {
    setPrintSheet({mode: 'cv', labId});
    setTimeout(() => {
      document.body.classList.add('print-mode-sheet');
      const cleanup = () => {
        document.body.classList.remove('print-mode-sheet');
        setPrintSheet(null);
      };
      window.addEventListener('afterprint', cleanup, {once: true});
      window.print();
      setTimeout(cleanup, 1500);
    }, 80);
  }, []);

  const triggerPrintCheatSheet = useCallback((items: StarDraft[], filterNote: string) => {
    setPrintSheet({mode: 'cheatsheet', starItems: items, filterNote});
    setTimeout(() => {
      document.body.classList.add('print-mode-sheet');
      const cleanup = () => {
        document.body.classList.remove('print-mode-sheet');
        setPrintSheet(null);
      };
      window.addEventListener('afterprint', cleanup, {once: true});
      window.print();
      setTimeout(cleanup, 1500);
    }, 80);
  }, []);

  const triggerPrintSimulator = useCallback(() => {
    document.body.classList.add('print-mode-simulator');
    const cleanup = () => document.body.classList.remove('print-mode-simulator');
    window.addEventListener('afterprint', cleanup, {once: true});
    window.print();
    setTimeout(cleanup, 1200);
  }, []);

  const triggerPrintAiReport = useCallback(() => {
    window.print();
  }, []);

  const value: CareerOsContextValue = {
    activeTab,
    osSubTab,
    exploreSubTab,
    academySubTab,
    aiMode,
    colorMode,
    toggleColorMode,
    setActiveTab,
    setOsSubTab,
    setExploreSubTab,
    setAcademySubTab,
    setAiMode,
    navigateTo,
    labSearch,
    setLabSearch,
    courseFilter,
    setCourseFilter,
    activitySearch,
    setActivitySearch,
    aiDraftInput,
    setAiDraftInput,
    aiLinkedActivity,
    setAiLinkedActivity,
    starSelectedArchiveId,
    setStarSelectedArchiveId,
    syllabusFocusTarget,
    setSyllabusFocusTarget,
    launchAiFromActivity,
    askAiAboutCourse,
    profile,
    updateProfile,
    setExploreVote,
    toggleOnboardingCollapse,
    grades,
    setCourseGrade,
    replaceGradesAndSim,
    applyYear1Preset,
    customCourses,
    addCustomCourse,
    deleteCustomCourse,
    academicMeta,
    updateAcademicMeta,
    simConfig,
    updateSimConfig,
    archive,
    addArchiveItem,
    deleteArchiveItem,
    ddays,
    addDdayEntry,
    deleteDday,
    syncOfficialDdays,
    checklist,
    toggleChecklist,
    customRoadmap,
    addCustomRoadmap,
    deleteCustomRoadmap,
    labBookmarks,
    toggleLabBookmark,
    appTracker,
    upsertTrackerEntry,
    removeTrackerEntry,
    starVault,
    saveStarVault,
    syllabusAnalyses,
    saveSyllabusAnalyses,
    upsertSyllabusEntries,
    updateSyllabusEntry,
    deleteSyllabusEntry,
    aiHistory,
    pushAiHistory,
    clearAiHistory,
    apiKey,
    saveApiKey,
    geminiModel,
    setGeminiModel,
    backupMeta,
    hasUserData: hasAnyUserData(),
    triggerExportBackup,
    pendingRestore,
    setPendingRestore,
    confirmRestoreBackup,
    isProfileOpen,
    setIsProfileOpen,
    isCalendarOpen,
    setIsCalendarOpen,
    mailModalLabId,
    setMailModalLabId,
    trackModalState,
    setTrackModalState,
    captureCourseId,
    setCaptureCourseId,
    starEditState,
    setStarEditState,
    activities,
    activitiesUpdatedAt,
    activitiesLoadError,
    schoolScanInfo,
    schoolBoardUrl,
    saraminMeta,
    reloadActivities,
    allCourses,
    academicStats,
    diagnosedJobs,
    bookmarkedLabs,
    buildUnifiedProfileBlock,
    printSheet,
    triggerPrintCv,
    triggerPrintCheatSheet,
    triggerPrintSimulator,
    triggerPrintAiReport,
    notice,
    showNotice,
  };

  return <CareerOsContext.Provider value={value}>{children}</CareerOsContext.Provider>;
}

export function useCareerOs(): CareerOsContextValue {
  const ctx = useContext(CareerOsContext);
  if (!ctx) throw new Error('useCareerOs must be used inside CareerOsProvider');
  return ctx;
}
