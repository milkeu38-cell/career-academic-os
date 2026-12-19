// ==========================================================
// 🧭 직무 탐색 DB(7) · 주요 기업 비교(8) · 학기별 기본 로드맵
// ==========================================================

const JOBS = [
  { id: "semi-process", fieldGroup: "1. 반도체 제조 & 장비 현장 (학사 대규모 채용)", category: "반도체 제조 현장", title: "반도체 공정기술 / 설비기술 엔지니어", companies: "삼성전자(DS), SK하이닉스, DB하이텍, 삼성디스플레이", summary: "반도체 팹(Fab) 현장에서 수율 개선, 불량 원인 분석, 양산 설비 최적화를 담당하는 핵심 현장 직무입니다.", codingLevel: "low", codingLabel: "매우 낮음 (엑셀·통계툴)", workStyle: "field", aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 주력)", minGpa: 3.4, subjects: "전기회로, 물리전자공학, 고급물리전자(반도체공학), 디스플레이공학, 전자소자공정실험", specs: "학점 3.5+, OPIc IH/토스 AL, 외부 반도체 공정실습, 데이터 해석 경험", tags: ["nocode", "field", "aisafe"] },
  { id: "semi-cs", fieldGroup: "1. 반도체 제조 & 장비 현장 (학사 대규모 채용)", category: "외국계 반도체 장비", title: "반도체 장비 CS 엔지니어 (Field Service Engineer)", companies: "ASML, 어플라이드머티어리얼즈(AMAT), 램리서치, TEL, 세메스", summary: "수백억~수천억 원대 첨단 반도체 장비를 고객사 팹에 설치하고 고장을 진단·수리하는 실무 중심 직무입니다.", codingLevel: "low", codingLabel: "거의 없음", workStyle: "field", aiRisk: "대체 불가", bachelorFriendly: "최상 (학사 우대)", minGpa: 3.2, subjects: "전기회로실험, 기초광학및실험, 광전자공학, 전자회로1·2, 자동제어", specs: "학점 3.3+, 영어 회화(OPIc IH~AL 핵심), 광학/계측/HW 트러블슈팅 경험", tags: ["nocode", "field", "aisafe"] },
  { id: "mfg-qa", fieldGroup: "2. 배터리 · 전장 · 하드웨어 제조/검증", category: "생산·품질 현장", title: "생산기술 / 품질관리(QA·QC) / 스마트팩토리 운영", companies: "LG에너지솔루션, LG이노텍, 삼성전기, 현대자동차, 한화솔루션", summary: "배터리·광학모듈·전장부품 생산 라인 최적화와 품질 불량 개선을 담당합니다.", codingLevel: "low", codingLabel: "낮음 (공정 통계)", workStyle: "field", aiRisk: "매우 낮음", bachelorFriendly: "상 (학사 활발)", minGpa: 3.3, subjects: "확률및통계, 신호및시스템, 랜덤프로세스, 자동제어, 디지털제어, 전기회로실험", specs: "학점 3.4+, OPIc IM3~IH, 품질경영기사/ADsP, 현장실습·인턴", tags: ["nocode", "field", "aisafe"] },
  { id: "hw-test", fieldGroup: "2. 배터리 · 전장 · 하드웨어 제조/검증", category: "하드웨어 실물 검증", title: "하드웨어 평가 · 신뢰성(Reliability) / EMC 테스트", companies: "현대모비스, LG전자(VS전장), 안리쓰, 키사이트, 한화에어로스페이스, LIG넥스원", summary: "전자 보드·전장 부품의 극한 환경·전자파(EMC) 내구성을 계측기로 직접 검증하고 고장 분석(FA)을 수행합니다.", codingLevel: "low", codingLabel: "낮음 (자동화 기초)", workStyle: "field", aiRisk: "매우 낮음", bachelorFriendly: "상", minGpa: 3.4, subjects: "전기회로실험, 전자회로1·2, 전자기1·2, 초고주파공학, 안테나공학", specs: "오실로스코프/스펙트럼분석기 계측 활용, HW 캡스톤, 학점 3.4+", tags: ["nocode", "field", "aisafe"] },
  { id: "fae", fieldGroup: "3. 기술 + 비즈니스 소통 (AI 대체 불가)", category: "외국계/국내 기술영업", title: "기술영업 / FAE (Field Application Engineer)", companies: "안리쓰, 키사이트, 엔비디아, 퀄컴, 텍사스인스트루먼트(TI), 인피니언", summary: "고객사 엔지니어에게 계측기·반도체 솔루션을 제안하고 현장 기술 이슈를 해결하는 직무입니다.", codingLevel: "low", codingLabel: "낮음 (원리 이해)", workStyle: "people", aiRisk: "대체 불가", bachelorFriendly: "상 (영어+소통)", minGpa: 3.2, subjects: "전기회로, 전자회로1, 고급물리전자, 초고주파공학, 차세대이동통신, 경영학/경제학", specs: "비즈니스 영어(OPIc IH~AL), 계측기/하드웨어 이해, 발표·설득 경험", tags: ["nocode", "aisafe"] },
  { id: "embedded", fieldGroup: "4. HW + SW · AI 융합 (개발 중심)", category: "임베디드/전장 SW", title: "임베디드 / 펌웨어 / 로봇 제어 SW 개발", companies: "현대모비스, 현대오토에버, LG전자, 삼성전자(DX), 두산로보틱스", summary: "자동차·로봇 MCU 제어 SW를 개발합니다. 학사 수요가 탄탄하지만 C/C++ 역량이 필수입니다.", codingLevel: "high", codingLabel: "높음 (C/C++, 리눅스)", workStyle: "desk", aiRisk: "낮음", bachelorFriendly: "최상", minGpa: 3.5, subjects: "데이터구조론, 객체지향프로그래밍, 컴퓨터구조론, 임베디드시스템, 마이크로컴퓨터실험", specs: "임베디드 경진대회, STM32/리눅스 프로젝트, GitHub", tags: ["sw", "aisafe"] },
  { id: "vision-ai", fieldGroup: "4. HW + SW · AI 융합 (개발 중심)", category: "제조 AI/비전", title: "산업용 머신비전 AI / MLOps 엔지니어", companies: "LG이노텍, 포스코DX, 삼성SDS, 수아랩(코그넥스), 리벨리온", summary: "제조 라인 카메라 영상에서 결함을 검출하는 AI 모델을 적용·운영합니다.", codingLevel: "mid", codingLabel: "중상 (파이썬/PyTorch)", workStyle: "desk", aiRisk: "중간", bachelorFriendly: "중상", minGpa: 3.5, subjects: "인공지능, 영상처리, 데이터분석과도표작성, 디지털신호처리", specs: "파이썬/OpenCV 프로젝트, 데이콘(DACON) 입상, 연구실 인턴십", tags: ["sw"] }
];

const COMPANY_COMPARE = [
  { id: "cmp-asml", company: "ASML Korea", role: "CS 엔지니어 (노광장비)", badge: "외국계 1티어", salary: "최상위 (초봉+수당·인센 매우 높음)", location: "화성·평택·이천·청주 (고객사 Fab)", workEnv: "방진복 · 교대근무(Shift) 있음 · 수평적 외국계", coding: "거의 0% (전용 GUI 진단툴)", english: "매우 높음 (영문 매뉴얼·영어면접)", bachelorCut: "학점 3.3+ · OPIc IH~AL · 광학/HW 트러블슈팅", aiSafety: "대체 불가 (0%)", pros: "학사 우대, 압도적 연봉/복지, 글로벌 커리어, 코딩 부담 제로", cons: "교대근무·방진복 체력 부담, 높은 영어 소통 허들" },
  { id: "cmp-samsung-pe", company: "삼성전자 DS", role: "공정기술 (Process Eng.)", badge: "국내 반도체 1티어", salary: "최상위 (기본급 + PS/PI)", location: "기흥 · 화성 · 평택 (수도권 남부)", workEnv: "사무실+팹 병행 (비교대, 필요시 방진복)", coding: "매우 낮음 (엑셀·Spotfire·JMP)", english: "보통 (OPIc IH / 토스 AL)", bachelorCut: "학점 3.5+ · OPIc IH · 반도체공정실험/외부실습 · GSAT", aiSafety: "매우 안전", pros: "학사 대규모 채용, 주간 근무(비교대), 수도권 통근 가능", cons: "GSAT 경쟁 치열, 업황에 따른 성과급 변동" },
  { id: "cmp-samsung-eq", company: "삼성전자 DS", role: "설비기술 (Equipment Eng.)", badge: "학사 대규모 채용", salary: "최상위 (공정기술과 동일 처우)", location: "기흥 · 화성 · 평택", workEnv: "팹 현장 비중 높음 · 방진복 · 긴급 대응", coding: "거의 0% (설비 하드웨어 중심)", english: "낮음~보통 (OPIc IM3~IH)", bachelorCut: "학점 3.3+ · 전기/전자회로 · 계측/설비 실습 · GSAT", aiSafety: "대체 불가", pros: "공정기술 대비 서류 진입장벽 현실적, 학사 채용 TO 매우 큼", cons: "팹 현장 체류 시간 길고 긴급 트러블 대응 스트레스" },
  { id: "cmp-hynix", company: "SK하이닉스", role: "양산기술 / 공정기술", badge: "HBM 글로벌 1위", salary: "최상위 (기본급 + 강력한 PS)", location: "경기 이천 · 충북 청주", workEnv: "사무실+팹 병행 · 기숙사/셔틀 최상", coding: "매우 낮음 (수율·통계 데이터 툴)", english: "보통 (OPIc IM3~IH)", bachelorCut: "학점 3.5+ · SKCT · 반도체공정실험 / 청년 Hy-Five", aiSafety: "매우 안전", pros: "HBM 호황 수혜, 기숙사·복지 최상급, 학사 친화 채용", cons: "서울에서 거리 있음(이천/청주 기숙사·자취)" },
  { id: "cmp-amat", company: "AMAT / 램리서치", role: "FSE (반도체 장비 현장)", badge: "글로벌 빅4 장비사", salary: "최상위 (외국계 고연봉 + 주식)", location: "화성 · 평택 · 이천 · 청주", workEnv: "고객사 Fab 상주 · 방진복 · 교대 가능", coding: "거의 0% (증착/식각 장비 HW)", english: "높음 (영문 리포트·면접)", bachelorCut: "학점 3.2+ · 영어 회화 · HW/계측 문제해결 스토리", aiSafety: "대체 불가", pros: "최상위 외국계 커리어, 이직 시장 몸값 매우 높음", cons: "현장 체력 관리 및 영어 실력 필수" },
  { id: "cmp-lges", company: "LG에너지솔루션", role: "생산기술 / 품질(QA)", badge: "배터리 글로벌 리더", salary: "상위권 (대기업 + 성과급)", location: "충북 오창 (일부 대전/마곡)", workEnv: "드라이룸/생산라인 + 사무 (방진복 X)", coding: "낮음 (공정 통계·자동화 이해)", english: "보통 (해외 공장 많아 우대)", bachelorCut: "학점 3.4+ · OPIc IM3~IH · 품질/ADsP/현장실습", aiSafety: "매우 안전", pros: "반도체 외 제조 현장 확장, 해외 출장·주재원 기회 풍부", cons: "주력 공장 충북 오창(지방 근무), 업황 사이클" },
  { id: "cmp-mobis", company: "현대모비스", role: "전장 HW 신뢰성/EMC 평가", badge: "수도권 연구소 강점", salary: "상위권 (현대차그룹 안정 처우)", location: "경기 용인(마북) · 의왕 (수도권)", workEnv: "연구소 시험실 (방진복·교대 없음, 워라밸 최상)", coding: "낮음 (계측기·오실로스코프·EMC 검증)", english: "보통 (OPIc IM3~IH)", bachelorCut: "학점 3.4+ · 전자회로/전기회로실험/전자파 계측 · HW 캡스톤", aiSafety: "매우 안전", pros: "방진복·교대 없는 쾌적한 수도권 연구소 + 실물 전자 직무", cons: "반도체 공정/설비 대비 채용 인원(TO)이 상대적으로 적음" },
  { id: "cmp-fae", company: "안리쓰 / 키사이트 / TI", role: "계측기·반도체 FAE / 기술영업", badge: "서울 근무 · 소통형", salary: "상위~최상위 (기본급 + 인센티브)", location: "서울 (강남/판교/가산 수도권 핵심)", workEnv: "오피스 + 고객사 미팅 (방진복·교대 없음)", coding: "낮음 (계측기·솔루션 기술 이해)", english: "매우 높음 (비즈니스 영어 필수)", bachelorCut: "학점 3.2+ · 영어 AL급 · 초고주파/계측 이해 · 소통력", aiSafety: "대체 불가 (0%)", pros: "서울/판교 근무, 최강 워라밸, 실제 학과 취업게시판 채용 연계", cons: "수시 채용 위주, 높은 영어 및 기술 소통 허들" }
];

const ROADMAP_ITEMS = [
  {
    phase: "📘 2학년 (미이수 대학영어·기초전자물리 + 선후수 확보)",
    items: [
      { id: "r1", text: "1학년 미이수 '대학영어(2학점)' + 2-1 기초전자물리(MSC 27 완성) + 전기회로(전필) 최우선 이수" },
      { id: "r2", text: "2-2 물리전자공학(선수:미적분학1) · 신호및시스템(전필) · 기초설계(설계① 3학점) · 전기회로실험(실험필수 충족)" },
      { id: "r3", text: "균형교양 3영역(역사와사상·경제와사회·문화와예술 각 3학점) → ABEEK 지정 6과목에서 골라 1타 2피 동시 충족" },
      { id: "r4", text: "방학 중 나노종합기술원/IDEC 반도체 공정실습 신청 + 졸업인증 2/3(고전독서 10권 / 영어인증) 병행" }
    ]
  },
  {
    phase: "📙 3학년 (HW 전필 11과목 완성 + 연구실 인턴십 + 요소설계)",
    items: [
      { id: "r5", text: "영어 회화(OPIc IH 또는 토스 AL) 조기 취득 → 취업 서류 & 영어졸업인증 동시 해결" },
      { id: "r6", text: "전자회로1·2, 고급물리전자(반도체공학), 전자기1·2, 기초광학및실험, 광전자·디스플레이공학 집중 이수" },
      { id: "r7", text: "AI융합전자연구실인턴십1·2(현경숙/문희종/김종열/김동호/하진용 등) + 요소설계 2과목(전자소자설계+전자회로설계) 계획 확정" },
      { id: "r8", text: "ADsP 또는 품질경영기사 중 1개 취득 + 교내 창의설계경진대회·외국계 장비사 설명회 참석" }
    ]
  },
  {
    phase: "📕 4학년 (반도체공정실험 + 캡스톤 + 실전 지원)",
    items: [
      { id: "r9", text: "4-1 전자소자공정실험(반도체공정실험, 개설 여부 사전 확인) 이수 및 측정 데이터 아카이브 정리" },
      { id: "r10", text: "요소설계 2과목+ 충족 후 캡스톤디자인A/B(설계③) HW 검증·RCA 담당 + 장기현장실습(IPP) 지원" },
      { id: "r11", text: "단일전공(전필33·전선39·총130) & ABEEK(전문14·MSC27·전공45·설계9·실험1+) 최종 점검 + STAR 자소서·모의면접" }
    ]
  }
];