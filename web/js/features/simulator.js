// ==========================================================
// Sejong Career OS (v7.2) 2~4학년 학기별 이수계획 시뮬레이터
//  - 미이수 공필(글쓰기·영어·창업1·취창업) 포함 전체 배치 허용
//  - 학기 상한 · 선후수 시간순 · ABEEK 설계/전문교양 6택2 실시간 검증
// ==========================================================

const HW11_SIM_PRESET = {
  "2학년 1학기": ["ge-eng", "msc-bphys", "m-21-elec", "m-21-logic", "m-21-math2", "ge-e3"],
  "2학년 2학기": ["m-22-pe", "m-22-d1", "m-22-sig", "m-22-lab", "ge-e1", "ge-e6"],
  "3학년 1학기": ["m-31-ec1", "m-31-semi", "m-31-em1", "m-31-comm", "m-31-dcomm", "m-31-optlab"],
  "3학년 2학기": ["m-32-opto", "m-32-dcomm2", "m-32-ec2", "m-32-disp", "m-32-em2", "m-32-d2"],
  "4학년 1학기": ["m-41-d2ec", "m-41-capA", "m-41-fab", "m-41-rf", "m-41-wireless", "m-41-g1"],
  "4학년 2학기": ["m-42-ant", "m-42-led", "m-42-g2", "m-42-kmooc"]
};

function saveSimConfig() {
  const cfg = getSimConfig();
  cfg.maxCredits = Number(document.getElementById("sim-max-credits")?.value) || 18;
  saveSimConfigObj(cfg);
  renderSimulator();
}

function moveSimCourse(courseId, newSem) {
  if (!SIM_SEMESTERS.includes(newSem)) return;
  const cfg = getSimConfig(), base = getAllCourses().find((c) => c.id === courseId);
  if (!base) return;
  if (newSem === base.sem) delete cfg.overrides[courseId]; else cfg.overrides[courseId] = newSem;
  saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
}

function removeSimPlanned(courseId) {
  const grades = getCourseGradesMap();
  if (grades[courseId] === "PLAN") { delete grades[courseId]; saveCourseGradesMap(grades); }
  const cfg = getSimConfig(); delete cfg.overrides[courseId]; saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
}

function addSimCourseToSem(sem) {
  const courseId = document.getElementById("sim-add-sel-" + sem.replace(/\s+/g, "-"))?.value || "";
  if (!courseId) return;
  const grades = getCourseGradesMap(); grades[courseId] = "PLAN"; saveCourseGradesMap(grades);
  const cfg = getSimConfig(), base = getAllCourses().find((c) => c.id === courseId);
  if (base && sem !== base.sem) cfg.overrides[courseId] = sem; else delete cfg.overrides[courseId];
  saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
}

function applyHw11RoadmapPreset() {
  if (!confirm("이수완료 성적은 보존하고, 미이수 필수·비코딩 HW 11과목 조합(130학점)을 2~4학년에 자동 배치할까요?")) return;
  const grades = getCourseGradesMap(), cfg = getSimConfig(), all = getAllCourses();
  Object.keys(grades).forEach((id) => { if (grades[id] === "PLAN") delete grades[id]; });
  cfg.overrides = {};
  let placed = 0;
  const extraNotes = [];
  const placeIfNeeded = (id, sem) => {
    if (!isGradeEarned(grades[id])) {
      const base = all.find((c) => c.id === id);
      if (!base) return;
      grades[id] = "PLAN";
      if (base.sem !== sem) cfg.overrides[id] = sem;
      placed++;
    }
  };

  Object.entries(HW11_SIM_PRESET).forEach(([sem, ids]) => ids.forEach((id) => placeIfNeeded(id, sem)));

  // 미이수 공통필수(글쓰기·창업1·취창업) 누락 방지 안전 배치
  if (!isGradeEarned(grades["cc-startup"])) {
    const startupSem = cfg.maxCredits >= 18 ? "2학년 1학기" : "4학년 2학기";
    placeIfNeeded("cc-startup", startupSem);
    extraNotes.push(`창업과기업가정신1 → ${startupSem}`);
  }
  if (!isGradeEarned(grades["cc-career2"])) {
    placeIfNeeded("cc-career2", "4학년 2학기");
    extraNotes.push("취창업과진로설계 → 4학년 2학기");
  }
  if (!isGradeEarned(grades["ge-write"])) {
    placeIfNeeded("ge-write", "4학년 2학기");
    extraNotes.push("문제해결을위한글쓰기와발표 → 4학년 2학기 임시 배치(가급적 2학년 교양과 맞교환 권장)");
  }

  saveCourseGradesMap(grades);
  saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
  const extraMsg = extraNotes.length ? `\n\n[미이수 공통필수 추가 배치]\n- ${extraNotes.join("\n- ")}` : "";
  alert(`비코딩 HW 최적 시간표 ${placed}과목을 자동 배치했습니다.${extraMsg}\n\n※ 포털의 실제 기이수·당학기 수강중 과목이 있다면 먼저 성적/PLAN을 반영한 뒤 사용하세요.`);
}

function resetPlannedOnly() {
  if (!confirm("수강예정(PLAN) 과목과 학기 이동 설정만 초기화할까요? (이수완료 성적은 유지됩니다)")) return;
  const grades = getCourseGradesMap();
  Object.keys(grades).forEach((id) => { if (grades[id] === "PLAN") delete grades[id]; });
  saveCourseGradesMap(grades);
  const cfg = getSimConfig(); cfg.overrides = {}; saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
}

function printSimulator() {
  document.body.classList.add("print-mode-simulator");
  const cleanup = () => document.body.classList.remove("print-mode-simulator");
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1200);
}

function renderFlowNode(course, grades, brokenIds) {
  if (!course) return `<span class="flow-node">-</span>`;
  const g = grades[course.id] || "", earned = isGradeEarned(g), plan = g === "PLAN";
  const cls = brokenIds.has(course.id) ? "broken" : (earned ? "earned" : (plan ? "planned" : ""));
  const shortSem = getEffectiveSem(course)
    .replace("학년 ", "-").replace("학기", "")
    .replace("2~4학년 공통필수", "공필")
    .replace("2~4학년 균형·전문교양", "균형");
  return `<span class="flow-node ${cls}">${escapeHTML(course.name.split(" [")[0].split(" (")[0])}${(earned || plan) ? ` (${escapeHTML(shortSem)})` : ""}</span>`;
}

function formatUnassignedOptionLabel(c) {
  const shortName = c.name.split(" [")[0];
  let prefix = "";
  if (c.isAbeekGeReq) prefix = "[인필] ";
  else if (c.academicType === "common") prefix = "[공필] ";
  else if (c.academicType === "balance") prefix = c.isAbeekGeSel ? "[ABEEK지정] " : "[균필/비지정] ";
  else if (c.abeekCat === "msc") prefix = "[MSC] ";
  return `${prefix}${shortName} (${c.credits})`;
}

function renderSimulator() {
  const board = document.getElementById("sim-board");
  if (!board) return;
  const cfg = getSimConfig(), maxSel = document.getElementById("sim-max-credits");
  if (maxSel) maxSel.value = String(cfg.maxCredits);
  const all = getAllCourses(), byId = Object.fromEntries(all.map((c) => [c.id, c])), grades = getCourseGradesMap(), s = computeAcademicStats();

  const semGroups = Object.fromEntries(SIM_SEMESTERS.map((sem) => [sem, []]));
  all.forEach((c) => {
    if (isGradeActive(grades[c.id])) {
      const eff = getEffectiveSem(c, cfg);
      if (semGroups[eff]) semGroups[eff].push(c);
    }
  });
  const overAlerts = [];
  SIM_SEMESTERS.forEach((sem) => {
    const cap = sem === "계절학기" ? 6 : cfg.maxCredits;
    const cr = semGroups[sem].reduce((a, c) => a + (Number(c.credits) || 3), 0);
    if (cr > cap) overAlerts.push(`[학점 상한 초과] ${sem}: ${cr}/${cap}학점 (${cr - cap}학점 초과)`);
  });

  const strip = document.getElementById("sim-summary-strip");
  if (strip) {
    const issueCnt = s.dangerAlerts.length + overAlerts.length;
    const k = (l, v, ok, bad) => `<div class="sim-kpi ${bad ? "bad" : (ok ? "ok" : "")}"><span>${l}</span><strong>${v}</strong></div>`;
    strip.innerHTML = [
      k("총학점(예정포함)", `${s.totalWithPlan}/130`, s.totalWithPlan >= 130, false),
      k("전필(초과이월)", `${s.majorReqWithPlan}/33`, s.majorReqWithPlan >= 33, false),
      k("전선(이월합산)", `${s.majorElecWithPlan}/39`, s.majorElecWithPlan >= 39, false),
      k("ABEEK MSC", `${s.abeekMscWithPlan}/27`, s.abeekMscWithPlan >= 27, false),
      k("일반영역", `${s.genAreaWithPlan}/24`, s.genAreaWithPlan >= 24, false),
      k("설계학점", `${s.designWithPlan}/9`, s.designWithPlan >= 9, false),
      k("실험필수", `${s.labWithPlan}/1+`, s.labWithPlan >= 1, false),
      k("위반/초과 경고", `${issueCnt}건`, issueCnt === 0, issueCnt > 0)
    ].join("");
  }

  const alertEl = document.getElementById("sim-alerts-box");
  if (alertEl) {
    const errs = [...overAlerts, ...s.dangerAlerts];
    alertEl.innerHTML = errs.length
      ? `<div class="info-box danger"><strong>🚨 시뮬레이터 즉시 점검 경고 (${errs.length}건)</strong><ul>${errs.map((e) => `<li>${escapeHTML(e)}</li>`).join("")}</ul></div>`
      : (s.plannedCourses.length + s.takenCourses.length > 0
        ? `<div class="info-box ok"><strong>✅ 학기 상한 · 선후수 · 설계 체인 정상!</strong> (HW11: ${s.hw11ActiveCount}/11 · 균필 ${Math.min(s.balanceAreasActiveCount, 3)}/3영역 · ABEEK지정 ${s.abeekGeSelActiveCount}/2과목)</div>`
        : `<div class="info-box">상단 <strong>[🚀 비코딩 HW 최적 시간표 배치]</strong> 버튼을 눌러 2~4학년 계획을 자동 생성해 보세요.</div>`);
  }

  const flowEl = document.getElementById("sim-prereq-flow");
  if (flowEl) {
    const elems = all.filter((c) => c.designStep === 2 && isGradeActive(grades[c.id]));
    const capNode = isGradeActive(grades["m-41-capA"]) ? byId["m-41-capA"] : (isGradeActive(grades["m-42-capB"]) ? byId["m-42-capB"] : byId["m-41-capA"]);
    const geOk = s.abeekGeSelActiveCount >= 2 && s.balanceAreasActiveCount >= 3;
    flowEl.innerHTML = `
      <div class="flow-row"><span class="flow-row-label">공필 / 균필</span>${renderFlowNode(byId["ge-write"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["ge-phil"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["ge-eng"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["cc-startup"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["cc-career2"], grades, s.brokenCourseIds)}<span class="flow-node ${geOk ? "earned" : (s.abeekGeSelActiveCount ? "planned" : "")}">균필 ${Math.min(s.balanceAreasActiveCount, 3)}/3 · 지정 ${s.abeekGeSelActiveCount}/2</span></div>
      <div class="flow-row"><span class="flow-row-label">ABEEK 설계</span>${renderFlowNode(byId["m-22-d1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${elems.length >= 2 ? elems.slice(0, 3).map((e) => renderFlowNode(e, grades, s.brokenCourseIds)).join(" ") : `<span class="flow-node ${elems.length ? "planned" : ""}">요소설계 (${elems.length}/2과목)</span>`}<span class="flow-arrow">→</span>${renderFlowNode(capNode, grades, s.brokenCourseIds)}</div>
      <div class="flow-row"><span class="flow-row-label">필수 선후수</span>${renderFlowNode(byId["msc-calc1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-22-pe"], grades, s.brokenCourseIds)}<span style="margin:0 6px; color:#cbd5e1;">|</span>${renderFlowNode(byId["m-22-sig"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-31-comm"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["m-31-dsp"], grades, s.brokenCourseIds)}</div>
      <div class="flow-row"><span class="flow-row-label">회로 / 전자기</span>${renderFlowNode(byId["m-31-ec1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-32-ec2"], grades, s.brokenCourseIds)}<span style="margin:0 6px; color:#cbd5e1;">|</span>${renderFlowNode(byId["m-31-em1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-32-em2"], grades, s.brokenCourseIds)}</div>`;
  }

  const unassignedRank = (c) => {
    if (c.isAbeekGeReq) return 0;
    if (c.academicType === "common") return 1;
    if (c.id === "msc-bphys") return 2;
    if (c.priority === "must") return 3;
    if (c.isAbeekGeSel) return 4;
    if (c.academicType === "balance") return 6;
    return 5;
  };
  const unassigned = all.filter((c) => !isGradeActive(grades[c.id]))
    .sort((a, b) => (unassignedRank(a) - unassignedRank(b)) || a.name.localeCompare(b.name, "ko"));

  board.innerHTML = SIM_SEMESTERS.map((sem) => {
    const items = semGroups[sem], cap = sem === "계절학기" ? 6 : cfg.maxCredits;
    const semCr = items.reduce((a, c) => a + (Number(c.credits) || 3), 0);
    const stCls = semCr > cap ? "over" : (semCr >= cap - 1 && sem !== "계절학기" ? "warn" : "");
    return `<div class="sim-sem-card ${stCls}"><div class="sim-sem-head"><span class="sim-sem-name">${escapeHTML(sem)}</span><span class="sim-cr-pill ${stCls}">${semCr} / ${cap}학점${semCr > cap ? " 초과!" : ""}</span></div><div class="sim-sem-bar"><div class="sim-sem-fill" style="width:${Math.min(100, Math.round((semCr / cap) * 100))}%;"></div></div><div class="sim-course-list">${items.length ? items.map((c) => {
      const g = grades[c.id] || "", earned = isGradeEarned(g), broken = s.brokenCourseIds.has(c.id);
      const geTag = c.isAbeekGeReq ? `<span class="tag purple">인필</span>` : (c.isAbeekGeSel ? `<span class="tag green">1타2피</span>` : (c.academicType === "balance" ? `<span class="tag orange">ABEEK✕</span>` : ""));
      return `<div class="sim-chip ${broken ? "broken" : (earned ? "earned" : "planned")}"><div class="sim-chip-top"><div class="sim-chip-title">${escapeHTML(c.name.split(" [")[0])} <small style="color:var(--muted);">(${c.credits})</small></div>${earned ? `<span class="tag green" style="flex-shrink:0;">완료 ${escapeHTML(g)}</span>` : `<div class="sim-chip-actions"><select class="sim-move-sel" aria-label="학기 이동" onchange="moveSimCourse('${escapeHTML(c.id)}', this.value)">${SIM_SEMESTERS.map((os) => `<option value="${escapeHTML(os)}" ${os === sem ? "selected" : ""}>${escapeHTML(os.replace("학년 ", "-").replace("학기", ""))}</option>`).join("")}</select><button class="btn-del" onclick="removeSimPlanned('${escapeHTML(c.id)}')" title="계획 해제">✕</button></div>`}</div><div class="sim-chip-meta">${HW11_MAJOR_REQ_IDS.includes(c.id) ? `<span class="tag yellow">HW11</span>` : ""}${geTag}${c.designStep ? `<span class="tag red">설계${c.designStep === 1 ? "①" : c.designStep === 2 ? "②" : "③"}</span>` : ""}${c.isLab ? `<span class="tag green">실험</span>` : ""}${c.abeekCat === "msc" ? `<span class="tag">MSC</span>` : ""}${c.priority === "avoid" ? `<span class="tag orange">코딩↑</span>` : ""}${c.id === "m-41-fab" ? `<span class="tag red">폐강이력</span>` : ""}${c.id === "ge-c4" ? `<span class="tag red">혼동주의</span>` : ""}${c.id === "ge-ec4" ? `<span class="tag orange">미개설이력</span>` : ""}</div></div>`;
    }).join("") : `<div style="font-size:0.78rem; color:var(--muted); padding:10px 0; text-align:center;">배치된 과목 없음</div>`}</div><div class="sim-add-row"><select id="sim-add-sel-${escapeHTML(sem.replace(/\s+/g, "-"))}"><option value="">+ 미배치 과목 선택...</option>${unassigned.map((u) => `<option value="${escapeHTML(u.id)}">${escapeHTML(formatUnassignedOptionLabel(u))}</option>`).join("")}</select><button class="btn-sub" onclick="addSimCourseToSem('${escapeHTML(sem)}')">추가</button></div></div>`;
  }).join("");
}