import {describe, expect, it} from 'vitest';
import {
  DEFAULT_ACADEMIC_META,
  HW11_MAJOR_REQ_IDS,
  HW11_SIM_PRESET,
  computeAcademicStats,
  isGradeEarned,
} from '../core/academicEngine';
import {calcSejongGpaPct} from '../core/utils';
import {
  COURSES_25,
  GRAD_RULES_ABEEK_25,
  GRAD_RULES_ACADEMIC_25,
  RETAKE_RULES_SEJONG,
  YEAR1_COMPLETED_PRESET_IDS,
} from '../data/curriculum_25';
import type {AcademicMeta, SimConfig} from '../types/domain';

const EMPTY_SIM: SimConfig = {maxCredits: 18, overrides: {}};

function makeGrades(ids: string[], grade: string): Record<string, string> {
  return Object.fromEntries(ids.map((id) => [id, grade]));
}

describe('Academic Rules (Sejong 2025 Single Major)', () => {
  it('computes YEAR1_COMPLETED_PRESET_IDS as 13 courses / 33 earned credits', () => {
    expect(YEAR1_COMPLETED_PRESET_IDS).toHaveLength(13);
    const stats = computeAcademicStats(
      COURSES_25,
      makeGrades(YEAR1_COMPLETED_PRESET_IDS, 'A0'),
      EMPTY_SIM,
      DEFAULT_ACADEMIC_META,
    );
    expect(stats.totalEarned).toBe(33);
    expect(stats.commonEarned).toBe(9);
    expect(stats.basicLibEarned).toBe(9);
    expect(stats.majorBasicEarned).toBe(15);
    expect(stats.abeekMscEarned).toBe(24);
    expect(stats.abeekGeEarned).toBe(6);
    expect(stats.overallGpa).toBeCloseTo(4.0, 5);
  });

  it('calculates Sejong official GPA percentage formula (GPA * 10) + 55', () => {
    expect(calcSejongGpaPct(3.5)).toBe('90.0');
    expect(calcSejongGpaPct(4.0)).toBe('95.0');
    expect(calcSejongGpaPct(4.5)).toBe('100.0');
    expect(calcSejongGpaPct(0)).toBe('0.0');
    expect(calcSejongGpaPct('invalid')).toBe('0.0');
  });

  it('caps majorReq at 33 credits and carries overflow automatically into majorElec', () => {
    const twelveMajorReqs = [...HW11_MAJOR_REQ_IDS, 'm-31-dsp'];
    const stats = computeAcademicStats(
      COURSES_25,
      makeGrades(twelveMajorReqs, 'B+'),
      EMPTY_SIM,
      DEFAULT_ACADEMIC_META,
    );
    expect(GRAD_RULES_ACADEMIC_25.majorReq).toBe(33);
    expect(stats.majorReqEarned).toBe(33);
    expect(stats.majorReqOverflowEarned).toBe(3);
    expect(stats.majorElecEarned).toBe(3);
    expect(stats.majorReqWithPlan).toBe(33);
    expect(stats.majorReqOverflowWithPlan).toBe(3);
    expect(stats.majorElecWithPlan).toBe(3);
  });

  it('evaluates graduation certification 2-of-3 and classic reading 4/2/2/2 threshold', () => {
    const passingMeta: AcademicMeta = {
      extraCredits: 0,
      classic: {west: 4, east: 2, lit: 2, sci: 2},
      certEng: true,
      certSw: false,
    };
    const passStats = computeAcademicStats(COURSES_25, {}, EMPTY_SIM, passingMeta);
    expect(passStats.classicTotal).toBe(10);
    expect(passStats.classicPassed).toBe(true);
    expect(passStats.certPassedCount).toBe(2);

    const failingClassicMeta: AcademicMeta = {
      extraCredits: 0,
      classic: {west: 3, east: 3, lit: 2, sci: 2},
      certEng: true,
      certSw: false,
    };
    const failStats = computeAcademicStats(COURSES_25, {}, EMPTY_SIM, failingClassicMeta);
    expect(failStats.classicTotal).toBe(10);
    expect(failStats.classicPassed).toBe(false);
    expect(failStats.certPassedCount).toBe(1);
  });

  it('identifies retake candidates under Sejong academic bylaw article 10 (C+~F)', () => {
    expect(RETAKE_RULES_SEJONG.maxEligiblePoint).toBe(2.5);
    expect(RETAKE_RULES_SEJONG.maxNewGradePoint).toBe(4.0);
    expect(RETAKE_RULES_SEJONG.maxPerSemester).toBe(3);
    expect(isGradeEarned('F')).toBe(false);
    expect(isGradeEarned('D0')).toBe(true);

    const grades: Record<string, string> = {
      'm-21-elec': 'B0',
      'm-21-logic': 'C+',
      'm-22-pe': 'C0',
      'm-22-sig': 'D+',
      'm-31-ec1': 'D0',
      'm-31-semi': 'F',
      'ge-eng': 'P',
    };
    const stats = computeAcademicStats(COURSES_25, grades, EMPTY_SIM, DEFAULT_ACADEMIC_META);
    const retakeIds = stats.retakeCandidates.map((c) => c.id).sort();
    expect(retakeIds).toEqual(['m-21-logic', 'm-22-pe', 'm-22-sig', 'm-31-ec1', 'm-31-semi']);
    // 5 earned (B0/C+/C0/D+/D0 = 15cr) + P (2cr) = 17cr earned; F excluded from earned credits
    expect(stats.totalEarned).toBe(17);
    // GPA denominator includes F (6 graded courses * 3cr = 18cr); sum = (3.0+2.5+2.0+1.5+1.0+0.0)*3 = 30
    expect(stats.overallGradedCr).toBe(18);
    expect(stats.overallGpa).toBeCloseTo(30 / 18, 5);
  });
});

describe('ABEEK Rules (2025 Mandatory)', () => {
  it('completes MSC 27 when YEAR1 preset plus msc-bphys are earned', () => {
    const grades = {...makeGrades(YEAR1_COMPLETED_PRESET_IDS, 'A0'), 'msc-bphys': 'A0'};
    const stats = computeAcademicStats(COURSES_25, grades, EMPTY_SIM, DEFAULT_ACADEMIC_META);
    expect(stats.abeekMscEarned).toBe(GRAD_RULES_ABEEK_25.msc);
    expect(stats.abeekMscEarned).toBe(27);
  });

  it('recognizes 3 distinct balance areas and ABEEK 6-choose-2 professional liberal arts', () => {
    const grades: Record<string, string> = {
      'ge-write': 'A0',
      'ge-phil': 'A0',
      'ge-eng': 'A0',
      'ge-e1': 'A0', // history + ABEEK
      'ge-e3': 'A0', // economy + ABEEK
      'ge-e6': 'A0', // culture + ABEEK
    };
    const stats = computeAcademicStats(COURSES_25, grades, EMPTY_SIM, DEFAULT_ACADEMIC_META);
    expect(stats.balanceAreasEarnedCount).toBe(3);
    expect(stats.abeekGeSelEarnedCount).toBe(3);
    expect(stats.abeekGeEarned).toBe(17); // 3+3+2+3+3+3
  });

  it('flags ABEEK 6-choose-2 deficit, ge-c4 confusion, and duplicate balance area', () => {
    const grades: Record<string, string> = {
      'ge-h3': 'PLAN', // history, non-ABEEK
      'ge-h4': 'PLAN', // history duplicate, non-ABEEK
      'ge-ec3': 'PLAN', // economy, non-ABEEK
      'ge-c4': 'PLAN', // culture, non-ABEEK (현대예술의이해)
    };
    const stats = computeAcademicStats(COURSES_25, grades, EMPTY_SIM, DEFAULT_ACADEMIC_META);
    expect(stats.dangerAlerts.some((a) => a.includes('ABEEK 전문교양 미달'))).toBe(true);
    expect(stats.warnAlerts.some((a) => a.includes('현대예술의이해(011319)'))).toBe(true);
    expect(stats.warnAlerts.some((a) => a.includes('균형교양 중복'))).toBe(true);
  });

  it('validates the ABEEK design 9+ critical path (valid, missing basic, co-req limit, post-capstone, dual capstone cap)', () => {
    // Valid sequence: 2-2 basic(3) -> 3-2 elem(2) -> 4-1 elem(2) + 4-1 capA(3) = 10cr
    const validStats = computeAcademicStats(
      COURSES_25,
      {
        'm-22-d1': 'PLAN',
        'm-32-d2': 'PLAN',
        'm-41-d2ec': 'PLAN',
        'm-41-capA': 'PLAN',
      },
      EMPTY_SIM,
      DEFAULT_ACADEMIC_META,
    );
    expect(validStats.designWithPlan).toBe(10);
    expect(validStats.designDeadlockAlerts).toHaveLength(0);

    // Missing basic design
    const noBasicStats = computeAcademicStats(
      COURSES_25,
      {'m-32-d2': 'PLAN'},
      EMPTY_SIM,
      DEFAULT_ACADEMIC_META,
    );
    expect(noBasicStats.dangerAlerts.some((a) => a.includes('설계 순서 위반'))).toBe(true);
    expect(noBasicStats.designDeadlockAlerts.some((a) => a.includes('설계 순서 위반'))).toBe(true);

    // Capstone with 2 element designs in the same term and 0 prior element designs
    const coReqLimitStats = computeAcademicStats(
      COURSES_25,
      {
        'm-22-d1': 'PLAN',
        'm-41-d2ec': 'PLAN',
        'm-41-d2cs': 'PLAN',
        'm-41-capA': 'PLAN',
      },
      EMPTY_SIM,
      DEFAULT_ACADEMIC_META,
    );
    expect(coReqLimitStats.dangerAlerts.some((a) => a.includes('설계 병수 한도 초과'))).toBe(true);

    // Element design placed after capstone
    const postCapStats = computeAcademicStats(
      COURSES_25,
      {
        'm-22-d1': 'PLAN',
        'm-32-d2': 'PLAN',
        'm-41-d2ec': 'PLAN',
        'm-41-capA': 'PLAN',
      },
      {maxCredits: 18, overrides: {'m-32-d2': '4학년 2학기'}},
      DEFAULT_ACADEMIC_META,
    );
    expect(postCapStats.dangerAlerts.some((a) => a.includes('캡스톤 후 요소설계 경고'))).toBe(true);

    // Both capA and capB earned -> capstone contributes max 3 credits (not 6)
    const dualCapStats = computeAcademicStats(
      COURSES_25,
      {
        'm-22-d1': 'A0',
        'm-32-d2': 'A0',
        'm-41-d2ec': 'A0',
        'm-41-capA': 'A0',
        'm-42-capB': 'A0',
      },
      EMPTY_SIM,
      DEFAULT_ACADEMIC_META,
    );
    expect(dualCapStats.designEarned).toBe(10); // 3 + 2 + 2 + 3 (capped)
    expect(dualCapStats.tipAlerts.some((a) => a.includes('3학점만 인정'))).toBe(true);
  });

  it('flags open-term mismatch when 1st-term-only msc-bphys is planned in 2학년 2학기', () => {
    const stats = computeAcademicStats(
      COURSES_25,
      {'msc-bphys': 'PLAN'},
      {maxCredits: 18, overrides: {'msc-bphys': '2학년 2학기'}},
      DEFAULT_ACADEMIC_META,
    );
    expect(stats.termMismatchIds.has('msc-bphys')).toBe(true);
    expect(stats.termMismatchAlerts.some((a) => a.includes('개설학기 불일치'))).toBe(true);
  });

  it('satisfies all graduation and ABEEK thresholds under the full HW11 preset with zero danger alerts', () => {
    const grades: Record<string, string> = {
      ...makeGrades(YEAR1_COMPLETED_PRESET_IDS, 'B+'),
      'cc-startup': 'PLAN',
      'cc-career2': 'PLAN',
    };
    const overrides: Record<string, string> = {};
    Object.entries(HW11_SIM_PRESET).forEach(([sem, ids]) => {
      ids.forEach((id) => {
        grades[id] = 'PLAN';
        overrides[id] = sem;
      });
    });

    const stats = computeAcademicStats(COURSES_25, grades, {maxCredits: 18, overrides}, DEFAULT_ACADEMIC_META);
    expect(stats.majorReqWithPlan).toBe(GRAD_RULES_ACADEMIC_25.majorReq);
    expect(stats.abeekMscWithPlan).toBe(GRAD_RULES_ABEEK_25.msc);
    expect(stats.abeekGeWithPlan).toBeGreaterThanOrEqual(GRAD_RULES_ABEEK_25.ge);
    expect(stats.genAreaWithPlan).toBeGreaterThanOrEqual(GRAD_RULES_ABEEK_25.genArea);
    expect(stats.designWithPlan).toBeGreaterThanOrEqual(GRAD_RULES_ABEEK_25.design);
    expect(stats.labWithPlan).toBeGreaterThanOrEqual(GRAD_RULES_ABEEK_25.labCount);
    expect(stats.dangerAlerts).toHaveLength(0);
  });
});
