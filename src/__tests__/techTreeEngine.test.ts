import {describe, expect, it} from 'vitest';
import {DEFAULT_COMPETENCY_AXES} from '../core/storage';
import type {ArchiveItem, StarDraft} from '../types/domain';
import {
  buildTechTreeReport,
  computeAxisCompleteness,
  createCompetencyAxis,
  deleteCompetencyAxis,
  suggestAxisAndStage,
  updateCompetencyAxis,
} from '../utils/techTreeEngine';

function makeArchive(
  id: number,
  title: string,
  axis?: string,
  stage?: 0 | 1 | 2 | 3,
): ArchiveItem {
  return {
    id,
    category: '공정/장비실습',
    date: '2027-02',
    title,
    detail: '실습 기록',
    techTree: axis ? {competencyAxis: axis, buildupStage: stage ?? 0} : undefined,
  };
}

function makeStar(id: string, headline: string, axis?: string, stage: 0 | 1 | 2 | 3 = 3): StarDraft {
  return {
    id,
    createdAt: '2027-02-01T00:00:00.000Z',
    updatedAt: '2027-02-01T00:00:00.000Z',
    company: 'TI Korea TSE',
    promptType: '문제해결/트러블슈팅',
    headline,
    star: {situation: 's', task: 't', action: 'a', result: '오차 4% 개선'},
    essay: '정량 성과 본문',
    appealPoints: [],
    followupQuestions: [],
    sourceArchiveId: '',
    memo: '',
    techTree: axis ? {competencyAxis: axis, buildupStage: stage} : undefined,
  };
}

describe('Tech Tree Engine (0->1->2->3 Buildup, Gap Diagnosis, Scoring, Custom Axis CRUD)', () => {
  it('aggregates archive and STAR items across 0->1->2->3 stages and preserves unassigned legacy items', () => {
    const archives: ArchiveItem[] = [
      makeArchive(1, 'SEMICON Korea 참관', 'axis-fab', 0),
      makeArchive(2, 'KSIA 온라인 수료', 'axis-fab', 1),
      makeArchive(3, 'KANC 오픈팹 실습', 'axis-fab', 2),
      makeArchive(4, '미분류 옛날 경험'),
      makeArchive(5, 'Wave 1 레거시 axis-scm 항목', 'axis-scm', 1),
    ];
    const stars: StarDraft[] = [
      makeStar('st-1', '오픈팹 수율 개선 STAR', 'axis-fab', 3),
      makeStar('st-2', '미분류 STAR'),
    ];

    const report = buildTechTreeReport(DEFAULT_COMPETENCY_AXES, archives, stars);
    expect(report.axes).toHaveLength(4);

    const fab = report.axes.find((a) => a.axis.id === 'axis-fab')!;
    expect(fab.stages[0].count).toBe(1);
    expect(fab.stages[1].count).toBe(1);
    expect(fab.stages[2].count).toBe(1);
    expect(fab.stages[3].count).toBe(1);
    expect(fab.totalArchiveCount).toBe(3);
    expect(fab.totalStarCount).toBe(1);
    expect(fab.completenessScore).toBe(100);
    expect(fab.gaps).toHaveLength(0);

    // Legacy axis-scm safely mapped to axis-b2b
    const b2b = report.axes.find((a) => a.axis.id === 'axis-b2b')!;
    expect(b2b.stages[1].count).toBe(1);

    // Unassigned items kept visible for 1-click assignment
    expect(report.unassignedArchives).toHaveLength(1);
    expect(report.unassignedArchives[0].id).toBe(4);
    expect(report.unassignedStars).toHaveLength(1);
    expect(report.unassignedStars[0].id).toBe('st-2');
    expect(report.totalStage3Count).toBe(1);
  });

  it('diagnoses key gaps: theory-only (stage 1 without 2/3), missing stage 3, and missing STAR link', () => {
    const archives: ArchiveItem[] = [
      // axis-quality: only stage 1 (ADsP) -> THEORY_ONLY_NO_ACTION
      makeArchive(10, 'ADsP 자격증 취득', 'axis-quality', 1),
      // axis-collab: stage 2 without stage 3 and without STAR -> NO_FINAL_RESULT + MISSING_STAR_LINK + MISSING_ORIGIN
      makeArchive(11, '교내 학술제 팀 프로젝트 참가', 'axis-collab', 2),
      // axis-fab: only stage 0 -> ORIGIN_ONLY
      makeArchive(12, 'SEMICON 전시회 참관', 'axis-fab', 0),
    ];

    const report = buildTechTreeReport(DEFAULT_COMPETENCY_AXES, archives, []);

    const qual = report.axes.find((a) => a.axis.id === 'axis-quality')!;
    expect(qual.gaps.some((g) => g.code === 'THEORY_ONLY_NO_ACTION')).toBe(true);
    expect(qual.gaps.find((g) => g.code === 'THEORY_ONLY_NO_ACTION')?.message).toContain(
      '실전 결과물 부재',
    );

    const collab = report.axes.find((a) => a.axis.id === 'axis-collab')!;
    expect(collab.gaps.some((g) => g.code === 'NO_FINAL_RESULT')).toBe(true);
    expect(collab.gaps.some((g) => g.code === 'MISSING_STAR_LINK')).toBe(true);
    expect(collab.gaps.some((g) => g.code === 'MISSING_ORIGIN')).toBe(true);

    const fab = report.axes.find((a) => a.axis.id === 'axis-fab')!;
    expect(fab.gaps.some((g) => g.code === 'ORIGIN_ONLY')).toBe(true);

    const b2b = report.axes.find((a) => a.axis.id === 'axis-b2b')!;
    expect(b2b.gaps.some((g) => g.code === 'EMPTY_AXIS')).toBe(true);
  });

  it('weights Stage 3 (결과) highest in completeness scoring', () => {
    const onlyS0 = computeAxisCompleteness({s0: 1, s1: 0, s2: 0, s3: 0, starCount: 0});
    const onlyS1 = computeAxisCompleteness({s0: 0, s1: 1, s2: 0, s3: 0, starCount: 0});
    const onlyS2 = computeAxisCompleteness({s0: 0, s1: 0, s2: 1, s3: 0, starCount: 0});
    const onlyS3 = computeAxisCompleteness({s0: 0, s1: 0, s2: 0, s3: 1, starCount: 0});

    expect(onlyS3).toBeGreaterThan(onlyS2);
    expect(onlyS2).toBeGreaterThan(onlyS1);
    expect(onlyS1).toBeGreaterThan(onlyS0);
    expect(onlyS0).toBe(10);
    expect(onlyS3).toBe(35);
    expect(computeAxisCompleteness({s0: 1, s1: 1, s2: 1, s3: 1, starCount: 1})).toBe(100);
  });

  it('supports custom competency axis CRUD and guards against deleting the last axis', () => {
    let axes = [...DEFAULT_COMPETENCY_AXES];
    axes = createCompetencyAxis(axes, {
      label: '전력반도체·데이터센터',
      description: '전력기기 해외기술영업',
      recommendedActivityQuery: '전력',
    });
    expect(axes).toHaveLength(5);
    const created = axes[4];
    expect(created.label).toBe('전력반도체·데이터센터');

    // Empty label ignored
    expect(createCompetencyAxis(axes, {label: '   '})).toHaveLength(5);

    // Update
    axes = updateCompetencyAxis(axes, created.id, {
      label: '전력기기 PM/영업',
      description: 'LS/HD현대일렉트릭',
    });
    expect(axes.find((a) => a.id === created.id)?.label).toBe('전력기기 PM/영업');

    // Delete
    axes = deleteCompetencyAxis(axes, created.id);
    expect(axes).toHaveLength(4);

    // Cannot delete below 1 axis
    let single = [axes[0]];
    single = deleteCompetencyAxis(single, single[0].id);
    expect(single).toHaveLength(1);
  });

  it('auto-suggests relevant axis and buildup stage from Korean career text', () => {
    expect(suggestAxisAndStage('KSIA 반도체 공정 수료증 취득')).toEqual({
      axisId: 'axis-fab',
      stage: 1,
    });
    expect(suggestAxisAndStage('TI 기술영업 제안서 공모전 우수상 수상')).toEqual({
      axisId: 'axis-b2b',
      stage: 3,
    });
    expect(suggestAxisAndStage('KTC EMC 규격시험 학술제 프로젝트')).toEqual({
      axisId: 'axis-quality',
      stage: 2,
    });
  });
});
