import {useEffect, useMemo, useState} from 'react';
import {ReadinessRadarChart} from '../../components/charts/ReadinessRadarChart';
import {Icon, type IconName} from '../../components/ui/Icon';
import {
  EmptyState,
  PopoverMenu,
  SegmentedControl,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
import {
  calcSejongGpaPct,
  computeLanguageTtlInfo,
  formatYmd,
  lintEngineeringText,
  safeUrl,
  stripUiEmojis,
} from '../../core/utils';
import {JOBS, ROADMAP_ITEMS, VALUE_CHAIN_COMPANIES} from '../../data/careers';
import {GRAD_RULES_ABEEK_25, GRAD_RULES_ACADEMIC_25} from '../../data/curriculum_25';
import {
  CALENDAR_OFFICIAL_EVENTS,
  OFFICIAL_2027_QUICK_DDAYS,
  TAB_LABEL_MAP,
} from '../../data/schedule_official';
import {
  useAcademicState,
  useDiagnosedJobs,
  useFeedActions,
  useFeedState,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {BuildupStage} from '../../types/domain';
import {BUILDUP_STAGE_META, getStageMeta} from '../../utils/techTreeEngine';
import {TechTreeBoard} from './TechTreeBoard';

type HomeMainView = 'tasks' | 'schedule' | 'portfolio';

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function HomeTab() {
  const {osSubTab} = useUiState();
  const {
    setOsSubTab,
    setIsProfileOpen,
    setIsCalendarOpen,
    setActiveTab,
    setStarEditState,
    navigateTo,
    showNotice,
  } = useUiActions();
  const {academicStats: s} = useAcademicState();
  const {profile, ddays, checklist, customRoadmap, labBookmarks, appTracker} = useFeedState();
  const {
    addDdayEntry,
    deleteDday,
    syncOfficialDdays,
    toggleChecklist,
    addCustomRoadmap,
    deleteCustomRoadmap,
  } = useFeedActions();
  const {archive, starVault, competencyAxes} = usePortfolioState();
  const {addArchiveItem, deleteArchiveItem} = usePortfolioActions();
  const diagnosedJobs = useDiagnosedJobs();

  const votedCnt = Object.keys(profile.exploreVotes).length;
  const likedCnt = Object.values(profile.exploreVotes).filter((v) => v === 'like').length;
  const trackedCnt = Object.values(appTracker).filter((e) => e && e.status).length;

  const hasUserData =
    s.takenCourses.length > 0 ||
    s.plannedCourses.length > 0 ||
    archive.length > 0 ||
    starVault.length > 0 ||
    votedCnt > 0 ||
    trackedCnt > 0 ||
    checklist.length > 0;

  // Intelligent hiding of 30s onboarding guide when user already entered data
  const [guideOpen, setGuideOpen] = useState<boolean>(() => !hasUserData);

  // Main left workspace segment
  const [mainView, setMainView] = useState<HomeMainView>('tasks');

  // Roadmap filter & custom input
  const [rmFilterPhase, setRmFilterPhase] = useState<'all' | '2학년' | '3학년' | '4학년'>(() =>
    profile.grade === '3' ? '3학년' : profile.grade === '4' ? '4학년' : '2학년',
  );
  const [rmPhase, setRmPhase] = useState<'2학년' | '3학년' | '4학년'>('2학년');
  const [rmText, setRmText] = useState('');

  // Sync deep links to os:roadmap
  useEffect(() => {
    if (osSubTab === 'roadmap') {
      setMainView('tasks');
      setRmFilterPhase('all');
    }
  }, [osSubTab]);

  // Mini Calendar state (Schedule view)
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const todayYmd = formatYmd(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedYmd, setSelectedYmd] = useState<string | null>(null);
  const [showAddDday, setShowAddDday] = useState(false);

  // D-Day form state
  const [ddayTitle, setDdayTitle] = useState('');
  const [ddayDate, setDdayDate] = useState('');
  const [ddayLink, setDdayLink] = useState('');
  const [ddayUrl, setDdayUrl] = useState('');

  // Portfolio archive view & form state
  const [archiveView, setArchiveView] = useState<'list' | 'techtree'>('list');
  const [showAddArchive, setShowAddArchive] = useState(false);
  const [arcCat, setArcCat] = useState('공정/장비실습');
  const [arcDate, setArcDate] = useState('');
  const [arcTitle, setArcTitle] = useState('');
  const [arcDetail, setArcDetail] = useState('');
  const [arcAxisId, setArcAxisId] = useState<string>('');
  const [arcStage, setArcStage] = useState<BuildupStage>(0);

  const abMet = useMemo(() => {
    let m = 0;
    if (s.abeekGeEarned >= GRAD_RULES_ABEEK_25.ge) m++;
    if (s.abeekMscEarned >= GRAD_RULES_ABEEK_25.msc) m++;
    if (s.abeekMajorEarned >= GRAD_RULES_ABEEK_25.major) m++;
    if (s.genAreaEarned >= GRAD_RULES_ABEEK_25.genArea) m++;
    if (s.designEarned >= GRAD_RULES_ABEEK_25.design) m++;
    if (s.labEarned >= GRAD_RULES_ABEEK_25.labCount) m++;
    return m;
  }, [s]);

  const profGpaNum = parseFloat(profile.gpa) || 3.5;
  const hasCalcGpa = s.overallGradedCr > 0;
  const gpaNum = hasCalcGpa ? s.overallGpa : profGpaNum;
  const pctStr = calcSejongGpaPct(gpaNum);

  const sortedDdays = useMemo(
    () =>
      ddays
        .map((d) => ({
          ...d,
          diff: Math.round((new Date(`${d.date}T00:00:00`).getTime() - today.getTime()) / 86400000),
        }))
        .sort((a, b) => a.diff - b.diff),
    [ddays, today],
  );

  const nextDday = useMemo(
    () => sortedDdays.find((d) => Number.isFinite(d.diff) && d.diff >= 0),
    [sortedDdays],
  );

  const ddayVal = nextDday
    ? nextDday.diff === 0
      ? 'D-DAY'
      : `D-${nextDday.diff}`
    : ddays.length
      ? '완료'
      : '없음';
  const ddaySub = nextDday ? nextDday.title : '달력에서 일정 추가';

  // Onboarding checklist
  const s1Done = Boolean(profile.codingPref && profile.mathPref && profile.workStyle);
  const s2Done = s.takenCourses.length > 0 || s.plannedCourses.length > 0;
  const s3Done = votedCnt >= 2;
  const s4Done = archive.length > 0 || trackedCnt > 0;
  const onbDoneCnt = [s1Done, s2Done, s3Done, s4Done].filter(Boolean).length;

  // Roadmap completion
  const {rmTotal, rmDone} = useMemo(() => {
    let total = 0;
    let done = 0;
    ROADMAP_ITEMS.forEach((ph) => {
      const pk = ph.phase.includes('2학년') ? '2학년' : ph.phase.includes('3학년') ? '3학년' : '4학년';
      const items = [...ph.items, ...customRoadmap.filter((c) => c.phaseKey === pk)];
      total += items.length;
      items.forEach((it) => {
        if (checklist.includes(it.id)) done++;
      });
    });
    return {rmTotal: total, rmDone: done};
  }, [customRoadmap, checklist]);
  const rmPct = rmTotal ? Math.round((rmDone / rmTotal) * 100) : 0;

  // 5-Axis Radar Chart values
  const axGpa = Math.min(100, Math.round((gpaNum / 3.7) * 100));
  const axLang =
    profile.english === 'ih' ? 100 : profile.english === 'im' ? 65 : s.meta.certEng ? 50 : 15;
  const axDir = Math.min(100, Math.round((votedCnt / 6) * 70) + (likedCnt > 0 ? 30 : 0));
  const axExp = Math.min(100, archive.length * 25 + starVault.length * 15);
  const axNet = Math.min(100, labBookmarks.length * 20 + trackedCnt * 15);

  const radarAxes = [
    {label: '학점(3.5+)', value: axGpa},
    {label: '어학·인증', value: axLang},
    {label: '진로 압축', value: axDir},
    {label: '실습·경험', value: axExp},
    {label: '기업·연구실', value: axNet},
  ];

  // Top 3 priority actions
  const compassActions: Array<{
    icon: IconName;
    tone: StatusDotTone;
    title: string;
    desc: string;
    btn: string;
    onRun: () => void;
  }> = [];
  if (votedCnt < 3) {
    compassActions.push({
      icon: 'target',
      tone: 'accent',
      title: '6대 직무군 소거법 평가 완료',
      desc: `현재 ${votedCnt}/6개 완료 · 비선호 직무 제외로 추천 정밀도 향상`,
      btn: '탐색 보드',
      onRun: () => navigateTo('explore', 'diag'),
    });
  }
  if (gpaNum < 3.5) {
    compassActions.push({
      icon: 'graduation',
      tone: 'warning',
      title: `GPA ${gpaNum.toFixed(2)} -> 3.50+ 반등 설계`,
      desc: '재수강 ROI 검토 및 저수학 고효율 전필 시간표 배치',
      btn: '시뮬레이터',
      onRun: () => navigateTo('academy', 'simulator'),
    });
  }
  if (profile.grade === '2') {
    compassActions.push({
      icon: 'inbox',
      tone: 'success',
      title: '2학년 무료 실전 체험 (SEMICON · KSIA · KANC)',
      desc: '사전등록 마감 체크 및 무료 온라인·클린룸 실습 신청',
      btn: '도전 공고',
      onRun: () => navigateTo('activity'),
    });
  }
  if (profile.english === 'none' && !s.meta.certEng) {
    compassActions.push({
      icon: 'shield',
      tone: 'accent',
      title: '영어졸업인증 선취득 + 어학 2년 TTL 설계',
      desc: '2027 졸업인증 영구 확보 후 2028 하반기 공채용 OPIc IH 갱신',
      btn: '로드맵 보기',
      onRun: () => {
        setOsSubTab('roadmap');
        setRmFilterPhase('all');
      },
    });
  }
  if (archive.length < 2) {
    compassActions.push({
      icon: 'folder',
      tone: 'info',
      title: '전공 실험 · 행사 첫 정량 기록 남기기',
      desc: '계측·참관 기록을 정량 수치로 축적해 연구실 CV·STAR 연동',
      btn: '포트폴리오 입력',
      onRun: () => {
        setMainView('portfolio');
        setArchiveView('list');
        setShowAddArchive(true);
      },
    });
  }

  const indOpen = s.totalEarned >= 65 || profile.grade === '3' || profile.grade === '4';
  const engOpen = s.totalEarned >= 95 || profile.grade === '4';
  const langArc = archive
    .map((a) => ({item: a, ttl: computeLanguageTtlInfo(a)}))
    .find((x) => x.ttl);

  const arcLiveLint =
    arcTitle.trim() || arcDetail.trim()
      ? lintEngineeringText(`${arcTitle} ${arcDetail}`)
      : null;

  // Mini Calendar dates
  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const ddayDates = new Set(ddays.map((d) => d.date));
    const officialDates = new Set<string>();
    CALENDAR_OFFICIAL_EVENTS.forEach((ev) => {
      if (ev.start.startsWith(`${calYear}-${String(calMonth + 1).padStart(2, '0')}`)) {
        officialDates.add(ev.start);
      }
    });

    const cells: Array<{
      key: string;
      day: number | null;
      ymd?: string;
      hasDday?: boolean;
      hasOfficial?: boolean;
    }> = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({key: `e-${i}`, day: null});
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const ymd = formatYmd(calYear, calMonth + 1, day);
      cells.push({
        key: ymd,
        day,
        ymd,
        hasDday: ddayDates.has(ymd),
        hasOfficial: officialDates.has(ymd),
      });
    }
    return cells;
  }, [calYear, calMonth, ddays]);

  const displayedDdays = useMemo(() => {
    if (!selectedYmd) return sortedDdays;
    return sortedDdays.filter((d) => d.date === selectedYmd);
  }, [sortedDdays, selectedYmd]);

  const handleAddDday = () => {
    if (!ddayTitle.trim() || !ddayDate) {
      showNotice('일정명과 날짜를 모두 입력해 주세요.', 'warning');
      return;
    }
    const cleanUrl = ddayUrl.trim() ? safeUrl(ddayUrl.trim()) : '';
    if (ddayUrl.trim() && !cleanUrl) {
      showNotice('원본 URL은 https:// 또는 http:// 로 시작해야 합니다.', 'warning');
      return;
    }
    const [internalTab, internalSubTab] = ddayLink.split(':');
    const res = addDdayEntry(ddayTitle.trim(), ddayDate, {
      url: cleanUrl,
      internalTab: internalTab || '',
      internalSubTab: internalSubTab || '',
    });
    if (res === 'dup') {
      showNotice('이미 동일한 일정명과 날짜가 등록되어 있습니다.', 'warning');
      return;
    }
    setDdayTitle('');
    setDdayUrl('');
    setShowAddDday(false);
    showNotice('D-Day를 추가했습니다.', 'success');
  };

  const handleAddArchive = () => {
    if (!arcTitle.trim()) {
      showNotice('활동/경험 제목을 입력해 주세요.', 'warning');
      return;
    }
    addArchiveItem({
      category: arcCat,
      date: arcDate.trim() || '진행중',
      title: arcTitle.trim(),
      detail: arcDetail.trim(),
      techTree: arcAxisId
        ? {
            competencyAxis: arcAxisId,
            buildupStage: arcStage,
          }
        : undefined,
    });
    setArcTitle('');
    setArcDetail('');
    showNotice('아카이브에 저장했습니다.', 'success');
  };

  const handlePrefillFromTechTree = (axisId: string, stage: BuildupStage) => {
    setArcAxisId(axisId);
    setArcStage(stage);
    setShowAddArchive(true);
    setTimeout(() => {
      document.getElementById('arc-title-field')?.focus();
    }, 50);
    showNotice(`${getStageMeta(stage).label} 입력 모드로 준비되었습니다.`, 'info');
  };

  const codingSummary =
    profile.codingPref === 'low'
      ? '코딩 최소화'
      : profile.codingPref === 'mid'
        ? '파이썬 기초'
        : 'SW 설계';
  const mathSummary =
    profile.mathPref === 'low'
      ? '수학 낮음'
      : profile.mathPref === 'mid'
        ? '기초 수식'
        : '심화 수식';
  const styleSummary =
    profile.workStyle === 'people'
      ? '소통 · 기획'
      : profile.workStyle === 'field'
        ? '현장 · 장비'
        : '사무 · 설계';

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
    setSelectedYmd(null);
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
      {/* Top Quiet Context Strip + Guide Trigger */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}
        className="os-no-print"
      >
        <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flexWrap: 'wrap'}}>
          <span className="os-meta-line-wrap">
            {profile.major} · {profile.grade}학년 · {codingSummary} · {mathSummary} · {styleSummary}
          </span>
          <PopoverMenu
            ariaLabel="학년별 해금 규정 안내"
            align="start"
            width={290}
            trigger={({toggle, isOpen, triggerId, menuId}) => (
              <button
                id={triggerId}
                type="button"
                className="os-btn is-xs is-ghost is-icon"
                aria-expanded={isOpen}
                aria-controls={menuId}
                aria-label="자격·어학 규정 안내"
                title="자격·어학 규정 안내"
                onClick={toggle}
              >
                <Icon name="helpCircle" size={13} />
              </button>
            )}
          >
            <div style={{padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>
              <strong style={{color: 'var(--os-ink-primary)'}}>자격 · 어학 TTL · 25학번 핵심 규정</strong>
              <span>• 지금 OPEN: ADsP(52~55회) · 한능검(82~86회) · KANC · KSIA · SEMICON(2/17~19)</span>
              <span>• 산업기사: {indOpen ? '응시 가능 (4년제 2학년 수료 / 65학점+)' : '2028-1회차 해금 (4년제 2학년 수료 / 65학점+)'}</span>
              <span>• 기사: {engOpen ? '응시 가능 (4학년)' : '2029 해금 (4학년)'}</span>
              <span>• 영어졸업인증(25학번): OPIc IM1+ / 토스 IM1+ / TOEIC 800+ / TEPS 348+ / TOEFL iBT 80+ / G-TELP Lv2 77+ (또는 Intensive English 이수)</span>
            </div>
          </PopoverMenu>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
          <button
            type="button"
            className={`os-btn is-xs${guideOpen ? ' is-active' : ' is-ghost'}`}
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
          >
            <Icon name="compass" size={12} />
            <span>가이드</span>
            <span className="os-num" style={{color: 'var(--os-ink-muted)'}}>
              {onbDoneCnt}/4
            </span>
          </button>
          <button
            type="button"
            className="os-btn is-xs"
            onClick={() => setIsProfileOpen(true)}
          >
            <Icon name="sliders" size={12} />
            <span>프로필</span>
          </button>
        </div>
      </div>

      {/* Intelligent Collapsible 30-Second Quick Start Guide */}
      {guideOpen && (
        <div className="os-panel os-no-print">
          <div className="os-panel-head" style={{padding: '9px 14px'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
              <Icon name="zap" size={14} />
              <span className="os-panel-title">30초 시작 가이드</span>
              <span className="os-meta-line os-num">{onbDoneCnt} / 4 완료</span>
            </div>
            <button
              type="button"
              className="os-btn is-xs is-ghost is-icon"
              onClick={() => setGuideOpen(false)}
              aria-label="가이드 닫기"
            >
              <Icon name="x" size={13} />
            </button>
          </div>
          <div className="os-home-guide-strip">
            {[
              {
                done: s1Done,
                title: '성향 · 학점 설정',
                sub: '코딩·수학·소통 3축',
                onClick: () => setIsProfileOpen(true),
              },
              {
                done: s2Done,
                title: '성적 · 교과목 입력',
                sub: s2Done ? `${s.takenCourses.length}과목 반영` : '1학년 33학점 프리셋',
                onClick: () => navigateTo('academy', 'courses'),
              },
              {
                done: s3Done,
                title: '직무 소거법 평가',
                sub: `${votedCnt}/6개 관심·제외`,
                onClick: () => navigateTo('explore', 'diag'),
              },
              {
                done: s4Done,
                title: '공고 · 경험 첫 기록',
                sub: '실습·행사 정량 기록',
                onClick: () => navigateTo('activity'),
              },
            ].map((st, idx) => (
              <button
                key={st.title}
                type="button"
                className="os-home-guide-step"
                onClick={st.onClick}
              >
                <StatusDot tone={st.done ? 'success' : 'neutral'} size={7} />
                <div style={{minWidth: 0}}>
                  <div style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                    <span className="os-num" style={{color: 'var(--os-ink-muted)', marginRight: '4px'}}>
                      0{idx + 1}
                    </span>
                    {st.title}
                  </div>
                  <div className="os-meta-line">{st.sub}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4-Column Floating Carbon KPI Strip */}
      <section className="os-kpi-strip" aria-label="핵심 지표 요약">
        <button
          type="button"
          className="os-kpi-cell"
          onClick={() => navigateTo('academy', 'grad')}
        >
          <div className="os-kpi-head">
            <span className="os-kpi-label">
              <StatusDot
                tone={s.totalEarned >= GRAD_RULES_ACADEMIC_25.total ? 'success' : 'accent'}
                size={6}
              />
              이수학점
            </span>
            <Icon name="arrowUpRight" size={13} />
          </div>
          <div className="os-kpi-val os-num">
            <span>{s.totalEarned}</span>
            <span className="os-kpi-denom">/ {GRAD_RULES_ACADEMIC_25.total}</span>
          </div>
          <div className="os-kpi-progress" aria-hidden="true">
            <span
              className="os-kpi-progress-plan"
              style={{
                width: `${Math.min(100, Math.round((s.totalWithPlan / GRAD_RULES_ACADEMIC_25.total) * 100))}%`,
              }}
            />
            <span
              className="os-kpi-progress-fill"
              style={{
                width: `${Math.min(100, Math.round((s.totalEarned / GRAD_RULES_ACADEMIC_25.total) * 100))}%`,
              }}
            />
          </div>
          <span className="os-kpi-sub os-num">
            예정 {s.totalWithPlan}학점 · 전필 {s.majorReqEarned}/{GRAD_RULES_ACADEMIC_25.majorReq}
          </span>
        </button>

        <button
          type="button"
          className="os-kpi-cell"
          onClick={() => navigateTo('academy', 'grad')}
        >
          <div className="os-kpi-head">
            <span className="os-kpi-label">
              <StatusDot
                tone={gpaNum >= 3.5 ? 'success' : gpaNum >= 3.0 ? 'info' : 'warning'}
                size={6}
              />
              평균 평점
            </span>
            <Icon name="arrowUpRight" size={13} />
          </div>
          <div
            className="os-kpi-val os-num"
            data-tone={gpaNum >= 3.5 ? 'success' : gpaNum >= 3.0 ? 'info' : 'warning'}
          >
            <span>{gpaNum.toFixed(2)}</span>
            <span className="os-kpi-denom">/ 4.50</span>
          </div>
          <span className="os-kpi-sub os-num">
            환산 {pctStr}점 · {hasCalcGpa ? `전공 ${s.majorGpa.toFixed(2)}` : '성적 입력 대기'}
          </span>
        </button>

        <button
          type="button"
          className="os-kpi-cell"
          onClick={() => navigateTo('academy', 'grad')}
        >
          <div className="os-kpi-head">
            <span className="os-kpi-label">
              <StatusDot
                tone={
                  s.dangerAlerts.length > 0
                    ? 'danger'
                    : abMet >= 6
                      ? 'success'
                      : 'info'
                }
                size={6}
              />
              ABEEK 충족
            </span>
            <Icon name="arrowUpRight" size={13} />
          </div>
          <div
            className="os-kpi-val os-num"
            data-tone={
              s.dangerAlerts.length > 0 ? 'danger' : abMet >= 6 ? 'success' : 'info'
            }
          >
            <span>{abMet}</span>
            <span className="os-kpi-denom">/ 6</span>
          </div>
          <span className="os-kpi-sub os-num">
            {s.dangerAlerts.length > 0
              ? `위반 경고 ${s.dangerAlerts.length}건 확인 필요`
              : `졸업인증 ${s.certPassedCount}/2 · 설계 ${s.designEarned}/9`}
          </span>
        </button>

        <button
          type="button"
          className="os-kpi-cell"
          onClick={() => setIsCalendarOpen(true)}
        >
          <div className="os-kpi-head">
            <span className="os-kpi-label">
              <StatusDot
                tone={
                  nextDday && nextDday.diff <= 7
                    ? 'danger'
                    : nextDday && nextDday.diff <= 14
                      ? 'warning'
                      : 'info'
                }
                size={6}
              />
              가까운 마감
            </span>
            <Icon name="calendar" size={13} />
          </div>
          <div
            className="os-kpi-val os-num"
            data-tone={
              nextDday && nextDday.diff <= 7
                ? 'danger'
                : nextDday && nextDday.diff <= 14
                  ? 'warning'
                  : 'info'
            }
          >
            <span>{ddayVal}</span>
          </div>
          <span className="os-kpi-sub">{ddaySub}</span>
        </button>
      </section>

      {/* 2-Column Asymmetric Workspace (8fr : 4fr) */}
      <div className="os-home-grid">
        {/* Left Main Panel */}
        <section className="os-panel" aria-label="핵심 워크스페이스">
          <div className="os-panel-head">
            <SegmentedControl
              ariaLabel="홈 메인 워크스페이스 전환"
              size="sm"
              value={mainView}
              onChange={(v) => {
                setMainView(v);
                if (v === 'tasks') setOsSubTab('compass');
              }}
              options={[
                {value: 'tasks', label: '집중 할 일', icon: 'checkCircle', count: rmDone},
                {value: 'schedule', label: '일정 · 달력', icon: 'calendar', count: ddays.length},
                {value: 'portfolio', label: '포트폴리오 · 테크트리', icon: 'gitBranch', count: archive.length},
              ]}
            />

            {mainView === 'schedule' && (
              <div style={{display: 'flex', alignItems: 'center', gap: '6px'}} className="os-no-print">
                <button
                  type="button"
                  className="os-btn is-xs"
                  onClick={() => setShowAddDday((v) => !v)}
                >
                  <Icon name="plus" size={12} />
                  <span>추가</span>
                </button>
                <button
                  type="button"
                  className="os-btn is-xs is-primary"
                  onClick={() => setIsCalendarOpen(true)}
                >
                  <Icon name="calendar" size={12} />
                  <span>통합 달력</span>
                </button>
              </div>
            )}

            {mainView === 'portfolio' && (
              <div style={{display: 'flex', alignItems: 'center', gap: '6px'}} className="os-no-print">
                <SegmentedControl
                  ariaLabel="포트폴리오 표시 모드"
                  size="sm"
                  value={archiveView}
                  onChange={setArchiveView}
                  options={[
                    {value: 'list', label: '리스트', icon: 'list'},
                    {value: 'techtree', label: '테크트리', icon: 'gitBranch'},
                  ]}
                />
                <button
                  type="button"
                  className="os-btn is-xs is-primary"
                  onClick={() => setShowAddArchive((v) => !v)}
                >
                  <Icon name="plus" size={12} />
                  <span>기록</span>
                </button>
              </div>
            )}
          </div>

          {/* VIEW 1: Focused Tasks (Top 3 Priority Actions + Roadmap Milestones) */}
          {mainView === 'tasks' && (
            <div>
              {/* Top 3 Actions */}
              <div
                style={{
                  padding: '6px 14px',
                  background: 'var(--os-bg-subtle)',
                  borderBottom: '1px solid var(--os-border-hairline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{fontSize: '12px', fontWeight: 600, color: 'var(--os-ink-muted)'}}>
                  오늘의 우선 액션 TOP 3
                </span>
                <span className="os-meta-line os-num">{profile.grade}학년 기준</span>
              </div>

              <div className="os-list-rows" style={{borderBottom: '1px solid var(--os-border-hairline)'}}>
                {compassActions.slice(0, 3).map((ac) => (
                  <div key={ac.title} className="os-list-row" style={{padding: '7px 14px'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1}}>
                      <StatusDot tone={ac.tone} size={6} />
                      <div style={{minWidth: 0, flex: 1}}>
                        <div style={{fontSize: '13.5px', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                          {ac.title}
                        </div>
                        <div className="os-meta-line">{ac.desc}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="os-btn is-xs"
                      onClick={ac.onRun}
                    >
                      <span>{ac.btn}</span>
                      <Icon name="arrowRight" size={12} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Roadmap Milestones Header */}
              <div
                style={{
                  padding: '7px 14px',
                  background: 'var(--os-bg-subtle)',
                  borderBottom: '1px solid var(--os-border-hairline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                  <span style={{fontSize: '12.5px', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                    핵심 로드맵 마일스톤
                  </span>
                  <span className="os-meta-line os-num">
                    {rmDone}/{rmTotal} ({rmPct}%)
                  </span>
                </div>
                <div className="os-filter-strip">
                  {(['all', '2학년', '3학년', '4학년'] as const).map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      className={`os-filter-pill${rmFilterPhase === ph ? ' is-active' : ''}`}
                      onClick={() => setRmFilterPhase(ph)}
                    >
                      {ph === 'all' ? '전체' : ph}
                    </button>
                  ))}
                </div>
              </div>

              {/* Thin progress bar */}
              <div style={{height: '3px', background: 'var(--os-bg-active)', width: '100%'}}>
                <div
                  style={{
                    height: '100%',
                    width: `${rmPct}%`,
                    background: 'var(--os-accent)',
                    transition: 'width 220ms var(--os-ease-snap)',
                  }}
                />
              </div>

              {/* Roadmap Milestone Rows */}
              <div className="os-list-rows">
                {ROADMAP_ITEMS.map((phase) => {
                  const pk = phase.phase.includes('2학년')
                    ? '2학년'
                    : phase.phase.includes('3학년')
                      ? '3학년'
                      : '4학년';
                  if (rmFilterPhase !== 'all' && rmFilterPhase !== pk) return null;
                  const merged = [
                    ...phase.items.map((x) => ({...x, custom: false})),
                    ...customRoadmap
                      .filter((c) => c.phaseKey === pk)
                      .map((c) => ({id: c.id, text: c.text, custom: true})),
                  ];
                  return (
                    <div key={phase.phase}>
                      <div className="os-md-group-head">
                        <span>{stripUiEmojis(phase.phase)}</span>
                        <span className="os-num">
                          {merged.filter((m) => checklist.includes(m.id)).length}/{merged.length}
                        </span>
                      </div>
                      {merged.map((item) => {
                        const checked = checklist.includes(item.id);
                        return (
                          <div key={item.id} className="os-list-row" style={{padding: '6px 14px'}}>
                            <label
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '9px',
                                cursor: 'pointer',
                                minWidth: 0,
                                flex: 1,
                                fontSize: '13px',
                                color: checked ? 'var(--os-ink-muted)' : 'var(--os-ink-body)',
                                textDecoration: checked ? 'line-through' : 'none',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleChecklist(item.id)}
                                style={{accentColor: 'var(--os-accent)', flexShrink: 0}}
                              />
                              <span style={{minWidth: 0}}>{item.text}</span>
                            </label>
                            {item.custom && (
                              <button
                                type="button"
                                className="os-btn is-xs is-ghost is-icon"
                                aria-label="목표 삭제"
                                onClick={() => deleteCustomRoadmap(item.id)}
                              >
                                <Icon name="x" size={12} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* 2027 Official Quick D-Day Registration (Explicit 1-click only; zero auto-pollution) */}
              <div
                style={{
                  padding: '9px 14px',
                  borderTop: '1px solid var(--os-border-hairline)',
                  background: 'var(--os-bg-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px',
                }}
                className="os-no-print"
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                  <span style={{fontSize: '12px', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                    2027 공식 시험 · 전시회 · 인증 마일스톤 (1클릭 D-Day 등록)
                  </span>
                  <span className="os-meta-line">클릭 시에만 달력에 추가됩니다</span>
                </div>
                <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                  {OFFICIAL_2027_QUICK_DDAYS.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className="os-btn is-xs"
                      title={ev.sub}
                      onClick={() => {
                        const res = addDdayEntry(ev.title, ev.date, {
                          url: ev.url,
                          internalTab: ev.internalTab,
                          internalSubTab: ev.internalSubTab,
                          source: ev.source,
                        });
                        showNotice(
                          res === 'dup'
                            ? '이미 D-Day 달력에 등록된 일정입니다.'
                            : `홈 D-Day에 등록했습니다: ${ev.label} (${ev.date})`,
                          res === 'dup' ? 'warning' : 'success',
                        );
                      }}
                    >
                      <Icon name="calendar" size={11} />
                      <span>{ev.label}</span>
                      <span className="os-num" style={{color: 'var(--os-ink-muted)'}}>
                        {ev.date.slice(5)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Inline Add Milestone */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 16px',
                  borderTop: '1px solid var(--os-border-hairline)',
                  background: 'var(--os-bg-elevated)',
                  flexWrap: 'wrap',
                }}
                className="os-no-print"
              >
                <select
                  className="os-select-sm"
                  aria-label="목표 학년"
                  value={rmPhase}
                  onChange={(e) => setRmPhase(e.target.value as '2학년' | '3학년' | '4학년')}
                >
                  <option value="2학년">2학년</option>
                  <option value="3학년">3학년</option>
                  <option value="4학년">4학년</option>
                </select>
                <input
                  type="text"
                  className="os-input"
                  style={{flex: '1 1 200px', height: '30px', padding: '0 10px'}}
                  value={rmText}
                  onChange={(e) => setRmText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && rmText.trim()) {
                      addCustomRoadmap(rmPhase, rmText);
                      setRmText('');
                    }
                  }}
                  placeholder="나만의 로드맵 마일스톤 추가 후 Enter..."
                  aria-label="로드맵 마일스톤 입력"
                />
                <button
                  type="button"
                  className="os-btn is-primary"
                  onClick={() => {
                    if (!rmText.trim()) {
                      showNotice('목표 내용을 입력해 주세요.', 'warning');
                      return;
                    }
                    addCustomRoadmap(rmPhase, rmText);
                    setRmText('');
                  }}
                >
                  <Icon name="plus" size={13} />
                  <span>추가</span>
                </button>
              </div>
            </div>
          )}

          {/* VIEW 2: Schedule & Compact Monthly Calendar */}
          {mainView === 'schedule' && (
            <div>
              {/* Optional Add D-Day Form */}
              {showAddDday && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--os-border-hairline)',
                    background: 'var(--os-bg-elevated)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
                    <input
                      type="text"
                      className="os-input"
                      style={{flex: '2 1 180px'}}
                      value={ddayTitle}
                      onChange={(e) => setDdayTitle(e.target.value)}
                      placeholder="일정명 (예: SEMICON 무료등록, ADsP 52회)"
                      aria-label="일정명"
                    />
                    <input
                      type="date"
                      className="os-input"
                      style={{flex: '1 1 130px'}}
                      value={ddayDate}
                      onChange={(e) => setDdayDate(e.target.value)}
                      aria-label="일정 날짜"
                    />
                    <button type="button" className="os-btn is-primary" onClick={handleAddDday}>
                      <Icon name="check" size={13} />
                      <span>저장</span>
                    </button>
                  </div>
                  <details className="os-quiet-details">
                    <summary>
                      <Icon name="link" size={12} />
                      <span>연결 탭 · 원본 URL 지정 (선택)</span>
                    </summary>
                    <div className="os-grid-2" style={{marginTop: '8px'}}>
                      <select
                        className="os-select-sm"
                        aria-label="연결 탭 선택"
                        value={ddayLink}
                        onChange={(e) => setDdayLink(e.target.value)}
                      >
                        <option value="">연결 탭 선택 안 함</option>
                        <option value="academy:grad">졸업 · 성적관리</option>
                        <option value="academy:courses">교과목 98</option>
                        <option value="academy:simulator">시간표 시뮬레이터</option>
                        <option value="explore:diag">진단 · 소거법</option>
                        <option value="explore:labs">연구실 29</option>
                        <option value="explore:compare">기업 {VALUE_CHAIN_COMPANIES.length}사</option>
                        <option value="explore:jobs">직무 {JOBS.length}</option>
                        <option value="activity">공고 · 지원</option>
                        <option value="os:roadmap">로드맵</option>
                        <option value="ai">AI · STAR</option>
                      </select>
                      <input
                        type="url"
                        className="os-input"
                        value={ddayUrl}
                        onChange={(e) => setDdayUrl(e.target.value)}
                        placeholder="원본 URL (https://...)"
                        aria-label="원본 사이트 URL"
                      />
                    </div>
                  </details>
                </div>
              )}

              {/* Compact Monthly Calendar */}
              <div style={{padding: '12px 16px', borderBottom: '1px solid var(--os-border-hairline)'}}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                    gap: '8px',
                  }}
                >
                  <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                    <button
                      type="button"
                      className="os-btn is-xs is-ghost is-icon"
                      aria-label="이전 달"
                      onClick={() => shiftMonth(-1)}
                    >
                      <Icon name="chevronLeft" size={14} />
                    </button>
                    <span className="os-num" style={{fontSize: '0.84rem', fontWeight: 600, minWidth: '84px', textAlign: 'center'}}>
                      {calYear}.{String(calMonth + 1).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      className="os-btn is-xs is-ghost is-icon"
                      aria-label="다음 달"
                      onClick={() => shiftMonth(1)}
                    >
                      <Icon name="chevronRight" size={14} />
                    </button>
                    {selectedYmd && (
                      <button
                        type="button"
                        className="os-btn is-xs is-ghost"
                        onClick={() => setSelectedYmd(null)}
                      >
                        필터 해제 ({selectedYmd})
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="os-btn is-xs is-ghost"
                    onClick={() => {
                      const {added, updated} = syncOfficialDdays();
                      showNotice(
                        added || updated
                          ? `공식 일정 ${added}건 추가${updated ? ` · 링크 ${updated}건 보강` : ''} 완료`
                          : '최신 공식 일정이 모두 등록되어 있습니다.',
                        'success',
                      );
                    }}
                  >
                    <Icon name="refresh" size={12} />
                    <span>공식 동기화</span>
                  </button>
                </div>

                <div className="os-mini-cal-grid">
                  {WEEKDAYS_KO.map((w) => (
                    <div key={w} className="os-mini-cal-dow">
                      {w}
                    </div>
                  ))}
                  {calendarCells.map((cell) => {
                    if (!cell.day || !cell.ymd) {
                      return <div key={cell.key} style={{height: '36px'}} />;
                    }
                    const isToday = cell.ymd === todayYmd;
                    const isSelected = cell.ymd === selectedYmd;
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        className={[
                          'os-mini-cal-cell',
                          'os-num',
                          isToday ? 'is-today' : '',
                          isSelected ? 'is-selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => setSelectedYmd((prev) => (prev === cell.ymd ? null : cell.ymd!))}
                      >
                        <span>{cell.day}</span>
                        <span className="os-mini-cal-dots">
                          {cell.hasDday && <StatusDot tone="accent" size={4} />}
                          {cell.hasOfficial && <StatusDot tone="success" size={4} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* D-Day List */}
              {displayedDdays.length === 0 ? (
                <div style={{padding: '16px'}}>
                  <EmptyState
                    compact
                    icon="calendar"
                    title={selectedYmd ? `${selectedYmd}에 등록된 일정이 없습니다` : '등록된 D-Day 일정이 없습니다'}
                    description="공식 일정을 동기화하거나 새 마감을 추가하세요."
                    action={{
                      label: '공식 일정 불러오기',
                      icon: 'refresh',
                      onClick: () => {
                        const {added} = syncOfficialDdays();
                        showNotice(`공식 일정 ${added}건을 동기화했습니다.`, 'success');
                      },
                    }}
                  />
                </div>
              ) : (
                <div className="os-list-rows">
                  {displayedDdays.map((item) => {
                    const badge =
                      item.diff === 0
                        ? 'D-DAY'
                        : item.diff > 0
                          ? `D-${item.diff}`
                          : `D+${Math.abs(item.diff)}`;
                    const tone =
                      item.diff < 0 ? undefined : item.diff <= 7 ? 'danger' : item.diff <= 14 ? 'warning' : 'accent';
                    const href = safeUrl(item.url);
                    const tabKey = item.internalSubTab
                      ? `${item.internalTab}:${item.internalSubTab}`
                      : item.internalTab || '';
                    const tabLabel = TAB_LABEL_MAP[tabKey] || '';

                    return (
                      <div key={item.id} className="os-list-row">
                        <div style={{minWidth: 0, flex: 1}}>
                          <div style={{fontSize: '0.84rem', fontWeight: 500, color: 'var(--os-ink-primary)'}}>
                            {item.title}
                          </div>
                          <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '2px'}}>
                            <span className="os-meta-line os-num">{item.date}</span>
                            {tabLabel && (
                              <button
                                type="button"
                                className="os-ext-link"
                                style={{border: 'none', background: 'transparent', cursor: 'pointer', padding: '0 2px'}}
                                onClick={() =>
                                  navigateTo(item.internalTab || 'os', item.internalSubTab || '')
                                }
                              >
                                <span>{tabLabel}</span>
                                <Icon name="arrowUpRight" size={11} />
                              </button>
                            )}
                            {href && (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="os-ext-link"
                                style={{padding: '0 2px'}}
                              >
                                <span>공식</span>
                                <Icon name="externalLink" size={11} />
                              </a>
                            )}
                          </div>
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0}}>
                          <span className="os-tag os-num" data-tone={tone}>
                            {badge}
                          </span>
                          <button
                            type="button"
                            className="os-btn is-xs is-ghost is-icon os-no-print"
                            aria-label={`${item.title} 삭제`}
                            onClick={() => deleteDday(item.id)}
                          >
                            <Icon name="x" size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: Portfolio Archive & Tech Tree */}
          {mainView === 'portfolio' && (
            <div>
              {showAddArchive && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--os-border-hairline)',
                    background: 'var(--os-bg-elevated)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div className="os-grid-4">
                    <select
                      className="os-select-sm"
                      aria-label="경험 분류"
                      value={arcCat}
                      onChange={(e) => setArcCat(e.target.value)}
                    >
                      <option value="공정/장비실습">공정/장비실습</option>
                      <option value="전공실험/프로젝트">전공실험/프로젝트</option>
                      <option value="학부연구생/인턴">학부연구생/인턴</option>
                      <option value="어학/자격증">어학/자격증</option>
                      <option value="공모전/대외활동">공모전/대외활동</option>
                      <option value="자소서/STAR">자소서/STAR</option>
                    </select>
                    <input
                      type="text"
                      className="os-input"
                      value={arcDate}
                      onChange={(e) => setArcDate(e.target.value)}
                      placeholder="시기 (예: 2027-1)"
                      aria-label="시기"
                    />
                    <input
                      id="arc-title-field"
                      type="text"
                      className="os-input"
                      value={arcTitle}
                      onChange={(e) => setArcTitle(e.target.value)}
                      placeholder="경험 제목 *"
                      aria-label="경험 제목"
                    />
                    <input
                      type="text"
                      className="os-input"
                      value={arcDetail}
                      onChange={(e) => setArcDetail(e.target.value)}
                      placeholder="정량 수치·결과 1줄"
                      aria-label="핵심 결과"
                    />
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
                      <select
                        className="os-select-xs"
                        aria-label="역량 축 선택"
                        value={arcAxisId}
                        onChange={(e) => setArcAxisId(e.target.value)}
                      >
                        <option value="">역량 축 미분류</option>
                        {competencyAxes.map((ax) => (
                          <option key={ax.id} value={ax.id}>
                            {ax.label}
                          </option>
                        ))}
                      </select>
                      {arcAxisId && (
                        <select
                          className="os-select-xs"
                          aria-label="빌드업 단계 선택"
                          value={String(arcStage)}
                          onChange={(e) => setArcStage(Number(e.target.value) as BuildupStage)}
                        >
                          {BUILDUP_STAGE_META.map((st) => (
                            <option key={st.stage} value={String(st.stage)}>
                              {st.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {arcLiveLint && (
                        <span className="os-meta-line-wrap os-num" style={{display: 'inline-flex', alignItems: 'center', gap: '5px'}}>
                          <StatusDot
                            tone={arcLiveLint.score >= 70 ? 'success' : arcLiveLint.score >= 45 ? 'accent' : 'warning'}
                            size={6}
                          />
                          정량 {arcLiveLint.score}/100
                          {arcLiveLint.tips[0] ? ` · ${arcLiveLint.tips[0]}` : ' · 실무 증거 적합'}
                        </span>
                      )}
                    </div>
                    <div style={{display: 'flex', gap: '6px'}}>
                      <button
                        type="button"
                        className="os-btn is-xs is-ghost"
                        onClick={() => setShowAddArchive(false)}
                      >
                        닫기
                      </button>
                      <button
                        type="button"
                        className="os-btn is-xs is-primary"
                        onClick={handleAddArchive}
                      >
                        <Icon name="check" size={12} />
                        <span>저장</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {archiveView === 'techtree' ? (
                <TechTreeBoard onPrefillArchive={handlePrefillFromTechTree} />
              ) : archive.length === 0 ? (
                <div style={{padding: '16px'}}>
                  <EmptyState
                    compact
                    icon="folder"
                    title="아직 기록된 경험이 없습니다"
                    description="전시회 참관 · 무료 강좌 · 전공 계측 기록을 1줄씩 쌓아두면 연구실 CV와 STAR에 자동 연동됩니다."
                    action={{
                      label: '첫 경험 기록하기',
                      icon: 'plus',
                      onClick: () => setShowAddArchive(true),
                    }}
                  />
                </div>
              ) : (
                <div className="os-list-rows">
                  {archive.map((item) => {
                    const linkedDraft = starVault.find(
                      (v) => String(v.sourceArchiveId) === String(item.id),
                    );
                    const linkedCnt = starVault.filter(
                      (v) => String(v.sourceArchiveId) === String(item.id),
                    ).length;
                    const ttl = computeLanguageTtlInfo(item);
                    const lint = lintEngineeringText(
                      `${item.title} ${item.detail || ''}`,
                      item.tools || [],
                    );
                    const matchedAxis = item.techTree?.competencyAxis
                      ? competencyAxes.find((ax) => ax.id === item.techTree?.competencyAxis)
                      : undefined;
                    const stageMeta =
                      matchedAxis && item.techTree?.buildupStage !== undefined
                        ? getStageMeta(item.techTree.buildupStage)
                        : null;

                    const metaParts = [
                      item.category,
                      item.date,
                      `정량 ${lint.score}점`,
                      ...(item.tools?.slice(0, 3) || []),
                      ...(ttl
                        ? [ttl.remDays < 0 ? `만료(${ttl.expYmd})` : `유효 ~${ttl.expYmd} (D-${ttl.remDays})`]
                        : []),
                    ];

                    return (
                      <div key={String(item.id)} className="os-list-row">
                        <div style={{minWidth: 0, flex: 1}}>
                          <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0}}>
                            <StatusDot
                              tone={lint.score >= 70 ? 'success' : lint.score >= 45 ? 'accent' : 'neutral'}
                              size={6}
                            />
                            <span style={{fontSize: '0.86rem', fontWeight: 600, color: 'var(--os-ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                              {item.title}
                            </span>
                            {matchedAxis && stageMeta && (
                              <span
                                className="os-tag"
                                data-tone={stageMeta.stage === 3 ? 'success' : 'accent'}
                              >
                                S{stageMeta.stage} · {matchedAxis.label}
                              </span>
                            )}
                          </div>
                          {item.detail && (
                            <div style={{fontSize: '0.78rem', color: 'var(--os-ink-secondary)', marginTop: '2px', paddingLeft: '14px'}}>
                              {item.detail}
                            </div>
                          )}
                          <div className="os-meta-line os-num" style={{marginTop: '3px', paddingLeft: '14px'}}>
                            {metaParts.join(' · ')}
                          </div>
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0}} className="os-no-print">
                          {!matchedAxis && (
                            <button
                              type="button"
                              className="os-btn is-xs is-ghost"
                              onClick={() => setArchiveView('techtree')}
                            >
                              축 배정
                            </button>
                          )}
                          {linkedCnt > 0 && (
                            <button
                              type="button"
                              className="os-btn is-xs is-ghost"
                              onClick={() => {
                                setActiveTab('ai');
                                if (linkedDraft) {
                                  setStarEditState({open: true, draftId: linkedDraft.id});
                                }
                              }}
                            >
                              STAR {linkedCnt}
                            </button>
                          )}
                          <button
                            type="button"
                            className="os-btn is-xs is-ghost is-icon"
                            aria-label={`${item.title} 삭제`}
                            onClick={() => deleteArchiveItem(item.id)}
                          >
                            <Icon name="x" size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Auxiliary Column (1fr) */}
        <aside style={{display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0}}>
          {/* Dimmed Charcoal 5-Axis Radar Card */}
          <div className="os-panel">
            <div className="os-panel-head">
              <span className="os-panel-title">
                <Icon name="target" size={14} />
                5축 취업 준비도
              </span>
              <span className="os-panel-meta os-num">
                {s.totalEarned}/130학점
              </span>
            </div>
            <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
              <ReadinessRadarChart axes={radarAxes} />
              <div
                style={{
                  borderTop: '1px solid var(--os-border-hairline)',
                  paddingTop: '8px',
                  fontSize: '12px',
                  color: 'var(--os-ink-muted)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '6px',
                }}
              >
                <Icon name="clock" size={13} className="os-inline-icon" />
                <span className="os-num">
                  {langArc?.ttl
                    ? `등록 어학 만료 ${langArc.ttl.expYmd} (${langArc.ttl.remDays >= 0 ? `D-${langArc.ttl.remDays}` : '만료'})`
                    : '어학 2년 TTL: 2027 졸업인증 확보 후 2028 하반기 공채용 갱신 최적'}
                </span>
              </div>
            </div>
          </div>

          {/* Career Compass Summary */}
          <div className="os-panel">
            <div className="os-panel-head">
              <span className="os-panel-title">
                <Icon name="compass" size={14} />
                진로 나침반 요약
              </span>
              <span className="os-panel-meta os-num">
                관심 {likedCnt} · 추적 {trackedCnt}
              </span>
            </div>

            <div className="os-list-rows">
              {diagnosedJobs.slice(0, 3).map((job, idx) => (
                <button
                  key={job.id}
                  type="button"
                  className="os-md-row"
                  onClick={() => navigateTo('explore', 'jobs', {focusId: job.id})}
                >
                  <div className="os-md-row-main">
                    <span className="os-md-row-title">
                      <span className="os-num" style={{color: 'var(--os-ink-muted)', marginRight: '5px'}}>
                        {idx + 1}.
                      </span>
                      {job.title}
                    </span>
                    <span className="os-meta-line">{job.category} · {job.companies.split(',')[0]}</span>
                  </div>
                  <div className="os-md-row-end">
                    <span
                      className="os-tag os-num"
                      data-tone={job.score >= 85 ? 'success' : job.score >= 70 ? 'info' : 'accent'}
                    >
                      {job.score}%
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div
              style={{
                padding: '8px 14px',
                borderTop: '1px solid var(--os-border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span className="os-meta-line">
                {codingSummary} · {mathSummary} · {styleSummary}
              </span>
              <button
                type="button"
                className="os-ext-link"
                style={{border: 'none', background: 'transparent', cursor: 'pointer'}}
                onClick={() => navigateTo('explore', 'diag')}
              >
                <span>진로 탐색 열기</span>
                <Icon name="arrowRight" size={13} />
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
