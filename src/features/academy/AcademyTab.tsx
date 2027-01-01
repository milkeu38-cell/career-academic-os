import {Suspense, lazy, startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
import {Spinner} from '@astryxdesign/core/Spinner';
import {GpaArcGaugeSvg} from '../../components/charts/GpaArcGaugeSvg';
import {Icon} from '../../components/ui/Icon';
import {
  EmptyState,
  PopoverMenu,
  SegmentedControl,
  SlideDrawer,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
import {
  ALL_SEMESTERS,
  GRADE_OPTIONS,
  HW11_LOWMATH_PRESET,
  HW11_SIM_PRESET,
  RANKER_SEMESTERS,
  SEM_RANK,
  SIM_SEMESTERS,
  computeTripleValueTop10,
  getEffectiveSem,
  inferDefaultRankerSem,
  isGradeActive,
  isGradeEarned,
} from '../../core/academicEngine';
import {getChecklistProgress, getCourseGroupKey} from '../../core/syllabusEngine';
import {calcSejongGpaPct, stripUiEmojis} from '../../core/utils';
import {JOBS} from '../../data/careers';
import {
  COURSES_25,
  GRAD_RULES_ABEEK_25,
  GRAD_RULES_ACADEMIC_25,
  RETAKE_RULES_SEJONG,
  getCourseCareerBridge,
  getCourseMathLoad,
  getCourseOpenTerm,
} from '../../data/curriculum_25';
import {
  useAcademicActions,
  useAcademicState,
  useFeedActions,
  useFeedState,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {AcademicCourseType, AcademySubTabId, Course} from '../../types/domain';
import {useScrollToHighlightedEntity} from '../../utils/useEntityHighlight';
import {InternshipSimulatorPanel} from './InternshipSimulatorPanel';

const SyllabusAnalyzerPanel = lazy(() =>
  import('./syllabus/SyllabusAnalyzerPanel').then((m) => ({default: m.SyllabusAnalyzerPanel})),
);

const COURSE_FILTERS = [
  {id: 'all', label: '전체 구분'},
  {id: 'pending', label: '미이수 · 예정만'},
  {id: 'majorReq', label: '전필 풀 (16)'},
  {id: 'majorElec', label: '전공선택'},
  {id: 'lowmath', label: '수학 낮음'},
  {id: 'must', label: 'HW · 현장 핵심'},
  {id: 'design', label: '설계 · 실험 필수'},
  {id: 'abeekGe', label: 'ABEEK 전문교양'},
  {id: 'balance', label: '균형교양 전체'},
  {id: 'msc', label: 'MSC (27)'},
  {id: 'genArea', label: '일반영역 (24+)'},
  {id: 'avoid', label: '코딩 부담 높음'},
] as const;

const TYPE_LABEL: Record<AcademicCourseType, string> = {
  freeElec: '교선/자선',
  common: '공통필수',
  balance: '균형교양',
  basicLib: '학문기초',
  majorBasic: '전공기초',
  majorReq: '전필',
  majorElec: '전선',
};

type SortCol = 'sem' | 'name' | 'credits' | 'type';

function formatCompactSem(sem: string): string {
  return sem
    .replace('학년 ', '-')
    .replace('학기', '')
    .replace('2~4학년 공통필수', '공필')
    .replace('2~4학년 균형·전문교양', '균형');
}

function formatAbeekLabel(c: Course): string {
  const parts: string[] = [];
  if (c.designStep) {
    parts.push(
      c.designStep === 1
        ? '기초설계(3)'
        : c.designStep === 2
          ? `요소설계(${c.designCredits || 2})`
          : '캡스톤(3)',
    );
  }
  if (c.isLab) parts.push('실험');
  if (c.abeekCat === 'msc') parts.push('MSC');
  else if (c.abeekCat === 'ge') parts.push(c.isAbeekGeReq ? '전문인필' : '전문지정');
  else if (c.abeekCat === 'major' && parts.length === 0) parts.push('공학주제');
  if (c.isGenArea && parts.length === 0) parts.push('일반영역');
  return parts.length > 0 ? parts.join(' · ') : '-';
}

function getCourseTypeTone(
  type: AcademicCourseType,
): 'indigo' | 'info' | 'accent' | undefined {
  if (type === 'majorReq') return 'indigo';
  if (type === 'majorElec') return 'info';
  if (type === 'majorBasic' || type === 'basicLib') return 'accent';
  return undefined;
}

function getAbeekTagTone(
  c: Course,
): 'warning' | 'success' | 'indigo' | 'info' | undefined {
  if (c.designStep) return 'warning';
  if (c.isLab) return 'success';
  if (c.abeekCat === 'msc') return 'indigo';
  if (c.abeekCat === 'ge') return 'info';
  return undefined;
}

interface ReqRowDef {
  label: string;
  sub?: string;
  cur: number;
  plan: number;
  target: number;
  unit: string;
}

function RequirementMatrixRow({row}: {row: ReqRowDef}) {
  const safeTarget = Math.max(row.target, 1);
  const earnedPct = Math.min(100, Math.round((row.cur / safeTarget) * 100));
  const planPct = Math.min(100, Math.round((row.plan / safeTarget) * 100));
  const isDone = row.cur >= row.target;
  const planMeets = row.plan >= row.target;
  const tone: StatusDotTone = isDone ? 'success' : planMeets ? 'info' : row.cur > 0 ? 'warning' : 'neutral';

  return (
    <div className="os-req-row">
      <div style={{minWidth: 0, display: 'flex', alignItems: 'baseline', gap: '6px', overflow: 'hidden'}}>
        <span style={{fontSize: '13px', fontWeight: 600, color: 'var(--os-ink-primary)', whiteSpace: 'nowrap'}}>
          {row.label}
        </span>
        {row.sub && (
          <span className="os-meta-line" style={{flex: 1, minWidth: 0}}>
            {row.sub}
          </span>
        )}
      </div>
      <div className="os-req-bar-track" aria-hidden="true">
        {planPct > earnedPct && (
          <div className="os-req-bar-plan" style={{width: `${planPct}%`}} />
        )}
        <div
          className={`os-req-bar-fill${isDone ? ' is-done' : ''}`}
          style={{width: `${earnedPct}%`}}
        />
      </div>
      <div className="os-num" style={{textAlign: 'right', whiteSpace: 'nowrap', fontSize: '12.5px'}}>
        <strong style={{color: isDone ? 'var(--os-success-text)' : 'var(--os-ink-primary)'}}>
          {row.cur}
        </strong>
        <span style={{color: 'var(--os-ink-muted)'}}>
          /{row.target}
          {row.unit}
        </span>
        {row.plan > row.cur && (
          <span style={{color: 'var(--os-info)', marginLeft: '4px', fontSize: '12px'}}>
            (+{row.plan - row.cur})
          </span>
        )}
      </div>
      <StatusDot tone={tone} size={6} />
    </div>
  );
}

export function AcademyTab() {
  const {academySubTab, courseFilter, courseSearch, highlightedEntity} = useUiState();
  const {
    setAcademySubTab,
    setCourseFilter,
    setCourseSearch,
    setCaptureCourseId,
    setActiveTab,
    setAiMode,
    setAiDraftInput,
    triggerPrintSimulator,
    navigateTo,
    showNotice,
  } = useUiActions();
  useScrollToHighlightedEntity(highlightedEntity);

  const {
    allCourses,
    customCourses,
    grades,
    academicMeta,
    simConfig,
    academicStats: s,
    syllabusAnalyses,
  } = useAcademicState();
  const {
    setCourseGrade,
    replaceGradesAndSim,
    applyYear1Preset,
    addCustomCourse,
    deleteCustomCourse,
    updateAcademicMeta,
    updateSimConfig,
  } = useAcademicActions();
  const {profile, bookmarkedLabs} = useFeedState();
  const {updateProfile} = useFeedActions();
  const {archive} = usePortfolioState();

  const askAiAboutCourse = (courseId: string) => {
    const course = allCourses.find((c) => c.id === courseId);
    if (!course) return;
    const shortName = course.name.split(' [')[0];
    setActiveTab('ai');
    setAiMode('course');
    setAiDraftInput(
      `[2학년 전공 브리지 튜터 요청] "${shortName}" 과목을 막 배우려는 문과 성향·저수학 지향 전자공학과 학생이야.\n1) 복잡한 수식 유도 대신, 이 과목의 핵심 원리 3가지를 비유로 쉽게 설명해 줘.\n2) 실제 기술영업(TSE)·FAE·고객품질(CQE)·장비CS·공정 현장에서 이 개념이 언제 쓰이는지 알려줘.\n3) 시험/학점 방어와 포트폴리오 기록을 위해 어떤 개념·실험에 집중해야 할지 알려줘.`,
    );
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  // GPA Simulator & Retake ROI state
  const [gpaSimTab, setGpaSimTab] = useState<'goal' | 'retake'>('goal');
  const [gpaScope, setGpaScope] = useState<'overall' | 'major'>('overall');
  const [gpaTarget, setGpaTarget] = useState(3.7);
  const [gpaAddCr, setGpaAddCr] = useState(() =>
    Math.max(18, GRAD_RULES_ACADEMIC_25.total - s.totalEarned || 18),
  );
  const [retakeTargetPt, setRetakeTargetPt] = useState(4.0);
  const [retakeSelectedIds, setRetakeSelectedIds] = useState<string[]>([]);

  // Course catalog table state
  const deferredCourseSearch = useDeferredValue(courseSearch);
  const [collapseY1, setCollapseY1] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);
  const [onlyCoreAbeek, setOnlyCoreAbeek] = useState(false);
  const [sortCol, setSortCol] = useState<SortCol>('sem');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [ccSem, setCcSem] = useState('2학년 1학기');
  const [ccType, setCcType] = useState<AcademicCourseType>('freeElec');
  const [ccName, setCcName] = useState('');
  const [ccCredits, setCcCredits] = useState(3);

  useEffect(() => {
    if (highlightedEntity?.entityType === 'course') {
      setCourseFilter('all');
      setOnlyPending(false);
      setOnlyCoreAbeek(false);
      setCollapseY1(false);
    }
  }, [highlightedEntity, setCourseFilter]);

  // Simulator state
  const [rankerSem, setRankerSem] = useState<string>(() =>
    inferDefaultRankerSem(s, grades, profile.grade),
  );
  const [onlyOpenTerm, setOnlyOpenTerm] = useState(true);
  const [simAddSelections, setSimAddSelections] = useState<Record<string, string>>({});

  const ac = GRAD_RULES_ACADEMIC_25;
  const ab = GRAD_RULES_ABEEK_25;
  const byId = useMemo(
    () => Object.fromEntries(allCourses.map((c) => [c.id, c])),
    [allCourses],
  );
  const topSyllabusByCourseId = useMemo(() => {
    const map = new Map<string, (typeof syllabusAnalyses)[number]>();
    syllabusAnalyses.forEach((entry) => {
      if (entry.matchedCourseId && entry.userMeta.priority === '1순위' && !map.has(entry.matchedCourseId)) {
        map.set(entry.matchedCourseId, entry);
      }
    });
    return map;
  }, [syllabusAnalyses]);

  // GPA Reverse calculation
  const curCr = gpaScope === 'major' ? s.majorGradedCr : s.overallGradedCr;
  const curPts = gpaScope === 'major' ? s.majorPoints : s.overallPoints;
  const curGpa = gpaScope === 'major' ? s.majorGpa : s.overallGpa;
  const needAvg = gpaAddCr > 0 ? (gpaTarget * (curCr + gpaAddCr) - curPts) / gpaAddCr : 0;
  const maxGpa = gpaAddCr > 0 ? (curPts + 4.5 * gpaAddCr) / (curCr + gpaAddCr) : curGpa;
  const allA0 = gpaAddCr > 0 ? (curPts + 4.0 * gpaAddCr) / (curCr + gpaAddCr) : curGpa;
  const allBp = gpaAddCr > 0 ? (curPts + 3.5 * gpaAddCr) / (curCr + gpaAddCr) : curGpa;
  const remGradCr =
    gpaScope === 'major'
      ? Math.max(3, ac.majorReq + ac.majorElec - (s.majorReqEarned + s.majorElecEarned))
      : Math.max(3, ac.total - s.totalEarned);

  // Retake ROI calculation
  const retakeRanked = useMemo(() => {
    if (!s.overallGradedCr) return [];
    return s.retakeCandidates
      .map((c) => {
        const gainPt = Math.max(0, retakeTargetPt - c.gradePoint);
        const deltaOverall = (c.credits * gainPt) / s.overallGradedCr;
        const deltaMajor =
          c.isMajor && s.majorGradedCr > 0 ? (c.credits * gainPt) / s.majorGradedCr : 0;
        const freshAplusDelta =
          (c.credits * (4.5 - s.overallGpa)) / (s.overallGradedCr + c.credits);
        const ratio = freshAplusDelta > 0.0005 ? deltaOverall / freshAplusDelta : null;
        return {...c, deltaOverall, deltaMajor, ratio};
      })
      .sort((a, b) => b.deltaOverall - a.deltaOverall || b.deltaMajor - a.deltaMajor);
  }, [s, retakeTargetPt]);

  const retakePicked = retakeRanked.filter((c) => retakeSelectedIds.includes(c.id));
  const nonFPickedCount = retakePicked.filter((c) => c.grade !== 'F').length;
  const retakeSumCr = retakePicked.reduce((acc, c) => acc + c.credits, 0);
  const retakeAddOverallPts = retakePicked.reduce(
    (acc, c) => acc + c.credits * Math.max(0, retakeTargetPt - c.gradePoint),
    0,
  );
  const retakeNewOverall = s.overallGradedCr
    ? (s.overallPoints + retakeAddOverallPts) / s.overallGradedCr
    : 0;
  const freshAplusOverall =
    retakeSumCr > 0
      ? (s.overallPoints + 4.5 * retakeSumCr) / (s.overallGradedCr + retakeSumCr)
      : s.overallGpa;
  const addedGradCr = retakePicked
    .filter((c) => c.grade === 'F')
    .reduce((acc, c) => acc + c.credits, 0);

  // Filtered & Sorted Courses for 98-Course Table
  const filteredCourses = useMemo(() => {
    const kw = deferredCourseSearch.trim().toLowerCase();
    const list = allCourses.filter((c) => {
      const g = grades[c.id] || '';
      const aType = c.academicType || 'majorElec';
      const mLoad = getCourseMathLoad(c);
      const effSem = getEffectiveSem(c, simConfig);

      if (collapseY1 && !kw && (effSem === '1학년 1학기' || effSem === '1학년 2학기') && isGradeEarned(g)) {
        return false;
      }
      if (onlyPending && isGradeEarned(g)) return false;
      if (
        onlyCoreAbeek &&
        !(aType === 'majorReq' || c.abeekCat !== 'none' || c.designStep || c.isLab)
      ) {
        return false;
      }

      let ok = true;
      if (courseFilter === 'lowmath') ok = mLoad === 'low';
      else if (courseFilter === 'balance') ok = aType === 'balance';
      else if (courseFilter === 'abeekGe') ok = c.abeekCat === 'ge';
      else if (courseFilter === 'msc') ok = c.abeekCat === 'msc';
      else if (courseFilter === 'majorReq' || courseFilter === 'majorElec') ok = aType === courseFilter;
      else if (courseFilter === 'genArea') ok = Boolean(c.isGenArea);
      else if (courseFilter === 'must' || courseFilter === 'avoid') ok = c.priority === courseFilter;
      else if (courseFilter === 'design') ok = Boolean(c.designStep || c.isLab);
      else if (courseFilter === 'pending') ok = !isGradeEarned(g);
      if (!ok) return false;

      if (!kw) return true;
      return `${c.name} ${c.code || ''} ${c.tip} ${(c.tracks || []).join(' ')}`
        .toLowerCase()
        .includes(kw);
    });

    const dir = sortAsc ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortCol === 'name') return dir * a.name.localeCompare(b.name, 'ko');
      if (sortCol === 'credits') return dir * (a.credits - b.credits);
      if (sortCol === 'type') {
        return dir * (TYPE_LABEL[a.academicType] || '').localeCompare(TYPE_LABEL[b.academicType] || '', 'ko');
      }
      const ra = SEM_RANK[getEffectiveSem(a, simConfig)] ?? 99;
      const rb = SEM_RANK[getEffectiveSem(b, simConfig)] ?? 99;
      return dir * (ra - rb) || a.name.localeCompare(b.name, 'ko');
    });
  }, [
    allCourses,
    grades,
    simConfig,
    collapseY1,
    onlyPending,
    onlyCoreAbeek,
    courseFilter,
    deferredCourseSearch,
    sortCol,
    sortAsc,
  ]);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) setSortAsc((v) => !v);
    else {
      setSortCol(col);
      setSortAsc(true);
    }
  };

  // Ranker Top 10
  const rankerItems = useMemo(
    () =>
      computeTripleValueTop10(allCourses, grades, simConfig, s, rankerSem, {
        onlyOpenTerm,
        codingPref: profile.codingPref,
        mathPref: profile.mathPref,
        workStyle: profile.workStyle,
        votes: profile.exploreVotes,
        jobs: JOBS,
        bookmarkedLabs,
      }),
    [allCourses, grades, simConfig, s, rankerSem, onlyOpenTerm, profile, bookmarkedLabs],
  );

  // Simulator helpers
  const unassignedCourses = useMemo(
    () => allCourses.filter((c) => !isGradeActive(grades[c.id])),
    [allCourses, grades],
  );

  const moveCourseSem = (courseId: string, newSem: string) => {
    const base = byId[courseId];
    if (!base) return;
    const overrides = {...simConfig.overrides};
    if (newSem === base.sem) delete overrides[courseId];
    else overrides[courseId] = newSem;
    updateSimConfig({...simConfig, overrides});
  };

  const quickPlanToSem = (courseId: string, sem: string) => {
    const base = byId[courseId];
    if (!base) return;
    const nextGrades = {...grades, [courseId]: 'PLAN'};
    const overrides = {...simConfig.overrides};
    if (sem !== base.sem) overrides[courseId] = sem;
    else delete overrides[courseId];
    replaceGradesAndSim(nextGrades, {...simConfig, overrides});
    showNotice(`${base.name.split(' [')[0]} 과목을 ${sem}에 추가했습니다.`, 'success');
  };

  const removePlannedCourse = (courseId: string) => {
    const nextGrades = {...grades};
    if (nextGrades[courseId] === 'PLAN') delete nextGrades[courseId];
    const overrides = {...simConfig.overrides};
    delete overrides[courseId];
    replaceGradesAndSim(nextGrades, {...simConfig, overrides});
  };

  const applyHw11Preset = () => {
    const preset = profile.mathPref === 'low' ? HW11_LOWMATH_PRESET : HW11_SIM_PRESET;
    const nextGrades = {...grades};
    Object.keys(nextGrades).forEach((id) => {
      if (nextGrades[id] === 'PLAN') delete nextGrades[id];
    });
    const overrides: Record<string, string> = {};
    let placed = 0;
    const placeIfNeeded = (id: string, sem: string) => {
      if (!isGradeEarned(nextGrades[id])) {
        const base = byId[id];
        if (!base) return;
        nextGrades[id] = 'PLAN';
        if (base.sem !== sem) overrides[id] = sem;
        placed++;
      }
    };
    Object.entries(preset).forEach(([sem, ids]) => ids.forEach((id) => placeIfNeeded(id, sem)));
    if (!isGradeEarned(nextGrades['cc-startup'])) {
      placeIfNeeded('cc-startup', simConfig.maxCredits >= 18 ? '2학년 1학기' : '4학년 2학기');
    }
    if (!isGradeEarned(nextGrades['cc-career2'])) placeIfNeeded('cc-career2', '4학년 2학기');
    if (!isGradeEarned(nextGrades['ge-write'])) placeIfNeeded('ge-write', '4학년 2학기');
    replaceGradesAndSim(nextGrades, {...simConfig, overrides});
    showNotice(
      `${profile.mathPref === 'low' ? '비코딩·저수학 최적' : '비코딩 HW 표준'} ${placed}과목을 배치했습니다.`,
      'success',
    );
  };

  const resetPlannedOnly = () => {
    const nextGrades = {...grades};
    Object.keys(nextGrades).forEach((id) => {
      if (nextGrades[id] === 'PLAN') delete nextGrades[id];
    });
    replaceGradesAndSim(nextGrades, {...simConfig, overrides: {}});
    showNotice('수강예정(PLAN)과 이동 설정을 초기화했습니다.', 'info');
  };

  const schoolRows: ReqRowDef[] = [
    {label: '전공기초', sub: '확통·C·고C·선대·공수1', cur: s.majorBasicEarned, plan: s.majorBasicWithPlan, target: ac.majorBasic, unit: '학점'},
    {
      label: '전공필수',
      sub: s.majorReqOverflowEarned > 0 ? `초과 ${s.majorReqOverflowEarned}학점 전선 이월` : '16과목 풀 중 33학점',
      cur: s.majorReqEarned,
      plan: s.majorReqWithPlan,
      target: ac.majorReq,
      unit: '학점',
    },
    {label: '전공선택', sub: '전필 초과분 자동 합산', cur: s.majorElecEarned, plan: s.majorElecWithPlan, target: ac.majorElec, unit: '학점'},
    {label: '교양필수', sub: `공통 ${s.commonEarned}/13 · 균형 ${s.balanceEarned}/9 · 학기 ${s.basicLibEarned}/9`, cur: s.libEarned, plan: s.libWithPlan, target: ac.libTotal, unit: '학점'},
    {label: '졸업인증', sub: '영어·고전독서·SW코딩 3중 2', cur: Math.min(s.certPassedCount, ac.certMinCount), plan: Math.min(s.certPassedCount, ac.certMinCount), target: ac.certMinCount, unit: '개'},
    {label: '총 졸업학점', sub: `잔여 ${Math.max(0, ac.total - s.totalEarned)}학점`, cur: s.totalEarned, plan: s.totalWithPlan, target: ac.total, unit: '학점'},
  ];

  const abeekRows: ReqRowDef[] = [
    {label: '전문교양', sub: `인필 ${s.abeekGeReqEarned}/8 · 지정 ${s.abeekGeSelEarnedCount}/2과목`, cur: s.abeekGeEarned, plan: s.abeekGeWithPlan, target: ab.ge, unit: '학점'},
    {label: 'MSC (9과목)', sub: '기초과학 · 수학 · 전산', cur: s.abeekMscEarned, plan: s.abeekMscWithPlan, target: ab.msc, unit: '학점'},
    {label: '공학주제', sub: '전공 이수 학점', cur: s.abeekMajorEarned, plan: s.abeekMajorWithPlan, target: ab.major, unit: '학점'},
    {label: '일반영역', sub: '15과목 풀 중 24+', cur: s.genAreaEarned, plan: s.genAreaWithPlan, target: ab.genArea, unit: '학점'},
    {label: '설계학점', sub: `기초3 · 요소 ${s.elemActiveCount}/2 · 캡스톤3`, cur: s.designEarned, plan: s.designWithPlan, target: ab.design, unit: '학점'},
    {label: '실험필수', sub: '전공 실험 1과목 이상', cur: s.labEarned, plan: s.labWithPlan, target: ab.labCount, unit: '과목'},
  ];

  const selectedCourse = selectedCourseId ? byId[selectedCourseId] ?? null : null;

  const renderFlowPill = (cid: string) => {
    const c = byId[cid];
    if (!c) return null;
    const g = grades[cid] || '';
    const broken = s.brokenCourseIds.has(cid);
    const earned = isGradeEarned(g);
    const plan = g === 'PLAN';
    const tone = broken ? 'danger' : earned ? 'success' : plan ? 'accent' : undefined;
    const shortSem = formatCompactSem(getEffectiveSem(c, simConfig));
    return (
      <span key={cid} className="os-tag os-num" data-tone={tone}>
        {c.name.split(' [')[0].split(' (')[0]}
        {earned || plan ? ` (${shortSem})` : ''}
      </span>
    );
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
      {/* Top 5-View Segment Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}
        className="os-sim-hide-print os-no-print"
      >
        <SegmentedControl
          ariaLabel="학사 워크스페이스 전환"
          size="sm"
          value={academySubTab}
          onChange={(v) => startTransition(() => setAcademySubTab(v as AcademySubTabId))}
          options={[
            {value: 'grad', label: '졸업 · ABEEK · GPA', icon: 'shield'},
            {
              value: 'courses',
              label: '교과목',
              icon: 'table',
              count: COURSES_25.length + customCourses.length,
            },
            {value: 'simulator', label: '시간표 시뮬레이터', icon: 'calendar'},
            {
              value: 'syllabus',
              label: '강의계획서 · 교수',
              icon: 'fileText',
              count: syllabusAnalyses.length > 0 ? syllabusAnalyses.length : undefined,
            },
            {value: 'internship', label: '현장실습', icon: 'building'},
          ]}
        />

        <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
          <button
            type="button"
            className="os-btn is-xs"
            onClick={() => {
              const added = applyYear1Preset();
              showNotice(
                added > 0
                  ? `1학년 표준 필수 ${added}과목을 P(이수)로 반영했습니다.`
                  : '이미 1학년 표준 필수 13과목(33학점)이 모두 입력되어 있습니다.',
                added > 0 ? 'success' : 'info',
              );
            }}
          >
            <Icon name="zap" size={12} />
            <span>1학년 33학점</span>
          </button>
          <button
            type="button"
            className="os-btn is-xs"
            onClick={() => {
              if (!s.overallGradedCr) {
                showNotice('먼저 교과목 테이블에서 성적(A+~D0)을 1과목 이상 입력해 주세요.', 'warning');
                return;
              }
              updateProfile({gpa: s.overallGpa.toFixed(2)});
              showNotice(
                `전체 평점 ${s.overallGpa.toFixed(2)} (환산 ${calcSejongGpaPct(s.overallGpa)}점)을 프로필에 반영했습니다.`,
                'success',
              );
            }}
          >
            <Icon name="arrowUpRight" size={12} />
            <span>GPA 반영</span>
          </button>
        </div>
      </div>

      {/* ==================================================================
       * VIEW 1: 졸업 · ABEEK · GPA (1-Screen Compact Layout)
       * ================================================================== */}
      {academySubTab === 'grad' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
          {/* Top 2-Column Executive GPA & ROI Workspace */}
          <div className="os-req-matrix-grid">
            {/* Left: Precision SVG Semicircle GPA Gauges */}
            <div className="os-panel">
              <div className="os-panel-head" style={{padding: '5px 12px', minHeight: '34px'}}>
                <span className="os-panel-title">
                  <Icon name="graduation" size={14} />
                  평점 · 이수학점 요약
                </span>
                <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                  <label style={{display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--os-ink-muted)'}}>
                    <span>기타학점</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      className="os-input os-num"
                      style={{width: '54px', height: '24px', padding: '0 6px', textAlign: 'right'}}
                      value={academicMeta.extraCredits}
                      onChange={(e) =>
                        updateAcademicMeta({
                          ...academicMeta,
                          extraCredits: Math.max(0, Math.min(60, Math.round(Number(e.target.value) || 0))),
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="os-btn is-xs is-ghost"
                    onClick={() => setAcademySubTab('courses')}
                  >
                    <span>성적 입력</span>
                    <Icon name="arrowRight" size={12} />
                  </button>
                </div>
              </div>
              <div style={{padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px'}}>
                <div className="os-grid-2">
                  <GpaArcGaugeSvg
                    label="전체 평점"
                    value={s.overallGpa}
                    subText={`산입 ${s.overallGradedCr}학점 · 총 ${s.totalEarned}/${ac.total}`}
                  />
                  <GpaArcGaugeSvg
                    label="전공 평점"
                    value={s.majorGpa}
                    tone="success"
                    subText={
                      s.majorGradedCr
                        ? `전공 ${s.majorGradedCr}학점 · 예정 ${s.totalWithPlan}`
                        : `예정포함 ${s.totalWithPlan}학점`
                    }
                  />
                </div>
              </div>
            </div>

            {/* Right: Goal GPA Reverse Calc & Retake ROI Simulator */}
            <div className="os-panel">
              <div className="os-panel-head" style={{padding: '5px 12px', minHeight: '34px'}}>
                <SegmentedControl
                  ariaLabel="평점 시뮬레이터 모드"
                  size="sm"
                  value={gpaSimTab}
                  onChange={setGpaSimTab}
                  options={[
                    {value: 'goal', label: '목표 GPA 역산'},
                    {value: 'retake', label: '재수강 ROI', count: retakeRanked.length},
                  ]}
                />
                <PopoverMenu
                  ariaLabel="학사 내규 안내"
                  width={260}
                  trigger={({toggle, isOpen, triggerId, menuId}) => (
                    <button
                      id={triggerId}
                      type="button"
                      className="os-btn is-xs is-ghost is-icon"
                      aria-expanded={isOpen}
                      aria-controls={menuId}
                      aria-label="환산식 및 재수강 규정"
                      onClick={toggle}
                    >
                      <Icon name="helpCircle" size={13} />
                    </button>
                  )}
                >
                  <div style={{padding: '8px 10px', fontSize: '12px', color: 'var(--os-ink-body)', display: 'flex', flexDirection: 'column', gap: '4px'}}>
                    <strong style={{color: 'var(--os-ink-primary)'}}>세종대 평점 · 재수강 규정</strong>
                    <span>• 백분율 공식: (GPA × 10) + 55</span>
                    <span>• 재수강(제10조): C+ 이하 신청, 상한 A0(4.0), 학기당 최대 3과목(F 제외)</span>
                    <span>• C+~D0 재수강은 졸업학점 추가 없음 (+0)</span>
                  </div>
                </PopoverMenu>
              </div>

              <div style={{padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '7px'}}>
                {gpaSimTab === 'goal' ? (
                  <>
                    <div className="os-grid-3">
                      <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                        <span>기준</span>
                        <select
                          className="os-select-sm"
                          value={gpaScope}
                          onChange={(e) => setGpaScope(e.target.value as 'overall' | 'major')}
                        >
                          <option value="overall">전체 평점</option>
                          <option value="major">전공 평점</option>
                        </select>
                      </label>
                      <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                        <span>목표 평점</span>
                        <input
                          type="number"
                          min={0.5}
                          max={4.5}
                          step={0.05}
                          className="os-input os-num"
                          style={{height: '30px', padding: '0 8px'}}
                          value={gpaTarget}
                          onChange={(e) => setGpaTarget(Number(e.target.value) || 3.5)}
                        />
                      </label>
                      <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                        <span>추가 학점</span>
                        <input
                          type="number"
                          min={1}
                          max={150}
                          className="os-input os-num"
                          style={{height: '30px', padding: '0 8px'}}
                          value={gpaAddCr}
                          onChange={(e) => setGpaAddCr(Math.max(1, Math.round(Number(e.target.value) || 18)))}
                        />
                      </label>
                    </div>

                    <div style={{display: 'flex', gap: '5px', flexWrap: 'wrap'}}>
                      {[3.5, 3.7, 4.0].map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`os-filter-pill os-num${gpaTarget === t ? ' is-active' : ''}`}
                          onClick={() => setGpaTarget(t)}
                        >
                          목표 {t.toFixed(2)}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="os-filter-pill os-num"
                        onClick={() => setGpaAddCr(18)}
                      >
                        1학기(18)
                      </button>
                      {s.plannedCr > 0 && (
                        <button
                          type="button"
                          className="os-filter-pill os-num"
                          onClick={() => setGpaAddCr(s.plannedCr)}
                        >
                          예정({s.plannedCr})
                        </button>
                      )}
                      <button
                        type="button"
                        className="os-filter-pill os-num"
                        onClick={() => setGpaAddCr(remGradCr)}
                      >
                        잔여({remGradCr})
                      </button>
                    </div>

                    <div
                      className="os-prov-block"
                      data-kind={needAvg > 4.5 ? 'minority' : needAvg <= 3.7 ? 'consensus' : 'ai'}
                    >
                      <span className="os-prov-label">역산 결과</span>
                      <div className="os-num" style={{fontSize: '0.86rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                        {needAvg > 4.5
                          ? `목표 ${gpaTarget.toFixed(2)} 달성 불가 (전부 A+ 시 최대 ${maxGpa.toFixed(2)})`
                          : needAvg <= 0
                            ? `목표 초과 달성 중 (${curGpa.toFixed(2)} >= ${gpaTarget.toFixed(2)})`
                            : `필요 평균 평점 ${needAvg.toFixed(2)} / 4.50 (백분율 ${calcSejongGpaPct(gpaTarget)}점)`}
                      </div>
                      <span className="os-meta-line-wrap os-num">
                        현재 {curGpa.toFixed(2)}({curCr}학점) + {gpaAddCr}학점 · 전부 A0 시 {allA0.toFixed(2)} · 전부 B+ 시 {allBp.toFixed(2)}
                      </span>
                    </div>
                  </>
                ) : retakeRanked.length === 0 ? (
                  <EmptyState
                    compact
                    icon="checkCircle"
                    title="재수강 대상 과목이 없습니다"
                    description="C+ 이하(C+~F) 성적이 입력되면 재수강 ΔGPA와 신규 A+ 대비 효율을 자동 계산합니다."
                  />
                ) : (
                  <>
                    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                      <select
                        className="os-select-xs"
                        aria-label="재수강 목표 성적"
                        value={String(retakeTargetPt)}
                        onChange={(e) => setRetakeTargetPt(Number(e.target.value))}
                      >
                        <option value="4">예상 A0 (4.0 · 상한)</option>
                        <option value="3.5">예상 B+ (3.5)</option>
                        <option value="3">예상 B0 (3.0)</option>
                      </select>
                      {retakeSelectedIds.length > 0 && (
                        <button
                          type="button"
                          className="os-btn is-xs is-ghost"
                          onClick={() => setRetakeSelectedIds([])}
                        >
                          선택 해제
                        </button>
                      )}
                    </div>
                    <div className="os-table-scroll" style={{borderRadius: 'var(--os-r-sm)'}}>
                      <table className="os-raw-table">
                        <thead>
                          <tr>
                            <th style={{width: '32px'}}></th>
                            <th>과목</th>
                            <th>현재</th>
                            <th>ΔGPA</th>
                            <th>효율</th>
                          </tr>
                        </thead>
                        <tbody>
                          {retakeRanked.map((c) => {
                            const checked = retakeSelectedIds.includes(c.id);
                            return (
                              <tr key={c.id}>
                                <td>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    aria-label={`${c.name} 재수강 선택`}
                                    onChange={(e) =>
                                      setRetakeSelectedIds((prev) =>
                                        e.target.checked
                                          ? [...prev, c.id]
                                          : prev.filter((id) => id !== c.id),
                                      )
                                    }
                                  />
                                </td>
                                <td style={{fontWeight: 600}}>{c.name}</td>
                                <td className="os-num">{c.grade}</td>
                                <td className="os-num" style={{fontWeight: 700, color: 'var(--os-success)'}}>
                                  +{c.deltaOverall.toFixed(3)}
                                </td>
                                <td className="os-num">
                                  {c.ratio !== null ? `${c.ratio.toFixed(2)}x` : '우수'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {retakePicked.length > 0 && (
                      <div
                        className="os-prov-block"
                        data-kind={nonFPickedCount > RETAKE_RULES_SEJONG.maxPerSemester ? 'minority' : 'consensus'}
                      >
                        <div className="os-num" style={{fontSize: '0.8rem', fontWeight: 600}}>
                          선택 {retakePicked.length}과목: {s.overallGpa.toFixed(2)} -&gt; {retakeNewOverall.toFixed(2)} (+{(retakeNewOverall - s.overallGpa).toFixed(2)})
                        </div>
                        <span className="os-meta-line-wrap os-num">
                          동학점 신규 A+ {freshAplusOverall.toFixed(2)} · 졸업학점 +{addedGradCr}
                          {nonFPickedCount > RETAKE_RULES_SEJONG.maxPerSemester
                            ? ` · 학기 한도(${RETAKE_RULES_SEJONG.maxPerSemester}과목) 초과`
                            : ''}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 2-Column Precision Requirement Matrix Tables (School 6 + ABEEK 6) */}
          <div className="os-req-matrix-grid">
            <div className="os-panel">
              <div className="os-panel-head">
                <span className="os-panel-title">
                  <Icon name="graduation" size={14} />
                  학교 학사 졸업요건 (단일전공)
                </span>
                <span className="os-panel-meta os-num">
                  {schoolRows.filter((r) => r.cur >= r.target).length}/6 충족
                </span>
              </div>
              <div>
                {schoolRows.map((row) => (
                  <RequirementMatrixRow key={row.label} row={row} />
                ))}
              </div>
            </div>

            <div className="os-panel">
              <div className="os-panel-head">
                <span className="os-panel-title">
                  <Icon name="shield" size={14} />
                  ABEEK 공학인증 필수 요건
                </span>
                <span className="os-panel-meta os-num">
                  {abeekRows.filter((r) => r.cur >= r.target).length}/6 충족
                </span>
              </div>
              <div>
                {abeekRows.map((row) => (
                  <RequirementMatrixRow key={row.label} row={row} />
                ))}
              </div>
            </div>
          </div>

          {/* Balance Areas 4-Column Hairline Strip */}
          <div className="os-panel">
            <div className="os-panel-head" style={{padding: '10px 14px'}}>
              <span className="os-panel-title">
                <Icon name="layers" size={14} />
                균형교양 4영역 (3영역 9학점) × ABEEK 지정 6택2
              </span>
              <span className="os-panel-meta os-num">
                영역 {Math.min(s.balanceAreasEarnedCount, 3)}/3 · ABEEK 지정 {s.abeekGeSelActiveCount}/2과목
              </span>
            </div>
            <div className="os-home-guide-strip" style={{borderTop: 'none'}}>
              {(
                [
                  ['history', '1. 역사와 사상', '지정: 세계사 · 동서양'],
                  ['economy', '2. 경제와 사회', '지정: 경영학 · 경제학'],
                  ['culture', '3. 문화와 예술', '지정: 컴겜 · 융합예술'],
                  ['fusion', '4. 융합과 창의', '2026 신설 · ABEEK 제외'],
                ] as const
              ).map(([key, title, optText]) => {
                const info = s.balanceAreas[key];
                const tot = info.earned.length + info.planned.length;
                const tone: StatusDotTone =
                  tot >= 2 ? 'warning' : info.earned.length > 0 ? 'success' : tot > 0 ? 'accent' : 'neutral';
                return (
                  <div
                    key={key}
                    className="os-home-guide-step"
                    style={{cursor: 'default'}}
                  >
                    <StatusDot tone={tone} size={6} />
                    <div style={{minWidth: 0}}>
                      <div style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                        {title}
                      </div>
                      <div className="os-meta-line-wrap" style={{fontSize: '0.73rem'}}>
                        {tot > 0 ? [...info.earned, ...info.planned].join(', ') : optText}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Alerts & Graduation Certifications Split */}
          <div className="os-req-matrix-grid">
            {/* Alerts / Verification Summary */}
            <div className="os-panel">
              <div className="os-panel-head">
                <span className="os-panel-title">
                  <Icon name="alertTriangle" size={14} />
                  선후수 · 설계 · ABEEK 자동 검증
                </span>
                <span className="os-panel-meta os-num">
                  경고 {s.dangerAlerts.length} · 점검 {s.warnAlerts.length}
                </span>
              </div>
              <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                {s.dangerAlerts.length > 0 && (
                  <div className="os-prov-block" data-kind="minority" style={{borderLeftColor: 'var(--os-danger)'}}>
                    <span className="os-prov-label" style={{color: 'var(--os-danger)'}}>
                      위반 경고 ({s.dangerAlerts.length})
                    </span>
                    {s.dangerAlerts.map((a, i) => (
                      <span key={i} style={{fontSize: '0.78rem', color: 'var(--os-ink-primary)'}}>
                        • {stripUiEmojis(a)}
                      </span>
                    ))}
                  </div>
                )}
                {s.warnAlerts.length > 0 && (
                  <div className="os-prov-block" data-kind="minority">
                    <span className="os-prov-label" style={{color: 'var(--os-warning)'}}>
                      점검 필요 ({s.warnAlerts.length})
                    </span>
                    {s.warnAlerts.map((a, i) => (
                      <span key={i} style={{fontSize: '0.78rem', color: 'var(--os-ink-secondary)'}}>
                        • {stripUiEmojis(a)}
                      </span>
                    ))}
                  </div>
                )}
                {s.dangerAlerts.length === 0 && (
                  <div className="os-prov-block" data-kind="consensus">
                    <span className="os-prov-label" style={{color: 'var(--os-success)'}}>
                      검증 정상
                    </span>
                    <span className="os-num" style={{fontSize: '0.79rem', color: 'var(--os-ink-primary)'}}>
                      지정교양 {s.abeekGeSelActiveCount}/2 · 요소설계 {s.elemActiveCount}/2 · 설계 {s.designWithPlan}/9 · 실험 {s.labWithPlan}
                    </span>
                  </div>
                )}
                {s.tipAlerts.length > 0 && (
                  <details className="os-quiet-details">
                    <summary>
                      <Icon name="info" size={12} />
                      <span>25학번 전략 참고 ({s.tipAlerts.length}건)</span>
                    </summary>
                    <div style={{display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '6px', fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>
                      {s.tipAlerts.map((a, i) => (
                        <span key={i}>• {stripUiEmojis(a)}</span>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>

            {/* Graduation Certifications */}
            <div className="os-panel">
              <div className="os-panel-head">
                <span className="os-panel-title">
                  <Icon name="checkCircle" size={14} />
                  졸업인증제 (3중 2 통과)
                </span>
                <span className="os-panel-meta os-num">
                  {s.certPassedCount}/3 통과
                </span>
              </div>
              <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                <div>
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.78rem'}}>
                    <span style={{fontWeight: 600}}>고전독서인증 (서양4 · 동양2 · 문학2 · 과학2)</span>
                    <span className="os-num" style={{color: s.classicPassed ? 'var(--os-success)' : 'var(--os-ink-muted)'}}>
                      {s.classicTotal}/10권
                    </span>
                  </div>
                  <div className="os-grid-4">
                    {(
                      [
                        ['west', '서양(4)'],
                        ['east', '동양(2)'],
                        ['lit', '문학(2)'],
                        ['sci', '과학(2)'],
                      ] as const
                    ).map(([key, lbl]) => (
                      <label key={key} style={{display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.72rem', color: 'var(--os-ink-muted)'}}>
                        <span>{lbl}</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          className="os-input os-num"
                          style={{height: '28px', padding: '0 8px'}}
                          value={academicMeta.classic[key]}
                          onChange={(e) =>
                            updateAcademicMeta({
                              ...academicMeta,
                              classic: {
                                ...academicMeta.classic,
                                [key]: Math.max(0, Math.min(10, Math.round(Number(e.target.value) || 0))),
                              },
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                </div>
                <div style={{display: 'flex', gap: '16px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid var(--os-border-hairline)'}}>
                  <label style={{display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', cursor: 'pointer'}}>
                    <input
                      type="checkbox"
                      checked={academicMeta.certEng}
                      onChange={(e) => updateAcademicMeta({...academicMeta, certEng: e.target.checked})}
                      style={{accentColor: 'var(--os-accent)'}}
                    />
                    <span>영어졸업인증 통과</span>
                  </label>
                  <label style={{display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', cursor: 'pointer'}}>
                    <input
                      type="checkbox"
                      checked={academicMeta.certSw}
                      onChange={(e) => updateAcademicMeta({...academicMeta, certSw: e.target.checked})}
                      style={{accentColor: 'var(--os-accent)'}}
                    />
                    <span>SW코딩 졸업인증 통과</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================
       * VIEW 2: 교과목 98 — High-Density Sortable Data Table
       * ================================================================== */}
      {academySubTab === 'courses' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
          {/* Single-line Filter & Control Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
            className="os-no-print"
          >
            <div className="os-search-box" style={{flex: '1 1 220px'}}>
              <Icon name="search" size={14} />
              <input
                type="text"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="과목명 · 학수번호 · 트랙 검색 (예: 전기회로, 011312, 광학)"
                aria-label="교과목 검색"
              />
              {courseSearch && (
                <button
                  type="button"
                  className="os-palette-clear-btn"
                  onClick={() => setCourseSearch('')}
                  aria-label="검색어 지우기"
                >
                  <Icon name="x" size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              className={`os-filter-pill${onlyPending ? ' is-active' : ''}`}
              onClick={() => setOnlyPending((v) => !v)}
            >
              미이수만
            </button>
            <button
              type="button"
              className={`os-filter-pill${onlyCoreAbeek ? ' is-active' : ''}`}
              onClick={() => setOnlyCoreAbeek((v) => !v)}
            >
              전필/ABEEK
            </button>
            <button
              type="button"
              className={`os-filter-pill${collapseY1 ? ' is-active' : ''}`}
              onClick={() => setCollapseY1((v) => !v)}
            >
              1학년 접기
            </button>

            <select
              className="os-select-sm"
              aria-label="세부 교과목 필터"
              value={courseFilter}
              onChange={(e) => startTransition(() => setCourseFilter(e.target.value))}
            >
              {COURSE_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="os-btn is-xs"
              onClick={() => setShowAddCustom((v) => !v)}
            >
              <Icon name="plus" size={12} />
              <span>과목 추가</span>
            </button>
          </div>

          {/* Inline Metrics Line */}
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
            <span className="os-meta-line-wrap os-num">
              표시 <strong style={{color: 'var(--os-ink-primary)'}}>{filteredCourses.length}</strong>/{allCourses.length}과목
              {' · '}이수 {s.takenCourses.length} · 예정 {s.plannedCourses.length}
              {' · '}총 {s.totalEarned}/{ac.total}학점 (전필 {s.majorReqEarned}/{ac.majorReq})
              {s.dangerAlerts.length > 0 ? ` · 경고 ${s.dangerAlerts.length}건` : ''}
            </span>
            <span className="os-meta-line">행 클릭 시 현장 브리지 · 선이수 · 강의계획서 드로어 오픈</span>
          </div>

          {/* Collapsible Custom Course Adder */}
          {showAddCustom && (
            <div className="os-panel os-no-print">
              <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                <div className="os-grid-4">
                  <select
                    className="os-select-sm"
                    aria-label="커스텀 과목 학기"
                    value={ccSem}
                    onChange={(e) => setCcSem(e.target.value)}
                  >
                    {ALL_SEMESTERS.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                  <select
                    className="os-select-sm"
                    aria-label="커스텀 과목 이수구분"
                    value={ccType}
                    onChange={(e) => setCcType(e.target.value as AcademicCourseType)}
                  >
                    <option value="freeElec">교선/자선 (총학점·GPA만)</option>
                    <option value="majorElec">전공선택</option>
                    <option value="majorReq">전공필수</option>
                    <option value="balance">균형교양</option>
                    <option value="common">공통필수</option>
                    <option value="basicLib">학문기초(MSC)</option>
                    <option value="majorBasic">전공기초(MSC)</option>
                  </select>
                  <input
                    type="text"
                    className="os-input"
                    value={ccName}
                    onChange={(e) => setCcName(e.target.value)}
                    placeholder="과목명 (예: 현장실습IPP)"
                    aria-label="커스텀 과목명"
                  />
                  <div style={{display: 'flex', gap: '6px'}}>
                    <input
                      type="number"
                      min={1}
                      max={15}
                      className="os-input os-num"
                      style={{width: '72px'}}
                      value={ccCredits}
                      onChange={(e) => setCcCredits(Math.max(1, Math.min(15, Math.round(Number(e.target.value) || 3))))}
                      aria-label="학점"
                    />
                    <button
                      type="button"
                      className="os-btn is-primary"
                      style={{flex: 1}}
                      onClick={() => {
                        if (!ccName.trim()) {
                          showNotice('추가할 과목명을 입력해 주세요.', 'warning');
                          return;
                        }
                        const abeekMap: Record<AcademicCourseType, 'ge' | 'msc' | 'major' | 'none'> = {
                          freeElec: 'none',
                          common: 'none',
                          balance: 'none',
                          basicLib: 'msc',
                          majorBasic: 'msc',
                          majorReq: 'major',
                          majorElec: 'major',
                        };
                        addCustomCourse({
                          sem: ccSem,
                          academicType: ccType,
                          abeekCat: abeekMap[ccType],
                          cat:
                            ccType === 'basicLib' || ccType === 'majorBasic'
                              ? 'msc'
                              : ccType === 'common' || ccType === 'balance' || ccType === 'freeElec'
                                ? 'ge'
                                : 'major',
                          name: ccName.trim(),
                          credits: ccCredits,
                        });
                        setCcName('');
                        setShowAddCustom(false);
                        showNotice('커스텀 과목을 추가했습니다.', 'success');
                      }}
                    >
                      추가
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {filteredCourses.length === 0 ? (
            <EmptyState
              icon="bookOpen"
              title="조건에 해당하는 교과목이 없습니다"
              action={{
                label: '필터 초기화',
                icon: 'rotateCcw',
                onClick: () => {
                  setCourseFilter('all');
                  setCourseSearch('');
                  setOnlyPending(false);
                  setOnlyCoreAbeek(false);
                  setCollapseY1(false);
                },
              }}
            />
          ) : (
            <>
              {/* Desktop Sticky High-Density Data Table */}
              <div className="os-course-table-wrap">
                <table className="os-course-table">
                  <thead>
                    <tr>
                      <th onClick={() => toggleSort('name')} style={{cursor: 'pointer'}}>
                        과목명 {sortCol === 'name' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th onClick={() => toggleSort('sem')} style={{cursor: 'pointer', width: '82px'}}>
                        권장학기 {sortCol === 'sem' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th onClick={() => toggleSort('type')} style={{cursor: 'pointer', width: '78px'}}>
                        이수구분 {sortCol === 'type' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th onClick={() => toggleSort('credits')} style={{cursor: 'pointer', width: '54px', textAlign: 'right'}}>
                        학점 {sortCol === 'credits' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th style={{width: '124px'}}>ABEEK</th>
                      <th style={{width: '126px'}}>내 성적</th>
                      <th style={{width: '112px'}}>1순위 교수</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCourses.map((c) => {
                      const g = grades[c.id] || '';
                      const earned = isGradeEarned(g);
                      const plan = g === 'PLAN';
                      const broken = s.brokenCourseIds.has(c.id);
                      const termBad = s.termMismatchIds.has(c.id);
                      const effSem = getEffectiveSem(c, simConfig);
                      const mathLoad = getCourseMathLoad(c);
                      const topProf = topSyllabusByCourseId.get(c.id);
                      const isHl = highlightedEntity?.entityId === c.id;
                      const tone: StatusDotTone = broken
                        ? 'danger'
                        : earned
                          ? 'success'
                          : plan
                            ? 'accent'
                            : 'neutral';
                      const shortName = c.name.split(' [')[0];
                      const subMeta = [
                        c.code || '',
                        mathLoad === 'low' ? '수학 낮음' : mathLoad === 'high' ? '수식 높음' : '',
                        c.priority === 'must' ? '핵심' : '',
                        termBad ? `${getCourseOpenTerm(c)}학기 개설` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ');

                      return (
                        <tr
                          key={c.id}
                          data-entity-id={c.id}
                          className={[
                            broken ? 'is-broken' : '',
                            isHl ? 'os-focus-highlight' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => setSelectedCourseId(c.id)}
                        >
                          <td>
                            <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0}}>
                              <StatusDot tone={tone} size={6} />
                              <div style={{minWidth: 0}}>
                                <div style={{fontWeight: 600, color: 'var(--os-ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '340px'}}>
                                  {shortName}
                                </div>
                                {subMeta && <div className="os-meta-line">{subMeta}</div>}
                              </div>
                            </div>
                          </td>
                          <td className="os-num" style={{color: 'var(--os-ink-muted)', whiteSpace: 'nowrap'}}>
                            {formatCompactSem(effSem)}
                          </td>
                          <td style={{whiteSpace: 'nowrap'}}>
                            <span
                              className="os-tag"
                              data-tone={getCourseTypeTone(c.academicType)}
                            >
                              {TYPE_LABEL[c.academicType] || '전선'}
                            </span>
                          </td>
                          <td className="os-num" style={{textAlign: 'right', fontWeight: 600, color: 'var(--os-ink-body)'}}>
                            {c.credits}
                          </td>
                          <td style={{whiteSpace: 'nowrap'}}>
                            {formatAbeekLabel(c) !== '-' ? (
                              <span className="os-tag" data-tone={getAbeekTagTone(c)}>
                                {formatAbeekLabel(c)}
                              </span>
                            ) : (
                              <span className="os-meta-line">-</span>
                            )}
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <select
                              className="os-select-xs os-num"
                              style={{width: '110px'}}
                              aria-label={`${shortName} 성적`}
                              value={g}
                              onChange={(e) => setCourseGrade(c.id, e.target.value)}
                            >
                              {GRADE_OPTIONS.map((o) => (
                                <option key={o.val} value={o.val}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            {topProf ? (
                              <button
                                type="button"
                                className="os-ext-link"
                                style={{border: 'none', background: 'transparent', cursor: 'pointer', padding: '1px 2px'}}
                                onClick={() =>
                                  navigateTo('academy', 'syllabus', {
                                    syllabusCourseKey: getCourseGroupKey(topProf),
                                    syllabusEntryId: topProf.id,
                                  })
                                }
                              >
                                <span>{topProf.professorName}</span>
                                <Icon name="arrowUpRight" size={11} />
                              </button>
                            ) : (
                              <span className="os-meta-line">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact 2-Line List (< 768px) */}
              <div className="os-course-mobile-list">
                {filteredCourses.map((c) => {
                  const g = grades[c.id] || '';
                  const earned = isGradeEarned(g);
                  const plan = g === 'PLAN';
                  const broken = s.brokenCourseIds.has(c.id);
                  const effSem = getEffectiveSem(c, simConfig);
                  const tone: StatusDotTone = broken
                    ? 'danger'
                    : earned
                      ? 'success'
                      : plan
                        ? 'accent'
                        : 'neutral';
                  const shortName = c.name.split(' [')[0];

                  return (
                    <div
                      key={c.id}
                      data-entity-id={c.id}
                      className="os-course-mobile-row"
                      onClick={() => setSelectedCourseId(c.id)}
                    >
                      <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1}}>
                        <StatusDot tone={tone} size={6} />
                        <div style={{minWidth: 0, flex: 1}}>
                          <div style={{fontSize: '0.84rem', fontWeight: 600, color: 'var(--os-ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                            {shortName}
                          </div>
                          <div className="os-meta-line os-num">
                            {formatCompactSem(effSem)} · {TYPE_LABEL[c.academicType]} · {c.credits}학점 · {formatAbeekLabel(c)}
                          </div>
                        </div>
                      </div>
                      <div onClick={(e) => e.stopPropagation()} style={{flexShrink: 0}}>
                        <select
                          className="os-select-xs os-num"
                          aria-label={`${shortName} 성적`}
                          value={g}
                          onChange={(e) => setCourseGrade(c.id, e.target.value)}
                        >
                          {GRADE_OPTIONS.map((o) => (
                            <option key={o.val} value={o.val}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================================================================
       * VIEW 3: 학기별 시간표 시뮬레이터
       * ================================================================== */}
      {academySubTab === 'simulator' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
          {/* Simulator Toolbar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
            }}
            className="os-sim-hide-print"
          >
            <span className="os-meta-line-wrap os-num">
              예정포함 <strong style={{color: 'var(--os-ink-primary)'}}>{s.totalWithPlan}/130</strong>
              {' · '}전필 {s.majorReqWithPlan}/33 · 전선 {s.majorElecWithPlan}/39
              {' · '}설계 {s.designWithPlan}/9 · MSC {s.abeekMscWithPlan}/27 · HW11 {s.hw11ActiveCount}/11
            </span>

            <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
              <select
                className="os-select-xs os-num"
                aria-label="학기당 상한 학점"
                value={String(simConfig.maxCredits)}
                onChange={(e) => updateSimConfig({...simConfig, maxCredits: Number(e.target.value) || 18})}
              >
                {[15, 18, 19, 21].map((n) => (
                  <option key={n} value={String(n)}>
                    상한 {n}학점
                  </option>
                ))}
              </select>
              <button type="button" className="os-btn is-xs is-primary" onClick={applyHw11Preset}>
                <Icon name="zap" size={12} />
                <span>비코딩 HW 최적 배치</span>
              </button>
              <button type="button" className="os-btn is-xs" onClick={resetPlannedOnly}>
                <Icon name="rotateCcw" size={12} />
                <span>예정 초기화</span>
              </button>
              <button type="button" className="os-btn is-xs" onClick={triggerPrintSimulator}>
                <Icon name="printer" size={12} />
                <span>인쇄</span>
              </button>
            </div>
          </div>

          {s.dangerAlerts.length > 0 && (
            <div className="os-prov-block" data-kind="minority" style={{borderLeftColor: 'var(--os-danger)'}}>
              <span className="os-prov-label" style={{color: 'var(--os-danger)'}}>
                위반 경고 ({s.dangerAlerts.length}건)
              </span>
              {s.dangerAlerts.map((a, i) => (
                <span key={i} style={{fontSize: '0.78rem', color: 'var(--os-ink-primary)'}}>
                  • {stripUiEmojis(a)}
                </span>
              ))}
            </div>
          )}

          {/* Compact Critical Path & Collapsible Top 10 Ranker */}
          <div className="os-panel">
            <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '0.76rem'}}>
                <span className="os-meta-line" style={{minWidth: '46px'}}>설계 체인</span>
                {renderFlowPill('m-22-d1')}
                <Icon name="arrowRight" size={11} />
                {renderFlowPill('m-32-d2')}
                {renderFlowPill('m-41-d2ec')}
                <Icon name="arrowRight" size={11} />
                {renderFlowPill('m-41-capA')}
                {renderFlowPill('m-42-capB')}
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '0.76rem'}}>
                <span className="os-meta-line" style={{minWidth: '46px'}}>선후수</span>
                {renderFlowPill('msc-calc1')}
                <Icon name="arrowRight" size={11} />
                {renderFlowPill('m-22-pe')}
                <span className="os-meta-line">|</span>
                {renderFlowPill('m-31-ec1')}
                <Icon name="arrowRight" size={11} />
                {renderFlowPill('m-32-ec2')}
                <span className="os-meta-line">|</span>
                {renderFlowPill('m-22-sig')}
                <Icon name="arrowRight" size={11} />
                {renderFlowPill('m-31-comm')}
              </div>

              <details className="os-quiet-details os-sim-hide-print">
                <summary>
                  <Icon name="award" size={12} />
                  <span>다음 학기 수강신청 우선순위 TOP 10 랭커 ({rankerSem})</span>
                </summary>
                <div style={{display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap'}}>
                    <select
                      className="os-select-xs"
                      aria-label="추천 기준 학기"
                      value={rankerSem}
                      onChange={(e) => setRankerSem(e.target.value)}
                    >
                      {RANKER_SEMESTERS.map((sm) => (
                        <option key={sm} value={sm}>
                          {sm}
                        </option>
                      ))}
                    </select>
                    <label style={{display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.77rem', cursor: 'pointer'}}>
                      <input
                        type="checkbox"
                        checked={onlyOpenTerm}
                        onChange={(e) => setOnlyOpenTerm(e.target.checked)}
                        style={{accentColor: 'var(--os-accent)'}}
                      />
                      <span>해당 학기 공식 개설과목만</span>
                    </label>
                  </div>

                  <div className="os-list-rows" style={{border: '1px solid var(--os-border-hairline)', borderRadius: 'var(--os-r-md)'}}>
                    {rankerItems.map((it, idx) => (
                      <div key={it.course.id} className="os-list-row" style={{padding: '8px 12px'}}>
                        <div style={{minWidth: 0, flex: 1}}>
                          <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
                            <span className="os-mono-tag os-num">#{idx + 1} · {it.totalScore}</span>
                            <span style={{fontSize: '0.82rem', fontWeight: 600}}>
                              {it.shortName} ({it.course.credits})
                            </span>
                            {it.missingPrereqs.length > 0 && (
                              <span className="os-tag" data-tone="danger">
                                선수: {it.missingPrereqs[0]}
                              </span>
                            )}
                          </div>
                          <div className="os-meta-line">
                            {it.reasons.map((r) => stripUiEmojis(r)).join(' · ')}
                            {it.matchedLabs.length ? ` · 연구실(${it.matchedLabs.join(',')})` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="os-btn is-xs is-primary"
                          onClick={() => quickPlanToSem(it.course.id, rankerSem)}
                        >
                          <Icon name="plus" size={11} />
                          <span>{formatCompactSem(rankerSem)}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </details>
            </div>
          </div>

          {/* 7-Semester Hairline Grid */}
          <div className="os-grid-sim">
            {SIM_SEMESTERS.map((sem) => {
              const placed = allCourses.filter(
                (c) => isGradeActive(grades[c.id]) && getEffectiveSem(c, simConfig) === sem,
              );
              const sumCr = placed.reduce((acc, c) => acc + c.credits, 0);
              const overCap = sem !== '계절학기' && sumCr > simConfig.maxCredits;
              const highMathCnt = placed.filter((c) => getCourseMathLoad(c) === 'high').length;
              const selVal = simAddSelections[sem] || '';

              return (
                <div
                  key={sem}
                  className="os-panel"
                  style={overCap ? {borderColor: 'var(--os-danger-border)'} : undefined}
                >
                  <div className="os-panel-head" style={{padding: '9px 12px'}}>
                    <span className="os-panel-title" style={{fontSize: '0.83rem'}}>
                      {sem}
                    </span>
                    <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                      {highMathCnt >= 2 && <StatusDot tone="warning" label={`수식 과목 ${highMathCnt}개`} />}
                      <span
                        className="os-num"
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          color: overCap ? 'var(--os-danger)' : 'var(--os-ink-secondary)',
                        }}
                      >
                        {sumCr}/{sem === '계절학기' ? '계절' : simConfig.maxCredits}
                      </span>
                    </div>
                  </div>

                  <div style={{padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px'}}>
                    {placed.length === 0 ? (
                      <span className="os-meta-line" style={{padding: '8px 2px'}}>
                        배치된 과목 없음
                      </span>
                    ) : (
                      placed.map((c) => {
                        const g = grades[c.id] || '';
                        const earned = isGradeEarned(g);
                        const broken = s.brokenCourseIds.has(c.id);
                        const termBad = s.termMismatchIds.has(c.id);
                        const topPick = topSyllabusByCourseId.get(c.id);
                        const topProg = topPick
                          ? getChecklistProgress(topPick.aiInsights.preStudyChecklist)
                          : null;
                        const isCourseHl = highlightedEntity?.entityId === c.id;

                        return (
                          <div
                            key={c.id}
                            data-entity-id={c.id}
                            className={[
                              'os-sim-chip',
                              broken || termBad ? 'is-broken' : '',
                              isCourseHl ? 'os-focus-highlight' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px'}}>
                              <div style={{display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0}}>
                                <StatusDot
                                  tone={broken || termBad ? 'danger' : earned ? 'success' : 'accent'}
                                  size={6}
                                />
                                <span style={{fontSize: '0.79rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                                  {c.name.split(' [')[0].split(' (')[0]}
                                </span>
                              </div>
                              <span className="os-meta-line os-num" style={{flexShrink: 0}}>
                                {c.credits} · {earned ? g : '예정'}
                              </span>
                            </div>

                            {topPick && topProg && (
                              <button
                                type="button"
                                className="os-ext-link"
                                style={{border: 'none', background: 'transparent', cursor: 'pointer', padding: '0 2px', alignSelf: 'flex-start', fontSize: '0.71rem'}}
                                onClick={() =>
                                  navigateTo('academy', 'syllabus', {
                                    syllabusCourseKey: getCourseGroupKey(topPick),
                                    syllabusEntryId: topPick.id,
                                  })
                                }
                              >
                                <span className="os-num">
                                  1순위 {topPick.professorName} · 선행 {topProg.done}/{topProg.total}
                                </span>
                              </button>
                            )}

                            {!earned && (
                              <div style={{display: 'flex', gap: '4px', alignItems: 'center'}} className="os-sim-hide-print">
                                <select
                                  className="os-select-xs"
                                  style={{flex: 1, minWidth: 0}}
                                  aria-label={`${c.name} 학기 이동`}
                                  value={sem}
                                  onChange={(e) => moveCourseSem(c.id, e.target.value)}
                                >
                                  {SIM_SEMESTERS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="os-btn is-xs is-ghost is-icon"
                                  aria-label={`${c.name} 제거`}
                                  onClick={() => removePlannedCourse(c.id)}
                                >
                                  <Icon name="x" size={11} />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}

                    <div style={{display: 'flex', gap: '4px', paddingTop: '4px'}} className="os-sim-hide-print">
                      <select
                        className="os-select-xs"
                        style={{flex: 1, minWidth: 0}}
                        aria-label={`${sem} 과목 추가`}
                        value={selVal}
                        onChange={(e) =>
                          setSimAddSelections((prev) => ({...prev, [sem]: e.target.value}))
                        }
                      >
                        <option value="">+ 미배치 과목 선택</option>
                        {unassignedCourses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name.split(' [')[0]} ({c.credits})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="os-btn is-xs is-primary"
                        disabled={!selVal}
                        onClick={() => {
                          if (!selVal) return;
                          quickPlanToSem(selVal, sem);
                          setSimAddSelections((prev) => ({...prev, [sem]: ''}));
                        }}
                      >
                        추가
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================
       * VIEW 4: 강의계획서 · 교수분석
       * ================================================================== */}
      {academySubTab === 'syllabus' && (
        <Suspense
          fallback={
            <div className="os-panel os-panel-pad" style={{display: 'flex', justifyContent: 'center', padding: '32px'}}>
              <Spinner size="md" label="강의계획서 분석기를 불러오는 중..." aria-label="강의계획서 탭 로딩 중" />
            </div>
          }
        >
          <SyllabusAnalyzerPanel />
        </Suspense>
      )}

      {/* ==================================================================
       * VIEW 5: 현장실습 시뮬레이터
       * ================================================================== */}
      {academySubTab === 'internship' && <InternshipSimulatorPanel />}

      {/* Course Detail SlideDrawer (98-Course Table Row Inspector) */}
      <SlideDrawer
        isOpen={Boolean(selectedCourse)}
        onClose={() => setSelectedCourseId(null)}
        title={selectedCourse ? selectedCourse.name.split(' [')[0] : ''}
        subtitle={
          selectedCourse
            ? `${getEffectiveSem(selectedCourse, simConfig)} · ${TYPE_LABEL[selectedCourse.academicType]} · ${selectedCourse.credits}학점${selectedCourse.code ? ` · ${selectedCourse.code}` : ''}`
            : undefined
        }
      >
        {selectedCourse &&
          (() => {
            const c = selectedCourse;
            const g = grades[c.id] || '';
            const br = getCourseCareerBridge(c.id);
            const mathLoad = getCourseMathLoad(c);
            const openTerm = getCourseOpenTerm(c);
            const broken = s.brokenCourseIds.has(c.id);
            const topProf = topSyllabusByCourseId.get(c.id);
            const pNames = (c.prereqIds || []).map(
              (pid) => byId[pid]?.name?.split(' [')[0]?.split(' (')[0] || pid,
            );
            const shortName = c.name.split(' [')[0].split(' (')[0];
            const capturable =
              isGradeEarned(g) &&
              (c.academicType === 'majorReq' ||
                c.academicType === 'majorElec' ||
                c.isLab ||
                (c.designStep || 0) > 0 ||
                c.custom ||
                ['ge-e3', 'ge-e4', 'ge-eng'].includes(c.id));
            const archivedAlready =
              capturable &&
              archive.some(
                (a) =>
                  a.sourceCourseId === c.id || (shortName.length >= 3 && a.title.includes(shortName)),
              );

            return (
              <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
                {/* Quick Grade Control */}
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid var(--os-border-hairline)'}}>
                  <span style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-secondary)'}}>
                    이수 상태 · 성적
                  </span>
                  <select
                    className="os-select-sm os-num"
                    aria-label={`${shortName} 성적 설정`}
                    value={g}
                    onChange={(e) => setCourseGrade(c.id, e.target.value)}
                  >
                    {GRADE_OPTIONS.map((o) => (
                      <option key={o.val} value={o.val}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Metadata KV */}
                <div className="os-inspector-kv">
                  <span className="os-inspector-k">ABEEK</span>
                  <span className="os-inspector-v">{formatAbeekLabel(c)}</span>
                  <span className="os-inspector-k">수학 부담</span>
                  <span className="os-inspector-v">
                    {mathLoad === 'low' ? '낮음' : mathLoad === 'high' ? '높음' : '보통'}
                  </span>
                  <span className="os-inspector-k">코딩 비중</span>
                  <span className="os-inspector-v">{c.coding}</span>
                  <span className="os-inspector-k">개설 학기</span>
                  <span className="os-inspector-v">
                    {openTerm === 'both' ? '1 · 2학기 개설' : `${openTerm}학기 개설`}
                  </span>
                  {pNames.length > 0 && (
                    <>
                      <span className="os-inspector-k">선이수</span>
                      <span className="os-inspector-v" style={broken ? {color: 'var(--os-danger)', fontWeight: 600} : undefined}>
                        {pNames.join(', ')}
                      </span>
                    </>
                  )}
                </div>

                {c.tip && (
                  <div className="os-prov-block" data-kind="fact">
                    <span className="os-prov-label">수강 가이드</span>
                    <span style={{fontSize: '0.8rem', color: 'var(--os-ink-primary)'}}>{c.tip}</span>
                  </div>
                )}

                {br && (
                  <div style={{display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '10px', borderTop: '1px solid var(--os-border-hairline)'}}>
                    <span className="os-prov-label">현장 브리지 · 면접 연결</span>
                    <div style={{fontSize: '0.81rem', color: 'var(--os-ink-primary)', lineHeight: 1.55}}>
                      <strong>현장 쓰임새:</strong> {br.fieldUse}
                    </div>
                    <div style={{fontSize: '0.8rem', color: 'var(--os-ink-secondary)', lineHeight: 1.55}}>
                      <strong style={{color: 'var(--os-ink-primary)'}}>공부 포인트:</strong> {br.studyTip}
                    </div>
                    {br.tools.length > 0 && (
                      <div className="os-meta-line-wrap">
                        주요 툴: {br.tools.join(' · ')}
                      </div>
                    )}
                    {br.interviewQ.length > 0 && (
                      <div className="os-prov-block" data-kind="ai">
                        <span className="os-prov-label">예상 면접 질문</span>
                        {br.interviewQ.map((q) => (
                          <span key={q} style={{fontSize: '0.78rem', color: 'var(--os-ink-primary)'}}>
                            • {q}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Action Footer */}
                <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '10px', borderTop: '1px solid var(--os-border-hairline)'}}>
                  <button
                    type="button"
                    className="os-btn is-primary"
                    onClick={() => {
                      setSelectedCourseId(null);
                      askAiAboutCourse(c.id);
                    }}
                  >
                    <Icon name="sparkles" size={13} />
                    <span>AI 전공 튜터</span>
                  </button>
                  {topProf && (
                    <button
                      type="button"
                      className="os-btn"
                      onClick={() => {
                        setSelectedCourseId(null);
                        navigateTo('academy', 'syllabus', {
                          syllabusCourseKey: getCourseGroupKey(topProf),
                          syllabusEntryId: topProf.id,
                        });
                      }}
                    >
                      <Icon name="fileText" size={13} />
                      <span>강의계획서 ({topProf.professorName})</span>
                    </button>
                  )}
                  {br?.labKw && (
                    <button
                      type="button"
                      className="os-btn"
                      onClick={() => {
                        setSelectedCourseId(null);
                        navigateTo('explore', 'labs', {labSearch: br.labKw});
                      }}
                    >
                      <Icon name="microscope" size={13} />
                      <span>연구실 ({br.labKw})</span>
                    </button>
                  )}
                  {capturable && (
                    <button
                      type="button"
                      className="os-btn"
                      onClick={() => {
                        setSelectedCourseId(null);
                        setCaptureCourseId(c.id);
                      }}
                    >
                      <Icon name="edit" size={13} />
                      <span>{archivedAlready ? '실습기록 추가' : '30초 실습기록'}</span>
                    </button>
                  )}
                  {c.custom && (
                    <button
                      type="button"
                      className="os-btn is-danger"
                      onClick={() => {
                        deleteCustomCourse(c.id);
                        setSelectedCourseId(null);
                      }}
                    >
                      <Icon name="trash" size={13} />
                      <span>커스텀 과목 삭제</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
      </SlideDrawer>
    </div>
  );
}
