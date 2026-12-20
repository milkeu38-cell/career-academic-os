// ==========================================================
// 세종대 AI융합전자공학과 25학번 학사·ABEEK 규정 및 교과목 DB (98과목 · v8.0)
//  - 공식 출처: 2025 교과과정조회(86건) / 졸업사정조회 / 2025·2026 이수체계도 / 공학교육센터 2026-2
//  - v8.0 확장: 전 과목 mathLoad(수학·수식 체감 부담) + 핵심 31과목 COURSE_CAREER_BRIDGE
//  - 개인 성적·인증 현황은 코드에 저장하지 않고 localStorage에서만 관리
// ==========================================================

// ① 학교 학사 졸업기준 (2025학년도 AI융합전자공학과 단일전공)
const GRAD_RULES_ACADEMIC_25 = {
  total: 130,
  commonReq: 13,    // 공통필수 8과목
  balance: 9,       // 균형교양 3영역(자연과과학 제외) 각 3학점
  basicLib: 9,      // 학문기초교양 3과목
  libTotal: 31,     // 교양필수 합계 (13 + 9 + 9)
  majorBasic: 15,   // 전공기초 5과목
  majorReq: 33,     // 전공필수 11과목 (16과목 풀 중 33학점, 초과분 전선 자동 이월)
  majorElec: 39,    // 전공선택
  majorSum: 72,     // 주전공 계 (33 + 39)
  majorTotal: 87,   // 전공영역 계 (15 + 33 + 39)
  certMinCount: 2   // 졸업인증제: 영어 / 고전독서 / SW코딩 중 2개 이상
};

// ② 공학인증 ABEEK 기준 (2025학년도 전자정보통신/AI융합전자 필수)
const GRAD_RULES_ABEEK_25 = {
  ge: 14,              // 전문교양 (인필 8 + 지정 6택2 6)
  geSelMinCount: 2,    // 지정 6과목 중 최소 2과목 필수
  msc: 27,             // MSC 9과목 전원 필수 (학문기초9 + 전공기초15 + 기초전자물리3)
  major: 45,           // 공학주제(전공) 최소 45학점
  genArea: 24,         // 일반영역 15과목 중 24학점 이상
  design: 9,           // 설계 최소 9학점 (기초3 + 요소2×2+ + 캡스톤3)
  elementMinCount: 2,  // 요소설계 2과목 이상 (캡스톤 선수)
  labCount: 1          // 지정 실험 5과목 중 1과목 이상
};

// ③ 세종대 학사내규 제10조 재수강 공식 규정
const RETAKE_RULES_SEJONG = {
  maxEligiblePoint: 2.5,                        // C+(2.5) 이하 과목만 재수강 신청 가능 (P 제외)
  maxNewGradePoint: 4.0,                        // 재수강 취득 성적 상한 A0(4.0) — A+ 불가
  maxPerSemester: 3,                            // 학기당 최대 3과목 (F학점·초과학기 예외)
  eligibleGrades: ["C+", "C0", "D+", "D0", "F"] // 재수강 가능 성적 목록
};

// 하위 호환용 상수 별칭
const GRAD_RULES_25 = {
  total: GRAD_RULES_ACADEMIC_25.total,
  ge: GRAD_RULES_ABEEK_25.ge,
  msc: GRAD_RULES_ABEEK_25.msc,
  majorAbeek: GRAD_RULES_ABEEK_25.major,
  majorGeneral: GRAD_RULES_ACADEMIC_25.majorSum,
  genArea: GRAD_RULES_ABEEK_25.genArea,
  design: GRAD_RULES_ABEEK_25.design,
  elementMinCount: GRAD_RULES_ABEEK_25.elementMinCount,
  labCount: GRAD_RULES_ABEEK_25.labCount
};

// 1학년 표준 필수 프리셋 ID (대학영어·창업과기업가정신1·취창업과진로설계 제외 13과목 = 33학점)
const YEAR1_COMPLETED_PRESET_IDS = [
  "cc-career1", "ge-write", "cc-cosmos",
  "cc-explore", "ge-phil",
  "msc-calc1", "msc-advp", "msc-aibd",
  "msc-prob", "msc-c1", "msc-c2", "msc-emath1", "msc-la"
];

// 개설 학기 예외 오버라이드 (2026 교육과정 개편·통합 반영)
const COURSE_OPEN_TERM_OVERRIDES = {
  "m-41-optcomm": "2",   // 26개편 3-2(2학기) 이동
  "m-42-specB": "both",  // 26개편 4-1 특강 통합 (수강편람 확인)
  "m-42-kmooc": "both"   // K-MOOC 온라인 교과목
};

// 과목별 수학·수식 체감 부담 오버라이드 ("low" | "mid" | "high")
const COURSE_MATH_LOAD_MAP = {
  // 고수학(수식 유도·미적분·복소해석·벡터장 비중 높음)
  "msc-calc1": "high", "msc-emath1": "high", "msc-la": "high",
  "m-21-math2": "high", "m-22-sig": "high",
  "m-31-em1": "high", "m-31-dsp": "high", "m-31-rand": "high", "m-31-info": "high",
  "m-32-em2": "high", "m-32-qdev": "high",
  "m-41-rf": "high", "m-42-ant": "high", "m-42-num": "high",
  // 중간 수학(기초 방정식·회로 계산·통계·물성 개념)
  "msc-prob": "mid", "msc-bphys": "mid",
  "m-21-elec": "mid", "m-21-matlab": "mid",
  "m-22-pe": "mid", "m-22-da": "mid",
  "m-31-ec1": "mid", "m-31-semi": "mid", "m-31-comm": "mid", "m-31-ctrl": "mid",
  "m-32-opto": "mid", "m-32-dcomm2": "mid", "m-32-ec2": "mid",
  "m-41-wireless": "mid", "m-41-optcomm": "mid",
  "m-42-led": "mid", "m-42-nextg": "mid", "m-42-optsys": "mid", "m-42-dctrl": "mid"
};

// 균형교양(균필) 공통 객체 생성 헬퍼 (런타임 스키마 동일)
const mkBal = (id, code, area, name, isSel, prio, tracks, tip) => ({
  id, code, sem: "2~4학년 균형·전문교양", name, cat: "ge",
  academicType: "balance", balanceArea: area,
  abeekCat: isSel ? "ge" : "none", isAbeekGeSel: isSel,
  openTerm: "both", mathLoad: "low",
  credits: 3, priority: prio, coding: "없음", tracks, prereqIds: [], tip
});

// 25학번 공식 전체 교과목 DB (98과목)
const COURSES_25 = [
  // ---------- [공통필수(공필): 13학점 / 8과목 — 인공지능융합대학 2025 기준] ----------
  { id: "cc-career1", code: "011614", sem: "1학년 1학기", name: "세종인을위한진로설계", cat: "common", academicType: "common", abeekCat: "none", credits: 1, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수(1학점). 공식 이수시기: 1-1." },
  { id: "ge-write", code: "009067", sem: "1학년 1학기", name: "문제해결을위한글쓰기와발표 (26명: 비판적사고와창의적글쓰기)", cat: "ge", academicType: "common", abeekCat: "ge", isAbeekGeReq: true, credits: 3, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공필+ABEEK 인필(3학점). 26개편 학수번호: 012150(비판적사고와창의적글쓰기) — 동일과목 반영 여부 학사지원과 확인." },
  { id: "cc-cosmos", code: "011238", sem: "1학년 1학기", name: "우주자연인간", cat: "common", academicType: "common", abeekCat: "none", credits: 1, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수(1학점). 공식 이수시기: 1-1." },
  { id: "cc-explore", code: "011839", sem: "1학년 2학기", name: "세종인을위한전공탐색", cat: "common", academicType: "common", abeekCat: "none", credits: 1, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수(1학점). 공식 이수시기: 1-2." },
  { id: "ge-phil", code: "009068", sem: "1학년 2학기", name: "서양철학:쟁점과토론", cat: "ge", academicType: "common", abeekCat: "ge", isAbeekGeReq: true, credits: 3, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수 + ABEEK 전문교양 인필(3학점). 공식 이수시기: 1-2." },
  { id: "ge-eng", code: "011304", sem: "1학년 2학기", name: "대학영어", cat: "ge", academicType: "common", abeekCat: "ge", isAbeekGeReq: true, credits: 2, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수 + ABEEK 전문교양 인필(2학점). 공식 이수시기: 1-2." },
  { id: "cc-startup", code: "009045", sem: "2~4학년 공통필수", name: "창업과기업가정신1", cat: "common", academicType: "common", abeekCat: "none", credits: 1, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수(1학점). 공식 이수시기: 2~4학년." },
  { id: "cc-career2", code: "011183", sem: "2~4학년 공통필수", name: "취창업과진로설계", cat: "common", academicType: "common", abeekCat: "none", credits: 1, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "공통필수(1학점). 공식 이수시기: 3~4학년." },

  // ---------- [균형교양(균필): 포털 22과목 — 4영역 중 3영역(9학점), ABEEK 6택2 필수] ----------
  mkBal("ge-e1", "011307", "history", "세계사 [역사와 사상]", true, "rec", ["공통"], "균필 '역사와 사상' + ABEEK 지정 6과목 동시 인정."),
  mkBal("ge-e2", "011305", "history", "동서양의사상과윤리 [역사와 사상]", true, "rec", ["공통"], "균필 '역사와 사상' + ABEEK 지정 6과목 동시 인정."),
  mkBal("ge-h3", "011306", "history", "성서와기독교 [역사와 사상]", false, "rec", ["공통"], "균필 '역사와 사상' 인정 (ABEEK 전문교양 불인정)."),
  mkBal("ge-h4", "006937", "history", "한국현대사 [역사와 사상]", false, "rec", ["공통"], "균필 '역사와 사상' 인정 (ABEEK 전문교양 불인정)."),
  mkBal("ge-e3", "011312", "economy", "경영학 [경제와 사회]", true, "must", ["FAE", "생산/품질"], "강력 추천! 균필 '경제와 사회' + ABEEK 6택2 + 기술영업/SCM/기획 직무 직결."),
  mkBal("ge-e4", "011313", "economy", "경제학 [경제와 사회]", true, "rec", ["FAE", "생산/품질"], "균필 '경제와 사회' + ABEEK 지정 6과목 + 공급망·원가·시장 감각 보강."),
  mkBal("ge-ec3", "011314", "economy", "미디어빅뱅과방송 [경제와 사회]", false, "rec", ["공통"], "균필 '경제와 사회' 인정 (ABEEK 전문교양 불인정)."),
  mkBal("ge-ec4", "011315", "economy", "현대사회와법 [경제와 사회]", false, "rec", ["공통"], "균필 '경제와 사회' 인정 (ABEEK 불인정). 2026-1·2 미개설 이력 확인."),
  mkBal("ge-ec5", "009739", "economy", "복지국가의이해 [경제와 사회]", false, "rec", ["공통"], "균필 '경제와 사회' 인정 (ABEEK 전문교양 불인정)."),
  mkBal("ge-e5", "011317", "culture", "컴퓨터게임과메타버스 [문화와 예술]", true, "rec", ["공통"], "균필 '문화와 예술' + ABEEK 지정 6과목 동시 인정."),
  mkBal("ge-e6", "011316", "culture", "융합예술의이해 [문화와 예술]", true, "rec", ["공통"], "균필 '문화와 예술' + ABEEK 지정 6과목 (현대예술의이해와 별개 과목)."),
  mkBal("ge-c3", "011318", "culture", "한국의문화와한류 [문화와 예술]", false, "rec", ["공통"], "균필 '문화와 예술' 인정 (ABEEK 전문교양 불인정)."),
  mkBal("ge-c4", "011319", "culture", "현대예술의이해 [문화와 예술]", false, "rec", ["공통"], "균필 '문화와 예술' 인정 (ABEEK 불인정 — 융합예술의이해와 혼동 주의!)."),
  mkBal("ge-f1", "008881", "fusion", "인지과학:마음,언어,기계 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f2", "009937", "fusion", "공간과인간:인문,예술,공학의융합 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f3", "010538", "fusion", "융합적사고 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f4", "010797", "fusion", "융합적사고에기반한인문사회계글쓰기 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f5", "010798", "fusion", "융합적사고에기반한이공계글쓰기 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f6", "011877", "fusion", "기계,인간,지능 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f7", "012080", "fusion", "심리학과인공지능 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f8", "012082", "fusion", "우주와문명 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),
  mkBal("ge-f9", "012083", "fusion", "융합과학탐구 [융합과 창의]", false, "rec", ["공통"], "2026-1 신설 균필(22~25학번 인정·소급불가). ABEEK 불인정."),

  // ---------- [학문기초교양(기필 9) & 전공기초(전기 15) — 전부 ABEEK MSC(24/27)] ----------
  { id: "msc-calc1", code: "001357", sem: "1학년 1학기", name: "미적분학1 [학문기초·MSC·필수선수]", cat: "msc", academicType: "basicLib", abeekCat: "msc", credits: 3, priority: "must", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "2-2 물리전자공학 필수 선수과목! 공식: 1-1." },
  { id: "msc-advp", code: "011300", sem: "1학년 1학기", name: "고급프로그래밍활용 [학문기초·MSC]", cat: "msc", academicType: "basicLib", abeekCat: "msc", credits: 3, priority: "avoid", coding: "높음", tracks: ["공통"], prereqIds: [], tip: "학문기초교양 + ABEEK MSC 인필. 공식: 1-1." },
  { id: "msc-prob", code: "007330", sem: "1학년 1학기", name: "확률및통계 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "전공기초 + ABEEK MSC. 수율·품질(CQE)·ADsP 통계 핵심. 공식: 1-1." },
  { id: "msc-c1", code: "009912", sem: "1학년 1학기", name: "C프로그래밍및실습 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "avoid", coding: "높음", tracks: ["공통"], prereqIds: [], tip: "전공기초 + ABEEK MSC 인필 (교과과정조회명: C프로그래밍). 공식: 1-1." },
  { id: "msc-aibd", code: "011320", sem: "1학년 2학기", name: "인공지능과빅데이터 [학문기초·MSC]", cat: "msc", academicType: "basicLib", abeekCat: "msc", credits: 3, priority: "rec", coding: "중간", tracks: ["공통"], prereqIds: [], tip: "학문기초교양 + ABEEK MSC 인필. 공식: 1-2." },
  { id: "msc-c2", code: "009913", sem: "1학년 2학기", name: "고급C프로그래밍및실습 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "avoid", coding: "높음", tracks: ["공통"], prereqIds: [], tip: "전공기초 + ABEEK MSC 인필 (교과과정조회명: 고급C프로그래밍). 공식: 1-2." },
  { id: "msc-emath1", code: "000304", sem: "1학년 2학기", name: "공업수학1 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "전공기초 + ABEEK MSC. 회로·신호 해석 도구. 공식: 1-2." },
  { id: "msc-la", code: "001725", sem: "1학년 2학기", name: "선형대수 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "전공기초 + ABEEK MSC 인필. 공식: 1-2." },

  // ---------- [2학년 1학기 — 공식 소계 18학점 (전필2·MSC1·실험1)] ----------
  { id: "msc-bphys", sem: "2학년 1학기", name: "기초전자물리 [전필·ABEEK MSC]", cat: "msc", academicType: "majorReq", abeekCat: "msc", openTerm: "1", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "포털 25 교과과정조회 공식 전필 + ABEEK MSC 완성(27/27). 일반영역 아님." },
  { id: "m-21-elec", sem: "2학년 1학기", name: "전기회로 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질", "FAE"], prereqIds: [], tip: "전필 + ABEEK 일반영역 핵심. HW·반도체·장비·FAE 면접 기초." },
  { id: "m-21-logic", sem: "2학년 1학기", name: "디지털논리회로 [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["신뢰성/전장", "장비CS", "FAE"], prereqIds: [], tip: "공식 실험 5과목 중 1개 인정. 수학·코딩 부담 적은 디지털 HW 기초." },
  { id: "m-21-math2", sem: "2학년 1학기", name: "공업수학2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS", "생산/품질"], prereqIds: [], tip: "25학번 전선(26학번만 MSC). 수식 부담 높음 — 저수학 지향 시 필수 아님." },
  { id: "m-21-matlab", sem: "2학년 1학기", name: "MATLAB프로그래밍", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "중간", tracks: ["생산/품질", "신뢰성/전장"], prereqIds: [], tip: "신호·제어 시각화 도구. 코딩 비선호 시 필수 아님." },
  { id: "m-21-ds", sem: "2학년 1학기", name: "데이터구조론", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "C/SW 개발 핵심. 비코딩 현장·문과형 직무는 패스." },

  // ---------- [2학년 2학기 — 공식 소계 21학점 (전필3·실험1·설계3)] ----------
  { id: "m-22-pe", sem: "2학년 2학기", name: "물리전자공학 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: ["msc-calc1"], tip: "공식선수: 미적분학1. 전필 + 일반영역 + 반도체 물리 핵심." },
  { id: "m-22-d1", sem: "2학년 2학기", name: "기초설계 (26명: AI융합기초설계) [전필·설계①]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, designStep: 1, designCredits: 3, openTerm: "2", credits: 3, priority: "must", coding: "중간", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질", "FAE"], prereqIds: [], tip: "ABEEK 인필 설계①(3학점). 팀 프로젝트 PM·발표·HW 검증 역할 선점 추천." },
  { id: "m-22-sig", sem: "2학년 2학기", name: "신호및시스템 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "생산/품질", "신뢰성/전장"], prereqIds: [], tip: "DSP·통신이론 공식 선수과목. 수식 부담 있으나 직관 개념(시간↔주파수) 핵심." },
  { id: "m-22-lab", sem: "2학년 2학기", name: "전기회로실험 [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "신뢰성/전장", "공정/설비", "생산/품질", "FAE"], prereqIds: [], tip: "오실로스코프·계측장비 실물 실습. 저수학 최고 효율 실험 필수 충족." },
  { id: "m-22-oop", sem: "2학년 2학기", name: "객체지향프로그래밍", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "C++/Java 개발 과목. 비코딩 현장 직무는 패스." },
  { id: "m-22-ca", sem: "2학년 2학기", name: "컴퓨터구조론 (26명: 컴퓨터구조와신경망)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "중간", tracks: ["SW/AI"], prereqIds: [], tip: "컴퓨터 HW/AI 구조. 비코딩 현장 직무 필수 아님." },
  { id: "m-22-da", sem: "2학년 2학기", name: "데이터분석과도표작성 (26명: 인공지능수학)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "낮음", tracks: ["생산/품질"], prereqIds: [], tip: "26년 '인공지능수학'으로 과목명 변경 — 개설 강의계획서 확인 권장." },

  // ---------- [3학년 1학기 — 공식 11과목 31학점 (전필6·실험1) + 26신설 인턴십1] ----------
  { id: "m-31-ec1", sem: "3학년 1학기", name: "전자회로1 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "FAE"], prereqIds: [], tip: "3-2 전자회로2 공식 선수. 반도체·장비·전장·FAE 면접 핵심." },
  { id: "m-31-semi", sem: "3학년 1학기", name: "고급물리전자 (26명: 반도체공학) [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "전필 + 일반영역 + 반도체 소자/공정·CQE 핵심." },
  { id: "m-31-em1", sem: "3학년 1학기", name: "전자기1 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "신뢰성/전장"], prereqIds: [], tip: "3-2 전자기2 공식 선수. 벡터미적분 비중 높음 — EMC/플라즈마 직관 위주 학습." },
  { id: "m-31-comm", sem: "3학년 1학기", name: "통신이론 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE", "신뢰성/전장"], prereqIds: ["m-22-sig"], tip: "공식선수: 신호및시스템. HW 전필 조합 포함." },
  { id: "m-31-dcomm", sem: "3학년 1학기", name: "데이터통신 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE"], prereqIds: [], tip: "코딩·수학 부담 적은 전필 + 일반영역! 문과형·저수학 학생에게 고효율." },
  { id: "m-31-dsp", sem: "3학년 1학기", name: "디지털신호처리 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "중간", tracks: ["생산/품질", "신뢰성/전장"], prereqIds: ["m-22-sig"], tip: "공식선수: 신호및시스템. 수식 부담 높아 다른 전필로 대체 가능." },
  { id: "m-31-ai", sem: "3학년 1학기", name: "인공지능 (26명: 전자공학을위한머신러닝)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 1, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "포털 25 교과과정조회: 전선 1학점 (25 ABEEK 이수체계도엔 전필 표기 · 개설 학점 사전 확인)." },
  { id: "m-31-optlab", sem: "3학년 1학기", name: "기초광학및실험 (26명: 기초광학실험) [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "공정/설비"], prereqIds: [], tip: "ASML·KLA·LG이노텍 직결. 저수학 실험요건 충족 + 광학 연구실 발판." },
  { id: "m-31-ctrl", sem: "3학년 1학기", name: "자동제어", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "낮음", tracks: ["장비CS", "생산/품질", "공정/설비"], prereqIds: [], tip: "반도체 장비·생산설비 정밀 제어 직결." },
  { id: "m-31-rand", sem: "3학년 1학기", name: "랜덤프로세스", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "확률 심화(수식 부담 높음). 일반 품질/공정 직무는 확률및통계로 충분." },
  { id: "m-31-info", sem: "3학년 1학기", name: "정보이론", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE"], prereqIds: [], tip: "확률 기반 통신 이론(수식 높음)." },
  { id: "m-31-int1", sem: "3학년 1학기", name: "AI융합전자연구실인턴십1 [26신설·참고]", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질"], prereqIds: [], is26New: true, tip: "26년 신설(25 교과과정조회 미수록). 25학번 인정 여부 확인 후 수강(안전교육 필수)." },

  // ---------- [3학년 2학기 — 공식 13과목 39학점 (전필5·설계6) + 26신설 인턴십2] ----------
  { id: "m-32-opto", sem: "3학년 2학기", name: "광전자공학 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "공정/설비"], prereqIds: [], tip: "전필 + 일반영역 + ASML 레이저 광원·광반도체 핵심." },
  { id: "m-32-dcomm2", sem: "3학년 2학기", name: "디지털통신시스템 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE"], prereqIds: [], tip: "HW·통신 전필 조합 포함(일반영역)." },
  { id: "m-32-net", sem: "3학년 2학기", name: "컴퓨터네트워크 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "avoid", coding: "중간", tracks: ["SW/AI"], prereqIds: [], tip: "전필 풀 포함. 수식 부담은 낮으나 SW/프로토콜 중심." },
  { id: "m-32-sp", sem: "3학년 2학기", name: "음성처리 (26명: AI융합음성처리) [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "전필 풀 포함(SW 비중 높음)." },
  { id: "m-32-av", sem: "3학년 2학기", name: "영상처리 (26명: AI융합영상처리) [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "전필 풀 포함(SW 비중 높음)." },
  { id: "m-32-ec2", sem: "3학년 2학기", name: "전자회로2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "신뢰성/전장", "FAE"], prereqIds: ["m-31-ec1"], tip: "공식선수: 전자회로1. 장비/전장/FAE 회로 트러블슈팅 핵심." },
  { id: "m-32-disp", sem: "3학년 2학기", name: "디스플레이공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "OLED/LCD 패널 공정 및 산업 이해. 수학 부담 낮고 실무 친화적!" },
  { id: "m-32-em2", sem: "3학년 2학기", name: "전자기2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["장비CS", "신뢰성/전장", "공정/설비"], prereqIds: ["m-31-em1"], tip: "공식선수: 전자기1. RF/EMC 평가 강점이나 수식 부담 높음." },
  { id: "m-32-qdev", sem: "3학년 2학기", name: "양자전자소자공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "차세대 반도체·양자 소자 물리 심화(수식 부담 높음)." },
  { id: "m-32-emb", sem: "3학년 2학기", name: "임베디드시스템", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "MCU/임베디드 펌웨어 중심." },
  { id: "m-32-d2", sem: "3학년 2학기", name: "전자소자설계 (26통합: AI융합전자공학설계-반도체와임베디드시스템) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "2", credits: 3, priority: "must", coding: "중간", tracks: ["공정/설비", "장비CS", "신뢰성/전장"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점). HW 조합 1순위. 26년 설계 통합 명칭 주의." },
  { id: "m-32-d2-dc", sem: "3학년 2학기", name: "데이터통신설계 (26통합: AI융합전자공학설계-정보시스템과데이터통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "2", credits: 3, priority: "rec", coding: "중간", tracks: ["FAE", "신뢰성/전장"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점). 26년 정보시스템설계와 통합 개설." },
  { id: "m-32-d2-is", sem: "3학년 2학기", name: "정보시스템설계 (26통합: AI융합전자공학설계-정보시스템과데이터통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "2", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점) — SW 비중 높음. 26년 데이터통신설계와 통합." },
  { id: "m-32-int2", sem: "3학년 2학기", name: "AI융합전자연구실인턴십2 [26신설·참고]", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질"], prereqIds: [], is26New: true, tip: "26년 신설(25 교과과정조회 미수록). 25학번 인정 여부 확인 후 수강." },

  // ---------- [4학년 1학기 — 공식 11과목 31학점 (실험2·설계9)] ----------
  { id: "m-41-g1", sem: "4학년 1학기", name: "졸업연구및진로1", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 1, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "1학점 진로·졸업연구 과목." },
  { id: "m-41-specA", sem: "4학년 1학기", name: "전자정보통신공학특강A (26통합: AI융합전자공학특강)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "최신 산업 동향·특강 (저수학·취업 트렌드 보강, 26년 특강A·B 통합)." },
  { id: "m-41-rf", sem: "4학년 1학기", name: "초고주파공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["신뢰성/전장", "장비CS", "FAE"], prereqIds: [], tip: "계측기·방산·전장 RF 평가 강점(수식 부담 높음)." },
  { id: "m-41-wireless", sem: "4학년 1학기", name: "무선통신공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["FAE", "신뢰성/전장"], prereqIds: [], tip: "RF/무선 통신 시스템 실무." },
  { id: "m-41-optcomm", sem: "4학년 1학기", name: "광통신공학 (26개편: 3-2 이동)", cat: "major", academicType: "majorElec", abeekCat: "major", openTerm: "2", credits: 3, priority: "rec", coding: "없음", tracks: ["장비CS", "FAE"], prereqIds: [], tip: "25 기준 4-1 (26 이수체계도엔 3-2로 이동). 개설학기 확인." },
  { id: "m-41-fab", sem: "4학년 1학기", name: "전자소자공정실험 (26명: 반도체공정실험) [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, openTerm: "1", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "생산/품질"], prereqIds: [], tip: "MOS 다이오드 제작 실무(실험 인정). 2026-1 폐강 이력 주의!" },
  { id: "m-41-mclab", sem: "4학년 1학기", name: "마이크로컴퓨터실험 [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "공식 실험 5과목 중 하나이나 MCU 코딩 중심." },
  { id: "m-41-d2ec", sem: "4학년 1학기", name: "전자회로설계 (26통합: AI융합전자공학설계-전자회로와멀티미디어와통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "1", credits: 3, priority: "must", coding: "낮음", tracks: ["신뢰성/전장", "장비CS", "FAE"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점). 전자소자설계+전자회로설계 HW 최적 조합. 26년 3과목 통합." },
  { id: "m-41-d2cs", sem: "4학년 1학기", name: "통신시스템설계 (26통합: AI융합전자공학설계-전자회로와멀티미디어와통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "1", credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE", "신뢰성/전장"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점). 26년 전자회로·멀티미디어설계와 통합." },
  { id: "m-41-d2mm", sem: "4학년 1학기", name: "멀티미디어설계 (26통합: AI융합전자공학설계-전자회로와멀티미디어와통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "1", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점) — SW/미디어 중심. 26년 전자회로·통신설계와 통합." },
  { id: "m-41-capA", sem: "4학년 1학기", name: "캡스톤디자인A (26명: AI융합캡스톤디자인A) [설계③]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 3, designCredits: 3, openTerm: "1", credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질", "FAE"], prereqIds: ["m-22-d1"], tip: "종합설계(3학점). 선수: 기초설계 + 요소설계 2과목+(1과목 병수 허용)." },

  // ---------- [4학년 2학기 — 공식 10과목 26학점 (설계3)] ----------
  { id: "m-42-g2", sem: "4학년 2학기", name: "졸업연구및진로2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 1, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "1학점 진로·졸업연구 과목." },
  { id: "m-42-specB", sem: "4학년 2학기", name: "전자정보통신공학특강B (26통합: 4-1 AI융합전자공학특강)", cat: "major", academicType: "majorElec", abeekCat: "major", openTerm: "both", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "최신 산업 동향·특강 (26년 4-1 통합)." },
  { id: "m-42-ant", sem: "4학년 2학기", name: "안테나공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["신뢰성/전장", "FAE"], prereqIds: [], tip: "전자파/안테나 계측·EMC 직무 연계(수식 부담 높음)." },
  { id: "m-42-led", sem: "4학년 2학기", name: "LED공학 (26명: 차세대광반도체공학)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "화합물·광반도체 심화." },
  { id: "m-42-num", sem: "4학년 2학기", name: "수치해석", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "중간", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "공학 수치 시뮬레이션(수식 부담 높음)." },
  { id: "m-42-nextg", sem: "4학년 2학기", name: "차세대이동통신", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["FAE", "신뢰성/전장"], prereqIds: [], tip: "5G/6G 무선 계측 직무 연계." },
  { id: "m-42-optsys", sem: "4학년 2학기", name: "광통신시스템", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["장비CS", "FAE"], prereqIds: [], tip: "광통신 시스템 심화." },
  { id: "m-42-dctrl", sem: "4학년 2학기", name: "디지털제어", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "낮음", tracks: ["장비CS", "생산/품질"], prereqIds: [], tip: "장비/설비 정밀 제어 심화." },
  { id: "m-42-kmooc", sem: "4학년 2학기", name: "K-MOOC:무선인터넷의이해", cat: "major", academicType: "majorElec", abeekCat: "major", openTerm: "both", credits: 1, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "전선 1학점 온라인 K-MOOC 교과목(저수학 학점 보충)." },
  { id: "m-42-capB", sem: "4학년 2학기", name: "캡스톤디자인B (26명: AI융합캡스톤디자인B) [설계③]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 3, designCredits: 3, openTerm: "2", credits: 3, priority: "rec", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질"], prereqIds: ["m-22-d1"], tip: "종합설계(3학점). A·B 동시 이수해도 최대 3학점만 인정." }
];

// ==========================================================
// 🌉 Course-to-Career Bridge (핵심 31과목 실무·면접·저수학 공부 가이드)
// ==========================================================
const COURSE_CAREER_BRIDGE = {
  "ge-e3": {
    fieldUse: "반도체·전장 기술구매(SCM), B2B 기술영업(TSE), 상품기획(PM)에서 원가·밸류체인·고객 제안을 이해하는 비즈니스 언어.",
    studyTip: "ABEEK 6택2 + 균형교양 '경제와 사회' 동시 충족. 과제할 때 실제 반도체/장비 기업 사례를 잡으면 면접 소재가 된다.",
    tools: ["Excel", "PPT 제안서"],
    interviewQ: ["공대생으로서 기술영업/구매/기획 직무에서 어떤 차별점을 낼 수 있나요?", "고객이 단가 인하를 요구할 때 기술적 대안은 어떻게 제시하겠습니까?"],
    labKw: ""
  },
  "ge-e4": {
    fieldUse: "글로벌 반도체 수요·공급 사이클, 환율·원자재 가격 변동이 구매(SCM)·영업 전략에 미치는 영향 해석.",
    studyTip: "수식 암기보다 수요-공급 탄력성과 거시 지표가 삼성·SK·소부장 투자(CapEx)에 주는 의미를 연결해 두면 좋다.",
    tools: ["Excel", "시장 리포트"],
    interviewQ: ["메모리 업황 사이클이 장비/소부장 기업 실적에 시차를 두고 반영되는 이유는?", "환율 급등 시 해외 부품 소싱 리스크를 어떻게 줄일 수 있나요?"],
    labKw: ""
  },
  "ge-eng": {
    fieldUse: "외국계 장비사(ASML·AMAT·TI·키사이트) 영문 매뉴얼·데이터시트 독해 및 글로벌 고객 품질(CQE) 이메일 기초.",
    studyTip: "1학년 미이수 필수 2학점. 2027-1에 반드시 끝내 졸업/ABEEK 병목을 해소하고, 동시에 OPIc 기초 말하기 습관을 붙이자.",
    tools: ["영문 데이터시트", "영문 이메일"],
    interviewQ: ["영어로 자신의 전공 프로젝트나 강점을 1분간 소개해 보세요."],
    labKw: ""
  },
  "msc-prob": {
    fieldUse: "반도체 수율(Yield) 분석, 공정능력지수(Cpk), 품질보증(QA/CQE), 신뢰성 가속수명시험 및 ADsP 자격의 직접 기반.",
    studyTip: "복잡한 적분 증명보다 '정규분포·평균/분산·신뢰구간·가설검정'이 불량률 관리(SPC)에 어떻게 쓰이는지 개념 중심으로 잡으면 충분.",
    tools: ["Excel", "Minitab", "JMP", "SPC"],
    interviewQ: ["공정 평균은 정상인데 분산(표준편차)이 커지면 수율에 어떤 문제가 생기나요?", "Cp와 Cpk의 차이를 현장 예시로 설명해 보세요."],
    labKw: ""
  },
  "msc-bphys": {
    fieldUse: "반도체 소자·광학·센서·장비 원리의 출발점(전하, 전계, 에너지 밴드 기초). 25학번 ABEEK MSC 27학점 완성의 마지막 조각.",
    studyTip: "2027-1 필수 최우선! 고등학교 물리·미적분이 낯설어도 '전자가 왜 움직이고 빛과 어떻게 반응하는가' 그림 위주로 잡으면 2-2 물리전자가 훨씬 쉬워진다.",
    tools: ["물리 개념도", "단위 환산"],
    interviewQ: ["도체·반도체·부도체의 차이를 에너지 밴드갭 관점에서 쉽게 설명해 보세요.", "온도가 올라갈 때 금속과 반도체의 저항은 각각 어떻게 변하나요?"],
    labKw: "소자"
  },
  "m-21-elec": {
    fieldUse: "모든 전자·전장·장비 CS·FAE·규격인증·설비 직무의 공통 언어(전압/전류/임피던스/RC 필터/전력).",
    studyTip: "2학년 1학기 가장 중요한 과목. 복잡한 행렬 풀이보다 '테브난 등가회로·RC 충방전·임피던스 매칭·데시벨(dB)' 의미를 직관으로 익히자.",
    tools: ["LTspice", "PSpice", "DMM", "오실로스코프"],
    interviewQ: ["RC 회로의 시정수(τ=RC)가 실제 보드 신호 지연이나 노이즈 필터링에 어떤 영향을 주나요?", "전압 분배와 임피던스 매칭이 왜 중요한가요?"],
    labKw: "회로"
  },
  "m-21-logic": {
    fieldUse: "반도체 테스트(ATE), 장비 PLC/시퀀스 제어, 디지털 제어기 HW 검증의 기초. 수식·코딩 부담이 낮고 ABEEK 실험 1과목으로 인정!",
    studyTip: "미적분이 거의 안 나오는 고효율 과목! 진리표·조합/순차회로·타이밍도 읽는 법만 챙겨도 장비 제어와 테스트 직무 이해도가 확 올라간다.",
    tools: ["로직 애널라이저", "브레드보드", "디지털 트레이너"],
    interviewQ: ["조합논리회로와 순차논리회로의 차이는 무엇인가요?", "디지털 신호에서 Setup Time / Hold Time 위반이 생기면 어떤 현상이 발생하나요?"],
    labKw: "SoC"
  },
  "m-21-math2": {
    fieldUse: "신호처리·전자기학·RF 수식 계산의 도구(푸리에 급수·편미분·벡터미적분).",
    studyTip: "25학번은 전공선택(필수 아님!). 수학 부담을 줄이려는 전략이라면 무리하게 듣기보다 전기회로·실습·경영학 등에 학점을 투자하는 편이 GPA 방어에 유리.",
    tools: ["MATLAB"],
    interviewQ: ["시간 영역 신호를 주파수 영역으로 변환해 보는 이유는 무엇인가요?"],
    labKw: ""
  },
  "m-21-matlab": {
    fieldUse: "센서·계측 데이터 그래프 시각화, 필터 시뮬레이션 및 제어 시스템 응답 확인.",
    studyTip: "순수 C 코딩과 달리 공학용 계산기·엑셀의 확장판 느낌. 계측 데이터 처리에 관심 있다면 참고하되 비코딩 최우선이면 필수 아님.",
    tools: ["MATLAB", "Simulink"],
    interviewQ: ["실측 데이터에 노이즈가 섞여 있을 때 어떤 방식으로 전처리·시각화해 보았나요?"],
    labKw: ""
  },
  "m-22-pe": {
    fieldUse: "반도체 공정·소자·품질(CQE)·장비 CS의 핵심 배경지식(PN 접합, 다이오드, MOSFET 동작 원리).",
    studyTip: "미적분학1이 공식 선수! 수식 유도 전부를 외우려 하지 말고 '도핑(N/P형) → 공핍층 → 문턱전압(Vth) → 전류 흐름' 인과관계를 말로 설명하는 연습이 취업에 10배 유리.",
    tools: ["I-V Curve 해석", "반도체 모식도"],
    interviewQ: ["PN 접합에서 공핍층(Depletion Region)이 형성되는 원리와 역바이어스 시 변화는?", "MOSFET의 문턱전압(Vth)이 변하면 소자 동작에 어떤 문제가 생기나요?"],
    labKw: "소자"
  },
  "m-22-d1": {
    fieldUse: "ABEEK 설계① 필수(3학점). 팀 프로젝트 기획·일정 관리·하드웨어 검증·최종 발표를 처음 경험하는 실전 무대.",
    studyTip: "코딩을 팀원과 분담하되 본인은 '요구사항 정의(PM) · 회로/센서 계측 검증 · 발표/보고서'를 맡고, 수치 기록을 30초 퀵캡처로 남기면 첫 STAR 자산이 된다.",
    tools: ["오실로스코프", "DMM", "PPT/발표", "프로젝트 일정표"],
    interviewQ: ["팀 프로젝트에서 발생한 기술적 문제나 일정 갈등을 어떻게 조율하고 해결했나요?", "제작한 결과물의 성능을 어떤 정량 지표로 검증했나요?"],
    labKw: "회로"
  },
  "m-22-sig": {
    fieldUse: "장비 진동·전원 노이즈·통신 신호를 주파수 영역(스펙트럼)에서 진단하는 개념적 뼈대.",
    studyTip: "수학 부담이 높은 전필 과목. 적분 계산에 파묻히기 전에 '시간 신호 ↔ 주파수 스펙트럼(FFT) ↔ 필터(LPF/HPF)' 3가지 직관만 확실히 잡자.",
    tools: ["스펙트럼 분석기", "오실로스코프 FFT"],
    interviewQ: ["오실로스코프에서 시간 파형 외에 FFT(주파수 영역)를 확인하는 이유는?", "샘플링 정리를 지키지 못하면 어떤 현상(Aliasing)이 생기나요?"],
    labKw: "통신"
  },
  "m-22-lab": {
    fieldUse: "장비 CS·FAE·신뢰성·규격인증·설비 직무의 1순위 실전 무기! 오실로스코프·파워써플라이·함수발생기·DMM을 직접 다루는 핵심 과목.",
    studyTip: "저수학·비코딩·ABEEK 실험 필수 충족 3관왕! 매주 실험에서 '이론값 vs 실측값 오차 원인'을 1줄씩 아카이브에 기록해 두면 3학년 학부연구생 CV와 면접이 해결된다.",
    tools: ["오실로스코프", "DMM", "Function Generator", "Power Supply", "브레드보드"],
    interviewQ: ["오실로스코프 프로브 1X와 10X의 차이 및 접지(Ground) 측정 시 주의점은?", "회로 실험 중 예상 파형이 나오지 않았을 때 어떤 순서로 디버깅했나요?"],
    labKw: "회로"
  },
  "m-22-da": {
    fieldUse: "품질(QA/CQE)·공정·구매·기획에서 대량 데이터를 표와 차트로 요약해 의사결정 근거를 만드는 실무 기초.",
    studyTip: "26년 '인공지능수학'으로 개편되어 수식 비중이 높아졌을 수 있으니 수강신청 전 반드시 강의계획서를 확인할 것.",
    tools: ["Excel", "Python(시각화)", "차트 보고서"],
    interviewQ: ["복잡한 데이터를 비전공자나 고객에게 설득력 있게 시각화해 본 경험이 있나요?"],
    labKw: ""
  },
  "m-31-ec1": {
    fieldUse: "아날로그 FAE(TI/ADI), 계측기(키사이트), 전장/가전 HW, 장비 보드 수리의 핵심(다이오드·BJT·MOSFET 증폭기·OP-Amp).",
    studyTip: "트랜지스터 소신호 등가회로 수식에 겁먹지 말고 '왜 증폭이 되고, 바이어스(동작점)가 틀어지면 출력이 어떻게 잘리는지(Clipping)' 현상 중심으로 이해하자.",
    tools: ["LTspice", "오실로스코프", "데이터시트"],
    interviewQ: ["OP-Amp의 가상 단락(Virtual Short) 조건과 반전/비반전 증폭기의 차이는?", "증폭기 회로에서 DC 바이어스(Q-point)를 잡는 이유는 무엇인가요?"],
    labKw: "회로"
  },
  "m-31-semi": {
    fieldUse: "삼성·SK·DB하이텍·ASML·AMAT 공정/품질(CQE)/장비 영업 면접의 절대 단골 과목(MOSFET 단채널 효과, CMOS, 메모리 구조).",
    studyTip: "26명 '반도체공학'. 2-2 물리전자보다 실제 칩·공정 얘기가 많아 재미있고 취업 직결도가 최상이다. 핀펫(FinFET)·GAA·HBM 뉴스와 함께 보면 기억이 오래 간다.",
    tools: ["I-V/C-V 특성곡선", "반도체 단면도"],
    interviewQ: ["공정이 미세화될 때 발생하는 단채널 효과(SCE)와 이를 극복한 FinFET/GAA 구조의 원리는?", "DRAM과 NAND Flash의 구조 및 동작 차이를 설명해 보세요."],
    labKw: "소자"
  },
  "m-31-em1": {
    fieldUse: "전장·방산 EMC/전자파 시험인증(KTC/KTL), 플라즈마 식각 장비, PCB 노이즈(EMI) 대책의 원리.",
    studyTip: "벡터미적분 때문에 수식 체감 난도가 높다. 전필 11과목 중 핵심이므로 '기생 커패시턴스/인덕턴스가 왜 노이즈를 만들고 차폐(Shielding)를 어떻게 하는지' 직관 중심으로 버티자.",
    tools: ["EMC 시험개념", "스펙트럼 분석기"],
    interviewQ: ["고속 전자회로 보드에서 전자파 간섭(EMI)이 발생하는 주원인과 저감 대책은?", "정전기(ESD)가 반도체 소자를 파괴하는 메커니즘과 현장 방지 대책은?"],
    labKw: "EMC"
  },
  "m-31-comm": {
    fieldUse: "계측기 FAE(안리쓰/키사이트/로데슈바르츠), 통신사(SKT/KT), 방송기술직의 핵심(변조·SNR·대역폭).",
    studyTip: "신호및시스템 선수. 수식보다 '신호 대 잡음비(SNR)·대역폭·변조 방식(AM/FM/QAM)이 통신 품질과 계측에 미치는 영향'을 잡으면 실무 대화가 통한다.",
    tools: ["스펙트럼 분석기", "신호발생기"],
    interviewQ: ["SNR(신호 대 잡음비)이 낮아질 때 통신 시스템에서 어떤 현상이 생기며 개선 방법은?", "대역폭(Bandwidth)과 데이터 전송 속도의 관계를 설명해 보세요."],
    labKw: "통신"
  },
  "m-31-dcomm": {
    fieldUse: "네트워크·클라우드 인프라, 스마트팩토리(OT) 설비 통신, B2B 기술영업/PM에서 장비 간 통신 규격을 이해하는 저수학 전필!",
    studyTip: "수학·코딩 부담이 모두 낮은 전필+일반영역 효자 과목. OSI 7계층·TCP/IP·오류검출 개념이 직관적이라 문과 성향 학생의 GPA 방어용 전필로 강력 추천.",
    tools: ["Wireshark", "네트워크 구조도"],
    interviewQ: ["TCP와 UDP의 차이와 산업/실시간 통신에서 각각 언제 선택하는지 설명해 보세요.", "데이터 전송 중 오류를 검출하고 제어하는 기본 원리는 무엇인가요?"],
    labKw: "통신"
  },
  "m-31-optlab": {
    fieldUse: "ASML(EUV/DUV 노광), KLA(광학 계측), LG이노텍(카메라모듈), 파크시스템스 등 광학·장비 직무의 차별화 1순위 실습.",
    studyTip: "수식 부담 적고 실험·관찰 중심! 레이저 정렬·렌즈·간섭/회절 실측 경험을 아카이브에 남기면 외국계 장비사 면접에서 강력한 무기가 된다.",
    tools: ["레이저 광학계", "광파워미터", "분광기"],
    interviewQ: ["반도체 노광공정에서 파장이 짧아질수록(DUV→EUV) 해상도가 좋아지는 원리는?", "광학 정렬(Alignment) 실험 중 오차를 줄이기 위해 어떤 방법을 썼나요?"],
    labKw: "광학"
  },
  "m-31-ctrl": {
    fieldUse: "반도체 이송/공정 장비(세메스·AMAT), 배터리 설비(FA), 전력 시스템의 피드백 제어(PID·안정성).",
    studyTip: "라플라스 변환이 나오지만 실무 핵심은 '피드백 루프·PID 제어(P/I/D 각각의 역할)·오버슈트/안정성' 3가지 개념으로 압축된다.",
    tools: ["PID 제어 개념", "PLC", "MATLAB"],
    interviewQ: ["PID 제어에서 비례(P)·적분(I)·미분(D) 항이 각각 응답 특성에 미치는 영향은?", "개루프 제어와 폐루프(피드백) 제어의 장단점을 장비 예시로 설명해 보세요."],
    labKw: "EMC"
  },
  "m-31-int1": {
    fieldUse: "학점(3학점)을 받으면서 실제 교수님 연구실의 계측 장비·공정·시험평가 실무를 경험하는 최고의 스펙 지름길.",
    studyTip: "2학년 2학기 말(11~12월)에 Tab 2 연구실 탭의 1-Page CV와 메일 초안으로 미리 컨택해 두면 3학년 1학기 합류 확률이 크게 올라간다.",
    tools: ["연구실 계측장비", "실험노트", "학술발표"],
    interviewQ: ["학부연구생으로 참여하며 본인이 주도적으로 해결한 실험/측정 이슈는 무엇인가요?"],
    labKw: "소자"
  },
  "m-32-opto": {
    fieldUse: "ASML 레이저 광원, 디스플레이(OLED/Micro-LED), LiDAR 센서, 광통신 계측(안리쓰) 직무 직결 전필.",
    studyTip: "전필+일반영역. LED·레이저 다이오드·포토디텍터의 발광/수광 원리를 물리전자 개념과 이어서 정리하면 광학 계열 면접 준비 끝.",
    tools: ["광스펙트럼", "포토다이오드 특성"],
    interviewQ: ["LED와 레이저 다이오드(LD)의 동작 원리 및 광 출력 특성 차이는?", "포토다이오드가 빛 신호를 전기 신호로 바꾸는 원리를 설명해 보세요."],
    labKw: "광학"
  },
  "m-32-ec2": {
    fieldUse: "전자회로1 심화(차동증폭기·주파수응답·피드백·발진기). FAE·신뢰성·전장 HW 디버깅에서 발진/노이즈 원인을 잡는 핵심.",
    studyTip: "전자회로1 공식 선수. 모든 수식보다 '네거티브 피드백의 장점, 위상 여유(Phase Margin)가 부족할 때 발생하는 발진 현상'을 실무 관점으로 챙기자.",
    tools: ["LTspice", "오실로스코프", "Bode Plot"],
    interviewQ: ["전자회로에 네거티브 피드백을 적용하면 이득·대역폭·안정성이 어떻게 변하나요?", "회로가 의도치 않게 발진(Oscillation)할 때 어떻게 진단하고 안정화하나요?"],
    labKw: "회로"
  },
  "m-32-disp": {
    fieldUse: "삼성디스플레이·LG디스플레이·소부장 공정/품질/기술영업/상품기획에 직결되는 저수학·고실용 전공선택.",
    studyTip: "수식 부담이 낮고 OLED/LCD/Micro-LED 구조·재료·공정·시장 트렌드 비중이 높아 문과 성향 학생에게 학점·직무 둘 다 효율 최고.",
    tools: ["휘도/색좌표 계측", "공정 흐름도"],
    interviewQ: ["LCD와 OLED의 발광 원리 및 구조적 차이(장단점)를 설명해 보세요.", "OLED 수명(번인)과 수분 침투를 막기 위한 봉지(Encapsulation) 공정의 역할은?"],
    labKw: "광학"
  },
  "m-32-em2": {
    fieldUse: "초고주파(RF)·안테나·고속 PCB 신호무결성(SI)·EMC 전자파 규격 시험의 심화 이론(전송선로·임피던스 매칭).",
    studyTip: "전자기1 선수 + 수식 난도 높음. RF/EMC/방산 트랙이 확실할 때 선택하고, 문과·저수학 위주면 디스플레이공학/자동제어 등으로 대체 가능.",
    tools: ["스미스 차트", "VNA"],
    interviewQ: ["고주파 전송선로에서 임피던스 부정합이 발생하면 신호에 어떤 문제가 생기나요?"],
    labKw: "EMC"
  },
  "m-32-d2": {
    fieldUse: "ABEEK 요소설계② 1순위(설계 2학점). 반도체 소자/시스템 설계 및 시뮬레이션 결과물 제작.",
    studyTip: "기초설계 선수. 캡스톤 전에 요소설계 2과목이 필요하므로 3-2에 선이수해 두면 4학년 시간표 데드락을 원천 차단할 수 있다.",
    tools: ["TCAD/SPICE", "성능 비교 리포트"],
    interviewQ: ["설계 목표 스펙(전력/속도/면적 등) 간 트레이드오프를 어떻게 의사결정했나요?"],
    labKw: "소자"
  },
  "m-41-fab": {
    fieldUse: "교내에서 직접 웨이퍼·소자 제작 및 전기적 측정(I-V)을 수행하는 반도체 공정/품질(CQE)/장비 CS 최상위 스펙 과목.",
    studyTip: "2026-1 폐강 이력이 있으므로 4학년 전 개설 여부를 반드시 확인하고, 미개설 대비 2~3학년 방학 KANC·나노종합기술원 무료 실습을 미리 확보해 두자.",
    tools: ["클린룸 공정장비", "프로브스테이션", "I-V 측정기"],
    interviewQ: ["반도체 8대 공정 순서를 설명하고, 실습 중 가장 까다로웠던 공정 변수와 해결법은?"],
    labKw: "소자"
  },
  "m-41-rf": {
    fieldUse: "안리쓰·키사이트·로데슈바르츠(RF 계측 FAE), 한화시스템/LIG넥스원(레이더), KTC/KTL(무선 인증시험) 직결.",
    studyTip: "S-파라미터(S11 반사손실, S21 삽입손실)와 dBm 단위 개념만 확실히 잡아도 계측기 FAE·인증시험 실무 대화가 매끄러워진다.",
    tools: ["VNA(네트워크분석기)", "스펙트럼분석기", "S-파라미터"],
    interviewQ: ["S-파라미터에서 S11과 S21이 각각 무엇을 의미하며 이상적인 값은 얼마인가요?"],
    labKw: "EMC"
  },
  "m-41-d2ec": {
    fieldUse: "ABEEK 요소설계②(설계 2학점). 전자소자설계와 함께 비코딩 HW 최적 2과목 조합.",
    studyTip: "기초설계 선수. 회로 시뮬레이션(LTspice)과 실물 측정 비교 데이터, 부품 원가/스펙 선정 근거를 정리하면 FAE·품질·구매 모두에 어필 가능.",
    tools: ["LTspice", "오실로스코프", "BOM/데이터시트"],
    interviewQ: ["부품(소자)을 선정할 때 데이터시트에서 어떤 파라미터와 마진을 우선 확인했나요?"],
    labKw: "회로"
  },
  "m-41-capA": {
    fieldUse: "ABEEK 종합설계③(3학점). 4년 전공의 최종 대표 포트폴리오 — 취업 면접에서 100% 질문받는 핵심 프로젝트.",
    studyTip: "문과×공대 강점을 살려 '시스템 기획/PM + 실물 계측 검증/신뢰성 테스트 + 고객 관점 발표' 역할을 주도하면 어떤 직무(영업/품질/장비/공정)로도 완벽히 전환된다.",
    tools: ["오실로스코프", "DMM", "8D/검증리포트", "발표자료"],
    interviewQ: ["캡스톤 프로젝트에서 본인의 구체적 역할과 가장 치명적이었던 실패·극복 사례는?", "이 제품을 실제 양산·상용화한다면 어떤 품질/원가 이슈를 먼저 해결하겠습니까?"],
    labKw: "회로"
  }
};

function getCourseOpenTerm(course) {
  if (!course) return "both";
  if (course.openTerm === "1" || course.openTerm === "2" || course.openTerm === "both") return course.openTerm;
  if (COURSE_OPEN_TERM_OVERRIDES[course.id]) return COURSE_OPEN_TERM_OVERRIDES[course.id];
  const aType = course.academicType || "majorElec";
  if (aType === "common" || aType === "balance" || aType === "basicLib" || aType === "majorBasic" || aType === "freeElec") {
    return "both";
  }
  const sem = String(course.sem || "");
  if (sem.includes("1학기")) return "1";
  if (sem.includes("2학기")) return "2";
  return "both";
}

function getCourseMathLoad(course) {
  if (!course) return "low";
  if (course.mathLoad === "low" || course.mathLoad === "mid" || course.mathLoad === "high") return course.mathLoad;
  if (COURSE_MATH_LOAD_MAP[course.id]) return COURSE_MATH_LOAD_MAP[course.id];
  const aType = course.academicType || "majorElec";
  if (aType === "common" || aType === "balance" || aType === "freeElec") return "low";
  return "low";
}

function getCourseCareerBridge(courseId) {
  return COURSE_CAREER_BRIDGE[courseId] || null;
}

COURSES_25.forEach((c) => {
  c.openTerm = getCourseOpenTerm(c);
  c.mathLoad = getCourseMathLoad(c);
});

const SEJONG_COURSES = COURSES_25;