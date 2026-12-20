// ==========================================================
// 🛠️ Career & Academic OS (v8.0) 공통 유틸 · 통합 내비게이션
// ==========================================================

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// AI 모듈 공용 별칭
const esc = escapeHTML;

function safeUrl(url = "") {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") ? parsed.href : "";
  } catch {
    return "";
  }
}

function csvSafeCell(value) {
  let s = String(value ?? "").replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function notifyAiContextUpdated() {
  if (typeof window.refreshAiStudioContext === "function") window.refreshAiStudioContext();
  if (typeof window.renderTab1KpiBar === "function") window.renderTab1KpiBar();
  if (typeof window.renderOnboardingGuide === "function") window.renderOnboardingGuide();
  if (typeof window.refreshProfileHeaderSummary === "function") window.refreshProfileHeaderSummary();
}

function openProfileModal() {
  const m = document.getElementById("profile-modal");
  if (m) m.style.display = "flex";
}

function closeProfileModal() {
  const m = document.getElementById("profile-modal");
  if (m) m.style.display = "none";
}

function switchTab(tabName, btn) {
  // 구버전 'roadmap' 탭 호출 하위 호환
  let targetTab = tabName;
  let forceOsSub = "";
  if (tabName === "roadmap") {
    targetTab = "os";
    forceOsSub = "roadmap";
  }

  document.querySelectorAll(".tab-content").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById("tab-" + targetTab)?.classList.add("active");
  const resolvedBtn = btn || document.getElementById("btn-tab-" + targetTab);
  if (resolvedBtn) resolvedBtn.classList.add("active");

  if (targetTab !== "ai" && typeof window.stopMockInterviewVoice === "function") {
    window.stopMockInterviewVoice();
  }
  if (forceOsSub) switchOsSubTab(forceOsSub);
  if (targetTab === "os") {
    if (typeof window.renderTab1KpiBar === "function") window.renderTab1KpiBar();
    if (typeof window.renderOnboardingGuide === "function") window.renderOnboardingGuide();
  }
  if (targetTab === "explore" && typeof window.refreshProfileHeaderSummary === "function") {
    window.refreshProfileHeaderSummary();
  }
  if (targetTab === "ai") notifyAiContextUpdated();
  if (targetTab === "academy" && typeof renderSimulator === "function") renderSimulator();
}

function switchOsSubTab(subName, btn) {
  const sub = subName === "roadmap" ? "roadmap" : "compass";
  document.querySelectorAll("#tab-os .os-sub-panel").forEach((el) => {
    el.classList.remove("active");
    el.style.display = "none";
  });
  const target = document.getElementById("os-sub-" + sub);
  if (target) {
    target.classList.add("active");
    target.style.display = "block";
  }
  document.querySelectorAll("#os-todo-tabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b === btn || b.dataset.osSub === sub);
  });
}

function switchExploreSubTab(subName, btn) {
  const valid = ["diag", "jobs", "compare", "labs"];
  const sub = valid.includes(subName) ? subName : "diag";
  document.querySelectorAll("#tab-explore .exp-subtab-content").forEach((el) => {
    el.classList.remove("active");
    el.style.display = "none";
  });
  const target = document.getElementById("subtab-exp-" + sub);
  if (target) {
    target.classList.add("active");
    target.style.display = "block";
  }
  document.querySelectorAll("#explore-subtabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b === btn || b.dataset.expSub === sub);
  });
}

function switchSubTab(subName, btn) {
  // 구버전 academy:labs / compare / jobs 하위 호환 -> explore 탭으로 자동 라우팅
  if (subName === "labs" || subName === "compare" || subName === "jobs") {
    switchTab("explore");
    switchExploreSubTab(subName);
    return;
  }
  const sub = ["grad", "courses", "simulator"].includes(subName) ? subName : "grad";
  document.querySelectorAll("#tab-academy .subtab-content").forEach((el) => {
    el.classList.remove("active");
    el.style.display = "none";
  });
  const target = document.getElementById("subtab-" + sub);
  if (target) {
    target.classList.add("active");
    target.style.display = "block";
  }
  document.querySelectorAll("#academy-subtabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b === btn || b.dataset.acSub === sub);
  });
  if (sub === "simulator" && typeof renderSimulator === "function") renderSimulator();
}

function navigateToAppSection(tabName, subTabName = "", opts = {}) {
  if (!tabName) return;
  let targetTab = tabName;
  let targetSub = subTabName;

  if (tabName === "roadmap") {
    targetTab = "os";
    targetSub = "roadmap";
  } else if (tabName === "academy" && ["labs", "compare", "jobs", "diag"].includes(subTabName)) {
    targetTab = "explore";
  } else if (opts.courseFilter && tabName === "academy") {
    targetSub = "courses";
  }

  switchTab(targetTab);

  if (targetTab === "os" && targetSub) {
    switchOsSubTab(targetSub);
  } else if (targetTab === "explore" && targetSub) {
    switchExploreSubTab(targetSub);
  } else if (targetTab === "academy" && targetSub) {
    switchSubTab(targetSub);
  }

  if (opts.labSearch !== undefined) {
    switchTab("explore");
    switchExploreSubTab("labs");
    const el = document.getElementById("lab-search");
    if (el) {
      el.value = opts.labSearch;
      const allBtn = document.getElementById("btn-lab-all");
      if (typeof filterLabs === "function") filterLabs("all", allBtn);
      else if (typeof renderLabs === "function") renderLabs();
    }
  }
  if (opts.courseFilter && typeof setCourseFilter === "function") {
    const fBtn = Array.from(document.querySelectorAll("#course-filters .filter-btn"))
      .find((b) => (b.getAttribute("onclick") || "").includes(`'${opts.courseFilter}'`));
    setCourseFilter(opts.courseFilter, fBtn || null);
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}