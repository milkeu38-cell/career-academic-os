import {describe, expect, it} from 'vitest';
import {
  DEFAULT_JOBDA_MONTHLY_TARGET,
  createDefaultRoutineTracker,
  normalizeRoutineTracker,
} from '../core/storage';
import {
  buildCatchInterviewSearchUrl,
  getActiveSeasonChecks,
  inferEligibilityTag,
  inferNoticeNote,
} from '../utils/careerHubHelpers';
import {
  extractLenientJson,
  parseClippedActivityJson,
  parseResearchMemoJson,
  parseStarProJson,
} from '../utils/dualAiParser';

describe('Dual AI Lenient JSON Parser, Activity Clipper & JOBDA Monthly Reset', () => {
  it('extracts JSON wrapped in markdown fences, prose, comments, and trailing commas', () => {
    const fenced = [
      '여기는 Gemini Pro 분석 결과입니다:',
      '\x60\x60\x60json',
      '{',
      '  // 공고 제목',
      '  "title": "세종 유드림 현장실습 경진대회",',
      '  "source": "세종 유드림",',
      '  "tags": ["유드림", "경진대회",],',
      '}',
      '\x60\x60\x60',
      '추가 문의가 있으면 알려주세요.',
    ].join('\n');

    const res = extractLenientJson<{title: string; source: string; tags: string[]}>(fenced);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.title).toBe('세종 유드림 현장실습 경진대회');
      expect(res.data.tags).toEqual(['유드림', '경진대회']);
    }

    const empty = extractLenientJson('   ');
    expect(empty.ok).toBe(false);

    const invalid = extractLenientJson('not json at all');
    expect(invalid.ok).toBe(false);
  });

  it('parses clipped activities, enforces safeUrl, and defends against missing fields', () => {
    const raw = JSON.stringify({
      items: [
        {
          title: 'ASML 대학생 오픈캠퍼스',
          source: '링커리어',
          deadline: '마감 2027-03-10',
          url: 'https://linkareer.com/activity/12345',
          benefitTag: '무료 · 현직자 Q&A',
          noticeNote: '선착순 100명 마감',
          summary: '장비 CS 직무 체험',
        },
        {
          title: '위험한 링크 테스트',
          url: 'javascript:alert(1)',
          source: '에브리타임',
        },
        {
          // missing title -> skipped with warning
          source: '제목 누락 항목',
        },
      ],
    });

    const parsed = parseClippedActivityJson(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.result.items).toHaveLength(2);
      expect(parsed.result.items[0].isUserClipped).toBe(true);
      expect(parsed.result.items[0].url).toBe('https://linkareer.com/activity/12345');
      expect(parsed.result.items[0].clippedFrom).toBe('linkareer');
      expect(parsed.result.items[0].benefitTag).toBe('무료 · 현직자 Q&A');

      // javascript: URL must be neutralized to empty string
      expect(parsed.result.items[1].url).toBe('');
      expect(parsed.result.items[1].clippedFrom).toBe('everytime');
      expect(parsed.result.warnings.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('parses Gemini Pro STAR JSON and Company/Lab Research Memo JSON', () => {
    const starRaw = [
      '분석 완료:',
      '\x60\x60\x60json',
      '{"company":"TI Korea TSE","headline":"회로 노이즈 4.2% 개선","star":{"situation":"실험","task":"리플 감소","action":"오실로스코프 계측","result":"오차 4.2% 확보"},"essay":"본문 내용입니다.","followupQuestions":[{"question":"재현성은?","intent":"검증","defense_tip":"3회 반복 측정"}],"competencyAxis":"axis-b2b","buildupStage":3,}',
      '\x60\x60\x60',
    ].join('\n');

    const starRes = parseStarProJson(starRaw);
    expect(starRes.ok).toBe(true);
    if (starRes.ok) {
      expect(starRes.drafts).toHaveLength(1);
      expect(starRes.drafts[0].techTree).toEqual({competencyAxis: 'axis-b2b', buildupStage: 3});
      expect(starRes.drafts[0].followupQuestions).toHaveLength(1);
    }

    const memoRaw =
      '{"summary":"서울 삼성역 근무 · 문과형 소통 강점 최적","keyInsights":["아날로그 반도체 1위","TSE 신입 채용"],"interviewTips":["데이터시트 비교 경험 어필"],"actionItems":["전자회로1 이수"]}';
    const memoRes = parseResearchMemoJson(memoRaw, {
      targetId: 'vc-ti',
      targetType: 'company',
      targetName: 'Texas Instruments Korea',
    });
    expect(memoRes.ok).toBe(true);
    if (memoRes.ok) {
      expect(memoRes.memo.targetId).toBe('vc-ti');
      expect(memoRes.memo.keyInsights).toHaveLength(2);
      expect(memoRes.memo.actionItems).toEqual(['전자회로1 이수']);
    }
  });

  it('defaults JOBDA monthly target to 5 and auto-resets count on new month while archiving history', () => {
    const initial = createDefaultRoutineTracker(new Date('2027-01-15T10:00:00+09:00'));
    expect(DEFAULT_JOBDA_MONTHLY_TARGET).toBe(5);
    expect(initial.jobdaMonthlyCount.monthKey).toBe('2027-01');
    expect(initial.jobdaMonthlyCount.target).toBe(5);
    expect(initial.jobdaMonthlyCount.count).toBe(0);

    // Same month keeps count
    const sameMonth = normalizeRoutineTracker(
      {
        jobdaMonthlyCount: {monthKey: '2027-01', count: 4, target: 5, history: []},
        dismissedSeasonAlerts: {},
      },
      new Date('2027-01-28T10:00:00+09:00'),
    );
    expect(sameMonth.jobdaMonthlyCount.count).toBe(4);
    expect(sameMonth.jobdaMonthlyCount.history).toHaveLength(0);

    // Next month auto-resets count to 0 and archives Jan record
    const nextMonth = normalizeRoutineTracker(
      sameMonth,
      new Date('2027-02-01T00:05:00+09:00'),
    );
    expect(nextMonth.jobdaMonthlyCount.monthKey).toBe('2027-02');
    expect(nextMonth.jobdaMonthlyCount.count).toBe(0);
    expect(nextMonth.jobdaMonthlyCount.history).toHaveLength(1);
    expect(nextMonth.jobdaMonthlyCount.history[0]).toMatchObject({
      monthKey: '2027-01',
      count: 4,
      target: 5,
    });
  });

  it('infers eligibility tags, known notice notes (IDEC/KTL), active season checks, and safe Catch URLs', () => {
    expect(
      inferEligibilityTag({
        id: '1',
        category: '장비/현장',
        title: '[잡알리오] 한국전력공사 체험형 청년인턴',
        source: '알리오',
        deadline: '2027-03-01',
        summary: '공기업 인턴',
      }),
    ).toBe('public_intern');

    expect(
      inferNoticeNote({
        id: '2',
        category: '반도체/공정',
        title: 'IDEC 단기 실무 강좌',
        source: 'IDEC',
        deadline: '매월',
        summary: '반도체 소자 교육',
      }),
    ).toContain('8개월');

    const janSeasons = getActiveSeasonChecks(new Date('2027-01-03T12:00:00+09:00'));
    expect(janSeasons.find((s) => s.id === 'season-semicon-2027')?.isActiveNow).toBe(true);
    expect(janSeasons.find((s) => s.id.startsWith('season-udream'))?.isActiveNow).toBe(true);
    expect(janSeasons.find((s) => s.id.startsWith('season-kanc'))?.isActiveNow).toBe(true);

    const maySeasons = getActiveSeasonChecks(new Date('2027-05-15T12:00:00+09:00'));
    expect(maySeasons.find((s) => s.id.startsWith('season-ust'))?.isActiveNow).toBe(true);

    const catchUrl = buildCatchInterviewSearchUrl('ASML Korea (네덜란드)');
    expect(catchUrl).toBe('https://www.catch.co.kr/Comp/CompMajor?SearchWord=ASML');
  });
});
