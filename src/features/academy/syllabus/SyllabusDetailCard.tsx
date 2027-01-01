import {useEffect, useMemo, useState} from 'react';
import {Icon} from '../../../components/ui/Icon';
import {StatusDot} from '../../../components/ui/Primitives';
import {analyzeReviewsViaApi} from '../../../core/syllabusApi';
import {
  SYLLABUS_PRIORITY_OPTIONS,
  formatEvaluationSummary,
  getChecklistProgress,
  getEvaluationSegments,
  parseReviewSynthesisJson,
} from '../../../core/syllabusEngine';
import {buildReviewIntegrationPrompt} from '../../../core/syllabusPrompts';
import {copyToClipboard} from '../../../core/utils';
import {
  useAcademicActions,
  usePortfolioState,
  useUiActions,
  useUnifiedProfileBlock,
} from '../../../state/CareerOsContext';
import type {SyllabusAnalysisEntry, SyllabusPriority} from '../../../types/domain';

interface SyllabusDetailCardProps {
  entries: SyllabusAnalysisEntry[];
  selectedEntry: SyllabusAnalysisEntry;
  onSelectEntry: (entryId: string) => void;
  onEdit: (entry: SyllabusAnalysisEntry) => void;
  onDelete: (entryId: string) => void;
  onOpenLab: (labId: string) => void;
}

export function SyllabusDetailCard({
  entries,
  selectedEntry,
  onSelectEntry,
  onEdit,
  onDelete,
  onOpenLab,
}: SyllabusDetailCardProps) {
  const {apiKey, geminiModel} = usePortfolioState();
  const {updateSyllabusEntry} = useAcademicActions();
  const {publishIntent, showNotice} = useUiActions();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  const [newChecklistText, setNewChecklistText] = useState('');
  const [newChecklistWeek, setNewChecklistWeek] = useState('');
  const [memoDraft, setMemoDraft] = useState(selectedEntry.userMeta.personalMemo);
  const [reviewDraft, setReviewDraft] = useState(selectedEntry.reviewLayer.rawReviewsText);
  const [proReviewJson, setProReviewJson] = useState('');
  const [showProReviewBox, setShowProReviewBox] = useState(false);
  const [isAnalyzingReview, setIsAnalyzingReview] = useState(false);

  useEffect(() => {
    setMemoDraft(selectedEntry.userMeta.personalMemo);
    setReviewDraft(selectedEntry.reviewLayer.rawReviewsText);
    setProReviewJson('');
    setShowProReviewBox(false);
    setNewChecklistText('');
    setNewChecklistWeek('');
  }, [selectedEntry.id]);

  const evalSegments = useMemo(
    () => getEvaluationSegments(selectedEntry.facts.evaluation),
    [selectedEntry.facts.evaluation],
  );
  const totalEvalPct = evalSegments.reduce((acc, s) => acc + s.pct, 0);
  const checklistProg = getChecklistProgress(selectedEntry.aiInsights.preStudyChecklist);

  const commitMemoIfChanged = () => {
    if (memoDraft === selectedEntry.userMeta.personalMemo) return;
    updateSyllabusEntry(selectedEntry.id, (prev) => ({
      ...prev,
      userMeta: {...prev.userMeta, personalMemo: memoDraft},
    }));
  };

  const commitReviewDraftIfChanged = () => {
    if (reviewDraft === selectedEntry.reviewLayer.rawReviewsText) return;
    updateSyllabusEntry(selectedEntry.id, (prev) => ({
      ...prev,
      reviewLayer: {...prev.reviewLayer, rawReviewsText: reviewDraft},
    }));
  };

  const handleAddChecklistItem = () => {
    const clean = newChecklistText.trim();
    if (!clean) return;
    updateSyllabusEntry(selectedEntry.id, (prev) => ({
      ...prev,
      aiInsights: {
        ...prev.aiInsights,
        preStudyChecklist: [
          ...prev.aiInsights.preStudyChecklist,
          {
            id: `usr-${Date.now().toString(36)}`,
            text: clean,
            weekRef: newChecklistWeek.trim() || undefined,
            done: false,
          },
        ],
      },
    }));
    setNewChecklistText('');
    setNewChecklistWeek('');
  };

  const handleToggleChecklistItem = (itemId: string, checked: boolean) => {
    updateSyllabusEntry(selectedEntry.id, (prev) => ({
      ...prev,
      aiInsights: {
        ...prev.aiInsights,
        preStudyChecklist: prev.aiInsights.preStudyChecklist.map((c) =>
          c.id === itemId ? {...c, done: checked} : c,
        ),
      },
    }));
  };

  const handleDeleteChecklistItem = (itemId: string) => {
    updateSyllabusEntry(selectedEntry.id, (prev) => ({
      ...prev,
      aiInsights: {
        ...prev.aiInsights,
        preStudyChecklist: prev.aiInsights.preStudyChecklist.filter((c) => c.id !== itemId),
      },
    }));
  };

  const handleAnalyzeReviewViaApi = async () => {
    const text = reviewDraft.trim();
    if (!text) {
      showNotice('분석할 에브리타임/선배 후기를 먼저 붙여넣어 주세요.', 'warning');
      return;
    }
    if (!apiKey.trim()) {
      showNotice('Gemini API 키가 없습니다. Pro 통합 프롬프트 복사를 이용해 주세요.', 'warning');
      setShowProReviewBox(true);
      return;
    }
    setIsAnalyzingReview(true);
    try {
      const {synthesis} = await analyzeReviewsViaApi({
        entry: selectedEntry,
        rawReviewsText: text,
        apiKey,
        model: geminiModel,
        profileBlock: buildUnifiedProfileBlock(),
      });
      updateSyllabusEntry(selectedEntry.id, (prev) => ({
        ...prev,
        reviewLayer: {
          rawReviewsText: text,
          lastAnalyzedAt: new Date().toISOString(),
          synthesis,
        },
      }));
      showNotice('후기 교차 분석을 완료했습니다. (소수/과거 의견 분리됨)', 'success');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '후기 분석 오류', 'error');
    } finally {
      setIsAnalyzingReview(false);
    }
  };

  const handleCopyProReviewPrompt = async () => {
    const text = reviewDraft.trim();
    if (!text) {
      showNotice('후기 원문을 먼저 입력하면 통합 프롬프트에 자동 포함됩니다.', 'warning');
      return;
    }
    commitReviewDraftIfChanged();
    const prompt = buildReviewIntegrationPrompt({
      entry: selectedEntry,
      rawReviewsText: text,
      profileBlock: buildUnifiedProfileBlock(),
    });
    const ok = await copyToClipboard(prompt);
    setShowProReviewBox(true);
    showNotice(
      ok
        ? 'Gemini Pro용 통합 정밀 분석 프롬프트를 복사했습니다.'
        : '클립보드 복사에 실패했습니다.',
      ok ? 'success' : 'error',
    );
  };

  const handleApplyProReviewJson = () => {
    try {
      const synthesis = parseReviewSynthesisJson(proReviewJson);
      updateSyllabusEntry(selectedEntry.id, (prev) => ({
        ...prev,
        reviewLayer: {
          rawReviewsText: reviewDraft.trim() || prev.reviewLayer.rawReviewsText,
          lastAnalyzedAt: new Date().toISOString(),
          synthesis,
        },
      }));
      setProReviewJson('');
      setShowProReviewBox(false);
      showNotice('Gemini Pro 후기 교차 분석 결과를 반영했습니다.', 'success');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '후기 JSON 해석 오류', 'error');
    }
  };

  const syn = selectedEntry.reviewLayer.synthesis;
  const sourceBadge =
    selectedEntry.analysisSource === 'external-pro'
      ? 'Gemini Pro'
      : selectedEntry.analysisSource === 'gemini-api'
        ? '내장 API'
        : '수동 등록';

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
      {/* Professor selector strip */}
      {entries.length > 1 && (
        <div className="os-filter-strip">
          {entries.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`os-filter-pill os-num${e.id === selectedEntry.id ? ' is-active' : ''}`}
              onClick={() => onSelectEntry(e.id)}
            >
              {e.professorName}
              {e.userMeta.priority === '1순위' ? ' (1순위)' : ''} · {e.profileFit.fitScore}
            </button>
          ))}
        </div>
      )}

      {/* Professor Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--os-border-hairline)',
        }}
      >
        <div style={{minWidth: 0}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
            <strong style={{fontSize: '0.96rem', color: 'var(--os-ink-primary)'}}>
              {selectedEntry.professorName} 교수님
            </strong>
            <span className="os-mono-tag os-num">FIT {selectedEntry.profileFit.fitScore}</span>
            <span className="os-meta-line os-num">
              {selectedEntry.section && selectedEntry.section !== '미기재' ? `분반 ${selectedEntry.section} · ` : ''}
              {selectedEntry.sourceSemester}
              {selectedEntry.isReferenceOnly ? ' (참고본)' : ''} -&gt; {selectedEntry.targetSemester} · {sourceBadge}
            </span>
          </div>
          {selectedEntry.sourceFileName && (
            <div className="os-meta-line">원본: {selectedEntry.sourceFileName}</div>
          )}
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}} className="os-no-print">
          {selectedEntry.matchedCourseId && (
            <button
              type="button"
              className="os-btn is-xs"
              onClick={() =>
                publishIntent({
                  tab: 'academy',
                  subTab: 'simulator',
                  entityType: 'course',
                  entityId: selectedEntry.matchedCourseId as string,
                  highlight: true,
                })
              }
            >
              <Icon name="calendar" size={12} />
              <span>시간표</span>
            </button>
          )}
          {selectedEntry.matchedLabId && (
            <button
              type="button"
              className="os-btn is-xs"
              onClick={() => onOpenLab(selectedEntry.matchedLabId as string)}
            >
              <Icon name="microscope" size={12} />
              <span>연구실</span>
            </button>
          )}
          <select
            className="os-select-xs"
            aria-label="선호 픽"
            value={selectedEntry.userMeta.priority}
            onChange={(e) =>
              updateSyllabusEntry(selectedEntry.id, (prev) => ({
                ...prev,
                userMeta: {...prev.userMeta, priority: e.target.value as SyllabusPriority},
              }))
            }
          >
            {SYLLABUS_PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button type="button" className="os-btn is-xs" onClick={() => onEdit(selectedEntry)}>
            <Icon name="edit" size={12} />
            <span>수정</span>
          </button>
          <button
            type="button"
            className="os-btn is-xs is-ghost is-icon"
            aria-label="분석 항목 삭제"
            onClick={() => {
              if (
                window.confirm(
                  `${selectedEntry.courseName} - ${selectedEntry.professorName} 분석 데이터를 삭제할까요?`,
                )
              ) {
                onDelete(selectedEntry.id);
              }
            }}
          >
            <Icon name="trash" size={12} />
          </button>
        </div>
      </div>

      {/* Layer 1: [PDF 팩트] */}
      <div className="os-prov-block" data-kind="fact" style={{gap: '10px'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
          <span className="os-prov-tag" data-kind="fact">[PDF 팩트]</span>
          <span className="os-prov-label">원문 기준 객관 정보</span>
        </div>

        <div className="os-inspector-kv">
          <span className="os-inspector-k">학점 · 언어</span>
          <span className="os-inspector-v os-num">
            {selectedEntry.facts.credits ?? '미기재'}학점 · {selectedEntry.facts.lectureLanguage}
          </span>
          <span className="os-inspector-k">시간 · 강의실</span>
          <span className="os-inspector-v">{selectedEntry.facts.scheduleText || '미기재'}</span>
          <span className="os-inspector-k">명시 툴 · 언어</span>
          <span className="os-inspector-v">
            {selectedEntry.facts.toolsAndLanguages.length > 0
              ? selectedEntry.facts.toolsAndLanguages.join(', ')
              : '명시 없음'}
          </span>
          <span className="os-inspector-k">평가비율</span>
          <span className="os-inspector-v os-num">{formatEvaluationSummary(selectedEntry.facts.evaluation)}</span>
          <span className="os-inspector-k">주교재</span>
          <span className="os-inspector-v">
            {selectedEntry.facts.textbooks.length > 0
              ? selectedEntry.facts.textbooks.join(' / ')
              : '미기재'}
          </span>
          <span className="os-inspector-k">운영 방식</span>
          <span className="os-inspector-v">{selectedEntry.facts.assessmentStyle || '미기재'}</span>
        </div>

        {evalSegments.length > 0 && (
          <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
            <div className="os-eval-bar" style={{height: '6px'}} role="img" aria-label={formatEvaluationSummary(selectedEntry.facts.evaluation)}>
              {evalSegments.map((seg) => (
                <div
                  key={seg.key}
                  className="os-eval-seg"
                  style={{
                    width: `${(seg.pct / Math.max(totalEvalPct, 100)) * 100}%`,
                    backgroundColor: seg.color,
                  }}
                  title={`${seg.label} ${seg.pct}%`}
                />
              ))}
            </div>
            <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
              {evalSegments.map((seg) => (
                <span key={seg.key} className="os-eval-legend-item os-num">
                  <span className="os-eval-dot" style={{backgroundColor: seg.color}} />
                  {seg.label} {seg.pct}%
                </span>
              ))}
            </div>
          </div>
        )}

        {selectedEntry.facts.weeklyRoadmap.length > 0 && (
          <details className="os-quiet-details">
            <summary>
              <Icon name="list" size={12} />
              <span>1~15주 강의 진도 ({selectedEntry.facts.weeklyRoadmap.length}구간)</span>
            </summary>
            <div className="os-table-scroll" style={{marginTop: '8px'}}>
              <table className="os-raw-table">
                <thead>
                  <tr>
                    <th style={{width: '100px'}}>주차</th>
                    <th>핵심 내용</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedEntry.facts.weeklyRoadmap.map((w, i) => (
                    <tr key={i}>
                      <td className="os-num" style={{fontWeight: 600}}>{w.weekRange}</td>
                      <td>{w.topics}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </div>

      {/* Layer 2: [AI 추론] 3-Axis Fit, Insights & Pre-study Checklist */}
      <div className="os-prov-block" data-kind="ai" style={{gap: '10px'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
          <span className="os-prov-tag" data-kind="ai">[AI 추론]</span>
          <span className="os-prov-label">3축 진단 · 대응 전략</span>
        </div>

        <div className="os-grid-3">
          <div>
            <div style={{fontSize: '0.76rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
              코딩 부담: {selectedEntry.profileFit.codingLoad.level}
            </div>
            <div className="os-meta-line-wrap">{selectedEntry.profileFit.codingLoad.reason || '-'}</div>
          </div>
          <div>
            <div style={{fontSize: '0.76rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
              수학 부담: {selectedEntry.profileFit.mathLoad.level}
            </div>
            <div className="os-meta-line-wrap">{selectedEntry.profileFit.mathLoad.reason || '-'}</div>
          </div>
          <div>
            <div style={{fontSize: '0.76rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
              소통 강점: {selectedEntry.profileFit.communicationFit.level}
            </div>
            <div className="os-meta-line-wrap">{selectedEntry.profileFit.communicationFit.reason || '-'}</div>
          </div>
        </div>

        {(selectedEntry.aiInsights.expectedStyle || selectedEntry.aiInsights.strategySummary) && (
          <div className="os-grid-2" style={{paddingTop: '8px', borderTop: '1px solid var(--os-border-hairline)'}}>
            <div>
              <div style={{fontSize: '12px', fontWeight: 600, color: 'var(--os-ink-muted)'}}>예상 스타일</div>
              <div style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>
                {selectedEntry.aiInsights.expectedStyle || '-'}
              </div>
            </div>
            <div>
              <div style={{fontSize: '12px', fontWeight: 600, color: 'var(--os-ink-muted)'}}>핵심 대응 전략</div>
              <div style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>
                {selectedEntry.aiInsights.strategySummary || '-'}
              </div>
            </div>
          </div>
        )}

        {selectedEntry.aiInsights.focusStudyAreas.length > 0 && (
          <div style={{paddingTop: '8px', borderTop: '1px solid var(--os-border-hairline)', display: 'flex', flexDirection: 'column', gap: '6px'}}>
            <span style={{fontSize: '0.75rem', fontWeight: 600, color: 'var(--os-ink-muted)'}}>중점 공부 파트</span>
            {selectedEntry.aiInsights.focusStudyAreas.map((area, i) => (
              <div key={i} style={{fontSize: '0.79rem', color: 'var(--os-ink-secondary)'}}>
                <span className="os-mono-tag" style={{marginRight: '6px'}}>{area.priority}</span>
                <strong style={{color: 'var(--os-ink-primary)'}}>{area.topic}</strong>
                {area.prepTip ? ` — ${area.prepTip}` : area.reason ? ` — ${area.reason}` : ''}
              </div>
            ))}
          </div>
        )}

        {/* Pre-study Checklist */}
        <div style={{paddingTop: '10px', borderTop: '1px solid var(--os-border-hairline)', display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'}}>
            <span style={{fontSize: '0.78rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
              개강 전 선행학습 체크리스트
            </span>
            <span className="os-meta-line os-num">
              {checklistProg.done}/{checklistProg.total} ({checklistProg.pct}%)
            </span>
          </div>

          {selectedEntry.aiInsights.preStudyChecklist.map((item) => (
            <div key={item.id} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'}}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  color: item.done ? 'var(--os-ink-muted)' : 'var(--os-ink-primary)',
                  textDecoration: item.done ? 'line-through' : 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(e) => handleToggleChecklistItem(item.id, e.target.checked)}
                  style={{accentColor: 'var(--os-accent)'}}
                />
                <span>{item.text}</span>
                {item.weekRef && <span className="os-mono-tag">{item.weekRef}</span>}
              </label>
              <button
                type="button"
                className="os-btn is-xs is-ghost is-icon"
                aria-label="선행학습 항목 삭제"
                onClick={() => handleDeleteChecklistItem(item.id)}
              >
                <Icon name="x" size={11} />
              </button>
            </div>
          ))}

          <div className="os-syllabus-checklist-add os-no-print">
            <input
              type="text"
              className="os-input"
              style={{flex: '3 1 180px', height: '28px', padding: '0 8px'}}
              value={newChecklistText}
              onChange={(e) => setNewChecklistText(e.target.value)}
              placeholder="선행학습 항목 추가..."
              aria-label="선행학습 항목"
            />
            <input
              type="text"
              className="os-input"
              style={{flex: '1 1 80px', height: '28px', padding: '0 8px'}}
              value={newChecklistWeek}
              onChange={(e) => setNewChecklistWeek(e.target.value)}
              placeholder="주차 (선택)"
              aria-label="주차 참고"
            />
            <button type="button" className="os-btn is-xs is-primary" onClick={handleAddChecklistItem}>
              <Icon name="plus" size={11} />
              <span>추가</span>
            </button>
          </div>
        </div>
      </div>

      {/* Layer 3: Personal Notes + [다수 합의] / [소수 의견] Cross-Analysis */}
      <div style={{display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px'}}>
        <div className="os-grid-2">
          <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--os-ink-muted)'}}>
            <span>개인 메모 (자동 저장)</span>
            <textarea
              rows={3}
              className="os-textarea"
              value={memoDraft}
              onChange={(e) => setMemoDraft(e.target.value)}
              onBlur={commitMemoIfChanged}
              placeholder="수강신청 전략, 시간표 충돌, 선배 조언"
            />
          </label>
          <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--os-ink-muted)'}}>
            <span>에브리타임 · 선배 후기 원문 (시기 포함 권장)</span>
            <textarea
              rows={3}
              className="os-textarea"
              value={reviewDraft}
              onChange={(e) => setReviewDraft(e.target.value)}
              onBlur={commitReviewDraftIfChanged}
              placeholder="[2026-1] 과제 매주 있음, 설명 깔끔..."
            />
          </label>
        </div>

        <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}} className="os-no-print">
          <button
            type="button"
            className="os-btn is-xs is-primary"
            disabled={isAnalyzingReview}
            onClick={handleAnalyzeReviewViaApi}
          >
            <Icon name="sparkles" size={12} />
            <span>{isAnalyzingReview ? '분석 중...' : 'API 후기 교차분석'}</span>
          </button>
          <button type="button" className="os-btn is-xs" onClick={handleCopyProReviewPrompt}>
            <Icon name="copy" size={12} />
            <span>Pro 프롬프트 복사</span>
          </button>
          <button
            type="button"
            className="os-btn is-xs is-ghost"
            onClick={() => setShowProReviewBox((v) => !v)}
          >
            <span>{showProReviewBox ? 'JSON 닫기' : 'Pro 후기 JSON 반영'}</span>
          </button>
        </div>

        {showProReviewBox && (
          <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
            <textarea
              rows={3}
              className="os-textarea"
              value={proReviewJson}
              onChange={(e) => setProReviewJson(e.target.value)}
              placeholder='{"sampleCountEstimate":"약 5건","recencySummary":"2025~2026","confidence":"보통",...}'
              aria-label="Pro 후기 JSON 입력"
            />
            <div>
              <button type="button" className="os-btn is-xs is-primary" onClick={handleApplyProReviewJson}>
                <Icon name="check" size={12} />
                <span>후기 분석 결과 반영</span>
              </button>
            </div>
          </div>
        )}

        {syn && (
          <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            <div className="os-prov-block" data-kind="consensus">
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
                  <span className="os-prov-tag" data-kind="consensus">[다수 합의]</span>
                  <span className="os-prov-label">신뢰도 {syn.confidence}</span>
                </div>
                <span className="os-meta-line os-num">
                  표본 {syn.sampleCountEstimate} · 최신성 {syn.recencySummary}
                </span>
              </div>
              {syn.consensusPoints.map((pt, i) => (
                <span key={i} style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>
                  • {pt}
                </span>
              ))}
              {syn.recentChangesNote && (
                <span style={{fontSize: '12.5px', color: 'var(--os-ink-muted)'}}>
                  최근 변화: {syn.recentChangesNote}
                </span>
              )}
              {syn.integratedAdvice && (
                <span style={{fontSize: '13px', color: 'var(--os-ink-body)', paddingTop: '4px'}}>
                  종합 조언: {syn.integratedAdvice}
                </span>
              )}
            </div>

            {syn.minorityOrOutdatedClaims.length > 0 && (
              <div className="os-prov-block" data-kind="minority">
                <details>
                  <summary style={{cursor: 'pointer', listStyle: 'none', display: 'flex', alignItems: 'center', gap: '8px'}}>
                    <span className="os-prov-tag" data-kind="minority">[소수 의견]</span>
                    <span className="os-prov-label">
                      과거 · 편향 후기 격리 ({syn.minorityOrOutdatedClaims.length}건)
                    </span>
                  </summary>
                  <div style={{display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '6px', fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>
                    {syn.minorityOrOutdatedClaims.map((claim, i) => (
                      <span key={i}>• {claim}</span>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
