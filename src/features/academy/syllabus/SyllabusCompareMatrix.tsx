import {Icon} from '../../../components/ui/Icon';
import {StatusDot, type StatusDotTone} from '../../../components/ui/Primitives';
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

function getPriorityTone(priority: string): StatusDotTone {
  if (priority === '1순위') return 'success';
  if (priority === '후보') return 'accent';
  if (priority === '보류') return 'warning';
  if (priority === '회피') return 'danger';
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
            <th>
              <span className="os-prov-tag" data-kind="fact">[PDF 팩트]</span> 학기 · 평가 · 교재
            </th>
            <th style={{textAlign: 'right'}}>Fit</th>
            <th>
              <span className="os-prov-tag" data-kind="ai">[AI 추론]</span> 코 / 수 / 소
            </th>
            <th>
              <span className="os-prov-tag" data-kind="consensus">[다수 합의]</span> 후기 요약
            </th>
            <th style={{textAlign: 'right'}}>선행</th>
            <th style={{textAlign: 'center'}}>상세</th>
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
                  <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
                    <StatusDot tone={getPriorityTone(entry.userMeta.priority)} size={6} />
                    <strong style={{color: 'var(--os-ink-primary)'}}>{entry.professorName}</strong>
                    {entry.section && entry.section !== '미기재' && (
                      <span className="os-meta-line os-num">({entry.section})</span>
                    )}
                    <span className="os-mono-tag">{entry.userMeta.priority}</span>
                    {entry.matchedLabId && (
                      <button
                        type="button"
                        className="os-btn is-xs is-ghost"
                        onClick={() => onOpenLab(entry.matchedLabId as string)}
                      >
                        <Icon name="microscope" size={11} />
                        <span>연구실</span>
                      </button>
                    )}
                  </div>
                </td>
                <td>
                  <div className="os-prov-block" data-kind="fact" style={{padding: '4px 8px'}}>
                    <span className="os-meta-line-wrap os-num" style={{color: 'var(--os-ink-body)'}}>
                      {entry.sourceSemester}
                      {entry.isReferenceOnly ? ' 참고본' : ''} · {formatEvaluationSummary(entry.facts.evaluation)}
                    </span>
                    <span className="os-meta-line">
                      {entry.facts.textbooks[0] || '교재 미기재'}
                      {entry.facts.textbooks.length > 1 ? ` 외 ${entry.facts.textbooks.length - 1}권` : ''}
                    </span>
                  </div>
                </td>
                <td className="os-num" style={{textAlign: 'right', fontWeight: 700}}>
                  <span
                    className="os-tag os-num"
                    data-tone={
                      entry.profileFit.fitScore >= 80
                        ? 'success'
                        : entry.profileFit.fitScore >= 60
                          ? 'info'
                          : 'danger'
                    }
                  >
                    {entry.profileFit.fitScore}
                  </span>
                </td>
                <td>
                  <div className="os-prov-block" data-kind="ai" style={{padding: '4px 8px'}}>
                    <span style={{fontSize: '12.5px', color: 'var(--os-ink-body)', whiteSpace: 'nowrap'}}>
                      코:{entry.profileFit.codingLoad.level} · 수:{entry.profileFit.mathLoad.level} · 소:{entry.profileFit.communicationFit.level}
                    </span>
                  </div>
                </td>
                <td>
                  <div
                    className="os-prov-block"
                    data-kind={syn ? 'consensus' : 'fact'}
                    style={{padding: '4px 8px'}}
                  >
                    <span style={{fontSize: '0.76rem', color: 'var(--os-ink-secondary)'}}>
                      {syn && (
                        <span className="os-mono-tag" style={{marginRight: '5px'}}>
                          {syn.confidence === '높음' ? '신뢰 높음' : syn.confidence === '보통' ? '신뢰 보통' : '표본적음'}
                        </span>
                      )}
                      {consensusSummary}
                    </span>
                    {syn && syn.minorityOrOutdatedClaims.length > 0 && (
                      <div style={{display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px'}}>
                        <span className="os-prov-tag" data-kind="minority">[소수 의견]</span>
                        <span className="os-meta-line" style={{color: 'var(--os-warning)'}}>
                          {syn.minorityOrOutdatedClaims.length}건 격리
                        </span>
                      </div>
                    )}
                  </div>
                </td>
                <td className="os-num" style={{textAlign: 'right', whiteSpace: 'nowrap', fontSize: '0.76rem'}}>
                  {prog.total > 0 ? `${prog.done}/${prog.total}` : '-'}
                </td>
                <td style={{textAlign: 'center'}}>
                  <button
                    type="button"
                    className="os-btn is-xs"
                    onClick={() => onSelectDetail(entry.id)}
                  >
                    상세
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
