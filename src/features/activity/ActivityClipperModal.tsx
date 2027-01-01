import React, {useEffect, useRef, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '../../components/ui/Icon';
import {
  DEFAULT_GEMINI_MODEL,
  HIGH_PRECISION_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
} from '../../core/geminiClient';
import {copyToClipboard, parseDeadlineDate, safeUrl, toIsoDate} from '../../core/utils';
import {
  useFeedActions,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
  useUnifiedProfileBlock,
} from '../../state/CareerOsContext';
import type {
  ClippedActivityOrigin,
  CustomClippedActivity,
  EligibilityTag,
} from '../../types/domain';
import {
  buildClipperProPrompt,
  extractClippedActivityViaApi,
  parseClippedActivityJson,
} from '../../utils/dualAiParser';

type ClipperMode = 'pro' | 'api' | 'manual';

interface DraftFields {
  title: string;
  source: string;
  clippedFrom: ClippedActivityOrigin;
  category: string;
  eligibilityTag: EligibilityTag;
  deadline: string;
  url: string;
  benefitTag: string;
  noticeNote: string;
  summary: string;
  tagsText: string;
  matchScore: number;
  matchReason: string;
}

const EMPTY_DRAFT: DraftFields = {
  title: '',
  source: '',
  clippedFrom: 'udream',
  category: '반도체/공정',
  eligibilityTag: 'open_2nd',
  deadline: '',
  url: '',
  benefitTag: '',
  noticeNote: '',
  summary: '',
  tagsText: '내스크랩',
  matchScore: 88,
  matchReason: '직접 스크랩한 맞춤 공고',
};

function activityToDraft(item: CustomClippedActivity): DraftFields {
  return {
    title: item.title,
    source: item.source,
    clippedFrom: item.clippedFrom || 'other',
    category: item.category || '장비/현장',
    eligibilityTag: item.eligibilityTag || 'open_2nd',
    deadline: item.deadline || '',
    url: item.url || '',
    benefitTag: item.benefitTag || '',
    noticeNote: item.noticeNote || '',
    summary: item.summary || '',
    tagsText: (item.tags || []).join(', '),
    matchScore: item.match_score ?? 88,
    matchReason: item.match_reason || '',
  };
}

export function ActivityClipperModal() {
  const {isClipperModalOpen} = useUiState();
  const {setIsClipperModalOpen, setActivityEligibilityFilter, showNotice} = useUiActions();
  const {upsertClippedActivity, addDdayEntry} = useFeedActions();
  const {apiKey, geminiModel} = usePortfolioState();
  const {setGeminiModel} = usePortfolioActions();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  const [mode, setMode] = useState<ClipperMode>('pro');
  const [proSnippet, setProSnippet] = useState('');
  const [proJson, setProJson] = useState('');
  const [parseError, setParseError] = useState('');
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [batchExtras, setBatchExtras] = useState<CustomClippedActivity[]>([]);

  const [apiText, setApiText] = useState('');
  const [posterImage, setPosterImage] = useState<{
    name: string;
    mimeType: string;
    data: string;
    previewUrl: string;
  } | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<DraftFields>(EMPTY_DRAFT);
  const [syncToCalendar, setSyncToCalendar] = useState(false);
  const [calendarDate, setCalendarDate] = useState('');

  useEffect(() => {
    if (!isClipperModalOpen) return;
    setMode('pro');
    setProSnippet('');
    setProJson('');
    setParseError('');
    setParseWarnings([]);
    setBatchExtras([]);
    setApiText('');
    setPosterImage(null);
    setDraft(EMPTY_DRAFT);
    setSyncToCalendar(false);
    setCalendarDate('');
  }, [isClipperModalOpen]);

  const applyParsedItems = (items: CustomClippedActivity[], warnings: string[]) => {
    setParseWarnings(warnings);
    setParseError('');
    const first = items[0];
    if (first) {
      setDraft(activityToDraft(first));
      const parsedDate = parseDeadlineDate(first.deadline);
      if (parsedDate) setCalendarDate(parsedDate);
    }
    setBatchExtras(items.slice(1));
  };

  const handleProJsonChange = (val: string) => {
    setProJson(val);
    if (!val.trim()) {
      setParseError('');
      setParseWarnings([]);
      setBatchExtras([]);
      return;
    }
    const res = parseClippedActivityJson(val);
    if (res.ok) {
      applyParsedItems(res.result.items, res.result.warnings);
    } else {
      setParseError(res.error);
      setParseWarnings([]);
      setBatchExtras([]);
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = buildClipperProPrompt(proSnippet, buildUnifiedProfileBlock());
    const ok = await copyToClipboard(prompt);
    showNotice(
      ok
        ? 'Gemini Pro 정밀 추출 프롬프트를 복사했습니다. 결과 JSON을 아래에 붙여넣으세요.'
        : '클립보드 복사에 실패했습니다.',
      ok ? 'success' : 'error',
    );
  };

  const handlePosterFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showNotice('PNG, JPG, WEBP 포스터 이미지만 업로드할 수 있습니다.', 'warning');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showNotice('포스터 이미지는 5MB 이하만 지원합니다.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      setPosterImage({
        name: file.name,
        mimeType: file.type,
        data: base64,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExtractViaApi = async () => {
    if (!apiKey.trim()) {
      showNotice('저장된 Gemini API 키가 없습니다. Tab 5에서 키를 저장하거나 모드 A를 이용하세요.', 'warning');
      return;
    }
    if (!apiText.trim() && !posterImage) {
      showNotice('공고 텍스트를 붙여넣거나 포스터 이미지를 선택해 주세요.', 'warning');
      return;
    }
    setIsExtracting(true);
    setParseError('');
    try {
      const {result, model} = await extractClippedActivityViaApi({
        apiKey,
        model: geminiModel,
        rawText: apiText,
        imageBase64: posterImage ? {mimeType: posterImage.mimeType, data: posterImage.data} : null,
        profileBlock: buildUnifiedProfileBlock(),
      });
      applyParsedItems(result.items, result.warnings);
      showNotice(`내장 Gemini API(${model})로 ${result.items.length}건 추출을 완료했습니다.`, 'success');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : '추출 중 오류가 발생했습니다.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSave = () => {
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      showNotice('공고 제목을 입력해 주세요.', 'warning');
      return;
    }
    const cleanUrl = draft.url.trim() ? safeUrl(draft.url.trim()) : '';
    if (draft.url.trim() && !cleanUrl) {
      showNotice('URL은 https:// 또는 http:// 로 시작해야 합니다.', 'warning');
      return;
    }

    const nowIso = new Date().toISOString();
    const resolvedDate = calendarDate || parseDeadlineDate(draft.deadline);
    const shouldSyncDday = syncToCalendar && Boolean(resolvedDate);

    const primaryItem: CustomClippedActivity = {
      id: `clip-${Date.now()}`,
      isUserClipped: true,
      clippedFrom: draft.clippedFrom,
      clippedAt: nowIso,
      syncedToCalendar: shouldSyncDday,
      source_type: 'manual',
      stage_fit:
        draft.eligibilityTag === 'upper_3rd_plus'
          ? 'future_jd'
          : draft.eligibilityTag === 'campus_must'
            ? 'school_notice'
            : 'now_2nd',
      eligibilityTag: draft.eligibilityTag,
      benefitTag: draft.benefitTag.trim() || undefined,
      noticeNote: draft.noticeNote.trim() || undefined,
      sourceGroup: 'user_clipped',
      category: draft.category,
      title: cleanTitle,
      source: draft.source.trim() || '내 스크랩',
      tags: draft.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      deadline: draft.deadline.trim() || (resolvedDate ? `마감 ${resolvedDate}` : '직접 확인'),
      summary: draft.summary.trim() || '직접 스크랩한 공고/프로그램',
      url: cleanUrl,
      match_score: draft.matchScore,
      match_reason: draft.matchReason.trim() || '내 스크랩 공고',
    };

    upsertClippedActivity(primaryItem);
    batchExtras.forEach((extra) => upsertClippedActivity(extra));

    if (shouldSyncDday && resolvedDate) {
      addDdayEntry(`[스크랩] ${cleanTitle.slice(0, 34)}`, resolvedDate, {
        url: cleanUrl,
        internalTab: 'activity',
        source: primaryItem.source,
      });
    }

    setActivityEligibilityFilter('clipped');
    setIsClipperModalOpen(false);
    showNotice(
      `내 스크랩에 ${1 + batchExtras.length}건을 저장했습니다.${shouldSyncDday ? ` (D-Day ${resolvedDate} 동시 등록)` : ''}`,
      'success',
    );
  };

  if (!isClipperModalOpen) return null;

  return (
    <div className="os-no-print">
      <Dialog
        isOpen={isClipperModalOpen}
        onOpenChange={setIsClipperModalOpen}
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
                  <Icon name="paperclip" size={16} />
                </span>
              }
              title="Dual AI 공고 클리퍼"
              subtitle="유드림 · 링커리어 · 포스터를 구조화 스크랩 후 D-Day 동기화"
              onOpenChange={setIsClipperModalOpen}
              hasDivider
            />
          }
          content={
            <LayoutContent>
              <VStack gap={3}>
                <div className="os-seg-scroll">
                  <SegmentedControl
                    label="클리퍼 입력 모드"
                    size="sm"
                    value={mode}
                    onChange={(v) => setMode(v as ClipperMode)}
                  >
                    <SegmentedControlItem value="pro" label="모드 A: Gemini Pro JSON (권장)" />
                    <SegmentedControlItem value="api" label="모드 B: 내장 API 추출" />
                    <SegmentedControlItem value="manual" label="모드 C: 빠른 수동 입력" />
                  </SegmentedControl>
                </div>

                {mode === 'pro' && (
                  <Card padding={3} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <HStack gap={1.5} vAlign="center">
                          <Badge label="STEP 1" variant="info" />
                          <Text type="label" weight="bold" size="sm">
                            정밀 추출 프롬프트 복사 (텍스트 또는 포스터)
                          </Text>
                        </HStack>
                        <Button
                          label="프롬프트 복사"
                          icon={<Icon name="copy" size={14} />}
                          size="sm"
                          variant="primary"
                          onClick={() => void handleCopyPrompt()}
                        />
                      </HStack>
                      <TextArea
                        label="(선택) 원문 텍스트 — 포스터만 분석 시 비워두세요"
                        rows={2}
                        value={proSnippet}
                        onChange={setProSnippet}
                        placeholder="공고 원문을 붙여넣으면 프롬프트에 자동 포함됩니다."
                      />
                      <TextArea
                        label="STEP 2 · Gemini Pro 응답 JSON 붙여넣기"
                        rows={4}
                        value={proJson}
                        onChange={handleProJsonChange}
                        placeholder='{"title":"...","source":"세종 유드림","eligibilityTag":"campus_must","deadline":"마감 2027-03-15",...}'
                      />
                    </VStack>
                  </Card>
                )}

                {mode === 'api' && (
                  <Card padding={3} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <Text type="supporting" color="secondary" size="sm">
                          내장 Gemini API(<code>{geminiModel}</code> · <code>x-goog-api-key</code>)로 텍스트 또는 포스터를 구조화합니다.
                        </Text>
                        <SegmentedControl
                          label="API 추출 모델 선택"
                          size="sm"
                          value={
                            geminiModel === HIGH_PRECISION_GEMINI_MODEL
                              ? HIGH_PRECISION_GEMINI_MODEL
                              : DEFAULT_GEMINI_MODEL
                          }
                          onChange={(v) => setGeminiModel(v)}
                        >
                          {PRESET_GEMINI_MODELS.map((p) => (
                            <SegmentedControlItem key={p.id} value={p.id} label={p.shortLabel} />
                          ))}
                        </SegmentedControl>
                      </HStack>
                      <TextArea
                        label="공고 본문 붙여넣기 (선택)"
                        rows={3}
                        value={apiText}
                        onChange={setApiText}
                        placeholder="유드림 · 링커리어 · 에브리타임 공고 내용을 붙여넣으세요."
                      />
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Button
                          label={posterImage ? posterImage.name : '포스터 이미지 첨부 (PNG/JPG/WEBP)'}
                          icon={<Icon name="image" size={14} />}
                          size="sm"
                          onClick={() => imgInputRef.current?.click()}
                        />
                        {posterImage && (
                          <Button
                            label="제거"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setPosterImage(null);
                              if (imgInputRef.current) imgInputRef.current.value = '';
                            }}
                          />
                        )}
                        <input
                          ref={imgInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="os-sr-only-input"
                          aria-label="포스터 이미지 파일 선택"
                          onChange={handlePosterFile}
                        />
                        <Button
                          label={isExtracting ? '추출 중...' : 'API 즉시 추출'}
                          icon={<Icon name="zap" size={14} />}
                          size="sm"
                          variant="primary"
                          isDisabled={isExtracting}
                          onClick={() => void handleExtractViaApi()}
                        />
                      </HStack>
                    </VStack>
                  </Card>
                )}

                {parseError && <Banner status="error" title="추출 오류">{parseError}</Banner>}
                {parseWarnings.length > 0 && (
                  <Banner status="warning" title="파싱 참고 알림">
                    {parseWarnings.join(' · ')}
                  </Banner>
                )}
                {batchExtras.length > 0 && (
                  <Banner
                    status="info"
                    title={`다중 공고 감지: 대표 1건 편집 프리뷰 + 추가 ${batchExtras.length}건 동시 저장`}
                  />
                )}

                <Card padding={3}>
                  <VStack gap={2}>
                    <HStack hAlign="between" vAlign="center">
                      <HStack gap={1.5} vAlign="center">
                        <Icon name={mode === 'manual' ? 'edit' : 'fileText'} size={14} />
                        <Text type="label" weight="bold" size="sm">
                          {mode === 'manual' ? '10초 수동 입력' : '추출 결과 편집 프리뷰'}
                        </Text>
                      </HStack>
                      <Badge label="IndexedDB · 백업 자동 포함" variant="success" />
                    </HStack>

                    <div className="os-grid-2">
                      <TextInput
                        label="공고 제목 *"
                        size="sm"
                        value={draft.title}
                        onChange={(v) => setDraft((p) => ({...p, title: v}))}
                        placeholder="예: 세종 유드림 반도체 현장실습 경진대회"
                      />
                      <TextInput
                        label="기관 / 기업"
                        size="sm"
                        value={draft.source}
                        onChange={(v) => setDraft((p) => ({...p, source: v}))}
                        placeholder="예: 세종 유드림 / 링커리어"
                      />
                    </div>

                    <div className="os-grid-4">
                      <Selector
                        label="대상 단계"
                        size="sm"
                        value={draft.eligibilityTag}
                        onChange={(v) =>
                          v && setDraft((p) => ({...p, eligibilityTag: v as EligibilityTag}))
                        }
                        options={[
                          {value: 'open_2nd', label: '2학년 즉시도전'},
                          {value: 'public_intern', label: '공기업·체험인턴'},
                          {value: 'campus_must', label: '교내·경진대회'},
                          {value: 'upper_3rd_plus', label: '미래 JD·3학년+'},
                        ]}
                      />
                      <Selector
                        label="분야"
                        size="sm"
                        value={draft.category}
                        onChange={(v) => v && setDraft((p) => ({...p, category: v}))}
                        options={[
                          {value: '반도체/공정', label: '반도체/공정'},
                          {value: '장비/현장', label: '장비/현장'},
                          {value: '교내/연구', label: '교내/연구'},
                          {value: '자격/어학', label: '자격/어학'},
                        ]}
                      />
                      <Selector
                        label="출처 플랫폼"
                        size="sm"
                        value={draft.clippedFrom}
                        onChange={(v) =>
                          v && setDraft((p) => ({...p, clippedFrom: v as ClippedActivityOrigin}))
                        }
                        options={[
                          {value: 'udream', label: '유드림'},
                          {value: 'linkareer', label: '링커리어'},
                          {value: 'jasoseol', label: '자소설닷컴'},
                          {value: 'everytime', label: '에브리타임'},
                          {value: 'other', label: '기타'},
                        ]}
                      />
                      <TextInput
                        label="마감 표기"
                        size="sm"
                        value={draft.deadline}
                        onChange={(v) => {
                          setDraft((p) => ({...p, deadline: v}));
                          const parsed = parseDeadlineDate(v);
                          if (parsed) setCalendarDate(parsed);
                        }}
                        placeholder="예: 마감 2027-03-15"
                      />
                    </div>

                    <div className="os-grid-3">
                      <TextInput
                        label="원본 URL (http/https)"
                        size="sm"
                        type="url"
                        value={draft.url}
                        onChange={(v) => setDraft((p) => ({...p, url: v}))}
                        placeholder="https://..."
                      />
                      <TextInput
                        label="혜택 태그 (선택)"
                        size="sm"
                        value={draft.benefitTag}
                        onChange={(v) => setDraft((p) => ({...p, benefitTag: v}))}
                        placeholder="예: 무료 · 수당 · 수료증"
                      />
                      <TextInput
                        label="주의 메모 (선택)"
                        size="sm"
                        value={draft.noticeNote}
                        onChange={(v) => setDraft((p) => ({...p, noticeNote: v}))}
                        placeholder="예: 결석 패널티 / 3학년+ 제한"
                      />
                    </div>

                    <TextArea
                      label="핵심 요약"
                      rows={2}
                      value={draft.summary}
                      onChange={(v) => setDraft((p) => ({...p, summary: v}))}
                      placeholder="활동 내용, 지원자격, 3축 직무 연결 포인트"
                    />

                    <Card padding={2} variant="muted">
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <CheckboxInput
                          size="sm"
                          label="홈 D-Day 달력에도 마감일 함께 등록"
                          value={syncToCalendar}
                          onChange={setSyncToCalendar}
                        />
                        {syncToCalendar && (
                          <div style={{minWidth: '170px'}}>
                            <DateInput
                              label="D-Day 마감일"
                              isLabelHidden
                              size="sm"
                              value={toIsoDate(calendarDate)}
                              onChange={(v) => setCalendarDate(v || '')}
                            />
                          </div>
                        )}
                      </HStack>
                    </Card>
                  </VStack>
                </Card>
              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <HStack gap={2} hAlign="end" wrap="wrap">
                <Button
                  label={`내 스크랩에 저장${batchExtras.length > 0 ? ` (${1 + batchExtras.length}건)` : ''}`}
                  icon={<Icon name="check" size={14} />}
                  variant="primary"
                  onClick={handleSave}
                />
                <Button
                  label="취소"
                  variant="ghost"
                  onClick={() => setIsClipperModalOpen(false)}
                />
              </HStack>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
