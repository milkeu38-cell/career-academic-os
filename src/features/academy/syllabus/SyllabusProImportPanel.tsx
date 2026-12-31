import {useMemo, useState} from 'react';
import {Icon} from '../../../components/ui/Icon';
import {
  parseSyllabusImportJson,
  previewAndMergeSyllabi,
} from '../../../core/syllabusEngine';
import {buildBatchSyllabusPrompt} from '../../../core/syllabusPrompts';
import {copyToClipboard} from '../../../core/utils';
import {
  useAcademicActions,
  useAcademicState,
  useUiActions,
  useUnifiedProfileBlock,
} from '../../../state/CareerOsContext';
import type {SyllabusAnalysisEntry} from '../../../types/domain';

interface SyllabusProImportPanelProps {
  targetSemester: string;
  onImported?: (count: number) => void;
}

export function SyllabusProImportPanel({
  targetSemester,
  onImported,
}: SyllabusProImportPanelProps) {
  const {syllabusAnalyses} = useAcademicState();
  const {upsertSyllabusEntries} = useAcademicActions();
  const {showNotice} = useUiActions();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  const [rawJson, setRawJson] = useState('');

  const batchPrompt = useMemo(
    () =>
      buildBatchSyllabusPrompt({
        profileBlock: buildUnifiedProfileBlock(),
        targetSemester,
      }),
    [buildUnifiedProfileBlock, targetSemester],
  );

  const parseState = useMemo(() => {
    const trimmed = rawJson.trim();
    if (!trimmed) {
      return {
        entries: [] as SyllabusAnalysisEntry[],
        warnings: [] as string[],
        error: '',
        mergePreview: null,
      };
    }
    try {
      const parsed = parseSyllabusImportJson(trimmed, {
        targetSemester,
        analysisSource: 'external-pro',
      });
      const mergePreview = previewAndMergeSyllabi(syllabusAnalyses, parsed.entries);
      return {
        entries: parsed.entries,
        warnings: parsed.warnings,
        error: '',
        mergePreview,
      };
    } catch (err) {
      return {
        entries: [] as SyllabusAnalysisEntry[],
        warnings: [] as string[],
        error: err instanceof Error ? err.message : 'JSON 파싱 오류',
        mergePreview: null,
      };
    }
  }, [rawJson, targetSemester, syllabusAnalyses]);

  const handleCopyPrompt = async () => {
    const ok = await copyToClipboard(batchPrompt);
    showNotice(
      ok
        ? 'Gemini Pro용 PDF 일괄 분석 프롬프트를 복사했습니다.'
        : '클립보드 복사에 실패했습니다.',
      ok ? 'success' : 'error',
    );
  };

  const handleApply = () => {
    if (!parseState.entries.length) return;
    const {addedCount, updatedCount} = upsertSyllabusEntries(parseState.entries);
    setRawJson('');
    showNotice(
      `반영 완료: 신규 ${addedCount}건 · 기존 갱신 ${updatedCount}건 (메모/후기/체크 보존)`,
      'success',
    );
    onImported?.(addedCount + updatedCount);
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
        <span className="os-meta-line-wrap">
          1) 프롬프트 복사 -&gt; 2) 외부 Gemini Pro에 PDF 1~10개 첨부 실행 -&gt; 3) 응답 JSON 붙여넣기
        </span>
        <button type="button" className="os-btn is-xs is-primary" onClick={handleCopyPrompt}>
          <Icon name="copy" size={12} />
          <span>PDF 일괄 프롬프트 복사</span>
        </button>
      </div>

      <details className="os-quiet-details">
        <summary>
          <Icon name="fileText" size={12} />
          <span>프롬프트 전문 미리보기</span>
        </summary>
        <pre
          className="os-pre-wrap"
          style={{
            marginTop: '8px',
            padding: '10px',
            borderRadius: 'var(--os-r-sm)',
            background: 'var(--os-bg-elevated)',
            border: '1px solid var(--os-border-hairline)',
            fontSize: '0.74rem',
            color: 'var(--os-ink-secondary)',
            maxHeight: '180px',
            overflowY: 'auto',
          }}
        >
          {batchPrompt}
        </pre>
      </details>

      <textarea
        rows={5}
        className="os-textarea"
        value={rawJson}
        onChange={(e) => setRawJson(e.target.value)}
        placeholder="Gemini Pro 응답 JSON을 붙여넣으세요 (단일 객체 또는 배열, 코드블록 자동 추출)."
        aria-label="Gemini Pro 강의계획서 응답 JSON"
      />

      {parseState.error && (
        <div className="os-prov-block" data-kind="minority" style={{borderLeftColor: 'var(--os-danger)'}}>
          <span className="os-prov-label" style={{color: 'var(--os-danger)'}}>JSON 해석 오류</span>
          <span style={{fontSize: '0.78rem'}}>{parseState.error}</span>
        </div>
      )}

      {parseState.warnings.length > 0 && (
        <div className="os-prov-block" data-kind="minority">
          <span className="os-prov-label">확인 필요 ({parseState.warnings.length}건)</span>
          {parseState.warnings.map((w, i) => (
            <span key={i} style={{fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>• {w}</span>
          ))}
        </div>
      )}

      {parseState.mergePreview && (
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
            <span className="os-meta-line-wrap os-num">
              신규 <strong style={{color: 'var(--os-success)'}}>{parseState.mergePreview.addedCount}</strong>건 · 갱신{' '}
              <strong style={{color: 'var(--os-accent)'}}>{parseState.mergePreview.updatedCount}</strong>건
            </span>
            <div style={{display: 'flex', gap: '6px'}}>
              <button type="button" className="os-btn is-xs is-ghost" onClick={() => setRawJson('')}>
                비우기
              </button>
              <button type="button" className="os-btn is-xs is-primary" onClick={handleApply}>
                <Icon name="check" size={12} />
                <span>일괄 반영 ({parseState.entries.length}건)</span>
              </button>
            </div>
          </div>

          <div className="os-table-scroll">
            <table className="os-raw-table">
              <thead>
                <tr>
                  <th>구분</th>
                  <th>과목명</th>
                  <th>교수님</th>
                  <th>자동 매칭</th>
                  <th>학기</th>
                  <th>보존 항목</th>
                </tr>
              </thead>
              <tbody>
                {parseState.mergePreview.previewItems.map((it) => (
                  <tr key={it.matchKey}>
                    <td>
                      <span className="os-tag" data-tone={it.action === 'add' ? 'success' : 'accent'}>
                        {it.action === 'add' ? '신규' : '갱신'}
                      </span>
                    </td>
                    <td style={{fontWeight: 600}}>{it.courseName}</td>
                    <td>{it.professorName}</td>
                    <td className="os-meta-line">
                      {it.matchedCourseId ? '98과목 연동' : it.courseCategory}
                      {it.matchedLabId ? ' · 연구실 연동' : ''}
                    </td>
                    <td className="os-num">
                      {it.sourceSemester}
                      {it.isReferenceOnly ? ' (참고)' : ''}
                    </td>
                    <td className="os-meta-line">
                      {it.action === 'update'
                        ? [
                            it.preservedReview ? '후기' : '',
                            it.preservedMemo ? '메모' : '',
                            it.preservedChecklistDone > 0 ? `체크 ${it.preservedChecklistDone}건` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ') || '갱신'
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
