// ==========================================================
// 세종대 AI융합전자공학과 25학번 학사·ABEEK 규정 및 교과목 DB (98과목)
//  - 공식 출처: 2025 교과과정조회(86건) / 졸업사정조회 / 2025·2026 이수체계도 / 공학교육센터 2026-2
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

// 균형교양(균필) 공통 객체 생성 헬퍼 (런타임 스키마 동일)
const mkBal = (id, code, area, name, isSel, prio, tracks, tip) => ({
  id, code, sem: "2~4학년 균형·전문교양", name, cat: "ge",
  academicType: "balance", balanceArea: area,
  abeekCat: isSel ? "ge" : "none", isAbeekGeSel: isSel,
  openTerm: "both",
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
  mkBal("ge-e3", "011312", "economy", "경영학 [경제와 사회]", true, "must", ["FAE", "생산/품질"], "추천! 균필 '경제와 사회' + ABEEK 지정 6과목 + 품질/영업 실용."),
  mkBal("ge-e4", "011313", "economy", "경제학 [경제와 사회]", true, "rec", ["FAE", "생산/품질"], "균필 '경제와 사회' + ABEEK 지정 6과목 동시 인정."),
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
  { id: "msc-prob", code: "007330", sem: "1학년 1학기", name: "확률및통계 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "전공기초 + ABEEK MSC. 수율·품질 통계 핵심. 공식: 1-1." },
  { id: "msc-c1", code: "009912", sem: "1학년 1학기", name: "C프로그래밍및실습 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "avoid", coding: "높음", tracks: ["공통"], prereqIds: [], tip: "전공기초 + ABEEK MSC 인필 (교과과정조회명: C프로그래밍). 공식: 1-1." },
  { id: "msc-aibd", code: "011320", sem: "1학년 2학기", name: "인공지능과빅데이터 [학문기초·MSC]", cat: "msc", academicType: "basicLib", abeekCat: "msc", credits: 3, priority: "rec", coding: "중간", tracks: ["공통"], prereqIds: [], tip: "학문기초교양 + ABEEK MSC 인필. 공식: 1-2." },
  { id: "msc-c2", code: "009913", sem: "1학년 2학기", name: "고급C프로그래밍및실습 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "avoid", coding: "높음", tracks: ["공통"], prereqIds: [], tip: "전공기초 + ABEEK MSC 인필 (교과과정조회명: 고급C프로그래밍). 공식: 1-2." },
  { id: "msc-emath1", code: "000304", sem: "1학년 2학기", name: "공업수학1 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "전공기초 + ABEEK MSC. 회로·신호 해석 도구. 공식: 1-2." },
  { id: "msc-la", code: "001725", sem: "1학년 2학기", name: "선형대수 [전공기초·MSC]", cat: "msc", academicType: "majorBasic", abeekCat: "msc", credits: 3, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "전공기초 + ABEEK MSC 인필. 공식: 1-2." },

  // ---------- [2학년 1학기 — 공식 소계 18학점 (전필2·MSC1·실험1)] ----------
  { id: "msc-bphys", sem: "2학년 1학기", name: "기초전자물리 [전필·ABEEK MSC]", cat: "msc", academicType: "majorReq", abeekCat: "msc", openTerm: "1", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "포털 25 교과과정조회 공식 전필 + ABEEK MSC 완성(27/27). 일반영역 아님." },
  { id: "m-21-elec", sem: "2학년 1학기", name: "전기회로 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질", "FAE"], prereqIds: [], tip: "전필 + ABEEK 일반영역 핵심. HW·반도체·장비 면접 기초." },
  { id: "m-21-logic", sem: "2학년 1학기", name: "디지털논리회로 [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["신뢰성/전장", "장비CS", "FAE"], prereqIds: [], tip: "공식 실험 5과목 중 1개 인정. 코딩 부담 없는 디지털 HW 기초." },
  { id: "m-21-math2", sem: "2학년 1학기", name: "공업수학2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS", "생산/품질"], prereqIds: [], tip: "25학번 전선(26학번만 MSC). 신호및시스템·전자기학 계산 도구." },
  { id: "m-21-matlab", sem: "2학년 1학기", name: "MATLAB프로그래밍", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "중간", tracks: ["생산/품질", "신뢰성/전장"], prereqIds: [], tip: "신호·제어 시각화 도구. 코딩 비선호 시 필수 아님." },
  { id: "m-21-ds", sem: "2학년 1학기", name: "데이터구조론", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "C/SW 개발 핵심. 비코딩 현장·반도체 직무는 패스." },

  // ---------- [2학년 2학기 — 공식 소계 21학점 (전필3·실험1·설계3)] ----------
  { id: "m-22-pe", sem: "2학년 2학기", name: "물리전자공학 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: ["msc-calc1"], tip: "공식선수: 미적분학1. 전필 + 일반영역 + 반도체 물리 핵심." },
  { id: "m-22-d1", sem: "2학년 2학기", name: "기초설계 (26명: AI융합기초설계) [전필·설계①]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, designStep: 1, designCredits: 3, openTerm: "2", credits: 3, priority: "must", coding: "중간", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질", "FAE"], prereqIds: [], tip: "ABEEK 인필 설계①(3학점). 요소설계와 병수 허용." },
  { id: "m-22-sig", sem: "2학년 2학기", name: "신호및시스템 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "생산/품질", "신뢰성/전장"], prereqIds: [], tip: "DSP·통신이론 공식 선수과목. 제어·장비 신호 분석 기반." },
  { id: "m-22-lab", sem: "2학년 2학기", name: "전기회로실험 [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "신뢰성/전장", "공정/설비", "생산/품질"], prereqIds: [], tip: "오실로스코프·계측장비 실물 실습. 공식 실험요건 충족." },
  { id: "m-22-oop", sem: "2학년 2학기", name: "객체지향프로그래밍", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "C++/Java 개발 과목. 비코딩 현장 직무는 패스." },
  { id: "m-22-ca", sem: "2학년 2학기", name: "컴퓨터구조론 (26명: 컴퓨터구조와신경망)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "중간", tracks: ["SW/AI"], prereqIds: [], tip: "컴퓨터 HW/AI 구조. 비코딩 현장 직무 필수 아님." },
  { id: "m-22-da", sem: "2학년 2학기", name: "데이터분석과도표작성 (26명: 인공지능수학)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "낮음", tracks: ["생산/품질"], prereqIds: [], tip: "26년 '인공지능수학'으로 과목명 변경." },

  // ---------- [3학년 1학기 — 공식 11과목 31학점 (전필6·실험1) + 26신설 인턴십1] ----------
  { id: "m-31-ec1", sem: "3학년 1학기", name: "전자회로1 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "FAE"], prereqIds: [], tip: "3-2 전자회로2 공식 선수. 반도체·장비·전장 면접 핵심." },
  { id: "m-31-semi", sem: "3학년 1학기", name: "고급물리전자 (26명: 반도체공학) [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "전필 + 일반영역 + 반도체 소자/공정 핵심." },
  { id: "m-31-em1", sem: "3학년 1학기", name: "전자기1 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "장비CS", "신뢰성/전장"], prereqIds: [], tip: "3-2 전자기2 공식 선수. 플라즈마·EMC 신뢰성 기초." },
  { id: "m-31-comm", sem: "3학년 1학기", name: "통신이론 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE", "신뢰성/전장"], prereqIds: ["m-22-sig"], tip: "공식선수: 신호및시스템. HW 전필 조합 포함." },
  { id: "m-31-dcomm", sem: "3학년 1학기", name: "데이터통신 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE"], prereqIds: [], tip: "코딩 부담 적은 전필 + 일반영역." },
  { id: "m-31-dsp", sem: "3학년 1학기", name: "디지털신호처리 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "중간", tracks: ["생산/품질", "신뢰성/전장"], prereqIds: ["m-22-sig"], tip: "공식선수: 신호및시스템. 다른 전필로 대체 가능." },
  { id: "m-31-ai", sem: "3학년 1학기", name: "인공지능 (26명: 전자공학을위한머신러닝)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 1, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "포털 25 교과과정조회: 전선 1학점 (25 ABEEK 이수체계도엔 전필 표기 · 2027-1 개설 학점/구분 사전 확인)." },
  { id: "m-31-optlab", sem: "3학년 1학기", name: "기초광학및실험 (26명: 기초광학실험) [실험1]", cat: "major", academicType: "majorElec", abeekCat: "major", isLab: true, credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "공정/설비"], prereqIds: [], tip: "ASML·LG이노텍 직결. 실험요건 충족 + 광학 연구실 발판." },
  { id: "m-31-ctrl", sem: "3학년 1학기", name: "자동제어", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "낮음", tracks: ["장비CS", "생산/품질", "공정/설비"], prereqIds: [], tip: "반도체 장비·생산설비 정밀 제어 직결." },
  { id: "m-31-rand", sem: "3학년 1학기", name: "랜덤프로세스", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "수율 산포·품질 통계 분석 이론 보강." },
  { id: "m-31-info", sem: "3학년 1학기", name: "정보이론", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE"], prereqIds: [], tip: "확률 기반 통신 기초." },
  { id: "m-31-int1", sem: "3학년 1학기", name: "AI융합전자연구실인턴십1 [26신설·참고]", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질"], prereqIds: [], is26New: true, tip: "26년 신설(25 교과과정조회 미수록). 25학번 인정 여부 확인 후 수강(안전교육 필수)." },

  // ---------- [3학년 2학기 — 공식 13과목 39학점 (전필5·설계6) + 26신설 인턴십2] ----------
  { id: "m-32-opto", sem: "3학년 2학기", name: "광전자공학 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "공정/설비"], prereqIds: [], tip: "전필 + 일반영역 + ASML 레이저 광원·광반도체 핵심." },
  { id: "m-32-dcomm2", sem: "3학년 2학기", name: "디지털통신시스템 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "rec", coding: "낮음", tracks: ["FAE"], prereqIds: [], tip: "HW·통신 전필 조합 포함(일반영역)." },
  { id: "m-32-net", sem: "3학년 2학기", name: "컴퓨터네트워크 [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "avoid", coding: "중간", tracks: ["SW/AI"], prereqIds: [], tip: "전필 풀 포함. 다른 전필로 대체 가능." },
  { id: "m-32-sp", sem: "3학년 2학기", name: "음성처리 (26명: AI융합음성처리) [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "전필 풀 포함(SW 비중 높음)." },
  { id: "m-32-av", sem: "3학년 2학기", name: "영상처리 (26명: AI융합영상처리) [전필·일반영역]", cat: "major", academicType: "majorReq", abeekCat: "major", isGenArea: true, credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "전필 풀 포함(SW 비중 높음)." },
  { id: "m-32-ec2", sem: "3학년 2학기", name: "전자회로2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "없음", tracks: ["장비CS", "신뢰성/전장", "FAE"], prereqIds: ["m-31-ec1"], tip: "공식선수: 전자회로1. 장비/전장 회로 트러블슈팅 핵심." },
  { id: "m-32-disp", sem: "3학년 2학기", name: "디스플레이공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "없음", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "OLED/LCD 패널 공정 및 TFT 실무." },
  { id: "m-32-em2", sem: "3학년 2학기", name: "전자기2", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["장비CS", "신뢰성/전장", "공정/설비"], prereqIds: ["m-31-em1"], tip: "공식선수: 전자기1. RF/EMC 평가 강점." },
  { id: "m-32-qdev", sem: "3학년 2학기", name: "양자전자소자공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "차세대 반도체·양자 소자 물리 심화." },
  { id: "m-32-emb", sem: "3학년 2학기", name: "임베디드시스템", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: [], tip: "MCU/임베디드 펌웨어 중심." },
  { id: "m-32-d2", sem: "3학년 2학기", name: "전자소자설계 (26통합: AI융합전자공학설계-반도체와임베디드시스템) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "2", credits: 3, priority: "must", coding: "중간", tracks: ["공정/설비", "장비CS", "신뢰성/전장"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점). HW 조합 1순위. 26년 설계 통합 명칭 주의." },
  { id: "m-32-d2-dc", sem: "3학년 2학기", name: "데이터통신설계 (26통합: AI융합전자공학설계-정보시스템과데이터통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "2", credits: 3, priority: "rec", coding: "중간", tracks: ["FAE", "신뢰성/전장"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점). 26년 정보시스템설계와 통합 개설." },
  { id: "m-32-d2-is", sem: "3학년 2학기", name: "정보시스템설계 (26통합: AI융합전자공학설계-정보시스템과데이터통신) [설계②]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 2, designCredits: 2, openTerm: "2", credits: 3, priority: "avoid", coding: "높음", tracks: ["SW/AI"], prereqIds: ["m-22-d1"], tip: "요소설계(설계 2학점) — SW 비중 높음. 26년 데이터통신설계와 통합." },
  { id: "m-32-int2", sem: "3학년 2학기", name: "AI융합전자연구실인턴십2 [26신설·참고]", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "must", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질"], prereqIds: [], is26New: true, tip: "26년 신설(25 교과과정조회 미수록). 25학번 인정 여부 확인 후 수강." },

  // ---------- [4학년 1학기 — 공식 11과목 31학점 (실험2·설계9)] ----------
  { id: "m-41-g1", sem: "4학년 1학기", name: "졸업연구및진로1", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 1, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "1학점 진로·졸업연구 과목." },
  { id: "m-41-specA", sem: "4학년 1학기", name: "전자정보통신공학특강A (26통합: AI융합전자공학특강)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "최신 산업 동향·특강 (26년 특강A·B 통합)." },
  { id: "m-41-rf", sem: "4학년 1학기", name: "초고주파공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["신뢰성/전장", "장비CS", "FAE"], prereqIds: [], tip: "계측기·방산·전장 RF 평가 강점." },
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
  { id: "m-42-ant", sem: "4학년 2학기", name: "안테나공학", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["신뢰성/전장", "FAE"], prereqIds: [], tip: "전자파/안테나 계측·EMC 직무 연계." },
  { id: "m-42-led", sem: "4학년 2학기", name: "LED공학 (26명: 차세대광반도체공학)", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["공정/설비", "장비CS"], prereqIds: [], tip: "화합물·광반도체 심화." },
  { id: "m-42-num", sem: "4학년 2학기", name: "수치해석", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "중간", tracks: ["공정/설비", "생산/품질"], prereqIds: [], tip: "공학 수치 시뮬레이션." },
  { id: "m-42-nextg", sem: "4학년 2학기", name: "차세대이동통신", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["FAE", "신뢰성/전장"], prereqIds: [], tip: "5G/6G 무선 계측 직무 연계." },
  { id: "m-42-optsys", sem: "4학년 2학기", name: "광통신시스템", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "없음", tracks: ["장비CS", "FAE"], prereqIds: [], tip: "광통신 시스템 심화." },
  { id: "m-42-dctrl", sem: "4학년 2학기", name: "디지털제어", cat: "major", academicType: "majorElec", abeekCat: "major", credits: 3, priority: "rec", coding: "낮음", tracks: ["장비CS", "생산/품질"], prereqIds: [], tip: "장비/설비 정밀 제어 심화." },
  { id: "m-42-kmooc", sem: "4학년 2학기", name: "K-MOOC:무선인터넷의이해", cat: "major", academicType: "majorElec", abeekCat: "major", openTerm: "both", credits: 1, priority: "rec", coding: "없음", tracks: ["공통"], prereqIds: [], tip: "전선 1학점 온라인 K-MOOC 교과목." },
  { id: "m-42-capB", sem: "4학년 2학기", name: "캡스톤디자인B (26명: AI융합캡스톤디자인B) [설계③]", cat: "major", academicType: "majorElec", abeekCat: "major", designStep: 3, designCredits: 3, openTerm: "2", credits: 3, priority: "rec", coding: "낮음", tracks: ["공정/설비", "장비CS", "신뢰성/전장", "생산/품질"], prereqIds: ["m-22-d1"], tip: "종합설계(3학점). A·B 동시 이수해도 최대 3학점만 인정." }
];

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

COURSES_25.forEach((c) => {
  c.openTerm = getCourseOpenTerm(c);
});

const SEJONG_COURSES = COURSES_25;