import React, {useEffect, useState} from 'react';
import {
  useCloudSyncState,
  useUiActions,
  useUiState,
} from '../state/CareerOsContext';
import type {MainTabId} from '../types/domain';
import {AppHeader} from './AppHeader';
import {BrandMark, Icon, type IconName} from './ui/Icon';
import {KbdHint, StatusDot, type StatusDotTone} from './ui/Primitives';

export interface WorkspaceNavItem {
  id: MainTabId;
  label: string;
  mobileLabel: string;
  icon: IconName;
  shortcut: '1' | '2' | '3' | '4' | '5';
}

export const WORKSPACE_TABS: readonly WorkspaceNavItem[] = [
  {id: 'os', label: '홈', mobileLabel: '홈', icon: 'home', shortcut: '1'},
  {id: 'explore', label: '진로 · 탐색', mobileLabel: '탐색', icon: 'compass', shortcut: '2'},
  {id: 'academy', label: '학사 · 시간표', mobileLabel: '학사', icon: 'graduation', shortcut: '3'},
  {id: 'activity', label: '공고 · 지원', mobileLabel: '공고', icon: 'inbox', shortcut: '4'},
  {id: 'ai', label: 'AI · STAR', mobileLabel: 'AI', icon: 'sparkles', shortcut: '5'},
] as const;

export function formatRelativeMinutes(iso: string | null, nowMs: number): string {
  if (!iso) return '방금 전';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '방금 전';
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}일 전`;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('[contenteditable="true"]')) return true;
  return false;
}

export function AppShell({children}: {children: React.ReactNode}) {
  const {
    activeTab,
    sidebarCollapsed,
    isMobileSidebarOpen,
    isCommandPaletteOpen,
    isSnapshotModalOpen,
    isClipperModalOpen,
    isCloudSyncModalOpen,
    isProfileOpen,
    isCalendarOpen,
    mailModalLabId,
    trackModalState,
    captureCourseId,
    starEditState,
    pendingRestore,
  } = useUiState();
  const {
    setActiveTab,
    toggleSidebarCollapsed,
    setIsMobileSidebarOpen,
    openCloudSyncModal,
  } = useUiActions();
  const {status: cloudStatus, config: cloudConfig, isConfigured: cloudConfigured} =
    useCloudSyncState();

  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  useEffect(() => {
    if (!cloudConfigured) return;
    const timer = setInterval(() => setNowTickMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [cloudConfigured]);

  const hasOpenModal = Boolean(
    isCommandPaletteOpen ||
      isSnapshotModalOpen ||
      isClipperModalOpen ||
      isCloudSyncModalOpen ||
      isProfileOpen ||
      isCalendarOpen ||
      mailModalLabId ||
      trackModalState.open ||
      captureCourseId ||
      starEditState.open ||
      pendingRestore,
  );

  // Global keyboard navigation: 1~5 switch main tabs, '[' toggles sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
        return;
      }
      if (hasOpenModal) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target)) return;
      if (typeof document !== 'undefined' && document.querySelector('dialog[open]')) return;

      if (e.key === '[') {
        e.preventDefault();
        toggleSidebarCollapsed();
        return;
      }

      const matched = WORKSPACE_TABS.find((t) => t.shortcut === e.key);
      if (matched) {
        e.preventDefault();
        setActiveTab(matched.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasOpenModal,
    isMobileSidebarOpen,
    setActiveTab,
    setIsMobileSidebarOpen,
    toggleSidebarCollapsed,
  ]);

  const syncMeta = ((): {tone: StatusDotTone; text: string; pulse?: boolean} => {
    switch (cloudStatus) {
      case 'synced':
        return {
          tone: 'success',
          text: `동기화됨 · ${formatRelativeMinutes(cloudConfig.lastSyncedAt, nowTickMs)}`,
        };
      case 'syncing':
        return {tone: 'accent', text: '동기화 중...', pulse: true};
      case 'offline-queued':
        return {tone: 'warning', text: '오프라인 대기'};
      case 'conflict':
        return {tone: 'danger', text: '충돌 해결 필요'};
      case 'locked':
        return {tone: 'warning', text: '클라우드 잠금'};
      case 'error':
        return {tone: 'danger', text: '동기화 오류'};
      default:
        return {tone: 'neutral', text: '클라우드 미연결'};
    }
  })();

  const handleOpenCloudSync = () => {
    setIsMobileSidebarOpen(false);
    openCloudSyncModal(cloudConfigured && cloudStatus === 'synced' ? 'pairing' : 'setup');
  };

  return (
    <div className="os-app-shell">
      {/* Tablet Drawer Backdrop */}
      <div
        className={`os-sidebar-backdrop os-no-print${isMobileSidebarOpen ? ' is-open' : ''}`}
        onClick={() => setIsMobileSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Desktop Collapsible Slim Sidebar (224px expanded / 60px icon rail) */}
      <aside
        className={[
          'os-sidebar',
          'os-no-print',
          sidebarCollapsed ? 'is-collapsed' : '',
          isMobileSidebarOpen ? 'is-mobile-open' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="주 워크스페이스 내비게이션"
      >
        <div className="os-sidebar-brand">
          <button
            type="button"
            className="os-brand-lockup"
            onClick={() => setActiveTab('os')}
            title="Career OS 홈으로 이동"
          >
            <BrandMark size={22} />
            {!sidebarCollapsed && (
              <>
                <span className="os-brand-name">Career OS</span>
                <span className="os-brand-ver">v11.0</span>
              </>
            )}
          </button>
        </div>

        <nav className="os-sidebar-nav" aria-label="주 메뉴">
          {WORKSPACE_TABS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`os-sidebar-item${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-keyshortcuts={item.shortcut}
                title={sidebarCollapsed ? `${item.label} (${item.shortcut})` : undefined}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="os-sidebar-item-lead">
                  <span className="os-sidebar-item-icon">
                    <Icon name={item.icon} size={16} />
                  </span>
                  {!sidebarCollapsed && (
                    <span className="os-sidebar-item-label">{item.label}</span>
                  )}
                </span>
                {!sidebarCollapsed && <KbdHint keys={item.shortcut} />}
              </button>
            );
          })}
        </nav>

        <div className="os-sidebar-footer">
          <button
            type="button"
            className="os-sidebar-sync-card"
            onClick={handleOpenCloudSync}
            title={`E2EE 클라우드 동기화 · ${syncMeta.text}`}
            aria-label={`클라우드 동기화 상태: ${syncMeta.text}`}
          >
            <StatusDot tone={syncMeta.tone} pulse={syncMeta.pulse} size={6} />
            {sidebarCollapsed ? (
              <Icon name={cloudConfigured ? 'cloud' : 'cloudOff'} size={14} />
            ) : (
              <span className="os-sidebar-sync-text">{syncMeta.text}</span>
            )}
          </button>

          <button
            type="button"
            className="os-sidebar-collapse-btn"
            onClick={toggleSidebarCollapsed}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? '사이드바 펼치기 ([)' : '사이드바 접기 ([)'}
            title={sidebarCollapsed ? '사이드바 펼치기 ([)' : '사이드바 접기 ([)'}
          >
            <span className="os-sidebar-item-lead">
              <Icon name="panelLeft" size={14} />
              {!sidebarCollapsed && <span>사이드바 접기</span>}
            </span>
            {!sidebarCollapsed && <KbdHint keys="[" />}
          </button>
        </div>
      </aside>

      {/* Main Content Pane */}
      <div className="os-main-pane">
        <AppHeader />
        <main className="os-shell-container">{children}</main>
      </div>

      {/* Mobile One-Hand Bottom 5-Tab Bar (< 768px) */}
      <nav className="os-mobile-tabbar os-no-print" aria-label="모바일 하단 내비게이션">
        {WORKSPACE_TABS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`os-mobile-tab${isActive ? ' is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
