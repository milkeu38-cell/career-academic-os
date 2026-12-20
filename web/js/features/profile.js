// ==========================================================
// Career & Academic OS (v7.6) 프로필 · KPI 바 · 36직무/과목매칭 · 공식 D-Day · 2컬럼 캘린더 · 아카이브
//  - 달력 시험기간(±5일) 충돌 감지 / 어학 2년 유효기간(TTL) 추적 / 방학 D-45 골든타임 알림
// ==========================================================

const OFFICIAL_UPCOMING_DDAYS = [
  { title: "[세종대] 2026-2 기말 성적 열람 및 정정 (~01.02)", date: "2026-12-29", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" },
  { title: "[세종대] 2026-2 기말 성적 최종 마감 (~01.05)", date: "2027-01-03", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" },
  { title: "[Q-Net] 2027 기사 제1회 필기 접수 (~01.21 · 고학년 참고)", date: "2027-01-18", url: "https://www.q-net.or.kr/man001.do?gSite=Q", internalTab: "roadmap", internalSubTab: "", source: "큐넷(Q-Net)" },
  { title: "[세종대] 2027-1학기 휴·복학 신청 (~02.01)", date: "2027-01-26", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" },
  { title: "[세종대] 2027-1학기 재학생 수강신청 (~02.18)", date: "2027-02-15", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator", source: "세종대 학사일정" },
  { title: "[세종대] 2027-1학기 개강", date: "2027-03-02", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator", source: "세종대 학사일정" },
  { title: "[세종대] 2027-1학기 수강신청 과목 확인 및 변경 (~03.08)", date: "2027-03-03", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses", source: "세종대 학사일정" }
];

// 세종대 1년치 공식 학사일정 + 국가기술·데이터자격 공식 일정 전수 DB
const CALENDAR_OFFICIAL_EVENTS = [
  // 🎓 세종대학교 공식 학사일정 (1년 12개월 전수)
  { start: "2026-12-15", end: "2026-12-21", title: "[세종대] 2026-2 기말고사 및 수업결손 보충", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2026-12-22", end: "2026-12-28", title: "[세종대] 2026-2 기말고사 성적 입력", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2026-12-22", end: "2026-12-22", title: "[세종대] 동계방학 시작 및 계절학기 개강", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2026-12-29", end: "2027-01-02", title: "[세종대] 2026-2 기말 성적 열람 및 정정 (~01.02)", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-01-03", end: "2027-01-05", title: "[세종대] 2026-2 기말고사 성적 마감 (~01.05)", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-01-26", end: "2027-02-01", title: "[세종대] 2027-1학기 휴·복학 신청 (~02.01)", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-02-15", end: "2027-02-18", title: "[세종대] 2027-1학기 재학생 수강신청 (~02.18)", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator" },
  { start: "2027-02-19", end: "2027-02-19", title: "[세종대] 제85회 학위수여식", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-02-22", end: "2027-02-22", title: "[세종대] 2027학년도 입학식", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-02-22", end: "2027-02-25", title: "[세종대] 2027-1학기 등록기간", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-03-02", end: "2027-03-02", title: "[세종대] 2027-1학기 개강", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator" },
  { start: "2027-03-03", end: "2027-03-08", title: "[세종대] 1학기 수강신청 과목 확인 및 변경 (정정기간)", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-03-03", end: "2027-03-16", title: "[세종대] 교직과정 이수 신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-03-24", end: "2027-03-26", title: "[세종대] 1학기 수강신청 과목 철회 (W)", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-04-20", end: "2027-04-26", title: "[세종대] 1학기 중간고사", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-04-27", end: "2027-05-03", title: "[세종대] 1학기 중간고사 성적 입력", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-05-01", end: "2027-05-01", title: "[세종대] 창립 87주년 기념휴일", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-05-03", end: "2027-05-27", title: "[세종대] 복수·부전공 및 연계융합전공 신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-05-04", end: "2027-05-08", title: "[세종대] 1학기 중간고사 성적 열람 및 정정", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-05-10", end: "2027-06-18", title: "[세종대] 세종인재자기설계전공 신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-05-31", end: "2027-06-03", title: "[세종대] 하계 계절학기 수강신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-05-31", end: "2027-06-11", title: "[세종대] 2학기 전과 신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-06-07", end: "2027-06-28", title: "[세종대] 1학기 강의평가", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-06-15", end: "2027-06-21", title: "[세종대] 1학기 기말고사 및 수업결손 보충", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-06-21", end: "2027-06-27", title: "[세종대] 1학기 기말고사 성적 입력", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-06-22", end: "2027-06-22", title: "[세종대] 하계방학 시작 및 계절학기 개강", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-06-28", end: "2027-07-02", title: "[세종대] 1학기 기말고사 성적 열람 및 정정", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-07-03", end: "2027-07-05", title: "[세종대] 1학기 기말고사 성적 마감", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-07-26", end: "2027-08-01", title: "[세종대] 2학기 복학·휴학 신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-08-10", end: "2027-08-17", title: "[세종대] 2학기 재학생 수강신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator" },
  { start: "2027-08-20", end: "2027-08-20", title: "[세종대] 제85회 후기 학위수여식", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-08-23", end: "2027-08-26", title: "[세종대] 2학기 등록기간", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-09-01", end: "2027-09-01", title: "[세종대] 2학기 개강", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "simulator" },
  { start: "2027-09-02", end: "2027-09-07", title: "[세종대] 2학기 수강신청 과목 확인 및 변경", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-09-22", end: "2027-09-24", title: "[세종대] 2학기 수강신청 과목 철회", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-10-19", end: "2027-10-25", title: "[세종대] 2학기 중간고사", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-11-01", end: "2027-11-25", title: "[세종대] 복수·부전공 및 연계융합전공 신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "", internalSubTab: "" },
  { start: "2027-11-30", end: "2027-12-02", title: "[세종대] 동계 계절학기 수강신청", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-12-14", end: "2027-12-20", title: "[세종대] 2학기 기말고사 및 수업결손 보충", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },
  { start: "2027-12-21", end: "2027-12-21", title: "[세종대] 동계방학 시작 및 계절학기 개강", type: "sejong", source: "세종대 학사일정", url: "https://www.sejong.ac.kr/kor/academics/schedule.do", internalTab: "academy", internalSubTab: "courses" },

  // 📝 국가자격 · 공인자격 2027년 공식 시험일정
  { start: "2027-01-18", end: "2027-01-21", title: "[Q-Net] 기사 1회 필기 접수", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-02-12", end: "2027-03-02", title: "[Q-Net] 기사 1회 필기시험 기간 (CBT)", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-03-10", end: "2027-03-10", title: "[Q-Net] 기사 1회 필기 합격자 발표", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-03-22", end: "2027-03-25", title: "[Q-Net] 기사 1회 실기 접수", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-04-17", end: "2027-05-04", title: "[Q-Net] 기사 1회 실기시험 기간", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-04-12", end: "2027-04-15", title: "[Q-Net] 기사 2회 필기 접수", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-05-07", end: "2027-05-26", title: "[Q-Net] 기사 2회 필기시험 기간 (CBT)", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-06-15", end: "2027-06-18", title: "[Q-Net] 기사 2회 실기 접수", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-07-10", end: "2027-07-28", title: "[Q-Net] 기사 2회 실기시험 기간", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-07-20", end: "2027-07-23", title: "[Q-Net] 기사 3회 필기 접수", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-08-13", end: "2027-09-01", title: "[Q-Net] 기사 3회 필기시험 기간 (CBT)", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-09-21", end: "2027-09-24", title: "[Q-Net] 기사 3회 실기 접수", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-10-30", end: "2027-11-19", title: "[Q-Net] 기사 3회 실기시험 기간", type: "exam", source: "큐넷(Q-Net)", url: "https://www.q-net.or.kr", internalTab: "roadmap" },
  { start: "2027-01-25", end: "2027-01-28", title: "[KCA] 정보통신·무선설비기사 1회 필기 접수", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-02-10", end: "2027-03-05", title: "[KCA] 기사 1회 필기시험 기간 (CBT)", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-03-12", end: "2027-03-12", title: "[KCA] 기사 1회 필기 합격자 발표", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-03-15", end: "2027-03-18", title: "[KCA] 기사 1회 실기 접수", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-04-10", end: "2027-04-25", title: "[KCA] 기사 1회 실기시험 기간", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-05-10", end: "2027-05-14", title: "[KCA] 기사 2회 필기 접수", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-05-24", end: "2027-06-14", title: "[KCA] 기사 2회 필기시험 기간", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-06-21", end: "2027-06-24", title: "[KCA] 기사 2회 실기 접수", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-07-24", end: "2027-08-06", title: "[KCA] 기사 2회 실기시험 기간", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-08-30", end: "2027-09-02", title: "[KCA] 기사 4회 필기 접수", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-09-13", end: "2027-10-08", title: "[KCA] 기사 4회 필기시험 기간", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-10-18", end: "2027-10-21", title: "[KCA] 기사 4회 실기 접수", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-11-13", end: "2027-11-28", title: "[KCA] 기사 4회 실기시험 기간", type: "exam", source: "KCA 자격검정", url: "https://www.cq.or.kr", internalTab: "roadmap" },
  { start: "2027-01-12", end: "2027-01-19", title: "[한능검 82회] 원서접수", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-02-13", end: "2027-02-13", title: "[한능검 82회] 시험일 (토)", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-04-20", end: "2027-04-27", title: "[한능검 83회] 원서접수", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-05-23", end: "2027-05-23", title: "[한능검 83회] 시험일 (일)", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-07-06", end: "2027-07-13", title: "[한능검 84회] 원서접수", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-08-07", end: "2027-08-07", title: "[한능검 84회] 시험일 (토)", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-09-06", end: "2027-09-13", title: "[한능검 85회] 원서접수", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-10-16", end: "2027-10-16", title: "[한능검 85회] 시험일 (토)", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-11-02", end: "2027-11-09", title: "[한능검 86회] 원서접수", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-11-27", end: "2027-11-27", title: "[한능검 86회] 시험일 (토)", type: "exam", source: "국사편찬위원회", url: "https://historyexam.go.kr", internalTab: "roadmap" },
  { start: "2027-01-25", end: "2027-01-29", title: "[ADsP 52회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-02-27", end: "2027-02-27", title: "[ADsP 52회] 시험일 (토)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-02-01", end: "2027-02-05", title: "[SQLD 64회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-03-13", end: "2027-03-13", title: "[SQLD 64회] 시험일 (토)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-04-12", end: "2027-04-16", title: "[ADsP 53회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-05-15", end: "2027-05-15", title: "[ADsP 53회] 시험일 (토)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-04-26", end: "2027-04-30", title: "[SQLD 65회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-05-29", end: "2027-05-29", title: "[SQLD 65회] 시험일 (토)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-07-12", end: "2027-07-16", title: "[ADsP 54회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-08-14", end: "2027-08-14", title: "[ADsP 54회] 시험일 (토)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-07-26", end: "2027-07-30", title: "[SQLD 66회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-08-28", end: "2027-08-28", title: "[SQLD 66회] 시험일 (토)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-09-27", end: "2027-10-01", title: "[ADsP 55회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-10-31", end: "2027-10-31", title: "[ADsP 55회] 시험일 (일)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-10-12", end: "2027-10-18", title: "[SQLD 67회] 원서접수", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" },
  { start: "2027-11-14", end: "2027-11-14", title: "[SQLD 67회] 시험일 (일)", type: "exam", source: "데이터자격검정", url: "https://www.dataq.or.kr", internalTab: "roadmap" }
];

const LEGACY_SAMPLE_DDAY_SIGNATURES = [
  "2학년 1학기 개강 (HW 과목 세팅)|2027-03-02",
  "여름방학 반도체 공정실습 / OPIc 목표|2027-07-01"
];

const TAB_LABEL_MAP = {
  os: "🏠 커리어 OS", academy: "🎓 졸업·학사", "academy:courses": "🎓 성적·졸업",
  "academy:simulator": "🗓️ 시뮬레이터", "academy:labs": "🔬 연구실", "academy:jobs": "🗺️ 직무지도",
  activity: "📢 공고허브", roadmap: "✅ 로드맵", ai: "🤖 AI스튜디오"
};

const LANG_TTL_REGEX = /(opic|오픽|toeic|토익|토스|토익스피킹|teps|텝스|toefl|토플|ielts)/i;

let calViewState = { year: new Date().getFullYear(), month: new Date().getMonth() + 1, selectedDate: "", filter: "all" };
let lastRenderedCalEvents = [];

function calcSejongGpaPct(gpaVal) {
  const n = Number(gpaVal);
  return Number.isFinite(n) && n > 0 ? ((n * 10) + 55).toFixed(1) : "";
}

function cleanMetricText(raw = "") {
  return String(raw || "").replace(/\s*\([^)]*\)/g, "").trim();
}

function expandSubjectTokens(rawSubjects = "") {
  const tokens = [];
  String(rawSubjects || "").split(",").forEach((chunk) => {
    const clean = chunk.replace(/\([^)]*\)/g, "").trim();
    if (!clean) return;
    if (clean.includes("/")) { clean.split("/").forEach((part) => { if (part.trim()) tokens.push(part.trim()); }); return; }
    const dotMatch = clean.match(/^(.+?)1·2$/);
    if (dotMatch) { tokens.push(`${dotMatch[1]}1`, `${dotMatch[1]}2`); return; }
    tokens.push(clean);
  });
  return tokens;
}

function getJobCourseReadiness(job) {
  if (!job?.subjects || typeof getAllCourses !== "function" || typeof getCourseGradesMap !== "function") {
    return { total: 0, earned: [], planned: [], missing: [] };
  }
  const allCourses = getAllCourses(), grades = getCourseGradesMap();
  const norm = (s) => String(s || "").replace(/\([^)]*\)/g, "").replace(/\s+/g, "").toLowerCase();
  const aliasMap = { "전자기1": "전자기학1", "전자기2": "전자기학2", "반도체공학": "고급물리전자" };
  const courseEntries = allCourses.map((c) => {
    const short = c.name.split(" [")[0].split(" (")[0];
    return { id: c.id, short, normName: norm(short), grade: grades[c.id] || "" };
  });
  const earned = [], planned = [], missing = [], seenIds = new Set();
  expandSubjectTokens(job.subjects).forEach((tok) => {
    const tNorm = norm(tok), altNorm = norm(aliasMap[tok] || "");
    const found = courseEntries.find((ce) => ce.normName === tNorm || (altNorm && ce.normName === altNorm))
      || courseEntries.find((ce) => tNorm.length >= 3 && ce.normName.startsWith(tNorm));
    if (!found || seenIds.has(found.id)) return;
    seenIds.add(found.id);
    if (typeof isGradeEarned === "function" && isGradeEarned(found.grade)) earned.push(found.short);
    else if (found.grade === "PLAN") planned.push(found.short);
    else missing.push(found.short);
  });
  return { total: earned.length + planned.length + missing.length, earned, planned, missing };
}
window.getJobCourseReadiness = getJobCourseReadiness;

function _computeLanguageTtlInfo(item) {
  if (!item) return null;
  const hay = `${item.title || ""} ${item.detail || ""}`;
  if (!LANG_TTL_REGEX.test(hay)) return null;
  const src = `${item.date || ""} ${item.detail || ""}`;
  let y = 0, m = 0, d = 1;
  const fullM = src.match(/(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/);
  if (fullM) { y = Number(fullM[1]); m = Number(fullM[2]); d = Number(fullM[3]); }
  else {
    const ymM = src.match(/(20\d{2})[-./](0[1-9]|1[0-2])(?![-./\d])/);
    if (!ymM) return null;
    y = Number(ymM[1]); m = Number(ymM[2]); d = 1;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const expYear = y + 2;
  const expDay = (m === 2 && d === 29) ? 28 : d;
  const expYmd = `${expYear}-${String(m).padStart(2, "0")}-${String(expDay).padStart(2, "0")}`;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const remDays = Math.round((new Date(expYmd + "T00:00:00") - today) / 86400000);
  return { acquiredYmd: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, expYmd, remDays };
}

function _getSejongExamPeriods() {
  return CALENDAR_OFFICIAL_EVENTS.filter((e) => e.type === "sejong" && /(중간고사|기말고사)/.test(e.title) && !/성적/.test(e.title));
}

function findExamPeriodConflict(ev) {
  if (!ev || ev.type !== "exam" || !/시험/.test(ev.title || "")) return "";
  const evS = new Date(ev.start + "T00:00:00").getTime();
  const evE = new Date((ev.end || ev.start) + "T00:00:00").getTime();
  const padMs = 5 * 86400000;
  for (const p of _getSejongExamPeriods()) {
    const pS = new Date(p.start + "T00:00:00").getTime() - padMs;
    const pE = new Date((p.end || p.start) + "T00:00:00").getTime() + padMs;
    if (evS <= pE && evE >= pS) {
      const shortP = p.title.replace("[세종대] ", "").replace(" 및 수업결손 보충", "");
      return `${shortP}(${p.start.slice(5)}~${p.end.slice(5)}) 인접 — 방학 회차 권장`;
    }
  }
  return "";
}

function _buildCalendarGoldenTimeHtml() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const bmCount = (readJson(KEYS.labBookmarks, []) || []).length;
  const breaks = [
    { name: "하계방학", date: `${today.getFullYear()}-06-22` },
    { name: "동계방학", date: `${today.getFullYear()}-12-21` },
    { name: "하계방학", date: `${today.getFullYear() + 1}-06-22` }
  ];
  const nextBreak = breaks
    .map((b) => ({ ...b, diff: Math.round((new Date(b.date + "T00:00:00") - today) / 86400000) }))
    .filter((b) => b.diff >= 0)
    .sort((a, b) => a.diff - b.diff)[0];

  if (nextBreak && nextBreak.diff >= 15 && nextBreak.diff <= 55) {
    return `<div class="info-box" style="margin:0 0 10px; font-size:0.79rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
      <span>🔔 <strong>${escapeHTML(nextBreak.name)} D-${nextBreak.diff} 골든타임:</strong> 학부연구생 컨택 메일 발송 &amp; IDEC·나노 공정실습 접수 적기입니다.</span>
      <button type="button" class="btn-sub btn-preset" style="padding:3px 8px; font-size:0.73rem;" onclick="closeDdayCalendarModal(); navigateToAppSection('academy','labs');">🔬 연구실(${bmCount} 북마크) ↗</button>
    </div>`;
  }
  const m = today.getMonth() + 1;
  if (m === 12 || m === 1 || m === 2 || m === 7 || m === 8) {
    return `<div class="info-box" style="margin:0 0 10px; font-size:0.79rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
      <span>⚡ <strong>방학 · 차기 수강신청 준비기:</strong> 시뮬레이터 TOP 10 랭커와 재수강 ROI를 점검하세요.</span>
      <button type="button" class="btn-sub btn-preset" style="padding:3px 8px; font-size:0.73rem;" onclick="closeDdayCalendarModal(); navigateToAppSection('academy','simulator');">🗓️ 시뮬레이터 ↗</button>
    </div>`;
  }
  return "";
}

function ensureTab1KpiBar() {
  const tab = document.getElementById("tab-os");
  if (!tab || document.getElementById("os-kpi-bar")) return;
  const bar = document.createElement("div");
  bar.id = "os-kpi-bar";
  bar.className = "os-kpi-grid";
  const anchor = tab.querySelector(".grid-2-uneven");
  if (anchor) tab.insertBefore(bar, anchor);
  else tab.prepend(bar);
}

function renderTab1KpiBar() {
  ensureTab1KpiBar();
  const bar = document.getElementById("os-kpi-bar");
  if (!bar) return;

  const hasAc = typeof computeAcademicStats === "function" && typeof GRAD_RULES_ACADEMIC_25 !== "undefined";
  const s = hasAc ? computeAcademicStats() : null;
  const totalTarget = hasAc ? GRAD_RULES_ACADEMIC_25.total : 130;
  const ab = typeof GRAD_RULES_ABEEK_25 !== "undefined" ? GRAD_RULES_ABEEK_25 : { ge: 14, msc: 27, major: 45, genArea: 24, design: 9, labCount: 1 };

  let abMet = 0;
  if (s) {
    if (s.abeekGeEarned >= ab.ge) abMet++;
    if (s.abeekMscEarned >= ab.msc) abMet++;
    if (s.abeekMajorEarned >= ab.major) abMet++;
    if (s.genAreaEarned >= ab.genArea) abMet++;
    if (s.designEarned >= ab.design) abMet++;
    if (s.labEarned >= ab.labCount) abMet++;
  }

  const profGpaNum = parseFloat(document.getElementById("gpa")?.value) || 3.5;
  const hasCalcGpa = !!(s && s.overallGradedCr > 0);
  const gpaNum = hasCalcGpa ? s.overallGpa : profGpaNum;
  const gpaVal = gpaNum.toFixed(2);
  const pctStr = calcSejongGpaPct(gpaNum);
  const gpaSub = hasCalcGpa
    ? `백분율 ${pctStr}점 · 전공 ${s.majorGpa > 0 ? s.majorGpa.toFixed(2) : "-"}`
    : `백분율 ${pctStr}점 (프로필 기준)`;

  const ddays = readJson(KEYS.dday, []);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upcoming = (Array.isArray(ddays) ? ddays : [])
    .map((d) => ({ ...d, diff: Math.round((new Date(d.date + "T00:00:00") - today) / 86400000) }))
    .filter((d) => Number.isFinite(d.diff))
    .sort((a, b) => a.diff - b.diff);
  const nextDday = upcoming.find((d) => d.diff >= 0);
  const ddayVal = nextDday ? (nextDday.diff === 0 ? "D-DAY" : `D-${nextDday.diff}`) : (upcoming.length ? "예정 없음" : "일정 없음");
  const ddaySub = nextDday ? `${nextDday.title} (${nextDday.date})` : "우측 D-Day 카드에서 추가";
  const ddayCls = nextDday && nextDday.diff <= 14 ? "k-red" : "k-orange";

  const trackerObj = readJson(KEYS.appTracker, {});
  const trackedList = trackerObj && typeof trackerObj === "object" ? Object.values(trackerObj).filter((e) => e && e.status) : [];
  const activePipeCnt = trackedList.filter((e) => ["서류제출", "면접", "합격"].includes(e.status)).length;
  const archiveCnt = (readJson(KEYS.archive, []) || []).length;
  const starCnt = (readJson(KEYS.starVault, []) || []).length;

  const acCls = !s ? "" : (s.totalEarned >= totalTarget ? "k-green" : "");
  const abCls = !s ? "k-purple" : (s.dangerAlerts.length ? "k-red" : (s.certPassedCount >= 2 && abMet >= 6 ? "k-green" : "k-purple"));

  bar.innerHTML = [
    `<button type="button" class="os-kpi-card ${acCls}" onclick="switchTab('academy', document.getElementById('btn-tab-academy'))"><span class="os-kpi-label"><span>🎓 졸업 이수학점</span><span>↗</span></span><strong class="os-kpi-val">${s ? s.totalEarned : 0} / ${totalTarget}</strong><span class="os-kpi-sub">${s ? `예정포함 ${s.totalWithPlan}학점 (잔여 ${Math.max(0, totalTarget - s.totalEarned)})` : "학사 DB 로딩중"}</span></button>`,
    `<button type="button" class="os-kpi-card" onclick="switchTab('academy', document.getElementById('btn-tab-academy'))"><span class="os-kpi-label"><span>📊 평점 (GPA)</span><span>↗</span></span><strong class="os-kpi-val">${escapeHTML(gpaVal)} / 4.50</strong><span class="os-kpi-sub">${escapeHTML(gpaSub)}</span></button>`,
    `<button type="button" class="os-kpi-card ${abCls}" onclick="switchTab('academy', document.getElementById('btn-tab-academy'))"><span class="os-kpi-label"><span>🛡️ 인증 · ABEEK</span><span>↗</span></span><strong class="os-kpi-val">인증 ${s ? s.certPassedCount : 0}/2 · ${abMet}/6</strong><span class="os-kpi-sub">${s && s.dangerAlerts.length ? `🚨 위반경고 ${s.dangerAlerts.length}건 확인` : `전필 ${s ? s.majorReqEarned : 0}/33 · 전선 ${s ? s.majorElecEarned : 0}/39`}</span></button>`,
    `<button type="button" class="os-kpi-card ${ddayCls}" onclick="openDdayCalendarModal()"><span class="os-kpi-label"><span>⏳ 임박 D-Day</span><span>📅</span></span><strong class="os-kpi-val">${escapeHTML(ddayVal)}</strong><span class="os-kpi-sub">${escapeHTML(ddaySub)}</span></button>`,
    `<button type="button" class="os-kpi-card k-green" onclick="switchTab('activity', document.getElementById('btn-tab-activity'))"><span class="os-kpi-label"><span>📌 지원 · 아카이브</span><span>↗</span></span><strong class="os-kpi-val">추적 ${trackedList.length} · 경험 ${archiveCnt}</strong><span class="os-kpi-sub">서류/면접 ${activePipeCnt}건 · STAR ${starCnt}건</span></button>`
  ].join("");
}
window.renderTab1KpiBar = renderTab1KpiBar;

function saveProfile() {
  writeJson(KEYS.profile, {
    major: document.getElementById("major").value,
    gpa: document.getElementById("gpa").value,
    codingPref: document.getElementById("codingPref").value,
    workStyle: document.getElementById("workStyle").value,
    english: document.getElementById("english").value,
    grade: document.getElementById("grade").value,
    exps: Array.from(document.querySelectorAll(".exp-check:checked")).map((el) => el.value)
  });
  setText("save-status", "✓ 저장 완료");
}

function loadProfile() {
  const p = readJson(KEYS.profile, null);
  if (!p) return;
  ["major", "gpa", "codingPref", "workStyle", "english", "grade"].forEach((id) => {
    if (p[id]) document.getElementById(id).value = p[id];
  });
  if (Array.isArray(p.exps)) {
    document.querySelectorAll(".exp-check").forEach((cb) => { cb.checked = p.exps.includes(cb.value); });
  }
}

function runDiagnosis() {
  saveProfile();
  renderTab1KpiBar();
  const gpa = parseFloat(document.getElementById("gpa").value) || 3.5;
  const codingPref = document.getElementById("codingPref").value;
  const workStyle = document.getElementById("workStyle").value;
  const english = document.getElementById("english").value;
  const grade = document.getElementById("grade").value;
  const exps = Array.from(document.querySelectorAll(".exp-check:checked")).map((el) => el.value);
  const archiveCount = readJson(KEYS.archive, []).length;

  const scored = JOBS.map((job) => {
    let score = 50;
    const reasons = [], gaps = [];
    const dom = job.domain || "hw_test";

    if (codingPref === "low") {
      if (job.codingLevel === "low") { score += 28; reasons.push("코딩 부담이 거의 없어 적성에 부합"); }
      else if (job.codingLevel === "mid") { score -= 12; gaps.push("파이썬·데이터/툴 활용 역량 필요"); }
      else { score -= 35; gaps.push(job.id.startsWith("ic-") ? "Verilog·회로설계 코딩 비중이 높아 비선호 시 부담" : "C/C++ 개발이 핵심이라 부적합"); }
    } else if (codingPref === "mid") {
      if (job.codingLevel === "mid") { score += 25; reasons.push("파이썬/데이터·스크립트 활용 강점 적합"); }
      else if (job.codingLevel === "low") { score += 16; reasons.push("데이터 역량을 현장·분석 강점으로 활용 가능"); }
      else { score -= 6; gaps.push("C/C++ 또는 HDL 심화 구현 역량 보강 필요"); }
    } else {
      if (job.codingLevel === "high") { score += 30; reasons.push("SW/설계 개발 역량 극대화 가능"); }
      else if (job.codingLevel === "mid") { score += 20; reasons.push("SW/데이터 융합 역량 적합"); }
    }

    if (workStyle === job.workStyle) {
      score += 20;
      reasons.push(workStyle === "field" ? "현장·실물·장비 중심 직무" : (workStyle === "people" ? "기술 소통·제안·대외 중심 직무" : "설계·개발·보안·분석 환경"));
    }
    if (gpa >= job.minGpa + 0.3) score += 6;
    else if (gpa < job.minGpa) { score -= 8; gaps.push(`안정적 서류 통과를 위해 학점 ${(job.minGpa + 0.1).toFixed(1)} 이상 목표`); }

    const needsHighEng = dom === "fae" || job.id === "semi-cs";
    if (english === "ih") { score += needsHighEng ? 10 : 5; reasons.push("우수한 영어 회화 스펙 보유"); }
    else if (english === "im" && dom === "public") score += 2;
    else gaps.push(needsHighEng ? "외국계/소통 직무 특성상 OPIc IH~AL 이상 필수" : (dom === "public" ? "공기업·공공 직무는 토익 850+ 및 자격증 가점 확보 필수" : "대기업 서류 방어용 OPIc IH 또는 토스 AL 권장"));

    if (dom === "semi_fab") {
      if (exps.includes("fab")) { score += 6; reasons.push("반도체 공정실습 보유"); }
      else gaps.push("방학 중 나노종합기술원/IDEC 등 반도체 공정실습 수료 권장");
    } else if (dom === "semi_eq") {
      if (exps.includes("fab")) { score += 3; reasons.push("반도체 공정실습 보유"); }
      if (exps.includes("hw")) { score += 4; reasons.push("계측기/HW 실습 보유"); }
      if (!exps.includes("fab") && !exps.includes("hw")) gaps.push("공정실습 또는 계측기/HW 트러블슈팅 경험 보강 권장");
    } else if (dom === "hw_test") {
      if (exps.includes("hw")) { score += 6; reasons.push("계측기/회로 실습 보유"); }
      else gaps.push("전공 실험 오실로스코프·계측기 검증 경험 정리 필요");
    } else if (dom === "mfg") {
      if (exps.includes("cert")) { score += 4; reasons.push("자격증 스펙 보유"); }
      if (exps.includes("hw")) { score += 3; reasons.push("회로/계측 실습 보유"); }
      if (!exps.includes("cert") && !exps.includes("hw")) gaps.push("품질경영기사·ADsP·전기기사 등 자격 또는 공정 데이터 경험 권장");
    } else if (dom === "fae") {
      if (exps.includes("hw")) { score += 5; reasons.push("회로/계측 실무 이해 보유"); }
      else gaps.push("계측기 활용·회로 디버깅 사례 아카이브 정리 권장");
    } else if (dom === "ict" || dom === "public") {
      if (exps.includes("cert")) { score += 5; reasons.push("자격증 스펙 보유"); }
      else gaps.push(dom === "public" ? "전기기사·무선설비기사·정보통신기사 등 핵심 기사 자격 확보 필수" : "정보통신기사·정보보안기사·AWS/CCNA 등 ICT 자격 권장");
    } else if (dom === "sw" && (exps.includes("hw") || exps.includes("lab"))) {
      score += 4; reasons.push("실습/연구 경험 보유");
    }

    const cr = getJobCourseReadiness(job);
    if (cr.total > 0 && cr.earned.length > 0) {
      score += Math.min(4, Math.round((cr.earned.length / cr.total) * 4));
      reasons.push(`추천 과목 ${cr.earned.length}/${cr.total} 이수`);
    }
    if (exps.includes("intern")) { score += 7; reasons.push("현장실습/인턴 실무 보유"); }
    else if (exps.includes("lab")) { score += 4; reasons.push("학부연구생 경험 보유"); }
    else if (dom !== "public") gaps.push(grade === "2" ? "3학년 전후 연구실인턴십 또는 IPP 현장실습 목표 설정" : "인턴·현장실습 또는 학부연구생 실무 검증 보강 필요");

    if (archiveCount >= 3) score += 3;
    return { ...job, score: Math.max(15, Math.min(99, score)), reasons, gaps, cr };
  }).sort((a, b) => b.score - a.score);

  const diagEl = document.getElementById("diagnosis-result");
  if (diagEl) {
    diagEl.innerHTML = `<div class="card"><h2>📊 실시간 맞춤 직무 진단 (TOP 5 / 전체 ${JOBS.length}직무)</h2>` +
      scored.slice(0, 5).map((job, idx) => {
        const cr = job.cr || { total: 0, earned: [], planned: [], missing: [] };
        const crLine = cr.total > 0
          ? `<br/><strong>✅ 과목 매칭도:</strong> 이수 ${cr.earned.length}/${cr.total}${cr.planned.length ? ` (예정 +${cr.planned.length})` : ""}${cr.missing.length ? ` · 미계획: ${escapeHTML(cr.missing.slice(0, 3).join(", "))}` : " · 모두 준비됨"}`
          : "";
        return `
        <div class="job-card">
          <div class="job-header">
            <div><div class="job-category">추천 ${idx + 1}순위 • ${escapeHTML(job.category)}</div><div class="job-title">${escapeHTML(job.title)}</div></div>
            <div class="match-score ${job.score >= 80 ? "high" : ""}">적합도 ${job.score}%</div>
          </div>
          <p class="job-summary-text" style="margin-top:8px;">${escapeHTML(job.summary)}</p>
          <div class="metrics">
            <div class="metric-item" title="${escapeHTML(job.codingLabel)}">코딩 비중<strong>${escapeHTML(cleanMetricText(job.codingLabel))}</strong></div>
            <div class="metric-item">AI 대체 위험<strong>${escapeHTML(job.aiRisk)}</strong></div>
            <div class="metric-item" title="${escapeHTML(job.bachelorFriendly)}">학사 채용<strong>${escapeHTML(cleanMetricText(job.bachelorFriendly))}</strong></div>
          </div>
          <div class="info-box"><strong>🏢 현실 도전 기업:</strong> ${escapeHTML(job.companies)}<br/><strong>📚 추천 핵심 과목:</strong> ${escapeHTML(job.subjects)}${crLine}${job.reasons.length ? `<br/><strong>💡 강점:</strong> ${escapeHTML(job.reasons.join(" · "))}` : ""}</div>
          ${job.gaps.length ? `<div class="info-box gap"><strong>⚡ 보완 과제(Gap):</strong><ul>${job.gaps.map((g) => `<li>${escapeHTML(g)}</li>`).join("")}</ul></div>` : ""}
        </div>`;
      }).join("") + `</div>`;
  }
  if (typeof renderActivities === "function" && typeof allActivities !== "undefined" && allActivities.length) renderActivities();
  notifyAiContextUpdated();
}

function initOfficialDdays() {
  const raw = localStorage.getItem(KEYS.dday);
  const cur = readJson(KEYS.dday, []);
  const list = Array.isArray(cur) ? cur : [];
  const hadLegacy = list.some((d) => LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`));
  if (raw !== null && list.length > 0 && !hadLegacy) return;

  const cleaned = list.filter((d) => !LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`));
  const existingKeys = new Set(cleaned.map((d) => `${d.title}|${d.date}`));
  const todayStr = new Date().toISOString().slice(0, 10);
  let seq = Date.now();
  OFFICIAL_UPCOMING_DDAYS.forEach((od) => {
    if (od.date >= todayStr && !existingKeys.has(`${od.title}|${od.date}`)) cleaned.push({ id: seq++, ...od });
  });
  cleaned.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, cleaned);
}

function syncOfficialDdays() {
  const cur = readJson(KEYS.dday, []);
  const list = (Array.isArray(cur) ? cur : []).filter((d) => !LEGACY_SAMPLE_DDAY_SIGNATURES.includes(`${d.title}|${d.date}`));
  const todayStr = new Date().toISOString().slice(0, 10);
  let added = 0, updated = 0, seq = Date.now();

  OFFICIAL_UPCOMING_DDAYS.forEach((od) => {
    const match = list.find((d) => d.title === od.title && d.date === od.date);
    if (match) {
      if (!match.url || !match.internalTab) {
        Object.assign(match, { url: od.url, internalTab: od.internalTab, internalSubTab: od.internalSubTab, source: od.source });
        updated++;
      }
    } else if (od.date >= todayStr) {
      list.push({ id: seq++, ...od });
      added++;
    }
  });
  list.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, list);
  renderDdays();
  notifyAiContextUpdated();
  alert(added || updated
    ? `실제 공식 학사·시험 일정 ${added}건 추가${updated ? ` · 링크 ${updated}건 보강` : ""} 완료!`
    : "이미 최신 공식 일정이 모두 등록되어 있습니다.");
}

function addDdayEntry(title, date, opts = {}) {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle || !date) return false;
  const list = readJson(KEYS.dday, []);
  if (list.some((d) => d.title === cleanTitle && d.date === date)) return "dup";
  const cleanUrl = opts.url ? safeUrl(opts.url) : "";
  list.push({
    id: Date.now(), title: cleanTitle, date, url: cleanUrl,
    internalTab: opts.internalTab || "", internalSubTab: opts.internalSubTab || "", source: opts.source || ""
  });
  list.sort((a, b) => a.date.localeCompare(b.date));
  writeJson(KEYS.dday, list);
  renderDdays();
  notifyAiContextUpdated();
  return true;
}

function addDday() {
  const title = (document.getElementById("dday-title")?.value || "").trim();
  const date = document.getElementById("dday-date")?.value;
  const rawTab = document.getElementById("dday-tab-link")?.value || "";
  const rawUrl = (document.getElementById("dday-url")?.value || "").trim();
  if (!title || !date) { alert("일정명과 날짜를 모두 입력해 주세요."); return; }
  const cleanUrl = rawUrl ? safeUrl(rawUrl) : "";
  if (rawUrl && !cleanUrl) { alert("원본 URL은 https:// 또는 http:// 로 시작해야 합니다."); return; }
  const [internalTab, internalSubTab] = rawTab.split(":");
  addDdayEntry(title, date, { url: cleanUrl, internalTab: internalTab || "", internalSubTab: internalSubTab || "" });
  document.getElementById("dday-title").value = "";
  if (document.getElementById("dday-url")) document.getElementById("dday-url").value = "";
}

function deleteDday(id) {
  writeJson(KEYS.dday, readJson(KEYS.dday, []).filter((x) => x.id !== id));
  renderDdays();
  if (document.getElementById("dday-calendar-modal")?.style.display === "flex") renderDdayCalendarModal();
  notifyAiContextUpdated();
}

function handleDdayClick(id) {
  const item = readJson(KEYS.dday, []).find((x) => Number(x.id) === Number(id));
  if (!item) return;
  if (item.internalTab && typeof navigateToAppSection === "function") {
    closeDdayCalendarModal();
    navigateToAppSection(item.internalTab, item.internalSubTab || "");
    return;
  }
  const href = safeUrl(item.url);
  if (href) window.open(href, "_blank", "noopener,noreferrer");
}

function renderDdays() {
  const box = document.getElementById("dday-list");
  if (!box) return;
  const list = readJson(KEYS.dday, []);
  if (!Array.isArray(list) || !list.length) {
    box.innerHTML = `<p class="subtext" style="margin:0;">등록된 일정이 없습니다. 상단 <strong>[🔄 공식]</strong>으로 실제 학사일정을 불러오거나 직접 추가하세요.</p>`;
    renderTab1KpiBar();
    return;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  box.innerHTML = list.map((item) => {
    const diff = Math.round((new Date(item.date + "T00:00:00") - today) / 86400000);
    const badge = diff === 0 ? "D-DAY" : (diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`);
    const cls = diff < 0 ? "past" : (diff <= 14 ? "urgent" : "");
    const href = safeUrl(item.url);
    const tabKey = item.internalSubTab ? `${item.internalTab}:${item.internalSubTab}` : item.internalTab;
    const tabLabel = TAB_LABEL_MAP[tabKey] || "";
    const clickable = !!(item.internalTab || href);
    return `
      <div class="dday-item ${clickable ? "is-clickable" : ""}">
        <button type="button" class="dday-main-btn" data-id="${Number(item.id)}" onclick="handleDdayClick(Number(this.dataset.id))" ${clickable ? "" : "disabled"} title="${tabLabel ? `${tabLabel} 탭으로 이동` : (href ? "공식 사이트 열기" : "")}">
          <div class="dday-title-line">${escapeHTML(item.title)}</div>
          <div class="dday-meta-row"><small>${escapeHTML(item.date)}</small>${tabLabel ? `<span class="dday-chip-tab">${escapeHTML(tabLabel)} ↗</span>` : ""}</div>
        </button>
        <div class="dday-actions">
          ${href ? `<a class="dday-ext-link" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer" title="${escapeHTML(item.source || "원본 사이트")} 열기">공식 ↗</a>` : ""}
          <span class="dday-badge ${cls}">${badge}</span>
          <button class="btn-del" data-id="${Number(item.id)}" onclick="deleteDday(Number(this.dataset.id))" title="삭제">✕</button>
        </div>
      </div>`;
  }).join("");
  renderTab1KpiBar();
}

// ==========================================================
// 📅 월간 통합 일정 캘린더 엔진 (내 D-Day + 학사 + 시험충돌 + 어학TTL + 공고마감)
// ==========================================================
function formatYmd(y, m, d) { return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; }

// 실제 마감일(YYYY-MM-DD)만 추출 — '게시/보도' 날짜 오탐 차단
function parseDeadlineDate(str) {
  if (!str) return "";
  const s = String(str).trim();
  if (/(?:게시|보도)\s*20\d{2}/.test(s) && !/(?:~|마감)/.test(s)) return "";
  const m1 = s.match(/(?:~|마감\s*)?(202[6-9])[-./](\d{1,2})[-./](\d{1,2})/);
  if (m1) return `${m1[1]}-${String(m1[2]).padStart(2, "0")}-${String(m1[3]).padStart(2, "0")}`;
  const m2 = s.match(/(?:~|마감\s*)(\d{1,2})[월.-/]\s*(\d{1,2})[일]?/);
  if (m2) {
    const mNum = parseInt(m2[1], 10), dNum = parseInt(m2[2], 10);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      const year = mNum >= 9 ? 2026 : 2027;
      return `${year}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
    }
  }
  return "";
}

function getAllCalendarEvents() {
  const events = [], ddayKeys = new Set(), seenTrackerKeys = new Set();

  (readJson(KEYS.dday, []) || []).forEach((d) => {
    if (!d?.date) return;
    ddayKeys.add(`${d.title}|${d.date}`);
    events.push({ start: d.date, end: d.date, title: d.title, type: "dday", typeLabel: "내 D-Day", source: d.source || "저장된 일정", url: safeUrl(d.url), internalTab: d.internalTab || "", internalSubTab: d.internalSubTab || "", inDday: true });
  });

  CALENDAR_OFFICIAL_EVENTS.forEach((ev) => {
    if (ddayKeys.has(`${ev.title}|${ev.start}`)) return;
    const conflictNote = findExamPeriodConflict(ev);
    events.push({ ...ev, typeLabel: ev.type === "sejong" ? "세종대 학사" : "자격·시험", conflictNote, url: safeUrl(ev.url), inDday: false });
  });

  // 아카이브 내 어학 성적 2년 유효기간(TTL) 자동 매핑
  (readJson(KEYS.archive, []) || []).forEach((arc) => {
    const ttl = _computeLanguageTtlInfo(arc);
    if (!ttl) return;
    const ttlTitle = `[어학만료·2년TTL] ${arc.title} (취득 ${ttl.acquiredYmd})`;
    if (ddayKeys.has(`${ttlTitle}|${ttl.expYmd}`)) return;
    events.push({ start: ttl.expYmd, end: ttl.expYmd, title: ttlTitle, type: "exam", typeLabel: "어학 만료", source: "아카이브 TTL", url: "", internalTab: "os", internalSubTab: "", inDday: false, conflictNote: ttl.remDays <= 180 ? "만료 임박 — 공채 전 재응시 검토" : "" });
  });

  const trackerObj = readJson(KEYS.appTracker, {});
  if (trackerObj && typeof trackerObj === "object") {
    Object.values(trackerObj).forEach((tr) => {
      if (!tr?.deadlineDate) return;
      const key = `${tr.title || tr.source}|${tr.deadlineDate}`;
      seenTrackerKeys.add(key);
      events.push({ start: tr.deadlineDate, end: tr.deadlineDate, title: `[지원마감·${tr.status || "관심"}] ${tr.title || tr.source || "공고"}`, type: "tracker", typeLabel: "추적 마감", source: tr.source || "지원 트래커", url: safeUrl(tr.url), internalTab: "activity", internalSubTab: "", inDday: ddayKeys.has(`[${tr.status || "마감"}] ${String(tr.title || "").slice(0, 32)}|${tr.deadlineDate}`) });
    });
  }

  const livePool = typeof allActivities !== "undefined" && Array.isArray(allActivities) ? allActivities : [];
  livePool.forEach((act) => {
    if (!act?.deadline) return;
    const ymd = parseDeadlineDate(act.deadline);
    if (!ymd) return;
    const key = `${act.title || act.source}|${ymd}`;
    if (seenTrackerKeys.has(key)) return;
    seenTrackerKeys.add(key);
    events.push({ start: ymd, end: ymd, title: `[공고마감·${act.source || "채용"}] ${act.title}`, type: "tracker", typeLabel: "공고 마감", source: act.source || "공고 허브", url: safeUrl(act.url), internalTab: "activity", internalSubTab: "", inDday: ddayKeys.has(`[마감] ${String(act.title || "").slice(0, 32)}|${ymd}`) });
  });

  return events.sort((a, b) => a.start.localeCompare(b.start));
}

function openDdayCalendarModal(yearArg, monthArg) {
  const modal = document.getElementById("dday-calendar-modal");
  if (!modal) return;
  const now = new Date();
  if (yearArg && monthArg) { calViewState.year = Number(yearArg); calViewState.month = Number(monthArg); }
  else { calViewState.year = now.getFullYear(); calViewState.month = now.getMonth() + 1; calViewState.selectedDate = ""; }
  modal.style.display = "flex";
  renderDdayCalendarModal();
}

function closeDdayCalendarModal() {
  const modal = document.getElementById("dday-calendar-modal");
  if (modal) modal.style.display = "none";
}

function shiftCalendarMonth(delta) {
  let y = calViewState.year, m = calViewState.month + delta;
  if (m < 1) { y -= 1; m = 12; } else if (m > 12) { y += 1; m = 1; }
  calViewState.year = y; calViewState.month = m; calViewState.selectedDate = "";
  renderDdayCalendarModal();
}

function jumpCalendarYm(ymStr) {
  const [y, m] = String(ymStr || "").split("-").map(Number);
  if (!y || !m) return;
  calViewState.year = y; calViewState.month = m; calViewState.selectedDate = "";
  renderDdayCalendarModal();
}

function resetCalendarToToday() {
  const now = new Date();
  calViewState.year = now.getFullYear(); calViewState.month = now.getMonth() + 1;
  calViewState.selectedDate = formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  renderDdayCalendarModal();
}

function selectCalendarDate(dateStr) {
  calViewState.selectedDate = calViewState.selectedDate === dateStr ? "" : dateStr;
  renderDdayCalendarModal();
}

function setCalendarFilter(filterType) {
  calViewState.filter = filterType || "all";
  renderDdayCalendarModal();
}

function addCalendarEventToDday(evIdx) {
  const ev = lastRenderedCalEvents[Number(evIdx)];
  if (!ev) return;
  const res = addDdayEntry(ev.title, ev.start, { url: ev.url || "", internalTab: ev.internalTab || "", internalSubTab: ev.internalSubTab || "", source: ev.source || "" });
  if (res === "dup") alert("이미 내 D-Day에 등록된 일정입니다.");
  renderDdayCalendarModal();
}

function jumpCalendarEventTab(evIdx) {
  const ev = lastRenderedCalEvents[Number(evIdx)];
  if (!ev) return;
  if (ev.internalTab && typeof navigateToAppSection === "function") { closeDdayCalendarModal(); navigateToAppSection(ev.internalTab, ev.internalSubTab || ""); }
  else if (ev.url) window.open(ev.url, "_blank", "noopener,noreferrer");
}

function renderDdayCalendarModal() {
  const grid = document.getElementById("cal-grid-body");
  const detailBox = document.getElementById("cal-detail-box");
  const ymSelect = document.getElementById("cal-ym-select");
  if (!grid || !detailBox) return;

  const { year, month, selectedDate, filter } = calViewState;
  const now = new Date(), todayYmd = formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const rawAllEvents = getAllCalendarEvents();

  if (ymSelect) {
    const maxEvYear = rawAllEvents.reduce((mx, e) => Math.max(mx, Number((e.end || e.start || "2027").slice(0, 4)) || 2027), 2027);
    const endYear = Math.min(2030, Math.max(2027, maxEvYear));
    const ymOpts = [];
    for (let y = 2026; y <= endYear; y++) {
      const mStart = y === 2026 ? 12 : 1;
      for (let m = mStart; m <= 12; m++) {
        const val = `${y}-${String(m).padStart(2, "0")}`;
        ymOpts.push(`<option value="${val}" ${y === year && m === month ? "selected" : ""}>${y}년 ${m}월</option>`);
      }
    }
    const curVal = `${year}-${String(month).padStart(2, "0")}`;
    if (!ymOpts.some((o) => o.includes(`"${curVal}"`))) ymOpts.unshift(`<option value="${curVal}" selected>${year}년 ${month}월</option>`);
    ymSelect.innerHTML = ymOpts.join("");
  }

  document.querySelectorAll("#cal-filter-bar .cal-filter-btn").forEach((b) => { b.classList.toggle("active", b.dataset.filter === filter); });

  const allEvents = rawAllEvents.filter((ev) => filter === "all" || ev.type === filter);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = new Date(year, month - 1, 1).getDay();
  const monthStart = formatYmd(year, month, 1), monthEnd = formatYmd(year, month, daysInMonth);
  const monthEvents = allEvents.filter((ev) => ev.end >= monthStart && ev.start <= monthEnd);

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(`<div class="cal-day-cell empty"></div>`);
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = formatYmd(year, month, d);
    const dayEvs = monthEvents.filter((ev) => ev.start <= ymd && ymd <= ev.end);
    const isToday = ymd === todayYmd, isSelected = ymd === selectedDate;
    const pills = dayEvs.slice(0, 2).map((ev) => `<span class="cal-ev-pill ev-${escapeHTML(ev.type)}" title="${escapeHTML(ev.conflictNote ? `${ev.title} (⚠️ ${ev.conflictNote})` : ev.title)}">${ev.conflictNote ? "⚠ " : ""}${escapeHTML(ev.title)}</span>`).join("");
    const more = dayEvs.length > 2 ? `<span class="cal-ev-more">+${dayEvs.length - 2}건</span>` : "";
    cells.push(`<button type="button" class="cal-day-cell ${isToday ? "today" : ""} ${isSelected ? "selected" : ""} ${dayEvs.length ? "has-ev" : ""}" data-date="${ymd}" onclick="selectCalendarDate(this.dataset.date)"><span class="cal-day-num">${d}</span><div class="cal-ev-stack">${pills}${more}</div></button>`);
  }
  grid.innerHTML = cells.join("");

  const activeList = selectedDate ? monthEvents.filter((ev) => ev.start <= selectedDate && selectedDate <= ev.end) : monthEvents;
  lastRenderedCalEvents = activeList;

  const listTitle = selectedDate
    ? `<span>📌 ${selectedDate} 일정 (${activeList.length}건)</span><button type="button" class="btn-sub" style="padding:2px 8px; font-size:0.72rem;" onclick="selectCalendarDate('')">월 전체</button>`
    : `<span>📆 ${year}년 ${month}월 전체 일정 (${activeList.length}건)</span>`;

  detailBox.innerHTML = `${_buildCalendarGoldenTimeHtml()}<div class="cal-detail-head">${listTitle}</div>` +
    (activeList.length ? `<div class="cal-detail-list">${activeList.map((ev, idx) => {
      const periodText = ev.start === ev.end ? ev.start : `${ev.start} ~ ${ev.end}`;
      const tabKey = ev.internalSubTab ? `${ev.internalTab}:${ev.internalSubTab}` : ev.internalTab;
      const tabLabel = TAB_LABEL_MAP[tabKey] || "";
      return `
        <div class="cal-detail-item ev-${escapeHTML(ev.type)}">
          <div class="cal-detail-info">
            <div class="tags" style="margin:0 0 3px;">
              <span class="cal-type-badge ev-${escapeHTML(ev.type)}">${escapeHTML(ev.typeLabel)}</span>
              <span class="tag neutral">${escapeHTML(periodText)}</span>
              ${ev.conflictNote ? `<span class="tag red">⚠️ ${escapeHTML(ev.conflictNote)}</span>` : ""}
            </div>
            <div style="font-weight:800; font-size:0.86rem; color:var(--text); word-break:keep-all;">${escapeHTML(ev.title)}</div>
          </div>
          <div class="cal-detail-actions">
            ${tabLabel ? `<button type="button" class="btn-sub" style="padding:4px 8px; font-size:0.73rem;" data-ev-idx="${idx}" onclick="jumpCalendarEventTab(this.dataset.evIdx)">${escapeHTML(tabLabel)} ↗</button>` : ""}
            ${ev.url ? `<a class="dday-ext-link" href="${escapeHTML(ev.url)}" target="_blank" rel="noopener noreferrer">공식 ↗</a>` : ""}
            ${ev.inDday ? `<span class="tag green">등록됨</span>` : `<button type="button" class="btn-sub btn-preset" style="padding:4px 8px; font-size:0.73rem;" data-ev-idx="${idx}" onclick="addCalendarEventToDday(this.dataset.evIdx)">+ D-Day</button>`}
          </div>
        </div>`;
    }).join("")}</div>` : `<p class="subtext" style="margin:6px 0 0;">해당 기간에 등록된 일정이 없습니다.</p>`);
}

function addArchiveItem() {
  const category = document.getElementById("arc-cat").value;
  const date = (document.getElementById("arc-date").value || "").trim() || "진행중";
  const title = (document.getElementById("arc-title").value || "").trim();
  const detail = (document.getElementById("arc-detail").value || "").trim();
  if (!title) { alert("활동/경험 제목을 입력해 주세요."); return; }
  const list = readJson(KEYS.archive, []);
  list.unshift({ id: Date.now(), category, date, title, detail });
  writeJson(KEYS.archive, list);
  document.getElementById("arc-title").value = "";
  document.getElementById("arc-detail").value = "";
  renderArchive();
  runDiagnosis();
}

function deleteArchiveItem(id) {
  writeJson(KEYS.archive, readJson(KEYS.archive, []).filter((x) => String(x.id) !== String(id)));
  renderArchive();
  runDiagnosis();
}

function openStarVaultForArchive(arcId) {
  const vault = readJson(KEYS.starVault, []);
  const linked = vault.find((v) => String(v.sourceArchiveId) === String(arcId));
  switchTab("ai", document.getElementById("btn-tab-ai"));
  if (linked && typeof window.openStarEditModal === "function") window.openStarEditModal(linked.id);
  else document.getElementById("star-vault-card")?.scrollIntoView({ behavior: "smooth" });
}

function renderArchive() {
  const list = readJson(KEYS.archive, []);
  const vault = readJson(KEYS.starVault, []);
  setText("archive-count", `${list.length}건 기록됨`);
  const box = document.getElementById("archive-list");
  if (!box) return;
  if (!list.length) {
    box.innerHTML = `<p class="subtext" style="margin:0;">아직 기록된 경험이 없습니다. 실험 수업에서 오실로스코프를 다룬 경험이나 교육 수료부터 하나씩 쌓아두세요.</p>`;
    renderTab1KpiBar();
    return;
  }
  box.innerHTML = list.map((item) => {
    const linkedCnt = vault.filter((v) => String(v.sourceArchiveId) === String(item.id)).length;
    const ttl = _computeLanguageTtlInfo(item);
    const ttlBadge = ttl
      ? (ttl.remDays < 0
        ? `<span class="tag red">⏰ 만료됨 (${escapeHTML(ttl.expYmd)})</span>`
        : (ttl.remDays <= 180
          ? `<span class="tag orange">⏰ 유효 ~${escapeHTML(ttl.expYmd)} (D-${ttl.remDays})</span>`
          : `<span class="tag green">✅ 유효 ~${escapeHTML(ttl.expYmd)}</span>`))
      : "";
    const toolsBadges = Array.isArray(item.tools) && item.tools.length
      ? item.tools.slice(0, 5).map((t) => `<span class="tag neutral">🔧 ${escapeHTML(t)}</span>`).join("")
      : "";
    return `
      <div class="archive-item">
        <div style="flex:1;">
          <div class="tags" style="margin:0 0 4px;">
            <span class="tag purple">${escapeHTML(item.category)}</span>
            <span class="tag">${escapeHTML(item.date)}</span>
            ${ttlBadge}
            ${toolsBadges}
            ${linkedCnt > 0 ? `<button type="button" class="archive-star-link" data-id="${escapeHTML(item.id)}" onclick="openStarVaultForArchive(this.dataset.id)">✍️ STAR 초안 ${linkedCnt}건 열기</button>` : ""}
          </div>
          <div style="font-weight:800; font-size:0.94rem;">${escapeHTML(item.title)}</div>
          ${item.detail ? `<div class="item-detail-sub">${escapeHTML(item.detail)}</div>` : ""}
        </div>
        <button class="btn-del" data-id="${escapeHTML(item.id)}" onclick="deleteArchiveItem(this.dataset.id)">✕</button>
      </div>`;
  }).join("");
  renderTab1KpiBar();
}