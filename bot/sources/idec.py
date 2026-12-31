from __future__ import annotations

import re
import urllib.parse

import requests
from bs4 import BeautifulSoup

from config import IDEC_ABSENCE_NOTE, IDEC_BOARDS
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, safe_http_url, stable_id
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
    polite_sleep,
)

IDEC_METRO_ONLINE_KWS = (
    "온라인", "서울", "성균관", "한양대", "광운대", "고려대", "연세대", "경희대", "수원", "본센터", "수도권",
)


class IdecSource(BaseSource):
    source_id = "idec"
    source_name = "IDEC 반도체설계교육센터"
    source_group = "idec"

    @staticmethod
    def parse_board_html(
        html: str,
        board: dict,
        seen_records: list,
        seen_urls: set,
    ) -> list[dict]:
        b_name, b_url, limit = board["name"], board["url"], int(board.get("limit", 15))
        soup = BeautifulSoup(html, "html.parser")
        collected: list[dict] = []

        for tr in soup.select("table tr"):
            if len(collected) >= limit:
                break
            cols = tr.find_all("td")
            if len(cols) < 5:
                continue
            status_text = clean_board_title(cols[-1].get_text(" ", strip=True))
            if not any(ok in status_text for ok in ("신청중", "준비중", "접수중")):
                continue
            title = clean_board_title(cols[2].get_text(" ", strip=True))
            if len(title) < 4:
                continue

            anchor = cols[2].find("a", href=True) or tr.find("a", href=True)
            href = (anchor.get("href") or "").strip() if anchor else ""
            link = (
                b_url
                if (not href or href.startswith("#") or href.lower().startswith("javascript"))
                else safe_http_url(urllib.parse.urljoin(b_url, href), fallback=b_url)
            )
            campus = clean_board_title(cols[0].get_text(" ", strip=True))[:24]
            method = clean_board_title(cols[1].get_text(" ", strip=True))[:24]
            date_col = clean_board_title(cols[3].get_text(" ", strip=True))
            dates = re.findall(r"20\d{2}-\d{2}-\d{2}", date_col)

            record = build_dedupe_record(title, link if link != b_url else "", dates[-1] if dates else "")
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            is_metro_online = any(k in f"{campus} {method}" for k in IDEC_METRO_ONLINE_KWS)
            tags = [t for t in ("IDEC실시간", "2학년도전", status_text, campus, method) if t]
            if is_metro_online and "수도권/온라인" not in tags:
                tags.append("수도권/온라인")

            collected.append(
                {
                    "id": stable_id("idec", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "now_2nd",
                    "eligibilityTag": "open_2nd",
                    "noticeNote": IDEC_ABSENCE_NOTE,
                    "benefitTag": "수료증 · 단기강좌",
                    "sourceGroup": "idec",
                    "category": "반도체/공정",
                    "title": f"[IDEC] {title}",
                    "source": "IDEC 실무강좌",
                    "tags": tags,
                    "deadline": f"{status_text} · ~{dates[-1]}" if dates else status_text,
                    "summary": (
                        f"[{b_name}] {campus} · {method} 실시간 모집 강좌 ({date_col[:65]}) "
                        f"※ {IDEC_ABSENCE_NOTE}"
                    ),
                    "url": link,
                    "_sort_date": dates[-1] if dates else "",
                }
            )
        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        collected: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        notes: list[str] = []
        ok_count = 0

        for idx, board in enumerate(IDEC_BOARDS):
            if idx > 0:
                polite_sleep()
            try:
                res = session.get(board["url"], timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                ensure_response_encoding(res)
                items = self.parse_board_html(res.text, board, seen_records, seen_urls)
                collected.extend(items)
                ok_count += 1
                notes.append(f"IDEC {len(items)}건")
            except Exception as exc:
                notes.append(f"IDEC 오류({type(exc).__name__})")

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_count > 0,
            items=collected,
            note=" | ".join(notes),
            error="" if ok_count > 0 else "IDEC 조회 실패",
        )
