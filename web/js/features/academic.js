// ==========================================================
// Career & Academic OS (v8.0) 학사·ABEEK 듀얼 계산 · 재수강 ROI · 과목 검색/브리지 · 퀵캡처 린터
//  - 과목명/학수번호 검색 · 1학년 이수완료 접기 · 상단 미니 학점 요약 바
//  - 브리지 드로어 및 재수강 ROI <details> 열림 상태 보존 · AI 튜터 data-mode 연동
// ==========================================================

const GRADE_POINTS = { "A+": 4.5, "A0": 4.0, "B+": 3.5, "B0": 3.0, "C+": 2.5, "C0": 2.0, "D+": 1.5, "D0": 1.0, "F": 0.0 };
const GRADE_OPTIONS = [
  { val: "", label: "미이수" }, { val: "PLAN", label: "📅 수강예정" },
  { val: "A+", label: "A+ (4.5)" }, { val: "A0", label: "A0 (4.0)" },
  { val: "B+", label: "B+ (3.5)" }, { val: "B0", label: "B0 (3.0)" },
  { val: "C+", label: "C+ (2.5)" }, { val: "C0", label: "C0 (2.0)" },
  { val: "D+", label: "D+ (1.5)" }, { val: "D0", label: "D0 (1.0)" },
  { val: "P", label: "P (이수)" }, { val: "F", label: "F (미취득)" }
];
const HW11_MAJOR_REQ_IDS = ["m-21-elec", "m-22-pe", "m-22-d1", "m-22-sig", "m-31-ec1", "m-31-semi", "m-31-em1", "m-31-comm", "m-31-dcomm", "m-32-opto", "m-32-dcomm2"];
const SIM_SEMESTERS = ["2학년 1학기", "2학년 2학기", "계절학기", "3학년 1학기", "3학년 2학기", "4학년 1학기", "4학년 2학기"];
const SEM_RANK = {
  "1학년 1학기": 1, "1학년 2학기": 2, "2학년 1학기": 3,
  "2~4학년 공통필수": 3.4, "2~4학년 균형·전문교양": 3.5,
  "2학년 2학기": 4, "계절학기": 4.5,
  "3학년 1학기": 5, "3학년 2학기": 6, "4학년 1학기": 7, "4학년 2학기": 8
};
const BALANCE_AREA_LABELS = { history: "역사와 사상", economy: "경제와 사회", culture: "문화와 예술", fusion: "융합과 창의" };
const DEFAULT_ACADEMIC_META = { extraCredits: 0, classic: { west: 0, east: 0, lit: 0, sci: 0 }, certEng: false, certSw: false };
const COURSE_CAPTURE_TOOLS = [
  "오실로스코프", "함수발생기", "멀티미터(DMM)", "파워서플라이",
  "납땜/PCB", "PSpice/LTSpice", "MATLAB", "LabVIEW",
  "스펙트럼/VNA", "클린룸/공정장비", "SEM/계측현미경", "PLC/자동제어",
  "Excel/SPC", "Minitab/JMP", "8D/품질보고서", "PPT/기술발표"
];

let currentCourseFilter = "all";
const retakeSimState = { targetPt: 4.0, selectedIds: new Set() };

const isGradeEarned = (g) => !!g && g !== "PLAN" && g !== "F";
const isGradeActive = (g) => isGradeEarned(g) || g === "PLAN";
const calcGpaPct = (gpa) => Number.isFinite(gpa) && gpa > 0 ? ((gpa * 10) + 55).toFixed(1) : "0.0";

function getCourseGradesMap() {
  const map = readJson(KEYS.courseGrades, {});
  return map && typeof map === "object" && !Array.isArray(map) ? map : {};
}

function saveCourseGradesMap(map) {
  writeJson(KEYS.courseGrades, map);
  writeJson(KEYS.takenCourses, Object.entries(map).filter(([, g]) => isGradeEarned(g)).map(([id]) => id));
}

function getSimConfig() {
  const saved = readJson(KEYS.simConfig, null);
  const mc = Number(saved?.maxCredits);
  return {
    maxCredits: [15, 18, 19, 21].includes(mc) ? mc : 18,
    overrides: (saved?.overrides && typeof saved.overrides === "object" && !Array.isArray(saved.overrides)) ? saved.overrides : {}
  };
}

function saveSimConfigObj(cfg) { writeJson(KEYS.simConfig, cfg); }
function getEffectiveSem(course, simCfg = null) { return (simCfg || getSimConfig()).overrides[course.id] || course.sem; }

function applyYear1Preset() {
  if (typeof YEAR1_COMPLETED_PRESET_IDS === "undefined") return;
  const map = getCourseGradesMap();
  let added = 0;
  YEAR1_COMPLETED_PRESET_IDS.forEach((id) => { if (!map[id]) { map[id] = "P"; added++; } });
  if (!added) {
    alert(`이미 1학년 표준 필수 ${YEAR1_COMPLETED_PRESET_IDS.length}과목(33학점)이 입력되어 있습니다.\n(대학영어·창업과기업가정신1·취창업과진로설계 제외)`);
    return;
  }
  saveCourseGradesMap(map);
  renderCourses();
  if (typeof renderSimulator === "function") renderSimulator();
  notifyAiContextUpdated();
  alert(`1학년 표준 필수 ${added}과목을 'P (이수)'로 반영했습니다.`);
}

function getAcademicMeta() {
  const saved = readJson(KEYS.academicMeta, null);
  return { ...DEFAULT_ACADEMIC_META, ...(saved || {}), classic: { ...DEFAULT_ACADEMIC_META.classic, ...(saved?.classic || {}) } };
}

function loadAcademicMeta() {
  const m = getAcademicMeta();
  const sv = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const sc = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
  sv("extra-credits", m.extraCredits);
  sv("cls-west", m.classic.west); sv("cls-east", m.classic.east); sv("cls-lit", m.classic.lit); sv("cls-sci", m.classic.sci);
  sc("cert-eng", m.certEng); sc("cert-sw", m.certSw);
}

function saveAcademicMeta() {
  writeJson(KEYS.academicMeta, {
    extraCredits: Math.max(0, parseInt(document.getElementById("extra-credits")?.value, 10) || 0),
    classic: {
      west: Math.max(0, parseInt(document.getElementById("cls-west")?.value, 10) || 0),
      east: Math.max(0, parseInt(document.getElementById("cls-east")?.value, 10) || 0),
      lit: Math.max(0, parseInt(document.getElementById("cls-lit")?.value, 10) || 0),
      sci: Math.max(0, parseInt(document.getElementById("cls-sci")?.value, 10) || 0)
    },
    certEng: !!document.getElementById("cert-eng")?.checked,
    certSw: !!document.getElementById("cert-sw")?.checked
  });
  renderCourses();
  if (typeof renderSimulator === "function") renderSimulator();
  notifyAiContextUpdated();
}

function normalizeCustomCourse(c) {
  const academicType = c.academicType || (c.cat === "ge" ? "balance" : (c.cat === "msc" ? "majorBasic" : "majorElec"));
  const isGeFlag = !!(c.isAbeekGeSel || c.isAbeekGeReq);
  const abeekCat = c.abeekCat || (
    (academicType === "basicLib" || academicType === "majorBasic") ? "msc"
      : (academicType === "balance" || academicType === "common") ? (isGeFlag ? "ge" : "none")
      : academicType === "freeElec" ? "none" : "major"
  );
  const sem = c.sem || c.semester || "3학년 1학기";
  const normalized = {
    id: c.id || ("cc-" + Date.now()), code: c.code || "", sem,
    name: c.name || "사용자 등록 과목",
    cat: c.cat || (abeekCat === "none" ? "common" : abeekCat), academicType, balanceArea: c.balanceArea || null, abeekCat,
    isAbeekGeSel: academicType === "balance" && !!c.isAbeekGeSel,
    isAbeekGeReq: academicType === "common" && !!c.isAbeekGeReq,
    credits: Number(c.credits) || 3, isGenArea: !!c.isGenArea, isLab: !!c.isLab,
    designStep: c.designStep || 0, designCredits: c.designCredits || 0,
    priority: c.priority || "rec", coding: c.coding || "낮음", tracks: c.tracks || ["사용자 추가"],
    prereqIds: Array.isArray(c.prereqIds) ? c.prereqIds : [], tip: c.tip || "사용자 직접 추가 과목", custom: true
  };
  normalized.openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(normalized) : "both";
  normalized.mathLoad = typeof getCourseMathLoad === "function" ? getCourseMathLoad(normalized) : "low";
  return normalized;
}

function getAllCourses() { return [...COURSES_25, ...readJson(KEYS.customCourses, []).map(normalizeCustomCourse)]; }

function setCourseFilter(filter, btn) {
  currentCourseFilter = filter;
  document.querySelectorAll("#course-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderCourses();
}

function setCourseGrade(courseId, gradeVal) {
  const map = getCourseGradesMap();
  if (!gradeVal) delete map[courseId]; else map[courseId] = gradeVal;
  saveCourseGradesMap(map);
  renderCourses();
  if (typeof renderSimulator === "function") renderSimulator();
  notifyAiContextUpdated();
}

function addCustomCourse() {
  const sem = document.getElementById("cc-sem")?.value || "2학년 1학기";
  const academicType = document.getElementById("cc-type")?.value || "freeElec";
  const name = (document.getElementById("cc-name")?.value || "").trim();
  const credits = Math.max(1, Math.min(15, parseInt(document.getElementById("cc-credits")?.value, 10) || 3));
  if (!name) { alert("추가할 과목명을 입력해 주세요."); return; }
  const abeekMap = { freeElec: "none", common: "none", balance: "none", basicLib: "msc", majorBasic: "msc", majorReq: "major", majorElec: "major" };
  const isLibOrFree = academicType === "common" || academicType === "balance" || academicType === "freeElec";
  const tipText = academicType === "freeElec" ? "사용자 직접 등록 (교선/자선 — 총학점·전체GPA만 합산)" : "사용자 직접 등록 과목";
  const list = readJson(KEYS.customCourses, []);
  list.push({
    id: "cc-" + Date.now(), sem, academicType, abeekCat: abeekMap[academicType] || "major",
    cat: (academicType === "basicLib" || academicType === "majorBasic") ? "msc" : (isLibOrFree ? "ge" : "major"),
    name, credits, priority: "rec", coding: "없음", tracks: ["사용자 추가"], prereqIds: [], tip: tipText, custom: true
  });
  writeJson(KEYS.customCourses, list);
  document.getElementById("cc-name").value = "";
  renderCourses();
  if (typeof renderSimulator === "function") renderSimulator();
  notifyAiContextUpdated();
}

function deleteCustomCourse(id) {
  writeJson(KEYS.customCourses, readJson(KEYS.customCourses, []).filter((c) => c.id !== id));
  const map = getCourseGradesMap(); delete map[id]; saveCourseGradesMap(map);
  const cfg = getSimConfig(); delete cfg.overrides[id]; saveSimConfigObj(cfg);
  renderCourses();
  if (typeof renderSimulator === "function") renderSimulator();
  notifyAiContextUpdated();
}

function askAiAboutCourse(courseId) {
  const course = getAllCourses().find((c) => c.id === courseId);
  if (!course) return;
  const shortName = course.name.split(" [")[0];
  const br = typeof getCourseCareerBridge === "function" ? getCourseCareerBridge(courseId) : null;
  switchTab("ai", document.getElementById("btn-tab-ai"));
  const courseBtn = document.querySelector('#ai-mode-tabs [data-mode="course"]');
  if (typeof setAiMode === "function") setAiMode("course", courseBtn);
  const input = document.getElementById("ai-user-input");
  if (input) {
    input.value = `[2학년 전공 브리지 튜터 요청] "${shortName}" 과목을 막 배우려는 문과 성향·저수학 지향 전자공학과 학생이야.\n1) 복잡한 수식 유도 대신, 이 과목의 핵심 원리 3가지를 비유로 쉽게 설명해 줘.\n2) 실제 기술영업(TSE)·FAE·고객품질(CQE)·장비CS·공정 현장에서 이 개념이 언제 쓰이는지 알려줘.\n3) 시험/학점 방어와 포트폴리오 기록을 위해 어떤 개념·실험에 집중해야 할지 알려줘.${br?.interviewQ?.length ? `\n(참고 단골 질문: ${br.interviewQ[0]})` : ""}`;
    input.focus();
    input.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function updateCourseCaptureLint() {
  const box = document.getElementById("cap-lint-box");
  if (!box || typeof window.lintEngineeringText !== "function") return;
  const title = document.getElementById("cap-title-in")?.value || "";
  const detail = document.getElementById("cap-detail-in")?.value || "";
  const tools = Array.from(document.querySelectorAll("#cap-tools-group .cap-tool-cb:checked")).map((cb) => cb.value);
  const lint = window.lintEngineeringText(`${title} ${detail}`, tools);
  box.className = `lint-feedback-box ${lint.score >= 70 ? "good" : (lint.score >= 45 ? "" : "warn")}`;
  box.innerHTML = `<strong>📏 실시간 엔지니어링 정량도: ${lint.score} / 100점</strong> ` +
    `(수치 ${lint.hasMetric ? "✅" : "⬜"} · 툴/계측기 ${lint.hasTool ? "✅" : "⬜"} · 인과/해결 ${lint.hasCause ? "✅" : "⬜"})` +
    (lint.tips.length ? `<div style="margin-top:3px;">💡 ${escapeHTML(lint.tips.join(" / "))}</div>` : `<div style="margin-top:3px;">✅ 수치·툴·원인분석이 모두 담긴 우수한 포트폴리오 문장입니다!</div>`);
}

function ensureCourseCaptureModal() {
  let modal = document.getElementById("course-capture-modal");
  if (modal) return modal;
  modal = document.createElement("div");
  modal.id = "course-capture-modal";
  modal.className = "modal-backdrop";
  modal.style.display = "none";
  modal.onclick = function (e) { if (e.target === modal) closeCourseCaptureModal(); };
  modal.innerHTML = `
    <div class="modal-card">
      <div class="card-head" style="margin-bottom:8px;">
        <h2 id="cap-modal-title">📝 과목 실습 · 프로젝트 30초 포트폴리오 기록</h2>
        <button type="button" class="btn-del" onclick="closeCourseCaptureModal()" style="font-size:1.1rem;">✕</button>
      </div>
      <input type="hidden" id="cap-course-id" />
      <div id="cap-course-meta" class="info-box" style="margin:0 0 10px; font-size:0.82rem;"></div>
      <div class="grid-2">
        <div class="form-group">
          <label for="cap-cat-in">포트폴리오 분류</label>
          <select id="cap-cat-in">
            <option value="전공실험/프로젝트">전공실험/프로젝트</option>
            <option value="공정/장비실습">공정/장비실습</option>
            <option value="학부연구생/인턴">학부연구생/인턴</option>
            <option value="공모전/대외활동">공모전/대외활동</option>
          </select>
        </div>
        <div class="form-group">
          <label for="cap-date-in">이수 시기</label>
          <input type="text" id="cap-date-in" placeholder="예: 2027-1" />
        </div>
      </div>
      <div class="form-group">
        <label for="cap-title-in">경험 · 실습 제목 *</label>
        <input type="text" id="cap-title-in" oninput="updateCourseCaptureLint()" placeholder="예: 전기회로실험 OP-Amp 필터 노이즈 분석" />
      </div>
      <div class="form-group">
        <label>사용 계측기 · 실무 툴 체크 (1-Page CV · 정량도 자동 반영)</label>
        <div id="cap-tools-group" class="check-group" style="gap:6px;">
          ${COURSE_CAPTURE_TOOLS.map((t) => `<label class="check-item" style="font-size:0.76rem; padding:4px 8px;"><input type="checkbox" class="cap-tool-cb" value="${escapeHTML(t)}" onchange="updateCourseCaptureLint()" /> ${escapeHTML(t)}</label>`).join("")}
        </div>
      </div>
      <div class="form-group">
        <label for="cap-detail-in">핵심 문제 · 검증 행동 &amp; 정량 결과 (1~2줄)</label>
        <textarea id="cap-detail-in" class="ai-textarea" style="min-height:85px;" oninput="updateCourseCaptureLint()" placeholder="예: 오실로스코프로 출력 리플 파형을 역추적해 접지 불량 규명, 목표 주파수 대역 오차 5% 이내 확보"></textarea>
        <div id="cap-lint-box" class="lint-feedback-box"></div>
      </div>
      <div class="ai-action-row">
        <button type="button" class="btn-primary" onclick="saveCourseCapture(false)">💾 아카이브에 저장</button>
        <button type="button" class="btn-sub btn-preset" onclick="saveCourseCapture(true)">✨ 저장 후 STAR 변환 ↗</button>
        <button type="button" class="btn-sub" onclick="closeCourseCaptureModal()">닫기</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  return modal;
}

function openCourseCaptureModal(courseId) {
  const course = getAllCourses().find((c) => c.id === courseId);
  if (!course) return;
  const modal = ensureCourseCaptureModal();
  const grades = getCourseGradesMap();
  const g = grades[courseId] || "";
  const shortName = course.name.split(" [")[0].split(" (")[0];
  const now = new Date();
  const defaultTerm = `${now.getFullYear()}-${now.getMonth() + 1 <= 6 ? "1" : "2"}`;

  document.getElementById("cap-course-id").value = course.id;
  document.getElementById("cap-course-meta").innerHTML = `<strong>${escapeHTML(shortName)}</strong> (${escapeHTML(getEffectiveSem(course))} · 성적 <strong>${escapeHTML(g || "이수")}</strong>)<br/><small>${escapeHTML(course.tip || "")}</small>`;
  document.getElementById("cap-cat-in").value = (shortName.includes("공정") || shortName.includes("광학")) ? "공정/장비실습" : "전공실험/프로젝트";
  document.getElementById("cap-date-in").value = defaultTerm;
  document.getElementById("cap-title-in").value = `[${shortName}] 핵심 실험·프로젝트 기록`;
  document.getElementById("cap-detail-in").value = "";
  modal.querySelectorAll(".cap-tool-cb").forEach((cb) => { cb.checked = false; });

  modal.style.display = "flex";
  updateCourseCaptureLint();
  document.getElementById("cap-detail-in")?.focus();
}

function closeCourseCaptureModal() {
  const modal = document.getElementById("course-capture-modal");
  if (modal) modal.style.display = "none";
}

function saveCourseCapture(goToStar = false) {
  const courseId = document.getElementById("cap-course-id")?.value || "";
  const category = document.getElementById("cap-cat-in")?.value || "전공실험/프로젝트";
  const date = (document.getElementById("cap-date-in")?.value || "").trim() || "이수완료";
  const title = (document.getElementById("cap-title-in")?.value || "").trim();
  const rawDetail = (document.getElementById("cap-detail-in")?.value || "").trim();
  if (!title) { alert("경험/실습 제목을 입력해 주세요."); return; }

  const tools = Array.from(document.querySelectorAll("#cap-tools-group .cap-tool-cb:checked")).map((cb) => cb.value);
  const detail = [tools.length ? `[사용 툴: ${tools.join(", ")}]` : "", rawDetail].filter(Boolean).join(" ");

  const list = readJson(KEYS.archive, []);
  const newItem = { id: Date.now(), category, date, title, detail, tools, sourceCourseId: courseId };
  list.unshift(newItem);
  writeJson(KEYS.archive, list);

  closeCourseCaptureModal();
  if (typeof renderArchive === "function") renderArchive();
  if (typeof runDiagnosis === "function") runDiagnosis();
  renderCourses();
  notifyAiContextUpdated();

  if (goToStar) {
    switchTab("ai", document.getElementById("btn-tab-ai"));
    const starBtn = document.querySelector('#ai-mode-tabs [data-mode="star"]');
    if (typeof setAiMode === "function") setAiMode("star", starBtn);
    if (typeof refreshStarArchiveDropdown === "function") refreshStarArchiveDropdown();
    const sel = document.getElementById("star-archive-select");
    if (sel) {
      sel.value = String(newItem.id);
      if (typeof loadArchiveIntoStar === "function") loadArchiveIntoStar();
    }
    document.getElementById("star-raw-input")?.focus();
  } else {
    alert("✅ 홈 스펙 아카이브에 저장했습니다! (AI·STAR·1-Page CV에 자동 반영)");
  }
}

function computeAcademicStats() {
  const all = getAllCourses(), byId = Object.fromEntries(all.map((c) => [c.id, c]));
  const grades = getCourseGradesMap(), simCfg = getSimConfig(), meta = getAcademicMeta();
  const acRules = GRAD_RULES_ACADEMIC_25, abRules = GRAD_RULES_ABEEK_25;
  const retakeEligibleSet = new Set(
    typeof RETAKE_RULES_SEJONG !== "undefined" ? RETAKE_RULES_SEJONG.eligibleGrades : ["C+", "C0", "D+", "D0", "F"]
  );

  let overallPoints = 0, overallGradedCr = 0, majorPoints = 0, majorGradedCr = 0;
  let commonEarned = 0, commonPlan = 0, balanceEarned = 0, balancePlan = 0, basicLibEarned = 0, basicLibPlan = 0;
  let freeElecEarned = 0, freeElecPlan = 0;
  let majorBasicEarned = 0, majorBasicPlan = 0, majorReqRawEarned = 0, majorReqRawPlan = 0, majorElecRawEarned = 0, majorElecRawPlan = 0;
  let abeekGeEarned = 0, abeekGePlan = 0, abeekGeReqEarned = 0, abeekGeSelEarnedCount = 0, abeekGeSelActiveCount = 0;
  let abeekMscEarned = 0, abeekMscPlan = 0, abeekMajorEarned = 0, abeekMajorPlan = 0;
  let genAreaEarned = 0, genAreaPlan = 0, labEarned = 0, labPlan = 0;
  let basicDesignEarned = false, basicDesignActive = false, elemEarnedCount = 0, elemActiveCount = 0, elemDesignCrEarned = 0, elemDesignCrActive = 0;
  let capAEarned = false, capBEarned = false, capAActive = false, capBActive = false, hw11EarnedCount = 0, hw11ActiveCount = 0;
  const balanceAreas = {
    history: { earned: [], planned: [] }, economy: { earned: [], planned: [] },
    culture: { earned: [], planned: [] }, fusion: { earned: [], planned: [] }
  };
  const takenCourses = [], plannedCourses = [], retakeCandidates = [];
  const termMismatchAlerts = [], termMismatchIds = new Set(), designDeadlockAlerts = [];

  all.forEach((c) => {
    const g = grades[c.id] || "", effSem = getEffectiveSem(c, simCfg), cr = Number(c.credits) || 3;
    const aType = c.academicType || "majorElec", abCat = c.abeekCat || "major";
    const shortName = c.name.split(" [")[0];
    const isMajorCourse = aType === "majorReq" || aType === "majorElec";
    const openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(c) : (c.openTerm || "both");

    if (Object.prototype.hasOwnProperty.call(GRADE_POINTS, g)) {
      overallPoints += GRADE_POINTS[g] * cr; overallGradedCr += cr;
      if (isMajorCourse) { majorPoints += GRADE_POINTS[g] * cr; majorGradedCr += cr; }
      if (retakeEligibleSet.has(g)) {
        retakeCandidates.push({
          id: c.id, name: shortName, credits: cr, grade: g, gradePoint: GRADE_POINTS[g],
          isMajor: isMajorCourse, academicType: aType, openTerm, sem: effSem
        });
      }
    }
    if (isGradeEarned(g)) {
      takenCourses.push(`${shortName} (${effSem} · ${g})`);
      if (aType === "common") commonEarned += cr;
      else if (aType === "balance") { balanceEarned += cr; if (c.balanceArea && balanceAreas[c.balanceArea]) balanceAreas[c.balanceArea].earned.push(shortName); }
      else if (aType === "basicLib") basicLibEarned += cr;
      else if (aType === "freeElec") freeElecEarned += cr;
      else if (aType === "majorBasic") majorBasicEarned += cr;
      else if (aType === "majorReq") majorReqRawEarned += cr;
      else majorElecRawEarned += cr;
      if (abCat === "ge") abeekGeEarned += cr; else if (abCat === "msc") abeekMscEarned += cr; else if (abCat === "major") abeekMajorEarned += cr;
      if (c.isAbeekGeReq) abeekGeReqEarned += cr;
      if (c.isAbeekGeSel) abeekGeSelEarnedCount += 1;
      if (c.isGenArea) genAreaEarned += cr; if (c.isLab) labEarned += 1;
      if (c.designStep === 1) basicDesignEarned = true;
      if (c.designStep === 2) { elemEarnedCount += 1; elemDesignCrEarned += (c.designCredits || 2); }
      if (c.id === "m-41-capA") capAEarned = true; if (c.id === "m-42-capB") capBEarned = true;
      if (HW11_MAJOR_REQ_IDS.includes(c.id)) hw11EarnedCount += 1;
    } else if (g === "PLAN") {
      plannedCourses.push(`${shortName} (${effSem})`);
      if (aType === "common") commonPlan += cr;
      else if (aType === "balance") { balancePlan += cr; if (c.balanceArea && balanceAreas[c.balanceArea]) balanceAreas[c.balanceArea].planned.push(shortName); }
      else if (aType === "basicLib") basicLibPlan += cr;
      else if (aType === "freeElec") freeElecPlan += cr;
      else if (aType === "majorBasic") majorBasicPlan += cr;
      else if (aType === "majorReq") majorReqRawPlan += cr;
      else majorElecRawPlan += cr;
      if (abCat === "ge") abeekGePlan += cr; else if (abCat === "msc") abeekMscPlan += cr; else if (abCat === "major") abeekMajorPlan += cr;
      if (c.isGenArea) genAreaPlan += cr; if (c.isLab) labPlan += 1;

      const placedTerm = effSem.includes("1학기") ? "1" : (effSem.includes("2학기") ? "2" : "both");
      if (openTerm !== "both" && placedTerm !== "both" && openTerm !== placedTerm) {
        termMismatchIds.add(c.id);
        termMismatchAlerts.push(`[개설학기 불일치] "${shortName}"은 공식 ${openTerm}학기 개설 과목이나 ${effSem}에 배치됨 — 수강편람 확인 필요`);
      }
    }
    if (isGradeActive(g)) {
      if (c.isAbeekGeSel) abeekGeSelActiveCount += 1;
      if (c.designStep === 1) basicDesignActive = true;
      if (c.designStep === 2) { elemActiveCount += 1; elemDesignCrActive += (c.designCredits || 2); }
      if (c.id === "m-41-capA") capAActive = true; if (c.id === "m-42-capB") capBActive = true;
      if (HW11_MAJOR_REQ_IDS.includes(c.id)) hw11ActiveCount += 1;
    }
  });

  const majorReqEarned = Math.min(majorReqRawEarned, acRules.majorReq);
  const majorReqOverflowEarned = Math.max(0, majorReqRawEarned - acRules.majorReq);
  const majorElecEarned = majorElecRawEarned + majorReqOverflowEarned;
  const majorReqRawWithPlan = majorReqRawEarned + majorReqRawPlan;
  const majorReqWithPlan = Math.min(majorReqRawWithPlan, acRules.majorReq);
  const majorReqOverflowWithPlan = Math.max(0, majorReqRawWithPlan - acRules.majorReq);
  const majorElecWithPlan = majorElecRawEarned + majorElecRawPlan + majorReqOverflowWithPlan;
  const libEarned = commonEarned + balanceEarned + basicLibEarned;
  const libWithPlan = libEarned + commonPlan + balancePlan + basicLibPlan;
  const totalEarned = libEarned + freeElecEarned + majorBasicEarned + majorReqRawEarned + majorElecRawEarned + (Number(meta.extraCredits) || 0);
  const plannedCr = commonPlan + balancePlan + basicLibPlan + freeElecPlan + majorBasicPlan + majorReqRawPlan + majorElecRawPlan;
  const totalWithPlan = totalEarned + plannedCr;
  const designEarned = (basicDesignEarned ? 3 : 0) + elemDesignCrEarned + ((capAEarned || capBEarned) ? 3 : 0);
  const designWithPlan = (basicDesignActive ? 3 : 0) + elemDesignCrActive + ((capAActive || capBActive) ? 3 : 0);

  const cl = meta.classic;
  const classicTotal = (Number(cl.west) || 0) + (Number(cl.east) || 0) + (Number(cl.lit) || 0) + (Number(cl.sci) || 0);
  const classicPassed = (Number(cl.west) || 0) >= 4 && (Number(cl.east) || 0) >= 2 && (Number(cl.lit) || 0) >= 2 && (Number(cl.sci) || 0) >= 2;
  const certPassedCount = (classicPassed ? 1 : 0) + (meta.certEng ? 1 : 0) + (meta.certSw ? 1 : 0);
  const balanceAreaKeys = Object.keys(balanceAreas);
  const balanceAreasEarnedCount = balanceAreaKeys.filter((k) => balanceAreas[k].earned.length > 0).length;
  const balanceAreasActiveCount = balanceAreaKeys.filter((k) => (balanceAreas[k].earned.length + balanceAreas[k].planned.length) > 0).length;
  const totalBalanceActive = balanceAreaKeys.reduce((acc, k) => acc + balanceAreas[k].earned.length + balanceAreas[k].planned.length, 0);
  const geSelMin = abRules.geSelMinCount || 2;

  const dangerAlerts = [], warnAlerts = [], tipAlerts = [], brokenCourseIds = new Set();

  all.forEach((course) => {
    const g = grades[course.id] || "";
    if (!isGradeActive(g)) return;
    const cSem = getEffectiveSem(course, simCfg), cRank = SEM_RANK[cSem] || 99;
    (course.prereqIds || []).forEach((pid) => {
      const pre = byId[pid]; if (!pre) return;
      const pg = grades[pid] || "", pSem = getEffectiveSem(pre, simCfg), pRank = SEM_RANK[pSem] || 0;
      const cShort = course.name.split(" [")[0], pShort = pre.name.split(" [")[0];
      if (!isGradeActive(pg)) { dangerAlerts.push(`[선후수 위반] "${cShort}" 수강 전 필수 선수 "${pShort}" 미이수!`); brokenCourseIds.add(course.id); }
      else if (course.designStep === 3 && pid === "m-22-d1") { if (pRank >= cRank) { dangerAlerts.push(`[설계 순서 위반] "${cShort}"은 반드시 "기초설계" 이후 학기에 배치해야 합니다.`); brokenCourseIds.add(course.id); } }
      else if (course.designStep === 2 && pid === "m-22-d1") { if (pRank > cRank) { dangerAlerts.push(`[설계 순서 위반] "${cShort}"(${cSem})이 "기초설계"(${pSem})보다 앞 학기입니다.`); brokenCourseIds.add(course.id); } }
      else if (pRank >= cRank && !(isGradeEarned(g) && isGradeEarned(pg))) { dangerAlerts.push(`[학기 순서 위반] "${cShort}"(${cSem}) 수강 전 "${pShort}"(${pSem})을 먼저 이수해야 합니다.`); brokenCourseIds.add(course.id); }
      else if (isGradeEarned(g) && pg === "PLAN") warnAlerts.push(`[이수순서 확인] "${cShort}"은 이수완료인데 선수 "${pShort}"이 아직 수강예정입니다.`);
    });
  });

  if ((elemActiveCount > 0 || capAActive || capBActive) && !basicDesignActive) {
    const msg = `[설계 순서 위반] 2-2 "기초설계" 이수 전 수강한 요소설계·캡스톤은 설계 학점이 인정되지 않습니다.`;
    dangerAlerts.push(msg); designDeadlockAlerts.push(msg);
    all.filter((x) => (x.designStep === 2 || x.designStep === 3) && isGradeActive(grades[x.id])).forEach((x) => brokenCourseIds.add(x.id));
  }
  if (capAActive || capBActive) {
    if (elemActiveCount < abRules.elementMinCount) {
      const msg = `[캡스톤 선수 위반] "요소설계 2과목 이상" 이수(또는 1과목 병수) 후 캡스톤 수강 가능합니다. (현재 ${elemActiveCount}/2과목)`;
      dangerAlerts.push(msg); designDeadlockAlerts.push(msg);
      if (capAActive) brokenCourseIds.add("m-41-capA"); if (capBActive) brokenCourseIds.add("m-42-capB");
    } else {
      const elems = all.filter((x) => x.designStep === 2 && isGradeActive(grades[x.id]));
      all.filter((x) => (x.id === "m-41-capA" || x.id === "m-42-capB") && isGradeActive(grades[x.id])).forEach((cap) => {
        const capRank = SEM_RANK[getEffectiveSem(cap, simCfg)] || 7;
        const after = elems.filter((e) => (SEM_RANK[getEffectiveSem(e, simCfg)] || 0) > capRank);
        const before = elems.filter((e) => (SEM_RANK[getEffectiveSem(e, simCfg)] || 0) < capRank);
        if (after.length) {
          const msg = `[캡스톤 후 요소설계 경고] "${cap.name.split(" [")[0]}" 이후 배치된 요소설계(${after.map((e) => e.name.split(" [")[0]).join(", ")})는 불인정 위험!`;
          dangerAlerts.push(msg); designDeadlockAlerts.push(msg);
          after.forEach((e) => brokenCourseIds.add(e.id));
        }
        if (before.length === 0) {
          const msg = `[설계 병수 한도 초과] "${cap.name.split(" [")[0]}"은 요소설계 최대 1과목만 병수 허용됩니다. 직전 학기에 요소설계 최소 1과목 선이수 필수!`;
          dangerAlerts.push(msg); designDeadlockAlerts.push(msg);
          brokenCourseIds.add(cap.id);
        }
      });
    }
  }
  if (!basicDesignActive && totalEarned >= 55) {
    designDeadlockAlerts.push(`[설계 임계경로(초과학기 주의)] "기초설계(2학기 전용)"가 미계획 상태입니다. 3-2까지 미이수 시 4학년 캡스톤 진입 불가로 졸업이 지연됩니다.`);
  } else if (basicDesignActive && byId["m-22-d1"]) {
    const d1Rank = SEM_RANK[getEffectiveSem(byId["m-22-d1"], simCfg)] || 4;
    if (d1Rank >= 7) {
      designDeadlockAlerts.push(`[설계 임계경로 데드락] "기초설계"가 4학년에 배치되어 후속 요소설계·캡스톤 연쇄 이수가 4년 내 불가능합니다.`);
    }
  }

  if (totalBalanceActive >= 3 && abeekGeSelActiveCount < geSelMin) {
    dangerAlerts.push(`[ABEEK 전문교양 미달] 균형교양 ${totalBalanceActive}과목 중 ABEEK 지정 과목이 ${abeekGeSelActiveCount}/${geSelMin}과목입니다. 지정 6과목(세계사·동서양·경영·경제·컴겜·융합예술)에서 2과목+ 필수.`);
  } else if (totalBalanceActive === 2 && abeekGeSelActiveCount === 0) {
    dangerAlerts.push(`[ABEEK 전문교양 미달 위험] 선택한 균형교양 2과목 모두 ABEEK 비지정입니다.`);
  } else if (totalBalanceActive === 2 && abeekGeSelActiveCount === 1) {
    warnAlerts.push(`[ABEEK 6택2 주의] 남은 균형교양 1과목은 반드시 ABEEK 지정 6과목 중에서 선택하세요.`);
  }
  termMismatchAlerts.forEach((msg) => warnAlerts.push(msg));
  if (isGradeActive(grades["ge-c4"])) warnAlerts.push(`[과목명 혼동 주의] "현대예술의이해(011319)"는 균필만 인정·ABEEK 불인정입니다. ABEEK 지정은 "융합예술의이해(011316)"입니다.`);
  if (isGradeActive(grades["ge-ec4"])) warnAlerts.push(`[개설 확인] "현대사회와법(011315)"은 2026-1·2 미개설 이력이 있어 개설 여부를 확인하세요.`);
  if (isGradeActive(grades["cc-career2"]) && (SEM_RANK[getEffectiveSem(byId["cc-career2"], simCfg)] || 0) < 5) warnAlerts.push(`[이수시기 유의] "취창업과진로설계(011183)" 공식 이수시기는 3~4학년입니다.`);
  if (!isGradeActive(grades["ge-write"])) warnAlerts.push(`[1학년 미이수 필수] "문제해결을위한글쓰기와발표(3학점)" 미계획 (공필+ABEEK 인필).`);
  if (!isGradeActive(grades["ge-eng"])) warnAlerts.push(`[1학년 미이수 필수] "대학영어(2학점)" 미계획 (공필+ABEEK 인필).`);
  if (!isGradeActive(grades["cc-startup"])) warnAlerts.push(`[공통필수 미계획] "창업과기업가정신1(1학점, 2~4학년)" 미계획.`);
  if (!isGradeActive(grades["cc-career2"])) warnAlerts.push(`[공통필수 미계획] "취창업과진로설계(1학점, 3~4학년)" 미계획.`);
  if (!isGradeActive(grades["msc-bphys"])) warnAlerts.push(`[ABEEK MSC 미완성] 2-1 "기초전자물리(3학점)"를 이수해야 MSC 27/27 완성.`);
  if (labEarned + labPlan < abRules.labCount) warnAlerts.push(`[실험 필수 미계획] 지정 5과목 중 1과목 이상 필수입니다.`);
  balanceAreaKeys.forEach((k) => {
    const cnt = balanceAreas[k].earned.length + balanceAreas[k].planned.length;
    if (cnt >= 2) warnAlerts.push(`[균형교양 중복] '${BALANCE_AREA_LABELS[k]}' 영역 ${cnt}과목 선택됨 (서로 다른 3영역 필수).`);
  });
  if (freeElecEarned > 0 && Number(meta.extraCredits) > 0) tipAlerts.push(`[중복 합산 확인] 교선/자선(${freeElecEarned}학점)과 기타 학점(${meta.extraCredits}학점)이 동시 입력되었습니다.`);
  if (capAActive && capBActive) tipAlerts.push(`[설계 학점 안내] 캡스톤A·B 모두 이수해도 공식 설계 학점은 3학점만 인정됩니다.`);
  if (grades["m-41-fab"] === "PLAN") tipAlerts.push(`[학과공지 유의] 전자소자공정실험(반도체공정실험)은 2026-1 폐강 이력이 있어 사전 개설 확인 권장.`);
  tipAlerts.push(`[비코딩 전필 11과목 전략] HW·통신·광학 11과목: ${hw11EarnedCount}/11 이수 (예정 포함 ${hw11ActiveCount}/11) → 전필 33/33 & 일반영역 33/24 동시 충족.`);

  return {
    meta, simCfg, overallPoints, majorPoints, plannedCr,
    overallGpa: overallGradedCr ? overallPoints / overallGradedCr : 0, overallGradedCr,
    majorGpa: majorGradedCr ? majorPoints / majorGradedCr : 0, majorGradedCr,
    commonEarned, commonWithPlan: commonEarned + commonPlan, balanceEarned, balanceWithPlan: balanceEarned + balancePlan,
    basicLibEarned, basicLibWithPlan: basicLibEarned + basicLibPlan, libEarned, libWithPlan,
    freeElecEarned, freeElecWithPlan: freeElecEarned + freeElecPlan,
    majorBasicEarned, majorBasicWithPlan: majorBasicEarned + majorBasicPlan,
    majorReqEarned, majorReqWithPlan, majorReqOverflowEarned, majorReqOverflowWithPlan, majorElecEarned, majorElecWithPlan,
    totalEarned, totalWithPlan, balanceAreas, balanceAreasEarnedCount, balanceAreasActiveCount, classicTotal, classicPassed, certPassedCount,
    abeekGeEarned, abeekGeWithPlan: abeekGeEarned + abeekGePlan, abeekGeReqEarned, abeekGeSelEarnedCount, abeekGeSelActiveCount,
    abeekMscEarned, abeekMscWithPlan: abeekMscEarned + abeekMscPlan,
    abeekMajorEarned, abeekMajorWithPlan: abeekMajorEarned + abeekMajorPlan, genAreaEarned, genAreaWithPlan: genAreaEarned + genAreaPlan,
    designEarned, designWithPlan, elemEarnedCount, elemActiveCount, labEarned, labWithPlan: labEarned + labPlan,
    hw11EarnedCount, hw11ActiveCount, takenCourses, plannedCourses,
    retakeCandidates, termMismatchAlerts, termMismatchIds, designDeadlockAlerts,
    dangerAlerts, warnAlerts, tipAlerts, brokenCourseIds
  };
}

function ensureGpaSimulatorBox(s) {
  const dash = document.querySelector("#subtab-grad .gpa-dashboard");
  if (!dash || !dash.parentNode || document.getElementById("gpa-sim-box")) return;
  const box = document.createElement("div");
  box.id = "gpa-sim-box";
  box.className = "gpa-sim-box";
  const defAdd = Math.max(18, (GRAD_RULES_ACADEMIC_25.total - s.totalEarned) || 18);
  box.innerHTML = `<details><summary style="cursor:pointer; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; list-style:none;"><strong>🎯 목표 GPA 역산 · 재수강 ROI 시뮬레이터 <small style="font-weight:600; color:var(--muted); margin-left:4px;">(백분율: GPA×10+55)</small></strong><span class="tag neutral" style="margin:0;">클릭하여 펼치기</span></summary><div style="margin-top:11px;"><div style="display:flex; justify-content:flex-end; margin-bottom:8px;"><select id="gpa-sim-scope" onchange="updateGpaSimulator()" style="width:auto; padding:4px 8px; font-size:0.79rem; font-weight:700;"><option value="overall" selected>전체 평점 기준</option><option value="major">전공 평점 기준</option></select></div><div class="gpa-sim-grid"><div class="gpa-sim-field"><label for="gpa-sim-target">목표 평점 (4.50 만점)</label><input type="number" id="gpa-sim-target" step="0.05" min="1.0" max="4.5" value="3.70" oninput="updateGpaSimulator()" /><div class="gpa-sim-chips"><button type="button" class="gpa-sim-chip" onclick="setGpaSimTarget(3.50)">3.50</button><button type="button" class="gpa-sim-chip" onclick="setGpaSimTarget(3.70)">3.70</button><button type="button" class="gpa-sim-chip" onclick="setGpaSimTarget(4.00)">4.00</button></div></div><div class="gpa-sim-field"><label for="gpa-sim-credits">앞으로 평점 산입 예정 학점</label><input type="number" id="gpa-sim-credits" min="1" max="150" value="${defAdd}" oninput="updateGpaSimulator()" /><div class="gpa-sim-chips" id="gpa-sim-cr-chips"></div></div></div><div id="gpa-sim-result" class="gpa-sim-result"></div><div id="retake-roi-box" style="margin-top:12px;"></div></div></details>`;
  dash.parentNode.insertBefore(box, dash.nextSibling);
}

function setGpaSimTarget(val) {
  const el = document.getElementById("gpa-sim-target");
  if (el) { el.value = Number(val).toFixed(2); updateGpaSimulator(); }
}

function setGpaSimCredits(val) {
  const el = document.getElementById("gpa-sim-credits");
  if (el) { el.value = Math.max(1, Math.round(Number(val) || 18)); updateGpaSimulator(); }
}

function setRetakeTargetPoint(val) {
  const n = parseFloat(val);
  const maxPt = typeof RETAKE_RULES_SEJONG !== "undefined" ? RETAKE_RULES_SEJONG.maxNewGradePoint : 4.0;
  retakeSimState.targetPt = Number.isFinite(n) ? Math.min(maxPt, Math.max(2.5, n)) : 4.0;
  renderRetakeRoiBox();
}

function toggleRetakeSimCourse(courseId) {
  if (retakeSimState.selectedIds.has(courseId)) retakeSimState.selectedIds.delete(courseId);
  else retakeSimState.selectedIds.add(courseId);
  renderRetakeRoiBox();
}

function clearRetakeSimSelection() {
  retakeSimState.selectedIds.clear();
  renderRetakeRoiBox();
}

function renderRetakeRoiBox(statsArg = null) {
  const box = document.getElementById("retake-roi-box");
  if (!box) return;
  const wasOpen = box.querySelector("details") ? box.querySelector("details").open : false;
  const s = statsArg || computeAcademicStats();
  const candidates = s.retakeCandidates || [];
  const validIdSet = new Set(candidates.map((c) => c.id));
  Array.from(retakeSimState.selectedIds).forEach((id) => { if (!validIdSet.has(id)) retakeSimState.selectedIds.delete(id); });

  const rules = typeof RETAKE_RULES_SEJONG !== "undefined" ? RETAKE_RULES_SEJONG : { maxNewGradePoint: 4.0, maxPerSemester: 3 };
  const targetPt = retakeSimState.targetPt;
  const targetLabel = targetPt >= 4.0 ? "A0 (4.0·상한)" : (targetPt >= 3.5 ? "B+ (3.5)" : "B0 (3.0)");

  if (!candidates.length || !s.overallGradedCr) {
    box.innerHTML = `<div style="font-size:0.79rem; color:var(--muted); padding:8px 10px; border-radius:8px; border:1px dashed var(--border); background:#FFFFFF;">🔁 <strong>재수강 ROI 분석 (학사내규 제10조):</strong> 현재 <code>C+ 이하(C+~F)</code> 재수강 대상 과목이 없습니다. (취득 상한 A0 · 학기당 최대 ${rules.maxPerSemester}과목)</div>`;
    return;
  }

  const ranked = candidates.map((c) => {
    const gainPt = Math.max(0, targetPt - c.gradePoint);
    const deltaOverall = (c.credits * gainPt) / s.overallGradedCr;
    const deltaMajor = (c.isMajor && s.majorGradedCr > 0) ? (c.credits * gainPt) / s.majorGradedCr : 0;
    const freshAplusDelta = (c.credits * (4.5 - s.overallGpa)) / (s.overallGradedCr + c.credits);
    const ratio = freshAplusDelta > 0.0005 ? (deltaOverall / freshAplusDelta) : null;
    return { ...c, deltaOverall, deltaMajor, freshAplusDelta, ratio };
  }).sort((a, b) => (b.deltaOverall - a.deltaOverall) || (b.deltaMajor - a.deltaMajor));

  const picked = ranked.filter((c) => retakeSimState.selectedIds.has(c.id));
  const nonFPickedCount = picked.filter((c) => c.grade !== "F").length;
  const limitExceeded = nonFPickedCount > rules.maxPerSemester;

  let simSummaryHtml = "";
  if (picked.length) {
    const sumCr = picked.reduce((acc, c) => acc + c.credits, 0);
    const addOverallPts = picked.reduce((acc, c) => acc + c.credits * Math.max(0, targetPt - c.gradePoint), 0);
    const newOverall = (s.overallPoints + addOverallPts) / s.overallGradedCr;
    const diffOverall = newOverall - s.overallGpa;
    const addMajorPts = picked.filter((c) => c.isMajor).reduce((acc, c) => acc + c.credits * Math.max(0, targetPt - c.gradePoint), 0);
    const newMajor = s.majorGradedCr > 0 ? (s.majorPoints + addMajorPts) / s.majorGradedCr : 0;
    const diffMajor = newMajor - s.majorGpa;
    const freshOverallAplus = (s.overallPoints + 4.5 * sumCr) / (s.overallGradedCr + sumCr);
    const freshDiff = freshOverallAplus - s.overallGpa;
    const retakeLead = diffOverall - freshDiff;
    const addedGradCr = picked.filter((c) => c.grade === "F").reduce((acc, c) => acc + c.credits, 0);

    simSummaryHtml = `
      <div class="gpa-sim-result ${limitExceeded ? "bad" : "ok"}" style="margin-top:8px;">
        <div class="gpa-sim-main">선택 ${picked.length}과목(${sumCr}학점) ${escapeHTML(targetLabel)} 재수강 시: 전체 ${s.overallGpa.toFixed(2)} → <strong>${newOverall.toFixed(2)}</strong> (+${diffOverall.toFixed(2)} · 백분율 ${calcGpaPct(s.overallGpa)}→<strong>${calcGpaPct(newOverall)}점</strong>)${addMajorPts > 0 ? ` | 전공 ${s.majorGpa.toFixed(2)} → <strong>${newMajor.toFixed(2)}</strong> (+${diffMajor.toFixed(2)})` : ""}</div>
        <div style="font-size:0.79rem; margin-top:4px;">⚖️ 동학점(${sumCr}학점) 신규 <strong>A+(4.5)</strong> 취득 시: ${freshOverallAplus.toFixed(2)} (+${freshDiff.toFixed(2)}) → <strong>${retakeLead >= 0 ? `재수강이 +${retakeLead.toFixed(2)} 더 유리` : `신규 A+ 이수가 +${Math.abs(retakeLead).toFixed(2)} 더 유리`}</strong> · 졸업학점 추가: <strong>+${addedGradCr}학점</strong></div>
        ${limitExceeded ? `<div style="font-size:0.79rem; margin-top:4px; font-weight:800;">🚨 학기당 재수강 한도 초과: F 제외 일반 재수강은 학기당 최대 ${rules.maxPerSemester}과목까지 가능합니다. (현재 ${nonFPickedCount}과목)</div>` : ""}
      </div>`;
  }

  const rowsHtml = ranked.map((c) => {
    const checked = retakeSimState.selectedIds.has(c.id);
    const openLbl = c.openTerm === "both" ? "1·2학기" : `${c.openTerm}학기`;
    const ratioTxt = c.ratio !== null ? `${c.ratio.toFixed(2)}배` : "매우 유리";
    return `<tr style="border-top:1px solid var(--border); ${checked ? "background:var(--purple-tint);" : ""}"><td style="padding:6px 7px; text-align:center;"><input type="checkbox" ${checked ? "checked" : ""} data-id="${escapeHTML(c.id)}" onchange="toggleRetakeSimCourse(this.dataset.id)" aria-label="${escapeHTML(c.name)} 재수강 선택" /></td><td style="padding:6px 7px; font-weight:700;">${escapeHTML(c.name)} <small style="color:var(--muted);">(${c.credits}학점·${openLbl})</small>${c.isMajor ? `<span class="tag purple" style="margin:0 0 0 4px;">전공</span>` : ""}</td><td style="padding:6px 7px; text-align:center;"><span class="tag ${c.grade === "F" ? "red" : "orange"}" style="margin:0;">${escapeHTML(c.grade)}</span></td><td style="padding:6px 7px; text-align:center; font-weight:800; color:var(--green);">+${c.deltaOverall.toFixed(3)}</td><td style="padding:6px 7px; text-align:center; color:var(--primary);">${c.deltaMajor > 0 ? `+${c.deltaMajor.toFixed(3)}` : "-"}</td><td style="padding:6px 7px; text-align:center;"><span class="tag ${(c.ratio === null || c.ratio >= 1.15) ? "green" : "neutral"}" style="margin:0;">${ratioTxt}</span></td></tr>`;
  }).join("");

  box.innerHTML = `<details ${wasOpen ? "open" : ""} style="border:1px solid var(--border); border-radius:10px; padding:10px 12px; background:#FFFFFF;"><summary style="cursor:pointer; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-weight:800; font-size:0.85rem;"><span>🔁 재수강 ROI 시뮬레이터 <span class="tag purple" style="margin-left:4px;">대상 ${ranked.length}과목</span></span><span style="font-size:0.74rem; font-weight:600; color:var(--muted);">학사내규 제10조: C+ 이하 · 최대 A0 · 학기당 3과목</span></summary><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin:8px 0;"><div style="display:flex; align-items:center; gap:6px; font-size:0.79rem;"><label for="retake-target-sel" style="margin:0; font-weight:700;">재수강 예상 취득:</label><select id="retake-target-sel" onchange="setRetakeTargetPoint(this.value)" style="width:auto; padding:3px 8px; font-size:0.79rem; font-weight:700;"><option value="4.0" ${targetPt >= 4.0 ? "selected" : ""}>A0 (4.0 · 상한)</option><option value="3.5" ${targetPt === 3.5 ? "selected" : ""}>B+ (3.5 · 보수적)</option><option value="3.0" ${targetPt === 3.0 ? "selected" : ""}>B0 (3.0)</option></select></div>${picked.length ? `<button type="button" class="btn-sub" onclick="clearRetakeSimSelection()" style="padding:3px 8px; font-size:0.74rem;">선택 해제</button>` : `<small style="color:var(--muted);">아래 과목 체크 시 전체·전공 평점 상승 시뮬레이션</small>`}</div><div style="overflow-x:auto; border:1px solid var(--border); border-radius:8px; background:#FFFFFF;"><table style="width:100%; border-collapse:collapse; font-size:0.79rem; min-width:440px;"><thead><tr style="background:var(--surface);"><th style="padding:6px; width:34px;">선택</th><th style="padding:6px; text-align:left;">재수강 가능 과목 (ROI 순)</th><th style="padding:6px; width:56px;">현재</th><th style="padding:6px; width:76px;">전체 ΔGPA</th><th style="padding:6px; width:76px;">전공 ΔGPA</th><th style="padding:6px; width:88px;">신규 A+ 대비</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>${simSummaryHtml}</details>`;
}

function updateGpaSimulator(statsArg = null) {
  const s = statsArg || computeAcademicStats();
  ensureGpaSimulatorBox(s);
  const scope = document.getElementById("gpa-sim-scope")?.value || "overall";
  const target = parseFloat(document.getElementById("gpa-sim-target")?.value);
  const addCr = parseInt(document.getElementById("gpa-sim-credits")?.value, 10);
  const chipsEl = document.getElementById("gpa-sim-cr-chips");
  const resEl = document.getElementById("gpa-sim-result");
  if (!resEl) return;

  const ac = GRAD_RULES_ACADEMIC_25;
  const remGrad = scope === "major" ? Math.max(3, (ac.majorReq + ac.majorElec) - (s.majorReqEarned + s.majorElecEarned)) : Math.max(3, ac.total - s.totalEarned);
  if (chipsEl) {
    chipsEl.innerHTML = [
      `<button type="button" class="gpa-sim-chip" onclick="setGpaSimCredits(18)">다음 1학기(18)</button>`,
      s.plannedCr > 0 ? `<button type="button" class="gpa-sim-chip" onclick="setGpaSimCredits(${s.plannedCr})">수강예정(${s.plannedCr})</button>` : "",
      `<button type="button" class="gpa-sim-chip" onclick="setGpaSimCredits(${remGrad})">${scope === "major" ? "전공잔여" : "졸업잔여"}(${remGrad})</button>`
    ].join("");
  }

  const curCr = scope === "major" ? s.majorGradedCr : s.overallGradedCr;
  const curPts = scope === "major" ? s.majorPoints : s.overallPoints;
  const curGpa = scope === "major" ? s.majorGpa : s.overallGpa;
  if (!Number.isFinite(target) || target < 0.5 || target > 4.5 || !Number.isFinite(addCr) || addCr < 1) {
    resEl.className = "gpa-sim-result warn";
    resEl.innerHTML = `<div class="gpa-sim-main">목표 평점(0.50~4.50)과 추가 이수 학점(1 이상)을 입력해 주세요.</div>`;
    renderRetakeRoiBox(s);
    return;
  }

  const needAvg = (target * (curCr + addCr) - curPts) / addCr;
  const maxGpa = (curPts + 4.5 * addCr) / (curCr + addCr);
  const allA0 = (curPts + 4.0 * addCr) / (curCr + addCr);
  const allBp = (curPts + 3.5 * addCr) / (curCr + addCr);
  const label = scope === "major" ? "전공 평점" : "전체 평점";

  if (needAvg > 4.5) {
    resEl.className = "gpa-sim-result bad";
    resEl.innerHTML = `<div class="gpa-sim-main">🚨 ${addCr}학점으로는 목표 ${target.toFixed(2)}(${calcGpaPct(target)}점) 달성 불가 (전부 A+ 시 최대 ${maxGpa.toFixed(2)} · ${calcGpaPct(maxGpa)}점)</div><div>현재 ${label} ${curGpa.toFixed(2)}(${curCr}학점) 기준 · 추가 학점을 늘리거나 아래 재수강 ROI를 검토하세요.</div>`;
  } else if (needAvg <= 0) {
    resEl.className = "gpa-sim-result ok";
    resEl.innerHTML = `<div class="gpa-sim-main">✅ 목표 이미 초과 달성 (현재 ${curGpa.toFixed(2)} ≥ 목표 ${target.toFixed(2)} · 백분율 ${calcGpaPct(target)}점)</div><div>전부 A0 시 ${allA0.toFixed(2)}(${calcGpaPct(allA0)}점) · 전부 B+ 시 ${allBp.toFixed(2)}(${calcGpaPct(allBp)}점)</div>`;
  } else {
    const cls = needAvg >= 4.25 ? "warn" : (needAvg <= 3.7 ? "ok" : "");
    const guide = needAvg >= 4.25 ? "A+ 과반 필수 (고난도)" : (needAvg >= 3.85 ? "A0~A+ 위주 필요" : (needAvg >= 3.35 ? "B+~A0 수준 유지" : "B0 이상 무난히 달성"));
    resEl.className = `gpa-sim-result ${cls}`;
    resEl.innerHTML = `<div class="gpa-sim-main">필요 평균 평점: ${needAvg.toFixed(2)} / 4.50 (${guide}) · 목표 백분율 ${calcGpaPct(target)}점</div><div>현재 ${label} ${curGpa.toFixed(2)}(${curCr}학점) + ${addCr}학점 · 전부 A0 시 <strong>${allA0.toFixed(2)}(${calcGpaPct(allA0)}점)</strong> · 전부 B+ 시 <strong>${allBp.toFixed(2)}(${calcGpaPct(allBp)}점)</strong></div>`;
  }
  renderRetakeRoiBox(s);
}

function syncGpaToProfile() {
  const s = computeAcademicStats();
  if (!s.overallGradedCr) { alert("먼저 교과목 목록에서 성적(A+~D0)을 1과목 이상 입력해 주세요."); return; }
  const gpaInput = document.getElementById("gpa");
  if (gpaInput) {
    gpaInput.value = s.overallGpa.toFixed(2);
    if (typeof runDiagnosis === "function") runDiagnosis();
    alert(`전체 평점 ${s.overallGpa.toFixed(2)} (백분율 ${calcGpaPct(s.overallGpa)}점)를 프로필에 반영했습니다.`);
  }
}

function renderVisualCard({ theme, icon, title, cur, plan, target, unit, subNote }) {
  const pct = target > 0 ? Math.min(100, Math.round((cur / target) * 100)) : 0;
  const planPct = target > 0 ? Math.min(100, Math.round((plan / target) * 100)) : 0;
  const badge = cur >= target ? `<span class="v6-badge-done">충족</span>` : (plan > cur ? `<span class="v6-badge-plan">예정 ${plan}/${target}</span>` : "");
  return `<div class="v6-stat-card theme-${theme}"><div class="v6-stat-top"><div class="v6-label-wrap"><div class="v6-icon-circle">${icon}</div><div class="v6-title-group"><span class="v6-title">${escapeHTML(title)}</span>${badge}</div></div><div class="v6-pct">${pct}<span>%</span></div></div><div class="v6-progress-area"><div class="v6-fraction-row"><span class="v6-sub-note">${escapeHTML(subNote || "")}</span><span class="v6-fraction">${cur}/${target}${escapeHTML(unit)}</span></div><div class="v6-bar-track"><div class="v6-bar-plan" style="width:${planPct}%;"></div><div class="v6-bar-fill" style="width:${pct}%;"></div></div></div></div>`;
}

function _renderCourseBridgeHtml(c, openBridgeIds) {
  const br = typeof getCourseCareerBridge === "function" ? getCourseCareerBridge(c.id) : null;
  if (!br) return "";
  const isOpen = openBridgeIds && openBridgeIds.has(c.id) ? "open" : "";
  return `
    <details class="course-bridge-details" data-bridge-id="${escapeHTML(c.id)}" ${isOpen}>
      <summary>🔍 현장 쓰임 · 저수학 공부팁 · 면접 질문</summary>
      <div class="course-bridge-body">
        <div><strong>🏭 현장 쓰임새:</strong> ${escapeHTML(br.fieldUse)}</div>
        <div style="margin-top:3px;"><strong>💡 공부 포인트:</strong> ${escapeHTML(br.studyTip)}</div>
        ${Array.isArray(br.tools) && br.tools.length ? `<div class="tags" style="margin:5px 0 3px;">${br.tools.map((t) => `<span class="tag neutral">🔧 ${escapeHTML(t)}</span>`).join("")}</div>` : ""}
        ${Array.isArray(br.interviewQ) && br.interviewQ.length ? `<div style="margin-top:4px;"><strong>🎤 면접 단골 질문:</strong><ul>${br.interviewQ.map((q) => `<li>${escapeHTML(q)}</li>`).join("")}</ul></div>` : ""}
        <div style="margin-top:6px; display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn-sub btn-preset" style="padding:3px 8px; font-size:0.72rem;" data-id="${escapeHTML(c.id)}" onclick="askAiAboutCourse(this.dataset.id)">🤖 AI로 쉽게 풀기</button>
          ${br.labKw ? `<button type="button" class="btn-sub" style="padding:3px 8px; font-size:0.72rem;" data-kw="${escapeHTML(br.labKw)}" onclick="navigateToAppSection('explore','labs',{labSearch:this.dataset.kw})">🔬 연구실(${escapeHTML(br.labKw)}) ↗</button>` : ""}
        </div>
      </div>
    </details>`;
}

function renderCourseCard(c, ctx, opts = {}) {
  const { byId, grades, s, tMap, archiveList = [], openBridgeIds } = ctx;
  const aType = c.academicType || "majorElec";
  const g = grades[c.id] || "", broken = s.brokenCourseIds.has(c.id), [tLabel, tCls] = tMap[aType] || tMap.majorElec;
  const moved = s.simCfg.overrides[c.id] && s.simCfg.overrides[c.id] !== c.sem ? `원래: ${c.sem}` : "";
  const termMismatch = s.termMismatchIds && s.termMismatchIds.has(c.id);
  const openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(c) : (c.openTerm || "both");
  const mathLoad = typeof getCourseMathLoad === "function" ? getCourseMathLoad(c) : (c.mathLoad || "low");
  const isTechCourse = aType === "majorReq" || aType === "majorElec" || aType === "majorBasic" || aType === "basicLib";
  const mathBadge = isTechCourse
    ? (mathLoad === "low" ? `<span class="tag green">📉 수학↓</span>` : (mathLoad === "high" ? `<span class="tag red">📐 수식↑</span>` : ""))
    : "";
  const pNames = (c.prereqIds || []).map((pid) => byId[pid]?.name?.split(" [")[0]?.split(" (")[0] || pid);
  const pParts = [...(pNames.length ? [`선수: ${pNames.join(", ")}`] : []), ...(c.designStep === 3 ? ["요소설계 2과목+(1선이수)"] : [])];
  const displayName = opts.stripBalanceSuffix ? c.name.replace(/\s*\[(역사와 사상|경제와 사회|문화와 예술|융합과 창의)\]\s*$/, "") : c.name;
  const shortName = c.name.split(" [")[0].split(" (")[0];
  const balAbeekBadge = aType === "balance" ? (c.isAbeekGeSel ? `<span class="tag green">ABEEK 지정</span>` : `<span class="tag neutral">ABEEK✕</span>`) : "";
  const cautionBadge = c.id === "ge-c4" ? `<span class="tag red">혼동주의</span>` : (c.id === "ge-ec4" ? `<span class="tag orange">미개설이력</span>` : "");
  const capturable = isGradeEarned(g) && (aType === "majorReq" || aType === "majorElec" || c.isLab || c.designStep > 0 || c.custom || ["ge-e3", "ge-e4", "ge-eng"].includes(c.id));
  const archivedAlready = capturable && archiveList.some((a) => a.sourceCourseId === c.id || (shortName.length >= 3 && String(a.title || "").includes(shortName)));

  return `<div class="course-card cat-${escapeHTML(aType)} p-${escapeHTML(c.priority)} ${g === "PLAN" ? "planned" : (isGradeEarned(g) ? "taken" : "")} ${broken ? "prereq-warn" : ""}"><div class="course-head"><div class="course-name">${escapeHTML(displayName)}</div><div style="display:flex; align-items:center; gap:4px; flex-shrink:0;"><select class="grade-sel" aria-label="${escapeHTML(c.name)} 성적" data-id="${escapeHTML(c.id)}" onchange="setCourseGrade(this.dataset.id, this.value)">${GRADE_OPTIONS.map((o) => `<option value="${o.val}" ${g === o.val ? "selected" : ""}>${o.label}</option>`).join("")}</select>${c.custom ? `<button type="button" class="btn-del" data-id="${escapeHTML(c.id)}" onclick="deleteCustomCourse(this.dataset.id)" title="삭제">✕</button>` : ""}</div></div><div class="tags" style="margin:2px 0;"><span class="tag ${tCls}">${tLabel} ${c.credits}학점</span>${c.code ? `<span class="tag neutral">${escapeHTML(c.code)}</span>` : ""}${mathBadge}${c.priority === "must" ? `<span class="tag cat-must">⭐ 핵심</span>` : ""}${c.abeekCat === "msc" ? `<span class="tag cat-basic">MSC</span>` : ""}${c.isAbeekGeReq ? `<span class="tag purple">전문교양 인필</span>` : ""}${balAbeekBadge}${cautionBadge}${c.isGenArea ? `<span class="tag neutral">일반영역</span>` : ""}${c.designStep ? `<span class="tag red">설계${c.designStep === 1 ? "① 기초(3)" : c.designStep === 2 ? `② 요소(${c.designCredits || 2})` : "③ 캡스톤(3)"}</span>` : ""}${c.isLab ? `<span class="tag green">🧪 실험</span>` : ""}${moved ? `<span class="tag orange">↔ ${escapeHTML(moved)}</span>` : ""}${termMismatch ? `<span class="tag red">⚠️ ${escapeHTML(openTerm)}학기 개설</span>` : ""}${archivedAlready ? `<span class="tag green">🗂️ 실습기록됨</span>` : ""}${c.coding !== "없음" ? `<span class="tag ${c.priority === "avoid" ? "orange" : "purple"}">코딩: ${escapeHTML(c.coding)}</span>` : ""}</div>${pParts.length ? `<div><span class="prereq-badge ${broken ? "broken" : (g ? "ok" : "")}">${broken ? "🚨" : (g ? "✅" : "🔗")} ${escapeHTML(pParts.join(" + "))}</span></div>` : ""}<div class="course-tip">${escapeHTML(c.tip)}</div>${_renderCourseBridgeHtml(c, openBridgeIds)}${capturable ? `<div style="margin-top:6px; display:flex; justify-content:flex-end;"><button type="button" class="btn-sub" data-id="${escapeHTML(c.id)}" onclick="openCourseCaptureModal(this.dataset.id)" style="padding:3px 9px; font-size:0.73rem;">${archivedAlready ? "➕ 실습기록 추가" : "📝 30초 실습기록"}</button></div>` : ""}</div>`;
}

function renderBalanceSubgroups(items, ctx) {
  const { grades } = ctx;
  const defs = [
    { key: "history", title: "① 역사와 사상", meta: "ABEEK 지정 2 · 일반 2", collapsible: false },
    { key: "economy", title: "② 경제와 사회", meta: "ABEEK 지정 2 · 일반 3", collapsible: false },
    { key: "culture", title: "③ 문화와 예술", meta: "ABEEK 지정 2 · 일반 2", collapsible: false },
    { key: "fusion", title: "④ 융합과 창의", meta: "2026-1 신설 · ABEEK 전체 불인정", collapsible: true },
    { key: "other", title: "기타 / 직접 추가 균형·교양", meta: "사용자 등록", collapsible: false }
  ];
  const sortFn = (a, b) => ((b.isAbeekGeSel ? 1 : 0) - (a.isAbeekGeSel ? 1 : 0)) || ((a.priority === "must" ? 0 : 1) - (b.priority === "must" ? 0 : 1)) || (a.code || "").localeCompare(b.code || "");
  return defs.map((d) => {
    const group = items.filter((c) => ((c.balanceArea && BALANCE_AREA_LABELS[c.balanceArea]) ? c.balanceArea : "other") === d.key).sort(sortFn);
    if (!group.length) return "";
    const earnedCnt = group.filter((c) => isGradeEarned(grades[c.id])).length;
    const planCnt = group.filter((c) => grades[c.id] === "PLAN").length;
    const stText = earnedCnt ? `이수 ${earnedCnt}` : (planCnt ? `예정 ${planCnt}` : "미선택");
    const stCls = earnedCnt ? "green" : (planCnt ? "" : "orange");
    const cardsHtml = `<div class="course-grid">${group.map((c) => renderCourseCard(c, ctx, { stripBalanceSuffix: true })).join("")}</div>`;
    if (d.collapsible) {
      const openAttr = (currentCourseFilter === "fusion" || earnedCnt > 0 || planCnt > 0) ? "open" : "";
      return `<details class="bal-details" ${openAttr}><summary><span>▸ ${escapeHTML(d.title)} <small>(${group.length}과목 · ${escapeHTML(d.meta)})</small></span><span class="tag ${stCls}">${stText}</span></summary><div style="margin-top:10px;">${cardsHtml}</div></details>`;
    }
    return `<div class="bal-group"><div class="bal-group-hdr"><span>${escapeHTML(d.title)} <small>(${group.length}과목 · ${escapeHTML(d.meta)})</small></span><span class="tag ${stCls}">${stText}</span></div>${cardsHtml}</div>`;
  }).join("");
}

function renderCourses() {
  const all = getAllCourses(), byId = Object.fromEntries(all.map((c) => [c.id, c]));
  const grades = getCourseGradesMap(), s = computeAcademicStats();
  const ac = GRAD_RULES_ACADEMIC_25, ab = GRAD_RULES_ABEEK_25;
  const archiveList = readJson(KEYS.archive, []);

  setText("gpa-overall", `${s.overallGpa.toFixed(2)} / 4.50`);
  setText("gpa-overall-sub", s.overallGradedCr ? `성적 입력 ${s.overallGradedCr}학점 · 백분율 ${calcGpaPct(s.overallGpa)}점` : "성적 입력 과목 0학점");
  setText("gpa-major", `${s.majorGpa.toFixed(2)} / 4.50`);
  setText("gpa-major-sub", s.majorGradedCr ? `전공 ${s.majorGradedCr}학점 · 백분율 ${calcGpaPct(s.majorGpa)}점 (권장 3.50+)` : "전공 성적 0학점 (취업 권장 3.50+)");
  setText("credit-summary", `${s.totalEarned} / ${ac.total} 학점`);
  const freeNote = s.freeElecWithPlan > 0 ? `교선/자선 ${s.freeElecEarned}${s.freeElecWithPlan > s.freeElecEarned ? `(예정포함 ${s.freeElecWithPlan})` : ""}` : "";
  const extNote = Number(s.meta.extraCredits) > 0 ? `기타 ${s.meta.extraCredits}` : "";
  const tail = [freeNote, extNote].filter(Boolean).join(" · ");
  setText("credit-plan-sub", `수강예정 포함 ${s.totalWithPlan}학점${tail ? ` (${tail} 포함)` : ""}`);
  setText("major-overflow-note", s.majorReqOverflowEarned > 0 ? `전필 초과 ${s.majorReqOverflowEarned}학점 → 전선 자동 이월됨` : (s.majorReqOverflowWithPlan > 0 ? `예정 포함 초과 ${s.majorReqOverflowWithPlan}학점 → 전선 이월 예정` : "전필 33학점 초과분은 전공선택으로 자동 이월"));
  updateGpaSimulator(s);

  const acGrid = document.getElementById("academic-visual-grid");
  if (acGrid) acGrid.innerHTML = [
    renderVisualCard({ theme: "blue", icon: "📖", title: "전공기초", cur: s.majorBasicEarned, plan: s.majorBasicWithPlan, target: ac.majorBasic, unit: "학점", subNote: "확통·C·고C·선대·공수1" }),
    renderVisualCard({ theme: "sky", icon: "🔖", title: "전공필수", cur: s.majorReqEarned, plan: s.majorReqWithPlan, target: ac.majorReq, unit: "학점", subNote: s.majorReqOverflowEarned > 0 ? `초과 ${s.majorReqOverflowEarned}학점 전선이월` : "16과목 풀 중 33학점" }),
    renderVisualCard({ theme: "green", icon: "🚀", title: "전공선택", cur: s.majorElecEarned, plan: s.majorElecWithPlan, target: ac.majorElec, unit: "학점", subNote: "전필 초과분 자동 합산" }),
    renderVisualCard({ theme: "purple", icon: "📘", title: "교양필수", cur: s.libEarned, plan: s.libWithPlan, target: ac.libTotal, unit: "학점", subNote: `공통${s.commonEarned}/13 · 균형${s.balanceEarned}/9 · 학기${s.basicLibEarned}/9` }),
    renderVisualCard({ theme: "amber", icon: "🏅", title: "졸업인증", cur: Math.min(s.certPassedCount, ac.certMinCount), plan: Math.min(s.certPassedCount, ac.certMinCount), target: ac.certMinCount, unit: "개", subNote: "영어·고전독서·SW코딩 중 2개" }),
    renderVisualCard({ theme: "indigo", icon: "🎓", title: "총 졸업학점", cur: s.totalEarned, plan: s.totalWithPlan, target: ac.total, unit: "학점", subNote: `잔여 ${Math.max(0, ac.total - s.totalEarned)}학점` })
  ].join("");

  const abDefs = [
    { label: "전문교양", cur: s.abeekGeEarned, plan: s.abeekGeWithPlan, target: ab.ge, unit: "학점", note: `인필 ${s.abeekGeReqEarned}/8 · 지정 ${s.abeekGeSelEarnedCount}/2과목` },
    { label: "MSC (9과목)", cur: s.abeekMscEarned, plan: s.abeekMscWithPlan, target: ab.msc, unit: "학점" },
    { label: "공학주제(전공)", cur: s.abeekMajorEarned, plan: s.abeekMajorWithPlan, target: ab.major, unit: "학점" },
    { label: "일반영역(15택)", cur: s.genAreaEarned, plan: s.genAreaWithPlan, target: ab.genArea, unit: "학점" },
    { label: "설계학점", cur: s.designEarned, plan: s.designWithPlan, target: ab.design, unit: "학점" },
    { label: "실험필수", cur: s.labEarned, plan: s.labWithPlan, target: ab.labCount, unit: "과목" }
  ];
  setText("abeek-summary-badge", `${abDefs.filter((d) => d.cur >= d.target).length}/6 항목 충족`);
  const abEl = document.getElementById("abeek-gauges");
  if (abEl) abEl.innerHTML = abDefs.map((g) => `<div class="gauge-card ${g.cur >= g.target ? "done" : ""}"><div class="gauge-top"><span>${escapeHTML(g.label)}</span><span>${g.cur}/${g.target}${g.unit}</span></div><div class="gauge-bar"><div class="gauge-plan" style="width:${Math.min(100, Math.round((g.plan / g.target) * 100))}%;"></div><div class="gauge-fill" style="width:${Math.min(100, Math.round((g.cur / g.target) * 100))}%;"></div></div><div class="gauge-sub">${g.cur >= g.target ? "✅ 충족 완료" : (g.plan > g.cur ? `예정포함 ${g.plan}/${g.target}${g.unit}` : `${g.target - g.cur}${g.unit} 남음`)}${g.note ? ` · ${escapeHTML(g.note)}` : ""}</div></div>`).join("");

  const balBox = document.getElementById("balance-guide-box");
  if (balBox) {
    const areaDefs = [
      { key: "history", title: "① 역사와 사상 (4)", options: "ABEEK 지정: 세계사 · 동서양의사상과윤리" },
      { key: "economy", title: "② 경제와 사회 (5)", options: "ABEEK 지정: 경영학(추천) · 경제학" },
      { key: "culture", title: "③ 문화와 예술 (4)", options: "ABEEK 지정: 컴퓨터게임과메타버스 · 융합예술의이해" },
      { key: "fusion", title: "④ 융합과 창의 (9)", options: "2026-1 신설 균필 · ABEEK 불인정" }
    ];
    balBox.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;"><strong style="font-size:0.85rem;">🎯 균형교양 4영역 중 3영역(9학점) × ABEEK 지정 6택2 체크</strong><span class="tag ${s.balanceAreasEarnedCount >= 3 && s.abeekGeSelEarnedCount >= 2 ? "green" : "orange"}">영역 이수 ${Math.min(s.balanceAreasEarnedCount, 3)}/3 (예정포함 ${Math.min(s.balanceAreasActiveCount, 3)}/3) · ABEEK 지정 ${s.abeekGeSelActiveCount}/2과목</span></div><div class="balance-grid">${areaDefs.map((a) => {
      const info = s.balanceAreas[a.key], tot = info.earned.length + info.planned.length;
      return `<div class="balance-card ${tot >= 2 ? "warn" : (info.earned.length ? "ok" : "")}"><div class="balance-card-head"><span>${escapeHTML(a.title)}</span><span style="font-size:0.72rem;">${info.earned.length ? "✅ 이수" : (info.planned.length ? "📅 예정" : "미선택")}${tot >= 2 ? " (중복)" : ""}</span></div><div style="color:var(--muted); font-size:0.75rem;">${tot ? `선택: <strong>${escapeHTML([...info.earned, ...info.planned].join(", "))}</strong>` : escapeHTML(a.options)}</div></div>`;
    }).join("")}</div>`;
  }

  const alertBox = document.getElementById("prereq-alerts");
  if (alertBox) {
    const blocks = [];
    if (s.dangerAlerts.length) blocks.push(`<div class="info-box danger"><strong>🚨 선후수 · 설계 · ABEEK 위반 경고 (${s.dangerAlerts.length}건)</strong><ul>${s.dangerAlerts.map((a) => `<li>${escapeHTML(a)}</li>`).join("")}</ul></div>`);
    if (s.warnAlerts.length) blocks.push(`<div class="info-box gap"><strong>⚠️ 이수 요건 점검 필요 (${s.warnAlerts.length}건)</strong><ul>${s.warnAlerts.map((a) => `<li>${escapeHTML(a)}</li>`).join("")}</ul></div>`);
    if (!s.dangerAlerts.length && (s.takenCourses.length + s.plannedCourses.length) > 0) blocks.push(`<div class="info-box ok"><strong>✅ 선후수 · 설계순서 · ABEEK 6택2 검증 정상</strong> (지정교양 ${s.abeekGeSelActiveCount}/2 · 요소설계 ${s.elemActiveCount}/2 · 설계 ${s.designWithPlan}/9 · 실험 ${s.labWithPlan})</div>`);
    if (s.tipAlerts.length) blocks.push(`<div class="info-box"><strong>💡 25학번 맞춤 전략 가이드</strong><ul>${s.tipAlerts.map((a) => `<li>${escapeHTML(a)}</li>`).join("")}</ul></div>`);
    alertBox.innerHTML = blocks.join("");
  }

  setText("classic-total", `${s.classicTotal}/10`);
  const clsPill = document.getElementById("classic-status-pill");
  if (clsPill) { clsPill.textContent = s.classicPassed ? "충족" : "미충족"; clsPill.classList.toggle("ok", s.classicPassed); }
  setText("cert-pass-badge", s.certPassedCount >= 2 ? `✅ ${s.certPassedCount}/3 충족 완료` : `${s.certPassedCount}/2 통과 필요`);
  setText("course-progress", `이수완료 ${s.takenCourses.length} · 수강예정 ${s.plannedCourses.length}`);

  const miniStatus = document.getElementById("course-mini-status");
  if (miniStatus) {
    miniStatus.innerHTML = `
      <span class="tag purple">총학점 ${s.totalEarned}/${ac.total} (예정 ${s.totalWithPlan})</span>
      <span class="tag ${s.majorReqEarned >= ac.majorReq ? "green" : "neutral"}">전필 ${s.majorReqEarned}/${ac.majorReq}</span>
      <span class="tag ${s.majorElecEarned >= ac.majorElec ? "green" : "neutral"}">전선 ${s.majorElecEarned}/${ac.majorElec}</span>
      <span class="tag ${s.dangerAlerts.length ? "red" : "green"}">${s.dangerAlerts.length ? `🚨 경고 ${s.dangerAlerts.length}건` : "선후수 정상"}</span>
      <button type="button" class="btn-sub" style="margin-left:auto; padding:4px 9px; font-size:0.74rem;" onclick="switchSubTab('grad')">📊 졸업요건 자세히 ↗</button>`;
  }

  const kw = (document.getElementById("course-search")?.value || "").trim().toLowerCase();
  const collapseY1 = !!document.getElementById("toggle-collapse-year1")?.checked && !kw;

  const filtered = all.filter((c) => {
    const g = grades[c.id] || "", aType = c.academicType || "majorElec";
    const mLoad = typeof getCourseMathLoad === "function" ? getCourseMathLoad(c) : (c.mathLoad || "low");
    let filterOk = true;
    if (currentCourseFilter === "lowmath") filterOk = mLoad === "low";
    else if (currentCourseFilter === "lib") filterOk = aType === "common" || aType === "balance" || aType === "basicLib";
    else if (currentCourseFilter === "balance") filterOk = aType === "balance";
    else if (currentCourseFilter === "abeekGe") filterOk = c.abeekCat === "ge";
    else if (currentCourseFilter === "fusion") filterOk = c.balanceArea === "fusion";
    else if (currentCourseFilter === "msc") filterOk = c.abeekCat === "msc";
    else if (currentCourseFilter === "majorReq" || currentCourseFilter === "majorElec") filterOk = aType === currentCourseFilter;
    else if (currentCourseFilter === "genArea") filterOk = !!c.isGenArea;
    else if (currentCourseFilter === "must" || currentCourseFilter === "avoid") filterOk = c.priority === currentCourseFilter;
    else if (currentCourseFilter === "design") filterOk = !!(c.designStep || c.isLab);
    else if (currentCourseFilter === "pending") filterOk = !isGradeEarned(g);
    if (!filterOk) return false;
    if (!kw) return true;
    return `${c.name} ${c.code || ""} ${c.tip || ""} ${(c.tracks || []).join(" ")}`.toLowerCase().includes(kw);
  });

  const semesters = ["1학년 1학기", "1학년 2학기", "2~4학년 공통필수", "2~4학년 균형·전문교양", "2학년 1학기", "2학년 2학기", "계절학기", "3학년 1학기", "3학년 2학기", "4학년 1학기", "4학년 2학기"];
  const tMap = {
    freeElec: ["교선/자선", "cat-free"], common: ["공통필수", "cat-common"], balance: ["균형교양", "cat-balance"],
    basicLib: ["학문기초", "cat-basic"], majorBasic: ["전공기초", "cat-mbasic"], majorReq: ["전필", "cat-mreq"], majorElec: ["전선", "cat-melec"]
  };
  const box = document.getElementById("course-tree-list");
  if (!box) return;

  // 열려 있던 과목 브리지 & 접힘 학기 상태 보존
  const openBridgeIds = new Set(Array.from(box.querySelectorAll(".course-bridge-details[open]")).map((d) => d.dataset.bridgeId).filter(Boolean));
  const ctx = { byId, grades, s, tMap, archiveList: Array.isArray(archiveList) ? archiveList : [], openBridgeIds };

  const legendHtml = `<div class="course-legend-bar"><div class="legend-cats"><span class="legend-item"><i class="lg-dot mreq"></i>전필</span><span class="legend-item"><i class="lg-dot mbasic"></i>전공기초</span><span class="legend-item"><i class="lg-dot melec"></i>전선</span><span class="legend-item"><i class="lg-dot common"></i>공통·균필</span><span class="legend-item"><i class="lg-dot basic"></i>학문기초</span><span class="legend-item"><i class="lg-dot free"></i>교선/자선</span></div><div class="legend-states">좌측 바: <span class="lg-state done">이수완료</span> · <span class="lg-state plan">수강예정</span></div></div>`;

  const semHtml = semesters.map((sem) => {
    const items = filtered.filter((c) => getEffectiveSem(c, s.simCfg) === sem);
    if (!items.length) return "";
    const semE = items.filter((c) => isGradeEarned(grades[c.id])).reduce((a, c) => a + (Number(c.credits) || 3), 0);
    const semP = items.filter((c) => grades[c.id] === "PLAN").reduce((a, c) => a + (Number(c.credits) || 3), 0);
    const bodyHtml = sem === "2~4학년 균형·전문교양" ? renderBalanceSubgroups(items, ctx) : `<div class="course-grid">${items.map((c) => renderCourseCard(c, ctx)).join("")}</div>`;

    const isY1 = sem === "1학년 1학기" || sem === "1학년 2학기";
    if (isY1 && collapseY1 && semE > 0 && currentCourseFilter !== "pending") {
      return `<details class="sem-collapse-details"><summary><span>▸ ${escapeHTML(sem)} <small style="font-weight:600; color:var(--muted);">(${items.length}과목 · 클릭하여 펼치기)</small></span><span class="sem-summary-pill">이수 ${semE}학점 · 예정 ${semP}학점</span></summary><div style="margin-top:10px;">${bodyHtml}</div></details>`;
    }
    return `<div class="sem-group"><div class="sem-title"><span>${escapeHTML(sem)}</span><span class="sem-summary-pill">이수 ${semE}학점 · 예정 ${semP}학점</span></div>${bodyHtml}</div>`;
  }).join("");

  box.innerHTML = semHtml ? (legendHtml + semHtml) : `<p class="subtext">해당 검색·필터 조건의 과목이 없습니다.</p>`;
}