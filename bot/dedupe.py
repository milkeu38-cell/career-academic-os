import hashlib
import re
import urllib.parse
from datetime import datetime
from difflib import SequenceMatcher

# 중복 판별 전용 불용어 (서로 다른 기관 오탐 방지)
DEDUPE_STOPWORDS = {
    "기자", "오늘", "진행", "개최", "실시", "추진", "예정", "관련", "위한", "통해", "대한",
    "있다", "한다", "연다", "열어", "나서", "본격", "최대", "국내", "글로벌", "올해", "이번",
    "뉴스", "보도", "안내", "공고", "대학생", "학부생", "학부", "청년", "모집", "교육생",
    "참가자", "지원", "지원자", "접수", "시작", "운영", "프로그램", "사업", "산업", "분야",
    "반도체", "교육", "실습", "취업", "채용", "인턴", "신입", "상반기", "하반기",
    "2025", "2026", "2027", "2025년", "2026년", "2027년", "1학기", "2학기",
    "종합", "단독", "속보", "포토", "이슈", "특집", "학과", "공지", "세종대", "세종대학교",
    "내일은", "직장인", "현직자", "미래", "양성", "시스템",
}

ALIAS_REPLACEMENTS = [
    (r"화성특례시|화성시", "화성"),
    (r"반도체\s*설계\s*교육\s*센터", "idec"),
    (r"한국\s*나노\s*기술원", "한국나노기술원"),
    (r"나노\s*종합\s*기술원", "나노종합기술원"),
    (r"시스템\s*반도체", "반도체"),
    (r"asml\s*코리아|asml\s*korea", "asml"),
    (r"sk\s+하이닉스", "sk하이닉스"),
    (r"삼성\s+전자", "삼성전자"),
    (r"삼성\s+전기", "삼성전기"),
    (r"삼성\s+sdi", "삼성sdi"),
    (r"lg\s+에너지솔루션", "lg에너지솔루션"),
    (r"lg\s+이노텍", "lg이노텍"),
    (r"lg\s+전자", "lg전자"),
    (r"현대\s+모비스", "현대모비스"),
    (r"hl\s*만도", "hl만도"),
    (r"db\s*하이텍", "db하이텍"),
    (r"도쿄\s*일렉트론(?:\s*코리아)?", "도쿄일렉트론"),
    (r"어플라이드\s*머티어리얼즈(?:\s*코리아)?", "어플라이드머티어리얼즈"),
    (r"램\s*리서치(?:\s*코리아)?", "램리서치"),
    (r"k\.?l\.?a\.?(?:\s*코리아)?", "kla"),
    (r"원익\s*아이피에스|원익\s*ips", "원익ips"),
    (r"한화\s*에어로스페이스", "한화에어로스페이스"),
    (r"한화\s*시스템", "한화시스템"),
    (r"lig\s*넥스원", "lig넥스원"),
    (r"키사이트\s*테크놀로지스(?:\s*코리아)?", "키사이트"),
    (r"안리쓰(?:\s*코리아)?", "안리쓰"),
    (r"로데\s*슈바르즈(?:\s*코리아)?", "로데슈바르즈"),
    (r"텍사스\s*인스트루먼트(?:\s*코리아)?", "텍사스인스트루먼트"),
    (r"채용\s+설명회", "채용설명회"),
    (r"공개\s+채용|공채", "공개채용"),
    (r"신입\s+채용", "신입채용"),
    (r"수시\s+채용", "수시채용"),
    (r"장기\s*현장\s*실습|현장\s+실습", "현장실습"),
    (r"공정\s+실습", "공정실습"),
    (r"추가\s+개설", "추가개설"),
    (r"연구실\s+인턴십", "연구실인턴십"),
    (r"기초\s*광학\s*및\s*실험", "기초광학실험"),
    (r"전자소자\s+공정실험", "전자소자공정실험"),
    (r"반도체\s+공정실험", "반도체공정실험"),
    (r"인턴십", "인턴"),
    (r"모집공고", "모집"),
]

# 날짜 근접(±3일) 중복 압축용 핵심 이벤트 키워드
EVENT_KEYS = [
    "공개채용", "신입채용", "수시채용", "채용설명회", "채용연계", "경진대회",
    "공모전", "오픈캠퍼스", "상담회", "박람회", "현장실습", "장기인턴",
    "아카데미", "부트캠프", "공정실습", "산학장학생", "세미나", "특강", "트랙",
]

# 조사 제거 대상(경기도/강원도 등 지명 보호를 위해 '도' 제외)
_JOSA_RE = re.compile(r"(?:에서|부터|까지|으로|은|는|을|를|과|와)$")


def stable_id(prefix: str, key: str) -> str:
    return f"{prefix}-{hashlib.sha1(key.encode('utf-8')).hexdigest()[:10]}"


def safe_http_url(url: str, fallback: str = "") -> str:
    candidate = (url or "").strip()
    if not candidate:
        return fallback
    parsed = urllib.parse.urlparse(candidate)
    if parsed.scheme in ("http", "https") and parsed.netloc:
        return candidate
    return fallback


def canonical_url(url: str) -> str:
    safe = safe_http_url(url)
    if not safe:
        return ""
    parsed = urllib.parse.urlparse(safe)
    tracking_keys = {"oc", "ref", "fbclid", "gclid"}
    q_pairs = sorted(
        (k, v)
        for k, v in urllib.parse.parse_qsl(parsed.query, keep_blank_values=False)
        if not k.lower().startswith("utm_") and k.lower() not in tracking_keys
    )
    return urllib.parse.urlunparse((
        parsed.scheme.lower(),
        parsed.netloc.lower(),
        parsed.path.rstrip("/"),
        "",
        urllib.parse.urlencode(q_pairs),
        "",
    ))


def normalize_title(title: str) -> str:
    s = (title or "").lower()
    s = re.sub(r"\[[^\]]{1,14}\]", " ", s)
    s = re.sub(r"\((?:종합|\d+보|속보|단독|공지|필독|수정|재공지)\)", " ", s)
    s = re.sub(r"[‘’“”\"'…·•–—]+", " ", s)
    for pat, repl in ALIAS_REPLACEMENTS:
        s = re.sub(pat, repl, s, flags=re.I)
    s = re.sub(r"[^가-힣a-z0-9\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _strip_josa(tok: str) -> str:
    if len(tok) >= 3:
        stripped = _JOSA_RE.sub("", tok)
        if len(stripped) >= 2:
            return stripped
    return tok


def core_tokens(norm_title: str) -> set:
    result = set()
    for raw in re.findall(r"[가-힣a-z0-9]{2,}", norm_title):
        t = _strip_josa(raw)
        if t.endswith("의") and len(t) >= 4:
            t = t[:-1]
        if len(t) >= 2 and t not in DEDUPE_STOPWORDS and not re.fullmatch(r"\d+(?:일|월|개|명|회|기|년)", t):
            result.add(t)
    return result


def char_bigrams(norm_title: str) -> set:
    compact = norm_title.replace(" ", "")
    if len(compact) < 2:
        return {compact} if compact else set()
    return {compact[i:i + 2] for i in range(len(compact) - 1)}


def _parse_iso_date(date_str: str):
    if not date_str:
        return None
    m = re.search(r"(20\d{2}-\d{2}-\d{2})", date_str)
    if not m:
        return None
    try:
        return datetime.strptime(m.group(1), "%Y-%m-%d").date()
    except ValueError:
        return None


def _extract_event_keys(norm_title: str) -> set:
    return {ek for ek in EVENT_KEYS if ek in norm_title}


def build_dedupe_record(title: str, url: str, pub_date: str = "") -> dict:
    norm = normalize_title(title)
    toks = core_tokens(norm)
    raw_head = re.findall(r"[가-힣a-z0-9]{2,}", norm)
    head_entity = _strip_josa(raw_head[0]) if raw_head else ""
    return {
        "raw": title,
        "norm": norm,
        "tokens": toks,
        "bigrams": char_bigrams(norm),
        "url": canonical_url(url),
        "date": _parse_iso_date(pub_date),
        "events": _extract_event_keys(norm),
        "head_entity": head_entity,
    }


def _is_near_date(d1, d2, window_days: int = 3) -> bool:
    if not d1 or not d2:
        return False
    return abs((d1 - d2).days) <= window_days


def is_duplicate_record(candidate: dict, existing: list, seen_urls: set) -> bool:
    if candidate["url"] and candidate["url"] in seen_urls:
        return True
    c_norm = candidate["norm"]
    c_toks = candidate["tokens"]
    c_bg = candidate["bigrams"]
    if not c_norm:
        return True

    for old in existing:
        o_norm = old["norm"]
        if c_norm == o_norm:
            return True
        if SequenceMatcher(None, c_norm, o_norm).ratio() >= 0.60:
            return True

        o_toks = old["tokens"]
        if c_toks and o_toks:
            shared = c_toks & o_toks
            inter = len(shared)
            union = len(c_toks | o_toks)
            min_len = min(len(c_toks), len(o_toks))

            if union and (inter / union) >= 0.48:
                return True
            if min_len >= 2 and (inter / min_len) >= 0.70:
                return True

            # 날짜 근접(±3일) 유사 보도기사 압축
            if _is_near_date(candidate["date"], old["date"], window_days=3):
                if inter >= 3:
                    return True
                if inter >= 2 and min_len >= 2 and (inter / min_len) >= 0.55:
                    return True
                shared_events = candidate["events"] & old["events"]
                if shared_events and (inter >= 2 or (candidate["head_entity"] and candidate["head_entity"] == old["head_entity"])):
                    return True

        o_bg = old["bigrams"]
        if len(c_bg) >= 6 and len(o_bg) >= 6:
            bg_union = len(c_bg | o_bg)
            if bg_union and (len(c_bg & o_bg) / bg_union) >= 0.48:
                return True

    return False