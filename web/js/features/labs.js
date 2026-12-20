// ==========================================================
// Career & Academic OS (v8.0) 교수님 연구실 매칭 (29명 전수 DB) + 1-Page 학부연구생 CV PDF
//  - Tab 2 소거법 관심군(exploreVotes) 실시간 매칭 · 2학년 수강예정 전공 반영 메일 · 툴 자동 추출
// ==========================================================

let currentLabFilter = "recommended";
let currentMailModalLabId = "";

const LAB_EXPLORE_MATCH_RULES = {
  biz_fae: ["회로", "아날로그", "계측", "rf", "광통신", "통신", "vlsi", "혼성신호", "soc"],
  biz_pm: ["레이더", "방산", "시스템", "반도체", "광학", "통신", "네트워크"],
  qa_cert: ["emc", "전자파", "신뢰성", "소자", "반도체", "안테나", "전자장", "측정", "레이더"],
  equip_field: ["광학", "레이저", "로봇", "제어", "반도체", "소자", "광반도체", "무선충전"],
  semi_mfg: ["반도체", "소자", "광학", "led", "태양전지", "나노", "디스플레이", "fpd", "양자"],
  ict_pub: ["통신", "네트워크", "rf", "안테나", "무선", "광통신", "신호"]
};

function _getLabExploreMatch(lab) {
  const votes = typeof window.getExploreVotes === "function" ? window.getExploreVotes() : {};
  const likedIds = Object.entries(votes).filter(([, v]) => v === "like").map(([k]) => k);
  if (!likedIds.length) return [];
  const hay = `${lab.track || ""} ${lab.research || ""} ${lab.targetJobs || ""} ${(lab.filterTags || []).join(" ")}`.toLowerCase();
  const trackMap = typeof EXPLORE_TRACKS_2ND !== "undefined"
    ? Object.fromEntries(EXPLORE_TRACKS_2ND.map((t) => [t.id, t.title.replace(/^[^\s]+\s+/, "").split("·")[0].trim()]))
    : {};
  const matched = [];
  likedIds.forEach((tid) => {
    const kws = LAB_EXPLORE_MATCH_RULES[tid] || [];
    if (kws.some((kw) => hay.includes(kw))) matched.push(trackMap[tid] || tid);
  });
  return matched;
}

function filterLabs(filter, btn) {
  currentLabFilter = filter;
  document.querySelectorAll("#lab-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderLabs();
}

function showAllLabsAndSearch() {
  currentLabFilter = "all";
  document.querySelectorAll("#lab-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  document.getElementById("btn-lab-all")?.classList.add("active");
  renderLabs();
}

function toggleLabBookmark(labId) {
  let bms = readJson(KEYS.labBookmarks, []);
  bms = bms.includes(labId) ? bms.filter((x) => x !== labId) : [...bms, labId];
  writeJson(KEYS.labBookmarks, bms);
  renderLabs();
  if (typeof renderSimulator === "function") renderSimulator();
  if (typeof renderActivities === "function" && typeof allActivities !== "undefined" && allActivities.length) {
    renderActivities();
  }
  notifyAiContextUpdated();
}

async function copyLabEmail(labId) {
  const lab = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).find((l) => l.id === labId);
  if (!lab) return;
  try {
    await navigator.clipboard.writeText(lab.email);
    alert(`✅ ${lab.prof}님 이메일(${lab.email})을 복사했습니다.`);
  } catch {
    alert("클립보드 복사에 실패했습니다.");
  }
}

function renderLabs() {
  const box = document.getElementById("lab-list");
  if (!box || typeof SEJONG_LABS === "undefined") return;
  const bms = readJson(KEYS.labBookmarks, []);
  const keyword = (document.getElementById("lab-search")?.value || "").trim().toLowerCase();

  setText("lab-count-badge", `전체 ${SEJONG_LABS.length}명`);
  setText("btn-lab-rec", `⭐ 내 타겟 추천 (${SEJONG_LABS.filter((l) => l.group === "recommended" || l.recommended).length})`);
  setText("btn-lab-all", `전체 교수진 (${SEJONG_LABS.length})`);
  setText("btn-lab-comm", `📶 통신/신호 (${SEJONG_LABS.filter((l) => l.group === "comm").length})`);
  setText("btn-lab-other", `ℹ️ 미기재/명예 (${SEJONG_LABS.filter((l) => l.group === "other").length})`);
  setText("btn-lab-bm", `🔖 북마크 (${SEJONG_LABS.filter((l) => bms.includes(l.id)).length})`);

  const matchesKeyword = (lab) => !keyword || `${lab.prof} ${lab.office} ${lab.phone || ""} ${lab.email} ${lab.track} ${lab.targetJobs} ${lab.research} ${lab.why}`.toLowerCase().includes(keyword);
  const filtered = SEJONG_LABS.filter((lab) => {
    let ok = true;
    if (currentLabFilter === "recommended") ok = lab.group === "recommended" || !!lab.recommended;
    else if (currentLabFilter === "comm" || currentLabFilter === "other") ok = lab.group === currentLabFilter;
    else if (currentLabFilter === "bookmarked") ok = bms.includes(lab.id);
    else if (currentLabFilter !== "all") ok = Array.isArray(lab.filterTags) ? lab.filterTags.includes(currentLabFilter) : `${lab.track} ${lab.research}`.includes(currentLabFilter);
    return ok && matchesKeyword(lab);
  }).map((lab, idx) => ({
    lab,
    idx,
    isBm: bms.includes(lab.id),
    exploreMatches: _getLabExploreMatch(lab)
  })).sort((a, b) =>
    ((b.isBm ? 1 : 0) - (a.isBm ? 1 : 0))
    || (b.exploreMatches.length - a.exploreMatches.length)
    || (a.idx - b.idx)
  );

  if (!filtered.length) {
    const anyMatches = keyword ? SEJONG_LABS.filter(matchesKeyword).length : 0;
    box.innerHTML = (keyword && currentLabFilter !== "all" && anyMatches > 0)
      ? `<div class="info-box" style="grid-column:1 / -1;">현재 탭에는 <strong>"${escapeHTML(keyword)}"</strong> 검색 결과가 없지만, 전체 ${SEJONG_LABS.length}명 중 <strong>${anyMatches}명</strong>이 검색되었습니다.<div style="margin-top:8px;"><button type="button" class="btn-sub" onclick="showAllLabsAndSearch()">전체 교수진(${SEJONG_LABS.length}명)에서 보기</button></div></div>`
      : `<p class="subtext" style="grid-column:1 / -1;">해당 조건의 교수님/연구실이 없습니다.</p>`;
    return;
  }

  const gMap = { recommended: { cls: "green", label: "⭐ 추천" }, comm: { cls: "neutral", label: "통신·신호" }, other: { cls: "orange", label: "참고/확인" } };
  box.innerHTML = filtered.map(({ lab, isBm, exploreMatches }) => {
    const grp = lab.group || "recommended", gm = gMap[grp] || gMap.recommended;
    const phonePart = lab.phone && lab.phone !== "-" ? ` · ☎️ ${escapeHTML(lab.phone)}` : "";
    const matchBadge = exploreMatches.length
      ? `<span class="tag green" title="소거법 ❤️ 관심 직무군과 연계">❤️ ${escapeHTML(exploreMatches.slice(0, 2).join("·"))}</span>`
      : "";
    return `
      <div class="lab-card ${grp === "comm" ? "is-comm" : (grp === "other" ? "is-other" : "")} ${isBm ? "bookmarked" : ""}">
        <div class="lab-head">
          <div class="lab-prof-info">
            <div class="lab-prof-name">${escapeHTML(lab.prof)}</div>
            <div class="lab-meta">
              <div class="lab-meta-line"><span>📍 ${escapeHTML(lab.office)}${phonePart}</span></div>
              <div class="lab-meta-line"><span>✉️ ${escapeHTML(lab.email)}</span></div>
            </div>
          </div>
          <button type="button" class="btn-star ${isBm ? "on" : ""}" data-id="${escapeHTML(lab.id)}" onclick="toggleLabBookmark(this.dataset.id)">${isBm ? "⭐ 저장" : "☆ 북마크"}</button>
        </div>
        <div class="tags" style="margin:2px 0;">
          <span class="tag ${gm.cls}">${gm.label}</span>
          ${matchBadge}
          <span class="tag purple">${escapeHTML(lab.track)}</span>
          ${grp !== "other" ? `<span class="tag neutral">${escapeHTML(lab.targetJobs)}</span>` : ""}
        </div>
        <div class="lab-research-text"><strong>🔬 연구분야:</strong> ${escapeHTML(lab.research)}</div>
        <div class="course-tip"><strong>💡 비고:</strong> ${escapeHTML(lab.why)}</div>
        <div class="lab-actions">
          <button type="button" class="btn-sub" data-id="${escapeHTML(lab.id)}" onclick="openLabMailModal(this.dataset.id)">✉️ ${grp === "other" ? "문의 메일" : "컨택 메일"}</button>
          <button type="button" class="btn-sub btn-preset" data-id="${escapeHTML(lab.id)}" onclick="printLabAcademicCv(this.dataset.id)" title="컨택 메일 첨부용 A4 1페이지 요약 CV 인쇄/PDF 저장">📄 1-Page CV</button>
          <button type="button" class="btn-sub" data-id="${escapeHTML(lab.id)}" onclick="copyLabEmail(this.dataset.id)" style="flex:0 0 auto;">📋 이메일</button>
        </div>
      </div>`;
  }).join("");
}
window.renderLabs = renderLabs;

function ensurePrintSheetRoot() {
  let root = document.getElementById("print-sheet-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "print-sheet-root";
    document.body.appendChild(root);
  }
  return root;
}

function triggerPrintSheetHtml(html) {
  const root = ensurePrintSheetRoot();
  root.innerHTML = html;
  document.body.classList.add("print-mode-sheet");
  const cleanup = () => {
    document.body.classList.remove("print-mode-sheet");
    root.innerHTML = "";
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}
window.triggerPrintSheetHtml = triggerPrintSheetHtml;

function _collectLabRelevantCourses(lab) {
  if (typeof getAllCourses !== "function" || typeof getCourseGradesMap !== "function") return [];
  const grades = getCourseGradesMap();
  const labText = `${lab.track} ${lab.research} ${(lab.filterTags || []).join(" ")}`.toLowerCase();
  const labWords = labText.split(/[\s,/·()]+/).filter((w) => w.length >= 2);
  return getAllCourses()
    .filter((c) => {
      const g = grades[c.id] || "";
      const isMajorOrLab = c.academicType === "majorReq" || c.academicType === "majorElec" || c.isLab || c.designStep > 0 || c.id === "msc-bphys";
      return isMajorOrLab && typeof isGradeActive === "function" && isGradeActive(g);
    })
    .map((c) => {
      const g = grades[c.id] || "";
      const cText = `${c.name} ${(c.tracks || []).join(" ")}`.toLowerCase();
      let rel = (typeof isGradeEarned === "function" && isGradeEarned(g)) ? 5 : 2;
      if (c.isLab || c.designStep > 0) rel += 4;
      labWords.forEach((w) => { if (cText.includes(w)) rel += 6; });
      return {
        name: c.name.split(" [")[0],
        typeLabel: c.isLab ? "실험" : (c.designStep ? `설계${c.designStep}` : (c.academicType === "majorReq" ? "전필" : "전선")),
        sem: typeof getEffectiveSem === "function" ? getEffectiveSem(c) : c.sem,
        grade: g === "PLAN" ? "수강예정" : g,
        rel
      };
    })
    .sort((a, b) => b.rel - a.rel)
    .slice(0, 10);
}

function _collectToolsFromArchive(archiveList) {
  const known = [
    "오실로스코프", "함수발생기", "멀티미터", "DMM", "파워서플라이", "납땜/PCB",
    "PSpice", "LTSpice", "MATLAB", "LabVIEW", "스펙트럼", "VNA", "클린룸",
    "SEM", "PLC", "Excel", "SPC", "Minitab", "JMP", "Spotfire", "8D", "FMEA", "데이터시트", "PPT", "Python"
  ];
  const found = new Set();
  (archiveList || []).forEach((item) => {
    if (Array.isArray(item.tools)) item.tools.forEach((t) => { if (t) found.add(t); });
    const txt = `${item.title || ""} ${item.detail || ""}`;
    known.forEach((k) => { if (txt.toLowerCase().includes(k.toLowerCase())) found.add(k); });
  });
  return Array.from(found);
}

function printLabAcademicCv(labId) {
  const lab = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).find((l) => l.id === labId);
  if (!lab) return;
  const ctx = typeof window.getCareerOsContext === "function" ? window.getCareerOsContext() : { academic: null, archive: [] };
  const ac = ctx.academic;
  const major = document.getElementById("major")?.value || "전자공학과 학부생 (단일전공·ABEEK)";
  const gradeEl = document.getElementById("grade");
  const gradeShort = gradeEl ? gradeEl.options[gradeEl.selectedIndex].text.split(" ")[0] : "학부생";
  const engEl = document.getElementById("english");
  const engText = engEl ? engEl.options[engEl.selectedIndex].text : "-";

  const gpaNum = ac?.overallGpa > 0 ? ac.overallGpa : (parseFloat(document.getElementById("gpa")?.value) || 0);
  const gpaPct = gpaNum > 0 ? ((gpaNum * 10) + 55).toFixed(1) : "-";
  const majorGpaStr = ac?.majorGpa > 0 ? `${ac.majorGpa.toFixed(2)} / 4.50` : "산출 전";
  const relCourses = _collectLabRelevantCourses(lab);
  const tools = _collectToolsFromArchive(ctx.archive || []);
  const archiveTop = (ctx.archive || []).slice(0, 5);
  const exploreMatches = _getLabExploreMatch(lab);
  const todayStr = new Date().toISOString().slice(0, 10);

  const html = `
    <div class="ps-header">
      <div>
        <h1 class="ps-title">학부연구생 · 연구실 인턴십 지원 요약서 (1-Page CV)</h1>
        <div class="ps-sub"><strong>지원 연구실:</strong> ${escapeHTML(lab.prof)} · ${escapeHTML(lab.track)} (${escapeHTML(lab.office)})</div>
      </div>
      <div class="ps-meta-right">
        <div><strong>소속:</strong> ${escapeHTML(major)} (${escapeHTML(gradeShort)})</div>
        <div><strong>성명 / 학번:</strong> OOO / XXXXXXXX</div>
        <div><strong>연락처 / 이메일:</strong> 010-XXXX-XXXX / (기입)</div>
      </div>
    </div>

    <div class="ps-kpi-row">
      <div class="ps-kpi-box"><span>전체 평점 (백분율)</span><strong>${gpaNum > 0 ? gpaNum.toFixed(2) : "-"} / 4.50</strong><small>환산 ${escapeHTML(gpaPct)}점 (GPA×10+55)</small></div>
      <div class="ps-kpi-box"><span>전공 평점</span><strong>${escapeHTML(majorGpaStr)}</strong><small>전필 ${ac ? ac.majorReqEarned : 0}/33 · 전선 ${ac ? ac.majorElecEarned : 0}/39</small></div>
      <div class="ps-kpi-box"><span>총 이수학점</span><strong>${ac ? ac.totalCreditsEarned : 0} / 130</strong><small>수강예정 포함 ${ac ? ac.totalCreditsWithPlan : 0}학점</small></div>
      <div class="ps-kpi-box"><span>어학 · 졸업인증</span><strong>인증 ${ac ? ac.certPassedCount : 0} / 2</strong><small>어학: ${escapeHTML(engText)}</small></div>
    </div>

    <div class="ps-section">
      <h2 class="ps-sec-title">1. 지원 동기 및 관심 연구 주제</h2>
      <p style="margin:0; font-size:8.7pt;">
        <strong>희망 진로:</strong> ${escapeHTML(lab.targetJobs)}${exploreMatches.length ? ` (관심 트랙: ${escapeHTML(exploreMatches.join(" · "))})` : ""}<br/>
        <strong>관심 연구분야:</strong> ${escapeHTML(lab.research)}<br/>
        <strong>지원 요약:</strong> 학부 전공 교과 및 계측·실험 실습을 바탕으로 교수님 연구실의 핵심 연구 주제에 참여하여 실물 측정·분석 및 하드웨어 문제해결(RCA) 역량을 심화하고자 합니다.
      </p>
    </div>

    <div class="ps-section">
      <h2 class="ps-sec-title">2. 연구실 관련 주요 이수 · 수강예정 교과목</h2>
      ${relCourses.length ? `
        <table class="ps-table">
          <thead><tr><th>교과목명</th><th style="width:65px;">구분</th><th style="width:95px;">이수 학기</th><th style="width:72px;">성적/상태</th></tr></thead>
          <tbody>${relCourses.map((c) => `<tr><td><strong>${escapeHTML(c.name)}</strong></td><td>${escapeHTML(c.typeLabel)}</td><td>${escapeHTML(c.sem)}</td><td>${escapeHTML(c.grade)}</td></tr>`).join("")}</tbody>
        </table>` : `<p style="margin:0; font-size:8.4pt; color:#666;">※ 학사 탭 교과목 목록에 이수·수강예정 과목을 입력하면 자동 반영됩니다.</p>`}
    </div>

    <div class="ps-section">
      <h2 class="ps-sec-title">3. 활용 가능 계측기 · 엔지니어링 툴</h2>
      <div class="ps-chips">
        ${tools.length ? tools.map((t) => `<span class="ps-chip">${escapeHTML(t)}</span>`).join("") : `<span class="ps-chip">오실로스코프 · 기본 계측기 (아카이브 30초 실습기록 추가 시 자동 반영)</span>`}
      </div>
    </div>

    <div class="ps-section">
      <h2 class="ps-sec-title">4. 주요 실험 · 프로젝트 · 교육 포트폴리오</h2>
      ${archiveTop.length ? `<ul class="ps-list">${archiveTop.map((a) => `<li><strong>[${escapeHTML(a.date)} · ${escapeHTML(a.category)}] ${escapeHTML(a.title)}</strong>${a.detail ? ` — ${escapeHTML(a.detail)}` : ""}</li>`).join("")}</ul>` : `<p style="margin:0; font-size:8.4pt; color:#666;">※ 홈 아카이브 또는 교과목 [30초 실습기록] 작성 시 자동 반영됩니다.</p>`}
    </div>

    <div class="ps-footer">
      <span>Generated by Career &amp; Academic OS v8.0 · 제출 전 상단 성명/학번/연락처 기입 후 PDF 저장</span>
      <span>작성일: ${todayStr}</span>
    </div>`;

  triggerPrintSheetHtml(html);
}

function openLabMailModal(labId) {
  const lab = SEJONG_LABS.find((l) => l.id === labId);
  if (!lab) return;
  currentMailModalLabId = labId;
  const ctx = window.getCareerOsContext();
  const major = document.getElementById("major")?.value || "전자공학과 학부생";
  const gpaText = ctx.academic?.overallGpa > 0 ? ctx.academic.overallGpa.toFixed(2) : (document.getElementById("gpa")?.value || "3.50");
  const gradeEl = document.getElementById("grade");
  const gradeVal = gradeEl?.value || "2";
  const gradeShort = gradeEl ? gradeEl.options[gradeEl.selectedIndex].text.split(" ")[0] : "2학년";

  const relCourses = _collectLabRelevantCourses(lab);
  const courseLine = relCourses.length
    ? relCourses.slice(0, 6).map((c) => `${c.name}(${c.grade})`).join(", ")
    : (ctx.takenCourses.length ? ctx.takenCourses.slice(0, 6).join(", ") : "기초전자물리, 전기회로, 전기회로실험 등 전공 핵심 교과목");
  const archiveLine = ctx.archive.length
    ? ctx.archive.slice(0, 2).map((a) => `- [${a.date}] ${a.title}${a.detail ? ` (${a.detail})` : ""}`).join("\n")
    : "- 전공 실험 및 반도체·하드웨어 실습 역량을 꾸준히 정리하며 실무 경험을 쌓고 있습니다.";

  setText("mail-modal-title", `✉️ ${lab.prof}님 인턴십 컨택 메일 초안${gradeVal === "2" ? " (2-2 말 컨택 권장)" : ""}`);
  document.getElementById("mail-to-email").value = lab.email;
  document.getElementById("mail-subject").value = `[학부연구생/연구실인턴십 문의] ${major} ${gradeShort} OOO입니다.`;
  document.getElementById("mail-body").value = `안녕하세요, ${lab.prof}님.\n${major}에 재학 중인 ${gradeShort} OOO(학번: XXXXXXXX)입니다.\n\n평소 ${lab.targetJobs} 분야를 목표로 진로를 탐색·설계하던 중, 교수님 연구실의 "${lab.research}" 연구 분야에 관심을 갖게 되어 학부연구생(또는 연구실 인턴십) 참여 가능 여부를 여쭙고자 메일 드립니다.\n\n[간단한 제 이수 및 활동 현황]\n- 학년 / 평점: ${gradeShort} / ${gpaText} (4.5 만점)\n- 관련 이수(예정) 전공 과목: ${courseLine}\n- 관련 경험/활동:\n${archiveLine}\n\n바쁘시겠지만 교수님께서 가능하신 시간에 짧게 면담 기회를 주시면 감사하겠습니다.\n(※ 성적증명서 및 1-Page 지원 요약서(CV)를 함께 첨부드립니다.)\n\n긴 글 읽어주셔서 감사합니다.\nOOO 드림\n연락처: 010-XXXX-XXXX`;

  document.getElementById("lab-mail-modal").style.display = "flex";
}

function closeLabMailModal() {
  const m = document.getElementById("lab-mail-modal");
  if (m) m.style.display = "none";
}

async function copyLabMail() {
  const full = `받는 사람: ${document.getElementById("mail-to-email")?.value || ""}\n제목: ${document.getElementById("mail-subject")?.value || ""}\n\n${document.getElementById("mail-body")?.value || ""}`;
  try { await navigator.clipboard.writeText(full); alert("✅ 컨택 메일을 클립보드에 복사했습니다!"); }
  catch { alert("복사에 실패했습니다."); }
}

function openMailtoApp() {
  const to = encodeURIComponent(document.getElementById("mail-to-email")?.value || "");
  const subj = encodeURIComponent(document.getElementById("mail-subject")?.value || "");
  const body = encodeURIComponent(document.getElementById("mail-body")?.value || "");
  window.location.href = `mailto:${to}?subject=${subj}&body=${body}`;
}