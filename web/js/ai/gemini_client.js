// ==========================================================
// 🔑 Sejong Career OS (v8.0) Gemini API 클라이언트 & 파서
//  - API 키는 URL 쿼리 대신 x-goog-api-key 헤더로 전송
//  - gemini-2.5-flash, neon 계열 모델 자동탐지 제외
//  - 키 저장 시 설정 패널 자동 접힘 · 미설정 시 자동 펼침
// ==========================================================

function formatInline(text = "") {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*\n]+?)\*/g, '$1<em class="md-em">$2</em>')
    .replace(/\x60([^\x60]+)\x60/g, '<code class="ai-code">$1</code>');
}

function safeParseAiJson(rawText = "") {
  const cleaned = String(rawText)
    .replace(/^\x60{3}json\s*/i, "")
    .replace(/^\x60{3}\s*/i, "")
    .replace(/\x60{3}$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)); }
      catch { return null; }
    }
    return null;
  }
}

function renderMarkdownPro(md = "") {
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i], trimmed = line.trim();
    if (!trimmed) { i++; continue; }
    if (/^[-*_]{3,}$/.test(trimmed)) { out.push('<hr class="md-hr" />'); i++; continue; }
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tLines.push(lines[i].trim());
        i++;
      }
      if (tLines.length >= 2) {
        const parseRow = (r) => r.slice(1, -1).split("|").map((c) => c.trim());
        const headers = parseRow(tLines[0]);
        const bodyRows = tLines.slice(1).filter((r) => !parseRow(r).every((c) => /^:?-{2,}:?$/.test(c)));
        out.push(`<div class="md-table-wrap"><table class="md-table"><thead><tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join("")}</tr></thead><tbody>${bodyRows.map((r) => `<tr>${parseRow(r).map((c) => `<td>${formatInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
        continue;
      }
    }
    if (trimmed.startsWith(">")) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(formatInline(lines[i].trim().replace(/^>\s?/, "")));
        i++;
      }
      out.push(`<div class="md-quote">${qLines.join("<br/>")}</div>`);
      continue;
    }
    if (/^#{1,2}\s+/.test(trimmed)) { out.push(`<h3 class="ai-h3">${formatInline(trimmed.replace(/^#{1,2}\s+/, ""))}</h3>`); i++; continue; }
    if (/^###\s+/.test(trimmed)) { out.push(`<h4 class="ai-h4">${formatInline(trimmed.replace(/^###\s+/, ""))}</h4>`); i++; continue; }
    const bm = line.match(/^(\s*)[-*•]\s+(.+)$/);
    if (bm) { const sub = bm[1].length >= 2; out.push(`<div class="ai-li ${sub ? "sub" : ""}">${sub ? "◦" : "•"} ${formatInline(bm[2])}</div>`); i++; continue; }
    const nm = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
    if (nm) { out.push(`<div class="ai-num-item"><span class="ai-num-badge">${nm[2]}</span><div>${formatInline(nm[3])}</div></div>`); i++; continue; }
    out.push(`<p class="ai-p">${formatInline(trimmed)}</p>`);
    i++;
  }
  return out.join("");
}

function toggleAiKeyPanel(forceOpen) {
  const panel = document.getElementById("ai-key-panel");
  if (!panel) return;
  const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : (panel.style.display === "none" || !panel.style.display);
  panel.style.display = shouldOpen ? "block" : "none";
}

function saveApiKey() {
  const key = (document.getElementById("gemini-api-key")?.value || "").trim();
  const model = document.getElementById("gemini-model")?.value || "gemini-3.5-flash-lite";
  const status = document.getElementById("api-key-status");
  if (!key) {
    localStorage.removeItem(API_KEY_STORAGE);
    if (status) status.textContent = "🔑 API 키가 삭제되었습니다. 키를 입력해 주세요.";
    toggleAiKeyPanel(true);
    return;
  }
  localStorage.setItem(API_KEY_STORAGE, key);
  if (status) status.textContent = `✅ Gemini API 연결됨 (${model})`;
  toggleAiKeyPanel(false);
}

function loadApiKey() {
  const saved = localStorage.getItem(API_KEY_STORAGE) || "";
  const input = document.getElementById("gemini-api-key");
  const model = document.getElementById("gemini-model")?.value || "gemini-3.5-flash-lite";
  const status = document.getElementById("api-key-status");
  if (input && saved) {
    input.value = saved;
    if (status) status.textContent = `✅ Gemini API 연결됨 (${model})`;
    toggleAiKeyPanel(false);
  } else {
    if (status) status.textContent = "🔑 무료 Gemini API 키를 입력·저장하거나 [키 없이 프롬프트 복사]를 이용하세요.";
    toggleAiKeyPanel(true);
  }
}

function toggleKeyVisibility() {
  const el = document.getElementById("gemini-api-key");
  if (el) el.type = el.type === "password" ? "text" : "password";
}

function getApiKeyAndModel() {
  return {
    apiKey: (document.getElementById("gemini-api-key")?.value || localStorage.getItem(API_KEY_STORAGE) || "").trim(),
    model: document.getElementById("gemini-model")?.value || "gemini-3.5-flash-lite"
  };
}

async function callGeminiApi({ contents, jsonMode = false, temperature = 0.4, maxOutputTokens = 6000 }) {
  const { apiKey, model } = getApiKeyAndModel();
  if (!apiKey) {
    toggleAiKeyPanel(true);
    throw new Error("🔑 무료 Gemini API 키를 먼저 입력·저장해 주세요.");
  }
  localStorage.setItem(API_KEY_STORAGE, apiKey);

  const genConfig = { temperature, maxOutputTokens };
  if (jsonMode) genConfig.responseMimeType = "application/json";

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ contents, generationConfig: genConfig })
  });

  const data = await response.json();
  if (!response.ok) {
    const errMsg = data?.error?.message || `HTTP ${response.status}`;
    let hint = "잠시 후 다시 시도해 주세요.";
    if (response.status === 400) hint = "API 키 형식 또는 요청 형식을 확인해 주세요.";
    else if (response.status === 403) hint = "API 키 권한/제한(HTTP 리퍼러·Generative Language API 활성화·키 제한 설정)을 확인해 주세요.";
    else if (response.status === 429) hint = "무료 한도 초과 또는 유료 전용 모델입니다. gemini-3.5-flash-lite / flash 모델을 선택하세요.";
    else if (response.status === 404) hint = "지원 종료된 모델입니다. [🔄 모델탐지]를 눌러 갱신하세요.";
    throw new Error(`${hint}\n(상세: ${errMsg})`);
  }

  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) throw new Error("AI 응답이 비어 있습니다.");
  return { text, model };
}

async function syncAvailableModels() {
  const { apiKey } = getApiKeyAndModel();
  const select = document.getElementById("gemini-model");
  const status = document.getElementById("api-key-status");
  if (!apiKey) { alert("먼저 API 키를 입력해 주세요!"); return; }
  if (status) status.textContent = "🔄 무료 호환 최신 모델 목록을 확인 중...";

  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "목록 조회 실패");

    const models = (data.models || [])
      .filter((m) =>
        (m.supportedGenerationMethods || []).includes("generateContent") &&
        m.name.includes("gemini") &&
        !/(embedding|aqa|tts|audio|image|neon|gemini-2\.5-flash$)/i.test(m.name)
      )
      .map((m) => m.name.replace(/^models\//, ""));

    if (!models.length) throw new Error("사용 가능한 무료 호환 모델을 찾지 못했습니다.");
    models.sort((a, b) => b.localeCompare(a));
    select.innerHTML = models.map((id) => `<option value="${esc(id)}">${esc(id)}</option>`).join("");
    const preferred =
      models.find((id) => id === "gemini-3.5-flash-lite") ||
      models.find((id) => id === "gemini-3.5-flash") ||
      models.find((id) => id.includes("flash-lite")) ||
      models.find((id) => id.includes("flash"));
    if (preferred) select.value = preferred;
    if (status) status.textContent = `✅ 무료 호환 모델 ${models.length}개 연동 완료 (${select.value})`;
  } catch (err) {
    if (status) status.textContent = "⚠️ 모델 목록 불러오기 실패: " + err.message;
  }
}