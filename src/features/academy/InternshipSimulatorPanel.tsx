import {useMemo} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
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
    // Auto-align semester if user switches between vacation vs regular duration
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
      `"${courseName}" 과목을 교과목 목록(${sim.mappedSimSemester})에 추가했습니다. 수강예정(PLAN) 또는 P로 설정해 보세요.`,
      'success',
    );
  };

  const capPct = Math.min(
    100,
    Math.round((sim.cumulativeInternshipCredits / INTERNSHIP_MAX_TOTAL_CREDITS) * 100),
  );
  const riskBannerStatus =
    sim.graduationRisk === 'danger'
      ? 'error'
      : sim.graduationRisk === 'caution'
        ? 'warning'
        : 'success';

  return (
    <VStack gap={4}>
      {/* Header & 2027 Policy Tip Card */}
      <Card padding={5} elevation="low">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Heading level={2}>🏢 현장실습 · 인턴 학점인정 시뮬레이터</Heading>
                <Badge label="세종대 표준현장실습 · 최대 18학점" variant="purple" />
              </HStack>
              <Text type="supporting" color="secondary" size="sm">
                원칙 3~4학년(2028~2029 적기) 대상 · 교외 인턴 4대 필수 요건 진단 및 ABEEK 설계 임계경로(기초3→요소2+→캡스톤3) 충돌을 자동 검증합니다.
              </Text>
            </VStack>
            <HStack gap={1.5} wrap="wrap" className="os-no-print">
              <Button
                label="🌐 세종 유드림 ↗"
                size="sm"
                href={safeUrl('https://udream.sejong.ac.kr/')}
                target="_blank"
                rel="noopener noreferrer"
              />
              <Button
                label="💼 미래내일 일경험 ↗"
                size="sm"
                href={safeUrl('https://yw.work24.go.kr/main.do')}
                target="_blank"
                rel="noopener noreferrer"
              />
            </HStack>
          </HStack>

          <Banner status="info" title={`💡 ${POLICY_TIP_2027_FIRST_CAREER.title}`}>
            <VStack gap={1.5}>
              <Text type="supporting" size="sm">
                {POLICY_TIP_2027_FIRST_CAREER.summary}
              </Text>
              <div className="os-chip-row">
                {POLICY_TIP_2027_FIRST_CAREER.tags.map((t) => (
                  <Badge key={t} label={t} variant="teal" />
                ))}
              </div>
            </VStack>
          </Banner>
        </VStack>
      </Card>

      {/* Main Split: Configuration + 4-Check Checklist */}
      <div className="os-grid-2">
        {/* Left: Internship Plan Controls */}
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <Heading level={3}>1. 실습 유형 · 목표 학기 설정</Heading>

            <SegmentedControl
              label="현장실습 채널"
              size="sm"
              value={internshipPlan.channel}
              onChange={(v) => updateInternshipPlan({channel: v as InternshipChannel})}
            >
              <SegmentedControlItem value="campus_ipp" label="🏫 교내 표준현장실습 (유드림·IPP)" />
              <SegmentedControlItem value="external_self" label="🏢 교외 개별 인턴 학점인정" />
            </SegmentedControl>

            <VStack gap={1.5}>
              <Text type="label" weight="bold" size="sm">
                실습 기간 · 인정 학점 프리셋
              </Text>
              <div className="os-grid-2">
                {INTERNSHIP_DURATION_PRESETS.map((preset) => {
                  const active = internshipPlan.durationType === preset.durationType;
                  return (
                    <Button
                      key={preset.durationType}
                      label={preset.label}
                      size="sm"
                      variant={active ? 'primary' : 'secondary'}
                      onClick={() => handleSelectDuration(preset.durationType)}
                    />
                  );
                })}
              </div>
              <Text type="supporting" color="secondary" size="sm">
                {sim.preset.description}
              </Text>
            </VStack>

            <Selector
              label="목표 참여 학기 (2028~2029 3~4학년 적기)"
              size="sm"
              value={internshipPlan.targetSemester}
              onChange={(v) => v && updateInternshipPlan({targetSemester: v})}
              options={INTERNSHIP_SEMESTER_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
              }))}
            />

            <div className="os-grid-2">
              <TextInput
                label="목표 기업명 (선택)"
                size="sm"
                value={internshipPlan.companyName}
                onChange={(v) => updateInternshipPlan({companyName: v})}
                placeholder="예: 원익IPS / KTC / TI Korea"
              />
              <TextInput
                label="목표 직무 트랙"
                size="sm"
                value={internshipPlan.roleTrack}
                onChange={(v) => updateInternshipPlan({roleTrack: v})}
                placeholder="예: B2B 기술영업 / CQE / 장비 CS"
              />
            </div>

            <TextArea
              label="협약 · 준비 메모"
              rows={2}
              value={internshipPlan.memo}
              onChange={(v) => updateInternshipPlan({memo: v})}
              placeholder="유드림 신청 마감일, 기업 인사팀 협약 문의 내역, 지도교수 상담 메모 등"
            />
          </VStack>
        </Card>

        {/* Right: External Intern 4 Mandatory Requirements Self-Check */}
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Heading level={3}>2. 교외 인턴 학점인정 4대 필수 요건</Heading>
              <Badge
                label={`${sim.fourChecks.passedCount} / 4 충족`}
                variant={sim.fourChecks.allPassed ? 'success' : 'warning'}
              />
            </HStack>

            <Text type="supporting" color="secondary" size="sm">
              학교 밖(미래내일·자체 지원) 인턴을 학점으로 인정받으려면 아래 4대 요건을 모두 충족해야 합니다.
            </Text>

            <VStack gap={2}>
              {EXTERNAL_INTERN_FOUR_CHECKS.map((def) => {
                const checked = internshipPlan.fourChecks[def.key];
                return (
                  <Card
                    key={def.key}
                    padding={3}
                    variant={checked ? 'teal' : 'muted'}
                  >
                    <VStack gap={1}>
                      <CheckboxInput
                        size="sm"
                        label={`${def.order}) ${def.title}`}
                        value={checked}
                        onChange={(val) =>
                          updateInternshipPlan({
                            fourChecks: {
                              ...internshipPlan.fourChecks,
                              [def.key]: val,
                            },
                          })
                        }
                      />
                      <Text type="supporting" color="secondary" size="sm">
                        {def.detail}
                      </Text>
                    </VStack>
                  </Card>
                );
              })}
            </VStack>

            <Banner
              status={sim.fourChecks.allPassed ? 'success' : 'warning'}
              title={sim.fourChecks.verdict}
            >
              {sim.fourChecks.allPassed ? (
                <Text type="supporting" size="sm">
                  4대 필수 기준이 모두 확인되었습니다. 최종 합격 통보 직후 세종대 현장실습지원센터(유드림)에 3자 협약 절차를 개시하세요.
                </Text>
              ) : (
                <VStack gap={0.5}>
                  {sim.fourChecks.failedRisks.map((fr) => (
                    <Text key={fr.key} type="supporting" size="sm">
                      • <strong>{fr.title}:</strong> {fr.failRisk}
                    </Text>
                  ))}
                </VStack>
              )}
            </Banner>
          </VStack>
        </Card>
      </div>

      {/* Cross-Validation Dashboard with academicEngine */}
      <Card padding={5} elevation="low">
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <Heading level={3}>3. 학사 · ABEEK 설계 임계경로 교차 검증 결과</Heading>
              <Text type="supporting" color="secondary" size="sm">
                현재 이수·계획 과목 및 시간표 시뮬레이터 데이터와 대조해 2030.02 스트레이트 졸업 영향을 계산했습니다.
              </Text>
            </VStack>
            <HStack gap={1.5} wrap="wrap" className="os-no-print">
              <Button
                label="🗓️ 시간표 시뮬레이터에서 조정 ↗"
                size="sm"
                variant="primary"
                onClick={() => setAcademySubTab('simulator')}
              />
              <Button
                label="+ 커스텀 과목으로 추가"
                size="sm"
                onClick={handleAddAsCustomCourse}
              />
            </HStack>
          </HStack>

          {/* 4 KPI Summary Cards */}
          <div className="os-grid-4">
            <Card padding={3} variant={sim.exceedsMaxCredits ? 'red' : 'muted'}>
              <VStack gap={1.5}>
                <Text type="label" color="secondary" size="sm" weight="bold">
                  누적 현장실습 학점 상한
                </Text>
                <Heading level={3}>
                  {sim.cumulativeInternshipCredits} / {INTERNSHIP_MAX_TOTAL_CREDITS}학점
                </Heading>
                <ProgressBar
                  label="현장실습 학점 상한 사용률"
                  value={capPct}
                  max={100}
                  variant={sim.exceedsMaxCredits ? 'error' : 'accent'}
                />
                <Text type="supporting" color="secondary" size="sm">
                  기존 {sim.priorInternshipCredits} + 계획 {sim.plannedInternshipCredits} · 잔여{' '}
                  {sim.remainingCreditCap}학점
                </Text>
              </VStack>
            </Card>

            <Card padding={3} variant="muted">
              <VStack gap={1}>
                <Text type="label" color="secondary" size="sm" weight="bold">
                  총 졸업학점 반영 (예정 포함)
                </Text>
                <Heading level={3}>
                  {sim.projectedTotalWithPlan} / {GRAD_RULES_ACADEMIC_25.total}학점
                </Heading>
                <Text type="supporting" color="secondary" size="sm">
                  기존 예정포함 {sim.baseTotalWithPlan}학점
                  {sim.displacedCredits > 0 ? ` (정규 대체 -${sim.displacedCredits})` : ''}
                </Text>
              </VStack>
            </Card>

            <Card padding={3} variant="muted">
              <VStack gap={1}>
                <Text type="label" color="secondary" size="sm" weight="bold">
                  전공선택(전선) 반영 효과
                </Text>
                <Heading level={3}>
                  {sim.projectedMajorElecWithPlan} / {GRAD_RULES_ACADEMIC_25.majorElec}학점
                </Heading>
                <Text type="supporting" color="secondary" size="sm">
                  기존 {sim.baseMajorElecWithPlan}학점 → 표준현장실습 전선 반영
                </Text>
              </VStack>
            </Card>

            <Card
              padding={3}
              variant={
                sim.graduationRisk === 'danger'
                  ? 'red'
                  : sim.graduationRisk === 'caution'
                    ? 'orange'
                    : 'teal'
              }
            >
              <VStack gap={1}>
                <Text type="label" color="secondary" size="sm" weight="bold">
                  2030.02 스트레이트 졸업 판정
                </Text>
                <Badge
                  label={
                    sim.graduationRisk === 'safe'
                      ? '✅ 안전'
                      : sim.graduationRisk === 'caution'
                        ? '⚠️ 주의'
                        : '🚨 경고'
                  }
                  variant={
                    sim.graduationRisk === 'safe'
                      ? 'success'
                      : sim.graduationRisk === 'caution'
                        ? 'warning'
                        : 'error'
                  }
                />
                <Text type="supporting" size="sm" weight="bold">
                  {sim.graduationRiskLabel}
                </Text>
              </VStack>
            </Card>
          </div>

          {/* Primary Verdict Banner */}
          <Banner status={riskBannerStatus} title={`[${internshipPlan.targetSemester} · ${sim.preset.label}] ${sim.graduationRiskLabel}`}>
            <VStack gap={1}>
              {sim.abeekDesignCriticalPathAlerts.map((msg, i) => (
                <Text key={`ab-${i}`} type="supporting" size="sm">
                  • {msg}
                </Text>
              ))}
              {sim.courseConflictAlerts.map((msg, i) => (
                <Text key={`cf-${i}`} type="supporting" size="sm">
                  • {msg}
                </Text>
              ))}
              {sim.abeekDesignCriticalPathAlerts.length === 0 &&
                sim.courseConflictAlerts.length === 0 && (
                  <Text type="supporting" size="sm">
                    ABEEK 설계 임계경로(기초설계 3 → 요소설계 2+ → 캡스톤 3) 및 필수 전필/MSC/실험과 충돌이 감지되지 않았습니다.
                  </Text>
                )}
            </VStack>
          </Banner>

          {/* Displaced Courses in Target Regular Semester */}
          {sim.displacedCourses.length > 0 && (
            <Card padding={3} variant="muted">
              <VStack gap={1.5}>
                <Text type="label" weight="bold" size="sm">
                  ⚠️ {sim.mappedSimSemester} 배치 과목 중 이관 필요 목록 ({sim.displacedCourses.length}과목 · {sim.displacedCredits}학점)
                </Text>
                <div className="os-chip-row">
                  {sim.displacedCourses.map((c) => (
                    <Badge
                      key={c.id}
                      label={`${c.name.split(' [')[0]} (${c.credits}${c.designStep ? ` · 설계${c.designStep}` : c.isLab ? ' · 실험' : ''})`}
                      variant={
                        c.designStep
                          ? 'error'
                          : c.academicType === 'majorReq' || c.isLab
                            ? 'warning'
                            : 'neutral'
                      }
                    />
                  ))}
                </div>
              </VStack>
            </Card>
          )}

          <Divider />

          <VStack gap={1}>
            <Text type="label" weight="bold" size="sm">
              💡 실행 권장 가이드
            </Text>
            {sim.recommendations.map((rec, idx) => (
              <Text key={idx} type="supporting" color="secondary" size="sm">
                • {rec}
              </Text>
            ))}
          </VStack>
        </VStack>
      </Card>
    </VStack>
  );
}
