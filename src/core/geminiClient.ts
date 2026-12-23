// Gemini REST API 클라이언트 (x-goog-api-key HTTP 헤더 전용, URL 쿼리 금지)
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash';
export const EXCLUDED_MODEL_REGEX = /(embedding|aqa|tts|audio|image|neon|gemini-2\.5-flash$)/i;

export type GeminiContentPart =
  | {text: string}
  | {inlineData: {mimeType: string; data: string}};

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiContentPart[];
}

export async function callGeminiApi(params: {
  apiKey: string;
  model: string;
  contents: GeminiContent[];
  jsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}): Promise<{text: string; model: string}> {
  const {
    apiKey,
    model = DEFAULT_GEMINI_MODEL,
    contents,
    jsonMode = false,
    temperature = 0.4,
    maxOutputTokens = 6000,
    signal,
  } = params;

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('무료 Gemini API 키를 먼저 입력·저장해 주세요.');
  }

  const generationConfig: Record<string, unknown> = {temperature, maxOutputTokens};
  if (jsonMode) generationConfig.responseMimeType = 'application/json';

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': trimmedKey,
    },
    body: JSON.stringify({contents, generationConfig}),
    signal,
  });

  const data = (await response.json()) as {
    error?: {message?: string};
    candidates?: Array<{content?: {parts?: Array<{text?: string}>}}>;
  };

  if (!response.ok) {
    const errMsg = data?.error?.message || `HTTP ${response.status}`;
    let hint = '잠시 후 다시 시도해 주세요.';
    if (response.status === 400) hint = 'API 키 형식 또는 요청 형식을 확인해 주세요.';
    else if (response.status === 403)
      hint = 'API 키 권한/제한(HTTP 리퍼러·Generative Language API 활성화·키 제한 설정)을 확인해 주세요.';
    else if (response.status === 429)
      hint = `무료 한도 초과 또는 유료 전용 모델입니다. ${DEFAULT_GEMINI_MODEL} / ${FALLBACK_GEMINI_MODEL} 모델을 선택하세요.`;
    else if (response.status === 404) hint = '지원 종료된 모델입니다. [모델탐지]를 눌러 갱신하세요.';
    throw new Error(`${hint}\n(상세: ${errMsg})`);
  }

  const text =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!text) throw new Error('AI 응답이 비어 있습니다.');
  return {text, model};
}

export async function fetchAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) throw new Error('먼저 API 키를 입력해 주세요.');

  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
    headers: {'x-goog-api-key': trimmedKey},
  });
  const data = (await res.json()) as {
    error?: {message?: string};
    models?: Array<{name: string; supportedGenerationMethods?: string[]}>;
  };
  if (!res.ok) throw new Error(data?.error?.message || '목록 조회 실패');

  const models = (data.models || [])
    .filter(
      (m) =>
        (m.supportedGenerationMethods || []).includes('generateContent') &&
        m.name.includes('gemini') &&
        !EXCLUDED_MODEL_REGEX.test(m.name),
    )
    .map((m) => m.name.replace(/^models\//, ''));

  if (!models.length) {
    throw new Error('사용 가능한 무료 호환 모델을 찾지 못했습니다.');
  }
  models.sort((a, b) => b.localeCompare(a));
  return models;
}

export function safeParseAiJson<T = Record<string, unknown>>(rawText = ''): T | null {
  const cleaned = String(rawText)
    .replace(/^\x60{3}json\s*/i, '')
    .replace(/^\x60{3}\s*/i, '')
    .replace(/\x60{3}$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export const SAMPLE_JDS: Record<string, string> = {
  samsung: `[삼성전자 DS부문] 공정기술(Process Engineering) 신입사원 모집\n■ 수행업무\n- 반도체 양산 팹(Fab) 내 단위 공정(Photo, Etch, Thin Film, CMP) 수율 개선 및 불량 분석\n- 공정 조건 최적화, 산포 관리 및 양산 라인 트러블슈팅\n■ 지원자격\n- 전자/반도체/신소재/화공/물리 등 학사 이상, 영어회화(OPIc/토스)\n■ 우대사항\n- 반도체 공정 실습/학부연구생, 통계적 데이터 분석(JMP, Spotfire, Excel)`,
  asml: `[ASML Korea] Customer Support (CS) Engineer 신입 모집\n■ Role\n- 고객사 Fab 현장에 EUV/DUV 노광장비 설치, 셋업 및 유지보수\n- 하드웨어/시스템 트러블슈팅 및 근본 원인 분석(RCA), 네덜란드 본사 협업\n■ Qualifications\n- 전자/기계/물리 등 이공계 학사 이상, 비즈니스 영어 소통 (코딩 필수 아님)`,
  mobis: `[현대모비스] 전장부품 하드웨어 신뢰성 평가 및 품질 검증 엔지니어\n■ 주요업무\n- 차량용 전장 제어기 실물 환경·신뢰성 시험 및 검증\n- 오실로스코프, 계측기 활용 회로/EMC 노이즈 측정 및 고장 분석(FA)\n■ 자격/우대\n- 전자/전기/제어 학사 이상, 계측기 활용 및 HW 캡스톤 경험자 우대`,
  ti_tse: `[Texas Instruments(TI) Korea] Technical Sales Engineer (TSE / FAE) 신입 모집\n■ 주요업무\n- 국내 완성차·가전·산업 고객사 R&D/구매팀 대상 아날로그·전력관리(PMIC) 반도체 솔루션 제안\n- 기술 스펙 비교, 견적 협상, 고객사 Design-In 확대 및 본사 기술팀 협업\n■ 지원자격/우대\n- 전기/전자공학 학사 이상, 뛰어난 커뮤니케이션·설득력, 비즈니스 영어(OPIc IH~AL)`,
  cqe_scm: `[반도체·전장 대기업] 고객품질(CQE) · 기술구매(SCM) 신입 모집\n■ 주요업무\n- (CQE) 글로벌 고객사 품질 감사(Audit) 대응, 불량 이슈 8D 리포트 작성 및 사내 공정/개발팀 조율\n- (기술구매) 반도체 소부장·전장 부품 원가 분석, 공급사 발굴·단가 협상 및 공급망 관리\n■ 자격/우대\n- 전자공학 학사 이상, 논리적 문서화·협업 역량, 영어 회화(OPIc IH+), ADsP/품질경영기사 우대`,
};
