// ==========================================================
// Career & Academic OS (v7.6) AI 스튜디오 (JD / 수강 / Q&A / 음성 모의면접 / 리포트)
//  - 공고 허브 원클릭 폐루프(launchAiFromActivity) & STAR 보관함 컨텍스트 통합
//  - 초기화는 js/core/bootstrap.js에서 일괄 실행
// ==========================================================

let currentAiMode = "jd";
let lastRenderedReportText = "";
let linkedActivityForInterview = null;
let interviewState = {
  active: false, targetLabel: "", style: "tech", focus: "",
  turnCount: 0, turns: [], apiHistory: [],
  currentQuestion: "", currentType: "", currentIntent: ""
};
let ivVoice = { rec: null, active: false, baseText: "" };

const SAMPLE_JDS = {
  samsung: `[삼성전자 DS부문] 공정기술(Process Engineering) 신입사원 모집\n■ 수행업무\n- 반도체 양산 팹(Fab) 내 단위 공정(Photo, Etch, Thin Film, CMP) 수율 개선 및 불량 분석\n- 공정 조건 최적화, 산포 관리 및 양산 라인 트러블슈팅\n■ 지원자격\n- 전자/반도체/신소재/화공/물리 등 학사 이상, 영어회화(OPIc/토스)\n■ 우대사항\n- 반도체 공정 실습/학부연구생, 통계적 데이터 분석(JMP, Spotfire, Excel)`,
  asml: `[ASML Korea] Customer Support (CS) Engineer 신입 모집\n■ Role\n- 고객사 Fab 현장에 EUV/DUV 노광장비 설치, 셋업 및 유지보수\n- 하드웨어/시스템 트러블슈팅 및 근본 원인 분석(RCA), 네덜란드 본사 협업\n■ Qualifications\n- 전자/기계/물리 등 이공계 학사 이상, 비즈니스 영어 소통 (코딩 필수 아님)`,
  mobis: `[현대모비스] 전장부품 하드웨어 신뢰성 평가 및 품질 검증 엔지니어\n■ 주요업무\n- 차량용 전장 제어기 실물 환경·신뢰성 시험 및 검증\n- 오실로스코프, 계측기 활용 회로/EMC 노이즈 측정 및 고장 분석(FA)\n■ 자격/우대\n- 전자/전기/제어 학사 이상, 계측기 활용 및 HW 캡스톤 경험자 우대`
};

function getLiveUserProfile() {
  const major = document.getElementById("major")?.value || "전자공학과 학부생 (단일전공·학사)";
  const gpa = document.getElementById("gpa")?.value || "3.50";
  const pick = (id, fb) => { const el = document.getElementById(id); return el ? el.options[el.selectedIndex].text : fb; };
  const expMap = { fab: "반도체 공정실습", hw: "계측기/회로 실습", lab: "학부연구생/인턴십", cert: "ADsP/기사 자격증", intern: "현장실습/인턴" };
  const exps = Array.from(document.querySelectorAll(".exp-check:checked")).map((cb) => expMap[cb.value] || cb.value);
  const osCtx = typeof window.getCareerOsContext === "function"
    ? window.getCareerOsContext()
    : { takenCourses: [], plannedCourses: [], archive: [], ddays: [], bookmarkedLabs: [], trackedApplications: [], starDraftCount: 0, academic: null };
  return { major, gpa, codingText: pick("codingPref", "파이썬/데이터 기초 활용"), workText: pick("workStyle", "현장·장비 중심"), engText: pick("english", "준비 예정"), gradeText: pick("grade", "2학년"), exps: exps.length ? exps.join(", ") : "아직 없음", osCtx };
}

function buildUnifiedProfileBlock() {
  const p = getLiveUserProfile(), ctx = p.osCtx, ac = ctx.academic;
  const archiveStr = ctx.archive.length
    ? ctx.archive.slice(0, 8).map((a, idx) => `  ${idx + 1}) [${a.date} · ${a.category}] ${a.title}${a.detail ? ` — ${a.detail}` : ""}`).join("\n")
    : "  - 아직 아카이브 기록 없음";
  const trackedStr = (ctx.trackedApplications || []).length
    ? ctx.trackedApplications.slice(0, 6).map((t) => `${t.title}(${t.status})`).join(", ")
    : "없음";
  const starVault = typeof readJson === "function" ? readJson(KEYS.starVault, []) : [];
  const starSummaryStr = Array.isArray(starVault) && starVault.length
    ? starVault.slice(0, 4).map((st, idx) => {
      const rTxt = String(st.star?.result || st.star?.action || "").replace(/\s+/g, " ").trim().slice(0, 65);
      return `  ${idx + 1}) [${st.promptType || "STAR"} · ${st.company || "-"}] ${st.headline || "초안"}${rTxt ? ` — ${rTxt}` : ""}`;
    }).join("\n")
    : "  - 저장된 STAR 초안 없음";

  let acBlock = "";
  if (ac) {
    const pct = ac.overallGpa > 0 ? ` / 백분율 ${((ac.overallGpa * 10) + 55).toFixed(1)}점` : "";
    const gpaCalc = ac.overallGpa > 0 ? `${ac.overallGpa.toFixed(2)}(전공 ${ac.majorGpa > 0 ? ac.majorGpa.toFixed(2) : "-"}${pct})` : "미입력";
    acBlock = `\n- [학교 학사]: GPA ${gpaCalc} | 총학점 ${ac.totalCreditsEarned}/130(예정포함 ${ac.totalCreditsWithPlan}) | 교양필수 ${ac.libEarned}/31 | 전필 ${ac.majorReqEarned}/33(예정포함 ${ac.majorReqWithPlan}, 초과이월 ${ac.majorReqOverflowEarned}) | 전선 ${ac.majorElecEarned}/39 | 인증제 ${ac.certPassedCount}/2\n- [ABEEK 필수]: 전문교양 ${ac.abeekGeWithPlan}/14 | MSC ${ac.abeekMscWithPlan}/27 | 공학주제 ${ac.abeekMajorWithPlan}/45 | 일반영역 ${ac.genAreaWithPlan}/24 | 설계 ${ac.designWithPlan}/9(요소 ${ac.elementCountWithPlan}/2) | 실험 ${ac.labCountWithPlan}/1+ | HW11 ${ac.hw11ActiveCount}/11`;
    if (ac.alertSummaries?.length) acBlock += `\n  · 주의/경고: ${ac.alertSummaries.slice(0, 4).join(" / ")}`;
  }
  return `[지원자 프로필 & Career OS v7.6 실시간 컨텍스트]\n- 전공/과정: ${p.major} (단일전공, ABEEK 필수, 학사 졸업)\n- 학년/학점/영어: ${p.gradeText} | ${p.gpa}/4.5 | ${p.engText}\n- 성향: ${p.codingText} / ${p.workText} | 핵심스펙: ${p.exps}${acBlock}\n- 이수완료(${ctx.takenCourses.length}): ${ctx.takenCourses.join(", ") || "없음"}\n- 수강예정(${(ctx.plannedCourses || []).length}): ${(ctx.plannedCourses || []).join(", ") || "없음"}\n- 지원 추적 공고: ${trackedStr}\n- 북마크 연구실: ${(ctx.bookmarkedLabs || []).map((l) => `${l.prof}(${l.track})`).join(", ") || "없음"}\n- 주요 D-Day: ${ctx.ddays.slice(0, 3).map((d) => `${d.title}(${d.date})`).join(", ") || "없음"}\n- 스펙 아카이브(${ctx.archive.length}건):\n${archiveStr}\n- STAR 자소서 핵심 경험(${ctx.starDraftCount || 0}건):\n${starSummaryStr}`;
}

function refreshAiProfilePreview() {
  const box = document.getElementById("ai-profile-summary");
  if (!box) return;
  const p = getLiveUserProfile(), ctx = p.osCtx, ac = ctx.academic;
  const stLine = ac ? `총학점 <strong>${ac.totalCreditsEarned}/130</strong> · 전필 <strong>${ac.majorReqEarned}/33</strong> · 전선 <strong>${ac.majorElecEarned}/39</strong> · 인증제 <strong>${ac.certPassedCount}/2</strong> · ABEEK(MSC <strong>${ac.abeekMscWithPlan}/27</strong> · 일반영역 <strong>${ac.genAreaWithPlan}/24</strong> · 설계 <strong>${ac.designWithPlan}/9</strong>)` : `이수과목 <strong>${ctx.takenCourses.length}개</strong>`;
  box.innerHTML = `<div><strong>📌 AI 자동 주입 컨텍스트 (v7.6):</strong> ${esc(p.major)} · <strong>${esc(p.gradeText.split(" ")[0])}</strong> · 학점 <strong>${esc(p.gpa)}</strong> · 어학 <strong>${esc(p.engText)}</strong></div><div class="ai-ctx-sub">🎓 ${stLine} · 📌 지원추적 <strong>${(ctx.trackedApplications || []).length}건</strong> · 🗂️ 아카이브 <strong>${ctx.archive.length}건</strong> · ✍️ STAR <strong>${ctx.starDraftCount || 0}건</strong>(내용 자동 반영)</div>`;
}

function initAiStudioSelectors() {
  if (typeof COMPANY_COMPARE === "undefined") return;
  const opts = COMPANY_COMPARE.map((c) => `<option value="${esc(c.company)} — ${esc(c.role)}">${esc(c.company)} — ${esc(c.role)}</option>`).join("");
  const ivSel = document.getElementById("iv-company"), stSel = document.getElementById("star-company");
  if (ivSel && !ivSel.options.length) { ivSel.innerHTML = opts + `<option value="직접 지정 기업/직무">기타 (오른쪽 키워드 입력 기준)</option>`; ivSel.value = "ASML Korea — CS 엔지니어 (노광장비)"; }
  if (stSel && !stSel.options.length) { stSel.innerHTML = opts; stSel.value = "삼성전자 DS — 공정기술 (Process Eng.)"; }
}

window.refreshAiStudioContext = function () {
  refreshAiProfilePreview();
  if (typeof refreshStarArchiveDropdown === "function") refreshStarArchiveDropdown();
};

function _pickInterviewCompanyOption(act, jobMatch) {
  const ivSel = document.getElementById("iv-company");
  if (!ivSel) return;
  const hay = `${act?.source || ""} ${act?.title || ""} ${jobMatch?.job?.companies || ""}`.toLowerCase();
  const matchRules = [
    { kws: ["asml"], val: "ASML Korea — CS 엔지니어 (노광장비)" },
    { kws: ["어플라이드", "amat", "램리서치", "lam research"], val: "AMAT / 램리서치 — FSE (반도체 장비 현장)" },
    { kws: ["하이닉스", "hynix"], val: "SK하이닉스 — 양산기술 / 공정기술" },
    { kws: ["삼성전자", "삼성 커리어스"], val: /(설비|장비|fse)/.test(hay) ? "삼성전자 DS — 설비기술 (Equipment Eng.)" : "삼성전자 DS — 공정기술 (Process Eng.)" },
    { kws: ["lg에너지솔루션", "배터리", "삼성sdi"], val: "LG에너지솔루션 — 생산기술 / 품질(QA)" },
    { kws: ["현대모비스", "전장", "emc"], val: "현대모비스 — 전장 HW 신뢰성/EMC 평가" },
    { kws: ["안리쓰", "키사이트", "텍사스인스트루먼트", "keysight", "anritsu", "fae"], val: "안리쓰 / 키사이트 / TI — 계측기·반도체 FAE / 기술영업" }
  ];
  for (const rule of matchRules) {
    if (rule.kws.some((k) => hay.includes(k))) {
      if (Array.from(ivSel.options).some((o) => o.value === rule.val)) {
        ivSel.value = rule.val;
        return;
      }
    }
  }
  ivSel.value = "직접 지정 기업/직무";
}

function launchAiFromActivity(payload, mode = "jd") {
  if (!payload || !payload.act) return;
  const { act, jobMatch, stars = [], trackerEntry } = payload;
  switchTab("ai", document.getElementById("btn-tab-ai"));
  initAiStudioSelectors();

  if (mode === "interview") {
    linkedActivityForInterview = payload;
    const ivBtn = document.querySelector("#ai-mode-tabs .src-interview");
    setAiMode("interview", ivBtn);
    _pickInterviewCompanyOption(act, jobMatch);

    const styleEl = document.getElementById("iv-style");
    const hay = `${act.source || ""} ${act.title || ""}`.toLowerCase();
    if (styleEl) {
      if (/(asml|amat|어플라이드|램리서치|kla|tel|키사이트|안리쓰|ti|st마이크로|외국계)/.test(hay)) styleEl.value = "eng";
      else if (stars.length > 0) styleEl.value = "star";
      else styleEl.value = "tech";
    }
    const roleEl = document.getElementById("iv-custom-role");
    if (roleEl) {
      const focusParts = [
        `${act.source}: ${act.title.slice(0, 28)}`,
        jobMatch?.job?.category || act.category,
        stars[0]?.headline ? `STAR(${stars[0].headline.slice(0, 18)})` : ""
      ].filter(Boolean);
      roleEl.value = focusParts.join(" · ");
    }
    const bar = document.getElementById("iv-status-bar");
    if (bar && !interviewState.active) {
      bar.style.display = "flex";
      bar.innerHTML = `<div>🔗 <strong>공고 허브 연동 완료:</strong> ${esc(act.source)} — ${esc(act.title.slice(0, 42))}${stars.length ? ` (추천 STAR ${stars.length}건 자동 반영)` : ""}</div><div><strong>[🎬 실전 모의면접 시작하기]</strong> 클릭 시 바로 시작</div>`;
    }
    document.getElementById("ai-panel-interview")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }

  const jdBtn = document.querySelector("#ai-mode-tabs .source-tab-btn");
  setAiMode("jd", jdBtn);
  const input = document.getElementById("ai-user-input");
  if (input) {
    const cr = jobMatch?.readiness;
    const jobLine = jobMatch
      ? `\n- 매칭 직무: ${jobMatch.job.title}${cr && cr.total ? ` (내 과목 이수 ${cr.earned.length}/${cr.total}, 예정 +${cr.planned.length}, 미계획: ${cr.missing.slice(0, 3).join(", ") || "없음"})` : ""}`
      : "";
    const starLine = stars.length
      ? `\n- 자동 매칭된 내 STAR 경험 (${stars.length}건):\n${stars.map((s, i) => `  ${i + 1}) [${s.promptType}] ${s.headline} — ${String(s.star?.result || s.star?.action || "").slice(0, 80)}`).join("\n")}`
      : "";
    input.value = `[${act.source}] ${act.title}\n- 분야: ${act.category} | 일정: ${act.deadline}\n- 요약: ${act.summary}\n- 추천 사유: ${act.match_reason || "-"}${jobLine}${starLine}${trackerEntry?.memo ? `\n- 내 지원 메모: ${trackerEntry.memo}` : ""}\n- 링크: ${act.url || "-"}\n\n(※ 원문 공고의 상세 자격요건·우대사항을 아래에 추가 붙여넣기하면 더욱 정확합니다.)`;
    input.focus();
    input.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
window.launchAiFromActivity = launchAiFromActivity;

function setAiMode(mode, btn) {
  currentAiMode = mode;
  if (mode !== "interview") stopMockInterviewVoice();
  document.querySelectorAll("#ai-mode-tabs .source-tab-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  document.getElementById("ai-panel-standard").style.display = (mode === "jd" || mode === "course" || mode === "qa") ? "block" : "none";
  document.getElementById("ai-panel-interview").style.display = mode === "interview" ? "block" : "none";
  document.getElementById("ai-panel-star").style.display = mode === "star" ? "block" : "none";
  refreshAiProfilePreview();
  if (mode === "star") { if (typeof refreshStarArchiveDropdown === "function") refreshStarArchiveDropdown(); return; }
  if (mode === "interview") { ensureInterviewVoiceControls(); return; }
  document.getElementById("sample-jd-row").style.display = mode === "jd" ? "flex" : "none";
  document.getElementById("ai-input-label").textContent = mode === "jd" ? "📄 분석할 채용공고(JD) 내용을 붙여넣어 주세요" : (mode === "course" ? "📚 수강신청 · 공학인증(ABEEK) · 잔여학점 전략 고민을 적어주세요" : "💬 진로 고민이나 취업 전략 질문을 자유롭게 적어주세요");
  document.getElementById("ai-user-input").placeholder = mode === "jd" ? "채용공고 텍스트를 붙여넣거나 위 샘플 버튼을 눌러보세요." : (mode === "course" ? "예: 현재 내 잔여학점과 시뮬레이터 배치를 기준으로 코딩 부담을 낮춘 최적 시간표를 점검해줘." : "예: ASML CS 엔지니어와 삼성전자 DS 공정기술 중 방학 최우선 스펙은?");
}

function loadSampleJD(key) {
  const el = document.getElementById("ai-user-input");
  if (el && SAMPLE_JDS[key]) el.value = SAMPLE_JDS[key];
}

function buildSmartPrompt(userInput, forJson = false) {
  const p = getLiveUserProfile(), profileBlock = buildUnifiedProfileBlock();
  if (currentAiMode === "jd" && forJson) {
    return `너는 대한민국 이공계(반도체·장비·제조·전장) 학사 취업 수석 컨설턴트야.\n지원자 실제 이수과목·학사/ABEEK·지원현황·아카이브·STAR 경험을 근거로 순수 JSON만 출력해 (코드블록 금지):\n\n${profileBlock}\n\n[분석할 채용공고(JD)]\n${userInput}\n\n{"score":85,"grade_label":"최적 매칭","one_line_verdict":"핵심 한 줄","degree_reality":"학사 경쟁력 2~3문장","major_warning":"전자공학 학사 전략 2~3문장","metrics":{"coding_ratio":"1% 미만","coding_desc":"설명","field_impact":"100%","field_desc":"설명","ai_risk":"극히 낮음","ai_desc":"설명"},"gap_table":[{"item":"학점","current":"","target":"","status":"충족","action":""},{"item":"어학","current":"","target":"","status":"최우선","action":""},{"item":"전공/이수과목","current":"","target":"","status":"보완","action":""},{"item":"실무/아카이브","current":"","target":"","status":"보완필요","action":""}],"roadmap":[{"step":"2학년","title":"","tasks":["",""]},{"step":"2학년 방학~3학년","title":"","tasks":["",""]},{"step":"3~4학년","title":"","tasks":["",""]}],"keywords":[{"term":"","korean":"","tip":""}]}\n※ keywords는 5개, roadmap은 3개 작성.`;
  }
  if (currentAiMode === "jd") return `너는 이공계 학사 취업 수석 컨설턴트야.\n${profileBlock}\n\n[분석할 JD]\n${userInput}\n\n## 1. 종합 적합도 & 학사 현실\n## 2. 코딩 비중 · 현장성 · AI 대체 리스크\n## 3. 스펙 vs 공고 갭 분석(표)\n## 4. ${p.gradeText.split(" ")[0]}부터 3단계 액션 플랜\n## 5. 핵심 어필 키워드 5개`;
  if (currentAiMode === "course") return `너는 전자공학(단일전공·ABEEK 필수) 수강전략 멘토야.\n- 학사: 총130 / 교필31(공통13+균형9+학기9) / 전기15 / 전필33(초과 전선이월) / 전선39 / 인증제 3중 2\n- ABEEK: 전문14(인필8+지정6택2) / MSC27 / 공학45+ / 일반영역24+ / 설계9+(기초→요소2+→캡스톤3) / 실험1+\n- 재수강(학사내규 제10조): C+ 이하 가능, 취득 상한 A0(4.0), 학기당 최대 3과목(F 제외)\n- 아래 실시간 컨텍스트의 이수·미이수·예정 과목과 경고를 기준으로, 지원자 성향에 맞는 최적 시간표와 선수·개설 유의점을 제안해 줘.\n\n${profileBlock}\n\n[질문]\n${userInput}`;
  return `너는 대한민국 대기업·외국계 공대 학사 취업 컨설턴트야.\n${profileBlock}\n\n[질문]\n${userInput}`;
}

function renderJdDashboard(d) {
  const score = Number(d.score) || 0, metrics = d.metrics || {};
  const badge = (s = "") => /(충족|강점|유지|유리|우수)/.test(s) ? `<span class="gap-pill ok">✅ ${esc(s)}</span>` : (/(최우선|필수|시급|부족)/.test(s) ? `<span class="gap-pill urgent">🚨 ${esc(s)}</span>` : `<span class="gap-pill warn">⚡ ${esc(s)}</span>`);
  return `
    <div class="jd-hero ${score >= 80 ? "excellent" : score >= 60 ? "good" : "warn"}"><div class="jd-score-box"><div class="jd-score-num">${score}<span>/100</span></div><div class="jd-score-label">${esc(d.grade_label || "맞춤 적합도")}</div></div><div class="jd-hero-text"><div class="jd-hero-kicker">🎯 수석 컨설턴트 한 줄 총평</div><div class="jd-verdict">"${esc(d.one_line_verdict || "")}"</div></div></div>
    <div class="jd-two-col"><div class="jd-callout blue"><div class="jd-callout-title">🎓 학사 학위 현실 진단</div><p>${formatInline(d.degree_reality || "")}</p></div><div class="jd-callout amber"><div class="jd-callout-title">⚠️ 전자공학 학사 전략</div><p>${formatInline(d.major_warning || "")}</p></div></div>
    <div class="jd-section-title">🔍 공고 실무 해부 (3대 핵심 지표)</div>
    <div class="jd-kpi-grid"><div class="jd-kpi-card c-blue"><div class="jd-kpi-label">💻 실제 코딩 비중</div><div class="jd-kpi-val">${esc(metrics.coding_ratio || "-")}</div><p>${formatInline(metrics.coding_desc || "")}</p></div><div class="jd-kpi-card c-green"><div class="jd-kpi-label">🏭 현장·실물 영향력</div><div class="jd-kpi-val">${esc(metrics.field_impact || "-")}</div><p>${formatInline(metrics.field_desc || "")}</p></div><div class="jd-kpi-card c-purple"><div class="jd-kpi-label">🛡️ AI 대체 위험도</div><div class="jd-kpi-val">${esc(metrics.ai_risk || "-")}</div><p>${formatInline(metrics.ai_desc || "")}</p></div></div>
    <div class="jd-section-title">⚡ 내 스펙 vs 합격 기준 갭(Gap) 분석</div>
    <div class="md-table-wrap"><table class="md-table"><thead><tr><th style="width:14%;">항목</th><th style="width:19%;">현재 상태</th><th style="width:19%;">합격 기준</th><th style="width:13%;">진단</th><th>구체적 해결 과제</th></tr></thead><tbody>${(d.gap_table || []).map((r) => `<tr><td><strong>${esc(r.item)}</strong></td><td>${esc(r.current)}</td><td>${esc(r.target)}</td><td>${badge(r.status)}</td><td>${formatInline(r.action)}</td></tr>`).join("")}</tbody></table></div>
    <div class="jd-section-title">🗓️ 3단계 실행 로드맵</div>
    <div class="jd-steps">${(d.roadmap || []).map((st, idx) => `<div class="jd-step-card"><div class="jd-step-head"><span class="jd-step-badge">STEP ${idx + 1}</span><strong>${esc(st.step || "")} — ${esc(st.title || "")}</strong></div><ul class="jd-step-list">${(st.tasks || []).map((t) => `<li>${formatInline(t)}</li>`).join("")}</ul></div>`).join("")}</div>
    <div class="jd-section-title">✍️ 핵심 어필 키워드 5선</div>
    <div class="jd-kw-grid">${(d.keywords || []).map((kw, idx) => `<div class="jd-kw-card"><div class="jd-kw-head"><span class="jd-kw-num">${idx + 1}</span><div><div class="jd-kw-term">${esc(kw.term || "")}</div>${kw.korean ? `<div class="jd-kw-kor">${esc(kw.korean)}</div>` : ""}</div></div><p>${formatInline(kw.tip || "")}</p></div>`).join("")}</div>`;
}

async function runAiAnalysis() {
  refreshAiProfilePreview();
  const userInput = (document.getElementById("ai-user-input")?.value || "").trim();
  const resultBox = document.getElementById("ai-result-box"), runBtn = document.getElementById("btn-run-ai");
  if (!userInput) { alert("분석할 채용공고(JD)나 질문을 입력해 주세요!"); return; }
  const useJson = currentAiMode === "jd";
  runBtn.disabled = true; runBtn.textContent = "🤖 Career OS v7.6 컨텍스트 기반 리포트 생성 중...";
  resultBox.innerHTML = `<div class="ai-loading"><div class="spinner"></div><div><strong>${esc(getApiKeyAndModel().model)}</strong> 모델로 정밀 분석 중입니다...</div></div>`;
  try {
    const { text, model } = await callGeminiApi({ contents: [{ role: "user", parts: [{ text: buildSmartPrompt(userInput, useJson) }] }], jsonMode: useJson, temperature: 0.4, maxOutputTokens: 6000 });
    let format = "markdown", payload = text;
    if (useJson) { const p = safeParseAiJson(text); if (p && typeof p === "object" && p.metrics) { payload = p; format = "jd_json"; } }
    const title = userInput.split("\n")[0].trim().slice(0, 65);
    saveAiHistory({ id: Date.now(), mode: currentAiMode, format, title, date: new Date().toLocaleString("ko-KR"), model, answer: payload });
    displayAiReport(title, payload, model, format);
  } catch (err) {
    resultBox.innerHTML = `<div class="info-box gap"><strong>⚠️ AI 분석 중 오류</strong><br/><span style="white-space:pre-line;">${esc(err.message)}</span></div>`;
  } finally {
    runBtn.disabled = false; runBtn.textContent = "🚀 AI 맞춤 정밀 분석 실행하기";
  }
}

function getSpeechRecCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function setVoiceUiState(active, statusText = "") {
  const btn = document.getElementById("btn-iv-mic");
  const st = document.getElementById("iv-mic-status");
  if (btn) {
    btn.classList.toggle("recording", !!active);
    if (!getSpeechRecCtor()) { btn.disabled = true; btn.textContent = "🎙️ 음성 미지원 (Chrome/Edge)"; }
    else btn.textContent = active ? "⏹️ 음성 녹음 중지" : "🎙️ 음성 답변 입력";
  }
  if (st) st.textContent = statusText;
}

function ensureInterviewVoiceControls() {
  const box = document.getElementById("iv-answer-box");
  const ta = document.getElementById("iv-user-answer");
  if (!box || !ta || document.getElementById("iv-mic-row")) return;
  const row = document.createElement("div");
  row.id = "iv-mic-row";
  row.className = "iv-mic-row";
  row.innerHTML = `<div class="iv-mic-controls"><button type="button" id="btn-iv-mic" class="btn-sub btn-mic" onclick="toggleMockInterviewVoice()">🎙️ 음성 답변 입력</button><select id="iv-mic-lang" class="iv-mic-lang" aria-label="음성 인식 언어" onchange="if(ivVoice.active) stopMockInterviewVoice()"><option value="ko-KR">한국어</option><option value="en-US">English</option></select></div><span id="iv-mic-status" class="iv-mic-status"></span>`;
  box.insertBefore(row, ta);
  setVoiceUiState(false, getSpeechRecCtor() ? "" : "Chrome 또는 Edge에서 마이크 음성 입력 지원");
}

function stopMockInterviewVoice() {
  if (ivVoice.rec) {
    try { ivVoice.rec.stop(); } catch {}
    ivVoice.rec = null;
  }
  ivVoice.active = false;
  setVoiceUiState(false, "");
}
window.stopMockInterviewVoice = stopMockInterviewVoice;

function startMockInterviewVoice() {
  ensureInterviewVoiceControls();
  const SR = getSpeechRecCtor();
  if (!SR) { alert("현재 브라우저는 Web Speech 음성 인식을 지원하지 않습니다. Chrome 또는 Edge를 사용해 주세요."); return; }
  const ansEl = document.getElementById("iv-user-answer");
  const cur = (ansEl?.value || "").trim();
  ivVoice.baseText = cur ? cur + " " : "";
  const rec = new SR();
  rec.lang = document.getElementById("iv-mic-lang")?.value || "ko-KR";
  rec.continuous = true;
  rec.interimResults = true;
  ivVoice.rec = rec;
  rec.onstart = () => { ivVoice.active = true; setVoiceUiState(true, "🎙️ 듣는 중... 말씀하세요"); };
  rec.onresult = (event) => {
    let finalPart = "", interimPart = "";
    for (let i = 0; i < event.results.length; i++) {
      const txt = event.results[i][0]?.transcript || "";
      if (event.results[i].isFinal) finalPart += txt;
      else interimPart += txt;
    }
    if (ansEl) ansEl.value = (ivVoice.baseText + finalPart + interimPart).trimStart();
    setVoiceUiState(true, interimPart ? `인식중: ${interimPart.slice(-26)}` : "🎙️ 듣는 중...");
  };
  rec.onerror = (ev) => {
    const errMap = { "not-allowed": "마이크 권한이 차단되었습니다. 브라우저 설정에서 허용하세요.", "service-not-allowed": "마이크 음성 서비스를 사용할 수 없습니다.", "audio-capture": "마이크 장치를 찾을 수 없습니다.", "no-speech": "음성이 감지되지 않아 종료되었습니다." };
    ivVoice.active = false; ivVoice.rec = null;
    setVoiceUiState(false, errMap[ev.error] || `음성 오류(${ev.error})`);
  };
  rec.onend = () => { ivVoice.active = false; ivVoice.rec = null; setVoiceUiState(false, ""); };
  try { rec.start(); } catch { ivVoice.active = false; ivVoice.rec = null; setVoiceUiState(false, "마이크 시작 실패"); }
}

function toggleMockInterviewVoice() {
  if (ivVoice.active) stopMockInterviewVoice();
  else startMockInterviewVoice();
}

function getInterviewStyleDesc(style) {
  if (style === "star") return "스펙 아카이브·STAR 자소서·실험 경험 진위와 수치·RCA를 파고드는 STAR 압박 면접관";
  if (style === "eng") return "외국계 장비/계측기 기업 면접관. 영문 질문 출제 + 한국어 요약 병기";
  return "현직 시니어 엔지니어 면접관. 비코딩 하드웨어·공정·장비·계측 원리와 트러블슈팅 검증";
}

function updateInterviewStatusBar() {
  const bar = document.getElementById("iv-status-bar");
  if (!bar) return;
  if (!interviewState.active && !interviewState.turns.length) { bar.style.display = "none"; return; }
  const scored = interviewState.turns.filter((t) => typeof t.score === "number");
  const avg = scored.length ? Math.round(scored.reduce((a, t) => a + t.score, 0) / scored.length) : "-";
  bar.style.display = "flex";
  bar.innerHTML = `<div>🎯 <strong>${esc(interviewState.targetLabel)}</strong> ${interviewState.focus ? `· ${esc(interviewState.focus)}` : ""}</div><div>진행: <strong>${interviewState.turnCount}턴</strong> · 평균: <span class="updated-pill">${avg === "-" ? "대기중" : `${avg}점`}</span></div>`;
}

function appendInterviewHtml(html) {
  const log = document.getElementById("iv-chat-log"); if (!log) return;
  const wrap = document.createElement("div"); wrap.innerHTML = html;
  while (wrap.firstElementChild) log.appendChild(wrap.firstElementChild);
  log.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function buildInterviewStartPrompt() {
  const target = document.getElementById("iv-company")?.value || "ASML Korea — CS 엔지니어";
  const style = document.getElementById("iv-style")?.value || "tech";
  const focus = (document.getElementById("iv-custom-role")?.value || "").trim();
  let linkedBlock = "";
  if (linkedActivityForInterview?.act) {
    const { act, stars = [] } = linkedActivityForInterview;
    linkedBlock = `\n[지원 공고 컨텍스트]\n- 출처/공고명: [${act.source}] ${act.title}\n- 요약: ${act.summary}` +
      (stars.length ? `\n- 지원자 매칭 STAR 경험: ${stars.map((s) => `"${s.headline}" (${String(s.star?.result || "").slice(0, 55)})`).join(" / ")}` : "");
  }
  return `너는 [${target}] 신입 학사 채용의 ${getInterviewStyleDesc(style)}이야.\n${focus ? `집중 키워드: ${focus}` : ""}${linkedBlock}\n\n${buildUnifiedProfileBlock()}\n\n순수 JSON으로만 1번 질문 출력:\n{"question":"","question_type":"직무역량/전공기초/경험검증/영문면접","intent_tip":""}`;
}

function buildInterviewTurnPrompt(answer) {
  return `[지원자 답변 (Q${interviewState.turnCount + 1})]\n${answer}\n\n질문("${interviewState.currentQuestion}")에 대한 답변을 냉정 평가하고 순수 JSON으로만 출력:\n{"score":78,"grade_label":"합격권 근접","one_line_feedback":"","strengths":[""],"weaknesses":[""],"model_answer":"","followup_question":"","followup_type":"압박 꼬리질문","followup_intent":""}`;
}

async function startMockInterview() {
  stopMockInterviewVoice();
  ensureInterviewVoiceControls();
  const startBtn = document.getElementById("btn-iv-start"), finBtn = document.getElementById("btn-iv-finish");
  const target = document.getElementById("iv-company")?.value || "ASML Korea — CS 엔지니어";
  const style = document.getElementById("iv-style")?.value || "tech";
  const micLang = document.getElementById("iv-mic-lang");
  if (micLang) micLang.value = style === "eng" ? "en-US" : "ko-KR";
  interviewState = { active: true, targetLabel: target, style, focus: (document.getElementById("iv-custom-role")?.value || "").trim(), turnCount: 0, turns: [], apiHistory: [], currentQuestion: "", currentType: "", currentIntent: "" };
  const log = document.getElementById("iv-chat-log");
  if (log) log.innerHTML = `<div class="ai-loading"><div class="spinner"></div><div>첫 면접 질문을 준비 중입니다...</div></div>`;
  document.getElementById("iv-answer-box").style.display = "none"; startBtn.disabled = true;
  try {
    const prompt = buildInterviewStartPrompt();
    const { text } = await callGeminiApi({ contents: [{ role: "user", parts: [{ text: prompt }] }], jsonMode: true, temperature: 0.6, maxOutputTokens: 2048 });
    const parsed = safeParseAiJson(text);
    const q = parsed?.question || text.trim(), qt = parsed?.question_type || "1번 질문", intent = parsed?.intent_tip || "직무 적합성 검증";
    interviewState.currentQuestion = q; interviewState.currentType = qt; interviewState.currentIntent = intent;
    interviewState.apiHistory = [{ role: "user", parts: [{ text: prompt }] }, { role: "model", parts: [{ text: JSON.stringify({ question: q, question_type: qt, intent_tip: intent }) }] }];
    if (log) log.innerHTML = "";
    appendInterviewHtml(`<div class="iv-bubble interviewer"><div class="iv-bubble-head"><span>👔 면접관 · Q1 (${esc(qt)})</span><span class="tag green">${esc(target)}</span></div><div class="iv-question-text">${esc(q)}</div><div class="iv-intent">💡 출제 의도: ${esc(intent)}</div></div>`);
    updateInterviewStatusBar();
    document.getElementById("iv-answer-box").style.display = "block";
    document.getElementById("iv-user-answer").value = ""; document.getElementById("iv-user-answer").focus();
    if (finBtn) finBtn.disabled = false;
  } catch (err) {
    interviewState.active = false;
    if (log) log.innerHTML = `<div class="info-box gap"><strong>⚠️ 모의면접 시작 실패</strong><br/><span style="white-space:pre-line;">${esc(err.message)}</span></div>`;
  } finally { startBtn.disabled = false; }
}

async function submitInterviewAnswer() {
  stopMockInterviewVoice();
  if (!interviewState.active) { alert("먼저 [실전 모의면접 시작하기]를 눌러주세요."); return; }
  const inputEl = document.getElementById("iv-user-answer"), answer = (inputEl?.value || "").trim();
  if (!answer) { alert("면접 답변을 입력해 주세요!"); return; }
  const sendBtn = document.getElementById("btn-iv-send"), qNum = interviewState.turnCount + 1;
  appendInterviewHtml(`<div class="iv-bubble candidate"><div class="iv-bubble-head"><span>🙋 내 답변 · A${qNum}</span></div><div style="white-space:pre-wrap; font-size:0.9rem;">${esc(answer)}</div></div>`);
  const loaderId = "iv-loader-" + Date.now();
  appendInterviewHtml(`<div id="${loaderId}" class="ai-loading"><div class="spinner"></div><div>채점 및 압박 꼬리질문 생성 중...</div></div>`);
  inputEl.value = ""; sendBtn.disabled = true;
  try {
    const tp = buildInterviewTurnPrompt(answer);
    const contents = [...interviewState.apiHistory.slice(0, 2), ...(interviewState.apiHistory.length > 8 ? interviewState.apiHistory.slice(-6) : interviewState.apiHistory.slice(2)), { role: "user", parts: [{ text: tp }] }];
    const { text } = await callGeminiApi({ contents, jsonMode: true, temperature: 0.5, maxOutputTokens: 3500 });
    document.getElementById(loaderId)?.remove();
    const p = safeParseAiJson(text), score = Number(p?.score) || 70, fb = p?.one_line_feedback || "수치 근거를 보강해 보세요.";
    const st = Array.isArray(p?.strengths) ? p.strengths : [], wk = Array.isArray(p?.weaknesses) ? p.weaknesses : [];
    const ma = p?.model_answer || text, nq = p?.followup_question || "직접 검증한 정량적 수치 변화가 있었나요?", nt = p?.followup_type || "압박 꼬리질문", ni = p?.followup_intent || "논리적 검증";
    interviewState.turnCount += 1;
    interviewState.turns.push({ qNum, question: interviewState.currentQuestion, intent: interviewState.currentIntent, answer, score, gradeLabel: p?.grade_label || "", feedback: fb, strengths: st, weaknesses: wk, modelAnswer: ma });
    interviewState.apiHistory.push({ role: "user", parts: [{ text: tp }] }, { role: "model", parts: [{ text: JSON.stringify({ score, one_line_feedback: fb, followup_question: nq }) }] });
    interviewState.currentQuestion = nq; interviewState.currentType = nt; interviewState.currentIntent = ni;
    appendInterviewHtml(`<div class="iv-eval-card"><div class="iv-bubble-head"><span>📊 Q${qNum} 실시간 평가</span><span class="gap-pill ${score >= 80 ? "ok" : score >= 65 ? "warn" : "urgent"}">${score}점 / 100</span></div><div style="font-weight:700; font-size:0.9rem;">"${esc(fb)}"</div><div class="iv-eval-grid"><div class="iv-eval-box good"><strong>✅ 잘한 점</strong><ul style="margin:4px 0 0 16px;">${(st.length ? st : ["의도 파악 시도"]).map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div><div class="iv-eval-box weak"><strong>🚨 보완 포인트</strong><ul style="margin:4px 0 0 16px;">${(wk.length ? wk : ["정량 수치 보강 필요"]).map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div></div><div class="iv-model-answer"><strong>✨ 모범 교정 답변:</strong><div style="margin-top:4px; white-space:pre-wrap;">${esc(ma)}</div></div></div><div class="iv-bubble interviewer"><div class="iv-bubble-head"><span>👔 면접관 · Q${interviewState.turnCount + 1} (${esc(nt)})</span><span class="tag red">🔥 압박 꼬리질문</span></div><div class="iv-question-text">${esc(nq)}</div><div class="iv-intent">💡 검증 의도: ${esc(ni)}</div></div>`);
    updateInterviewStatusBar(); inputEl.focus();
  } catch (err) {
    document.getElementById(loaderId)?.remove();
    appendInterviewHtml(`<div class="info-box gap"><strong>⚠️ 답변 평가 오류</strong><br/><span style="white-space:pre-line;">${esc(err.message)}</span></div>`);
  } finally { sendBtn.disabled = false; }
}

function renderInterviewSummaryReport(d) {
  const avg = Number(d.avg_score) || 0;
  return `<div class="jd-hero ${avg >= 80 ? "excellent" : avg >= 65 ? "good" : "warn"}"><div class="jd-score-box"><div class="jd-score-num">${avg}<span>/100</span></div><div class="jd-score-label">${esc(d.verdict_label || "종합평가")}</div></div><div class="jd-hero-text"><div class="jd-hero-kicker">🎯 모의면접 최종 평가 · ${esc(d.target || "")}</div><div class="jd-verdict">"${esc(d.overall_summary || "")}"</div></div></div>` +
    ((d.top_improvements || []).length ? `<div class="jd-section-title">🚀 최우선 개선 과제</div><div class="jd-steps">${d.top_improvements.map((p, i) => `<div class="jd-step-card"><div class="jd-step-head"><span class="jd-step-badge">ACTION ${i + 1}</span><strong>${formatInline(p)}</strong></div></div>`).join("")}</div>` : "") +
    `<div class="jd-section-title">📋 턴별 복기표 (${(d.turns || []).length}턴)</div>` +
    (d.turns || []).map((t) => `<div class="iv-eval-card" style="margin-bottom:10px;"><div class="iv-bubble-head"><span>Q${t.qNum}. ${esc(t.question)}</span><span class="gap-pill ${t.score >= 80 ? "ok" : t.score >= 65 ? "warn" : "urgent"}">${t.score}점</span></div><p style="font-size:0.84rem; margin:6px 0;"><strong>내 답변:</strong> ${esc(t.answer)}</p><p class="iv-turn-fb"><strong>코멘트:</strong> ${esc(t.feedback)}</p><div class="iv-model-answer"><strong>✨ 교정 답변:</strong> ${esc(t.modelAnswer)}</div></div>`).join("");
}

async function finishMockInterview() {
  stopMockInterviewVoice();
  if (!interviewState.turns.length) { alert("최소 1턴 이상 답변 후 종합 리포트를 생성하세요."); return; }
  const finBtn = document.getElementById("btn-iv-finish"), resultBox = document.getElementById("ai-result-box");
  const avg = Math.round(interviewState.turns.reduce((a, t) => a + (Number(t.score) || 0), 0) / interviewState.turns.length);
  finBtn.disabled = true; resultBox.innerHTML = `<div class="ai-loading"><div class="spinner"></div><div>종합 리포트 작성 중...</div></div>`;
  let verdictLabel = avg >= 80 ? "실전 합격권" : avg >= 65 ? "보완 후 합격권" : "집중 훈련 필요", overallSummary = `총 ${interviewState.turns.length}턴 평균 ${avg}점입니다.`, topImprovements = ["두괄식 결론 + 수치 제시", "전공 원리와 실물 경험 연결", "RCA 절차 논리화"], usedModel = getApiKeyAndModel().model;
  try {
    const { text, model } = await callGeminiApi({ contents: [{ role: "user", parts: [{ text: `아래 [${interviewState.targetLabel}] 면접(${interviewState.turns.length}턴, 평균 ${avg}점)을 종합 진단해 순수 JSON 출력:\n${interviewState.turns.map((t) => `Q${t.qNum}:${t.question}\nA(${t.score}):${t.answer}`).join("\n\n")}\n{"verdict_label":"","overall_summary":"","top_improvements":["","",""]}` }] }], jsonMode: true, temperature: 0.4, maxOutputTokens: 1500 });
    usedModel = model; const p = safeParseAiJson(text);
    if (p) { verdictLabel = p.verdict_label || verdictLabel; overallSummary = p.overall_summary || overallSummary; if (Array.isArray(p.top_improvements) && p.top_improvements.length) topImprovements = p.top_improvements; }
  } catch (e) { console.warn("면접 종합요약 폴백:", e); }
  const payload = { target: interviewState.targetLabel, avg_score: avg, verdict_label: verdictLabel, overall_summary: overallSummary, top_improvements: topImprovements, turns: interviewState.turns };
  interviewState.active = false; document.getElementById("iv-answer-box").style.display = "none"; updateInterviewStatusBar();
  const title = `[모의면접 ${interviewState.turns.length}턴 · ${avg}점] ${interviewState.targetLabel}`;
  saveAiHistory({ id: Date.now(), mode: "interview", format: "interview_json", title, date: new Date().toLocaleString("ko-KR"), model: usedModel, answer: payload });
  displayAiReport(title, payload, usedModel, "interview_json");
  resultBox.scrollIntoView({ behavior: "smooth" });
}

function resetMockInterview() {
  stopMockInterviewVoice();
  linkedActivityForInterview = null;
  interviewState = { active: false, targetLabel: "", style: "tech", focus: "", turnCount: 0, turns: [], apiHistory: [], currentQuestion: "", currentType: "", currentIntent: "" };
  const log = document.getElementById("iv-chat-log"); if (log) log.innerHTML = "";
  const ab = document.getElementById("iv-answer-box"); if (ab) ab.style.display = "none";
  const fb = document.getElementById("btn-iv-finish"); if (fb) fb.disabled = true;
  updateInterviewStatusBar();
}

async function copyPromptOnly() {
  let prompt = "";
  if (currentAiMode === "star" && typeof buildStarPrompt === "function") {
    if (!(document.getElementById("star-raw-input")?.value || "").trim()) { alert("경험 소재를 먼저 입력하거나 아카이브를 선택하세요."); return; }
    prompt = buildStarPrompt();
  } else if (currentAiMode === "interview") {
    const ans = (document.getElementById("iv-user-answer")?.value || "").trim();
    prompt = (interviewState.active && ans) ? buildInterviewTurnPrompt(ans) : buildInterviewStartPrompt();
  } else {
    const ui = (document.getElementById("ai-user-input")?.value || "").trim();
    if (!ui) { alert("분석할 공고나 질문을 입력하세요."); return; }
    prompt = buildSmartPrompt(ui, false);
  }
  try { await navigator.clipboard.writeText(prompt); alert("✅ v7.6 통합 컨텍스트(STAR 포함)가 담긴 프롬프트를 복사했습니다!"); } catch { alert("복사 실패"); }
}

async function copyLastAiReport() {
  const txt = lastRenderedReportText || document.querySelector("#ai-result-box .ai-report-body")?.innerText || "";
  if (!txt) return;
  try { await navigator.clipboard.writeText(txt); alert("✅ 리포트 내용을 복사했습니다!"); } catch { alert("복사 실패"); }
}

function displayAiReport(title, answerPayload, model, format = "markdown") {
  const resultBox = document.getElementById("ai-result-box"); if (!resultBox) return;
  lastRenderedReportText = typeof answerPayload === "string" ? answerPayload : JSON.stringify(answerPayload, null, 2);
  let bodyHtml = "";
  if (format === "star_json" && typeof answerPayload === "object" && answerPayload && typeof renderStarDashboard === "function") bodyHtml = renderStarDashboard(answerPayload);
  else if (format === "interview_json" && typeof answerPayload === "object" && answerPayload) bodyHtml = renderInterviewSummaryReport(answerPayload);
  else if (format === "jd_json" || (typeof answerPayload === "object" && answerPayload?.metrics)) bodyHtml = renderJdDashboard(answerPayload);
  else bodyHtml = renderMarkdownPro(lastRenderedReportText);
  resultBox.innerHTML = `<div class="card ai-report-card"><div class="card-head"><h2>📋 AI 스튜디오 컨설팅 리포트</h2><div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;"><span class="tag purple">${esc(model)} 완료</span><button class="btn-sub" onclick="copyLastAiReport()" style="padding:5px 10px; font-size:0.78rem;">📋 복사</button><button class="btn-sub" onclick="window.print()" style="padding:5px 10px; font-size:0.78rem;">🖨️ A4 PDF/인쇄</button></div></div><div class="ai-report-title">대상: <strong>${esc(title)}</strong></div><div class="ai-report-body">${bodyHtml}</div></div>`;
}

function getAiHistory() { try { return JSON.parse(localStorage.getItem(AI_HISTORY_STORAGE) || "[]"); } catch { return []; } }
function saveAiHistory(entry) {
  let trimmed = [entry, ...getAiHistory()].slice(0, 12);
  while (trimmed.length > 0) {
    try { localStorage.setItem(AI_HISTORY_STORAGE, JSON.stringify(trimmed)); break; }
    catch { trimmed = trimmed.slice(0, trimmed.length - 1); }
  }
  renderAiHistory();
}

function openHistoryItem(id) {
  const item = getAiHistory().find((x) => x.id === id); if (!item) return;
  if (item.format === "star_json" && typeof setLastRenderedStar === "function") setLastRenderedStar(item.answer);
  displayAiReport(item.title, item.answer, item.model, item.format || "markdown");
  document.getElementById("ai-result-box")?.scrollIntoView({ behavior: "smooth" });
}

function clearAiHistory() {
  if (!confirm("저장된 AI 분석·면접·STAR 히스토리를 비울까요? (STAR 영구 보관함은 유지됩니다)")) return;
  localStorage.removeItem(AI_HISTORY_STORAGE);
  renderAiHistory();
}

function renderAiHistory() {
  const box = document.getElementById("ai-history-list"); if (!box) return;
  const list = getAiHistory();
  if (!list.length) { box.innerHTML = `<p class="subtext" style="margin:0;">아직 분석 기록이 없습니다.</p>`; return; }
  const mMap = { jd: "📄 공고분석", course: "📚 수강전략", qa: "💬 진로Q&A", interview: "🎯 모의면접", star: "✍️ STAR자소서" };
  box.innerHTML = list.map((item) => `<div class="history-item" onclick="openHistoryItem(${Number(item.id)})"><div><span class="tag">${mMap[item.mode] || "AI"}</span><strong style="margin-left:6px; font-size:0.9rem;">${esc(item.title)}</strong></div><small style="color:var(--muted);">${esc(item.date)}</small></div>`).join("");
}