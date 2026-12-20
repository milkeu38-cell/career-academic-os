// ==========================================================
// 📌 Career & Academic OS (v8.0) 학년 단계별 공고 · JD 역산 허브 & 지원 트래커
//  - activities.json + saramin_local.json 병렬 분리 로더 (404 무음 스킵)
//  - 1줄 통합 필터 툴바 동기화 · 3단 컴팩트 카드 액션 · Personal Fit 재채점
// ==========================================================

const TRACK_STATUSES = ["관심", "지원예정", "서류제출", "면접", "합격", "불합격", "보류"];
const ACTIVE_KEEP_STATUSES = new Set(["지원예정", "서류제출", "면접", "합격"]);

const ACTIVITY_DOMAIN_TOKENS = [
  "반도체", "공정", "설비", "장비", "노광", "식각", "증착", "패키징", "hbm", "테스트", "ate",
  "광학", "레이저", "디스플레이", "oled", "배터리", "이차전지", "전장", "신뢰성", "emc", "전자파",
  "rf", "레이더", "방산", "계측", "오실로스코프", "회로", "pcb", "fse", "fae", "tse", "기술영업",
  "고객품질", "cqe", "기술구매", "scm", "규격", "인증", "ktc", "ktl", "ips", "상품기획",
  "오픈팹", "kanc", "세미콘", "semicon", "품질", "수율", "불량", "생산기술", "양산", "클린룸",
  "전력", "통신", "안테나", "로봇", "자동제어"
];

let allActivities = [];
let currentStageFitMode = "all";
let currentSourceType = "all";
let currentTierFilter = "all";
let currentTrackerFilter = "all";
let scoreCutoff = 70;
let currentActivityCategory = "전체";
let usePersonalFitSort = true;
let schoolScanInfo = "";
let schoolBoardUrl = "https://dept.sejong.ac.kr/aixee/intro/premployment.do";
let saraminMeta = {
  info: "", count: 0, attribution: "Powered by 취업 사람인",
  url: "https://www.saramin.co.kr", loadedFromLocal: false, splitMode: false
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

function inferStageFit(act) {
  if (!act) return "future_jd";
  if (act.stage_fit === "now_2nd" || act.stage_fit === "future_jd" || act.stage_fit === "school_notice") {
    return act.stage_fit;
  }
  const sType = act.source_type || "official";
  const text = `${act.title || ""} ${act.summary || ""} ${act.source || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
  if (sType === "school") {
    if ((act.tags || []).includes("25핵심") || /(공학인증|졸업|수강|폐강|증원|확약|포기서|설계교과목|연구실|안전교육)/.test(text)) return "school_notice";
    if (/(추천채용|신입사원|신입 채용|경력|정규직)/.test(text)) return "future_jd";
    return "school_notice";
  }
  if (sType === "saramin") {
    return /(체험형|아카데미|교육생|직무체험|대학생)/.test(text) ? "now_2nd" : "future_jd";
  }
  if (/(오픈팹|공정실습|장비교육|교육생|수강생|단기강좌|아카데미|부트캠프|세미콘|semicon|박람회|전시회|사전등록|오픈캠퍼스|채용설명회|설명회|멘토링|현직자|특강|세미나|공모전|경진대회|서포터즈|직무체험|학부연구생|adsp|opic|idec|kanc|한국나노기술원|나노종합기술원|ksia|두드림|링커리어|고용24)/.test(text)) {
    return "now_2nd";
  }
  return "future_jd";
}

function setStageFitMode(mode, btn) {
  currentStageFitMode = mode || "all";
  document.querySelectorAll("#stage-mode-tabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b === btn || b.dataset.stage === currentStageFitMode);
  });
  renderActivities();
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
    stage_fit: act.stage_fit || prevSnap?.stage_fit || inferStageFit(act),
    category: act.category || prevSnap?.category || "장비/현장",
    deadline: act.deadline || prevSnap?.deadline || "",
    summary: act.summary || prevSnap?.summary || "",
    url: safeUrl(act.url) || safeUrl(prevSnap?.url) || "",
    tags: cleanTags,
    match_score: typeof act.match_score === "number" ? act.match_score : (typeof prevSnap?.match_score === "number" ? prevSnap.match_score : 85),
    match_reason: act.match_reason || prevSnap?.match_reason || "",
    capturedAt: prevSnap?.capturedAt || new Date().toISOString()
  };
}

function _buildOrphanCardFromEntry(entry) {
  const snap = entry.snapshot && typeof entry.snapshot === "object" ? entry.snapshot : null;
  const isManual = !!entry.isManual;
  const tags = isManual ? ["수동등록"] : [...new Set([...(Array.isArray(snap?.tags) ? snap.tags : []), "보관스냅샷"])];
  const score = typeof snap?.match_score === "number" ? snap.match_score : 85;
  const deadlineLabel = entry.deadlineDate ? `마감 ${entry.deadlineDate}` : (snap?.deadline || (isManual ? "수동 등록" : "스냅샷 보존"));
  const summaryText = snap?.summary || (entry.memo ? `메모: ${entry.memo}` : "원본 피드에서 내려간 공고의 보존 스냅샷입니다.");

  return {
    id: entry.id,
    source_type: isManual ? "manual" : (snap?.source_type || entry.sourceType || "news"),
    stage_fit: snap?.stage_fit || "now_2nd",
    category: snap?.category || entry.category || "장비/현장",
    title: snap?.title || entry.title || "(제목 없음)",
    source: snap?.source || entry.source || (isManual ? "수동 등록" : "과거 공고"),
    tags, deadline: deadlineLabel, summary: summaryText,
    url: safeUrl(snap?.url || entry.url) || "",
    match_score: score, match_tier: score >= 70 ? "high" : "explore",
    match_reason: isManual ? "직접 등록한 관심/지원 공고" : (snap?.match_reason || "크롤링 목록에서 종료/갱신되어 스냅샷으로 영구 보존된 추적 공고"),
    _isOrphanSnapshot: !isManual
  };
}

function _buildPersonalFitContext() {
  const codingPref = document.getElementById("codingPref")?.value || "low";
  const mathPref = document.getElementById("mathPref")?.value || "low";
  const workStyle = document.getElementById("workStyle")?.value || "people";
  const grade = document.getElementById("grade")?.value || "2";
  const exps = Array.from(document.querySelectorAll(".exp-check:checked")).map((cb) => cb.value);
  const bmIds = readJson(KEYS.labBookmarks, []);
  const bookmarkedLabs = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).filter((l) => bmIds.includes(l.id));
  const starVault = readJson(KEYS.starVault, []);
  const exploreVotes = typeof getExploreVotes === "function" ? getExploreVotes() : {};
  return {
    codingPref, mathPref, workStyle, grade, exps, bookmarkedLabs,
    starVault: Array.isArray(starVault) ? starVault : [], exploreVotes
  };
}

function computePersonalFitMeta(act, pCtx, jobMatch = null) {
  const baseScore = typeof act.match_score === "number" ? act.match_score : 85;
  const text = `${act.title || ""} ${act.summary || ""} ${act.source || ""} ${act.category || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
  const stage = inferStageFit(act);
  let delta = 0;
  const matchedLabs = [];
  const fitReasons = [];

  (pCtx.bookmarkedLabs || []).forEach((lab) => {
    const kws = `${lab.track} ${lab.research} ${lab.targetJobs}`.toLowerCase()
      .split(/[\s,/·()]+/).filter((w) => w.length >= 2 && !["교수", "연구", "시스템", "분야", "설계", "소자"].includes(w));
    if (kws.some((kw) => text.includes(kw))) matchedLabs.push(lab.prof.split(" ")[0]);
  });
  const uniqueLabs = [...new Set(matchedLabs)];
  if (uniqueLabs.length) { delta += 6; fitReasons.push(`🔬 ${uniqueLabs.slice(0, 2).join("·")} 연구실 연계`); }

  const grp = jobMatch?.job?.exploreGroup || "";
  if (grp && pCtx.exploreVotes[grp] === "like") {
    delta += 5;
    fitReasons.push("❤️ 내 관심 직무군 일치");
  } else if (grp && pCtx.exploreVotes[grp] === "skip") {
    delta -= 8;
  }

  if (pCtx.codingPref === "low") {
    if (/(장비|공정|신뢰성|emc|계측|fse|fae|tse|기술영업|고객품질|cqe|기술구매|scm|클린룸|설비|품질|생산기술|규격|인증)/.test(text)) delta += 2;
    if (/(프론트엔드|백엔드|웹개발|앱개발|임베디드|펌웨어|verilog|rtl|c\+\+)/.test(text)) delta -= 8;
  } else if (pCtx.codingPref === "high" && /(임베디드|펌웨어|rtl|verilog|ai|비전|sw|데이터)/.test(text)) {
    delta += 5;
  }

  if (pCtx.mathPref === "low" && /(기술영업|tse|fae|고객품질|cqe|기술구매|scm|규격|인증|ktc|ktl|ips|상품기획|세미콘|semicon|오픈팹)/.test(text)) {
    delta += 4;
    fitReasons.push("📉 저수학·문과×공대 적합");
  }

  if (pCtx.workStyle === "people" && /(fae|기술영업|tse|고객품질|cqe|기술구매|scm|상품기획|고객|솔루션|컨설팅|멘토링)/.test(text)) {
    delta += 4;
    fitReasons.push("🤝 소통·기획 선호 일치");
  } else if (pCtx.workStyle === "field" && /(공정|설비|fse|cs엔지니어|클린룸|현장|평가|계측)/.test(text)) {
    delta += 3;
  }

  if (pCtx.grade === "2" && stage === "now_2nd") {
    delta += 3;
    fitReasons.push("🎯 2학년 지금 참여 가능");
  }
  if (!pCtx.exps.includes("fab") && /(오픈팹|kanc|공정실습|나노종합기술원|한국나노기술원|idec|ksia|클린룸)/.test(text)) {
    delta += 3;
    fitReasons.push("⚡ 무료 공정/장비실습");
  }

  const clampedDelta = Math.max(-14, Math.min(14, delta));
  const personalScore = Math.max(15, Math.min(99, baseScore + clampedDelta));
  return { baseScore, personalScore, delta: clampedDelta, matchedLabs: uniqueLabs, fitReasons: [...new Set(fitReasons)].slice(0, 3) };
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
      if (text.includes(tok) && `${job.category} ${job.title} ${job.summary} ${job.subjects}`.toLowerCase().includes(tok)) sc += 2;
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
    if (/트러블슈팅|rca|원인|계측|검증|문제해결|협업|설득|조율/.test(sText)) sc += 1;
    return { draft: st, score: sc };
  }).filter((x) => x.score >= 3).sort((a, b) => b.score - a.score).slice(0, 2).map((x) => x.draft);
}

function togglePersonalFitSort() {
  usePersonalFitSort = !usePersonalFitSort;
  renderActivities();
}

function ensureSaraminUiNodes() {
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
    if (includeAllTracked || entry.isManual || ACTIVE_KEEP_STATUSES.has(entry.status)) {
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
    } else delete tracker[actId];
  } else {
    const act = getMergedActivities(true).find((x) => x.id === actId);
    const prev = tracker[actId] || {};
    const snapshot = buildActivitySnapshot(act, prev.snapshot);
    const isManual = !!prev.isManual || act?.source_type === "manual";
    tracker[actId] = {
      ...prev, id: actId, status: statusVal,
      title: prev.title || snapshot?.title || act?.title || "",
      source: prev.source || snapshot?.source || act?.source || "",
      sourceType: prev.sourceType || snapshot?.source_type || act?.source_type || "official",
      category: prev.category || snapshot?.category || act?.category || "장비/현장",
      url: prev.url || snapshot?.url || act?.url || "",
      isManual, snapshot: isManual ? (prev.snapshot || null) : snapshot,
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
  setText("track-modal-title", isManual ? "✏️ 외부 공고·실습 수정 · 메모" : "📌 지원/참여 현황 · 메모 관리");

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
    const orphanNote = act?._isOrphanSnapshot ? `<br/><small style="color:var(--orange);">📦 원본 피드에서 종료된 공고입니다. 저장된 스냅샷으로 보호되고 있습니다.</small>` : "";
    snapInfo.innerHTML = `<strong>${escapeHTML(act?.title || snap?.title || entry?.title || "")}</strong><br/><small>${escapeHTML(act?.source || snap?.source || entry?.source || "")} · ${escapeHTML(act?.deadline || snap?.deadline || "")}</small>${orphanNote}`;
  }

  document.getElementById("track-status-in").value = entry?.status || "관심";
  document.getElementById("track-applied-in").value = entry?.appliedDate || "";
  document.getElementById("track-deadline-in").value = entry?.deadlineDate || _extractActualDeadlineIso(act?.deadline || snap?.deadline);
  document.getElementById("track-memo-in").value = entry?.memo || "";
  const delBtn = document.getElementById("btn-track-delete");
  if (delBtn) delBtn.style.display = entry ? "inline-block" : "none";
  document.getElementById("track-modal").style.display = "flex";
}

function openManualTrackModal() {
  document.getElementById("track-id").value = "manual-" + Date.now();
  document.getElementById("track-is-manual").value = "1";
  setText("track-modal-title", "➕ 외부 공고·실습 수동 등록");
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
    id: actId, status: document.getElementById("track-status-in").value,
    appliedDate: document.getElementById("track-applied-in").value,
    deadlineDate: document.getElementById("track-deadline-in").value,
    memo: (document.getElementById("track-memo-in").value || "").trim(),
    title, source, category, url, isManual,
    sourceType: isManual ? "manual" : (prev.sourceType || snapshot?.source_type || baseAct?.source_type || "official"),
    snapshot, updatedAt: new Date().toISOString()
  };

  saveAppTracker(tracker);
  closeTrackModal();
  renderActivities();
  notifyAiContextUpdated();
}

function deleteTrackEntry() {
  const actId = document.getElementById("track-id").value;
  if (!actId || !confirm("이 공고를 트래커에서 제거할까요?")) return;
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
  const sourceVal = isManual ? (document.getElementById("track-source-in").value || "").trim() : (act?.source || "트래커");
  const status = document.getElementById("track-status-in").value || "마감";
  const res = addDdayEntry(`[${status}] ${titleBase.slice(0, 32)}`, deadline, {
    url: urlVal, internalTab: "activity", internalSubTab: "", source: sourceVal
  });
  alert(res === "dup" ? "이미 동일한 제목·날짜의 D-Day가 등록되어 있습니다." : `✅ 홈 D-Day에 링크와 함께 등록했습니다! (${deadline})`);
}

function exportTrackerCsv() {
  const entries = Object.values(getAppTracker()).filter((e) => e && e.status);
  if (!entries.length) { alert("내보낼 추적 기록이 없습니다."); return; }
  const header = ["상태", "분야", "출처/기업", "공고명", "지원일", "마감일", "메모", "URL", "수정시각"];
  const rows = entries.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).map((e) => {
    const snap = e.snapshot || {};
    return [e.status, e.category || snap.category || "", e.source || snap.source || "", e.title || snap.title || "", e.appliedDate || "", e.deadlineDate || "", e.memo || "", e.url || snap.url || "", (e.updatedAt || "").slice(0, 10)].map(csvSafeCell).join(",");
  });
  const blob = new Blob(["\uFEFF" + [header.map(csvSafeCell).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `sejong-applications-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTrackerPipelineBar() {
  const bar = document.getElementById("tracker-pipeline-bar");
  if (!bar) return;
  const grade = document.getElementById("grade")?.value || "2";
  const entries = Object.values(getAppTracker()).filter((e) => e && e.status);
  const liveIds = new Set(allActivities.map((a) => a.id));
  const orphanCount = entries.filter((e) => !e.isManual && !liveIds.has(e.id)).length;

  const counts = Object.fromEntries(TRACK_STATUSES.map((st) => [st, 0]));
  entries.forEach((e) => { if (counts[e.status] !== undefined) counts[e.status]++; });

  const hasSeniorProgress = ["서류제출", "면접", "합격", "불합격"].some((st) => counts[st] > 0);
  const compact2nd = grade === "2" && !hasSeniorProgress;
  const shownStatuses = compact2nd ? ["관심", "지원예정", "보류"] : TRACK_STATUSES;

  const hintEl = document.getElementById("tracker-stage-hint");
  if (hintEl) {
    hintEl.textContent = compact2nd
      ? "2학년 탐색 모드: 지금 참여할 무료 실습·행사는 [지원예정]으로 챙기고, 신입 공고는 [🔭 2학년 JD 역산]으로 준비 과목을 뽑아보세요."
      : "상태·메모·마감일을 저장합니다. 크롤링에서 사라진 과거 공고나 수동 등록 공고도 불변 스냅샷으로 영구 조회됩니다.";
  }

  const chip = (key, label, cnt, cls = "") =>
    `<button type="button" class="pipe-chip ${cls} ${currentTrackerFilter === key ? "active" : ""}" data-filter="${escapeHTML(key)}" onclick="setTrackerFilter(this.dataset.filter)"><span>${label}</span><strong>${cnt}</strong></button>`;

  const chips = [
    chip("all", "전체 보기", getMergedActivities(false).length),
    chip("tracked", "📌 추적중", entries.length),
    ...shownStatuses.map((st) => chip(st, st, counts[st], `s-${st}`))
  ];
  if (orphanCount > 0) chips.push(chip("orphan", "📦 보관스냅샷", orphanCount));
  bar.innerHTML = chips.join("");
}

async function _fetchOptionalLocalSaramin(localPath, cacheBuster) {
  try {
    const res = await fetch(`${_safeLocalJsonPath(localPath)}?t=${cacheBuster}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.items)) return null;
    return data;
  } catch { return null; }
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
    const localItems = localSaramin ? localSaramin.items.filter((it) => it && it.id && !seenIds.has(it.id)) : [];

    allActivities = [...publicItems, ...localItems];
    schoolScanInfo = data.school_scan_info || "";
    schoolBoardUrl = data.school_board_url || schoolBoardUrl;

    const loadedLocal = !!localSaramin && localItems.length > 0;
    saraminMeta = {
      info: loadedLocal ? (localSaramin.saramin_info || `${localItems.length}건`) : (data.saramin_info || ""),
      count: loadedLocal ? localItems.length : (Number(data.saramin_count) || 0),
      attribution: (localSaramin?.saramin_attribution) || data.saramin_attribution || "Powered by 취업 사람인",
      url: safeUrl(localSaramin?.saramin_attribution_url || data.saramin_attribution_url) || "https://www.saramin.co.kr",
      loadedFromLocal: loadedLocal, splitMode: !!data.saramin_split
    };

    if (updatedEl) {
      const baseUpdated = data.updated_at || "방금 갱신";
      updatedEl.textContent = loadedLocal ? `${baseUpdated} + 🔒 로컬 사람인 ${localItems.length}건` : baseUpdated;
    }
    if (schoolStatusEl) {
      const parts = [];
      if (schoolScanInfo) parts.push("🏫 " + schoolScanInfo);
      if (loadedLocal) parts.push("🔒 사람인 로컬 피드: " + saraminMeta.info);
      else if (saraminMeta.info && saraminMeta.info !== "미설정" && saraminMeta.info !== "옵션 생략" && !saraminMeta.splitMode) parts.push("💼 사람인 API: " + saraminMeta.info);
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
  currentSourceType = type || "all";
  const sel = document.getElementById("src-filter-select");
  if (sel && sel.value !== currentSourceType) sel.value = currentSourceType;
  document.querySelectorAll("#source-tabs .filter-btn").forEach((b) => {
    b.classList.toggle("active", b === btn || b.id === `btn-src-${currentSourceType}`);
  });
  renderActivities();
}

function setTierFilter(tier) {
  currentTierFilter = tier || "all";
  const sel = document.getElementById("tier-filter-select");
  if (sel && sel.value !== currentTierFilter) sel.value = currentTierFilter;
  renderActivities();
}

function setScoreCutoff(val) {
  scoreCutoff = Number(val) || 70;
  setText("cutoff-val", `${scoreCutoff}점`);
  renderActivities();
}

function setActivityCategory(category) {
  currentActivityCategory = category || "전체";
  const sel = document.getElementById("cat-filter-select");
  if (sel && sel.value !== currentActivityCategory) sel.value = currentActivityCategory;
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
  if (typeof window.launchAiFromActivity === "function") { window.launchAiFromActivity(payload, "jd"); return; }
  switchTab("ai", document.getElementById("btn-tab-ai"));
  const input = document.getElementById("ai-user-input");
  if (input) { input.value = `[${payload.act.source}] ${payload.act.title}\n${payload.act.summary}`; input.focus(); }
}

function sendNewsToExplain(actId) {
  const payload = _buildActivityBridgePayload(actId);
  if (!payload) return;
  if (typeof window.launchAiFromActivity === "function") { window.launchAiFromActivity(payload, "explain"); return; }
  switchTab("ai", document.getElementById("btn-tab-ai"));
  const input = document.getElementById("ai-user-input");
  if (input) { input.value = `[2학년 눈높이 산업·뉴스 해설 요청]\n제목: ${payload.act.title}\n출처: ${payload.act.source}\n요약: ${payload.act.summary}`; input.focus(); }
}

function sendActivityToInterview(actId) {
  const payload = _buildActivityBridgePayload(actId);
  if (!payload) return;
  if (typeof window.launchAiFromActivity === "function") { window.launchAiFromActivity(payload, "interview"); return; }
  switchTab("ai", document.getElementById("btn-tab-ai"));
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
  }

  const tracker = getAppTracker();
  const pCtx = _buildPersonalFitContext();
  const keyword = (document.getElementById("activity-search")?.value || "").trim().toLowerCase();
  const isTrackingMode = currentTrackerFilter !== "all";
  const pool = getMergedActivities(isTrackingMode);

  const stageCounts = { all: pool.length, now_2nd: 0, future_jd: 0, school_notice: 0 };
  pool.forEach((a) => { const sf = inferStageFit(a); if (stageCounts[sf] !== undefined) stageCounts[sf]++; });
  const stLabels = {
    all: `📋 전체 (${stageCounts.all})`,
    now_2nd: `🎯 2학년 지금 도전 (${stageCounts.now_2nd})`,
    future_jd: `🔭 미래 JD 역산 (${stageCounts.future_jd})`,
    school_notice: `🏫 교내 필독 (${stageCounts.school_notice})`
  };
  document.querySelectorAll("#stage-mode-tabs .seg-btn").forEach((b) => {
    const k = b.dataset.stage;
    if (k && stLabels[k]) b.textContent = stLabels[k];
    b.classList.toggle("active", k === currentStageFitMode);
  });
  setText("stage-mode-badge", currentStageFitMode === "now_2nd" ? "🎯 2학년 참여 가능" : (currentStageFitMode === "future_jd" ? "🔭 2년 뒤 JD 역산" : (currentStageFitMode === "school_notice" ? "🏫 학사·ABEEK 필독" : `${pCtx.grade}학년 맞춤 허브`)));

  const officialCount = pool.filter((x) => (x.source_type || "official") === "official").length;
  const schoolCount = pool.filter((x) => x.source_type === "school").length;
  const saraminCount = pool.filter((x) => x.source_type === "saramin").length;
  const newsCount = pool.filter((x) => x.source_type === "news").length;

  const saraminBtn = document.getElementById("btn-src-saramin");
  const saraminOpt = document.getElementById("opt-src-saramin");
  if (saraminBtn) { saraminBtn.style.display = saraminCount > 0 ? "inline-flex" : "none"; saraminBtn.textContent = `사람인 (${saraminCount})`; }
  if (saraminOpt) { saraminOpt.style.display = saraminCount > 0 ? "block" : "none"; saraminOpt.textContent = `💼 사람인 채용 (${saraminCount})`; }
  if (currentSourceType === "saramin" && saraminCount === 0) currentSourceType = "all";

  const srcSel = document.getElementById("src-filter-select");
  if (srcSel) {
    const mapTxt = { all: `출처: 전체 (${pool.length})`, official: `🏢 공식·KANC·IDEC (${officialCount})`, school: `🏫 학교 게시판 (${schoolCount})`, saramin: `💼 사람인 채용 (${saraminCount})`, news: `📰 모집 뉴스 (${newsCount})` };
    Array.from(srcSel.options).forEach((o) => { if (mapTxt[o.value]) o.textContent = mapTxt[o.value]; });
    srcSel.value = currentSourceType;
  }

  setText("btn-src-all", `전체 (${pool.length})`);
  setText("btn-src-official", `공식 (${officialCount})`);
  setText("btn-src-school", `학교 (${schoolCount})`);
  setText("btn-src-news", `뉴스 (${newsCount})`);

  const enriched = pool.map((act) => {
    const stageFit = inferStageFit(act);
    const jobMatch = matchActivityToJob(act);
    const fit = computePersonalFitMeta(act, pCtx, jobMatch);
    const effectiveScore = usePersonalFitSort ? fit.personalScore : fit.baseScore;
    return { act, stageFit, jobMatch, fit, effectiveScore };
  });

  const baseFiltered = enriched.filter(({ act, stageFit }) => {
    const tr = tracker[act.id];
    const st = tr?.status || "";
    if (currentTrackerFilter === "tracked" && !st) return false;
    if (currentTrackerFilter === "orphan" && !act._isOrphanSnapshot) return false;
    if (isTrackingMode && currentTrackerFilter !== "tracked" && currentTrackerFilter !== "orphan" && st !== currentTrackerFilter) return false;
    if (!isTrackingMode && currentStageFitMode !== "all" && stageFit !== currentStageFitMode) return false;
    const sType = act.source_type || "official";
    const matchSource = currentSourceType === "all" || sType === currentSourceType;
    const matchCat = currentActivityCategory === "전체" || act.category === currentActivityCategory;
    const text = `${act.title} ${act.summary} ${act.source} ${act.match_reason || ""} ${tr?.memo || ""} ${(act.tags || []).join(" ")}`.toLowerCase();
    return matchSource && matchCat && (!keyword || text.includes(keyword));
  });

  if (usePersonalFitSort) {
    baseFiltered.sort((a, b) => (b.effectiveScore - a.effectiveScore) || (b.fit.baseScore - a.fit.baseScore));
  }

  const highCnt = baseFiltered.filter((x) => x.effectiveScore >= scoreCutoff).length;
  const exploreCnt = baseFiltered.length - highCnt;
  const tierSel = document.getElementById("tier-filter-select");
  if (tierSel) {
    Array.from(tierSel.options).forEach((o) => {
      if (o.value === "all") o.textContent = `등급: 전체 (${baseFiltered.length})`;
      else if (o.value === "high") o.textContent = `🔥 강력추천 ${scoreCutoff}+ (${highCnt})`;
      else if (o.value === "explore") o.textContent = `🗂️ 참고·탐색 <${scoreCutoff} (${exploreCnt})`;
    });
    tierSel.value = currentTierFilter;
  }

  const finalItems = isTrackingMode
    ? baseFiltered
    : baseFiltered.filter((x) => currentTierFilter === "all" || (currentTierFilter === "high" ? x.effectiveScore >= scoreCutoff : x.effectiveScore < scoreCutoff));

  const attrBox = document.getElementById("saramin-attr-box");
  if (attrBox) {
    const hasSaraminShown = finalItems.some((x) => x.act.source_type === "saramin");
    if (hasSaraminShown || currentSourceType === "saramin") {
      const scopeTag = saraminMeta.loadedFromLocal ? " · 🔒 로컬 전용 피드" : "";
      attrBox.style.display = "flex";
      attrBox.innerHTML = `<span>💼 사람인 Open API 연동 공고 포함 (직접고용 · 신입/경력무관 · 학사 필터${scopeTag})</span><a class="saramin-attr-link" href="${escapeHTML(saraminMeta.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(saraminMeta.attribution)} ↗</a>`;
    } else attrBox.style.display = "none";
  }

  if (!finalItems.length) {
    list.innerHTML = (currentSourceType === "school" && !isTrackingMode)
      ? `<div class="info-box"><strong>🏫 세종대 AI융합전자 공지사항 자동 감시 중</strong><br/>${escapeHTML(schoolScanInfo || "조건에 맞는 게시물이 없습니다.")}<div style="margin-top:10px;"><a class="activity-link school" href="${escapeHTML(safeUrl(schoolBoardUrl) || "#")}" target="_blank" rel="noopener noreferrer">학과 게시판 열기 ↗</a></div></div>`
      : `<p class="subtext">현재 필터 조건에 해당하는 공고가 없습니다.</p>`;
    return;
  }

  const metaMap = {
    official: { badge: "🏢 공식 포털", btn: "사이트 ↗" },
    school: { badge: "🏫 학과 공지", btn: "공지 ↗" },
    saramin: { badge: "💼 사람인", btn: "공고 ↗" },
    news: { badge: "📰 뉴스", btn: "원문 ↗" },
    manual: { badge: "📌 수동 등록", btn: "링크 ↗" }
  };
  const stageBadgeMap = {
    now_2nd: `<span class="tag green">🎯 2학년 도전</span>`,
    future_jd: `<span class="tag purple">🔭 미래 JD</span>`,
    school_notice: `<span class="tag red">🏫 교내 필독</span>`
  };

  list.innerHTML = finalItems.map(({ act, stageFit, jobMatch, fit, effectiveScore }) => {
    const sType = act.source_type || "official";
    const meta = metaMap[sType] || metaMap.official;
    const isHigh = effectiveScore >= scoreCutoff;
    const tr = tracker[act.id];
    const st = tr?.status || "";
    const linkHref = safeUrl(act.url);
    const deltaLabel = (usePersonalFitSort && fit.delta !== 0) ? ` (${fit.delta > 0 ? `+${fit.delta}` : fit.delta})` : "";
    const cr = jobMatch?.readiness;
    const starMatches = findMatchingStarDrafts(act, jobMatch, pCtx.starVault);
    const actionable = _isCareerActionableActivity(act);
    const is2ndFutureJd = pCtx.grade === "2" && stageFit === "future_jd";

    const readinessTag = (jobMatch && cr && cr.total > 0)
      ? `<span class="tag ${(cr.earned.length + cr.planned.length) >= Math.ceil(cr.total * 0.5) ? "green" : "neutral"}" title="${escapeHTML(jobMatch.job.title)}">📚 ${escapeHTML(jobMatch.job.category)} ${cr.earned.length}/${cr.total}</span>`
      : "";
    const starTag = starMatches.length
      ? `<span class="tag purple" title="${escapeHTML(starMatches.map((s) => s.headline).join(" / "))}">✍️ STAR ${starMatches.length}건</span>`
      : "";
    const fitLine = (usePersonalFitSort && fit.fitReasons.length)
      ? `<div style="font-size:0.75rem; color:var(--primary-dark); font-weight:700; margin-top:3px;">✨ 맞춤 가점: ${escapeHTML(fit.fitReasons.join(" · "))}${starMatches.length ? ` · 경험: ${escapeHTML(starMatches[0].headline.slice(0, 26))}` : ""}</div>`
      : (starMatches.length ? `<div style="font-size:0.75rem; color:var(--primary-dark); font-weight:700; margin-top:3px;">✍️ 추천 STAR: ${escapeHTML(starMatches.map((s) => s.headline.slice(0, 26)).join(" / "))}</div>` : "");

    return `
      <div class="activity-card type-${escapeHTML(sType)} ${isHigh ? "" : "is-explore"} ${st ? "is-tracked" : ""}">
        <div style="flex:1; min-width:250px;">
          <div class="tags" style="margin-top:0;">
            <span class="score-chip ${isHigh ? "high" : "explore"}">${isHigh ? "🔥" : "🗂️"} ${effectiveScore}점${escapeHTML(deltaLabel)}</span>
            ${stageBadgeMap[stageFit] || ""}
            <span class="src-badge ${escapeHTML(sType)}">${meta.badge}</span>
            ${act._isOrphanSnapshot ? `<span class="tag orange">📦 스냅샷</span>` : ""}
            ${(act.tags || []).includes("25핵심") ? `<span class="tag red">🚨 25핵심</span>` : ""}
            <span class="tag neutral">${escapeHTML(act.source)}</span>
            <span class="tag orange">${escapeHTML(act.deadline)}</span>
            ${readinessTag}${starTag}
            ${st ? `<span class="tag purple">📌 ${escapeHTML(st)}</span>` : ""}
          </div>
          <div style="font-weight:800; font-size:0.98rem; margin:4px 0; color:var(--text);">${escapeHTML(act.title)}</div>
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
          <div class="activity-action-subrow">
            <button type="button" class="btn-sub" data-id="${escapeHTML(act.id)}" onclick="openTrackModal(this.dataset.id)" style="padding:5px 8px; font-size:0.75rem;">📝 메모</button>
            ${linkHref ? `<a class="activity-link ${escapeHTML(sType)}" href="${escapeHTML(linkHref)}" target="_blank" rel="noopener noreferrer">${meta.btn}</a>` : ""}
          </div>
          <div class="activity-action-subrow">
            <button type="button" class="btn-sub ${is2ndFutureJd ? "btn-preset" : ""}" data-id="${escapeHTML(act.id)}" onclick="sendActivityToAi(this.dataset.id)" style="padding:5px 8px; font-size:0.75rem;">${is2ndFutureJd ? "🔭 JD역산" : "🤖 AI분석"}</button>
            ${sType === "news" ? `<button type="button" class="btn-sub" data-id="${escapeHTML(act.id)}" onclick="sendNewsToExplain(this.dataset.id)" style="padding:5px 8px; font-size:0.75rem;">💡 2학년해설</button>` : ""}
            ${actionable && pCtx.grade !== "2" && sType !== "news" ? `<button type="button" class="btn-sub btn-preset" data-id="${escapeHTML(act.id)}" onclick="sendActivityToInterview(this.dataset.id)" style="padding:5px 8px; font-size:0.75rem;">🎯 면접</button>` : ""}
          </div>
        </div>
      </div>`;
  }).join("");
}