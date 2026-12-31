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
  KEYS,
  normalizeClippedActivities,
  normalizeRoutineTracker,
  parseStoredValue,
  readJson,
  writeJson,
} from '../core/storage';
import {isLocalhostRuntime, safeLocalJsonPath, safeUrl} from '../core/utils';
import {SEJONG_LABS} from '../data/labs_29';
import {
  LEGACY_SAMPLE_DDAY_SIGNATURES,
  OFFICIAL_UPCOMING_DDAYS,
} from '../data/schedule_official';
import type {
  ActivityItem,
  CustomClippedActivity,
  CustomRoadmapItem,
  DdayItem,
  ExploreVote,
  Lab,
  RoutineTrackerState,
  SaraminMeta,
  TrackerEntry,
  UserProfile,
} from '../types/domain';
import {usePortfolioActions} from './PortfolioAiContext';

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

function loadInitialDdays(): DdayItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEYS.dday);
  } catch {
    raw = null;
  }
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

export interface CareerFeedStateValue {
  profile: UserProfile;
  ddays: DdayItem[];
  checklist: string[];
  customRoadmap: CustomRoadmapItem[];
  labBookmarks: string[];
  bookmarkedLabs: Lab[];
  appTracker: Record<string, TrackerEntry>;
  clippedActivities: CustomClippedActivity[];
  routineTracker: RoutineTrackerState;
  activities: ActivityItem[];
  rawFeedActivities: ActivityItem[];
  activitiesUpdatedAt: string;
  activitiesLoadError: boolean;
  schoolScanInfo: string;
  schoolBoardUrl: string;
  saraminMeta: SaraminMeta;
}

export interface CareerFeedActionsValue {
  updateProfile: (patch: Partial<UserProfile>) => void;
  setExploreVote: (trackId: string, status: ExploreVote) => void;
  toggleOnboardingCollapse: () => void;
  addDdayEntry: (title: string, date: string, opts?: Partial<DdayItem>) => true | false | 'dup';
  deleteDday: (id: number) => void;
  syncOfficialDdays: () => {added: number; updated: number};
  toggleChecklist: (id: string) => void;
  addCustomRoadmap: (phaseKey: '2학년' | '3학년' | '4학년', text: string) => void;
  deleteCustomRoadmap: (id: string) => void;
  toggleLabBookmark: (labId: string) => void;
  upsertTrackerEntry: (entry: TrackerEntry) => void;
  removeTrackerEntry: (id: string) => void;
  upsertClippedActivity: (item: CustomClippedActivity) => void;
  deleteClippedActivity: (id: string) => void;
  incrementJobdaCount: (delta?: number) => void;
  setJobdaMonthlyTarget: (target: number) => void;
  dismissSeasonAlert: (alertId: string) => void;
  updateRoutineTracker: (next: RoutineTrackerState) => void;
  reloadActivities: () => Promise<void>;
  hydrateFeedData: (hydrated: Record<string, string>) => void;
}

const CareerFeedStateContext = createContext<CareerFeedStateValue | null>(null);
const CareerFeedActionsContext = createContext<CareerFeedActionsValue | null>(null);

export function CareerFeedProvider({children}: {children: React.ReactNode}) {
  const {refreshMeta} = usePortfolioActions();

  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = readJson<Partial<UserProfile>>(KEYS.profile, {});
    return {
      ...DEFAULT_PROFILE,
      ...(saved && typeof saved === 'object' ? saved : {}),
      exps: Array.isArray(saved?.exps) ? saved.exps : [],
      exploreVotes:
        saved?.exploreVotes &&
        typeof saved.exploreVotes === 'object' &&
        !Array.isArray(saved.exploreVotes)
          ? saved.exploreVotes
          : {},
    };
  });

  const [ddays, setDdays] = useState<DdayItem[]>(() => loadInitialDdays());
  const ddaysRef = useRef(ddays);
  ddaysRef.current = ddays;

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

  const [clippedActivities, setClippedActivities] = useState<CustomClippedActivity[]>(() =>
    normalizeClippedActivities(readJson<unknown>(KEYS.clippedActivities, [])),
  );

  const [routineTracker, setRoutineTracker] = useState<RoutineTrackerState>(() =>
    normalizeRoutineTracker(readJson<unknown>(KEYS.routineTracker, null)),
  );

  const [rawFeedActivities, setRawFeedActivities] = useState<ActivityItem[]>([]);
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

      // Strictly limit local Saramin feed fetch to localhost / 127.0.0.1
      // so GitHub Pages production console has 0 404 errors.
      let localData: {
        items?: ActivityItem[];
        saramin_info?: string;
        saramin_attribution?: string;
        saramin_attribution_url?: string;
      } | null = null;

      if (isLocalhostRuntime()) {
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
      }

      const seenIds = new Set(publicItems.map((it) => it.id));
      const localItems = localData?.items
        ? localData.items.filter((it) => it && it.id && !seenIds.has(it.id))
        : [];
      const loadedLocal = Boolean(localData && localItems.length > 0);

      setRawFeedActivities([...publicItems, ...localItems]);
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
        splitMode: Boolean(data.saramin_split),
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
    void reloadActivities();
  }, [reloadActivities]);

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

  const addDdayEntry = useCallback(
    (title: string, date: string, opts: Partial<DdayItem> = {}): true | false | 'dup' => {
      const cleanTitle = String(title || '').trim();
      if (!cleanTitle || !date) return false;
      const cur = ddaysRef.current;
      if (cur.some((d) => d.title === cleanTitle && d.date === date)) return 'dup';
      const entry: DdayItem = {
        id: Date.now(),
        title: cleanTitle,
        date,
        url: opts.url ? safeUrl(opts.url) : '',
        internalTab: opts.internalTab || '',
        internalSubTab: opts.internalSubTab || '',
        source: opts.source || '',
      };
      const next = [...cur, entry].sort((a, b) => a.date.localeCompare(b.date));
      setDdays(next);
      writeJson(KEYS.dday, next);
      refreshMeta();
      return true;
    },
    [refreshMeta],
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
    const cleaned = ddaysRef.current.filter(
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
  }, [refreshMeta]);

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

  const upsertClippedActivity = useCallback(
    (item: CustomClippedActivity) => {
      const normalizedItem: CustomClippedActivity = {
        ...item,
        isUserClipped: true,
        source_type: item.source_type || 'manual',
        clippedAt: item.clippedAt || new Date().toISOString(),
      };
      setClippedActivities((prev) => {
        const exists = prev.some((x) => x.id === normalizedItem.id);
        const next = exists
          ? prev.map((x) => (x.id === normalizedItem.id ? normalizedItem : x))
          : [normalizedItem, ...prev];
        writeJson(KEYS.clippedActivities, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteClippedActivity = useCallback(
    (id: string) => {
      setClippedActivities((prev) => {
        const next = prev.filter((x) => x.id !== id);
        writeJson(KEYS.clippedActivities, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const updateRoutineTracker = useCallback(
    (nextRaw: RoutineTrackerState) => {
      const normalized = normalizeRoutineTracker(nextRaw);
      setRoutineTracker(normalized);
      writeJson(KEYS.routineTracker, normalized);
      refreshMeta();
    },
    [refreshMeta],
  );

  const incrementJobdaCount = useCallback(
    (delta = 1) => {
      setRoutineTracker((prev) => {
        const cur = normalizeRoutineTracker(prev);
        const next: RoutineTrackerState = {
          ...cur,
          jobdaMonthlyCount: {
            ...cur.jobdaMonthlyCount,
            count: Math.max(0, cur.jobdaMonthlyCount.count + delta),
          },
        };
        writeJson(KEYS.routineTracker, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const setJobdaMonthlyTarget = useCallback(
    (target: number) => {
      setRoutineTracker((prev) => {
        const cur = normalizeRoutineTracker(prev);
        const next: RoutineTrackerState = {
          ...cur,
          jobdaMonthlyCount: {
            ...cur.jobdaMonthlyCount,
            target: Math.max(1, Math.min(30, Math.round(target || 4))),
          },
        };
        writeJson(KEYS.routineTracker, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const dismissSeasonAlert = useCallback(
    (alertId: string) => {
      setRoutineTracker((prev) => {
        const cur = normalizeRoutineTracker(prev);
        const next: RoutineTrackerState = {
          ...cur,
          dismissedSeasonAlerts: {
            ...cur.dismissedSeasonAlerts,
            [alertId]: new Date().toISOString(),
          },
        };
        writeJson(KEYS.routineTracker, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const hydrateFeedData = useCallback((hydrated: Record<string, string>) => {
    if (hydrated[KEYS.profile]) {
      const saved = parseStoredValue<Partial<UserProfile>>(hydrated[KEYS.profile], {});
      setProfile({
        ...DEFAULT_PROFILE,
        ...(saved && typeof saved === 'object' ? saved : {}),
        exps: Array.isArray(saved?.exps) ? saved.exps : [],
        exploreVotes:
          saved?.exploreVotes &&
          typeof saved.exploreVotes === 'object' &&
          !Array.isArray(saved.exploreVotes)
            ? saved.exploreVotes
            : {},
      });
    }
    if (hydrated[KEYS.dday]) {
      const list = parseStoredValue<DdayItem[]>(hydrated[KEYS.dday], []);
      if (Array.isArray(list)) setDdays(list);
    }
    if (hydrated[KEYS.checklist]) {
      const list = parseStoredValue<string[]>(hydrated[KEYS.checklist], []);
      if (Array.isArray(list)) setChecklist(list);
    }
    if (hydrated[KEYS.customRoadmap]) {
      const list = parseStoredValue<CustomRoadmapItem[]>(hydrated[KEYS.customRoadmap], []);
      if (Array.isArray(list)) setCustomRoadmap(list);
    }
    if (hydrated[KEYS.labBookmarks]) {
      const list = parseStoredValue<string[]>(hydrated[KEYS.labBookmarks], []);
      if (Array.isArray(list)) setLabBookmarks(list);
    }
    if (hydrated[KEYS.appTracker]) {
      const obj = parseStoredValue<Record<string, TrackerEntry>>(hydrated[KEYS.appTracker], {});
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) setAppTracker(obj);
    }
    if (hydrated[KEYS.clippedActivities]) {
      setClippedActivities(
        normalizeClippedActivities(parseStoredValue<unknown>(hydrated[KEYS.clippedActivities], [])),
      );
    }
    if (hydrated[KEYS.routineTracker]) {
      setRoutineTracker(
        normalizeRoutineTracker(parseStoredValue<unknown>(hydrated[KEYS.routineTracker], null)),
      );
    }
  }, []);

  const bookmarkedLabs = useMemo(
    () => SEJONG_LABS.filter((l) => labBookmarks.includes(l.id)),
    [labBookmarks],
  );

  const activities = useMemo<ActivityItem[]>(() => {
    if (!clippedActivities.length) return rawFeedActivities;
    const clippedIds = new Set(clippedActivities.map((c) => c.id));
    return [...clippedActivities, ...rawFeedActivities.filter((a) => !clippedIds.has(a.id))];
  }, [clippedActivities, rawFeedActivities]);

  const stateValue = useMemo<CareerFeedStateValue>(
    () => ({
      profile,
      ddays,
      checklist,
      customRoadmap,
      labBookmarks,
      bookmarkedLabs,
      appTracker,
      clippedActivities,
      routineTracker,
      activities,
      rawFeedActivities,
      activitiesUpdatedAt,
      activitiesLoadError,
      schoolScanInfo,
      schoolBoardUrl,
      saraminMeta,
    }),
    [
      profile,
      ddays,
      checklist,
      customRoadmap,
      labBookmarks,
      bookmarkedLabs,
      appTracker,
      clippedActivities,
      routineTracker,
      activities,
      rawFeedActivities,
      activitiesUpdatedAt,
      activitiesLoadError,
      schoolScanInfo,
      schoolBoardUrl,
      saraminMeta,
    ],
  );

  const actionsValue = useMemo<CareerFeedActionsValue>(
    () => ({
      updateProfile,
      setExploreVote,
      toggleOnboardingCollapse,
      addDdayEntry,
      deleteDday,
      syncOfficialDdays,
      toggleChecklist,
      addCustomRoadmap,
      deleteCustomRoadmap,
      toggleLabBookmark,
      upsertTrackerEntry,
      removeTrackerEntry,
      upsertClippedActivity,
      deleteClippedActivity,
      incrementJobdaCount,
      setJobdaMonthlyTarget,
      dismissSeasonAlert,
      updateRoutineTracker,
      reloadActivities,
      hydrateFeedData,
    }),
    [
      updateProfile,
      setExploreVote,
      toggleOnboardingCollapse,
      addDdayEntry,
      deleteDday,
      syncOfficialDdays,
      toggleChecklist,
      addCustomRoadmap,
      deleteCustomRoadmap,
      toggleLabBookmark,
      upsertTrackerEntry,
      removeTrackerEntry,
      upsertClippedActivity,
      deleteClippedActivity,
      incrementJobdaCount,
      setJobdaMonthlyTarget,
      dismissSeasonAlert,
      updateRoutineTracker,
      reloadActivities,
      hydrateFeedData,
    ],
  );

  return (
    <CareerFeedActionsContext.Provider value={actionsValue}>
      <CareerFeedStateContext.Provider value={stateValue}>
        {children}
      </CareerFeedStateContext.Provider>
    </CareerFeedActionsContext.Provider>
  );
}

export function useFeedState(): CareerFeedStateValue {
  const ctx = useContext(CareerFeedStateContext);
  if (!ctx) throw new Error('useFeedState must be used inside CareerFeedProvider');
  return ctx;
}

export function useFeedActions(): CareerFeedActionsValue {
  const ctx = useContext(CareerFeedActionsContext);
  if (!ctx) throw new Error('useFeedActions must be used inside CareerFeedProvider');
  return ctx;
}

export const useCareerFeedState = useFeedState;
export const useCareerFeedActions = useFeedActions;
