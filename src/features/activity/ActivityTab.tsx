import React, {startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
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
import {Slider} from '@astryxdesign/core/Slider';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {
  computePersonalFitMeta,
  findMatchingStarDrafts,
  inferStageFit,
  isCareerActionableActivity,
  matchActivityToJob,
} from '../../core/diagnosisEngine';
import {
  TRACK_STATUSES,
  csvSafeCell,
  downloadTextFile,
  parseDeadlineDate,
  safeUrl,
} from '../../core/utils';
import {
  useAcademicState,
  useFeedActions,
  useFeedState,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {
  ActivityBridgePayload,
  ActivityItem,
  ActivitySnapshot,
  ActivitySourceType,
  EligibilityTag,
  Job,
  JobCourseReadiness,
  StageFit,
  StarDraft,
  TrackerEntry,
} from '../../types/domain';
import {
  ELIGIBILITY_LABELS,
  inferBenefitTag,
  inferEligibilityTag,
  inferNoticeNote,
  type ActivitySmartTab,
} from '../../utils/careerHubHelpers';
import {useScrollToHighlightedEntity} from '../../utils/useEntityHighlight';
import {CareerLauncherBar} from './CareerLauncherBar';
import {RoutineSeasonBar} from './RoutineSeasonBar';

const ACTIVE_KEEP_STATUSES = new Set(['지원예정', '서류제출', '면접', '합격']);
const PAGE_SIZE = 30;

const META_MAP: Record<ActivitySourceType, {badge: string; btn: string}> = {
  official: {badge: '🏢 공식 포털', btn: '사이트 ↗'},
  school: {badge: '🏫 학과 공지', btn: '공지 ↗'},
  saramin: {badge: '💼 사람인', btn: '공고 ↗'},
  news: {badge: '📰 뉴스', btn: '원문 ↗'},
  manual: {badge: '📌 수동/스크랩', btn: '링크 ↗'},
};

interface EnrichedActivityRow {
  act: ActivityItem;
  stageFit: StageFit;
  eligTag: EligibilityTag;
  benefitTag?: string;
  noticeNote?: string;
  jobMatch: {job: Job; readiness: JobCourseReadiness} | null;
  fit: ReturnType<typeof computePersonalFitMeta>;
  effectiveScore: number;
  starMatches: StarDraft[];
}

interface ActivityCardItemProps {
  row: EnrichedActivityRow;
  scoreCutoff: number;
  usePersonalFit: boolean;
  gradeYear: string;
  trackerEntry?: TrackerEntry;
  isHighlighted: boolean;
  onQuickStatus: (act: ActivityItem, statusVal: string) => void;
  onOpenMemo: (actId: string) => void;
  onLaunchAi: (payload: ActivityBridgePayload, mode: 'jd' | 'explain' | 'interview') => void;
  onRegisterDday: (act: ActivityItem) => void;
  onJumpStar: (stars: StarDraft[]) => void;
  onDeleteClipped?: (id: string) => void;
}

const ActivityCardItem = React.memo(function ActivityCardItem({
  row,
  scoreCutoff,
  usePersonalFit,
  gradeYear,
  trackerEntry: tr,
  isHighlighted,
  onQuickStatus,
  onOpenMemo,
  onLaunchAi,
  onRegisterDday,
  onJumpStar,
  onDeleteClipped,
}: ActivityCardItemProps) {
  const {act, stageFit, eligTag, benefitTag, noticeNote, jobMatch, fit, effectiveScore, starMatches} =
    row;
  const sType = act.source_type || 'official';
  const meta = META_MAP[sType] || META_MAP.official;
  const isHigh = effectiveScore >= scoreCutoff;
  const st = tr?.status || '';
  const linkHref = safeUrl(act.url);
  const actionable = isCareerActionableActivity(act);
  const is2ndFutureJd = gradeYear === '2' && stageFit === 'future_jd';
  const deltaLbl =
    usePersonalFit && fit.delta !== 0
      ? ` (${fit.delta > 0 ? `+${fit.delta}` : fit.delta})`
      : '';

  const eligVariant =
    eligTag === 'open_2nd'
      ? 'success'
      : eligTag === 'public_intern'
        ? 'teal'
        : eligTag === 'campus_must'
          ? 'info'
          : 'purple';

  return (
    <div
      data-entity-id={act.id}
      className={isHighlighted ? 'os-focus-highlight' : undefined}
    >
      <Card
        padding={4}
        variant={st ? 'purple' : act.isUserClipped ? 'teal' : isHigh ? 'muted' : 'default'}
      >
        <HStack hAlign="between" vAlign="start" gap={3} wrap="wrap">
          <VStack gap={1.5} width="100%" style={{flex: '1 1 320px', minWidth: 0}}>
            <div className="os-chip-row">
              <Badge
                label={`${isHigh ? '🔥' : '🗂️'} ${effectiveScore}점${deltaLbl}`}
                variant={isHigh ? 'success' : 'neutral'}
              />
              <Badge label={ELIGIBILITY_LABELS[eligTag]} variant={eligVariant} />
              {act.isUserClipped && <Badge label="📎 내 스크랩" variant="purple" />}
              {benefitTag && <Badge label={`🎁 ${benefitTag}`} variant="success" />}
              <Badge label={meta.badge} variant="neutral" />
              {act._isOrphanSnapshot && <Badge label="📦 스냅샷" variant="warning" />}
              <Badge label={act.source} variant="neutral" />
              <Badge label={act.deadline} variant="warning" />
              {jobMatch && jobMatch.readiness.total > 0 && (
                <Badge
                  label={`📚 ${jobMatch.job.category} ${jobMatch.readiness.earned.length}/${jobMatch.readiness.total}`}
                  variant="neutral"
                />
              )}
              {starMatches.length > 0 && (
                <Badge label={`✍️ STAR ${starMatches.length}건`} variant="purple" />
              )}
              {st && <Badge label={`📌 ${st}`} variant="purple" />}
            </div>

            <Heading level={4}>{act.title}</Heading>
            <Text type="body" size="sm">
              {act.summary}
            </Text>

            {noticeNote && (
              <div className="os-activity-notice-note" role="note">
                ⚠️ {noticeNote}
              </div>
            )}

            {act.match_reason && (
              <Text type="supporting" color="secondary" size="sm">
                💡 {act.match_reason}
              </Text>
            )}
            {usePersonalFit && fit.fitReasons.length > 0 && (
              <Text type="supporting" color="accent" size="sm" weight="bold">
                ✨ 맞춤 가점: {fit.fitReasons.join(' · ')}
              </Text>
            )}
            {(tr?.memo || tr?.appliedDate || tr?.deadlineDate) && (
              <Text type="supporting" color="secondary" size="sm">
                {tr.appliedDate ? `지원일: ${tr.appliedDate} · ` : ''}
                {tr.deadlineDate ? `마감: ${tr.deadlineDate} · ` : ''}
                {tr.memo ? `📝 ${tr.memo}` : ''}
              </Text>
            )}
          </VStack>

          <VStack gap={1.5} style={{minWidth: '185px'}} className="os-no-print">
            <Selector
              label="지원 상태 선택"
              isLabelHidden
              size="sm"
              value={st}
              onChange={(val) => onQuickStatus(act, val ?? '')}
              options={[
                {value: '', label: '☆ 상태 미지정'},
                ...TRACK_STATUSES.map((opt) => ({value: opt, label: opt})),
              ]}
            />
            <HStack gap={1.5} wrap="wrap">
              <Button
                label="📝 메모"
                size="sm"
                onClick={() => onOpenMemo(act.id)}
              />
              <Button
                label="📅 D-Day"
                size="sm"
                onClick={() => onRegisterDday(act)}
                tooltip="Tab 1 D-Day 달력에 마감일 등록"
              />
              {linkHref && (
                <Button
                  label={meta.btn}
                  size="sm"
                  href={linkHref}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              )}
            </HStack>
            <HStack gap={1.5} wrap="wrap">
              <Button
                label={is2ndFutureJd ? '🔭 JD역산' : '🤖 AI JD역산'}
                size="sm"
                variant={is2ndFutureJd ? 'primary' : 'secondary'}
                onClick={() =>
                  onLaunchAi(
                    {act, jobMatch, stars: starMatches, trackerEntry: tr || null},
                    'jd',
                  )
                }
              />
              <Button
                label={starMatches.length > 0 ? `✍️ STAR(${starMatches.length})` : '✍️ STAR'}
                size="sm"
                onClick={() => onJumpStar(starMatches)}
              />
              {sType === 'news' && (
                <Button
                  label="💡 2학년해설"
                  size="sm"
                  onClick={() =>
                    onLaunchAi(
                      {act, jobMatch, stars: starMatches, trackerEntry: tr || null},
                      'explain',
                    )
                  }
                />
              )}
              {actionable && gradeYear !== '2' && sType !== 'news' && (
                <Button
                  label="🎯 면접"
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    onLaunchAi(
                      {act, jobMatch, stars: starMatches, trackerEntry: tr || null},
                      'interview',
                    )
                  }
                />
              )}
              {act.isUserClipped && onDeleteClipped && (
                <Button
                  label="🗑️ 삭제"
                  size="sm"
                  variant="ghost"
                  onClick={() => onDeleteClipped(act.id)}
                />
              )}
            </HStack>
          </VStack>
        </HStack>
      </Card>
    </div>
  );
});

export function ActivityTab() {
  const {
    activities,
    clippedActivities,
    activitiesUpdatedAt,
    activitiesLoadError,
    schoolScanInfo,
    schoolBoardUrl,
    saraminMeta,
    appTracker,
    profile,
    bookmarkedLabs,
  } = useFeedState();
  const {
    upsertTrackerEntry,
    removeTrackerEntry,
    deleteClippedActivity,
    addDdayEntry,
  } = useFeedActions();
  const {allCourses, grades} = useAcademicState();
  const {starVault} = usePortfolioState();
  const {activitySearch, activityEligibilityFilter, highlightedEntity} = useUiState();
  const {
    setActivitySearch,
    setActivityEligibilityFilter,
    setTrackModalState,
    setIsClipperModalOpen,
    launchAiFromActivity,
    publishIntent,
    showNotice,
  } = useUiActions();

  useScrollToHighlightedEntity(highlightedEntity);

  const smartTab = (
    ['all', 'open_2nd', 'public_intern', 'campus_must', 'upper_3rd_plus', 'clipped'].includes(
      activityEligibilityFilter,
    )
      ? activityEligibilityFilter
      : 'all'
  ) as ActivitySmartTab;

  const [sourceType, setSourceType] = useState('all');
  const [category, setCategory] = useState('전체');
  const [tierFilter, setTierFilter] = useState('all');
  const [trackerFilter, setTrackerFilter] = useState('all');
  const [scoreCutoff, setScoreCutoff] = useState(70);
  const [usePersonalFit, setUsePersonalFit] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const deferredSearch = useDeferredValue(activitySearch);
  const isTrackingMode = trackerFilter !== 'all';

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [smartTab, sourceType, category, tierFilter, trackerFilter, deferredSearch]);

  // Ensure deep-linked activity is always visible
  useEffect(() => {
    if (highlightedEntity?.entityType === 'activity') {
      setTrackerFilter('all');
      setSourceType('all');
      setCategory('전체');
      setTierFilter('all');
      setActivityEligibilityFilter('all');
    }
  }, [highlightedEntity, setActivityEligibilityFilter]);

  const mergedPool = useMemo<ActivityItem[]>(() => {
    const existingIds = new Set(activities.map((a) => a.id));
    const list: ActivityItem[] = [...activities];
    Object.values(appTracker).forEach((entry) => {
      if (!entry || !entry.id || !entry.status) return;
      if (existingIds.has(entry.id)) return;
      if (isTrackingMode || entry.isManual || ACTIVE_KEEP_STATUSES.has(entry.status)) {
        const snap = entry.snapshot;
        list.unshift({
          id: entry.id,
          source_type: entry.isManual ? 'manual' : snap?.source_type || entry.sourceType || 'news',
          stage_fit: snap?.stage_fit || 'now_2nd',
          category: snap?.category || entry.category || '장비/현장',
          title: snap?.title || entry.title || '(제목 없음)',
          source: snap?.source || entry.source || (entry.isManual ? '수동 등록' : '과거 공고'),
          tags: entry.isManual
            ? ['수동등록']
            : [...new Set([...(snap?.tags || []), '보관스냅샷'])],
          deadline: entry.deadlineDate
            ? `마감 ${entry.deadlineDate}`
            : snap?.deadline || (entry.isManual ? '수동 등록' : '스냅샷 보존'),
          summary:
            snap?.summary ||
            (entry.memo ? `메모: ${entry.memo}` : '원본 피드에서 내려간 공고의 보존 스냅샷입니다.'),
          url: safeUrl(snap?.url || entry.url),
          match_score: typeof snap?.match_score === 'number' ? snap.match_score : 85,
          match_reason: entry.isManual
            ? '직접 등록한 관심/지원 공고'
            : snap?.match_reason || '스냅샷으로 영구 보존된 추적 공고',
          _isOrphanSnapshot: !entry.isManual,
        });
      }
    });
    return list;
  }, [activities, appTracker, isTrackingMode]);

  const tabCounts = useMemo(() => {
    const c: Record<ActivitySmartTab, number> = {
      all: mergedPool.length,
      open_2nd: 0,
      public_intern: 0,
      campus_must: 0,
      upper_3rd_plus: 0,
      clipped: clippedActivities.length,
    };
    mergedPool.forEach((a) => {
      c[inferEligibilityTag(a)]++;
    });
    return c;
  }, [mergedPool, clippedActivities.length]);

  const saraminCount = useMemo(
    () => mergedPool.filter((x) => x.source_type === 'saramin').length,
    [mergedPool],
  );
  const officialCount = useMemo(
    () => mergedPool.filter((x) => (x.source_type || 'official') === 'official').length,
    [mergedPool],
  );
  const schoolCount = useMemo(
    () => mergedPool.filter((x) => x.source_type === 'school').length,
    [mergedPool],
  );
  const newsCount = useMemo(
    () => mergedPool.filter((x) => x.source_type === 'news').length,
    [mergedPool],
  );

  const trackerCounts = useMemo(() => {
    const entries = Object.values(appTracker).filter((e) => e && e.status);
    const liveIds = new Set(activities.map((a) => a.id));
    const counts: Record<string, number> = Object.fromEntries(
      TRACK_STATUSES.map((st) => [st, 0]),
    );
    entries.forEach((e) => {
      if (counts[e.status] !== undefined) counts[e.status]++;
    });
    const orphanCount = entries.filter((e) => !e.isManual && !liveIds.has(e.id)).length;
    const hasSenior = ['서류제출', '면접', '합격', '불합격'].some((st) => counts[st] > 0);
    return {entries, counts, orphanCount, hasSenior};
  }, [appTracker, activities]);

  const shownStatuses =
    profile.grade === '2' && !trackerCounts.hasSenior
      ? ['관심', '지원예정', '보류']
      : TRACK_STATUSES;

  const finalItems = useMemo<EnrichedActivityRow[]>(() => {
    const kw = deferredSearch.trim().toLowerCase();
    const enriched: EnrichedActivityRow[] = mergedPool.map((act) => {
      const stageFit = inferStageFit(act);
      const eligTag = inferEligibilityTag(act);
      const benefitTag = inferBenefitTag(act);
      const noticeNote = inferNoticeNote(act);
      const jobMatch = matchActivityToJob(act, allCourses, grades);
      const fit = computePersonalFitMeta(act, profile, bookmarkedLabs, jobMatch);
      const effectiveScore = usePersonalFit ? fit.personalScore : fit.baseScore;
      const starMatches = findMatchingStarDrafts(act, jobMatch, starVault);
      return {
        act,
        stageFit,
        eligTag,
        benefitTag,
        noticeNote,
        jobMatch,
        fit,
        effectiveScore,
        starMatches,
      };
    });

    const filtered = enriched.filter(({act, eligTag}) => {
      const tr = appTracker[act.id];
      const st = tr?.status || '';
      if (trackerFilter === 'tracked' && !st) return false;
      if (trackerFilter === 'orphan' && !act._isOrphanSnapshot) return false;
      if (
        isTrackingMode &&
        trackerFilter !== 'tracked' &&
        trackerFilter !== 'orphan' &&
        st !== trackerFilter
      ) {
        return false;
      }
      if (!isTrackingMode) {
        if (smartTab === 'clipped' && !act.isUserClipped) return false;
        if (smartTab !== 'all' && smartTab !== 'clipped' && eligTag !== smartTab) return false;
      }
      const sType = act.source_type || 'official';
      if (sourceType !== 'all' && sType !== sourceType) return false;
      if (category !== '전체' && act.category !== category) return false;
      const hay = `${act.title} ${act.summary} ${act.source} ${act.match_reason || ''} ${tr?.memo || ''} ${(act.tags || []).join(' ')} ${act.noticeNote || ''} ${act.benefitTag || ''}`.toLowerCase();
      return !kw || hay.includes(kw);
    });

    if (usePersonalFit) {
      filtered.sort(
        (a, b) =>
          (b.act.isUserClipped ? 1 : 0) - (a.act.isUserClipped ? 1 : 0) ||
          b.effectiveScore - a.effectiveScore ||
          b.fit.baseScore - a.fit.baseScore,
      );
    }

    return isTrackingMode
      ? filtered
      : filtered.filter(
          (x) =>
            tierFilter === 'all' ||
            (tierFilter === 'high'
              ? x.effectiveScore >= scoreCutoff
              : x.effectiveScore < scoreCutoff),
        );
  }, [
    mergedPool,
    allCourses,
    grades,
    profile,
    bookmarkedLabs,
    usePersonalFit,
    starVault,
    appTracker,
    trackerFilter,
    isTrackingMode,
    smartTab,
    sourceType,
    category,
    deferredSearch,
    tierFilter,
    scoreCutoff,
  ]);

  const showSaraminAttr =
    sourceType === 'saramin' || finalItems.some((x) => x.act.source_type === 'saramin');

  const handleQuickStatus = (act: ActivityItem, statusVal: string) => {
    const prev = appTracker[act.id];
    if (!statusVal) {
      if (prev?.memo || prev?.appliedDate || prev?.deadlineDate) {
        upsertTrackerEntry({...prev, status: '', updatedAt: new Date().toISOString()});
      } else {
        removeTrackerEntry(act.id);
      }
      return;
    }
    const snapshot: ActivitySnapshot | null = act._isOrphanSnapshot
      ? prev?.snapshot || null
      : {
          title: act.title,
          source: act.source,
          source_type: act.source_type || 'official',
          stage_fit: act.stage_fit || inferStageFit(act),
          category: act.category,
          deadline: act.deadline,
          summary: act.summary,
          url: safeUrl(act.url),
          tags: (act.tags || []).filter((t) => t !== '보관스냅샷').slice(0, 6),
          match_score: typeof act.match_score === 'number' ? act.match_score : 85,
          match_reason: act.match_reason || '',
          capturedAt: prev?.snapshot?.capturedAt || new Date().toISOString(),
        };
    upsertTrackerEntry({
      ...(prev || {}),
      id: act.id,
      status: statusVal,
      title: prev?.title || snapshot?.title || act.title,
      source: prev?.source || snapshot?.source || act.source,
      sourceType: prev?.sourceType || snapshot?.source_type || act.source_type || 'official',
      category: prev?.category || snapshot?.category || act.category,
      url: prev?.url || snapshot?.url || act.url || '',
      isManual: Boolean(prev?.isManual || act.source_type === 'manual'),
      snapshot,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRegisterDday = (act: ActivityItem) => {
    const tr = appTracker[act.id];
    const parsedDate = tr?.deadlineDate || parseDeadlineDate(act.deadline);
    if (!parsedDate) {
      setTrackModalState({open: true, actId: act.id});
      showNotice('정확한 마감일(YYYY-MM-DD)이 없어 메모 모달에서 날짜를 지정해 등록하세요.', 'info');
      return;
    }
    const res = addDdayEntry(`[공고] ${act.title.slice(0, 34)}`, parsedDate, {
      url: safeUrl(act.url),
      internalTab: 'activity',
      source: act.source,
    });
    showNotice(
      res === 'dup'
        ? `이미 Tab 1 달력에 등록된 일정입니다. (${parsedDate})`
        : `Tab 1 D-Day 달력에 등록했습니다! (${parsedDate})`,
      res === 'dup' ? 'warning' : 'success',
    );
  };

  const handleJumpStar = (stars: StarDraft[]) => {
    if (stars.length > 0) {
      publishIntent({
        tab: 'ai',
        subTab: 'star',
        entityType: 'star',
        entityId: stars[0].id,
        openModal: 'starEdit',
        highlight: true,
      });
    } else {
      publishIntent({tab: 'ai', subTab: 'star'});
      showNotice('연결된 STAR 초안이 없어 Tab 5 STAR 작성 화면으로 이동했습니다.', 'info');
    }
  };

  const handleDeleteClipped = (id: string) => {
    deleteClippedActivity(id);
    showNotice('내 스크랩에서 공고를 삭제했습니다.', 'info');
  };

  const handleExportCsv = () => {
    const entries = trackerCounts.entries;
    if (!entries.length) {
      showNotice('내보낼 추적 기록이 없습니다.', 'warning');
      return;
    }
    const header = ['상태', '분야', '출처/기업', '공고명', '지원일', '마감일', '메모', 'URL', '수정시각'];
    const rows = entries
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map((e) => {
        const snap = e.snapshot;
        return [
          e.status,
          e.category || snap?.category || '',
          e.source || snap?.source || '',
          e.title || snap?.title || '',
          e.appliedDate || '',
          e.deadlineDate || '',
          e.memo || '',
          e.url || snap?.url || '',
          (e.updatedAt || '').slice(0, 10),
        ]
          .map(csvSafeCell)
          .join(',');
      });
    downloadTextFile(
      `sejong-applications-${new Date().toISOString().slice(0, 10)}.csv`,
      '\uFEFF' + [header.map(csvSafeCell).join(','), ...rows].join('\r\n'),
      'text/csv;charset=utf-8;',
    );
    showNotice('지원 현황 CSV를 내보냈습니다.', 'success');
  };

  const visibleRows = finalItems.slice(0, visibleCount);
  const remainingCount = Math.max(0, finalItems.length - visibleRows.length);

  return (
    <VStack gap={4}>
      {/* Feed Status Banner */}
      <Card padding={3} variant="muted">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text type="label" weight="bold" size="sm">
              🤖 취업 인텔리전스 허브:
            </Text>
            <Badge label={activitiesUpdatedAt} variant="purple" />
          </HStack>
          <Text type="supporting" color="secondary" size="sm">
            {schoolScanInfo ? `🏫 ${schoolScanInfo}` : ''}
            {saraminMeta.loadedFromLocal ? `  |  🔒 사람인 로컬 피드: ${saraminMeta.info}` : ''}
          </Text>
        </HStack>
      </Card>

      {/* Monthly JOBDA Tracker & Active Season Checks (Tab 4 isolated) */}
      <RoutineSeasonBar />

      {/* Closed-Network & Private Platform 1-Click Preset Launcher */}
      <CareerLauncherBar />

      {/* Main Intelligence Feed & Application Pipeline */}
      <Card padding={5} elevation="low">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <Heading level={2}>📢 취업 인텔리전스 피드 · 지원 파이프라인</Heading>
              <Text type="supporting" color="secondary" size="sm">
                2학년 즉시도전 · 공기업 체험인턴 · 교내 경진대회 · 미래 JD 역산 · 내 스크랩을 한곳에서 통합 관리합니다.
              </Text>
            </VStack>
            <HStack gap={1.5} wrap="wrap" className="os-no-print">
              <Button
                label="📎 Dual AI 공고 클리퍼"
                size="sm"
                variant="primary"
                onClick={() => setIsClipperModalOpen(true)}
              />
              <Button
                label="+ 수동 추적"
                size="sm"
                onClick={() => setTrackModalState({open: true, isManual: true})}
              />
              <Button label="📊 CSV" size="sm" onClick={handleExportCsv} />
            </HStack>
          </HStack>

          {/* 6 Expanded Smart Filter Tabs */}
          <div className="os-seg-scroll">
            <SegmentedControl
              label="공고 스마트 단계 탭"
              size="sm"
              value={smartTab}
              onChange={(v) =>
                startTransition(() => setActivityEligibilityFilter(v as ActivitySmartTab))
              }
            >
              <SegmentedControlItem value="all" label={`📋 전체 (${tabCounts.all})`} />
              <SegmentedControlItem value="open_2nd" label={`🎯 2학년 즉시도전 (${tabCounts.open_2nd})`} />
              <SegmentedControlItem value="public_intern" label={`🏛️ 공기업·체험인턴 (${tabCounts.public_intern})`} />
              <SegmentedControlItem value="campus_must" label={`🏫 교내·경진대회 (${tabCounts.campus_must})`} />
              <SegmentedControlItem value="upper_3rd_plus" label={`🔭 미래 JD·3학년+ (${tabCounts.upper_3rd_plus})`} />
              <SegmentedControlItem value="clipped" label={`📎 내 스크랩 (${tabCounts.clipped})`} />
            </SegmentedControl>
          </div>

          {/* Tracker pipeline chips */}
          <div className="os-chip-row">
            <Button
              label={`전체 보기 ${mergedPool.length}`}
              size="sm"
              variant={trackerFilter === 'all' ? 'primary' : 'secondary'}
              onClick={() => startTransition(() => setTrackerFilter('all'))}
            />
            <Button
              label={`📌 추적중 ${trackerCounts.entries.length}`}
              size="sm"
              variant={trackerFilter === 'tracked' ? 'primary' : 'secondary'}
              onClick={() => startTransition(() => setTrackerFilter('tracked'))}
            />
            {shownStatuses.map((st) => (
              <Button
                key={st}
                label={`${st} ${trackerCounts.counts[st]}`}
                size="sm"
                variant={trackerFilter === st ? 'primary' : 'secondary'}
                onClick={() => startTransition(() => setTrackerFilter(st))}
              />
            ))}
            {trackerCounts.orphanCount > 0 && (
              <Button
                label={`📦 보관스냅샷 ${trackerCounts.orphanCount}`}
                size="sm"
                variant={trackerFilter === 'orphan' ? 'primary' : 'secondary'}
                onClick={() => startTransition(() => setTrackerFilter('orphan'))}
              />
            )}
          </div>

          {/* Unified filter bar */}
          <div className="os-grid-4">
            <TextInput
              label="공고 검색"
              isLabelHidden
              size="sm"
              startIcon="search"
              hasClear
              value={activitySearch}
              onChange={setActivitySearch}
              placeholder="공고 · 기업 · 직무 · 혜택 검색..."
            />
            <Selector
              label="출처 필터"
              isLabelHidden
              size="sm"
              value={sourceType}
              onChange={(v) => v && startTransition(() => setSourceType(v))}
              options={[
                {value: 'all', label: `출처: 전체 (${mergedPool.length})`},
                {value: 'official', label: `🏢 공식 (${officialCount})`},
                {value: 'school', label: `🏫 학교 (${schoolCount})`},
                ...(saraminCount > 0
                  ? [{value: 'saramin', label: `💼 사람인 (${saraminCount})`}]
                  : []),
                {value: 'news', label: `📰 뉴스 (${newsCount})`},
                {value: 'manual', label: `📎 내 스크랩/수동 (${clippedActivities.length})`},
              ]}
            />
            <Selector
              label="분야 필터"
              isLabelHidden
              size="sm"
              value={category}
              onChange={(v) => v && startTransition(() => setCategory(v))}
              options={[
                {value: '전체', label: '분야: 전체'},
                {value: '반도체/공정', label: '반도체/공정'},
                {value: '장비/현장', label: '장비/현장'},
                {value: '교내/연구', label: '교내/연구'},
                {value: '자격/어학', label: '자격/어학'},
              ]}
            />
            <HStack gap={1.5}>
              <div style={{flex: 1}}>
                <Selector
                  label="등급 필터"
                  isLabelHidden
                  size="sm"
                  value={tierFilter}
                  onChange={(v) => v && startTransition(() => setTierFilter(v))}
                  options={[
                    {value: 'all', label: '등급: 전체'},
                    {value: 'high', label: `🔥 강력추천 ${scoreCutoff}+`},
                    {value: 'explore', label: `🗂️ 참고·탐색 <${scoreCutoff}`},
                  ]}
                />
              </div>
              <Button
                label={usePersonalFit ? '✨ 맞춤 ON' : '맞춤 OFF'}
                size="sm"
                variant={usePersonalFit ? 'primary' : 'secondary'}
                onClick={() => startTransition(() => setUsePersonalFit((v) => !v))}
              />
            </HStack>
          </div>

          <Collapsible
            defaultIsOpen={false}
            trigger={
              <Text type="supporting" weight="bold" size="sm">
                🎚️ 추천 점수 기준선 조정 ({scoreCutoff}점 · 표시 중 {visibleRows.length}/{finalItems.length}건)
              </Text>
            }
          >
            <div style={{paddingTop: '10px', maxWidth: '380px'}}>
              <Slider
                label={`강력추천 커트라인: ${scoreCutoff}점`}
                min={50}
                max={90}
                step={5}
                value={scoreCutoff}
                onChange={(v: number | [number, number]) =>
                  typeof v === 'number' && setScoreCutoff(v)
                }
              />
            </div>
          </Collapsible>

          {showSaraminAttr && (
            <Banner status="info" title="사람인 Open API 연동 공고 포함 (로컬 전용 피드)">
              <Link href={saraminMeta.url} isExternalLink size="sm">
                {saraminMeta.attribution} ↗
              </Link>
            </Banner>
          )}

          {activitiesLoadError ? (
            <Banner status="warning" title="공고 피드(activities.json)를 불러오지 못했습니다.">
              <Text type="supporting" size="sm">
                Vite 개발 서버(`npm run dev`)에서 `web/activities.json`이 자동 서빙됩니다. `python bot/crawler.py` 실행 여부를 확인하세요.
              </Text>
            </Banner>
          ) : finalItems.length === 0 ? (
            smartTab === 'clipped' ? (
              <Banner status="info" title="아직 내 스크랩에 저장된 공고가 없습니다.">
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Text type="supporting" size="sm">
                    유드림 포스터나 링커리어·자소설·에브리타임 공고를 Dual AI 클리퍼로 10초 만에 추가해 보세요.
                  </Text>
                  <Button
                    label="📎 Dual AI 공고 클리퍼 열기"
                    size="sm"
                    variant="primary"
                    onClick={() => setIsClipperModalOpen(true)}
                  />
                </HStack>
              </Banner>
            ) : sourceType === 'school' && !isTrackingMode ? (
              <Banner status="info" title="세종대 AI융합전자 공지사항 자동 감시 중">
                <Link href={safeUrl(schoolBoardUrl) || '#'} isExternalLink size="sm">
                  학과 게시판 열기 ↗
                </Link>
              </Banner>
            ) : (
              <Text type="supporting" color="secondary" size="sm">
                현재 필터 조건에 해당하는 공고가 없습니다.
              </Text>
            )
          ) : (
            <VStack gap={2}>
              {visibleRows.map((row) => (
                <ActivityCardItem
                  key={row.act.id}
                  row={row}
                  scoreCutoff={scoreCutoff}
                  usePersonalFit={usePersonalFit}
                  gradeYear={profile.grade}
                  trackerEntry={appTracker[row.act.id]}
                  isHighlighted={highlightedEntity?.entityId === row.act.id}
                  onQuickStatus={handleQuickStatus}
                  onOpenMemo={(actId) => setTrackModalState({open: true, actId})}
                  onLaunchAi={launchAiFromActivity}
                  onRegisterDday={handleRegisterDday}
                  onJumpStar={handleJumpStar}
                  onDeleteClipped={handleDeleteClipped}
                />
              ))}

              {remainingCount > 0 && (
                <HStack hAlign="center" gap={2} paddingBlockStart={2} className="os-no-print">
                  <Button
                    label={`+ ${Math.min(PAGE_SIZE, remainingCount)}건 더 보기 (남은 ${remainingCount}건)`}
                    variant="secondary"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  />
                  <Button
                    label={`전체 ${finalItems.length}건 모두 펼치기`}
                    variant="ghost"
                    onClick={() => setVisibleCount(finalItems.length)}
                  />
                </HStack>
              )}
            </VStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
