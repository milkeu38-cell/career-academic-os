import {
  COURSES_25,
  GRAD_RULES_ABEEK_25,
  GRAD_RULES_ACADEMIC_25,
  RETAKE_RULES_SEJONG,
  getCourseMathLoad,
  getCourseOpenTerm,
} from '../data/curriculum_25';
import type {
  AcademicMeta,
  AcademicStats,
  BalanceArea,
  BalanceAreaProgress,
  Course,
  ExploreVote,
  Job,
  Lab,
  MathLevel,
  OpenTerm,
  RetakeCandidate,
  SimConfig,
} from '../types/domain';
import {expandSubjectTokens} from './utils';

export const GRADE_POINTS: Record<string, number> = {
  'A+': 4.5,
  A0: 4.0,
  'B+': 3.5,
  B0: 3.0,
  'C+': 2.5,
  C0: 2.0,
  'D+': 1.5,
  D0: 1.0,
  F: 0.0,
};

export const GRADE_OPTIONS = [
  {val: '', label: '미이수'},
  {val: 'PLAN', label: '📅 수강예정'},
  {val: 'A+', label: 'A+ (4.5)'},
  {val: 'A0', label: 'A0 (4.0)'},
  {val: 'B+', label: 'B+ (3.5)'},
  {val: 'B0', label: 'B0 (3.0)'},
  {val: 'C+', label: 'C+ (2.5)'},
  {val: 'C0', label: 'C0 (2.0)'},
  {val: 'D+', label: 'D+ (1.5)'},
  {val: 'D0', label: 'D0 (1.0)'},
  {val: 'P', label: 'P (이수)'},
  {val: 'F', label: 'F (미취득)'},
];

export const HW11_MAJOR_REQ_IDS = [
  'm-21-elec',
  'm-22-pe',
  'm-22-d1',
  'm-22-sig',
  'm-31-ec1',
  'm-31-semi',
  'm-31-em1',
  'm-31-comm',
  'm-31-dcomm',
  'm-32-opto',
  'm-32-dcomm2',
];

export const SIM_SEMESTERS = [
  '2학년 1학기',
  '2학년 2학기',
  '계절학기',
  '3학년 1학기',
  '3학년 2학기',
  '4학년 1학기',
  '4학년 2학기',
];

export const RANKER_SEMESTERS = [
  '2학년 1학기',
  '2학년 2학기',
  '3학년 1학기',
  '3학년 2학기',
  '4학년 1학기',
  '4학년 2학기',
];

export const ALL_SEMESTERS = [
  '1학년 1학기',
  '1학년 2학기',
  '2~4학년 공통필수',
  '2~4학년 균형·전문교양',
  '2학년 1학기',
  '2학년 2학기',
  '계절학기',
  '3학년 1학기',
  '3학년 2학기',
  '4학년 1학기',
  '4학년 2학기',
];

export const SEM_RANK: Record<string, number> = {
  '1학년 1학기': 1,
  '1학년 2학기': 2,
  '2학년 1학기': 3,
  '2~4학년 공통필수': 3.4,
  '2~4학년 균형·전문교양': 3.5,
  '2학년 2학기': 4,
  계절학기: 4.5,
  '3학년 1학기': 5,
  '3학년 2학기': 6,
  '4학년 1학기': 7,
  '4학년 2학기': 8,
};

export const BALANCE_AREA_LABELS: Record<BalanceArea, string> = {
  history: '역사와 사상',
  economy: '경제와 사회',
  culture: '문화와 예술',
  fusion: '융합과 창의',
};

export const DEFAULT_ACADEMIC_META: AcademicMeta = {
  extraCredits: 0,
  classic: {west: 0, east: 0, lit: 0, sci: 0},
  certEng: false,
  certSw: false,
};

export const COURSE_CAPTURE_TOOLS = [
  '오실로스코프',
  '함수발생기',
  '멀티미터(DMM)',
  '파워서플라이',
  '납땜/PCB',
  'PSpice/LTSpice',
  'MATLAB',
  'LabVIEW',
  '스펙트럼/VNA',
  '클린룸/공정장비',
  'SEM/계측현미경',
  'PLC/자동제어',
  'Excel/SPC',
  'Minitab/JMP',
  '8D/품질보고서',
  'PPT/기술발표',
];

export const HW11_SIM_PRESET: Record<string, string[]> = {
  '2학년 1학기': ['ge-eng', 'msc-bphys', 'm-21-elec', 'm-21-logic', 'm-21-math2', 'ge-e3'],
  '2학년 2학기': ['m-22-pe', 'm-22-d1', 'm-22-sig', 'm-22-lab', 'ge-e1', 'ge-e6'],
  '3학년 1학기': ['m-31-ec1', 'm-31-semi', 'm-31-em1', 'm-31-comm', 'm-31-dcomm', 'm-31-optlab'],
  '3학년 2학기': ['m-32-opto', 'm-32-dcomm2', 'm-32-ec2', 'm-32-disp', 'm-32-em2', 'm-32-d2'],
  '4학년 1학기': ['m-41-d2ec', 'm-41-capA', 'm-41-fab', 'm-41-rf', 'm-41-wireless', 'm-41-g1'],
  '4학년 2학기': ['m-42-ant', 'm-42-led', 'm-42-g2', 'm-42-kmooc'],
};

export const HW11_LOWMATH_PRESET: Record<string, string[]> = {
  '2학년 1학기': ['ge-eng', 'msc-bphys', 'm-21-elec', 'm-21-logic', 'ge-e3', 'ge-e1'],
  '2학년 2학기': ['m-22-pe', 'm-22-d1', 'm-22-sig', 'm-22-lab', 'ge-e6'],
  '3학년 1학기': ['m-31-ec1', 'm-31-semi', 'm-31-em1', 'm-31-comm', 'm-31-dcomm', 'm-31-optlab'],
  '3학년 2학기': ['m-32-opto', 'm-32-dcomm2', 'm-32-ec2', 'm-32-disp', 'm-32-d2', 'm-41-optcomm'],
  '4학년 1학기': ['m-41-d2ec', 'm-41-capA', 'm-41-fab', 'm-41-specA', 'm-41-wireless', 'm-41-g1'],
  '4학년 2학기': ['m-42-led', 'm-42-nextg', 'm-42-dctrl', 'm-42-g2', 'm-42-kmooc'],
};

const LAB_COURSE_TOPIC_RULES = [
  {labKws: ['광학', '레이저', '광반도체', '광도파로', 'led', '홀로그램', 'hologram', '광의료'], courseKws: ['광학', '광전자', '광통신', 'led', '디스플레이']},
  {labKws: ['반도체', '소자', '실리콘', '태양전지', '나노', '양자'], courseKws: ['기초전자물리', '물리전자', '고급물리전자', '반도체', '전자소자', '양자전자', '공정실험']},
  {labKws: ['아날로그', 'vlsi', '혼성신호', 'fpd', '회로', 'soc'], courseKws: ['전기회로', '전자회로', '디지털논리', '디스플레이', '전자소자설계']},
  {labKws: ['emc', '안테나', '전자파', '전자장', '레이더', '레이다', '라이다', '메타', 'rf'], courseKws: ['전자기', '초고주파', '안테나', '무선통신', '신호및시스템', '전기회로실험']},
  {labKws: ['로봇', '로보틱스', '제어', '무선충전'], courseKws: ['자동제어', '디지털제어', '전기회로실험', '신호및시스템', '전자회로']},
  {labKws: ['통신', '신호처리', '영상', '비디오', '음향', '네트워크'], courseKws: ['통신이론', '데이터통신', '디지털통신', '무선통신', '차세대이동통신', '신호및시스템', '디지털신호처리', '영상처리', '음성처리', '랜덤프로세스']},
];

export const isGradeEarned = (g?: string): boolean => !!g && g !== 'PLAN' && g !== 'F';
export const isGradeActive = (g?: string): boolean => isGradeEarned(g) || g === 'PLAN';

export function getEffectiveSem(course: Course, simCfg: SimConfig): string {
  return simCfg.overrides[course.id] || course.sem;
}

export function normalizeCustomCourse(raw: Partial<Course> & {semester?: string}): Course {
  const academicType =
    raw.academicType ||
    (raw.cat === 'ge' ? 'balance' : raw.cat === 'msc' ? 'majorBasic' : 'majorElec');
  const isGeFlag = !!(raw.isAbeekGeSel || raw.isAbeekGeReq);
  const abeekCat =
    raw.abeekCat ||
    (academicType === 'basicLib' || academicType === 'majorBasic'
      ? 'msc'
      : academicType === 'balance' || academicType === 'common'
        ? isGeFlag
          ? 'ge'
          : 'none'
        : academicType === 'freeElec'
          ? 'none'
          : 'major');
  const normalized: Course = {
    id: raw.id || `cc-${Date.now()}`,
    code: raw.code || '',
    sem: raw.sem || raw.semester || '3학년 1학기',
    name: raw.name || '사용자 등록 과목',
    cat: raw.cat || (abeekCat === 'none' ? 'common' : abeekCat),
    academicType,
    balanceArea: raw.balanceArea || null,
    abeekCat,
    isAbeekGeSel: academicType === 'balance' && !!raw.isAbeekGeSel,
    isAbeekGeReq: academicType === 'common' && !!raw.isAbeekGeReq,
    credits: Number(raw.credits) || 3,
    isGenArea: !!raw.isGenArea,
    isLab: !!raw.isLab,
    designStep: raw.designStep || 0,
    designCredits: raw.designCredits || 0,
    priority: raw.priority || 'rec',
    coding: raw.coding || '낮음',
    tracks: raw.tracks || ['사용자 추가'],
    prereqIds: Array.isArray(raw.prereqIds) ? raw.prereqIds : [],
    tip: raw.tip || '사용자 직접 추가 과목',
    custom: true,
    openTerm: 'both',
    mathLoad: 'low',
  };
  normalized.openTerm = getCourseOpenTerm(normalized);
  normalized.mathLoad = getCourseMathLoad(normalized);
  return normalized;
}

export function getAllCourses(customCourses: Course[]): Course[] {
  return [...COURSES_25, ...customCourses.map(normalizeCustomCourse)];
}

export interface RelevantLabCourse {
  id: string;
  name: string;
  typeLabel: string;
  sem: string;
  grade: string;
  rel: number;
}

export function getRelevantCoursesForLab(
  lab: Lab,
  allCourses: Course[],
  grades: Record<string, string>,
  simConfig: SimConfig,
  limit = 10,
): RelevantLabCourse[] {
  const labWords = `${lab.track} ${lab.research} ${(lab.filterTags || []).join(' ')}`
    .toLowerCase()
    .split(/[\s,/·()]+/)
    .filter((w) => w.length >= 2);

  return allCourses
    .filter((c) => {
      const g = grades[c.id] || '';
      const isMajorOrLab =
        c.academicType === 'majorReq' ||
        c.academicType === 'majorElec' ||
        c.isLab ||
        (c.designStep || 0) > 0 ||
        c.id === 'msc-bphys';
      return isMajorOrLab && isGradeActive(g);
    })
    .map((c) => {
      const g = grades[c.id] || '';
      const cText = `${c.name} ${(c.tracks || []).join(' ')}`.toLowerCase();
      let rel = isGradeEarned(g) ? 5 : 2;
      if (c.isLab || (c.designStep || 0) > 0) rel += 4;
      labWords.forEach((w) => {
        if (cText.includes(w)) rel += 6;
      });
      return {
        id: c.id,
        name: c.name.split(' [')[0],
        typeLabel: c.isLab
          ? '실험'
          : c.designStep
            ? `설계${c.designStep}`
            : c.academicType === 'majorReq'
              ? '전필'
              : '전선',
        sem: getEffectiveSem(c, simConfig),
        grade: g === 'PLAN' ? '수강예정' : g,
        rel,
      };
    })
    .sort((a, b) => b.rel - a.rel)
    .slice(0, limit);
}

export function computeAcademicStats(
  all: Course[],
  grades: Record<string, string>,
  simCfg: SimConfig,
  meta: AcademicMeta,
): AcademicStats {
  const byId: Record<string, Course> = Object.fromEntries(all.map((c) => [c.id, c]));
  const acRules = GRAD_RULES_ACADEMIC_25;
  const abRules = GRAD_RULES_ABEEK_25;
  const retakeEligibleSet = new Set<string>(RETAKE_RULES_SEJONG.eligibleGrades);

  let overallPoints = 0, overallGradedCr = 0, majorPoints = 0, majorGradedCr = 0;
  let commonEarned = 0, commonPlan = 0, balanceEarned = 0, balancePlan = 0;
  let basicLibEarned = 0, basicLibPlan = 0, freeElecEarned = 0, freeElecPlan = 0;
  let majorBasicEarned = 0, majorBasicPlan = 0, majorReqRawEarned = 0, majorReqRawPlan = 0;
  let majorElecRawEarned = 0, majorElecRawPlan = 0;
  let abeekGeEarned = 0, abeekGePlan = 0, abeekGeReqEarned = 0;
  let abeekGeSelEarnedCount = 0, abeekGeSelActiveCount = 0;
  let abeekMscEarned = 0, abeekMscPlan = 0, abeekMajorEarned = 0, abeekMajorPlan = 0;
  let genAreaEarned = 0, genAreaPlan = 0, labEarned = 0, labPlan = 0;
  let basicDesignEarned = false, basicDesignActive = false;
  let elemEarnedCount = 0, elemActiveCount = 0, elemDesignCrEarned = 0, elemDesignCrActive = 0;
  let capAEarned = false, capBEarned = false, capAActive = false, capBActive = false;
  let hw11EarnedCount = 0, hw11ActiveCount = 0;

  const balanceAreas: Record<BalanceArea, BalanceAreaProgress> = {
    history: {earned: [], planned: []},
    economy: {earned: [], planned: []},
    culture: {earned: [], planned: []},
    fusion: {earned: [], planned: []},
  };
  const takenCourses: string[] = [];
  const plannedCourses: string[] = [];
  const retakeCandidates: RetakeCandidate[] = [];
  const termMismatchAlerts: string[] = [];
  const termMismatchIds = new Set<string>();
  const designDeadlockAlerts: string[] = [];

  all.forEach((c) => {
    const g = grades[c.id] || '';
    const effSem = getEffectiveSem(c, simCfg);
    const cr = Number(c.credits) || 3;
    const aType = c.academicType || 'majorElec';
    const abCat = c.abeekCat || 'major';
    const shortName = c.name.split(' [')[0];
    const isMajorCourse = aType === 'majorReq' || aType === 'majorElec';
    const openTerm = getCourseOpenTerm(c);

    if (Object.prototype.hasOwnProperty.call(GRADE_POINTS, g)) {
      overallPoints += GRADE_POINTS[g] * cr;
      overallGradedCr += cr;
      if (isMajorCourse) {
        majorPoints += GRADE_POINTS[g] * cr;
        majorGradedCr += cr;
      }
      if (retakeEligibleSet.has(g)) {
        retakeCandidates.push({
          id: c.id,
          name: shortName,
          credits: cr,
          grade: g,
          gradePoint: GRADE_POINTS[g],
          isMajor: isMajorCourse,
          academicType: aType,
          openTerm,
          sem: effSem,
        });
      }
    }

    if (isGradeEarned(g)) {
      takenCourses.push(`${shortName} (${effSem} · ${g})`);
      if (aType === 'common') commonEarned += cr;
      else if (aType === 'balance') {
        balanceEarned += cr;
        if (c.balanceArea && balanceAreas[c.balanceArea]) {
          balanceAreas[c.balanceArea].earned.push(shortName);
        }
      } else if (aType === 'basicLib') basicLibEarned += cr;
      else if (aType === 'freeElec') freeElecEarned += cr;
      else if (aType === 'majorBasic') majorBasicEarned += cr;
      else if (aType === 'majorReq') majorReqRawEarned += cr;
      else majorElecRawEarned += cr;

      if (abCat === 'ge') abeekGeEarned += cr;
      else if (abCat === 'msc') abeekMscEarned += cr;
      else if (abCat === 'major') abeekMajorEarned += cr;

      if (c.isAbeekGeReq) abeekGeReqEarned += cr;
      if (c.isAbeekGeSel) abeekGeSelEarnedCount += 1;
      if (c.isGenArea) genAreaEarned += cr;
      if (c.isLab) labEarned += 1;
      if (c.designStep === 1) basicDesignEarned = true;
      if (c.designStep === 2) {
        elemEarnedCount += 1;
        elemDesignCrEarned += c.designCredits || 2;
      }
      if (c.id === 'm-41-capA') capAEarned = true;
      if (c.id === 'm-42-capB') capBEarned = true;
      if (HW11_MAJOR_REQ_IDS.includes(c.id)) hw11EarnedCount += 1;
    } else if (g === 'PLAN') {
      plannedCourses.push(`${shortName} (${effSem})`);
      if (aType === 'common') commonPlan += cr;
      else if (aType === 'balance') {
        balancePlan += cr;
        if (c.balanceArea && balanceAreas[c.balanceArea]) {
          balanceAreas[c.balanceArea].planned.push(shortName);
        }
      } else if (aType === 'basicLib') basicLibPlan += cr;
      else if (aType === 'freeElec') freeElecPlan += cr;
      else if (aType === 'majorBasic') majorBasicPlan += cr;
      else if (aType === 'majorReq') majorReqRawPlan += cr;
      else majorElecRawPlan += cr;

      if (abCat === 'ge') abeekGePlan += cr;
      else if (abCat === 'msc') abeekMscPlan += cr;
      else if (abCat === 'major') abeekMajorPlan += cr;

      if (c.isGenArea) genAreaPlan += cr;
      if (c.isLab) labPlan += 1;

      const placedTerm: OpenTerm = effSem.includes('1학기')
        ? '1'
        : effSem.includes('2학기')
          ? '2'
          : 'both';
      if (openTerm !== 'both' && placedTerm !== 'both' && openTerm !== placedTerm) {
        termMismatchIds.add(c.id);
        termMismatchAlerts.push(
          `[개설학기 불일치] "${shortName}"은 공식 ${openTerm}학기 개설 과목이나 ${effSem}에 배치됨 — 수강편람 확인 필요`,
        );
      }
    }

    if (isGradeActive(g)) {
      if (c.isAbeekGeSel) abeekGeSelActiveCount += 1;
      if (c.designStep === 1) basicDesignActive = true;
      if (c.designStep === 2) {
        elemActiveCount += 1;
        elemDesignCrActive += c.designCredits || 2;
      }
      if (c.id === 'm-41-capA') capAActive = true;
      if (c.id === 'm-42-capB') capBActive = true;
      if (HW11_MAJOR_REQ_IDS.includes(c.id)) hw11ActiveCount += 1;
    }
  });

  const majorReqEarned = Math.min(majorReqRawEarned, acRules.majorReq);
  const majorReqOverflowEarned = Math.max(0, majorReqRawEarned - acRules.majorReq);
  const majorElecEarned = majorElecRawEarned + majorReqOverflowEarned;
  const majorReqRawWithPlan = majorReqRawEarned + majorReqRawPlan;
  const majorReqWithPlan = Math.min(majorReqRawWithPlan, acRules.majorReq);
  const majorReqOverflowWithPlan = Math.max(0, majorReqRawWithPlan - acRules.majorReq);
  const majorElecWithPlan = majorElecRawEarned + majorElecRawPlan + majorReqOverflowWithPlan;
  const libEarned = commonEarned + balanceEarned + basicLibEarned;
  const libWithPlan = libEarned + commonPlan + balancePlan + basicLibPlan;
  const totalEarned =
    libEarned +
    freeElecEarned +
    majorBasicEarned +
    majorReqRawEarned +
    majorElecRawEarned +
    (Number(meta.extraCredits) || 0);
  const plannedCr =
    commonPlan +
    balancePlan +
    basicLibPlan +
    freeElecPlan +
    majorBasicPlan +
    majorReqRawPlan +
    majorElecRawPlan;
  const totalWithPlan = totalEarned + plannedCr;
  const designEarned =
    (basicDesignEarned ? 3 : 0) + elemDesignCrEarned + (capAEarned || capBEarned ? 3 : 0);
  const designWithPlan =
    (basicDesignActive ? 3 : 0) + elemDesignCrActive + (capAActive || capBActive ? 3 : 0);

  const cl = meta.classic;
  const classicTotal =
    (Number(cl.west) || 0) + (Number(cl.east) || 0) + (Number(cl.lit) || 0) + (Number(cl.sci) || 0);
  const classicPassed =
    (Number(cl.west) || 0) >= 4 &&
    (Number(cl.east) || 0) >= 2 &&
    (Number(cl.lit) || 0) >= 2 &&
    (Number(cl.sci) || 0) >= 2;
  const certPassedCount =
    (classicPassed ? 1 : 0) + (meta.certEng ? 1 : 0) + (meta.certSw ? 1 : 0);

  const balanceAreaKeys = Object.keys(balanceAreas) as BalanceArea[];
  const balanceAreasEarnedCount = balanceAreaKeys.filter((k) => balanceAreas[k].earned.length > 0).length;
  const balanceAreasActiveCount = balanceAreaKeys.filter(
    (k) => balanceAreas[k].earned.length + balanceAreas[k].planned.length > 0,
  ).length;
  const totalBalanceActive = balanceAreaKeys.reduce(
    (acc, k) => acc + balanceAreas[k].earned.length + balanceAreas[k].planned.length,
    0,
  );
  const geSelMin = abRules.geSelMinCount || 2;

  const dangerAlerts: string[] = [];
  const warnAlerts: string[] = [];
  const tipAlerts: string[] = [];
  const brokenCourseIds = new Set<string>();

  all.forEach((course) => {
    const g = grades[course.id] || '';
    if (!isGradeActive(g)) return;
    const cSem = getEffectiveSem(course, simCfg);
    const cRank = SEM_RANK[cSem] || 99;
    (course.prereqIds || []).forEach((pid) => {
      const pre = byId[pid];
      if (!pre) return;
      const pg = grades[pid] || '';
      const pSem = getEffectiveSem(pre, simCfg);
      const pRank = SEM_RANK[pSem] || 0;
      const cShort = course.name.split(' [')[0];
      const pShort = pre.name.split(' [')[0];
      if (!isGradeActive(pg)) {
        dangerAlerts.push(`[선후수 위반] "${cShort}" 수강 전 필수 선수 "${pShort}" 미이수!`);
        brokenCourseIds.add(course.id);
      } else if (course.designStep === 3 && pid === 'm-22-d1') {
        if (pRank >= cRank) {
          dangerAlerts.push(`[설계 순서 위반] "${cShort}"은 반드시 "기초설계" 이후 학기에 배치해야 합니다.`);
          brokenCourseIds.add(course.id);
        }
      } else if (course.designStep === 2 && pid === 'm-22-d1') {
        if (pRank > cRank) {
          dangerAlerts.push(`[설계 순서 위반] "${cShort}"(${cSem})이 "기초설계"(${pSem})보다 앞 학기입니다.`);
          brokenCourseIds.add(course.id);
        }
      } else if (pRank >= cRank && !(isGradeEarned(g) && isGradeEarned(pg))) {
        dangerAlerts.push(`[학기 순서 위반] "${cShort}"(${cSem}) 수강 전 "${pShort}"(${pSem})을 먼저 이수해야 합니다.`);
        brokenCourseIds.add(course.id);
      } else if (isGradeEarned(g) && pg === 'PLAN') {
        warnAlerts.push(`[이수순서 확인] "${cShort}"은 이수완료인데 선수 "${pShort}"이 아직 수강예정입니다.`);
      }
    });
  });

  if ((elemActiveCount > 0 || capAActive || capBActive) && !basicDesignActive) {
    const msg = '[설계 순서 위반] 2-2 "기초설계" 이수 전 수강한 요소설계·캡스톤은 설계 학점이 인정되지 않습니다.';
    dangerAlerts.push(msg);
    designDeadlockAlerts.push(msg);
    all
      .filter((x) => (x.designStep === 2 || x.designStep === 3) && isGradeActive(grades[x.id]))
      .forEach((x) => brokenCourseIds.add(x.id));
  }

  if (capAActive || capBActive) {
    if (elemActiveCount < abRules.elementMinCount) {
      const msg = `[캡스톤 선수 위반] "요소설계 2과목 이상" 이수(또는 1과목 병수) 후 캡스톤 수강 가능합니다. (현재 ${elemActiveCount}/2과목)`;
      dangerAlerts.push(msg);
      designDeadlockAlerts.push(msg);
      if (capAActive) brokenCourseIds.add('m-41-capA');
      if (capBActive) brokenCourseIds.add('m-42-capB');
    } else {
      const elems = all.filter((x) => x.designStep === 2 && isGradeActive(grades[x.id]));
      all
        .filter((x) => (x.id === 'm-41-capA' || x.id === 'm-42-capB') && isGradeActive(grades[x.id]))
        .forEach((cap) => {
          const capRank = SEM_RANK[getEffectiveSem(cap, simCfg)] || 7;
          const after = elems.filter((e) => (SEM_RANK[getEffectiveSem(e, simCfg)] || 0) > capRank);
          const before = elems.filter((e) => (SEM_RANK[getEffectiveSem(e, simCfg)] || 0) < capRank);
          if (after.length) {
            const msg = `[캡스톤 후 요소설계 경고] "${cap.name.split(' [')[0]}" 이후 배치된 요소설계(${after.map((e) => e.name.split(' [')[0]).join(', ')})는 불인정 위험!`;
            dangerAlerts.push(msg);
            designDeadlockAlerts.push(msg);
            after.forEach((e) => brokenCourseIds.add(e.id));
          }
          if (before.length === 0) {
            const msg = `[설계 병수 한도 초과] "${cap.name.split(' [')[0]}"은 요소설계 최대 1과목만 병수 허용됩니다. 직전 학기에 요소설계 최소 1과목 선이수 필수!`;
            dangerAlerts.push(msg);
            designDeadlockAlerts.push(msg);
            brokenCourseIds.add(cap.id);
          }
        });
    }
  }

  if (!basicDesignActive && totalEarned >= 55) {
    designDeadlockAlerts.push(
      '[설계 임계경로(초과학기 주의)] "기초설계(2학기 전용)"가 미계획 상태입니다. 3-2까지 미이수 시 4학년 캡스톤 진입 불가로 졸업이 지연됩니다.',
    );
  } else if (basicDesignActive && byId['m-22-d1']) {
    const d1Rank = SEM_RANK[getEffectiveSem(byId['m-22-d1'], simCfg)] || 4;
    if (d1Rank >= 7) {
      designDeadlockAlerts.push(
        '[설계 임계경로 데드락] "기초설계"가 4학년에 배치되어 후속 요소설계·캡스톤 연쇄 이수가 4년 내 불가능합니다.',
      );
    }
  }

  if (totalBalanceActive >= 3 && abeekGeSelActiveCount < geSelMin) {
    dangerAlerts.push(
      `[ABEEK 전문교양 미달] 균형교양 ${totalBalanceActive}과목 중 ABEEK 지정 과목이 ${abeekGeSelActiveCount}/${geSelMin}과목입니다. 지정 6과목(세계사·동서양·경영·경제·컴겜·융합예술)에서 2과목+ 필수.`,
    );
  } else if (totalBalanceActive === 2 && abeekGeSelActiveCount === 0) {
    dangerAlerts.push('[ABEEK 전문교양 미달 위험] 선택한 균형교양 2과목 모두 ABEEK 비지정입니다.');
  } else if (totalBalanceActive === 2 && abeekGeSelActiveCount === 1) {
    warnAlerts.push('[ABEEK 6택2 주의] 남은 균형교양 1과목은 반드시 ABEEK 지정 6과목 중에서 선택하세요.');
  }

  termMismatchAlerts.forEach((msg) => warnAlerts.push(msg));
  if (isGradeActive(grades['ge-c4'])) {
    warnAlerts.push('[과목명 혼동 주의] "현대예술의이해(011319)"는 균필만 인정·ABEEK 불인정입니다. ABEEK 지정은 "융합예술의이해(011316)"입니다.');
  }
  if (isGradeActive(grades['ge-ec4'])) {
    warnAlerts.push('[개설 확인] "현대사회와법(011315)"은 2026-1·2 미개설 이력이 있어 개설 여부를 확인하세요.');
  }
  if (isGradeActive(grades['cc-career2']) && (SEM_RANK[getEffectiveSem(byId['cc-career2'], simCfg)] || 0) < 5) {
    warnAlerts.push('[이수시기 유의] "취창업과진로설계(011183)" 공식 이수시기는 3~4학년입니다.');
  }
  if (!isGradeActive(grades['ge-write'])) warnAlerts.push('[1학년 미이수 필수] "문제해결을위한글쓰기와발표(3학점)" 미계획 (공필+ABEEK 인필).');
  if (!isGradeActive(grades['ge-eng'])) warnAlerts.push('[1학년 미이수 필수] "대학영어(2학점)" 미계획 (공필+ABEEK 인필).');
  if (!isGradeActive(grades['cc-startup'])) warnAlerts.push('[공통필수 미계획] "창업과기업가정신1(1학점, 2~4학년)" 미계획.');
  if (!isGradeActive(grades['cc-career2'])) warnAlerts.push('[공통필수 미계획] "취창업과진로설계(1학점, 3~4학년)" 미계획.');
  if (!isGradeActive(grades['msc-bphys'])) warnAlerts.push('[ABEEK MSC 미완성] 2-1 "기초전자물리(3학점)"를 이수해야 MSC 27/27 완성.');
  if (labEarned + labPlan < abRules.labCount) warnAlerts.push('[실험 필수 미계획] 지정 5과목 중 1과목 이상 필수입니다.');

  balanceAreaKeys.forEach((k) => {
    const cnt = balanceAreas[k].earned.length + balanceAreas[k].planned.length;
    if (cnt >= 2) warnAlerts.push(`[균형교양 중복] '${BALANCE_AREA_LABELS[k]}' 영역 ${cnt}과목 선택됨 (서로 다른 3영역 필수).`);
  });

  if (freeElecEarned > 0 && Number(meta.extraCredits) > 0) {
    tipAlerts.push(`[중복 합산 확인] 교선/자선(${freeElecEarned}학점)과 기타 학점(${meta.extraCredits}학점)이 동시 입력되었습니다.`);
  }
  if (capAActive && capBActive) {
    tipAlerts.push('[설계 학점 안내] 캡스톤A·B 모두 이수해도 공식 설계 학점은 3학점만 인정됩니다.');
  }
  if (grades['m-41-fab'] === 'PLAN') {
    tipAlerts.push('[학과공지 유의] 전자소자공정실험(반도체공정실험)은 2026-1 폐강 이력이 있어 사전 개설 확인 권장.');
  }
  tipAlerts.push(
    `[비코딩 전필 11과목 전략] HW·통신·광학 11과목: ${hw11EarnedCount}/11 이수 (예정 포함 ${hw11ActiveCount}/11) → 전필 33/33 & 일반영역 33/24 동시 충족.`,
  );

  return {
    meta,
    simCfg,
    overallPoints,
    majorPoints,
    plannedCr,
    overallGpa: overallGradedCr ? overallPoints / overallGradedCr : 0,
    overallGradedCr,
    majorGpa: majorGradedCr ? majorPoints / majorGradedCr : 0,
    majorGradedCr,
    commonEarned,
    commonWithPlan: commonEarned + commonPlan,
    balanceEarned,
    balanceWithPlan: balanceEarned + balancePlan,
    basicLibEarned,
    basicLibWithPlan: basicLibEarned + basicLibPlan,
    libEarned,
    libWithPlan,
    freeElecEarned,
    freeElecWithPlan: freeElecEarned + freeElecPlan,
    majorBasicEarned,
    majorBasicWithPlan: majorBasicEarned + majorBasicPlan,
    majorReqEarned,
    majorReqWithPlan,
    majorReqOverflowEarned,
    majorReqOverflowWithPlan,
    majorElecEarned,
    majorElecWithPlan,
    totalEarned,
    totalWithPlan,
    balanceAreas,
    balanceAreasEarnedCount,
    balanceAreasActiveCount,
    classicTotal,
    classicPassed,
    certPassedCount,
    abeekGeEarned,
    abeekGeWithPlan: abeekGeEarned + abeekGePlan,
    abeekGeReqEarned,
    abeekGeSelEarnedCount,
    abeekGeSelActiveCount,
    abeekMscEarned,
    abeekMscWithPlan: abeekMscEarned + abeekMscPlan,
    abeekMajorEarned,
    abeekMajorWithPlan: abeekMajorEarned + abeekMajorPlan,
    genAreaEarned,
    genAreaWithPlan: genAreaEarned + genAreaPlan,
    designEarned,
    designWithPlan,
    elemEarnedCount,
    elemActiveCount,
    labEarned,
    labWithPlan: labEarned + labPlan,
    hw11EarnedCount,
    hw11ActiveCount,
    takenCourses,
    plannedCourses,
    retakeCandidates,
    termMismatchAlerts,
    termMismatchIds,
    designDeadlockAlerts,
    dangerAlerts,
    warnAlerts,
    tipAlerts,
    brokenCourseIds,
  };
}

export interface RankerItem {
  course: Course;
  shortName: string;
  openTerm: OpenTerm;
  mathLoad: MathLevel;
  totalScore: number;
  gradPts: number;
  jobPts: number;
  labPts: number;
  mathAdj: number;
  likedJobHits: number;
  reasons: string[];
  matchedJobs: string[];
  matchedLabs: string[];
  missingPrereqs: string[];
}

function normCourseTok(str: string): string {
  return String(str || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toLowerCase();
}

export function inferDefaultRankerSem(
  stats: AcademicStats,
  grades: Record<string, string>,
  gradeYear: string,
): string {
  if (gradeYear === '2') {
    const done21 = isGradeEarned(grades['msc-bphys']) && isGradeEarned(grades['m-21-elec']);
    return done21 ? '2학년 2학기' : '2학년 1학기';
  }
  if (gradeYear === '3') {
    const done31 = isGradeEarned(grades['m-31-ec1']) || isGradeEarned(grades['m-31-semi']);
    return done31 ? '3학년 2학기' : '3학년 1학기';
  }
  const cr = stats.totalEarned;
  if (cr < 42) return '2학년 1학기';
  if (cr < 60) return '2학년 2학기';
  if (cr < 78) return '3학년 1학기';
  if (cr < 96) return '3학년 2학기';
  if (cr < 114) return '4학년 1학기';
  return '4학년 2학기';
}

export function computeTripleValueTop10(
  all: Course[],
  grades: Record<string, string>,
  cfg: SimConfig,
  s: AcademicStats,
  targetSem: string,
  opts: {
    onlyOpenTerm: boolean;
    codingPref: string;
    mathPref: string;
    workStyle: string;
    votes: Record<string, ExploreVote>;
    jobs: Job[];
    bookmarkedLabs: Lab[];
  },
): RankerItem[] {
  const byId = Object.fromEntries(all.map((c) => [c.id, c]));
  const targetRank = SEM_RANK[targetSem] || 3;
  const targetTerm = targetSem.includes('1학기') ? '1' : '2';
  const aliasMap: Record<string, string> = {
    전자기1: '전자기학1',
    전자기2: '전자기학2',
    반도체공학: '고급물리전자',
  };

  const targetJobs = opts.jobs
    .filter((j) => {
      if (j.exploreGroup && opts.votes[j.exploreGroup] === 'skip') return false;
      if (opts.codingPref === 'low' && j.codingLevel === 'high') return false;
      if (opts.mathPref === 'low' && j.mathLevel === 'high') return false;
      return true;
    })
    .map((j) => ({...j, _liked: !!(j.exploreGroup && opts.votes[j.exploreGroup] === 'like')}))
    .sort(
      (a, b) =>
        (b._liked ? 2 : 0) - (a._liked ? 2 : 0) ||
        (b.workStyle === opts.workStyle ? 1 : 0) - (a.workStyle === opts.workStyle ? 1 : 0),
    );

  const candidates = all.filter((c) => {
    if (isGradeActive(grades[c.id])) return false;
    const openTerm = getCourseOpenTerm(c);
    if (opts.onlyOpenTerm && openTerm !== 'both' && openTerm !== targetTerm) return false;
    return true;
  });

  return candidates
    .map((c) => {
      let gradPts = 0, jobPts = 0, labPts = 0, mathAdj = 0, penalty = 0;
      const reasons: string[] = [];
      const aType = c.academicType || 'majorElec';
      const shortName = c.name.split(' [')[0].split(' (')[0];
      const openTerm = getCourseOpenTerm(c);
      const mathLoad = getCourseMathLoad(c);

      const missingPrereqs: string[] = [];
      (c.prereqIds || []).forEach((pid) => {
        const pg = grades[pid] || '';
        const pre = byId[pid];
        if (!isGradeActive(pg)) {
          missingPrereqs.push(pre ? pre.name.split(' [')[0].split(' (')[0] : pid);
        } else if (pg === 'PLAN' && pre) {
          const pRank = SEM_RANK[getEffectiveSem(pre, cfg)] || 0;
          const allowCo = c.designStep === 2 && pid === 'm-22-d1';
          if (allowCo ? pRank > targetRank : pRank >= targetRank) {
            missingPrereqs.push(`${pre.name.split(' [')[0].split(' (')[0]}(선행필요)`);
          }
        }
      });
      if (c.designStep === 3) {
        const elemsBefore = all.filter(
          (e) =>
            e.designStep === 2 &&
            isGradeActive(grades[e.id]) &&
            (SEM_RANK[getEffectiveSem(e, cfg)] || 0) < targetRank,
        ).length;
        if (elemsBefore < 1) missingPrereqs.push('요소설계 선이수(1+)');
      }
      if (missingPrereqs.length) penalty -= 35;

      if (c.isAbeekGeReq) {
        gradPts += 46;
        reasons.push('필수 공필+ABEEK인필');
      } else if (aType === 'common') {
        if (c.id === 'cc-career2' && targetRank < 5) {
          gradPts += 10;
          reasons.push('공필(3~4학년 권장)');
        } else {
          gradPts += 34;
          reasons.push('미이수 공통필수');
        }
      }
      if (c.abeekCat === 'msc' && s.abeekMscWithPlan < GRAD_RULES_ABEEK_25.msc) {
        gradPts += 45;
        reasons.push('ABEEK MSC 완성');
      }
      if (aType === 'balance' && c.balanceArea && s.balanceAreas[c.balanceArea]) {
        const areaInfo = s.balanceAreas[c.balanceArea];
        const areaEmpty = areaInfo.earned.length + areaInfo.planned.length === 0;
        if (areaEmpty && c.isAbeekGeSel && s.abeekGeSelActiveCount < GRAD_RULES_ABEEK_25.geSelMinCount) {
          gradPts += 36;
          reasons.push('균필+ABEEK 1타2피');
        } else if (areaEmpty && s.balanceAreasActiveCount < 3) {
          gradPts += 22;
          reasons.push('균필 3영역 충족');
        } else {
          penalty -= 12;
        }
      }
      if (c.designStep === 1 && s.designWithPlan < GRAD_RULES_ABEEK_25.design) {
        gradPts += 44;
        reasons.push('설계① 임계경로');
      } else if (
        c.designStep === 2 &&
        s.elemActiveCount < GRAD_RULES_ABEEK_25.elementMinCount &&
        c.priority !== 'avoid'
      ) {
        gradPts += 35;
        reasons.push('설계② 요소설계');
      } else if (
        c.designStep === 3 &&
        s.designWithPlan < GRAD_RULES_ABEEK_25.design &&
        !missingPrereqs.length
      ) {
        gradPts += 38;
        reasons.push('설계③ 캡스톤');
      }
      if (c.isLab && s.labWithPlan < GRAD_RULES_ABEEK_25.labCount && c.priority !== 'avoid') {
        gradPts += 32;
        reasons.push('ABEEK 실험필수');
      }
      if (aType === 'majorReq' && s.majorReqWithPlan < GRAD_RULES_ACADEMIC_25.majorReq) {
        gradPts += 24;
        reasons.push('전공필수');
      } else if (
        aType === 'majorElec' &&
        s.majorElecWithPlan < GRAD_RULES_ACADEMIC_25.majorElec &&
        c.priority !== 'avoid'
      ) {
        gradPts += 10;
      }
      if (c.isGenArea && s.genAreaWithPlan < GRAD_RULES_ABEEK_25.genArea) {
        gradPts += 10;
        reasons.push('일반영역');
      }
      if (HW11_MAJOR_REQ_IDS.includes(c.id)) gradPts += 8;
      if (c.priority === 'must' && aType !== 'common') gradPts += 8;
      if (opts.codingPref === 'low' && c.priority === 'avoid') penalty -= 32;
      else if (opts.codingPref === 'mid' && c.priority === 'avoid') penalty -= 12;

      if (opts.mathPref === 'low') {
        if (
          (aType === 'majorReq' || aType === 'majorElec' || c.id === 'ge-e3' || c.id === 'ge-e4') &&
          mathLoad === 'low' &&
          c.priority !== 'avoid'
        ) {
          mathAdj += 8;
          if (!reasons.includes('📉 저수학 고효율')) reasons.push('📉 저수학 고효율');
        } else if (aType === 'majorElec' && mathLoad === 'high') {
          mathAdj -= 14;
        }
      }

      const cNorm = normCourseTok(shortName);
      const matchedJobs: string[] = [];
      let likedJobHits = 0;
      targetJobs.forEach((job) => {
        const toks = expandSubjectTokens(job.subjects);
        const hit = toks.some((tok) => {
          const tn = normCourseTok(tok);
          const an = normCourseTok(aliasMap[tok] || '');
          return cNorm === tn || (an && cNorm === an) || (tn.length >= 3 && cNorm.startsWith(tn));
        });
        if (hit) {
          matchedJobs.push(job.category);
          if (job._liked) likedJobHits++;
        }
      });
      if (matchedJobs.length) jobPts = Math.min(30, matchedJobs.length * 4 + likedJobHits * 5 + 4);

      const cText = `${c.name} ${(c.tracks || []).join(' ')}`.toLowerCase();
      const matchedLabs: string[] = [];
      opts.bookmarkedLabs.forEach((lab) => {
        const lText = `${lab.track} ${lab.research} ${(lab.filterTags || []).join(' ')}`.toLowerCase();
        const hit = LAB_COURSE_TOPIC_RULES.some(
          (rule) =>
            rule.labKws.some((lk) => lText.includes(lk)) &&
            rule.courseKws.some((ck) => cText.includes(ck)),
        );
        if (hit) matchedLabs.push(lab.prof.split(' ')[0]);
      });
      const uniqueLabs = [...new Set(matchedLabs)];
      if (uniqueLabs.length) labPts = Math.min(20, 14 + uniqueLabs.length * 3);

      const totalScore = Math.max(0, gradPts + jobPts + labPts + mathAdj + penalty);
      return {
        course: c,
        shortName,
        openTerm,
        mathLoad,
        totalScore,
        gradPts,
        jobPts,
        labPts,
        mathAdj,
        likedJobHits,
        reasons: reasons.slice(0, 3),
        matchedJobs,
        matchedLabs: uniqueLabs,
        missingPrereqs,
      };
    })
    .filter((item) => item.totalScore > 10)
    .sort(
      (a, b) =>
        b.totalScore - a.totalScore ||
        b.likedJobHits - a.likedJobHits ||
        b.matchedJobs.length - a.matchedJobs.length,
    )
    .slice(0, 10);
}
