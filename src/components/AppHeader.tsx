import React, {useEffect, useRef, useState} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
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
import type {ParsedBackupPayload} from '../types/domain';

function formatRelativeMinutes(iso: string | null, nowMs: number): string {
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

export function AppHeader() {
  const {colorMode, backupPickerTick} = useUiState();
  const {
    toggleColorMode,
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

  const gpaNum = (parseFloat(profile.gpa) || 3.5).toFixed(2);
  const cTxt =
    profile.codingPref === 'low'
      ? '코딩❌'
      : profile.codingPref === 'mid'
        ? '코딩🟡'
        : '코딩💻';
  const mTxt =
    profile.mathPref === 'low'
      ? '수학📉'
      : profile.mathPref === 'mid'
        ? '수학🟡'
        : '수학📐';
  const wTxt =
    profile.workStyle === 'people'
      ? '소통🤝'
      : profile.workStyle === 'field'
        ? '현장🏭'
        : '설계🖥️';

  const daysSince = backupMeta.lastBackupAt
    ? Math.floor((Date.now() - new Date(backupMeta.lastBackupAt).getTime()) / 86400000)
    : null;

  let badgeLabel = '';
  let badgeClass = 'os-hero-ghost-btn';
  if (backupMeta.dirtyCount >= BACKUP_DIRTY_WARN_COUNT) {
    badgeLabel = `⚠️ 미백업 ${backupMeta.dirtyCount}건`;
    badgeClass += ' is-warn';
  } else if (daysSince !== null && daysSince >= BACKUP_STALE_WARN_DAYS && backupMeta.dirtyCount > 0) {
    badgeLabel = `⏰ 백업 ${daysSince}일 경과`;
    badgeClass += ' is-warn';
  } else if (!backupMeta.lastBackupAt && hasUserData) {
    badgeLabel =
      backupMeta.dirtyCount > 0
        ? `💾 첫 백업 권장 (${backupMeta.dirtyCount})`
        : '💾 첫 백업 권장';
    badgeClass += ' is-notice';
  } else if (backupMeta.dirtyCount > 0) {
    badgeLabel = `● 변경 ${backupMeta.dirtyCount}건`;
    badgeClass += ' is-notice';
  } else if (backupMeta.lastBackupAt) {
    badgeLabel = `✅ 백업 ${backupMeta.lastBackupAt.slice(5, 10)}`;
    badgeClass += ' is-ok';
  }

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

  let cloudLabel = '☁️ 클라우드 동기화';
  let cloudClass = 'os-hero-ghost-btn os-no-print';
  if (cloudStatus === 'synced') {
    cloudLabel = `☁️ 동기화됨 · ${formatRelativeMinutes(cloudConfig.lastSyncedAt, nowTickMs)}`;
    cloudClass += ' is-ok';
  } else if (cloudStatus === 'syncing') {
    cloudLabel = '🔄 동기화 중';
    cloudClass += ' is-syncing';
  } else if (cloudStatus === 'offline-queued') {
    cloudLabel = '📡 오프라인 대기';
    cloudClass += ' is-notice';
  } else if (cloudStatus === 'conflict') {
    cloudLabel = '⚠️ 충돌 해결 필요';
    cloudClass += ' is-warn';
  } else if (cloudStatus === 'locked') {
    cloudLabel = '🔒 클라우드 잠금';
    cloudClass += ' is-notice';
  } else if (cloudStatus === 'error') {
    cloudLabel = '⚠️ 동기화 오류';
    cloudClass += ' is-warn';
  }

  return (
    <header className="os-hero">
      <div className="os-hero-inner">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <span className="os-hero-ver">
              v10.1 • 전자공학 커리어 탐색 · 학사/ABEEK · 밸류체인 · AI · E2EE 클라우드
            </span>
            <HStack gap={1.5} vAlign="center" wrap="wrap">
              <button
                type="button"
                className="os-hero-ghost-btn os-hero-cmd-btn"
                onClick={() => setIsCommandPaletteOpen(true)}
                aria-keyshortcuts="Control+K Meta+K"
                title="글로벌 커맨드 팔레트 (Ctrl+K / ⌘+K)"
              >
                🔍 ⌘K 빠른 이동
              </button>
              <button
                type="button"
                className={cloudClass}
                onClick={() =>
                  openCloudSyncModal(
                    cloudConfigured && cloudStatus === 'synced' ? 'pairing' : 'setup',
                  )
                }
                title="Zero-Trust E2EE GitHub Private Vault 클라우드 자동 동기화 · 타임머신"
              >
                {cloudLabel}
              </button>
              <button
                type="button"
                className="os-hero-ghost-btn"
                onClick={() => setIsProfileOpen(true)}
                title="내 전공 · 학점 · 3축 성향 · 보유 스펙 설정"
              >
                ⚙️ 내 프로필
              </button>
              {badgeLabel && (
                <button
                  type="button"
                  className={badgeClass}
                  onClick={triggerExportBackup}
                  title="데이터 백업 상태 (클릭 시 즉시 백업)"
                >
                  {badgeLabel}
                </button>
              )}
              <button
                type="button"
                className="os-hero-ghost-btn"
                onClick={triggerExportBackup}
                title="API 키 제외 전체 데이터 JSON 백업"
              >
                💾 백업
              </button>
              <button
                type="button"
                className="os-hero-ghost-btn"
                onClick={() => fileRef.current?.click()}
                title="백업 JSON 불러오기 (복원 전 Diff 확인)"
              >
                📂 복원
              </button>
              <button
                type="button"
                className="os-hero-ghost-btn"
                onClick={() => setIsSnapshotModalOpen(true)}
                title="최근 3개 자동 스냅샷 1클릭 롤백"
              >
                🕒 스냅샷{snapshots.length > 0 ? ` (${snapshots.length})` : ''}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                className="os-sr-only-input"
                aria-label="백업 JSON 파일 선택"
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="os-hero-ghost-btn"
                onClick={toggleColorMode}
                title="라이트/다크 모드 전환"
              >
                {colorMode === 'dark' ? '☀️ 라이트' : '🌙 다크'}
              </button>
            </HStack>
          </HStack>

          <HStack hAlign="between" vAlign="end" gap={4} wrap="wrap">
            <VStack gap={0.5}>
              <h1 className="os-hero-title">🧭 Career &amp; Academic OS</h1>
              <p className="os-hero-subtitle">
                일정 · 할 일 · 학사/ABEEK 시뮬레이터 · 직무 소거법 · 공고 JD 역산 · AI 면접/STAR 통합 OS
              </p>
            </VStack>
            <button
              type="button"
              className="os-hero-profile-pill"
              onClick={() => setIsProfileOpen(true)}
              title="클릭하여 내 성향/학점/학년 수정"
            >
              <span className="os-hero-pill-text">
                전자공학 {profile.grade}학년 · {gpaNum} · {cTxt} · {mTxt} · {wTxt}
              </span>
              <span className="os-hero-pill-tag">수정</span>
            </button>
          </HStack>
        </VStack>
      </div>
    </header>
  );
}
