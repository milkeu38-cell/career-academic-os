// ==========================================================
// 💾 Sejong Career OS (v7.5) Storage 계층
//  - localStorage 15개 키 계약 유지 (API 키는 백업/복원 절대 제외)
//  - 미백업 변경 횟수(Dirty-State) 추적 & 복원 전 Diff 미리보기 엔진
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

const ALLOWED_RESTORE_KEYS = new Set([
  ...Object.values(KEYS),
  AI_HISTORY_STORAGE
]);

const BACKUP_DIRTY_WARN_COUNT = 5;
const BACKUP_STALE_WARN_DAYS = 14;

let _storageBootReady = false;
let _pendingRestorePayload = null;

function _escStorageHtml(str) {
  if (typeof escapeHTML === "function") return escapeHTML(str);
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _parseStoredValue(raw, fallback) {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function getBackupMeta() {
  const prof = readJson(KEYS.profile, {});
  const meta = prof && typeof prof === "object" && prof._backupMeta && typeof prof._backupMeta === "object"
    ? prof._backupMeta
    : {};
  return {
    lastBackupAt: typeof meta.lastBackupAt === "string" ? meta.lastBackupAt : null,
    dirtyCount: Number.isFinite(Number(meta.dirtyCount)) ? Math.max(0, Number(meta.dirtyCount)) : 0,
    lastModifiedAt: typeof meta.lastModifiedAt === "string" ? meta.lastModifiedAt : null,
    lastOrigin: typeof meta.lastOrigin === "string" ? meta.lastOrigin : ""
  };
}

function _saveBackupMetaDirect(nextMeta) {
  try {
    const curProf = readJson(KEYS.profile, {});
    const safeProf = curProf && typeof curProf === "object" && !Array.isArray(curProf) ? { ...curProf } : {};
    safeProf._backupMeta = nextMeta;
    localStorage.setItem(KEYS.profile, JSON.stringify(safeProf));
  } catch {
    // 저장공간 초과 시 메타 기록만 생략
  }
}

function markStorageBootReady() {
  _storageBootReady = true;
  renderBackupStatusBadge();
}

function writeJson(key, value) {
  try {
    const prevRaw = localStorage.getItem(key);
    let payload = value;

    // profile.js 등이 프로필 객체를 덮어써도 _backupMeta 유실 방지
    if (key === KEYS.profile && value && typeof value === "object" && !Array.isArray(value)) {
      const existingMeta = getBackupMeta();
      const baseMeta = value._backupMeta && typeof value._backupMeta === "object"
        ? { ...existingMeta, ...value._backupMeta }
        : existingMeta;
      const prevWithoutMeta = _stripMetaForCompare(prevRaw);
      const nextWithoutMeta = JSON.stringify({ ...value, _backupMeta: undefined });
      const changed = prevWithoutMeta !== nextWithoutMeta;
      payload = {
        ...value,
        _backupMeta: (_storageBootReady && changed)
          ? { ...baseMeta, dirtyCount: baseMeta.dirtyCount + 1, lastModifiedAt: new Date().toISOString() }
          : baseMeta
      };
      localStorage.setItem(key, JSON.stringify(payload));
      if (_storageBootReady && changed) renderBackupStatusBadge();
      return true;
    }

    const nextRaw = JSON.stringify(payload);
    localStorage.setItem(key, nextRaw);

    if (_storageBootReady && prevRaw !== nextRaw && key !== API_KEY_STORAGE && key !== AI_HISTORY_STORAGE) {
      const meta = getBackupMeta();
      _saveBackupMetaDirect({
        ...meta,
        dirtyCount: meta.dirtyCount + 1,
        lastModifiedAt: new Date().toISOString()
      });
      renderBackupStatusBadge();
    }
    return true;
  } catch {
    alert("브라우저 저장공간(localStorage) 한도에 도달했습니다. 불필요한 AI 히스토리를 비우거나 백업 후 정리해 주세요.");
    return false;
  }
}

function _stripMetaForCompare(rawProfile) {
  const obj = _parseStoredValue(rawProfile, null);
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return rawProfile || "";
  return JSON.stringify({ ...obj, _backupMeta: undefined });
}

function _hasAnyUserData() {
  const grades = readJson(KEYS.courseGrades, {});
  const arc = readJson(KEYS.archive, []);
  const tr = readJson(KEYS.appTracker, {});
  const star = readJson(KEYS.starVault, []);
  return (
    (grades && Object.keys(grades).length > 0) ||
    (Array.isArray(arc) && arc.length > 0) ||
    (tr && Object.keys(tr).length > 0) ||
    (Array.isArray(star) && star.length > 0)
  );
}

function renderBackupStatusBadge() {
  const badge = document.getElementById("backup-dirty-badge");
  if (!badge) return;
  const meta = getBackupMeta();
  const now = Date.now();
  const daysSince = meta.lastBackupAt
    ? Math.floor((now - new Date(meta.lastBackupAt).getTime()) / 86400000)
    : null;

  badge.className = "backup-dirty-badge";
  if (meta.dirtyCount >= BACKUP_DIRTY_WARN_COUNT) {
    badge.style.display = "inline-flex";
    badge.classList.add("is-warn");
    badge.textContent = `⚠️ 미백업 ${meta.dirtyCount}건`;
    badge.title = `마지막 백업 이후 ${meta.dirtyCount}회 변경되었습니다. 클릭하여 지금 백업하세요.`;
  } else if (daysSince !== null && daysSince >= BACKUP_STALE_WARN_DAYS && meta.dirtyCount > 0) {
    badge.style.display = "inline-flex";
    badge.classList.add("is-warn");
    badge.textContent = `⏰ 백업 ${daysSince}일 경과`;
    badge.title = `마지막 백업(${meta.lastBackupAt.slice(0, 10)}) 이후 ${daysSince}일이 지났습니다. 클릭하여 백업하세요.`;
  } else if (!meta.lastBackupAt && _hasAnyUserData()) {
    badge.style.display = "inline-flex";
    badge.classList.add("is-notice");
    badge.textContent = meta.dirtyCount > 0 ? `💾 첫 백업 권장 (${meta.dirtyCount})` : "💾 첫 백업 권장";
    badge.title = "로컬 브라우저 데이터 유실 방지를 위해 백업 JSON을 저장해 두세요.";
  } else if (meta.dirtyCount > 0) {
    badge.style.display = "inline-flex";
    badge.classList.add("is-notice");
    badge.textContent = `● 변경 ${meta.dirtyCount}건`;
    badge.title = `마지막 백업: ${meta.lastBackupAt ? meta.lastBackupAt.slice(0, 10) : "없음"} (클릭 시 즉시 백업)`;
  } else if (meta.lastBackupAt) {
    badge.style.display = "inline-flex";
    badge.classList.add("is-ok");
    badge.textContent = `✅ 백업 ${meta.lastBackupAt.slice(5, 10)}`;
    badge.title = `최신 백업 완료 (${meta.lastBackupAt.slice(0, 16).replace("T", " ")})`;
  } else {
    badge.style.display = "none";
  }
}

function exportCareerData() {
  const nowIso = new Date().toISOString();
  _saveBackupMetaDirect({
    lastBackupAt: nowIso,
    dirtyCount: 0,
    lastModifiedAt: nowIso,
    lastOrigin: typeof location !== "undefined" ? location.origin : ""
  });
  renderBackupStatusBadge();

  const backup = {
    app: "SejongCareerOS",
    version: "7.5",
    exported_at: nowIso,
    exported_origin: typeof location !== "undefined" ? location.origin : "",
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sejong-career-backup-${nowIso.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function _countEntriesByDomain(sourceGetter) {
  const grades = _parseStoredValue(sourceGetter(KEYS.courseGrades), {});
  const customCourses = _parseStoredValue(sourceGetter(KEYS.customCourses), []);
  const archive = _parseStoredValue(sourceGetter(KEYS.archive), []);
  const starVault = _parseStoredValue(sourceGetter(KEYS.starVault), []);
  const tracker = _parseStoredValue(sourceGetter(KEYS.appTracker), {});
  const dday = _parseStoredValue(sourceGetter(KEYS.dday), []);
  const checklist = _parseStoredValue(sourceGetter(KEYS.checklist), []);
  const customRm = _parseStoredValue(sourceGetter(KEYS.customRoadmap), []);
  const labBm = _parseStoredValue(sourceGetter(KEYS.labBookmarks), []);
  const aiHist = _parseStoredValue(sourceGetter(AI_HISTORY_STORAGE), []);

  const gradeCount = grades && typeof grades === "object" && !Array.isArray(grades)
    ? Object.values(grades).filter((v) => v && v !== "").length
    : 0;
  const trackerCount = tracker && typeof tracker === "object" && !Array.isArray(tracker)
    ? Object.values(tracker).filter((e) => e && (e.status || e.memo)).length
    : 0;

  return [
    { key: "courseGrades", label: "📚 과목 성적·수강예정", count: gradeCount, critical: true },
    { key: "customCourses", label: "➕ 직접 추가 과목", count: Array.isArray(customCourses) ? customCourses.length : 0, critical: false },
    { key: "archive", label: "🗂️ 스펙·경험 아카이브", count: Array.isArray(archive) ? archive.length : 0, critical: true },
    { key: "starVault", label: "✍️ STAR 자소서 보관함", count: Array.isArray(starVault) ? starVault.length : 0, critical: true },
    { key: "appTracker", label: "📌 지원 현황 트래커", count: trackerCount, critical: true },
    { key: "dday", label: "⏳ D-Day 일정", count: Array.isArray(dday) ? dday.length : 0, critical: false },
    { key: "roadmap", label: "✅ 로드맵 체크·목표", count: (Array.isArray(checklist) ? checklist.length : 0) + (Array.isArray(customRm) ? customRm.length : 0), critical: false },
    { key: "labBookmarks", label: "🔬 연구실 북마크", count: Array.isArray(labBm) ? labBm.length : 0, critical: false },
    { key: "aiHistory", label: "🤖 AI 실행 기록", count: Array.isArray(aiHist) ? aiHist.length : 0, critical: false }
  ];
}

function computeBackupDiff(incomingData) {
  const currentList = _countEntriesByDomain((k) => localStorage.getItem(k));
  const incomingList = _countEntriesByDomain((k) => (Object.prototype.hasOwnProperty.call(incomingData, k) ? incomingData[k] : null));

  const rows = currentList.map((cur, idx) => {
    const inc = incomingList[idx];
    const delta = inc.count - cur.count;
    return {
      label: cur.label,
      current: cur.count,
      incoming: inc.count,
      delta,
      criticalDrop: cur.critical && cur.count > 0 && inc.count < cur.count
    };
  });

  const validKeys = Object.keys(incomingData).filter((k) => ALLOWED_RESTORE_KEYS.has(k) && k !== API_KEY_STORAGE);
  const ignoredKeys = Object.keys(incomingData).filter((k) => !ALLOWED_RESTORE_KEYS.has(k) || k === API_KEY_STORAGE);
  return {
    rows,
    hasCriticalDrop: rows.some((r) => r.criticalDrop),
    validKeyCount: validKeys.length,
    ignoredKeyCount: ignoredKeys.length
  };
}

function closeBackupDiffModal() {
  _pendingRestorePayload = null;
  const modal = document.getElementById("backup-diff-modal");
  if (modal) modal.style.display = "none";
  const input = document.getElementById("import-json-input");
  if (input) input.value = "";
}

function openBackupDiffModal(parsed, fileName, diff) {
  const modal = document.getElementById("backup-diff-modal");
  const body = document.getElementById("backup-diff-body");
  if (!modal || !body) {
    const summaryText = diff.rows
      .map((r) => `${r.label}: 현재 ${r.current} → 복원 ${r.incoming} (${r.delta >= 0 ? "+" : ""}${r.delta})`)
      .join("\n");
    const warnText = diff.hasCriticalDrop ? "\n⚠️ 주의: 현재보다 항목 수가 줄어드는 핵심 데이터가 있습니다.\n" : "\n";
    if (confirm(`[백업 복원 확인] ${fileName}${warnText}\n${summaryText}\n\n이 백업 파일로 복원할까요?`)) {
      _pendingRestorePayload = parsed;
      confirmBackupRestore();
    } else {
      closeBackupDiffModal();
    }
    return;
  }

  _pendingRestorePayload = parsed;
  const exportedAt = parsed.exported_at ? String(parsed.exported_at).slice(0, 16).replace("T", " ") : "기록 없음";
  const exportedOrigin = parsed.exported_origin ? String(parsed.exported_origin) : "미기재";
  const curOrigin = typeof location !== "undefined" ? location.origin : "";
  const originDiffNote = (parsed.exported_origin && curOrigin && parsed.exported_origin !== curOrigin)
    ? `<div class="info-box" style="margin:8px 0 10px; font-size:0.8rem;">🌐 <strong>도메인 이전 감지:</strong> 백업 출처(<code>${_escStorageHtml(exportedOrigin)}</code>) → 현재(<code>${_escStorageHtml(curOrigin)}</code>)</div>`
    : "";
  const warnBanner = diff.hasCriticalDrop
    ? `<div class="info-box gap" style="margin:8px 0 12px; font-size:0.82rem;">⚠️ <strong>데이터 감소 주의:</strong> 현재 브라우저보다 항목 수가 적은 핵심 영역이 있습니다. 덮어쓰기 전에 아래 <strong>[현재 데이터 먼저 백업]</strong>을 권장합니다.</div>`
    : "";

  const rowsHtml = diff.rows.map((r) => {
    const deltaText = r.delta > 0 ? `+${r.delta}` : String(r.delta);
    const deltaCls = r.criticalDrop ? "red" : (r.delta > 0 ? "green" : (r.delta < 0 ? "orange" : ""));
    return `
      <tr>
        <td style="padding:7px 8px; font-weight:700;">${_escStorageHtml(r.label)}</td>
        <td style="padding:7px 8px; text-align:center;">${r.current}</td>
        <td style="padding:7px 8px; text-align:center; font-weight:800;">${r.incoming}</td>
        <td style="padding:7px 8px; text-align:center;"><span class="tag ${deltaCls}" style="margin:0;">${_escStorageHtml(deltaText)}</span></td>
      </tr>`;
  }).join("");

  body.innerHTML = `
    <div style="font-size:0.83rem; color:var(--muted); margin-bottom:8px;">
      <strong>파일:</strong> ${_escStorageHtml(fileName)} · <strong>버전:</strong> ${_escStorageHtml(parsed.version || "구버전")} · <strong>생성:</strong> ${_escStorageHtml(exportedAt)}<br/>
      <strong>반영 키:</strong> ${diff.validKeyCount}개 (API 키는 기존 브라우저 설정 유지${diff.ignoredKeyCount ? ` · 미허용 키 ${diff.ignoredKeyCount}개 차단` : ""})
    </div>
    ${originDiffNote}
    ${warnBanner}
    <div style="overflow-x:auto; border:1px solid var(--border); border-radius:10px;">
      <table style="width:100%; border-collapse:collapse; font-size:0.83rem;">
        <thead>
          <tr style="background:var(--bg); border-bottom:1px solid var(--border);">
            <th style="padding:8px; text-align:left;">데이터 영역</th>
            <th style="padding:8px; text-align:center;">현재</th>
            <th style="padding:8px; text-align:center;">복원 파일</th>
            <th style="padding:8px; text-align:center;">변화</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>`;

  modal.style.display = "flex";
}

function confirmBackupRestore() {
  if (!_pendingRestorePayload || !_pendingRestorePayload.data) {
    closeBackupDiffModal();
    return;
  }
  const parsed = _pendingRestorePayload;
  try {
    Object.entries(parsed.data).forEach(([k, v]) => {
      if (k === API_KEY_STORAGE || !ALLOWED_RESTORE_KEYS.has(k)) return;
      if (typeof v === "string") {
        localStorage.setItem(k, v);
      } else if (v !== null && v !== undefined) {
        localStorage.setItem(k, JSON.stringify(v));
      }
    });
    const nowIso = new Date().toISOString();
    _saveBackupMetaDirect({
      lastBackupAt: parsed.exported_at || nowIso,
      dirtyCount: 0,
      lastModifiedAt: nowIso,
      lastOrigin: typeof location !== "undefined" ? location.origin : ""
    });
    _pendingRestorePayload = null;
    alert("백업 데이터 복원이 완료되었습니다. 화면을 새로고침합니다.");
    location.reload();
  } catch {
    alert("복원 중 저장공간 오류가 발생했습니다.");
    closeBackupDiffModal();
  }
}

function importCareerData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !parsed.data || typeof parsed.data !== "object" || Array.isArray(parsed.data)) {
        throw new Error("잘못된 백업 파일");
      }
      const diff = computeBackupDiff(parsed.data);
      if (diff.validKeyCount === 0) {
        throw new Error("복원 가능한 키가 없음");
      }
      openBackupDiffModal(parsed, file.name, diff);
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