import datetime
import json
import re
import requests

from config import (
    CRITICAL_25_SCHOOL_KEYWORDS,
    GEMINI_API_KEY,
    GEMINI_MODELS,
    HARD_OFF_TARGET_SIGNALS,
    IDEC_ABSENCE_NOTE,
    KTL_CARD_NOTE,
    SOFT_OFF_TARGET_REGEX_SIGNALS,
)

# 재직자 전용 자동 드롭 패턴 (단, 아래 OPEN_ELIGIBILITY_OVERRIDES 명시 시 유지)
INCUMBENT_ONLY_PATTERNS = (
    r"재직자\s*(?:전용|역량|직무|향상|맞춤|대상|과정|교육|보수|훈련)",
    r"협약\s*기업\s*재직자",
    r"중소기업\s*재직자",
    r"재직\s*근로자",
    r"대상\s*[:：]\s*재직자",
    r"대상\s*[:：]\s*기업\s*재직",
    r"현직자\s*전용",
    r"기업\s*대표",
    r"임직원\s*전용",
)

OPEN_ELIGIBILITY_OVERRIDES = (
    "누구나",
    "재학생 가능",
    "재학생 포함",
    "대학생 가능",
    "대학생 포함",
    "학부생 가능",
    "미취업자",
    "구직자",
    "취업준비생",
    "졸업예정자",
    "제한없음",
    "제한 없음",
)

# 공학·하드웨어·기술비즈니스 복합 공고 판별 문맥 키워드 (비공학 직무 오탐 감점 방지)
ENGINEERING_CONTEXT_KEYWORDS = (
    "반도체", "전자", "전기", "설비", "장비", "공정", "품질", "신뢰성",
    "하드웨어", "hw", "h/w", "부품", "계측", "광학", "레이저", "전장",
    "rf", "fse", "fae", "tse", "cqe", "scm", "ips", "엔지니어", "기술지원",
    "기술영업", "고객품질", "기술구매", "규격", "인증", "생산기술", "양산",
    "패키징", "박막", "웨이퍼", "회로", "emc", "배터리", "이차전지",
    "디스플레이", "방산", "통신", "전력", "센서", "plc", "labview",
    "spc", "클린룸", "시험분석", "테스트", "소자", "기판", "iso", "6시그마",
    "세미콘", "semicon", "오픈팹", "kanc", "ktc", "ktl", "ksa", "hpsp", "파크시스템스",
    "상품기획", "기술기획", "kolas", "적합성평가",
    "효성중공업", "한화세미텍", "삼성전기", "일진전기", "hvdc", "변압기", "전력기기",
    "tc본더", "하이브리드본딩", "어드밴스드패키징", "어드밴스드 패키징",
    "eu cra", "사이버복원력", "해외인증", "knowtbt", "대학생 첫 경력",
)

# 교내 추천채용(school) 및 사람인(saramin) 공통 비공학 직무 감점 사전
NON_TARGET_JOB_SIGNALS = [
    ("경리", -34, "경리/사무 비공학 직무"),
    ("회계", -30, "재무/회계 비공학 직무"),
    ("세무", -30, "재무/세무 직무"),
    ("총무", -28, "총무/관리 비공학 직무"),
    ("비서", -34, "비서 비공학 직무"),
    ("법무", -28, "법무 직무"),
    ("운전", -34, "운전/배송 직무"),
    ("지입", -36, "운송 직무"),
    ("경비", -36, "시설경비 직무"),
    ("미화", -36, "미화/청소 직무"),
    ("단순노무", -32, "단순 생산직"),
    ("오퍼레이터", -22, "단순 장비 오퍼레이터"),
    ("생산직", -20, "현장 오퍼레이터 성격"),
    ("포장", -28, "단순 제조/포장"),
    ("2교대", -18, "교대 생산직 가능성"),
    ("3교대", -18, "교대 생산직 가능성"),
    ("마케팅", -28, "마케팅 비공학 직무"),
    ("디자인", -30, "디자인 비공학 직무"),
    ("패션", -28, "패션/의류 비공학 직무"),
    ("의류", -28, "패션/의류 비공학 직무"),
    ("호텔", -28, "서비스/호텔 비공학 직무"),
    ("조리", -30, "조리/외식 비공학 직무"),
    ("간호", -30, "의료/간호 비공학 직무"),
    ("사회복지", -30, "복지 비공학 직무"),
]

# 정규식 기반 문맥형 비공학 직무 신호 (전자·반도체 상품기획 보호)
NON_TARGET_JOB_REGEX = [
    (r"(?:인사팀|인사/hr|인사직|인사총무|채용담당|hr\s*담당|\bhr\b)", -24, "인사/HR 비공학 직무"),
    (r"(?:패션\s*상품기획|의류\s*상품기획|유통\s*md|패션\s*md|온라인\s*md|\bmd\b)", -26, "MD/유통 비공학 직무"),
]

# HW·공정·장비·신뢰성 실무 엔지니어링 툴 가점 사전 (순수 SW와 분리)
HW_TOOL_SIGNALS = [
    ("labview", 12, "계측 자동화(LabVIEW)"),
    ("plc", 12, "장비 제어(PLC)"),
    ("시퀀스 제어", 12, "장비 시퀀스 제어"),
    ("spc", 12, "공정통계관리(SPC)"),
    ("통계적 공정", 12, "공정통계관리(SPC)"),
    ("6시그마", 14, "품질경영(6시그마)"),
    ("식스시그마", 14, "품질경영(6시그마)"),
    ("iso", 12, "국제규격/ISO 인증"),
    ("kolas", 12, "공인시험(KOLAS)"),
    ("jmp", 10, "수율/데이터 분석(JMP)"),
    ("minitab", 10, "품질통계(Minitab)"),
    ("pspice", 12, "회로 시뮬레이션(PSpice)"),
    ("ltspice", 12, "회로 시뮬레이션(LTSpice)"),
    ("hspice", 12, "회로 시뮬레이션(HSPICE)"),
    ("matlab", 8, "공학 해석(MATLAB)"),
    ("simulink", 8, "시스템 모델링(Simulink)"),
    ("오실로스코프", 12, "계측기 실무"),
    ("oscilloscope", 12, "계측기 실무"),
    ("네트워크 분석기", 12, "RF/계측기 실무"),
    ("스펙트럼 분석기", 12, "RF/계측기 실무"),
    ("반도체 측정", 12, "소자 측정/평가"),
    ("소자 측정", 12, "소자 측정/평가"),
    ("수율 분석", 14, "수율/데이터 분석(YE)"),
    ("불량 분석", 14, "불량/고장 분석(FA)"),
    ("불량분석", 14, "불량/고장 분석(FA)"),
    ("고장 분석", 14, "불량/고장 분석(FA)"),
    ("failure analysis", 14, "불량/고장 분석(FA)"),
    ("계측 자동화", 14, "계측 자동화 실무"),
    ("신뢰성 시험", 14, "신뢰성 시험/평가"),
    ("8d", 10, "고객품질 8D 분석"),
]

# 뉴스 노이즈 판별용 사전
NEWS_CONTROVERSY_KWS = (
    "사과", "논란", "의혹", "위반", "진정", "국감", "국정감사",
    "과오", "갑질", "기소", "압수수색", "파업", "소송", "배임",
    "횡령", "차별", "부정채용", "징계",
)
NEWS_RETROSPECTIVE_KWS = (
    "수료식", "성료", "성황리", "조기 취업", "취업 성공", "협약 체결",
    "업무협약", "mou", "우수상", "대상 수상", "명 지원", "지원자",
    "투자 확보", "외부차입", "이자 부담", "탐방 운영",
)
NEWS_ACTION_KWS = (
    "모집", "접수", "신청", "사전등록", "교육생", "수강생", "공채", "공개채용",
    "설명회", "오픈캠퍼스", "박람회", "전시회", "공고", "인턴", "신입", "채용연계",
)
NEWS_COMMENTARY_KWS = (
    "인력난", "인력 부족", "취업률", "구직난", "연봉 순위", "전망",
    "기고", "칼럼", "사설", "경쟁률", "실업률", "소득세 감면",
)
UNOFFICIAL_BLOG_SOURCES = (
    "티스토리", "tistory", "네이버 블로그", "브런치", "brunch", "벨로그", "velog",
)

# 교내 상시 규정/기준 공지 (오래되어도 신선도 감쇠 예외)
EVERGREEN_SCHOOL_KWS = (
    "표준이수체계표", "졸업요건", "설계교과목", "문의 안내", "이수안내문",
    "자가점검", "공학인증졸업요건",
)

# 2학년 지금 도전 가능(now_2nd) 판별 키워드
NOW_2ND_SIGNALS = (
    "오픈팹", "공정실습", "장비교육", "교육생", "수강생", "단기강좌", "아카데미",
    "부트캠프", "세미콘", "semicon", "박람회", "전시회", "사전등록", "오픈캠퍼스",
    "채용설명회", "설명회", "멘토링", "현직자", "특강", "세미나", "공모전",
    "경진대회", "서포터즈", "직무체험", "학부연구생", "연구실인턴십", "adsp", "opic",
    "idec", "kanc", "한국나노기술원", "나노종합기술원", "ksia", "두드림", "일경험",
    "체험형", "프로젝트형", "ust", "연구인턴십",
)


def strip_control_chars(text: str) -> str:
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text or "")


def _kw_match(kw: str, text: str) -> bool:
    if kw.isascii() and len(kw) <= 4:
        return bool(re.search(rf"(?<![a-z0-9]){re.escape(kw)}(?![a-z0-9])", text, flags=re.I))
    return kw in text


def is_incumbent_only(item: dict) -> bool:
    """재직자 전용/기업 대표 대상 공고 자동 드롭 (누구나/재학생 가능 명시 시 유지)."""
    title = str(item.get("title", "") or "")
    summary = str(item.get("summary", "") or "")
    tags_text = " ".join(str(t) for t in (item.get("tags") or []))
    text = f"{title} {summary} {tags_text}".lower()

    if any(ok in text for ok in OPEN_ELIGIBILITY_OVERRIDES):
        return False
    return any(re.search(pat, text, flags=re.I) for pat in INCUMBENT_ONLY_PATTERNS)


def classify_eligibility_tag(item: dict) -> str:
    """학년·자격 단계 태그 분류: open_2nd | public_intern | campus_must | upper_3rd_plus."""
    preset = str(item.get("eligibilityTag") or "").strip()
    source_type = str(item.get("source_type", "") or "")
    source_group = str(item.get("sourceGroup", "") or "")
    title = str(item.get("title", "") or "")
    summary = str(item.get("summary", "") or "")
    source = str(item.get("source", "") or "")
    tags_text = " ".join(str(t) for t in (item.get("tags") or []))
    text = f"{title} {summary} {source} {tags_text}".lower()

    if preset in ("open_2nd", "public_intern", "campus_must", "upper_3rd_plus"):
        if preset == "open_2nd" and any(
            k in text
            for k in ("하이테크과정", "졸업예정자", "졸업(예정)", "국기훈련", "계좌제훈련", "내일배움카드")
        ):
            return "upper_3rd_plus"
        return preset

    # 1) 교내 필수 (세종대 두드림·공식 공지·현장실습·학술제)
    if source_group in ("sejong", "dodream") or source_type == "school" or "두드림" in text:
        if any(k in text for k in ("추천채용", "신입사원", "정규직 채용")) and "현장실습" not in text:
            return "upper_3rd_plus"
        return "campus_must"

    # 2) 공기업 체험형 청년인턴 & UST 연구인턴십
    if source_group in ("jobalio", "ust"):
        if any(k in text for k in ("체험형", "청년인턴", "연구인턴", "연구 인턴", "학부", "공개 강좌")):
            return "public_intern"
        return "upper_3rd_plus"
    if any(k in text for k in ("체험형 청년인턴", "체험형 인턴", "ust 연구인턴", "ust 연구 인턴")):
        return "public_intern"

    # 3) 3~4학년+ (국기훈련, 내일배움카드, 졸업예정자, 하이테크과정, 정규직 신입)
    if source_group == "ktl" or any(
        k in text
        for k in (
            "국기훈련",
            "계좌제훈련",
            "내일배움카드",
            "하이테크과정",
            "졸업예정자",
            "졸업(예정)",
            "정규직",
            "신입사원 공채",
            "신입 채용",
            "경력",
        )
    ):
        if any(k in text for k in ("오픈팹", "무료 온라인")) and not any(
            k in text for k in ("졸업", "하이테크과정", "국기훈련", "계좌제훈련")
        ):
            return "open_2nd"
        return "upper_3rd_plus"

    # 4) 2학년 즉시 도전 가능 (KANC, KSIA, IDEC, Work24 일경험, 박람회, 단기강좌, 공모전)
    if source_group in ("kanc", "ksia", "idec", "work24", "ksa"):
        if "채용" in text and source_group == "ksia" and "교육" not in text and "과정" not in text:
            return "upper_3rd_plus"
        return "open_2nd"

    if source_type == "saramin":
        return "open_2nd" if any(k in text for k in ("체험형", "교육생", "대학생")) else "upper_3rd_plus"

    if any(_kw_match(k, text) for k in NOW_2ND_SIGNALS):
        return "open_2nd"
    return "upper_3rd_plus"


def enrich_item_metadata(item: dict) -> dict:
    """eligibilityTag, noticeNote, benefitTag 등 v4.0 확장 메타데이터 자동 부착."""
    title = str(item.get("title", "") or "")
    summary = str(item.get("summary", "") or "")
    source = str(item.get("source", "") or "")
    tags_text = " ".join(str(t) for t in (item.get("tags") or []))
    text = f"{title} {summary} {source} {tags_text}".lower()
    source_group = str(item.get("sourceGroup", "") or "")

    item["eligibilityTag"] = classify_eligibility_tag(item)

    # noticeNote 자동 첨부
    if not item.get("noticeNote"):
        if source_group == "idec" or "idec" in text:
            item["noticeNote"] = IDEC_ABSENCE_NOTE
        elif source_group == "ktl" or any(k in text for k in ("국기훈련", "계좌제훈련", "내일배움카드")):
            item["noticeNote"] = KTL_CARD_NOTE

    # benefitTag 자동 추출
    if not item.get("benefitTag"):
        benefits = []
        if any(k in text for k in ("무료", "오픈팹", "전액지원", "국비")):
            benefits.append("무료")
        if any(k in text for k in ("수당", "지원금", "장학", "마일리지")):
            benefits.append("수당/장학")
        if any(k in text for k in ("수료증", "자격증", "인증서")):
            benefits.append("수료증")
        if item["eligibilityTag"] == "public_intern":
            benefits.append("공공/출연연 인턴")
        if benefits:
            item["benefitTag"] = " · ".join(benefits[:2])

    return item


def _parse_item_post_date(item: dict) -> datetime.date | None:
    deadline = str(item.get("deadline", "") or "")
    m = re.search(r"(?:게시|보도)\s*(\d{4})-(\d{2})-(\d{2})", deadline)
    if not m:
        return None
    try:
        return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


def _compute_age_days(item: dict) -> int | None:
    post_date = _parse_item_post_date(item)
    if not post_date:
        return None
    delta = (datetime.date.today() - post_date).days
    return delta if delta >= 0 else 0


def _has_engineering_context(text: str) -> bool:
    return any(_kw_match(kw, text) for kw in ENGINEERING_CONTEXT_KEYWORDS)


def _is_negated_coding_mention(text: str) -> bool:
    return bool(re.search(r"(?:비코딩|코딩\s*없|코딩\s*0%|코딩\s*부담\s*적|노코드|no[\s-]?code)", text, flags=re.I))


def classify_stage_fit(item: dict) -> str:
    preset = str(item.get("stage_fit") or "").strip()
    if preset in ("now_2nd", "future_jd", "school_notice"):
        return preset

    source_type = item.get("source_type", "")
    source_group = str(item.get("sourceGroup", "") or "")
    title = str(item.get("title", "") or "")
    summary = str(item.get("summary", "") or "")
    source = str(item.get("source", "") or "")
    tags_text = " ".join(str(t) for t in (item.get("tags") or []))
    text = f"{title} {summary} {source} {tags_text}".lower()

    if source_group == "dodream":
        return "now_2nd"

    if source_type == "school":
        if "25핵심" in tags_text or any(
            k in text for k in ("공학인증", "졸업", "수강", "폐강", "증원", "확약", "포기서", "설계교과목", "연구실", "안전교육", "현장실습")
        ):
            return "school_notice"
        if any(k in text for k in ("추천채용", "신입사원", "신입 채용", "경력", "정규직")):
            return "future_jd"
        return "school_notice"

    if source_type == "saramin":
        if any(k in text for k in ("체험형", "아카데미", "교육생", "직무체험", "대학생")):
            return "now_2nd"
        return "future_jd"

    if source_group in ("kanc", "ksia", "idec", "work24", "ust"):
        if "채용" in text and source_group == "ksia" and "교육" not in text and "과정" not in text:
            return "future_jd"
        return "now_2nd"

    if source_group == "jobalio":
        return "now_2nd" if any(k in text for k in ("체험형", "청년인턴")) else "future_jd"

    if source_group == "ktl":
        return "future_jd" if any(k in text for k in ("국기훈련", "계좌제훈련", "졸업예정")) else "now_2nd"

    if source_type == "official":
        if any(_kw_match(k, text) for k in NOW_2ND_SIGNALS):
            return "now_2nd"
        return "future_jd"

    if any(_kw_match(k, text) for k in NOW_2ND_SIGNALS):
        return "now_2nd"
    return "future_jd"


def detect_rule_signals(item: dict) -> dict:
    source_type = item.get("source_type", "")
    title = str(item.get("title", "") or "")
    summary = str(item.get("summary", "") or "")
    source = str(item.get("source", "") or "")
    text = f"{title} {summary} {source}".lower()
    title_low = title.lower()
    source_low = source.lower()
    age_days = _compute_age_days(item)

    crit_hits, crit_pts = [], 0
    if source_type == "school":
        for kw, pts, label in CRITICAL_25_SCHOOL_KEYWORDS:
            if kw.lower() in title_low or kw.lower() in text:
                crit_pts += pts
                if label not in crit_hits:
                    crit_hits.append(label)

    hard_off_hits, hard_off_pts = [], 0
    soft_off_hits, soft_off_pts = [], 0

    for kw, pts, label in HARD_OFF_TARGET_SIGNALS:
        if kw.lower() in text:
            hard_off_pts += pts
            if label not in hard_off_hits:
                hard_off_hits.append(label)

    for pat, pts, label, is_hard in SOFT_OFF_TARGET_REGEX_SIGNALS:
        if re.search(pat, text, flags=re.I):
            if is_hard:
                hard_off_pts += pts
                if label not in hard_off_hits:
                    hard_off_hits.append(label)
            else:
                soft_off_pts += pts
                if label not in soft_off_hits:
                    soft_off_hits.append(label)

    non_target_job_hits, non_target_job_pts = [], 0
    has_eng_ctx = _has_engineering_context(title_low if source_type == "school" else text)
    if source_type in ("saramin", "school") and not has_eng_ctx:
        for kw, pts, label in NON_TARGET_JOB_SIGNALS:
            if kw in text:
                non_target_job_pts += pts
                if label not in non_target_job_hits:
                    non_target_job_hits.append(label)
        for pat, pts, label in NON_TARGET_JOB_REGEX:
            if re.search(pat, text, flags=re.I):
                non_target_job_pts += pts
                if label not in non_target_job_hits:
                    non_target_job_hits.append(label)
    elif source_type == "saramin":
        for kw, pts, label in (
            ("오퍼레이터", -20, "단순 장비 오퍼레이터"),
            ("생산직", -18, "현장 오퍼레이터 성격"),
            ("2교대", -14, "교대 생산직 가능성"),
            ("3교대", -14, "교대 생산직 가능성"),
        ):
            if kw in text:
                non_target_job_pts += pts
                if label not in non_target_job_hits:
                    non_target_job_hits.append(label)

    news_noise_hits, news_noise_pts = [], 0
    news_cap = None
    if source_type == "news":
        if any(k in title_low for k in NEWS_CONTROVERSY_KWS):
            news_noise_pts -= 28
            news_noise_hits.append("기업 이슈/논란 보도")
            news_cap = 50
        if any(src in source_low for src in UNOFFICIAL_BLOG_SOURCES):
            news_noise_pts -= 16
            news_noise_hits.append("비공식 블로그 글")
            news_cap = min(news_cap, 62) if news_cap else 62

        is_sejong_alumni = ("세종대" in text and ("동문" in title_low or "학부연구생" in title_low))
        has_action = any(k in title_low for k in NEWS_ACTION_KWS)
        if not is_sejong_alumni and any(k in title_low for k in NEWS_RETROSPECTIVE_KWS) and not has_action:
            news_noise_pts -= 20
            news_noise_hits.append("사후 결과/홍보 보도")
            news_cap = min(news_cap, 60) if news_cap else 60
        elif any(k in title_low for k in NEWS_COMMENTARY_KWS) and not has_action:
            news_noise_pts -= 18
            news_noise_hits.append("일반 동향/전망 기사")
            news_cap = min(news_cap, 62) if news_cap else 62

    stale_pts = 0
    is_stale_school = False
    if age_days is not None:
        if source_type == "news":
            if age_days > 90:
                stale_pts = -18
            elif age_days > 60:
                stale_pts = -10
        elif source_type == "school":
            is_evergreen = any(k in title_low for k in EVERGREEN_SCHOOL_KWS)
            if not is_evergreen:
                if age_days > 150:
                    stale_pts = -24
                    is_stale_school = True
                elif age_days > 90:
                    stale_pts = -14
                    is_stale_school = True

    return {
        "crit_hits": crit_hits,
        "crit_pts": min(38, crit_pts),
        "hard_off_hits": hard_off_hits,
        "hard_off_pts": max(-55, hard_off_pts),
        "soft_off_hits": soft_off_hits,
        "soft_off_pts": soft_off_pts,
        "non_target_job_hits": non_target_job_hits,
        "non_target_job_pts": max(-45, non_target_job_pts),
        "has_eng_ctx": has_eng_ctx,
        "news_noise_hits": news_noise_hits,
        "news_noise_pts": max(-40, news_noise_pts),
        "news_cap": news_cap,
        "stale_pts": stale_pts,
        "is_stale_school": is_stale_school,
        "age_days": age_days,
    }


def apply_score_guardrails(raw_score: int, item: dict, signals: dict) -> int:
    s = int(raw_score)
    source_type = item.get("source_type", "")
    has_non_target_pure = bool(signals.get("non_target_job_hits")) and not signals.get("has_eng_ctx", False)

    if source_type == "school" and signals.get("crit_hits") and not signals.get("hard_off_hits") and not has_non_target_pure:
        floor = 72 if signals.get("is_stale_school") else 85
        s = max(s, floor)
    if signals.get("hard_off_hits"):
        s = min(s, 38)
    if has_non_target_pure:
        s = min(s, 48)
    if signals.get("news_cap") is not None:
        s = min(s, int(signals["news_cap"]))

    return max(15, min(98, s))


def score_item_locally(item: dict) -> tuple[int, str, dict]:
    title = str(item.get("title", "") or "")
    summary = str(item.get("summary", "") or "")
    source = str(item.get("source", "") or "")
    tags_text = " ".join(str(t) for t in (item.get("tags") or []))
    text = f"{title} {summary} {source} {tags_text}".lower()
    title_low = title.lower()
    source_type = item.get("source_type", "")
    source_group = str(item.get("sourceGroup", "") or "")
    signals = detect_rule_signals(item)

    score = (
        54
        + signals["crit_pts"]
        + signals["hard_off_pts"]
        + signals["soft_off_pts"]
        + signals["non_target_job_pts"]
        + signals["news_noise_pts"]
        + signals["stale_pts"]
    )
    hits = list(signals["crit_hits"])
    notes = (
        list(signals["hard_off_hits"])
        + list(signals["non_target_job_hits"])
        + list(signals["news_noise_hits"])
        + list(signals["soft_off_hits"])
    )

    strong_pos = [
        ("오픈팹", 20, "무료 클린룸 오픈팹"),
        ("한국나노기술원", 18, "KANC 수도권 무료실습"),
        ("kanc", 18, "KANC 무료 장비교육"),
        ("나노종합기술원", 18, "나노 공정 실습"),
        ("공정실습", 20, "현장 공정실습"),
        ("세미콘", 18, "SEMICON 박람회"),
        ("semicon", 18, "SEMICON 박람회"),
        ("반도체 아카데미", 17, "반도체 직무 아카데미"),
        ("한국반도체아카데미", 18, "KSIA 반도체교육"),
        ("idec", 16, "IDEC 전문교육"),
        ("ksia", 16, "반도체산업협회 교육"),
        ("청년 hy-five", 18, "SK하이닉스 교육"),
        ("에듀칩", 14, "반도체 제작/측정 실습"),
        ("기술영업", 18, "B2B 기술영업(TSE)"),
        ("tse", 18, "B2B 기술영업(TSE)"),
        ("기술마케팅", 15, "이공계 기술마케팅"),
        ("fae", 19, "반도체·계측 FAE"),
        ("field application", 19, "FAE 직무"),
        ("고객품질", 18, "고객품질(CQE)"),
        ("cqe", 18, "고객품질(CQE)"),
        ("기술구매", 17, "기술구매(SCM)"),
        ("scm", 13, "공급망(SCM)"),
        ("상품기획", 15, "상품/기술기획(PM)"),
        ("기술기획", 15, "상품/기술기획(PM)"),
        ("규격인증", 17, "규격/인증시험"),
        ("인증시험", 17, "규격/인증시험"),
        ("적합성평가", 16, "공인 시험인증"),
        ("ktc", 17, "공인시험인증원(KTC)"),
        ("ktl", 17, "공인시험인증원(KTL)"),
        ("ksa", 14, "한국표준협회(품질/ISO)"),
        ("ul korea", 15, "글로벌 인증기관"),
        ("ips", 14, "방산 체계/IPS"),
        ("체험형 청년인턴", 18, "공기업 체험형 청년인턴"),
        ("청년인턴(체험형)", 18, "공기업 체험형 청년인턴"),
        ("연구인턴십", 18, "출연연 연구인턴십"),
        ("미래내일 일경험", 16, "미래내일 일경험"),
        ("대학생 첫 경력", 17, "2027 대학생 첫 경력 지원"),
        ("eu cra", 18, "EU CRA 규제 대응(2027-12)"),
        ("사이버복원력", 17, "EU CRA 사이버복원력"),
        ("해외인증", 17, "해외규격인증·KSA"),
        ("knowtbt", 16, "국표원 해외인증(KnowTBT)"),
        ("hvdc", 16, "HVDC 전력망 슈퍼사이클"),
        ("변압기", 15, "초고압 변압기·전력기기"),
        ("전력기기", 16, "AI 데이터센터 전력기기"),
        ("효성중공업", 16, "HVDC·전력기기 슈퍼사이클"),
        ("일진전기", 15, "초고압 변압기·전력망"),
        ("한화세미텍", 17, "HBM TC본더·패키징 장비"),
        ("tc본더", 17, "HBM TC본더 핵심장비"),
        ("하이브리드본딩", 17, "어드밴스드 패키징 핵심"),
        ("어드밴스드패키징", 16, "어드밴스드 패키징"),
        ("어드밴스드 패키징", 16, "어드밴스드 패키징"),
        ("asml", 22, "외국계 장비 1순위"),
        ("어플라이드", 20, "외국계 장비사"),
        ("램리서치", 20, "외국계 장비사"),
        ("도쿄일렉트론", 20, "외국계 장비사"),
        ("kla", 20, "외국계 검사장비사"),
        ("온투이노베이션", 16, "외국계 계측장비사"),
        ("안리쓰", 20, "외국계 계측기 FAE"),
        ("키사이트", 20, "외국계 계측기 FAE"),
        ("로데슈바르즈", 18, "외국계 계측기 기업"),
        ("텍사스인스트루먼트", 20, "외국계 TSE/FAE 1순위"),
        ("texas instruments", 20, "외국계 TSE/FAE 1순위"),
        ("st마이크로", 16, "글로벌 반도체 기업"),
        ("인피니언", 17, "글로벌 전장/FAE"),
        ("아나로그디바이스", 17, "글로벌 아날로그/FAE"),
        ("온세미", 15, "글로벌 전력반도체"),
        ("퀄컴", 15, "글로벌 반도체 기업"),
        ("세메스", 16, "반도체 장비사"),
        ("원익ips", 16, "반도체 장비사"),
        ("한미반도체", 16, "HBM 핵심 소부장"),
        ("hpsp", 15, "선단공정 핵심 소부장"),
        ("파크시스템스", 16, "광학계측 핵심 소부장"),
        ("리노공업", 14, "테스트 핵심 소부장"),
        ("유진테크", 15, "반도체 장비사"),
        ("주성엔지니어링", 15, "반도체 장비사"),
        ("피에스케이", 15, "반도체 장비사"),
        ("고영테크놀러지", 14, "검사장비 전문사"),
        ("hd현대일렉트릭", 15, "전력기기/해외영업"),
        ("ls일렉트릭", 15, "전력기기/기술영업"),
        ("db하이텍", 16, "파운드리/CQE/영업"),
        ("삼성전자", 15, "메이저 반도체 대기업"),
        ("하이닉스", 15, "메이저 반도체 대기업"),
        ("앰코", 14, "글로벌 OSAT/CQE"),
        ("반도체 공정", 17, "반도체 공정 핵심"),
        ("fse", 19, "현장 장비 FSE"),
        ("cs엔지니어", 19, "장비 CS 엔지니어"),
        ("cs 엔지니어", 19, "장비 CS 엔지니어"),
        ("field service", 19, "현장 Field Service"),
        ("공정기술", 17, "반도체/제조 공정기술"),
        ("설비기술", 16, "반도체/제조 설비기술"),
        ("양산기술", 16, "반도체 양산기술"),
        ("생산기술", 15, "제조 생산기술"),
        ("현장실습", 16, "실무 현장실습"),
        ("추천채용", 14, "교내 추천채용"),
        ("영커리언스", 12, "지자체·기업 직무인턴"),
        ("ipp", 16, "장기 현장실습"),
        ("창의설계", 16, "교내 설계 경진대회"),
        ("동문선배", 15, "동문 진로 특강"),
        ("수강신청", 14, "학과 수강 안내"),
        ("설계교과목", 18, "필수 설계순서 안내"),
        ("학부연구생", 18, "연구실 실무경험"),
        ("신뢰성", 14, "하드웨어 신뢰성"),
        ("emc", 14, "전자파/신뢰성 평가"),
        ("전자파", 14, "EMC 평가 직무"),
        ("계측", 13, "계측/평가 직무"),
        ("광학", 13, "광학/레이저 직무"),
        ("레이저", 13, "광학/레이저 직무"),
        ("패키징", 14, "반도체 패키징"),
        ("전장", 12, "자동차 전장"),
        ("클린룸", 15, "팹/클린룸 현장"),
        ("설비", 12, "설비·장비 관련"),
        ("품질관리", 13, "제조 품질관리"),
        ("품질보증", 14, "품질보증(QA)"),
        ("품질", 11, "품질·제조 직무"),
        ("하드웨어", 11, "HW 직무"),
        ("rf", 12, "RF/초고주파 직무"),
        ("현대모비스", 14, "전장/구매/신뢰성 대기업"),
        ("lg에너지솔루션", 13, "배터리 핵심 대기업"),
        ("lg이노텍", 14, "광학/기판/품질 대기업"),
        ("삼성전기", 15, "AI 서버 MLCC·FC-BGA 대기업"),
        ("삼성sdi", 13, "배터리 핵심 대기업"),
        ("sk온", 12, "배터리 핵심 대기업"),
        ("한화에어로스페이스", 14, "방산 대기업"),
        ("한화시스템", 14, "방산/IPS/품질 대기업"),
        ("lig넥스원", 14, "방산/HW/IPS 대기업"),
    ]
    mid_pos = [
        ("무료", 6, "무료 참여"),
        ("수료증", 6, "수료증 발급"),
        ("수당", 6, "활동/교육 수당"),
        ("장학", 6, "장학 혜택"),
        ("채용공고", 12, "기업 채용공고"),
        ("공개채용", 10, "신입 공채"),
        ("인턴", 10, "인턴십"),
        ("신입", 8, "신입 채용"),
        ("채용", 7, "채용 소식"),
        ("설명회", 11, "채용설명회"),
        ("오픈캠퍼스", 13, "캠퍼스 채용행사"),
        ("교육생", 11, "실무 교육생 모집"),
        ("수강생", 10, "교육 수강 모집"),
        ("사전등록", 10, "무료 사전등록"),
        ("원서접수", 10, "원서 접수"),
        ("박람회", 9, "산업/채용 박람회"),
        ("현직자", 9, "현직자 멘토링"),
        ("멘토링", 8, "직무 멘토링"),
        ("대학생", 6, "대학생 대상"),
        ("모집", 6, "교육/참가 모집"),
        ("공모전", 5, "공모전"),
        ("장학생", 10, "산학 장학생"),
    ]
    explore_signals = [
        ("융기원", -14, "경기 지역 기관"),
        ("충북", -15, "타 지역(충북)"),
        ("경북", -15, "타 지역(경북)"),
        ("구미", -15, "타 지역(구미)"),
        ("부산", -15, "타 지역(부산)"),
        ("대구", -15, "타 지역(대구)"),
        ("광주", -12, "타 지역(광주)"),
        ("전남", -15, "타 지역(전남)"),
        ("전북", -15, "타 지역(전북)"),
        ("강원", -15, "타 지역(강원)"),
        ("제주", -15, "타 지역(제주)"),
        ("경남", -15, "타 지역(경남)"),
        ("충남", -14, "타 지역(충남)"),
        ("프론트엔드", -20, "순수 SW 개발 성격"),
        ("백엔드", -20, "순수 SW 개발 성격"),
        ("풀스택", -20, "순수 SW 개발 성격"),
        ("웹개발", -20, "순수 SW 개발 성격"),
        ("앱개발", -20, "순수 SW 개발 성격"),
        ("그룹웨어 개발자", -20, "순수 SW 부트캠프"),
        ("클라우드 개발자", -18, "순수 SW 부트캠프"),
        ("게임개발", -20, "게임 SW 성격"),
        ("sw개발", -18, "순수 SW 개발 성격"),
        ("소프트웨어 개발", -18, "순수 SW 개발 성격"),
        ("spring", -18, "백엔드 SW 개발 성격"),
        ("react", -18, "프론트엔드 SW 개발 성격"),
        ("kubernetes", -18, "클라우드 SW 개발 성격"),
        ("c++", -18, "C/C++ 개발 성격"),
        ("verilog", -16, "HDL/디지털설계 코딩 비중"),
        ("systemverilog", -16, "검증 코딩 비중"),
        ("펌웨어", -16, "C/펌웨어 개발 비중"),
        ("임베디드", -16, "C/임베디드 SW 성격"),
        ("firmware", -16, "펌웨어 개발 성격"),
        ("embedded", -14, "임베디드 SW 성격"),
        ("sw융합트랙", -14, "SW 트랙 성격"),
        ("해커톤", -14, "개발 해커톤"),
        ("순수수학", -18, "순수 수학 이론 연구"),
        ("이론물리", -16, "고등 이론 연구"),
        ("고전", -16, "일반 교양 행사"),
        ("글쓰기", -14, "일반 비교과"),
        ("튜터링", -10, "기초 학습 프로그램"),
        ("광진구", -10, "일반 지역 공모전"),
    ]

    for kw, pts, label in strong_pos:
        if _kw_match(kw, text):
            score += pts
            if label not in hits:
                hits.append(label)

    hw_tool_matched = False
    for kw, pts, label in HW_TOOL_SIGNALS:
        if _kw_match(kw, text):
            hw_tool_matched = True
            score += pts
            if label not in hits:
                hits.append(label)

    if "python" in text or "파이썬" in text:
        if any(k in text for k in ("웹", "앱", "django", "fastapi", "flask", "백엔드", "프론트엔드")):
            score -= 14
            if "순수 SW 개발 성격" not in notes:
                notes.append("순수 SW 개발 성격")
        elif signals["has_eng_ctx"] or hw_tool_matched or any(k in text for k in ("데이터 분석", "수율", "계측", "자동화", "품질")):
            hw_tool_matched = True
            score += 8
            if "HW 데이터/계측 활용(Python)" not in hits:
                hits.append("HW 데이터/계측 활용(Python)")

    for kw, pts, label in mid_pos:
        if kw in text:
            score += pts
            if len(hits) < 3 and label not in hits:
                hits.append(label)

    # 지방 감산 (단, 온라인 병행 또는 지역무관인 경우 면제)
    is_remote_ok = any(k in text for k in ("온라인", "비대면", "지역무관", "서울", "수도권", "수원", "광교", "판교", "인천", "경기"))
    for kw, pts, label in explore_signals:
        if is_remote_ok and label.startswith("타 지역"):
            continue
        matched = (
            bool(re.search(rf"(?<![a-z0-9]){re.escape(kw)}(?![a-z0-9])", text, flags=re.I))
            if (kw.isascii() and len(kw) <= 6)
            else (kw in text)
        )
        if matched:
            score += pts
            if label not in notes:
                notes.append(label)

    if not _is_negated_coding_mention(text) and not hw_tool_matched:
        if "코딩" in text:
            score -= 14
            if "코딩 비중 높음" not in notes:
                notes.append("코딩 비중 높음")
        if "프로그래밍" in text:
            score -= 14
            if "SW 개발 성격" not in notes:
                notes.append("SW 개발 성격")

    if any(k in title_low for k in ("건설", "토목", "건축", "조경")) and not any(
        k in title_low for k in ("반도체", "클린룸", "팹", "fab")
    ):
        score -= 12
        if "건설/토목 업종(참고)" not in notes:
            notes.append("건설/토목 업종(참고)")

    if source_type == "news":
        if any(k in title_low for k in ("모집", "접수", "사전등록", "교육생", "수강생", "오픈캠퍼스", "채용설명회")) and not signals["news_noise_hits"]:
            score += 6
        if "세종대" in text and any(k in title_low for k in ("세미나", "특강", "멘토링")) and signals["has_eng_ctx"]:
            score += 10
            if "교내 전공 세미나" not in hits:
                hits.append("교내 전공 세미나")

    # 기관별 수도권/온라인 가산
    if source_group in ("idec", "kanc", "ksia", "ktl", "work24", "jobalio", "ust", "dodream"):
        if source_group in ("idec", "kanc", "ksia"):
            score += 8
            if any(loc in text for loc in ("온라인", "서울", "수원", "광교", "한양대", "광운대", "성균관", "고려대", "연세대", "본센터", "판교")):
                score += 6
                if "수도권/온라인 우선" not in hits and len(hits) < 3:
                    hits.append("수도권/온라인 우선")
        elif source_group == "work24" and ("지역무관" in text or "서울" in text or "경기" in text):
            score += 6
        elif source_group == "jobalio" and any(k in text for k in ("체험형", "청년인턴")) and not signals["hard_off_hits"]:
            score += 8
            if any(loc in text for loc in ("서울", "경기", "인천", "수도권")):
                score += 5
        elif source_group == "dodream" and not signals["hard_off_hits"]:
            score += 8

    if source_type == "saramin":
        if any(k in text for k in ("엔지니어", "기술영업", "고객품질", "기술구매", "상품기획", "공정", "설비", "장비", "품질", "신뢰성", "인증", "fse", "fae", "계측")):
            score += 6

    if source_type == "school" and not signals["hard_off_hits"] and not (signals["non_target_job_hits"] and not signals["has_eng_ctx"]):
        score += 10

    score = apply_score_guardrails(score, item, signals)

    if signals["hard_off_hits"]:
        reason = f"참고/탐색(타겟 외): {', '.join(signals['hard_off_hits'][:2])} — 현재 진로 조건과 불일치"
    elif signals["non_target_job_hits"] and not signals["has_eng_ctx"]:
        reason = f"참고/탐색(비공학 직무): {', '.join(signals['non_target_job_hits'][:2])} — 전자공학 타겟 외"
    elif signals["news_noise_hits"] and score < 70:
        reason = f"참고/탐색: {', '.join(signals['news_noise_hits'][:2])} — 직접 지원 공고 아님"
    elif signals["crit_hits"]:
        stale_tag = " (이전 학기)" if signals["is_stale_school"] else ""
        reason = f"강력 추천 [25핵심]{stale_tag}: {', '.join(signals['crit_hits'][:3])} 확인 필요"
    elif score >= 70:
        reason = f"강력 추천: {', '.join(hits[:3]) or '전공/현장 직무'} 높은 연관성"
    elif notes:
        reason = f"참고/탐색: {', '.join(notes[:2])} — 직접 타겟은 아니나 필요 시 참고"
    else:
        reason = "참고/탐색: 일반 취업·교내 활동으로 관심 시 확인 권장"

    return score, reason, signals


def _call_gemini_chunk(session: requests.Session, model: str, chunk: list, verbose: bool = False) -> dict | None:
    compact = [
        {"id": it["id"], "source_type": it["source_type"], "category": it["category"], "source": it["source"], "title": it["title"], "summary": it.get("summary", "")[:90]}
        for it in chunk
    ]
    prompt = f"""너는 전자공학 2학년 진급(단일전공, 공학인증 ABEEK 필수, 학사 졸업, 순수 SW/C 코딩·고등수학 심화 비선호, 문과형 소통·기획·협업 강점 + 반도체/장비/계측/품질/전장 관심) 학생의 커리어 OS 채점기야.
아래 항목들의 적합도 점수(15~98)와 1줄 이유를 순수 JSON 배열로만 반환해.

[채점 규칙]
- 85~98점: 핵심 학사/ABEEK 공지(전자소자설계, 공정실험, 기초광학실험, 기초전자물리, 폐강, 증원, 추가 개설, 확약서, 연구실인턴십, 안전교육, 현장실습), 2학년 지금 참여 가능한 무료 실습·전시회(KANC 오픈팹, 나노종합기술원, IDEC, KSIA 반도체아카데미, SEMICON Korea, 미래내일 일경험, 대학생 첫 경력), 공기업 체험형 청년인턴/UST 연구인턴십, 문과×공대 저수학 1티어 직무(B2B 기술영업 TSE, FAE, 고객품질 CQE, 기술구매 SCM, 상품기획 PM, 규격인증시험 KTC/KTL/KSA/EU CRA/해외인증/KnowTBT, 방산 IPS), 2027~2030 슈퍼사이클 전력·패키징·장비사(ASML/AMAT/램리서치/TEL/KLA/키사이트/안리쓰/TI/인피니언/한화세미텍/효성중공업/HD현대일렉트릭/LS일렉트릭/일진전기/삼성전기)
- 70~84점: 전공 직무 설명회/세미나/현장실습/산학장학생/동문 특강/대기업·소부장(삼성/SK/모비스/세메스/원익/한미/한화세미텍/효성중공업/HD현대·LS일렉트릭/일진전기/삼성전기) 공정·설비·품질·신뢰성·HVDC/전력기기·TC본더/하이브리드본딩·FSE 채용·인턴, LabVIEW/PLC/SPC/SPICE/계측자동화/ISO·6시그마 교육
- 40~69점: 일반 비교과, 기업 논란·사과·국감 기사, 종료된 수료식/성료 사후 보도, 비공식 블로그, 단순 동향 기사, 순수 웹/앱/C/RTL/펌웨어 개발 비중 높음, 타 지역 대면 필수, 단순 현장 오퍼레이터
- 15~39점: 명확한 타겟 외(비공학 디자인·마케팅·경리·회계·총무·운전·의료/간호/사회복지 등, AI 광고/웹툰/영상 공모전, 특수자격/고졸 전형)

목록:
{json.dumps(compact, ensure_ascii=False)}

출력 형식:
[{{"id": "항목id", "score": 82, "reason": "한 줄 핵심 추천/분류 이유"}}]"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        res = session.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
            json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.15, "responseMimeType": "application/json"}},
            timeout=35,
        )
        if not res.ok:
            if verbose:
                print(f"  [!] Gemini {model} 응답 오류: HTTP {res.status_code}")
            return None
        raw_text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
        cleaned = re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$", "", raw_text.strip(), flags=re.I).strip()
        results = json.loads(cleaned)
        if not isinstance(results, list):
            return None
        return {r["id"]: r for r in results if isinstance(r, dict) and "id" in r}
    except Exception as e:
        if verbose:
            print(f"  [!] Gemini {model} 예외: {type(e).__name__}")
        return None


def score_batch_with_gemini(session: requests.Session, items: list, verbose: bool = False) -> tuple[bool, str]:
    if not GEMINI_API_KEY or not items:
        return False, ""

    chunk_size = 45
    chunks = [items[i:i + chunk_size] for i in range(0, len(items), chunk_size)]

    for model in GEMINI_MODELS:
        score_map, ok_chunks = {}, 0
        for idx, chunk in enumerate(chunks):
            part = _call_gemini_chunk(session, model, chunk, verbose=verbose)
            if part is None:
                if idx == 0:
                    break
                continue
            score_map.update(part)
            ok_chunks += 1

        if ok_chunks == 0:
            continue

        for it in items:
            local_score, local_reason, signals = score_item_locally(it)
            has_non_target_pure = bool(signals.get("non_target_job_hits")) and not signals.get("has_eng_ctx", False)
            if it["id"] in score_map:
                try:
                    ai_raw = int(score_map[it["id"]].get("score", local_score))
                except (TypeError, ValueError):
                    ai_raw = local_score
                final_score = apply_score_guardrails(ai_raw, it, signals)
                ai_reason = strip_control_chars(str(score_map[it["id"]].get("reason", ""))).strip()[:95]
                if signals["hard_off_hits"] or has_non_target_pure:
                    final_reason = local_reason
                elif signals["news_noise_hits"] and final_score < 70:
                    final_reason = local_reason
                elif signals["crit_hits"] and not ai_reason.startswith("강력 추천 [25핵심]"):
                    stale_tag = " (이전 학기)" if signals.get("is_stale_school") else ""
                    final_reason = f"강력 추천 [25핵심]{stale_tag}: {ai_reason or local_reason}"[:95]
                else:
                    final_reason = ai_reason or local_reason
            else:
                final_score = local_score
                final_reason = local_reason

            it["match_score"] = final_score
            it["match_tier"] = "high" if final_score >= 70 else "explore"
            it["match_reason"] = final_reason
            it["stage_fit"] = classify_stage_fit(it)
            enrich_item_metadata(it)
            if signals["crit_hits"] and "25핵심" not in it["tags"]:
                it["tags"].append("25핵심")

        return True, model

    return False, ""
