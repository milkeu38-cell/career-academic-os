import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '../../../components/ui/Icon';
import {SEJONG_LABS} from '../../../data/labs_29';
import {useUiActions} from '../../../state/CareerOsContext';

interface LabQuickInfoModalProps {
  labId: string | null;
  onClose: () => void;
}

export function LabQuickInfoModal({labId, onClose}: LabQuickInfoModalProps) {
  const {navigateTo, setMailModalLabId} = useUiActions();
  const lab = labId ? SEJONG_LABS.find((l) => l.id === labId) : null;

  if (!lab) return null;

  return (
    <Dialog
      isOpen={Boolean(lab)}
      onOpenChange={(open) => !open && onClose()}
      width={540}
      maxHeight="min(90dvh, 840px)"
      purpose="info"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name="microscope" size={16} />
              </span>
            }
            title={lab.prof}
            subtitle={`${lab.track} · ${lab.office}`}
            onOpenChange={(open) => !open && onClose()}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <div className="os-chip-row">
                {lab.recommended && (
                  <Badge
                    label="추천 연구실"
                    icon={<Icon name="star" size={11} />}
                    variant="success"
                  />
                )}
                <Badge label={lab.track} variant="info" />
                {lab.filterTags.map((tag) => (
                  <Badge key={tag} label={tag} variant="neutral" />
                ))}
              </div>

              <Card padding={3} variant="muted">
                <VStack gap={1.5}>
                  <Text type="body" size="sm">
                    <strong>연구 분야:</strong> {lab.research}
                  </Text>
                  <Text type="body" size="sm">
                    <strong>연결 직무:</strong> {lab.targetJobs}
                  </Text>
                  <Text type="supporting" color="secondary" size="sm">
                    <strong>선정 사유:</strong> {lab.why}
                  </Text>
                </VStack>
              </Card>

              <Card padding={3} variant="muted">
                <VStack gap={1}>
                  <Text type="supporting" size="sm">
                    <strong>연구실 위치:</strong> {lab.office}
                  </Text>
                  <Text type="supporting" size="sm">
                    <strong>연락처:</strong> {lab.phone} · {lab.email}
                  </Text>
                </VStack>
              </Card>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="컨택 메일 초안"
                icon={<Icon name="mail" size={14} />}
                onClick={() => {
                  const id = lab.id;
                  onClose();
                  setMailModalLabId(id);
                }}
              />
              <Button
                label="연구실 탭에서 보기"
                endContent={<Icon name="arrowUpRight" size={14} />}
                variant="primary"
                onClick={() => {
                  const searchTerm = lab.prof.split(' ')[0];
                  onClose();
                  navigateTo('explore', 'labs', {labSearch: searchTerm});
                }}
              />
              <Button label="닫기" variant="ghost" onClick={onClose} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
