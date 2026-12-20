// ==========================================================
// ✍️ Career & Academic OS (v8.0) STAR 자소서 변환기 & 영구 보관함 + 정량도 린터 + 치트시트 PDF
//  - AI 히스토리(12건)와 분리된 영구 저장소 (sejong_career_star_vault_v1)
//  - 편집 모달 & 보관함 카드 실시간 엔지니어링 정량도 린터(lintEngineeringText) 연동
// ==========================================================

let lastRenderedStarData = null;
let lastSelectedStarArchiveId = "";

function getStarVault() {
  const list = readJson(KEYS.starVault, []);
  return Array.isArray(list) ? list : [];
}

function saveStarVault(list) {
  writeJson(KEYS.starVault, list);
  if (typeof renderArchive === "function") renderArchive();
  if (typeof renderActivities === "function" && typeof allActivities !== "undefined" && allActivities.length) {
    renderActivities();
  }
  notifyAiContextUpdated();
}

function setLastRenderedStar(data) {
  lastRenderedStarData = data;
}

function refreshStarArchiveDropdown() {
  const sel = document.getElementById("star-archive-select");
  if (!sel) return;
  const prev = sel.value;
  const list = (typeof window.getCareerOsContext === "function" ? window.getCareerOsContext().archive : []) || [];
  sel.innerHTML = `<option value="">-- 직접 입력하거나 아카이브 기록 선택 (${list.length}건) --</option>` +
    list.map((item) => `<option value="${esc(item.id)}">[${esc(item.date)} · ${esc(item.category)}] ${esc(item.title)}</option>`).join("");
  if (prev && list.some((x) => String(x.id) === String(prev))) sel.value = prev;
}

function loadArchiveIntoStar() {
  const sel = document.getElementById("star-archive-select"), rawBox = document.getElementById("star-raw-input");
  if (!sel || !rawBox) return;
  lastSelectedStarArchiveId = sel.value || "";
  if (!sel.value) return;
  const found = (window.getCareerOsContext().archive || []).find((a) => String(a.id) === String(sel.value));
  if (!found) return;
  rawBox.value = `[활동 시기] ${found.date}\n[분류] ${found.category}\n[경험 제목] ${found.title}\n[핵심 내용/성과] ${found.detail || "(당시 문제, 본인의 계측·검증 행동, 수치 결과를 한두 줄 보완하면 완성도가 올라갑니다.)"}`;
}

function buildStarPrompt() {
  const company = document.getElementById("star-company")?.value || "TI / 키사이트 — FAE / 기술영업";
  const promptType = document.getElementById("star-prompt-type")?.value || "문제해결/트러블슈팅";
  const targetLen = document.getElementById("star-length")?.value || "700";
  const rawExp = (document.getElementById("star-raw-input")?.value || "").trim();
  return `너는 대한민국 대기업·외국계 반도체 장비사 합격 자소서 수석 에디터야.\n아래 소재를 [${company}] [${promptType}] 문항(공백 포함 약 ${targetLen}자) STAR 자소서와 압박 꼬리질문 3개로 작성해 줘.\n허위 수치 지어내기 금지(없는 수치는 "[예: OO% — 실제 수치 기입]").\n\n${buildUnifiedProfileBlock()}\n\n[원본 소재]\n${rawExp}\n\n순수 JSON으로만 출력:\n{"headline":"","target_company":"${company}","star":{"situation":"","task":"","action":"","result":""},"essay":"","appeal_points":["","",""],"followup_questions":[{"question":"","intent":"","defense_tip":""},{"question":"","intent":"","defense_tip":""},{"question":"","intent":"","defense_tip":""}]}`;
}

function renderStarDashboard(d) {
  lastRenderedStarData = d;
  const star = d.star || {}, essay = String(d.essay || "");
  return `
    <div class="jd-hero excellent"><div class="jd-score-box"><div class="jd-score-num">${essay.length}<span>자</span></div><div class="jd-score-label">공백 제외 ${essay.replace(/\s+/g, "").length}자</div></div><div class="jd-hero-text"><div class="jd-hero-kicker">✍️ STAR 자소서 초안 · ${esc(d.target_company || "")}</div><div class="jd-verdict">"${esc(d.headline || "STAR 구조화 자소서")}"</div></div></div>
    <div class="jd-section-title">🧩 S · T · A · R 핵심 구조 분해</div>
    <div class="star-grid">
      <div class="star-card s"><div class="star-card-label">🟦 S (Situation · 상황)</div><p>${formatInline(star.situation || "")}</p></div>
      <div class="star-card t"><div class="star-card-label">🟨 T (Task · 문제/과제)</div><p>${formatInline(star.task || "")}</p></div>
      <div class="star-card a"><div class="star-card-label">🟩 A (Action · 공학적 행동)</div><p>${formatInline(star.action || "")}</p></div>
      <div class="star-card r"><div class="star-card-label">🟪 R (Result · 성과/연결)</div><p>${formatInline(star.result || "")}</p></div>
    </div>
    <div class="jd-section-title" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
      <span>📄 완성형 자소서 초안</span>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn-sub btn-preset" onclick="saveCurrentStarToVault()" style="padding:5px 10px; font-size:0.78rem;">💾 STAR 보관함 저장</button>
        <button type="button" class="btn-sub" onclick="pushCurrentStarToArchive()" style="padding:5px 10px; font-size:0.78rem;">↗ 홈 아카이브 역저장</button>
        <button type="button" class="btn-sub" onclick="copyLastStarEssay()" style="padding:5px 10px; font-size:0.78rem;">📋 초안만 복사</button>
      </div>
    </div>
    <div id="star-essay-text" class="star-essay-box">${esc(essay)}</div>
    ${(d.appeal_points || []).length ? `<div class="tags" style="margin-bottom:14px;">${d.appeal_points.map((a) => `<span class="tag purple">✨ ${esc(a)}</span>`).join("")}</div>` : ""}
    <div class="jd-section-title">🔥 면접 압박 꼬리질문 3선 &amp; 방어 가이드</div>
    ${(d.followup_questions || []).map((fq, idx) => `<div class="star-fq-item"><div class="star-fq-q">Q${idx + 1}. ${esc(fq.question || "")}</div><div class="star-fq-intent">🎯 검증 의도: ${esc(fq.intent || "")}</div><div class="star-fq-defense"><strong>🛡️ 방어 답변 가이드:</strong> ${formatInline(fq.defense_tip || "")}</div></div>`).join("")}`;
}

async function copyLastStarEssay() {
  const txt = document.getElementById("star-essay-text")?.textContent || lastRenderedStarData?.essay || "";
  if (!txt) return;
  try { await navigator.clipboard.writeText(txt); alert("✅ STAR 자소서 초안을 복사했습니다!"); } catch { alert("복사 실패"); }
}

async function runStarConverter() {
  refreshAiProfilePreview();
  const rawExp = (document.getElementById("star-raw-input")?.value || "").trim();
  const runBtn = document.getElementById("btn-star-run"), resultBox = document.getElementById("ai-result-box");
  if (!rawExp) { alert("변환할 경험 소재를 입력하거나 아카이브를 선택해 주세요!"); return; }
  runBtn.disabled = true; runBtn.textContent = "✨ STAR 초안 + 꼬리질문 3개 생성 중...";
  resultBox.innerHTML = `<div class="ai-loading"><div class="spinner"></div><div>타겟 직무에 맞춰 STAR 자소서를 작성 중입니다...</div></div>`;
  try {
    const { text, model } = await callGeminiApi({ contents: [{ role: "user", parts: [{ text: buildStarPrompt() }] }], jsonMode: true, temperature: 0.5, maxOutputTokens: 5000 });
    const parsed = safeParseAiJson(text);
    const company = document.getElementById("star-company")?.value || "목표 기업";
    const promptType = document.getElementById("star-prompt-type")?.value || "문제해결/트러블슈팅";
    const title = `[STAR · ${promptType}] ${company}`;
    let format = "markdown", payload = text;
    if (parsed && typeof parsed === "object" && parsed.star && parsed.essay) {
      format = "star_json";
      payload = { ...parsed, prompt_type: promptType, source_archive_id: lastSelectedStarArchiveId || "" };
      lastRenderedStarData = payload;
    }
    saveAiHistory({ id: Date.now(), mode: "star", format, title, date: new Date().toLocaleString("ko-KR"), model, answer: payload });
    displayAiReport(title, payload, model, format);
    resultBox.scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    resultBox.innerHTML = `<div class="info-box gap"><strong>⚠️ STAR 변환 오류</strong><br/><span style="white-space:pre-line;">${esc(err.message)}</span></div>`;
  } finally {
    runBtn.disabled = false; runBtn.textContent = "✨ STAR 자소서 초안 + 꼬리질문 3개 생성";
  }
}

function saveCurrentStarToVault() {
  const d = lastRenderedStarData;
  if (!d || !d.essay) { alert("저장할 STAR 초안이 없습니다."); return; }
  const vault = getStarVault(), now = new Date().toISOString();
  vault.unshift({
    id: "star-" + Date.now(), createdAt: now, updatedAt: now,
    company: d.target_company || document.getElementById("star-company")?.value || "목표 기업",
    promptType: d.prompt_type || document.getElementById("star-prompt-type")?.value || "문제해결/트러블슈팅",
    headline: d.headline || "STAR 자소서 초안",
    star: { situation: d.star?.situation || "", task: d.star?.task || "", action: d.star?.action || "", result: d.star?.result || "" },
    essay: String(d.essay || ""), appealPoints: Array.isArray(d.appeal_points) ? d.appeal_points : [],
    followupQuestions: Array.isArray(d.followup_questions) ? d.followup_questions : [],
    sourceArchiveId: d.source_archive_id || lastSelectedStarArchiveId || "", memo: ""
  });
  saveStarVault(vault);
  renderStarVault();
  alert("✅ STAR 영구 보관함에 저장했습니다!");
}

function pushToTab1Archive({ company, promptType, headline, resultSummary }) {
  const list = readJson(KEYS.archive, []);
  const dateTag = new Date().toISOString().slice(0, 7);
  const title = `[STAR] ${headline || company}`.slice(0, 70);
  if (list.some((a) => a.title === title)) { alert("이미 동일한 제목의 STAR 항목이 홈 아카이브에 있습니다."); return; }
  list.unshift({ id: Date.now(), category: "자소서/STAR", date: dateTag, title, detail: `${company} · ${promptType}${resultSummary ? ` — ${String(resultSummary).slice(0, 90)}` : ""}` });
  writeJson(KEYS.archive, list);
  if (typeof renderArchive === "function") renderArchive();
  if (typeof runDiagnosis === "function") runDiagnosis();
  alert("✅ 홈 스펙 아카이브에 역저장했습니다!");
}

function pushCurrentStarToArchive() {
  const d = lastRenderedStarData;
  if (!d) { alert("역저장할 STAR 초안이 없습니다."); return; }
  pushToTab1Archive({ company: d.target_company || "목표 기업", promptType: d.prompt_type || "STAR", headline: d.headline, resultSummary: d.star?.result || "" });
}

function updateStarEditCounter() {
  const txt = document.getElementById("star-edit-essay")?.value || "";
  const el = document.getElementById("star-edit-counter");
  if (el) el.textContent = `공백 포함 ${txt.length}자 / 공백 제외 ${txt.replace(/\s+/g, "").length}자`;

  const lintBox = document.getElementById("star-edit-lint-box");
  if (lintBox && typeof window.lintEngineeringText === "function") {
    const combined = [
      document.getElementById("star-edit-s")?.value || "",
      document.getElementById("star-edit-t")?.value || "",
      document.getElementById("star-edit-a")?.value || "",
      document.getElementById("star-edit-r")?.value || "",
      txt
    ].join(" ").trim();
    if (!combined) {
      lintBox.className = "lint-feedback-box";
      lintBox.innerHTML = "📏 본문 또는 STAR 항목을 입력하면 실시간 엔지니어링 정량도(수치·툴·원인분석)가 점검됩니다.";
      return;
    }
    const lint = window.lintEngineeringText(combined);
    lintBox.className = `lint-feedback-box ${lint.score >= 70 ? "good" : (lint.score >= 45 ? "" : "warn")}`;
    lintBox.innerHTML = `<strong>📏 자소서 실무 정량도: ${lint.score} / 100점</strong> ` +
      `(수치 ${lint.hasMetric ? "✅" : "⬜"} · 툴/문서 ${lint.hasTool ? "✅" : "⬜"} · 원인/결과 ${lint.hasCause ? "✅" : "⬜"})` +
      (lint.tips.length ? `<div style="margin-top:3px;">💡 ${esc(lint.tips.join(" / "))}</div>` : `<div style="margin-top:3px;">✅ 수치·툴·원인분석이 모두 포함된 경쟁력 있는 자소서 초안입니다!</div>`);
  }
}

function openNewStarModal() {
  document.getElementById("star-edit-id").value = "";
  document.getElementById("star-edit-source-arc").value = "";
  document.getElementById("star-edit-modal-title").textContent = "➕ 새 STAR 자소서 초안 작성";
  ["star-edit-company", "star-edit-headline", "star-edit-s", "star-edit-t", "star-edit-a", "star-edit-r", "star-edit-essay", "star-edit-memo"].forEach((id) => { document.getElementById(id).value = ""; });
  document.getElementById("star-edit-type").value = "문제해결/트러블슈팅";
  updateStarEditCounter();
  document.getElementById("star-edit-modal").style.display = "flex";
}

function openStarEditModal(id) {
  const item = getStarVault().find((x) => x.id === id);
  if (!item) return;
  document.getElementById("star-edit-id").value = item.id;
  document.getElementById("star-edit-source-arc").value = item.sourceArchiveId || "";
  document.getElementById("star-edit-modal-title").textContent = "✏️ STAR 자소서 초안 편집";
  document.getElementById("star-edit-company").value = item.company || "";
  document.getElementById("star-edit-type").value = item.promptType || "문제해결/트러블슈팅";
  document.getElementById("star-edit-headline").value = item.headline || "";
  document.getElementById("star-edit-s").value = item.star?.situation || "";
  document.getElementById("star-edit-t").value = item.star?.task || "";
  document.getElementById("star-edit-a").value = item.star?.action || "";
  document.getElementById("star-edit-r").value = item.star?.result || "";
  document.getElementById("star-edit-essay").value = item.essay || "";
  document.getElementById("star-edit-memo").value = item.memo || "";
  updateStarEditCounter();
  document.getElementById("star-edit-modal").style.display = "flex";
}
window.openStarEditModal = openStarEditModal;

function closeStarEditModal() {
  const m = document.getElementById("star-edit-modal");
  if (m) m.style.display = "none";
}

function saveStarEditModal() {
  const id = document.getElementById("star-edit-id").value;
  const company = (document.getElementById("star-edit-company").value || "").trim();
  const headline = (document.getElementById("star-edit-headline").value || "").trim();
  if (!company || !headline) { alert("목표 기업·직무와 두괄식 소제목을 입력해 주세요."); return; }
  const vault = getStarVault(), now = new Date().toISOString();
  const idx = id ? vault.findIndex((x) => x.id === id) : -1;
  const prev = idx >= 0 ? vault[idx] : {};
  const record = {
    ...prev, id: id || ("star-" + Date.now()), createdAt: prev.createdAt || now, updatedAt: now,
    company, headline, promptType: document.getElementById("star-edit-type").value,
    star: { situation: document.getElementById("star-edit-s").value, task: document.getElementById("star-edit-t").value, action: document.getElementById("star-edit-a").value, result: document.getElementById("star-edit-r").value },
    essay: document.getElementById("star-edit-essay").value, memo: (document.getElementById("star-edit-memo").value || "").trim(),
    sourceArchiveId: document.getElementById("star-edit-source-arc").value || prev.sourceArchiveId || ""
  };
  if (idx >= 0) vault[idx] = record; else vault.unshift(record);
  saveStarVault(vault);
  closeStarEditModal();
  renderStarVault();
}

async function copyStarModalEssay() {
  const txt = document.getElementById("star-edit-essay")?.value || "";
  if (!txt) return;
  try { await navigator.clipboard.writeText(txt); alert("✅ 본문을 복사했습니다!"); } catch { alert("복사 실패"); }
}

function pushModalStarToArchive() {
  pushToTab1Archive({
    company: document.getElementById("star-edit-company").value || "목표 기업",
    promptType: document.getElementById("star-edit-type").value,
    headline: document.getElementById("star-edit-headline").value,
    resultSummary: document.getElementById("star-edit-r").value
  });
}

function openStarDraftInReport(id) {
  const item = getStarVault().find((x) => x.id === id);
  if (!item) return;
  const payload = { target_company: item.company, prompt_type: item.promptType, headline: item.headline, star: item.star, essay: item.essay, appeal_points: item.appealPoints || [], followup_questions: item.followupQuestions || [], source_archive_id: item.sourceArchiveId || "" };
  lastRenderedStarData = payload;
  displayAiReport(`[보관함] ${item.company} — ${item.headline}`, payload, "영구 보관함", "star_json");
  document.getElementById("ai-result-box")?.scrollIntoView({ behavior: "smooth" });
}

async function copyStarVaultEssay(id) {
  const item = getStarVault().find((x) => x.id === id);
  if (!item?.essay) return;
  try { await navigator.clipboard.writeText(item.essay); alert(`✅ [${item.company}] 초안을 복사했습니다!`); } catch { alert("복사 실패"); }
}

function deleteStarDraft(id) {
  if (!confirm("이 STAR 초안을 보관함에서 삭제할까요?")) return;
  saveStarVault(getStarVault().filter((x) => x.id !== id));
  renderStarVault();
}

function exportStarVaultMarkdown() {
  const vault = getStarVault();
  if (!vault.length) { alert("내보낼 STAR 초안이 없습니다."); return; }
  const md = `# Sejong Career OS — STAR 자소서 포트폴리오 (${new Date().toISOString().slice(0, 10)})\n\n` +
    vault.map((v, i) => `## ${i + 1}. [${v.promptType}] ${v.company}\n**소제목:** ${v.headline}\n${v.memo ? `> 메모: ${v.memo}\n` : ""}\n- **S:** ${v.star?.situation || ""}\n- **T:** ${v.star?.task || ""}\n- **A:** ${v.star?.action || ""}\n- **R:** ${v.star?.result || ""}\n\n### 완성 본문 (${(v.essay || "").length}자)\n${v.essay || ""}\n\n---`).join("\n\n");
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sejong-star-portfolio-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function _getFilteredStarVault() {
  const vault = getStarVault();
  const kw = (document.getElementById("star-vault-search")?.value || "").trim().toLowerCase();
  const typeF = document.getElementById("star-vault-type-filter")?.value || "all";
  return vault.filter((v) =>
    (typeF === "all" || v.promptType === typeF) &&
    (!kw || `${v.company} ${v.headline} ${v.essay} ${v.memo}`.toLowerCase().includes(kw))
  );
}

function _clipText(str, maxLen) {
  const clean = String(str || "").replace(/\s+/g, " ").trim();
  return clean.length > maxLen ? clean.slice(0, maxLen) + "…" : clean;
}

function printStarCheatSheet() {
  const items = _getFilteredStarVault().slice(0, 6);
  if (!items.length) {
    alert("인쇄할 STAR 초안이 없습니다. 먼저 STAR 초안을 보관함에 저장해 주세요.");
    return;
  }
  const kw = (document.getElementById("star-vault-search")?.value || "").trim();
  const typeF = document.getElementById("star-vault-type-filter")?.value || "all";
  const major = document.getElementById("major")?.value || "전자공학과 학부생";
  const ctx = typeof window.getCareerOsContext === "function" ? window.getCareerOsContext() : { academic: null };
  const gpaNum = ctx.academic?.overallGpa > 0 ? ctx.academic.overallGpa : (parseFloat(document.getElementById("gpa")?.value) || 0);
  const gpaTxt = gpaNum > 0 ? `${gpaNum.toFixed(2)} (${((gpaNum * 10) + 55).toFixed(1)}점)` : "-";
  const todayStr = new Date().toISOString().slice(0, 10);

  const cardsHtml = items.map((v, idx) => {
    const fqs = Array.isArray(v.followupQuestions) ? v.followupQuestions.slice(0, 2) : [];
    const fqHtml = fqs.length
      ? `<div class="ps-star-q"><strong>🔥 예상 압박 질문:</strong> ${fqs.map((q) => `Q. ${esc(_clipText(q.question, 65))}${q.defense_tip ? ` → ${esc(_clipText(q.defense_tip, 70))}` : ""}`).join(" / ")}</div>`
      : "";
    return `
      <div class="ps-star-card">
        <div class="ps-star-head">
          <div class="ps-star-title">#${idx + 1}. ${esc(v.headline || "STAR 경험")}</div>
          <div class="ps-star-meta">${esc(v.company || "-")} · ${esc(v.promptType || "STAR")} · ${(v.essay || "").length}자</div>
        </div>
        <div class="ps-star-grid">
          <div><strong>[S 상황]</strong> ${esc(_clipText(v.star?.situation || "-", 120))}</div>
          <div><strong>[T 과제]</strong> ${esc(_clipText(v.star?.task || "-", 120))}</div>
          <div><strong>[A 행동]</strong> ${esc(_clipText(v.star?.action || "-", 140))}</div>
          <div><strong>[R 결과]</strong> ${esc(_clipText(v.star?.result || "-", 130))}</div>
        </div>
        ${fqHtml}
        ${v.memo ? `<div class="ps-star-q"><strong>📝 메모:</strong> ${esc(_clipText(v.memo, 110))}</div>` : ""}
      </div>`;
  }).join("");

  const filterNote = [typeF !== "all" ? `유형: ${typeF}` : "전체 유형", kw ? `검색: "${kw}"` : ""].filter(Boolean).join(" · ");
  const html = `
    <div class="ps-header">
      <div>
        <h1 class="ps-title">면접 · 서류 실전 STAR 치트시트 (${items.length}선)</h1>
        <div class="ps-sub">필터 기준: ${esc(filterNote)} · 핵심 수치·RCA 행동 1초 복기용</div>
      </div>
      <div class="ps-meta-right">
        <div><strong>지원자:</strong> ${esc(major)}</div>
        <div><strong>평점(백분율):</strong> ${esc(gpaTxt)}</div>
        <div><strong>출력일:</strong> ${todayStr}</div>
      </div>
    </div>
    ${cardsHtml}
    <div class="ps-footer">
      <span>Generated by Career &amp; Academic OS · 면접 전 핵심 수치·계측기·트러블슈팅 논리 최종 확인용</span>
      <span>총 ${items.length}건 수록</span>
    </div>`;

  if (typeof window.triggerPrintSheetHtml === "function") {
    window.triggerPrintSheetHtml(html);
  } else {
    let root = document.getElementById("print-sheet-root");
    if (!root) { root = document.createElement("div"); root.id = "print-sheet-root"; document.body.appendChild(root); }
    root.innerHTML = html;
    document.body.classList.add("print-mode-sheet");
    const cleanup = () => { document.body.classList.remove("print-mode-sheet"); root.innerHTML = ""; };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1500);
  }
}

function ensureStarCheatSheetBtn() {
  const actions = document.querySelector("#star-vault-card .card-head .btn-inline-group");
  if (!actions || document.getElementById("btn-star-cheatsheet-pdf")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "btn-star-cheatsheet-pdf";
  btn.className = "btn-sub";
  btn.textContent = "📄 면접 치트시트 PDF";
  btn.title = "현재 필터링된 STAR 초안들을 A4 면접 지참용 치트시트로 인쇄/PDF 저장";
  btn.onclick = printStarCheatSheet;
  actions.appendChild(btn);
}

function renderStarVault() {
  ensureStarCheatSheetBtn();
  const box = document.getElementById("star-vault-list");
  if (!box) return;
  const vault = getStarVault();
  const cntEl = document.getElementById("star-vault-count");
  if (cntEl) cntEl.textContent = `${vault.length}건`;
  const filtered = _getFilteredStarVault();
  if (!filtered.length) {
    box.innerHTML = `<p class="subtext" style="margin:0;">${vault.length ? "검색 조건과 일치하는 STAR 초안이 없습니다." : "아직 저장된 STAR 초안이 없습니다. 위 변환기에서 생성 후 [💾 STAR 보관함 저장]을 누르거나 [+ 빈 초안 작성]으로 추가하세요."}</p>`;
    return;
  }
  box.innerHTML = filtered.map((v) => {
    const lint = typeof window.lintEngineeringText === "function"
      ? window.lintEngineeringText(`${v.star?.situation || ""} ${v.star?.action || ""} ${v.star?.result || ""} ${v.essay || ""}`)
      : null;
    return `
    <div class="star-vault-item">
      <div style="flex:1; min-width:240px;">
        <div class="tags" style="margin:0 0 4px;">
          <span class="tag purple">${esc(v.promptType)}</span>
          <span class="tag green">${esc(v.company)}</span>
          <span class="tag neutral">${(v.essay || "").length}자</span>
          ${lint ? `<span class="tag ${lint.score >= 70 ? "green" : (lint.score >= 45 ? "orange" : "neutral")}">정량도 ${lint.score}점</span>` : ""}
          ${v.sourceArchiveId ? `<span class="tag orange">🔗 아카이브 연결</span>` : ""}
        </div>
        <div class="star-vault-headline">${esc(v.headline)}</div>
        <div class="star-vault-meta">수정: ${esc((v.updatedAt || "").slice(0, 10))}${v.memo ? ` · 📝 ${esc(v.memo)}` : ""}</div>
      </div>
      <div class="star-vault-actions">
        <button type="button" class="btn-sub" data-id="${esc(v.id)}" onclick="openStarDraftInReport(this.dataset.id)" style="padding:5px 9px; font-size:0.76rem;">👁️ 보기/인쇄</button>
        <button type="button" class="btn-sub" data-id="${esc(v.id)}" onclick="openStarEditModal(this.dataset.id)" style="padding:5px 9px; font-size:0.76rem;">✏️ 편집</button>
        <button type="button" class="btn-sub" data-id="${esc(v.id)}" onclick="copyStarVaultEssay(this.dataset.id)" style="padding:5px 9px; font-size:0.76rem;">📋 복사</button>
        <button type="button" class="btn-del" data-id="${esc(v.id)}" onclick="deleteStarDraft(this.dataset.id)" title="삭제">✕</button>
      </div>
    </div>`;
  }).join("");
}