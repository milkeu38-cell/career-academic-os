import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {runJobDiagnosis} from '../core/diagnosisEngine';
import {markStorageBootReady, migrateLegacyCourseData} from '../core/storage';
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
  CompetencyAxisDef,
  Course,
  CustomClippedActivity,
  CustomRoadmapItem,
  DdayItem,
  DiagnosedJob,
  ExploreSubTabId,
  ExploreVote,
  InternshipPlanState,
  Lab,
  MainTabId,
  NavigateOptions,
  OsSubTabId,
  ParsedBackupPayload,
  PrintSheetState,
  RoutineTrackerState,
  SaraminMeta,
  SimConfig,
  StarDraft,
  StorageSnapshotMeta,
  SyllabusAnalysisEntry,
  ThemeMode,
  TrackerEntry,
  UserProfile,
} from '../types/domain';
import type {NavigationIntent} from '../utils/navigationBus';
import {initStorageEngine} from '../utils/storageEngine';
import {
  AcademicProvider,
  useAcademicActions,
  useAcademicState,
} from './AcademicContext';
import {
  CareerFeedProvider,
  useCareerFeedActions,
  useCareerFeedState,
  useFeedActions,
  useFeedState,
} from './CareerFeedContext';
import {
  CloudSyncProvider,
  useCloudSyncActions,
  useCloudSyncState,
} from './CloudSyncContext';
import {
  PortfolioAiProvider,
  usePortfolioActions,
  usePortfolioState,
} from './PortfolioAiContext';
import {UiProvider, useUiActions, useUiState, type CloudSyncModalTabId} from './UiContext';

export {
  useAcademicActions,
  useAcademicState,
  useCareerFeedActions,
  useCareerFeedState,
  useCloudSyncActions,
  useCloudSyncState,
  useFeedActions,
  useFeedState,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
};

export interface CareerOsContextValue {
  // Navigation & UI state
  activeTab: MainTabId;
  osSubTab: OsSubTabId;
  exploreSubTab: ExploreSubTabId;
  academySubTab: AcademySubTabId;
  aiMode: AiModeId;
  colorMode: ThemeMode;
  setColorMode: (mode: ThemeMode) => void;
  toggleColorMode: () => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;
  setActiveTab: (tab: MainTabId) => void;
  setOsSubTab: (sub: OsSubTabId) => void;
  setExploreSubTab: (sub: ExploreSubTabId) => void;
  setAcademySubTab: (sub: AcademySubTabId) => void;
  setAiMode: (mode: AiModeId) => void;
  navigateTo: (tab: string, subTab?: string, opts?: NavigateOptions) => void;
  publishIntent: (intent: NavigationIntent) => NavigationIntent;
  consumeTabIntent: (tab?: MainTabId) => NavigationIntent | null;

  // Cross-tab handoff state
  labSearch: string;
  setLabSearch: (v: string) => void;
  companySearch: string;
  setCompanySearch: (v: string) => void;
  jobSearch: string;
  setJobSearch: (v: string) => void;
  courseSearch: string;
  setCourseSearch: (v: string) => void;
  courseFilter: string;
  setCourseFilter: (v: string) => void;
  activitySearch: string;
  setActivitySearch: (v: string) => void;
  activityEligibilityFilter: string;
  setActivityEligibilityFilter: (v: string) => void;
  aiDraftInput: string;
  setAiDraftInput: (v: string) => void;
  aiLinkedActivity: ActivityBridgePayload | null;
  setAiLinkedActivity: (p: ActivityBridgePayload | null) => void;
  starSelectedArchiveId: string;
  setStarSelectedArchiveId: (id: string) => void;
  syllabusFocusTarget: {courseGroupKey?: string; entryId?: string} | null;
  setSyllabusFocusTarget: (target: {courseGroupKey?: string; entryId?: string} | null) => void;
  highlightedEntity: {entityType?: string; entityId: string; token: number} | null;
  launchAiFromActivity: (
    payload: ActivityBridgePayload,
    mode: 'jd' | 'explain' | 'interview',
  ) => void;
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
  updateArchiveItem: (id: number | string, patch: Partial<ArchiveItem>) => void;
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
  upsertSyllabusEntries: (
    incoming: SyllabusAnalysisEntry[],
  ) => {addedCount: number; updatedCount: number};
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

  // Wave 1 / v10.0 schemas & snapshot engine
  clippedActivities: CustomClippedActivity[];
  upsertClippedActivity: (item: CustomClippedActivity) => void;
  deleteClippedActivity: (id: string) => void;
  competencyAxes: CompetencyAxisDef[];
  saveCompetencyAxes: (axes: CompetencyAxisDef[]) => void;
  routineTracker: RoutineTrackerState;
  incrementJobdaCount: (delta?: number) => void;
  setJobdaMonthlyTarget: (target: number) => void;
  dismissSeasonAlert: (alertId: string) => void;
  updateRoutineTracker: (next: RoutineTrackerState) => void;
  internshipPlan: InternshipPlanState;
  updateInternshipPlan: (patch: Partial<InternshipPlanState>) => void;
  snapshots: StorageSnapshotMeta[];
  storageBackend: 'indexeddb' | 'localstorage';
  refreshSnapshots: () => Promise<StorageSnapshotMeta[]>;
  createLocalSnapshot: (reason: string) => Promise<StorageSnapshotMeta>;
  restoreLocalSnapshot: (id: string) => Promise<boolean>;

  // Backup & modals
  backupMeta: BackupMeta;
  hasUserData: boolean;
  triggerExportBackup: () => void;
  pendingRestore: {parsed: ParsedBackupPayload; fileName: string} | null;
  setPendingRestore: (p: {parsed: ParsedBackupPayload; fileName: string} | null) => void;
  backupPickerTick: number;
  requestBackupFilePicker: () => void;
  confirmRestoreBackup: () => Promise<boolean>;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  isSnapshotModalOpen: boolean;
  setIsSnapshotModalOpen: (open: boolean) => void;
  isClipperModalOpen: boolean;
  setIsClipperModalOpen: (open: boolean) => void;
  isCloudSyncModalOpen: boolean;
  setIsCloudSyncModalOpen: (open: boolean) => void;
  cloudSyncModalTab: CloudSyncModalTabId;
  setCloudSyncModalTab: (tab: CloudSyncModalTabId) => void;
  openCloudSyncModal: (tab?: CloudSyncModalTabId) => void;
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
  bookmarkedLabs: Lab[];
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

function StorageHydrator({children}: {children: React.ReactNode}) {
  const {hydrateAcademicData} = useAcademicActions();
  const {hydratePortfolioData} = usePortfolioActions();
  const {hydrateFeedData} = useFeedActions();
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    let active = true;
    void initStorageEngine()
      .then((res) => {
        if (!active) return;
        if (res.backend === 'indexeddb' && Object.keys(res.hydratedData).length > 0) {
          hydrateAcademicData(res.hydratedData);
          hydratePortfolioData(res.hydratedData, res.backend);
          hydrateFeedData(res.hydratedData);
        } else {
          hydratePortfolioData({}, res.backend);
        }
      })
      .finally(() => {
        if (active) {
          markStorageBootReady();
          setStorageReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, [hydrateAcademicData, hydratePortfolioData, hydrateFeedData]);

  return <CloudSyncProvider storageReady={storageReady}>{children}</CloudSyncProvider>;
}

export function CareerOsProvider({children}: {children: React.ReactNode}) {
  // Run synchronous legacy migration once before initial state reads
  useState(() => {
    migrateLegacyCourseData();
    return true;
  });

  return (
    <UiProvider>
      <PortfolioAiProvider>
        <AcademicProvider>
          <CareerFeedProvider>
            <StorageHydrator>{children}</StorageHydrator>
          </CareerFeedProvider>
        </AcademicProvider>
      </PortfolioAiProvider>
    </UiProvider>
  );
}

export function useDiagnosedJobs(): DiagnosedJob[] {
  const {profile} = useFeedState();
  const {allCourses, grades} = useAcademicState();
  const {archive} = usePortfolioState();
  return useMemo(
    () => runJobDiagnosis(profile, allCourses, grades, archive.length),
    [profile, allCourses, grades, archive.length],
  );
}

export function useHasUserData(): boolean {
  const {grades, syllabusAnalyses} = useAcademicState();
  const {archive, starVault} = usePortfolioState();
  const {appTracker, clippedActivities} = useFeedState();
  return useMemo(
    () =>
      Object.keys(grades).length > 0 ||
      archive.length > 0 ||
      Object.keys(appTracker).length > 0 ||
      starVault.length > 0 ||
      syllabusAnalyses.length > 0 ||
      clippedActivities.length > 0,
    [grades, archive.length, appTracker, starVault.length, syllabusAnalyses.length, clippedActivities.length],
  );
}

export function useUnifiedProfileBlock(): () => string {
  const {academicStats} = useAcademicState();
  const {profile, appTracker, bookmarkedLabs, ddays} = useFeedState();
  const {archive, starVault} = usePortfolioState();

  return useCallback(() => {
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

    return `[지원자 프로필 & Career OS v13.0 실시간 컨텍스트]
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
}

// Backward-compatible aggregate hook for existing consumers
export function useCareerOs(): CareerOsContextValue {
  const uiState = useUiState();
  const uiActions = useUiActions();
  const academicState = useAcademicState();
  const academicActions = useAcademicActions();
  const feedState = useFeedState();
  const feedActions = useFeedActions();
  const portfolioState = usePortfolioState();
  const portfolioActions = usePortfolioActions();

  const diagnosedJobs = useDiagnosedJobs();
  const hasUserData = useHasUserData();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  const askAiAboutCourse = useCallback(
    (courseId: string) => {
      const course = academicState.allCourses.find((c) => c.id === courseId);
      if (!course) return;
      const shortName = course.name.split(' [')[0];
      uiActions.setActiveTab('ai');
      uiActions.setAiMode('course');
      uiActions.setAiDraftInput(
        `[2학년 전공 브리지 튜터 요청] "${shortName}" 과목을 막 배우려는 문과 성향·저수학 지향 전자공학과 학생이야.\n1) 복잡한 수식 유도 대신, 이 과목의 핵심 원리 3가지를 비유로 쉽게 설명해 줘.\n2) 실제 기술영업(TSE)·FAE·고객품질(CQE)·장비CS·공정 현장에서 이 개념이 언제 쓰이는지 알려줘.\n3) 시험/학점 방어와 포트폴리오 기록을 위해 어떤 개념·실험에 집중해야 할지 알려줘.`,
      );
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({top: 0, behavior: 'smooth'});
      }
    },
    [academicState.allCourses, uiActions],
  );

  const confirmRestoreBackup = useCallback(async () => {
    if (!uiState.pendingRestore) return false;
    return portfolioActions.executeRestoreBackup(uiState.pendingRestore.parsed);
  }, [uiState.pendingRestore, portfolioActions]);

  return useMemo<CareerOsContextValue>(
    () => ({
      ...uiState,
      ...uiActions,
      ...academicState,
      ...academicActions,
      ...feedState,
      ...feedActions,
      ...portfolioState,
      ...portfolioActions,
      diagnosedJobs,
      hasUserData,
      askAiAboutCourse,
      confirmRestoreBackup,
      buildUnifiedProfileBlock,
    }),
    [
      uiState,
      uiActions,
      academicState,
      academicActions,
      feedState,
      feedActions,
      portfolioState,
      portfolioActions,
      diagnosedJobs,
      hasUserData,
      askAiAboutCourse,
      confirmRestoreBackup,
      buildUnifiedProfileBlock,
    ],
  );
}
