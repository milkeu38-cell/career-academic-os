import {CALENDAR_OFFICIAL_EVENTS} from '../data/schedule_official';
import type {ArchiveItem, LintResult, OfficialCalendarEvent} from '../types/domain';

export const TRACK_STATUSES = [
  '관심',
  '지원예정',
  '서류제출',
  '면접',
  '합격',
  '불합격',
  '보류',
] as const;

export function isLocalhostRuntime(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export function safeUrl(url = ''): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function csvSafeCell(value: unknown): string {
  let s = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function calcSejongGpaPct(gpaVal: number | string): string {
  const n = Number(gpaVal);
  return Number.isFinite(n) && n > 0 ? (n * 10 + 55).toFixed(1) : '0.0';
}

export function cleanMetricText(raw = ''): string {
  return String(raw || '').replace(/\s*\([^)]*\)/g, '').trim();
}

export function stripUiEmojis(raw = ''): string {
  return String(raw || '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function expandSubjectTokens(rawSubjects = ''): string[] {
  const tokens: string[] = [];
  String(rawSubjects || '')
    .split(',')
    .forEach((chunk) => {
      const clean = chunk.replace(/\([^)]*\)/g, '').trim();
      if (!clean) return;
      if (clean.includes('/')) {
        clean.split('/').forEach((part) => {
          if (part.trim()) tokens.push(part.trim());
        });
        return;
      }
      const dotMatch = clean.match(/^(.+?)1·2$/);
      if (dotMatch) {
        tokens.push(`${dotMatch[1]}1`, `${dotMatch[1]}2`);
        return;
      }
      tokens.push(clean);
    });
  return tokens;
}

export function lintEngineeringText(text = '', tools: string[] = []): LintResult {
  const s = String(text || '').trim();
  const cliches = [
    '열심히',
    '최선을 다',
    '노력했',
    '많은 것을 배',
    '뜻깊은',
    '성장할 수 있',
    '소통을 통해 해결',
  ];
  const foundCliches = cliches.filter((c) => s.includes(c));
  const hasMetric =
    /(\d+(?:\.\d+)?\s*(?:%|배|명|건|회|시간|일|주|점|점수|mv|v|ma|a|hz|khz|mhz|ghz|db|dbm|℃|°c|nm|um|μm|mm|ms|us|ns|ω|ohm|cpk|ppm|원|만원))/i.test(
      s,
    );
  const hasTool =
    (Array.isArray(tools) && tools.length > 0) ||
    /(오실로스코프|멀티미터|dmm|spice|ltspice|pspice|matlab|labview|minitab|jmp|excel|엑셀|vna|스펙트럼|클린룸|프로브|plc|8d|fmea|데이터시트|sem|ppt|보고서)/i.test(
      s,
    );
  const hasCause = /(원인|규명|검증|비교|개선|절감|단축|도출|설득|조율|분석|측정|해결|파악|달성)/.test(s);

  let score = 20;
  if (s.length >= 20) score += 10;
  if (hasMetric) score += 30;
  if (hasTool) score += 25;
  if (hasCause) score += 15;
  score -= foundCliches.length * 12;
  score = Math.max(0, Math.min(100, score));

  const tips: string[] = [];
  if (!hasMetric) tips.push('정량 수치·단위 추가 권장 (예: 오차 5% 이내, 3명 멘토링, 20% 단축)');
  if (!hasTool) tips.push('사용 계측기·툴·문서 형식 명시 권장 (예: 오실로스코프, Excel, 8D)');
  if (foundCliches.length) {
    tips.push(`추상 표현 대체 권장: "${foundCliches.slice(0, 2).join('", "')}"`);
  }
  return {score, hasMetric, hasTool, hasCause, foundCliches, tips};
}

const LANG_TTL_REGEX = /(opic|오픽|toeic|토익|토스|토익스피킹|teps|텝스|toefl|토플|ielts)/i;

export interface LanguageTtlInfo {
  acquiredYmd: string;
  expYmd: string;
  remDays: number;
}

export function computeLanguageTtlInfo(item?: ArchiveItem | null): LanguageTtlInfo | null {
  if (!item) return null;
  const hay = `${item.title || ''} ${item.detail || ''}`;
  if (!LANG_TTL_REGEX.test(hay)) return null;
  const src = `${item.date || ''} ${item.detail || ''}`;
  let y = 0;
  let m = 0;
  let d = 1;
  const fullM = src.match(/(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/);
  if (fullM) {
    y = Number(fullM[1]);
    m = Number(fullM[2]);
    d = Number(fullM[3]);
  } else {
    const ymM = src.match(/(20\d{2})[-./](0[1-9]|1[0-2])(?![-./\d])/);
    if (!ymM) return null;
    y = Number(ymM[1]);
    m = Number(ymM[2]);
    d = 1;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const expYear = y + 2;
  const expDay = m === 2 && d === 29 ? 28 : d;
  const expYmd = `${expYear}-${String(m).padStart(2, '0')}-${String(expDay).padStart(2, '0')}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const remDays = Math.round((new Date(`${expYmd}T00:00:00`).getTime() - today.getTime()) / 86400000);
  return {
    acquiredYmd: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    expYmd,
    remDays,
  };
}

export function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseDeadlineDate(str?: string): string {
  if (!str) return '';
  const s = String(str).trim();
  if (/(?:게시|보도)\s*20\d{2}/.test(s) && !/(?:~|마감)/.test(s)) return '';
  const m1 = s.match(/(?:~|마감\s*)?(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m1) {
    return `${m1[1]}-${String(m1[2]).padStart(2, '0')}-${String(m1[3]).padStart(2, '0')}`;
  }
  const m2 = s.match(/(?:~|마감\s*)(\d{1,2})[월.-/]\s*(\d{1,2})[일]?/);
  if (m2) {
    const mNum = parseInt(m2[1], 10);
    const dNum = parseInt(m2[2], 10);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      const now = new Date();
      const curYear = now.getFullYear();
      const curMonth = now.getMonth() + 1;
      let year = curYear;
      if (mNum - curMonth < -5) year = curYear + 1;
      else if (mNum - curMonth > 7) year = curYear - 1;
      return `${year}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  }
  return '';
}

export function findExamPeriodConflict(ev: OfficialCalendarEvent): string {
  if (!ev || ev.type !== 'exam' || !/시험/.test(ev.title || '')) return '';
  const evS = new Date(`${ev.start}T00:00:00`).getTime();
  const evE = new Date(`${ev.end || ev.start}T00:00:00`).getTime();
  const padMs = 5 * 86400000;
  const periods = CALENDAR_OFFICIAL_EVENTS.filter(
    (e) => e.type === 'sejong' && /(중간고사|기말고사)/.test(e.title) && !/성적/.test(e.title),
  );
  for (const p of periods) {
    const pS = new Date(`${p.start}T00:00:00`).getTime() - padMs;
    const pE = new Date(`${p.end || p.start}T00:00:00`).getTime() + padMs;
    if (evS <= pE && evE >= pS) {
      const shortP = p.title.replace('[세종대] ', '').replace(' 및 수업결손 보충', '');
      return `${shortP}(${p.start.slice(5)}~${p.end.slice(5)}) 인접 — 방학 회차 권장`;
    }
  }
  return '';
}

export function safeLocalJsonPath(pathStr?: string): string {
  const s = String(pathStr || '').trim();
  if (!s || s.includes('..') || /^https?:/i.test(s)) return './saramin_local.json';
  return s.startsWith('./') ? s : `./${s.replace(/^\/+/, '')}`;
}

export function clipText(str: string, maxLen: number): string {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8;'): void {
  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type IsoDateString = `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

export function toIsoDate(val?: string): IsoDateString | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? (trimmed as IsoDateString) : undefined;
}
