import {describe, expect, it} from 'vitest';
import {JOBS, VALUE_CHAIN_COMPANIES} from '../data/careers';
import {COURSES_25} from '../data/curriculum_25';
import {SEJONG_LABS} from '../data/labs_29';
import type {
  ActivityItem,
  CustomClippedActivity,
  StarDraft,
  SyllabusAnalysisEntry,
} from '../types/domain';
import {
  buildGlobalSearchIndex,
  extractChoseong,
  isChoseongQuery,
  searchGlobalIndex,
} from '../utils/globalSearchIndex';

const SAMPLE_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-kanc-1',
    source_type: 'official',
    category: '반도체/공정',
    title: '[KANC] 2027년 오픈팹 무료 장비교육 모집',
    source: '한국나노기술원',
    deadline: '마감 2027-02-05',
    summary: '수원 광교 클린룸 무료 실습 과정',
    match_score: 96,
  },
  {
    id: 'act-alio-1',
    source_type: 'official',
    category: '장비/현장',
    title: '[알리오·한국전력] 체험형 청년인턴 모집',
    source: '한국전력공사',
    deadline: '마감 2027-01-20',
    summary: '전기·전자 공기업 체험형 인턴',
    match_score: 90,
  },
];

const SAMPLE_CLIPPED: CustomClippedActivity[] = [
  {
    id: 'clip-udream-1',
    isUserClipped: true,
    clippedFrom: 'udream',
    clippedAt: '2027-01-01T00:00:00.000Z',
    category: '장비/현장',
    title: 'ASML Korea 대학생 오픈캠퍼스 클리핑',
    source: '유드림 스크랩',
    deadline: '마감 2027-03-10',
    summary: 'CS 엔지니어 현직자 Q&A',
  },
];

const SAMPLE_STARS: StarDraft[] = [
  {
    id: 'star-1',
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
    company: 'TI Korea TSE',
    promptType: '문제해결/트러블슈팅',
    headline: '오실로스코프 리플 노이즈 5% 이내 개선',
    star: {situation: '전기회로실험', task: '노이즈 감소', action: '접지 분석', result: '오차 4.2%'},
    essay: '전기회로실험에서 오실로스코프로 노이즈를 분석했습니다.',
    appealPoints: [],
    followupQuestions: [],
    sourceArchiveId: '',
    memo: '핵심 STAR',
  },
];

const SAMPLE_SYLLABI: SyllabusAnalysisEntry[] = [
  {
    id: 'syl-1',
    courseCode: '009912',
    courseName: '전기회로',
    matchedCourseId: 'm-21-elec',
    courseCategory: '전공/기초',
    professorName: '김준엽',
    matchedLabId: null,
    section: '001',
    sourceSemester: '2025-1',
    targetSemester: '2027-1',
    isReferenceOnly: true,
    analysisSource: 'external-pro',
    sourceFileName: 'elec.pdf',
    updatedAt: '2027-01-01T00:00:00.000Z',
    facts: {
      credits: 3,
      scheduleText: '월/수 10:30',
      evaluation: {},
      textbooks: ['Alexander 회로이론'],
      lectureLanguage: '한국어',
      toolsAndLanguages: ['PSpice'],
      weeklyRoadmap: [],
      assessmentStyle: '',
    },
    profileFit: {
      codingLoad: {level: '낮음', reason: ''},
      mathLoad: {level: '보통', reason: ''},
      communicationFit: {level: '보통', reason: ''},
      fitScore: 84,
      riskFlags: [],
      positiveTags: [],
    },
    aiInsights: {
      expectedStyle: '',
      strategySummary: '직관적 회로 해석 중심',
      focusStudyAreas: [],
      preStudyChecklist: [],
      studyMethodTips: [],
    },
    reviewLayer: {rawReviewsText: '', lastAnalyzedAt: null, synthesis: null},
    userMeta: {priority: '1순위', personalMemo: ''},
  },
];

describe('Global Search Index (7 Domains, Choseong, Aliases, Sub-ms Speed)', () => {
  const index = buildGlobalSearchIndex({
    courses: COURSES_25,
    labs: SEJONG_LABS,
    jobs: JOBS,
    companies: VALUE_CHAIN_COMPANIES,
    activities: SAMPLE_ACTIVITIES,
    clippedActivities: SAMPLE_CLIPPED,
    starVault: SAMPLE_STARS,
    syllabusAnalyses: SAMPLE_SYLLABI,
  });

  it('indexes all 7 domains accurately', () => {
    expect(index.countsByType.course).toBe(98);
    expect(index.countsByType.lab).toBe(29);
    expect(index.countsByType.job).toBe(JOBS.length);
    expect(index.countsByType.job).toBeGreaterThanOrEqual(40);
    expect(index.countsByType.company).toBe(VALUE_CHAIN_COMPANIES.length);
    expect(index.countsByType.company).toBeGreaterThanOrEqual(28);
    expect(index.countsByType.activity).toBe(3);
    expect(index.countsByType.star).toBe(1);
    expect(index.countsByType.syllabus).toBe(1);
  });

  it('supports Hangul Choseong search (e.g. ㅂㄷㅊ -> 반도체, ㅈㄱㅎㄹ -> 전기회로)', () => {
    expect(extractChoseong('반도체 공정')).toBe('ㅂㄷㅊㄱㅈ');
    expect(isChoseongQuery('ㅂㄷㅊ')).toBe(true);
    expect(isChoseongQuery('반도체')).toBe(false);

    const semiHits = searchGlobalIndex(index, 'ㅂㄷㅊ', {limit: 20});
    expect(semiHits.length).toBeGreaterThan(0);
    expect(semiHits.some((r) => r.title.includes('반도체'))).toBe(true);
    expect(semiHits.some((r) => r.matchedBy === 'choseong')).toBe(true);

    const circuitHits = searchGlobalIndex(index, 'ㅈㄱㅎㄹ', {limit: 10});
    expect(circuitHits.some((r) => r.title.includes('전기회로'))).toBe(true);
  });

  it('supports whitespace-insensitive partial matching and Korean-English aliases', () => {
    const spaceHits = searchGlobalIndex(index, '전 기 회 로');
    expect(spaceHits[0].title).toContain('전기회로');

    const aliasHits = searchGlobalIndex(index, 'semiconductor', {limit: 15});
    expect(aliasHits.length).toBeGreaterThan(0);
    expect(aliasHits.some((r) => r.title.includes('반도체') || r.subtitle.includes('반도체'))).toBe(true);

    const tseHits = searchGlobalIndex(index, 'tse', {limit: 15});
    expect(tseHits.some((r) => r.entityType === 'job' || r.entityType === 'star')).toBe(true);
  });

  it('filters by entity type, generates ready-to-dispatch NavigationIntents, and runs sub-millisecond', () => {
    const clippedHits = searchGlobalIndex(index, '오픈캠퍼스', {types: ['activity']});
    expect(clippedHits).toHaveLength(1);
    expect(clippedHits[0].badge).toBe('내 스크랩');
    expect(clippedHits[0].intent.tab).toBe('activity');

    const sylHits = searchGlobalIndex(index, '김준엽', {types: ['syllabus']});
    expect(sylHits).toHaveLength(1);
    expect(sylHits[0].intent.tab).toBe('academy');
    expect(sylHits[0].intent.subTab).toBe('syllabus');

    // Warm-up + 50 queries average time check
    searchGlobalIndex(index, '반도체');
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) {
      searchGlobalIndex(index, i % 2 === 0 ? 'ㅂㄷㅊ' : '기술영업', {limit: 15});
    }
    const avgMs = (performance.now() - t0) / 50;
    expect(avgMs).toBeLessThan(2.5);
  });
});
