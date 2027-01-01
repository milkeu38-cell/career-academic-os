import {describe, expect, it} from 'vitest';
import {runJobDiagnosis} from '../core/diagnosisEngine';
import {JOBS, VALUE_CHAIN_COMPANIES} from '../data/careers';
import {COURSES_25} from '../data/curriculum_25';
import {SEJONG_LABS} from '../data/labs_29';
import type {ActivityItem, UserProfile} from '../types/domain';
import {
  classifyActivitySourceGroup,
  extractActivityRecencyTs,
  sortActivityInboxRows,
  type SortableInboxRow,
} from '../utils/activityInbox';
import {
  computeCompanyMatchScore,
  filterAndSortCompanies,
  formatTopJobCompanies,
  formatTopJobMeta,
  getFitScoreTone,
  getJobHighlightTag,
  isForeignCompany,
  sortJobs,
  sortLabs,
} from '../utils/exploreWorkbench';

const BASE_PROFILE: UserProfile = {
  major: 'AI융합전자공학과',
  gpa: '3.55',
  codingPref: 'low',
  mathPref: 'low',
  workStyle: 'people',
  english: 'ih',
  grade: '2',
  exps: [],
  exploreVotes: {
    biz_fae: 'like',
    biz_pm: 'like',
    equip_field: 'skip',
  },
};

describe('v12.0 Wave 2 — Explore Workbench Utilities (TOP 5, Multi-Sort, Company Match)', () => {
  it('produces concise non-redundant TOP 5 highlight tags, companies, and score tones', () => {
    const tse = JOBS.find((j) => j.id === 'tse')!;
    const cs = JOBS.find((j) => j.id === 'semi-cs')!;

    expect(getJobHighlightTag(tse, 'like', 0)).toEqual({label: '관심 직무군', tone: 'success'});
    expect(getJobHighlightTag(tse, undefined, 0)).toEqual({label: '소통·기획 최강', tone: 'info'});
    expect(getJobHighlightTag(cs, undefined, 0)).toEqual({
      label: '실물·AI 대체불가',
      tone: 'indigo',
    });

    expect(formatTopJobCompanies('A, B, C, D, E', 3)).toBe('A, B, C 외');
    expect(formatTopJobCompanies('A, B', 3)).toBe('A, B');

    const meta = formatTopJobMeta(tse);
    expect(meta).toContain(tse.category);
    expect(meta).toContain('권장');
    expect(meta).not.toContain('코딩 부담 거의 없음');

    expect(getFitScoreTone(92)).toBe('success');
    expect(getFitScoreTone(80)).toBe('info');
    expect(getFitScoreTone(68)).toBe('warning');
  });

  it('sorts Jobs 40 accurately across fit_desc, math_asc, coding_asc, and name_asc', () => {
    const diagnosed = runJobDiagnosis(BASE_PROFILE, COURSES_25, {}, 2);
    const map = new Map(diagnosed.map((d) => [d.id, d]));

    const byFit = sortJobs(JOBS, map, 'fit_desc');
    expect(map.get(byFit[0].id)!.score).toBeGreaterThanOrEqual(
      map.get(byFit[byFit.length - 1].id)!.score,
    );

    const byMath = sortJobs(JOBS, map, 'math_asc');
    expect(byMath[0].mathLevel).toBe('low');
    expect(byMath[byMath.length - 1].mathLevel).toBe('high');

    const byCoding = sortJobs(JOBS, map, 'coding_asc');
    expect(byCoding[0].codingLevel).toBe('low');
    expect(byCoding[byCoding.length - 1].codingLevel).toBe('high');

    const byName = sortJobs(JOBS, map, 'name_asc');
    expect(byName[0].title.localeCompare(byName[1].title, 'ko')).toBeLessThanOrEqual(0);
  });

  it('filters and sorts Value Chain 28 companies by origin, stage, and personal match score', () => {
    const ti = VALUE_CHAIN_COMPANIES.find((c) => c.id === 'vc-ti')!;
    const semes = VALUE_CHAIN_COMPANIES.find((c) => c.id === 'vc-semes')!;

    expect(isForeignCompany(ti)).toBe(true);
    expect(isForeignCompany(semes)).toBe(false);

    const tiScore = computeCompanyMatchScore(ti, BASE_PROFILE);
    const asml = VALUE_CHAIN_COMPANIES.find((c) => c.id === 'vc-asml')!;
    const asmlScore = computeCompanyMatchScore(asml, BASE_PROFILE);
    // TI matches biz_fae=like + people + low math + Seoul; ASML is in skipped equip_field
    expect(tiScore).toBeGreaterThan(asmlScore);

    const foreignOnly = filterAndSortCompanies(VALUE_CHAIN_COMPANIES, {
      stageFilter: 'all',
      originFilter: 'foreign',
      query: '',
      sortMode: 'match_desc',
      profile: BASE_PROFILE,
    });
    expect(foreignOnly.total).toBeGreaterThan(0);
    expect(foreignOnly.flat.every((r) => r.isForeign)).toBe(true);
    expect(foreignOnly.flat[0].matchScore).toBeGreaterThanOrEqual(
      foreignOnly.flat[foreignOnly.flat.length - 1].matchScore,
    );

    const byStage = filterAndSortCompanies(VALUE_CHAIN_COMPANIES, {
      stageFilter: 'all',
      originFilter: 'domestic',
      query: '',
      sortMode: 'stage',
      profile: BASE_PROFILE,
    });
    expect(byStage.flat.every((r) => !r.isForeign)).toBe(true);
    expect(Object.keys(byStage.groups).length).toBeGreaterThan(1);
  });

  it('sorts Labs 29 by fit_desc, track, and Korean professor name', () => {
    const rows = SEJONG_LABS.slice(0, 8).map((lab, idx) => ({
      lab,
      idx,
      isBm: lab.id === 'lab-dongkim',
      exploreMatches: lab.id === 'lab-jkim' ? ['B2B 기술영업 · FAE'] : [],
    }));

    const byFit = sortLabs(rows, 'fit_desc');
    expect(byFit[0].lab.id).toBe('lab-dongkim');
    expect(byFit[1].lab.id).toBe('lab-jkim');

    const byName = sortLabs(rows, 'name_asc');
    expect(byName[0].lab.prof.localeCompare(byName[1].lab.prof, 'ko')).toBeLessThanOrEqual(0);

    const byTrack = sortLabs(rows, 'track');
    expect(byTrack[0].lab.track.localeCompare(byTrack[1].lab.track, 'ko')).toBeLessThanOrEqual(0);
  });
});

describe('v12.0 Wave 2 — Activity Inbox Source Classification & Multi-Sort', () => {
  const makeAct = (patch: Partial<ActivityItem>): ActivityItem => ({
    id: 'act-1',
    category: '반도체/공정',
    title: '테스트 공고',
    source: '테스트',
    deadline: '상시',
    summary: '',
    ...patch,
  });

  it('classifies activities into the 5 source groups cleanly', () => {
    expect(
      classifyActivitySourceGroup(makeAct({sourceGroup: 'dodream', source_type: 'school'})),
    ).toBe('campus');
    expect(classifyActivitySourceGroup(makeAct({sourceGroup: 'kanc', source: 'KANC'}))).toBe(
      'academy',
    );
    expect(
      classifyActivitySourceGroup(makeAct({sourceGroup: 'official_portal', source: 'KSIA 공식'})),
    ).toBe('academy');
    expect(
      classifyActivitySourceGroup(makeAct({sourceGroup: 'jobalio', source: '잡알리오'})),
    ).toBe('public_intern');
    expect(
      classifyActivitySourceGroup(
        makeAct({sourceGroup: 'official_portal', source: 'UST 공식', title: '출연연 인턴십'}),
      ),
    ).toBe('public_intern');
    expect(
      classifyActivitySourceGroup(makeAct({isUserClipped: true, source_type: 'manual'})),
    ).toBe('clipped');
    expect(
      classifyActivitySourceGroup(makeAct({sourceGroup: 'google_rss', source_type: 'news'})),
    ).toBe('news_etc');
  });

  it('extracts recency timestamps and sorts inbox rows by fit, deadline, and recent', () => {
    const older = makeAct({id: 'old', deadline: '마감 2027-01-20', summary: '등록 2026-12-01'});
    const newer = makeAct({id: 'new', deadline: '마감 2027-03-10', summary: '등록 2027-01-01'});

    expect(extractActivityRecencyTs(newer)).toBeGreaterThan(extractActivityRecencyTs(older));

    const rows: SortableInboxRow[] = [
      {
        act: older,
        effectiveScore: 78,
        baseScore: 78,
        deadlineDiff: 5,
        recencyTs: extractActivityRecencyTs(older),
        originalIndex: 0,
      },
      {
        act: newer,
        effectiveScore: 92,
        baseScore: 90,
        deadlineDiff: 45,
        recencyTs: extractActivityRecencyTs(newer),
        originalIndex: 1,
      },
    ];

    expect(sortActivityInboxRows(rows, 'fit')[0].act.id).toBe('new');
    expect(sortActivityInboxRows(rows, 'deadline')[0].act.id).toBe('old');
    expect(sortActivityInboxRows(rows, 'recent')[0].act.id).toBe('new');
  });
});
