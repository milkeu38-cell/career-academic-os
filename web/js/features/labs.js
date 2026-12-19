// ==========================================================
// Career & Academic OS (v7.3) 교수님 연구실 매칭 (29명 전수 DB)
// ==========================================================

let currentLabFilter = "recommended";

function filterLabs(filter, btn) {
  currentLabFilter = filter;
  document.querySelectorAll("#lab-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderLabs();
}

function showAllLabsAndSearch() {
  currentLabFilter = "all";
  document.querySelectorAll("#lab-filters .filter-btn").forEach((b) => b.classList.remove("active"));
  document.getElementById("btn-lab-all")?.classList.add("active");
  renderLabs();
}

function toggleLabBookmark(labId) {
  let bms = readJson(KEYS.labBookmarks, []);
  bms = bms.includes(labId) ? bms.filter((x) => x !== labId) : [...bms, labId];
  writeJson(KEYS.labBookmarks, bms);
  renderLabs();
  notifyAiContextUpdated();
}

async function copyLabEmail(labId) {
  const lab = (typeof SEJONG_LABS !== "undefined" ? SEJONG_LABS : []).find((l) => l.id === labId);
  if (!lab) return;
  try {
    await navigator.clipboard.writeText(lab.email);
    alert(`✅ ${lab.prof}님 이메일(${lab.email})을 복사했습니다.`);
  } catch {
    alert("클립보드 복사에 실패했습니다.");
  }
}

function renderLabs() {
  const box = document.getElementById("lab-list");
  if (!box || typeof SEJONG_LABS === "undefined") return;
  const bms = readJson(KEYS.labBookmarks, []);
  const keyword = (document.getElementById("lab-search")?.value || "").trim().toLowerCase();

  setText("lab-count-badge", `전체 ${SEJONG_LABS.length}명`);
  setText("btn-lab-rec", `⭐ 내 타겟 추천 (${SEJONG_LABS.filter((l) => l.group === "recommended" || l.recommended).length})`);
  setText("btn-lab-all", `전체 교수진 (${SEJONG_LABS.length})`);
  setText("btn-lab-comm", `📶 통신/신호/영상 (${SEJONG_LABS.filter((l) => l.group === "comm").length})`);
  setText("btn-lab-other", `ℹ️ 미기재/명예 (${SEJONG_LABS.filter((l) => l.group === "other").length})`);
  setText("btn-lab-bm", `🔖 북마크 (${SEJONG_LABS.filter((l) => bms.includes(l.id)).length})`);

  const matchesKeyword = (lab) => !keyword || `${lab.prof} ${lab.office} ${lab.phone || ""} ${lab.email} ${lab.track} ${lab.targetJobs} ${lab.research} ${lab.why}`.toLowerCase().includes(keyword);
  const filtered = SEJONG_LABS.filter((lab) => {
    let ok = true;
    if (currentLabFilter === "recommended") ok = lab.group === "recommended" || !!lab.recommended;
    else if (currentLabFilter === "comm" || currentLabFilter === "other") ok = lab.group === currentLabFilter;
    else if (currentLabFilter === "bookmarked") ok = bms.includes(lab.id);
    else if (currentLabFilter !== "all") ok = Array.isArray(lab.filterTags) ? lab.filterTags.includes(currentLabFilter) : `${lab.track} ${lab.research}`.includes(currentLabFilter);
    return ok && matchesKeyword(lab);
  });

  if (!filtered.length) {
    const anyMatches = keyword ? SEJONG_LABS.filter(matchesKeyword).length : 0;
    box.innerHTML = (keyword && currentLabFilter !== "all" && anyMatches > 0)
      ? `<div class="info-box" style="grid-column:1 / -1;">현재 탭에는 <strong>"${escapeHTML(keyword)}"</strong> 검색 결과가 없지만, 전체 ${SEJONG_LABS.length}명 중 <strong>${anyMatches}명</strong>이 검색되었습니다.<div style="margin-top:8px;"><button class="btn-sub" onclick="showAllLabsAndSearch()">전체 교수진(${SEJONG_LABS.length}명)에서 보기</button></div></div>`
      : `<p class="subtext" style="grid-column:1 / -1;">해당 조건의 교수님/연구실이 없습니다.</p>`;
    return;
  }

  const gMap = { recommended: { cls: "green", label: "⭐ 추천" }, comm: { cls: "", label: "통신·신호·영상" }, other: { cls: "orange", label: "참고/확인" } };
  box.innerHTML = filtered.map((lab) => {
    const isBm = bms.includes(lab.id), grp = lab.group || "recommended", gm = gMap[grp] || gMap.recommended;
    const phonePart = lab.phone && lab.phone !== "-" ? ` · ☎️ ${escapeHTML(lab.phone)}` : "";
    return `
      <div class="lab-card ${grp === "comm" ? "is-comm" : (grp === "other" ? "is-other" : "")} ${isBm ? "bookmarked" : ""}">
        <div class="lab-head">
          <div class="lab-prof-info">
            <div class="lab-prof-name">${escapeHTML(lab.prof)}</div>
            <div class="lab-meta">
              <div class="lab-meta-line"><span>📍 ${escapeHTML(lab.office)}${phonePart}</span></div>
              <div class="lab-meta-line"><span>✉️ ${escapeHTML(lab.email)}</span></div>
            </div>
          </div>
          <button class="btn-star ${isBm ? "on" : ""}" onclick="toggleLabBookmark('${escapeHTML(lab.id)}')">${isBm ? "⭐ 저장" : "☆ 북마크"}</button>
        </div>
        <div class="tags" style="margin:2px 0;">
          <span class="tag ${gm.cls}">${gm.label}</span>
          <span class="tag purple">${escapeHTML(lab.track)}</span>
          ${grp !== "other" ? `<span class="tag green">추천: ${escapeHTML(lab.targetJobs)}</span>` : ""}
        </div>
        <div class="lab-research-text"><strong>🔬 연구분야:</strong> ${escapeHTML(lab.research)}</div>
        <div class="course-tip"><strong>💡 비고:</strong> ${escapeHTML(lab.why)}</div>
        <div class="lab-actions">
          <button class="btn-sub" onclick="openLabMailModal('${escapeHTML(lab.id)}')">✉️ ${grp === "other" ? "문의 메일" : "컨택 메일"}</button>
          <button class="btn-sub" onclick="copyLabEmail('${escapeHTML(lab.id)}')">📋 이메일</button>
        </div>
      </div>`;
  }).join("");
}

function openLabMailModal(labId) {
  const lab = SEJONG_LABS.find((l) => l.id === labId);
  if (!lab) return;
  const ctx = window.getCareerOsContext();
  const major = document.getElementById("major")?.value || "전자공학과 학부생";
  const gpaText = ctx.academic?.overallGpa > 0 ? ctx.academic.overallGpa.toFixed(2) : (document.getElementById("gpa")?.value || "3.50");
  const gradeEl = document.getElementById("grade");
  const gradeShort = gradeEl ? gradeEl.options[gradeEl.selectedIndex].text.split(" ")[0] : "2학년";
  const courseLine = ctx.takenCourses.length ? ctx.takenCourses.slice(0, 6).join(", ") : "회로이론, 반도체소자, 기초실험 등 전공 핵심 교과목";
  const archiveLine = ctx.archive.length ? ctx.archive.slice(0, 2).map((a) => `- [${a.date}] ${a.title}${a.detail ? ` (${a.detail})` : ""}`).join("\n") : "- 전공 실험 및 반도체/하드웨어 실습 역량을 꾸준히 정리하며 실무 경험을 쌓고 있습니다.";

  setText("mail-modal-title", `✉️ ${lab.prof}님 인턴십 컨택 메일 초안`);
  document.getElementById("mail-to-email").value = lab.email;
  document.getElementById("mail-subject").value = `[학부연구생/연구실인턴십 문의] ${major} ${gradeShort} OOO입니다.`;
  document.getElementById("mail-body").value = `안녕하세요, ${lab.prof}님.\n${major}에 재학 중인 ${gradeShort} OOO(학번: XXXXXXXX)입니다.\n\n평소 ${lab.targetJobs} 분야의 엔지니어를 목표로 진로를 설계하던 중, 교수님 연구실의 "${lab.research}" 연구 분야에 관심을 갖게 되어 학부연구생(또는 연구실 인턴십) 참여 가능 여부를 여쭙고자 메일 드립니다.\n\n[간단한 제 이수 및 활동 현황]\n- 학년 / 평점: ${gradeShort} / ${gpaText} (4.5 만점)\n- 주요 이수(예정) 과목: ${courseLine}\n- 관련 경험/활동:\n${archiveLine}\n\n바쁘시겠지만 교수님께서 가능하신 시간에 짧게 면담 기회를 주시면 감사하겠습니다.\n(※ 성적증명서 및 간단한 자기소개서를 첨부드릴 수 있습니다.)\n\n긴 글 읽어주셔서 감사합니다.\nOOO 드림\n연락처: 010-XXXX-XXXX`;
  document.getElementById("lab-mail-modal").style.display = "flex";
}

function closeLabMailModal() {
  const m = document.getElementById("lab-mail-modal");
  if (m) m.style.display = "none";
}

async function copyLabMail() {
  const full = `받는 사람: ${document.getElementById("mail-to-email")?.value || ""}\n제목: ${document.getElementById("mail-subject")?.value || ""}\n\n${document.getElementById("mail-body")?.value || ""}`;
  try { await navigator.clipboard.writeText(full); alert("✅ 컨택 메일을 클립보드에 복사했습니다!"); }
  catch { alert("복사에 실패했습니다."); }
}

function openMailtoApp() {
  const to = encodeURIComponent(document.getElementById("mail-to-email")?.value || "");
  const subj = encodeURIComponent(document.getElementById("mail-subject")?.value || "");
  const body = encodeURIComponent(document.getElementById("mail-body")?.value || "");
  window.location.href = `mailto:${to}?subject=${subj}&body=${body}`;
}