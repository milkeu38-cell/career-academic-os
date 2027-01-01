import {
  DEFAULT_ACADEMIC_META,
  SEM_RANK,
  computeAcademicStats,
  getEffectiveSem,
  isGradeActive,
  isGradeEarned,
} from '../core/academicEngine';
import {GRAD_RULES_ABEEK_25, GRAD_RULES_ACADEMIC_25} from '../data/curriculum_25';
import type {
  AcademicMeta,
  Course,
  ExternalInternFourChecks,
  InternshipCredits,
  InternshipDurationType,
  InternshipPlanState,
  SimConfig,
} from '../types/domain';

export const INTERNSHIP_MAX_TOTAL_CREDITS = 18;

// 2027-01-01 시행 법정 최저임금 기준 (주 40h · 월 209h)
export const MIN_WAGE_HOURLY_2027 = 10700;
export const MIN_WAGE_MONTHLY_2027 = 2236300;
export const INTERN_MIN_STIPEND_75_PCT_2027 = Math.round(MIN_WAGE_MONTHLY_2027 * 0.75); // 1,677,225원 (약 168만 원)

export interface InternshipPresetDef {
  durationType: InternshipDurationType;
  label: string;
  credits: InternshipCredits;
  isRegularSemester: boolean;
  description: string;
}

export const INTERNSHIP_DURATION_PRESETS: readonly InternshipPresetDef[] = [
  {
    durationType: '4w',
    label: '단기 4주 (3학점)',
    credits: 3,
    isRegularSemester: false,
    description: '방학 단기 직무체험·표준현장실습 (정규학기 공백 없음)',
  },
  {
    durationType: '8w',
    label: '계절 8주 (6학점)',
    credits: 6,
    isRegularSemester: false,
    description: '하계·동계 방학 표준현장실습 (2030.02 스트레이트 졸업 최적)',
  },
  {
    durationType: '16w',
    label: '정규 16주 (12학점)',
    credits: 12,
    isRegularSemester: true,
    description: '정규 1개 학기 풀타임 장기현장실습 IPP (전필·설계 배치 사전 조정 필수)',
  },
  {
    durationType: '24w',
    label: '장기 24주 (18학점)',
    credits: 18,
    isRegularSemester: true,
    description: '정규학기 + 인접 방학 6개월 장기현장실습 (재학 중 인정 상한 18학점 도달)',
  },
] as const;

export const INTERNSHIP_SEMESTER_OPTIONS = [
  {value: '2027-하계', label: '2027-하계 (2학년 여름방학 · 참고)', gradeYear: 2, simSem: '계절학기', isVacation: true},
  {value: '2027-동계', label: '2027-동계 (2학년 겨울방학 · 참고)', gradeYear: 2, simSem: '계절학기', isVacation: true},
  {value: '2028-1', label: '2028-1 (3학년 1학기 · 정규)', gradeYear: 3, simSem: '3학년 1학기', isVacation: false},
  {value: '2028-하계', label: '2028-하계 (3학년 여름방학 · 추천)', gradeYear: 3, simSem: '계절학기', isVacation: true},
  {value: '2028-2', label: '2028-2 (3학년 2학기 · 정규)', gradeYear: 3, simSem: '3학년 2학기', isVacation: false},
  {value: '2028-동계', label: '2028-동계 (3학년 겨울방학 · 추천)', gradeYear: 3, simSem: '계절학기', isVacation: true},
  {value: '2029-1', label: '2029-1 (4학년 1학기 · 정규)', gradeYear: 4, simSem: '4학년 1학기', isVacation: false},
  {value: '2029-하계', label: '2029-하계 (4학년 여름방학)', gradeYear: 4, simSem: '계절학기', isVacation: true},
  {value: '2029-2', label: '2029-2 (4학년 2학기 · 정규)', gradeYear: 4, simSem: '4학년 2학기', isVacation: false},
] as const;

export interface ExternalCheckDef {
  key: keyof ExternalInternFourChecks;
  order: number;
  title: string;
  detail: string;
  failRisk: string;
}

export const EXTERNAL_INTERN_FOUR_CHECKS: readonly ExternalCheckDef[] = [
  {
    key: 'contractAndInsuranceVerified',
    order: 1,
    title: '하루 근무시간 8시간 풀타임 충족 (주 40시간)',
    detail: '표준현장실습 법정 기준: 1일 8시간, 주 40시간 전일제 실무 참여',
    failRisk: '단시간·파트타임(주 40시간 미만) 인턴은 표준현장실습 학점인정이 불가합니다.',
  },
  {
    key: 'creditRecognitionVerified',
    order: 2,
    title: 'AI융합전자 전공 연관 직무',
    detail: '반도체·전자·장비·품질(CQE)·기술영업(TSE/FAE)·SCM·신뢰성·IPS 등 전공 연계 직무',
    failRisk: '전공과 무관한 단순 사무/홍보 직무는 학과 전공선택 학점 승인이 거절될 수 있습니다.',
  },
  {
    key: 'minimumWageOrAllowanceVerified',
    order: 3,
    title: '인턴 급여 2027 최저임금 75% 이상 충족 (월 1,677,225원 / 약 168만 원+)',
    detail: `교육부 표준현장실습 기준: 2027년 법정 최저임금(시급 ${MIN_WAGE_HOURLY_2027.toLocaleString('ko-KR')}원 / 월 ${MIN_WAGE_MONTHLY_2027.toLocaleString('ko-KR')}원)의 75% = 월 ${INTERN_MIN_STIPEND_75_PCT_2027.toLocaleString('ko-KR')}원 이상`,
    failRisk: `무급이거나 2027년 최저임금 75%(월 ${INTERN_MIN_STIPEND_75_PCT_2027.toLocaleString('ko-KR')}원) 미만 지급 시 표준현장실습 학점인정 요건에 미달합니다.`,
  },
  {
    key: 'professorAdvisorApproved',
    order: 4,
    title: '합격 후 학교 문의 → 기업과 현장실습 협약·서류 발급 가능 여부',
    detail: '세종대 현장실습지원센터(유드림) 3자 협약, 산재보험 가입 및 출근부/평가서 발급 협조',
    failRisk: '기업이 대학과 현장실습 협약·서류 발급에 비협조적이면 개별 인턴은 학점 전환이 불가합니다.',
  },
] as const;

export const POLICY_TIP_2027_FIRST_CAREER = {
  title: '2027 교육부·KIAT 대학생 첫 경력 지원 사업',
  summary:
    '월 약 230만 원 수준 급여 + 참여비 + 공식 첫 경력 인증서 지원. 중소·중견·스타트업 기업이 대학 현장실습 협약에 적극적인 경우가 많아 3~4학년 학점인정 인턴 진입 확률이 높습니다.',
  tags: ['월 ~230만 원', '참여비 지원', '첫 경력 인증서', '중소·스타트업 협약 유리'],
} as const;

export interface FourCheckEvaluation {
  passedCount: number;
  total: 4;
  allPassed: boolean;
  verdict: string;
  failedRisks: Array<{key: keyof ExternalInternFourChecks; title: string; failRisk: string}>;
}

export type GraduationRiskLevel = 'safe' | 'caution' | 'danger';

export interface InternshipSimulationResult {
  preset: InternshipPresetDef;
  fourChecks: FourCheckEvaluation;
  priorInternshipCredits: number;
  plannedInternshipCredits: number;
  cumulativeInternshipCredits: number;
  remainingCreditCap: number;
  exceedsMaxCredits: boolean;
  isVacationTarget: boolean;
  mappedSimSemester: string;
  targetGradeYear: number;
  isGradeEarlyWarning: boolean;
  displacedCourses: Course[];
  displacedCredits: number;
  displacedDesignCourses: Course[];
  displacedCoreCourses: Course[];
  baseTotalWithPlan: number;
  projectedTotalWithPlan: number;
  baseMajorElecWithPlan: number;
  projectedMajorElecWithPlan: number;
  abeekDesignCriticalPathAlerts: string[];
  courseConflictAlerts: string[];
  graduationRisk: GraduationRiskLevel;
  graduationRiskLabel: string;
  recommendations: string[];
}

export function evaluateExternalFourChecks(
  checks: ExternalInternFourChecks,
): FourCheckEvaluation {
  const failedRisks: FourCheckEvaluation['failedRisks'] = [];
  let passedCount = 0;

  for (const def of EXTERNAL_INTERN_FOUR_CHECKS) {
    if (checks[def.key]) {
      passedCount += 1;
    } else {
      failedRisks.push({key: def.key, title: def.title, failRisk: def.failRisk});
    }
  }

  const allPassed = passedCount === 4;
  const verdict = allPassed
    ? '교외 현장실습 학점인정 협의 가능'
    : `필수 요건 ${4 - passedCount}건 미충족 — 학점인정 거절 리스크 확인 필요`;

  return {
    passedCount,
    total: 4,
    allPassed,
    verdict,
    failedRisks,
  };
}

export function getPresetForDuration(durationType: InternshipDurationType): InternshipPresetDef {
  return (
    INTERNSHIP_DURATION_PRESETS.find((p) => p.durationType === durationType) ||
    INTERNSHIP_DURATION_PRESETS[1]
  );
}

export function inferPriorInternshipCredits(
  allCourses: Course[],
  grades: Record<string, string>,
): number {
  return allCourses.reduce((acc, c) => {
    if (!isGradeActive(grades[c.id])) return acc;
    if (/현장실습|ipp|인턴십/i.test(c.name)) {
      return acc + (Number(c.credits) || 0);
    }
    return acc;
  }, 0);
}

function resolveSemesterInfo(targetSemester: string) {
  const matched = INTERNSHIP_SEMESTER_OPTIONS.find((opt) => opt.value === targetSemester);
  if (matched) return matched;

  const isVac = /하계|동계|여름|겨울|계절/.test(targetSemester);
  const yearMatch = targetSemester.match(/(20\d{2})/);
  const yearNum = yearMatch ? Number(yearMatch[1]) : 2028;
  const gradeYear = Math.max(2, Math.min(4, yearNum - 2025));
  const termNum = targetSemester.endsWith('-2') ? 2 : 1;
  const simSem = isVac ? '계절학기' : `${gradeYear}학년 ${termNum}학기`;

  return {
    value: targetSemester,
    label: targetSemester,
    gradeYear,
    simSem,
    isVacation: isVac,
  };
}

export function simulateInternshipImpact(params: {
  plan: InternshipPlanState;
  allCourses: Course[];
  grades: Record<string, string>;
  simConfig: SimConfig;
  academicMeta?: AcademicMeta;
  priorInternshipCreditsOverride?: number;
}): InternshipSimulationResult {
  const {
    plan,
    allCourses,
    grades,
    simConfig,
    academicMeta = DEFAULT_ACADEMIC_META,
    priorInternshipCreditsOverride,
  } = params;

  const preset = getPresetForDuration(plan.durationType);
  const plannedInternshipCredits = plan.credits || preset.credits;
  const priorInternshipCredits =
    typeof priorInternshipCreditsOverride === 'number'
      ? Math.max(0, priorInternshipCreditsOverride)
      : inferPriorInternshipCredits(allCourses, grades);

  const cumulativeInternshipCredits = priorInternshipCredits + plannedInternshipCredits;
  const exceedsMaxCredits = cumulativeInternshipCredits > INTERNSHIP_MAX_TOTAL_CREDITS;
  const remainingCreditCap = Math.max(0, INTERNSHIP_MAX_TOTAL_CREDITS - cumulativeInternshipCredits);

  const semInfo = resolveSemesterInfo(plan.targetSemester);
  const isGradeEarlyWarning = semInfo.gradeYear < 3;
  const fourChecks = evaluateExternalFourChecks(plan.fourChecks);

  const stats = computeAcademicStats(allCourses, grades, simConfig, academicMeta);

  // Regular semester internships (16w / 24w) or choosing a regular term displace courses placed in that term
  const occupiesRegularTerm = !semInfo.isVacation || preset.isRegularSemester;
  const mappedSimSemester =
    !semInfo.isVacation
      ? semInfo.simSem
      : preset.isRegularSemester
        ? semInfo.gradeYear === 4
          ? '4학년 1학기'
          : '3학년 2학기'
        : '계절학기';

  const displacedCourses = occupiesRegularTerm
    ? allCourses.filter((c) => {
        const g = grades[c.id];
        if (!isGradeActive(g) || isGradeEarned(g)) return false;
        if (/현장실습|ipp|인턴십/i.test(c.name)) return false;
        return getEffectiveSem(c, simConfig) === mappedSimSemester;
      })
    : [];

  const displacedCredits = displacedCourses.reduce((acc, c) => acc + (Number(c.credits) || 0), 0);
  const displacedDesignCourses = displacedCourses.filter((c) => (c.designStep || 0) > 0);
  const displacedCoreCourses = displacedCourses.filter(
    (c) => c.academicType === 'majorReq' || c.abeekCat === 'msc' || Boolean(c.isLab),
  );

  const abeekDesignCriticalPathAlerts: string[] = [];
  const courseConflictAlerts: string[] = [];
  const recommendations: string[] = [];

  if (exceedsMaxCredits) {
    courseConflictAlerts.push(
      `누적 현장실습 학점(${cumulativeInternshipCredits}학점)이 세종대 재학 중 최대 인정 상한(${INTERNSHIP_MAX_TOTAL_CREDITS}학점)을 초과합니다.`,
    );
  }

  if (isGradeEarlyWarning) {
    courseConflictAlerts.push(
      `선택한 시기(${plan.targetSemester})는 2학년 구간입니다. 세종대 표준현장실습은 원칙상 3~4학년(2028~2029) 대상이므로 2학년은 미래내일 일경험·방학 단기 체험을 우선 검토하세요.`,
    );
  }

  if (semInfo.isVacation && preset.isRegularSemester) {
    courseConflictAlerts.push(
      `${preset.label}은 정규학기 포함 장기 과정입니다. 목표 학기를 정규학기(예: 2028-2 또는 2029-1)로 지정해 시간표 충돌을 정확히 시뮬레이션하세요.`,
    );
  }

  // Check ABEEK Design Critical Path impact
  const byId = Object.fromEntries(allCourses.map((c) => [c.id, c]));
  const d1 = byId['m-22-d1'];
  const d1Active = isGradeActive(grades['m-22-d1']);
  const elemCourses = allCourses.filter((c) => c.designStep === 2 && isGradeActive(grades[c.id]));
  const capCourses = allCourses.filter((c) => c.designStep === 3 && isGradeActive(grades[c.id]));

  if (displacedDesignCourses.length > 0) {
    const names = displacedDesignCourses.map((c) => c.name.split(' [')[0]).join(', ');
    abeekDesignCriticalPathAlerts.push(
      `[ABEEK 설계 임계경로 충돌] ${mappedSimSemester}에 배치된 설계 과목(${names})이 정규 현장실습과 겹칩니다.`,
    );
    if (displacedDesignCourses.some((c) => c.designStep === 1)) {
      abeekDesignCriticalPathAlerts.push(
        '기초설계(2학기 전용) 미이수 시 요소설계 2과목 및 캡스톤 연쇄 진입이 막혀 2030.02 졸업이 지연됩니다.',
      );
    }
    if (displacedDesignCourses.some((c) => c.designStep === 2)) {
      abeekDesignCriticalPathAlerts.push(
        '요소설계는 캡스톤 진입 전 최소 1과목 선이수(캡스톤과 최대 1과목 병수) 규정이 있으므로 인접 학기로 선배치해야 합니다.',
      );
    }
    if (displacedDesignCourses.some((c) => c.designStep === 3)) {
      abeekDesignCriticalPathAlerts.push(
        '4학년 캡스톤디자인과 정규학기 현장실습이 충돌합니다. 4-1/4-2 중 빈 학기로 캡스톤을 이동하세요.',
      );
    }
  } else if (occupiesRegularTerm) {
    // Even if user hasn't placed courses yet, warn about critical design windows on 3-2 / 4-1 / 4-2
    const mappedRank = SEM_RANK[mappedSimSemester] || 0;
    if (mappedSimSemester === '3학년 2학기' && elemCourses.length < GRAD_RULES_ABEEK_25.elementMinCount) {
      abeekDesignCriticalPathAlerts.push(
        '3학년 2학기 정규 현장실습 시 요소설계 1과목 선이수 일정이 빠듯해집니다. 3-1/4-1 요소설계 배치 가능 여부를 확인하세요.',
      );
    }
    if (mappedRank >= 7 && capCourses.length === 0) {
      abeekDesignCriticalPathAlerts.push(
        '4학년 정규학기 현장실습 계획 시 남은 4학년 학기에 캡스톤디자인(3학점) 및 요소설계 병수 한도(최대 1과목)를 반드시 확보해야 합니다.',
      );
    }
    if (!d1Active && d1 && mappedRank >= 5) {
      abeekDesignCriticalPathAlerts.push(
        '2학년 2학기 기초설계(3학점) 계획이 아직 비어 있습니다. 3~4학년 현장실습 전 기초설계 선이수를 확정하세요.',
      );
    }
  }

  // Propagate existing academicEngine design deadlock alerts
  for (const dl of stats.designDeadlockAlerts) {
    if (!abeekDesignCriticalPathAlerts.includes(dl)) {
      abeekDesignCriticalPathAlerts.push(dl);
    }
  }

  if (displacedCoreCourses.length > 0) {
    const names = displacedCoreCourses
      .slice(0, 5)
      .map((c) => c.name.split(' [')[0])
      .join(', ');
    courseConflictAlerts.push(
      `[필수 과목 공백] ${mappedSimSemester}에 계획된 전필·MSC·실험 과목 ${displacedCoreCourses.length}개(${names}${displacedCoreCourses.length > 5 ? ' 외' : ''})를 타 학기로 이관해야 합니다.`,
    );
  }

  // Credit projections (recognized as majorElec / total up to 18 cap)
  const effectiveAddedCredits = Math.max(
    0,
    Math.min(plannedInternshipCredits, Math.max(0, INTERNSHIP_MAX_TOTAL_CREDITS - priorInternshipCredits)),
  );
  const projectedTotalWithPlan = Math.max(
    0,
    stats.totalWithPlan - displacedCredits + effectiveAddedCredits,
  );
  const displacedMajorElec = displacedCourses
    .filter((c) => c.academicType === 'majorElec')
    .reduce((acc, c) => acc + (Number(c.credits) || 0), 0);
  const projectedMajorElecWithPlan = Math.max(
    0,
    stats.majorElecWithPlan - displacedMajorElec + effectiveAddedCredits,
  );

  // Determine 2030.02 straight graduation risk
  let graduationRisk: GraduationRiskLevel = 'safe';
  let graduationRiskLabel = '안전 (2030.02 스트레이트 졸업 무지연)';

  const hasSevereDesignConflict =
    displacedDesignCourses.length > 0 ||
    stats.designDeadlockAlerts.length > 0 ||
    (occupiesRegularTerm && displacedCoreCourses.length >= 2) ||
    exceedsMaxCredits ||
    (occupiesRegularTerm &&
      stats.totalWithPlan >= GRAD_RULES_ACADEMIC_25.total &&
      projectedTotalWithPlan < GRAD_RULES_ACADEMIC_25.total);

  const hasModerateCaution =
    abeekDesignCriticalPathAlerts.length > 0 ||
    displacedCoreCourses.length === 1 ||
    (occupiesRegularTerm && displacedCourses.length > 0) ||
    isGradeEarlyWarning ||
    (plan.channel === 'external_self' && !fourChecks.allPassed);

  if (hasSevereDesignConflict) {
    graduationRisk = 'danger';
    graduationRiskLabel = '경고: 정규학기 공백으로 필수 과목 누락 위험';
  } else if (hasModerateCaution) {
    graduationRisk = 'caution';
    graduationRiskLabel = '주의: 설계 선이수 조정 필요';
  }

  if (!occupiesRegularTerm) {
    recommendations.push(
      '계절(방학) 현장실습은 정규학기 전필·ABEEK 설계 체인을 건드리지 않고 전선 학점과 실무 경력을 동시에 확보하는 최안전 루트입니다.',
    );
  } else {
    recommendations.push(
      '정규학기 현장실습(16~24주) 선택 시 직전 학기에 요소설계 최소 1과목 + 필수 실험을 선이수해 2030.02 졸업 지연을 차단하세요.',
    );
  }

  if (projectedMajorElecWithPlan >= GRAD_RULES_ACADEMIC_25.majorElec) {
    recommendations.push(
      `현장실습 +${effectiveAddedCredits}학점 반영 시 전공선택 ${projectedMajorElecWithPlan}/${GRAD_RULES_ACADEMIC_25.majorElec}학점 충족에 직접 기여합니다.`,
    );
  }

  if (plan.channel === 'external_self' && !fourChecks.allPassed) {
    recommendations.push(
      '교외 인턴은 합격 직후 세종대 현장실습지원센터(유드림)에 기업 협약 가능 여부를 최우선 문의하세요.',
    );
  }

  return {
    preset,
    fourChecks,
    priorInternshipCredits,
    plannedInternshipCredits,
    cumulativeInternshipCredits,
    remainingCreditCap,
    exceedsMaxCredits,
    isVacationTarget: semInfo.isVacation,
    mappedSimSemester,
    targetGradeYear: semInfo.gradeYear,
    isGradeEarlyWarning,
    displacedCourses,
    displacedCredits,
    displacedDesignCourses,
    displacedCoreCourses,
    baseTotalWithPlan: stats.totalWithPlan,
    projectedTotalWithPlan,
    baseMajorElecWithPlan: stats.majorElecWithPlan,
    projectedMajorElecWithPlan,
    abeekDesignCriticalPathAlerts,
    courseConflictAlerts,
    graduationRisk,
    graduationRiskLabel,
    recommendations,
  };
}
