import {describe, expect, it} from 'vitest';
import {DEFAULT_ACADEMIC_META, computeAcademicStats} from '../core/academicEngine';
import {COURSES_25, getCourseMathLoad} from '../data/curriculum_25';
import type {Course, SimConfig} from '../types/domain';
import {
  DEFAULT_COURSE_FILTER_STATE,
  computeCourseSummary,
  filterCourses,
  getGradeVisualTier,
  groupCourses,
  isCourseRetakeable,
  mapLegacyCourseFilter,
  sortCourses,
} from '../utils/courseWorkbench';

const DEFAULT_SIM: SimConfig = {maxCredits: 18, overrides: {}};

const MOCK_COURSES: Course[] = [
  COURSES_25.find((c) => c.id === 'cc-career1')!, // 1-1, common, 1cr, math low
  COURSES_25.find((c) => c.id === 'msc-calc1')!, // 1-1, basicLib, msc, 3cr, math high
  COURSES_25.find((c) => c.id === 'msc-prob')!, // 1-1, majorBasic, msc, 3cr, math mid
  COURSES_25.find((c) => c.id === 'ge-eng')!, // 1-2, common, ge, 2cr, math low
  COURSES_25.find((c) => c.id === 'ge-e3')!, // 2~4 balance, ge, 3cr, math low
  COURSES_25.find((c) => c.id === 'm-21-elec')!, // 2-1, majorReq, 3cr, math mid
  COURSES_25.find((c) => c.id === 'm-21-logic')!, // 2-1, majorElec, lab, 3cr, math low
  COURSES_25.find((c) => c.id === 'm-22-d1')!, // 2-2, majorReq, designStep 1, 3cr, math low
  COURSES_25.find((c) => c.id === 'm-31-em1')!, // 3-1, majorReq, 3cr, math high
  COURSES_25.find((c) => c.id === 'm-41-capA')!, // 4-1, majorElec, designStep 3, 3cr, math low
  {
    id: 'custom-free-1',
    code: '999001',
    sem: '4학년 2학기',
    name: '현장실습IPP',
    cat: 'ge',
    academicType: 'freeElec',
    abeekCat: 'none',
    openTerm: 'both',
    mathLoad: 'low',
    credits: 3,
    priority: 'rec',
    coding: '없음',
    tracks: ['현장실습'],
    prereqIds: [],
    tip: '자유선택',
    custom: true,
  },
];

describe('v12.0 Wave 1 — Course Power Workbench Engine (Grouping, Sorting, Filtering & Retake Art.10)', () => {
  it('enforces Sejong Regulation Art. 10 retake eligibility (C+~F only, never P/PLAN/B0+)', () => {
    expect(isCourseRetakeable('C+')).toBe(true);
    expect(isCourseRetakeable('C0')).toBe(true);
    expect(isCourseRetakeable('D+')).toBe(true);
    expect(isCourseRetakeable('D0')).toBe(true);
    expect(isCourseRetakeable('F')).toBe(true);

    expect(isCourseRetakeable('P')).toBe(false);
    expect(isCourseRetakeable('A+')).toBe(false);
    expect(isCourseRetakeable('A0')).toBe(false);
    expect(isCourseRetakeable('B+')).toBe(false);
    expect(isCourseRetakeable('B0')).toBe(false);
    expect(isCourseRetakeable('PLAN')).toBe(false);
    expect(isCourseRetakeable('')).toBe(false);
    expect(isCourseRetakeable(undefined)).toBe(false);

    expect(getGradeVisualTier('A+')).toBe('grade-a');
    expect(getGradeVisualTier('A0')).toBe('grade-a');
    expect(getGradeVisualTier('B+')).toBe('grade-b');
    expect(getGradeVisualTier('B0')).toBe('grade-b');
    expect(getGradeVisualTier('C+')).toBe('grade-retake');
    expect(getGradeVisualTier('D0')).toBe('grade-retake');
    expect(getGradeVisualTier('F')).toBe('grade-fail');
    expect(getGradeVisualTier('P')).toBe('grade-pass');
    expect(getGradeVisualTier('PLAN')).toBe('grade-plan');
    expect(getGradeVisualTier('')).toBe('grade-none');
  });

  it('groups courses into 4 modes: semester (with live GPA & credits), category, gradeTier, and flat', () => {
    const grades: Record<string, string> = {
      'cc-career1': 'P', // 1cr P (not in GPA)
      'msc-calc1': 'A+', // 3cr * 4.5 = 13.5
      'msc-prob': 'B0', // 3cr * 3.0 = 9.0 -> 1-1 GPA = 22.5 / 6 = 3.75
      'ge-eng': 'C+', // 2cr retakeable
      'ge-e3': 'A0', // 3cr 기타/자유
      'm-21-elec': 'F', // 3cr fail -> retakeable, not earned
      'm-21-logic': 'PLAN', // 3cr planned
      'm-22-d1': 'D0', // 3cr retakeable
    };

    // 1) Semester mode
    const semGroups = groupCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'semester');
    expect(semGroups.map((g) => g.key)).toEqual([
      '1학년 1학기',
      '1학년 2학기',
      '2학년 1학기',
      '2학년 2학기',
      '3학년 1학기',
      '4학년 1학기',
      '4학년 2학기',
      '기타/자유',
    ]);

    const y1s1 = semGroups[0];
    expect(y1s1.courseCount).toBe(3);
    expect(y1s1.totalCredits).toBe(7); // 1 + 3 + 3
    expect(y1s1.earnedCredits).toBe(7);
    expect(y1s1.isAllCompleted).toBe(true);
    expect(y1s1.isYear1).toBe(true);
    expect(y1s1.gpa).toBeCloseTo(3.75, 4); // (13.5 + 9.0) / 6

    const y2s1 = semGroups.find((g) => g.key === '2학년 1학기')!;
    expect(y2s1.earnedCredits).toBe(0); // F is not earned, PLAN is not earned
    expect(y2s1.plannedCredits).toBe(3);
    expect(y2s1.gpa).toBeCloseTo(0.0, 4); // F counts as 0.0 in GPA
    expect(y2s1.isAllCompleted).toBe(false);

    const otherSem = semGroups.find((g) => g.key === '기타/자유')!;
    expect(otherSem.courses.map((c) => c.id)).toEqual(['ge-e3']);
    expect(otherSem.gpa).toBeCloseTo(4.0, 4);

    // 2) Category mode (with academicStats requirement tracking)
    const stats = computeAcademicStats(MOCK_COURSES, grades, DEFAULT_SIM, DEFAULT_ACADEMIC_META);
    const catGroups = groupCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'category', stats);
    expect(catGroups.map((g) => g.key)).toEqual([
      'majorReq',
      'majorElec',
      'majorBasic',
      'common',
      'balance',
      'basicLib',
      'freeElec',
    ]);
    expect(catGroups.find((g) => g.key === 'majorReq')?.subLabel).toContain('/33학점');
    expect(catGroups.find((g) => g.key === 'balance')?.subLabel).toContain('3/9학점');

    // 3) GradeTier mode
    const tierGroups = groupCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'gradeTier');
    expect(tierGroups.map((g) => g.key)).toEqual([
      'grade_a',
      'grade_b',
      'retake',
      'pass',
      'planned',
      'none',
    ]);
    expect(tierGroups.find((g) => g.key === 'grade_a')?.courses.map((c) => c.id)).toEqual([
      'msc-calc1',
      'ge-e3',
    ]);
    expect(tierGroups.find((g) => g.key === 'grade_b')?.courses.map((c) => c.id)).toEqual([
      'msc-prob',
    ]);
    // Retake bucket holds C+, F, D0 (never P!)
    expect(tierGroups.find((g) => g.key === 'retake')?.courses.map((c) => c.id)).toEqual([
      'ge-eng',
      'm-21-elec',
      'm-22-d1',
    ]);
    expect(tierGroups.find((g) => g.key === 'pass')?.courses.map((c) => c.id)).toEqual([
      'cc-career1',
    ]);
    expect(tierGroups.find((g) => g.key === 'planned')?.courses.map((c) => c.id)).toEqual([
      'm-21-logic',
    ]);

    // 4) Flat mode
    const flatGroups = groupCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'flat');
    expect(flatGroups).toHaveLength(1);
    expect(flatGroups[0].courses).toHaveLength(MOCK_COURSES.length);
  });

  it('sorts courses accurately across all 7 sort keys (including retake-first grade_asc)', () => {
    const grades: Record<string, string> = {
      'cc-career1': 'P',
      'msc-calc1': 'A+',
      'msc-prob': 'B+',
      'ge-eng': 'C+',
      'ge-e3': 'A0',
      'm-21-elec': 'F',
      'm-21-logic': 'PLAN',
      'm-22-d1': 'D0',
      'm-31-em1': 'C0',
      'm-41-capA': '',
      'custom-free-1': 'B0',
    };

    // 1) grade_desc: A+ -> A0 -> B+ -> B0 -> C+ -> C0 -> D0 -> F -> P -> PLAN -> ''
    const byGradeDesc = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'grade_desc');
    expect(byGradeDesc.map((c) => grades[c.id] || '')).toEqual([
      'A+',
      'A0',
      'B+',
      'B0',
      'C+',
      'C0',
      'D0',
      'F',
      'P',
      'PLAN',
      '',
    ]);

    // 2) grade_asc (retake priority): F -> D0 -> C0 -> C+ -> B0 -> B+ -> A0 -> A+ -> P -> PLAN -> ''
    const byGradeAsc = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'grade_asc');
    expect(byGradeAsc.map((c) => grades[c.id] || '')).toEqual([
      'F',
      'D0',
      'C0',
      'C+',
      'B0',
      'B+',
      'A0',
      'A+',
      'P',
      'PLAN',
      '',
    ]);

    // 3) semester_asc
    const bySemAsc = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'semester_asc');
    expect(bySemAsc[0].sem).toBe('1학년 1학기');
    expect(bySemAsc[bySemAsc.length - 1].sem).toBe('4학년 2학기');

    // 4) credits_desc (3 -> 2 -> 1)
    const byCredits = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'credits_desc');
    expect(byCredits[0].credits).toBe(3);
    expect(byCredits[byCredits.length - 2].credits).toBe(2);
    expect(byCredits[byCredits.length - 1].credits).toBe(1);

    // 5) math_asc (low -> mid -> high)
    const byMath = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'math_asc');
    const loads = byMath.map((c) => getCourseMathLoad(c));
    const firstMid = loads.indexOf('mid');
    const firstHigh = loads.indexOf('high');
    expect(loads.slice(0, firstMid).every((l) => l === 'low')).toBe(true);
    expect(loads.slice(firstMid, firstHigh).every((l) => l === 'mid')).toBe(true);
    expect(loads.slice(firstHigh).every((l) => l === 'high')).toBe(true);

    // 6) category (majorReq -> majorBasic -> majorElec -> common -> balance -> basicLib -> freeElec)
    const byCat = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'category');
    const uniqueCatOrder = Array.from(new Set(byCat.map((c) => c.academicType)));
    expect(uniqueCatOrder).toEqual([
      'majorReq',
      'majorBasic',
      'majorElec',
      'common',
      'balance',
      'basicLib',
      'freeElec',
    ]);

    // 7) name_asc & bidirectional desc
    const byNameAsc = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'name_asc', 'asc');
    const byNameDesc = sortCourses(MOCK_COURSES, grades, DEFAULT_SIM, 'name_asc', 'desc');
    expect(byNameAsc[0].id).toBe(byNameDesc[byNameDesc.length - 1].id);
    for (let i = 1; i < byNameAsc.length; i++) {
      expect(byNameAsc[i - 1].name.localeCompare(byNameAsc[i].name, 'ko')).toBeLessThanOrEqual(0);
    }
  });

  it('applies multi-dimensional filters, professor search, summary counts, and legacy deep-link mapping', () => {
    const grades: Record<string, string> = {
      'cc-career1': 'P',
      'msc-calc1': 'A+',
      'msc-prob': 'B+',
      'ge-eng': 'C+',
      'm-21-elec': 'F',
      'm-21-logic': 'PLAN',
    };
    const profMap = new Map<string, string>([['m-21-elec', '김세종']]);

    // Summary counts invariant
    const summary = computeCourseSummary(MOCK_COURSES, grades);
    expect(summary.total).toBe(MOCK_COURSES.length);
    expect(summary.completed + summary.uncompleted).toBe(summary.total);
    expect(summary.completed).toBe(4); // P, A+, B+, C+
    expect(summary.retakeable).toBe(2); // C+, F (P excluded!)
    expect(summary.gradeA).toBe(1);
    expect(summary.gradeB).toBe(1);
    expect(summary.planned).toBe(1);

    // Retakeable filter (includes F and C+, excludes P)
    const retakeOnly = filterCourses(MOCK_COURSES, grades, DEFAULT_SIM, {
      ...DEFAULT_COURSE_FILTER_STATE,
      status: 'retakeable',
    });
    expect(retakeOnly.map((c) => c.id)).toEqual(['ge-eng', 'm-21-elec']);

    // Year + ABEEK compound filter (1학년 + MSC)
    const y1Msc = filterCourses(MOCK_COURSES, grades, DEFAULT_SIM, {
      ...DEFAULT_COURSE_FILTER_STATE,
      year: '1',
      abeek: 'msc',
    });
    expect(y1Msc.map((c) => c.id)).toEqual(['msc-calc1', 'msc-prob']);

    // ABEEK design filter
    const designOnly = filterCourses(MOCK_COURSES, grades, DEFAULT_SIM, {
      ...DEFAULT_COURSE_FILTER_STATE,
      abeek: 'design',
    });
    expect(designOnly.map((c) => c.id)).toEqual(['m-22-d1', 'm-41-capA']);

    // ABEEK lab filter
    const labOnly = filterCourses(MOCK_COURSES, grades, DEFAULT_SIM, {
      ...DEFAULT_COURSE_FILTER_STATE,
      abeek: 'lab',
    });
    expect(labOnly.map((c) => c.id)).toEqual(['m-21-logic']);

    // Math load filter (high)
    const highMath = filterCourses(MOCK_COURSES, grades, DEFAULT_SIM, {
      ...DEFAULT_COURSE_FILTER_STATE,
      mathLoad: 'high',
    });
    expect(highMath.map((c) => c.id)).toEqual(['msc-calc1', 'm-31-em1']);

    // Search by professor name
    const byProf = filterCourses(
      MOCK_COURSES,
      grades,
      DEFAULT_SIM,
      {...DEFAULT_COURSE_FILTER_STATE, query: '김세종'},
      profMap,
    );
    expect(byProf.map((c) => c.id)).toEqual(['m-21-elec']);

    // Search by course code
    const byCode = filterCourses(MOCK_COURSES, grades, DEFAULT_SIM, {
      ...DEFAULT_COURSE_FILTER_STATE,
      query: '011312',
    });
    expect(byCode.map((c) => c.id)).toEqual(['ge-e3']);

    // Legacy deep-link filter mapping
    expect(mapLegacyCourseFilter('majorReq')).toEqual({category: 'majorReq'});
    expect(mapLegacyCourseFilter('msc')).toEqual({abeek: 'msc'});
    expect(mapLegacyCourseFilter('design')).toEqual({abeek: 'design'});
    expect(mapLegacyCourseFilter('lowmath')).toEqual({mathLoad: 'low'});
    expect(mapLegacyCourseFilter('pending')).toEqual({status: 'uncompleted'});
  });
});
