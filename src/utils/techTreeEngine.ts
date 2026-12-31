import {DEFAULT_COMPETENCY_AXES} from '../core/storage';
import type {
  ArchiveItem,
  BuildupStage,
  CompetencyAxisDef,
  StarDraft,
} from '../types/domain';

export interface BuildupStageMeta {
  stage: BuildupStage;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  examples: string;
}

export const BUILDUP_STAGE_META: readonly BuildupStageMeta[] = [
  {
    stage: 0,
    code: '기(起)',
    label: '0단계 · 계기',
    shortLabel: '0. 계기',
    description: '해당 분야에 관심을 갖게 된 배경·수강과목·전시/체험',
    examples: 'SEMICON Korea, KANC 오픈팹, 핵심 전공수업',
  },
  {
    stage: 1,
    code: '승(承)',
    label: '1단계 · 기초',
    shortLabel: '1. 기초',
    description: '관심을 증명하는 자격증·기초 교육 수료 소스',
    examples: 'ADsP, KSIA, IDEC, OPIc/토스',
  },
  {
    stage: 2,
    code: '전(轉)',
    label: '2단계 · 확장',
    shortLabel: '2. 확장',
    description: '실전 적용 도전 (공모전·학술제·경진대회·일경험·인턴)',
    examples: '교내 학술제, 유드림 경진대회, 미래내일 일경험, 인턴',
  },
  {
    stage: 3,
    code: '결(結)',
    label: '3단계 · 결과',
    shortLabel: '3. 결과 (1티어)',
    description: '수상 실적, 인턴/프로젝트 정량 성과, 1티어 STAR 에피소드',
    examples: '수상·정량 개선 성과, 합격급 STAR 초안',
  },
] as const;

export type TechTreeGapSeverity = 'high' | 'medium' | 'low';

export interface TechTreeGap {
  code:
    | 'EMPTY_AXIS'
    | 'ORIGIN_ONLY'
    | 'THEORY_ONLY_NO_ACTION'
    | 'NO_FINAL_RESULT'
    | 'MISSING_STAR_LINK'
    | 'MISSING_ORIGIN';
  severity: TechTreeGapSeverity;
  message: string;
  actionType: 'activity' | 'star' | 'archive';
  actionLabel: string;
  activityQuery?: string;
  activityEligibility?: string;
  suggestedStage?: BuildupStage;
}

export interface TechTreeAxisSummary {
  axis: CompetencyAxisDef;
  stages: Record<
    BuildupStage,
    {
      archives: ArchiveItem[];
      stars: StarDraft[];
      count: number;
    }
  >;
  totalArchiveCount: number;
  totalStarCount: number;
  totalCount: number;
  completenessScore: number;
  gaps: TechTreeGap[];
}

export interface TechTreeReport {
  axes: TechTreeAxisSummary[];
  unassignedArchives: ArchiveItem[];
  unassignedStars: StarDraft[];
  overallCompleteness: number;
  totalStage3Count: number;
  totalGapCount: number;
}

export function getStageMeta(stage?: BuildupStage): BuildupStageMeta {
  return BUILDUP_STAGE_META.find((s) => s.stage === stage) || BUILDUP_STAGE_META[0];
}

function normalizeStage(val: unknown, fallback: BuildupStage = 0): BuildupStage {
  return val === 0 || val === 1 || val === 2 || val === 3 ? val : fallback;
}

/**
 * Legacy ID fallback: maps Wave 1 'axis-scm' to 'axis-b2b' or 'axis-collab' if axis-scm is absent.
 */
function resolveAxisId(
  rawAxisId: string | undefined,
  axisIdSet: Set<string>,
): string | null {
  if (!rawAxisId) return null;
  if (axisIdSet.has(rawAxisId)) return rawAxisId;
  if (rawAxisId === 'axis-scm') {
    if (axisIdSet.has('axis-b2b')) return 'axis-b2b';
    if (axisIdSet.has('axis-collab')) return 'axis-collab';
  }
  return null;
}

/**
 * Computes 0-100 completeness score with Stage 3 (결과) weighted highest.
 * Weights: Stage 0 = 10, Stage 1 = 15, Stage 2 = 25, Stage 3 = 40 (35 + 5 multi/STAR bonus), STAR link = 10.
 */
export function computeAxisCompleteness(params: {
  s0: number;
  s1: number;
  s2: number;
  s3: number;
  starCount: number;
}): number {
  let score = 0;
  if (params.s0 > 0) score += 10;
  if (params.s1 > 0) score += 15;
  if (params.s2 > 0) score += 25;
  if (params.s3 > 0) {
    score += 35;
    if (params.s3 >= 2 || params.starCount > 0) score += 5;
  }
  if (params.starCount > 0) score += 10;
  return Math.max(0, Math.min(100, score));
}

export function diagnoseAxisGaps(
  axis: CompetencyAxisDef,
  counts: {s0: number; s1: number; s2: number; s3: number; starCount: number},
): TechTreeGap[] {
  const gaps: TechTreeGap[] = [];
  const total = counts.s0 + counts.s1 + counts.s2 + counts.s3;
  const query = axis.recommendedActivityQuery || axis.label.split(/[·/\s(]/)[0] || '';

  if (total === 0) {
    gaps.push({
      code: 'EMPTY_AXIS',
      severity: 'medium',
      message: '기록된 경험이 없습니다 — 전시회 참관·기초 교육(0~1단계)부터 첫 기록을 남겨 보세요.',
      actionType: 'activity',
      actionLabel: '📢 2학년 추천 공고 보기',
      activityQuery: query,
      activityEligibility: 'open_2nd',
      suggestedStage: 0,
    });
    return gaps;
  }

  if (counts.s1 >= 1 && counts.s2 === 0 && counts.s3 === 0) {
    gaps.push({
      code: 'THEORY_ONLY_NO_ACTION',
      severity: 'high',
      message:
        '자격/교육만 있고 실전 결과물 부재 — 교내 학술제·유드림 경진대회·미래내일 일경험 도전 권장',
      actionType: 'activity',
      actionLabel: '🏆 교내·일경험 공고 찾기',
      activityQuery: '',
      activityEligibility: 'campus_must',
      suggestedStage: 2,
    });
  } else if (counts.s0 >= 1 && counts.s1 === 0 && counts.s2 === 0 && counts.s3 === 0) {
    gaps.push({
      code: 'ORIGIN_ONLY',
      severity: 'medium',
      message: '관심 계기(0단계)만 기록됨 — KSIA·IDEC·ADsP 기초 교육(1단계) 또는 실전 도전으로 확장 권장',
      actionType: 'activity',
      actionLabel: '📢 무료 교육·실습 찾기',
      activityQuery: query,
      activityEligibility: 'open_2nd',
      suggestedStage: 1,
    });
  }

  if (counts.s2 >= 1 && counts.s3 === 0) {
    gaps.push({
      code: 'NO_FINAL_RESULT',
      severity: 'high',
      message: '확장 경험은 있으나 3단계 정량 결과물(1티어 스펙) 부재 — 수상·수치 성과 기록 권장',
      actionType: 'archive',
      actionLabel: '+ 3단계 결과 기록',
      suggestedStage: 3,
    });
  }

  if ((counts.s2 >= 1 || counts.s3 >= 1) && counts.starCount === 0) {
    gaps.push({
      code: 'MISSING_STAR_LINK',
      severity: 'high',
      message: '경험은 있으나 면접용 STAR 미정리 — Tab 5 STAR 변환 권장',
      actionType: 'star',
      actionLabel: '✍️ STAR 작성하러 가기',
    });
  }

  if (counts.s0 === 0 && (counts.s2 >= 1 || counts.s3 >= 1)) {
    gaps.push({
      code: 'MISSING_ORIGIN',
      severity: 'low',
      message: '관심 계기(0단계)를 보강하면 자소서 기승전결 스토리 설득력이 높아집니다.',
      actionType: 'archive',
      actionLabel: '+ 0단계 계기 추가',
      suggestedStage: 0,
    });
  }

  return gaps;
}

export function buildTechTreeReport(
  axesInput: CompetencyAxisDef[],
  archive: ArchiveItem[],
  starVault: StarDraft[],
): TechTreeReport {
  const axes = axesInput.length > 0 ? axesInput : DEFAULT_COMPETENCY_AXES;
  const axisIdSet = new Set(axes.map((a) => a.id));

  const bucketMap = new Map<
    string,
    Record<BuildupStage, {archives: ArchiveItem[]; stars: StarDraft[]; count: number}>
  >();

  axes.forEach((ax) => {
    bucketMap.set(ax.id, {
      0: {archives: [], stars: [], count: 0},
      1: {archives: [], stars: [], count: 0},
      2: {archives: [], stars: [], count: 0},
      3: {archives: [], stars: [], count: 0},
    });
  });

  const unassignedArchives: ArchiveItem[] = [];
  const unassignedStars: StarDraft[] = [];

  for (const item of archive || []) {
    const resolved = resolveAxisId(item.techTree?.competencyAxis, axisIdSet);
    if (!resolved) {
      unassignedArchives.push(item);
      continue;
    }
    const stage = normalizeStage(item.techTree?.buildupStage, 0);
    const bucket = bucketMap.get(resolved)![stage];
    bucket.archives.push(item);
    bucket.count += 1;
  }

  for (const draft of starVault || []) {
    const resolved = resolveAxisId(draft.techTree?.competencyAxis, axisIdSet);
    if (!resolved) {
      unassignedStars.push(draft);
      continue;
    }
    const stage = normalizeStage(draft.techTree?.buildupStage, 3);
    const bucket = bucketMap.get(resolved)![stage];
    bucket.stars.push(draft);
    bucket.count += 1;
  }

  let sumCompleteness = 0;
  let totalStage3Count = 0;
  let totalGapCount = 0;

  const axisSummaries: TechTreeAxisSummary[] = axes.map((axis) => {
    const stages = bucketMap.get(axis.id)!;
    const totalArchiveCount =
      stages[0].archives.length +
      stages[1].archives.length +
      stages[2].archives.length +
      stages[3].archives.length;
    const totalStarCount =
      stages[0].stars.length +
      stages[1].stars.length +
      stages[2].stars.length +
      stages[3].stars.length;
    const totalCount = totalArchiveCount + totalStarCount;

    const counts = {
      s0: stages[0].count,
      s1: stages[1].count,
      s2: stages[2].count,
      s3: stages[3].count,
      starCount: totalStarCount,
    };

    const completenessScore = computeAxisCompleteness(counts);
    const gaps = diagnoseAxisGaps(axis, counts);

    sumCompleteness += completenessScore;
    totalStage3Count += counts.s3;
    totalGapCount += gaps.filter((g) => g.severity !== 'low').length;

    return {
      axis,
      stages,
      totalArchiveCount,
      totalStarCount,
      totalCount,
      completenessScore,
      gaps,
    };
  });

  const overallCompleteness =
    axisSummaries.length > 0 ? Math.round(sumCompleteness / axisSummaries.length) : 0;

  return {
    axes: axisSummaries,
    unassignedArchives,
    unassignedStars,
    overallCompleteness,
    totalStage3Count,
    totalGapCount,
  };
}

export function suggestAxisAndStage(
  text: string,
  category = '',
  axes: CompetencyAxisDef[] = DEFAULT_COMPETENCY_AXES,
): {axisId: string; stage: BuildupStage} {
  const hay = `${text} ${category}`.toLowerCase();
  let axisId = axes[0]?.id || 'axis-fab';

  if (/(반도체|공정|팹|fab|클린룸|장비|fse|cs|kanc|ksia|idec|nnfc|semicon|세미콘|광학|소자)/.test(hay)) {
    axisId = axes.find((a) => a.id === 'axis-fab')?.id || axisId;
  } else if (/(영업|tse|fae|제안|기획|scm|구매|고객|프레젠테이션|마케팅|소통)/.test(hay)) {
    axisId = axes.find((a) => a.id === 'axis-b2b')?.id || axisId;
  } else if (/(품질|cqe|iso|ktc|ktl|인증|규격|신뢰성|emc|8d|계측|오실로스코프|회로)/.test(hay)) {
    axisId = axes.find((a) => a.id === 'axis-quality')?.id || axisId;
  } else if (/(협업|팀|학술제|공모전|경진대회|동아리|ips|프로젝트|멘토링)/.test(hay)) {
    axisId = axes.find((a) => a.id === 'axis-collab')?.id || axisId;
  }

  let stage: BuildupStage = 0;
  if (/(수상|대상|최우수|우수상|장려상|star|성과|개선|절감|단축|합격|인턴\s*수료)/.test(hay)) {
    stage = 3;
  } else if (/(공모전|경진대회|학술제|일경험|인턴|현장실습|프로젝트|학부연구생|캡스톤)/.test(hay)) {
    stage = 2;
  } else if (/(자격|adsp|opic|오픽|토스|토익|수료|교육|강좌|idec|ksia|기사)/.test(hay)) {
    stage = 1;
  }

  return {axisId, stage};
}

const AXIS_PALETTE = ['#2563EB', '#5B3FD9', '#0E7A73', '#B45309', '#BE123C', '#0369A1'];

export function createCompetencyAxis(
  existing: CompetencyAxisDef[],
  input: {label: string; description?: string; targetRoles?: string[]; recommendedActivityQuery?: string},
): CompetencyAxisDef[] {
  const cleanLabel = input.label.trim();
  if (!cleanLabel) return existing;
  const newAxis: CompetencyAxisDef = {
    id: `axis-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    label: cleanLabel,
    description: (input.description || '').trim() || undefined,
    color: AXIS_PALETTE[existing.length % AXIS_PALETTE.length],
    targetRoles: input.targetRoles?.map((r) => r.trim()).filter(Boolean) || [],
    recommendedActivityQuery: (input.recommendedActivityQuery || '').trim() || undefined,
  };
  return [...existing, newAxis];
}

export function updateCompetencyAxis(
  existing: CompetencyAxisDef[],
  id: string,
  patch: Partial<Omit<CompetencyAxisDef, 'id'>>,
): CompetencyAxisDef[] {
  return existing.map((ax) => {
    if (ax.id !== id) return ax;
    const nextLabel = patch.label !== undefined ? patch.label.trim() : ax.label;
    return {
      ...ax,
      ...patch,
      label: nextLabel || ax.label,
    };
  });
}

export function deleteCompetencyAxis(
  existing: CompetencyAxisDef[],
  id: string,
): CompetencyAxisDef[] {
  if (existing.length <= 1) return existing;
  return existing.filter((ax) => ax.id !== id);
}
