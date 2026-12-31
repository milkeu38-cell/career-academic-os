import {useEffect, useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Divider} from '@astryxdesign/core/Divider';
import {HStack} from '@astryxdesign/core/HStack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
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

function getLoadVariant(level: string): 'success' | 'warning' | 'error' | 'neutral' {
  if (level === '낮음' || level === '유리') return 'success';
  if (level === '높음') return 'error';
  if (level === '보통') return 'warning';
  return 'neutral';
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
      showNotice('Gemini API 키가 없습니다. [Gemini Pro 통합 프롬프트 복사]를 이용해 주세요.', 'warning');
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
      showNotice('에브리타임/선배 후기를 먼저 입력하면 통합 프롬프트에 자동 포함됩니다.', 'warning');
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
        ? 'Gemini Pro용 통합 정밀 분석 프롬프트를 복사했습니다. 응답 JSON을 아래에 붙여넣으세요.'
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
    <VStack gap={3}>
      {entries.length > 1 && (
        <div className="os-chip-row">
          <Text type="supporting" weight="bold" size="sm">
            교수님 선택:
          </Text>
          {entries.map((e) => (
            <Button
              key={e.id}
              label={`${e.professorName}${e.userMeta.priority === '1순위' ? ' ★' : ''} (${e.profileFit.fitScore}점)`}
              size="sm"
              variant={e.id === selectedEntry.id ? 'primary' : 'secondary'}
              onClick={() => onSelectEntry(e.id)}
            />
          ))}
        </div>
      )}

      {selectedEntry.isReferenceOnly && (
        <Banner
          status="warning"
          title={`${selectedEntry.sourceSemester} 기준 강의계획서 참고본 — ${selectedEntry.targetSemester} 강의시간·강의실·세부 일정은 변동 가능`}
        >
          <Text type="supporting" size="sm">
            추후 {selectedEntry.targetSemester} 최신 강의계획서 PDF를 다시 업로드하면 입력한 메모·에타 후기·선행학습 체크 상태는 유지된 채 최신 정보로 갱신됩니다.
          </Text>
        </Banner>
      )}

      {/* Professor Header */}
      <Card padding={3} variant="muted">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <VStack gap={0.5}>
            <HStack gap={1.5} vAlign="center" wrap="wrap">
              <Text type="body" weight="bold" size="base">
                {selectedEntry.professorName} 교수님
              </Text>
              {selectedEntry.section && selectedEntry.section !== '미기재' && (
                <Badge label={`분반 ${selectedEntry.section}`} variant="neutral" />
              )}
              {selectedEntry.matchedCourseId && (
                <Button
                  label="🗓️ 시간표 시뮬레이터 ↗"
                  size="sm"
                  onClick={() =>
                    publishIntent({
                      tab: 'academy',
                      subTab: 'simulator',
                      entityType: 'course',
                      entityId: selectedEntry.matchedCourseId as string,
                      highlight: true,
                    })
                  }
                />
              )}
              {selectedEntry.matchedLabId && (
                <>
                  <Button
                    label="🔬 연구실 정보"
                    size="sm"
                    onClick={() => onOpenLab(selectedEntry.matchedLabId as string)}
                  />
                  <Button
                    label="🔬 연구실 탭 ↗"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      publishIntent({
                        tab: 'explore',
                        subTab: 'labs',
                        entityType: 'lab',
                        entityId: selectedEntry.matchedLabId as string,
                        searchQuery: selectedEntry.professorName.replace(/\s*교수.*$/, '').trim(),
                        highlight: true,
                      })
                    }
                  />
                </>
              )}
              <Badge label={`Fit ${selectedEntry.profileFit.fitScore}점`} variant="purple" />
              <Badge label={sourceBadge} variant="info" />
              {selectedEntry.sourceFileName && (
                <Text type="supporting" color="secondary" size="sm">
                  ({selectedEntry.sourceFileName})
                </Text>
              )}
            </HStack>
            <Text type="supporting" color="secondary" size="sm">
              PDF 학기: {selectedEntry.sourceSemester} → 목표 학기: {selectedEntry.targetSemester} · 수정일:{' '}
              {selectedEntry.updatedAt.slice(0, 10)}
            </Text>
          </VStack>

          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <Selector
              label="선호 픽"
              isLabelHidden
              size="sm"
              width={110}
              value={selectedEntry.userMeta.priority}
              onChange={(val) => {
                if (!val) return;
                updateSyllabusEntry(selectedEntry.id, (prev) => ({
                  ...prev,
                  userMeta: {...prev.userMeta, priority: val as SyllabusPriority},
                }));
              }}
              options={SYLLABUS_PRIORITY_OPTIONS.map((p) => ({value: p, label: p}))}
            />
            <Button label="✏️ 수정" size="sm" onClick={() => onEdit(selectedEntry)} />
            <Button
              label="삭제"
              size="sm"
              variant="ghost"
              onClick={() => {
                if (
                  window.confirm(
                    `${selectedEntry.courseName} - ${selectedEntry.professorName} 분석 데이터를 삭제할까요?`,
                  )
                ) {
                  onDelete(selectedEntry.id);
                }
              }}
            />
          </HStack>
        </HStack>
      </Card>

      {/* Section 1: PDF Official Facts */}
      <Card padding={4}>
        <VStack gap={3}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text type="label" weight="bold" size="base">
              1. [PDF 공식 팩트]
            </Text>
            <Badge label="추론 미포함 · 원문 기준" variant="neutral" />
          </HStack>

          <div className="os-grid-3">
            <Card padding={2} variant="muted">
              <Text type="supporting" color="secondary" size="sm">
                학점 · 강의언어
              </Text>
              <Text type="body" weight="bold" size="sm">
                {selectedEntry.facts.credits ?? '미기재'}학점 · {selectedEntry.facts.lectureLanguage}
              </Text>
            </Card>
            <Card padding={2} variant="muted">
              <Text type="supporting" color="secondary" size="sm">
                강의시간 / 강의실 (원본 기준)
              </Text>
              <Text type="body" weight="bold" size="sm">
                {selectedEntry.facts.scheduleText || '미기재'}
              </Text>
            </Card>
            <Card padding={2} variant="muted">
              <Text type="supporting" color="secondary" size="sm">
                명시된 툴 / 언어
              </Text>
              <Text type="body" weight="bold" size="sm">
                {selectedEntry.facts.toolsAndLanguages.length > 0
                  ? selectedEntry.facts.toolsAndLanguages.join(', ')
                  : '명시 없음'}
              </Text>
            </Card>
          </div>

          {/* Evaluation Stacked Bar */}
          <VStack gap={1.5}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={1}>
              <Text type="label" weight="bold" size="sm">
                평가비율
              </Text>
              <Text type="supporting" color="secondary" size="sm">
                {formatEvaluationSummary(selectedEntry.facts.evaluation)}
              </Text>
            </HStack>
            {evalSegments.length > 0 && (
              <>
                <div className="os-eval-bar" role="img" aria-label={formatEvaluationSummary(selectedEntry.facts.evaluation)}>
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
                <div className="os-chip-row">
                  {evalSegments.map((seg) => (
                    <span key={seg.key} className="os-eval-legend-item">
                      <span
                        className="os-eval-dot"
                        style={{backgroundColor: seg.color}}
                      />
                      {seg.label} {seg.pct}%
                    </span>
                  ))}
                </div>
              </>
            )}
            {selectedEntry.facts.evaluation.rawNote && (
              <Text type="supporting" color="secondary" size="sm">
                비고: {selectedEntry.facts.evaluation.rawNote}
              </Text>
            )}
          </VStack>

          <div className="os-grid-2">
            <VStack gap={1}>
              <Text type="label" weight="bold" size="sm">
                주교재 / 참고문헌
              </Text>
              {selectedEntry.facts.textbooks.length > 0 ? (
                <VStack gap={0.5}>
                  {selectedEntry.facts.textbooks.map((tb, i) => (
                    <Text key={i} type="supporting" size="sm">
                      • {tb}
                    </Text>
                  ))}
                </VStack>
              ) : (
                <Text type="supporting" color="secondary" size="sm">
                  미기재
                </Text>
              )}
            </VStack>
            <VStack gap={1}>
              <Text type="label" weight="bold" size="sm">
                과제 · 퀴즈 · 시험 운영 방식
              </Text>
              <Text type="supporting" size="sm">
                {selectedEntry.facts.assessmentStyle || '미기재'}
              </Text>
            </VStack>
          </div>

          {selectedEntry.facts.weeklyRoadmap.length > 0 && (
            <VStack gap={1.5}>
              <Text type="label" weight="bold" size="sm">
                1~15주 강의 진도 요약
              </Text>
              <div className="os-table-scroll">
                <table className="os-raw-table">
                  <thead>
                    <tr>
                      <th style={{width: '120px'}}>주차</th>
                      <th>핵심 내용</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedEntry.facts.weeklyRoadmap.map((w, i) => (
                      <tr key={i}>
                        <td>
                          <Text type="body" size="sm" weight="bold">
                            {w.weekRange}
                          </Text>
                        </td>
                        <td>
                          <Text type="supporting" size="sm">
                            {w.topics}
                          </Text>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </VStack>
          )}
        </VStack>
      </Card>

      {/* Section 2: 3-Axis Fit, AI Insights & Pre-study Checklist */}
      <Card padding={4}>
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text type="label" weight="bold" size="base">
                2. [3축 진단 · 예상 특징 · 선행학습]
              </Text>
              <Badge label="AI 분석 분리 영역" variant="purple" />
            </HStack>
            <Badge
              label={`종합 Fit ${selectedEntry.profileFit.fitScore} / 100`}
              variant={
                selectedEntry.profileFit.fitScore >= 75
                  ? 'success'
                  : selectedEntry.profileFit.fitScore >= 55
                    ? 'info'
                    : 'error'
              }
            />
          </HStack>

          <div className="os-grid-3">
            <Card padding={3} variant="muted">
              <VStack gap={1}>
                <HStack hAlign="between" vAlign="center">
                  <Text type="label" weight="bold" size="sm">
                    💻 코딩 부담
                  </Text>
                  <Badge
                    label={selectedEntry.profileFit.codingLoad.level}
                    variant={getLoadVariant(selectedEntry.profileFit.codingLoad.level)}
                  />
                </HStack>
                <Text type="supporting" color="secondary" size="sm">
                  {selectedEntry.profileFit.codingLoad.reason || '근거 미기재'}
                </Text>
              </VStack>
            </Card>
            <Card padding={3} variant="muted">
              <VStack gap={1}>
                <HStack hAlign="between" vAlign="center">
                  <Text type="label" weight="bold" size="sm">
                    📐 수학 부담
                  </Text>
                  <Badge
                    label={selectedEntry.profileFit.mathLoad.level}
                    variant={getLoadVariant(selectedEntry.profileFit.mathLoad.level)}
                  />
                </HStack>
                <Text type="supporting" color="secondary" size="sm">
                  {selectedEntry.profileFit.mathLoad.reason || '근거 미기재'}
                </Text>
              </VStack>
            </Card>
            <Card padding={3} variant="muted">
              <VStack gap={1}>
                <HStack hAlign="between" vAlign="center">
                  <Text type="label" weight="bold" size="sm">
                    🤝 소통 · 문서 강점
                  </Text>
                  <Badge
                    label={selectedEntry.profileFit.communicationFit.level}
                    variant={getLoadVariant(selectedEntry.profileFit.communicationFit.level)}
                  />
                </HStack>
                <Text type="supporting" color="secondary" size="sm">
                  {selectedEntry.profileFit.communicationFit.reason || '근거 미기재'}
                </Text>
              </VStack>
            </Card>
          </div>

          {(selectedEntry.profileFit.positiveTags.length > 0 ||
            selectedEntry.profileFit.riskFlags.length > 0) && (
            <div className="os-chip-row">
              {selectedEntry.profileFit.positiveTags.map((t) => (
                <Badge key={`pos-${t}`} label={`✅ ${t}`} variant="success" />
              ))}
              {selectedEntry.profileFit.riskFlags.map((t) => (
                <Badge key={`risk-${t}`} label={`⚠️ ${t}`} variant="warning" />
              ))}
            </div>
          )}

          {(selectedEntry.aiInsights.expectedStyle || selectedEntry.aiInsights.strategySummary) && (
            <div className="os-grid-2">
              <Card padding={3} variant="muted">
                <VStack gap={1}>
                  <Text type="label" weight="bold" size="sm">
                    예상 강의 · 출제 스타일
                  </Text>
                  <Text type="supporting" size="sm">
                    {selectedEntry.aiInsights.expectedStyle || '분석 내용 없음'}
                  </Text>
                </VStack>
              </Card>
              <Card padding={3} variant="muted">
                <VStack gap={1}>
                  <Text type="label" weight="bold" size="sm">
                    핵심 대응 전략
                  </Text>
                  <Text type="supporting" size="sm">
                    {selectedEntry.aiInsights.strategySummary || '분석 내용 없음'}
                  </Text>
                </VStack>
              </Card>
            </div>
          )}

          {selectedEntry.aiInsights.focusStudyAreas.length > 0 && (
            <VStack gap={1.5}>
              <Text type="label" weight="bold" size="sm">
                구체적 중점 공부 파트
              </Text>
              <div className="os-grid-2">
                {selectedEntry.aiInsights.focusStudyAreas.map((area, i) => (
                  <Card key={i} padding={3} variant="muted">
                    <VStack gap={1}>
                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                        <Badge
                          label={area.priority}
                          variant={area.priority === '필수' ? 'error' : 'info'}
                        />
                        <Text type="body" weight="bold" size="sm">
                          {area.topic}
                        </Text>
                      </HStack>
                      {area.reason && (
                        <Text type="supporting" color="secondary" size="sm">
                          <strong>이유:</strong> {area.reason}
                        </Text>
                      )}
                      {area.prepTip && (
                        <Text type="supporting" size="sm">
                          <strong>대비 팁:</strong> {area.prepTip}
                        </Text>
                      )}
                    </VStack>
                  </Card>
                ))}
              </div>
            </VStack>
          )}

          <Divider />

          {/* Pre-study Checklist (isolated from Tab 1) */}
          <VStack gap={2}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Text type="label" weight="bold" size="sm">
                방학 / 개강 전 선행학습 체크리스트 (Tab 1 미연동 · 과목 전용)
              </Text>
              <Badge
                label={`${checklistProg.done} / ${checklistProg.total} (${checklistProg.pct}%)`}
                variant={checklistProg.total > 0 && checklistProg.done === checklistProg.total ? 'success' : 'purple'}
              />
            </HStack>

            {checklistProg.total > 0 && (
              <ProgressBar
                label="선행학습 완료율"
                value={checklistProg.pct}
                max={100}
                variant={checklistProg.pct === 100 ? 'success' : 'accent'}
              />
            )}

            {selectedEntry.aiInsights.preStudyChecklist.length === 0 ? (
              <Text type="supporting" color="secondary" size="sm">
                아직 등록된 선행학습 항목이 없습니다. 아래 입력창에서 직접 추가할 수 있습니다.
              </Text>
            ) : (
              <VStack gap={1}>
                {selectedEntry.aiInsights.preStudyChecklist.map((item) => (
                  <Card key={item.id} padding={2} variant="muted">
                    <HStack hAlign="between" vAlign="center" gap={2}>
                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                        <CheckboxInput
                          size="sm"
                          label={item.text}
                          value={item.done}
                          onChange={(chk) => handleToggleChecklistItem(item.id, chk)}
                        />
                        {item.weekRef && <Badge label={item.weekRef} variant="neutral" />}
                      </HStack>
                      <Button
                        label="✕"
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteChecklistItem(item.id)}
                      />
                    </HStack>
                  </Card>
                ))}
              </VStack>
            )}

            <div className="os-syllabus-checklist-add">
              <div style={{flex: 3, minWidth: '180px'}}>
                <TextInput
                  label="선행학습 항목 추가"
                  isLabelHidden
                  size="sm"
                  value={newChecklistText}
                  onChange={setNewChecklistText}
                  placeholder="예: 1~2주차 기본 전압/전류 개념 유튜브 2편 시청"
                />
              </div>
              <div style={{flex: 1, minWidth: '90px'}}>
                <TextInput
                  label="주차 참고"
                  isLabelHidden
                  size="sm"
                  value={newChecklistWeek}
                  onChange={setNewChecklistWeek}
                  placeholder="예: 1-2주차"
                />
              </div>
              <Button
                label="+ 추가"
                size="sm"
                variant="primary"
                onClick={handleAddChecklistItem}
              />
            </div>
          </VStack>

          {selectedEntry.aiInsights.studyMethodTips.length > 0 && (
            <Card padding={3} variant="muted">
              <VStack gap={1}>
                <Text type="label" weight="bold" size="sm">
                  💡 맞춤 공부법 팁 (직관 · 개념 · 문서화 강점 활용)
                </Text>
                {selectedEntry.aiInsights.studyMethodTips.map((tip, i) => (
                  <Text key={i} type="supporting" size="sm">
                    • {tip}
                  </Text>
                ))}
              </VStack>
            </Card>
          )}
        </VStack>
      </Card>

      {/* Section 3: Everytime/Senior Reviews Cross-Analysis & Personal Notes */}
      <Card padding={4}>
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <Text type="label" weight="bold" size="base">
              3. [에브리타임 · 선배 후기 교차 분석 &amp; 개인 관리]
            </Text>
            {syn && (
              <Badge
                label={`신뢰도: ${syn.confidence}`}
                variant={
                  syn.confidence === '높음'
                    ? 'success'
                    : syn.confidence === '보통'
                      ? 'info'
                      : 'warning'
                }
              />
            )}
          </HStack>

          <TextArea
            label="개인 메모 (포커스 해제 시 자동 저장)"
            rows={2}
            value={memoDraft}
            onChange={setMemoDraft}
            onBlur={commitMemoIfChanged}
            placeholder="수강신청 전략, 시간표 충돌 여부, 선배 구두 조언 등"
          />

          <TextArea
            label="에브리타임 · 선배 강의평 원문 붙여넣기 (작성 시기/연도 함께 포함 시 최신성 판정 정확도 상승)"
            rows={4}
            value={reviewDraft}
            onChange={setReviewDraft}
            onBlur={commitReviewDraftIfChanged}
            placeholder="예: [2026-1] 과제 매주 있음, 설명 깔끔 / [2021-2] 시험 어려웠음..."
          />

          <HStack gap={2} wrap="wrap">
            <Button
              label={isAnalyzingReview ? '후기 교차 분석 중...' : '🤖 내장 API로 후기 반영 재분석'}
              size="sm"
              variant="primary"
              isDisabled={isAnalyzingReview}
              onClick={handleAnalyzeReviewViaApi}
            />
            <Button
              label="📋 Gemini Pro 통합 프롬프트 복사"
              size="sm"
              onClick={handleCopyProReviewPrompt}
            />
            <Button
              label={showProReviewBox ? 'JSON 입력 닫기' : '📥 Pro 후기 JSON 반영'}
              size="sm"
              variant="ghost"
              onClick={() => setShowProReviewBox((v) => !v)}
            />
          </HStack>

          {showProReviewBox && (
            <Card padding={3} variant="muted">
              <VStack gap={2}>
                <TextArea
                  label="Gemini Pro 후기 교차 분석 JSON 붙여넣기"
                  rows={4}
                  value={proReviewJson}
                  onChange={setProReviewJson}
                  placeholder='{"sampleCountEstimate":"약 5건","recencySummary":"2025~2026 중심","confidence":"보통",...}'
                />
                <HStack hAlign="end" gap={1.5}>
                  <Button
                    label="✅ 후기 분석 결과 반영"
                    size="sm"
                    variant="primary"
                    onClick={handleApplyProReviewJson}
                  />
                </HStack>
              </VStack>
            </Card>
          )}

          {syn && (
            <VStack gap={2}>
              <div className="os-chip-row">
                <Badge
                  label={`신뢰도: ${syn.confidence}`}
                  variant={
                    syn.confidence === '높음'
                      ? 'success'
                      : syn.confidence === '보통'
                        ? 'info'
                        : 'warning'
                  }
                />
                <Badge label={`표본: ${syn.sampleCountEstimate}`} variant="neutral" />
                <Badge label={`최신성: ${syn.recencySummary}`} variant="neutral" />
                {selectedEntry.reviewLayer.lastAnalyzedAt && (
                  <Text type="supporting" color="secondary" size="sm">
                    분석일: {selectedEntry.reviewLayer.lastAnalyzedAt.slice(0, 10)}
                  </Text>
                )}
              </div>

              {syn.consensusPoints.length > 0 && (
                <Card padding={3} variant="muted">
                  <VStack gap={1}>
                    <Text type="label" weight="bold" size="sm">
                      ✅ 반복 교차 확인된 다수 합의 특징
                    </Text>
                    {syn.consensusPoints.map((pt, i) => (
                      <Text key={i} type="supporting" size="sm">
                        • {pt}
                      </Text>
                    ))}
                  </VStack>
                </Card>
              )}

              {syn.recentChangesNote && (
                <Banner status="info" title="최근 학기 변화 추세">
                  <Text type="supporting" size="sm">
                    {syn.recentChangesNote}
                  </Text>
                </Banner>
              )}

              {syn.integratedAdvice && (
                <Card padding={3} variant="muted">
                  <VStack gap={1}>
                    <Text type="label" weight="bold" size="sm">
                      🧭 PDF 팩트 + 신뢰 후기 종합 조언
                    </Text>
                    <Text type="supporting" size="sm">
                      {syn.integratedAdvice}
                    </Text>
                  </VStack>
                </Card>
              )}

              {syn.minorityOrOutdatedClaims.length > 0 && (
                <div className="os-syllabus-quarantine">
                  <Collapsible
                    defaultIsOpen={false}
                    trigger={
                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                        <Text type="label" weight="bold" size="sm">
                          ⚠️ 소수 · 과거 의견 ({syn.minorityOrOutdatedClaims.length}건 — 일반화 주의 · 격리됨)
                        </Text>
                      </HStack>
                    }
                  >
                    <VStack gap={0.5} paddingBlockStart={2}>
                      <Text type="supporting" color="secondary" size="sm">
                        단발성 극단 주장이나 3년 이상 먼 과거 후기는 일반화 오류 방지를 위해 분리 표시합니다.
                      </Text>
                      {syn.minorityOrOutdatedClaims.map((claim, i) => (
                        <Text key={i} type="supporting" size="sm">
                          • {claim}
                        </Text>
                      ))}
                    </VStack>
                  </Collapsible>
                </div>
              )}
            </VStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
