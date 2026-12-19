// ==========================================================
// Career & Academic OS (v7.4) 프로필 · KPI 바 · 직무진단 · D-Day · 아카이브
// ==========================================================

function calcSejongGpaPct(gpaVal) {
  const n = Number(gpaVal);
  return Number.isFinite(n) && n > 0 ? ((n * 10) + 55).toFixed(1) : "";
}

function cleanMetricText(raw = "") {
  return String(raw || "").replace(/\s*\([^)]*\)/g, "").trim();
}

function ensureTab1KpiBar() {
  const tab = document.getElementById("tab-os");
  if (!tab || document.getElementById("os-kpi-bar")) return;
  const bar = document.createElement("div");
  bar.id = "os-kpi-bar";
  bar.className = "os-kpi-grid";
  const anchor = tab.querySelector(".grid-2-uneven");
  if (anchor) tab.insertBefore(bar, anchor);
  else tab.prepend(bar);
}

function renderTab1KpiBar() {
  ensureTab1KpiBar();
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
  const gpaSub = hasCalcGpa
    ? `백분율 ${pctStr}점 · 전공 ${s.majorGpa > 0 ? s.majorGpa.toFixed(2) : "-"}`
    : `백분율 ${pctStr}점 (프로필 기준)`;

  const ddays = readJson(KEYS.dday, []);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upcoming = (Array.isArray(ddays) ? ddays : [])
    .map((d) => ({ ...d, diff: Math.round((new Date(d.date + "T00:00:00") - today) / 86400000) }))
    .filter((d) => Number.isFinite(d.diff))
    .sort((a, b) => a.diff - b.diff);
  const nextDday = upcoming.find((d) => d.diff >= 0);
  const ddayVal = nextDday ? (nextDday.diff === 0 ? "D-DAY" : `D-${nextDday.diff}`) : (upcoming.length ? "예정 없음" : "일정 없음");
  const ddaySub = nextDday ? `${nextDday.title} (${nextDday.date})` : "우측 D-Day 카드에서 추가";
  const ddayCls = nextDday && nextDday.diff <= 14 ? "k-red" : "k-orange";

  const trackerObj = readJson(KEYS.appTracker, {});
  const trackedList = trackerObj && typeof trackerObj === "object" ? Object.values(trackerObj).filter((e) => e && e.status) : [];
  const activePipeCnt = trackedList.filter((e) => ["서류제출", "면접", "합격"].includes(e.status)).length;
  const archiveCnt = (readJson(KEYS.archive, []) || []).length;
  const starCnt = (readJson(KEYS.starVault, []) || []).length;

  const acCls = !s ? "" : (s.totalEarned >= totalTarget ? "k-green" : "");
  const abCls = !s ? "k-purple" : (s.dangerAlerts.length ? "k-red" : (s.certPassedCount >= 2 && abMet >= 6 ? "k-green" : "k-purple"));

  bar.innerHTML = [
    `<button type="button" class="os-kpi-card ${acCls}" onclick="switchTab('academy', document.getElementById('btn-tab-academy'))"><span class="os-kpi-label"><span>🎓 졸업 이수학점</span><span>↗</span></span><strong class="os-kpi-val">${s ? s.totalEarned : 0} / ${totalTarget}</strong><span class="os-kpi-sub">${s ? `예정포함 ${s.totalWithPlan}학점 (잔여 ${Math.max(0, totalTarget - s.totalEarned)})` : "학사 DB 로딩중"}</span></button>`,
    `<button type="button" class="os-kpi-card" onclick="switchTab('academy', document.getElementById('btn-tab-academy'))"><span class="os-kpi-label"><span>📊 평점 (GPA)</span><span>↗</span></span><strong class="os-kpi-val">${escapeHTML(gpaVal)} / 4.50</strong><span class="os-kpi-sub">${escapeHTML(gpaSub)}</span></button>`,
    `<button type="button" class="os-kpi-card ${abCls}" onclick="switchTab('academy', document.getElementById('btn-tab-academy'))"><span class="os-kpi-label"><span>🛡️ 인증 · ABEEK</span><span>↗</span></span><strong class="os-kpi-val">인증 ${s ? s.certPassedCount : 0}/2 · ${abMet}/6</strong><span class="os-kpi-sub">${s && s.dangerAlerts.length ? `🚨 위반경고 ${s.dangerAlerts.length}건 확인` : `전필 ${s ? s.majorReqEarned : 0}/33 · 전선 ${s ? s.majorElecEarned : 0}/39`}</span></button>`,
    `<button type="button" class="os-kpi-card ${ddayCls}" onclick="document.getElementById('dday-title')?.focus()"><span class="os-kpi-label"><span>⏳ 임박 D-Day</span><span>+</span></span><strong class="os-kpi-val">${escapeHTML(ddayVal)}</strong><span class="os-kpi-sub">${escapeHTML(ddaySub)}</span></button>`,
    `<button type="button" class="os-kpi-card k-green" onclick="switchTab('activity', document.getElementById('btn-tab-activity'))"><span class="os-kpi-label"><span>📌 지원 · 아카이브</span><span>↗</span></span><strong class="os-kpi-val">추적 ${trackedList.length} · 경험 ${archiveCnt}</strong><span class="os-kpi-sub">서류/면접 ${activePipeCnt}건 · STAR ${starCnt}건</span></button>`
  ].join("");
}

window.renderTab1KpiBar = renderTab1KpiBar;

function saveProfile() {
  writeJson(KEYS.profile, {
    major: document.getElementById("major").value,
    gpa: document.getElementById("gpa").value,
    codingPref: document.getElementById("codingPref").value,
    workStyle: document.getElementById("workStyle").value,
    english: document.getElementById("english").value,
    grade: document.getElementById("grade").value,
    exps: Array.from(document.querySelectorAll(".exp-check:checked")).map((el) => el.value)
  });
  setText("save-status", "✓ 저장 완료");
}

function loadProfile() {
  const p = readJson(KEYS.profile, null);
  if (!p) return;
  ["major", "gpa", "codingPref", "workStyle", "english", "grade"].forEach((id) => {
    if (p[id]) document.getElementById(id).value = p[id];
  });
  if (Array.isArray(p.exps)) {
    document.querySelectorAll(".exp-check").forEach((cb) => {
      cb.checked = p.exps.includes(cb.value);
    });
  }
}

function runDiagnosis() {
  saveProfile();
  renderTab1KpiBar();
  const gpa = parseFloat(document.getElementById("gpa").value) || 3.5;
  const codingPref = document.getElementById("codingPref").value;
  const workStyle = document.getElementById("workStyle").value;
  const english = document.getElementById("english").value;
  const grade = document.getElementById("grade").value;
  const exps = Array.from(document.querySelectorAll(".exp-check:checked")).map((el) => el.value);
  const archiveCount = readJson(KEYS.archive, []).length;

  const scored = JOBS.map((job) => {
    let score = 50;
    const reasons = [], gaps = [];

    if (codingPref === "low") {
      if (job.codingLevel === "low") { score += 28; reasons.push("코딩 부담이 거의 없어 적성에 부합"); }
      else if (job.codingLevel === "mid") { score -= 12; gaps.push("파이썬 코딩 역량 필요"); }
      else { score -= 35; gaps.push("C/C++ 개발이 핵심이라 부적합"); }
    } else if (codingPref === "mid") {
      if (job.codingLevel === "mid") { score += 25; reasons.push("파이썬/데이터 활용 강점 적합"); }
      else if (job.codingLevel === "low") { score += 16; reasons.push("데이터 역량을 현장 직무 강점으로 활용 가능"); }
    } else {
      if (job.codingLevel === "high") { score += 30; reasons.push("SW/개발 역량 극대화 가능"); }
      else if (job.codingLevel === "mid") score += 20;
    }

    if (workStyle === job.workStyle) {
      score += 20;
      reasons.push(workStyle === "field" ? "현장·실물·장비 중심 직무" : (workStyle === "people" ? "기술 소통·제안 중심 직무" : "설계·개발·분석 환경"));
    }

    if (gpa >= job.minGpa + 0.3) score += 6;
    else if (gpa < job.minGpa) { score -= 8; gaps.push(`안정적 서류 통과를 위해 학점 ${(job.minGpa + 0.1).toFixed(1)} 이상 목표`); }

    if (english === "ih") {
      score += (job.id === "semi-cs" || job.id === "fae") ? 10 : 5;
      reasons.push("우수한 영어 회화 스펙 보유");
    } else {
      gaps.push((job.id === "semi-cs" || job.id === "fae") ? "외국계/소통 직무 특성상 OPIc IH~AL 이상 필수" : "대기업 서류 방어용 OPIc IH 또는 토스 AL 권장");
    }

    if (job.id.startsWith("semi")) {
      if (exps.includes("fab")) { score += 6; reasons.push("반도체 공정실습 보유"); }
      else gaps.push("방학 중 나노종합기술원/IDEC 등 반도체 공정실습 수료 권장");
    }
    if (job.id === "hw-test") {
      if (exps.includes("hw")) { score += 6; reasons.push("계측기/회로 실습 보유"); }
      else gaps.push("전공 실험 오실로스코프·계측기 검증 경험 정리 필요");
    }
    if (exps.includes("intern")) { score += 7; reasons.push("현장실습/인턴 실무 보유"); }
    else if (exps.includes("lab")) { score += 4; reasons.push("학부연구생 경험 보유"); }
    else gaps.push(grade === "2" ? "3학년 전후 연구실인턴십 또는 IPP 현장실습 목표 설정" : "인턴·현장실습 또는 학부연구생 실무 검증 보강 필요");

    if (archiveCount >= 3) score += 3;
    return { ...job, score: Math.max(15, Math.min(99, score)), reasons, gaps };
  }).sort((a, b) => b.score - a.score);

  const diagEl = document.getElementById("diagnosis-result");
  if (diagEl) {
    diagEl.innerHTML = `<div class="card"><h2>📊 실시간 맞춤 직무 진단 (TOP 4)</h2>` +
      scored.slice(0, 4).map((job, idx) => `
        <div class="job-card">
          <div class="job-header">
            <div><div class="job-category">추천 ${idx + 1}순위 • ${escapeHTML(job.category)}</div><div class="job-title">${escapeHTML(job.title)}</div></div>
            <div class="match-score ${job.score >= 80 ? "high" : ""}">적합도 ${job.score}%</div>
          </div>
          <p style="margin-top:8px; font-size:0.9rem; color:#334155;">${escapeHTML(job.summary)}</p>
          <div class="metrics">
            <div class="metric-item" title="${escapeHTML(job.codingLabel)}">코딩 비중<strong>${escapeHTML(cleanMetricText(job.codingLabel))}</strong></div>
            <div class="metric-item">AI 대체 위험<strong>${escapeHTML(job.aiRisk)}</strong></div>
            <div class="metric-item" title="${escapeHTML(job.bachelorFriendly)}">학사 채용<strong>${escapeHTML(cleanMetricText(job.bachelorFriendly))}</strong></div>
          </div>
          <div class="info-box"><strong>🏢 현실 도전 기업:</strong> ${escapeHTML(job.companies)}<br/><strong>📚 추천 핵심 과목:</strong> ${escapeHTML(job.subjects)}<br/>${job.reasons.length ? `<strong>✅ 강점:</strong> ${escapeHTML(job.reasons.join(" · "))}` : ""}</div>
          ${job.gaps.length ? `<div class="info-box gap"><strong>⚡ 보완 과제(Gap):</strong><ul>${job.gaps.map((g) => `<li>${escapeHTML(g)}</li>`).join("")}</ul></div>` : ""}
        </div>`).join("") + `</div>`;
  }
  notifyAiContextUpdated();
}

function addDdayEntry(title, date) {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle || !date) return false;
  const list = readJson(KEYS.dday, []);
  if (list.some((d) => d.title === cleanTitle && d.date === date)) return "dup";
  list.push({ id: Date.now(), title: cleanTitle, date });
  list.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, list);
  renderDdays();
  notifyAiContextUpdated();
  return true;
}

function addDday() {
  const title = (document.getElementById("dday-title").value || "").trim();
  const date = document.getElementById("dday-date").value;
  if (!title || !date) { alert("일정명과 날짜를 모두 입력해 주세요."); return; }
  addDdayEntry(title, date);
  document.getElementById("dday-title").value = "";
}

function deleteDday(id) {
  writeJson(KEYS.dday, readJson(KEYS.dday, []).filter((x) => x.id !== id));
  renderDdays();
  notifyAiContextUpdated();
}

function renderDdays() {
  const box = document.getElementById("dday-list");
  if (!box) return;
  const list = readJson(KEYS.dday, []);
  if (!Array.isArray(list) || !list.length) {
    box.innerHTML = `<p class="subtext" style="margin:0;">등록된 일정이 없습니다. 위 입력창에서 수강신청·어학시험·공고 마감 D-Day를 추가하세요.</p>`;
    renderTab1KpiBar();
    return;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  box.innerHTML = list.map((item) => {
    const diff = Math.round((new Date(item.date + "T00:00:00") - today) / 86400000);
    const badge = diff === 0 ? "D-DAY" : (diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`);
    const cls = diff < 0 ? "past" : (diff <= 14 ? "urgent" : "");
    return `
      <div class="dday-item">
        <div><div style="font-weight:700; font-size:0.86rem;">${escapeHTML(item.title)}</div><small style="color:var(--muted);">${escapeHTML(item.date)}</small></div>
        <div style="display:flex; align-items:center; gap:6px;"><span class="dday-badge ${cls}">${badge}</span><button class="btn-del" onclick="deleteDday(${Number(item.id)})">✕</button></div>
      </div>`;
  }).join("");
  renderTab1KpiBar();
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
    box.innerHTML = `<p class="subtext" style="margin:0;">아직 기록된 경험이 없습니다. 실험 수업에서 오실로스코프를 다룬 경험이나 교육 수료부터 하나씩 쌓아두세요.</p>`;
    renderTab1KpiBar();
    return;
  }
  box.innerHTML = list.map((item) => {
    const linkedCnt = vault.filter((v) => String(v.sourceArchiveId) === String(item.id)).length;
    return `
      <div class="archive-item">
        <div style="flex:1;">
          <div class="tags" style="margin:0 0 4px;">
            <span class="tag purple">${escapeHTML(item.category)}</span>
            <span class="tag">${escapeHTML(item.date)}</span>
            ${linkedCnt > 0 ? `<button type="button" class="archive-star-link" onclick="openStarVaultForArchive('${escapeHTML(item.id)}')">✍️ STAR 초안 ${linkedCnt}건 열기</button>` : ""}
          </div>
          <div style="font-weight:800; font-size:0.94rem;">${escapeHTML(item.title)}</div>
          ${item.detail ? `<div style="font-size:0.85rem; color:#475569; margin-top:2px;">${escapeHTML(item.detail)}</div>` : ""}
        </div>
        <button class="btn-del" onclick="deleteArchiveItem('${escapeHTML(item.id)}')">✕</button>
      </div>`;
  }).join("");
  renderTab1KpiBar();
}