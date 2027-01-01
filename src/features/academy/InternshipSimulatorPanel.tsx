import {useMemo} from 'react';
import {Icon} from '../../components/ui/Icon';
import {
  PopoverMenu,
  SegmentedControl,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
import {safeUrl} from '../../core/utils';
import {GRAD_RULES_ACADEMIC_25} from '../../data/curriculum_25';
import {
  useAcademicActions,
  useAcademicState,
  useUiActions,
} from '../../state/CareerOsContext';
import type {InternshipChannel, InternshipDurationType} from '../../types/domain';
import {
  EXTERNAL_INTERN_FOUR_CHECKS,
  INTERNSHIP_DURATION_PRESETS,
  INTERNSHIP_MAX_TOTAL_CREDITS,
  INTERNSHIP_SEMESTER_OPTIONS,
  INTERN_MIN_STIPEND_75_PCT_2027,
  MIN_WAGE_HOURLY_2027,
  MIN_WAGE_MONTHLY_2027,
  POLICY_TIP_2027_FIRST_CAREER,
  simulateInternshipImpact,
} from '../../utils/internshipEngine';

export function InternshipSimulatorPanel() {
  const {allCourses, grades, simConfig, academicMeta, internshipPlan} = useAcademicState();
  const {updateInternshipPlan, addCustomCourse} = useAcademicActions();
  const {setAcademySubTab, showNotice} = useUiActions();

  const sim = useMemo(
    () =>
      simulateInternshipImpact({
        plan: internshipPlan,
        allCourses,
        grades,
        simConfig,
        academicMeta,
      }),
    [internshipPlan, allCourses, grades, simConfig, academicMeta],
  );

  const handleSelectDuration = (durationType: InternshipDurationType) => {
    const preset = INTERNSHIP_DURATION_PRESETS.find((p) => p.durationType === durationType);
    if (!preset) return;
    const nextPatch: Partial<typeof internshipPlan> = {
      durationType: preset.durationType,
      credits: preset.credits,
    };
    if (preset.isRegularSemester && /하계|동계/.test(internshipPlan.targetSemester)) {
      nextPatch.targetSemester = '2028-2';
    } else if (!preset.isRegularSemester && !/하계|동계/.test(internshipPlan.targetSemester)) {
      nextPatch.targetSemester = '2028-하계';
    }
    updateInternshipPlan(nextPatch);
  };

  const handleAddAsCustomCourse = () => {
    const courseName = internshipPlan.companyName.trim()
      ? `[현장실습] ${internshipPlan.companyName.trim()} (${sim.preset.label})`
      : `[현장실습] 표준현장실습 ${sim.preset.label}`;
    addCustomCourse({
      sem: sim.mappedSimSemester,
      academicType: 'majorElec',
      abeekCat: 'major',
      cat: 'major',
      name: courseName,
      credits: sim.plannedInternshipCredits,
      tip: `표준현장실습 시뮬레이터 등록 (${internshipPlan.targetSemester} · 전선 인정)`,
    });
    showNotice(
      `"${courseName}" 과목을 교과목(${sim.mappedSimSemester})에 추가했습니다.`,
      'success',
    );
  };

  const riskTone: StatusDotTone =
    sim.graduationRisk === 'danger'
      ? 'danger'
      : sim.graduationRisk === 'caution'
        ? 'warning'
        : 'success';

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
      {/* Top Compact Header & External Links */}
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
          <span className="os-panel-title">
            <Icon name="building" size={14} />
            현장실습 · 인턴 학점인정 시뮬레이터
          </span>
          <span className="os-meta-line os-num">최대 {INTERNSHIP_MAX_TOTAL_CREDITS}학점 · 3~4학년 적기</span>
          <PopoverMenu
            ariaLabel="2027 정책 팁"
            align="start"
            width={300}
            trigger={({toggle, isOpen, triggerId, menuId}) => (
              <button
                id={triggerId}
                type="button"
                className="os-btn is-xs is-ghost is-icon"
                aria-expanded={isOpen}
                aria-controls={menuId}
                aria-label="현장실습 정책 안내"
                onClick={toggle}
              >
                <Icon name="helpCircle" size={13} />
              </button>
            )}
          >
            <div style={{padding: '8px 10px', fontSize: '0.76rem', color: 'var(--os-ink-secondary)', display: 'flex', flexDirection: 'column', gap: '5px'}}>
              <strong style={{color: 'var(--os-ink-primary)'}}>{POLICY_TIP_2027_FIRST_CAREER.title}</strong>
              <span>{POLICY_TIP_2027_FIRST_CAREER.summary}</span>
              <span className="os-meta-line-wrap">{POLICY_TIP_2027_FIRST_CAREER.tags.join(' · ')}</span>
            </div>
          </PopoverMenu>
        </div>

        <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}} className="os-no-print">
          <a
            href={safeUrl('https://udream.sejong.ac.kr/')}
            target="_blank"
            rel="noopener noreferrer"
            className="os-btn is-xs"
          >
            <span>세종 유드림</span>
            <Icon name="externalLink" size={11} />
          </a>
          <a
            href={safeUrl('https://yw.work24.go.kr/main.do')}
            target="_blank"
            rel="noopener noreferrer"
            className="os-btn is-xs"
          >
            <span>미래내일 일경험</span>
            <Icon name="externalLink" size={11} />
          </a>
        </div>
      </div>

      {/* 4-Column Floating Carbon Verdict & Impact Strip */}
      <div className="os-kpi-strip">
        <div className="os-kpi-cell" style={{cursor: 'default'}}>
          <span className="os-kpi-label">
            <StatusDot tone={sim.exceedsMaxCredits ? 'danger' : 'accent'} size={6} />
            누적 현장실습 학점
          </span>
          <div className="os-kpi-val os-num" data-tone={sim.exceedsMaxCredits ? 'danger' : undefined}>
            <span>{sim.cumulativeInternshipCredits}</span>
            <span className="os-kpi-denom">/ {INTERNSHIP_MAX_TOTAL_CREDITS}</span>
          </div>
          <span className="os-kpi-sub os-num">
            기존 {sim.priorInternshipCredits} + 계획 {sim.plannedInternshipCredits} · 잔여 {sim.remainingCreditCap}
          </span>
        </div>

        <div className="os-kpi-cell" style={{cursor: 'default'}}>
          <span className="os-kpi-label">
            <StatusDot tone={sim.projectedTotalWithPlan >= GRAD_RULES_ACADEMIC_25.total ? 'success' : 'info'} size={6} />
            예상 총 졸업학점
          </span>
          <div
            className="os-kpi-val os-num"
            data-tone={sim.projectedTotalWithPlan >= GRAD_RULES_ACADEMIC_25.total ? 'success' : 'info'}
          >
            <span>{sim.projectedTotalWithPlan}</span>
            <span className="os-kpi-denom">/ {GRAD_RULES_ACADEMIC_25.total}</span>
          </div>
          <span className="os-kpi-sub os-num">
            기존 예정포함 {sim.baseTotalWithPlan}
            {sim.displacedCredits > 0 ? ` (정규 대체 -${sim.displacedCredits})` : ''}
          </span>
        </div>

        <div className="os-kpi-cell" style={{cursor: 'default'}}>
          <span className="os-kpi-label">
            <StatusDot tone={sim.projectedMajorElecWithPlan >= GRAD_RULES_ACADEMIC_25.majorElec ? 'success' : 'info'} size={6} />
            전공선택 반영
          </span>
          <div
            className="os-kpi-val os-num"
            data-tone={sim.projectedMajorElecWithPlan >= GRAD_RULES_ACADEMIC_25.majorElec ? 'success' : 'info'}
          >
            <span>{sim.projectedMajorElecWithPlan}</span>
            <span className="os-kpi-denom">/ {GRAD_RULES_ACADEMIC_25.majorElec}</span>
          </div>
          <span className="os-kpi-sub os-num">기존 {sim.baseMajorElecWithPlan}학점 -&gt; 전선 인정</span>
        </div>

        <div className="os-kpi-cell" style={{cursor: 'default'}}>
          <span className="os-kpi-label">
            <StatusDot tone={riskTone} size={6} />
            2030.02 졸업 판정
          </span>
          <div
            className="os-kpi-val"
            style={{fontSize: '20px'}}
            data-tone={
              sim.graduationRisk === 'safe'
                ? 'success'
                : sim.graduationRisk === 'caution'
                  ? 'warning'
                  : 'danger'
            }
          >
            {sim.graduationRisk === 'safe'
              ? '안전'
              : sim.graduationRisk === 'caution'
                ? '주의'
                : '경고'}
          </div>
          <span className="os-kpi-sub">{sim.graduationRiskLabel}</span>
        </div>
      </div>

      {/* Primary ABEEK Critical Path Verdict Banner */}
      <div className="os-verdict-banner" data-risk={sim.graduationRisk}>
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
            <span
              className="os-tag"
              data-tone={
                sim.graduationRisk === 'safe'
                  ? 'success'
                  : sim.graduationRisk === 'caution'
                    ? 'warning'
                    : 'danger'
              }
            >
              {sim.graduationRisk === 'safe'
                ? '판정: 안전'
                : sim.graduationRisk === 'caution'
                  ? '판정: 주의'
                  : '판정: 경고'}
            </span>
            <span className="os-verdict-title">
              {internshipPlan.targetSemester} · {sim.preset.label} — {sim.graduationRiskLabel}
            </span>
          </div>
          <div style={{display: 'flex', gap: '6px'}} className="os-no-print">
            <button
              type="button"
              className="os-btn is-xs"
              onClick={() => setAcademySubTab('simulator')}
            >
              <span>시뮬레이터 조정</span>
              <Icon name="arrowRight" size={11} />
            </button>
            <button
              type="button"
              className="os-btn is-xs is-primary"
              onClick={handleAddAsCustomCourse}
            >
              <Icon name="plus" size={11} />
              <span>커스텀 과목 추가</span>
            </button>
          </div>
        </div>
        {sim.abeekDesignCriticalPathAlerts.map((msg, i) => (
          <span key={`ab-${i}`} style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>
            • {msg}
          </span>
        ))}
        {sim.courseConflictAlerts.map((msg, i) => (
          <span key={`cf-${i}`} style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>
            • {msg}
          </span>
        ))}
        {sim.abeekDesignCriticalPathAlerts.length === 0 &&
          sim.courseConflictAlerts.length === 0 && (
            <span style={{fontSize: '13px', color: 'var(--os-ink-body)'}}>
              ABEEK 설계 임계경로(기초3 -&gt; 요소2+ -&gt; 캡스톤3) 및 전필·MSC·실험과 충돌 없음.
            </span>
          )}
      </div>

      {/* Main 2-Column Split: Configuration + 4 Mandatory Checks */}
      <div className="os-req-matrix-grid">
        {/* Left: Plan Settings */}
        <div className="os-panel">
          <div className="os-panel-head">
            <span className="os-panel-title">
              <Icon name="sliders" size={14} />
              1. 실습 유형 · 학기 설정
            </span>
          </div>
          <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
            <SegmentedControl
              ariaLabel="현장실습 채널"
              size="sm"
              fullWidth
              value={internshipPlan.channel}
              onChange={(v) => updateInternshipPlan({channel: v as InternshipChannel})}
              options={[
                {value: 'campus_ipp', label: '교내 표준현장실습 (유드림·IPP)'},
                {value: 'external_self', label: '교외 개별 인턴 학점인정'},
              ]}
            />

            <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
              <span className="os-meta-line">실습 기간 · 인정 학점</span>
              <div className="os-grid-2">
                {INTERNSHIP_DURATION_PRESETS.map((preset) => {
                  const active = internshipPlan.durationType === preset.durationType;
                  return (
                    <button
                      key={preset.durationType}
                      type="button"
                      className={`os-btn${active ? ' is-active' : ''}`}
                      onClick={() => handleSelectDuration(preset.durationType)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <span className="os-meta-line-wrap">{sim.preset.description}</span>
            </div>

            <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--os-ink-muted)'}}>
              <span>목표 참여 학기</span>
              <select
                className="os-select-sm"
                value={internshipPlan.targetSemester}
                onChange={(e) => updateInternshipPlan({targetSemester: e.target.value})}
              >
                {INTERNSHIP_SEMESTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="os-grid-2">
              <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--os-ink-muted)'}}>
                <span>목표 기업명</span>
                <input
                  type="text"
                  className="os-input"
                  value={internshipPlan.companyName}
                  onChange={(e) => updateInternshipPlan({companyName: e.target.value})}
                  placeholder="예: 원익IPS / KTC / TI"
                />
              </label>
              <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--os-ink-muted)'}}>
                <span>목표 직무</span>
                <input
                  type="text"
                  className="os-input"
                  value={internshipPlan.roleTrack}
                  onChange={(e) => updateInternshipPlan({roleTrack: e.target.value})}
                  placeholder="예: B2B 기술영업 / CQE"
                />
              </label>
            </div>

            <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--os-ink-muted)'}}>
              <span>협약 · 준비 메모</span>
              <textarea
                rows={2}
                className="os-textarea"
                value={internshipPlan.memo}
                onChange={(e) => updateInternshipPlan({memo: e.target.value})}
                placeholder="유드림 마감일, 인사팀 협약 문의, 지도교수 상담 내역"
              />
            </label>
          </div>
        </div>

        {/* Right: 4 Mandatory External Intern Requirements Checklist */}
        <div className="os-panel">
          <div className="os-panel-head">
            <span className="os-panel-title">
              <Icon name="checkCircle" size={14} />
              2. 교외 인턴 학점인정 4대 필수 요건
            </span>
            <span className="os-panel-meta os-num">{sim.fourChecks.passedCount}/4 충족</span>
          </div>

          <div
            style={{
              padding: '8px 14px',
              borderBottom: '1px solid var(--os-border-hairline)',
              background: 'var(--os-bg-subtle)',
              fontSize: '0.75rem',
              color: 'var(--os-ink-secondary)',
            }}
          >
            <strong style={{color: 'var(--os-ink-primary)'}}>2027 실습지원비 하한:</strong>{' '}
            <span className="os-num">
              2027년 법정 최저임금(시급 {MIN_WAGE_HOURLY_2027.toLocaleString('ko-KR')}원 / 월{' '}
              {MIN_WAGE_MONTHLY_2027.toLocaleString('ko-KR')}원)의 75% = 월{' '}
              {INTERN_MIN_STIPEND_75_PCT_2027.toLocaleString('ko-KR')}원(약 168만 원) 이상
            </span>
          </div>

          <div className="os-list-rows">
            {EXTERNAL_INTERN_FOUR_CHECKS.map((def) => {
              const checked = internshipPlan.fourChecks[def.key];
              return (
                <div key={def.key} className="os-list-row" style={{alignItems: 'flex-start'}}>
                  <label style={{display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', flex: 1}}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateInternshipPlan({
                          fourChecks: {
                            ...internshipPlan.fourChecks,
                            [def.key]: e.target.checked,
                          },
                        })
                      }
                      style={{marginTop: '3px', accentColor: 'var(--os-accent)'}}
                    />
                    <div style={{minWidth: 0}}>
                      <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                        {def.order}. {def.title}
                      </div>
                      <div className="os-meta-line-wrap" style={{marginTop: '2px'}}>
                        {def.detail}
                      </div>
                    </div>
                  </label>
                  <StatusDot tone={checked ? 'success' : 'warning'} size={6} />
                </div>
              );
            })}
          </div>

          <div className="os-panel-pad" style={{borderTop: '1px solid var(--os-border-hairline)'}}>
            <div
              className="os-prov-block"
              data-kind={sim.fourChecks.allPassed ? 'consensus' : 'minority'}
            >
              <span className="os-prov-label">{sim.fourChecks.verdict}</span>
              {sim.fourChecks.allPassed ? (
                <span style={{fontSize: '0.78rem', color: 'var(--os-ink-secondary)'}}>
                  최종 합격 직후 세종대 현장실습지원센터(유드림)에 3자 협약을 신청하세요.
                </span>
              ) : (
                sim.fourChecks.failedRisks.map((fr) => (
                  <span key={fr.key} style={{fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>
                    • <strong style={{color: 'var(--os-ink-primary)'}}>{fr.title}:</strong> {fr.failRisk}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Displaced Courses + Recommendations */}
      {(sim.displacedCourses.length > 0 || sim.recommendations.length > 0) && (
        <div className="os-panel">
          <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
            {sim.displacedCourses.length > 0 && (
              <div>
                <div style={{fontSize: '0.79rem', fontWeight: 600, color: 'var(--os-warning)', marginBottom: '6px'}}>
                  {sim.mappedSimSemester} 이관 필요 과목 ({sim.displacedCourses.length}과목 · {sim.displacedCredits}학점)
                </div>
                <div style={{display: 'flex', flexWrap: 'wrap', gap: '5px'}}>
                  {sim.displacedCourses.map((c) => (
                    <span
                      key={c.id}
                      className="os-tag os-num"
                      data-tone={c.designStep ? 'danger' : c.academicType === 'majorReq' || c.isLab ? 'warning' : undefined}
                    >
                      {c.name.split(' [')[0]} ({c.credits}
                      {c.designStep ? ` · 설계${c.designStep}` : c.isLab ? ' · 실험' : ''})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <details className="os-quiet-details">
              <summary>
                <Icon name="info" size={12} />
                <span>실행 권장 가이드 ({sim.recommendations.length}건)</span>
              </summary>
              <div style={{display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '6px', fontSize: '0.77rem', color: 'var(--os-ink-secondary)'}}>
                {sim.recommendations.map((rec, idx) => (
                  <span key={idx}>• {rec}</span>
                ))}
              </div>
            </details>
          </div>
        </div>
      )}
    </div>
  );
}
