import React, {useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {JOBS, VALUE_CHAIN_COMPANIES} from '../data/careers';
import {SEJONG_LABS} from '../data/labs_29';
import {
  useAcademicState,
  useCloudSyncActions,
  useCloudSyncState,
  useFeedState,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../state/CareerOsContext';
import {
  buildGlobalSearchIndex,
  extractChoseong,
  isChoseongQuery,
  normalizeSearchText,
  searchGlobalIndex,
  type SearchEntityType,
} from '../utils/globalSearchIndex';
import type {NavigationIntent} from '../utils/navigationBus';

type PaletteCategory = 'all' | 'action' | SearchEntityType;

interface PaletteItem {
  id: string;
  category: 'action' | SearchEntityType;
  badge: string;
  badgeVariant: 'purple' | 'info' | 'success' | 'warning' | 'neutral' | 'teal';
  title: string;
  subtitle: string;
  shortcut?: string;
  run: () => void;
}

const CATEGORY_TABS: Array<{id: PaletteCategory; label: string}> = [
  {id: 'all', label: '전체'},
  {id: 'action', label: '⚡ 액션'},
  {id: 'course', label: '📚 교과목'},
  {id: 'lab', label: '🔬 연구실'},
  {id: 'job', label: '🗺️ 직무'},
  {id: 'company', label: '🏢 28사'},
  {id: 'activity', label: '📢 공고'},
  {id: 'star', label: '✍️ STAR'},
  {id: 'syllabus', label: '📑 강의계획서'},
];

const ENTITY_BADGE_VARIANTS: Record<
  SearchEntityType,
  'purple' | 'info' | 'success' | 'warning' | 'neutral' | 'teal'
> = {
  course: 'info',
  lab: 'purple',
  job: 'teal',
  company: 'success',
  activity: 'warning',
  star: 'purple',
  syllabus: 'info',
};

export function CommandPalette() {
  const {isCommandPaletteOpen, colorMode} = useUiState();
  const {
    setIsCommandPaletteOpen,
    setIsSnapshotModalOpen,
    setIsClipperModalOpen,
    openCloudSyncModal,
    setIsCalendarOpen,
    toggleColorMode,
    requestBackupFilePicker,
    publishIntent,
    triggerPrintCheatSheet,
    showNotice,
  } = useUiActions();
  const {allCourses, syllabusAnalyses} = useAcademicState();
  const {activities, clippedActivities} = useFeedState();
  const {starVault, snapshots} = usePortfolioState();
  const {triggerExportBackup} = usePortfolioActions();
  const {isConfigured: cloudConfigured, isUnlocked: cloudUnlocked} = useCloudSyncState();
  const {syncNow} = useCloudSyncActions();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PaletteCategory>('all');
  const [activeIdx, setActiveIdx] = useState(0);
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(!isCommandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCommandPaletteOpen, setIsCommandPaletteOpen]);

  // Reset & focus search input when opened
  useEffect(() => {
    if (!isCommandPaletteOpen) return;
    setQuery('');
    setCategory('all');
    setActiveIdx(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [isCommandPaletteOpen]);

  // Build 1ms global search index across all 7 domains
  const searchIndex = useMemo(
    () =>
      buildGlobalSearchIndex({
        courses: allCourses,
        labs: SEJONG_LABS,
        jobs: JOBS,
        companies: VALUE_CHAIN_COMPANIES,
        activities,
        clippedActivities,
        starVault,
        syllabusAnalyses,
      }),
    [allCourses, activities, clippedActivities, starVault, syllabusAnalyses],
  );

  const closeAndRun = useCallback(
    (fn: () => void) => {
      setIsCommandPaletteOpen(false);
      fn();
    },
    [setIsCommandPaletteOpen],
  );

  const dispatchIntent = useCallback(
    (intent: NavigationIntent) => {
      closeAndRun(() => {
        publishIntent({...intent, highlight: true});
      });
    },
    [closeAndRun, publishIntent],
  );

  // Quick system actions searchable via Korean, English, and Hangul Choseong
  const quickActions = useMemo<Array<PaletteItem & {keywords: string}>>(
    () => [
      {
        id: 'act:cloud-sync-now',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'teal',
        title: '☁️ 지금 클라우드 동기화',
        subtitle: cloudConfigured
          ? 'E2EE GitHub Private Vault 최신 상태 즉시 Pull / Push'
          : '아직 미연결 — 클릭하여 3분 클라우드 동기화 설정 열기',
        shortcut: 'Sync',
        keywords: '클라우드 동기화 지금 sync cloud push pull vault github',
        run: () =>
          closeAndRun(() => {
            if (!cloudConfigured || !cloudUnlocked) {
              openCloudSyncModal('setup');
              return;
            }
            void syncNow({silent: false, ignoreEtag: true});
          }),
      },
      {
        id: 'act:cloud-pairing',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'purple',
        title: '📱 다른 PC 연결 (페어링 코드)',
        subtitle: 'CAOS-SYNC-V1 5초 페어링 코드 발급 · 붙여넣기 · .caos-pair 파일 연결',
        shortcut: 'Pair',
        keywords: '다른 pc 폰 스마트폰 페어링 코드 연결 pairing code device',
        run: () =>
          closeAndRun(() => openCloudSyncModal(cloudConfigured ? 'pairing' : 'setup')),
      },
      {
        id: 'act:cloud-timemachine',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'info',
        title: '⚙️ 클라우드 동기화·타임머신 열기',
        subtitle: 'Git 최근 10개 리비전 복원 · 보안 옵션 · 공용 PC 안전 초기화',
        shortcut: 'Vault',
        keywords: '클라우드 동기화 타임머신 설정 복원 공용pc vault timemachine',
        run: () =>
          closeAndRun(() => openCloudSyncModal(cloudConfigured ? 'timemachine' : 'setup')),
      },
      {
        id: 'act:clipper',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'purple',
        title: 'Dual AI 공고 클리퍼 열기',
        subtitle: '유드림·링커리어·포스터를 JSON/이미지로 1클릭 스크랩 (Tab 4)',
        shortcut: 'Clipper',
        keywords: '공고 클리퍼 스크랩 유드림 링커리어 포스터 clipper scrape',
        run: () =>
          closeAndRun(() => {
            publishIntent({tab: 'activity', openModal: 'clipper'});
          }),
      },
      {
        id: 'act:backup-save',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'success',
        title: '백업 JSON 파일 즉시 저장',
        subtitle: 'API 키 제외 전체 학사·스펙·STAR·스크랩 데이터 내보내기',
        shortcut: 'Export',
        keywords: '백업 저장 내보내기 export backup json 다운로드',
        run: () => closeAndRun(() => triggerExportBackup()),
      },
      {
        id: 'act:backup-restore',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'info',
        title: '백업 JSON 파일 불러오기 (복원)',
        subtitle: '항목별 Diff 확인 후 안전하게 복원 (복원 전 자동 스냅샷)',
        shortcut: 'Import',
        keywords: '백업 복원 불러오기 import restore json',
        run: () => closeAndRun(() => requestBackupFilePicker()),
      },
      {
        id: 'act:snapshot',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'teal',
        title: `자동 스냅샷 롤백 (${snapshots.length}/3 슬롯)`,
        subtitle: '최근 3개 자동/수동 시점으로 1클릭 즉시 복구',
        shortcut: 'Rollback',
        keywords: '스냅샷 롤백 복구 되돌리기 snapshot rollback undo',
        run: () => closeAndRun(() => setIsSnapshotModalOpen(true)),
      },
      {
        id: 'act:theme',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'neutral',
        title: colorMode === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환',
        subtitle: '60-30-10 명도 대비 테마 즉시 토글',
        shortcut: colorMode === 'dark' ? 'Light' : 'Dark',
        keywords: '다크 라이트 테마 색상 모드 전환 dark light theme',
        run: () => closeAndRun(() => toggleColorMode()),
      },
      {
        id: 'act:ai-studio',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'purple',
        title: 'AI 스튜디오 · JD 역산 / STAR 열기',
        subtitle: 'Gemini API · 외부 Pro JSON 연동 워크스페이스 이동',
        shortcut: 'Tab 5',
        keywords: 'ai 스튜디오 제미나이 jd 역산 모의면접 star 자소서',
        run: () => dispatchIntent({tab: 'ai', subTab: 'jd'}),
      },
      {
        id: 'act:internship',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'teal',
        title: '현장실습 · 인턴 학점 시뮬레이터 열기',
        subtitle: '4대 필수 요건 체크 · 18학점 상한 · ABEEK 설계 충돌 검증 (Tab 3)',
        shortcut: 'Tab 3',
        keywords: '현장실습 인턴 ipp 학점인정 시뮬레이터 4대요건 internship',
        run: () => dispatchIntent({tab: 'academy', subTab: 'internship'}),
      },
      {
        id: 'act:print-cheatsheet',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'warning',
        title: '면접 STAR 치트시트 A4 인쇄',
        subtitle:
          starVault.length > 0
            ? `저장된 STAR ${starVault.length}건 중 최대 6건 1페이지 PDF 출력`
            : '저장된 STAR 초안 작성 후 1클릭 PDF 출력',
        shortcut: 'Print',
        keywords: '치트시트 인쇄 프린트 pdf 면접 star print cheatsheet',
        run: () =>
          closeAndRun(() => {
            if (!starVault.length) {
              publishIntent({tab: 'ai', subTab: 'star'});
              showNotice('인쇄할 STAR 초안이 없습니다. 먼저 STAR 초안을 작성해 주세요.', 'info');
              return;
            }
            triggerPrintCheatSheet(starVault.slice(0, 6), '커맨드 팔레트 빠른 인쇄');
          }),
      },
      {
        id: 'act:calendar',
        category: 'action',
        badge: '⚡ 액션',
        badgeVariant: 'info',
        title: '통합 학사 · 취업 달력 열기',
        subtitle: '세종대 공식 학사일정 · 시험 · D-Day 월간 캘린더',
        shortcut: 'Calendar',
        keywords: '달력 캘린더 일정 디데이 calendar dday',
        run: () => closeAndRun(() => setIsCalendarOpen(true)),
      },
    ],
    [
      cloudConfigured,
      cloudUnlocked,
      snapshots.length,
      colorMode,
      starVault,
      closeAndRun,
      openCloudSyncModal,
      syncNow,
      publishIntent,
      triggerExportBackup,
      requestBackupFilePicker,
      setIsSnapshotModalOpen,
      toggleColorMode,
      dispatchIntent,
      triggerPrintCheatSheet,
      showNotice,
      setIsCalendarOpen,
    ],
  );

  const items = useMemo<PaletteItem[]>(() => {
    const q = deferredQuery.trim();
    const out: PaletteItem[] = [];

    // 1. Filter quick actions
    if (category === 'all' || category === 'action') {
      if (!q) {
        out.push(...quickActions);
      } else {
        const qNorm = normalizeSearchText(q);
        const pureCho = isChoseongQuery(q);
        const qCho = extractChoseong(q);
        for (const act of quickActions) {
          const hayNorm = normalizeSearchText(`${act.title} ${act.subtitle} ${act.keywords}`);
          const hayCho = extractChoseong(`${act.title} ${act.keywords}`);
          if (
            hayNorm.includes(qNorm) ||
            (pureCho && qCho.length >= 1 && hayCho.includes(qCho))
          ) {
            out.push(act);
          }
        }
      }
    }

    // 2. Query 7-domain index
    if (category !== 'action') {
      if (!q) {
        // When empty query & specific domain tab selected, preview top 12 docs of that type
        if (category !== 'all') {
          const previewDocs = searchIndex.docs
            .filter((d) => d.entityType === category)
            .slice(0, 12);
          for (const d of previewDocs) {
            out.push({
              id: d.id,
              category: d.entityType,
              badge: d.badge,
              badgeVariant: ENTITY_BADGE_VARIANTS[d.entityType],
              title: d.title,
              subtitle: d.subtitle,
              run: () => dispatchIntent(d.intent),
            });
          }
        }
      } else {
        const hits = searchGlobalIndex(searchIndex, q, {
          limit: category === 'all' ? 18 : 24,
          types: category === 'all' ? undefined : [category],
        });
        for (const h of hits) {
          out.push({
            id: h.id,
            category: h.entityType,
            badge: h.badge,
            badgeVariant: ENTITY_BADGE_VARIANTS[h.entityType],
            title: h.title,
            subtitle: h.subtitle,
            shortcut: h.matchedBy === 'choseong' ? '초성' : h.matchedBy === 'alias' ? '동의어' : undefined,
            run: () => dispatchIntent(h.intent),
          });
        }
      }
    }

    return out;
  }, [deferredQuery, category, quickActions, searchIndex, dispatchIntent]);

  useEffect(() => {
    setActiveIdx(0);
  }, [deferredQuery, category]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-palette-idx="${activeIdx}"]`,
    );
    activeEl?.scrollIntoView({block: 'nearest'});
  }, [activeIdx]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = items[activeIdx];
      if (target) target.run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsCommandPaletteOpen(false);
    }
  };

  if (!isCommandPaletteOpen) return null;

  const totalIndexed =
    searchIndex.countsByType.course +
    searchIndex.countsByType.lab +
    searchIndex.countsByType.job +
    searchIndex.countsByType.company +
    searchIndex.countsByType.activity +
    searchIndex.countsByType.star +
    searchIndex.countsByType.syllabus;

  return (
    <div className="os-no-print">
      <Dialog
        isOpen={isCommandPaletteOpen}
        onOpenChange={setIsCommandPaletteOpen}
        aria-label="커맨드 팔레트 통합 검색"
        width={680}
        maxHeight="min(84dvh, 720px)"
        purpose="info"
        padding={4}
      >
        <Layout
          header={
            <LayoutHeader hasDivider>
              <VStack gap={2}>
                <div className="os-palette-search-bar">
                  <span className="os-palette-search-icon" aria-hidden="true">
                    🔍
                  </span>
                  <input
                    ref={inputRef}
                    type="text"
                    className="os-palette-input"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls="os-command-palette-listbox"
                    aria-activedescendant={items[activeIdx] ? `pal-opt-${items[activeIdx].id}` : undefined}
                    aria-label="커맨드 팔레트 통합 검색"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    placeholder={`과목·연구실·직무·28사·공고·STAR·강의계획서·빠른 액션 검색 (초성 지원: ㅂㄷㅊ, ㅈㄱㅎㄹ)`}
                  />
                  {query && (
                    <button
                      type="button"
                      className="os-palette-clear-btn"
                      onClick={() => {
                        setQuery('');
                        inputRef.current?.focus();
                      }}
                      aria-label="검색어 지우기"
                    >
                      ✕
                    </button>
                  )}
                  <kbd className="os-kbd">ESC</kbd>
                </div>

                <div className="os-chip-row" role="tablist" aria-label="검색 카테고리 필터">
                  {CATEGORY_TABS.map((tab) => (
                    <Button
                      key={tab.id}
                      label={tab.label}
                      size="sm"
                      variant={category === tab.id ? 'primary' : 'secondary'}
                      onClick={() => setCategory(tab.id)}
                    />
                  ))}
                </div>
              </VStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent padding={3}>
              <div
                ref={listRef}
                id="os-command-palette-listbox"
                role="listbox"
                aria-label="검색 결과 목록"
                className="os-palette-list"
              >
                {items.length === 0 ? (
                  <div className="os-palette-empty">
                    <Text type="supporting" color="secondary" size="sm">
                      &quot;{query}&quot;에 일치하는 항목이 없습니다. 초성(예: ㅂㄷㅊ, ㄱㅅㅇㅇ) 또는 영문 약어(TSE, FAE, CQE, ASML)로 검색해 보세요.
                    </Text>
                  </div>
                ) : (
                  items.map((item, idx) => {
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={item.id}
                        id={`pal-opt-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-palette-idx={idx}
                        className={`os-palette-row${isActive ? ' is-active' : ''}`}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={item.run}
                      >
                        <div className="os-palette-row-main">
                          <Badge label={item.badge} variant={item.badgeVariant} />
                          <div className="os-palette-row-text">
                            <span className="os-palette-row-title">{item.title}</span>
                            <span className="os-palette-row-sub">{item.subtitle}</span>
                          </div>
                        </div>
                        <div className="os-palette-row-end">
                          {item.shortcut && <kbd className="os-kbd">{item.shortcut}</kbd>}
                          {isActive && <kbd className="os-kbd">↵</kbd>}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                <Text type="supporting" color="secondary" size="sm">
                  인덱스 {totalIndexed}건 실시간 연결 · ↑↓ 이동 · Enter 선택 · ESC 닫기
                </Text>
                <Button
                  label="📎 공고 클리퍼 바로 열기"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsCommandPaletteOpen(false);
                    setIsClipperModalOpen(true);
                  }}
                />
              </HStack>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
