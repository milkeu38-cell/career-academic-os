import {getCourseGroupKey} from '../core/syllabusEngine';
import type {
  ActivityItem,
  Course,
  CustomClippedActivity,
  Job,
  Lab,
  StarDraft,
  SyllabusAnalysisEntry,
  ValueChainCompany,
} from '../types/domain';
import type {NavigationIntent} from './navigationBus';

export type SearchEntityType =
  | 'course'
  | 'lab'
  | 'job'
  | 'company'
  | 'activity'
  | 'star'
  | 'syllabus';

export interface GlobalSearchDocument {
  id: string;
  entityType: SearchEntityType;
  entityId: string;
  title: string;
  subtitle: string;
  badge: string;
  code: string;
  keywords: string;
  body: string;
  boost: number;
  intent: NavigationIntent;
  // Pre-computed normalized fields for <1ms query execution
  titleNorm: string;
  titleChoseong: string;
  codeNorm: string;
  subtitleNorm: string;
  keywordsNorm: string;
  keywordsChoseong: string;
  bodyNorm: string;
}

export interface GlobalSearchIndex {
  docs: GlobalSearchDocument[];
  countsByType: Record<SearchEntityType, number>;
  builtAt: number;
}

export interface GlobalSearchIndexInput {
  courses: Course[];
  labs: Lab[];
  jobs: Job[];
  companies: ValueChainCompany[];
  activities: ActivityItem[];
  clippedActivities?: CustomClippedActivity[];
  starVault: StarDraft[];
  syllabusAnalyses: SyllabusAnalysisEntry[];
}

export interface GlobalSearchOptions {
  limit?: number;
  types?: SearchEntityType[];
}

export interface GlobalSearchResult {
  id: string;
  entityType: SearchEntityType;
  entityId: string;
  title: string;
  subtitle: string;
  badge: string;
  score: number;
  matchedBy: 'exact' | 'prefix' | 'substring' | 'choseong' | 'alias' | 'keyword';
  intent: NavigationIntent;
}

const CHOSEONG_LIST = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

const CHOSEONG_SET = new Set<string>(CHOSEONG_LIST);

// Bidirectional Korean-English domain alias groups for instant career/academic lookup
const ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['반도체', 'semiconductor', 'semi', '팹', 'fab'],
  ['기술영업', 'tse', 'sales', 'b2b영업', '영업'],
  ['fae', '필드어플리케이션', '응용엔지니어', '기술지원'],
  ['고객품질', 'cqe', '품질', 'qa', 'qc', '8d'],
  ['기술구매', 'scm', '구매', '공급망', 'procurement'],
  ['상품기획', '기술기획', 'pm', '프로덕트'],
  ['규격인증', '인증', '규격', 'iso', 'ktc', 'ktl', 'ul', 'kc', 'ce', 'cra', 'eucra', '사이버복원력', '해외인증', 'knowtbt'],
  ['장비', 'fse', 'cs엔지니어', '설비', 'equipment', 'asml', 'amat', '한화세미텍', 'tc본더', '하이브리드본딩'],
  ['전력기기', 'hvdc', '변압기', '효성중공업', '일진전기', 'hd현대일렉트릭', 'ls일렉트릭'],
  ['공정', 'process', '노광', '식각', '증착', '클린룸', '오픈팹', '어드밴스드패키징', '삼성전기', 'mlcc', 'fcbga'],
  ['신뢰성', 'reliability', 'emc', '전자파', '불량분석', 'fa'],
  ['광학', 'optics', 'laser', '레이저', 'opto', '광전자'],
  ['회로', 'circuit', '전기회로', '전자회로', 'pcb', 'spice'],
  ['계측', 'measurement', '오실로스코프', 'keysight', '키사이트', 'anritsu', '안리쓰'],
  ['방산', 'defense', 'ips', 'ils', '한화', 'lig'],
  ['전장', 'automotive', '모비스', 'mobis', '자동차'],
  ['배터리', '이차전지', 'battery', 'sdi', '엔솔'],
  ['인턴', 'intern', 'internship', '현장실습', 'ipp', '체험형'],
  ['캡스톤', 'capstone', '종합설계', '설계'],
  ['공학인증', 'abeek', '아빅', 'msc'],
  ['연구실', 'lab', '교수', '학부연구생'],
  ['자소서', 'star', '스타', '면접'],
  ['강의계획서', 'syllabus', '실라버스', '분반'],
];

const ALIAS_LOOKUP = new Map<string, string[]>();
for (const group of ALIAS_GROUPS) {
  const normGroup = group.map((g) => g.replace(/\s+/g, '').toLowerCase());
  for (const term of normGroup) {
    const existing = ALIAS_LOOKUP.get(term) || [];
    for (const peer of normGroup) {
      if (peer !== term && !existing.includes(peer)) existing.push(peer);
    }
    ALIAS_LOOKUP.set(term, existing);
  }
}

export function normalizeSearchText(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\-_/:.,·•()[\]{}]+/g, '');
}

export function extractChoseong(text: string): string {
  const src = String(text || '').toLowerCase();
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const code = src.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = Math.floor((code - 0xac00) / 588);
      out += CHOSEONG_LIST[idx];
    } else if (CHOSEONG_SET.has(src[i])) {
      out += src[i];
    } else if ((code >= 97 && code <= 122) || (code >= 48 && code <= 57)) {
      out += src[i];
    }
  }
  return out;
}

export function isChoseongQuery(query: string): boolean {
  const compact = normalizeSearchText(query);
  if (!compact) return false;
  let hasChoseong = false;
  for (let i = 0; i < compact.length; i++) {
    const ch = compact[i];
    const code = compact.charCodeAt(i);
    if (CHOSEONG_SET.has(ch)) {
      hasChoseong = true;
    } else if ((code >= 97 && code <= 122) || (code >= 48 && code <= 57)) {
      continue;
    } else {
      return false;
    }
  }
  return hasChoseong;
}

export function expandQueryAliases(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  const aliases = new Set<string>();
  const direct = ALIAS_LOOKUP.get(norm);
  if (direct) {
    direct.forEach((a) => aliases.add(a));
  }
  // Check token-level aliases for multi-word queries
  const tokens = String(query || '')
    .toLowerCase()
    .split(/\s+/)
    .map((t) => normalizeSearchText(t))
    .filter((t) => t.length >= 2);
  for (const tok of tokens) {
    const found = ALIAS_LOOKUP.get(tok);
    if (found) found.forEach((a) => aliases.add(a));
  }
  return Array.from(aliases);
}

function makeDoc(
  base: Omit<
    GlobalSearchDocument,
    | 'titleNorm'
    | 'titleChoseong'
    | 'codeNorm'
    | 'subtitleNorm'
    | 'keywordsNorm'
    | 'keywordsChoseong'
    | 'bodyNorm'
  >,
): GlobalSearchDocument {
  return {
    ...base,
    titleNorm: normalizeSearchText(base.title),
    titleChoseong: extractChoseong(base.title),
    codeNorm: normalizeSearchText(base.code),
    subtitleNorm: normalizeSearchText(base.subtitle),
    keywordsNorm: normalizeSearchText(base.keywords),
    keywordsChoseong: extractChoseong(`${base.title} ${base.subtitle} ${base.keywords}`),
    bodyNorm: normalizeSearchText(base.body),
  };
}

export function buildGlobalSearchIndex(input: GlobalSearchIndexInput): GlobalSearchIndex {
  const docs: GlobalSearchDocument[] = [];
  const countsByType: Record<SearchEntityType, number> = {
    course: 0,
    lab: 0,
    job: 0,
    company: 0,
    activity: 0,
    star: 0,
    syllabus: 0,
  };

  for (const c of input.courses || []) {
    const shortName = c.name.split(' [')[0];
    docs.push(
      makeDoc({
        id: `course:${c.id}`,
        entityType: 'course',
        entityId: c.id,
        title: shortName,
        subtitle: `${c.sem} · ${c.credits}학점${c.code ? ` · ${c.code}` : ''}`,
        badge: '교과목',
        code: c.code || '',
        keywords: `${c.name} ${c.sem} ${(c.tracks || []).join(' ')} ${c.academicType} ${c.abeekCat}`,
        body: c.tip || '',
        boost: c.priority === 'must' ? 12 : 6,
        intent: {
          tab: 'academy',
          subTab: 'courses',
          entityType: 'course',
          entityId: c.id,
          searchQuery: shortName,
          highlight: true,
        },
      }),
    );
    countsByType.course++;
  }

  for (const l of input.labs || []) {
    docs.push(
      makeDoc({
        id: `lab:${l.id}`,
        entityType: 'lab',
        entityId: l.id,
        title: `${l.prof} (${l.track})`,
        subtitle: `${l.office} · ${l.targetJobs}`,
        badge: '연구실',
        code: l.office || '',
        keywords: `${l.prof} ${l.track} ${(l.filterTags || []).join(' ')} ${l.targetJobs}`,
        body: `${l.research} ${l.why}`,
        boost: l.recommended ? 10 : 4,
        intent: {
          tab: 'explore',
          subTab: 'labs',
          entityType: 'lab',
          entityId: l.id,
          searchQuery: l.prof.split(' ')[0],
          highlight: true,
        },
      }),
    );
    countsByType.lab++;
  }

  for (const j of input.jobs || []) {
    docs.push(
      makeDoc({
        id: `job:${j.id}`,
        entityType: 'job',
        entityId: j.id,
        title: j.title,
        subtitle: `${j.fieldGroup} · ${j.category}`,
        badge: '직무',
        code: j.id,
        keywords: `${j.category} ${j.fieldGroup} ${j.companies} ${(j.tags || []).join(' ')} ${j.subjects}`,
        body: `${j.summary} ${j.specs}`,
        boost: j.bizFit === 'high' || j.mathLevel === 'low' ? 11 : 6,
        intent: {
          tab: 'explore',
          subTab: 'jobs',
          entityType: 'job',
          entityId: j.id,
          searchQuery: j.category,
          highlight: true,
        },
      }),
    );
    countsByType.job++;
  }

  for (const comp of input.companies || []) {
    docs.push(
      makeDoc({
        id: `company:${comp.id}`,
        entityType: 'company',
        entityId: comp.id,
        title: comp.company,
        subtitle: `${comp.stage} · ${comp.location}`,
        badge: '기업',
        code: comp.tier || '',
        keywords: `${comp.stage} ${comp.tier} ${comp.products} ${comp.roles} ${comp.location}`,
        body: comp.careerNote || '',
        boost: 9,
        intent: {
          tab: 'explore',
          subTab: 'compare',
          entityType: 'company',
          entityId: comp.id,
          searchQuery: comp.company.split(/[(\s·]/)[0],
          highlight: true,
        },
      }),
    );
    countsByType.company++;
  }

  const seenActIds = new Set<string>();
  const combinedActivities: ActivityItem[] = [
    ...(input.clippedActivities || []),
    ...(input.activities || []),
  ];
  for (const act of combinedActivities) {
    if (!act || !act.id || seenActIds.has(act.id)) continue;
    seenActIds.add(act.id);
    docs.push(
      makeDoc({
        id: `activity:${act.id}`,
        entityType: 'activity',
        entityId: act.id,
        title: act.title,
        subtitle: `${act.source} · ${act.deadline}`,
        badge: act.isUserClipped ? '내 스크랩' : '공고',
        code: act.category || '',
        keywords: `${act.source} ${act.category} ${(act.tags || []).join(' ')} ${act.eligibilityTag || ''}`,
        body: `${act.summary} ${act.match_reason || ''}`,
        boost: act.isUserClipped ? 13 : (act.match_score || 70) >= 85 ? 10 : 5,
        intent: {
          tab: 'activity',
          entityType: 'activity',
          entityId: act.id,
          searchQuery: act.title.slice(0, 24),
          highlight: true,
        },
      }),
    );
    countsByType.activity++;
  }

  for (const st of input.starVault || []) {
    docs.push(
      makeDoc({
        id: `star:${st.id}`,
        entityType: 'star',
        entityId: st.id,
        title: st.headline || st.company,
        subtitle: `${st.company} · ${st.promptType}`,
        badge: 'STAR',
        code: st.promptType || '',
        keywords: `${st.company} ${st.promptType} ${st.memo} ${st.techTree?.competencyAxis || ''}`,
        body: `${st.star?.situation || ''} ${st.star?.action || ''} ${st.star?.result || ''} ${st.essay || ''}`,
        boost: 9,
        intent: {
          tab: 'ai',
          subTab: 'star',
          entityType: 'star',
          entityId: st.id,
          openModal: 'starEdit',
          highlight: true,
        },
      }),
    );
    countsByType.star++;
  }

  for (const syl of input.syllabusAnalyses || []) {
    docs.push(
      makeDoc({
        id: `syllabus:${syl.id}`,
        entityType: 'syllabus',
        entityId: syl.id,
        title: `${syl.courseName} (${syl.professorName})`,
        subtitle: `${syl.sourceSemester} · Fit ${syl.profileFit.fitScore}점 · ${syl.userMeta.priority}`,
        badge: '강의계획서',
        code: syl.courseCode || '',
        keywords: `${syl.courseName} ${syl.professorName} ${syl.courseCode} ${syl.facts.toolsAndLanguages.join(' ')} ${syl.facts.textbooks.join(' ')}`,
        body: `${syl.aiInsights.strategySummary} ${syl.userMeta.personalMemo}`,
        boost: syl.userMeta.priority === '1순위' ? 12 : 8,
        intent: {
          tab: 'academy',
          subTab: 'syllabus',
          entityType: 'syllabus',
          entityId: syl.id,
          syllabusCourseKey: getCourseGroupKey(syl),
          highlight: true,
        },
      }),
    );
    countsByType.syllabus++;
  }

  return {
    docs,
    countsByType,
    builtAt: Date.now(),
  };
}

export function searchGlobalIndex(
  index: GlobalSearchIndex,
  query: string,
  options: GlobalSearchOptions = {},
): GlobalSearchResult[] {
  const raw = String(query || '').trim();
  if (!raw) return [];

  const limit = Math.max(1, options.limit ?? 15);
  const typeSet = options.types?.length ? new Set<SearchEntityType>(options.types) : null;

  const qNorm = normalizeSearchText(raw);
  if (!qNorm) return [];

  const qChoseong = extractChoseong(raw);
  const pureChoseong = isChoseongQuery(raw);
  const tokens = raw
    .toLowerCase()
    .split(/\s+/)
    .map((t) => normalizeSearchText(t))
    .filter((t) => t.length > 0);
  const aliases = expandQueryAliases(raw);

  const scored: GlobalSearchResult[] = [];

  for (let i = 0; i < index.docs.length; i++) {
    const doc = index.docs[i];
    if (typeSet && !typeSet.has(doc.entityType)) continue;

    let score = 0;
    let matchedBy: GlobalSearchResult['matchedBy'] | null = null;

    if (doc.titleNorm === qNorm || (doc.codeNorm && doc.codeNorm === qNorm)) {
      score = 130;
      matchedBy = 'exact';
    } else if (doc.titleNorm.startsWith(qNorm)) {
      score = 95;
      matchedBy = 'prefix';
    } else if (doc.titleNorm.includes(qNorm)) {
      score = 76;
      matchedBy = 'substring';
    } else if (doc.codeNorm && doc.codeNorm.includes(qNorm)) {
      score = 72;
      matchedBy = 'substring';
    } else if (pureChoseong && qChoseong.length >= 2) {
      if (doc.titleChoseong.startsWith(qChoseong)) {
        score = 68;
        matchedBy = 'choseong';
      } else if (doc.titleChoseong.includes(qChoseong)) {
        score = 56;
        matchedBy = 'choseong';
      } else if (doc.keywordsChoseong.includes(qChoseong)) {
        score = 40;
        matchedBy = 'choseong';
      }
    }

    if (score === 0) {
      if (doc.subtitleNorm.includes(qNorm) || doc.keywordsNorm.includes(qNorm)) {
        score = 46;
        matchedBy = 'keyword';
      } else if (doc.bodyNorm.includes(qNorm)) {
        score = 26;
        matchedBy = 'keyword';
      }
    }

    // Multi-token AND coverage matching (e.g. "반도체 영업" or "광학 교수")
    if (score === 0 && tokens.length >= 2) {
      let allMatched = true;
      let tokenPts = 0;
      for (const tok of tokens) {
        const tokCho = isChoseongQuery(tok) ? extractChoseong(tok) : '';
        if (doc.titleNorm.includes(tok)) {
          tokenPts += 28;
        } else if (doc.keywordsNorm.includes(tok) || doc.subtitleNorm.includes(tok)) {
          tokenPts += 18;
        } else if (doc.bodyNorm.includes(tok)) {
          tokenPts += 10;
        } else if (tokCho && doc.keywordsChoseong.includes(tokCho)) {
          tokenPts += 16;
        } else {
          const tokAliases = ALIAS_LOOKUP.get(tok);
          const hitAlias = tokAliases?.some(
            (a) => doc.titleNorm.includes(a) || doc.keywordsNorm.includes(a),
          );
          if (hitAlias) {
            tokenPts += 16;
          } else {
            allMatched = false;
            break;
          }
        }
      }
      if (allMatched && tokenPts > 0) {
        score = Math.min(82, tokenPts);
        matchedBy = 'keyword';
      }
    }

    // Korean-English alias fallback
    if (score === 0 && aliases.length > 0) {
      for (const alias of aliases) {
        if (doc.titleNorm.includes(alias)) {
          score = 54;
          matchedBy = 'alias';
          break;
        }
        if (doc.keywordsNorm.includes(alias) || doc.subtitleNorm.includes(alias)) {
          score = 38;
          matchedBy = 'alias';
          break;
        }
        if (doc.bodyNorm.includes(alias)) {
          score = 22;
          matchedBy = 'alias';
          break;
        }
      }
    }

    if (score > 0 && matchedBy) {
      // Bonus if multiple aliases/tokens also hit title
      const totalScore = score + doc.boost;
      scored.push({
        id: doc.id,
        entityType: doc.entityType,
        entityId: doc.entityId,
        title: doc.title,
        subtitle: doc.subtitle,
        badge: doc.badge,
        score: totalScore,
        matchedBy,
        intent: doc.intent,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'ko'));
  return scored.slice(0, limit);
}
