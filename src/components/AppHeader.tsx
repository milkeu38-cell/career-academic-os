import React, {useEffect, useRef, useState} from 'react';
import {
  BACKUP_DIRTY_WARN_COUNT,
  BACKUP_STALE_WARN_DAYS,
  computeBackupDiff,
} from '../core/storage';
import {
  useCloudSyncState,
  useFeedState,
  useHasUserData,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../state/CareerOsContext';
import type {ParsedBackupPayload, ThemeMode} from '../types/domain';
import {COLOR_MODE_LABELS} from '../utils/storageEngine';
import {WORKSPACE_TABS, formatRelativeMinutes} from './AppShell';
import {BrandMark, Icon, type IconName} from './ui/Icon';
import {
  KbdHint,
  PopoverMenu,
  PopoverMenuDivider,
  PopoverMenuHeader,
  PopoverMenuItem,
  StatusDot,
  type StatusDotTone,
} from './ui/Primitives';

const THEME_OPTIONS: ReadonlyArray<{
  mode: ThemeMode;
  label: string;
  desc: string;
  icon: IconName;
}> = [
  {mode: 'dark', label: '다크 · 선명', desc: '고대비 기본', icon: 'moon'},
  {mode: 'dark-soft', label: '다크 · 소프트', desc: '야간 저휘도', icon: 'eye'},
  {mode: 'light', label: '라이트', desc: '주간 고선명', icon: 'sun'},
];

export function AppHeader() {
  const {activeTab, colorMode, sidebarCollapsed, isMobileSidebarOpen, backupPickerTick} =
    useUiState();
  const {
    setColorMode,
    toggleSidebarCollapsed,
    setIsMobileSidebarOpen,
    setIsProfileOpen,
    setIsCommandPaletteOpen,
    setIsSnapshotModalOpen,
    openCloudSyncModal,
    setPendingRestore,
    showNotice,
  } = useUiActions();
  const {profile} = useFeedState();
  const {backupMeta, snapshots} = usePortfolioState();
  const {triggerExportBackup} = usePortfolioActions();
  const {status: cloudStatus, config: cloudConfig, isConfigured: cloudConfigured} =
    useCloudSyncState();
  const hasUserData = useHasUserData();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  useEffect(() => {
    if (!cloudConfigured) return;
    const timer = setInterval(() => setNowTickMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [cloudConfigured]);

  useEffect(() => {
    if (backupPickerTick > 0) {
      fileRef.current?.click();
    }
  }, [backupPickerTick]);

  const currentTabMeta =
    WORKSPACE_TABS.find((t) => t.id === activeTab) || WORKSPACE_TABS[0];

  const daysSinceBackup = backupMeta.lastBackupAt
    ? Math.floor((Date.now() - new Date(backupMeta.lastBackupAt).getTime()) / 86_400_000)
    : null;

  const backupHealth = ((): {tone: StatusDotTone; text: string; needsAttention: boolean} => {
    if (backupMeta.dirtyCount >= BACKUP_DIRTY_WARN_COUNT) {
      return {
        tone: 'danger',
        text: `미백업 변경 ${backupMeta.dirtyCount}건`,
        needsAttention: true,
      };
    }
    if (
      daysSinceBackup !== null &&
      daysSinceBackup >= BACKUP_STALE_WARN_DAYS &&
      backupMeta.dirtyCount > 0
    ) {
      return {
        tone: 'warning',
        text: `마지막 백업 ${daysSinceBackup}일 경과`,
        needsAttention: true,
      };
    }
    if (!backupMeta.lastBackupAt && hasUserData) {
      return {
        tone: 'warning',
        text:
          backupMeta.dirtyCount > 0
            ? `첫 JSON 백업 권장 (${backupMeta.dirtyCount}건)`
            : '첫 JSON 백업 권장',
        needsAttention: true,
      };
    }
    if (backupMeta.dirtyCount > 0) {
      return {
        tone: 'accent',
        text: `미저장 변경 ${backupMeta.dirtyCount}건`,
        needsAttention: false,
      };
    }
    if (backupMeta.lastBackupAt) {
      return {
        tone: 'success',
        text: `최근 백업 ${backupMeta.lastBackupAt.slice(5, 10)}`,
        needsAttention: false,
      };
    }
    return {tone: 'neutral', text: '변경 사항 없음', needsAttention: false};
  })();

  const syncControl = ((): {
    tone: StatusDotTone;
    shortLabel: string;
    detailLabel: string;
    pulse?: boolean;
  } => {
    switch (cloudStatus) {
      case 'synced':
        return {
          tone: 'success',
          shortLabel: '동기화됨',
          detailLabel: `E2EE 동기화됨 · ${formatRelativeMinutes(cloudConfig.lastSyncedAt, nowTickMs)}`,
        };
      case 'syncing':
        return {
          tone: 'accent',
          shortLabel: '동기화 중',
          detailLabel: 'Private Vault 동기화 중...',
          pulse: true,
        };
      case 'offline-queued':
        return {
          tone: 'warning',
          shortLabel: '대기',
          detailLabel: '오프라인 변경 대기 중',
        };
      case 'conflict':
        return {
          tone: 'danger',
          shortLabel: '충돌',
          detailLabel: '충돌 해결 필요',
        };
      case 'locked':
        return {
          tone: 'warning',
          shortLabel: '잠금',
          detailLabel: '세션 마스터 암호 잠금',
        };
      case 'error':
        return {
          tone: 'danger',
          shortLabel: '오류',
          detailLabel: '동기화 오류 발생',
        };
      default:
        return {
          tone: backupHealth.needsAttention ? backupHealth.tone : 'neutral',
          shortLabel: '미연결',
          detailLabel: '클라우드 미연결 · 로컬 저장',
        };
    }
  })();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as ParsedBackupPayload;
        if (!parsed || !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
          throw new Error('Invalid format');
        }
        const diff = computeBackupDiff(parsed.data);
        if (diff.validKeyCount === 0) throw new Error('No valid keys');
        setPendingRestore({parsed, fileName: file.name});
      } catch {
        showNotice('복원 실패: 올바른 Sejong Career OS 백업 JSON 파일인지 확인해 주세요.', 'error');
      } finally {
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleSidebarToggleClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      toggleSidebarCollapsed();
    }
  };

  return (
    <header className="os-topbar os-no-print">
      <div className="os-topbar-left">
        <button
          type="button"
          className="os-topbar-btn is-icon-only os-topbar-sidebar-toggle"
          onClick={handleSidebarToggleClick}
          aria-label={sidebarCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
          title="사이드바 토글 ([)"
        >
          <Icon name="panelLeft" size={16} />
        </button>

        <span className="os-topbar-mobile-brand">
          <BrandMark size={20} />
        </span>

        <h1 className="os-topbar-title">{currentTabMeta.label}</h1>
      </div>

      {/* Right side: strictly 3 quiet controls */}
      <div className="os-topbar-right">
        {/* Control 1: Unified Search Trigger */}
        <button
          type="button"
          className="os-topbar-btn os-topbar-search-btn"
          onClick={() => setIsCommandPaletteOpen(true)}
          aria-keyshortcuts="Control+K Meta+K"
          title="커맨드 팔레트 통합 검색 (Ctrl+K / ⌘K)"
        >
          <span className="os-topbar-search-lead">
            <Icon name="search" size={14} />
            <span>검색</span>
          </span>
          <KbdHint keys="⌘K" className="os-topbar-search-kbd" />
        </button>

        {/* Control 2: Unified Data & Cloud Sync Popover */}
        <PopoverMenu
          align="end"
          width={276}
          ariaLabel="데이터 및 클라우드 동기화 메뉴"
          trigger={({isOpen, toggle, triggerId, menuId}) => (
            <button
              id={triggerId}
              type="button"
              className="os-topbar-btn"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              aria-controls={isOpen ? menuId : undefined}
              onClick={toggle}
              title={`데이터 · 동기화 (${syncControl.detailLabel})`}
            >
              <StatusDot tone={syncControl.tone} pulse={syncControl.pulse} size={6} />
              <span className="os-topbar-sync-label">{syncControl.shortLabel}</span>
              <Icon name="chevronDown" size={13} />
            </button>
          )}
        >
          {({close}) => (
            <>
              <PopoverMenuHeader>
                <span>{syncControl.detailLabel}</span>
              </PopoverMenuHeader>

              <PopoverMenuItem
                icon={cloudConfigured ? 'cloud' : 'cloudOff'}
                label="클라우드 동기화 · 페어링 · 타임머신"
                meta={cloudConfigured ? syncControl.shortLabel : '3분 세팅'}
                onClick={() => {
                  close();
                  openCloudSyncModal(
                    cloudConfigured && cloudStatus === 'synced' ? 'pairing' : 'setup',
                  );
                }}
              />

              <PopoverMenuDivider />

              <PopoverMenuItem
                icon="download"
                label="JSON 백업 내보내기"
                meta={backupMeta.dirtyCount > 0 ? `+${backupMeta.dirtyCount}` : undefined}
                onClick={() => {
                  close();
                  triggerExportBackup();
                }}
              />

              <PopoverMenuItem
                icon="upload"
                label="JSON 백업 복원"
                meta="Diff 확인"
                onClick={() => {
                  close();
                  fileRef.current?.click();
                }}
              />

              <PopoverMenuItem
                icon="history"
                label="로컬 스냅샷 롤백"
                meta={<span className="os-num">{snapshots.length}/3</span>}
                onClick={() => {
                  close();
                  setIsSnapshotModalOpen(true);
                }}
              />

              <PopoverMenuDivider />

              <PopoverMenuItem
                icon={backupHealth.needsAttention ? 'alertTriangle' : 'checkCircle'}
                label={backupHealth.text}
                meta={backupMeta.dirtyCount > 0 ? '지금 저장' : undefined}
                onClick={() => {
                  close();
                  triggerExportBackup();
                }}
              />
            </>
          )}
        </PopoverMenu>

        <input
          ref={fileRef}
          type="file"
          accept=".json"
          className="os-sr-only-input"
          aria-label="백업 JSON 파일 선택"
          onChange={handleFileChange}
        />

        {/* Control 3: 3-Mode Theme Selector & Profile Menu */}
        <div className="os-topbar-account-group">
          <PopoverMenu
            align="end"
            width={236}
            ariaLabel="화면 테마 모드 선택"
            trigger={({isOpen, toggle, triggerId, menuId}) => {
              const currentIcon: IconName =
                colorMode === 'light' ? 'sun' : colorMode === 'dark-soft' ? 'eye' : 'moon';
              const currentLabel = COLOR_MODE_LABELS[colorMode];
              return (
                <button
                  id={triggerId}
                  type="button"
                  className="os-topbar-btn is-icon-only"
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? menuId : undefined}
                  onClick={toggle}
                  aria-label={`테마 전환 (현재: ${currentLabel})`}
                  title={`테마: ${currentLabel} (클릭하여 전환)`}
                >
                  <Icon name={currentIcon} size={15} />
                </button>
              );
            }}
          >
            {({close}) => (
              <>
                <PopoverMenuHeader>
                  <span>화면 테마 · 현재 {COLOR_MODE_LABELS[colorMode]}</span>
                </PopoverMenuHeader>
                {THEME_OPTIONS.map((opt) => {
                  const active = colorMode === opt.mode;
                  return (
                    <PopoverMenuItem
                      key={opt.mode}
                      icon={opt.icon}
                      label={opt.label}
                      isSelected={active}
                      meta={
                        active ? (
                          <span style={{display: 'inline-flex', alignItems: 'center', gap: '3px'}}>
                            <Icon name="check" size={12} />
                            <span>사용 중</span>
                          </span>
                        ) : (
                          opt.desc
                        )
                      }
                      onClick={() => {
                        setColorMode(opt.mode);
                        close();
                      }}
                    />
                  );
                })}
              </>
            )}
          </PopoverMenu>

          <button
            type="button"
            className="os-topbar-btn"
            onClick={() => setIsProfileOpen(true)}
            aria-label="내 프로필 및 3축 성향 설정"
            title="내 전공 · 학점 · 3축 성향 설정"
          >
            <Icon name="user" size={14} />
            <span className="os-topbar-profile-label os-num">{profile.grade}학년</span>
          </button>
        </div>
      </div>
    </header>
  );
}
