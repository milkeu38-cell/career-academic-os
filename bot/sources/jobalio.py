from __future__ import annotations

import re
import urllib.parse

import requests
from bs4 import BeautifulSoup

from config import JOBALIO_URL
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, safe_http_url, stable_id
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
    polite_sleep,
)

# 잡알리오 타겟 공기업·출연연 및 직무 키워드
JOBALIO_MAJOR_ORGS = (
    "한국전력", "한전", "한국수력원자력", "한국남동발전", "한국중부발전", "한국서부발전",
    "한국남부발전", "한국동서발전", "한국가스공사", "한국수자원공사", "한국철도공사",
    "인천국제공항", "한국공항공사", "대한무역투자진흥공사", "kotra", "한국산업기술시험원",
    "한국전자통신연구원", "한국과학기술연구원", "한국기계연구원", "한국표준과학연구원",
    "한국전기연구원", "한국재료연구원", "한국에너지기술연구원", "한국방송통신전파진흥원",
    "한국인터넷진흥원", "한국정보통신기술협회", "국가철도공단", "국방과학연구소",
    "국방기술품질원", "국방기술진흥연구소", "한국국방연구원", "한국항공우주연구원", "한국원자력연구원",
    "한국나노기술원", "한국광기술원", "한국산업기술기획평가원", "한국산업단지공단",
    "한국지역난방공사", "한국석유공사", "한국도로공사", "한국환경공단", "한국교통안전공단",
    "한국토지주택공사", "한국주택금융공사", "주택도시보증공사",
)

JOBALIO_TARGET_KWS = (
    "전기", "전자", "반도체", "품질", "인증", "시험", "통신", "방송", "전파",
    "기술", "연구", "계측", "설비", "장비", "신뢰성", "제어", "전력", "광학",
    "행정", "사무", "청년인턴", "체험형", "일반직", "신입", "채용형",
)

JOBALIO_DROP_KWS = (
    "장애인", "장애전형", "보훈", "고졸", "의료요원", "진료교수", "간호", "약사", "의사",
    "사회복지", "요양", "조리", "운전", "미화", "경비", "시설관리원", "일용직",
    "우편물구분", "단기노무원", "환경미화", "치과", "임상병리", "방사선사",
    "물리치료", "작업치료", "보육교사", "영양사", "위생원", "장서각", "한국학중앙연구원",
)

JOBALIO_METRO_LOCS = ("서울", "경기", "인천", "수도권", "전국")


def _normalize_alio_deadline(raw: str) -> tuple[str, str]:
    s = clean_board_title(raw)
    dday_m = re.search(r"(D-\d+|D-day)", s, flags=re.I)
    m_short = re.search(r"(\d{2})\.(\d{2})\.(\d{2})", s)
    iso = f"20{m_short.group(1)}-{m_short.group(2)}-{m_short.group(3)}" if m_short else ""
    if iso and dday_m:
        return f"마감 {iso} ({dday_m.group(1)})", iso
    if iso:
        return f"마감 {iso}", iso
    return s[:28] or "진행중", ""


class JobAlioSource(BaseSource):
    source_id = "jobalio"
    source_name = "잡알리오(공기업·체험인턴)"
    source_group = "jobalio"

    @staticmethod
    def parse_recruit_html(
        html: str,
        mode: str,
        seen_records: list,
        seen_urls: set,
        limit: int = 12,
    ) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        collected: list[dict] = []

        for tr in soup.select("table tbody tr"):
            if len(collected) >= limit:
                break
            a = tr.find("a", href=re.compile(r"recruitview\.do"))
            if not a:
                continue
            tds = [clean_board_title(td.get_text(" ", strip=True)) for td in tr.find_all("td")]
            if len(tds) < 8:
                continue

            # Columns: [chk, no, title, org, location, hire_type, reg_date, deadline, status]
            title = clean_board_title(a.get_text(" ", strip=True)) or tds[2]
            org = tds[3]
            loc = tds[4]
            hire_type = tds[5]
            deadline_raw = tds[7]
            status = tds[8] if len(tds) > 8 else "진행중"

            if "마감" in status or "종료" in status or re.search(r"D\+\d+", deadline_raw, flags=re.I):
                continue

            hay = f"{title} {org} {hire_type}".lower()
            if any(bad in hay for bad in JOBALIO_DROP_KWS):
                continue

            is_intern = "체험형" in hire_type or "체험형" in title or "청년인턴" in hire_type
            is_major_org = any(mo.lower() in org.lower() for mo in JOBALIO_MAJOR_ORGS)
            is_metro = any(ml in loc for ml in JOBALIO_METRO_LOCS)
            has_kw = any(kw in hay for kw in JOBALIO_TARGET_KWS)

            if not has_kw:
                continue
            # 지방 소규모 기관·병원 공고 필터링 (수도권 또는 주요 공기업/출연연 우선)
            if "병원" in org or "의료원" in org:
                continue
            if not (is_metro or is_major_org):
                continue

            href = (a.get("href") or "").strip()
            link = safe_http_url(urllib.parse.urljoin(JOBALIO_URL, href), fallback=JOBALIO_URL)
            deadline_str, iso_date = _normalize_alio_deadline(deadline_raw)

            record = build_dedupe_record(f"{org} {title}", link, iso_date)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            elig = "public_intern" if is_intern else "upper_3rd_plus"
            stage = "now_2nd" if is_intern else "future_jd"
            tags = ["잡알리오", hire_type[:16] or "공공기관", loc[:14] or "전국"]
            if is_intern:
                tags.append("체험형청년인턴")

            collected.append(
                {
                    "id": stable_id("alio", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": stage,
                    "eligibilityTag": elig,
                    "benefitTag": "공기업 체험인턴" if is_intern else "공공기관 공채",
                    "sourceGroup": "jobalio",
                    "category": "장비/현장",
                    "title": f"[알리오·{org}] {title}",
                    "source": org,
                    "tags": tags,
                    "deadline": deadline_str,
                    "summary": (
                        f"[잡알리오 · {org}] {hire_type} · 근무지: {loc} · "
                        f"{'대학생/청년 체험형 인턴 기회' if is_intern else '공공기관 전기·전자·기술 공채 JD'}."
                    )[:155],
                    "url": link,
                    "_sort_date": iso_date,
                }
            )
        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        collected: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        notes: list[str] = []
        ok_calls = 0

        queries = [
            ("체험인턴p1", {"work_type": "R1060", "location": ["R3010", "R3011", "R3017"], "pageNo": "1"}, 8),
            ("체험인턴p2", {"work_type": "R1060", "location": ["R3010", "R3011", "R3017"], "pageNo": "2"}, 8),
            ("전기전자·통신p1", {"detail_code": ["R600019", "R600020", "R600025"], "pageNo": "1"}, 8),
            ("전기전자·통신p2", {"detail_code": ["R600019", "R600020", "R600025"], "pageNo": "2"}, 8),
        ]

        for idx, (label, params, limit) in enumerate(queries):
            if idx > 0:
                polite_sleep()
            try:
                res = session.get(JOBALIO_URL, params=params, timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                ensure_response_encoding(res)
                items = self.parse_recruit_html(res.text, label, seen_records, seen_urls, limit=limit)
                collected.extend(items)
                ok_calls += 1
                notes.append(f"{label} {len(items)}건")
            except Exception as exc:
                notes.append(f"{label} 오류({type(exc).__name__})")

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_calls > 0,
            items=collected,
            note=" | ".join(notes),
            error="" if ok_calls > 0 else "잡알리오 조회 실패",
        )
