export type CodingLevel = 'low' | 'mid' | 'high';
export type MathLevel = 'low' | 'mid' | 'high';
export type WorkStyle = 'people' | 'field' | 'desk';
export type EnglishLevel = 'none' | 'im' | 'ih';
export type GradeYear = '2' | '3' | '4';
export type ExploreVote = 'like' | 'hold' | 'skip';

export type AcademicCourseType =
  | 'common'
  | 'balance'
  | 'basicLib'
  | 'majorBasic'
  | 'majorReq'
  | 'majorElec'
  | 'freeElec';

export type AbeekCategory = 'ge' | 'msc' | 'major' | 'none';
export type BalanceArea = 'history' | 'economy' | 'culture' | 'fusion';
export type CoursePriority = 'must' | 'rec' | 'avoid';
export type OpenTerm = '1' | '2' | 'both';

export interface Course {
  id: string;
  code?: string;
  sem: string;
  name: string;
  cat: string;
  academicType: AcademicCourseType;
  balanceArea?: BalanceArea | null;
  abeekCat: AbeekCategory;
  isAbeekGeReq?: boolean;
  isAbeekGeSel?: boolean;
  isGenArea?: boolean;
  isLab?: boolean;
  designStep?: 0 | 1 | 2 | 3;
  designCredits?: number;
  is26New?: boolean;
  openTerm: OpenTerm;
  mathLoad: MathLevel;
  credits: number;
  priority: CoursePriority;
  coding: string;
  tracks: string[];
  prereqIds: string[];
  tip: string;
  custom?: boolean;
}

export interface CourseBridge {
  fieldUse: string;
  studyTip: string;
  tools: string[];
  interviewQ: string[];
  labKw: string;
}

export interface Lab {
  id: string;
  prof: string;
  office: string;
  phone: string;
  email: string;
  group: 'recommended' | 'comm' | 'other';
  recommended: boolean;
  track: string;
  filterTags: string[];
  targetJobs: string;
  research: string;
  why: string;
}

export interface Job {
  id: string;
  domain: string;
  exploreGroup?: string;
  fieldGroup: string;
  category: string;
  title: string;
  companies: string;
  summary: string;
  codingLevel: CodingLevel;
  codingLabel: string;
  mathLevel: MathLevel;
  mathLabel: string;
  bizFit: 'low' | 'mid' | 'high';
  workStyle: WorkStyle;
  aiRisk: string;
  bachelorFriendly: string;
  minGpa: number;
  subjects: string;
  specs: string;
  tags: string[];
}

export interface ExploreTrack {
  id: string;
  title: string;
  tagline: string;
  mathScore: number;
  codingScore: number;
  peopleScore: number;
  dayInLife: string[];
  fitIf: string;
  avoidIf: string;
  tryMission2nd: string;
  keyCompanies: string;
  linkedJobIds: string[];
}

export interface ValueChainCompany {
  id: string;
  stage: string;
  company: string;
  tier: string;
  products: string;
  roles: string;
  mathLoad: string;
  english: string;
  location: string;
  careerNote: string;
}

export interface CompanyCompare {
  id: string;
  company: string;
  role: string;
  badge: string;
  salary: string;
  location: string;
  workEnv: string;
  coding: string;
  english: string;
  bachelorCut: string;
  aiSafety: string;
  pros: string;
  cons: string;
}

export interface RoadmapItemDef {
  id: string;
  text: string;
}

export interface RoadmapPhase {
  phase: string;
  items: RoadmapItemDef[];
}

export interface CustomRoadmapItem {
  id: string;
  phaseKey: '2학년' | '3학년' | '4학년';
  text: string;
}

export interface BackupMeta {
  lastBackupAt: string | null;
  dirtyCount: number;
  lastModifiedAt: string | null;
  lastOrigin: string;
}

export type ThemeMode = 'dark' | 'dark-soft' | 'light';

export interface UiPrefs {
  onbCollapsed?: boolean;
  colorMode?: ThemeMode | 'system';
}

export interface ResearchMemoEntry {
  targetId: string;
  targetType: 'company' | 'lab';
  targetName: string;
  summary: string;
  keyInsights: string[];
  interviewTips: string[];
  actionItems: string[];
  updatedAt: string;
}

export interface UserProfile {
  major: string;
  gpa: string;
  codingPref: CodingLevel;
  mathPref: MathLevel;
  workStyle: WorkStyle;
  english: EnglishLevel;
  grade: GradeYear;
  exps: string[];
  exploreVotes: Record<string, ExploreVote>;
  researchMemos?: Record<string, ResearchMemoEntry>;
  _backupMeta?: BackupMeta;
  _uiPrefs?: UiPrefs;
}

export interface AcademicMeta {
  extraCredits: number;
  classic: {
    west: number;
    east: number;
    lit: number;
    sci: number;
  };
  certEng: boolean;
  certSw: boolean;
}

export interface SimConfig {
  maxCredits: number;
  overrides: Record<string, string>;
}

export interface ArchiveItem {
  id: number | string;
  category: string;
  date: string;
  title: string;
  detail: string;
  tools?: string[];
  sourceCourseId?: string;
  techTree?: TechTreeMeta;
}

export interface DdayItem {
  id: number;
  title: string;
  date: string;
  url?: string;
  internalTab?: string;
  internalSubTab?: string;
  source?: string;
}

export interface OfficialCalendarEvent {
  start: string;
  end: string;
  title: string;
  type: 'sejong' | 'exam' | 'dday' | 'tracker';
  source: string;
  url: string;
  internalTab: string;
  internalSubTab: string;
}

export interface CalendarEventView extends OfficialCalendarEvent {
  typeLabel: string;
  inDday: boolean;
  conflictNote?: string;
  gateNote?: string;
}

export type StageFit = 'now_2nd' | 'future_jd' | 'school_notice';
export type EligibilityTag = 'open_2nd' | 'public_intern' | 'campus_must' | 'upper_3rd_plus';
export type ActivitySourceType = 'official' | 'school' | 'saramin' | 'news' | 'manual';

export interface ActivityItem {
  id: string;
  source_type?: ActivitySourceType;
  stage_fit?: StageFit;
  eligibilityTag?: EligibilityTag;
  noticeNote?: string;
  benefitTag?: string;
  sourceGroup?: string;
  isUserClipped?: boolean;
  syncedToCalendar?: boolean;
  category: string;
  title: string;
  source: string;
  tags?: string[];
  deadline: string;
  summary: string;
  url?: string;
  match_score?: number;
  match_tier?: 'high' | 'explore';
  match_reason?: string;
  _isOrphanSnapshot?: boolean;
}

export type ClippedActivityOrigin =
  | 'udream'
  | 'linkareer'
  | 'jasoseol'
  | 'everytime'
  | 'other';

export interface CustomClippedActivity extends ActivityItem {
  isUserClipped: true;
  clippedFrom?: ClippedActivityOrigin;
  clippedAt: string;
  syncedToCalendar?: boolean;
  rawSnippet?: string;
}

export type BuildupStage = 0 | 1 | 2 | 3;

export interface TechTreeMeta {
  competencyAxis?: string;
  buildupStage?: BuildupStage;
  linkedCourseIds?: string[];
  linkedActivityId?: string;
}

export interface CompetencyAxisDef {
  id: string;
  label: string;
  description?: string;
  color?: string;
  targetRoles?: string[];
  recommendedActivityQuery?: string;
}

export interface JobdaMonthRecord {
  monthKey: string;
  count: number;
  target: number;
  updatedAt: string;
}

export interface RoutineTrackerState {
  jobdaMonthlyCount: {
    monthKey: string;
    count: number;
    target: number;
    history: JobdaMonthRecord[];
  };
  dismissedSeasonAlerts: Record<string, string>;
}

export type InternshipDurationType = '4w' | '8w' | '16w' | '24w';
export type InternshipCredits = 3 | 6 | 12 | 18;
export type InternshipChannel = 'campus_ipp' | 'external_self';

export interface ExternalInternFourChecks {
  creditRecognitionVerified: boolean;
  contractAndInsuranceVerified: boolean;
  minimumWageOrAllowanceVerified: boolean;
  professorAdvisorApproved: boolean;
}

export interface InternshipPlanState {
  targetSemester: string;
  channel: InternshipChannel;
  durationType: InternshipDurationType;
  credits: InternshipCredits;
  companyName: string;
  roleTrack: string;
  fourChecks: ExternalInternFourChecks;
  memo: string;
  updatedAt: string;
}

export interface StorageSnapshotSummary {
  courseGrades: number;
  archive: number;
  starVault: number;
  appTracker: number;
  syllabusAnalyses: number;
  clippedActivities: number;
}

export interface StorageSnapshotMeta {
  id: string;
  createdAt: string;
  reason: string;
  summary: StorageSnapshotSummary;
  keyCount: number;
  byteSize: number;
}

export interface ActivitySnapshot {
  title: string;
  source: string;
  source_type: ActivitySourceType;
  stage_fit: StageFit;
  category: string;
  deadline: string;
  summary: string;
  url: string;
  tags: string[];
  match_score: number;
  match_reason: string;
  capturedAt: string;
}

export interface TrackerEntry {
  id: string;
  status: string;
  title?: string;
  source?: string;
  sourceType?: ActivitySourceType;
  category?: string;
  url?: string;
  appliedDate?: string;
  deadlineDate?: string;
  memo?: string;
  isManual?: boolean;
  snapshot?: ActivitySnapshot | null;
  updatedAt?: string;
}

export interface StarContent {
  situation: string;
  task: string;
  action: string;
  result: string;
}

export interface StarFollowup {
  question: string;
  intent: string;
  defense_tip: string;
}

export interface StarDraft {
  id: string;
  createdAt: string;
  updatedAt: string;
  company: string;
  promptType: string;
  headline: string;
  star: StarContent;
  essay: string;
  appealPoints: string[];
  followupQuestions: StarFollowup[];
  sourceArchiveId: string;
  memo: string;
  techTree?: TechTreeMeta;
}

export interface JdAnalysisJson {
  score: number;
  grade_label?: string;
  one_line_verdict?: string;
  degree_reality?: string;
  major_warning?: string;
  metrics?: {
    coding_ratio?: string;
    coding_desc?: string;
    field_impact?: string;
    field_desc?: string;
    ai_risk?: string;
    ai_desc?: string;
  };
  gap_table?: Array<{
    item: string;
    current: string;
    target: string;
    status: string;
    action: string;
  }>;
  roadmap?: Array<{
    step: string;
    title: string;
    tasks: string[];
  }>;
  keywords?: Array<{
    term: string;
    korean?: string;
    tip: string;
  }>;
}

export interface StarReportJson {
  headline?: string;
  target_company?: string;
  prompt_type?: string;
  source_archive_id?: string;
  star?: StarContent;
  essay?: string;
  appeal_points?: string[];
  followup_questions?: StarFollowup[];
}

export interface InterviewEvalSummary {
  overall_score?: number;
  grade_label?: string;
  executive_summary?: string;
  strengths?: string[];
  weaknesses?: string[];
  action_plan?: string[];
  best_answer_tip?: string;
}

export type AiReportFormat = 'markdown' | 'jd_json' | 'star_json' | 'interview_summary';

export interface AiHistoryEntry {
  id: number;
  mode: string;
  format: AiReportFormat;
  title: string;
  date: string;
  model: string;
  answer: string | JdAnalysisJson | StarReportJson | InterviewEvalSummary;
}

export interface RetakeCandidate {
  id: string;
  name: string;
  credits: number;
  grade: string;
  gradePoint: number;
  isMajor: boolean;
  academicType: AcademicCourseType;
  openTerm: OpenTerm;
  sem: string;
}

export interface BalanceAreaProgress {
  earned: string[];
  planned: string[];
}

export interface AcademicStats {
  meta: AcademicMeta;
  simCfg: SimConfig;
  overallPoints: number;
  majorPoints: number;
  plannedCr: number;
  overallGpa: number;
  overallGradedCr: number;
  majorGpa: number;
  majorGradedCr: number;
  commonEarned: number;
  commonWithPlan: number;
  balanceEarned: number;
  balanceWithPlan: number;
  basicLibEarned: number;
  basicLibWithPlan: number;
  libEarned: number;
  libWithPlan: number;
  freeElecEarned: number;
  freeElecWithPlan: number;
  majorBasicEarned: number;
  majorBasicWithPlan: number;
  majorReqEarned: number;
  majorReqWithPlan: number;
  majorReqOverflowEarned: number;
  majorReqOverflowWithPlan: number;
  majorElecEarned: number;
  majorElecWithPlan: number;
  totalEarned: number;
  totalWithPlan: number;
  balanceAreas: Record<BalanceArea, BalanceAreaProgress>;
  balanceAreasEarnedCount: number;
  balanceAreasActiveCount: number;
  classicTotal: number;
  classicPassed: boolean;
  certPassedCount: number;
  abeekGeEarned: number;
  abeekGeWithPlan: number;
  abeekGeReqEarned: number;
  abeekGeSelEarnedCount: number;
  abeekGeSelActiveCount: number;
  abeekMscEarned: number;
  abeekMscWithPlan: number;
  abeekMajorEarned: number;
  abeekMajorWithPlan: number;
  genAreaEarned: number;
  genAreaWithPlan: number;
  designEarned: number;
  designWithPlan: number;
  elemEarnedCount: number;
  elemActiveCount: number;
  labEarned: number;
  labWithPlan: number;
  hw11EarnedCount: number;
  hw11ActiveCount: number;
  takenCourses: string[];
  plannedCourses: string[];
  retakeCandidates: RetakeCandidate[];
  termMismatchAlerts: string[];
  termMismatchIds: Set<string>;
  designDeadlockAlerts: string[];
  dangerAlerts: string[];
  warnAlerts: string[];
  tipAlerts: string[];
  brokenCourseIds: Set<string>;
}

export interface JobCourseReadiness {
  total: number;
  earned: string[];
  planned: string[];
  missing: string[];
}

export interface DiagnosedJob extends Job {
  score: number;
  reasons: string[];
  gaps: string[];
  cr: JobCourseReadiness;
}

export interface LintResult {
  score: number;
  hasMetric: boolean;
  hasTool: boolean;
  hasCause: boolean;
  foundCliches: string[];
  tips: string[];
}

export interface BackupDiffRow {
  label: string;
  current: number;
  incoming: number;
  delta: number;
  criticalDrop: boolean;
}

export interface BackupDiff {
  rows: BackupDiffRow[];
  hasCriticalDrop: boolean;
  validKeyCount: number;
  ignoredKeyCount: number;
}

export interface ParsedBackupPayload {
  app?: string;
  version?: string;
  exported_at?: string;
  exported_origin?: string;
  data: Record<string, unknown>;
}

export interface SaraminMeta {
  info: string;
  count: number;
  attribution: string;
  url: string;
  loadedFromLocal: boolean;
  splitMode: boolean;
}

export interface ActivityBridgePayload {
  act: ActivityItem;
  jobMatch: {job: Job; readiness: JobCourseReadiness | null} | null;
  stars: StarDraft[];
  trackerEntry: TrackerEntry | null;
}

export type MainTabId = 'os' | 'explore' | 'academy' | 'activity' | 'ai';
export type OsSubTabId = 'compass' | 'roadmap';
export type ExploreSubTabId = 'diag' | 'jobs' | 'compare' | 'labs';
export type AcademySubTabId = 'grad' | 'courses' | 'simulator' | 'internship' | 'syllabus';
export type AiModeId = 'jd' | 'course' | 'qa' | 'interview' | 'star';

export interface NavigateOptions {
  labSearch?: string;
  courseFilter?: string;
  activitySearch?: string;
  focusId?: string;
  syllabusCourseKey?: string;
  syllabusEntryId?: string;
}

export type SyllabusCourseCategory = '전공/기초' | '교양/기타';
export type SyllabusAnalysisSource = 'external-pro' | 'gemini-api' | 'manual';
export type SyllabusLectureLanguage = '한국어' | '영어' | '혼용' | '미기재';
export type SyllabusLoadLevel = '낮음' | '보통' | '높음';
export type SyllabusCommFitLevel = '유리' | '보통' | '해당없음';
export type SyllabusPriority = '1순위' | '후보' | '보류' | '회피' | '미지정';
export type SyllabusReviewConfidence = '높음' | '보통' | '낮음(표본적음·과거편중)';

export interface SyllabusEvaluation {
  attendance?: number;
  midterm?: number;
  final?: number;
  assignment?: number;
  project?: number;
  quiz?: number;
  other?: number;
  rawNote?: string;
}

export interface SyllabusWeeklyTopic {
  weekRange: string;
  topics: string;
}

export interface SyllabusFacts {
  credits: number | null;
  scheduleText: string;
  evaluation: SyllabusEvaluation;
  textbooks: string[];
  lectureLanguage: SyllabusLectureLanguage;
  toolsAndLanguages: string[];
  weeklyRoadmap: SyllabusWeeklyTopic[];
  assessmentStyle: string;
}

export interface SyllabusProfileFit {
  codingLoad: {level: SyllabusLoadLevel; reason: string};
  mathLoad: {level: SyllabusLoadLevel; reason: string};
  communicationFit: {level: SyllabusCommFitLevel; reason: string};
  fitScore: number;
  riskFlags: string[];
  positiveTags: string[];
}

export interface SyllabusFocusArea {
  topic: string;
  priority: '필수' | '권장';
  reason: string;
  prepTip: string;
}

export interface SyllabusChecklistItem {
  id: string;
  text: string;
  weekRef?: string;
  done: boolean;
}

export interface SyllabusAiInsights {
  expectedStyle: string;
  strategySummary: string;
  focusStudyAreas: SyllabusFocusArea[];
  preStudyChecklist: SyllabusChecklistItem[];
  studyMethodTips: string[];
}

export interface SyllabusReviewSynthesis {
  sampleCountEstimate: string;
  recencySummary: string;
  confidence: SyllabusReviewConfidence;
  consensusPoints: string[];
  recentChangesNote: string;
  minorityOrOutdatedClaims: string[];
  integratedAdvice: string;
}

export interface SyllabusReviewLayer {
  rawReviewsText: string;
  lastAnalyzedAt: string | null;
  synthesis: SyllabusReviewSynthesis | null;
}

export interface SyllabusUserMeta {
  priority: SyllabusPriority;
  personalMemo: string;
}

export interface SyllabusAnalysisEntry {
  id: string;
  courseCode: string;
  courseName: string;
  matchedCourseId: string | null;
  courseCategory: SyllabusCourseCategory;
  professorName: string;
  matchedLabId: string | null;
  section: string;
  sourceSemester: string;
  targetSemester: string;
  isReferenceOnly: boolean;
  analysisSource: SyllabusAnalysisSource;
  sourceFileName: string;
  updatedAt: string;
  facts: SyllabusFacts;
  profileFit: SyllabusProfileFit;
  aiInsights: SyllabusAiInsights;
  reviewLayer: SyllabusReviewLayer;
  userMeta: SyllabusUserMeta;
}

export interface PrintSheetState {
  mode: 'cv' | 'cheatsheet';
  labId?: string;
  starItems?: StarDraft[];
  filterNote?: string;
}
