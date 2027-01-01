import {startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
import {DualAiBridgeModal} from '../../components/modals/DualAiBridgeModal';
import {Icon} from '../../components/ui/Icon';
import {
  EmptyState,
  KbdHint,
  SegmentedControl,
  SlideDrawer,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
import {
  getJobCourseReadiness,
  getJobLabKeyword,
  getLabExploreMatch,
} from '../../core/diagnosisEngine';
import {cleanMetricText, copyToClipboard, safeUrl, stripUiEmojis} from '../../core/utils';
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
  CodingLevel,
  ExploreSubTabId,
  Job,
  Lab,
  MathLevel,
  ResearchMemoEntry,
  ValueChainCompany,
  WorkStyle,
} from '../../types/domain';
import {buildCatchInterviewSearchUrl} from '../../utils/careerHubHelpers';
import {buildResearchMemoPrompt, parseResearchMemoJson} from '../../utils/dualAiParser';
import {useScrollToHighlightedEntity} from '../../utils/useEntityHighlight';
import {useMediaQuery} from '../../utils/useMediaQuery';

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
  {id: 'lowmath', label: '수학 낮음'},
  {id: 'hum', label: '문과·소통 강점'},
  {id: 'nocode', label: '코딩 최소화'},
  {id: 'field', label: '현장·장비'},
  {id: 'bachelor', label: '학사 주력'},
  {id: 'semi', label: '반도체·장비'},
  {id: 'hw', label: '전장·방산·전력'},
  {id: 'ict', label: '통신·보안'},
  {id: 'biz', label: 'FAE·영업·SCM·공공'},
  {id: 'sw', label: '설계·임베디드·AI'},
] as const;

const VC_FILTERS = [
  {id: 'all', label: '전체'},
  {id: '외국계 장비 5대장', label: '외국계 장비 5대장'},
  {id: '계측·아날로그 FAE', label: '계측·아날로그 FAE'},
  {id: '국내 소부장 1티어', label: '국내 소부장 1티어'},
  {id: '종합반도체·OSAT', label: '종합반도체·OSAT'},
  {id: '전장·방산·전력·인증', label: '전장·방산·전력·인증'},
] as const;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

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
  const isDesktop = useMediaQuery('(min-width: 1024px)', true);

  const [jobFilter, setJobFilter] = useState('all');
  const [vcFilter, setVcFilter] = useState('all');
  const [labFilter, setLabFilter] = useState('recommended');

  // 1:1 Company Compare Matrix collapsible inside Company tab
  const [showCompareTable, setShowCompareTable] = useState(false);
  const [cmp1, setCmp1] = useState('cmp-fae');
  const [cmp2, setCmp2] = useState('cmp-cqe');
  const [cmp3, setCmp3] = useState('cmp-asml');

  // Master-Detail selections & mobile drawer flag
  const [selectedJobId, setSelectedJobId] = useState<string>(JOBS[0]?.id || '');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(VALUE_CHAIN_COMPANIES[0]?.id || '');
  const [selectedLabId, setSelectedLabId] = useState<string>(SEJONG_LABS[0]?.id || '');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Dual AI Research Memo Modal target
  const [researchTarget, setResearchTarget] = useState<{
    targetId: string;
    targetType: 'company' | 'lab';
    targetName: string;
    contextInfo: string;
  } | null>(null);

  const deferredJobSearch = useDeferredValue(jobSearch);
  const deferredVcSearch = useDeferredValue(companySearch);
  const deferredLabSearch = useDeferredValue(labSearch);

  const researchMemos = profile.researchMemos || {};

  const diagnosedMap = useMemo(
    () => new Map(diagnosedJobs.map((j) => [j.id, j])),
    [diagnosedJobs],
  );

  // Sync deep links / highlights to active selection
  useEffect(() => {
    if (!highlightedEntity?.entityId) return;
    const eid = highlightedEntity.entityId;
    if (highlightedEntity.entityType === 'lab' || SEJONG_LABS.some((l) => l.id === eid)) {
      setLabFilter('all');
      setSelectedLabId(eid);
    } else if (
      highlightedEntity.entityType === 'company' ||
      VALUE_CHAIN_COMPANIES.some((c) => c.id === eid)
    ) {
      setVcFilter('all');
      setSelectedCompanyId(eid);
    } else if (highlightedEntity.entityType === 'job' || JOBS.some((j) => j.id === eid)) {
      setJobFilter('all');
      setSelectedJobId(eid);
    }
  }, [highlightedEntity]);

  const handleSaveResearchMemo = (memo: ResearchMemoEntry) => {
    updateProfile({
      researchMemos: {
        ...researchMemos,
        [memo.targetId]: memo,
      },
    });
    showNotice(`"${memo.targetName}" 심층 분석 메모를 저장했습니다.`, 'success');
  };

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
    return {groups, flat: matched, total: matched.length, groupCount: Object.keys(groups).length};
  }, [deferredJobSearch, jobFilter]);

  // Company Compare (10 representative tracks)
  const compared = useMemo(
    () =>
      [cmp1, cmp2, cmp3]
        .map((id) => COMPANY_COMPARE.find((c) => c.id === id))
        .filter(Boolean),
    [cmp1, cmp2, cmp3],
  );

  // Filtered Value Chain 28 Companies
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
    return {groups, flat: matched, total: matched.length};
  }, [deferredVcSearch, vcFilter]);

  // Filtered 29 Labs
  const filteredLabs = useMemo(() => {
    const kw = deferredLabSearch.trim().toLowerCase();
    const matchesKw = (lab: Lab) =>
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

  // Keep selected IDs valid within current filtered lists
  const activeJob =
    groupedJobs.flat.find((j) => j.id === selectedJobId) || groupedJobs.flat[0] || null;
  const activeCompany =
    groupedVc.flat.find((c) => c.id === selectedCompanyId) || groupedVc.flat[0] || null;
  const activeLabRow =
    filteredLabs.find((r) => r.lab.id === selectedLabId) || filteredLabs[0] || null;

  // j/k Keyboard Navigation for Master-Detail views
  useEffect(() => {
    if (exploreSubTab === 'diag') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (typeof document !== 'undefined' && document.querySelector('dialog[open]')) return;
      if (e.key !== 'j' && e.key !== 'k') return;

      const delta = e.key === 'j' ? 1 : -1;
      if (exploreSubTab === 'jobs' && groupedJobs.flat.length > 0) {
        e.preventDefault();
        const curIdx = groupedJobs.flat.findIndex((x) => x.id === activeJob?.id);
        const nextIdx = Math.max(0, Math.min(groupedJobs.flat.length - 1, curIdx + delta));
        const next = groupedJobs.flat[nextIdx];
        if (next) setSelectedJobId(next.id);
      } else if (exploreSubTab === 'compare' && groupedVc.flat.length > 0) {
        e.preventDefault();
        const curIdx = groupedVc.flat.findIndex((x) => x.id === activeCompany?.id);
        const nextIdx = Math.max(0, Math.min(groupedVc.flat.length - 1, curIdx + delta));
        const next = groupedVc.flat[nextIdx];
        if (next) setSelectedCompanyId(next.id);
      } else if (exploreSubTab === 'labs' && filteredLabs.length > 0) {
        e.preventDefault();
        const curIdx = filteredLabs.findIndex((x) => x.lab.id === activeLabRow?.lab.id);
        const nextIdx = Math.max(0, Math.min(filteredLabs.length - 1, curIdx + delta));
        const next = filteredLabs[nextIdx];
        if (next) setSelectedLabId(next.lab.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    exploreSubTab,
    groupedJobs.flat,
    groupedVc.flat,
    filteredLabs,
    activeJob,
    activeCompany,
    activeLabRow,
  ]);

  const handleSelectRow = (type: 'job' | 'company' | 'lab', id: string) => {
    if (type === 'job') setSelectedJobId(id);
    else if (type === 'company') setSelectedCompanyId(id);
    else setSelectedLabId(id);
    if (!isDesktop) setMobileDrawerOpen(true);
  };

  /* -------------------- Inspector Renderers -------------------- */

  const renderJobInspector = (job: Job) => {
    const diag = diagnosedMap.get(job.id);
    const cr = diag?.cr ?? getJobCourseReadiness(job, allCourses, grades);
    const labKw = getJobLabKeyword(job);
    const vote = job.exploreGroup ? profile.exploreVotes[job.exploreGroup] : undefined;
    const score = diag?.score ?? 0;

    return (
      <div>
        <div className="os-inspector-section">
          <div style={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px'}}>
            <div style={{minWidth: 0}}>
              <div className="os-meta-line">{job.fieldGroup} · {job.category}</div>
              <h3 style={{margin: '2px 0 0', fontSize: '15px', fontWeight: 700, color: 'var(--os-ink-primary)', letterSpacing: '-0.02em'}}>
                {job.title}
              </h3>
            </div>
            <span
              className="os-tag os-num"
              data-tone={score >= 85 ? 'success' : score >= 70 ? 'info' : 'accent'}
              style={{fontSize: '13px', height: '24px', padding: '0 8px'}}
            >
              {score}%
            </span>
          </div>

          <p style={{margin: 0, fontSize: '13px', color: 'var(--os-ink-body)', lineHeight: 1.55}}>
            {job.summary}
          </p>

          <div className="os-meta-line-wrap">
            {vote === 'like' && <span className="os-tag" data-tone="success" style={{marginRight: '6px'}}>관심 직무군</span>}
            {vote === 'skip' && <span className="os-tag" style={{marginRight: '6px'}}>소거됨</span>}
            {job.bizFit === 'high' && !vote && <span className="os-tag" data-tone="info" style={{marginRight: '6px'}}>문과·소통 강점</span>}
            권장 평점 <span className="os-num">{job.minGpa.toFixed(1)}+</span> · AI 위험 {job.aiRisk}
          </div>
        </div>

        <div className="os-inspector-section">
          <span className="os-prov-label">3축 적합 분석</span>
          <div className="os-inspector-meta-grid">
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">코딩 부담</span>
              <span className="os-inspector-v">{cleanMetricText(job.codingLabel)}</span>
            </div>
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">수학·수식</span>
              <span className="os-inspector-v">{cleanMetricText(job.mathLabel)}</span>
            </div>
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">학사 진입</span>
              <span className="os-inspector-v">{cleanMetricText(job.bachelorFriendly)}</span>
            </div>
            {cr.total > 0 && (
              <div className="os-inspector-meta-cell">
                <span className="os-inspector-k">과목 준비도</span>
                <span className="os-inspector-v os-num">
                  이수 {cr.earned.length}/{cr.total}
                  {cr.planned.length > 0 ? ` · 예정 +${cr.planned.length}` : ''}
                </span>
              </div>
            )}
          </div>
          {diag && diag.reasons.length > 0 && (
            <div style={{fontSize: '12.5px', color: 'var(--os-ink-body)', paddingTop: '2px'}}>
              <strong style={{color: 'var(--os-success-text)'}}>강점:</strong>{' '}
              {diag.reasons.map((r) => stripUiEmojis(r)).join(' · ')}
            </div>
          )}
          {diag && diag.gaps.length > 0 && (
            <div style={{display: 'flex', flexDirection: 'column', gap: '3px', paddingTop: '2px'}}>
              {diag.gaps.map((g) => (
                <div key={g} style={{display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: 'var(--os-warning)'}}>
                  <StatusDot tone="warning" size={5} />
                  <span>{stripUiEmojis(g)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="os-inspector-section">
          <span className="os-prov-label">현실 기업 · 요구 스펙 · 과목</span>
          <div className="os-inspector-kv">
            <span className="os-inspector-k">대표 기업</span>
            <span className="os-inspector-v">{job.companies}</span>
            <span className="os-inspector-k">요구 스펙</span>
            <span className="os-inspector-v">{job.specs}</span>
            <span className="os-inspector-k">추천 과목</span>
            <span className="os-inspector-v">{job.subjects}</span>
          </div>
        </div>

        <div className="os-inspector-section os-no-print">
          <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
            <button
              type="button"
              className="os-btn is-primary"
              onClick={() =>
                publishIntent({
                  tab: 'activity',
                  searchQuery: job.category.split('/')[0],
                  activityEligibility: 'all',
                })
              }
            >
              <Icon name="inbox" size={13} />
              <span>관련 공고 보기</span>
            </button>
            {labKw && (
              <button
                type="button"
                className="os-btn"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  setLabSearch(labKw);
                  setLabFilter('all');
                  setExploreSubTab('labs');
                }}
              >
                <Icon name="microscope" size={13} />
                <span>연구실 ({labKw})</span>
              </button>
            )}
            <button
              type="button"
              className="os-btn"
              onClick={() => navigateTo('academy', 'courses')}
            >
              <Icon name="bookOpen" size={13} />
              <span>교과목</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCompanyInspector = (v: ValueChainCompany) => {
    const kw = v.company.split(/[(\s·]/)[0].trim();
    const bridge = getCompanyBridgeTarget(v);
    const catchHref = buildCatchInterviewSearchUrl(v.company);
    const savedMemo = researchMemos[v.id];

    return (
      <div>
        <div className="os-inspector-section">
          <div style={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px'}}>
            <div style={{minWidth: 0}}>
              <div className="os-meta-line">{v.stage} · {v.location}</div>
              <h3 style={{margin: '2px 0 0', fontSize: '15px', fontWeight: 700, color: 'var(--os-ink-primary)', letterSpacing: '-0.02em'}}>
                {v.company}
              </h3>
            </div>
            {savedMemo && (
              <span className="os-tag" data-tone="indigo">
                Pro 메모
              </span>
            )}
          </div>
          <div className="os-meta-line-wrap">{v.tier}</div>
        </div>

        <div className="os-inspector-section">
          <span className="os-prov-label">핵심 포지션 · 요구 조건</span>
          <div className="os-inspector-meta-grid">
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">주력 제품</span>
              <span className="os-inspector-v">{v.products}</span>
            </div>
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">진입 직무</span>
              <span className="os-inspector-v">{v.roles}</span>
            </div>
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">수학 부담</span>
              <span className="os-inspector-v">{v.mathLoad}</span>
            </div>
            <div className="os-inspector-meta-cell">
              <span className="os-inspector-k">영어 수준</span>
              <span className="os-inspector-v">{v.english}</span>
            </div>
          </div>
          <div className="os-prov-block" data-kind="ai" style={{marginTop: '4px'}}>
            <span className="os-prov-label">전략 인사이트</span>
            <span style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>{v.careerNote}</span>
          </div>
        </div>

        {savedMemo && (
          <div className="os-inspector-section">
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <span className="os-prov-label">저장된 Pro AI 심층 메모</span>
              <span className="os-meta-line os-num">{savedMemo.updatedAt.slice(0, 10)}</span>
            </div>
            <p style={{margin: 0, fontSize: '0.81rem', color: 'var(--os-ink-primary)', lineHeight: 1.5}}>
              {savedMemo.summary}
            </p>
            {savedMemo.keyInsights.map((ins, i) => (
              <div key={i} style={{fontSize: '0.78rem', color: 'var(--os-ink-secondary)'}}>
                • {ins}
              </div>
            ))}
            {savedMemo.interviewTips.length > 0 && (
              <div style={{fontSize: '0.78rem', color: 'var(--os-ink-secondary)'}}>
                <strong style={{color: 'var(--os-ink-primary)'}}>면접 팁:</strong>{' '}
                {savedMemo.interviewTips.join(' / ')}
              </div>
            )}
          </div>
        )}

        <div className="os-inspector-section os-no-print">
          <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
            <button
              type="button"
              className="os-btn is-primary"
              onClick={() =>
                setResearchTarget({
                  targetId: v.id,
                  targetType: 'company',
                  targetName: v.company,
                  contextInfo: `밸류체인 단계: ${v.stage}\n위상: ${v.tier}\n주력 제품: ${v.products}\n진입 직무: ${v.roles}\n근무지: ${v.location}\n수학부담: ${v.mathLoad} / 영어: ${v.english}\n전략 메모: ${v.careerNote}`,
                })
              }
            >
              <Icon name="sparkles" size={13} />
              <span>{savedMemo ? 'Pro 분석 갱신' : 'Pro AI 분석'}</span>
            </button>
            <button
              type="button"
              className="os-btn"
              onClick={() =>
                publishIntent({
                  tab: 'activity',
                  searchQuery: kw,
                  activityEligibility: 'all',
                })
              }
            >
              <Icon name="inbox" size={13} />
              <span>관련 공고</span>
            </button>
            <a
              href={catchHref}
              target="_blank"
              rel="noopener noreferrer"
              className="os-btn"
            >
              <Icon name="messageSquare" size={13} />
              <span>캐치 면접후기</span>
              <Icon name="externalLink" size={11} />
            </a>
            <button
              type="button"
              className="os-btn"
              onClick={() => {
                setMobileDrawerOpen(false);
                setLabFilter('all');
                publishIntent({
                  tab: 'explore',
                  subTab: 'labs',
                  searchQuery: bridge.labKw,
                });
              }}
            >
              <Icon name="microscope" size={13} />
              <span>{bridge.label}</span>
            </button>
            <button
              type="button"
              className="os-btn"
              onClick={() =>
                publishIntent({
                  tab: 'academy',
                  subTab: 'courses',
                  searchQuery: bridge.courseSearch,
                })
              }
            >
              <Icon name="bookOpen" size={13} />
              <span>관련 과목</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderLabInspector = (row: (typeof filteredLabs)[number]) => {
    const {lab, isBm, exploreMatches} = row;
    const savedLabMemo = researchMemos[lab.id];

    return (
      <div>
        <div className="os-inspector-section">
          <div style={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px'}}>
            <div style={{minWidth: 0}}>
              <div className="os-meta-line">
                {lab.track} · {lab.group === 'recommended' ? '추천 타겟' : lab.group === 'comm' ? '통신·신호' : '참고/확인'}
              </div>
              <h3 style={{margin: '3px 0 0', fontSize: '1.02rem', fontWeight: 700, color: 'var(--os-ink-primary)', letterSpacing: '-0.02em'}}>
                {lab.prof}
              </h3>
            </div>
            <button
              type="button"
              className={`os-btn is-xs${isBm ? ' is-active' : ''}`}
              onClick={() => toggleLabBookmark(lab.id)}
            >
              <Icon name="bookmark" size={12} />
              <span>{isBm ? '저장됨' : '북마크'}</span>
            </button>
          </div>

          {exploreMatches.length > 0 && (
            <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
              <span className="os-tag" data-tone="success">
                관심 매칭: {exploreMatches.slice(0, 2).join(' · ')}
              </span>
            </div>
          )}
        </div>

        <div className="os-inspector-section">
          <span className="os-prov-label">연구실 정보 · 연락처</span>
          <div className="os-inspector-kv">
            <span className="os-inspector-k">연구실</span>
            <span className="os-inspector-v">{lab.office}</span>
            {lab.phone && lab.phone !== '-' && (
              <>
                <span className="os-inspector-k">전화번호</span>
                <span className="os-inspector-v os-num">{lab.phone}</span>
              </>
            )}
            <span className="os-inspector-k">이메일</span>
            <span className="os-inspector-v" style={{wordBreak: 'break-all'}}>{lab.email}</span>
            <span className="os-inspector-k">연결 직무</span>
            <span className="os-inspector-v">{lab.targetJobs}</span>
          </div>
        </div>

        <div className="os-inspector-section">
          <span className="os-prov-label">연구 분야 · 선정 사유</span>
          <p style={{margin: 0, fontSize: '13px', color: 'var(--os-ink-body)', lineHeight: 1.55}}>
            {lab.research}
          </p>
          <p style={{margin: 0, fontSize: '12.5px', color: 'var(--os-ink-muted)', lineHeight: 1.5}}>
            {lab.why}
          </p>
        </div>

        {savedLabMemo && (
          <div className="os-inspector-section">
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <span className="os-prov-label">저장된 Pro AI 연구실 메모</span>
              <span className="os-meta-line os-num">{savedLabMemo.updatedAt.slice(0, 10)}</span>
            </div>
            <p style={{margin: 0, fontSize: '0.8rem', color: 'var(--os-ink-primary)', lineHeight: 1.5}}>
              {savedLabMemo.summary}
            </p>
            {savedLabMemo.interviewTips.length > 0 && (
              <div style={{fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>
                <strong style={{color: 'var(--os-ink-primary)'}}>컨택 질문:</strong>{' '}
                {savedLabMemo.interviewTips.join(' / ')}
              </div>
            )}
            <div>
              <button
                type="button"
                className="os-btn is-xs is-ghost"
                onClick={() => {
                  addArchiveItem({
                    category: '학부연구생/인턴',
                    date: new Date().toISOString().slice(0, 7),
                    title: `[연구실분석] ${lab.prof}`,
                    detail: savedLabMemo.summary.slice(0, 120),
                  });
                  showNotice('연구실 분석 요약을 홈 아카이브에 저장했습니다.', 'success');
                }}
              >
                <Icon name="folder" size={12} />
                <span>홈 아카이브에 역저장</span>
              </button>
            </div>
          </div>
        )}

        <div className="os-inspector-section os-no-print">
          <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
            <button
              type="button"
              className="os-btn is-primary"
              onClick={() => triggerPrintCv(lab.id)}
            >
              <Icon name="printer" size={13} />
              <span>1-Page CV PDF</span>
            </button>
            <button
              type="button"
              className="os-btn"
              onClick={() => setMailModalLabId(lab.id)}
            >
              <Icon name="mail" size={13} />
              <span>{lab.group === 'other' ? '문의 메일' : '컨택 메일'}</span>
            </button>
            <button
              type="button"
              className="os-btn"
              onClick={async () => {
                const ok = await copyToClipboard(lab.email);
                showNotice(
                  ok ? `${lab.prof}님 이메일을 복사했습니다.` : '클립보드 복사에 실패했습니다.',
                  ok ? 'success' : 'error',
                );
              }}
            >
              <Icon name="copy" size={13} />
              <span>이메일 복사</span>
            </button>
            <button
              type="button"
              className="os-btn"
              onClick={() =>
                setResearchTarget({
                  targetId: lab.id,
                  targetType: 'lab',
                  targetName: `${lab.prof} (${lab.track})`,
                  contextInfo: `교수명: ${lab.prof}\n트랙: ${lab.track}\n연구실: ${lab.office}\n연구분야: ${lab.research}\n연결직무: ${lab.targetJobs}\n선정사유: ${lab.why}`,
                })
              }
            >
              <Icon name="sparkles" size={13} />
              <span>{savedLabMemo ? '메모 갱신' : 'Pro AI 분석'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
      {/* Single-Line Integrated Subtab + Search Toolbar */}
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
        <SegmentedControl
          ariaLabel="진로 탐색 하위 탭"
          size="sm"
          value={exploreSubTab}
          onChange={(v) => {
            setMobileDrawerOpen(false);
            setExploreSubTab(v as ExploreSubTabId);
          }}
          options={[
            {value: 'diag', label: '진단 · 소거법', icon: 'target'},
            {value: 'jobs', label: '직무', icon: 'briefcase', count: JOBS.length},
            {value: 'compare', label: '기업', icon: 'building', count: VALUE_CHAIN_COMPANIES.length},
            {value: 'labs', label: '연구실', icon: 'microscope', count: SEJONG_LABS.length},
          ]}
        />

        {exploreSubTab === 'jobs' && (
          <div className="os-search-box" style={{flex: '1 1 200px', maxWidth: '380px'}}>
            <Icon name="search" size={14} />
            <input
              type="text"
              value={jobSearch}
              onChange={(e) => setJobSearch(e.target.value)}
              placeholder="직무명 · 기업명 · 과목 검색 (예: 기술영업, CQE, ASML)"
              aria-label="직무 검색"
            />
            {jobSearch && (
              <button
                type="button"
                className="os-palette-clear-btn"
                onClick={() => setJobSearch('')}
                aria-label="검색어 지우기"
              >
                <Icon name="x" size={13} />
              </button>
            )}
          </div>
        )}

        {exploreSubTab === 'compare' && (
          <div className="os-search-box" style={{flex: '1 1 200px', maxWidth: '360px'}}>
            <Icon name="search" size={14} />
            <input
              type="text"
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              placeholder="기업명 · 제품 · 직무 · 근무지 검색 (ASML, TI, CQE)"
              aria-label="기업 검색"
            />
            {companySearch && (
              <button
                type="button"
                className="os-palette-clear-btn"
                onClick={() => setCompanySearch('')}
                aria-label="검색어 지우기"
              >
                <Icon name="x" size={13} />
              </button>
            )}
          </div>
        )}

        {exploreSubTab === 'labs' && (
          <div className="os-search-box" style={{flex: '1 1 200px', maxWidth: '360px'}}>
            <Icon name="search" size={14} />
            <input
              type="text"
              value={labSearch}
              onChange={(e) => setLabSearch(e.target.value)}
              placeholder="교수명 · 연구분야 · 타겟기업 검색 (레이저, EMC, 소자)"
              aria-label="연구실 검색"
            />
            {labSearch && (
              <button
                type="button"
                className="os-palette-clear-btn"
                onClick={() => setLabSearch('')}
                aria-label="검색어 지우기"
              >
                <Icon name="x" size={13} />
              </button>
            )}
          </div>
        )}

        <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
          {exploreSubTab === 'compare' && (
            <button
              type="button"
              className={`os-btn is-xs${showCompareTable ? ' is-active' : ''}`}
              onClick={() => setShowCompareTable((v) => !v)}
            >
              <Icon name="table" size={12} />
              <span>10대 트랙 비교</span>
            </button>
          )}
          {exploreSubTab === 'labs' && (
            <a
              href={safeUrl('https://dept.sejong.ac.kr/aixee/intro/professor.do')}
              target="_blank"
              rel="noopener noreferrer"
              className="os-btn is-xs"
            >
              <span>교수소개</span>
              <Icon name="externalLink" size={11} />
            </a>
          )}
          {exploreSubTab !== 'diag' && isDesktop && (
            <span className="os-meta-line" style={{display: 'inline-flex', alignItems: 'center', gap: '4px'}}>
              <KbdHint keys={['J', 'K']} />
            </span>
          )}
          <button
            type="button"
            className="os-btn is-xs"
            onClick={() => setIsProfileOpen(true)}
          >
            <Icon name="sliders" size={12} />
            <span>성향</span>
          </button>
        </div>
      </div>

      {/* SUBTAB 1: 3-Axis Diagnosis & Elimination Board */}
      {exploreSubTab === 'diag' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
          {/* Inline 3-Axis Strip */}
          <div className="os-panel">
            <div className="os-panel-head" style={{padding: '10px 14px'}}>
              <span className="os-panel-title">
                <Icon name="sliders" size={14} />
                3축 성향 기준
              </span>
              <span className="os-panel-meta os-num">
                {profile.grade}학년 · 학점 {profile.gpa}
              </span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                gap: '12px',
                padding: '12px 14px',
              }}
            >
              <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
                <span className="os-meta-line">코딩 선호</span>
                <SegmentedControl
                  ariaLabel="코딩 선호"
                  size="sm"
                  fullWidth
                  value={profile.codingPref}
                  onChange={(v) => updateProfile({codingPref: v as CodingLevel})}
                  options={[
                    {value: 'low', label: '최소화'},
                    {value: 'mid', label: '기초'},
                    {value: 'high', label: '설계/SW'},
                  ]}
                />
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
                <span className="os-meta-line">수학 · 수식 선호</span>
                <SegmentedControl
                  ariaLabel="수학 선호"
                  size="sm"
                  fullWidth
                  value={profile.mathPref}
                  onChange={(v) => updateProfile({mathPref: v as MathLevel})}
                  options={[
                    {value: 'low', label: '최소화'},
                    {value: 'mid', label: '기초'},
                    {value: 'high', label: '심화'},
                  ]}
                />
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
                <span className="os-meta-line">업무 스타일</span>
                <SegmentedControl
                  ariaLabel="업무 스타일"
                  size="sm"
                  fullWidth
                  value={profile.workStyle}
                  onChange={(v) => updateProfile({workStyle: v as WorkStyle})}
                  options={[
                    {value: 'people', label: '소통·기획'},
                    {value: 'field', label: '현장·장비'},
                    {value: 'desk', label: '사무·설계'},
                  ]}
                />
              </div>
            </div>
          </div>

          {/* 6-Track Clean Hairline Grid (3x2) */}
          <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
              <span className="os-panel-title">
                <Icon name="layers" size={14} />
                6대 유망 직무군 소거법 보드
              </span>
              <span className="os-meta-line os-num">
                관심 {likedCnt} · 제외 {skippedCnt} / 6
              </span>
            </div>

            <div className="os-hairline-grid-3">
              {EXPLORE_TRACKS_2ND.map((t) => {
                const vote = profile.exploreVotes[t.id];
                const cleanTitle = stripUiEmojis(t.title);
                const statusTone: StatusDotTone =
                  vote === 'like' ? 'success' : vote === 'hold' ? 'warning' : 'neutral';
                return (
                  <div
                    key={t.id}
                    className={`os-hairline-cell${vote === 'skip' ? ' os-vote-active-skip' : ''}`}
                  >
                    <div style={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px'}}>
                      <div style={{minWidth: 0}}>
                        <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                          <StatusDot tone={statusTone} size={6} />
                          <span style={{fontSize: '0.88rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                            {cleanTitle}
                          </span>
                        </div>
                        <div className="os-meta-line-wrap" style={{marginTop: '3px'}}>
                          {t.tagline}
                        </div>
                      </div>
                    </div>

                    <div className="os-meta-line os-num">
                      수학 {t.mathScore}/5 · 코딩 {t.codingScore}/5 · 소통 {t.peopleScore}/5
                    </div>

                    <div style={{display: 'flex', gap: '5px'}}>
                      <button
                        type="button"
                        className={`os-btn is-xs${vote === 'like' ? ' is-active' : ''}`}
                        onClick={() => setExploreVote(t.id, 'like')}
                      >
                        <Icon name="check" size={11} />
                        <span>관심</span>
                      </button>
                      <button
                        type="button"
                        className={`os-btn is-xs${vote === 'hold' ? ' is-active' : ''}`}
                        onClick={() => setExploreVote(t.id, 'hold')}
                      >
                        <span>보류</span>
                      </button>
                      <button
                        type="button"
                        className={`os-btn is-xs${vote === 'skip' ? ' is-danger' : ' is-ghost'}`}
                        onClick={() => setExploreVote(t.id, 'skip')}
                      >
                        <Icon name="x" size={11} />
                        <span>제외</span>
                      </button>
                    </div>

                    <details className="os-quiet-details">
                      <summary>
                        <Icon name="chevronDown" size={12} />
                        <span>하루 일과 · 적합 성향 · 2학년 미션</span>
                      </summary>
                      <div style={{display: 'flex', flexDirection: 'column', gap: '5px', paddingTop: '8px', fontSize: '0.76rem', color: 'var(--os-ink-secondary)'}}>
                        {t.dayInLife.map((line) => (
                          <div key={line}>• {line}</div>
                        ))}
                        <div>
                          <strong style={{color: 'var(--os-ink-primary)'}}>적합:</strong> {t.fitIf}
                        </div>
                        <div>
                          <strong style={{color: 'var(--os-ink-primary)'}}>주의:</strong> {t.avoidIf}
                        </div>
                        <div>
                          <strong style={{color: 'var(--os-success)'}}>2학년 미션:</strong> {t.tryMission2nd}
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px'}}>
                          <span className="os-meta-line">{t.keyCompanies}</span>
                          <button
                            type="button"
                            className="os-ext-link"
                            style={{border: 'none', background: 'transparent', cursor: 'pointer'}}
                            onClick={() => setExploreSubTab('jobs')}
                          >
                            <span>세부 직무</span>
                            <Icon name="arrowRight" size={11} />
                          </button>
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })}
            </div>
          </div>

          {/* TOP 5 Diagnosed Jobs List */}
          <div className="os-panel">
            <div className="os-panel-head">
              <span className="os-panel-title">
                <Icon name="award" size={14} />
                3축 맞춤 추천 직무 TOP 5
              </span>
              <span className="os-panel-meta os-num">전체 {JOBS.length}직무 실시간 계산</span>
            </div>
            <div className="os-list-rows">
              {diagnosedJobs.slice(0, 5).map((job, idx) => (
                <button
                  key={job.id}
                  type="button"
                  className="os-md-row"
                  onClick={() => {
                    setJobFilter('all');
                    setSelectedJobId(job.id);
                    setExploreSubTab('jobs');
                  }}
                >
                  <div className="os-md-row-main">
                    <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0}}>
                      <span className="os-mono-tag os-num">#{idx + 1}</span>
                      <span className="os-md-row-title">{job.title}</span>
                    </div>
                    <span className="os-meta-line">
                      {job.category} · 코딩 {cleanMetricText(job.codingLabel)} · 수학 {cleanMetricText(job.mathLabel)} · {job.companies}
                    </span>
                    {job.reasons.length > 0 && (
                      <span className="os-meta-line" style={{color: 'var(--os-ink-secondary)'}}>
                        {job.reasons.map((r) => stripUiEmojis(r)).join(' · ')}
                      </span>
                    )}
                  </div>
                  <div className="os-md-row-end">
                    <span className="os-num" style={{fontSize: '0.88rem', fontWeight: 700, color: job.score >= 80 ? 'var(--os-success)' : 'var(--os-ink-primary)'}}>
                      {job.score}%
                    </span>
                    <StatusDot tone={job.score >= 80 ? 'success' : 'accent'} size={6} />
                    <Icon name="chevronRight" size={14} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: Jobs 40 Master-Detail */}
      {exploreSubTab === 'jobs' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}} className="os-no-print">
            <div className="os-filter-strip">
              {JOB_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`os-filter-pill${jobFilter === f.id ? ' is-active' : ''}`}
                  onClick={() => setJobFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="os-meta-line os-num">
              {groupedJobs.total}/{JOBS.length}
            </span>
          </div>

          {groupedJobs.total === 0 ? (
            <EmptyState
              icon="briefcase"
              title="조건과 일치하는 직무가 없습니다"
              description="검색어 또는 필터 조건을 완화해 보세요."
              action={{
                label: '필터 초기화',
                icon: 'rotateCcw',
                onClick: () => {
                  setJobFilter('all');
                  setJobSearch('');
                },
              }}
            />
          ) : (
            <div className="os-md-split">
              <div className="os-md-list">
                {Object.entries(groupedJobs.groups).map(([groupName, items]) => (
                  <div key={groupName}>
                    <div className="os-md-group-head">
                      <span>{groupName}</span>
                      <span className="os-num">{items.length}</span>
                    </div>
                    {items.map((job) => {
                      const diag = diagnosedMap.get(job.id);
                      const score = diag?.score ?? 0;
                      const vote = job.exploreGroup ? profile.exploreVotes[job.exploreGroup] : undefined;
                      const isSel = activeJob?.id === job.id;
                      const isHl = highlightedEntity?.entityId === job.id;
                      const dotTone: StatusDotTone =
                        vote === 'skip'
                          ? 'neutral'
                          : score >= 80
                            ? 'success'
                            : score >= 65
                              ? 'accent'
                              : 'neutral';

                      return (
                        <button
                          key={job.id}
                          type="button"
                          data-entity-id={job.id}
                          className={[
                            'os-md-row',
                            isSel ? 'is-selected' : '',
                            vote === 'skip' ? 'os-vote-active-skip' : '',
                            isHl ? 'os-focus-highlight' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => handleSelectRow('job', job.id)}
                        >
                          <div className="os-md-row-main">
                            <span className="os-md-row-title">{job.title}</span>
                            <span className="os-meta-line">
                              {job.category} · 수학 {cleanMetricText(job.mathLabel)} · 코딩 {cleanMetricText(job.codingLabel)}
                            </span>
                          </div>
                          <div className="os-md-row-end">
                            <span
                              className="os-tag os-num"
                              data-tone={score >= 85 ? 'success' : score >= 70 ? 'info' : undefined}
                            >
                              {score}%
                            </span>
                            <StatusDot tone={dotTone} size={6} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {activeJob && (
                <aside className="os-md-inspector" aria-label="선택된 직무 상세 인스펙터">
                  {renderJobInspector(activeJob)}
                </aside>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: Companies 28 Master-Detail + Collapsible 1:1 Compare Table */}
      {exploreSubTab === 'compare' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}} className="os-no-print">
            <div className="os-filter-strip">
              {VC_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`os-filter-pill${vcFilter === f.id ? ' is-active' : ''}`}
                  onClick={() => startTransition(() => setVcFilter(f.id))}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="os-meta-line os-num">
              {groupedVc.total}/{VALUE_CHAIN_COMPANIES.length}사
            </span>
          </div>

          {/* 1:1 Representative Track Comparison Matrix */}
          {showCompareTable && (
            <div className="os-panel">
              <div className="os-panel-head">
                <span className="os-panel-title">
                  <Icon name="table" size={14} />
                  타겟 기업 · 직무 1:1 현실 비교 (10대 대표 트랙)
                </span>
                <button
                  type="button"
                  className="os-btn is-xs is-ghost is-icon"
                  onClick={() => setShowCompareTable(false)}
                  aria-label="비교표 닫기"
                >
                  <Icon name="x" size={13} />
                </button>
              </div>
              <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                <div className="os-grid-3">
                  <select
                    className="os-select-sm"
                    aria-label="비교 대상 A"
                    value={cmp1}
                    onChange={(e) => setCmp1(e.target.value)}
                  >
                    {COMPANY_COMPARE.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company} — {c.role}
                      </option>
                    ))}
                  </select>
                  <select
                    className="os-select-sm"
                    aria-label="비교 대상 B"
                    value={cmp2}
                    onChange={(e) => setCmp2(e.target.value)}
                  >
                    {COMPANY_COMPARE.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company} — {c.role}
                      </option>
                    ))}
                  </select>
                  <select
                    className="os-select-sm"
                    aria-label="비교 대상 C"
                    value={cmp3}
                    onChange={(e) => setCmp3(e.target.value)}
                  >
                    <option value="none">(선택 안 함 — 1:1 비교)</option>
                    {COMPANY_COMPARE.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company} — {c.role}
                      </option>
                    ))}
                  </select>
                </div>

                {compared.length > 0 && (
                  <div className="os-table-scroll">
                    <table className="os-raw-table">
                      <thead>
                        <tr>
                          <th style={{minWidth: '108px'}}>항목</th>
                          {compared.map((c) => (
                            <th key={c!.id} style={{minWidth: '190px'}}>
                              <div style={{fontWeight: 600, color: 'var(--os-ink-primary)'}}>{c!.company}</div>
                              <div className="os-meta-line">{c!.role}</div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(
                          [
                            ['핵심 포지션', 'badge'],
                            ['초봉 · 보상', 'salary'],
                            ['근무지', 'location'],
                            ['근무 환경', 'workEnv'],
                            ['코딩 비중', 'coding'],
                            ['영어 중요도', 'english'],
                            ['학사 합격 컷', 'bachelorCut'],
                            ['AI 대체 위험', 'aiSafety'],
                            ['최대 강점', 'pros'],
                            ['현실 단점', 'cons'],
                          ] as const
                        ).map(([label, key]) => (
                          <tr key={key}>
                            <td style={{fontWeight: 600, color: 'var(--os-ink-secondary)'}}>{label}</td>
                            {compared.map((c) => (
                              <td key={`${c!.id}-${key}`}>{c![key]}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {groupedVc.total === 0 ? (
            <EmptyState
              icon="building"
              title="조건과 일치하는 기업이 없습니다"
              action={{
                label: '필터 초기화',
                icon: 'rotateCcw',
                onClick: () => {
                  setVcFilter('all');
                  setCompanySearch('');
                },
              }}
            />
          ) : (
            <div className="os-md-split">
              <div className="os-md-list">
                {Object.entries(groupedVc.groups).map(([stage, items]) => (
                  <div key={stage}>
                    <div className="os-md-group-head">
                      <span>{stage}</span>
                      <span className="os-num">{items.length}</span>
                    </div>
                    {items.map((v) => {
                      const savedMemo = researchMemos[v.id];
                      const isSel = activeCompany?.id === v.id;
                      const isHl = highlightedEntity?.entityId === v.id;
                      const lowMath = v.mathLoad.includes('낮음');

                      return (
                        <button
                          key={v.id}
                          type="button"
                          data-entity-id={v.id}
                          className={[
                            'os-md-row',
                            isSel ? 'is-selected' : '',
                            isHl ? 'os-focus-highlight' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => handleSelectRow('company', v.id)}
                        >
                          <div className="os-md-row-main">
                            <span className="os-md-row-title">{v.company}</span>
                            <span className="os-meta-line">
                              {v.location} · 수학 {v.mathLoad} · 영어 {v.english}
                            </span>
                          </div>
                          <div className="os-md-row-end">
                            {savedMemo && <span className="os-mono-tag">PRO</span>}
                            <StatusDot tone={lowMath ? 'success' : 'warning'} size={6} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {activeCompany && (
                <aside className="os-md-inspector" aria-label="선택된 기업 상세 인스펙터">
                  {renderCompanyInspector(activeCompany)}
                </aside>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: Labs 29 Master-Detail */}
      {exploreSubTab === 'labs' && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}} className="os-no-print">
            <div className="os-filter-strip">
              {[
                {
                  id: 'recommended',
                  label: `추천 (${SEJONG_LABS.filter((l) => l.group === 'recommended' || l.recommended).length})`,
                },
                {id: 'all', label: `전체 (${SEJONG_LABS.length})`},
                {id: '광학', label: '광학/레이저'},
                {id: '소자', label: '반도체/회로'},
                {id: 'EMC', label: 'EMC/레이더/로봇'},
                {id: 'comm', label: `통신/신호 (${SEJONG_LABS.filter((l) => l.group === 'comm').length})`},
                {id: 'other', label: `기타 (${SEJONG_LABS.filter((l) => l.group === 'other').length})`},
                {id: 'bookmarked', label: `북마크 (${SEJONG_LABS.filter((l) => labBookmarks.includes(l.id)).length})`},
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`os-filter-pill${labFilter === f.id ? ' is-active' : ''}`}
                  onClick={() => setLabFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="os-meta-line os-num">
              {filteredLabs.length}/{SEJONG_LABS.length}명
            </span>
          </div>

          {filteredLabs.length === 0 ? (
            <EmptyState
              icon="microscope"
              title="조건에 맞는 연구실이 없습니다"
              description={
                labSearch.trim() && labFilter !== 'all' && anyLabMatch > 0
                  ? `전체 ${SEJONG_LABS.length}명 중 "${labSearch}" 검색 결과 ${anyLabMatch}명이 있습니다.`
                  : '다른 검색어나 필터를 선택해 주세요.'
              }
              action={
                labFilter !== 'all'
                  ? {
                      label: `전체 교수진(${SEJONG_LABS.length}명)에서 보기`,
                      icon: 'search',
                      onClick: () => setLabFilter('all'),
                    }
                  : undefined
              }
            />
          ) : (
            <div className="os-md-split">
              <div className="os-md-list">
                {filteredLabs.map(({lab, isBm, exploreMatches}) => {
                  const isSel = activeLabRow?.lab.id === lab.id;
                  const isHl = highlightedEntity?.entityId === lab.id;
                  const savedMemo = researchMemos[lab.id];
                  const dotTone: StatusDotTone =
                    isBm
                      ? 'accent'
                      : lab.group === 'recommended'
                        ? 'success'
                        : lab.group === 'other'
                          ? 'warning'
                          : 'neutral';

                  return (
                    <button
                      key={lab.id}
                      type="button"
                      data-entity-id={lab.id}
                      className={[
                        'os-md-row',
                        isSel ? 'is-selected' : '',
                        isHl ? 'os-focus-highlight' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => handleSelectRow('lab', lab.id)}
                    >
                      <div className="os-md-row-main">
                        <div style={{display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0}}>
                          <span className="os-md-row-title">{lab.prof}</span>
                          {exploreMatches.length > 0 && (
                            <span className="os-tag" data-tone="success">
                              관심
                            </span>
                          )}
                        </div>
                        <span className="os-meta-line">
                          {lab.track} · {lab.office} · {lab.targetJobs}
                        </span>
                      </div>
                      <div className="os-md-row-end">
                        {savedMemo && <span className="os-mono-tag">PRO</span>}
                        {isBm && <Icon name="bookmark" size={13} />}
                        <StatusDot tone={dotTone} size={6} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeLabRow && (
                <aside className="os-md-inspector" aria-label="선택된 연구실 상세 인스펙터">
                  {renderLabInspector(activeLabRow)}
                </aside>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile SlideDrawer Inspector (< 1024px) */}
      {!isDesktop && exploreSubTab !== 'diag' && (
        <SlideDrawer
          isOpen={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          title={
            exploreSubTab === 'jobs'
              ? activeJob?.title || '직무 상세'
              : exploreSubTab === 'compare'
                ? activeCompany?.company || '기업 상세'
                : activeLabRow?.lab.prof || '연구실 상세'
          }
          subtitle={
            exploreSubTab === 'jobs'
              ? activeJob?.category
              : exploreSubTab === 'compare'
                ? activeCompany?.stage
                : activeLabRow?.lab.track
          }
        >
          {exploreSubTab === 'jobs' && activeJob && renderJobInspector(activeJob)}
          {exploreSubTab === 'compare' && activeCompany && renderCompanyInspector(activeCompany)}
          {exploreSubTab === 'labs' && activeLabRow && renderLabInspector(activeLabRow)}
        </SlideDrawer>
      )}

      {/* Unified Dual AI Bridge Modal for Company / Lab Deep Research Memo */}
      {researchTarget && (
        <DualAiBridgeModal<ResearchMemoEntry>
          isOpen={Boolean(researchTarget)}
          onClose={() => setResearchTarget(null)}
          title={`${researchTarget.targetName} 심층 분석 메모 (Dual AI)`}
          subtitle="외부 Gemini Pro 또는 내장 API로 기업/연구실 맞춤 전략을 JSON으로 저장"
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
            <div style={{display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.82rem'}}>
              <strong style={{color: 'var(--os-ink-primary)'}}>{memo.summary}</strong>
              {memo.keyInsights.map((ins, i) => (
                <span key={i} style={{color: 'var(--os-ink-secondary)'}}>
                  • {ins}
                </span>
              ))}
              {memo.actionItems.length > 0 && (
                <span style={{color: 'var(--os-ink-muted)'}}>
                  실행 액션: {memo.actionItems.join(' · ')}
                </span>
              )}
            </div>
          )}
          applyLabel="분석 메모 저장"
          onApply={handleSaveResearchMemo}
        />
      )}
    </div>
  );
}
