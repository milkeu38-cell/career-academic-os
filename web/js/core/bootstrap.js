// ==========================================================
// 🚀 Sejong Career OS (v8.0) 통합 컨텍스트 & 앱 부트스트랩
//  - 모든 모듈 로드 완료 후 단일 진입점에서 결정론적으로 초기화
//  - 초기화 종료 시 Storage Dirty-State 추적 & 전역 ESC 모달 닫기 활성화
// ==========================================================

window.getCareerOsContext = function () {
  const s = typeof computeAcademicStats === "function" ? computeAcademicStats() : null;
  const archive = readJson(KEYS.archive, []);
  const ddays = readJson(KEYS.dday, []);
  const bmIds = readJson(KEYS.labBookmarks, []);
  const bookmarkedLabs = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).filter((l) => bmIds.includes(l.id));
  const trackedApps = typeof getAppTracker === "function"
    ? Object.values(getAppTracker()).filter((e) => e && e.status)
    : [];
  const starVault = readJson(KEYS.starVault, []);
  const backupMeta = typeof getBackupMeta === "function" ? getBackupMeta() : null;

  return {
    takenCourses: s ? s.takenCourses : [],
    plannedCourses: s ? s.plannedCourses : [],
    archive,
    ddays,
    bookmarkedLabs,
    trackedApplications: trackedApps,
    starDraftCount: Array.isArray(starVault) ? starVault.length : 0,
    backupMeta,
    semesterPlan: s ? { maxCredits: s.simCfg.maxCredits, overrideCount: Object.keys(s.simCfg.overrides || {}).length } : null,
    academic: s ? {
      abeekMode: "keep",
      overallGpa: s.overallGpa,
      majorGpa: s.majorGpa,
      totalCreditsEarned: s.totalEarned,
      totalCreditsWithPlan: s.totalWithPlan,
      genAreaEarned: s.genAreaEarned,
      genAreaWithPlan: s.genAreaWithPlan,
      designEarned: s.designEarned,
      designWithPlan: s.designWithPlan,
      elementCountWithPlan: s.elemActiveCount,
      labCountEarned: s.labEarned,
      labCountWithPlan: s.labWithPlan,
      alertCount: s.dangerAlerts.length,
      alertSummaries: [...s.dangerAlerts, ...s.warnAlerts],
      commonEarned: s.commonEarned,
      balanceEarned: s.balanceEarned,
      balanceAreasEarnedCount: s.balanceAreasEarnedCount,
      balanceAreasActiveCount: s.balanceAreasActiveCount,
      basicLibEarned: s.basicLibEarned,
      libEarned: s.libEarned,
      libWithPlan: s.libWithPlan,
      majorBasicEarned: s.majorBasicEarned,
      majorReqEarned: s.majorReqEarned,
      majorReqWithPlan: s.majorReqWithPlan,
      majorReqOverflowEarned: s.majorReqOverflowEarned,
      majorElecEarned: s.majorElecEarned,
      majorElecWithPlan: s.majorElecWithPlan,
      abeekGeEarned: s.abeekGeEarned,
      abeekGeWithPlan: s.abeekGeWithPlan,
      abeekMscEarned: s.abeekMscEarned,
      abeekMscWithPlan: s.abeekMscWithPlan,
      abeekMajorEarned: s.abeekMajorEarned,
      abeekMajorWithPlan: s.abeekMajorWithPlan,
      certPassedCount: s.certPassedCount,
      classicPassed: s.classicPassed,
      classicTotal: s.classicTotal,
      certEng: s.meta.certEng,
      certSw: s.meta.certSw,
      hw11EarnedCount: s.hw11EarnedCount,
      hw11ActiveCount: s.hw11ActiveCount
    } : null
  };
};

window.addEventListener("DOMContentLoaded", () => {
  migrateLegacyCourseData();
  if (typeof initOfficialDdays === "function") initOfficialDdays();
  loadProfile();
  loadAcademicMeta();
  renderDdays();
  renderArchive();
  runDiagnosis();
  renderCourses();
  renderSimulator();
  renderLabs();
  initCompanyCompare();
  renderExplore("all");
  loadActivities();
  renderRoadmap();

  if (typeof refreshProfileHeaderSummary === "function") refreshProfileHeaderSummary();
  if (typeof renderOnboardingGuide === "function") renderOnboardingGuide();

  loadApiKey();
  initAiStudioSelectors();
  refreshAiProfilePreview();
  refreshStarArchiveDropdown();
  renderStarVault();
  renderAiHistory();

  document.querySelectorAll(".profile-field").forEach((el) => {
    el.addEventListener("change", () => {
      runDiagnosis();
      if (typeof refreshProfileHeaderSummary === "function") refreshProfileHeaderSummary();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop").forEach((m) => {
        if (m.style.display === "flex") m.style.display = "none";
      });
    }
  });

  document.getElementById("btn-tab-ai")?.addEventListener("click", () => {
    refreshAiProfilePreview();
    refreshStarArchiveDropdown();
    renderStarVault();
  });

  if (typeof markStorageBootReady === "function") markStorageBootReady();
});