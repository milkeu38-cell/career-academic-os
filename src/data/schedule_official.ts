import type {DdayItem, OfficialCalendarEvent} from '../types/domain';

const SJ_URL = 'https://www.sejong.ac.kr/kor/academics/schedule.do';

export const OFFICIAL_UPCOMING_DDAYS: Omit<DdayItem, 'id'>[] = [
  {title: '[세종대] 2026-2 기말 성적 열람 및 정정 (~01.02)', date: '2026-12-29', url: SJ_URL, internalTab: 'academy', internalSubTab: 'courses', source: '세종대 학사일정'},
  {title: '[세종대] 2026-2 기말 성적 최종 마감 (~01.05)', date: '2027-01-03', url: SJ_URL, internalTab: 'academy', internalSubTab: 'courses', source: '세종대 학사일정'},
  {title: '[한능검 82회] 심화 원서접수 마감 (01.12~19 · 시험 02.13)', date: '2027-01-19', url: 'https://historyexam.go.kr', internalTab: 'os', internalSubTab: 'roadmap', source: '국사편찬위원회'},
  {title: '[ADsP 52회] 원서접수 마감 (01.25~29 · 시험 02.27)', date: '2027-01-29', url: 'https://www.dataq.or.kr', internalTab: 'os', internalSubTab: 'roadmap', source: '데이터자격검정'},
  {title: '[SEMICON Korea 2027] 대학생 무료 사전등록 마감 (~02.05 · 현장 3만 원)', date: '2027-02-05', url: 'https://www.semiconkorea.org/ko', internalTab: 'activity', internalSubTab: '', source: 'SEMI Korea'},
  {title: '[세종대] 2027-1학기 재학생 수강신청 (~02.18)', date: '2027-02-15', url: SJ_URL, internalTab: 'academy', internalSubTab: 'simulator', source: '세종대 학사일정'},
  {title: '[SEMICON Korea 2027] 코엑스 전관+파르나스 (550+사·2,600부스, ~02.19)', date: '2027-02-17', url: 'https://www.semiconkorea.org/ko', internalTab: 'activity', internalSubTab: '', source: 'SEMI Korea'},
  {title: '[세종대] 2027-1학기 개강 (2학년 시작)', date: '2027-03-02', url: SJ_URL, internalTab: 'academy', internalSubTab: 'simulator', source: '세종대 학사일정'},
  {title: '[세종대] 2027-1학기 수강신청 확인 및 정정 (~03.08)', date: '2027-03-03', url: SJ_URL, internalTab: 'academy', internalSubTab: 'courses', source: '세종대 학사일정'},
];

// 명시적 1클릭 D-Day 등록 전용 2027 공식 시험·전시회·인증 마일스톤 (홈 자동 오염 방지)
export const OFFICIAL_2027_QUICK_DDAYS: ReadonlyArray<{
  id: string;
  label: string;
  sub: string;
  title: string;
  date: string;
  url: string;
  internalTab: string;
  internalSubTab: string;
  source: string;
}> = [
  {
    id: 'q27-semicon-reg',
    label: 'SEMICON Korea 2027 무료등록',
    sub: '사전등록 ~2/5 (현장 3만 원) · 본행사 2/17~19 코엑스',
    title: '[SEMICON Korea 2027] 무료 사전등록 마감 (본행사 2/17~19 코엑스)',
    date: '2027-02-05',
    url: 'https://www.semiconkorea.org/ko',
    internalTab: 'activity',
    internalSubTab: '',
    source: 'SEMI Korea',
  },
  {
    id: 'q27-history-82',
    label: '한능검 82회 (2027 82~86회)',
    sub: '접수 1/12~19 · 시험 2/13 (이후 5/23·8/7·10/16·11/27)',
    title: '[한능검 82회] 심화 원서접수 마감 (시험 2/13)',
    date: '2027-01-19',
    url: 'https://historyexam.go.kr',
    internalTab: 'os',
    internalSubTab: 'roadmap',
    source: '국사편찬위원회',
  },
  {
    id: 'q27-adsp-52',
    label: 'ADsP 52회 (2027 52~55회)',
    sub: '접수 1/25~29 · 시험 2/27 (이후 5/15·8/14·10/31)',
    title: '[ADsP 52회] 원서접수 마감 (시험 2/27)',
    date: '2027-01-29',
    url: 'https://www.dataq.or.kr',
    internalTab: 'os',
    internalSubTab: 'roadmap',
    source: '데이터자격검정',
  },
  {
    id: 'q27-eu-cra',
    label: 'EU CRA 전면 시행 (해외인증)',
    sub: '2027-01 국표원 해외인증지원센터(KSA) 발족 · 12/11 전면 시행',
    title: '[규격인증] EU CRA 전면 시행 (해외인증 슈퍼사이클)',
    date: '2027-12-11',
    url: 'https://www.knowtbt.kr/',
    internalTab: 'explore',
    internalSubTab: 'jobs',
    source: '국표원·KSA 해외인증',
  },
];

const mkEv = (
  start: string,
  end: string,
  title: string,
  type: 'sejong' | 'exam',
  source: string,
  url: string,
  internalTab = '',
  internalSubTab = '',
): OfficialCalendarEvent => ({
  start,
  end: end || start,
  title,
  type,
  source,
  url,
  internalTab,
  internalSubTab,
});

export const CALENDAR_OFFICIAL_EVENTS: OfficialCalendarEvent[] = [
  mkEv('2026-12-15', '2026-12-21', '[세종대] 2026-2 기말고사 및 수업결손 보충', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2026-12-22', '2026-12-28', '[세종대] 2026-2 기말고사 성적 입력', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2026-12-22', '2026-12-22', '[세종대] 동계방학 시작 및 계절학기 개강', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2026-12-29', '2027-01-02', '[세종대] 2026-2 기말 성적 열람 및 정정 (~01.02)', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-01-03', '2027-01-05', '[세종대] 2026-2 기말고사 성적 마감 (~01.05)', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-01-26', '2027-02-01', '[세종대] 2027-1학기 휴·복학 신청 (~02.01)', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'grad'),
  mkEv('2027-02-15', '2027-02-18', '[세종대] 2027-1학기 재학생 수강신청 (~02.18)', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'simulator'),
  mkEv('2027-02-22', '2027-02-25', '[세종대] 2027-1학기 등록기간', 'sejong', '세종대 학사일정', SJ_URL),
  mkEv('2027-03-02', '2027-03-02', '[세종대] 2027-1학기 개강', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'simulator'),
  mkEv('2027-03-03', '2027-03-08', '[세종대] 1학기 수강신청 확인 및 변경 (정정)', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-03-24', '2027-03-26', '[세종대] 1학기 수강신청 과목 철회 (W)', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-04-20', '2027-04-26', '[세종대] 1학기 중간고사', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-05-01', '2027-05-01', '[세종대] 창립 87주년 기념휴일', 'sejong', '세종대 학사일정', SJ_URL),
  mkEv('2027-05-04', '2027-05-08', '[세종대] 1학기 중간고사 성적 열람 및 정정', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-05-31', '2027-06-03', '[세종대] 하계 계절학기 수강신청', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-06-07', '2027-06-28', '[세종대] 1학기 강의평가', 'sejong', '세종대 학사일정', SJ_URL),
  mkEv('2027-06-15', '2027-06-21', '[세종대] 1학기 기말고사 및 수업결손 보충', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-06-22', '2027-06-22', '[세종대] 하계방학 시작 및 계절학기 개강', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-06-28', '2027-07-02', '[세종대] 1학기 기말고사 성적 열람 및 정정', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-07-03', '2027-07-05', '[세종대] 1학기 기말고사 성적 마감', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-08-10', '2027-08-17', '[세종대] 2학기 재학생 수강신청', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'simulator'),
  mkEv('2027-08-23', '2027-08-26', '[세종대] 2학기 등록기간', 'sejong', '세종대 학사일정', SJ_URL),
  mkEv('2027-09-01', '2027-09-01', '[세종대] 2학기 개강', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'simulator'),
  mkEv('2027-09-02', '2027-09-07', '[세종대] 2학기 수강신청 확인 및 변경', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-09-22', '2027-09-24', '[세종대] 2학기 수강신청 과목 철회', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-10-19', '2027-10-25', '[세종대] 2학기 중간고사', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-11-30', '2027-12-02', '[세종대] 동계 계절학기 수강신청', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-12-14', '2027-12-20', '[세종대] 2학기 기말고사 및 수업결손 보충', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),
  mkEv('2027-12-21', '2027-12-21', '[세종대] 동계방학 시작 및 계절학기 개강', 'sejong', '세종대 학사일정', SJ_URL, 'academy', 'courses'),

  mkEv('2027-01-01', '2027-01-31', '[해외인증] 국표원 해외인증지원센터(KSA) 발족 (KnowTBT)', 'exam', '국표원·KSA', 'https://www.knowtbt.kr/', 'explore', 'jobs'),
  mkEv('2027-02-05', '2027-02-05', '[SEMICON Korea 2027] 대학생 무료 사전등록 마감 (현장 30,000원)', 'exam', 'SEMI Korea', 'https://www.semiconkorea.org/ko', 'activity'),
  mkEv('2027-02-17', '2027-02-19', '[SEMICON Korea 2027] 코엑스 전관+파르나스 (550+사·2,600부스)', 'exam', 'SEMI Korea', 'https://www.semiconkorea.org/ko', 'activity'),

  mkEv('2027-01-12', '2027-01-19', '[한능검 82회] 심화 원서접수', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-02-13', '2027-02-13', '[한능검 82회] 시험일 (토)', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-01-25', '2027-01-29', '[ADsP 52회] 원서접수 (2학년 추천)', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-02-27', '2027-02-27', '[ADsP 52회] 시험일 (토)', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-02-01', '2027-02-05', '[SQLD 64회] 원서접수', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-03-13', '2027-03-13', '[SQLD 64회] 시험일 (토)', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-04-12', '2027-04-16', '[ADsP 53회] 원서접수', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-05-15', '2027-05-15', '[ADsP 53회] 시험일 (토)', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-04-20', '2027-04-27', '[한능검 83회] 원서접수', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-05-23', '2027-05-23', '[한능검 83회] 시험일 (일)', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-07-06', '2027-07-13', '[한능검 84회] 원서접수', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-08-07', '2027-08-07', '[한능검 84회] 시험일 (토)', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-07-12', '2027-07-16', '[ADsP 54회] 원서접수', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-08-14', '2027-08-14', '[ADsP 54회] 시험일 (토)', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-09-27', '2027-10-01', '[ADsP 55회] 원서접수', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-10-16', '2027-10-16', '[한능검 85회] 시험일 (토)', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-10-31', '2027-10-31', '[ADsP 55회] 시험일 (일)', 'exam', '데이터자격검정', 'https://www.dataq.or.kr', 'os', 'roadmap'),
  mkEv('2027-11-27', '2027-11-27', '[한능검 86회] 시험일 (토)', 'exam', '국사편찬위원회', 'https://historyexam.go.kr', 'os', 'roadmap'),
  mkEv('2027-12-11', '2027-12-11', '[해외인증] EU CRA(사이버복원력법) 전면 시행', 'exam', 'EU·KSA 해외인증', 'https://www.knowtbt.kr/', 'explore', 'jobs'),

  mkEv('2027-01-18', '2027-01-21', '[Q-Net] 기사 1회 필기 접수', 'exam', '큐넷(Q-Net)', 'https://www.q-net.or.kr', 'os', 'roadmap'),
  mkEv('2027-02-12', '2027-03-02', '[Q-Net] 기사 1회 필기시험 기간', 'exam', '큐넷(Q-Net)', 'https://www.q-net.or.kr', 'os', 'roadmap'),
  mkEv('2027-04-12', '2027-04-15', '[Q-Net] 기사 2회 필기 접수', 'exam', '큐넷(Q-Net)', 'https://www.q-net.or.kr', 'os', 'roadmap'),
  mkEv('2027-05-07', '2027-05-26', '[Q-Net] 기사 2회 필기시험 기간', 'exam', '큐넷(Q-Net)', 'https://www.q-net.or.kr', 'os', 'roadmap'),
  mkEv('2027-07-20', '2027-07-23', '[Q-Net] 기사 3회 필기 접수', 'exam', '큐넷(Q-Net)', 'https://www.q-net.or.kr', 'os', 'roadmap'),
  mkEv('2027-08-13', '2027-09-01', '[Q-Net] 기사 3회 필기시험 기간', 'exam', '큐넷(Q-Net)', 'https://www.q-net.or.kr', 'os', 'roadmap'),
  mkEv('2027-01-25', '2027-01-28', '[KCA] 정보통신·무선설비기사 1회 접수', 'exam', 'KCA 자격검정', 'https://www.cq.or.kr', 'os', 'roadmap'),
  mkEv('2027-05-10', '2027-05-14', '[KCA] 정보통신·무선설비기사 2회 접수', 'exam', 'KCA 자격검정', 'https://www.cq.or.kr', 'os', 'roadmap'),
  mkEv('2027-08-30', '2027-09-02', '[KCA] 정보통신·무선설비기사 4회 접수', 'exam', 'KCA 자격검정', 'https://www.cq.or.kr', 'os', 'roadmap'),
];

export const LEGACY_SAMPLE_DDAY_SIGNATURES: string[] = [
  '2학년 1학기 개강 (HW 과목 세팅)|2027-03-02',
  '여름방학 반도체 공정실습 / OPIc 목표|2027-07-01',
];

export const TAB_LABEL_MAP: Record<string, string> = {
  os: '홈',
  'os:compass': '나침반',
  'os:roadmap': '로드맵',
  explore: '진로 · 탐색',
  'explore:diag': '진단 · 소거법',
  'explore:jobs': '직무 지도',
  'explore:compare': '기업 · 밸류체인',
  'explore:labs': '연구실',
  academy: '학사',
  'academy:grad': '졸업 · GPA',
  'academy:courses': '교과목',
  'academy:simulator': '시뮬레이터',
  'academy:labs': '연구실',
  'academy:compare': '기업 · 밸류체인',
  'academy:jobs': '직무 지도',
  activity: '공고 · 지원',
  roadmap: '로드맵',
  ai: 'AI · STAR',
};
