// ==========================================================
// 💾 Sejong Career OS (v7.1) Storage 계층
//  - localStorage 키 중앙 관리 (API 키는 백업/복원에서 절대 제외)
//  - JSON 안전 입출력 및 구버전 과목 데이터 마이그레이션
// ==========================================================

const KEYS = {
  profile: "sejong_career_profile_v1",
  checklist: "sejong_career_checklist_v1",
  customRoadmap: "sejong_career_custom_roadmap_v1",
  archive: "sejong_career_archive_v1",
  dday: "sejong_career_dday_v1",
  takenCourses: "sejong_career_taken_courses_v1",
  customCourses: "sejong_career_custom_courses_v1",
  courseGrades: "sejong_career_course_grades_v1",
  academicMeta: "sejong_career_academic_meta_v1",
  labBookmarks: "sejong_career_lab_bookmarks_v1",
  appTracker: "sejong_career_app_tracker_v1",
  simConfig: "sejong_career_semester_overrides_v1",
  starVault: "sejong_career_star_vault_v1"
};

const API_KEY_STORAGE = "sejong_gemini_api_key_v1";
const AI_HISTORY_STORAGE = "sejong_ai_history_v1";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    alert("브라우저 저장공간(localStorage) 한도에 도달했습니다. 불필요한 AI 히스토리를 비우거나 백업 후 정리해 주세요.");
    return false;
  }
}

function exportCareerData() {
  const backup = {
    app: "SejongCareerOS",
    version: "7.1",
    exported_at: new Date().toISOString(),
    data: {}
  };
  Object.values(KEYS).forEach((k) => {
    if (k === API_KEY_STORAGE) return;
    const val = localStorage.getItem(k);
    if (val !== null) backup.data[k] = val;
  });
  const aiHist = localStorage.getItem(AI_HISTORY_STORAGE);
  if (aiHist) backup.data[AI_HISTORY_STORAGE] = aiHist;

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sejong-career-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importCareerData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.data || typeof parsed.data !== "object") throw new Error("잘못된 백업 파일");
      Object.entries(parsed.data).forEach(([k, v]) => {
        if (k === API_KEY_STORAGE) return;
        if (typeof v === "string") localStorage.setItem(k, v);
      });
      alert("백업 데이터 복원이 완료되었습니다. 화면을 새로고침합니다.");
      location.reload();
    } catch {
      alert("복원 실패: 올바른 Sejong Career OS 백업 JSON 파일인지 확인해 주세요.");
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function migrateLegacyCourseData() {
  const existing = readJson(KEYS.courseGrades, null);
  const legacy = readJson(KEYS.takenCourses, []);
  if (existing === null && Array.isArray(legacy) && legacy.length) {
    const migrated = {};
    legacy.forEach((id) => { migrated[id] = "P"; });
    writeJson(KEYS.courseGrades, migrated);
  }
}