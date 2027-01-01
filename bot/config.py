import os
from datetime import timedelta, timezone
from pathlib import Path

VERSION = "4.0"
KST = timezone(timedelta(hours=9))

BOT_DIR = Path(__file__).resolve().parent
ROOT_DIR = BOT_DIR.parent
OUTPUT_JSON = ROOT_DIR / "web" / "activities.json"
SARAMIN_OUTPUT_JSON = ROOT_DIR / "web" / "saramin_local.json"
ALERT_STATE_FILE = BOT_DIR / ".last_alerted.json"


def load_local_env():
    env_file = BOT_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


load_local_env()
DISCORD_WEBHOOK_URL = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
SARAMIN_ACCESS_KEY = os.environ.get("SARAMIN_ACCESS_KEY", "").strip()

# 2027-01-01 공식 검증 모델 체인 (은퇴 모델 gemini-2.5-*/2.0-*/1.5-* 및 gemini-4-neon 제외)
GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-4-hydrogen",
    "gemini-3.8-flash",
]

# 병렬 실행 및 네트워크 가드레일
MAX_WORKERS = 6
HTTP_CONNECT_TIMEOUT = 6
HTTP_READ_TIMEOUT = 12
POLITE_DELAY_SEC = 0.15

# 명시적 제외 소스 (자동차 특화 KATECH/KIAPI, 워크넷 일반 구인, 민간 크롤링 금지 플랫폼, 폐쇄망 유드림)
EXCLUDED_SOURCES_DOC = (
    "KATECH",
    "KIAPI",
    "Worknet General Jobs",
    "Linkareer",
    "Jasoseol",
    "Catch",
    "Letuin",
    "Sejong U-Dream (login-gated)",
)

# 사람인 Open API (일 500건 한도, 실호출 11회/실행 — 로컬 전용, Public 저장소 노출 금지)
SARAMIN_API_URL = "https://oapi.saramin.co.kr/job-search"
SARAMIN_ATTRIBUTION = "Powered by 취업 사람인"
SARAMIN_ATTRIBUTION_URL = "https://www.saramin.co.kr"

SARAMIN_QUERIES = [
    {"label": "반도체·광학·LCD(215)", "params": {"ind_cd": "215", "sr": "directhire", "sort": "pd", "count": 110}, "category": "반도체/공정", "default_tags": ["사람인API", "반도체/광학"], "max_keep": 16},
    {"label": "전기·전자·제어(201)", "params": {"ind_cd": "201", "sr": "directhire", "sort": "pd", "count": 110}, "category": "장비/현장", "default_tags": ["사람인API", "전기/전자"], "max_keep": 14},
    {"label": "하드웨어·장비(307)", "params": {"ind_cd": "307", "sr": "directhire", "sort": "pd", "count": 110}, "category": "장비/현장", "default_tags": ["사람인API", "HW/장비"], "max_keep": 12},
    {"label": "키워드:반도체 공정", "params": {"keywords": "반도체 공정", "sr": "directhire", "sort": "pd", "count": 60}, "category": "반도체/공정", "default_tags": ["사람인API", "공정직무"], "max_keep": 10},
    {"label": "키워드:FSE", "params": {"keywords": "FSE", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "장비FSE"], "max_keep": 10},
    {"label": "키워드:FAE", "params": {"keywords": "FAE", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "FAE기술영업"], "max_keep": 10},
    {"label": "키워드:기술영업", "params": {"keywords": "반도체 기술영업", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "B2B기술영업"], "max_keep": 10},
    {"label": "키워드:고객품질", "params": {"keywords": "품질보증 CQE", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "고객품질CQE"], "max_keep": 10},
    {"label": "키워드:기술구매", "params": {"keywords": "반도체 구매 SCM", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "기술구매SCM"], "max_keep": 10},
    {"label": "키워드:신뢰성", "params": {"keywords": "신뢰성 인증시험", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "신뢰성/인증"], "max_keep": 10},
    {"label": "키워드:생산기술", "params": {"keywords": "생산기술", "sr": "directhire", "sort": "pd", "count": 60}, "category": "장비/현장", "default_tags": ["사람인API", "생산/품질"], "max_keep": 10},
]

# 세종대 공식 게시판 (학과 3대 + 본교 일반/학사/취업)
SEJONG_BOARDS = [
    {"name": "세종대 홍보/취업", "url": "https://dept.sejong.ac.kr/aixee/intro/premployment.do", "mode": "employment", "limit": 12},
    {"name": "세종대 공학인증공지", "url": "https://dept.sejong.ac.kr/aixee/intro/engineering-accreditation-notice.do", "mode": "accreditation", "limit": 8},
    {"name": "세종대 학과공지", "url": "https://dept.sejong.ac.kr/aixee/board/notice.do", "mode": "notice", "limit": 15},
    {"name": "세종대 본교취업", "url": "https://www.sejong.ac.kr/kor/intro/notice6.do", "mode": "sejong_job", "limit": 10},
    {"name": "세종대 일반공지", "url": "https://www.sejong.ac.kr/kor/intro/notice1.do", "mode": "sejong_general", "limit": 8},
    {"name": "세종대 학사공지", "url": "https://www.sejong.ac.kr/kor/intro/notice3.do", "mode": "sejong_academic", "limit": 8},
]

# 세종대 두드림 공개 비교과 프로그램
DODREAM_BOARDS = [
    {"name": "두드림 취창업", "url": "https://do.sejong.ac.kr/ko/program/career", "tag": "취창업지원", "limit": 8},
    {"name": "두드림 전공역량", "url": "https://do.sejong.ac.kr/ko/program/major", "tag": "전공역량", "limit": 8},
    {"name": "두드림 전체비교과", "url": "https://do.sejong.ac.kr/ko/program/all", "tag": "비교과", "limit": 10},
]

# IDEC (반도체설계교육센터) 실시간 단기강좌
IDEC_BOARDS = [
    {"name": "IDEC 실시간 강좌", "url": "https://www.idec.or.kr/edu/apply/lst2/", "limit": 15},
]
IDEC_ABSENCE_NOTE = "전일 결석 시 8개월 수강 제한"

# 한국나노기술원(KANC, 수원 광교) 오픈팹·반도체 무료 교육 공지
KANC_BOARDS = [
    {"name": "한국나노기술원(KANC) 교육", "url": "https://css.kanc.re.kr/cgnb02/snb05.do", "limit": 12},
]

# 한국반도체아카데미(KSIA) 공개 REST API
KSIA_BASE_URL = "https://academy.ksia.or.kr"
KSIA_LECTURE_API = f"{KSIA_BASE_URL}/dclassapi/lecture/u/retrieveAllPaging"
KSIA_NOTICE_API = f"{KSIA_BASE_URL}/dclassapi/insights/notice/retrieveAllPaging"
KSIA_RECRUIT_API = f"{KSIA_BASE_URL}/dclassapi/insights/recruitInfo/retrieveAllPaging"

# KTL 아카데미 (한국산업기술시험원) 미취업자·오픈 교육 JSON API
KTL_BASE_URL = "https://edu.ktl.re.kr"
KTL_EDU_LIST_API = f"{KTL_BASE_URL}/user/edu/eduList.json"
KTL_CARD_NOTE = "3학년+ 내일배움카드 해금"

# 한국표준협회(KSA) 공개 공지사항 (품질·ISO·취업연계 무료교육)
KSA_NOTICE_URL = "https://www.ksa.or.kr/ksa_kr/5217/subview.do"

# UST 연구 인턴십 & 공지
UST_BASE_URL = "https://www.ust.ac.kr"
UST_BOARDS = [
    {"name": "UST 일반공지", "url": "https://www.ust.ac.kr/bbs/BBSMSTR_000000000757/list.do", "bbs_id": "BBSMSTR_000000000757", "limit": 8},
    {"name": "UST 입학공지", "url": "https://www.ust.ac.kr/bbs/BBSMSTR_000000000793/list.do", "bbs_id": "BBSMSTR_000000000793", "limit": 6},
]
UST_INTERN_GUIDE_URL = "https://www.ust.ac.kr/admission/sub03_02.do"

# 잡알리오 (공공기관 채용정보시스템)
JOBALIO_URL = "https://job.alio.go.kr/recruit.do"

# 미래내일 일경험 (청년일경험 포털)
WORK24_YW_BASE_URL = "https://yw.work24.go.kr"
WORK24_YW_LIST_URL = f"{WORK24_YW_BASE_URL}/d/a/selectWkexPrgmList.do"

SEJONG_JOB_ALLOW_KEYWORDS = [
    "이공계", "현장실습", "서울영커리언스", "반도체", "전자", "공정", "설비", "품질",
    "신뢰성", "엔지니어", "기술", "계측", "연구", "광학", "배터리", "전장", "FSE",
    "FAE", "생산", "제조", "HW", "RF", "장비", "통신", "R&D", "인턴",
    "기술영업", "CQE", "고객품질", "기술구매", "SCM", "규격", "인증", "IPS", "상품기획",
    "학술제", "공모전", "경진대회", "창의설계", "IPP",
    "효성중공업", "한화세미텍", "삼성전기", "일진전기", "HVDC", "변압기", "전력기기",
    "TC본더", "하이브리드본딩", "어드밴스드패키징", "EU CRA", "사이버복원력", "해외인증",
    "KnowTBT", "대학생 첫 경력", "미래내일 일경험",
]

SEJONG_JOB_IGNORE_KEYWORDS = [
    "자주 묻는 질문", "교내 행정인력", "세일즈", "호텔", "외식", "식품", "증권",
    "금융", "보험", "패션", "의류", "서비스 인턴", "마케팅", "홍보", "영업관리",
    "물류센터", "매장", "카페", "교육봉사",
    "디자인본부", "디자인 인턴", "시각디자인", "패션디자인", "인테리어",
    "경리", "회계", "세무", "총무", "비서", "조리", "간호", "사회복지",
]

HARD_SPAM_KEYWORDS = [
    "반도체고", "마이스터고", "특성화고", "직업계고", "고등학생", "고교", "중학생", "초등",
    "신입생 모집", "고입", "수능", "주가", "목표가", "매수", "특징주", "코스피", "코스닥",
    "부동산", "아파트", "영업이익", "실적발표", "컨퍼런스콜", "부고", "인사발령",
    "노조", "파업", "소송", "공매도", "시총", "배당",
    "부정채용", "채용 차별", "인권위 진정", "국정감사",
]

MUST_MATCH_ANY = [
    "대학생", "학부", "청년", "취업", "채용", "신입", "인턴", "현장실습",
    "공정실습", "실습", "아카데미", "부트캠프", "교육생", "수강생", "오픈팹",
    "설명회", "멘토링", "캠퍼스", "박람회", "전시회", "세미콘", "SEMICON",
    "공모전", "경진대회", "장학생", "특강", "세종대",
]

# 25학번 학사/ABEEK 초핵심 키워드 (교내 게시판 ignore 우회 + 최소 가드레일 승격)
CRITICAL_25_SCHOOL_KEYWORDS = [
    ("전자소자설계", 28, "25학번 핵심 요소설계"),
    ("전자소자공정실험", 28, "필수 실험 과목 변동"),
    ("반도체공정실험", 28, "필수 실험 과목 변동"),
    ("기초광학및실험", 26, "필수 실험 과목"),
    ("기초광학실험", 26, "필수 실험 과목"),
    ("기초전자물리", 26, "ABEEK MSC 필수"),
    ("추가 개설", 24, "과목 추가 개설"),
    ("추가개설", 24, "과목 추가 개설"),
    ("폐강", 26, "수강 폐강 주의"),
    ("증원", 24, "수강 인원 증원"),
    ("확약서", 26, "공학인증 필수 제출"),
    ("확약", 24, "공학인증 필수 제출"),
    ("포기서", 26, "공학인증 필수 제출"),
    ("연구실인턴십", 26, "학부 연구실 인턴십"),
    ("연구실 인턴십", 26, "학부 연구실 인턴십"),
    ("안전교육", 22, "연구실/실험 안전교육"),
    ("대학영어", 22, "1학년 미이수 필수"),
    ("캡스톤디자인", 22, "ABEEK 종합설계"),
    ("요소설계", 22, "ABEEK 요소설계"),
    ("기초설계", 22, "ABEEK 기초설계"),
    ("졸업사정", 22, "졸업요건 점검"),
    ("현장실습", 22, "교내 현장실습 안내"),
]

NOTICE_CAREER_KEYWORDS = [
    "반도체", "실습", "인턴", "채용", "취업", "설명회", "특강", "공모전", "경진대회",
    "연구생", "연구실", "산학", "교육", "아카데미", "멘토링", "비교과", "기업",
    "트랙", "현장", "세미나", "박람회", "부트캠프", "장학생", "IPP", "공정실험",
    "전자소자", "실험", "설계", "수강신청", "학사", "공학인증", "졸업요건",
    "캡스톤", "선후수", "광학", "전자물리", "안전", "학술제",
]

ACCRED_KEYWORDS = [
    "확약", "포기서", "수강신청", "설계교과목", "졸업요건", "졸업사정", "2025", "2026", "2027",
    "이수", "변경사항", "창의설계", "추가 개설", "추가개설", "폐강", "증원", "전자소자설계",
    "공정실험", "기초광학", "기초전자물리", "기초설계", "요소설계", "캡스톤", "일반영역",
    "MSC", "선후수", "포트폴리오", "이수체계", "상담",
]

SCHOOL_IGNORE_KEYWORDS = [
    "휴학", "복학", "등록금", "성적열람", "강의평가", "근로장학생",
    "분실물", "셔틀", "주차", "단수", "정전", "식당", "생활관", "예비군", "민방위",
    "강의실 변경", "강의실변경", "시간표 변경", "심리검사", "상담소", "만족도 조사",
    "보안 패치", "웹툰", "교환학생",
]

HARD_OFF_TARGET_SIGNALS = [
    ("장애대학생", -46, "특수자격 대상(장애대학생)"),
    ("장애인 채용", -44, "특수자격 채용"),
    ("장애인 특별", -44, "특수자격 전형"),
    ("장애인 전형", -44, "특수자격 전형"),
    ("(장애인)", -44, "특수자격 전형"),
    ("장애학생", -44, "특수자격 대상"),
    ("고졸 신입", -40, "고졸 제한 전형"),
    ("고졸 채용", -40, "고졸 제한 전형"),
    ("광고 공모전", -40, "광고/마케팅 공모전"),
    ("광고공모전", -40, "광고/마케팅 공모전"),
    ("마케팅 공모전", -38, "마케팅 공모전"),
    ("홍보영상", -36, "영상 제작 공모전"),
    ("동영상 공모전", -36, "영상 제작 공모전"),
    ("영상 공모전", -36, "영상 제작 공모전"),
    ("숏폼", -36, "숏폼 콘텐츠 공모전"),
    ("릴스 공모전", -36, "SNS 콘텐츠 공모전"),
    ("웹툰", -38, "웹툰/창작 공모전"),
    ("웹소설", -38, "문학/창작 공모전"),
    ("네이밍", -36, "네이밍 공모전"),
    ("슬로건", -34, "슬로건 공모전"),
    ("캐릭터 공모전", -38, "디자인 공모전"),
    ("포스터 공모전", -36, "디자인 공모전"),
    ("카드뉴스", -34, "콘텐츠 제작 활동"),
    ("사진 공모전", -38, "사진 공모전"),
    ("수기 공모전", -36, "수기/에세이 공모전"),
    ("에세이 공모전", -36, "에세이 공모전"),
    ("독후감", -38, "일반 교양 공모전"),
    ("글짓기", -38, "일반 문예 공모전"),
    ("뷰티", -38, "비공학 산업"),
    ("패션", -38, "비공학 산업"),
    ("조리", -38, "비공학 분야"),
    ("외식", -38, "비공학 분야"),
    ("호텔", -36, "비공학 분야"),
    ("관광", -36, "비공학 분야"),
    ("간호", -40, "보건/의료 분야"),
    ("사회복지사", -40, "사회복지 분야"),
    ("진료교수", -44, "의료 직군"),
    ("의료요원", -44, "의료 직군"),
    ("요양팀", -40, "요양/복지 분야"),
    ("공무원", -36, "공무원 시험/준비"),
    ("군무원", -34, "군무원 시험/준비"),
    ("9급", -36, "공무원 시험"),
    ("공인중개사", -40, "타 직렬 자격"),
    ("임용", -38, "교원 임용"),
    ("로스쿨", -38, "법학 진로"),
    ("변호사", -38, "법학 진로"),
    ("회계사", -36, "회계/재무 직렬"),
    ("세무사", -36, "세무 직렬"),
]

SOFT_OFF_TARGET_REGEX_SIGNALS = [
    (r"ai\s*광고", -40, "AI 광고(타겟 외)", True),
    (r"생성형\s*ai\s*(영상|광고|마케팅|웹툰|소설)", -38, "생성형 AI 콘텐츠(타겟 외)", True),
    (r"세종시(?!\s*대)|세종특별자치시", -16, "타 지역(세종시)", False),
    (r"세계대학평가|국내\s*\d+위|외국인\s*유학생|유학생\s*취업", -22, "일반 대학 홍보 보도", False),
    (r"업무협약\s*체결|협약\s*체결", -14, "단순 MOU 보도", False),
    (r"게임업계|넥슨코리아|넷마블|크래프톤|엔씨소프트", -20, "게임 산업(타겟 외)", False),
]

BASE_NEGATIVES = "-반도체고 -마이스터고 -특성화고 -고교 -주가 -특징주 -광고공모전 -장애대학생"

SEARCH_QUERIES = [
    {"query": f'(ASML OR 어플라이드머티어리얼즈 OR 램리서치 OR 도쿄일렉트론 OR KLA) (채용 OR 인턴 OR 오픈캠퍼스 OR 설명회 OR FSE) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["외국계장비", "CS/FSE"], "days": 90, "limit": 6},
    {"query": f'(세메스 OR 원익IPS OR 유진테크 OR 주성엔지니어링 OR 한미반도체 OR 한화세미텍 OR HPSP OR 파크시스템스) (채용 OR 인턴 OR 설명회 OR 신입 OR TC본더 OR 하이브리드본딩) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["국내소부장", "설비/패키징"], "days": 75, "limit": 5},
    {"query": f'(삼성전자 OR SK하이닉스 OR DB하이텍) (공정기술 OR 설비기술 OR 양산기술 OR 인턴 OR 채용설명회) {BASE_NEGATIVES}', "category": "반도체/공정", "default_tags": ["반도체공정", "대기업채용"], "days": 45, "limit": 6},
    {"query": f'(삼성전자 OR SK하이닉스 OR 현대모비스 OR HD현대일렉트릭 OR 효성중공업 OR LS일렉트릭 OR 일진전기) (기술영업 OR 기술구매 OR SCM OR 고객품질 OR CQE OR 상품기획 OR HVDC OR 변압기) (채용 OR 인턴 OR 신입) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["문과×공대", "영업/전력/CQE"], "days": 75, "limit": 5},
    {"query": f'("세미콘 코리아" OR "SEMICON Korea" OR "반도체대전") (사전등록 OR 대학생 OR 멘토링 OR 무료) {BASE_NEGATIVES}', "category": "반도체/공정", "default_tags": ["2학년도전", "박람회/멘토링"], "days": 90, "limit": 4},
    {"query": f'("나노종합기술원" OR "한국나노기술원" OR "IDEC" OR "KSIA" OR "반도체 아카데미") (대학생 OR 공정실습 OR 오픈팹 OR 교육생 OR 모집) {BASE_NEGATIVES}', "category": "반도체/공정", "default_tags": ["공정실습", "반도체교육"], "days": 60, "limit": 6},
    {"query": f'("청년 Hy-Five" OR "반도체 부트캠프" OR "첨단산업 인재양성" OR "반도체 전공트랙") (모집 OR 교육생 OR 대학생) {BASE_NEGATIVES}', "category": "반도체/공정", "default_tags": ["국비/연계", "반도체트랙"], "days": 60, "limit": 5},
    {"query": f'(LG에너지솔루션 OR 삼성SDI OR SK온) (생산기술 OR 품질 OR 공정 OR 인턴 OR 아카데미) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["배터리", "생산/품질"], "days": 60, "limit": 5},
    {"query": f'(LG이노텍 OR 삼성전기 OR 대덕전자 OR 심텍) (생산기술 OR 품질 OR 패키징 OR 기판 OR 광학 OR 인턴) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["광학/기판", "제조현장"], "days": 60, "limit": 5},
    {"query": f'(현대모비스 OR "LG전자 VS" OR HL만도 OR 현대케피코) (전장 OR 신뢰성 OR EMC OR 품질 OR 평가 OR 인턴) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["전장/신뢰성", "EMC평가"], "days": 75, "limit": 5},
    {"query": f'(한국기계전기전자시험연구원 OR 한국산업기술시험원 OR KTC OR KTL OR "UL Korea" OR KnowTBT OR "EU CRA") (채용 OR 인턴 OR 시험 OR 해외인증 OR 사이버복원력) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["규격/인증", "EU CRA"], "days": 90, "limit": 4},
    {"query": f'(한화에어로스페이스 OR 한화시스템 OR LIG넥스원 OR 현대로템) (HW OR 신뢰성 OR 품질 OR IPS OR 체계 OR 채용 OR 인턴) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["방산HW", "신뢰성/IPS"], "days": 75, "limit": 5},
    {"query": f'(키사이트 OR 안리쓰 OR 로데슈바르즈 OR 내쇼날인스트루먼트 OR 텍트로닉스) (채용 OR FSE OR FAE OR 계측기 OR 세미나 OR 대학생) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["계측기", "FSE/FAE"], "days": 90, "limit": 4},
    {"query": f'(텍사스인스트루먼트 OR 퀄컴 OR 인피니언 OR 아나로그디바이스 OR ST마이크로) (FAE OR 기술영업 OR TSE OR 인턴 OR 채용 OR 세미나) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["외국계반도체", "FAE/TSE"], "days": 90, "limit": 4},
    {"query": f'"세종대" (반도체 OR 전자 OR 현장실습 OR 산학 OR 취업 OR 인턴 OR 비교과) {BASE_NEGATIVES}', "category": "교내/연구", "default_tags": ["세종대", "교내소식"], "days": 90, "limit": 5},
    {"query": f'"세종대" (AI융합전자 OR 공학인증 OR 캡스톤 OR 연구실 OR 장학생) {BASE_NEGATIVES}', "category": "교내/연구", "default_tags": ["세종대", "학과/연구"], "days": 90, "limit": 4},
    {"query": f'(전자공학 OR 반도체 OR 배터리 OR 스마트팩토리) (대학생 경진대회 OR 아이디어 공모전 OR 학부생 모집) {BASE_NEGATIVES}', "category": "장비/현장", "default_tags": ["경진대회", "대외활동"], "days": 45, "limit": 4},
    {"query": f'("IPP" OR "장기현장실습" OR "직무체험") (반도체 OR 전자 OR 제조 OR 품질 OR 대학생) {BASE_NEGATIVES}', "category": "교내/연구", "default_tags": ["현장실습", "직무체험"], "days": 60, "limit": 4},
    {"query": f'(전기기사 OR ADsP OR 품질경영기사 OR OPIc) (대학생 OR 공대 OR 취업 OR 특강) {BASE_NEGATIVES}', "category": "자격/어학", "default_tags": ["자격/어학", "취업스펙"], "days": 60, "limit": 4},
]

OFFICIAL_PORTALS = [
    # ---------- [2학년 지금 도전 가능: 전시회·무료실습·온라인교육·교내·자격] ----------
    {"id": "off-semicon2027", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "benefitTag": "무료사전등록", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "SEMICON Korea 2027 (코엑스 2.17~19 · 대학생 무료 사전등록 ~2.5 · 현장 3만 원)", "source": "SEMI Korea 공식", "tags": ["2학년필수체험", "무료사전등록", "현직자멘토링"], "deadline": "마감 2027-02-05", "summary": "ASML·AMAT·Lam·TEL·한화세미텍·삼성·SK 등 550+사(2,600부스) 참가. 진로 미결정 2학년이 장비·소부장·기술영업 직무를 현장에서 직접 체감하는 최고의 겨울방학 행사.", "url": "https://www.semiconkorea.org/ko", "match_score": 97, "match_tier": "high", "match_reason": "2학년 겨울방학 무료 참가 가능 — 장비/소부장/기술영업 현직자 탐색 최상위 기회"},
    {"id": "off-kanc", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "benefitTag": "무료 · 수료증", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "한국나노기술원(KANC, 수원 광교) 오픈팹 무료 장비교육 & 대학생 실습", "source": "한국나노기술원 공식", "tags": ["2학년도전", "클린룸무료", "수도권광교"], "deadline": "매월 1일 선착순", "summary": "서울/세종대에서 통학 가능한 수원 광교 클린룸에서 무료 오픈팹 장비교육 및 대학생 반도체 실습을 수시 운영합니다.", "url": "https://css.kanc.re.kr/cgnb02/snb05.do", "match_score": 96, "match_tier": "high", "match_reason": "수도권(수원 광교) 무료 클린룸 실습 — 소수정예라 월초 공지 즉시 확인 필수"},
    {"id": "off-ksia", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "benefitTag": "무료 · 수료증", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "한국반도체아카데미(KSIA) — 무료 온라인 이론(즉시 수강) & 실습", "source": "KSIA 공식", "tags": ["2학년도전", "무료온라인", "수료증"], "deadline": "상시 즉시수강", "summary": "2학년도 선발 없이 즉시 들을 수 있는 무료 온라인 반도체 입문·공정·불량분석 강의와 오프라인 실무 교육 제공.", "url": "https://academy.ksia.or.kr/", "match_score": 95, "match_tier": "high", "match_reason": "2학년 방학에 돈·자격 제한 없이 바로 수료증을 쌓고 적성을 확인하는 최우선 과정"},
    {"id": "off-nnfc", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "benefitTag": "국비/무료", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "나노종합기술원(NNFC) 반도체 공정실습 & 전문인력양성 교육", "source": "나노종합기술원 공식", "tags": ["클린룸체험", "코딩없음", "국비/무료"], "deadline": "상시/방학 모집", "summary": "방진복을 입고 실제 8대 반도체 공정을 체험하는 최고의 현장 스펙입니다.", "url": "https://www.nnfc.re.kr/", "match_score": 96, "match_tier": "high", "match_reason": "비코딩·반도체 현장 직무(공정/설비/장비CS/CQE) 지원 시 자소서 1순위 핵심 실습"},
    {"id": "off-idec", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "benefitTag": "수료증", "noticeNote": IDEC_ABSENCE_NOTE, "sourceGroup": "official_portal", "category": "반도체/공정", "title": "IDEC (반도체설계교육센터) 대학생 실무 단기 강좌", "source": "IDEC 공식", "tags": ["2학년도전", "소자/공정", "수료증"], "deadline": "매월 개설", "summary": "반도체 공정, 소자, 테스트, 신뢰성 관련 단기 강좌가 매월 열립니다.", "url": "https://www.idec.or.kr/edu/apply/lst2/", "match_score": 92, "match_tier": "high", "match_reason": "2~3학년 때 미리 수료증 쌓기 가장 좋은 공신력 높은 반도체 교육 기관"},
    {"id": "off-dodream", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "campus_must", "benefitTag": "교내장학/마일리지", "sourceGroup": "official_portal", "category": "교내/연구", "title": "세종대학교 비교과 통합관리시스템 (두드림)", "source": "세종대 공식", "tags": ["2학년도전", "교내핵심", "현직자멘토링"], "deadline": "학기 중 상시", "summary": "세종대 기업 현직자 특강, 장기 현장실습(IPP), 취업 동아리, 비교과 장학금 신청 포털입니다.", "url": "https://do.sejong.ac.kr/", "match_score": 93, "match_tier": "high", "match_reason": "세종대 재학생 전용 비교과·현직자 멘토링·IPP 공식 접수처"},
    {"id": "off-opic", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "sourceGroup": "official_portal", "category": "자격/어학", "title": "OPIc / ADsP(데이터분석준전문가) 공식 접수 사이트", "source": "어학/자격 공식", "tags": ["2학년도전", "비코딩스펙", "졸업인증"], "deadline": "매월/분기 시험", "summary": "영어 회화(OPIc — 세종대 영어졸업인증 영구 면제)와 2학년 즉시 응시 가능한 ADsP 공식 시험 안내처입니다.", "url": "https://www.opic.or.kr/", "match_score": 92, "match_tier": "high", "match_reason": "2학년 즉시 취득 가능한 ADsP + 영어졸업인증 선확보(공채용 갱신은 3학년 말)"},
    {"id": "off-linkareer", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "sourceGroup": "official_portal", "category": "교내/연구", "title": "링커리어 — 대학생 서포터즈·공모전·체험형 인턴 모아보기", "source": "링커리어 공식", "tags": ["2학년도전", "대외활동", "공모전"], "deadline": "상시 갱신", "summary": "2~3학년 시기 기업 서포터즈, 직무체험, 이공계 기획/아이디어 공모전 탐색용 포털입니다.", "url": "https://linkareer.com/list/intern", "match_score": 84, "match_tier": "high", "match_reason": "문과×공대형 기획·마케팅·기술홍보 대외활동 및 직무체험 발굴에 유용"},
    {"id": "off-work24", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "open_2nd", "benefitTag": "정부수당/국비", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "고용24 · 미래내일 일경험 — 청년 인턴/프로젝트 · 국비 반도체 교육", "source": "고용노동부 공식", "tags": ["2학년도전", "미래내일일경험", "국비지원"], "deadline": "상시 모집", "summary": "고용노동부 미래내일 일경험, 첨단산업 직무 아카데미, 청년 취업지원 통합 포털입니다.", "url": "https://yw.work24.go.kr/main.do", "match_score": 86, "match_tier": "high", "match_reason": "방학 중 정부지원 일경험 및 무료 첨단산업 실습 프로그램 탐색용"},
    {"id": "off-ust", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "public_intern", "benefitTag": "연구수당", "sourceGroup": "official_portal", "category": "교내/연구", "title": "UST (과학기술연합대학원대학교) 하계·동계 연구 인턴십", "source": "UST 공식", "tags": ["출연연인턴", "방학연구실", "연구수당"], "deadline": "하계(4~5월)·동계(10~11월)", "summary": "KIST·ETRI·기계연 등 정부출연연구소에서 방학 중 연구실 실무 경험을 쌓는 학부생 연구 인턴십 공식 포털입니다.", "url": "https://intern.ust.ac.kr/", "match_score": 90, "match_tier": "high", "match_reason": "출연연 장비·계측·신뢰성 실무 체험 및 연구수당 지원 기회"},
    {"id": "off-jobalio", "source_type": "official", "stage_fit": "now_2nd", "eligibilityTag": "public_intern", "benefitTag": "공기업체험인턴", "sourceGroup": "official_portal", "category": "장비/현장", "title": "잡알리오 (공공기관 채용정보시스템) — 체험형 청년인턴 · 신입 공채", "source": "기획재정부 알리오", "tags": ["공기업인턴", "출연연채용", "전기/전자"], "deadline": "상시 갱신", "summary": "한전·코트라·KTC·KTL·출연연 등 공공기관 체험형 청년인턴 및 신입 공채 통합 공식 포털입니다.", "url": "https://job.alio.go.kr/recruit.do", "match_score": 88, "match_tier": "high", "match_reason": "공기업 체험형 청년인턴 및 시험인증·전력 공공기관 JD 확인용"},

    # ---------- [미래 타겟 채용관: JD 역산 스캐너 & 3~4학년 실전 지원처] ----------
    {"id": "off-ti", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "텍사스인스트루먼트(TI) Korea 공식 채용관 (TSE 기술영업 · FAE)", "source": "TI 공식", "tags": ["문과×공대1티어", "TSE/FAE", "삼성역"], "deadline": "상시/신입트랙", "summary": "아날로그 반도체 1위 TI 코리아의 기술영업(TSE) 및 Field Applications Engineer(FAE) 채용 포털입니다.", "url": "https://careers.ti.com/", "match_score": 95, "match_tier": "high", "match_reason": "저수학·비코딩 + 문과 소통 강점 극대화 서울 근무 1순위 타겟"},
    {"id": "off-keysight", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "키사이트테크놀로지스 코리아 공식 채용관 (계측기 FAE/SE)", "source": "키사이트 공식", "tags": ["글로벌계측기1위", "FAE/기술영업", "서울/수도권"], "deadline": "상시 채용", "summary": "오실로스코프·네트워크분석기 세계 1위 키사이트의 FAE·기술영업(SE)·서비스 채용 포털입니다.", "url": "https://jobs.keysight.com/", "match_score": 94, "match_tier": "high", "match_reason": "계측기 이해 + 고객 소통 역량으로 진입하는 서울 근무 최상급 외국계"},
    {"id": "off-anritsu", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "안리쓰(Anritsu) 코리아 공식 채용 안내 (RF/광 계측 FAE)", "source": "안리쓰 공식", "tags": ["통신/광계측", "FAE/기술영업", "외국계"], "deadline": "수시 채용", "summary": "통신·광·전자 계측기 전문 외국계 안리쓰 코리아의 FAE·기술지원 채용 안내처입니다.", "url": "https://www.anritsu.com/ko-KR", "match_score": 91, "match_tier": "high", "match_reason": "계측기 실무·고객 기술지원(FAE) 중심의 저수학 외국계 트랙"},
    {"id": "off-ktc", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "KTC · KTL · KSA 해외인증지원센터(KnowTBT) 공식 안내 (KC/CE/EU CRA 규격인증)", "source": "KTC/KSA 공식", "tags": ["저수학/규격", "EU CRA", "해외인증"], "deadline": "상·하반기/수시", "summary": "2027-01 국표원 해외인증지원센터 발족 및 2027-12-11 EU CRA 전면 시행에 맞춘 전자·전장·배터리 규격 시험·해외인증 심사 포털입니다.", "url": "https://www.ktc.re.kr/", "match_score": 91, "match_tier": "high", "match_reason": "고등수학·코딩 없이 규격·계측·기술문서 역량으로 성장하는 2027~2030 인증 슈퍼사이클 트랙"},
    {"id": "off-hd-ls", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "HD현대일렉트릭 · 효성중공업 · LS일렉트릭 · 일진전기 (HVDC·AI전력기기 TSE/PM)", "source": "전력기기 공식", "tags": ["해외기술영업", "HVDC/변압기", "수도권오피스"], "deadline": "상·하반기/수시", "summary": "2029~2030 납품 풀가동 AI 데이터센터·HVDC 전력기기 슈퍼사이클 기업의 B2B 해외기술영업(TSE), 프로젝트 수행(PM), 품질/구매 채용 포털입니다.", "url": "https://www.ls-electric.com/", "match_score": 91, "match_tier": "high", "match_reason": "판교·마포·안양·마곡 오피스 기반 문과×공대 해외기술영업·PM 핵심 유망 트랙"},
    {"id": "off-asml", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "ASML Korea 공식 채용관 (CS 엔지니어 / SCM / 오픈캠퍼스)", "source": "ASML 공식", "tags": ["외국계장비", "CS엔지니어", "코딩없음"], "deadline": "상시 채용", "summary": "세계 1위 노광장비 기업 ASML의 현장 CS 엔지니어, 공급망(SCM) 및 대학생 프로그램 공식 채용관입니다.", "url": "https://www.asml.com/en/careers", "match_score": 97, "match_tier": "high", "match_reason": "코딩 0% + 저수학 + 최상위 연봉 + 글로벌 커리어 1순위 장비사"},
    {"id": "off-amat", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "어플라이드머티어리얼즈(AMAT) Korea 공식 채용관", "source": "AMAT 공식", "tags": ["외국계장비", "FSE현장", "학사환영"], "deadline": "상시 채용", "summary": "글로벌 1위 반도체 장비사 AMAT의 Field Service Engineer(FSE), 영업/SCM 및 인턴 채용관입니다.", "url": "https://careers.appliedmaterials.com/", "match_score": 95, "match_tier": "high", "match_reason": "ASML과 함께 반드시 노려볼 최상위 외국계 반도체 장비 현장/고객지원 직무"},
    {"id": "off-lam", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "램리서치(Lam Research) Korea 공식 채용관", "source": "램리서치 공식", "tags": ["외국계장비", "식각/증착FSE", "학사신입"], "deadline": "수시/상시 채용", "summary": "식각·증착 글로벌 핵심 장비사 램리서치의 FSE 신입 및 Job Café 안내 포털입니다.", "url": "https://www.lamresearch.com/careers/", "match_score": 94, "match_tier": "high", "match_reason": "학사 신입 FSE 정기 채용 및 대학생 행사가 활발한 톱티어 장비사"},
    {"id": "off-tel", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "도쿄일렉트론코리아(TEL) 공식 채용관", "source": "TEL 공식", "tags": ["외국계장비", "FE/PE엔지니어", "학사공채"], "deadline": "상·하반기/수시", "summary": "글로벌 반도체 장비 톱4 TEL 코리아의 필드(FE)·공정(PE)·영업지원 채용 포털입니다.", "url": "https://tel.recruiter.co.kr/", "match_score": 93, "match_tier": "high", "match_reason": "국내 팹 전역에서 FE·PE 학사 채용 규모가 큰 안정적 장비 기업"},
    {"id": "off-kla", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "KLA Korea 공식 채용관 (계측·검사 장비 CS/Application)", "source": "KLA 공식", "tags": ["외국계장비", "광학계측", "CS/AE"], "deadline": "상시 채용", "summary": "웨이퍼 검사·광학 계측 세계 1위 KLA 코리아의 서비스·어플리케이션 엔지니어 채용관입니다.", "url": "https://www.kla.com/careers/locations/korea", "match_score": 93, "match_tier": "high", "match_reason": "광학·계측 전공 지식을 살려 고객 수율 지원 CS/AE로 진입하기 최적"},
    {"id": "off-semes", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "세메스(SEMES) 공식 채용관 (삼성 계열 국내 1위 장비사)", "source": "세메스 공식", "tags": ["국내장비1위", "CS/구매/영업", "학사채용"], "deadline": "상·하반기 공채", "summary": "세정·식각·이송 등 삼성 계열 국내 최대 반도체 장비사 세메스 공식 포털입니다.", "url": "https://www.semes.com/", "match_score": 90, "match_tier": "high", "match_reason": "반도체 설비·CS뿐 아니라 기술구매·영업 직군까지 문호가 넓은 국내 1위 장비사"},
    {"id": "off-wonik", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "원익IPS 공식 채용관 (증착/식각 장비 CS · 품질 · 구매)", "source": "원익IPS 공식", "tags": ["반도체소부장", "CS/품질/구매", "그룹공채"], "deadline": "공채/수시 채용", "summary": "ALD/CVD 증착 장비 대표 기업 원익IPS의 CS·품질·기술영업·구매 채용 포털입니다.", "url": "https://wonik.recruiter.co.kr/", "match_score": 88, "match_tier": "high", "match_reason": "평택/화성 기반 학사 신입 CS·품질·구매 채용 문호가 넓은 핵심 소부장"},
    {"id": "off-samsung", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "삼성 커리어스 (DS 공정·설비·CQE·기술구매·영업마케팅)", "source": "삼성 공식 채용관", "tags": ["대기업공채", "학사대규모", "인턴/공채"], "deadline": "상·하반기 공채", "summary": "삼성전자 반도체(DS) 공정·설비기술·품질(CQE)·구매·영업마케팅 신입·인턴 공식 공고 사이트입니다.", "url": "https://www.samsungcareers.com/", "match_score": 96, "match_tier": "high", "match_reason": "학사 대규모 채용 — 공정/설비 외 CQE·구매·영업마케팅 트랙 동시 보유"},
    {"id": "off-hynix", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "SK하이닉스 공식 채용관 (양산·품질·구매·청년 Hy-Five)", "source": "SK하이닉스 공식", "tags": ["반도체현장", "품질/구매", "청년하이파이브"], "deadline": "상시/수시 모집", "summary": "SK하이닉스 신입·인턴 및 반도체 직무 교육(청년 Hy-Five) 공식 포털입니다.", "url": "https://career.skhynix.com/", "match_score": 95, "match_tier": "high", "match_reason": "양산·품질·구매·제품기획 채용 및 청년 Hy-Five 직무 교육 기회 풍부"},
    {"id": "off-dbhitek", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "DB하이텍 공식 채용관 (파운드리 공정 · CQE · B2B 기술영업)", "source": "DB그룹 공식", "tags": ["파운드리", "CQE/기술영업", "수도권부천"], "deadline": "공채/수시 채용", "summary": "아날로그·전력반도체 파운드리 DB하이텍의 단위공정·고객품질(CQE)·기술영업 채용 포털입니다.", "url": "https://dbgroup.recruiter.co.kr/", "match_score": 89, "match_tier": "high", "match_reason": "수도권(부천/강남) 근무 강점 + 해외 팹리스 대상 기술영업·CQE 활발"},
    {"id": "off-lg", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "LG커리어스 (LG엔솔·LG이노텍·LG전자 생산/품질/구매/영업)", "source": "LG 공식 채용관", "tags": ["배터리/전장", "품질/구매", "수시채용"], "deadline": "수시 채용", "summary": "배터리·전장·광학부품 생산기술, 품질관리(CQE), 기술구매, B2B 영업 직무 공식 포털입니다.", "url": "https://careers.lg.com/", "match_score": 90, "match_tier": "high", "match_reason": "반도체 외 배터리·광학·전장 품질/구매/영업으로 선택지 확장"},
    {"id": "off-lginnotek", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "LG이노텍 공식 사이트 (광학솔루션 · 기판소재 · 전장부품)", "source": "LG이노텍 공식", "tags": ["광학모듈", "기판/품질", "서울마곡"], "deadline": "LG커리어스 연동", "summary": "카메라 광학모듈 및 반도체 패키지 기판(FCBGA) 생산기술·품질·구매·영업 직무 안내입니다.", "url": "https://www.lginnotek.com/", "match_score": 88, "match_tier": "high", "match_reason": "서울 마곡 본사/R&D 기반 광학·기판 품질/구매/영업 트랙"},
    {"id": "off-mobis", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "현대모비스 공식 채용관 (전장 신뢰성/EMC · 부품구매 · CQE)", "source": "현대모비스 공식", "tags": ["자동차전장", "신뢰성/구매", "수도권연구소"], "deadline": "상시 채용", "summary": "자동차 전장 부품의 신뢰성·EMC 검증, 부품구매(SCM), 고객품질 공고가 올라옵니다.", "url": "https://mobis.recruiter.co.kr/", "match_score": 90, "match_tier": "high", "match_reason": "방진복·교대 없는 수도권 근무 + 구매/품질/EMC 신뢰성 모두 학사 친화"},
    {"id": "off-hanwha", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "한화인 공식 채용관 (한화시스템·에어로 체계/IPS/품질/구매)", "source": "한화 공식 채용관", "tags": ["방산/항공", "IPS/품질/구매", "대기업공채"], "deadline": "상·하반기/수시", "summary": "한화에어로스페이스·한화시스템의 체계종합, IPS/ILS, 품질, 구매, HW 채용 포털입니다.", "url": "https://www.hanwhain.com/", "match_score": 88, "match_tier": "high", "match_reason": "문과×공대 문서·조율 역량이 강점인 방산 IPS·품질·체계관리 트랙"},
    {"id": "off-lignex1", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "LIG넥스원 공식 채용관 (방산 품질 · IPS · 사업관리 · HW)", "source": "LIG넥스원 공식", "tags": ["방산R&D", "IPS/품질", "용인/판교"], "deadline": "상·하반기/수시", "summary": "방산 전자 HW, 품질보증, IPS/ILS, 사업관리 채용 포털입니다.", "url": "https://lignex1.recruiter.co.kr/", "match_score": 88, "match_tier": "high", "match_reason": "HW·품질·IPS 등 저수학·비코딩 전자공학 역량 활용도가 높은 방산사"},
    {"id": "off-saramin-link", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "반도체/공정", "title": "사람인 — 반도체·기술영업·품질·장비 직무 실시간 통합 검색", "source": "사람인 공식", "tags": ["채용검색", "JD역산용", "실시간공고"], "deadline": "상시 갱신", "summary": "사람인에서 반도체 공정·장비 FSE·기술영업·품질 신입/인턴 공고를 바로 조회합니다.", "url": "https://www.saramin.co.kr/zf_user/search?searchword=%EB%B0%98%EB%8F%84%EC%B2%B4+%EA%B3%B5%EC%A0%95", "match_score": 85, "match_tier": "high", "match_reason": "중견 소부장·강소기업 실제 우대사항(JD) 파악 및 수시 공고 확인용"},
    {"id": "off-jobkorea-link", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "잡코리아 — 반도체 기술영업·CQE·신뢰성·FSE 통합 검색", "source": "잡코리아 공식", "tags": ["채용검색", "합격스펙", "실시간공고"], "deadline": "상시 갱신", "summary": "잡코리아에서 반도체·전자 직무 공고 및 합격 스펙 데이터를 함께 조회합니다.", "url": "https://www.jobkorea.co.kr/Search/?stext=%EB%B0%98%EB%8F%84%EC%B2%B4%20%EA%B3%B5%EC%A0%95", "match_score": 84, "match_tier": "high", "match_reason": "목표 직무의 실제 우대 자격증·어학 컷 역산 조사에 유용"},
    {"id": "off-jasoseol", "source_type": "official", "stage_fit": "future_jd", "eligibilityTag": "upper_3rd_plus", "sourceGroup": "official_portal", "category": "장비/현장", "title": "자소설닷컴 — 대기업 신입·인턴 공채 달력 & 자소서 문항", "source": "자소설닷컴 공식", "tags": ["공채달력", "JD역산용", "문항조사"], "deadline": "상시 갱신", "summary": "삼성·SK·LG·현대·한화·외국계 신입 공채 일정과 자소서 문항을 한눈에 확인합니다.", "url": "https://jasoseol.com/", "match_score": 87, "match_tier": "high", "match_reason": "2학년부터 미리 목표 기업의 직무기술서·자소서 문항 파악용"},
]
