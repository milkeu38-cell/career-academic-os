import React, {useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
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
import {Icon, type IconName} from './ui/Icon';
import {KbdHint} from './ui/Primitives';

type PaletteCategory = 'all' | 'action' | SearchEntityType;

interface PaletteItem {
  id: string;
  category: 'action' | SearchEntityType;
  icon: IconName;
  domainLabel: string;
  title: string;
  subtitle: string;
  shortcut?: string;
  run: () => void;
}

const CATEGORY_TABS: ReadonlyArray<{id: PaletteCategory; label: string; icon?: IconName}> = [
  {id: 'all', label: '전체'},
  {id: 'action', label: '액션', icon: 'zap'},
  {id: 'course', label: '교과목', icon: 'bookOpen'},
  {id: 'lab', label: '연구실', icon: 'microscope'},
  {id: 'job', label: '직무', icon: 'compass'},
  {id: 'company', label: `${VALUE_CHAIN_COMPANIES.length}사`, icon: 'building'},
  {id: 'activity', label: '공고', icon: 'inbox'},
  {id: 'star', label: 'STAR', icon: 'star'},
  {id: 'syllabus', label: '강의계획서', icon: 'fileText'},
];

const CATEGORY_GROUP_LABELS: Record<'action' | SearchEntityType, string> = {
  action: '빠른 액션',
  course: '교과목',
  lab: '연구실',
  job: '직무',
  company: '밸류체인 기업',
  activity: '공고 · 스크랩',
  star: 'STAR 보관함',
  syllabus: '강의계획서',
};

const ENTITY_ICONS: Record<'action' | SearchEntityType, IconName> = {
  action: 'zap',
  course: 'bookOpen',
  lab: 'microscope',
  job: 'compass',
  company: 'building',
  activity: 'inbox',
  star: 'star',
  syllabus: 'fileText',
};

export function CommandPalette() {
  const {isCommandPaletteOpen, colorMode} = useUiState();
  const {
    setIsCommandPaletteOpen,
    setIsSnapshotModalOpen,
    setIsClipperModalOpen,
    openCloudSyncModal,
    setIsCalendarOpen,
    setColorMode,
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

  // Build <1ms global search index across all 7 domains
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
        icon: 'cloud',
        domainLabel: '액션',
        title: '지금 클라우드 동기화',
        subtitle: cloudConfigured
          ? 'E2EE GitHub Private Vault 최신 상태 즉시 Pull / Push'
          : '미연결 — 클릭하여 3분 클라우드 동기화 설정 열기',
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
        icon: 'smartphone',
        domainLabel: '액션',
        title: '다른 PC 연결 (5초 페어링 코드)',
        subtitle: 'CAOS-SYNC-V1 코드 발급 · 붙여넣기 · .caos-pair 파일 연결',
        shortcut: 'Pair',
        keywords: '다른 pc 폰 스마트폰 페어링 코드 연결 pairing code device',
        run: () =>
          closeAndRun(() => openCloudSyncModal(cloudConfigured ? 'pairing' : 'setup')),
      },
      {
        id: 'act:cloud-timemachine',
        category: 'action',
        icon: 'history',
        domainLabel: '액션',
        title: '클라우드 동기화 · 타임머신 열기',
        subtitle: 'Git 최근 10개 리비전 복원 · 보안 옵션 · 공용 PC 안전 초기화',
        shortcut: 'Vault',
        keywords: '클라우드 동기화 타임머신 설정 복원 공용pc vault timemachine',
        run: () =>
          closeAndRun(() => openCloudSyncModal(cloudConfigured ? 'timemachine' : 'setup')),
      },
      {
        id: 'act:clipper',
        category: 'action',
        icon: 'paperclip',
        domainLabel: '액션',
        title: 'Dual AI 공고 클리퍼 열기',
        subtitle: '유드림 · 링커리어 · 포스터를 JSON/이미지로 스크랩',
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
        icon: 'download',
        domainLabel: '액션',
        title: '백업 JSON 파일 즉시 저장',
        subtitle: 'API 키 제외 전체 학사 · 스펙 · STAR · 스크랩 데이터 내보내기',
        shortcut: 'Export',
        keywords: '백업 저장 내보내기 export backup json 다운로드',
        run: () => closeAndRun(() => triggerExportBackup()),
      },
      {
        id: 'act:backup-restore',
        category: 'action',
        icon: 'upload',
        domainLabel: '액션',
        title: '백업 JSON 파일 불러오기 (복원)',
        subtitle: '항목별 Diff 확인 후 복원 · 복원 전 자동 스냅샷 보호',
        shortcut: 'Import',
        keywords: '백업 복원 불러오기 import restore json',
        run: () => closeAndRun(() => requestBackupFilePicker()),
      },
      {
        id: 'act:snapshot',
        category: 'action',
        icon: 'rotateCcw',
        domainLabel: '액션',
        title: `로컬 스냅샷 롤백 (${snapshots.length}/3 슬롯)`,
        subtitle: '최근 3개 자동/수동 시점으로 즉시 복구',
        shortcut: 'Rollback',
        keywords: '스냅샷 롤백 복구 되돌리기 snapshot rollback undo',
        run: () => closeAndRun(() => setIsSnapshotModalOpen(true)),
      },
      {
        id: 'act:theme-dark',
        category: 'action',
        icon: 'moon',
        domainLabel: '테마',
        title: '테마: 다크 · 선명 (고대비 기본)',
        subtitle: 'Crystal-Clarity 고선명 다크 모드 — 박스 경계와 글자 최대 시인성',
        shortcut: colorMode === 'dark' ? '현재' : 'Dark',
        keywords: '다크 선명 고대비 기본 테마 색상 모드 전환 dark vivid crystal theme',
        run: () => closeAndRun(() => setColorMode('dark')),
      },
      {
        id: 'act:theme-dark-soft',
        category: 'action',
        icon: 'eye',
        domainLabel: '테마',
        title: '테마: 다크 · 소프트 (야간 저휘도)',
        subtitle: '야간 눈부심 완화 카본 소프트 다크 모드',
        shortcut: colorMode === 'dark-soft' ? '현재' : 'Soft',
        keywords: '다크 소프트 야간 저휘도 카본 테마 색상 모드 전환 dark soft night theme',
        run: () => closeAndRun(() => setColorMode('dark-soft')),
      },
      {
        id: 'act:theme-light',
        category: 'action',
        icon: 'sun',
        domainLabel: '테마',
        title: '테마: 라이트 모드 (주간 고선명)',
        subtitle: 'Toss/Apple 고선명 라이트 테마로 전환',
        shortcut: colorMode === 'light' ? '현재' : 'Light',
        keywords: '라이트 화이트 밝은 주간 테마 색상 모드 전환 light theme',
        run: () => closeAndRun(() => setColorMode('light')),
      },
      {
        id: 'act:ai-studio',
        category: 'action',
        icon: 'sparkles',
        domainLabel: '액션',
        title: 'AI 스튜디오 · JD 역산 / STAR 열기',
        subtitle: 'Gemini API · 외부 Pro JSON 연동 워크스페이스 이동',
        shortcut: '5',
        keywords: 'ai 스튜디오 제미나이 jd 역산 모의면접 star 자소서',
        run: () => dispatchIntent({tab: 'ai', subTab: 'jd'}),
      },
      {
        id: 'act:internship',
        category: 'action',
        icon: 'briefcase',
        domainLabel: '액션',
        title: '현장실습 · 인턴 학점 시뮬레이터 열기',
        subtitle: '4대 필수 요건 · 18학점 상한 · ABEEK 설계 충돌 검증',
        shortcut: 'Tab 3',
        keywords: '현장실습 인턴 ipp 학점인정 시뮬레이터 4대요건 internship',
        run: () => dispatchIntent({tab: 'academy', subTab: 'internship'}),
      },
      {
        id: 'act:print-cheatsheet',
        category: 'action',
        icon: 'printer',
        domainLabel: '액션',
        title: '면접 STAR 치트시트 A4 인쇄',
        subtitle:
          starVault.length > 0
            ? `저장된 STAR ${starVault.length}건 중 최대 6건 1페이지 PDF 출력`
            : '저장된 STAR 초안 작성 후 1페이지 PDF 출력',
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
        icon: 'calendar',
        domainLabel: '액션',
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
      setColorMode,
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
        if (category !== 'all') {
          const previewDocs = searchIndex.docs
            .filter((d) => d.entityType === category)
            .slice(0, 12);
          for (const d of previewDocs) {
            out.push({
              id: d.id,
              category: d.entityType,
              icon: ENTITY_ICONS[d.entityType],
              domainLabel: d.badge,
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
            icon: ENTITY_ICONS[h.entityType],
            domainLabel: h.badge,
            title: h.title,
            subtitle: h.subtitle,
            shortcut:
              h.matchedBy === 'choseong'
                ? '초성'
                : h.matchedBy === 'alias'
                  ? '동의어'
                  : undefined,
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
        width={600}
        maxHeight="min(82dvh, 660px)"
        purpose="info"
        padding={3}
      >
        <Layout
          header={
            <LayoutHeader hasDivider>
              <VStack gap={2}>
                <div className="os-palette-search-bar">
                  <span className="os-palette-search-icon" aria-hidden="true">
                    <Icon name="search" size={16} />
                  </span>
                  <input
                    ref={inputRef}
                    type="text"
                    className="os-palette-input"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls="os-command-palette-listbox"
                    aria-activedescendant={
                      items[activeIdx] ? `pal-opt-${items[activeIdx].id}` : undefined
                    }
                    aria-label="커맨드 팔레트 통합 검색"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    placeholder={`과목 · 연구실 · 직무 · ${VALUE_CHAIN_COMPANIES.length}사 · 공고 · STAR · 액션 검색 (초성 지원)`}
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
                      <Icon name="x" size={14} />
                    </button>
                  )}
                  <KbdHint keys="Esc" />
                </div>

                <div className="os-palette-cats" role="tablist" aria-label="검색 카테고리 필터">
                  {CATEGORY_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={category === tab.id}
                      className={`os-palette-cat-btn${category === tab.id ? ' is-active' : ''}`}
                      onClick={() => setCategory(tab.id)}
                    >
                      {tab.icon && <Icon name={tab.icon} size={12} />}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </VStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent padding={2}>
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
                      &quot;{query}&quot;에 일치하는 항목이 없습니다. 초성(ㅂㄷㅊ, ㄱㅅㅇㅇ) 또는 영문 약어(TSE, FAE, CQE, ASML)로 검색해 보세요.
                    </Text>
                  </div>
                ) : (
                  items.map((item, idx) => {
                    const isActive = idx === activeIdx;
                    const prevCategory = idx > 0 ? items[idx - 1].category : null;
                    const showGroupHeader = prevCategory !== item.category;
                    return (
                      <React.Fragment key={item.id}>
                        {showGroupHeader && (
                          <div className="os-palette-group-label" role="presentation">
                            {CATEGORY_GROUP_LABELS[item.category]}
                          </div>
                        )}
                        <button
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
                            <span className="os-palette-row-icon">
                              <Icon name={item.icon} size={14} />
                            </span>
                            <div className="os-palette-row-text">
                              <span className="os-palette-row-title">{item.title}</span>
                              <span className="os-palette-row-sub">{item.subtitle}</span>
                            </div>
                          </div>
                          <div className="os-palette-row-end">
                            <span className="os-palette-domain-tag">{item.domainLabel}</span>
                            {item.shortcut && <KbdHint keys={item.shortcut} />}
                            {isActive && <KbdHint keys="↵" />}
                          </div>
                        </button>
                      </React.Fragment>
                    );
                  })
                )}
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <div className="os-palette-footer">
                <div className="os-palette-footer-hints">
                  <span className="os-palette-hint-pair">
                    <KbdHint keys="↑↓" /> 이동
                  </span>
                  <span className="os-palette-hint-pair">
                    <KbdHint keys="↵" /> 실행
                  </span>
                  <span className="os-palette-hint-pair">
                    <KbdHint keys="Esc" /> 닫기
                  </span>
                  <span className="os-num">인덱스 {totalIndexed}건</span>
                </div>
                <Button
                  label="공고 클리퍼"
                  icon={<Icon name="paperclip" size={14} />}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsCommandPaletteOpen(false);
                    setIsClipperModalOpen(true);
                  }}
                />
              </div>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
