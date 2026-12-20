// ==========================================================
// ⚖️ Career & Academic OS (v8.0) 기업 비교(10) · 28사 밸류체인 · 전체 직무(40) · 로드맵
// ==========================================================

let currentJobFilter = "all";
let currentVcFilter = "all";

function getJobLabKeyword(job) {
  const id = job?.id || "";
  if (["disp-proc", "disp-drv", "med-hw", "robot-hw"].includes(id)) return "광학";
  if (["semi-rnd", "semi-process", "semi-equip", "semi-eval", "semi-pkg", "semi-test", "semi-cs", "ic-analog", "gov-rd", "biz-cqe"].includes(id)) return "소자";
  if (["ic-digital", "ic-dv", "ic-pd", "embedded"].includes(id)) return "SoC";
  if (["hw-test", "hw-cert", "def-rf", "def-sys", "hw-design", "ce-hw", "power-eq", "power-pub", "semi-infra"].includes(id)) return "EMC";
  if (["telco-net", "broadcast-tech", "ict-sec", "ict-infra"].includes(id)) return "통신";
  if (id === "vision-ai") return "영상";
  if (id === "fae" || id === "tse") return "회로";
  return "";
}

function initCompanyCompare() {
  const s1 = document.getElementById("cmp-slot-1");
  const s2 = document.getElementById("cmp-slot-2");
  const s3 = document.getElementById("cmp-slot-3");
  if (s1 && s2 && s3) {
    const opts = COMPANY_COMPARE.map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.company)} — ${escapeHTML(c.role)}</option>`).join("");
    s1.innerHTML = opts;
    s2.innerHTML = opts;
    s3.innerHTML = `<option value="none">(선택 안 함 — 1:1 비교)</option>` + opts;
    s1.value = COMPANY_COMPARE.some((c) => c.id === "cmp-fae") ? "cmp-fae" : COMPANY_COMPARE[0].id;
    s2.value = COMPANY_COMPARE.some((c) => c.id === "cmp-cqe") ? "cmp-cqe" : (COMPANY_COMPARE[1]?.id || COMPANY_COMPARE[0].id);
    s3.value = COMPANY_COMPARE.some((c) => c.id === "cmp-asml") ? "cmp-asml" : "none";
    renderCompanyCompare();
  }
  renderValueChain();
}

function renderCompanyCompare() {
  const picked = ["cmp-slot-1", "cmp-slot-2", "cmp-slot-3"]
    .map((id) => COMPANY_COMPARE.find((c) => c.id === document.getElementById(id)?.value))
    .filter(Boolean);
  const box = document.getElementById("compare-table-box");
  if (!box || !picked.length) return;
  const rows = [
    ["핵심 포지션", "badge"], ["💰 초봉/보상", "salary"], ["📍 실제 근무지", "location"],
    ["🏭 근무 환경", "workEnv"], ["💻 코딩 비중", "coding"], ["🗣️ 영어 중요도", "english"],
    ["🎯 학사 합격 컷", "bachelorCut"], ["🛡️ AI 대체 위험", "aiSafety"],
    ["✅ 최대 강점", "pros"], ["⚠️ 현실 단점", "cons"]
  ];
  box.innerHTML = `<div class="md-table-wrap"><table class="md-table compare-table"><thead><tr><th style="width:130px;">비교 항목</th>${picked.map((c) => `<th class="cmp-col-head">${escapeHTML(c.company)}<br/><small style="font-weight:500; opacity:0.9;">${escapeHTML(c.role)}</small></th>`).join("")}</tr></thead><tbody>${rows.map(([l, k]) => `<tr><td class="cmp-row-label">${l}</td>${picked.map((c) => `<td>${escapeHTML(c[k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function jumpToActivitySearch(keyword) {
  const cleanKw = String(keyword || "").split(/[(\s·]/)[0].trim();
  if (typeof navigateToAppSection === "function") navigateToAppSection("activity");
  const inp = document.getElementById("activity-search");
  if (inp) {
    inp.value = cleanKw;
    if (typeof renderActivities === "function") renderActivities();
    inp.focus();
  }
}

function filterValueChain(stage, btn) {
  currentVcFilter = stage || "all";
  document.querySelectorAll("#vc-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderValueChain();
}

function renderValueChain() {
  const list = document.getElementById("value-chain-list");
  if (!list || typeof VALUE_CHAIN_COMPANIES === "undefined") return;
  const kw = (document.getElementById("vc-search")?.value || "").trim().toLowerCase();

  const matched = VALUE_CHAIN_COMPANIES.filter((v) => {
    const stageOk = currentVcFilter === "all" || v.stage === currentVcFilter;
    const hay = `${v.stage} ${v.company} ${v.tier} ${v.products} ${v.roles} ${v.location} ${v.careerNote}`.toLowerCase();
    return stageOk && (!kw || hay.includes(kw));
  });

  setText("vc-count-badge", `${matched.length} / ${VALUE_CHAIN_COMPANIES.length}개사`);
  if (!matched.length) {
    list.innerHTML = `<p class="subtext" style="margin:0;">검색 조건에 맞는 기업이 없습니다. 다른 키워드나 [전체]를 선택해 주세요.</p>`;
    return;
  }

  const groups = {};
  matched.forEach((v) => { (groups[v.stage] ||= []).push(v); });

  list.innerHTML = Object.entries(groups).map(([stage, items]) => `
    <div class="group-heading">${escapeHTML(stage)} <span class="tag neutral" style="margin-left:6px; vertical-align:middle;">${items.length}</span></div>
    <div class="vc-grid">
      ${items.map((v) => {
        const isLowMath = String(v.mathLoad || "").includes("낮음");
        return `
          <div class="vc-card">
            <div class="vc-card-head">
              <div>
                <div class="vc-company">${escapeHTML(v.company)}</div>
                <div class="vc-tier">${escapeHTML(v.tier)}</div>
              </div>
              <button type="button" class="btn-sub" style="padding:3px 8px; font-size:0.72rem;" data-kw="${escapeHTML(v.company)}" onclick="jumpToActivitySearch(this.dataset.kw)">📢 공고 ↗</button>
            </div>
            <div class="tags" style="margin:5px 0;">
              <span class="tag ${isLowMath ? "green" : "orange"}">수학: ${escapeHTML(v.mathLoad)}</span>
              <span class="tag neutral">영어: ${escapeHTML(v.english)}</span>
              <span class="tag neutral">📍 ${escapeHTML(v.location)}</span>
            </div>
            <div class="vc-meta">
              <div><strong>주력 제품:</strong> ${escapeHTML(v.products)}</div>
              <div><strong>진입 직무:</strong> <span class="vc-roles">${escapeHTML(v.roles)}</span></div>
            </div>
            <div class="vc-note">💡 ${escapeHTML(v.careerNote)}</div>
          </div>`;
      }).join("")}
    </div>`).join("");
}

function renderExplore(filter) {
  if (filter !== undefined) currentJobFilter = filter;
  const list = document.getElementById("explore-list");
  if (!list) return;
  const kw = (document.getElementById("job-search")?.value || "").trim().toLowerCase();
  const votes = typeof getExploreVotes === "function" ? getExploreVotes() : {};

  const matched = JOBS.filter((j) => {
    const matchFilter = currentJobFilter === "all" || (j.tags || []).includes(currentJobFilter);
    const haystack = `${j.fieldGroup} ${j.category} ${j.title} ${j.companies} ${j.summary} ${j.subjects} ${j.specs} ${j.mathLabel || ""}`.toLowerCase();
    return matchFilter && (!kw || haystack.includes(kw));
  });
  const groups = {};
  matched.forEach((j) => { (groups[j.fieldGroup] ||= []).push(j); });
  setText("job-count-badge", `${Object.keys(groups).length}대 분야 · ${matched.length}직무`);

  if (!matched.length) {
    list.innerHTML = `<p class="subtext" style="margin:0;">검색·필터 조건과 일치하는 직무가 없습니다. 다른 키워드나 [전체]를 선택해 주세요.</p>`;
    return;
  }

  list.innerHTML = Object.entries(groups).map(([name, items]) => `<div class="group-heading">${escapeHTML(name)} <span class="tag neutral" style="margin-left:6px; vertical-align:middle;">${items.length}</span></div>` + items.map((job) => {
    const cr = typeof window.getJobCourseReadiness === "function" ? window.getJobCourseReadiness(job) : { total: 0, earned: [], planned: [], missing: [] };
    const labKw = getJobLabKeyword(job);
    const mLvl = job.mathLevel || "mid";
    const mathTagCls = mLvl === "low" ? "green" : (mLvl === "high" ? "red" : "neutral");
    const mathTagTxt = job.mathLabel ? `수학: ${cleanMetricText(job.mathLabel)}` : (mLvl === "low" ? "수학 낮음" : (mLvl === "high" ? "수학 높음" : "수학 중간"));
    const grpVote = job.exploreGroup ? votes[job.exploreGroup] : "";
    const voteBadge = grpVote === "like" ? `<span class="tag green">❤️ 관심군</span>` : (grpVote === "skip" ? `<span class="tag neutral">❌ 소거됨</span>` : "");
    const crTag = cr.total > 0
      ? `<span class="tag ${(cr.earned.length + cr.planned.length) >= Math.ceil(cr.total * 0.5) ? "green" : "neutral"}">📚 과목 ${cr.earned.length}/${cr.total}${cr.planned.length ? ` (+${cr.planned.length})` : ""}</span>`
      : "";
    const crLine = cr.total > 0
      ? `<br/><strong>✅ 내 과목 준비도:</strong> 이수 ${cr.earned.length}/${cr.total}${cr.planned.length ? ` · 예정 ${cr.planned.length}과목` : ""}${cr.missing.length ? ` · 미계획: ${escapeHTML(cr.missing.join(", "))}` : " · 추천과목 모두 배치됨!"}`
      : "";
    return `
    <div class="job-card" style="${grpVote === "skip" ? "opacity:0.62;" : ""}">
      <div class="job-header">
        <div>
          <div class="job-category">${escapeHTML(job.category)}</div>
          <div class="job-title">${escapeHTML(job.title)}</div>
        </div>
        <div class="job-quick-actions">
          ${labKw ? `<button type="button" class="btn-sub job-jump-btn" data-kw="${escapeHTML(labKw)}" onclick="navigateToAppSection('explore', 'labs', { labSearch: this.dataset.kw })">🔬 연구실(${escapeHTML(labKw)})</button>` : ""}
          <button type="button" class="btn-sub job-jump-btn" onclick="navigateToAppSection('academy', 'courses')">📚 교과목 ↗</button>
        </div>
      </div>
      <div class="tags">
        <span class="tag ${mathTagCls}">📉 ${escapeHTML(mathTagTxt)}</span>
        ${job.bizFit === "high" ? `<span class="tag purple">🤝 문과·소통 강점</span>` : ""}
        <span class="tag neutral">코딩: ${escapeHTML(cleanMetricText(job.codingLabel))}</span>
        <span class="tag neutral">AI 위험: ${escapeHTML(job.aiRisk)}</span>
        <span class="tag neutral">권장 ${Number(job.minGpa || 3.3).toFixed(1)}+</span>
        ${crTag}${voteBadge}
      </div>
      <p class="job-summary-text">${escapeHTML(job.summary)}</p>
      <div class="info-box"><strong>🏢 대표 기업:</strong> ${escapeHTML(job.companies)}<br/><strong>🎯 요구 스펙:</strong> ${escapeHTML(job.specs)}<br/><strong>📚 추천 과목:</strong> ${escapeHTML(job.subjects)}${crLine}</div>
    </div>`;
  }).join("")).join("");
}

function filterJobs(type, btn) {
  currentJobFilter = type || "all";
  document.querySelectorAll("#job-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderExplore(currentJobFilter);
}

function toggleCheck(id) {
  let saved = readJson(KEYS.checklist, []);
  saved = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
  writeJson(KEYS.checklist, saved);
  renderRoadmap();
}

function addCustomRoadmap() {
  const phaseKey = document.getElementById("rm-phase").value;
  const text = (document.getElementById("rm-text").value || "").trim();
  if (!text) { alert("목표 내용을 입력해 주세요."); return; }
  const custom = readJson(KEYS.customRoadmap, []);
  custom.push({ id: "crm-" + Date.now(), phaseKey, text });
  writeJson(KEYS.customRoadmap, custom);
  document.getElementById("rm-text").value = "";
  renderRoadmap();
}

function deleteCustomRoadmap(id) {
  writeJson(KEYS.customRoadmap, readJson(KEYS.customRoadmap, []).filter((x) => x.id !== id));
  writeJson(KEYS.checklist, readJson(KEYS.checklist, []).filter((x) => x !== id));
  renderRoadmap();
}

function renderRoadmap() {
  const saved = readJson(KEYS.checklist, []);
  const custom = readJson(KEYS.customRoadmap, []);
  const list = document.getElementById("roadmap-list");
  if (!list) return;
  let total = 0, doneCount = 0;
  list.innerHTML = ROADMAP_ITEMS.map((phase) => {
    const pk = phase.phase.includes("2학년") ? "2학년" : (phase.phase.includes("3학년") ? "3학년" : "4학년");
    const merged = [...phase.items.map((x) => ({ ...x, custom: false })), ...custom.filter((c) => c.phaseKey === pk).map((c) => ({ ...c, custom: true }))];
    total += merged.length;
    return `<div class="roadmap-phase"><h3>${escapeHTML(phase.phase)}</h3>` + merged.map((item) => {
      const checked = saved.includes(item.id);
      if (checked) doneCount++;
      return `<div class="roadmap-item ${checked ? "done" : ""}"><label><input type="checkbox" ${checked ? "checked" : ""} data-id="${escapeHTML(item.id)}" onchange="toggleCheck(this.dataset.id)" /><span>${escapeHTML(item.text)}</span></label>${item.custom ? `<button type="button" class="btn-del" data-id="${escapeHTML(item.id)}" onclick="deleteCustomRoadmap(this.dataset.id)">✕</button>` : ""}</div>`;
    }).join("") + `</div>`;
  }).join("");
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  setText("roadmap-progress", `달성률 ${pct}% (${doneCount}/${total})`);
  setText("roadmap-mini-pct", `${pct}%`);
  const fillEl = document.getElementById("progress-fill");
  if (fillEl) fillEl.style.width = pct + "%";
}