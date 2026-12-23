import type {SyllabusAnalysisEntry} from '../types/domain';
import {formatEvaluationSummary} from './syllabusEngine';

const SCHEMA_SAMPLE = `{
  "courseCode": "009912",
  "courseName": "전기회로",
  "professorName": "홍길동",
  "section": "001",
  "sourceSemester": "2025-1",
  "sourceFileName": "원본파일명.pdf",
  "facts": {
    "credits": 3,
    "scheduleText": "월/수 10:30-12:00 (충무관 301호)",
    "evaluation": {
      "attendance": 10,
      "midterm": 35,
      "final": 35,
      "assignment": 15,
      "project": 0,
      "quiz": 5,
      "other": 0,
      "rawNote": "상대평가 기준 등 특이사항"
    },
    "textbooks": ["주교재명 저자 판수"],
    "lectureLanguage": "한국어",
    "toolsAndLanguages": ["PSpice", "LTspice"],
    "weeklyRoadmap": [
      { "weekRange": "1-2주차", "topics": "핵심 주제 요약" },
      { "weekRange": "3-4주차", "topics": "핵심 주제 요약" },
      { "weekRange": "5-7주차", "topics": "핵심 주제 요약" },
      { "weekRange": "8주차", "topics": "중간고사" },
      { "weekRange": "9-14주차", "topics": "핵심 주제 요약" },
      { "weekRange": "15주차", "topics": "기말고사" }
    ],
    "assessmentStyle": "과제·퀴즈·팀플·시험 운영 방식 팩트를 1~2문장으로 요약"
  },
  "profileFit": {
    "codingLoad": { "level": "낮음", "reason": "코딩/SW 실습 비중 근거" },
    "mathLoad": { "level": "보통", "reason": "미적분/복소수/선형대수/증명 비중 근거" },
    "communicationFit": { "level": "유리", "reason": "발표·보고서·조율·기획 강점 활용 가능 근거" },
    "fitScore": 82,
    "riskFlags": ["과거 학기 참고본"],
    "positiveTags": ["코딩 부담 낮음", "실무 개념 중심"]
  },
  "aiInsights": {
    "expectedStyle": "교수님 예상 강의·출제·운영 스타일 (PDF 추론임을 전제로 구체 작성)",
    "strategySummary": "이 분반 선택 시 핵심 대응 전략 2~3문장",
    "focusStudyAreas": [
      {
        "topic": "구체적 단원/개념명",
        "priority": "필수",
        "reason": "평가 비중 또는 후속 과목 연계 이유",
        "prepTip": "수식 암기 대신 직관·도식·예제로 대비하는 팁"
      }
    ],
    "preStudyChecklist": [
      { "text": "개강 전 완료 가능한 구체적 선행학습 액션", "weekRef": "1-3주차", "done": false }
    ],
    "studyMethodTips": ["수식·코딩 부담을 최소화하고 개념·문서화 강점을 살리는 공부법"]
  }
}`;

export function buildBatchSyllabusPrompt(params: {
  profileBlock: string;
  targetSemester: string;
  fileCountHint?: number;
}): string {
  const {profileBlock, targetSemester, fileCountHint} = params;
  const countText = fileCountHint ? `첨부한 ${fileCountHint}개의` : '첨부한 1~N개의';
  return `너는 세종대학교 AI융합전자공학과 수강·학업 전략 수석 분석가야.
${countText} 세종대 포털 강의계획서 PDF(보통 각 4페이지 내외)를 정확히 읽고, 아래 사용자 프로필의 불변 3축 기준으로 **반드시 JSON 배열([...])만** 출력해라.

[절대 준수 규칙]
1. 마크다운 설명문, 인사말, 주석 없이 **순수 JSON 배열([...])**만 출력할 것.
2. 첨부된 모든 PDF를 빠짐없이 분석해 PDF 1개당 배열 요소 1개로 반환할 것 (동일 과목 다른 교수님 분반도 반드시 별도 요소로 분리).
3. **팩트와 추론 엄격 분리**:
   - \`facts\`에는 PDF 문서에 **실제 적힌 사실만** 기재하고, 추측/일반론을 절대 섞지 말 것. 미기재 항목은 \`"미기재"\`, \`null\`, 또는 빈 배열 \`[]\`로 남길 것.
   - \`lectureLanguage\`는 반드시 \`"한국어" | "영어" | "혼용" | "미기재"\` 중 하나.
   - \`evaluation\`의 숫자는 백분율(%) 정수만 입력(합계 100 근처).
   - \`toolsAndLanguages\`에는 PDF에 명시된 툴/언어(예: MATLAB, PSpice, C, Verilog, Python 등)만 기재.
   - \`weeklyRoadmap\`은 1~15주 핵심 흐름을 1~4주차 초반 개념이 포함되도록 구간별로 요약.
4. **과거 학기 참고본 처리 (매우 중요)**:
   - \`sourceSemester\`에는 목표 학기(${targetSemester})가 아니라 **PDF 원본에 적힌 실제 연도-학기**를 \`"2025-1"\`, \`"2026-2"\` 형식으로 정확히 추출할 것 (불명확하면 \`"미기재"\`).
   - \`sourceSemester\`가 \`"${targetSemester}"\`와 다르면 \`riskFlags\`에 \`"과거 학기 참고본"\`을 포함할 것.
5. **사용자 3축 성향 맞춤 판정** (아래 프로필 반영):
   - \`codingLoad.level\`: \`"낮음" | "보통" | "높음"\` (순수 SW/C/알고리즘 코딩 부담)
   - \`mathLoad.level\`: \`"낮음" | "보통" | "높음"\` (고등수학·복잡한 수식 유도/증명 부담)
   - \`communicationFit.level\`: \`"유리" | "보통" | "해당없음"\` (문과형 소통·조율·문서·발표 강점 활용도)
   - \`preStudyChecklist\`는 방학/개강 전 실제로 실행할 수 있는 구체 항목 5~8개로 작성(\`weekRef\` 포함).
   - \`focusStudyAreas\`는 3~5개 구체 단원/개념으로 작성(\`priority\`: \`"필수" | "권장"\`).
   - 없는 정보를 꾸며내거나 과장하지 말 것.

[목표 수강 학기]
${targetSemester}

[사용자 불변 3축 & 현재 컨텍스트]
- 핵심 3축: 순수 SW/C 코딩 최소화 × 고등수학·복잡한 수식 최소화 × 문과형 소통·조율·문서·기획 강점
- 진로 방향: B2B 기술영업(TSE)·FAE·고객품질(CQE)·기술구매(SCM)·상품/기술기획·규격인증·장비/공정/신뢰성
${profileBlock}

[출력 JSON 배열 스키마 예시 — 반드시 이 키 이름을 사용]
[
${SCHEMA_SAMPLE}
]`;
}

export function buildSinglePdfApiPrompt(params: {
  profileBlock: string;
  targetSemester: string;
  fileName: string;
}): string {
  const {profileBlock, targetSemester, fileName} = params;
  return `너는 세종대학교 AI융합전자공학과 수강·학업 전략 수석 분석가야.
첨부된 강의계획서 PDF("${fileName}")를 읽고, **순수 JSON 객체({...}) 1개만** 출력해라 (마크다운·설명문 금지).

[핵심 규칙]
1. \`facts\`에는 PDF에 실제 명시된 정보만 기재(추론 혼입 금지). 미기재는 \`"미기재"\`, \`null\`, \`[]\`.
2. \`sourceSemester\`는 PDF에 적힌 실제 학기(\`"2025-1"\` 등)로 정확히 추출. 목표 학기(\`${targetSemester}\`)와 다르면 \`riskFlags\`에 \`"과거 학기 참고본"\` 추가.
3. \`lectureLanguage\`: \`"한국어" | "영어" | "혼용" | "미기재"\`.
4. \`codingLoad.level\` / \`mathLoad.level\`: \`"낮음" | "보통" | "높음"\`.
5. \`communicationFit.level\`: \`"유리" | "보통" | "해당없음"\`.
6. \`focusStudyAreas\` 3~5개, \`preStudyChecklist\` 5~8개(\`weekRef\` 포함), \`studyMethodTips\` 3~5개 구체 작성.
7. \`sourceFileName\`은 \`"${fileName}"\`으로 기재.

[목표 수강 학기]: ${targetSemester}
[사용자 불변 3축]: 순수 SW/C 코딩 최소화 × 고등수학/수식 최소화 × 문과형 소통·조율·문서·기획 강점
${profileBlock}

[출력 JSON 객체 스키마]
${SCHEMA_SAMPLE}`;
}

export function buildReviewIntegrationPrompt(params: {
  entry: SyllabusAnalysisEntry;
  rawReviewsText: string;
  profileBlock: string;
}): string {
  const {entry, rawReviewsText, profileBlock} = params;
  const evalSummary = formatEvaluationSummary(entry.facts.evaluation);
  const tools = entry.facts.toolsAndLanguages.length
    ? entry.facts.toolsAndLanguages.join(', ')
    : '미기재';
  const roadmapSnippet = entry.facts.weeklyRoadmap.length
    ? entry.facts.weeklyRoadmap
        .slice(0, 6)
        .map((w) => `  - ${w.weekRange}: ${w.topics}`)
        .join('\n')
    : '  - 미기재';

  return `너는 대학 강의계획서 팩트와 에브리타임/선배 강의평을 **편향 없이 교차 검증**하는 분석가야.
아래 [PDF 공식 팩트]와 [학생 강의평 원문]을 교차 분석해 **순수 JSON 객체({...})만** 출력해라 (마크다운·설명문 금지).

[반편향(Anti-Bias) 필수 지침 — 절대 위반 금지]
1. **최신성 가중치**: 최근 1~2년 이내 후기에 높은 가중치를 부여하라.
2. **과거 의견 격리**: 3년 이상 먼 과거 후기 또는 과거 개편 전 의견은 현재와 다를 수 있으므로 일반화하지 말고 반드시 \`minorityOrOutdatedClaims\`로 격리하라.
3. **소수·극단 주장 격리**: 단발성, 감정적, 소수(1건 수준)의 극단적 칭찬/비난은 절대 일반화하지 말고 \`minorityOrOutdatedClaims\`로 분리하라.
4. **교차 확인된 합의만 기재**: 여러 후기에서 반복적으로 교차 확인되는 패턴만 \`consensusPoints\`에 기재하라.
5. **신뢰도 엄격 판정**: 전체 표본이 3건 미만이거나, 작성 시기가 대부분 불명확하거나, 과거 편중이면 \`confidence\`를 반드시 \`"낮음(표본적음·과거편중)"\`으로 명시하라.
   - 허용 값: \`"높음" | "보통" | "낮음(표본적음·과거편중)"\`
6. **PDF 팩트 대조**: PDF에 명시된 평가비율/툴/방식과 실제 후기 체감이 일치하는지 또는 달라진 점이 있는지 \`integratedAdvice\` 및 \`recentChangesNote\`에 정리하라.

[대상 과목 · 교수님 PDF 공식 팩트]
- 과목명: ${entry.courseName} (${entry.courseCode || '학수번호 미기재'})
- 교수님: ${entry.professorName} / 분반: ${entry.section}
- PDF 기준 학기: ${entry.sourceSemester} (목표 수강 학기: ${entry.targetSemester}${entry.isReferenceOnly ? ' — 참고본' : ''})
- 학점/강의언어: ${entry.facts.credits ?? '미기재'}학점 / ${entry.facts.lectureLanguage}
- 평가비율(PDF): ${evalSummary}
- 툴/언어(PDF): ${tools}
- 운영 방식(PDF): ${entry.facts.assessmentStyle || '미기재'}
- 주교재: ${entry.facts.textbooks.join(', ') || '미기재'}
- 진도 요약:
${roadmapSnippet}

[사용자 성향 컨텍스트]
- 3축: 순수 SW/C 코딩 최소화 × 고등수학/수식 최소화 × 문과형 소통·조율·문서·기획 강점
${profileBlock}

[에브리타임 · 선배 강의평 원문]
${rawReviewsText.trim()}

[출력 JSON 객체 스키마]
{
  "sampleCountEstimate": "약 6건 (또는 표본 적음(2건))",
  "recencySummary": "2025~2026 최근 후기 중심 (또는 시기 미상)",
  "confidence": "높음 | 보통 | 낮음(표본적음·과거편중)",
  "consensusPoints": ["복수 후기에서 반복 교차 확인된 합의 특징"],
  "recentChangesNote": "최근 학기 변화 추세 (없으면 빈 문자열)",
  "minorityOrOutdatedClaims": ["소수·극단 의견 또는 3년+ 먼 과거 의견 (일반화 금지 격리)"],
  "integratedAdvice": "PDF 팩트 + 신뢰도 높은 후기 + 사용자 3축 성향 종합 대응 조언 2~4문장"
}`;
}
