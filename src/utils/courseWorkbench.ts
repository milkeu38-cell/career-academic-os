import {
  GRADE_POINTS,
  SEM_RANK,
  getEffectiveSem,
  isGradeEarned,
} from '../core/academicEngine';
import {
  GRAD_RULES_ACADEMIC_25,
  RETAKE_RULES_SEJONG,
  getCourseMathLoad,
} from '../data/curriculum_25';
import type {
  AcademicCourseType,
  AcademicStats,
  Course,
  MathLevel,
  SimConfig,
} from '../types/domain';

export type CourseGroupMode = 'semester' | 'category' | 'gradeTier' | 'flat';

export type CourseSortKey =
  | 'semester_asc'
  | 'grade_desc'
  | 'grade_asc'
  | 'credits_desc'
  | 'math_asc'
  | 'category'
  | 'name_asc';

export type CourseSortDirection = 'asc' | 'desc';

export type CourseStatusQuickFilter =
  | 'all'
  | 'completed'
  | 'uncompleted'
  | 'retakeable'
  | 'grade_a'
  | 'grade_b'
  | 'planned';

export type CourseYearFilter = 'all' | '1' | '2' | '3' | '4';
export type CourseCategoryFilter = 'all' | AcademicCourseType;
export type CourseAbeekFilter = 'all' | 'msc' | 'design' | 'lab' | 'ge';
export type CourseMathFilter = 'all' | MathLevel;

export interface CourseFilterState {
  query: string;
  status: CourseStatusQuickFilter;
  year: CourseYearFilter;
  category: CourseCategoryFilter;
  abeek: CourseAbeekFilter;
  mathLoad: CourseMathFilter;
  legacyPreset?: string;
}

export type GradeVisualTier =
  | 'grade-a'
  | 'grade-b'
  | 'grade-retake'
  | 'grade-fail'
  | 'grade-pass'
  | 'grade-plan'
  | 'grade-none';

export interface CourseSummaryCounts {
  total: number;
  completed: number;
  uncompleted: number;
  retakeable: number;
  gradeA: number;
  gradeB: number;
  planned: number;
  earnedCredits: number;
  plannedCredits: number;
}

export interface CourseGroupBucket {
  key: string;
  label: string;
  subLabel?: string;
  courses: Course[];
  courseCount: number;
  totalCredits: number;
  earnedCredits: number;
  plannedCredits: number;
  completedCount: number;
  gpa: number | null;
  gradedCredits: number;
  isAllCompleted: boolean;
  isYear1: boolean;
  tone: 'default' | 'success' | 'info' | 'warning' | 'danger' | 'accent';
}

export const DEFAULT_COURSE_FILTER_STATE: CourseFilterState = {
  query: '',
  status: 'all',
  year: 'all',
  category: 'all',
  abeek: 'all',
  mathLoad: 'all',
};

export const COURSE_CATEGORY_LABELS: Record<AcademicCourseType, string> = {
  majorReq: '전공필수',
  majorElec: '전공선택',
  majorBasic: '전공기초',
  common: '공통필수',
  balance: '균형교양',
  basicLib: '학문기초',
  freeElec: '교선·자선',
};

export const COURSE_CATEGORY_SHORT_LABELS: Record<AcademicCourseType, string> = {
  majorReq: '전필',
  majorElec: '전선',
  majorBasic: '전기',
  common: '공통필수',
  balance: '균형교양',
  basicLib: '학문기초',
  freeElec: '교선/자선',
};

export const COURSE_SORT_OPTIONS: ReadonlyArray<{value: CourseSortKey; label: string}> = [
  {value: 'semester_asc', label: '권장학기순'},
  {value: 'grade_desc', label: '성적 높은순'},
  {value: 'grade_asc', label: '성적 낮은순 (재수강 우선)'},
  {value: 'credits_desc', label: '학점 높은순'},
  {value: 'math_asc', label: '수학부담 낮은순'},
  {value: 'category', label: '이수구분순'},
  {value: 'name_asc', label: '과목명 가나다순'},
] as const;

const RETAKE_ELIGIBLE_SET = new Set<string>(RETAKE_RULES_SEJONG.eligibleGrades);

const GRADE_DESC_RANK: Record<string, number> = {
  'A+': 1,
  A0: 2,
  'B+': 3,
  B0: 4,
  'C+': 5,
  C0: 6,
  'D+': 7,
  D0: 8,
  F: 9,
  P: 10,
  PLAN: 11,
  '': 12,
};

const GRADE_ASC_RANK: Record<string, number> = {
  F: 1,
  D0: 2,
  'D+': 3,
  C0: 4,
  'C+': 5,
  B0: 6,
  'B+': 7,
  A0: 8,
  'A+': 9,
  P: 10,
  PLAN: 11,
  '': 12,
};

const CATEGORY_SORT_RANK: Record<AcademicCourseType, number> = {
  majorReq: 1,
  majorBasic: 2,
  majorElec: 3,
  common: 4,
  balance: 5,
  basicLib: 6,
  freeElec: 7,
};

const MATH_LOAD_RANK: Record<MathLevel, number> = {
  low: 0,
  mid: 1,
  high: 2,
};

const STANDARD_SEMESTERS: readonly string[] = [
  '1학년 1학기',
  '1학년 2학기',
  '2학년 1학기',
  '2학년 2학기',
  '3학년 1학기',
  '3학년 2학기',
  '4학년 1학기',
  '4학년 2학기',
] as const;

const STANDARD_SEMESTER_SET = new Set<string>(STANDARD_SEMESTERS);

const CATEGORY_GROUP_ORDER: readonly AcademicCourseType[] = [
  'majorReq',
  'majorElec',
  'majorBasic',
  'common',
  'balance',
  'basicLib',
  'freeElec',
] as const;

const CATEGORY_TARGET_CREDITS: Record<AcademicCourseType, number | null> = {
  majorReq: GRAD_RULES_ACADEMIC_25.majorReq,
  majorElec: GRAD_RULES_ACADEMIC_25.majorElec,
  majorBasic: GRAD_RULES_ACADEMIC_25.majorBasic,
  common: GRAD_RULES_ACADEMIC_25.commonReq,
  balance: GRAD_RULES_ACADEMIC_25.balance,
  basicLib: GRAD_RULES_ACADEMIC_25.basicLib,
  freeElec: null,
};

/** Sejong Regulation Art. 10: C+, C0, D+, D0, F are retakeable; P is NOT retakeable. */
export function isCourseRetakeable(grade?: string): boolean {
  return Boolean(grade && RETAKE_ELIGIBLE_SET.has(grade));
}

export function getGradeVisualTier(grade?: string): GradeVisualTier {
  if (!grade) return 'grade-none';
  if (grade === 'A+' || grade === 'A0') return 'grade-a';
  if (grade === 'B+' || grade === 'B0') return 'grade-b';
  if (grade === 'C+' || grade === 'C0' || grade === 'D+' || grade === 'D0') {
    return 'grade-retake';
  }
  if (grade === 'F') return 'grade-fail';
  if (grade === 'P') return 'grade-pass';
  if (grade === 'PLAN') return 'grade-plan';
  return 'grade-none';
}

export function getCourseYear(
  course: Course,
  simConfig: SimConfig,
): '1' | '2' | '3' | '4' | 'other' {
  const effSem = getEffectiveSem(course, simConfig);
  if (effSem.startsWith('1학년')) return '1';
  if (effSem.startsWith('2학년')) return '2';
  if (effSem.startsWith('3학년')) return '3';
  if (effSem.startsWith('4학년')) return '4';
  return 'other';
}

export function formatCompactSem(sem: string): string {
  return sem
    .replace('학년 ', '-')
    .replace('학기', '')
    .replace('2~4학년 공통필수', '공필')
    .replace('2~4학년 균형·전문교양', '균형');
}

export function formatAbeekLabel(c: Course): string {
  const parts: string[] = [];
  if (c.designStep) {
    parts.push(
      c.designStep === 1
        ? '기초설계(3)'
        : c.designStep === 2
          ? `요소설계(${c.designCredits || 2})`
          : '캡스톤(3)',
    );
  }
  if (c.isLab) parts.push('실험');
  if (c.abeekCat === 'msc') parts.push('MSC');
  else if (c.abeekCat === 'ge') parts.push(c.isAbeekGeReq ? '전문인필' : '전문지정');
  else if (c.abeekCat === 'major' && parts.length === 0) parts.push('공학주제');
  if (c.isGenArea && parts.length === 0) parts.push('일반영역');
  return parts.length > 0 ? parts.join(' · ') : '-';
}

export function getAbeekVisualKind(c: Course): 'design' | 'lab' | 'msc' | 'ge' | 'neutral' {
  if (c.designStep) return 'design';
  if (c.isLab) return 'lab';
  if (c.abeekCat === 'msc') return 'msc';
  if (c.abeekCat === 'ge') return 'ge';
  return 'neutral';
}

export function mapLegacyCourseFilter(legacyFilter: string): Partial<CourseFilterState> {
  switch (legacyFilter) {
    case 'pending':
      return {status: 'uncompleted'};
    case 'majorReq':
      return {category: 'majorReq'};
    case 'majorElec':
      return {category: 'majorElec'};
    case 'balance':
      return {category: 'balance'};
    case 'msc':
      return {abeek: 'msc'};
    case 'design':
      return {abeek: 'design'};
    case 'abeekGe':
      return {abeek: 'ge'};
    case 'lowmath':
      return {mathLoad: 'low'};
    case 'must':
    case 'avoid':
    case 'genArea':
      return {legacyPreset: legacyFilter};
    default:
      return {};
  }
}

export function hasActiveCourseFilters(filter: CourseFilterState): boolean {
  return Boolean(
    filter.query.trim() ||
      filter.status !== 'all' ||
      filter.year !== 'all' ||
      filter.category !== 'all' ||
      filter.abeek !== 'all' ||
      filter.mathLoad !== 'all' ||
      filter.legacyPreset,
  );
}

export function computeCourseSummary(
  courses: Course[],
  grades: Record<string, string>,
): CourseSummaryCounts {
  let completed = 0;
  let uncompleted = 0;
  let retakeable = 0;
  let gradeA = 0;
  let gradeB = 0;
  let planned = 0;
  let earnedCredits = 0;
  let plannedCredits = 0;

  for (const c of courses) {
    const g = grades[c.id] || '';
    const cr = Number(c.credits) || 0;

    if (isGradeEarned(g)) {
      completed += 1;
      earnedCredits += cr;
    } else {
      uncompleted += 1;
    }

    if (g === 'A+' || g === 'A0') gradeA += 1;
    else if (g === 'B+' || g === 'B0') gradeB += 1;
    else if (g === 'PLAN') {
      planned += 1;
      plannedCredits += cr;
    }

    if (isCourseRetakeable(g)) {
      retakeable += 1;
    }
  }

  return {
    total: courses.length,
    completed,
    uncompleted,
    retakeable,
    gradeA,
    gradeB,
    planned,
    earnedCredits,
    plannedCredits,
  };
}

export function filterCourses(
  courses: Course[],
  grades: Record<string, string>,
  simConfig: SimConfig,
  filter: CourseFilterState,
  professorNameByCourseId?: ReadonlyMap<string, string>,
): Course[] {
  const kw = filter.query.trim().toLowerCase();

  return courses.filter((c) => {
    const g = grades[c.id] || '';
    const aType = c.academicType || 'majorElec';
    const mathLoad = getCourseMathLoad(c);

    // 1) Status quick filter
    if (filter.status === 'completed' && !isGradeEarned(g)) return false;
    if (filter.status === 'uncompleted' && isGradeEarned(g)) return false;
    if (filter.status === 'retakeable' && !isCourseRetakeable(g)) return false;
    if (filter.status === 'grade_a' && g !== 'A+' && g !== 'A0') return false;
    if (filter.status === 'grade_b' && g !== 'B+' && g !== 'B0') return false;
    if (filter.status === 'planned' && g !== 'PLAN') return false;

    // 2) Year filter
    if (filter.year !== 'all' && getCourseYear(c, simConfig) !== filter.year) {
      return false;
    }

    // 3) Category filter
    if (filter.category !== 'all' && aType !== filter.category) {
      return false;
    }

    // 4) ABEEK filter
    if (filter.abeek === 'msc' && c.abeekCat !== 'msc') return false;
    if (filter.abeek === 'design' && !c.designStep) return false;
    if (filter.abeek === 'lab' && !c.isLab) return false;
    if (filter.abeek === 'ge' && c.abeekCat !== 'ge') return false;

    // 5) Math load filter
    if (filter.mathLoad !== 'all' && mathLoad !== filter.mathLoad) {
      return false;
    }

    // 6) Optional legacy deep-link presets
    if (filter.legacyPreset === 'must' && c.priority !== 'must') return false;
    if (filter.legacyPreset === 'avoid' && c.priority !== 'avoid') return false;
    if (filter.legacyPreset === 'genArea' && !c.isGenArea) return false;

    // 7) Text search (name, code, tracks, professor, tip)
    if (!kw) return true;
    const profName = professorNameByCourseId?.get(c.id) || '';
    const haystack = `${c.name} ${c.code || ''} ${(c.tracks || []).join(' ')} ${profName} ${c.tip || ''}`.toLowerCase();
    return haystack.includes(kw);
  });
}

function compareBySemesterThenName(a: Course, b: Course, simConfig: SimConfig): number {
  const ra = SEM_RANK[getEffectiveSem(a, simConfig)] ?? 99;
  const rb = SEM_RANK[getEffectiveSem(b, simConfig)] ?? 99;
  if (ra !== rb) return ra - rb;
  const ca = CATEGORY_SORT_RANK[a.academicType || 'majorElec'] ?? 99;
  const cb = CATEGORY_SORT_RANK[b.academicType || 'majorElec'] ?? 99;
  if (ca !== cb) return ca - cb;
  return a.name.localeCompare(b.name, 'ko');
}

export function sortCourses(
  courses: Course[],
  grades: Record<string, string>,
  simConfig: SimConfig,
  sortKey: CourseSortKey,
  sortDir: CourseSortDirection = 'asc',
): Course[] {
  const dir = sortDir === 'desc' ? -1 : 1;

  return [...courses].sort((a, b) => {
    const ga = grades[a.id] || '';
    const gb = grades[b.id] || '';

    switch (sortKey) {
      case 'semester_asc': {
        const ra = SEM_RANK[getEffectiveSem(a, simConfig)] ?? 99;
        const rb = SEM_RANK[getEffectiveSem(b, simConfig)] ?? 99;
        if (ra !== rb) return dir * (ra - rb);
        return compareBySemesterThenName(a, b, simConfig);
      }
      case 'grade_desc': {
        const ra = GRADE_DESC_RANK[ga] ?? 12;
        const rb = GRADE_DESC_RANK[gb] ?? 12;
        if (ra !== rb) return ra - rb;
        return compareBySemesterThenName(a, b, simConfig);
      }
      case 'grade_asc': {
        const ra = GRADE_ASC_RANK[ga] ?? 12;
        const rb = GRADE_ASC_RANK[gb] ?? 12;
        if (ra !== rb) return ra - rb;
        return compareBySemesterThenName(a, b, simConfig);
      }
      case 'credits_desc': {
        const diff = (Number(b.credits) || 0) - (Number(a.credits) || 0);
        if (diff !== 0) return dir * diff;
        return compareBySemesterThenName(a, b, simConfig);
      }
      case 'math_asc': {
        const diff = MATH_LOAD_RANK[getCourseMathLoad(a)] - MATH_LOAD_RANK[getCourseMathLoad(b)];
        if (diff !== 0) return dir * diff;
        return compareBySemesterThenName(a, b, simConfig);
      }
      case 'category': {
        const ca = CATEGORY_SORT_RANK[a.academicType || 'majorElec'] ?? 99;
        const cb = CATEGORY_SORT_RANK[b.academicType || 'majorElec'] ?? 99;
        if (ca !== cb) return dir * (ca - cb);
        return compareBySemesterThenName(a, b, simConfig);
      }
      case 'name_asc': {
        const diff = a.name.localeCompare(b.name, 'ko');
        if (diff !== 0) return dir * diff;
        return compareBySemesterThenName(a, b, simConfig);
      }
    }
  });
}

function buildBucketMetrics(
  key: string,
  label: string,
  courses: Course[],
  grades: Record<string, string>,
  opts: {
    subLabel?: string;
    isYear1?: boolean;
    tone?: CourseGroupBucket['tone'];
  } = {},
): CourseGroupBucket {
  let totalCredits = 0;
  let earnedCredits = 0;
  let plannedCredits = 0;
  let completedCount = 0;
  let gradedPoints = 0;
  let gradedCredits = 0;

  for (const c of courses) {
    const g = grades[c.id] || '';
    const cr = Number(c.credits) || 0;
    totalCredits += cr;

    if (isGradeEarned(g)) {
      completedCount += 1;
      earnedCredits += cr;
    } else if (g === 'PLAN') {
      plannedCredits += cr;
    }

    if (Object.prototype.hasOwnProperty.call(GRADE_POINTS, g)) {
      gradedPoints += GRADE_POINTS[g] * cr;
      gradedCredits += cr;
    }
  }

  const gpa = gradedCredits > 0 ? gradedPoints / gradedCredits : null;
  const isAllCompleted = courses.length > 0 && completedCount === courses.length;

  return {
    key,
    label,
    subLabel: opts.subLabel,
    courses,
    courseCount: courses.length,
    totalCredits,
    earnedCredits,
    plannedCredits,
    completedCount,
    gpa,
    gradedCredits,
    isAllCompleted,
    isYear1: Boolean(opts.isYear1),
    tone: opts.tone ?? (isAllCompleted ? 'success' : 'default'),
  };
}

function getCategorySubLabel(
  cat: AcademicCourseType,
  bucketEarned: number,
  academicStats?: AcademicStats,
): {subLabel: string; tone: CourseGroupBucket['tone']} {
  const target = CATEGORY_TARGET_CREDITS[cat];
  if (target === null) {
    return {subLabel: `취득 ${bucketEarned}학점 · 총학점 산입`, tone: 'default'};
  }

  let officialEarned = bucketEarned;
  if (academicStats) {
    switch (cat) {
      case 'majorReq':
        officialEarned = academicStats.majorReqEarned;
        break;
      case 'majorElec':
        officialEarned = academicStats.majorElecEarned;
        break;
      case 'majorBasic':
        officialEarned = academicStats.majorBasicEarned;
        break;
      case 'common':
        officialEarned = academicStats.commonEarned;
        break;
      case 'balance':
        officialEarned = academicStats.balanceEarned;
        break;
      case 'basicLib':
        officialEarned = academicStats.basicLibEarned;
        break;
    }
  }

  const met = officialEarned >= target;
  const overflowNote =
    cat === 'majorReq' && academicStats && academicStats.majorReqOverflowEarned > 0
      ? ` (+${academicStats.majorReqOverflowEarned} 전선이월)`
      : '';
  return {
    subLabel: met
      ? `요건 충족 · ${officialEarned}/${target}학점${overflowNote}`
      : `취득 ${officialEarned}/${target}학점 (잔여 ${Math.max(0, target - officialEarned)})${overflowNote}`,
    tone: met ? 'success' : officialEarned > 0 ? 'info' : 'default',
  };
}

export function groupCourses(
  courses: Course[],
  grades: Record<string, string>,
  simConfig: SimConfig,
  groupMode: CourseGroupMode,
  academicStats?: AcademicStats,
): CourseGroupBucket[] {
  if (courses.length === 0) return [];

  if (groupMode === 'flat') {
    return [buildBucketMetrics('flat', '전체 교과목', courses, grades)];
  }

  if (groupMode === 'semester') {
    const map = new Map<string, Course[]>();
    const order = [...STANDARD_SEMESTERS, '기타/자유'];
    order.forEach((k) => map.set(k, []));

    for (const c of courses) {
      const effSem = getEffectiveSem(c, simConfig);
      const key = STANDARD_SEMESTER_SET.has(effSem) ? effSem : '기타/자유';
      map.get(key)!.push(c);
    }

    const buckets: CourseGroupBucket[] = [];
    for (const key of order) {
      const list = map.get(key)!;
      if (list.length === 0) continue;
      buckets.push(
        buildBucketMetrics(key, key, list, grades, {
          isYear1: key === '1학년 1학기' || key === '1학년 2학기',
        }),
      );
    }
    return buckets;
  }

  if (groupMode === 'category') {
    const map = new Map<AcademicCourseType, Course[]>();
    CATEGORY_GROUP_ORDER.forEach((cat) => map.set(cat, []));

    for (const c of courses) {
      const cat = c.academicType || 'majorElec';
      map.get(cat)!.push(c);
    }

    const buckets: CourseGroupBucket[] = [];
    for (const cat of CATEGORY_GROUP_ORDER) {
      const list = map.get(cat)!;
      if (list.length === 0) continue;
      const bucketEarned = list.reduce(
        (sum, c) => sum + (isGradeEarned(grades[c.id]) ? Number(c.credits) || 0 : 0),
        0,
      );
      const {subLabel, tone} = getCategorySubLabel(cat, bucketEarned, academicStats);
      buckets.push(
        buildBucketMetrics(cat, COURSE_CATEGORY_LABELS[cat], list, grades, {
          subLabel,
          tone,
        }),
      );
    }
    return buckets;
  }

  // gradeTier
  const tierDefs: ReadonlyArray<{
    key: string;
    label: string;
    subLabel?: string;
    tone: CourseGroupBucket['tone'];
  }> = [
    {key: 'grade_a', label: 'A 계열 (A+/A0)', tone: 'success'},
    {key: 'grade_b', label: 'B 계열 (B+/B0)', tone: 'info'},
    {
      key: 'retake',
      label: '재수강 가능 (C+ 이하)',
      subLabel: '학사내규 제10조 · 상한 A0(4.0)',
      tone: 'warning',
    },
    {key: 'pass', label: 'P (이수)', tone: 'default'},
    {key: 'planned', label: '수강 예정', tone: 'accent'},
    {key: 'none', label: '미이수', tone: 'default'},
  ];

  const tierMap = new Map<string, Course[]>();
  tierDefs.forEach((t) => tierMap.set(t.key, []));

  for (const c of courses) {
    const g = grades[c.id] || '';
    if (g === 'A+' || g === 'A0') tierMap.get('grade_a')!.push(c);
    else if (g === 'B+' || g === 'B0') tierMap.get('grade_b')!.push(c);
    else if (isCourseRetakeable(g)) tierMap.get('retake')!.push(c);
    else if (g === 'P') tierMap.get('pass')!.push(c);
    else if (g === 'PLAN') tierMap.get('planned')!.push(c);
    else tierMap.get('none')!.push(c);
  }

  const buckets: CourseGroupBucket[] = [];
  for (const def of tierDefs) {
    const list = tierMap.get(def.key)!;
    if (list.length === 0) continue;
    buckets.push(
      buildBucketMetrics(def.key, def.label, list, grades, {
        subLabel: def.subLabel,
        tone: def.tone,
      }),
    );
  }
  return buckets;
}
