import {inferStageFit} from '../core/diagnosisEngine';
import {safeUrl} from '../core/utils';
import type {ActivityItem, EligibilityTag} from '../types/domain';

export type ActivitySmartTab =
  | 'all'
  | 'open_2nd'
  | 'public_intern'
  | 'campus_must'
  | 'upper_3rd_plus'
  | 'clipped';

export const ELIGIBILITY_LABELS: Record<EligibilityTag, string> = {
  open_2nd: '2학년 즉시도전',
  public_intern: '공기업·체험인턴',
  campus_must: '교내·경진대회',
  upper_3rd_plus: '미래 JD·3학년+',
};

export function inferEligibilityTag(act: ActivityItem): EligibilityTag {
  if (
    act.eligibilityTag === 'open_2nd' ||
    act.eligibilityTag === 'public_intern' ||
    act.eligibilityTag === 'campus_must' ||
    act.eligibilityTag === 'upper_3rd_plus'
  ) {
    return act.eligibilityTag;
  }

  const text = `${act.title || ''} ${act.summary || ''} ${act.source || ''} ${(act.tags || []).join(' ')}`.toLowerCase();

  if (
    /(알리오|잡알리오|ust|출연연|공기업|체험형\s*청년인턴|체험형\s*인턴|한국전력|코트라|kist|etri)/.test(
      text,
    )
  ) {
    return 'public_intern';
  }

  if (
    act.source_type === 'school' ||
    /(세종대|두드림|유드림|교내|학술제|경진대회|창의설계|공학인증|확약서)/.test(text)
  ) {
    return 'campus_must';
  }

  const stage = inferStageFit(act);
  if (stage === 'school_notice') return 'campus_must';
  if (stage === 'now_2nd') return 'open_2nd';
  return 'upper_3rd_plus';
}

export function inferNoticeNote(act: ActivityItem): string | undefined {
  if (act.noticeNote && act.noticeNote.trim()) return act.noticeNote.trim();
  const text = `${act.title || ''} ${act.source || ''} ${act.summary || ''}`.toLowerCase();
  if (text.includes('idec')) {
    return 'IDEC 전일 결석 시 8개월 수강 제한';
  }
  if (text.includes('ktl') && /(국비|내일배움|아카데미|교육)/.test(text)) {
    return 'KTL 국비: 3학년+ 내일배움카드 해금';
  }
  return undefined;
}

export function inferBenefitTag(act: ActivityItem): string | undefined {
  if (act.benefitTag && act.benefitTag.trim()) return act.benefitTag.trim();
  const text = `${act.title || ''} ${(act.tags || []).join(' ')} ${act.summary || ''}`;
  const benefits: string[] = [];
  if (/무료|국비/.test(text)) benefits.push('무료');
  if (/수당|장학|지원금|230만/.test(text)) benefits.push('수당/장학');
  if (/수료증|인증서/.test(text)) benefits.push('수료증');
  return benefits.length ? benefits.slice(0, 2).join(' · ') : undefined;
}

export interface CareerPlatformPreset {
  id: string;
  name: string;
  badge: string;
  desc: string;
  url: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
}

export const CAREER_PLATFORM_PRESETS: readonly CareerPlatformPreset[] = [
  {
    id: 'udream',
    name: '세종 유드림',
    badge: '교내 폐쇄망',
    desc: '현장실습 기업리스트 · 교육 연계 경진대회 확인',
    url: 'https://udream.sejong.ac.kr/',
  },
  {
    id: 'work24-yw',
    name: '미래내일 일경험',
    badge: '2학년+ 가능',
    desc: '재학생 참여 가능 사기업·공공기관 8~12주 인턴/프로젝트',
    url: 'https://yw.work24.go.kr/main.do',
  },
  {
    id: 'linkareer',
    name: '링커리어',
    badge: '공모전·합격자소서',
    desc: '공모전 및 반도체·전자·품질·기술영업 합격자소서 탐색',
    url: 'https://linkareer.com/list/contest',
    secondaryUrl: 'https://linkareer.com/cover-letter/search',
    secondaryLabel: '합격자소서',
  },
  {
    id: 'jasoseol',
    name: '자소설닷컴',
    badge: '공채 달력',
    desc: '대기업·중견 공채 달력 & 합격 스펙 비교',
    url: 'https://jasoseol.com/',
  },
  {
    id: 'jobalio',
    name: '잡알리오',
    badge: '공공기관 공식',
    desc: '공기업·출연연 체험형 청년인턴 상세 필터',
    url: 'https://job.alio.go.kr/recruit.do',
  },
  {
    id: 'jobda',
    name: 'JOBDA AI역검',
    badge: '무료 연습',
    desc: 'AI 역량검사 실전 시뮬레이션 무료 연습',
    url: 'https://www.jobda.im/',
  },
] as const;

export function buildCatchInterviewSearchUrl(companyName: string): string {
  const clean = String(companyName || '')
    .split(/[(\s·]/)[0]
    .trim();
  const base = clean
    ? `https://www.catch.co.kr/Comp/CompMajor?SearchWord=${encodeURIComponent(clean)}`
    : 'https://www.catch.co.kr/Comp/CompMajor';
  return safeUrl(base) || 'https://www.catch.co.kr/';
}

export const SEJONG_ELIBRARY_GUIDE = {
  title: '세종대 전자도서관 무료 인적성(GSAT·HMAT) 3단계 가이드',
  steps: [
    '1) 알라딘 전자도서관 또는 교보문고 전자도서관 앱 설치 → [세종대학교 학술정보원] 구독형 도서관(무료) 선택·포털 로그인',
    '2) 검색창에 GSAT · HMAT · SKCT · NCS · OPIc 등 목표 시험명 검색',
    '3) 전자책 무료 대여 후 문제풀이 연습 (종이책 구매 비용 0원 · 방학 선행 연습 최적)',
  ],
  libraryUrl: 'https://library.sejong.ac.kr/',
} as const;

export const SEJONG_OPIC_STRATEGY = {
  title: '세종대 제휴 OPIc / 토익스피킹 할인 & TTL 전략',
  discountTip:
    '세종대 대학연합(학교 제휴) 할인 접수 시 정규 응시료 대비 약 15% 할인 적용 (두드림/학생지원 공지 확인)',
  strategy2027: '2027 취득 → 세종대 영어졸업인증 영구 인정 확보',
  strategy2028: '2028 하반기 갱신 → 2029~2030 공채 유효기간(2년) 최적화',
  url: 'https://www.opic.or.kr/',
} as const;

export interface SeasonCheckItem {
  id: string;
  label: string;
  windowText: string;
  isActiveNow: boolean;
  priority: 'high' | 'normal';
  ddayDate?: string;
  ddayTitle?: string;
  url: string;
  note: string;
}

export function getActiveSeasonChecks(nowDate = new Date()): SeasonCheckItem[] {
  const year = nowDate.getFullYear();
  const month = nowDate.getMonth() + 1;
  const day = nowDate.getDate();

  const semiconActive = year === 2027 && (month === 1 || (month === 2 && day <= 19));
  const history82Active = year === 2027 && (month === 1 || (month === 2 && day <= 13));
  const adsp52Active = year === 2027 && (month === 1 || (month === 2 && day <= 27));
  const craActive = year === 2027 && (month === 1 || month >= 10);
  const ustSummer = month === 4 || month === 5;
  const ustWinter = month === 10 || month === 11;
  const ustActive = ustSummer || ustWinter;
  const udreamActive = [1, 5, 7, 11].includes(month);
  const kancOpenSoon = day <= 7;

  return [
    {
      id: 'season-semicon-2027',
      label: 'SEMICON Korea 2027',
      windowText: '2027-02-17~19 · 무료사전등록 ~2/5',
      isActiveNow: semiconActive,
      priority: semiconActive ? 'high' : 'normal',
      ddayDate: '2027-02-05',
      ddayTitle: '[SEMICON Korea 2027] 무료 사전등록 마감 (본행사 2/17~19 코엑스)',
      url: 'https://www.semiconkorea.org/ko',
      note: '코엑스 전관+파르나스 (550+사·2,600부스 · 현장 30,000원)',
    },
    {
      id: 'season-history-2027',
      label: '한능검 2027 (제82~86회)',
      windowText: '82회 접수 1/12~19 · 시험 2/13',
      isActiveNow: history82Active,
      priority: history82Active ? 'high' : 'normal',
      ddayDate: '2027-01-19',
      ddayTitle: '[한능검 82회] 심화 원서접수 마감 (시험 2/13)',
      url: 'https://historyexam.go.kr/',
      note: '2027 일정: 2/13 · 5/23 · 8/7 · 10/16 · 11/27',
    },
    {
      id: 'season-adsp-2027',
      label: 'ADsP 2027 (제52~55회)',
      windowText: '52회 접수 1/25~29 · 시험 2/27',
      isActiveNow: adsp52Active,
      priority: adsp52Active ? 'high' : 'normal',
      ddayDate: '2027-01-29',
      ddayTitle: '[ADsP 52회] 원서접수 마감 (시험 2/27)',
      url: 'https://www.dataq.or.kr/',
      note: '2027 일정: 2/27 · 5/15 · 8/14 · 10/31 (2학년 즉시응시)',
    },
    {
      id: 'season-eu-cra-2027',
      label: 'EU CRA · 해외인증지원센터',
      windowText: '2027-01 KSA 발족 · 2027-12-11 시행',
      isActiveNow: craActive,
      priority: craActive ? 'high' : 'normal',
      ddayDate: '2027-12-11',
      ddayTitle: '[규격인증] EU CRA 전면 시행 (해외인증 슈퍼사이클)',
      url: 'https://www.knowtbt.kr/',
      note: '국표원 해외인증지원센터(KSA) · EU CRA 규제 대응 트랙',
    },
    {
      id: `season-udream-${year}-${month}`,
      label: '유드림 현장실습 모집',
      windowText: '1·5·7·11월 시즌',
      isActiveNow: udreamActive,
      priority: udreamActive ? 'high' : 'normal',
      url: 'https://udream.sejong.ac.kr/',
      note: '계절(하계/동계) 및 정규학기 표준현장실습 기업리스트 확인',
    },
    {
      id: `season-ust-${year}-${month}`,
      label: 'UST 출연연 연구인턴십',
      windowText: '하계 4~5월 / 동계 10~11월',
      isActiveNow: ustActive,
      priority: ustActive ? 'high' : 'normal',
      url: 'https://intern.ust.ac.kr/',
      note: 'KIST·ETRI 등 출연연 방학 연구인턴십 (연구수당 지급)',
    },
    {
      id: `season-kanc-${year}-${month}`,
      label: 'KANC 오픈팹 선착순',
      windowText: '매월 1일 선착순',
      isActiveNow: kancOpenSoon,
      priority: kancOpenSoon ? 'high' : 'normal',
      url: 'https://css.kanc.re.kr/cgnb02/snb05.do',
      note: '수원 광교 무료 클린룸 장비교육 월초 신청',
    },
  ];
}
