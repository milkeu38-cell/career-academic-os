import {useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {DEFAULT_COMPETENCY_AXES} from '../../core/storage';
import {
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
} from '../../state/CareerOsContext';
import type {ArchiveItem, BuildupStage, StarDraft} from '../../types/domain';
import {
  BUILDUP_STAGE_META,
  buildTechTreeReport,
  createCompetencyAxis,
  deleteCompetencyAxis,
  suggestAxisAndStage,
  updateCompetencyAxis,
} from '../../utils/techTreeEngine';

interface TechTreeBoardProps {
  onPrefillArchive: (axisId: string, stage: BuildupStage) => void;
}

export function TechTreeBoard({onPrefillArchive}: TechTreeBoardProps) {
  const {archive, starVault, competencyAxes} = usePortfolioState();
  const {updateArchiveItem, deleteArchiveItem, saveStarVault, saveCompetencyAxes} =
    usePortfolioActions();
  const {publishIntent, setStarSelectedArchiveId, showNotice} = useUiActions();

  const [manageAxesOpen, setManageAxesOpen] = useState(false);
  const [newAxisLabel, setNewAxisLabel] = useState('');
  const [newAxisDesc, setNewAxisDesc] = useState('');
  const [newAxisQuery, setNewAxisQuery] = useState('');
  const [editingAxisId, setEditingAxisId] = useState<string | null>(null);
  const [editingAxisLabel, setEditingAxisLabel] = useState('');
  const [editingAxisDesc, setEditingAxisDesc] = useState('');

  // Quick assignment draft state for unassigned items
  const [assignDrafts, setAssignDrafts] = useState<
    Record<string, {axisId: string; stage: BuildupStage}>
  >({});

  const report = useMemo(
    () => buildTechTreeReport(competencyAxes, archive, starVault),
    [competencyAxes, archive, starVault],
  );

  const getDraftForItem = (key: string, text: string, category: string, defaultStage?: BuildupStage) => {
    if (assignDrafts[key]) return assignDrafts[key];
    const suggested = suggestAxisAndStage(text, category, competencyAxes);
    return {
      axisId: suggested.axisId,
      stage: defaultStage ?? suggested.stage,
    };
  };

  const handleAssignArchive = (item: ArchiveItem) => {
    const key = `arc:${item.id}`;
    const chosen = getDraftForItem(key, `${item.title} ${item.detail}`, item.category);
    updateArchiveItem(item.id, {
      techTree: {
        ...(item.techTree || {}),
        competencyAxis: chosen.axisId,
        buildupStage: chosen.stage,
      },
    });
    showNotice(`"${item.title}" 항목을 테크트리에 배정했습니다.`, 'success');
  };

  const handleAssignStar = (draft: StarDraft) => {
    const key = `star:${draft.id}`;
    const chosen = getDraftForItem(key, `${draft.company} ${draft.headline} ${draft.essay}`, '', 3);
    saveStarVault(
      starVault.map((s) =>
        s.id === draft.id
          ? {
              ...s,
              techTree: {
                ...(s.techTree || {}),
                competencyAxis: chosen.axisId,
                buildupStage: chosen.stage,
              },
            }
          : s,
      ),
    );
    showNotice(`STAR "${draft.headline}" 항목을 테크트리에 배정했습니다.`, 'success');
  };

  const handleStepArchiveStage = (item: ArchiveItem, delta: -1 | 1) => {
    const cur = item.techTree?.buildupStage ?? 0;
    const nextStage = Math.max(0, Math.min(3, cur + delta)) as BuildupStage;
    if (nextStage === cur) return;
    updateArchiveItem(item.id, {
      techTree: {
        ...(item.techTree || {}),
        buildupStage: nextStage,
      },
    });
  };

  const handleAddAxis = () => {
    if (!newAxisLabel.trim()) {
      showNotice('추가할 역량 축 이름을 입력해 주세요.', 'warning');
      return;
    }
    const next = createCompetencyAxis(competencyAxes, {
      label: newAxisLabel,
      description: newAxisDesc,
      recommendedActivityQuery: newAxisQuery,
    });
    saveCompetencyAxes(next);
    setNewAxisLabel('');
    setNewAxisDesc('');
    setNewAxisQuery('');
    showNotice('새 역량 축을 추가했습니다.', 'success');
  };

  const unassignedTotal = report.unassignedArchives.length + report.unassignedStars.length;

  return (
    <VStack gap={3}>
      {/* Tech Tree Overall Summary */}
      <Card padding={3} variant="muted">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <div className="os-chip-row">
            <Badge
              label={`평균 완성도 ${report.overallCompleteness}%`}
              variant={report.overallCompleteness >= 70 ? 'success' : 'purple'}
            />
            <Badge
              label={`🏆 3단계(결과) ${report.totalStage3Count}건`}
              variant={report.totalStage3Count > 0 ? 'success' : 'warning'}
            />
            <Badge
              label={`⚠️ 결핍 경고 ${report.totalGapCount}건`}
              variant={report.totalGapCount > 0 ? 'warning' : 'success'}
            />
            {unassignedTotal > 0 && (
              <Badge label={`📥 미분류 ${unassignedTotal}건`} variant="info" />
            )}
          </div>
          <Button
            label={manageAxesOpen ? '축 관리 닫기' : '⚙️ 역량 축 관리'}
            size="sm"
            onClick={() => setManageAxesOpen((v) => !v)}
          />
        </HStack>
      </Card>

      {/* Custom Competency Axis CRUD Panel */}
      {manageAxesOpen && (
        <Card padding={4} variant="muted">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Text type="label" weight="bold" size="sm">
                ⚙️ 커스텀 역량 축 추가 · 편집 · 삭제
              </Text>
              <Button
                label="기본 4축 초기화"
                size="sm"
                variant="ghost"
                onClick={() => {
                  saveCompetencyAxes(DEFAULT_COMPETENCY_AXES);
                  showNotice('기본 4대 역량 축으로 복원했습니다.', 'info');
                }}
              />
            </HStack>

            <div className="os-grid-3">
              <TextInput
                label="새 역량 축 이름"
                size="sm"
                value={newAxisLabel}
                onChange={setNewAxisLabel}
                placeholder="예: 전력반도체·데이터센터"
              />
              <TextInput
                label="설명 (선택)"
                size="sm"
                value={newAxisDesc}
                onChange={setNewAxisDesc}
                placeholder="예: 전력기기 해외기술영업·PM"
              />
              <HStack gap={1.5} vAlign="end">
                <div style={{flex: 1}}>
                  <TextInput
                    label="추천 공고 검색어"
                    size="sm"
                    value={newAxisQuery}
                    onChange={setNewAxisQuery}
                    placeholder="예: 전력"
                  />
                </div>
                <Button label="+ 축 추가" size="sm" variant="primary" onClick={handleAddAxis} />
              </HStack>
            </div>

            <VStack gap={1.5}>
              {competencyAxes.map((ax) => {
                const isEditing = editingAxisId === ax.id;
                return (
                  <Card key={ax.id} padding={2}>
                    {isEditing ? (
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <div style={{flex: 1, minWidth: '160px'}}>
                          <TextInput
                            label="축 이름"
                            isLabelHidden
                            size="sm"
                            value={editingAxisLabel}
                            onChange={setEditingAxisLabel}
                          />
                        </div>
                        <div style={{flex: 2, minWidth: '180px'}}>
                          <TextInput
                            label="설명"
                            isLabelHidden
                            size="sm"
                            value={editingAxisDesc}
                            onChange={setEditingAxisDesc}
                            placeholder="설명"
                          />
                        </div>
                        <Button
                          label="저장"
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            saveCompetencyAxes(
                              updateCompetencyAxis(competencyAxes, ax.id, {
                                label: editingAxisLabel,
                                description: editingAxisDesc,
                              }),
                            );
                            setEditingAxisId(null);
                            showNotice('역량 축 정보를 수정했습니다.', 'success');
                          }}
                        />
                        <Button
                          label="취소"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingAxisId(null)}
                        />
                      </HStack>
                    ) : (
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <VStack gap={0.5}>
                          <Text type="body" weight="bold" size="sm">
                            {ax.label}
                          </Text>
                          {ax.description && (
                            <Text type="supporting" color="secondary" size="sm">
                              {ax.description}
                            </Text>
                          )}
                        </VStack>
                        <HStack gap={1}>
                          <Button
                            label="✏️ 편집"
                            size="sm"
                            onClick={() => {
                              setEditingAxisId(ax.id);
                              setEditingAxisLabel(ax.label);
                              setEditingAxisDesc(ax.description || '');
                            }}
                          />
                          {competencyAxes.length > 1 && (
                            <Button
                              label="삭제"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                saveCompetencyAxes(deleteCompetencyAxis(competencyAxes, ax.id));
                                showNotice('역량 축을 삭제했습니다. 기존 항목은 미분류로 안전 보관됩니다.', 'info');
                              }}
                            />
                          )}
                        </HStack>
                      </HStack>
                    )}
                  </Card>
                );
              })}
            </VStack>
          </VStack>
        </Card>
      )}

      {/* 4-Stage Pipeline Card per Competency Axis */}
      <VStack gap={3}>
        {report.axes.map((summary) => {
          const {axis, stages, completenessScore, gaps} = summary;
          return (
            <Card key={axis.id} padding={4} elevation="low">
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
                  <VStack gap={0.5}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <span
                        className="os-axis-dot"
                        style={{backgroundColor: axis.color || '#5B3FD9'}}
                        aria-hidden="true"
                      />
                      <Heading level={3}>{axis.label}</Heading>
                      <Badge
                        label={`완성도 ${completenessScore}%`}
                        variant={
                          completenessScore >= 75
                            ? 'success'
                            : completenessScore >= 40
                              ? 'purple'
                              : 'neutral'
                        }
                      />
                      <Badge label={`경험 ${summary.totalArchiveCount} · STAR ${summary.totalStarCount}`} variant="neutral" />
                    </HStack>
                    {axis.description && (
                      <Text type="supporting" color="secondary" size="sm">
                        {axis.description}
                      </Text>
                    )}
                  </VStack>

                  <HStack gap={1.5} wrap="wrap" className="os-no-print">
                    <Button
                      label="+ 이 축에 기록 추가"
                      size="sm"
                      variant="primary"
                      onClick={() => onPrefillArchive(axis.id, summary.stages[0].count === 0 ? 0 : summary.stages[1].count === 0 ? 1 : summary.stages[2].count === 0 ? 2 : 3)}
                    />
                    <Button
                      label="📢 관련 공고 ↗"
                      size="sm"
                      onClick={() =>
                        publishIntent({
                          tab: 'activity',
                          searchQuery: axis.recommendedActivityQuery || '',
                          activityEligibility: 'open_2nd',
                        })
                      }
                    />
                  </HStack>
                </HStack>

                <ProgressBar
                  label={`${axis.label} 기승전결 완성도`}
                  value={completenessScore}
                  max={100}
                  variant={completenessScore >= 75 ? 'success' : 'accent'}
                />

                {/* 0 -> 1 -> 2 -> 3 Horizontal Pipeline */}
                <div className="os-techtree-grid">
                  {BUILDUP_STAGE_META.map((stMeta) => {
                    const bucket = stages[stMeta.stage];
                    const isTier1 = stMeta.stage === 3;
                    return (
                      <div
                        key={stMeta.stage}
                        className={`os-techtree-stage${isTier1 ? ' is-tier1' : ''}${bucket.count > 0 ? ' has-items' : ''}`}
                      >
                        <HStack hAlign="between" vAlign="center" gap={1}>
                          <Text type="label" weight="bold" size="sm">
                            {stMeta.code} {stMeta.shortLabel}
                          </Text>
                          <Badge
                            label={String(bucket.count)}
                            variant={
                              bucket.count === 0
                                ? 'neutral'
                                : isTier1
                                  ? 'success'
                                  : 'purple'
                            }
                          />
                        </HStack>
                        <Text type="supporting" color="secondary" size="sm">
                          {stMeta.description}
                        </Text>

                        {bucket.count === 0 ? (
                          <div className="os-techtree-empty">
                            <Text type="supporting" color="secondary" size="sm">
                              예: {stMeta.examples}
                            </Text>
                            <Button
                              label="+ 추가"
                              size="sm"
                              variant="ghost"
                              onClick={() => onPrefillArchive(axis.id, stMeta.stage)}
                            />
                          </div>
                        ) : (
                          <VStack gap={1.5}>
                            {bucket.archives.map((arc) => (
                              <div key={String(arc.id)} className="os-techtree-item">
                                <Text type="body" weight="bold" size="sm">
                                  {arc.title}
                                </Text>
                                <Text type="supporting" color="secondary" size="sm">
                                  {arc.date} · {arc.category}
                                </Text>
                                <HStack gap={1} wrap="wrap" className="os-no-print">
                                  {stMeta.stage > 0 && (
                                    <Button
                                      label="←"
                                      size="sm"
                                      variant="ghost"
                                      tooltip="이전 단계로 이동"
                                      onClick={() => handleStepArchiveStage(arc, -1)}
                                    />
                                  )}
                                  {stMeta.stage < 3 && (
                                    <Button
                                      label="→ 승급"
                                      size="sm"
                                      variant="ghost"
                                      tooltip="다음 빌드업 단계로 승급"
                                      onClick={() => handleStepArchiveStage(arc, 1)}
                                    />
                                  )}
                                  <Button
                                    label="✍️ STAR"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setStarSelectedArchiveId(String(arc.id));
                                      publishIntent({tab: 'ai', subTab: 'star'});
                                    }}
                                  />
                                  <Button
                                    label="✕"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => deleteArchiveItem(arc.id)}
                                  />
                                </HStack>
                              </div>
                            ))}

                            {bucket.stars.map((st) => (
                              <div key={st.id} className="os-techtree-item is-star">
                                <HStack gap={1} vAlign="center" wrap="wrap">
                                  <Badge label="✍️ STAR" variant="purple" />
                                  <Text type="supporting" color="secondary" size="sm">
                                    {st.company}
                                  </Text>
                                </HStack>
                                <Text type="body" weight="bold" size="sm">
                                  {st.headline}
                                </Text>
                                <Button
                                  label="Tab 5에서 열기 ↗"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    publishIntent({
                                      tab: 'ai',
                                      subTab: 'star',
                                      entityType: 'star',
                                      entityId: st.id,
                                      openModal: 'starEdit',
                                      highlight: true,
                                    })
                                  }
                                />
                              </div>
                            ))}
                          </VStack>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Automatic Gap Diagnosis with 1-click Remediation */}
                {gaps.length > 0 && (
                  <VStack gap={1.5}>
                    {gaps.map((gap) => (
                      <Banner
                        key={gap.code}
                        status={
                          gap.severity === 'high'
                            ? 'warning'
                            : gap.severity === 'medium'
                              ? 'info'
                              : 'info'
                        }
                        title={gap.message}
                      >
                        <HStack gap={1.5} wrap="wrap" className="os-no-print">
                          <Button
                            label={gap.actionLabel}
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              if (gap.actionType === 'activity') {
                                publishIntent({
                                  tab: 'activity',
                                  searchQuery: gap.activityQuery ?? '',
                                  activityEligibility: gap.activityEligibility || 'open_2nd',
                                });
                              } else if (gap.actionType === 'star') {
                                publishIntent({tab: 'ai', subTab: 'star'});
                              } else {
                                onPrefillArchive(axis.id, gap.suggestedStage ?? 3);
                              }
                            }}
                          />
                        </HStack>
                      </Banner>
                    ))}
                  </VStack>
                )}
              </VStack>
            </Card>
          );
        })}
      </VStack>

      {/* Unassigned Items (100% Legacy Backwards Compatibility) */}
      {unassignedTotal > 0 && (
        <Card padding={4} variant="muted">
          <Collapsible
            defaultIsOpen
            trigger={
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Text type="label" weight="bold" size="base">
                  📥 미분류 경험 · STAR ({unassignedTotal}건) — 1클릭 축·단계 배정
                </Text>
                <Badge label="기존 데이터 자동 호환" variant="info" />
              </HStack>
            }
          >
            <VStack gap={2} paddingBlockStart={3}>
              {report.unassignedArchives.map((item) => {
                const key = `arc:${item.id}`;
                const draftVal = getDraftForItem(key, `${item.title} ${item.detail}`, item.category);
                return (
                  <Card key={key} padding={3}>
                    <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                      <VStack gap={0.5} style={{flex: '1 1 220px', minWidth: 0}}>
                        <HStack gap={1.5} wrap="wrap">
                          <Badge label={item.category} variant="purple" />
                          <Badge label={item.date} variant="neutral" />
                        </HStack>
                        <Text type="body" weight="bold" size="sm">
                          {item.title}
                        </Text>
                      </VStack>
                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                        <Selector
                          label="역량 축"
                          isLabelHidden
                          size="sm"
                          width={180}
                          value={draftVal.axisId}
                          onChange={(v) =>
                            v &&
                            setAssignDrafts((p) => ({
                              ...p,
                              [key]: {...draftVal, axisId: v},
                            }))
                          }
                          options={competencyAxes.map((ax) => ({
                            value: ax.id,
                            label: ax.label,
                          }))}
                        />
                        <Selector
                          label="빌드업 단계"
                          isLabelHidden
                          size="sm"
                          width={130}
                          value={String(draftVal.stage)}
                          onChange={(v) =>
                            v !== null &&
                            setAssignDrafts((p) => ({
                              ...p,
                              [key]: {...draftVal, stage: Number(v) as BuildupStage},
                            }))
                          }
                          options={BUILDUP_STAGE_META.map((st) => ({
                            value: String(st.stage),
                            label: st.label,
                          }))}
                        />
                        <Button
                          label="배정"
                          size="sm"
                          variant="primary"
                          onClick={() => handleAssignArchive(item)}
                        />
                      </HStack>
                    </HStack>
                  </Card>
                );
              })}

              {report.unassignedStars.map((st) => {
                const key = `star:${st.id}`;
                const draftVal = getDraftForItem(key, `${st.company} ${st.headline} ${st.essay}`, '', 3);
                return (
                  <Card key={key} padding={3}>
                    <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                      <VStack gap={0.5} style={{flex: '1 1 220px', minWidth: 0}}>
                        <HStack gap={1.5} wrap="wrap">
                          <Badge label="✍️ STAR" variant="purple" />
                          <Badge label={st.company} variant="success" />
                        </HStack>
                        <Text type="body" weight="bold" size="sm">
                          {st.headline}
                        </Text>
                      </VStack>
                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                        <Selector
                          label="역량 축"
                          isLabelHidden
                          size="sm"
                          width={180}
                          value={draftVal.axisId}
                          onChange={(v) =>
                            v &&
                            setAssignDrafts((p) => ({
                              ...p,
                              [key]: {...draftVal, axisId: v},
                            }))
                          }
                          options={competencyAxes.map((ax) => ({
                            value: ax.id,
                            label: ax.label,
                          }))}
                        />
                        <Selector
                          label="빌드업 단계"
                          isLabelHidden
                          size="sm"
                          width={130}
                          value={String(draftVal.stage)}
                          onChange={(v) =>
                            v !== null &&
                            setAssignDrafts((p) => ({
                              ...p,
                              [key]: {...draftVal, stage: Number(v) as BuildupStage},
                            }))
                          }
                          options={BUILDUP_STAGE_META.map((stMeta) => ({
                            value: String(stMeta.stage),
                            label: stMeta.label,
                          }))}
                        />
                        <Button
                          label="배정"
                          size="sm"
                          variant="primary"
                          onClick={() => handleAssignStar(st)}
                        />
                      </HStack>
                    </HStack>
                  </Card>
                );
              })}
            </VStack>
          </Collapsible>
        </Card>
      )}
    </VStack>
  );
}
