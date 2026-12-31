import {useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {VStack} from '@astryxdesign/core/VStack';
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
        ? 'Gemini Pro용 PDF 일괄 분석 프롬프트를 복사했습니다. PDF 1~10개+와 함께 붙여넣으세요.'
        : '클립보드 복사에 실패했습니다.',
      ok ? 'success' : 'error',
    );
  };

  const handleApply = () => {
    if (!parseState.entries.length) return;
    const {addedCount, updatedCount} = upsertSyllabusEntries(parseState.entries);
    setRawJson('');
    showNotice(
      `반영 완료: 신규 등록 ${addedCount}건 · 기존 교수님 갱신 ${updatedCount}건 (메모/후기/체크 보존)`,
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
                ✨ 외부 Gemini Pro 고정밀 일괄 분석 (권장)
              </Text>
              <Badge label="API 키 불필요 · 1~10개+ PDF" variant="success" />
            </HStack>
            <Text type="supporting" color="secondary" size="sm">
              ① 프롬프트 복사 → ② Gemini Pro 웹 등에 PDF 1~N개 첨부 후 실행 → ③ 응답 JSON을 아래에 붙여넣으세요.
            </Text>
          </VStack>
          <Button
            label="📋 PDF 일괄 분석 프롬프트 복사"
            size="sm"
            variant="primary"
            onClick={handleCopyPrompt}
          />
        </HStack>

        <Collapsible
          defaultIsOpen={false}
          trigger={
            <Text type="supporting" weight="bold" size="sm">
              🔎 복사될 프롬프트 전문 미리보기 (3축 프로필·스키마 자동 주입)
            </Text>
          }
        >
          <Card padding={3}>
            <Text type="supporting" size="sm" className="os-pre-wrap">
              {batchPrompt}
            </Text>
          </Card>
        </Collapsible>

        <TextArea
          label="Gemini Pro 응답 JSON 붙여넣기 (단일 객체 {...} 또는 배열 [...] 모두 지원)"
          rows={6}
          value={rawJson}
          onChange={setRawJson}
          placeholder='여기에 Gemini Pro가 출력한 JSON 응답을 그대로 붙여넣으세요. 마크다운 코드블록이 섞여 있어도 자동 추출합니다.'
        />

        {parseState.error && (
          <Banner status="error" title="JSON 해석 오류">
            <Text type="supporting" size="sm">
              {parseState.error}
            </Text>
          </Banner>
        )}

        {parseState.warnings.length > 0 && (
          <Banner status="warning" title={`확인 필요 (${parseState.warnings.length}건)`}>
            <VStack gap={0.5}>
              {parseState.warnings.map((w, i) => (
                <Text key={i} type="supporting" size="sm">
                  • {w}
                </Text>
              ))}
            </VStack>
          </Banner>
        )}

        {parseState.mergePreview && (
          <Card padding={3}>
            <VStack gap={2}>
              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                <HStack gap={1.5} vAlign="center" wrap="wrap">
                  <Badge
                    label={`신규 등록 ${parseState.mergePreview.addedCount}건`}
                    variant="success"
                  />
                  <Badge
                    label={`기존 교수님 갱신 ${parseState.mergePreview.updatedCount}건`}
                    variant="purple"
                  />
                </HStack>
                <HStack gap={1.5}>
                  <Button
                    label="비우기"
                    size="sm"
                    variant="ghost"
                    onClick={() => setRawJson('')}
                  />
                  <Button
                    label={`✅ 일괄 반영 (${parseState.entries.length}건)`}
                    size="sm"
                    variant="primary"
                    onClick={handleApply}
                  />
                </HStack>
              </HStack>

              <div className="os-table-scroll">
                <table className="os-raw-table">
                  <thead>
                    <tr>
                      <th>구분</th>
                      <th>과목명</th>
                      <th>교수님</th>
                      <th>자동 매칭</th>
                      <th>기준 학기</th>
                      <th>보존 항목</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parseState.mergePreview.previewItems.map((it) => (
                      <tr key={it.matchKey}>
                        <td>
                          <Badge
                            label={it.action === 'add' ? '신규' : '갱신'}
                            variant={it.action === 'add' ? 'success' : 'purple'}
                          />
                        </td>
                        <td>
                          <Text type="body" size="sm" weight="bold">
                            {it.courseName}
                          </Text>
                        </td>
                        <td>{it.professorName}</td>
                        <td>
                          <div className="os-chip-row">
                            <Badge
                              label={it.matchedCourseId ? 'COURSES_25 연동' : it.courseCategory}
                              variant={it.matchedCourseId ? 'info' : 'neutral'}
                            />
                            {it.matchedLabId && <Badge label="🔬 연구실 연동" variant="teal" />}
                          </div>
                        </td>
                        <td>
                          <Badge
                            label={it.isReferenceOnly ? `${it.sourceSemester} 참고본` : it.sourceSemester}
                            variant={it.isReferenceOnly ? 'warning' : 'success'}
                          />
                        </td>
                        <td>
                          {it.action === 'update' ? (
                            <Text type="supporting" size="sm">
                              {[
                                it.preservedReview ? '후기' : '',
                                it.preservedMemo ? '메모' : '',
                                it.preservedChecklistDone > 0
                                  ? `체크 ${it.preservedChecklistDone}건`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') || '갱신 대상'}
                            </Text>
                          ) : (
                            <Text type="supporting" color="secondary" size="sm">
                              -
                            </Text>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </VStack>
          </Card>
        )}
      </VStack>
    </Card>
  );
}
