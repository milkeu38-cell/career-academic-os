import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  computeDeterministicFitScore,
  computeIsReferenceOnly,
  matchCourseFromCatalog,
  matchLabByProfessor,
  normalizeCourseName,
  normalizeProfessorName,
  normalizeSemesterCode,
  parseReviewSynthesisJson,
  parseSyllabusImportJson,
  previewAndMergeSyllabi,
} from '../core/syllabusEngine';
import {buildBatchSyllabusPrompt, buildReviewIntegrationPrompt} from '../core/syllabusPrompts';
import {COURSES_25} from '../data/curriculum_25';
import {SEJONG_LABS} from '../data/labs_29';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Syllabus Auto-Matching (COURSES_25 & SEJONG_LABS)', () => {
  it('normalizes Roman numerals without corrupting AI prefixes', () => {
    expect(normalizeCourseName('AI융합기초설계')).toBe('ai융합기초설계');
    expect(normalizeCourseName('전자회로 I')).toBe(normalizeCourseName('전자회로1'));
    expect(normalizeCourseName('전자회로 II')).toBe(normalizeCourseName('전자회로2'));
    expect(normalizeCourseName('공업수학Ⅰ')).toBe(normalizeCourseName('공업수학1'));
    expect(normalizeCourseName('공업수학Ⅱ')).toBe(normalizeCourseName('공업수학2'));
  });

  it('matches COURSES_25 by exact course code, leading-zero tolerance, alias, and Roman numeral', () => {
    expect(matchCourseFromCatalog('011312', '임의과목명', COURSES_25)?.id).toBe('ge-e3');
    expect(matchCourseFromCatalog('11312', '경영학개론', COURSES_25)?.id).toBe('ge-e3');
    expect(matchCourseFromCatalog('', '전자회로 I', COURSES_25)?.id).toBe('m-31-ec1');
    expect(matchCourseFromCatalog('', '전자회로 II', COURSES_25)?.id).toBe('m-32-ec2');
    expect(matchCourseFromCatalog('', '반도체공학', COURSES_25)?.id).toBe('m-31-semi');
    expect(matchCourseFromCatalog('', 'AI융합기초설계', COURSES_25)?.id).toBe('m-22-d1');
  });

  it('distinguishes numbered sibling courses and classifies unmatched courses as null (교양/기타)', () => {
    const ec1 = matchCourseFromCatalog('', '전자회로1', COURSES_25);
    const ec2 = matchCourseFromCatalog('', '전자회로2', COURSES_25);
    expect(ec1?.id).toBe('m-31-ec1');
    expect(ec2?.id).toBe('m-32-ec2');

    expect(matchCourseFromCatalog('999999', '현대사진의이해와감상', COURSES_25)).toBeNull();
    const res = parseSyllabusImportJson(
      JSON.stringify({
        courseCode: '999999',
        courseName: '현대사진의이해와감상',
        professorName: '박철수',
        sourceSemester: '2025-2',
      }),
      {targetSemester: '2027-1', analysisSource: 'external-pro'},
    );
    expect(res.entries[0].matchedCourseId).toBeNull();
    expect(res.entries[0].courseCategory).toBe('교양/기타');
  });

  it('matches SEJONG_LABS professors after stripping Korean and English titles', () => {
    expect(normalizeProfessorName('현경숙 교수')).toBe('현경숙');
    expect(normalizeProfessorName('Prof. 김준엽')).toBe('김준엽');
    expect(normalizeProfessorName('배진수 학과장(교수)')).toBe('배진수');

    expect(matchLabByProfessor('현경숙', SEJONG_LABS)?.id).toBe('lab-hyun');
    expect(matchLabByProfessor('Prof. 김동호', SEJONG_LABS)?.id).toBe('lab-dongkim');
    expect(matchLabByProfessor('김종열 부교수', SEJONG_LABS)?.id).toBe('lab-jrkim');
    expect(matchLabByProfessor('Alsharif', SEJONG_LABS)?.id).toBe('lab-alsharif');
    expect(matchLabByProfessor('미등록강사', SEJONG_LABS)).toBeNull();
  });
});

describe('External Gemini Pro JSON Parser & Anti-Bias Review Parser', () => {
  it('extracts JSON wrapped in prose and markdown code fences (single object & 12-item batch)', () => {
    const fencedSingle = [
      '요청하신 강의계획서 분석 결과입니다.',
      '\x60\x60\x60json',
      JSON.stringify({
        courseCode: '011312',
        courseName: '경영학',
        professorName: '김민수 교수',
        sourceSemester: '2025학년도 1학기',
        facts: {
          evaluation: {attendance: 10, midterm: 30, final: 30, assignment: 30},
          lectureLanguage: '한국어',
        },
        profileFit: {
          codingLoad: {level: '낮음', reason: '코딩 없음'},
          mathLoad: {level: '낮음', reason: '기초 사칙연산 수준'},
          communicationFit: {level: '유리', reason: '케이스 발표 비중 높음'},
        },
      }),
      '\x60\x60\x60',
      '추가 질문이 있으면 알려주세요.',
    ].join('\n');

    const single = parseSyllabusImportJson(fencedSingle, {
      targetSemester: '2027-1',
      analysisSource: 'external-pro',
    });
    expect(single.entries).toHaveLength(1);
    expect(single.entries[0].matchedCourseId).toBe('ge-e3');
    expect(single.entries[0].courseCategory).toBe('전공/기초');
    expect(single.entries[0].sourceSemester).toBe('2025-1');
    expect(single.entries[0].isReferenceOnly).toBe(true);
    expect(single.entries[0].profileFit.riskFlags).toContain('과거 학기 참고본');

    // 12-item batch array with minimal/partial fields normalized safely
    const batch = Array.from({length: 12}, (_, i) => ({
      courseName: i === 0 ? '전기회로' : `테스트과목${i}`,
      professorName: `교수${i}`,
      sourceSemester: i % 2 === 0 ? '2027-1' : '2025-2',
    }));
    const batchRes = parseSyllabusImportJson(JSON.stringify(batch), {
      targetSemester: '2027-1',
      analysisSource: 'external-pro',
    });
    expect(batchRes.entries).toHaveLength(12);
    expect(batchRes.entries[0].matchedCourseId).toBe('m-21-elec');
    expect(batchRes.entries[0].isReferenceOnly).toBe(false);
    expect(batchRes.entries[1].isReferenceOnly).toBe(true);
    expect(batchRes.entries[1].facts.lectureLanguage).toBe('미기재');
    expect(batchRes.entries[1].aiInsights.preStudyChecklist).toEqual([]);
  });

  it('throws clear errors on invalid JSON or missing required fields', () => {
    expect(() =>
      parseSyllabusImportJson('이건 JSON이 아닙니다', {
        targetSemester: '2027-1',
        analysisSource: 'external-pro',
      }),
    ).toThrow(/JSON/);

    expect(() =>
      parseSyllabusImportJson(JSON.stringify([{courseName: '전기회로'}]), {
        targetSemester: '2027-1',
        analysisSource: 'external-pro',
      }),
    ).toThrow(/professorName/);

    expect(() =>
      parseSyllabusImportJson(JSON.stringify([{professorName: '김준엽'}]), {
        targetSemester: '2027-1',
        analysisSource: 'external-pro',
      }),
    ).toThrow(/courseName/);
  });

  it('normalizes review synthesis JSON and enforces allowed confidence values', () => {
    const raw = `설명 텍스트\n\x60\x60\x60json\n${JSON.stringify({
      sampleCountEstimate: '표본 적음(2건)',
      recencySummary: '2021년 과거 후기 포함',
      confidence: '알수없음',
      consensusPoints: ['설명 체계적'],
      minorityOrOutdatedClaims: ['[2021-1] 단발성 불만'],
      integratedAdvice: '추가 표본 확인 권장',
    })}\n\x60\x60\x60`;
    const syn = parseReviewSynthesisJson(raw);
    expect(syn.confidence).toBe('낮음(표본적음·과거편중)');
    expect(syn.consensusPoints).toEqual(['설명 체계적']);
    expect(syn.minorityOrOutdatedClaims).toEqual(['[2021-1] 단발성 불만']);
  });

  it('includes anti-bias instructions and 3-axis context in prompt builders', () => {
    const batchPrompt = buildBatchSyllabusPrompt({
      profileBlock: '프로필 테스트',
      targetSemester: '2027-1',
    });
    expect(batchPrompt).toContain('2027-1');
    expect(batchPrompt).toContain('과거 학기 참고본');
    expect(batchPrompt).toContain('sourceSemester');

    const [entry] = parseSyllabusImportJson(
      JSON.stringify({
        courseName: '전기회로',
        professorName: '김준엽',
        sourceSemester: '2025-1',
      }),
      {targetSemester: '2027-1', analysisSource: 'external-pro'},
    ).entries;
    const revPrompt = buildReviewIntegrationPrompt({
      entry,
      rawReviewsText: '[2025-1] 실습 깔끔\n[2019-1] 옛날 후기',
      profileBlock: '프로필 테스트',
    });
    expect(revPrompt).toContain('minorityOrOutdatedClaims');
    expect(revPrompt).toContain('낮음(표본적음·과거편중)');
    expect(revPrompt).toContain('3년 이상');
  });
});

describe('Past Semester Detection, Deterministic Fit Score & Lossless Merge', () => {
  it('detects past/reference semesters accurately', () => {
    expect(normalizeSemesterCode('2025학년도 2학기')).toBe('2025-2');
    expect(normalizeSemesterCode('2027-1학기')).toBe('2027-1');
    expect(computeIsReferenceOnly('2025-1', '2027-1')).toBe(true);
    expect(computeIsReferenceOnly('미기재', '2027-1')).toBe(true);
    expect(computeIsReferenceOnly('2027-1', '2027-1')).toBe(false);
  });

  it('computes deterministic 3-axis fit scores with consistent ordering and clamping', () => {
    const best = computeDeterministicFitScore({
      codingLoad: '낮음',
      mathLoad: '낮음',
      communicationFit: '유리',
      lectureLanguage: '한국어',
    });
    const mid = computeDeterministicFitScore({
      codingLoad: '보통',
      mathLoad: '보통',
      communicationFit: '보통',
      lectureLanguage: '한국어',
    });
    const hardEng = computeDeterministicFitScore({
      codingLoad: '높음',
      mathLoad: '높음',
      communicationFit: '해당없음',
      lectureLanguage: '영어',
    });
    expect(best).toBe(100);
    expect(best).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(hardEng);
    expect(hardEng).toBeGreaterThanOrEqual(0);

    const engPenalty =
      computeDeterministicFitScore({
        codingLoad: '낮음',
        mathLoad: '보통',
        communicationFit: '보통',
        lectureLanguage: '한국어',
      }) -
      computeDeterministicFitScore({
        codingLoad: '낮음',
        mathLoad: '보통',
        communicationFit: '보통',
        lectureLanguage: '영어',
      });
    expect(engPenalty).toBe(6);
  });

  it('preserves reviewLayer, checklist done states, custom checklist items, priority, and memo on re-upload merge', () => {
    const oldRes = parseSyllabusImportJson(
      JSON.stringify({
        courseName: '전기회로',
        professorName: '김준엽 교수',
        sourceSemester: '2025-1',
        facts: {scheduleText: '월/수 10:30'},
        aiInsights: {
          preStudyChecklist: [
            {id: 'chk-1', text: 'RC 회로 기본 개념 복습', done: true},
            {id: 'usr-custom', text: '선배 기출 족보 요청하기', done: false},
          ],
        },
        reviewLayer: {
          rawReviewsText: '[2025-1] 판서 깔끔하고 질문 잘 받아주심',
          lastAnalyzedAt: '2026-01-10T00:00:00.000Z',
          synthesis: {
            sampleCountEstimate: '약 5건',
            recencySummary: '2025 최근 중심',
            confidence: '보통',
            consensusPoints: ['판서 깔끔'],
            recentChangesNote: '',
            minorityOrOutdatedClaims: [],
            integratedAdvice: '직관 위주 정리 추천',
          },
        },
        userMeta: {
          priority: '1순위',
          personalMemo: '2027-1 수강신청 최우선 픽',
        },
      }),
      {targetSemester: '2027-1', analysisSource: 'external-pro'},
    );

    const updatedRes = parseSyllabusImportJson(
      JSON.stringify({
        courseName: '전기회로',
        professorName: '김준엽',
        sourceSemester: '2027-1',
        facts: {scheduleText: '화/목 13:30 (신규 확정)'},
        aiInsights: {
          preStudyChecklist: [
            {text: 'RC 회로 기본 개념 복습', done: false},
            {text: '테브난 등가회로 예제 5개 풀기', done: false},
          ],
        },
      }),
      {targetSemester: '2027-1', analysisSource: 'gemini-api'},
    );

    const mergedResult = previewAndMergeSyllabi(oldRes.entries, updatedRes.entries);
    expect(mergedResult.addedCount).toBe(0);
    expect(mergedResult.updatedCount).toBe(1);
    const mergedEntry = mergedResult.merged[0];

    expect(mergedEntry.id).toBe(oldRes.entries[0].id);
    expect(mergedEntry.sourceSemester).toBe('2027-1');
    expect(mergedEntry.isReferenceOnly).toBe(false);
    expect(mergedEntry.facts.scheduleText).toBe('화/목 13:30 (신규 확정)');
    expect(mergedEntry.reviewLayer.rawReviewsText).toContain('판서 깔끔');
    expect(mergedEntry.reviewLayer.synthesis?.confidence).toBe('보통');
    expect(mergedEntry.userMeta.priority).toBe('1순위');
    expect(mergedEntry.userMeta.personalMemo).toBe('2027-1 수강신청 최우선 픽');

    const rcItem = mergedEntry.aiInsights.preStudyChecklist.find((c) =>
      c.text.includes('RC 회로'),
    );
    expect(rcItem?.done).toBe(true);
    const customItem = mergedEntry.aiInsights.preStudyChecklist.find((c) =>
      c.id === 'usr-custom',
    );
    expect(customItem?.text).toBe('선배 기출 족보 요청하기');
  });
});

describe('Storage Migrator Integration for sejong_syllabus_analyses_v1', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    vi.resetModules();
    mockStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', mockStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('tracks syllabusAnalyses in backup diff, supports v9.0 restore & v8.0 legacy restore, and protects API key', async () => {
    const storage = await import('../core/storage');
    mockStorage.setItem(storage.API_KEY_STORAGE, 'user-secret-key');
    mockStorage.setItem(
      storage.KEYS.syllabusAnalyses,
      JSON.stringify([{id: 's1', courseName: '전기회로', professorName: '김준엽'}]),
    );
    expect(storage.hasAnyUserData()).toBe(true);

    // v8.0 legacy backup (without syllabusAnalyses key) restores without error
    const legacyDiff = storage.computeBackupDiff({
      [storage.KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'A0'}),
    });
    const sylRow = legacyDiff.rows.find((r) => r.label.includes('강의계획서'));
    expect(sylRow).toMatchObject({current: 1, incoming: 0, delta: -1, criticalDrop: true});

    const legacyOk = storage.applyBackupRestore({
      app: 'SejongCareerOS',
      version: '8.0',
      data: {
        [storage.KEYS.courseGrades]: JSON.stringify({'m-21-elec': 'A0'}),
        [storage.API_KEY_STORAGE]: 'attacker-key',
      },
    });
    expect(legacyOk).toBe(true);
    expect(mockStorage.getItem(storage.API_KEY_STORAGE)).toBe('user-secret-key');

    // v9.0 backup including syllabusAnalyses restores cleanly
    const v9Ok = storage.applyBackupRestore({
      app: 'SejongCareerOS',
      version: '9.0',
      data: {
        [storage.KEYS.syllabusAnalyses]: JSON.stringify([
          {id: 's1', courseName: '전기회로', professorName: '김준엽'},
          {id: 's2', courseName: '경영학', professorName: '홍길동'},
        ]),
        [storage.API_KEY_STORAGE]: 'attacker-key-2',
      },
    });
    expect(v9Ok).toBe(true);
    expect(
      storage.readJson<Array<{id: string}>>(storage.KEYS.syllabusAnalyses, []),
    ).toHaveLength(2);
    expect(mockStorage.getItem(storage.API_KEY_STORAGE)).toBe('user-secret-key');
  });
});
