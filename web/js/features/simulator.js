// ==========================================================
// Career & Academic OS (v8.0) 2~4학년 학기별 이수계획 시뮬레이터
//  - 개설 학기(1/2학기) 불일치 · ABEEK 설계 임계경로(Critical Path) 데드락 경보
//  - 수강신청 TOP 10 랭커: 졸업·ABEEK + 40직무(소거법 관심군 반영) + 북마크 연구실 + 수학 부담 최적화
//  - 학기별 고수학 과목 집중(2과목+) 자동 경보 · 랭커 접힘 상태 보존
// ==========================================================

const HW11_SIM_PRESET = {
  "2학년 1학기": ["ge-eng", "msc-bphys", "m-21-elec", "m-21-logic", "m-21-math2", "ge-e3"],
  "2학년 2학기": ["m-22-pe", "m-22-d1", "m-22-sig", "m-22-lab", "ge-e1", "ge-e6"],
  "3학년 1학기": ["m-31-ec1", "m-31-semi", "m-31-em1", "m-31-comm", "m-31-dcomm", "m-31-optlab"],
  "3학년 2학기": ["m-32-opto", "m-32-dcomm2", "m-32-ec2", "m-32-disp", "m-32-em2", "m-32-d2"],
  "4학년 1학기": ["m-41-d2ec", "m-41-capA", "m-41-fab", "m-41-rf", "m-41-wireless", "m-41-g1"],
  "4학년 2학기": ["m-42-ant", "m-42-led", "m-42-g2", "m-42-kmooc"]
};

const HW11_LOWMATH_PRESET = {
  "2학년 1학기": ["ge-eng", "msc-bphys", "m-21-elec", "m-21-logic", "ge-e3", "ge-e1"],
  "2학년 2학기": ["m-22-pe", "m-22-d1", "m-22-sig", "m-22-lab", "ge-e6"],
  "3학년 1학기": ["m-31-ec1", "m-31-semi", "m-31-em1", "m-31-comm", "m-31-dcomm", "m-31-optlab"],
  "3학년 2학기": ["m-32-opto", "m-32-dcomm2", "m-32-ec2", "m-32-disp", "m-32-d2", "m-41-optcomm"],
  "4학년 1학기": ["m-41-d2ec", "m-41-capA", "m-41-fab", "m-41-specA", "m-41-wireless", "m-41-g1"],
  "4학년 2학기": ["m-42-led", "m-42-nextg", "m-42-dctrl", "m-42-g2", "m-42-kmooc"]
};

const RANKER_SEMESTERS = ["2학년 1학기", "2학년 2학기", "3학년 1학기", "3학년 2학기", "4학년 1학기", "4학년 2학기"];
const simRankerState = { targetSem: "", onlyOpenTerm: true };

const LAB_COURSE_TOPIC_RULES = [
  { labKws: ["광학", "레이저", "광반도체", "광도파로", "led", "홀로그램", "hologram", "광의료"], courseKws: ["광학", "광전자", "광통신", "led", "디스플레이"] },
  { labKws: ["반도체", "소자", "실리콘", "태양전지", "나노", "양자"], courseKws: ["기초전자물리", "물리전자", "고급물리전자", "반도체", "전자소자", "양자전자", "공정실험"] },
  { labKws: ["아날로그", "vlsi", "혼성신호", "fpd", "회로", "soc"], courseKws: ["전기회로", "전자회로", "디지털논리", "디스플레이", "전자소자설계"] },
  { labKws: ["emc", "안테나", "전자파", "전자장", "레이더", "레이다", "라이다", "메타", "rf"], courseKws: ["전자기", "초고주파", "안테나", "무선통신", "신호및시스템", "전기회로실험"] },
  { labKws: ["로봇", "로보틱스", "제어", "무선충전"], courseKws: ["자동제어", "디지털제어", "전기회로실험", "신호및시스템", "전자회로"] },
  { labKws: ["통신", "신호처리", "영상", "비디오", "음향", "네트워크"], courseKws: ["통신이론", "데이터통신", "디지털통신", "무선통신", "차세대이동통신", "신호및시스템", "디지털신호처리", "영상처리", "음성처리", "랜덤프로세스"] }
];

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
  quickPlanCourseToSem(courseId, sem);
}

function quickPlanCourseToSem(courseId, sem) {
  if (!courseId || !SIM_SEMESTERS.includes(sem)) return;
  const grades = getCourseGradesMap();
  grades[courseId] = "PLAN";
  saveCourseGradesMap(grades);
  const cfg = getSimConfig(), base = getAllCourses().find((c) => c.id === courseId);
  if (base && sem !== base.sem) cfg.overrides[courseId] = sem; else delete cfg.overrides[courseId];
  saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
}

function setSimRankerTargetSem(sem) {
  if (RANKER_SEMESTERS.includes(sem)) simRankerState.targetSem = sem;
  renderSimulator();
}

function toggleSimRankerOpenTerm(checked) {
  simRankerState.onlyOpenTerm = !!checked;
  renderSimulator();
}

function applyHw11RoadmapPreset() {
  const mathPref = document.getElementById("mathPref")?.value || "low";
  const preset = mathPref === "low" ? HW11_LOWMATH_PRESET : HW11_SIM_PRESET;
  const modeLabel = mathPref === "low" ? "비코딩·저수학 최적(공수2/전자기2/초고주파 제외)" : "비코딩 HW 표준";
  if (!confirm(`이수완료 성적은 보존하고, 미이수 필수·${modeLabel} 조합을 2~4학년에 자동 배치할까요?`)) return;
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

  Object.entries(preset).forEach(([sem, ids]) => ids.forEach((id) => placeIfNeeded(id, sem)));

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
    extraNotes.push("문제해결을위한글쓰기와발표 → 4학년 2학기 임시 배치");
  }

  saveCourseGradesMap(grades);
  saveSimConfigObj(cfg);
  renderCourses();
  renderSimulator();
  notifyAiContextUpdated();
  const extraMsg = extraNotes.length ? `\n\n[미이수 공통필수 추가 배치]\n- ${extraNotes.join("\n- ")}` : "";
  alert(`${modeLabel} 시간표 ${placed}과목을 자동 배치했습니다.${extraMsg}\n\n※ 실제 성적이 확정되면 교과목 탭에 먼저 입력한 뒤 미세 조정하세요.`);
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
  const openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(c) : (c.openTerm || "both");
  const mLoad = typeof getCourseMathLoad === "function" ? getCourseMathLoad(c) : (c.mathLoad || "low");
  const termTag = openTerm === "both" ? "" : `[${openTerm}학기] `;
  const mathTag = mLoad === "high" ? "[수식↑] " : "";
  let prefix = "";
  if (c.isAbeekGeReq) prefix = "[인필] ";
  else if (c.academicType === "common") prefix = "[공필] ";
  else if (c.academicType === "balance") prefix = c.isAbeekGeSel ? "[ABEEK지정] " : "[균필/비지정] ";
  else if (c.abeekCat === "msc") prefix = "[MSC] ";
  return `${prefix}${termTag}${mathTag}${shortName} (${c.credits})`;
}

function _inferDefaultRankerSem(stats, grades) {
  const grade = document.getElementById("grade")?.value || "2";
  if (grade === "2") {
    const done21 = isGradeEarned(grades?.["msc-bphys"]) && isGradeEarned(grades?.["m-21-elec"]);
    return done21 ? "2학년 2학기" : "2학년 1학기";
  }
  if (grade === "3") {
    const done31 = isGradeEarned(grades?.["m-31-ec1"]) || isGradeEarned(grades?.["m-31-semi"]);
    return done31 ? "3학년 2학기" : "3학년 1학기";
  }
  const cr = stats?.totalEarned || 0;
  if (cr < 42) return "2학년 1학기";
  if (cr < 60) return "2학년 2학기";
  if (cr < 78) return "3학년 1학기";
  if (cr < 96) return "3학년 2학기";
  if (cr < 114) return "4학년 1학기";
  return "4학년 2학기";
}

function _normCourseTok(str) {
  return String(str || "").replace(/\([^)]*\)/g, "").replace(/\s+/g, "").toLowerCase();
}

function _expandJobSubjectNames(rawSubjects) {
  if (typeof expandSubjectTokens === "function") return expandSubjectTokens(rawSubjects);
  return String(rawSubjects || "").split(/[,/]/).map((x) => x.replace(/\([^)]*\)/g, "").trim()).filter(Boolean);
}

function _getTargetJobsForRanker() {
  if (typeof JOBS === "undefined" || !Array.isArray(JOBS)) return [];
  const codingPref = document.getElementById("codingPref")?.value || "low";
  const mathPref = document.getElementById("mathPref")?.value || "low";
  const workStyle = document.getElementById("workStyle")?.value || "people";
  const votes = typeof getExploreVotes === "function" ? getExploreVotes() : {};

  return JOBS.filter((j) => {
    if (j.exploreGroup && votes[j.exploreGroup] === "skip") return false;
    if (codingPref === "low" && j.codingLevel === "high") return false;
    if (mathPref === "low" && j.mathLevel === "high") return false;
    return true;
  }).map((j) => ({
    ...j,
    _liked: !!(j.exploreGroup && votes[j.exploreGroup] === "like")
  })).sort((a, b) => ((b._liked ? 2 : 0) - (a._liked ? 2 : 0)) || ((b.workStyle === workStyle ? 1 : 0) - (a.workStyle === workStyle ? 1 : 0)));
}

function _matchCourseToLabs(course, bookmarkedLabs) {
  if (!bookmarkedLabs.length) return [];
  const cText = `${course.name} ${(course.tracks || []).join(" ")}`.toLowerCase();
  const matchedProfs = [];
  bookmarkedLabs.forEach((lab) => {
    const lText = `${lab.track} ${lab.research} ${(lab.filterTags || []).join(" ")}`.toLowerCase();
    const hit = LAB_COURSE_TOPIC_RULES.some((rule) =>
      rule.labKws.some((lk) => lText.includes(lk)) && rule.courseKws.some((ck) => cText.includes(ck))
    );
    if (hit) matchedProfs.push(lab.prof.split(" ")[0]);
  });
  return [...new Set(matchedProfs)];
}

function computeTripleValueTop10(all, byId, grades, cfg, s, targetSem) {
  const targetRank = SEM_RANK[targetSem] || 3;
  const targetTerm = targetSem.includes("1학기") ? "1" : "2";
  const codingPref = document.getElementById("codingPref")?.value || "low";
  const mathPref = document.getElementById("mathPref")?.value || "low";
  const targetJobs = _getTargetJobsForRanker();
  const bmIds = readJson(KEYS.labBookmarks, []);
  const bookmarkedLabs = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).filter((l) => bmIds.includes(l.id));
  const aliasMap = { "전자기1": "전자기학1", "전자기2": "전자기학2", "반도체공학": "고급물리전자" };

  const candidates = all.filter((c) => {
    if (isGradeActive(grades[c.id])) return false;
    const openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(c) : (c.openTerm || "both");
    if (simRankerState.onlyOpenTerm && openTerm !== "both" && openTerm !== targetTerm) return false;
    return true;
  });

  return candidates.map((c) => {
    let gradPts = 0, jobPts = 0, labPts = 0, mathAdj = 0, penalty = 0;
    const reasons = [];
    const aType = c.academicType || "majorElec";
    const shortName = c.name.split(" [")[0].split(" (")[0];
    const openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(c) : (c.openTerm || "both");
    const mathLoad = typeof getCourseMathLoad === "function" ? getCourseMathLoad(c) : (c.mathLoad || "low");

    const missingPrereqs = [];
    (c.prereqIds || []).forEach((pid) => {
      const pg = grades[pid] || "", pre = byId[pid];
      if (!isGradeActive(pg)) missingPrereqs.push(pre ? pre.name.split(" [")[0].split(" (")[0] : pid);
      else if (pg === "PLAN" && pre) {
        const pRank = SEM_RANK[getEffectiveSem(pre, cfg)] || 0;
        const allowCo = c.designStep === 2 && pid === "m-22-d1";
        if (allowCo ? (pRank > targetRank) : (pRank >= targetRank)) {
          missingPrereqs.push(`${pre.name.split(" [")[0].split(" (")[0]}(선행필요)`);
        }
      }
    });
    if (c.designStep === 3) {
      const elemsBefore = all.filter((e) => e.designStep === 2 && isGradeActive(grades[e.id]) && (SEM_RANK[getEffectiveSem(e, cfg)] || 0) < targetRank).length;
      if (elemsBefore < 1) missingPrereqs.push("요소설계 선이수(1+)");
    }
    if (missingPrereqs.length) penalty -= 35;

    if (c.isAbeekGeReq) { gradPts += 46; reasons.push("필수 공필+ABEEK인필"); }
    else if (aType === "common") {
      if (c.id === "cc-career2" && targetRank < 5) { gradPts += 10; reasons.push("공필(3~4학년 권장)"); }
      else { gradPts += 34; reasons.push("미이수 공통필수"); }
    }
    if (c.abeekCat === "msc" && s.abeekMscWithPlan < GRAD_RULES_ABEEK_25.msc) { gradPts += 45; reasons.push("ABEEK MSC 완성"); }
    if (aType === "balance" && c.balanceArea && s.balanceAreas[c.balanceArea]) {
      const areaInfo = s.balanceAreas[c.balanceArea];
      const areaEmpty = (areaInfo.earned.length + areaInfo.planned.length) === 0;
      if (areaEmpty && c.isAbeekGeSel && s.abeekGeSelActiveCount < GRAD_RULES_ABEEK_25.geSelMinCount) { gradPts += 36; reasons.push("균필+ABEEK 1타2피"); }
      else if (areaEmpty && s.balanceAreasActiveCount < 3) { gradPts += 22; reasons.push("균필 3영역 충족"); }
      else penalty -= 12;
    }
    if (c.designStep === 1 && s.designWithPlan < GRAD_RULES_ABEEK_25.design) { gradPts += 44; reasons.push("설계① 임계경로"); }
    else if (c.designStep === 2 && s.elemActiveCount < GRAD_RULES_ABEEK_25.elementMinCount && c.priority !== "avoid") { gradPts += 35; reasons.push("설계② 요소설계"); }
    else if (c.designStep === 3 && s.designWithPlan < GRAD_RULES_ABEEK_25.design && !missingPrereqs.length) { gradPts += 38; reasons.push("설계③ 캡스톤"); }
    if (c.isLab && s.labWithPlan < GRAD_RULES_ABEEK_25.labCount && c.priority !== "avoid") { gradPts += 32; reasons.push("ABEEK 실험필수"); }
    if (aType === "majorReq" && s.majorReqWithPlan < GRAD_RULES_ACADEMIC_25.majorReq) { gradPts += 24; reasons.push("전공필수"); }
    else if (aType === "majorElec" && s.majorElecWithPlan < GRAD_RULES_ACADEMIC_25.majorElec && c.priority !== "avoid") gradPts += 10;
    if (c.isGenArea && s.genAreaWithPlan < GRAD_RULES_ABEEK_25.genArea) { gradPts += 10; reasons.push("일반영역"); }
    if (HW11_MAJOR_REQ_IDS.includes(c.id)) gradPts += 8;
    if (c.priority === "must" && aType !== "common") gradPts += 8;
    if (codingPref === "low" && c.priority === "avoid") penalty -= 32;
    else if (codingPref === "mid" && c.priority === "avoid") penalty -= 12;

    if (mathPref === "low") {
      if ((aType === "majorReq" || aType === "majorElec" || c.id === "ge-e3" || c.id === "ge-e4") && mathLoad === "low" && c.priority !== "avoid") {
        mathAdj += 8;
        if (!reasons.includes("📉 저수학 고효율")) reasons.push("📉 저수학 고효율");
      } else if (aType === "majorElec" && mathLoad === "high") mathAdj -= 14;
    }

    const cNorm = _normCourseTok(shortName);
    const matchedJobs = [];
    let likedJobHits = 0;
    targetJobs.forEach((job) => {
      const toks = _expandJobSubjectNames(job.subjects);
      const hit = toks.some((tok) => {
        const tn = _normCourseTok(tok), an = _normCourseTok(aliasMap[tok] || "");
        return cNorm === tn || (an && cNorm === an) || (tn.length >= 3 && cNorm.startsWith(tn));
      });
      if (hit) { matchedJobs.push(job.category); if (job._liked) likedJobHits++; }
    });
    if (matchedJobs.length) jobPts = Math.min(30, matchedJobs.length * 4 + likedJobHits * 5 + 4);

    const matchedLabs = _matchCourseToLabs(c, bookmarkedLabs);
    if (matchedLabs.length) labPts = Math.min(20, 14 + matchedLabs.length * 3);

    const totalScore = Math.max(0, gradPts + jobPts + labPts + mathAdj + penalty);
    return {
      course: c, shortName, openTerm, mathLoad, totalScore, gradPts, jobPts, labPts, mathAdj,
      likedJobHits, reasons: reasons.slice(0, 3), matchedJobs, matchedLabs, missingPrereqs
    };
  }).filter((item) => item.totalScore > 10)
    .sort((a, b) => (b.totalScore - a.totalScore) || (b.likedJobHits - a.likedJobHits) || (b.matchedJobs.length - a.matchedJobs.length))
    .slice(0, 10);
}

function ensureSimRankerContainer() {
  const flow = document.getElementById("sim-prereq-flow");
  if (!flow || !flow.parentNode) return null;
  let box = document.getElementById("sim-top10-ranker");
  if (!box) {
    box = document.createElement("div");
    box.id = "sim-top10-ranker";
    box.className = "sim-ranker-wrap";
    box.style.marginTop = "14px";
    flow.parentNode.insertBefore(box, flow.nextSibling);
  }
  return box;
}

function renderSimTop10Ranker(all, byId, grades, cfg, s, semGroups) {
  const box = ensureSimRankerContainer();
  if (!box) return;
  const wasOpen = box.querySelector("details") ? box.querySelector("details").open : false;
  if (!simRankerState.targetSem || !RANKER_SEMESTERS.includes(simRankerState.targetSem)) {
    simRankerState.targetSem = _inferDefaultRankerSem(s, grades);
  }
  const targetSem = simRankerState.targetSem;
  const targetShort = targetSem.replace("학년 ", "-").replace("학기", "");
  const curSemCr = (semGroups[targetSem] || []).reduce((acc, c) => acc + (Number(c.credits) || 3), 0);
  const remCr = cfg.maxCredits - curSemCr;
  const bmCount = (readJson(KEYS.labBookmarks, []) || []).length;
  const mathPref = document.getElementById("mathPref")?.value || "low";
  const top10 = computeTripleValueTop10(all, byId, grades, cfg, s, targetSem);

  const cardsHtml = top10.length ? top10.map((it, idx) => {
    const c = it.course;
    const willExceed = curSemCr + (Number(c.credits) || 3) > cfg.maxCredits;
    const openLabel = it.openTerm === "both" ? "1·2학기" : `${it.openTerm}학기`;
    const br = typeof getCourseCareerBridge === "function" ? getCourseCareerBridge(c.id) : null;
    const leftCol = it.missingPrereqs.length ? "var(--red)" : (idx < 3 ? "var(--primary)" : "var(--mint-dark)");
    return `
      <div style="border:1px solid var(--border); border-left:3.5px solid ${leftCol}; border-radius:10px; padding:10px 11px; background:#FFFFFF; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
            <div style="font-weight:800; font-size:0.85rem; line-height:1.3;">
              <span class="tag purple" style="margin:0 4px 0 0;">#${idx + 1}</span>${escapeHTML(it.shortName)} <small style="color:var(--muted);">(${c.credits}학점·${openLabel})</small>
            </div>
            <span class="tag green" style="margin:0; flex-shrink:0;">${it.totalScore}점</span>
          </div>
          <div class="tags" style="margin:5px 0 0;">
            ${it.mathLoad === "low" ? `<span class="tag green">📉 수학↓</span>` : (it.mathLoad === "high" ? `<span class="tag red">📐 수식↑</span>` : "")}
            ${it.reasons.map((r) => `<span class="tag neutral">${escapeHTML(r)}</span>`).join("")}
            ${it.likedJobHits ? `<span class="tag green">❤️ 관심군 직결</span>` : ""}
            ${it.matchedJobs.length ? `<span class="tag neutral">🗺️ 직무 ${it.matchedJobs.length}개</span>` : ""}
            ${it.matchedLabs.length ? `<span class="tag purple">🔬 ${escapeHTML(it.matchedLabs.slice(0, 2).join("·"))} 연구실</span>` : ""}
            ${it.missingPrereqs.length ? `<span class="tag red">🚨 선수: ${escapeHTML(it.missingPrereqs[0])}</span>` : ""}
          </div>
          ${br?.fieldUse ? `<div style="font-size:0.73rem; color:var(--muted); margin-top:4px; line-height:1.4;">🏭 ${escapeHTML(br.fieldUse.slice(0, 68))}${br.fieldUse.length > 68 ? "…" : ""}</div>` : ""}
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:2px;">
          <small style="color:${willExceed ? "var(--red)" : "var(--muted)"}; font-size:0.72rem;">${willExceed ? `⚠️ 담으면 ${targetShort} 상한 초과` : `졸업+${it.gradPts} · 직무+${it.jobPts}${it.mathAdj ? ` · 수학${it.mathAdj > 0 ? `+${it.mathAdj}` : it.mathAdj}` : ""}`}</small>
          <button type="button" class="btn-sub btn-preset" data-id="${escapeHTML(c.id)}" data-sem="${escapeHTML(targetSem)}" onclick="quickPlanCourseToSem(this.dataset.id, this.dataset.sem)" style="padding:3px 9px; font-size:0.73rem;">+ ${escapeHTML(targetShort)} PLAN</button>
        </div>
      </div>`;
  }).join("") : `<p class="subtext" style="margin:4px 0;">선택한 학기 조건에서 추가 추천할 미배치 과목이 없습니다.</p>`;

  box.innerHTML = `
    <details ${wasOpen ? "open" : ""} style="border:1px solid var(--border); border-radius:12px; padding:11px 14px; background:var(--surface);">
      <summary style="cursor:pointer; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-weight:800; font-size:0.88rem; list-style:none;">
        <span>🏆 수강신청 맞춤 가치 TOP 10 추천 <small style="font-weight:600; color:var(--muted);">(클릭하여 펼치고 학기에 담기)</small></span>
        <span class="tag ${remCr < 0 ? "red" : "purple"}" style="margin:0;">${escapeHTML(targetSem)} ${curSemCr}/${cfg.maxCredits}학점 (여유 ${Math.max(0, remCr)})</span>
      </summary>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin:10px 0;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:0.79rem;">
          <label for="sim-ranker-sem" style="margin:0; font-weight:700;">배치 목표 학기:</label>
          <select id="sim-ranker-sem" onchange="setSimRankerTargetSem(this.value)" style="width:auto; padding:4px 9px; font-size:0.79rem; font-weight:700;">
            ${RANKER_SEMESTERS.map((sem) => `<option value="${escapeHTML(sem)}" ${sem === targetSem ? "selected" : ""}>${escapeHTML(sem)}</option>`).join("")}
          </select>
          <label style="display:inline-flex; align-items:center; gap:4px; margin:0; cursor:pointer;">
            <input type="checkbox" ${simRankerState.onlyOpenTerm ? "checked" : ""} onchange="toggleSimRankerOpenTerm(this.checked)" />
            <span>해당 학기 개설 과목만</span>
          </label>
        </div>
        <small style="color:var(--muted);">${mathPref === "low" ? "📉 저수학 우선 모드" : "표준 모드"} · 북마크 연구실 ${bmCount}곳 반영</small>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 285px), 1fr)); gap:9px;">
        ${cardsHtml}
      </div>
    </details>`;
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

  const deadlockOnly = (s.designDeadlockAlerts || []).filter((m) => !s.dangerAlerts.includes(m));
  const termAlerts = s.termMismatchAlerts || [];
  const strip = document.getElementById("sim-summary-strip");
  if (strip) {
    const issueCnt = s.dangerAlerts.length + overAlerts.length + deadlockOnly.length;
    const k = (l, v, ok, bad) => `<div class="sim-kpi ${bad ? "bad" : (ok ? "ok" : "")}"><span>${l}</span><strong>${v}</strong></div>`;
    strip.innerHTML = [
      k("총학점(예정포함)", `${s.totalWithPlan}/130`, s.totalWithPlan >= 130, false),
      k("전필(초과이월)", `${s.majorReqWithPlan}/33`, s.majorReqWithPlan >= 33, false),
      k("전선(이월합산)", `${s.majorElecWithPlan}/39`, s.majorElecWithPlan >= 39, false),
      k("ABEEK MSC", `${s.abeekMscWithPlan}/27`, s.abeekMscWithPlan >= 27, false),
      k("일반영역", `${s.genAreaWithPlan}/24`, s.genAreaWithPlan >= 24, false),
      k("설계학점", `${s.designWithPlan}/9`, s.designWithPlan >= 9, false),
      k("실험필수", `${s.labWithPlan}/1+`, s.labWithPlan >= 1, false),
      k("위반/데드락", `${issueCnt}건`, issueCnt === 0 && termAlerts.length === 0, issueCnt > 0)
    ].join("");
  }

  const alertEl = document.getElementById("sim-alerts-box");
  if (alertEl) {
    const errs = [...overAlerts, ...s.dangerAlerts, ...deadlockOnly];
    const blocks = [];
    if (errs.length) blocks.push(`<div class="info-box danger"><strong>🚨 시뮬레이터 즉시 점검 · 설계 임계경로 경고 (${errs.length}건)</strong><ul>${errs.map((e) => `<li>${escapeHTML(e)}</li>`).join("")}</ul></div>`);
    if (termAlerts.length) blocks.push(`<div class="info-box gap"><strong>⚠️ 개설 학기(1/2학기) 불일치 확인 (${termAlerts.length}건)</strong><ul>${termAlerts.map((e) => `<li>${escapeHTML(e)}</li>`).join("")}</ul></div>`);
    if (!blocks.length) {
      blocks.push(
        (s.plannedCourses.length + s.takenCourses.length > 0)
          ? `<div class="info-box ok"><strong>✅ 학기 상한 · 개설학기 · 선후수 · 설계 임계경로 정상!</strong> (HW11: ${s.hw11ActiveCount}/11 · 균필 ${Math.min(s.balanceAreasActiveCount, 3)}/3영역 · ABEEK지정 ${s.abeekGeSelActiveCount}/2과목)</div>`
          : `<div class="info-box">상단 <strong>[🚀 비코딩 HW 최적 배치]</strong> 버튼을 누르거나 아래 <strong>TOP 10 추천</strong>을 펼쳐 과목을 추가하세요.</div>`
      );
    }
    alertEl.innerHTML = blocks.join("");
  }

  const flowEl = document.getElementById("sim-prereq-flow");
  if (flowEl) {
    const elems = all.filter((c) => c.designStep === 2 && isGradeActive(grades[c.id]));
    const capNode = isGradeActive(grades["m-41-capA"]) ? byId["m-41-capA"] : (isGradeActive(grades["m-42-capB"]) ? byId["m-42-capB"] : byId["m-41-capA"]);
    const geOk = s.abeekGeSelActiveCount >= 2 && s.balanceAreasActiveCount >= 3;
    flowEl.innerHTML = `
      <div class="flow-row"><span class="flow-row-label">공필 / 균필</span>${renderFlowNode(byId["ge-write"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["ge-phil"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["ge-eng"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["cc-startup"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["cc-career2"], grades, s.brokenCourseIds)}<span class="flow-node ${geOk ? "earned" : (s.abeekGeSelActiveCount ? "planned" : "")}">균필 ${Math.min(s.balanceAreasActiveCount, 3)}/3 · 지정 ${s.abeekGeSelActiveCount}/2</span></div>
      <div class="flow-row"><span class="flow-row-label">ABEEK 설계</span>${renderFlowNode(byId["m-22-d1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${elems.length >= 2 ? elems.slice(0, 3).map((e) => renderFlowNode(e, grades, s.brokenCourseIds)).join(" ") : `<span class="flow-node ${elems.length ? "planned" : ""}">요소설계 (${elems.length}/2과목)</span>`}<span class="flow-arrow">→</span>${renderFlowNode(capNode, grades, s.brokenCourseIds)}</div>
      <div class="flow-row"><span class="flow-row-label">필수 선후수</span>${renderFlowNode(byId["msc-calc1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-22-pe"], grades, s.brokenCourseIds)}<span class="flow-sep">|</span>${renderFlowNode(byId["m-22-sig"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-31-comm"], grades, s.brokenCourseIds)} ${renderFlowNode(byId["m-31-dsp"], grades, s.brokenCourseIds)}</div>
      <div class="flow-row"><span class="flow-row-label">회로 / 전자기</span>${renderFlowNode(byId["m-31-ec1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-32-ec2"], grades, s.brokenCourseIds)}<span class="flow-sep">|</span>${renderFlowNode(byId["m-31-em1"], grades, s.brokenCourseIds)}<span class="flow-arrow">→</span>${renderFlowNode(byId["m-32-em2"], grades, s.brokenCourseIds)}</div>`;
  }

  renderSimTop10Ranker(all, byId, grades, cfg, s, semGroups);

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
    const highMathCnt = items.filter((c) => (typeof getCourseMathLoad === "function" ? getCourseMathLoad(c) : c.mathLoad) === "high").length;
    const stCls = semCr > cap ? "over" : (semCr >= cap - 1 && sem !== "계절학기" ? "warn" : "");
    return `<div class="sim-sem-card ${stCls}"><div class="sim-sem-head"><span class="sim-sem-name">${escapeHTML(sem)}${highMathCnt >= 2 ? ` <span class="tag red" style="margin-left:4px; font-size:0.68rem;">📐 수식↑ ${highMathCnt}과목</span>` : ""}</span><span class="sim-cr-pill ${stCls}">${semCr} / ${cap}학점${semCr > cap ? " 초과!" : ""}</span></div><div class="sim-sem-bar"><div class="sim-sem-fill" style="width:${Math.min(100, Math.round((semCr / cap) * 100))}%;"></div></div><div class="sim-course-list">${items.length ? items.map((c) => {
      const g = grades[c.id] || "", earned = isGradeEarned(g), broken = s.brokenCourseIds.has(c.id);
      const termBad = s.termMismatchIds && s.termMismatchIds.has(c.id);
      const openTerm = typeof getCourseOpenTerm === "function" ? getCourseOpenTerm(c) : (c.openTerm || "both");
      const mLoad = typeof getCourseMathLoad === "function" ? getCourseMathLoad(c) : (c.mathLoad || "low");
      const geTag = c.isAbeekGeReq ? `<span class="tag purple">인필</span>` : (c.isAbeekGeSel ? `<span class="tag green">1타2피</span>` : (c.academicType === "balance" ? `<span class="tag orange">ABEEK✕</span>` : ""));
      return `<div class="sim-chip ${broken ? "broken" : (earned ? "earned" : "planned")}"><div class="sim-chip-top"><div class="sim-chip-title">${escapeHTML(c.name.split(" [")[0])} <small style="color:var(--muted);">(${c.credits})</small></div>${earned ? `<span class="tag green" style="flex-shrink:0;">완료 ${escapeHTML(g)}</span>` : `<div class="sim-chip-actions"><select class="sim-move-sel" aria-label="학기 이동" data-id="${escapeHTML(c.id)}" onchange="moveSimCourse(this.dataset.id, this.value)">${SIM_SEMESTERS.map((os) => `<option value="${escapeHTML(os)}" ${os === sem ? "selected" : ""}>${escapeHTML(os.replace("학년 ", "-").replace("학기", ""))}</option>`).join("")}</select><button type="button" class="btn-del" data-id="${escapeHTML(c.id)}" onclick="removeSimPlanned(this.dataset.id)" title="계획 해제">✕</button></div>`}</div><div class="sim-chip-meta">${mLoad === "high" ? `<span class="tag red">📐 수식↑</span>` : (mLoad === "low" && (c.academicType === "majorReq" || c.academicType === "majorElec") ? `<span class="tag green">📉 수학↓</span>` : "")}${HW11_MAJOR_REQ_IDS.includes(c.id) ? `<span class="tag yellow">HW11</span>` : ""}${geTag}${c.designStep ? `<span class="tag red">설계${c.designStep === 1 ? "①" : c.designStep === 2 ? "②" : "③"}</span>` : ""}${c.isLab ? `<span class="tag green">실험</span>` : ""}${c.abeekCat === "msc" ? `<span class="tag neutral">MSC</span>` : ""}${termBad ? `<span class="tag red">⚠️ ${escapeHTML(openTerm)}학기 개설</span>` : ""}${c.priority === "avoid" ? `<span class="tag orange">코딩↑</span>` : ""}${c.id === "m-41-fab" ? `<span class="tag red">폐강이력</span>` : ""}${c.id === "ge-c4" ? `<span class="tag red">혼동주의</span>` : ""}${c.id === "ge-ec4" ? `<span class="tag orange">미개설이력</span>` : ""}</div></div>`;
    }).join("") : `<div style="font-size:0.78rem; color:var(--muted); padding:10px 0; text-align:center;">배치된 과목 없음</div>`}</div><div class="sim-add-row"><select id="sim-add-sel-${escapeHTML(sem.replace(/\s+/g, "-"))}"><option value="">+ 미배치 과목 선택...</option>${unassigned.map((u) => `<option value="${escapeHTML(u.id)}">${escapeHTML(formatUnassignedOptionLabel(u))}</option>`).join("")}</select><button type="button" class="btn-sub" data-sem="${escapeHTML(sem)}" onclick="addSimCourseToSem(this.dataset.sem)">추가</button></div></div>`;
  }).join("");
}