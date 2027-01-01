import {useMemo, useRef, useState} from 'react';
import {Icon} from '../../../components/ui/Icon';
import {SegmentedControl, StatusDot, type StatusDotTone} from '../../../components/ui/Primitives';
import {
  DEFAULT_GEMINI_MODEL,
  HIGH_PRECISION_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
} from '../../../core/geminiClient';
import {
  BATCH_QUEUE_DELAY_MS,
  analyzeSyllabusPdfViaApi,
  validatePdfFile,
} from '../../../core/syllabusApi';
import {previewAndMergeSyllabi} from '../../../core/syllabusEngine';
import {
  useAcademicActions,
  useAcademicState,
  usePortfolioActions,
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
  const {setGeminiModel} = usePortfolioActions();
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
  const processedCount = doneCount + errCount;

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
    if (rejected.length) showNotice(rejected.slice(0, 2).join(' / '), 'warning');
  };

  const processQueueItems = async (targetIds: string[]) => {
    if (!apiKey.trim()) {
      showNotice('Gemini API 키가 설정되지 않았습니다. AI 탭에서 저장하거나 Pro 모드를 이용하세요.', 'warning');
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
    const ids = queue
      .filter((q) => q.status === 'pending' || q.status === 'cancelled')
      .map((q) => q.id);
    if (!ids.length) return;
    void processQueueItems(ids);
  };

  const handleRetryOne = (id: string) => {
    if (isRunning) return;
    void processQueueItems([id]);
  };

  const handleApplyResults = () => {
    if (!completedEntries.length) return;
    const {addedCount, updatedCount} = upsertSyllabusEntries(completedEntries);
    setQueue((prev) => prev.filter((q) => q.status !== 'done'));
    showNotice(`API 분석 결과 반영 완료: 신규 ${addedCount}건 · 갱신 ${updatedCount}건`, 'success');
    onImported?.(addedCount + updatedCount);
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
        <span className="os-meta-line-wrap">
          파일당 최대 10MB · PDF 원본은 저장하지 않고 분석 결과 JSON만 보관합니다 · 실패 시 자동 폴백
        </span>
        <SegmentedControl
          ariaLabel="강의계획서 API 모델 선택"
          size="sm"
          value={
            geminiModel === HIGH_PRECISION_GEMINI_MODEL
              ? HIGH_PRECISION_GEMINI_MODEL
              : DEFAULT_GEMINI_MODEL
          }
          onChange={(m) => setGeminiModel(m)}
          options={PRESET_GEMINI_MODELS.map((p) => ({
            value: p.id,
            label: p.shortLabel,
          }))}
        />
      </div>

      {!apiKey && (
        <div className="os-prov-block" data-kind="minority">
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
            <span style={{fontSize: '0.79rem', color: 'var(--os-ink-primary)'}}>
              Gemini API 키 미등록 — 키 없이 Pro 정밀 모드를 바로 사용할 수 있습니다.
            </span>
            <div style={{display: 'flex', gap: '6px'}}>
              <button type="button" className="os-btn is-xs is-primary" onClick={onSwitchToPro}>
                Pro 모드 전환
              </button>
              <button type="button" className="os-btn is-xs" onClick={() => navigateTo('ai')}>
                AI 탭에서 키 설정
              </button>
            </div>
          </div>
        </div>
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
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px'}}>
          <Icon name="upload" size={18} />
          <span style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
            세종대 강의계획서 PDF(1~15개)를 끌어놓거나 클릭하여 선택
          </span>
          <span className="os-meta-line">429 방지 순차 큐 (요청 간 1.5초 대기 · 실패 건 개별 재시도)</span>
        </div>
      </div>

      {queue.length > 0 && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
            <span className="os-meta-line os-num">
              총 {queue.length}건 · 완료 {doneCount} · 실패 {errCount}
            </span>
            <div style={{display: 'flex', gap: '6px'}}>
              {!isRunning ? (
                <button
                  type="button"
                  className="os-btn is-xs is-primary"
                  disabled={
                    !apiKey ||
                    queue.filter((q) => q.status === 'pending' || q.status === 'cancelled').length === 0
                  }
                  onClick={handleStartBatch}
                >
                  <Icon name="zap" size={12} />
                  <span>일괄 분석 시작</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="os-btn is-xs is-danger"
                  onClick={() => abortRef.current?.abort()}
                >
                  <Icon name="square" size={11} />
                  <span>중단</span>
                </button>
              )}
              <button
                type="button"
                className="os-btn is-xs is-ghost"
                disabled={isRunning}
                onClick={() => setQueue([])}
              >
                비우기
              </button>
            </div>
          </div>

          {(isRunning || processedCount > 0) && (
            <div style={{height: '3px', background: 'var(--os-bg-active)', borderRadius: '999px', overflow: 'hidden'}}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.round((processedCount / Math.max(queue.length, 1)) * 100)}%`,
                  background: errCount > 0 && !isRunning ? 'var(--os-warning)' : 'var(--os-accent)',
                }}
              />
            </div>
          )}

          <div className="os-list-rows" style={{border: '1px solid var(--os-border-hairline)', borderRadius: 'var(--os-r-md)'}}>
            {queue.map((item) => {
              const tone: StatusDotTone =
                item.status === 'done'
                  ? 'success'
                  : item.status === 'processing'
                    ? 'accent'
                    : item.status === 'error'
                      ? 'danger'
                      : item.status === 'cancelled'
                        ? 'warning'
                        : 'neutral';
              const mb = (item.file.size / (1024 * 1024)).toFixed(2);
              const firstEntry = item.entries?.[0];

              return (
                <div key={item.id} className="os-list-row" style={{padding: '8px 12px'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1}}>
                    <StatusDot tone={tone} pulse={item.status === 'processing'} size={6} />
                    <div style={{minWidth: 0}}>
                      <div style={{fontSize: '0.81rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                        {item.file.name} <span className="os-meta-line os-num">({mb}MB)</span>
                      </div>
                      {firstEntry && (
                        <div className="os-meta-line os-num">
                          {firstEntry.courseName} · {firstEntry.professorName} ({firstEntry.sourceSemester}) · Fit {firstEntry.profileFit.fitScore}
                        </div>
                      )}
                      {item.error && (
                        <div className="os-meta-line" style={{color: 'var(--os-danger)'}}>
                          {item.error}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{display: 'flex', gap: '4px', flexShrink: 0}}>
                    {item.status === 'error' && (
                      <button
                        type="button"
                        className="os-btn is-xs"
                        disabled={isRunning || !apiKey}
                        onClick={() => handleRetryOne(item.id)}
                      >
                        <Icon name="refresh" size={11} />
                        <span>재시도</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="os-btn is-xs is-ghost is-icon"
                      disabled={isRunning && item.status === 'processing'}
                      aria-label="대기열에서 제거"
                      onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mergePreview && (
        <div className="os-prov-block" data-kind="consensus">
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
            <span className="os-num" style={{fontSize: '0.8rem', fontWeight: 600}}>
              분석 완료 {completedEntries.length}건 반영 대기 (신규 {mergePreview.addedCount} · 갱신 {mergePreview.updatedCount})
            </span>
            <button type="button" className="os-btn is-xs is-primary" onClick={handleApplyResults}>
              <Icon name="check" size={12} />
              <span>일괄 반영</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
