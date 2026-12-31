import React, {Suspense, lazy, startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {CreditGaugeSvg} from '../../components/charts/CreditGaugeSvg';
import {GpaArcGaugeSvg} from '../../components/charts/GpaArcGaugeSvg';
import {getChecklistProgress, getCourseGroupKey} from '../../core/syllabusEngine';
import {useScrollToHighlightedEntity} from '../../utils/useEntityHighlight';
import {InternshipSimulatorPanel} from './InternshipSimulatorPanel';

const SyllabusAnalyzerPanel = lazy(() =>
  import('./syllabus/SyllabusAnalyzerPanel').then((m) => ({default: m.SyllabusAnalyzerPanel})),
);
import {
  ALL_SEMESTERS,
  BALANCE_AREA_LABELS,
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
import {calcSejongGpaPct} from '../../core/utils';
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
import type {AcademicCourseType, AcademySubTabId, BalanceArea, Course} from '../../types/domain';

const COURSE_FILTERS = [
  {id: 'all', label: '전체'},
  {id: 'lowmath', label: '📉 수학 낮음'},
  {id: 'must', label: '⭐ HW·현장 핵심'},
  {id: 'majorReq', label: '전필 풀 (16)'},
  {id: 'majorElec', label: '전공선택'},
  {id: 'design', label: '설계·실험 필수'},
  {id: 'abeekGe', label: 'ABEEK 전문교양'},
  {id: 'balance', label: '균필 전체'},
  {id: 'msc', label: 'MSC (27)'},
  {id: 'genArea', label: '일반영역 (24+)'},
  {id: 'avoid', label: '⚠️ 코딩 높음'},
  {id: 'pending', label: '📅 미이수·예정'},
];

const TYPE_META: Record<AcademicCourseType, [string, 'neutral' | 'info' | 'success' | 'warning' | 'purple' | 'orange']> = {
  freeElec: ['교선/자선', 'neutral'],
  common: ['공통필수', 'purple'],
  balance: ['균형교양', 'info'],
  basicLib: ['학문기초', 'orange'],
  majorBasic: ['전공기초', 'orange'],
  majorReq: ['전필', 'purple'],
  majorElec: ['전선', 'success'],
};

const COURSE_PAGE_SIZE = 30;

interface CourseCardItemProps {
  course: Course;
  grade: string;
  broken: boolean;
  movedLabel: string;
  termMismatch: boolean;
  capturable: boolean;
  archivedAlready: boolean;
  isHighlighted: boolean;
  prereqParts: string[];
  onGradeChange: (courseId: string, val: string) => void;
  onDeleteCustom: (id: string) => void;
  onAskAi: (courseId: string) => void;
  onOpenLab: (labKw: string) => void;
  onOpenCapture: (courseId: string) => void;
}

const CourseCardItem = React.memo(function CourseCardItem({
  course: c,
  grade: g,
  broken,
  movedLabel: moved,
  termMismatch,
  capturable,
  archivedAlready,
  isHighlighted,
  prereqParts,
  onGradeChange,
  onDeleteCustom,
  onAskAi,
  onOpenLab,
  onOpenCapture,
}: CourseCardItemProps) {
  const [tLabel, tVar] = TYPE_META[c.academicType] || TYPE_META.majorElec;
  const mathLoad = getCourseMathLoad(c);
  const openTerm = getCourseOpenTerm(c);
  const isTech =
    c.academicType === 'majorReq' ||
    c.academicType === 'majorElec' ||
    c.academicType === 'majorBasic' ||
    c.academicType === 'basicLib';
  const br = getCourseCareerBridge(c.id);
  const stateClass = broken
    ? 'os-course-broken'
    : g === 'PLAN'
      ? 'os-course-planned'
      : isGradeEarned(g)
        ? 'os-course-earned'
        : '';

  return (
    <div
      data-entity-id={c.id}
      className={isHighlighted ? 'os-focus-highlight' : undefined}
    >
      <Card padding={3} variant="muted">
        <div className={stateClass} style={{paddingLeft: stateClass ? '10px' : undefined}}>
          <VStack gap={2}>
            <HStack hAlign="between" vAlign="start" gap={2}>
              <Text type="body" weight="bold" size="sm">
                {c.name}
              </Text>
              <HStack gap={1} vAlign="center">
                <Selector
                  label={`${c.name} 성적`}
                  isLabelHidden
                  size="sm"
                  width={126}
                  value={g}
                  onChange={(val) => onGradeChange(c.id, val ?? '')}
                  options={GRADE_OPTIONS.map((o) => ({value: o.val, label: o.label}))}
                />
                {c.custom && (
                  <Button
                    label="✕"
                    size="sm"
                    variant="ghost"
                    onClick={() => onDeleteCustom(c.id)}
                  />
                )}
              </HStack>
            </HStack>

            <div className="os-chip-row">
              <Badge label={`${tLabel} ${c.credits}학점`} variant={tVar} />
              {c.code && <Badge label={c.code} variant="neutral" />}
              {isTech && mathLoad === 'low' && <Badge label="📉 수학↓" variant="success" />}
              {isTech && mathLoad === 'high' && <Badge label="📐 수식↑" variant="error" />}
              {c.priority === 'must' && <Badge label="⭐ 핵심" variant="purple" />}
              {c.abeekCat === 'msc' && <Badge label="MSC" variant="warning" />}
              {c.isAbeekGeReq && <Badge label="전문교양 인필" variant="purple" />}
              {c.academicType === 'balance' && (
                <Badge
                  label={c.isAbeekGeSel ? 'ABEEK 지정' : 'ABEEK✕'}
                  variant={c.isAbeekGeSel ? 'success' : 'neutral'}
                />
              )}
              {c.isGenArea && <Badge label="일반영역" variant="neutral" />}
              {c.designStep ? (
                <Badge
                  label={`설계${c.designStep === 1 ? '① 기초(3)' : c.designStep === 2 ? `② 요소(${c.designCredits || 2})` : '③ 캡스톤(3)'}`}
                  variant="error"
                />
              ) : null}
              {c.isLab && <Badge label="🧪 실험" variant="success" />}
              {moved && <Badge label={`↔ ${moved}`} variant="warning" />}
              {termMismatch && <Badge label={`⚠️ ${openTerm}학기 개설`} variant="error" />}
              {archivedAlready && <Badge label="🗂️ 실습기록됨" variant="success" />}
              {c.coding !== '없음' && (
                <Badge
                  label={`코딩: ${c.coding}`}
                  variant={c.priority === 'avoid' ? 'warning' : 'purple'}
                />
              )}
            </div>

            {prereqParts.length > 0 && (
              <Badge
                label={`${broken ? '🚨' : g ? '✅' : '🔗'} ${prereqParts.join(' + ')}`}
                variant={broken ? 'error' : g ? 'success' : 'neutral'}
              />
            )}

            <Text type="supporting" color="secondary" size="sm">
              {c.tip}
            </Text>

            {br && (
              <Collapsible
                defaultIsOpen={false}
                trigger={
                  <Text type="supporting" weight="bold" size="sm">
                    🔍 현장 쓰임 · 저수학 공부팁 · 면접 질문
                  </Text>
                }
              >
                <VStack gap={1.5} paddingBlockStart={2}>
                  <Text type="supporting" size="sm">
                    <strong>🏭 현장 쓰임새:</strong> {br.fieldUse}
                  </Text>
                  <Text type="supporting" size="sm">
                    <strong>💡 공부 포인트:</strong> {br.studyTip}
                  </Text>
                  {br.tools.length > 0 && (
                    <div className="os-chip-row">
                      {br.tools.map((t) => (
                        <Badge key={t} label={`🔧 ${t}`} variant="neutral" />
                      ))}
                    </div>
                  )}
                  {br.interviewQ.map((q) => (
                    <Text key={q} type="supporting" size="sm">
                      🎤 {q}
                    </Text>
                  ))}
                  <HStack gap={1.5} wrap="wrap">
                    <Button
                      label="🤖 AI로 쉽게 풀기"
                      size="sm"
                      variant="primary"
                      onClick={() => onAskAi(c.id)}
                    />
                    {br.labKw && (
                      <Button
                        label={`🔬 연구실(${br.labKw}) ↗`}
                        size="sm"
                        onClick={() => onOpenLab(br.labKw)}
                      />
                    )}
                  </HStack>
                </VStack>
              </Collapsible>
            )}

            {capturable && (
              <HStack hAlign="end">
                <Button
                  label={archivedAlready ? '➕ 실습기록 추가' : '📝 30초 실습기록'}
                  size="sm"
                  onClick={() => onOpenCapture(c.id)}
                />
              </HStack>
            )}
          </VStack>
        </div>
      </Card>
    </div>
  );
});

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
  const [gpaScope, setGpaScope] = useState<'overall' | 'major'>('overall');
  const [gpaTarget, setGpaTarget] = useState(3.7);
  const [gpaAddCr, setGpaAddCr] = useState(() =>
    Math.max(18, GRAD_RULES_ACADEMIC_25.total - s.totalEarned || 18),
  );
  const [retakeTargetPt, setRetakeTargetPt] = useState(4.0);
  const [retakeSelectedIds, setRetakeSelectedIds] = useState<string[]>([]);

  // Course catalog state
  const deferredCourseSearch = useDeferredValue(courseSearch);
  const [collapseY1, setCollapseY1] = useState(true);
  const [courseVisibleCount, setCourseVisibleCount] = useState(COURSE_PAGE_SIZE);
  const [ccSem, setCcSem] = useState('2학년 1학기');
  const [ccType, setCcType] = useState<AcademicCourseType>('freeElec');
  const [ccName, setCcName] = useState('');
  const [ccCredits, setCcCredits] = useState(3);

  useEffect(() => {
    setCourseVisibleCount(COURSE_PAGE_SIZE);
  }, [courseFilter, deferredCourseSearch]);

  useEffect(() => {
    if (highlightedEntity?.entityType === 'course') {
      setCourseFilter('all');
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
    const map = new Map<string, typeof syllabusAnalyses[number]>();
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

  // Filtered Courses (deferred for crisp input responsiveness on 98+ items)
  const filteredCourses = useMemo(() => {
    const kw = deferredCourseSearch.trim().toLowerCase();
    return allCourses.filter((c) => {
      const g = grades[c.id] || '';
      const aType = c.academicType || 'majorElec';
      const mLoad = getCourseMathLoad(c);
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
  }, [allCourses, grades, courseFilter, deferredCourseSearch]);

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
    showNotice('수강예정(PLAN)과 이동 설정을 초기화했습니다. (이수완료 성적 유지)', 'info');
  };

  const renderCourseCard = (c: Course) => {
    const g = grades[c.id] || '';
    const broken = s.brokenCourseIds.has(c.id);
    const shortName = c.name.split(' [')[0].split(' (')[0];
    const moved =
      simConfig.overrides[c.id] && simConfig.overrides[c.id] !== c.sem ? `원래: ${c.sem}` : '';
    const termMismatch = s.termMismatchIds.has(c.id);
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
        (a) => a.sourceCourseId === c.id || (shortName.length >= 3 && a.title.includes(shortName)),
      );
    const pNames = (c.prereqIds || []).map(
      (pid) => byId[pid]?.name?.split(' [')[0]?.split(' (')[0] || pid,
    );
    const prereqParts = [
      ...(pNames.length ? [`선수: ${pNames.join(', ')}`] : []),
      ...(c.designStep === 3 ? ['요소설계 2과목+(1선이수)'] : []),
    ];
    const isHighlighted = highlightedEntity?.entityId === c.id;

    return (
      <CourseCardItem
        key={c.id}
        course={c}
        grade={g}
        broken={broken}
        movedLabel={moved}
        termMismatch={termMismatch}
        capturable={capturable}
        archivedAlready={archivedAlready}
        isHighlighted={isHighlighted}
        prereqParts={prereqParts}
        onGradeChange={setCourseGrade}
        onDeleteCustom={deleteCustomCourse}
        onAskAi={askAiAboutCourse}
        onOpenLab={(labKw) => navigateTo('explore', 'labs', {labSearch: labKw})}
        onOpenCapture={setCaptureCourseId}
      />
    );
  };

  const abDefs = [
    {label: '전문교양', cur: s.abeekGeEarned, plan: s.abeekGeWithPlan, target: ab.ge, unit: '학점', note: `인필 ${s.abeekGeReqEarned}/8 · 지정 ${s.abeekGeSelEarnedCount}/2과목`},
    {label: 'MSC (9과목)', cur: s.abeekMscEarned, plan: s.abeekMscWithPlan, target: ab.msc, unit: '학점'},
    {label: '공학주제(전공)', cur: s.abeekMajorEarned, plan: s.abeekMajorWithPlan, target: ab.major, unit: '학점'},
    {label: '일반영역(15택)', cur: s.genAreaEarned, plan: s.genAreaWithPlan, target: ab.genArea, unit: '학점'},
    {label: '설계학점', cur: s.designEarned, plan: s.designWithPlan, target: ab.design, unit: '학점'},
    {label: '실험필수', cur: s.labEarned, plan: s.labWithPlan, target: ab.labCount, unit: '과목'},
  ];

  const renderFlowBadge = (cid: string) => {
    const c = byId[cid];
    if (!c) return null;
    const g = grades[cid] || '';
    const broken = s.brokenCourseIds.has(cid);
    const earned = isGradeEarned(g);
    const plan = g === 'PLAN';
    const shortSem = getEffectiveSem(c, simConfig)
      .replace('학년 ', '-')
      .replace('학기', '')
      .replace('2~4학년 공통필수', '공필')
      .replace('2~4학년 균형·전문교양', '균형');
    const lbl = `${c.name.split(' [')[0].split(' (')[0]}${earned || plan ? ` (${shortSem})` : ''}`;
    return (
      <Badge
        key={cid}
        label={lbl}
        variant={broken ? 'error' : earned ? 'success' : plan ? 'purple' : 'neutral'}
      />
    );
  };

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" className="os-sim-hide-print">
        <div className="os-seg-scroll">
          <SegmentedControl
            label="학사 하위 메뉴"
            size="sm"
            value={academySubTab}
            onChange={(v) => startTransition(() => setAcademySubTab(v as AcademySubTabId))}
          >
            <SegmentedControlItem value="grad" label="📊 졸업요건 · ABEEK · GPA" />
            <SegmentedControlItem
              value="courses"
              label={
                customCourses.length > 0
                  ? `📚 전체 교과목 (${COURSES_25.length}+${customCourses.length}과목)`
                  : `📚 전체 교과목 (${COURSES_25.length}과목)`
              }
            />
            <SegmentedControlItem value="simulator" label="🗓️ 학기별 시간표 시뮬레이터" />
            <SegmentedControlItem value="internship" label="🏢 현장실습 시뮬레이터" />
            <SegmentedControlItem
              value="syllabus"
              label={
                syllabusAnalyses.length > 0
                  ? `📑 강의계획서 · 교수분석 (${syllabusAnalyses.length})`
                  : '📑 강의계획서 · 교수분석'
              }
            />
          </SegmentedControl>
        </div>
        <HStack gap={1.5} wrap="wrap">
          <Button
            label="⚡ 1학년 표준(33학점)"
            size="sm"
            variant="primary"
            onClick={() => {
              const added = applyYear1Preset();
              showNotice(
                added > 0
                  ? `1학년 표준 필수 ${added}과목을 'P (이수)'로 반영했습니다.`
                  : '이미 1학년 표준 필수 13과목(33학점)이 모두 입력되어 있습니다.',
                added > 0 ? 'success' : 'info',
              );
            }}
          />
          <Button
            label="↗ GPA 반영"
            size="sm"
            onClick={() => {
              if (!s.overallGradedCr) {
                showNotice('먼저 교과목 목록에서 성적(A+~D0)을 1과목 이상 입력해 주세요.', 'warning');
                return;
              }
              updateProfile({gpa: s.overallGpa.toFixed(2)});
              showNotice(
                `전체 평점 ${s.overallGpa.toFixed(2)} (백분율 ${calcSejongGpaPct(s.overallGpa)}점)를 프로필에 반영했습니다.`,
                'success',
              );
            }}
          />
        </HStack>
      </HStack>

      {academySubTab === 'grad' && (
        <VStack gap={4}>
          <Card padding={5} elevation="low">
            <VStack gap={4}>
              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                <VStack gap={0.5}>
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Heading level={2}>🎓 졸업기준학점 &amp; 평점 대시보드</Heading>
                    <Badge label="단일전공 · ABEEK 필수" variant="purple" />
                  </HStack>
                  <Text type="supporting" color="secondary" size="sm">
                    학사 졸업기준(교필31·전기15·전필33·전선39·총130)과 ABEEK 6대 요건을 실시간 검증합니다.
                  </Text>
                </VStack>
                <Button
                  label="📚 성적·과목 입력하기 ↗"
                  size="sm"
                  onClick={() => setAcademySubTab('courses')}
                />
              </HStack>

              {/* GPA SVG Arc Gauges + Summary */}
              <div className="os-grid-4">
                <Card padding={3} variant="muted">
                  <GpaArcGaugeSvg
                    label="전체 평점 (이수완료)"
                    value={s.overallGpa}
                    subText={`성적 입력 ${s.overallGradedCr}학점`}
                  />
                </Card>
                <Card padding={3} variant="muted">
                  <GpaArcGaugeSvg
                    label="전공 평점 (전필·전선)"
                    value={s.majorGpa}
                    tone="success"
                    subText={s.majorGradedCr ? `전공 ${s.majorGradedCr}학점 (권장 3.50+)` : '취업 권장 3.50+'}
                  />
                </Card>
                <Card padding={4} variant="muted">
                  <VStack gap={2} vAlign="center" height="100%">
                    <Text type="label" color="secondary" size="sm" weight="bold">
                      총 이수학점 (완료 / 예정포함)
                    </Text>
                    <Heading level={2}>
                      {s.totalEarned} / {ac.total}
                    </Heading>
                    <Text type="supporting" color="secondary" size="sm">
                      수강예정 포함 {s.totalWithPlan}학점
                      {s.freeElecWithPlan > 0 ? ` · 교선/자선 ${s.freeElecEarned}` : ''}
                      {academicMeta.extraCredits > 0 ? ` · 기타 ${academicMeta.extraCredits}` : ''}
                    </Text>
                  </VStack>
                </Card>
                <Card padding={4} variant="muted">
                  <VStack gap={2}>
                    <NumberInput
                      label="기타 학점 (자유선택·일반교양)"
                      min={0}
                      max={60}
                      value={academicMeta.extraCredits}
                      onChange={(val) =>
                        updateAcademicMeta({
                          ...academicMeta,
                          extraCredits: Math.max(0, Math.round(val || 0)),
                        })
                      }
                    />
                    <Text type="supporting" color="secondary" size="sm">
                      교선 개별 추가 시 중복 합산 주의
                    </Text>
                  </VStack>
                </Card>
              </div>

              {/* Goal GPA reverse calc & Retake ROI */}
              <Card padding={4} variant="muted">
                <Collapsible
                  defaultIsOpen={false}
                  trigger={
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <Text type="body" weight="bold" size="sm">
                        🎯 목표 GPA 역산 · 재수강 ROI 시뮬레이터
                      </Text>
                      <Badge label="백분율: GPA×10+55" variant="neutral" />
                    </HStack>
                  }
                >
                  <VStack gap={3} paddingBlockStart={3}>
                    <div className="os-grid-3">
                      <Selector
                        label="산출 기준"
                        size="sm"
                        value={gpaScope}
                        onChange={(v) => v && setGpaScope(v as 'overall' | 'major')}
                        options={[
                          {value: 'overall', label: '전체 평점 기준'},
                          {value: 'major', label: '전공 평점 기준'},
                        ]}
                      />
                      <VStack gap={1}>
                        <NumberInput
                          label="목표 평점 (4.50 만점)"
                          size="sm"
                          min={0.5}
                          max={4.5}
                          step={0.05}
                          value={gpaTarget}
                          onChange={(v) => setGpaTarget(Number(v) || 3.5)}
                        />
                        <div className="os-chip-row">
                          {[3.5, 3.7, 4.0].map((t) => (
                            <Button
                              key={t}
                              label={t.toFixed(2)}
                              size="sm"
                              onClick={() => setGpaTarget(t)}
                            />
                          ))}
                        </div>
                      </VStack>
                      <VStack gap={1}>
                        <NumberInput
                          label="추가 평점 산입 학점"
                          size="sm"
                          min={1}
                          max={150}
                          value={gpaAddCr}
                          onChange={(v) => setGpaAddCr(Math.max(1, Math.round(v || 18)))}
                        />
                        <div className="os-chip-row">
                          <Button label="1학기(18)" size="sm" onClick={() => setGpaAddCr(18)} />
                          {s.plannedCr > 0 && (
                            <Button
                              label={`예정(${s.plannedCr})`}
                              size="sm"
                              onClick={() => setGpaAddCr(s.plannedCr)}
                            />
                          )}
                          <Button
                            label={`잔여(${remGradCr})`}
                            size="sm"
                            onClick={() => setGpaAddCr(remGradCr)}
                          />
                        </div>
                      </VStack>
                    </div>

                    <Banner
                      status={
                        needAvg > 4.5
                          ? 'error'
                          : needAvg <= 0 || needAvg <= 3.7
                            ? 'success'
                            : needAvg >= 4.25
                              ? 'warning'
                              : 'info'
                      }
                      title={
                        needAvg > 4.5
                          ? `목표 ${gpaTarget.toFixed(2)} 달성 불가 (전부 A+ 시 최대 ${maxGpa.toFixed(2)})`
                          : needAvg <= 0
                            ? `목표 이미 초과 달성 (${curGpa.toFixed(2)} ≥ ${gpaTarget.toFixed(2)})`
                            : `필요 평균 평점: ${needAvg.toFixed(2)} / 4.50 (목표 백분율 ${calcSejongGpaPct(gpaTarget)}점)`
                      }
                    >
                      <Text type="supporting" size="sm">
                        현재 {gpaScope === 'major' ? '전공' : '전체'} {curGpa.toFixed(2)}({curCr}학점) + {gpaAddCr}학점 · 전부 A0 시{' '}
                        <strong>{allA0.toFixed(2)}</strong> · 전부 B+ 시 <strong>{allBp.toFixed(2)}</strong>
                      </Text>
                    </Banner>

                    {/* Retake ROI */}
                    {retakeRanked.length === 0 ? (
                      <Text type="supporting" color="secondary" size="sm">
                        🔁 재수강 ROI (학사내규 제10조): 현재 C+ 이하(C+~F) 재수강 대상 과목이 없습니다. (취득 상한 A0 · 학기당 최대 {RETAKE_RULES_SEJONG.maxPerSemester}과목)
                      </Text>
                    ) : (
                      <VStack gap={2}>
                        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                          <Text type="label" weight="bold" size="sm">
                            🔁 재수강 ROI 시뮬레이터 (대상 {retakeRanked.length}과목 · C+ 이하 · 상한 A0)
                          </Text>
                          <HStack gap={1.5} vAlign="center">
                            <Selector
                              label="재수강 예상 취득"
                              isLabelHidden
                              size="sm"
                              width={145}
                              value={String(retakeTargetPt)}
                              onChange={(v) => v && setRetakeTargetPt(Number(v))}
                              options={[
                                {value: '4', label: '예상: A0 (4.0·상한)'},
                                {value: '3.5', label: '예상: B+ (3.5)'},
                                {value: '3', label: '예상: B0 (3.0)'},
                              ]}
                            />
                            {retakeSelectedIds.length > 0 && (
                              <Button
                                label="선택 해제"
                                size="sm"
                                onClick={() => setRetakeSelectedIds([])}
                              />
                            )}
                          </HStack>
                        </HStack>

                        <div className="os-table-scroll">
                          <table className="os-raw-table">
                            <thead>
                              <tr>
                                <th style={{textAlign: 'center', width: '56px'}}>선택</th>
                                <th>과목</th>
                                <th style={{textAlign: 'center'}}>현재</th>
                                <th style={{textAlign: 'center'}}>전체 ΔGPA</th>
                                <th style={{textAlign: 'center'}}>전공 ΔGPA</th>
                                <th style={{textAlign: 'center'}}>신규A+ 대비</th>
                              </tr>
                            </thead>
                            <tbody>
                              {retakeRanked.map((c) => {
                                const checked = retakeSelectedIds.includes(c.id);
                                return (
                                  <tr key={c.id}>
                                    <td style={{textAlign: 'center'}}>
                                      <CheckboxInput
                                        size="sm"
                                        label={`${c.name} 선택`}
                                        isLabelHidden
                                        value={checked}
                                        onChange={(chk) =>
                                          setRetakeSelectedIds((prev) =>
                                            chk ? [...prev, c.id] : prev.filter((id) => id !== c.id),
                                          )
                                        }
                                      />
                                    </td>
                                    <td>
                                      <strong>{c.name}</strong> ({c.credits}학점 ·{' '}
                                      {c.openTerm === 'both' ? '1·2학기' : `${c.openTerm}학기`})
                                    </td>
                                    <td style={{textAlign: 'center'}}>
                                      <Badge
                                        label={c.grade}
                                        variant={c.grade === 'F' ? 'error' : 'warning'}
                                      />
                                    </td>
                                    <td style={{textAlign: 'center', fontWeight: 700}}>
                                      +{c.deltaOverall.toFixed(3)}
                                    </td>
                                    <td style={{textAlign: 'center'}}>
                                      {c.deltaMajor > 0 ? `+${c.deltaMajor.toFixed(3)}` : '-'}
                                    </td>
                                    <td style={{textAlign: 'center'}}>
                                      <Badge
                                        label={c.ratio !== null ? `${c.ratio.toFixed(2)}배` : '매우 유리'}
                                        variant={
                                          c.ratio === null || c.ratio >= 1.15 ? 'success' : 'neutral'
                                        }
                                      />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {retakePicked.length > 0 && (
                          <Banner
                            status={
                              nonFPickedCount > RETAKE_RULES_SEJONG.maxPerSemester
                                ? 'error'
                                : 'success'
                            }
                            title={`선택 ${retakePicked.length}과목(${retakeSumCr}학점) 재수강 시: 전체 ${s.overallGpa.toFixed(2)} → ${retakeNewOverall.toFixed(2)} (+${(retakeNewOverall - s.overallGpa).toFixed(2)})`}
                          >
                            <Text type="supporting" size="sm">
                              동학점 신규 A+ 시 {freshAplusOverall.toFixed(2)} · 졸업학점 추가: +{addedGradCr}학점
                              {nonFPickedCount > RETAKE_RULES_SEJONG.maxPerSemester
                                ? ` · 🚨 학기당 한도(F 제외 최대 ${RETAKE_RULES_SEJONG.maxPerSemester}과목) 초과!`
                                : ''}
                            </Text>
                          </Banner>
                        )}
                      </VStack>
                    )}
                  </VStack>
                </Collapsible>
              </Card>

              {/* School Academic 6 Gauges (SVG) */}
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" wrap="wrap">
                  <Heading level={3}>① 학교 학사 졸업기준 (단일전공)</Heading>
                  <Text type="supporting" color="secondary" size="sm">
                    {s.majorReqOverflowEarned > 0
                      ? `전필 초과 ${s.majorReqOverflowEarned}학점 → 전선 자동 이월됨`
                      : '전필 33학점 초과분은 전공선택으로 자동 이월'}
                  </Text>
                </HStack>
                <div className="os-grid-3x2">
                  {[
                    {title: '전공기초', cur: s.majorBasicEarned, plan: s.majorBasicWithPlan, target: ac.majorBasic, unit: '학점', subNote: '확통·C·고C·선대·공수1'},
                    {title: '전공필수', cur: s.majorReqEarned, plan: s.majorReqWithPlan, target: ac.majorReq, unit: '학점', subNote: s.majorReqOverflowEarned > 0 ? `초과 ${s.majorReqOverflowEarned}학점 전선이월` : '16과목 풀 중 33학점'},
                    {title: '전공선택', cur: s.majorElecEarned, plan: s.majorElecWithPlan, target: ac.majorElec, unit: '학점', subNote: '전필 초과분 자동 합산'},
                    {title: '교양필수', cur: s.libEarned, plan: s.libWithPlan, target: ac.libTotal, unit: '학점', subNote: `공통${s.commonEarned}/13 · 균형${s.balanceEarned}/9 · 학기${s.basicLibEarned}/9`},
                    {title: '졸업인증', cur: Math.min(s.certPassedCount, ac.certMinCount), plan: Math.min(s.certPassedCount, ac.certMinCount), target: ac.certMinCount, unit: '개', subNote: '영어·고전독서·SW코딩 중 2개'},
                    {title: '총 졸업학점', cur: s.totalEarned, plan: s.totalWithPlan, target: ac.total, unit: '학점', subNote: `잔여 ${Math.max(0, ac.total - s.totalEarned)}학점`},
                  ].map((g) => (
                    <Card key={g.title} padding={3} variant="muted">
                      <CreditGaugeSvg
                        title={g.title}
                        current={g.cur}
                        planned={g.plan}
                        target={g.target}
                        unit={g.unit}
                        subNote={g.subNote}
                      />
                    </Card>
                  ))}
                </div>
              </VStack>

              {/* ABEEK 6 Gauges (SVG) */}
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" wrap="wrap">
                  <Heading level={3}>② 공학인증(ABEEK) 필수 기준</Heading>
                  <Badge
                    label={`${abDefs.filter((d) => d.cur >= d.target).length}/6 항목 충족`}
                    variant={abDefs.every((d) => d.cur >= d.target) ? 'success' : 'purple'}
                  />
                </HStack>
                <div className="os-grid-3x2">
                  {abDefs.map((g) => (
                    <Card key={g.label} padding={3} variant="muted">
                      <CreditGaugeSvg
                        title={g.label}
                        current={g.cur}
                        planned={g.plan}
                        target={g.target}
                        unit={g.unit}
                        subNote={g.note}
                      />
                    </Card>
                  ))}
                </div>
              </VStack>

              {/* Balance Areas × ABEEK 6택2 */}
              <Card padding={4} variant="muted">
                <VStack gap={2}>
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                    <Text type="label" weight="bold" size="sm">
                      🎯 균형교양 4영역 중 3영역(9학점) × ABEEK 지정 6택2 체크
                    </Text>
                    <Badge
                      label={`영역 ${Math.min(s.balanceAreasEarnedCount, 3)}/3 · ABEEK 지정 ${s.abeekGeSelActiveCount}/2과목`}
                      variant={
                        s.balanceAreasEarnedCount >= 3 && s.abeekGeSelEarnedCount >= 2
                          ? 'success'
                          : 'warning'
                      }
                    />
                  </HStack>
                  <div className="os-grid-4">
                    {(
                      [
                        ['history', '① 역사와 사상 (4)', 'ABEEK 지정: 세계사 · 동서양'],
                        ['economy', '② 경제와 사회 (5)', 'ABEEK 지정: 경영학(추천) · 경제학'],
                        ['culture', '③ 문화와 예술 (4)', 'ABEEK 지정: 컴겜 · 융합예술의이해'],
                        ['fusion', '④ 융합과 창의 (9)', '2026-1 신설 · ABEEK 불인정'],
                      ] as const
                    ).map(([key, title, optText]) => {
                      const info = s.balanceAreas[key];
                      const tot = info.earned.length + info.planned.length;
                      return (
                        <Card
                          key={key}
                          padding={3}
                          variant={tot >= 2 ? 'orange' : info.earned.length ? 'teal' : 'default'}
                        >
                          <VStack gap={1}>
                            <Text type="label" weight="bold" size="sm">
                              {title}
                            </Text>
                            <Text type="supporting" color="secondary" size="sm">
                              {tot > 0
                                ? `선택: ${[...info.earned, ...info.planned].join(', ')}`
                                : optText}
                            </Text>
                          </VStack>
                        </Card>
                      );
                    })}
                  </div>
                </VStack>
              </Card>

              {/* Alerts */}
              {s.dangerAlerts.length > 0 && (
                <Banner
                  status="error"
                  title={`선후수 · 설계 · ABEEK 위반 경고 (${s.dangerAlerts.length}건)`}
                >
                  <VStack gap={0.5}>
                    {s.dangerAlerts.map((a, i) => (
                      <Text key={i} type="supporting" size="sm">
                        • {a}
                      </Text>
                    ))}
                  </VStack>
                </Banner>
              )}
              {s.warnAlerts.length > 0 && (
                <Banner status="warning" title={`이수 요건 점검 필요 (${s.warnAlerts.length}건)`}>
                  <VStack gap={0.5}>
                    {s.warnAlerts.map((a, i) => (
                      <Text key={i} type="supporting" size="sm">
                        • {a}
                      </Text>
                    ))}
                  </VStack>
                </Banner>
              )}
              {!s.dangerAlerts.length && s.takenCourses.length + s.plannedCourses.length > 0 && (
                <Banner
                  status="success"
                  title="선후수 · 설계순서 · ABEEK 6택2 검증 정상"
                >
                  <Text type="supporting" size="sm">
                    지정교양 {s.abeekGeSelActiveCount}/2 · 요소설계 {s.elemActiveCount}/2 · 설계 {s.designWithPlan}/9 · 실험 {s.labWithPlan}
                  </Text>
                </Banner>
              )}
              {s.tipAlerts.length > 0 && (
                <Banner status="info" title="25학번 맞춤 전략 가이드">
                  <VStack gap={0.5}>
                    {s.tipAlerts.map((a, i) => (
                      <Text key={i} type="supporting" size="sm">
                        • {a}
                      </Text>
                    ))}
                  </VStack>
                </Banner>
              )}

              {/* Graduation Certifications */}
              <Card padding={4} variant="muted">
                <VStack gap={3}>
                  <HStack hAlign="between" vAlign="center" wrap="wrap">
                    <Heading level={4}>
                      📜 졸업인증제 (영어 · 고전독서 · SW코딩 중 2개 이상 통과)
                    </Heading>
                    <Badge
                      label={
                        s.certPassedCount >= 2
                          ? `${s.certPassedCount}/3 충족 완료`
                          : `${s.certPassedCount}/2 통과 필요`
                      }
                      variant={s.certPassedCount >= 2 ? 'success' : 'warning'}
                    />
                  </HStack>
                  <div className="os-grid-2">
                    <Card padding={3}>
                      <VStack gap={2}>
                        <HStack hAlign="between" vAlign="center">
                          <Text type="label" weight="bold" size="sm">
                            📚 ① 고전독서인증 ({s.classicTotal}/10권)
                          </Text>
                          <Badge
                            label={s.classicPassed ? '충족' : '미충족'}
                            variant={s.classicPassed ? 'success' : 'neutral'}
                          />
                        </HStack>
                        <div className="os-grid-4">
                          {(
                            [
                              ['west', '서양(4)'],
                              ['east', '동양(2)'],
                              ['lit', '문학(2)'],
                              ['sci', '과학(2)'],
                            ] as const
                          ).map(([key, lbl]) => (
                            <NumberInput
                              key={key}
                              label={lbl}
                              size="sm"
                              min={0}
                              max={10}
                              value={academicMeta.classic[key]}
                              onChange={(val) =>
                                updateAcademicMeta({
                                  ...academicMeta,
                                  classic: {
                                    ...academicMeta.classic,
                                    [key]: Math.max(0, Math.round(val || 0)),
                                  },
                                })
                              }
                            />
                          ))}
                        </div>
                      </VStack>
                    </Card>
                    <Card padding={3}>
                      <VStack gap={2}>
                        <Text type="label" weight="bold" size="sm">
                          🌐 ② 영어 · ③ SW코딩
                        </Text>
                        <CheckboxInput
                          label="영어졸업인증 통과"
                          value={academicMeta.certEng}
                          onChange={(checked) =>
                            updateAcademicMeta({...academicMeta, certEng: checked})
                          }
                        />
                        <CheckboxInput
                          label="SW코딩 졸업인증 통과"
                          value={academicMeta.certSw}
                          onChange={(checked) =>
                            updateAcademicMeta({...academicMeta, certSw: checked})
                          }
                        />
                        <Text type="supporting" color="secondary" size="sm">
                          ※ 영어졸업인증은 1회 제출 시 영구 인정 (공채용 어학은 2028 하반기 갱신 권장)
                        </Text>
                      </VStack>
                    </Card>
                  </div>
                </VStack>
              </Card>
            </VStack>
          </Card>
        </VStack>
      )}

      {academySubTab === 'courses' && (
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}>
                <Heading level={2}>
                  📚 전체 교과목 관리 ({COURSES_25.length}과목
                  {customCourses.length > 0 ? ` + 사용자 ${customCourses.length}과목` : ''} · 수학부담 · 현장 브리지)
                </Heading>
                <Text type="supporting" color="secondary" size="sm">
                  성적·수강예정 선택 시 졸업학점과 시뮬레이터에 즉시 반영됩니다.
                </Text>
              </VStack>
              <Badge
                label={`이수완료 ${s.takenCourses.length} · 수강예정 ${s.plannedCourses.length}`}
                variant="success"
              />
            </HStack>

            <Card padding={2} variant="muted">
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Badge label={`총학점 ${s.totalEarned}/${ac.total} (예정 ${s.totalWithPlan})`} variant="purple" />
                <Badge label={`전필 ${s.majorReqEarned}/${ac.majorReq}`} variant={s.majorReqEarned >= ac.majorReq ? 'success' : 'neutral'} />
                <Badge label={`전선 ${s.majorElecEarned}/${ac.majorElec}`} variant={s.majorElecEarned >= ac.majorElec ? 'success' : 'neutral'} />
                <Badge
                  label={s.dangerAlerts.length ? `🚨 경고 ${s.dangerAlerts.length}건` : '선후수 정상'}
                  variant={s.dangerAlerts.length ? 'error' : 'success'}
                />
                <Button label="📊 졸업요건 자세히 ↗" size="sm" onClick={() => setAcademySubTab('grad')} />
              </HStack>
            </Card>

            <HStack gap={3} vAlign="center" wrap="wrap">
              <div style={{flex: 1, minWidth: '220px'}}>
                <TextInput
                  label="교과목 검색"
                  isLabelHidden
                  startIcon="search"
                  hasClear
                  value={courseSearch}
                  onChange={setCourseSearch}
                  placeholder="🔍 과목명 · 학수번호 · 직무트랙 검색 (예: 전기회로, 011312, 광학, 설계...)"
                />
              </div>
              <CheckboxInput
                label="1학년 이수완료 접기"
                size="sm"
                value={collapseY1}
                onChange={setCollapseY1}
              />
            </HStack>

            <div className="os-chip-row">
              {COURSE_FILTERS.map((f) => (
                <Button
                  key={f.id}
                  label={f.label}
                  size="sm"
                  variant={courseFilter === f.id ? 'primary' : 'secondary'}
                  onClick={() => startTransition(() => setCourseFilter(f.id))}
                />
              ))}
            </div>

            <Card padding={3} variant="muted">
              <Collapsible
                defaultIsOpen={false}
                trigger={
                  <Text type="label" weight="bold" size="sm">
                    ➕ 커스텀 과목 직접 추가 (교양선택 · 현장실습 등)
                  </Text>
                }
              >
                <VStack gap={2} paddingBlockStart={2}>
                  <div className="os-grid-4">
                    <Selector
                      label="학기"
                      size="sm"
                      value={ccSem}
                      onChange={(v) => v && setCcSem(v)}
                      options={ALL_SEMESTERS.map((sem) => ({value: sem, label: sem}))}
                    />
                    <Selector
                      label="이수구분"
                      size="sm"
                      value={ccType}
                      onChange={(v) => v && setCcType(v as AcademicCourseType)}
                      options={[
                        {value: 'freeElec', label: '교선/자선 (총학점·GPA만)'},
                        {value: 'majorElec', label: '전공선택'},
                        {value: 'majorReq', label: '전공필수'},
                        {value: 'balance', label: '균형교양'},
                        {value: 'common', label: '공통필수'},
                        {value: 'basicLib', label: '학문기초(MSC)'},
                        {value: 'majorBasic', label: '전공기초(MSC)'},
                      ]}
                    />
                    <TextInput
                      label="과목명"
                      size="sm"
                      value={ccName}
                      onChange={setCcName}
                      placeholder="예: 현장실습IPP, 특강"
                    />
                    <NumberInput
                      label="학점"
                      size="sm"
                      min={1}
                      max={15}
                      value={ccCredits}
                      onChange={(v) => setCcCredits(Math.max(1, Math.min(15, Math.round(v || 3))))}
                    />
                  </div>
                  <HStack hAlign="end">
                    <Button
                      label="+ 과목 추가"
                      size="sm"
                      variant="primary"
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
                        showNotice('커스텀 과목을 추가했습니다.', 'success');
                      }}
                    />
                  </HStack>
                </VStack>
              </Collapsible>
            </Card>

            {filteredCourses.length === 0 ? (
              <Text type="supporting" color="secondary" size="sm">
                해당 검색·필터 조건의 과목이 없습니다.
              </Text>
            ) : (
              (() => {
                // Progressive expansion (30-item chunks) keeps DOM lean for 98+ courses
                const orderedCourses = ALL_SEMESTERS.flatMap((sem) =>
                  filteredCourses.filter((c) => getEffectiveSem(c, simConfig) === sem),
                );
                const visibleSlice = highlightedEntity?.entityType === 'course'
                  ? orderedCourses
                  : orderedCourses.slice(0, courseVisibleCount);
                const visibleSet = new Set(visibleSlice.map((c) => c.id));
                const remainingCourses = Math.max(0, orderedCourses.length - visibleSlice.length);

                return (
                  <VStack gap={4}>
                    {ALL_SEMESTERS.map((sem) => {
                      const items = filteredCourses.filter(
                        (c) => getEffectiveSem(c, simConfig) === sem && visibleSet.has(c.id),
                      );
                      if (!items.length) return null;
                      const semE = items
                        .filter((c) => isGradeEarned(grades[c.id]))
                        .reduce((acc, c) => acc + c.credits, 0);
                      const semP = items
                        .filter((c) => grades[c.id] === 'PLAN')
                        .reduce((acc, c) => acc + c.credits, 0);
                      const isY1 = sem === '1학년 1학기' || sem === '1학년 2학기';

                      const bodyContent =
                        sem === '2~4학년 균형·전문교양' ? (
                          <VStack gap={3}>
                            {(['history', 'economy', 'culture', 'fusion'] as BalanceArea[]).map(
                              (area) => {
                                const grp = items.filter((c) => c.balanceArea === area);
                                if (!grp.length) return null;
                                return (
                                  <VStack key={area} gap={2}>
                                    <Text type="label" weight="bold" size="sm">
                                      {BALANCE_AREA_LABELS[area]} ({grp.length}과목)
                                    </Text>
                                    <div className="os-grid-courses">{grp.map(renderCourseCard)}</div>
                                  </VStack>
                                );
                              },
                            )}
                          </VStack>
                        ) : (
                          <div className="os-grid-courses">{items.map(renderCourseCard)}</div>
                        );

                      if (isY1 && collapseY1 && !courseSearch.trim() && semE > 0 && courseFilter !== 'pending') {
                        return (
                          <Card key={sem} padding={3} variant="muted">
                            <Collapsible
                              defaultIsOpen={false}
                              trigger={
                                <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                                  <Text type="label" weight="bold" size="base">
                                    {sem} ({items.length}과목)
                                  </Text>
                                  <Badge label={`이수 ${semE}학점 · 예정 ${semP}학점`} variant="success" />
                                </HStack>
                              }
                            >
                              <div style={{paddingTop: '12px'}}>{bodyContent}</div>
                            </Collapsible>
                          </Card>
                        );
                      }

                      return (
                        <VStack key={sem} gap={2}>
                          <HStack hAlign="between" vAlign="center" wrap="wrap">
                            <Heading level={3}>{sem}</Heading>
                            <Badge label={`이수 ${semE}학점 · 예정 ${semP}학점`} variant="neutral" />
                          </HStack>
                          {bodyContent}
                        </VStack>
                      );
                    })}

                    {remainingCourses > 0 && (
                      <HStack hAlign="center" gap={2} paddingBlockStart={2} className="os-no-print">
                        <Button
                          label={`+ ${Math.min(COURSE_PAGE_SIZE, remainingCourses)}과목 더 보기 (남은 ${remainingCourses}과목)`}
                          variant="secondary"
                          onClick={() => setCourseVisibleCount((n) => n + COURSE_PAGE_SIZE)}
                        />
                        <Button
                          label={`전체 ${orderedCourses.length}과목 펼치기`}
                          variant="ghost"
                          onClick={() => setCourseVisibleCount(orderedCourses.length)}
                        />
                      </HStack>
                    )}
                  </VStack>
                );
              })()
            )}
          </VStack>
        </Card>
      )}

      {academySubTab === 'simulator' && (
        <Card padding={5} elevation="low">
          <VStack gap={4}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <VStack gap={0.5}>
                <Heading level={2}>🗓️ 2~4학년 학기별 이수계획 시뮬레이터</Heading>
                <Text type="supporting" color="secondary" size="sm">
                  학점 상한 · 선후수 · 개설학기 · 수학부담 · ABEEK 설계 임계경로를 자동 검증합니다.
                </Text>
              </VStack>
              <HStack gap={2} vAlign="center" wrap="wrap" className="os-sim-hide-print">
                <Selector
                  label="학기당 상한"
                  isLabelHidden
                  size="sm"
                  width={110}
                  value={String(simConfig.maxCredits)}
                  onChange={(v) =>
                    v && updateSimConfig({...simConfig, maxCredits: Number(v) || 18})
                  }
                  options={[15, 18, 19, 21].map((n) => ({
                    value: String(n),
                    label: `상한 ${n}학점`,
                  }))}
                />
                <Button
                  label="🚀 비코딩 HW 최적 배치"
                  size="sm"
                  variant="primary"
                  onClick={applyHw11Preset}
                />
                <Button
                  label="🏢 현장실습 시뮬레이터"
                  size="sm"
                  onClick={() => setAcademySubTab('internship')}
                />
                <Button label="🧹 예정 초기화" size="sm" onClick={resetPlannedOnly} />
                <Button label="🖨️ 인쇄" size="sm" onClick={triggerPrintSimulator} />
              </HStack>
            </HStack>

            <div className="os-chip-row">
              <Badge label={`총 예정포함 ${s.totalWithPlan}/130학점`} variant="purple" />
              <Badge label={`전필 ${s.majorReqWithPlan}/33`} variant={s.majorReqWithPlan >= 33 ? 'success' : 'neutral'} />
              <Badge label={`전선 ${s.majorElecWithPlan}/39`} variant={s.majorElecWithPlan >= 39 ? 'success' : 'neutral'} />
              <Badge label={`ABEEK 설계 ${s.designWithPlan}/9`} variant={s.designWithPlan >= 9 ? 'success' : 'warning'} />
              <Badge label={`ABEEK MSC ${s.abeekMscWithPlan}/27`} variant={s.abeekMscWithPlan >= 27 ? 'success' : 'warning'} />
              <Badge label={`HW11 ${s.hw11ActiveCount}/11`} variant="info" />
            </div>

            {s.dangerAlerts.length > 0 && (
              <Banner status="error" title={`위반 경고 ${s.dangerAlerts.length}건`}>
                <VStack gap={0.5}>
                  {s.dangerAlerts.map((a, i) => (
                    <Text key={i} type="supporting" size="sm">
                      • {a}
                    </Text>
                  ))}
                </VStack>
              </Banner>
            )}

            {/* Critical Path Flow Chains */}
            <Card padding={3} variant="muted">
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" wrap="wrap">
                  <Text type="label" weight="bold" size="sm">
                    🔗 공필/균필 · 선후수 · ABEEK 설계 체인
                  </Text>
                  <Text type="supporting" color="secondary" size="sm">
                    민트: 완료 · 보라: 예정 · 로즈: 위반
                  </Text>
                </HStack>
                <div className="os-chip-row">
                  <Text type="supporting" size="sm" weight="bold">설계:</Text>
                  {renderFlowBadge('m-22-d1')}
                  <Text type="supporting" size="sm">→</Text>
                  {renderFlowBadge('m-32-d2')}
                  {renderFlowBadge('m-41-d2ec')}
                  <Text type="supporting" size="sm">→</Text>
                  {renderFlowBadge('m-41-capA')}
                  {renderFlowBadge('m-42-capB')}
                </div>
                <div className="os-chip-row">
                  <Text type="supporting" size="sm" weight="bold">기초·전공:</Text>
                  {renderFlowBadge('msc-calc1')}
                  <Text type="supporting" size="sm">→</Text>
                  {renderFlowBadge('m-22-pe')}
                  <Text type="supporting" size="sm">|</Text>
                  {renderFlowBadge('m-31-ec1')}
                  <Text type="supporting" size="sm">→</Text>
                  {renderFlowBadge('m-32-ec2')}
                  <Text type="supporting" size="sm">|</Text>
                  {renderFlowBadge('m-22-sig')}
                  <Text type="supporting" size="sm">→</Text>
                  {renderFlowBadge('m-31-comm')}
                </div>
              </VStack>
            </Card>

            {/* Triple Value Top 10 Ranker */}
            <Card padding={3} variant="muted" className="os-sim-hide-print">
              <Collapsible
                defaultIsOpen={false}
                trigger={
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="label" weight="bold" size="sm">
                      🏆 다음 학기 수강신청 우선순위 TOP 10 랭커
                    </Text>
                    <Badge label={rankerSem} variant="purple" />
                  </HStack>
                }
              >
                <VStack gap={3} paddingBlockStart={3}>
                  <HStack gap={3} vAlign="center" wrap="wrap">
                    <Selector
                      label="추천 기준 학기"
                      size="sm"
                      width={150}
                      value={rankerSem}
                      onChange={(v) => v && setRankerSem(v)}
                      options={RANKER_SEMESTERS.map((sm) => ({value: sm, label: sm}))}
                    />
                    <CheckboxInput
                      label="해당 학기 공식 개설과목만"
                      size="sm"
                      value={onlyOpenTerm}
                      onChange={setOnlyOpenTerm}
                    />
                  </HStack>
                  <VStack gap={2}>
                    {rankerItems.map((it, idx) => (
                      <Card key={it.course.id} padding={2}>
                        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                          <VStack gap={0.5}>
                            <HStack gap={1.5} vAlign="center" wrap="wrap">
                              <Badge label={`#${idx + 1} · ${it.totalScore}점`} variant="purple" />
                              <Text type="body" weight="bold" size="sm">
                                {it.shortName} ({it.course.credits})
                              </Text>
                              {it.mathLoad === 'low' && <Badge label="수학↓" variant="success" />}
                              {it.missingPrereqs.length > 0 && (
                                <Badge label={`선수필요: ${it.missingPrereqs[0]}`} variant="error" />
                              )}
                            </HStack>
                            <Text type="supporting" color="secondary" size="sm">
                              {it.reasons.join(' · ')}
                              {it.matchedLabs.length ? ` · 연구실(${it.matchedLabs.join(',')})` : ''}
                            </Text>
                          </VStack>
                          <Button
                            label={`+ ${rankerSem}`}
                            size="sm"
                            variant="primary"
                            onClick={() => quickPlanToSem(it.course.id, rankerSem)}
                          />
                        </HStack>
                      </Card>
                    ))}
                  </VStack>
                </VStack>
              </Collapsible>
            </Card>

            {/* 7-Semester Board */}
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
                  <Card key={sem} padding={3} variant={overCap ? 'red' : 'muted'}>
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center" gap={1.5}>
                        <Text type="label" weight="bold" size="base">
                          {sem}
                        </Text>
                        <HStack gap={1}>
                          {highMathCnt >= 2 && (
                            <Badge label={`📐 수식 ${highMathCnt}`} variant="warning" />
                          )}
                          <Badge
                            label={`${sumCr}/${sem === '계절학기' ? '계절' : simConfig.maxCredits}학점`}
                            variant={overCap ? 'error' : 'neutral'}
                          />
                        </HStack>
                      </HStack>

                      {placed.length === 0 ? (
                        <Text type="supporting" color="secondary" size="sm">
                          배치된 과목 없음
                        </Text>
                      ) : (
                        <VStack gap={1.5}>
                          {placed.map((c) => {
                            const g = grades[c.id] || '';
                            const earned = isGradeEarned(g);
                            const broken = s.brokenCourseIds.has(c.id);
                            const termBad = s.termMismatchIds.has(c.id);
                            const topPick = topSyllabusByCourseId.get(c.id);
                            const topProg = topPick
                              ? getChecklistProgress(topPick.aiInsights.preStudyChecklist)
                              : null;
                            const isCourseHighlighted = highlightedEntity?.entityId === c.id;
                            return (
                              <div
                                key={c.id}
                                data-entity-id={c.id}
                                className={isCourseHighlighted ? 'os-focus-highlight' : undefined}
                              >
                                <Card padding={2}>
                                <VStack gap={1}>
                                  <HStack hAlign="between" vAlign="center" gap={1}>
                                    <Text type="body" size="sm" weight="bold">
                                      {c.name.split(' [')[0].split(' (')[0]} ({c.credits})
                                    </Text>
                                    <Badge
                                      label={earned ? g : '예정'}
                                      variant={broken ? 'error' : earned ? 'success' : 'purple'}
                                    />
                                  </HStack>
                                  {topPick && topProg && (
                                    <button
                                      type="button"
                                      className="os-syllabus-sim-pill"
                                      onClick={() =>
                                        navigateTo('academy', 'syllabus', {
                                          syllabusCourseKey: getCourseGroupKey(topPick),
                                          syllabusEntryId: topPick.id,
                                        })
                                      }
                                      title="해당 과목의 강의계획서 · 교수분석으로 이동"
                                    >
                                      📌 {topPick.professorName} · 선행 {topProg.done}/{topProg.total}
                                    </button>
                                  )}
                                  {termBad && (
                                    <Badge
                                      label={`개설 ${getCourseOpenTerm(c)}학기 주의`}
                                      variant="error"
                                    />
                                  )}
                                  {!earned && (
                                    <HStack gap={1} className="os-sim-hide-print">
                                      <Selector
                                        label={`${c.name} 학기 이동`}
                                        isLabelHidden
                                        size="sm"
                                        width="100%"
                                        value={sem}
                                        onChange={(nextSem) =>
                                          nextSem && moveCourseSem(c.id, nextSem)
                                        }
                                        options={SIM_SEMESTERS.map((opt) => ({
                                          value: opt,
                                          label: opt,
                                        }))}
                                      />
                                      <Button
                                        label="✕"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => removePlannedCourse(c.id)}
                                      />
                                    </HStack>
                                  )}
                                </VStack>
                                </Card>
                              </div>
                            );
                          })}
                        </VStack>
                      )}

                      <HStack gap={1} className="os-sim-hide-print">
                        <div style={{flex: 1, minWidth: 0}}>
                          <Selector
                            label={`${sem} 과목 추가`}
                            isLabelHidden
                            size="sm"
                            hasSearch
                            hasClear
                            placeholder="+ 미배치 과목 선택"
                            value={selVal || null}
                            onChange={(v) =>
                              setSimAddSelections((prev) => ({...prev, [sem]: v || ''}))
                            }
                            options={unassignedCourses.map((c) => ({
                              value: c.id,
                              label: `${c.name.split(' [')[0]} (${c.credits})`,
                            }))}
                          />
                        </div>
                        <Button
                          label="추가"
                          size="sm"
                          variant="primary"
                          isDisabled={!selVal}
                          onClick={() => {
                            if (!selVal) return;
                            quickPlanToSem(selVal, sem);
                            setSimAddSelections((prev) => ({...prev, [sem]: ''}));
                          }}
                        />
                      </HStack>
                    </VStack>
                  </Card>
                );
              })}
            </div>
          </VStack>
        </Card>
      )}

      {academySubTab === 'internship' && <InternshipSimulatorPanel />}

      {academySubTab === 'syllabus' && (
        <Suspense
          fallback={
            <Card padding={6}>
              <VStack align="center" justify="center" gap={2} padding={4}>
                <Spinner size="md" label="강의계획서 분석기를 불러오는 중..." aria-label="강의계획서 탭 로딩 중" />
              </VStack>
            </Card>
          }
        >
          <SyllabusAnalyzerPanel />
        </Suspense>
      )}
    </VStack>
  );
}
