from __future__ import annotations

import urllib.parse

import requests
from bs4 import BeautifulSoup

from config import KANC_BOARDS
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

KANC_ALLOW_KWS = (
    "교육", "오픈팹", "실습", "모집", "일정", "경진대회", "세미나", "특강", "아카데미", "장비", "에듀",
)
KANC_CLOSED_KWS = (
    "[마감]", "(마감)", "모집마감", "접수마감", "모집 마감", "접수 마감", "합격자 발표", "선발 결과",
)


class KancSource(BaseSource):
    source_id = "kanc"
    source_name = "한국나노기술원(KANC)"
    source_group = "kanc"

    @staticmethod
    def parse_board_html(
        html: str,
        board: dict,
        seen_records: list,
        seen_urls: set,
    ) -> list[dict]:
        b_name, b_url, limit = board["name"], board["url"], int(board.get("limit", 12))
        soup = BeautifulSoup(html, "html.parser")
        candidates = soup.select("table tbody tr a, .board-list a, .list_table a")
        if not candidates:
            candidates = [
                a
                for a in soup.find_all("a", href=True)
                if any(k in a.get("href", "") for k in ("mode=view", "cid=", "nttId="))
            ]

        collected: list[dict] = []
        for a in candidates:
            if len(collected) >= limit:
                break
            title = clean_board_title(a.get_text(" ", strip=True))
            if len(title) < 6:
                continue
            if any(ck in title for ck in KANC_CLOSED_KWS):
                continue
            if not any(ak in title for ak in KANC_ALLOW_KWS):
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
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            is_grad_only = "졸업(예정)" in title or "졸업예정" in title
            tags = ["KANC실시간", "수도권광교"]
            if not is_grad_only:
                tags.append("2학년도전")
            if "오픈팹" in title or "무료" in title:
                tags.append("무료오픈팹")

            collected.append(
                {
                    "id": stable_id("kanc", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "future_jd" if is_grad_only else "now_2nd",
                    "eligibilityTag": "upper_3rd_plus" if is_grad_only else "open_2nd",
                    "benefitTag": "무료 · 클린룸 실습" if ("오픈팹" in title or "무료" in title) else "실습/수료증",
                    "sourceGroup": "kanc",
                    "category": "반도체/공정",
                    "title": f"[KANC] {title}",
                    "source": "한국나노기술원(KANC)",
                    "tags": tags,
                    "deadline": date_str if iso_date else "공지 확인",
                    "summary": f"[{b_name}] 수원 광교 클린룸·장비 교육 게시판에서 실시간 수집된 공지입니다.",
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
        ok_count = 0

        for idx, board in enumerate(KANC_BOARDS):
            if idx > 0:
                polite_sleep()
            try:
                res = session.get(board["url"], timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                ensure_response_encoding(res)
                items = self.parse_board_html(res.text, board, seen_records, seen_urls)
                collected.extend(items)
                ok_count += 1
                notes.append(f"KANC {len(items)}건")
            except Exception as exc:
                notes.append(f"KANC 오류({type(exc).__name__})")

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_count > 0,
            items=collected,
            note=" | ".join(notes),
            error="" if ok_count > 0 else "KANC 조회 실패",
        )
