import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {computeBackupDiff} from '../../core/storage';
import {
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {ParsedBackupPayload} from '../../types/domain';
import {Icon} from '../ui/Icon';

function BackupDiffModalContent({
  pendingRestore,
}: {
  pendingRestore: {parsed: ParsedBackupPayload; fileName: string};
}) {
  const {setPendingRestore, setIsSnapshotModalOpen} = useUiActions();
  const {snapshots} = usePortfolioState();
  const {executeRestoreBackup, triggerExportBackup} = usePortfolioActions();

  const {parsed, fileName} = pendingRestore;
  const diff = computeBackupDiff(parsed.data);
  const exportedAt = parsed.exported_at
    ? String(parsed.exported_at).slice(0, 16).replace('T', ' ')
    : '기록 없음';
  const exportedOrigin = parsed.exported_origin ? String(parsed.exported_origin) : '미기재';
  const curOrigin = typeof location !== 'undefined' ? location.origin : '';
  const originChanged =
    Boolean(parsed.exported_origin && curOrigin && parsed.exported_origin !== curOrigin);

  return (
    <Dialog
      isOpen={Boolean(pendingRestore)}
      onOpenChange={(open) => !open && setPendingRestore(null)}
      width={600}
      maxHeight="min(90dvh, 840px)"
      purpose="form"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name="upload" size={16} />
              </span>
            }
            title="백업 복원 미리보기 (항목별 Diff)"
            subtitle={`${fileName} · v${parsed.version || '구버전'} · ${exportedAt}`}
            onOpenChange={(open) => !open && setPendingRestore(null)}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <Text type="supporting" color="secondary" size="sm">
                반영 키 <span className="os-num">{diff.validKeyCount}</span>개 (API 키 · 클라우드 설정은 현재 브라우저 유지
                {diff.ignoredKeyCount > 0 ? ` · 미허용 키 ${diff.ignoredKeyCount}개 차단` : ''})
              </Text>

              {originChanged && (
                <Banner
                  status="info"
                  title={`도메인 이전 감지: ${exportedOrigin} → ${curOrigin}`}
                />
              )}

              {diff.hasCriticalDrop && (
                <Banner status="warning" title="데이터 감소 주의">
                  <Text type="body" size="sm">
                    현재 브라우저보다 항목 수가 적은 영역이 있습니다. 덮어쓰기 전에 현재 데이터를 먼저 백업하세요.
                  </Text>
                </Banner>
              )}

              <div className="os-table-scroll">
                <table className="os-raw-table">
                  <thead>
                    <tr>
                      <th>데이터 영역</th>
                      <th style={{textAlign: 'center'}}>현재</th>
                      <th style={{textAlign: 'center'}}>복원 파일</th>
                      <th style={{textAlign: 'center'}}>변화</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diff.rows.map((r) => {
                      const deltaText = r.delta > 0 ? `+${r.delta}` : String(r.delta);
                      const variant = r.criticalDrop
                        ? 'error'
                        : r.delta > 0
                          ? 'success'
                          : r.delta < 0
                            ? 'warning'
                            : 'neutral';
                      return (
                        <tr key={r.label}>
                          <td>
                            <Text type="body" size="sm" weight="bold">
                              {r.label}
                            </Text>
                          </td>
                          <td className="os-num" style={{textAlign: 'center'}}>
                            {r.current}
                          </td>
                          <td className="os-num" style={{textAlign: 'center', fontWeight: 700}}>
                            {r.incoming}
                          </td>
                          <td className="os-num" style={{textAlign: 'center'}}>
                            <Badge label={deltaText} variant={variant} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="이 백업으로 복원"
                icon={<Icon name="check" size={14} />}
                variant="primary"
                onClick={() => void executeRestoreBackup(parsed)}
              />
              <Button
                label="현재 데이터 먼저 백업"
                icon={<Icon name="download" size={14} />}
                variant="secondary"
                onClick={triggerExportBackup}
              />
              <Button
                label={`스냅샷 (${snapshots.length})`}
                icon={<Icon name="history" size={14} />}
                variant="secondary"
                onClick={() => {
                  setPendingRestore(null);
                  setIsSnapshotModalOpen(true);
                }}
              />
              <Button
                label="취소"
                variant="ghost"
                onClick={() => setPendingRestore(null)}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function BackupDiffModal() {
  const {pendingRestore} = useUiState();
  if (!pendingRestore) return null;
  return <BackupDiffModalContent pendingRestore={pendingRestore} />;
}
