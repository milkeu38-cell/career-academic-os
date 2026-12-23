import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {
  formatEvaluationSummary,
  getChecklistProgress,
} from '../../../core/syllabusEngine';
import type {SyllabusAnalysisEntry} from '../../../types/domain';

interface SyllabusCompareMatrixProps {
  entries: SyllabusAnalysisEntry[];
  onSelectDetail: (entryId: string) => void;
  onOpenLab: (labId: string) => void;
}

function getPriorityVariant(priority: string): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  if (priority === '1순위') return 'success';
  if (priority === '후보') return 'info';
  if (priority === '보류') return 'warning';
  if (priority === '회피') return 'error';
  return 'neutral';
}

function getLoadVariant(level: string): 'success' | 'warning' | 'error' | 'neutral' {
  if (level === '낮음' || level === '유리') return 'success';
  if (level === '높음') return 'error';
  if (level === '보통') return 'warning';
  return 'neutral';
}

export function SyllabusCompareMatrix({
  entries,
  onSelectDetail,
  onOpenLab,
}: SyllabusCompareMatrixProps) {
  return (
    <div className="os-table-scroll">
      <table className="os-raw-table">
        <thead>
          <tr>
            <th>교수님 · 분반</th>
            <th>기준 학기</th>
            <th style={{textAlign: 'center'}}>선호</th>
            <th style={{textAlign: 'center'}}>Fit</th>
            <th>3축 판정 (코 / 수 / 소)</th>
            <th>평가비율 (PDF)</th>
            <th>주교재</th>
            <th>에타 합의 요약</th>
            <th style={{textAlign: 'center'}}>선행 진척</th>
            <th style={{textAlign: 'center'}}>보기</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const prog = getChecklistProgress(entry.aiInsights.preStudyChecklist);
            const syn = entry.reviewLayer.synthesis;
            const consensusSummary = syn
              ? syn.consensusPoints.length > 0
                ? syn.consensusPoints[0]
                : syn.integratedAdvice.slice(0, 48) || '분석 완료'
              : entry.reviewLayer.rawReviewsText.trim()
                ? '원문 저장됨 (미분석)'
                : '후기 없음';

            return (
              <tr key={entry.id}>
                <td>
                  <HStack gap={1} vAlign="center" wrap="wrap">
                    <Text type="body" size="sm" weight="bold">
                      {entry.professorName}
                    </Text>
                    {entry.section && entry.section !== '미기재' && (
                      <Text type="supporting" color="secondary" size="sm">
                        ({entry.section})
                      </Text>
                    )}
                    {entry.matchedLabId && (
                      <Button
                        label="🔬 연구실"
                        size="sm"
                        variant="ghost"
                        onClick={() => onOpenLab(entry.matchedLabId as string)}
                      />
                    )}
                  </HStack>
                </td>
                <td>
                  <Badge
                    label={entry.isReferenceOnly ? `${entry.sourceSemester} 참고본` : entry.sourceSemester}
                    variant={entry.isReferenceOnly ? 'warning' : 'success'}
                  />
                </td>
                <td style={{textAlign: 'center'}}>
                  <Badge
                    label={entry.userMeta.priority}
                    variant={getPriorityVariant(entry.userMeta.priority)}
                  />
                </td>
                <td style={{textAlign: 'center'}}>
                  <Badge
                    label={`${entry.profileFit.fitScore}점`}
                    variant={
                      entry.profileFit.fitScore >= 75
                        ? 'success'
                        : entry.profileFit.fitScore >= 55
                          ? 'info'
                          : 'error'
                    }
                  />
                </td>
                <td>
                  <div className="os-chip-row">
                    <Badge
                      label={`코:${entry.profileFit.codingLoad.level}`}
                      variant={getLoadVariant(entry.profileFit.codingLoad.level)}
                    />
                    <Badge
                      label={`수:${entry.profileFit.mathLoad.level}`}
                      variant={getLoadVariant(entry.profileFit.mathLoad.level)}
                    />
                    <Badge
                      label={`소:${entry.profileFit.communicationFit.level}`}
                      variant={getLoadVariant(entry.profileFit.communicationFit.level)}
                    />
                  </div>
                </td>
                <td>
                  <Text type="supporting" size="sm">
                    {formatEvaluationSummary(entry.facts.evaluation)}
                  </Text>
                </td>
                <td>
                  <Text type="supporting" size="sm">
                    {entry.facts.textbooks[0] || '미기재'}
                    {entry.facts.textbooks.length > 1 ? ` 외 ${entry.facts.textbooks.length - 1}권` : ''}
                  </Text>
                </td>
                <td>
                  <Text type="supporting" size="sm">
                    {syn && (
                      <Badge
                        label={syn.confidence === '높음' ? '신뢰 높음' : syn.confidence === '보통' ? '신뢰 보통' : '표본적음'}
                        variant={syn.confidence === '높음' ? 'success' : syn.confidence === '보통' ? 'info' : 'warning'}
                      />
                    )}{' '}
                    {consensusSummary}
                  </Text>
                </td>
                <td style={{textAlign: 'center'}}>
                  <Text type="supporting" size="sm" weight="bold">
                    {prog.total > 0 ? `${prog.done}/${prog.total} (${prog.pct}%)` : '-'}
                  </Text>
                </td>
                <td style={{textAlign: 'center'}}>
                  <Button
                    label="상세"
                    size="sm"
                    variant="primary"
                    onClick={() => onSelectDetail(entry.id)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
