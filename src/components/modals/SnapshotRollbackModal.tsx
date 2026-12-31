import {useEffect, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import {deleteSnapshot} from '../../utils/storageEngine';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function SnapshotRollbackModal() {
  const {isSnapshotModalOpen} = useUiState();
  const {setIsSnapshotModalOpen, showNotice} = useUiActions();
  const {snapshots, storageBackend} = usePortfolioState();
  const {refreshSnapshots, createLocalSnapshot, restoreLocalSnapshot, triggerExportBackup} =
    usePortfolioActions();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isSnapshotModalOpen) {
      setConfirmId(null);
      return;
    }
    void refreshSnapshots();
  }, [isSnapshotModalOpen, refreshSnapshots]);

  if (!isSnapshotModalOpen) return null;

  const handleCreateManual = async () => {
    setCreating(true);
    try {
      await createLocalSnapshot('사용자 수동 안전 스냅샷');
      showNotice('현재 상태의 로컬 스냅샷을 저장했습니다. (최대 3슬롯 자동 순환)', 'success');
    } catch {
      showNotice('스냅샷 생성에 실패했습니다.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRollback = async (id: string) => {
    setBusyId(id);
    try {
      await restoreLocalSnapshot(id);
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteSnapshot(id);
    await refreshSnapshots();
    showNotice('스냅샷을 삭제했습니다.', 'info');
  };

  return (
    <div className="os-no-print">
      <Dialog
        isOpen={isSnapshotModalOpen}
        onOpenChange={setIsSnapshotModalOpen}
        width={620}
        maxHeight="min(90dvh, 840px)"
        purpose="info"
        padding={4}
      >
        <Layout
          header={
            <DialogHeader
              title="🕒 자동 스냅샷 1클릭 롤백 (최근 3개 슬롯)"
              subtitle={`저장 백엔드: ${storageBackend === 'indexeddb' ? 'IndexedDB 하이브리드 (무손실)' : 'localStorage 폴백'} · API 키·클라우드 설정은 변경되지 않음`}
              onOpenChange={setIsSnapshotModalOpen}
              hasDivider
            />
          }
          content={
            <LayoutContent>
              <VStack gap={3}>
                <Banner
            status="info"
            title="시간표 일괄 변경 또는 백업 JSON 복원 직전 최대 3개의 스냅샷이 자동 생성됩니다."
          >
            <Text type="supporting" size="sm">
              실수로 데이터를 덮어썼을 때 즉시 이전 시점으로 되돌릴 수 있으며, Gemini API 키는 절대 영향받지 않습니다.
            </Text>
          </Banner>

          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <Badge label={`보관 중 ${snapshots.length} / 3 슬롯`} variant="purple" />
            <HStack gap={1.5} wrap="wrap">
              <Button
                label={creating ? '저장 중...' : '+ 지금 스냅샷 생성'}
                size="sm"
                variant="primary"
                isDisabled={creating}
                onClick={() => void handleCreateManual()}
              />
              <Button label="💾 JSON 파일 백업" size="sm" onClick={triggerExportBackup} />
            </HStack>
          </HStack>

          {snapshots.length === 0 ? (
            <Card padding={4} variant="muted">
              <Text type="supporting" color="secondary" size="sm">
                아직 저장된 자동 스냅샷이 없습니다. 우측 상단 [+ 지금 스냅샷 생성]을 누르거나 시간표 일괄 배치·복원 시 자동으로 생성됩니다.
              </Text>
            </Card>
          ) : (
            <VStack gap={2}>
              {snapshots.map((snap, idx) => {
                const isConfirming = confirmId === snap.id;
                const timeStr = snap.createdAt
                  ? snap.createdAt.slice(0, 19).replace('T', ' ')
                  : '-';
                return (
                  <Card key={snap.id} padding={3} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
                        <VStack gap={0.5}>
                          <HStack gap={1.5} vAlign="center" wrap="wrap">
                            <Badge label={`#${idx + 1}`} variant={idx === 0 ? 'success' : 'neutral'} />
                            <Text type="body" weight="bold" size="sm">
                              {snap.reason}
                            </Text>
                          </HStack>
                          <Text type="supporting" color="secondary" size="sm">
                            {timeStr} · {snap.keyCount}개 키 · {formatBytes(snap.byteSize)}
                          </Text>
                        </VStack>
                        <HStack gap={1.5} wrap="wrap">
                          {isConfirming ? (
                            <>
                              <Button
                                label={busyId === snap.id ? '롤백 중...' : '✅ 롤백 확정'}
                                size="sm"
                                variant="destructive"
                                isDisabled={busyId !== null}
                                onClick={() => void handleRollback(snap.id)}
                              />
                              <Button
                                label="취소"
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmId(null)}
                              />
                            </>
                          ) : (
                            <>
                              <Button
                                label="↩️ 이 시점으로 롤백"
                                size="sm"
                                variant="primary"
                                onClick={() => setConfirmId(snap.id)}
                              />
                              <Button
                                label="삭제"
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleDelete(snap.id)}
                              />
                            </>
                          )}
                        </HStack>
                      </HStack>

                      <div className="os-chip-row">
                        <Badge label={`성적 ${snap.summary.courseGrades}`} variant="neutral" />
                        <Badge label={`아카이브 ${snap.summary.archive}`} variant="neutral" />
                        <Badge label={`STAR ${snap.summary.starVault}`} variant="neutral" />
                        <Badge label={`트래커 ${snap.summary.appTracker}`} variant="neutral" />
                        <Badge label={`강의계획서 ${snap.summary.syllabusAnalyses}`} variant="neutral" />
                        <Badge label={`스크랩 ${snap.summary.clippedActivities}`} variant="neutral" />
                      </div>
                    </VStack>
                  </Card>
                );
              })}
            </VStack>
          )}

              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <HStack hAlign="end">
                <Button
                  label="닫기"
                  variant="ghost"
                  onClick={() => setIsSnapshotModalOpen(false)}
                />
              </HStack>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
