import {useEffect, useMemo, useRef, useState} from 'react';
import {MarkdownView} from '../../components/MarkdownView';
import {DualAiBridgeModal} from '../../components/modals/DualAiBridgeModal';
import {Icon, type IconName} from '../../components/ui/Icon';
import {
  EmptyState,
  PopoverMenu,
  PopoverMenuItem,
  SegmentedControl,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
import {
  DEFAULT_GEMINI_MODEL,
  HIGH_PRECISION_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
  SAMPLE_JDS,
  SECONDARY_FALLBACK_MODEL,
  callGeminiApi,
  fetchAvailableGeminiModels,
  safeParseAiJson,
  type GeminiContent,
} from '../../core/geminiClient';
import {copyToClipboard, downloadTextFile, lintEngineeringText, safeUrl} from '../../core/utils';
import {COMPANY_COMPARE} from '../../data/careers';
import {
  useAcademicState,
  useFeedState,
  usePortfolioActions,
  usePortfolioState,
  useUiActions,
  useUiState,
  useUnifiedProfileBlock,
} from '../../state/CareerOsContext';
import type {
  AiHistoryEntry,
  AiModeId,
  AiReportFormat,
  InterviewEvalSummary,
  JdAnalysisJson,
  StarDraft,
  StarReportJson,
} from '../../types/domain';
import {buildStarProPrompt, parseStarProJson} from '../../utils/dualAiParser';
import {suggestAxisAndStage} from '../../utils/techTreeEngine';
import {useScrollToHighlightedEntity} from '../../utils/useEntityHighlight';

interface InterviewTurn {
  qNum: number;
  question: string;
  intent: string;
  answer: string;
  score: number;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  modelAnswer: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: {results: ArrayLike<{isFinal: boolean; 0: {transcript: string}}>}) => void) | null;
  onerror: ((ev: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STUDIO_MODES: ReadonlyArray<{id: AiModeId; label: string; icon: IconName; placeholder: string}> = [
  {
    id: 'jd',
    label: 'JD 역산',
    icon: 'fileText',
    placeholder: '분석할 채용공고(JD) 내용을 붙여넣거나 상단 [샘플 공고]에서 선택하세요.',
  },
  {
    id: 'course',
    label: '전공 튜터',
    icon: 'bookOpen',
    placeholder: '전공과목 핵심 개념을 비유·현장 중심으로 쉽게 풀어달라고 질문하세요.',
  },
  {
    id: 'qa',
    label: '진로 Q&A',
    icon: 'messageSquare',
    placeholder: '진로 소거법, 직무 비교, 산업 뉴스 해설 등 커리어 질문을 입력하세요.',
  },
  {
    id: 'interview',
    label: '모의면접',
    icon: 'mic',
    placeholder: '목표 기업·스타일을 선택해 실전 꼬리질문 모의면접을 시작합니다.',
  },
  {
    id: 'star',
    label: 'STAR 변환',
    icon: 'sparkles',
    placeholder: '경험 소재를 입력하거나 아카이브를 불러와 STAR 자소서 초안과 꼬리질문을 생성합니다.',
  },
];

const SAMPLE_JD_LIST: ReadonlyArray<{key: string; label: string}> = [
  {key: 'samsung', label: '삼성전자 DS 공정'},
  {key: 'asml', label: 'ASML 장비 CS'},
  {key: 'mobis', label: '현대모비스 신뢰성'},
  {key: 'ti_tse', label: 'TI 기술영업 (TSE/FAE)'},
  {key: 'cqe_scm', label: '반도체 CQE · 기술구매'},
];

const AXIS_TONE_MAP: Record<string, StatusDotTone> = {
  'axis-fab': 'accent',
  'axis-b2b': 'success',
  'axis-quality': 'warning',
  'axis-collab': 'info',
};

export function AiStudioTab() {
  const {aiMode, aiDraftInput, aiLinkedActivity, starSelectedArchiveId, highlightedEntity} =
    useUiState();
  const {
    setAiMode,
    setAiDraftInput,
    setStarSelectedArchiveId,
    setStarEditState,
    triggerPrintCheatSheet,
    triggerPrintAiReport,
    showNotice,
  } = useUiActions();
  const {profile} = useFeedState();
  const {academicStats} = useAcademicState();
  const {archive, starVault, competencyAxes, aiHistory, apiKey, geminiModel} =
    usePortfolioState();
  const {
    addArchiveItem,
    saveStarVault,
    pushAiHistory,
    clearAiHistory,
    saveApiKey,
    setGeminiModel,
  } = usePortfolioActions();
  const buildUnifiedProfileBlock = useUnifiedProfileBlock();

  useScrollToHighlightedEntity(highlightedEntity);

  // Left Rail Vault vs History switcher
  const [railTab, setRailTab] = useState<'vault' | 'history'>('vault');

  // Inline API Key config panel (quiet by default even if empty)
  const [keyInput, setKeyInput] = useState(apiKey);
  const [showKeyText, setShowKeyText] = useState(false);
  const [isKeyPanelOpen, setIsKeyPanelOpen] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([
    DEFAULT_GEMINI_MODEL,
    HIGH_PRECISION_GEMINI_MODEL,
    SECONDARY_FALLBACK_MODEL,
  ]);

  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState<{
    title: string;
    model: string;
    format: AiReportFormat;
    payload: string | JdAnalysisJson | StarReportJson | InterviewEvalSummary;
  } | null>(null);

  // Interview state
  const companyOpts = useMemo(
    () => COMPANY_COMPARE.map((c) => `${c.company} — ${c.role}`),
    [],
  );
  const [ivCompany, setIvCompany] = useState(companyOpts[0] || '');
  const [ivStyle, setIvStyle] = useState<'tech' | 'star' | 'eng'>('tech');
  const [ivFocus, setIvFocus] = useState('');
  const [ivActive, setIvActive] = useState(false);
  const [ivHistory, setIvHistory] = useState<GeminiContent[]>([]);
  const [ivCurrentQ, setIvCurrentQ] = useState('');
  const [ivCurrentType, setIvCurrentType] = useState('');
  const [ivCurrentIntent, setIvCurrentIntent] = useState('');
  const [ivTurns, setIvTurns] = useState<InterviewTurn[]>([]);
  const [ivAnswer, setIvAnswer] = useState('');
  const [ivRecording, setIvRecording] = useState(false);
  const [ivVoiceStatus, setIvVoiceStatus] = useState('');
  const voiceRef = useRef<SpeechRecognitionInstance | null>(null);

  // STAR Converter state
  const [starCompany, setStarCompany] = useState(companyOpts[0] || '');
  const [starType, setStarType] = useState('문제해결/트러블슈팅');
  const [starLen, setStarLen] = useState('700');
  const [starRawInput, setStarRawInput] = useState('');

  // STAR Vault filters & Dual AI Pro import modal
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultAxisFilter, setVaultAxisFilter] = useState('all');
  const [vaultStageFilter, setVaultStageFilter] = useState<'all' | '0' | '1' | '2' | '3' | 'none'>('all');
  const [vaultSort, setVaultSort] = useState<'recent' | 'stage_desc' | 'stage_asc' | 'lint_desc'>('recent');
  const [isStarProModalOpen, setIsStarProModalOpen] = useState(false);

  useEffect(() => {
    setKeyInput(apiKey);
  }, [apiKey]);

  useEffect(() => {
    if (!starSelectedArchiveId) return;
    const found = archive.find((a) => String(a.id) === String(starSelectedArchiveId));
    if (found) {
      setStarRawInput(
        `[활동 시기] ${found.date}\n[분류] ${found.category}\n[경험 제목] ${found.title}\n[핵심 내용/성과] ${found.detail || '(문제, 계측·검증 행동, 수치 결과를 보완하세요.)'}`,
      );
    }
  }, [starSelectedArchiveId, archive]);

  useEffect(() => {
    if (aiLinkedActivity?.act) {
      setIvFocus(`${aiLinkedActivity.act.source}: ${aiLinkedActivity.act.title.slice(0, 28)}`);
    }
  }, [aiLinkedActivity]);

  const stopVoice = () => {
    if (voiceRef.current) {
      try {
        voiceRef.current.stop();
      } catch {
        // ignore
      }
      voiceRef.current = null;
    }
    setIvRecording(false);
    setIvVoiceStatus('');
  };

  useEffect(() => {
    return () => stopVoice();
  }, []);

  const toggleVoice = () => {
    if (ivRecording) {
      stopVoice();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showNotice('현재 브라우저는 음성 인식을 지원하지 않습니다. (Chrome/Edge)', 'warning');
      return;
    }
    const baseText = ivAnswer.trim() ? `${ivAnswer.trim()} ` : '';
    const rec = new SR();
    rec.lang = ivStyle === 'eng' ? 'en-US' : 'ko-KR';
    rec.continuous = true;
    rec.interimResults = true;
    voiceRef.current = rec;
    rec.onstart = () => {
      setIvRecording(true);
      setIvVoiceStatus('음성 인식 중...');
    };
    rec.onresult = (event) => {
      let finalPart = '';
      let interimPart = '';
      for (let i = 0; i < event.results.length; i++) {
        const txt = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) finalPart += txt;
        else interimPart += txt;
      }
      setIvAnswer((baseText + finalPart + interimPart).trimStart());
      setIvVoiceStatus(interimPart ? `인식중: ${interimPart.slice(-24)}` : '음성 인식 중...');
    };
    rec.onerror = (ev) => {
      setIvRecording(false);
      voiceRef.current = null;
      setIvVoiceStatus(`음성 오류(${ev.error})`);
    };
    rec.onend = () => {
      setIvRecording(false);
      voiceRef.current = null;
      setIvVoiceStatus('');
    };
    try {
      rec.start();
    } catch {
      setIvRecording(false);
      setIvVoiceStatus('마이크 시작 실패');
    }
  };

  const buildStandardPrompt = (userInput: string, forJson: boolean) => {
    const profileBlock = buildUnifiedProfileBlock();
    const is2nd = profile.grade === '2';
    const reverseNote = is2nd
      ? "지원자는 현재 2027년 2학년 1학기 진급 예정(군필, 2029년 공채)이다. '2년 뒤 이 공고를 뚫기 위한 역산 설계도(2학년 수강과목·무료실습·어학 2년 TTL·3학년 실습/연구실·4학년 공채)' 관점으로 조언하라."
      : '지원자 현재 학년과 이수·스펙 상태에 맞춰 단기 보완 및 서류·면접 돌파 전략을 제시하라.';

    if (aiMode === 'jd' && forJson) {
      return `너는 대한민국 전자공학 학사 취업 수석 컨설턴트야.\n${reverseNote}\n순수 JSON만 출력 (코드블록 금지):\n\n${profileBlock}\n\n[분석할 채용공고(JD)]\n${userInput}\n\n{"score":85,"grade_label":"최적 매칭","one_line_verdict":"","degree_reality":"","major_warning":"","metrics":{"coding_ratio":"","coding_desc":"","field_impact":"","field_desc":"","ai_risk":"","ai_desc":""},"gap_table":[{"item":"학점","current":"","target":"","status":"보완","action":""}],"roadmap":[{"step":"2학년(2027)","title":"","tasks":["",""]}],"keywords":[{"term":"","korean":"","tip":""}]}`;
    }
    if (aiMode === 'course') {
      return `너는 세종대 전자공학(단일전공·ABEEK 필수) 수강전략 멘토이자 '2학년 전공→현장 번역 튜터'야.\n비코딩·저수학·문과형 소통/기획 성향에 맞춰 직관적 비유와 산업 현장 연결 중심으로 답해 줘.\n\n${profileBlock}\n\n[질문]\n${userInput}`;
    }
    return `너는 대한민국 대기업·외국계·소부장 공대 학사 취업 컨설턴트야.\n${profileBlock}\n\n[질문]\n${userInput}`;
  };

  const handleRunStandard = async () => {
    if (!aiDraftInput.trim()) {
      showNotice('분석할 채용공고(JD)나 질문을 입력해 주세요.', 'warning');
      return;
    }
    const useJson = aiMode === 'jd';
    setIsRunning(true);
    try {
      const {text, model} = await callGeminiApi({
        apiKey: keyInput || apiKey,
        model: geminiModel,
        contents: [{role: 'user', parts: [{text: buildStandardPrompt(aiDraftInput, useJson)}]}],
        jsonMode: useJson,
      });
      let format: AiReportFormat = 'markdown';
      let payload: string | JdAnalysisJson = text;
      if (useJson) {
        const parsed = safeParseAiJson<JdAnalysisJson>(text);
        if (parsed && parsed.metrics) {
          format = 'jd_json';
          payload = parsed;
        }
      }
      const title = aiDraftInput.split('\n')[0].trim().slice(0, 65);
      const entry: AiHistoryEntry = {
        id: Date.now(),
        mode: aiMode,
        format,
        title,
        date: new Date().toLocaleString('ko-KR'),
        model,
        answer: payload,
      };
      pushAiHistory(entry);
      setReport({title, model, format, payload});
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'AI 분석 오류', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleStartInterview = async () => {
    stopVoice();
    setIsRunning(true);
    try {
      const styleDesc =
        ivStyle === 'star'
          ? '스펙 아카이브·STAR 자소서 진위와 수치를 파고드는 압박 면접관'
          : ivStyle === 'eng'
            ? '외국계 장비/반도체 기업 면접관. 영문 질문 출제 + 한국어 요약 병기'
            : '현직 시니어 엔지니어/팀장 면접관. 비코딩 HW·공정·장비·기술영업 실무 판단력 검증';
      const prompt = `너는 [${ivCompany}] 신입 학사 채용의 ${styleDesc}이야.\n${ivFocus ? `집중 키워드: ${ivFocus}` : ''}\n\n${buildUnifiedProfileBlock()}\n\n순수 JSON으로만 1번 질문 출력:\n{"question":"","question_type":"직무역량","intent_tip":""}`;
      const {text} = await callGeminiApi({
        apiKey: keyInput || apiKey,
        model: geminiModel,
        contents: [{role: 'user', parts: [{text: prompt}]}],
        jsonMode: true,
        temperature: 0.6,
        maxOutputTokens: 2048,
      });
      const parsed = safeParseAiJson<{question?: string; question_type?: string; intent_tip?: string}>(text);
      const q = parsed?.question || text.trim();
      const qt = parsed?.question_type || '1번 질문';
      const intent = parsed?.intent_tip || '직무 적합성 검증';
      setIvActive(true);
      setIvTurns([]);
      setIvCurrentQ(q);
      setIvCurrentType(qt);
      setIvCurrentIntent(intent);
      setIvHistory([
        {role: 'user', parts: [{text: prompt}]},
        {role: 'model', parts: [{text: JSON.stringify({question: q, question_type: qt, intent_tip: intent})}]},
      ]);
      setIvAnswer('');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '모의면접 시작 실패', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitAnswer = async () => {
    stopVoice();
    if (!ivActive || !ivAnswer.trim()) {
      showNotice('면접 답변을 입력해 주세요.', 'warning');
      return;
    }
    const answerText = ivAnswer.trim();
    const qNum = ivTurns.length + 1;
    setIsRunning(true);
    try {
      const tp = `[지원자 답변 (Q${qNum})]\n${answerText}\n\n질문("${ivCurrentQ}")에 대한 답변을 평가하고 순수 JSON으로만 출력:\n{"score":78,"one_line_feedback":"","strengths":[""],"weaknesses":[""],"model_answer":"","followup_question":"","followup_type":"압박 꼬리질문","followup_intent":""}`;
      const contents: GeminiContent[] = [
        ...ivHistory.slice(0, 2),
        ...(ivHistory.length > 8 ? ivHistory.slice(-6) : ivHistory.slice(2)),
        {role: 'user', parts: [{text: tp}]},
      ];
      const {text} = await callGeminiApi({
        apiKey: keyInput || apiKey,
        model: geminiModel,
        contents,
        jsonMode: true,
        temperature: 0.5,
        maxOutputTokens: 3500,
      });
      const p = safeParseAiJson<{
        score?: number;
        one_line_feedback?: string;
        strengths?: string[];
        weaknesses?: string[];
        model_answer?: string;
        followup_question?: string;
        followup_type?: string;
        followup_intent?: string;
      }>(text);
      const turn: InterviewTurn = {
        qNum,
        question: ivCurrentQ,
        intent: ivCurrentIntent,
        answer: answerText,
        score: Number(p?.score) || 70,
        feedback: p?.one_line_feedback || '수치 근거를 보강해 보세요.',
        strengths: Array.isArray(p?.strengths) ? p.strengths : [],
        weaknesses: Array.isArray(p?.weaknesses) ? p.weaknesses : [],
        modelAnswer: p?.model_answer || text,
      };
      const nq = p?.followup_question || '직접 검증한 정량적 수치 변화가 있었나요?';
      setIvTurns((prev) => [...prev, turn]);
      setIvHistory((prev) => [
        ...prev,
        {role: 'user', parts: [{text: tp}]},
        {role: 'model', parts: [{text: JSON.stringify({score: turn.score, followup_question: nq})}]},
      ]);
      setIvCurrentQ(nq);
      setIvCurrentType(p?.followup_type || '압박 꼬리질문');
      setIvCurrentIntent(p?.followup_intent || '논리적 검증');
      setIvAnswer('');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '답변 평가 오류', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleFinishInterview = async () => {
    if (!ivTurns.length) return;
    stopVoice();
    setIsRunning(true);
    try {
      const transcript = ivTurns
        .map((t) => `Q${t.qNum}: ${t.question}\nA${t.qNum}: ${t.answer}\n(점수 ${t.score})`)
        .join('\n\n');
      const prompt = `[${ivCompany}] 실전 모의면접 종합 리포트 작성. 순수 JSON만 출력:\n${transcript}\n\n{"overall_score":78,"grade_label":"","executive_summary":"","strengths":[""],"weaknesses":[""],"action_plan":[""],"best_answer_tip":""}`;
      const {text, model} = await callGeminiApi({
        apiKey: keyInput || apiKey,
        model: geminiModel,
        contents: [{role: 'user', parts: [{text: prompt}]}],
        jsonMode: true,
      });
      const parsed = safeParseAiJson<InterviewEvalSummary>(text);
      const format: AiReportFormat = parsed ? 'interview_summary' : 'markdown';
      const payload = parsed || text;
      const title = `[모의면접 리포트] ${ivCompany}`;
      pushAiHistory({
        id: Date.now(),
        mode: 'interview',
        format,
        title,
        date: new Date().toLocaleString('ko-KR'),
        model,
        answer: payload,
      });
      setReport({title, model, format, payload});
      setIvActive(false);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '리포트 생성 오류', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunStar = async () => {
    if (!starRawInput.trim()) {
      showNotice('변환할 경험 소재를 입력하거나 아카이브를 선택해 주세요.', 'warning');
      return;
    }
    setIsRunning(true);
    try {
      const prompt = `너는 대한민국 대기업·외국계 반도체 장비사 합격 자소서 수석 에디터야.\n아래 소재를 [${starCompany}] [${starType}] 문항(공백 포함 약 ${starLen}자) STAR 자소서와 압박 꼬리질문 3개로 작성해 줘.\n허위 수치 지어내기 금지.\n\n${buildUnifiedProfileBlock()}\n\n[원본 소재]\n${starRawInput}\n\n순수 JSON으로만 출력:\n{"headline":"","target_company":"${starCompany}","star":{"situation":"","task":"","action":"","result":""},"essay":"","appeal_points":["","",""],"followup_questions":[{"question":"","intent":"","defense_tip":""}]}`;
      const {text, model} = await callGeminiApi({
        apiKey: keyInput || apiKey,
        model: geminiModel,
        contents: [{role: 'user', parts: [{text: prompt}]}],
        jsonMode: true,
        temperature: 0.5,
      });
      const parsed = safeParseAiJson<StarReportJson>(text);
      const title = `[STAR · ${starType}] ${starCompany}`;
      let format: AiReportFormat = 'markdown';
      let payload: string | StarReportJson = text;
      if (parsed && parsed.star && parsed.essay) {
        format = 'star_json';
        payload = {...parsed, prompt_type: starType, source_archive_id: starSelectedArchiveId};
      }
      pushAiHistory({
        id: Date.now(),
        mode: 'star',
        format,
        title,
        date: new Date().toLocaleString('ko-KR'),
        model,
        answer: payload,
      });
      setReport({title, model, format, payload});
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'STAR 변환 오류', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const filteredVault = useMemo(() => {
    const kw = vaultSearch.trim().toLowerCase();
    const matched = starVault.filter((v) => {
      const axisOk =
        vaultAxisFilter === 'all' ||
        (vaultAxisFilter === 'unassigned'
          ? !v.techTree?.competencyAxis
          : v.techTree?.competencyAxis === vaultAxisFilter);
      if (!axisOk) return false;

      const stageVal = v.techTree?.buildupStage;
      const stageOk =
        vaultStageFilter === 'all' ||
        (vaultStageFilter === 'none'
          ? stageVal === undefined
          : String(stageVal) === vaultStageFilter);
      if (!stageOk) return false;

      return !kw || `${v.company} ${v.headline} ${v.essay} ${v.memo}`.toLowerCase().includes(kw);
    });

    const stageNum = (v: StarDraft) =>
      v.techTree?.buildupStage !== undefined ? v.techTree.buildupStage : -1;

    return [...matched].sort((a, b) => {
      if (vaultSort === 'stage_desc') {
        return stageNum(b) - stageNum(a) || (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
      if (vaultSort === 'stage_asc') {
        const sa = stageNum(a) === -1 ? 99 : stageNum(a);
        const sb = stageNum(b) === -1 ? 99 : stageNum(b);
        return sa - sb || (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
      if (vaultSort === 'lint_desc') {
        const la = lintEngineeringText(`${a.star.situation} ${a.star.action} ${a.star.result} ${a.essay}`).score;
        const lb = lintEngineeringText(`${b.star.situation} ${b.star.action} ${b.star.result} ${b.essay}`).score;
        return lb - la || (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
      return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
    });
  }, [starVault, vaultSearch, vaultAxisFilter, vaultStageFilter, vaultSort]);

  const handleSaveCurrentStar = (d: StarReportJson) => {
    const now = new Date().toISOString();
    const srcArc = archive.find(
      (a) => String(a.id) === String(d.source_archive_id || starSelectedArchiveId),
    );
    const suggested = suggestAxisAndStage(
      `${d.target_company || starCompany} ${d.headline || ''} ${d.essay || ''}`,
      '',
      competencyAxes,
    );
    const record: StarDraft = {
      id: `star-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      company: d.target_company || starCompany,
      promptType: d.prompt_type || starType,
      headline: d.headline || 'STAR 자소서 초안',
      star: d.star || {situation: '', task: '', action: '', result: ''},
      essay: String(d.essay || ''),
      appealPoints: d.appeal_points || [],
      followupQuestions: d.followup_questions || [],
      sourceArchiveId: d.source_archive_id || starSelectedArchiveId,
      memo: '',
      techTree: {
        competencyAxis: srcArc?.techTree?.competencyAxis || suggested.axisId,
        buildupStage: 3,
      },
    };
    saveStarVault([record, ...starVault]);
    showNotice('STAR 보관함에 저장했습니다. (테크트리 S3 자동 연동)', 'success');
  };

  const handleCopyPrompt = async () => {
    const promptText =
      aiMode === 'star'
        ? buildStarProPrompt({
            company: starCompany,
            promptType: starType,
            targetLength: starLen,
            rawExperience: starRawInput,
            profileBlock: buildUnifiedProfileBlock(),
          })
        : buildStandardPrompt(aiDraftInput, false);
    const ok = await copyToClipboard(promptText);
    showNotice(ok ? '프롬프트를 복사했습니다.' : '복사에 실패했습니다.', ok ? 'success' : 'error');
  };

  const handleExportStarMd = () => {
    if (!starVault.length) {
      showNotice('내보낼 STAR 초안이 없습니다.', 'warning');
      return;
    }
    const md =
      `# Sejong Career OS — STAR 자소서 포트폴리오 (${new Date().toISOString().slice(0, 10)})\n\n` +
      starVault
        .map(
          (v, i) =>
            `## ${i + 1}. [${v.promptType}] ${v.company}\n**소제목:** ${v.headline}\n- **S:** ${v.star.situation}\n- **T:** ${v.star.task}\n- **A:** ${v.star.action}\n- **R:** ${v.star.result}\n\n### 완성 본문 (${v.essay.length}자)\n${v.essay}\n\n---`,
        )
        .join('\n\n');
    downloadTextFile(
      `sejong-star-portfolio-${new Date().toISOString().slice(0, 10)}.md`,
      md,
      'text/markdown;charset=utf-8;',
    );
  };

  const handlePrintCheatSheet = () => {
    if (!filteredVault.length) {
      showNotice('인쇄할 STAR 초안이 없습니다.', 'warning');
      return;
    }
    const note = vaultSearch.trim() ? `검색: "${vaultSearch.trim()}"` : '전체 STAR 초안';
    triggerPrintCheatSheet(filteredVault.slice(0, 6), note);
  };

  const activeModeMeta = STUDIO_MODES.find((m) => m.id === aiMode) || STUDIO_MODES[0];

  return (
    <div className="os-ai-studio" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
      {/* Mobile Mode Switcher (< 1024px) */}
      <div className="os-studio-mobile-nav os-no-print">
        <SegmentedControl
          ariaLabel="AI 스튜디오 모드 선택"
          size="sm"
          value={aiMode}
          onChange={(v) => {
            if (v !== 'interview') stopVoice();
            setAiMode(v as AiModeId);
          }}
          options={STUDIO_MODES.map((m) => ({value: m.id, label: m.label, icon: m.icon}))}
        />
      </div>

      {/* 2-Column Studio Workspace (260px Left Rail + Main Focused Canvas) */}
      <div className="os-studio-layout">
        {/* Left Rail (260px) */}
        <aside className="os-studio-rail os-no-print" aria-label="AI 모드 및 STAR 보관함">
          {/* 5 AI Modes Vertical Menu */}
          <div className="os-studio-modes" role="tablist" aria-label="AI 모드">
            {STUDIO_MODES.map((m) => {
              const isActive = aiMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`os-studio-mode-btn${isActive ? ' is-active' : ''}`}
                  onClick={() => {
                    if (m.id !== 'interview') stopVoice();
                    setAiMode(m.id);
                  }}
                >
                  <Icon name={m.icon} size={14} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Rail Sub-tabs: STAR Vault | Recent History (12) */}
          <div
            style={{
              padding: '8px',
              borderBottom: '1px solid var(--os-border-hairline)',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px',
              flexShrink: 0,
            }}
          >
            <SegmentedControl
              ariaLabel="보관함 및 기록 전환"
              size="sm"
              fullWidth
              value={railTab}
              onChange={setRailTab}
              options={[
                {value: 'vault', label: 'STAR', count: starVault.length},
                {value: 'history', label: '기록', count: aiHistory.length},
              ]}
            />

            {railTab === 'vault' ? (
              <div style={{display: 'flex', flexDirection: 'column', gap: '5px'}}>
                <div style={{display: 'flex', gap: '4px', alignItems: 'center'}}>
                  <div className="os-search-box" style={{height: '27px', padding: '0 7px'}}>
                    <Icon name="search" size={12} />
                    <input
                      type="text"
                      value={vaultSearch}
                      onChange={(e) => setVaultSearch(e.target.value)}
                      placeholder="STAR 검색..."
                      aria-label="STAR 보관함 검색"
                      style={{fontSize: '0.75rem'}}
                    />
                  </div>
                  <button
                    type="button"
                    className="os-btn is-xs is-icon"
                    title="새 빈 STAR 초안 작성"
                    aria-label="새 STAR 초안 작성"
                    onClick={() => setStarEditState({open: true})}
                  >
                    <Icon name="plus" size={12} />
                  </button>
                  <button
                    type="button"
                    className="os-btn is-xs is-icon"
                    title="STAR 포트폴리오 Markdown 내보내기"
                    aria-label="STAR MD 내보내기"
                    onClick={handleExportStarMd}
                  >
                    <Icon name="download" size={12} />
                  </button>
                </div>
                <select
                  className="os-select-xs"
                  aria-label="역량 축 필터"
                  value={vaultAxisFilter}
                  onChange={(e) => setVaultAxisFilter(e.target.value)}
                >
                  <option value="all">전체 역량 축</option>
                  {competencyAxes.map((ax) => (
                    <option key={ax.id} value={ax.id}>
                      {ax.label}
                    </option>
                  ))}
                  <option value="unassigned">미분류</option>
                </select>
                <div style={{display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '4px'}}>
                  <select
                    className="os-select-xs"
                    aria-label="빌드업 단계 필터"
                    value={vaultStageFilter}
                    onChange={(e) =>
                      setVaultStageFilter(e.target.value as 'all' | '0' | '1' | '2' | '3' | 'none')
                    }
                  >
                    <option value="all">단계: 전체</option>
                    <option value="3">S3 결과</option>
                    <option value="2">S2 확장</option>
                    <option value="1">S1 기초</option>
                    <option value="0">S0 계기</option>
                    <option value="none">단계 미지정</option>
                  </select>
                  <select
                    className="os-select-xs"
                    aria-label="STAR 정렬 기준"
                    value={vaultSort}
                    onChange={(e) =>
                      setVaultSort(
                        e.target.value as 'recent' | 'stage_desc' | 'stage_asc' | 'lint_desc',
                      )
                    }
                  >
                    <option value="recent">최신순</option>
                    <option value="stage_desc">S3→S0순</option>
                    <option value="stage_asc">S0→S3순</option>
                    <option value="lint_desc">정량순</option>
                  </select>
                </div>
              </div>
            ) : (
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px'}}>
                <span className="os-meta-line os-num">최근 {aiHistory.length}/12건</span>
                {aiHistory.length > 0 && (
                  <button
                    type="button"
                    className="os-btn is-xs is-ghost"
                    onClick={clearAiHistory}
                  >
                    비우기
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Rail Scrollable List */}
          <div className="os-studio-rail-body">
            {railTab === 'vault' ? (
              filteredVault.length === 0 ? (
                <div style={{padding: '16px 12px', textAlign: 'center', fontSize: '0.76rem', color: 'var(--os-ink-muted)'}}>
                  {starVault.length === 0 ? '저장된 STAR 초안이 없습니다.' : '일치하는 STAR가 없습니다.'}
                </div>
              ) : (
                filteredVault.map((v) => {
                  const axisId = v.techTree?.competencyAxis || '';
                  const stage = v.techTree?.buildupStage;
                  const tone: StatusDotTone = AXIS_TONE_MAP[axisId] || 'neutral';
                  const lint = lintEngineeringText(
                    `${v.star.situation} ${v.star.action} ${v.star.result} ${v.essay}`,
                  );
                  const isHl = highlightedEntity?.entityId === v.id;

                  return (
                    <div
                      key={v.id}
                      data-entity-id={v.id}
                      className={`os-studio-rail-item${isHl ? ' os-focus-highlight' : ''}`}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setReport({
                          title: `[보관함] ${v.company} — ${v.headline}`,
                          model: '영구 보관함',
                          format: 'star_json',
                          payload: {
                            target_company: v.company,
                            prompt_type: v.promptType,
                            headline: v.headline,
                            star: v.star,
                            essay: v.essay,
                            appeal_points: v.appealPoints,
                            followup_questions: v.followupQuestions,
                          },
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setReport({
                            title: `[보관함] ${v.company} — ${v.headline}`,
                            model: '영구 보관함',
                            format: 'star_json',
                            payload: {
                              target_company: v.company,
                              prompt_type: v.promptType,
                              headline: v.headline,
                              star: v.star,
                              essay: v.essay,
                              appeal_points: v.appealPoints,
                              followup_questions: v.followupQuestions,
                            },
                          });
                        }
                      }}
                    >
                      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px'}}>
                        <div style={{display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0}}>
                          <StatusDot tone={tone} size={6} />
                          {stage !== undefined && <span className="os-mono-tag">S{stage}</span>}
                          <span className="os-meta-line">{v.company}</span>
                        </div>
                        <div
                          style={{display: 'flex', gap: '2px', flexShrink: 0}}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="os-btn is-xs is-ghost is-icon"
                            aria-label={`${v.headline} 편집`}
                            onClick={() => setStarEditState({open: true, draftId: v.id})}
                          >
                            <Icon name="edit" size={11} />
                          </button>
                          <button
                            type="button"
                            className="os-btn is-xs is-ghost is-icon"
                            aria-label={`${v.headline} 삭제`}
                            onClick={() => saveStarVault(starVault.filter((x) => x.id !== v.id))}
                          >
                            <Icon name="x" size={11} />
                          </button>
                        </div>
                      </div>
                      <div style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                        {v.headline}
                      </div>
                      <div className="os-meta-line os-num">
                        {v.essay.length}자 · 정량 {lint.score}점
                      </div>
                    </div>
                  );
                })
              )
            ) : aiHistory.length === 0 ? (
              <div style={{padding: '16px 12px', textAlign: 'center', fontSize: '0.76rem', color: 'var(--os-ink-muted)'}}>
                저장된 실행 기록이 없습니다.
              </div>
            ) : (
              aiHistory.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className="os-studio-rail-item"
                  onClick={() =>
                    setReport({
                      title: h.title,
                      model: h.model,
                      format: h.format,
                      payload: h.answer,
                    })
                  }
                >
                  <div style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                    {h.title}
                  </div>
                  <div className="os-meta-line os-num">
                    {h.date} · {h.model}
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right Main Focused Canvas */}
        <div className="os-studio-canvas">
          {/* Lightweight Studio Header & Context Toolbar */}
          <div className="os-panel os-ai-input-card">
            <div className="os-panel-head">
              <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0}}>
                <span className="os-panel-title">
                  <Icon name={activeModeMeta.icon} size={14} />
                  {activeModeMeta.label}
                </span>
                <span
                  className="os-meta-line"
                  style={{display: 'inline-flex', alignItems: 'center', gap: '5px'}}
                >
                  <StatusDot tone={apiKey ? 'success' : 'neutral'} size={6} />
                  <span>{apiKey ? `${geminiModel}` : 'API 키 미입력 (프롬프트 복사 사용 가능)'}</span>
                </span>
                <SegmentedControl
                  ariaLabel="Gemini 모델 빠른 선택"
                  size="sm"
                  value={
                    geminiModel === HIGH_PRECISION_GEMINI_MODEL
                      ? HIGH_PRECISION_GEMINI_MODEL
                      : DEFAULT_GEMINI_MODEL
                  }
                  onChange={(m) => {
                    setGeminiModel(m);
                    const preset = PRESET_GEMINI_MODELS.find((p) => p.id === m);
                    if (preset) {
                      showNotice(`AI 모델 전환: ${preset.label}`, 'info');
                    }
                  }}
                  options={PRESET_GEMINI_MODELS.map((p) => ({
                    value: p.id,
                    label: p.shortLabel,
                  }))}
                />
                <button
                  type="button"
                  className={`os-btn is-xs${isKeyPanelOpen ? ' is-active' : ' is-ghost'}`}
                  onClick={() => setIsKeyPanelOpen((v) => !v)}
                >
                  <Icon name="key" size={12} />
                  <span>키 설정</span>
                </button>
              </div>

              <div style={{display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap'}} className="os-no-print">
                {aiMode === 'jd' && (
                  <PopoverMenu
                    ariaLabel="샘플 공고 선택"
                    align="end"
                    width={220}
                    trigger={({toggle, isOpen, triggerId, menuId}) => (
                      <button
                        id={triggerId}
                        type="button"
                        className={`os-btn is-xs${isOpen ? ' is-active' : ''}`}
                        aria-expanded={isOpen}
                        aria-controls={menuId}
                        onClick={toggle}
                      >
                        <Icon name="fileText" size={12} />
                        <span>샘플 공고</span>
                        <Icon name="chevronDown" size={11} />
                      </button>
                    )}
                  >
                    {({close}) =>
                      SAMPLE_JD_LIST.map((item) => (
                        <PopoverMenuItem
                          key={item.key}
                          label={item.label}
                          onClick={() => {
                            setAiDraftInput(SAMPLE_JDS[item.key]);
                            close();
                          }}
                        />
                      ))
                    }
                  </PopoverMenu>
                )}

                {aiMode !== 'interview' && (
                  <button type="button" className="os-btn is-xs" onClick={handleCopyPrompt}>
                    <Icon name="copy" size={12} />
                    <span>프롬프트 복사</span>
                  </button>
                )}

                <button
                  type="button"
                  className="os-btn is-xs"
                  onClick={() => setIsStarProModalOpen(true)}
                >
                  <Icon name="upload" size={12} />
                  <span>Pro JSON</span>
                </button>

                <button
                  type="button"
                  className="os-btn is-xs"
                  onClick={handlePrintCheatSheet}
                >
                  <Icon name="printer" size={12} />
                  <span>치트시트 PDF</span>
                </button>
              </div>
            </div>

            {/* Inline Expandable BYOK Key & Model Bar */}
            {isKeyPanelOpen && (
              <div
                style={{
                  padding: '10px 16px',
                  borderBottom: '1px solid var(--os-border-hairline)',
                  background: 'var(--os-bg-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
                className="os-no-print"
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                  <span className="os-meta-line-wrap">
                    키는 <code>x-goog-api-key</code> HTTP 헤더로만 전송되며 수동 백업 JSON에서 제외됩니다.
                  </span>
                  <a
                    href={safeUrl('https://aistudio.google.com/apikey')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="os-ext-link"
                  >
                    <span>무료 키 발급</span>
                    <Icon name="externalLink" size={11} />
                  </a>
                </div>
                <div className="os-ai-key-row">
                  <div className="os-ai-key-input">
                    <input
                      type={showKeyText ? 'text' : 'password'}
                      className="os-input"
                      style={{width: '100%'}}
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="AIza... 무료 Gemini API 키 입력"
                      aria-label="Gemini API 키"
                    />
                  </div>
                  <div className="os-ai-model-select">
                    <select
                      className="os-select-sm"
                      style={{width: '100%'}}
                      aria-label="Gemini 모델 선택"
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                    >
                      {availableModels.map((m) => {
                        const preset = PRESET_GEMINI_MODELS.find((p) => p.id === m);
                        return (
                          <option key={m} value={m}>
                            {preset ? preset.label : m}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="os-btn is-xs"
                    onClick={async () => {
                      try {
                        const list = await fetchAvailableGeminiModels(keyInput || apiKey);
                        const merged = Array.from(
                          new Set([
                            DEFAULT_GEMINI_MODEL,
                            HIGH_PRECISION_GEMINI_MODEL,
                            ...list,
                          ]),
                        );
                        setAvailableModels(merged);
                        const preferred =
                          list.find((id) => id === geminiModel) ||
                          list.find((id) => id === DEFAULT_GEMINI_MODEL) ||
                          list.find((id) => id === HIGH_PRECISION_GEMINI_MODEL) ||
                          list.find((id) => id.includes('flash-lite')) ||
                          list[0];
                        if (preferred) setGeminiModel(preferred);
                        showNotice(`호환 모델 ${list.length}개 연동 완료 (자동 폴백 활성)`, 'success');
                      } catch (err) {
                        showNotice(err instanceof Error ? err.message : '모델 탐지 실패', 'error');
                      }
                    }}
                  >
                    <Icon name="refresh" size={12} />
                    <span>탐지</span>
                  </button>
                  <button
                    type="button"
                    className="os-btn is-xs is-icon"
                    aria-label={showKeyText ? '키 숨김' : '키 보기'}
                    onClick={() => setShowKeyText((v) => !v)}
                  >
                    <Icon name={showKeyText ? 'eyeOff' : 'eye'} size={13} />
                  </button>
                  <button
                    type="button"
                    className="os-btn is-xs is-primary"
                    onClick={() => {
                      saveApiKey(keyInput);
                      setIsKeyPanelOpen(false);
                      showNotice(
                        keyInput.trim() ? 'API 키를 저장했습니다.' : 'API 키를 삭제했습니다.',
                        'success',
                      );
                    }}
                  >
                    저장
                  </button>
                </div>
              </div>
            )}

            {/* Focused Document Input Workspace */}
            <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
              {/* Quiet 1-line injected profile context */}
              <div className="os-meta-line os-num">
                자동 주입 컨텍스트: {profile.major} · {profile.grade}학년 · GPA {profile.gpa} · 이수 {academicStats.totalEarned}/130 · 전필 {academicStats.majorReqEarned}/33 · 아카이브 {archive.length} · STAR {starVault.length}
              </div>

              {(aiMode === 'jd' || aiMode === 'course' || aiMode === 'qa') && (
                <>
                  <textarea
                    rows={5}
                    className="os-textarea"
                    style={{lineHeight: 1.58}}
                    value={aiDraftInput}
                    onChange={(e) => setAiDraftInput(e.target.value)}
                    placeholder={activeModeMeta.placeholder}
                    aria-label={activeModeMeta.label}
                  />
                  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                    <span className="os-meta-line os-num">{aiDraftInput.length}자 입력됨</span>
                    <div style={{display: 'flex', gap: '6px'}}>
                      {aiDraftInput && (
                        <button
                          type="button"
                          className="os-btn is-xs is-ghost"
                          onClick={() => setAiDraftInput('')}
                        >
                          비우기
                        </button>
                      )}
                      <button
                        type="button"
                        className="os-btn is-primary"
                        disabled={isRunning}
                        onClick={handleRunStandard}
                      >
                        <Icon name="sparkles" size={13} />
                        <span>{isRunning ? '분석 생성 중...' : 'AI 정밀 분석 실행'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {aiMode === 'interview' && (
                <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                  <div className="os-grid-3">
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                      <span>목표 기업 · 직무</span>
                      <select
                        className="os-select-sm"
                        value={ivCompany}
                        onChange={(e) => setIvCompany(e.target.value)}
                      >
                        {companyOpts.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                        <option value="직접 지정 기업/직무">기타 (우측 키워드 기준)</option>
                      </select>
                    </label>
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                      <span>면접관 스타일</span>
                      <select
                        className="os-select-sm"
                        value={ivStyle}
                        onChange={(e) => setIvStyle(e.target.value as typeof ivStyle)}
                      >
                        <option value="tech">직무 · 전공 · 현장 압박 면접</option>
                        <option value="star">아카이브 경험 꼬리질문</option>
                        <option value="eng">외국계 영문 혼합 면접</option>
                      </select>
                    </label>
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem', color: 'var(--os-ink-muted)'}}>
                      <span>집중 키워드 (선택)</span>
                      <input
                        type="text"
                        className="os-input"
                        style={{height: '30px', padding: '0 8px'}}
                        value={ivFocus}
                        onChange={(e) => setIvFocus(e.target.value)}
                        placeholder="예: B2B 기술영업, CQE 8D"
                      />
                    </label>
                  </div>

                  <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                    <button
                      type="button"
                      className="os-btn is-primary"
                      disabled={isRunning}
                      onClick={handleStartInterview}
                    >
                      <Icon name="mic" size={13} />
                      <span>{isRunning ? '면접 준비 중...' : '모의면접 시작'}</span>
                    </button>
                    <button
                      type="button"
                      className="os-btn"
                      disabled={!ivTurns.length || isRunning}
                      onClick={handleFinishInterview}
                    >
                      <Icon name="fileText" size={13} />
                      <span>종료 · 종합 리포트</span>
                    </button>
                    <button
                      type="button"
                      className="os-btn is-ghost"
                      onClick={() => {
                        stopVoice();
                        setIvActive(false);
                        setIvTurns([]);
                        setIvHistory([]);
                        setIvCurrentQ('');
                        setIvAnswer('');
                      }}
                    >
                      <Icon name="rotateCcw" size={12} />
                      <span>초기화</span>
                    </button>
                  </div>

                  {ivTurns.map((t) => (
                    <div key={t.qNum} style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                      <div className="os-chat-bubble-interviewer">
                        <div className="os-prov-label">면접관 · Q{t.qNum}</div>
                        <div style={{fontSize: '0.84rem', marginTop: '3px'}}>{t.question}</div>
                      </div>
                      <div className="os-chat-bubble-candidate">
                        <div className="os-prov-label">내 답변 · A{t.qNum}</div>
                        <div style={{fontSize: '0.84rem', marginTop: '3px'}}>{t.answer}</div>
                      </div>
                      <div
                        className="os-prov-block"
                        data-kind={t.score >= 80 ? 'consensus' : t.score >= 65 ? 'minority' : 'ai'}
                      >
                        <span className="os-prov-label os-num">
                          평가 {t.score}점 — {t.feedback}
                        </span>
                        <span style={{fontSize: '0.79rem', color: 'var(--os-ink-secondary)'}}>
                          교정 답변: {t.modelAnswer}
                        </span>
                      </div>
                    </div>
                  ))}

                  {ivActive && ivCurrentQ && (
                    <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                      <div className="os-chat-bubble-interviewer">
                        <div className="os-prov-label">
                          면접관 · Q{ivTurns.length + 1} ({ivCurrentType}) · {ivCompany}
                        </div>
                        <div style={{fontSize: '0.9rem', fontWeight: 600, marginTop: '4px'}}>
                          {ivCurrentQ}
                        </div>
                        <div className="os-meta-line-wrap" style={{marginTop: '4px'}}>
                          출제 의도: {ivCurrentIntent}
                        </div>
                      </div>

                      <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        <button
                          type="button"
                          className={`os-btn is-xs${ivRecording ? ' is-danger' : ''}`}
                          onClick={toggleVoice}
                        >
                          <Icon name={ivRecording ? 'square' : 'mic'} size={12} />
                          <span>{ivRecording ? '녹음 중지' : '음성 답변 입력'}</span>
                        </button>
                        {ivVoiceStatus && <span className="os-meta-line">{ivVoiceStatus}</span>}
                      </div>

                      <textarea
                        rows={4}
                        className="os-textarea"
                        value={ivAnswer}
                        onChange={(e) => setIvAnswer(e.target.value)}
                        placeholder="두괄식 · 수치 · 실물 경험 중심으로 답변하세요."
                        aria-label="면접 답변 입력"
                      />
                      <div>
                        <button
                          type="button"
                          className="os-btn is-primary"
                          disabled={isRunning}
                          onClick={handleSubmitAnswer}
                        >
                          <Icon name="arrowRight" size={13} />
                          <span>{isRunning ? '채점 중...' : '답변 제출 · 꼬리질문 받기'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {aiMode === 'star' && (
                <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                  <div className="os-grid-4">
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.73rem', color: 'var(--os-ink-muted)'}}>
                      <span>아카이브 불러오기</span>
                      <select
                        className="os-select-sm"
                        value={starSelectedArchiveId}
                        onChange={(e) => setStarSelectedArchiveId(e.target.value)}
                      >
                        <option value="">직접 입력 또는 선택</option>
                        {archive.map((a) => (
                          <option key={String(a.id)} value={String(a.id)}>
                            [{a.date}] {a.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.73rem', color: 'var(--os-ink-muted)'}}>
                      <span>목표 기업 · 직무</span>
                      <select
                        className="os-select-sm"
                        value={starCompany}
                        onChange={(e) => setStarCompany(e.target.value)}
                      >
                        {companyOpts.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.73rem', color: 'var(--os-ink-muted)'}}>
                      <span>문항 유형</span>
                      <select
                        className="os-select-sm"
                        value={starType}
                        onChange={(e) => setStarType(e.target.value)}
                      >
                        <option value="문제해결/트러블슈팅">문제해결 · 원인분석</option>
                        <option value="직무역량/실무경험">직무 관련 전공·실습</option>
                        <option value="협업/소통/갈등해결">협업 · 소통 · 조율</option>
                        <option value="지원동기/입사후포부">지원동기 · 포부</option>
                      </select>
                    </label>
                    <label style={{display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.73rem', color: 'var(--os-ink-muted)'}}>
                      <span>목표 글자수</span>
                      <select
                        className="os-select-sm os-num"
                        value={starLen}
                        onChange={(e) => setStarLen(e.target.value)}
                      >
                        <option value="500">500자 내외</option>
                        <option value="700">700자 내외</option>
                        <option value="1000">1000자 내외</option>
                      </select>
                    </label>
                  </div>

                  <textarea
                    rows={4}
                    className="os-textarea"
                    value={starRawInput}
                    onChange={(e) => setStarRawInput(e.target.value)}
                    placeholder="예: 전기회로실험에서 OP-Amp 출력 노이즈를 오실로스코프로 역추적해 접지 불량을 규명하고 오차를 4% 이내로 개선함."
                    aria-label="변환할 경험 소재"
                  />

                  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                    <button
                      type="button"
                      className="os-btn is-xs"
                      onClick={() => setIsStarProModalOpen(true)}
                    >
                      <Icon name="upload" size={12} />
                      <span>Pro STAR/면접팩 JSON 가져오기</span>
                    </button>
                    <button
                      type="button"
                      className="os-btn is-primary"
                      disabled={isRunning}
                      onClick={handleRunStar}
                    >
                      <Icon name="sparkles" size={13} />
                      <span>{isRunning ? '생성 중...' : 'STAR 초안 + 꼬리질문 생성'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Focused Output Document Canvas */}
          {report ? (
            <div className="os-panel os-ai-result-card">
              <div className="os-panel-head">
                <div style={{minWidth: 0}}>
                  <div className="os-panel-title">{report.title}</div>
                  <div className="os-meta-line">{report.model}</div>
                </div>
                <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}} className="os-no-print">
                  {report.format === 'star_json' && typeof report.payload === 'object' && (
                    <button
                      type="button"
                      className="os-btn is-xs is-primary"
                      onClick={() => handleSaveCurrentStar(report.payload as StarReportJson)}
                    >
                      <Icon name="check" size={12} />
                      <span>STAR 저장</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="os-btn is-xs"
                    onClick={async () => {
                      const text =
                        typeof report.payload === 'string'
                          ? report.payload
                          : JSON.stringify(report.payload, null, 2);
                      const ok = await copyToClipboard(text);
                      showNotice(ok ? '결과를 복사했습니다.' : '복사 실패', ok ? 'success' : 'error');
                    }}
                  >
                    <Icon name="copy" size={12} />
                    <span>복사</span>
                  </button>
                  <button type="button" className="os-btn is-xs" onClick={triggerPrintAiReport}>
                    <Icon name="printer" size={12} />
                    <span>A4 인쇄</span>
                  </button>
                </div>
              </div>

              <div className="os-panel-pad os-ai-editorial-wrap">
                {report.format === 'jd_json' && typeof report.payload === 'object' ? (
                  (() => {
                    const d = report.payload as JdAnalysisJson;
                    return (
                      <div className="os-ai-editorial" style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
                        <div className="os-prov-block" data-kind={d.score >= 80 ? 'consensus' : 'ai'}>
                          <span className="os-prov-label os-num">
                            적합도 {d.score}/100 · {d.grade_label || '맞춤 분석'}
                          </span>
                          <strong style={{fontSize: '0.9rem', color: 'var(--os-ink-primary)'}}>
                            {d.one_line_verdict}
                          </strong>
                        </div>
                        <div className="os-grid-2">
                          <div className="os-prov-block" data-kind="fact">
                            <span className="os-prov-label">학사 학위 현실 진단</span>
                            <span style={{fontSize: '0.8rem'}}>{d.degree_reality}</span>
                          </div>
                          <div className="os-prov-block" data-kind="minority">
                            <span className="os-prov-label">저수학 · 소통 강점 전략</span>
                            <span style={{fontSize: '0.8rem'}}>{d.major_warning}</span>
                          </div>
                        </div>
                        {d.gap_table && d.gap_table.length > 0 && (
                          <div className="os-table-scroll">
                            <table className="os-raw-table">
                              <thead>
                                <tr>
                                  <th>항목</th>
                                  <th>현재</th>
                                  <th>목표</th>
                                  <th>진단</th>
                                  <th>액션</th>
                                </tr>
                              </thead>
                              <tbody>
                                {d.gap_table.map((row, ri) => (
                                  <tr key={ri}>
                                    <td style={{fontWeight: 600}}>{row.item}</td>
                                    <td>{row.current}</td>
                                    <td>{row.target}</td>
                                    <td>
                                      <span className="os-mono-tag">{row.status}</span>
                                    </td>
                                    <td>{row.action}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {d.roadmap && d.roadmap.length > 0 && (
                          <div className="os-grid-3">
                            {d.roadmap.map((st, si) => (
                              <div key={si} className="os-prov-block" data-kind="ai">
                                <span className="os-prov-label os-num">
                                  STEP {si + 1} · {st.step}
                                </span>
                                <strong style={{fontSize: '0.82rem'}}>{st.title}</strong>
                                {(st.tasks || []).map((t, ti) => (
                                  <span key={ti} style={{fontSize: '0.78rem', color: 'var(--os-ink-secondary)'}}>
                                    • {t}
                                  </span>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : report.format === 'star_json' && typeof report.payload === 'object' ? (
                  (() => {
                    const d = report.payload as StarReportJson;
                    const essay = String(d.essay || '');
                    return (
                      <div className="os-ai-editorial" style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
                        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}}>
                          <strong style={{fontSize: '0.94rem', color: 'var(--os-ink-primary)'}}>
                            {d.headline || 'STAR 자소서 초안'}
                          </strong>
                          <span className="os-meta-line os-num">
                            공백 포함 {essay.length}자 · 공백 제외 {essay.replace(/\s+/g, '').length}자
                          </span>
                        </div>

                        <div className="os-grid-2">
                          <div className="os-prov-block" data-kind="fact">
                            <span className="os-prov-label">S · 상황</span>
                            <span style={{fontSize: '0.8rem'}}>{d.star?.situation}</span>
                          </div>
                          <div className="os-prov-block" data-kind="minority">
                            <span className="os-prov-label">T · 과제</span>
                            <span style={{fontSize: '0.8rem'}}>{d.star?.task}</span>
                          </div>
                          <div className="os-prov-block" data-kind="ai">
                            <span className="os-prov-label">A · 행동</span>
                            <span style={{fontSize: '0.8rem'}}>{d.star?.action}</span>
                          </div>
                          <div className="os-prov-block" data-kind="consensus">
                            <span className="os-prov-label">R · 결과</span>
                            <span style={{fontSize: '0.8rem'}}>{d.star?.result}</span>
                          </div>
                        </div>

                        <div className="os-essay-box">{essay}</div>

                        {Array.isArray(d.followup_questions) && d.followup_questions.length > 0 && (
                          <div style={{display: 'flex', flexDirection: 'column', gap: '6px'}}>
                            <span className="os-prov-label">예상 압박 꼬리질문</span>
                            {d.followup_questions.map((fq, idx) => (
                              <div key={idx} className="os-prov-block" data-kind="ai">
                                <strong style={{fontSize: '0.81rem'}}>Q{idx + 1}. {fq.question}</strong>
                                <span className="os-meta-line-wrap">
                                  의도: {fq.intent} · 방어 팁: {fq.defense_tip}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}} className="os-no-print">
                          <button
                            type="button"
                            className="os-btn is-xs"
                            onClick={() => {
                              addArchiveItem({
                                category: '자소서/STAR',
                                date: new Date().toISOString().slice(0, 7),
                                title: `[STAR] ${d.headline || d.target_company || '초안'}`.slice(0, 70),
                                detail: `${d.target_company || ''} — ${String(d.star?.result || '').slice(0, 90)}`,
                              });
                              showNotice('홈 아카이브에 역저장했습니다.', 'success');
                            }}
                          >
                            <Icon name="folder" size={12} />
                            <span>홈 아카이브 역저장</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : report.format === 'interview_summary' && typeof report.payload === 'object' ? (
                  (() => {
                    const d = report.payload as InterviewEvalSummary;
                    return (
                      <div className="os-ai-editorial" style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
                        <div className="os-prov-block" data-kind={(d.overall_score || 0) >= 80 ? 'consensus' : 'ai'}>
                          <span className="os-prov-label os-num">
                            종합 {d.overall_score || 0}/100 · {d.grade_label || ''}
                          </span>
                          <span style={{fontSize: '0.84rem'}}>{d.executive_summary}</span>
                        </div>
                        <div className="os-grid-2">
                          <div className="os-prov-block" data-kind="consensus">
                            <span className="os-prov-label">강점</span>
                            {(d.strengths || []).map((x, i) => (
                              <span key={i} style={{fontSize: '0.8rem'}}>• {x}</span>
                            ))}
                          </div>
                          <div className="os-prov-block" data-kind="minority">
                            <span className="os-prov-label">보완점</span>
                            {(d.weaknesses || []).map((x, i) => (
                              <span key={i} style={{fontSize: '0.8rem'}}>• {x}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="os-ai-editorial">
                    <MarkdownView markdown={String(report.payload)} />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              compact
              icon="sparkles"
              title="결과 문서가 여기에 표시됩니다"
              description="위에서 분석을 실행하거나 좌측 STAR 보관함·최근 기록에서 항목을 선택하세요."
            />
          )}
        </div>
      </div>

      {/* Dual AI Pro STAR/Interview Pack JSON Importer */}
      <DualAiBridgeModal<StarDraft[]>
        isOpen={isStarProModalOpen}
        onClose={() => setIsStarProModalOpen(false)}
        title="Gemini Pro 고정밀 STAR · 면접팩 JSON 가져오기"
        subtitle="외부 Gemini Pro에서 생성한 STAR 초안 + 꼬리질문 + 테크트리 태그를 저장"
        promptText={buildStarProPrompt({
          company: starCompany,
          promptType: starType,
          targetLength: starLen,
          rawExperience: starRawInput,
          profileBlock: buildUnifiedProfileBlock(),
        })}
        placeholder='{"company":"TI Korea TSE","headline":"...","star":{"situation":"...","task":"...","action":"...","result":"..."},"essay":"...","followupQuestions":[...],"competencyAxis":"axis-b2b","buildupStage":3}'
        parseInput={(raw) => {
          const res = parseStarProJson(raw, {
            company: starCompany,
            promptType: starType,
            sourceArchiveId: starSelectedArchiveId,
          });
          return res.ok ? {ok: true, value: res.drafts} : res;
        }}
        renderPreview={(drafts) => (
          <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            {drafts.map((d) => (
              <div key={d.id} className="os-prov-block" data-kind="ai">
                <span className="os-prov-label os-num">
                  {d.company} · {d.promptType} · {d.essay.length}자 · 꼬리질문 {d.followupQuestions.length}개
                </span>
                <strong style={{fontSize: '0.82rem'}}>{d.headline}</strong>
                <span className="os-meta-line-wrap">
                  R(결과): {d.star.result || d.essay.slice(0, 90)}
                </span>
              </div>
            ))}
          </div>
        )}
        applyLabel="STAR 보관함에 저장"
        onApply={(drafts) => {
          saveStarVault([...drafts, ...starVault]);
          showNotice(`Gemini Pro STAR 초안 ${drafts.length}건을 보관함에 저장했습니다.`, 'success');
        }}
      />
    </div>
  );
}
