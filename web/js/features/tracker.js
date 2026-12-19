// ==========================================================
// 📌 Career & Academic OS (v7.4) 공고 허브 & 지원 현황 미니 트래커
//  - 상태 파이프라인 / 메모·지원일·마감일 / 외부 공고 수동 등록
//  - 사람인 Open API 연동 탭 및 'Powered by 취업 사람인' 출처 표기
// ==========================================================

const TRACK_STATUSES = ["관심", "지원예정", "서류제출", "면접", "합격", "불합격", "보류"];

let allActivities = [];
let currentSourceType = "all";
let currentTierFilter = "all";
let currentTrackerFilter = "all";
let scoreCutoff = 70;
let currentActivityCategory = "전체";
let schoolScanInfo = "";
let schoolBoardUrl = "https://dept.sejong.ac.kr/aixee/intro/premployment.do";
let saraminMeta = {
  info: "",
  count: 0,
  attribution: "Powered by 취업 사람인",
  url: "https://www.saramin.co.kr"
};

function getAppTracker() {
  const data = readJson(KEYS.appTracker, {});
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

function saveAppTracker(tracker) {
  writeJson(KEYS.appTracker, tracker);
}

function ensureSaraminUiNodes() {
  const tabs = document.getElementById("source-tabs");
  if (tabs && !document.getElementById("btn-src-saramin")) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "source-tab-btn src-saramin";
    btn.id = "btn-src-saramin";
    btn.style.display = "none";
    btn.textContent = "💼 사람인 채용 (0)";
    btn.onclick = function () { setSourceType("saramin", btn); };
    const newsBtn = document.getElementById("btn-src-news");
    if (newsBtn && newsBtn.parentNode === tabs) {
      tabs.insertBefore(btn, newsBtn);
    } else {
      tabs.appendChild(btn);
    }
  }
  const list = document.getElementById("activity-list");
  if (list && list.parentNode && !document.getElementById("saramin-attr-box")) {
    const box = document.createElement("div");
    box.id = "saramin-attr-box";
    box.className = "saramin-attr-bar";
    box.style.display = "none";
    list.parentNode.insertBefore(box, list);
  }
}

function getMergedActivities(includeAllTracked = false) {
  const tracker = getAppTracker();
  const existingIds = new Set(allActivities.map((a) => a.id));
  const merged = [...allActivities];

  Object.values(tracker).forEach((entry) => {
    if (!entry || !entry.id || !entry.status) return;
    if (existingIds.has(entry.id)) return;
    if (includeAllTracked || entry.isManual) {
      merged.unshift({
        id: entry.id,
        source_type: entry.isManual ? "manual" : (entry.sourceType || "news"),
        category: entry.category || "장비/현장",
        title: entry.title || "(제목 없음)",
        source: entry.source || (entry.isManual ? "수동 등록" : "과거 공고"),
        tags: entry.isManual ? ["수동등록"] : ["보관스냅샷"],
        deadline: entry.deadlineDate ? `마감 ${entry.deadlineDate}` : "저장된 공고",
        summary: entry.memo ? `메모: ${entry.memo}` : "트래커에 저장된 공고 스냅샷입니다.",
        url: safeUrl(entry.url) || "",
        match_score: 85,
        match_tier: "high",
        match_reason: entry.isManual ? "직접 등록한 관심/지원 공고" : "크롤링 목록에서 갱신된 과거 추적 공고"
      });
    }
  });
  return merged;
}

function quickSetTrackStatus(actId, statusVal) {
  const tracker = getAppTracker();
  if (!statusVal) {
    if (tracker[actId]?.memo || tracker[actId]?.appliedDate || tracker[actId]?.deadlineDate) {
      tracker[actId].status = "";
      tracker[actId].updatedAt = new Date().toISOString();
    } else {
      delete tracker[actId];
    }
  } else {
    const act = getMergedActivities(true).find((x) => x.id === actId);
    const prev = tracker[actId] || {};
    tracker[actId] = {
      ...prev,
      id: actId,
      status: statusVal,
      title: prev.title || act?.title || "",
      source: prev.source || act?.source || "",
      sourceType: prev.sourceType || act?.source_type || "official",
      category: prev.category || act?.category || "장비/현장",
      url: prev.url || act?.url || "",
      isManual: !!prev.isManual || act?.source_type === "manual",
      updatedAt: new Date().toISOString()
    };
  }
  saveAppTracker(tracker);
  renderActivities();
  notifyAiContextUpdated();
}

function setTrackerFilter(filterKey) {
  currentTrackerFilter = filterKey;
  renderActivities();
}

function openTrackModal(actId) {
  const tracker = getAppTracker();
  const entry = tracker[actId];
  const act = getMergedActivities(true).find((x) => x.id === actId);
  if (!entry && !act) return;

  const isManual = !!(entry?.isManual || act?.source_type === "manual");
  document.getElementById("track-id").value = actId;
  document.getElementById("track-is-manual").value = isManual ? "1" : "0";
  setText("track-modal-title", isManual ? "✏️ 외부 공고 수정 · 메모" : "📌 지원 현황 · 메모 관리");

  const manualFields = document.getElementById("track-manual-fields");
  const snapInfo = document.getElementById("track-snapshot-info");
  if (isManual) {
    manualFields.style.display = "block";
    snapInfo.style.display = "none";
    document.getElementById("track-title-in").value = entry?.title || act?.title || "";
    document.getElementById("track-source-in").value = entry?.source || act?.source || "";
    document.getElementById("track-category-in").value = entry?.category || act?.category || "장비/현장";
    document.getElementById("track-url-in").value = entry?.url || act?.url || "";
  } else {
    manualFields.style.display = "none";
    snapInfo.style.display = "block";
    snapInfo.innerHTML = `<strong>${escapeHTML(act?.title || entry?.title || "")}</strong><br/><small>${escapeHTML(act?.source || entry?.source || "")} · ${escapeHTML(act?.deadline || "")}</small>`;
  }

  document.getElementById("track-status-in").value = entry?.status || "관심";
  document.getElementById("track-applied-in").value = entry?.appliedDate || "";
  document.getElementById("track-deadline-in").value = entry?.deadlineDate || "";
  document.getElementById("track-memo-in").value = entry?.memo || "";
  const delBtn = document.getElementById("btn-track-delete");
  if (delBtn) delBtn.style.display = entry ? "inline-block" : "none";
  document.getElementById("track-modal").style.display = "flex";
}

function openManualTrackModal() {
  document.getElementById("track-id").value = "manual-" + Date.now();
  document.getElementById("track-is-manual").value = "1";
  setText("track-modal-title", "➕ 외부 공고 수동 등록");
  document.getElementById("track-manual-fields").style.display = "block";
  document.getElementById("track-snapshot-info").style.display = "none";
  ["track-title-in", "track-source-in", "track-url-in", "track-applied-in", "track-deadline-in", "track-memo-in"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  document.getElementById("track-category-in").value = "장비/현장";
  document.getElementById("track-status-in").value = "관심";
  const delBtn = document.getElementById("btn-track-delete");
  if (delBtn) delBtn.style.display = "none";
  document.getElementById("track-modal").style.display = "flex";
}

function closeTrackModal() {
  const m = document.getElementById("track-modal");
  if (m) m.style.display = "none";
}

function saveTrackModal() {
  const actId = document.getElementById("track-id").value;
  const isManual = document.getElementById("track-is-manual").value === "1";
  const tracker = getAppTracker();
  const prev = tracker[actId] || {};
  const baseAct = getMergedActivities(true).find((x) => x.id === actId);

  let title = prev.title || baseAct?.title || "";
  let source = prev.source || baseAct?.source || "";
  let category = prev.category || baseAct?.category || "장비/현장";
  let url = prev.url || baseAct?.url || "";

  if (isManual) {
    title = (document.getElementById("track-title-in").value || "").trim();
    if (!title) { alert("공고 제목/직무를 입력해 주세요."); return; }
    source = (document.getElementById("track-source-in").value || "").trim() || "외부 공고";
    category = document.getElementById("track-category-in").value;
    const rawUrl = (document.getElementById("track-url-in").value || "").trim();
    url = rawUrl ? safeUrl(rawUrl) : "";
    if (rawUrl && !url) { alert("URL은 https:// 또는 http:// 로 시작해야 합니다."); return; }
  }

  tracker[actId] = {
    id: actId,
    status: document.getElementById("track-status-in").value,
    appliedDate: document.getElementById("track-applied-in").value,
    deadlineDate: document.getElementById("track-deadline-in").value,
    memo: (document.getElementById("track-memo-in").value || "").trim(),
    title, source, category, url, isManual,
    sourceType: isManual ? "manual" : (prev.sourceType || baseAct?.source_type || "official"),
    updatedAt: new Date().toISOString()
  };

  saveAppTracker(tracker);
  closeTrackModal();
  renderActivities();
  notifyAiContextUpdated();
}

function deleteTrackEntry() {
  const actId = document.getElementById("track-id").value;
  if (!actId || !confirm("이 공고를 지원 현황 트래커에서 제거할까요?")) return;
  const tracker = getAppTracker();
  delete tracker[actId];
  saveAppTracker(tracker);
  closeTrackModal();
  renderActivities();
  notifyAiContextUpdated();
}

function registerTrackDeadlineToDday() {
  const deadline = document.getElementById("track-deadline-in").value;
  if (!deadline) { alert("먼저 마감일을 선택해 주세요."); return; }
  const actId = document.getElementById("track-id").value;
  const isManual = document.getElementById("track-is-manual").value === "1";
  const act = getMergedActivities(true).find((x) => x.id === actId);
  const titleBase = isManual ? (document.getElementById("track-title-in").value || "").trim() : (act?.title || "지원 공고");
  const status = document.getElementById("track-status-in").value || "마감";
  const res = addDdayEntry(`[${status}] ${titleBase.slice(0, 32)}`, deadline);
  alert(res === "dup" ? "이미 동일한 제목·날짜의 D-Day가 등록되어 있습니다." : `✅ Tab 1 D-Day에 등록했습니다! (${deadline})`);
}

function exportTrackerCsv() {
  const entries = Object.values(getAppTracker()).filter((e) => e && e.status);
  if (!entries.length) { alert("내보낼 지원 현황 기록이 없습니다."); return; }
  const header = ["상태", "분야", "출처/기업", "공고명", "지원일", "마감일", "메모", "URL", "수정시각"];
  const rows = entries
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
    .map((e) => [e.status, e.category, e.source, e.title, e.appliedDate, e.deadlineDate, e.memo, e.url, (e.updatedAt || "").slice(0, 10)].map(csvSafeCell).join(","));

  const blob = new Blob(["\uFEFF" + [header.map(csvSafeCell).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sejong-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function renderTrackerPipelineBar() {
  const bar = document.getElementById("tracker-pipeline-bar");
  if (!bar) return;
  const entries = Object.values(getAppTracker()).filter((e) => e && e.status);
  const counts = Object.fromEntries(TRACK_STATUSES.map((st) => [st, 0]));
  entries.forEach((e) => { if (counts[e.status] !== undefined) counts[e.status]++; });

  const chip = (key, label, cnt, cls = "") =>
    `<button type="button" class="pipe-chip ${cls} ${currentTrackerFilter === key ? "active" : ""}" data-filter="${escapeHTML(key)}" onclick="setTrackerFilter(this.dataset.filter)"><span>${label}</span><strong>${cnt}</strong></button>`;

  bar.innerHTML = [
    chip("all", "전체 허브", getMergedActivities(false).length),
    chip("tracked", "📌 추적중 전체", entries.length),
    ...TRACK_STATUSES.map((st) => chip(st, st, counts[st], `s-${st}`))
  ].join("");
}

async function loadActivities() {
  const list = document.getElementById("activity-list");
  const updatedEl = document.getElementById("activity-updated");
  const schoolStatusEl = document.getElementById("school-scan-status");
  ensureSaraminUiNodes();
  try {
    const res = await fetch("./activities.json?t=" + Date.now());
    if (!res.ok) throw new Error("JSON 로드 실패");
    const data = await res.json();
    allActivities = data.items || [];
    schoolScanInfo = data.school_scan_info || "";
    schoolBoardUrl = data.school_board_url || schoolBoardUrl;
    saraminMeta = {
      info: data.saramin_info || "",
      count: Number(data.saramin_count) || 0,
      attribution: data.saramin_attribution || "Powered by 취업 사람인",
      url: safeUrl(data.saramin_attribution_url) || "https://www.saramin.co.kr"
    };
    if (updatedEl) updatedEl.textContent = data.updated_at || "방금 갱신";
    if (schoolStatusEl) {
      const parts = [];
      if (schoolScanInfo) parts.push("🏫 " + schoolScanInfo);
      if (saraminMeta.info && saraminMeta.info !== "미설정" && saraminMeta.info !== "옵션 생략") {
        parts.push("💼 사람인 API: " + saraminMeta.info);
      }
      schoolStatusEl.textContent = parts.join("   |   ");
    }
    renderActivities();
  } catch {
    if (updatedEl) updatedEl.textContent = "Live Server 실행 필요";
    if (list) list.innerHTML = `<div class="info-box gap">VS Code에서 <code>web/index.html</code> 우클릭 → <strong>[Open with Live Server]</strong>로 실행해 주세요.</div>`;
    renderTrackerPipelineBar();
  }
}

function setSourceType(type, btn) {
  currentSourceType = type;
  document.querySelectorAll("#source-tabs .source-tab-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderActivities();
}

function setTierFilter(tier, btn) {
  currentTierFilter = tier;
  document.querySelectorAll("#tier-tabs .tier-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderActivities();
}

function setScoreCutoff(val) {
  scoreCutoff = Number(val) || 70;
  setText("cutoff-val", `${scoreCutoff}점`);
  renderActivities();
}

function setActivityCategory(category, btn) {
  currentActivityCategory = category;
  document.querySelectorAll("#activity-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderActivities();
}

function sendActivityToAi(actId) {
  const act = getMergedActivities(true).find((x) => x.id === actId);
  if (!act) return;
  switchTab("ai", document.getElementById("btn-tab-ai"));
  const jdBtn = document.querySelector("#ai-mode-tabs .source-tab-btn");
  if (typeof setAiMode === "function" && jdBtn) setAiMode("jd", jdBtn);
  const input = document.getElementById("ai-user-input");
  if (input) {
    const tr = getAppTracker()[act.id];
    input.value = `[${act.source}] ${act.title}\n- 분야: ${act.category} | 일정: ${act.deadline}\n- 요약: ${act.summary}\n- 추천 사유: ${act.match_reason || "-"}${tr?.memo ? `\n- 내 지원 메모: ${tr.memo}` : ""}\n- 링크: ${act.url || "-"}\n\n(※ 원문 공고의 상세 자격요건·우대사항을 아래에 추가 붙여넣기하면 더욱 정확합니다.)`;
    input.focus();
  }
}

function renderActivities() {
  ensureSaraminUiNodes();
  renderTrackerPipelineBar();
  const list = document.getElementById("activity-list");
  if (!list) return;
  const tracker = getAppTracker();
  const keyword = (document.getElementById("activity-search")?.value || "").trim().toLowerCase();
  const isTrackingMode = currentTrackerFilter !== "all";
  const pool = getMergedActivities(isTrackingMode);

  const saraminCount = pool.filter((x) => x.source_type === "saramin").length;
  const saraminBtn = document.getElementById("btn-src-saramin");
  if (saraminBtn) {
    saraminBtn.style.display = saraminCount > 0 ? "inline-flex" : "none";
    saraminBtn.textContent = `💼 사람인 채용 (${saraminCount})`;
  }
  if (currentSourceType === "saramin" && saraminCount === 0) {
    currentSourceType = "all";
    document.getElementById("btn-src-all")?.classList.add("active");
  }

  setText("btn-src-all", `📋 전체 보기 (${pool.length})`);
  setText("btn-src-official", `🏢 공식 채용·교육관 (${pool.filter((x) => (x.source_type || "official") === "official").length})`);
  setText("btn-src-school", `🏫 학교 3대 게시판 (${pool.filter((x) => x.source_type === "school").length})`);
  setText("btn-src-news", `📰 실시간 모집 뉴스 (${pool.filter((x) => x.source_type === "news").length})`);

  const baseFiltered = pool.filter((act) => {
    const tr = tracker[act.id];
    const st = tr?.status || "";
    if (currentTrackerFilter === "tracked" && !st) return false;
    if (isTrackingMode && currentTrackerFilter !== "tracked" && st !== currentTrackerFilter) return false;
    const sType = act.source_type || "official";
    const matchSource = currentSourceType === "all" || sType === currentSourceType;
    const matchCat = currentActivityCategory === "전체" || act.category === currentActivityCategory;
    const text = `${act.title} ${act.summary} ${act.source} ${act.match_reason || ""} ${tr?.memo || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
    return matchSource && matchCat && (!keyword || text.includes(keyword));
  });

  const getScore = (a) => (typeof a.match_score === "number" ? a.match_score : 85);
  setText("btn-tier-all", `전체 등급 (${baseFiltered.length})`);
  setText("btn-tier-high", `🔥 강력 추천 (${scoreCutoff}점+ · ${baseFiltered.filter((a) => getScore(a) >= scoreCutoff).length})`);
  setText("btn-tier-explore", `🗂️ 참고·탐색 보관함 (<${scoreCutoff}점 · ${baseFiltered.filter((a) => getScore(a) < scoreCutoff).length})`);

  const finalItems = isTrackingMode ? baseFiltered : baseFiltered.filter((a) => currentTierFilter === "all" || (currentTierFilter === "high" ? getScore(a) >= scoreCutoff : getScore(a) < scoreCutoff));

  const attrBox = document.getElementById("saramin-attr-box");
  if (attrBox) {
    const hasSaraminShown = finalItems.some((x) => x.source_type === "saramin");
    if (hasSaraminShown || currentSourceType === "saramin") {
      attrBox.style.display = "flex";
      attrBox.innerHTML = `<span>💼 사람인 Open API 연동 공고 포함 (직접고용 · 신입/경력무관 · 학사 필터 적용)</span><a class="saramin-attr-link" href="${escapeHTML(saraminMeta.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(saraminMeta.attribution)} ↗</a>`;
    } else {
      attrBox.style.display = "none";
    }
  }

  if (!finalItems.length) {
    list.innerHTML = (currentSourceType === "school" && !isTrackingMode)
      ? `<div class="info-box"><strong>🏫 세종대 AI융합전자 공지사항 자동 감시 중</strong><br/>${escapeHTML(schoolScanInfo || "조건에 맞는 게시물이 없습니다.")}<div style="margin-top:10px;"><a class="activity-link school" href="${escapeHTML(safeUrl(schoolBoardUrl) || "#")}" target="_blank" rel="noopener noreferrer">학과 게시판 직접 열기 ↗</a></div></div>`
      : `<p class="subtext">현재 필터 조건에 해당하는 공고가 없습니다.</p>`;
    return;
  }

  const metaMap = {
    official: { badge: "🏢 공식 홈페이지", btn: "공식 사이트 ↗" },
    school: { badge: "🏫 학과 공지", btn: "학과 공지 ↗" },
    saramin: { badge: "💼 사람인 API", btn: "사람인 공고 ↗" },
    news: { badge: "📰 뉴스 기사", btn: "뉴스 원문 ↗" },
    manual: { badge: "📌 수동 등록", btn: "공고 링크 ↗" }
  };

  list.innerHTML = finalItems.map((act) => {
    const sType = act.source_type || "official";
    const meta = metaMap[sType] || metaMap.official;
    const sc = getScore(act);
    const isHigh = sc >= scoreCutoff;
    const tr = tracker[act.id];
    const st = tr?.status || "";
    const linkHref = safeUrl(act.url);
    return `
      <div class="activity-card type-${escapeHTML(sType)} ${isHigh ? "" : "is-explore"} ${st ? "is-tracked" : ""}">
        <div style="flex:1; min-width:250px;">
          <div class="tags" style="margin-top:0;">
            <span class="score-chip ${isHigh ? "high" : "explore"}">${isHigh ? "🔥" : "🗂️"} ${sc}점</span>
            <span class="src-badge ${escapeHTML(sType)}">${meta.badge}</span>
            ${(act.tags || []).includes("25핵심") ? `<span class="tag red">🚨 25핵심</span>` : ""}
            <span class="tag">${escapeHTML(act.category)}</span>
            <span class="tag green">${escapeHTML(act.source)}</span>
            <span class="tag orange">${escapeHTML(act.deadline)}</span>
            ${st ? `<span class="tag purple">📌 ${escapeHTML(st)}</span>` : ""}
          </div>
          <div style="font-weight:800; font-size:1.01rem; margin:4px 0;">${escapeHTML(act.title)}</div>
          <div style="font-size:0.86rem; color:#475569;">${escapeHTML(act.summary)}</div>
          ${act.match_reason ? `<div class="reason-line ${isHigh ? "" : "explore"}">💡 ${escapeHTML(act.match_reason)}</div>` : ""}
          ${(tr?.memo || tr?.appliedDate || tr?.deadlineDate) ? `<div class="track-memo-line">${tr.appliedDate ? `<strong>지원일:</strong> ${escapeHTML(tr.appliedDate)} · ` : ""}${tr.deadlineDate ? `<strong>마감:</strong> ${escapeHTML(tr.deadlineDate)} · ` : ""}${tr.memo ? `📝 ${escapeHTML(tr.memo)}` : ""}</div>` : ""}
        </div>
        <div class="activity-actions">
          <select class="track-sel ${st ? "has-status" : ""}" aria-label="지원 상태 선택" data-id="${escapeHTML(act.id)}" onchange="quickSetTrackStatus(this.dataset.id, this.value)">
            <option value="">☆ 상태 미지정</option>
            ${TRACK_STATUSES.map((opt) => `<option value="${opt}" ${st === opt ? "selected" : ""}>${opt}</option>`).join("")}
          </select>
          <button class="btn-sub" data-id="${escapeHTML(act.id)}" onclick="openTrackModal(this.dataset.id)" style="padding:5px 10px; font-size:0.76rem;">📝 메모 / 마감일</button>
          ${linkHref ? `<a class="activity-link ${escapeHTML(sType)}" href="${escapeHTML(linkHref)}" target="_blank" rel="noopener noreferrer">${meta.btn}</a>` : ""}
          <button class="btn-sub" data-id="${escapeHTML(act.id)}" onclick="sendActivityToAi(this.dataset.id)" style="padding:5px 10px; font-size:0.76rem;">🤖 AI 분석 보내기</button>
        </div>
      </div>`;
  }).join("");
}