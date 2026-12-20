// ==========================================================
// 📌 Career & Academic OS (v7.6) 공고 허브 & 지원 현황 미니 트래커
//  - activities.json + saramin_local.json 병렬 분리 로더 (404 무음 스킵)
//  - 공고 불변 스냅샷 복제 & 고아(Orphan) 지원 이력 영구 복원
//  - 실시간 개인화 재채점(Personal Fit) + 36직무/과목·STAR 자동 매칭 + AI/면접 폐루프
// ==========================================================

const TRACK_STATUSES = ["관심", "지원예정", "서류제출", "면접", "합격", "불합격", "보류"];
const ACTIVE_KEEP_STATUSES = new Set(["지원예정", "서류제출", "면접", "합격"]);

const ACTIVITY_DOMAIN_TOKENS = [
  "반도체", "공정", "설비", "장비", "노광", "식각", "증착", "패키징", "hbm", "테스트", "ate",
  "광학", "레이저", "디스플레이", "oled", "배터리", "이차전지", "전장", "신뢰성", "emc", "전자파",
  "rf", "레이더", "방산", "계측", "오실로스코프", "회로", "pcb", "fse", "fae", "기술영업",
  "품질", "수율", "불량", "생산기술", "양산", "클린룸", "전력", "통신", "안테나", "로봇", "자동제어"
];

let allActivities = [];
let currentSourceType = "all";
let currentTierFilter = "all";
let currentTrackerFilter = "all";
let scoreCutoff = 70;
let currentActivityCategory = "전체";
let usePersonalFitSort = true;
let schoolScanInfo = "";
let schoolBoardUrl = "https://dept.sejong.ac.kr/aixee/intro/premployment.do";
let saraminMeta = {
  info: "",
  count: 0,
  attribution: "Powered by 취업 사람인",
  url: "https://www.saramin.co.kr",
  loadedFromLocal: false,
  splitMode: false
};

function getAppTracker() {
  const data = readJson(KEYS.appTracker, {});
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

function saveAppTracker(tracker) {
  writeJson(KEYS.appTracker, tracker);
}

function _safeLocalJsonPath(pathStr) {
  const s = String(pathStr || "").trim();
  if (!s || s.includes("..") || /^https?:/i.test(s)) return "./saramin_local.json";
  return s.startsWith("./") ? s : `./${s.replace(/^\/+/, "")}`;
}

function _extractActualDeadlineIso(deadlineText) {
  const txt = String(deadlineText || "").trim();
  if (!txt || /(?:게시|보도)\s*20\d{2}/.test(txt)) return "";
  const m = txt.match(/(?:~|마감\s*)(20\d{2}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

function _isCareerActionableActivity(act) {
  if (!act) return false;
  if (act.source_type !== "school") return true;
  return /(채용|인턴|현장실습|취업|설명회|특강|공모전|경진대회|추천채용|연구실인턴십)/.test(act.title || "");
}

function buildActivitySnapshot(act, prevSnap) {
  if (!act || act._isOrphanSnapshot) return prevSnap || null;
  const cleanTags = Array.isArray(act.tags)
    ? act.tags.filter((t) => t && t !== "보관스냅샷").slice(0, 6)
    : (Array.isArray(prevSnap?.tags) ? prevSnap.tags : []);
  return {
    title: act.title || prevSnap?.title || "",
    source: act.source || prevSnap?.source || "",
    source_type: act.source_type || prevSnap?.source_type || "official",
    category: act.category || prevSnap?.category || "장비/현장",
    deadline: act.deadline || prevSnap?.deadline || "",
    summary: act.summary || prevSnap?.summary || "",
    url: safeUrl(act.url) || safeUrl(prevSnap?.url) || "",
    tags: cleanTags,
    match_score: typeof act.match_score === "number"
      ? act.match_score
      : (typeof prevSnap?.match_score === "number" ? prevSnap.match_score : 85),
    match_reason: act.match_reason || prevSnap?.match_reason || "",
    capturedAt: prevSnap?.capturedAt || new Date().toISOString()
  };
}

function _buildOrphanCardFromEntry(entry) {
  const snap = entry.snapshot && typeof entry.snapshot === "object" ? entry.snapshot : null;
  const isManual = !!entry.isManual;
  const tags = isManual
    ? ["수동등록"]
    : [...new Set([...(Array.isArray(snap?.tags) ? snap.tags : []), "보관스냅샷"])];
  const score = typeof snap?.match_score === "number" ? snap.match_score : 85;
  const deadlineLabel = entry.deadlineDate
    ? `마감 ${entry.deadlineDate}`
    : (snap?.deadline || (isManual ? "수동 등록" : "스냅샷 보존"));
  const summaryText = snap?.summary
    || (entry.memo ? `메모: ${entry.memo}` : "원본 피드에서 내려간 공고의 보존 스냅샷입니다.");

  return {
    id: entry.id,
    source_type: isManual ? "manual" : (snap?.source_type || entry.sourceType || "news"),
    category: snap?.category || entry.category || "장비/현장",
    title: snap?.title || entry.title || "(제목 없음)",
    source: snap?.source || entry.source || (isManual ? "수동 등록" : "과거 공고"),
    tags,
    deadline: deadlineLabel,
    summary: summaryText,
    url: safeUrl(snap?.url || entry.url) || "",
    match_score: score,
    match_tier: score >= 70 ? "high" : "explore",
    match_reason: isManual
      ? "직접 등록한 관심/지원 공고"
      : (snap?.match_reason || "크롤링 목록에서 종료/갱신되어 스냅샷으로 영구 보존된 추적 공고"),
    _isOrphanSnapshot: !isManual
  };
}

function _buildPersonalFitContext() {
  const codingPref = document.getElementById("codingPref")?.value || "low";
  const workStyle = document.getElementById("workStyle")?.value || "field";
  const exps = Array.from(document.querySelectorAll(".exp-check:checked")).map((cb) => cb.value);
  const bmIds = readJson(KEYS.labBookmarks, []);
  const bookmarkedLabs = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).filter((l) => bmIds.includes(l.id));
  const starVault = readJson(KEYS.starVault, []);
  return {
    codingPref,
    workStyle,
    exps,
    bookmarkedLabs,
    starVault: Array.isArray(starVault) ? starVault : []
  };
}

function computePersonalFitMeta(act, pCtx) {
  const baseScore = typeof act.match_score === "number" ? act.match_score : 85;
  const text = `${act.title || ""} ${act.summary || ""} ${act.source || ""} ${act.category || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
  let delta = 0;
  const matchedLabs = [];
  const fitReasons = [];

  // 1) 북마크 연구실 분야 일치 가점 (+6)
  (pCtx.bookmarkedLabs || []).forEach((lab) => {
    const kws = `${lab.track} ${lab.research} ${lab.targetJobs}`
      .toLowerCase()
      .split(/[\s,/·()]+/)
      .filter((w) => w.length >= 2 && !["교수", "연구", "시스템", "분야", "설계", "소자"].includes(w));
    if (kws.some((kw) => text.includes(kw))) {
      matchedLabs.push(lab.prof.split(" ")[0]);
    }
  });
  const uniqueLabs = [...new Set(matchedLabs)];
  if (uniqueLabs.length) {
    delta += 6;
    fitReasons.push(`🔬 ${uniqueLabs.slice(0, 2).join("·")} 연구실 연계`);
  }

  // 2) 내 프로필 코딩/업무 성향 반영
  if (pCtx.codingPref === "low") {
    if (/(장비|공정|신뢰성|emc|계측|fse|fae|클린룸|설비|품질|생산기술)/.test(text)) delta += 3;
    if (/(프론트엔드|백엔드|웹개발|앱개발|임베디드|펌웨어|verilog|rtl|c\+\+)/.test(text)) delta -= 8;
  } else if (pCtx.codingPref === "high") {
    if (/(임베디드|펌웨어|rtl|verilog|ai|비전|sw|데이터)/.test(text)) delta += 5;
  }

  if (pCtx.workStyle === "people" && /(fae|기술영업|tse|고객|솔루션|컨설팅|멘토링)/.test(text)) {
    delta += 5;
    fitReasons.push("🤝 소통/FAE 선호 일치");
  } else if (pCtx.workStyle === "field" && /(공정|설비|fse|cs엔지니어|클린룸|현장|평가|계측)/.test(text)) {
    delta += 3;
  }

  // 3) 미보유 핵심 스펙 보완 기회 가점
  if (!pCtx.exps.includes("fab") && /(공정실습|나노종합기술원|한국나노기술원|idec|클린룸)/.test(text)) {
    delta += 4;
    fitReasons.push("⚡ 미보유 공정실습 보완");
  }
  if (!pCtx.exps.includes("intern") && /(현장실습|ipp|장기\s*인턴|인턴십)/.test(text)) {
    delta += 3;
    fitReasons.push("⚡ 현장실습/인턴 기회");
  }

  const clampedDelta = Math.max(-12, Math.min(12, delta));
  const personalScore = Math.max(15, Math.min(99, baseScore + clampedDelta));
  return { baseScore, personalScore, delta: clampedDelta, matchedLabs: uniqueLabs, fitReasons };
}

function matchActivityToJob(act) {
  if (!_isCareerActionableActivity(act) || typeof JOBS === "undefined" || !Array.isArray(JOBS)) return null;
  const text = `${act.title || ""} ${act.summary || ""} ${act.source || ""} ${act.category || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
  let bestJob = null, bestScore = 0;

  JOBS.forEach((job) => {
    let sc = 0;
    const comps = String(job.companies || "").toLowerCase().split(/[,()/\s·]+/).filter((w) => w.length >= 2);
    comps.forEach((c) => { if (text.includes(c)) sc += 5; });
    const titleKws = `${job.category} ${job.title}`.toLowerCase().split(/[\s,/·()\-]+/).filter((w) => w.length >= 2 && !["엔지니어", "개발", "기술", "직무"].includes(w));
    titleKws.forEach((k) => { if (text.includes(k)) sc += 3; });
    ACTIVITY_DOMAIN_TOKENS.forEach((tok) => {
      if (text.includes(tok) && `${job.category} ${job.title} ${job.summary} ${job.subjects}`.toLowerCase().includes(tok)) {
        sc += 2;
      }
    });
    if (sc > bestScore) { bestScore = sc; bestJob = job; }
  });

  if (!bestJob || bestScore < 4) return null;
  const readiness = typeof window.getJobCourseReadiness === "function" ? window.getJobCourseReadiness(bestJob) : null;
  return { job: bestJob, readiness };
}

function findMatchingStarDrafts(act, jobMatch, starVault) {
  if (!_isCareerActionableActivity(act) || !Array.isArray(starVault) || !starVault.length) return [];
  const targetText = `${act.title || ""} ${act.summary || ""} ${act.source || ""} ${act.category || ""} ${jobMatch?.job?.category || ""} ${jobMatch?.job?.subjects || ""}`.toLowerCase();
  const activeTokens = ACTIVITY_DOMAIN_TOKENS.filter((tok) => targetText.includes(tok));
  const srcTok = String(act.source || "").toLowerCase().replace(/\(주\)|코리아|korea|공식|채용관/g, "").trim();

  return starVault.map((st) => {
    const sText = `${st.company || ""} ${st.headline || ""} ${st.promptType || ""} ${st.star?.situation || ""} ${st.star?.action || ""} ${st.star?.result || ""} ${st.essay || ""} ${st.memo || ""}`.toLowerCase();
    let sc = 0;
    if (srcTok.length >= 2 && sText.includes(srcTok)) sc += 8;
    activeTokens.forEach((tok) => { if (sText.includes(tok)) sc += 2; });
    if (/트러블슈팅|rca|원인|계측|검증|문제해결/.test(sText)) sc += 1;
    return { draft: st, score: sc };
  }).filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.draft);
}

function togglePersonalFitSort() {
  usePersonalFitSort = !usePersonalFitSort;
  renderActivities();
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
  const tierBar = document.querySelector("#tab-activity .tier-control-bar");
  if (tierBar && !document.getElementById("btn-personal-fit-toggle")) {
    const pBtn = document.createElement("button");
    pBtn.type = "button";
    pBtn.id = "btn-personal-fit-toggle";
    pBtn.className = "btn-sub btn-preset";
    pBtn.style.padding = "5px 10px";
    pBtn.style.fontSize = "0.76rem";
    pBtn.onclick = togglePersonalFitSort;
    tierBar.appendChild(pBtn);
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
    const isActiveKeep = ACTIVE_KEEP_STATUSES.has(entry.status);
    if (includeAllTracked || entry.isManual || isActiveKeep) {
      merged.unshift(_buildOrphanCardFromEntry(entry));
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
    const snapshot = buildActivitySnapshot(act, prev.snapshot);
    const isManual = !!prev.isManual || act?.source_type === "manual";
    tracker[actId] = {
      ...prev,
      id: actId,
      status: statusVal,
      title: prev.title || snapshot?.title || act?.title || "",
      source: prev.source || snapshot?.source || act?.source || "",
      sourceType: prev.sourceType || snapshot?.source_type || act?.source_type || "official",
      category: prev.category || snapshot?.category || act?.category || "장비/현장",
      url: prev.url || snapshot?.url || act?.url || "",
      isManual,
      snapshot: isManual ? (prev.snapshot || null) : snapshot,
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

  const snap = entry?.snapshot;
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
    const orphanNote = act?._isOrphanSnapshot
      ? `<br/><small style="color:var(--orange);">📦 원본 피드에서 종료된 공고입니다. 저장된 스냅샷으로 보호되고 있습니다.</small>`
      : "";
    snapInfo.innerHTML = `<strong>${escapeHTML(act?.title || snap?.title || entry?.title || "")}</strong><br/><small>${escapeHTML(act?.source || snap?.source || entry?.source || "")} · ${escapeHTML(act?.deadline || snap?.deadline || "")}</small>${orphanNote}`;
  }

  document.getElementById("track-status-in").value = entry?.status || "관심";
  document.getElementById("track-applied-in").value = entry?.appliedDate || "";
  const autoDeadline = entry?.deadlineDate || _extractActualDeadlineIso(act?.deadline || snap?.deadline);
  document.getElementById("track-deadline-in").value = autoDeadline;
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
  const snapshot = isManual ? null : buildActivitySnapshot(baseAct, prev.snapshot);

  let title = prev.title || snapshot?.title || baseAct?.title || "";
  let source = prev.source || snapshot?.source || baseAct?.source || "";
  let category = prev.category || snapshot?.category || baseAct?.category || "장비/현장";
  let url = prev.url || snapshot?.url || baseAct?.url || "";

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
    sourceType: isManual ? "manual" : (prev.sourceType || snapshot?.source_type || baseAct?.source_type || "official"),
    snapshot,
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
  const urlVal = isManual ? (document.getElementById("track-url-in").value || "").trim() : (act?.url || "");
  const sourceVal = isManual ? (document.getElementById("track-source-in").value || "").trim() : (act?.source || "지원 트래커");
  const status = document.getElementById("track-status-in").value || "마감";
  const res = addDdayEntry(`[${status}] ${titleBase.slice(0, 32)}`, deadline, {
    url: urlVal,
    internalTab: "activity",
    internalSubTab: "",
    source: sourceVal
  });
  alert(res === "dup" ? "이미 동일한 제목·날짜의 D-Day가 등록되어 있습니다." : `✅ Tab 1 D-Day에 공고 링크와 함께 등록했습니다! (${deadline})`);
}

function exportTrackerCsv() {
  const entries = Object.values(getAppTracker()).filter((e) => e && e.status);
  if (!entries.length) { alert("내보낼 지원 현황 기록이 없습니다."); return; }
  const header = ["상태", "분야", "출처/기업", "공고명", "지원일", "마감일", "메모", "URL", "수정시각"];
  const rows = entries
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
    .map((e) => {
      const snap = e.snapshot || {};
      return [
        e.status,
        e.category || snap.category || "",
        e.source || snap.source || "",
        e.title || snap.title || "",
        e.appliedDate || "",
        e.deadlineDate || "",
        e.memo || "",
        e.url || snap.url || "",
        (e.updatedAt || "").slice(0, 10)
      ].map(csvSafeCell).join(",");
    });

  const blob = new Blob(["\uFEFF" + [header.map(csvSafeCell).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sejong-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTrackerPipelineBar() {
  const bar = document.getElementById("tracker-pipeline-bar");
  if (!bar) return;
  const entries = Object.values(getAppTracker()).filter((e) => e && e.status);
  const liveIds = new Set(allActivities.map((a) => a.id));
  const orphanCount = entries.filter((e) => !e.isManual && !liveIds.has(e.id)).length;

  const counts = Object.fromEntries(TRACK_STATUSES.map((st) => [st, 0]));
  entries.forEach((e) => { if (counts[e.status] !== undefined) counts[e.status]++; });

  const chip = (key, label, cnt, cls = "") =>
    `<button type="button" class="pipe-chip ${cls} ${currentTrackerFilter === key ? "active" : ""}" data-filter="${escapeHTML(key)}" onclick="setTrackerFilter(this.dataset.filter)"><span>${label}</span><strong>${cnt}</strong></button>`;

  const chips = [
    chip("all", "전체 허브", getMergedActivities(false).length),
    chip("tracked", "📌 추적중 전체", entries.length),
    ...TRACK_STATUSES.map((st) => chip(st, st, counts[st], `s-${st}`))
  ];
  if (orphanCount > 0) {
    chips.push(chip("orphan", "📦 보관스냅샷", orphanCount));
  }
  bar.innerHTML = chips.join("");
}

async function _fetchOptionalLocalSaramin(localPath, cacheBuster) {
  try {
    const res = await fetch(`${_safeLocalJsonPath(localPath)}?t=${cacheBuster}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.items)) return null;
    return data;
  } catch {
    return null;
  }
}

async function loadActivities() {
  const list = document.getElementById("activity-list");
  const updatedEl = document.getElementById("activity-updated");
  const schoolStatusEl = document.getElementById("school-scan-status");
  ensureSaraminUiNodes();
  const ts = Date.now();
  try {
    const pubRes = await fetch(`./activities.json?t=${ts}`);
    if (!pubRes.ok) throw new Error("JSON 로드 실패");
    const data = await pubRes.json();
    const publicItems = Array.isArray(data.items) ? data.items : [];
    const localPath = data.saramin_local_file || "./saramin_local.json";
    const localSaramin = await _fetchOptionalLocalSaramin(localPath, ts);

    const seenIds = new Set(publicItems.map((it) => it.id));
    const localItems = localSaramin
      ? localSaramin.items.filter((it) => it && it.id && !seenIds.has(it.id))
      : [];

    allActivities = [...publicItems, ...localItems];
    schoolScanInfo = data.school_scan_info || "";
    schoolBoardUrl = data.school_board_url || schoolBoardUrl;

    const loadedLocal = !!localSaramin && localItems.length > 0;
    saraminMeta = {
      info: loadedLocal ? (localSaramin.saramin_info || `${localItems.length}건`) : (data.saramin_info || ""),
      count: loadedLocal ? localItems.length : (Number(data.saramin_count) || 0),
      attribution: (localSaramin?.saramin_attribution) || data.saramin_attribution || "Powered by 취업 사람인",
      url: safeUrl(localSaramin?.saramin_attribution_url || data.saramin_attribution_url) || "https://www.saramin.co.kr",
      loadedFromLocal: loadedLocal,
      splitMode: !!data.saramin_split
    };

    if (updatedEl) {
      const baseUpdated = data.updated_at || "방금 갱신";
      updatedEl.textContent = loadedLocal ? `${baseUpdated} + 🔒 로컬 사람인 ${localItems.length}건` : baseUpdated;
    }
    if (schoolStatusEl) {
      const parts = [];
      if (schoolScanInfo) parts.push("🏫 " + schoolScanInfo);
      if (loadedLocal) {
        parts.push("🔒 사람인 로컬 피드: " + saraminMeta.info);
      } else if (saraminMeta.info && saraminMeta.info !== "미설정" && saraminMeta.info !== "옵션 생략" && !saraminMeta.splitMode) {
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

function _buildActivityBridgePayload(actId) {
  const act = getMergedActivities(true).find((x) => x.id === actId);
  if (!act) return null;
  const pCtx = _buildPersonalFitContext();
  const jobMatch = matchActivityToJob(act);
  const stars = findMatchingStarDrafts(act, jobMatch, pCtx.starVault);
  const tr = getAppTracker()[act.id] || null;
  return { act, jobMatch, stars, trackerEntry: tr };
}

function sendActivityToAi(actId) {
  const payload = _buildActivityBridgePayload(actId);
  if (!payload) return;
  if (typeof window.launchAiFromActivity === "function") {
    window.launchAiFromActivity(payload, "jd");
    return;
  }
  const { act, jobMatch, stars, trackerEntry } = payload;
  switchTab("ai", document.getElementById("btn-tab-ai"));
  const jdBtn = document.querySelector("#ai-mode-tabs .source-tab-btn");
  if (typeof setAiMode === "function" && jdBtn) setAiMode("jd", jdBtn);
  const input = document.getElementById("ai-user-input");
  if (input) {
    const cr = jobMatch?.readiness;
    const jobLine = jobMatch
      ? `\n- 매칭 직무: ${jobMatch.job.title}${cr && cr.total ? ` (내 과목 이수 ${cr.earned.length}/${cr.total}, 미계획: ${cr.missing.slice(0, 3).join(", ") || "없음"})` : ""}`
      : "";
    const starLine = stars.length
      ? `\n- 활용 가능한 내 STAR 초안:\n${stars.map((s, i) => `  ${i + 1}) [${s.promptType}] ${s.headline} (${s.company})`).join("\n")}`
      : "";
    input.value = `[${act.source}] ${act.title}\n- 분야: ${act.category} | 일정: ${act.deadline}\n- 요약: ${act.summary}\n- 추천 사유: ${act.match_reason || "-"}${jobLine}${starLine}${trackerEntry?.memo ? `\n- 내 지원 메모: ${trackerEntry.memo}` : ""}\n- 링크: ${act.url || "-"}\n\n(※ 원문 공고의 상세 자격요건·우대사항을 아래에 추가 붙여넣기하면 더욱 정확합니다.)`;
    input.focus();
  }
}

function sendActivityToInterview(actId) {
  const payload = _buildActivityBridgePayload(actId);
  if (!payload) return;
  if (typeof window.launchAiFromActivity === "function") {
    window.launchAiFromActivity(payload, "interview");
    return;
  }
  const { act, jobMatch, stars } = payload;
  switchTab("ai", document.getElementById("btn-tab-ai"));
  const ivBtn = document.querySelector("#ai-mode-tabs .src-interview");
  if (typeof setAiMode === "function" && ivBtn) setAiMode("interview", ivBtn);
  const roleEl = document.getElementById("iv-custom-role");
  if (roleEl) {
    const focusParts = [act.source, jobMatch?.job?.category || act.category, stars[0]?.headline ? `STAR:${stars[0].headline.slice(0, 20)}` : ""].filter(Boolean);
    roleEl.value = focusParts.join(" · ");
    roleEl.focus();
  }
}

function renderActivities() {
  ensureSaraminUiNodes();
  renderTrackerPipelineBar();
  const list = document.getElementById("activity-list");
  if (!list) return;

  const pToggle = document.getElementById("btn-personal-fit-toggle");
  if (pToggle) {
    pToggle.textContent = usePersonalFitSort ? "✨ 맞춤 재채점: ON" : "✨ 맞춤 재채점: OFF";
    pToggle.classList.toggle("btn-preset", usePersonalFitSort);
    pToggle.title = "내 프로필·북마크 연구실·부족 스펙을 반영한 실시간 적합도 정렬 전환";
  }

  const tracker = getAppTracker();
  const pCtx = _buildPersonalFitContext();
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
  setText("btn-src-school", `🏫 학교 공식 게시판 (${pool.filter((x) => x.source_type === "school").length})`);
  setText("btn-src-news", `📰 실시간 모집 뉴스 (${pool.filter((x) => x.source_type === "news").length})`);

  const enriched = pool.map((act) => {
    const fit = computePersonalFitMeta(act, pCtx);
    const effectiveScore = usePersonalFitSort ? fit.personalScore : fit.baseScore;
    return { act, fit, effectiveScore };
  });

  const baseFiltered = enriched.filter(({ act }) => {
    const tr = tracker[act.id];
    const st = tr?.status || "";
    if (currentTrackerFilter === "tracked" && !st) return false;
    if (currentTrackerFilter === "orphan" && !act._isOrphanSnapshot) return false;
    if (isTrackingMode && currentTrackerFilter !== "tracked" && currentTrackerFilter !== "orphan" && st !== currentTrackerFilter) return false;
    const sType = act.source_type || "official";
    const matchSource = currentSourceType === "all" || sType === currentSourceType;
    const matchCat = currentActivityCategory === "전체" || act.category === currentActivityCategory;
    const text = `${act.title} ${act.summary} ${act.source} ${act.match_reason || ""} ${tr?.memo || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
    return matchSource && matchCat && (!keyword || text.includes(keyword));
  });

  if (usePersonalFitSort) {
    baseFiltered.sort((a, b) => (b.effectiveScore - a.effectiveScore) || (b.fit.baseScore - a.fit.baseScore));
  }

  setText("btn-tier-all", `전체 등급 (${baseFiltered.length})`);
  setText("btn-tier-high", `🔥 강력 추천 (${scoreCutoff}점+ · ${baseFiltered.filter((x) => x.effectiveScore >= scoreCutoff).length})`);
  setText("btn-tier-explore", `🗂️ 참고·탐색 보관함 (<${scoreCutoff}점 · ${baseFiltered.filter((x) => x.effectiveScore < scoreCutoff).length})`);

  const finalItems = isTrackingMode
    ? baseFiltered
    : baseFiltered.filter((x) => currentTierFilter === "all" || (currentTierFilter === "high" ? x.effectiveScore >= scoreCutoff : x.effectiveScore < scoreCutoff));

  const attrBox = document.getElementById("saramin-attr-box");
  if (attrBox) {
    const hasSaraminShown = finalItems.some((x) => x.act.source_type === "saramin");
    if (hasSaraminShown || currentSourceType === "saramin") {
      const scopeTag = saraminMeta.loadedFromLocal ? " · 🔒 로컬 전용 피드" : "";
      attrBox.style.display = "flex";
      attrBox.innerHTML = `<span>💼 사람인 Open API 연동 공고 포함 (직접고용 · 신입/경력무관 · 학사 필터 적용${scopeTag})</span><a class="saramin-attr-link" href="${escapeHTML(saraminMeta.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(saraminMeta.attribution)} ↗</a>`;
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

  list.innerHTML = finalItems.map(({ act, fit, effectiveScore }) => {
    const sType = act.source_type || "official";
    const meta = metaMap[sType] || metaMap.official;
    const isHigh = effectiveScore >= scoreCutoff;
    const tr = tracker[act.id];
    const st = tr?.status || "";
    const linkHref = safeUrl(act.url);
    const deltaLabel = (usePersonalFitSort && fit.delta !== 0)
      ? ` (${fit.delta > 0 ? `+${fit.delta}` : fit.delta})`
      : "";
    const jobMatch = matchActivityToJob(act);
    const cr = jobMatch?.readiness;
    const starMatches = findMatchingStarDrafts(act, jobMatch, pCtx.starVault);
    const actionable = _isCareerActionableActivity(act);

    const readinessTag = (jobMatch && cr && cr.total > 0)
      ? `<span class="tag ${(cr.earned.length + cr.planned.length) >= Math.ceil(cr.total * 0.5) ? "green" : "neutral"}" title="${escapeHTML(jobMatch.job.title)}">📚 ${escapeHTML(jobMatch.job.category)} 과목 ${cr.earned.length}/${cr.total}${cr.planned.length ? `(+${cr.planned.length})` : ""}</span>`
      : "";
    const starTag = starMatches.length
      ? `<span class="tag purple" title="${escapeHTML(starMatches.map((s) => s.headline).join(" / "))}">✍️ 추천 STAR ${starMatches.length}건</span>`
      : "";
    const fitLine = (usePersonalFitSort && fit.fitReasons.length)
      ? `<div style="font-size:0.76rem; color:var(--primary); font-weight:700; margin-top:3px;">✨ 개인화 가점: ${escapeHTML(fit.fitReasons.join(" · "))}${starMatches.length ? ` · 활용 경험: ${escapeHTML(starMatches[0].headline.slice(0, 30))}` : ""}</div>`
      : (starMatches.length ? `<div style="font-size:0.76rem; color:var(--primary); font-weight:700; margin-top:3px;">✍️ 활용 추천 STAR: ${escapeHTML(starMatches.map((s) => s.headline.slice(0, 26)).join(" / "))}</div>` : "");

    return `
      <div class="activity-card type-${escapeHTML(sType)} ${isHigh ? "" : "is-explore"} ${st ? "is-tracked" : ""}">
        <div style="flex:1; min-width:250px;">
          <div class="tags" style="margin-top:0;">
            <span class="score-chip ${isHigh ? "high" : "explore"}">${isHigh ? "🔥" : "🗂️"} ${effectiveScore}점${escapeHTML(deltaLabel)}</span>
            <span class="src-badge ${escapeHTML(sType)}">${meta.badge}</span>
            ${act._isOrphanSnapshot ? `<span class="tag orange">📦 보관스냅샷</span>` : ""}
            ${(act.tags || []).includes("25핵심") ? `<span class="tag red">🚨 25핵심</span>` : ""}
            <span class="tag">${escapeHTML(act.category)}</span>
            <span class="tag green">${escapeHTML(act.source)}</span>
            <span class="tag orange">${escapeHTML(act.deadline)}</span>
            ${readinessTag}
            ${starTag}
            ${st ? `<span class="tag purple">📌 ${escapeHTML(st)}</span>` : ""}
          </div>
          <div style="font-weight:800; font-size:1.01rem; margin:4px 0;">${escapeHTML(act.title)}</div>
          <div class="act-summary-text">${escapeHTML(act.summary)}</div>
          ${act.match_reason ? `<div class="reason-line ${isHigh ? "" : "explore"}">💡 ${escapeHTML(act.match_reason)}</div>` : ""}
          ${fitLine}
          ${(tr?.memo || tr?.appliedDate || tr?.deadlineDate) ? `<div class="track-memo-line">${tr.appliedDate ? `<strong>지원일:</strong> ${escapeHTML(tr.appliedDate)} · ` : ""}${tr.deadlineDate ? `<strong>마감:</strong> ${escapeHTML(tr.deadlineDate)} · ` : ""}${tr.memo ? `📝 ${escapeHTML(tr.memo)}` : ""}</div>` : ""}
        </div>
        <div class="activity-actions">
          <select class="track-sel ${st ? "has-status" : ""}" aria-label="지원 상태 선택" data-id="${escapeHTML(act.id)}" onchange="quickSetTrackStatus(this.dataset.id, this.value)">
            <option value="">☆ 상태 미지정</option>
            ${TRACK_STATUSES.map((opt) => `<option value="${opt}" ${st === opt ? "selected" : ""}>${opt}</option>`).join("")}
          </select>
          <button class="btn-sub" data-id="${escapeHTML(act.id)}" onclick="openTrackModal(this.dataset.id)" style="padding:5px 10px; font-size:0.76rem;">📝 메모 / 마감일</button>
          ${linkHref ? `<a class="activity-link ${escapeHTML(sType)}" href="${escapeHTML(linkHref)}" target="_blank" rel="noopener noreferrer">${meta.btn}</a>` : ""}
          <button class="btn-sub" data-id="${escapeHTML(act.id)}" onclick="sendActivityToAi(this.dataset.id)" style="padding:5px 10px; font-size:0.76rem;">🤖 AI 분석</button>
          ${actionable ? `<button class="btn-sub btn-preset" data-id="${escapeHTML(act.id)}" onclick="sendActivityToInterview(this.dataset.id)" style="padding:5px 10px; font-size:0.76rem;">🎯 모의면접</button>` : ""}
        </div>
      </div>`;
  }).join("");
}