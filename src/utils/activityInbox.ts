import {parseDeadlineDate} from '../core/utils';
import type {ActivityItem, CustomClippedActivity} from '../types/domain';

export type ActivitySourceGroupFilter =
  | 'all'
  | 'campus'
  | 'academy'
  | 'public_intern'
  | 'news_etc'
  | 'clipped';

export type InboxSortMode = 'fit' | 'deadline' | 'recent';

export const ACTIVITY_SOURCE_GROUP_OPTIONS: ReadonlyArray<{
  value: ActivitySourceGroupFilter;
  label: string;
}> = [
  {value: 'all', label: '전체 출처'},
  {value: 'campus', label: '교내·두드림'},
  {value: 'academy', label: '공공아카데미(KANC·KSIA·IDEC·KTL·KSA)'},
  {value: 'public_intern', label: '공기업·인턴(잡알리오·UST·미래내일)'},
  {value: 'news_etc', label: '뉴스·기타'},
  {value: 'clipped', label: '내 스크랩'},
];

export const INBOX_SORT_OPTIONS: ReadonlyArray<{value: InboxSortMode; label: string}> = [
  {value: 'fit', label: '적합도 높은순'},
  {value: 'deadline', label: '마감 임박순'},
  {value: 'recent', label: '최신순'},
];

const ACADEMY_SOURCE_GROUPS = new Set(['kanc', 'ksia', 'idec', 'ktl', 'ksa']);
const PUBLIC_INTERN_SOURCE_GROUPS = new Set(['jobalio', 'ust', 'work24']);
const CAMPUS_SOURCE_GROUPS = new Set(['sejong', 'dodream']);

/**
 * Classifies any ActivityItem into the 5 user-facing source groups for Tab 4 Inbox filtering.
 */
export function classifyActivitySourceGroup(
  act: ActivityItem,
): Exclude<ActivitySourceGroupFilter, 'all'> {
  if (act.isUserClipped || act.source_type === 'manual') {
    return 'clipped';
  }

  const sg = (act.sourceGroup || '').toLowerCase();
  if (CAMPUS_SOURCE_GROUPS.has(sg) || act.source_type === 'school') {
    return 'campus';
  }
  if (ACADEMY_SOURCE_GROUPS.has(sg)) {
    return 'academy';
  }
  if (PUBLIC_INTERN_SOURCE_GROUPS.has(sg)) {
    return 'public_intern';
  }

  const hay = `${act.source || ''} ${act.title || ''}`.toLowerCase();

  if (/(세종대|두드림|유드림|ai융합전자)/.test(hay)) {
    return 'campus';
  }
  if (
    /(kanc|한국나노기술원|나노종합기술원|ksia|한국반도체아카데미|idec|ktl|한국산업기술시험원|ksa|한국표준협회|ktc)/.test(
      hay,
    )
  ) {
    return 'academy';
  }
  if (/(잡알리오|알리오|ust|출연연|미래내일|고용노동부|공기업|체험형)/.test(hay)) {
    return 'public_intern';
  }

  return 'news_etc';
}

const ISO_DATE_RE = /(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/;

/**
 * Extracts a comparable recency timestamp (epoch ms) for '최신순' sorting.
 * Priority: clippedAt -> trackerUpdatedAt -> explicit date in summary/deadline -> 0.
 */
export function extractActivityRecencyTs(
  act: ActivityItem,
  trackerUpdatedAt?: string,
): number {
  const maybeClipped = act as Partial<CustomClippedActivity>;
  if (maybeClipped.clippedAt) {
    const t = Date.parse(maybeClipped.clippedAt);
    if (Number.isFinite(t)) return t;
  }
  if (trackerUpdatedAt) {
    const t = Date.parse(trackerUpdatedAt);
    if (Number.isFinite(t)) return t;
  }
  const summaryMatch = ISO_DATE_RE.exec(`${act.summary || ''} ${act.source || ''}`);
  if (summaryMatch) {
    const y = summaryMatch[1];
    const m = summaryMatch[2].padStart(2, '0');
    const d = summaryMatch[3].padStart(2, '0');
    const t = Date.parse(`${y}-${m}-${d}T00:00:00Z`);
    if (Number.isFinite(t)) return t;
  }
  const dl = parseDeadlineDate(act.deadline);
  if (dl) {
    const t = Date.parse(`${dl}T00:00:00Z`);
    if (Number.isFinite(t)) return t;
  }
  return 0;
}

export interface SortableInboxRow {
  act: ActivityItem;
  effectiveScore: number;
  baseScore: number;
  deadlineDiff: number | null;
  recencyTs: number;
  originalIndex: number;
}

export function sortActivityInboxRows<T extends SortableInboxRow>(
  rows: T[],
  mode: InboxSortMode,
): T[] {
  const list = [...rows];
  list.sort((a, b) => {
    if (mode === 'deadline') {
      const da = a.deadlineDiff !== null && a.deadlineDiff >= 0 ? a.deadlineDiff : 99999;
      const db = b.deadlineDiff !== null && b.deadlineDiff >= 0 ? b.deadlineDiff : 99999;
      return da - db || b.effectiveScore - a.effectiveScore;
    }
    if (mode === 'recent') {
      return (
        b.recencyTs - a.recencyTs ||
        a.originalIndex - b.originalIndex ||
        b.effectiveScore - a.effectiveScore
      );
    }
    // fit (default)
    return (
      (b.act.isUserClipped ? 1 : 0) - (a.act.isUserClipped ? 1 : 0) ||
      b.effectiveScore - a.effectiveScore ||
      b.baseScore - a.baseScore
    );
  });
  return list;
}
