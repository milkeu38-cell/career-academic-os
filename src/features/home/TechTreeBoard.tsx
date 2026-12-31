import {useMemo, useState} from 'react';
import {Icon} from '../../components/ui/Icon';
import {StatusDot, type StatusDotTone} from '../../components/ui/Primitives';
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
  const [assignDrafts, setAssignDrafts] = useState<
    Record<string, {axisId: string; stage: BuildupStage}>
  >({});

  const report = useMemo(
    () => buildTechTreeReport(competencyAxes, archive, starVault),
    [competencyAxes, archive, starVault],
  );

  const getDraftForItem = (
    key: string,
    text: string,
    category: string,
    defaultStage?: BuildupStage,
  ) => {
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
    <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
      {/* Summary Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          padding: '10px 14px',
          borderBottom: '1px solid var(--os-border-hairline)',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap'}}>
          <span className="os-meta-line-wrap os-num">
            평균 완성도 <strong style={{color: 'var(--os-ink-primary)'}}>{report.overallCompleteness}%</strong>
            {' · '}3단계 결과 <strong style={{color: 'var(--os-ink-primary)'}}>{report.totalStage3Count}건</strong>
            {' · '}결핍 경고 <strong style={{color: report.totalGapCount > 0 ? 'var(--os-warning)' : 'var(--os-success)'}}>{report.totalGapCount}건</strong>
            {unassignedTotal > 0 ? ` · 미분류 ${unassignedTotal}건` : ''}
          </span>
        </div>
        <button
          type="button"
          className="os-btn is-xs"
          onClick={() => setManageAxesOpen((v) => !v)}
        >
          <Icon name="sliders" size={12} />
          <span>{manageAxesOpen ? '축 관리 닫기' : '역량 축 관리'}</span>
        </button>
      </div>

      {/* Custom Competency Axis CRUD */}
      {manageAxesOpen && (
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid var(--os-border-hairline)',
            background: 'var(--os-bg-elevated)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
            <span style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
              커스텀 역량 축 관리
            </span>
            <button
              type="button"
              className="os-btn is-xs is-ghost"
              onClick={() => {
                saveCompetencyAxes(DEFAULT_COMPETENCY_AXES);
                showNotice('기본 4대 역량 축으로 복원했습니다.', 'info');
              }}
            >
              <Icon name="rotateCcw" size={12} />
              <span>기본 4축 복원</span>
            </button>
          </div>

          <div className="os-grid-3">
            <input
              type="text"
              className="os-input"
              value={newAxisLabel}
              onChange={(e) => setNewAxisLabel(e.target.value)}
              placeholder="새 축 이름 (예: 전력반도체)"
              aria-label="새 역량 축 이름"
            />
            <input
              type="text"
              className="os-input"
              value={newAxisDesc}
              onChange={(e) => setNewAxisDesc(e.target.value)}
              placeholder="설명 (선택)"
              aria-label="역량 축 설명"
            />
            <div style={{display: 'flex', gap: '6px'}}>
              <input
                type="text"
                className="os-input"
                style={{flex: 1, minWidth: 0}}
                value={newAxisQuery}
                onChange={(e) => setNewAxisQuery(e.target.value)}
                placeholder="추천 공고 검색어"
                aria-label="추천 공고 검색어"
              />
              <button type="button" className="os-btn is-primary" onClick={handleAddAxis}>
                <Icon name="plus" size={13} />
                <span>추가</span>
              </button>
            </div>
          </div>

          <div className="os-list-rows" style={{border: '1px solid var(--os-border-hairline)', borderRadius: 'var(--os-r-md)'}}>
            {competencyAxes.map((ax) => {
              const isEditing = editingAxisId === ax.id;
              return (
                <div key={ax.id} className="os-list-row" style={{padding: '8px 10px'}}>
                  {isEditing ? (
                    <div style={{display: 'flex', gap: '6px', width: '100%', flexWrap: 'wrap', alignItems: 'center'}}>
                      <input
                        type="text"
                        className="os-input"
                        style={{flex: '1 1 140px'}}
                        value={editingAxisLabel}
                        onChange={(e) => setEditingAxisLabel(e.target.value)}
                        aria-label="축 이름 수정"
                      />
                      <input
                        type="text"
                        className="os-input"
                        style={{flex: '2 1 180px'}}
                        value={editingAxisDesc}
                        onChange={(e) => setEditingAxisDesc(e.target.value)}
                        placeholder="설명"
                        aria-label="축 설명 수정"
                      />
                      <button
                        type="button"
                        className="os-btn is-xs is-primary"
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
                      >
                        저장
                      </button>
                      <button
                        type="button"
                        className="os-btn is-xs is-ghost"
                        onClick={() => setEditingAxisId(null)}
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <>
                      <div style={{minWidth: 0}}>
                        <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                          {ax.label}
                        </div>
                        {ax.description && <div className="os-meta-line">{ax.description}</div>}
                      </div>
                      <div style={{display: 'flex', gap: '4px', flexShrink: 0}}>
                        <button
                          type="button"
                          className="os-btn is-xs is-ghost"
                          onClick={() => {
                            setEditingAxisId(ax.id);
                            setEditingAxisLabel(ax.label);
                            setEditingAxisDesc(ax.description || '');
                          }}
                        >
                          <Icon name="edit" size={12} />
                          <span>편집</span>
                        </button>
                        {competencyAxes.length > 1 && (
                          <button
                            type="button"
                            className="os-btn is-xs is-ghost"
                            onClick={() => {
                              saveCompetencyAxes(deleteCompetencyAxis(competencyAxes, ax.id));
                              showNotice('역량 축을 삭제했습니다. 기존 항목은 미분류로 안전 보관됩니다.', 'info');
                            }}
                          >
                            <Icon name="trash" size={12} />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Horizontal Pipeline Matrix per Competency Axis */}
      {report.axes.map((summary) => {
        const {axis, stages, completenessScore, gaps} = summary;
        const pctTone: StatusDotTone =
          completenessScore >= 75 ? 'success' : completenessScore >= 40 ? 'accent' : 'neutral';

        return (
          <div
            key={axis.id}
            style={{
              border: '1px solid var(--os-border-hairline)',
              borderRadius: 'var(--os-r-md)',
              overflow: 'hidden',
              marginInline: '14px',
            }}
          >
            {/* Axis Row Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                padding: '10px 14px',
                background: 'var(--os-bg-elevated)',
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flexWrap: 'wrap'}}>
                <StatusDot tone={pctTone} size={7} />
                <span style={{fontSize: '0.86rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                  {axis.label}
                </span>
                <span className="os-meta-line-wrap os-num">
                  완성도 {completenessScore}% · 경험 {summary.totalArchiveCount} · STAR {summary.totalStarCount}
                </span>
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: '6px'}} className="os-no-print">
                <button
                  type="button"
                  className="os-btn is-xs"
                  onClick={() =>
                    onPrefillArchive(
                      axis.id,
                      summary.stages[0].count === 0
                        ? 0
                        : summary.stages[1].count === 0
                          ? 1
                          : summary.stages[2].count === 0
                            ? 2
                            : 3,
                    )
                  }
                >
                  <Icon name="plus" size={12} />
                  <span>기록 추가</span>
                </button>
                <button
                  type="button"
                  className="os-btn is-xs is-ghost"
                  onClick={() =>
                    publishIntent({
                      tab: 'activity',
                      searchQuery: axis.recommendedActivityQuery || '',
                      activityEligibility: 'open_2nd',
                    })
                  }
                >
                  <span>관련 공고</span>
                  <Icon name="arrowUpRight" size={12} />
                </button>
              </div>
            </div>

            {/* Thin 3px progress track */}
            <div style={{height: '3px', background: 'var(--os-bg-active)', width: '100%'}}>
              <div
                style={{
                  height: '100%',
                  width: `${completenessScore}%`,
                  background: completenessScore >= 75 ? 'var(--os-success)' : 'var(--os-accent)',
                  transition: 'width 220ms var(--os-ease-snap)',
                }}
              />
            </div>

            {/* 4-Stage Horizontal Matrix (0 계기 -> 1 기초 -> 2 확장 -> 3 결과) */}
            <div className="os-tt-matrix">
              {BUILDUP_STAGE_META.map((stMeta) => {
                const bucket = stages[stMeta.stage];
                const isTier1 = stMeta.stage === 3;
                return (
                  <div key={stMeta.stage} className={`os-tt-col${isTier1 ? ' is-tier1' : ''}`}>
                    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px'}}>
                      <span style={{fontSize: '0.75rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                        <span className="os-mono-tag" style={{marginRight: '5px'}}>
                          S{stMeta.stage}
                        </span>
                        {stMeta.shortLabel.replace(/^\d+\.\s*/, '')}
                      </span>
                      <span className="os-meta-line os-num">{bucket.count}</span>
                    </div>

                    {bucket.count === 0 ? (
                      <div style={{display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px'}}>
                        <span className="os-meta-line-wrap" style={{fontSize: '0.72rem'}}>
                          {stMeta.examples}
                        </span>
                        <button
                          type="button"
                          className="os-btn is-xs is-ghost"
                          style={{alignSelf: 'flex-start', paddingLeft: '2px'}}
                          onClick={() => onPrefillArchive(axis.id, stMeta.stage)}
                        >
                          <Icon name="plus" size={11} />
                          <span>추가</span>
                        </button>
                      </div>
                    ) : (
                      <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
                        {bucket.archives.map((arc) => (
                          <div
                            key={String(arc.id)}
                            style={{
                              padding: '7px 8px',
                              borderRadius: 'var(--os-r-sm)',
                              border: '1px solid var(--os-border-hairline)',
                              background: 'var(--os-bg-elevated)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '3px',
                            }}
                          >
                            <span style={{fontSize: '0.78rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                              {arc.title}
                            </span>
                            <span className="os-meta-line">
                              {arc.date} · {arc.category}
                            </span>
                            <div style={{display: 'flex', gap: '3px', flexWrap: 'wrap', marginTop: '2px'}} className="os-no-print">
                              {stMeta.stage > 0 && (
                                <button
                                  type="button"
                                  className="os-btn is-xs is-ghost is-icon"
                                  title="이전 단계로 이동"
                                  aria-label="이전 단계로 이동"
                                  onClick={() => handleStepArchiveStage(arc, -1)}
                                >
                                  <Icon name="arrowLeft" size={11} />
                                </button>
                              )}
                              {stMeta.stage < 3 && (
                                <button
                                  type="button"
                                  className="os-btn is-xs is-ghost"
                                  title="다음 단계로 승급"
                                  onClick={() => handleStepArchiveStage(arc, 1)}
                                >
                                  <span>승급</span>
                                  <Icon name="arrowRight" size={11} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="os-btn is-xs is-ghost"
                                onClick={() => {
                                  setStarSelectedArchiveId(String(arc.id));
                                  publishIntent({tab: 'ai', subTab: 'star'});
                                }}
                              >
                                STAR
                              </button>
                              <button
                                type="button"
                                className="os-btn is-xs is-ghost is-icon"
                                aria-label="항목 삭제"
                                onClick={() => deleteArchiveItem(arc.id)}
                              >
                                <Icon name="x" size={11} />
                              </button>
                            </div>
                          </div>
                        ))}

                        {bucket.stars.map((st) => (
                          <div
                            key={st.id}
                            style={{
                              padding: '7px 8px',
                              borderRadius: 'var(--os-r-sm)',
                              border: '1px solid var(--os-accent-border)',
                              borderLeft: '2px solid var(--os-accent)',
                              background: 'var(--os-accent-tint)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '3px',
                            }}
                          >
                            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px'}}>
                              <span className="os-mono-tag">STAR</span>
                              <span className="os-meta-line">{st.company}</span>
                            </div>
                            <span style={{fontSize: '0.78rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                              {st.headline}
                            </span>
                            <button
                              type="button"
                              className="os-btn is-xs is-ghost"
                              style={{alignSelf: 'flex-start', paddingLeft: '2px'}}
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
                            >
                              <span>편집 열기</span>
                              <Icon name="arrowUpRight" size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Restrained 1-Line Gap Warnings */}
            {gaps.map((gap) => (
              <div key={gap.code} className="os-tt-gap-row">
                <div className="os-tt-gap-lead">
                  <StatusDot
                    tone={gap.severity === 'high' ? 'warning' : 'info'}
                    size={6}
                  />
                  <span>{gap.message}</span>
                </div>
                <button
                  type="button"
                  className="os-ext-link os-no-print"
                  style={{border: 'none', background: 'transparent', cursor: 'pointer', flexShrink: 0}}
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
                >
                  <span>{gap.actionLabel}</span>
                  <Icon name="arrowRight" size={12} />
                </button>
              </div>
            ))}
          </div>
        );
      })}

      {/* Unassigned Legacy Items (1-Click Assignment) */}
      {unassignedTotal > 0 && (
        <div
          style={{
            marginInline: '14px',
            marginBottom: '14px',
            border: '1px solid var(--os-border-hairline)',
            borderRadius: 'var(--os-r-md)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '9px 14px',
              background: 'var(--os-bg-elevated)',
              borderBottom: '1px solid var(--os-border-hairline)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
              미분류 경험 · STAR (<span className="os-num">{unassignedTotal}</span>건)
            </span>
            <span className="os-meta-line">1클릭 축·단계 배정</span>
          </div>

          <div className="os-list-rows">
            {report.unassignedArchives.map((item) => {
              const key = `arc:${item.id}`;
              const draftVal = getDraftForItem(key, `${item.title} ${item.detail}`, item.category);
              return (
                <div key={key} className="os-list-row" style={{flexWrap: 'wrap', gap: '8px'}}>
                  <div style={{minWidth: 0, flex: '1 1 200px'}}>
                    <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                      {item.title}
                    </div>
                    <div className="os-meta-line">
                      {item.category} · {item.date}
                    </div>
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
                    <select
                      className="os-select-xs"
                      aria-label="역량 축 선택"
                      value={draftVal.axisId}
                      onChange={(e) =>
                        setAssignDrafts((p) => ({
                          ...p,
                          [key]: {...draftVal, axisId: e.target.value},
                        }))
                      }
                    >
                      {competencyAxes.map((ax) => (
                        <option key={ax.id} value={ax.id}>
                          {ax.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="os-select-xs"
                      aria-label="빌드업 단계 선택"
                      value={String(draftVal.stage)}
                      onChange={(e) =>
                        setAssignDrafts((p) => ({
                          ...p,
                          [key]: {...draftVal, stage: Number(e.target.value) as BuildupStage},
                        }))
                      }
                    >
                      {BUILDUP_STAGE_META.map((st) => (
                        <option key={st.stage} value={String(st.stage)}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="os-btn is-xs is-primary"
                      onClick={() => handleAssignArchive(item)}
                    >
                      배정
                    </button>
                  </div>
                </div>
              );
            })}

            {report.unassignedStars.map((st) => {
              const key = `star:${st.id}`;
              const draftVal = getDraftForItem(key, `${st.company} ${st.headline} ${st.essay}`, '', 3);
              return (
                <div key={key} className="os-list-row" style={{flexWrap: 'wrap', gap: '8px'}}>
                  <div style={{minWidth: 0, flex: '1 1 200px'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                      <span className="os-mono-tag">STAR</span>
                      <span style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                        {st.headline}
                      </span>
                    </div>
                    <div className="os-meta-line">{st.company}</div>
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
                    <select
                      className="os-select-xs"
                      aria-label="STAR 역량 축 선택"
                      value={draftVal.axisId}
                      onChange={(e) =>
                        setAssignDrafts((p) => ({
                          ...p,
                          [key]: {...draftVal, axisId: e.target.value},
                        }))
                      }
                    >
                      {competencyAxes.map((ax) => (
                        <option key={ax.id} value={ax.id}>
                          {ax.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="os-select-xs"
                      aria-label="STAR 단계 선택"
                      value={String(draftVal.stage)}
                      onChange={(e) =>
                        setAssignDrafts((p) => ({
                          ...p,
                          [key]: {...draftVal, stage: Number(e.target.value) as BuildupStage},
                        }))
                      }
                    >
                      {BUILDUP_STAGE_META.map((stMeta) => (
                        <option key={stMeta.stage} value={String(stMeta.stage)}>
                          {stMeta.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="os-btn is-xs is-primary"
                      onClick={() => handleAssignStar(st)}
                    >
                      배정
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
