import {useEffect, useMemo, useRef, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {MarkdownView} from '../../components/MarkdownView';
import {DualAiBridgeModal} from '../../components/modals/DualAiBridgeModal';
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  SAMPLE_JDS,
  callGeminiApi,
  fetchAvailableGeminiModels,
  safeParseAiJson,
  type GeminiContent,
} from '../../core/geminiClient';
import {copyToClipboard, downloadTextFile, lintEngineeringText} from '../../core/utils';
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
import {getStageMeta, suggestAxisAndStage} from '../../utils/techTreeEngine';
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

  const [keyInput, setKeyInput] = useState(apiKey);
  const [showKeyText, setShowKeyText] = useState(false);
  const [isKeyPanelOpen, setIsKeyPanelOpen] = useState(!apiKey);
  const [availableModels, setAvailableModels] = useState<string[]>([
    DEFAULT_GEMINI_MODEL,
    FALLBACK_GEMINI_MODEL,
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
  const [vaultTypeFilter, setVaultTypeFilter] = useState('all');
  const [vaultAxisFilter, setVaultAxisFilter] = useState('all');
  const [isStarProModalOpen, setIsStarProModalOpen] = useState(false);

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
      setIvFocus(
        `${aiLinkedActivity.act.source}: ${aiLinkedActivity.act.title.slice(0, 28)}`,
      );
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
      setIvVoiceStatus('🎙️ 듣는 중... 말씀하세요');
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
      setIvVoiceStatus(interimPart ? `인식중: ${interimPart.slice(-26)}` : '🎙️ 듣는 중...');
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
    return starVault.filter(
      (v) =>
        (vaultTypeFilter === 'all' || v.promptType === vaultTypeFilter) &&
        (vaultAxisFilter === 'all' ||
          (vaultAxisFilter === 'unassigned'
            ? !v.techTree?.competencyAxis
            : v.techTree?.competencyAxis === vaultAxisFilter)) &&
        (!kw || `${v.company} ${v.headline} ${v.essay} ${v.memo}`.toLowerCase().includes(kw)),
    );
  }, [starVault, vaultSearch, vaultTypeFilter, vaultAxisFilter]);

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
    showNotice('STAR 영구 보관함에 저장했습니다. (Tab 1 테크트리 3단계 자동 연동)', 'success');
  };

  return (
    <VStack gap={4} width="100%" className="os-ai-studio">
      <Card padding={5} elevation="low" className="os-ai-input-card">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <Heading level={2}>🤖 개인 맞춤 AI 스튜디오 (Gemini 연동)</Heading>
              <Text type="supporting" color="secondary" size="sm">
                프로필(3축)·소거법 관심군·이수과목·아카이브가 모든 분석에 자동 주입됩니다.
              </Text>
            </VStack>
            <Button
              label="🔑 API 키 · 모델 설정"
              size="sm"
              onClick={() => setIsKeyPanelOpen((v) => !v)}
            />
          </HStack>

          <Banner
            status={apiKey ? 'success' : 'info'}
            title={
              apiKey
                ? `Gemini API 연결됨 (${geminiModel}) · x-goog-api-key 헤더 전송`
                : '무료 Gemini API 키를 입력·저장하거나 [키 없이 프롬프트 복사]를 이용하세요.'
            }
          >
            <Link href="https://aistudio.google.com/apikey" isExternalLink size="sm">
              무료 키 발급 ↗
            </Link>
          </Banner>

          {isKeyPanelOpen && (
            <Card padding={3} variant="muted">
              <VStack gap={2}>
                <Text type="supporting" color="secondary" size="sm">
                  API 키는 URL 쿼리가 아닌 <code>x-goog-api-key</code> HTTP 헤더로만 전송되며 백업 JSON에서 제외됩니다.
                </Text>
                <div className="os-ai-key-row">
                  <div className="os-ai-key-input">
                    <TextInput
                      label="Gemini API 키"
                      isLabelHidden
                      size="sm"
                      width="100%"
                      containerStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                      type={showKeyText ? 'text' : 'password'}
                      value={keyInput}
                      onChange={setKeyInput}
                      placeholder="AIza... 무료 Gemini API 키 입력"
                    />
                  </div>
                  <div className="os-ai-model-select">
                    <Selector
                      label="모델 선택"
                      isLabelHidden
                      size="sm"
                      width="100%"
                      value={geminiModel}
                      onChange={(v) => v && setGeminiModel(v)}
                      options={availableModels.map((m) => ({value: m, label: m}))}
                    />
                  </div>
                  <Button
                    label="🔄 모델탐지"
                    size="sm"
                    onClick={async () => {
                      try {
                        const list = await fetchAvailableGeminiModels(keyInput || apiKey);
                        setAvailableModels(list);
                        const preferred =
                          list.find((id) => id === DEFAULT_GEMINI_MODEL) ||
                          list.find((id) => id === FALLBACK_GEMINI_MODEL) ||
                          list.find((id) => id.includes('flash-lite')) ||
                          list[0];
                        if (preferred) setGeminiModel(preferred);
                        showNotice(`무료 호환 모델 ${list.length}개 연동 완료`, 'success');
                      } catch (err) {
                        showNotice(err instanceof Error ? err.message : '모델 탐지 실패', 'error');
                      }
                    }}
                  />
                  <Button
                    label={showKeyText ? '🙈 숨김' : '👁️ 보기'}
                    size="sm"
                    onClick={() => setShowKeyText((v) => !v)}
                  />
                  <Button
                    label="💾 저장"
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      saveApiKey(keyInput);
                      setIsKeyPanelOpen(!keyInput.trim());
                      showNotice(
                        keyInput.trim() ? 'API 키를 저장했습니다.' : 'API 키를 삭제했습니다.',
                        'success',
                      );
                    }}
                  />
                </div>
              </VStack>
            </Card>
          )}

          <Card padding={2} variant="muted">
            <Text type="supporting" color="secondary" size="sm">
              <strong>📌 AI 자동 주입 컨텍스트:</strong> {profile.major} · {profile.grade}학년 · 학점{' '}
              {profile.gpa} · 총학점 {academicStats.totalEarned}/130 · 전필{' '}
              {academicStats.majorReqEarned}/33 · 아카이브 {archive.length}건 · STAR{' '}
              {starVault.length}건
            </Text>
          </Card>

          <div className="os-seg-scroll">
            <SegmentedControl
              label="AI 스튜디오 모드"
              size="sm"
              value={aiMode}
              onChange={(v) => {
                if (v !== 'interview') stopVoice();
                setAiMode(v as AiModeId);
              }}
            >
              <SegmentedControlItem value="jd" label="📄 JD 역산" />
              <SegmentedControlItem value="course" label="📚 전공 튜터" />
              <SegmentedControlItem value="qa" label="💬 진로 Q&A" />
              <SegmentedControlItem value="interview" label="🎯 모의면접" />
              <SegmentedControlItem value="star" label="✍️ STAR 변환" />
            </SegmentedControl>
          </div>

          {(aiMode === 'jd' || aiMode === 'course' || aiMode === 'qa') && (
            <VStack gap={2}>
              {aiMode === 'jd' && (
                <div className="os-chip-row">
                  <Text type="supporting" weight="bold" size="sm">
                    ⚡ 샘플 공고:
                  </Text>
                  {[
                    ['samsung', '삼성전자 DS 공정'],
                    ['asml', 'ASML 장비 CS'],
                    ['mobis', '현대모비스 신뢰성'],
                    ['ti_tse', 'TI 기술영업(TSE/FAE)'],
                    ['cqe_scm', '반도체 CQE·기술구매'],
                  ].map(([key, label]) => (
                    <Button
                      key={key}
                      label={label}
                      size="sm"
                      onClick={() => setAiDraftInput(SAMPLE_JDS[key])}
                    />
                  ))}
                </div>
              )}

              <TextArea
                label={
                  aiMode === 'jd'
                    ? '분석할 채용공고(JD) 내용을 붙여넣어 주세요'
                    : aiMode === 'course'
                      ? '전공과목 쉽게 풀기 · ABEEK 질문을 적어주세요'
                      : '진로 탐색 · 적성 고민 · 산업 뉴스 질문을 적어주세요'
                }
                width="100%"
                containerStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                controlStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                value={aiDraftInput}
                onChange={setAiDraftInput}
                rows={6}
                placeholder="내용을 입력하거나 위 샘플 공고 버튼을 선택하세요."
              />

              <HStack gap={2} wrap="wrap">
                <Button
                  label={isRunning ? '분석 생성 중...' : '🚀 AI 맞춤 정밀 분석 실행'}
                  variant="primary"
                  isDisabled={isRunning}
                  onClick={handleRunStandard}
                />
                <Button
                  label="📋 키 없이 프롬프트만 복사"
                  onClick={async () => {
                    const ok = await copyToClipboard(buildStandardPrompt(aiDraftInput, false));
                    showNotice(
                      ok ? '프롬프트를 복사했습니다.' : '복사에 실패했습니다.',
                      ok ? 'success' : 'error',
                    );
                  }}
                />
              </HStack>
            </VStack>
          )}

          {aiMode === 'interview' && (
            <VStack gap={3}>
              <div className="os-grid-3">
                <Selector
                  label="🎯 목표 기업 · 직무"
                  value={ivCompany}
                  onChange={(v) => v && setIvCompany(v)}
                  options={[
                    ...companyOpts.map((opt) => ({value: opt, label: opt})),
                    {value: '직접 지정 기업/직무', label: '기타 (오른쪽 키워드 기준)'},
                  ]}
                />
                <Selector
                  label="🔥 면접관 스타일"
                  value={ivStyle}
                  onChange={(v) => v && setIvStyle(v as typeof ivStyle)}
                  options={[
                    {value: 'tech', label: '🔧 직무·전공·현장 압박 면접'},
                    {value: 'star', label: '🗂️ 아카이브 경험 꼬리질문'},
                    {value: 'eng', label: '🌐 외국계 영문 혼합 면접'},
                  ]}
                />
                <TextInput
                  label="📌 집중 어필 키워드 (선택)"
                  width="100%"
                  containerStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                  value={ivFocus}
                  onChange={setIvFocus}
                  placeholder="예: B2B 기술영업, CQE 8D, 오실로스코프"
                />
              </div>

              <HStack gap={2} wrap="wrap">
                <Button
                  label={isRunning ? '면접 준비 중...' : '🎬 실전 모의면접 시작하기'}
                  variant="primary"
                  isDisabled={isRunning}
                  onClick={handleStartInterview}
                />
                <Button
                  label="📋 면접 종료 & 리포트"
                  isDisabled={!ivTurns.length || isRunning}
                  onClick={handleFinishInterview}
                />
                <Button
                  label="🔄 초기화"
                  onClick={() => {
                    stopVoice();
                    setIvActive(false);
                    setIvTurns([]);
                    setIvHistory([]);
                    setIvCurrentQ('');
                    setIvAnswer('');
                  }}
                />
              </HStack>

              {ivTurns.map((t) => (
                <VStack key={t.qNum} gap={2}>
                  <div className="os-chat-bubble-interviewer">
                    <Text type="label" weight="bold" size="sm">
                      👔 면접관 · Q{t.qNum}
                    </Text>
                    <Text type="body" size="sm">
                      {t.question}
                    </Text>
                  </div>
                  <div className="os-chat-bubble-candidate">
                    <Text type="label" weight="bold" size="sm">
                      🙋 내 답변 · A{t.qNum}
                    </Text>
                    <Text type="body" size="sm">
                      {t.answer}
                    </Text>
                  </div>
                  <Banner
                    status={t.score >= 80 ? 'success' : t.score >= 65 ? 'warning' : 'error'}
                    title={`Q${t.qNum} 실시간 평가: ${t.score}점 — "${t.feedback}"`}
                  >
                    <Text type="supporting" size="sm">
                      ✨ 모범 교정 답변: {t.modelAnswer}
                    </Text>
                  </Banner>
                </VStack>
              ))}

              {ivActive && ivCurrentQ && (
                <VStack gap={2}>
                  <div className="os-chat-bubble-interviewer">
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <Text type="label" weight="bold" size="sm">
                        👔 면접관 · Q{ivTurns.length + 1} ({ivCurrentType})
                      </Text>
                      <Badge label={ivCompany} variant="purple" />
                    </HStack>
                    <Text type="body" weight="bold" size="base">
                      {ivCurrentQ}
                    </Text>
                    <Text type="supporting" color="secondary" size="sm">
                      💡 출제 의도: {ivCurrentIntent}
                    </Text>
                  </div>

                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Button
                      label={ivRecording ? '⏹️ 음성 녹음 중지' : '🎙️ 음성 답변 입력'}
                      size="sm"
                      variant={ivRecording ? 'destructive' : 'secondary'}
                      onClick={toggleVoice}
                    />
                    {ivVoiceStatus && (
                      <Text type="supporting" color="secondary" size="sm">
                        {ivVoiceStatus}
                      </Text>
                    )}
                  </HStack>

                  <TextArea
                    label="내 면접 답변 입력"
                    isLabelHidden
                    width="100%"
                    containerStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                    controlStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                    value={ivAnswer}
                    onChange={setIvAnswer}
                    rows={4}
                    placeholder="두괄식 · 수치 · 실물 경험 중심으로 답변하세요."
                  />
                  <Button
                    label={isRunning ? '채점 중...' : '📨 답변 제출 & 꼬리질문 받기'}
                    variant="primary"
                    isDisabled={isRunning}
                    onClick={handleSubmitAnswer}
                  />
                </VStack>
              )}
            </VStack>
          )}

          {aiMode === 'star' && (
            <VStack gap={3}>
              <div className="os-grid-4">
                <Selector
                  label="🗂️ 스펙 아카이브 불러오기"
                  value={starSelectedArchiveId}
                  onChange={(v) => setStarSelectedArchiveId(v || '')}
                  options={[
                    {value: '', label: '-- 직접 입력 또는 선택 --'},
                    ...archive.map((a) => ({
                      value: String(a.id),
                      label: `[${a.date}] ${a.title}`,
                    })),
                  ]}
                />
                <Selector
                  label="🎯 목표 기업 · 직무"
                  value={starCompany}
                  onChange={(v) => v && setStarCompany(v)}
                  options={companyOpts.map((opt) => ({value: opt, label: opt}))}
                />
                <Selector
                  label="📝 자소서 문항 유형"
                  value={starType}
                  onChange={(v) => v && setStarType(v)}
                  options={[
                    {value: '문제해결/트러블슈팅', label: '문제해결 · 원인분석(RCA)'},
                    {value: '직무역량/실무경험', label: '직무 관련 전공·실습 역량'},
                    {value: '협업/소통/갈등해결', label: '협업 · 커뮤니케이션 · 조율'},
                    {value: '지원동기/입사후포부', label: '지원동기 및 입사 후 포부'},
                  ]}
                />
                <Selector
                  label="📏 목표 글자수"
                  value={starLen}
                  onChange={(v) => v && setStarLen(v)}
                  options={[
                    {value: '500', label: '500자 내외'},
                    {value: '700', label: '700자 내외 (표준)'},
                    {value: '1000', label: '1000자 내외'},
                  ]}
                />
              </div>

              <TextArea
                label="변환할 경험 소재"
                width="100%"
                containerStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                controlStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
                value={starRawInput}
                onChange={setStarRawInput}
                rows={4}
                placeholder="예: 전기회로실험에서 OP-Amp 출력 노이즈를 오실로스코프로 역추적해 접지 불량 규명."
              />

              <HStack gap={2} wrap="wrap">
                <Button
                  label={isRunning ? '생성 중...' : '✨ STAR 자소서 초안 + 꼬리질문 생성'}
                  variant="primary"
                  isDisabled={isRunning}
                  onClick={handleRunStar}
                />
                <Button
                  label="✨ Gemini Pro STAR/면접팩 JSON 가져오기"
                  onClick={() => setIsStarProModalOpen(true)}
                />
                <Button
                  label="📋 프롬프트만 복사"
                  onClick={async () => {
                    const ok = await copyToClipboard(
                      buildStarProPrompt({
                        company: starCompany,
                        promptType: starType,
                        targetLength: starLen,
                        rawExperience: starRawInput,
                        profileBlock: buildUnifiedProfileBlock(),
                      }),
                    );
                    showNotice(
                      ok ? 'Gemini Pro STAR JSON 프롬프트를 복사했습니다.' : '복사 실패',
                      ok ? 'success' : 'error',
                    );
                  }}
                />
              </HStack>
            </VStack>
          )}
        </VStack>
      </Card>

      {/* AI Result Card */}
      {report && (
        <Card padding={5} elevation="low" className="os-ai-result-card">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}>
                <Heading level={3}>{report.title}</Heading>
                <Text type="supporting" color="secondary" size="sm">
                  모델: {report.model}
                </Text>
              </VStack>
              <HStack gap={1.5} className="os-no-print">
                <Button
                  label="📋 복사"
                  size="sm"
                  onClick={async () => {
                    const text =
                      typeof report.payload === 'string'
                        ? report.payload
                        : JSON.stringify(report.payload, null, 2);
                    const ok = await copyToClipboard(text);
                    showNotice(ok ? '결과를 복사했습니다.' : '복사 실패', ok ? 'success' : 'error');
                  }}
                />
                <Button label="🖨️ A4 인쇄" size="sm" onClick={triggerPrintAiReport} />
              </HStack>
            </HStack>

            {report.format === 'jd_json' && typeof report.payload === 'object' ? (
              (() => {
                const d = report.payload as JdAnalysisJson;
                return (
                  <VStack gap={3}>
                    <Banner
                      status={d.score >= 80 ? 'success' : d.score >= 60 ? 'info' : 'warning'}
                      title={`적합도 ${d.score}/100 · ${d.grade_label || '맞춤 분석'}`}
                    >
                      <Text type="body" size="sm">
                        &quot;{d.one_line_verdict}&quot;
                      </Text>
                    </Banner>
                    <div className="os-grid-2">
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">
                          🎓 학사 학위 현실 진단
                        </Text>
                        <Text type="supporting" size="sm">
                          {d.degree_reality}
                        </Text>
                      </Card>
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">
                          ⚠️ 전자공학 저수학·문과강점 전략
                        </Text>
                        <Text type="supporting" size="sm">
                          {d.major_warning}
                        </Text>
                      </Card>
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
                                <td><strong>{row.item}</strong></td>
                                <td>{row.current}</td>
                                <td>{row.target}</td>
                                <td><Badge label={row.status} variant="info" /></td>
                                <td>{row.action}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {d.roadmap && (
                      <div className="os-grid-3">
                        {d.roadmap.map((st, si) => (
                          <Card key={si} padding={3} variant="muted">
                            <VStack gap={1}>
                              <Badge label={`STEP ${si + 1} · ${st.step}`} variant="purple" />
                              <Text type="label" weight="bold" size="sm">
                                {st.title}
                              </Text>
                              {(st.tasks || []).map((t, ti) => (
                                <Text key={ti} type="supporting" size="sm">
                                  • {t}
                                </Text>
                              ))}
                            </VStack>
                          </Card>
                        ))}
                      </div>
                    )}
                  </VStack>
                );
              })()
            ) : report.format === 'star_json' && typeof report.payload === 'object' ? (
              (() => {
                const d = report.payload as StarReportJson;
                const essay = String(d.essay || '');
                return (
                  <VStack gap={3}>
                    <Banner status="success" title={d.headline || 'STAR 자소서 초안'}>
                      <Text type="supporting" size="sm">
                        공백 포함 {essay.length}자 / 공백 제외 {essay.replace(/\s+/g, '').length}자
                      </Text>
                    </Banner>
                    <div className="os-grid-2">
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">🟦 S (상황)</Text>
                        <Text type="supporting" size="sm">{d.star?.situation}</Text>
                      </Card>
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">🟨 T (과제)</Text>
                        <Text type="supporting" size="sm">{d.star?.task}</Text>
                      </Card>
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">🟩 A (행동)</Text>
                        <Text type="supporting" size="sm">{d.star?.action}</Text>
                      </Card>
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">🟪 R (결과)</Text>
                        <Text type="supporting" size="sm">{d.star?.result}</Text>
                      </Card>
                    </div>
                    <HStack gap={2} wrap="wrap" className="os-no-print">
                      <Button
                        label="💾 STAR 보관함 저장"
                        size="sm"
                        variant="primary"
                        onClick={() => handleSaveCurrentStar(d)}
                      />
                      <Button
                        label="↗ 홈 아카이브 역저장"
                        size="sm"
                        onClick={() => {
                          addArchiveItem({
                            category: '자소서/STAR',
                            date: new Date().toISOString().slice(0, 7),
                            title: `[STAR] ${d.headline || d.target_company || '초안'}`.slice(0, 70),
                            detail: `${d.target_company || ''} — ${String(d.star?.result || '').slice(0, 90)}`,
                          });
                          showNotice('홈 아카이브에 역저장했습니다.', 'success');
                        }}
                      />
                    </HStack>
                    <div className="os-essay-box">{essay}</div>
                  </VStack>
                );
              })()
            ) : report.format === 'interview_summary' && typeof report.payload === 'object' ? (
              (() => {
                const d = report.payload as InterviewEvalSummary;
                return (
                  <VStack gap={3}>
                    <Banner
                      status={(d.overall_score || 0) >= 80 ? 'success' : 'info'}
                      title={`종합 점수 ${d.overall_score || 0}/100 · ${d.grade_label || ''}`}
                    >
                      <Text type="body" size="sm">
                        {d.executive_summary}
                      </Text>
                    </Banner>
                    <div className="os-grid-2">
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">✅ 강점</Text>
                        {(d.strengths || []).map((x, i) => (
                          <Text key={i} type="supporting" size="sm">• {x}</Text>
                        ))}
                      </Card>
                      <Card padding={3} variant="muted">
                        <Text type="label" weight="bold" size="sm">🚨 보완점</Text>
                        {(d.weaknesses || []).map((x, i) => (
                          <Text key={i} type="supporting" size="sm">• {x}</Text>
                        ))}
                      </Card>
                    </div>
                  </VStack>
                );
              })()
            ) : (
              <MarkdownView markdown={String(report.payload)} />
            )}
          </VStack>
        </Card>
      )}

      {/* Permanent STAR Vault */}
      <Card padding={5} elevation="low" className="os-star-vault-card">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <HStack gap={2} vAlign="center">
                <Heading level={2}>✍️ 내 STAR 자소서 초안 보관함</Heading>
                <Badge label={`${starVault.length}건`} variant="purple" />
              </HStack>
              <Text type="supporting" color="secondary" size="sm">
                영구 저장되며 편집 시 글자수와 정량도를 실시간 점검할 수 있습니다.
              </Text>
            </VStack>
            <HStack gap={1.5} wrap="wrap">
              <Button
                label="✨ Pro JSON 가져오기"
                size="sm"
                onClick={() => setIsStarProModalOpen(true)}
              />
              <Button
                label="+ 빈 초안 작성"
                size="sm"
                variant="primary"
                onClick={() => setStarEditState({open: true})}
              />
              <Button
                label="📥 MD 내보내기"
                size="sm"
                onClick={() => {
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
                }}
              />
              <Button
                label="📄 면접 치트시트 PDF"
                size="sm"
                onClick={() => {
                  if (!filteredVault.length) {
                    showNotice('인쇄할 STAR 초안이 없습니다.', 'warning');
                    return;
                  }
                  const note = [
                    vaultTypeFilter !== 'all' ? `유형: ${vaultTypeFilter}` : '전체 유형',
                    vaultSearch.trim() ? `검색: "${vaultSearch.trim()}"` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  triggerPrintCheatSheet(filteredVault.slice(0, 6), note);
                }}
              />
            </HStack>
          </HStack>

          <div className="os-grid-3">
            <TextInput
              label="보관함 검색"
              isLabelHidden
              size="sm"
              width="100%"
              containerStyle={{width: '100%', maxWidth: '100%', minWidth: 0}}
              startIcon="search"
              hasClear
              value={vaultSearch}
              onChange={setVaultSearch}
              placeholder="기업명·소제목·본문·메모 검색..."
            />
            <Selector
              label="문항 유형 필터"
              isLabelHidden
              size="sm"
              value={vaultTypeFilter}
              onChange={(v) => v && setVaultTypeFilter(v)}
              options={[
                {value: 'all', label: '전체 문항 유형'},
                {value: '문제해결/트러블슈팅', label: '문제해결/트러블슈팅'},
                {value: '직무역량/실무경험', label: '직무역량/실무경험'},
                {value: '협업/소통/갈등해결', label: '협업/소통/갈등해결'},
                {value: '지원동기/입사후포부', label: '지원동기/입사후포부'},
                {value: '기타', label: '기타'},
              ]}
            />
            <Selector
              label="역량 축 필터"
              isLabelHidden
              size="sm"
              value={vaultAxisFilter}
              onChange={(v) => v && setVaultAxisFilter(v)}
              options={[
                {value: 'all', label: '🌳 전체 역량 축'},
                ...competencyAxes.map((ax) => ({value: ax.id, label: ax.label})),
                {value: 'unassigned', label: '미분류'},
              ]}
            />
          </div>

          {filteredVault.length === 0 ? (
            <Text type="supporting" color="secondary" size="sm">
              {starVault.length
                ? '검색 조건과 일치하는 STAR 초안이 없습니다.'
                : '아직 저장된 STAR 초안이 없습니다. 위 변환기로 생성하거나 [+ 빈 초안 작성]을 누르세요.'}
            </Text>
          ) : (
            <VStack gap={2}>
              {filteredVault.map((v) => {
                const lint = lintEngineeringText(
                  `${v.star.situation} ${v.star.action} ${v.star.result} ${v.essay}`,
                );
                const axisDef = v.techTree?.competencyAxis
                  ? competencyAxes.find((ax) => ax.id === v.techTree?.competencyAxis)
                  : undefined;
                const stageMeta =
                  axisDef && v.techTree?.buildupStage !== undefined
                    ? getStageMeta(v.techTree.buildupStage)
                    : null;
                const isHl = highlightedEntity?.entityId === v.id;
                return (
                  <div
                    key={v.id}
                    data-entity-id={v.id}
                    className={isHl ? 'os-focus-highlight' : undefined}
                  >
                    <Card padding={3} variant="muted">
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <VStack gap={1}>
                          <div className="os-chip-row">
                            <Badge label={v.promptType} variant="purple" />
                            <Badge label={v.company} variant="success" />
                            {axisDef && stageMeta && (
                              <Badge
                                label={`🌳 ${axisDef.label} · ${stageMeta.shortLabel}`}
                                variant="teal"
                              />
                            )}
                            <Badge label={`${v.essay.length}자`} variant="neutral" />
                            <Badge
                              label={`정량도 ${lint.score}점`}
                              variant={lint.score >= 70 ? 'success' : lint.score >= 45 ? 'warning' : 'neutral'}
                            />
                          </div>
                        <Text type="body" weight="bold" size="base">
                          {v.headline}
                        </Text>
                        <Text type="supporting" color="secondary" size="sm">
                          수정: {(v.updatedAt || '').slice(0, 10)}
                          {v.memo ? ` · 📝 ${v.memo}` : ''}
                        </Text>
                      </VStack>
                      <HStack gap={1.5} wrap="wrap">
                        <Button
                          label="👁️ 보기/인쇄"
                          size="sm"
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
                        />
                        <Button
                          label="✏️ 편집"
                          size="sm"
                          onClick={() => setStarEditState({open: true, draftId: v.id})}
                        />
                        <Button
                          label="📋 복사"
                          size="sm"
                          onClick={async () => {
                            const ok = await copyToClipboard(v.essay);
                            showNotice(ok ? '초안을 복사했습니다.' : '복사 실패', ok ? 'success' : 'error');
                          }}
                        />
                        <Button
                          label="✕"
                          size="sm"
                          variant="ghost"
                          onClick={() => saveStarVault(starVault.filter((x) => x.id !== v.id))}
                        />
                      </HStack>
                    </HStack>
                    </Card>
                  </div>
                );
              })}
            </VStack>
          )}
        </VStack>
      </Card>

      {/* AI History */}
      <Card padding={4} elevation="low" className="os-ai-history-card">
        <Collapsible
          defaultIsOpen={false}
          style={{width: '100%', maxWidth: '100%', minWidth: 0}}
          trigger={
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Text type="label" weight="bold" size="base">
                🗂️ 최근 AI 분석 · 면접 · STAR 실행 기록 ({aiHistory.length}/12)
              </Text>
            </HStack>
          }
        >
          <VStack gap={2} paddingBlockStart={3}>
            <HStack hAlign="end">
              <Button
                label="기록 비우기"
                size="sm"
                variant="destructive"
                isDisabled={!aiHistory.length}
                onClick={clearAiHistory}
              />
            </HStack>
            {aiHistory.length === 0 ? (
              <Text type="supporting" color="secondary" size="sm">
                저장된 실행 기록이 없습니다.
              </Text>
            ) : (
              aiHistory.map((h) => (
                <Card key={h.id} padding={2} variant="muted">
                  <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                    <VStack gap={0.5}>
                      <Text type="body" weight="bold" size="sm">
                        {h.title}
                      </Text>
                      <Text type="supporting" color="secondary" size="sm">
                        {h.date} · {h.model}
                      </Text>
                    </VStack>
                    <Button
                      label="열기"
                      size="sm"
                      onClick={() =>
                        setReport({
                          title: h.title,
                          model: h.model,
                          format: h.format,
                          payload: h.answer,
                        })
                      }
                    />
                  </HStack>
                </Card>
              ))
            )}
          </VStack>
        </Collapsible>
      </Card>
      {/* Dual AI Pro STAR/Interview Pack JSON Importer */}
      <DualAiBridgeModal<StarDraft[]>
        isOpen={isStarProModalOpen}
        onClose={() => setIsStarProModalOpen(false)}
        title="✨ Gemini Pro 고정밀 STAR · 면접팩 JSON 가져오기"
        subtitle="외부 Gemini Pro에서 생성한 STAR 초안 + 압박 꼬리질문 + 테크트리 태그를 1클릭 저장"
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
          <VStack gap={2}>
            {drafts.map((d) => (
              <Card key={d.id} padding={2}>
                <VStack gap={1}>
                  <HStack gap={1.5} wrap="wrap">
                    <Badge label={d.company} variant="success" />
                    <Badge label={d.promptType} variant="purple" />
                    <Badge label={`본문 ${d.essay.length}자`} variant="neutral" />
                    <Badge label={`꼬리질문 ${d.followupQuestions.length}개`} variant="info" />
                  </HStack>
                  <Text type="body" weight="bold" size="sm">
                    {d.headline}
                  </Text>
                  <Text type="supporting" color="secondary" size="sm">
                    R(결과): {d.star.result || d.essay.slice(0, 90)}
                  </Text>
                </VStack>
              </Card>
            ))}
          </VStack>
        )}
        applyLabel="💾 STAR 보관함에 저장"
        onApply={(drafts) => {
          saveStarVault([...drafts, ...starVault]);
          showNotice(`Gemini Pro STAR 초안 ${drafts.length}건을 보관함에 저장했습니다.`, 'success');
        }}
      />
    </VStack>
  );
}
