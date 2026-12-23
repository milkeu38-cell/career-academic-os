import type {SyllabusAnalysisEntry, SyllabusReviewSynthesis} from '../types/domain';
import {callGeminiApi} from './geminiClient';
import {parseReviewSynthesisJson, parseSyllabusImportJson} from './syllabusEngine';
import {buildReviewIntegrationPrompt, buildSinglePdfApiPrompt} from './syllabusPrompts';

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10MB guard
export const BATCH_QUEUE_DELAY_MS = 1500;

export function validatePdfFile(file: File): string | null {
  const nameLower = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const isPdf = nameLower.endsWith('.pdf') || mime === 'application/pdf';
  if (!isPdf) {
    return 'PDF 파일(.pdf)만 업로드할 수 있습니다.';
  }
  if (file.size <= 0) {
    return '빈 파일은 분석할 수 없습니다.';
  }
  if (file.size > MAX_PDF_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `파일 크기 초과(${mb}MB) — 파일당 최대 10MB까지 지원합니다.`;
  }
  return null;
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('PDF base64 인코딩에 실패했습니다.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => {
      reject(new Error('파일을 읽는 중 오류가 발생했습니다.'));
    };
    reader.readAsDataURL(file);
  });
}

export async function analyzeSyllabusPdfViaApi(params: {
  file: File;
  apiKey: string;
  model: string;
  profileBlock: string;
  targetSemester: string;
  signal?: AbortSignal;
}): Promise<{entries: SyllabusAnalysisEntry[]; warnings: string[]; model: string}> {
  const validationError = validatePdfFile(params.file);
  if (validationError) throw new Error(validationError);

  const base64Data = await readFileAsBase64(params.file);
  const prompt = buildSinglePdfApiPrompt({
    profileBlock: params.profileBlock,
    targetSemester: params.targetSemester,
    fileName: params.file.name,
  });

  const {text, model} = await callGeminiApi({
    apiKey: params.apiKey,
    model: params.model,
    contents: [
      {
        role: 'user',
        parts: [
          {inlineData: {mimeType: 'application/pdf', data: base64Data}},
          {text: prompt},
        ],
      },
    ],
    jsonMode: true,
    temperature: 0.2,
    maxOutputTokens: 8192,
    signal: params.signal,
  });

  const parsed = parseSyllabusImportJson(text, {
    targetSemester: params.targetSemester,
    analysisSource: 'gemini-api',
    defaultFileName: params.file.name,
  });

  return {entries: parsed.entries, warnings: parsed.warnings, model};
}

export async function analyzeReviewsViaApi(params: {
  entry: SyllabusAnalysisEntry;
  rawReviewsText: string;
  apiKey: string;
  model: string;
  profileBlock: string;
  signal?: AbortSignal;
}): Promise<{synthesis: SyllabusReviewSynthesis; model: string}> {
  if (!params.rawReviewsText.trim()) {
    throw new Error('분석할 에브리타임/선배 강의평 텍스트를 먼저 붙여넣어 주세요.');
  }
  const prompt = buildReviewIntegrationPrompt({
    entry: params.entry,
    rawReviewsText: params.rawReviewsText,
    profileBlock: params.profileBlock,
  });

  const {text, model} = await callGeminiApi({
    apiKey: params.apiKey,
    model: params.model,
    contents: [{role: 'user', parts: [{text: prompt}]}],
    jsonMode: true,
    temperature: 0.25,
    maxOutputTokens: 4096,
    signal: params.signal,
  });

  const synthesis = parseReviewSynthesisJson(text);
  return {synthesis, model};
}
