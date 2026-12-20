// ==========================================================
// Career & Academic OS (v8.0) 홈 브리핑 · 온보딩 · 3축 진단 · D-Day/달력 · 아카이브
//  - 4단계 온보딩 스텝퍼 · 4열 대칭 KPI · 나침반(카드중첩 제거) · 소거법 상태보존
//  - 동적 마감연도 추론 · 아카이브 실시간 정량도 린터 · 프로필 요약 필 동기화
// ==========================================================

const OFFICIAL_UPCOMING_DDAYS = [
  { title: "[세종대] 2026-2 기말 성적 열람 및 정정 (~01.02)", date: "2026-12-29", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" },
  { title: "[세종대] 2026-2 기말 성적 최종 마감 (~01.05)", date: "2027-01-03", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" },
  { title: "[ADsP 52회] 원서접수 (~01.29 · 2학년 즉시 응시)", date: "2027-01-25", url: "https://www.dataq.or.kr", internalTab: "os", internalSubTab: "roadmap", source: "데이터자격검정" },
  { title: "[SEMICON Korea 2027] 대학생 무료 사전등록 마감 (~02.05)", date: "2027-02-05", url: "https://www.semiconkorea.org/ko", internalTab: "activity", internalSubTab: "", source: "SEMI Korea" },
  { title: "[세종대] 2027-1학기 재학생 수강신청 (~02.18)", date: "2027-02-15", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator", source: "세종대 학사일정" },
  { title: "[SEMICON Korea 2027] 코엑스 박람회 · 현직자 멘토링 (~02.19)", date: "2027-02-17", url: "https://www.semiconkorea.org/ko", internalTab: "activity", internalSubTab: "", source: "SEMI Korea" },
  { title: "[세종대] 2027-1학기 개강 (2학년 시작)", date: "2027-03-02", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator", source: "세종대 학사일정" },
  { title: "[세종대] 2027-1학기 수강신청 확인 및 정정 (~03.08)", date: "2027-03-03", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" }
];

const _mkEv = (start, end, title, type, source, url, tab = "", sub = "") => ({
  start, end: end || start, title, type, source, url, internalTab: tab, internalSubTab: sub
});
const _SJ_URL = "https://www.sejong.ac.kr/kor/academics/schedule.do";

const CALENDAR_OFFICIAL_EVENTS = [
  _mkEv("2026-12-15", "2026-12-21", "[세종대] 2026-2 기말고사 및 수업결손 보충", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2026-12-22", "2026-12-28", "[세종대] 2026-2 기말고사 성적 입력", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2026-12-22", "2026-12-22", "[세종대] 동계방학 시작 및 계절학기 개강", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2026-12-29", "2027-01-02", "[세종대] 2026-2 기말 성적 열람 및 정정 (~01.02)", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-01-03", "2027-01-05", "[세종대] 2026-2 기말고사 성적 마감 (~01.05)", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-01-26", "2027-02-01", "[세종대] 2027-1학기 휴·복학 신청 (~02.01)", "sejong", "세종대 학사일정", _SJ_URL, "academy", "grad"),
  _mkEv("2027-02-15", "2027-02-18", "[세종대] 2027-1학기 재학생 수강신청 (~02.18)", "sejong", "세종대 학사일정", _SJ_URL, "academy", "simulator"),
  _mkEv("2027-02-22", "2027-02-25", "[세종대] 2027-1학기 등록기간", "sejong", "세종대 학사일정", _SJ_URL),
  _mkEv("2027-03-02", "2027-03-02", "[세종대] 2027-1학기 개강", "sejong", "세종대 학사일정", _SJ_URL, "academy", "simulator"),
  _mkEv("2027-03-03", "2027-03-08", "[세종대] 1학기 수강신청 확인 및 변경 (정정)", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-03-24", "2027-03-26", "[세종대] 1학기 수강신청 과목 철회 (W)", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-04-20", "2027-04-26", "[세종대] 1학기 중간고사", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-05-01", "2027-05-01", "[세종대] 창립 87주년 기념휴일", "sejong", "세종대 학사일정", _SJ_URL),
  _mkEv("2027-05-04", "2027-05-08", "[세종대] 1학기 중간고사 성적 열람 및 정정", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-05-31", "2027-06-03", "[세종대] 하계 계절학기 수강신청", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-06-07", "2027-06-28", "[세종대] 1학기 강의평가", "sejong", "세종대 학사일정", _SJ_URL),
  _mkEv("2027-06-15", "2027-06-21", "[세종대] 1학기 기말고사 및 수업결손 보충", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-06-22", "2027-06-22", "[세종대] 하계방학 시작 및 계절학기 개강", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-06-28", "2027-07-02", "[세종대] 1학기 기말고사 성적 열람 및 정정", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-07-03", "2027-07-05", "[세종대] 1학기 기말고사 성적 마감", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-08-10", "2027-08-17", "[세종대] 2학기 재학생 수강신청", "sejong", "세종대 학사일정", _SJ_URL, "academy", "simulator"),
  _mkEv("2027-08-23", "2027-08-26", "[세종대] 2학기 등록기간", "sejong", "세종대 학사일정", _SJ_URL),
  _mkEv("2027-09-01", "2027-09-01", "[세종대] 2학기 개강", "sejong", "세종대 학사일정", _SJ_URL, "academy", "simulator"),
  _mkEv("2027-09-02", "2027-09-07", "[세종대] 2학기 수강신청 확인 및 변경", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-09-22", "2027-09-24", "[세종대] 2학기 수강신청 과목 철회", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-10-19", "2027-10-25", "[세종대] 2학기 중간고사", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-11-30", "2027-12-02", "[세종대] 동계 계절학기 수강신청", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-12-14", "2027-12-20", "[세종대] 2학기 기말고사 및 수업결손 보충", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),
  _mkEv("2027-12-21", "2027-12-21", "[세종대] 동계방학 시작 및 계절학기 개강", "sejong", "세종대 학사일정", _SJ_URL, "academy", "courses"),

  _mkEv("2027-02-05", "2027-02-05", "[SEMICON Korea 2027] 대학생 무료 사전등록 마감", "exam", "SEMI Korea", "https://www.semiconkorea.org/ko", "activity"),
  _mkEv("2027-02-17", "2027-02-19", "[SEMICON Korea 2027] 코엑스 박람회 · 현직자 멘토링", "exam", "SEMI Korea", "https://www.semiconkorea.org/ko", "activity"),

  _mkEv("2027-01-12", "2027-01-19", "[한능검 82회] 원서접수", "exam", "국사편찬위원회", "https://historyexam.go.kr", "os", "roadmap"),
  _mkEv("2027-02-13", "2027-02-13", "[한능검 82회] 시험일 (토)", "exam", "국사편찬위원회", "https://historyexam.go.kr", "os", "roadmap"),
  _mkEv("2027-01-25", "2027-01-29", "[ADsP 52회] 원서접수 (2학년 추천)", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-02-27", "2027-02-27", "[ADsP 52회] 시험일 (토)", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-02-01", "2027-02-05", "[SQLD 64회] 원서접수", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-03-13", "2027-03-13", "[SQLD 64회] 시험일 (토)", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-04-12", "2027-04-16", "[ADsP 53회] 원서접수", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-05-15", "2027-05-15", "[ADsP 53회] 시험일 (토)", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-04-20", "2027-04-27", "[한능검 83회] 원서접수", "exam", "국사편찬위원회", "https://historyexam.go.kr", "os", "roadmap"),
  _mkEv("2027-05-23", "2027-05-23", "[한능검 83회] 시험일 (일)", "exam", "국사편찬위원회", "https://historyexam.go.kr", "os", "roadmap"),
  _mkEv("2027-07-06", "2027-07-13", "[한능검 84회] 원서접수", "exam", "국사편찬위원회", "https://historyexam.go.kr", "os", "roadmap"),
  _mkEv("2027-08-07", "2027-08-07", "[한능검 84회] 시험일 (토)", "exam", "국사편찬위원회", "https://historyexam.go.kr", "os", "roadmap"),
  _mkEv("2027-07-12", "2027-07-16", "[ADsP 54회] 원서접수", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-08-14", "2027-08-14", "[ADsP 54회] 시험일 (토)", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-09-27", "2027-10-01", "[ADsP 55회] 원서접수", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),
  _mkEv("2027-10-31", "2027-10-31", "[ADsP 55회] 시험일 (일)", "exam", "데이터자격검정", "https://www.dataq.or.kr", "os", "roadmap"),

  _mkEv("2027-01-18", "2027-01-21", "[Q-Net] 기사 1회 필기 접수", "exam", "큐넷(Q-Net)", "https://www.q-net.or.kr", "os", "roadmap"),
  _mkEv("2027-02-12", "2027-03-02", "[Q-Net] 기사 1회 필기시험 기간", "exam", "큐넷(Q-Net)", "https://www.q-net.or.kr", "os", "roadmap"),
  _mkEv("2027-04-12", "2027-04-15", "[Q-Net] 기사 2회 필기 접수", "exam", "큐넷(Q-Net)", "https://www.q-net.or.kr", "os", "roadmap"),
  _mkEv("2027-05-07", "2027-05-26", "[Q-Net] 기사 2회 필기시험 기간", "exam", "큐넷(Q-Net)", "https://www.q-net.or.kr", "os", "roadmap"),
  _mkEv("2027-07-20", "2027-07-23", "[Q-Net] 기사 3회 필기 접수", "exam", "큐넷(Q-Net)", "https://www.q-net.or.kr", "os", "roadmap"),
  _mkEv("2027-08-13", "2027-09-01", "[Q-Net] 기사 3회 필기시험 기간", "exam", "큐넷(Q-Net)", "https://www.q-net.or.kr", "os", "roadmap"),
  _mkEv("2027-01-25", "2027-01-28", "[KCA] 정보통신·무선설비기사 1회 접수", "exam", "KCA 자격검정", "https://www.cq.or.kr", "os", "roadmap"),
  _mkEv("2027-05-10", "2027-05-14", "[KCA] 정보통신·무선설비기사 2회 접수", "exam", "KCA 자격검정", "https://www.cq.or.kr", "os", "roadmap"),
  _mkEv("2027-08-30", "2027-09-02", "[KCA] 정보통신·무선설비기사 4회 접수", "exam", "KCA 자격검정", "https://www.cq.or.kr", "os", "roadmap")
];

const LEGACY_SAMPLE_DDAY_SIGNATURES = [
  "2학년 1학기 개강 (HW 과목 세팅)|2027-03-02",
  "여름방학 반도체 공정실습 / OPIc 목표|2027-07-01"
];

const TAB_LABEL_MAP = {
  os: "🏠 홈", "os:compass": "🧭 나침반", "os:roadmap": "✅ 로드맵",
  explore: "🧭 진로탐색", "explore:diag": "🎯 진단·소거법", "explore:jobs": "🗺️ 직무지도",
  "explore:compare": "⚖️ 기업·밸류체인", "explore:labs": "🔬 연구실",
  academy: "🎓 학사", "academy:grad": "📊 졸업·GPA", "academy:courses": "📚 교과목",
  "academy:simulator": "🗓️ 시뮬레이터", "academy:labs": "🔬 연구실",
  "academy:compare": "⚖️ 기업·밸류체인", "academy:jobs": "🗺️ 직무지도",
  activity: "📢 공고허브", roadmap: "✅ 로드맵", ai: "🤖 AI스튜디오"
};

const LANG_TTL_REGEX = /(opic|오픽|toeic|토익|토스|토익스피킹|teps|텝스|toefl|토플|ielts)/i;

let calViewState = { year: new Date().getFullYear(), month: new Date().getMonth() + 1, selectedDate: "", filter: "all" };
let lastRenderedCalEvents = [];
let lastCompassActions = [];

function calcSejongGpaPct(gpaVal) {
  const n = Number(gpaVal);
  return Number.isFinite(n) && n > 0 ? ((n * 10) + 55).toFixed(1) : "";
}

function cleanMetricText(raw = "") {
  return String(raw || "").replace(/\s*\([^)]*\)/g, "").trim();
}

function expandSubjectTokens(rawSubjects = "") {
  const tokens = [];
  String(rawSubjects || "").split(",").forEach((chunk) => {
    const clean = chunk.replace(/\([^)]*\)/g, "").trim();
    if (!clean) return;
    if (clean.includes("/")) { clean.split("/").forEach((part) => { if (part.trim()) tokens.push(part.trim()); }); return; }
    const dotMatch = clean.match(/^(.+?)1·2$/);
    if (dotMatch) { tokens.push(`${dotMatch[1]}1`, `${dotMatch[1]}2`); return; }
    tokens.push(clean);
  });
  return tokens;
}

function getJobCourseReadiness(job) {
  if (!job?.subjects || typeof getAllCourses !== "function" || typeof getCourseGradesMap !== "function") {
    return { total: 0, earned: [], planned: [], missing: [] };
  }
  const allCourses = getAllCourses(), grades = getCourseGradesMap();
  const norm = (s) => String(s || "").replace(/\([^)]*\)/g, "").replace(/\s+/g, "").toLowerCase();
  const aliasMap = { "전자기1": "전자기학1", "전자기2": "전자기학2", "반도체공학": "고급물리전자" };
  const courseEntries = allCourses.map((c) => {
    const short = c.name.split(" [")[0].split(" (")[0];
    return { id: c.id, short, normName: norm(short), grade: grades[c.id] || "" };
  });
  const earned = [], planned = [], missing = [], seenIds = new Set();
  expandSubjectTokens(job.subjects).forEach((tok) => {
    const tNorm = norm(tok), altNorm = norm(aliasMap[tok] || "");
    const found = courseEntries.find((ce) => ce.normName === tNorm || (altNorm && ce.normName === altNorm))
      || courseEntries.find((ce) => tNorm.length >= 3 && ce.normName.startsWith(tNorm));
    if (!found || seenIds.has(found.id)) return;
    seenIds.add(found.id);
    if (typeof isGradeEarned === "function" && isGradeEarned(found.grade)) earned.push(found.short);
    else if (found.grade === "PLAN") planned.push(found.short);
    else missing.push(found.short);
  });
  return { total: earned.length + planned.length + missing.length, earned, planned, missing };
}
window.getJobCourseReadiness = getJobCourseReadiness;

function lintEngineeringText(text = "", tools = []) {
  const s = String(text || "").trim();
  const clichés = ["열심히", "최선을 다", "노력했", "많은 것을 배", "뜻깊은", "성장할 수 있", "소통을 통해 해결"];
  const foundCliches = clichés.filter((c) => s.includes(c));
  const hasMetric = /(\d+(?:\.\d+)?\s*(?:%|배|명|건|회|시간|일|주|점|점수|mv|v|ma|a|hz|khz|mhz|ghz|db|dbm|℃|°c|nm|um|μm|mm|ms|us|ns|ω|ohm|cpk|ppm|원|만원))/i.test(s);
  const hasTool = (Array.isArray(tools) && tools.length > 0) || /(오실로스코프|멀티미터|dmm|spice|ltspice|pspice|matlab|labview|minitab|jmp|excel|엑셀|vna|스펙트럼|클린룸|프로브|plc|8d|fmea|데이터시트|sem|ppt|보고서)/i.test(s);
  const hasCause = /(원인|규명|검증|비교|개선|절감|단축|도출|설득|조율|분석|측정|해결|파악|달성)/.test(s);

  let score = 20;
  if (s.length >= 20) score += 10;
  if (hasMetric) score += 30;
  if (hasTool) score += 25;
  if (hasCause) score += 15;
  score -= foundCliches.length * 12;
  score = Math.max(0, Math.min(100, score));

  const tips = [];
  if (!hasMetric) tips.push("정량 수치·단위 추가 권장 (예: 오차 5% 이내, 3명 멘토링, 20% 단축)");
  if (!hasTool) tips.push("사용 계측기·툴·문서 형식 명시 권장 (예: 오실로스코프, Excel, 8D)");
  if (foundCliches.length) tips.push(`추상 표현 대체 권장: "${foundCliches.slice(0, 2).join('", "')}"`);
  return { score, hasMetric, hasTool, hasCause, foundCliches, tips };
}
window.lintEngineeringText = lintEngineeringText;

function updateArchiveLiveLint() {
  const box = document.getElementById("arc-live-lint");
  if (!box) return;
  const t = (document.getElementById("arc-title")?.value || "").trim();
  const d = (document.getElementById("arc-detail")?.value || "").trim();
  if (!t && !d) { box.style.display = "none"; return; }
  const lint = lintEngineeringText(`${t} ${d}`);
  box.style.display = "block";
  box.className = `lint-feedback-box ${lint.score >= 70 ? "good" : (lint.score >= 45 ? "" : "warn")}`;
  box.innerHTML = `<strong>📏 정량도 ${lint.score}/100</strong> (수치 ${lint.hasMetric ? "✅" : "⬜"} · 툴/문서 ${lint.hasTool ? "✅" : "⬜"} · 원인/결과 ${lint.hasCause ? "✅" : "⬜"})${lint.tips.length ? ` — 💡 ${escapeHTML(lint.tips[0])}` : " — ✅ 우수한 실무 증거 문장"}`;
}

function getExploreVotes() {
  const p = readJson(KEYS.profile, {});
  return (p && typeof p.exploreVotes === "object" && p.exploreVotes && !Array.isArray(p.exploreVotes)) ? p.exploreVotes : {};
}
window.getExploreVotes = getExploreVotes;

function setExploreVote(trackId, status) {
  const p = readJson(KEYS.profile, {});
  const votes = { ...getExploreVotes() };
  if (votes[trackId] === status) delete votes[trackId];
  else votes[trackId] = status;
  writeJson(KEYS.profile, { ...(p && typeof p === "object" ? p : {}), exploreVotes: votes });
  renderExploreBoard2nd();
  renderStageCompass();
  runDiagnosis();
  renderOnboardingGuide();
  if (typeof renderSimulator === "function") renderSimulator();
}

function refreshProfileHeaderSummary() {
  const gpa = (parseFloat(document.getElementById("gpa")?.value) || 3.5).toFixed(2);
  const grade = document.getElementById("grade")?.value || "2";
  const coding = document.getElementById("codingPref")?.value || "low";
  const math = document.getElementById("mathPref")?.value || "low";
  const work = document.getElementById("workStyle")?.value || "people";
  const cTxt = coding === "low" ? "코딩❌" : (coding === "mid" ? "코딩🟡" : "코딩💻");
  const mTxt = math === "low" ? "수학📉" : (math === "mid" ? "수학🟡" : "수학📐");
  const wTxt = work === "people" ? "소통🤝" : (work === "field" ? "현장🏭" : "설계🖥️");
  setText("hero-profile-text", `전자공학 ${grade}학년 · ${gpa} · ${cTxt} · ${mTxt} · ${wTxt}`);
  const cFull = coding === "low" ? "코딩 비선호" : (coding === "mid" ? "파이썬 기초" : "SW/설계 선호");
  const mFull = math === "low" ? "수학 최소화" : (math === "mid" ? "기초 수식" : "심화 수식");
  const wFull = work === "people" ? "소통·기획·영업" : (work === "field" ? "현장·장비" : "사무·설계");
  setText("explore-pref-summary", `${cFull} · ${mFull} · ${wFull} · ${grade}학년 (학점 ${gpa})`);
}
window.refreshProfileHeaderSummary = refreshProfileHeaderSummary;

function toggleOnboardingCollapse() {
  const p = readJson(KEYS.profile, {});
  const ui = { ...(p?._uiPrefs || {}) };
  ui.onbCollapsed = !ui.onbCollapsed;
  writeJson(KEYS.profile, { ...(p && typeof p === "object" ? p : {}), _uiPrefs: ui });
  renderOnboardingGuide();
}

function renderOnboardingGuide() {
  const box = document.getElementById("onboarding-guide-bar");
  if (!box) return;
  const p = readJson(KEYS.profile, {});
  const collapsed = !!p?._uiPrefs?.onbCollapsed;
  const s = typeof computeAcademicStats === "function" ? computeAcademicStats() : null;
  const votedCnt = Object.keys(getExploreVotes()).length;
  const arcCnt = (readJson(KEYS.archive, []) || []).length;
  const trCnt = Object.keys(readJson(KEYS.appTracker, {}) || {}).length;

  const s1Done = !!(p && p.codingPref && p.mathPref && p.workStyle);
  const s2Done = !!(s && (s.takenCourses.length > 0 || s.plannedCourses.length > 0));
  const s3Done = votedCnt >= 2;
  const s4Done = arcCnt > 0 || trCnt > 0;
  const doneCnt = [s1Done, s2Done, s3Done, s4Done].filter(Boolean).length;

  if (collapsed) {
    box.innerHTML = `<div class="onboarding-card" style="padding:10px 16px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;"><span style="font-size:0.82rem; font-weight:700;">🚀 퀵 스타트 진행률 <span class="tag green">${doneCnt}/4 완료</span></span><button type="button" class="btn-sub" style="padding:4px 10px; font-size:0.74rem;" onclick="toggleOnboardingCollapse()">가이드 펼치기</button></div>`;
    return;
  }

  const steps = [
    { done: s1Done, title: "성향·학점 확인", sub: "코딩·수학·소통 3축", fn: "openProfileModal()" },
    { done: s2Done, title: "성적·표준과목 입력", sub: s2Done ? `${s.takenCourses.length}과목 반영됨` : "1학년 33학점 1클릭", fn: "navigateToAppSection('academy','courses')" },
    { done: s3Done, title: "직무 소거법 평가", sub: `${votedCnt}/6개 관심·제외`, fn: "navigateToAppSection('explore','diag')" },
    { done: s4Done, title: "2학년 공고·경험 기록", sub: "실습/행사 저장", fn: "navigateToAppSection('activity')" }
  ];

  box.innerHTML = `
    <div class="onboarding-card">
      <div class="onb-head">
        <div>
          <span class="onb-title">🚀 30초 시작 가이드</span>
          <span class="tag ${doneCnt === 4 ? "green" : "purple"}" style="margin-left:6px;">${doneCnt} / 4 완료</span>
        </div>
        <button type="button" class="btn-sub" style="padding:4px 10px; font-size:0.74rem;" onclick="toggleOnboardingCollapse()">접기</button>
      </div>
      <div class="onb-steps">
        ${steps.map((st, idx) => `
          <button type="button" class="onb-step ${st.done ? "done" : ""}" onclick="${st.fn}">
            <span class="onb-num">${st.done ? "✓" : idx + 1}</span>
            <div>
              <div class="onb-step-label">${escapeHTML(st.title)}</div>
              <div class="onb-step-sub">${escapeHTML(st.sub)}</div>
            </div>
          </button>`).join("")}
      </div>
    </div>`;
}
window.renderOnboardingGuide = renderOnboardingGuide;

function _computeLanguageTtlInfo(item) {
  if (!item) return null;
  const hay = `${item.title || ""} ${item.detail || ""}`;
  if (!LANG_TTL_REGEX.test(hay)) return null;
  const src = `${item.date || ""} ${item.detail || ""}`;
  let y = 0, m = 0, d = 1;
  const fullM = src.match(/(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/);
  if (fullM) { y = Number(fullM[1]); m = Number(fullM[2]); d = Number(fullM[3]); }
  else {
    const ymM = src.match(/(20\d{2})[-./](0[1-9]|1[0-2])(?![-./\d])/);
    if (!ymM) return null;
    y = Number(ymM[1]); m = Number(ymM[2]); d = 1;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const expYear = y + 2;
  const expDay = (m === 2 && d === 29) ? 28 : d;
  const expYmd = `${expYear}-${String(m).padStart(2, "0")}-${String(expDay).padStart(2, "0")}`;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const remDays = Math.round((new Date(expYmd + "T00:00:00") - today) / 86400000);
  return { acquiredYmd: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, expYmd, remDays };
}

function _getSejongExamPeriods() {
  return CALENDAR_OFFICIAL_EVENTS.filter((e) => e.type === "sejong" && /(중간고사|기말고사)/.test(e.title) && !/성적/.test(e.title));
}

function findExamPeriodConflict(ev) {
  if (!ev || ev.type !== "exam" || !/시험/.test(ev.title || "")) return "";
  const evS = new Date(ev.start + "T00:00:00").getTime();
  const evE = new Date((ev.end || ev.start) + "T00:00:00").getTime();
  const padMs = 5 * 86400000;
  for (const p of _getSejongExamPeriods()) {
    const pS = new Date(p.start + "T00:00:00").getTime() - padMs;
    const pE = new Date((p.end || p.start) + "T00:00:00").getTime() + padMs;
    if (evS <= pE && evE >= pS) {
      const shortP = p.title.replace("[세종대] ", "").replace(" 및 수업결손 보충", "");
      return `${shortP}(${p.start.slice(5)}~${p.end.slice(5)}) 인접 — 방학 회차 권장`;
    }
  }
  return "";
}

function _buildCalendarGoldenTimeHtml() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const bmCount = (readJson(KEYS.labBookmarks, []) || []).length;
  const breaks = [
    { name: "하계방학", date: `${today.getFullYear()}-06-22` },
    { name: "동계방학", date: `${today.getFullYear()}-12-21` },
    { name: "하계방학", date: `${today.getFullYear() + 1}-06-22` }
  ];
  const nextBreak = breaks
    .map((b) => ({ ...b, diff: Math.round((new Date(b.date + "T00:00:00") - today) / 86400000) }))
    .filter((b) => b.diff >= 0).sort((a, b) => a.diff - b.diff)[0];

  if (nextBreak && nextBreak.diff >= 15 && nextBreak.diff <= 55) {
    return `<div class="info-box" style="margin:0 0 10px; font-size:0.79rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;"><span>🔔 <strong>${escapeHTML(nextBreak.name)} D-${nextBreak.diff} 골든타임:</strong> 학부연구생 컨택 · KANC/IDEC 무료 실습 접수 적기입니다.</span><button type="button" class="btn-sub btn-preset" style="padding:3px 8px; font-size:0.73rem;" onclick="closeDdayCalendarModal(); navigateToAppSection('explore','labs');">🔬 연구실(${bmCount}) ↗</button></div>`;
  }
  const m = today.getMonth() + 1;
  if (m === 12 || m === 1 || m === 2 || m === 7 || m === 8) {
    return `<div class="info-box" style="margin:0 0 10px; font-size:0.79rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;"><span>⚡ <strong>방학 골든타임:</strong> SEMICON 무료등록(~2/5) · ADsP · 2-1 수강신청 TOP 10을 점검하세요.</span><button type="button" class="btn-sub btn-preset" style="padding:3px 8px; font-size:0.73rem;" onclick="closeDdayCalendarModal(); navigateToAppSection('academy','simulator');">🗓️ 시뮬레이터 ↗</button></div>`;
  }
  return "";
}

function handleCompassAction(idx) {
  const act = lastCompassActions[Number(idx)];
  if (!act) return;
  if (act.tab) navigateToAppSection(act.tab, act.sub || "");
  else if (act.focusId) document.getElementById(act.focusId)?.focus();
}

function renderStageCompass() {
  const box = document.getElementById("os-stage-compass");
  if (!box) return;
  const grade = document.getElementById("grade")?.value || "2";
  const english = document.getElementById("english")?.value || "none";
  const s = typeof computeAcademicStats === "function" ? computeAcademicStats() : null;
  const totalEarned = s ? s.totalEarned : 0;
  const gpaVal = (s && s.overallGradedCr > 0) ? s.overallGpa : (parseFloat(document.getElementById("gpa")?.value) || 3.5);
  const archiveList = readJson(KEYS.archive, []) || [];
  const votes = getExploreVotes();
  const votedCnt = Object.keys(votes).length;
  const likedTracks = Object.entries(votes).filter(([, v]) => v === "like").map(([k]) => k);
  const bmCount = (readJson(KEYS.labBookmarks, []) || []).length;
  const langArc = archiveList.map((a) => ({ item: a, ttl: _computeLanguageTtlInfo(a) })).find((x) => x.ttl);

  const indOpen = totalEarned >= 65 || grade === "3" || grade === "4";
  const engOpen = totalEarned >= 95 || grade === "4";

  const axGpa = Math.min(100, Math.round((gpaVal / 3.7) * 100));
  const axLang = english === "ih" ? 100 : (english === "im" ? 65 : (s?.meta?.certEng ? 50 : 15));
  const axDir = Math.min(100, Math.round((votedCnt / 6) * 70) + (likedTracks.length > 0 ? 30 : 0));
  const axExp = Math.min(100, archiveList.length * 25 + (readJson(KEYS.starVault, []) || []).length * 15);
  const axNet = Math.min(100, bmCount * 20 + Object.keys(readJson(KEYS.appTracker, {}) || {}).length * 15);

  const actions = [];
  if (votedCnt < 3) actions.push({ icon: "🎯", title: "6대 직무군 맛보기 & 소거법 체크", desc: `현재 ${votedCnt}/6개 평가 — 싫은 직무부터 ❌ 제외해 진로 압축`, btn: "탐색 보드 ↗", tab: "explore", sub: "diag" });
  if (gpaVal < 3.5) actions.push({ icon: "📈", title: `GPA ${gpaVal.toFixed(2)} → 3.50+ 반등 설계`, desc: "2026-2 성적 확정 후 재수강 ROI + 저수학 고효율 전필 배치", btn: "시뮬레이터 ↗", tab: "academy", sub: "simulator" });
  if (grade === "2") actions.push({ icon: "🏟️", title: "방학 무료 실전 체험 (SEMICON · KSIA · KANC)", desc: "SEMICON Korea 2027(~2/5 무료) + 한국반도체아카데미 무료 온라인", btn: "도전 공고 ↗", tab: "activity", sub: "" });
  if (english === "none" && !(s?.meta?.certEng)) actions.push({ icon: "🌐", title: "영어졸업인증 선취득 + 어학 TTL 설계", desc: "2027 영어졸업인증 영구 확보 → 2028 하반기 공채용 OPIc IH 갱신", btn: "로드맵 ↗", tab: "os", sub: "roadmap" });
  if (archiveList.length < 2) actions.push({ icon: "🗂️", title: "수업·실험·행사 경험 첫 기록 남기기", desc: "작은 실험/참관도 정량 수치로 쌓아두면 연구실 1-Page CV 완성", btn: "아카이브 입력", focusId: "arc-title" });
  lastCompassActions = actions.slice(0, 3);

  const axes = [
    { label: "학점(3.5+)", val: axGpa },
    { label: "어학·인증", val: axLang },
    { label: "진로 압축", val: axDir },
    { label: "실습·경험", val: axExp },
    { label: "기업·연구실", val: axNet }
  ];

  const ttlGuide = langArc
    ? `등록 어학 만료: <strong>${escapeHTML(langArc.ttl.expYmd)}</strong> (${langArc.ttl.remDays >= 0 ? `D-${langArc.ttl.remDays}` : "만료"})`
    : (grade === "2"
      ? `<strong>어학 2년 TTL:</strong> 2027 취득 시 <strong>영어졸업인증 영구 인정</strong> (2029 공채용은 <strong>2028 하반기 갱신</strong> 최적)`
      : `<strong>어학 2년 TTL:</strong> 2029 상·하반기 공채 전체 커버를 위해 유효기간 2년 내 OPIc IH / 토스 AL 확보`);

  box.innerHTML = `
    <div class="gate-pill-row">
      <span class="tag green">✅ 지금 OPEN: ADsP · 한능검 · KANC · KSIA · SEMICON</span>
      <span class="tag ${indOpen ? "green" : "orange"}">${indOpen ? "✅ OPEN" : "🔒 2028 해금(65학점+)"}: 산업기사</span>
      <span class="tag ${engOpen ? "green" : "neutral"}">${engOpen ? "✅ OPEN" : "🔒 2029 해금(4학년)"}: 기사</span>
    </div>
    <div class="compass-grid">
      <div class="compass-panel">
        <div class="compass-subhdr"><span>📊 5축 취업 준비도</span><small>${totalEarned}/130학점 · ${grade}학년</small></div>
        <div class="axis-bars">
          ${axes.map((a) => `
            <div class="axis-row">
              <span class="axis-lbl">${escapeHTML(a.label)}</span>
              <div class="axis-track"><div class="axis-fill ${a.val >= 70 ? "good" : (a.val < 35 ? "low" : "")}" style="width:${a.val}%;"></div></div>
              <span class="axis-num">${a.val}%</span>
            </div>`).join("")}
        </div>
        <div class="compass-ttl-note">⏰ ${ttlGuide}</div>
      </div>

      <div class="compass-panel">
        <div class="compass-subhdr"><span>⚡ 지금 가장 효율 높은 액션 TOP 3</span><small>${grade}학년 우선순위</small></div>
        <div class="compass-action-list">
          ${lastCompassActions.map((ac, idx) => `
            <div class="compass-action-item">
              <div style="flex:1; min-width:0;">
                <div class="compass-act-title">${ac.icon} ${escapeHTML(ac.title)}</div>
                <div class="compass-act-desc">${escapeHTML(ac.desc)}</div>
              </div>
              <button type="button" class="btn-sub btn-preset" style="padding:4px 9px; font-size:0.73rem;" data-act-idx="${idx}" onclick="handleCompassAction(this.dataset.actIdx)">${escapeHTML(ac.btn)}</button>
            </div>`).join("")}
        </div>
      </div>
    </div>`;
}
window.renderStageCompass = renderStageCompass;

function _renderDots(score, max = 5) {
  const n = Math.max(1, Math.min(max, Number(score) || 1));
  return "●".repeat(n) + "○".repeat(max - n);
}

function renderExploreBoard2nd() {
  const box = document.getElementById("os-explore-board");
  if (!box || typeof EXPLORE_TRACKS_2ND === "undefined") return;

  // 열려 있던 카드 상세 아코디언 상태 보존
  const openTrackIds = new Set(
    Array.from(box.querySelectorAll(".explore-track-card .et-details[open]"))
      .map((d) => d.dataset.trackId)
      .filter(Boolean)
  );
  const outerDet = box.querySelector(".explore-board-card > details");
  const outerOpen = outerDet ? outerDet.open : true;

  const votes = getExploreVotes();
  const likedCnt = Object.values(votes).filter((v) => v === "like").length;
  const skippedCnt = Object.values(votes).filter((v) => v === "skip").length;

  const cardsHtml = EXPLORE_TRACKS_2ND.map((t) => {
    const v = votes[t.id] || "";
    const stateCls = v === "like" ? "vote-like" : (v === "skip" ? "vote-skip" : (v === "hold" ? "vote-hold" : ""));
    const isDetOpen = openTrackIds.has(t.id) ? "open" : "";
    return `
      <div class="explore-track-card ${stateCls}">
        <div class="et-head">
          <div>
            <div class="et-title">${escapeHTML(t.title)}</div>
            <div class="et-tagline">${escapeHTML(t.tagline)}</div>
          </div>
          <div class="et-vote-group">
            <button type="button" class="et-vote-btn ${v === "like" ? "active-like" : ""}" data-id="${escapeHTML(t.id)}" onclick="setExploreVote(this.dataset.id, 'like')" title="관심 직무군으로 설정 (진단·수강 가점)">❤️ 관심</button>
            <button type="button" class="et-vote-btn ${v === "hold" ? "active-hold" : ""}" data-id="${escapeHTML(t.id)}" onclick="setExploreVote(this.dataset.id, 'hold')">🤔 보류</button>
            <button type="button" class="et-vote-btn ${v === "skip" ? "active-skip" : ""}" data-id="${escapeHTML(t.id)}" onclick="setExploreVote(this.dataset.id, 'skip')" title="관심 없음(소거)">❌ 제외</button>
          </div>
        </div>
        <div class="et-meters">
          <span class="et-meter">📉 수학부담 <strong>${_renderDots(t.mathScore)}</strong></span>
          <span class="et-meter">💻 코딩부담 <strong>${_renderDots(t.codingScore)}</strong></span>
          <span class="et-meter">🤝 문과·소통 <strong>${_renderDots(t.peopleScore)}</strong></span>
        </div>
        <details class="et-details" data-track-id="${escapeHTML(t.id)}" ${isDetOpen}>
          <summary>🔍 하루 일과 · 찰떡/주의 성향 · 2학년 1주 맛보기 미션</summary>
          <div class="et-detail-body">
            <div><strong>🕒 실제 하루 일과:</strong><ul>${t.dayInLife.map((d) => `<li>${escapeHTML(d)}</li>`).join("")}</ul></div>
            <div style="margin-top:6px;"><strong>✅ 잘 맞는 성향:</strong> ${escapeHTML(t.fitIf)}</div>
            <div style="margin-top:4px;"><strong>⚠️ 안 맞을 수 있는 경우:</strong> ${escapeHTML(t.avoidIf)}</div>
            <div class="info-box ok" style="margin:8px 0 6px; padding:8px 10px; font-size:0.79rem;"><strong>🧪 2학년 1주 체험 미션:</strong> ${escapeHTML(t.tryMission2nd)}</div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:0.77rem;">
              <span style="color:var(--muted);"><strong>대표 기업:</strong> ${escapeHTML(t.keyCompanies)}</span>
              <button type="button" class="btn-sub" style="padding:3px 9px; font-size:0.73rem;" onclick="navigateToAppSection('explore','jobs')">🗺️ 세부 직무 ↗</button>
            </div>
          </div>
        </details>
      </div>`;
  }).join("");

  box.innerHTML = `
    <div class="card explore-board-card">
      <details ${outerOpen ? "open" : ""}>
        <summary class="explore-board-summary">
          <div>
            <h2 style="display:inline;">🎯 6대 유망 직무군 맛보기 &amp; 소거법 보드</h2>
            <span class="tag purple" style="margin-left:6px;">❤️ 관심 ${likedCnt} · ❌ 소거 ${skippedCnt} / 6</span>
          </div>
          <span style="font-size:0.77rem; color:var(--muted); font-weight:700;">관심/제외 선택 시 아래 TOP 5 진단 · 수강 TOP 10 즉시 반영</span>
        </summary>
        <p class="subtext" style="margin:8px 0 12px;">아직 진로를 정하지 못했어도 <strong>"싫은 분야(❌ 제외)"</strong>부터 걸러내고 <strong>"알아볼 분야(❤️ 관심)"</strong> 2~3개를 선택해 보세요.</p>
        <div class="explore-track-grid">${cardsHtml}</div>
      </details>
    </div>`;
}
window.renderExploreBoard2nd = renderExploreBoard2nd;

function renderTab1KpiBar() {
  const bar = document.getElementById("os-kpi-bar");
  if (!bar) return;

  const hasAc = typeof computeAcademicStats === "function" && typeof GRAD_RULES_ACADEMIC_25 !== "undefined";
  const s = hasAc ? computeAcademicStats() : null;
  const totalTarget = hasAc ? GRAD_RULES_ACADEMIC_25.total : 130;
  const ab = typeof GRAD_RULES_ABEEK_25 !== "undefined" ? GRAD_RULES_ABEEK_25 : { ge: 14, msc: 27, major: 45, genArea: 24, design: 9, labCount: 1 };

  let abMet = 0;
  if (s) {
    if (s.abeekGeEarned >= ab.ge) abMet++;
    if (s.abeekMscEarned >= ab.msc) abMet++;
    if (s.abeekMajorEarned >= ab.major) abMet++;
    if (s.genAreaEarned >= ab.genArea) abMet++;
    if (s.designEarned >= ab.design) abMet++;
    if (s.labEarned >= ab.labCount) abMet++;
  }

  const profGpaNum = parseFloat(document.getElementById("gpa")?.value) || 3.5;
  const hasCalcGpa = !!(s && s.overallGradedCr > 0);
  const gpaNum = hasCalcGpa ? s.overallGpa : profGpaNum;
  const gpaVal = gpaNum.toFixed(2);
  const pctStr = calcSejongGpaPct(gpaNum);

  const ddays = readJson(KEYS.dday, []);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upcoming = (Array.isArray(ddays) ? ddays : [])
    .map((d) => ({ ...d, diff: Math.round((new Date(d.date + "T00:00:00") - today) / 86400000) }))
    .filter((d) => Number.isFinite(d.diff))
    .sort((a, b) => a.diff - b.diff);
  const nextDday = upcoming.find((d) => d.diff >= 0);
  const ddayVal = nextDday ? (nextDday.diff === 0 ? "D-DAY" : `D-${nextDday.diff}`) : (upcoming.length ? "예정 없음" : "일정 없음");
  const ddaySub = nextDday ? `${nextDday.title}` : "달력에서 일정 추가";
  const ddayCls = nextDday && nextDday.diff <= 14 ? "k-red" : "k-orange";

  const trackerObj = readJson(KEYS.appTracker, {});
  const trackedCnt = trackerObj && typeof trackerObj === "object" ? Object.values(trackerObj).filter((e) => e && e.status).length : 0;
  const archiveCnt = (readJson(KEYS.archive, []) || []).length;
  const likedCnt = Object.values(getExploreVotes()).filter((v) => v === "like").length;

  const acCls = !s ? "k-purple" : (s.totalEarned >= totalTarget ? "k-green" : "k-purple");
  const abCls = !s ? "" : (s.dangerAlerts.length ? "k-red" : (s.certPassedCount >= 2 && abMet >= 6 ? "k-green" : ""));

  bar.innerHTML = [
    `<button type="button" class="os-kpi-card ${acCls}" onclick="navigateToAppSection('academy','grad')"><span class="os-kpi-label"><span>🎓 졸업학점 · 평점</span><span>↗</span></span><strong class="os-kpi-val">${s ? s.totalEarned : 0}/${totalTarget} · ${escapeHTML(gpaVal)}</strong><span class="os-kpi-sub">${hasCalcGpa ? `예정 ${s.totalWithPlan}학점 · 백분율 ${pctStr}점` : `백분율 ${pctStr}점 · 성적 입력 대기`}</span></button>`,
    `<button type="button" class="os-kpi-card ${abCls}" onclick="navigateToAppSection('academy','grad')"><span class="os-kpi-label"><span>🛡️ 졸업인증 · ABEEK</span><span>↗</span></span><strong class="os-kpi-val">인증 ${s ? s.certPassedCount : 0}/2 · ${abMet}/6</strong><span class="os-kpi-sub">${s && s.dangerAlerts.length ? `🚨 위반경고 ${s.dangerAlerts.length}건 확인` : `전필 ${s ? s.majorReqEarned : 0}/33 · 전선 ${s ? s.majorElecEarned : 0}/39`}</span></button>`,
    `<button type="button" class="os-kpi-card ${ddayCls}" onclick="openDdayCalendarModal()"><span class="os-kpi-label"><span>⏳ 임박 D-Day · 달력</span><span>📅</span></span><strong class="os-kpi-val">${escapeHTML(ddayVal)}</strong><span class="os-kpi-sub">${escapeHTML(ddaySub)}</span></button>`,
    `<button type="button" class="os-kpi-card k-green" onclick="navigateToAppSection('explore','diag')"><span class="os-kpi-label"><span>🧭 진로 · 경험 · 공고</span><span>↗</span></span><strong class="os-kpi-val">관심 ${likedCnt} · 경험 ${archiveCnt}</strong><span class="os-kpi-sub">추적 공고 ${trackedCnt}건 · 직무/기업 탐색</span></button>`
  ].join("");

  renderStageCompass();
  renderExploreBoard2nd();
}
window.renderTab1KpiBar = renderTab1KpiBar;

function saveProfile() {
  const prev = readJson(KEYS.profile, {});
  writeJson(KEYS.profile, {
    ...(prev && typeof prev === "object" ? prev : {}),
    major: document.getElementById("major").value,
    gpa: document.getElementById("gpa").value,
    codingPref: document.getElementById("codingPref").value,
    mathPref: document.getElementById("mathPref")?.value || "low",
    workStyle: document.getElementById("workStyle").value,
    english: document.getElementById("english").value,
    grade: document.getElementById("grade").value,
    exps: Array.from(document.querySelectorAll(".exp-check:checked")).map((el) => el.value),
    exploreVotes: getExploreVotes()
  });
  setText("save-status", "✓ 저장 완료");
  refreshProfileHeaderSummary();
}

function loadProfile() {
  const p = readJson(KEYS.profile, null);
  if (!p) return;
  ["major", "gpa", "codingPref", "mathPref", "workStyle", "english", "grade"].forEach((id) => {
    const el = document.getElementById(id);
    if (el && p[id]) el.value = p[id];
  });
  if (Array.isArray(p.exps)) {
    document.querySelectorAll(".exp-check").forEach((cb) => { cb.checked = p.exps.includes(cb.value); });
  }
  refreshProfileHeaderSummary();
}

function runDiagnosis() {
  saveProfile();
  renderTab1KpiBar();
  const gpa = parseFloat(document.getElementById("gpa").value) || 3.5;
  const codingPref = document.getElementById("codingPref").value;
  const mathPref = document.getElementById("mathPref")?.value || "low";
  const workStyle = document.getElementById("workStyle").value;
  const english = document.getElementById("english").value;
  const grade = document.getElementById("grade").value;
  const exps = Array.from(document.querySelectorAll(".exp-check:checked")).map((el) => el.value);
  const archiveCount = readJson(KEYS.archive, []).length;
  const votes = getExploreVotes();

  const scored = JOBS.map((job) => {
    let score = 46;
    const reasons = [], gaps = [];
    const dom = job.domain || "hw_test";
    const mLvl = job.mathLevel || "mid";

    if (codingPref === "low") {
      if (job.codingLevel === "low") { score += 20; reasons.push("코딩 부담 거의 없음"); }
      else if (job.codingLevel === "mid") { score -= 10; gaps.push("파이썬·데이터/툴 활용 역량 필요"); }
      else { score -= 34; gaps.push(job.id.startsWith("ic-") ? "Verilog·회로설계 코딩 비중 높음" : "C/C++ 개발 핵심이라 비선호 시 부담"); }
    } else if (codingPref === "mid") {
      if (job.codingLevel === "mid") { score += 20; reasons.push("파이썬/툴 활용 강점 적합"); }
      else if (job.codingLevel === "low") { score += 14; reasons.push("데이터 역량을 현장·분석 강점으로 활용"); }
      else { score -= 6; gaps.push("C/C++ 또는 HDL 심화 구현 보강 필요"); }
    } else {
      if (job.codingLevel === "high") { score += 26; reasons.push("SW/설계 개발 역량 극대화"); }
      else if (job.codingLevel === "mid") { score += 16; }
    }

    if (mathPref === "low") {
      if (mLvl === "low") { score += 20; reasons.push("수학·수식 부담 낮음"); }
      else if (mLvl === "mid") { score += 4; }
      else { score -= 22; gaps.push("전자기·반도체물리 등 수식 심화 비중이 높아 체감 난도 주의"); }
      if (job.bizFit === "high") { score += 9; reasons.push("문과형 소통·조율·문서 강점 활용"); }
    } else if (mathPref === "mid") {
      if (mLvl === "mid" || mLvl === "low") score += 10;
      else score -= 6;
    } else {
      if (mLvl === "high") { score += 18; reasons.push("전공 수학·물리 심화 역량 활용"); }
    }

    if (workStyle === job.workStyle) {
      score += 18;
      reasons.push(workStyle === "people" ? "소통·기획·영업·조율 중심" : (workStyle === "field" ? "현장·실물·장비 중심" : "설계·개발·분석 환경"));
    }

    const grpVote = job.exploreGroup ? votes[job.exploreGroup] : "";
    if (grpVote === "like") { score += 14; reasons.push("❤️ 내 관심 직무군"); }
    else if (grpVote === "skip") { score -= 24; }

    if (gpa >= job.minGpa + 0.3) score += 5;
    else if (gpa < job.minGpa) { score -= 7; gaps.push(`안정적 서류 통과를 위해 학점 ${(job.minGpa + 0.1).toFixed(1)} 이상 목표`); }

    const needsHighEng = dom === "fae" || job.id === "semi-cs" || job.id === "biz-cqe" || job.id === "biz-scm";
    if (english === "ih") { score += needsHighEng ? 9 : 4; reasons.push("우수한 영어 회화 보유"); }
    else if (english === "im" && dom === "public") score += 2;
    else gaps.push(needsHighEng ? "소통·외국계 직무 특성상 OPIc IH~AL 권장 (2027 졸업인증 → 2028말 공채 갱신)" : (dom === "public" ? "공기업·공공 직무는 토익 850+ 및 자격증 가점 필수" : "대기업 서류 방어용 OPIc IH / 토스 AL 권장"));

    if (dom === "semi_fab" && exps.includes("fab")) { score += 5; reasons.push("반도체 공정실습 보유"); }
    else if (dom === "semi_fab" && grade !== "2") gaps.push("KANC·나노종합기술원·IDEC 공정실습 수료 권장");
    if ((dom === "hw_test" || dom === "fae" || dom === "semi_eq") && exps.includes("hw")) { score += 5; reasons.push("계측기/회로 실습 보유"); }
    if ((dom === "mfg" || dom === "ict" || dom === "public") && exps.includes("cert")) { score += 5; reasons.push("자격증 스펙 보유"); }

    const cr = getJobCourseReadiness(job);
    if (cr.total > 0 && cr.earned.length > 0) {
      score += Math.min(4, Math.round((cr.earned.length / cr.total) * 4));
      reasons.push(`추천 과목 ${cr.earned.length}/${cr.total} 이수`);
    }
    if (exps.includes("intern")) { score += 6; reasons.push("현장실습/인턴 보유"); }
    else if (exps.includes("lab")) { score += 4; reasons.push("학부연구생 경험 보유"); }
    else if (dom !== "public") gaps.push(grade === "2" ? "2학년 방학 무료 실습(KANC/KSIA)·전시회 참관 후 3학년 연구실/인턴 진입" : "인턴·현장실습 또는 학부연구생 실무 검증 보강 필요");

    if (archiveCount >= 3) score += 2;
    return { ...job, score: Math.max(15, Math.min(99, score)), reasons, gaps, cr };
  }).sort((a, b) => b.score - a.score);

  const diagEl = document.getElementById("diagnosis-result");
  if (diagEl) {
    diagEl.innerHTML = `<div class="card"><div class="card-head"><h2>📊 3축(코딩·수학·소통) 맞춤 직무 진단 TOP 5</h2><span class="tag neutral">전체 ${JOBS.length}직무 중 실시간 계산</span></div>` +
      scored.slice(0, 5).map((job, idx) => {
        const cr = job.cr || { total: 0, earned: [], planned: [], missing: [] };
        const crLine = cr.total > 0
          ? `<br/><strong>✅ 과목 매칭도:</strong> 이수 ${cr.earned.length}/${cr.total}${cr.planned.length ? ` (예정 +${cr.planned.length})` : ""}${cr.missing.length ? ` · 미계획: ${escapeHTML(cr.missing.slice(0, 3).join(", "))}` : " · 모두 준비됨"}`
          : "";
        return `
        <div class="job-card">
          <div class="job-header">
            <div><div class="job-category">추천 ${idx + 1}순위 • ${escapeHTML(job.category)}</div><div class="job-title">${escapeHTML(job.title)}</div></div>
            <div class="match-score ${job.score >= 80 ? "high" : ""}">적합도 ${job.score}%</div>
          </div>
          <p class="job-summary-text" style="margin-top:7px;">${escapeHTML(job.summary)}</p>
          <div class="metrics">
            <div class="metric-item" title="${escapeHTML(job.codingLabel)}">코딩 부담<strong>${escapeHTML(cleanMetricText(job.codingLabel))}</strong></div>
            <div class="metric-item" title="${escapeHTML(job.mathLabel || "")}">수학·수식 부담<strong>${escapeHTML(cleanMetricText(job.mathLabel || "중간"))}</strong></div>
            <div class="metric-item" title="${escapeHTML(job.bachelorFriendly)}">학사 진입<strong>${escapeHTML(cleanMetricText(job.bachelorFriendly))}</strong></div>
          </div>
          <div class="info-box"><strong>🏢 현실 도전 기업:</strong> ${escapeHTML(job.companies)}<br/><strong>📚 추천 핵심 과목:</strong> ${escapeHTML(job.subjects)}${crLine}${job.reasons.length ? `<br/><strong>💡 강점:</strong> ${escapeHTML(job.reasons.join(" · "))}` : ""}</div>
          ${job.gaps.length ? `<div class="info-box gap"><strong>⚡ 보완 과제(Gap):</strong><ul>${job.gaps.map((g) => `<li>${escapeHTML(g)}</li>`).join("")}</ul></div>` : ""}
        </div>`;
      }).join("") + `</div>`;
  }
  if (typeof renderActivities === "function" && typeof allActivities !== "undefined" && allActivities.length) renderActivities();
  notifyAiContextUpdated();
}

function initOfficialDdays() {
  const raw = localStorage.getItem(KEYS.dday);
  const cur = readJson(KEYS.dday, []);
  const list = Array.isArray(cur) ? cur : [];
  const hadLegacy = list.some((d) => LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`));
  if (raw !== null && list.length > 0 && !hadLegacy) return;

  const cleaned = list.filter((d) => !LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`));
  const existingKeys = new Set(cleaned.map((d) => `${d.title}|${d.date}`));
  const todayStr = new Date().toISOString().slice(0, 10);
  let seq = Date.now();
  OFFICIAL_UPCOMING_DDAYS.forEach((od) => {
    if (od.date >= todayStr && !existingKeys.has(`${od.title}|${od.date}`)) cleaned.push({ id: seq++, ...od });
  });
  cleaned.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, cleaned);
}

function syncOfficialDdays() {
  const cur = readJson(KEYS.dday, []);
  const list = (Array.isArray(cur) ? cur : []).filter((d) => !LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`));
  const todayStr = new Date().toISOString().slice(0, 10);
  let added = 0, updated = 0, seq = Date.now();

  OFFICIAL_UPCOMING_DDAYS.forEach((od) => {
    const match = list.find((d) => d.title === od.title && d.date === od.date);
    if (match) {
      if (!match.url || !match.internalTab) {
        Object.assign(match, { url: od.url, internalTab: od.internalTab, internalSubTab: od.internalSubTab, source: od.source });
        updated++;
      }
    } else if (od.date >= todayStr) {
      list.push({ id: seq++, ...od });
      added++;
    }
  });
  list.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, list);
  renderDdays();
  notifyAiContextUpdated();
  alert(added || updated
    ? `실제 공식 학사·SEMICON·ADsP 일정 ${added}건 추가${updated ? ` · 링크 ${updated}건 보강` : ""} 완료!`
    : "이미 최신 공식 일정이 모두 등록되어 있습니다.");
}

function addDdayEntry(title, date, opts = {}) {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle || !date) return false;
  const list = readJson(KEYS.dday, []);
  if (list.some((d) => d.title === cleanTitle && d.date === date)) return "dup";
  const cleanUrl = opts.url ? safeUrl(opts.url) : "";
  list.push({
    id: Date.now(), title: cleanTitle, date, url: cleanUrl,
    internalTab: opts.internalTab || "", internalSubTab: opts.internalSubTab || "", source: opts.source || ""
  });
  list.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, list);
  renderDdays();
  notifyAiContextUpdated();
  return true;
}

function addDday() {
  const title = (document.getElementById("dday-title")?.value || "").trim();
  const date = document.getElementById("dday-date")?.value;
  const rawTab = document.getElementById("dday-tab-link")?.value || "";
  const rawUrl = (document.getElementById("dday-url")?.value || "").trim();
  if (!title || !date) { alert("일정명과 날짜를 모두 입력해 주세요."); return; }
  const cleanUrl = rawUrl ? safeUrl(rawUrl) : "";
  if (rawUrl && !cleanUrl) { alert("원본 URL은 https:// 또는 http:// 로 시작해야 합니다."); return; }
  const [internalTab, internalSubTab] = rawTab.split(":");
  addDdayEntry(title, date, { url: cleanUrl, internalTab: internalTab || "", internalSubTab: internalSubTab || "" });
  document.getElementById("dday-title").value = "";
  if (document.getElementById("dday-url")) document.getElementById("dday-url").value = "";
}

function deleteDday(id) {
  writeJson(KEYS.dday, readJson(KEYS.dday, []).filter((x) => x.id !== id));
  renderDdays();
  if (document.getElementById("dday-calendar-modal")?.style.display === "flex") renderDdayCalendarModal();
  notifyAiContextUpdated();
}

function handleDdayClick(id) {
  const item = readJson(KEYS.dday, []).find((x) => Number(x.id) === Number(id));
  if (!item) return;
  if (item.internalTab && typeof navigateToAppSection === "function") {
    closeDdayCalendarModal();
    navigateToAppSection(item.internalTab, item.internalSubTab || "");
    return;
  }
  const href = safeUrl(item.url);
  if (href) window.open(href, "_blank", "noopener,noreferrer");
}

function renderDdays() {
  const box = document.getElementById("dday-list");
  if (!box) return;
  const list = readJson(KEYS.dday, []);
  if (!Array.isArray(list) || !list.length) {
    box.innerHTML = `<p class="subtext" style="margin:0;">등록된 일정이 없습니다. 상단 <strong>[🔄 공식]</strong>으로 학사·SEMICON·ADsP 일정을 불러오세요.</p>`;
    renderTab1KpiBar();
    return;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  box.innerHTML = list.map((item) => {
    const diff = Math.round((new Date(item.date + "T00:00:00") - today) / 86400000);
    const badge = diff === 0 ? "D-DAY" : (diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`);
    const cls = diff < 0 ? "past" : (diff <= 14 ? "urgent" : "");
    const href = safeUrl(item.url);
    const tabKey = item.internalSubTab ? `${item.internalTab}:${item.internalSubTab}` : item.internalTab;
    const tabLabel = TAB_LABEL_MAP[tabKey] || "";
    const clickable = !!(item.internalTab || href);
    return `
      <div class="dday-item ${clickable ? "is-clickable" : ""}">
        <button type="button" class="dday-main-btn" data-id="${Number(item.id)}" onclick="handleDdayClick(Number(this.dataset.id))" ${clickable ? "" : "disabled"} title="${tabLabel ? `${tabLabel} 탭으로 이동` : (href ? "공식 사이트 열기" : "")}">
          <div class="dday-title-line">${escapeHTML(item.title)}</div>
          <div class="dday-meta-row"><small>${escapeHTML(item.date)}</small>${tabLabel ? `<span class="dday-chip-tab">${escapeHTML(tabLabel)} ↗</span>` : ""}</div>
        </button>
        <div class="dday-actions">
          ${href ? `<a class="dday-ext-link" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer" title="${escapeHTML(item.source || "원본 사이트")} 열기">공식 ↗</a>` : ""}
          <span class="dday-badge ${cls}">${badge}</span>
          <button type="button" class="btn-del" data-id="${Number(item.id)}" onclick="deleteDday(Number(this.dataset.id))" title="삭제">✕</button>
        </div>
      </div>`;
  }).join("");
  renderTab1KpiBar();
}

function formatYmd(y, m, d) { return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; }

function parseDeadlineDate(str) {
  if (!str) return "";
  const s = String(str).trim();
  if (/(?:게시|보도)\s*20\d{2}/.test(s) && !/(?:~|마감)/.test(s)) return "";
  const m1 = s.match(/(?:~|마감\s*)?(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m1) return `${m1[1]}-${String(m1[2]).padStart(2, "0")}-${String(m1[3]).padStart(2, "0")}`;
  const m2 = s.match(/(?:~|마감\s*)(\d{1,2})[월.-/]\s*(\d{1,2})[일]?/);
  if (m2) {
    const mNum = parseInt(m2[1], 10), dNum = parseInt(m2[2], 10);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      const now = new Date();
      const curYear = now.getFullYear(), curMonth = now.getMonth() + 1;
      let year = curYear;
      if (mNum - curMonth < -5) year = curYear + 1;
      else if (mNum - curMonth > 7) year = curYear - 1;
      return `${year}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
    }
  }
  return "";
}

function getAllCalendarEvents() {
  const events = [], ddayKeys = new Set(), seenTrackerKeys = new Set();
  const grade = document.getElementById("grade")?.value || "2";

  (readJson(KEYS.dday, []) || []).forEach((d) => {
    if (!d?.date) return;
    ddayKeys.add(`${d.title}|${d.date}`);
    events.push({ start: d.date, end: d.date, title: d.title, type: "dday", typeLabel: "내 D-Day", source: d.source || "저장된 일정", url: safeUrl(d.url), internalTab: d.internalTab || "", internalSubTab: d.internalSubTab || "", inDday: true });
  });

  CALENDAR_OFFICIAL_EVENTS.forEach((ev) => {
    if (ddayKeys.has(`${ev.title}|${ev.start}`)) return;
    const conflictNote = findExamPeriodConflict(ev);
    const isSeniorCert = ev.type === "exam" && /기사/.test(ev.title) && grade === "2";
    const gateNote = isSeniorCert ? "🔒 4학년(2029) 응시 참고" : (ev.type === "exam" && /(ADsP|한능검|SEMICON)/.test(ev.title) ? "✅ 2학년 가능" : "");
    events.push({ ...ev, typeLabel: ev.type === "sejong" ? "세종대 학사" : "자격·행사", conflictNote, gateNote, url: safeUrl(ev.url), inDday: false });
  });

  (readJson(KEYS.archive, []) || []).forEach((arc) => {
    const ttl = _computeLanguageTtlInfo(arc);
    if (!ttl) return;
    const ttlTitle = `[어학만료·2년TTL] ${arc.title} (취득 ${ttl.acquiredYmd})`;
    if (ddayKeys.has(`${ttlTitle}|${ttl.expYmd}`)) return;
    events.push({ start: ttl.expYmd, end: ttl.expYmd, title: ttlTitle, type: "exam", typeLabel: "어학 만료", source: "아카이브 TTL", url: "", internalTab: "os", internalSubTab: "", inDday: false, conflictNote: ttl.remDays <= 180 ? "만료 임박 — 공채 전 재응시 검토" : "" });
  });

  const trackerObj = readJson(KEYS.appTracker, {});
  if (trackerObj && typeof trackerObj === "object") {
    Object.values(trackerObj).forEach((tr) => {
      if (!tr?.deadlineDate) return;
      const key = `${tr.title || tr.source}|${tr.deadlineDate}`;
      seenTrackerKeys.add(key);
      events.push({ start: tr.deadlineDate, end: tr.deadlineDate, title: `[추적마감·${tr.status || "관심"}] ${tr.title || tr.source || "공고"}`, type: "tracker", typeLabel: "추적 마감", source: tr.source || "트래커", url: safeUrl(tr.url), internalTab: "activity", internalSubTab: "", inDday: ddayKeys.has(`[${tr.status || "마감"}] ${String(tr.title || "").slice(0, 32)}|${tr.deadlineDate}`) });
    });
  }

  const livePool = typeof allActivities !== "undefined" && Array.isArray(allActivities) ? allActivities : [];
  livePool.forEach((act) => {
    if (!act?.deadline) return;
    const ymd = parseDeadlineDate(act.deadline);
    if (!ymd) return;
    const key = `${act.title || act.source}|${ymd}`;
    if (seenTrackerKeys.has(key)) return;
    seenTrackerKeys.add(key);
    events.push({ start: ymd, end: ymd, title: `[마감·${act.source || "공고"}] ${act.title}`, type: "tracker", typeLabel: "공고 마감", source: act.source || "공고 허브", url: safeUrl(act.url), internalTab: "activity", internalSubTab: "", inDday: ddayKeys.has(`[마감] ${String(act.title || "").slice(0, 32)}|${ymd}`) });
  });

  return events.sort((a, b) => a.start.localeCompare(b.start));
}

function openDdayCalendarModal(yearArg, monthArg) {
  const modal = document.getElementById("dday-calendar-modal");
  if (!modal) return;
  const now = new Date();
  if (yearArg && monthArg) { calViewState.year = Number(yearArg); calViewState.month = Number(monthArg); }
  else { calViewState.year = now.getFullYear(); calViewState.month = now.getMonth() + 1; calViewState.selectedDate = ""; }
  modal.style.display = "flex";
  renderDdayCalendarModal();
}

function closeDdayCalendarModal() {
  const modal = document.getElementById("dday-calendar-modal");
  if (modal) modal.style.display = "none";
}

function shiftCalendarMonth(delta) {
  let y = calViewState.year, m = calViewState.month + delta;
  if (m < 1) { y -= 1; m = 12; } else if (m > 12) { y += 1; m = 1; }
  calViewState.year = y; calViewState.month = m; calViewState.selectedDate = "";
  renderDdayCalendarModal();
}

function jumpCalendarYm(ymStr) {
  const [y, m] = String(ymStr || "").split("-").map(Number);
  if (!y || !m) return;
  calViewState.year = y; calViewState.month = m; calViewState.selectedDate = "";
  renderDdayCalendarModal();
}

function resetCalendarToToday() {
  const now = new Date();
  calViewState.year = now.getFullYear(); calViewState.month = now.getMonth() + 1;
  calViewState.selectedDate = formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  renderDdayCalendarModal();
}

function selectCalendarDate(dateStr) {
  calViewState.selectedDate = calViewState.selectedDate === dateStr ? "" : dateStr;
  renderDdayCalendarModal();
}

function setCalendarFilter(filterType) {
  calViewState.filter = filterType || "all";
  renderDdayCalendarModal();
}

function addCalendarEventToDday(evIdx) {
  const ev = lastRenderedCalEvents[Number(evIdx)];
  if (!ev) return;
  const res = addDdayEntry(ev.title, ev.start, { url: ev.url || "", internalTab: ev.internalTab || "", internalSubTab: ev.internalSubTab || "", source: ev.source || "" });
  if (res === "dup") alert("이미 내 D-Day에 등록된 일정입니다.");
  renderDdayCalendarModal();
}

function jumpCalendarEventTab(evIdx) {
  const ev = lastRenderedCalEvents[Number(evIdx)];
  if (!ev) return;
  if (ev.internalTab && typeof navigateToAppSection === "function") { closeDdayCalendarModal(); navigateToAppSection(ev.internalTab, ev.internalSubTab || ""); }
  else if (ev.url) window.open(ev.url, "_blank", "noopener,noreferrer");
}

function renderDdayCalendarModal() {
  const grid = document.getElementById("cal-grid-body");
  const detailBox = document.getElementById("cal-detail-box");
  const ymSelect = document.getElementById("cal-ym-select");
  if (!grid || !detailBox) return;

  const { year, month, selectedDate, filter } = calViewState;
  const now = new Date(), todayYmd = formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const rawAllEvents = getAllCalendarEvents();

  if (ymSelect) {
    const maxEvYear = rawAllEvents.reduce((mx, e) => Math.max(mx, Number((e.end || e.start || "2027").slice(0, 4)) || 2027), 2027);
    const endYear = Math.min(2030, Math.max(2027, maxEvYear));
    const ymOpts = [];
    for (let y = 2026; y <= endYear; y++) {
      const mStart = y === 2026 ? 12 : 1;
      for (let m = mStart; m <= 12; m++) {
        const val = `${y}-${String(m).padStart(2, "0")}`;
        ymOpts.push(`<option value="${val}" ${y === year && m === month ? "selected" : ""}>${y}년 ${m}월</option>`);
      }
    }
    const curVal = `${year}-${String(month).padStart(2, "0")}`;
    if (!ymOpts.some((o) => o.includes(`"${curVal}"`))) ymOpts.unshift(`<option value="${curVal}" selected>${year}년 ${month}월</option>`);
    ymSelect.innerHTML = ymOpts.join("");
  }

  document.querySelectorAll("#cal-filter-bar .cal-filter-btn").forEach((b) => { b.classList.toggle("active", b.dataset.filter === filter); });

  const allEvents = rawAllEvents.filter((ev) => filter === "all" || ev.type === filter);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = new Date(year, month - 1, 1).getDay();
  const monthStart = formatYmd(year, month, 1), monthEnd = formatYmd(year, month, daysInMonth);
  const monthEvents = allEvents.filter((ev) => ev.end >= monthStart && ev.start <= monthEnd);

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(`<div class="cal-day-cell empty"></div>`);
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = formatYmd(year, month, d);
    const dayEvs = monthEvents.filter((ev) => ev.start <= ymd && ymd <= ev.end);
    const isToday = ymd === todayYmd, isSelected = ymd === selectedDate;
    const pills = dayEvs.slice(0, 2).map((ev) => `<span class="cal-ev-pill ev-${escapeHTML(ev.type)}" title="${escapeHTML(ev.conflictNote ? `${ev.title} (⚠️ ${ev.conflictNote})` : ev.title)}">${ev.conflictNote ? "⚠ " : ""}${escapeHTML(ev.title)}</span>`).join("");
    const more = dayEvs.length > 2 ? `<span class="cal-ev-more">+${dayEvs.length - 2}건</span>` : "";
    cells.push(`<button type="button" class="cal-day-cell ${isToday ? "today" : ""} ${isSelected ? "selected" : ""} ${dayEvs.length ? "has-ev" : ""}" data-date="${ymd}" onclick="selectCalendarDate(this.dataset.date)"><span class="cal-day-num">${d}</span><div class="cal-ev-stack">${pills}${more}</div></button>`);
  }
  grid.innerHTML = cells.join("");

  const activeList = selectedDate ? monthEvents.filter((ev) => ev.start <= selectedDate && selectedDate <= ev.end) : monthEvents;
  lastRenderedCalEvents = activeList;

  const listTitle = selectedDate
    ? `<span>📌 ${selectedDate} 일정 (${activeList.length}건)</span><button type="button" class="btn-sub" style="padding:2px 8px; font-size:0.72rem;" onclick="selectCalendarDate('')">월 전체</button>`
    : `<span>📆 ${year}년 ${month}월 전체 일정 (${activeList.length}건)</span>`;

  detailBox.innerHTML = `${_buildCalendarGoldenTimeHtml()}<div class="cal-detail-head">${listTitle}</div>` +
    (activeList.length ? `<div class="cal-detail-list">${activeList.map((ev, idx) => {
      const periodText = ev.start === ev.end ? ev.start : `${ev.start} ~ ${ev.end}`;
      const tabKey = ev.internalSubTab ? `${ev.internalTab}:${ev.internalSubTab}` : ev.internalTab;
      const tabLabel = TAB_LABEL_MAP[tabKey] || "";
      return `
        <div class="cal-detail-item ev-${escapeHTML(ev.type)}">
          <div class="cal-detail-info">
            <div class="tags" style="margin:0 0 3px;">
              <span class="cal-type-badge ev-${escapeHTML(ev.type)}">${escapeHTML(ev.typeLabel)}</span>
              <span class="tag neutral">${escapeHTML(periodText)}</span>
              ${ev.gateNote ? `<span class="tag ${ev.gateNote.startsWith("✅") ? "green" : "orange"}">${escapeHTML(ev.gateNote)}</span>` : ""}
              ${ev.conflictNote ? `<span class="tag red">⚠️ ${escapeHTML(ev.conflictNote)}</span>` : ""}
            </div>
            <div style="font-weight:800; font-size:0.85rem; color:var(--text); word-break:keep-all;">${escapeHTML(ev.title)}</div>
          </div>
          <div class="cal-detail-actions">
            ${tabLabel ? `<button type="button" class="btn-sub" style="padding:4px 8px; font-size:0.73rem;" data-ev-idx="${idx}" onclick="jumpCalendarEventTab(this.dataset.evIdx)">${escapeHTML(tabLabel)} ↗</button>` : ""}
            ${ev.url ? `<a class="dday-ext-link" href="${escapeHTML(ev.url)}" target="_blank" rel="noopener noreferrer">공식 ↗</a>` : ""}
            ${ev.inDday ? `<span class="tag green">등록됨</span>` : `<button type="button" class="btn-sub btn-preset" style="padding:4px 8px; font-size:0.73rem;" data-ev-idx="${idx}" onclick="addCalendarEventToDday(this.dataset.evIdx)">+ D-Day</button>`}
          </div>
        </div>`;
    }).join("")}</div>` : `<p class="subtext" style="margin:6px 0 0;">해당 기간에 등록된 일정이 없습니다.</p>`);
}

function addArchiveItem() {
  const category = document.getElementById("arc-cat").value;
  const date = (document.getElementById("arc-date").value || "").trim() || "진행중";
  const title = (document.getElementById("arc-title").value || "").trim();
  const detail = (document.getElementById("arc-detail").value || "").trim();
  if (!title) { alert("활동/경험 제목을 입력해 주세요."); return; }
  const list = readJson(KEYS.archive, []);
  list.unshift({ id: Date.now(), category, date, title, detail });
  writeJson(KEYS.archive, list);
  document.getElementById("arc-title").value = "";
  document.getElementById("arc-detail").value = "";
  updateArchiveLiveLint();
  renderArchive();
  runDiagnosis();
}

function deleteArchiveItem(id) {
  writeJson(KEYS.archive, readJson(KEYS.archive, []).filter((x) => String(x.id) !== String(id)));
  renderArchive();
  runDiagnosis();
}

function openStarVaultForArchive(arcId) {
  const vault = readJson(KEYS.starVault, []);
  const linked = vault.find((v) => String(v.sourceArchiveId) === String(arcId));
  switchTab("ai", document.getElementById("btn-tab-ai"));
  if (linked && typeof window.openStarEditModal === "function") window.openStarEditModal(linked.id);
  else document.getElementById("star-vault-card")?.scrollIntoView({ behavior: "smooth" });
}

function renderArchive() {
  const list = readJson(KEYS.archive, []);
  const vault = readJson(KEYS.starVault, []);
  setText("archive-count", `${list.length}건 기록됨`);
  const box = document.getElementById("archive-list");
  if (!box) return;
  if (!list.length) {
    box.innerHTML = `<p class="subtext" style="margin:0;">아직 기록된 경험이 없습니다. 방학 전시회(SEMICON)·무료 온라인 강좌·실험 계측 기록부터 1줄씩 쌓아두세요.</p>`;
    renderTab1KpiBar();
    return;
  }
  box.innerHTML = list.map((item) => {
    const linkedCnt = vault.filter((v) => String(v.sourceArchiveId) === String(item.id)).length;
    const ttl = _computeLanguageTtlInfo(item);
    const ttlBadge = ttl
      ? (ttl.remDays < 0
        ? `<span class="tag red">⏰ 만료됨 (${escapeHTML(ttl.expYmd)})</span>`
        : (ttl.remDays <= 180
          ? `<span class="tag orange">⏰ 유효 ~${escapeHTML(ttl.expYmd)} (D-${ttl.remDays})</span>`
          : `<span class="tag green">✅ 유효 ~${escapeHTML(ttl.expYmd)}</span>`))
      : "";
    const toolsBadges = Array.isArray(item.tools) && item.tools.length
      ? item.tools.slice(0, 5).map((t) => `<span class="tag neutral">🔧 ${escapeHTML(t)}</span>`).join("")
      : "";
    const lint = lintEngineeringText(`${item.title} ${item.detail || ""}`, item.tools || []);
    const lintBadge = `<span class="tag ${lint.score >= 70 ? "green" : (lint.score >= 45 ? "orange" : "neutral")}" title="${escapeHTML(lint.tips.join(" / ") || "정량·툴 증거 우수")}">정량도 ${lint.score}점</span>`;
    return `
      <div class="archive-item">
        <div style="flex:1;">
          <div class="tags" style="margin:0 0 4px;">
            <span class="tag purple">${escapeHTML(item.category)}</span>
            <span class="tag">${escapeHTML(item.date)}</span>
            ${lintBadge}
            ${ttlBadge}
            ${toolsBadges}
            ${linkedCnt > 0 ? `<button type="button" class="archive-star-link" data-id="${escapeHTML(item.id)}" onclick="openStarVaultForArchive(this.dataset.id)">✍️ STAR 초안 ${linkedCnt}건</button>` : ""}
          </div>
          <div style="font-weight:800; font-size:0.93rem;">${escapeHTML(item.title)}</div>
          ${item.detail ? `<div class="item-detail-sub">${escapeHTML(item.detail)}</div>` : ""}
          ${lint.tips.length && lint.score < 70 ? `<div style="font-size:0.74rem; color:var(--muted); margin-top:3px;">💡 ${escapeHTML(lint.tips[0])}</div>` : ""}
        </div>
        <button type="button" class="btn-del" data-id="${escapeHTML(item.id)}" onclick="deleteArchiveItem(this.dataset.id)">✕</button>
      </div>`;
  }).join("");
  renderTab1KpiBar();
}