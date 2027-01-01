import type {
  CompanyCompare,
  ExploreTrack,
  Job,
  RoadmapPhase,
  ValueChainCompany,
} from '../types/domain';

export const JOBS: Job[] = [
  // 1. 반도체 전공정 · 설비 · 평가 · 인프라 (5)
  {id: 'semi-rnd', domain: 'semi_fab', exploreGroup: 'dev_rd', fieldGroup: '1. 반도체 전공정 · 설비 · 평가 · 인프라', category: '공정개발·소자 R&D', title: '반도체 공정개발 / 소자개발 (TD · PI)', companies: '삼성전자(DS 반도체연구소), SK하이닉스(미래기술연구원), DB하이텍', summary: '차세대 미세공정(GAA·DRAM·NAND) 단위 공정 레시피와 소자 구조·전기적 특성을 선행 개발하고 양산 이관을 담당합니다.', codingLevel: 'low', codingLabel: '낮음 (TCAD·통계·Spotfire)', mathLevel: 'high', mathLabel: '높음 (반도체 물리·미적분·물성 수식)', bizFit: 'low', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '중상 (석사 우대·학사 채용)', minGpa: 3.6, subjects: '물리전자공학, 고급물리전자, 전자소자설계, 전자소자공정실험, 전자기1', specs: '높은 전공 학점(3.6+), KANC·나노종합기술원·IDEC 공정실습, 학부연구생·인턴십', tags: ['nocode', 'field', 'aisafe', 'semi']},
  {id: 'semi-process', domain: 'semi_fab', exploreGroup: 'semi_mfg', fieldGroup: '1. 반도체 전공정 · 설비 · 평가 · 인프라', category: '반도체 공정양산', title: '반도체 공정기술 / 양산기술 엔지니어', companies: '삼성전자(DS), SK하이닉스, DB하이텍, 키파운드리', summary: '반도체 팹(Fab)에서 Photo·Etch·Thin Film·CMP 단위 공정을 최적화하고 수율 개선 및 산포 관리를 수행합니다.', codingLevel: 'low', codingLabel: '매우 낮음 (엑셀·Spotfire·JMP)', mathLevel: 'mid', mathLabel: '중간 (통계·산포·기초 물성)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 대규모)', minGpa: 3.4, subjects: '물리전자공학, 고급물리전자, 전자소자공정실험, 디스플레이공학, 확률및통계', specs: '학점 3.5+, OPIc IH/토스 AL, KANC·나노종합기술원 공정실습, 데이터 해석 경험', tags: ['nocode', 'field', 'aisafe', 'semi', 'bachelor']},
  {id: 'semi-equip', domain: 'semi_fab', exploreGroup: 'equip_field', fieldGroup: '1. 반도체 전공정 · 설비 · 평가 · 인프라', category: '반도체 설비·자동화', title: '반도체 설비기술 / AMHS 자동화 엔지니어', companies: '삼성전자(DS), SK하이닉스, DB하이닉스, DB하이텍, 세메스(AMHS)', summary: '양산 라인 내 노광·식각·증착·반송(AMHS) 설비 유지보수, 가동률/MTBF 개선 및 하드웨어 트러블슈팅을 담당합니다.', codingLevel: 'low', codingLabel: '거의 없음 (설비 HW·PLC 기초)', mathLevel: 'low', mathLabel: '낮음 (기초 전기·가동률 지표)', bizFit: 'mid', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '최상 (학사 대규모)', minGpa: 3.2, subjects: '전기회로, 전기회로실험, 전자회로1, 자동제어, 디지털제어', specs: '학점 3.3+, OPIc IM3~IH, 계측·회로 디버깅 및 설비 하드웨어 이해', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'semi', 'bachelor']},
  {id: 'semi-eval', domain: 'semi_fab', exploreGroup: 'qa_cert', fieldGroup: '1. 반도체 전공정 · 설비 · 평가 · 인프라', category: '소자 평가·수율(YE·QA)', title: '반도체 소자 평가·분석(FA·YE) / Product Eng. / QA', companies: '삼성전자(DS), SK하이닉스, DB하이텍, LX세미콘(QA)', summary: '웨이퍼·소자의 전기적 특성(I-V/C-V) 측정, 불량 원인 분석(FA), 수율(YE) 개선 및 고객 품질보증을 수행합니다.', codingLevel: 'low', codingLabel: '낮음 (파이썬·통계 기초)', mathLevel: 'mid', mathLabel: '중간 (통계·전기적 특성 그래프)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 주력)', minGpa: 3.4, subjects: '물리전자공학, 고급물리전자, 전자소자설계, 전기회로실험, 확률및통계', specs: '학점 3.4+, 반도체 측정·평가 실습, 품질경영기사/ADsP, 불량분석(FA) 경험', tags: ['nocode', 'field', 'aisafe', 'semi', 'bachelor']},
  {id: 'semi-infra', domain: 'semi_fab', exploreGroup: 'equip_field', fieldGroup: '1. 반도체 전공정 · 설비 · 평가 · 인프라', category: '팹 전력·유틸리티', title: '반도체 팹(Fab) 전력 · 제어 · Facility 인프라 엔지니어', companies: '삼성전자(글로벌제조&인프라총괄), SK하이닉스(건설/Utility), 삼성E&A', summary: '초대형 반도체 클린룸의 무정전 전원(UPS)·계통 보호·자동제어·초순수/가스 플랜트 설비를 안정적으로 운전합니다.', codingLevel: 'low', codingLabel: '거의 없음 (제어·SCADA)', mathLevel: 'low', mathLabel: '낮음 (기초 회로·전력 계산)', bizFit: 'mid', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '최상 (전기기사 우대)', minGpa: 3.2, subjects: '전기회로, 자동제어, 전자기1, 전기회로실험, 확률및통계', specs: '전기기사(최고 우대), 학점 3.3+, OPIc IM2~IH, 전력·설비 운전 이해', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'semi', 'hw', 'bachelor']},

  // 2. 반도체 후공정 (2)
  {id: 'semi-pkg', domain: 'semi_fab', exploreGroup: 'semi_mfg', fieldGroup: '2. 반도체 후공정 (패키징 · 테스트 · OSAT)', category: '반도체 후공정(패키징)', title: '반도체 후공정 — 어드밴스드 패키징 (HBM · TSV · 본딩)', companies: '삼성전자(DS TSP총괄), SK하이닉스(P&T), 앰코테크놀로지, 하나마이크론, SFA반도체', summary: 'HBM·칩렛(Chiplet)·TSV·와이어본딩·몰딩 등 후공정 패키징 공정/재료/장비를 개발하고 양산 수율을 관리합니다.', codingLevel: 'low', codingLabel: '낮음 (공정 통계·계측)', mathLevel: 'low', mathLabel: '낮음 (공정 산포·열/기구 기초)', bizFit: 'mid', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '최상 (학사 대규모)', minGpa: 3.3, subjects: '고급물리전자, 전기회로실험, 전자회로1, 전자기1, 전자소자공정실험', specs: '학점 3.3+, OPIc IM3~IH, 후공정/열해석/신호무결성(SI) 이해, 공정실습', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'semi', 'bachelor']},
  {id: 'semi-test', domain: 'semi_fab', exploreGroup: 'semi_mfg', fieldGroup: '2. 반도체 후공정 (패키징 · 테스트 · OSAT)', category: '반도체 후공정(테스트)', title: '반도체 후공정 — 테스트 엔지니어 (EDS · Final Test · ATE)', companies: '삼성전자(DS TSP), SK하이닉스(P&T), 두산테스나, 네패스, LB세미콘, 앰코', summary: '웨이퍼(EDS) 및 패키지(Final) 단계의 고속 ATE 테스터, 프로브카드·테스트보드(PCB)를 구축하고 전기적 양불 판정을 수행합니다.', codingLevel: 'mid', codingLabel: '중간 (테스트 패턴·C/파이썬 기초)', mathLevel: 'low', mathLabel: '낮음 (디지털 타이밍·기초 통계)', bizFit: 'low', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 주력)', minGpa: 3.2, subjects: '전기회로실험, 전자회로1·2, 디지털논리회로, 초고주파공학, 확률및통계', specs: '오실로스코프·계측 디버깅, 디지털/아날로그 회로 이해, 학점 3.2+', tags: ['lowmath', 'field', 'aisafe', 'semi', 'bachelor']},

  // 3. 반도체 회로설계 · 팹리스 · SoC (4)
  {id: 'ic-digital', domain: 'sw', exploreGroup: 'dev_rd', fieldGroup: '3. 반도체 회로설계 · 팹리스 · SoC', category: '디지털 회로설계', title: '반도체 회로설계 — 디지털 RTL · SoC · AI반도체(NPU)', companies: '삼성전자(S.LSI/메모리), SK하이닉스, 텔레칩스, 리벨리온, 퓨리오사AI, 딥엑스', summary: 'Verilog/SystemVerilog로 CPU·NPU·고속 인터페이스 IP의 RTL 로직을 설계하고 FPGA·시뮬레이션으로 동작을 구현합니다.', codingLevel: 'high', codingLabel: '높음 (Verilog/SystemVerilog/C)', mathLevel: 'mid', mathLabel: '중간 (이산논리·컴퓨터구조)', bizFit: 'low', workStyle: 'desk', aiRisk: '낮음', bachelorFriendly: '중 (석사 우대·RTL 포트폴리오 필수)', minGpa: 3.6, subjects: '디지털논리회로, 컴퓨터구조론, 마이크로컴퓨터실험, 전자회로1', specs: 'IDEC Verilog/Synopsys CAD 실습, FPGA 구현 프로젝트, 높은 전공 학점', tags: ['aisafe', 'semi', 'sw']},
  {id: 'ic-analog', domain: 'sw', exploreGroup: 'dev_rd', fieldGroup: '3. 반도체 회로설계 · 팹리스 · SoC', category: '아날로그 회로설계', title: '반도체 회로설계 — 아날로그 · Mixed-Signal · PMIC', companies: '삼성전자(DS), LX세미콘, 실리콘마이터스, 어보브반도체, 현대모비스(Mixed-IC)', summary: 'OP-Amp, ADC/DAC, PLL, SerDes, 전력관리칩(PMIC) 등 트랜지스터 레벨 아날로그·혼성신호 회로를 SPICE로 설계합니다.', codingLevel: 'mid', codingLabel: '중간 (SPICE·Cadence Virtuoso)', mathLevel: 'high', mathLabel: '높음 (회로해석·라플라스·주파수응답)', bizFit: 'low', workStyle: 'desk', aiRisk: '대체 불가', bachelorFriendly: '중 (석사 우대·회로 이해 필수)', minGpa: 3.6, subjects: '전기회로, 전자회로1·2, 전자회로설계, 고급물리전자', specs: 'Cadence/SPICE 시뮬레이션 실습, 아날로그 회로·반도체소자 연구실 인턴', tags: ['aisafe', 'semi', 'sw']},
  {id: 'ic-dv', domain: 'sw', exploreGroup: 'dev_rd', fieldGroup: '3. 반도체 회로설계 · 팹리스 · SoC', category: '설계검증(DV)·DFT', title: '반도체 설계검증(DV) · DFT · FPGA 에뮬레이션', companies: '삼성전자(DS), SK하이닉스, Arm 코리아, 보스반도체, 국내외 팹리스 전반', summary: '설계된 칩이 스펙대로 동작하는지 SystemVerilog/UVM으로 사전 검증하고, 양산 테스트용 DFT(Scan/BIST) 회로를 삽입합니다.', codingLevel: 'high', codingLabel: '높음 (SystemVerilog/UVM/Python)', mathLevel: 'low', mathLabel: '낮음 (논리검증·자동화)', bizFit: 'low', workStyle: 'desk', aiRisk: '낮음', bachelorFriendly: '중상 (학사 채용 활발)', minGpa: 3.5, subjects: '디지털논리회로, 컴퓨터구조론, 객체지향프로그래밍, 데이터구조론', specs: 'Verilog/Python 검증 테스트벤치 경험, IDEC 교육 수료, 학점 3.5+', tags: ['lowmath', 'aisafe', 'semi', 'sw']},
  {id: 'ic-pd', domain: 'sw', exploreGroup: 'dev_rd', fieldGroup: '3. 반도체 회로설계 · 팹리스 · SoC', category: '피지컬 디자인·레이아웃', title: '반도체 피지컬 디자인(P&R) · 커스텀 레이아웃(Layout)', companies: '삼성전자(파운드리), SK하이닉스, 에이디테크놀로지, 가온칩스, 세미파이브', summary: 'RTL 넷리스트를 실제 칩 도면(GDSII)으로 배치·배선(P&R)하고 타이밍(STA)·전력·DRC/LVS 물리 검증을 수행합니다.', codingLevel: 'mid', codingLabel: '중간 (Tcl/Python 스크립트·EDA)', mathLevel: 'low', mathLabel: '낮음 (타이밍·기하 배치 규칙)', bizFit: 'low', workStyle: 'desk', aiRisk: '낮음', bachelorFriendly: '상 (디자인하우스 학사 채용 활발)', minGpa: 3.4, subjects: '디지털논리회로, 전자회로1·2, 고급물리전자, 전자소자설계', specs: 'IDEC Synopsys/Cadence 백엔드(P&R·STA) 또는 Virtuoso 레이아웃 실습', tags: ['lowmath', 'aisafe', 'semi', 'sw', 'bachelor']},

  // 4. 반도체 · 디스플레이 장비 & 소부장 (2)
  {id: 'semi-cs', domain: 'semi_eq', exploreGroup: 'equip_field', fieldGroup: '4. 반도체 · 디스플레이 장비 & 소부장', category: '외국계 반도체 장비', title: '외국계 반도체 장비 CS / FSE · UIR 엔지니어', companies: 'ASML, 어플라이드머티어리얼즈(AMAT), 램리서치, TEL, KLA', summary: '수백억~수천억 원대 첨단 노광·식각·증착·계측 장비를 고객사 팹에 설치(UIR)·셋업하고 HW 트러블슈팅(RCA) 및 고객 커뮤니케이션을 수행합니다.', codingLevel: 'low', codingLabel: '거의 없음 (전용 진단 GUI)', mathLevel: 'low', mathLabel: '낮음 (매뉴얼 진단·기초 물리/광학)', bizFit: 'high', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '최상 (학사 주력)', minGpa: 3.2, subjects: '전기회로실험, 기초광학및실험, 광전자공학, 전자회로1·2, 자동제어', specs: '학점 3.3+, 영어 회화(OPIc IH~AL 핵심), 고객 소통력·HW 트러블슈팅 경험', tags: ['nocode', 'lowmath', 'hum', 'field', 'aisafe', 'semi', 'bachelor']},
  {id: 'equip-dom', domain: 'semi_eq', exploreGroup: 'equip_field', fieldGroup: '4. 반도체 · 디스플레이 장비 & 소부장', category: '국내 장비 전장·CS', title: '국내 소부장 반도체 장비 CS · 전장 · 공정지원', companies: '세메스, 원익IPS, 한미반도체, HPSP, 파크시스템스, PSK, 주성엔지니어링, 유진테크', summary: '국산 전공정/후공정/계측 장비의 고객사 셋업(CS), 전장 제어 및 맞춤형 공정 트러블슈팅을 담당합니다.', codingLevel: 'low', codingLabel: '낮음 (PLC·모션제어 기초)', mathLevel: 'low', mathLabel: '낮음 (회로도 독해·기초 제어)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 주력)', minGpa: 3.2, subjects: '전기회로실험, 전자회로1·2, 자동제어, 디지털제어, 전기회로', specs: '전장 회로도 독해, 오실로스코프·계측 디버깅, 학점 3.2+, OPIc IM2+', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'semi', 'hw', 'bachelor']},

  // 5. 디스플레이 · 광학 · 광전자 (2)
  {id: 'disp-proc', domain: 'semi_fab', exploreGroup: 'semi_mfg', fieldGroup: '5. 디스플레이 · 광학 · 광전자 (OLED/Micro-LED)', category: '패널 공정·광학평가', title: '디스플레이 패널 공정 · 설비 · 화질/광학 평가', companies: '삼성디스플레이, LG디스플레이, 선익시스템, 야스', summary: 'OLED·Micro-LED 증착·봉지(Encap)·TFT 공정을 최적화하고, 패널 광학·수명·화질 특성을 정밀 계측 평가합니다.', codingLevel: 'low', codingLabel: '낮음 (통계·광학 계측)', mathLevel: 'mid', mathLabel: '중간 (광학·박막 기초·통계)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '상 (학사 활발)', minGpa: 3.4, subjects: '디스플레이공학, 기초광학및실험, 광전자공학, 고급물리전자, 전자소자공정실험', specs: '학점 3.4+, OPIc IH/토스 AL, 광학·박막·반도체 공정실습, 학부연구생', tags: ['nocode', 'field', 'aisafe', 'semi', 'bachelor']},
  {id: 'disp-drv', domain: 'hw_test', exploreGroup: 'dev_rd', fieldGroup: '5. 디스플레이 · 광학 · 광전자 (OLED/Micro-LED)', category: '구동회로·모듈 HW', title: '디스플레이 구동회로(DDI·T-Con) · 모듈 HW 개발', companies: '삼성디스플레이(구동개발), LG디스플레이(회로HW), LX세미콘, 매그나칩', summary: '고주사율·저전력 OLED/전장 디스플레이용 구동 보드 회로(PCB), 타이밍 제어 및 신호 무결성(SI/PI)을 개발·검증합니다.', codingLevel: 'mid', codingLabel: '중간 (FPGA/계측 자동화)', mathLevel: 'mid', mathLabel: '중간 (회로해석·신호무결성)', bizFit: 'low', workStyle: 'field', aiRisk: '낮음', bachelorFriendly: '상', minGpa: 3.4, subjects: '전자회로1·2, 전자회로설계, 디지털논리회로, 디스플레이공학, 전자기1', specs: '회로 설계·오실로스코프 파형 분석, HW 캡스톤, 학점 3.4+', tags: ['field', 'aisafe', 'semi', 'hw']},

  // 6. 이차전지 · 전자부품 · 품질보증 (3)
  {id: 'mfg-qa', domain: 'mfg', exploreGroup: 'semi_mfg', fieldGroup: '6. 이차전지(배터리) · 전자부품 · 품질보증(QA/CQE)', category: '생산·설비자동화(FA)', title: '이차전지·전자부품 공정/생산기술 & 설비관리(FA)', companies: 'LG에너지솔루션, 삼성SDI, LG이노텍(광학솔루션/기판), 삼성전기, SK온', summary: '배터리(전극/조립/화성/Pack)·카메라모듈·MLCC 양산 라인 공정 최적화와 설비 자동화(FA)를 구축·운영합니다.', codingLevel: 'low', codingLabel: '낮음 (공정 통계·PLC)', mathLevel: 'low', mathLabel: '낮음 (수율 지표·기초 통계)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 활발)', minGpa: 3.3, subjects: '확률및통계, 자동제어, 디지털제어, 전기회로실험, 전기회로', specs: '학점 3.4+, OPIc IM3~IH, 품질경영기사/ADsP/전기기사, 현장실습·인턴', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'hw', 'bachelor']},
  {id: 'pkg-qa', domain: 'mfg', exploreGroup: 'qa_cert', fieldGroup: '6. 이차전지(배터리) · 전자부품 · 품질보증(QA/CQE)', category: '품질·수율·검사기술', title: '제조 품질보증(QA·QC) · 수율(YE) · 비전/CT 검사기술', companies: '삼성SDI, LG에너지솔루션, LG이노텍, 삼성전기, 현대모비스', summary: 'FMEA·MSA 기반 품질 기준 정립, 비전/X-ray/CT/초음파 비파괴 검사 설비 셋업 및 협력사 품질 개선을 담당합니다.', codingLevel: 'low', codingLabel: '낮음 (통계·검사툴·Minitab)', mathLevel: 'low', mathLabel: '낮음 (기초 품질통계·Cpk·엑셀)', bizFit: 'high', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 활발)', minGpa: 3.3, subjects: '확률및통계, 기초광학및실험, 전기회로실험, 경영학', specs: '품질경영기사·6시그마(GB/BB)·ADsP, 학점 3.3+, 데이터 기반 불량 리포팅', tags: ['nocode', 'lowmath', 'hum', 'field', 'aisafe', 'hw', 'bachelor']},
  {id: 'biz-cqe', domain: 'mfg', exploreGroup: 'qa_cert', fieldGroup: '6. 이차전지(배터리) · 전자부품 · 품질보증(QA/CQE)', category: '고객품질(CQE)·클레임', title: '반도체·전장 고객품질 엔지니어 (CQE · Customer Quality)', companies: '삼성전자(DS), SK하이닉스, DB하이텍, 앰코테크놀로지, LG이노텍, 현대모비스', summary: '애플·엔비디아·완성차 등 글로벌 고객사의 품질 감사(Audit) 대응, 불량 이슈 발생 시 사내 공정/설계팀과 협업해 8D 리포트를 작성·설득합니다.', codingLevel: 'low', codingLabel: '거의 없음 (8D 리포트·품질통계)', mathLevel: 'low', mathLabel: '매우 낮음 (기초 통계·수율 요약)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (문과감각 공대생 최강)', minGpa: 3.3, subjects: '확률및통계, 전기회로실험, 물리전자공학, 고급물리전자, 경영학', specs: '영어 소통/문서(OPIc IH~AL), ADsP·품질경영기사, 논리적 문서화·협업 경험', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'semi', 'hw', 'biz', 'bachelor']},

  // 7. 가전 · 모바일 · 의료기기 · 로보틱스 HW (3)
  {id: 'ce-hw', domain: 'hw_test', exploreGroup: 'equip_field', fieldGroup: '7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW', category: '가전·모바일·파워 HW', title: '스마트폰 · AI 엣지 · 파워모듈 HW/PCB 시스템 개발', companies: '삼성전자(DX MX), LG전자(전장·냉난방공조 HVAC), 파트론, 솔루엠(파워·전자가격표시기)', summary: '스마트폰·AI 엣지 디바이스·데이터센터용 파워모듈의 메인보드(PCB) 회로 설계, 전원/방열 최적화 및 양산 검증을 수행합니다. (2027 시장 현실: 전통 소비자가전 VD/DA 둔화 대비 AI 인프라·전력·패키징·인증 직무가 고성장)', codingLevel: 'low', codingLabel: '낮음 (회로도·PCB·계측)', mathLevel: 'mid', mathLabel: '중간 (회로이론·전원 계산)', bizFit: 'low', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '상 (AI 인프라·파워모듈 우선)', minGpa: 3.3, subjects: '전기회로실험, 전자회로1·2, 전자회로설계, 전자기1', specs: 'OrCAD/Altium 회로·PCB 캡스톤, 오실로스코프/전원 디버깅, OPIc IM3+', tags: ['nocode', 'field', 'aisafe', 'hw', 'bachelor']},
  {id: 'med-hw', domain: 'hw_test', exploreGroup: 'equip_field', fieldGroup: '7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW', category: '의료기기·헬스케어 HW', title: '의료기기 · 바이오 영상/신호 계측 하드웨어 개발·평가', companies: '삼성메디슨, 뷰웍스(X-ray 디텍터), 바텍, 오스템임플란트, 루트로닉(레이저)', summary: '초음파·치과용 X-ray 디텍터·레이저 의료기기의 저노이즈 아날로그·광학·전원 보드를 개발하고 인허가 시험합니다.', codingLevel: 'low', codingLabel: '낮음 (계측·신호처리 기초)', mathLevel: 'mid', mathLabel: '중간 (신호·필터·광학 기초)', bizFit: 'mid', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '상 (광학/회로 강점)', minGpa: 3.3, subjects: '전기회로실험, 전자회로1·2, 기초광학및실험, 신호및시스템, 디지털신호처리', specs: '계측기/센서 회로 실습, 광학·아날로그 신호 처리 경험, 학점 3.3+', tags: ['nocode', 'field', 'aisafe', 'hw']},
  {id: 'robot-hw', domain: 'hw_test', exploreGroup: 'equip_field', fieldGroup: '7. 가전 · 모바일 · 의료기기 · 로보틱스 완제품 HW', category: '로보틱스·드론·LiDAR', title: '로보틱스 · 드론 · 센서(LiDAR·카메라) 메카트로닉스 HW', companies: '두산로보틱스, 레인보우로보틱스, 에스오에스랩(LiDAR), 삼성/현대 로보틱스', summary: '산업용·협동로봇의 모터 구동기, 전원 분배 보드 및 자율주행용 LiDAR·광학·ToF 센서 하드웨어를 개발하고 테스트합니다.', codingLevel: 'low', codingLabel: '낮음 (모터제어·하드웨어)', mathLevel: 'mid', mathLabel: '중간 (제어이론·센서 해석)', bizFit: 'low', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '상', minGpa: 3.3, subjects: '자동제어, 디지털제어, 기초광학및실험, 전자회로1·2', specs: '모터/센서 보드 제작 캡스톤, 오실로스코프 계측, 광학/제어 연구실 경험', tags: ['nocode', 'field', 'aisafe', 'hw']},

  // 8. 자동차 전장 · 방산 · 규격/인증시험 (5)
  {id: 'hw-design', domain: 'hw_test', exploreGroup: 'dev_rd', fieldGroup: '8. 자동차 전장 · 방산 · 규격/인증시험', category: '전장·자율주행 HW', title: '자동차 전장 · 자율주행 · 전동화 제어기 HW / 전력제어', companies: '현대모비스, LG전자(VS), HL클레무브(만도), 현대로템, 원익피앤이', summary: '차량용 제어기(ECU), 전기차 인버터/OBC·충전기, 자율주행 레이더·카메라 보드 하드웨어(PCB) 및 전력반도체 회로를 설계합니다.', codingLevel: 'low', codingLabel: '낮음 (시뮬·회로/PCB 툴)', mathLevel: 'mid', mathLabel: '중간 (회로·제어·전력 해석)', bizFit: 'low', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '최상 (학사 활발)', minGpa: 3.4, subjects: '전기회로실험, 전자회로1·2, 전자회로설계, 자동제어, 전기회로', specs: 'OrCAD/Altium PCB 설계, 오실로스코프 실물 검증, HW 캡스톤, 학점 3.4+', tags: ['field', 'aisafe', 'hw', 'bachelor']},
  {id: 'hw-test', domain: 'hw_test', exploreGroup: 'qa_cert', fieldGroup: '8. 자동차 전장 · 방산 · 규격/인증시험', category: '신뢰성·EMC 평가', title: '하드웨어 신뢰성(Reliability) · EMC/전자파 PV 시험평가', companies: '현대모비스(PV검증), LG전자(VS), 한화에어로스페이스, LIG넥스원, 삼성전자 DX', summary: '전장·방산·산업 전자보드의 극한 환경(온습도/진동) 및 전자파(EMI/EMC) 시험을 계측기로 직접 수행하고 규격 적합성을 검증합니다.', codingLevel: 'low', codingLabel: '낮음 (계측 자동화 기초)', mathLevel: 'low', mathLabel: '낮음 (규격 기준선·dB/주파수 판독)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '상', minGpa: 3.4, subjects: '전기회로실험, 전자회로1·2, 전자기1·2, 초고주파공학, 안테나공학', specs: '오실로스코프/스펙트럼분석기 활용, HW 캡스톤, 규격 문서화, 학점 3.4+', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'hw', 'bachelor']},
  {id: 'hw-cert', domain: 'hw_test', exploreGroup: 'qa_cert', fieldGroup: '8. 자동차 전장 · 방산 · 규격/인증시험', category: '공인 시험·규격인증', title: '전자·전장 규격/인증시험 엔지니어 (KC · CE · FCC · UL · EMC)', companies: '한국기계전기전자시험연구원(KTC), 한국산업기술시험원(KTL), KTR, UL Korea, TÜV Rheinland', summary: '국내외 전자·전장·의료·배터리 제품이 KC/CE/FCC 안전·전자파 규격을 통과하는지 공인 시험·심사하고 해외 인증 컨설팅을 수행합니다.', codingLevel: 'low', codingLabel: '거의 없음 (시험 절차·규격 문서)', mathLevel: 'low', mathLabel: '매우 낮음 (측정값 vs 국제규격 대조)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (공공/외국계 워라밸 최강)', minGpa: 3.1, subjects: '전기회로실험, 전자회로1·2, 전자기1·2, 초고주파공학, 안테나공학', specs: '전기·무선설비·품질경영기사 우대, 영문 규격 독해(토익/OPIc), 깔끔한 보고서 역량', tags: ['nocode', 'lowmath', 'hum', 'field', 'aisafe', 'hw', 'biz', 'bachelor']},
  {id: 'hw-cert-cra', domain: 'hw_test', exploreGroup: 'qa_cert', fieldGroup: '8. 자동차 전장 · 방산 · 규격/인증시험', category: 'EU CRA·해외규격인증', title: '글로벌 제품인증 · EU CRA 규제 대응 엔지니어', companies: 'KTC, KTL, 한국표준협회(KSA 해외인증지원센터), UL Korea, TÜV Rheinland, 국내 수출 제조사', summary: '2027-12-11 EU CRA(사이버복원력법) 전면 시행과 2027-01 국표원 해외인증지원센터(KSA) 발족에 맞춰 CE·CRA·ISO·IEC 적합성 평가, 기술문서(TCF) 심사 및 해외 규제 대응을 수행합니다.', codingLevel: 'low', codingLabel: '거의 없음 (규격 해석·적합성 기술문서)', mathLevel: 'low', mathLabel: '매우 낮음 (국제규격·체크리스트 대조)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (2027~2030 규제 슈퍼사이클)', minGpa: 3.1, subjects: '전기회로실험, 전자회로1·2, 통신이론, 데이터통신, 경영학', specs: '영문 규격 독해(OPIc IH/토익 850+), ISO·품질경영·정보통신/전기기사, KnowTBT·KSA 교육, 기술문서화 역량', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'hw', 'biz', 'bachelor']},
  {id: 'def-rf', domain: 'hw_test', exploreGroup: 'dev_rd', fieldGroup: '8. 자동차 전장 · 방산 · 규격/인증시험', category: '방산·우주 RF/레이더', title: '방산 · 항공우주 RF/안테나 · 레이더 · 위성통신 HW', companies: '한화시스템, LIG넥스원, 한국항공우주산업(KAI), 쎄트렉아이, RFHIC', summary: '능동위상배열(AESA) 레이더, 위성통신 송수신기(TRM), 전자전 안테나 및 초고주파(RF) 모듈을 개발·시험합니다.', codingLevel: 'low', codingLabel: '낮음 (HFSS/ADS 전자기 시뮬)', mathLevel: 'high', mathLabel: '높음 (전자기학·복소임피던스·RF 수식)', bizFit: 'low', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '중상 (연구실 인턴 유리)', minGpa: 3.5, subjects: '전자기1·2, 초고주파공학, 안테나공학, 통신이론, 전자회로1·2', specs: 'VNA·스펙트럼분석기 측정, RF/EMC/레이더 학부연구생, 학점 3.5+', tags: ['nocode', 'field', 'aisafe', 'hw']},
  {id: 'def-sys', domain: 'hw_test', exploreGroup: 'biz_pm', fieldGroup: '8. 자동차 전장 · 방산 · 규격/인증시험', category: '체계종합·IPS/MRO', title: '방산 · 항공 체계종합 · 종합군수지원(IPS) · 사업관리', companies: '한화에어로스페이스, 한화시스템, LIG넥스원, 한국항공우주산업(KAI), 대한항공(항공우주)', summary: '복합 무기체계·위성·항공전자 장비의 시스템 통합(SE), 시험평가, 신뢰도(RCM/FMECA) 문서화 및 군·정부 고객 협업을 관리합니다.', codingLevel: 'low', codingLabel: '거의 없음 (시스템 공학·문서·조율)', mathLevel: 'low', mathLabel: '매우 낮음 (신뢰도 지표·일정/체계 관리)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (문과성향 공대생 블루오션)', minGpa: 3.3, subjects: '확률및통계, 자동제어, 전기회로, 전자기1, 경영학', specs: '학점 3.3+, OPIc IM3~IH, 품질/전기기사, 제안서·문서화·협업 프로젝트 경험', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'hw', 'biz', 'bachelor']},

  // 9. 전력망 · 중전기 · 에너지 공기업 (3)
  {id: 'power-eq', domain: 'hw_test', exploreGroup: 'equip_field', fieldGroup: '9. 전력망 · 중전기 · 에너지 공기업', category: '중전기·전력기기', title: '중전기 전력기기 · 전력전자(변압기·HVDC·ESS) 시험/해외기술', companies: 'HD현대일렉트릭, 효성중공업, LS일렉트릭, 일진전기', summary: '2029~2030 납품 풀가동 중인 AI 데이터센터·북미 전력망용 초고압 변압기, HVDC, 개폐기, 배전반, ESS 전력변환장치(PCS) 시험·품질 및 글로벌 기술지원을 담당합니다.', codingLevel: 'low', codingLabel: '낮음 (전력시험·규격·도면)', mathLevel: 'mid', mathLabel: '중간 (전기회로·전력계산)', bizFit: 'mid', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '최상 (학사 주력·북미 슈퍼사이클)', minGpa: 3.3, subjects: '전기회로, 전자기1·2, 자동제어, 전기회로실험', specs: '전기기사(강력 추천), 학점 3.3+, OPIc IM3~IH, 전력·절연·시퀀스 이해', tags: ['nocode', 'field', 'aisafe', 'hw', 'bachelor']},
  {id: 'power-idc-tse', domain: 'fae', exploreGroup: 'biz_fae', fieldGroup: '9. 전력망 · 중전기 · 에너지 공기업', category: 'AI전력기기 TSE·PM', title: 'AI 데이터센터 전력기기 TSE · 프로젝트 수행 엔지니어', companies: 'HD현대일렉트릭, 효성중공업, LS일렉트릭, 일진전기', summary: '북미·유럽 AI 데이터센터 및 HVDC 송배전 프로젝트의 기술입찰(RFP), 스펙 제안(TSE), 수주 후 납기·현장시운전 프로젝트 수행(PM)을 총괄합니다.', codingLevel: 'low', codingLabel: '거의 없음 (기술입찰·스펙 제안·일정관리)', mathLevel: 'low', mathLabel: '낮음 (전력 용량·견적·규격 대조)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (판교·마포·안양 오피스·2029~2030 호황)', minGpa: 3.2, subjects: '전기회로, 전자기1, 자동제어, 전기회로실험, 경영학, 경제학', specs: '비즈니스 영어(OPIc IH~AL), 전기기사 우대, 기술 제안서·협업 PM 경험, 전력망·AI IDC 동향 이해', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'hw', 'biz', 'bachelor']},
  {id: 'power-pub', domain: 'public', exploreGroup: 'ict_pub', fieldGroup: '9. 전력망 · 중전기 · 에너지 공기업', category: '전력계통·발전 공기업', title: '송변전 · 배전 · 발전소 공기업 전기직', companies: '한국전력공사(KEPCO), 한국수력원자력, 한국전력기술, 남동·중부·서부·남부·동서발전', summary: '국가 전력계통 보호·변전소/송전선로 운영·발전 설비 제어 및 신재생 계통 연계를 담당하는 대표 정년 안정 직군입니다.', codingLevel: 'low', codingLabel: '거의 없음 (계통 보호·설비)', mathLevel: 'mid', mathLabel: '중간 (전기기사·공기업 필기 계산)', bizFit: 'mid', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '최상 (블라인드 공채)', minGpa: 3.0, subjects: '전기회로, 전자기1·2, 자동제어, 확률및통계', specs: '전기기사(필수급), 한국사 1급, 토익 850+, 공기업 NCS + 전공 필기', tags: ['nocode', 'field', 'aisafe', 'hw', 'biz', 'bachelor']},

  // 10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI (6)
  {id: 'telco-net', domain: 'ict', exploreGroup: 'ict_pub', fieldGroup: '10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI', category: '통신망·광전송·IDC', title: '이동통신 네트워크(RAN·코어) · 광전송 · IDC 인프라', companies: 'SK텔레콤, KT, kt p&m, LG유플러스, SK브로드밴드', summary: '5G/6G 무선기지국(RAN), 코어망, 초고속 광전송망 및 AI 데이터센터(IDC) 전력·통신 설비를 구축하고 품질 최적화합니다.', codingLevel: 'low', codingLabel: '낮음 (스크립트·네트워크 CLI)', mathLevel: 'low', mathLabel: '낮음 (네트워크 구조·품질 지표)', bizFit: 'mid', workStyle: 'field', aiRisk: '매우 낮음', bachelorFriendly: '상 (정보통신 전공 강점)', minGpa: 3.3, subjects: '신호및시스템, 통신이론, 차세대이동통신, 디지털통신시스템, 무선통신공학, 광전자공학', specs: '정보통신기사/무선설비기사/CCNA, 학점 3.3+, OPIc IM3+, RF·광통신 이해', tags: ['nocode', 'lowmath', 'field', 'aisafe', 'ict', 'bachelor']},
  {id: 'broadcast-tech', domain: 'ict', exploreGroup: 'ict_pub', fieldGroup: '10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI', category: '방송·미디어 송출', title: '지상파·미디어 방송기술직 · RF 송신 · 스튜디오 인프라', companies: 'KBS, MBC, SBS, EBS, KT스카이라이프, CJ ENM', summary: '방송국 RF 송신소/중계소, UHD·IP 기반 스튜디오 방송장비, 음향·영상 전송망을 설계·운영하는 안정적 전문 직군입니다.', codingLevel: 'low', codingLabel: '거의 없음 (방송·RF 장비)', mathLevel: 'low', mathLabel: '낮음 (방송장비 운용·규격)', bizFit: 'high', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '상 (무선·통신기사 강점)', minGpa: 3.2, subjects: '신호및시스템, 통신이론, 무선통신공학, 디지털통신시스템, 초고주파공학', specs: '무선설비기사·방송통신기사·정보통신기사, 한국어/토익, 미디어·RF 이해', tags: ['nocode', 'lowmath', 'hum', 'field', 'aisafe', 'ict', 'biz']},
  {id: 'ict-sec', domain: 'ict', exploreGroup: 'ict_pub', fieldGroup: '10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI', category: '정보보안·OT 보안', title: '정보보안 · OT/제조망 보안 · 보안 컨설팅/관제', companies: 'SK쉴더스, 안랩, 이글루코퍼레이션, 삼성SDS, SFA반도체(정보보안), 국가보안기술연구소', summary: '기업 클라우드·네트워크 및 반도체 스마트팩토리(OT) 설비의 보안 취약점을 진단하고 거버넌스·컨설팅·관제를 수행합니다.', codingLevel: 'mid', codingLabel: '중간 (리눅스·스크립트·프로토콜)', mathLevel: 'low', mathLabel: '매우 낮음 (네트워크·정책·취약점 분석)', bizFit: 'mid', workStyle: 'desk', aiRisk: '낮음', bachelorFriendly: '상', minGpa: 3.3, subjects: '통신이론, 디지털통신시스템, 데이터통신, 컴퓨터네트워크', specs: '정보보안기사, 네트워크관리사, 리눅스/패킷 분석(Wireshark) 실습', tags: ['lowmath', 'aisafe', 'ict']},
  {id: 'ict-infra', domain: 'ict', exploreGroup: 'ict_pub', fieldGroup: '10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI', category: '클라우드·시스템 인프라', title: '클라우드 · 서버 · 데이터센터 시스템/네트워크 엔지니어', companies: '삼성SDS, LG CNS, 현대오토에버, 네이버클라우드, KT Cloud, 한화시스템 ICT', summary: '대규모 데이터센터와 클라우드 환경의 네트워크 아키텍처, 서버/가상화 인프라를 설계하고 무중단 운영(SRE)합니다.', codingLevel: 'mid', codingLabel: '중간 (리눅스·IaC·파이썬)', mathLevel: 'low', mathLabel: '매우 낮음 (시스템·네트워크 아키텍처)', bizFit: 'mid', workStyle: 'desk', aiRisk: '낮음', bachelorFriendly: '최상 (학사 대규모)', minGpa: 3.3, subjects: '컴퓨터구조론, 데이터통신, 컴퓨터네트워크, 차세대이동통신', specs: 'AWS/Kubernetes 자격, 정보처리기사/CCNA, 리눅스·네트워크 트러블슈팅', tags: ['lowmath', 'aisafe', 'ict', 'bachelor']},
  {id: 'embedded', domain: 'sw', exploreGroup: 'dev_rd', fieldGroup: '10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI', category: '임베디드·전장/BMS SW', title: '임베디드 / 펌웨어(FW) / BMS · 로봇 제어 SW 개발', companies: '현대모비스, 현대오토에버, LG전자(VS), LG에너지솔루션(BMS), 두산로보틱스', summary: '자동차 제어기, 배터리 관리시스템(BMS), 로봇 MCU의 실시간 펌웨어와 AUTOSAR/RTOS 제어 SW를 개발합니다.', codingLevel: 'high', codingLabel: '높음 (C/C++, RTOS, 리눅스)', mathLevel: 'mid', mathLabel: '중간 (알고리즘·제어 로직)', bizFit: 'low', workStyle: 'desk', aiRisk: '낮음', bachelorFriendly: '최상 (학사 수요 높음)', minGpa: 3.4, subjects: 'C프로그래밍및실습, 고급C프로그래밍및실습, 데이터구조론, 컴퓨터구조론, 임베디드시스템, 마이크로컴퓨터실험', specs: '임베디드 경진대회, STM32/CAN/RTOS 프로젝트, GitHub 코드 포트폴리오', tags: ['sw', 'aisafe', 'bachelor']},
  {id: 'vision-ai', domain: 'sw', exploreGroup: 'dev_rd', fieldGroup: '10. 통신 · 방송 · 보안 · 클라우드 · 임베디드 · AI', category: '산업 AI·신호처리', title: '산업 머신비전 AI · 설비 예지보전 · 신호처리 알고리즘', companies: 'LG이노텍, 세메스(Vision), 포스코DX, 삼성SDS, 네이버/카카오', summary: '제조 라인 카메라 결함 검출, 설비 이상탐지(PHM), 레이더/통신 신호처리 AI 알고리즘을 개발·운영합니다.', codingLevel: 'mid', codingLabel: '중상 (파이썬·PyTorch·OpenCV)', mathLevel: 'high', mathLabel: '높음 (선형대수·확률·최적화·신호처리)', bizFit: 'low', workStyle: 'desk', aiRisk: '중간', bachelorFriendly: '중상', minGpa: 3.5, subjects: '인공지능, 영상처리, 디지털신호처리, 신호및시스템, 확률및통계', specs: '파이썬/OpenCV·PyTorch 프로젝트, 데이콘(DACON) 입상, 연구실 인턴십', tags: ['sw', 'ict']},

  // 11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공 (6)
  {id: 'fae', domain: 'fae', exploreGroup: 'biz_fae', fieldGroup: '11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공', category: '외국계/국내 FAE', title: '아날로그 · 계측 · 반도체 FAE (Field Applications Eng.)', companies: '텍사스인스트루먼트(TI), 키사이트, 안리쓰, 인피니언, 로데슈바르츠, ADI, 엔비디아', summary: '고객사 R&D 엔지니어에게 회로·계측기·반도체 솔루션을 제안하고 보드 디버깅·측정 기술 이슈를 해결하는 고급 기술소통직입니다.', codingLevel: 'low', codingLabel: '낮음 (회로/계측 원리 이해)', mathLevel: 'low', mathLabel: '낮음 (데이터시트·회로/스펙 해석)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '상 (영어+소통+회로 최강)', minGpa: 3.3, subjects: '전기회로, 전기회로실험, 전자회로1·2, 고급물리전자, 초고주파공학', specs: '비즈니스 영어(OPIc IH~AL), 오실로스코프 디버깅 경험, 발표·고객 설득력', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'biz']},
  {id: 'tse', domain: 'fae', exploreGroup: 'biz_fae', fieldGroup: '11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공', category: 'B2B 기술영업·마케팅', title: '이공계 B2B 기술영업 / 글로벌 기술마케팅 (TSE · Sales Eng.)', companies: '텍사스인스트루먼트(TSE), 키사이트, 인피니언, LS일렉트릭·HD현대일렉트릭 해외영업, 세메스·원익IPS·삼성디스플레이 영업', summary: '글로벌 고객사를 발굴해 자사 반도체·장비·전력기기의 기술 스펙 채택(Design-In)을 이끌고 견적·공급 협상을 담당합니다.', codingLevel: 'low', codingLabel: '거의 없음 (기술 스펙 소통)', mathLevel: 'low', mathLabel: '매우 낮음 (사칙·원가·견적·스펙 비교)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (문과성향 공대생 1티어)', minGpa: 3.2, subjects: '전기회로, 전자회로1, 디스플레이공학, 경영학, 경제학', specs: '비즈니스 영어(OPIc IH~AL), 기술 프로젝트 발표·설득 경험, 산업 동향 이해', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'biz', 'bachelor']},
  {id: 'biz-scm', domain: 'fae', exploreGroup: 'biz_pm', fieldGroup: '11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공', category: '기술구매·SCM·조달', title: '반도체·전장 기술구매 / 글로벌 소싱(SCM) · 협력사 관리', companies: '삼성전자(DS·DX 구매팀), SK하이닉스(구매), 현대모비스(부품구매), LG이노텍, 세메스, 한화시스템', summary: '반도체 소재·부품·장비 및 전자부품의 기술 스펙을 이해한 상태에서 원가 분석, 글로벌 공급사 발굴·단가 협상 및 공급망(SCM) 리스크를 관리합니다.', codingLevel: 'low', codingLabel: '거의 없음 (엑셀·ERP·원가분석)', mathLevel: 'low', mathLabel: '매우 낮음 (원가·환율·수량 비율 계산)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '최상 (공대 출신 문과직군 희소)', minGpa: 3.2, subjects: '경영학, 경제학, 전기회로, 확률및통계, 디스플레이공학', specs: '비즈니스 영어(OPIc IH~AL), 엑셀·ADsP, 협상/조율 경험, 반도체 밸류체인 이해', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'semi', 'biz', 'bachelor']},
  {id: 'biz-pm', domain: 'fae', exploreGroup: 'biz_pm', fieldGroup: '11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공', category: '상품·기술기획/PM', title: '전자·반도체 상품기획 / R&D 기술기획 · 프로젝트 관리(PM)', companies: '삼성전자(MX·DS 상품기획), SK하이닉스(제품기획), LG전자, 현대모비스, 한화시스템, LS일렉트릭', summary: '시장·고객 요구사항을 분석해 차세대 반도체·전장·디바이스의 제품 스펙 로드맵을 기획하고 개발·품질·영업 부서 간 일정과 이슈를 총괄 조율합니다.', codingLevel: 'low', codingLabel: '거의 없음 (문서·로드맵·데이터 요약)', mathLevel: 'low', mathLabel: '매우 낮음 (시장지표·일정·예산 관리)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '상 (기획·발표형 공대생 최적)', minGpa: 3.3, subjects: '경영학, 경제학, 전기회로, 신호및시스템, 차세대이동통신', specs: 'OPIc IH~AL, ADsP, 팀 프로젝트 PM/리더십 사례, 산업·시장 분석 리포트', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'biz', 'bachelor']},
  {id: 'pub-tech', domain: 'public', exploreGroup: 'ict_pub', fieldGroup: '11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공', category: '공무원·통신공기업·특허', title: '기술직 공무원(통신·전기) · 공기업 통신직 · 변리사/특허', companies: '과기정통부/지자체(방송통신·전기직), 코레일·한국공항공사·LX, 특허청·특허법인', summary: '국가 통신·전파·철도·항공 인프라를 관리하는 기술직 공무원·공사 또는 전자/반도체 특허 명세·심사 전문가로 진출합니다.', codingLevel: 'low', codingLabel: '거의 없음 (전공 이론·법규)', mathLevel: 'low', mathLabel: '낮음 (자격/필기 기초 계산·법규)', bizFit: 'high', workStyle: 'people', aiRisk: '대체 불가', bachelorFriendly: '상 (자격·필기·문서 기반)', minGpa: 3.0, subjects: '통신이론, 디지털통신시스템, 무선통신공학, 전자기1·2, 전자회로1', specs: '무선설비기사/정보통신기사/전기기사, 공채 필기 또는 특허명세서/변리사 트랙', tags: ['nocode', 'lowmath', 'hum', 'aisafe', 'biz', 'ict']},
  {id: 'gov-rd', domain: 'semi_fab', exploreGroup: 'dev_rd', fieldGroup: '11. 솔루션 FAE · B2B 기술영업 · 기술구매(SCM) · 기획/PM · 공공', category: '국책연구원·대학원 R&D', title: '국책·출연연 연구직 (ETRI·ADD·KIST·KERI) / 석·박사 R&D', companies: '한국전자통신연구원(ETRI), 국방과학연구소(ADD), KIST, 한국전기연구원(KERI), 나노종합기술원', summary: '차세대 반도체·광학·국방 레이더·전력망·6G 원천 기술을 선행 연구합니다. 학사 연구원 진입 또는 자대·상위 대학원 진학 트랙입니다.', codingLevel: 'mid', codingLabel: '중간 (실험·시뮬·논문)', mathLevel: 'high', mathLabel: '높음 (전공 심화·논문 수식)', bizFit: 'low', workStyle: 'field', aiRisk: '대체 불가', bachelorFriendly: '중 (석·박사 또는 학부인턴)', minGpa: 3.6, subjects: '고급물리전자, 기초광학및실험, 광전자공학, 전자기1·2, 초고주파공학', specs: 'AI융합전자연구실인턴십1·2, 학회/논문 참여, 높은 학점(3.6+)', tags: ['aisafe', 'semi', 'hw', 'biz']},
];

export const EXPLORE_TRACKS_2ND: ExploreTrack[] = [
  {
    id: 'biz_fae',
    title: '🤝 B2B 기술영업(TSE) · 솔루션 FAE',
    tagline: '공대 지식 + 문과 소통력 최강 조합 (서울/판교 근무 · 고연봉)',
    mathScore: 1,
    codingScore: 1,
    peopleScore: 5,
    dayInLife: [
      '오전: 고객사 R&D 엔지니어 미팅 — 반도체 칩/계측기 스펙 제안 및 견적 조율',
      '오후: 고객 보드 측정 이슈를 데이터시트·오실로스코프로 확인 후 본사 기술팀과 연결',
      '마무리: 영문 기술 제안서(PPT)·이슈 리포트 정리 및 글로벌 본사 화상 브리핑',
    ],
    fitIf: "사람 만나 설명·설득하는 게 재밌고, 수식 유도보다 '제품이 어디에 쓰이는지' 큰 그림과 서울 오피스 워라밸을 선호할 때",
    avoidIf: '낯선 고객사 미팅·영어 발표·매출/채택(Design-In) 목표 압박이 부담스러울 때',
    tryMission2nd: "① 2월 SEMICON Korea 2027(무료 사전등록) 가서 TI·키사이트·ASML 부스 현직자 2명에게 '학사 신입 TSE/FAE 하루 일과' 질문하기 ② 2-1 균형교양 '경영학' 수강 신청",
    keyCompanies: 'TI, 키사이트, 안리쓰, 인피니언, ADI, HD현대일렉트릭, 효성중공업, LS일렉트릭, 한화세미텍, 세메스/원익 해외영업',
    linkedJobIds: ['tse', 'fae', 'power-idc-tse'],
  },
  {
    id: 'biz_pm',
    title: '📋 기술구매(SCM) · 상품/기술기획 · 방산 체계/IPS',
    tagline: '수학·코딩 부담 최저! 공대 학사 희소성으로 뚫는 기획·조율·협상직',
    mathScore: 1,
    codingScore: 1,
    peopleScore: 5,
    dayInLife: [
      '오전: 반도체 소부장/전장 부품 공급사 단가·납기 비교 분석 및 협업 부서 일정 점검',
      '오후: 개발·품질·영업팀 회의 주관, 제품 스펙 변경 및 리스크 대응안 합의',
      '마무리: 경영진/고객 보고용 기획서·제안서·원가 시뮬레이션 문서 완성',
    ],
    fitIf: '문서 구조화, 일정 관리, 협상, 시장/산업 뉴스 분석에 흥미가 있고 복잡한 물리·미적분 계산은 피하고 싶을 때',
    avoidIf: '직접 장비나 회로를 만지며 손으로 고치는 실물 엔지니어링을 원할 때',
    tryMission2nd: "① 반도체/전력 산업 뉴스 1편 골라 '수혜 소부장 3곳 + 이유 5줄' 정리해보기 ② ADsP 52회(2027-02-27)로 비전공/문과형 데이터 감각 첫 자격 확보",
    keyCompanies: '삼성전자(구매·기획), SK하이닉스(구매·제품기획), 현대모비스, 한화시스템(IPS), LIG넥스원',
    linkedJobIds: ['biz-scm', 'biz-pm', 'def-sys'],
  },
  {
    id: 'qa_cert',
    title: '🛡️ 고객품질(CQE) · 규격/인증시험(KTC/KTL) · 신뢰성 평가',
    tagline: '규격·데이터·논리로 불량 원인을 설득하는 안정형·고워라밸 트랙',
    mathScore: 2,
    codingScore: 1,
    peopleScore: 4,
    dayInLife: [
      '오전: 전장/반도체 제품 환경·EMC 시험 결과와 국제규격(KC/CE/AEC-Q) 기준 대조',
      '오후: 불량/이슈 발생 시 원인분석(8D 리포트) 정리 및 고객사·내부 공정팀 협의',
      '마무리: 공인 시험성적서 발급 또는 고객사 품질 감사(Audit) 대응 자료 준비',
    ],
    fitIf: '꼼꼼한 체크리스트·규정 해석·논리적 보고서 작성에 강점이 있고, 방진복 교대 없는 연구소/시험원 환경을 선호할 때',
    avoidIf: '반복적인 시험 절차 준수나 꼼꼼한 문서/감사 대응이 지루하게 느껴질 때',
    tryMission2nd: "① 2-2 전기회로실험 때 오실로스코프 측정 오차 원인을 '현상→가설→검증→결론' 1페이지로 써보기 ② 한국반도체아카데미 무료 온라인 '불량분석/품질' 강의 맛보기",
    keyCompanies: '삼성전자/SK하이닉스(CQE), 현대모비스(PV/EMC), KTC, KTL, KSA(해외인증지원센터), UL Korea, TÜV',
    linkedJobIds: ['biz-cqe', 'hw-cert', 'hw-cert-cra', 'hw-test', 'pkg-qa', 'semi-eval'],
  },
  {
    id: 'equip_field',
    title: '🔧 외국계·국내 반도체 장비 CS/FSE · 설비·전력 현장',
    tagline: '코딩 0% · 수식 낮음 · 압도적 연봉 & AI 대체 불가능한 실물 전문가',
    mathScore: 2,
    codingScore: 1,
    peopleScore: 4,
    dayInLife: [
      '오전: 고객사 팹(삼성/SK) 장비 상태 로그 확인 및 고객 엔지니어와 이슈 브리핑',
      '오후: 영문 매뉴얼 기반으로 광학·진공·전원 모듈 점검 및 고장 원인(RCA) 해결',
      '마무리: 교대 인계 리포트 작성 및 글로벌 본사 기술지원팀과 케이스 공유',
    ],
    fitIf: '책상 앞 수식보다 실물 기계·장비를 직접 고치고 해결할 때 쾌감을 느끼며, 외국계 고연봉·영어 소통에 도전하고 싶을 때',
    avoidIf: '방진복 착용, 교대근무(외국계 일부), 현장 체력 소모가 절대적으로 싫을 때',
    tryMission2nd: '① SEMICON Korea 2027에서 ASML·AMAT·Lam·TEL 장비 실물 모형 직접 구경 ② KANC(수원) 오픈팹/대학생 무료 장비교육 공고 알림 구독',
    keyCompanies: 'ASML, AMAT, 램리서치, TEL, KLA, 세메스, 원익IPS, 한미반도체, 한화세미텍, 효성중공업, 삼성전자 설비',
    linkedJobIds: ['semi-cs', 'equip-dom', 'semi-equip', 'semi-infra', 'power-eq'],
  },
  {
    id: 'semi_mfg',
    title: '💎 반도체 공정/후공정 · 배터리/전자부품 생산기술',
    tagline: '학사 채용 TO 최대 규모! 수율 데이터와 공정을 다루는 제조 코어',
    mathScore: 3,
    codingScore: 1,
    peopleScore: 3,
    dayInLife: [
      '오전: 전날 양산 웨이퍼/배터리 수율 데이터(JMP/Spotfire/엑셀) 확인 및 이상 로트 포착',
      '오후: 공정 조건(온도·압력·시간) 변경 테스트 진행 및 설비/품질팀과 개선 협의',
      '마무리: 수율 개선 보고서 작성 및 다음 주 공정 레시피 최적화 계획 수립',
    ],
    fitIf: '삼성·SK·LG 등 대기업 학사 대규모 채용의 가장 넓은 문을 노리며, 엑셀/통계 그래프 해석과 공정 원리에 관심이 있을 때',
    avoidIf: '2~3학년 물리전자·반도체공학 이론이나 제조 양산 라인 압박이 너무 버거울 때',
    tryMission2nd: "① 한국반도체아카데미 무료 온라인 '반도체 8대 공정' 수강 완료해보기 ② 2-1 기초전자물리 & 전기회로 수업에서 흥미도 자가 체크",
    keyCompanies: '삼성전자 DS, SK하이닉스, DB하이텍, 앰코, LG에너지솔루션, LG이노텍, 삼성전기',
    linkedJobIds: ['semi-process', 'semi-pkg', 'semi-test', 'disp-proc', 'mfg-qa'],
  },
  {
    id: 'ict_pub',
    title: '🏛️ 공기업(한전·방송) · 통신망/IDC · 기술직 공무원/특허',
    tagline: '자격증+필기 중심 정년 안정 · 블라인드 채용 · 문과형 법규/규정 강점',
    mathScore: 2,
    codingScore: 1,
    peopleScore: 3,
    dayInLife: [
      '오전: 변전소·통신국사·방송 송출 장비 모니터링 및 시설 점검 일정 관리',
      '오후: 협력사 공사/유지보수 감독, 공공 행정 문서·안전 규정·민원/기술 심사 처리',
      '마무리: 정시 퇴근 기반 워라밸 유지 (교대·순환근무 부서는 별도)',
    ],
    fitIf: '사기업 실적 압박보다 정년 보장·워라밸·명확한 자격증/필기 시험 루트(블라인드)가 체질에 맞을 때',
    avoidIf: '지방 순환근무가 어렵거나 사기업 고연봉·글로벌 커리어 성장을 원할 때',
    tryMission2nd: '① 2027 방학 중 한국사능력검정시험(한능검) 1급 먼저 취득 검토 ② 3학년(2028) 산업기사 · 4학년(2029) 전기/무선설비기사 타임라인 체크',
    keyCompanies: '한국전력(KEPCO), 한수원, KBS/MBC/SBS, SKT/KT, 과기정통부, 특허법인',
    linkedJobIds: ['power-pub', 'broadcast-tech', 'telco-net', 'pub-tech', 'ict-sec', 'ict-infra'],
  },
];

export const VALUE_CHAIN_COMPANIES: ValueChainCompany[] = [
  {id: 'vc-asml', stage: '외국계 장비 5대장', company: 'ASML Korea', tier: '글로벌 독점(EUV)', products: 'EUV/DUV 노광장비', roles: 'CS 엔지니어, 기술영업, 공급망(SCM)', mathLoad: '낮음', english: '매우 높음', location: '화성·평택·이천·청주', careerNote: '코딩 0% + 최상위 연봉. 영어 회화 + 광학/HW 이해 + 고객 소통력이 핵심.'},
  {id: 'vc-amat', stage: '외국계 장비 5대장', company: 'AMAT Korea', tier: '장비 매출 세계 1위', products: '증착(CVD/PVD)·식각·CMP·검사', roles: 'FSE(필드서비스), 공정지원, 영업/SCM', mathLoad: '낮음', english: '높음', location: '화성·평택·이천·분당', careerNote: '학사 신입 FSE 채용이 활발하며 장비군 폭이 가장 넓음.'},
  {id: 'vc-lam', stage: '외국계 장비 5대장', company: '램리서치코리아', tier: '식각 장비 세계 1위', products: '플라즈마 식각(Etch)·증착(ALD)', roles: 'FSE, 고객지원, 자재/구매', mathLoad: '낮음', english: '높음', location: '용인·화성·이천·청주', careerNote: 'Job Café·대학생 행사 활발. 학사 신입 FSE 정기 공채 운영.'},
  {id: 'vc-tel', stage: '외국계 장비 5대장', company: '도쿄일렉트론(TEL)', tier: '글로벌 장비 TOP 4', products: '코터/디벨로퍼·식각·세정·증착', roles: 'FE(필드), PE(공정), 영업지원', mathLoad: '낮음', english: '중상(일본어 우대)', location: '화성·평택·이천·청주', careerNote: '국내 학사 채용 규모가 크고 교육 체계·안정성이 우수.'},
  {id: 'vc-kla', stage: '외국계 장비 5대장', company: 'KLA Korea', tier: '계측·검사 세계 1위', products: '웨이퍼 광학검사·계측(Metrology)', roles: 'CS(서비스), AE(어플리케이션)', mathLoad: '중간', english: '높음', location: '화성·평택·이천·동탄', careerNote: '광학·계측 전공과 직결. 수율 분석·고객 소통 비중이 높음.'},

  {id: 'vc-ti', stage: '계측·아날로그 FAE', company: '텍사스인스트루먼트(TI)', tier: '아날로그 칩 1위', products: '아날로그·전력관리(PMIC)·임베디드 칩', roles: 'TSE(기술영업), FAE(필드응용)', mathLoad: '낮음', english: '매우 높음', location: '서울 삼성역', careerNote: '문과성향 공대생의 드림 잡. 신입 로테이션 프로그램(TSE/FAE) 운영.'},
  {id: 'vc-keysight', stage: '계측·아날로그 FAE', company: '키사이트코리아', tier: '전자계측기 세계 1위', products: '오실로스코프·VNA·신호발생기', roles: 'FAE, 기술영업(SE), 교정/서비스', mathLoad: '낮음', english: '높음', location: '서울 여의도/수도권', careerNote: '2학년 전기회로실험에서 만지는 계측기 최강자. 서울 근무·최상급 워라밸.'},
  {id: 'vc-anritsu', stage: '계측·아날로그 FAE', company: '안리쓰코리아', tier: '통신·광 계측 강자', products: '5G/6G RF·광통신 계측장비', roles: 'FAE, 기술영업, 기술지원', mathLoad: '낮음', english: '높음', location: '서울/수도권', careerNote: '세종대 학과 취업게시판 연계 채용 이력이 있는 실전 타겟 외국계.'},
  {id: 'vc-rs', stage: '계측·아날로그 FAE', company: '로데슈바르즈코리아', tier: '독일 RF/EMC 계측 1티어', products: '스펙트럼분석기·EMC 시험시스템', roles: 'FAE, 기술영업, 서비스', mathLoad: '낮음', english: '높음', location: '서울 영등포/판교', careerNote: '전장·방산 EMC 계측 수요 지속. 독일계 안정적 워라밸.'},
  {id: 'vc-infineon', stage: '계측·아날로그 FAE', company: '인피니언코리아', tier: '전장·전력반도체 1위', products: '차량용 MCU·SiC/GaN 전력반도체', roles: 'FAE, 기술영업, 품질(CQE)', mathLoad: '낮음', english: '높음', location: '서울 강남/판교', careerNote: '전장·전력 반도체 글로벌 1위. 영어+소통형 공대 학사 선호.'},
  {id: 'vc-adi', stage: '계측·아날로그 FAE', company: '아나로그디바이스(ADI)', tier: '고정밀 아날로그 리더', products: '고속 ADC/DAC·센서·전력 칩', roles: 'FAE, 기술영업, 필드 마케팅', mathLoad: '낮음', english: '높음', location: '서울 강남', careerNote: 'TI와 함께 아날로그 FAE/TSE 양대 산맥. 학부 회로 기초+소통력 중요.'},

  {id: 'vc-semes', stage: '국내 소부장 1티어', company: '세메스(SEMES)', tier: '국내 1위 장비사', products: '세정·식각·OHT 물류·후공정 장비', roles: 'CS, 설비/전장, 기술구매, 영업', mathLoad: '낮음', english: '보통', location: '천안·화성·평택', careerNote: '삼성전자 자회사. 국내 장비사 중 최대 채용 규모와 체계.'},
  {id: 'vc-wonik', stage: '국내 소부장 1티어', company: '원익IPS', tier: '국내 증착 대표', products: 'PECVD·ALD 증착·열처리 장비', roles: 'CS/Fab Tech, 품질, 기술영업, 구매', mathLoad: '낮음', english: '보통', location: '평택·화성·이천', careerNote: '학사 신입 CS·품질·구매 직군 채용이 꾸준한 핵심 소부장.'},
  {id: 'vc-hanmi', stage: '국내 소부장 1티어', company: '한미반도체', tier: 'HBM TC본더 1위', products: 'HBM용 TC 본더·비전플레이스먼트', roles: 'CS, 해외기술영업, 품질, 구매', mathLoad: '낮음', english: '중상(해외고객)', location: '인천 주안(수도권)', careerNote: 'AI HBM 본딩 핵심 수혜주. 인천 수도권 근무 및 글로벌 고객 대응.'},
  {id: 'vc-hanwhasemitech', stage: '국내 소부장 1티어', company: '한화세미텍', tier: 'HBM TC본더·하이브리드본더 (구 한화정밀기계)', products: 'HBM용 TC본더·하이브리드본더·어드밴스드 패키징 장비', roles: 'B2B 기술영업(OPIc IH), 글로벌 CS(OPIc IM2), QA(품질), 양산구매(SCM)', mathLoad: '낮음', english: '높음(영업 IH / CS IM2)', location: '판교(본사/R&D)·창원', careerNote: '구 한화정밀기계에서 사명 변경 후 어드밴스드 패키징·HBM 본더 슈퍼사이클 진입. 채용전제형 인턴(B2B영업 OPIc IH·글로벌CS IM2·QA·양산구매) 실전 기준 주목.'},
  {id: 'vc-hpsp', stage: '국내 소부장 1티어', company: 'HPSP', tier: '고압수소어닐링 독점', products: '선단공정 고압수소 어닐링 장비', roles: 'CS, 공정지원, 기술영업, 품질', mathLoad: '낮음', english: '중상', location: '화성 동탄', careerNote: '글로벌 파운드리·메모리 독점 공급 고수익 강소 장비사.'},
  {id: 'vc-park', stage: '국내 소부장 1티어', company: '파크시스템스', tier: '원자현미경(AFM) 세계 1위', products: '반도체 계측용 원자현미경(AFM)', roles: '글로벌 AE/CS, 기술영업, 품질', mathLoad: '낮음', english: '높음', location: '수원 광교', careerNote: '수원 광교 위치·글로벌 매출 비중 높아 문과형 해외기술영업/AE에 최적.'},
  {id: 'vc-psk', stage: '국내 소부장 1티어', company: '피에스케이(PSK)', tier: 'PR Strip 세계 1위', products: '포토레지스트 제거(Strip)·건식세정', roles: 'CS, 품질, 기술영업, SCM', mathLoad: '낮음', english: '보통', location: '화성·평택', careerNote: '전공정 핵심 장비 글로벌 1위. 재무 안정성과 처우 우수.'},
  {id: 'vc-leeno', stage: '국내 소부장 1티어', company: '리노공업', tier: '테스트 소켓 글로벌 톱', products: '반도체 검사 핀·IC 테스트 소켓', roles: '품질보증, 기술영업, 생산관리', mathLoad: '낮음', english: '보통', location: '부산·수도권 영업', careerNote: '영업이익률 40%대 초우량 소부장. 후공정 테스트 핵심.'},

  {id: 'vc-samsung', stage: '종합반도체·OSAT', company: '삼성전자 DS', tier: '글로벌 메모리 1위', products: 'DRAM·NAND·파운드리·패키징', roles: '공정/설비기술, CQE(품질), 기술구매, 영업마케팅', mathLoad: '중간(구매/CQE 낮음)', english: '보통~높음', location: '기흥·화성·평택·천안', careerNote: '학사 최대 채용 규모. 공정/설비 외에도 품질·구매·영업마케팅 문호가 넓음.'},
  {id: 'vc-hynix', stage: '종합반도체·OSAT', company: 'SK하이닉스', tier: 'HBM 글로벌 1위', products: 'HBM·DRAM·NAND', roles: '양산기술, 품질(QA/CQE), 구매, 제품기획', mathLoad: '중간(품질/구매 낮음)', english: '보통~높음', location: '이천·청주·분당', careerNote: '청년 Hy-Five 직무교육 연계 우수. 분당 캠퍼스엔 기획/영업/구매 조직.'},
  {id: 'vc-db', stage: '종합반도체·OSAT', company: 'DB하이텍', tier: '아날로그 파운드리', products: '전력반도체(BCDMOS)·DDI·센서', roles: '단위공정, CQE, 기술영업(B2B)', mathLoad: '낮음~중간', english: '보통~높음', location: '부천·음성·강남(영업)', careerNote: '수도권(부천/강남) 근무 강점. 해외 팹리스 대상 기술영업·CQE 활발.'},
  {id: 'vc-amkor', stage: '종합반도체·OSAT', company: '앰코테크놀로지코리아', tier: '글로벌 OSAT 2위', products: '어드밴스드 패키징·테스트', roles: 'CQE(고객품질), 공정, 고객영업(CSM)', mathLoad: '낮음', english: '높음(글로벌 고객)', location: '인천 송도·광주', careerNote: '인천 송도 대규모 캠퍼스. 글로벌 팹리스 고객 대응 CQE·CSM 직무 풍부.'},
  {id: 'vc-innotek', stage: '종합반도체·OSAT', company: 'LG이노텍', tier: '광학·FCBGA 기판 리더', products: '카메라모듈·반도체기판·전장부품', roles: '생산기술, 품질(QA/CQE), 기술구매, 영업', mathLoad: '낮음', english: '보통~높음', location: '마곡(서울)·파주·구미', careerNote: '서울 마곡 본사/R&D. 광학·기판 품질/구매/B2B영업 직군 활발.'},
  {id: 'vc-semco', stage: '종합반도체·OSAT', company: '삼성전기', tier: 'AI 서버용 MLCC·FC-BGA 리더', products: 'AI 서버용 고용량 MLCC·FC-BGA 반도체 기판·전장 카메라모듈', roles: '생산기술, 고객품질(CQE), 기술구매(SCM), B2B 기술영업', mathLoad: '낮음', english: '보통~높음', location: '수원(본사/연구소)·세종·부산', careerNote: '전통 가전 둔화를 넘어 AI 서버용 초고용량 MLCC·FC-BGA 기판 슈퍼사이클 진입. 수원 캠퍼스 기반 CQE·구매·기술영업 학사 친화.'},

  {id: 'vc-mobis', stage: '전장·방산·전력·인증', company: '현대모비스', tier: '글로벌 전장 부품사', products: '전동화·자율주행·램프·제어기', roles: 'PV/EMC 신뢰성, 부품구매(SCM), 품질(CQE)', mathLoad: '낮음', english: '보통', location: '용인 마북·의왕·역삼', careerNote: '방진복·교대 없는 수도권 연구소/본사. 구매·품질·신뢰성 모두 학사 친화.'},
  {id: 'vc-hanwha', stage: '전장·방산·전력·인증', company: '한화시스템', tier: '방산전자·위성 1티어', products: 'AESA 레이더·전술통신·전자광학', roles: '체계종합, IPS/ILS, 품질보증, 구매', mathLoad: '낮음(체계/IPS)', english: '보통~높음', location: '판교·용인·구미', careerNote: '방산 특성상 수학 깊은 개발 외에도 IPS·품질·체계관리 문서/협업 직무가 큼.'},
  {id: 'vc-hd', stage: '전장·방산·전력·인증', company: 'HD현대일렉트릭', tier: '초고압 변압기 슈퍼사이클', products: '초고압 변압기·차단기·배전반·AI IDC 전력솔루션', roles: '해외기술영업(TSE), 프로젝트 수행(PM), 품질/시험', mathLoad: '낮음', english: '높음(북미/중동)', location: '판교(영업/PM)·울산', careerNote: '2029~2030 북미 AI 데이터센터 전력망 납품 풀가동. 판교 오피스 기반 해외기술영업·프로젝트 수행(PM) 신입 채용 확대.'},
  {id: 'vc-hyosung', stage: '전장·방산·전력·인증', company: '효성중공업', tier: 'HVDC·초고압 변압기 슈퍼사이클', products: 'HVDC·초고압 변압기·차단기·STATCOM', roles: '해외기술영업(TSE), 프로젝트 수행(PM), 품질(QA), 기술구매(SCM)', mathLoad: '낮음', english: '높음(북미/유럽)', location: '서울 마포(본사)·창원', careerNote: '북미·유럽 HVDC 및 AI 데이터센터 초고압 변압기 수주잔고 역대급(2029~2030 풀가동). 마포 본사 기반 기술영업·PM·품질·구매 핵심 타겟.'},
  {id: 'vc-ls', stage: '전장·방산·전력·인증', company: 'LS일렉트릭', tier: '전력·배전·자동화 국내 1위', products: 'AI IDC 배전반·초고압 변압기·PLC·스마트그리드', roles: 'B2B 기술영업, 프로젝트 PM, 품질, 구매', mathLoad: '낮음', english: '중상(북미 확대)', location: '안양(수도권)·청주', careerNote: '2027 북미 AI 데이터센터 배전반·전력기기 수주 급증. 안양 R&D/본사 접근성 최상, 공대 출신 기술영업·PM·구매 채용 지속.'},
  {id: 'vc-iljin', stage: '전장·방산·전력·인증', company: '일진전기', tier: '초고압 변압기·전선 성장주', products: '초고압 변압기·초고압 케이블·차단기', roles: 'B2B 기술영업, 프로젝트 관리(PM), 품질/시험, 구매', mathLoad: '낮음', english: '중상(북미 수출)', location: '서울 마곡(본사)·화성·홍성', careerNote: '북미 전력망 교체·AI 데이터센터 증설 직접 수혜. 서울 마곡 오피스 기반 해외기술영업·PM·품질 직무 진입 유리.'},
  {id: 'vc-ktc', stage: '전장·방산·전력·인증', company: 'KTC · KTL (공인시험원)', tier: '국가 공인 시험·EU CRA 해외인증', products: 'KC·CE·EU CRA·EMC·배터리·의료기기 인증', roles: '규격 시험평가, 해외인증·EU CRA 심사/컨설팅', mathLoad: '매우 낮음', english: '보통~높음', location: '군포(수도권)·안산·진주', careerNote: '2027-01 국표원 해외인증지원센터(KSA) 발족 및 2027-12-11 EU CRA 전면 시행으로 해외규격인증 수요 폭증. 코딩·고등수학 없이 규격·계측·문서로 커리어 구축.'},
];

export const COMPANY_COMPARE: CompanyCompare[] = [
  {id: 'cmp-fae', company: 'TI / 키사이트 / 안리쓰', role: '계측·아날로그 FAE / 기술영업(TSE)', badge: '문과형 공대 1티어', salary: '상위~최상위 (기본급 + 인센티브)', location: '서울 (삼성·여의도·판교 핵심)', workEnv: '오피스 + 고객사 미팅 (방진복·교대 없음)', coding: '거의 0% (회로/스펙 소통)', english: '매우 높음 (비즈니스 영어 핵심)', bachelorCut: '학점 3.2+ · OPIc IH~AL · 회로기초 + 소통/발표력', aiSafety: '대체 불가 (0%)', pros: '서울 근무, 최강 워라밸, 수학/코딩 부담 최저, 문과형 소통 강점 극대화', cons: '수시 채용 위주, 높은 영어 및 대인 소통 허들'},
  {id: 'cmp-cqe', company: '삼성·SK·앰코 / KTC·KTL', role: '고객품질(CQE) · 공인 규격인증', badge: '저수학·논리 문서형', salary: '상위~최상위 (대기업/공공 안정)', location: '수도권 (화성·송도·군포·판교)', workEnv: '오피스/시험실 중심 (방진복·교대 없음)', coding: '거의 0% (8D 리포트·기초 통계)', english: '보통~높음 (고객사/국제규격)', bachelorCut: '학점 3.2+ · OPIc IM3~AL · ADsP/품질기사 · 문서화', aiSafety: '대체 불가 (0%)', pros: '고등수학·코딩 없이 논리적 문서화·협업으로 승부, 긴 커리어 수명', cons: '고객 클레임 대응·규격 감사 시즌 스트레스'},
  {id: 'cmp-scm-pm', company: '삼성·SK·모비스·한화', role: '기술구매(SCM) · 상품기획/PM · IPS', badge: '공대 출신 문과직 블루오션', salary: '상위~최상위 (대기업 동일 처우)', location: '서울·판교·수도권 본사/캠퍼스', workEnv: '오피스 중심 (방진복·교대 없음)', coding: '거의 0% (엑셀·기획서·원가분석)', english: '높음 (글로벌 소싱/협업)', bachelorCut: '학점 3.2+ · OPIc IH~AL · 경영/경제 교양 · 프로젝트 리딩', aiSafety: '대체 불가 (0%)', pros: '공대 졸업장+문과 역량 결합 시 문과 지원자 대비 압도적 희소성', cons: '채용 인원(TO)이 공정/설비 대비 적어 직무 스토리 차별화 필수'},
  {id: 'cmp-asml', company: 'ASML Korea', role: 'CS 엔지니어 (노광장비)', badge: '외국계 장비 1티어', salary: '최상위 (초봉+수당·인센 매우 높음)', location: '화성·평택·이천·청주 (고객사 Fab)', workEnv: '방진복 · 교대근무(Shift) 있음 · 수평적 외국계', coding: '거의 0% (전용 GUI 진단툴)', english: '매우 높음 (영문 매뉴얼·영어면접)', bachelorCut: '학점 3.3+ · OPIc IH~AL · 광학/HW 트러블슈팅', aiSafety: '대체 불가 (0%)', pros: '학사 우대, 압도적 연봉/복지, 글로벌 커리어, 코딩/수학 부담 낮음', cons: '교대근무·방진복 체력 부담, 높은 영어 소통 허들'},
  {id: 'cmp-samsung-pe', company: '삼성전자 DS', role: '공정기술 (Process Eng.)', badge: '국내 반도체 1티어', salary: '최상위 (기본급 + PS/PI)', location: '기흥 · 화성 · 평택 (수도권 남부)', workEnv: '사무실+팹 병행 (비교대, 필요시 방진복)', coding: '매우 낮음 (엑셀·Spotfire·JMP)', english: '보통 (OPIc IH / 토스 AL)', bachelorCut: '학점 3.5+ · OPIc IH · 반도체공정실습 · GSAT', aiSafety: '매우 안전', pros: '학사 대규모 채용, 주간 근무(비교대), 수도권 통근 가능', cons: 'GSAT 경쟁 치열, 전공 물리/공정 이론 면접 비중 높음'},
  {id: 'cmp-samsung-eq', company: '삼성전자 DS', role: '설비기술 (Equipment Eng.)', badge: '학사 대규모 채용', salary: '최상위 (공정기술과 동일 처우)', location: '기흥 · 화성 · 평택', workEnv: '팹 현장 비중 높음 · 방진복 · 긴급 대응', coding: '거의 0% (설비 하드웨어 중심)', english: '낮음~보통 (OPIc IM3~IH)', bachelorCut: '학점 3.3+ · 전기/전자회로 · 계측/설비 실습 · GSAT', aiSafety: '대체 불가', pros: '공정기술 대비 수학/서류 진입장벽 현실적, 학사 채용 TO 매우 큼', cons: '팹 현장 체류 시간 길고 긴급 트러블 대응 스트레스'},
  {id: 'cmp-hynix', company: 'SK하이닉스', role: '양산기술 / 공정기술', badge: 'HBM 글로벌 1위', salary: '최상위 (기본급 + 강력한 PS)', location: '경기 이천 · 충북 청주', workEnv: '사무실+팹 병행 · 기숙사/셔틀 최상', coding: '매우 낮음 (수율·통계 데이터 툴)', english: '보통 (OPIc IM3~IH)', bachelorCut: '학점 3.5+ · SKCT · 반도체공정실습 / 청년 Hy-Five', aiSafety: '매우 안전', pros: 'HBM 호황 수혜, 기숙사·복지 최상급, 학사 친화 채용', cons: '서울에서 거리 있음(이천/청주 기숙사·자취)'},
  {id: 'cmp-amat', company: 'AMAT / 램리서치', role: 'FSE (반도체 장비 현장)', badge: '글로벌 빅4 장비사', salary: '최상위 (외국계 고연봉 + 주식)', location: '화성 · 평택 · 이천 · 청주', workEnv: '고객사 Fab 상주 · 방진복 · 교대 가능', coding: '거의 0% (증착/식각 장비 HW)', english: '높음 (영문 리포트·면접)', bachelorCut: '학점 3.2+ · 영어 회화 · HW/계측 문제해결 스토리', aiSafety: '대체 불가', pros: '최상위 외국계 커리어, 이직 시장 몸값 매우 높음', cons: '현장 체력 관리 및 영어 실력 필수'},
  {id: 'cmp-lges', company: 'LG에너지솔루션', role: '생산기술 / 품질(QA)', badge: '배터리 글로벌 리더', salary: '상위권 (대기업 + 성과급)', location: '충북 오창 (일부 대전/마곡)', workEnv: '드라이룸/생산라인 + 사무 (방진복 X)', coding: '낮음 (공정 통계·자동화 이해)', english: '보통 (해외 공장 많아 우대)', bachelorCut: '학점 3.4+ · OPIc IM3~IH · 품질/ADsP/현장실습', aiSafety: '매우 안전', pros: '반도체 외 제조 현장 확장, 해외 출장·주재원 기회 풍부', cons: '주력 공장 충북 오창(지방 근무), 업황 사이클'},
  {id: 'cmp-mobis', company: '현대모비스', role: '전장 HW 신뢰성/EMC 평가', badge: '수도권 연구소 강점', salary: '상위권 (현대차그룹 안정 처우)', location: '경기 용인(마북) · 의왕 (수도권)', workEnv: '연구소 시험실 (방진복·교대 없음, 워라밸 최상)', coding: '낮음 (계측기·오실로스코프·EMC 검증)', english: '보통 (OPIc IM3~IH)', bachelorCut: '학점 3.4+ · 전자회로/전기회로실험/전자파 계측 · HW 캡스톤', aiSafety: '매우 안전', pros: '방진복·교대 없는 쾌적한 수도권 연구소 + 실물 전자 직무', cons: '반도체 공정/설비 대비 채용 인원(TO)이 상대적으로 적음'},
];

export const ROADMAP_ITEMS: RoadmapPhase[] = [
  {
    phase: '📘 2학년 (2027 · 전공 입문 · 직무 소거법 탐색 · 기초학점 반등)',
    items: [
      {id: 'r1', text: "2027-1 미이수 '대학영어(2)' + 기초전자물리(MSC 완성) + 전기회로(전필) 최우선 이수 & GPA 3.50+ 궤도 진입"},
      {id: 'r2', text: '겨울방학 SEMICON Korea 2027(2/17~19 코엑스 · 무료사전등록 ~2/5) 참관 + 한국반도체아카데미 무료 온라인 1강으로 직무 적성 체험'},
      {id: 'r3', text: '균형교양 3영역(경영학·경제학 등) → ABEEK 6택2 동시 충족 + 2-2 전기회로실험(실험필수)·기초설계(설계①) 이수'},
      {id: 'r4', text: 'ADsP(52회 2/27 · 53~55회) / 한능검(82회 2/13 · 83~86회) + 영어졸업인증(OPIc IM1+/토익 800+) 선확보 & 6대 직무군 TOP 2 압축'},
    ],
  },
  {
    phase: '📙 3학년 (2028 · 타겟 트랙 집중 · 실무경험/실습 · 어학 공채 갱신)',
    items: [
      {id: 'r5', text: '2028 하반기~겨울 OPIc IH / 토스 AL 취득·갱신 (2년 TTL → 2029~2030 공채 전체 커버 + 영어졸업인증 동시 해결)'},
      {id: 'r6', text: '전자회로1·2, 고급물리전자, 전자기1, 기초광학실험 등 타겟 트랙 핵심 전공 + 비코딩 전필 11과목 완성'},
      {id: 'r7', text: 'KANC/나노종합기술원/IDEC 무료 공정·계측 실습 또는 연구실인턴십1·2(학부연구생) + 요소설계 2과목 배치 확정'},
      {id: 'r8', text: '3학년 해금 자격(품질경영/전기산업기사) 또는 직무 인턴·IPP 현장실습 사전 탐색 + 경험 30초 퀵캡처 누적'},
    ],
  },
  {
    phase: '📕 4학년 (2029 · 캡스톤 완성 · 기사/IPP · 상·하반기 실전 공채)',
    items: [
      {id: 'r9', text: '4-1 전자소자공정실험(개설 확인) 또는 장기현장실습(IPP) 이수 및 실무 트러블슈팅·협업 포트폴리오 완성'},
      {id: 'r10', text: '요소설계 2과목+ 충족 후 캡스톤디자인A/B(설계③) HW 검증·PM/발표 리드 + 4학년 해금 기사 자격 취득'},
      {id: 'r11', text: '단일전공(총130·전필33·전선39) & ABEEK 최종 점검 + STAR 보관함·1-Page CV·AI 모의면접으로 공채 지원'},
    ],
  },
];
