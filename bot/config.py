import os
from datetime import timedelta, timezone
from pathlib import Path

VERSION = "3.4"
KST = timezone(timedelta(hours=9))

BOT_DIR = Path(__file__).resolve().parent
ROOT_DIR = BOT_DIR.parent
OUTPUT_JSON = ROOT_DIR / "web" / "activities.json"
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

# 허용 검증 모델 (gemini-2.5-flash, gemini-4-neon 절대 제외)
GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
]

# 세종대 AI융합전자공학과 3대 공식 게시판
SEJONG_BOARDS = [
    {
        "name": "세종대 홍보/취업",
        "url": "https://dept.sejong.ac.kr/aixee/intro/premployment.do",
        "mode": "employment",
        "limit": 12,
    },
    {
        "name": "세종대 공학인증공지",
        "url": "https://dept.sejong.ac.kr/aixee/intro/engineering-accreditation-notice.do",
        "mode": "accreditation",
        "limit": 8,
    },
    {
        "name": "세종대 학과공지",
        "url": "https://dept.sejong.ac.kr/aixee/board/notice.do",
        "mode": "notice",
        "limit": 15,
    },
]

HARD_SPAM_KEYWORDS = [
    "반도체고", "마이스터고", "특성화고", "직업계고", "고등학생", "고교", "중학생", "초등",
    "신입생 모집", "고입", "수능", "주가", "목표가", "매수", "특징주", "코스피", "코스닥",
    "부동산", "아파트", "영업이익", "실적발표", "컨퍼런스콜", "부고", "인사발령",
    "노조", "파업", "소송", "공매도", "시총", "배당",
]

MUST_MATCH_ANY = [
    "대학생", "학부", "청년", "취업", "채용", "신입", "인턴", "현장실습",
    "공정실습", "실습", "아카데미", "부트캠프", "교육생", "수강생",
    "설명회", "멘토링", "캠퍼스", "박람회", "공모전", "경진대회", "장학생", "특강", "세종대",
]

# 25학번 학사/ABEEK 초핵심 키워드 (교내 게시판 ignore 우회 + 최소 85점 승격)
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
]

NOTICE_CAREER_KEYWORDS = [
    "반도체", "실습", "인턴", "채용", "취업", "설명회", "특강", "공모전", "경진대회",
    "연구생", "연구실", "산학", "교육", "아카데미", "멘토링", "비교과", "기업",
    "트랙", "현장", "세미나", "박람회", "부트캠프", "장학생", "IPP", "공정실험",
    "전자소자", "실험", "설계", "수강신청", "학사", "공학인증", "졸업요건",
    "캡스톤", "선후수", "광학", "전자물리", "안전",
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
    "강의실 변경", "강의실변경", "시간표 변경",
]

# 하드 비타겟 (상한 <= 38 강제, explore 고정)
HARD_OFF_TARGET_SIGNALS = [
    ("장애대학생", -46, "특수자격 대상(장애대학생)"),
    ("장애인 채용", -44, "특수자격 채용"),
    ("장애인 특별", -44, "특수자격 전형"),
    ("장애학생", -44, "특수자격 대상"),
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

# 정규식 기반 감점 (is_hard=True 시 상한 <= 38)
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
    {
        "query": f'("반도체 공정" OR "나노종합기술원" OR "IDEC" OR "반도체 아카데미" OR "KSIA") (대학생 OR 실습 OR 교육생 OR 모집) {BASE_NEGATIVES}',
        "category": "반도체/공정",
        "default_tags": ["공정실습", "반도체교육"],
        "days": 60,
    },
    {
        "query": f'(ASML OR 어플라이드머티어리얼즈 OR 램리서치 OR 도쿄일렉트론 OR 세메스 OR 안리쓰 OR 키사이트) (채용 OR 인턴 OR 설명회 OR 캠퍼스 OR 대학생) {BASE_NEGATIVES}',
        "category": "장비/현장",
        "default_tags": ["장비CS", "외국계장비"],
        "days": 90,
    },
    {
        "query": f'(삼성전자 OR SK하이닉스 OR DB하이텍 OR LG에너지솔루션 OR LG이노텍 OR 현대모비스 OR 삼성전기) (인턴 OR 현장실습 OR 아카데미 OR 채용설명회 OR 신입채용) {BASE_NEGATIVES}',
        "category": "장비/현장",
        "default_tags": ["대기업현장", "인턴/채용"],
        "days": 45,
    },
    {
        "query": f'(전자공학 OR 스마트팩토리 OR 품질 OR 배터리 OR 전장 OR 신뢰성) (대학생 공모전 OR 경진대회 OR 부트캠프 OR 아카데미 모집) {BASE_NEGATIVES}',
        "category": "장비/현장",
        "default_tags": ["탐색/공모전", "대외활동"],
        "days": 45,
    },
    {
        "query": f'"세종대" (반도체 OR 현장실습 OR 취업 OR 비교과 OR 인턴 OR 공학 OR 산학 OR 전자) {BASE_NEGATIVES}',
        "category": "교내/연구",
        "default_tags": ["세종대", "교내소식"],
        "days": 90,
    },
]

OFFICIAL_PORTALS = [
    {"id": "off-nnfc", "source_type": "official", "category": "반도체/공정", "title": "나노종합기술원 반도체 공정실습 & 전문인력양성 교육", "source": "나노종합기술원 공식", "tags": ["클린룸체험", "코딩없음", "국비/무료"], "deadline": "상시/방학 모집", "summary": "방진복을 입고 실제 8대 반도체 공정을 체험하는 최고의 현장 스펙입니다.", "url": "https://www.nnfc.re.kr/", "match_score": 98, "match_tier": "high", "match_reason": "비코딩·반도체 현장 직무(공정/설비/장비CS) 지원 시 자소서 1순위 핵심 실습"},
    {"id": "off-idec", "source_type": "official", "category": "반도체/공정", "title": "IDEC (반도체설계교육센터) 대학생 실무 단기 강좌", "source": "IDEC 공식", "tags": ["소자/공정", "수료증", "대학생특화"], "deadline": "매월 개설", "summary": "반도체 공정, 소자, 테스트, 신뢰성 관련 단기 강좌가 매월 열립니다.", "url": "https://www.idec.or.kr/", "match_score": 92, "match_tier": "high", "match_reason": "2~3학년 때 미리 수료증 쌓기 가장 좋은 공신력 높은 반도체 교육 기관"},
    {"id": "off-ksia", "source_type": "official", "category": "반도체/공정", "title": "한국반도체산업협회(KSIA) 반도체 아카데미", "source": "KSIA 공식", "tags": ["소부장/공정", "실무교육", "취업연계"], "deadline": "기수별 모집", "summary": "반도체 기업들이 직접 참여해 현장 실무 인재를 키우는 공식 반도체 아카데미 접수처입니다.", "url": "https://www.ksia.or.kr/", "match_score": 94, "match_tier": "high", "match_reason": "반도체 소부장·대기업 실무 교육과 취업 연계가 탄탄한 공식 프로그램"},
    {"id": "off-samsung", "source_type": "official", "category": "반도체/공정", "title": "삼성 커리어스 (삼성전자 DS 공정기술·설비기술 / DX 채용관)", "source": "삼성 공식 채용관", "tags": ["대기업공채", "학사대규모", "인턴/공채"], "deadline": "상·하반기 공채", "summary": "삼성전자 반도체(DS) 공정기술·설비기술 및 대학생 인턴 공식 공고 사이트입니다.", "url": "https://www.samsungcareers.com/", "match_score": 96, "match_tier": "high", "match_reason": "학사 대규모 채용 + 비코딩 현장 영향력 최상위 타겟 기업"},
    {"id": "off-hynix", "source_type": "official", "category": "반도체/공정", "title": "SK하이닉스 공식 채용관 (양산기술 / 공정 / 청년 Hy-Five)", "source": "SK하이닉스 공식", "tags": ["반도체현장", "수시/공채", "청년하이파이브"], "deadline": "상시/수시 모집", "summary": "SK하이닉스 신입·인턴 및 우수 반도체 직무 교육(청년 Hy-Five) 공식 포털입니다.", "url": "https://career.skhynix.com/", "match_score": 95, "match_tier": "high", "match_reason": "양산기술·공정 학사 채용 및 청년 Hy-Five 직무 교육 기회 풍부"},
    {"id": "off-asml", "source_type": "official", "category": "장비/현장", "title": "ASML Korea 공식 채용관 (CS 엔지니어 / 인턴 / 오픈캠퍼스)", "source": "ASML 공식", "tags": ["외국계장비", "CS엔지니어", "코딩없음"], "deadline": "상시 채용", "summary": "세계 1위 노광장비 기업 ASML의 현장 CS 엔지니어 및 대학생 프로그램 공식 채용관입니다.", "url": "https://www.asml.com/en/careers", "match_score": 98, "match_tier": "high", "match_reason": "코딩 0% + 학과 광학/레이저 강점 + 최상위 연봉 + AI 대체 불가 1순위 타겟"},
    {"id": "off-amat", "source_type": "official", "category": "장비/현장", "title": "어플라이드머티어리얼즈(AMAT) Korea 공식 채용관", "source": "AMAT 공식", "tags": ["외국계장비", "FSE현장", "학사환영"], "deadline": "상시 채용", "summary": "글로벌 1위 반도체 장비사 AMAT의 Field Service Engineer(FSE) 및 인턴 채용관입니다.", "url": "https://careers.appliedmaterials.com/", "match_score": 95, "match_tier": "high", "match_reason": "ASML과 함께 반드시 노려볼 최상위 외국계 반도체 장비 현장 직무"},
    {"id": "off-lg", "source_type": "official", "category": "장비/현장", "title": "LG커리어스 (LG에너지솔루션·LG이노텍·LG전자 생산/품질/전장)", "source": "LG 공식 채용관", "tags": ["배터리/전장", "생산기술", "품질QA"], "deadline": "수시 채용", "summary": "배터리·전장·광학부품 생산기술, 품질관리, 하드웨어 신뢰성 직무 공식 포털입니다.", "url": "https://careers.lg.com/", "match_score": 90, "match_tier": "high", "match_reason": "반도체 외 배터리·광학·전장 제조 현장으로 선택지 확장"},
    {"id": "off-mobis", "source_type": "official", "category": "장비/현장", "title": "현대모비스 공식 채용관 (전장 평가·신뢰성 / 품질 / 생산기술)", "source": "현대모비스 공식", "tags": ["자동차전장", "하드웨어평가", "학사채용"], "deadline": "상시 채용", "summary": "자동차 전장 부품의 실물 신뢰성 평가, EMC 계측 검증, 품질·생산기술 공고가 올라옵니다.", "url": "https://mobis.recruiter.co.kr/", "match_score": 89, "match_tier": "high", "match_reason": "계측기·전자파(EMC) 실물 검증 강점을 살리기 좋은 수도권 연구소 기반 대기업"},
    {"id": "off-dodream", "source_type": "official", "category": "교내/연구", "title": "세종대학교 비교과 통합관리시스템 (두드림)", "source": "세종대 공식", "tags": ["교내핵심", "현장실습IPP", "현직자멘토링"], "deadline": "학기 중 상시", "summary": "세종대 기업 현직자 특강, 장기 현장실습(IPP), 취업 동아리, 비교과 장학금 신청 포털입니다.", "url": "https://do.sejong.ac.kr/", "match_score": 93, "match_tier": "high", "match_reason": "세종대 재학생 전용 IPP 현장실습과 현직자 멘토링 공식 접수처"},
    {"id": "off-opic", "source_type": "official", "category": "자격/어학", "title": "OPIc / ADsP(데이터분석준전문가) 공식 접수 사이트", "source": "어학/자격 공식", "tags": ["대기업필수", "비코딩스펙", "영어회화"], "deadline": "매월 시험", "summary": "영어 회화(OPIc IH~AL)와 현장 데이터 해석 자격(ADsP) 공식 시험 일정 확인처입니다.", "url": "https://www.opic.or.kr/", "match_score": 91, "match_tier": "high", "match_reason": "외국계 장비사·대기업 서류 통과를 위해 2~3학년 방학 최우선 확보 스펙"},
]