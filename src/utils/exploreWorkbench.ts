import type {
  CodingLevel,
  DiagnosedJob,
  ExploreVote,
  Job,
  Lab,
  MathLevel,
  UserProfile,
  ValueChainCompany,
} from '../types/domain';

export type JobSortMode = 'fit_desc' | 'math_asc' | 'coding_asc' | 'name_asc';
export type CompanySortMode = 'match_desc' | 'stage' | 'name_asc';
export type CompanyOriginFilter = 'all' | 'foreign' | 'domestic';
export type LabSortMode = 'fit_desc' | 'track' | 'name_asc';

export const JOB_SORT_OPTIONS: ReadonlyArray<{value: JobSortMode; label: string}> = [
  {value: 'fit_desc', label: '적합도 높은순'},
  {value: 'math_asc', label: '수학부담 낮은순'},
  {value: 'coding_asc', label: '코딩부담 낮은순'},
  {value: 'name_asc', label: '이름순'},
];

export const COMPANY_SORT_OPTIONS: ReadonlyArray<{value: CompanySortMode; label: string}> = [
  {value: 'match_desc', label: '매칭도순'},
  {value: 'stage', label: '밸류체인 단계별'},
  {value: 'name_asc', label: '이름순'},
];

export const COMPANY_ORIGIN_OPTIONS: ReadonlyArray<{value: CompanyOriginFilter; label: string}> = [
  {value: 'all', label: '외국계·국내 전체'},
  {value: 'foreign', label: '외국계 기업'},
  {value: 'domestic', label: '국내 기업·기관'},
];

export const LAB_SORT_OPTIONS: ReadonlyArray<{value: LabSortMode; label: string}> = [
  {value: 'fit_desc', label: '적합도순'},
  {value: 'track', label: '연구분야별'},
  {value: 'name_asc', label: '교수명 가나다순'},
];

const LEVEL_WEIGHT: Record<MathLevel | CodingLevel, number> = {
  low: 1,
  mid: 2,
  high: 3,
};

export function getFitScoreTone(score: number): 'success' | 'info' | 'warning' {
  if (score >= 90) return 'success';
  if (score >= 75) return 'info';
  return 'warning';
}

export interface HighlightTagSpec {
  label: string;
  tone: 'success' | 'info' | 'indigo' | 'accent';
}

/**
 * Picks 1 concise, non-redundant differentiating highlight tag for TOP 5 job rows.
 * Deliberately avoids repeating generic coding/math boilerplate on every row.
 */
export function getJobHighlightTag(
  job: Job,
  vote?: ExploreVote,
  crEarnedCount = 0,
): HighlightTagSpec {
  if (vote === 'like') {
    return {label: '관심 직무군', tone: 'success'};
  }
  if (job.bizFit === 'high' && job.workStyle === 'people') {
    return {label: '소통·기획 최강', tone: 'info'};
  }
  if (job.aiRisk === '대체 불가' && job.workStyle === 'field') {
    return {label: '실물·AI 대체불가', tone: 'indigo'};
  }
  if (crEarnedCount >= 2) {
    return {label: `과목 ${crEarnedCount}개 이수`, tone: 'success'};
  }
  if (job.bachelorFriendly.includes('최상')) {
    return {label: '학사 주력 채용', tone: 'accent'};
  }
  if (job.bizFit === 'high') {
    return {label: '문과감각 우대', tone: 'info'};
  }
  if (job.workStyle === 'field') {
    return {label: '현장·장비 중심', tone: 'indigo'};
  }
  return {label: `권장 ${job.minGpa.toFixed(1)}+`, tone: 'accent'};
}

/**
 * Formats 3~4 concise representative companies without trailing clutter.
 */
export function formatTopJobCompanies(companies: string, limit = 3): string {
  const parts = String(companies || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= limit) return parts.join(', ');
  return `${parts.slice(0, limit).join(', ')} 외`;
}

/**
 * Builds clean single-line metadata for TOP 5 job rows:
 * "카테고리 · 대표기업 3곳 · 핵심 조건"
 */
export function formatTopJobMeta(job: Job): string {
  const comps = formatTopJobCompanies(job.companies, 3);
  const coreCond = job.bachelorFriendly.includes('최상')
    ? `권장 ${job.minGpa.toFixed(1)}+ · 학사 주력`
    : job.workStyle === 'people'
      ? `권장 ${job.minGpa.toFixed(1)}+ · 소통·문서`
      : `권장 ${job.minGpa.toFixed(1)}+ · ${job.aiRisk === '대체 불가' ? 'AI 안전' : job.workStyle === 'field' ? '현장·실물' : '설계·분석'}`;
  return [job.category, comps, coreCond].filter(Boolean).join(' · ');
}

export function sortJobs(
  jobs: Job[],
  diagnosedMap: Map<string, DiagnosedJob>,
  mode: JobSortMode,
): Job[] {
  const list = [...jobs];
  const scoreOf = (id: string) => diagnosedMap.get(id)?.score ?? 0;

  list.sort((a, b) => {
    if (mode === 'math_asc') {
      return (
        LEVEL_WEIGHT[a.mathLevel] - LEVEL_WEIGHT[b.mathLevel] ||
        scoreOf(b.id) - scoreOf(a.id) ||
        a.title.localeCompare(b.title, 'ko')
      );
    }
    if (mode === 'coding_asc') {
      return (
        LEVEL_WEIGHT[a.codingLevel] - LEVEL_WEIGHT[b.codingLevel] ||
        scoreOf(b.id) - scoreOf(a.id) ||
        a.title.localeCompare(b.title, 'ko')
      );
    }
    if (mode === 'name_asc') {
      return a.title.localeCompare(b.title, 'ko');
    }
    // fit_desc
    return scoreOf(b.id) - scoreOf(a.id) || a.title.localeCompare(b.title, 'ko');
  });

  return list;
}

const FOREIGN_COMPANY_PATTERNS =
  /(asml|amat|램리서치|도쿄일렉트론|tel|kla|텍사스인스트루먼트|ti\)|키사이트|안리쓰|로데슈바르즈|인피니언|아나로그디바이스|adi|앰코|ul korea|tüv)/i;

export function isForeignCompany(v: ValueChainCompany): boolean {
  if (v.stage.includes('외국계') || v.stage.includes('계측·아날로그')) return true;
  return FOREIGN_COMPANY_PATTERNS.test(v.company);
}

function getCompanyPrimaryTrack(v: ValueChainCompany): string {
  if (v.stage.includes('계측·아날로그')) return 'biz_fae';
  if (v.stage.includes('외국계 장비') || v.stage.includes('국내 소부장')) return 'equip_field';
  if (v.stage.includes('종합반도체')) return 'semi_mfg';
  const hay = `${v.company} ${v.roles}`.toLowerCase();
  if (/(인증|ktc|ktl|신뢰성|emc|cqe)/.test(hay)) return 'qa_cert';
  return 'biz_pm';
}

/**
 * Deterministic personal fit score (40~98) for Value Chain 28 companies based on profile & votes.
 */
export function computeCompanyMatchScore(v: ValueChainCompany, profile: UserProfile): number {
  let score = 55;
  const text = `${v.stage} ${v.roles} ${v.products} ${v.careerNote} ${v.location}`.toLowerCase();
  const votes = profile.exploreVotes || {};
  const primaryTrack = getCompanyPrimaryTrack(v);
  const primaryVote = votes[primaryTrack];

  // Low math preference alignment
  if (profile.mathPref === 'low') {
    if (v.mathLoad.includes('매우 낮음')) score += 12;
    else if (v.mathLoad.includes('낮음')) score += 8;
    else score -= 5;
  } else if (profile.mathPref === 'mid') {
    score += 5;
  }

  // Work style alignment
  if (profile.workStyle === 'people') {
    const isCorePeople =
      primaryTrack === 'biz_fae' || primaryTrack === 'biz_pm' || primaryTrack === 'qa_cert';
    if (isCorePeople) score += 10;
    else if (/(기술영업|tse|fae|구매|scm|cqe|기획|pm|인증|ips|영업)/.test(text)) score += 5;
    if (/(서울|판교|강남|여의도|마곡|분당|안양)/.test(v.location)) score += 4;
  } else if (profile.workStyle === 'field') {
    if (primaryTrack === 'equip_field' || primaryTrack === 'semi_mfg') score += 10;
    else if (/(cs|fse|장비|설비|공정|신뢰성|emc|시험)/.test(text)) score += 6;
  } else {
    if (/(설계|기획|품질|분석)/.test(text)) score += 8;
  }

  // English alignment
  const highEng = v.english.includes('매우 높음') || v.english.includes('높음');
  if (profile.english === 'ih' && highEng) score += 5;
  else if (profile.english === 'none' && v.english.includes('매우 높음')) score -= 6;

  // Primary track elimination vote carries decisive weight
  if (primaryVote === 'like') {
    score += 12;
  } else if (primaryVote === 'skip') {
    score -= 18;
  } else {
    // Gentle bonus if a secondary role aligns with another liked track
    const secondaryChecks: Array<[string, RegExp]> = [
      ['biz_fae', /(fae|tse|기술영업)/],
      ['biz_pm', /(구매|scm|기획|pm|ips)/],
      ['qa_cert', /(cqe|품질|인증|규격|신뢰성|emc)/],
      ['equip_field', /(장비|cs|fse|설비)/],
      ['semi_mfg', /(공정|양산|패키징|생산기술)/],
    ];
    for (const [trackId, re] of secondaryChecks) {
      if (trackId !== primaryTrack && votes[trackId] === 'like' && re.test(text)) {
        score += 4;
        break;
      }
    }
  }

  return Math.max(40, Math.min(98, Math.round(score)));
}

export interface EnrichedCompanyRow {
  company: ValueChainCompany;
  matchScore: number;
  isForeign: boolean;
}

export function filterAndSortCompanies(
  companies: ValueChainCompany[],
  opts: {
    stageFilter: string;
    originFilter: CompanyOriginFilter;
    query: string;
    sortMode: CompanySortMode;
    profile: UserProfile;
  },
): {
  flat: EnrichedCompanyRow[];
  groups: Record<string, EnrichedCompanyRow[]>;
  total: number;
} {
  const kw = opts.query.trim().toLowerCase();
  const matched = companies
    .filter((v) => {
      if (opts.stageFilter !== 'all' && v.stage !== opts.stageFilter) return false;
      const foreign = isForeignCompany(v);
      if (opts.originFilter === 'foreign' && !foreign) return false;
      if (opts.originFilter === 'domestic' && foreign) return false;
      if (!kw) return true;
      const hay = `${v.stage} ${v.company} ${v.tier} ${v.products} ${v.roles} ${v.location} ${v.careerNote}`.toLowerCase();
      return hay.includes(kw);
    })
    .map((company) => ({
      company,
      matchScore: computeCompanyMatchScore(company, opts.profile),
      isForeign: isForeignCompany(company),
    }));

  if (opts.sortMode === 'match_desc') {
    matched.sort(
      (a, b) =>
        b.matchScore - a.matchScore ||
        a.company.company.localeCompare(b.company.company, 'ko'),
    );
  } else if (opts.sortMode === 'name_asc') {
    matched.sort((a, b) => a.company.company.localeCompare(b.company.company, 'ko'));
  }

  const groups: Record<string, EnrichedCompanyRow[]> = {};
  if (opts.sortMode === 'stage') {
    matched.forEach((row) => {
      (groups[row.company.stage] ||= []).push(row);
    });
  } else {
    const label =
      opts.sortMode === 'match_desc' ? '맞춤 매칭도 높은순' : '기업명 가나다순';
    if (matched.length > 0) {
      groups[label] = matched;
    }
  }

  return {flat: matched, groups, total: matched.length};
}

export interface EnrichedLabRow {
  lab: Lab;
  idx: number;
  isBm: boolean;
  exploreMatches: string[];
}

export function sortLabs(rows: EnrichedLabRow[], mode: LabSortMode): EnrichedLabRow[] {
  const list = [...rows];
  list.sort((a, b) => {
    if (mode === 'name_asc') {
      return a.lab.prof.localeCompare(b.lab.prof, 'ko');
    }
    if (mode === 'track') {
      return (
        a.lab.track.localeCompare(b.lab.track, 'ko') ||
        (b.isBm ? 1 : 0) - (a.isBm ? 1 : 0) ||
        b.exploreMatches.length - a.exploreMatches.length ||
        a.lab.prof.localeCompare(b.lab.prof, 'ko')
      );
    }
    // fit_desc
    return (
      (b.isBm ? 1 : 0) - (a.isBm ? 1 : 0) ||
      b.exploreMatches.length - a.exploreMatches.length ||
      (b.lab.recommended ? 1 : 0) - (a.lab.recommended ? 1 : 0) ||
      a.idx - b.idx
    );
  });
  return list;
}
