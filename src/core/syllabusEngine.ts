import {COURSES_25} from '../data/curriculum_25';
import {SEJONG_LABS} from '../data/labs_29';
import type {
  Course,
  Lab,
  SyllabusAiInsights,
  SyllabusAnalysisEntry,
  SyllabusAnalysisSource,
  SyllabusChecklistItem,
  SyllabusCommFitLevel,
  SyllabusCourseCategory,
  SyllabusEvaluation,
  SyllabusFacts,
  SyllabusFocusArea,
  SyllabusLectureLanguage,
  SyllabusLoadLevel,
  SyllabusPriority,
  SyllabusProfileFit,
  SyllabusReviewConfidence,
  SyllabusReviewLayer,
  SyllabusReviewSynthesis,
  SyllabusWeeklyTopic,
} from '../types/domain';

export const DEFAULT_TARGET_SEMESTER = '2027-1';
export const TARGET_SEMESTER_OPTIONS = [
  '2026-2',
  '2027-1',
  '2027-2',
  '2028-1',
  '2028-2',
  '2029-1',
  '2029-2',
] as const;

export const SYLLABUS_PRIORITY_OPTIONS: SyllabusPriority[] = [
  '1순위',
  '후보',
  '보류',
  '회피',
  '미지정',
];

const LECTURE_LANGUAGES: SyllabusLectureLanguage[] = ['한국어', '영어', '혼용', '미기재'];
const LOAD_LEVELS: SyllabusLoadLevel[] = ['낮음', '보통', '높음'];
const COMM_FIT_LEVELS: SyllabusCommFitLevel[] = ['유리', '보통', '해당없음'];
const REVIEW_CONFIDENCES: SyllabusReviewConfidence[] = [
  '높음',
  '보통',
  '낮음(표본적음·과거편중)',
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function asOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const cleaned = typeof value === 'string' ? value.replace(/[^\d.-]/g, '') : value;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => asString(item))
      .filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  items.forEach((raw) => {
    const clean = raw.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  });
  return out;
}

export function normalizeCourseCode(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

function stripLeadingZerosIfNumeric(code: string): string {
  if (/^\d+$/.test(code)) return code.replace(/^0+/, '') || '0';
  return code;
}

export function normalizeCourseName(raw: string): string {
  let s = String(raw || '').trim();
  if (!s) return '';
  // Unicode Roman numerals -> Arabic
  s = s
    .replace(/Ⅳ/g, '4')
    .replace(/Ⅲ/g, '3')
    .replace(/Ⅱ/g, '2')
    .replace(/Ⅰ/g, '1')
    .replace(/ⅳ/g, '4')
    .replace(/ⅲ/g, '3')
    .replace(/ⅱ/g, '2')
    .replace(/ⅰ/g, '1');
  // ASCII Roman numerals only when standalone or after Korean syllable (never corrupting 'AI' etc.)
  s = s.replace(/(?<![A-Za-z])(III|II|I)(?![A-Za-z])/g, (m) => {
    if (m === 'III') return '3';
    if (m === 'II') return '2';
    return '1';
  });
  s = s.replace(/[\s\-_:/.,·•\[\](){}]/g, '').toLowerCase();
  return s;
}

export function extractCourseAliases(course: Course): string[] {
  const rawName = String(course.name || '').trim();
  if (!rawName) return [];
  const aliases: string[] = [];

  // Primary name before '[' or '('
  const primary = rawName.split(/\s*[\[(]/)[0]?.trim();
  if (primary) aliases.push(primary);

  // Also extract renamed aliases inside parentheses: (26명: ...), (26통합: ...), (26개편: ...)
  const parenMatches = rawName.matchAll(/\(([^)]+)\)/g);
  for (const match of parenMatches) {
    const inside = match[1] || '';
    const renamedMatch = inside.match(/26(?:명|통합|개편)\s*:\s*(.+)$/);
    if (renamedMatch) {
      const alias = renamedMatch[1].trim();
      // Ignore movement notes like "3-2 이동"
      if (alias && !/^\d-\d\s*이동/.test(alias) && !/^\d-\d\s+/.test(alias)) {
        aliases.push(alias);
      } else if (/^\d-\d\s+/.test(alias)) {
        aliases.push(alias.replace(/^\d-\d\s+/, '').trim());
      }
    }
  }

  return dedupeStrings(aliases);
}

export function matchCourseFromCatalog(
  courseCode: string,
  courseName: string,
  catalog: Course[] = COURSES_25,
): Course | null {
  const normCode = normalizeCourseCode(courseCode);
  if (normCode) {
    const strippedQuery = stripLeadingZerosIfNumeric(normCode);
    const byCode = catalog.find((c) => {
      if (!c.code) return false;
      const cNorm = normalizeCourseCode(c.code);
      return cNorm === normCode || stripLeadingZerosIfNumeric(cNorm) === strippedQuery;
    });
    if (byCode) return byCode;
  }

  const cleanInputName = String(courseName || '').split(/\s*[\[(]/)[0]?.trim() || courseName;
  const normQuery = normalizeCourseName(cleanInputName);
  const normFullQuery = normalizeCourseName(courseName);
  if (!normQuery && !normFullQuery) return null;

  // Exact normalized alias match
  for (const course of catalog) {
    const aliases = extractCourseAliases(course);
    for (const alias of aliases) {
      const normAlias = normalizeCourseName(alias);
      if (normAlias && (normAlias === normQuery || normAlias === normFullQuery)) {
        return course;
      }
    }
  }

  // Safe contains match (min length 3, strict trailing digit match so 전자회로1 != 전자회로2)
  if (normQuery.length >= 3) {
    const queryDigitMatch = normQuery.match(/([1-4])$/);
    const queryDigit = queryDigitMatch ? queryDigitMatch[1] : null;
    let best: {course: Course; diff: number} | null = null;

    for (const course of catalog) {
      for (const alias of extractCourseAliases(course)) {
        const normAlias = normalizeCourseName(alias);
        if (normAlias.length < 3) continue;
        const aliasDigitMatch = normAlias.match(/([1-4])$/);
        const aliasDigit = aliasDigitMatch ? aliasDigitMatch[1] : null;
        if ((queryDigit || aliasDigit) && queryDigit !== aliasDigit) continue;

        if (normAlias.includes(normQuery) || normQuery.includes(normAlias)) {
          const diff = Math.abs(normAlias.length - normQuery.length);
          if (!best || diff < best.diff) {
            best = {course, diff};
          }
        }
      }
    }

    if (best && best.diff <= Math.max(4, Math.floor(normQuery.length * 0.6))) {
      return best.course;
    }
  }

  return null;
}

export function normalizeProfessorName(raw: string): string {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s.replace(/\([^)]*\)/g, ' ');
  s = s.replace(
    /(명예교수|부교수|조교수|객원교수|겸임교수|초빙교수|학과장|교수님|교수|professor|prof\.?|dr\.?)/gi,
    ' ',
  );
  s = s.replace(/[\s\-_.,·•]/g, '').toLowerCase();
  return s;
}

export function matchLabByProfessor(
  professorName: string,
  labs: Lab[] = SEJONG_LABS,
): Lab | null {
  const normQuery = normalizeProfessorName(professorName);
  if (!normQuery) return null;

  const exact = labs.find((lab) => normalizeProfessorName(lab.prof) === normQuery);
  if (exact) return exact;

  // Fallback for long English names (e.g. "Alsharif" or "Sejan")
  if (normQuery.length >= 4 && /^[a-z]+$/.test(normQuery)) {
    const partial = labs.find((lab) => {
      const normLab = normalizeProfessorName(lab.prof);
      return /^[a-z]+$/.test(normLab) && (normLab.includes(normQuery) || normQuery.includes(normLab));
    });
    if (partial) return partial;
  }

  return null;
}

export function normalizeSemesterCode(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s || s === '미기재' || s === '미상') return '미기재';

  const isoMatch = s.match(/(20\d{2})\s*[-./]\s*([12])(?:\s*학기)?/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;

  const korMatch = s.match(/(20\d{2})\s*(?:학년도|년)?\s*([12])\s*학기/);
  if (korMatch) return `${korMatch[1]}-${korMatch[2]}`;

  const seasonMatch = s.match(/(20\d{2})\s*(?:학년도|년|-|\s)?\s*(여름|하계|겨울|동계)/);
  if (seasonMatch) {
    const season = seasonMatch[2] === '하계' || seasonMatch[2] === '여름' ? '여름' : '겨울';
    return `${seasonMatch[1]}-${season}`;
  }

  return s.replace(/\s+/g, '');
}

export function computeIsReferenceOnly(
  sourceSemester: string,
  targetSemester: string,
): boolean {
  const src = normalizeSemesterCode(sourceSemester);
  const tgt = normalizeSemesterCode(targetSemester);
  if (src === '미기재') return true;
  if (tgt === '미기재') return false;
  return src !== tgt;
}

export function computeDeterministicFitScore(params: {
  codingLoad: SyllabusLoadLevel;
  mathLoad: SyllabusLoadLevel;
  communicationFit: SyllabusCommFitLevel;
  lectureLanguage: SyllabusLectureLanguage;
  aiSuggestedScore?: number;
}): number {
  let score = 60;
  if (params.codingLoad === '낮음') score += 18;
  else if (params.codingLoad === '보통') score += 4;
  else score -= 22;

  if (params.mathLoad === '낮음') score += 16;
  else if (params.mathLoad === '보통') score += 3;
  else score -= 20;

  if (params.communicationFit === '유리') score += 12;
  else if (params.communicationFit === '보통') score += 3;

  if (params.lectureLanguage === '영어') score -= 6;
  else if (params.lectureLanguage === '혼용') score -= 2;

  const anchor = clamp(score, 0, 100);
  if (
    typeof params.aiSuggestedScore === 'number' &&
    Number.isFinite(params.aiSuggestedScore) &&
    params.aiSuggestedScore >= 0 &&
    params.aiSuggestedScore <= 100
  ) {
    const nuance = clamp(params.aiSuggestedScore - anchor, -8, 8) * 0.5;
    return Math.round(clamp(anchor + nuance, 0, 100));
  }
  return Math.round(anchor);
}

export function normalizeRiskFlags(params: {
  rawFlags: string[];
  codingLoad: SyllabusLoadLevel;
  mathLoad: SyllabusLoadLevel;
  lectureLanguage: SyllabusLectureLanguage;
  isReferenceOnly: boolean;
}): string[] {
  const flags = params.rawFlags.filter((f) => f !== '과거 학기 참고본');
  if (params.codingLoad === '높음') flags.push('C/코딩 실습 부담');
  if (params.mathLoad === '높음') flags.push('고등수학 증명 집중');
  if (params.lectureLanguage === '영어') flags.push('영어강의');
  if (params.isReferenceOnly) flags.push('과거 학기 참고본');
  return dedupeStrings(flags);
}

export function getCourseGroupKey(entry: Pick<SyllabusAnalysisEntry, 'matchedCourseId' | 'courseCode' | 'courseName'>): string {
  if (entry.matchedCourseId) return `course:${entry.matchedCourseId}`;
  const normCode = normalizeCourseCode(entry.courseCode);
  if (normCode) return `code:${normCode}`;
  return `name:${normalizeCourseName(entry.courseName)}`;
}

export function getProfessorMatchKey(
  entry: Pick<SyllabusAnalysisEntry, 'matchedCourseId' | 'courseCode' | 'courseName' | 'professorName'>,
): string {
  return `${getCourseGroupKey(entry)}::${normalizeProfessorName(entry.professorName)}`;
}

function createId(prefix: string, seed = 0): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${seed}`;
}

function findBalancedJsonSpan(text: string, openChar: '{' | '[', closeChar: '}' | ']'): string | null {
  const start = text.indexOf(openChar);
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

export function extractJsonPayload(rawText: string): unknown {
  const raw = String(rawText || '').trim();
  if (!raw) {
    throw new Error('붙여넣은 JSON 텍스트가 비어 있습니다.');
  }

  // Strip fenced markdown code blocks using \x60 instead of literal triple backticks
  const fencedRegex = /\x60{3}(?:json)?\s*([\s\S]*?)\x60{3}/i;
  const fencedMatch = raw.match(fencedRegex);
  const candidate = (fencedMatch ? fencedMatch[1] : raw)
    .replace(/^\x60{3}json\s*/i, '')
    .replace(/^\x60{3}\s*/i, '')
    .replace(/\x60{3}\s*$/i, '')
    .trim();

  try {
    return JSON.parse(candidate);
  } catch {
    // Locate first top-level balanced array or object
    const arrIdx = candidate.indexOf('[');
    const objIdx = candidate.indexOf('{');
    const order: Array<['[' | '{', ']' | '}']> =
      arrIdx !== -1 && (objIdx === -1 || arrIdx < objIdx)
        ? [['[', ']'], ['{', '}']]
        : [['{', '}'], ['[', ']']];

    for (const [openCh, closeCh] of order) {
      const span = findBalancedJsonSpan(candidate, openCh, closeCh);
      if (span) {
        try {
          return JSON.parse(span);
        } catch {
          // try fallback
        }
      }
    }
    throw new Error(
      'JSON 형식을 해석하지 못했습니다. Gemini Pro 응답의 JSON 배열([...]) 또는 객체({...}) 전체가 포함되었는지 확인해 주세요.',
    );
  }
}

function normalizeLoadLevel(raw: unknown, fallback: SyllabusLoadLevel = '보통'): SyllabusLoadLevel {
  const s = asString(raw);
  if (LOAD_LEVELS.includes(s as SyllabusLoadLevel)) return s as SyllabusLoadLevel;
  if (/낮|적|없|minimal|low/i.test(s)) return '낮음';
  if (/높|많|강|high/i.test(s)) return '높음';
  if (/보통|중|mid|medium/i.test(s)) return '보통';
  return fallback;
}

function normalizeCommFitLevel(raw: unknown, fallback: SyllabusCommFitLevel = '보통'): SyllabusCommFitLevel {
  const s = asString(raw);
  if (COMM_FIT_LEVELS.includes(s as SyllabusCommFitLevel)) return s as SyllabusCommFitLevel;
  if (/유리|높|좋|high|good|favor/i.test(s)) return '유리';
  if (/해당\s*없|무관|낮|none|n\/a/i.test(s)) return '해당없음';
  if (/보통|중|mid|medium/i.test(s)) return '보통';
  return fallback;
}

function normalizeLectureLanguage(raw: unknown): SyllabusLectureLanguage {
  const s = asString(raw);
  if (LECTURE_LANGUAGES.includes(s as SyllabusLectureLanguage)) return s as SyllabusLectureLanguage;
  if (/영어|english/i.test(s) && /한국어|한글|korean/i.test(s)) return '혼용';
  if (/혼용|병행|mixed|bilingual/i.test(s)) return '혼용';
  if (/영어|english|원어/i.test(s)) return '영어';
  if (/한국어|국문|한글|korean/i.test(s)) return '한국어';
  return '미기재';
}

function normalizePriority(raw: unknown): SyllabusPriority {
  const s = asString(raw);
  if (SYLLABUS_PRIORITY_OPTIONS.includes(s as SyllabusPriority)) return s as SyllabusPriority;
  return '미지정';
}

function normalizeReviewConfidence(raw: unknown): SyllabusReviewConfidence {
  const s = asString(raw);
  if (REVIEW_CONFIDENCES.includes(s as SyllabusReviewConfidence)) {
    return s as SyllabusReviewConfidence;
  }
  if (/높|high/i.test(s)) return '높음';
  if (/보통|중|mid|medium/i.test(s)) return '보통';
  return '낮음(표본적음·과거편중)';
}

export function normalizeReviewSynthesis(raw: unknown): SyllabusReviewSynthesis {
  const obj = asRecord(raw);
  const inner = obj.synthesis && typeof obj.synthesis === 'object' ? asRecord(obj.synthesis) : obj;
  return {
    sampleCountEstimate: asString(inner.sampleCountEstimate, '표본 수 미상'),
    recencySummary: asString(inner.recencySummary, '시기 미상'),
    confidence: normalizeReviewConfidence(inner.confidence),
    consensusPoints: dedupeStrings(asStringArray(inner.consensusPoints)),
    recentChangesNote: asString(inner.recentChangesNote),
    minorityOrOutdatedClaims: dedupeStrings(asStringArray(inner.minorityOrOutdatedClaims)),
    integratedAdvice: asString(inner.integratedAdvice),
  };
}

export function parseReviewSynthesisJson(rawText: string): SyllabusReviewSynthesis {
  const parsed = extractJsonPayload(rawText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('후기 분석 결과는 JSON 객체({...}) 형식이어야 합니다.');
  }
  return normalizeReviewSynthesis(parsed);
}

function normalizeEvaluation(raw: unknown): SyllabusEvaluation {
  const ev = asRecord(raw);
  return {
    attendance: asOptionalNumber(ev.attendance),
    midterm: asOptionalNumber(ev.midterm),
    final: asOptionalNumber(ev.final),
    assignment: asOptionalNumber(ev.assignment),
    project: asOptionalNumber(ev.project),
    quiz: asOptionalNumber(ev.quiz),
    other: asOptionalNumber(ev.other),
    rawNote: asString(ev.rawNote) || undefined,
  };
}

function normalizeWeeklyRoadmap(raw: unknown): SyllabusWeeklyTopic[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = asRecord(item);
      const weekRange = asString(r.weekRange || r.week || r.weeks);
      const topics = asString(r.topics || r.topic || r.content);
      if (!weekRange && !topics) return null;
      return {weekRange: weekRange || '-', topics};
    })
    .filter((x): x is SyllabusWeeklyTopic => x !== null);
}

function normalizeFocusAreas(raw: unknown): SyllabusFocusArea[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = asRecord(item);
      const topic = asString(r.topic || r.title);
      if (!topic) return null;
      const prioRaw = asString(r.priority);
      const priority: '필수' | '권장' = prioRaw === '필수' ? '필수' : '권장';
      return {
        topic,
        priority,
        reason: asString(r.reason),
        prepTip: asString(r.prepTip || r.tip),
      };
    })
    .filter((x): x is SyllabusFocusArea => x !== null);
}

function normalizeChecklist(raw: unknown, entryIdx: number): SyllabusChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (typeof item === 'string') {
        const text = item.trim();
        if (!text) return null;
        return {id: createId('chk', entryIdx * 100 + idx), text, done: false};
      }
      const r = asRecord(item);
      const text = asString(r.text || r.task || r.title);
      if (!text) return null;
      const weekRef = asString(r.weekRef || r.week) || undefined;
      return {
        id: asString(r.id) || createId('chk', entryIdx * 100 + idx),
        text,
        weekRef,
        done: Boolean(r.done),
      };
    })
    .filter((x): x is SyllabusChecklistItem => x !== null);
}

export interface ParseSyllabusOptions {
  targetSemester: string;
  analysisSource: SyllabusAnalysisSource;
  defaultFileName?: string;
  courses?: Course[];
  labs?: Lab[];
}

export interface ParseSyllabusResult {
  entries: SyllabusAnalysisEntry[];
  warnings: string[];
}

export function parseSyllabusImportJson(
  rawText: string,
  opts: ParseSyllabusOptions,
): ParseSyllabusResult {
  const payload = extractJsonPayload(rawText);
  const catalog = opts.courses ?? COURSES_25;
  const labs = opts.labs ?? SEJONG_LABS;
  const warnings: string[] = [];

  let rawItems: unknown[];
  if (Array.isArray(payload)) {
    rawItems = payload;
  } else {
    const obj = asRecord(payload);
    if (Array.isArray(obj.items)) rawItems = obj.items;
    else if (Array.isArray(obj.entries)) rawItems = obj.entries;
    else if (Array.isArray(obj.syllabi)) rawItems = obj.syllabi;
    else if (Array.isArray(obj.data)) rawItems = obj.data;
    else if (Object.keys(obj).length > 0) rawItems = [obj];
    else throw new Error('가져올 강의계획서 항목이 비어 있습니다.');
  }

  if (rawItems.length === 0) {
    throw new Error('가져올 강의계획서 항목 배열이 비어 있습니다.');
  }

  const nowIso = new Date().toISOString();
  const targetSem = normalizeSemesterCode(opts.targetSemester) || DEFAULT_TARGET_SEMESTER;
  const entries: SyllabusAnalysisEntry[] = [];

  rawItems.forEach((rawItem, idx) => {
    const obj = asRecord(rawItem);
    const courseName = asString(obj.courseName || obj.courseTitle || obj.subjectName);
    const professorName = asString(obj.professorName || obj.professor || obj.prof);

    if (!courseName || !professorName) {
      const missing: string[] = [];
      if (!courseName) missing.push('courseName(과목명)');
      if (!professorName) missing.push('professorName(교수명)');
      throw new Error(`${idx + 1}번째 항목에 필수 필드 ${missing.join(', ')}가 누락되었습니다.`);
    }

    const courseCode = asString(obj.courseCode || obj.code);
    const matchedCourse = matchCourseFromCatalog(courseCode, courseName, catalog);
    const matchedLab = matchLabByProfessor(professorName, labs);

    const rawCategory = asString(obj.courseCategory);
    const courseCategory: SyllabusCourseCategory =
      rawCategory === '전공/기초' || rawCategory === '교양/기타'
        ? rawCategory
        : matchedCourse
          ? '전공/기초'
          : '교양/기타';

    const sourceSemester = normalizeSemesterCode(asString(obj.sourceSemester || obj.semester, '미기재'));
    const entryTargetSem = normalizeSemesterCode(asString(obj.targetSemester, targetSem));
    const finalTargetSem = entryTargetSem === '미기재' ? targetSem : entryTargetSem;
    const isReferenceOnly = computeIsReferenceOnly(sourceSemester, finalTargetSem);

    if (sourceSemester === '미기재') {
      warnings.push(`${courseName}(${professorName}): PDF 기준 학기가 미기재되어 참고본으로 표시됩니다.`);
    }

    const rawFacts = asRecord(obj.facts);
    const creditsVal = asOptionalNumber(rawFacts.credits ?? obj.credits);
    const facts: SyllabusFacts = {
      credits: creditsVal !== undefined ? creditsVal : matchedCourse?.credits ?? null,
      scheduleText: asString(rawFacts.scheduleText || obj.scheduleText, '미기재'),
      evaluation: normalizeEvaluation(rawFacts.evaluation ?? obj.evaluation),
      textbooks: dedupeStrings(asStringArray(rawFacts.textbooks ?? obj.textbooks)),
      lectureLanguage: normalizeLectureLanguage(rawFacts.lectureLanguage ?? obj.lectureLanguage),
      toolsAndLanguages: dedupeStrings(
        asStringArray(rawFacts.toolsAndLanguages ?? obj.toolsAndLanguages),
      ),
      weeklyRoadmap: normalizeWeeklyRoadmap(rawFacts.weeklyRoadmap ?? obj.weeklyRoadmap),
      assessmentStyle: asString(rawFacts.assessmentStyle || obj.assessmentStyle),
    };

    const rawFit = asRecord(obj.profileFit);
    const rawCoding = asRecord(rawFit.codingLoad);
    const rawMath = asRecord(rawFit.mathLoad);
    const rawComm = asRecord(rawFit.communicationFit);

    const codingLevel = normalizeLoadLevel(rawCoding.level, '보통');
    const mathLevel = normalizeLoadLevel(rawMath.level, '보통');
    const commLevel = normalizeCommFitLevel(rawComm.level, '보통');
    const aiSuggested = asOptionalNumber(rawFit.fitScore);
    const fitScore = computeDeterministicFitScore({
      codingLoad: codingLevel,
      mathLoad: mathLevel,
      communicationFit: commLevel,
      lectureLanguage: facts.lectureLanguage,
      aiSuggestedScore: aiSuggested,
    });

    const profileFit: SyllabusProfileFit = {
      codingLoad: {level: codingLevel, reason: asString(rawCoding.reason)},
      mathLoad: {level: mathLevel, reason: asString(rawMath.reason)},
      communicationFit: {level: commLevel, reason: asString(rawComm.reason)},
      fitScore,
      riskFlags: normalizeRiskFlags({
        rawFlags: asStringArray(rawFit.riskFlags),
        codingLoad: codingLevel,
        mathLoad: mathLevel,
        lectureLanguage: facts.lectureLanguage,
        isReferenceOnly,
      }),
      positiveTags: dedupeStrings(asStringArray(rawFit.positiveTags)),
    };

    const rawInsights = asRecord(obj.aiInsights);
    const aiInsights: SyllabusAiInsights = {
      expectedStyle: asString(rawInsights.expectedStyle),
      strategySummary: asString(rawInsights.strategySummary),
      focusStudyAreas: normalizeFocusAreas(rawInsights.focusStudyAreas),
      preStudyChecklist: normalizeChecklist(rawInsights.preStudyChecklist, idx),
      studyMethodTips: dedupeStrings(asStringArray(rawInsights.studyMethodTips)),
    };

    const rawReview = asRecord(obj.reviewLayer);
    const reviewRawText = asString(rawReview.rawReviewsText);
    const hasSynthesis = rawReview.synthesis && typeof rawReview.synthesis === 'object';
    const reviewLayer: SyllabusReviewLayer = {
      rawReviewsText: reviewRawText,
      lastAnalyzedAt: asString(rawReview.lastAnalyzedAt) || (hasSynthesis ? nowIso : null),
      synthesis: hasSynthesis ? normalizeReviewSynthesis(rawReview.synthesis) : null,
    };

    const rawMeta = asRecord(obj.userMeta);
    const userMeta = {
      priority: normalizePriority(rawMeta.priority),
      personalMemo: asString(rawMeta.personalMemo),
    };

    const rawSource = asString(obj.analysisSource);
    const analysisSource: SyllabusAnalysisSource =
      rawSource === 'external-pro' || rawSource === 'gemini-api' || rawSource === 'manual'
        ? rawSource
        : opts.analysisSource;

    entries.push({
      id: asString(obj.id) || createId('syl', idx),
      courseCode,
      courseName,
      matchedCourseId: matchedCourse?.id ?? null,
      courseCategory,
      professorName,
      matchedLabId: matchedLab?.id ?? null,
      section: asString(obj.section, '미기재') || '미기재',
      sourceSemester,
      targetSemester: finalTargetSem,
      isReferenceOnly,
      analysisSource,
      sourceFileName: asString(obj.sourceFileName, opts.defaultFileName || ''),
      updatedAt: nowIso,
      facts,
      profileFit,
      aiInsights,
      reviewLayer,
      userMeta,
    });
  });

  return {entries, warnings};
}

function normalizeChecklistMatchText(text: string): string {
  return String(text || '')
    .replace(/[\s\-_:/.,·•\[\]()]/g, '')
    .toLowerCase();
}

function mergeChecklists(
  existingList: SyllabusChecklistItem[],
  incomingList: SyllabusChecklistItem[],
): SyllabusChecklistItem[] {
  if (incomingList.length === 0) return existingList;

  const matchedExistingIds = new Set<string>();
  const merged: SyllabusChecklistItem[] = incomingList.map((inc) => {
    const incNorm = normalizeChecklistMatchText(inc.text);
    const found = existingList.find((ex) => {
      if (matchedExistingIds.has(ex.id)) return false;
      const exNorm = normalizeChecklistMatchText(ex.text);
      if (!exNorm || !incNorm) return false;
      return (
        exNorm === incNorm ||
        (exNorm.length >= 6 && incNorm.includes(exNorm)) ||
        (incNorm.length >= 6 && exNorm.includes(incNorm))
      );
    });
    if (found) {
      matchedExistingIds.add(found.id);
      return {
        ...inc,
        id: found.id,
        done: found.done || inc.done,
      };
    }
    return inc;
  });

  // Preserve unmatched existing items that were user-completed or manually added
  existingList.forEach((ex) => {
    if (!matchedExistingIds.has(ex.id) && (ex.done || ex.id.startsWith('usr-'))) {
      merged.push(ex);
    }
  });

  return merged;
}

export interface SyllabusMergePreviewItem {
  action: 'add' | 'update';
  matchKey: string;
  courseName: string;
  professorName: string;
  matchedCourseId: string | null;
  matchedLabId: string | null;
  courseCategory: SyllabusCourseCategory;
  sourceSemester: string;
  targetSemester: string;
  isReferenceOnly: boolean;
  preservedReview: boolean;
  preservedMemo: boolean;
  preservedChecklistDone: number;
}

export interface SyllabusMergeResult {
  merged: SyllabusAnalysisEntry[];
  addedCount: number;
  updatedCount: number;
  previewItems: SyllabusMergePreviewItem[];
}

export function previewAndMergeSyllabi(
  existing: SyllabusAnalysisEntry[],
  incoming: SyllabusAnalysisEntry[],
): SyllabusMergeResult {
  const result = existing.map((e) => ({...e}));
  const indexByKey = new Map<string, number>();
  result.forEach((e, idx) => {
    indexByKey.set(getProfessorMatchKey(e), idx);
  });

  let addedCount = 0;
  let updatedCount = 0;
  const previewItems: SyllabusMergePreviewItem[] = [];

  incoming.forEach((inc) => {
    const key = getProfessorMatchKey(inc);
    const existingIdx = indexByKey.get(key);

    if (existingIdx === undefined) {
      indexByKey.set(key, result.length);
      result.push(inc);
      addedCount++;
      previewItems.push({
        action: 'add',
        matchKey: key,
        courseName: inc.courseName,
        professorName: inc.professorName,
        matchedCourseId: inc.matchedCourseId,
        matchedLabId: inc.matchedLabId,
        courseCategory: inc.courseCategory,
        sourceSemester: inc.sourceSemester,
        targetSemester: inc.targetSemester,
        isReferenceOnly: inc.isReferenceOnly,
        preservedReview: false,
        preservedMemo: false,
        preservedChecklistDone: 0,
      });
      return;
    }

    const prev = result[existingIdx];
    const mergedChecklist = mergeChecklists(
      prev.aiInsights.preStudyChecklist,
      inc.aiInsights.preStudyChecklist,
    );
    const preservedDoneCount = prev.aiInsights.preStudyChecklist.filter((c) => c.done).length;
    const preservedReview =
      Boolean(prev.reviewLayer.rawReviewsText || prev.reviewLayer.synthesis) &&
      !(inc.reviewLayer.rawReviewsText || inc.reviewLayer.synthesis);
    const preservedMemo = Boolean(prev.userMeta.personalMemo);

    const nextReviewLayer: SyllabusReviewLayer =
      inc.reviewLayer.rawReviewsText || inc.reviewLayer.synthesis
        ? {
            rawReviewsText: inc.reviewLayer.rawReviewsText || prev.reviewLayer.rawReviewsText,
            lastAnalyzedAt: inc.reviewLayer.lastAnalyzedAt || prev.reviewLayer.lastAnalyzedAt,
            synthesis: inc.reviewLayer.synthesis || prev.reviewLayer.synthesis,
          }
        : prev.reviewLayer;

    const nextUserMeta = {
      priority:
        prev.userMeta.priority !== '미지정'
          ? prev.userMeta.priority
          : inc.userMeta.priority,
      personalMemo: prev.userMeta.personalMemo || inc.userMeta.personalMemo,
    };

    const nextEntry: SyllabusAnalysisEntry = {
      ...inc,
      id: prev.id,
      courseCode: inc.courseCode || prev.courseCode,
      matchedCourseId: inc.matchedCourseId ?? prev.matchedCourseId,
      matchedLabId: inc.matchedLabId ?? prev.matchedLabId,
      courseCategory: prev.matchedCourseId && !inc.matchedCourseId ? prev.courseCategory : inc.courseCategory,
      aiInsights: {
        ...inc.aiInsights,
        preStudyChecklist: mergedChecklist,
      },
      reviewLayer: nextReviewLayer,
      userMeta: nextUserMeta,
    };

    result[existingIdx] = nextEntry;
    updatedCount++;
    previewItems.push({
      action: 'update',
      matchKey: key,
      courseName: nextEntry.courseName,
      professorName: nextEntry.professorName,
      matchedCourseId: nextEntry.matchedCourseId,
      matchedLabId: nextEntry.matchedLabId,
      courseCategory: nextEntry.courseCategory,
      sourceSemester: nextEntry.sourceSemester,
      targetSemester: nextEntry.targetSemester,
      isReferenceOnly: nextEntry.isReferenceOnly,
      preservedReview,
      preservedMemo,
      preservedChecklistDone: preservedDoneCount,
    });
  });

  return {merged: result, addedCount, updatedCount, previewItems};
}

export function createManualSyllabusEntry(params: {
  courseCode: string;
  courseName: string;
  matchedCourseId: string | null;
  courseCategory: SyllabusCourseCategory;
  professorName: string;
  section: string;
  sourceSemester: string;
  targetSemester: string;
  credits: number | null;
  scheduleText: string;
  lectureLanguage: SyllabusLectureLanguage;
  textbooks: string[];
  codingLevel: SyllabusLoadLevel;
  mathLevel: SyllabusLoadLevel;
  commLevel: SyllabusCommFitLevel;
  strategySummary: string;
  priority: SyllabusPriority;
  personalMemo: string;
  existingId?: string;
  existingEntry?: SyllabusAnalysisEntry;
}): SyllabusAnalysisEntry {
  const sourceSemester = normalizeSemesterCode(params.sourceSemester);
  const targetSemester = normalizeSemesterCode(params.targetSemester) || DEFAULT_TARGET_SEMESTER;
  const isReferenceOnly = computeIsReferenceOnly(sourceSemester, targetSemester);
  const matchedLab = matchLabByProfessor(params.professorName);
  const fitScore = computeDeterministicFitScore({
    codingLoad: params.codingLevel,
    mathLoad: params.mathLevel,
    communicationFit: params.commLevel,
    lectureLanguage: params.lectureLanguage,
  });

  const base = params.existingEntry;
  return {
    id: params.existingId || createId('syl'),
    courseCode: params.courseCode.trim(),
    courseName: params.courseName.trim(),
    matchedCourseId: params.matchedCourseId,
    courseCategory: params.courseCategory,
    professorName: params.professorName.trim(),
    matchedLabId: matchedLab?.id ?? null,
    section: params.section.trim() || '미기재',
    sourceSemester,
    targetSemester,
    isReferenceOnly,
    analysisSource: base ? base.analysisSource : 'manual',
    sourceFileName: base?.sourceFileName || '',
    updatedAt: new Date().toISOString(),
    facts: {
      credits: params.credits,
      scheduleText: params.scheduleText.trim() || '미기재',
      evaluation: base?.facts.evaluation || {},
      textbooks: params.textbooks,
      lectureLanguage: params.lectureLanguage,
      toolsAndLanguages: base?.facts.toolsAndLanguages || [],
      weeklyRoadmap: base?.facts.weeklyRoadmap || [],
      assessmentStyle: base?.facts.assessmentStyle || '',
    },
    profileFit: {
      codingLoad: {level: params.codingLevel, reason: base?.profileFit.codingLoad.reason || ''},
      mathLoad: {level: params.mathLevel, reason: base?.profileFit.mathLoad.reason || ''},
      communicationFit: {
        level: params.commLevel,
        reason: base?.profileFit.communicationFit.reason || '',
      },
      fitScore,
      riskFlags: normalizeRiskFlags({
        rawFlags: base?.profileFit.riskFlags || [],
        codingLoad: params.codingLevel,
        mathLoad: params.mathLevel,
        lectureLanguage: params.lectureLanguage,
        isReferenceOnly,
      }),
      positiveTags: base?.profileFit.positiveTags || [],
    },
    aiInsights: {
      expectedStyle: base?.aiInsights.expectedStyle || '',
      strategySummary: params.strategySummary.trim(),
      focusStudyAreas: base?.aiInsights.focusStudyAreas || [],
      preStudyChecklist: base?.aiInsights.preStudyChecklist || [],
      studyMethodTips: base?.aiInsights.studyMethodTips || [],
    },
    reviewLayer: base?.reviewLayer || {
      rawReviewsText: '',
      lastAnalyzedAt: null,
      synthesis: null,
    },
    userMeta: {
      priority: params.priority,
      personalMemo: params.personalMemo,
    },
  };
}

export interface EvalSegment {
  key: string;
  label: string;
  pct: number;
  color: string;
}

const EVAL_DEFS: Array<{key: keyof Omit<SyllabusEvaluation, 'rawNote'>; label: string; color: string}> = [
  {key: 'attendance', label: '출석', color: '#129E95'},
  {key: 'midterm', label: '중간', color: '#5B3FD9'},
  {key: 'final', label: '기말', color: '#28166B'},
  {key: 'assignment', label: '과제', color: '#D97706'},
  {key: 'project', label: '프로젝트', color: '#2563EB'},
  {key: 'quiz', label: '퀴즈', color: '#BE123C'},
  {key: 'other', label: '기타', color: '#64748B'},
];

export function getEvaluationSegments(ev: SyllabusEvaluation): EvalSegment[] {
  const segs: EvalSegment[] = [];
  for (const def of EVAL_DEFS) {
    const val = ev[def.key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      segs.push({key: def.key, label: def.label, pct: val, color: def.color});
    }
  }
  return segs;
}

export function formatEvaluationSummary(ev: SyllabusEvaluation): string {
  const segs = getEvaluationSegments(ev);
  if (segs.length === 0) return ev.rawNote || '평가비율 미기재';
  return segs.map((s) => `${s.label} ${s.pct}%`).join(' · ');
}

export function getChecklistProgress(items: SyllabusChecklistItem[]): {done: number; total: number; pct: number} {
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  return {done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0};
}

export function recalculateEntryWithTargetSemester(
  entry: SyllabusAnalysisEntry,
  nextTargetSemester: string,
): SyllabusAnalysisEntry {
  const targetSemester = normalizeSemesterCode(nextTargetSemester) || DEFAULT_TARGET_SEMESTER;
  const isReferenceOnly = computeIsReferenceOnly(entry.sourceSemester, targetSemester);
  return {
    ...entry,
    targetSemester,
    isReferenceOnly,
    profileFit: {
      ...entry.profileFit,
      riskFlags: normalizeRiskFlags({
        rawFlags: entry.profileFit.riskFlags,
        codingLoad: entry.profileFit.codingLoad.level,
        mathLoad: entry.profileFit.mathLoad.level,
        lectureLanguage: entry.facts.lectureLanguage,
        isReferenceOnly,
      }),
    },
  };
}
