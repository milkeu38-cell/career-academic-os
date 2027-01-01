import React, {startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
import {Icon} from '../../components/ui/Icon';
import {
  EmptyState,
  KbdHint,
  PopoverMenu,
  SegmentedControl,
  SlideDrawer,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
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
  stripUiEmojis,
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
  ACTIVITY_SOURCE_GROUP_OPTIONS,
  INBOX_SORT_OPTIONS,
  classifyActivitySourceGroup,
  extractActivityRecencyTs,
  sortActivityInboxRows,
  type ActivitySourceGroupFilter,
  type InboxSortMode,
} from '../../utils/activityInbox';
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

const SOURCE_LABELS: Record<ActivitySourceType, string> = {
  official: '공식 포털',
  school: '학과 공지',
  saramin: '사람인',
  news: '뉴스',
  manual: '스크랩/수동',
};

interface EnrichedActivityRow {
  act: ActivityItem;
  stageFit: StageFit;
  eligTag: EligibilityTag;
  sourceGroupKey: Exclude<ActivitySourceGroupFilter, 'all'>;
  benefitTag?: string;
  noticeNote?: string;
  jobMatch: {job: Job; readiness: JobCourseReadiness} | null;
  fit: ReturnType<typeof computePersonalFitMeta>;
  effectiveScore: number;
  baseScore: number;
  starMatches: StarDraft[];
  deadlineShort: string;
  deadlineDiff: number | null;
  recencyTs: number;
  originalIndex: number;
}

function computeDeadlineDisplay(raw: string, overrideDate?: string): {label: string; diff: number | null} {
  const ymd = overrideDate || parseDeadlineDate(raw);
  if (ymd) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(`${ymd}T00:00:00`).getTime() - today.getTime()) / 86400000);
    if (Number.isFinite(diff)) {
      if (diff === 0) return {label: 'D-DAY', diff};
      if (diff > 0) return {label: `D-${diff}`, diff};
      return {label: `D+${Math.abs(diff)}`, diff};
    }
  }
  const clean = String(raw || '상시').replace(/^마감\s*/, '').trim();
  return {label: clean.length > 10 ? `${clean.slice(0, 10)}…` : clean, diff: null};
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

interface ActivityInboxRowProps {
  row: EnrichedActivityRow;
  scoreCutoff: number;
  trackerEntry?: TrackerEntry;
  isFocused: boolean;
  isHighlighted: boolean;
  onSelect: (actId: string) => void;
  onQuickStatus: (act: ActivityItem, statusVal: string) => void;
}

const ActivityInboxRow = React.memo(function ActivityInboxRow({
  row,
  scoreCutoff,
  trackerEntry: tr,
  isFocused,
  isHighlighted,
  onSelect,
  onQuickStatus,
}: ActivityInboxRowProps) {
  const {act, eligTag, benefitTag, noticeNote, effectiveScore, deadlineShort, deadlineDiff} = row;
  const st = tr?.status || '';
  const isTop = effectiveScore >= 85;
  const isHigh = !isTop && effectiveScore >= Math.min(scoreCutoff, 70);
  const dotTone: StatusDotTone =
    st === '합격'
      ? 'success'
      : st === '면접' || st === '서류제출' || st === '지원예정'
        ? 'accent'
        : noticeNote
          ? 'warning'
          : isTop
            ? 'success'
            : isHigh
              ? 'info'
              : 'neutral';

  const metaLine = [
    act.source,
    ELIGIBILITY_LABELS[eligTag],
    benefitTag || '',
    act.isUserClipped ? '스크랩' : '',
    act._isOrphanSnapshot ? '스냅샷' : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const deadlineTone =
    deadlineDiff !== null && deadlineDiff >= 0 && deadlineDiff <= 7
      ? 'danger'
      : deadlineDiff !== null && deadlineDiff >= 0 && deadlineDiff <= 14
        ? 'warning'
        : undefined;

  return (
    <div
      data-entity-id={act.id}
      role="button"
      tabIndex={0}
      className={[
        'os-inbox-item',
        isFocused ? 'is-selected' : '',
        isHighlighted ? 'os-focus-highlight' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={() => onSelect(act.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(act.id);
        }
      }}
    >
      <div className="os-inbox-item-lead">
        <StatusDot tone={dotTone} size={6} />
        <div className="os-inbox-item-text">
          <span className="os-inbox-item-title">{act.title}</span>
          <span className="os-inbox-item-meta">{metaLine}</span>
        </div>
      </div>

      <div className="os-inbox-item-end">
        {noticeNote && (
          <span
            title={noticeNote}
            aria-label={`주의: ${noticeNote}`}
            style={{color: 'var(--os-warning)', display: 'inline-flex', alignItems: 'center'}}
          >
            <Icon name="alertTriangle" size={14} />
          </span>
        )}
        <span
          className={`os-inbox-score os-num${isTop ? ' is-top' : isHigh ? ' is-high' : ''}`}
          title="적합도 점수"
        >
          {effectiveScore}
        </span>
        {deadlineTone ? (
          <span
            className="os-tag os-num"
            data-tone={deadlineTone}
            style={{minWidth: '58px', justifyContent: 'center'}}
            title={act.deadline}
          >
            {deadlineShort}
          </span>
        ) : (
          <span className="os-inbox-deadline os-num" title={act.deadline}>
            {deadlineShort}
          </span>
        )}
        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <select
            className="os-select-xs"
            style={{width: '86px'}}
            aria-label={`${act.title} 지원 상태`}
            value={st}
            onChange={(e) => onQuickStatus(act, e.target.value)}
          >
            <option value="">미지정</option>
            {TRACK_STATUSES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>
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

  const [sourceGroupFilter, setSourceGroupFilter] = useState<ActivitySourceGroupFilter>('all');
  const [sourceType, setSourceType] = useState('all');
  const [category, setCategory] = useState('전체');
  const [trackerFilter, setTrackerFilter] = useState('all');
  const [sortMode, setSortMode] = useState<InboxSortMode>('fit');
  const [scoreCutoff, setScoreCutoff] = useState(70);
  const [usePersonalFit, setUsePersonalFit] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Keyboard focus & SlideDrawer selected activity
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [drawerActId, setDrawerActId] = useState<string | null>(null);

  const deferredSearch = useDeferredValue(activitySearch);
  const isTrackingMode = trackerFilter !== 'all';

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setFocusedIndex(-1);
  }, [smartTab, sourceGroupFilter, sourceType, category, trackerFilter, sortMode, deferredSearch]);

  useEffect(() => {
    if (highlightedEntity?.entityType === 'activity') {
      setTrackerFilter('all');
      setSourceGroupFilter('all');
      setSourceType('all');
      setCategory('전체');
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
    return {entries, counts, orphanCount};
  }, [appTracker, activities]);

  const finalItems = useMemo<EnrichedActivityRow[]>(() => {
    const kw = deferredSearch.trim().toLowerCase();
    const enriched: EnrichedActivityRow[] = mergedPool.map((act, originalIndex) => {
      const stageFit = inferStageFit(act);
      const eligTag = inferEligibilityTag(act);
      const sourceGroupKey = classifyActivitySourceGroup(act);
      const benefitTag = inferBenefitTag(act);
      const noticeNote = inferNoticeNote(act);
      const jobMatch = matchActivityToJob(act, allCourses, grades);
      const fit = computePersonalFitMeta(act, profile, bookmarkedLabs, jobMatch);
      const effectiveScore = usePersonalFit ? fit.personalScore : fit.baseScore;
      const starMatches = findMatchingStarDrafts(act, jobMatch, starVault);
      const tr = appTracker[act.id];
      const dd = computeDeadlineDisplay(act.deadline, tr?.deadlineDate);
      const recencyTs = extractActivityRecencyTs(act, tr?.updatedAt);
      return {
        act,
        stageFit,
        eligTag,
        sourceGroupKey,
        benefitTag,
        noticeNote,
        jobMatch,
        fit,
        effectiveScore,
        baseScore: fit.baseScore,
        starMatches,
        deadlineShort: dd.label,
        deadlineDiff: dd.diff,
        recencyTs,
        originalIndex,
      };
    });

    const filtered = enriched.filter(({act, eligTag, sourceGroupKey}) => {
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
      if (sourceGroupFilter !== 'all' && sourceGroupKey !== sourceGroupFilter) return false;
      const sType = act.source_type || 'official';
      if (sourceType !== 'all' && sType !== sourceType) return false;
      if (category !== '전체' && act.category !== category) return false;
      const hay = `${act.title} ${act.summary} ${act.source} ${act.match_reason || ''} ${tr?.memo || ''} ${(act.tags || []).join(' ')} ${act.noticeNote || ''} ${act.benefitTag || ''}`.toLowerCase();
      return !kw || hay.includes(kw);
    });

    return sortActivityInboxRows(filtered, sortMode);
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
    sourceGroupFilter,
    sourceType,
    category,
    deferredSearch,
    sortMode,
  ]);

  const visibleRows = useMemo(
    () => finalItems.slice(0, visibleCount),
    [finalItems, visibleCount],
  );
  const remainingCount = Math.max(0, finalItems.length - visibleRows.length);

  // j/k/Enter Keyboard Navigation across Linear Inbox rows
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (drawerActId) return;
      if (typeof document !== 'undefined' && document.querySelector('dialog[open]')) return;

      if (e.key === 'j' && visibleRows.length > 0) {
        e.preventDefault();
        setFocusedIndex((prev) => Math.min(visibleRows.length - 1, prev + 1));
      } else if (e.key === 'k' && visibleRows.length > 0) {
        e.preventDefault();
        setFocusedIndex((prev) => Math.max(0, prev <= 0 ? 0 : prev - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0 && visibleRows[focusedIndex]) {
        e.preventDefault();
        setDrawerActId(visibleRows[focusedIndex].act.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visibleRows, focusedIndex, drawerActId]);

  const showSaraminAttr =
    saraminMeta.loadedFromLocal ||
    sourceType === 'saramin' ||
    finalItems.some((x) => x.act.source_type === 'saramin');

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
      showNotice('정확한 마감일(YYYY-MM-DD)이 없어 메모 모달에서 날짜를 지정하세요.', 'info');
      return;
    }
    const res = addDdayEntry(`[공고] ${act.title.slice(0, 34)}`, parsedDate, {
      url: safeUrl(act.url),
      internalTab: 'activity',
      source: act.source,
    });
    showNotice(
      res === 'dup'
        ? `이미 달력에 등록된 일정입니다. (${parsedDate})`
        : `홈 D-Day 달력에 등록했습니다. (${parsedDate})`,
      res === 'dup' ? 'warning' : 'success',
    );
  };

  const handleJumpStar = (stars: StarDraft[]) => {
    setDrawerActId(null);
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
      showNotice('연결된 STAR 초안이 없어 STAR 작성 화면으로 이동했습니다.', 'info');
    }
  };

  const handleDeleteClipped = (id: string) => {
    deleteClippedActivity(id);
    setDrawerActId(null);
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

  const activeRow = drawerActId ? finalItems.find((x) => x.act.id === drawerActId) ?? null : null;
  const activeFilterCount =
    (sourceType !== 'all' ? 1 : 0) + (category !== '전체' ? 1 : 0) + (!usePersonalFit ? 1 : 0);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
      {/* Sticky Control Bar */}
      <div className="os-sticky-subnav os-inbox-bar os-no-print">
        {/* Row 1: 6-Stage Segment + 3 Compact Right Controls */}
        <div className="os-inbox-row-top">
          <SegmentedControl
            ariaLabel="공고 단계 필터"
            size="sm"
            value={smartTab}
            onChange={(v) => startTransition(() => setActivityEligibilityFilter(v as ActivitySmartTab))}
            options={[
              {value: 'all', label: '전체', count: tabCounts.all},
              {value: 'open_2nd', label: '2학년 도전', count: tabCounts.open_2nd},
              {value: 'public_intern', label: '공기업·인턴', count: tabCounts.public_intern},
              {value: 'campus_must', label: '교내·경진', count: tabCounts.campus_must},
              {value: 'upper_3rd_plus', label: '미래 JD', count: tabCounts.upper_3rd_plus},
              {value: 'clipped', label: '내 스크랩', count: tabCounts.clipped},
            ]}
          />

          <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
            <RoutineSeasonBar />
            <CareerLauncherBar />
            <button
              type="button"
              className="os-btn is-xs is-primary"
              onClick={() => setIsClipperModalOpen(true)}
            >
              <Icon name="plus" size={12} />
              <span>클리핑</span>
            </button>
          </div>
        </div>

        {/* Row 2: Quiet Search + Tracker Status + Sort + Advanced Filter Popover + CSV + Saramin Attribution */}
        <div className="os-inbox-row-sub">
          <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: '1 1 320px', minWidth: 0}}>
            <div className="os-search-box" style={{flex: '1 1 200px'}}>
              <Icon name="search" size={14} />
              <input
                type="text"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="공고 · 기관 · 직무 · 혜택 검색..."
                aria-label="공고 검색"
              />
              {activitySearch && (
                <button
                  type="button"
                  className="os-palette-clear-btn"
                  onClick={() => setActivitySearch('')}
                  aria-label="검색어 지우기"
                >
                  <Icon name="x" size={13} />
                </button>
              )}
            </div>

            <select
              className="os-select-sm"
              aria-label="출처 그룹 필터"
              value={sourceGroupFilter}
              onChange={(e) =>
                startTransition(() =>
                  setSourceGroupFilter(e.target.value as ActivitySourceGroupFilter),
                )
              }
            >
              {ACTIVITY_SOURCE_GROUP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              className="os-select-sm"
              aria-label="지원 상태 필터"
              value={trackerFilter}
              onChange={(e) => startTransition(() => setTrackerFilter(e.target.value))}
            >
              <option value="all">상태: 전체 ({mergedPool.length})</option>
              <option value="tracked">추적중 ({trackerCounts.entries.length})</option>
              {TRACK_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st} ({trackerCounts.counts[st]})
                </option>
              ))}
              {trackerCounts.orphanCount > 0 && (
                <option value="orphan">보관스냅샷 ({trackerCounts.orphanCount})</option>
              )}
            </select>

            <select
              className="os-select-sm"
              aria-label="정렬 기준"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as InboxSortMode)}
            >
              {INBOX_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  정렬: {opt.label}
                </option>
              ))}
            </select>

            <PopoverMenu
              ariaLabel="세부 필터 및 피드 옵션"
              align="end"
              width={290}
              trigger={({toggle, isOpen, triggerId, menuId}) => (
                <button
                  id={triggerId}
                  type="button"
                  className={`os-btn is-xs${isOpen || activeFilterCount > 0 ? ' is-active' : ''}`}
                  aria-expanded={isOpen}
                  aria-controls={menuId}
                  onClick={toggle}
                >
                  <Icon name="filter" size={12} />
                  <span>필터{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                </button>
              )}
            >
              {({close}) => (
                <div style={{padding: '10px', display: 'flex', flexDirection: 'column', gap: '10px'}}>
                  <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                    <span>출처</span>
                    <select
                      className="os-select-sm"
                      value={sourceType}
                      onChange={(e) => startTransition(() => setSourceType(e.target.value))}
                    >
                      <option value="all">전체 출처</option>
                      <option value="official">공식 포털</option>
                      <option value="school">학과 공지</option>
                      {saraminMeta.loadedFromLocal && <option value="saramin">사람인 (로컬)</option>}
                      <option value="news">산업 뉴스</option>
                      <option value="manual">내 스크랩 / 수동</option>
                    </select>
                  </label>

                  <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                    <span>분야</span>
                    <select
                      className="os-select-sm"
                      value={category}
                      onChange={(e) => startTransition(() => setCategory(e.target.value))}
                    >
                      <option value="전체">전체 분야</option>
                      <option value="반도체/공정">반도체/공정</option>
                      <option value="장비/현장">장비/현장</option>
                      <option value="교내/연구">교내/연구</option>
                      <option value="자격/어학">자격/어학</option>
                    </select>
                  </label>

                  <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                    <span className="os-num">강력추천 기준선: {scoreCutoff}점</span>
                    <input
                      type="range"
                      min={50}
                      max={90}
                      step={5}
                      value={scoreCutoff}
                      onChange={(e) => setScoreCutoff(Number(e.target.value))}
                      style={{accentColor: 'var(--os-accent)'}}
                    />
                  </label>

                  <label style={{display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.78rem', cursor: 'pointer'}}>
                    <input
                      type="checkbox"
                      checked={usePersonalFit}
                      onChange={(e) => setUsePersonalFit(e.target.checked)}
                      style={{accentColor: 'var(--os-accent)'}}
                    />
                    <span>내 3축 · 이수과목 개인 가점 반영</span>
                  </label>

                  <div style={{borderTop: '1px solid var(--os-border-hairline)', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px'}}>
                    <button
                      type="button"
                      className="os-btn is-xs"
                      onClick={() => {
                        close();
                        setTrackModalState({open: true, isManual: true});
                      }}
                    >
                      <Icon name="plus" size={12} />
                      <span>수동 추적 추가</span>
                    </button>
                    <span className="os-meta-line os-num">{activitiesUpdatedAt}</span>
                  </div>
                  {schoolScanInfo && <div className="os-meta-line">{schoolScanInfo}</div>}
                </div>
              )}
            </PopoverMenu>

            <button
              type="button"
              className="os-btn is-xs is-icon"
              onClick={handleExportCsv}
              title="지원 현황 CSV 내보내기"
              aria-label="지원 현황 CSV 내보내기"
            >
              <Icon name="download" size={13} />
            </button>
          </div>

          <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0}}>
            <span className="os-meta-line os-num" style={{display: 'inline-flex', alignItems: 'center', gap: '5px'}}>
              <span>{finalItems.length}건</span>
              <KbdHint keys={['J', 'K', '↵']} />
            </span>
            {showSaraminAttr && (
              <a
                href={safeUrl(saraminMeta.url) || 'https://www.saramin.co.kr'}
                target="_blank"
                rel="noopener noreferrer"
                className="os-ext-link"
                style={{fontSize: '0.73rem'}}
              >
                <span>{saraminMeta.attribution}</span>
                <Icon name="externalLink" size={11} />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Linear Opportunity Inbox Feed */}
      {activitiesLoadError ? (
        <EmptyState
          icon="alertTriangle"
          title="공고 피드(activities.json)를 불러오지 못했습니다"
          description="개발 서버(npm run dev) 또는 bot/crawler.py 수집 상태를 확인하세요."
        />
      ) : finalItems.length === 0 ? (
        smartTab === 'clipped' ? (
          <EmptyState
            icon="paperclip"
            title="내 스크랩에 저장된 공고가 없습니다"
            description="유드림 포스터나 링커리어·자소설 공고를 클리퍼로 10초 만에 구조화해 저장하세요."
            action={{
              label: '공고 클리퍼 열기',
              icon: 'plus',
              onClick: () => setIsClipperModalOpen(true),
            }}
          />
        ) : sourceType === 'school' && !isTrackingMode ? (
          <EmptyState
            icon="bookOpen"
            title="학과 공지 필터 결과 없음"
            description="세종대 AI융합전자 학과 게시판에서 최신 공지를 직접 확인할 수 있습니다."
            action={{
              label: '학과 게시판 열기',
              icon: 'externalLink',
              onClick: () => {
                const href = safeUrl(schoolBoardUrl);
                if (href) window.open(href, '_blank', 'noopener,noreferrer');
              },
            }}
          />
        ) : (
          <EmptyState
            icon="inbox"
            title="조건에 해당하는 공고가 없습니다"
            description="검색어 또는 단계·상태 필터를 초기화해 보세요."
            action={{
              label: '필터 초기화',
              icon: 'rotateCcw',
              onClick: () => {
                setActivitySearch('');
                setTrackerFilter('all');
                setSourceGroupFilter('all');
                setSourceType('all');
                setCategory('전체');
                setActivityEligibilityFilter('all');
              },
            }}
          />
        )
      ) : (
        <>
          <div className="os-inbox-list" role="list" aria-label="공고 인박스 목록">
            {visibleRows.map((row, idx) => (
              <ActivityInboxRow
                key={row.act.id}
                row={row}
                scoreCutoff={scoreCutoff}
                trackerEntry={appTracker[row.act.id]}
                isFocused={focusedIndex === idx || drawerActId === row.act.id}
                isHighlighted={highlightedEntity?.entityId === row.act.id}
                onSelect={(id) => {
                  setFocusedIndex(idx);
                  setDrawerActId(id);
                }}
                onQuickStatus={handleQuickStatus}
              />
            ))}
          </div>

          {remainingCount > 0 && (
            <div style={{display: 'flex', justifyContent: 'center', gap: '8px', paddingTop: '4px'}} className="os-no-print">
              <button
                type="button"
                className="os-btn"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                <span className="os-num">
                  +{Math.min(PAGE_SIZE, remainingCount)}건 더 보기 (남은 {remainingCount}건)
                </span>
              </button>
              <button
                type="button"
                className="os-btn is-ghost"
                onClick={() => setVisibleCount(finalItems.length)}
              >
                <span className="os-num">전체 {finalItems.length}건 펼치기</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Right SlideDrawer Opportunity Detail Inspector */}
      <SlideDrawer
        isOpen={Boolean(activeRow)}
        onClose={() => setDrawerActId(null)}
        title={activeRow?.act.title || ''}
        subtitle={
          activeRow
            ? `${activeRow.act.source} · ${SOURCE_LABELS[activeRow.act.source_type || 'official']} · ${activeRow.act.deadline}`
            : undefined
        }
        width={460}
      >
        {activeRow &&
          (() => {
            const {
              act,
              stageFit,
              eligTag,
              benefitTag,
              noticeNote,
              jobMatch,
              fit,
              effectiveScore,
              starMatches,
            } = activeRow;
            const tr = appTracker[act.id];
            const st = tr?.status || '';
            const sType = act.source_type || 'official';
            const linkHref = safeUrl(act.url);
            const actionable = isCareerActionableActivity(act);
            const is2ndFutureJd = profile.grade === '2' && stageFit === 'future_jd';
            const payload: ActivityBridgePayload = {
              act,
              jobMatch,
              stars: starMatches,
              trackerEntry: tr || null,
            };

            return (
              <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
                {/* Score, Tag & Inline Status Row */}
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingBottom: '14px', borderBottom: '1px solid var(--os-border-hairline)'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                    <span className="os-tag" data-tone={eligTag === 'open_2nd' ? 'success' : 'accent'}>
                      {ELIGIBILITY_LABELS[eligTag]}
                    </span>
                    <span className="os-num" style={{fontSize: '0.88rem', fontWeight: 700, color: effectiveScore >= 85 ? 'var(--os-success-text)' : effectiveScore >= 70 ? 'var(--os-info)' : 'var(--os-ink-primary)'}}>
                      적합도 {effectiveScore}점
                      {usePersonalFit && fit.delta !== 0
                        ? ` (${fit.delta > 0 ? `+${fit.delta}` : fit.delta})`
                        : ''}
                    </span>
                  </div>

                  <select
                    className="os-select-xs"
                    aria-label="지원 상태 변경"
                    value={st}
                    onChange={(e) => handleQuickStatus(act, e.target.value)}
                  >
                    <option value="">상태 미지정</option>
                    {TRACK_STATUSES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Notice Warning Note (IDEC / KTL etc.) */}
                {noticeNote && (
                  <div className="os-prov-block" data-kind="minority">
                    <span className="os-prov-label" style={{color: 'var(--os-warning)'}}>
                      주의 사항
                    </span>
                    <span style={{fontSize: '13px', color: 'var(--os-ink-primary)', fontWeight: 500, lineHeight: 1.55}}>
                      {noticeNote}
                    </span>
                  </div>
                )}

                {/* Summary */}
                <p style={{margin: 0, fontSize: '14px', color: 'var(--os-ink-body)', lineHeight: 1.7}}>
                  {act.summary}
                </p>

                {/* Metadata KV */}
                <div className="os-inspector-kv">
                  <span className="os-inspector-k">분야</span>
                  <span className="os-inspector-v">{act.category}</span>
                  <span className="os-inspector-k">일정 · 마감</span>
                  <span className="os-inspector-v os-num">{act.deadline}</span>
                  {benefitTag && (
                    <>
                      <span className="os-inspector-k">혜택</span>
                      <span className="os-inspector-v">{benefitTag}</span>
                    </>
                  )}
                  {jobMatch && (
                    <>
                      <span className="os-inspector-k">매칭 직무</span>
                      <span className="os-inspector-v os-num">
                        {jobMatch.job.title}
                        {jobMatch.readiness.total > 0
                          ? ` (과목 ${jobMatch.readiness.earned.length}/${jobMatch.readiness.total})`
                          : ''}
                      </span>
                    </>
                  )}
                  {starMatches.length > 0 && (
                    <>
                      <span className="os-inspector-k">연결 STAR</span>
                      <span className="os-inspector-v os-num">{starMatches.length}건 자동 매칭</span>
                    </>
                  )}
                </div>

                {/* Match & Personal Fit Reasons */}
                {(act.match_reason || (usePersonalFit && fit.fitReasons.length > 0)) && (
                  <div className="os-prov-block" data-kind="ai">
                    <span className="os-prov-label">추천 · 맞춤 가점 근거</span>
                    {act.match_reason && (
                      <span style={{fontSize: '0.79rem', color: 'var(--os-ink-primary)'}}>
                        {stripUiEmojis(act.match_reason)}
                      </span>
                    )}
                    {usePersonalFit && fit.fitReasons.length > 0 && (
                      <span style={{fontSize: '0.77rem', color: 'var(--os-accent)'}}>
                        {fit.fitReasons.map((r) => stripUiEmojis(r)).join(' · ')}
                      </span>
                    )}
                  </div>
                )}

                {/* Tracker Memo / Dates */}
                {(tr?.memo || tr?.appliedDate || tr?.deadlineDate) && (
                  <div className="os-prov-block" data-kind="fact">
                    <span className="os-prov-label">내 지원 메모</span>
                    <span className="os-meta-line-wrap os-num">
                      {tr.appliedDate ? `지원일 ${tr.appliedDate}` : ''}
                      {tr.appliedDate && tr.deadlineDate ? ' · ' : ''}
                      {tr.deadlineDate ? `마감일 ${tr.deadlineDate}` : ''}
                    </span>
                    {tr.memo && <span style={{fontSize: '0.8rem'}}>{tr.memo}</span>}
                  </div>
                )}

                {/* Primary & Secondary 1-Click Actions */}
                <div style={{display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--os-border-hairline)'}}>
                  <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                    <button
                      type="button"
                      className="os-btn is-primary"
                      onClick={() => {
                        setDrawerActId(null);
                        launchAiFromActivity(payload, 'jd');
                      }}
                    >
                      <Icon name="sparkles" size={13} />
                      <span>{is2ndFutureJd ? 'JD 역산 로드맵' : 'AI JD 역산'}</span>
                    </button>
                    <button
                      type="button"
                      className="os-btn"
                      onClick={() => handleRegisterDday(act)}
                    >
                      <Icon name="calendar" size={13} />
                      <span>달력 D-Day 등록</span>
                    </button>
                    <button
                      type="button"
                      className="os-btn"
                      onClick={() => handleJumpStar(starMatches)}
                    >
                      <Icon name="fileText" size={13} />
                      <span>STAR 연결{starMatches.length > 0 ? ` (${starMatches.length})` : ''}</span>
                    </button>
                    {linkHref && (
                      <a
                        href={linkHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="os-btn"
                      >
                        <span>원문 보기</span>
                        <Icon name="externalLink" size={12} />
                      </a>
                    )}
                  </div>

                  <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                    <button
                      type="button"
                      className="os-btn is-xs"
                      onClick={() => setTrackModalState({open: true, actId: act.id})}
                    >
                      <Icon name="edit" size={12} />
                      <span>메모 · 마감일 편집</span>
                    </button>
                    {sType === 'news' && (
                      <button
                        type="button"
                        className="os-btn is-xs"
                        onClick={() => {
                          setDrawerActId(null);
                          launchAiFromActivity(payload, 'explain');
                        }}
                      >
                        <Icon name="bookOpen" size={12} />
                        <span>2학년 눈높이 해설</span>
                      </button>
                    )}
                    {actionable && profile.grade !== '2' && sType !== 'news' && (
                      <button
                        type="button"
                        className="os-btn is-xs"
                        onClick={() => {
                          setDrawerActId(null);
                          launchAiFromActivity(payload, 'interview');
                        }}
                      >
                        <Icon name="messageSquare" size={12} />
                        <span>모의면접 시작</span>
                      </button>
                    )}
                    {act.isUserClipped && (
                      <button
                        type="button"
                        className="os-btn is-xs is-danger"
                        onClick={() => handleDeleteClipped(act.id)}
                      >
                        <Icon name="trash" size={12} />
                        <span>스크랩 삭제</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
      </SlideDrawer>
    </div>
  );
}
