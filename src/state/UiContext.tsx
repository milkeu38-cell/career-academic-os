import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {KEYS, readJson, writeJson} from '../core/storage';
import type {
  AcademySubTabId,
  ActivityBridgePayload,
  AiModeId,
  ExploreSubTabId,
  MainTabId,
  NavigateOptions,
  OsSubTabId,
  ParsedBackupPayload,
  PrintSheetState,
  StarDraft,
  ThemeMode,
} from '../types/domain';
import {
  buildLegacyNavigateIntent,
  consumeNavigationIntent,
  publishNavigationIntent,
  subscribeNavigationIntent,
  type NavigationIntent,
} from '../utils/navigationBus';
import {
  getNextColorMode,
  getThemeColorMetaHex,
  readBootPrefs,
  resolveInitialColorMode,
  writeBootPrefs,
} from '../utils/storageEngine';

export interface NoticeState {
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface HighlightedEntityState {
  entityType?: string;
  entityId: string;
  token: number;
}

export type CloudSyncModalTabId = 'setup' | 'pairing' | 'timemachine';

export interface UiStateValue {
  activeTab: MainTabId;
  osSubTab: OsSubTabId;
  exploreSubTab: ExploreSubTabId;
  academySubTab: AcademySubTabId;
  aiMode: AiModeId;
  colorMode: ThemeMode;
  sidebarCollapsed: boolean;
  isMobileSidebarOpen: boolean;
  labSearch: string;
  companySearch: string;
  jobSearch: string;
  courseSearch: string;
  courseFilter: string;
  activitySearch: string;
  activityEligibilityFilter: string;
  aiDraftInput: string;
  aiLinkedActivity: ActivityBridgePayload | null;
  starSelectedArchiveId: string;
  syllabusFocusTarget: {courseGroupKey?: string; entryId?: string} | null;
  activeIntent: NavigationIntent | null;
  highlightedEntity: HighlightedEntityState | null;
  pendingRestore: {parsed: ParsedBackupPayload; fileName: string} | null;
  backupPickerTick: number;
  isCommandPaletteOpen: boolean;
  isSnapshotModalOpen: boolean;
  isClipperModalOpen: boolean;
  isCloudSyncModalOpen: boolean;
  cloudSyncModalTab: CloudSyncModalTabId;
  isProfileOpen: boolean;
  isCalendarOpen: boolean;
  mailModalLabId: string | null;
  trackModalState: {open: boolean; actId?: string; isManual?: boolean};
  captureCourseId: string | null;
  starEditState: {open: boolean; draftId?: string};
  printSheet: PrintSheetState | null;
  notice: NoticeState | null;
}

export interface UiActionsValue {
  setActiveTab: (tab: MainTabId) => void;
  setOsSubTab: (sub: OsSubTabId) => void;
  setExploreSubTab: (sub: ExploreSubTabId) => void;
  setAcademySubTab: (sub: AcademySubTabId) => void;
  setAiMode: (mode: AiModeId) => void;
  setColorMode: (mode: ThemeMode) => void;
  toggleColorMode: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setIsMobileSidebarOpen: (open: boolean) => void;
  setLabSearch: (v: string) => void;
  setCompanySearch: (v: string) => void;
  setJobSearch: (v: string) => void;
  setCourseSearch: (v: string) => void;
  setCourseFilter: (v: string) => void;
  setActivitySearch: (v: string) => void;
  setActivityEligibilityFilter: (v: string) => void;
  setAiDraftInput: (v: string) => void;
  setAiLinkedActivity: (p: ActivityBridgePayload | null) => void;
  setStarSelectedArchiveId: (id: string) => void;
  setSyllabusFocusTarget: (target: {courseGroupKey?: string; entryId?: string} | null) => void;
  navigateTo: (tab: string, subTab?: string, opts?: NavigateOptions) => void;
  publishIntent: (intent: NavigationIntent) => NavigationIntent;
  consumeTabIntent: (tab?: MainTabId) => NavigationIntent | null;
  launchAiFromActivity: (
    payload: ActivityBridgePayload,
    mode: 'jd' | 'explain' | 'interview',
  ) => void;
  setPendingRestore: (p: {parsed: ParsedBackupPayload; fileName: string} | null) => void;
  requestBackupFilePicker: () => void;
  setIsCommandPaletteOpen: (open: boolean) => void;
  setIsSnapshotModalOpen: (open: boolean) => void;
  setIsClipperModalOpen: (open: boolean) => void;
  setIsCloudSyncModalOpen: (open: boolean) => void;
  setCloudSyncModalTab: (tab: CloudSyncModalTabId) => void;
  openCloudSyncModal: (tab?: CloudSyncModalTabId) => void;
  setIsProfileOpen: (open: boolean) => void;
  setIsCalendarOpen: (open: boolean) => void;
  setMailModalLabId: (id: string | null) => void;
  setTrackModalState: (st: {open: boolean; actId?: string; isManual?: boolean}) => void;
  setCaptureCourseId: (id: string | null) => void;
  setStarEditState: (st: {open: boolean; draftId?: string}) => void;
  triggerPrintCv: (labId: string) => void;
  triggerPrintCheatSheet: (items: StarDraft[], filterNote: string) => void;
  triggerPrintSimulator: () => void;
  triggerPrintAiReport: () => void;
  showNotice: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const UiStateContext = createContext<UiStateValue | null>(null);
const UiActionsContext = createContext<UiActionsValue | null>(null);

export function UiProvider({children}: {children: React.ReactNode}) {
  const [colorMode, setColorModeState] = useState<ThemeMode>(() => resolveInitialColorMode());
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(() =>
    Boolean(readBootPrefs().sidebarCollapsed),
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [activeTab, setActiveTabState] = useState<MainTabId>('os');
  const [osSubTab, setOsSubTab] = useState<OsSubTabId>('compass');
  const [exploreSubTab, setExploreSubTab] = useState<ExploreSubTabId>('diag');
  const [academySubTab, setAcademySubTab] = useState<AcademySubTabId>('grad');
  const [aiMode, setAiMode] = useState<AiModeId>('jd');

  const [labSearch, setLabSearch] = useState('');
  const [companySearch, setCompanySearch] = useState('');
  const [jobSearch, setJobSearch] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [activityEligibilityFilter, setActivityEligibilityFilter] = useState('all');
  const [aiDraftInput, setAiDraftInput] = useState('');
  const [aiLinkedActivity, setAiLinkedActivity] = useState<ActivityBridgePayload | null>(null);
  const [starSelectedArchiveId, setStarSelectedArchiveId] = useState('');
  const [syllabusFocusTarget, setSyllabusFocusTarget] = useState<{
    courseGroupKey?: string;
    entryId?: string;
  } | null>(null);
  const [activeIntent, setActiveIntent] = useState<NavigationIntent | null>(null);
  const [highlightedEntity, setHighlightedEntity] = useState<HighlightedEntityState | null>(null);
  const [backupPickerTick, setBackupPickerTick] = useState(0);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [isClipperModalOpen, setIsClipperModalOpen] = useState(false);
  const [isCloudSyncModalOpen, setIsCloudSyncModalOpen] = useState(false);
  const [cloudSyncModalTab, setCloudSyncModalTab] = useState<CloudSyncModalTabId>('setup');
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

  const [printSheet, setPrintSheet] = useState<PrintSheetState | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', colorMode);
    document.documentElement.style.colorScheme = colorMode === 'light' ? 'light' : 'dark';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', getThemeColorMetaHex(colorMode));
    }
  }, [colorMode]);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    writeBootPrefs({sidebarCollapsed: collapsed});
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsedState((prev) => {
      const next = !prev;
      writeBootPrefs({sidebarCollapsed: next});
      return next;
    });
  }, []);

  const setActiveTab = useCallback((tab: MainTabId) => {
    setActiveTabState(tab);
    setIsMobileSidebarOpen(false);
    writeBootPrefs({activeTab: tab});
  }, []);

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

  useEffect(() => {
    if (!highlightedEntity) return;
    const t = setTimeout(() => setHighlightedEntity(null), 2200);
    return () => clearTimeout(t);
  }, [highlightedEntity]);

  const requestBackupFilePicker = useCallback(() => {
    setBackupPickerTick((n) => n + 1);
  }, []);

  const openCloudSyncModal = useCallback((tab?: CloudSyncModalTabId) => {
    if (tab) setCloudSyncModalTab(tab);
    setIsCloudSyncModalOpen(true);
  }, []);

  const persistColorModeChoice = useCallback((next: ThemeMode) => {
    writeBootPrefs({colorMode: next});
    const existingProfile = readJson<Record<string, unknown>>(KEYS.profile, {});
    if (existingProfile && typeof existingProfile === 'object' && !Array.isArray(existingProfile)) {
      const uiPrefs =
        existingProfile._uiPrefs && typeof existingProfile._uiPrefs === 'object'
          ? (existingProfile._uiPrefs as Record<string, unknown>)
          : {};
      writeJson(KEYS.profile, {
        ...existingProfile,
        _uiPrefs: {...uiPrefs, colorMode: next},
      });
    }
  }, []);

  const setColorMode = useCallback(
    (next: ThemeMode) => {
      setColorModeState(next);
      persistColorModeChoice(next);
    },
    [persistColorModeChoice],
  );

  const toggleColorMode = useCallback(() => {
    setColorModeState((prev) => {
      const next = getNextColorMode(prev);
      persistColorModeChoice(next);
      return next;
    });
  }, [persistColorModeChoice]);

  // Consume cross-tab deep-link intents from navigationBus
  useEffect(() => {
    return subscribeNavigationIntent((intent) => {
      setActiveIntent(intent);
      setActiveTabState(intent.tab);
      writeBootPrefs({activeTab: intent.tab});

      if (intent.tab === 'os' && (intent.subTab === 'compass' || intent.subTab === 'roadmap')) {
        setOsSubTab(intent.subTab);
      } else if (
        intent.tab === 'explore' &&
        intent.subTab &&
        ['diag', 'jobs', 'compare', 'labs'].includes(intent.subTab)
      ) {
        setExploreSubTab(intent.subTab as ExploreSubTabId);
      } else if (
        intent.tab === 'academy' &&
        intent.subTab &&
        ['grad', 'courses', 'simulator', 'internship', 'syllabus'].includes(intent.subTab)
      ) {
        setAcademySubTab(intent.subTab as AcademySubTabId);
      } else if (
        intent.tab === 'ai' &&
        intent.subTab &&
        ['jd', 'course', 'qa', 'interview', 'star'].includes(intent.subTab)
      ) {
        setAiMode(intent.subTab as AiModeId);
      }

      if (intent.syllabusCourseKey || (intent.entityType === 'syllabus' && intent.entityId)) {
        setSyllabusFocusTarget({
          courseGroupKey: intent.syllabusCourseKey,
          entryId: intent.entityType === 'syllabus' ? intent.entityId : undefined,
        });
      }

      if (intent.courseFilter !== undefined) {
        setCourseFilter(intent.courseFilter);
      }

      if (intent.activityEligibility !== undefined) {
        setActivityEligibilityFilter(intent.activityEligibility);
      }

      if (intent.searchQuery !== undefined) {
        if (intent.tab === 'explore' && intent.subTab === 'labs') {
          setLabSearch(intent.searchQuery);
        } else if (intent.tab === 'explore' && intent.subTab === 'compare') {
          setCompanySearch(intent.searchQuery);
        } else if (intent.tab === 'explore' && intent.subTab === 'jobs') {
          setJobSearch(intent.searchQuery);
        } else if (intent.tab === 'academy' && intent.subTab === 'courses') {
          setCourseSearch(intent.searchQuery);
        } else if (intent.tab === 'activity') {
          setActivitySearch(intent.searchQuery);
        }
      }

      if (intent.highlight && intent.entityId) {
        setHighlightedEntity({
          entityType: intent.entityType,
          entityId: intent.entityId,
          token: Date.now(),
        });
      }

      if (intent.openModal === 'profile') setIsProfileOpen(true);
      else if (intent.openModal === 'calendar') setIsCalendarOpen(true);
      else if (intent.openModal === 'labMail' && intent.entityId) setMailModalLabId(intent.entityId);
      else if (intent.openModal === 'tracker') {
        setTrackModalState({open: true, actId: intent.entityId, isManual: !intent.entityId});
      } else if (intent.openModal === 'courseCapture' && intent.entityId) {
        setCaptureCourseId(intent.entityId);
      } else if (intent.openModal === 'starEdit') {
        setStarEditState({open: true, draftId: intent.entityId});
      } else if (intent.openModal === 'snapshotRollback') {
        setIsSnapshotModalOpen(true);
      } else if (intent.openModal === 'clipper') {
        setIsClipperModalOpen(true);
      } else if (intent.openModal === 'cloudSync') {
        setIsCloudSyncModalOpen(true);
      }

      if (!intent.highlight && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({top: 0, behavior: 'smooth'});
      }
    });
  }, []);

  const navigateTo = useCallback(
    (tabName: string, subTabName = '', opts: NavigateOptions = {}) => {
      const intent = buildLegacyNavigateIntent(tabName, subTabName, opts);
      if (intent) {
        publishNavigationIntent(intent);
      }
    },
    [],
  );

  const publishIntent = useCallback((intent: NavigationIntent) => {
    return publishNavigationIntent(intent);
  }, []);

  const consumeTabIntent = useCallback((tab?: MainTabId) => {
    const consumed = consumeNavigationIntent(tab);
    if (consumed) setActiveIntent(null);
    return consumed;
  }, []);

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
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({top: 0, behavior: 'smooth'});
      }
    },
    [setActiveTab],
  );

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

  const stateValue = useMemo<UiStateValue>(
    () => ({
      activeTab,
      osSubTab,
      exploreSubTab,
      academySubTab,
      aiMode,
      colorMode,
      sidebarCollapsed,
      isMobileSidebarOpen,
      labSearch,
      companySearch,
      jobSearch,
      courseSearch,
      courseFilter,
      activitySearch,
      activityEligibilityFilter,
      aiDraftInput,
      aiLinkedActivity,
      starSelectedArchiveId,
      syllabusFocusTarget,
      activeIntent,
      highlightedEntity,
      pendingRestore,
      backupPickerTick,
      isCommandPaletteOpen,
      isSnapshotModalOpen,
      isClipperModalOpen,
      isCloudSyncModalOpen,
      cloudSyncModalTab,
      isProfileOpen,
      isCalendarOpen,
      mailModalLabId,
      trackModalState,
      captureCourseId,
      starEditState,
      printSheet,
      notice,
    }),
    [
      activeTab,
      osSubTab,
      exploreSubTab,
      academySubTab,
      aiMode,
      colorMode,
      sidebarCollapsed,
      isMobileSidebarOpen,
      labSearch,
      companySearch,
      jobSearch,
      courseSearch,
      courseFilter,
      activitySearch,
      activityEligibilityFilter,
      aiDraftInput,
      aiLinkedActivity,
      starSelectedArchiveId,
      syllabusFocusTarget,
      activeIntent,
      highlightedEntity,
      pendingRestore,
      backupPickerTick,
      isCommandPaletteOpen,
      isSnapshotModalOpen,
      isClipperModalOpen,
      isCloudSyncModalOpen,
      cloudSyncModalTab,
      isProfileOpen,
      isCalendarOpen,
      mailModalLabId,
      trackModalState,
      captureCourseId,
      starEditState,
      printSheet,
      notice,
    ],
  );

  const actionsValue = useMemo<UiActionsValue>(
    () => ({
      setActiveTab,
      setOsSubTab,
      setExploreSubTab,
      setAcademySubTab,
      setAiMode,
      setColorMode,
      toggleColorMode,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      setIsMobileSidebarOpen,
      setLabSearch,
      setCompanySearch,
      setJobSearch,
      setCourseSearch,
      setCourseFilter,
      setActivitySearch,
      setActivityEligibilityFilter,
      setAiDraftInput,
      setAiLinkedActivity,
      setStarSelectedArchiveId,
      setSyllabusFocusTarget,
      navigateTo,
      publishIntent,
      consumeTabIntent,
      launchAiFromActivity,
      setPendingRestore,
      requestBackupFilePicker,
      setIsCommandPaletteOpen,
      setIsSnapshotModalOpen,
      setIsClipperModalOpen,
      setIsCloudSyncModalOpen,
      setCloudSyncModalTab,
      openCloudSyncModal,
      setIsProfileOpen,
      setIsCalendarOpen,
      setMailModalLabId,
      setTrackModalState,
      setCaptureCourseId,
      setStarEditState,
      triggerPrintCv,
      triggerPrintCheatSheet,
      triggerPrintSimulator,
      triggerPrintAiReport,
      showNotice,
    }),
    [
      setActiveTab,
      setColorMode,
      toggleColorMode,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      navigateTo,
      publishIntent,
      consumeTabIntent,
      launchAiFromActivity,
      requestBackupFilePicker,
      openCloudSyncModal,
      triggerPrintCv,
      triggerPrintCheatSheet,
      triggerPrintSimulator,
      triggerPrintAiReport,
      showNotice,
    ],
  );

  return (
    <UiActionsContext.Provider value={actionsValue}>
      <UiStateContext.Provider value={stateValue}>{children}</UiStateContext.Provider>
    </UiActionsContext.Provider>
  );
}

export function useUiState(): UiStateValue {
  const ctx = useContext(UiStateContext);
  if (!ctx) throw new Error('useUiState must be used inside UiProvider');
  return ctx;
}

export function useUiActions(): UiActionsValue {
  const ctx = useContext(UiActionsContext);
  if (!ctx) throw new Error('useUiActions must be used inside UiProvider');
  return ctx;
}
