import {useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {ReadinessRadarChart} from '../../components/charts/ReadinessRadarChart';
import {
  calcSejongGpaPct,
  computeLanguageTtlInfo,
  lintEngineeringText,
  safeUrl,
  toIsoDate,
} from '../../core/utils';
import {GRAD_RULES_ABEEK_25, GRAD_RULES_ACADEMIC_25} from '../../data/curriculum_25';
import {ROADMAP_ITEMS} from '../../data/careers';
import {TAB_LABEL_MAP} from '../../data/schedule_official';
import {
  useAcademicState,
  useFeedActions,
  useFeedState,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {BuildupStage, OsSubTabId} from '../../types/domain';
import {BUILDUP_STAGE_META, getStageMeta} from '../../utils/techTreeEngine';
import {TechTreeBoard} from './TechTreeBoard';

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
  const {
    profile,
    ddays,
    checklist,
    customRoadmap,
    labBookmarks,
    appTracker,
  } = useFeedState();
  const {
    addDdayEntry,
    deleteDday,
    syncOfficialDdays,
    toggleChecklist,
    addCustomRoadmap,
    deleteCustomRoadmap,
    toggleOnboardingCollapse,
  } = useFeedActions();
  const {archive, starVault, competencyAxes} = usePortfolioState();
  const {addArchiveItem, deleteArchiveItem} = usePortfolioActions();

  // D-Day form state
  const [ddayTitle, setDdayTitle] = useState('');
  const [ddayDate, setDdayDate] = useState('');
  const [ddayLink, setDdayLink] = useState('');
  const [ddayUrl, setDdayUrl] = useState('');

  // Custom roadmap state
  const [rmPhase, setRmPhase] = useState<'2학년' | '3학년' | '4학년'>('2학년');
  const [rmText, setRmText] = useState('');

  // Archive form & view state
  const [archiveView, setArchiveView] = useState<'list' | 'techtree'>('list');
  const [arcCat, setArcCat] = useState('공정/장비실습');
  const [arcDate, setArcDate] = useState('');
  const [arcTitle, setArcTitle] = useState('');
  const [arcDetail, setArcDetail] = useState('');
  const [arcAxisId, setArcAxisId] = useState<string>('');
  const [arcStage, setArcStage] = useState<BuildupStage>(0);

  const votedCnt = Object.keys(profile.exploreVotes).length;
  const likedCnt = Object.values(profile.exploreVotes).filter((v) => v === 'like').length;
  const trackedCnt = Object.values(appTracker).filter((e) => e && e.status).length;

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

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextDday = ddays
    .map((d) => ({
      ...d,
      diff: Math.round((new Date(`${d.date}T00:00:00`).getTime() - today.getTime()) / 86400000),
    }))
    .filter((d) => Number.isFinite(d.diff) && d.diff >= 0)
    .sort((a, b) => a.diff - b.diff)[0];

  const ddayVal = nextDday ? (nextDday.diff === 0 ? 'D-DAY' : `D-${nextDday.diff}`) : ddays.length ? '예정 없음' : '일정 없음';
  const ddaySub = nextDday ? nextDday.title : '달력에서 일정 추가';

  // Onboarding progress
  const s1Done = Boolean(profile.codingPref && profile.mathPref && profile.workStyle);
  const s2Done = s.takenCourses.length > 0 || s.plannedCourses.length > 0;
  const s3Done = votedCnt >= 2;
  const s4Done = archive.length > 0 || trackedCnt > 0;
  const onbDoneCnt = [s1Done, s2Done, s3Done, s4Done].filter(Boolean).length;
  const onbCollapsed = Boolean(profile._uiPrefs?.onbCollapsed);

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

  // Top 3 actions
  const compassActions: Array<{
    icon: string;
    title: string;
    desc: string;
    btn: string;
    onRun: () => void;
  }> = [];
  if (votedCnt < 3) {
    compassActions.push({
      icon: '🎯',
      title: '6대 직무군 맛보기 & 소거법 체크',
      desc: `현재 ${votedCnt}/6개 평가 — 싫은 직무부터 ❌ 제외해 진로 압축`,
      btn: '탐색 보드 ↗',
      onRun: () => navigateTo('explore', 'diag'),
    });
  }
  if (gpaNum < 3.5) {
    compassActions.push({
      icon: '📈',
      title: `GPA ${gpaNum.toFixed(2)} → 3.50+ 반등 설계`,
      desc: '2026-2 성적 확정 후 재수강 ROI + 저수학 고효율 전필 배치',
      btn: '시뮬레이터 ↗',
      onRun: () => navigateTo('academy', 'simulator'),
    });
  }
  if (profile.grade === '2') {
    compassActions.push({
      icon: '🏟️',
      title: '방학 무료 실전 체험 (SEMICON · KSIA · KANC)',
      desc: 'SEMICON Korea 2027(~2/5 무료) + 한국반도체아카데미 무료 온라인',
      btn: '도전 공고 ↗',
      onRun: () => navigateTo('activity'),
    });
  }
  if (profile.english === 'none' && !s.meta.certEng) {
    compassActions.push({
      icon: '🌐',
      title: '영어졸업인증 선취득 + 어학 TTL 설계',
      desc: '2027 영어졸업인증 영구 확보 → 2028 하반기 공채용 OPIc IH 갱신',
      btn: '로드맵 ↗',
      onRun: () => setOsSubTab('roadmap'),
    });
  }
  if (archive.length < 2) {
    compassActions.push({
      icon: '🗂️',
      title: '수업·실험·행사 경험 첫 기록 남기기',
      desc: '작은 실험/참관도 정량 수치로 쌓아두면 연구실 1-Page CV 완성',
      btn: '아래 아카이브 입력',
      onRun: () => document.getElementById('arc-title-field')?.scrollIntoView({behavior: 'smooth'}),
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
    document.getElementById('arc-title-field')?.scrollIntoView({behavior: 'smooth', block: 'center'});
    showNotice(`${getStageMeta(stage).label} 입력 모드로 준비되었습니다. 제목을 입력해 저장하세요.`, 'info');
  };

  return (
    <VStack gap={4}>
      {/* Onboarding quick start */}
      <Card padding={onbCollapsed ? 3 : 4} elevation="low">
        <div className="os-accent-left" style={{paddingLeft: '12px'}}>
          {onbCollapsed ? (
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <HStack gap={2} vAlign="center">
                <Text type="label" weight="bold" size="sm">
                  🚀 퀵 스타트 진행률
                </Text>
                <Badge label={`${onbDoneCnt}/4 완료`} variant="success" />
              </HStack>
              <Button label="가이드 펼치기" size="sm" onClick={toggleOnboardingCollapse} />
            </HStack>
          ) : (
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                <HStack gap={2} vAlign="center">
                  <Text type="label" weight="bold" size="base">
                    🚀 30초 시작 가이드
                  </Text>
                  <Badge
                    label={`${onbDoneCnt} / 4 완료`}
                    variant={onbDoneCnt === 4 ? 'success' : 'purple'}
                  />
                </HStack>
                <Button label="접기" size="sm" onClick={toggleOnboardingCollapse} />
              </HStack>
              <div className="os-grid-4">
                {[
                  {
                    done: s1Done,
                    title: '성향·학점 확인',
                    sub: '코딩·수학·소통 3축',
                    onClick: () => setIsProfileOpen(true),
                  },
                  {
                    done: s2Done,
                    title: '성적·표준과목 입력',
                    sub: s2Done ? `${s.takenCourses.length}과목 반영됨` : '1학년 33학점 1클릭',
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
                    title: '2학년 공고·경험 기록',
                    sub: '실습/행사 저장',
                    onClick: () => navigateTo('activity'),
                  },
                ].map((st, idx) => (
                  <ClickableCard
                    key={st.title}
                    label={st.title}
                    padding={3}
                    variant={st.done ? 'teal' : 'muted'}
                    onClick={st.onClick}
                  >
                    <HStack gap={2} vAlign="center">
                      <Badge
                        label={st.done ? '✓' : String(idx + 1)}
                        variant={st.done ? 'success' : 'neutral'}
                      />
                      <VStack gap={0.5}>
                        <Text type="label" weight="bold" size="sm">
                          {st.title}
                        </Text>
                        <Text type="supporting" color="secondary" size="sm">
                          {st.sub}
                        </Text>
                      </VStack>
                    </HStack>
                  </ClickableCard>
                ))}
              </div>
            </VStack>
          )}
        </div>
      </Card>

      {/* 4-column symmetric KPI strip */}
      <div className="os-grid-kpi">
        <ClickableCard
          label="졸업학점 및 평점"
          padding={4}
          elevation="low"
          onClick={() => navigateTo('academy', 'grad')}
        >
          <div className={s.totalEarned >= GRAD_RULES_ACADEMIC_25.total ? 'os-success-left' : 'os-accent-left'} style={{paddingLeft: '10px'}}>
            <VStack gap={1}>
              <HStack hAlign="between" vAlign="center">
                <Text type="label" color="secondary" size="sm" weight="bold">
                  🎓 졸업학점 · 평점
                </Text>
                <Text type="supporting" color="secondary" size="sm">
                  ↗
                </Text>
              </HStack>
              <Heading level={3}>
                {s.totalEarned}/{GRAD_RULES_ACADEMIC_25.total} · {gpaNum.toFixed(2)}
              </Heading>
              <Text type="supporting" color="secondary" size="sm">
                {hasCalcGpa
                  ? `예정 ${s.totalWithPlan}학점 · 백분율 ${pctStr}점`
                  : `백분율 ${pctStr}점 · 성적 입력 대기`}
              </Text>
            </VStack>
          </div>
        </ClickableCard>

        <ClickableCard
          label="졸업인증 및 ABEEK"
          padding={4}
          elevation="low"
          onClick={() => navigateTo('academy', 'grad')}
        >
          <div
            className={
              s.dangerAlerts.length > 0
                ? 'os-danger-left'
                : s.certPassedCount >= 2 && abMet >= 6
                  ? 'os-success-left'
                  : 'os-accent-left'
            }
            style={{paddingLeft: '10px'}}
          >
            <VStack gap={1}>
              <HStack hAlign="between" vAlign="center">
                <Text type="label" color="secondary" size="sm" weight="bold">
                  🛡️ 졸업인증 · ABEEK
                </Text>
                <Text type="supporting" color="secondary" size="sm">
                  ↗
                </Text>
              </HStack>
              <Heading level={3}>
                인증 {s.certPassedCount}/2 · {abMet}/6
              </Heading>
              <Text type="supporting" color="secondary" size="sm">
                {s.dangerAlerts.length
                  ? `🚨 위반경고 ${s.dangerAlerts.length}건 확인`
                  : `전필 ${s.majorReqEarned}/33 · 전선 ${s.majorElecEarned}/39`}
              </Text>
            </VStack>
          </div>
        </ClickableCard>

        <ClickableCard
          label="임박 D-Day 및 통합 달력"
          padding={4}
          elevation="low"
          onClick={() => setIsCalendarOpen(true)}
        >
          <div
            className={nextDday && nextDday.diff <= 14 ? 'os-danger-left' : 'os-warning-left'}
            style={{paddingLeft: '10px'}}
          >
            <VStack gap={1}>
              <HStack hAlign="between" vAlign="center">
                <Text type="label" color="secondary" size="sm" weight="bold">
                  ⏳ 임박 D-Day · 달력
                </Text>
                <Text type="supporting" color="secondary" size="sm">
                  📅
                </Text>
              </HStack>
              <Heading level={3}>{ddayVal}</Heading>
              <Text type="supporting" color="secondary" size="sm" maxLines={1}>
                {ddaySub}
              </Text>
            </VStack>
          </div>
        </ClickableCard>

        <ClickableCard
          label="진로, 경험 및 공고 현황"
          padding={4}
          elevation="low"
          onClick={() => navigateTo('explore', 'diag')}
        >
          <div className="os-success-left" style={{paddingLeft: '10px'}}>
            <VStack gap={1}>
              <HStack hAlign="between" vAlign="center">
                <Text type="label" color="secondary" size="sm" weight="bold">
                  🧭 진로 · 경험 · 공고
                </Text>
                <Text type="supporting" color="secondary" size="sm">
                  ↗
                </Text>
              </HStack>
              <Heading level={3}>
                관심 {likedCnt} · 경험 {archive.length}
              </Heading>
              <Text type="supporting" color="secondary" size="sm">
                추적 공고 {trackedCnt}건 · 직무/기업 탐색
              </Text>
            </VStack>
          </div>
        </ClickableCard>
      </div>

      {/* Main Split: Action Compass/Roadmap (Left) + D-Day Panel (Right) */}
      <div className="os-grid-main-split">
        <Card padding={5} elevation="low">
          <VStack gap={4}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <VStack gap={0.5}>
                <Heading level={2}>⚡ 앞으로 해야 할 일</Heading>
                <Text type="supporting" color="secondary" size="sm">
                  현재 학년 우선 액션과 2027~2029 전체 체크리스트를 한곳에서 관리합니다.
                </Text>
              </VStack>
              <SegmentedControl
                label="할 일 보기 전환"
                size="sm"
                value={osSubTab}
                onChange={(v) => setOsSubTab(v as OsSubTabId)}
              >
                <SegmentedControlItem value="compass" label="🧭 지금 할 일 · 나침반" />
                <SegmentedControlItem value="roadmap" label={`✅ 전체 로드맵 (${rmPct}%)`} />
              </SegmentedControl>
            </HStack>

            {osSubTab === 'compass' ? (
              <VStack gap={3}>
                <div className="os-chip-row">
                  <Badge
                    label="✅ 지금 OPEN: ADsP · 한능검 · KANC · KSIA · SEMICON"
                    variant="success"
                  />
                  <Badge
                    label={`${indOpen ? '✅ OPEN' : '🔒 2028 해금(65학점+)'}: 산업기사`}
                    variant={indOpen ? 'success' : 'warning'}
                  />
                  <Badge
                    label={`${engOpen ? '✅ OPEN' : '🔒 2029 해금(4학년)'}: 기사`}
                    variant={engOpen ? 'success' : 'neutral'}
                  />
                </div>

                <div className="os-grid-2">
                  <Card padding={4} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center">
                        <Text type="label" weight="bold" size="sm">
                          📊 5축 취업 준비도 (SVG)
                        </Text>
                        <Text type="supporting" color="secondary" size="sm">
                          {s.totalEarned}/130학점 · {profile.grade}학년
                        </Text>
                      </HStack>
                      <ReadinessRadarChart axes={radarAxes} />
                      <Divider />
                      <Text type="supporting" color="secondary" size="sm">
                        ⏰{' '}
                        {langArc?.ttl
                          ? `등록 어학 만료: ${langArc.ttl.expYmd} (${langArc.ttl.remDays >= 0 ? `D-${langArc.ttl.remDays}` : '만료'})`
                          : profile.grade === '2'
                            ? '어학 2년 TTL: 2027 취득 시 영어졸업인증 영구 인정 (2029 공채용은 2028 하반기 갱신 최적)'
                            : '어학 2년 TTL: 2029 상·하반기 공채 커버를 위해 유효기간 2년 내 OPIc IH / 토스 AL 확보'}
                      </Text>
                    </VStack>
                  </Card>

                  <VStack gap={2}>
                    <HStack hAlign="between" vAlign="center">
                      <Text type="label" weight="bold" size="sm">
                        ⚡ 지금 가장 효율 높은 액션 TOP 3
                      </Text>
                      <Text type="supporting" color="secondary" size="sm">
                        {profile.grade}학년 우선순위
                      </Text>
                    </HStack>
                    {compassActions.slice(0, 3).map((ac) => (
                      <Card key={ac.title} padding={3} variant="muted">
                        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                          <VStack gap={0.5} width="100%">
                            <Text type="body" size="sm" weight="bold">
                              {ac.icon} {ac.title}
                            </Text>
                            <Text type="supporting" color="secondary" size="sm">
                              {ac.desc}
                            </Text>
                            <HStack hAlign="end" paddingBlockStart={1}>
                              <Button
                                label={ac.btn}
                                size="sm"
                                variant="primary"
                                onClick={ac.onRun}
                              />
                            </HStack>
                          </VStack>
                        </HStack>
                      </Card>
                    ))}
                  </VStack>
                </div>
              </VStack>
            ) : (
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                  <Text type="label" color="secondary" size="sm" weight="bold">
                    2027~2029 학사 · ABEEK · 취업 통합 마일스톤
                  </Text>
                  <Badge label={`달성률 ${rmPct}% (${rmDone}/${rmTotal})`} variant="info" />
                </HStack>
                <div className="os-progress-track">
                  <div className="os-progress-fill" style={{width: `${rmPct}%`}} />
                </div>
                <HStack gap={2} wrap="wrap" vAlign="end">
                  <Selector
                    label="목표 학년"
                    isLabelHidden
                    size="sm"
                    width={118}
                    value={rmPhase}
                    onChange={(v) => v && setRmPhase(v as '2학년' | '3학년' | '4학년')}
                    options={[
                      {value: '2학년', label: '📘 2학년'},
                      {value: '3학년', label: '📙 3학년'},
                      {value: '4학년', label: '📕 4학년'},
                    ]}
                  />
                  <div style={{flex: 1, minWidth: '180px'}}>
                    <TextInput
                      label="체크리스트 목표 추가"
                      isLabelHidden
                      size="sm"
                      value={rmText}
                      onChange={setRmText}
                      onEnter={() => {
                        if (!rmText.trim()) return;
                        addCustomRoadmap(rmPhase, rmText);
                        setRmText('');
                      }}
                      placeholder="나만의 체크리스트 목표 추가"
                    />
                  </div>
                  <Button
                    label="+ 추가"
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (!rmText.trim()) {
                        showNotice('목표 내용을 입력해 주세요.', 'warning');
                        return;
                      }
                      addCustomRoadmap(rmPhase, rmText);
                      setRmText('');
                    }}
                  />
                </HStack>

                <VStack gap={3}>
                  {ROADMAP_ITEMS.map((phase) => {
                    const pk = phase.phase.includes('2학년')
                      ? '2학년'
                      : phase.phase.includes('3학년')
                        ? '3학년'
                        : '4학년';
                    const merged = [
                      ...phase.items.map((x) => ({...x, custom: false})),
                      ...customRoadmap
                        .filter((c) => c.phaseKey === pk)
                        .map((c) => ({id: c.id, text: c.text, custom: true})),
                    ];
                    return (
                      <Card key={phase.phase} padding={3} variant="muted">
                        <VStack gap={2}>
                          <Text type="label" weight="bold" size="sm">
                            {phase.phase}
                          </Text>
                          {merged.map((item) => (
                            <HStack key={item.id} hAlign="between" vAlign="center" gap={2}>
                              <CheckboxInput
                                size="sm"
                                label={item.text}
                                value={checklist.includes(item.id)}
                                onChange={() => toggleChecklist(item.id)}
                              />
                              {item.custom && (
                                <Button
                                  label="삭제"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => deleteCustomRoadmap(item.id)}
                                />
                              )}
                            </HStack>
                          ))}
                        </VStack>
                      </Card>
                    );
                  })}
                </VStack>
              </VStack>
            )}
          </VStack>
        </Card>

        {/* Right: D-Day Panel */}
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Heading level={2}>⏳ 다가오는 일정 · D-Day</Heading>
              <HStack gap={1.5}>
                <Button
                  label="📅 달력"
                  size="sm"
                  variant="primary"
                  onClick={() => setIsCalendarOpen(true)}
                />
                <Button
                  label="🔄 공식"
                  size="sm"
                  onClick={() => {
                    const {added, updated} = syncOfficialDdays();
                    showNotice(
                      added || updated
                        ? `공식 일정 ${added}건 추가${updated ? ` · 링크 ${updated}건 보강` : ''} 완료!`
                        : '이미 최신 공식 일정이 모두 등록되어 있습니다.',
                      'success',
                    );
                  }}
                />
              </HStack>
            </HStack>
            <Text type="supporting" color="secondary" size="sm">
              클릭 시 연결 탭으로 이동하며, 우측 <strong>공식 ↗</strong>에서 원본 사이트가 열립니다.
            </Text>

            <VStack gap={2}>
              <TextInput
                label="일정명"
                isLabelHidden
                size="sm"
                value={ddayTitle}
                onChange={setDdayTitle}
                placeholder="일정명 (예: SEMICON 무료등록, ADsP 52회)"
              />
              <HStack gap={2} vAlign="center">
                <div style={{flex: 1}}>
                  <DateInput
                    label="일정 날짜"
                    isLabelHidden
                    size="sm"
                    value={toIsoDate(ddayDate)}
                    onChange={(v) => setDdayDate(v || '')}
                  />
                </div>
                <Button label="+ 추가" size="sm" variant="primary" onClick={handleAddDday} />
              </HStack>
              <Collapsible
                trigger={
                  <Text type="supporting" size="sm" weight="bold">
                    🔗 연결 탭 · 원본 URL 지정 (선택)
                  </Text>
                }
                defaultIsOpen={false}
              >
                <VStack gap={2} paddingBlockStart={2}>
                  <Selector
                    label="연결 탭 선택"
                    isLabelHidden
                    size="sm"
                    value={ddayLink}
                    onChange={(v) => setDdayLink(v || '')}
                    options={[
                      {value: '', label: '연결 탭 선택 안 함'},
                      {value: 'academy:grad', label: '🎓 졸업·성적관리'},
                      {value: 'academy:courses', label: '📚 전체 교과목'},
                      {value: 'academy:simulator', label: '🗓️ 학기별 시뮬레이터'},
                      {value: 'explore:diag', label: '🎯 성향진단·소거법'},
                      {value: 'explore:labs', label: '🔬 교수님 연구실'},
                      {value: 'explore:compare', label: '⚖️ 기업 비교 · 밸류체인'},
                      {value: 'explore:jobs', label: '🗺️ 세부 직무 지도'},
                      {value: 'activity', label: '📢 공고 · 지원관리'},
                      {value: 'os:roadmap', label: '✅ 전체 로드맵'},
                      {value: 'ai', label: '🤖 AI 스튜디오'},
                    ]}
                  />
                  <TextInput
                    label="원본 사이트 URL"
                    isLabelHidden
                    size="sm"
                    type="url"
                    value={ddayUrl}
                    onChange={setDdayUrl}
                    placeholder="원본 사이트 URL (https://...)"
                  />
                </VStack>
              </Collapsible>
            </VStack>

            <Divider />

            <VStack gap={2}>
              {ddays.length === 0 ? (
                <Text type="supporting" color="secondary" size="sm">
                  등록된 일정이 없습니다. 상단 [🔄 공식] 버튼으로 일정을 불러오세요.
                </Text>
              ) : (
                ddays.map((item) => {
                  const diff = Math.round(
                    (new Date(`${item.date}T00:00:00`).getTime() - today.getTime()) / 86400000,
                  );
                  const badge =
                    diff === 0 ? 'D-DAY' : diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
                  const bVar = diff < 0 ? 'neutral' : diff <= 14 ? 'error' : 'info';
                  const href = safeUrl(item.url);
                  const tabKey = item.internalSubTab
                    ? `${item.internalTab}:${item.internalSubTab}`
                    : item.internalTab || '';
                  const tabLabel = TAB_LABEL_MAP[tabKey] || '';

                  return (
                    <Card key={item.id} padding={2} variant="muted">
                      <HStack hAlign="between" vAlign="center" gap={2}>
                        <VStack gap={0.5} width="100%">
                          <Text type="body" size="sm" weight="bold">
                            {item.title}
                          </Text>
                          <HStack gap={1.5} wrap="wrap" vAlign="center">
                            <Text type="supporting" color="secondary" size="sm">
                              {item.date}
                            </Text>
                            {tabLabel && (
                              <Button
                                label={`${tabLabel} ↗`}
                                size="sm"
                                variant="ghost"
                                onClick={() => navigateTo(item.internalTab || 'os', item.internalSubTab || '')}
                              />
                            )}
                            {href && (
                              <Link href={href} isExternalLink size="sm">
                                공식 ↗
                              </Link>
                            )}
                          </HStack>
                        </VStack>
                        <HStack gap={1} vAlign="center">
                          <Badge label={badge} variant={bVar} />
                          <Button
                            label="✕"
                            size="sm"
                            variant="ghost"
                            onClick={() => deleteDday(item.id)}
                          />
                        </HStack>
                      </HStack>
                    </Card>
                  );
                })
              )}
            </VStack>
          </VStack>
        </Card>
      </div>

      {/* Bottom: Portfolio Archive & Tech Tree */}
      <Card padding={5} elevation="low">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Heading level={2}>🗂️ 내 스펙 · 경험 포트폴리오 &amp; 기승전결 테크트리</Heading>
                <Badge label={`${archive.length}건 기록됨`} variant="purple" />
              </HStack>
              <Text type="supporting" color="secondary" size="sm">
                0(계기)→1(기초)→2(확장)→3(결과) 빌드업으로 경험을 축적하면 AI 분석 · STAR 자소서 · 연구실 CV에 자동 반영됩니다.
              </Text>
            </VStack>
            <SegmentedControl
              label="포트폴리오 보기 전환"
              size="sm"
              value={archiveView}
              onChange={(v) => setArchiveView(v as 'list' | 'techtree')}
            >
              <SegmentedControlItem value="list" label="🗂️ 리스트 뷰" />
              <SegmentedControlItem value="techtree" label="🌳 기승전결 테크트리" />
            </SegmentedControl>
          </HStack>

          <div className="os-grid-4">
            <Selector
              label="경험 분류"
              value={arcCat}
              onChange={(v) => v && setArcCat(v)}
              options={[
                {value: '공정/장비실습', label: '공정/장비실습'},
                {value: '전공실험/프로젝트', label: '전공실험/프로젝트'},
                {value: '학부연구생/인턴', label: '학부연구생/인턴'},
                {value: '어학/자격증', label: '어학/자격증'},
                {value: '공모전/대외활동', label: '공모전/대외활동'},
                {value: '자소서/STAR', label: '자소서/STAR'},
              ]}
            />
            <TextInput
              label="시기"
              value={arcDate}
              onChange={setArcDate}
              placeholder="예: 2027-1"
            />
            <div id="arc-title-field">
              <TextInput
                label="경험 제목"
                value={arcTitle}
                onChange={setArcTitle}
                placeholder="예: SEMICON 참관 / 회로실험 노이즈 규명"
              />
            </div>
            <TextInput
              label="핵심 수치·결과 1줄"
              value={arcDetail}
              onChange={setArcDetail}
              placeholder="예: 오차 5% 이내 확보, 현직자 3명 멘토링"
            />
          </div>

          <HStack hAlign="between" vAlign="end" gap={2} wrap="wrap">
            <HStack gap={2} wrap="wrap" vAlign="end" style={{flex: 1}}>
              <Selector
                label="역량 축 (선택)"
                size="sm"
                width={220}
                value={arcAxisId}
                onChange={(v) => setArcAxisId(v || '')}
                options={[
                  {value: '', label: '미분류 (추후 배정 가능)'},
                  ...competencyAxes.map((ax) => ({value: ax.id, label: ax.label})),
                ]}
              />
              {arcAxisId && (
                <Selector
                  label="빌드업 단계"
                  size="sm"
                  width={150}
                  value={String(arcStage)}
                  onChange={(v) => v !== null && setArcStage(Number(v) as BuildupStage)}
                  options={BUILDUP_STAGE_META.map((st) => ({
                    value: String(st.stage),
                    label: st.label,
                  }))}
                />
              )}
            </HStack>
            <Button label="+ 아카이브 저장" variant="primary" onClick={handleAddArchive} />
          </HStack>

          {arcLiveLint && (
            <Banner
              status={
                arcLiveLint.score >= 70
                  ? 'success'
                  : arcLiveLint.score >= 45
                    ? 'info'
                    : 'warning'
              }
              title={`정량도 ${arcLiveLint.score}/100 (수치 ${arcLiveLint.hasMetric ? '✅' : '⬜'} · 툴/문서 ${arcLiveLint.hasTool ? '✅' : '⬜'} · 원인/결과 ${arcLiveLint.hasCause ? '✅' : '⬜'})`}
            >
              <Text type="supporting" size="sm">
                {arcLiveLint.tips.length ? arcLiveLint.tips[0] : '우수한 실무 증거 문장입니다.'}
              </Text>
            </Banner>
          )}

          {archiveView === 'techtree' ? (
            <TechTreeBoard onPrefillArchive={handlePrefillFromTechTree} />
          ) : (
            <VStack gap={2}>
              {archive.length === 0 ? (
                <Text type="supporting" color="secondary" size="sm">
                  아직 기록된 경험이 없습니다. 방학 전시회(SEMICON)·무료 온라인 강좌·실험 계측 기록부터 1줄씩 쌓아두세요.
                </Text>
              ) : (
                archive.map((item) => {
                  const linkedDraft = starVault.find(
                    (v) => String(v.sourceArchiveId) === String(item.id),
                  );
                  const linkedCnt = starVault.filter(
                    (v) => String(v.sourceArchiveId) === String(item.id),
                  ).length;
                  const ttl = computeLanguageTtlInfo(item);
                  const lint = lintEngineeringText(`${item.title} ${item.detail || ''}`, item.tools || []);
                  const matchedAxis = item.techTree?.competencyAxis
                    ? competencyAxes.find((ax) => ax.id === item.techTree?.competencyAxis)
                    : undefined;
                  const stageMeta =
                    matchedAxis && item.techTree?.buildupStage !== undefined
                      ? getStageMeta(item.techTree.buildupStage)
                      : null;

                  return (
                    <Card key={String(item.id)} padding={3} variant="muted">
                      <HStack hAlign="between" vAlign="start" gap={2}>
                        <VStack gap={1}>
                          <div className="os-chip-row">
                            <Badge label={item.category} variant="purple" />
                            <Badge label={item.date} variant="neutral" />
                            {matchedAxis && stageMeta ? (
                              <Badge
                                label={`🌳 ${matchedAxis.label} · ${stageMeta.shortLabel}`}
                                variant={stageMeta.stage === 3 ? 'success' : 'teal'}
                              />
                            ) : (
                              <Button
                                label="🌳 테크트리 배정"
                                size="sm"
                                variant="ghost"
                                onClick={() => setArchiveView('techtree')}
                              />
                            )}
                            <Badge
                              label={`정량도 ${lint.score}점`}
                              variant={lint.score >= 70 ? 'success' : lint.score >= 45 ? 'warning' : 'neutral'}
                            />
                            {ttl && (
                              <Badge
                                label={
                                  ttl.remDays < 0
                                    ? `만료됨 (${ttl.expYmd})`
                                    : `유효 ~${ttl.expYmd} (D-${ttl.remDays})`
                                }
                                variant={ttl.remDays < 0 ? 'error' : ttl.remDays <= 180 ? 'warning' : 'success'}
                              />
                            )}
                            {item.tools?.slice(0, 5).map((t) => (
                              <Badge key={t} label={`🔧 ${t}`} variant="neutral" />
                            ))}
                            {linkedCnt > 0 && (
                              <Button
                                label={`✍️ STAR 초안 ${linkedCnt}건`}
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setActiveTab('ai');
                                  if (linkedDraft) {
                                    setStarEditState({open: true, draftId: linkedDraft.id});
                                  }
                                }}
                              />
                            )}
                          </div>
                          <Text type="body" weight="bold" size="base">
                            {item.title}
                          </Text>
                          {item.detail && (
                            <Text type="supporting" color="secondary" size="sm">
                              {item.detail}
                            </Text>
                          )}
                          {lint.tips.length > 0 && lint.score < 70 && (
                            <Text type="supporting" color="secondary" size="sm">
                              💡 {lint.tips[0]}
                            </Text>
                          )}
                        </VStack>
                        <Button
                          label="✕"
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteArchiveItem(item.id)}
                        />
                      </HStack>
                    </Card>
                  );
                })
              )}
            </VStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
