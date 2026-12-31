import React, {useEffect, useRef, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {copyToClipboard, downloadTextFile, safeUrl} from '../../core/utils';
import {
  useCloudSyncActions,
  useCloudSyncState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {CloudSyncModalTabId} from '../../state/UiContext';
import type {VaultAnonymousSummary} from '../../utils/vaultCrypto';

const GITHUB_NEW_REPO_URL = safeUrl('https://github.com/new');
const GITHUB_NEW_PAT_URL = safeUrl('https://github.com/settings/personal-access-tokens/new');

const SUMMARY_ROWS: Array<{key: keyof VaultAnonymousSummary; label: string}> = [
  {key: 'courses', label: '📚 과목 성적·수강예정'},
  {key: 'archive', label: '🗂️ 스펙·경험 아카이브'},
  {key: 'stars', label: '✍️ STAR 자소서 보관함'},
  {key: 'tracker', label: '📌 지원 현황 트래커'},
  {key: 'syllabi', label: '📑 강의계획서 · 교수분석'},
  {key: 'clipped', label: '📎 내 스크랩 공고'},
  {key: 'ddays', label: '⏳ D-Day 일정'},
];

function formatDateTimeLocal(iso?: string | null): string {
  if (!iso) return '기록 없음';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16).replace('T', ' ');
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export function CloudSyncModal() {
  const {isCloudSyncModalOpen, cloudSyncModalTab} = useUiState();
  const {setIsCloudSyncModalOpen, setCloudSyncModalTab, showNotice} = useUiActions();
  const {
    config,
    status,
    isConfigured,
    isUnlocked,
    conflict,
    lastError,
    revisions,
    revisionsLoading,
  } = useCloudSyncState();
  const {
    connectAndStartSync,
    connectWithPairingCode,
    unlockWithPassphrase,
    syncNow,
    resolveConflict,
    updateSyncOptions,
    createPairingCode,
    loadCloudRevisions,
    restoreRevision,
    disconnectCloudSync,
    wipeSharedPcAndLogout,
    clearLastError,
  } = useCloudSyncActions();

  // Setup sub-mode: manual first-time connection (default) vs 5-second pairing
  const [setupMode, setSetupMode] = useState<'manual' | 'pair'>('manual');
  const [showGuideDetails, setShowGuideDetails] = useState(false);
  const [showAdvancedPaths, setShowAdvancedPaths] = useState(false);

  // Manual setup form state
  const [owner, setOwner] = useState(config.owner);
  const [repo, setRepo] = useState(config.repo || 'career-academic-os-vault');
  const [branch, setBranch] = useState(config.branch || 'main');
  const [path, setPath] = useState(config.path || 'vault.enc.json');
  const [token, setToken] = useState(config.token);
  const [passphrase, setPassphrase] = useState('');
  const [deviceLabel, setDeviceLabel] = useState(config.deviceLabel);
  const [rememberPass, setRememberPass] = useState(config.rememberPassphrase);
  const [syncGemini, setSyncGemini] = useState(config.syncGeminiKey);

  // 5-second pairing quick-connect state
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [pairPassphrase, setPairPassphrase] = useState('');
  const [pairRemember, setPairRemember] = useState(true);
  const [isDraggingPairFile, setIsDraggingPairFile] = useState(false);
  const pairFileInputRef = useRef<HTMLInputElement | null>(null);

  // Unlock state (when rememberPassphrase === false)
  const [unlockPass, setUnlockPass] = useState('');

  // Export pairing code state
  const [exportPassOverride, setExportPassOverride] = useState('');
  const [generatedPairCode, setGeneratedPairCode] = useState('');
  const [showGeneratedCode, setShowGeneratedCode] = useState(false);
  const [editDeviceLabel, setEditDeviceLabel] = useState(config.deviceLabel);

  // Confirmations & busy states
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    status: 'success' | 'error' | 'info' | 'warning';
    text: string;
  } | null>(null);
  const [confirmWipeStep, setConfirmWipeStep] = useState(false);
  const [confirmRestoreSha, setConfirmRestoreSha] = useState<string | null>(null);

  useEffect(() => {
    if (!isCloudSyncModalOpen) {
      setConfirmWipeStep(false);
      setConfirmRestoreSha(null);
      setFeedback(null);
      setGeneratedPairCode('');
      setShowGeneratedCode(false);
      setShowGuideDetails(false);
      setShowAdvancedPaths(false);
      return;
    }
    setSetupMode('manual');
    setOwner(config.owner);
    setRepo(config.repo || 'career-academic-os-vault');
    setBranch(config.branch || 'main');
    setPath(config.path || 'vault.enc.json');
    setToken(config.token);
    setDeviceLabel(config.deviceLabel);
    setEditDeviceLabel(config.deviceLabel);
    setRememberPass(config.rememberPassphrase);
    setSyncGemini(config.syncGeminiKey);
  }, [isCloudSyncModalOpen, config]);

  useEffect(() => {
    if (isCloudSyncModalOpen && cloudSyncModalTab === 'timemachine' && isConfigured) {
      void loadCloudRevisions();
    }
  }, [isCloudSyncModalOpen, cloudSyncModalTab, isConfigured, loadCloudRevisions]);

  if (!isCloudSyncModalOpen) return null;

  const statusBadgeInfo = (() => {
    switch (status) {
      case 'synced':
        return {label: '동기화됨', variant: 'success' as const};
      case 'syncing':
        return {label: '동기화 중...', variant: 'info' as const};
      case 'offline-queued':
        return {label: '오프라인 대기', variant: 'warning' as const};
      case 'conflict':
        return {label: '충돌 해결 필요', variant: 'error' as const};
      case 'locked':
        return {label: '암호 잠금', variant: 'warning' as const};
      case 'error':
        return {label: '오류 발생', variant: 'error' as const};
      default:
        return {label: '미연결', variant: 'neutral' as const};
    }
  })();

  const canManualConnect =
    Boolean(owner.trim() && repo.trim() && token.trim() && passphrase.trim()) && busyAction === null;

  const canPairConnect =
    Boolean(pairCodeInput.trim() && pairPassphrase.trim()) && busyAction === null;

  const handleManualConnect = async () => {
    if (!canManualConnect) return;
    clearLastError();
    setFeedback(null);
    setBusyAction('connect');
    try {
      const res = await connectAndStartSync({
        owner,
        repo,
        branch,
        path,
        token,
        passphrase,
        deviceLabel,
        rememberPassphrase: rememberPass,
        syncGeminiKey: syncGemini,
      });
      setFeedback({status: res.ok ? 'success' : 'error', text: res.message});
      if (res.ok) {
        setPassphrase('');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePairingConnect = async () => {
    if (!canPairConnect) return;
    clearLastError();
    setFeedback(null);
    setBusyAction('pair-connect');
    try {
      const res = await connectWithPairingCode(pairCodeInput, pairPassphrase, {
        rememberPassphrase: pairRemember,
        deviceLabel,
      });
      setFeedback({status: res.ok ? 'success' : 'error', text: res.message});
      if (res.ok) {
        setPairCodeInput('');
        setPairPassphrase('');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const readPairFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').trim();
      if (!text.includes('CAOS-SYNC-V1:')) {
        setFeedback({
          status: 'error',
          text: '선택한 파일에서 CAOS-SYNC-V1 페어링 코드를 찾을 수 없습니다.',
        });
        return;
      }
      setPairCodeInput(text);
      setFeedback({
        status: 'info',
        text: `${file.name} 파일을 불러왔습니다. 마스터 암호 입력 후 [5초 즉시 연결]을 눌러주세요.`,
      });
    };
    reader.readAsText(file);
  };

  const handlePairDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPairFile(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) readPairFile(file);
  };

  const handleUnlock = async () => {
    clearLastError();
    setFeedback(null);
    setBusyAction('unlock');
    try {
      const res = await unlockWithPassphrase(unlockPass, config.rememberPassphrase);
      setFeedback({status: res.ok ? 'success' : 'error', text: res.message});
      if (res.ok) setUnlockPass('');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateAndCopyPairCode = async () => {
    setFeedback(null);
    setBusyAction('gen-pair');
    try {
      const code = await createPairingCode(exportPassOverride || undefined);
      setGeneratedPairCode(code);
      const copied = await copyToClipboard(code);
      setFeedback({
        status: 'success',
        text: copied
          ? '📋 5초 페어링 코드를 클립보드에 복사했습니다! 새 PC/폰에서 붙여넣고 마스터 암호를 입력하세요.'
          : '페어링 코드를 생성했습니다. 아래 코드 박스에서 복사해 사용하세요.',
      });
    } catch (err) {
      setFeedback({
        status: 'error',
        text: err instanceof Error ? err.message : '페어링 코드 생성에 실패했습니다.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPairFile = async () => {
    setFeedback(null);
    setBusyAction('dl-pair');
    try {
      const code = generatedPairCode || (await createPairingCode(exportPassOverride || undefined));
      setGeneratedPairCode(code);
      const content = [
        '# Career & Academic OS v10.1 — Zero-Trust E2EE Pairing File',
        '# 이 파일은 AES-256-GCM으로 암호화되어 있으며 마스터 암호 없이는 복호화할 수 없습니다.',
        code,
        '',
      ].join('\n');
      downloadTextFile('career-os-sync.caos-pair', content, 'text/plain;charset=utf-8;');
      showNotice('💾 career-os-sync.caos-pair 파일을 저장했습니다.', 'success');
    } catch (err) {
      setFeedback({
        status: 'error',
        text: err instanceof Error ? err.message : '.caos-pair 파일 저장에 실패했습니다.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleResolveConflict = async (strategy: 'merge' | 'remote' | 'local') => {
    setFeedback(null);
    setBusyAction(`conflict-${strategy}`);
    try {
      const ok = await resolveConflict(strategy);
      if (ok) {
        setFeedback({
          status: 'success',
          text:
            strategy === 'merge'
              ? '🔀 스마트 병합 및 클라우드 동기화를 완료했습니다.'
              : strategy === 'remote'
                ? '☁️ 클라우드 버전을 적용했습니다.'
                : '💻 내 기기 버전을 클라우드에 반영했습니다.',
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreRevision = async (sha: string) => {
    setFeedback(null);
    setBusyAction(`restore-${sha}`);
    try {
      const ok = await restoreRevision(sha);
      if (ok) {
        setConfirmRestoreSha(null);
        setFeedback({
          status: 'success',
          text: `🕒 리비전 ${sha.slice(0, 7)} 시점으로 복원 및 클라우드 동기화를 완료했습니다.`,
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleWipeSharedPc = async () => {
    setBusyAction('wipe');
    try {
      await wipeSharedPcAndLogout();
    } finally {
      setBusyAction(null);
      setConfirmWipeStep(false);
    }
  };

  return (
    <div className="os-no-print">
      <Dialog
        isOpen={isCloudSyncModalOpen}
        onOpenChange={setIsCloudSyncModalOpen}
        width={720}
        maxHeight="min(90dvh, 840px)"
        purpose="form"
        padding={4}
      >
        <Layout
          header={
            <>
              <DialogHeader
                title="☁️ Zero-Trust E2EE 클라우드 자동 동기화"
                subtitle="브라우저 네이티브 AES-256-GCM(PBKDF2 210,000회) · GitHub Private Vault 전용"
                endContent={<Badge label={statusBadgeInfo.label} variant={statusBadgeInfo.variant} />}
                onOpenChange={setIsCloudSyncModalOpen}
              />
              <div className="os-modal-tab-header">
                <TabList
                  value={cloudSyncModalTab}
                  onChange={(val) => setCloudSyncModalTab(val as CloudSyncModalTabId)}
                  size="sm"
                >
                  <Tab value="setup" label="🔗 연결 & 3분 세팅" />
                  <Tab value="pairing" label="📱 페어링 · 보안 옵션" />
                  <Tab value="timemachine" label="🕒 클라우드 타임머신" />
                </TabList>
              </div>
            </>
          }
          content={
            <LayoutContent padding={4}>
              <VStack gap={2}>
                {/* Conflict Resolution Priority View */}
                {conflict && (
                  <Card padding={3} variant="orange">
                    <VStack gap={2}>
                      <Banner
                        status="warning"
                        title="⚠️ 동기화 충돌 감지 — 데이터 유실 방지를 위해 덮어쓰기를 중단했습니다"
                        description="로컬 기기와 클라우드 모두 마지막 동기화 이후 변경되었습니다. 건수를 비교한 뒤 처리 방식을 선택하세요."
                      />

                      <div className="os-table-scroll">
                        <table className="os-raw-table">
                          <thead>
                            <tr>
                              <th>데이터 영역</th>
                              <th style={{textAlign: 'center'}}>
                                💻 내 기기 ({conflict.localDeviceLabel})
                              </th>
                              <th style={{textAlign: 'center'}}>
                                ☁️ 클라우드 ({conflict.remoteMeta.deviceLabel})
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>
                                <Text type="body" size="sm" weight="bold">
                                  최근 수정 시각
                                </Text>
                              </td>
                              <td style={{textAlign: 'center'}}>
                                {formatDateTimeLocal(conflict.localUpdatedAt)}
                              </td>
                              <td style={{textAlign: 'center'}}>
                                {formatDateTimeLocal(conflict.remoteMeta.updatedAt)}
                              </td>
                            </tr>
                            {SUMMARY_ROWS.map((row) => {
                              const localVal = conflict.localSummary[row.key] ?? 0;
                              const remoteVal = conflict.remoteMeta.summary[row.key] ?? 0;
                              const differs = localVal !== remoteVal;
                              return (
                                <tr key={row.key}>
                                  <td>
                                    <Text type="body" size="sm" weight="bold">
                                      {row.label}
                                    </Text>
                                  </td>
                                  <td style={{textAlign: 'center', fontWeight: differs ? 800 : 500}}>
                                    {localVal}건
                                  </td>
                                  <td style={{textAlign: 'center', fontWeight: differs ? 800 : 500}}>
                                    {remoteVal}건
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <HStack gap={2} wrap="wrap">
                        <Button
                          label="🔀 스마트 병합 (추천)"
                          size="sm"
                          variant="primary"
                          isLoading={busyAction === 'conflict-merge'}
                          isDisabled={busyAction !== null}
                          onClick={() => void handleResolveConflict('merge')}
                        />
                        <Button
                          label="☁️ 클라우드 적용"
                          size="sm"
                          variant="secondary"
                          isLoading={busyAction === 'conflict-remote'}
                          isDisabled={busyAction !== null}
                          onClick={() => void handleResolveConflict('remote')}
                        />
                        <Button
                          label="💻 내 기기 버전 유지"
                          size="sm"
                          variant="secondary"
                          isLoading={busyAction === 'conflict-local'}
                          isDisabled={busyAction !== null}
                          onClick={() => void handleResolveConflict('local')}
                        />
                      </HStack>
                    </VStack>
                  </Card>
                )}

                {/* Session Unlock Banner (when rememberPassphrase === false) */}
                {status === 'locked' && isConfigured && (
                  <Card padding={3} variant="muted">
                    <VStack gap={2}>
                      <Banner
                        status="info"
                        title="🔒 공용 PC 보호 모드 — 현재 탭 세션 잠금 해제 필요"
                        description="마스터 암호를 입력하면 현재 탭에서만 자동 동기화가 재개되며, 탭을 닫으면 즉시 소멸합니다."
                      />
                      <HStack gap={2} vAlign="end" wrap="wrap">
                        <div style={{flex: '1 1 200px', minWidth: 0}}>
                          <TextInput
                            type="password"
                            size="sm"
                            label="마스터 암호"
                            htmlName="caos-unlock-passphrase"
                            value={unlockPass}
                            onChange={setUnlockPass}
                            placeholder="E2EE 마스터 암호 입력"
                            autoComplete="new-password"
                            hasSpellCheck={false}
                            hasAutoCorrect={false}
                            autoCapitalize="off"
                            width="100%"
                            onEnter={() => void handleUnlock()}
                          />
                        </div>
                        <Button
                          label="🔓 잠금 해제 & 동기화"
                          size="sm"
                          variant="primary"
                          isLoading={busyAction === 'unlock'}
                          isDisabled={!unlockPass.trim() || busyAction !== null}
                          onClick={() => void handleUnlock()}
                        />
                      </HStack>
                    </VStack>
                  </Card>
                )}

                {/* Inline Error or Feedback Banner */}
                {feedback && <Banner status={feedback.status} title={feedback.text} />}
                {!feedback && lastError && <Banner status="error" title={lastError} />}

                {/* TAB 1: Setup & 5-Second Pairing Connect (2-way Segmented Toggle) */}
                {cloudSyncModalTab === 'setup' && (
                  <VStack gap={2}>
                    <div className="os-seg-scroll">
                      <SegmentedControl
                        label="클라우드 연결 방식 선택"
                        size="sm"
                        layout="fill"
                        value={setupMode}
                        onChange={(val) => setSetupMode(val as 'manual' | 'pair')}
                      >
                        <SegmentedControlItem value="manual" label="🔐 최초 1회 신규 연결" />
                        <SegmentedControlItem value="pair" label="⚡ 5초 페어링 (다른 PC·폰)" />
                      </SegmentedControl>
                    </div>

                    {setupMode === 'manual' ? (
                      <VStack gap={2}>
                        {/* Compact 1-Line 3-Step Summary Bar + Collapsible Details */}
                        <div className="os-cloud-guide-bar">
                          <Text type="supporting" size="sm">
                            <strong>3분 세팅:</strong> ① Private 저장소 생성 → ② Fine-Grained PAT(Contents R/W) → ③ 아래 입력
                          </Text>
                          <div className="os-cloud-guide-links">
                            {GITHUB_NEW_REPO_URL && (
                              <Link href={GITHUB_NEW_REPO_URL} isExternalLink size="sm">
                                저장소 생성 ↗
                              </Link>
                            )}
                            {GITHUB_NEW_PAT_URL && (
                              <Link href={GITHUB_NEW_PAT_URL} isExternalLink size="sm">
                                PAT 발급 ↗
                              </Link>
                            )}
                            <Button
                              label={showGuideDetails ? '가이드 접기 ▴' : '상세 ▾'}
                              size="sm"
                              variant="ghost"
                              onClick={() => setShowGuideDetails((v) => !v)}
                            />
                          </div>
                        </div>

                        {showGuideDetails && (
                          <div className="os-cloud-guide-details">
                            <VStack gap={1.5}>
                              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                                <Text type="label" weight="bold" size="sm">
                                  GitHub Private Vault 3단계 상세 가이드
                                </Text>
                                <Badge label="Public 저장소 자동 차단" variant="teal" />
                              </HStack>
                              <ol className="os-cloud-step-list">
                                <li>
                                  <Text type="supporting" size="sm">
                                    <strong>1단계 · Private 저장소 생성:</strong>{' '}
                                    <code>career-academic-os-vault</code> 이름으로 만들고 반드시{' '}
                                    <strong>Private</strong>을 선택하세요. (Public 저장소는 연결·Push 모두 하드 차단)
                                  </Text>
                                </li>
                                <li>
                                  <Text type="supporting" size="sm">
                                    <strong>2단계 · Fine-Grained PAT 발급:</strong>{' '}
                                    <code>Only select repositories</code> → 해당 Private 저장소 선택 →{' '}
                                    <strong>Contents: Read and write</strong> 권한만 부여하세요.
                                  </Text>
                                </li>
                                <li>
                                  <Text type="supporting" size="sm">
                                    <strong>3단계 · 암호화 연결:</strong> 성적·STAR·강의계획서는
                                    브라우저 내부에서 AES-256-GCM 암호화 후 전송됩니다.
                                  </Text>
                                </li>
                              </ol>
                            </VStack>
                          </div>
                        )}

                        {/* Core 1-Screen Setup Grid */}
                        <div className="os-grid-2">
                          <TextInput
                            size="sm"
                            label="GitHub 사용자명 (owner)"
                            htmlName="caos-vault-owner"
                            value={owner}
                            onChange={setOwner}
                            placeholder="예: your-github-id"
                            autoComplete="off"
                            hasSpellCheck={false}
                            hasAutoCorrect={false}
                            autoCapitalize="off"
                            isRequired
                            width="100%"
                          />
                          <TextInput
                            size="sm"
                            label="Private 저장소 이름 (repo)"
                            htmlName="caos-vault-repo"
                            value={repo}
                            onChange={setRepo}
                            placeholder="career-academic-os-vault"
                            autoComplete="off"
                            hasSpellCheck={false}
                            hasAutoCorrect={false}
                            autoCapitalize="off"
                            isRequired
                            width="100%"
                          />
                        </div>

                        <div className="os-grid-2">
                          <TextInput
                            type="password"
                            size="sm"
                            label="Fine-Grained PAT 토큰"
                            htmlName="caos-vault-pat"
                            value={token}
                            onChange={setToken}
                            placeholder="github_pat_..."
                            autoComplete="new-password"
                            hasSpellCheck={false}
                            hasAutoCorrect={false}
                            autoCapitalize="off"
                            isRequired
                            width="100%"
                          />
                          <TextInput
                            type="password"
                            size="sm"
                            label="E2EE 마스터 암호 (4자 이상)"
                            htmlName="caos-vault-passphrase"
                            value={passphrase}
                            onChange={setPassphrase}
                            placeholder="본인만 아는 암호 (분실 시 복구 불가)"
                            autoComplete="new-password"
                            hasSpellCheck={false}
                            hasAutoCorrect={false}
                            autoCapitalize="off"
                            isRequired
                            width="100%"
                            onEnter={() => void handleManualConnect()}
                          />
                        </div>

                        <HStack gap={2} vAlign="end" wrap="wrap">
                          <div style={{flex: '1 1 220px', minWidth: 0}}>
                            <TextInput
                              size="sm"
                              label="기기 표시 이름"
                              htmlName="caos-device-label"
                              value={deviceLabel}
                              onChange={setDeviceLabel}
                              placeholder="예: Windows · Chrome"
                              autoComplete="off"
                              width="100%"
                            />
                          </div>
                          <Button
                            label={
                              showAdvancedPaths
                                ? '고급 옵션 접기 ▴'
                                : `고급 옵션 (${branch}:${path}) ▾`
                            }
                            size="sm"
                            variant="secondary"
                            onClick={() => setShowAdvancedPaths((v) => !v)}
                          />
                        </HStack>

                        <CheckboxInput
                          size="sm"
                          label="이 기기에 암호 기억 (브라우저 열자마자 0클릭 자동 동기화)"
                          description="본인 전용 기기는 ON, 학교·공용 PC에서는 OFF로 두면 탭 종료 시 암호가 즉시 소멸합니다."
                          value={rememberPass}
                          onChange={setRememberPass}
                        />

                        {showAdvancedPaths && (
                          <Card padding={3} variant="muted">
                            <VStack gap={2}>
                              <div className="os-grid-2">
                                <TextInput
                                  size="sm"
                                  label="브랜치 (branch)"
                                  htmlName="caos-vault-branch"
                                  value={branch}
                                  onChange={setBranch}
                                  placeholder="main"
                                  autoComplete="off"
                                  hasSpellCheck={false}
                                  width="100%"
                                />
                                <TextInput
                                  size="sm"
                                  label="암호화 파일 경로 (path)"
                                  htmlName="caos-vault-path"
                                  value={path}
                                  onChange={setPath}
                                  placeholder="vault.enc.json"
                                  autoComplete="off"
                                  hasSpellCheck={false}
                                  width="100%"
                                />
                              </div>
                              <CheckboxInput
                                size="sm"
                                label="Gemini API 키도 E2EE Vault에 함께 동기화 (기본 OFF)"
                                description="활성화 시 E2EE 암호문 내부(_encryptedSecrets)로만 동기화되며 수동 JSON 백업에서는 항상 제외됩니다."
                                value={syncGemini}
                                onChange={setSyncGemini}
                              />
                            </VStack>
                          </Card>
                        )}
                      </VStack>
                    ) : (
                      /* 5-Second Pairing Connect Mode */
                      <VStack gap={2}>
                        <Text type="supporting" color="secondary" size="sm">
                          이미 다른 PC에서 세팅했다면 <code>CAOS-SYNC-V1:...</code> 코드를 붙여넣거나{' '}
                          <code>.caos-pair</code> 파일을 드롭한 뒤 마스터 암호만 입력하세요.
                        </Text>

                        <TextArea
                          size="sm"
                          label="페어링 코드 (CAOS-SYNC-V1:...)"
                          htmlName="caos-pair-code"
                          value={pairCodeInput}
                          onChange={setPairCodeInput}
                          placeholder="CAOS-SYNC-V1:..."
                          rows={2}
                          width="100%"
                          autoComplete="off"
                          hasSpellCheck={false}
                          hasAutoCorrect={false}
                          autoCapitalize="off"
                        />

                        <div
                          role="button"
                          tabIndex={0}
                          className={`os-cloud-pair-dropzone${isDraggingPairFile ? ' is-dragging' : ''}`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingPairFile(true);
                          }}
                          onDragLeave={() => setIsDraggingPairFile(false)}
                          onDrop={handlePairDrop}
                          onClick={() => pairFileInputRef.current?.click()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              pairFileInputRef.current?.click();
                            }
                          }}
                        >
                          <Text type="supporting" size="sm">
                            📄 <code>.caos-pair</code> 파일을 여기에 끌어다 놓거나 클릭해 불러오기
                          </Text>
                          <input
                            ref={pairFileInputRef}
                            type="file"
                            accept=".caos-pair,.txt"
                            className="os-sr-only-input"
                            aria-label=".caos-pair 페어링 파일 선택"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) readPairFile(f);
                              e.target.value = '';
                            }}
                          />
                        </div>

                        <div className="os-grid-2">
                          <TextInput
                            type="password"
                            size="sm"
                            label="마스터 암호"
                            htmlName="caos-pair-passphrase"
                            value={pairPassphrase}
                            onChange={setPairPassphrase}
                            placeholder="기존 PC에서 설정한 마스터 암호"
                            autoComplete="new-password"
                            hasSpellCheck={false}
                            hasAutoCorrect={false}
                            autoCapitalize="off"
                            isRequired
                            width="100%"
                            onEnter={() => void handlePairingConnect()}
                          />
                          <TextInput
                            size="sm"
                            label="기기 표시 이름"
                            htmlName="caos-pair-device"
                            value={deviceLabel}
                            onChange={setDeviceLabel}
                            placeholder="예: Windows · Chrome (집 데스크톱)"
                            autoComplete="off"
                            width="100%"
                          />
                        </div>

                        <CheckboxInput
                          size="sm"
                          label="이 기기에 암호 기억 (브라우저 열자마자 0클릭 자동 동기화)"
                          description="본인 전용 기기면 켜두고, 학교/공용 PC에서는 꺼두세요."
                          value={pairRemember}
                          onChange={setPairRemember}
                        />
                      </VStack>
                    )}
                  </VStack>
                )}

                {/* TAB 2: Device Pairing & Security Options */}
                {cloudSyncModalTab === 'pairing' && (
                  <VStack gap={3}>
                    {!isConfigured ? (
                      <Card padding={4} variant="muted">
                        <VStack gap={2}>
                          <Text type="body" weight="bold">
                            아직 클라우드 Vault가 연결되지 않았습니다.
                          </Text>
                          <Text type="supporting" color="secondary" size="sm">
                            [🔗 연결 &amp; 3분 세팅] 탭에서 Private 저장소를 연결하면 다른 PC/스마트폰용 5초 페어링 코드 생성과 보안 옵션을 관리할 수 있습니다.
                          </Text>
                          <HStack>
                            <Button
                              label="🔗 연결 탭으로 이동"
                              size="sm"
                              variant="primary"
                              onClick={() => setCloudSyncModalTab('setup')}
                            />
                          </HStack>
                        </VStack>
                      </Card>
                    ) : (
                      <>
                        {/* Current Connection Status */}
                        <Card padding={3} variant="muted">
                          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                            <VStack gap={0.5}>
                              <HStack gap={1.5} vAlign="center" wrap="wrap">
                                <Badge label="🔒 Private Vault" variant="teal" />
                                <Text type="body" weight="bold" size="sm">
                                  {config.owner}/{config.repo} ({config.branch}:{config.path})
                                </Text>
                              </HStack>
                              <Text type="supporting" color="secondary" size="sm">
                                마지막 동기화: {formatDateTimeLocal(config.lastSyncedAt)} · 기기:{' '}
                                {config.deviceLabel}
                              </Text>
                            </VStack>
                            <Button
                              label="🔄 지금 즉시 동기화"
                              size="sm"
                              variant="primary"
                              isLoading={status === 'syncing'}
                              isDisabled={!isUnlocked || busyAction !== null}
                              onClick={() => void syncNow({silent: false, ignoreEtag: true})}
                            />
                          </HStack>
                        </Card>

                        {/* Generate 5-Second Pairing Code */}
                        <Card padding={3}>
                          <VStack gap={2}>
                            <Text type="body" weight="bold">
                              📱 다른 PC · 스마트폰 5초 페어링 코드 발급
                            </Text>
                            <Text type="supporting" color="secondary" size="sm">
                              저장소·토큰 설정을 동일한 마스터 암호로 AES-256-GCM 암호화하여 1줄 코드 또는 <code>.caos-pair</code> 파일로 내보냅니다.
                            </Text>

                            {!isUnlocked && (
                              <TextInput
                                type="password"
                                size="sm"
                                label="페어링 암호화용 마스터 암호"
                                htmlName="caos-export-passphrase"
                                value={exportPassOverride}
                                onChange={setExportPassOverride}
                                placeholder="마스터 암호 입력"
                                autoComplete="new-password"
                                hasSpellCheck={false}
                                hasAutoCorrect={false}
                                autoCapitalize="off"
                                width="100%"
                              />
                            )}

                            <HStack gap={2} wrap="wrap">
                              <Button
                                label="📋 5초 페어링 코드 생성·복사"
                                variant="primary"
                                size="sm"
                                isLoading={busyAction === 'gen-pair'}
                                isDisabled={(!isUnlocked && !exportPassOverride.trim()) || busyAction !== null}
                                onClick={() => void handleGenerateAndCopyPairCode()}
                              />
                              <Button
                                label="💾 .caos-pair 파일 저장"
                                variant="secondary"
                                size="sm"
                                isLoading={busyAction === 'dl-pair'}
                                isDisabled={(!isUnlocked && !exportPassOverride.trim()) || busyAction !== null}
                                onClick={() => void handleDownloadPairFile()}
                              />
                            </HStack>

                            {generatedPairCode && (
                              <div className="os-cloud-code-box">
                                <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                                  <Text type="supporting" size="sm" weight="bold">
                                    생성된 암호화 페어링 코드
                                  </Text>
                                  <HStack gap={1}>
                                    <Button
                                      label={showGeneratedCode ? '가리기' : '전문 보기'}
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setShowGeneratedCode((v) => !v)}
                                    />
                                    <Button
                                      label="다시 복사"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        void copyToClipboard(generatedPairCode).then((ok) =>
                                          showNotice(
                                            ok ? '페어링 코드를 복사했습니다.' : '복사에 실패했습니다.',
                                            ok ? 'success' : 'error',
                                          ),
                                        )
                                      }
                                    />
                                  </HStack>
                                </HStack>
                                <code className="os-cloud-code-text">
                                  {showGeneratedCode
                                    ? generatedPairCode
                                    : `${generatedPairCode.slice(0, 28)}••••••••••••••••••••${generatedPairCode.slice(-10)}`}
                                </code>
                              </div>
                            )}
                          </VStack>
                        </Card>

                        {/* Security & Device Options */}
                        <Card padding={3}>
                          <VStack gap={2}>
                            <Text type="body" weight="bold">
                              🛡️ 보안 &amp; 동기화 옵션
                            </Text>

                            <HStack gap={2} vAlign="end" wrap="wrap">
                              <div style={{flex: '1 1 200px', minWidth: 0}}>
                                <TextInput
                                  size="sm"
                                  label="이 기기 라벨 (타임머신 커밋 표시용)"
                                  htmlName="caos-edit-device-label"
                                  value={editDeviceLabel}
                                  onChange={setEditDeviceLabel}
                                  autoComplete="off"
                                  width="100%"
                                />
                              </div>
                              <Button
                                label="라벨 저장"
                                size="sm"
                                variant="secondary"
                                isDisabled={!editDeviceLabel.trim() || editDeviceLabel.trim() === config.deviceLabel}
                                onClick={() => {
                                  updateSyncOptions({deviceLabel: editDeviceLabel.trim()});
                                  showNotice('기기 표시 이름을 업데이트했습니다.', 'success');
                                }}
                              />
                            </HStack>

                            <CheckboxInput
                              size="sm"
                              label="이 기기에 암호 기억 (브라우저 열자마자 0클릭 자동 동기화)"
                              description="해제하면 로컬 저장소에서 암호를 즉시 지우고 현재 탭 세션(sessionStorage)만 사용합니다."
                              value={config.rememberPassphrase}
                              onChange={(checked) => {
                                updateSyncOptions({rememberPassphrase: checked});
                                showNotice(
                                  checked
                                    ? '이 기기에 암호를 기억해 다음 접속 시 0클릭 자동 동기화됩니다.'
                                    : '로컬 암호 저장을 해제했습니다. (공용 PC 안전 모드)',
                                  'info',
                                );
                              }}
                            />

                            <CheckboxInput
                              size="sm"
                              label="Gemini API 키도 E2EE Vault에 함께 동기화 (기본 OFF)"
                              description="ON으로 켜면 E2EE 암호문 내부(_encryptedSecrets)로만 동기화되며, 수동 백업 JSON에는 절대 포함되지 않습니다."
                              value={config.syncGeminiKey}
                              onChange={(checked) => {
                                updateSyncOptions({syncGeminiKey: checked});
                                showNotice(
                                  checked
                                    ? 'Gemini API 키 E2EE 동기화를 활성화했습니다.'
                                    : 'Gemini API 키 클라우드 동기화를 비활성화했습니다.',
                                  'info',
                                );
                              }}
                            />
                          </VStack>
                        </Card>

                        {/* Disconnect & Shared PC Safe Wipe */}
                        <Card padding={3} variant="muted">
                          <VStack gap={2}>
                            <Text type="body" weight="bold">
                              🧹 공용 PC 보호 &amp; 연결 관리
                            </Text>

                            {confirmWipeStep ? (
                              <VStack gap={2}>
                                <Banner
                                  status="error"
                                  title="공용 PC 로컬 데이터 완전 초기화 최종 확인"
                                  description="GitHub Private 클라우드 데이터는 절대 건드리지 않습니다. 현재 브라우저의 동기화 토큰·마스터 암호·API 키·성적·STAR·스냅샷만 모두 삭제합니다."
                                />
                                <HStack gap={2} wrap="wrap">
                                  <Button
                                    label="⚠️ 예, 이 기기 데이터만 완전 삭제"
                                    variant="destructive"
                                    size="sm"
                                    isLoading={busyAction === 'wipe'}
                                    onClick={() => void handleWipeSharedPc()}
                                  />
                                  <Button
                                    label="취소"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmWipeStep(false)}
                                  />
                                </HStack>
                              </VStack>
                            ) : (
                              <HStack gap={2} wrap="wrap">
                                <Button
                                  label="🧹 공용 PC용 로그아웃·로컬 초기화"
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setConfirmWipeStep(true)}
                                />
                                <Button
                                  label="🔌 연결 해제 (로컬 데이터 유지)"
                                  variant="secondary"
                                  size="sm"
                                  onClick={disconnectCloudSync}
                                />
                              </HStack>
                            )}
                          </VStack>
                        </Card>
                      </>
                    )}
                  </VStack>
                )}

                {/* TAB 3: Cloud Time Machine */}
                {cloudSyncModalTab === 'timemachine' && (
                  <VStack gap={2}>
                    {!isConfigured ? (
                      <Card padding={4} variant="muted">
                        <Text type="supporting" color="secondary" size="sm">
                          GitHub Private Vault를 먼저 연결하면 최근 10개 클라우드 동기화 리비전을 타임머신으로 조회·복원할 수 있습니다.
                        </Text>
                      </Card>
                    ) : (
                      <>
                        <Banner
                          status="info"
                          title="Git 클라우드 타임머신 (최근 10개 리비전)"
                          description="특정 과거 시점을 선택해 복호화 복원할 수 있으며, 복원 직전 현재 로컬 데이터는 3-슬롯 스냅샷으로 자동 보호됩니다."
                        />

                        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                          <Badge label={`조회된 리비전 ${revisions.length}건`} variant="purple" />
                          <Button
                            label="🔄 이력 새로고침"
                            size="sm"
                            variant="secondary"
                            isLoading={revisionsLoading}
                            onClick={() => void loadCloudRevisions()}
                          />
                        </HStack>

                        {revisionsLoading ? (
                          <Card padding={5}>
                            <VStack align="center" justify="center" gap={2}>
                              <Spinner size="md" label="Git 리비전 목록을 불러오는 중..." />
                            </VStack>
                          </Card>
                        ) : revisions.length === 0 ? (
                          <Card padding={4} variant="muted">
                            <Text type="supporting" color="secondary" size="sm">
                              아직 기록된 클라우드 동기화 리비전이 없습니다. 먼저 [지금 즉시 동기화]를 실행해 주세요.
                            </Text>
                          </Card>
                        ) : (
                          <VStack gap={2}>
                            {revisions.map((rev, idx) => {
                              const isConfirming = confirmRestoreSha === rev.sha;
                              return (
                                <Card key={rev.sha} padding={3} variant="muted">
                                  <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                                    <VStack gap={0.5}>
                                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                                        <Badge
                                          label={idx === 0 ? '최신' : `#${idx + 1}`}
                                          variant={idx === 0 ? 'success' : 'neutral'}
                                        />
                                        <Badge label={rev.shortSha} variant="info" />
                                        <Text type="body" size="sm" weight="bold">
                                          {rev.deviceLabel}
                                        </Text>
                                      </HStack>
                                      <Text type="supporting" color="secondary" size="sm">
                                        {formatDateTimeLocal(rev.date)} · {rev.message}
                                      </Text>
                                    </VStack>

                                    <HStack gap={1.5} wrap="wrap">
                                      {isConfirming ? (
                                        <>
                                          <Button
                                            label="✅ 복원 확정"
                                            size="sm"
                                            variant="destructive"
                                            isLoading={busyAction === `restore-${rev.sha}`}
                                            isDisabled={busyAction !== null}
                                            onClick={() => void handleRestoreRevision(rev.sha)}
                                          />
                                          <Button
                                            label="취소"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setConfirmRestoreSha(null)}
                                          />
                                        </>
                                      ) : (
                                        <Button
                                          label="↩️ 이 시점으로 복원"
                                          size="sm"
                                          variant="primary"
                                          isDisabled={!isUnlocked || busyAction !== null}
                                          onClick={() => setConfirmRestoreSha(rev.sha)}
                                        />
                                      )}
                                    </HStack>
                                  </HStack>
                                </Card>
                              );
                            })}
                          </VStack>
                        )}
                      </>
                    )}
                  </VStack>
                )}
              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <HStack hAlign="end" gap={2} wrap="wrap">
                {cloudSyncModalTab === 'setup' && setupMode === 'manual' && (
                  <Button
                    label="🔐 연결 테스트 & 동기화 시작"
                    variant="primary"
                    isLoading={busyAction === 'connect'}
                    isDisabled={!canManualConnect}
                    onClick={() => void handleManualConnect()}
                  />
                )}
                {cloudSyncModalTab === 'setup' && setupMode === 'pair' && (
                  <Button
                    label="⚡ 5초 즉시 연결 & 자동 불러오기"
                    variant="primary"
                    isLoading={busyAction === 'pair-connect'}
                    isDisabled={!canPairConnect}
                    onClick={() => void handlePairingConnect()}
                  />
                )}
                <Button
                  label="닫기"
                  variant="ghost"
                  onClick={() => setIsCloudSyncModalOpen(false)}
                />
              </HStack>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
