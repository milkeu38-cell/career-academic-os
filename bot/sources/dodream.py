from __future__ import annotations

import re
import urllib.parse

import requests
from bs4 import BeautifulSoup

from config import DODREAM_BOARDS
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, safe_http_url, stable_id
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
    polite_sleep,
)

DODREAM_IGNORE_DEPTS = (
    "국어국문학과",
    "일어일문학과",
    "영어영문학과",
    "역사학과",
    "건축학과",
    "패션디자인",
    "호텔관광",
    "외식경영",
    "만화애니메이션",
    "무용과",
    "음악과",
    "영화예술",
)

DODREAM_CAREER_SIGNALS = (
    "취업", "창업", "인턴", "현장실습", "공모전", "경진대회", "창의설계",
    "반도체", "전자", "인공지능", "ai", "공학", "멘토링", "진로", "직무",
    "자격증", "어학", "토익", "오픽", "opic", "포럼", "특강", "캠프",
    "영커리언스", "네트워킹", "전공", "데이터", "품질", "연구",
)


class DoDreamSource(BaseSource):
    source_id = "dodream"
    source_name = "세종대 두드림(비교과)"
    source_group = "dodream"

    @staticmethod
    def parse_program_html(
        html: str,
        board: dict,
        seen_records: list,
        seen_urls: set,
    ) -> list[dict]:
        b_url = board["url"]
        b_tag = board.get("tag", "비교과")
        limit = int(board.get("limit", 8))
        soup = BeautifulSoup(html, "html.parser")
        collected: list[dict] = []

        for a in soup.select('a[href*="/view/"]'):
            if len(collected) >= limit:
                break
            href = (a.get("href") or "").strip()
            if "/program/" not in href:
                continue
            link = safe_http_url(urllib.parse.urljoin(b_url, href), fallback=b_url)
            raw_text = clean_board_title(a.get_text(" ", strip=True))
            if len(raw_text) < 8:
                continue

            # 마감된 비교과 프로그램 제외
            if re.search(r"(?:^|\s)마감(?:\s|$)", raw_text) and not re.search(r"D-\d+", raw_text):
                continue

            if any(dept in raw_text for dept in DODREAM_IGNORE_DEPTS):
                continue

            # 제목 추출 (카드 내부 title 태그 우선, 없으면 정규식 추출)
            title_el = a.select_one("b.title, .title, strong, h4, h3")
            if title_el:
                title = clean_board_title(title_el.get_text(" ", strip=True))
            else:
                m_t = re.search(r"(?:\[[^\]]+\][^\n]{4,90})", raw_text)
                title = clean_board_title(m_t.group(0)) if m_t else raw_text[:80]
                title = re.sub(r"\s*신청\s*:\s*20\d{2}.*$", "", title).strip()

            if len(title) < 4:
                continue

            # 일반 전체비교과 게시판에서는 진로/전공/공모전 관련성 있는 항목 위주 선별
            if b_tag == "비교과" and not any(k in raw_text.lower() for k in DODREAM_CAREER_SIGNALS):
                continue

            dday_m = re.search(r"(D-\d+)", raw_text)
            dates = re.findall(r"(20\d{2})[.-](\d{2})[.-](\d{2})", raw_text)
            end_iso = f"{dates[-1][0]}-{dates[-1][1]}-{dates[-1][2]}" if dates else ""
            deadline = (
                f"{dday_m.group(1)} · ~{end_iso}"
                if (dday_m and end_iso)
                else (dday_m.group(1) if dday_m else (f"~{end_iso}" if end_iso else "모집중"))
            )

            mileage_m = re.search(r"\bm\s*(\d{2,4})\b", raw_text)
            mileage_str = f"마일리지 {mileage_m.group(1)}점" if mileage_m else ""

            record = build_dedupe_record(title, link, end_iso)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            tags = ["두드림", b_tag, "2학년도전"]
            if mileage_str:
                tags.append(mileage_str)

            collected.append(
                {
                    "id": stable_id("dodream", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "school",
                    "stage_fit": "now_2nd",
                    "eligibilityTag": "campus_must",
                    "sourceGroup": "dodream",
                    "benefitTag": mileage_str or "비교과 마일리지",
                    "category": "교내/연구",
                    "title": f"[두드림] {title}",
                    "source": "세종대 두드림",
                    "tags": tags,
                    "deadline": deadline,
                    "summary": (
                        f"[세종대 두드림 · {b_tag}] 비로그인 공개 비교과 프로그램"
                        + (f" ({mileage_str})" if mileage_str else "")
                        + "."
                    ),
                    "url": link,
                    "_sort_date": end_iso,
                }
            )

        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        collected: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        notes: list[str] = []
        ok_count = 0

        for idx, board in enumerate(DODREAM_BOARDS):
            if idx > 0:
                polite_sleep()
            try:
                res = session.get(board["url"], timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                ensure_response_encoding(res)
                items = self.parse_program_html(res.text, board, seen_records, seen_urls)
                collected.extend(items)
                ok_count += 1
                notes.append(f"{board['tag']} {len(items)}건")
            except Exception as exc:
                notes.append(f"{board['tag']} 오류({type(exc).__name__})")

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_count > 0,
            items=collected,
            note=" | ".join(notes),
            error="" if ok_count > 0 else "두드림 조회 실패",
        )
