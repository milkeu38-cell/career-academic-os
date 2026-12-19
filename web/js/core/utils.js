// ==========================================================
// 🛠️ Career & Academic OS (v7.4) 공통 유틸 & 내비게이션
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
  if (typeof window.refreshAiStudioContext === "function") {
    window.refreshAiStudioContext();
  }
  if (typeof window.renderTab1KpiBar === "function") {
    window.renderTab1KpiBar();
  }
}

function switchTab(tabName, btn) {
  document.querySelectorAll(".tab-content").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById("tab-" + tabName)?.classList.add("active");
  if (btn) btn.classList.add("active");
  if (tabName !== "ai" && typeof window.stopMockInterviewVoice === "function") {
    window.stopMockInterviewVoice();
  }
  if (tabName === "os" && typeof window.renderTab1KpiBar === "function") {
    window.renderTab1KpiBar();
  }
  if (tabName === "ai") notifyAiContextUpdated();
  if (tabName === "academy" && typeof renderSimulator === "function") renderSimulator();
}

function switchSubTab(subName, btn) {
  document.querySelectorAll(".subtab-content").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll("#academy-subtabs .source-tab-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById("subtab-" + subName)?.classList.add("active");
  if (btn) btn.classList.add("active");
  if (subName === "simulator" && typeof renderSimulator === "function") renderSimulator();
}