import {DEFAULT_GEMINI_MODEL, callGeminiApi, type GeminiContentPart} from '../core/geminiClient';
import {safeUrl} from '../core/utils';
import type {
  BuildupStage,
  ClippedActivityOrigin,
  CustomClippedActivity,
  EligibilityTag,
  ResearchMemoEntry,
  StageFit,
  StarDraft,
  StarFollowup,
} from '../types/domain';
import {inferEligibilityTag} from './careerHubHelpers';

export type LenientJsonParseResult<T> =
  | {ok: true; data: T; cleanedText: string}
  | {ok: false; error: string};

function stripJsonCommentsAndTrailingCommas(input: string): string {
  // Walk character by character so we never mutate content inside double-quoted strings
  let out = '';
  let inString = false;
  let escape = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inString) {
      if (escape) {
        out += ch;
        escape = false;
      } else if (ch === '\\') {
        out += ch;
        escape = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\r') {
        continue;
      } else if (ch === '\n') {
        // Escape unescaped literal newlines inside strings
        out += '\\n';
      } else {
        out += ch;
      }
      continue;
    }

    // Outside string: handle // and /* */ comments
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < input.length && input[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    // Convert smart double quotes outside strings
    if (ch === '\u201C' || ch === '\u201D') {
      inString = true;
      out += '"';
      continue;
    }

    out += ch;
  }

  // Second pass: remove trailing commas before } or ] outside strings
  let finalOut = '';
  inString = false;
  escape = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inString) {
      finalOut += ch;
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      finalOut += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j++;
      if (out[j] === '}' || out[j] === ']') {
        continue;
      }
    }
    finalOut += ch;
  }

  return finalOut.trim();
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
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Lenient JSON parser resilient to markdown code fences, prose wrappers,
 * inline comments, unescaped string newlines, and trailing commas.
 */
export function extractLenientJson<T = unknown>(rawText: string): LenientJsonParseResult<T> {
  const raw = String(rawText || '').trim();
  if (!raw) {
    return {ok: false, error: '붙여넣은 JSON 텍스트가 비어 있습니다.'};
  }

  // Extract fenced block if present (using \x60 instead of literal triple backticks)
  const fenceRegex = /\x60{3}(?:json)?\s*([\s\S]*?)\x60{3}/i;
  const fencedMatch = raw.match(fenceRegex);
  const candidates: string[] = [];

  if (fencedMatch?.[1]) {
    candidates.push(fencedMatch[1].trim());
  }
  candidates.push(
    raw
      .replace(/^\x60{3}json\s*/i, '')
      .replace(/^\x60{3}\s*/i, '')
      .replace(/\x60{3}\s*$/i, '')
      .trim(),
  );

  for (const cand of candidates) {
    const repaired = stripJsonCommentsAndTrailingCommas(cand);
    try {
      const parsed = JSON.parse(repaired) as T;
      return {ok: true, data: parsed, cleanedText: repaired};
    } catch {
      const arrIdx = repaired.indexOf('[');
      const objIdx = repaired.indexOf('{');
      const order: Array<['[' | '{', ']' | '}']> =
        arrIdx !== -1 && (objIdx === -1 || arrIdx < objIdx)
          ? [
              ['[', ']'],
              ['{', '}'],
            ]
          : [
              ['{', '}'],
              ['[', ']'],
            ];

      for (const [openCh, closeCh] of order) {
        const span = findBalancedJsonSpan(repaired, openCh, closeCh);
        if (!span) continue;
        const cleanedSpan = stripJsonCommentsAndTrailingCommas(span);
        try {
          const parsed = JSON.parse(cleanedSpan) as T;
          return {ok: true, data: parsed, cleanedText: cleanedSpan};
        } catch {
          // continue trying fallback candidate
        }
      }
    }
  }

  return {
    ok: false,
    error:
      'JSON 형식을 해석할 수 없습니다. Gemini 응답의 중괄호({...}) 또는 배열([...]) 전체가 포함되었는지 확인해 주세요.',
  };
}

function asRec(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function asStr(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return fallback;
}

function asStrList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((item) => asStr(item)).filter(Boolean);
  }
  if (typeof v === 'string' && v.trim()) {
    return v
      .split(/[\n,;]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

const VALID_ELIGIBILITY_TAGS = new Set<EligibilityTag>([
  'open_2nd',
  'public_intern',
  'campus_must',
  'upper_3rd_plus',
]);

const VALID_CLIP_ORIGINS = new Set<ClippedActivityOrigin>([
  'udream',
  'linkareer',
  'jasoseol',
  'everytime',
  'other',
]);

const VALID_CATEGORIES = new Set(['반도체/공정', '장비/현장', '교내/연구', '자격/어학']);

function inferClipOrigin(rawOrigin: string, source: string, url: string): ClippedActivityOrigin {
  const norm = rawOrigin.toLowerCase();
  if (VALID_CLIP_ORIGINS.has(norm as ClippedActivityOrigin)) {
    return norm as ClippedActivityOrigin;
  }
  const hay = `${rawOrigin} ${source} ${url}`.toLowerCase();
  if (hay.includes('udream') || hay.includes('유드림') || hay.includes('두드림')) return 'udream';
  if (hay.includes('linkareer') || hay.includes('링커리어')) return 'linkareer';
  if (hay.includes('jasoseol') || hay.includes('자소설')) return 'jasoseol';
  if (hay.includes('everytime') || hay.includes('에브리타임') || hay.includes('에타')) return 'everytime';
  return 'other';
}

function normalizeClipCategory(rawCat: string, title: string, summary: string): string {
  if (VALID_CATEGORIES.has(rawCat)) return rawCat;
  const hay = `${rawCat} ${title} ${summary}`.toLowerCase();
  if (/(반도체|공정|팹|fab|클린룸|kanc|ksia|idec|nnfc)/.test(hay)) return '반도체/공정';
  if (/(세종|교내|학술제|유드림|두드림|연구실|ust)/.test(hay)) return '교내/연구';
  if (/(opic|오픽|토익|토스|adsp|기사|자격|어학)/.test(hay)) return '자격/어학';
  return '장비/현장';
}

export interface ParsedClipperResult {
  items: CustomClippedActivity[];
  warnings: string[];
}

export function parseClippedActivityJson(rawText: string): {
  ok: true;
  result: ParsedClipperResult;
} | {
  ok: false;
  error: string;
} {
  const extracted = extractLenientJson<unknown>(rawText);
  if (!extracted.ok) return extracted;

  const payload = extracted.data;
  let rawItems: unknown[];
  if (Array.isArray(payload)) {
    rawItems = payload;
  } else {
    const obj = asRec(payload);
    if (Array.isArray(obj.items)) rawItems = obj.items;
    else if (Array.isArray(obj.activities)) rawItems = obj.activities;
    else if (Array.isArray(obj.data)) rawItems = obj.data;
    else if (Object.keys(obj).length > 0) rawItems = [obj];
    else return {ok: false, error: '추출된 공고 항목이 비어 있습니다.'};
  }

  const nowIso = new Date().toISOString();
  const warnings: string[] = [];
  const items: CustomClippedActivity[] = [];

  rawItems.forEach((entry, idx) => {
    const obj = asRec(entry);
    const title = asStr(obj.title || obj.name || obj.subject);
    if (!title) {
      warnings.push(`${idx + 1}번째 항목에 제목(title)이 없어 건너뛰었습니다.`);
      return;
    }

    const rawUrl = asStr(obj.url || obj.link);
    const cleanedUrl = rawUrl ? safeUrl(rawUrl) : '';
    if (rawUrl && !cleanedUrl) {
      warnings.push(`"${title}": 안전하지 않은 URL 스킴이 차단되었습니다.`);
    }

    const source = asStr(obj.source || obj.company || obj.organization, '내 스크랩');
    const summary = asStr(obj.summary || obj.description || obj.memo, '직접 클리핑한 공고/활동');
    const deadline = asStr(obj.deadline || obj.dueDate || obj.deadlineDate, '직접 확인');
    const category = normalizeClipCategory(asStr(obj.category), title, summary);
    const tags = asStrList(obj.tags).slice(0, 8);
    const benefitTag = asStr(obj.benefitTag || obj.benefit) || undefined;
    const noticeNote = asStr(obj.noticeNote || obj.caution || obj.warning) || undefined;
    const clippedFrom = inferClipOrigin(asStr(obj.clippedFrom || obj.platform), source, cleanedUrl);

    const rawElig = asStr(obj.eligibilityTag);
    const rawStage = asStr(obj.stage_fit);
    const provisionalStage: StageFit | undefined =
      rawStage === 'now_2nd' || rawStage === 'future_jd' || rawStage === 'school_notice'
        ? rawStage
        : undefined;

    const draftItem: CustomClippedActivity = {
      id: asStr(obj.id) || `clip-${Date.now()}-${idx}`,
      isUserClipped: true,
      clippedFrom,
      clippedAt: asStr(obj.clippedAt) || nowIso,
      source_type: 'manual',
      stage_fit: provisionalStage,
      eligibilityTag: VALID_ELIGIBILITY_TAGS.has(rawElig as EligibilityTag)
        ? (rawElig as EligibilityTag)
        : undefined,
      benefitTag,
      noticeNote,
      sourceGroup: 'user_clipped',
      category,
      title,
      source,
      tags: tags.length ? tags : ['내스크랩'],
      deadline,
      summary,
      url: cleanedUrl,
      match_score:
        Number.isFinite(Number(obj.match_score))
          ? Math.max(20, Math.min(99, Math.round(Number(obj.match_score))))
          : 88,
      match_reason: asStr(obj.match_reason || obj.reason) || '사용자 클리핑 공고',
      rawSnippet: asStr(obj.rawSnippet) || undefined,
    };

    const resolvedElig = inferEligibilityTag(draftItem);
    draftItem.eligibilityTag = resolvedElig;
    if (!draftItem.stage_fit) {
      draftItem.stage_fit =
        resolvedElig === 'upper_3rd_plus'
          ? 'future_jd'
          : resolvedElig === 'campus_must'
            ? 'school_notice'
            : 'now_2nd';
    }

    items.push(draftItem);
  });

  if (items.length === 0) {
    return {ok: false, error: '유효한 공고 제목(title)을 찾지 못했습니다. JSON 필드를 확인해 주세요.'};
  }

  return {ok: true, result: {items, warnings}};
}

export function buildClipperProPrompt(rawSnippet = '', profileBlock = ''): string {
  const snippetSection = rawSnippet.trim()
    ? `\n[붙여넣은 원문 텍스트]\n${rawSnippet.trim()}\n`
    : '\n(※ 이 프롬프트와 함께 유드림/링커리어/자소설/에브리타임 포스터 스크린샷이나 공고 본문을 같이 첨부·입력해 주세요.)\n';

  return `너는 세종대 AI융합전자공학과 25학번(단일전공·ABEEK·저수학/비코딩·B2B 기술영업/FAE/CQE/SCM/장비CS/공정 지향)의 커리어 OS용 공고 구조화 파서다.
첨부한 공고 텍스트 또는 포스터 이미지에서 핵심 정보를 추출해 아래 순수 JSON 스키마로만 출력하라.
- URL은 반드시 http:// 또는 https://만 기재하고 없으면 빈 문자열("")로 둔다.
- eligibilityTag는 다음 4개 중 정확히 1개 선택: "open_2nd" (2학년 즉시도전) | "public_intern" (공기업·출연연 체험인턴) | "campus_must" (교내·유드림·경진대회) | "upper_3rd_plus" (3~4학년+·신입공채·미래JD).
- clippedFrom은 "udream" | "linkareer" | "jasoseol" | "everytime" | "other" 중 선택.
- category는 "반도체/공정" | "장비/현장" | "교내/연구" | "자격/어학" 중 선택.
- 여러 공고가 포함되면 JSON 배열([...])로 출력해도 된다.
${profileBlock ? `\n${profileBlock}\n` : ''}${snippetSection}
[출력 JSON 스키마]
{
  "title": "공고 또는 프로그램 제목",
  "source": "주최 기관 또는 기업명",
  "clippedFrom": "udream",
  "category": "반도체/공정",
  "eligibilityTag": "open_2nd",
  "deadline": "마감 YYYY-MM-DD (날짜 없으면 상시 또는 원문 표기)",
  "benefitTag": "무료 / 수당 / 수료증 등 핵심 혜택 1줄 (없으면 빈 문자열)",
  "noticeNote": "결석 패널티·학년 제한·필수 서류 등 주의사항 (없으면 빈 문자열)",
  "summary": "2~3줄 핵심 요약 (지원자격·활동내용·직무연계)",
  "url": "https://...",
  "tags": ["키워드1", "키워드2", "키워드3"],
  "match_score": 88,
  "match_reason": "지원자 3축 성향 기준 추천 또는 참고 이유 1줄"
}`;
}

export async function extractClippedActivityViaApi(params: {
  apiKey: string;
  model?: string;
  rawText: string;
  imageBase64?: {mimeType: string; data: string} | null;
  profileBlock?: string;
}): Promise<{result: ParsedClipperResult; model: string}> {
  const prompt = buildClipperProPrompt(params.rawText, params.profileBlock);
  const parts: GeminiContentPart[] = [{text: prompt}];
  if (params.imageBase64?.data && params.imageBase64.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.imageBase64.mimeType,
        data: params.imageBase64.data,
      },
    });
  }

  const {text, model} = await callGeminiApi({
    apiKey: params.apiKey,
    model: params.model || DEFAULT_GEMINI_MODEL,
    contents: [{role: 'user', parts}],
    jsonMode: true,
    temperature: 0.2,
    maxOutputTokens: 3000,
  });

  const parsed = parseClippedActivityJson(text);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return {result: parsed.result, model};
}

export function buildStarProPrompt(params: {
  company: string;
  promptType: string;
  targetLength: string;
  rawExperience: string;
  profileBlock: string;
}): string {
  return `너는 대한민국 대기업·외국계 반도체/전자 장비사 합격 자소서 수석 에디터다.
아래 지원자 컨텍스트와 경험 소재를 바탕으로 [${params.company}] [${params.promptType}] 문항(공백 포함 약 ${params.targetLength}자) 고정밀 STAR 자소서 + 압박 꼬리질문 3개를 순수 JSON으로만 출력하라.
- 허위 수치 지어내기 금지 (원본에 없는 수치는 [확인필요: N%]로 표기).
- competencyAxis는 "axis-fab" | "axis-b2b" | "axis-quality" | "axis-collab" 중 가장 적합한 1개 선택.
- buildupStage는 0(계기) | 1(기초) | 2(확장) | 3(결과) 중 선택 (정량 성과·수상·인턴 기반은 3 권장).

${params.profileBlock}

[원본 경험 소재]
${params.rawExperience || '(여기에 경험 소재를 입력하세요)'}

[출력 JSON 스키마]
{
  "company": "${params.company}",
  "promptType": "${params.promptType}",
  "headline": "두괄식 소제목 (수치·핵심역량 포함)",
  "star": {
    "situation": "배경 및 상황",
    "task": "직면한 문제·과제",
    "action": "구체적 분석·계측·소통 행동",
    "result": "정량적 결과 및 직무 연결"
  },
  "essay": "공백 포함 ${params.targetLength}자 완성 본문",
  "appealPoints": ["강점1", "강점2", "강점3"],
  "followupQuestions": [
    {"question": "꼬리질문1", "intent": "검증 의도", "defense_tip": "방어 답변 포인트"}
  ],
  "competencyAxis": "axis-b2b",
  "buildupStage": 3,
  "memo": "핵심 점검 포인트"
}`;
}

export function parseStarProJson(
  rawText: string,
  defaults?: {company?: string; promptType?: string; sourceArchiveId?: string},
): {ok: true; drafts: StarDraft[]} | {ok: false; error: string} {
  const extracted = extractLenientJson<unknown>(rawText);
  if (!extracted.ok) return extracted;

  const payload = extracted.data;
  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray(asRec(payload).items)
      ? (asRec(payload).items as unknown[])
      : [payload];

  const nowIso = new Date().toISOString();
  const drafts: StarDraft[] = [];

  rawList.forEach((raw, idx) => {
    const obj = asRec(raw);
    const starRec = asRec(obj.star);
    const headline = asStr(obj.headline || obj.title);
    const essay = asStr(obj.essay || obj.body || obj.content);
    const situation = asStr(starRec.situation || obj.situation);
    const task = asStr(starRec.task || obj.task);
    const action = asStr(starRec.action || obj.action);
    const result = asStr(starRec.result || obj.result);

    if (!headline && !essay && !action && !result) return;

    const rawFollowups = Array.isArray(obj.followupQuestions)
      ? obj.followupQuestions
      : Array.isArray(obj.followup_questions)
        ? obj.followup_questions
        : [];
    const followups: StarFollowup[] = rawFollowups
      .map((fq) => {
        const f = asRec(fq);
        const q = asStr(f.question);
        if (!q) return null;
        return {
          question: q,
          intent: asStr(f.intent),
          defense_tip: asStr(f.defense_tip || f.defenseTip),
        };
      })
      .filter((x): x is StarFollowup => x !== null);

    const rawStage = Number(obj.buildupStage ?? asRec(obj.techTree).buildupStage);
    const buildupStage: BuildupStage =
      rawStage === 0 || rawStage === 1 || rawStage === 2 || rawStage === 3 ? rawStage : 3;
    const competencyAxis = asStr(
      obj.competencyAxis || asRec(obj.techTree).competencyAxis,
    ) || undefined;

    drafts.push({
      id: `star-pro-${Date.now()}-${idx}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      company: asStr(obj.company || obj.target_company, defaults?.company || '타겟 기업'),
      promptType: asStr(
        obj.promptType || obj.prompt_type,
        defaults?.promptType || '문제해결/트러블슈팅',
      ),
      headline: headline || 'Gemini Pro STAR 초안',
      star: {situation, task, action, result},
      essay,
      appealPoints: asStrList(obj.appealPoints || obj.appeal_points),
      followupQuestions: followups,
      sourceArchiveId: asStr(obj.sourceArchiveId || obj.source_archive_id, defaults?.sourceArchiveId || ''),
      memo: asStr(obj.memo, 'Gemini Pro 정밀 가져오기'),
      techTree: competencyAxis ? {competencyAxis, buildupStage} : {buildupStage},
    });
  });

  if (drafts.length === 0) {
    return {ok: false, error: '유효한 STAR 초안 필드(headline/star/essay)를 찾지 못했습니다.'};
  }

  return {ok: true, drafts};
}

export function buildResearchMemoPrompt(params: {
  targetType: 'company' | 'lab';
  targetName: string;
  contextInfo: string;
  profileBlock: string;
}): string {
  const kindLabel = params.targetType === 'company' ? '타겟 기업' : '전공 교수님 연구실';
  return `너는 세종대 AI융합전자공학과 학부생의 진로·취업 전략 컨설턴트다.
아래 ${kindLabel} [${params.targetName}]에 대해 지원자 성향(비코딩·저수학·문과형 소통/기획 강점) 관점으로 심층 분석 메모를 작성해 순수 JSON으로만 출력하라.

${params.profileBlock}

[분석 대상 정보]
${params.contextInfo}

[출력 JSON 스키마]
{
  "targetName": "${params.targetName}",
  "summary": "지원자 관점에서의 핵심 매력도와 현실 진입 전략 2~3줄 요약",
  "keyInsights": ["핵심 사업/연구 포인트 1", "직무/연구실 적합 포인트 2", "주의할 리스크 3"],
  "interviewTips": ["면접/컨택 시 어필할 질문 또는 키워드 1", "키워드 2"],
  "actionItems": ["2~3학년 내 실행할 구체 액션 1", "액션 2"]
}`;
}

export function parseResearchMemoJson(
  rawText: string,
  meta: {targetId: string; targetType: 'company' | 'lab'; targetName: string},
): {ok: true; memo: ResearchMemoEntry} | {ok: false; error: string} {
  const extracted = extractLenientJson<unknown>(rawText);
  if (!extracted.ok) return extracted;

  const obj = asRec(Array.isArray(extracted.data) ? extracted.data[0] : extracted.data);
  const summary = asStr(obj.summary || obj.overview || obj.one_line_verdict);
  const keyInsights = asStrList(obj.keyInsights || obj.insights || obj.points);
  const interviewTips = asStrList(obj.interviewTips || obj.tips || obj.questions);
  const actionItems = asStrList(obj.actionItems || obj.actions || obj.nextSteps);

  if (!summary && keyInsights.length === 0 && actionItems.length === 0) {
    return {ok: false, error: '유효한 분석 메모 필드(summary/keyInsights/actionItems)를 찾지 못했습니다.'};
  }

  return {
    ok: true,
    memo: {
      targetId: meta.targetId,
      targetType: meta.targetType,
      targetName: asStr(obj.targetName, meta.targetName),
      summary: summary || keyInsights[0] || '',
      keyInsights,
      interviewTips,
      actionItems,
      updatedAt: new Date().toISOString(),
    },
  };
}
