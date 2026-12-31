import {describe, expect, it} from 'vitest';
import {DEFAULT_ACADEMIC_META, HW11_LOWMATH_PRESET, getAllCourses} from '../core/academicEngine';
import {DEFAULT_INTERNSHIP_PLAN} from '../core/storage';
import {YEAR1_COMPLETED_PRESET_IDS} from '../data/curriculum_25';
import type {Course, InternshipPlanState, SimConfig} from '../types/domain';
import {
  INTERNSHIP_MAX_TOTAL_CREDITS,
  evaluateExternalFourChecks,
  simulateInternshipImpact,
} from '../utils/internshipEngine';

function buildStandardStudentState() {
  const allCourses = getAllCourses([]);
  const grades: Record<string, string> = {};
  YEAR1_COMPLETED_PRESET_IDS.forEach((id) => {
    grades[id] = 'A0';
  });
  Object.values(HW11_LOWMATH_PRESET).forEach((ids) => {
    ids.forEach((id) => {
      if (!grades[id]) grades[id] = 'PLAN';
    });
  });
  const simConfig: SimConfig = {maxCredits: 18, overrides: {}};
  return {allCourses, grades, simConfig};
}

describe('Internship Credit Recognition Simulator & 4-Check Engine', () => {
  it('evaluates external intern 4 mandatory checks and reports exact risks when incomplete', () => {
    const partial = evaluateExternalFourChecks({
      contractAndInsuranceVerified: true,
      creditRecognitionVerified: true,
      minimumWageOrAllowanceVerified: false,
      professorAdvisorApproved: false,
    });
    expect(partial.passedCount).toBe(2);
    expect(partial.allPassed).toBe(false);
    expect(partial.failedRisks).toHaveLength(2);
    expect(partial.failedRisks[0].failRisk).toContain('최저임금 75%');
    expect(partial.failedRisks[1].failRisk).toContain('협약');

    const full = evaluateExternalFourChecks({
      contractAndInsuranceVerified: true,
      creditRecognitionVerified: true,
      minimumWageOrAllowanceVerified: true,
      professorAdvisorApproved: true,
    });
    expect(full.passedCount).toBe(4);
    expect(full.allPassed).toBe(true);
    expect(full.verdict).toBe('교외 현장실습 학점인정 협의 가능');
  });

  it('marks 2028-하계 8-week (6 credits) seasonal internship as safe for 2030.02 graduation', () => {
    const {allCourses, grades, simConfig} = buildStandardStudentState();
    const plan: InternshipPlanState = {
      ...DEFAULT_INTERNSHIP_PLAN,
      targetSemester: '2028-하계',
      channel: 'campus_ipp',
      durationType: '8w',
      credits: 6,
    };

    const res = simulateInternshipImpact({
      plan,
      allCourses,
      grades,
      simConfig,
      academicMeta: DEFAULT_ACADEMIC_META,
    });

    expect(res.exceedsMaxCredits).toBe(false);
    expect(res.cumulativeInternshipCredits).toBe(6);
    expect(res.remainingCreditCap).toBe(12);
    expect(res.displacedCourses).toHaveLength(0);
    expect(res.projectedMajorElecWithPlan).toBe(res.baseMajorElecWithPlan + 6);
    expect(res.projectedTotalWithPlan).toBe(res.baseTotalWithPlan + 6);
    expect(res.graduationRisk).toBe('safe');
  });

  it('detects ABEEK design critical path & core course collisions when placing regular 16w internship in 2029-1', () => {
    const {allCourses, grades, simConfig} = buildStandardStudentState();
    // 4학년 1학기 contains m-41-d2ec (요소설계) and m-41-capA (캡스톤) in HW11_LOWMATH_PRESET
    const plan: InternshipPlanState = {
      ...DEFAULT_INTERNSHIP_PLAN,
      targetSemester: '2029-1',
      channel: 'campus_ipp',
      durationType: '16w',
      credits: 12,
    };

    const res = simulateInternshipImpact({
      plan,
      allCourses,
      grades,
      simConfig,
      academicMeta: DEFAULT_ACADEMIC_META,
    });

    expect(res.mappedSimSemester).toBe('4학년 1학기');
    expect(res.displacedDesignCourses.length).toBeGreaterThanOrEqual(2);
    expect(res.abeekDesignCriticalPathAlerts.some((m) => m.includes('ABEEK 설계 임계경로 충돌'))).toBe(
      true,
    );
    expect(res.graduationRisk).toBe('danger');
    expect(res.graduationRiskLabel).toContain('경고');
  });

  it('detects cumulative 18-credit cap overflow when prior internship courses already exist', () => {
    const priorIntern: Course = {
      id: 'cc-intern-1',
      sem: '3학년 1학기',
      name: '[현장실습] 기존 장기현장실습 IPP',
      cat: 'major',
      academicType: 'majorElec',
      abeekCat: 'major',
      openTerm: 'both',
      mathLoad: 'low',
      credits: 12,
      priority: 'rec',
      coding: '없음',
      tracks: ['현장실습'],
      prereqIds: [],
      tip: '',
      custom: true,
    };
    const allCourses = getAllCourses([priorIntern]);
    const grades: Record<string, string> = {'cc-intern-1': 'P'};
    const simConfig: SimConfig = {maxCredits: 18, overrides: {}};

    const plan: InternshipPlanState = {
      ...DEFAULT_INTERNSHIP_PLAN,
      targetSemester: '2028-하계',
      durationType: '16w',
      credits: 12,
    };

    const res = simulateInternshipImpact({
      plan,
      allCourses,
      grades,
      simConfig,
    });

    expect(res.priorInternshipCredits).toBe(12);
    expect(res.cumulativeInternshipCredits).toBe(24);
    expect(res.exceedsMaxCredits).toBe(true);
    expect(res.remainingCreditCap).toBe(0);
    expect(res.courseConflictAlerts.some((m) => m.includes(`${INTERNSHIP_MAX_TOTAL_CREDITS}학점`))).toBe(
      true,
    );
    expect(res.graduationRisk).toBe('danger');
  });

  it('flags 2nd-year timing or incomplete external 4-checks as caution', () => {
    const {allCourses, grades, simConfig} = buildStandardStudentState();
    const earlyPlan: InternshipPlanState = {
      ...DEFAULT_INTERNSHIP_PLAN,
      targetSemester: '2027-하계',
      channel: 'external_self',
      durationType: '4w',
      credits: 3,
      fourChecks: {
        contractAndInsuranceVerified: true,
        creditRecognitionVerified: false,
        minimumWageOrAllowanceVerified: true,
        professorAdvisorApproved: false,
      },
    };

    const res = simulateInternshipImpact({
      plan: earlyPlan,
      allCourses,
      grades,
      simConfig,
    });

    expect(res.isGradeEarlyWarning).toBe(true);
    expect(res.fourChecks.allPassed).toBe(false);
    expect(res.graduationRisk).toBe('caution');
  });
});
