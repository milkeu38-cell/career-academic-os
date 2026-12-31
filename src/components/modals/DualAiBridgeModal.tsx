import React, {useEffect, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {VStack} from '@astryxdesign/core/VStack';
import {callGeminiApi} from '../../core/geminiClient';
import {copyToClipboard} from '../../core/utils';
import {usePortfolioState, useUiActions} from '../../state/CareerOsContext';
import {Icon} from '../ui/Icon';

export interface DualAiBridgeModalProps<T> {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  promptText: string;
  placeholder?: string;
  allowBuiltInApi?: boolean;
  parseInput: (rawJson: string) => {ok: true; value: T} | {ok: false; error: string};
  renderPreview: (parsed: T) => React.ReactNode;
  onApply: (parsed: T) => void;
  applyLabel?: string;
}

function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim();
}

/**
 * Unified Dual AI Bridge Modal (Mode A: External Gemini Pro Precision JSON [Recommended],
 * Mode B: Built-in Gemini API direct generation using x-goog-api-key header).
 */
export function DualAiBridgeModal<T>({
  isOpen,
  onClose,
  title,
  subtitle,
  promptText,
  placeholder = '{"summary": "..."}',
  allowBuiltInApi = true,
  parseInput,
  renderPreview,
  onApply,
  applyLabel = '분석 결과 반영',
}: DualAiBridgeModalProps<T>) {
  const {apiKey, geminiModel} = usePortfolioState();
  const {showNotice} = useUiActions();

  const [mode, setMode] = useState<'pro' | 'api'>('pro');
  const [rawJson, setRawJson] = useState('');
  const [parsed, setParsed] = useState<T | null>(null);
  const [parseError, setParseError] = useState('');
  const [isCallingApi, setIsCallingApi] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode('pro');
    setRawJson('');
    setParsed(null);
    setParseError('');
    setIsCallingApi(false);
  }, [isOpen]);

  const handleParse = (inputText: string) => {
    setRawJson(inputText);
    if (!inputText.trim()) {
      setParsed(null);
      setParseError('');
      return;
    }
    const res = parseInput(inputText);
    if (res.ok) {
      setParsed(res.value);
      setParseError('');
    } else {
      setParsed(null);
      setParseError(res.error);
    }
  };

  const handleCopyPrompt = async () => {
    const ok = await copyToClipboard(promptText);
    showNotice(
      ok
        ? 'Gemini Pro 정밀 프롬프트를 복사했습니다. 결과 JSON을 아래 칸에 붙여넣으세요.'
        : '클립보드 복사에 실패했습니다.',
      ok ? 'success' : 'error',
    );
  };

  const handleRunBuiltInApi = async () => {
    if (!apiKey.trim()) {
      showNotice('내장 Gemini API 키가 없습니다. AI 탭에서 키를 저장하거나 모드 A를 이용하세요.', 'warning');
      setMode('pro');
      return;
    }
    setIsCallingApi(true);
    setParseError('');
    try {
      const {text} = await callGeminiApi({
        apiKey,
        model: geminiModel,
        contents: [{role: 'user', parts: [{text: promptText}]}],
        jsonMode: true,
        temperature: 0.3,
        maxOutputTokens: 4096,
      });
      handleParse(text);
      showNotice(`내장 Gemini API(${geminiModel}) 분석을 완료했습니다. 미리보기를 확인 후 반영하세요.`, 'success');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'API 호출 중 오류가 발생했습니다.');
    } finally {
      setIsCallingApi(false);
    }
  };

  if (!isOpen) return null;

  const cleanTitle = stripLeadingEmoji(title) || title;
  const cleanApplyLabel = stripLeadingEmoji(applyLabel) || applyLabel;

  return (
    <div className="os-no-print">
      <Dialog
        isOpen={isOpen}
        onOpenChange={(open) => !open && onClose()}
        width={680}
        maxHeight="min(90dvh, 840px)"
        purpose="form"
        padding={4}
      >
        <Layout
          header={
            <DialogHeader
              startContent={
                <span className="os-modal-title-icon">
                  <Icon name="sparkles" size={16} />
                </span>
              }
              title={cleanTitle}
              subtitle={subtitle}
              onOpenChange={(open) => !open && onClose()}
              hasDivider
            />
          }
          content={
            <LayoutContent>
              <VStack gap={3}>
                {allowBuiltInApi && (
                  <div className="os-seg-scroll">
                    <SegmentedControl
                      label="Dual AI 모드 선택"
                      size="sm"
                      value={mode}
                      onChange={(v) => setMode(v as 'pro' | 'api')}
                    >
                      <SegmentedControlItem value="pro" label="모드 A: 외부 Gemini Pro JSON (권장)" />
                      <SegmentedControlItem value="api" label={`모드 B: 내장 API (${geminiModel})`} />
                    </SegmentedControl>
                  </div>
                )}

                {mode === 'pro' ? (
                  <Card padding={3} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <HStack gap={1.5} vAlign="center">
                          <Badge label="STEP 1" variant="info" />
                          <Text type="label" weight="bold" size="sm">
                            정밀 JSON 프롬프트 복사 → 외부 Gemini Pro 실행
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
                      <Text type="supporting" color="secondary" size="sm">
                        코드펜스·설명문이 포함되어도 JSON만 안전하게 추출합니다.
                      </Text>
                    </VStack>
                  </Card>
                ) : (
                  <Card padding={3} variant="muted">
                    <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                      <VStack gap={0.5}>
                        <Text type="label" weight="bold" size="sm">
                          내장 Gemini API ({geminiModel}) · x-goog-api-key 헤더 전용
                        </Text>
                        <Text type="supporting" color="secondary" size="sm">
                          {apiKey
                            ? '저장된 API 키로 구조화 JSON을 즉시 생성합니다.'
                            : 'API 키 미등록 — AI 탭에서 키를 설정하거나 모드 A를 이용하세요.'}
                        </Text>
                      </VStack>
                      <Button
                        label={isCallingApi ? '생성 중...' : 'API 즉시 생성'}
                        icon={<Icon name="zap" size={14} />}
                        size="sm"
                        variant="primary"
                        isDisabled={isCallingApi}
                        onClick={() => void handleRunBuiltInApi()}
                      />
                    </HStack>
                  </Card>
                )}

                <TextArea
                  label="STEP 2 · 응답 JSON 붙여넣기 (자동 검증)"
                  rows={6}
                  value={rawJson}
                  onChange={handleParse}
                  placeholder={placeholder}
                />

                {parseError && <Banner status="error" title="JSON 해석 오류">{parseError}</Banner>}

                {parsed && (
                  <Card padding={3} variant="muted">
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center">
                        <Badge
                          label="JSON 검증 완료 · 미리보기"
                          icon={<Icon name="checkCircle" size={12} />}
                          variant="success"
                        />
                      </HStack>
                      {renderPreview(parsed)}
                    </VStack>
                  </Card>
                )}
              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <HStack gap={2} hAlign="end" wrap="wrap">
                <Button
                  label={cleanApplyLabel}
                  icon={<Icon name="check" size={14} />}
                  variant="primary"
                  isDisabled={!parsed}
                  onClick={() => {
                    if (!parsed) return;
                    onApply(parsed);
                    onClose();
                  }}
                />
                <Button label="닫기" variant="ghost" onClick={onClose} />
              </HStack>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
