// ==========================================================
// ⚖️ Sejong Career OS (v7.1) 기업 비교 · 직무 지도 · 학기별 로드맵
// ==========================================================

function initCompanyCompare() {
  const s1 = document.getElementById("cmp-slot-1");
  const s2 = document.getElementById("cmp-slot-2");
  const s3 = document.getElementById("cmp-slot-3");
  if (!s1 || !s2 || !s3) return;
  const opts = COMPANY_COMPARE.map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.company)} — ${escapeHTML(c.role)}</option>`).join("");
  s1.innerHTML = opts;
  s2.innerHTML = opts;
  s3.innerHTML = `<option value="none">(선택 안 함 — 1:1 비교)</option>` + opts;
  s1.value = "cmp-samsung-pe";
  s2.value = "cmp-asml";
  s3.value = "cmp-mobis";
  renderCompanyCompare();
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

function renderExplore(filter = "all") {
  const list = document.getElementById("explore-list");
  if (!list) return;
  const groups = {};
  (filter === "all" ? JOBS : JOBS.filter((j) => j.tags.includes(filter))).forEach((j) => {
    (groups[j.fieldGroup] ||= []).push(j);
  });
  list.innerHTML = Object.entries(groups).map(([name, items]) => `<div class="group-heading">${escapeHTML(name)}</div>` + items.map((job) => `
    <div class="job-card">
      <div class="job-category">${escapeHTML(job.category)}</div>
      <div class="job-title">${escapeHTML(job.title)}</div>
      <div class="tags"><span class="tag green">AI 대체 위험: ${escapeHTML(job.aiRisk)}</span><span class="tag orange">코딩 부담: ${escapeHTML(job.codingLabel)}</span><span class="tag purple">학사 진입: ${escapeHTML(job.bachelorFriendly)}</span></div>
      <p style="font-size:0.9rem; color:#334155;">${escapeHTML(job.summary)}</p>
      <div class="info-box"><strong>🏢 대표 기업:</strong> ${escapeHTML(job.companies)}<br/><strong>🎯 요구 스펙:</strong> ${escapeHTML(job.specs)}<br/><strong>📚 추천 과목:</strong> ${escapeHTML(job.subjects)}</div>
    </div>`).join("")).join("");
}

function filterJobs(type, btn) {
  document.querySelectorAll("#job-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderExplore(type);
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
      return `<div class="roadmap-item ${checked ? "done" : ""}"><label><input type="checkbox" ${checked ? "checked" : ""} onchange="toggleCheck('${escapeHTML(item.id)}')" /><span>${escapeHTML(item.text)}</span></label>${item.custom ? `<button class="btn-del" onclick="deleteCustomRoadmap('${escapeHTML(item.id)}')">✕</button>` : ""}</div>`;
    }).join("") + `</div>`;
  }).join("");
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  setText("roadmap-progress", `달성률 ${pct}% (${doneCount}/${total})`);
  const fillEl = document.getElementById("progress-fill");
  if (fillEl) fillEl.style.width = pct + "%";
}