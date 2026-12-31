import {useEffect, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {copyToClipboard, lintEngineeringText} from '../../core/utils';
import {
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {BuildupStage} from '../../types/domain';
import {BUILDUP_STAGE_META} from '../../utils/techTreeEngine';
import {Icon} from '../ui/Icon';

const PROMPT_TYPES = [
  '문제해결/트러블슈팅',
  '직무역량/실무경험',
  '협업/소통/갈등해결',
  '지원동기/입사후포부',
  '기타',
];

function StarEditModalContent({draftId}: {draftId?: string}) {
  const {setStarEditState, showNotice} = useUiActions();
  const {starVault, archive, competencyAxes} = usePortfolioState();
  const {saveStarVault, addArchiveItem} = usePortfolioActions();

  const existing = draftId ? starVault.find((x) => x.id === draftId) : undefined;

  const [company, setCompany] = useState('');
  const [promptType, setPromptType] = useState('문제해결/트러블슈팅');
  const [headline, setHeadline] = useState('');
  const [s, setS] = useState('');
  const [t, setT] = useState('');
  const [a, setA] = useState('');
  const [r, setR] = useState('');
  const [essay, setEssay] = useState('');
  const [memo, setMemo] = useState('');
  const [axisId, setAxisId] = useState('');
  const [stage, setStage] = useState<BuildupStage>(3);

  useEffect(() => {
    setCompany(existing?.company || '');
    setPromptType(existing?.promptType || '문제해결/트러블슈팅');
    setHeadline(existing?.headline || '');
    setS(existing?.star?.situation || '');
    setT(existing?.star?.task || '');
    setA(existing?.star?.action || '');
    setR(existing?.star?.result || '');
    setEssay(existing?.essay || '');
    setMemo(existing?.memo || '');
    setAxisId(existing?.techTree?.competencyAxis || '');
    setStage(existing?.techTree?.buildupStage ?? 3);
  }, [draftId, existing]);

  const combined = `${s} ${t} ${a} ${r} ${essay}`.trim();
  const lint = lintEngineeringText(combined);

  const handleSave = () => {
    if (!company.trim() || !headline.trim()) {
      showNotice('목표 기업·직무와 두괄식 소제목을 입력해 주세요.', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const record = {
      ...(existing || {appealPoints: [], followupQuestions: [], sourceArchiveId: ''}),
      id: existing?.id || `star-${Date.now()}`,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      company: company.trim(),
      promptType,
      headline: headline.trim(),
      star: {situation: s, task: t, action: a, result: r},
      essay,
      memo: memo.trim(),
      appealPoints: existing?.appealPoints || [],
      followupQuestions: existing?.followupQuestions || [],
      sourceArchiveId: existing?.sourceArchiveId || '',
      techTree: axisId
        ? {
            ...(existing?.techTree || {}),
            competencyAxis: axisId,
            buildupStage: stage,
          }
        : undefined,
    };
    const next = existing
      ? starVault.map((x) => (x.id === existing.id ? record : x))
      : [record, ...starVault];
    saveStarVault(next);
    setStarEditState({open: false});
    showNotice('STAR 보관함에 저장했습니다.', 'success');
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && setStarEditState({open: false})}
      width={720}
      maxHeight="min(90dvh, 840px)"
      purpose="form"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name={existing ? 'edit' : 'plus'} size={16} />
              </span>
            }
            title={existing ? 'STAR 자소서 초안 편집' : '새 STAR 자소서 초안 작성'}
            subtitle="수치 · 툴 · 인과 구조 검증 및 테크트리 역량 축 연동"
            onOpenChange={(open) => !open && setStarEditState({open: false})}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <div className="os-grid-2">
                <TextInput label="목표 기업 · 직무 *" value={company} onChange={setCompany} />
                <Selector
                  label="문항 유형"
                  value={promptType}
                  onChange={(v) => v && setPromptType(v)}
                  options={PROMPT_TYPES.map((p) => ({value: p, label: p}))}
                />
              </div>

              <TextInput label="두괄식 소제목 *" value={headline} onChange={setHeadline} />

              <div className="os-grid-2">
                <Selector
                  label="테크트리 역량 축 (홈 연동)"
                  size="sm"
                  value={axisId}
                  onChange={(v) => setAxisId(v || '')}
                  options={[
                    {value: '', label: '미분류'},
                    ...competencyAxes.map((ax) => ({value: ax.id, label: ax.label})),
                  ]}
                />
                <Selector
                  label="빌드업 단계"
                  size="sm"
                  value={String(stage)}
                  onChange={(v) => v !== null && setStage(Number(v) as BuildupStage)}
                  options={BUILDUP_STAGE_META.map((st) => ({
                    value: String(st.stage),
                    label: st.label,
                  }))}
                />
              </div>

              <div className="os-grid-2">
                <TextArea label="S (상황)" value={s} onChange={setS} rows={2} />
                <TextArea label="T (문제/과제)" value={t} onChange={setT} rows={2} />
                <TextArea label="A (공학적 행동)" value={a} onChange={setA} rows={2} />
                <TextArea label="R (성과/연결)" value={r} onChange={setR} rows={2} />
              </div>

              <VStack gap={1.5}>
                <HStack hAlign="between" vAlign="center" wrap="wrap">
                  <Text type="label" weight="bold" size="sm">
                    완성형 자소서 본문
                  </Text>
                  <Badge
                    label={`공백 포함 ${essay.length}자 / 제외 ${essay.replace(/\s+/g, '').length}자`}
                    variant="neutral"
                  />
                </HStack>
                <TextArea
                  label="완성형 자소서 본문"
                  isLabelHidden
                  value={essay}
                  onChange={setEssay}
                  rows={7}
                />
                {combined && (
                  <Banner
                    status={lint.score >= 70 ? 'success' : lint.score >= 45 ? 'info' : 'warning'}
                    title={`실무 정량도 ${lint.score}/100 · 수치 ${lint.hasMetric ? '충족' : '미포함'} · 툴 ${lint.hasTool ? '충족' : '미포함'} · 인과 ${lint.hasCause ? '충족' : '미포함'}`}
                  >
                    <Text type="supporting" size="sm">
                      {lint.tips.length
                        ? lint.tips.join(' / ')
                        : '수치·툴·원인분석이 모두 포함된 경쟁력 있는 초안입니다.'}
                    </Text>
                  </Banner>
                )}
              </VStack>

              <TextInput
                label="메모"
                value={memo}
                onChange={setMemo}
                placeholder="버전 · 제출 여부 · 확인 필요 수치"
              />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="보관함에 저장"
                icon={<Icon name="check" size={14} />}
                variant="primary"
                onClick={handleSave}
              />
              <Button
                label="본문 복사"
                icon={<Icon name="copy" size={14} />}
                onClick={async () => {
                  const ok = await copyToClipboard(essay);
                  showNotice(ok ? '본문을 복사했습니다.' : '복사 실패', ok ? 'success' : 'error');
                }}
              />
              <Button
                label="아카이브 역저장"
                icon={<Icon name="folder" size={14} />}
                onClick={() => {
                  const titleText = `[STAR] ${headline || company}`.slice(0, 70);
                  if (archive.some((item) => item.title === titleText)) {
                    showNotice('이미 동일한 제목이 홈 아카이브에 있습니다.', 'warning');
                    return;
                  }
                  addArchiveItem({
                    category: '자소서/STAR',
                    date: new Date().toISOString().slice(0, 7),
                    title: titleText,
                    detail: `${company} · ${promptType}${r ? ` — ${r.slice(0, 90)}` : ''}`,
                  });
                  showNotice('홈 스펙 아카이브에 역저장했습니다.', 'success');
                }}
              />
              <Button
                label="닫기"
                variant="ghost"
                onClick={() => setStarEditState({open: false})}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function StarEditModal() {
  const {starEditState} = useUiState();
  if (!starEditState.open) return null;
  return <StarEditModalContent draftId={starEditState.draftId} />;
}
