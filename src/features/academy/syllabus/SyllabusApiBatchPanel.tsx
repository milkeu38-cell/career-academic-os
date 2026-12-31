import {useMemo, useRef, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {HStack} from '@astryxdesign/core/HStack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  BATCH_QUEUE_DELAY_MS,
  analyzeSyllabusPdfViaApi,
  validatePdfFile,
} from '../../../core/syllabusApi';
import {previewAndMergeSyllabi} from '../../../core/syllabusEngine';
import {
  useAcademicActions,
  useAcademicState,
  usePortfolioState,
  useUiActions,
  useUnifiedProfileBlock,
} from '../../../state/CareerOsContext';
import type {SyllabusAnalysisEntry} from '../../../types/domain';

type QueueStatus = 'pending' | 'processing' | 'done' | 'error' | 'cancelled';

interface QueueItem {
  id: string;
  file: File;
  status: QueueStatus;
  error?: string;
  warnings?: string[];
  entries?: SyllabusAnalysisEntry[];
}

interface SyllabusApiBatchPanelProps {
  targetSemester: string;
  onSwitchToPro: () => void;
  onImported?: (count: number) => void;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          resolve();
        },
        {once: true},
      );
    }
  });
}

export function SyllabusApiBatchPanel({
  targetSemester,
  onSwitchToPro,
  onImported,
}: SyllabusApiBatchPanelProps) {
  const {apiKey, geminiModel} = usePortfolioState();
  const {syllabusAnalyses} = useAcademicState();
  const {upsertSyllabusEntries} = useAcademicActions();
  const {navigateTo, showNotice} = useUiActions();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const completedEntries = useMemo(
    () => queue.flatMap((q) => (q.status === 'done' && q.entries ? q.entries : [])),
    [queue],
  );

  const mergePreview = useMemo(() => {
    if (!completedEntries.length) return null;
    return previewAndMergeSyllabi(syllabusAnalyses, completedEntries);
  }, [completedEntries, syllabusAnalyses]);

  const doneCount = queue.filter((q) => q.status === 'done').length;
  const errCount = queue.filter((q) => q.status === 'error').length;
  const pendingCount = queue.filter((q) => q.status === 'pending').length;
  const processedCount = queue.filter((q) => q.status === 'done' || q.status === 'error').length;

  const enqueueFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    const added: QueueItem[] = [];
    const rejected: string[] = [];

    files.forEach((file, idx) => {
      const err = validatePdfFile(file);
      if (err) {
        rejected.push(`${file.name}: ${err}`);
      } else {
        added.push({
          id: `pdf-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          status: 'pending',
        });
      }
    });

    if (added.length) setQueue((prev) => [...prev, ...added]);
    if (rejected.length) {
      showNotice(rejected.slice(0, 2).join(' / '), 'warning');
    }
  };

  const processQueueItems = async (targetIds: string[]) => {
    if (!apiKey.trim()) {
      showNotice('Gemini API 키가 설정되지 않았습니다. AI 스튜디오에서 키를 저장하거나 Pro 모드를 이용하세요.', 'warning');
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    const profileBlock = buildUnifiedProfileBlock();

    const itemsToRun = queue.filter((q) => targetIds.includes(q.id));
    for (let i = 0; i < itemsToRun.length; i++) {
      if (controller.signal.aborted) break;
      const item = itemsToRun[i];

      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? {...q, status: 'processing', error: undefined} : q)),
      );

      try {
        const res = await analyzeSyllabusPdfViaApi({
          file: item.file,
          apiKey,
          model: geminiModel,
          profileBlock,
          targetSemester,
          signal: controller.signal,
        });
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? {...q, status: 'done', entries: res.entries, warnings: res.warnings}
              : q,
          ),
        );
      } catch (err) {
        if (controller.signal.aborted) {
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? {...q, status: 'cancelled'} : q)),
          );
          break;
        }
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? {
                  ...q,
                  status: 'error',
                  error: err instanceof Error ? err.message : '분석 실패',
                }
              : q,
          ),
        );
      }

      if (i < itemsToRun.length - 1 && !controller.signal.aborted) {
        await sleep(BATCH_QUEUE_DELAY_MS, controller.signal);
      }
    }

    abortRef.current = null;
    setIsRunning(false);
  };

  const handleStartBatch = () => {
    const ids = queue.filter((q) => q.status === 'pending' || q.status === 'cancelled').map((q) => q.id);
    if (!ids.length) return;
    void processQueueItems(ids);
  };

  const handleRetryOne = (id: string) => {
    if (isRunning) return;
    void processQueueItems([id]);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleApplyResults = () => {
    if (!completedEntries.length) return;
    const {addedCount, updatedCount} = upsertSyllabusEntries(completedEntries);
    setQueue((prev) => prev.filter((q) => q.status !== 'done'));
    showNotice(
      `API 분석 결과 반영 완료: 신규 ${addedCount}건 · 갱신 ${updatedCount}건`,
      'success',
    );
    onImported?.(addedCount + updatedCount);
  };

  return (
    <Card padding={4} variant="muted">
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <VStack gap={0.5}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text type="label" weight="bold" size="base">
                📄 PDF 직접 업로드 · 내장 Gemini API 배치 큐
              </Text>
              <Badge label={`모델: ${geminiModel}`} variant="info" />
            </HStack>
            <Text type="supporting" color="secondary" size="sm">
              파일당 최대 10MB · PDF 원본 바이너리는 브라우저에 저장하지 않고 분석 결과 JSON만 영구 보관합니다.
            </Text>
          </VStack>
        </HStack>

        {!apiKey && (
          <Banner
            status="warning"
            title="Gemini API 키가 아직 설정되지 않았습니다."
          >
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Text type="supporting" size="sm">
                API 키 없이도 외부 Gemini Pro 고정밀 모드를 바로 사용할 수 있습니다.
              </Text>
              <Button label="✨ Pro 모드로 전환" size="sm" variant="primary" onClick={onSwitchToPro} />
              <Button label="🤖 AI 스튜디오에서 키 설정 ↗" size="sm" onClick={() => navigateTo('ai')} />
            </HStack>
          </Banner>
        )}

        <div
          className={`os-syllabus-dropzone${isDragging ? ' is-dragging' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="강의계획서 PDF 파일 업로드 영역"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) enqueueFiles(e.dataTransfer.files);
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="os-sr-only-input"
            onChange={(e) => {
              if (e.target.files?.length) enqueueFiles(e.target.files);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
          />
          <VStack gap={1} align="center">
            <Text type="body" weight="bold" size="sm">
              여기에 세종대 강의계획서 PDF(1~15개+)를 끌어놓거나 클릭해서 선택하세요
            </Text>
            <Text type="supporting" color="secondary" size="sm">
              429 한도 방지 순차 처리 큐 (1건씩 처리 · 요청 간 1.5초 대기 · 실패 건 개별 재시도)
            </Text>
          </VStack>
        </div>

        {queue.length > 0 && (
          <VStack gap={2}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <HStack gap={1.5} wrap="wrap">
                <Badge label={`총 ${queue.length}건`} variant="neutral" />
                {doneCount > 0 && <Badge label={`성공 ${doneCount}`} variant="success" />}
                {errCount > 0 && <Badge label={`실패 ${errCount}`} variant="error" />}
                {pendingCount > 0 && <Badge label={`대기 ${pendingCount}`} variant="purple" />}
              </HStack>
              <HStack gap={1.5} wrap="wrap">
                {!isRunning ? (
                  <Button
                    label={`🚀 일괄 분석 시작 (${queue.filter((q) => q.status === 'pending' || q.status === 'cancelled').length}건)`}
                    size="sm"
                    variant="primary"
                    isDisabled={
                      !apiKey ||
                      queue.filter((q) => q.status === 'pending' || q.status === 'cancelled').length === 0
                    }
                    onClick={handleStartBatch}
                  />
                ) : (
                  <Button
                    label="⏹️ 진행 중단"
                    size="sm"
                    variant="destructive"
                    onClick={handleCancel}
                  />
                )}
                <Button
                  label="목록 비우기"
                  size="sm"
                  variant="ghost"
                  isDisabled={isRunning}
                  onClick={() => setQueue([])}
                />
              </HStack>
            </HStack>

            {(isRunning || processedCount > 0) && (
              <ProgressBar
                label="PDF 배치 분석 진행률"
                value={processedCount}
                max={queue.length}
                hasValueLabel
                formatValueLabel={(v, m) => `${v} / ${m}건`}
                variant={errCount > 0 && !isRunning ? 'warning' : 'accent'}
              />
            )}

            <VStack gap={1.5}>
              {queue.map((item) => {
                const statusBadge: readonly [
                  string,
                  'success' | 'purple' | 'error' | 'warning' | 'neutral',
                ] =
                  item.status === 'done'
                    ? ['완료', 'success']
                    : item.status === 'processing'
                      ? ['분석 중', 'purple']
                      : item.status === 'error'
                        ? ['실패', 'error']
                        : item.status === 'cancelled'
                          ? ['중단됨', 'warning']
                          : ['대기', 'neutral'];
                const mb = (item.file.size / (1024 * 1024)).toFixed(2);
                const firstEntry = item.entries?.[0];

                return (
                  <Card key={item.id} padding={2}>
                    <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                      <VStack gap={0.5}>
                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                          <Badge label={statusBadge[0]} variant={statusBadge[1]} />
                          <Text type="body" size="sm" weight="bold">
                            {item.file.name}
                          </Text>
                          <Text type="supporting" color="secondary" size="sm">
                            ({mb}MB)
                          </Text>
                        </HStack>
                        {firstEntry && (
                          <Text type="supporting" color="secondary" size="sm">
                            → {firstEntry.courseName} · {firstEntry.professorName} ({firstEntry.sourceSemester}) · Fit {firstEntry.profileFit.fitScore}점
                          </Text>
                        )}
                        {item.error && (
                          <Text type="supporting" size="sm">
                            ⚠️ {item.error}
                          </Text>
                        )}
                      </VStack>
                      <HStack gap={1}>
                        {item.status === 'error' && (
                          <Button
                            label="🔁 재시도"
                            size="sm"
                            isDisabled={isRunning || !apiKey}
                            onClick={() => handleRetryOne(item.id)}
                          />
                        )}
                        <Button
                          label="✕"
                          size="sm"
                          variant="ghost"
                          isDisabled={isRunning && item.status === 'processing'}
                          onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                        />
                      </HStack>
                    </HStack>
                  </Card>
                );
              })}
            </VStack>
          </VStack>
        )}

        {mergePreview && (
          <Banner
            status="success"
            title={`분석 완료 ${completedEntries.length}건 반영 대기 (신규 ${mergePreview.addedCount} · 기존 갱신 ${mergePreview.updatedCount})`}
          >
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text type="supporting" size="sm">
                기존 교수님 갱신 시 메모·후기·선행학습 체크 상태는 자동 보존됩니다.
              </Text>
              <Button
                label={`✅ 분석 결과 일괄 반영 (${completedEntries.length}건)`}
                size="sm"
                variant="primary"
                onClick={handleApplyResults}
              />
            </HStack>
          </Banner>
        )}
      </VStack>
    </Card>
  );
}
