// ==========================================================
// 🧭 전자정보통신 전체 직무 탐색 DB(36) · 주요 기업 비교(8) · 학기별 기본 로드맵
// ==========================================================

const JOBS = [
  // 1. 반도체 전공정 · 설비 · 평가 · 인프라
  {
    id: "semi-rnd", domain: "semi_fab",
    fieldGroup: "1. 반도체 전공정 · 설비 · 평가 · 인프라",
    category: "공정개발·소자 R&D", title: "반도체 공정개발 / 소자개발 (TD · PI)",
    companies: "삼성전자(DS 반도체연구소), SK하이닉스(미래기술연구원), DB하이텍",
    summary: "차세대 미세공정(GAA·DRAM·NAND) 단위 공정 레시피와 소자 구조·전기적 특성을 선행 개발하고 양산 이관을 담당합니다.",
    codingLevel: "low", codingLabel: "낮음 (TCAD·통계·Spotfire)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "중상 (석사 우대·학사 채용)", minGpa: 3.6,
    subjects: "물리전자공학, 고급물리전자, 전자소자설계, 전자소자공정실험, 전자기1",
    specs: "높은 전공 학점(3.6+), 나노종합기술원·IDEC 공정실습, 학부연구생·인턴십",
    tags: ["nocode", "field", "aisafe", "semi"]
  },
  {
    id: "semi-process", domain: "semi_fab",
    fieldGroup: "1. 반도체 전공정 · 설비 · 평가 · 인프라",
    category: "반도체 공정양산", title: "반도체 공정기술 / 양산기술 엔지니어",
    companies: "삼성전자(DS), SK하이닉스, DB하이텍, 키파운드리",
    summary: "반도체 팹(Fab)에서 Photo·Etch·Thin Film·CMP 단위 공정을 최적화하고 수율 개선 및 산포 관리를 수행합니다.",
    codingLevel: "low", codingLabel: "매우 낮음 (엑셀·Spotfire·JMP)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 대규모)", minGpa: 3.4,
    subjects: "물리전자공학, 고급물리전자, 전자소자공정실험, 디스플레이공학, 확률및통계",
    specs: "학점 3.5+, OPIc IH/토스 AL, 나노종합기술원·IDEC 공정실습, 데이터 해석 경험",
    tags: ["nocode", "field", "aisafe", "semi", "bachelor"]
  },
  {
    id: "semi-equip", domain: "semi_fab",
    fieldGroup: "1. 반도체 전공정 · 설비 · 평가 · 인프라",
    category: "반도체 설비·자동화", title: "반도체 설비기술 / AMHS 자동화 엔지니어",
    companies: "삼성전자(DS), SK하이닉스, DB하이텍, 세메스(AMHS)",
    summary: "양산 라인 내 노광·식각·증착·반송(AMHS) 설비 유지보수, 가동률/MTBF 개선 및 하드웨어 트러블슈팅을 담당합니다.",
    codingLevel: "low", codingLabel: "거의 없음 (설비 HW·PLC 기초)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (학사 대규모)", minGpa: 3.2,
    subjects: "전기회로, 전기회로실험, 전자회로1, 자동제어, 디지털제어",
    specs: "학점 3.3+, OPIc IM3~IH, 계측·회로 디버깅 및 설비 하드웨어 이해",
    tags: ["nocode", "field", "aisafe", "semi", "bachelor"]
  },
  {
    id: "semi-eval", domain: "semi_fab",
    fieldGroup: "1. 반도체 전공정 · 설비 · 평가 · 인프라",
    category: "소자 평가·수율(YE·QA)", title: "반도체 소자 평가·분석(FA·YE) / Product Eng. / QA",
    companies: "삼성전자(DS), SK하이닉스, DB하이텍, LX세미콘(QA)",
    summary: "웨이퍼·소자의 전기적 특성(I-V/C-V) 측정, 불량 원인 분석(FA), 수율(YE) 개선 및 고객 품질보증을 수행합니다.",
    codingLevel: "low", codingLabel: "낮음 (파이썬·통계 기초)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 주력)", minGpa: 3.4,
    subjects: "물리전자공학, 고급물리전자, 전자소자설계, 전기회로실험, 확률및통계",
    specs: "학점 3.4+, 반도체 측정·평가 실습, 품질경영기사/ADsP, 불량분석(FA) 경험",
    tags: ["nocode", "field", "aisafe", "semi", "bachelor"]
  },
  {
    id: "semi-infra", domain: "semi_fab",
    fieldGroup: "1. 반도체 전공정 · 설비 · 평가 · 인프라",
    category: "팹 전력·유틸리티", title: "반도체 팹(Fab) 전력 · 제어 · Facility 인프라 엔지니어",
    companies: "삼성전자(글로벌제조&인프라총괄), SK하이닉스(건설/Utility), 삼성엔지니어링",
    summary: "초대형 반도체 클린룸의 무정전 전원(UPS)·계통 보호·자동제어·초순수/가스 플랜트 설비를 안정적으로 운전합니다.",
    codingLevel: "low", codingLabel: "거의 없음 (제어·SCADA)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (전기기사 우대)", minGpa: 3.2,
    subjects: "전기회로, 전력전자공학, 자동제어, 전자기1, 전기회로실험",
    specs: "전기기사(최고 우대), 학점 3.3+, OPIc IM2~IH, 전력·제어 기초 역량",
    tags: ["nocode", "field", "aisafe", "semi", "hw", "bachelor"]
  },

  // 2. 반도체 후공정 (패키징 · 테스트 · OSAT)
  {
    id: "semi-pkg", domain: "semi_fab",
    fieldGroup: "2. 반도체 후공정 (패키징 · 테스트 · OSAT)",
    category: "반도체 후공정(패키징)", title: "반도체 후공정 — 어드밴스드 패키징 (HBM · TSV · 본딩)",
    companies: "삼성전자(DS TSP총괄), SK하이닉스(P&T), 앰코테크놀로지, 하나마이크론, SFA반도체",
    summary: "HBM·칩렛(Chiplet)·TSV·와이어본딩·몰딩 등 후공정 패키징 공정/재료/장비를 개발하고 양산 수율을 관리합니다.",
    codingLevel: "low", codingLabel: "낮음 (공정 통계·계측)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (학사 대규모)", minGpa: 3.3,
    subjects: "고급물리전자, 전기회로실험, 전자회로1, 전자기1, 전자소자공정실험",
    specs: "학점 3.3+, OPIc IM3~IH, 후공정/열해석/신호무결성(SI) 이해, 공정실습",
    tags: ["nocode", "field", "aisafe", "semi", "bachelor"]
  },
  {
    id: "semi-test", domain: "semi_fab",
    fieldGroup: "2. 반도체 후공정 (패키징 · 테스트 · OSAT)",
    category: "반도체 후공정(테스트)", title: "반도체 후공정 — 테스트 엔지니어 (EDS · Final Test · ATE)",
    companies: "삼성전자(DS TSP), SK하이닉스(P&T), 두산테스나, 네패스, LB세미콘, 앰코",
    summary: "웨이퍼(EDS) 및 패키지(Final) 단계의 고속 ATE 테스터, 프로브카드·테스트보드(PCB)를 구축하고 전기적 양불 판정을 수행합니다.",
    codingLevel: "mid", codingLabel: "중간 (테스트 패턴·C/파이썬 기초)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 주력)", minGpa: 3.2,
    subjects: "전기회로실험, 전자회로1·2, 디지털논리회로, 초고주파공학, 확률및통계",
    specs: "오실로스코프·계측 디버깅, 디지털/아날로그 회로 이해, 학점 3.2+",
    tags: ["field", "aisafe", "semi", "bachelor"]
  },

  // 3. 반도체 회로설계 · 팹리스 · SoC
  {
    id: "ic-digital", domain: "sw",
    fieldGroup: "3. 반도체 회로설계 · 팹리스 · SoC",
    category: "디지털 회로설계", title: "반도체 회로설계 — 디지털 RTL · SoC · AI반도체(NPU)",
    companies: "삼성전자(S.LSI/메모리), SK하이닉스, 텔레칩스, 리벨리온, 퓨리오사AI, 딥엑스",
    summary: "Verilog/SystemVerilog로 CPU·NPU·고속 인터페이스 IP의 RTL 로직을 설계하고 FPGA·시뮬레이션으로 동작을 구현합니다.",
    codingLevel: "high", codingLabel: "높음 (Verilog/SystemVerilog/C)", workStyle: "desk",
    aiRisk: "낮음", bachelorFriendly: "중 (석사 우대·RTL 포트폴리오 필수)", minGpa: 3.6,
    subjects: "디지털논리회로, 컴퓨터구조론, 반도체설계, 집적회로, 마이크로컴퓨터실험",
    specs: "IDEC Verilog/Synopsys CAD 실습, FPGA 구현 프로젝트, 높은 전공 학점",
    tags: ["aisafe", "semi", "sw"]
  },
  {
    id: "ic-analog", domain: "sw",
    fieldGroup: "3. 반도체 회로설계 · 팹리스 · SoC",
    category: "아날로그 회로설계", title: "반도체 회로설계 — 아날로그 · Mixed-Signal · PMIC",
    companies: "삼성전자(DS), LX세미콘, 실리콘마이터스, 어보브반도체, 현대모비스(Mixed-IC)",
    summary: "OP-Amp, ADC/DAC, PLL, SerDes, 전력관리칩(PMIC) 등 트랜지스터 레벨 아날로그·혼성신호 회로를 SPICE로 설계합니다.",
    codingLevel: "mid", codingLabel: "중간 (SPICE·Cadence Virtuoso)", workStyle: "desk",
    aiRisk: "대체 불가", bachelorFriendly: "중 (석사 우대·회로 이해 필수)", minGpa: 3.6,
    subjects: "전기회로, 전자회로1·2, 전자회로설계, 집적회로, 고급물리전자",
    specs: "Cadence/SPICE 시뮬레이션 실습, 아날로그 회로·반도체소자 연구실 인턴",
    tags: ["aisafe", "semi", "sw"]
  },
  {
    id: "ic-dv", domain: "sw",
    fieldGroup: "3. 반도체 회로설계 · 팹리스 · SoC",
    category: "설계검증(DV)·DFT", title: "반도체 설계검증(DV) · DFT · FPGA 에뮬레이션",
    companies: "삼성전자(DS), SK하이닉스, Arm 코리아, 보스반도체, 국내외 팹리스 전반",
    summary: "설계된 칩이 스펙대로 동작하는지 SystemVerilog/UVM으로 사전 검증하고, 양산 테스트용 DFT(Scan/BIST) 회로를 삽입합니다.",
    codingLevel: "high", codingLabel: "높음 (SystemVerilog/UVM/Python)", workStyle: "desk",
    aiRisk: "낮음", bachelorFriendly: "중상 (학사 채용 활발)", minGpa: 3.5,
    subjects: "디지털논리회로, 컴퓨터구조론, 객체지향프로그래밍, 반도체설계, 데이터구조론",
    specs: "Verilog/Python 검증 테스트벤치 경험, IDEC 교육 수료, 학점 3.5+",
    tags: ["aisafe", "semi", "sw"]
  },
  {
    id: "ic-pd", domain: "sw",
    fieldGroup: "3. 반도체 회로설계 · 팹리스 · SoC",
    category: "피지컬 디자인·레이아웃", title: "반도체 피지컬 디자인(P&R) · 커스텀 레이아웃(Layout)",
    companies: "삼성전자(파운드리), SK하이닉스, 에이디테크놀로지, 가온칩스, 세미파이브",
    summary: "RTL 넷리스트를 실제 칩 도면(GDSII)으로 배치·배선(P&R)하고 타이밍(STA)·전력·DRC/LVS 물리 검증을 수행합니다.",
    codingLevel: "mid", codingLabel: "중간 (Tcl/Python 스크립트·EDA)", workStyle: "desk",
    aiRisk: "낮음", bachelorFriendly: "상 (디자인하우스 학사 채용 활발)", minGpa: 3.4,
    subjects: "디지털논리회로, 집적회로, 반도체설계, 전자회로1·2, 고급물리전자",
    specs: "IDEC Synopsys/Cadence 백엔드(P&R·STA) 또는 Virtuoso 레이아웃 실습",
    tags: ["aisafe", "semi", "sw", "bachelor"]
  },

  // 4. 반도체 · 디스플레이 장비 & 소부장
  {
    id: "semi-cs", domain: "semi_eq",
    fieldGroup: "4. 반도체 · 디스플레이 장비 & 소부장",
    category: "외국계 반도체 장비", title: "외국계 반도체 장비 CS / FSE · UIR 엔지니어",
    companies: "ASML, 어플라이드머티어리얼즈(AMAT), 램리서치, TEL, KLA",
    summary: "수백억~수천억 원대 첨단 노광·식각·증착·계측 장비를 고객사 팹에 설치(UIR)·셋업하고 HW 트러블슈팅(RCA)을 수행합니다.",
    codingLevel: "low", codingLabel: "거의 없음 (전용 진단 GUI)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (학사 주력)", minGpa: 3.2,
    subjects: "전기회로실험, 기초광학및실험, 광전자공학, 전자회로1·2, 자동제어",
    specs: "학점 3.3+, 영어 회화(OPIc IH~AL 핵심), 광학·진공·HW 트러블슈팅 경험",
    tags: ["nocode", "field", "aisafe", "semi", "bachelor"]
  },
  {
    id: "equip-dom", domain: "semi_eq",
    fieldGroup: "4. 반도체 · 디스플레이 장비 & 소부장",
    category: "국내 장비 전장·제어", title: "반도체·디스플레이 장비 전장설계 · 제어 · 공정개발",
    companies: "세메스, 원익IPS, 주성엔지니어링, 한미반도체, 디엠에스, 유진테크",
    summary: "국산 전공정/후공정/물류 장비의 전장 배선·전력제어·모션 구동부를 설계하고 고객사 맞춤형 공정 조건을 테스트합니다.",
    codingLevel: "low", codingLabel: "낮음 (PLC·모션제어 기초)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 주력)", minGpa: 3.2,
    subjects: "전기회로실험, 전자회로1·2, 자동제어, 전력전자공학, 마이크로컴퓨터실험",
    specs: "전장 CAD/회로도 독해, 오실로스코프·계측 디버깅, 학점 3.2+, OPIc IM2+",
    tags: ["nocode", "field", "aisafe", "semi", "hw", "bachelor"]
  },

  // 5. 디스플레이 · 광학 · 광전자
  {
    id: "disp-proc", domain: "semi_fab",
    fieldGroup: "5. 디스플레이 · 광학 · 광전자 (OLED/Micro-LED)",
    category: "패널 공정·광학평가", title: "디스플레이 패널 공정 · 설비 · 화질/광학 평가",
    companies: "삼성디스플레이, LG디스플레이, 선익시스템, 야스",
    summary: "OLED·Micro-LED 증착·봉지(Encap)·TFT 공정을 최적화하고, 패널 광학·수명·화질 특성을 정밀 계측 평가합니다.",
    codingLevel: "low", codingLabel: "낮음 (통계·광학 계측)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "상 (학사 활발)", minGpa: 3.4,
    subjects: "디스플레이공학, 기초광학및실험, 광전자공학, 고급물리전자, 전자소자공정실험",
    specs: "학점 3.4+, OPIc IH/토스 AL, 광학·박막·반도체 공정실습, 학부연구생",
    tags: ["nocode", "field", "aisafe", "semi", "bachelor"]
  },
  {
    id: "disp-drv", domain: "hw_test",
    fieldGroup: "5. 디스플레이 · 광학 · 광전자 (OLED/Micro-LED)",
    category: "구동회로·모듈 HW", title: "디스플레이 구동회로(DDI·T-Con) · 모듈 HW 개발",
    companies: "삼성디스플레이(구동개발), LG디스플레이(회로HW), LX세미콘, 매그나칩",
    summary: "고주사율·저전력 OLED/전장 디스플레이용 구동 보드 회로(PCB), 타이밍 제어 및 신호 무결성(SI/PI)을 개발·검증합니다.",
    codingLevel: "mid", codingLabel: "중간 (FPGA/계측 자동화)", workStyle: "field",
    aiRisk: "낮음", bachelorFriendly: "상", minGpa: 3.4,
    subjects: "전자회로1·2, 전자회로설계, 디지털논리회로, 디스플레이공학, 전자기1",
    specs: "회로 설계·오실로스코프 파형 분석, HW 캡스톤, 학점 3.4+",
    tags: ["field", "aisafe", "semi", "hw"]
  },

  // 6. 이차전지(배터리) · 전자부품 · 스마트팩토리
  {
    id: "mfg-qa", domain: "mfg",
    fieldGroup: "6. 이차전지(배터리) · 전자부품 · 스마트팩토리",
    category: "생산·설비자동화(FA)", title: "이차전지·전자부품 공정/생산기술 & 설비관리(FA)",
    companies: "LG에너지솔루션, 삼성SDI, LG이노텍(광학솔루션/기판), 삼성전기, SK온",
    summary: "배터리(전극/조립/화성/Pack)·카메라모듈·MLCC 양산 라인 공정 최적화와 설비 자동화(FA)를 구축·운영합니다.",
    codingLevel: "low", codingLabel: "낮음 (공정 통계·PLC)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 활발)", minGpa: 3.3,
    subjects: "확률및통계, 자동제어, 디지털제어, 전기회로실험, 전력전자공학",
    specs: "학점 3.4+, OPIc IM3~IH, 품질경영기사/ADsP/전기기사, 현장실습·인턴",
    tags: ["nocode", "field", "aisafe", "hw", "bachelor"]
  },
  {
    id: "pkg-qa", domain: "mfg",
    fieldGroup: "6. 이차전지(배터리) · 전자부품 · 스마트팩토리",
    category: "품질·수율·검사기술", title: "제조 품질보증(QA·QC) · 수율(YE) · 비전/CT 검사기술",
    companies: "삼성SDI, LG에너지솔루션, LG이노텍, 삼성전기, 현대모비스",
    summary: "FMEA·MSA 기반 품질 기준 정립, 비전/X-ray/CT/초음파 비파괴 검사 설비 셋업 및 협력사 품질 개선을 담당합니다.",
    codingLevel: "low", codingLabel: "낮음 (통계·검사툴)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 활발)", minGpa: 3.3,
    subjects: "확률및통계, 기초광학및실험, 랜덤프로세스, 전기회로실험, 신호및시스템",
    specs: "품질경영기사·6시그마(GB/BB)·ADsP, 학점 3.3+, 데이터 기반 불량 분석",
    tags: ["nocode", "field", "aisafe", "hw", "bachelor"]
  },

  // 7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW
  {
    id: "ce-hw", domain: "hw_test",
    fieldGroup: "7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW",
    category: "가전·모바일 HW", title: "가전 · 스마트폰 · IT 디바이스 HW/PCB 시스템 개발",
    companies: "삼성전자(DX MX/VD/DA), LG전자(H&A/HE), 파트론, 솔루엠",
    summary: "스마트폰·TV·스마트가전·충전/파워모듈의 메인보드(PCB) 회로 설계, 전원/방열 최적화 및 제품 양산 검증을 수행합니다.",
    codingLevel: "low", codingLabel: "낮음 (회로도·PCB·계측)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 대규모)", minGpa: 3.3,
    subjects: "전기회로실험, 전자회로1·2, 전자회로설계, 전력전자공학, 전자기1",
    specs: "OrCAD/Altium 회로·PCB 캡스톤, 오실로스코프/전원 디버깅, OPIc IM3+",
    tags: ["nocode", "field", "aisafe", "hw", "bachelor"]
  },
  {
    id: "med-hw", domain: "hw_test",
    fieldGroup: "7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW",
    category: "의료기기·헬스케어 HW", title: "의료기기 · 바이오 영상/신호 계측 하드웨어 개발·평가",
    companies: "삼성메디슨, 뷰웍스(X-ray 디텍터), 바텍, 오스템임플란트, 루트로닉(레이저)",
    summary: "초음파·치과용 X-ray 디텍터·레이저 의료기기의 저노이즈 아날로그 프론트엔드(AFE)·광학·전원 보드를 개발하고 인허가 시험합니다.",
    codingLevel: "low", codingLabel: "낮음 (계측·신호처리 기초)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "상 (광학/회로 강점)", minGpa: 3.3,
    subjects: "전기회로실험, 전자회로1·2, 기초광학및실험, 신호및시스템, 디지털신호처리",
    specs: "계측기/센서 회로 실습, 광학·아날로그 신호 처리 경험, 학점 3.3+",
    tags: ["nocode", "field", "aisafe", "hw"]
  },
  {
    id: "robot-hw", domain: "hw_test",
    fieldGroup: "7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW",
    category: "로보틱스·드론·LiDAR", title: "로보틱스 · 드론 · 센서(LiDAR·카메라) 메카트로닉스 HW",
    companies: "두산로보틱스, 레인보우로보틱스, 에스오에스랩(LiDAR), 삼성/현대 로보틱스",
    summary: "산업용·협동로봇의 모터 구동기, 전원 분배 보드 및 자율주행용 LiDAR·광학·ToF 센서 하드웨어를 개발하고 테스트합니다.",
    codingLevel: "low", codingLabel: "낮음 (모터제어·하드웨어)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "상", minGpa: 3.3,
    subjects: "자동제어, 디지털제어, 기초광학및실험, 전력전자공학, 전자회로1·2",
    specs: "모터/센서 보드 제작 캡스톤, 오실로스코프 계측, 광학/제어 연구실 경험",
    tags: ["nocode", "field", "aisafe", "hw"]
  },

  // 8. 자동차 전장 · 방산 · 항공우주
  {
    id: "hw-design", domain: "hw_test",
    fieldGroup: "8. 자동차 전장 · 방산 · 항공우주",
    category: "전장·자율주행 HW", title: "자동차 전장 · 자율주행 · 전동화 제어기 HW / 전력제어",
    companies: "현대모비스, LG전자(VS), HL클레무브(만도), 현대로템, 원익피앤이",
    summary: "차량용 제어기(ECU), 전기차 인버터/OBC·충전기, 자율주행 레이더·카메라 보드 하드웨어(PCB) 및 전력반도체 적용 회로를 설계합니다.",
    codingLevel: "low", codingLabel: "낮음 (시뮬·회로/PCB 툴)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "최상 (학사 활발)", minGpa: 3.4,
    subjects: "전기회로실험, 전자회로1·2, 전자회로설계, 전력전자공학, 자동제어",
    specs: "OrCAD/Altium PCB 설계, 오실로스코프 실물 검증, HW 캡스톤, 학점 3.4+",
    tags: ["field", "aisafe", "hw", "bachelor"]
  },
  {
    id: "hw-test", domain: "hw_test",
    fieldGroup: "8. 자동차 전장 · 방산 · 항공우주",
    category: "신뢰성·EMC 평가", title: "하드웨어 신뢰성(Reliability) · EMC/전자파 PV 시험평가",
    companies: "현대모비스(PV검증), LG전자(VS), 한화에어로스페이스, LIG넥스원, KTC/KTL",
    summary: "전장·방산·산업 전자보드의 극한 환경(온습도/진동) 및 전자파(EMI/EMC) 시험을 계측기로 직접 수행하고 노이즈를 개선합니다.",
    codingLevel: "low", codingLabel: "낮음 (계측 자동화 기초)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "상", minGpa: 3.4,
    subjects: "전기회로실험, 전자회로1·2, 전자기1·2, 초고주파공학, 안테나공학",
    specs: "오실로스코프/스펙트럼분석기/네트워크분석기 활용, HW 캡스톤, 학점 3.4+",
    tags: ["nocode", "field", "aisafe", "hw", "bachelor"]
  },
  {
    id: "def-rf", domain: "hw_test",
    fieldGroup: "8. 자동차 전장 · 방산 · 항공우주",
    category: "방산·우주 RF/레이더", title: "방산 · 항공우주 RF/안테나 · 레이더 · 위성통신 HW",
    companies: "한화시스템, LIG넥스원, 한국항공우주산업(KAI), 쎄트렉아이, RFHIC",
    summary: "능동위상배열(AESA) 레이더, 위성통신 송수신기(TRM), 전자전 안테나 및 초고주파(RF) 모듈을 개발·시험합니다.",
    codingLevel: "low", codingLabel: "낮음 (HFSS/ADS 전자기 시뮬)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "중상 (연구실 인턴 유리)", minGpa: 3.5,
    subjects: "전자기1·2, 초고주파공학, 안테나공학, 통신이론, 전자회로1·2",
    specs: "VNA·스펙트럼분석기 측정, RF/EMC/레이더 학부연구생, 학점 3.5+",
    tags: ["nocode", "field", "aisafe", "hw"]
  },
  {
    id: "def-sys", domain: "hw_test",
    fieldGroup: "8. 자동차 전장 · 방산 · 항공우주",
    category: "체계종합·IPS/MRO", title: "방산 · 항공 체계종합 · 종합군수지원(IPS) · 시험평가",
    companies: "한화에어로스페이스, 한화시스템, LIG넥스원, 한국항공우주산업(KAI), 대한항공(항공우주)",
    summary: "복합 무기체계·위성·항공전자 장비의 시스템 통합(SE), 시험평가, 신뢰도(RCM/FMECA) 분석 및 MRO 기술을 관리합니다.",
    codingLevel: "low", codingLabel: "거의 없음 (시스템 공학·문서)", workStyle: "people",
    aiRisk: "대체 불가", bachelorFriendly: "상 (학사 활발)", minGpa: 3.3,
    subjects: "확률및통계, 자동제어, 전기회로, 전자기1, 통신이론",
    specs: "학점 3.3+, OPIc IM3~IH, 품질/신뢰성/전기기사, 체계 협업 경험",
    tags: ["nocode", "aisafe", "hw", "biz", "bachelor"]
  },

  // 9. 전력망 · 중전기 · 에너지 공기업
  {
    id: "power-eq", domain: "hw_test",
    fieldGroup: "9. 전력망 · 중전기 · 에너지 공기업",
    category: "중전기·전력전자", title: "중전기 전력기기 · 전력전자(변압기·ESS·PCS) 시험/개발",
    companies: "HD현대일렉트릭, LS일렉트릭, 효성중공업, 일진전기",
    summary: "AI 데이터센터·신재생 전력망용 초고압 변압기, 개폐기, 배전반, ESS 전력변환장치(PCS) 시험·품질 및 제어 HW를 담당합니다.",
    codingLevel: "low", codingLabel: "낮음 (전력제어·시험 자동화)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (학사 주력)", minGpa: 3.3,
    subjects: "전기회로, 전력전자공학, 전자기1·2, 자동제어, 전기회로실험",
    specs: "전기기사(강력 추천), 학점 3.3+, OPIc IM3~IH, 전력·절연·시퀀스 이해",
    tags: ["nocode", "field", "aisafe", "hw", "bachelor"]
  },
  {
    id: "power-pub", domain: "public",
    fieldGroup: "9. 전력망 · 중전기 · 에너지 공기업",
    category: "전력계통·발전 공기업", title: "송변전 · 배전 · 발전소 공기업 전기직",
    companies: "한국전력공사(KEPCO), 한국수력원자력, 한국전력기술, 남동·중부·서부·남부·동서발전",
    summary: "국가 전력계통 보호·변전소/송전선로 운영·발전 설비 제어 및 신재생 계통 연계를 담당하는 대표 정년 안정 직군입니다.",
    codingLevel: "low", codingLabel: "거의 없음 (계통 보호·설비)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (블라인드 공채)", minGpa: 3.0,
    subjects: "전기회로, 전자기1·2, 전력전자공학, 자동제어, 확률및통계",
    specs: "전기기사(필수급 쌍기사), 한국사 1급, 토익 850+, 공기업 NCS + 전공 필기",
    tags: ["nocode", "field", "aisafe", "hw", "biz", "bachelor"]
  },

  // 10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI
  {
    id: "telco-net", domain: "ict",
    fieldGroup: "10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI",
    category: "통신망·광전송·IDC", title: "이동통신 네트워크(RAN·코어) · 광전송 · IDC 인프라",
    companies: "SK텔레콤, KT, kt p&m, LG유플러스, SK브로드밴드",
    summary: "5G/6G 무선기지국(RAN), 코어망, 초고속 광전송망 및 AI 데이터센터(IDC) 전력·통신 설비를 구축하고 품질 최적화합니다.",
    codingLevel: "low", codingLabel: "낮음 (스크립트·네트워크 CLI)", workStyle: "field",
    aiRisk: "매우 낮음", bachelorFriendly: "상 (정보통신 전공 강점)", minGpa: 3.3,
    subjects: "신호및시스템, 통신이론, 차세대이동통신, 디지털통신공학, 무선통신공학, 광전자공학",
    specs: "정보통신기사/무선설비기사/CCNA, 학점 3.3+, OPIc IM3+, RF·광통신 이해",
    tags: ["nocode", "field", "aisafe", "ict", "bachelor"]
  },
  {
    id: "broadcast-tech", domain: "ict",
    fieldGroup: "10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI",
    category: "방송·미디어 송출", title: "지상파·미디어 방송기술직 · RF 송신 · 스튜디오 인프라",
    companies: "KBS, MBC, SBS, EBS, KT스카이라이프, CJ ENM",
    summary: "방송국 RF 송신소/중계소, UHD·IP 기반 스튜디오 방송장비, 음향·영상 전송망을 설계·운영하는 안정적 전문 직군입니다.",
    codingLevel: "low", codingLabel: "거의 없음 (방송·RF 장비)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "상 (무선·통신기사 강점)", minGpa: 3.2,
    subjects: "신호및시스템, 통신이론, 무선통신공학, 디지털통신공학, 초고주파공학",
    specs: "무선설비기사·방송통신기사·정보통신기사, 한국어/토익, 미디어·RF 이해",
    tags: ["nocode", "field", "aisafe", "ict", "biz"]
  },
  {
    id: "ict-sec", domain: "ict",
    fieldGroup: "10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI",
    category: "정보보안·OT 보안", title: "정보보안 · OT/제조망 보안 · 네트워크 관제/컨설팅",
    companies: "SK쉴더스, 안랩, 이글루코퍼레이션, 삼성SDS, SFA반도체(정보보안), 국가보안기술연구소",
    summary: "기업 클라우드·네트워크 및 반도체 스마트팩토리(OT) 설비의 보안 취약점을 진단하고 침해사고 대응·관제를 수행합니다.",
    codingLevel: "mid", codingLabel: "중간 (리눅스·스크립트·프로토콜)", workStyle: "desk",
    aiRisk: "낮음", bachelorFriendly: "상", minGpa: 3.3,
    subjects: "통신이론, 디지털통신공학, 컴퓨터구조론, 데이터구조론, 확률및통계",
    specs: "정보보안기사, 네트워크관리사, 리눅스/패킷 분석(Wireshark) 실습",
    tags: ["aisafe", "ict"]
  },
  {
    id: "ict-infra", domain: "ict",
    fieldGroup: "10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI",
    category: "클라우드·시스템 인프라", title: "클라우드 · 서버 · 데이터센터 시스템/네트워크 엔지니어",
    companies: "삼성SDS, LG CNS, 현대오토에버, 네이버클라우드, KT Cloud, 한화시스템 ICT",
    summary: "대규모 데이터센터와 클라우드 환경의 네트워크 아키텍처, 서버/가상화 인프라를 설계하고 무중단 운영(SRE)합니다.",
    codingLevel: "mid", codingLabel: "중간 (리눅스·IaC·파이썬)", workStyle: "desk",
    aiRisk: "낮음", bachelorFriendly: "최상 (학사 대규모)", minGpa: 3.3,
    subjects: "컴퓨터구조론, 데이터구조론, 디지털통신공학, 차세대이동통신",
    specs: "AWS/Kubernetes 자격, 정보처리기사/CCNA, 리눅스·네트워크 트러블슈팅",
    tags: ["aisafe", "ict", "bachelor"]
  },
  {
    id: "embedded", domain: "sw",
    fieldGroup: "10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI",
    category: "임베디드·전장/BMS SW", title: "임베디드 / 펌웨어(FW) / BMS · 로봇 제어 SW 개발",
    companies: "현대모비스, 현대오토에버, LG전자(VS), LG에너지솔루션(BMS), 두산로보틱스",
    summary: "자동차 제어기, 배터리 관리시스템(BMS), 로봇 MCU의 실시간 펌웨어와 AUTOSAR/RTOS 제어 SW를 개발합니다.",
    codingLevel: "high", codingLabel: "높음 (C/C++, RTOS, 리눅스)", workStyle: "desk",
    aiRisk: "낮음", bachelorFriendly: "최상 (학사 수요 높음)", minGpa: 3.4,
    subjects: "C프로그래밍및실습, 고급C프로그래밍및실습, 데이터구조론, 컴퓨터구조론, 임베디드시스템, 마이크로컴퓨터실험",
    specs: "임베디드 경진대회, STM32/CAN/RTOS 프로젝트, GitHub 코드 포트폴리오",
    tags: ["sw", "aisafe", "bachelor"]
  },
  {
    id: "vision-ai", domain: "sw",
    fieldGroup: "10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI",
    category: "산업 AI·신호처리", title: "산업 머신비전 AI · 설비 예지보전 · 신호처리 알고리즘",
    companies: "LG이노텍, 세메스(Vision), 포스코DX, 삼성SDS, 네이버/카카오",
    summary: "제조 라인 카메라 결함 검출, 설비 이상탐지(PHM), 레이더/통신 신호처리 AI 알고리즘을 개발·운영합니다.",
    codingLevel: "mid", codingLabel: "중상 (파이썬·PyTorch·OpenCV)", workStyle: "desk",
    aiRisk: "중간", bachelorFriendly: "중상", minGpa: 3.5,
    subjects: "인공지능, 영상처리, 디지털신호처리, 신호및시스템, 확률및통계",
    specs: "파이썬/OpenCV·PyTorch 프로젝트, 데이콘(DACON) 입상, 연구실 인턴십",
    tags: ["sw", "ict"]
  },

  // 11. 솔루션 FAE · B2B 기술영업 · 공공 · 특허 · 연구원
  {
    id: "fae", domain: "fae",
    fieldGroup: "11. 솔루션 FAE · B2B 기술영업 · 공공 · 특허 · 연구원",
    category: "외국계/국내 FAE", title: "아날로그 · 계측 · 반도체 FAE (Field Applications Eng.)",
    companies: "텍사스인스트루먼트(TI), 키사이트, 안리쓰, 인피니언, 로데슈바르츠, 엔비디아",
    summary: "고객사 R&D 엔지니어에게 회로·계측기·반도체 솔루션을 제안하고 보드 디버깅·측정 기술 이슈를 해결하는 고급 기술직입니다.",
    codingLevel: "low", codingLabel: "낮음 (회로/계측 원리 이해)", workStyle: "people",
    aiRisk: "대체 불가", bachelorFriendly: "상 (영어+회로 강점)", minGpa: 3.3,
    subjects: "전기회로, 전기회로실험, 전자회로1·2, 고급물리전자, 초고주파공학",
    specs: "비즈니스 영어(OPIc IH~AL), 오실로스코프/납땜 디버깅 경험, 발표·설득력",
    tags: ["nocode", "aisafe", "biz"]
  },
  {
    id: "tse", domain: "fae",
    fieldGroup: "11. 솔루션 FAE · B2B 기술영업 · 공공 · 특허 · 연구원",
    category: "B2B 기술영업·마케팅", title: "이공계 B2B 기술영업 / 글로벌 기술마케팅 (TSE)",
    companies: "텍사스인스트루먼트(TSE), 키사이트, LS일렉트릭, 세메스/원익 해외영업, 삼성디스플레이 영업",
    summary: "글로벌 고객사를 발굴해 자사 칩·장비·전력기기의 기술 스펙 채택(Design-In)을 이끌고 견적·공급 협상을 담당합니다.",
    codingLevel: "low", codingLabel: "거의 없음 (기술 스펙 소통)", workStyle: "people",
    aiRisk: "대체 불가", bachelorFriendly: "최상 (공대+소통 희소)", minGpa: 3.2,
    subjects: "전기회로, 전자회로1, 차세대이동통신, 디스플레이공학, 경영학/경제학",
    specs: "비즈니스 영어(OPIc IH~AL), 기술 프로젝트 발표 경험, 대인 소통 역량",
    tags: ["nocode", "aisafe", "biz", "bachelor"]
  },
  {
    id: "pub-tech", domain: "public",
    fieldGroup: "11. 솔루션 FAE · B2B 기술영업 · 공공 · 특허 · 연구원",
    category: "공무원·통신공기업·특허", title: "기술직 공무원(통신·전기) · 공기업 통신직 · 변리사/특허",
    companies: "과기정통부/지자체(방송통신·전기직), 코레일·한국공항공사·LX, 특허청·특허법인",
    summary: "국가 통신·전파·철도·항공 인프라를 관리하는 기술직 공무원·공사 또는 전자/반도체 특허 명세·심사 전문가로 진출합니다.",
    codingLevel: "low", codingLabel: "거의 없음 (전공 이론·법규)", workStyle: "people",
    aiRisk: "대체 불가", bachelorFriendly: "상 (자격·필기 기반)", minGpa: 3.0,
    subjects: "통신이론, 디지털통신공학, 무선통신공학, 전자기1·2, 전자회로1",
    specs: "무선설비기사/정보통신기사/전기기사, 공채 필기 또는 변리사(자연과학+회로/전자기)",
    tags: ["nocode", "aisafe", "biz", "ict"]
  },
  {
    id: "gov-rd", domain: "semi_fab",
    fieldGroup: "11. 솔루션 FAE · B2B 기술영업 · 공공 · 특허 · 연구원",
    category: "국책연구원·대학원 R&D", title: "국책·출연연 연구직 (ETRI·ADD·KIST·KERI) / 석·박사 R&D",
    companies: "한국전자통신연구원(ETRI), 국방과학연구소(ADD), KIST, 한국전기연구원(KERI), 나노종합기술원",
    summary: "차세대 반도체·광학·국방 레이더·전력망·6G 원천 기술을 선행 연구합니다. 학사 연구원 진입 또는 자대·상위 대학원 진학 트랙입니다.",
    codingLevel: "mid", codingLabel: "중간 (실험·시뮬·논문)", workStyle: "field",
    aiRisk: "대체 불가", bachelorFriendly: "중 (석·박사 또는 학부인턴)", minGpa: 3.6,
    subjects: "고급물리전자, 기초광학및실험, 광전자공학, 전자기1·2, 초고주파공학",
    specs: "AI융합전자연구실인턴십1·2, 학회/논문 참여, 높은 학점(3.6+)",
    tags: ["aisafe", "semi", "hw", "biz"]
  }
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