import type {
  AcademySubTabId,
  AiModeId,
  ExploreSubTabId,
  MainTabId,
  NavigateOptions,
  OsSubTabId,
} from '../types/domain';

export type NavigationEntityType =
  | 'course'
  | 'lab'
  | 'job'
  | 'company'
  | 'activity'
  | 'star'
  | 'syllabus'
  | 'dday'
  | 'archive'
  | 'modal';

export type NavigationModalType =
  | 'profile'
  | 'calendar'
  | 'labMail'
  | 'tracker'
  | 'courseCapture'
  | 'starEdit'
  | 'snapshotRollback'
  | 'clipper'
  | 'cloudSync';

export interface NavigationIntent {
  tab: MainTabId;
  subTab?: OsSubTabId | ExploreSubTabId | AcademySubTabId | AiModeId | string;
  entityType?: NavigationEntityType;
  entityId?: string;
  searchQuery?: string;
  courseFilter?: string;
  activityEligibility?: string;
  syllabusCourseKey?: string;
  openModal?: NavigationModalType;
  highlight?: boolean;
  issuedAt?: number;
}

export type NavigationIntentListener = (intent: NavigationIntent) => void;

const listeners = new Set<NavigationIntentListener>();
const pendingByTab = new Map<MainTabId, NavigationIntent>();
let latestIntent: NavigationIntent | null = null;

export function publishNavigationIntent(intent: NavigationIntent): NavigationIntent {
  const enriched: NavigationIntent = {
    ...intent,
    issuedAt: intent.issuedAt ?? Date.now(),
  };
  latestIntent = enriched;
  pendingByTab.set(enriched.tab, enriched);

  for (const listener of Array.from(listeners)) {
    try {
      listener(enriched);
    } catch {
      // Isolate faulty listener so navigation never breaks
    }
  }

  return enriched;
}

export function subscribeNavigationIntent(listener: NavigationIntentListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peekNavigationIntent(tab?: MainTabId): NavigationIntent | null {
  if (tab) return pendingByTab.get(tab) ?? null;
  return latestIntent;
}

export function consumeNavigationIntent(tab?: MainTabId): NavigationIntent | null {
  if (tab) {
    const found = pendingByTab.get(tab) ?? null;
    if (found) {
      pendingByTab.delete(tab);
      if (latestIntent === found) latestIntent = null;
    }
    return found;
  }

  const found = latestIntent;
  if (found) {
    pendingByTab.delete(found.tab);
    latestIntent = null;
  }
  return found;
}

export function clearNavigationIntents(): void {
  pendingByTab.clear();
  latestIntent = null;
}

export function buildLegacyNavigateIntent(
  tabName: string,
  subTabName = '',
  opts: NavigateOptions = {},
): NavigationIntent | null {
  if (!tabName) return null;

  let targetTab = tabName;
  let targetSub = subTabName;

  if (tabName === 'roadmap') {
    targetTab = 'os';
    targetSub = 'roadmap';
  } else if (
    tabName === 'academy' &&
    ['labs', 'compare', 'jobs', 'diag'].includes(subTabName)
  ) {
    targetTab = 'explore';
  } else if (opts.courseFilter && tabName === 'academy') {
    targetSub = 'courses';
  }

  if (opts.syllabusCourseKey || opts.syllabusEntryId) {
    targetTab = 'academy';
    targetSub = 'syllabus';
  } else if (opts.labSearch !== undefined) {
    targetTab = 'explore';
    targetSub = 'labs';
  } else if (opts.activitySearch !== undefined) {
    targetTab = 'activity';
    targetSub = '';
  }

  if (!(['os', 'explore', 'academy', 'activity', 'ai'] as const).includes(targetTab as MainTabId)) {
    return null;
  }

  const intent: NavigationIntent = {
    tab: targetTab as MainTabId,
    subTab: targetSub || undefined,
    courseFilter: opts.courseFilter,
    syllabusCourseKey: opts.syllabusCourseKey,
    highlight: Boolean(opts.focusId || opts.syllabusEntryId),
  };

  if (opts.syllabusEntryId) {
    intent.entityType = 'syllabus';
    intent.entityId = opts.syllabusEntryId;
  } else if (opts.focusId) {
    intent.entityId = opts.focusId;
  }

  if (opts.labSearch !== undefined) {
    intent.entityType = 'lab';
    intent.searchQuery = opts.labSearch;
  } else if (opts.activitySearch !== undefined) {
    intent.entityType = 'activity';
    intent.searchQuery = opts.activitySearch;
  }

  return intent;
}
