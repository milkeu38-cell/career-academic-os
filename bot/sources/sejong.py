from __future__ import annotations

import urllib.parse

import requests
from bs4 import BeautifulSoup

from config import (
    ACCRED_KEYWORDS,
    CRITICAL_25_SCHOOL_KEYWORDS,
    NOTICE_CAREER_KEYWORDS,
    SCHOOL_IGNORE_KEYWORDS,
    SEJONG_BOARDS,
    SEJONG_JOB_ALLOW_KEYWORDS,
    SEJONG_JOB_IGNORE_KEYWORDS,
)
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, safe_http_url, stable_id
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
    extract_board_date,
    polite_sleep,
)

SEJONG_JOB_STRONG_ENG = (
    "반도체", "전자", "전기", "설비", "장비", "공정", "신뢰성", "계측",
    "광학", "전장", "배터리", "fse", "fae", "tse", "cqe", "scm", "ips",
    "엔지니어", "hw", "rf", "기술영업", "고객품질", "기술구매", "규격", "인증",
)

SEJONG_GENERAL_ALLOW_KEYWORDS = (
    "현장실습", "ipp", "공모전", "경진대회", "학술제", "창의설계",
    "반도체", "전자", "공과대", "인공지능융합", "산학", "인턴", "멘토링",
    "취업", "채용", "박람회", "특강", "장학", "비교과",
)

SEJONG_ACADEMIC_ALLOW_KEYWORDS = (
    "현장실습", "공학인증", "abeek", "수강신청", "재수강", "졸업요건",
    "졸업사정", "졸업인증", "계절학기", "학점교류", "설계교과목", "폐강", "증원",
)


def has_critical_25_kw(title: str) -> bool:
    t_low = title.lower()
    return any(kw.lower() in t_low for kw, _, _ in CRITICAL_25_SCHOOL_KEYWORDS)


class SejongSource(BaseSource):
    source_id = "sejong"
    source_name = "세종대 공식·학과 공지"
    source_group = "sejong"

    @staticmethod
    def parse_board_html(
        html: str,
        board: dict,
        seen_records: list,
        seen_urls: set,
    ) -> tuple[list[dict], int, int, int]:
        tag_map = {
            "employment": "홍보/취업",
            "accreditation": "공학인증",
            "notice": "학과공지",
            "sejong_job": "본교취업",
            "sejong_general": "본교일반",
            "sejong_academic": "본교학사",
        }
        b_name, b_url, mode, limit = board["name"], board["url"], board["mode"], board["limit"]
        soup = BeautifulSoup(html, "html.parser")
        candidates = soup.select("table tbody tr a, .b-title-box a, .board-list a")
        if not candidates:
            candidates = [
                a
                for a in soup.find_all("a", href=True)
                if any(k in a.get("href", "") for k in ("articleNo", "mode=view", "seq="))
            ]

        items: list[dict] = []
        scanned, passed, deduped = 0, 0, 0

        for a in candidates:
            if passed >= limit:
                break
            title = clean_board_title(a.get_text(" ", strip=True))
            if len(title) < 5:
                continue
            href = (a.get("href") or "").strip()
            link = (
                b_url
                if (not href or href.startswith("#") or href.lower().startswith("javascript"))
                else safe_http_url(urllib.parse.urljoin(b_url, href), fallback=b_url)
            )
            date_str, iso_date = extract_board_date(a)

            record = build_dedupe_record(title, link if link != b_url else "", iso_date)
            if is_duplicate_record(record, seen_records, seen_urls):
                deduped += 1
                continue

            scanned += 1
            is_crit = has_critical_25_kw(title)
            t_low = title.lower()

            if mode == "notice" and not is_crit:
                if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS) or not any(
                    kw in title for kw in NOTICE_CAREER_KEYWORDS
                ):
                    continue
            elif mode == "accreditation" and not is_crit:
                if not any(kw in title for kw in ACCRED_KEYWORDS):
                    continue
            elif mode == "employment" and not is_crit:
                if any(ig in title for ig in ("분실물", "셔틀", "주차", "단수", "정전")):
                    continue
            elif mode == "sejong_job" and not is_crit:
                if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS + ["자주 묻는 질문", "교내 행정인력"]):
                    continue
                has_strong_eng = any(k in t_low for k in SEJONG_JOB_STRONG_ENG)
                if not has_strong_eng and any(ig in title for ig in SEJONG_JOB_IGNORE_KEYWORDS):
                    continue
                if not any(kw.lower() in t_low for kw in SEJONG_JOB_ALLOW_KEYWORDS):
                    continue
            elif mode == "sejong_general" and not is_crit:
                if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS):
                    continue
                if not any(kw in t_low for kw in SEJONG_GENERAL_ALLOW_KEYWORDS):
                    continue
            elif mode == "sejong_academic" and not is_crit:
                if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS):
                    continue
                if not any(kw in t_low for kw in SEJONG_ACADEMIC_ALLOW_KEYWORDS):
                    continue

            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            tags = [tag_map.get(mode, "교내"), "자동수집"]
            if is_crit:
                tags.append("25핵심")
            if "현장실습" in title:
                tags.append("현장실습")

            items.append(
                {
                    "id": stable_id(f"aixee-{mode}", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "school",
                    "sourceGroup": "sejong",
                    "eligibilityTag": "campus_must",
                    "title": title,
                    "source": b_name,
                    "category": "교내/연구",
                    "tags": tags,
                    "deadline": date_str if iso_date else "학과 게시",
                    "summary": (
                        f"{'[25학번 핵심 확인] ' if is_crit else ''}"
                        f"[{b_name}] 게시판에서 자동 수집된 교내 공지/취업 정보입니다."
                    ),
                    "url": link,
                    "_sort_date": iso_date,
                }
            )
            passed += 1

        return items, scanned, passed, deduped

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        matched_items: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        summary_parts: list[str] = []
        ok_boards = 0

        for idx, board in enumerate(SEJONG_BOARDS):
            if idx > 0:
                polite_sleep()
            b_name, b_url = board["name"], board["url"]
            short = b_name.replace("세종대 ", "")
            try:
                res = session.get(b_url, timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                ensure_response_encoding(res)
                items, scanned, passed, deduped = self.parse_board_html(
                    res.text, board, seen_records, seen_urls
                )
                matched_items.extend(items)
                ok_boards += 1
                summary_parts.append(
                    f"{short} {scanned}→{passed}건"
                    + (f"(중복{deduped})" if verbose and deduped else "")
                )
            except Exception as exc:
                summary_parts.append(f"{short} 오류({type(exc).__name__})")

        info = " | ".join(summary_parts)
        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_boards > 0,
            items=matched_items,
            note=info,
            error="" if ok_boards > 0 else "모든 세종대 게시판 조회 실패",
        )
