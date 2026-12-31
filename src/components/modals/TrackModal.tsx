import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {TRACK_STATUSES, parseDeadlineDate, safeUrl, toIsoDate} from '../../core/utils';
import {
  useFeedActions,
  useFeedState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {ActivitySourceType} from '../../types/domain';
import {Icon} from '../ui/Icon';

function TrackModalContent({
  trackModalState,
}: {
  trackModalState: {open: boolean; actId?: string; isManual?: boolean};
}) {
  const {setTrackModalState, showNotice} = useUiActions();
  const {appTracker, activities} = useFeedState();
  const {upsertTrackerEntry, removeTrackerEntry, addDdayEntry} = useFeedActions();

  const entry = trackModalState.actId ? appTracker[trackModalState.actId] : undefined;
  const act = trackModalState.actId
    ? activities.find((a) => a.id === trackModalState.actId)
    : undefined;
  const isManual = Boolean(
    trackModalState.isManual || entry?.isManual || act?.source_type === 'manual',
  );

  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [category, setCategory] = useState('반도체/공정');
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('관심');
  const [appliedDate, setAppliedDate] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [memo, setMemo] = useState('');

  useEffect(() => {
    if (!trackModalState.open) return;
    setTitle(entry?.title || act?.title || '');
    setSource(entry?.source || act?.source || '');
    setCategory(entry?.category || act?.category || '반도체/공정');
    setUrl(entry?.url || act?.url || '');
    setStatus(entry?.status || '관심');
    setAppliedDate(entry?.appliedDate || '');
    setDeadlineDate(
      entry?.deadlineDate || parseDeadlineDate(act?.deadline || entry?.snapshot?.deadline),
    );
    setMemo(entry?.memo || '');
  }, [trackModalState, entry, act]);

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (isManual && !cleanTitle) {
      showNotice('공고 제목/직무를 입력해 주세요.', 'warning');
      return;
    }
    const cleanUrl = url.trim() ? safeUrl(url.trim()) : '';
    if (url.trim() && !cleanUrl) {
      showNotice('URL은 https:// 또는 http:// 로 시작해야 합니다.', 'warning');
      return;
    }
    const id = trackModalState.actId || `manual-${Date.now()}`;
    upsertTrackerEntry({
      ...(entry || {}),
      id,
      status,
      title: isManual ? cleanTitle : entry?.title || act?.title || '',
      source: isManual ? source.trim() : entry?.source || act?.source || '',
      sourceType: (isManual
        ? 'manual'
        : entry?.sourceType || act?.source_type || 'official') as ActivitySourceType,
      category: isManual ? category : entry?.category || act?.category || '장비/현장',
      url: isManual ? cleanUrl : entry?.url || act?.url || '',
      appliedDate,
      deadlineDate,
      memo: memo.trim(),
      isManual,
      updatedAt: new Date().toISOString(),
    });
    setTrackModalState({open: false});
    showNotice('지원 현황을 저장했습니다.', 'success');
  };

  return (
    <Dialog
      isOpen={trackModalState.open}
      onOpenChange={(open) => !open && setTrackModalState({open: false})}
      width={580}
      maxHeight="min(90dvh, 840px)"
      purpose="form"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name={isManual ? 'plus' : 'briefcase'} size={16} />
              </span>
            }
            title={isManual ? '외부 공고 · 실습 수동 등록' : '지원 현황 · 메모 관리'}
            subtitle="지원 상태 · 마감일 · D-Day 연동 관리"
            onOpenChange={(open) => !open && setTrackModalState({open: false})}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              {!isManual && (act || entry?.snapshot) && (
                <Banner
                  status="info"
                  title={act?.title || entry?.snapshot?.title || entry?.title || ''}
                >
                  <Text type="supporting" size="sm">
                    {act?.source || entry?.snapshot?.source || entry?.source || ''} ·{' '}
                    {act?.deadline || entry?.snapshot?.deadline || ''}
                  </Text>
                </Banner>
              )}

              {isManual && (
                <div className="os-grid-2">
                  <TextInput
                    label="공고 제목 / 직무 *"
                    value={title}
                    onChange={setTitle}
                    placeholder="예: KANC 오픈팹 장비교육 / TI TSE 인턴"
                  />
                  <TextInput
                    label="기업 / 기관"
                    value={source}
                    onChange={setSource}
                    placeholder="예: 한국나노기술원"
                  />
                  <Selector
                    label="분야"
                    value={category}
                    onChange={(v) => v && setCategory(v)}
                    options={[
                      {value: '반도체/공정', label: '반도체/공정'},
                      {value: '장비/현장', label: '장비/현장'},
                      {value: '교내/연구', label: '교내/연구'},
                      {value: '자격/어학', label: '자격/어학'},
                    ]}
                  />
                  <TextInput
                    label="공고 URL (선택)"
                    type="url"
                    value={url}
                    onChange={setUrl}
                    placeholder="https://..."
                  />
                </div>
              )}

              <div className="os-grid-2">
                <Selector
                  label="지원 상태"
                  value={status}
                  onChange={(v) => v && setStatus(v)}
                  options={TRACK_STATUSES.map((s) => ({value: s, label: s}))}
                />
                <DateInput
                  label="지원(제출)일"
                  value={toIsoDate(appliedDate)}
                  onChange={(v) => setAppliedDate(v || '')}
                />
              </div>

              <HStack gap={2} vAlign="end" wrap="wrap">
                <div style={{flex: 1, minWidth: '180px'}}>
                  <DateInput
                    label="서류/면접 마감일 (D-Day 연동)"
                    value={toIsoDate(deadlineDate)}
                    onChange={(v) => setDeadlineDate(v || '')}
                  />
                </div>
                <Button
                  label="D-Day 등록"
                  icon={<Icon name="clock" size={14} />}
                  onClick={() => {
                    if (!deadlineDate) {
                      showNotice('먼저 마감일을 선택해 주세요.', 'warning');
                      return;
                    }
                    const res = addDdayEntry(
                      `[${status}] ${(title || act?.title || '지원 공고').slice(0, 32)}`,
                      deadlineDate,
                      {
                        url: url || act?.url || '',
                        internalTab: 'activity',
                        source: source || '트래커',
                      },
                    );
                    showNotice(
                      res === 'dup'
                        ? '이미 동일한 D-Day가 등록되어 있습니다.'
                        : `홈 D-Day에 등록했습니다. (${deadlineDate})`,
                      res === 'dup' ? 'warning' : 'success',
                    );
                  }}
                />
              </HStack>

              <TextArea
                label="지원 메모"
                value={memo}
                onChange={setMemo}
                rows={4}
                placeholder="준비 과제, 담당자, 면접 복기 등"
              />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="저장"
                icon={<Icon name="check" size={14} />}
                variant="primary"
                onClick={handleSave}
              />
              {entry && (
                <Button
                  label="제거"
                  icon={<Icon name="trash" size={14} />}
                  variant="destructive"
                  onClick={() => {
                    removeTrackerEntry(entry.id);
                    setTrackModalState({open: false});
                    showNotice('트래커에서 제거했습니다.', 'info');
                  }}
                />
              )}
              <Button
                label="닫기"
                variant="ghost"
                onClick={() => setTrackModalState({open: false})}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function TrackModal() {
  const {trackModalState} = useUiState();
  if (!trackModalState.open) return null;
  return <TrackModalContent trackModalState={trackModalState} />;
}
