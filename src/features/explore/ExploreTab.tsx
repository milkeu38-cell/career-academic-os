import {startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {DualAiBridgeModal} from '../../components/modals/DualAiBridgeModal';
import {
  getJobCourseReadiness,
  getJobLabKeyword,
  getLabExploreMatch,
} from '../../core/diagnosisEngine';
import {cleanMetricText, copyToClipboard} from '../../core/utils';
import {
  COMPANY_COMPARE,
  EXPLORE_TRACKS_2ND,
  JOBS,
  VALUE_CHAIN_COMPANIES,
} from '../../data/careers';
import {SEJONG_LABS} from '../../data/labs_29';
import {
  useAcademicState,
  useDiagnosedJobs,
  useFeedActions,
  useFeedState,
  usePortfolioActions,
  useUiActions,
  useUiState,
  useUnifiedProfileBlock,
} from '../../state/CareerOsContext';
import type {
  ExploreSubTabId,
  Job,
  ResearchMemoEntry,
  ValueChainCompany,
} from '../../types/domain';
import {buildCatchInterviewSearchUrl} from '../../utils/careerHubHelpers';
import {buildResearchMemoPrompt, parseResearchMemoJson} from '../../utils/dualAiParser';
import {useScrollToHighlightedEntity} from '../../utils/useEntityHighlight';

function getCompanyBridgeTarget(v: ValueChainCompany): {
  labKw: string;
  courseSearch: string;
  label: string;
} {
  const hay = `${v.stage} ${v.products} ${v.roles} ${v.careerNote}`.toLowerCase();
  if (/(광학|노광|레이저|검사|디스플레이|카메라)/.test(hay)) {
    return {labKw: '광학', courseSearch: '광학', label: '광학 연구실'};
  }
  if (/(emc|인증|규격|전장|방산|레이더|안테나|전력|rf)/.test(hay)) {
    return {labKw: 'EMC', courseSearch: '전자기', label: 'EMC/전장 연구실'};
  }
  if (/(계측|아날로그|회로|오실로스코프|pmic|fae)/.test(hay)) {
    return {labKw: '회로', courseSearch: '전자회로', label: '회로 연구실'};
  }
  return {labKw: '소자', courseSearch: '물리전자', label: '반도체 연구실'};
}

const JOB_FILTERS = [
  {id: 'all', label: '전체'},
  {id: 'lowmath', label: '📉 수학 낮음'},
  {id: 'hum', label: '🤝 문과·소통 강점'},
  {id: 'nocode', label: '🚫 코딩 최소화'},
  {id: 'field', label: '🏭 현장·장비'},
  {id: 'bachelor', label: '🎓 학사 주력'},
  {id: 'semi', label: '💎 반도체·장비'},
  {id: 'hw', label: '⚙️ 전장·방산·전력'},
  {id: 'ict', label: '📡 통신·보안'},
  {id: 'biz', label: '🤝 FAE·영업·SCM·공공'},
  {id: 'sw', label: '💻 설계·임베디드·AI'},
];

const VC_FILTERS = [
  {id: 'all', label: '전체 (28)'},
  {id: '외국계 장비 5대장', label: '🌍 외국계 장비 5대장'},
  {id: '계측·아날로그 FAE', label: '🤝 계측·아날로그 FAE'},
  {id: '국내 소부장 1티어', label: '🔧 국내 소부장 1티어'},
  {id: '종합반도체·OSAT', label: '💎 종합반도체·OSAT'},
  {id: '전장·방산·전력·인증', label: '⚡ 전장·방산·전력·인증'},
];

const renderDots = (score: number, max = 5) => {
  const n = Math.max(1, Math.min(max, Number(score) || 1));
  return '●'.repeat(n) + '○'.repeat(max - n);
};

export function ExploreTab() {
  const {exploreSubTab, labSearch, companySearch, jobSearch, highlightedEntity} = useUiState();
  const {
    setExploreSubTab,
    setIsProfileOpen,
    setLabSearch,
    setCompanySearch,
    setJobSearch,
    setMailModalLabId,
    triggerPrintCv,
    navigateTo,
    publishIntent,
    showNotice,
  } = useUiActions();
  const {profile, labBookmarks} = useFeedState();
  const {setExploreVote, toggleLabBookmark, updateProfile} = useFeedActions();
  const {addArchiveItem} = usePortfolioActions();
  const {allCourses, grades} = useAcademicState();
  const diagnosedJobs = useDiagnosedJobs();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  useScrollToHighlightedEntity(highlightedEntity);

  const [jobFilter, setJobFilter] = useState('all');

  const [cmp1, setCmp1] = useState('cmp-fae');
  const [cmp2, setCmp2] = useState('cmp-cqe');
  const [cmp3, setCmp3] = useState('cmp-asml');

  const [vcFilter, setVcFilter] = useState('all');
  const [labFilter, setLabFilter] = useState('recommended');

  useEffect(() => {
    if (!highlightedEntity) return;
    if (highlightedEntity.entityType === 'lab') setLabFilter('all');
    else if (highlightedEntity.entityType === 'company') setVcFilter('all');
    else if (highlightedEntity.entityType === 'job') setJobFilter('all');
  }, [highlightedEntity]);

  const deferredJobSearch = useDeferredValue(jobSearch);
  const deferredVcSearch = useDeferredValue(companySearch);
  const deferredLabSearch = useDeferredValue(labSearch);

  // Dual AI Research Memo Modal target (company or lab)
  const [researchTarget, setResearchTarget] = useState<{
    targetId: string;
    targetType: 'company' | 'lab';
    targetName: string;
    contextInfo: string;
  } | null>(null);

  const researchMemos = profile.researchMemos || {};

  const handleSaveResearchMemo = (memo: ResearchMemoEntry) => {
    updateProfile({
      researchMemos: {
        ...researchMemos,
        [memo.targetId]: memo,
      },
    });
    showNotice(`"${memo.targetName}" 심층 분석 메모를 저장했습니다.`, 'success');
  };

  const cFull =
    profile.codingPref === 'low'
      ? '코딩 비선호'
      : profile.codingPref === 'mid'
        ? '파이썬 기초'
        : 'SW/설계 선호';
  const mFull =
    profile.mathPref === 'low'
      ? '수학 최소화'
      : profile.mathPref === 'mid'
        ? '기초 수식'
        : '심화 수식';
  const wFull =
    profile.workStyle === 'people'
      ? '소통·기획·영업'
      : profile.workStyle === 'field'
        ? '현장·장비'
        : '사무·설계';

  const likedCnt = Object.values(profile.exploreVotes).filter((v) => v === 'like').length;
  const skippedCnt = Object.values(profile.exploreVotes).filter((v) => v === 'skip').length;

  // Filtered Jobs
  const groupedJobs = useMemo(() => {
    const kw = deferredJobSearch.trim().toLowerCase();
    const matched = JOBS.filter((j) => {
      const okF = jobFilter === 'all' || j.tags.includes(jobFilter);
      const hay = `${j.fieldGroup} ${j.category} ${j.title} ${j.companies} ${j.summary} ${j.subjects} ${j.specs} ${j.mathLabel}`.toLowerCase();
      return okF && (!kw || hay.includes(kw));
    });
    const groups: Record<string, Job[]> = {};
    matched.forEach((j) => {
      (groups[j.fieldGroup] ||= []).push(j);
    });
    return {groups, total: matched.length, groupCount: Object.keys(groups).length};
  }, [deferredJobSearch, jobFilter]);

  // Company Compare
  const compared = useMemo(
    () =>
      [cmp1, cmp2, cmp3]
        .map((id) => COMPANY_COMPARE.find((c) => c.id === id))
        .filter(Boolean),
    [cmp1, cmp2, cmp3],
  );

  // Value Chain
  const groupedVc = useMemo(() => {
    const kw = deferredVcSearch.trim().toLowerCase();
    const matched = VALUE_CHAIN_COMPANIES.filter((v) => {
      const stageOk = vcFilter === 'all' || v.stage === vcFilter;
      const hay = `${v.stage} ${v.company} ${v.tier} ${v.products} ${v.roles} ${v.location} ${v.careerNote}`.toLowerCase();
      return stageOk && (!kw || hay.includes(kw));
    });
    const groups: Record<string, ValueChainCompany[]> = {};
    matched.forEach((v) => {
      (groups[v.stage] ||= []).push(v);
    });
    return {groups, total: matched.length};
  }, [deferredVcSearch, vcFilter]);

  // Filtered Labs
  const filteredLabs = useMemo(() => {
    const kw = deferredLabSearch.trim().toLowerCase();
    const matchesKw = (lab: (typeof SEJONG_LABS)[number]) =>
      !kw ||
      `${lab.prof} ${lab.office} ${lab.phone} ${lab.email} ${lab.track} ${lab.targetJobs} ${lab.research} ${lab.why}`
        .toLowerCase()
        .includes(kw);

    return SEJONG_LABS.filter((lab) => {
      let ok = true;
      if (labFilter === 'recommended') ok = lab.group === 'recommended' || lab.recommended;
      else if (labFilter === 'comm' || labFilter === 'other') ok = lab.group === labFilter;
      else if (labFilter === 'bookmarked') ok = labBookmarks.includes(lab.id);
      else if (labFilter !== 'all') ok = lab.filterTags.includes(labFilter);
      return ok && matchesKw(lab);
    })
      .map((lab, idx) => ({
        lab,
        idx,
        isBm: labBookmarks.includes(lab.id),
        exploreMatches: getLabExploreMatch(lab, profile.exploreVotes, EXPLORE_TRACKS_2ND),
      }))
      .sort(
        (a, b) =>
          (b.isBm ? 1 : 0) - (a.isBm ? 1 : 0) ||
          b.exploreMatches.length - a.exploreMatches.length ||
          a.idx - b.idx,
      );
  }, [deferredLabSearch, labFilter, labBookmarks, profile.exploreVotes]);

  const anyLabMatch = useMemo(() => {
    const kw = deferredLabSearch.trim().toLowerCase();
    if (!kw) return 0;
    return SEJONG_LABS.filter((lab) =>
      `${lab.prof} ${lab.office} ${lab.phone} ${lab.email} ${lab.track} ${lab.targetJobs} ${lab.research} ${lab.why}`
        .toLowerCase()
        .includes(kw),
    ).length;
  }, [deferredLabSearch]);

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
        <div className="os-seg-scroll">
          <SegmentedControl
            label="진로 탐색 하위 메뉴"
            size="sm"
            value={exploreSubTab}
            onChange={(v) => setExploreSubTab(v as ExploreSubTabId)}
          >
            <SegmentedControlItem value="diag" label="🎯 3축 진단 & 소거법" />
            <SegmentedControlItem value="jobs" label="🗺️ 세부 직무 (40)" />
            <SegmentedControlItem value="compare" label="⚖️ 기업 비교 · 28사" />
            <SegmentedControlItem value="labs" label="🔬 교수님 연구실 (29명)" />
          </SegmentedControl>
        </div>
        <Button label="⚙️ 성향·스펙 수정" size="sm" onClick={() => setIsProfileOpen(true)} />
      </HStack>

      {exploreSubTab === 'diag' && (
        <VStack gap={4}>
          <Card padding={3} variant="muted">
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Badge label="내 성향 기준" variant="purple" />
                <Text type="body" weight="bold" size="sm">
                  {cFull} · {mFull} · {wFull} · {profile.grade}학년 (학점 {profile.gpa})
                </Text>
              </HStack>
              <Button
                label="✏️ 성향/스펙 조건 바꾸기"
                size="sm"
                variant="primary"
                onClick={() => setIsProfileOpen(true)}
              />
            </HStack>
          </Card>

          <Card padding={5} elevation="low">
            <Collapsible
              defaultIsOpen
              trigger={
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Heading level={2}>🎯 6대 유망 직무군 맛보기 &amp; 소거법 보드</Heading>
                  <Badge label={`❤️ 관심 ${likedCnt} · ❌ 소거 ${skippedCnt} / 6`} variant="purple" />
                </HStack>
              }
            >
              <VStack gap={3} paddingBlockStart={3}>
                <Text type="supporting" color="secondary" size="sm">
                  싫은 분야(<strong>❌ 제외</strong>)부터 걸러내고 알아볼 분야(<strong>❤️ 관심</strong>) 2~3개를 선택하면 TOP 5 진단과 수강 TOP 10에 즉시 반영됩니다.
                </Text>
                <div className="os-grid-3x2">
                  {EXPLORE_TRACKS_2ND.map((t) => {
                    const vote = profile.exploreVotes[t.id];
                    return (
                      <Card
                        key={t.id}
                        padding={4}
                        variant={vote === 'like' ? 'teal' : vote === 'hold' ? 'orange' : 'default'}
                      >
                        <div className={vote === 'skip' ? 'os-vote-active-skip' : undefined}>
                          <VStack gap={2}>
                            <VStack gap={0.5}>
                              <Text type="body" weight="bold" size="base">
                                {t.title}
                              </Text>
                              <Text type="supporting" color="secondary" size="sm">
                                {t.tagline}
                              </Text>
                            </VStack>
                            <div className="os-chip-row">
                              <Button
                                label="❤️ 관심"
                                size="sm"
                                variant={vote === 'like' ? 'primary' : 'secondary'}
                                onClick={() => setExploreVote(t.id, 'like')}
                              />
                              <Button
                                label="🤔 보류"
                                size="sm"
                                variant={vote === 'hold' ? 'primary' : 'secondary'}
                                onClick={() => setExploreVote(t.id, 'hold')}
                              />
                              <Button
                                label="❌ 제외"
                                size="sm"
                                variant={vote === 'skip' ? 'destructive' : 'secondary'}
                                onClick={() => setExploreVote(t.id, 'skip')}
                              />
                            </div>
                            <div className="os-chip-row">
                              <Badge label={`📉 수학 ${renderDots(t.mathScore)}`} variant="neutral" />
                              <Badge label={`💻 코딩 ${renderDots(t.codingScore)}`} variant="neutral" />
                              <Badge label={`🤝 소통 ${renderDots(t.peopleScore)}`} variant="purple" />
                            </div>
                            <Collapsible
                              defaultIsOpen={false}
                              trigger={
                                <Text type="supporting" weight="bold" size="sm">
                                  🔍 하루 일과 · 찰떡/주의 성향 · 2학년 체험 미션
                                </Text>
                              }
                            >
                              <VStack gap={1.5} paddingBlockStart={2}>
                                {t.dayInLife.map((line) => (
                                  <Text key={line} type="supporting" size="sm">
                                    • {line}
                                  </Text>
                                ))}
                                <Text type="supporting" size="sm">
                                  <strong>✅ 잘 맞는 성향:</strong> {t.fitIf}
                                </Text>
                                <Text type="supporting" size="sm">
                                  <strong>⚠️ 안 맞을 수 있는 경우:</strong> {t.avoidIf}
                                </Text>
                                <Banner status="success" title="🧪 2학년 1주 체험 미션">
                                  <Text type="supporting" size="sm">
                                    {t.tryMission2nd}
                                  </Text>
                                </Banner>
                                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                                  <Text type="supporting" color="secondary" size="sm">
                                    <strong>대표:</strong> {t.keyCompanies}
                                  </Text>
                                  <Button
                                    label="세부 직무 ↗"
                                    size="sm"
                                    onClick={() => setExploreSubTab('jobs')}
                                  />
                                </HStack>
                              </VStack>
                            </Collapsible>
                          </VStack>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </VStack>
            </Collapsible>
          </Card>

          <Card padding={5} elevation="low">
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                <Heading level={2}>📊 3축(코딩·수학·소통) 맞춤 직무 진단 TOP 5</Heading>
                <Badge label={`전체 ${JOBS.length}직무 실시간 계산`} variant="neutral" />
              </HStack>
              <VStack gap={3}>
                {diagnosedJobs.slice(0, 5).map((job, idx) => (
                  <Card key={job.id} padding={4} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
                        <VStack gap={0.5}>
                          <Text type="supporting" color="secondary" size="sm" weight="bold">
                            추천 {idx + 1}순위 • {job.category}
                          </Text>
                          <Heading level={3}>{job.title}</Heading>
                        </VStack>
                        <Badge
                          label={`적합도 ${job.score}%`}
                          variant={job.score >= 80 ? 'success' : 'purple'}
                        />
                      </HStack>
                      <Text type="body" size="sm">
                        {job.summary}
                      </Text>
                      <div className="os-grid-3">
                        <Card padding={2}>
                          <div className="os-metric-kv">
                            <Text type="supporting" color="secondary" size="sm">
                              코딩 부담
                            </Text>
                            <Text type="body" weight="bold" size="sm">
                              {cleanMetricText(job.codingLabel)}
                            </Text>
                          </div>
                        </Card>
                        <Card padding={2}>
                          <div className="os-metric-kv">
                            <Text type="supporting" color="secondary" size="sm">
                              수학·수식 부담
                            </Text>
                            <Text type="body" weight="bold" size="sm">
                              {cleanMetricText(job.mathLabel)}
                            </Text>
                          </div>
                        </Card>
                        <Card padding={2}>
                          <div className="os-metric-kv">
                            <Text type="supporting" color="secondary" size="sm">
                              학사 진입
                            </Text>
                            <Text type="body" weight="bold" size="sm">
                              {cleanMetricText(job.bachelorFriendly)}
                            </Text>
                          </div>
                        </Card>
                      </div>
                      <Banner status="info" title="기업 · 과목 매칭 요약">
                        <VStack gap={1}>
                          <Text type="supporting" size="sm">
                            <strong>🏢 현실 도전 기업:</strong> {job.companies}
                          </Text>
                          <Text type="supporting" size="sm">
                            <strong>📚 추천 핵심 과목:</strong> {job.subjects}
                            {job.cr.total > 0
                              ? ` (이수 ${job.cr.earned.length}/${job.cr.total}${job.cr.planned.length ? ` · 예정 +${job.cr.planned.length}` : ''})`
                              : ''}
                          </Text>
                          {job.reasons.length > 0 && (
                            <Text type="supporting" size="sm">
                              <strong>💡 강점:</strong> {job.reasons.join(' · ')}
                            </Text>
                          )}
                        </VStack>
                      </Banner>
                      {job.gaps.length > 0 && (
                        <Banner status="warning" title="보완 과제 (Gap)">
                          <VStack gap={0.5}>
                            {job.gaps.map((g) => (
                              <Text key={g} type="supporting" size="sm">
                                • {g}
                              </Text>
                            ))}
                          </VStack>
                        </Banner>
                      )}
                    </VStack>
                  </Card>
                ))}
              </VStack>
            </VStack>
          </Card>
        </VStack>
      )}

      {exploreSubTab === 'jobs' && (
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Heading level={2}>🗺️ 전자공학 전체 직무 백과</Heading>
                  <Badge
                    label={`${groupedJobs.groupCount}대 분야 · ${groupedJobs.total}직무`}
                    variant="purple"
                  />
                </HStack>
                <Text type="supporting" color="secondary" size="sm">
                  기술영업(TSE)·FAE·고객품질(CQE)·기술구매(SCM)·규격인증·장비·공정·전장·방산·설계 40대 실전 직무
                </Text>
              </VStack>
            </HStack>

            <TextInput
              label="직무 검색"
              isLabelHidden
              startIcon="search"
              hasClear
              value={jobSearch}
              onChange={setJobSearch}
              placeholder="직무명·기업명·과목 검색 (예: 기술영업, CQE, 구매, KTC, ASML, TI...)"
            />

            <div className="os-chip-row">
              {JOB_FILTERS.map((f) => (
                <Button
                  key={f.id}
                  label={f.label}
                  size="sm"
                  variant={jobFilter === f.id ? 'primary' : 'secondary'}
                  onClick={() => setJobFilter(f.id)}
                />
              ))}
            </div>

            {groupedJobs.total === 0 ? (
              <Text type="supporting" color="secondary" size="sm">
                검색·필터 조건과 일치하는 직무가 없습니다.
              </Text>
            ) : (
              <VStack gap={4}>
                {Object.entries(groupedJobs.groups).map(([groupName, items]) => (
                  <VStack key={groupName} gap={2}>
                    <HStack gap={2} vAlign="center">
                      <Heading level={3}>{groupName}</Heading>
                      <Badge label={String(items.length)} variant="neutral" />
                    </HStack>
                    <VStack gap={2}>
                      {items.map((job) => {
                        const cr = getJobCourseReadiness(job, allCourses, grades);
                        const labKw = getJobLabKeyword(job);
                        const vote = job.exploreGroup
                          ? profile.exploreVotes[job.exploreGroup]
                          : undefined;
                        return (
                          <div
                            key={job.id}
                            data-entity-id={job.id}
                            className={highlightedEntity?.entityId === job.id ? 'os-focus-highlight' : undefined}
                          >
                            <Card padding={4} variant="muted">
                              <div className={vote === 'skip' ? 'os-vote-active-skip' : undefined}>
                              <VStack gap={2}>
                                <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
                                  <VStack gap={0.5}>
                                    <Text type="supporting" color="secondary" size="sm">
                                      {job.category}
                                    </Text>
                                    <Heading level={4}>{job.title}</Heading>
                                  </VStack>
                                  <HStack gap={1.5} wrap="wrap">
                                    {labKw && (
                                      <Button
                                        label={`🔬 연구실(${labKw})`}
                                        size="sm"
                                        onClick={() => {
                                          setLabSearch(labKw);
                                          setLabFilter('all');
                                          setExploreSubTab('labs');
                                        }}
                                      />
                                    )}
                                    <Button
                                      label="📚 교과목 ↗"
                                      size="sm"
                                      onClick={() => navigateTo('academy', 'courses')}
                                    />
                                  </HStack>
                                </HStack>
                                <div className="os-chip-row">
                                  <Badge
                                    label={`수학: ${cleanMetricText(job.mathLabel)}`}
                                    variant={
                                      job.mathLevel === 'low'
                                        ? 'success'
                                        : job.mathLevel === 'high'
                                          ? 'error'
                                          : 'neutral'
                                    }
                                  />
                                  {job.bizFit === 'high' && (
                                    <Badge label="🤝 문과·소통 강점" variant="purple" />
                                  )}
                                  <Badge
                                    label={`코딩: ${cleanMetricText(job.codingLabel)}`}
                                    variant="neutral"
                                  />
                                  <Badge label={`AI 위험: ${job.aiRisk}`} variant="neutral" />
                                  <Badge
                                    label={`권장 ${job.minGpa.toFixed(1)}+`}
                                    variant="neutral"
                                  />
                                  {cr.total > 0 && (
                                    <Badge
                                      label={`📚 과목 ${cr.earned.length}/${cr.total}${cr.planned.length ? ` (+${cr.planned.length})` : ''}`}
                                      variant={
                                        cr.earned.length + cr.planned.length >=
                                        Math.ceil(cr.total * 0.5)
                                          ? 'success'
                                          : 'neutral'
                                      }
                                    />
                                  )}
                                  {vote === 'like' && <Badge label="❤️ 관심군" variant="success" />}
                                  {vote === 'skip' && <Badge label="❌ 소거됨" variant="neutral" />}
                                </div>
                                <Text type="body" size="sm">
                                  {job.summary}
                                </Text>
                                <Text type="supporting" color="secondary" size="sm">
                                  <strong>🏢 대표 기업:</strong> {job.companies}
                                  <br />
                                  <strong>🎯 요구 스펙:</strong> {job.specs}
                                  <br />
                                  <strong>📚 추천 과목:</strong> {job.subjects}
                                </Text>
                              </VStack>
                            </div>
                            </Card>
                          </div>
                        );
                      })}
                    </VStack>
                  </VStack>
                ))}
              </VStack>
            )}
          </VStack>
        </Card>
      )}

      {exploreSubTab === 'compare' && (
        <VStack gap={4}>
          <Card padding={5} elevation="low">
            <VStack gap={3}>
              <VStack gap={0.5}>
                <Heading level={2}>⚖️ 타겟 기업 · 직무 1:1 현실 비교 (10대 대표 트랙)</Heading>
                <Text type="supporting" color="secondary" size="sm">
                  초봉·근무지·방진복/교대·코딩 비중·영어·합격 컷을 나란히 비교합니다.
                </Text>
              </VStack>
              <div className="os-grid-3">
                <Selector
                  label="비교 대상 A"
                  value={cmp1}
                  onChange={(v) => v && setCmp1(v)}
                  options={COMPANY_COMPARE.map((c) => ({
                    value: c.id,
                    label: `${c.company} — ${c.role}`,
                  }))}
                />
                <Selector
                  label="비교 대상 B"
                  value={cmp2}
                  onChange={(v) => v && setCmp2(v)}
                  options={COMPANY_COMPARE.map((c) => ({
                    value: c.id,
                    label: `${c.company} — ${c.role}`,
                  }))}
                />
                <Selector
                  label="비교 대상 C (선택)"
                  value={cmp3}
                  onChange={(v) => v && setCmp3(v)}
                  options={[
                    {value: 'none', label: '(선택 안 함 — 1:1 비교)'},
                    ...COMPANY_COMPARE.map((c) => ({
                      value: c.id,
                      label: `${c.company} — ${c.role}`,
                    })),
                  ]}
                />
              </div>

              {compared.length > 0 && (
                <div className="os-table-scroll">
                  <table className="os-raw-table">
                    <thead>
                      <tr>
                        <th style={{minWidth: '120px'}}>비교 항목</th>
                        {compared.map((c) => (
                          <th key={c!.id} style={{minWidth: '200px'}}>
                            <Text type="label" weight="bold" size="sm">
                              {c!.company}
                            </Text>
                            <br />
                            <Text type="supporting" color="secondary" size="sm">
                              {c!.role}
                            </Text>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ['핵심 포지션', 'badge'],
                          ['💰 초봉/보상', 'salary'],
                          ['📍 실제 근무지', 'location'],
                          ['🏭 근무 환경', 'workEnv'],
                          ['💻 코딩 비중', 'coding'],
                          ['🗣️ 영어 중요도', 'english'],
                          ['🎯 학사 합격 컷', 'bachelorCut'],
                          ['🛡️ AI 대체 위험', 'aiSafety'],
                          ['✅ 최대 강점', 'pros'],
                          ['⚠️ 현실 단점', 'cons'],
                        ] as const
                      ).map(([label, key]) => (
                        <tr key={key}>
                          <td>
                            <Text type="label" weight="bold" size="sm">
                              {label}
                            </Text>
                          </td>
                          {compared.map((c) => (
                            <td key={`${c!.id}-${key}`}>{c![key]}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </VStack>
          </Card>

          <Card padding={5} elevation="low">
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                <VStack gap={0.5}>
                  <Heading level={2}>🌐 소부장 · 외국계 · 계측 · 전력 · 인증 28개사 밸류체인 지도</Heading>
                  <Text type="supporting" color="secondary" size="sm">
                    비코딩·저수학·문과형 공대생이 고연봉·고워라밸로 진출하는 핵심 기업 지형도
                  </Text>
                </VStack>
                <Badge
                  label={`${groupedVc.total} / ${VALUE_CHAIN_COMPANIES.length}개사`}
                  variant="purple"
                />
              </HStack>

              <TextInput
                label="밸류체인 기업 검색"
                isLabelHidden
                startIcon="search"
                hasClear
                value={companySearch}
                onChange={setCompanySearch}
                placeholder="기업명·제품·직무·지역 검색 (예: ASML, TI, 키사이트, 판교, 기술영업, CQE...)"
              />

              <div className="os-chip-row">
                {VC_FILTERS.map((f) => (
                  <Button
                    key={f.id}
                    label={f.label}
                    size="sm"
                    variant={vcFilter === f.id ? 'primary' : 'secondary'}
                    onClick={() => startTransition(() => setVcFilter(f.id))}
                  />
                ))}
              </div>

              {Object.entries(groupedVc.groups).map(([stage, items]) => (
                <VStack key={stage} gap={2}>
                  <HStack gap={2} vAlign="center">
                    <Heading level={3}>{stage}</Heading>
                    <Badge label={String(items.length)} variant="neutral" />
                  </HStack>
                  <div className="os-grid-cards">
                    {items.map((v) => {
                      const kw = v.company.split(/[(\s·]/)[0].trim();
                      const bridge = getCompanyBridgeTarget(v);
                      const catchHref = buildCatchInterviewSearchUrl(v.company);
                      const savedMemo = researchMemos[v.id];
                      const isHl = highlightedEntity?.entityId === v.id;

                      return (
                        <div
                          key={v.id}
                          data-entity-id={v.id}
                          className={isHl ? 'os-focus-highlight' : undefined}
                        >
                          <Card padding={3} variant={savedMemo ? 'teal' : 'muted'}>
                            <VStack gap={1.5}>
                              <HStack hAlign="between" vAlign="start" gap={2}>
                                <VStack gap={0.5}>
                                  <Text type="body" weight="bold" size="base">
                                    {v.company}
                                  </Text>
                                  <Text type="supporting" color="secondary" size="sm">
                                    {v.tier}
                                  </Text>
                                </VStack>
                                {savedMemo && <Badge label="✨ Pro 메모" variant="success" />}
                              </HStack>
                              <div className="os-chip-row">
                                <Badge
                                  label={`수학: ${v.mathLoad}`}
                                  variant={v.mathLoad.includes('낮음') ? 'success' : 'warning'}
                                />
                                <Badge label={`영어: ${v.english}`} variant="neutral" />
                                <Badge label={`📍 ${v.location}`} variant="neutral" />
                              </div>
                              <Text type="supporting" size="sm">
                                <strong>주력 제품:</strong> {v.products}
                                <br />
                                <strong>진입 직무:</strong> {v.roles}
                              </Text>
                              <Text type="supporting" color="secondary" size="sm">
                                💡 {v.careerNote}
                              </Text>

                              {/* Cross-tab deep links + Catch + Dual AI Research Memo */}
                              <div className="os-chip-row os-no-print">
                                <Button
                                  label="📢 관련 공고"
                                  size="sm"
                                  variant="primary"
                                  onClick={() =>
                                    publishIntent({
                                      tab: 'activity',
                                      searchQuery: kw,
                                      activityEligibility: 'all',
                                    })
                                  }
                                />
                                <Button
                                  label={`🔬 ${bridge.label}`}
                                  size="sm"
                                  onClick={() => {
                                    setLabFilter('all');
                                    publishIntent({
                                      tab: 'explore',
                                      subTab: 'labs',
                                      searchQuery: bridge.labKw,
                                    });
                                  }}
                                />
                                <Button
                                  label="📚 관련 과목"
                                  size="sm"
                                  onClick={() =>
                                    publishIntent({
                                      tab: 'academy',
                                      subTab: 'courses',
                                      searchQuery: bridge.courseSearch,
                                    })
                                  }
                                />
                                <Button
                                  label="💬 캐치 면접후기 ↗"
                                  size="sm"
                                  href={catchHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                                <Button
                                  label={savedMemo ? '✨ 메모 갱신' : '✨ Pro 분석'}
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setResearchTarget({
                                      targetId: v.id,
                                      targetType: 'company',
                                      targetName: v.company,
                                      contextInfo: `밸류체인 단계: ${v.stage}\n위상: ${v.tier}\n주력 제품: ${v.products}\n진입 직무: ${v.roles}\n근무지: ${v.location}\n수학부담: ${v.mathLoad} / 영어: ${v.english}\n전략 메모: ${v.careerNote}`,
                                    })
                                  }
                                />
                              </div>

                              {savedMemo && (
                                <Collapsible
                                  defaultIsOpen={false}
                                  trigger={
                                    <Text type="supporting" weight="bold" size="sm">
                                      📝 저장된 심층 분석 메모 보기 ({savedMemo.updatedAt.slice(0, 10)})
                                    </Text>
                                  }
                                >
                                  <VStack gap={1} paddingBlockStart={2}>
                                    <Text type="supporting" size="sm">
                                      {savedMemo.summary}
                                    </Text>
                                    {savedMemo.keyInsights.map((ins, i) => (
                                      <Text key={i} type="supporting" color="secondary" size="sm">
                                        • {ins}
                                      </Text>
                                    ))}
                                    {savedMemo.interviewTips.length > 0 && (
                                      <Text type="supporting" size="sm">
                                        <strong>면접 팁:</strong> {savedMemo.interviewTips.join(' / ')}
                                      </Text>
                                    )}
                                  </VStack>
                                </Collapsible>
                              )}
                            </VStack>
                          </Card>
                        </div>
                      );
                    })}
                  </div>
                </VStack>
              ))}
            </VStack>
          </Card>
        </VStack>
      )}

      {exploreSubTab === 'labs' && (
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Heading level={2}>🔬 전공 교수님 연구실 매칭</Heading>
                  <Badge label={`전체 ${SEJONG_LABS.length}명`} variant="purple" />
                </HStack>
                <Text type="supporting" color="secondary" size="sm">
                  공식 등록 교수 29명 전수 DB · 2학년 2학기 말~3학년 초 학부연구생 컨택 및 1-Page CV 출력 지원
                </Text>
              </VStack>
              <Link
                href="https://dept.sejong.ac.kr/aixee/intro/professor.do"
                isExternalLink
                size="sm"
              >
                공식 교수소개 ↗
              </Link>
            </HStack>

            <TextInput
              label="연구실 검색"
              isLabelHidden
              startIcon="search"
              hasClear
              value={labSearch}
              onChange={setLabSearch}
              placeholder="교수명·연구분야·타겟기업 검색 (예: 레이저, EMC, 태양전지, 레이더, SoC...)"
            />

            <div className="os-chip-row">
              {[
                {
                  id: 'recommended',
                  label: `⭐ 내 타겟 추천 (${SEJONG_LABS.filter((l) => l.group === 'recommended' || l.recommended).length})`,
                },
                {id: 'all', label: `전체 교수진 (${SEJONG_LABS.length})`},
                {id: '광학', label: '🔭 광학/레이저'},
                {id: '소자', label: '🔬 반도체/회로'},
                {id: 'EMC', label: '📡 EMC/레이더/로봇'},
                {
                  id: 'comm',
                  label: `📶 통신/신호 (${SEJONG_LABS.filter((l) => l.group === 'comm').length})`,
                },
                {
                  id: 'other',
                  label: `ℹ️ 미기재/명예 (${SEJONG_LABS.filter((l) => l.group === 'other').length})`,
                },
                {
                  id: 'bookmarked',
                  label: `🔖 북마크 (${SEJONG_LABS.filter((l) => labBookmarks.includes(l.id)).length})`,
                },
              ].map((f) => (
                <Button
                  key={f.id}
                  label={f.label}
                  size="sm"
                  variant={labFilter === f.id ? 'primary' : 'secondary'}
                  onClick={() => setLabFilter(f.id)}
                />
              ))}
            </div>

            {filteredLabs.length === 0 ? (
              <Banner status="info" title="조건에 맞는 연구실이 없습니다.">
                {labSearch.trim() && labFilter !== 'all' && anyLabMatch > 0 ? (
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="supporting" size="sm">
                      전체 {SEJONG_LABS.length}명 중 &quot;{labSearch}&quot; 검색 결과 {anyLabMatch}명이 있습니다.
                    </Text>
                    <Button
                      label={`전체 교수진(${SEJONG_LABS.length}명)에서 보기`}
                      size="sm"
                      variant="primary"
                      onClick={() => setLabFilter('all')}
                    />
                  </HStack>
                ) : (
                  <Text type="supporting" size="sm">
                    다른 검색어나 필터를 선택해 주세요.
                  </Text>
                )}
              </Banner>
            ) : (
              <div className="os-grid-cards">
                {filteredLabs.map(({lab, isBm, exploreMatches}) => {
                  const savedLabMemo = researchMemos[lab.id];
                  const isLabHl = highlightedEntity?.entityId === lab.id;
                  return (
                    <div
                      key={lab.id}
                      data-entity-id={lab.id}
                      className={isLabHl ? 'os-focus-highlight' : undefined}
                    >
                      <Card
                        padding={4}
                        variant={isBm ? 'purple' : savedLabMemo ? 'teal' : lab.group === 'recommended' ? 'muted' : 'default'}
                      >
                        <VStack gap={2}>
                      <HStack hAlign="between" vAlign="start" gap={2}>
                        <VStack gap={0.5}>
                          <Heading level={4}>{lab.prof}</Heading>
                          <Text type="supporting" color="secondary" size="sm">
                            📍 {lab.office}
                            {lab.phone && lab.phone !== '-' ? ` · ☎️ ${lab.phone}` : ''}
                          </Text>
                          <Text type="supporting" color="secondary" size="sm">
                            ✉️ {lab.email}
                          </Text>
                        </VStack>
                        <Button
                          label={isBm ? '⭐ 저장' : '☆ 북마크'}
                          size="sm"
                          variant={isBm ? 'primary' : 'secondary'}
                          onClick={() => toggleLabBookmark(lab.id)}
                        />
                      </HStack>

                      <div className="os-chip-row">
                        <Badge
                          label={
                            lab.group === 'recommended'
                              ? '⭐ 추천'
                              : lab.group === 'comm'
                                ? '통신·신호'
                                : '참고/확인'
                          }
                          variant={
                            lab.group === 'recommended'
                              ? 'success'
                              : lab.group === 'comm'
                                ? 'neutral'
                                : 'warning'
                          }
                        />
                        {exploreMatches.length > 0 && (
                          <Badge
                            label={`❤️ ${exploreMatches.slice(0, 2).join('·')}`}
                            variant="success"
                          />
                        )}
                        <Badge label={lab.track} variant="purple" />
                        {lab.group !== 'other' && (
                          <Badge label={lab.targetJobs} variant="neutral" />
                        )}
                      </div>

                      <Text type="body" size="sm">
                        <strong>🔬 연구분야:</strong> {lab.research}
                      </Text>
                      <Text type="supporting" color="secondary" size="sm">
                        💡 {lab.why}
                      </Text>

                      <HStack gap={1.5} wrap="wrap">
                        <Button
                          label={lab.group === 'other' ? '✉️ 문의 메일' : '✉️ 컨택 메일'}
                          size="sm"
                          onClick={() => setMailModalLabId(lab.id)}
                        />
                        <Button
                          label="📄 1-Page CV"
                          size="sm"
                          variant="primary"
                          onClick={() => triggerPrintCv(lab.id)}
                        />
                        <Button
                          label="📋 이메일"
                          size="sm"
                          onClick={async () => {
                            const ok = await copyToClipboard(lab.email);
                            showNotice(
                              ok
                                ? `${lab.prof}님 이메일(${lab.email})을 복사했습니다.`
                                : '클립보드 복사에 실패했습니다.',
                              ok ? 'success' : 'error',
                            );
                          }}
                        />
                        <Button
                          label={savedLabMemo ? '✨ 메모 갱신' : '✨ Pro 분석'}
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setResearchTarget({
                              targetId: lab.id,
                              targetType: 'lab',
                              targetName: `${lab.prof} (${lab.track})`,
                              contextInfo: `교수명: ${lab.prof}\n트랙: ${lab.track}\n연구실: ${lab.office}\n연구분야: ${lab.research}\n연결직무: ${lab.targetJobs}\n선정사유: ${lab.why}`,
                            })
                          }
                        />
                      </HStack>

                      {savedLabMemo && (
                        <Collapsible
                          defaultIsOpen={false}
                          trigger={
                            <Text type="supporting" weight="bold" size="sm">
                              📝 저장된 연구실 심층 메모 ({savedLabMemo.updatedAt.slice(0, 10)})
                            </Text>
                          }
                        >
                          <VStack gap={1} paddingBlockStart={2}>
                            <Text type="supporting" size="sm">
                              {savedLabMemo.summary}
                            </Text>
                            {savedLabMemo.interviewTips.length > 0 && (
                              <Text type="supporting" color="secondary" size="sm">
                                <strong>컨택 질문:</strong> {savedLabMemo.interviewTips.join(' / ')}
                              </Text>
                            )}
                            <HStack hAlign="end">
                              <Button
                                label="아카이브에 역저장"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  addArchiveItem({
                                    category: '학부연구생/인턴',
                                    date: new Date().toISOString().slice(0, 7),
                                    title: `[연구실분석] ${lab.prof}`,
                                    detail: savedLabMemo.summary.slice(0, 120),
                                  });
                                  showNotice('연구실 분석 요약을 홈 아카이브에 저장했습니다.', 'success');
                                }}
                              />
                            </HStack>
                          </VStack>
                        </Collapsible>
                      )}
                        </VStack>
                      </Card>
                    </div>
                  );
                })}
              </div>
            )}
          </VStack>
        </Card>
      )}

      {/* Unified Dual AI Bridge Modal for Company / Lab Deep Research Memo */}
      {researchTarget && (
        <DualAiBridgeModal<ResearchMemoEntry>
          isOpen={Boolean(researchTarget)}
          onClose={() => setResearchTarget(null)}
          title={`✨ ${researchTarget.targetName} 심층 분석 메모 (Dual AI)`}
          subtitle="외부 Gemini Pro 또는 내장 API로 기업/연구실 맞춤 전략을 JSON으로 즉시 저장"
          promptText={buildResearchMemoPrompt({
            targetType: researchTarget.targetType,
            targetName: researchTarget.targetName,
            contextInfo: researchTarget.contextInfo,
            profileBlock: buildUnifiedProfileBlock(),
          })}
          placeholder='{"targetName":"...","summary":"...","keyInsights":["..."],"interviewTips":["..."],"actionItems":["..."]}'
          parseInput={(raw) => {
            const res = parseResearchMemoJson(raw, {
              targetId: researchTarget.targetId,
              targetType: researchTarget.targetType,
              targetName: researchTarget.targetName,
            });
            return res.ok ? {ok: true, value: res.memo} : res;
          }}
          renderPreview={(memo) => (
            <VStack gap={1.5}>
              <Text type="body" weight="bold" size="sm">
                {memo.summary}
              </Text>
              {memo.keyInsights.map((ins, i) => (
                <Text key={i} type="supporting" size="sm">
                  • {ins}
                </Text>
              ))}
              {memo.actionItems.length > 0 && (
                <Text type="supporting" color="secondary" size="sm">
                  <strong>실행 액션:</strong> {memo.actionItems.join(' · ')}
                </Text>
              )}
            </VStack>
          )}
          applyLabel="💾 분석 메모 저장"
          onApply={handleSaveResearchMemo}
        />
      )}
    </VStack>
  );
}
